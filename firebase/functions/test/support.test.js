// Offline tests for support.js (Support SnakeList - voluntary contributions): an in-memory Firestore + Auth and the real
// Stripe SDK with every network call replaced (only stripe.webhooks - signature maths, no network - is real).
// No Stripe account or key is used. Run: cd firebase/functions && npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Stripe = require("stripe");
const { makePayments } = require("../payments");
const { makeSupport, validateAmount, PRODUCT_NAME } = require("../support");

const WHSEC = "offline-webhook-secret-for-tests-only";

function fakeDb() {
  const docs = new Map();
  const snap = (path) => ({ id: path.split("/").pop(), exists: docs.has(path), data: () => (docs.has(path) ? structuredClone(docs.get(path)) : undefined) });
  function doc(path) {
    return {
      id: path.split("/").pop(),
      get: async () => snap(path),
      set: async (data, opt) => { docs.set(path, Object.assign({}, opt && opt.merge ? docs.get(path) || {} : {}, data)); },
      collection: (n) => coll(path + "/" + n)
    };
  }
  function query(path, filters) {
    return {
      where: (f, op, v) => query(path, filters.concat([[f, op, v]])),
      limit: () => query(path, filters),
      get: async () => {
        const list = [...docs.keys()].filter((p) => p.startsWith(path + "/") && !p.slice(path.length + 1).includes("/"))
          .filter((p) => filters.every(([f, op, v]) => { const x = docs.get(p)[f]; return op === "in" ? v.includes(x) : x === v; })).map(snap);
        return { empty: !list.length, docs: list, size: list.length };
      }
    };
  }
  function coll(path) { return Object.assign(query(path, []), { doc: (id) => doc(path + "/" + id) }); }
  return { collection: coll, docs };
}
function fakeAuth() {
  return { sets: 0, async getUser(uid) { return { uid, customClaims: {} }; }, async setCustomUserClaims() { this.sets++; } };
}
function fakeStripe() {
  const s = new Stripe("offline-test-key-not-real");
  const calls = { sessions: [], retrieve: [], subs: [] };
  const held = new Map();
  let n = 0;
  s.checkout.sessions.create = async (p, o) => { calls.sessions.push([p, o]); return { id: "cs_test_a1b2c3d4e5f6" + (++n), url: "https://checkout.stripe.com/c/pay/cs_test_" + n }; };
  s.checkout.sessions.retrieve = async (id) => { calls.retrieve.push(id); if (!held.has(id)) throw new Error("No such checkout.session"); return structuredClone(held.get(id)); };
  s.subscriptions.retrieve = async (id) => { calls.subs.push(id); throw new Error("no such subscription"); };
  s.customers.retrieve = async (id) => ({ id, metadata: {} });
  return { s, calls, held };
}

function setup(cfgOver) {
  const db = fakeDb(), auth = fakeAuth(), st = fakeStripe();
  let clock = Date.UTC(2026, 11, 8, 12);
  const scfg = Object.assign({ open: true, allowLive: false, allowLocalhost: true, automaticTax: false, secretKey: "offline", siteUrl: "https://snakelist.com/" }, cfgOver);
  const support = makeSupport({ stripe: () => st.s, db, serverTime: () => "SERVER_TIME", now: () => clock, config: () => scfg });
  const payments = makePayments({
    stripe: () => st.s, db, auth, ts: (x) => x, serverTime: () => "SERVER_TIME", support,
    config: () => ({ mode: "test", launch: "closed", allowLocalhost: true, test: { priceId: "price_test", secretKey: "offline", webhookSecret: WHSEC }, live: { secretKey: "unset", webhookSecret: "unset", priceId: "" } })
  });
  let ev = 0;
  async function send(type, object, o) {
    o = o || {};
    const payload = JSON.stringify({ id: o.id || "evt_s" + (++ev), object: "event", type, livemode: false, data: { object } });
    const header = st.s.webhooks.generateTestHeaderString({ payload, secret: o.secret || WHSEC });
    return payments.handleWebhook(Buffer.from(payload), header);
  }
  return { db, auth, st, support, payments, send, scfg, tick: (ms) => { clock += ms; } };
}
const call = (data, ip) => ({ auth: null, data, rawRequest: { ip: ip || "203.0.113.7", headers: {} } });
const good = (extra) => Object.assign({ amount: 5, requestId: "sup_abcdef123" }, extra || {});
const rejects = (pr, code) => assert.rejects(pr, (e) => { assert.equal(e.code, code); return true; });
const session = (id, extra) => Object.assign({ id, object: "checkout.session", mode: "payment", metadata: { kind: "support" }, amount_total: 500, currency: "eur", livemode: false, payment_status: "paid", status: "complete" }, extra || {});
const plusTouched = (db, auth) => auth.sets > 0 || [...db.docs.keys()].some((k) => k.startsWith("customers/"));

