/* SnakeList Plus payments - the logic behind the three Cloud Functions in index.js, written so it can be tested
   without Firebase or Stripe (test/payments.test.js passes in fakes).

   Data (Firestore, written ONLY here - the Admin SDK ignores firestore.rules, and the rules let no app write it):
     customers/{uid}                       { stripeCustomerId (test mode), stripeLiveCustomerId (live mode), email, updated }
                                           (stripeId = made by the old extension, test mode)
     customers/{uid}/subscriptions/{subId} { status, price, product, current_period_end (Timestamp), cancel_at_period_end,
                                             cancel_at, canceled_at, ended_at, livemode, ... }   <- events/core.js reads this
     stripeEvents/{eventId}                { type, at }   (webhook events already handled: a repeat is ignored)
   Auth: custom claim stripeRole = "subscriber" while any subscription of the account is active or trialing
   (firestore.rules isSubscriber() checks it), removed otherwise.

   TEST and LIVE are two separate configurations (D19-PLUSLIVE, 19 Dec 2026): each has its own Stripe key, webhook signing
   secret, price and Stripe customer, and every subscription document records which one it came from (livemode).
     mode    "test" | "live"           which configuration NEW checkouts use (PLUS_MODE)
     launch  "closed" | "testers" | "public"   the ONE launch setting (PLUS_LAUNCH):
               closed  - nobody can buy with real money: checkout only for accounts in admins/{uid}, and only in test mode
               testers - checkout only for admins/{uid}, in the selected mode (lets the owner make one real purchase first)
               public  - everyone signed in can buy; only allowed together with mode "live"
   Whatever the launch setting, the webhook keeps handling LIVE events signed with the live secret (renewals, cancellations,
   failed payments of people who already subscribed must never be ignored), and the portal keeps working.

   Nothing secret lives in this file: the Stripe keys and webhook signing secrets come from Secret Manager (index.js). */
"use strict";

const ACTIVE = ["active", "trialing"];
const SUB_EVENTS = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed"
]);

class PaymentError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

