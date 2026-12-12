// What the browser actually paints on SnakeList (computed styles of real elements), light and dark theme - the source of the
// video brand guide's colour and type tables.   PORT=9225 node tools/video/tokens6.js OUT.json
const L = require('./capture/lib');
const fs = require('fs');
const ELS = {
  'page background (body)': 'body', 'page gradient (.sl-root::before)': '.sl-root', 'card (.card)': '#grid .card', 'card name (.card-name)': '#grid .card .card-name',
  'scientific name (.card-sci)': '#grid .card .card-sci, #grid .card i', 'Mark Seen button (.seen-btn)': '#grid .card .seen-btn', 'See more info (.map-btn)': '#grid .card .map-btn',
  'tag chip (.tag)': '#grid .card .tag, #grid .card .chip', 'active tab (.tab-btn.active)': '.tab-btn.active, .tab-btn[aria-selected="true"]', 'search box (#search)': '#search',
  'filter button': '.filter-btn, .dd-btn, .fdrop > button', 'eyebrow (.eyebrow)': '.eyebrow', 'wordmark text (.sl-titletext)': '.sl-titletext', 'counter number': '.count-num, #seen-count, .stat b',
};
(async () => {
  const b = await L.launch(); const out = {};
  for (const theme of ['light', 'dark']) {
    const p = await L.openPage(b, { view: { width: 1366, height: 900 }, dsf: 1, demo: true, seed: { 'snakelist.theme': theme, 'sl-open-theme': theme } });
    await L.go(p, 'index.html?christmas=off&logo=normal', 'load');
    await p.waitForFunction(() => window.__introDone && document.querySelectorAll('#grid .card').length > 8, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    out[theme] = await p.evaluate((ELS) => {
      const r = {};
      for (const [k, sel] of Object.entries(ELS)) {
        const e = document.querySelector(sel); if (!e) { r[k] = null; continue; }
        const c = getComputedStyle(e), be = k.includes('::before') ? getComputedStyle(e, '::before') : null;
        r[k] = { selector: sel, color: c.color, background: (be || c).backgroundColor, backgroundImage: ((be || c).backgroundImage || '').slice(0, 220), border: c.borderTopColor + ' ' + c.borderTopWidth,
          radius: c.borderRadius, font: c.fontWeight + ' ' + c.fontSize + '/' + c.lineHeight + ' ' + c.fontFamily.split(',')[0], letterSpacing: c.letterSpacing, textTransform: c.textTransform };
      }
      const cs = getComputedStyle(document.documentElement); r.vars = {};
      ['--bg', '--page-under', '--surface', '--surface-hover', '--border', '--text', '--text-muted', '--gold', '--gold-fill', '--gold-soft', '--moss', '--on-fill', '--rust', '--chip-lift', '--ds-primary', '--ds-on-primary', '--mark-grad', '--sl-check', '--sl-snake'].forEach((v) => { r.vars[v] = cs.getPropertyValue(v).trim() || getComputedStyle(document.querySelector('[data-sl-theme]') || document.body).getPropertyValue(v).trim(); });
      r.fontsLoaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight + ' ' + f.style).filter((v, i, a) => a.indexOf(v) === i);
      return r;
    }, ELS);
    await p.ctx.close();
  }
  await b.close();
  fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); console.log('ok');
})();
