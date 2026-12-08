// Firestore emulator tests for the Community sharing rules (firebase/firestore.rules, v6.94).
// Needs the Firestore emulator (Java) and, in some folder, npm i firebase-tools @firebase/rules-unit-testing firebase@10.
//   cd firebase && NODE_PATH=<that folder>/node_modules npx firebase emulators:exec --only firestore --project demo-snakelist "node ../tests/firestore-community-rules.test.js"
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app').default || require('firebase/compat/app');
require('firebase/compat/firestore');

const RULES = fs.readFileSync(path.join(__dirname, '..', 'firebase', 'firestore.rules'), 'utf8');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8181').split(':');
let env, fails = 0, passes = 0;
const ok = async (p, m) => { try { await p; passes++; console.log('PASS ' + m); } catch (e) { fails++; console.log('FAIL ' + m + ' - ' + e.message); } };
const db = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const NOW = () => firebase.firestore.FieldValue.serverTimestamp();
const JPEG = 'data:image/jpeg;base64,' + 'A'.repeat(400);

const settings = (o) => Object.assign({ share: true, young: true, hidden: [], updatedAt: NOW() }, o || {});
const collection = (uid, ids) => ({ uid, public: true, ids: ids.join(','), count: ids.length, updatedAt: NOW() });
const profile = (uid, n, o) => Object.assign({ uid, public: true, name: 'Viper Fan', avatar: 'snake', color: 2, species: n, updatedAt: NOW() }, o || {});
const sighting = (uid, o) => Object.assign({ uid, public: true, species: 'boa-constrictor', name: 'Boa Constrictor', sci: 'Boa constrictor', family: 'Boidae',
  country: 'Costa Rica', region: '', month: '2026-11', status: 'unverified', photo: '', at: NOW() }, o || {});
// what the app writes when sharing is switched on: settings + collection + profile in one batch
function share(f, uid, ids, s, p) {
  const b = f.batch();
  b.set(f.doc('communitySettings/' + uid), settings(s));
  b.set(f.doc('publicCollections/' + uid), collection(uid, ids));
  b.set(f.doc('publicProfiles/' + uid), profile(uid, ids.length, p));
  return b.commit();
}