// ---------------------------------------------------------------- amount validation
test("amount: presets and typed amounts in euros become whole cents", () => {
  for (const [raw, cents] of [[1, 100], [3, 300], [5, 500], [10, 1000], [20, 2000], ["7.5", 750], ["7,50", 750], ["€12", 1200], ["12 EUR", 1200], [" 500 ", 50000], ["1.05", 105]]) {
    assert.deepEqual(validateAmount(raw), { ok: true, cents }, String(raw));
  }
});
test("amount: under EUR 1, over EUR 500, too many decimals, negative or not a number are refused", () => {
  for (const raw of [0, 0.5, "0.99", 500.01, "501", 1e9, "1.234", "-5", "abc", "", null, undefined, "5e2", "Infinity", "NaN", "1 000"]) {
    assert.equal(validateAmount(raw).ok, false, String(raw));
  }
  assert.match(validateAmount("0.5").error, /€1/);
  assert.match(validateAmount("600").error, /€500/);
});

// ---------------------------------------------------------------- checkout
test("checkout: closed (Coming soon) by default - nothing reaches Stripe", async () => {
  const { support, st } = setup({ open: false });
  await rejects(support.createSupportCheckout(call(good())), "failed-precondition");
  assert.equal(st.calls.sessions.length, 0);
});
test("checkout: a live key is refused unless live mode is switched on", async () => {
  const { support, st } = setup({ secretKey: "sk_live_placeholder" });
  await rejects(support.createSupportCheckout(call(good())), "failed-precondition");
  assert.equal(st.calls.sessions.length, 0);
});
test("checkout: one-off payment in euros, hosted Checkout, kind=support, product name, return URLs, idempotency key", async () => {
  const { support, st } = setup();
  const r = await support.createSupportCheckout(call(good({ amount: "7,50" })));
  assert.match(r.url, /^https:\/\/checkout\.stripe\.com\//);
  const [p, o] = st.calls.sessions[0];
  assert.equal(p.mode, "payment");
  assert.equal(p.line_items.length, 1);
  assert.equal(p.line_items[0].quantity, 1);
  assert.equal(p.line_items[0].price_data.currency, "eur");
  assert.equal(p.line_items[0].price_data.unit_amount, 750);
  assert.equal(p.line_items[0].price_data.product_data.name, "Support for SnakeList (voluntary contribution)");
  assert.equal(PRODUCT_NAME, p.line_items[0].price_data.product_data.name);
  assert.deepEqual(p.metadata, { kind: "support" });
  assert.deepEqual(p.payment_intent_data.metadata, { kind: "support" });
  assert.equal(p.success_url, "https://snakelist.com/support/thanks/?session_id={CHECKOUT_SESSION_ID}");
  assert.equal(p.cancel_url, "https://snakelist.com/support/?status=cancelled");
  assert.equal(p.customer, undefined);              // no account, no Stripe customer made by us
  assert.equal(p.subscription_data, undefined);     // never a subscription
  assert.equal(p.payment_method_types, undefined);  // Stripe's hosted page decides; we never see card numbers
  assert.equal(o.idempotencyKey, "snakelist-support-sup_abcdef123-750");
});
test("checkout: bad amounts, missing request id and foreign return addresses are refused before Stripe", async () => {
  const { support, st } = setup();
  await rejects(support.createSupportCheckout(call(good({ amount: 0.5 }))), "invalid-argument");
  await rejects(support.createSupportCheckout(call(good({ amount: 501 }))), "invalid-argument");
  await rejects(support.createSupportCheckout(call(good({ amount: "lots" }))), "invalid-argument");
  await rejects(support.createSupportCheckout(call(good({ requestId: "x" }))), "invalid-argument");
  await rejects(support.createSupportCheckout(call(good({ returnBase: "https://evil.example/" }))), "invalid-argument");
  await rejects(support.createSupportCheckout(call(good({ returnBase: "http://snakelist.com/" }))), "invalid-argument");
  assert.equal(st.calls.sessions.length, 0);
  await support.createSupportCheckout(call(good({ returnBase: "http://127.0.0.1:8123/" })));
  assert.equal(st.calls.sessions[0][0].success_url, "http://127.0.0.1:8123/support/thanks/?session_id={CHECKOUT_SESSION_ID}");
});
test("checkout: rate limit - 10 an hour from one address, then refused; another address or the next hour is fine", async () => {
  const { support, st, db, tick } = setup();
  for (let i = 0; i < 10; i++) await support.createSupportCheckout(call(good({ requestId: "sup_req_" + i + "abcd" })));
  await rejects(support.createSupportCheckout(call(good({ requestId: "sup_req_xabcd" }))), "resource-exhausted");
  await support.createSupportCheckout(call(good({ requestId: "sup_req_yabcd" }), "198.51.100.2"));
  tick(3600000);
  await support.createSupportCheckout(call(good({ requestId: "sup_req_zabcd" })));
  assert.equal(st.calls.sessions.length, 12);
  // the address itself is never stored
  for (const [k, v] of db.docs) assert.ok(!k.includes("203.0.113.7") && !JSON.stringify(v).includes("203.0.113.7"));
});

// ---------------------------------------------------------------- status for the thank-you page
test("status: paid / unpaid / cancelled / unknown, and nothing but the status comes back", async () => {
  const { support, st } = setup();
  st.held.set("cs_test_paid000001", session("cs_test_paid000001", { customer_details: { email: "someone@example.test", name: "Someone" } }));
  st.held.set("cs_test_open000001", session("cs_test_open000001", { payment_status: "unpaid", status: "open" }));
  st.held.set("cs_test_expd000001", session("cs_test_expd000001", { payment_status: "unpaid", status: "expired" }));
  st.held.set("cs_test_plus000001", session("cs_test_plus000001", { mode: "subscription", metadata: {} }));
  st.held.set("cs_test_pend000001", session("cs_test_pend000001", { payment_status: "unpaid", status: "complete" }));
  assert.deepEqual(await support.getSupportSession(call({ sessionId: "cs_test_paid000001" })), { status: "paid", paid: true });
  assert.deepEqual(await support.getSupportSession(call({ sessionId: "cs_test_open000001" })), { status: "unpaid", paid: false });
  assert.deepEqual(await support.getSupportSession(call({ sessionId: "cs_test_pend000001" })), { status: "unpaid", paid: false });
  assert.deepEqual(await support.getSupportSession(call({ sessionId: "cs_test_expd000001" })), { status: "cancelled", paid: false });
  assert.deepEqual(await support.getSupportSession(call({ sessionId: "cs_test_plus000001" })), { status: "unknown", paid: false });
  assert.deepEqual(await support.getSupportSession(call({ sessionId: "cs_test_nosuch00001" })), { status: "unknown", paid: false });
  await rejects(support.getSupportSession(call({ sessionId: "../../etc" })), "invalid-argument");
  await rejects(support.getSupportSession(call({})), "invalid-argument");
});

// ---------------------------------------------------------------- webhook
test("webhook: a bad signature is rejected and nothing is written", async () => {
  const { send, db } = setup();
  const r = await send("checkout.session.completed", session("cs_test_sig0000001"), { secret: "wrong-secret" });
  assert.equal(r.status, 400);
  assert.equal(db.docs.size, 0);
});
test("webhook: completed + paid -> recorded once with minimal data (no names, emails or card data)", async () => {
  const { send, db } = setup();
  const r = await send("checkout.session.completed", session("cs_test_min0000001", { customer_details: { email: "someone@example.test", name: "Someone", address: { country: "PT" } }, payment_method_types: ["card"] }));
  assert.deepEqual(r, { status: 200, body: "ok" });
  const d = db.docs.get("supportPayments/cs_test_min0000001");
  assert.deepEqual(Object.keys(d).sort(), ["amount", "currency", "kind", "lastEvent", "livemode", "status", "updated"]);
  assert.equal(d.status, "paid");
  assert.equal(d.kind, "support");
  assert.ok(!JSON.stringify(d).includes("example.test") && !JSON.stringify(d).includes("Someone"));
});
test("webhook: the same event twice is processed once", async () => {
  const { send, db } = setup();
  const obj = session("cs_test_dup0000001");
  assert.equal((await send("checkout.session.completed", obj, { id: "evt_dup_1" })).body, "ok");
  const first = db.docs.get("supportPayments/cs_test_dup0000001");
  db.docs.set("supportPayments/cs_test_dup0000001", Object.assign({}, first, { marker: "untouched" }));
  assert.equal((await send("checkout.session.completed", obj, { id: "evt_dup_1" })).body, "duplicate");
  assert.equal(db.docs.get("supportPayments/cs_test_dup0000001").marker, "untouched");
  assert.equal([...db.docs.keys()].filter((k) => k.startsWith("stripeEvents/")).length, 1);
});
test("webhook: a bank payment - completed (pending) then async succeeded or failed", async () => {
  const { send, db } = setup();
  await send("checkout.session.completed", session("cs_test_async00001", { payment_status: "unpaid" }));
  assert.equal(db.docs.get("supportPayments/cs_test_async00001").status, "pending");
  await send("checkout.session.async_payment_succeeded", session("cs_test_async00001"));
  assert.equal(db.docs.get("supportPayments/cs_test_async00001").status, "paid");
  // a late "completed" (pending) arriving after the success never undoes it
  await send("checkout.session.completed", session("cs_test_async00001", { payment_status: "unpaid" }));
  assert.equal(db.docs.get("supportPayments/cs_test_async00001").status, "paid");
  await send("checkout.session.completed", session("cs_test_async00002", { payment_status: "unpaid" }));
  await send("checkout.session.async_payment_failed", session("cs_test_async00002", { payment_status: "unpaid" }));
  assert.equal(db.docs.get("supportPayments/cs_test_async00002").status, "failed");
});
test("webhook: a support payment never grants SnakeList Plus", async () => {
  const { send, db, auth, st } = setup();
  // even if someone smuggled subscription-looking fields into it
  await send("checkout.session.completed", session("cs_test_noplus0001", { client_reference_id: "alice", customer: "cus_x", subscription: "sub_x", metadata: { kind: "support", uid: "alice" } }));
  await send("checkout.session.async_payment_succeeded", session("cs_test_noplus0001", { client_reference_id: "alice", metadata: { kind: "support", uid: "alice" } }));
  assert.equal(plusTouched(db, auth), false);
  assert.equal(st.calls.subs.length, 0);
  assert.ok(db.docs.has("supportPayments/cs_test_noplus0001"));
});
test("webhook: a Plus checkout without kind=support is not taken for a contribution", async () => {
  const { send, db } = setup();
  await send("checkout.session.completed", { id: "cs_test_plusflow01", object: "checkout.session", mode: "subscription", metadata: { uid: "alice" }, subscription: null });
  assert.equal([...db.docs.keys()].some((k) => k.startsWith("supportPayments/")), false);
});
