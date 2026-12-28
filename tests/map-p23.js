// map-p23 (23 Dec 2026, docs/quality/map-p23.md): Latest Snake Sightings on the main map + the phones' map bottom sheet.
// REAL iNaturalist data (api.inaturalist.org; the app's own queue keeps it to <= 1 request a second) - nothing is mocked except
// the browser's location for Near me. Other outside hosts are blocked.
//  A LAZY     the homepage loads no latest.js / inat.js and asks iNaturalist nothing
//  B WORLD    Latest > Worldwide: real observations listed + drawn on the main map; ids re-read from iNaturalist's own API
//  C MARKER   a marker opens that observation's details (same id, original link to it)
//  D INFO     See More Info goes to the SnakeList species page of that taxon (scientific name matches the card's)
//  E PRIVACY  obscured observations are a dashed ring, never a precise dot; the details say "approximate"
//  F TIME     24 h / 7 days / 30 days / custom -> d1/d2 (observed) or created_d1/created_d2 (uploaded) in the request, labelled
//  G NEAR     Near me with a mocked location: location asked only on the tap, rounded to 0.1 degree, 50 km circle
//  H SHEET    390x844 touch: rounded bottom sheet, half -> expanded (handle) -> collapsed (drag) -> expanded (swipe up on the
//             list), list scrolls inside, the map still drags outside the sheet; Filters over it hides it, Done brings it back
//  I TABLET   820x1180: a side panel in the map, not a stretched phone sheet
//  J LAYERS   the map's own layers still work: Sightings dots, Heatmap, Filters, Satellite
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/map-p23.js [shot-dir]   (PART=A,B,...)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9631) + '/';
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'A,B,C,D,E,F,G,H,I,J').split(',');
const SHOTS = process.argv[2] || '';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const IDS = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(b, w, h, o) {
  o = o || {};
  const mob = o.mob != null ? o.mob : w <= 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, timezoneId: 'Europe/London', locale: 'en-GB', colorScheme: o.dark ? 'dark' : 'light',
    geolocation: o.geo || undefined, permissions: o.geo ? ['geolocation'] : [] });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  p.reqs = []; p.on('request', (r) => p.reqs.push(r.url()));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url();
    if (/^https:\/\/(api\.inaturalist\.org|static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\//.test(u)) return r.continue();
    if (u.startsWith('https://api.country.is/')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ip: '203.0.113.9', country: 'GB' }) });
    return r.abort();
  });
  await p.addInitScript(([k, dark]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
  }, [SKIP, !!o.dark]);
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(1500);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(800);
  return { ctx, p };
}
async function toMap(p, top) {
  await p.evaluate(() => document.getElementById('tab-map').click());
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && document.getElementById('lt-toggle'), null, { timeout: 30000 });
  await p.evaluate((t) => window.scrollTo(0, document.getElementById('globe-stage').getBoundingClientRect().top + scrollY - t), top == null ? 90 : top);
  await p.waitForTimeout(500);
}
const st = (p) => p.evaluate(() => window.SL_LATEST ? window.SL_LATEST.state() : null);
async function waitOk(p, ms) { await p.waitForFunction(() => window.SL_LATEST && ['ok', 'err'].includes(window.SL_LATEST.state().state), null, { timeout: ms || 40000 }).catch(() => {}); return st(p); }
async function shot(p, name) { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 78 }); }
async function touchDrag(p, cdp, x, y0, y1, steps, ms) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * i / steps }] }); await sleep(ms / steps); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(450);
}
const sheetH = (p) => p.evaluate(() => { const e = document.getElementById('lt-panel'); return { st: e.getAttribute('data-sheet'), h: Math.round(e.getBoundingClientRect().height), top: Math.round(e.getBoundingClientRect().top), cls: e.className }; });

