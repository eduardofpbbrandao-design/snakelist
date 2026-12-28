// v6.51 (Eduardo, 1 Dec 2026: signed in with Google, but the Advent Calendar said "Sign in to save your Advent Calendar").
// A Google sign-in (Google Identity Services, the app's own `user` + Drive key) now also signs into Firebase Auth with
// the same Google key (signInWithCredential), so the Advent Calendar is saved to the account; and when that can't be
// done, the event UI says "Signed in as <name> ..." - never "Sign in" while the header shows someone signed in.
// The real sign-in code runs; only Firebase itself is replaced: the gstatic.com Firebase scripts are answered with a
// small in-memory fake (an auth that accepts - or refuses - the Google key, and the in-memory Firestore of
// tests/launch-dec1.js). Nothing reaches Google or Firebase. Simulated dates only (page.clock).
// Run: python3 build-site.py && python3 tools/build-christmas.py, then  node tests/signin-advent.js [screenshot-dir]
//      (SL_ROOT=<folder> serves another copy of the site)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.env.SL_ROOT || path.join(__dirname, '..')), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the in-memory Firestore from tests/launch-dec1.js (taken from its source, so the two never drift apart)
const LD = fs.readFileSync(path.join(__dirname, 'launch-dec1.js'), 'utf8');
const FAKE_FS = LD.slice(LD.indexOf('function fakeFirestore()'), LD.indexOf('\n}\n', LD.indexOf('function fakeFirestore()')) + 2);
const TOKEN = 'fake-google-access-token';

// firebase-app-compat.js replaced by this: firebase.initializeApp / auth() / firestore(), all in memory.
// mode "ok": the Google key is accepted; "refuse": Firebase answers auth/operation-not-allowed (Google not switched on)
const fakeFirebase = (mode) => FAKE_FS + `
(function () {
  var db = fakeFirestore(), cur = null, ls = [], calls = [];
  function fire() { ls.forEach(function (f) { try { f(cur); } catch (e) { console.error(e); } }); }
  var auth = {
    onAuthStateChanged: function (f) { ls.push(f); setTimeout(function () { f(cur); }, 0); return function () {}; },
    setPersistence: function () { return Promise.resolve(); },
    signInWithCredential: function (c) {
      calls.push(c);
      if (${JSON.stringify(mode)} !== "ok") return Promise.reject({ code: "auth/operation-not-allowed", message: "Google sign-in is not enabled" });
      if (!c || c.accessToken !== ${JSON.stringify(TOKEN)}) return Promise.reject({ code: "auth/invalid-credential" });
      cur = { uid: "google-uid-1", email: "eduardo.test@example.invalid", displayName: "Eduardo", emailVerified: true, providerData: [{ providerId: "google.com" }] };
      setTimeout(fire, 0); return Promise.resolve({ user: cur });
    },
    signOut: function () { cur = null; setTimeout(fire, 0); return Promise.resolve(); }
  };
  var A = function () { return auth; };
  A.Auth = { Persistence: { LOCAL: "local", SESSION: "session" } };
  A.GoogleAuthProvider = { credential: function (idToken, accessToken) { return { providerId: "google.com", idToken: idToken, accessToken: accessToken }; } };
  var F = function () { return db; }; F.FieldValue = { serverTimestamp: function () { return { __sv: 1 }; } };
  window.firebase = { apps: [], initializeApp: function () { this.apps.push({}); }, auth: A, firestore: F };
  window.__fake = { db: db, calls: calls };
})();`;

