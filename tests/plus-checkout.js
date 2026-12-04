// SnakeList Plus checkout (events/subscribe.js) against FAKE Firebase: a fake signed-in account, a fake Firestore
// and fake Cloud Functions (createCheckoutSession / createPortalSession) that behave like firebase/functions.
// Subscribe calls createCheckoutSession, the "function" answers with a Checkout url, the page goes there; back with
// ?plus=success, Plus switches on only when customers/{uid}/subscriptions of THAT account has an active
// subscription (in real life written by the stripeWebhook function). The app never writes under customers/.
// No real Stripe/Firebase is touched.
// Run: python3 build-site.py, then  node tests/plus-checkout.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x == null ? '' : ' ' + x)); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PRICE = 'price_TEST499yearly';

function fake(a) { const uid = a.uid, activeFor = a.activeFor, fn = a.fn || 'ok';
  // runs in the page before its scripts: a fake signed-in account + fake Firestore + fake Cloud Functions
  window.__fake = { writes: [], calls: [], uid: uid, toasts: [] };
  const U = { uid: uid, email: 'tester@example.test', emailVerified: true, getIdToken: () => { window.__fake.tokenRefresh = (window.__fake.tokenRefresh || 0) + 1; return Promise.resolve('t'); } };
  const subsFor = (u) => (activeFor === u && sessionStorage.getItem('paid') === '1') ? [{ data: () => ({ status: 'active', current_period_end: { toMillis: () => Date.now() + 365 * 864e5 } }) }] : [];
  const coll = (p) => ({
    doc: (id) => ({ get: () => Promise.resolve({ exists: p === 'admins' && (a.admins || []).includes(id) }), collection: (n) => coll(p + '/' + id + '/' + n), set: (d) => { window.__fake.writes.push({ path: p + '/' + id, data: d }); return Promise.resolve(); } }),
    add: (data) => { window.__fake.writes.push({ path: p, data: data }); return Promise.resolve({ onSnapshot: () => () => {} }); },
    where: () => ({ onSnapshot: (cb) => { const u = p.split('/')[1]; window.__fake.watched = p; cb({ forEach: (f) => subsFor(u).forEach(f) }); return () => {}; } })
  });
  const db = { collection: coll };
  const F = { load: () => Promise.resolve(db), user: () => U, isCreator: () => false };
  Object.defineProperty(window, 'SL_FB', { configurable: true, get: () => F, set: () => {} });
  // the callable functions: like the real ones, they act for the SIGNED-IN account (the server takes the uid from
  // the ID token, never from the data the page sends)
  const callable = (region) => (name) => (data) => {
    window.__fake.calls.push({ name: name, region: region, authUid: U.uid, data: JSON.parse(JSON.stringify(data)) });
    if (fn === 'missing') return Promise.reject({ code: 'functions/not-found', message: 'NOT_FOUND' });
    if (fn === 'cors') return Promise.reject({ code: 'functions/internal', message: 'internal' });
    if (fn === 'hang') return new Promise(() => {});
    if (fn === 'owner-only') return Promise.reject({ code: 'functions/permission-denied', message: "Payments aren't switched on yet." });
    if (name === 'createCheckoutSession') return new Promise((r) => setTimeout(() => r({ data: { url: 'https://checkout.stripe.com/c/pay/cs_test_fake?for=' + U.uid, id: 'cs_test_fake' } }), 200));
    if (name === 'createPortalSession') return Promise.resolve({ data: { url: 'https://billing.stripe.com/p/session/test_fake?for=' + U.uid } });
    return Promise.reject({ code: 'functions/not-found', message: 'NOT_FOUND' });
  };
  const app = { functions: (region) => ({ httpsCallable: callable(region) }) };
  window.firebase = { SDK_VERSION: '10.12.5', app: () => app, functions: () => app.functions(), auth: () => ({ currentUser: U }), firestore: Object.assign(() => db, { FieldValue: { serverTimestamp: () => 0 } }) };
  // record what the page tells the person
  const t = setInterval(() => { if (window.SL_EVENTS && SL_EVENTS.toast && !SL_EVENTS.toast.__f) { const o = SL_EVENTS.toast; SL_EVENTS.toast = function (m) { window.__fake.toasts.push(String(m)); return o.apply(this, arguments); }; SL_EVENTS.toast.__f = 1; clearInterval(t); } }, 20);
}

