// SnakeList Plus checkout (events/subscribe.js) against FAKE Firebase: a fake signed-in account, a fake Firestore
// and fake Cloud Functions (createCheckoutSession / createPortalSession) that behave like firebase/functions.
// Subscribe calls createCheckoutSession, the "function" answers with a Checkout url, the page goes there; back with
// ?plus=success, Plus switches on only when customers/{uid}/subscriptions of THAT account has an active
// subscription (in real life written by the stripeWebhook function). The app never writes under customers/.
// No real Stripe/Firebase is touched.
// H17 (5 Dec 2026): while events/config.js stripe.mode is "test", Plus is COMING SOON for everyone. The sandbox checkout
// is only for the owner's TESTER MODE: ?plus-test=1 AND an account in admins/{uid}. So the purchase scenarios below
// (1-5, 8) open the page as a tester (open() default: '?preview=events&plus-test=1', admins [uid]); section 0 checks that
// nothing a normal visitor can reach starts checkout, and the membership states.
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
  const T = (ms) => ({ toMillis: () => ms });
  // a.subs: subscription docs for the account (any status; times relative to now) - the app filters by status itself
  const subsFor = (u) => a.subs ? a.subs.map((x) => ({ data: () => Object.assign({}, x, { current_period_end: x.current_period_end && T(Date.now() + x.current_period_end), ended_at: x.ended_at && T(Date.now() + x.ended_at) }) }))
    : (activeFor === u && sessionStorage.getItem('paid') === '1') ? [{ data: () => ({ status: 'active', current_period_end: T(Date.now() + 365 * 864e5) }) }] : [];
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

