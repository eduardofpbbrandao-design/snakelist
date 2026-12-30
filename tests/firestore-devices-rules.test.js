// DEVICES-P30 (30 Dec 2026): rules tests for liveShares / liveCodes / devices / contactRequests / contacts / blocks / liveInvites.
// Needs the Firestore emulator (Java) and, in some folder, npm i firebase-tools @firebase/rules-unit-testing firebase@10.
//   cd firebase && NODE_PATH=<that folder>/node_modules npx firebase emulators:exec --only firestore --project demo-snakelist "node ../tests/firestore-devices-rules.test.js"
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app').default || require('firebase/compat/app');
require('firebase/compat/firestore');

const RULES = fs.readFileSync(path.join(__dirname, '..', 'firebase', 'firestore.rules'), 'utf8');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8181').split(':');
let env, fails = 0, passes = 0;
const ok = async (p, m) => { try { await p; passes++; console.log('PASS ' + m); } catch (e) { fails++; console.log('FAIL ' + m + ' - ' + e.message); } };
const ST = () => firebase.firestore.FieldValue.serverTimestamp();
const TS = (ms) => firebase.firestore.Timestamp.fromMillis(ms);
const db = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const SID = 'abcdefghijklmnopqrstuvwx', SID2 = 'zyxwvutsrqponmlkjihgfedc';
const share = (uid, over) => Object.assign({ uid, name: 'Ed', kind: 'link', createdAt: ST(), expiresAt: TS(Date.now() + 2 * 3600e3), state: { tab: 'guide', q: '', sf: 0, top: 'x', theme: 'light', w: 390, h: 844, seq: 1 }, stateAt: ST() }, over || {});

