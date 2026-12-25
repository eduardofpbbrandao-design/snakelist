// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/map-v679.js [screenshot-dir]          (NO3D=1 skips the 3D map part, which needs software WebGL)
// v6.79 map (Eduardo, 8 Dec 2026 - checklist "8 Dec - Map (MP-rows)"):
//  MP2  a sighting's card is wider and bigger on a laptop/computer (440 px, taller photo); a phone keeps its bottom sheet
//  MP3/MP10 Sightings is a tab of the map's choice (Plain | Species Heatmap | Habitats | Sightings) - no on/off switch
//  MP4  Near me, Bookmarks, map style, 3D and Full screen have a border like Filters (computer); the phone's tool row is unchanged
//  MP5  the map's Filters has the checklist's newer filters (New species, Has photo, Not seen, Conservation status, Native or
//       introduced, Adult length); "See the spot" first takes the map to the sighting's own exact place
//  MP6  a picked country has a "See more info" button to its own SnakeList page (species/country/<name>), which exists
//  MP7  modes that don't go together switch each other off: Sightings <-> Near me (with a note), Sightings <-> Heatmap/Habitats
//  MP8  Near me doesn't scroll the page down to the list under the map
//  MP9  Bookmarks > Checklist on the map says "Go to the Checklist to add one" and takes you there
//  MP11 in full screen on a phone the map's toolbar is at the top (it was pushed to the middle under the zoom buttons) - 3D too
//  MP1  3D map: sightings are standing pins (groups with a number), a tapped pin opens its card, See the spot flies the 3D map
//       down to the exact place; no dots painted flat into the land picture; at most 1.25 drawn pixels per screen pixel
// Outside sites are blocked; iNaturalist and the 3D map's picture/height tiles are answered here with made-up data.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const zlib = require('zlib');
const PORT = process.env.PORT || 8766, BASE = (process.env.BASE || 'http://127.0.0.1:' + PORT).replace(/\/$/, '') + '/';
const PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };

