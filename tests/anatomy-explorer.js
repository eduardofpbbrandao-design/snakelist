// Run: python3 build-site.py (or tools/build_about_snakes.py), serve the repo, then
//   PORT=<port> node tests/anatomy-explorer.js [screenshot-dir]
// The Anatomy Explorer on All About Snakes ("Snake anatomy"), v7.04:
// - its files are NOT loaded with the page, only when the chapter comes near the screen (or a #anatomy-<part> link opens it);
// - six layers (Outside, Skeleton, Organs, Muscles, Venom, Senses); every part has a drawing, a number, where / what it does /
//   did you know, a scope badge and sources that point at the page's numbered Sources list;
// - the four fang types redraw the venom layer; zoom in / out / head / reset; drag; tap a number or a shape to choose;
// - keyboard: arrow keys on the layer tabs and the parts list, + / - / 0 on the diagram; deep link #anatomy-heart;
// - desktop 1366 + phone 390, light + dark: no page errors, no sideways scrolling.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 9215, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } else passes++; };
async function open(browser, { phone = false, dark = false, hash = '' } = {}) {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 900 }, deviceScaleFactor: phone ? 2 : 1,
    isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(), errs = [], reqs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('request', r => reqs.push(r.url()));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('sl-consent', 'essential'); } catch (e) {} });
  await p.goto(BASE + 'about-snakes/' + hash, { waitUntil: 'load' });
  return { ctx, p, errs, reqs };
}
async function ready(p) { await p.evaluate(() => document.getElementById('anatomy').scrollIntoView()); await p.waitForSelector('.ax-info h3', { timeout: 15000 }); }
const tag = (o) => (o.phone ? 'phone 390' : 'desktop 1366') + (o.dark ? ' dark' : ' light');

