// Christmas 2026 launch (1 December 2026 00:00 Europe/Lisbon = 00:00 UTC): the event switches itself on for EVERY
// visitor (no ?preview switch) by the trusted server time - events/config.js xmasPublic "auto", events/core.js
// (goLive, decorations), tools/xmas_loader.js (the Christmas decorations), tools/events_loader.js.
// Simulated dates only (page.clock + the "server" Date header that follows it, optionally skewed); never real user
// data: progress is seeded into a throw-away browser context, and "signing in" uses an in-memory fake Firestore
// (window.SL_FB replaced inside the test page) - nothing reaches Firebase.
// Run: python3 build-site.py && python3 tools/build-christmas.py, then  node tests/launch-dec1.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
const L = require(path.join(ROOT, 'events', 'advent-logic.js')), CFG = require(path.join(ROOT, 'events', 'config.js'));
const E = CFG.events.filter((e) => e.id === 'xmas2026')[0];
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const DAY = 864e5, T = (s) => Date.parse(s), T0 = T('2026-12-01T00:00:00Z');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const door = (d, via, extra) => Object.assign({ at: T0 + (d - 1) * DAY + 5e6, via: via || 'day', run: 1, ahead: 0, bonus: false }, extra || {});
const seedDoors = (list, more) => JSON.stringify(Object.assign({ doors: list, earned: 0, earnedUsed: 0, subUsed: 0 }, more || {}));
const AKEY = 'sl-ev-advent:xmas2026:local';
// (season-p24: festival-dates.js + festival-logos.js are the festival LOGO component the app itself loads for every visitor since
// R58, 8 Dec 2026 - not the countdown's; this expectation predates them, so it failed with 9 files)
const PUB_OK = /^\/events\/(config\.js|core\.js|art\.js|countdown\.js|events\.css|festival-dates\.js|festival-logos\.js|fonts\/outfit-latin-(500|800)\.woff2)$/;

