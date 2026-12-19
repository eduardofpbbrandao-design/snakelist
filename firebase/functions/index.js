/* SnakeList Cloud Functions (2nd gen) - SnakeList Plus payments with Stripe.
   Replaces the Firebase extension "Run Payments with Stripe" (Firebase Extensions shut down on 31 March 2027 -
   see firebase/STRIPE-MIGRATION.md). The logic is in payments.js; this file only wires it to Firebase.

   createCheckoutSession  callable, signed in: opens Stripe Checkout for the ONE allowed price (STRIPE_PRICE_ID)
   createPortalSession    callable, signed in: Stripe's customer portal (cancel, card, invoices) for that account
   plusSetupCheck         callable, admins only: checks the test and live Stripe setup server-side (yes/no answers only)
   stripeWebhook          HTTPS: Stripe tells us about payments; signature checked; writes
                          customers/{uid}/subscriptions/{id} and the stripeRole custom claim
                          (Support SnakeList events go to support.js instead: supportPayments/{id}, never Plus)
   createSupportCheckout  callable, no sign-in needed: Stripe Checkout (one-off payment) for a voluntary contribution,
                          EUR 1-500 - closed until SUPPORT_PAYMENTS_OPEN is true (firebase/SUPPORT-PAYMENTS.md)
   getSupportSession      callable: paid / unpaid / cancelled for one checkout session id (the thank-you page)

   speciesCounts          Firestore trigger on publicCollections/{uid}: speciesCounts/{sp}.users = the number of DIFFERENT
                          members sharing each species (community.js; the app can't write these counts)
   communityCleanup       Firestore trigger on communitySettings/{uid}: sharing switched off -> that account's
                          publicSightings are deleted

   Secrets live in Google Secret Manager, never in this repo:
     firebase functions:secrets:set STRIPE_SECRET_KEY            (test / sandbox key)
     firebase functions:secrets:set STRIPE_WEBHOOK_SECRET        (test endpoint's signing secret)
     firebase functions:secrets:set STRIPE_LIVE_SECRET_KEY       (live restricted key - "unset" until it exists)
     firebase functions:secrets:set STRIPE_LIVE_WEBHOOK_SECRET   (live endpoint's signing secret - "unset" until it exists)
   Settings (asked for on the first deploy, then kept in functions/.env.snakelist-7f5b4 - not secret): see DEPLOY.md */
"use strict";

const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions, logger } = require("firebase-functions/v2");
const { defineSecret, defineString, defineBoolean } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, Timestamp, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const Stripe = require("stripe");
const { makePayments, PaymentError } = require("./payments");
const { makeSupport } = require("./support");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const community = require("./community");

// keep in step with events/config.js subscription.stripe.region
const REGION = "europe-west1";
setGlobalOptions({ region: REGION, maxInstances: 5 });

// TEST configuration (Stripe sandbox) - the secrets keep their original names
const STRIPE_SECRET_KEY = defineSecret("STRIPE_SECRET_KEY");
const STRIPE_WEBHOOK_SECRET = defineSecret("STRIPE_WEBHOOK_SECRET");
const STRIPE_PRICE_ID = defineString("STRIPE_PRICE_ID", {
  default: "price_1Uhap3Rrk4Su0TFbGHLi2gyQ",
  description: "TEST mode: the only sandbox price people can buy (SnakeList Plus, EUR 4.99 a year)"
});
// LIVE configuration (real money) - set both secrets to the word "unset" until the live keys exist (see DEPLOY.md)
const STRIPE_LIVE_SECRET_KEY = defineSecret("STRIPE_LIVE_SECRET_KEY");
const STRIPE_LIVE_WEBHOOK_SECRET = defineSecret("STRIPE_LIVE_WEBHOOK_SECRET");
const STRIPE_LIVE_PRICE_ID = defineString("STRIPE_LIVE_PRICE_ID", {
  default: "price_1Uf5QmRp3maaJph4gsOnrtnQ",
  description: "LIVE mode: the only real price people can buy (SnakeList Plus, EUR 4.99 a year)"
});
// D19-PLUSLIVE: the two switches that replace ALLOW_LIVE_MODE / PLUS_SALES_OPEN / CHECKOUT_OPEN_TO for Plus (payments.js)
const PLUS_MODE = defineString("PLUS_MODE", { default: "test", description: "\"test\" (sandbox) or \"live\" (real money): which configuration new checkouts use" });
const PLUS_LAUNCH = defineString("PLUS_LAUNCH", { default: "closed", description: "\"closed\" (testers, test mode only) | \"testers\" (admins only, either mode) | \"public\" (everyone; needs PLUS_MODE=live)" });
const STRIPE_AUTOMATIC_TAX = defineBoolean("STRIPE_AUTOMATIC_TAX", { default: false, description: "Use Stripe Tax at checkout (needs Stripe Tax set up)" });
const ALLOW_LOCALHOST_URLS = defineBoolean("ALLOW_LOCALHOST_URLS", { default: true, description: "Also allow http://localhost return addresses (testing)" });
// (Support SnakeList only - Plus uses PLUS_MODE / PLUS_LAUNCH above)
const ALLOW_LIVE_MODE = defineBoolean("ALLOW_LIVE_MODE", { default: false, description: "Support SnakeList: must be true before a live Stripe key can take real money" });

