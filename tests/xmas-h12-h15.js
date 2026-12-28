// Christmas H14/H15 (5 Dec 2026): no reward is ever given twice, and the Christmas tasks live in one predictable place.
//  - the Advent "what to do now" card: double click opens today's door once; a refresh keeps it; two tabs never write
//    an old calendar over a newer one (events/advent.js claim() reads the device copy again first)
//  - the Cabin's Christmas tasks: switching account on this device never copies the previous account's tasks/presents;
//    a finished game's progress counts once (SL_XMAS_TASKS.found / XM.cabin.mark); doors whose tasks arrived before
//    the Christmas games keep their old tasks (progress kept), new doors bring games
//  - no "N new Christmas tasks" pop-up after opening a door; the Tasks panel opens from the Advent card
// Run: python3 build-site.py && python3 tools/build-christmas.py, then  node tests/xmas-h12-h15.js
// Like tests/christmas-r4.js it serves the repo from disk (page.route) and follows a fake clock.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const DAY = 864e5, T0 = Date.parse('2026-12-01T00:00:00Z'), NOW = T0 + 4 * DAY + 3600e3;   // 5 December, 01:00 UTC
const AKEY = 'sl-ev-advent:xmas2026:local', CKEY = 'sl-xmas-cabin-state';
const door = (d) => ({ at: T0 + (d - 1) * DAY + 3600e3, via: 'day', run: d, ahead: 0, bonus: false });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function page(ctx, seed) {
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await p.addInitScript((seed) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (seed && !localStorage.getItem('xt-seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); localStorage.setItem('xt-seeded', '1'); }
    window.__xtToasts = [];
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.textContent) window.__xtToasts.push(n.textContent.slice(0, 200)); }))).observe(document, { childList: true, subtree: true });
  }, seed || null);
  await p.clock.install({ time: NOW });
  await p.goto(HOST + 'index.html?preview=events&christmas', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent && SL_EVENTS.time.trusted() && window.XM && XM.cabin && window.SL_XMAS_TASKS, null, { timeout: 40000 });
  await p.waitForTimeout(1500);
  return p;
}
async function context(b) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) return r.fulfill({ status: 200, headers: { Date: new Date(NOW + 5000).toUTCString(), 'Cache-Control': 'no-store' }, body: '' });
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  return ctx;
}
const advState = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), AKEY);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const seed = { [AKEY]: JSON.stringify({ doors: { 1: door(1), 2: door(2), 3: door(3) }, earned: 1, earnedUsed: 0, subUsed: 0 }) };

  /* 1. the "what to do now" card: today's door, opened once */
  let ctx = await context(b);
  let p = await page(ctx, seed);
  await p.evaluate(() => SL_EVENTS.advent.open());
  await p.waitForSelector('.sl-ev-next [data-act="open-today"]', { timeout: 10000 });
  const card = await p.textContent('.sl-ev-next');
  ok(/Door 5 is ready to open/.test(card), 'the Advent card says which door can be opened now (door 5)');
  ok(/Door 6 opens in/.test(card), 'it says when the next door opens');
  ok(/missed day/.test(card), 'it points out the missed day a skip can recover');
  ok(await p.locator('.sl-ev-door.is-locked .when').count() >= 15, 'every coming door shows its date (why it is locked)');
  await p.dblclick('.sl-ev-next [data-act="open-today"]');
  await p.waitForTimeout(1500);
  let st = await advState(p);
  ok(st.doors && st.doors[5] && Object.keys(st.doors).length === 4, 'a double click opens door 5 exactly once');
  ok(await p.locator('.sl-ev-rv-card').count() <= 1, 'only one reward reveal is shown');
  const nags = await p.evaluate(() => window.__xtToasts.filter((t) => /new Christmas task/i.test(t)));
  ok(nags.length === 0, 'no "N new Christmas tasks" pop-up comes up behind the door\'s reward');
  // a second claim of the same door (another click, a script) is refused
  const again = await p.evaluate(() => SL_EVENTS.advent.claim(5, 'day').then(() => 'ok', (e) => e.reason));
  ok(again === 'already-claimed', 'claiming door 5 again is refused (already-claimed)');
  await p.reload({ waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent && SL_EVENTS.time.trusted(), null, { timeout: 40000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => SL_EVENTS.advent.open());
  await p.waitForSelector('.sl-ev-next', { timeout: 10000 });
  ok(/Today's door is opened/.test(await p.textContent('.sl-ev-next')) && !(await p.locator('.sl-ev-next [data-act="open-today"]').count()), 'after a refresh the card says today\'s door is opened (no second Open button)');
  ok(Object.keys((await advState(p)).doors).length === 4, 'the refresh kept exactly the same doors');
  ok(p.errs.length === 0, 'no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
  await ctx.close();

  /* 2. two tabs: a stale tab never writes an old calendar over a newer one */
  ctx = await context(b);
  const a = await page(ctx, seed), c = await page(ctx, null);
  const r1 = await a.evaluate(() => SL_EVENTS.advent.claim(5, 'day').then(() => 'ok', (e) => e.reason));
  const r2 = await c.evaluate(() => SL_EVENTS.advent.claim(4, 'skip').then(() => 'ok', (e) => e.reason));
  await sleep(1500);   // nothing writes an older copy back a moment later
  st = await advState(a);
  ok(r1 === 'ok' && r2 === 'ok', 'tab A opens door 5, tab B recovers door 4 with a skip');
  ok(st.doors[4] && st.doors[5] && st.earnedUsed === 1, 'both doors are kept and the skip is counted once (tabs never overwrite each other)');
  const r3 = await c.evaluate(() => SL_EVENTS.advent.claim(5, 'day').then(() => 'ok', (e) => e.reason));
  ok(r3 === 'already-claimed', 'tab B cannot open door 5 a second time');
  await ctx.close();

  /* 3. the Christmas tasks: account switch, counting once, old progress kept */
  const legacy = { done: { 'd3-logs': 1 }, opened: {}, unlocked: {}, species: [], daily: { 3: { at: NOW - DAY, b: {} } }, cnt: {} };
  ctx = await context(b);
  p = await page(ctx, { [CKEY]: JSON.stringify(legacy) });
  const ids = await p.evaluate(() => XM.cabin.allTasks().map((t) => t.id));
  ok(ids.some((i) => /^d3-/.test(i)) && !ids.some((i) => /^d3-g-/.test(i)), 'a door whose tasks arrived before the games keeps its old tasks (progress kept)');
  ok(ids.filter((i) => /^c-/.test(i)).length === 4, 'four Christmas games are there from the start');
  ok(await p.evaluate(() => XM.cabin.state().done['d3-logs'] === 1), 'a task finished before the update stays finished');
  // finding a hidden thing counts once, however often it is reported
  const k = await p.evaluate(() => SL_XMAS_TASKS.content('c-hunt', 'hunt').items[0].k);
  const f1 = await p.evaluate((k) => SL_XMAS_TASKS.found('c-hunt:' + k), k), f2 = await p.evaluate((k) => SL_XMAS_TASKS.found('c-hunt:' + k), k);
  ok(f1 === true && f2 === false, 'SL_XMAS_TASKS.found() counts a find once (a second report is ignored)');
  // the Tasks panel opens from the Advent card (one home for the tasks), no pop-up by itself
  await p.evaluate(() => SL_EVENTS.advent.open());
  await p.waitForSelector('.sl-ev-next [data-act="tasks"]', { timeout: 10000 });
  await p.click('.sl-ev-next [data-act="tasks"]');
  await p.waitForTimeout(800);
  ok(await p.evaluate(() => SL_XMAS_TASKS.isOpen()), 'the Advent card\'s "Christmas tasks" row opens the Christmas Tasks panel');
  // switching to another account (no reload): its own Cabin, never the previous account's
  await p.evaluate((ck) => { localStorage.setItem(ck, JSON.stringify({ done: {}, opened: {}, unlocked: {}, species: [], daily: {}, cnt: {} })); localStorage.setItem('sl-acct-cur', 'acct-b'); document.dispatchEvent(new Event('sl-account-changed')); }, CKEY);
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => !XM.cabin.state().done['d3-logs']), 'after switching account the Cabin shows the new account\'s tasks only');
  await p.evaluate(() => XM.cabin.mark('g:test', 1));
  const saved = await p.evaluate((ck) => JSON.parse(localStorage.getItem(ck)), CKEY);
  ok(!saved.done['d3-logs'] && !(saved.cnt || {})['h:c-hunt:' + k], 'the new account\'s copy never gets the previous account\'s finished tasks or finds');
  ok(p.errs.length === 0, 'no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
  await ctx.close();

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