// an in-memory Firestore, enough for events/advent.js, achievements.js, cursor.js and core.js's subscription lookup
function fakeFirestore() {
  const store = {}, subs = [];
  const now = () => Date.now();
  const fix = (v) => (v && v.__ts ? { toMillis: () => v.at, toDate: () => new Date(v.at) } : v);
  const stamp = (o) => { const r = {}; Object.keys(o || {}).forEach((k) => { r[k] = o[k] && o[k].__sv ? { __ts: 1, at: now() } : o[k]; }); return r; };
  const snapOf = (p) => ({ exists: !!store[p], id: p.split('/').pop(), data: () => { const d = store[p] || {}; const r = {}; Object.keys(d).forEach((k) => { r[k] = fix(d[k]); }); return r; } });
  const notify = () => subs.forEach((s) => s());
  function col(p) {
    const kids = () => Object.keys(store).filter((k) => k.indexOf(p + '/') === 0 && k.slice(p.length + 1).indexOf('/') < 0).sort();
    const q = (filter) => ({
      get: () => Promise.resolve({ forEach: (f) => kids().filter(filter).forEach((k) => f(snapOf(k))), size: kids().filter(filter).length, docs: kids().filter(filter).map(snapOf) }),
      onSnapshot: (f) => { const run = () => f({ forEach: (g) => kids().filter(filter).forEach((k) => g(snapOf(k))) }); subs.push(run); setTimeout(run, 0); return () => subs.splice(subs.indexOf(run), 1); }
    });
    const all = q(() => true);
    return { doc: (id) => doc(p + '/' + id), get: all.get, onSnapshot: all.onSnapshot, limit: () => all, orderBy: () => all,
      where: (f, op, v) => q((k) => { const x = store[k] || {}; return op === 'in' ? v.indexOf(x[f]) >= 0 : op === '==' ? x[f] === v : true; }) };
  }
  function doc(p) {
    return { path: p, id: p.split('/').pop(), collection: (n) => col(p + '/' + n), get: () => Promise.resolve(snapOf(p)),
      set: (d, o) => { store[p] = Object.assign(o && o.merge ? store[p] || {} : {}, stamp(d)); notify(); return Promise.resolve(); },
      update: (d) => { store[p] = Object.assign(store[p] || {}, stamp(d)); notify(); return Promise.resolve(); },
      delete: () => { delete store[p]; notify(); return Promise.resolve(); },
      onSnapshot: (f) => { const run = () => f(snapOf(p)); subs.push(run); setTimeout(run, 0); return () => {}; } };
  }
  const db = { collection: col, doc: doc, batch: () => { const ops = []; return { set: (r, d, o) => ops.push(() => r.set(d, o)), update: (r, d) => ops.push(() => r.update(d)), commit: () => Promise.all(ops.map((f) => f())) }; },
    __store: store };
  return db;
}

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 900 }, timezoneId: 'Europe/Lisbon' }, o.ctx || {}));
  const p = await ctx.newPage(); p.errs = []; p.ev = []; p.xm = []; p.skew = o.skew || 0;
  p.setDefaultNavigationTimeout(240000); p.setDefaultTimeout(120000);   // (a busy machine: reloads can take over 30 s)
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t + p.skew).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    if (u.pathname.startsWith('/events/')) p.ev.push(u.pathname);
    if (u.pathname.startsWith('/christmas/')) p.xm.push(u.pathname);
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((seed) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    // (the Christmas welcome pop-up is the visual helper's; seen, so it doesn't sit over the tests)
    localStorage.setItem('sl-xmas-welcome-seen:xmas2026', '1'), localStorage.setItem('sl-ann:xmas-extended-2027', '1');
    if (seed && !sessionStorage.getItem('seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); sessionStorage.setItem('seeded', '1'); }
  }, o.seed || null);
  if (o.time) await p.clock.install({ time: o.time });
  await p.goto(HOST + 'index.html' + (o.query || ''), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
  await p.evaluate(() => { const h = document.getElementById('sl-hero'); if (h && !h.hidden) window.scrollBy(0, 400); });
  if (o.wait !== false) await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted(), null, { timeout: 60000 });
  return { ctx, p };
}
const liveReady = (p) => p.waitForFunction(() => SL_EVENTS.live && SL_EVENTS.advent && SL_EVENTS.seasonal && SL_EVENTS.cursor && SL_EVENTS.subscribe, null, { timeout: 30000 });
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const claim = (p, d, via) => p.evaluate(([d, via]) => SL_EVENTS.advent.claim(d, via).then((r) => ({ ok: true, earnedSkip: r.earnedSkip }), (e) => ({ ok: false, reason: e.reason })), [d, via]);
const banner = (p) => p.evaluate(() => { const b = document.getElementById('sl-ev-banner'); return b ? b.textContent : ''; });
const sum = (p) => p.evaluate(() => SL_EVENTS.advent.summary());

/* ------------------------------------------------------------------ the rules alone (no browser) ---------- */
function logic2() {
  const s0 = L.empty();
  ok(L.check(E, s0, 1, T0 - 1000, 'day').reason === 'future', 'Nov 30 23:59:59: door 1 can\'t be opened yet');
  ok(L.check(E, s0, 1, T0, 'day').ok, 'Dec 1 00:00:00: door 1 can be opened');
  ok(L.check(E, s0, 2, T0, 'day').reason === 'future', 'Dec 1: door 2 can\'t be opened');
  ok(L.check(E, s0, 2, T0 - 1000, 'skip').reason === 'future', 'before the start a skip can\'t reserve anything');
  // Dec 24: the last door, the grand prize, and a reservation of door 24 made on the 23rd
  let s = L.empty(); for (let d = 1; d <= 23; d++) s = L.apply(E, s, d, T0 + (d - 1) * DAY + 1000, 'day');
  ok(s.earned === 7, '23 doors in a row earn 7 free skips');
  const r = L.apply(E, s, 24, T0 + 22 * DAY + 5000, 'skip');
  ok(L.stats(E, r, T0 + 22 * DAY + 6000).complete === false && L.stats(E, r, T0 + 22 * DAY + 6000).covered === 24, 'door 24 reserved on Dec 23: covered, but the grand prize waits for its day');
  ok(L.stats(E, r, T0 + 23 * DAY).complete === true, '... and is won on Dec 24 00:00');
  const s24 = L.apply(E, s, 24, T0 + 23 * DAY + 1000, 'day');
  ok(L.stats(E, s24, T0 + 23 * DAY + 2000).complete && s24.earned === 8 && L.earnedFor(E, s24) === 8, 'door 24 opened on its day: grand prize, 8 free skips (one per 3), never more');
  ok(L.check(E, s0, 24, T0 + 24 * DAY, 'day').reason === 'missed-needs-skip', 'Dec 25: door 24 can no longer be opened without a skip');
  ok(L.check(E, s0, 24, T0 + 30 * DAY, 'skip').reason === 'no-earned-skips' && L.skipTarget(E, s0, 24, T0 + 30 * DAY) === 'missed', 'Dec 31: missed doors are still recoverable with a skip');
  ok(L.check(E, s24, 1, Date.parse(E.end), 'skip').reason !== undefined && L.check(E, s0, 1, Date.parse(E.end), 'skip').reason === 'event-over', 'Jan 1 00:00: nothing more can be claimed');
}

