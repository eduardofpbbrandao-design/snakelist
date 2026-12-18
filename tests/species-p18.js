// Run: python3 build-site.py, serve the repo with UTF-8 headers, then
//   PORT=<port> node tests/species-p18.js
// p18 species pages (docs/quality/species-p18.md): field-guide hero, Quick facts with source labels, sections in reading order,
// no empty headings, no inline "Not yet documented" lines (one card at the end instead), references present and de-duplicated,
// every source link lands on a reference, no sideways scroll at 320, no page errors, layout shift ~0.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 9407, BASE = 'http://127.0.0.1:' + PORT + '/species/';
const PAGES = {
  viper: ['western-diamond-backed-rattlesnake-crotalus-atrox', ['overview', 'where', 'size', 'diet-behaviour', 'life-cycle', 'conservation', 'danger', 'venom', 'facts', 'taxonomy', 'sources']],
  elapid: ['indian-cobra-naja-naja', ['overview', 'where', 'danger', 'venom', 'taxonomy', 'sources']],
  python: ['burmese-python-python-bivittatus', ['overview', 'where', 'size', 'conservation', 'danger', 'taxonomy', 'sources']],
  colubrid: ['grass-snake-natrix-natrix', ['where', 'danger', 'taxonomy', 'sources']],
  blind: ['brahminy-blindsnake-indotyphlops-braminus', ['overview', 'where', 'danger', 'taxonomy', 'sources']],
  sea: ['yellow-bellied-sea-snake-hydrophis-platurus', ['where', 'danger', 'taxonomy', 'sources']],
  fossil: ['titanoboa-titanoboa-cerrejonensis', ['fossil', 'range', 'sources']],
  nophoto: ['barkly-tableland-death-adder-acanthophis-hawkei', ['where', 'danger', 'taxonomy', 'sources']],
};
const ORDER = ['overview', 'where', 'size', 'diet-behaviour', 'life-cycle', 'conservation', 'danger', 'facts', 'taxonomy', 'similar', 'media', 'yours', 'gaps', 'sources'];
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('FAIL', m); } }
(async () => {
  const b = await chromium.launch();
  for (const [k, [slug, want]] of Object.entries(PAGES)) {
    for (const [vn, vp, mob] of [['320', { width: 320, height: 720 }, true], ['390', { width: 390, height: 844 }, true], ['1366', { width: 1366, height: 768 }, false]]) {
      const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob });
      await ctx.addInitScript(() => {
        try { localStorage.setItem('sl-consent', 'essential'); } catch (e) {}
        window.__cls = 0;
        try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
      });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(e.message));
      const r = await p.goto(BASE + slug + '.html', { waitUntil: 'load' });
      await p.waitForTimeout(600);
      const tag = k + '@' + vn;
      ok(r.status() === 200, tag + ' loads');
      const d = await p.evaluate(() => {
        const q = s => [...document.querySelectorAll(s)];
        const secs = q('.sv-secs > section').map(s => s.id);
        const emptyH = q('.sv-secs section h2, .sv-secs section h3, .sv-secs section h4').filter(h => {
          if (h.tagName === 'H2') return (h.parentElement.textContent.length - h.textContent.length) < 20;
          let n = h.nextElementSibling; return !n || /^H[234]$/.test(n.tagName) && n.tagName <= h.tagName;
        }).map(h => h.textContent.trim());
        const refs = q('#sources .sp-refs li');
        const hrefs = refs.map(li => (li.querySelector('a[href^="http"]') || {}).href).filter(Boolean);
        const badLinks = q('a[href^="#src-"]').filter(a => !document.getElementById(a.getAttribute('href').slice(1))).length;
        const tocBad = q('.sv-toclist a').filter(a => !document.getElementById(a.getAttribute('href').slice(1))).length;
        return {
          secs, emptyH, nrefs: refs.length, dupRefs: hrefs.length - new Set(hrefs).size, badLinks, tocBad,
          cites: q('sup.sp-ref').length, srcChips: q('.p18-src a').length, qs: q('.p18-qs a').length,
          inlineNd: q('.sv-secs .sx-nd').length + (/No species-specific source yet/.test((document.querySelector('.sv-secs')||{}).textContent||'') ? 1 : 0),
          unkTiles: q('.fg-qf > div').filter(d => /verified source|no checked source/i.test(d.textContent)).length,
          tiles: q('.fg-qf > div').length, qfH: (document.querySelector('.p18-qf h2') || {}).textContent,
          dgBadge: !!document.querySelector('.fg-badges .p18-dgb'), fossil: !!document.querySelector('.fg-fossil'),
          sw: document.documentElement.scrollWidth, iw: innerWidth,
          tocPos: getComputedStyle(document.querySelector('.sv-toc')).position,
          heroImg: (() => { const i = document.querySelector('.fg-hero .sp-photo img:not(.p18-bg)'); return i ? [i.naturalWidth, i.getBoundingClientRect().height] : null; })(),
          titles: q('[title]').filter(e => !/^(svg|title|link|style|abbr)$/i.test(e.tagName) && e.closest('main')).length,
        };
      });
      ok(errs.length === 0, tag + ' no page errors ' + errs.join(' | '));
      ok(d.sw <= d.iw + 1, tag + ' no sideways scroll (' + d.sw + ' > ' + d.iw + ')');
      for (const s of want) ok(d.secs.includes(s) || (s === 'venom' && d.secs.includes('danger')), tag + ' section #' + s + ' present');
      if (k === 'viper' || k === 'elapid') ok(await p.$('#venom') !== null, tag + ' Venom is inside Danger to humans');
      ok(!d.secs.includes('venom'), tag + ' no separate Venom section (it is part of Danger to humans)');
      if (!d.fossil) {
        const idx = d.secs.map(s => ORDER.indexOf(s)).filter(i => i >= 0);
        ok(idx.every((v, i) => !i || v > idx[i - 1]), tag + ' sections in field-guide order: ' + d.secs.join(','));
        ok(d.dgBadge, tag + ' hero has the Danger to humans badge');
      }
      ok(d.emptyH.length === 0, tag + ' no empty headings: ' + d.emptyH.join(' / '));
      ok(d.inlineNd === 0, tag + ' no inline "Not yet documented" lines inside sections');
      ok(d.qfH === 'Quick facts', tag + ' Quick facts heading');
      ok(d.tiles >= 3, tag + ' quick facts tiles (' + d.tiles + ')');
      ok(d.unkTiles === 0, tag + ' no empty "no source" tiles in Quick facts');
      if (d.cites) { ok(d.nrefs > 0, tag + ' references listed'); ok(d.srcChips > 0, tag + ' sections show source labels'); }
      ok(d.dupRefs === 0, tag + ' no duplicate references (' + d.dupRefs + ')');
      ok(d.badLinks === 0, tag + ' every source link lands on a reference');
      ok(d.tocBad === 0, tag + ' every contents link has its section');
      ok(d.titles === 0, tag + ' no hover title tooltips');
      if (vn === '1366') ok(d.tocPos === 'sticky', tag + ' contents list sticky on desktop');
      const cls = await p.evaluate(() => window.__cls);
      ok(cls < 0.05, tag + ' layout shift ' + cls.toFixed(3));
      await ctx.close();
    }
  }
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
