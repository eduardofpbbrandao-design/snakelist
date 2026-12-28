// R58 (8 Dec 2026): the festival logos - events/festival-logos.js (one component on top of SL_MARK) + the date table
// events/festival-dates.js. Checks:
//  - the right logo for sample dates in Europe/Lisbon, edge times around midnight (winter UTC+0 and summer UTC+1),
//    whatever the browser's own time zone; exactly one logo; the normal logo outside every festival
//  - the page's header follows the (fake) clock: Christmas, New Year, Three Kings, ..., and the normal logo
//  - every variant (?logo=<id>) renders on desktop 1280 and phone 390, light and dark; the header does not move or
//    change size (no layout shift); small icons keep the plain snake; favicons/app icons are not touched; no page errors
//  - the preview panel (?logo=all) shows all 8 + the normal logo, in light and in dark
// Run: python3 build-site.py, then  node tests/festival-logos.js [evidence-dir]
// Like tests/newyear-h16.js it serves the repo from disk (page.route) and follows a fake clock.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const OUT = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const IDS = ['xmas', 'newyear', 'kings', 'lunar', 'carnival', 'stpatrick', 'easter', 'anniv'];

async function open(b, o) {
  const ctx = await b.newContext({ viewport: o.vp || { width: 1280, height: 860 }, timezoneId: o.tz || 'Europe/Lisbon', deviceScaleFactor: 1, colorScheme: o.theme === 'dark' ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time') || r.request().method() === 'HEAD') { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((th) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (th) localStorage.setItem('sl-theme', th);
  }, o.theme || null);
  if (o.time) await p.clock.install({ time: new Date(o.time) });
  await p.goto(HOST + 'index.html' + (o.q || ''), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_LOGO && window.SL_MARK, null, { timeout: 40000 });
  if (o.time) await p.clock.runFor(2500); else await p.waitForTimeout(2500);
  return { ctx, p };
}
const headerInfo = (p) => p.evaluate(() => {
  const t = document.querySelector('.sl-header .sl-title'), s = t && t.querySelector('svg.snake-s'), r = t.getBoundingClientRect(), cs = getComputedStyle(s);
  const v = {}; ['xmas', 'newyear', 'kings', 'lunar', 'carnival', 'stpatrick', 'easter', 'anniv'].forEach((k) => { v[k] = cs.getPropertyValue('--slf-' + k).trim(); });
  const ic = [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')].map((l) => l.getAttribute('href')).join('|');
  const tab = document.querySelector('#tab-sightings svg.snake-s');
  return { mark: document.documentElement.getAttribute('data-sl-mark') || '', box: [Math.round(r.x), Math.round(r.y - document.querySelector('.sl-header').getBoundingClientRect().y), Math.round(r.width), Math.round(r.height), Math.round(document.querySelector('.sl-header').getBoundingClientRect().height)],
    s: [Math.round(s.getBoundingClientRect().width), Math.round(s.getBoundingClientRect().height)], v, icons: ic, tabOn: tab ? getComputedStyle(tab).getPropertyValue('--slf-on').trim() : 'none',
    pieces: document.querySelectorAll('#mark-snake .slf').length, theme: document.documentElement.getAttribute('data-sl-theme') || 'light' };
});

// the header's logo with room above it (the festival pieces may rise above the letters, as the Santa hat does)
async function headShot(p, file) {
  await p.evaluate(() => { const t = document.querySelector('.sl-header .sl-title'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 120); });
  const r = await p.evaluate(() => { const b = document.querySelector('.sl-header .sl-title').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  await p.screenshot({ path: file, type: 'jpeg', quality: 90, clip: { x: Math.max(0, r.x - 8), y: Math.max(0, r.y - 34), width: r.w + 16, height: r.h + 44 } });
}
(async () => {
  const b = await chromium.launch();
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  try {
    /* ---------------- 1. the date table: Lisbon dates, edges around midnight ---------------- */
    const CASES = [
      ['2026-12-08T12:00:00Z', 'xmas'], ['2026-11-30T23:59:59Z', ''], ['2026-12-01T00:00:00Z', 'xmas'],
      ['2026-12-30T23:59:59Z', 'xmas'], ['2026-12-31T00:00:00Z', 'newyear'], ['2027-01-01T00:30:00Z', 'newyear'],
      ['2027-01-02T23:59:59Z', 'newyear'], ['2027-01-03T00:00:00Z', ''], ['2027-01-05T23:59:59Z', ''], ['2027-01-06T00:00:00Z', 'kings'], ['2027-01-06T23:59:59Z', 'kings'], ['2027-01-07T00:00:00Z', ''],
      ['2027-02-05T23:59:59Z', ''], ['2027-02-06T00:00:00Z', 'lunar'], ['2027-02-08T23:59:59Z', 'lunar'], ['2027-02-09T00:00:00Z', 'carnival'], ['2027-02-10T00:00:00Z', ''],
      ['2027-03-16T23:59:59Z', ''], ['2027-03-17T00:00:00Z', 'stpatrick'], ['2027-03-18T00:00:00Z', ''],
      ['2027-03-25T23:59:59Z', ''], ['2027-03-26T00:00:00Z', 'easter'], ['2027-03-29T22:59:59Z', 'easter'], ['2027-03-29T23:00:00Z', ''],   // summer time from 28 March: Lisbon midnight = 23:00 UTC
      ['2027-06-15T12:00:00Z', ''], ['2027-08-20T22:59:59Z', ''], ['2027-08-20T23:00:00Z', 'anniv'], ['2027-08-27T22:59:59Z', 'anniv'], ['2027-08-27T23:00:00Z', ''],
      ['2028-01-26T12:00:00Z', 'lunar'], ['2028-02-26T12:00:00Z', 'carnival'], ['2028-02-29T12:00:00Z', 'carnival'], ['2028-04-16T12:00:00Z', 'easter'], ['2029-02-13T12:00:00Z', 'lunar'],
      ['2027-10-15T12:00:00Z', ''], ['2041-02-01T12:00:00Z', '']
    ];
    for (const tz of ['Europe/Lisbon', 'America/New_York', 'Asia/Tokyo']) {
      const { ctx, p } = await open(b, { tz });
      const got = await p.evaluate((C) => C.map(([t]) => SL_LOGO.variantFor(new Date(t))), CASES);
      const bad = CASES.map((c, i) => c[1] === got[i] ? null : c[0] + ' wanted "' + c[1] + '" got "' + got[i] + '"').filter(Boolean);
      ok(!bad.length, 'browser in ' + tz + ': all ' + CASES.length + ' sample Lisbon dates pick the right logo' + (bad.length ? ' - ' + bad.join('; ') : ''));
      if (tz === 'Europe/Lisbon') {
        // exactly one logo per day for two whole years, and every festival really gets days
        const yr = await p.evaluate(() => { const seen = {}; let n = 0; for (let t = Date.parse('2027-01-01T12:00:00Z'); t < Date.parse('2029-01-01T12:00:00Z'); t += 864e5) { const v = SL_LOGO.variantFor(t); if (typeof v !== 'string') n++; seen[v] = (seen[v] || 0) + 1; } return { seen, n }; });
        ok(yr.n === 0 && IDS.every((id) => yr.seen[id] > 0), 'over 2027-2028 every day gets exactly one logo, every festival has days: ' + JSON.stringify(yr.seen));
        const list = await p.evaluate(() => SL_LOGO.list.map((x) => x.id).join());
        ok(list === IDS.join(), 'SL_LOGO.list has the 8 festivals from the one date table (' + list + ')');
      }
      await ctx.close();
    }

    /* ---------------- 2. the header follows the clock (auto) ---------------- */
    const base = {};
    for (const [time, want] of [['2026-12-08T12:00:00Z', 'xmas'], ['2026-12-31T20:00:00Z', 'newyear'], ['2027-01-06T10:00:00Z', 'kings'], ['2027-02-06T10:00:00Z', 'lunar'],
      ['2027-02-09T10:00:00Z', 'carnival'], ['2027-03-17T10:00:00Z', 'stpatrick'], ['2027-03-28T10:00:00Z', 'easter'], ['2027-08-21T10:00:00Z', 'anniv'], ['2027-05-12T10:00:00Z', '']]) {
      const { ctx, p } = await open(b, { time });
      const h = await headerInfo(p);
      ok(h.mark === want && (!want || want === 'xmas' || h.v[want] === '1'), time + ': the header shows the ' + (want || 'normal') + ' logo (data-sl-mark="' + h.mark + '")');
      if (!want) ok(IDS.every((k) => h.v[k] !== '1') && h.pieces === 0, '... normal logo: no festival piece is shown (or even added)');
      ok(!p.errs.length, '... no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
    // midnight in Lisbon while the page stays open: 5 Jan 23:59:30 -> Three Kings at 00:00 without a reload
    // (v7.09: New Year now ends on 2 January, so 5 January is the normal logo)
    {
      const { ctx, p } = await open(b, { time: '2027-01-05T23:59:30Z' });
      const a = (await headerInfo(p)).mark;
      await p.clock.runFor(95000);
      const c = (await headerInfo(p)).mark;
      // (season-p24: Christmas - decorations, Santa-hat logo - now stays to the end of Three Kings Day (config.js decorUntil), so
      // 5 January shows the Christmas logo, then Three Kings at midnight)
      ok((a === '' || a === 'xmas') && c === 'kings', 'the open page switches at Lisbon midnight by itself (' + a + ' -> ' + c + ')');
      await ctx.close();
    }

    /* ---------------- 3. every variant: desktop + phone, light + dark; no layout shift; no errors ---------------- */
    for (const vp of [{ width: 1280, height: 860, n: 'desktop' }, { width: 390, height: 844, n: 'phone' }]) {
      for (const theme of ['light', 'dark']) {
        const { ctx, p } = await open(b, { vp, theme, time: '2027-05-12T10:00:00Z' });
        const h0 = await headerInfo(p);
        ok(h0.mark === '' && h0.theme === theme, vp.n + ' ' + theme + ': normal logo on an ordinary day (' + JSON.stringify([h0.mark, h0.theme, h0.box, h0.s]) + ')');
        if (OUT) await headShot(p, path.join(OUT, 'header-normal-' + vp.n + '-' + theme + '.jpg'));
        const shifts = [], shown = [];
        for (const id of IDS) {
          await p.evaluate((id) => SL_LOGO.set(id), id); await p.clock.runFor(400);
          const h = await headerInfo(p);
          if (h.mark === id && (id === 'xmas' || h.v[id] === '1')) shown.push(id);
          if (JSON.stringify(h.box) !== JSON.stringify(h0.box) || JSON.stringify(h.s) !== JSON.stringify(h0.s)) shifts.push(id + ' ' + h.box + '/' + h.s);
          if (h.icons !== h0.icons) shifts.push(id + ' icons changed');
          if (h.tabOn !== '0' && h.tabOn !== 'none') shifts.push(id + ' small tab icon dressed');
          if (OUT) await headShot(p, path.join(OUT, 'header-' + id + '-' + vp.n + '-' + theme + '.jpg'));
        }
        ok(shown.length === 8, vp.n + ' ' + theme + ': all 8 festival logos show in the header (' + shown.join() + ')');
        ok(!shifts.length, vp.n + ' ' + theme + ': the header keeps its exact place and size, favicons/app icons untouched, small icons plain' + (shifts.length ? ' - ' + shifts.join('; ') : ''));
        await p.evaluate(() => SL_LOGO.set(null)); await p.clock.runFor(300);
        ok((await headerInfo(p)).mark === '', vp.n + ' ' + theme + ': SL_LOGO.set(null) returns to the date (normal logo)');
        ok(!p.errs.length, vp.n + ' ' + theme + ': no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 2).join(' | ') : ''));
        await ctx.close();
      }
    }
    // a ?logo= preview before the festival begins, and Christmas outside December (borrowing christmas/xmas.js's art)
    {
      const { ctx, p } = await open(b, { time: '2027-05-12T10:00:00Z', q: '?logo=xmas' });
      await p.waitForFunction(() => document.querySelector('#mark-snake .xm-hat'), null, { timeout: 20000 }).catch(() => {});
      const h = await headerInfo(p);
      const hat = await p.evaluate(() => !!document.querySelector('#mark-snake .xm-hat'));
      ok(h.mark === 'xmas' && hat && !/logo=/.test(await p.evaluate(() => location.search)), '?logo=xmas in May: the real Christmas Santa hat (from christmas/xmas.js) and the address is cleaned');
      await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.SL_LOGO); await p.clock.runFor(1500);
      ok((await headerInfo(p)).mark === 'xmas', '... the preview stays for this tab after a reload');
      await p.goto(HOST + 'index.html?logo=auto', { waitUntil: 'load' }); await p.waitForFunction(() => window.SL_LOGO); await p.clock.runFor(1500);
      ok((await headerInfo(p)).mark === '', '?logo=auto goes back to the date (normal logo in May)');
      await p.goto(HOST + 'index.html?logo-date=2027-03-17', { waitUntil: 'load' }); await p.waitForFunction(() => window.SL_LOGO); await p.clock.runFor(1500);
      ok((await headerInfo(p)).mark === 'stpatrick', '?logo-date=2027-03-17 shows the logo that day would get (St Patrick\'s)');
      ok(!p.errs.length, 'previews: no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
    // the cover/opening wordmark and SL_MARK.svg() (event banners) follow the same component
    {
      const { ctx, p } = await open(b, { time: '2027-02-09T10:00:00Z' });
      const r = await p.evaluate(() => {
        const box = document.createElement('div'); box.innerHTML = SL_MARK.svg({ hat: 'easter' }); document.body.appendChild(box);
        const s = box.firstChild, cs = getComputedStyle(s), out = { easter: cs.getPropertyValue('--slf-easter').trim(), carnival: cs.getPropertyValue('--slf-carnival').trim() };
        const hero = document.querySelector('.hero-mark svg.snake-s, .intro-title svg.snake-s'); out.hero = hero ? getComputedStyle(hero).getPropertyValue('--slf-carnival').trim() : 'none';
        box.remove(); return out;
      });
      ok(r.easter === '1' && r.carnival === '0', 'SL_MARK.svg({ hat: "easter" }) draws the Easter snake on a Carnival day (one drawing, its own festival)');
      ok(r.hero === '1' || r.hero === 'none', 'the cover/opening wordmark follows the festival logo too (' + r.hero + ')');
      await ctx.close();
    }

    /* ---------------- 4. the preview panel: all 8 side by side, light and dark ---------------- */
    {
      const { ctx, p } = await open(b, { vp: { width: 1300, height: 2900 }, q: '?logo=all', time: '2026-12-08T12:00:00Z' });
      await p.waitForSelector('#slf-all .slf-card', { timeout: 20000 }); await p.clock.runFor(1500);
      const c = await p.evaluate(() => ({ light: document.querySelectorAll('#slf-all .slf-light .slf-card').length, dark: document.querySelectorAll('#slf-all .slf-dark .slf-card').length,
        names: [...document.querySelectorAll('#slf-all .slf-light .slf-card b')].map((x) => x.textContent) }));
      ok(c.light === 9 && c.dark === 9, '?logo=all: the preview panel shows the normal logo + all 8 festival logos in light and in dark (' + c.names.join(', ') + ')');
      if (OUT) await p.locator('#slf-all .slf-in').screenshot({ path: path.join(OUT, 'sheet-all-variants-light-dark.jpg'), type: 'jpeg', quality: 90 });
      ok(!p.errs.length, 'preview panel: no page errors');
      await ctx.close();
    }
    {
      const { ctx, p } = await open(b, { vp: { width: 390, height: 844 }, q: '?logo=all', time: '2026-12-08T12:00:00Z' });
      await p.waitForSelector('#slf-all .slf-card', { timeout: 20000 }); await p.clock.runFor(1500);
      const w = await p.evaluate(() => ({ sw: document.getElementById('slf-all').scrollWidth, cw: document.getElementById('slf-all').clientWidth }));
      ok(w.sw <= w.cw + 1, 'preview panel on a 390 px phone: no sideways scrolling (' + w.sw + ' <= ' + w.cw + ')');
      if (OUT) await p.screenshot({ path: path.join(OUT, 'panel-phone-390.jpg'), type: 'jpeg', quality: 85 });
      await ctx.close();
    }
  } catch (e) { ok(false, 'test crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
