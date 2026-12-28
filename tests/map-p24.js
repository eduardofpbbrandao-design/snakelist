// map-p24 (24 Dec 2026, docs/quality/map-p24.md): the phones' map sheet (colours, photo boxes, nothing under the bottom bar), the
// wrong "Guarda" (where you are now comes from the exact position and the official boundaries, not a 0.1-degree rounded point,
// and a chosen place / a selected region is never called your location), manual correction, and the bottom tab bar that shows
// only while the main tabs at the top are out of sight (D24-MAP, D24-MAPLABEL, D24-BOTTOMNAV).
// Nothing outside the page is asked: the browser's location is mocked (real Portuguese coordinates), the internet-country
// lookup (api.country.is) answers PT, every other outside host is blocked. Boundaries: the site's own geo/admin files.
//  A BOTTOMNAV  390x844: bar hidden while the top tabs show, shown once they scroll away, hidden again back at the top; the page's
//               bottom room never changes (no jump); 360/412 too; desktop has no bar
//  B GUARDA     the root cause: positions in Castelo Branco / Coimbra / Viseu whose 0.1-degree rounding lands in Guarda; with
//               the fix Near me names the district the device is really in (official CAOP 2024 boundaries) + municipality
//  C NEARME     Near me at Lisbon / Porto / Coimbra / Faro / Covilha: "Your location", the right district, never Guarda; the
//               stored record holds only the rounded position and the names (the exact position is nowhere in storage)
//  D IPONLY     location blocked: no district is claimed; the country from the internet connection is offered as a country
//  E SELECTED   a user in Lisbon taps Guarda: "Selected Guarda, Portugal - district", "Your location: outside this district";
//               a user in Guarda city: "inside"; the panel title is the region, never "your location"
//  F MANUAL     choose a region (district / municipality / country) from the official list -> "Chosen place", remembered as a
//               preference (offered next time, never used silently); "Use my current location" goes back to the device
//  G STALE      a device location shared days ago: asked again quietly when the browser already allows it; otherwise
//               labelled "Last location you shared ... may be out of date"
//  H PHOTOS     the sheet's species strip at 390 / 360 / 412 (half and expanded): every card's photo box the same height and
//               top, cropped (cover), all its buttons inside the card and above the bottom bar; the last card reachable
//  I SHEET      colours: sage by day, forest green at night (not near-black), no neon; header buttons >= 40 px; the sheet's
//               bottom follows the bar (above it when shown, at the screen's bottom when the bar slides away)
//  J LABELS     the place line no longer names a town of another district ("Felgueiras, Vila Real", "Monsanto, Santarem")
//  K WIDE       tablet 768x1024 and desktop 1366x900: the panel (not a sheet) shows Selected + Map view; no page errors
//  S SHOTS      screenshots only (TAG=before|after) for docs/evidence/map-p24
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/map-p24.js [shot-dir]   (PART=A,B,...)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9711) + '/';
const PART = (process.env.PART || 'A,B,C,D,E,F,G,H,I,J,K').split(',');
const SHOTS = process.argv[2] || '';
const TAG = process.env.TAG || 'after';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PT = { lisbon: [38.7234, -9.1393, 'Lisboa'], porto: [41.1496, -8.6110, 'Porto'], coimbra: [40.2056, -8.4196, 'Coimbra'], faro: [37.0194, -7.9304, 'Faro'],
  covilha: [40.2806, -7.5045, 'Castelo Branco'], guarda: [40.5373, -7.2676, 'Guarda'] };

