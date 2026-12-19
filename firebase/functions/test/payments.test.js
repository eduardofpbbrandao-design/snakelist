// Offline tests for payments.js: an in-memory Firestore + Auth, and the real Stripe SDK with every network call
// replaced (only stripe.webhooks - signature maths, no network - is real). No Stripe account or key is used.
// Run: cd firebase/functions && npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Stripe = require("stripe");
const { makePayments, safeUrl, periodEnd, invoiceSubscription, keyMode } = require("../payments");

const PRICE = "price_1Uhap3Rrk4Su0TFbGHLi2gyQ";
const LIVE_PRICE = "price_1Uf5QmRp3maaJph4gsOnrtnQ";
const LIVE_WHSEC = "offline-LIVE-webhook-secret-for-tests-only";
const LIVE_KEY = "rk_live_" + "placeholder";
const WHSEC = "offline-webhook-secret-for-tests-only";
const DAY = 86400;

// ---------- in-memory Firestore (just what payments.js uses) ----------
function fakeDb() {
  const docs = new Map(); // path -> data
  const snap = (path) => ({ id: path.split("/").pop(), exists: docs.has(path), data: () => (docs.has(path) ? structuredClone(docs.get(path)) : undefined) });
  function query(coll, filters, lim) {
    return {
      where: (f, op, v) => query(coll, filters.concat([[f, op, v]]), lim),
      limit: (n) => query(coll, filters, n),
      get: async () => {
        let list = [...docs.keys()].filter((p) => p.startsWith(coll + "/") && !p.slice(coll.length + 1).includes("/"))
          .filter((p) => filters.every(([f, op, v]) => { const x = docs.get(p)[f]; return op === "in" ? v.includes(x) : x === v; }))
          .map(snap);
        if (lim) list = list.slice(0, lim);
        return { empty: list.length === 0, docs: list, size: list.length };
      }
    };
  }
  function doc(path) {
    return {
      id: path.split("/").pop(),
      get: async () => snap(path),
      set: async (data, opt) => { docs.set(path, Object.assign({}, opt && opt.merge ? docs.get(path) || {} : {}, data)); },
      collection: (n) => coll(path + "/" + n)
    };
  }
  function coll(path) { return Object.assign(query(path, [], 0), { doc: (id) => doc(path + "/" + id) }); }
  return { collection: coll, docs };
}
function fakeAuth(uids) {
  const users = new Map(uids.map((u) => [u, { uid: u, customClaims: {} }]));
  return {
    users, sets: 0,
    async getUser(uid) { if (!users.has(uid)) throw new Error("no user"); return structuredClone(users.get(uid)); },
    async setCustomUserClaims(uid, c) { this.sets++; users.get(uid).customClaims = structuredClone(c); }
  };
}

// ---------- a Stripe client that never touches the network ----------
function fakeStripe() {
  const s = new Stripe("offline-test-key-not-real");
  const calls = { customers: [], sessions: [], portal: [], retrieve: [] };
  const subs = new Map(); // id -> subscription object (what "Stripe" currently holds)
  let n = 0;
  s.customers.create = async (p, o) => { calls.customers.push([p, o]); return { id: "cus_" + (++n), metadata: p.metadata }; };
  s.customers.retrieve = async (id) => ({ id, metadata: {} });
  s.checkout.sessions.create = async (p, o) => { calls.sessions.push([p, o]); return { id: "cs_test_" + (++n), url: "https://checkout.stripe.com/c/pay/cs_test_" + n }; };
  s.billingPortal.sessions.create = async (p) => { calls.portal.push(p); return { url: "https://billing.stripe.com/p/session/test_" + (++n) }; };
  s.subscriptions.retrieve = async (id) => { calls.retrieve.push(id); if (!subs.has(id)) throw new Error("no such subscription"); return structuredClone(subs.get(id)); };
  return { s, calls, subs };
}
// a subscription in the current API shape (period on the items)
function sub(id, customer, uid, status, end, extra) {
  return Object.assign({
    id, object: "subscription", customer, status, livemode: false, metadata: { uid }, created: end - 365 * DAY,
    cancel_at_period_end: false, cancel_at: null, canceled_at: null, ended_at: null,
    items: { data: [{ quantity: 1, price: { id: PRICE, product: "prod_plus" }, current_period_start: end - 365 * DAY, current_period_end: end }] }
  }, extra || {});
}

