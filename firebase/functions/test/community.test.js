// Unit tests for community.js (speciesCounts + cleanup) with an in-memory Firestore - no network, no emulator.
//   cd firebase/functions && node --test test/community.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { idsOf, diffCollections, applyCollectionChange, cleanupOnSharingOff } = require("../community");

// a tiny Firestore: doc(path).get/set/delete, collection(path).where(f,"==",v).get, batch, runTransaction
function fakeDb() {
  const data = new Map();
  const snap = (path) => ({ exists: data.has(path), data: () => (data.has(path) ? JSON.parse(JSON.stringify(data.get(path))) : undefined), ref: ref(path) });
  function ref(path) {
    return {
      path,
      get: async () => snap(path),
      set: async (v, o) => { data.set(path, o && o.merge && data.has(path) ? Object.assign({}, data.get(path), v) : Object.assign({}, v)); },
      delete: async () => { data.delete(path); }
    };
  }
  const db = {
    data,
    doc: (p) => ref(p),
    collection: (c) => ({
      where: (f, op, v) => ({
        get: async () => ({ docs: [...data.keys()].filter((k) => k.startsWith(c + "/") && k.split("/").length === 2 && data.get(k)[f] === v).map(snap) })
      })
    }),
    batch: () => { const ops = []; return { delete: (r) => ops.push(() => r.delete()), commit: async () => { for (const f of ops) await f(); } }; },
    // transactions run one after another (like Firestore's retries would make them)
    _q: Promise.resolve(),
    runTransaction(fn) {
      const go = async () => {
        const writes = [];
        const t = { get: (r) => r.get(), set: (r, v, o) => writes.push(() => r.set(v, o)), delete: (r) => writes.push(() => r.delete()) };
        const out = await fn(t);
        for (const w of writes) await w();
        return out;
      };
      const p = this._q.then(go); this._q = p.catch(() => {}); return p;
    }
  };
  return db;
}
const col = (ids) => ({ uid: "x", public: true, ids: ids.join(","), count: ids.length });
const users = (db, sp) => { const d = db.data.get("speciesCounts/" + sp); return d ? d.users : 0; };
const now = () => "T";

test("idsOf ignores private / missing documents and anything that isn't a species id", () => {
  assert.equal(idsOf(null).size, 0);
  assert.equal(idsOf({ public: false, ids: "boa-constrictor" }).size, 0);
  assert.deepEqual([...idsOf({ public: true, ids: "boa-constrictor,BAD ID,natrix-natrix,,boa-constrictor" })].sort(), ["boa-constrictor", "natrix-natrix"]);
});

test("diffCollections finds what was added and taken out", () => {
  assert.deepEqual(diffCollections(col(["a", "b"]), col(["b", "c"])), { added: ["c"], removed: ["a"] });
  assert.deepEqual(diffCollections(null, col(["a"])), { added: ["a"], removed: [] });
  assert.deepEqual(diffCollections(col(["a"]), null), { added: [], removed: ["a"] });
  // made private = everything taken out
  assert.deepEqual(diffCollections(col(["a", "b"]), Object.assign(col(["a", "b"]), { public: false })), { added: [], removed: ["a", "b"] });
});

test("two members sharing the same species count 2; one member counts once however often it runs", async () => {
  const db = fakeDb();
  await applyCollectionChange(db, "alice", null, col(["boa-constrictor", "natrix-natrix"]), { now });
  await applyCollectionChange(db, "bob", null, col(["boa-constrictor"]), { now });
  assert.equal(users(db, "boa-constrictor"), 2);
  assert.equal(users(db, "natrix-natrix"), 1);
  // the same trigger delivered twice (at-least-once) - nothing changes
  const again = await applyCollectionChange(db, "bob", null, col(["boa-constrictor"]), { now });
  assert.deepEqual(again, { added: 0, removed: 0 });
  assert.equal(users(db, "boa-constrictor"), 2);
});

test("a collection listing the same species twice still counts that member once", async () => {
  const db = fakeDb();
  await applyCollectionChange(db, "alice", null, { public: true, ids: "vipera-berus,vipera-berus,vipera-berus" }, { now });
  assert.equal(users(db, "vipera-berus"), 1);
});

test("taking a species out (or hiding it, or switching sharing off) lowers the count, never below 0", async () => {
  const db = fakeDb();
  await applyCollectionChange(db, "alice", null, col(["a1", "b1"]), { now });
  await applyCollectionChange(db, "bob", null, col(["a1"]), { now });
  await applyCollectionChange(db, "alice", col(["a1", "b1"]), col(["b1"]), { now });
  assert.equal(users(db, "a1"), 1);
  await applyCollectionChange(db, "alice", col(["b1"]), null, { now });
  assert.equal(users(db, "b1"), 0);
  // a repeated "removed" event doesn't go negative or remove bob
  await applyCollectionChange(db, "alice", col(["a1", "b1"]), null, { now });
  assert.equal(users(db, "a1"), 1);
  assert.equal(users(db, "b1"), 0);
  assert.ok(db.data.has("speciesCounts/a1/members/bob") && !db.data.has("speciesCounts/a1/members/alice"));
});

test("many species at once (a big collection) are all counted", async () => {
  const db = fakeDb();
  const ids = Array.from({ length: 300 }, (_, i) => "sp-" + i);
  const r = await applyCollectionChange(db, "alice", null, col(ids), { now, parallel: 8 });
  assert.equal(r.added, 300);
  assert.equal(ids.filter((x) => users(db, x) === 1).length, 300);
});

test("a bad uid does nothing", async () => {
  const db = fakeDb();
  assert.deepEqual(await applyCollectionChange(db, "a/b", null, col(["x1"]), { now }), { added: 0, removed: 0 });
  assert.equal(db.data.size, 0);
});

test("switching sharing off deletes that member's public sightings only", async () => {
  const db = fakeDb();
  db.data.set("publicSightings/alice_1", { uid: "alice" }); db.data.set("publicSightings/alice_2", { uid: "alice" }); db.data.set("publicSightings/bob_1", { uid: "bob" });
  assert.equal(await cleanupOnSharingOff(db, "alice", { share: true }), 0);
  assert.equal(db.data.size, 3);
  assert.equal(await cleanupOnSharingOff(db, "alice", { share: false }), 2);
  assert.deepEqual([...db.data.keys()], ["publicSightings/bob_1"]);
  assert.equal(await cleanupOnSharingOff(db, "bob", null), 1);
});