(async () => {
  const browser = await chromium.launch();
  // 1. lazy loading
  {
    const { ctx, p, reqs, errs } = await open(browser);
    await p.waitForTimeout(800);
    ok(!reqs.some(u => /\/anatomy\.(js|css|json)/.test(u)), 'lazy: anatomy files are not loaded with the page');
    await ready(p);
    ok(reqs.filter(u => /\/anatomy\.(js|css|json)/.test(u)).length === 3, 'lazy: js + css + json fetched when the chapter comes near');
    ok(await p.$eval('[data-module=anatomy]', e => e.hidden), 'the simple diagram gives way to the explorer');
    ok(await p.$$eval('#anatomy .as-cols .as-list li', l => l.length) >= 8, 'the text lists under the diagram stay');
    ok(/generalised snake \(representative\)/i.test(await p.$eval('.ax-kick', e => e.textContent)), 'labelled "Generalised snake (representative)"');
    ok(errs.length === 0, 'no page errors (' + errs.join(' | ') + ')');
    await ctx.close();
  }
  // 2. every layer, every part (desktop light)
  {
    const { ctx, p, errs } = await open(browser);
    await ready(p);
    const layers = await p.$$eval('[data-ax-layer]', bs => bs.map(b => b.getAttribute('data-ax-layer')));
    ok(layers.join() === 'ext,skel,org,mus,ven,sen', 'six layers (' + layers.join(', ') + ')');
    const srcIds = await p.$$eval('ol.as-src li[id]', l => l.map(x => x.id));
    let total = 0, bad = [];
    for (const L of layers) {
      await p.click('[data-ax-layer="' + L + '"]');
      await p.waitForTimeout(80);
      const parts = await p.evaluate(() => SL_AX.parts());
      ok(await p.$eval('[data-ax-layer="' + L + '"]', b => b.getAttribute('aria-selected')) === 'true', L + ': tab selected');
      ok(await p.$$eval('.ax-list button', b => b.length) === parts.length, L + ': ' + parts.length + ' parts listed');
      for (const id of parts) {
        await p.click('[data-ax-part="' + id + '"]');
        const r = await p.evaluate((id) => ({
          cur: SL_AX.cur(), shapes: SL_AX.shapes(id), h3: document.querySelector('.ax-info h3').textContent,
          dd: [].map.call(document.querySelectorAll('.ax-dl dd'), d => d.textContent.trim().length),
          scope: !!document.querySelector('.ax-scope'), src: [].map.call(document.querySelectorAll('.ax-src a'), a => a.getAttribute('href')),
          pressed: document.querySelector('[data-ax-part="' + id + '"]').getAttribute('aria-pressed'), hash: location.hash
        }), id);
        total++;
        const fine = r.cur === id && r.shapes > 0 && r.h3 && r.dd.length === 3 && r.dd.every(n => n > 10) && r.scope && r.src.length > 0 &&
          r.src.every(h => srcIds.indexOf(h.slice(1)) >= 0) && r.pressed === 'true' && r.hash === '#anatomy-' + id;
        if (!fine) bad.push(id + ' ' + JSON.stringify(r));
      }
    }
    ok(bad.length === 0 && total >= 45, total + ' parts: drawing, name, where / what / fact, scope, sources in the list, pressed, link' + (bad.length ? ' BAD: ' + bad.join(' ; ') : ''));
    // head parts zoom in; body parts on the outside layer go back to the whole snake
    await p.click('[data-ax-layer="ext"]'); await p.click('[data-ax-part="eye"]'); await p.waitForTimeout(450);
    ok(await p.evaluate(() => SL_AX.zoom()) > 2, 'choosing a head part zooms to the head');
    await p.click('[data-ax-part="ventrals"]'); await p.waitForTimeout(450);
    ok(await p.evaluate(() => SL_AX.zoom()) < 1.05, 'choosing a body part shows the whole snake again');
    await p.click('[data-ax-layer="ven"]'); await p.waitForTimeout(450);
    ok(await p.evaluate(() => SL_AX.zoom()) > 2, 'the Venom layer opens on the head');
    ok(await p.$eval('.ax-fangs', e => !e.hidden), 'fang types shown on the Venom layer');
    // fang types
    const fangs = await p.$$eval('[data-ax-fang]', bs => bs.map(b => b.getAttribute('data-ax-fang')));
    ok(fangs.join() === 'aglyph,opistho,protero,soleno', 'four fang types');
    const seen = {};
    for (const f of fangs) {
      await p.click('[data-ax-fang="' + f + '"]');
      seen[f] = await p.evaluate(() => ({ fang: SL_AX.fang(), g: SL_AX.shapes('gland'), d: SL_AX.shapes('duct'), f: SL_AX.shapes('fang'), c: SL_AX.shapes('compressor'),
        t: document.querySelector('.ax-fang-t').textContent, fam: document.querySelectorAll('.ax-fang-t a.as-fam').length }));
    }
    ok(seen.aglyph.g === 0 && seen.aglyph.f === 0, 'no fangs: no gland or fang drawn');
    ok(seen.opistho.f > 0 && seen.opistho.g > 0 && seen.opistho.d === 0, 'rear fangs: fang and gland, no front duct');
    ok(seen.protero.f > 0 && seen.protero.d > 0 && seen.protero.c > 0, 'fixed front fangs: fang, duct, muscle');
    ok(seen.soleno.f > 0 && seen.soleno.d > 0, 'folding front fangs: fang and duct');
    ok(fangs.every(f => seen[f].fam > 0 && /Examples/.test(seen[f].t)), 'each fang type has examples and family links');
    ok(/Elapidae/.test(seen.protero.t) && /Viperidae/.test(seen.soleno.t), 'example families: Elapidae (fixed front), Viperidae (folding)');
    await p.click('[data-ax-fang="aglyph"]'); await p.click('[data-ax-part="duct"]');
    ok(await p.$('.ax-miss') !== null, 'a part not drawn for this fang type says so');
    await p.click('[data-ax-fang="protero"]');
    // zoom tools
    await p.click('[data-ax-layer="org"]'); await p.click('[data-ax-z="reset"]'); await p.waitForTimeout(400);
    const z0 = await p.evaluate(() => SL_AX.zoom());
    await p.click('[data-ax-z="in"]'); await p.waitForTimeout(400);
    const z1 = await p.evaluate(() => SL_AX.zoom());
    await p.click('[data-ax-z="out"]'); await p.waitForTimeout(400);
    const z2 = await p.evaluate(() => SL_AX.zoom());
    await p.click('[data-ax-z="head"]'); await p.waitForTimeout(400);
    const z3 = await p.evaluate(() => SL_AX.zoom());
    await p.click('[data-ax-z="reset"]'); await p.waitForTimeout(400);
    ok(Math.abs(z0 - 1) < 0.01 && z1 > 1.5 && z2 < z1 && z3 > 2 && Math.abs(await p.evaluate(() => SL_AX.zoom()) - 1) < 0.01, 'zoom in / out / head / reset (' + [z0, z1, z2, z3].map(z => z.toFixed(2)) + ')');
    // drag to move when zoomed
    await p.click('[data-ax-z="in"]'); await p.click('[data-ax-z="in"]'); await p.waitForTimeout(400);
    const vb0 = await p.$eval('.ax-svg', s => s.getAttribute('viewBox'));
    const box = await p.$eval('.ax-stage', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(box.x - 120, box.y - 10, { steps: 6 }); await p.mouse.up();
    ok(await p.$eval('.ax-svg', s => s.getAttribute('viewBox')) !== vb0, 'drag moves the zoomed diagram');
    await p.click('[data-ax-z="reset"]'); await p.waitForTimeout(400);
    // tap a number, tap a shape
    const mk = await p.$('.ax-mk[data-mk="liver"]');
    await mk.click(); await p.waitForTimeout(100);
    ok(await p.evaluate(() => SL_AX.cur()) === 'liver', 'tapping a number chooses the part');
    const pt = await p.evaluate(() => { const e = document.querySelector('.ax-L[data-l="org"] .ax-o-heart'); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(100);
    ok(await p.evaluate(() => SL_AX.cur()) === 'heart', 'tapping the drawing of an organ chooses it');
    ok(await p.$eval('.ax-tag', t => !t.hidden && /Heart/.test(t.textContent)), 'the chosen part is named on the diagram');
    // keyboard
    await p.focus('[data-ax-layer="org"]'); await p.keyboard.press('ArrowRight');
    ok(await p.evaluate(() => SL_AX.layer()) === 'mus' && await p.evaluate(() => document.activeElement.getAttribute('data-ax-layer')) === 'mus', 'arrow keys move between layers');
    await p.focus('.ax-list button'); await p.keyboard.press('ArrowDown');
    ok(await p.evaluate(() => SL_AX.cur()) === SL_AX_second(await p.evaluate(() => SL_AX.parts())), 'arrow keys move through the parts list');
    await p.click('[data-ax-step="1"]');
    ok(await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-ax-step')) === '1', 'Next keeps the keyboard focus');
    await p.click('[data-ax-z="reset"]'); await p.waitForTimeout(400);
    await p.focus('.ax-stage'); await p.keyboard.press('+'); await p.waitForTimeout(400);
    const zk = await p.evaluate(() => SL_AX.zoom());
    await p.keyboard.press('0'); await p.waitForTimeout(400);
    ok(zk > 1.5 && await p.evaluate(() => SL_AX.zoom()) < 1.01, '+ and 0 zoom and reset from the keyboard');
    ok(await p.$$eval('.ax [title]', e => e.length) === 0, 'no hover tooltips');
    ok(errs.length === 0, 'no page errors (' + errs.join(' | ') + ')');
    await ctx.close();
  }
  // 3. deep link
  {
    const { ctx, p, errs } = await open(browser, { hash: '#anatomy-kidneys' });
    await p.waitForSelector('.ax-info h3', { timeout: 15000 });
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => SL_AX.cur() + '/' + SL_AX.layer()) === 'kidneys/org', '#anatomy-kidneys opens the Organs layer on the kidneys');
    ok(errs.length === 0, 'no page errors');
    await ctx.close();
  }
  // 4. four looks + shots
  for (const o of [{}, { dark: true }, { phone: true }, { phone: true, dark: true }]) {
    const { ctx, p, errs } = await open(browser, o);
    await ready(p);
    await p.waitForTimeout(300);
    const lay = await p.evaluate(() => SL_AX.layout());
    ok(lay === (o.phone ? 'narrow' : 'wide'), tag(o) + ': ' + lay + ' layout');
    for (const L of ['ext', 'org', 'ven']) {
      await p.click('[data-ax-layer="' + L + '"]'); await p.waitForTimeout(450);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(over <= 0, tag(o) + ' ' + L + ': no sideways scrolling (' + over + ')');
      if (SHOTS) {
        await p.evaluate(() => document.querySelector('.ax').scrollIntoView());
        const el = await p.$('.ax');
        await el.screenshot({ path: SHOTS + '/ax-' + L + '-' + (o.phone ? 'phone' : 'desktop') + '-' + (o.dark ? 'dark' : 'light') + '.jpg', type: 'jpeg', quality: 78 });
      }
    }
    if (o.phone) {
      const h = await p.$$eval('.ax-tb, .ax-list button, [data-ax-layer]', bs => Math.min.apply(null, bs.map(b => b.getBoundingClientRect().height)));
      ok(h >= 32, tag(o) + ': buttons at least 32px tall (' + h.toFixed(0) + ')');
      const sh = await p.$eval('.ax-stage', s => s.getBoundingClientRect().height);
      ok(sh >= 180, tag(o) + ': diagram is tall enough to tap (' + sh.toFixed(0) + 'px)');
    }
    ok(errs.length === 0, tag(o) + ': no page errors (' + errs.join(' | ') + ')');
    await ctx.close();
  }
  await browser.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
function SL_AX_second(parts) { return parts[1]; }
