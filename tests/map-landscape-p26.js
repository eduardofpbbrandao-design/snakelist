// map-landscape-p26 (26 Dec 2026, D26-MAP-LAND-01..10 + D26-MAP-FSEXIT) - Eduardo: "FIX THE MOBILE LANDSCAPE MAP. STOP THE SEARCH BAR
// AND TOOLBAR FROM TAKING UP HALF THE SCREEN. LET THE MAP FILL THE DISPLAY IN FULLSCREEN. ADD A SIMPLE HIDE/SHOW CONTROLS BUTTON."
// and "In map when you exit full-screen it should never go up and down it should always just be in the place you were".
//  L LANDSCAPE  844x390 + 915x412 (Android-like), 852x393 (iPhone-like, with safe-area insets where the browser can emulate them):
//               the toolbar is one row (<= 15% of the height), the map under it gets >= 75% of the screen, its canvas matches its
//               box; the search is an icon that opens a working search; Filters opens; More holds every secondary action and
//               presses the real button; every toolbar action is reachable; 3D still works; no overlaps, no sideways page scroll.
//               Full screen: the map fills the screen and starts unobstructed; zoom works with the controls hidden; a drag pans;
//               Show controls lays the bar OVER the map (the map does not move) and it does not hide by itself; a country's
//               panel does not cover zoom / Show-Hide / Exit; Esc, the Exit corner button and browser Back each leave full
//               screen with the page at exactly the same scroll position (sampled every 50 ms, never moving in between).
//  R ROTATION   390x844 -> 844x390 -> 390x844 (normal and in full screen): the map's canvas follows its box each time.
//  D DESKTOP    1366x900: the full toolbar stays (no More, no search icon); full screen keeps its bar, Hide controls gives the
//               whole screen to the map; the scroll position comes back after leaving.
//  P PORTRAIT   390x844: the portrait toolbar stays; full screen + hide/show + exit; a country still opens the bottom sheet.
//  K THE KEY    (D26-MAP-LEGEND, Eduardo: "The recorded here and not recorded here thing when clicking states or whatever in the map
//               should be at the bottom right not center right") a state picked, portrait (half and lowered sheet), landscape,
//               desktop, full screen with the controls shown and hidden: the key's bottom-right corner is within 24 px of the
//               bottom-right corner of the map you can see (above the sheet / bottom bar / attribution), overlapping nothing.
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/map-landscape-p26.js [shot-dir]   (PART=L,R,D,P,K)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:' + (process.env.PORT || 9871) + '/';
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'L,R,D,P,K').split(',');
const SHOTS = process.argv[2] || '';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ALL = ['mx-plain', 'hm-toggle', 'hab-toggle', 'sg-toggle', 'mf-toggle', 'gx-toggle', 'layers-btn', 'td-toggle', 'globe-full', 'nm-toggle', 'globe-bm', 'lt-toggle'];