async function open(b, uid, activeFor, query, fn, admins) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.host === 'checkout.stripe.com' || u.host === 'billing.stripe.com') return r.fulfill({ status: 200, headers: { 'Content-Type': 'text/html' }, body: '<title>Stripe (fake)</title>' });
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) return r.fulfill({ status: 200, headers: { Date: new Date().toUTCString() }, body: '' });
    if (u.pathname === '/events/config.js') return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/javascript' }, body: fs.readFileSync(path.join(ROOT, 'events/config.js'), 'utf8').replace(/priceId: "[^"]*"/, 'priceId: "' + PRICE + '"') });
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript(() => { ['sl-consent'].forEach((k) => localStorage.setItem(k, 'essential')); ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1')); });
  await p.addInitScript(fake, { uid, admins, activeFor, fn });
  await p.goto(HOST + 'index.html' + (query || '?preview=events'), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 });
  await p.waitForTimeout(2000); // authTick (every 1.5 s) picks up the account
  return { ctx, p, errs };
}
const tick = (p) => p.evaluate(() => { document.querySelectorAll('#sl-plus-page [data-consent]').forEach((c) => { c.checked = true; }); });

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  // 1. price shown, no 0.21, subscribe flow through createCheckoutSession
  let { ctx, p, errs } = await open(b, 'uidA', 'uidA');
  await p.evaluate(() => SL_EVENTS.subscribe.open());
  const txt = await p.evaluate(() => document.getElementById('sl-plus-page').innerText);
  ok(/4[.,]99/.test(txt) && /year/i.test(txt), 'panel shows EUR 4.99 a year', txt.slice(0, 200));
  ok(!/0[.,]21/.test(txt) && !/% off today/.test(txt), 'no 0.21 and no December day discount');
  ok(/SnakeList Plus/i.test(txt), 'named SnakeList Plus');
  ok(/Test mode/i.test(txt), 'says Test mode (sandbox)');
  ok(await p.evaluate(() => !SL_EVENTS.isSubscriber()), 'not Plus before paying');
  await p.click('#sl-plus-page [data-act="buy"]');
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.__fake.calls.length === 0), 'no checkout without both consent boxes');
  // the missed boxes are pointed at on the page (not only a toast): highlighted, focused, a message under the button
  const need = await p.evaluate(() => ({ marked: document.querySelectorAll('#sl-plus-page .slp-check.slp-need').length, focus: document.activeElement && document.activeElement.getAttribute('data-consent'), msg: (document.querySelector('#sl-plus-page .slp-msg:not([hidden])') || {}).textContent || '' }));
  ok(need.marked === 2 && need.focus === 'start' && /tick both boxes/i.test(need.msg), 'Subscribe without the ticks: both boxes highlighted, the first focused, a message under the button', JSON.stringify(need));
  await p.check('#sl-plus-page [data-consent="start"]');
  ok(await p.evaluate(() => document.querySelectorAll('#sl-plus-page .slp-check.slp-need').length === 1), '... ticking one clears its highlight');
  await p.check('#sl-plus-page [data-consent="lose"]');
  ok(await p.evaluate(() => !document.querySelector('#sl-plus-page .slp-need') && document.querySelector('#sl-plus-page .slp-msg').hidden), '... ticking both clears the message');
  // click Subscribe and catch what the page sends to createCheckoutSession (the fake answers after 200 ms)
  const sent = await p.evaluate(() => new Promise((res) => {
    const n = window.__fake.calls.length; document.querySelector('#sl-plus-page [data-act="buy"]').click();
    const t = setInterval(() => { if (window.__fake.calls.length > n) { clearInterval(t); res({ call: window.__fake.calls[n], writes: window.__fake.writes.slice() }); } }, 10);
  }));
  const c = sent.call;
  ok(c.name === 'createCheckoutSession' && c.region === 'europe-west1', 'calls createCheckoutSession in europe-west1', JSON.stringify(c));
  ok(c.authUid === 'uidA' && !/uidB/.test(JSON.stringify(c.data)), 'called as the signed-in account (uidA) - no other account in it');
  ok(c.data.priceId === PRICE && /^http:\/\/snakelist\.test\/index\.html\?plus=success$/.test(c.data.successUrl) && /\?plus=cancel$/.test(c.data.cancelUrl), 'sends the price and success/cancel addresses', JSON.stringify(c.data));
  ok(c.data.consents && c.data.consents.start === true && c.data.consents.lose === true, 'sends both EU consents');
  ok(/^req_[0-9a-f]{24}$/.test(c.data.requestId), 'sends a fresh request id (idempotency key)', c.data.requestId);
  ok(sent.writes.filter((w) => /^customers\//.test(w.path)).length === 0, 'the page writes nothing under customers/ (no checkout_sessions any more)');
  await p.waitForURL(/checkout\.stripe\.com/, { timeout: 10000 }).catch(() => {});
  ok(/^https:\/\/checkout\.stripe\.com\/c\/pay\/cs_test_fake\?for=uidA$/.test(p.url()), 'goes to the Checkout url the function returns (made for THIS account)', p.url());
  ok(errs.length === 0, 'no page errors (subscribe)', errs.join(' | '));
  // 2. back from Stripe after a successful sandbox payment: the stripeWebhook function has written the subscription
  await p.goto(HOST + 'index.html?preview=events', { waitUntil: 'load' });
  await p.evaluate(() => sessionStorage.setItem('paid', '1'));
  await p.goto(HOST + 'index.html?preview=events&plus=success', { waitUntil: 'load' });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 });
  await p.waitForFunction(() => SL_EVENTS.isSubscriber(), null, { timeout: 15000 }).catch(() => {});
  ok(await p.evaluate(() => SL_EVENTS.isSubscriber() && SL_EVENTS.subscription().real && !SL_EVENTS.subscription().test), 'after payment: Plus is on, from the real (server-written) subscription');
  ok(await p.evaluate(() => window.__fake.watched === 'customers/uidA/subscriptions'), 'reads the subscription of the signed-in account only');
  await p.waitForFunction(() => (window.__fake.tokenRefresh || 0) >= 1, null, { timeout: 8000 }).catch(() => {});
  ok(await p.evaluate(() => (window.__fake.tokenRefresh || 0) >= 1), 'refreshes the account token (stripeRole) after paying');
  ok(!/plus=success/.test(p.url()), 'success marker removed from the address');
  // 3. Manage subscription -> createPortalSession -> Stripe's customer portal
  await p.evaluate(() => SL_EVENTS.subscribe.open());
  ok(await p.evaluate(() => !!document.querySelector('#sl-plus-page [data-act="portal"]')), 'subscriber sees Manage subscription');
  await Promise.all([p.waitForURL(/billing\.stripe\.com/, { timeout: 10000 }).catch(() => {}), p.click('#sl-plus-page [data-act="portal"]')]);
  ok(/^https:\/\/billing\.stripe\.com\/p\/session\/test_fake\?for=uidA$/.test(p.url()), 'Manage subscription opens the portal for THIS account', p.url());
  await ctx.close();
  // 4. another account on the same device: the payment above does NOT unlock it
  ({ ctx, p, errs } = await open(b, 'uidB', 'uidA'));
  await p.evaluate(() => sessionStorage.setItem('paid', '1'));
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !SL_EVENTS.isSubscriber()), 'a different account is NOT unlocked by uidA\'s payment');
  ok(await p.evaluate(() => window.__fake.watched === 'customers/uidB/subscriptions'), '... it only reads its own customers/uidB/subscriptions');
  await ctx.close();
  // 5. functions not deployed yet: a friendly "not switched on yet", nothing charged, page stays
  for (const mode of ['missing', 'cors', 'owner-only']) {
    ({ ctx, p, errs } = await open(b, 'uidD', null, null, mode));
    await p.evaluate(() => SL_EVENTS.subscribe.open()); await tick(p);
    await p.click('#sl-plus-page [data-act="buy"]');
    await p.waitForFunction(() => window.__fake.toasts.length > 0, null, { timeout: 5000 }).catch(() => {});
    const t = await p.evaluate(() => window.__fake.toasts.join(' | '));
    ok(/switched on yet/i.test(t) && /nothing was charged/i.test(t) && /snakelist\.test/.test(p.url()), 'functions ' + mode + ': says payments aren\'t switched on yet, stays on SnakeList', t);
    ok(await p.evaluate(() => !document.querySelector('#sl-plus-page [data-act="buy"]').hasAttribute('aria-disabled')), '... and the button works again afterwards');
    ok(errs.length === 0, '... no page errors', errs.join(' | '));
    await ctx.close();
  }
  // 6. config switch: backend not "functions" -> nothing is called, an honest "not on sale yet" status (Eduardo asked
  //    to replace the old dead "coming soon" button), no Subscribe button and no consent boxes to tick for nothing
  const soon = (p) => p.evaluate(() => ({ t: document.getElementById('sl-plus-page').innerText, buy: !!document.querySelector('#sl-plus-page [data-act="buy"]'), boxes: document.querySelectorAll('#sl-plus-page [data-consent]').length, calls: window.__fake.calls.length }));
  ({ ctx, p, errs } = await open(b, 'uidE', null));
  await p.evaluate(() => { SL_EVENTS.cfg.subscription.stripe.backend = 'off'; SL_EVENTS.subscribe.open(); });
  let s6 = await soon(p);
  ok(/isn.t on sale yet/i.test(s6.t) && /stays free/i.test(s6.t) && !/coming soon/i.test(s6.t) && !s6.buy && !s6.boxes && s6.calls === 0, 'backend switched off: "not on sale yet" status, no dead button, no function called', s6.t.slice(-300));
  await ctx.close();
  // 7. without a price id: checkout stays off
  ({ ctx, p, errs } = await open(b, 'uidC', null));
  await p.evaluate(() => { SL_EVENTS.cfg.subscription.stripe.priceId = ''; SL_EVENTS.subscribe.open(); });
  s6 = await soon(p);
  ok(/isn.t on sale yet/i.test(s6.t) && !s6.buy, 'no price id: says it isn\'t on sale yet, nothing can be bought');
  await ctx.close();
  // public site (Christmas live), sandbox mode: a TEST account that is in admins/{uid} may open checkout; another account may not
  ({ ctx, p, errs } = await open(b, 'uidT', null, '', 'ok', ['uidT']));
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { SL_EVENTS.pub = true; SL_EVENTS.subscribe.open(); }); await p.waitForTimeout(800);
  ok(await p.evaluate(() => /Subscribe for/.test(document.getElementById('sl-plus-page').innerText) && /4242 4242 4242 4242/.test(document.getElementById('sl-plus-page').innerText)), 'public site, sandbox: an admin test account sees "Subscribe for ..." and the test card');
  await ctx.close();
  ({ ctx, p, errs } = await open(b, 'uidX', null, '', 'ok', ['uidT']));
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { SL_EVENTS.pub = true; SL_EVENTS.subscribe.open(); }); await p.waitForTimeout(800);
  s6 = await soon(p);
  ok(/isn.t on sale yet/i.test(s6.t) && /Being tested/.test(s6.t) && /When real payments are switched on/.test(s6.t) && !s6.buy, 'public site, sandbox: an account that is not an admin sees an honest "being tested" status', s6.t.slice(-300));
  await ctx.close();
  // 8. checkout never stays stuck on "Opening secure checkout…": the function doesn't answer -> back to normal after 45 s
  ({ ctx, p, errs } = await open(b, 'uidH', null, null, 'hang'));
  await p.evaluate(() => SL_EVENTS.subscribe.open()); await tick(p);
  await p.click('#sl-plus-page [data-act="buy"]'); await p.waitForTimeout(300);
  ok(/Opening secure checkout/.test(await p.textContent('#sl-plus-page [data-act="buy"]')), 'stuck function: the button says "Opening secure checkout…"');
  await p.waitForFunction(() => !/Opening/.test(document.querySelector('#sl-plus-page [data-act="buy"]').textContent), null, { timeout: 60000 }).catch(() => {});
  const h8b = await p.evaluate(() => { const b = document.querySelector('#sl-plus-page [data-act="buy"]'); return { txt: b.textContent, dis: b.hasAttribute('aria-disabled'), msg: document.querySelector('#sl-plus-page .slp-msg').textContent }; });
  ok(/Subscribe for/.test(h8b.txt) && !h8b.dis && /took too long/i.test(h8b.msg) && /nothing was charged/i.test(h8b.msg), '... after 45 s it recovers: Subscribe works again and the page says what happened', JSON.stringify(h8b));
  ok(errs.length === 0, '... no page errors', errs.join(' | '));
  await ctx.close();
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
