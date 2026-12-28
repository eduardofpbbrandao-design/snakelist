// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/places-v694.js [screenshot-dir]
// v6.94 Places (Eduardo, 8 Dec 2026: "BUILD A GENUINE WORLDWIDE GEOGRAPHIC EXPLORATION SYSTEM FOR SNAKELIST"):
//  - a Places button on the map's toolbar opens a searchable browser of every country's own divisions
//  - Portugal > Lisboa > Cascais > Carcavelos e Parede, United States > Florida > Collier County, and each country's own words
//    (districts, municipalities, parishes, counties, provinces, prefectures...) for 11+ countries
//  - the map zooms to the picked place and draws it; a tap on a place inside opens it
//  - a county lists FEWER snakes than its state (range maps, not the whole state copied down)
//  - the checklist filter (from the panel, and as a dialog from the Location filter) shows exactly the place's supported snakes
//  - Records: GBIF asked live for the place's own outline (answered here with made-up data); towns from OpenStreetMap, on request
//  - phone: a sheet from the bottom with the map still in view, no sideways scroll; dark mode
// Outside sites are blocked; GBIF and Nominatim are answered here.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8990, BASE = (process.env.BASE || 'http://127.0.0.1:' + PORT).replace(/\/$/, '') + '/';
const PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } else passes++; };
const GBIF_CALLS = [];
async function route(r) {
  const u = r.request().url();
  const J = (o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  if (/api\.gbif\.org\/v1\/occurrence\/search/.test(u)) {
    GBIF_CALLS.push(u);
    if (/facet=year/.test(u)) return J({ count: 30, results: [], facets: [{ field: 'YEAR', counts: [{ name: '2024', count: 12 }, { name: '2025', count: 18 }] }] });
    return J({ count: 412, results: [], facets: [
      { field: 'SPECIES_KEY', counts: [{ name: '4820533', count: 300 }, { name: '99999999', count: 12 }] },
      { field: 'FAMILY_KEY', counts: [{ name: '4287591', count: 300 }, { name: '6162', count: 112 }] },
      { field: 'BASIS_OF_RECORD', counts: [{ name: 'HUMAN_OBSERVATION', count: 380 }, { name: 'PRESERVED_SPECIMEN', count: 32 }] }] });
  }
  if (/nominatim\.openstreetmap\.org\/search/.test(u)) {
    return J([{ osm_type: 'relation', osm_id: 118868, lat: '26.1420', lon: '-81.7948', name: 'Naples', display_name: 'Naples, Collier County, Florida, United States',
      addresstype: 'city', type: 'administrative', boundingbox: ['26.08', '26.27', '-81.82', '-81.74'], address: { country_code: 'us' },
      geojson: { type: 'Polygon', coordinates: [[[-81.82, 26.08], [-81.74, 26.08], [-81.74, 26.27], [-81.82, 26.27], [-81.82, 26.08]]] } }]);
  }
  return r.abort();
}
async function open(browser, vp, theme) {
  const phone = vp.width < 600;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route);
  await p.addInitScript(() => { for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k, '1'); });
  await p.goto(BASE + PAGE + '?tab=map', { waitUntil: 'load' });
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 120000 });
  if (theme) await p.evaluate(th => document.documentElement.setAttribute('data-sl-theme', th), theme);
  await p.addStyleTag({ content: '[class*="mtoast"]{display:none!important}' });
  await p.waitForTimeout(800);
  return { ctx, p, errs };
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 76 }); };
const st = (p) => p.evaluate(() => window.SL_GEOX ? window.SL_GEOX.state() : null);
const crumbs = (p) => p.evaluate(() => [...document.querySelectorAll('#gx-panel .gx-crumbs .gx-cr')].map(b => b.textContent.trim()));
async function searchPick(p, q, want) {
  await p.fill('#gx-q', q); await p.waitForTimeout(700);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#gx-panel .gx-body [data-go]')].map(b => ({ id: b.getAttribute('data-go'), t: b.innerText.replace(/\s+/g, ' ') })));
  const hit = rows.find(r => want(r));
  if (hit) { await p.click('#gx-panel [data-go="' + hit.id + '"]'); await p.waitForTimeout(1400); }
  return { rows, hit };
}
async function waitKids(p) { await p.waitForFunction(() => { const s = window.SL_GEOX.state(); return s && (s.kids > 0 || !document.querySelector('#gx-panel .gx-loading')); }, null, { timeout: 20000 }).catch(() => {}); }