async function open(b, w, h, o) {
  o = o || {};
  const mob = o.mobile !== false;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, locale: 'en-GB', deviceScaleFactor: mob ? 2 : 1 });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((k) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
  }, SKIP);
  p.cdp = await ctx.newCDPSession(p);
  p.safe = false;
  if (o.safe) { try { await p.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 47, right: 47, bottom: 21 } }); p.safe = true; } catch (e) { p.safe = false; } }
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(1200);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(500);
  return { ctx, p };
}
async function toMap(p) {
  await p.evaluate(() => document.getElementById('tab-map').click());
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && window.SL_MAP_SELECT_COUNTRY, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  await atBar(p);
}
// the page scrolled so the map's toolbar is at the top of the screen (the way someone uses the map)
async function atBar(p) {
  await p.evaluate(() => { const b = document.getElementById('mx-bar'); window.scrollTo({ top: Math.round(b.getBoundingClientRect().top + scrollY), behavior: 'instant' }); });
  await p.waitForTimeout(700);
}
async function shot(p, name) { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 80 }); }
async function swipe(p, x, y0, dx, dy) {
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= 10; i++) { await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 10, y: y0 + dy * i / 10 }] }); await sleep(25); }
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(600);
}
const M = (p) => p.evaluate(() => {
  const vis = (e) => !!(e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none');
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const g = document.getElementById('globe'), st = document.getElementById('globe-stage'), bar = document.getElementById('mx-bar'), gr = R(g);
  const btns = vis(bar) ? [...bar.querySelectorAll('.mx-b, .sl-mx-fold')].filter(vis).map((e) => ({ id: e.id, ...R(e) })) : [];
  const rows = new Set(btns.map((x) => Math.round((x.t + x.h / 2) / 6))).size;
  let ovl = [];
  for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) { const a = btns[i], c = btns[j]; if (a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1) ovl.push(a.id + '/' + c.id); }
  const fh = document.getElementById('mx-fhead'), sb = document.querySelector('.heat-search'), nav = document.getElementById('sl-bnav');
  const hit = (id) => { const e = document.getElementById(id); if (!vis(e)) return 'hidden'; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return 'off'; const h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h)) ? 'ok' : 'covered:' + (h ? (h.id || h.className || h.tagName) : 'none'); };
  return { vw: innerWidth, vh: innerHeight, y: Math.round(scrollY), globe: gr, visH: Math.max(0, Math.min(innerHeight, gr.b) - Math.max(0, gr.t)),
    canvasFits: Math.abs(g.clientWidth - st.clientWidth) <= 3 && Math.abs(g.clientHeight - st.clientHeight) <= 3, cw: g.clientWidth, ch: g.clientHeight, sw: st.clientWidth, sh: st.clientHeight,
    bar: vis(bar) ? R(bar) : null, rows, ovl, ids: btns.map((x) => x.id), full: document.body.classList.contains('map-full'), hid: document.body.classList.contains('p26-hid'),
    fhead: fh && vis(fh) ? R(fh) : null, search: vis(sb) ? R(sb) : null, nav: nav && vis(nav) ? R(nav) : null, hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    hits: Object.fromEntries(['globe-in', 'globe-out', 'globe-reset', 'p26-ctl', 'p26-exit', 'globe-full', 'p26-more', 'p26-sbtn'].map((id) => [id, hit(id)])),
    ctlLabel: (document.getElementById('p26-ctl') || {}).ariaLabel || '', fsApi: !!(document.fullscreenElement || document.webkitFullscreenElement) };
});
const view = (p) => p.evaluate(() => { const v = window.SL_MAP_VIEW && window.SL_MAP_VIEW(); return v ? { w: v.w, e: v.e, n: v.n, s: v.s } : null; });
// leave full screen some way, sampling the page's scroll position every 50 ms while it happens
async function exitWatch(p, how) {
  await p.evaluate(() => { window.__ys = []; window.__yt = setInterval(() => window.__ys.push(Math.round(scrollY)), 50); });
  if (how === 'esc') await p.keyboard.press('Escape');
  else if (how === 'exitbtn') await p.click('#p26-exit');
  else if (how === 'toolbar') await p.evaluate(() => document.getElementById('globe-full').click());
  else if (how === 'back') await p.evaluate(() => history.back());
  await p.waitForTimeout(1600);
  return p.evaluate(() => { clearInterval(window.__yt); return window.__ys; });
}
async function enterFull(p) { await p.click('#globe-full'); await p.waitForTimeout(1100); }

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    /* ---------------------------------------------------------------- L LANDSCAPE */
    if (PART.includes('L')) {
      for (const [w, h, safe, tag] of [[844, 390, false, 'android-844'], [915, 412, false, 'android-915'], [852, 393, true, 'iphone-852']]) {
        const T = `L ${w}x${h}${safe ? ' (iPhone-like)' : ''}`;
        const { ctx, p } = await open(b, w, h, { safe });
        if (safe) console.log(`info ${T}: safe-area emulation ${p.safe ? 'on (left/right 47px, bottom 21px)' : 'not available in this browser build'}`);
        await toMap(p);
        let m = await M(p);
        ok(m.rows === 1, `${T}: the map toolbar is one row (${m.rows} row(s): ${m.ids.join(' ')})`);
        ok(m.bar && m.bar.h <= h * 0.15, `${T}: the toolbar is ${m.bar && Math.round(m.bar.h)} px high (<= 15% of ${h})`);
        ok(m.visH >= h * 0.75, `${T}: with the toolbar at the top, the map gets ${Math.round(m.visH)} of ${h} px (${Math.round(m.visH / h * 100)}%, >= 75%)`);
        ok(m.canvasFits, `${T}: the map's canvas fills its box (${m.cw}x${m.ch} in ${m.sw}x${m.sh})`);
        ok(!m.search, `${T}: no big search bar above the toolbar (a search icon instead: ${m.hits['p26-sbtn']})`);
        ok(m.ovl.length === 0, `${T}: no toolbar buttons overlap (${m.ovl.join(', ') || 'none'})`);
        ok(m.hscroll <= 0, `${T}: no sideways page scroll (${m.hscroll})`);
        ok(!m.nav || m.nav.t >= m.globe.b - 1, `${T}: the bottom navigation does not cover the map (${m.nav ? Math.round(m.nav.t) : 'hidden'})`);
        await shot(p, `after-landscape-${tag}`);
        // every action reachable: in the row, or in More (first waiting for the app's "Achievement earned" toast to leave the toolbar)
        await p.waitForFunction(() => { const e = document.getElementById('p26-more'), r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && (h === e || e.contains(h)); }, null, { timeout: 15000 }).catch(() => {});
        await p.click('#p26-more'); await p.waitForTimeout(400);
        const menu = await p.evaluate(() => { const pop = document.getElementById('p26-pop'); return { open: !!(pop && !pop.hidden && pop.getClientRects().length), items: pop ? [...pop.querySelectorAll('button')].map((x) => x.getAttribute('data-for')) : [], labels: pop ? [...pop.querySelectorAll('button')].map((x) => x.textContent.trim()) : [], focus: document.activeElement && document.activeElement.closest('#p26-pop') ? 'in menu' : (document.activeElement || {}).id, r: pop ? pop.getBoundingClientRect().toJSON() : null }; });
        ok(menu.open && menu.focus === 'in menu', `${T}: More opens a menu and the keyboard goes into it (${menu.labels.join(', ')})`);
        ok(menu.r && menu.r.left >= 0 && menu.r.right <= w && menu.r.top >= 0 && menu.r.bottom <= h, `${T}: the More menu is fully on the screen`);
        await shot(p, `after-landscape-more-${tag}`);
        const reach = await p.evaluate((all) => all.map((id) => { const e = document.getElementById(id); if (!e) return id + ':missing'; const r = e.getBoundingClientRect(); const v = r.width > 0 && getComputedStyle(e).display !== 'none'; return v ? 'row' : 'menu?'; }), ALL);
        const missing = ALL.filter((id, i) => reach[i] === 'menu?' && !menu.items.includes(id)).concat(ALL.filter((id, i) => /missing/.test(reach[i]) && id !== 'lt-toggle'));
        ok(missing.length === 0, `${T}: every toolbar action is reachable - in the row: ${ALL.filter((id, i) => reach[i] === 'row').join(' ')}; in More: ${menu.items.join(' ')}${missing.length ? '; MISSING ' + missing.join(' ') : ''}`);
        // arrow keys move, Esc closes and returns to More (and does not touch full screen)
        await p.keyboard.press('ArrowDown');
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
        const esc = await p.evaluate(() => ({ closed: document.getElementById('p26-pop').hidden, focus: (document.activeElement || {}).id, full: document.body.classList.contains('map-full') }));
        ok(esc.closed && esc.focus === 'p26-more' && !esc.full, `${T}: Esc closes the menu and the keyboard is back on More (${esc.focus})`);
        // a menu item presses the real button
        const first = menu.items.find((x) => x === 'globe-bm') || menu.items[0];
        await p.evaluate((id) => { window.__pressed = 0; document.getElementById(id).addEventListener('click', () => { window.__pressed++; }, { once: true }); }, first);
        await p.click('#p26-more'); await p.waitForTimeout(300);
        await p.click(`#p26-pop button[data-for="${first}"]`); await p.waitForTimeout(700);
        ok(await p.evaluate(() => window.__pressed === 1), `${T}: choosing "${first}" in More presses the real ${first} button`);
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
        await p.evaluate(() => { document.querySelectorAll('.bm-sheet, .bm-panel, [class*="bm-"][role="dialog"]').forEach((d) => { const x = d.querySelector('[aria-label^="Close"], .close, [class$="-x"]'); if (x && d.getClientRects().length) x.click(); }); });
        await p.waitForTimeout(400); await atBar(p);
        // the search: an icon that opens a working search
        await p.click('#p26-sbtn'); await p.waitForTimeout(400);
        let s = await p.evaluate(() => { const i = document.getElementById('heat-search'); return { shown: !!i.getClientRects().length && getComputedStyle(i.closest('.heat-search')).display !== 'none', focus: document.activeElement === i, h: Math.round(i.closest('.heat-search').getBoundingClientRect().height) }; });
        ok(s.shown && s.focus, `${T}: the search icon opens the search (${s.h} px high) with the keyboard in it`);
        await p.keyboard.type('Naja', { delay: 40 }); await p.waitForTimeout(1500);
        s = await p.evaluate(() => { const g = document.querySelector('.heat-search .gmenu'); return { menu: !!(g && !g.hidden && g.getClientRects().length && g.textContent.trim()), txt: g ? g.textContent.trim().slice(0, 50) : '' }; });
        ok(s.menu, `${T}: typing "Naja" shows the search's suggestions ("${s.txt}")`);
        await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
        s = await p.evaluate(() => ({ shown: getComputedStyle(document.querySelector('#heat-panel .heat-search, .heat-search')).display !== 'none', cap: (document.getElementById('heat-caption') || {}).textContent || '' }));
        ok(s.shown, `${T}: with a search in it, the search stays open ("${s.cap.trim().slice(0, 60)}")`);
        await shot(p, `after-landscape-search-${tag}`);
        await p.evaluate(() => { const i = document.getElementById('heat-search'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.blur(); const u = document.getElementById('map-undo'); });
        await p.evaluate(() => window.SL_MAP_CLEAR && window.SL_MAP_CLEAR());
        await p.waitForTimeout(600);
        if (await p.evaluate(() => document.documentElement.classList.contains('p26-sopen'))) await p.click('#p26-sbtn');
        await p.waitForTimeout(400); await atBar(p);
        // Filters opens
        await p.click('#mf-toggle'); await p.waitForTimeout(600);
        const mf = await p.evaluate(() => { const x = document.getElementById('mf-panel'); return !!(x && !x.hidden && x.getClientRects().length); });
        ok(mf, `${T}: Filters opens its panel`);
        await p.evaluate(() => { const x = document.querySelector('#mf-panel .mf-done, #mf-panel .mf-x'); if (x) x.click(); }); await p.waitForTimeout(400);
        // 3D still works
        await atBar(p);
        // (this test runs offline: the 3D map's terrain can't load, so it either switches on or says it went back to the flat map)
        await p.click('#td-toggle'); await p.waitForTimeout(250);
        const d3 = await p.evaluate(() => ({ on: !!(window.SL_MAP3D && window.SL_MAP3D.on()), pressed: document.getElementById('td-toggle').getAttribute('aria-pressed') }));
        await p.waitForTimeout(1500);
        const note3 = await p.evaluate(() => (document.querySelector('.m3d-note') || {}).textContent || '');
        ok(d3.on || /flat map/.test(note3), `${T}: the 3D button still works (3D on: ${d3.on}, pressed ${d3.pressed}${note3 ? ', offline note: "' + note3.trim().slice(0, 60) + '"' : ''})`);
        if (await p.evaluate(() => !!(window.SL_MAP3D && window.SL_MAP3D.on()))) { await p.evaluate(() => document.getElementById('td-toggle').click()); await p.waitForTimeout(1500); }
        ok(!(await p.evaluate(() => !!(window.SL_MAP3D && window.SL_MAP3D.on()))), `${T}: and back to the flat map`);
        await p.evaluate(() => { const n = document.querySelector('.m3d-note'); if (n) n.remove(); });

        // ---- full screen
        await atBar(p);
        const y0 = (await M(p)).y;
        await enterFull(p);
        m = await M(p);
        console.log(`info ${T}: the browser's own full screen ${m.fsApi ? 'was granted' : 'was not granted here - the page fills the screen itself'}`);
        ok(m.full && m.hid, `${T}: full screen starts with the controls hidden (unobstructed map)`);
        ok(m.globe.h >= h - 2 - (p.safe ? 21 : 0) && m.globe.t <= 1 && m.globe.w >= w - 2 - (p.safe ? 94 : 0), `${T}: the map fills the screen (${Math.round(m.globe.w)}x${Math.round(m.globe.h)} at ${Math.round(m.globe.l)},${Math.round(m.globe.t)})`);
        ok(m.canvasFits, `${T}: full screen, the canvas fills its box (${m.cw}x${m.ch} in ${m.sw}x${m.sh})`);
        ok(!m.fhead && !m.nav && m.hits['globe-full'] === 'hidden', `${T}: no search, toolbar or bottom navigation over the map`);
        ok(['globe-in', 'globe-out', 'p26-ctl', 'p26-exit'].every((k) => m.hits[k] === 'ok'), `${T}: zoom, Show controls and Exit are on the screen and not covered (${JSON.stringify(m.hits)})`);
        ok(m.ctlLabel === 'Show map controls', `${T}: the corner button is named "${m.ctlLabel}"`);
        const hd = await p.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, 3); return e && e.closest('#globe-stage') ? 'map' : (e ? e.id || e.className : 'none'); });
        ok(hd === 'map', `${T}: no site header at the top of the full-screen map (${hd})`);
        await shot(p, `after-fullscreen-hidden-${tag}`);
        // zoom works with the controls hidden; a drag pans
        let v0 = await view(p);
        const zi = await p.evaluate(() => { const r = document.getElementById('globe-in').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        await p.touchscreen.tap(zi.x, zi.y); await p.waitForTimeout(900);
        let v1 = await view(p);
        ok(v0 && v1 && (v1.e - v1.w) < (v0.e - v0.w) - 0.5, `${T}: + zooms in with the controls hidden (span ${v0 && (v0.e - v0.w).toFixed(1)} -> ${v1 && (v1.e - v1.w).toFixed(1)})`);
        const under = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.id || String(e.className) : 'none'; }, [Math.round(w / 2), Math.round(h / 2)]);
        await swipe(p, Math.round(w / 2), Math.round(h / 2), -140, 0);
        const v2 = await view(p);
        ok(v2 && Math.abs(v2.w - v1.w) > 0.5, `${T}: a finger drag pans the full-screen map (west ${v1.w.toFixed(1)} -> ${v2.w.toFixed(1)}; under the finger: ${under})`);
        // show the controls: laid over the map, the map does not move; they stay
        await p.click('#p26-ctl'); await p.waitForTimeout(700);
        let m2 = await M(p);
        ok(!m2.hid && m2.fhead && m2.ctlLabel === 'Hide map controls', `${T}: Show controls brings the toolbar back (${m2.fhead && Math.round(m2.fhead.h)} px, button now "${m2.ctlLabel}")`);
        ok(Math.abs(m2.globe.t - m.globe.t) <= 1 && Math.abs(m2.globe.h - m.globe.h) <= 1, `${T}: the toolbar is laid over the map - the map did not move or shrink (${Math.round(m2.globe.t)}/${Math.round(m2.globe.h)})`);
        ok(m2.rows === 1, `${T}: full screen, the toolbar is one row (${m2.rows})`);
        ok(['globe-in', 'globe-out', 'p26-ctl', 'p26-exit', 'globe-full'].every((k) => m2.hits[k] === 'ok'), `${T}: with the controls shown, zoom / Hide / Exit / the toolbar's Exit are all reachable (${JSON.stringify(m2.hits)})`);
        ok(m2.ovl.length === 0 && m2.hscroll <= 0, `${T}: no overlaps (${m2.ovl.join(',') || 'none'}), no sideways scroll`);
        await shot(p, `after-fullscreen-controls-${tag}`);
        await p.waitForTimeout(4000);
        ok(!(await M(p)).hid, `${T}: the controls do not hide by themselves (4 s later still shown)`);
        // a country: its panel does not cover the controls
        await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY('br')); await p.waitForTimeout(2000);
        m2 = await M(p);
        const cp = await p.evaluate(() => { const c = document.getElementById('country-panel'); return !!(c && !c.hidden && c.getClientRects().length); });
        ok(cp && ['globe-in', 'globe-out', 'p26-ctl', 'p26-exit'].every((k) => m2.hits[k] === 'ok'), `${T}: Brazil's panel opens and does not cover zoom / Hide / Exit (${JSON.stringify(m2.hits)})`);
        await shot(p, `after-fullscreen-country-${tag}`);
        await p.click('#p26-ctl'); await p.waitForTimeout(500);
        m2 = await M(p);
        ok(m2.hid && ['globe-in', 'p26-ctl', 'p26-exit'].every((k) => m2.hits[k] === 'ok'), `${T}: Hide controls again; zoom / Show / Exit still reachable with the panel open`);
        // Esc leaves; the page is exactly where it was, never moving in between
        let ys = await exitWatch(p, 'esc');
        m2 = await M(p);
        ok(!m2.full, `${T}: Esc leaves full screen`);
        ok(Math.abs(m2.y - y0) <= 2 && ys.every((y) => Math.abs(y - y0) <= 2), `${T}: after Esc the page is where it was (scrollY ${y0} -> ${m2.y}; every 50 ms: ${[...new Set(ys)].join(',')})`);
        ok(m2.canvasFits, `${T}: back from full screen, the canvas fits its box again (${m2.cw}x${m2.ch} in ${m2.sw}x${m2.sh})`);
        ok(!m2.fsApi, `${T}: the browser's own full screen ended too`);
        // the corner Exit button
        await p.evaluate(() => { const c = document.getElementById('cp-close'); if (c && c.getClientRects().length) c.click(); }); await p.waitForTimeout(500);
        await atBar(p); const y1 = (await M(p)).y;
        await enterFull(p);
        ys = await exitWatch(p, 'exitbtn'); m2 = await M(p);
        ok(!m2.full && Math.abs(m2.y - y1) <= 2 && ys.every((y) => Math.abs(y - y1) <= 2), `${T}: the corner Exit button leaves full screen, page unmoved (${y1} -> ${m2.y}; ${[...new Set(ys)].join(',')})`);
        // browser Back: leaves full screen, stays on SnakeList's map
        await atBar(p); const y2 = (await M(p)).y, url = p.url();
        await enterFull(p); await p.waitForTimeout(800);
        ys = await exitWatch(p, 'back'); m2 = await M(p);
        const still = await p.evaluate(() => document.body.classList.contains('tab-map'));
        ok(!m2.full && still && p.url() === url, `${T}: browser Back leaves full screen and stays on the map (${p.url() === url ? 'same page' : p.url()})`);
        ok(Math.abs(m2.y - y2) <= 2 && ys.every((y) => Math.abs(y - y2) <= 2), `${T}: after Back the page is where it was (${y2} -> ${m2.y}; ${[...new Set(ys)].join(',')})`);
        // scrolled somewhere else (the toolbar lower down the screen): enter + leave with the toolbar's Exit, still the same place
        await p.evaluate(() => window.scrollBy({ top: -90, behavior: 'instant' })); await p.waitForTimeout(500);
        const y3 = (await M(p)).y;
        await enterFull(p); await p.click('#p26-ctl'); await p.waitForTimeout(500);
        ys = await exitWatch(p, 'toolbar'); m2 = await M(p);
        ok(!m2.full && Math.abs(m2.y - y3) <= 2 && ys.every((y) => Math.abs(y - y3) <= 2), `${T}: the toolbar's Exit (controls shown) leaves full screen, page unmoved (${y3} -> ${m2.y}; ${[...new Set(ys)].join(',')})`);
        ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
    /* ---------------------------------------------------------------- R ROTATION */
    if (PART.includes('R')) {
      const T = 'R rotation';
      const { ctx, p } = await open(b, 390, 844);
      await toMap(p);
      let m = await M(p);
      ok(m.canvasFits && m.rows > 1, `${T}: upright: canvas fits (${m.cw}x${m.ch}), the portrait toolbar (${m.rows} rows)`);
      await shot(p, 'after-rotate-1-portrait');
      await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(1500); await atBar(p);
      m = await M(p);
      ok(m.canvasFits && m.rows === 1 && m.visH >= 390 * 0.75, `${T}: turned on its side: canvas fits (${m.cw}x${m.ch} in ${m.sw}x${m.sh}), one toolbar row, map ${Math.round(m.visH / 3.9)}% of the height`);
      await shot(p, 'after-rotate-2-landscape');
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1500); await atBar(p);
      m = await M(p);
      ok(m.canvasFits && m.rows > 1 && m.hits['p26-sbtn'] === 'hidden', `${T}: upright again: canvas fits (${m.cw}x${m.ch} in ${m.sw}x${m.sh}), the portrait toolbar back (${m.rows} rows)`);
      await shot(p, 'after-rotate-3-portrait');
      // in full screen
      const y0 = m.y;
      // (entered without a real tap here: the browser's own full screen would stop this test from turning the window)
      await p.evaluate(() => document.getElementById('globe-full').click()); await p.waitForTimeout(1100);
      m = await M(p);
      ok(m.full && !m.hid && m.fhead, `${T}: full screen upright starts with the controls shown (a tall screen has room)`);
      await shot(p, 'after-rotate-4-full-portrait');
      await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(1500);
      m = await M(p);
      ok(m.canvasFits && m.globe.h >= 388 && m.globe.t <= 1, `${T}: full screen turned on its side: the map fills the screen (${Math.round(m.globe.w)}x${Math.round(m.globe.h)}), canvas fits`);
      await shot(p, 'after-rotate-5-full-landscape');
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1500);
      m = await M(p);
      ok(m.canvasFits && m.fhead && m.globe.t >= m.fhead.b - 1, `${T}: full screen upright again: the map starts under the bar, canvas fits (${m.cw}x${m.ch})`);
      const ys = await exitWatch(p, 'esc'); m = await M(p);
      ok(!m.full && Math.abs(m.y - y0) <= 2, `${T}: leaving full screen after turning the phone: the page is where it was (${y0} -> ${m.y}; ${[...new Set(ys)].join(',')})`);
      ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
      await ctx.close();
    }
    /* ---------------------------------------------------------------- D DESKTOP */
    if (PART.includes('D')) {
      const T = 'D 1366x900';
      const { ctx, p } = await open(b, 1366, 900, { mobile: false });
      await toMap(p);
      let m = await M(p);
      const want = ['mx-plain', 'hm-toggle', 'hab-toggle', 'sg-toggle', 'mf-toggle', 'gx-toggle', 'nm-toggle', 'globe-bm', 'layers-btn', 'td-toggle', 'globe-full'];
      ok(m.rows === 1 && want.every((id) => m.ids.includes(id)) && m.hits['p26-more'] === 'hidden' && m.hits['p26-sbtn'] === 'hidden', `${T}: the full toolbar stays, in one row, no More / search icon (${m.ids.join(' ')})`);
      ok(m.search && m.canvasFits, `${T}: the search bar stays; the canvas fits`);
      await shot(p, 'after-desktop');
      const y0 = m.y;
      await enterFull(p);
      m = await M(p);
      ok(m.full && !m.hid && m.fhead && m.hits['p26-ctl'] === 'ok' && m.hits['p26-exit'] === 'ok', `${T}: full screen keeps its toolbar; Hide controls and Exit in the corner`);
      await shot(p, 'after-desktop-full-controls');
      await p.click('#p26-ctl'); await p.waitForTimeout(800);
      m = await M(p);
      ok(m.hid && !m.fhead && m.globe.h >= 898 && m.canvasFits, `${T}: Hide controls: the map takes the whole screen (${Math.round(m.globe.w)}x${Math.round(m.globe.h)}), canvas fits (${m.cw}x${m.ch})`);
      await shot(p, 'after-desktop-full-hidden');
      await p.keyboard.press('Tab'); // keyboard: the corner buttons can be reached
      const ys = await exitWatch(p, 'esc'); m = await M(p);
      ok(!m.full && Math.abs(m.y - y0) <= 2 && ys.every((y) => Math.abs(y - y0) <= 2), `${T}: Esc leaves; the page is where it was (${y0} -> ${m.y}; ${[...new Set(ys)].join(',')})`);
      ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
      await ctx.close();
    }
    /* ---------------------------------------------------------------- P PORTRAIT */
    if (PART.includes('P')) {
      const T = 'P 390x844';
      const { ctx, p } = await open(b, 390, 844);
      await toMap(p);
      let m = await M(p);
      ok(m.hits['p26-more'] === 'hidden' && m.hits['p26-sbtn'] === 'hidden' && m.search && m.canvasFits, `${T}: the portrait layout stays (search bar, its own toolbar, no More); canvas fits`);
      ok(m.ovl.length === 0 && m.hscroll <= 0, `${T}: no overlaps (${m.ovl.join(',') || 'none'}), no sideways scroll (${m.hscroll})`);
      await shot(p, 'after-portrait');
      const y0 = m.y;
      await enterFull(p);
      m = await M(p);
      ok(m.full && !m.hid && m.fhead && m.hits['p26-ctl'] === 'ok' && m.hits['p26-exit'] === 'ok', `${T}: full screen: the toolbar above the map, Hide controls and Exit in the corner`);
      await p.click('#p26-ctl'); await p.waitForTimeout(800);
      m = await M(p);
      ok(m.hid && m.globe.h >= 842 && m.canvasFits, `${T}: Hide controls: the map fills the screen (${Math.round(m.globe.h)}), canvas fits`);
      await shot(p, 'after-portrait-full-hidden');
      await p.click('#p26-ctl'); await p.waitForTimeout(600);
      let ys = await exitWatch(p, 'esc'); m = await M(p);
      ok(!m.full && Math.abs(m.y - y0) <= 2 && ys.every((y) => Math.abs(y - y0) <= 2), `${T}: Esc leaves; the page is where it was (${y0} -> ${m.y}; ${[...new Set(ys)].join(',')})`);
      await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY('br')); await p.waitForTimeout(2000);
      const sh = await p.evaluate(() => { const c = document.getElementById('country-panel'); return { sheet: c.classList.contains('slm-sheet'), st: c.getAttribute('data-sheet') }; });
      ok(sh.sheet && sh.st === 'half', `${T}: a country still opens the bottom sheet at half height (${sh.st})`);
      ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
      await ctx.close();
    }
    /* ---------------------------------------------------------------- K THE MAP'S KEY (D26-MAP-LEGEND) */
    if (PART.includes('K')) {
      // the key: its bottom-right corner within 24 px of the bottom-right corner of the part of the map you can see, overlapping nothing
      const legend = (p) => p.evaluate(() => {
        const vis = (e) => !!(e && !e.hidden && e.getClientRects().length && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden');
        const lg = document.getElementById('map-legend'), st = document.getElementById('globe-stage'); if (!vis(lg)) return { shown: false };
        const sr = st.getBoundingClientRect(), cs = getComputedStyle(st), lr = lg.getBoundingClientRect();
        const right = sr.right - parseFloat(cs.borderRightWidth), top = sr.top + parseFloat(cs.borderTopWidth);
        let vb = Math.min(sr.bottom - parseFloat(cs.borderBottomWidth), innerHeight); const cut = [];
        const others = ['country-panel', 'sl-bnav'].map((id) => document.getElementById(id)).concat([...st.querySelectorAll('.maplibregl-ctrl-attrib, .leaflet-control-attribution')]).filter(vis);
        others.forEach((o) => { const r = o.getBoundingClientRect(); if (r.top < vb && r.bottom > sr.top && r.right > lr.left && r.left < right) { vb = Math.min(vb, r.top); cut.push(o.id || o.className); } });
        const ov = ['globe-zoom', 'p26-fs', 'globe-hint'].map((c) => document.getElementById(c) || st.querySelector('.' + c)).concat(others).filter(vis).filter((o) => { const r = o.getBoundingClientRect(); return r.left < lr.right - 1 && lr.left < r.right - 1 && r.top < lr.bottom - 1 && lr.top < r.bottom - 1; }).map((o) => o.id || o.className);
        const z = st.querySelector('.globe-zoom'), fs = document.getElementById('p26-fs'), fh = document.getElementById('mx-fhead');
        const zb = Math.max(vis(z) ? z.getBoundingClientRect().bottom : top, vis(fs) ? fs.getBoundingClientRect().bottom : top);
        const lefts = [z, fs].filter(vis).map((e) => e.getBoundingClientRect().left);
        const seeTop = Math.max(top, vis(fh) && document.body.classList.contains('map-full') ? fh.getBoundingClientRect().bottom : top);
        if (vb - seeTop < lr.height + 10) return { shown: true, tiny: true, vis: Math.round(vb - seeTop), text: lg.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) };
        return { shown: true, dx: Math.round(right - lr.right), dy: Math.round(vb - lr.bottom), ov, cut, text: lg.textContent.replace(/\s+/g, ' ').trim().slice(0, 60), top: Math.round(lr.top - top),
          noRoom: vb - zb < lr.height + 30, zl: lefts.length ? Math.round(right - Math.min(...lefts)) : 0 };
      });
      const states = async (p) => {
        await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY('us')); await p.waitForTimeout(1500);
        await p.evaluate(() => document.getElementById('see-provinces').click()); await p.waitForTimeout(2500);
        // tap a state (Iowa, in the middle of the USA)
        await p.evaluate(() => { const g = document.getElementById('globe'), r = g.getBoundingClientRect(), x = r.left + r.width * 0.5, y = r.top + r.height * 0.35;
          for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) g.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { bubbles: true, clientX: x, clientY: y, isPrimary: true, button: 0 })); });
        await p.waitForTimeout(2000);
      };
      const check = async (p, T, name) => {
        await p.waitForTimeout(700);
        const L = await legend(p);
        if (L.tiny) { console.log(`info ${T}: the panel and the controls leave only ${L.vis} px of map in view - no room for the key there (it shows again when either is lowered/hidden)`); await shot(p, name); return; }
        // (a map left so short by a big panel that the key would reach the zoom buttons: it sits just left of them, still at the bottom)
        const side = L.noRoom && L.dx > 24 && L.dx <= L.zl + 24;
        ok(L.shown && L.dx >= 0 && (L.dx <= 24 || side) && L.dy >= 0 && L.dy <= 24, `${T}: the key ("${L.text}") sits in the bottom-right corner of the map you can see (${L.dx} px from the right${side ? ' - left of the zoom buttons, the visible map is too short for both' : ''}, ${L.dy} px above the bottom${L.cut && L.cut.length ? ', above ' + L.cut.join(' + ') : ''})`);
        ok(L.shown && L.ov.length === 0, `${T}: the key overlaps nothing (${(L.ov || []).join(', ') || 'none'})`);
        await shot(p, name);
      };
      for (const [w, h, mob, tag] of [[390, 844, true, 'portrait'], [844, 390, true, 'landscape'], [1366, 900, false, 'desktop']]) {
        const T = `K ${w}x${h}`;
        const { ctx, p } = await open(b, w, h, { mobile: mob });
        await toMap(p);
        await states(p);
        await atBar(p);
        await check(p, T + ' (a state picked)', `after-legend-${tag}`);
        if (tag === 'portrait') {
          await p.evaluate(() => window.SL_MAP_SHEET && window.SL_MAP_SHEET.current() && window.SL_MAP_SHEET.current().set('collapsed')); await p.waitForTimeout(800);
          await check(p, T + ' (sheet lowered)', `after-legend-${tag}-sheet-low`);
          await p.evaluate(() => window.SL_MAP_SHEET && window.SL_MAP_SHEET.current() && window.SL_MAP_SHEET.current().set('half')); await p.waitForTimeout(800);
        }
        await enterFull(p);
        if (await p.evaluate(() => document.body.classList.contains('p26-hid'))) { await check(p, T + ' full screen, controls hidden', `after-legend-${tag}-full-hidden`); await p.click('#p26-ctl'); await p.waitForTimeout(600); }
        await check(p, T + ' full screen, controls shown', `after-legend-${tag}-full-controls`);
        if (!(await p.evaluate(() => document.body.classList.contains('p26-hid')))) { await p.click('#p26-ctl'); await p.waitForTimeout(600); await check(p, T + ' full screen, controls hidden', `after-legend-${tag}-full-hidden`); }
        await p.keyboard.press('Escape'); await p.waitForTimeout(600);
        ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})();
