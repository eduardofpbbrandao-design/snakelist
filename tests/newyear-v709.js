// v7.09 - the public New Year moment (events/ny-live.js + ny-live.css, fetched by events/festival-logos.js only on the
// New Year logo's days, events/festival-dates.js: 31 Dec - 2 Jan, Lisbon) and the New Year logo (richer party hat +
// a small "2027" by the wordmark). Checks:
//  - date switching: 26 Dec Christmas (Santa hat, no New Year file fetched), 31 Dec + 1-2 Jan New Year, 3 Jan normal
//  - logo per date: the "2027" only on New Year days; the party hat shows; Christmas keeps its Santa hat
//  - midnight with the page open: fireworks start at local midnight, capped particles, stop by themselves, canvas removed,
//    the card closes itself, remembered (a reload does not replay); first visit on 1 Jan plays once
//  - reduced motion: no canvas at all, just the card; Escape stops everything
//  - phone width 390: no horizontal overflow, the card fits and its close button is a real tap target and works
//  - the ?logo-date=YYYY-MM-DDTHH:MM:SS test override on a real clock reaches midnight and plays
//  - no page errors anywhere
// Run: python3 build-site.py, then  node tests/newyear-v709.js
// Like tests/festival-logos.js it serves the repo from disk (page.route) and follows a fake clock.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const allErrs = [];

async function open(b, o) {
  const mob = o.vp && o.vp.width < 600;
  const ctx = await b.newContext({ viewport: o.vp || { width: 1366, height: 900 }, isMobile: !!mob, hasTouch: !!mob, timezoneId: o.tz || 'Europe/Lisbon', deviceScaleFactor: 1,
    colorScheme: o.theme === 'dark' ? 'dark' : 'light', reducedMotion: o.reduce ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => { p.errs.push(e.message); allErrs.push((o.name || '') + ': ' + e.message); }); p.on('dialog', (d) => d.dismiss());
  p.fetched = [];
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time') || r.request().method() === 'HEAD') { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString() }, body: '' }); }
    p.fetched.push(u.pathname);
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((a) => {
    if (sessionStorage.getItem('t-init')) return; sessionStorage.setItem('t-init', '1');
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (a.th) localStorage.setItem('sl-theme', a.th); if (a.seen) localStorage.setItem('sl-ny-fx-seen:2027', '1');
  }, { th: o.theme || null, seen: !!o.seen });
  if (o.time) await p.clock.install({ time: new Date(o.time) });
  await p.goto(HOST + 'index.html' + (o.q || ''), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_LOGO && window.SL_MARK, null, { timeout: 60000 });
  try { await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 60000 }); } catch (e) {}
  if (o.time) await p.clock.runFor(o.run || 2500); else await p.waitForTimeout(o.run || 2500);
  return { ctx, p };
}
const info = (p) => p.evaluate(() => {
  const t = document.querySelector('.sl-header .sl-titletext'), H = document.documentElement;
  const after = t ? getComputedStyle(t, '::after').content : '';
  const hat = document.querySelector('#mark-snake .sl-mark-ph');
  return { mark: H.getAttribute('data-sl-mark') || '', xm: H.classList.contains('xm'), year: after, nyl: !!window.SL_NYL,
    ph: getComputedStyle(document.querySelector('.sl-header svg.snake-s')).getPropertyValue('--sl-ph-o').trim(), hat: !!hat,
    santa: !!document.querySelector('#mark-snake .xm-hat'), running: window.SL_NYL ? SL_NYL.running() : false,
    canvas: document.querySelectorAll('canvas.sl-nyl-cv').length, card: !!document.querySelector('.sl-nyl-card'),
    seen: localStorage.getItem('sl-ny-fx-seen:2027'), stats: window.SL_NYL ? SL_NYL.stats : null };
});

