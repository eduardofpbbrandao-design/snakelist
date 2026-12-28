// Load profile: layout-shift sources (with their nodes), long tasks and the request waterfall. node tools/perf/profile.js URL [phone|desktop] [fresh]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL0 = process.argv[2] || 'http://127.0.0.1:9011/';
const PHONE = process.argv[3] !== 'desktop';
const FRESH = process.argv[4] === 'fresh';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(PHONE ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage();
  const host = new URL(URL0).host;
  await p.route(u => new URL(u.href || u).host !== host, r => r.abort());
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (PHONE) {
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  const reqs = {}; const t0 = Date.now();
  cdp.on('Network.requestWillBeSent', e => { reqs[e.requestId] = { url: e.request.url.replace(URL0, ''), st: Date.now() - t0, type: e.type, init: e.initiator && e.initiator.type }; });
  cdp.on('Network.loadingFinished', e => { if (reqs[e.requestId]) { reqs[e.requestId].end = Date.now() - t0; reqs[e.requestId].bytes = e.encodedDataLength; } });
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
  p.on('pageerror', e => console.log('PAGEERR', String(e).slice(0, 200)));
  await p.addInitScript((fresh) => {
    window.__pm = { shifts: [], lt: [], marks: [] };
    const desc = n => { if (!n) return '?'; if (n.nodeType !== 1) n = n.parentElement; if (!n) return '?'; return n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.') : ''); };
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) __pm.shifts.push([Math.round(e.startTime), +e.value.toFixed(4), (e.sources || []).map(s => desc(s.node) + ' ' + JSON.stringify([s.previousRect.x, s.previousRect.y, s.previousRect.width, s.previousRect.height, "->", s.currentRect.x, s.currentRect.y, s.currentRect.width, s.currentRect.height])).slice(0, 4)]); }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) __pm.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
    if (!fresh) { for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027']) localStorage.setItem(k, '1'); localStorage.setItem('sl-consent', 'essential'); }
    let lastIntro = false;
    const iv = setInterval(() => { if (window.__introDone && !lastIntro) { lastIntro = true; __pm.marks.push(['introDone', Math.round(performance.now())]); } if (document.querySelector('#grid .card') && !__pm.cardAt) __pm.cardAt = Math.round(performance.now()); }, 50);
    document.addEventListener('DOMContentLoaded', () => __pm.marks.push(['DCL', Math.round(performance.now())]));
  }, FRESH);
  await p.goto(URL0, { waitUntil: 'commit', timeout: 300000 });
  try { await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 100 }); } catch (e) { console.log('not usable'); }
  console.log('usable at', Date.now() - t0);
  await p.waitForTimeout(5000);
  const m = await p.evaluate(() => __pm);
  console.log('marks', JSON.stringify(m.marks), 'cardAt', m.cardAt);
  console.log('LONG TASKS', m.lt.length, 'sum', m.lt.reduce((a, b) => a + b[1], 0));
  console.log(JSON.stringify(m.lt.filter(x => x[1] > 150)));
  let cls = 0; console.log('SHIFTS', m.shifts.length);
  for (const s of m.shifts) { cls += s[1]; if (s[1] > 0.02) console.log(JSON.stringify(s)); }
  console.log('CLS', cls);
  const rl = Object.values(reqs).sort((a, b) => a.st - b.st);
  let tb = 0; for (const r of rl) { tb += r.bytes || 0; console.log(String(r.st).padStart(6), String(r.end).padStart(6), String(r.bytes).padStart(9), r.type, r.url.slice(0, 90)); }
  console.log('total', tb, rl.length);
  await browser.close();
})();
