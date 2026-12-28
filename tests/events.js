// Events preview (events/*): countdown, early access, Advent Calendar claims/streaks/skips, trusted time vs. device
// clock, subscriber-skip cap (TEST switch), grand prize, seasonal achievements, cursor customization, reduced
// motion, phone + desktop layout, cursor-effect performance - and, without the preview switch, the PUBLIC countdown
// only (just its own files, straight away; no subscription / early access / Advent; no minimise; zero; December).
// Run: python3 build-site.py, then  node tests/events.js [screenshot-dir]
// No web server needed: the repo's files are served to the browser straight from disk (page.route), and the
// "server" Date header the app trusts is answered from the fake clock (page.clock) plus a chosen skew.
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const T = (s) => new Date(s).getTime();
const DAY = 864e5;

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 900 } }, o.ctx || {}));
  const p = await ctx.newPage();
  const errs = [], evFetches = [], xmFetches = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.dismiss());
  p.skew = o.skew || 0;            // the "server" clock = the page's (device) clock + skew
  p.noServer = !!o.noServer;
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) {
      if (p.noServer) return r.abort();
      let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); }
      return r.fulfill({ status: 200, headers: { Date: new Date(t + p.skew).toUTCString(), 'Cache-Control': 'no-store' }, body: '' });
    }
    if (u.pathname.startsWith('/events/')) evFetches.push(u.pathname);
    // o.xmasPublicFalse: config.js as if the Christmas event were switched off for the public (xmasPublic: false)
    if (o.xmasPublicFalse && u.pathname === '/events/config.js') return r.fulfill({ status: 200, headers: { 'Content-Type': 'application/javascript' }, body: fs.readFileSync(path.join(ROOT, 'events', 'config.js'), 'utf8').replace(/xmasPublic: "auto"/, 'xmasPublic: false') });
    if (u.pathname.startsWith('/christmas/')) xmFetches.push(u.pathname);
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((seed) => {
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-tour-seen', '1'); localStorage.setItem('sl-news-off', '1'); localStorage.setItem('sl-level-seen', '1');
    if (seed && !sessionStorage.getItem('seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); sessionStorage.setItem('seeded', '1'); }
  }, o.seed || null);
  if (o.returning) await p.addInitScript(() => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1'));
    // (a returning visitor has seen the Christmas welcome pop-up - tests/launch-dec1.js does the same; it would sit over the clicks here)
    localStorage.setItem('sl-xmas-welcome-seen:xmas2026', '1'), localStorage.setItem('sl-ann:xmas-extended-2027', '1'); localStorage.setItem('sl-season:seen:xmas2027', '1'); localStorage.setItem('sl-season:seen:newyear2027', '1'); });
  if (o.initScript) await p.addInitScript(o.initScript);
  if (o.time) await p.clock.install({ time: o.time });
  await p.goto(HOST + 'index.html' + (o.query == null ? '?preview=events' : o.query), { waitUntil: 'load', timeout: 120000 });
  if (o.query == null || /events(?!-off)/.test(o.query)) {
    await p.waitForFunction(() => window.SL_EVENTS && window.SL_EVENTS.cursor, null, { timeout: 30000 });
    if (!o.noServer) await p.waitForFunction(() => SL_EVENTS.time.trusted(), null, { timeout: 30000 });
    else await p.waitForFunction(() => SL_EVENTS.time.failed(), null, { timeout: 30000 });
  }
  return { ctx, p, errs, evFetches, xmFetches };
}
// move the device clock to `t` and let the app ask the server again (as it does on its own every 10 minutes)
async function setTime(p, t) { await p.clock.setSystemTime(t); await p.evaluate(() => SL_EVENTS.time.sync()); await p.evaluate(() => SL_EVENTS.advent.load()); }
const claim = (p, d, via) => p.evaluate(([d, via]) => SL_EVENTS.advent.claim(d, via).then((r) => ({ ok: true, earnedSkip: r.earnedSkip }), (e) => ({ ok: false, reason: e.reason })), [d, via]);
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const b = await chromium.launch();

  // ---------------------------------------------------------------- the PUBLIC countdown (every visitor, no preview switch)
  // Only config.js, core.js, art.js, countdown.js, events.css and the fonts may be fetched, never during the opening,
  // and nothing about subscriptions, early access, Advent, achievements or cursor is shown.
  const PUB_OK = /^\/events\/(config\.js|core\.js|art\.js|countdown\.js|events\.css|festival-dates\.js|festival-logos\.js|fonts\/outfit-latin-(500|800)\.woff2)$/;  // (v6.81: + the two small festival-logo files, loaded on every page)
  const watchAdds = () => {   // every events/ file the page asks for, and whether the opening had finished by then
    window.__evAdds = [];
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
      const u = n.src || n.href || '';
      if (/\/events\//.test(u)) window.__evAdds.push({ u, introDone: !!window.__introDone, onPhoto: !!(document.getElementById('sl-hero') && !document.getElementById('sl-hero').hidden && !window.__heroEntered) });
    }))).observe(document, { childList: true, subtree: true });
  };
  async function pubOpen(o) {
    const r = await open(b, Object.assign({ query: '', initScript: watchAdds }, o));
    await r.p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
    // a first visit: SnakeList's opening photo - scroll on past it like a visitor
    await r.p.evaluate(() => { const h = document.getElementById('sl-hero'); if (h && !h.hidden) window.scrollBy(0, 400); });
    return r;
  }
  const pubText = (p) => p.evaluate(() => (document.getElementById('sl-ev-pub') || { textContent: '' }).textContent + ' ' + ((document.getElementById('sl-ev-cd') || { textContent: '' }).textContent));
  const NOADS = /subscri|early access|advent calendar|cursor|seasonal achievements|frost edition|premium/i;

  console.log('--- public countdown: a normal first visit, 24 November (desktop)');
  {
    const { ctx, p, errs, evFetches, xmFetches } = await pubOpen({ time: T('2026-11-24T10:00:00Z') });
    await p.waitForSelector('#sl-ev-banner', { timeout: 60000 });
    await p.waitForFunction(() => SL_EVENTS.time.trusted(), null, { timeout: 30000 });
    ok(await p.evaluate(() => SL_EVENTS.pub === true && !SL_EVENTS.advent && !SL_EVENTS.subscribe && !SL_EVENTS.cursor && !SL_EVENTS.achievements), 'public mode: only the countdown is loaded (no Advent, subscription, cursor or achievements code)');
    ok(evFetches.length > 0 && evFetches.every((f) => PUB_OK.test(f)), 'only the countdown\'s own files are fetched: ' + evFetches.join(', '));
    ok(xmFetches.length === 0, 'nothing from christmas/ is fetched');
    const adds = await p.evaluate(() => window.__evAdds);
    // (Eduardo, 30 Nov 2026: the countdown box is there from the start - its files are fetched straight away, not after the opening)
    ok(adds.length > 0 && !adds[0].introDone, 'the countdown\'s files are requested straight away, while the opening is still playing (' + adds.length + ')');
    ok(await p.evaluate(() => (() => { let n = document.getElementById('sl-ev-pub').nextElementSibling; while (n && n.matches('#sl-quizp, #sl-fest-banner')) n = n.nextElementSibling; return n === document.querySelector('.tabs'); })() /* home-p23: homepage panels (Snake Quiz) may follow it, in the Settings order */), 'banner sits right above the tabs');
    const bt = await p.textContent('#sl-ev-pub');
    ok(/SnakeList Christmas 2026/.test(bt) && /Comes December 1/.test(bt) && /Opens in/i.test(bt), 'banner: "SnakeList Christmas 2026 - Comes December 1 - Opens in"');
    await shot(p, 'public-desktop-nov24-banner');
    await p.click('#sl-ev-banner'); await p.waitForSelector('#sl-ev-cd .sl-ev-clock');
    const t = await pubText(p);
    ok(!NOADS.test(t), 'no subscription, early-access, Advent, cursor or achievements wording anywhere' + ((t.match(NOADS) || [''])[0] ? ' (found "' + t.match(NOADS)[0] + '")' : ''));
    ok(await p.evaluate(() => !document.querySelector('#sl-ev-cd .sl-ev-row, #sl-ev-cd [data-go="subscribe"], #sl-ev-cd .sl-ev-early, #sl-ev-cd .sl-ev-cta')), 'panel: no feature buttons, no early-access line, no Explore button');
    ok(/December 1, 2026|1 December 2026/.test(t) && /midnight in your own time zone/.test(t), 'panel shows the opening time: midnight 1 December in the visitor\'s own time zone');
    await shot(p, 'public-desktop-nov24-panel');
    await p.keyboard.press('Escape');
    // no minimise button: the countdown can't be closed (Eduardo, 30 Nov 2026); an old "minimised" choice is ignored
    ok(await p.evaluate(() => !document.querySelector('#sl-ev-pub .sl-ev-min') && !document.getElementById('sl-ev-banner').hidden), 'no minimise button - the countdown box can\'t be closed');
    await p.evaluate(() => localStorage.setItem('sl-ev-cd-min', '"xmas2026"'));
    await p.reload({ waitUntil: 'domcontentloaded' }).catch(() => p.reload({ waitUntil: 'domcontentloaded' }));
    await p.waitForSelector('#sl-ev-banner', { timeout: 60000 });
    ok(await p.evaluate(() => !document.getElementById('sl-ev-banner').hidden && !!document.getElementById('sl-ev-banner').offsetHeight && localStorage.getItem('sl-ev-cd-min') === '"xmas2026"'), 'an old minimised choice is ignored (and left untouched): the box is there');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- public countdown: before its countdown window (20 October) - nothing shown');
  {
    const { ctx, p, errs, evFetches } = await pubOpen({ time: T('2026-10-20T10:00:00Z') });
    await p.waitForTimeout(8000);
    ok(await p.evaluate(() => !window.SL_EVENTS && !document.getElementById('sl-ev-banner') && !document.querySelector('link[href*="events/"]')), 'no countdown, no events code');
    ok(evFetches.every((f) => /^\/events\/(config|festival-dates|festival-logos)\.js$/.test(f)), 'at most config.js (+ the festival-logo files) is fetched (' + evFetches.join(', ') + ')');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- public countdown: the preview switched off explicitly still gets only the public countdown');
  {
    const { ctx, p, evFetches } = await pubOpen({ query: '?preview=events-off', time: T('2026-11-24T10:00:00Z') , returning: true });
    await p.waitForSelector('#sl-ev-banner', { timeout: 60000 });
    ok(evFetches.every((f) => PUB_OK.test(f)) && await p.evaluate(() => SL_EVENTS.pub), 'public mode, countdown files only');
    await ctx.close();
  }

  console.log('--- public countdown: reaching zero (Christmas event not switched on for everyone: xmasPublic false)');
  {
    const { ctx, p, errs } = await pubOpen({ time: T('2026-11-30T23:55:00Z') , returning: true, xmasPublicFalse: true });
    await p.waitForSelector('#sl-ev-banner', { timeout: 60000 });
    await p.waitForFunction(() => SL_EVENTS.time.trusted(), null, { timeout: 30000 });
    await p.click('#sl-ev-banner'); await p.waitForSelector('#sl-ev-cd .sl-ev-clock');
    await p.clock.pauseAt(T('2026-11-30T23:59:55Z'));
    await p.clock.runFor(300);
    await shot(p, 'public-zero-last-seconds');
    await p.clock.runFor(5500);
    ok(await p.evaluate(() => !!document.querySelector('#sl-ev-cd .sl-ev-burst')), 'reaching zero plays the burst');
    ok(/December is here|SnakeList Christmas is here!/.test(await p.textContent('#sl-ev-cd .sl-ev-burst')), 'the burst doesn\'t claim the event has begun');
    await p.clock.runFor(4000);
    let t = await pubText(p);
    ok(/The Christmas event is coming to SnakeList today/.test(t), 'banner and panel: "The Christmas event is coming to SnakeList today"');
    ok(!/Explore the Christmas event/.test(t) && await p.evaluate(() => !document.querySelector('#sl-ev-cd .sl-ev-cta')), 'no "Explore the Christmas event" button while it isn\'t switched on');
    ok(/Time until Christmas/.test(t) && !/Live now/.test(t), 'the clock counts on to Christmas; nothing says "Live now"');
    ok(!NOADS.test(t), 'still no subscription / Advent wording');
    await shot(p, 'public-zero-coming-today');
    await p.keyboard.press('Escape');
    await p.evaluate(() => window.scrollTo(0, 0));
    await shot(p, 'public-zero-banner');
    // switching the event on (xmasPublic true): it goes live at once - the Advent Calendar loads and the button opens it
    await p.evaluate(() => { SL_EVENTS.cfg.xmasPublic = true; });
    await p.clock.runFor(1500);
    await p.waitForFunction(() => SL_EVENTS.live && SL_EVENTS.advent && /Explore the Christmas event/.test(document.getElementById('sl-ev-banner').textContent), null, { timeout: 30000 });
    ok(true, 'with xmasPublic on, the event goes live and the banner offers "Explore the Christmas event"');
    await p.click('#sl-ev-banner'); await p.waitForSelector('#sl-ev-cd .sl-ev-cta');
    await p.click('#sl-ev-cd .sl-ev-cta');
    ok(!!(await p.waitForSelector('#sl-ev-adv', { timeout: 10000 }).catch(() => null)), 'and its button opens the Advent Calendar');
    await p.keyboard.press('Escape');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- public countdown: during December (5 December, phone)');
  {
    const { ctx, p, errs, evFetches } = await pubOpen({ time: T('2026-12-05T10:00:00Z'), ctx: devices['iPhone 13'] , returning: true });
    await p.waitForSelector('#sl-ev-banner', { timeout: 60000 });
    await p.waitForFunction(() => SL_EVENTS.time.trusted(), null, { timeout: 30000 });
    await p.waitForTimeout(400);
    // (xmasPublic "auto": the event switched itself on at 1 December 00:00 - tests/launch-dec1.js has the details)
    await p.waitForFunction(() => SL_EVENTS.live && SL_EVENTS.advent && /Explore/.test(document.getElementById('sl-ev-pub').textContent), null, { timeout: 30000 });
    const t = await p.textContent('#sl-ev-pub');
    ok(/Explore the Christmas event/.test(t) && /Time until Christmas/i.test(t) && /Live now · door 5 open/i.test(t), 'banner: live, door 5 open, counting to Christmas');
    ok(evFetches.every((f) => PUB_OK.test(f) || /^\/events\/(advent-logic|advent|achievements|subscribe|cursor)\.js$/.test(f)) && !evFetches.some((f) => /newyear/.test(f)), 'the event\'s own files, no New Year preview');
    await p.evaluate(() => window.scrollTo(0, document.getElementById('sl-ev-pub').getBoundingClientRect().top + scrollY - 120));
    await p.waitForTimeout(300);
    ok(await noOverflow(p), 'no sideways scrolling on a phone');
    ok(await p.evaluate(() => { const a = document.getElementById('sl-ev-banner').getBoundingClientRect(); return a.left >= 0 && a.right <= innerWidth && !document.querySelector('#sl-ev-pub .sl-ev-min'); }), 'banner (no minimise button) button fit the phone screen');
    await shot(p, 'public-phone-dec5-banner');
    await p.click('#sl-ev-banner'); await p.waitForSelector('#sl-ev-cd .sl-ev-clock');
    ok(await p.evaluate(() => { const r = document.querySelector('#sl-ev-cd .sl-achbox').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'panel fits the phone');
    await shot(p, 'public-phone-dec5-panel');
    await p.keyboard.press('Escape');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- public countdown: reduced motion');
  {
    const { ctx, p } = await pubOpen({ time: T('2026-11-24T10:00:00Z'), ctx: { reducedMotion: 'reduce' } , returning: true });
    await p.waitForSelector('#sl-ev-banner', { timeout: 60000 });
    await p.waitForTimeout(2500);
    ok(await p.evaluate(() => !document.querySelector('#sl-ev-banner .sl-ev-dg i.in, #sl-ev-banner .sl-ev-dg i.out')), 'digits change without sliding');
    await ctx.close();
  }

  console.log('--- public countdown: after New Year (2 January 2027) - gone');
  {
    const { ctx, p } = await pubOpen({ time: T('2027-01-02T10:00:00Z') , returning: true });
    await p.waitForTimeout(9000);
    ok(await p.evaluate(() => !document.getElementById('sl-ev-banner') && !document.getElementById('sl-ev-pub')), 'no countdown once the event is over');
    await ctx.close();
  }

  if (process.env.ONLY_PUBLIC) { await b.close(); console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed'); return; }

  console.log('--- countdown to the start of Christmas 2026 (viewer in New York)');
  {
    // (Christmas starts at midnight in the visitor's own time zone: New York's midnight is 05:00 UTC)
    const { ctx, p, errs } = await open(b, { time: T('2026-12-01T04:58:00Z'), ctx: { timezoneId: 'America/New_York' } });
    await p.waitForSelector('#sl-ev-banner');
    ok(await p.evaluate(() => /Christmas 2026/.test(document.getElementById('sl-ev-banner').textContent)), 'banner above the tabs names the event');
    ok(await p.evaluate(() => (() => { let n = document.getElementById('sl-ev-banner').nextElementSibling; while (n && n.matches('#sl-quizp, #sl-fest-banner')) n = n.nextElementSibling; return n === document.querySelector('.tabs'); })() /* home-p23 */), 'banner sits right above the tabs');
    await p.click('#sl-ev-banner');
    await p.waitForSelector('#sl-ev-cd .sl-ev-clock');
    const txt = await p.textContent('#sl-ev-cd');
    ok(/Early access for subscribers/.test(txt), 'shows the "Early access for subscribers" badge');
    ok(/EST/.test(txt) && /December 1, 2026|1 December 2026|Dec 1, 2026/.test(txt) && /12:00\s?AM|00:00/.test(txt), 'start time: midnight 1 Dec in the viewer\'s local time (EST)');
    ok(/midnight in your own time zone/.test(txt), 'and says it is midnight in the visitor\'s own time zone');
    await p.clock.pauseAt(T('2026-12-01T04:59:51Z'));   // (the page took real seconds to load; from here on the clock only moves when told)
    await p.clock.runFor(300);
    ok(await p.evaluate(() => document.querySelector('#sl-ev-cd .sl-ev-box').classList.contains('sl-ev-final')), 'last 10 seconds: the countdown escalates (final mode)');
    ok(await p.evaluate(() => document.getElementById('sl-ev-banner').classList.contains('sl-ev-hot')), 'banner heats up in the last minute');
    await shot(p, 'countdown-final-seconds');
    const s1 = await p.textContent('#sl-ev-cd [data-u="s"]');
    await p.clock.runFor(9000);
    // (the server's Date header is whole seconds, so the trusted clock can sit up to a second behind: give it 2 s more)
    for (let i = 0; i < 8 && !(await p.$('#sl-ev-cd .sl-ev-burst')); i++) await p.clock.runFor(250);
    ok(await p.evaluate(() => !!document.querySelector('#sl-ev-cd .sl-ev-burst .sl-ev-boom')), 'reaching zero plays the completion burst');
    ok(/has begun|SnakeList Christmas is here!/.test(await p.textContent('#sl-ev-cd .sl-ev-burst')), 'burst says the event has begun (was ' + s1 + 's)');
    await shot(p, 'countdown-zero-burst');
    await p.clock.runFor(1000);
    { const t = await p.textContent('#sl-ev-cd');
      ok(/Live now/.test(t) && /Explore the Christmas event/.test(t) && /Time until Christmas/.test(t), 'then the panel turns live: the "Explore the Christmas event" button, and the clock counts on to Christmas'); }
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- early access (subscribers from 29 Nov)');
  {
    const { ctx, p } = await open(b, { time: T('2026-11-29T12:00:00Z') });
    ok(await p.evaluate(() => SL_EVENTS.countdownState().phase) === 'upcoming', 'without a subscription it is still upcoming');
    ok(await p.evaluate(() => !SL_EVENTS.isOpen('xmas2026')), 'event not open for free accounts yet');
    await p.evaluate(() => SL_EVENTS.setTestMode(true));
    ok(await p.evaluate(() => SL_EVENTS.countdownState().phase) === 'early', 'with the TEST subscriber switch: early access');
    ok(await p.evaluate(() => SL_EVENTS.isOpen('xmas2026')), 'event open early for the subscriber');
    await p.clock.runFor(600);
    ok(/early access/i.test(await p.textContent('#sl-ev-banner')), 'banner says early access');
    ok(await p.evaluate(() => SL_EVENTS.advent.claim(1, 'day').then(() => false, (e) => e.reason === 'future')), 'early access never opens Advent door 1 early');
    await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-earlynote');
    ok(/Sorry this early access came so late/.test(await p.textContent('#sl-ev-adv .sl-ev-earlynote')), 'early access: the welcome note with the apology');
    await shot(p, 'early-access-note');
    await p.keyboard.press('Escape');
    await p.evaluate(() => SL_EVENTS.setTestMode(false));
    ok(await p.evaluate(() => SL_EVENTS.earlyNoteHtml('xmas2026') === ''), '... never shown without early access');
    await p.evaluate(() => SL_EVENTS.setTestMode(true));
    await p.evaluate(() => SL_EVENTS.subscribe.open()); await p.waitForSelector('#sl-plus-page');
    ok(/TEST MODE/.test(await p.textContent('#sl-plus-page')), 'subscription page shows the TEST MODE label');
    // H17 (5 Dec 2026, Eduardo): until Stripe live verification, Plus is COMING SOON for everyone (also in the preview):
    //  no Subscribe button, no sign-in-to-subscribe, no consent boxes - only the price and a "not on sale yet" status
    const buyBox = await p.evaluate(() => ({ t: document.querySelector('#sl-plus-page .slp-buy').innerText, buy: !!document.querySelector('#sl-plus-page [data-act="buy"]'), signin: !!document.querySelector('#sl-plus-page [data-act="signin"]') }));
    ok(!buyBox.buy && !buyBox.signin && /Coming soon/i.test(buyBox.t) && /isn.t on sale yet/i.test(buyBox.t), 'Coming soon: an honest "not on sale yet" status, no Subscribe or sign-in-to-subscribe button', buyBox.t.slice(-200));
    ok(await p.evaluate(() => SL_EVENTS.subscription().real === false), 'the test switch activates nothing real');
    ok(/14 days/.test(await p.textContent('#sl-plus-page')) && /non-refundable where legally permitted/.test(await p.textContent('#sl-plus-page')), 'refund + 14-day withdrawal statement shown');
    ok(await p.$$eval('#sl-plus-page [data-consent]', (l) => l.length) === 0, 'no consent boxes until the account can actually subscribe');
    await shot(p, 'subscription-page');
    await ctx.close();
  }

  console.log('--- Advent Calendar, signed out (this device only, server time)');
  let p2, c2;
  {
    const r = await open(b, { time: T('2026-12-01T09:00:00Z') }); p2 = r.p; c2 = r.ctx;
    const p = p2;
    await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-door');
    ok(/Sign in to save your Advent Calendar/.test(await p.textContent('#sl-ev-adv')), 'signed out: "Sign in to save your Advent Calendar"');
    ok(await p.$$eval('#sl-ev-adv .sl-ev-door', (l) => l.length) === 24, '24 doors');
    ok(await p.$$eval('#sl-ev-adv .sl-ev-door.is-open', (l) => l.map((e) => e.dataset.day).join()) === '1', 'on 1 December only door 1 is open');
    await shot(p, 'advent-dec1-before');
    await p.click('#sl-ev-adv .sl-ev-door[data-day="1"]');
    await p.waitForSelector('.sl-ev-reveal');
    ok(/Santa-Hat Snake Sticker/.test(await p.textContent('.sl-ev-reveal')), 'door 1 reveals its reward');
    await p.clock.runFor(2200); await p.waitForTimeout(1800); await shot(p, 'advent-reveal');
    await p.click('.sl-ev-reveal [data-close]');
    ok((await claim(p, 1, 'day')).reason === 'already-claimed', 'door 1 cannot be claimed twice');
    ok((await claim(p, 2, 'day')).reason === 'future', 'door 2 (tomorrow) is refused');
    ok((await claim(p, 2, 'skip')).reason === 'no-earned-skips', 'no free skip yet: door 2 cannot be opened early either');
    ok(await p.evaluate(() => SL_EVENTS.logic.check(SL_EVENTS.advent.event, SL_EVENTS.logic.empty(), 1, SL_EVENTS.time.now(), 'skip').reason) === 'open-today', 'today\'s door is never a skip\'s target');
    await p.click('#sl-ev-adv .sl-ev-door[data-day="2"]');
    await p.waitForSelector('#sl-ev-adv [data-skip]:not([hidden])');
    const early = await p.innerHTML('#sl-ev-adv [data-skip]');
    ok(/opens on/.test(early) && /Reserve a future day/.test(early) && /stays wrapped/.test(early) && /Skips left/.test(early), 'clicking an upcoming door explains what a skip would do (RESERVE, reward wrapped until its day) and the skips left, before spending it');
    ok(await p.$eval('#sl-ev-adv [data-act="skip"]', (b) => b.disabled), '... and its button is disabled with no free skips');
    await shot(p, 'advent-early-skip-explained');
    await p.click('#sl-ev-adv [data-act="noskip"]');
    await setTime(p, T('2026-12-02T15:00:00Z'));
    ok((await claim(p, 2, 'day')).ok, '2 December: door 2');
    await setTime(p, T('2026-12-03T08:00:00Z'));
    const d3 = await claim(p, 3, 'day');
    ok(d3.ok && d3.earnedSkip, '3 December: door 3 - a 3-day streak earns a free skip');
    ok(await p.evaluate(() => SL_EVENTS.logic.skipsLeft(SL_EVENTS.advent.event, SL_EVENTS.advent.state()).earned) === 1, '1 free skip available');
    await setTime(p, T('2026-12-05T12:00:00Z'));
    ok((await claim(p, 4, 'day')).reason === 'missed-needs-skip', '5 December: missed door 4 can\'t be opened as if on time');
    ok((await claim(p, 4, 'sub')).reason === 'not-subscriber', 'subscriber skip refused without a subscription');
    await p.click('#sl-ev-adv .sl-ev-door[data-day="4"]');
    await p.waitForSelector('#sl-ev-adv [data-skip]:not([hidden]) [data-act="skip"]');
    ok(/Recover a missed day/.test(await p.innerHTML('#sl-ev-adv [data-skip]')), 'a missed door says RECOVER');
    await shot(p, 'advent-recover-with-skip');
    await p.click('#sl-ev-adv [data-act="skip"]');
    await p.waitForSelector('#sl-ev-adv .sl-ev-confirm [data-act="confirm"]');
    ok(/Spend 1 free skip to recover door 4\?/.test(await p.textContent('#sl-ev-adv .sl-ev-confirm')) && /0 free skips/.test(await p.textContent('#sl-ev-adv .sl-ev-confirm')), 'a skip is confirmed first, saying how many will be left');
    ok(await p.evaluate(() => !SL_EVENTS.advent.state().doors[4]), '... and nothing is spent before confirming');
    await shot(p, 'advent-recover-confirm');
    await p.click('#sl-ev-adv [data-act="confirm"]');
    await p.waitForSelector('.sl-ev-reveal'); await p.click('.sl-ev-reveal [data-close]');
    ok(await p.evaluate(() => SL_EVENTS.advent.state().doors[4].via) === 'skip', 'door 4 recovered with the free skip');
    ok(await p.evaluate(() => SL_EVENTS.advent.state().doors[4].run) === 4, 'a recovered door joins the streak (run 4: doors 1-4 in a row)');
    ok((await claim(p, 5, 'day')).ok, 'door 5 on its day');
    ok(await p.evaluate(() => SL_EVENTS.logic.streak(SL_EVENTS.advent.event, SL_EVENTS.advent.state(), SL_EVENTS.time.now())) === 5, 'days covered by skips count for the streak: 5 in a row');
    ok(await p.evaluate(() => SL_EVENTS.advent.state().earned) === 1, '... but 5 in a row still earn only 1 free skip (no double earning)');
    ok(await p.evaluate(() => SL_EVENTS.advent.stats().doors) === 5, 'it counts towards the 24 doors (5 of 24)');
    ok((await claim(p, 6, 'skip')).reason === 'no-earned-skips', 'the free skip is spent: it cannot be used twice');
    ok(/for every 3 doors in a row/.test(await p.textContent('#sl-ev-adv .sl-ev-howskip')) && /up to 10 per event/.test(await p.textContent('#sl-ev-adv .sl-ev-howskip')), 'skips are explained once, in one place (free streak skips apart from the 10 subscriber skips)');
    ok(await p.evaluate(() => { const n = document.querySelector('#sl-ev-adv .sl-ev-signin-note'), b = document.querySelector('#sl-ev-adv .sl-ev-signin-btn'); return !!n && !!b && !n.contains(b) && b.getBoundingClientRect().left >= n.getBoundingClientRect().right - 1 && parseFloat(getComputedStyle(n).fontSize) >= 14; }), 'the sign-in notice has big letters, with its Sign in button next to it (not inside)');
    ok(/Limited/i.test(await p.textContent('#sl-ev-adv .sl-ev-grand')), 'the grand prize box carries the LIMITED label');
    await shot(p, 'advent-dec5');

    console.log('--- seasonal achievements');
    await p.evaluate(() => SL_EVENTS.seasonal.evaluate());
    const e1 = await p.evaluate(() => SL_EVENTS.seasonal.earned());
    ok(e1['x-first'] && e1['x-streak3'] && e1['f-pioneer'], 'First Christmas, Three-Day Streak and Event Pioneer unlocked');
    ok(!e1['x-explorer'], 'Christmas Explorer (6 doors) not yet');
    const again = await p.evaluate(() => SL_EVENTS.seasonal.evaluate());
    ok(again.length === 0, 'evaluating again unlocks nothing twice');
    ok(e1['x-first'].startsWith('2026-12-0'), 'unlock date comes from the server time (' + e1['x-first'] + ')');
    await p.keyboard.press('Escape');
    // (R45, 8 Dec 2026: the rebuilt Achievements - six groups; Seasonal Events holds one section per event and year)
    await p.evaluate(() => window.SL_openAch()); await p.waitForSelector('#sl-achdlg [data-atab="season"]', { timeout: 15000 }); await p.click('#sl-achdlg [data-atab="season"]'); await p.waitForSelector('#sl-achdlg .ac-sec[data-sec="xmas2026"]');
    await p.clock.runFor(800);
    const secs = await p.$$eval('#sl-achdlg .ac-sec[data-sec]', (l) => l.map((x) => x.dataset.sec));
    ok(secs[0] === 'xmas2026' && ['xmas2026:cabin', 'newyear2027', 'halloween2027', 'snakeday2027'].every((k) => secs.indexOf(k) > 0), 'Seasonal Events: one section per event and year, Christmas 2026 first (' + secs.join() + ')');
    ok(!!(await p.$('#sl-achdlg .ac-sec[data-sec="newyear2027"] .ac-sech.t-ny')), 'New Year 2026-2027 has its own section, in midnight navy');
    ok(!!(await p.$('#sl-achdlg .ac-sec[data-sec="xmas2026"] .ac-sech.t-xmas .ac-garland')), 'Christmas 2026 has its own decorated section (garland)');
    ok(/Earned/.test(await p.textContent('#sl-achdlg [data-ach="x-first"]')), 'First Christmas shows as earned');
    await shot(p, 'achievements-seasonal');
    await p.keyboard.press('Escape');
    await setTime(p, T('2027-01-02T12:00:00Z'));
    await p.evaluate(() => window.SL_openAch('legacy')); await p.waitForSelector('#sl-achdlg [data-ach="x-perfect"]'); await p.clock.runFor(800);
    ok(/No longer obtainable/.test(await p.textContent('#sl-achdlg [data-ach="x-perfect"]')), 'after the event: unearned ones are marked "No longer obtainable"');
    ok(!!(await p.$('#sl-achdlg .ac-sec.is-archive[data-sec="xmas2026"]')), '...and Christmas 2026 moves to the archive');
    ok(/Earned/.test(await p.textContent('#sl-achdlg [data-ach="x-first"]')), 'earned ones are kept');
    ok((await claim(p, 6, 'skip')).reason === 'event-over', 'nothing can be claimed after the event');
    await p.keyboard.press('Escape');
    await c2.close();
  }

  console.log('--- device clock tampering');
  {
    // the device says 24 December, the server says 1 December
    const { ctx, p } = await open(b, { time: T('2026-12-24T10:00:00Z'), skew: -23 * DAY });
    await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-door');
    ok(await p.$$eval('#sl-ev-adv .sl-ev-door.is-open', (l) => l.map((e) => e.dataset.day).join()) === '1', 'device clock on 24 Dec, server on 1 Dec: only door 1 opens');
    ok((await claim(p, 24, 'day')).reason === 'future', 'door 24 refused');
    // changing the device clock after the page has loaded changes nothing (time runs on from the server's)
    await p.clock.setSystemTime(T('2027-06-01T10:00:00Z'));
    ok((await claim(p, 2, 'day')).reason === 'future', 'moving the device clock forward later still opens nothing');
    ok(await p.evaluate(() => new Date(SL_EVENTS.time.now()).toISOString().slice(0, 10)) === '2026-12-01', 'trusted time stays on the server\'s day');
    await ctx.close();
    const r = await open(b, { time: T('2026-12-24T10:00:00Z'), noServer: true });
    ok((await claim(r.p, 24, 'day')).reason === 'no-trusted-time', 'no answer from the server: nothing unlocks from the device clock alone');
    await r.p.evaluate(() => SL_EVENTS.advent.open()); await r.p.waitForSelector('#sl-ev-adv');
    ok(await r.p.$$eval('#sl-ev-adv .sl-ev-door.is-open', (l) => l.length) === 0, 'and no door shows as open');
    await r.ctx.close();
  }

  console.log('--- subscriber skips (TEST switch): max 10, separate from earned skips');
  {
    const { ctx, p } = await open(b, { time: T('2026-12-20T10:00:00Z') });
    await p.evaluate(() => SL_EVENTS.setTestMode(true));
    ok(await p.evaluate(() => SL_EVENTS.advent.kind()) === 'test', 'TEST mode uses its own separate progress');
    let n = 0; for (let d = 1; d <= 10; d++) if ((await claim(p, d, 'sub')).ok) n++;
    ok(n === 10, '10 subscriber skips used on doors 1-10');
    ok((await claim(p, 11, 'sub')).reason === 'subscriber-skip-cap', 'the 11th subscriber skip is refused');
    const sk = await p.evaluate(() => SL_EVENTS.logic.skipsLeft(SL_EVENTS.advent.event, SL_EVENTS.advent.state()));
    ok(sk.sub === 0 && sk.earned === 3, 'doors covered by skips count for the streak: 10 in a row earned exactly 3 free skips');
    ok((await claim(p, 11, 'skip')).ok, '... so a free skip recovers door 11');
    ok(await p.evaluate(() => SL_EVENTS.advent.state().earned) === 3, '11 in a row: still 3 (each door counts once)');
    ok((await claim(p, 20, 'day')).ok, 'today\'s door 20 on time');
    ok((await claim(p, 22, 'sub')).reason === 'subscriber-skip-cap', 'an upcoming door needs a skip left too');
    ok(await p.evaluate(() => SL_EVENTS.advent.state().doors[3].bonus === true), 'doors covered while subscribed keep their subscriber bonus rewards');
    await p.evaluate(() => SL_EVENTS.seasonal.evaluate());
    const e = await p.evaluate(() => SL_EVENTS.seasonal.earned());
    ok(!e['x-explorer'], 'doors from subscriber skips don\'t count for achievements (no unfair advantage)');
    // reserving a future day: covered now, reward wrapped until its day, then "Unwrap!"
    await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-door');
    await p.click('#sl-ev-adv .sl-ev-door[data-day="23"]');
    await p.waitForSelector('#sl-ev-adv .sl-ev-act.is-reserve [data-act="skip"]');
    await shot(p, 'advent-reserve-explained');
    await p.click('#sl-ev-adv [data-act="skip"]');
    await p.waitForSelector('#sl-ev-adv .sl-ev-confirm');
    ok(/Spend 1 free skip to reserve door 23\?/.test(await p.textContent('#sl-ev-adv .sl-ev-confirm')), 'reserving asks to confirm too');
    await shot(p, 'advent-reserve-confirm');
    await p.click('#sl-ev-adv [data-act="confirm"]');
    await p.waitForSelector('.sl-ev-rsv');
    ok(/reserved/i.test(await p.textContent('.sl-ev-rsv')) && !/Christmas Eve Ouroboros Moon/.test(await p.textContent('.sl-ev-rsv')), 'a reserved door shows a wrapped present - its reward stays hidden');
    await p.clock.runFor(800); await shot(p, 'advent-reserved-card');
    await p.click('.sl-ev-rsv [data-close]');
    ok(await p.$eval('#sl-ev-adv .sl-ev-door[data-day="23"]', (d) => d.classList.contains('is-reserved') && /Reserved/.test(d.textContent)), 'the door shows "Reserved"');
    ok(await p.evaluate(() => !SL_EVENTS.advent.inventory().find((x) => x.id === 'eve-moon').owned && SL_EVENTS.advent.stats().covered === 13), 'it counts for the 24 at once, but its reward isn\'t in the collection yet');
    await shot(p, 'advent-reserved-door');
    await setTime(p, T('2026-12-23T09:00:00Z'));
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => SL_EVENTS.advent.inventory().find((x) => x.id === 'eve-moon').owned), 'on its day the reward is yours');
    ok(await p.$eval('#sl-ev-adv .sl-ev-door[data-day="23"]', (d) => d.classList.contains('is-ready')), '... and the door says "Unwrap!"');
    await p.click('#sl-ev-adv .sl-ev-door[data-day="23"]'); await p.waitForSelector('.sl-ev-reveal');
    ok(/Christmas Eve Ouroboros Moon/.test(await p.textContent('.sl-ev-reveal')) && /Plus bonus/.test(await p.textContent('.sl-ev-reveal')), 'unwrapping shows the reward and, apart from it, the subscriber bonus');
    await p.click('.sl-ev-reveal [data-close]');
    await p.evaluate(() => SL_EVENTS.setTestMode(false));
    ok(await p.evaluate(() => SL_EVENTS.advent.kind() === 'local' && SL_EVENTS.advent.state().claimed === 0), 'switching TEST off: the real (local) calendar is untouched');
    await ctx.close();
  }

  console.log('--- all 24 doors: the Legendary Christmas Serpent, once');
  {
    const doors = {}; for (let d = 1; d <= 23; d++) doors[d] = { at: T('2026-12-01T10:00:00Z') + (d - 1) * DAY, via: 'day', run: d };
    const seed = { 'sl-ev-advent:xmas2026:local': JSON.stringify({ doors, earned: 7, earnedUsed: 0, subUsed: 0 }) };
    const { ctx, p } = await open(b, { time: T('2026-12-24T18:00:00Z'), seed });
    await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-door.is-open');
    await p.click('#sl-ev-adv .sl-ev-door[data-day="24"]');
    await p.waitForSelector('.sl-ev-reveal'); await p.click('.sl-ev-reveal [data-close]');
    await p.waitForSelector('.sl-ev-legend');
    ok(/Legendary Christmas Serpent/.test(await p.textContent('.sl-ev-legend')), 'grand prize unlock animation after door 24');
    await p.clock.runFor(1500); await p.waitForTimeout(2000); await shot(p, 'grand-prize');
    await p.click('.sl-ev-legend [data-close]');
    ok(await p.evaluate(() => SL_EVENTS.advent.inventory().filter((x) => x.grand)[0].owned), 'the serpent is in the collection');
    await p.evaluate(() => SL_EVENTS.seasonal.evaluate());
    const e = await p.evaluate(() => SL_EVENTS.seasonal.earned());
    ok(e['x-legend'] && e['x-perfect'], 'Legendary Serpent + Perfect Christmas achievements');
    // closing the panels pops their Back-button history entries (history.go) a moment later - let that finish, or the
    // reload below is aborted by it
    await p.waitForTimeout(1200);
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted());
    await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-door');
    await p.click('#sl-ev-adv .sl-ev-door[data-day="24"]'); await p.waitForSelector('.sl-ev-reveal'); await p.click('.sl-ev-reveal [data-close]');
    ok(await p.$('.sl-ev-legend') === null, 'the grand prize animation is not shown a second time');
    ok((await claim(p, 24, 'day')).reason === 'already-claimed', 'door 24 still can\'t be claimed twice');
    await p.evaluate(() => SL_EVENTS.advent.openInventory()); await p.waitForSelector('#sl-ev-inv');
    ok(/Premium decorations/.test(await p.textContent('#sl-ev-inv')) && /Subscribers/.test(await p.textContent('#sl-ev-inv')), 'collection: premium section labelled and locked');
    await shot(p, 'collection');
    await ctx.close();
  }

  console.log('--- cursor customization (computer with a mouse)');
  {
    const { ctx, p, errs } = await open(b, { time: T('2026-12-05T10:00:00Z') });
    ok(await p.evaluate(() => SL_EVENTS.cursor.supported()), 'fine pointer detected');
    await p.evaluate(() => SL_EVENTS.cursor.open()); await p.waitForSelector('#sl-ev-cur');
    ok(/subscriber benefit/i.test(await p.textContent('#sl-ev-cur')), 'without a subscription it is labelled a subscriber benefit');
    await p.click('#sl-ev-cur [data-ctab="trails"]'); await p.click('#sl-ev-cur [data-effect="sparkle"]');
    ok(await p.evaluate(() => !document.querySelector('canvas.sl-ev-curfx') && !document.documentElement.classList.contains('sl-ev-cur')), 'not applied to the page without a subscription');
    const box = await p.$('#sl-ev-cur [data-prev]'); const bb = await box.boundingBox();
    for (let i = 0; i < 12; i++) await p.mouse.move(bb.x + 20 + i * 15, bb.y + 40 + (i % 3) * 10);
    await shot(p, 'cursor-preview');
    await p.evaluate(() => SL_EVENTS.setTestMode(true));
    await p.click('#sl-ev-cur [data-ctab="colours"]'); await p.click('#sl-ev-cur [data-colour="gold"]');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('#sl-ev-cur [data-colour="gold"]')).borderTopColor) === 'rgb(234, 179, 8)', 'the ring around a colour button is that colour');
    await p.click('#sl-ev-cur [data-ctab="trails"]'); await p.click('#sl-ev-cur [data-effect="trail"]');
    ok(await p.evaluate(() => document.documentElement.classList.contains('sl-ev-cur') && !!document.querySelector('canvas.sl-ev-curfx')), 'subscriber (TEST): coloured pointer + effect canvas on the page');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('canvas.sl-ev-curfx')).pointerEvents === 'none'), 'the effect canvas never takes clicks');
    await p.keyboard.press('Escape');
    for (let i = 0; i < 10; i++) await p.mouse.move(300 + i * 20, 300 + i * 5);
    ok(await p.evaluate(() => SL_EVENTS.cursor._fx().trail.length > 3), 'snake trail follows the pointer');
    await shot(p, 'cursor-trail');
    // performance: no long tasks while moving the mouse with an effect on
    await p.evaluate(() => { SL_EVENTS.cursor.open('trails'); }); await p.click('#sl-ev-cur [data-effect="sparkle"]'); await p.keyboard.press('Escape');
    await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__lt = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(e.duration))).observe({ type: 'longtask' }); });
    for (let i = 0; i < 200; i++) await p.mouse.move(200 + (i * 7) % 800, 200 + (i * 13) % 500);
    await p.waitForTimeout(500);
    const lt = await p.evaluate(() => window.__lt);
    ok(lt.length === 0, 'no long tasks during 200 pointer moves with Sparkling Particles (' + JSON.stringify(lt) + ')');
    ok(await p.evaluate(() => SL_EVENTS.cursor._fx().parts.length <= 80), 'particle count stays capped');
    await p.evaluate(() => { SL_EVENTS.cursor.open(); }); await p.click('#sl-ev-cur [data-act="reset"]');
    ok(await p.evaluate(() => !document.querySelector('canvas.sl-ev-curfx') && SL_EVENTS.cursor.pref().effect === 'none'), 'Reset brings the normal pointer back');
    // My Snake (a species), a saved preset under Reset, a locked item that can only be previewed
    await p.click('#sl-ev-cur [data-ctab="styles"]'); await p.fill('#sl-ev-cur .sl-ev-snakeq', 'inland taipan'); await p.click('#sl-ev-cur [data-snake="oxyuranus-microlepidotus"]');
    ok(await p.evaluate(() => SL_EVENTS.cursor.pref().style === 'snake' && SL_EVENTS.cursor.pref().snake === 'oxyuranus-microlepidotus' && /svg/.test(document.getElementById('sl-ev-cur-style').textContent)), 'My Snake: the pointer becomes the chosen species');
    ok(await p.evaluate(() => { const r = document.querySelector('#sl-ev-cur [data-act="reset"]').getBoundingClientRect(), s = document.querySelector('#sl-ev-cur [data-act="save"]').getBoundingClientRect(); return s.top >= r.bottom; }), 'the Save button sits under "Reset to the normal pointer"');
    await p.click('#sl-ev-cur [data-act="save"]'); await p.fill('#sl-ev-cur [data-pname]', 'Taipan test'); await p.click('#sl-ev-cur [data-act="psave"]');
    ok(await p.evaluate(() => SL_EVENTS.cursor.presets()[0].name === 'Taipan test' && SL_EVENTS.cursor.presets()[0].p.snake === 'oxyuranus-microlepidotus'), 'Save keeps the whole look as a named preset');
    await p.click('#sl-ev-cur [data-style="compass"]');
    ok(await p.evaluate(() => SL_EVENTS.cursor.pref().style === 'snake' && document.querySelector('#sl-ev-cur [data-act="equip"]').disabled), 'a locked style (Map Master) is only previewed: Equip stays disabled');
    await p.click('#sl-ev-cur [data-act="reset"]');
    await p.evaluate(() => SL_EVENTS.setTestMode(false));
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- reduced motion');
  {
    const { ctx, p } = await open(b, { time: T('2026-12-05T10:00:00Z'), ctx: { reducedMotion: 'reduce' }, seed: { 'sl-ev-test-sub': '1', 'sl-ev-cursor': JSON.stringify({ colour: 'blue', effect: 'trail' }) } });
    await p.waitForSelector('canvas.sl-ev-curfx');
    for (let i = 0; i < 10; i++) await p.mouse.move(300 + i * 20, 300);
    ok(await p.evaluate(() => SL_EVENTS.cursor._fx().trail.length === 0 && SL_EVENTS.cursor._fx().still()), 'moving effects become a still glow');
    ok(await p.evaluate(() => getComputedStyle(document.getElementById('sl-ev-banner'), '::after').animationName) === 'none', 'banner shine is switched off');
    await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-door.is-open');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('#sl-ev-adv .sl-ev-door.is-open .leaf')).animationName) === 'none', 'the open door doesn\'t wiggle');
    await ctx.close();
  }

  console.log('--- phone (touch)');
  {
    const { ctx, p, errs } = await open(b, { time: T('2026-12-05T10:00:00Z'), ctx: devices['iPhone 13'], seed: { 'sl-ev-test-sub': '1', 'sl-ev-cursor': JSON.stringify({ colour: 'gold', effect: 'sparkle' }) } });
    ok(await p.evaluate(() => !SL_EVENTS.cursor.supported()), 'touch screen: no fine pointer');
    ok(await p.evaluate(() => !document.querySelector('canvas.sl-ev-curfx') && !document.documentElement.classList.contains('sl-ev-cur')), 'no cursor effect on a phone even for a subscriber');
    await p.waitForSelector('#sl-ev-banner');
    await p.evaluate(() => window.scrollTo(0, document.getElementById('sl-ev-banner').getBoundingClientRect().top + scrollY - 120));
    await p.waitForTimeout(400);
    ok(await noOverflow(p), 'no sideways scrolling with the banner');
    const bw = await p.evaluate(() => { const r = document.getElementById('sl-ev-banner').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; });
    ok(bw, 'banner fits the phone screen');
    await shot(p, 'phone-banner');
    await p.click('#sl-ev-banner'); await p.waitForSelector('#sl-ev-cd .sl-ev-clock'); await shot(p, 'phone-countdown');
    await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-door');
    ok(await p.evaluate(() => { const r = document.querySelector('#sl-ev-adv .sl-achbox').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'Advent Calendar panel fits the phone');
    await shot(p, 'phone-advent');
    await p.evaluate(() => SL_EVENTS.cursor.open()); await p.waitForSelector('#sl-ev-cur');
    ok(/mouse or trackpad/.test(await p.textContent('#sl-ev-cur')), 'cursor settings explain it needs a mouse or trackpad');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- desktop layout');
  {
    const { ctx, p } = await open(b, { time: T('2026-12-05T10:00:00Z') });
    await p.waitForSelector('#sl-ev-banner');
    await p.evaluate(() => window.scrollTo(0, document.getElementById('sl-ev-banner').getBoundingClientRect().top + scrollY - 160));
    await p.waitForTimeout(400);
    ok(await noOverflow(p), 'no sideways scrolling on desktop');
    await shot(p, 'desktop-banner');
    await p.click('#sl-ev-banner'); await p.waitForSelector('#sl-ev-cd'); await shot(p, 'desktop-countdown-live');
    const same = await p.evaluate(() => { window.SL_openAch(); const a = document.querySelector('#sl-achdlg .sl-achbox').offsetWidth, e = document.querySelector('#sl-ev-cd .sl-achbox').offsetWidth; return Math.abs(a - e) < 2; });
    ok(same, 'event panels are the same size as the Achievements panel');
    await ctx.close();
  }

  console.log('--- inside the Christmas Cabin (both previews on)');
  {
    // (v6.79: the Cabin is a 3D room where WebGL works - tests/cabin-3d.js covers it; here the 2D room, which shares
    // the same presents, states and mantel, keeps this check about the calendar <-> Cabin link quick under the fake clock)
    const { ctx, p, errs } = await open(b, { time: T('2026-12-05T10:00:00Z'), query: '?christmas&preview=events', initScript: () => { window.XM_CABIN_2D = true; } });
    await p.waitForSelector('#tab-cabin', { timeout: 30000 });
    await p.evaluate(() => document.getElementById('tab-cabin').click());
    // (v6.72: the Cabin's own "Advent Calendar" button and its dot were removed on purpose - the 24 presents under the
    // tree are the doors, today's one says "Today", and the Advent board on the chimney opens the calendar)
    await p.waitForSelector('#xm-cabin .xc-pr.is-hero', { timeout: 10000 });
    ok(await p.evaluate(() => /^5$/.test(document.querySelector('#xm-cabin .xc-pr.is-hero').getAttribute('data-day')) && document.querySelector('#xm-cabin .xc-pr.is-hero').classList.contains('is-open')), 'today\'s door is the present in front of the tree, ready to open');
    await p.focus('#xm-cabin .xc-hot[data-hot=advent]'); await p.keyboard.press('Enter'); await p.waitForSelector('#sl-ev-adv .sl-ev-door.is-open');
    ok(true, 'the Advent board in the Cabin opens the Advent Calendar');
    await p.click('#sl-ev-adv .sl-ev-door[data-day="5"]'); await p.waitForSelector('.sl-ev-reveal'); await p.click('.sl-ev-reveal [data-close]');
    await p.keyboard.press('Escape');
    await p.clock.runFor(1500);
    ok(await p.evaluate(() => document.querySelectorAll('#xm-cabin .xc-stage .sl-ev-shelf svg').length >= 1), 'the reward is displayed on the Cabin mantel');
    ok(await p.evaluate(() => document.querySelector('#xm-cabin .xc-pr[data-day="5"]').classList.contains('is-claimed')), 'the present under the tree shows opened once today\'s door is open');
    await p.evaluate(() => document.getElementById('xm-cabin').scrollIntoView());
    await shot(p, 'cabin-with-advent');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  await b.close();
  console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
})().catch((e) => { console.error(e); process.exit(2); });
