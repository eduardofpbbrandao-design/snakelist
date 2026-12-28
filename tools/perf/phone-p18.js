// SnakeList phone first-load measurement (P18 perf). Same method before and after every change.
//   node tools/perf/ghserve.js 9431 .           (serves like GitHub Pages: gzip, ETag)
//   node tools/perf/phone-p18.js [url=http://127.0.0.1:9431/] [runs=3] [out.json] [desktop]
// Phone: 390x844 DPR 3 touch, 4x CPU slowdown, "slow 4G" (1.6 Mbps down, 750 kbps up, 150 ms RTT), COLD cache
// (a fresh browser context each run, cache disabled), returning visitor (no tour/news), outside sites blocked.
// Per run: FCP, LCP, CLS, TBT (sum of long-task time over 50 ms until 'usable'), usable (parsed + opening over + cards),
// Chrome's Performance metrics at 'usable' + network quiet (style recalc count/time, layout count/time, script time, task time),
// bytes + requests until network quiet. Prints every run and the median.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL0 = process.argv[2] || 'http://127.0.0.1:9431/';
const RUNS = +(process.argv[3] || 3);
const OUT = process.argv[4] || null;
const DESKTOP = process.argv[5] === 'desktop';

async function once(browser) {
  const ctx = await browser.newContext(DESKTOP ? { viewport: { width: 1366, height: 900 } }
    : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const host = new URL(URL0).host;
  await p.route(u => new URL(u.href || u).host !== host, r => r.abort());
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Performance.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (!DESKTOP) {
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  let bytes = 0, reqs = 0, lastNet = Date.now(), imgBytes = 0;
  const types = {};
  cdp.on('Network.responseReceived', e => { types[e.requestId] = e.type; });
  cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength || 0; reqs++; lastNet = Date.now(); if (types[e.requestId] === 'Image') imgBytes += e.encodedDataLength || 0; });
  await p.addInitScript(() => {
    window.__pm = { lcp: 0, lcpEl: '', cls: 0, lt: [] };
    new PerformanceObserver(l => { for (const e of l.getEntries()) { __pm.lcp = e.startTime; __pm.lcpEl = (e.url || '').split('/').pop() || (e.element && e.element.tagName) || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) __pm.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) __pm.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027']) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential');
  });
  const t0 = Date.now();
  await p.goto(URL0, { waitUntil: 'commit', timeout: 300000 });
  let usable = null;
  try {
    await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 100 });
    usable = Date.now() - t0;
  } catch (e) {}
  const cap = Date.now() + 60000;
  while (Date.now() - lastNet < 3000 && Date.now() < cap) await p.waitForTimeout(250);
  const pm = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const m = await p.evaluate(() => {
    const f = performance.getEntriesByName('first-contentful-paint')[0];
    return { fcp: f ? f.startTime : null, lcp: __pm.lcp, lcpEl: __pm.lcpEl, cls: __pm.cls, lt: __pm.lt,
      cards: document.querySelectorAll('#grid .card').length, dom: document.getElementsByTagName('*').length };
  });
  const tbtUntil = usable || 1e9;
  const r = { fcp: m.fcp, lcp: m.lcp, cls: m.cls, usable,
    tbt: m.lt.filter(([s]) => s < tbtUntil).reduce((a, [, d]) => a + Math.max(0, d - 50), 0),
    tbtAll: m.lt.reduce((a, [, d]) => a + Math.max(0, d - 50), 0),
    styleN: pm.RecalcStyleCount, styleMs: pm.RecalcStyleDuration * 1000, layoutN: pm.LayoutCount, layoutMs: pm.LayoutDuration * 1000,
    scriptMs: pm.ScriptDuration * 1000, taskMs: pm.TaskDuration * 1000, bytes, imgBytes, requests: reqs, cards: m.cards, dom: m.dom,
    lcpEl: m.lcpEl, errors: errors.length };
  if (errors.length) console.log('  page errors:', errors.slice(0, 3).join(' | '));
  await ctx.close();
  return r;
}
const med = a => { const b = a.filter(x => typeof x === 'number').sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
const fmt = r => `FCP ${Math.round(r.fcp)} LCP ${Math.round(r.lcp)} usable ${r.usable} CLS ${(r.cls || 0).toFixed(3)} TBT ${Math.round(r.tbt)} (all ${Math.round(r.tbtAll)}) ` +
  `style ${r.styleN}x/${Math.round(r.styleMs)}ms layout ${r.layoutN}x/${Math.round(r.layoutMs)}ms script ${Math.round(r.scriptMs)} task ${Math.round(r.taskMs)} ` +
  `${(r.bytes / 1e6).toFixed(2)}MB (img ${(r.imgBytes / 1e6).toFixed(2)}) ${r.requests}req cards ${r.cards} dom ${r.dom}` + (r.lcpEl ? ' lcp=' + r.lcpEl : '') + (r.errors ? ' ERR ' + r.errors : '');
(async () => {
  const browser = await chromium.launch();
  const rs = [];
  for (let i = 0; i < RUNS; i++) { const r = await once(browser); rs.push(r); console.log('run ' + (i + 1) + ': ' + fmt(r)); }
  const keys = Object.keys(rs[0]);
  const medr = Object.fromEntries(keys.map(k => [k, typeof rs[0][k] === 'number' ? med(rs.map(r => r[k])) : rs[0][k]]));
  console.log('MEDIAN (' + (DESKTOP ? 'desktop' : 'phone 4x CPU slow 4G') + '): ' + fmt(medr));
  await browser.close();
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ url: URL0, runs: rs, median: medr, when: new Date().toISOString() }, null, 1));
})();
