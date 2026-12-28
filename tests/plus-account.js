// SnakeList Plus follows the ACCOUNT IN USE (v6.65, Eduardo: "show which account has Plus when switching accounts").
// Two accounts on one device: A has Plus (an active subscription in customers/uidA/subscriptions - in real life written
// by the stripeWebhook function), B doesn't. Firebase is faked: its signed-in user follows the account in use (as the
// app's own sign-in does), its Firestore answers the subscription look-ups. Checks:
//  - A: SL_PLUS.active(), the header button says "You have Plus", A carries the Plus badge, B (in the switcher) doesn't
//  - switching to B (in place, no reload): Plus is off AT ONCE and never on for B on the way (no leak), the switcher now
//    shows the Plus badge on A, the events (SL_EVENTS.isSubscriber) follow
//  - switching back to A: Plus is on again
//  - the Plus page: price EUR 4.99 / year, TEST MODE (sandbox) said plainly, renewal date + Manage subscription for A,
//    for B (H17): COMING SOON - no consent boxes, no Subscribe; nothing unfinished is called available (ad-free = planned)
//  - the cursor menu: "any snake" search finds species beyond the first cards and ranks the corn snake first; for B it is
//    labelled a Plus perk and choosing a snake does NOT change the real pointer; for A it does, with a Santa hat at
//    Christmas, a party hat at New Year and no hat otherwise
// Run: python3 build-site.py, then  node tests/plus-account.js [screenshot-dir]   (files are served from disk)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/', SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x == null ? '' : ' -- ' + x)); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const PRICE = 'price_TEST499yearly';
const A = { name: 'Alice Tester', email: 'alice.test@example.invalid', kind: 'google' }, B = { name: 'Bob Tester', email: 'bob.test@example.invalid', kind: 'google' };
const SEED = {
  'sl-google': JSON.stringify(A), 'sl-acct-cur': JSON.stringify('aA'),
  'sl-accounts': JSON.stringify([{ id: 'aA', name: A.name, email: A.email, picture: '', kind: 'google' }, { id: 'aB', name: B.name, email: B.email, picture: '', kind: 'google' }]),
  'sl-web-state': JSON.stringify({ done: ['python-regius'], wish: [], follow: [], notes: {} })
};
const B_STASH = { 'sl-google': JSON.stringify(B), 'sl-web-state': JSON.stringify({ done: ['naja-naja', 'natrix-natrix'], wish: [], follow: [], notes: {} }) };