async function open(b, mode, signedIn) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Europe/Lisbon' });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  if (process.env.DEBUG) p.on('console', (m) => console.log('  [page] ' + m.text().slice(0, 200)));
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (process.env.DEBUG && u.hostname !== 'snakelist.test') console.log('  [req] ' + u.href.slice(0, 120));
    if (u.hostname === 'www.gstatic.com' && /firebasejs\/[\d.]+\/firebase-(app|auth|firestore)-compat\.js$/.test(u.pathname))
      return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/javascript' }, body: /app-compat/.test(u.pathname) ? fakeFirebase(mode) : '' });
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript(([signedIn, token]) => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-xmas-welcome-seen:xmas2026', '1'), localStorage.setItem('sl-ann:xmas-extended-2027', '1'); localStorage.setItem('sl-season:seen:xmas2027', '1'); localStorage.setItem('sl-season:seen:newyear2027', '1');
    // door 1 opened on this device earlier today, before the account was connected
    localStorage.setItem('sl-ev-advent:xmas2026:local', JSON.stringify({ doors: { 1: { at: Date.parse('2026-12-01T08:00:00Z'), via: 'day', run: 1, ahead: 0, bonus: false } }, earned: 0, earnedUsed: 0, subUsed: 0 }));
    if (signedIn) { // signed in with Google on an earlier visit (the header shows "Eduardo"); the Google key still fresh
      localStorage.setItem('sl-google', JSON.stringify({ name: 'Eduardo', email: 'eduardo.test@example.invalid', picture: '' }));
      localStorage.setItem('sl-gtoken', JSON.stringify({ t: token, exp: Date.parse('2026-12-01T10:50:00Z') }));
    }
  }, [signedIn, TOKEN]);
  await p.clock.install({ time: Date.parse('2026-12-01T10:00:00Z') });
  await p.goto(HOST + 'index.html', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
  await p.evaluate(() => { const h = document.getElementById('sl-hero'); if (h && !h.hidden) scrollTo(0, h.getBoundingClientRect().bottom + scrollY); });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted() && SL_EVENTS.live && SL_EVENTS.advent, null, { timeout: 60000 });
  return { ctx, p };
}
const view = (p) => p.evaluate(() => {
  const dlg = document.querySelector('.sl-ev-dlg'), hb = document.querySelector('.auth-btn[data-auth="open"]');
  const t = dlg ? dlg.textContent.replace(/\s+/g, ' ') : '';
  return { header: hb ? hb.textContent.trim() : '', signinBtn: !!(dlg && dlg.querySelector('[data-act="signin"]')), sayIn: /\bSign in\b/.test(t),
    signedAs: (t.match(/Signed in as .*?(switched on\.|account…)/) || [''])[0], saved: /Saved to your SnakeList account/.test(t),
    kind: SL_EVENTS.advent.kind(), link: SL_FB.linkState ? SL_FB.linkState() : '(none)', fb: !!SL_FB.user(), covered: SL_EVENTS.advent.summary().covered, dbg: typeof firebase + '/' + (window.firebase && firebase.apps ? firebase.apps.length : '-') + '/' + (window.__fake ? window.__fake.calls.length : 'nofake') + '/' + localStorage.getItem('sl-gtoken') };
});
async function openAdvent(p) { await p.evaluate(() => SL_EVENTS.advent.open()); await sleep(600); }

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    console.log('--- signed in with Google; Firebase refuses the Google key (Google sign-in not switched on there yet)');
    {
      const { ctx, p } = await open(b, 'refuse', true);
      await p.clock.runFor(4000); await sleep(800); await openAdvent(p);
      const v = await view(p);
      ok(/Eduardo$/.test(v.header), 'the header shows the Google account (' + v.header + ')');
      ok(v.link === 'failed' && !v.fb && v.kind === 'local', 'Firebase linking was tried and failed gracefully (link: ' + v.link + ', advent: ' + v.kind + ')' + (process.env.DEBUG ? v.dbg : ''));
      ok(!v.signinBtn && !v.sayIn, 'the Advent Calendar never says "Sign in" nor shows a Sign in button');
      ok(/^Signed in as Eduardo - your Advent Calendar progress is saved on this device; syncing to your account is being switched on\./.test(v.signedAs), 'it says: "' + v.signedAs + '"');
      ok(v.covered === 1, 'door 1 opened on this device is still there');
      ok(await p.evaluate(() => window.__fake.calls.length >= 1 && window.__fake.calls[0].accessToken === 'fake-google-access-token'), 'the Google key the app already had was offered to Firebase (signInWithCredential)');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, '1-after-google-only.png') });
      ok(!p.errs.length, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
    console.log('--- signed in with Google; Firebase accepts the Google key');
    {
      const { ctx, p } = await open(b, 'ok', true);
      await p.clock.runFor(4000); await sleep(800);
      await p.waitForFunction(() => SL_EVENTS.advent.kind() === 'account', null, { timeout: 15000 }).catch(() => {});
      await p.clock.runFor(2000); await sleep(600); await openAdvent(p);
      const v = await view(p);
      ok(/Eduardo$/.test(v.header), 'the header still shows the Google account (name and picture kept, not turned into an email account): ' + v.header);
      ok(v.link === 'linked' && v.fb && v.kind === 'account', 'signed into Firebase with the Google key: the Advent Calendar is the account\'s (' + v.kind + ')');
      ok(v.saved && !v.signinBtn && !v.sayIn, 'it says "Saved to your SnakeList account" - no Sign in');
      ok(await p.evaluate(() => { const d = window.__fake.db.__store['eventProgress/google-uid-1/events/xmas2026/doors/1']; return !!d && d.via === 'day'; }), 'today\'s door, opened on this device before, was opened on the account too');
      ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sl-ev-advent:xmas2026:local')).doors[1] != null), 'the device copy is kept (never deleted)');
      ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sl-google')).kind === undefined), 'the saved app account is still the Google one (its list keeps syncing to Google Drive)');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, '1-after-firebase.png') });
      // signing out signs out of Firebase too
      await p.evaluate(() => { document.querySelectorAll('.sl-ev-dlg').forEach((d) => d.close && d.close()); const o = document.getElementById('g-out'); if (o) o.click(); });
      await p.clock.runFor(3000); await sleep(400);
      const w = await p.evaluate(() => ({ fb: !!SL_FB.user(), app: SL_FB.appUser(), kind: SL_EVENTS.advent.kind() }));
      ok(!w.fb && !w.app && w.kind === 'local', 'signing out signs out of Firebase too; the Advent Calendar is this device\'s again');
      await openAdvent(p);
      const x = await view(p);
      ok(x.signinBtn && /Sign in to save your Advent Calendar/.test(await p.evaluate(() => document.querySelector('.sl-ev-dlg').textContent)), 'signed out: "Sign in to save your Advent Calendar" with its Sign in button');
      ok(!p.errs.length, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
