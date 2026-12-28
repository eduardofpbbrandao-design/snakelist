// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/map-v678.js [screenshot-dir]
// (PAGE=<file> runs it against another copy of the app, e.g. an older build, to compare)
// Eduardo, 7 Dec 2026 (checklist M10-M11):
//  M10 - "when you click a country or whatever in map make it show how it used to before it had orange lights on the click and
//        really thick border": a picked country / tapped state is drawn as in v6.64 again - no gold/orange pixels round it, and
//        its outline is a thin single line (no wide dark-and-white casing).
//  M11 - "Snakelist should say how many species the country has below the country name ... and next to it in brackets it is
//        recorded not confirmed": the line under the name starts "N species" with "(range records, not sightings)" beside it,
//        N = the living species the panel lists. Same for a tapped state. On a phone too (no sideways overflow).
// Desktop and phone, light and dark, plain map and Species heatmap. Outside sites are blocked (none are needed).
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8997, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
async function open(browser, phone, theme) {
  const ctx = await browser.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(th => {
    ['sl-intro-done', 'sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-map-guide-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-theme', th); localStorage.setItem('sl-clip-at', String(Date.now()));
  }, theme);
  await p.goto(BASE + PAGE + '?tab=map', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 });
  await p.evaluate(th => document.documentElement.setAttribute('data-sl-theme', th), theme);
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView());
  await p.waitForTimeout(800);
  return { ctx, p, errs };
}
async function tapLL(p, lon, lat) {
  const xy = async () => p.evaluate(([lon, lat]) => { const c = document.getElementById('globe'), r = c.getBoundingClientRect(), b = window.SL_MAP_BOX(); return [r.left + b[0] + (lon + 180) / 360 * b[2], r.top + b[1] + (90 - lat) / 180 * b[3]]; }, [lon, lat]);
  let q = await xy();
  if (q[1] < 0 || q[1] > p.viewportSize().height - 4) { await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView()); await p.waitForTimeout(300); q = await xy(); }
  await p.mouse.click(q[0], q[1]); await p.waitForTimeout(1800);
}
// orange / gold pixels (the G21 ring was #ffc81e) inside a lon/lat box of the map's canvas
const orange = (p, w, e, s, n) => p.evaluate(([w, e, s, n]) => {
  const c = document.getElementById('globe'), b = window.SL_MAP_BOX(), k = c.width / c.clientWidth;
  const X = l => Math.round((b[0] + (l + 180) / 360 * b[2]) * k), Y = l => Math.round((b[1] + (90 - l) / 180 * b[3]) * k);
  const x0 = Math.max(0, X(w)), x1 = Math.min(c.width, X(e)), y0 = Math.max(0, Y(n)), y1 = Math.min(c.height, Y(s));
  const d = c.getContext('2d').getImageData(x0, y0, x1 - x0, y1 - y0).data; let o = 0;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], bl = d[i + 2]; if (r > 190 && g > 90 && g < 215 && bl < 110 && r - bl > 120) o++; }
  return o;
}, [w, e, s, n]);
// the outline's thickness where a row of the canvas crosses the coast: going out from a point inside the country, the run of
// pixels that are neither the country's fill nor the sea beyond (in CSS px)
const edge = (p, lonIn, lonOut, lat) => p.evaluate(([lonIn, lonOut, lat]) => {
  const c = document.getElementById('globe'), b = window.SL_MAP_BOX(), k = c.width / c.clientWidth;
  const X = l => Math.round((b[0] + (l + 180) / 360 * b[2]) * k), y = Math.round((b[1] + (90 - lat) / 180 * b[3]) * k);
  const x0 = X(lonIn), x1 = X(lonOut), row = c.getContext('2d').getImageData(Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, 1).data;
  const px = i => [row[i * 4], row[i * 4 + 1], row[i * 4 + 2]], n = Math.abs(x1 - x0) + 1, dir = x1 > x0 ? 1 : -1;
  const at = j => px(dir > 0 ? j : n - 1 - j), near = (a, q) => Math.abs(a[0] - q[0]) + Math.abs(a[1] - q[1]) + Math.abs(a[2] - q[2]) < 24;
  const fill = at(0), sea = at(n - 1); let first = -1, last = -1;
  for (let j = 0; j < n; j++) { const v = at(j); if (!near(v, fill) && !near(v, sea)) { if (first < 0) first = j; last = j; } else if (first >= 0 && near(v, sea)) break; }
  return first < 0 ? 0 : (last - first + 1) / k;
}, [lonIn, lonOut, lat]);
const countLine = p => p.evaluate(() => {
  const sub = document.getElementById('cp-sub'), t = document.getElementById('cp-title'), b = sub.querySelector('.cp-count b'), note = sub.querySelector('.cp-count-note');
  const rows = new Set([...document.querySelectorAll('#cp-list .cp-sp:not(.cp-gone)')].map(r => r.getAttribute('data-sp')));
  const br = b && b.getBoundingClientRect(), nr = note && note.getBoundingClientRect(), tr = t.getBoundingClientRect(), sr = sub.getBoundingClientRect();
  return { title: t.textContent, count: b ? b.textContent : null, note: note ? note.textContent : null, rows: rows.size,
    below: !!br && br.top >= tr.bottom - 1, besides: !!(br && nr) && Math.abs(nr.top - br.top) < 6 && nr.left > br.left,
    fits: sub.scrollWidth <= sub.clientWidth + 1 && sr.right <= document.documentElement.clientWidth, titles: sub.querySelectorAll('[title]').length,
    fs: b ? parseFloat(getComputedStyle(b).fontSize) : 0 };
});

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const phone of [false, true]) for (const theme of ['light', 'dark']) {
    const tag = (phone ? 'phone-' : 'desktop-') + theme;
    console.log('--- ' + tag);
    const { ctx, p, errs } = await open(browser, phone, theme);
    // ---- M10: Brazil picked on the plain map
    await tapLL(p, -52, -10);
    ok(await p.evaluate(() => document.getElementById('cp-title').textContent) === 'Brazil', tag + ': Brazil picked');
    ok(await orange(p, -76, -32, -35, 7) === 0, tag + ' plain: no orange/gold pixels round the picked country');
    // the Atlantic coast at 8 S (Recife's latitude: the land runs out to about 34.9 W) and at 15 S (about 39 W)
    const e1 = await edge(p, -40, -30, -8), e2 = await edge(p, -45, -33, -15);
    ok(e1 > 0 && e1 <= 2.6 && e2 > 0 && e2 <= 2.6, tag + ' plain: a thin outline (' + e1.toFixed(2) + ' / ' + e2.toFixed(2) + ' px wide)');
    const pl = await p.evaluate(() => window.SL_MAP_PICK_LINE ? window.SL_MAP_PICK_LINE() : null);
    ok(pl && pl.width <= 2 && !pl.ring, tag + ': the picked line is the map\'s own border, a touch wider (' + (pl && pl.width.toFixed(2)) + ' px, no extra ring)');
    if (SHOTS) await p.locator('#globe-stage').screenshot({ path: SHOTS + '/test-' + tag + '-plain.jpg', type: 'jpeg', quality: 80 });
    // ---- M11: the count line
    let L = await countLine(p);
    ok(L.count === L.rows + ' species' && L.rows > 300, tag + ': "' + L.count + '" under the name = the ' + L.rows + ' living species listed');
    ok(L.note === '(range records, not sightings)' && L.besides, tag + ': the note in brackets beside it: ' + L.note);
    ok(L.below && L.fits && !L.titles && L.fs <= 14, tag + ': under the title, fits the panel, no hover titles, small (' + L.fs + 'px)');
    if (SHOTS) { await p.locator('#country-panel .cp-head, #country-panel').first().scrollIntoViewIfNeeded(); await p.locator('#cp-sub').screenshot({ path: SHOTS + '/test-' + tag + '-count.jpg', type: 'jpeg', quality: 85 }); }
    // ---- heatmap on, Brazil picked again
    await p.click('#cp-close'); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('hm-toggle').click()); await p.waitForTimeout(1600);
    if (phone) await p.evaluate(() => { const c = document.querySelector('#hm-collapse'); if (c && c.getAttribute('aria-expanded') !== 'false') c.click(); });
    await tapLL(p, -52, -10);
    ok(await orange(p, -76, -32, -35, 7) === 0, tag + ' heatmap: no orange/gold pixels round the picked country');
    L = await countLine(p);
    ok(/^\d[\d,]* species$/.test(L.count || '') && L.note === '(range records, not sightings)', tag + ' heatmap: the count line is there too (' + L.count + ' ' + L.note + ')');
    await p.evaluate(() => document.getElementById('hm-toggle').click()); await p.waitForTimeout(1200);
    // ---- a tapped state (São Paulo)
    await p.evaluate(() => window.SL_FLY_BOX(-75, -30, -35, 6)); await p.waitForTimeout(1200);
    if (await p.evaluate(() => document.getElementById('cp-title').textContent) !== 'Brazil') await tapLL(p, -52, -10);
    await p.evaluate(() => { const b = document.getElementById('see-provinces'); if (b && !b.hidden) b.click(); }); await p.waitForTimeout(2200);
    await tapLL(p, -48.6, -22.4);
    ok(await p.evaluate(() => document.getElementById('cp-title').textContent) === 'São Paulo', tag + ': São Paulo tapped');
    ok(await orange(p, -54, -44, -26, -19) === 0, tag + ': no orange/gold pixels round the tapped state');
    L = await countLine(p);
    ok(L.count === L.rows + ' species' && L.rows > 20 && L.besides && L.fits, tag + ': state panel: "' + L.count + ' ' + L.note + '"');
    if (SHOTS) await p.locator('#globe-stage').screenshot({ path: SHOTS + '/test-' + tag + '-state.jpg', type: 'jpeg', quality: 80 });
    ok(errs.length === 0, tag + ': no page errors' + (errs.length ? ' - ' + errs[0] : ''));
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
