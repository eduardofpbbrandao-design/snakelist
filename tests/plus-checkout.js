// SnakeList Plus checkout (events/subscribe.js) against a FAKE Firestore that behaves like the
// "Run Payments with Stripe" extension: Subscribe writes customers/{uid}/checkout_sessions, the "extension" answers
// with a Checkout url, the page goes there; back with ?plus=success, Plus switches on only when
// customers/{uid}/subscriptions of THAT account has an active subscription. No real Stripe/Firebase is touched.
// Run: python3 build-site.py, then  node tests/plus-checkout.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x == null ? '' : ' ' + x)); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PRICE = 'price_TEST499yearly';

function fake(a) { const uid = a.uid, activeFor = a.activeFor;
  // runs in the page before its scripts: a fake signed-in account + fake Firestore
  window.__fake = { writes: [], uid: uid };
  const U = { uid: uid, email: 'tester@example.test', emailVerified: true, getIdToken: () => { window.__fake.tokenRefresh = (window.__fake.tokenRefresh || 0) + 1; return Promise.resolve('t'); } };
  const subsFor = (u) => (activeFor === u && sessionStorage.getItem('paid') === '1') ? [{ data: () => ({ status: 'active', current_period_end: { toMillis: () => Date.now() + 365 * 864e5 } }) }] : [];
  const coll = (p) => ({
    doc: (id) => ({ collection: (n) => coll(p + '/' + id + '/' + n) }),
    add: (data) => { window.__fake.writes.push({ path: p, data: data });
      return Promise.resolve({ onSnapshot: (cb) => { setTimeout(() => cb({ data: () => data }), 50);
        setTimeout(() => cb({ data: () => Object.assign({ url: location.origin + '/stripe-checkout?s=' + encodeURIComponent(p) }, data) }), 400); return () => {}; } }); },
    where: () => ({ onSnapshot: (cb) => { const u = p.split('/')[1]; window.__fake.watched = p; cb({ forEach: (f) => subsFor(u).forEach(f) }); return () => {}; } })
  });
  const db = { collection: coll };
  const F = { load: () => Promise.resolve(db), user: () => U, isCreator: () => false };
  Object.defineProperty(window, 'SL_FB', { configurable: true, get: () => F, set: () => {} });
  window.firebase = { auth: () => ({ currentUser: U }), firestore: Object.assign(() => db, { FieldValue: { serverTimestamp: () => 0 } }) };
}

async function open(b, uid, activeFor, query) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) return r.fulfill({ status: 200, headers: { Date: new Date().toUTCString() }, body: '' });
    if (u.pathname === '/stripe-checkout') return r.fulfill({ status: 200, headers: { 'Content-Type': 'text/html' }, body: '<title>Stripe Checkout (fake)</title>' });
    if (u.pathname === '/events/config.js') return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/javascript' }, body: fs.readFileSync(path.join(ROOT, 'events/config.js'), 'utf8').replace(/priceId: "[^"]*"/, 'priceId: "' + PRICE + '"') });
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript(() => { ['sl-consent'].forEach((k) => localStorage.setItem(k, 'essential')); ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1')); });
  await p.addInitScript(fake, { uid, activeFor });
  await p.goto(HOST + 'index.html' + (query || '?preview=events'), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 });
  await p.waitForTimeout(2000); // authTick (every 1.5 s) picks up the account
  return { ctx, p, errs };
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  // 1. price shown, no 0.21, subscribe flow
  let { ctx, p, errs } = await open(b, 'uidA', 'uidA');
  await p.evaluate(() => SL_EVENTS.subscribe.open());
  const txt = await p.evaluate(() => document.getElementById('sl-ev-sub').innerText);
  ok(/4[.,]99/.test(txt) && /year/i.test(txt), 'panel shows EUR 4.99 a year', txt.slice(0, 200));
  ok(!/0[.,]21/.test(txt) && !/% off today/.test(txt), 'no 0.21 and no December day discount');
  ok(/SnakeList Plus/i.test(txt), 'named SnakeList Plus');
  ok(await p.evaluate(() => !SL_EVENTS.isSubscriber()), 'not Plus before paying');
  await p.click('#sl-ev-sub [data-act="buy"]');
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.__fake.writes.length === 0), 'no checkout without both consent boxes');
  await p.check('#sl-ev-sub [data-consent="start"]'); await p.check('#sl-ev-sub [data-consent="lose"]');
  await Promise.all([p.waitForURL(/stripe-checkout/, { timeout: 10000 }).catch(() => {}), p.click('#sl-ev-sub [data-act="buy"]')]);
  const w = await p.evaluate(() => (window.__fake || {}).writes).catch(() => null);
  ok(/stripe-checkout/.test(p.url()), 'goes to the Checkout url the extension returns', p.url());
  ok(/customers%2FuidA%2Fcheckout_sessions/.test(p.url()), 'checkout session written under THIS account (customers/uidA/checkout_sessions)', p.url());
  ok(errs.length === 0, 'no page errors (subscribe)', errs.join(' | '));
  // 2. back from Stripe after a successful sandbox payment: the extension has written the subscription
  await p.evaluate(() => sessionStorage.setItem('paid', '1'));
  await p.goto(HOST + 'index.html?preview=events&plus=success', { waitUntil: 'load' });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 });
  await p.waitForFunction(() => SL_EVENTS.isSubscriber(), null, { timeout: 15000 }).catch(() => {});
  ok(await p.evaluate(() => SL_EVENTS.isSubscriber() && SL_EVENTS.subscription().real && !SL_EVENTS.subscription().test), 'after payment: Plus is on, from the real (server-written) subscription');
  ok(await p.evaluate(() => window.__fake.watched === 'customers/uidA/subscriptions'), 'reads the subscription of the signed-in account only');
  await p.waitForFunction(() => (window.__fake.tokenRefresh || 0) >= 1, null, { timeout: 8000 }).catch(() => {});
  ok(await p.evaluate(() => (window.__fake.tokenRefresh || 0) >= 1), 'refreshes the account token (stripeRole) after paying');
  ok(!/plus=success/.test(p.url()), 'success marker removed from the address');
  await ctx.close();
  // 3. another account on the same device: the payment above does NOT unlock it
  ({ ctx, p, errs } = await open(b, 'uidB', 'uidA'));
  await p.evaluate(() => sessionStorage.setItem('paid', '1'));
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !SL_EVENTS.isSubscriber()), 'a different account is NOT unlocked by uidA\'s payment');
  await ctx.close();
  // 4. without a price id: checkout stays off
  ({ ctx, p, errs } = await open(b, 'uidC', null));
  await p.evaluate(() => { SL_EVENTS.cfg.subscription.stripe.priceId = ''; SL_EVENTS.subscribe.open(); });
  ok(await p.evaluate(() => /coming soon/i.test(document.getElementById('sl-ev-sub').innerText)), 'no price id: says coming soon, nothing can be bought');
  await ctx.close();
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
