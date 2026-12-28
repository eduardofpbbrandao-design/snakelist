// SnakeList REFRESH measurement (v7.02, "snakelist takes too long to refresh").
// Serve the repo WITH compression (like GitHub Pages):  node /opt/node22/lib/node_modules/serve/build/main.js -l 9201 .
// then:  node tools/perf/refresh.js [url=http://127.0.0.1:9201/] [runs=3] [out.json] [profile-dir]
// For each profile (phone 390x844 4x CPU + "fast 4G"; desktop 1366x860 unthrottled) and each run, in ONE browser context:
//   1. first load (empty cache) as a returning visitor (no tour/news popups, like measure.js)
//   2. wait until usable, then 3 s of quiet
//   3. sessionStorage "sl-opening-at" is moved 5 minutes back (= the person refreshes a while after opening SnakeList; a refresh
//      within a minute of the opening already skipped it before v7.02) and the page is reloaded (warm HTTP cache)
// Reported per load: DCL, FCP, LCP, TBT (long tasks until usable), usable (= parsed + opening over + cards in #grid),
// heroAt (the opening photo screen is on screen), opening (did the cinematic opening play), main-thread CPU time + script /
// style / layout time until usable (Performance.getMetrics), bytes transferred.
// With profile-dir: one extra reload per profile under the JS sampling profiler -> top functions by self time (profile-*.json).
// A/B: url may be two addresses joined by a comma (before,after): the runs alternate between them (the same machine load for both),
// and out.json gets one result per address.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const URLS = (process.argv[2] || 'http://127.0.0.1:9201/').split(',');
let URL0 = URLS[0];
const RUNS = +(process.argv[3] || 3);
const OUT = process.argv[4] || null;
const PROF = process.argv[5] || null;

// (PROFILES=phone or PROFILES=desktop runs only that one)
// (PROFILES=phone, ipad or desktop - comma-separated - runs only those)
const IPAD = { viewport: { width: 834, height: 1194 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPad; CPU OS 12_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Mobile/15E148 Safari/604.1' }; // Playwright devices['iPad Pro 11'] (in Chromium)
const PROFILES = [
  ['phone (4x CPU, fast 4G)', 'phone'],
  ['iPad Pro 11 (4x CPU, fast 4G)', 'ipad'],
  ['desktop', 'desktop'],
].filter(([n, k]) => !process.env.PROFILES || process.env.PROFILES.split(',').includes(k));

function init() {
  window.__pm = { lcp: 0, cls: 0, lt: [] };
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) __pm.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) __pm.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  } catch (e) {}
  if (!sessionStorage.getItem('__seeded')) {
    sessionStorage.setItem('__seeded', '1');
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027']) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential');
  }
  // when the opening photo screen is first on screen / the opening starts
  const t = setInterval(() => {
    const h = document.querySelector('#sl-hero:not([hidden])');
    if (h && !window.__heroAt) { const r = h.getBoundingClientRect(); if (r.height > 0) window.__heroAt = performance.now(); }
    if (window.SL_CINE || (document.getElementById('intro') && !document.getElementById('intro').classList.contains('intro-gone') && document.readyState === 'loading')) window.__introSeen = true;
    if (window.__introDone && window.__heroAt) clearInterval(t);
  }, 50);
  document.addEventListener('sl-intro-done', () => { window.__introDoneAt = performance.now(); });
}

async function load(p, cdp, nav) {
  let bytes = 0;
  const onFin = e => { bytes += e.encodedDataLength || 0; };
  cdp.on('Network.loadingFinished', onFin);
  await cdp.send('Performance.disable').catch(() => {});
  await cdp.send('Performance.enable', { timeDomain: 'threadTicks' });
  const t0 = Date.now();
  await nav();
  let usable = null;
  try {
    await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 50 });
    usable = Date.now() - t0;
  } catch (e) {}
  const { metrics } = await cdp.send('Performance.getMetrics');
  const mm = Object.fromEntries(metrics.map(x => [x.name, x.value]));
  const m = await p.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0] || {}, f = performance.getEntriesByName('first-contentful-paint')[0];
    window.__sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    const tl = window.SL_INTRO_TL || {};
    return { type: n.type, fcp: f ? f.startTime : null, lcp: __pm.lcp, lt: __pm.lt, dcl: n.domContentLoadedEventEnd, heroAt: window.__heroAt || null,
      introDoneAt: window.__introDoneAt || null, opening: !window.SL_QUICK_REOPEN && !!(tl.marks && (tl.marks.in || tl.marks.glide || tl.marks.hold)),
      quick: !!window.SL_QUICK_REOPEN, sw: window.__sw, respEnd: Math.round(n.responseEnd || 0) };
  });
  const until = usable || 1e9;
  m.tbt = Math.round(m.lt.filter(([s]) => s < until).reduce((a, [, d]) => a + Math.max(0, d - 50), 0));
  m.longTasks = m.lt.filter(([s]) => s < until).length;
  m.longest = Math.round(Math.max(0, ...m.lt.map(x => x[1])));
  delete m.lt;
  m.usable = usable;
  m.cpuMs = Math.round(mm.ThreadTime * 1000); m.scriptMs = Math.round(mm.ScriptDuration * 1000);
  m.styleMs = Math.round(mm.RecalcStyleDuration * 1000); m.layoutMs = Math.round(mm.LayoutDuration * 1000);
  m.heapMB = Math.round(mm.JSHeapUsedSize / 1048576); m.nodes = mm.Nodes;
  for (const k of ['fcp', 'lcp', 'dcl', 'heroAt', 'introDoneAt']) if (m[k] != null) m[k] = Math.round(m[k]);
  // bytes: wait a moment for the network to settle
  await p.waitForTimeout(1500);
  cdp.off('Network.loadingFinished', onFin);
  m.kb = Math.round(bytes / 1024);
  return m;
}