(async () => {
  const browser = await chromium.launch();
  for (const [label, vp, theme] of [['desktop', { width: 1280, height: 900 }, 'light'], ['phone', { width: 390, height: 844 }, 'dark']]) {
    const phone = vp.width < 600;
    console.log('--- ' + label + ' (' + theme + ')');
    const { ctx, p, errs } = await open(browser, vp, theme);
    // ---- the button and the browser ----
    const hasBtn = await p.evaluate(() => { const b = document.getElementById('gx-toggle'); return !!b && !!b.closest('#mx-bar'); });
    ok(hasBtn, label + ': a Places button is on the map toolbar');
    await p.evaluate(() => document.getElementById('gx-toggle').click());
    await p.waitForSelector('#gx-panel:not([hidden]) .gx-list', { timeout: 20000 });
    const nC = await p.evaluate(() => document.querySelectorAll('#gx-panel .gx-list [data-go]').length);
    ok(nC >= 200, label + ': the browser lists the countries and territories (' + nC + ')');
    ok(await p.evaluate(() => document.getElementById('gx-toggle').getAttribute('aria-pressed') === 'true'), label + ': the Places button shows it is on');
    await shot(p, label + '-places-home');

    // ---- Portugal > Lisboa > Cascais > Carcavelos e Parede (search) ----
    const t0 = Date.now();
    const r1 = await searchPick(p, 'Carcavelos', r => /Carcavelos e Parede/.test(r.t));
    ok(!!r1.hit && /Parish/.test(r1.hit.t) && /Cascais, Lisboa, Portugal/.test(r1.hit.t), label + ': search "Carcavelos" finds the parish with its municipality and district (' + (r1.hit ? r1.hit.t : JSON.stringify(r1.rows.slice(0, 3))) + ')');
    const c1 = await crumbs(p);
    ok(c1.join(' > ') === 'World > Portugal > Lisboa > Cascais > Carcavelos e Parede', label + ': breadcrumbs ' + c1.join(' > '));
    const cam1 = await p.evaluate(() => window.SL_MAP_CAM.get().fz);
    ok(cam1 > 150, label + ': the map zoomed right in to the parish (zoom ' + Math.round(cam1) + ') in ' + (Date.now() - t0) + ' ms');
    const off = await p.evaluate(() => (document.querySelector('#gx-panel .gx-off') || {}).textContent || '');
    ok(/União das freguesias de Carcavelos e Parede/.test(off), label + ': the official name is shown (' + off + ')');
    ok(await p.evaluate(() => window.SL_GEOX_ON()), label + ': the map draws the picked place');
    await shot(p, label + '-places-carcavelos');
    // up to Cascais: its parishes, the right word
    await p.click('#gx-panel .gx-crumbs [data-id="PRT/lisboa/cascais"]'); await waitKids(p); await p.waitForTimeout(800);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#gx-panel .gx-tabs [data-tab]')].map(b => b.textContent.trim()));
    ok(/^Parishes\s*4$/.test(tabs[0]), label + ': Cascais lists its 4 parishes ("' + tabs[0] + '")');
    const typ = await p.evaluate(() => document.querySelector('#gx-panel .gx-type').textContent);
    ok(/^Municipality in Lisboa, Portugal/.test(typ), label + ': Cascais is a municipality in Lisboa (' + typ + ')');
    // a tap on the map on a parish opens it
    const tapped = await p.evaluate(async () => { const u = await window.SL_GEOX.unit('PRT/lisboa/cascais/alcabideche'); const b = u.b; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const lon = b[0] + (b[1] - b[0]) * i / 10, lat = b[2] + (b[3] - b[2]) * j / 10; const ctx = document.createElement('canvas').getContext('2d'); }
      return window.SL_GEOX_TAP((b[0] + b[1]) / 2, (b[2] + b[3]) / 2) && window.SL_GEOX.state().cur; });
    ok(/^PRT\/lisboa\/cascais\//.test(String(tapped)), label + ': a tap on the map opens the parish under it (' + tapped + ')');
    await shot(p, label + '-places-cascais');

    // ---- United States > Florida > Collier County ----
    await searchPick(p, 'Florida', r => /^Florida State or territory/.test(r.t) || /Florida.*State or territory.*United States/.test(r.t));
    await waitKids(p);
    const fl = await p.evaluate(() => ({ s: window.SL_GEOX.state(), tab: (document.querySelector('#gx-panel .gx-tabs [data-tab]') || {}).textContent, n: document.querySelector('#gx-panel .gx-sum b').textContent }));
    ok(fl.s.cur === 'USA/florida' && /Counties\s*67/.test(fl.tab), label + ': Florida opens with its 67 counties (' + fl.tab + ')');
    await shot(p, label + '-places-florida');
    await p.click('#gx-panel [data-go="USA/florida/collier-county"]'); await p.waitForTimeout(1500);
    const co = await p.evaluate(async () => { const f = await window.SL_GEOX.unit('USA/florida'), c = await window.SL_GEOX.unit('USA/florida/collier-county');
      const n = (u) => { let k = 0; for (let i = 1; i < u.x.length; i += 2) if (u.x[i] >= 2) k++; return k; };
      return { f: n(f), c: n(c), crumbs: [...document.querySelectorAll('#gx-panel .gx-crumbs .gx-cr')].map(b => b.textContent.trim()).join(' > '), typ: document.querySelector('#gx-panel .gx-type').textContent }; });
    ok(co.crumbs === 'World > United States > Florida > Collier County', label + ': ' + co.crumbs);
    ok(co.c > 0 && co.c < co.f, label + ': Collier County lists fewer snakes than Florida - not every Florida snake copied down (' + co.c + ' of ' + co.f + ')');
    ok(/^County in Florida, United States/.test(co.typ), label + ': it is called a county (' + co.typ + ')');
    // Records (GBIF, made-up answer here)
    GBIF_CALLS.length = 0;
    await p.click('#gx-panel .gx-tabs [data-tab="rec"]');
    await p.waitForSelector('#gx-panel .gx-stats', { timeout: 15000 }).catch(() => {});
    const rec = await p.evaluate(() => ({ stats: [...document.querySelectorAll('#gx-panel .gx-stats b')].map(b => b.textContent), txt: document.querySelector('#gx-panel .gx-rec') ? document.querySelector('#gx-panel .gx-rec').innerText : '' }));
    ok(rec.stats[0] === '412' && rec.stats[1] === '1', label + ': Records shows GBIF\'s count and the species it matched (' + rec.stats + ')');
    ok(/not proof/.test(rec.txt) && /museum specimens/.test(rec.txt) && /1 species with records isn.t in SnakeList/.test(rec.txt), label + ': records are labelled as records (not animals), with their kinds and what was not matched');
    const g = GBIF_CALLS[0] ? decodeURIComponent(GBIF_CALLS[0]) : '';
    ok(/geometry=(MULTI)?POLYGON\(\(/.test(g) && /taxonKey=4287591/.test(g) && g.length < 9000, label + ': GBIF is asked for the county\'s own outline, snake families only (' + g.length + ' chars)');
    await shot(p, label + '-places-collier-records');
    // a town from OpenStreetMap: Naples (only when the button is pressed)
    await p.fill('#gx-q', 'Naples'); await p.waitForTimeout(700);
    await p.click('#gx-panel [data-a="osm"]'); await p.waitForTimeout(900);
    await p.click('#gx-panel [data-osm="0"]'); await p.waitForTimeout(2500);
    const nap = await p.evaluate(() => ({ s: window.SL_GEOX.state(), note: (document.querySelector('#gx-panel .gx-note') || {}).textContent || '', crumbs: [...document.querySelectorAll('#gx-panel .gx-crumbs .gx-cr')].map(b => b.textContent.trim()).join(' > ') }));
    ok(nap.s.loc === 'Naples' && /Collier County/.test(nap.crumbs), label + ': Naples (OpenStreetMap) sits in Collier County (' + nap.crumbs + ')');
    ok(/boundary/.test(nap.note) && /too broad for a single town/.test(nap.note), label + ': the town view says what its lists can and cannot mean');
    await shot(p, label + '-places-naples');

    // ---- each country's own words ----
    const WORDS = { PRT: 'District or autonomous region', USA: 'State or territory', CAN: 'Province or territory', AUS: 'State or territory', GBR: 'Country', ESP: 'Autonomous community',
      BRA: 'State', FRA: 'Region', IND: 'State or union territory', JPN: 'Prefecture', ZAF: 'Province', DEU: 'State', MEX: 'State', CHN: 'Province-level division', NGA: 'State', KEN: 'County' };
    const LV = await p.evaluate(async (W) => { const out = {}; for (const k of Object.keys(W)) { try { const r = await fetch('geo/admin/' + k + '/root.json').then(x => x.json()); out[k] = { l: r.levels.map(l => l.t), n: r.kids.length, kid: r.kids[0] && r.kids[0].n }; } catch (e) { out[k] = null; } } return out; }, WORDS);
    for (const k of Object.keys(WORDS)) ok(LV[k] && LV[k].l[0] === WORDS[k] && LV[k].n > 0, label + ': ' + k + ' first level is "' + WORDS[k] + '" (' + (LV[k] ? LV[k].l.join(' > ') + ', ' + LV[k].n + ' units' : 'missing') + ')');
    ok(LV.PRT && LV.PRT.l.join('>') === 'District or autonomous region>Municipality>Parish', label + ': Portugal: district > municipality > parish');
    ok(LV.ESP && LV.ESP.l.join('>') === 'Autonomous community>Province>Municipality', label + ': Spain: autonomous community > province > municipality');
    ok(LV.FRA && LV.FRA.l.join('>') === 'Region>Department>Arrondissement>Commune', label + ': France: region > department > arrondissement > commune');
    ok(LV.JPN && LV.JPN.l.join('>') === 'Prefecture>Municipality', label + ': Japan: prefecture > municipality');
    ok(LV.ZAF && /Local municipality/.test(LV.ZAF.l.join('>')), label + ': South Africa: province > district > local municipality');
    // terms per unit: Puerto Rico is a territory, Azores an autonomous region
    const ty = await p.evaluate(async () => [(await window.SL_GEOX.unit('USA/puerto-rico')).t, (await window.SL_GEOX.unit('PRT/acores')).t, (await window.SL_GEOX.unit('CAN/yukon')).t]);
    ok(ty[0] === 'Territory' && ty[1] === 'Autonomous region', label + ': units that differ from their level are named so (' + ty + ')');
    // the Azores have no snakes: an honest empty list
    await p.evaluate(() => window.SL_GEOX.open('PRT/acores')); await p.waitForTimeout(1500);
    await p.click('#gx-panel .gx-tabs [data-tab="sp"]').catch(() => {});
    const az = await p.evaluate(() => document.querySelector('#gx-panel .gx-pane').innerText);
    ok(/No snake is recorded here/.test(az) && /doesn.t prove/.test(az), label + ': the Azores: no snakes, said honestly');

    // ---- the checklist filter ----
    await p.evaluate(() => window.SL_GEOX.open('USA/florida/collier-county')); await p.waitForTimeout(1800);
    await p.click('#gx-panel [data-a="filter"]'); await p.waitForTimeout(2500);
    const fil = await p.evaluate(() => ({ f: window.SL_GEOX_FILT && window.SL_GEOX_FILT.ids.size, shown: (Array.isArray(window.SL_SHOWN_IDS) ? window.SL_SHOWN_IDS : []).length, chip: (document.querySelector('#gx-chips') || {}).textContent || '', tab: (document.querySelector('#tab-guide') || {}).className }));
    ok(fil.f > 0 && fil.shown === fil.f, label + ': the checklist shows exactly Collier County\'s supported snakes (' + fil.shown + ' of ' + fil.f + ')');
    ok(/Collier County/.test(fil.chip), label + ': a "Collier County" chip in the Location filter (' + fil.chip.trim() + ')');
    await p.evaluate(() => { const d = document.querySelector('details.fsec[data-sec="location"]'); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } }); await p.waitForTimeout(500);
    await shot(p, label + '-checklist-filter');
    await p.evaluate(() => document.querySelector('#gx-chips .gx-chipx').click()); await p.waitForTimeout(1500);
    const after = await p.evaluate(() => ({ f: !!window.SL_GEOX_FILT, shown: (Array.isArray(window.SL_SHOWN_IDS) ? window.SL_SHOWN_IDS : []).length }));
    ok(!after.f && after.shown > fil.shown, label + ': removing the chip brings every snake back (' + after.shown + ')');
    // the dialog from the Location filter
    await p.evaluate(() => document.getElementById('gx-pickbtn').click()); await p.waitForSelector('.gx-backdrop:not([hidden]) #gx-panel.gx-modal', { timeout: 15000 });
    await p.fill('#gx-q', 'Queensland'); await p.waitForTimeout(800);
    const qrow = await p.evaluate(() => { const b = [...document.querySelectorAll('#gx-panel [data-go]')].find(x => /^Queensland/.test(x.innerText)); return b ? b.getAttribute('data-go') : null; });
    ok(qrow === 'AUS/queensland', label + ': the Location filter\'s dialog finds Queensland (' + qrow + ')');
    if (qrow) { await p.click('#gx-panel [data-go="' + qrow + '"]'); await p.waitForTimeout(1200); }
    await shot(p, label + '-picker-dialog');
    await p.click('#gx-panel [data-a="filter"]'); await p.waitForTimeout(1500);
    const q2 = await p.evaluate(() => ({ f: window.SL_GEOX_FILT && window.SL_GEOX_FILT.label, open: !!document.querySelector('.gx-backdrop:not([hidden])') }));
    ok(q2.f === 'Queensland' && !q2.open, label + ': "Use this area" filters to Queensland and closes the dialog');
    await p.evaluate(() => window.SL_GEOX.clearFilter());

    // ---- phone / layout ----
    await p.evaluate(() => window.SL_GEOX.open('BRA/amazonas')); await p.waitForTimeout(2000);
    const L = await p.evaluate(() => { const g = document.getElementById('gx-panel').getBoundingClientRect(), s = document.getElementById('globe-stage').getBoundingClientRect();
      return { gl: Math.round(g.left), gt: Math.round(g.top), gw: Math.round(g.width), st: Math.round(s.top), sh: Math.round(s.height), sw: Math.round(s.width), sx: document.documentElement.scrollWidth, vw: innerWidth }; });
    if (phone) ok(L.gt - L.st > L.sh * 0.3 && L.gw >= L.sw - 2, 'phone: Places is a sheet across the bottom, the map still in view above it ' + JSON.stringify(L));
    else ok(L.gw <= 360 && L.gl - 0 < 400, 'desktop: Places is a panel down the left of the map ' + JSON.stringify(L));
    ok(L.sx <= L.vw + 1, label + ': no sideways scroll (' + L.sx + ' / ' + L.vw + ')');
    await shot(p, label + '-places-amazonas');
    // closing: the map's own taps work again
    await p.click('#gx-panel [data-a="close"]'); await p.waitForTimeout(500);
    ok(!(await p.evaluate(() => window.SL_GEOX_ON())) && !(await p.evaluate(() => window.SL_GEOX_TAP(0, 0))), label + ': closed, the map is back to normal');
    ok(errs.length === 0, label + ': no page errors ' + JSON.stringify(errs.slice(0, 3)));
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED, ' + passes + ' passed' : 'ALL ' + passes + ' PASSED');
})();