// Support SnakeList (voluntary contributions - not Plus, not a charity): "Coming soon" until the account holder has done
// everything in firebase/SUPPORT-PAYMENTS.md. false (the default) = createSupportCheckout refuses everyone.
const SUPPORT_PAYMENTS_OPEN = defineBoolean("SUPPORT_PAYMENTS_OPEN", { default: false, description: "true opens Support SnakeList checkout (only after Stripe live verification and the SUPPORT-PAYMENTS.md checklist)" });
const SITE_URL = defineString("SITE_URL", { default: "https://snakelist.com/", description: "Where Stripe Checkout returns to after a Support SnakeList payment" });

initializeApp();
let client = null;
const clients = {};
const stripeFor = (mode) => clients[mode] || (clients[mode] = new Stripe(mode === "live" ? STRIPE_LIVE_SECRET_KEY.value() : STRIPE_SECRET_KEY.value()));
// Support SnakeList: its own module (support.js); the webhook hands it its checkout events after the signature check
const support = makeSupport({
  stripe: () => client || (client = new Stripe(STRIPE_SECRET_KEY.value())),
  db: getFirestore(),
  serverTime: () => FieldValue.serverTimestamp(),
  config: () => ({
    open: SUPPORT_PAYMENTS_OPEN.value(),
    allowLive: ALLOW_LIVE_MODE.value(),
    allowLocalhost: ALLOW_LOCALHOST_URLS.value(),
    automaticTax: STRIPE_AUTOMATIC_TAX.value(),
    secretKey: STRIPE_SECRET_KEY.value(),
    siteUrl: SITE_URL.value()
  }),
  log: logger
});
const payments = makePayments({
  stripe: (mode) => stripeFor(mode || "test"),
  db: getFirestore(),
  auth: getAuth(),
  ts: (s) => Timestamp.fromMillis(s * 1000),
  serverTime: () => FieldValue.serverTimestamp(),
  config: () => ({
    mode: PLUS_MODE.value(),
    launch: PLUS_LAUNCH.value(),
    test: { secretKey: STRIPE_SECRET_KEY.value(), webhookSecret: STRIPE_WEBHOOK_SECRET.value(), priceId: STRIPE_PRICE_ID.value() },
    live: { secretKey: STRIPE_LIVE_SECRET_KEY.value(), webhookSecret: STRIPE_LIVE_WEBHOOK_SECRET.value(), priceId: STRIPE_LIVE_PRICE_ID.value() },
    automaticTax: STRIPE_AUTOMATIC_TAX.value(),
    allowLocalhost: ALLOW_LOCALHOST_URLS.value()
  }),
  log: logger,
  support
});

// a callable's errors reach the app as { code, message }; anything unexpected is logged and stays vague
const callable = (fn) => async (request) => {
  try { return await fn(request); } catch (e) {
    if (e instanceof PaymentError) throw new HttpsError(e.code, e.message);
    logger.error("payments error", { message: e && e.message, type: e && e.type });
    throw new HttpsError("internal", "Checkout couldn't start - please try again. Nothing was charged.");
  }
};

const PLUS_SECRETS = [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_LIVE_SECRET_KEY, STRIPE_LIVE_WEBHOOK_SECRET];
exports.createCheckoutSession = onCall({ secrets: PLUS_SECRETS }, callable(payments.createCheckoutSession));
exports.createPortalSession = onCall({ secrets: PLUS_SECRETS }, callable(payments.createPortalSession));
// admins only: checks keys, prices, webhook endpoints and the customer portal on the server; answers yes/no, never a secret
exports.plusSetupCheck = onCall({ secrets: PLUS_SECRETS }, callable((req) => payments.checkSetup(req, { webhookUrl: "https://" + REGION + "-" + (process.env.GCLOUD_PROJECT || "snakelist-7f5b4") + ".cloudfunctions.net/stripeWebhook" })));

// Support SnakeList: anyone may call these (no sign-in), so both validate everything and the checkout is rate-limited
exports.createSupportCheckout = onCall({ secrets: [STRIPE_SECRET_KEY] }, callable(support.createSupportCheckout));
exports.getSupportSession = onCall({ secrets: [STRIPE_SECRET_KEY] }, callable(support.getSupportSession));

exports.stripeWebhook = onRequest({ secrets: PLUS_SECRETS }, async (req, res) => {
  if (req.method !== "POST") { res.status(405).send("POST only"); return; }
  try {
    const r = await payments.handleWebhook(req.rawBody, req.get("stripe-signature"));
    res.status(r.status).send(r.body);
  } catch (e) {
    // a 500 makes Stripe send the event again later
    logger.error("webhook failed", { message: e && e.message });
    res.status(500).send("error");
  }
});

// ---------------------------------------------------------------- Community sharing (v6.94, community.js)
exports.speciesCounts = onDocumentWritten("publicCollections/{uid}", async (event) => {
  const before = event.data && event.data.before && event.data.before.exists ? event.data.before.data() : null;
  const after = event.data && event.data.after && event.data.after.exists ? event.data.after.data() : null;
  const r = await community.applyCollectionChange(getFirestore(), event.params.uid, before, after, { now: () => FieldValue.serverTimestamp() });
  logger.info("speciesCounts", { added: r.added, removed: r.removed });
});
exports.communityCleanup = onDocumentWritten("communitySettings/{uid}", async (event) => {
  const after = event.data && event.data.after && event.data.after.exists ? event.data.after.data() : null;
  await community.cleanupOnSharingOff(getFirestore(), event.params.uid, after);
});
