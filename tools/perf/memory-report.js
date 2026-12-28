// Markdown tables from tools/perf/memory-bench.js results (docs/perf/memory-p27/README.md).
//   node tools/perf/memory-report.js before.json [after.json]
// One row per reading: total = renderer + GPU + browser + utility processes (Pss, MB; headless Chromium, WebGL in software),
// renderer = the page's own process, JS heap after GC, DOM nodes, listeners, decoded size of the <img>s with a box on screen,
// WebGL contexts alive, requestAnimationFrame callbacks per second. With two files: before -> after for readings of the same label.
const A = require(require('path').resolve(process.argv[2]));
const B = process.argv[3] ? require(require('path').resolve(process.argv[3])) : null;
const f = (v) => (v == null ? '-' : typeof v === 'number' ? (Math.round(v * 10) / 10).toString() : String(v));
const shown = (q) => (q.img ? (q.img.shownMB != null ? q.img.shownMB : q.img.decodedMB) : null);
const row = (q) => [q.totalPssMB, q.rendererPssMB, q.gpuPssMB, q.heapUsedMB, q.nodes, q.listeners, shown(q), q.webgl ? q.webgl.live : null, q.rafPerSec];
const COLS = ['total MB', 'renderer MB', 'GPU MB', 'JS heap MB', 'DOM nodes', 'listeners', 'shown img MB', 'WebGL', 'rAF/s'];
const out = [];
for (const key of Object.keys(A.scenarios)) {
  const a = A.scenarios[key], b = B && B.scenarios[key];
  out.push(`\n#### ${key}` + (a.timing ? ` (app ready ${a.timing.appReadyMs} ms, LCP ${a.timing.lcpMs} ms` + (b && b.timing ? ` -> after: app ready ${b.timing.appReadyMs} ms, LCP ${b.timing.lcpMs} ms` : '') + ')' : ''));
  if (a.error) out.push(`(before: error ${a.error})`);
  if (b && b.error) out.push(`(after: error ${b.error})`);
  out.push('| reading | ' + COLS.join(' | ') + ' |'); out.push('|---|' + COLS.map(() => '---').join('|') + '|');
  const bl = {}; if (b && b.readings) for (const q of b.readings) bl[q.label.replace(/ \((did not open|no 3D room|canvas|timeout|no canvas)\)/, '')] = q;
  for (const q of a.readings || []) {
    const k = q.label.replace(/ \((did not open|no 3D room|canvas|timeout|no canvas)\)/, ''), r = row(q), s = bl[k] ? row(bl[k]) : null;
    out.push('| ' + q.label + ' | ' + r.map((v, i) => s ? f(v) + ' → ' + f(s[i]) : f(v)).join(' | ') + ' |');
    if (bl[k]) delete bl[k];
  }
  for (const k in bl) out.push('| ' + k + ' (after only) | ' + row(bl[k]).map((v) => '→ ' + f(v)).join(' | ') + ' |');
}
console.log(out.join('\n'));
