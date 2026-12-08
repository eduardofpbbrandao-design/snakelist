/* SnakeList Plus payments - the logic behind the three Cloud Functions in index.js, written so it can be tested
   without Firebase or Stripe (test/payments.test.js passes in fakes).

   Data (Firestore, written ONLY here - the Admin SDK ignores firestore.rules, and the rules let no app write it):
     customers/{uid}                       { stripeCustomerId, email, updated }  (stripeId = made by the old extension)
     customers/{uid}/subscriptions/{subId} { status, price, product, current_period_end (Timestamp), cancel_at_period_end,
                                             cancel_at, canceled_at, ended_at, livemode, ... }   <- events/core.js reads this
     stripeEvents/{eventId}                { type, at }   (webhook events already handled: a repeat is ignored)
   Auth: custom claim stripeRole = "subscriber" while any subscription of the account is active or trialing
   (firestore.rules isSubscriber() checks it), removed otherwise.

   Nothing secret lives in this file: the Stripe key and webhook signing secret come from Secret Manager (index.js). */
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
// the account's Stripe customer: ours (stripeCustomerId) or, from before the move, the extension's (stripeId)
const cusOf = (d) => (d && (d.stripeCustomerId || d.stripeId)) || null;
const idOf = (x) => (typeof x === "string" ? x : x && x.id ? x.id : null);

/**
 * deps: {
 *   stripe()            -> a Stripe client (created with the secret key at call time)
 *   db                  -> Firestore (Admin SDK)
 *   auth                -> Firebase Auth (Admin SDK): getUser, setCustomUserClaims
 *   ts(seconds)         -> a Firestore Timestamp
 *   serverTime()        -> FieldValue.serverTimestamp()
 *   config()            -> { priceId, allowLocalhost, automaticTax, allowLive, salesOpen, checkoutOpenTo, secretKey, webhookSecret }
 *   log                 -> { info, warn, error }
 *   support             -> optional: support.js makeSupport(...) - its checkout events are handed to it after the signature check
 * }
 */
