// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/map-borders.js [screenshot-dir]
// v6.45 map borders and buttons (Eduardo: "improve the borders in map", "make the reload button in map normal size"):
//  - the Reset view button is the same size as the map's other buttons, with a drawn 15 px icon like theirs
//    (the old "↻" character came from whatever font the device had), on desktop, in full screen and on a phone;
//  - two line levels: countries/coasts and, a little thinner, states - both growing a little as you zoom in;
//  - with India's states shown close up, their lines can be seen in light and dark mode, on the SnakeList map and
//    on satellite (in dark mode they used to vanish on the pale greens);
//  - no page errors in light/dark, SnakeList map and satellite, with states shown.
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
async function open(browser, opts) {
  const ctx = await browser.newContext(opts.phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(th => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-theme', th);
  }, opts.theme || 'light');
  await p.goto(BASE + 'index.html?tab=map', { waitUntil: 'load' });
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 });
  if (opts.theme) await p.evaluate(th => document.documentElement.setAttribute('data-sl-theme', th), opts.theme);
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView());
  await p.waitForTimeout(800);
  return { ctx, p, errs };
}
const llXY = (p, lon, lat) => p.evaluate(([lon, lat]) => { const c = document.getElementById('globe'), r = c.getBoundingClientRect(), b = window.SL_MAP_BOX(); return [r.left + b[0] + (lon + 180) / 360 * b[2], r.top + b[1] + (90 - lat) / 180 * b[3]]; }, [lon, lat]);
const buttons = p => p.evaluate(() => [...document.querySelectorAll('.globe-zoom > button')].filter(b => b.offsetParent).map(b => {
  const q = b.getBoundingClientRect(), s = b.querySelector('svg'), sq = s && s.getBoundingClientRect();
  return { id: b.id, w: Math.round(q.width), h: Math.round(q.height), icon: sq ? [Math.round(sq.width), Math.round(sq.height)] : null, text: b.textContent.trim() };
}));
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  // ---- 1. the Reset view button
  for (const mode of ['desktop', 'full', 'phone', 'phone-full']) {
    const { ctx, p } = await open(browser, { phone: mode.startsWith('phone') });
    if (mode.endsWith('full')) { await p.click('#globe-full'); await p.waitForTimeout(1000); }
    const bs = await buttons(p), rs = bs.find(b => b.id === 'globe-reset'), zin = bs.find(b => b.id === 'globe-in');
    ok(rs && zin && rs.w === zin.w && rs.h === zin.h, mode + ': Reset view is the size of the + button (' + (rs && rs.w + 'x' + rs.h) + ' / ' + (zin && zin.w + 'x' + zin.h) + ')');
    ok(bs.every(b => b.w === bs[0].w && b.h === bs[0].h), mode + ': every map button the same size');
    ok(rs && rs.icon && rs.icon[0] === 15 && rs.icon[1] === 15 && !rs.text, mode + ': its icon is a drawn 15 px icon, like full screen\'s (' + JSON.stringify(rs && rs.icon) + ')');
    // (H5: Full screen moved from the column on the map to the map's toolbar - its icon is still compared)
    const full = await p.evaluate(() => { const s = document.querySelector('#globe-full svg'), q = s && s.getBoundingClientRect(); return q ? { icon: [Math.round(q.width), Math.round(q.height)] } : null; });
    // (v6.68: on a phone the toolbar is a row of tools with an icon over a word - those icons are a little bigger, 18px)
    ok(full && full.icon && rs && rs.icon && (mode.startsWith('phone') ? full.icon[0] >= rs.icon[0] && full.icon[0] <= 18 : full.icon[0] === rs.icon[0]), mode + ': same icon size as the full screen button' + (mode.startsWith('phone') ? ' (or the phone toolbar\'s 18px)' : '') + ' (' + (full && full.icon) + ')');
    if (SHOTS) await p.locator('.globe-zoom').screenshot({ path: SHOTS + '/buttons-' + mode + '.png' });
    if (mode === 'desktop') {
      await p.evaluate(() => window.SL_FLY_BOX(-10, 4, 36, 44)); await p.waitForTimeout(1200);
      const v0 = await p.evaluate(() => window.SL_MAP_VIEW());
      await p.click('#globe-reset'); await p.waitForTimeout(1500);
      const v1 = await p.evaluate(() => window.SL_MAP_VIEW());
      ok(v1.e - v1.w > (v0.e - v0.w) * 4, 'Reset view still goes back out to the world (' + Math.round(v0.e - v0.w) + ' -> ' + Math.round(v1.e - v1.w) + ' degrees wide)');
    }
    await ctx.close();
  }
  // ---- 2. line widths
  {
    const { ctx, p } = await open(browser, {});
    const w = async box => { await p.evaluate(b => window.SL_FLY_BOX.apply(null, b), box); await p.waitForTimeout(1200); return p.evaluate(() => [window.SL_BORDER_W(0), window.SL_BORDER_W(1)]); };
    const world = await w([-180, 180, -60, 80]), country = await w([-10, 4, 36, 44]), close = await w([0.9, 2.2, 42.2, 42.9]);
    ok(world[1] < world[0] && country[1] < country[0] && close[1] < close[0], 'state lines are thinner than country lines at every zoom');
    ok(world[0] >= 0.75 && world[0] <= 0.9 && close[0] > country[0] && country[0] > world[0] && close[0] <= 1.3, 'country lines grow a little with zoom (' + [world[0], country[0], close[0]].map(x => x.toFixed(2)).join(' / ') + ' px)');
    await ctx.close();
  }
  // ---- 3. states: one line per edge, a line that reads on pale greens at night
  for (const theme of ['light', 'dark']) for (const style of ['classic', 'satellite']) {
    const tag = theme + '-' + style;
    const { ctx, p, errs } = await open(browser, { theme });
    if (style !== 'classic') { await p.evaluate(s => document.querySelector('[data-style="' + s + '"]').click(), style); await p.waitForTimeout(1500); }
    await p.evaluate(() => window.SL_FLY_BOX(68, 98, 6, 36)); await p.waitForTimeout(1500);
    let q = await llXY(p, 78, 22); await p.mouse.click(q[0], q[1]); await p.waitForTimeout(1000);
    await p.evaluate(() => { const b = document.getElementById('see-provinces'); if (b && !b.hidden) b.click(); }); await p.waitForTimeout(1500);
    await p.evaluate(() => window.SL_FLY_BOX(76, 80, 14, 18)); await p.waitForTimeout(1800);
    if (SHOTS) await p.locator('#globe-stage').screenshot({ path: SHOTS + '/india-states-' + tag + '.png' });
    // darkest/most contrasting pixel across each state line crossing a horizontal scan through the middle of the view
    const r = await p.evaluate(() => {
      const c = document.getElementById('globe'), g = c.getContext('2d'), H = c.height, W = c.width;
      const row = g.getImageData(0, Math.round(H / 2), W, 1).data, lum = i => 0.3 * row[i * 4] + 0.59 * row[i * 4 + 1] + 0.11 * row[i * 4 + 2];
      // a line: a run of pixels that differ from both neighbouring stretches by more than 6 levels
      const L = []; for (let x = 0; x < W; x++) L.push(lum(x));
      const lines = [];
      for (let x = 4; x < W - 4; x++) {
        const side = (L[x - 4] + L[x + 4]) / 2, d = Math.abs(L[x] - side);
        if (d > 6 && Math.abs(L[x - 4] - L[x + 4]) < 40 && (!lines.length || x - lines[lines.length - 1].x > 4)) lines.push({ x, d: Math.round(d) });
        else if (lines.length && x - lines[lines.length - 1].x <= 4 && d > lines[lines.length - 1].d) lines[lines.length - 1].d = Math.round(d);
      }
      return lines;
    });
    ok(r.length >= 2, tag + ': state lines visible across Telangana / Karnataka / Andhra Pradesh (' + r.length + ' crossings, contrast ' + r.map(l => l.d).join(',') + ')');
    ok(errs.length === 0, tag + ': no page errors' + (errs.length ? ' - ' + errs[0] : ''));
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
