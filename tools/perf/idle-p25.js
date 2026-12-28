// P25: what keeps the main thread busy while the page sits idle? (docs/quality/perf-p25.md)
//   node tools/perf/idle-p25.js <url> [stage] [scroll=top|list] [seconds=8]
// Phone 390x844, 4x CPU. Loads the page as a returning visitor, waits for the opening to end, then records a CPU
// profile while nobody touches the page and prints self time per function (top 25) and per script, plus the
// requestAnimationFrame callbacks per second, interval callbacks per second and the requests made while idle.
// FX=lite / FX=full: localStorage sl-fx (christmas/xmas.js lighter effects forced on / never).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL0 = process.argv[2] || 'http://127.0.0.1:9901/';
const STAGE = process.argv[3] || '';
const WHERE = process.argv[4] || 'top';
const SECS = +(process.argv[5] || 8);
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027',
  'sl-season:seen:xmas2026', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027', 'sl-season:seen:kings2027'];
(async () => {
  const browser = await chromium.launch({ proxy: /127\.0\.0\.1|localhost/.test(URL0) ? undefined : { server: process.env.HTTPS_PROXY } });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  await p.addInitScript(([skip, fx]) => {
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); if (fx) localStorage.setItem('sl-fx', fx);
    window.__c = { raf: {}, int: {} };
    const where = () => { const s = (new Error().stack || '').split('\n')[3] || ''; return s.replace(/^\s*at\s*/, '').replace(/\?v=[^:]*/, '').replace(/https?:\/\/[^/]+\//, '').slice(0, 90); };
    const R = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = function (f) { const w = where(); return R(function (t) { __c.raf[w] = (__c.raf[w] || 0) + 1; return f(t); }); };
    const SI = window.setInterval.bind(window);
    window.setInterval = function (f, ms) { const w = where() + ' @' + ms + 'ms'; return SI(function () { __c.int[w] = (__c.int[w] || 0) + 1; return typeof f === 'function' ? f() : 0; }, ms); };
  }, [SKIP, process.env.FX || '']);
  const url = STAGE ? URL0 + (URL0.includes('?') ? '&' : '?') + 'season-preview=' + STAGE : URL0;
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 200 });
  await p.waitForTimeout(6000);
  if (WHERE === 'list') await p.evaluate(() => document.querySelector('#grid').scrollIntoView());
  await p.waitForTimeout(2000);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const reqs = []; p.on('request', (r) => reqs.push(r.url().slice(0, 110)));
  await p.evaluate(() => { __c.raf = {}; __c.int = {}; });
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  await p.waitForTimeout(SECS * 1000);
  const { profile } = await cdp.send('Profiler.stop');
  const c = await p.evaluate(() => __c);
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const dt = {}; for (let i = 0; i < profile.samples.length; i++) dt[profile.samples[i]] = (dt[profile.samples[i]] || 0) + (profile.timeDeltas[i] || 0);
  const fn = {}, file = {};
  for (const [id, us] of Object.entries(dt)) {
    const n = byId.get(+id), cf = n.callFrame;
    const f = cf.url.replace(/\?v=.*/, '').replace(/https?:\/\/[^/]+\//, '') || '(' + cf.functionName + ')';
    const k = (cf.functionName || '(anon)') + ' ' + f + ':' + (cf.lineNumber + 1);
    fn[k] = (fn[k] || 0) + us; file[f] = (file[f] || 0) + us;
  }
  // native work (querySelector, drawImage ...) charged to the script function that called it
  const parent = new Map(); profile.nodes.forEach((n) => (n.children || []).forEach((c) => parent.set(c, n.id)));
  const caller = {};
  for (const [id, us] of Object.entries(dt)) {
    let n = byId.get(+id); if (n.callFrame.url || /^\((program|idle|garbage collector|root)\)$/.test(n.callFrame.functionName)) continue;
    let q = n; while (q && !q.callFrame.url) q = byId.get(parent.get(q.id));
    if (!q) continue; const cf = q.callFrame;
    const k = n.callFrame.functionName + ' <- ' + (cf.functionName || '(anon)') + ' ' + cf.url.replace(/\?v=.*/, '').replace(/https?:\/\/[^/]+\//, '') + ':' + (cf.lineNumber + 1);
    caller[k] = (caller[k] || 0) + us;
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => '  ' + (v / 1000 / SECS).toFixed(1).padStart(7) + ' ms/s  ' + k).join('\n');
  console.log(`== ${url} (${WHERE}), ${SECS}s idle, 4x CPU\n-- self time per script:\n${top(file, 12)}\n-- per function:\n${top(fn, 25)}`);
  console.log('-- native calls by script caller:\n' + top(caller, 15));
  console.log('-- rAF callbacks/s by caller:\n' + top(Object.fromEntries(Object.entries(c.raf).map(([k, v]) => [k, v * 1000])), 12).replace(/ms\/s/g, '/s   '));
  console.log('-- interval callbacks/s by caller:\n' + top(Object.fromEntries(Object.entries(c.int).map(([k, v]) => [k, v * 1000])), 15).replace(/ms\/s/g, '/s   '));
  console.log('-- requests while idle: ' + reqs.length + '\n' + reqs.slice(0, 15).map((r) => '  ' + r).join('\n'));
  await browser.close();
})();