async function open(b, w, h, o) {
  o = o || {};
  const mob = o.mob != null ? o.mob : w <= 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, timezoneId: 'Europe/Lisbon', locale: 'en-GB', colorScheme: o.dark ? 'dark' : 'light',
    geolocation: o.geo ? { latitude: o.geo[0], longitude: o.geo[1] } : undefined, permissions: o.geo ? ['geolocation'] : [] });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  p.outside = []; p.on('request', (r) => { const u = r.url(); if (!/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u) && !/^data:|^blob:/.test(u)) p.outside.push(u); });
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url();
    if (u.startsWith('https://api.country.is/')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ip: '203.0.113.9', country: 'PT' }) });
    return r.abort();
  });
  await p.addInitScript(([k, dark, visit]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
    if (visit) sessionStorage.setItem('sl-nearme-visit', JSON.stringify(visit));
  }, [SKIP, !!o.dark, o.visit || null]);
  await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(1500);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(600);
  return { ctx, p };
}
async function toMap(p, top) {
  await p.evaluate(() => document.getElementById('tab-map').click());
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && window.SL_NEARME_MAP && window.SL_NEARME_MAP.ready(), null, { timeout: 40000 });
  await p.evaluate((t) => window.scrollTo(0, document.getElementById('globe-stage').getBoundingClientRect().top + scrollY - t), top == null ? 90 : top);
  await p.waitForTimeout(600);
}
async function shot(p, name) { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 80 }); }
async function nearMe(p) {
  await p.evaluate(() => document.getElementById('nm-toggle').click()); await p.waitForTimeout(1000);
  const go = await p.$('.nm-ask-wrap:not([hidden]) .nm-ask-go'); if (go) await go.click();
  await p.waitForFunction(() => { const t = document.getElementById('cp-title'); return t && /location|chosen|country|Near you/i.test(t.textContent) && !document.getElementById('country-panel').hidden; }, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1500);
  return panel(p);
}
const panel = (p) => p.evaluate(() => { const c = document.getElementById('p24-ctx'); return { title: document.getElementById('cp-title').textContent, sub: document.getElementById('cp-sub').textContent, ctx: c && !c.hidden ? [...c.querySelectorAll('.p24-l')].map((l) => l.querySelector('.p24-k').textContent + ' ' + l.querySelector('.p24-v').textContent).join(' | ').replace(/\s+/g, ' ') : '', info: window.SL_NEARME_INFO ? window.SL_NEARME_INFO() : null, hidden: document.getElementById('country-panel').hidden }; });
async function selectRegion(p, cc, lat, lon) {
  await p.evaluate((c) => window.SL_MAP_SELECT_COUNTRY(c), cc); await p.waitForTimeout(2200);
  if (await p.isVisible('#see-provinces')) { await p.click('#see-provinces'); await p.waitForTimeout(1500); }
  await p.evaluate(() => window.scrollTo(0, document.getElementById('globe-stage').getBoundingClientRect().top + scrollY - 90)); await p.waitForTimeout(500);
  const xy = await p.evaluate(([la, lo]) => { const cv = document.getElementById('globe'), r = cv.getBoundingClientRect(), b = window.SL_MAP_BOX(); return [r.left + b[0] + (lo + 180) / 360 * b[2], r.top + b[1] + (90 - la) / 180 * b[3]]; }, [lat, lon]);
  const mob = await p.evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (mob) await p.touchscreen.tap(xy[0], xy[1]); else await p.mouse.click(xy[0], xy[1]);
  await p.waitForTimeout(2500);
  // (the region's kind - "district" - comes from the official boundary files, read once on first use)
  await p.waitForFunction(() => { const c = document.getElementById('p24-ctx'); return !c || c.hidden || !/^Selected/i.test(c.textContent) || /·/.test(c.querySelector('.p24-sel') ? c.querySelector('.p24-sel').textContent : '·'); }, null, { timeout: 8000 }).catch(() => {});
  return panel(p);
}
const navState = (p) => p.evaluate(() => { const n = document.getElementById('sl-bnav'), r = n.getBoundingClientRect(), cs = getComputedStyle(n), hit = document.elementFromPoint(innerWidth / 2, innerHeight - 20);
  return { vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.top < innerHeight - 2, tabsvis: document.documentElement.classList.contains('sl-bnav-tabsvis'), hit: !!(hit && hit.closest('#sl-bnav')), pad: getComputedStyle(document.body).paddingBottom,
    tabs: (() => { const t = document.querySelector('.tabs').getBoundingClientRect(); return t.bottom > 0 && t.top < innerHeight; })(), top: Math.round(r.top) }; });
const sheetGeo = (p) => p.evaluate(() => { const s = document.getElementById('country-panel'), n = document.getElementById('sl-bnav'), L = document.getElementById('cp-list'); const sr = s.getBoundingClientRect(), nr = n.getBoundingClientRect(), ncs = getComputedStyle(n);
  return { st: s.getAttribute('data-sheet'), cls: s.className, bottom: Math.round(sr.bottom), top: Math.round(sr.top), navTop: ncs.visibility === 'hidden' || ncs.display === 'none' ? innerHeight : Math.round(nr.top), H: innerHeight, listB: Math.round(L.getBoundingClientRect().bottom), bg: getComputedStyle(s).backgroundColor }; });
