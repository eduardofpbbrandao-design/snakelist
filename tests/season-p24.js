// season-p24: Christmas -> New Year 2027 -> Three Kings Day (events/countdown.js EV.seasonStage / season boxes,
// events/season.js moments, events/config.js decorUntil). Simulated time only: Playwright's clock + a "server" Date
// header that follows it (the countdown trusts only the server's time) and timezoneId (the visitor's zone; the season's
// midnights are the visitor's own, = Europe/Lisbon for a visitor in Portugal). Throw-away browser contexts; nothing
// reaches Firebase. Run: node tests/season-p24.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
const L = require(path.join(ROOT, 'events', 'advent-logic.js')), CFG = require(path.join(ROOT, 'events', 'config.js'));
const X = CFG.events.filter((e) => e.id === 'xmas2026')[0];
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const T = (s) => Date.parse(s);
async function reload(p) { await p.clock.resume(); await p.reload({ waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => window.__introDone, null, { timeout: 200000 }); await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted(), null, { timeout: 120000 }); const n = await p.evaluate(() => Date.now()); await p.clock.pauseAt(new Date(n + 20000)); }
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 860 }, timezoneId: o.tz || 'Europe/Lisbon', reducedMotion: o.reduced ? 'reduce' : 'no-preference' }, o.ctx || {}));
  const p = await ctx.newPage(); p.errs = []; p.navs = 0; p.ev = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  p.on('load', () => { p.navs++; });   // (real page loads only - history.replaceState / hash changes are not reloads)
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    if (u.pathname.startsWith('/events/')) p.ev.push(u.pathname);
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((seed) => {
    if (sessionStorage.getItem('seeded')) return;
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    localStorage.setItem('sl-xmas-welcome-seen:xmas2026', '1'), localStorage.setItem('sl-ann:xmas-extended-2027', '1');
    if (seed) Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k]));
    sessionStorage.setItem('seeded', '1');
  }, o.seed || null);
  // the page loads with the clock running from a few minutes before the moment (a loaded machine can take minutes), then
  // the clock is stopped exactly at o.time and moved on by hand (p.clock.runFor), so every boundary is exact
  await p.clock.install({ time: new Date(T(o.time) - (o.lead || 420000)) });
  await p.goto(HOST + 'index.html' + (o.query || ''), { waitUntil: 'load', timeout: 240000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 200000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted(), null, { timeout: 120000 });
  await p.waitForSelector('#sl-ev-banner', { timeout: 120000 });
  const at = await p.evaluate(() => Date.now());
  if (o.pre) await p.evaluate(o.pre);
  if (at < T(o.time)) await p.clock.pauseAt(new Date(o.time)); else { console.log('  (note: loading took longer than the lead; clock at ' + new Date(at).toISOString() + ')'); await p.clock.pauseAt(new Date(at + 20000)); }
  await p.clock.runFor(1500);
  p.navs = 0;
  return { ctx, p };
}
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
const box = (p) => p.evaluate(() => { const b = document.getElementById('sl-ev-banner'); return b ? { t: b.textContent.replace(/\s+/g, ' '), cls: b.className, season: document.documentElement.getAttribute('data-sl-season') || '' } : null; });
const ov = (p) => p.evaluate(() => { const o = document.querySelector('.sn-ov:not(.sn-out)'); return o ? { cls: o.className, text: o.querySelector('.sn-c').textContent.replace(/\s+/g, ' '), n: SL_SEASON.current() ? SL_SEASON.current().count() : 0 } : null; });
const ten = (p) => p.evaluate(() => { const t = document.querySelector('.sn-ten'); return t ? { cls: t.className, text: t.textContent } : null; });
const genericTen = (p) => p.evaluate(() => !!document.querySelector('.sl-ev-ten'));
const seen = (p, k) => p.evaluate((k) => localStorage.getItem('sl-season:seen:' + k), k);
// the digits the box shows, as numbers (never negative)
const digits = (p) => p.evaluate(() => [].map.call(document.querySelectorAll('#sl-ev-banner .sl-ev-g .sl-ev-num'), (n) => n.textContent.replace(/\D/g, '')));
async function waitFor(p, fn, arg, maxMs, step) { for (let t = 0; t < maxMs; t += step || 500) { if (await p.evaluate(fn, arg)) return true; await p.clock.runFor(step || 500); } return !!(await p.evaluate(fn, arg)); }

