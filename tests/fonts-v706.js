// v7.06 pages2: do the species / country pages really render their headings in Fraunces, without layout jumps?
//   PORT=<port> node tests/fonts-v706.js [--shots before|after] [--no-assert]
// For 3 species pages + a country page, desktop 1366x900 and phone 390x844 (throttled: slow 4G + 4x CPU):
//  - document.fonts has a loaded Fraunces face, and Chromium's renderer reports Fraunces as the font actually used for
//    the <h1> (CDP CSS.getPlatformFontsForNode - the real glyphs, not just the CSS font-family)
//  - cumulative layout shift (PerformanceObserver 'layout-shift', the first 6 s) and when the font finished
//  - with --shots: JPEG screenshots of the page top into docs/evidence/pages2-v706/<label>-<page>-<vp>.jpg
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 9265, BASE = 'http://127.0.0.1:' + PORT + '/';
const args = process.argv.slice(2), SHOTS = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : '', ASSERT = !args.includes('--no-assert');
const PAGES = [['taipan', 'species/inland-taipan-oxyuranus-microlepidotus.html'], ['gtp', 'species/green-tree-python-morelia-viridis.html'],
  ['boomslang', 'species/boomslang-dispholidus-typus.html'], ['brazil', 'species/country/brazil.html']];
let passes = 0, fails = 0; const ok = (c, m) => { if (c) passes++; else fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch(); const out = [];
  for (const vp of [{ n: 'desktop', w: 1366, h: 900 }, { n: 'phone', w: 390, h: 844, m: 1 }]) {
    for (const [lab, path] of PAGES) {
      const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.m, hasTouch: !!vp.m, deviceScaleFactor: vp.m ? 2 : 1 });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
      await ctx.addInitScript(() => { try { localStorage.setItem('sl-consent', 'essential'); } catch (e) {}
        window.__cls = 0; window.__shifts = [];
        try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push([Math.round(e.startTime), +e.value.toFixed(4)]); } }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
        window.__fontAt = 0; try { document.fonts.addEventListener('loadingdone', () => { if (!window.__fontAt) window.__fontAt = Math.round(performance.now()); }); } catch (e) {} });
      const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
      await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.goto(BASE + path, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(6000);
      const r = await p.evaluate(() => { const h = document.querySelector('h1'), cs = getComputedStyle(h);
        const faces = [...document.fonts].filter(f => /Fraunces/.test(f.family) && !/Fallback/.test(f.family)).map(f => f.family + ' ' + f.style + ' ' + f.weight + ' ' + f.status);
        return { ff: cs.fontFamily, fw: cs.fontWeight, fs: cs.fontSize, check: document.fonts.check('700 32px Fraunces'), faces, cls: +window.__cls.toFixed(4), shifts: window.__shifts.slice(0, 6), fontAt: window.__fontAt, h1h: Math.round(h.getBoundingClientRect().height) }; });
      await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
      const doc = await cdp.send('DOM.getDocument'); const q = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: 'h1' });
      const pf = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: q.nodeId }); r.rendered = pf.fonts.map(f => f.familyName + (f.isCustomFont ? ' (web font)' : '') + ' x' + f.glyphCount).join(', ');
      const tag = vp.n + ' ' + lab; out.push(Object.assign({ page: lab, vp: vp.n }, r));
      console.log(tag + ': h1 ' + r.fw + ' ' + r.fs + ' renders: ' + r.rendered + ' | CLS ' + r.cls + ' ' + JSON.stringify(r.shifts) + ' | font done ' + r.fontAt + ' ms');
      if (ASSERT) {
        ok(r.faces.some(f => /loaded/.test(f)) && r.check, tag + ': document.fonts has Fraunces loaded (' + r.faces.join('; ') + ')');
        ok(/^Fraunces/.test(r.rendered) && /web font/.test(r.rendered), tag + ': the h1 is drawn with Fraunces (' + r.rendered + ')');
        // Known exception (docs/quality/pages2-v706.md): on the desktop Green Tree Python "pro" page the 58px name fits one
        // line in Fraunces but two in the fallback (Fraunces' optical size makes it ~3% narrower at 58px than at text
        // sizes), and the December Christmas icon added to the h1 at ~6 s pushes it back to two lines: up to ~0.075.
        const lim = (lab === 'gtp' && vp.n === 'desktop') ? 0.08 : 0.05;
        ok(r.cls <= lim, tag + ": layout shift " + r.cls + " (<= " + lim + "; Google good < 0.1)");
      }
      if (SHOTS) { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        await p.screenshot({ path: 'docs/evidence/pages2-v706/' + SHOTS + '-' + lab + '-' + vp.n + '.jpg', type: 'jpeg', quality: 78, clip: { x: 0, y: 0, width: vp.w, height: Math.min(vp.h, vp.m ? 700 : 620) } }); }
      await ctx.close();
    }
  }
  await b.close();
  require('fs').writeFileSync('/tmp/claude-0/s/567477170536/scratchpad/pages2/fonts-' + (SHOTS || 'run') + '.json', JSON.stringify(out, null, 1));
  if (ASSERT) { console.log('\n' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0); }
})();