(async () => {
  const b = await chromium.launch();
  try {
    /* ---------------- 1. date switching + the logo per date ---------------- */
    const DAYS = [
      ['2026-12-26T15:00:00Z', 'xmas', false, 'Christmas (26 Dec)'],
      ['2026-12-30T23:59:00Z', 'xmas', false, 'Christmas (30 Dec, last minute)'],
      ['2026-12-31T12:00:00Z', 'newyear', true, "New Year's Eve (31 Dec)"],
      ['2027-01-02T23:58:00Z', 'newyear', true, 'New Year (2 Jan, last minutes)'],
      // (season-p24: Christmas - decorations, Santa hat - now stays to the end of Three Kings Day, config.js decorUntil)
      ['2027-01-03T12:00:00Z', 'xmas', false, 'Christmas still on (3 Jan)'],
      ['2027-01-06T12:00:00Z', 'kings', false, 'Three Kings (6 Jan) - untouched']
    ];
    for (const [t, mark, ny, name] of DAYS) {
      const { ctx, p } = await open(b, { time: t, seen: true, name });
      const i = await info(p);
      ok(i.mark === mark, name + ': logo ' + JSON.stringify(i.mark));
      ok(i.nyl === ny && p.fetched.some((f) => /ny-live\.js/.test(f)) === ny, name + ': New Year moment file ' + (ny ? 'fetched' : 'not fetched') + ' (' + i.nyl + ')');
      ok(ny ? i.year === '"2027"' : (i.year === 'none' || i.year === 'normal'), name + ': "2027" by the wordmark only on New Year days (' + i.year + ')');
      if (mark === 'newyear') ok(i.hat && i.ph === '1', name + ': the party hat shows (' + i.ph + ')');
      if (mark === 'xmas') ok(i.xm && i.santa && i.ph !== '1', name + ': Christmas keeps the Santa hat, no party hat');
      ok(!p.errs.length, name + ': no page errors ' + JSON.stringify(p.errs.slice(0, 2)));
      await ctx.close();
    }

    // season-p24 (Eduardo 24 Dec brief): the midnight show, the box's zero burst and the 1 January first-visit card of ny-live.js
    // stand aside when events/season.js is on the site - it plays the full 2026 -> 2027 celebration instead (one celebration,
    // never two). Those behaviours are tested in tests/season-p24.js; sections 2-6 below only run on a copy without it.
    if (fs.existsSync(path.join(ROOT, 'events', 'season.js'))) console.log('SKIP sections 2-6 (ny-live midnight show / burst / first-visit card): superseded by events/season.js - see tests/season-p24.js');
    else {
    /* ---------------- 2. midnight with the page open ---------------- */
    {
      const { ctx, p } = await open(b, { time: '2026-12-31T23:59:45Z', name: 'midnight' });
      let i = await info(p);
      ok(i.nyl && !i.running && !i.card, 'before midnight: nothing plays (' + JSON.stringify([i.running, i.card]) + ')');
      await p.clock.runFor(14000);   // well past 00:00:00
      i = await info(p);
      const pc = await p.evaluate(() => [SL_NYL.particles(), SL_NYL.maxParticles(), Date.now()]);
      ok(i.running && i.canvas === 1, 'midnight: fireworks running on one canvas (' + new Date(pc[2]).toISOString() + ')');
      ok(i.card, 'midnight: the "Happy New Year 2027!" card shows');
      const txt = await p.evaluate(() => document.querySelector('.sl-nyl-card').textContent);
      ok(/Happy New Year 2027!/.test(txt), 'card text: ' + txt.slice(0, 60));
      let maxSeen = 0; for (let k = 0; k < 12; k++) { await p.clock.runFor(400); maxSeen = Math.max(maxSeen, await p.evaluate(() => SL_NYL.particles())); }
      ok(maxSeen > 0 && maxSeen <= pc[1], 'particles capped (' + maxSeen + ' <= ' + pc[1] + ')');
      const pe = await p.evaluate(() => getComputedStyle(document.querySelector('.sl-nyl-layer')).pointerEvents);
      ok(pe === 'none', 'the fireworks layer never catches a tap (' + pe + ')');
      await p.clock.runFor(20000);
      i = await info(p);
      ok(!i.running && i.canvas === 0 && i.stats.stops === 1 && i.stats.shows === 1, 'the show stops by itself and removes its canvas ' + JSON.stringify(i.stats));
      ok(!i.card, 'the card closes itself');
      ok(i.seen === '1', 'remembered on this device');
      ok(!p.errs.length, 'midnight: no page errors ' + JSON.stringify(p.errs.slice(0, 2)));
      await p.reload({ waitUntil: 'load' });
      await p.waitForFunction(() => window.SL_NYL, null, { timeout: 60000 }); await p.clock.runFor(4000);
      i = await info(p);
      ok(!i.running && !i.card && i.stats.shows === 0, 'a reload after midnight does not play it again');
      await ctx.close();
    }

    /* ---------------- 2c. the countdown box's burst at zero: digits fade out under "Happy New Year!" (New Year only) ---------------- */
    const boxState = (p) => p.evaluate(() => {
      const bu = document.querySelector('.sl-ev-burst'), host = bu && bu.parentElement, c = host && host.querySelector('.sl-ev-clock');
      const any = document.querySelector('.sl-ev-clock');
      return { burst: bu ? bu.textContent.trim() : '', cls: document.documentElement.classList.contains('sl-nyl-burst'),
        op: c ? +getComputedStyle(c).opacity : null, opAny: any ? +getComputedStyle(any).opacity : null, tr: c ? getComputedStyle(c).transitionDuration : '' };
    });
    async function untilBurst(p) { for (let k = 0; k < 100; k++) { await p.clock.runFor(250); const s = await boxState(p); if (s.burst) return s; } return boxState(p); }
    for (const reduce of [false, true]) {
      const tag = reduce ? ' (reduced motion)' : '';
      const { ctx, p } = await open(b, { time: '2026-12-31T23:59:40Z', reduce, seen: true, name: 'burst' + tag, run: 500 });
      // scrolled down to the countdown box, as a visitor would be (the page's no-transition guard lifts once off the cover photo)
      await p.mouse.move(600, 400); for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, 700); await p.clock.runFor(600); }
      for (let k = 0; k < 2; k++) { await p.evaluate(() => { const h = document.querySelector('.sl-header'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 6); }); await p.clock.runFor(2500); }
      const rs = await p.evaluate(() => document.documentElement.classList.contains('sl-restyle'));
      await untilBurst(p); await p.clock.runFor(700);
      const a = await boxState(p); a.restyle = rs;
      ok(/Happy New Year!/.test(a.burst) && a.cls && a.op !== null && a.op < 0.05, 'New Year burst' + tag + ': the box digits fade out while "Happy New Year!" plays ' + JSON.stringify(a));
      if (reduce) ok(/^0s/.test(a.tr), 'New Year burst' + tag + ': no fade animation (' + a.tr + ')');
      else ok(a.tr === '0.2s', 'New Year burst: the digits fade (transition ' + a.tr + ')');
      await p.clock.runFor(4500);
      const c = await boxState(p);
      ok(!c.burst && !c.cls && c.opAny === 1, 'New Year burst' + tag + ': the digits come back after it ' + JSON.stringify(c));
      ok(!p.errs.length, 'New Year burst' + tag + ': no page errors');
      await ctx.close();
    }
    {
      const { ctx, p } = await open(b, { time: '2026-12-24T23:59:45Z', name: 'xmas burst' });
      await untilBurst(p); await p.clock.runFor(700);
      const a = await boxState(p);
      ok(/Merry Christmas/.test(a.burst) && !a.cls && a.op === 1, 'Christmas burst unchanged: digits stay ' + JSON.stringify(a));
      await ctx.close();
    }

    /* ---------------- 2b. a visitor in Tokyo: their own midnight (31 Dec 15:00 in Lisbon), like the countdown box ---------------- */
    {
      const { ctx, p } = await open(b, { time: '2026-12-31T14:59:48Z', tz: 'Asia/Tokyo', name: 'tokyo' });
      const a = await info(p);
      await p.clock.runFor(14000);
      const c = await info(p);
      ok(!a.running && c.running && c.card, 'Tokyo: plays at Tokyo midnight (' + JSON.stringify([a.running, c.running]) + ')');
      ok(!p.errs.length, 'Tokyo: no page errors');
      await ctx.close();
    }

    /* ---------------- 3. first visit on 1 January (and only once) ---------------- */
    {
      const { ctx, p } = await open(b, { time: '2027-01-01T11:00:00Z', name: 'first visit', run: 1500 });
      let i = await info(p);
      ok(i.running && i.card, 'first visit on 1 Jan: a short show + the card');
      const kb = await p.evaluate(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return 1; });
      await p.clock.runFor(800);
      i = await info(p);
      ok(kb && !i.running && !i.card && i.canvas === 0, 'Escape stops the show and closes the card');
      await ctx.close();
    }

    /* ---------------- 4. reduced motion ---------------- */
    {
      const { ctx, p } = await open(b, { time: '2027-01-01T11:00:00Z', reduce: true, name: 'reduced motion', run: 1500 });
      const i = await info(p);
      const anim = await p.evaluate(() => { const c = document.querySelector('.sl-nyl-card'); return c ? getComputedStyle(c).transitionDuration : 'none'; });
      ok(i.card && !i.running && i.canvas === 0, 'reduced motion: the card only - no fireworks canvas (' + JSON.stringify([i.card, i.running, i.canvas]) + ')');
      ok(/^0s/.test(anim), 'reduced motion: the card does not slide (' + anim + ')');
      ok(!p.errs.length, 'reduced motion: no page errors');
      await ctx.close();
    }

    /* ---------------- 5. phone width ---------------- */
    for (const theme of ['light', 'dark']) {
      const { ctx, p } = await open(b, { time: '2027-01-01T11:00:00Z', vp: { width: 390, height: 844 }, theme, name: 'phone ' + theme, run: 1500 });
      const r = await p.evaluate(() => {
        const c = document.querySelector('.sl-nyl-card'), x = c && c.querySelector('.sl-nyl-x'), cr = c && c.getBoundingClientRect(), xr = x && x.getBoundingClientRect();
        return { card: !!c, l: cr && cr.left, r: cr && cr.right, b: cr && cr.bottom, xw: xr && xr.width, xh: xr && xr.height, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight,
          cv: document.querySelector('canvas.sl-nyl-cv') ? [document.querySelector('canvas.sl-nyl-cv').width, document.querySelector('canvas.sl-nyl-cv').height] : null, max: SL_NYL.maxParticles() };
      });
      ok(r.card && r.l >= 15 && r.r <= r.iw - 15 && r.b <= r.ih, 'phone ' + theme + ': the card fits inside the screen with its gutter ' + JSON.stringify([r.l, r.r, r.b]));
      ok(r.sw <= r.iw, 'phone ' + theme + ': no horizontal scroll (' + r.sw + ' <= ' + r.iw + ')');
      ok(r.xw >= 40 && r.xh >= 40, 'phone ' + theme + ': close button is a 40 px tap target');
      ok(r.max <= 160, 'phone ' + theme + ': fewer particles on a phone (' + r.max + ')');
      await p.tap('.sl-nyl-x'); await p.clock.runFor(800);
      ok(!(await info(p)).card, 'phone ' + theme + ': tapping close closes the card');
      ok(!p.errs.length, 'phone ' + theme + ': no page errors');
      await ctx.close();
    }

    /* ---------------- 6. the URL test override on a real clock ---------------- */
    {
      const { ctx, p } = await open(b, { q: '?logo-date=2026-12-31T23:59:56', name: 'override', run: 500 });
      const a = await info(p);
      await p.waitForFunction(() => window.SL_NYL && SL_NYL.running(), null, { timeout: 15000 }).catch(() => {});
      const c = await info(p);
      ok(a.mark === 'newyear' && c.running && c.card, '?logo-date=2026-12-31T23:59:56 reaches midnight and plays (' + JSON.stringify([a.mark, c.running, c.card]) + ')');
      const u = await p.evaluate(() => location.search);
      ok(!/logo-date/.test(u), 'the override is taken out of the address');
      await ctx.close();
    }
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  ok(!allErrs.length, 'no page errors in any run ' + JSON.stringify(allErrs.slice(0, 3)));
  console.log('\n' + passes + ' PASS, ' + fails + ' FAIL');
})();
