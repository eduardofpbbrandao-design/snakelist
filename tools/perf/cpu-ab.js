// Load-independent A/B: main-thread CPU time (Performance.getMetrics ThreadTime) and style/layout counts until 'usable',
// phone viewport on slow 4G (no CPU throttling - the CPU time is measured, not waited for), alternating builds.
// node cpu-ab.js rounds out.json
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const N = +(process.argv[2] || 3), OUT = process.argv[3];
const urls = { before: 'http://127.0.0.1:9012/', after: 'http://127.0.0.1:9011/' };
async function once(browser, URL0) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const host = new URL(URL0).host;
  await p.route(u => new URL(u.href || u).host !== host, r => r.abort());
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Performance.enable', { timeDomain: 'threadTicks' });
  await p.addInitScript(() => { for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027']) localStorage.setItem(k, '1'); localStorage.setItem('sl-consent', 'essential'); });
  await p.goto(URL0, { waitUntil: 'commit', timeout: 300000 });
  await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 300000, polling: 200 });
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map(x => [x.name, x.value]));
  const docBytes = await p.evaluate(() => (performance.getEntriesByType('navigation')[0] || {}).encodedBodySize);
  await ctx.close();
  return { threadTime: Math.round(m.ThreadTime * 1000), scriptMs: Math.round(m.ScriptDuration * 1000), styleMs: Math.round(m.RecalcStyleDuration * 1000), layoutMs: Math.round(m.LayoutDuration * 1000), styleCount: m.RecalcStyleCount, layoutCount: m.LayoutCount, docBytes };
}
(async () => {
  const browser = await chromium.launch();
  const runs = { before: [], after: [] };
  for (let i = 0; i < N; i++) for (const k of (i % 2 ? ['after', 'before'] : ['before', 'after'])) { const r = await once(browser, urls[k]); runs[k].push(r); console.log(k, JSON.stringify(r)); }
  await browser.close();
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const res = {}; for (const k of ['before', 'after']) { res[k] = {}; for (const f of Object.keys(runs.before[0])) res[k][f] = med(runs[k].map(r => r[f])); }
  console.log(JSON.stringify(res));
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify({ note: 'main-thread CPU time (ThreadTime, threadTicks) and style/layout work until usable; phone 390x844, slow 4G, no CPU throttling; alternating builds', rounds: N, runs, median: res }, null, 1));
})();
