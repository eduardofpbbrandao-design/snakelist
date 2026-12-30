// devices-p30 (30 Dec 2026, docs/requests/2026-12-30/02-devices-live-view.md): Eduardo's "same account on several devices + watch a
// device + share what I'm seeing + chat + call + save contacts".
//  A  LIVE SYNC (for everyone): two browsers signed in to the same email account; Seen marked on one shows on the other within 3 s
//     and back, no reload, no opening replay, no write loop (writes counted), and it works again after hiding / showing a tab
//  N  normal visitors: no Watch & chat code, panel or button at all
//  B  (?devicespreview=1) Share: nothing is written before the confirm; Share -> liveShares doc + code + pill; the published state has
//     only view keys (no e-mail, name of the account, notes or list); Stop deletes the share, code, watchers and chat
//  D  watcher panel: mirror follows tab + species + scroll; full screen / small / drag (kept on screen, remembered) / close -> Watching
//     bar -> open again; the small panel and bars never overlap the bottom bar (390 and 1366)
//  C  chat both ways; closing / opening the chat keeps watching; call with fake microphones (two pages connect on this machine),
//     hang up stops every microphone track; Stop ends watching + chat + call
//  K  contacts: mutual save, decline saves nothing, remove both sides, Block & end stops requests, Share & chat from Contacts needs Accept
//  S  same account: "Watch another device" lists the other open device; it must Allow first
// Needs the Firestore + Auth emulators (firebase-tools) and the firebase@10 npm package (compat builds) - see the end of firebase/DEPLOY.md 3e:
//   (cd <dir with firebase.json incl. auth emulator> && npx firebase emulators:start --only firestore,auth --project demo-snakelist)
//   FBMODS=<folder>/node_modules PORT=9781 node tests/devices-p30.js [shot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || ('http://127.0.0.1:' + (process.env.PORT || 9781) + '/');
const PAGE = process.env.PAGE || 'index.html';
const FBM = process.env.FBMODS || '/tmp/fbtest/node_modules';
const FS_HOST = process.env.FS_HOST || '127.0.0.1:8181', AUTH_HOST = process.env.AUTH_HOST || '127.0.0.1:9099';
const PROJECT = 'demo-snakelist-p30';
const PART = (process.env.PART || 'A,N,B,D,C,K,S').split(',');
const SHOTS = process.argv[2] || '';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else fails++; };
const SKIP = { 'sl-consent': 'essential', 'sl-intro-seen': '1', 'sl-tour-done': '1', 'sl-tour-seen': '1', 'sl-news-off': '1', 'sl-level-seen': '1', 'sl-ann:xmas-extended-2027': 'seen|1', 'sl-xmas-welcome-seen:xmas2026': '1', 'sl-season:seen:xmas2027': '1', 'sl-season:seen:newyear2027': '1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }).catch(() => {}); };
async function until(fn, ms, step) { const t0 = Date.now(); for (;;) { let v; try { v = await fn(); } catch (e) { v = null; } if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(step || 150); } }

// the emulators: rules for this test project, users, and an admin read (owner token bypasses the rules)
const RULES = fs.readFileSync(path.join(__dirname, '..', 'firebase', 'firestore.rules'), 'utf8');
async function prep() {
  let r = await fetch(`http://${FS_HOST}/emulator/v1/projects/${PROJECT}:securityRules`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: RULES }] } }) });
  if (!r.ok) throw new Error('rules ' + r.status);
  await fetch(`http://${FS_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://${AUTH_HOST}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  const users = {};
  for (const [k, email] of [['alice', 'alice@example.test'], ['bob', 'bob@example.test']]) {
    const call = (m) => fetch(`http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:${m}?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }) }).then((x) => x.json());
    let s = await call('signUp'); if (!s.localId) s = await call('signInWithPassword'); // (the auth emulator may keep users of an earlier run)
    if (!s.localId) throw new Error('auth emulator: no user ' + k);
    users[k] = { email, uid: s.localId };
  }
  return users;
}
const DOCS = `http://${FS_HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;
async function adminGet(p) { const r = await fetch(`${DOCS}/${p}`, { headers: { Authorization: 'Bearer owner' } }); return r.ok ? r.json() : null; }
async function adminList(p) { const r = await fetch(`${DOCS}/${p}?pageSize=300`, { headers: { Authorization: 'Bearer owner' } }); if (!r.ok) return []; const j = await r.json(); return j.documents || []; }
const fval = (f) => { if (!f) return f; if ('stringValue' in f) return f.stringValue; if ('integerValue' in f) return +f.integerValue; if ('doubleValue' in f) return f.doubleValue; if ('booleanValue' in f) return f.booleanValue; if ('mapValue' in f) { const o = {}; for (const [k, v] of Object.entries(f.mapValue.fields || {})) o[k] = fval(v); return o; } if ('timestampValue' in f) return f.timestampValue; return null; };
const docObj = (d) => { const o = {}; for (const [k, v] of Object.entries((d && d.fields) || {})) o[k] = fval(v); return o; };

// the Firebase SDK served from the npm package, pointed at the emulators (the page's own code is unchanged)
const SDK = {};
for (const n of ['app', 'auth', 'firestore']) SDK[n] = fs.readFileSync(path.join(FBM, 'firebase', `firebase-${n}-compat.js`), 'utf8');
SDK.firestore += `\n;(function(){var init=firebase.initializeApp;firebase.initializeApp=function(c){c=Object.assign({},c,{projectId:${JSON.stringify(PROJECT)},apiKey:'fake-key'});var a=init.call(firebase,c);try{firebase.firestore().useEmulator('${FS_HOST.split(':')[0]}',${FS_HOST.split(':')[1]});}catch(e){}try{firebase.auth().useEmulator('http://${AUTH_HOST}',{disableWarnings:true});}catch(e){}return a;};})();`;

async function newCtx(b, opt) {
  const c = await b.newContext(Object.assign({ deviceScaleFactor: 1 }, opt));
  await c.addInitScript((S) => { if (window.parent !== window) return; for (const [k, v] of Object.entries(S)) if (localStorage.getItem(k) == null) localStorage.setItem(k, v); window.SL_LIVE_SYNC_DEBUG = []; window.SL_LIVE_SYNC_DIFF = []; }, SKIP);
  await c.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await c.route(/gstatic\.com\/firebasejs\/[^/]+\/firebase-(app|auth|firestore)-compat\.js/, (r) => { const n = /firebase-(app|auth|firestore)-compat/.exec(r.request().url())[1]; r.fulfill({ status: 200, contentType: 'application/javascript', body: SDK[n] }); });
  return c;
}
async function open(c, q, errs, tag) {
  const p = await c.newPage(); p.on('pageerror', (e) => errs.push(tag + ': ' + e.message));
  await p.goto(BASE + PAGE + (q || ''), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForTimeout(5000); await p.click('#hero-cue', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__p30mark = 1; });
  return p;
}
async function signIn(p, email) {
  await p.evaluate(async (e) => { await window.SL_FB.load(); await firebase.auth().setPersistence(firebase.auth.Auth.Persistence.SESSION); await firebase.auth().signInWithEmailAndPassword(e, 'secret123'); }, email);
  return until(() => p.evaluate(() => !!(window.SL_FB.user() && document.querySelector('.sl-ver'))), 15000);
}
const SEEN = (i) => { const c = document.querySelector('#grid .card[data-id="' + i + '"]'); if (!c) return false; const b = [...c.querySelectorAll('button')].find((x) => x.classList.contains('seen-btn')); if (!b) return false; b.click(); return true; };
const clickSeen = (p, id) => p.evaluate(SEEN, id);
const seenIn = (p, id) => p.evaluate((i) => { const c = document.querySelector('#grid .card[data-id="' + i + '"]'); return !!(c && c.classList.contains('done')); }, id);

(async () => {
  const U = await prep();
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--disable-features=WebRtcHideLocalIpsWithMdns', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const SPID = 'oxyuranus-microlepidotus', SPID2 = 'naja-kaouthia';

  // ======================================================================== A live sync
  if (PART.includes('A')) {
    const c1 = await newCtx(b, { viewport: { width: 1366, height: 900 } }), c2 = await newCtx(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p1 = await open(c1, '', errs, 'A1'), p2 = await open(c2, '', errs, 'A2');
    ok(await signIn(p1, U.alice.email) && await signIn(p2, U.alice.email), 'A: both devices signed in to the same email account');
    ok(!!await until(() => p1.evaluate(() => window.SL_LIVE_SYNC_STATE && window.SL_LIVE_SYNC_STATE().on), 8000) && !!await until(() => p2.evaluate(() => window.SL_LIVE_SYNC_STATE().on), 8000), 'A: live listener on in both (visible tabs)');
    await sleep(5000);
    await p1.evaluate(() => { window.SL_LIVE_SYNC_DEBUG.length = 0; window.SL_LIVE_SYNC_DIFF.length = 0; }); await p2.evaluate(() => { window.SL_LIVE_SYNC_DEBUG.length = 0; });
    const t0 = Date.now();
    ok(await clickSeen(p1, SPID), 'A: Seen tapped on the computer');
    const tw = until(() => p1.evaluate(() => window.SL_LIVE_SYNC_DEBUG.includes('write')), 8000, 50).then(() => Date.now() - t0);
    const got = await until(() => seenIn(p2, SPID), 8000, 100); const dt = Date.now() - t0;
    console.log('  (first write left the computer after ' + (await tw) + ' ms)');
    ok(got && dt <= 3000, `A: Seen on the computer shows on the phone in ${dt} ms (<= 3000, no reload)`);
    await sleep(4000);
    const d1 = await p1.evaluate(() => window.SL_LIVE_SYNC_DEBUG.slice()), d2 = await p2.evaluate(() => window.SL_LIVE_SYNC_DEBUG.slice());
    const w1 = d1.filter((x) => x === 'write').length, w2 = d2.filter((x) => x === 'write').length;
    if (process.env.DIFF) { const df = await p1.evaluate(() => window.SL_LIVE_SYNC_DIFF.slice(0, 3)); for (const [r, m] of df) { const R = JSON.parse(r || 'null') || {}, M = JSON.parse(m); for (const k of Object.keys(M)) if (JSON.stringify(R[k]) !== JSON.stringify(M[k])) { if (k === 'kv') { for (const kk of new Set([...Object.keys(R.kv || {}), ...Object.keys(M.kv)])) if ((R.kv || {})[kk] !== M.kv[kk]) console.log('  kv diff', kk, String((R.kv || {})[kk]).slice(0, 120), '=>', String(M.kv[kk]).slice(0, 120)); } else console.log('  diff', k, String(JSON.stringify(R[k])).slice(0, 200), '=>', String(JSON.stringify(M[k])).slice(0, 200)); } } }
    ok(w1 >= 1 && w1 + w2 <= 4, `A: one tap -> ${w1 + w2} writes in all (the tap, and what it earns on each device - an achievement date, the cabin task) (computer ${JSON.stringify(d1)}, phone ${JSON.stringify(d2)})`);
    await p1.evaluate(() => { window.SL_LIVE_SYNC_DEBUG.length = 0; }); await p2.evaluate(() => { window.SL_LIVE_SYNC_DEBUG.length = 0; });
    await sleep(6000);
    const q1 = await p1.evaluate(() => window.SL_LIVE_SYNC_DEBUG.filter((x) => x === 'write').length), q2 = await p2.evaluate(() => window.SL_LIVE_SYNC_DEBUG.filter((x) => x === 'write').length);
    ok(q1 === 0 && q2 === 0, `A: then quiet - no write loop between the two devices (6 s: ${q1} + ${q2} writes)`);
    await p1.evaluate(() => { window.SL_LIVE_SYNC_DEBUG.length = 0; }); await p2.evaluate(() => { window.SL_LIVE_SYNC_DEBUG.length = 0; });
    const t1 = Date.now();
    await clickSeen(p2, SPID);
    const back = await until(async () => !(await seenIn(p1, SPID)), 6000, 100); const dt2 = Date.now() - t1;
    ok(back && dt2 <= 3000, `A: un-marking on the phone shows on the computer in ${dt2} ms`);
    await sleep(4000);
    const e1 = await p1.evaluate(() => window.SL_LIVE_SYNC_DEBUG.filter((x) => x === 'write').length), e2 = await p2.evaluate(() => window.SL_LIVE_SYNC_DEBUG.filter((x) => x === 'write').length);
    ok(e2 >= 1 && e1 + e2 <= 4, `A: back the other way: at most 4 writes in all (computer ${e1}, phone ${e2})`);
    // a burst of three changes -> one write
    await p1.evaluate(() => { window.SL_LIVE_SYNC_DEBUG.length = 0; });
    for (const i of [SPID, SPID2, 'vipera-berus']) await clickSeen(p1, i);
    await sleep(5000);
    const bw = await p1.evaluate(() => window.SL_LIVE_SYNC_DEBUG.filter((x) => x === 'write').length);
    ok(bw >= 1 && bw <= 2, `A: three quick taps -> ${bw} write(s) (one per burst, plus at most one for what the taps earned)`);
    ok(await seenIn(p2, 'vipera-berus') && await seenIn(p2, SPID2), 'A: the burst arrived on the phone');
    // hidden tab: listener off; shown again: on and up to date
    await p2.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    ok(!!await until(() => p2.evaluate(() => !window.SL_LIVE_SYNC_STATE().on), 4000), 'A: hiding the phone tab turns the live listener off');
    await clickSeen(p1, SPID2);
    await sleep(2500);
    ok(await seenIn(p2, SPID2), 'A: (hidden tab is not updated live)');
    await p2.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    ok(!!await until(async () => !(await seenIn(p2, SPID2)), 5000) && !!await until(() => p2.evaluate(() => window.SL_LIVE_SYNC_STATE().on), 4000), 'A: shown again -> up to date and listening again');
    const t2 = Date.now();
    await clickSeen(p1, SPID2);
    const again = await until(() => seenIn(p2, SPID2), 6000, 100);
    ok(again && Date.now() - t2 <= 3000, `A: live again after showing the tab (${Date.now() - t2} ms)`);
    ok(await p1.evaluate(() => window.__p30mark === 1) && await p2.evaluate(() => window.__p30mark === 1), 'A: no page reload on either device');
    ok(await p2.evaluate(() => { const i = document.getElementById('intro'); return !i || i.hidden || getComputedStyle(i).display === 'none' || getComputedStyle(i).visibility === 'hidden' || +getComputedStyle(i).opacity < 0.05; }), 'A: the opening did not play again');
    ok(!(await p1.evaluate(() => !!window.SL_LIVE)), 'A: (no preview code on a normal page)');
    await c1.close(); await c2.close();
  }
  console.log('devices-p30 part A done');

  // ======================================================================== N normal visitors
  if (PART.includes('N')) {
    const c = await newCtx(b, { viewport: { width: 1366, height: 900 } }); const reqs = [];
    c.on('request', (r) => { if (/devices\/live\.js|vendor\/qrcode/.test(r.url())) reqs.push(r.url()); });
    const p = await open(c, '', errs, 'N');
    await p.evaluate(() => window.SL_OPEN_SETTINGS && window.SL_OPEN_SETTINGS('account')); await p.waitForTimeout(800);
    const n = await p.evaluate(() => ({ live: !!window.SL_LIVE, sec: !!document.getElementById('sl-live-sec'), pill: !!document.querySelector('.lv-pill,.lv-panel,#sl-live-sheet') }));
    ok(!n.live && !n.sec && !n.pill && !reqs.length, 'N: a normal visitor gets no Watch & chat code, button or panel ' + JSON.stringify(n) + ' requests ' + reqs.length);
    await c.close();
  }

  // ======================================================================== B / D / C / K / S (preview)
  const needB = ['B', 'D', 'C', 'K', 'S'].some((x) => PART.includes(x));
  if (needB) {
    const cA = await newCtx(b, { viewport: { width: 1366, height: 900 } });
    const pA = await open(cA, '?devicespreview=1', errs, 'sharer');
    ok(await pA.evaluate(() => !!window.SL_LIVE), 'B: preview switch loads Watch & chat');
    await signIn(pA, U.alice.email);
    ok(!!await until(() => pA.evaluate(() => !!document.querySelector('.g-accts #sl-live-acct')), 5000), 'B: the account box has "Watch & chat (preview)"');
    await pA.evaluate(() => window.SL_OPEN_SETTINGS('account')); await pA.waitForTimeout(900);
    ok(await pA.evaluate(() => { const s = document.getElementById('sl-live-sec'); return !!(s && s.offsetParent !== null && s.querySelector('.lv-share')); }), 'B: Settings > Account has "Watch & chat" with Share what I\'m seeing');
    await shot(pA, 'settings-watch-chat-desktop');
    await pA.click('#sl-live-sec .lv-share'); await pA.waitForTimeout(600);
    const conf = await pA.evaluate(() => { const s = document.getElementById('sl-live-sheet'); return s && s.classList.contains('open') && s.dataset.kind === 'confirm-share' ? s.textContent : ''; });
    ok(/can't change anything or see your email or password/.test(conf), 'B: a clear confirm dialog comes first');
    await shot(pA, 'sharer-confirm-desktop');
    ok((await adminList('liveShares')).length === 0, 'B: nothing written before Share is pressed');
    await pA.click('#sl-live-sheet .bm-acts button:has-text("Cancel")'); await pA.waitForTimeout(800);
    ok((await adminList('liveShares')).length === 0 && !(await pA.evaluate(() => !!window.SL_LIVE.share)), 'B: Cancel writes nothing');
    await pA.evaluate(() => window.SL_OPEN_SETTINGS('account')); await pA.waitForTimeout(500);
    await pA.click('#sl-live-sec .lv-share'); await pA.waitForTimeout(500);
    await pA.fill('#sl-live-name', 'Ed'); await pA.click('#sl-live-sheet .lv-go');
    const sh = await until(() => pA.evaluate(() => window.SL_LIVE.share), 10000);
    ok(!!sh && sh.id.length >= 20 && /^[A-Z2-9]{6}$/.test(sh.code), 'B: Share -> a long random share id and a 6-character code ' + (sh && sh.code));
    const doc = sh && docObj(await adminGet('liveShares/' + sh.id)), code = sh && docObj(await adminGet('liveCodes/' + sh.code));
    ok(doc && doc.uid === U.alice.uid && code && code.shareId === sh.id, 'B: liveShares + liveCodes documents exist');
    await pA.waitForTimeout(800); await shot(pA, 'sharer-code-qr-desktop');
    ok(await pA.evaluate(() => !!document.querySelector('#sl-live-sheet .lv-qr svg')), 'B: QR code shown (vendored MIT qrcode-generator)');
    await pA.evaluate(() => { const x = document.querySelector('#sl-live-sheet .bm-x'); if (x) x.click(); });
    await pA.waitForTimeout(500);
    ok(await pA.evaluate(() => { const x = document.getElementById('sl-live-pill'); return !!(x && !x.hidden && /Sharing/.test(x.textContent) && x.querySelector('.lv-stop')); }), 'B: a visible "Sharing - Stop" pill');
    await shot(pA, 'sharing-pill-desktop');
    // what is published: view keys only
    const KEYS = ['tab', 'sp', 'q', 'chips', 'sf', 'top', 'theme', 'w', 'h', 'seq'], TOP = ['uid', 'name', 'kind', 'device', 'createdAt', 'expiresAt', 'state', 'stateAt'];
    const raw = JSON.stringify(doc || {});
    ok(doc && Object.keys(doc).every((k) => TOP.includes(k)) && Object.keys(doc.state || {}).every((k) => KEYS.includes(k)) && !/@|alice|secret|notes|done|wish/i.test(raw.replace(doc.uid, '')), 'B: the share holds only view keys (no e-mail, account name, notes or list) ' + Object.keys((doc || {}).state || {}).join(','));

    // ---------------------------------------------------------------- D watcher (signed out first)
    const cB = await newCtx(b, { viewport: { width: 1366, height: 900 } });
    const pB = await open(cB, '?watch=' + sh.id, errs, 'watcher');
    ok(!!await until(() => pB.evaluate(() => { const w = window.SL_LIVE && window.SL_LIVE.watch; return w && w.st && w.name === 'Ed'; }), 15000), 'D: watch link opens the watch panel (signed out) - "Watching Ed"');
    const mf = () => pB.frames().find((f) => /sl-mirror=1/.test(f.url()));
    ok(!!await until(() => pB.evaluate(() => { const m = document.querySelector('#sl-live-watch .lv-msg'); return m && m.hidden; }), 40000), 'D: the mirror is ready');
    await pA.click('#tab-wish'); 
    ok(!!await until(async () => (await mf().evaluate(() => (document.querySelector('.tabs .tab-btn.active') || {}).id)) === 'tab-wish', 8000), 'D: mirror follows the tab (Want to see)');
    if (process.env.DBG) console.log('  dbg', JSON.stringify(await mf().evaluate(() => ({ last: window.SL_MIRROR_LAST, live: !!window.SL_LIVE, hero: window.__heroEntered, act: (document.querySelector('.tabs .tab-btn.active') || {}).id }))), JSON.stringify(await pB.evaluate(() => window.SL_LIVE.watch.st)), JSON.stringify(await pA.evaluate(() => window.SL_LIVE.viewState())));
    await pA.click('#tab-guide');
    ok(!!await until(async () => (await mf().evaluate(() => (document.querySelector('.tabs .tab-btn.active') || {}).id)) === 'tab-guide', 8000), 'D: and back to the Checklist');
    await pA.evaluate((i) => window.SL_openPhoto(i, 'Inland Taipan', ''), SPID);
    ok(!!await until(() => mf().evaluate(() => !!document.querySelector('.photo-lightbox.open')), 8000), 'D: mirror opens the species the sharer opened');
    await pA.evaluate(() => { const x = document.querySelector('.photo-lightbox.open .pl-close'); if (x) x.click(); });
    ok(!!await until(() => mf().evaluate(() => !document.querySelector('.photo-lightbox.open')), 8000), 'D: and closes it');
    await pA.evaluate(() => { const g = document.getElementById('grid'); window.scrollTo(0, g.getBoundingClientRect().top + scrollY + 2600); });
    await pA.waitForTimeout(1500);
    const topA = await pA.evaluate(() => window.SL_LIVE.viewState().top);
    const mt = await until(async () => { const r = await mf().evaluate((t) => { const L = window.SL_MIRROR_LAST || {}; const c = document.querySelector('#grid .card[data-id="' + t + '"]'); return L.top === t && c ? Math.round(c.getBoundingClientRect().top) : null; }, topA); return r != null && r > -60 && r < 400 ? String(r) : null; }, 10000);
    ok(!!topA && !!mt, `D: mirror scrolls to the same card (${topA}, top at ${mt}px)`);
    // panel modes
    const R = (sel) => pB.evaluate((s) => { const e = document.querySelector(s); if (!e || e.hidden || e.offsetParent === null && getComputedStyle(e).position !== 'fixed') return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
    let r0 = await R('#sl-live-watch');
    ok(r0 && r0.w < 500 && r0.l >= 0 && r0.r <= 1366 && r0.b <= 900, 'D: starts as a small panel inside the screen ' + JSON.stringify(r0));
    await shot(pB, 'watcher-small-desktop');
    await pB.click('#sl-live-watch .lv-size'); await pB.waitForTimeout(600);
    let rf = await R('#sl-live-watch');
    ok(rf && rf.w >= 1340 && rf.h >= 890, 'D: Full screen fills the screen ' + Math.round(rf && rf.w));
    await shot(pB, 'watcher-full-desktop');
    await pB.click('#sl-live-watch .lv-size'); await pB.waitForTimeout(500);
    r0 = await R('#sl-live-watch');
    const hx = r0.l + 40, hy = r0.t + 18;
    await pB.mouse.move(hx, hy); await pB.mouse.down(); await pB.mouse.move(hx - 300, hy - 250, { steps: 8 }); await pB.mouse.up(); await pB.waitForTimeout(300);
    const r1 = await R('#sl-live-watch');
    ok(r1 && Math.abs(r1.l - (r0.l - 300)) < 6 && Math.abs(r1.t - (r0.t - 250)) < 6, `D: drag moves it (${Math.round(r0.l)},${Math.round(r0.t)} -> ${Math.round(r1.l)},${Math.round(r1.t)})`);
    ok(await pB.evaluate(() => !!sessionStorage.getItem('sl-live-pos-watch')), 'D: position remembered for this tab');
    await pB.mouse.move(r1.l + 40, r1.t + 18); await pB.mouse.down(); await pB.mouse.move(-500, -500, { steps: 6 }); await pB.mouse.up(); await pB.waitForTimeout(300);
    const r2 = await R('#sl-live-watch');
    ok(r2 && r2.l >= 0 && r2.t >= 0, 'D: can\'t be dragged off the screen');
    await pB.click('#sl-live-watch .lv-x'); await pB.waitForTimeout(500);
    ok(!(await R('#sl-live-watch')) && !!(await R('#sl-live-chip')) && await pB.evaluate(() => !!window.SL_LIVE.watch), 'D: closing keeps watching in the small "Watching Ed" bar');
    await shot(pB, 'watcher-bar-desktop');
    await pB.click('#sl-live-chip .lv-fs'); await pB.waitForTimeout(500);
    rf = await R('#sl-live-watch');
    ok(rf && rf.w >= 1340 && !(await R('#sl-live-chip')), 'D: the bar opens it full screen again');
    await pB.click('#sl-live-watch .lv-size'); await pB.waitForTimeout(400);

    // ---------------------------------------------------------------- C chat + call
    await pB.evaluate(() => localStorage.setItem('sl-live-name', 'Bob'));
    await signIn(pB, U.bob.email);
    ok(!!await until(() => pB.evaluate(() => window.SL_LIVE.watch && window.SL_LIVE.watch.joined), 10000), 'C: signed in -> joins the share (watchers/{uid})');
    ok(!!await until(() => pA.evaluate((u) => !!(window.SL_LIVE.share && window.SL_LIVE.share.watchers[u]), U.bob.uid), 8000), 'C: the sharer sees "Bob" watching');
    ok(await pA.evaluate(() => /1 watching/.test(document.getElementById('sl-live-pill').textContent)), 'C: pill says 1 watching');
    await pB.click('#sl-live-watch .lv-chatb'); await pB.waitForTimeout(500);
    ok(await pB.evaluate(() => { const p = window.SL_LIVE.panel('watch'); return p.chat && p.mode === 'full'; }), 'C: Chat opens the chat beside the live view');
    await pB.fill('#sl-live-watch .lv-form input', 'hello from Bob <b>x</b>'); await pB.press('#sl-live-watch .lv-form input', 'Enter');
    await pA.click('#sl-live-pill .lv-pop'); await pA.waitForTimeout(400);
    ok(!!await until(() => pA.evaluate(() => [...document.querySelectorAll('#sl-live-share .lv-m')].some((m) => /hello from Bob <b>x<\/b>/.test(m.textContent) && !m.querySelector('b b'))), 8000), 'C: the sharer receives the message (shown as text, not HTML)');
    ok(await pA.evaluate(() => { const b = document.querySelector('#sl-live-share .lv-badge'); return b && !b.hidden; }), 'C: unread badge on the sharer\'s Chat button');
    await pA.click('#sl-live-share .lv-chatb'); await pA.waitForTimeout(400);
    await pA.fill('#sl-live-share .lv-form input', 'hi Bob'); await pA.press('#sl-live-share .lv-form input', 'Enter');
    ok(!!await until(() => pB.evaluate(() => [...document.querySelectorAll('#sl-live-watch .lv-m')].some((m) => /hi Bob/.test(m.textContent))), 8000), 'C: and the watcher gets the reply');
    await pB.waitForTimeout(600); await shot(pB, 'chat-watcher-desktop'); await shot(pA, 'chat-sharer-desktop');
    await pB.click('#sl-live-watch .lv-chatb'); await pB.waitForTimeout(400);
    ok(await pB.evaluate(() => !window.SL_LIVE.panel('watch').chat && !!document.querySelector('#sl-live-watch iframe') && !!window.SL_LIVE.watch), 'C: closing the chat keeps watching');
    await pB.click('#sl-live-watch .lv-chatb'); await pB.waitForTimeout(300);
    // call
    await pB.click('#sl-live-watch .lv-callb');
    ok(!!await until(() => pA.evaluate(() => { const a = document.querySelector('#sl-live-share .lv-answer'); return a && a.offsetParent !== null; }), 12000), 'C: the sharer sees "Incoming call - Answer / Decline" (nothing starts by itself)');
    ok(await pA.evaluate(() => !window.SL_LIVE.call), 'C: no microphone on the sharer before Answer');
    await shot(pA, 'call-incoming-desktop');
    await pA.click('#sl-live-share .lv-answer');
    const live = await until(async () => (await pA.evaluate(() => window.SL_LIVE.call && window.SL_LIVE.call.live)) && (await pB.evaluate(() => window.SL_LIVE.call && window.SL_LIVE.call.live)), 20000, 300);
    ok(!!live, 'C: the call connects between the two pages (fake microphones, this machine)');
    await pA.waitForTimeout(1500); await shot(pA, 'call-live-sharer-desktop'); await shot(pB, 'call-live-watcher-desktop');
    ok(await pB.evaluate(() => /In a call - \d:\d\d/.test(document.querySelector('#sl-live-watch .lv-call').textContent) && !!document.querySelector('#sl-live-watch .lv-mute')), 'C: call timer + Mute + Hang up');
    await pB.click('#sl-live-watch .lv-mute');
    ok(await pB.evaluate(() => document.querySelector('#sl-live-watch .lv-mute').getAttribute('aria-pressed') === 'true'), 'C: Mute works');
    await pB.click('#sl-live-watch .lv-call .lv-stop');
    ok(!!await until(async () => !(await pA.evaluate(() => window.SL_LIVE.call)) && !(await pB.evaluate(() => window.SL_LIVE.call)), 8000), 'C: Hang up ends the call on both');
    const tr = [await pA.evaluate(() => (window.SL_LIVE_LAST_TRACKS || []).map((t) => t.readyState)), await pB.evaluate(() => (window.SL_LIVE_LAST_TRACKS || []).map((t) => t.readyState))];
    ok(tr[0].length && tr[1].length && tr.flat().every((x) => x === 'ended'), 'C: every microphone track is stopped (readyState ended) ' + JSON.stringify(tr));
    await pB.click('#sl-live-watch .lv-callb');
    await until(() => pA.evaluate(() => { const a = document.querySelector('#sl-live-share .lv-decline'); return a && a.offsetParent !== null; }), 12000);
    await pA.click('#sl-live-share .lv-decline');
    ok(!!await until(async () => !(await pB.evaluate(() => window.SL_LIVE.call)), 8000) && !(await pA.evaluate(() => window.SL_LIVE.call)), 'C: Decline -> the caller\'s call ends, no microphone on the sharer');

    // ---------------------------------------------------------------- K contacts
    const contactPair = async () => [!!(await adminGet(`contacts/${U.alice.uid}/people/${U.bob.uid}`)), !!(await adminGet(`contacts/${U.bob.uid}/people/${U.alice.uid}`))];
    const askAndAnswer = async (answer) => {
      await pB.click('#sl-live-watch .lv-saveb'); await pB.waitForTimeout(400);
      await pB.click('#sl-live-sheet .lv-go');
      const asked = await until(() => pA.evaluate(() => { const s = document.getElementById('sl-live-sheet'); return s.classList.contains('open') && s.dataset.kind === 'contact-ask' ? s.textContent : ''; }), 10000);
      if (answer === 'shot') { await shot(pA, 'contact-ask-desktop'); answer = 'Allow'; }
      await pA.click('#sl-live-sheet .bm-acts button:has-text("' + answer + '")');
      return asked;
    };
    ok(/Bob wants to save you/.test(await askAndAnswer('shot') || ''), 'K: "Bob wants to save you as a contact - Allow / No"');
    ok(!!await until(async () => (await contactPair()).every(Boolean), 10000), 'K: Allow -> both appear in each other\'s Contacts');
    const nmA = docObj(await adminGet(`contacts/${U.alice.uid}/people/${U.bob.uid}`)).name, nmB = docObj(await adminGet(`contacts/${U.bob.uid}/people/${U.alice.uid}`)).name;
    ok(nmA === 'Bob' && nmB === 'Ed', 'K: contacts show the chosen names only (Bob / Ed)');
    await pA.evaluate(() => window.SL_LIVE.openContacts()); await pA.waitForTimeout(1500);
    ok(await pA.evaluate(() => /Bob/.test(document.getElementById('sl-live-contacts').textContent) && !/@/.test(document.getElementById('sl-live-sheet').textContent)), 'K: Contacts list shows Bob (no e-mail)');
    await shot(pA, 'contacts-desktop');
    await pA.click('#sl-live-contacts button:has-text("Remove")');
    ok(!!await until(async () => (await contactPair()).every((x) => !x), 8000), 'K: Remove removes it on both sides');
    await pA.evaluate(() => document.querySelector('#sl-live-sheet .bm-x').click());
    await askAndAnswer('No'); await pA.waitForTimeout(3000);
    ok((await contactPair()).every((x) => !x), 'K: No -> nothing saved');
    await askAndAnswer('Allow');
    ok(!!await until(async () => (await contactPair()).every(Boolean), 10000), 'K: saved again (for the next steps)');
    // Stop ends everything
    const oldId = sh.id;
    await pA.evaluate(() => { const x = document.querySelector('#sl-live-share .lv-x'); if (x && !document.getElementById('sl-live-share').hidden) x.click(); });
    await pA.click('#sl-live-pill .lv-stop');
    ok(!!await until(async () => !(await adminGet('liveShares/' + oldId)) && !(await adminGet('liveCodes/' + sh.code)), 10000), 'S-top: Stop deletes the share and its code');
    ok((await adminList(`liveShares/${oldId}/chat`)).length === 0 && (await adminList(`liveShares/${oldId}/watchers`)).length === 0 && (await adminList(`liveShares/${oldId}/call`)).length === 0, 'Stop: chat, watchers and call documents are gone');
    ok(!!await until(() => pB.evaluate(() => !window.SL_LIVE.watch && !document.getElementById('sl-live-watch')), 10000), 'Stop: watching ends on the watcher\'s side');
    // Share & chat from Contacts: needs Accept
    await pA.evaluate(() => window.SL_LIVE.openContacts()); await pA.waitForTimeout(1500);
    await pA.click('#sl-live-contacts button:has-text("Share & chat")'); await pA.waitForTimeout(500);
    ok(await pA.evaluate(() => document.getElementById('sl-live-sheet').dataset.kind === 'confirm-share'), 'K: Share & chat asks the same "Share?" first');
    await pA.click('#sl-live-sheet .lv-go');
    const inv = await until(() => pB.evaluate(() => { const s = document.getElementById('sl-live-sheet'); return s && s.classList.contains('open') && s.dataset.kind === 'invite-ask' ? s.textContent : ''; }), 12000);
    ok(/Ed .*wants to share/.test(inv || ''), 'K: the contact gets "Ed wants to share - Accept / Decline"');
    ok(await pB.evaluate(() => !window.SL_LIVE.watch), 'K: nothing opens before Accept');
    await shot(pB, 'invite-ask-desktop');
    await pB.click('#sl-live-sheet .bm-acts button:has-text("Accept")');
    const sh2 = await pA.evaluate(() => window.SL_LIVE.share);
    ok(!!sh2 && !!await until(() => pB.evaluate((id) => window.SL_LIVE.watch && window.SL_LIVE.watch.id === id, sh2.id), 10000), 'K: Accept -> watching the new share');
    // Block & end
    await until(() => pA.evaluate((u) => !!(window.SL_LIVE.share && window.SL_LIVE.share.watchers[u]), U.bob.uid), 10000);
    await pA.evaluate(() => window.SL_LIVE.openSharerPanel()); await pA.waitForTimeout(500);
    await pA.click('#sl-live-share button:has-text("Block & end")'); await pA.waitForTimeout(400);
    await shot(pA, 'block-confirm-desktop');
    await pA.click('#sl-live-sheet .lv-stop');
    ok(!!await until(async () => !!(await adminGet(`blocks/${U.alice.uid}/people/${U.bob.uid}`)) && !(await adminGet('liveShares/' + sh2.id)), 10000), 'K: Block & end -> Bob blocked, sharing ended');
    ok((await contactPair()).every((x) => !x), 'K: blocking removes the contact on both sides');
    const deny = await pB.evaluate(async ([to, sid]) => { try { await firebase.firestore().collection('contactRequests').add({ from: window.SL_FB.user().uid, fromName: 'Bob', to, shareId: sid, state: 'ask', at: firebase.firestore.FieldValue.serverTimestamp() }); return 'written'; } catch (e) { return e.code; } }, [U.alice.uid, sh2.id]);
    ok(deny === 'permission-denied', 'K: a blocked person cannot ask again (' + deny + ')');

    // ---------------------------------------------------------------- S same account, phone
    if (PART.includes('S')) {
      const cP = await newCtx(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const pP = await open(cP, '?devicespreview=1', errs, 'phone');
      await pP.evaluate(() => localStorage.setItem('sl-live-name', 'Ed phone'));
      await signIn(pP, U.alice.email);
      await pP.waitForTimeout(3500);
      await pP.evaluate(() => window.SL_LIVE.openDevices());
      const has = await until(() => pP.evaluate(() => { const u = document.getElementById('sl-live-devs'); return u && u.querySelector('button') ? u.textContent : ''; }), 10000);
      ok(!!has, 'S: "Watch another device" lists the computer (same account, open now): ' + (has || '').slice(0, 60));
      await shot(pP, 'devices-list-phone');
      const before = (await adminList('liveShares')).length;
      await pP.click('#sl-live-devs button');
      const askT = await until(() => pA.evaluate(() => { const s = document.getElementById('sl-live-sheet'); return s.classList.contains('open') && s.dataset.kind === 'device-ask' ? s.textContent : ''; }), 10000);
      ok(/wants to watch this screen/.test(askT || ''), 'S: the computer asks "Your Computer - Chrome wants to watch this screen. Allow?"');
      ok((await adminList('liveShares')).length === before && await pP.evaluate(() => !window.SL_LIVE.watch), 'S: no silent watching - nothing shared before Allow');
      await shot(pA, 'device-ask-desktop');
      await pA.click('#sl-live-sheet .bm-acts button:has-text("Allow")');
      ok(!!await until(() => pP.evaluate(() => window.SL_LIVE.watch && window.SL_LIVE.watch.st), 12000), 'S: after Allow the phone watches the computer');
      await until(() => pP.evaluate(() => { const m = document.querySelector('#sl-live-watch .lv-msg'); return m && m.hidden; }), 40000);
      await pP.waitForTimeout(800);
      await shot(pP, 'watcher-small-phone');
      // overlap: scroll so the bottom bar shows, the small panel / bar must not cover it
      const overlap = async (p, tag) => p.evaluate(() => {
        const b = document.getElementById('sl-bnav'); const vis = (e) => { if (!e || e.hidden) return null; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return null; const r = e.getBoundingClientRect(); return r.width && r.height && r.top < innerHeight && r.bottom > 0 ? r : null; };
        const br = vis(b), out = { bnav: !!br, hits: [] };
        for (const id of ['sl-live-watch', 'sl-live-chip', 'sl-live-pill', 'sl-live-share']) { const r = vis(document.getElementById(id)); if (!r) continue; if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) out.hits.push(id + ' off-screen'); if (br && !document.getElementById(id).classList.contains('lv-full')) { const ix = Math.max(0, Math.min(r.right, br.right) - Math.max(r.left, br.left)) * Math.max(0, Math.min(r.bottom, br.bottom) - Math.max(r.top, br.top)); if (ix > 0) out.hits.push(id + ' over bottom bar ' + Math.round(ix)); } }
        return out;
      });
      await pP.evaluate(() => window.scrollTo(0, document.getElementById('grid').getBoundingClientRect().top + scrollY + 1800)); await pP.waitForTimeout(1500);
      let ov = await overlap(pP); ok(ov.hits.length === 0, 'S: 390 - small panel never over the bottom bar (bar shown: ' + ov.bnav + ') ' + ov.hits.join(', '));
      await shot(pP, 'watcher-small-phone-scrolled');
      await pP.click('#sl-live-watch .lv-x'); await pP.waitForTimeout(500);
      ov = await overlap(pP); ok(ov.hits.length === 0 && !!(await pP.evaluate(() => !document.getElementById('sl-live-chip').hidden)), 'S: 390 - the Watching bar sits above the bottom bar ' + ov.hits.join(', '));
      await shot(pP, 'watcher-bar-phone');
      await pP.click('#sl-live-chip .lv-fs'); await pP.waitForTimeout(600);
      await shot(pP, 'watcher-full-phone');
      await pP.click('#sl-live-watch .lv-chatb'); await pP.waitForTimeout(500);
      await pP.fill('#sl-live-watch .lv-form input', 'same account chat'); await pP.press('#sl-live-watch .lv-form input', 'Enter');
      ok(!!await until(() => pA.evaluate(() => [...document.querySelectorAll('#sl-live-share .lv-m')].some((m) => /same account chat/.test(m.textContent))), 8000), 'S: chat works between two devices of the same account');
      await pP.waitForTimeout(500); await shot(pP, 'chat-phone');
      await pP.click('#sl-live-watch .lv-callb');
      await until(() => pA.evaluate(() => { const a = document.querySelector('#sl-live-share .lv-answer'); return a && a.offsetParent !== null; }), 12000);
      await pA.click('#sl-live-share .lv-answer');
      ok(!!await until(async () => (await pA.evaluate(() => window.SL_LIVE.call && window.SL_LIVE.call.live)) && (await pP.evaluate(() => window.SL_LIVE.call && window.SL_LIVE.call.live)), 20000, 300), 'S: call between the two devices of one account');
      await pP.waitForTimeout(1200); await shot(pP, 'call-live-phone');
      // desktop overlap check of the sharer's own small panel and pill
      await pA.evaluate(() => { window.SL_LIVE.openSharerPanel(); }); await pA.waitForTimeout(300);
      await pA.evaluate(() => { const p = document.getElementById('sl-live-share'); if (p.classList.contains('lv-full')) p.querySelector('.lv-size').click(); });
      await pA.evaluate(() => window.scrollTo(0, 4000)); await pA.waitForTimeout(1200);
      ov = await overlap(pA); ok(ov.hits.length === 0, '1366 - sharer panel and pill inside the screen, not over the bottom bar ' + ov.hits.join(', '));
      await shot(pA, 'sharer-small-desktop');
      // Stop ends watching + chat + call for everyone (the Stop on the sharer's own panel)
      await pA.click('#sl-live-share .lv-info .lv-stop');
      ok(!!await until(async () => !(await pP.evaluate(() => window.SL_LIVE.watch)) && !(await pP.evaluate(() => window.SL_LIVE.call)) && !(await pA.evaluate(() => window.SL_LIVE.call)), 10000), 'Stop: ends watching, chat and the call for everyone');
      const tp = await pP.evaluate(() => (window.SL_LIVE_LAST_TRACKS || []).map((t) => t.readyState));
      ok(tp.length && tp.every((x) => x === 'ended'), 'Stop: the phone\'s microphone is off ' + JSON.stringify(tp));
      await cP.close();
    }
    await cB.close(); await cA.close();
  }
  if (errs.length) { fails++; console.log('FAIL page errors', errs.slice(0, 5)); } else ok(true, 'no page errors');
  console.log(`devices-p30: ${passes} passed, ${fails} failed`);
  await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
