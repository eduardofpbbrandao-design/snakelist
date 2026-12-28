// P25 performance probe (docs/quality/perf-p25.md): one cold phone load + 2 minutes of use, measured with Playwright + CDP.
//   node tools/perf/probe-p25.js <url> [out.json] [stage]
// url: http://127.0.0.1:<port>/ (serve with node tools/perf/ghserve.js <port> .) or https://snakelist.com/
// stage (optional): a ?season-preview=<stage> to add (xmas-day, ny-countdown, ny-day, kings-countdown, kings-day).
// Phone profile: 390x844 touch, 4x CPU, "slow 4G" (as tools/perf/measure.js). Returning visitor (no tour, no welcome).
// Reports: FCP, LCP, TBT until usable, requests + bytes per type, JS bytes, requests per outside host (iNaturalist,
// country.is ... - outside answers are allowed through, the counts are what matters), images much larger than shown,
// requestAnimationFrame callbacks per second and main-thread busy time per second while the page sits idle
// (a) at the top, (b) scrolled down to the list, (c) with the page hidden (visibilitychange emulated), and the JS heap
// after 10 s and after 2 minutes of use (scrolling, a search, the map tab, back home).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL0 = process.argv[2] || 'http://127.0.0.1:9901/';
const OUT = process.argv[3] || null;
const STAGE = process.argv[4] || '';
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027',
  'sl-season:seen:xmas2026', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027', 'sl-season:seen:kings2027'];

