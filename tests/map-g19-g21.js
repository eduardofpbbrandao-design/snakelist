// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/map-g19-g21.js [screenshot-dir]
// Eduardo, 5 Dec 2026 (checklist G19-G21):
//  G19 - when a map mode or button leaves no panel under the map, the "Countries with the most snake species" list shows
//        there (it is the default panel) - never an empty space; it folds away only while another panel is under the map.
//  G20 - clicking something new hides what was clicked before: islands shown, then a country tapped -> the islands go;
//        a snake's colours (Show colours), then See states / See islands -> the colours go; Show colours with the Species
//        heatmap or Habitats on -> that layer is switched off (they are never drawn together, so its button can't stay "on").
//  G21 - (v6.78, M10: undone at Eduardo's request, 7 Dec 2026 - "make it show how it used to before it had orange lights on the
//        click and really thick border") a tapped state is drawn as in v6.64 again: the picked green with a thin light-green
//        line, its neighbours keep their shades; a picked country has no extra border ring; no gold/orange anywhere; with the
//        heatmap on a picked country still keeps its heatmap shade.
// Desktop light, then a phone in dark mode. Outside sites are blocked (none are needed).
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://localhost:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
async function open(phone, theme) {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await browser.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(th => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-theme', th);
  }, theme);
  await p.goto(BASE + 'index.html?tab=map', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 });
  await p.evaluate(th => document.documentElement.setAttribute('data-sl-theme', th), theme);
  await p.waitForTimeout(1000);
  return { browser, p, errs };
}
const xyOf = (p, lon, lat) => p.evaluate(([lon, lat]) => {
  const c = document.getElementById('globe'), r = c.getBoundingClientRect(), b = window.SL_MAP_BOX();
  return [r.left + b[0] + (lon + 180) / 360 * b[2], r.top + b[1] + (90 - lat) / 180 * b[3]];
}, [lon, lat]);
async function tapLL(p, lon, lat) {
  // (v6.68: on a phone the map's toolbar is two rows, so after a button above the map the point can be just below the screen -
  // a person scrolls down to it first)
  let xy = await xyOf(p, lon, lat);
  // (P18 polish2: on a phone the toolbar's tools can wrap to two rows, so the point can also sit under the bar of tabs at the bottom of the screen)
  const hid = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !e || !e.closest('#globe-stage'); }, xy);
  if (hid || xy[1] < 0 || xy[1] > p.viewportSize().height - 4) { await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView()); await p.waitForTimeout(300); xy = await xyOf(p, lon, lat); }
  await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(1500);
}
// the colour the map shows at a lon/lat (read from the map's own canvas)
const px = (p, lon, lat) => p.evaluate(([lon, lat]) => {
  const c = document.getElementById('globe'), b = window.SL_MAP_BOX(), k = c.width / c.clientWidth;
  const x = Math.round((b[0] + (lon + 180) / 360 * b[2]) * k), y = Math.round((b[1] + (90 - lat) / 180 * b[3]) * k);
  return Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3));
}, [lon, lat]);
// how many pixels inside a lon/lat box are of one kind: 'lift' - the tapped state's thin line (--chip-lift, v6.64 look),
// 'orange' - gold/orange (the G21 ring was #ffc81e)
const count = (p, kind, w, e, s, n) => p.evaluate(([kind, w, e, s, n]) => {
  const L = (getComputedStyle(document.documentElement).getPropertyValue('--chip-lift').trim() || '#7fc266');
  const cr = parseInt(L.slice(1, 3), 16), cg = parseInt(L.slice(3, 5), 16), cb = parseInt(L.slice(5, 7), 16);
  const c = document.getElementById('globe'), b = window.SL_MAP_BOX(), k = c.width / c.clientWidth;
  const X = l => Math.round((b[0] + (l + 180) / 360 * b[2]) * k), Y = l => Math.round((b[1] + (90 - l) / 180 * b[3]) * k);
  const x0 = Math.max(0, X(w)), x1 = Math.min(c.width, X(e)), y0 = Math.max(0, Y(n)), y1 = Math.min(c.height, Y(s));
  if (x1 <= x0 || y1 <= y0) return 0;
  const d = c.getContext('2d').getImageData(x0, y0, x1 - x0, y1 - y0).data; let g = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], bl = d[i + 2];
    if (kind === 'lift' ? Math.abs(r - cr) < 10 && Math.abs(gg - cg) < 10 && Math.abs(bl - cb) < 10 : r > 190 && gg > 90 && gg < 215 && bl < 110 && r - bl > 120) g++;
  }
  return g;
}, [kind, w, e, s, n]);
const close = (a, b, t) => a.every((v, i) => Math.abs(v - b[i]) <= (t || 6));
// what is under the map: the top-countries list showing, or another panel there
const under = p => p.evaluate(() => {
  const top = document.getElementById('map-top'), stage = document.getElementById('globe-stage'), sb = stage.getBoundingClientRect().bottom;
  const list = !top.hidden && !top.classList.contains('mt-off') && top.getBoundingClientRect().height > 100;
  const other = [...document.getElementById('globe-row').children].filter(el => el !== stage && !el.hidden && el.offsetParent !== null && el.getBoundingClientRect().height > 30 && el.getBoundingClientRect().top >= sb - 4).map(el => el.id || el.className);
  return { list, other, empty: !list && !other.length };
});
const layers = p => p.evaluate(() => window.SL_MAP_LAYERS());
const title = p => p.evaluate(() => document.getElementById('country-panel').hidden ? null : document.getElementById('cp-title').textContent);
const pressed = (p, id) => p.evaluate(id => document.getElementById(id).getAttribute('aria-pressed') === 'true', id);