/* ---------------------------------------------------------------- the rules alone (no browser) --- */
function rules() {
  ok(X.end === '2027-01-01T00:00:00Z' && X.advent.recoverUntil === '2027-01-01T00:00:00Z', 'config: the event end and Advent recovery keep 1 January (nothing more claimable after it)');
  ok(X.decorUntil === '2027-01-07T00:00:00Z', 'config: the Christmas decorations and Cabin are shown to the end of 6 January (decorUntil)');
  const win = require('child_process').execFileSync('python3', [path.join(ROOT, 'tools', 'xmas_live.py')]).toString().trim();
  ok(win === '[' + T('2026-12-01T00:00:00Z') + ',' + T('2027-01-07T00:00:00Z') + ']', 'decorations window read from config.js: ' + win);
  ok(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').indexOf('XL=[' + T('2026-12-01T00:00:00Z') + ',' + T('2027-01-07T00:00:00Z') + ']') >= 0, 'the built index.html carries that window');
  const s0 = L.empty();
  ok(L.check(X, s0, 24, T('2027-01-01T00:00:00Z'), 'skip').reason === 'event-over' && L.check(X, s0, 3, T('2027-01-05T12:00:00Z'), 'skip').reason === 'event-over', 'Advent: no claims on 1-6 January (event over) - Christmas is only SHOWN longer');
  ok(L.check(X, s0, 24, T('2026-12-31T12:00:00Z'), 'skip').reason === 'no-earned-skips', 'Advent: on 31 December a missed door is still recoverable with a skip (unchanged rule)');
  // the stage table for this and future years (the countdown.js function, with Lisbon = UTC in winter)
  const src = fs.readFileSync(path.join(ROOT, 'events', 'countdown.js'), 'utf8');
  const fnSrc = src.match(/  function wall\(y, md\)[\s\S]*?\n  \};\n/)[0];
  const EV = { time: { display: () => Date.now() }, wallMs: (x) => Date.parse(x) }, HR = 36e5;
  eval(fnSrc);
  [['2026-12-24T23:59:50Z', 'xmas-countdown'], ['2026-12-25T00:00:00Z', 'xmas-day'], ['2026-12-26T00:00:00Z', 'ny-countdown'], ['2026-12-31T23:59:50Z', 'ny-countdown'],
    ['2027-01-01T00:00:00Z', 'ny-day'], ['2027-01-02T00:00:00Z', 'kings-countdown'], ['2027-01-06T00:00:00Z', 'kings-day'], ['2027-01-07T00:00:00Z', 'after'],
    ['2027-12-26T00:00:00Z', 'ny-countdown'], ['2028-01-01T08:00:00Z', 'ny-day'], ['2028-01-06T23:59:59Z', 'kings-day'], ['2028-01-07T00:00:00Z', 'after']].forEach(([t, e]) => {
    const r = EV.seasonStage(T(t)); ok(r.stage === e, 'stage at ' + t + ' (Lisbon): ' + r.stage + (r.year ? ' (year ' + r.year + ')' : ''));
  });
}