(async () => {
  const browser = await chromium.launch({ proxy: /127\.0\.0\.1|localhost/.test(URL0) ? undefined : { server: process.env.HTTPS_PROXY } });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Performance.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const reqs = new Map(), byType = {}, hosts = {}, apis = {};
  const host0 = new URL(URL0).host;
  cdp.on('Network.requestWillBeSent', (e) => {
    reqs.set(e.requestId, { url: e.request.url, type: e.type });
    let h; try { h = new URL(e.request.url).host; } catch (er) { return; }
    if (h && h !== host0 && !/^data:|^blob:/.test(e.request.url)) {
      hosts[h] = (hosts[h] || 0) + 1;
      const k = h + new URL(e.request.url).pathname.replace(/\/\d+.*$/, '/…').slice(0, 60);
      apis[k] = (apis[k] || 0) + 1;
    }
  });
  cdp.on('Network.loadingFinished', (e) => {
    const r = reqs.get(e.requestId); if (!r) return;
    const t = r.type || 'Other'; byType[t] = byType[t] || { n: 0, bytes: 0 }; byType[t].n++; byType[t].bytes += e.encodedDataLength || 0;
  });
  await p.addInitScript((skip) => {
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    window.__pm = { lcp: 0, lt: [], raf: 0, int: 0, to: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) __pm.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) __pm.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
    const R = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = function (f) { return R(function (t) { __pm.raf++; return f(t); }); };
    const SI = window.setInterval.bind(window);
    window.setInterval = function (f, ms) { const a = [].slice.call(arguments, 2); return SI(function () { __pm.int++; return typeof f === 'function' ? f.apply(this, a) : 0; }, ms); };
    // page visibility override (to emulate a hidden tab: headless pages are always "visible")
    let hid = false;
    Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get() { return hid; } });
    Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get() { return hid ? 'hidden' : 'visible'; } });
    window.__setHidden = (h) => { hid = h; document.dispatchEvent(new Event('visibilitychange')); };
  }, SKIP);
  const url = STAGE ? URL0 + (URL0.includes('?') ? '&' : '?') + 'season-preview=' + STAGE : URL0;
  const t0 = Date.now();
  await p.goto(url, { waitUntil: 'commit', timeout: 300000 });
  let usable = null;
  try { await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 100 }); usable = Date.now() - t0; } catch (e) {}
  await p.waitForTimeout(8000);
  const first = await p.evaluate((u) => {
    const f = performance.getEntriesByName('first-contentful-paint')[0];
    return { fcp: f ? Math.round(f.startTime) : null, lcp: Math.round(__pm.lcp), tbt: Math.round(__pm.lt.filter(([s]) => s < u).reduce((a, [, d]) => a + Math.max(0, d - 50), 0)),
      longTasks: __pm.lt.length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null };
  }, usable || 1e9);
  // images: transferred natural size vs. shown size (only those in the page now, loaded)
  const imgs = await p.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth && i.getBoundingClientRect().width > 0).map((i) => {
    const r = i.getBoundingClientRect(); return { src: (i.currentSrc || i.src).slice(-70), nw: i.naturalWidth, nh: i.naturalHeight, w: Math.round(r.width), h: Math.round(r.height) };
  }).filter((i) => i.nw > i.w * 3 * 1.6 && i.nw > 600).slice(0, 15));
  async function idle(label, ms) {
    const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const a = await p.evaluate(() => ({ raf: __pm.raf, int: __pm.int }));
    await p.waitForTimeout(ms);
    const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const b = await p.evaluate(() => ({ raf: __pm.raf, int: __pm.int }));
    const s = ms / 1000;
    return { label, rafPerS: +((b.raf - a.raf) / s).toFixed(1), intervalCbPerS: +((b.int - a.int) / s).toFixed(1),
      scriptMsPerS: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000 / s), taskMsPerS: Math.round((m1.TaskDuration - m0.TaskDuration) * 1000 / s),
      styleMsPerS: Math.round((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000 / s), layoutMsPerS: Math.round((m1.LayoutDuration - m0.LayoutDuration) * 1000 / s) };
  }
  const loops = [];
  await p.evaluate(() => scrollTo(0, 0)); loops.push(await idle('idle at the top', 10000));
  await p.evaluate(() => { const g = document.querySelector('#grid'); if (g) g.scrollIntoView(); }); loops.push(await idle('idle, scrolled to the list', 10000));
  await p.evaluate(() => __setHidden(true)); loops.push(await idle('page hidden (visibilitychange)', 10000));
  await p.evaluate(() => __setHidden(false)); await p.evaluate(() => scrollTo(0, 0));
  // 2 minutes of use
  const heap = [];
  const tEnd = Date.now() + 120000; let i = 0;
  while (Date.now() < tEnd) {
    i++;
    try {
      await p.evaluate((k) => scrollTo(0, (k % 6) * 900), i);
      if (i % 5 === 0) { const s = await p.$('#search'); if (s && await s.isVisible()) { await s.fill(i % 10 ? 'python' : ''); } }
      if (i % 7 === 0) { const t = await p.$('#tab-map'); if (t && await t.isVisible()) await t.click({ timeout: 2000 }).catch(() => {}); }
      if (i % 7 === 3) { const t = await p.$('#tab-guide'); if (t && await t.isVisible()) await t.click({ timeout: 2000 }).catch(() => {}); }
    } catch (e) {}
    await p.waitForTimeout(2500);
    if (i % 8 === 0) heap.push(await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null));
  }
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const res = { url, when: new Date().toISOString(), usable, ...first, byType, jsBytes: (byType.Script || {}).bytes || 0,
    requests: Object.values(byType).reduce((a, b) => a + b.n, 0), bytes: Object.values(byType).reduce((a, b) => a + b.bytes, 0),
    outsideHosts: hosts, outsideCalls: Object.fromEntries(Object.entries(apis).sort((a, b) => b[1] - a[1]).slice(0, 25)),
    oversizedImages: imgs, loops, heapMB: { after10s: first.heap, during2min: heap, end: Math.round(m.JSHeapUsedSize / 1e5) / 10 },
    nodes: m.Nodes, listeners: m.JSEventListeners, errors };
  console.log(JSON.stringify(res, null, 1));
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify(res, null, 1));
  await browser.close();
})();
