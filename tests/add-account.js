// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/add-account.js [screenshot-dir]
// "+ Add another account" (Eduardo: "when clicking add another account it shouldn't reload snakelist, it should go
// straight away to adding another account"). Signed in as account A with a saved list:
//  - Add another account opens the sign-in at once (< 300 ms), with no page load; Cancel / Back leave A exactly as it was
//  - a DIFFERENT account finishing its sign-in (Google, then email) puts A's things away (IndexedDB stash), the new
//    account starts with a clean slate, and SnakeList reopens for it without the opening; nothing of A reaches its sync
//  - switching back to A from the account list brings A's things back exactly (and a Firebase session left behind by
//    the other account is signed out, never taken)
//  - the same account signing in again just closes the sign-in (no reload, nothing changed)
// Google's sign-in (accounts.google.com/gsi/client), its user info and Drive, and Firebase are all faked here: nothing
// leaves the machine.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://localhost:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LD = fs.readFileSync(path.join(__dirname, 'launch-dec1.js'), 'utf8');
const FAKE_FS = LD.slice(LD.indexOf('function fakeFirestore()'), LD.indexOf('\n}\n', LD.indexOf('function fakeFirestore()')) + 2);

const A = { name: 'Alice Tester', email: 'alice.test@example.invalid', picture: '' };
const PEOPLE = { tokA: { name: A.name, email: A.email }, tokB: { name: 'Bob Tester', email: 'bob.test@example.invalid' } };
const A_STATE = { done: ['boa-constrictor', 'python-regius', 'natrix-natrix'], wish: ['naja-naja'], follow: ['python-regius'],
  notes: { 'boa-constrictor': { iso: '2024-05-12', when: '12 May 2024', where: 'Tortuguero, Costa Rica' } } };
const A_SPECIES = ['boa-constrictor', 'python-regius', 'natrix-natrix', 'naja-naja'];
const SEED = {
  'sl-google': JSON.stringify(A), 'sl-acct-cur': JSON.stringify('aA'),
  'sl-accounts': JSON.stringify([{ id: 'aA', name: A.name, email: A.email, picture: '', kind: 'google' }]),
  'sl-web-state': JSON.stringify(A_STATE), 'sl-favs': JSON.stringify(['naja-naja']), 'sl-quiz-correct': '7', 'sl-quiz-wrong': '2',
  'sl-sighting-photos:boa-constrictor': JSON.stringify(['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==']),
};

// Google Identity Services: the token client answers with the key the test chose (window.__nextTok)
const FAKE_GIS = `window.google = { accounts: { oauth2: {
  initTokenClient: function (o) { return { requestAccessToken: function () { setTimeout(function () { o.callback({ access_token: window.__nextTok || "tokB", expires_in: 3600 }); }, 60); } }; },
  revoke: function () {} } } };`;
// Firebase: email + password accounts (the session survives reloads like Firebase's own, in fake-fb-cur), in-memory Firestore
const FAKE_FB = FAKE_FS + `
(function () {
  var db = fakeFirestore(), ls = [], cur = null;
  try { cur = JSON.parse(localStorage.getItem("fake-fb-cur") || "null"); } catch (e) {}
  function save() { try { localStorage.setItem("fake-fb-cur", JSON.stringify(cur)); } catch (e) {} }
  function fire() { ls.forEach(function (f) { try { f(cur); } catch (e) { console.error(e); } }); }
  var auth = {
    get currentUser() { return cur; },
    onAuthStateChanged: function (f) { ls.push(f); setTimeout(function () { f(cur); }, 0); return function () {}; },
    setPersistence: function () { return Promise.resolve(); },
    signInWithEmailAndPassword: function (email, pw) {
      if (pw !== "secret-pw") return Promise.reject({ code: "auth/invalid-credential" });
      cur = { uid: "uid-" + email.split("@")[0], email: email, displayName: "Carol Tester", emailVerified: true, providerData: [{ providerId: "password" }] };
      save(); setTimeout(fire, 0); return Promise.resolve({ user: cur });
    },
    signInWithCredential: function () { return Promise.reject({ code: "auth/operation-not-allowed" }); },
    signOut: function () { cur = null; save(); window.__fbOut = (window.__fbOut || 0) + 1; setTimeout(fire, 0); return Promise.resolve(); }
  };
  var Au = function () { return auth; };
  Au.Auth = { Persistence: { LOCAL: "local", SESSION: "session" } };
  Au.GoogleAuthProvider = { credential: function () { return {}; } };
  var F = function () { return db; }; F.FieldValue = { serverTimestamp: function () { return { __sv: 1 }; } };
  window.firebase = { apps: [], initializeApp: function () { this.apps.push({}); }, auth: Au, firestore: F };
  window.__fake = { db: db };
})();`;

