// What a REFRESH of SnakeList spends its main thread on (Chrome performance trace, v7.02).
//   node tools/perf/trace-refresh.js <url> <phone|desktop> [out-prefix]
// First load as a returning visitor, 3 s quiet, the opening's "played at" moved 5 min back, then a traced reload until usable.
// Prints: time per top-level kind of work (HTML parsing, script, style, layout, paint, GC), the long tasks (> 50 ms) with what
// they were, and the scripts/functions with the most time. out-prefix.json keeps the summary (the raw trace is large: out-prefix.trace.json).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const URL0 = process.argv[2] || 'http://127.0.0.1:9201/', phone = (process.argv[3] || 'desktop') === 'phone', OUT = process.argv[4] || null;
(async () => {
  const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' } });
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 860 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => { if (sessionStorage.getItem('__seeded')) return; sessionStorage.setItem('__seeded', '1');
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027']) localStorage.setItem(k, '1'); localStorage.setItem('sl-consent', 'essential'); });
  const cdp = await ctx.newCDPSession(p);
  if (phone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto(URL0, { waitUntil: 'commit' });
  await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 100 });
  await p.waitForTimeout(3000);
  await p.evaluate(() => { try { if (sessionStorage.getItem('sl-opening-at')) sessionStorage.setItem('sl-opening-at', String(Date.now() - 5 * 60000)); } catch (e) {} });
  const events = [];
  cdp.on('Tracing.dataCollected', e => { for (const ev of e.value) events.push(ev); });
  const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.stack', 'v8.execute', 'v8', 'blink.user_timing', 'loading', 'toplevel', 'disabled-by-default-v8.gc'] } });
  const t0 = Date.now();
  await p.reload({ waitUntil: 'commit' });
  await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 100 });
  const usable = Date.now() - t0;
  await p.waitForTimeout(500);
  await cdp.send('Tracing.end'); await done;
  await browser.close();
  if (OUT) fs.writeFileSync(OUT + '.trace.json', JSON.stringify({ traceEvents: events }));
  // the renderer main thread of the NEW page: the thread with the most ParseHTML
  const byTid = {}; for (const e of events) if (e.name === 'ParseHTML') byTid[e.pid + ':' + e.tid] = (byTid[e.pid + ':' + e.tid] || 0) + (e.dur || 0);
  const main = Object.entries(byTid).sort((a, b) => b[1] - a[1])[0][0];
  const ev = events.filter(e => e.pid + ':' + e.tid === main && e.ph === 'X' && e.dur != null).sort((a, b) => a.ts - b.ts);
  const nav = events.find(e => e.name === 'navigationStart' && e.pid + ':' + e.tid === main) || ev[0];
  const T0 = Math.min(...events.filter(e => e.pid + ':' + e.tid === main && e.ts).map(e => e.ts));
  const tasks = ev.filter(e => e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask');
  // kinds of work: self time of the interesting events (children subtracted)
  const KIND = { ParseHTML: 'parse HTML', EvaluateScript: 'script', FunctionCall: 'script', 'v8.compile': 'compile', 'v8.compileModule': 'compile', TimerFire: 'script', EventDispatch: 'script', FireAnimationFrame: 'script', RunMicrotasks: 'script', 'V8.GCScavenger': 'GC', MajorGC: 'GC', MinorGC: 'GC', 'V8.GC_MARK_COMPACTOR': 'GC', UpdateLayoutTree: 'style', Layout: 'layout', Paint: 'paint', PrePaint: 'paint', Layerize: 'paint', 'Decode Image': 'image decode', ParseAuthorStyleSheet: 'parse CSS', 'V8.ParseFunctions': 'compile', 'v8.parseOnBackground': 'compile', 'V8.CompileCode': 'compile' };
  const stack = [], kinds = {}, scripts = {}, funcs = {};
  const label = e => { const d = e.args && e.args.data || {}; if (e.name === 'EvaluateScript') return 'eval ' + (d.url || '').replace(/^https?:\/\/[^/]+/, '') + ':' + d.lineNumber; if (e.name === 'FunctionCall') return 'fn ' + (d.functionName || '?') + ' ' + (d.url || '').replace(/^https?:\/\/[^/]+/, '') + ':' + d.lineNumber; if (e.name === 'ParseHTML') return 'ParseHTML ' + (d.startLine || ''); if (e.name === 'TimerFire' || e.name === 'EventDispatch') return e.name + ' ' + (d.type || d.timerId || ''); return e.name; };
  for (const e of ev) {
    while (stack.length && stack[stack.length - 1].ts + stack[stack.length - 1].dur <= e.ts) stack.pop();
    const k = KIND[e.name];
    if (k) {
      // subtract from the nearest classified parent
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].__k) { kinds[stack[i].__k] -= e.dur; break; }
      kinds[k] = (kinds[k] || 0) + e.dur; e.__k = k;
      if (e.name === 'EvaluateScript' || e.name === 'FunctionCall') { const l = label(e); scripts[l] = (scripts[l] || 0) + e.dur; }
    }
    stack.push(e);
  }
  const long = tasks.filter(t => t.dur > 50000).map(t => {
    const inside = ev.filter(e => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && KIND[e.name]).sort((a, b) => b.dur - a.dur);
    return { at: Math.round((t.ts - T0) / 1000), ms: Math.round(t.dur / 1000), what: inside.slice(0, 3).map(e => label(e) + ' ' + Math.round(e.dur / 1000)) };
  });
  const r = { url: URL0, profile: phone ? 'phone 4x CPU' : 'desktop', usableMs: usable,
    kindsMs: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, Math.round(v / 1000)]).sort((a, b) => b[1] - a[1])),
    topScripts: Object.entries(scripts).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => [k, Math.round(v / 1000)]),
    longTasks: long };
  console.log(JSON.stringify(r, null, 1));
  if (OUT) fs.writeFileSync(OUT + '.json', JSON.stringify(r, null, 1));
})();