async function open(b, uid, activeFor, query, fn, admins, subs) {
  if (query == null) query = '?preview=events&plus-test=1';   // tester mode (H17)
  if (admins === undefined) admins = [uid];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.host === 'checkout.stripe.com' || u.host === 'billing.stripe.com') return r.fulfill({ status: 200, headers: { 'Content-Type': 'text/html' }, body: '<title>Stripe (fake)</title>' });
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) return r.fulfill({ status: 200, headers: { Date: new Date().toUTCString() }, body: '' });
    if (u.pathname === '/events/config.js') return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/javascript' }, body: fs.readFileSync(path.join(ROOT, 'events/config.js'), 'utf8').replace(/test: "price_[^"]*"/, 'test: "' + PRICE + '"') });
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript(() => { ['sl-consent'].forEach((k) => localStorage.setItem(k, 'essential')); ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1')); });
  await p.addInitScript(fake, { uid, admins, activeFor, fn, subs });
  await p.goto(HOST + 'index.html' + query, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 });
  await p.waitForTimeout(2000); // authTick (every 1.5 s) picks up the account
  return { ctx, p, errs };
}
const tick = (p) => p.evaluate(() => { document.querySelectorAll('#sl-plus-page [data-consent]').forEach((c) => { c.checked = true; }); });

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  // 0. H17 COMING SOON: no element a normal visitor can reach starts checkout - public site and the events preview,
  //    a normal account, the admin account without the tester switch, signed out. Every button and question on the Plus
  //    page is clicked (plus a forged Subscribe button), and the page is reached from each entry point.
  let ctx, p, errs;
  const soon0 = (p) => p.evaluate(() => ({ t: document.getElementById('sl-plus-page').innerText, buy: !!document.querySelector('#sl-plus-page [data-act="buy"]'), boxes: document.querySelectorAll('#sl-plus-page [data-consent]').length }));
  for (const [who, uid, q, admins] of [['public, normal account', 'uidP', '', []], ['public, admin without tester switch', 'uidT', '', ['uidT']], ['events preview, normal account', 'uidQ', '?preview=events', []], ['public, signed out', null, '', []]]) {
    ({ ctx, p, errs } = await open(b, uid, null, q, 'ok', admins));
    const ent = {};
    for (const [k, sel] of [['header', '#slp-chip'], ['homeCard', '#slp-card [data-slp="open"]']]) {
      await p.evaluate(() => SL_PLUS.close()); await p.waitForTimeout(150);
      await p.evaluate((sel) => { const e = document.querySelector(sel); if (e) e.click(); }, sel); await p.waitForTimeout(400);
      ent[k] = await p.evaluate(() => !document.getElementById('sl-plus-page').hidden);
    }
    await p.evaluate(() => SL_PLUS.close()); await p.waitForTimeout(150);
    await p.evaluate(() => document.querySelector('.auth-btn[data-auth="open"]').click()); await p.waitForTimeout(600);
    ent.accountMenu = await p.evaluate(() => { const a = document.getElementById('slp-acct'); return !!a && a.offsetParent !== null && /SnakeList Plus/.test(a.textContent) && /Coming soon/.test(a.textContent); });
    await p.evaluate(() => { const a = document.getElementById('slp-acct'); if (a) a.click(); }); await p.waitForFunction(() => !document.getElementById('sl-plus-page').hidden, null, { timeout: 5000 }).catch(() => {});
    ent.accountMenuOpens = await p.evaluate(() => !document.getElementById('sl-plus-page').hidden);
    await p.evaluate(() => SL_PLUS.close()); await p.waitForTimeout(150);
    ent.settings = await p.evaluate(() => { const s = document.getElementById('slp-set'); return !!s && /Coming soon/.test(s.textContent) && /billed yearly/.test(s.textContent) && !!s.closest('#ssp-account'); });
    ok(Object.values(ent).every(Boolean), who + ': Plus is reachable from the header, the home card, the account menu and Settings > Account', JSON.stringify(ent));
    await p.evaluate(() => SL_PLUS.open()); await p.waitForTimeout(600);
    const pg = await soon0(p);
    ok(/Coming soon/i.test(pg.t) && /4[.,]99/.test(pg.t) && /billed yearly/.test(pg.t) && /being prepared/.test(pg.t), who + ': Coming soon, EUR 4.99 / year billed yearly, "being prepared"', pg.t.slice(0, 300));
    ok(!pg.buy && !pg.boxes && !/Subscribe/.test(pg.t) && !/4242/.test(pg.t) && !/test mode/i.test(pg.t), who + ': no Subscribe button, no consent boxes, no test card, no TEST wording');
    ok(/Available now/.test(pg.t) && /Planned/.test(pg.t) && /Expanded quiz features/.test(pg.t) && /Additional personal statistics/.test(pg.t) && /Ad-free browsing/.test(pg.t), who + ': benefits split into Available now and Planned');
    await p.evaluate(async () => {
      const all = [...document.querySelectorAll('#sl-plus-page button, #sl-plus-page summary, #sl-plus-page a')].filter((e) => e.getAttribute('data-act') !== 'close' && e.getAttribute('data-act') !== 'signin');
      for (const e of all) { e.click(); await new Promise((r) => setTimeout(r, 30)); }
      const f = document.createElement('button'); f.setAttribute('data-act', 'buy'); document.querySelector('#sl-plus-page .slp-in').appendChild(f); f.click();
    });
    await p.waitForTimeout(800);
    const calls = await p.evaluate(() => window.__fake.calls.filter((c) => c.name === 'createCheckoutSession').length);
    ok(calls === 0 && /snakelist\.test/.test(p.url()), who + ': nothing on the page (not even a forged Subscribe button) calls createCheckoutSession or leaves SnakeList', calls + ' ' + p.url());
    ok(errs.length === 0, who + ': no page errors', errs.join(' | '));
    await ctx.close();
  }
  // membership states (H17): active, cancelled-until-date, payment problem, expired - read from the account's subscriptions
  const D = 864e5;
  for (const [st, subs, want, portal] of [
    ['active', [{ status: 'active', current_period_end: 200 * D }], /You have Plus[\s\S]*Renews on/, true],
    ['cancelling', [{ status: 'active', cancel_at_period_end: true, current_period_end: 20 * D }], /Your Plus is cancelled[\s\S]*Plus ends on/, true],
    ['pastdue', [{ status: 'past_due', current_period_end: -2 * D }], /Payment problem/, true],
    ['expired', [{ status: 'canceled', ended_at: -10 * D, current_period_end: -10 * D }], /Your Plus has ended[\s\S]*Ended on/, false]]) {
    ({ ctx, p, errs } = await open(b, 'uidS', null, '', 'ok', [], subs));
    await p.waitForFunction((st) => SL_PLUS.info().state === st, st, { timeout: 8000 }).catch(() => {});
    const i = await p.evaluate(() => SL_PLUS.info());
    await p.evaluate(() => SL_PLUS.open()); await p.waitForTimeout(600);
    const t = await p.textContent('#sl-plus-page');
    ok(i.state === st && want.test(t) && !!(await p.$('#sl-plus-page [data-act="portal"]')) === portal && !(await p.$('#sl-plus-page [data-act="buy"]')), 'membership state "' + st + '": shown on the Plus page' + (portal ? ' with Manage subscription' : '') + ', still no Subscribe', i.state + ' ' + t.slice(0, 200));
    ok(i.active === (st === 'active' || st === 'cancelling'), '... Plus extras ' + (i.active ? 'on' : 'off'));
    ok(errs.length === 0, '... no page errors', errs.join(' | '));
    await ctx.close();
  }
  // 1. price shown, no 0.21, subscribe flow through createCheckoutSession
  ({ ctx, p, errs } = await open(b, 'uidA', 'uidA'));
  await p.evaluate(() => SL_EVENTS.subscribe.open());
  const txt = await p.evaluate(() => document.getElementById('sl-plus-page').innerText);
  ok(/4[.,]99/.test(txt) && /year/i.test(txt), 'panel shows EUR 4.99 a year', txt.slice(0, 200));
  ok(!/0[.,]21/.test(txt) && !/% off today/.test(txt), 'no 0.21 and no December day discount');
  ok(/SnakeList Plus/i.test(txt), 'named SnakeList Plus');
  ok(/TEST MODE/.test(txt) && /tester only/i.test(txt) && /TEST: Subscribe/.test(txt), 'tester mode: says TEST MODE (tester only, sandbox) on the box and the button');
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
  await p.goto(HOST + 'index.html?preview=events', { waitUntil: 'load', timeout: 120000 });
  await p.evaluate(() => sessionStorage.setItem('paid', '1'));
  await p.goto(HOST + 'index.html?preview=events&plus=success', { waitUntil: 'load', timeout: 120000 });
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
  await p.reload({ waitUntil: 'load', timeout: 120000 }); await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }); await p.waitForTimeout(2500);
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
  ok(/Coming soon/i.test(s6.t) && /isn.t on sale yet/i.test(s6.t) && /stays free/i.test(s6.t) && !s6.buy && !s6.boxes && s6.calls === 0, 'backend switched off (even for a tester): Coming soon, no Subscribe button, no function called', s6.t.slice(-300));
  await ctx.close();
  // 7. without a price id: checkout stays off
  ({ ctx, p, errs } = await open(b, 'uidC', null));
  await p.evaluate(() => { SL_EVENTS.cfg.subscription.stripe.priceIds = {}; SL_EVENTS.cfg.subscription.stripe.priceId = ''; SL_EVENTS.subscribe.open(); });
  s6 = await soon(p);
  ok(/Coming soon/i.test(s6.t) && /isn.t on sale yet/i.test(s6.t) && !s6.buy, 'no price id: Coming soon, nothing can be bought');
  await ctx.close();
  // public site (Christmas live), sandbox mode: the admin test account WITH ?plus-test=1 gets the labelled sandbox checkout;
  // the same admin WITHOUT the flag, and a non-admin WITH the flag, get Coming soon (section 0 covers normal visitors)
  ({ ctx, p, errs } = await open(b, 'uidT', null, '?plus-test=1', 'ok', ['uidT']));
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { SL_EVENTS.pub = true; SL_EVENTS.subscribe.open(); }); await p.waitForTimeout(800);
  ok(await p.evaluate(() => /TEST: Subscribe for/.test(document.getElementById('sl-plus-page').innerText) && /4242 4242 4242 4242/.test(document.getElementById('sl-plus-page').innerText) && /TEST MODE/.test(document.getElementById('sl-plus-page').innerText)), 'public site, sandbox: the admin test account in tester mode sees "TEST: Subscribe for ...", TEST MODE and the test card');
  ok(await p.evaluate(() => !/plus-test/.test(location.href)), '... the ?plus-test=1 switch is taken out of the address (remembered in this browser)');
  await ctx.close();
  ({ ctx, p, errs } = await open(b, 'uidT', null, '', 'ok', ['uidT']));
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { SL_EVENTS.pub = true; SL_EVENTS.subscribe.open(); }); await p.waitForTimeout(800);
  s6 = await soon(p);
  ok(/Coming soon/.test(s6.t) && !s6.buy && !s6.boxes, 'public site: the admin account WITHOUT the tester switch sees Coming soon like everyone', s6.t.slice(-300));
  await ctx.close();
  ({ ctx, p, errs } = await open(b, 'uidX', null, '?plus-test=1', 'ok', ['uidT']));
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { SL_EVENTS.pub = true; SL_EVENTS.subscribe.open(); }); await p.waitForTimeout(800);
  s6 = await soon(p);
  ok(/Coming soon/i.test(s6.t) && /isn.t on the testers list/.test(s6.t) && !s6.buy && !s6.boxes, 'public site: a non-admin account with the tester switch still sees Coming soon (and a note that it is not a tester)', s6.t.slice(-300));
  await ctx.close();
  // D19-PLUSLIVE: going on sale needs the explicit launch setting "public" AND mode "live" - neither alone opens sales
  for (const [mode, launch] of [['live', 'closed'], ['live', 'testers'], ['test', 'public']]) {
    ({ ctx, p, errs } = await open(b, 'uidL', null, '', 'ok', []));
    await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }).catch(() => {});
    await p.evaluate(([m, l]) => { SL_EVENTS.cfg.subscription.stripe.mode = m; SL_EVENTS.cfg.subscription.stripe.launch = l; SL_EVENTS.pub = true; SL_EVENTS.subscribe.open(); }, [mode, launch]); await p.waitForTimeout(800);
    s6 = await soon(p);
    ok(/Coming soon/i.test(s6.t) && !s6.buy && !s6.boxes && s6.calls === 0, 'mode "' + mode + '" + launch "' + launch + '": still Coming soon for a normal account, nothing can be bought', s6.t.slice(-200));
    await ctx.close();
  }
  ({ ctx, p, errs } = await open(b, 'uidL', null, '', 'ok', []));
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { const st = SL_EVENTS.cfg.subscription.stripe; st.mode = 'live'; st.launch = 'public'; SL_EVENTS.pub = true; SL_EVENTS.subscribe.open(); }); await p.waitForTimeout(800);
  s6 = await soon(p);
  ok(!/Coming soon/i.test(s6.t) && s6.buy && s6.boxes === 2 && !/TEST/.test(s6.t) && !/4242/.test(s6.t), 'mode "live" + launch "public": no Coming soon, a normal account sees Subscribe and the two consent boxes, no TEST wording', s6.t.slice(-200));
  await p.check('#sl-plus-page [data-consent="start"]'); await p.check('#sl-plus-page [data-consent="lose"]');
  const lc = await p.evaluate(() => new Promise((res) => {
    const n = window.__fake.calls.length; document.querySelector('#sl-plus-page [data-act="buy"]').click();
    const t = setInterval(() => { if (window.__fake.calls.length > n) { clearInterval(t); res(window.__fake.calls[n]); } }, 10);
    setTimeout(() => res(null), 8000);
  }));
  ok(lc && lc.data && lc.data.priceId === 'price_1Uf5QmRp3maaJph4gsOnrtnQ', 'live + public: Subscribe sends the LIVE price id price_1Uf5QmRp3maaJph4gsOnrtnQ', JSON.stringify(lc && lc.data));
  await ctx.close();
  // the owner's one real purchase: live mode, launch "testers", tester switch on -> REAL PAYMENT wording, no sandbox card
  ({ ctx, p, errs } = await open(b, 'uidT', null, '?plus-test=1', 'ok', ['uidT']));
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.subscribe, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { const st = SL_EVENTS.cfg.subscription.stripe; st.mode = 'live'; st.launch = 'testers'; SL_EVENTS.pub = true; SL_EVENTS.subscribe.open(); }); await p.waitForTimeout(800);
  const tt = await p.evaluate(() => document.getElementById('sl-plus-page').innerText);
  ok(/REAL PAYMENT: Subscribe for/.test(tt) && /REAL PAYMENT/.test(tt) && !/4242/.test(tt) && /Check Stripe setup/.test(tt), 'live testers: the admin sees the REAL PAYMENT checkout (no test card) and the Stripe setup check button', tt.slice(-300));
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