// success/cancel/return addresses: only SnakeList's own site (and, if allowed, a local test server)
function safeUrl(raw, allowLocalhost) {
  let u;
  try { u = new URL(String(raw || "")); } catch (e) { return null; }
  if (u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (u.protocol === "https:" && (host === "snakelist.com" || host === "www.snakelist.com")) return u.toString();
  if (allowLocalhost && (u.protocol === "http:" || u.protocol === "https:") && (host === "localhost" || host === "127.0.0.1")) return u.toString();
  return null;
}

const isLiveKey = (key) => /^(sk|rk)_live_/.test(String(key || ""));
// "live" / "test" from a key's prefix (null: something else - e.g. the offline tests' fake key)
const keyMode = (key) => (isLiveKey(key) ? "live" : /^(sk|rk)_test_/.test(String(key || "")) ? "test" : null);
// a secret that isn't set yet is stored as "unset" (firebase asks for every secret on deploy)
const present = (v) => !!v && !/^(unset|none|-)$/i.test(String(v).trim());
const MODES = ["test", "live"];
const CUS_FIELDS = { test: ["stripeCustomerId", "stripeId"], live: ["stripeLiveCustomerId"] };
const LAUNCHES = ["closed", "testers", "public"];
function settings(cfg) {
  const mode = cfg.mode === "live" ? "live" : "test";
  const launch = LAUNCHES.indexOf(cfg.launch) >= 0 ? cfg.launch : "closed";   // anything unexpected = closed
  return { mode, launch, m: (cfg[mode] || {}) };
}

// the current period end: on the subscription in older Stripe API versions, on its items since 2025-03-31 ("basil")
function periodEnd(sub) {
  if (typeof sub.current_period_end === "number") return sub.current_period_end;
  const items = (sub.items && sub.items.data) || [];
  const ends = items.map((i) => i.current_period_end).filter((n) => typeof n === "number");
  return ends.length ? Math.max.apply(null, ends) : null;
}
function periodStart(sub) {
  if (typeof sub.current_period_start === "number") return sub.current_period_start;
  const items = (sub.items && sub.items.data) || [];
  const s = items.map((i) => i.current_period_start).filter((n) => typeof n === "number");
  return s.length ? Math.min.apply(null, s) : null;
}
// an invoice's subscription: invoice.subscription in older API versions, invoice.parent.subscription_details now
function invoiceSubscription(inv) {
  const s = inv.subscription || (inv.parent && inv.parent.subscription_details && inv.parent.subscription_details.subscription);
  return typeof s === "string" ? s : s && s.id ? s.id : null;
}
// the account's Stripe customer in one mode: test = ours (stripeCustomerId) or, from before the move, the extension's
// (stripeId); live = stripeLiveCustomerId (a test-mode customer doesn't exist in live mode)
const cusOf = (d, mode) => { if (!d) return null; const f = CUS_FIELDS[mode || "test"]; for (const k of f) if (d[k]) return d[k]; return null; };
const idOf = (x) => (typeof x === "string" ? x : x && x.id ? x.id : null);

/**
 * deps: {
 *   stripe(mode)        -> a Stripe client for "test" or "live" (created with that mode's secret key at call time)
 *   db                  -> Firestore (Admin SDK)
 *   auth                -> Firebase Auth (Admin SDK): getUser, setCustomUserClaims
 *   ts(seconds)         -> a Firestore Timestamp
 *   serverTime()        -> FieldValue.serverTimestamp()
 *   config()            -> { mode, launch, test: { secretKey, webhookSecret, priceId }, live: { ... }, allowLocalhost, automaticTax }
 *   log                 -> { info, warn, error }
 *   support             -> optional: support.js makeSupport(...) - its checkout events are handed to it after the signature check
 * }
 */
function makePayments(deps) {
  const log = deps.log || { info() {}, warn() {}, error() {} };
  const customers = () => deps.db.collection("customers");

  async function customerIdFor(uid, email, stripe, create, mode) {
    mode = mode || "test";
    const ref = customers().doc(uid);
    const snap = await ref.get();
    const known = snap.exists ? cusOf(snap.data(), mode) : null;
    if (known || !create) return known || null;
    // one Stripe customer per account and mode; the idempotency key stops two quick clicks from making two
    const c = await stripe.customers.create(
      { email: email || undefined, metadata: { firebaseUID: uid } },
      { idempotencyKey: "snakelist-customer-" + (mode === "live" ? "live-" : "") + uid }
    );
    await ref.set({ [CUS_FIELDS[mode][0]]: c.id, email: email || null, updated: deps.serverTime() }, { merge: true });
    return c.id;
  }

  // the account's active subscriptions (any mode, or only "test" / "live" ones)
  async function activeSubs(uid, mode) {
    const q = await customers().doc(uid).collection("subscriptions").where("status", "in", ACTIVE).get();
    return q.docs.map((d) => d.data()).filter((x) => !mode || !!x.livemode === (mode === "live"));
  }
  async function hasActive(uid, mode) {
    if (!mode) return !(await customers().doc(uid).collection("subscriptions").where("status", "in", ACTIVE).get()).empty;
    return (await activeSubs(uid, mode)).length > 0;
  }
  async function isAdmin(uid) { return (await deps.db.collection("admins").doc(uid).get()).exists; }

  function requireUser(request) {
    if (!request || !request.auth || !request.auth.uid) throw new PaymentError("unauthenticated", "Please sign in first.");
    return request.auth;
  }

  async function createCheckoutSession(request) {
    const user = requireUser(request);
    const cfg = deps.config();
    const data = (request && request.data) || {};
    const { mode, launch, m } = settings(cfg);
    // the ONE launch setting (PLUS_LAUNCH): real money only once it says so, and public sales only in live mode
    if (launch === "closed" && mode === "live") throw new PaymentError("failed-precondition", "SnakeList Plus isn't on sale yet.");
    if (launch === "public" && mode !== "live") { log.error("PLUS_LAUNCH=public needs PLUS_MODE=live"); throw new PaymentError("failed-precondition", "Payments aren't switched on yet."); }
    if (!/^price_\w+$/.test(m.priceId || "")) throw new PaymentError("failed-precondition", "Payments aren't switched on yet.");
    // the key must belong to the mode: a live key never runs test checkouts and a test key never "live" ones
    const km = keyMode(m.secretKey);
    if ((mode === "live" && km !== "live") || (mode === "test" && km === "live")) {
      log.error("Stripe key does not match PLUS_MODE", { mode, key: km || "unknown" });
      throw new PaymentError("failed-precondition", "Payments aren't switched on yet.");
    }
    if (data.priceId && data.priceId !== m.priceId) throw new PaymentError("invalid-argument", "That price can't be bought here.");
    if (!data.consents || data.consents.start !== true || data.consents.lose !== true) {
      throw new PaymentError("invalid-argument", "Please tick both boxes first.");
    }
    const successUrl = safeUrl(data.successUrl, cfg.allowLocalhost), cancelUrl = safeUrl(data.cancelUrl, cfg.allowLocalhost);
    if (!successUrl || !cancelUrl) throw new PaymentError("invalid-argument", "Checkout can only return to snakelist.com.");
    const requestId = String(data.requestId || "");
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(requestId)) throw new PaymentError("invalid-argument", "Missing request id.");
    // until the launch setting is "public", only accounts listed in Firestore admins/{uid} may open checkout
    if (launch !== "public" && !(await isAdmin(user.uid))) throw new PaymentError("permission-denied", "SnakeList Plus isn't on sale yet.");
    // (a tester's test-mode subscription doesn't stop a real purchase, and the other way round)
    if (await hasActive(user.uid, mode)) throw new PaymentError("already-exists", "You already have SnakeList Plus.");

    const stripe = deps.stripe(mode);
    const email = user.token && user.token.email;
    const customer = await customerIdFor(user.uid, email, stripe, true, mode);
    const params = {
      mode: "subscription",
      customer,
      line_items: [{ price: m.priceId, quantity: 1 }],
      client_reference_id: user.uid,
      metadata: { uid: user.uid, consent_start_now: "yes", consent_lose_withdrawal: "yes" },
      subscription_data: { metadata: { uid: user.uid } },
      allow_promotion_codes: false,
      success_url: successUrl,
      cancel_url: cancelUrl
    };
    if (cfg.automaticTax) {
      params.automatic_tax = { enabled: true };
      params.customer_update = { address: "auto", name: "auto" };
      params.billing_address_collection = "required";
    }
    const session = await stripe.checkout.sessions.create(params, { idempotencyKey: "snakelist-checkout-" + (mode === "live" ? "live-" : "") + user.uid + "-" + requestId });
    log.info("checkout session created", { uid: user.uid, session: session.id, mode });
    return { url: session.url, id: session.id };
  }

  async function createPortalSession(request) {
    const user = requireUser(request);
    const cfg = deps.config();
    const data = (request && request.data) || {};
    const returnUrl = safeUrl(data.returnUrl, cfg.allowLocalhost);
    if (!returnUrl) throw new PaymentError("invalid-argument", "The portal can only return to snakelist.com.");
    // the portal of the mode the account's subscription is in: a live one first, then a test one, else the current mode
    const { mode: cur } = settings(cfg);
    const mode = (await hasActive(user.uid, "live")) ? "live" : (await hasActive(user.uid, "test")) ? "test" : cur;
    if (!present((cfg[mode] || {}).secretKey)) throw new PaymentError("failed-precondition", "There's no subscription on this account yet.");
    const stripe = deps.stripe(mode);
    const customer = await customerIdFor(user.uid, null, stripe, false, mode);
    if (!customer) throw new PaymentError("failed-precondition", "There's no subscription on this account yet.");
    const s = await stripe.billingPortal.sessions.create({ customer, return_url: returnUrl });
    return { url: s.url };
  }

  // which account a Stripe customer belongs to: our own customers/{uid}.stripeCustomerId first (we created it;
  // stripeId if the old extension made it),
  // then the uid we put in the customer's / subscription's metadata
  async function uidFor(customerId, sub, stripe, mode) {
    if (customerId) {
      for (const field of CUS_FIELDS[mode || "test"]) {
        const q = await customers().where(field, "==", customerId).limit(1).get();
        if (!q.empty) return q.docs[0].id;
      }
      const c = await stripe.customers.retrieve(customerId);
      if (c && !c.deleted && c.metadata && c.metadata.firebaseUID) return c.metadata.firebaseUID;
    }
    return (sub && sub.metadata && sub.metadata.uid) || null;
  }

  async function syncClaim(uid) {
    const on = await hasActive(uid);
    let user;
    try { user = await deps.auth.getUser(uid); } catch (e) { log.warn("no such account", { uid }); return null; }
    const claims = Object.assign({}, user.customClaims || {});
    const was = claims.stripeRole === "subscriber";
    if (on === was) return on;
    if (on) claims.stripeRole = "subscriber"; else delete claims.stripeRole;
    await deps.auth.setCustomUserClaims(uid, claims);
    return on;
  }

  // the subscription's current state, read fresh from Stripe (so events arriving out of order can't undo each other)
  async function syncSubscription(subId, stripe, hintUid, mode) {
    mode = mode || "test";
    const sub = await stripe.subscriptions.retrieve(subId);
    const customerId = idOf(sub.customer);
    let uid = await uidFor(customerId, sub, stripe, mode);
    if (!uid && hintUid) uid = hintUid;
    if (!uid) { log.warn("subscription without an account", { subId }); return null; }
    const item = (sub.items && sub.items.data && sub.items.data[0]) || {};
    const price = item.price || {};
    const t = (n) => (typeof n === "number" ? deps.ts(n) : null);
    await customers().doc(uid).collection("subscriptions").doc(sub.id).set({
      status: sub.status,
      price: price.id || null,
      product: idOf(price.product),
      quantity: item.quantity || 1,
      current_period_start: t(periodStart(sub)),
      current_period_end: t(periodEnd(sub)),
      cancel_at_period_end: !!sub.cancel_at_period_end,
      cancel_at: t(sub.cancel_at),
      canceled_at: t(sub.canceled_at),
      ended_at: t(sub.ended_at),
      created: t(sub.created),
      livemode: !!sub.livemode,
      stripeCustomerId: customerId,
      updated: deps.serverTime()
    });
    // remember the customer if the account has none yet (never replace the one checkout and the portal use)
    if (customerId) {
      const cref = customers().doc(uid), csnap = await cref.get();
      if (!csnap.exists || !cusOf(csnap.data(), mode)) await cref.set({ [CUS_FIELDS[mode][0]]: customerId, updated: deps.serverTime() }, { merge: true });
    }
    const role = await syncClaim(uid);
    return { uid, status: sub.status, subscriber: role };
  }

  // the webhook: req.rawBody is the exact bytes Stripe sent (Cloud Functions keeps them); returns { status, body }
  async function handleWebhook(rawBody, signature) {
    const cfg = deps.config();
    // which configuration signed it: the live endpoint's secret or the test endpoint's (one URL, two Stripe endpoints)
    let event = null, mode = null;
    for (const md of ["live", "test"]) {
      const sec = (cfg[md] || {}).webhookSecret;
      if (!present(sec)) continue;
      try { event = deps.stripe(md).webhooks.constructEvent(rawBody, signature, sec); mode = md; break; } catch (e) { /* try the other */ }
    }
    if (!event) { log.warn("webhook signature check failed"); return { status: 400, body: "Bad signature" }; }
    // a live event must come from the live secret and a test event from the test one (a mix-up is a setup mistake)
    if (!!event.livemode !== (mode === "live")) { log.error("webhook mode mix-up: check the endpoints' signing secrets", { id: event.id, livemode: !!event.livemode, secret: mode }); return { status: 200, body: "ignored (mode mix-up)" }; }
    const stripe = deps.stripe(mode);
    // Support SnakeList (voluntary contributions, support.js): same signature check, its own records - never Plus
    if (deps.support && deps.support.isSupportEvent(event)) return deps.support.handleSupportEvent(event);
    if (!SUB_EVENTS.has(event.type)) return { status: 200, body: "ignored" };
    const done = deps.db.collection("stripeEvents").doc(event.id);
    if ((await done.get()).exists) return { status: 200, body: "duplicate" };

    const o = event.data.object;
    let subId = null, hintUid = null;
    if (event.type === "checkout.session.completed") {
      if (o.mode !== "subscription") return { status: 200, body: "ignored" };
      subId = idOf(o.subscription);
      hintUid = o.client_reference_id || (o.metadata && o.metadata.uid) || null;
      const cus = idOf(o.customer);
      if (hintUid && cus) {
        // remember the customer if the account doesn't have one yet (never overwrite a different one)
        const ref = customers().doc(hintUid), snap = await ref.get();
        if (!snap.exists || !cusOf(snap.data(), mode)) await ref.set({ [CUS_FIELDS[mode][0]]: cus, updated: deps.serverTime() }, { merge: true });
      }
    } else if (event.type.indexOf("customer.subscription.") === 0) {
      subId = o.id;
    } else {
      subId = invoiceSubscription(o);
    }
    let result = null;
    if (subId) result = await syncSubscription(subId, stripe, hintUid, mode);
    await done.set({ type: event.type, at: deps.serverTime() });
    log.info("webhook handled", { id: event.id, type: event.type, mode, uid: result && result.uid, status: result && result.status });
    return { status: 200, body: "ok" };
  }

  /* checkSetup (admins only): checks each configuration ON THE SERVER and returns only yes/no facts and non-secret ids -
     never a key or signing secret (not even part of one). What it checks, per mode that has a key:
       key       its kind from the prefix only (secret/restricted, test/live) and that it matches the mode
       price     exists, active, EUR 4.99, recurring every 1 year, same mode as the key
       webhook   the signing secret is set and looks like one (whsec_); an endpoint pointing at stripeWebhook is enabled
                 and sends the 6 events the function needs (needs the key to be allowed to read webhook endpoints)
       portal    the default customer-portal configuration is active, lets people cancel at the END of the period,
                 update their card and see invoices, and doesn't let them switch plans
     A check the key isn't allowed to do is reported as "not checked", never as passed. */
  async function checkSetup(request, opts) {
    const user = requireUser(request);
    if (!(await isAdmin(user.uid))) throw new PaymentError("permission-denied", "Only SnakeList's testers can run this check.");
    const cfg = deps.config(), st = settings(cfg), webhookUrl = (opts && opts.webhookUrl) || "";
    const out = { mode: st.mode, launch: st.launch, checkedAt: new Date().toISOString(), modes: {} };
    const need = Array.from(SUB_EVENTS);
    for (const md of MODES) {
      const m = cfg[md] || {}, r = { configured: present(m.secretKey) };
      out.modes[md] = r;
      if (!r.configured) { r.note = "No " + md + " key is set (secret STRIPE_" + (md === "live" ? "LIVE_" : "") + "SECRET_KEY)."; continue; }
      const km = keyMode(m.secretKey);
      r.key = { kind: /^rk_/.test(m.secretKey) ? "restricted" : /^sk_/.test(m.secretKey) ? "secret" : "unknown", mode: km, ok: km === md };
      if (/^sk_live_/.test(m.secretKey)) r.key.advice = "Use a restricted key (rk_live_...) with only the permissions in DEPLOY.md.";
      r.webhookSecret = { set: present(m.webhookSecret), looksRight: /^whsec_/.test(String(m.webhookSecret || "")) };
      const stripe = deps.stripe(md);
      const notChecked = (e) => ({ checked: false, why: e && (e.type === "StripePermissionError" || e.statusCode === 403) ? "the key isn't allowed to read this" : "Stripe said: " + String((e && e.code) || (e && e.type) || "error") });
      try {
        const pr = await stripe.prices.retrieve(m.priceId);
        const rec = pr.recurring || {};
        r.price = { checked: true, id: pr.id, active: !!pr.active, currency: pr.currency, amount: pr.unit_amount, interval: rec.interval, intervalCount: rec.interval_count, livemode: !!pr.livemode,
          ok: !!pr.active && pr.currency === "eur" && pr.unit_amount === 499 && rec.interval === "year" && (rec.interval_count || 1) === 1 && !!pr.livemode === (md === "live") };
      } catch (e) { r.price = Object.assign({ id: m.priceId || null }, notChecked(e)); }
      try {
        const eps = await stripe.webhookEndpoints.list({ limit: 100 });
        const mine = (eps.data || []).filter((w) => /stripewebhook/i.test(w.url || "") || (webhookUrl && w.url === webhookUrl));
        const ev = (w) => (w.enabled_events || []);
        const good = mine.filter((w) => w.status === "enabled" && (ev(w).indexOf("*") >= 0 || need.every((n) => ev(w).indexOf(n) >= 0)));
        r.webhook = { checked: true, endpoints: mine.map((w) => ({ id: w.id, url: w.url, status: w.status, missingEvents: ev(w).indexOf("*") >= 0 ? [] : need.filter((n) => ev(w).indexOf(n) < 0) })), ok: good.length > 0 };
      } catch (e) { r.webhook = notChecked(e); }
      try {
        const pc = await stripe.billingPortal.configurations.list({ is_default: true, limit: 1 });
        const c = (pc.data || [])[0];
        if (!c) r.portal = { checked: true, ok: false, why: "no default portal configuration - save the portal settings once in Stripe" };
        else {
          const f = c.features || {}, cancel = f.subscription_cancel || {}, upd = f.subscription_update || {};
          r.portal = { checked: true, id: c.id, active: !!c.active, cancel: !!cancel.enabled, cancelAtPeriodEnd: cancel.mode === "at_period_end",
            cardUpdate: !!(f.payment_method_update || {}).enabled, invoices: !!(f.invoice_history || {}).enabled, planSwitching: !!upd.enabled };
          r.portal.ok = r.portal.active && r.portal.cancel && r.portal.cancelAtPeriodEnd && r.portal.cardUpdate && r.portal.invoices && !r.portal.planSwitching;
        }
      } catch (e) { r.portal = notChecked(e); }
      r.ok = !!(r.key.ok && r.webhookSecret.set && r.webhookSecret.looksRight && r.price.ok && r.webhook.ok && r.portal.ok);
    }
    out.readyToOpen = !!(out.modes.live && out.modes.live.ok);
    log.info("setup check", { by: user.uid, test: out.modes.test && out.modes.test.ok, live: out.modes.live && out.modes.live.ok });
    return out;
  }

  return { createCheckoutSession, createPortalSession, handleWebhook, syncSubscription, syncClaim, checkSetup };
}

module.exports = { makePayments, PaymentError, safeUrl, periodEnd, invoiceSubscription, isLiveKey, keyMode, ACTIVE };
