// Who forces the style recalculations / layouts of a phone first load (P18 perf).
//   node tools/perf/trace-p18.js [url=http://127.0.0.1:9431/] [out-prefix]
// Cold cache, 390x844 phone, 4x CPU, slow 4G, returning visitor. Traces until usable + 3 s, then prints:
// style recalcs and layouts grouped by the JS function that forced them (top of the stack; 'async/no stack' = the browser's own
// frame update), with count, total ms and elements; the biggest single recalcs; kinds of work.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const URL0 = process.argv[2] || 'http://127.0.0.1:9431/', OUT = process.argv[3] || null;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const host = new URL(URL0).host;
  await p.route(u => new URL(u.href || u).host !== host, r => r.abort());
  await p.addInitScript(() => {
    for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027']) localStorage.setItem(k, '1');
    localStorage.setItem('sl-consent', 'essential');
  });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const events = [];
  cdp.on('Tracing.dataCollected', e => { for (const ev of e.value) events.push(ev); });
  const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.stack', 'v8.execute', 'blink.user_timing', 'loading', 'toplevel'].concat(process.env.INV ? ['disabled-by-default-devtools.timeline.invalidationTracking'] : []) } });
  const t0 = Date.now();
  await p.goto(URL0, { waitUntil: 'commit', timeout: 300000 });
  await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 200 });
  const usable = Date.now() - t0;
  await p.waitForTimeout(3000);
  await cdp.send('Tracing.end'); await done;
  await browser.close();
  const byTid = {}; for (const e of events) if (e.name === 'ParseHTML') byTid[e.pid + ':' + e.tid] = (byTid[e.pid + ':' + e.tid] || 0) + (e.dur || 0);
  const main = Object.entries(byTid).sort((a, b) => b[1] - a[1])[0][0];
  const ev = events.filter(e => e.pid + ':' + e.tid === main && e.ph === 'X' && e.dur != null).sort((a, b) => a.ts - b.ts);
  const T0 = Math.min(...ev.map(e => e.ts));
  // innermost enclosing JS frame for each recalc/layout = attribution when no stack trace
  const jsStack = [];
  const groups = {}, big = [];
  const fnOf = e => { const d = e.args && e.args.data || {}; return (d.functionName || '(anon)') + ' @' + (d.url || '').replace(/^https?:\/\/[^/]+\//, '') + ':' + d.lineNumber; };
  for (const e of ev) {
    while (jsStack.length && jsStack[jsStack.length - 1].ts + jsStack[jsStack.length - 1].dur <= e.ts) jsStack.pop();
    if (e.name === 'FunctionCall' || e.name === 'EvaluateScript' || e.name === 'TimerFire' || e.name === 'FireAnimationFrame' || e.name === 'EventDispatch') { jsStack.push(e); continue; }
    if (e.name !== 'UpdateLayoutTree' && e.name !== 'Layout') continue;
    const bd = e.args && (e.args.beginData || {}) ;
    const st = (bd && bd.stackTrace) || (e.args && e.args.data && e.args.data.stackTrace);
    let who;
    if (st && st.length) who = st.slice(0, 2).map(f => (f.functionName || '(anon)') + ':' + f.lineNumber).join(' < ');
    else if (jsStack.length) { const j = jsStack[jsStack.length - 1]; who = 'in ' + (j.name === 'FunctionCall' ? fnOf(j) : j.name + ' ' + ((j.args && j.args.data && (j.args.data.type || j.args.data.url)) || '')); }
    else who = '(frame update, no JS)';
    const key = e.name + ' | ' + who;
    const g = groups[key] || (groups[key] = { n: 0, ms: 0, el: 0 });
    g.n++; g.ms += e.dur / 1000;
    const elc = (e.args && e.args.elementCount) || (bd && bd.elementCount) || (e.args && e.args.data && e.args.data.elementCount) || 0;
    g.el += elc;
    big.push({ at: Math.round((e.ts - T0) / 1000), ms: Math.round(e.dur / 1000), what: e.name, who, el: elc });
  }
  // top-level script work (outermost FunctionCall / EvaluateScript / TimerFire / FireAnimationFrame / EventDispatch), by function
  const topJs = {}; let endTop = 0;
  for (const e of ev) {
    if (!/^(FunctionCall|EvaluateScript|TimerFire|FireAnimationFrame|EventDispatch|RunMicrotasks)$/.test(e.name) || e.ts < endTop) continue;
    endTop = e.ts + e.dur;
    const d = (e.args && e.args.data) || {};
    const k = e.name + ' ' + (e.name === 'FunctionCall' ? fnOf(e) : e.name === 'EvaluateScript' ? (d.url || '').replace(/^https?:\/\/[^/]+\//, '') + ':' + d.lineNumber : (d.type || ''));
    const g = topJs[k] || (topJs[k] = { n: 0, ms: 0 }); g.n++; g.ms += e.dur / 1000;
  }
  const tot = { style: 0, styleN: 0, layout: 0, layoutN: 0 };
  for (const b of big) { if (b.what === 'Layout') { tot.layout += b.ms; tot.layoutN++; } else { tot.style += b.ms; tot.styleN++; } }
  // (INV=1) what invalidated the document before each big style recalc (> 3,000 elements)
  const inv = {};
  if (process.env.INV) {
    const all = events.filter(e => e.pid + ':' + e.tid === main).sort((a, b) => a.ts - b.ts);
    let pend = [];
    for (const e of all) {
      if (/InvalidationTracking/.test(e.name)) { const d = (e.args && e.args.data) || {}; pend.push(e.name.replace('InvalidationTracking', '') + ': ' + [d.reason, d.changedClass && 'class ' + d.changedClass, d.changedAttribute && 'attr ' + d.changedAttribute, d.changedId && 'id ' + d.changedId, d.changedPseudo && 'pseudo ' + d.changedPseudo, d.extraData].filter(Boolean).join(' ') + ' @' + (d.nodeName || '').slice(0, 40)); continue; }
      if (e.name === 'UpdateLayoutTree' && e.ph === 'X') {
        const el = (e.args && e.args.elementCount) || 0;
        if (el > 3000) { const seen = new Set(pend); for (const k of seen) { const g = inv[k] || (inv[k] = { n: 0, ms: 0 }); g.n++; g.ms += e.dur / 1000 / seen.size; } }
        pend = [];
      }
    }
  }
  const r = { usable, totals: tot, topJs: Object.entries(topJs).sort((a, b) => b[1].ms - a[1].ms).slice(0, 30).map(([k, v]) => [Math.round(v.ms), v.n, k]), inv: Object.entries(inv).sort((a, b) => b[1].ms - a[1].ms).slice(0, 60).map(([k, v]) => [Math.round(v.ms), v.n, k]),
    groups: Object.entries(groups).sort((a, b) => b[1].ms - a[1].ms).slice(0, 45).map(([k, v]) => [Math.round(v.ms), v.n, k]),
    biggest: big.sort((a, b) => b.ms - a.ms).slice(0, 30) };
  console.log(JSON.stringify(r, null, 0).replace(/\],\[/g, '],\n[').replace(/\},\{/g, '},\n{'));
  if (OUT) { fs.writeFileSync(OUT + '.json', JSON.stringify(r, null, 1)); }
})();
