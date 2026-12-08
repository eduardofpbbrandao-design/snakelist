// community.js against the REAL Firestore Admin SDK (Firestore emulator): species counts never double count.
//   cd firebase && npx firebase emulators:exec --only firestore --project demo-snakelist "node functions/test/community.itest.js"
"use strict";
const assert = require("node:assert/strict");
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.log("SKIP (no FIRESTORE_EMULATOR_HOST)"); process.exit(0); }
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { applyCollectionChange, cleanupOnSharingOff } = require("../community");

(async () => {
  initializeApp({ projectId: "demo-snakelist" }, "community-itest");
  const db = getFirestore(require("firebase-admin/app").getApp("community-itest"));
  const now = () => FieldValue.serverTimestamp();
  const col = (ids) => ({ uid: "x", public: true, ids: ids.join(","), count: ids.length });
  const users = async (sp) => { const d = await db.doc("speciesCounts/" + sp).get(); return d.exists ? d.data().users : 0; };
  let n = 0; const check = async (c, m) => { assert.ok(await c, m); n++; console.log("PASS " + m); };

  await applyCollectionChange(db, "alice", null, col(["boa-constrictor", "natrix-natrix"]), { now });
  await applyCollectionChange(db, "bob", null, col(["boa-constrictor"]), { now });
  await check((await users("boa-constrictor")) === 2, "two members sharing Boa constrictor -> 2");
  // the same event twice, and both at the same time (Firestore transactions keep it right)
  await Promise.all([applyCollectionChange(db, "carol", null, col(["boa-constrictor"]), { now }), applyCollectionChange(db, "carol", null, col(["boa-constrictor"]), { now })]);
  await check((await users("boa-constrictor")) === 3, "one member counted once even when the trigger runs twice at once");
  await applyCollectionChange(db, "alice", col(["boa-constrictor", "natrix-natrix"]), col(["natrix-natrix"]), { now });
  await check((await users("boa-constrictor")) === 2, "a species taken out (hidden) -> one fewer");
  await applyCollectionChange(db, "alice", col(["natrix-natrix"]), null, { now });
  await applyCollectionChange(db, "alice", col(["natrix-natrix"]), null, { now });
  await check((await users("natrix-natrix")) === 0, "sharing off -> 0, and never below 0");
  await db.doc("publicSightings/bob_SLO-1").set({ uid: "bob" }); await db.doc("publicSightings/carol_SLO-1").set({ uid: "carol" });
  await cleanupOnSharingOff(db, "bob", { share: false });
  await check(!(await db.doc("publicSightings/bob_SLO-1").get()).exists && (await db.doc("publicSightings/carol_SLO-1").get()).exists, "sharing off deletes only that member's public sightings");
  console.log("community emulator integration: " + n + " checks passed");
  process.exit(0);
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