function setup(opts) {
  opts = opts || {};
  const db = fakeDb(), auth = fakeAuth(["alice", "bob", "owner"]), st = fakeStripe();
  db.docs.set("admins/owner", { role: "creator" });
  const c0 = opts.cfg || {};
  const cfg = Object.assign({ mode: "test", launch: "closed", automaticTax: false, allowLocalhost: true }, c0,
    { test: Object.assign({ secretKey: "offline", webhookSecret: WHSEC, priceId: PRICE }, c0.test),
      live: Object.assign({ secretKey: "unset", webhookSecret: "unset", priceId: LIVE_PRICE }, c0.live) });
  st.modes = [];
  const p = makePayments({
    stripe: (mode) => { st.modes.push(mode); return st.s; }, db, auth, config: () => cfg,
    ts: (sec) => ({ seconds: sec, toMillis: () => sec * 1000 }), serverTime: () => "SERVER_TIME"
  });
  let ev = 0;
  // sends a signed event to the webhook exactly as Stripe would (signature made with the test secret)
  async function send(type, object, o) {
    o = o || {};
    const payload = JSON.stringify({ id: o.id || "evt_" + (++ev), object: "event", type, livemode: !!o.livemode, data: { object } });
    const header = st.s.webhooks.generateTestHeaderString({ payload, secret: o.secret || WHSEC });
    return p.handleWebhook(Buffer.from(payload), header);
  }
  return { db, auth, st, p, cfg, send };
}
const call = (uid, data, email) => ({ auth: uid ? { uid, token: { email: email || uid + "@example.test" } } : null, data });
const goodData = (extra) => Object.assign({ priceId: PRICE, successUrl: "https://snakelist.com/?plus=success", cancelUrl: "https://snakelist.com/?plus=cancel", requestId: "req_abcdef123", consents: { start: true, lose: true } }, extra || {});
const rejects = (pr, code) => assert.rejects(pr, (e) => { assert.equal(e.code, code); return true; });
const subDoc = (db, uid, id) => db.docs.get("customers/" + uid + "/subscriptions/" + id);

// ---------------------------------------------------------------- checkout
test("checkout: refuses a signed-out caller", async () => {
  const { p } = setup();
  await rejects(p.createCheckoutSession(call(null, goodData())), "unauthenticated");
});

