// Run: python3 build-site.py, serve the repo with UTF-8 headers, then
//   PORT=<port> node tests/species-v698.js
// v6.98 species page redesign (docs/quality/species.md): every species page (not the five "pro" examples) has its topics as
// cards with a contents list - sticky beside the cards on a computer, a jump menu on a phone; every contents link has its
// card; every [n] citation points into the Sources list; missing topics are named in "Not yet documented"; the photo
// licence credit / "No openly licensed photo yet" are unchanged; "Open the 3D model" opens the 3D viewer; no sideways
// scrolling from 320 px; the JSON-LD still parses.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 9008, BASE = 'http://127.0.0.1:' + PORT + '/species/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PAGES = {
  cobra: 'indian-cobra-naja-naja', viper: 'western-diamond-backed-rattlesnake-crotalus-atrox',
  obscure: 'abor-hills-kukri-snake-oligodon-melanozonatus', hidden: 'barkly-tableland-death-adder-acanthophis-hawkei',
  model: 'burmese-python-python-bivittatus', fossil: 'titanoboa-titanoboa-cerrejonensis', credit: 'common-death-adder-acanthophis-antarcticus'
};
(async () => {
  const b = await chromium.launch();
  for (const vp of [{ n: 'phone320', w: 320, h: 700, m: true }, { n: 'phone390', w: 390, h: 844, m: true }, { n: 'tablet', w: 768, h: 1024, m: true }, { n: 'desk', w: 1366, h: 900, m: false }]) {
    const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.m, hasTouch: vp.m });
    await ctx.addInitScript(() => { try { localStorage.setItem('sl-consent', 'essential'); } catch (e) {} });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
    for (const [k, slug] of Object.entries(PAGES)) {
      if (vp.n !== 'desk' && vp.n !== 'phone390' && !['cobra', 'obscure'].includes(k)) continue;
      const p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      await p.goto(BASE + slug + '.html', { waitUntil: 'load' });
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const toc = document.querySelector('.sv-toc'), links = [...document.querySelectorAll('.sv-toclist a')];
        const ids = links.map(a => a.getAttribute('href').slice(1));
        const refs = [...document.querySelectorAll('sup.sp-ref a')].map(a => a.getAttribute('href').slice(1));
        let ld = true; document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { JSON.parse(s.textContent); } catch (e) { ld = false; } });
        const cs = toc && getComputedStyle(toc);
        return { toc: !!toc, pos: cs && cs.position, ids, missing: ids.filter(i => !document.getElementById(i)), refs: refs.filter(i => !document.getElementById(i)),
          sideways: document.documentElement.scrollWidth - innerWidth, ld, cap: (document.querySelector('.sp-photo figcaption') || {}).textContent || '',
          nophoto: (document.querySelector('.sp-nophoto') || {}).textContent || '', gaps: (document.getElementById('gaps') || {}).textContent || '',
          titles: [...document.querySelectorAll('[title]')].filter(e => e.closest('.sv-layout')).length,
          btn: !!document.querySelector('.sv-tocbtn') && getComputedStyle(document.querySelector('.sv-tocbtn')).display };
      });
      const L = vp.n + ' ' + k + ': ';
      ok(r.toc && r.ids.length >= 4, L + 'has a contents list (' + r.ids.length + ' entries)');
      ok(r.pos === 'sticky', L + 'contents list is sticky');
      ok(!r.missing.length, L + 'every contents link has its card' + (r.missing.length ? ' (missing ' + r.missing + ')' : ''));
      ok(!r.refs.length, L + 'every [n] citation points into Sources');
      ok(r.sideways <= 1, L + 'no sideways scrolling (' + r.sideways + ')');
      ok(r.ld, L + 'JSON-LD parses');
      ok(!r.titles, L + 'no hover title tooltips in the cards');
      ok(vp.w >= 1000 ? r.btn === 'none' : r.btn === 'flex', L + (vp.w >= 1000 ? 'no jump-menu button on a computer' : 'compact jump menu button on a phone/tablet'));
      ok(!errs.length, L + 'no page errors' + (errs.length ? ' ' + errs[0] : ''));
      if (k === 'obscure') ok(/Not yet documented/.test(r.gaps) && /Diet/.test(r.gaps), L + '"Not yet documented" names the missing topics');
      if (k === 'hidden') ok(/No openly licensed photo yet/.test(r.nophoto), L + 'hidden photo still shows "No openly licensed photo yet"');
      if (k === 'credit') ok(/^Photo: .+ · iNaturalist · CC BY 4\.0 · Cropped/.test(r.cap.trim()), L + 'photo credit unchanged: ' + r.cap.trim().slice(0, 70));
      if (k === 'cobra') ok(r.ids.join() .includes('names,classification,identification,range,habitat'), L + 'sections in reading order: ' + r.ids.join(','));
      if (vp.m && vp.w < 1000 && k === 'cobra') {
        await p.click('.sv-tocbtn'); await p.waitForTimeout(200);
        const open = await p.evaluate(() => getComputedStyle(document.querySelector('.sv-toclist')).display !== 'none');
        await p.click('.sv-toclist a[href="#venom"]'); await p.waitForTimeout(900);
        const after = await p.evaluate(() => ({ closed: getComputedStyle(document.querySelector('.sv-toclist')).display === 'none', top: Math.round(document.getElementById('venom').getBoundingClientRect().top), now: document.querySelector('.sv-tocnow').textContent }));
        ok(open && after.closed && after.top >= 0 && after.top < 140, L + 'jump menu opens, jumps to Venom and closes (top ' + after.top + ', now "' + after.now + '")');
      }
      if (k === 'model' && vp.n === 'desk') {
        await p.click('.sv-open3d'); await p.waitForTimeout(1500);
        const dlg = await p.evaluate(() => !![...document.querySelectorAll('dialog[open], [role="dialog"], .sp-rl')].find(d => d.offsetParent !== null || d.open));
        ok(dlg, L + '"Open the 3D model" opens the 3D viewer');
      }
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