// the keys a SnakeList account owns on the device (as in the app: ACCT_KEYS / ACCT_PRE)
const ACCT_JS = `(function () {
  var K = ["sl-web-state", "sl-favs", "sl-follow-meta", "sl-pinned", "sl-quiz-correct", "sl-quiz-wrong", "sl-badges", "sl-interests", "sl-ach-dates", "sl-ach-seen", "sl-ach-acts", "sl-ach-show",
    "sl-google", "sl-gtoken", "sl-sync-base", "sl-sync-photos", "sl-last-sync", "sl-nearme"], P = ["sl-sighting-photos:", "sl-sighting-photo:", "sl-quiz-"];
  var o = {}, ks = [];
  for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (K.indexOf(k) >= 0 || P.some(function (p) { return k.indexOf(p) === 0; })) ks.push(k); }
  ks.sort().forEach(function (k) { o[k] = localStorage.getItem(k); });
  return o; })()`;
const snap = (p) => p.evaluate(ACCT_JS);
const stash = (p, id) => p.evaluate((id) => new Promise((res) => {
  const rq = indexedDB.open('snakelist-accounts', 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore('stash');
  rq.onsuccess = () => { const g = rq.result.transaction('stash', 'readonly').objectStore('stash').get(id); g.onsuccess = () => { const o = g.result || null, s = {}; if (o) Object.keys(o).sort().forEach((k) => { s[k] = o[k]; }); res(o && s); rq.result.close(); }; g.onerror = () => res(null); };
  rq.onerror = () => res(null);
}), id);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const diffKeys = (a, b) => Object.keys(Object.assign({}, a, b)).filter((k) => (a || {})[k] !== (b || {})[k]);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage(); const errs = [], uploads = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  if (process.env.DEBUG) p.on('console', (m) => console.log('  [page] ' + m.text().slice(0, 200)));
  let navs = 0; p.on('framenavigated', (f) => { if (f === p.mainFrame()) { navs++; if (process.env.DEBUG) console.log('  [nav] ' + f.url()); } });
  let loads = 0; p.on('load', () => { loads++; });
  await p.route(/\/events\/config\.js(\?|$)/, async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/xmasPublic:\s*"auto"/, 'xmasPublic: false') }); });
  await p.route(/^https?:\/\/(?!localhost)/, async (r) => {
    const u = new URL(r.request().url()), js = { 'Content-Type': 'application/javascript' }, json = { 'Content-Type': 'application/json' };
    if (u.hostname === 'accounts.google.com' && u.pathname === '/gsi/client') return r.fulfill({ status: 200, headers: js, body: FAKE_GIS });
    if (u.hostname === 'www.gstatic.com' && /firebasejs\/[\d.]+\/firebase-(app|auth|firestore)-compat\.js$/.test(u.pathname)) return r.fulfill({ status: 200, headers: js, body: /app-compat/.test(u.pathname) ? FAKE_FB : '' });
    if (u.hostname === 'www.googleapis.com') {
      const tok = String(r.request().headers().authorization || '').replace('Bearer ', '');
      if (u.pathname === '/oauth2/v3/userinfo') return PEOPLE[tok] ? r.fulfill({ status: 200, headers: json, body: JSON.stringify(PEOPLE[tok]) }) : r.fulfill({ status: 401, body: '' });
      if (r.request().method() === 'GET' && u.pathname === '/drive/v3/files') return r.fulfill({ status: 200, headers: json, body: JSON.stringify({ files: [] }) });
      if (/^\/upload\/drive\/v3\/files/.test(u.pathname)) { uploads.push({ tok, body: r.request().postData() || '' }); return r.fulfill({ status: 200, headers: json, body: JSON.stringify({ id: 'f' + uploads.length, modifiedTime: new Date().toISOString() }) }); }
      return r.fulfill({ status: 200, headers: json, body: '{}' });
    }
    return r.abort();
  });
  await p.addInitScript((seed) => {
    ['sl-intro-seen', 'sl-tour-seen', 'sl-tour-done', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-xmas-welcome-seen:xmas2026', '1'), localStorage.setItem('sl-ann:xmas-extended-2027', '1'); localStorage.setItem('sl-season:seen:xmas2027', '1'); localStorage.setItem('sl-season:seen:newyear2027', '1');
    if (!localStorage.getItem('sl-test-seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); localStorage.setItem('sl-test-seeded', '1'); }
  }, SEED);
  const ready = async () => {
    await p.waitForFunction(() => window.__introDone && document.getElementById('grid') && document.getElementById('g-me'), null, { timeout: 90000 });
    await sleep(1500);
  };
  const quiet = () => p.evaluate(() => ({ quick: window.SL_QUICK_REOPEN === true, lock: document.documentElement.classList.contains('sl-intro-lock') }));
  // (opening the sign-in page adds a Back step - history.pushState, a same-document framenavigated - about 350 ms later:
  // that is the page opening, not Add another account, so every step below starts after it has settled)
  const openSignin = async () => { await p.evaluate(() => { const pg = document.getElementById('signin-page'); if (pg.hidden) document.querySelector('.auth-btn[data-auth="open"]').click(); }); await sleep(1000); };
  const ui = () => p.evaluate(() => {
    const vis = (id) => { const e = document.getElementById(id); return !!(e && !e.hidden && e.offsetParent); };
    const hb = document.querySelector('.auth-btn[data-auth="open"]');
    return { page: !document.getElementById('signin-page').hidden, gbtn: vis('g-btn'), form: vis('signin-form'), me: vis('g-me'), cancel: vis('g-cancel-add'), add: vis('g-add'),
      header: hb ? hb.textContent.trim() : '', seen: (document.getElementById('sl-seen-n') || {}).textContent, sub: (document.getElementById('signin-sub') || {}).textContent };
  });
  // clicks "+ Add another account" and answers how long until the sign-in (Google button + email form + Cancel) is on screen
  const clickAdd = () => p.evaluate(() => new Promise((res) => {
    const t0 = performance.now(); document.getElementById('g-add').click();
    (function f() {
      const vis = (id) => { const e = document.getElementById(id); return !!(e && !e.hidden && e.offsetParent); };
      if (!document.getElementById('signin-page').hidden && vis('g-btn') && vis('signin-form') && vis('g-cancel-add')) res(Math.round(performance.now() - t0));
      else if (performance.now() - t0 > 3000) res(-1); else requestAnimationFrame(f);
    })();
  }));
  // F48 (3 Dec 2026, Eduardo: switching accounts should take you back to the home screen, not reload SnakeList): a switch
  // now happens in place - the other account's things are loaded into the open page, which goes to the top of Discover.
  // (The old reload stays only as the fallback if that fails, so a page load here is a failure.)
  const reloadFrom = async (act) => {
    const n0 = loads, nv0 = navs;
    await p.evaluate(() => { window.__sw0 = 1; });
    await act();
    await p.waitForFunction(() => window.__sw0 === 1 && window.SL_SWITCHING === false && document.getElementById('signin-page').hidden, null, { timeout: 30000 });
    await sleep(1500);
    const q = await p.evaluate(() => ({ quick: window.__sw0 === 1, lock: document.documentElement.classList.contains('sl-intro-lock'), top: window.scrollY < 5,
      tab: !!document.querySelector('#tab-guide.active, #tab-guide[aria-selected="true"]') }));
    return { q, n: loads - n0 };
  };

  try {
    await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
    await ready();
    const snapA = await snap(p);
    ok(JSON.parse(snapA['sl-web-state']).done.length === 3 && (await ui()).seen === '3', 'account A is signed in with 3 snakes seen');
    const n0 = navs, l0 = loads;

    console.log('--- Add another account opens the sign-in at once; Cancel leaves A as it was');
    await openSignin();
    ok((await ui()).add, 'the sign-in page shows "+ Add another account"');
    const nAdd = navs;
    const ms = await clickAdd();
    ok(ms >= 0 && ms < 300, 'the sign-in (Continue with Google + email form + Cancel) is on screen ' + ms + ' ms after the click');
    await sleep(800);
    let v = await ui();
    ok(navs === nAdd && loads === l0, 'no page load (framenavigated did not fire after the click)');
    ok(v.page && !v.me && /add/i.test(v.sub), 'the sign-in page is in "add an account" mode: ' + v.sub);
    ok(/Alice$/.test(v.header), 'the header still shows A while adding (' + v.header + ')');
    ok(same(await snap(p), snapA), 'A\'s things are untouched while the sign-in is open');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'add-1-open.png') });
    await p.click('#g-cancel-add'); await sleep(500);
    v = await ui();
    ok(v.page && v.me && !v.gbtn && !v.cancel && v.add, 'Cancel: back to A\'s account box (signed in, Add another account offered again)');
    ok(navs === nAdd && loads === l0 && same(await snap(p), snapA) && v.seen === '3', 'Cancel: no page load (no framenavigated) and A\'s data is exactly the same');
    // Back to the list while adding also cancels
    await clickAdd(); await p.click('#signin-back'); await sleep(400); await openSignin();
    v = await ui();
    ok(v.me && !v.cancel && loads === l0 && same(await snap(p), snapA), 'Back to the list while adding: nothing changed (no page load), the account box shows A again');

    console.log('--- a different Google account (B) finishes signing in');
    await clickAdd();
    await p.evaluate(() => { window.__nextTok = 'tokB'; });
    const r1 = await reloadFrom(() => p.click('#g-btn'));
    ok(r1.n === 0, 'SnakeList switched to B in place once B had signed in (no page load)');
    ok(r1.q.quick && !r1.q.lock && r1.q.top, 'no opening, the same page, at the top of Discover (' + JSON.stringify(r1.q) + ')');
    const sB = await snap(p), stA = await stash(p, 'aA');
    ok(same(stA, snapA), 'A\'s things are stashed exactly' + (same(stA, snapA) ? '' : ' (differs: ' + diffKeys(stA, snapA).join(', ') + ')'));
    ok(JSON.parse(sB['sl-google']).email === PEOPLE.tokB.email, 'B is the account in use');
    const bState = JSON.parse(sB['sl-web-state'] || '{"done":[]}');
    ok(!(bState.done || []).length && !sB['sl-favs'] && !sB['sl-sighting-photos:boa-constrictor'] && !sB['sl-quiz-correct'], 'B starts with a clean slate (no seen, favourites, photos or quiz of A)');
    v = await ui();
    ok(v.seen === '0' && /Bob$/.test(v.header), 'the app shows B: 0 seen, header ' + v.header);
    const accts = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-accounts')));
    ok(accts.length === 2 && accts.some((a) => a.id === 'aA') && accts.some((a) => a.email === PEOPLE.tokB.email), 'both accounts are in the account list');
    await sleep(4500);
    ok(!uploads.some((u) => A_SPECIES.some((s) => u.body.indexOf(s) >= 0)), 'nothing of A\'s list reached B\'s sync (' + uploads.length + ' upload(s) by B)');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'add-2-b.png') });

    console.log('--- switching back to A restores A exactly');
    await openSignin();
    const r2 = await reloadFrom(() => p.click('[data-acct="aA"]'));
    ok(r2.n === 0 && r2.q.quick && !r2.q.lock && r2.q.top, 'switching to an existing account happens in place too (no page load, no opening, at the top)');
    const sA2 = await snap(p);
    ok(same(sA2, snapA), 'A\'s things are back exactly' + (same(sA2, snapA) ? '' : ' (differs: ' + diffKeys(sA2, snapA).join(', ') + ')'));
    v = await ui();
    ok(v.seen === '3' && /Alice$/.test(v.header), 'the app shows A again: 3 seen, header ' + v.header);
    const stB = await stash(p, accts.find((a) => a.id !== 'aA').id);
    ok(stB && JSON.parse(stB['sl-google']).email === PEOPLE.tokB.email, 'B\'s things are stashed in their turn');

    console.log('--- a different email account (C) finishes signing in');
    await openSignin(); await clickAdd();
    await p.fill('#signin-email', 'carol.test@example.invalid'); await p.fill('#signin-password', 'secret-pw');
    const r3 = await reloadFrom(() => p.click('#signin-submit'));
    ok(r3.n === 0 && r3.q.quick && !r3.q.lock, 'switched to C in place, without the opening');
    await sleep(2500);
    const sC = await snap(p), stA3 = await stash(p, 'aA');
    ok(same(stA3, snapA), 'A\'s things are stashed exactly again');
    ok(JSON.parse(sC['sl-google'] || 'null') && JSON.parse(sC['sl-google']).email === 'carol.test@example.invalid', 'C is the account in use');
    ok(!(JSON.parse(sC['sl-web-state'] || '{"done":[]}').done || []).length && (await ui()).seen === '0', 'C starts with a clean slate');
    const cDoc = await p.evaluate(() => window.__fake && JSON.stringify(window.__fake.db.__store['lists/uid-carol.test'] || null));
    ok(!A_SPECIES.some((s) => String(cDoc).indexOf(s) >= 0), 'nothing of A\'s list reached C\'s account (' + (cDoc && cDoc !== 'null' ? 'C\'s list synced' : 'no list written') + ')');

    console.log('--- back to A: C\'s Firebase session is signed out, never taken');
    await openSignin();
    await reloadFrom(() => p.click('[data-acct="aA"]'));
    await sleep(3000);
    const sA3 = await snap(p);
    ok(same(sA3, snapA), 'A\'s things are back exactly' + (same(sA3, snapA) ? '' : ' (differs: ' + diffKeys(sA3, snapA).join(', ') + ')'));
    ok(await p.evaluate(() => localStorage.getItem('fake-fb-cur') === 'null' && (window.__fbOut || 0) >= 1), 'the Firebase session C left behind was signed out');
    v = await ui();
    ok(/Alice$/.test(v.header) && v.seen === '3', 'A is still the account shown (' + v.header + ', ' + v.seen + ' seen)');

    console.log('--- the same account (A) signing in again just closes the sign-in');
    const n1 = loads; const w0 = sA3['sl-web-state'];
    await openSignin(); await clickAdd();
    await p.evaluate(() => { window.__nextTok = 'tokA'; });
    await p.click('#g-btn'); await sleep(1500);
    // (Google's answer and the page closing take a moment longer on a busy machine: up to 8 s)
    await p.waitForFunction(() => document.getElementById('signin-page').hidden, null, { timeout: 8000 }).catch(() => {}); await sleep(500);
    v = await ui();
    ok(loads === n1, 'no page load');
    ok(!v.page && /Alice$/.test(v.header), 'the sign-in page closed; A is still signed in' + (v.page ? ' (' + JSON.stringify(v) + ')' : ''));
    ok((await p.evaluate(() => localStorage.getItem('sl-web-state'))) === w0 && v.seen === '3', 'A\'s list is unchanged');

    ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  } finally { await b.close(); }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