test("checkout: only the allow-listed price, never another", async () => {
  const { p, st } = setup();
  await rejects(p.createCheckoutSession(call("owner", goodData({ priceId: "price_somethingCheaper" }))), "invalid-argument");
  assert.equal(st.calls.sessions.length, 0);
  const r = await p.createCheckoutSession(call("owner", goodData({ priceId: undefined })));
  assert.match(r.url, /^https:\/\/checkout\.stripe\.com\//);
  const [params, opts] = st.calls.sessions[0];
  assert.deepEqual(params.line_items, [{ price: PRICE, quantity: 1 }]);
  assert.equal(params.mode, "subscription");
  assert.equal(params.client_reference_id, "owner");
  assert.equal(params.metadata.uid, "owner");
  assert.equal(params.subscription_data.metadata.uid, "owner");
  assert.equal(params.allow_promotion_codes, false);
  assert.equal(params.automatic_tax, undefined);
  assert.equal(opts.idempotencyKey, "snakelist-checkout-owner-req_abcdef123");
});

test("checkout: no price configured -> switched off", async () => {
  const { p } = setup({ cfg: { test: { priceId: "" } } });
  await rejects(p.createCheckoutSession(call("owner", goodData())), "failed-precondition");
});

test("checkout: return addresses only on snakelist.com (or localhost when allowed)", async () => {
  const { p, st } = setup();
  await rejects(p.createCheckoutSession(call("owner", goodData({ successUrl: "https://evil.example/?plus=success" }))), "invalid-argument");
  await rejects(p.createCheckoutSession(call("owner", goodData({ cancelUrl: "http://snakelist.com/" }))), "invalid-argument");
  await rejects(p.createCheckoutSession(call("owner", goodData({ successUrl: "https://snakelist.com.evil.example/" }))), "invalid-argument");
  await p.createCheckoutSession(call("owner", goodData({ successUrl: "http://localhost:8080/?plus=success" })));
  assert.equal(st.calls.sessions.length, 1);
  assert.equal(safeUrl("http://localhost:8080/", false), null);
  assert.equal(safeUrl("https://www.snakelist.com/x?plus=cancel", false), "https://www.snakelist.com/x?plus=cancel");
  assert.equal(safeUrl("https://user:pw@snakelist.com/", false), null);
});

test("checkout: both EU consents and a request id are required", async () => {
  const { p } = setup();
  await rejects(p.createCheckoutSession(call("owner", goodData({ consents: { start: true } }))), "invalid-argument");
  await rejects(p.createCheckoutSession(call("owner", goodData({ requestId: "x" }))), "invalid-argument");
});

test("checkout: closed (default) -> only admins, test mode only", async () => {
  let s = setup();
  await rejects(s.p.createCheckoutSession(call("alice", goodData())), "permission-denied");
  assert.equal(s.st.calls.sessions.length, 0, "a normal account can't open checkout while sales are closed");
  const r = await s.p.createCheckoutSession(call("owner", goodData()));
  assert.match(r.url, /^https:\/\/checkout\.stripe\.com\//);
  assert.deepEqual(s.st.modes.filter(Boolean), ["test"], "the test client was used");
  // closed + live mode: nobody, not even the owner, can pay real money
  s = setup({ cfg: { mode: "live", live: { secretKey: LIVE_KEY, webhookSecret: LIVE_WHSEC } } });
  await rejects(s.p.createCheckoutSession(call("owner", goodData({ priceId: LIVE_PRICE }))), "failed-precondition");
  assert.equal(s.st.calls.sessions.length, 0);
  // an unknown launch value is "closed"
  for (const v of ["open", "true", "", undefined, "PUBLIC"]) {
    s = setup({ cfg: { launch: v } });
    await rejects(s.p.createCheckoutSession(call("alice", goodData())), "permission-denied");
  }
});

test("checkout: testers -> admins only, in the selected mode (the owner's one real purchase)", async () => {
  let s = setup({ cfg: { launch: "testers", mode: "live", live: { secretKey: LIVE_KEY, webhookSecret: LIVE_WHSEC } } });
  await rejects(s.p.createCheckoutSession(call("alice", goodData({ priceId: LIVE_PRICE }))), "permission-denied");
  await s.p.createCheckoutSession(call("owner", goodData({ priceId: LIVE_PRICE })));
  const [params, o] = s.st.calls.sessions[0];
  assert.deepEqual(params.line_items, [{ price: LIVE_PRICE, quantity: 1 }], "live mode sells the LIVE price");
  assert.match(o.idempotencyKey, /^snakelist-checkout-live-owner-/);
  assert.equal(s.db.docs.get("customers/owner").stripeLiveCustomerId, "cus_1", "the live customer is kept apart");
  assert.equal(s.db.docs.get("customers/owner").stripeCustomerId, undefined);
  assert.ok(s.st.modes.includes("live") && !s.st.modes.includes("test"));
  // the test price is refused in live mode, and the live price in test mode
  await rejects(s.p.createCheckoutSession(call("owner", goodData({ priceId: PRICE, requestId: "req_other_one" }))), "invalid-argument");
  s = setup({ cfg: { launch: "testers" } });
  await rejects(s.p.createCheckoutSession(call("owner", goodData({ priceId: LIVE_PRICE }))), "invalid-argument");
});

test("checkout: public -> everyone signed in, but only with live mode and a live key", async () => {
  let s = setup({ cfg: { launch: "public", mode: "live", live: { secretKey: LIVE_KEY, webhookSecret: LIVE_WHSEC } } });
  await s.p.createCheckoutSession(call("alice", goodData({ priceId: LIVE_PRICE })));
  assert.equal(s.st.calls.sessions.length, 1);
  // public + test mode: refused (nobody gets Plus with a test card)
  s = setup({ cfg: { launch: "public" } });
  await rejects(s.p.createCheckoutSession(call("alice", goodData())), "failed-precondition");
  // live mode without a live key ("unset", or a test key by mistake): refused
  for (const k of ["unset", "sk_test_" + "x", "offline"]) {
    s = setup({ cfg: { launch: "public", mode: "live", live: { secretKey: k } } });
    await rejects(s.p.createCheckoutSession(call("alice", goodData({ priceId: LIVE_PRICE }))), "failed-precondition");
    assert.equal(s.st.calls.sessions.length, 0);
  }
  // a live key put in the TEST configuration by mistake: refused
  s = setup({ cfg: { launch: "testers", test: { secretKey: LIVE_KEY } } });
  await rejects(s.p.createCheckoutSession(call("owner", goodData())), "failed-precondition");
  assert.equal(keyMode("rk_live_x"), "live"); assert.equal(keyMode("sk_test_x"), "test"); assert.equal(keyMode("unset"), null);
});

test("checkout: a tester's test subscription doesn't block a real purchase (and the other way round)", async () => {
  const s = setup({ cfg: { launch: "testers", mode: "live", live: { secretKey: LIVE_KEY, webhookSecret: LIVE_WHSEC } } });
  s.db.docs.set("customers/owner/subscriptions/sub_t", { status: "active", livemode: false });
  await s.p.createCheckoutSession(call("owner", goodData({ priceId: LIVE_PRICE })));
  s.db.docs.set("customers/owner/subscriptions/sub_l", { status: "active", livemode: true });
  await rejects(s.p.createCheckoutSession(call("owner", goodData({ priceId: LIVE_PRICE, requestId: "req_again_123" }))), "already-exists");
});

test("portal: existing members can still manage their subscription while sales are closed", async () => {
  const s = setup();
  s.db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  const r = await s.p.createPortalSession(call("alice", { returnUrl: "https://snakelist.com/" }));
  assert.match(r.url, /^https:\/\/billing\.stripe\.com\//);
});

test("checkout: one Stripe customer per account, stored in customers/{uid}", async () => {
  const { p, st, db } = setup();
  await p.createCheckoutSession(call("owner", goodData()));
  await p.createCheckoutSession(call("owner", goodData({ requestId: "req_second_click" })));
  assert.equal(st.calls.customers.length, 1);
  assert.equal(st.calls.customers[0][1].idempotencyKey, "snakelist-customer-owner");
  assert.equal(st.calls.customers[0][0].metadata.firebaseUID, "owner");
  assert.equal(db.docs.get("customers/owner").stripeCustomerId, "cus_1");
  assert.equal(st.calls.sessions[1][0].customer, "cus_1");
});

test("checkout: automatic tax only when the setting is on", async () => {
  const { p, st } = setup({ cfg: { automaticTax: true } });
  await p.createCheckoutSession(call("owner", goodData()));
  assert.deepEqual(st.calls.sessions[0][0].automatic_tax, { enabled: true });
  assert.equal(st.calls.sessions[0][0].customer_update.address, "auto");
});

test("checkout: someone who already has Plus is not charged twice", async () => {
  const { p, db } = setup();
  db.docs.set("customers/owner/subscriptions/sub_x", { status: "active" });
  await rejects(p.createCheckoutSession(call("owner", goodData())), "already-exists");
});

// ---------------------------------------------------------------- portal
test("portal: signed in, own customer only, return to snakelist.com", async () => {
  const { p, st, db } = setup();
  await rejects(p.createPortalSession(call(null, { returnUrl: "https://snakelist.com/" })), "unauthenticated");
  await rejects(p.createPortalSession(call("alice", { returnUrl: "https://snakelist.com/" })), "failed-precondition");
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  await rejects(p.createPortalSession(call("alice", { returnUrl: "https://evil.example/" })), "invalid-argument");
  const r = await p.createPortalSession(call("alice", { returnUrl: "https://snakelist.com/" }));
  assert.match(r.url, /^https:\/\/billing\.stripe\.com\//);
  assert.deepEqual(st.calls.portal[0], { customer: "cus_alice", return_url: "https://snakelist.com/" });
  assert.equal(st.calls.customers.length, 0, "the portal never creates customers");
});

// ---------------------------------------------------------------- webhook
test("webhook: a bad or missing signature is rejected and nothing is written", async () => {
  const { send, db, st, p } = setup();
  const r = await send("customer.subscription.created", sub("sub_1", "cus_a", "alice", "active", 2e9), { secret: "a-different-secret" });
  assert.equal(r.status, 400);
  assert.equal((await p.handleWebhook(Buffer.from("{}"), undefined)).status, 400);
  // a correctly signed body that was changed afterwards
  const payload = JSON.stringify({ id: "evt_t", type: "invoice.paid", data: { object: {} } });
  const header = st.s.webhooks.generateTestHeaderString({ payload, secret: WHSEC });
  assert.equal((await p.handleWebhook(Buffer.from(payload.replace("invoice.paid", "invoice.payment_failed")), header)).status, 400);
  assert.equal([...db.docs.keys()].filter((k) => k.startsWith("customers/") || k.startsWith("stripeEvents/")).length, 0);
});

test("webhook: checkout completed -> subscription active, claim set for the RIGHT account only", async () => {
  const { send, db, st, auth } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  db.docs.set("customers/bob", { stripeCustomerId: "cus_bob" });
  const end = Math.floor(Date.now() / 1000) + 365 * DAY;
  st.subs.set("sub_A", sub("sub_A", "cus_alice", "alice", "active", end));
  const r = await send("checkout.session.completed", { id: "cs_1", object: "checkout.session", mode: "subscription", customer: "cus_alice", subscription: "sub_A", client_reference_id: "alice", metadata: { uid: "alice" } });
  assert.equal(r.status, 200);
  const d = subDoc(db, "alice", "sub_A");
  assert.equal(d.status, "active");
  assert.equal(d.price, PRICE);
  assert.equal(d.current_period_end.seconds, end);
  assert.equal(d.cancel_at_period_end, false);
  assert.equal(auth.users.get("alice").customClaims.stripeRole, "subscriber");
  assert.equal(auth.users.get("bob").customClaims.stripeRole, undefined);
  assert.equal(subDoc(db, "bob", "sub_A"), undefined);
});

test("webhook: the account comes from OUR customer record, not from metadata someone could fake", async () => {
  const { send, db, st, auth } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  st.subs.set("sub_B", sub("sub_B", "cus_alice", "bob", "active", 2e9)); // metadata says bob, customer is alice's
  await send("customer.subscription.created", st.subs.get("sub_B"));
  assert.equal(subDoc(db, "alice", "sub_B").status, "active");
  assert.equal(subDoc(db, "bob", "sub_B"), undefined);
  assert.equal(auth.users.get("bob").customClaims.stripeRole, undefined);
});

test("webhook: renewal (invoice.paid / subscription.updated) moves current_period_end on", async () => {
  const { send, db, st } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  const end1 = Math.floor(Date.now() / 1000) + 10 * DAY, end2 = end1 + 365 * DAY;
  st.subs.set("sub_R", sub("sub_R", "cus_alice", "alice", "active", end1));
  await send("customer.subscription.created", st.subs.get("sub_R"));
  assert.equal(subDoc(db, "alice", "sub_R").current_period_end.seconds, end1);
  st.subs.set("sub_R", sub("sub_R", "cus_alice", "alice", "active", end2));
  // invoice in the current API shape (subscription under parent.subscription_details)
  await send("invoice.paid", { id: "in_1", object: "invoice", customer: "cus_alice", parent: { type: "subscription_details", subscription_details: { subscription: "sub_R" } } });
  assert.equal(subDoc(db, "alice", "sub_R").current_period_end.seconds, end2);
  // and the older shapes still work
  const end3 = end2 + 365 * DAY;
  st.subs.set("sub_R", Object.assign(sub("sub_R", "cus_alice", "alice", "active", end3), { current_period_end: end3 }));
  await send("customer.subscription.updated", st.subs.get("sub_R"));
  assert.equal(subDoc(db, "alice", "sub_R").current_period_end.seconds, end3);
  assert.equal(invoiceSubscription({ subscription: "sub_old" }), "sub_old");
  assert.equal(periodEnd({ current_period_end: 5 }), 5);
});

test("webhook: cancel at period end keeps Plus until the end; deletion removes it", async () => {
  const { send, db, st, auth } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  const end = Math.floor(Date.now() / 1000) + 100 * DAY;
  st.subs.set("sub_C", sub("sub_C", "cus_alice", "alice", "active", end));
  await send("customer.subscription.created", st.subs.get("sub_C"));
  st.subs.set("sub_C", sub("sub_C", "cus_alice", "alice", "active", end, { cancel_at_period_end: true, cancel_at: end, canceled_at: end - 100 * DAY }));
  await send("customer.subscription.updated", st.subs.get("sub_C"));
  let d = subDoc(db, "alice", "sub_C");
  assert.equal(d.status, "active");
  assert.equal(d.cancel_at_period_end, true);
  assert.equal(d.cancel_at.seconds, end);
  assert.equal(d.canceled_at.seconds, end - 100 * DAY);
  assert.equal(auth.users.get("alice").customClaims.stripeRole, "subscriber", "still Plus until the period ends");
  st.subs.set("sub_C", sub("sub_C", "cus_alice", "alice", "canceled", end, { cancel_at_period_end: true, canceled_at: end - 100 * DAY, ended_at: end }));
  await send("customer.subscription.deleted", st.subs.get("sub_C"));
  d = subDoc(db, "alice", "sub_C");
  assert.equal(d.status, "canceled");
  assert.equal(d.ended_at.seconds, end);
  assert.equal(auth.users.get("alice").customClaims.stripeRole, undefined, "claim removed");
});

test("webhook: payment failed -> past_due, not active, claim removed", async () => {
  const { send, db, st, auth } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  auth.users.get("alice").customClaims = { other: 1 };
  st.subs.set("sub_F", sub("sub_F", "cus_alice", "alice", "active", 2e9));
  await send("customer.subscription.created", st.subs.get("sub_F"));
  assert.equal(auth.users.get("alice").customClaims.stripeRole, "subscriber");
  st.subs.set("sub_F", sub("sub_F", "cus_alice", "alice", "past_due", 2e9));
  await send("invoice.payment_failed", { id: "in_2", object: "invoice", customer: "cus_alice", subscription: "sub_F" });
  assert.equal(subDoc(db, "alice", "sub_F").status, "past_due");
  assert.deepEqual(auth.users.get("alice").customClaims, { other: 1 }, "stripeRole gone, other claims kept");
});

test("webhook: the same event twice is handled once", async () => {
  const { send, db, st } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  st.subs.set("sub_D", sub("sub_D", "cus_alice", "alice", "active", 2e9));
  const r1 = await send("customer.subscription.created", st.subs.get("sub_D"), { id: "evt_same" });
  const r2 = await send("customer.subscription.created", st.subs.get("sub_D"), { id: "evt_same" });
  assert.equal(r1.body, "ok");
  assert.equal(r2.status, 200);
  assert.equal(r2.body, "duplicate");
  assert.equal(st.calls.retrieve.length, 1);
  assert.equal(db.docs.get("stripeEvents/evt_same").type, "customer.subscription.created");
});

test("webhook: live events need the LIVE secret; a mode mix-up is ignored; other event types ignored", async () => {
  const { send, db, st } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  st.subs.set("sub_L", sub("sub_L", "cus_alice", "alice", "active", 2e9));
  // no live secret configured: a "live" event can only be signed with the test secret -> mix-up, nothing written
  const r = await send("customer.subscription.created", st.subs.get("sub_L"), { livemode: true });
  assert.match(r.body, /mix-up/);
  assert.equal(subDoc(db, "alice", "sub_L"), undefined);
  // signed with an unknown secret: rejected
  assert.equal((await send("customer.subscription.created", st.subs.get("sub_L"), { livemode: true, secret: LIVE_WHSEC })).status, 400);
  assert.equal((await send("charge.refunded", { id: "ch_1" })).body, "ignored");
});

test("webhook: real (live) subscribers keep being handled even when sales are closed again", async () => {
  const s = setup({ cfg: { launch: "closed", mode: "test", live: { secretKey: LIVE_KEY, webhookSecret: LIVE_WHSEC } } });
  s.db.docs.set("customers/alice", { stripeLiveCustomerId: "cus_live_alice", stripeCustomerId: "cus_test_alice" });
  s.st.subs.set("sub_live", Object.assign(sub("sub_live", "cus_live_alice", "alice", "active", 2e9), { livemode: true }));
  const r = await s.send("invoice.paid", { id: "in_1", subscription: "sub_live" }, { livemode: true, secret: LIVE_WHSEC });
  assert.equal(r.body, "ok");
  assert.equal(subDoc(s.db, "alice", "sub_live").livemode, true);
  assert.equal(s.auth.users.get("alice").customClaims.stripeRole, "subscriber");
  assert.ok(s.st.modes.includes("live"), "the live client read the subscription");
  // the live customer id is never confused with the test one
  assert.equal(s.db.docs.get("customers/alice").stripeCustomerId, "cus_test_alice");
});

test("portal: a live subscriber gets the live portal; a test subscriber the test one", async () => {
  const s = setup({ cfg: { live: { secretKey: LIVE_KEY, webhookSecret: LIVE_WHSEC } } });
  s.db.docs.set("customers/alice", { stripeLiveCustomerId: "cus_live_alice", stripeCustomerId: "cus_test_alice" });
  s.db.docs.set("customers/alice/subscriptions/sub_l", { status: "active", livemode: true });
  await s.p.createPortalSession(call("alice", { returnUrl: "https://snakelist.com/" }));
  assert.equal(s.st.calls.portal.pop().customer, "cus_live_alice");
  s.db.docs.set("customers/alice/subscriptions/sub_l", { status: "canceled", livemode: true });
  s.db.docs.set("customers/alice/subscriptions/sub_t", { status: "active", livemode: false });
  await s.p.createPortalSession(call("alice", { returnUrl: "https://snakelist.com/" }));
  assert.equal(s.st.calls.portal.pop().customer, "cus_test_alice");
});

test("setup check: admins only, and it never returns a key or signing secret", async () => {
  const s = setup({ cfg: { live: { secretKey: "rk_" + "live_SECRETVALUE123", webhookSecret: "whsec" + "_LIVESECRET456" }, test: { secretKey: "rk_" + "test_SECRETVALUE789", webhookSecret: "whsec" + "_TESTSECRET000" } } });
  await rejects(s.p.checkSetup(call("alice", {})), "permission-denied");
  s.st.s.prices.retrieve = async (id) => ({ id, active: true, currency: "eur", unit_amount: 499, recurring: { interval: "year", interval_count: 1 }, livemode: id === LIVE_PRICE });
  s.st.s.webhookEndpoints.list = async () => ({ data: [{ id: "we_1", url: "https://europe-west1-x.cloudfunctions.net/stripeWebhook", status: "enabled",
    enabled_events: ["checkout.session.completed", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "invoice.paid", "invoice.payment_failed"] }] });
  s.st.s.billingPortal.configurations.list = async () => ({ data: [{ id: "bpc_1", active: true, features: { subscription_cancel: { enabled: true, mode: "at_period_end" },
    payment_method_update: { enabled: true }, invoice_history: { enabled: true }, subscription_update: { enabled: false } } }] });
  const r = await s.p.checkSetup(call("owner", {}));
  const txt = JSON.stringify(r);
  for (const secret of ["SECRETVALUE", "LIVESECRET", "TESTSECRET", "rk_live_", "whsec_"]) assert.ok(!txt.includes(secret), "must not leak " + secret);
  assert.equal(r.modes.live.ok, true); assert.equal(r.modes.test.ok, true); assert.equal(r.readyToOpen, true);
  assert.equal(r.modes.live.key.kind, "restricted");
  // a wrong price, a missing event and plan switching are each caught
  s.st.s.prices.retrieve = async (id) => ({ id, active: true, currency: "eur", unit_amount: 999, recurring: { interval: "month", interval_count: 1 }, livemode: true });
  s.st.s.webhookEndpoints.list = async () => ({ data: [{ id: "we_1", url: "https://x/stripeWebhook", status: "enabled", enabled_events: ["invoice.paid"] }] });
  s.st.s.billingPortal.configurations.list = async () => { const e = new Error("no"); e.type = "StripePermissionError"; throw e; };
  const r2 = await s.p.checkSetup(call("owner", {}));
  assert.equal(r2.modes.live.price.ok, false); assert.equal(r2.modes.live.webhook.ok, false);
  assert.ok(r2.modes.live.webhook.endpoints[0].missingEvents.includes("checkout.session.completed"));
  assert.equal(r2.modes.live.portal.checked, false); assert.match(r2.modes.live.portal.why, /isn't allowed/);
  assert.equal(r2.readyToOpen, false);
  // nothing configured for live: reported, not "ok"
  const s3 = setup();
  const r3 = await s3.p.checkSetup(call("owner", {}));
  assert.equal(r3.modes.live.configured, false); assert.equal(r3.readyToOpen, false);
});

test("webhook: a Dashboard/test-clock customer tagged with firebaseUID is found, without replacing the account's own customer", async () => {
  const { send, db, st, auth } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  st.s.customers.retrieve = async (id) => ({ id, metadata: id === "cus_clock" ? { firebaseUID: "alice" } : {} });
  st.subs.set("sub_T", sub("sub_T", "cus_clock", undefined, "active", 2e9, { metadata: {} }));
  await send("customer.subscription.created", st.subs.get("sub_T"));
  assert.equal(subDoc(db, "alice", "sub_T").status, "active");
  assert.equal(db.docs.get("customers/alice").stripeCustomerId, "cus_alice");
  assert.equal(auth.users.get("alice").customClaims.stripeRole, "subscriber");
});

test("moving from the extension: its customers/{uid}.stripeId is reused (no second Stripe customer)", async () => {
  const { p, send, db, st, auth } = setup();
  db.docs.set("customers/owner", { stripeId: "cus_fromExtension", stripeLink: "x" });
  await p.createCheckoutSession(call("owner", goodData()));
  assert.equal(st.calls.customers.length, 0);
  assert.equal(st.calls.sessions[0][0].customer, "cus_fromExtension");
  st.subs.set("sub_E", sub("sub_E", "cus_fromExtension", undefined, "active", 2e9, { metadata: {} }));
  await send("customer.subscription.created", st.subs.get("sub_E"));
  assert.equal(subDoc(db, "owner", "sub_E").status, "active");
  assert.equal(auth.users.get("owner").customClaims.stripeRole, "subscriber");
});

test("webhook: a subscription nobody can be matched to is skipped (no claim for anyone)", async () => {
  const { send, db, st, auth } = setup();
  st.subs.set("sub_X", sub("sub_X", "cus_unknown", undefined, "active", 2e9, { metadata: {} }));
  const r = await send("customer.subscription.created", st.subs.get("sub_X"));
  assert.equal(r.status, 200);
  assert.equal([...db.docs.keys()].filter((k) => k.startsWith("customers/")).length, 0);
  assert.ok([...auth.users.values()].every((u) => !u.customClaims.stripeRole));
});

test("webhook: a second, cancelled subscription doesn't remove Plus while another is active", async () => {
  const { send, db, st, auth } = setup();
  db.docs.set("customers/alice", { stripeCustomerId: "cus_alice" });
  st.subs.set("sub_1", sub("sub_1", "cus_alice", "alice", "active", 2e9));
  st.subs.set("sub_2", sub("sub_2", "cus_alice", "alice", "canceled", 2e9));
  await send("customer.subscription.created", st.subs.get("sub_1"));
  await send("customer.subscription.deleted", st.subs.get("sub_2"));
  assert.equal(auth.users.get("alice").customClaims.stripeRole, "subscriber");
});
