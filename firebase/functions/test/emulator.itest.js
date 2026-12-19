// Optional check of payments.js against the REAL Firestore Admin SDK (Firestore emulator; Stripe and Auth still fake).
// Needs Java + firebase-tools:  cd firebase && npx firebase emulators:exec --only firestore --project demo-snakelist "node functions/test/emulator.itest.js"
"use strict";
const assert = require("node:assert/strict");
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.log("SKIP (no FIRESTORE_EMULATOR_HOST)"); process.exit(0); }
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, Timestamp, FieldValue } = require("firebase-admin/firestore");
const Stripe = require("stripe");
const { makePayments } = require("../payments");

(async () => {
  initializeApp({ projectId: "demo-snakelist" });
  const db = getFirestore();
  const s = new Stripe("offline-test-key-not-real");
  const SECRET = "offline-webhook-secret-for-tests-only", PRICE = "price_1Uhap3Rrk4Su0TFbGHLi2gyQ";
  const end = Math.floor(Date.now() / 1000) + 365 * 86400;
  let status = "active";
  s.customers.create = async () => ({ id: "cus_emu" });
  s.customers.retrieve = async (id) => ({ id, metadata: {} });
  s.checkout.sessions.create = async () => ({ id: "cs_emu", url: "https://checkout.stripe.com/c/pay/cs_emu" });
  s.subscriptions.retrieve = async (id) => ({ id, customer: "cus_emu", status, metadata: { uid: "alice" }, cancel_at_period_end: false, cancel_at: null, canceled_at: null, ended_at: null, created: end - 365 * 86400, livemode: false,
    items: { data: [{ quantity: 1, price: { id: PRICE, product: "prod_plus" }, current_period_start: end - 365 * 86400, current_period_end: end }] } });
  const claims = {};
  const auth = { getUser: async (uid) => ({ uid, customClaims: claims[uid] || {} }), setCustomUserClaims: async (uid, c) => { claims[uid] = c; } };
  const p = makePayments({ stripe: () => s, db, auth, ts: (x) => Timestamp.fromMillis(x * 1000), serverTime: () => FieldValue.serverTimestamp(),
    config: () => ({ mode: "test", launch: "closed", allowLocalhost: true, test: { priceId: PRICE, secretKey: "offline", webhookSecret: SECRET }, live: { secretKey: "unset", webhookSecret: "unset", priceId: "price_1Uf5QmRp3maaJph4gsOnrtnQ" } }) });
  // the real path today: sales closed ("Coming soon"), so only an account in admins/{uid} with a sandbox key may check out
  await assert.rejects(p.createCheckoutSession({ auth: { uid: "bob", token: {} }, data: { successUrl: "https://snakelist.com/", cancelUrl: "https://snakelist.com/", requestId: "req_emulator0", consents: { start: true, lose: true } } }), { code: "permission-denied" });
  await db.doc("admins/alice").set({ note: "emulator test" });
  const send = (id, type, object) => { const payload = JSON.stringify({ id, type, livemode: false, data: { object } }); return p.handleWebhook(Buffer.from(payload), s.webhooks.generateTestHeaderString({ payload, secret: SECRET })); };

  const r = await p.createCheckoutSession({ auth: { uid: "alice", token: { email: "a@example.test" } }, data: { successUrl: "https://snakelist.com/?plus=success", cancelUrl: "https://snakelist.com/?plus=cancel", requestId: "req_emulator1", consents: { start: true, lose: true } } });
  assert.match(r.url, /checkout\.stripe\.com/);
  assert.equal((await db.doc("customers/alice").get()).data().stripeCustomerId, "cus_emu");
  assert.equal((await send("evt_e1", "customer.subscription.created", { id: "sub_emu" })).body, "ok");
  const d = (await db.doc("customers/alice/subscriptions/sub_emu").get()).data();
  assert.equal(d.status, "active"); assert.ok(d.current_period_end instanceof Timestamp); assert.equal(d.current_period_end.seconds, end);
  assert.equal(claims.alice.stripeRole, "subscriber");
  assert.equal((await send("evt_e1", "customer.subscription.created", { id: "sub_emu" })).body, "duplicate");
  status = "canceled";
  await send("evt_e2", "customer.subscription.deleted", { id: "sub_emu" });
  assert.equal(claims.alice.stripeRole, undefined);
  // after it ended, the same account can subscribe again (no "already-exists")
  assert.match((await p.createCheckoutSession({ auth: { uid: "alice", token: {} }, data: { successUrl: "https://snakelist.com/", cancelUrl: "https://snakelist.com/", requestId: "req_emulator2", consents: { start: true, lose: true } } })).url, /checkout/);
  console.log("emulator integration: 10 checks passed");
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
