/* SnakeList Community sharing (v6.94) - the server side of sightings/community.js.

   speciesCounts/{sp}.users = how many DIFFERENT members have that species in their public collection
   (publicCollections/{uid}.ids). It is kept by a Firestore trigger, never by the app (the rules refuse app writes).

   Counting can't be doubled:
     * a member has ONE public collection (its document id is their uid), so several sightings of one snake by one
       person are one entry;
     * each counted member is a marker document speciesCounts/{sp}/members/{uid}: a species is only added when the
       marker isn't there yet and only taken away when it is, inside one transaction - so a trigger that Firebase runs
       twice (it may: triggers are "at least once") changes nothing the second time.

   cleanupOnSharingOff: when an account switches sharing off (communitySettings/{uid}.share false or deleted), every
   publicSightings document of that account is deleted (the app does it too; this catches a closed tab or a lost
   connection). The rules already refuse to keep a public profile or collection while sharing is off.

   Everything takes `db` (a Firestore from firebase-admin, or a fake one in the tests) so it can be tested offline. */
"use strict";

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// the species ids of a public collection document (or none, when it is missing / not public)
function idsOf(doc) {
  if (!doc || doc.public !== true || typeof doc.ids !== "string" || !doc.ids) return new Set();
  return new Set(doc.ids.split(",").filter((x) => x.length <= 80 && ID.test(x)));
}

// which species were added to / taken out of one member's public collection by one write
function diffCollections(before, after) {
  const a = idsOf(before), b = idsOf(after), added = [], removed = [];
  b.forEach((x) => { if (!a.has(x)) added.push(x); });
  a.forEach((x) => { if (!b.has(x)) removed.push(x); });
  return { added: added.sort(), removed: removed.sort() };
}

// run `fn` over `items`, at most `n` at a time
async function pool(items, n, fn) {
  let i = 0;
  const run = async () => { while (i < items.length) { const k = i++; await fn(items[k]); } };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, run));
}

// one member joins (+1) or leaves (-1) one species' count - idempotent (see the marker above)
async function moveOne(db, uid, sp, dir, now) {
  const countRef = db.doc("speciesCounts/" + sp), memberRef = db.doc("speciesCounts/" + sp + "/members/" + uid);
  return db.runTransaction(async (t) => {
    const [c, m] = await Promise.all([t.get(countRef), t.get(memberRef)]);
    const cur = c.exists ? Math.max(0, Number(c.data().users) || 0) : 0;
    if (dir > 0) {
      if (m.exists) return false;
      t.set(memberRef, { at: now() });
      t.set(countRef, { users: cur + 1, updatedAt: now() }, { merge: true });
      return true;
    }
    if (!m.exists) return false;
    t.delete(memberRef);
    t.set(countRef, { users: Math.max(0, cur - 1), updatedAt: now() }, { merge: true });
    return true;
  });
}

async function applyCollectionChange(db, uid, before, after, opts) {
  opts = opts || {};
  const now = opts.now || (() => new Date());
  if (typeof uid !== "string" || !uid || uid.length > 128 || uid.indexOf("/") >= 0) return { added: 0, removed: 0 };
  const d = diffCollections(before, after);
  let added = 0, removed = 0;
  await pool(d.added, opts.parallel || 16, async (sp) => { if (await moveOne(db, uid, sp, +1, now)) added++; });
  await pool(d.removed, opts.parallel || 16, async (sp) => { if (await moveOne(db, uid, sp, -1, now)) removed++; });
  return { added, removed };
}

async function cleanupOnSharingOff(db, uid, after) {
  if (after && after.share === true) return 0;
  const q = await db.collection("publicSightings").where("uid", "==", uid).get();
  let n = 0;
  for (let i = 0; i < q.docs.length; i += 400) {
    const b = db.batch();
    q.docs.slice(i, i + 400).forEach((d) => { b.delete(d.ref); n++; });
    await b.commit();
  }
  // (the rules already require these to be gone while sharing is off - deleting again is harmless)
  await db.doc("publicProfiles/" + uid).delete().catch(() => {});
  await db.doc("publicCollections/" + uid).delete().catch(() => {});
  return n;
}

module.exports = { idsOf, diffCollections, applyCollectionChange, cleanupOnSharingOff };
