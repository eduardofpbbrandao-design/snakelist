// no-3dmap-p27 (27 Dec 2026, P0 brief docs/requests/2026-12-27/02-p0-memory-remove-3d-map.md, section 5): Eduardo "I NO LONGER WANT
// THE 3D MAP FEATURE IN SNAKELIST. Completely remove it from: Main map. Mobile map. Desktop map. Tablet map. Map toolbars. Fullscreen
// map. Sightings map. Explore Map. Map settings. Related menus. Tutorials. Help pages ... Do not leave broken buttons or empty spaces."
// and "DO NOT REMOVE THE INDIVIDUAL 3D SNAKE MODELS" (P0-3DMAP-01..05).
//  B BUTTON   360x780, 390x844, 844x390, 768x1024, 1366x900 (light; 390 and 1366 also dark): the map, the map in full screen, the map
//             with a country's panel open, the Heatmap map style and the Sightings tab's map - no "3D" / "3D map" button or menu item
//             anywhere (#td-toggle, .td-toggle, a button reading "3D", an aria-label about a 3D map), no 3D map element (#map3d, .map3d,
//             .m3d-*); no empty group in the toolbar; on a phone every row of map tools is filled edge to edge (no gap where it was)
//  R ROUTES   old links / hashes / saved settings (?map=3d, ?view=3d, ?3d=1, #3d, #map3d, ?tab=map#3d, localStorage map-3D keys,
//             tutorial progress saved at the old "3D map" step) open the ordinary 2D map: no 3D map, no MapLibre, no error; the
//             tutorials have no 3D map step and the saved step carries on at "Snakes near me"
//  N NETWORK  opening the map and using it (Layers, Heatmap, Habitats, full screen, a country) fetches nothing of the 3D map:
//             no vendor/maplibre, no data/habitat-photos.json, no satellite-height tiles (elevation-tiles / terrarium)
//  S SNAKES   the individual 3D snakes still work: "Explore in 3D" in a species box on the map opens the model over the map, its
//             canvas draws a real picture (not blank), "Back to map" closes it; the photo viewer's 3D panel (SL_3D.panel) opens and
//             closes; the species page's own 3D button opens the model and it draws
//  E ERRORS   0 page errors throughout
// Run: python3 build-site.py, serve the repo on PORT, then PORT=<port> node tests/no-3dmap-p27.js [shot-dir]   (PART=B,R,N,S)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || ('http://127.0.0.1:' + (process.env.PORT || 9471) + '/');
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'B,R,N,S').split(',');
const SHOTS = process.argv[2] || '';
const LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const BAD_URL = /maplibre|habitat-photos\.json|elevation-tiles|terrarium|World_Imagery\/MapServer\/tile\/1[2-9]/i;
let allErrs = [];