async function session(browser, phone, profileTo) {
  const ctx = await browser.newContext(phone === 'ipad' ? IPAD : phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width: 1366, height: 860 } });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  if (phone) {
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await p.addInitScript(init);
  const first = await load(p, cdp, () => p.goto(URL0, { waitUntil: 'commit', timeout: 300000 }));
  await p.waitForTimeout(3000);
  if (process.env.SW === '1') {
    // the offline helper (sw.js) as on snakelist.com (the page itself only registers it over https): registered, then one
    // reload so it controls the page and has saved SnakeList - the measured refresh below is then answered through it
    await p.evaluate(() => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready));
    await p.reload({ waitUntil: 'commit' });
    await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && navigator.serviceWorker.controller, null, { timeout: 240000, polling: 100 });
    await p.waitForTimeout(3000);
  }
  // the refresh happens a while after the opening (5 minutes ago)
  await p.evaluate(() => { try { if (sessionStorage.getItem('sl-opening-at')) sessionStorage.setItem('sl-opening-at', String(Date.now() - 5 * 60000)); } catch (e) {} });
  let prof = null;
  if (profileTo) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  const refresh = await load(p, cdp, () => p.reload({ waitUntil: 'commit', timeout: 300000 }));
  if (profileTo) { prof = (await cdp.send('Profiler.stop')).profile; }
  await ctx.close();
  return { first, refresh, prof };
}

function topSelf(profile, n) {
  const byId = new Map(profile.nodes.map(x => [x.id, x]));
  for (const x of profile.nodes) for (const c of (x.children || [])) byId.get(c).parent = x.id;
  const self = new Map();
  const dt = profile.timeDeltas; const samples = profile.samples;
  for (let i = 0; i < samples.length; i++) { const id = samples[i]; self.set(id, (self.get(id) || 0) + (dt[i] || 0)); }
  const agg = new Map();
  for (const [id, us] of self) {
    const nd = byId.get(id), cf = nd.callFrame;
    let key = (cf.functionName || '(anon)') + ' ' + (cf.url ? cf.url.replace(/^https?:\/\/[^/]+/, '') : '') + ':' + (cf.lineNumber + 1);
    if (!cf.url && nd.parent && byId.get(nd.parent)) { const pc = byId.get(nd.parent).callFrame; if (pc.url) key += ' <- ' + (pc.functionName || '(anon)') + ':' + (pc.lineNumber + 1); }
    agg.set(key, (agg.get(key) || 0) + us);
  }
  const tot = [...agg.values()].reduce((a, b) => a + b, 0);
  return { totalMs: Math.round(tot / 1000), top: [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v / 1000)]) };
}

const med = a => { const b = a.filter(x => x != null && typeof x === 'number').sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
const medObj = rs => Object.fromEntries(Object.keys(rs[0]).map(k => [k, typeof rs[0][k] === 'number' || rs[0][k] == null ? med(rs.map(r => r[k])) : rs.map(r => r[k]).join('/')]));

(async () => {
  // outside sites fail (as offline: a proxy that answers nothing, local addresses go direct) - NOT page.route(): routing turns
  // Chrome's HTTP cache off, so a reload would download everything again
  const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' } });
  const out = { runs: RUNS, when: new Date().toISOString(), results: {} };
  for (const u of URLS) out.results[u] = { url: u, profiles: {} };
  for (const [name, kind] of PROFILES) {
    const phone = kind === 'desktop' ? false : kind;
    const rs = Object.fromEntries(URLS.map(u => [u, []]));
    for (let i = 0; i < RUNS; i++) for (const u of (i % 2 ? URLS.slice().reverse() : URLS)) {
      URL0 = u; const r = await session(browser, phone, null); rs[u].push(r);
      console.log(name, u, 'run', i + 1, 'first', JSON.stringify(r.first), '\n   refresh', JSON.stringify(r.refresh));
    }
    for (const u of URLS) out.results[u].profiles[name] = { first: medObj(rs[u].map(r => r.first)), refresh: medObj(rs[u].map(r => r.refresh)), all: rs[u].map(r => ({ first: r.first, refresh: r.refresh })) };
    if (PROF) for (const u of URLS) {
      URL0 = u; const r = await session(browser, phone, true);
      const t = topSelf(r.prof, 40), tag = kind + (URLS.length > 1 ? '-' + new URL(u).port : '');
      fs.mkdirSync(PROF, { recursive: true });
      fs.writeFileSync(PROF + '/profile-' + tag + '.json', JSON.stringify(t, null, 1));
      fs.writeFileSync(PROF + '/raw-' + tag + '.cpuprofile', JSON.stringify(r.prof));
      console.log(name, u, 'profile total', t.totalMs, 'ms'); t.top.slice(0, 15).forEach(x => console.log('   ', x[1], x[0]));
    }
  }
  await browser.close();
  for (const u of URLS) for (const [n, v] of Object.entries(out.results[u].profiles)) for (const k of ['first', 'refresh']) console.log(u, n, k.padEnd(7), JSON.stringify(v[k]));
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(URLS.length > 1 ? out : Object.assign({ runs: RUNS, when: out.when }, out.results[URLS[0]]), null, 1));
})();
