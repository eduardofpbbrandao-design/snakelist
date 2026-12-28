// P0 memory benchmark (27 Dec 2026, docs/requests/2026-12-27/02-p0-memory-remove-3d-map.md s1, s9, s12).
// Repeatable: the same scenarios, the same readings, before and after a change.
//   BASE=https://snakelist.com/ node --max-old-space-size=8000 tools/perf/memory-bench.js out.json
//   node tools/perf/ghserve.js 9871 . &   BASE=http://127.0.0.1:9871/ PAGE=index.html node ... tools/perf/memory-bench.js out.json
// Env: SCEN=load,idle,scroll,map,map3d,species,photo,model3d,cabin,tabs,sections,loop,firstvisit (default: all)
//      PROFILES=phone,desktop (default both)   QUICK=1 (idle 60 s instead of 300 s, loop 4x instead of 10x)
//      LOOPS=<n>  IDLE=<seconds>  EXT=1 (let the page reach outside hosts - iNaturalist, fonts, map tiles; default: blocked,
//      like the other SnakeList tests, so live and local runs are comparable)  SNAP=0 (no heap snapshots)
// Each scenario runs in a FRESH browser, so the process readings belong to that scenario only.
// Readings (each `snap`):
//  - JS heap used/total (CDP Runtime.getHeapUsage + Performance.getMetrics), DOM nodes, JS event listeners, documents, frames,
//    layout objects (Performance.getMetrics). By default after a forced GC (HeapProfiler.collectGarbage) - "retained" memory.
//  - process memory: Pss/Rss of the renderer(s), the GPU process and the browser process (SystemInfo.getProcessInfo pids,
//    /proc/<pid>/smaps_rollup). Headless Chromium draws WebGL with SwiftShader (software), so GPU memory appears as GPU-process RAM.
//  - decoded image bytes: sum of naturalWidth*naturalHeight*4 over loaded <img> (+ CSS background images found in computed
//    styles, measured after the memory reading). This is what the images WOULD take decoded; Chrome may drop decoded copies
//    of offscreen images, so it is an upper bound of image memory, plus counts in/out of the viewport.
//  - canvases (2D pixel bytes), WebGL contexts alive (getContext instrumented, WeakRefs, not lost), <video> elements.
//  - requestAnimationFrame callbacks per second over 2 s, by caller; active setInterval timers, by caller.
//  - network bytes by resource type since the page opened, and the largest responses.
//  - optional heap snapshot (HeapProfiler.takeHeapSnapshot) summarised by constructor (self size), detached DOM nodes.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = (process.env.BASE || 'https://snakelist.com/').replace(/\/?$/, '/');
const PAGE = process.env.PAGE || '';
const OUT = process.argv[2] || 'memory-bench.json';
const QUICK = !!process.env.QUICK;
const IDLE = +(process.env.IDLE || (QUICK ? 60 : 300));
const LOOPS = +(process.env.LOOPS || (QUICK ? 4 : 10));
const EXT = process.env.EXT === '1';
const DO_SNAP = process.env.SNAP !== '0';
const SCEN = (process.env.SCEN || 'load,idle,scroll,map,map3d,species,photo,model3d,cabin,tabs,sections,loop,firstvisit').split(',');
const PROFILES = (process.env.PROFILES || 'phone,desktop').split(',');
const LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const SPECIES = ['western-diamond-backed-rattlesnake-crotalus-atrox', 'green-anaconda-eunectes-murinus', 'king-cobra-ophiophagus-hannah', 'grass-snake-natrix-natrix'];
const MODEL_SP = SPECIES[0], MODEL_ID = 'crotalus-atrox';
const ARGS = ['--enable-precise-memory-info', '--js-flags=--expose-gc', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MB = (b) => Math.round(b / 1048576 * 10) / 10;
const spUrl = (s) => BASE + 'species/' + s + (LOCAL ? '.html' : '');
const appUrl = (q) => BASE + PAGE + (q || process.env.QS || '');

// ---- in-page instrumentation (before any page script) ----
function INSTR(skip) {
  if (skip) { skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); }
  const W = window; W.__mb = { raf: {}, intv: new Map(), gl: [], c2d: 0 };
  const where = () => { const s = (new Error().stack || '').split('\n')[3] || ''; return s.replace(/^\s*at\s*/, '').replace(/\?[^:)]*/, '').replace(/https?:\/\/[^/]+\//, '').slice(0, 110); };
  const R = W.requestAnimationFrame.bind(W);
  W.requestAnimationFrame = function (f) { const w = where(); return R(function (t) { W.__mb.raf[w] = (W.__mb.raf[w] || 0) + 1; return f(t); }); };
  const SI = W.setInterval.bind(W), CI = W.clearInterval.bind(W);
  W.setInterval = function (f, ms) { const id = SI.apply(W, arguments); W.__mb.intv.set(id, where() + ' @' + ms + 'ms'); return id; };
  W.clearInterval = function (id) { W.__mb.intv.delete(id); return CI(id); };
  const gc0 = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type) {
    const c = gc0.apply(this, arguments);
    if (c && /webgl/.test(type) && !c.__mbt) { c.__mbt = 1; W.__mb.gl.push({ r: new WeakRef(c), cv: new WeakRef(this), w: where(), t: type }); }
    return c;
  };
}
async function pageInfo(p, cssBg) {
  return p.evaluate(async (cssBg) => {
    const vh = innerHeight, vw = innerWidth;
    const imgs = [...document.images].filter((i) => i.complete && i.naturalWidth > 0);
    let bytes = 0, inView = 0, inBytes = 0, svg = 0, shown = 0, shownBytes = 0; const list = [];
    for (const i of imgs) {
      const u = i.currentSrc || i.src; if (/\.svg(\?|$)|^data:image\/svg/.test(u)) { svg++; continue; }
      const b = i.naturalWidth * i.naturalHeight * 4; bytes += b;
      const r = i.getBoundingClientRect(); const vis = r.width > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
      if (vis) { inView++; inBytes += b; }
      if (r.width > 0 && r.height > 0) { shown++; shownBytes += b; }
      list.push([b, i.naturalWidth + 'x' + i.naturalHeight, (u.startsWith('data:') ? 'data:' + u.length : u.replace(/^https?:\/\/[^/]+\//, '')).slice(0, 120), vis ? 'in' : (i.isConnected ? 'off' : 'detached'), i.loading || '']);
    }
    list.sort((a, b) => b[0] - a[0]);
    const pending = [...document.images].filter((i) => !i.complete).length;
    let bg = null;
    if (cssBg) { // CSS background images (decoded size measured by loading each once more from cache)
      const urls = new Set();
      for (const el of document.querySelectorAll('*')) { if (!el.getClientRects().length) continue; const b = getComputedStyle(el).backgroundImage; if (b && b !== 'none') for (const m of b.matchAll(/url\("?([^")]+)"?\)/g)) if (!/^data:image\/svg|\.svg(\?|$)/.test(m[1])) urls.add(m[1]); }
      let tot = 0; const bl = [];
      await Promise.all([...urls].slice(0, 400).map((u) => new Promise((res) => { const im = new Image(); im.onload = () => { const b = im.naturalWidth * im.naturalHeight * 4; tot += b; bl.push([b, im.naturalWidth + 'x' + im.naturalHeight, u.replace(/^https?:\/\/[^/]+\//, '').slice(0, 100)]); res(); }; im.onerror = () => res(); im.src = u; setTimeout(res, 8000); })));
      bl.sort((a, b) => b[0] - a[0]); bg = { count: urls.size, bytes: tot, top: bl.slice(0, 8) };
    }
    const canv = [...document.querySelectorAll('canvas')];
    const W = window.__mb || { gl: [], raf: {}, intv: new Map() };
    const glLive = W.gl.filter((g) => { const c = g.r.deref(); return c && !c.isContextLost(); });
    const vids = [...document.querySelectorAll('video')].map((v) => ({ preload: v.preload, src: (v.currentSrc || '').replace(/^https?:\/\/[^/]+\//, '').slice(0, 80), ready: v.readyState, w: v.videoWidth, h: v.videoHeight, connected: v.isConnected }));
    // rAF callbacks per second over 2 s
    const a = Object.assign({}, W.raf); await new Promise((r) => setTimeout(r, 2000));
    const raf = {}; let rafTot = 0; for (const k in W.raf) { const d = (W.raf[k] - (a[k] || 0)) / 2; if (d > 0) { raf[k] = d; rafTot += d; } }
    const iv = {}; for (const v of W.intv.values()) iv[v] = (iv[v] || 0) + 1;
    return {
      img: { loaded: imgs.length, shown, shownBytes, svg, pending, total: document.images.length, decodedBytes: bytes, inView, inViewBytes: inBytes, top: list.slice(0, 12) }, bg,
      canvases: canv.length, canvas2dBytes: canv.reduce((s, c) => s + c.width * c.height * 4, 0), canvTop: canv.map((c) => [c.width + 'x' + c.height, (c.className || c.id || c.parentElement && c.parentElement.className || '').toString().slice(0, 40)]).slice(0, 10),
      webgl: { created: W.gl.length, live: glLive.length, liveInDom: glLive.filter((g) => { const c = g.cv.deref(); return c && c.isConnected; }).length, who: glLive.map((g) => g.t + ' ' + g.w).slice(0, 8) },
      videos: vids, rafPerSec: Math.round(rafTot), raf, intervals: W.intv.size, intervalBy: iv,
      hidden: document.hidden, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, url: location.pathname + location.search + location.hash
    };
  }, cssBg);
}
function readProc(pid) {
  try {
    const t = fs.readFileSync('/proc/' + pid + '/smaps_rollup', 'utf8');
    const g = (k) => { const m = t.match(new RegExp('^' + k + ':\\s+(\\d+) kB', 'm')); return m ? +m[1] * 1024 : 0; };
    return { rss: g('Rss'), pss: g('Pss'), anon: g('Anonymous'), swap: g('Swap') };
  } catch (e) { return null; }
}
async function procs(bcdp) {
  const r = await bcdp.send('SystemInfo.getProcessInfo');
  const out = { renderer: [], gpu: [], browser: [], other: [] };
  for (const pi of r.processInfo) {
    const m = readProc(pi.id); if (!m) continue;
    const k = /renderer/i.test(pi.type) ? 'renderer' : /gpu/i.test(pi.type) ? 'gpu' : /browser/i.test(pi.type) ? 'browser' : 'other';
    out[k].push(Object.assign({ pid: pi.id, type: pi.type }, m));
  }
  const sum = (a, f) => a.reduce((s, x) => s + x[f], 0);
  return {
    rendererPssMax: Math.max(0, ...out.renderer.map((x) => x.pss)), rendererPss: sum(out.renderer, 'pss'), rendererRss: sum(out.renderer, 'rss'), renderers: out.renderer.length,
    gpuPss: sum(out.gpu, 'pss'), gpuRss: sum(out.gpu, 'rss'), browserPss: sum(out.browser, 'pss'), otherPss: sum(out.other, 'pss'),
    totalPss: sum(out.renderer, 'pss') + sum(out.gpu, 'pss') + sum(out.browser, 'pss') + sum(out.other, 'pss'), detail: out
  };
}
async function heapSummary(cdp) {
  const chunks = []; const h = (e) => chunks.push(e.chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', h);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', h);
  let snap; try { snap = JSON.parse(chunks.join('')); } catch (e) { return { error: 'snapshot too large to parse: ' + e.message }; }
  chunks.length = 0;
  const meta = snap.snapshot.meta, nf = meta.node_fields, NF = nf.length, types = meta.node_types[0];
  const iT = nf.indexOf('type'), iN = nf.indexOf('name'), iS = nf.indexOf('self_size'), iD = nf.indexOf('detachedness');
  const nodes = snap.nodes, strs = snap.strings, agg = new Map(); let total = 0, detached = 0, detachedBytes = 0;
  for (let i = 0; i < nodes.length; i += NF) {
    const ty = types[nodes[i + iT]], sz = nodes[i + iS]; total += sz;
    let key;
    if (ty === 'object' || ty === 'native' || ty === 'closure') key = ty + ':' + String(strs[nodes[i + iN]]).slice(0, 60);
    else key = '(' + ty + ')';
    const a = agg.get(key) || [0, 0]; a[0] += sz; a[1]++; agg.set(key, a);
    if (iD >= 0 && nodes[i + iD] === 2) { detached++; detachedBytes += sz; }
  }
  const top = [...agg.entries()].sort((a, b) => b[1][0] - a[1][0]).slice(0, 25).map(([k, v]) => [k, MB(v[0]), v[1]]);
  return { totalMB: MB(total), nodes: nodes.length / NF, detachedNodes: detached, detachedMB: MB(detachedBytes), topBySelfSizeMB: top };
}

// Chromium's own memory accounting (memory-infra), per process: top allocators (malloc, partition_alloc = DOM/strings,
// blink_gc = DOM objects, v8 = JS, cc = compositor image decode cache + raster tiles, canvas, gpu, skia, web_cache = decoded
// resources, discardable). Effective sizes in MB.
async function memDump(browser) {
  const s = await browser.newBrowserCDPSession();
  try {
    await s.send('Tracing.start', { traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], memoryDumpConfig: { triggers: [] } }, transferMode: 'ReturnAsStream' });
    await s.send('Tracing.requestMemoryDump', { deterministic: true, levelOfDetail: 'detailed' });
    const done = new Promise((res) => s.once('Tracing.tracingComplete', res));
    await s.send('Tracing.end'); const { stream } = await done;
    let txt = ''; for (;;) { const c = await s.send('IO.read', { handle: stream, size: 1 << 22 }); txt += c.base64Encoded ? Buffer.from(c.data, 'base64').toString() : c.data; if (c.eof) break; }
    await s.send('IO.close', { handle: stream });
    const j = JSON.parse(txt); const ev = j.traceEvents || j; const names = {};
    for (const e of ev) if (e.ph === 'M' && e.name === 'process_name') names[e.pid] = e.args.name;
    const out = {};
    for (const e of ev) {
      if (e.ph !== 'v' || !e.args || !e.args.dumps || !e.args.dumps.allocators) continue;
      const a = e.args.dumps.allocators, o = {};
      for (const k in a) {
        const at = a[k].attrs || {}, v = at.effective_size || at.size; if (!v) continue;
        const d = k.split('/').length, n = Math.round(parseInt(v.value, 16) / 104857.6) / 10;
        if (n >= 0.5 && (d === 1 || (d === 2 && /^(v8|blink_gc|cc|gpu|canvas|malloc)\//.test(k)))) o[k] = n;
      }
      const nm = (names[e.pid] || '?').replace(/^Service: /, '');
      if (/Renderer|GPU/.test(nm)) out[nm.split(' ')[0] + ':' + e.pid] = Object.fromEntries(Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, 18));
    }
    return out;
  } catch (e) { return { error: e.message.slice(0, 120) }; } finally { s.detach().catch(() => {}); }
}

async function session(profile, opt) {
  opt = opt || {};
  const launch = { args: ARGS };
  if (!LOCAL || EXT) launch.proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
  const browser = await chromium.launch(launch);
  const bcdp = await browser.newBrowserCDPSession();
  const ctxOpt = profile === 'phone'
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width: 1366, height: 900 } };
  ctxOpt.ignoreHTTPSErrors = true; if (process.env.RM) ctxOpt.reducedMotion = 'reduce'; ctxOpt.locale = 'en-GB'; ctxOpt.timezoneId = 'Europe/Lisbon';
  const ctx = await browser.newContext(ctxOpt);
  if (!EXT) await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (!LOCAL && u.startsWith(BASE)) return r.continue(); return r.abort(); });
  await ctx.addInitScript(INSTR, opt.first ? null : SKIP);
  if (process.env.INITJS) await ctx.addInitScript(process.env.INITJS);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable'); await cdp.send('Network.enable');
  const net = { byType: {}, reqs: 0, big: [] }; const types = new Map(), urls = new Map();
  cdp.on('Network.responseReceived', (e) => { types.set(e.requestId, e.type); urls.set(e.requestId, e.response.url); });
  cdp.on('Network.loadingFinished', (e) => {
    const t = types.get(e.requestId) || 'Other'; const b = e.encodedDataLength || 0; net.reqs++;
    net.byType[t] = (net.byType[t] || 0) + b; const u = (urls.get(e.requestId) || '').replace(/^https?:\/\/[^/]+\//, '').slice(0, 120);
    net.big.push([b, t, u]); if (net.big.length > 60) { net.big.sort((a, b) => b[0] - a[0]); net.big.length = 30; }
  });
  // re-attach page-level CDP after navigations is not needed (same target)
  const readings = [];
  async function snap(label, o) {
    o = o || {};
    if (o.gc !== false) { await cdp.send('Runtime.discardConsoleEntries').catch(() => {}); for (let i = 0; i < 2; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(300); } }
    const hu = await cdp.send('Runtime.getHeapUsage');
    const m = {}; for (const x of (await cdp.send('Performance.getMetrics')).metrics) m[x.name] = x.value;
    const pr = await procs(bcdp);
    const big = net.big.slice().sort((a, b) => b[0] - a[0]).slice(0, 15).map(([b, t, u]) => [MB(b), t, u]);
    const netNow = JSON.parse(JSON.stringify(net.byType)), reqsNow = net.reqs; // (before pageInfo: its CSS-image check loads images itself)
    let info = null; try { info = await pageInfo(p, !!o.css); } catch (e) { info = { error: e.message.slice(0, 100) }; }
    const r = {
      label, profile, t: Date.now(), gc: o.gc !== false,
      heapUsedMB: MB(hu.usedSize), heapTotalMB: MB(hu.totalSize), jsHeapUsedMB: MB(m.JSHeapUsedSize), jsHeapTotalMB: MB(m.JSHeapTotalSize),
      nodes: m.Nodes, listeners: m.JSEventListeners, documents: m.Documents, frames: m.Frames, layoutObjects: m.LayoutObjects,
      rendererPssMB: MB(pr.rendererPssMax), allRenderersPssMB: MB(pr.rendererPss), renderers: pr.renderers, gpuPssMB: MB(pr.gpuPss), browserPssMB: MB(pr.browserPss), otherPssMB: MB(pr.otherPss),
      totalPssMB: MB(pr.totalPss), rendererRssMB: MB(pr.rendererRss), gpuRssMB: MB(pr.gpuRss),
      img: info.img && Object.assign({}, info.img, { decodedMB: MB(info.img.decodedBytes), shownMB: MB(info.img.shownBytes), inViewMB: MB(info.img.inViewBytes) }),
      bg: info.bg && Object.assign({}, info.bg, { decodedMB: MB(info.bg.bytes) }),
      canvases: info.canvases, canvas2dMB: info.canvas2dBytes != null ? MB(info.canvas2dBytes) : null, canvTop: info.canvTop, webgl: info.webgl, videos: info.videos,
      rafPerSec: info.rafPerSec, raf: info.raf, intervals: info.intervals, intervalBy: info.intervalBy, url: info.url, docH: info.docH, scrollY: info.scrollY,
      netMB: Object.fromEntries(Object.entries(netNow).map(([k, v]) => [k, MB(v)])), netReqs: reqsNow, netTotalMB: MB(Object.values(netNow).reduce((a, b) => a + b, 0)), netBig: o.netBig ? big : undefined,
      errors: errs.length
    };
    try { // every canvas object still alive, in the page or not (a closed window's canvas kept by a reference shows here)
      const pr2 = await cdp.send('Runtime.evaluate', { expression: 'HTMLCanvasElement.prototype' });
      const q = await cdp.send('Runtime.queryObjects', { prototypeObjectId: pr2.result.objectId, objectGroup: 'mb' });
      const c = await cdp.send('Runtime.callFunctionOn', { objectId: q.objects.objectId, functionDeclaration: 'function(){return this.map(function(c){return (c.isConnected?"":"DETACHED ")+(c.className||c.parentElement&&c.parentElement.className||"?").toString().slice(0,24)+" "+c.width+"x"+c.height;})}', returnByValue: true });
      r.liveCanvases = c.result.value; await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'mb' });
    } catch (e) { r.liveCanvases = ['error ' + e.message.slice(0, 60)]; }
    if (r.gc && process.env.DUMP !== '0') r.memInfra = await memDump(browser);
    if (o.heap && DO_SNAP) { try { r.heapSnapshot = await heapSummary(cdp); } catch (e) { r.heapSnapshot = { error: e.message.slice(0, 120) }; } }
    readings.push(r);
    console.log(`[${profile}] ${label.padEnd(34)} heap ${String(r.heapUsedMB).padStart(6)} MB | renderer ${String(r.rendererPssMB).padStart(6)} | gpu ${String(r.gpuPssMB).padStart(6)} | total ${String(r.totalPssMB).padStart(6)} MB | nodes ${r.nodes} | lis ${r.listeners} | img ${r.img ? r.img.loaded + '/' + r.img.decodedMB + 'MB' : '-'} | gl ${r.webgl ? r.webgl.live : '-'} | rAF/s ${r.rafPerSec} | intv ${r.intervals}`);
    return r;
  }
  return { browser, ctx, p, cdp, snap, readings, errs, net };
}

async function waitApp(p, first) {
  await p.waitForFunction(() => !!(window.__introDone && document.querySelector('#grid .card')), null, { timeout: 240000, polling: 300 });
  if (first) { // a first-time visitor: close whatever welcome/tour shows, as a person would
    for (let i = 0; i < 6; i++) { await sleep(1500); await p.keyboard.press('Escape').catch(() => {}); }
  }
}
async function openApp(s, q) {
  const t0 = Date.now();
  await s.p.goto(appUrl(q), { waitUntil: 'domcontentloaded', timeout: 240000 });
  await waitApp(s.p);
  return Date.now() - t0;
}
const STEPS = process.env.STEPS ? process.env.STEPS.split(',') : null;
const tab = (p, id) => p.evaluate((id) => { const b = document.getElementById(id); if (b) b.click(); return !!b; }, id);
async function mapOpen(p) {
  await tab(p, 'tab-map');
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 }).catch(() => {});
  await sleep(2500);
}
async function mapClose(p) { await tab(p, 'tab-guide'); await sleep(1200); }
async function photoOpen(p) {
  await tab(p, 'tab-guide'); await sleep(600);
  await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent)[2]; if (c) window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 150); });
  await sleep(1500);
  const pt = await p.evaluate(() => { // (as tests/photo-p23.js: the photo is the card's top part)
    const all = [...document.querySelectorAll('#grid .card')].filter((c) => { const r = c.getBoundingClientRect(); return c.offsetParent && r.top > 0 && r.bottom < innerHeight + 200; });
    const multi = all.filter((c) => window.SL_G24 && window.SL_G24.counts()[c.dataset.id] > 1); const L = multi.length ? multi : all; const c = L[Math.min(1, L.length - 1)];
    if (!c) return null; const r = c.getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.width / (window.SL_PHOTO_AR || 2.5) / 2];
  });
  if (!pt) return false;
  await p.mouse.click(pt[0], pt[1]); await sleep(1500);
  return p.evaluate(() => !!document.querySelector('.photo-lightbox:not([hidden])'));
}
async function photoClose(p) {
  await p.evaluate(() => { const x = document.querySelector('.photo-lightbox .pl-close'); if (x) x.click(); });
  await p.keyboard.press('Escape').catch(() => {}); await sleep(800);
}
async function model3dInApp(p) { // the in-app 3D snake viewer (the photo viewer's / map's "Explore in 3D" panel)
  const ok = await p.evaluate((id) => { if (!window.SL_3D || !window.SL_3D.panel) return false; window.SL_3D.panel(id, null, 'Western Diamond-backed Rattlesnake'); return true; }, MODEL_ID);
  if (!ok) return 'no SL_3D';
  const got = await p.waitForFunction(() => !!(document.querySelector('.sl3d-ov .sp3d-canvas')), null, { timeout: 120000 }).then(() => 'canvas', () => 'timeout');
  await sleep(2500);
  return got;
}
async function model3dInAppClose(p) { await p.evaluate(() => { if (window.SL_3D && window.SL_3D.close) window.SL_3D.close(); }); await sleep(1000); }

const SCENARIOS = {
  async load(prof, out) {
    const s = await session(prof);
    const ms = await openApp(s);
    await sleep(8000);
    await s.snap('load: +8s, no GC', { gc: false, netBig: true, css: true });
    await s.snap('load: +8s, after GC', { heap: true });
    const lcp = await s.p.evaluate(() => new Promise((res) => { let v = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) v = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); setTimeout(() => res(Math.round(v)), 300); }));
    out.timing = { appReadyMs: ms, lcpMs: lcp };
    await s.browser.close(); return s;
  },
  async firstvisit(prof) {
    const s = await session(prof, { first: true });
    await s.p.goto(appUrl(), { waitUntil: 'domcontentloaded', timeout: 240000 });
    await waitApp(s.p, true); await sleep(6000);
    await s.snap('first visit: +15s, no GC', { gc: false, netBig: true });
    await s.snap('first visit: after GC');
    await s.browser.close(); return s;
  },
  async idle(prof) {
    const s = await session(prof);
    await openApp(s); await sleep(5000);
    await s.snap('idle 0s');
    const step = Math.min(60, IDLE);
    for (let t = step; t <= IDLE; t += step) { await sleep(step * 1000); await s.snap('idle ' + t + 's, no GC', { gc: false }); }
    await s.snap('idle ' + IDLE + 's, after GC', { heap: true });
    await s.browser.close(); return s;
  },
  async scroll(prof) {
    const s = await session(prof);
    await openApp(s); await sleep(3000);
    await tab(s.p, 'tab-guide'); await s.p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
    await s.snap('scroll: before');
    let last = 0, same = 0;
    for (let i = 0; i < 400 && same < 6; i++) {
      await s.p.mouse.wheel(0, 2500); await sleep(120);
      const h = await s.p.evaluate(() => { const g = document.getElementById('grid'); const r = g.getBoundingClientRect(); if (r.bottom < innerHeight * 3) window.scrollTo(0, g.offsetTop + g.offsetHeight - innerHeight); return Math.round(scrollY); });
      if (h === last) same++; else same = 0; last = h;
      if (i === 60) await s.snap('scroll: 60 wheel steps', { gc: false });
    }
    await sleep(3000);
    await s.snap('scroll: end of checklist, no GC', { gc: false, css: true });
    await s.snap('scroll: end of checklist, after GC', { heap: true });
    await s.p.evaluate(() => window.scrollTo(0, 0)); await sleep(3000);
    await s.snap('scroll: back to top, after GC');
    await s.browser.close(); return s;
  },
  async map(prof) {
    const s = await session(prof);
    await openApp(s); await sleep(3000);
    await s.snap('map: before');
    for (let i = 1; i <= 5; i++) {
      await mapOpen(s.p); await s.snap('map open #' + i, { gc: i === 1 ? false : true, netBig: i === 1 });
      await mapClose(s.p); await s.snap('map closed #' + i, { heap: i === 5 });
    }
    await s.browser.close(); return s;
  },
  async map3d(prof) {
    const s = await session(prof);
    await openApp(s); await sleep(3000);
    await mapOpen(s.p); await s.snap('map3d: flat map open');
    for (let i = 1; i <= 3; i++) {
      const has = await s.p.evaluate(() => { const b = document.getElementById('td-toggle'); if (b && !(window.SL_MAP3D && window.SL_MAP3D.on())) b.click(); return !!b; });
      if (!has) { await s.snap('map3d: no 3D map button (removed)'); break; }
      const ok = await s.p.waitForFunction(() => !!(window.SL_MAP3D && window.SL_MAP3D.map() && window.SL_MAP3D.map().loaded()), null, { timeout: 120000 }).then(() => true, () => false);
      await sleep(8000); // tiles/terrain keep arriving
      const r = await s.snap('map3d: 3D map ON #' + i + (ok ? '' : ' (not loaded)'), { gc: false, netBig: i === 1 });
      await s.snap('map3d: 3D map ON #' + i + ', after GC');
      await s.p.evaluate(() => { const b = document.getElementById('td-toggle'); if (b && window.SL_MAP3D && window.SL_MAP3D.on()) b.click(); }); await sleep(2000);
      await s.snap('map3d: 3D map OFF #' + i);
      void r;
    }
    await mapClose(s.p); await s.snap('map3d: map closed', { heap: true });
    await s.browser.close(); return s;
  },
  async species(prof) {
    const s = await session(prof);
    for (const sp of SPECIES) {
      await s.p.goto(spUrl(sp), { waitUntil: 'load', timeout: 120000 }); await sleep(4000);
      await s.snap('species page ' + sp.split('-').slice(-2).join(' ') + ', no GC', { gc: false, netBig: sp === SPECIES[0] });
      await s.snap('species page ' + sp.split('-').slice(-2).join(' '));
    }
    await s.browser.close(); return s;
  },
  async photo(prof) {
    const s = await session(prof);
    await openApp(s); await sleep(3000);
    await s.snap('photo: before');
    for (let i = 1; i <= 3; i++) {
      const ok = await photoOpen(s.p);
      for (let k = 0; k < 4; k++) { await s.p.evaluate(() => { const n = document.querySelector('.photo-lightbox .pl-next'); if (n) n.click(); }); await sleep(900); }
      await s.snap('photo viewer open #' + i + (ok ? '' : ' (did not open)'), { gc: false });
      await photoClose(s.p); await s.snap('photo viewer closed #' + i);
    }
    await s.browser.close(); return s;
  },
  async model3d(prof) {
    const s = await session(prof);
    await s.p.goto(spUrl(MODEL_SP), { waitUntil: 'load', timeout: 120000 }); await sleep(3000);
    await s.snap('3D model page: before');
    for (let i = 1; i <= 5; i++) {
      await s.p.click('.sp-realbtn', { timeout: 15000 }).catch(() => {});
      const ok = await s.p.waitForFunction(() => !!(document.querySelector('.sp-rl .sp3d-canvas')), null, { timeout: 120000 }).then(() => true, () => false);
      await sleep(3000);
      await s.snap('3D model open #' + i + (ok ? '' : ' (no canvas)'), { gc: false, netBig: i === 1 });
      await s.p.click('.sp-rl-x', { timeout: 10000 }).catch(() => {}); await sleep(1500);
      await s.snap('3D model closed #' + i, { heap: i === 5 });
    }
    // and the in-app 3D panel (photo viewer / map "Explore in 3D")
    await openApp(s); await sleep(3000);
    await s.snap('app 3D panel: before');
    for (let i = 1; i <= 3; i++) {
      const got = await model3dInApp(s.p);
      await s.snap('app 3D panel open #' + i + ' (' + got + ')', { gc: false });
      await model3dInAppClose(s.p); await s.snap('app 3D panel closed #' + i);
    }
    await s.browser.close(); return s;
  },
  async cabin(prof) {
    const s = await session(prof);
    await openApp(s); await sleep(3000);
    await s.snap('cabin: before');
    for (let i = 1; i <= 3; i++) {
      const has = await tab(s.p, 'tab-cabin');
      if (!has) { await s.snap('cabin: no Cabin tab'); break; }
      const ok = await s.p.waitForFunction(() => !!(window.XM && XM.cabin && XM.cabin.three && XM.cabin.three()), null, { timeout: 120000 }).then(() => true, () => false);
      await sleep(8000);
      await s.snap('Cabin open #' + i + (ok ? '' : ' (no 3D room)'), { gc: false, netBig: i === 1 });
      await tab(s.p, 'tab-guide'); await sleep(2500);
      await s.snap('Cabin closed #' + i, { heap: i === 3 });
    }
    await s.browser.close(); return s;
  },
  async sections(prof) {
    const s = await session(prof);
    await openApp(s); await sleep(3000);
    await s.snap('sections: before');
    const ids = await s.p.evaluate(() => [...document.querySelectorAll('.tabs .tab-btn')].filter((e) => e.offsetParent && e.id !== 'tab-cabin').map((e) => e.id));
    for (let r = 1; r <= 3; r++) {
      for (const id of ids) { await tab(s.p, id); await sleep(2000); }
      await tab(s.p, 'tab-guide'); await sleep(1500);
      await s.snap('sections: round ' + r + ' (' + ids.length + ' tabs)', { heap: r === 3 });
    }
    await s.browser.close(); return s;
  },
  async tabs(prof) { // each section once, in order, with a reading after each (which section costs what)
    const s = await session(prof);
    await openApp(s); await sleep(3000);
    await s.snap('tabs: checklist');
    const ids = await s.p.evaluate(() => [...document.querySelectorAll('.tabs .tab-btn')].filter((e) => e.offsetParent && e.id !== 'tab-guide').map((e) => e.id));
    for (const id of ids) { await tab(s.p, id); await sleep(5000); await s.snap('tabs: ' + id, { netBig: true }); }
    await tab(s.p, 'tab-guide'); await sleep(2000); await s.snap('tabs: back to checklist', { heap: true });
    await s.browser.close(); return s;
  },
  async loop(prof) { // brief s12, in one long-lived page (a navigation would hide a leak)
    const s = await session(prof);
    await openApp(s); await sleep(3000);
    await s.snap('loop 0', { heap: true });
    for (let i = 1; i <= LOOPS; i++) {
      const st = (k) => !STEPS || STEPS.includes(k);   // (STEPS=photo,list,map,quiz,home,3d: only some steps, to find which one keeps memory)
      if (st('photo')) { await photoOpen(s.p); await sleep(800); await photoClose(s.p); }          // 1 a species (its photo viewer, See more info)
      if (st('list')) { await tab(s.p, 'tab-guide'); await s.p.mouse.wheel(0, 3000); await sleep(800); } // 2 back to the checklist
      if (st('map')) { await mapOpen(s.p); await mapClose(s.p); }                                  // 3-4 map open / close
      if (st('quiz')) { await tab(s.p, 'tab-quiz'); await sleep(2500); }                           // 5 quiz
      if (st('home')) { await tab(s.p, 'tab-guide'); await s.p.evaluate(() => window.scrollTo(0, 0)); await sleep(1500); } // 6 home
      if (st('3d')) { await model3dInApp(s.p); await model3dInAppClose(s.p); }                     // 7-8 a 3D snake open / close
      await s.snap('loop ' + i, { heap: i === LOOPS });
    }
    await s.browser.close(); return s;
  }
};

(async () => {
  const res = { base: BASE + PAGE, date: new Date().toISOString(), quick: QUICK, idleSeconds: IDLE, loops: LOOPS, ext: EXT, chromium: null, scenarios: {} };
  for (const prof of PROFILES) {
    for (const name of SCEN) {
      if (!SCENARIOS[name]) continue;
      if (name === 'model3d' || name === 'cabin' || name === 'map3d') { /* WebGL scenarios: both profiles */ }
      const out = {}; const t0 = Date.now();
      try {
        const s = await SCENARIOS[name](prof, out);
        out.readings = s.readings; out.pageErrors = s.errs.slice(0, 10);
        if (!res.chromium) res.chromium = s.browser.version ? s.browser.version() : null;
      } catch (e) { out.error = e.message.slice(0, 300); console.log('ERROR', prof, name, e.message.slice(0, 200)); }
      out.seconds = Math.round((Date.now() - t0) / 1000);
      res.scenarios[prof + ':' + name] = out;
      fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
    }
  }
  console.log('wrote', OUT);
})();
