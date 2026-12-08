/* Support SnakeList (voluntary contributions) - the logic behind createSupportCheckout, getSupportSession and the
   support part of stripeWebhook (index.js). Written like payments.js: no Firebase or Stripe here, so
   test/support.test.js can pass in fakes. See firebase/SUPPORT-PAYMENTS.md before switching anything on.

   It is NOT SnakeList Plus: nothing here ever reads or writes customers/, subscriptions or the stripeRole claim.
   It is NOT a charitable donation: a one-off, voluntary payment to support a free personal website.

   Data (Firestore, server only - firestore.rules lets no app read or write these):
     supportPayments/{checkoutSessionId}  { kind: "support", status: "pending" | "paid" | "failed", amount (cents),
                                            currency, livemode, lastEvent, updated }
                                          - no name, no email, no address, no card data (Stripe's hosted Checkout
                                            collects the card; it never reaches SnakeList)
     stripeEvents/{eventId}               { type, at }  (shared with payments.js: an event is handled once)
     supportLimits/{hash}                 { n, at }     (checkout rate limit: a hash of the caller's IP + the hour) */
"use strict";

const crypto = require("crypto");
const { PaymentError, safeUrl, isLiveKey } = require("./payments");

const MIN_CENTS = 100;      // EUR 1
const MAX_CENTS = 50000;    // EUR 500
const PRESETS = [1, 3, 5, 10, 20];
const PRODUCT_NAME = "Support for SnakeList (voluntary contribution)";
const PER_HOUR = 10;        // checkout sessions one IP address may open in an hour
const SUPPORT_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed"
]);
const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

// the amount someone typed or picked, in euros -> whole cents; the same rule as support/support.js on the page
// accepts 5, "5", "5.5", "5,50", "€5"; refuses anything under EUR 1, over EUR 500, or with more than 2 decimals
function validateAmount(raw) {
  let s = typeof raw === "number" ? String(raw) : String(raw == null ? "" : raw);
  s = s.trim().replace(/^€\s*|\s*€$/g, "").replace(/\s*(eur|euro|euros)$/i, "").trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return { ok: false, error: "Please enter an amount in euros, like 5 or 7.50." };
  const parts = s.split(".");
  const cents = Number(parts[0]) * 100 + (parts[1] ? Number((parts[1] + "0").slice(0, 2)) : 0);
  if (cents < MIN_CENTS) return { ok: false, error: "The smallest amount is €1." };
  if (cents > MAX_CENTS) return { ok: false, error: "The largest amount is €500." };
  return { ok: true, cents };
}

/**
 * deps: {
 *   stripe()      -> a Stripe client
 *   db            -> Firestore (Admin SDK)
 *   serverTime()  -> FieldValue.serverTimestamp()
 *   now()         -> Date.now() (tests pass their own clock)
 *   config()      -> { open, allowLive, allowLocalhost, automaticTax, secretKey, siteUrl }
 *   log           -> { info, warn, error }
 * }
 */