// ---- made-up iNaturalist: N observations spread over the box asked for (the documented v1 shape) ----
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const WHERE = {};
function obs(id, lon, lat) {
  const d = '2024-05-' + String(1 + id % 28).padStart(2, '0');
  return { id, uri: 'https://www.inaturalist.org/observations/' + id, quality_grade: 'research', observed_on: d, observed_on_details: { date: d }, time_observed_at: d + 'T10:15:00+01:00',
    observed_time_zone: 'Europe/Lisbon', user: { login: 'obs' + id, name: 'Observer ' + id }, place_guess: 'Place of ' + id, positional_accuracy: 20, obscured: false, geoprivacy: null,
    taxon: { id: 26093, name: 'Natrix maura', rank: 'species', preferred_common_name: 'Viperine Water Snake' }, geojson: { type: 'Point', coordinates: [lon, lat] },
    photos: [{ id: id * 10, url: 'https://static.inaturalist.org/photos/' + id + '-0/square.jpg', attribution: '(c) Observer ' + id + ' (CC BY-NC)', license_code: 'cc-by-nc' }] };
}
function png(r, g, b) {
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (buf) => { let c = 0xffffffff; for (const x of buf) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const W = 256, raw = Buffer.alloc((W * 3 + 1) * W);
  for (let y = 0; y < W; y++) { raw[y * (W * 3 + 1)] = 0; for (let x = 0; x < W; x++) { const o = y * (W * 3 + 1) + 1 + x * 3; const n = ((x * 7 + y * 13) % 23) - 11; raw[o] = r + n; raw[o + 1] = g + n; raw[o + 2] = b + n; } }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(W, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const SAT = png(92, 112, 70), DEM = png(128, 40, 0);
async function route(r) {
  const u = r.request().url();
  const J = (o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  if (/World_Imagery/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: SAT });
  if (/terrarium/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: DEM });
  if (/static\.inaturalist\.org\/photos\//.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG1 });
  const det = u.match(/api\.inaturalist\.org\/v1\/observations\/(\d+)/);
  if (det) { const id = +det[1], w = WHERE[id] || [0, 0]; return J({ total_results: 1, page: 1, per_page: 1, results: [obs(id, w[0], w[1])] }); }
  if (/api\.inaturalist\.org\/v1\/observations\?/.test(u)) {
    if (/per_page=0/.test(u) || /order_by=votes/.test(u)) return J({ total_results: 0, page: 1, per_page: 1, results: [] });
    const q = new URL(u).searchParams, s = +q.get('swlat'), w = +q.get('swlng'), n = +q.get('nelat'), e = +q.get('nelng'), page = +q.get('page') || 1;
    if (page > 1) return J({ total_results: 120, page, per_page: 200, results: [] });
    const base = 1000 + (Math.abs(Math.round(w * 10)) % 40) * 1000, res = [];
    for (let i = 0; i < 120; i++) { const id = base + i, lo = +(w + (e - w) * (0.08 + 0.84 * ((i * 0.6180339) % 1))).toFixed(4), la = +(s + (n - s) * (0.08 + 0.84 * ((i * 0.4142135) % 1))).toFixed(4); WHERE[id] = [lo, la]; res.push(obs(id, lo, la)); }
    return J({ total_results: 120, page: 1, per_page: 200, results: res });
  }
  return r.abort();
}
async function open(browser, vp, o = {}) {
  const phone = vp.width < 600;
  const ctx = await browser.newContext(Object.assign({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone }, o.geo ? { geolocation: { latitude: 38.72, longitude: -9.14 }, permissions: ['geolocation'] } : {}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route);
  await p.addInitScript((th) => { for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k, '1'); localStorage.setItem('sl-consent', 'essential'); if (th) localStorage.setItem('sl-theme', th); }, o.theme || null);
  await p.goto(BASE + PAGE + '?tab=map', { waitUntil: 'load' });
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 120000 });
  if (o.theme) await p.evaluate(th => document.documentElement.setAttribute('data-sl-theme', th), o.theme);
  await p.addStyleTag({ content: '[class*="mtoast"]{display:none!important}' }); // (achievement toasts would cover the toolbar in the pictures)
  await p.waitForTimeout(1200);
  return { ctx, p, errs };
}
const pressed = (p, id) => p.evaluate(i => { const b = document.getElementById(i); return !!b && (b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on')); }, id);
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 72 }); };

(async () => {
  const browser = await chromium.launch(process.env.NO3D ? {} : { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [label, vp, theme] of [['desktop', { width: 1280, height: 900 }, 'light'], ['phone', { width: 390, height: 844 }, 'dark']]) {
    const phone = vp.width < 600;
    console.log('--- ' + label + ' (' + theme + ')');
    let { ctx, p, errs } = await open(browser, vp, { theme, geo: true });
    // ---- MP3/MP10/MP4: the toolbar ----
    const T = await p.evaluate(() => {
      const seg = [...document.querySelectorAll('#mx-bar .mx-seg .mx-b')].map(b => b.id), sg = document.getElementById('sg-toggle');
      const bc = id => { const e = document.getElementById(id); return e ? getComputedStyle(e).borderTopColor : ''; };
      return { seg, sw: sg.classList.contains('mx-sw'), after: getComputedStyle(sg, '::after').content, borders: ['nm-toggle', 'globe-bm', 'layers-btn', 'td-toggle', 'globe-full', 'mf-toggle'].map(bc) };
    });
    ok(T.seg.join() === 'mx-plain,hm-toggle,hab-toggle,sg-toggle', label + ': Sightings is the fourth tab of the map\'s choice (' + T.seg + ')');
    ok(!T.sw && (T.after === 'none' || T.after === 'normal'), label + ': no on/off switch drawn on Sightings');
    const clear = c => /rgba\(0, 0, 0, 0\)|transparent/.test(c);
    if (!phone) ok(T.borders.every(c => !clear(c)), 'desktop: Near me, Bookmarks, map style, 3D, Full screen and Filters all have a border (' + T.borders.join(' | ') + ')');
    await p.evaluate(() => document.getElementById('mx-bar').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
    await shot(p, label + '-toolbar');

    // ---- MP7: modes that don't go together ----
    await p.click('#hm-toggle'); await p.waitForTimeout(1200);
    await p.click('#sg-toggle'); await p.waitForTimeout(1500);
    ok(await pressed(p, 'sg-toggle') && !(await pressed(p, 'hm-toggle')), label + ': Sightings tab: the Species Heatmap goes');
    await p.click('#hab-toggle'); await p.waitForTimeout(1200);
    ok(await pressed(p, 'hab-toggle') && !(await pressed(p, 'sg-toggle')), label + ': Habitats tab: Sightings go');
    await p.click('#mx-plain'); await p.waitForTimeout(800);
    await p.click('#sg-toggle'); await p.waitForTimeout(1500);
    // ---- MP8 + MP7: Near me from the top of the page - no scroll down to the list under the map; Sightings go, with a note ----
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400);
    await p.click('#nm-toggle'); await p.waitForTimeout(800);
    const note = await p.evaluate(() => { const n = document.getElementById('mx-swap-note'); return n && !n.hidden ? n.textContent : ''; });
    const go = await p.$('.nm-ask-wrap:not([hidden]) .nm-ask-go'); if (go) { await go.click(); }
    await p.waitForTimeout(3000);
    const N = await p.evaluate(() => { const st = document.getElementById('globe-stage').getBoundingClientRect(), cp = document.getElementById('country-panel'), cr = cp.getBoundingClientRect(), n = document.getElementById('mx-swap-note');
      return { nm: document.getElementById('nm-toggle').classList.contains('on'), sg: document.getElementById('sg-toggle').getAttribute('aria-pressed'), panel: !cp.hidden, mapBottom: Math.round(st.bottom), panelTop: Math.round(cr.top), ih: innerHeight, note: n && !n.hidden ? n.textContent : '' }; });
    ok(N.nm && N.panel && N.sg === 'false', label + ': Near me on (its list under the map) and Sightings off ' + JSON.stringify(N));
    ok(/Near me and Sightings don.t go together/.test(note), label + ': a note says why Sightings went (' + note + ')');
    ok(N.mapBottom <= N.ih + 2 && N.panelTop >= N.ih - 40, label + ': the page shows the whole map but did not scroll down to the list under it (map bottom ' + N.mapBottom + ', list top ' + N.panelTop + ', window ' + N.ih + ')');
    await shot(p, label + '-nearme');
    await p.click('#sg-toggle'); await p.waitForTimeout(1800);
    ok(await pressed(p, 'sg-toggle') && !(await pressed(p, 'nm-toggle')), label + ': Sightings again: Near me goes');

    // ---- MP2: the sighting card ----
    await p.evaluate(() => window.SL_FLY_BOX(-10, -6, 37, 42.2)); await p.waitForTimeout(2500);
    await p.evaluate(() => document.getElementById('mx-bar').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
    const d = await p.evaluate(() => window.SL_SG_DEBUG());
    const dot = d.dots.find(o => o.x > 60 && o.y > 80 && o.x < vp_w() - 80 && o.y < 380);
    function vp_w() { return 0; }
    const dot2 = dot || d.dots.find(o => o.x > 60 && o.y > 80 && o.x < vp.width - 100 && o.y < 380);
    ok(!!dot2, label + ': sighting dots on the flat map (' + d.dots.length + ')');
    if (dot2) {
      const c = await p.evaluate(() => { const r = document.getElementById('globe').getBoundingClientRect(); return [r.left, r.top]; });
      await p.mouse.click(c[0] + dot2.x, c[1] + dot2.y); await p.waitForTimeout(1300);
      const C = await p.evaluate(() => { const s = document.getElementById('sg-pop'), r = s.getBoundingClientRect(), im = s.querySelector('.sg-ph img'); return { open: !s.hidden, w: Math.round(r.width), wide: s.classList.contains('sgc-wide'), sheet: s.classList.contains('sgc-sheet'), img: im ? Math.round(im.getBoundingClientRect().height) : 0 }; });
      if (!phone) ok(C.open && C.wide && C.w >= 420 && C.img >= 250, 'desktop: the sighting card is wide and big (' + JSON.stringify(C) + ')');
      else ok(C.open && C.sheet && !C.wide && C.w >= vp.width - 20, 'phone: the sighting card is the phone sheet as before (' + JSON.stringify(C) + ')');
      await shot(p, label + '-sighting-card');
      // ---- MP5: See the spot takes the map to the sighting's exact place first ----
      const cur = await p.evaluate(() => window.SL_SG_3D.cur());
      const sp = await p.$('#sg-pop .sgv-spot');
      if (sp) {
        await p.evaluate(() => { window.__spotAsked = null; const S3 = window.SL_3D; if (S3) { S3.__spot = S3.spot; S3.spot = function (id, from, name, s) { window.__spotAsked = { lat: s.lat, lon: s.lon }; return true; }; } });
        await sp.click(); await p.waitForTimeout(1200);
        const V = await p.evaluate(() => { const v = window.SL_MAP_VIEW(); return { lon: (v.w + v.e) / 2, lat: (v.s + v.n) / 2, span: v.e - v.w, asked: window.__spotAsked }; });
        ok(cur && Math.abs(V.lon - cur.lon) < 0.05 && Math.abs(V.lat - cur.lat) < 0.05 && V.span < 1, label + ': See the spot: the map is centred, zoomed right in, on the sighting\'s own place ' + JSON.stringify({ V, cur }));
        ok(V.asked && Math.abs(V.asked.lat - cur.lat) < 1e-6 && Math.abs(V.asked.lon - cur.lon) < 1e-6, label + ': ...and the sighting\'s 3D place still opens, at the same point');
        await p.evaluate(() => { if (window.SL_3D && window.SL_3D.__spot) window.SL_3D.spot = window.SL_3D.__spot; });
      } else ok(false, label + ': See the spot button on the card');
      await p.evaluate(() => { const x = document.querySelector('#sg-pop .sg-x'); if (x) x.click(); });
    }
    await p.click('#mx-plain'); await p.waitForTimeout(600);

    // ---- MP5: the map's Filters has the newer filters ----
    await p.click('#mf-toggle'); await p.waitForTimeout(600);
    const F = await p.evaluate(() => { const P = document.getElementById('mf-panel');
      return { secs: [...P.querySelectorAll('details.mf-sec')].map(d => d.dataset.s), opts: [...P.querySelectorAll('.mf-opt[data-k="x"]')].map(b => b.dataset.v) }; });
    ok(['iucn', 'org', 'len'].every(s => F.secs.includes(s)) && ['newSp', 'hasPhoto', 'mNotSeen'].every(k => F.opts.includes(k)),
      label + ': Filters has New species, Has photo, Not seen, Conservation status, Native or introduced and Adult length (' + F.secs.join(',') + ')');
    await p.evaluate(() => { document.querySelector('#mf-panel details[data-s="other"]').open = true; });
    await p.click('#mf-panel .mf-opt[data-v="newSp"]'); await p.waitForTimeout(600);
    const nsp = await p.evaluate(() => ({ on: document.querySelector('#mf-panel .mf-opt[data-v="newSp"]').getAttribute('aria-checked'), res: document.querySelector('#mf-panel .mf-res').textContent, chip: document.getElementById('mf-chips').textContent }));
    ok(nsp.on === 'true' && /match/.test(nsp.res) && /New species/.test(nsp.chip), label + ': New species on: the map says how many match, with its chip (' + nsp.res + ')');
    await p.click('#mf-panel .mf-opt[data-v="newSp"]'); await p.waitForTimeout(400);
    await p.evaluate(() => { document.querySelector('#mf-panel details[data-s="len"]').open = true; });
    await p.fill('#mf-panel .mf-lmin', '300'); await p.waitForTimeout(900);
    const len = await p.evaluate(() => ({ res: document.querySelector('#mf-panel .mf-res').textContent, chip: document.getElementById('mf-chips').textContent, n: window.SL_MAPF.on() }));
    const lenN = +(len.res.match(/[\d,]+/) || ['0'])[0].replace(/,/g, '');
    ok(len.n && lenN > 0 && lenN < 300 && /Adult length 300/.test(len.chip), label + ': Adult length 300 cm and longer: a short list of big snakes (' + len.res + ')');
    await shot(p, label + '-filters');
    await p.click('#mf-panel .mf-clear'); await p.waitForTimeout(400);
    await p.evaluate(() => { const x = document.querySelector('#mf-panel .mf-x'); if (x && !document.getElementById('mf-panel').hidden) x.click(); });

    // ---- MP9: Bookmarks > Checklist on the map ----
    await p.click('#globe-bm'); await p.waitForTimeout(500);
    await p.click('#bm-tab-ck'); await p.waitForTimeout(300);
    const B1 = await p.evaluate(() => document.getElementById('bm-add').textContent.trim());
    ok(/Go to the Checklist to add one/.test(B1), label + ': on the map the Checklist tab\'s button says "Go to the Checklist to add one"');
    await shot(p, label + '-bookmarks-checklist');
    await p.click('#bm-add'); await p.waitForTimeout(900);
    const B2 = await p.evaluate(() => ({ guide: document.getElementById('tab-guide').classList.contains('active'), toast: (document.getElementById('bm-toast') || {}).hidden === false ? document.getElementById('bm-toast').textContent : '' }));
    ok(B2.guide && /Bookmark this checklist/.test(B2.toast), label + ': pressing it opens the Species Checklist and says what to do (' + B2.toast + ')');
    await ctx.close();

    // ---- MP6: See more info ----
    ({ ctx, p, errs: errs } = await open(browser, vp, { theme }));
    await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY('pt')); await p.waitForTimeout(1200);
    const I = await p.evaluate(() => { const a = document.getElementById('cp-page'); return { shown: !!a && !a.hidden && a.offsetHeight > 0, text: a ? a.innerText.replace(/\s+/g, ' ') : '', href: a ? a.getAttribute('href') : '', h: a ? a.offsetHeight : 0 }; });
    ok(I.shown && /See more info/.test(I.text) && /Portugal/.test(I.text) && /species\/country\/portugal/.test(I.href) && I.h >= 30, label + ': a picked country has a "See more info" button (' + JSON.stringify(I) + ')');
    const page = await ctx.request.get(BASE + I.href);
    ok(page.ok() && /Portugal/.test(await page.text()), label + ': ...to Portugal\'s own SnakeList page (' + I.href + ', ' + page.status() + ')');
    await p.evaluate(() => document.getElementById('country-panel').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
    await shot(p, label + '-see-more-info');
    // ---- MP11: full screen toolbar at the top ----
    await p.evaluate(() => document.getElementById('globe-full').click()); await p.waitForTimeout(1500);
    const FS = await p.evaluate(() => { const b = document.getElementById('mx-bar').getBoundingClientRect(), z = document.querySelector('#globe-stage .globe-zoom').getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), zTop: Math.round(z.top), zBottom: Math.round(z.bottom) }; });
    ok(FS.top < 130 && (FS.bottom <= FS.zTop + 1 || FS.top >= FS.zBottom - 1 || !phone), label + ': full screen: the map\'s toolbar is at the top, clear of the zoom buttons ' + JSON.stringify(FS));
    await shot(p, label + '-fullscreen');
    await p.evaluate(() => document.getElementById('globe-full').click()); await p.waitForTimeout(600);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label + ': no sideways scroll');
    ok(errs.length === 0, label + ': no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await ctx.close();
  }

  // ---- MP1: the 3D map (software WebGL) ----
  if (!process.env.NO3D) {
    const { ctx, p, errs } = await open(browser, { width: 1280, height: 900 }, {});
    await p.evaluate(() => window.SL_FLY_BOX(-10, 4, 36, 44)); await p.waitForTimeout(600);
    await p.click('#sg-toggle'); await p.waitForTimeout(3000);
    await p.evaluate(() => document.getElementById('mx-bar').scrollIntoView({ block: 'start' }));
    await p.evaluate(() => document.getElementById('td-toggle').click());
    await p.waitForFunction(() => window.SL_MAP3D && window.SL_MAP3D.map() && window.SL_MAP3D.map().loaded(), null, { timeout: 120000 });
    await p.waitForTimeout(7000);
    const Q = await p.evaluate(() => { const m = window.SL_MAP3D.map(), f = m.queryRenderedFeatures({ layers: ['sgp-pin', 'sgp-cl'] }), r = m.getCanvas().getBoundingClientRect();
      const single = f.filter(x => x.properties.cluster_id == null).map(x => { const q = m.project(x.geometry.coordinates); return { id: x.properties.id, x: r.left + q.x, y: r.top + q.y - 14, ok: q.x > 60 && q.x < r.width - 480 && q.y > 90 && q.y < r.height - 60 }; });
      return { pins: window.SL_MAP3D.pins(), single: single.length, groups: f.length - single.length, pick: single.filter(o => o.ok)[0] || null, pr: m.getPixelRatio(), hill: !!m.getLayer('shade') }; });
    ok(Q.pins.on && Q.single + Q.groups > 5, '3D: sightings are pins / numbered groups on the 3D map (' + Q.single + ' pins, ' + Q.groups + ' groups)');
    ok(Q.pr <= 1.25 && !Q.hill, '3D: at most 1.25 drawn pixels per screen pixel, no extra hillshade pass (' + Q.pr + ')');
    // the land picture under the pins no longer gets the flat dots: drawn now with the pins on, no sighting dot pixel (#58b351-ish ring)
    const flatDots = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const g = c.getContext('2d'); window.SL_OV3D_PINS = true; let n = -1;
      try { window.SL_OVERLAY_DRAW(g, [-(-10 + 180) / 360 * 600 * 360 / 14, -(90 - 44) / 180 * 400 * 180 / 8, 600 * 360 / 14, 400 * 180 / 8], 600, 400); const d = g.getImageData(0, 0, 600, 400).data; n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; } finally { window.SL_OV3D_PINS = false; } return n; });
    ok(flatDots === 0, '3D: the see-through land picture carries no flat sighting dots (' + flatDots + ' painted pixels)');
    await shot(p, '3d-pins');
    if (Q.pick) {
      await p.mouse.click(Q.pick.x, Q.pick.y); await p.waitForTimeout(1500);
      const O = await p.evaluate(() => ({ id: window.SL_SG_3D.openId(), card: !document.getElementById('sg-pop').hidden }));
      ok(O.card && String(O.id) === String(Q.pick.id), '3D: tapping a pin opens that sighting (' + Q.pick.id + ')');
      await shot(p, '3d-pin-open');
      await p.click('#sg-pop .sgv-spot'); await p.waitForTimeout(3600);
      const S = await p.evaluate(() => { const m = window.SL_MAP3D.map(), c = window.SL_SG_3D.cur(), ll = m.getCenter(); return { z: m.getZoom(), pitch: m.getPitch(), d: Math.hypot(ll.lng - c.lon, ll.lat - c.lat), sl3d: document.body.classList.contains('sl3d-on') }; });
      ok(S.z > 15 && S.pitch > 40 && S.d < 0.01, '3D: See the spot flies the 3D map down to the sighting\'s exact place ' + JSON.stringify(S));
      await shot(p, '3d-see-the-spot');
    } else ok(false, '3D: a single pin in view to tap');
    ok(errs.length === 0, '3D: no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
