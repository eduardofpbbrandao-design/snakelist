// range-p26 (26 Dec 2026, D26-CARD-RANGE + D26-CARD-RANGE-STATES + D26-STATE-DATA) - a species card's continent tag -> the map ->
// "See precise range" (its own countries) -> "See states" (its states lit and the same states listed in the region panel).
// Eduardo: "When you click a cont I sent of a apecies card and it sends you to the map it dhould say see precise and it shows you
// exactly where so what countries and then you b could see the countries' states or whatver"; "When clicking see sttes or whatver it
// should show the stayes or whatever of wherever something lives and in the panel it should so the same"; "Data for states or
// whatever of species aRe wrong like mainland tiger snake and lots of mors".
//  N  Mainland Tiger Snake (Notechis scutatus) at 390x844, 360x780, 844x390, 1366x900 (+ dark): the tag opens the map with the bar and a
//     visible "See precise range"; precise -> only Australia lit, 1 species; See states -> the panel lists exactly the sourced states
//     (Reptile Database: NSW, Qld, SA, Vic, WA, Tas + the ACT enclave, which the GARD range covers whole) with how much of each the range
//     map covers (Western Australia: a small part); the bar never overlaps the caption, toolbar or map; controls >= 40 px; no title tooltips
//     follow-up: the states are shaded by how much of each the range covers (WA/Qld light, SA mid, NSW/Vic deep - canvas pixels),
//     the key reads Most of it / Part of it / A small part / None recorded (bottom-right), the range's edges drawn on top
//  U  Eastern Diamondback (Crotalus adamanteus), desktop: the Reptile Database's 7 states (Louisiana was missing before the audit)
//  B  Jararaca (Bothrops jararaca), phone: the panel lists the card's Brazilian states + Misiones (Argentina), the same set
//  Z  a snake with no state data (Mopanveldophis zebrinus): country level only, an honest note, no See states button
//  D  the data: the audit's corrections are on the cards (Naja naja gets Tamil Nadu, Kerala, Maharashtra...)
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/range-p26.js [shot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:' + (process.env.PORT || 9866) + '/';
const PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || '';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
const allErrs = [];

async function open(b, w, h, o) {
  o = o || {};
  const mob = w < 900;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, locale: 'en-GB', colorScheme: o.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => allErrs.push(w + 'x' + h + ': ' + e.message));
  if (LOCAL) await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(([k, dark]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
  }, [SKIP, !!o.dark]);
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(800);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(400);
  return { ctx, p };
}
// the checklist: find the snake, tap its continent tag (the pin chip)
async function tapTag(p, id) {
  const name = await p.evaluate((id) => document.querySelector('#grid .card[data-id="' + id + '"]').dataset.name, id);
  await p.fill('#search', name); await p.waitForTimeout(1200);
  await p.evaluate((id) => {
    const t = [...document.querySelectorAll('#grid .card[data-id="' + id + '"] .card-tags .tag')].find((t) => t.querySelector('use[href="#i-pin"]'));
    t.id = 'zz-tag'; t.scrollIntoView({ block: 'center' });
  }, id);
  await p.click('#zz-tag');
  await p.waitForFunction((id) => window.SL_RANGE_P26_API && window.SL_RANGE_P26_API.state().id === id, id, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(600);
  return name;
}
const state = (p) => p.evaluate(() => {
  const bar = document.getElementById('slr-bar'), vis = (id) => { const e = document.getElementById(id); return !!(e && !e.hidden && e.offsetWidth); };
  const S = window.SL_MAP_SEARCH ? window.SL_MAP_SEARCH() : null;
  return { api: window.SL_RANGE_P26_API && window.SL_RANGE_P26_API.state(), bar: bar && !bar.hidden ? bar.innerText.replace(/\s+/g, ' ') : '',
    tab: (document.querySelector('.tab-btn.active') || {}).id, precise: vis('slr-precise'), states: vis('slr-states'), area: vis('slr-area'),
    statesTxt: (document.getElementById('slr-states') || {}).textContent, note: (document.getElementById('slr-note') || {}).textContent || '',
    cap: document.getElementById('heat-caption').textContent, lit: window.SL_MAP_SCOPE ? Object.keys(window.SL_MAP_SCOPE.codes).sort() : [],
    found: S ? S.species.map((s) => s.id) : [],
    rows: [...new Set([...document.querySelectorAll('#cp-list .cp-state-pick[data-prov]')].map((r) => (r.getAttribute('data-cc') || '').toUpperCase() + ':' + r.getAttribute('data-prov')))], // (the "choose one" summary repeats them)
    share: [...document.querySelectorAll('#cp-list .cp-state-pick[data-prov]')].map((r) => [r.getAttribute('data-prov'), (r.querySelector('.slr-share') || {}).textContent || '']),
    titles: bar ? bar.querySelectorAll('[title]').length : -1 };
});
const cardKeys = (p, id) => p.evaluate((id) => {
  const c = document.querySelector('#grid .card[data-id="' + id + '"]');
  return (c.getAttribute('data-states') || '').split('|').filter(Boolean).map((s) => 'US:' + s).concat((c.getAttribute('data-provinces') || '').split('|').filter(Boolean)).sort();
}, id);
// the bar: inside the page, its controls >= 40 px and side by side without overlapping, and nothing else of the map's head over it
const layout = (p) => p.evaluate(() => {
  const bar = document.getElementById('slr-bar'); if (!bar || bar.hidden) return null;
  const R = (e) => e.getBoundingClientRect(), br = R(bar);
  const ctrls = [...bar.querySelectorAll('button')].filter((e) => !e.hidden && e.offsetWidth).map(R);
  let over = 0; for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) { const a = ctrls[i], b = ctrls[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over++; }
  const others = ['heat-caption', 'globe-row', 'globe-btns'].map((id) => document.getElementById(id)).filter((e) => e && e.offsetWidth).map(R)
    .concat([...document.querySelectorAll('.p26-bar, .slm-toolbar, .heat-search')].filter((e) => e.offsetWidth).map(R));
  const hit = others.filter((o) => o.height > 0 && br.left < o.right - 1 && o.left < br.right - 1 && br.top < o.bottom - 1 && o.top < br.bottom - 1).length;
  return { over, hit, minH: Math.min(...ctrls.map((c) => c.height)), out: br.left < -0.5 || br.right > innerWidth + 0.5, textOver: bar.scrollWidth > bar.clientWidth + 1 };
});
// the colour of the map at a point inside each state (canvas pixels), and the key's rows and place
const statePixels = (p) => p.evaluate(() => {
  const cv = document.getElementById('globe'), g = cv.getContext('2d'), b = window.SL_MAP_BOX(), sx = cv.width / cv.clientWidth;
  const at = (lon, lat) => { const d = g.getImageData(Math.round((b[0] + (lon + 180) / 360 * b[2]) * sx), Math.round((b[1] + (90 - lat) / 180 * b[3]) * sx), 1, 1).data; return [d[0], d[1], d[2]]; };
  const lg = document.getElementById('map-legend'), lr = lg.getBoundingClientRect(), sr = document.getElementById('globe-stage').getBoundingClientRect();
  const st = window.SL_RANGE_P26_API.state();
  return { WA: at(121, -25), QLD: at(144, -22), NSW: at(146.5, -32.5), VIC: at(144.5, -36.8), SA: at(135, -29), shade: st.rangeShade, edge: st.edge,
    legend: lg.hidden ? [] : [...lg.querySelectorAll('.legend-row')].filter((r) => !r.hidden).map((r) => r.textContent.trim()),
    key: { r: lr.right, b: lr.bottom, sr: sr.right, sb: sr.bottom, sw: sr.width, sh: sr.height } };
});
async function shot(p, name) { if (SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 80 }); } }
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