(async () => {
  rules();
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const run = async (name, f) => { console.log('--- ' + name); try { await f(); } catch (e) { ok(false, name + ': ' + e.message.split('\n')[0]); } };
  try {
    await run('Dec 24 23:59:50 -> 25 Dec 00:00: the final Christmas 10 s, MERRY CHRISTMAS!, no fireworks', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-24T23:59:47Z' });
      ok(await waitFor(p, () => !!document.querySelector('.sn-ten.sn-k-xmas'), null, 9000, 250), 'the season final ten (Christmas) shows');
      const t = await ten(p); ok(t && /Seconds to Christmas Day/.test(t.text) && !(await genericTen(p)), 'its words: "' + (t && t.text) + '"; the old generic 10...1 stands aside');
      await shot(p, 'xmas-ten');
      ok(await waitFor(p, () => !!document.querySelector('.sn-ov.sn-k-xmas'), null, 14000, 250), 'at zero: the Christmas moment');
      await p.clock.runFor(3000);
      const o = await ov(p);
      ok(o && /Merry Christmas!/.test(o.text) && await p.evaluate(() => { const e = SL_SEASON.current().engine; return !e || (e.rockets.length === 0 && e.sparks.length === 0 && e.flakes.length > 0); }), 'MERRY CHRISTMAS! with snow, no fireworks (' + (o && o.text) + ')');
      await shot(p, 'xmas-zero');
      const bx = await box(p); ok(/Merry Christmas from SnakeList!/.test(bx.t) && bx.season === 'xmas-day', 'the box: the Christmas Day greeting, stage xmas-day');
      ok(p.navs === 0 && !p.errs.length, 'no reload, no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    await run('25 Dec 23:59:57 -> 26 Dec 00:00: the New Year countdown takes over (no reload, no celebration)', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-25T23:59:57Z' });
      await p.clock.runFor(5000);
      const bx = await box(p);
      ok(/Countdown to 2027/.test(bx.t) && /sl-ev-t-newyear/.test(bx.cls) && bx.season === 'ny-countdown', 'the box: COUNTDOWN TO 2027, New Year identity');
      ok(/Christmas Cabin/.test(bx.t + (await p.evaluate(() => (document.querySelector('.sl-ev-xnav') || {}).textContent || ''))), 'the compact Christmas link (Cabin / Advent) is under it');
      const d = await digits(p); ok(d.length === 4 && d.every((x) => +x >= 0) && +d[0] === 5, 'digits ' + d.join(':') + ' (5 days, never negative)');
      ok(!(await ov(p)) && !(await ten(p)), 'no celebration at this midnight');
      ok(p.navs === 0 && !p.errs.length, 'no reload, no page errors');
      await shot(p, 'dec26'); await ctx.close();
    });
    await run('31 Dec 23:59:50 -> 1 Jan 00:00: final New Year 10 s, 2026 -> 2027, HAPPY NEW YEAR 2027!', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-31T23:59:47Z' });
      ok(await waitFor(p, () => !!document.querySelector('.sn-ten.sn-k-newyear'), null, 9000, 250), 'the New Year final ten shows');
      const t = await ten(p); ok(/Seconds to 2027/.test(t.text), 'its words: "' + t.text + '"');
      await shot(p, 'ny-ten');
      ok(await waitFor(p, () => !!document.querySelector('.sn-ov.sn-k-newyear'), null, 14000, 250), 'at zero: the New Year celebration');
      ok(await seen(p, 'newyear2027') !== null, 'remembered on this device as soon as it plays');
      await p.clock.runFor(4000);
      let o = await ov(p);
      const yr = await p.evaluate(() => [].map.call(document.querySelectorAll('.sn-year .sn-d'), (d) => d.classList.contains('sn-last') ? [].filter.call(d.querySelectorAll('i'), (i) => +getComputedStyle(i).opacity > 0.5).map((i) => i.textContent).join('') : d.textContent).join(''));
      ok(o && /sn-swap/.test(o.cls) && yr === '2027', 'the year has turned to 2027 (on screen: ' + yr + ')');
      ok(o.n > 0 && o.n <= 900, 'fireworks running, capped (' + o.n + ' particles)');
      await p.clock.runFor(5000); o = await ov(p);
      ok(o && /Happy New Year/i.test(o.text) && /sn-greet-in/.test(o.cls), 'HAPPY NEW YEAR 2027!');
      await shot(p, 'ny-zero');
      await p.clock.runFor(14000);
      ok(!(await ov(p)), 'it ends by itself and the page is back');
      const bx = await box(p); ok(/Happy New Year 2027!/.test(bx.t) && bx.season === 'ny-day' && !/Days/.test(bx.t), 'the box: HAPPY NEW YEAR 2027! instead of a countdown');
      ok(p.navs === 0 && !p.errs.length, 'no reload, no page errors ' + p.errs.join(' | '));
      await reload(p);
      await p.clock.runFor(8000);
      ok(!(await ov(p)), 'after a refresh it does not play again');
      ok(await p.evaluate(() => !!document.querySelector('[data-xnav="replay"]')), 'a "Replay the celebration" button is there');
      await p.click('[data-xnav="replay"]'); await p.clock.runFor(2500);
      ok(!!(await ov(p)), 'Replay plays it again, by choice');
      await p.click('.sn-skip'); await p.clock.runFor(1500);
      ok(!(await ov(p)), 'Skip ends it at once');
      await ctx.close();
    });
    for (const [hh, opt] of [['00:01', {}], ['09:00', { skip: true }], ['14:00', { finish: true }], ['20:00', { phone: true }]]) {
      await run('1 Jan ' + hh + ' Lisbon: a visitor who wasn\'t here at midnight gets the celebration once' + (opt.phone ? ' (phone)' : ''), async () => {
        const { ctx, p } = await open(b, { time: '2027-01-01T' + hh + ':00Z', ctx: opt.phone ? PHONE : null });
        ok(await waitFor(p, () => !!document.querySelector('.sn-ov.sn-k-newyear'), null, 15000, 500), 'it starts by itself after the opening');
        const o = await ov(p); ok(!/sn-from-mid/.test(o.cls), 'the full piece (from the midnight sky and 2026)');
        if (opt.phone) { await p.clock.runFor(14000); await shot(p, 'ny-visit-phone'); const r = await p.evaluate(() => { const y = document.querySelector('.sn-year').getBoundingClientRect(), s = document.querySelector('.sn-skip').getBoundingClientRect(); return { yl: y.left, yr: y.right, w: innerWidth, sh: s.height, st: s.top }; }); ok(r.yl >= -2 && r.yr <= r.w + 2 && r.sh >= 40 && r.st >= 0, 'phone: the year fits the screen, Skip is a full-size target'); }
        if (opt.skip) { await p.clock.runFor(3000); await p.click('.sn-skip'); await p.clock.runFor(1500); ok(!(await ov(p)) && await seen(p, 'newyear2027') === 'skipped', 'Skip: gone at once, remembered as skipped'); }
        if (opt.finish) { await p.clock.runFor(26000); ok(!(await ov(p)) && await seen(p, 'newyear2027') === 'done', 'it finished and is remembered as done'); }
        if (!opt.phone) {
          await reload(p);
          await p.clock.runFor(10000);
          ok(!(await ov(p)) || (await ov(p)).cls.indexOf('sn-out') >= 0, 'refresh: not played again');
        }
        ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
        await ctx.close();
      });
    }
    await run('1 Jan, reduced motion: a calm still version', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-01T11:00:00Z', reduced: true });
      ok(await waitFor(p, () => !!document.querySelector('.sn-ov'), null, 15000, 500), 'it still comes once');
      await p.clock.runFor(4000);
      const o = await ov(p); ok(o && /sn-still/.test(o.cls) && o.n === 0, 'still frames: no fireworks, no particles, no camera');
      await shot(p, 'ny-reduced');
      await p.clock.runFor(8000); ok(!(await ov(p)), 'and it ends by itself');
      await ctx.close();
    });
    await run('1 Jan, on the map: never interrupts - waits until the visitor leaves the map', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-01T16:00:00Z', pre: () => { const t = document.getElementById('tab-map'); if (t) t.classList.add('active'); } });
      await p.clock.runFor(4000);
      // (the map click itself is another helper's area; the test just marks the map tab active, as the app does)
      const before = await ov(p); if (before) await p.click('.sn-skip').catch(() => {});
      ok(!before || /sn-out/.test(before.cls), 'nothing over the map');
      await p.evaluate(() => { const t = document.getElementById('tab-map'); if (t) t.classList.remove('active'); });
      ok(await waitFor(p, () => !!document.querySelector('.sn-ov'), null, 6000, 500), 'it comes once the map is left');
      await ctx.close();
    });
    await run('1 Jan 23:59:57 -> 2 Jan 00:00: the Three Kings countdown; Christmas still open', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-01T23:59:57Z', seed: { 'sl-season:seen:newyear2027': 'done' } });
      await p.clock.runFor(5000);
      const bx = await box(p); ok(/Countdown to Three Kings Day/.test(bx.t) && /sl-ev-t-kings/.test(bx.cls) && bx.season === 'kings-countdown', 'the box: Countdown to Three Kings Day');
      const d = await digits(p); ok(+d[0] === 3 && +d[1] === 23 && d.every((x) => +x >= 0), 'digits ' + d.join(':') + ' (just under 4 days to 6 Jan 00:00)');
      ok(await p.evaluate(() => !!window.XM && !!XM.cabin), 'the Christmas Cabin is still there');
      ok(!(await ov(p)), 'no celebration at this midnight');
      await shot(p, 'kings-countdown'); await ctx.close();
    });
    await run('5 Jan 23:59:50 -> 6 Jan 00:00: Three Kings final 10 s, the star, HAPPY THREE KINGS DAY!', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-05T23:59:47Z', seed: { 'sl-season:seen:newyear2027': 'done' } });
      ok(await waitFor(p, () => !!document.querySelector('.sn-ten.sn-k-kings'), null, 9000, 250), 'the Three Kings final ten shows');
      ok(await waitFor(p, () => !!document.querySelector('.sn-ov.sn-k-kings'), null, 14000, 250), 'at zero: the Three Kings moment');
      await p.clock.runFor(4500);
      const o = await ov(p); ok(o && /Happy Three Kings Day!/.test(o.text), 'HAPPY THREE KINGS DAY! (' + (o && o.text) + ')');
      await shot(p, 'kings-zero');
      await p.clock.runFor(10000);
      const bx = await box(p); ok(/Happy Three Kings Day!/.test(bx.t) && bx.season === 'kings-day', 'the box: Happy Three Kings Day! - the last day of Christmas');
      ok(await p.evaluate(() => !!window.XM && !!XM.cabin), 'Christmas (the Cabin) is still open on 6 January');
      ok(p.navs === 0 && !p.errs.length, 'no reload, no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    await run('6 Jan 23:59:57 -> 7 Jan 00:00: normal SnakeList; the Christmas event is an archive', async () => {
      // (28 Dec, season-ann-p28: since 6 Jan has its own once-per-visitor Three Kings Day moment, the page - loaded 7 minutes before
      // midnight - would play it; this visitor has already had it)
      const { ctx, p } = await open(b, { time: '2027-01-06T23:59:57Z', seed: { 'sl-season:seen:newyear2027': 'done', 'sl-season:seen:kings2027': 'done' } });
      await p.clock.runFor(5000);
      const bx = await box(p); ok(/Christmas 2027/.test(bx.t) && bx.season === 'after' && !/sl-ev-t-kings/.test(bx.cls), 'the box counts to Christmas 2027 again (as since v7.03)');
      ok(!(await ov(p)) && !(await ten(p)), 'no celebration, nothing stacked');
      await ctx.close();
      const r = await open(b, { time: '2027-01-07T10:00:00Z' });
      ok(await r.p.evaluate(() => !window.XM), '7 January, a new visit: the Christmas decorations and Cabin are no longer loaded');
      await r.ctx.close();
    });
    await run('Lisbon vs the visitor\'s own zone: a visitor in New York', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-01T03:00:00Z', tz: 'America/New_York' });
      const bx = await box(p); ok(bx.season === 'ny-countdown' && /Countdown to 2027/.test(bx.t), 'at 03:00 Lisbon on 1 Jan (22:00 on 31 Dec in New York) it is still New Year\'s Eve for them: the box counts to THEIR midnight');
      const d = await digits(p); ok(+d[0] === 0 && +d[1] === 1 && +d[2] === 59, 'digits ' + d.join(':') + ' = just under 2 hours to midnight in New York');
      await ctx.close();
    });
    await run('the season preview never touches real progress', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-28T12:00:00Z', query: '?season-preview=ny-day' });
      const before = await p.evaluate(() => Object.keys(localStorage).sort().join('|'));
      ok(await waitFor(p, () => !!document.querySelector('.sn-pvbar'), null, 8000, 500), 'the preview bar is there');
      ok(await waitFor(p, () => !!document.querySelector('.sn-ov.sn-pv'), null, 12000, 500), 'the 1 January celebration plays in the preview, labelled');
      await p.clock.runFor(3000); await p.click('.sn-skip'); await p.clock.runFor(1000);
      const after = await p.evaluate(() => Object.keys(localStorage).sort().join('|'));
      ok(!/sl-season:/.test(after) && await p.evaluate(() => !!sessionStorage.getItem('sl-season-pv:seen:newyear2027')), 'nothing in localStorage (only sessionStorage sl-season-pv:*)');
      ok(before === after, 'localStorage unchanged by the preview');
      ok(await p.evaluate(() => SL_EVENTS.time.now() < Date.parse('2027-01-01T00:00:00Z')), 'the trusted time stays real (only the display pretends)');
      for (const s of ['xmas-ten', 'ny-countdown', 'kings-countdown', 'xmas-ending']) { await p.selectOption('.sn-pvbar select', s); await p.clock.runFor(2500); }
      ok((await box(p)).season === 'after', 'stages can be switched (Christmas ending)');
      await shot(p, 'preview'); await ctx.close();
    });
  } finally { await b.close(); }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
