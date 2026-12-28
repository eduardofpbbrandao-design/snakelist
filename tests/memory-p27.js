// memory-p27 (P0, 27 Dec 2026, docs/requests/2026-12-27/02-p0-memory-remove-3d-map.md, docs/perf/memory-p27/README.md):
// deterministic memory checks - things that are true or false, not timings. Run on the built site:
//   python3 build-site.py; node tools/perf/ghserve.js <port> . &   PORT=<port> node tests/memory-p27.js
//   (or BASE=http://127.0.0.1:<port>/ PAGE=index.html; BASE=https://snakelist.com/ for the live site)
//  A STARTUP   phone 390x844: nothing heavy is fetched before it is asked for (3D viewer, three.js, the Cabin's room, the camera
//              recogniser, the map's geometry and place names, the 4096 px Blue Marble photo, the 3D map's library); no WebGL
//              context; the photos actually shown decode to less than the budget (measured: see README)
//  B SNOW      the snow lying on buttons/logo no longer makes new Path2D objects on every redraw (the idle leak); with reduced
//              motion nothing runs requestAnimationFrame once the page has settled
//  C VIEWER    models.json is downloaded once however many cards ask at the same time (the Sightings feed); the app's 3D snake panel opened and closed 6 times: after closing no WebGL context is alive, no 3D window is left
//              in the page, and DOM nodes / event listeners do not grow from the 2nd to the 4th close
//  D PAGE3D    a species page's Explore in 3D opened and closed 4 times: no WebGL context alive after closing, nodes stable
//  E CABIN     the Christmas Cabin's 3D room is let go after the Cabin is closed (XM_CABIN_FREE_MS shortens the wait for the
//              test): no WebGL context alive, XM.cabin.three() is null; opening it again builds it again
//  F LOOP      brief s12 loop (photo viewer, checklist, map open/close, quiz, home, 3D snake open/close) x6 in one page:
//              JS heap, DOM nodes, listeners and live canvas objects after a forced GC do not keep growing (loop 2 -> loop 6
//              within tolerances); the logo snowfall keeps no entry for a logo that has left the page
const { chromium } = require('playwright');
const BASE0 = process.env.BASE || ('http://127.0.0.1:' + (process.env.PORT || 9871) + '/');
const BASE = BASE0.replace(/\/?$/, '/');
const PAGE = process.env.PAGE != null ? process.env.PAGE : (/127\.0\.0\.1|localhost/.test(BASE) ? 'index.html' : '');
const LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
const PART = (process.env.PART || 'A,B,C,D,E,F').split(',');
const ARGS = ['--enable-precise-memory-info', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
// decoded bytes (w*h*4) of the <img>s with a box on screen at startup, phone 390x844 @3x. Before (live 7.19): see README; the hero
// photo, its Christmas hat and the small corner pictures. A budget, not a target: it fails if someone puts a big photo grid on start.
const IMG_BUDGET = 16 * 1048576;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function INSTR(skip) {
  skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
  const W = window; W.__mt = { gl: [], p2d: 0, raf: 0 };
  const gc0 = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type) { const c = gc0.apply(this, arguments); if (c && /webgl/.test(type) && !c.__mt) { c.__mt = 1; W.__mt.gl.push(new WeakRef(c)); } return c; };
  W.__mtGL = () => W.__mt.gl.filter((r) => { const c = r.deref(); return c && !c.isContextLost(); }).length;
  if (W.Path2D) { const P = W.Path2D; W.Path2D = function () { W.__mt.p2d++; return new P(...arguments); }; W.Path2D.prototype = P.prototype; }
  const R = W.requestAnimationFrame.bind(W); W.requestAnimationFrame = function (f) { return R(function (t) { W.__mt.raf++; return f(t); }); };
}
async function ctxFor(b, phone, extra) {
  const ctx = await b.newContext(Object.assign(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 900 } },
    { locale: 'en-GB', timezoneId: 'Europe/Lisbon', ignoreHTTPSErrors: true }, extra || {}));
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (!LOCAL && u.startsWith(BASE)) return r.continue(); return r.abort(); });
  await ctx.addInitScript(INSTR, SKIP);
  return ctx;
}
async function app(ctx, init) {
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.reqs = []; p.on('request', (r) => p.reqs.push(r.url()));
  if (init) await p.addInitScript(init);
  const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
  p.cdp = cdp;
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => !!(window.__introDone && document.querySelector('#grid .card')), null, { timeout: 180000, polling: 300 });
  return p;
}
async function metrics(p) {
  await p.cdp.send('Runtime.discardConsoleEntries').catch(() => {});
  for (let i = 0; i < 2; i++) { await p.cdp.send('HeapProfiler.collectGarbage'); await sleep(200); }
  const m = {}; for (const x of (await p.cdp.send('Performance.getMetrics')).metrics) m[x.name] = x.value;
  return { heap: m.JSHeapUsedSize / 1048576, nodes: m.Nodes, lis: m.JSEventListeners, gl: await p.evaluate(() => window.__mtGL()) };
}
// every canvas object still alive (after a forced GC), in the page or not: [all, detached, detached bigger than 64x64]
async function canvases(p) {
  await metrics(p);
  const pr = await p.cdp.send('Runtime.evaluate', { expression: 'HTMLCanvasElement.prototype' });
  const q = await p.cdp.send('Runtime.queryObjects', { prototypeObjectId: pr.result.objectId, objectGroup: 'mt' });
  const r = await p.cdp.send('Runtime.callFunctionOn', { objectId: q.objects.objectId, functionDeclaration: 'function(){var d=this.filter(function(c){return !c.isConnected;});return [this.length,d.length,d.filter(function(c){return c.width*c.height>4096;}).length];}', returnByValue: true });
  await p.cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'mt' });
  return r.result.value;
}
const tab = (p, id) => p.evaluate((id) => { const b = document.getElementById(id); if (b) b.click(); return !!b; }, id);
async function panel3d(p) {
  await p.evaluate(() => window.SL_3D.panel('crotalus-atrox', null, 'Western Diamond-backed Rattlesnake'));
  const got = await p.waitForFunction(() => !!document.querySelector('.sl3d-ov .sp3d-canvas'), null, { timeout: 120000 }).then(() => true, () => false);
  await sleep(1500); await p.evaluate(() => window.SL_3D.close()); await sleep(800);
  return got;
}

