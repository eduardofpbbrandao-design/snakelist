// Run: python3 build-site.py, serve the repo, then PORT=<port> node tests/map-v704.js [screenshot-dir]
// v7.04 map (Eduardo, 12 Dec 2026):
//  - "in map it is very glitchy to move around when clicking down, fix this": while the map is only moved (same zoom), the
//    picture on the canvas is slid and only the new edge is drawn; nothing else on the page is written or measured on each
//    frame of a drag (the tips' "hidden", the sightings pins' box - each woke three observers that laid out the page);
//  - "the panel to choose stuff in map like plain filters etc should be on top of map never inside the map": full screen has
//    a bar ABOVE the map with the search, the toolbar and the search's buttons; in the page the toolbar is its own card;
//  - the white "Choose a smaller area..." button looks like SnakeList's buttons (light and dark) before the Places script loads;
//  - a sighting's card / the species box offer "See more info" and, for a snake with a 3D model, "Explore in 3D".
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://localhost:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
async function open(browser, o) {
  const ctx = await browser.newContext(o.phone ? { ...devices['iPhone 13'], viewport: { width: o.w || 390, height: 844 } } : { viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  await p.goto(BASE + PAGE + (o.home ? '' : '?tab=map'), { waitUntil: 'load', timeout: 120000 });
  if (!o.home) await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 });
  if (o.theme) await p.evaluate(t => { document.documentElement.setAttribute('data-sl-theme', t); if (window.rebuildMapTexture) window.rebuildMapTexture(); }, o.theme);
  await p.waitForTimeout(1500);
  return { ctx, p, errs };
}
// a drag on the map (mouse, or one finger on a phone), held at the end; returns the canvas box
async function drag(p, ctx, phone, steps) {
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const b = document.getElementById('globe').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
  const cx = Math.round(r[0] + r[2] / 2), cy = Math.round(r[1] + r[3] / 2), cdp = phone ? await ctx.newCDPSession(p) : null;
  if (phone) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] });
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - i * 4, y: cy - i * 3 }] }); await p.waitForTimeout(20); }
  } else {
    await p.mouse.move(cx, cy); await p.mouse.down();
    for (let i = 1; i <= steps; i++) { await p.mouse.move(cx - i * 9, cy - i * 5); await p.waitForTimeout(20); }
  }
  return { r, end: async () => { if (phone) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await p.mouse.up(); } };
}
const samePixels = (p, a, c) => p.evaluate(async ([A, C]) => {
  const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
  const ia = await load(A), ic = await load(C), w = ia.width, h = ia.height;
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
  g.drawImage(ia, 0, 0); const da = g.getImageData(0, 0, w, h).data; g.drawImage(ic, 0, 0); const dc = g.getImageData(0, 0, w, h).data;
  let bad = 0; for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - dc[i]) + Math.abs(da[i + 1] - dc[i + 1]) + Math.abs(da[i + 2] - dc[i + 2]) > 60) bad++;
  return bad / (w * h) * 100;
}, [a.toString('base64'), c.toString('base64')]);

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  // ---- 1. dragging: slid, not redrawn; the slid picture is the same as the full drawing; no page writes per frame ----
  for (const phone of [false, true]) {
    const L = phone ? 'phone' : 'desktop';
    const { ctx, p, errs } = await open(browser, { phone });
    for (let i = 0; i < 3; i++) { await p.click('#globe-in'); await p.waitForTimeout(450); }
    await p.waitForTimeout(1000);
    await p.evaluate(() => {
      window.__mut = 0; window.__mk = {}; window.__mo = new MutationObserver(l => l.forEach(m => { if (m.target.id === 'globe') return; window.__mut++;
        const k = (m.target.id || m.target.className || m.target.nodeName) + ':' + (m.attributeName || m.type); window.__mk[k] = (window.__mk[k] || 0) + 1; }));
      window.__mo.observe(document.getElementById('heat-panel'), { subtree: true, attributes: true, childList: true });
      window.__slid0 = window.SL_MAP_SLID || 0;
    });
    const d = await drag(p, ctx, phone, 30);
    await p.waitForTimeout(300);
    const clip = { x: d.r[0], y: d.r[1], width: d.r[2], height: d.r[3] };
    const mid = await p.screenshot({ clip });
    const st = await p.evaluate(() => { window.__mo.disconnect(); return { slid: (window.SL_MAP_SLID || 0) - window.__slid0, mut: window.__mut, mk: window.__mk }; });
    await d.end(); await p.mouse.move(2, 2); await p.waitForTimeout(700);
    const fin = await p.screenshot({ clip });
    const diff = await samePixels(p, mid, fin);
    ok(st.slid >= 20, `${L}: a drag slides the map picture instead of drawing it all again (${st.slid} of 30 frames)`);
    ok(diff < 1, `${L}: what shows mid-drag is the same as the full drawing after letting go (${diff.toFixed(2)}% of pixels differ)`);
    // (a few timed writes, e.g. the search boxes' placeholder styles, are fine: what made the drag glitchy was a write on EVERY frame)
    const most = Math.max(0, ...Object.values(st.mk));
    ok(most <= 5, `${L}: nothing in the map's panel is written on every frame of a drag (busiest: ${most} writes in 30 frames; before, the tips and pins wrote "hidden" on each) ${JSON.stringify(st.mk)}`);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/v704-drag-${L}.png`, clip });
    ok(errs.length === 0, `${L}: no page errors ${errs.join(' | ')}`);
    await ctx.close();
  }
  // ---- 2. the toolbar above the map: in the page and in full screen ----
  for (const o of [{ n: 'desktop' }, { n: 'phone 390', phone: true }, { n: 'phone 320', phone: true, w: 320 }]) {
    const { ctx, p, errs } = await open(browser, o);
    const N = await p.evaluate(() => { const b = document.getElementById('mx-bar').getBoundingClientRect(), s = document.getElementById('globe-stage').getBoundingClientRect(); return { gap: Math.round(s.top - b.bottom) }; });
    ok(N.gap >= 4, `${o.n}: the toolbar is its own card above the map (gap ${N.gap} px)`);
    await p.evaluate(() => document.getElementById('globe-full').scrollIntoView({ block: 'nearest', inline: 'center' }));
    await p.click('#globe-full'); await p.waitForTimeout(1200);
    await p.fill('#heat-search', 'Brazil'); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
    const F = await p.evaluate(() => {
      const r = id => { const e = typeof id === 'string' ? document.querySelector(id) : id; return e ? e.getBoundingClientRect() : null; };
      const cv = r('#globe'), bar = r('#mx-bar'), se = r('.heat-search'), bt = r('#globe-btns'), ex = r('#globe-full');
      const vis = [...document.querySelectorAll('#globe-btns > button')].filter(b => !b.hidden && b.offsetParent);
      return { barAbove: bar.bottom <= cv.top + 1, searchAbove: se.bottom <= cv.top + 1, btnsAbove: !bt.height || bt.bottom <= cv.top + 1, n: vis.length,
        canvasToBottom: Math.abs(cv.bottom - innerHeight) <= 2, exit: ex.width > 0 && ex.top >= 0 && ex.bottom <= cv.top + 1 && ex.left >= 0 && ex.right <= innerWidth,
        sideways: document.documentElement.scrollWidth > innerWidth + 1, head: Math.round(document.getElementById('mx-fhead').getBoundingClientRect().height) };
    });
    ok(F.barAbove && F.searchAbove && F.btnsAbove, `${o.n}, full screen: the search, the toolbar and the search's buttons are above the map, not over it ${JSON.stringify(F)}`);
    ok(F.canvasToBottom && F.exit && !F.sideways, `${o.n}, full screen: the map fills the rest of the screen; Exit in sight; no sideways scroll`);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/v704-full-${o.n.replace(' ', '')}.png` });
    // every button of the search's row can be reached and pressed (See states)
    const st = await p.$('#see-provinces:not([hidden]), #see-search-states:not([hidden])');
    if (st) { await st.scrollIntoViewIfNeeded(); await st.click(); await p.waitForTimeout(1200); }
    ok(!!st && await p.evaluate(() => /Hide|See/.test(document.getElementById('see-provinces').textContent)), `${o.n}, full screen: See states can be pressed`);
    await p.click('#globe-full'); await p.waitForTimeout(900);
    const back = await p.evaluate(() => ({ bar: document.getElementById('mx-bar').nextElementSibling === document.getElementById('globe-row'), head: document.getElementById('mx-fhead').hidden,
      search: !!document.querySelector('#heat-panel > .heat-search'), stageTop: document.getElementById('globe-stage').classList.contains('full') }));
    ok(back.bar && back.head && back.search && !back.stageTop, `${o.n}: leaving full screen puts everything back ${JSON.stringify(back)}`);
    ok(errs.length === 0, `${o.n}: no page errors ${errs.join(' | ')}`);
    await ctx.close();
  }
  // ---- 3. "Choose a smaller area..." looks like SnakeList (before the Places script's own stylesheet loads) ----
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await open(browser, { home: true, theme });
    await p.waitForTimeout(800);
    const s = await p.evaluate(() => { const b = document.getElementById('gx-pickbtn'), c = getComputedStyle(b); return { font: c.fontFamily, rad: c.borderTopLeftRadius, style: c.borderTopStyle, bg: c.backgroundColor, color: c.color, css: !!document.querySelector('link[href*="explorer.css"]') }; });
    ok(/Inter/.test(s.font) && s.rad === '10px' && s.style === 'solid' && s.bg !== 'rgb(239, 239, 239)', `${theme}: "Choose a smaller area..." is a SnakeList button, not the browser's grey one ${JSON.stringify(s)}`);
    await ctx.close();
  }
  // ---- 4. 3D for other cards: the model's id from a scientific name ----
  {
    const { ctx, p } = await open(browser, {});
    const r = await p.evaluate(() => Promise.all([window.SL_3D_FOR('Natrix maura'), window.SL_3D_FOR('Nonexistent snake')]));
    ok(r[0] === 'natrix-maura' && r[1] === null, 'a snake with a 3D model is found for "Explore in 3D" (and one without is not) ' + JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