async function open(b, w, h, o) {
  o = o || {};
  const mob = w < 900;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, locale: 'en-GB', colorScheme: o.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.urls = [];
  p.on('pageerror', (e) => { p.errs.push(e.message); allErrs.push(w + 'x' + h + ': ' + e.message); });
  p.on('request', (r) => p.urls.push(r.url()));
  if (LOCAL) await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(([k, dark, extra]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
    Object.keys(extra || {}).forEach((x) => localStorage.setItem(x, extra[x]));
  }, [SKIP, !!o.dark, o.storage || null]);
  await p.goto(BASE + PAGE + (o.q || ''), { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(800);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  return { ctx, p };
}
async function toMap(p) {
  await p.evaluate(() => document.getElementById('tab-map').click());
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && document.getElementById('mx-bar'), null, { timeout: 90000 });
  await p.evaluate(() => window.scrollTo(0, document.getElementById('mx-bar').getBoundingClientRect().top + scrollY - 12));
  await p.waitForTimeout(900);
}
// everything that would be the 3D map, or a way to switch it on
const scan = (p) => p.evaluate(() => {
  const vis = (e) => { if (!e.isConnected) return false; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden') return false; } return true; };
  const label = (e) => ((e.textContent || '') + ' ' + (e.getAttribute('aria-label') || '')).replace(/\s+/g, ' ').trim();
  const els = [...document.querySelectorAll('#td-toggle, .td-toggle, #map3d, .map3d, [class*="m3d-"], [id^="m3d"], .maplibregl-map, .maplibregl-canvas')];
  // (the snakes' own 3D buttons - "3D" on a card, "Explore in 3D" in a species box, aria-label "See <snake> in 3D" - are kept on purpose)
  const snake3d = (e) => e.matches('.td-card-btn, .sp-info-3d, [data-td], .pl-real, .sp-realbtn') || /^(See|Explore) .+ in 3D$/i.test(e.getAttribute('aria-label') || '');
  const btn3 = [...document.querySelectorAll('button, [role="button"], [role="menuitem"], a')].filter(vis).filter((e) => {
    const t = (e.textContent || '').replace(/\s+/g, ' ').trim(), a = e.getAttribute('aria-label') || '';
    return (/^3D( map)?$/i.test(t) && !snake3d(e)) || /3D map|map in 3D|flat map/i.test(t + ' ' + a);
  }).map(label);
  // pseudo-element words: a button whose ::before / ::after says 3D
  const pseudo = [...document.querySelectorAll('#mx-bar button, #globe-stage button')].filter(vis).filter((e) => ['::before', '::after'].some((ps) => /3D/i.test(getComputedStyle(e, ps).content || ''))).map(label);
  const bar = document.getElementById('mx-bar');
  const emptyGroups = bar ? [...bar.querySelectorAll('.mx-g')].filter((g) => !g.hidden && vis(g) && ![...g.querySelectorAll('button')].some(vis)).length : 0;
  // phone layout: each row of the tool buttons is filled edge to edge
  let rowGap = 0;
  if (bar && vis(bar) && bar.getBoundingClientRect().width <= 700) {
    const inner = bar.querySelector('.mx-in'), ir = inner.getBoundingClientRect(), pl = parseFloat(getComputedStyle(inner).paddingLeft), pr = parseFloat(getComputedStyle(inner).paddingRight);
    const tools = [...bar.querySelectorAll('.mx-b:not(.mx-segb), .layers-wrap')].filter(vis).filter((e) => !e.closest('.layers-wrap') || e.classList.contains('layers-wrap'));
    const rows = {}; tools.forEach((e) => { const r = e.getBoundingClientRect(), k = Math.round(r.top / 4); (rows[k] = rows[k] || []).push(r); });
    Object.values(rows).forEach((rs) => { const right = Math.max(...rs.map((r) => r.right)), left = Math.min(...rs.map((r) => r.left)); rowGap = Math.max(rowGap, Math.round((ir.right - pr) - right), Math.round(left - (ir.left + pl))); });
  }
  return { els: els.map((e) => e.id || e.className.toString().slice(0, 30)), btn3, pseudo, emptyGroups, rowGap, map3d: !!window.SL_MAP3D, lib: !!window.maplibregl, setOn: !!(window.SL_3D && window.SL_3D.setOn), on3: typeof window.SL_3D_ON === 'function',
    ml: !!document.querySelector('script[src*="maplibre"], link[href*="maplibre"]'), toolbar: bar ? [...bar.querySelectorAll('button')].filter(vis).map((e) => e.id || label(e).slice(0, 14)) : [] };
});
const clean = (s) => !s.els.length && !s.btn3.length && !s.pseudo.length && !s.map3d && !s.lib && !s.setOn && !s.on3 && !s.ml;
const brief = (s) => JSON.stringify({ els: s.els, btn3: s.btn3, pseudo: s.pseudo, map3d: s.map3d, lib: s.lib, emptyGroups: s.emptyGroups, rowGap: s.rowGap });
async function shot(p, name) {
  if (!SHOTS) return;
  await p.evaluate(() => { const st = document.getElementById('globe-stage'), bar = document.getElementById('mx-bar'); if (bar && st && !st.classList.contains('full')) window.scrollTo(0, bar.getBoundingClientRect().top + scrollY - 12); });
  await p.waitForTimeout(600);
  await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 78 });
}
// a canvas that shows a real picture: many different colours, not one flat fill
async function nonBlank(p, sel) {
  const el = await p.$(sel); if (!el) return { ok: false, why: 'no ' + sel };
  const buf = await el.screenshot({ type: 'png' });
  return p.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'), w = c.width = Math.min(300, img.width), h = c.height = Math.min(300, Math.round(img.height * w / img.width)); const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, seen = new Set(); let sum = 0, sum2 = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) { const v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; sum += v; sum2 += v * v; n++; seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); }
    const sd = Math.sqrt(Math.max(0, sum2 / n - (sum / n) * (sum / n)));
    return { ok: seen.size > 40 && sd > 8, colours: seen.size, sd: Math.round(sd), w: img.width, h: img.height };
  }, buf.toString('base64'));
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: GL });
  try {
    /* ---------------------------------------------------------------- B BUTTON */
    if (PART.includes('B')) {
      for (const [w, h, dark] of [[360, 780], [390, 844], [390, 844, 1], [844, 390], [768, 1024], [1366, 900], [1366, 900, 1]]) {
        const T = `B ${w}x${h}${dark ? ' dark' : ''}`;
        const { ctx, p } = await open(b, w, h, { dark });
        await toMap(p);
        let s = await scan(p);
        ok(clean(s), `${T} map: no 3D map button, menu item or code (${s.toolbar.join(' ')})`);
        ok(s.emptyGroups === 0 && s.rowGap <= 2, `${T} map: no empty space in the toolbar (empty groups ${s.emptyGroups}, phone row gap ${s.rowGap}px)`);
        if (w === 390 || w === 1366) await shot(p, `after-map-${w}${dark ? '-dark' : ''}`);
        // Layers menu open: no 3D entry in it
        await p.evaluate(() => { const l = document.getElementById('layers-btn'); if (l) l.click(); }); await p.waitForTimeout(500);
        s = await scan(p); ok(clean(s), `${T} Layers menu: no 3D map entry ${s.btn3.length ? brief(s) : ''}`);
        await p.evaluate(() => { const l = document.getElementById('layers-btn'); if (l && l.getAttribute('aria-expanded') === 'true') l.click(); }); await p.waitForTimeout(300);
        // full screen
        await p.evaluate(() => document.getElementById('globe-full').click()); await p.waitForTimeout(1200);
        s = await scan(p);
        ok(clean(s) && s.emptyGroups === 0 && s.rowGap <= 2, `${T} full screen map: no 3D map button, no gap ${brief(s)}`);
        if (w === 390 || w === 1366) await shot(p, `after-map-${w}-full${dark ? '-dark' : ''}`);
        // a country's panel (full screen and not)
        await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY && window.SL_MAP_SELECT_COUNTRY('br')); await p.waitForTimeout(1500);
        s = await scan(p); ok(clean(s), `${T} full screen + Brazil's panel: no 3D map button ${s.btn3.length ? brief(s) : ''}`);
        await p.evaluate(() => document.getElementById('globe-full').click()); await p.waitForTimeout(1000);
        s = await scan(p); ok(clean(s) && s.emptyGroups === 0 && s.rowGap <= 2, `${T} Brazil's panel: no 3D map button, no gap ${brief(s)}`);
        await p.evaluate(() => window.SL_MAP_CLEAR && window.SL_MAP_CLEAR()); await p.waitForTimeout(500);
        // the Heatmap / Habitats / Sightings tabs of the map
        for (const id of ['hm-toggle', 'hab-toggle', 'sg-toggle']) {
          await p.evaluate((i) => { const x = document.getElementById(i); if (x) x.click(); }, id); await p.waitForTimeout(900);
          s = await scan(p); ok(clean(s) && s.emptyGroups === 0, `${T} ${id.replace('-toggle', '')}: no 3D map button ${s.btn3.length || s.emptyGroups ? brief(s) : ''}`);
        }
        await p.evaluate(() => { const x = document.getElementById('mx-plain'); if (x) x.click(); }); await p.waitForTimeout(500);
        // the Sightings tab's own map (it borrows the same map)
        await p.evaluate(() => { const t = document.getElementById('tab-sightings'); if (t) t.click(); }); await p.waitForTimeout(2500);
        s = await scan(p); ok(clean(s), `${T} Sightings tab: no 3D map button ${s.btn3.length ? brief(s) : ''}`);
        ok(p.errs.length === 0, `${T}: no page errors ${p.errs.slice(0, 2).join(' | ')}`);
        await ctx.close();
      }
    }
    /* ---------------------------------------------------------------- R ROUTES */
    if (PART.includes('R')) {
      const cases = [
        { q: '?map=3d', n: '?map=3d' }, { q: '?view=3d', n: '?view=3d' }, { q: '?3d=1', n: '?3d=1' }, { q: '#3d', n: '#3d' }, { q: '#map3d', n: '#map3d' }, { q: '?tab=map#3d', n: '?tab=map#3d' },
        { q: '', n: 'saved 3D-map settings', storage: { 'sl-map3d': '1', 'sl-map-3d': 'on', 'sl-3d-map': '1', 'snakelist.map3d': 'true', 'sl-td-on': '1' } },
        { q: '', n: 'tutorial saved at the old 3D map step', storage: { 'sl-tour-progress': JSON.stringify({ cur: { g: 'full', id: 'map-3d' }, done: {} }) } },
      ];
      for (const c of cases) {
        const { ctx, p } = await open(b, 1280, 860, { q: c.q, storage: c.storage });
        await toMap(p);
        const s = await scan(p);
        const flat = await p.evaluate(() => { const cv = document.getElementById('globe'); return !!cv && cv.width > 10 && getComputedStyle(cv).display !== 'none'; });
        ok(clean(s) && flat, `R ${c.n}: the 2D map opens, nothing of the 3D map ${clean(s) ? '' : brief(s)}`);
        ok(!p.urls.some((u) => BAD_URL.test(u)), `R ${c.n}: no 3D map file fetched`);
        ok(p.errs.length === 0, `R ${c.n}: no page errors ${p.errs.slice(0, 2).join(' | ')}`);
        if (c.storage && c.storage['sl-tour-progress']) {
          const t = await p.evaluate(() => { const T = window.SL_TOUR; if (!T) return null; const ids = Object.keys(T.steps); const map = T.list('map').map((x) => x.id), full = T.list('full').map((x) => x.id);
            return { has: ids.includes('map-3d'), map, full: full.includes('map-3d') }; });
          ok(t && !t.has && !t.full && !t.map.includes('map-3d') && t.map.includes('map-near'), `R tutorials: no 3D map step in any guide (${t && t.map.join(' ')})`);
          await p.evaluate(() => window.SL_TOUR.start('full', { at: 'map-3d' })); await p.waitForTimeout(1500);
          const cur = await p.evaluate(() => window.SL_TOUR.current());
          ok(cur && cur.step === 'map-near', `R tutorial resumed at the old 3D map step carries on at "Snakes near me" (${cur && cur.step})`);
          await p.evaluate(() => window.SL_TOUR.close()); await p.waitForTimeout(400);
          ok(p.errs.length === 0, `R tutorial: no page errors ${p.errs.slice(0, 2).join(' | ')}`);
        }
        await ctx.close();
      }
    }
    /* ---------------------------------------------------------------- N NETWORK */
    if (PART.includes('N')) {
      for (const [w, h] of [[390, 844], [1366, 900]]) {
        const T = `N ${w}x${h}`;
        const { ctx, p } = await open(b, w, h);
        await toMap(p);
        for (const id of ['hab-toggle', 'hm-toggle', 'mx-plain']) { await p.evaluate((i) => { const x = document.getElementById(i); if (x) x.click(); }, id); await p.waitForTimeout(900); }
        await p.evaluate(() => { const l = document.getElementById('layers-btn'); if (l) l.click(); }); await p.waitForTimeout(400);
        await p.evaluate(() => { const x = document.querySelector('#layers-pop button[data-style="satellite"]'); if (x) x.click(); }); await p.waitForTimeout(1200);
        await p.evaluate(() => { const l = document.getElementById('layers-btn'); if (l) l.click(); }); await p.waitForTimeout(300);
        await p.evaluate(() => { const x = document.querySelector('#layers-pop button[data-style="classic"]'); if (x) x.click(); }); await p.waitForTimeout(900);
        await p.evaluate(() => document.getElementById('globe-full').click()); await p.waitForTimeout(800);
        await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY && window.SL_MAP_SELECT_COUNTRY('au')); await p.waitForTimeout(1200);
        await p.evaluate(() => document.getElementById('globe-full').click()); await p.waitForTimeout(800);
        const bad = p.urls.filter((u) => BAD_URL.test(u));
        ok(bad.length === 0, `${T}: using the map fetches nothing of the 3D map (${p.urls.length} requests${bad.length ? '; ' + bad.slice(0, 3).join(' ') : ''})`);
        const s = await scan(p); ok(clean(s), `${T}: still no 3D map after using the map`);
        ok(p.errs.length === 0, `${T}: no page errors ${p.errs.slice(0, 2).join(' | ')}`);
        await ctx.close();
      }
      // the files themselves are gone from the site
      const { ctx, p } = await open(b, 1000, 800);
      const st = await p.evaluate(async () => Promise.all(['vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css'].map((u) => fetch(u, { cache: 'no-store' }).then((r) => r.status, () => 0))));
      ok(st.every((x) => x === 404 || x === 0), `N the MapLibre files are no longer on the site (${st.join(', ')})`);
      await ctx.close();
    }
    /* ---------------------------------------------------------------- S SNAKES */
    if (PART.includes('S')) {
      // 1. "Explore in 3D" in a species box on the map
      {
        const { ctx, p } = await open(b, 1280, 860);
        await p.evaluate(() => { window.SL_3D_TEST = true; });
        await toMap(p);
        await p.evaluate(() => window.SL_MAP_SPECIES_INFO && window.SL_MAP_SPECIES_INFO('crotalus-atrox'));
        const got = await p.waitForSelector('#globe-stage .sp-info-3d', { timeout: 60000 }).then(() => true, () => false);
        ok(got, 'S map species box: "Explore in 3D" is there (Crotalus atrox)');
        if (got) {
          await p.click('#globe-stage .sp-info-3d');
          const opened = await p.waitForFunction(() => { const o = document.querySelector('#globe-stage .sl3d-ov'); return o && o.querySelector('canvas'); }, null, { timeout: 240000 }).then(() => true, () => false);
          ok(opened, 'S map: the model opens over the map');
          await p.waitForTimeout(4000);
          const nb = await nonBlank(p, '#globe-stage .sl3d-ov canvas');
          ok(nb.ok, `S map: the 3D snake draws a real picture (${JSON.stringify(nb)})`);
          await shot(p, 'after-3d-snake-map');
          await p.click('#globe-stage .sl3d-back'); await p.waitForTimeout(800);
          ok(await p.evaluate(() => !document.querySelector('.sl3d-ov') && !document.body.classList.contains('sl3d-on')), 'S map: "Back to map" closes the model');
          const s = await scan(p); ok(clean(s), 'S map: and the map is the 2D map, no 3D map');
        }
        // 2. the panel over the app (the photo viewer's Explore in 3D)
        await p.evaluate(() => window.SL_3D.panel('morelia-viridis', null, 'Green Tree Python'));
        const op2 = await p.waitForFunction(() => { const o = document.querySelector('.sl3d-bd .sl3d-ov'); return o && o.querySelector('canvas'); }, null, { timeout: 240000 }).then(() => true, () => false);
        ok(op2, 'S panel: SL_3D.panel opens the Green Tree Python model over the app');
        if (op2) {
          await p.waitForTimeout(4000);
          const nb2 = await nonBlank(p, '.sl3d-bd .sl3d-ov canvas');
          ok(nb2.ok, `S panel: it draws a real picture (${JSON.stringify(nb2)})`);
          await p.click('.sl3d-bd .sl3d-x'); await p.waitForTimeout(800);
          ok(await p.evaluate(() => !document.querySelector('.sl3d-bd') && !document.documentElement.classList.contains('sl3d-lock')), 'S panel: the X closes it and the page is unlocked');
        }
        ok(p.errs.length === 0, `S map/panel: no page errors ${p.errs.slice(0, 2).join(' | ')}`);
        await ctx.close();
      }
      // 3. a species page's own 3D button
      {
        const ctx = await b.newContext({ viewport: { width: 1100, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
        if (LOCAL) await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
        await p.addInitScript((k) => { k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential'); window.SL_3D_TEST = true; }, SKIP);
        await p.goto(BASE + 'species/western-diamond-backed-rattlesnake-crotalus-atrox' + (LOCAL ? '.html' : ''), { waitUntil: 'domcontentloaded', timeout: 120000 });
        const has = await p.waitForSelector('.sp-realbtn', { timeout: 60000 }).then(() => true, () => false);
        ok(has, 'S species page: its "Explore in 3D" button is there');
        if (has) {
          await p.click('.sp-realbtn');
          const up = await p.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info(), null, { timeout: 240000 }).then(() => true, () => false);
          ok(up, 'S species page: the 3D model opens');
          await p.waitForTimeout(3000);
          const nb3 = await nonBlank(p, '.sp3d-canvas');
          ok(nb3.ok, `S species page: the 3D snake draws a real picture (${JSON.stringify(nb3)})`);
          const map3 = await p.evaluate(() => !!window.maplibregl || !!document.querySelector('#td-toggle, .map3d, script[src*="maplibre"]'));
          ok(!map3, 'S species page: no 3D map there either');
        }
        ok(errs.length === 0, `S species page: no page errors ${errs.slice(0, 2).join(' | ')}`);
        await ctx.close();
      }
    }
  } finally { await b.close(); }
  console.log(`\n${passes} passed, ${fails} failed${allErrs.length ? '\npage errors: ' + allErrs.slice(0, 5).join(' | ') : ''}`);
})();