function fake() {
  // the Firebase user is the account in use (sl-acct-cur): aA -> uidA, aB -> uidB
  const UIDS = { aA: 'uidA', aB: 'uidB' };
  const cur = () => { try { return UIDS[JSON.parse(localStorage.getItem('sl-acct-cur'))] || null; } catch (e) { return null; } };
  const users = {};
  const user = () => { const u = cur(); if (!u) return null; return users[u] || (users[u] = { uid: u, email: u + '@example.invalid', getIdToken: () => Promise.resolve('t') }); };
  window.__plusLog = [];
  const subsFor = (uid) => uid === 'uidA' ? [{ data: () => ({ status: 'active', cancel_at_period_end: false, livemode: false, current_period_end: { toMillis: () => Date.parse('2027-12-04T10:00:00Z') } }) }] : [];
  const coll = (p) => ({
    doc: (id) => ({ get: () => Promise.resolve({ exists: false, data: () => ({}) }), collection: (n) => coll(p + '/' + id + '/' + n), set: () => Promise.resolve(), onSnapshot: (cb) => { cb({ exists: false, data: () => ({}) }); return () => {}; } }),
    where: () => ({ onSnapshot: (cb) => { const uid = p.split('/')[1]; setTimeout(() => cb({ forEach: (f) => subsFor(uid).forEach(f) }), 120); return () => {}; }, get: () => Promise.resolve({ forEach: () => {} }) }),
    get: () => Promise.resolve({ forEach: () => {}, docs: [] }), onSnapshot: (cb) => { cb({ forEach: () => {} }); return () => {}; }, limit: function () { return this; }, orderBy: function () { return this; }
  });
  const db = { collection: coll, batch: () => ({ set: () => {}, commit: () => Promise.resolve() }) };
  const F = { load: () => Promise.resolve(db), user: user, isCreator: () => false, appUser: () => { try { const g = JSON.parse(localStorage.getItem('sl-google')); return g ? { name: g.name, kind: 'google' } : null; } catch (e) { return null; } }, linkState: () => 'linked' };
  Object.defineProperty(window, 'SL_FB', { configurable: true, get: () => F, set: () => {} });
  const app = { functions: () => ({ httpsCallable: (n) => () => Promise.reject({ code: 'functions/not-found' }) }) };
  window.firebase = { SDK_VERSION: '10.12.5', app: () => app, functions: () => app.functions(), auth: () => ({ currentUser: user() }), firestore: Object.assign(() => db, { FieldValue: { serverTimestamp: () => 0 } }) };
  document.addEventListener('sl-plus-changed', (e) => { window.__plusLog.push({ uid: e.detail.uid, active: e.detail.active, acct: localStorage.getItem('sl-acct-cur') }); });
}

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext({ viewport: o.vp || { width: 1280, height: 900 }, timezoneId: 'Europe/Lisbon' });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    if (u.pathname === '/events/config.js') return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/javascript' }, body: fs.readFileSync(path.join(ROOT, 'events/config.js'), 'utf8').replace(/priceId: "[^"]*"/, 'priceId: "' + PRICE + '"') });
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((seed) => {
    ['sl-intro-seen', 'sl-tour-seen', 'sl-tour-done', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (seed && !localStorage.getItem('sl-test-seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); localStorage.setItem('sl-test-seeded', '1'); }
  }, o.seed || null);
  await p.addInitScript(fake);
  if (o.clock) await p.clock.install({ time: Date.parse(o.clock) });
  await p.goto(HOST + 'index.html' + (o.q || '?preview=events'), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone && window.SL_PLUS && document.getElementById('grid'), null, { timeout: 90000 });
  await p.waitForTimeout(2500);
  return { ctx, p };
}
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
const putStash = (p, id, obj) => p.evaluate(([id, obj]) => new Promise((res) => {
  const rq = indexedDB.open('snakelist-accounts', 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore('stash');
  rq.onsuccess = () => { const tx = rq.result.transaction('stash', 'readwrite'); tx.objectStore('stash').put(obj, id); tx.oncomplete = () => { rq.result.close(); res(true); }; };
  rq.onerror = () => res(false);
}), [id, obj]);
const switcher = (p) => p.evaluate(() => {
  const pg = document.getElementById('signin-page'); if (pg.hidden) document.querySelector('.auth-btn[data-auth="open"]').click();
  return new Promise((r) => setTimeout(() => {
    const rows = [...document.querySelectorAll('.g-acct')].map((b) => ({ id: b.getAttribute('data-acct'), name: b.querySelector('b').textContent, plus: !!b.querySelector('.g-plus') }));
    const me = document.getElementById('g-me');
    r({ rows, me: me && !me.hidden ? me.querySelector('b').textContent : '', mePlus: !!(me && me.querySelector('.g-plus')) });
  }, 900));
});
const closeSignin = (p) => p.evaluate(() => { const pg = document.getElementById('signin-page'), back = document.getElementById('signin-back'); if (pg && !pg.hidden && back) back.click(); });

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    console.log('--- account A has Plus, account B does not');
    {
      const { ctx, p } = await open(b, { seed: SEED });
      await p.waitForFunction(() => SL_PLUS.info().checked, null, { timeout: 10000 }).catch(() => {});
      ok(await p.evaluate(() => SL_PLUS.active() && SL_PLUS.info().real && SL_PLUS.info().uid === 'uidA'), 'A: Plus is on, from A\'s own server-written subscription');
      ok(/You have Plus/.test(await p.textContent('#slp-chip')), 'A: the header button says "You have Plus"');
      ok(await p.evaluate(() => /Renews on/.test(document.getElementById('slp-card').textContent) && !document.getElementById('slp-card').hidden), 'A: the home card shows the renewal date');
      let sw = await switcher(p);
      ok(sw.me === 'Alice Tester' + ' Plus' || (sw.me.indexOf('Alice Tester') === 0 && sw.mePlus), 'A (in use) carries the Plus badge', JSON.stringify(sw));
      ok(sw.rows.length === 1 && sw.rows[0].id === 'aB' && !sw.rows[0].plus, 'B in the switcher has no Plus badge', JSON.stringify(sw.rows));
      await shot(p, 'plus-switcher-A');
      // Plus page for A: status, renewal, manage
      await closeSignin(p); await p.waitForTimeout(500);
      await p.evaluate(() => SL_PLUS.open()); await p.waitForTimeout(800);
      let t = await p.textContent('#sl-plus-page');
      ok(/4[.,]99/.test(t) && /year/.test(t), 'Plus page: EUR 4.99 / year');
      ok(/You have Plus/.test(t) && /Renews on/.test(t) && /4 December 2027|December 4, 2027/.test(t), 'Plus page (A): status and the renewal date', t.slice(0, 300));
      ok(!!(await p.$('#sl-plus-page [data-act="portal"]')), 'Plus page (A): Manage subscription');
      ok(/Sandbox subscription/i.test(t) && /Test mode/i.test(t) && /no real money/i.test(t), 'Plus page: sandbox / test mode said plainly');
      ok(/Ad-free browsing/.test(t) && /Planned/.test(t) && /shows no ads today/.test(t), 'Plus page: ad-free is marked planned, not available');
      ok(/can’t be claimed later|can't be claimed later|stay locked/.test(t), 'Plus page: expired event rewards are said to stay locked');
      ok(await p.evaluate(() => location.hash === '#plus'), 'Plus page has its own address (#plus)');
      await shot(p, 'plus-page-A');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => document.getElementById('sl-plus-page').hidden), 'Escape closes the Plus page');
      // switch to B, in place
      await putStash(p, 'aB', B_STASH);
      await p.evaluate(() => { window.__plusLog = []; window.__atSwitch = null; document.addEventListener('sl-account-switch', () => { window.__atSwitch = SL_PLUS.active(); }, { once: true }); });
      await p.evaluate(() => { window.__sw = SL_PLUS.info(); SL_SWITCH_ACCOUNT('aB'); });
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('sl-acct-cur')) === 'aB' && !window.SL_SWITCHING, null, { timeout: 15000 }).catch(() => {});
      await p.waitForFunction(() => SL_PLUS.info().uid === 'uidB' && SL_PLUS.info().checked, null, { timeout: 10000 }).catch(() => {});
      await p.waitForTimeout(1500);
      ok(await p.evaluate(() => !SL_PLUS.active() && SL_PLUS.info().uid === 'uidB'), 'B: Plus is off');
      const log = await p.evaluate(() => window.__plusLog);
      ok(log.length > 0 && !log.some((x) => x.active && x.uid !== 'uidA') && !log.some((x) => x.active && JSON.parse(x.acct) === 'aB'), 'no moment where B (or anyone but A) had Plus while switching', JSON.stringify(log));
      ok(await p.evaluate(() => !SL_EVENTS.isSubscriber() && !SL_EVENTS.subscription().real), 'B: the events follow (no subscriber extras)');
      ok(!/You have Plus/.test(await p.textContent('#slp-chip')), 'B: the header button no longer says "You have Plus"');
      sw = await switcher(p);
      ok(sw.me.indexOf('Bob Tester') === 0 && !sw.mePlus, 'B (in use) has no Plus badge', JSON.stringify(sw));
      ok(sw.rows.length === 1 && sw.rows[0].id === 'aA' && sw.rows[0].plus, 'A in the switcher now shows the Plus badge', JSON.stringify(sw.rows));
      await shot(p, 'plus-switcher-B');
      await closeSignin(p); await p.waitForTimeout(400);
      await p.evaluate(() => SL_PLUS.open()); await p.waitForTimeout(800);
      t = await p.textContent('#sl-plus-page');
      // H17: B (no Plus) sees Coming soon - no consent boxes and no Subscribe while Plus isn't on sale (was: "doesn't have Plus yet" + 2 consent boxes)
      ok(/Coming soon/i.test(t) && /isn’t on sale yet/.test(t) && (await p.$$('#sl-plus-page [data-consent]')).length === 0 && !(await p.$('#sl-plus-page [data-act="buy"]')) && !(await p.$('#sl-plus-page [data-act="portal"]')), 'Plus page (B): Coming soon, no consent boxes, no Subscribe, no Manage subscription');
      await p.evaluate(() => SL_PLUS.close()); await p.waitForTimeout(400);
      // and back to A
      await p.evaluate(() => SL_SWITCH_ACCOUNT('aA'));
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('sl-acct-cur')) === 'aA' && !window.SL_SWITCHING, null, { timeout: 15000 }).catch(() => {});
      await p.waitForFunction(() => SL_PLUS.active(), null, { timeout: 10000 }).catch(() => {});
      ok(await p.evaluate(() => SL_PLUS.active() && SL_PLUS.info().uid === 'uidA'), 'back on A: Plus is on again');
      ok(p.errs.length === 0, 'no page errors', p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- cursor menu: any snake, a Plus perk; hats by season');
    for (const who of ['B', 'A']) {
      const seed = Object.assign({}, SEED, who === 'B' ? { 'sl-acct-cur': JSON.stringify('aB'), 'sl-google': JSON.stringify(B) } : {});
      const { ctx, p } = await open(b, { seed, q: '?preview=events&christmas', clock: '2026-12-05T10:00:00Z' });
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.cursor && SL_EVENTS.time.trusted(), null, { timeout: 40000 });
      await p.waitForFunction(() => SL_PLUS.info().checked, null, { timeout: 10000 }).catch(() => {});
      await p.waitForTimeout(500);
      const plus = await p.evaluate(() => SL_PLUS.active());
      ok(plus === (who === 'A'), who + ': Plus is ' + (who === 'A' ? 'on' : 'off'));
      await p.evaluate(() => SL_EVENTS.cursor.open()); await p.waitForTimeout(600);
      const tag = await p.textContent('#sl-ev-cur .sl-ev-snakepick h3');
      ok(who === 'A' ? /Plus/.test(tag) && !/perk/.test(tag) : /Plus perk/.test(tag), who + ': My Snake is labelled ' + (who === 'A' ? '"Plus"' : '"Plus perk"'), tag);
      if (who === 'B') ok(!!(await p.$('#sl-ev-cur .sl-ev-snakepick [data-act="sub"]')), 'B: a "See SnakeList Plus" button next to the snakes');
      const search = (q) => p.evaluate((q) => { const i = document.querySelector('#sl-ev-cur .sl-ev-snakeq'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); return [...document.querySelectorAll('#sl-ev-cur .sl-ev-snakelist [data-snake]')].map((x) => x.getAttribute('data-snake')); }, q);
      let r = await search('corn snake');
      ok(r[0] === 'pantherophis-guttatus', 'search "corn snake": the corn snake comes first', r.slice(0, 4).join(','));
      // a species far down the checklist (its card isn't among the ones on screen) - "any species"
      const far = await p.evaluate(() => { const cs = document.querySelectorAll('#grid .card'), c = cs[cs.length - 7]; return { id: c.getAttribute('data-id'), name: c.getAttribute('data-name'), shown: c.offsetParent !== null }; });
      r = await search(far.name);
      ok(r.indexOf(far.id) >= 0, 'any species: "' + far.name + '" (not on screen: ' + !far.shown + ') can be found', r.slice(0, 5).join(','));
      r = await search('naja');
      ok(r.length > 8, 'more than the old 8 results ("naja": ' + r.length + ')');
      await search(far.name);
      await p.click('#sl-ev-cur .sl-ev-snakelist [data-snake="' + far.id + '"]'); await p.waitForTimeout(500);
      const st = await p.evaluate(() => ({ pref: SL_EVENTS.cursor.pref(), active: SL_EVENTS.cursor.active(), cls: document.documentElement.classList.contains('sl-ev-cur') }));
      ok(st.pref.style === 'snake' && st.pref.snake === far.id, who + ': the chosen snake is shown in the preview');
      if (who === 'B') ok(!st.active && !st.cls, 'B (no Plus): the real mouse pointer does NOT change');
      else ok(st.active && st.cls, 'A (Plus): the real mouse pointer becomes that snake');
      await shot(p, 'plus-cursor-' + who);
      if (who === 'A') {
        const hat = () => p.evaluate(() => { const s = SL_EVENTS.cursor._svg(SL_EVENTS.cursor.pref(), '').svg; return /sl-ev-hat-santa/.test(s) ? 'santa' : /sl-ev-hat-party/.test(s) ? 'party' : ''; });
        ok(await hat() === 'santa', 'Christmas: the snake cursor wears a Santa hat');
        await p.evaluate(() => SL_MARK.set('newyear')); ok(await hat() === 'party', 'New Year: a party hat');
        await p.evaluate(() => SL_MARK.set('')); ok(await hat() === '', 'the rest of the year: no hat');
        await p.evaluate(() => SL_MARK.set(null));
        ok(await p.evaluate(() => /sl-ev-hat-santa/.test(SL_EVENTS.cursor._svg(Object.assign(SL_EVENTS.cursor.pref(), { style: 'classic' }), '').svg)) === false, 'only the snake wears a hat (not the other pointers)');
      }
      ok(p.errs.length === 0, who + ': no page errors', p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- after Christmas (5 Jan 2027, no preview): the Plus page still works; Plus members revisit the archive, nothing expired can be claimed');
    for (const who of ['B', 'A']) {
      const seed = Object.assign({}, SEED, who === 'B' ? { 'sl-acct-cur': JSON.stringify('aB'), 'sl-google': JSON.stringify(B), 'sl-plus-known': JSON.stringify({ aA: { plus: true, until: Date.parse('2027-12-04T10:00:00Z'), at: 1 } }) }
        : { 'sl-plus-known': JSON.stringify({ aA: { plus: true, until: Date.parse('2027-12-04T10:00:00Z'), at: 1 } }) });
      const { ctx, p } = await open(b, { seed, q: '', clock: '2027-01-05T12:00:00Z' });
      await p.waitForFunction(() => SL_PLUS.info().checked, null, { timeout: 10000 }).catch(() => {});
      ok(await p.evaluate(() => !!document.getElementById('slp-chip') && !!document.getElementById('slp-card')), who + ': the header button and home card are there outside Christmas');
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent, null, { timeout: 30000 }).catch(() => {});
      await p.evaluate(() => SL_PLUS.open()); await p.waitForTimeout(1200);
      const t = await p.textContent('#sl-plus-page');
      ok(/4[.,]99/.test(t) && /SnakeList Christmas 2026/.test(t), who + ': the Plus page works, with Christmas 2026 in the event archive');
      if (who === 'B') {
        ok(!(await p.$('#sl-plus-page [data-act="revisit"]')), 'B (no Plus): no Revisit button - it is a Plus benefit');
      } else {
        ok(!!(await p.$('#sl-plus-page [data-act="revisit"][data-ev="xmas2026"]')), 'A (Plus): Revisit Christmas 2026');
        await p.click('#sl-plus-page [data-act="revisit"][data-ev="xmas2026"]');
        await p.waitForSelector('#sl-ev-adv', { timeout: 10000 }).catch(() => {});
        ok(/has closed/i.test(await p.evaluate(() => (document.getElementById('sl-ev-adv') || {}).textContent || '')), 'A: the archived Advent Calendar opens, saying it has closed');
        await shot(p, 'plus-archive-A');
        const r = await p.evaluate(() => Promise.all([[3, 'day'], [3, 'skip'], [3, 'sub'], [24, 'sub']].map(([d, v]) => SL_EVENTS.advent.claim(d, v).then(() => 'claimed', (e) => e.reason))));
        ok(r.every((x) => x !== 'claimed'), 'A (Plus): expired Advent doors cannot be claimed (' + r.join(', ') + ')');
      }
      ok(p.errs.length === 0, who + ': no page errors', p.errs.join(' | '));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED, ' + passes + ' passed' : 'ALL PASSED (' + passes + ')');
})();