function makeSupport(deps) {
  const log = deps.log || { info() {}, warn() {}, error() {} };
  const now = deps.now || (() => Date.now());

  // at most PER_HOUR checkouts an hour from one address; only a hash is stored, never the address itself
  async function rateLimit(request) {
    const raw = request && request.rawRequest;
    const ip = (raw && (raw.ip || (raw.headers && raw.headers["x-forwarded-for"]))) || "unknown";
    const hour = Math.floor(now() / 3600000);
    const key = crypto.createHash("sha256").update("snakelist-support|" + ip + "|" + hour).digest("hex").slice(0, 40);
    const ref = deps.db.collection("supportLimits").doc(key);
    const snap = await ref.get();
    const n = snap.exists ? (snap.data().n || 0) : 0;
    if (n >= PER_HOUR) throw new PaymentError("resource-exhausted", "Too many tries - please wait a while and try again.");
    await ref.set({ n: n + 1, at: deps.serverTime() }, { merge: true });
  }

  // where Checkout comes back to: snakelist.com (or, when allowed, a local test server)
  function returnBase(data, cfg) {
    const base = safeUrl(data.returnBase || cfg.siteUrl || "https://snakelist.com/", cfg.allowLocalhost);
    if (!base) return null;
    const u = new URL(base);
    return u.origin + (u.pathname.endsWith("/") ? u.pathname : u.pathname.replace(/[^/]*$/, ""));
  }

  async function createSupportCheckout(request) {
    const cfg = deps.config();
    const data = (request && request.data) || {};
    // COMING SOON until the account holder has finished Stripe's live verification and switched it on
    if (cfg.open !== true) throw new PaymentError("failed-precondition", "Support payments aren't open yet.");
    if (isLiveKey(cfg.secretKey) && !cfg.allowLive) throw new PaymentError("failed-precondition", "Support payments aren't open yet.");
    const amt = validateAmount(data.amount);
    if (!amt.ok) throw new PaymentError("invalid-argument", amt.error);
    const requestId = String(data.requestId || "");
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(requestId)) throw new PaymentError("invalid-argument", "Missing request id.");
    const base = returnBase(data, cfg);
    if (!base) throw new PaymentError("invalid-argument", "Checkout can only return to snakelist.com.");
    await rateLimit(request);

    const params = {
      mode: "payment",
      submit_type: "pay",
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: amt.cents,
          product_data: {
            name: PRODUCT_NAME,
            description: "A voluntary contribution towards SnakeList's running costs and development. Not a charitable donation; it does not include SnakeList Plus."
          }
        }
      }],
      metadata: { kind: "support" },
      payment_intent_data: { metadata: { kind: "support" }, description: PRODUCT_NAME },
      allow_promotion_codes: false,
      success_url: base + "support/thanks/?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: base + "support/?status=cancelled"
    };
    if (cfg.automaticTax) params.automatic_tax = { enabled: true };
    const stripe = deps.stripe();
    // the same request id + amount = the same session (a double click never opens two)
    const session = await stripe.checkout.sessions.create(params, { idempotencyKey: "snakelist-support-" + requestId + "-" + amt.cents });
    log.info("support checkout created", { session: session.id });
    return { url: session.url, id: session.id };
  }

  // the thank-you page asks: was this session paid? Only the status comes back - no amount, no name, no email
  async function getSupportSession(request) {
    const data = (request && request.data) || {};
    const id = String(data.sessionId || "");
    if (!SESSION_ID.test(id)) throw new PaymentError("invalid-argument", "That isn't a checkout session.");
    let s;
    try { s = await deps.stripe().checkout.sessions.retrieve(id); } catch (e) {
      log.warn("support session not found", { message: e && e.message });
      return { status: "unknown", paid: false };
    }
    if (!s || s.mode !== "payment" || !s.metadata || s.metadata.kind !== "support") return { status: "unknown", paid: false };
    if (s.payment_status === "paid") return { status: "paid", paid: true };
    if (s.status === "expired") return { status: "cancelled", paid: false };
    return { status: "unpaid", paid: false };
  }

  const isSupportEvent = (event) => !!(event && SUPPORT_EVENTS.has(event.type) && event.data && event.data.object &&
    event.data.object.metadata && event.data.object.metadata.kind === "support");

  // called by payments.handleWebhook AFTER it has checked Stripe's signature; returns { status, body }
  async function handleSupportEvent(event) {
    const o = event.data.object;
    if (o.mode !== "payment") return { status: 200, body: "ignored" };
    const done = deps.db.collection("stripeEvents").doc(event.id);
    if ((await done.get()).exists) return { status: 200, body: "duplicate" };
    let status;
    if (event.type === "checkout.session.async_payment_succeeded") status = "paid";
    else if (event.type === "checkout.session.async_payment_failed") status = "failed";
    else status = o.payment_status === "paid" ? "paid" : "pending";   // completed: a bank payment can still be on its way
    const ref = deps.db.collection("supportPayments").doc(o.id);
    const old = await ref.get();
    // events can arrive out of order: a later "pending" never undoes "paid"
    if (old.exists && old.data().status === "paid" && status === "pending") status = "paid";
    await ref.set({
      kind: "support",
      status,
      amount: typeof o.amount_total === "number" ? o.amount_total : null,
      currency: o.currency || "eur",
      livemode: !!o.livemode,
      lastEvent: event.type,
      updated: deps.serverTime()
    }, { merge: true });
    await done.set({ type: event.type, kind: "support", at: deps.serverTime() });
    log.info("support payment recorded", { id: event.id, status });
    return { status: 200, body: "ok" };
  }

  return { createSupportCheckout, getSupportSession, handleSupportEvent, isSupportEvent };
}

module.exports = { makeSupport, validateAmount, MIN_CENTS, MAX_CENTS, PRESETS, PRODUCT_NAME, SUPPORT_EVENTS };