(async () => {
  ok(CFG.xmasPublic === 'auto', 'config: xmasPublic is "auto" - the event switches itself on at its start');
  ok(E.start === '2026-12-01T00:00:00Z' && E.end === '2027-01-01T00:00:00Z' && E.advent.firstDoor === E.start, 'config: dates unchanged (1 Dec 00:00 UTC = 00:00 Lisbon, ends 1 Jan)');
  logic2();
  // the window the builds give tools/xmas_loader.js
  const win = require('child_process').execFileSync('python3', [path.join(ROOT, 'tools', 'xmas_live.py')]).toString().trim();
  // (season-p24: the decorations and Cabin are SHOWN to the end of Three Kings Day - config.js decorUntil; claims keep E.end)
  ok(win === '[' + T0 + ',' + T('2027-01-07T00:00:00Z') + ']', 'decorations window read from config.js: ' + win);
  ok(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').indexOf('XL=[' + T0 + ',') >= 0, 'the built index.html carries that window');
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    console.log('--- Nov 30 23:59 Lisbon: not live; then midnight with the page open');
    {
      const { ctx, p } = await open(b, { time: new Date('2026-11-30T23:59:00Z') });
      await p.waitForSelector('#sl-ev-banner', { timeout: 60000 }); await p.clock.runFor(1500);
      const a = await p.evaluate(() => ({ pub: SL_EVENTS.pub, live: SL_EVENTS.live, advent: !!SL_EVENTS.advent, ach: !!SL_EVENTS.seasonal, xm: !!window.XM, cls: document.documentElement.classList.contains('xm'), opener: !!SL_EVENTS.xmasOpener(), on: SL_EVENTS.xmasOn() }));
      ok(a.pub && !a.live && !a.on && !a.advent && !a.ach && !a.opener, 'public countdown only: nothing of the event is loaded or switched on');
      ok(!a.xm && !a.cls && p.xm.length === 0, 'no Christmas decorations, nothing fetched from christmas/');
      ok(p.ev.every((f) => PUB_OK.test(f)), 'only the countdown\'s own files fetched (' + p.ev.length + ')');
      ok(/Opens in/.test(await banner(p)) && !/Explore/.test(await banner(p)), 'banner: "Opens in", no Explore button');
      await shot(p, 'nov30-2359');
      // at zero SnakeList reopens itself straight into the Christmas opening: one reload, from the top of the page,
      // with the decorations written in from the page's first frame (Eduardo, 30 Nov 2026)
      let navs = 0; p.on('framenavigated', (f) => { if (f === p.mainFrame()) navs++; });
      const nav = p.waitForNavigation({ timeout: 90000 });
      await p.clock.runFor(61000); await nav;
      ok(await p.evaluate(() => !!window.XM && XM.live && document.documentElement.classList.contains('xm') && sessionStorage.getItem('sl-xmas-reopened') !== null), 'at 00:00 the page reopened itself (one reload) with the Christmas decorations from its start');
      await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
      ok(await p.evaluate(() => window.scrollY) < 50, 'it reopens at the top: the Christmas opening / cover');
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted(), null, { timeout: 60000 });
      await liveReady(p);
      await p.waitForFunction(() => window.XM && document.documentElement.classList.contains('xm'), null, { timeout: 20000 });
      await p.evaluate(() => { const h = document.getElementById('sl-hero'); if (h && !h.hidden) window.scrollBy(0, 400); });
      await p.clock.runFor(3000);
      ok(navs === 1, 'exactly one reload, and no further reloads (' + navs + ')');
      await p.clock.runFor(1500); await sleep(500);
      const z = await p.evaluate(() => ({ htmlDisplay: getComputedStyle(document.documentElement).display, live: SL_EVENTS.live, xmLive: XM.live, pill: !!document.querySelector('.xm-pill'), title: document.title, now: new Date(SL_EVENTS.time.now()).toISOString() }));
      ok(z.live && z.xmLive, 'at 00:00 the event switched itself on (trusted time ' + z.now + ') and the decorations loaded');
      ok(z.htmlDisplay === 'block', 'the page layout is untouched by going live (html display: ' + z.htmlDisplay + ')');
      ok(!z.pill && !/preview/i.test(z.title), 'the live event is not labelled a "preview" (no pill, title: ' + z.title + ')');
      const bt = await banner(p);
      ok(/Explore the Christmas event/.test(bt) && /Live now · door 1 open/.test(bt) && /Time until Christmas/.test(bt), 'banner: Explore the Christmas event · Live now · door 1 open · Time until Christmas');
      ok((await claim(p, 2, 'day')).reason === 'future' && (await claim(p, 24, 'day')).reason === 'future', 'nothing earlier than its day: doors 2 and 24 refused');
      ok((await claim(p, 3, 'skip')).reason === 'no-earned-skips', 'no free skips on day 1');
      const c1 = await claim(p, 1, 'day');
      ok(c1.ok, 'Day 1 claimable at 00:00');
      ok((await claim(p, 1, 'day')).reason === 'already-claimed', 'Day 1 can\'t be claimed twice');
      const s = await sum(p);
      ok(s.streak === 1 && s.nextSkip.have === 1 && s.nextSkip.left === 2 && s.skips.free === 0 && s.covered === 1 && s.recoverable.length === 0, 'summary: streak 1, 2 more to a free skip, no skips, nothing to recover');
      ok(s.reservable.length === 23 && s.skips.subscriber === false && s.skips.subCap === 10, 'summary: 23 days reservable (with a skip), not a subscriber, cap 10');
      await p.click('#sl-ev-banner'); await p.waitForSelector('#sl-ev-cd .sl-ev-cta');
      await p.click('#sl-ev-cd .sl-ev-cta'); await p.waitForSelector('#sl-ev-adv .sl-ev-door');
      ok(await p.evaluate(() => document.querySelector('#sl-ev-adv .sl-ev-door[data-day="1"]').classList.contains('is-claimed') && document.querySelector('#sl-ev-adv .sl-ev-door[data-day="2"]').classList.contains('is-locked')), 'the countdown\'s button opens the Advent Calendar: door 1 opened, door 2 locked');
      // (v6.65: the Plus page is the app's own #sl-plus-page now - its script is part of the page, so the page itself is read, not the whole body's text)
      ok(!/Preview test switch/.test(await p.evaluate(() => { SL_EVENTS.subscribe.open(); const pg = document.getElementById('sl-plus-page'); return pg && !pg.hidden ? pg.textContent : 'NO PLUS PAGE Preview test switch'; })), 'the public subscriber page has no preview TEST switch');
      await shot(p, 'dec1-0000-live');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- Dec 1 00:00 Lisbon: a fresh visit');
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-01T00:00:01Z'), wait: false });
      ok(await p.evaluate(() => !!window.XM && XM.live && document.documentElement.classList.contains('xm')), 'the decorations are in the page from its start (the opening is dressed too)');
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted(), null, { timeout: 60000 }); await liveReady(p);
      const s = await sum(p);
      ok(s.today === 1 && s.covered === 0 && s.recoverable.length === 0, 'day 1, nothing covered, nothing missed');
      ok(await p.evaluate(() => SL_EVENTS.advent.kind() === 'local'), 'signed out: kept on this device');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- device clock ahead (says Dec 1 01:00, server says Nov 30 22:00): nothing leaks');
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-01T01:00:00Z'), skew: -3 * 3600e3, wait: false });
      // the loader's early guess dresses the page; the server's time vetoes it with one reload
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted() && !window.XM, null, { timeout: 90000 }).catch(() => {});
      await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
      await p.evaluate(() => { const h = document.getElementById('sl-hero'); if (h && !h.hidden) window.scrollBy(0, 400); });
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted(), null, { timeout: 60000 }); await p.clock.runFor(3000);
      const a = await p.evaluate(() => ({ xm: !!window.XM, cls: document.documentElement.classList.contains('xm'), live: SL_EVENTS.live, advent: !!SL_EVENTS.advent, veto: sessionStorage.getItem('sl-xmas-veto'), skew: +localStorage.getItem('sl-ev-skew') }));
      ok(!a.xm && !a.cls && !a.live && !a.advent, 'after the server\'s time: no decorations, no event');
      ok(+a.veto === T0 && Math.abs(a.skew + 3 * 3600e3) < 5000, 'vetoed until the start; the clock difference is remembered for next time');
      ok((await banner(p)).indexOf('Opens in') >= 0, 'still the public countdown');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- device clock behind (says Nov 30 20:00, server says Dec 1 10:00): live anyway');
    {
      const { ctx, p } = await open(b, { time: new Date('2026-11-30T20:00:00Z'), skew: 14 * 3600e3 });
      await liveReady(p); await p.waitForFunction(() => !!window.XM, null, { timeout: 20000 });
      ok(await p.evaluate(() => SL_EVENTS.live && XM.live && SL_EVENTS.advent.summary().today === 1), 'live with the server\'s day (door 1)');
      ok((await claim(p, 1, 'day')).ok, 'door 1 claimable');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- Dec 3: the third in a row earns a free skip; double click; reload');
    {
      const seed = { [AKEY]: seedDoors({ 1: door(1), 2: door(2, 'day', { run: 2 }) }) };
      const { ctx, p } = await open(b, { time: new Date('2026-12-03T09:00:00Z'), seed });
      await liveReady(p);
      await p.evaluate(() => SL_EVENTS.advent.open()); await p.waitForSelector('#sl-ev-adv .sl-ev-door[data-day="3"].is-open');
      await p.dblclick('#sl-ev-adv .sl-ev-door[data-day="3"]'); await sleep(600);
      await p.click('#sl-ev-adv .sl-ev-door[data-day="3"]', { force: true }).catch(() => {}); await sleep(300);
      const s = await sum(p);
      ok(s.covered === 3 && s.skips.free === 1 && s.skips.freeEarned === 1, 'door 3 claimed once (double click + another click): 3 covered, exactly 1 free skip');
      ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sl-ev-advent:xmas2026:local')).earned) === 1, 'stored: 1 skip earned');
      ok(s.streak === 3 && s.nextSkip.have === 0 && s.nextSkip.left === 3, 'streak 3; the next free skip is 3 doors away');
      ok(await p.evaluate(() => document.querySelectorAll('.sl-ev-reveal').length) <= 1, 'one reveal at a time');
      await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
      await p.evaluate(() => { const h = document.getElementById('sl-hero'); if (h && !h.hidden) window.scrollBy(0, 400); });
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted(), null, { timeout: 60000 }); await liveReady(p);
      const r = await sum(p);
      ok(r.covered === 3 && r.skips.free === 1 && r.streak === 3, 'after a reload: the same 3 doors, 1 skip, streak 3');
      ok((await claim(p, 3, 'day')).reason === 'already-claimed', 'door 3 can\'t be claimed again after the reload');
      ok((await claim(p, 4, 'day')).reason === 'future', 'door 4 still locked');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- Dec 10: missed days, recover one, reserve a chosen future one');
    {
      const seed = { [AKEY]: seedDoors({ 1: door(1), 2: door(2, 'day', { run: 2 }), 3: door(3, 'day', { run: 3 }) }, { earned: 1 }) };
      const { ctx, p } = await open(b, { time: new Date('2026-12-10T12:00:00Z'), seed });
      await liveReady(p);
      let s = await sum(p);
      ok(s.today === 10 && s.recoverable.join() === '4,5,6,7,8,9' && s.streak === 0, 'missed days 4-9 are recoverable; the streak is broken (0)');
      ok((await claim(p, 10, 'day')).ok, 'today\'s door 10 claimed');
      ok((await claim(p, 4, 'skip')).ok, 'the free skip recovers door 4 (3 → 4 in a row; no new skip: one per 3)');
      s = await sum(p);
      ok(s.skips.free === 0 && s.skips.freeUsed === 1 && s.covered === 5 && s.recoverable.join() === '5,6,7,8,9', 'skip used: 0 left, 5-9 still recoverable');
      ok((await claim(p, 12, 'skip')).reason === 'no-earned-skips', 'no skip left to reserve door 12');
      ok((await claim(p, 5, 'sub')).reason === 'not-subscriber', 'subscriber skips refused without a verified subscription');
      await p.evaluate(() => localStorage.setItem('sl-ev-test-sub', '1'));
      ok(await p.evaluate(() => SL_EVENTS.isSubscriber() === false) && (await claim(p, 5, 'sub')).reason === 'not-subscriber', 'the preview\'s TEST switch does nothing for the public');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- Dec 24: the final door and the grand prize');
    {
      const doors = {}; for (let d = 1; d <= 23; d++) doors[d] = door(d, 'day', { run: d });
      const { ctx, p } = await open(b, { time: new Date('2026-12-24T08:00:00Z'), seed: { [AKEY]: seedDoors(doors, { earned: 7 }) } });
      await liveReady(p);
      await p.waitForFunction(() => /door 24 open/.test((document.getElementById('sl-ev-banner') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
      ok(/door 24 open/.test(await banner(p)) && /Time until Christmas/.test(await banner(p)), 'banner: door 24 open, counting to Christmas');
      ok(await p.evaluate(() => !SL_EVENTS.advent.summary().complete && !SL_EVENTS.advent.inventory().filter((x) => x.grand)[0].owned), 'no grand prize before door 24');
      ok((await claim(p, 24, 'day')).ok, 'door 24 claimed');
      await p.evaluate(() => SL_EVENTS.seasonal.evaluate()); await sleep(300);
      const e = await p.evaluate(() => ({ won: SL_EVENTS.advent.summary().complete, inv: SL_EVENTS.advent.inventory().filter((x) => x.grand)[0].owned, ach: SL_EVENTS.seasonal.earned(), skips: SL_EVENTS.advent.summary().skips.freeEarned }));
      ok(e.won && e.inv && e.ach['x-legend'] && e.ach['x-perfect'] && e.skips === 8, 'grand prize, Legendary + Perfect Advent achievements, 8 free skips');
      ok((await claim(p, 24, 'day')).reason === 'already-claimed', 'door 24 can\'t be claimed twice');
      // the countdown reaching Christmas with the page open
      await p.clock.setSystemTime(new Date('2026-12-24T23:59:58Z')); await p.evaluate(() => SL_EVENTS.time.sync()); await p.clock.runFor(1000);
      await p.clock.runFor(3000);
      const t = await banner(p);
      // (Eduardo, 25 Dec 2026: Christmas Day is a greeting with no clock - "The New Year countdown should start on December 26")
      ok(/Merry Christmas from SnakeList!/.test(t) && /New Year countdown starts tomorrow/.test(t) && !/\d+\s*:\s*\d+/.test(t.replace(/2026|2027/g, '')), 'at 00:00 on the 25th: the Christmas Day greeting, no clock (the New Year countdown starts on the 26th)');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- Dec 25 and Dec 26');
    for (const [when, greet] of [['2026-12-25T09:00:00Z', true], ['2026-12-26T09:00:00Z', false]]) {
      const doors = {}; for (let d = 1; d <= 6; d++) doors[d] = door(d, 'day', { run: d });
      const { ctx, p } = await open(b, { time: new Date(when), seed: { [AKEY]: seedDoors(doors, { earned: 2 }) } });
      await liveReady(p); await p.clock.runFor(1500);
      await p.waitForFunction(() => /Explore/.test((document.getElementById('sl-ev-banner') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
      const t = await banner(p), s = await sum(p);
      // (season-p24, Eduardo 24 Dec: from 26 December the box is the New Year countdown with its own identity - "Countdown to
      // 2027", "Time until midnight" - and the Christmas event moves to a compact row under it; the old "Live now" wording predates that)
      ok(greet ? /Merry Christmas from SnakeList!/.test(t) : (/Countdown to 2027/.test(t) && !/Merry/.test(t)), when.slice(0, 10) + ': ' + (greet ? 'the Christmas Day greeting' : 'the New Year countdown, no greeting'));
      ok((greet ? /New Year countdown starts tomorrow/ : /Time until midnight/).test(t) && !/-\d/.test(t), when.slice(0, 10) + (greet ? ': no clock on Christmas Day, the New Year countdown starts tomorrow' : ': counting to New Year, no negative numbers'));
      ok(s.recoverable.length === 18 && (await claim(p, 24, 'day')).reason === 'missed-needs-skip', when.slice(0, 10) + ': 18 missed doors recoverable with skips; door 24 no longer opens for free');
      ok((await claim(p, 7, 'skip')).ok && (await sum(p)).skips.free === 1, when.slice(0, 10) + ': a free skip recovers door 7');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- Dec 31: New Year stays a preview');
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z'), seed: { [AKEY]: seedDoors({ 1: door(1) }) } });
      await liveReady(p); await p.clock.runFor(1500);
      ok(await p.evaluate(() => !SL_EVENTS.newYear && !document.documentElement.classList.contains('sl-ny') && !document.querySelector('.sl-ny-card')), 'public: no New Year theme or card (newyear2027 is not public)');
      ok(/Countdown to 2027/.test(await banner(p)) && /Time until midnight/.test(await banner(p)), 'the box counts to New Year (midnight in the viewer\'s time zone; season-p24 New Year box since 26 Dec)');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- Jan 1 00:00 Lisbon (New Year preview on): midnight, then everything kept');
    {
      const doors = {}; for (let d = 1; d <= 6; d++) doors[d] = door(d, 'day', { run: d });
      const seed = { [AKEY]: seedDoors(doors, { earned: 2 }), 'sl-art-preview-newyear': '1', 'sl-ev-cursor-unlocks': JSON.stringify({ 'trail:lights': '2026-12-03T10:00:00.000Z' }) };
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T23:59:20Z'), seed });
      await p.waitForFunction(() => SL_EVENTS.newYear && document.querySelector('.sl-ny-card') && SL_EVENTS.seasonal, null, { timeout: 30000 });
      await p.evaluate(() => SL_EVENTS.seasonal.evaluate());
      const before = await p.evaluate(() => Object.keys(SL_EVENTS.seasonal.earned()).filter((k) => /^x-|^f-/.test(k)).sort().join());
      const dt = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display());
      await p.clock.runFor(Math.max(0, Math.round(dt)) + 1500); await sleep(300);
      ok(!!(await p.$('.sl-ny-cel')), 'midnight in Lisbon: the celebration plays');
      await p.click('.sl-ny-cel [data-x]'); await sleep(400);
      ok(!(await p.$('.sl-ny-cel')), 'and can be skipped');
      await p.evaluate(() => SL_EVENTS.seasonal.evaluate());
      const after = await p.evaluate(() => ({ ach: Object.keys(SL_EVENTS.seasonal.earned()).filter((k) => /^x-|^f-/.test(k)).sort().join(), covered: SL_EVENTS.advent.summary().covered, cur: JSON.parse(localStorage.getItem('sl-ev-cursor-unlocks') || '{}') }));
      ok(before.length > 0 && after.ach === before, 'Christmas achievements kept (' + after.ach + ')');
      ok(after.covered === 6 && after.cur['trail:lights'], 'Advent doors (6) and the earned cursor kept');
      ok((await claim(p, 7, 'skip')).reason === 'event-over', 'the calendar has closed');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    // (season-p24, Eduardo 24 Dec: Christmas stays available until Three Kings Day - the decorations now stay to 6 Jan, and the
    // box never disappears since v7.03 countdownAlways; on 1 January it says HAPPY NEW YEAR 2027!. Both old checks - "no
    // decorations", "no countdown banner" - predate those decisions)
    console.log('--- Jan 1 00:00:30, public: Christmas still shown, the box greets 2027, progress kept');
    {
      const doors = {}; for (let d = 1; d <= 6; d++) doors[d] = door(d, 'day', { run: d });
      const { ctx, p } = await open(b, { time: new Date('2027-01-01T00:00:30Z'), seed: { [AKEY]: seedDoors(doors, { earned: 2 }), 'sl-ev-ach': JSON.stringify({ 'x-first': '2026-12-01T10:00:00.000Z' }) } });
      await liveReady(p); await p.clock.runFor(1500);
      ok(await p.evaluate(() => !!window.XM && document.documentElement.classList.contains('xm')), 'the Christmas decorations are still shown on 1 January (to 6 January)');
      ok(await p.evaluate(() => /Happy New Year 2027!/.test((document.getElementById('sl-ev-banner') || {}).textContent || '')), 'the box says Happy New Year 2027! (no countdown)');
      ok(await p.evaluate(() => SL_EVENTS.advent.summary().covered === 6 && SL_EVENTS.seasonal.earned()['x-first']), 'doors and achievements are still there');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- signing in (fake account, in memory): local progress kept, account kept apart, subscriber bonus only when verified');
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-05T10:00:00Z'), seed: { [AKEY]: seedDoors({ 1: door(1), 2: door(2, 'day', { run: 2 }) }) } });
      await liveReady(p);
      await p.evaluate((src) => {
        const make = eval('(' + src + ')'); window.__db = make();
        window.firebase = window.firebase || {}; firebase.firestore = firebase.firestore || {}; firebase.firestore.FieldValue = { serverTimestamp: () => ({ __sv: 1 }) };
        window.__user = null; SL_FB.user = () => window.__user; SL_FB.load = () => Promise.resolve(window.__db);
      }, fakeFirestore.toString());
      await p.evaluate(() => { window.__user = { uid: 'test-uid', email: 'test@example.invalid' }; });
      await p.clock.runFor(2000); await p.waitForFunction(() => SL_EVENTS.advent.kind() === 'account', null, { timeout: 10000 });
      await p.clock.runFor(500);
      let s = await sum(p);
      ok(s.kind === 'account' && s.covered === 0, 'signed in: the account\'s own (empty) calendar');
      ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sl-ev-advent:xmas2026:local')).doors[2] != null), 'the 2 doors opened signed out are still on this device (never deleted)');
      ok((await claim(p, 5, 'day')).ok, 'door 5 claimed to the (fake) account');
      ok(await p.evaluate(() => { const d = window.__db.__store['eventProgress/test-uid/events/xmas2026/doors/5']; return d && d.bonus === false && d.via === 'day'; }), 'stored without the subscriber bonus (no subscription)');
      // a verified subscription (server-written customers/{uid}/subscriptions)
      await p.evaluate(() => window.__db.doc('customers/test-uid/subscriptions/s1').set({ status: 'active' }));
      await p.clock.runFor(800);
      ok(await p.evaluate(() => SL_EVENTS.isSubscriber() && SL_EVENTS.advent.summary().skips.subscriber), 'an active subscription in the account is recognised once live');
      ok((await claim(p, 4, 'sub')).ok, 'a subscriber skip recovers door 4');
      ok(await p.evaluate(() => { const d = window.__db.__store['eventProgress/test-uid/events/xmas2026/doors/4']; return d && d.bonus === true && d.via === 'sub'; }), '... with its subscriber bonus kept');
      s = await sum(p);
      ok(s.skips.subUsed === 1 && s.skips.sub === 9 && s.covered === 2, 'summary: 1 of 10 subscriber skips used, 9 left');
      ok((await claim(p, 5, 'day')).reason === 'already-claimed', 'no duplicates in the account');
      await p.evaluate(() => { window.__user = null; }); await p.clock.runFor(2000);
      await p.waitForFunction(() => SL_EVENTS.advent.kind() === 'local', null, { timeout: 10000 });
      ok((await sum(p)).covered === 2, 'signed out again: this device\'s own 2 doors are back');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    console.log('--- ?christmas=off during the event: decorations off for this tab, the event still works');
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-05T10:00:00Z'), query: '?christmas=off' });
      await liveReady(p); await p.clock.runFor(2000);
      // (season-p24: events/festival-logos.js reads christmas/xmas.js as TEXT to borrow the real Santa-hat drawing for the logo
      // (R58) - nothing of it runs; the decorations themselves (xmas.css, XM) must stay off)
      ok(await p.evaluate(() => !window.XM && SL_EVENTS.live && SL_EVENTS.advent) && p.xm.every((f) => f === '/christmas/xmas.js') && !p.xm.some((f) => /xmas\.css$/.test(f)), 'no decorations loaded (' + p.xm.join(', ') + ' read only for the logo\'s hat); the Advent Calendar is there');
      ok(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(passes + ' passed, ' + fails + ' failed');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