async function waitSheetSettled(p) { await p.waitForTimeout(700); }
function lum(rgb) { const m = rgb.match(/\d+(\.\d+)?/g).map(Number); const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }
function neon(rgb) { const m = rgb.match(/\d+/g).slice(0, 3).map((x) => x / 255); const mx = Math.max(...m), mn = Math.min(...m), sv = mx === 0 ? 0 : (mx - mn) / mx; return { s: sv, v: mx, neon: sv > 0.7 && mx > 0.8 }; }
// the species strip: every hydrated card's photo box, buttons and edges
const strip = (p) => p.evaluate(() => {
  const L = document.getElementById('cp-list'), lr = L.getBoundingClientRect(), n = document.getElementById('sl-bnav'), ncs = getComputedStyle(n), navTop = ncs.visibility === 'hidden' || ncs.display === 'none' ? innerHeight : n.getBoundingClientRect().top;
  const cards = [...L.querySelectorAll(':scope > .cp-sp > .cpc-card')];
  return { on: L.classList.contains('cpc-on'), flow: getComputedStyle(L).gridAutoFlow, n: cards.length, all: L.querySelectorAll(':scope > .cp-sp').length, lb: lr.bottom, navTop,
    c: cards.map((c) => { const r = c.getBoundingClientRect(), b = getComputedStyle(c, '::before'), bt = c.querySelector('.card-bottom'), br = bt ? bt.getBoundingClientRect() : null;
      return { top: Math.round(r.top), h: Math.round(r.height), ph: parseFloat(b.height), bs: b.backgroundSize, clip: c.scrollHeight - c.clientHeight, btnTop: br ? Math.round(br.top - r.top) : -1, btnB: br ? br.bottom : 0, cardB: r.bottom, photo: !!c.getAttribute('style') && /--slp/.test(c.getAttribute('style')) }; }) };
});