async function run(phone, theme) {
  const tag = (phone ? 'phone-' : 'desktop-') + theme;
  console.log('--- ' + tag);
  const { browser, p, errs } = await open(phone, theme);
  const shot = async n => { if (!SHOTS) return; await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView()); await p.waitForTimeout(500); await p.screenshot({ path: SHOTS + '/' + n + '-' + tag + '.png' }); };
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView());

  // ---- G19: never an empty space under the map
  let u = await under(p);
  ok(u.list, 'plain map: the most-species list is under the map');
  for (const id of ['hm-toggle', 'sg-toggle', 'hab-toggle', 'mf-toggle']) {
    await p.click('#' + id); await p.waitForTimeout(1500);
    u = await under(p);
    ok(!u.empty, id + ' on: something under the map (' + (u.list ? 'the list' : u.other.join(',')) + ')');
    if (!phone) ok(u.list, id + ' on (desktop, its panel is on the map): the list stays under the map');
    if (id === 'hm-toggle') await shot('g19-heatmap');
    const mfDone = id === 'mf-toggle' && await p.evaluate(() => { const b = document.querySelector('.mf-panel:not([hidden]) .mf-done, #mf-done'); if (b && b.offsetParent) { b.click(); return true; } return false; });
    if (!mfDone || await pressed(p, id)) { if (await pressed(p, id)) { await p.click('#' + id); } }
    await p.waitForTimeout(1200);
    ok((await under(p)).list, id + ' off: the list is back');
  }
  await p.click('#layers-btn'); await p.waitForTimeout(600);
  ok((await under(p)).list, 'Map style menu open: the list stays');
  await p.click('#layers-btn'); await p.waitForTimeout(400);
  await p.fill('#heat-search', 'python'); await p.waitForTimeout(1500);
  u = await under(p);
  ok(!u.empty, 'a typed search: something under the map (' + (u.list ? 'the list' : u.other.join(',')) + ')');
  await p.fill('#heat-search', ''); await p.waitForTimeout(1200);
  await p.evaluate(() => window.SL_FLY_BOX(-75, -30, -35, 6)); await p.waitForTimeout(1200);
  await tapLL(p, -50, -10);
  u = await under(p);
  ok(await title(p) === 'Brazil' && !u.list && u.other.includes('country-panel'), 'a country tapped: its panel is under the map and the list steps aside');
  await p.click('#cp-close'); await p.waitForTimeout(900);
  ok((await under(p)).list, 'its panel closed: the list is back (no empty space)');

  // ---- G20: what was clicked before goes
  await p.evaluate(() => window.SL_FLY_BOX(-180, 180, -60, 80)); await p.waitForTimeout(1000);
  await tapLL(p, -40, -30); // (the sea: nothing picked)
  await p.click('#see-islands'); await p.waitForTimeout(1500);
  ok((await layers(p)).islands === 'world' && await title(p) === 'Islands', 'See islands: the world\'s islands');
  await shot('g20-islands');
  await tapLL(p, -50, -10);
  let L = await layers(p);
  ok(await title(p) === 'Brazil' && !L.islands, 'then Brazil tapped: Brazil shows and the islands are put away (layers ' + JSON.stringify(L) + ')');
  ok(await p.evaluate(() => document.getElementById('see-islands').textContent === 'See islands' && document.getElementById('see-islands').getAttribute('aria-pressed') !== 'true'), 'the button says See islands again');
  await shot('g20-then-brazil');
  await p.click('#see-islands'); await p.waitForTimeout(1500);
  ok((await layers(p)).islands === 'br', 'Brazil\'s own islands');
  await p.evaluate(() => window.SL_FLY_BOX(-90, -30, -30, 10)); await p.waitForTimeout(1000);
  await tapLL(p, -75, -10);
  ok(await title(p) === 'Peru' && !(await layers(p)).islands, 'then Peru tapped: Peru, and Brazil\'s islands go');
  // a snake's colours, then See states
  await p.evaluate(() => window.SL_FLY_BOX(-12, 2, 35, 45)); await p.waitForTimeout(1200);
  await tapLL(p, -8, 39.5);
  const row = '#cp-list .cp-row[data-sp="malpolon-monspessulanus"]';
  const showColours = async () => { await p.evaluate(r => document.querySelector(r).scrollIntoView({ block: 'nearest' }), row); await p.waitForTimeout(600); await p.click(row + ' .cpc-card .area-btn'); await p.waitForTimeout(1800); };
  ok(await title(p) === 'Portugal', 'Portugal picked');
  await showColours();
  ok(!!(await p.evaluate(() => window.SL_MAP_AREA_INFO())), 'Show colours: the Montpellier snake\'s range shows');
  await p.click('#see-provinces'); await p.waitForTimeout(1500);
  ok(!(await p.evaluate(() => window.SL_MAP_AREA_INFO())) && await p.evaluate(() => document.getElementById('area-key').hidden) && (await layers(p)).states === 'pt',
    'then See states: Portugal\'s states show and the snake\'s colours (and their key) go');
  await p.click('#see-provinces'); await p.waitForTimeout(1000);
  // heatmap on, then Show colours: the heatmap is switched off, not left "on" over a map that doesn't show it
  await p.click('#cp-close'); await p.waitForTimeout(500);
  await tapLL(p, -20, 40);
  await p.click('#hm-toggle'); await p.waitForTimeout(1500);
  await tapLL(p, -8, 39.5);
  if (phone) await p.evaluate(() => { const c = document.querySelector('.hm-panel .hm-collapse, #hm-collapse'); if (c && c.getAttribute('aria-expanded') !== 'false') c.click(); });
  await showColours();
  ok(!!(await p.evaluate(() => window.SL_MAP_AREA_INFO())) && !(await pressed(p, 'hm-toggle')), 'Species heatmap on, then Show colours: the range shows and the heatmap button is off (they are never drawn together)');
  await shot('g20-colours-heat-off');
  await p.click('#ak-close'); await p.waitForTimeout(600);
  await p.click('#cp-close'); await p.waitForTimeout(500);
  await tapLL(p, -20, 40);

  // ---- G21 undone (v6.78, M10): the tapped state as in v6.64 - the picked green, a thin light-green line, no gold/orange
  await p.evaluate(() => window.SL_FLY_BOX(-75, -30, -35, 6)); await p.waitForTimeout(1200);
  await tapLL(p, -50, -10);
  await p.click('#see-provinces'); await p.waitForTimeout(2200);
  const SP = [-48.6, -22.4], MG = [-44.6, -18.4];
  const sp0 = await px(p, ...SP), mg0 = await px(p, ...MG);
  // (inland box on São Paulo's borders with Minas Gerais / Mato Grosso do Sul)
  const SPIN = [-53.2, -47, -22.6, -19.4];
  const l0 = await count(p, 'lift', ...SPIN);
  await tapLL(p, ...SP);
  ok(await title(p) === 'São Paulo', 'São Paulo tapped');
  const sp1 = await px(p, ...SP), mg1 = await px(p, ...MG);
  ok(!close(sp0, sp1, 8), 'São Paulo takes the picked green again, as in v6.64 (before ' + sp0 + ', after ' + sp1 + ')');
  ok(close(mg0, mg1, 8), 'Minas Gerais next to it keeps its shade');
  const l1 = await count(p, 'lift', ...SPIN);
  ok(l1 > l0 + 20, 'São Paulo has its thin light-green line (' + l0 + ' -> ' + l1 + ' pixels of it)');
  ok(await count(p, 'orange', -75, -33, -35, 6) === 0, 'no gold/orange anywhere round Brazil');
  await shot('g21-sao-paulo');
  ok(await p.evaluate(() => !window.SL_MAP_PICK_COLS && !window.SL_MAP_PICK_RING && window.SL_MAP_PICK_LINE && !window.SL_MAP_PICK_LINE().ring), 'no extra pick ring any more (the G21 / v6.68 ring is gone)');
  await p.click('#see-provinces'); await p.waitForTimeout(1200);
  // a picked country, heatmap on: its heatmap shade stays, nothing gold/orange
  await p.click('#cp-close'); await p.waitForTimeout(500);
  await tapLL(p, -20, -40);
  await p.click('#hm-toggle'); await p.waitForTimeout(1600);
  if (phone) await p.evaluate(() => { const c = document.querySelector('#hm-collapse'); if (c && c.getAttribute('aria-expanded') !== 'false') c.click(); });
  await p.waitForTimeout(500);
  // (its shade is read in Amazonas, away from the tap: on a phone the picked country's name label is drawn over -55,-12)
  const br0 = await px(p, -63, -5);
  await tapLL(p, -55, -12);
  const br1 = await px(p, -63, -5);
  ok(await title(p) === 'Brazil', 'heatmap on: Brazil tapped');
  ok(close(br0, br1, 8), 'Brazil keeps its heatmap shade (before ' + br0 + ', after ' + br1 + ')');
  ok(await count(p, 'orange', -75, -33, -35, 6) === 0, 'and no gold/orange border');
  await shot('g21-brazil-heatmap');
  await p.click('#hm-toggle'); await p.waitForTimeout(1200);
  ok(await count(p, 'orange', -75, -33, -35, 6) === 0, 'heatmap off: still no gold/orange round the picked country');

  ok(errs.length === 0, tag + ': no page errors ' + errs.join(' | '));
  await browser.close();
}
(async () => {
  await run(false, 'light');
  await run(true, 'dark');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.error(e); process.exit(1); });