(async () => {
  const b = await chromium.launch({ args: ARGS });
  try {
    if (PART.includes('A') || PART.includes('B')) {
      const ctx = await ctxFor(b, true); const p = await app(ctx);
      await sleep(6000);
      if (PART.includes('A')) {
        const heavy = [/species\/3d\/viewer\.js/, /three\.module/, /christmas\/cabin3d\.js/, /tfjs\/tf\.min\.js/, /data\/camid2\//, /data\/geo\.js/, /data\/places\.js/, /vendor\/earth\/blue-marble/, /maplibre/i];
        const got = p.reqs.filter((u) => heavy.some((re) => re.test(u)));
        ok(got.length === 0, 'A startup fetches none of the heavy on-demand files' + (got.length ? ' - got ' + got.slice(0, 4).join(' ') : ''));
        const im = await p.evaluate(() => { let b = 0, n = 0; for (const i of document.images) { if (!i.complete || !i.naturalWidth) continue; const u = i.currentSrc || i.src; if (/\.svg(\?|$)|^data:image\/svg/.test(u)) continue; const r = i.getBoundingClientRect(); if (r.width > 0 && r.height > 0) { b += i.naturalWidth * i.naturalHeight * 4; n++; } } return { b, n }; });
        ok(im.b < IMG_BUDGET, `A photos shown at startup decode to ${(im.b / 1048576).toFixed(1)} MB (${im.n} images) < ${IMG_BUDGET / 1048576} MB`);
        const m = await metrics(p);
        ok(m.gl === 0, 'A no WebGL context alive at startup (' + m.gl + ')');
      }
      if (PART.includes('B')) {
        // the snow piles redraw while snow falls on them; count Path2D objects made over 5 s
        const sims = await p.evaluate(() => !!document.querySelector('canvas[class*="xm-sim"]'));
        const p0 = await p.evaluate(() => window.__mt.p2d); await sleep(5000); const p1 = await p.evaluate(() => window.__mt.p2d);
        ok(p1 - p0 <= 2, `B idle: ${p1 - p0} new Path2D objects in 5 s (was 2 per pile redraw, up to 20 redraws a second per pile)` + (sims ? '' : ' (no snow piles on this page today)'));
        await p.close();
        const ctx2 = await ctxFor(b, true, { reducedMotion: 'reduce' }); const q = await app(ctx2); await sleep(12000);
        const r0 = await q.evaluate(() => window.__mt.raf); await sleep(5000); const r1 = await q.evaluate(() => window.__mt.raf);
        ok((r1 - r0) / 5 < 3, `B reduced motion: ${((r1 - r0) / 5).toFixed(1)} animation-frame callbacks a second once settled (< 3)`);
        ok(q.errs.length === 0, 'B no page errors' + (q.errs.length ? ': ' + q.errs[0] : ''));
        await ctx2.close();
      }
      await ctx.close();
    }
    if (PART.includes('C')) {
      const ctx = await ctxFor(b, false); const p = await app(ctx); await sleep(3000);
      const has = await p.evaluate(() => !!(window.SL_3D && window.SL_3D.panel));
      ok(has, 'C the app has its 3D snake panel (window.SL_3D)');
      // (the Sightings feed asks whether each card's snake has a model, all at once): one download of models.json, not one each
      const n0 = p.reqs.filter((u) => /species\/3d\/models\.json/.test(u)).length;
      await p.evaluate(() => Promise.all(['Natrix natrix', 'Vipera berus', 'Crotalus atrox', 'Naja naja', 'Python regius', 'Boa constrictor', 'Coronella austriaca', 'Zamenis longissimus'].map((s) => window.SL_3D_FOR ? window.SL_3D_FOR(s) : null)));
      const n1 = p.reqs.filter((u) => /species\/3d\/models\.json/.test(u)).length;
      ok(n1 - n0 <= 1, `C 8 simultaneous "has it a 3D model?" questions download models.json ${n1 - n0} time(s) (was once per question)`);
      if (has) {
        const ms = [];
        for (let i = 0; i < 6; i++) { const got = await panel3d(p); if (i === 0) ok(got, 'C the 3D snake opens (a canvas)'); ms.push(await metrics(p)); }
        ok(ms.every((m) => m.gl === 0), 'C no WebGL context alive after each close (' + ms.map((m) => m.gl).join(',') + ')');
        ok(await p.evaluate(() => !document.querySelector('.sl3d-ov')), 'C no 3D window left in the page');
        // (3rd -> 6th close: the first opens also meet one-off work of a page that has just loaded)
        ok(ms[5].nodes - ms[2].nodes <= 150, `C DOM nodes 3rd -> 6th close: ${ms[2].nodes} -> ${ms[5].nodes} (no growth beyond 150)`);
        ok(ms[5].lis - ms[2].lis <= 6, `C event listeners 3rd -> 6th close: ${ms[2].lis} -> ${ms[5].lis} (was +13 per open)`);
        ok(p.errs.length === 0, 'C no page errors' + (p.errs.length ? ': ' + p.errs[0] : ''));
      }
      await ctx.close();
    }
    if (PART.includes('D')) {
      const ctx = await ctxFor(b, false); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
      const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable'); p.cdp = cdp;
      await p.goto(BASE + 'species/western-diamond-backed-rattlesnake-crotalus-atrox' + (LOCAL ? '.html' : ''), { waitUntil: 'load', timeout: 120000 }); await sleep(2000);
      const ms = [];
      for (let i = 0; i < 4; i++) {
        await p.click('.sp-realbtn', { timeout: 15000 });
        const got = await p.waitForFunction(() => !!document.querySelector('.sp-rl .sp3d-canvas'), null, { timeout: 120000 }).then(() => true, () => false);
        if (i === 0) ok(got, 'D Explore in 3D opens on the species page');
        await sleep(2500); await p.waitForSelector('.sp-rl-x', { timeout: 60000 }); await p.evaluate(() => document.querySelector('.sp-rl-x').click()); await sleep(1500);
        ms.push(await metrics(p));
      }
      ok(ms.every((m) => m.gl === 0), 'D no WebGL context alive after each close (' + ms.map((m) => m.gl).join(',') + ')');
      ok(ms[3].nodes - ms[0].nodes <= 20, `D DOM nodes 1st -> 4th close: ${ms[0].nodes} -> ${ms[3].nodes}`);
      ok(p.errs.length === 0, 'D no page errors' + (p.errs.length ? ': ' + p.errs[0] : ''));
      await ctx.close();
    }
    if (PART.includes('E')) {
      const ctx = await ctxFor(b, false);
      const p = await app(ctx, () => { window.XM_CABIN_FREE_MS = 1500; window.XM_CABIN_QUALITY = 0; window.XM_CABIN_STEP = 150; window.XM_CABIN_3D = 1; });
      await sleep(2000);
      const has = await p.evaluate(() => !!document.getElementById('tab-cabin') && !!(window.XM && XM.cabin));
      if (!has) ok(true, 'E (no Christmas Cabin on the site today - skipped)');
      else {
        await tab(p, 'tab-cabin');
        const built = await p.waitForFunction(() => !!(XM.cabin.three && XM.cabin.three()), null, { timeout: 150000 }).then(() => true, () => false);
        ok(built, 'E the Cabin\'s 3D room is built when the Cabin opens');
        await sleep(3000);
        const open = await metrics(p);
        ok(open.gl >= 1, 'E ... with its WebGL context (' + open.gl + ')');
        await tab(p, 'tab-guide'); await sleep(2500);
        const closed = await metrics(p); const cv = await canvases(p);
        ok(cv[2] <= 6, `E closed: the room's texture canvases are let go too (${cv[2]} detached canvases bigger than 64x64 alive; was over 80)`);
        ok(closed.gl === 0 && await p.evaluate(() => !XM.cabin.three()), `E closed: the room is let go (WebGL contexts ${closed.gl}, three() ${await p.evaluate(() => !!XM.cabin.three())})`);
        await tab(p, 'tab-cabin');
        const again = await p.waitForFunction(() => !!(XM.cabin.three && XM.cabin.three()), null, { timeout: 150000 }).then(() => true, () => false);
        ok(again, 'E opening the Cabin again builds the room again');
        ok(await p.evaluate(() => !document.getElementById('xm-cabin').querySelector('.xc-intro, .xc-entrance:not([hidden])')), 'E ... without the entrance again');
        await tab(p, 'tab-guide');
        // (a room closed while it is still being made is let go once it is ready - on a software renderer that can take a while: allow up to 60 s)
        let gl2 = 1; for (let k = 0; k < 60 && gl2; k++) { await sleep(1000); gl2 = (await metrics(p)).gl; }
        ok(gl2 === 0, 'E closed again: no WebGL context alive (within 60 s)');
        ok(p.errs.length === 0, 'E no page errors' + (p.errs.length ? ': ' + p.errs[0] : ''));
      }
      await ctx.close();
    }
    if (PART.includes('F')) {
      const ctx = await ctxFor(b, true); const p = await app(ctx); await sleep(3000);
      const ms = [], cvs = [];
      for (let i = 1; i <= 6; i++) {
        await tab(p, 'tab-guide'); await sleep(500);
        await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent)[2]; if (c) window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 150); }); await sleep(1200);
        const pt = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].find((c) => { const r = c.getBoundingClientRect(); return c.offsetParent && r.top > 0 && r.bottom < innerHeight; }); if (!c) return null; const r = c.getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.width / (window.SL_PHOTO_AR || 2.5) / 2]; });
        if (pt) { await p.mouse.click(pt[0], pt[1]); await sleep(1200); await p.evaluate(() => { const x = document.querySelector('.photo-lightbox .pl-close'); if (x) x.click(); }); await p.keyboard.press('Escape').catch(() => {}); await sleep(600); }
        await p.mouse.wheel(0, 3000); await sleep(600);
        await tab(p, 'tab-map'); await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 }).catch(() => {}); await sleep(2000);
        await tab(p, 'tab-guide'); await sleep(800);
        await tab(p, 'tab-quiz'); await sleep(2000);
        await tab(p, 'tab-guide'); await p.evaluate(() => window.scrollTo(0, 0)); await sleep(1000);
        if (await p.evaluate(() => !!(window.SL_3D && window.SL_3D.panel))) await panel3d(p);
        ms.push(await metrics(p)); cvs.push(await canvases(p));
        console.log(`   loop ${i}: heap ${ms[i - 1].heap.toFixed(1)} MB, nodes ${ms[i - 1].nodes}, listeners ${ms[i - 1].lis}, WebGL ${ms[i - 1].gl}`);
      }
      ok(ms[5].heap - ms[1].heap < 4, `F JS heap loop 2 -> 6: ${ms[1].heap.toFixed(1)} -> ${ms[5].heap.toFixed(1)} MB (< +4 MB)`);
      ok(ms[5].nodes - ms[1].nodes < 600, `F DOM nodes loop 2 -> 6: ${ms[1].nodes} -> ${ms[5].nodes} (< +600)`);
      ok(ms[5].lis - ms[1].lis < 20, `F listeners loop 2 -> 6: ${ms[1].lis} -> ${ms[5].lis} (< +20)`);
      ok(ms.every((m) => m.gl === 0), 'F no WebGL context alive after each loop');
      // (the snow lying on a logo the page has drawn again used to keep its 4 canvases for ever - +2-4 each loop)
      ok(cvs[5][0] - cvs[1][0] <= 2, `F canvases alive loop 2 -> 6: ${cvs[1][0]} -> ${cvs[5][0]} (detached ${cvs[1][1]} -> ${cvs[5][1]}; no growth)`);
      ok(await p.evaluate(() => !window.XM || !XM.snowSim || XM.snowSim.list().length <= document.querySelectorAll('.xm-simon').length + 1), 'F the logo snowfall list holds only logos still on the page');
      ok(p.errs.length === 0, 'F no page errors' + (p.errs.length ? ': ' + p.errs[0] : ''));
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + e.message.slice(0, 200)); }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})();