(async () => {
  const b = await chromium.launch();
  try {
    /* ---------------------------------------------------------------- A BOTTOMNAV */
    if (PART.includes('A')) {
      for (const [w, h] of [[390, 844], [360, 780], [412, 915]]) {
        const { ctx, p } = await open(b, w, h);
        await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(700);
        const a0 = await navState(p);
        ok(a0.tabs && a0.tabsvis && !a0.vis && !a0.hit, `A ${w}: top tabs visible -> bottom bar hidden (and not tappable) [${JSON.stringify(a0)}]`);
        await p.evaluate(() => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().bottom + scrollY + 400); }); await p.waitForTimeout(700);
        await p.waitForFunction(() => { const n = document.getElementById('sl-bnav'); return n.getBoundingClientRect().top < innerHeight - 2; }, null, { timeout: 4000 }).catch(() => {}); // (the slide takes .22 s; on a busy machine the scroll event can come late)
        const a1 = await navState(p);
        ok(!a1.tabs && !a1.tabsvis && a1.vis && a1.hit, `A ${w}: tabs scrolled out of sight -> bottom bar shown [${JSON.stringify(a1)}]`);
        ok(a0.pad === a1.pad, `A ${w}: the page keeps the same bottom room either way (${a0.pad} / ${a1.pad}) - nothing jumps`);
        if (w === 390) await shot(p, TAG + '-bottomnav-scrolled-390');
        await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(700);
        const a2 = await navState(p);
        ok(a2.tabsvis && !a2.vis, `A ${w}: back at the top -> bar hidden again`);
        if (w === 390) await shot(p, TAG + '-bottomnav-top-390');
        // the bar's own buttons still work once it shows (Map)
        await p.evaluate(() => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().bottom + scrollY + 600); }); await p.waitForTimeout(600);
        await p.click('#sl-bnav button[data-tab="map"]'); await p.waitForTimeout(1500);
        ok(await p.evaluate(() => document.getElementById('tab-map').classList.contains('active')), `A ${w}: the bar's Map button opens the Map`);
        const css = await p.evaluate(() => { const s = document.getElementById('sl-map-p24-css').textContent; return /safe-area-inset-bottom/.test(s); });
        ok(css, `A ${w}: safe-area inset kept for the bar's room and the sheet's bottom padding`);
        ok(p.errs.length === 0, `A ${w}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
      const { ctx, p } = await open(b, 1366, 900);
      ok(await p.evaluate(() => getComputedStyle(document.getElementById('sl-bnav')).display === 'none'), 'A desktop: no bottom bar (unchanged)');
      await ctx.close();
    }
    /* ---------------------------------------------------------------- B GUARDA root cause */
    if (PART.includes('B')) {
      const { ctx, p } = await open(b, 1366, 900);
      await toMap(p);
      const r = await p.evaluate(async () => {
        const P = (lo, la) => window.SL_MAP_PROVINCE_AT('pt', lo, la), out = { tot: 0, bad: 0, toG: 0, ex: [] };
        for (let la = 36.97; la < 42.15; la += 0.05) for (let lo = -9.5; lo < -6.2; lo += 0.05) {
          const e = P(lo, la); if (!e) continue; out.tot++;
          const rr = P(Math.round(lo * 10) / 10, Math.round(la * 10) / 10);
          if (rr !== e) { out.bad++; if (rr === 'Guarda') { out.toG++; if (out.ex.length < 4) out.ex.push([+la.toFixed(2), +lo.toFixed(2), e]); } }
        }
        return out;
      });
      ok(r.toG > 0 && r.bad / r.tot > 0.04, `B root cause reproduced: rounding the position to 0.1 deg before looking up the district puts ${(100 * r.bad / r.tot).toFixed(1)}% of mainland Portugal in the wrong district, ${r.toG} sample points of Castelo Branco/Coimbra/Viseu in Guarda (e.g. ${JSON.stringify(r.ex)})`);
      // the fix: the district from the exact position, official boundaries + the map's own region
      const pts = r.ex.length ? r.ex : [[40.27, -7.34, 'Castelo Branco']];
      for (const [la, lo, want] of pts.slice(0, 3)) {
        const res = await p.evaluate(async ([la, lo]) => { const a = await window.SL_P24_LOC.resolve(la, lo); const f = window.SL_NEARME_MAP.find(Math.round(la * 10) / 10, Math.round(lo * 10) / 10, { at: [la, lo] }); const old = window.SL_NEARME_MAP.find(Math.round(la * 10) / 10, Math.round(lo * 10) / 10); return { a1: a.a1, a2: a.a2, main: f.main.name, oldMain: old.main.name }; }, [la, lo]);
        ok(res.main === want && res.a1 && res.a1 !== 'Guarda', `B ${la},${lo} (in ${want}): Near me's place is now ${res.main} (official: ${res.a2 || '-'}, ${res.a1} district); from the rounded point it was ${res.oldMain}`);
      }
      // official boundaries agree with the expected districts for real cities
      const out0 = p.outside.length;
      const cities = await p.evaluate(async (pts) => { const o = {}; for (const k in pts) { const a = await window.SL_P24_LOC.resolve(pts[k][0], pts[k][1]); o[k] = [a.a1, a.a1t, a.a2, a.a2t, a.src]; } return o; }, PT);
      for (const k in PT) ok(cities[k][0] === PT[k][2], `B official boundaries: ${k} -> ${cities[k][2] || '-'} (${cities[k][3] || ''}), ${cities[k][0]} (${cities[k][1]}) [${String(cities[k][4]).slice(0, 9)}]`);
      ok(p.outside.length === out0, 'B the lookup reads only SnakeList\'s own files (no outside request for a position: ' + p.outside.slice(out0).join(', ') + ')');
      await ctx.close();
    }
    /* ---------------------------------------------------------------- C NEARME at real Portuguese coordinates */
    if (PART.includes('C')) {
      for (const k of ['lisbon', 'porto', 'coimbra', 'faro', 'covilha']) {
        const [la, lo, want] = PT[k];
        const { ctx, p } = await open(b, 390, 844, { geo: [la, lo] });
        await toMap(p);
        const s = await nearMe(p);
        const a = s.info && s.info.adm;
        ok(/your location/i.test(s.title) && /Your location/.test(s.ctx) && a && a.a1 === want, `C ${k}: "${s.title}" - ${s.ctx.slice(0, 120)}`);
        ok(!/Guarda/.test(s.ctx) && (k !== 'covilha' ? !/Guarda/.test(s.sub) : /nearby Guarda/.test(s.sub) || !/Guarda/.test(s.sub)), `C ${k}: Guarda is never given as where you are (sub: ${s.sub.slice(0, 90)})`);
        const store = await p.evaluate(() => JSON.stringify(sessionStorage) + JSON.stringify(localStorage));
        const ex = String(la), rec = await p.evaluate(() => JSON.parse(sessionStorage.getItem('sl-nearme-visit') || 'null'));
        ok(store.indexOf(ex) < 0 && store.indexOf(String(lo)) < 0 && rec && Math.abs(rec.lat * 10 - Math.round(rec.lat * 10)) < 1e-9, `C ${k}: only the rounded position (${rec && rec.lat}, ${rec && rec.lon}) and the place names are kept - the exact ${la}, ${lo} is in no storage`);
        if (k === 'covilha') { await shot(p, TAG + '-nearme-covilha-390'); }
        ok(p.errs.length === 0, `C ${k}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
    /* ---------------------------------------------------------------- D IP only (location blocked) */
    if (PART.includes('D')) {
      const { ctx, p } = await open(b, 390, 844);
      await toMap(p);
      await p.evaluate(() => document.getElementById('nm-toggle').click()); await p.waitForTimeout(1000);
      await p.click('.nm-ask-wrap:not([hidden]) .nm-ask-go'); await p.waitForTimeout(2500);
      const d = await p.evaluate(() => { const w = document.querySelector('.nm-ask-wrap'); return { open: !w.hidden, msg: (w.querySelector('.nm-ask-msg') || {}).textContent || '', ipc: (w.querySelector('.nm-ask-ipc-go') || {}).textContent || '', ipcVis: !w.querySelector('.nm-ask-ipc').hidden, panel: !document.getElementById('country-panel').hidden, info: window.SL_NEARME_INFO() }; });
      ok(d.open && /blocked/i.test(d.msg) && !d.panel && !d.info, `D blocked: says so, opens no list and invents no location ("${d.msg.slice(0, 60)}...")`);
      ok(d.ipcVis && /Portugal/.test(d.ipc) && !/Guarda|Lisbo|district/i.test(d.ipc), `D the approximate country from the internet connection is offered as a country only: "${d.ipc.trim()}"`);
      await p.click('.nm-ask-ipc-go'); await p.waitForTimeout(2500);
      const s = await panel(p);
      ok(s.title === 'Portugal' && /Selected Portugal/.test(s.ctx) && !/Your location/.test(s.ctx), `D -> the map's Portugal, labelled "${s.ctx.slice(0, 60)}" (no "Your location")`);
      await ctx.close();
    }
    /* ---------------------------------------------------------------- E SELECTED region vs your location */
    if (PART.includes('E')) {
      for (const dark of [false, true]) {
        const { ctx, p } = await open(b, 390, 844, { geo: PT.lisbon, dark });
        await toMap(p);
        await nearMe(p);
        await p.evaluate(() => document.getElementById('cp-close').click()); await p.waitForTimeout(500);
        const s = await selectRegion(p, 'pt', 40.75, -7.15);
        ok(s.title === 'Guarda' && /Selected Guarda, Portugal/.test(s.ctx) && /district/.test(s.ctx), `E${dark ? ' dark' : ''}: tapping Guarda -> "${s.ctx.slice(0, 50)}"`);
        // map-p26 (D26-PANEL-04): beside a picked region the location is a general status (inside / outside it) - no town, district or coordinates
        ok(/Your location outside this district/.test(s.ctx) && !/Lisboa|\d+\.\d/.test((s.ctx.match(/Your location[^]*?(?=Map view|$)/) || [''])[0]) && !/your location/i.test(s.title), `E${dark ? ' dark' : ''}: a user in Lisbon exploring Guarda: "${(s.ctx.match(/Your location[^]*?(?=Map view|$)/) || [''])[0].trim()}"`);
        await shot(p, TAG + '-selected-guarda-390' + (dark ? '-dark' : ''));
        ok(p.errs.length === 0, `E: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
      const { ctx, p } = await open(b, 390, 844, { geo: PT.guarda });
      await toMap(p);
      await nearMe(p);
      await p.evaluate(() => document.getElementById('cp-close').click()); await p.waitForTimeout(500);
      const s = await selectRegion(p, 'pt', 40.75, -7.15);
      ok(/Your location inside this district/.test(s.ctx), `E a user really in Guarda city: "${s.ctx.slice(0, 120)}"`);
      // without any shared location: only Selected (no location claimed)
      await ctx.close();
      const o2 = await open(b, 390, 844);
      await toMap(o2.p);
      const s2 = await selectRegion(o2.p, 'pt', 40.75, -7.15);
      ok(/Selected Guarda/.test(s2.ctx) && !/Your location/.test(s2.ctx), `E no location shared: "${s2.ctx.slice(0, 60)}" - nothing about where you are`);
      await o2.ctx.close();
    }
    /* ---------------------------------------------------------------- F MANUAL correction */
    if (PART.includes('F')) {
      const { ctx, p } = await open(b, 390, 844, { geo: PT.lisbon });
      await toMap(p);
      await p.evaluate(() => document.getElementById('nm-toggle').click()); await p.waitForTimeout(1000);
      await p.fill('.p24-rq', 'guarda'); await p.waitForTimeout(1500);
      const list = await p.$$eval('.p24-rres button', (bs) => bs.map((x) => x.getAttribute('data-p24u') + '|' + x.innerText.replace(/\s+/g, ' ')));
      ok(list.some((x) => /^PRT\/guarda\|Guarda District/.test(x)) && list.some((x) => /^PRT\/guarda\/guarda\|Guarda Municipality/.test(x)), `F region search: district and municipality from the official list (${list.slice(0, 3).join(' ; ')})`);
      await shot(p, TAG + '-manual-search-390');
      await p.click('.p24-rres button[data-p24u="PRT/guarda"]'); await p.waitForTimeout(3000);
      let s = await panel(p);
      ok(/chosen place/i.test(s.title) && /Chosen place Guarda, Portugal/.test(s.ctx) && /not your device location/.test(s.ctx) && !/Your location/.test(s.ctx), `F chosen Guarda: "${s.title}" - "${s.ctx.slice(0, 80)}"`);
      ok(s.info && s.info.src === 'region', 'F stored as a chosen place (src region), not as a device location');
      await shot(p, TAG + '-manual-chosen-guarda-390');
      const pref = await p.evaluate(() => JSON.parse(localStorage.getItem('sl-p24-place') || 'null'));
      ok(pref && pref.name === 'Guarda, Portugal' && pref.type === 'District', 'F remembered as a map preference: ' + JSON.stringify(pref));
      // back to the device location
      await p.click('#p24-ctx [data-p24="update"]'); await p.waitForTimeout(3500);
      s = await panel(p);
      ok(/your location/i.test(s.title) && /Your location/.test(s.ctx) && /Lisboa/.test(s.ctx), `F "Use my current location" -> "${s.ctx.slice(0, 70)}"`);
      // a municipality
      await p.evaluate(() => window.SL_NEARME_CHANGE()); await p.waitForTimeout(800);
      const sv = await p.evaluate(() => { const x = document.querySelector('.p24-saved'); return !x.hidden && x.innerText; });
      ok(sv && /Guarda, Portugal/.test(sv) && /not your device location/.test(sv), 'F next time the saved place is offered (never used by itself): ' + String(sv).replace(/\s+/g, ' ').slice(0, 80));
      await p.fill('.p24-rq', 'seia'); await p.waitForTimeout(1500);
      await p.click('.p24-rres button[data-p24u="PRT/guarda/seia"]'); await p.waitForTimeout(3000);
      s = await panel(p);
      ok(/Chosen place Seia, Portugal/.test(s.ctx), 'F a municipality (Seia): ' + s.ctx.slice(0, 60));
      // forget, and a country
      await p.evaluate(() => window.SL_NEARME_CHANGE()); await p.waitForTimeout(800);
      await p.click('.p24-saved [data-p24s="forget"]'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => !localStorage.getItem('sl-p24-place') && document.querySelector('.p24-saved').hidden), 'F "Forget it" removes the saved place');
      await p.fill('.p24-rq', 'spain'); await p.waitForTimeout(1500);
      await p.click('.p24-rres button[data-p24u="ESP"]'); await p.waitForTimeout(3000);
      s = await panel(p);
      ok(s.title === 'Spain' && /Selected Spain/.test(s.ctx), 'F a country opens as the Selected country: ' + s.ctx.slice(0, 50));
      // turn off
      ok(p.errs.length === 0, `F: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
      await ctx.close();
    }
    /* ---------------------------------------------------------------- G STALE device location */
    if (PART.includes('G')) {
      const old = { ans: 'yes', lat: 40.5, lon: -7.3, src: 'gps' }; // an older record (no time, as kept before this release), in Guarda
      let o = await open(b, 390, 844, { geo: PT.lisbon, visit: old });
      await toMap(o.p);
      let s = await nearMe(o.p);
      ok(/Your location/.test(s.ctx) && /Lisboa/.test(s.ctx) && !/Guarda/.test(s.ctx), `G an old saved location in Guarda, browser allows location: asked again quietly -> "${s.ctx.slice(0, 70)}"`);
      await o.ctx.close();
      o = await open(b, 390, 844, { visit: Object.assign({ t: Date.now() - 3 * 864e5 }, old) });
      await toMap(o.p);
      s = await nearMe(o.p);
      ok(/Last location you shared/.test(s.ctx) && /3 days ago/.test(s.ctx) && /out of date/.test(s.ctx), `G browser doesn't allow it now: "${s.ctx.slice(0, 110)}"`);
      await shot(o.p, TAG + '-stale-390');
      await o.ctx.close();
    }
    /* ---------------------------------------------------------------- H PHOTOS in the sheet */
    if (PART.includes('H')) {
      for (const [w, h] of [[390, 844], [360, 780], [412, 915]]) {
        const { ctx, p } = await open(b, w, h, { dark: w === 360 });
        await toMap(p);
        await selectRegion(p, 'pt', 40.75, -7.15);
        await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY('br')); await p.waitForTimeout(3000); // (many cards, photos and no-photo cards mixed)
        for (const st of ['half', 'expanded']) {
          if (st === 'expanded') {
            await p.evaluate(() => { const g = document.querySelector('#country-panel .slm-grab'); g.click(); });
            await p.waitForFunction(() => { const c = document.getElementById('country-panel'); return c.classList.contains('slm-sheet') && c.getAttribute('data-sheet') === 'expanded'; }, null, { timeout: 8000 }).catch(() => {});
            await p.waitForTimeout(1200);
          }
          const S = await strip(p);
          // (D25-MAPSCROLL, Eduardo 25 Dec 2026: "when clicking a country in map it doesn't let you see more species by scrolling":
          //  pulled up, the sheet's species are now a grid that scrolls up and down - 2 cards a row on phones - not a sideways row;
          //  only the cards inside the list's box count there, as the next rows are built a little ahead of the scroll)
          const c = S.c.filter((x) => x.top > 0 && (st === 'half' || x.cardB <= S.lb + 1));
          const phs = [...new Set(c.map((x) => Math.round(x.ph)))], tops = [...new Set(c.map((x) => x.top))], hs = [...new Set(c.map((x) => x.h))], bts = [...new Set(c.map((x) => x.btnTop))];
          if (st === 'half') ok(S.on && c.length >= 3 && phs.length === 1 && tops.length === 1 && hs.length === 1, `H ${w} ${st}: ${c.length} cards in a row, one photo height (${phs}), one top (${tops}), one card height (${hs})`);
          else ok(S.on && /^row/.test(S.flow) && c.length >= 2 && phs.length === 1 && hs.length === 1 && tops.length <= Math.ceil(c.length / 2), `H ${w} ${st}: a vertical grid (${S.flow}), ${c.length} whole cards 2 a row, one photo height (${phs}), ${tops.length} row tops (${tops}), one card height (${hs})`);
          ok(c.every((x) => x.clip <= 1) && bts.length === 1, `H ${w} ${st}: every card's buttons inside the card, at the same height (${bts})`);
          ok(c.every((x) => /cover/.test(x.bs)), `H ${w} ${st}: photos cropped to fill the box, never stretched (${c[0] && c[0].bs})`);
          ok(c.every((x) => x.cardB <= S.lb + 1 && x.btnB <= S.navTop), `H ${w} ${st}: cards end inside the sheet and above the bottom bar (list ${Math.round(S.lb)}, bar ${Math.round(S.navTop)})`);
          ok(c.some((x) => x.photo) && c.some((x) => !x.photo), `H ${w} ${st}: photo and no-photo cards line up together`);
          if (w !== 412) await shot(p, `${TAG}-sheet-photos-${w}-${st}${w === 360 ? '-dark' : ''}`);
        }
        // the last card: scroll the (pulled-up) list to its end - down since D25-MAPSCROLL (it was sideways)
        await p.evaluate(() => { const L = document.getElementById('cp-list'); L.scrollLeft = L.scrollWidth; L.scrollTop = L.scrollHeight; }); await p.waitForTimeout(1500);
        const last = await p.evaluate(() => { const L = document.getElementById('cp-list'), r = L.getBoundingClientRect(), k = [...L.querySelectorAll(':scope > .cp-sp')], e = k[k.length - 1], er = e.getBoundingClientRect(), n = document.getElementById('sl-bnav').getBoundingClientRect(), bt = e.querySelector('.card-bottom'); return { n: k.length, inView: er.left >= r.left - 1 && er.right <= r.right + 1 && er.top >= r.top - 1 && er.bottom <= r.bottom + 1, bottom: (bt || e).getBoundingClientRect().bottom, nav: n.top }; });
        ok(last.inView && last.bottom <= last.nav, `H ${w}: the last of ${last.n} cards scrolls fully into view, its buttons above the bar (${Math.round(last.bottom)} <= ${Math.round(last.nav)})`);
        ok(p.errs.length === 0, `H ${w}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
    /* ---------------------------------------------------------------- I SHEET colours, buttons, bottom */
    if (PART.includes('I')) {
      for (const dark of [false, true]) {
        const { ctx, p } = await open(b, 390, 844, { dark });
        await toMap(p);
        await selectRegion(p, 'pt', 40.75, -7.15);
        const g = await sheetGeo(p);
        const L = lum(g.bg), N = neon(g.bg);
        ok(dark ? (L > 0.07 && L < 0.2) : L > 0.8, `I ${dark ? 'night' : 'day'}: sheet ${g.bg} (luminance ${L.toFixed(3)}; was rgb(19, 36, 26) = 0.015 at night)`);
        ok(!N.neon, `I ${dark ? 'night' : 'day'}: a natural green, not neon (saturation ${N.s.toFixed(2)}, brightness ${N.v.toFixed(2)}; the site's own night background #1F5A3A is 0.66 / 0.35)`);
        const btn = await p.evaluate(() => [...document.querySelectorAll('#country-panel .cp-head .cp-close')].filter((x) => x.offsetParent).map((x) => Math.round(x.getBoundingClientRect().height)));
        ok(btn.length >= 3 && btn.every((x) => x >= 40), `I ${dark ? 'night' : 'day'}: header buttons (grid/list, Clear, Close) ${btn.join('/')} px tall`);
        ok(g.bottom === g.navTop, `I ${dark ? 'night' : 'day'}: the sheet sits on the bottom bar (sheet bottom ${g.bottom}, bar top ${g.navTop})`);
        // the bar slides away (top tabs back in view, the map still showing): the sheet goes down to the screen's bottom
        if (!dark) {
          await p.evaluate(() => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 10); }); await p.waitForTimeout(900);
          const g2 = await sheetGeo(p), nv = await navState(p);
          ok(nv.tabsvis && !nv.vis && (/slm-away/.test(g2.cls) || g2.bottom === g2.H), `I tabs in view -> bar hidden, sheet at the screen's bottom or stepped aside (bottom ${g2.bottom}/${g2.H}, ${/slm-away/.test(g2.cls) ? 'away' : 'shown'})`);
          await toMap(p); await p.waitForTimeout(900);
          const g3 = await sheetGeo(p);
          ok(g3.bottom === g3.navTop && g3.navTop < g3.H, `I map back in view -> the bar returns and the sheet sits on it again (${g3.bottom} = ${g3.navTop})`);
        }
        await ctx.close();
      }
    }
    /* ---------------------------------------------------------------- J place labels */
    if (PART.includes('J')) {
      const { ctx, p } = await open(b, 1366, 900);
      await toMap(p);
      const l = await p.evaluate(() => [window.SL_placeLabel(41.30, -7.74), window.SL_placeLabel(39.24, -8.68), window.SL_placeLabel(38.72, -9.14), window.SL_placeLabel(41.15, -8.61)]);
      ok(!/Felgueiras/.test(l[0]) && /Vila Real/.test(l[0]), 'J Vila Real: "' + l[0] + '" (was "Felgueiras, Vila Real, Portugal")');
      ok(!/Monsanto/.test(l[1]) && /Santar/.test(l[1]), 'J Santarem: "' + l[1] + '" (was "Monsanto, Santarem, Portugal")');
      ok(/Lisbon/.test(l[2]) && /Porto/.test(l[3]), 'J Lisbon / Porto still named: ' + l[2] + ' ; ' + l[3]);
      await ctx.close();
    }
    /* ---------------------------------------------------------------- K tablet / desktop */
    if (PART.includes('K')) {
      for (const [w, h] of [[768, 1024], [1366, 900]]) {
        const { ctx, p } = await open(b, w, h, { geo: PT.lisbon });
        await toMap(p);
        await nearMe(p);
        let s = await panel(p);
        ok(/Your location/.test(s.ctx) && /Lisboa/.test(s.ctx), `K ${w}: Near me -> ${s.ctx.slice(0, 60)}`);
        await p.evaluate(() => document.getElementById('cp-close').click()); await p.waitForTimeout(500);
        s = await selectRegion(p, 'pt', 40.75, -7.15);
        const isSheet = await p.evaluate(() => document.getElementById('country-panel').classList.contains('slm-sheet'));
        ok(!isSheet && /Selected Guarda, Portugal/.test(s.ctx) && /Map view/.test(s.ctx) && /outside this district/.test(s.ctx), `K ${w}: side panel (not a sheet): ${s.ctx.slice(0, 140)}`);
        await shot(p, `${TAG}-selected-guarda-${w}`);
        ok(p.errs.length === 0, `K ${w}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
    /* ---------------------------------------------------------------- S screenshots only (before / after) */
    if (PART.includes('S')) {
      for (const [w, h, dark] of [[390, 844, true], [390, 844, false], [360, 780, true], [768, 1024, false], [1366, 900, false]]) {
        const { ctx, p } = await open(b, w, h, { dark, geo: PT.lisbon });
        await toMap(p);
        await selectRegion(p, 'pt', 40.75, -7.15);
        await shot(p, `${TAG}-region-guarda-${w}${dark ? '-dark' : ''}`);
        if (w < 768) { await p.evaluate(() => { const g = document.querySelector('#country-panel .slm-grab'); if (g) g.click(); }); await p.waitForTimeout(1000); await shot(p, `${TAG}-region-guarda-${w}${dark ? '-dark' : ''}-expanded`); }
        await p.evaluate(() => document.getElementById('cp-close').click()); await p.waitForTimeout(600);
        await toMap(p);
        await nearMe(p);
        await shot(p, `${TAG}-nearme-lisbon-${w}${dark ? '-dark' : ''}`);
        if (w === 390 && dark) { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800); await shot(p, `${TAG}-top-390-dark`); }
        await ctx.close();
      }
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