(async () => {
  const b = await chromium.launch();
  const TIGER = ['AU:Australian Capital Territory', 'AU:New South Wales', 'AU:Queensland', 'AU:South Australia', 'AU:Tasmania', 'AU:Victoria', 'AU:Western Australia'];
  /* ---------------------------------------------------------------- N */
  for (const [w, h, dark] of [[390, 844], [360, 780], [844, 390], [1366, 900], [390, 844, 1]]) {
    const tag = w + 'x' + h + (dark ? ' dark' : '');
    const { ctx, p } = await open(b, w, h, { dark });
    await tapTag(p, 'notechis-scutatus');
    let s = await state(p);
    ok(s.tab === 'tab-map' && s.api && s.api.id === 'notechis-scutatus' && s.api.step === 0, `N ${tag}: the Oceania tag opens the map with the snake's bar (${s.tab}, ${JSON.stringify(s.api)})`);
    ok(s.precise && /Mainland Tiger Snake/.test(s.bar) && /Oceania/.test(s.bar), `N ${tag}: the bar names the snake and offers "See precise range" ("${s.bar.slice(0, 80)}")`);
    await p.evaluate(() => document.getElementById('slr-bar').scrollIntoView({ block: 'nearest' }));
    let L = await layout(p);
    ok(L && !L.over && !L.hit && !L.out && !L.textOver && L.minH >= 40, `N ${tag}: bar layout (overlaps ${L && L.over}, over other parts ${L && L.hit}, min ${L && Math.round(L.minH)} px)`);
    ok(s.titles === 0, `N ${tag}: no hover title tooltips in the bar`);
    if (!dark && w === 390) await shot(p, 'phone-1-tag-opens-map');
    await p.click('#slr-precise'); await p.waitForTimeout(1800);
    s = await state(p);
    ok(same(s.found, ['notechis-scutatus']) && same(s.lit, ['au']) && /^1 living species/.test(s.cap), `N ${tag}: See precise range -> only Australia lit, 1 species (${s.lit.join(',')}; "${s.cap.slice(0, 60)}")`);
    ok(/1 country: Australia/.test(s.bar) && s.states && /^See states/.test(s.statesTxt) && s.area, `N ${tag}: the bar says "1 country: Australia" and offers ${s.statesTxt} + Show range map`);
    if (!dark && w === 390) { await p.evaluate(() => document.getElementById('slr-bar').scrollIntoView({ block: 'start' })); await shot(p, 'phone-2-precise-countries'); }
    await p.click('#slr-states'); await p.waitForTimeout(2600);
    s = await state(p);
    const card = await cardKeys(p, 'notechis-scutatus');
    ok(same(card, TIGER), `N ${tag}: the card's states = the sourced states (${card.length})`);
    ok(same(s.rows.slice().sort(), TIGER), `N ${tag}: the panel lists exactly the same states (${s.rows.length}: ${s.rows.map((r) => r.slice(3)).join(', ')})`);
    const wa = s.share.find((x) => x[0] === 'Western Australia'), vic = s.share.find((x) => x[0] === 'Victoria');
    ok(wa && /small part/.test(wa[1]) && vic && /most of it/.test(vic[1]), `N ${tag}: the panel says how much of each the range map covers (WA "${wa && wa[1]}", Vic "${vic && vic[1]}")`);
    ok(s.api.step === 2 && /^Hide/.test(s.statesTxt), `N ${tag}: the button now hides them again ("${s.statesTxt}")`);
    // the map itself: each state shaded by how much of it the range covers (read from the canvas), the key to match
    await p.waitForTimeout(600);
    const px = await statePixels(p);
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    ok(px.shade && lum(px.WA) > lum(px.NSW) + 60 && lum(px.QLD) > lum(px.VIC) + 60 && lum(px.SA) > lum(px.NSW) + 20 && lum(px.WA) > lum(px.SA) + 20,
      `N ${tag}: WA and Qld (6%, 8% of them in the range) light, SA (25%) mid, NSW and Vic (54%, 100%) deep on the canvas (WA ${px.WA} Qld ${px.QLD} SA ${px.SA} NSW ${px.NSW} Vic ${px.VIC})`);
    ok(px.WA.join() === px.QLD.join() && px.NSW.join() === px.VIC.join() && lum(px.WA) < 245, `N ${tag}: one light tint, one deep green, the light tint is a tint (not white)`);
    ok(px.legend[0] && /^Most of it/.test(px.legend[0]) && /^Part of it/.test(px.legend[1]) && /^A small part/.test(px.legend[2]) && /^(No|None)/.test(px.legend[3] || ''),
      `N ${tag}: the key reads "${px.legend.join(' / ')}"`);
    ok(px.key && px.key.r > px.key.sr - px.key.sw * 0.5 && px.key.b > px.key.sb - px.key.sh * 0.5, `N ${tag}: the key stays in the map's bottom-right`);
    ok(px.edge, `N ${tag}: the GARD range's own edges are drawn over the lit states`);
    if (!dark && w === 390) await shot(p, 'phone-3-states-panel');
    if (w === 1366) { await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'start' })); await shot(p, 'desktop-tiger-states'); }
    await p.click('#slr-area').catch(() => {}); await p.waitForTimeout(2200);
    const ar = await p.evaluate(() => window.SL_MAP_AREA_ID && window.SL_MAP_AREA_ID());
    ok(ar === 'notechis-scutatus', `N ${tag}: Show range map draws the GARD range (${ar})`);
    if (!dark && w === 390) await shot(p, 'phone-4-range-map');
    if (dark) await shot(p, 'phone-dark-range-map');
    await ctx.close();
  }
  /* ---------------------------------------------------------------- U */
  {
    const { ctx, p } = await open(b, 1366, 900);
    await tapTag(p, 'crotalus-adamanteus');
    await p.click('#slr-precise'); await p.waitForTimeout(1800);
    await p.click('#slr-states'); await p.waitForTimeout(2600);
    const s = await state(p), want = ['US:AL', 'US:FL', 'US:GA', 'US:LA', 'US:MS', 'US:NC', 'US:SC'];
    ok(same((await cardKeys(p, 'crotalus-adamanteus')), want), 'U: the card has the Reptile Database\'s 7 states (Louisiana added by the audit)');
    ok(same(s.rows.slice().sort(), want), `U: the panel lists the same 7 states (${s.rows.join(', ')})`);
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'start' })); await shot(p, 'desktop-us-diamondback');
    await ctx.close();
  }
  /* ---------------------------------------------------------------- B + Z + D */
  {
    const { ctx, p } = await open(b, 390, 844);
    await tapTag(p, 'bothrops-jararaca');
    await p.click('#slr-precise'); await p.waitForTimeout(1800);
    let s = await state(p);
    ok(same(s.lit, ['ar', 'br', 'py']), `B: precise -> its 3 countries lit (${s.lit.join(',')})`);
    await p.click('#slr-states'); await p.waitForTimeout(2600);
    s = await state(p);
    const card = await cardKeys(p, 'bothrops-jararaca');
    ok(same(s.rows.slice().sort(), card) && card.some((k) => k.startsWith('BR:')) && card.includes('AR:Misiones'), `B: the panel lists the card's ${card.length} states/provinces in Brazil and Argentina`);
    await shot(p, 'phone-brazil-jararaca');
    await p.evaluate(() => window.SL_RANGE_P26_API.close());
    await p.evaluate(() => document.getElementById('tab-guide').click());
    await p.waitForTimeout(800);
    await tapTag(p, 'mopanveldophis-zebrinus');
    await p.click('#slr-precise'); await p.waitForTimeout(1800);
    s = await state(p);
    ok(same(s.lit, ['ao', 'na']) && !s.states && /No .*data for this snake yet: its range is shown by country only/.test(s.note), `Z: no state data -> countries only, no See states, honest note ("${s.note}")`);
    await shot(p, 'phone-no-state-data');
    const naja = await cardKeys(p, 'naja-naja');
    ok(['IN:Tamil Nadu', 'IN:Kerala', 'IN:Maharashtra'].every((k) => naja.includes(k)), `D: Naja naja now has the states the Reptile Database names (${naja.filter((k) => k.startsWith('IN:')).length} in India)`);
    await ctx.close();
  }
  ok(allErrs.length === 0, 'no page errors' + (allErrs.length ? ': ' + allErrs.slice(0, 3).join(' | ') : ''));
  console.log(`\n${passes} passed, ${fails} failed`);
  await b.close();
})();