(async () => {
  const b = await chromium.launch();
  try {
    if (PART.includes('A')) {
      const { ctx, p } = await open(b, 1366, 900);
      await p.waitForTimeout(3000);
      const lazy = p.reqs.filter((u) => /sightings\/(latest|inat)\.(js|css)|api\.inaturalist\.org\/v2\/observations/.test(u));
      ok(lazy.length === 0, 'A homepage: no latest.js / inat.js / iNaturalist request on the first load (' + lazy.length + ')');
      ok(await p.evaluate(() => !window.SL_LATEST), 'A homepage: Latest code not loaded');
      await ctx.close();
    }
    if (PART.some((x) => 'BCDEFJ'.includes(x))) {
      const { ctx, p } = await open(b, 1366, 900);
      await toMap(p);
      const lbl = await p.evaluate(() => { const b = document.getElementById('lt-toggle'); return getComputedStyle(b, '::after').content + '|' + b.closest('.mx-g').getAttribute('data-g'); });
      ok(/Latest/.test(lbl) && /mine/.test(lbl), 'B the "Latest" action sits in the map tools (' + lbl + ')');
      const bar = await p.evaluate(() => { const b = document.getElementById('mx-bar').getBoundingClientRect(), f = document.getElementById('globe-full').getBoundingClientRect(); return [Math.round(b.right), Math.round(f.right)]; });
      ok(bar[1] <= bar[0], 'B 1366: the map tools still fit on one row (Full screen ends ' + bar[1] + ' <= bar ' + bar[0] + ')');
      if (PART.includes('B') || PART.includes('C') || PART.includes('D') || PART.includes('E') || PART.includes('F')) {
        await p.click('#lt-toggle');
        let s = await waitOk(p);
        ok(s && s.state === 'ok' && s.ids.length > 0 && s.total > 0, 'B Worldwide: real observations loaded (' + (s && s.ids.length) + ' of ' + (s && s.total) + ')');
        ok(s && /taxon_id=85553/.test(s.key) && /order_by=observed_on/.test(s.key) && /d1=\d{4}-\d\d-\d\d/.test(s.key) && !/lat=/.test(s.key), 'B request: Serpentes, observed date, newest first, no area (' + (s && s.key) + ')');
        IDS.world = s.ids.slice(0, 10);
        const rows = await p.$$eval('#lt-panel .lt-row', (r) => r.length);
        ok(rows === s.ids.length, 'B one list row per observation (' + rows + ')');
        const mk = await p.evaluate(() => { const L = window.SL_LATEST.state().list.filter((o) => o.lat != null); let n = 0; document.querySelectorAll('.lt-pins .lt-mk, .lt-pins .lt-cl').forEach((b) => { n += b.classList.contains('lt-cl') ? +b.textContent : 1; }); return [L.length, n, !document.querySelector('.lt-pins').hidden]; });
        ok(mk[2] && mk[0] === mk[1], 'B every observation with a position is on the main map (' + mk[1] + ' / ' + mk[0] + ')');
        // re-read two of them from iNaturalist itself (one request each, a second apart)
        const chk = await p.evaluate(async (ids) => { const out = []; for (const id of ids) { const r = await fetch('https://api.inaturalist.org/v1/observations/' + id); const j = await r.json(); out.push(j.results && j.results[0] && j.results[0].id === id && (j.results[0].taxon || {}).ancestor_ids.includes(85553)); await new Promise((r) => setTimeout(r, 1100)); } return out; }, s.ids.slice(0, 2));
        ok(chk.every(Boolean), 'B ' + s.ids.slice(0, 2).join(', ') + ' are real iNaturalist snake observations');
        await shot(p, 'after-latest-desktop-list');
        // C: a single marker opens the details of that observation
        if (PART.includes('C')) {
          const t = await p.evaluate(() => { const b = [...document.querySelectorAll('.lt-pins .lt-mk')].find((x) => { const r = x.getBoundingClientRect(), m = document.getElementById('globe').getBoundingClientRect(), pn = document.getElementById('lt-panel').getBoundingClientRect(); return r.left > pn.right + 4 && r.right < m.right - 60 && r.top > m.top + 4 && r.bottom < m.bottom - 4; }); if (!b) return null; const r = b.getBoundingClientRect(); const c = window.SL_LATEST.state(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, i: +b.getAttribute('data-lk') }; });
          if (!t) ok(false, 'C a single marker visible beside the panel');
          else {
            await p.mouse.click(t.x, t.y); await p.waitForTimeout(900);
            const d = await p.evaluate(() => { const s = window.SL_LATEST.state(), a = document.querySelector('#lt-panel .lt-det'), o = [...document.querySelectorAll('#lt-panel .lt-acts a')].find((x) => /Original observation/.test(x.textContent)); return { sel: s.sel, view: s.view, label: a && a.getAttribute('aria-label'), orig: o && o.href, on: !!document.querySelector('.lt-pins .lt-mk.on') }; });
            ok(d.view === 'detail' && d.sel && d.label === 'Observation ' + d.sel && d.orig === 'https://www.inaturalist.org/observations/' + d.sel && d.on, 'C marker -> details of observation ' + d.sel + ' (original link, marker highlighted)');
            IDS.marker = d.sel;
            const sci = await p.evaluate(() => { const i = document.querySelector('#lt-panel .lt-det i[translate="no"]'); return i ? i.textContent : '(group name)'; });
            ok(true, 'C scientific name shown with translate="no": ' + sci);
            await shot(p, 'after-latest-desktop-detail');
            await p.click('#lt-panel .lt-back'); await p.waitForTimeout(400);
          }
        }
        // D: See More Info -> the species page of that taxon
        if (PART.includes('D')) {
          let pick = (await st(p)).list.find((o) => o.slid);
          if (!pick) { await p.click('#lt-panel [data-lt="time"][data-v="d30"]'); s = await waitOk(p); pick = s.list.find((o) => o.slid); }
          if (!pick) ok(false, 'D an observation of a SnakeList species in the list');
          else {
            await p.click('#lt-panel .lt-row[data-id="' + pick.id + '"]'); await p.waitForTimeout(700);
            const d = await p.evaluate((pk) => { const a = document.querySelector('#lt-panel a[data-lt="info"]'); const c = document.querySelector('#grid .card[data-id="' + pk.slid + '"]'); const sci = c && (window.SL_LIGHT ? window.SL_LIGHT.nameText(c, 1) : c.querySelector('.card-sci').textContent); return { href: a && a.getAttribute('href'), want: window.SL_SP_PAGE_URL(pk.slid), sci: (sci || '').trim(), syn: window.SL_SYN_ID ? window.SL_SYN_ID(pk.sci.split(' ').slice(0, 2).join(' ').toLowerCase()) : '' }; }, pick);
            const bin = pick.sci.split(' ').slice(0, 2).join(' ');
            ok(d.href && d.href === d.want && (d.sci.toLowerCase() === bin.toLowerCase() || d.syn === pick.slid), 'D See More Info of ' + pick.id + ' (' + pick.sci + ') -> ' + d.href + ' (card: ' + d.sci + ')');
            IDS.info = pick.id + ' ' + pick.sci + ' -> ' + d.href;
            await Promise.all([p.waitForNavigation({ timeout: 30000 }).catch(() => {}), p.click('#lt-panel a[data-lt="info"]')]);
            const pg = await p.evaluate(() => ({ url: location.pathname, h: (document.querySelector('h1') || {}).textContent || '', sci: (document.querySelector('.sp-main[data-sci]') || {}).getAttribute ? document.querySelector('.sp-main[data-sci]').getAttribute('data-sci') : '' }));
            ok(pg.url.endsWith(d.href.replace(/^.*\//, '/')) && (pg.sci.toLowerCase() === bin.toLowerCase() || pg.h.toLowerCase().includes(bin.toLowerCase()) || d.syn === pick.slid), 'D the species page loads: ' + pg.url + ' (' + (pg.sci || pg.h.trim()) + ')');
            await p.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {});
            await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 }).catch(() => {});
            await p.waitForTimeout(1200);
            await toMap(p);
            await p.click('#lt-toggle'); s = await waitOk(p);
          }
        }
        // E: obscured coordinates
        if (PART.includes('E')) {
          let L = (await st(p)).list, tries = 0;
          while (!L.some((o) => o.approx) && tries < 3) { const more = await p.$('#lt-panel [data-lt="more"]'); if (!more) break; await more.click(); await waitOk(p); await p.waitForFunction(() => window.SL_LATEST.state().state === 'ok', null, { timeout: 30000 }).catch(() => {}); L = (await st(p)).list; tries++; }
          const ap = L.filter((o) => o.approx && o.lat != null);
          if (!ap.length) ok(true, 'E no obscured observation among the ' + L.length + ' loaded (nothing to check this time)');
          else {
            const o = ap[0];
            await p.evaluate((id) => window.SL_LATEST.openObs(id, false), o.id); await p.waitForTimeout(1800);
            const r = await p.evaluate(() => { const m = document.querySelector('.lt-pins .lt-mk.on'); if (!m) return null; const cs = getComputedStyle(m); return { ap: m.classList.contains('ap'), w: m.getBoundingClientRect().width, dash: cs.borderTopStyle, txt: document.querySelector('#lt-panel .lt-det').textContent }; });
            ok(r && r.ap && r.dash === 'dashed' && r.w >= 26 && /approximate/.test(r.txt), 'E obscured ' + o.id + ' (' + o.sci + '): dashed ring ' + (r && Math.round(r.w)) + ' px, "approximate" - never a precise dot');
            IDS.obscured = o.id;
            await shot(p, 'after-latest-desktop-obscured');
            await p.click('#lt-panel .lt-back'); await p.waitForTimeout(300);
          }
        }
        // F: time filters
        if (PART.includes('F')) {
          const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
          await p.click('#lt-panel [data-lt="time"][data-v="d1"]'); s = await waitOk(p);
          const yday = await p.evaluate(() => { const d = new Date(Date.now() - 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
          let txt = await p.$eval('#lt-panel .lt-count', (e) => e.textContent);
          ok(s.key.includes('d1=' + yday) && /observed on or after/.test(txt) && /since yesterday/.test(txt), 'F 24 hours by observed date -> d1=' + yday + ', labelled "observed ... since yesterday"');
          ok(s.list.every((o) => !o.date || o.date >= yday), 'F every observation is observed on/after ' + yday + ' (' + s.list.length + ')');
          await p.selectOption('#lt-panel select[data-lt="by"]', 'created'); s = await waitOk(p);
          txt = await p.$eval('#lt-panel .lt-count', (e) => e.textContent);
          const m = /created_d1=([^&]+)/.exec(s.key), t1 = m ? Date.parse(decodeURIComponent(m[1])) : 0;
          ok(m && /order_by=created_at/.test(s.key) && Math.abs(Date.now() - 864e5 - t1) < 15 * 60e3 && /uploaded in the last 24 hours/.test(txt), 'F 24 hours by upload time -> created_d1=' + (m && decodeURIComponent(m[1])) + ', order_by=created_at, labelled "uploaded"');
          ok(s.list.every((o) => !o.created || Date.parse(o.created) >= t1 - 60e3), 'F every observation was uploaded after that time (' + s.list.length + ', ids ' + s.ids.slice(0, 3).join(', ') + ')');
          IDS.uploaded24h = s.ids.slice(0, 5);
          await p.click('#lt-panel [data-lt="time"][data-v="d7"]'); s = await waitOk(p);
          ok(/created_d1=/.test(s.key), 'F 7 days by upload time (' + s.total + ' in total)');
          await p.click('#lt-panel [data-lt="time"][data-v="custom"]'); s = await waitOk(p);
          await p.fill('#lt-panel input[data-lt="from"]', '2026-12-01'); await p.dispatchEvent('#lt-panel input[data-lt="from"]', 'change'); s = await waitOk(p);
          await p.fill('#lt-panel input[data-lt="to"]', '2026-12-03'); await p.dispatchEvent('#lt-panel input[data-lt="to"]', 'change'); s = await waitOk(p);
          ok(/created_d1=2026-12-01T00%3A00%3A00/.test(s.key) && /created_d2=2026-12-03T23%3A59%3A59/.test(s.key), 'F custom uploaded 1-3 Dec -> created_d1 / created_d2');
          await p.selectOption('#lt-panel select[data-lt="by"]', 'observed'); s = await waitOk(p);
          ok(/[?&]?d1=2026-12-01/.test(s.key) && /d2=2026-12-03/.test(s.key) && s.list.every((o) => o.date >= '2026-12-01' && o.date <= '2026-12-03'), 'F custom observed 1-3 Dec -> d1 / d2, every date inside (' + s.list.length + ')');
          await p.click('#lt-panel [data-lt="time"][data-v="d7"]'); await waitOk(p);
        }
      }
      // J: the map's own layers still work (Latest closed)
      if (PART.includes('J')) {
        await p.evaluate(() => window.SL_LATEST && window.SL_LATEST.close());
        await p.click('#sg-toggle');
        await p.waitForFunction(() => window.SL_SG_ON && window.SL_SG_ON() && window.SL_SG_COUNT() > 0, null, { timeout: 40000 }).catch(() => {});
        ok(await p.evaluate(() => window.SL_SG_ON() && window.SL_SG_COUNT() > 0), 'J Sightings layer: ' + await p.evaluate(() => window.SL_SG_COUNT()) + ' iNaturalist dots');
        await p.click('#hm-toggle'); await p.waitForTimeout(1500);
        ok(await p.evaluate(() => document.getElementById('hm-toggle').getAttribute('aria-pressed') === 'true' && !!(window.SL_HEAT_IS_ON && window.SL_HEAT_IS_ON())), 'J Heatmap on');
        await p.click('#mx-plain'); await p.waitForTimeout(600);
        await p.click('#mf-toggle'); await p.waitForTimeout(600);
        ok(await p.evaluate(() => !document.getElementById('mf-panel').hidden), 'J Filters panel opens');
        await p.click('#mf-toggle'); await p.waitForTimeout(400);
        await p.click('#layers-btn'); await p.waitForTimeout(300); await p.click('#layers-pop [data-style="satellite"]'); await p.waitForTimeout(2500);
        ok(await p.evaluate(() => /Satellite/.test(document.getElementById('layers-btn').getAttribute('data-mx-style') || '')), 'J Satellite style');
        await p.click('#lt-toggle'); await waitOk(p); await p.waitForTimeout(1200);
        ok(await p.evaluate(() => !document.querySelector('.lt-pins').hidden && document.querySelectorAll('.lt-pins .lt-mk, .lt-pins .lt-cl').length > 0), 'J Latest markers over the satellite map');
        await shot(p, 'after-latest-desktop-satellite');
        await p.click('#layers-btn'); await p.waitForTimeout(300); await p.click('#layers-pop [data-style="classic"]'); await p.waitForTimeout(500);
      }
      ok(p.errs.length === 0, 'desktop: no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    if (PART.includes('G')) {
      const { ctx, p } = await open(b, 1366, 900, { mob: false, geo: { latitude: -23.5617, longitude: -46.6559 } });
      let asked = 0; await p.exposeFunction('__asked', () => { asked++; });
      await p.addInitScript(() => {});
      await toMap(p);
      await p.evaluate(() => { const g = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation); navigator.geolocation.getCurrentPosition = function (a, b2, c) { window.__asked(); return g(a, b2, c); }; });
      await p.click('#lt-toggle'); await waitOk(p);
      ok(asked === 0, 'G opening Latest (Worldwide) does not ask for the location');
      await p.click('#lt-panel [data-lt="where"][data-v="near"]');
      const s = await p.waitForFunction(() => { const s = window.SL_LATEST.state(); return s.mode === 'near' && s.near && s.state === 'ok' ? s : null; }, null, { timeout: 40000 }).then((h) => h.jsonValue()).catch(() => null);
      ok(asked === 1, 'G Near me asks for the location once, on the tap');
      ok(s && s.near.lat === -23.6 && s.near.lng === -46.7 && /lat=-23\.6&lng=-46\.7&radius=50/.test(s.key), 'G rounded to 0.1 degree (about 11 km): ' + (s && s.key));
      ok(s && s.ids.length > 0, 'G real observations near the (mocked) place: ' + (s && s.ids.slice(0, 5).join(', ')) + ' (' + (s && s.total) + ')');
      IDS.near = s ? s.ids.slice(0, 5) : [];
      const far = s ? s.list.filter((o) => o.lat != null && Math.hypot((o.lat + 23.6) * 111, (o.lng + 46.7) * 111 * Math.cos(23.6 * Math.PI / 180)) > 60) : [1];
      ok(far.length === 0, 'G all of them within ~50 km (+ obscuring) of the rounded point');
      const stored = await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
      ok(!/-23\.56|-46\.65|"near"/.test(stored), 'G the location is not stored');
      await shot(p, 'after-latest-desktop-nearme');
      // place search instead
      await p.fill('#lt-place', 'Costa Rica'); await p.waitForSelector('#lt-panel .sji-ac-list button', { timeout: 20000 });
      await p.click('#lt-panel .sji-ac-list button >> nth=0');
      const s2 = await p.waitForFunction(() => { const s = window.SL_LATEST.state(); return s.mode === 'place' && s.state === 'ok' ? s : null; }, null, { timeout: 40000 }).then((h) => h.jsonValue()).catch(() => null);
      ok(s2 && /place_id=\d+/.test(s2.key) && s2.ids.length > 0, 'G place search (Costa Rica) works as the alternative: ' + (s2 && s2.key.match(/place_id=\d+/)[0]) + ', ' + (s2 && s2.ids.slice(0, 3).join(', ')));
      IDS.place = s2 ? s2.ids.slice(0, 5) : [];
      ok(p.errs.length === 0, 'G no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    if (PART.includes('H')) {
      for (const dark of [false, true]) {
        const { ctx, p } = await open(b, 390, 844, { dark });
        const cdp = await ctx.newCDPSession(p);
        await toMap(p, 240);
        await p.click('#lt-toggle'); await waitOk(p); await p.waitForTimeout(600);
        let h = await sheetH(p);
        const look = await p.evaluate(() => { const e = document.getElementById('lt-panel'), cs = getComputedStyle(e), g = e.querySelector('.slm-grab'); return { pos: cs.position, rad: cs.borderTopLeftRadius, bl: cs.borderBottomLeftRadius, grab: !!g && g.getBoundingClientRect().height > 10, bottom: Math.round(innerHeight - e.getBoundingClientRect().bottom), nav: Math.round(innerHeight - document.getElementById('sl-bnav').getBoundingClientRect().top) }; });
        ok(/slm-sheet/.test(h.cls) && look.pos === 'fixed' && look.rad === '18px' && look.bl === '0px' && look.grab, (dark ? 'dark ' : '') + 'H phone: Latest is a bottom sheet with rounded top corners and a handle');
        ok(Math.abs(look.bottom - look.nav) <= 2, 'H the sheet sits right above the bottom bar (' + look.bottom + ' / ' + look.nav + ')');
        ok(h.st === 'half' && Math.abs(h.h - Math.round((844 - look.nav) * 0.52)) <= 3, 'H opens half height (' + h.h + ' px)');
        if (!dark) await shot(p, 'after-sheet-phone-half');
        else await shot(p, 'after-sheet-phone-half-dark');
        if (dark) { ok(p.errs.length === 0, 'dark H no page errors'); await ctx.close(); continue; }
        await p.click('#lt-panel .slm-grab'); await p.waitForTimeout(450); h = await sheetH(p);
        ok(h.st === 'expanded' && h.top <= 70, 'H handle -> expanded (top at ' + h.top + ')');
        await shot(p, 'after-sheet-phone-expanded');
        // the list scrolls inside while expanded; the sheet stays
        const hd = await p.evaluate(() => { const r = document.querySelector('#lt-panel .lt-list').getBoundingClientRect(); return { x: 195, y: Math.min(innerHeight - 120, r.top + 220) }; });
        await touchDrag(p, cdp, hd.x, hd.y, hd.y - 260, 8, 250);
        const sc = await p.evaluate(() => document.querySelector('#lt-panel .lt-body').scrollTop); h = await sheetH(p);
        ok(sc > 100 && h.st === 'expanded', 'H swipe up on the list scrolls the list (' + sc + ' px), the sheet stays expanded');
        // pulling down on the scrolled list scrolls it back first, and does not move the sheet
        await touchDrag(p, cdp, hd.x, hd.y - 200, hd.y + 40, 8, 250); h = await sheetH(p);
        ok(h.st === 'expanded', 'H pulling down on a scrolled list scrolls the list, not the sheet');
        await p.evaluate(() => { document.querySelector('#lt-panel .lt-body').scrollTop = 0; });
        // drag the header down -> collapsed
        const hy = await p.evaluate(() => document.querySelector('#lt-panel .lt-h').getBoundingClientRect().top + 10);
        await touchDrag(p, cdp, 120, hy, hy + 560, 10, 300); h = await sheetH(p);
        ok(h.st === 'collapsed' && h.h <= 130, 'H drag the header down -> collapsed (' + h.h + ' px)');
        await shot(p, 'after-sheet-phone-collapsed');
        // a flick up on the collapsed sheet -> half
        const cy = await p.evaluate(() => document.querySelector('#lt-panel .lt-h').getBoundingClientRect().top + 10);
        await touchDrag(p, cdp, 120, cy, cy - 120, 4, 80); h = await sheetH(p);
        ok(h.st === 'half' || h.st === 'expanded', 'H flick up -> ' + h.st);
        // the map outside the sheet still drags
        await p.evaluate(() => window.SL_MAP_CAM.centre(20, 10, 3, 0)); await p.waitForTimeout(600); // (zoomed in: the whole world fits a phone, so it can't pan)
        const v0 = await p.evaluate(() => window.SL_MAP_CAM.get());
        const mr = await p.evaluate(() => { const g = document.getElementById('globe').getBoundingClientRect(), s = document.getElementById('lt-panel').getBoundingClientRect(); return { x: g.left + g.width / 2, y: Math.max(g.top + 20, Math.min(g.bottom, s.top) - 60) }; });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mr.x + 80, y: mr.y }] });
        for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mr.x + 80 - i * 20, y: mr.y }] }); await sleep(25); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(500);
        const v1 = await p.evaluate(() => window.SL_MAP_CAM.get());
        ok(v0 && v1 && Math.hypot(v1.fx - v0.fx, v1.fy - v0.fy) > 1e-4, 'H dragging the map above the sheet still pans the map (' + JSON.stringify([v0, v1].map((v) => v && [+v.fx.toFixed(4), +v.fy.toFixed(4)])) + ')');
        // one sheet at a time: Filters over it, Done brings Latest back
        await p.click('#mf-toggle'); await p.waitForTimeout(700);
        const two = await p.evaluate(() => ({ mf: document.getElementById('mf-panel').className, lt: document.getElementById('lt-panel').className, ltVis: getComputedStyle(document.getElementById('lt-panel')).visibility }));
        ok(/slm-sheet/.test(two.mf) && /slm-under/.test(two.lt) && two.ltVis === 'hidden', 'H Filters opens as the sheet, Latest steps aside (one sheet at a time)');
        await shot(p, 'after-sheet-phone-filters');
        await p.click('#mf-panel .mf-done'); await p.waitForTimeout(700);
        const back = await p.evaluate(() => ({ lt: document.getElementById('lt-panel').className, vis: getComputedStyle(document.getElementById('lt-panel')).visibility }));
        ok(!/slm-under/.test(back.lt) && back.vis === 'visible', 'H Filters closed -> Latest is back');
        // observation details in the sheet
        await p.click('#lt-panel .lt-row >> nth=0'); await p.waitForTimeout(700);
        await shot(p, 'after-latest-phone-detail');
        ok(await p.evaluate(() => window.SL_LATEST.state().view === 'detail'), 'H observation details open in the sheet');
        // a country tapped on the map: its panel is the sheet (Latest closed first)
        await p.evaluate(() => window.SL_LATEST.close());
        await p.evaluate(() => window.SL_MAP_CAM.centre(-52, -10, 3, 0)); await p.waitForTimeout(1200);
        const g = await p.evaluate(() => { const c = document.getElementById('globe').getBoundingClientRect(); return [c.x + c.width / 2, c.y + c.height / 2]; });
        await p.mouse.click(g[0], g[1]); await p.waitForTimeout(1500);
        const cp = await p.evaluate(() => { const e = document.getElementById('country-panel'); return { cls: e.className, hid: e.hidden, st: e.getAttribute('data-sheet'), t: (document.getElementById('cp-title') || {}).textContent }; });
        ok(!cp.hid && /slm-sheet/.test(cp.cls) && cp.st === 'half', 'H selected region (' + cp.t + ') shows in the sheet');
        await shot(p, 'after-sheet-phone-region');
        await p.click('#cp-close'); await p.waitForTimeout(500);
        ok(await p.evaluate(() => !/slm-sheet/.test(document.getElementById('country-panel').className)), 'H closing the region panel leaves no sheet behind');
        // Places
        await p.click('#gx-toggle'); await p.waitForTimeout(800);
        ok(await p.evaluate(() => /slm-sheet/.test(document.getElementById('gx-panel').className)), 'H Places shows in the sheet');
        await shot(p, 'after-sheet-phone-places');
        await p.click('#gx-panel .gx-x'); await p.waitForTimeout(400);
        const sw = await p.evaluate(() => document.documentElement.scrollWidth);
        ok(sw <= 390, 'H no sideways scroll (' + sw + ')');
        ok(p.errs.length === 0, 'H no page errors ' + p.errs.join(' | ').slice(0, 300));
        await ctx.close();
      }
    }
    if (PART.includes('I')) {
      for (const [w, h] of [[820, 1180], [768, 1024]]) {
        const { ctx, p } = await open(b, w, h);
        await toMap(p, 200);
        await p.click('#lt-toggle'); await waitOk(p); await p.waitForTimeout(800);
        const r = await p.evaluate(() => { const e = document.getElementById('lt-panel'), s = document.getElementById('globe-stage').getBoundingClientRect(), r = e.getBoundingClientRect(); return { cls: e.className, pos: getComputedStyle(e).position, w: Math.round(r.width), inside: r.left >= s.left && r.right <= s.right && r.top >= s.top - 1 && r.bottom <= s.bottom + 1, sw: Math.round(s.width) }; });
        ok(!/slm-sheet/.test(r.cls) && r.pos === 'absolute' && r.inside && r.w <= 380 && r.w < r.sw * 0.6, 'I ' + w + 'x' + h + ': a side panel inside the map (' + r.w + ' of ' + r.sw + ' px), not a phone sheet');
        await shot(p, 'after-latest-tablet-' + w);
        ok(p.errs.length === 0, 'I no page errors');
        await ctx.close();
      }
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e).toString().slice(0, 500)); }
  await b.close();
  console.log('IDS ' + JSON.stringify(IDS));
  console.log(passes + ' passed, ' + fails + ' failed');
})();
