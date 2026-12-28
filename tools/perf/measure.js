// SnakeList loading measurement (same method before and after every change).
// Serve the repo WITH compression, like GitHub Pages does:
//   node /opt/node22/lib/node_modules/serve/build/main.js -l 8995 .        (gzip on by default)
// then:  node tools/perf/measure.js [url=http://127.0.0.1:8995/] [runs=3] [out.json]
// Phone profile: 390x844 touch, 4x CPU slowdown, "slow 4G" (1.6 Mbps down, 750 kbps up, 150 ms RTT); desktop: no throttling.
// Reports per profile the median of the runs: FCP, LCP, CLS, TBT (long tasks over 50 ms, until 'usable'), first-load bytes
// transferred + requests (until network quiet), and 'usable' = the page is parsed, the opening has finished and the checklist grid has cards.
// Outside sites are blocked (as offline), so third-party timing never enters the numbers.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL0 = process.argv[2] || 'http://127.0.0.1:8995/';
const RUNS = +(process.argv[3] || 3);
const OUT = process.argv[4] || null;

async function once(browser, phone) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage();
  const host = new URL(URL0).host;
  await p.route(u => new URL(u.href || u).host !== host, r => r.abort());
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (phone) {
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  let bytes = 0, reqs = 0, lastNet = Date.now();
  cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength || 0; reqs++; lastNet = Date.now(); });
  await p.addInitScript(() => {
    window.__pm = { lcp: 0, cls: 0, lt: [] };
    new PerformanceObserver(l => { for (const e of l.getEntries()) __pm.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) __pm.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) __pm.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
    // a returning visitor: no first-visit tour/news popups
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
  // network quiet for 3 s (or 60 s cap)
  const cap = Date.now() + 60000;
  while (Date.now() - lastNet < 3000 && Date.now() < cap) await p.waitForTimeout(250);
  const m = await p.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0] || {}, f = performance.getEntriesByName('first-contentful-paint')[0];
    return { fcp: f ? f.startTime : null, lcp: __pm.lcp, cls: __pm.cls, lt: __pm.lt, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd };
  });
  const tbtUntil = usable || 1e9;
  m.tbt = m.lt.filter(([s]) => s < tbtUntil).reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
  delete m.lt;
  m.usable = usable; m.bytes = bytes; m.requests = reqs;
  await ctx.close();
  return m;
}
const med = a => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
(async () => {
  const browser = await chromium.launch();
  const res = {};
  for (const [name, phone] of [['phone (slow 4G, 4x CPU)', true], ['desktop', false]]) {
    const rs = [];
    for (let i = 0; i < RUNS; i++) rs.push(await once(browser, phone));
    const keys = Object.keys(rs[0]);
    res[name] = Object.fromEntries(keys.map(k => [k, med(rs.map(r => r[k]))]));
    const r = res[name];
    console.log(name + ': FCP ' + Math.round(r.fcp) + ' ms, LCP ' + Math.round(r.lcp) + ' ms, usable ' + r.usable + ' ms, CLS ' + r.cls.toFixed(3) +
      ', TBT ' + Math.round(r.tbt) + ' ms, DCL ' + Math.round(r.dcl) + ' ms, ' + (r.bytes / 1e6).toFixed(2) + ' MB in ' + r.requests + ' requests');
  }
  await browser.close();
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ url: URL0, runs: RUNS, when: new Date().toISOString(), res }, null, 1));
})();