function makePayments(deps) {
  const log = deps.log || { info() {}, warn() {}, error() {} };
  const customers = () => deps.db.collection("customers");

  async function customerIdFor(uid, email, stripe, create) {
    const ref = customers().doc(uid);
    const snap = await ref.get();
    const known = snap.exists ? cusOf(snap.data()) : null;
    if (known || !create) return known || null;
    // one Stripe customer per account; the idempotency key stops two quick clicks from making two
    const c = await stripe.customers.create(
      { email: email || undefined, metadata: { firebaseUID: uid } },
      { idempotencyKey: "snakelist-customer-" + uid }
    );
    await ref.set({ stripeCustomerId: c.id, email: email || null, updated: deps.serverTime() }, { merge: true });
    return c.id;
  }

  async function hasActive(uid) {
    const q = await customers().doc(uid).collection("subscriptions").where("status", "in", ACTIVE).get();
    return !q.empty;
  }

  function requireUser(request) {
    if (!request || !request.auth || !request.auth.uid) throw new PaymentError("unauthenticated", "Please sign in first.");
    return request.auth;
  }

  async function createCheckoutSession(request) {
    const user = requireUser(request);
    const cfg = deps.config();
    const data = (request && request.data) || {};
    if (!/^price_\w+$/.test(cfg.priceId || "")) throw new PaymentError("failed-precondition", "Payments aren't switched on yet.");
    if (data.priceId && data.priceId !== cfg.priceId) throw new PaymentError("invalid-argument", "That price can't be bought here.");
    if (isLiveKey(cfg.secretKey) && !cfg.allowLive) throw new PaymentError("failed-precondition", "Payments aren't switched on yet.");
    // H17: SnakeList Plus is "Coming soon" until the account holder has finished Stripe's live verification. Until
    // PLUS_SALES_OPEN is explicitly true (default false - closed) checkout is the TESTER path only: never with a live
    // key, and only for accounts in Firestore admins/{uid} (checked below whatever CHECKOUT_OPEN_TO says).
    const salesOpen = cfg.salesOpen === true;
    if (!salesOpen && isLiveKey(cfg.secretKey)) throw new PaymentError("failed-precondition", "SnakeList Plus isn't on sale yet.");
    if (!data.consents || data.consents.start !== true || data.consents.lose !== true) {
      throw new PaymentError("invalid-argument", "Please tick both boxes first.");
    }
    const successUrl = safeUrl(data.successUrl, cfg.allowLocalhost), cancelUrl = safeUrl(data.cancelUrl, cfg.allowLocalhost);
    if (!successUrl || !cancelUrl) throw new PaymentError("invalid-argument", "Checkout can only return to snakelist.com.");
    const requestId = String(data.requestId || "");
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(requestId)) throw new PaymentError("invalid-argument", "Missing request id.");
    // while testing (sandbox) - and always while sales are closed - only accounts listed in Firestore admins/{uid} may open checkout
    if (!salesOpen || cfg.checkoutOpenTo !== "everyone") {
      const adm = await deps.db.collection("admins").doc(user.uid).get();
      if (!adm.exists) throw new PaymentError("permission-denied", salesOpen ? "Payments aren't switched on yet." : "SnakeList Plus isn't on sale yet.");
    }
    if (await hasActive(user.uid)) throw new PaymentError("already-exists", "You already have SnakeList Plus.");

    const stripe = deps.stripe();
    const email = user.token && user.token.email;
    const customer = await customerIdFor(user.uid, email, stripe, true);
    const params = {
      mode: "subscription",
      customer,
      line_items: [{ price: cfg.priceId, quantity: 1 }],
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
    const session = await stripe.checkout.sessions.create(params, { idempotencyKey: "snakelist-checkout-" + user.uid + "-" + requestId });
    log.info("checkout session created", { uid: user.uid, session: session.id });
    return { url: session.url, id: session.id };
  }

  async function createPortalSession(request) {
    const user = requireUser(request);
    const cfg = deps.config();
    const data = (request && request.data) || {};
    const returnUrl = safeUrl(data.returnUrl, cfg.allowLocalhost);
    if (!returnUrl) throw new PaymentError("invalid-argument", "The portal can only return to snakelist.com.");
    const stripe = deps.stripe();
    const customer = await customerIdFor(user.uid, null, stripe, false);
    if (!customer) throw new PaymentError("failed-precondition", "There's no subscription on this account yet.");
    const s = await stripe.billingPortal.sessions.create({ customer, return_url: returnUrl });
    return { url: s.url };
  }

  // which account a Stripe customer belongs to: our own customers/{uid}.stripeCustomerId first (we created it;
  // stripeId if the old extension made it),
  // then the uid we put in the customer's / subscription's metadata
  async function uidFor(customerId, sub, stripe) {
    if (customerId) {
      for (const field of ["stripeCustomerId", "stripeId"]) {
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
  async function syncSubscription(subId, stripe, hintUid) {
    const sub = await stripe.subscriptions.retrieve(subId);
    const customerId = idOf(sub.customer);
    let uid = await uidFor(customerId, sub, stripe);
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
      if (!csnap.exists || !cusOf(csnap.data())) await cref.set({ stripeCustomerId: customerId, updated: deps.serverTime() }, { merge: true });
    }
    const role = await syncClaim(uid);
    return { uid, status: sub.status, subscriber: role };
  }

  // the webhook: req.rawBody is the exact bytes Stripe sent (Cloud Functions keeps them); returns { status, body }
  async function handleWebhook(rawBody, signature) {
    const cfg = deps.config();
    const stripe = deps.stripe();
    let event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, cfg.webhookSecret);
    } catch (e) {
      log.warn("webhook signature check failed");
      return { status: 400, body: "Bad signature" };
    }
    if (event.livemode && !cfg.allowLive) { log.warn("live event ignored (live mode is off)", { id: event.id }); return { status: 200, body: "ignored (live mode off)" }; }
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
        if (!snap.exists || !cusOf(snap.data())) await ref.set({ stripeCustomerId: cus, updated: deps.serverTime() }, { merge: true });
      }
    } else if (event.type.indexOf("customer.subscription.") === 0) {
      subId = o.id;
    } else {
      subId = invoiceSubscription(o);
    }
    let result = null;
    if (subId) result = await syncSubscription(subId, stripe, hintUid);
    await done.set({ type: event.type, at: deps.serverTime() });
    log.info("webhook handled", { id: event.id, type: event.type, uid: result && result.uid, status: result && result.status });
    return { status: 200, body: "ok" };
  }

  return { createCheckoutSession, createPortalSession, handleWebhook, syncSubscription, syncClaim };
}

module.exports = { makePayments, PaymentError, safeUrl, periodEnd, invoiceSubscription, isLiveKey, ACTIVE };