(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-snakelist', firestore: { rules: RULES, host, port: +port } });
  await env.clearFirestore();
  const A = db('alice'), B = db('bob'), U = db(null);

  // ---------------------------------------------------------------- sharing on: the public account can be read
  await ok(assertSucceeds(share(A, 'alice', ['boa-constrictor', 'natrix-natrix'], { young: false, hidden: ['vipera-berus'] })), 'alice switches sharing on (settings + collection + profile in one batch)');
  await ok(assertSucceeds(U.doc('publicProfiles/alice').get()), 'public account: a visitor (signed out) can read the profile');
  await ok(assertSucceeds(B.doc('publicCollections/alice').get()), 'public account: another member can read the collection');
  await ok(assertSucceeds(U.collection('publicProfiles').where('public', '==', true).get()), 'visitors can list public profiles (public == true)');
  await ok(assertFails(U.collection('publicProfiles').get()), 'listing profiles without asking for public == true is refused');
  await ok(assertSucceeds(A.doc('publicSightings/alice_SLO-1').set(sighting('alice', { region: 'Limón' }))), 'alice shares a sighting (country + region, month)');
  await ok(assertSucceeds(U.collection('publicSightings').where('public', '==', true).get()), 'visitors can list public sightings');
  await ok(assertSucceeds(U.doc('publicSightings/alice_SLO-1').get()), 'visitors can read a public sighting');
  await ok(assertSucceeds(U.doc('speciesCounts/boa-constrictor').get()), 'species counts are public to read');

  // ---------------------------------------------------------------- private by default
  await ok(assertFails(U.doc('publicProfiles/carol').get()), 'private account (never shared): a direct get of its profile is denied');
  await ok(assertFails(B.doc('publicCollections/carol').get()), 'private account: a direct get of its collection is denied');
  // a profile left behind by an old client while sharing is off is still unreadable
  await env.withSecurityRulesDisabled(async (c) => {
    const f = c.firestore();
    await f.doc('communitySettings/dave').set({ share: false, young: true, hidden: [], updatedAt: new Date() });
    await f.doc('publicProfiles/dave').set({ uid: 'dave', public: true, name: 'Dave', avatar: 'initial', color: 0, species: 0, updatedAt: new Date() });
    await f.doc('publicSightings/dave_SLO-9').set({ uid: 'dave', public: true, species: 'boa-constrictor' });
  });
  await ok(assertFails(U.doc('publicProfiles/dave').get()), 'private account (sharing off): a direct get is denied even if a profile was left behind');
  await ok(assertFails(B.doc('publicSightings/dave_SLO-9').get()), 'private account: its old sighting is denied too');
  await ok(assertFails(U.doc('communitySettings/alice').get()), 'unauthenticated reads of private data (the sharing settings) are denied');
  await ok(assertFails(B.doc('communitySettings/alice').get()), 'another member cannot read the sharing settings either');
  await ok(assertSucceeds(A.doc('communitySettings/alice').get()), 'the owner can read their own sharing settings');
  await ok(assertFails(U.doc('speciesCounts/boa-constrictor/members/alice').get()), 'who is counted for a species is private');
  await ok(assertFails(U.doc('lists/alice').get()), 'unauthenticated read of the saved list is denied (unchanged)');

  // ---------------------------------------------------------------- hidden species
  await ok(assertFails(A.doc('publicCollections/alice').set(collection('alice', ['boa-constrictor', 'vipera-berus']))), 'a hidden species cannot be in the public collection');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-2').set(sighting('alice', { species: 'vipera-berus' }))), 'a sighting of a hidden species cannot be shared');
  const col = (await A.doc('publicCollections/alice').get()).data();
  await ok(Promise.resolve().then(() => { if (col.ids.split(',').includes('vipera-berus')) throw new Error('hidden species in the public doc'); }), 'the hidden species is not in the public document');

  // ---------------------------------------------------------------- nobody writes someone else's documents
  await ok(assertFails(B.doc('publicProfiles/alice').set(profile('alice', 2, { name: 'Hacked' }))), "bob cannot write alice's profile");
  await ok(assertFails(B.doc('publicCollections/alice').set(collection('alice', ['boa-constrictor']))), "bob cannot write alice's collection");
  await ok(assertFails(B.doc('communitySettings/alice').set(settings({ share: false }))), "bob cannot change alice's sharing settings");
  await ok(assertFails(B.doc('publicSightings/alice_SLO-7').set(sighting('alice'))), "bob cannot create a sighting in alice's name");
  await ok(assertFails(B.doc('publicSightings/bob_SLO-7').set(sighting('alice'))), 'bob cannot create a sighting owned by alice under his own id');
  await ok(assertFails(B.doc('publicSightings/alice_SLO-1').update({ month: '2020-01', at: NOW() })), "bob cannot change alice's sighting");
  await ok(assertFails(B.doc('publicSightings/alice_SLO-1').delete()), "bob cannot delete alice's sighting");
  await ok(assertFails(B.doc('speciesCounts/boa-constrictor').set({ users: 999 })), 'nobody can write a species count from the app');

  // ---------------------------------------------------------------- no self-verification
  await ok(assertFails(A.doc('publicSightings/alice_SLO-3').set(sighting('alice', { status: 'verified' }))), 'a user cannot create a sighting as verified');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-1').update({ status: 'verified', at: NOW() })), 'a user cannot make their own sighting verified');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-1').update({ reviewedBy: 'alice', reviewedAt: NOW(), at: NOW() })), 'a user cannot add review fields');
  await env.withSecurityRulesDisabled((c) => c.firestore().doc('reviewers/rita').set({ since: new Date() }));
  const R = db('rita');
  await ok(assertSucceeds(R.doc('publicSightings/alice_SLO-1').update({ status: 'verified', reviewedBy: 'rita', reviewedAt: NOW() })), 'a reviewer can verify another member\'s sighting');
  await ok(assertSucceeds(A.doc('publicSightings/alice_SLO-1').set(sighting('alice', { status: 'verified', region: 'Limón' }), { merge: true })), 'the owner can keep a verified status while the species stays the same');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-1').set(sighting('alice', { status: 'verified', species: 'natrix-natrix' }), { merge: true })), 'changing the species of a verified sighting cannot keep "verified"');
  await ok(assertSucceeds(share(R, 'rita', ['boa-constrictor'])), 'rita shares too');
  await ok(assertSucceeds(R.doc('publicSightings/rita_SLO-1').set(sighting('rita'))), 'rita shares a sighting');
  await ok(assertFails(R.doc('publicSightings/rita_SLO-1').update({ status: 'verified', reviewedBy: 'rita', reviewedAt: NOW() })), 'a reviewer cannot verify their own sighting');

  // ---------------------------------------------------------------- no exact coordinates, coarse place and date only
  await ok(assertFails(A.doc('publicSightings/alice_SLO-4').set(sighting('alice', { lat: 38.72231, lng: -9.13934 }))), 'exact coordinates are refused');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-4').set(sighting('alice', { lat: 39, lng: -9 }))), 'any lat / lng fields are refused, even rounded');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-4').set(sighting('alice', { location: { lat: 1, lng: 2 } }))), 'no other location field is accepted either');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-4').set(sighting('alice', { notes: 'behind my house' }))), 'notes are refused');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-4').set(sighting('alice', { month: '2026-11-05' }))), 'a day is refused - a month at most');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-4').set(sighting('alice', { photo: 'data:image/png;base64,' + 'A'.repeat(400) }))), 'only re-encoded JPEG photos are accepted');
  await ok(assertSucceeds(A.doc('publicSightings/alice_SLO-4').set(sighting('alice', { photo: JPEG }))), 'a re-encoded JPEG wildlife photo is accepted');
  await ok(assertFails(R.doc('publicSightings/rita_SLO-2').set(sighting('rita', { region: 'Limón' }))), 'extra-safe (the default, for younger members): a region is refused - country only');
  await ok(assertFails(A.doc('publicProfiles/alice').set(profile('alice', 2, { name: 'alice@example.com' }))), 'an e-mail address is not accepted as the public name');
  await ok(assertFails(A.doc('publicProfiles/alice').set(profile('alice', 2, { photoURL: 'https://x/y.jpg' }))), 'no photo of the person on the profile');

  // ---------------------------------------------------------------- honest numbers
  await ok(assertFails(A.doc('publicProfiles/alice').set(profile('alice', 500))), 'the profile species count must be the real collection size');
  await ok(assertFails(A.doc('publicCollections/alice').set(Object.assign(collection('alice', ['boa-constrictor', 'boa-constrictor']), { count: 2 }))), 'a species listed twice is refused (no double counting)');
  const big = Array.from({ length: 4300 }, (_, i) => 'species-' + i);
  await ok(assertSucceeds(share(A, 'alice', big, { young: false, hidden: ['vipera-berus'] })), 'a collection of 4,300 species is accepted');

  // ---------------------------------------------------------------- sharing off
  await ok(assertFails(A.doc('communitySettings/alice').set(settings({ share: false }))), 'sharing cannot be switched off while the public profile is still there');
  const off = A.batch();
  off.set(A.doc('communitySettings/alice'), settings({ share: false }));
  off.delete(A.doc('publicProfiles/alice')); off.delete(A.doc('publicCollections/alice'));
  await ok(assertSucceeds(off.commit()), 'switching sharing off deletes the profile and collection in the same batch');
  await ok(assertFails(U.doc('publicSightings/alice_SLO-4').get()), 'after sharing is off, a sighting not yet cleaned up is unreadable');
  await ok(assertFails(A.doc('publicSightings/alice_SLO-5').set(sighting('alice'))), 'no new sightings can be shared while sharing is off');
  await ok(assertSucceeds(A.doc('publicSightings/alice_SLO-4').delete()), 'the owner can still delete their old sightings');

  console.log(`\nCommunity rules: ${passes} passed, ${fails} failed`);
  await env.cleanup();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