(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-snakelist-dev', firestore: { rules: RULES, host, port: +port } });
  await env.clearFirestore();
  const A = db('alice'), B = db('bob'), C = db('carol'), N = db(null);

  // ---- shares
  await ok(assertFails(A.doc(`liveShares/${SID}`).set(share('bob'))), 'share: cannot create for someone else');
  await ok(assertFails(A.doc('liveShares/short').set(share('alice'))), 'share: id must be long (unguessable)');
  await ok(assertFails(A.doc(`liveShares/${SID}`).set(share('alice', { expiresAt: TS(Date.now() + 5 * 3600e3) }))), 'share: at most 3 hours');
  await ok(assertFails(A.doc(`liveShares/${SID}`).set(share('alice', { email: 'x@y.z' }))), 'share: no extra fields (no e-mail)');
  await ok(assertFails(A.doc(`liveShares/${SID}`).set(share('alice', { state: { tab: 'guide', notes: 'secret' } }))), 'share: state keys are fixed (no notes / list)');
  await ok(assertFails(N.doc(`liveShares/${SID}`).set(share('alice'))), 'share: signed-out cannot create');
  await ok(assertSucceeds(A.doc(`liveShares/${SID}`).set(share('alice'))), 'share: owner creates');
  await ok(assertSucceeds(N.doc(`liveShares/${SID}`).get()), 'share: anyone with the id can get it (even signed out)');
  await ok(assertFails(N.collection('liveShares').get()), 'share: nobody can list shares');
  await ok(assertFails(B.collection('liveShares').where('uid', '==', 'alice').get()), 'share: no query for someone\'s shares');
  await ok(assertSucceeds(A.doc(`liveShares/${SID}`).update({ state: { tab: 'map', seq: 2 }, stateAt: ST() })), 'share: owner updates the view state');
  await ok(assertFails(A.doc(`liveShares/${SID}`).update({ expiresAt: TS(Date.now() + 9 * 3600e3) })), 'share: expiry cannot be pushed later');
  await ok(assertFails(B.doc(`liveShares/${SID}`).update({ state: { tab: 'map' } })), 'share: others cannot change it');
  await ok(assertFails(B.doc(`liveShares/${SID}`).delete()), 'share: others cannot delete it');

  // ---- codes
  await ok(assertFails(B.doc('liveCodes/ABC234').set({ uid: 'bob', shareId: SID, expiresAt: TS(Date.now() + 3600e3) })), 'code: only for your own share');
  await ok(assertFails(A.doc('liveCodes/abc').set({ uid: 'alice', shareId: SID, expiresAt: TS(Date.now() + 3600e3) })), 'code: 6 letters/numbers only');
  await ok(assertSucceeds(A.doc('liveCodes/ABC234').set({ uid: 'alice', shareId: SID, expiresAt: TS(Date.now() + 3600e3) })), 'code: owner creates');
  await ok(assertSucceeds(N.doc('liveCodes/ABC234').get()), 'code: get by code');
  await ok(assertFails(N.collection('liveCodes').get()), 'code: no list');
  await ok(assertFails(B.doc('liveCodes/ABC234').set({ uid: 'bob', shareId: SID2, expiresAt: TS(Date.now() + 3600e3) })), 'code: cannot be taken over');

  // ---- watchers + chat
  await ok(assertFails(B.collection(`liveShares/${SID}/chat`).get()), 'chat: not readable before joining');
  await ok(assertFails(B.collection(`liveShares/${SID}/chat`).add({ from: 'bob', name: 'Bob', text: 'hi', at: ST() })), 'chat: cannot write before joining');
  await ok(assertFails(N.doc(`liveShares/${SID}/watchers/bob`).set({ name: 'Bob', at: ST() })), 'watcher: signed-out cannot join');
  await ok(assertFails(B.doc(`liveShares/${SID}/watchers/carol`).set({ name: 'Bob', at: ST() })), 'watcher: cannot join as someone else');
  await ok(assertSucceeds(B.doc(`liveShares/${SID}/watchers/bob`).set({ name: 'Bob', at: ST() })), 'watcher: joins');
  await ok(assertSucceeds(A.collection(`liveShares/${SID}/watchers`).get()), 'watcher: owner sees who watches');
  await ok(assertFails(C.collection(`liveShares/${SID}/watchers`).get()), 'watcher: others cannot list watchers');
  await ok(assertSucceeds(B.collection(`liveShares/${SID}/chat`).add({ from: 'bob', dev: 'd1', name: 'Bob', text: 'hi', at: ST() })), 'chat: watcher writes');
  await ok(assertSucceeds(A.collection(`liveShares/${SID}/chat`).add({ from: 'alice', dev: 'd2', name: 'Ed', text: 'hello', at: ST() })), 'chat: owner writes');
  await ok(assertSucceeds(B.collection(`liveShares/${SID}/chat`).get()), 'chat: watcher reads');
  await ok(assertFails(C.collection(`liveShares/${SID}/chat`).get()), 'chat: a stranger cannot read');
  await ok(assertFails(B.collection(`liveShares/${SID}/chat`).add({ from: 'bob', name: 'Bob', text: 'x'.repeat(501), at: ST() })), 'chat: max 500 characters');
  await ok(assertFails(B.collection(`liveShares/${SID}/chat`).add({ from: 'alice', name: 'Bob', text: 'fake', at: ST() })), 'chat: cannot pretend to be someone else');

  // ---- call signalling
  await ok(assertSucceeds(B.doc(`liveShares/${SID}/call/c1`).set({ from: 'bob', dev: 'd1', name: 'Bob', offer: '{}', state: 'ringing', at: ST() })), 'call: watcher rings');
  await ok(assertFails(C.doc(`liveShares/${SID}/call/c2`).set({ from: 'carol', name: 'C', offer: '{}', state: 'ringing', at: ST() })), 'call: a stranger cannot ring');
  await ok(assertSucceeds(A.doc(`liveShares/${SID}/call/c1`).update({ answer: '{}', state: 'answered', by: 'd2' })), 'call: owner answers');
  await ok(assertSucceeds(A.collection(`liveShares/${SID}/call/c1/ice`).add({ from: 'alice', dev: 'd2', c: '{}' })), 'call: network candidates');
  await ok(assertFails(C.collection(`liveShares/${SID}/call/c1/ice`).get()), 'call: a stranger cannot read candidates');

  // ---- devices (same account only)
  await ok(assertSucceeds(A.doc('devices/alice/open/dev1').set({ name: 'Phone - Chrome', at: ST() })), 'devices: own presence');
  await ok(assertFails(B.doc('devices/alice/open/dev1').get()), 'devices: others cannot see my devices');
  await ok(assertSucceeds(A.doc('devices/alice/open/dev1/requests/r1').set({ from: 'dev2', fromName: 'Computer - Chrome', state: 'ask', at: ST() })), 'devices: ask my other device');
  await ok(assertFails(B.doc('devices/alice/open/dev1/requests/r2').set({ from: 'x', fromName: 'x', state: 'ask', at: ST() })), 'devices: another account cannot ask');

  // ---- contacts (mutual)
  await ok(assertFails(C.collection('contactRequests').add({ from: 'carol', fromName: 'C', to: 'alice', shareId: SID, state: 'ask', at: ST() })), 'contact: only someone in the share can ask');
  await ok(assertFails(B.collection('contactRequests').add({ from: 'bob', fromName: 'Bob', to: 'alice', shareId: SID, state: 'yes', at: ST() })), 'contact: cannot pre-accept');
  const r1 = B.collection('contactRequests').doc('r1');
  await ok(assertSucceeds(r1.set({ from: 'bob', fromName: 'Bob', to: 'alice', shareId: SID, state: 'ask', at: ST() })), 'contact: watcher asks the owner');
  await ok(assertFails(B.doc('contacts/bob/people/alice').set({ name: 'Ed', req: 'r1', at: ST() })), 'contact: no contact before the other says yes');
  await ok(assertFails(B.doc('contactRequests/r1').update({ state: 'yes' })), 'contact: the asker cannot answer for them');
  await ok(assertSucceeds((async () => { const b = A.batch(); b.update(A.doc('contactRequests/r1'), { state: 'yes' }); b.set(A.doc('contacts/alice/people/bob'), { name: 'Bob', req: 'r1', at: ST() }); await b.commit(); })()), 'contact: owner allows (and saves Bob)');
  await ok(assertSucceeds(B.doc('contacts/bob/people/alice').set({ name: 'Ed', req: 'r1', at: ST() })), 'contact: Bob saves Ed after the yes');
  await ok(assertFails(C.doc('contacts/carol/people/alice').set({ name: 'Ed', req: 'r1', at: ST() })), 'contact: a stranger cannot reuse the request');
  await ok(assertFails(C.doc('contacts/alice/people/bob').get()), 'contact: lists are private');
  await ok(assertSucceeds(A.doc('contactRequests/r1').delete()), 'contact: request cleaned up');
  // decline -> nothing saved
  await env.withSecurityRulesDisabled(async (x) => { await x.firestore().doc(`liveShares/${SID}/watchers/carol`).set({ name: 'C', at: ST() }); });
  await ok(assertSucceeds(C.doc('contactRequests/r2').set({ from: 'carol', fromName: 'C', to: 'alice', shareId: SID, state: 'ask', at: ST() })), 'contact: Carol asks');
  await ok(assertSucceeds(A.doc('contactRequests/r2').update({ state: 'no' })), 'contact: owner says no');
  await ok(assertFails(C.doc('contacts/carol/people/alice').set({ name: 'Ed', req: 'r2', at: ST() })), 'contact: after a no nothing can be saved');
  // invites only between mutual contacts
  await env.withSecurityRulesDisabled(async (x) => { await x.firestore().doc(`liveShares/${SID2}`).set(share('bob', { createdAt: TS(Date.now()) })); });
  await ok(assertSucceeds(B.collection('liveInvites').add({ from: 'bob', fromName: 'Bob', to: 'alice', shareId: SID2, state: 'ask', at: ST() })), 'invite: a mutual contact can invite');
  await ok(assertFails(C.collection('liveInvites').add({ from: 'carol', fromName: 'C', to: 'alice', shareId: SID2, state: 'ask', at: ST() })), 'invite: a non-contact cannot invite');
  // remove on both sides
  await ok(assertSucceeds(B.doc('contacts/alice/people/bob').delete()), 'contact: removing deletes it on the other side too');
  await ok(assertSucceeds(B.doc('contacts/bob/people/alice').delete()), 'contact: and on mine');
  await ok(assertFails(B.collection('liveInvites').add({ from: 'bob', fromName: 'Bob', to: 'alice', shareId: SID2, state: 'ask', at: ST() })), 'invite: not after the contact is removed');
  // block
  await ok(assertSucceeds(A.doc('blocks/alice/people/carol').set({ at: ST() })), 'block: owner blocks Carol');
  await ok(assertFails(C.doc('contactRequests/r3').set({ from: 'carol', fromName: 'C', to: 'alice', shareId: SID, state: 'ask', at: ST() })), 'block: Carol can never ask again');
  await ok(assertFails(C.doc(`liveShares/${SID}/watchers/carol`).set({ name: 'C', at: ST() })), 'block: Carol cannot join this owner\'s shares');
  await ok(assertFails(C.doc('blocks/alice/people/carol').delete()), 'block: Carol cannot unblock herself');

  // ---- stop: owner deletes everything; afterwards nothing is readable
  await ok(assertSucceeds(A.doc(`liveShares/${SID}/chat/x`).set({ from: 'alice', name: 'Ed', text: 'bye', at: ST() }).then(() => A.doc(`liveShares/${SID}/chat/x`).delete())), 'stop: owner deletes chat');
  await ok(assertSucceeds(A.doc(`liveShares/${SID}/watchers/bob`).delete()), 'stop: owner removes watchers');
  await ok(assertSucceeds(A.doc('liveCodes/ABC234').delete()), 'stop: owner deletes the code');
  await ok(assertSucceeds(A.doc(`liveShares/${SID}`).delete()), 'stop: owner deletes the share');
  await ok(assertFails(B.collection(`liveShares/${SID}/chat`).get()), 'stop: chat is gone for watchers');
  // expired
  await env.withSecurityRulesDisabled(async (x) => { await x.firestore().doc('liveShares/oldoldoldoldoldoldoldold').set(share('alice', { expiresAt: TS(Date.now() - 1000), createdAt: TS(Date.now() - 4000) })); });
  await ok(assertFails(db('dave').doc('liveShares/oldoldoldoldoldoldoldold').get({ source: 'server' })), 'expired: a share past its time cannot be read');
  await ok(assertFails(db('dave').doc('liveShares/oldoldoldoldoldoldoldold/chat/m').get({ source: 'server' })), 'expired: its chat cannot be read');

  // ---- older rules still in place
  await ok(assertSucceeds(A.doc('lists/alice').set({ list: '{}', at: 'x' })), 'lists: owner writes (unchanged)');
  await ok(assertFails(B.doc('lists/alice').get()), 'lists: others cannot read (unchanged)');

  console.log(`firestore-devices-rules: ${passes} passed, ${fails} failed`);
  await env.cleanup();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
