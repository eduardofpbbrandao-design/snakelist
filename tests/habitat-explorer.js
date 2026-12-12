// Run: python3 build-site.py (or tools/build_about_snakes.py), serve the repo, then
//   PORT=<port> node tests/habitat-explorer.js [screenshot-dir]
// The Habitat Explorer on All About Snakes ("Where snakes live"), v7.04:
// - its files are NOT loaded with the page, only when the chapter comes near the screen (or a #habitat-<key> link opens it);
// - all 14 habitats open: photo with credit, climate, ecology, adaptations, families, gallery (photo, names, range, adaptation,
//   See more info, Explore in 3D where the species has a model), the map link (or the "no map layer" note for tree snakes);
// - every species/family link points at a real file; every image loads; arrow keys move between habitats;
// - "Also" links jump to another habitat; Adaptations shows six adaptations, each with sources;
// - desktop 1366 + phone 390, light + dark: no page errors, no sideways scrolling.
// Outside hosts are refused (the habitat photos are local files).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9215, BASE = 'http://127.0.0.1:' + PORT + '/';
const ROOT = path.join(__dirname, '..'), SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } else passes++; };
function fileFor(href) {
  const u = new URL(href, BASE + 'about-snakes/index.html');
  if (u.origin + '/' !== BASE) return null;
  let rel = decodeURIComponent(u.pathname.slice(1));
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const f = path.join(ROOT, rel);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  if (!path.extname(rel) && fs.existsSync(f + '.html')) return f + '.html';
  return false;
}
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
const tag = (o) => (o.phone ? 'phone 390' : 'desktop 1366') + (o.dark ? ' dark' : ' light');

(async () => {
  const browser = await chromium.launch();
  // 1. lazy: not fetched at load; fetched once the chapter is near
  {
    const { ctx, p, reqs, errs } = await open(browser);
    await p.waitForTimeout(800);
    ok(!reqs.some(u => /habitat-explorer/.test(u)), 'lazy: habitat-explorer files are not loaded with the page');
    await p.evaluate(() => document.getElementById('habitats').scrollIntoView());
    await p.waitForSelector('.hx-panel h3', { timeout: 10000 });
    ok(reqs.filter(u => /habitat-explorer\.(js|css|json)/.test(u)).length === 3, 'lazy: js + css + json fetched when the chapter comes near');
    ok(await p.$eval('[data-module=habitats]', e => e.hidden), 'the simple tabs give way to the explorer');
    ok(errs.length === 0, 'no page errors (' + errs.join(' | ') + ')');
    await ctx.close();
  }
  // 2. every habitat (desktop light)
  {
    const { ctx, p, errs } = await open(browser);
    await p.evaluate(() => document.getElementById('habitats').scrollIntoView());
    await p.waitForSelector('.hx-panel h3');
    const keys = await p.$$eval('[data-hx]', bs => bs.map(b => b.getAttribute('data-hx')));
    ok(keys.length === 14, '14 habitats (' + keys.join(', ') + ')');
    const links = new Set(); let badImg = [];
    for (const k of keys) {
      await p.click('[data-hx="' + k + '"]');
      await p.waitForTimeout(80);
      const r = await p.evaluate(() => {
        const P = document.getElementById('hx-panel');
        return { h: P.querySelector('h3').textContent, sel: document.querySelector('[data-hx][aria-selected="true"]').getAttribute('data-hx'),
          hero: !!P.querySelector('.hx-hero img'), credit: /Photo: .+Wikimedia Commons/.test(P.querySelector('.hx-hero .hx-cr').textContent),
          facts: [...P.querySelectorAll('.hx-facts section')].map(s => s.textContent.length), fams: P.querySelectorAll('.hx-fams a').length,
          cards: [...P.querySelectorAll('.hx-card')].map(c => ({ img: !!c.querySelector('img'), cr: /Photo: /.test(c.querySelector('.hx-cr').textContent),
            name: c.querySelector('h5').textContent, sci: c.querySelector('.hx-sci i').textContent, range: c.querySelector('.hx-range').textContent.replace('Range', '').trim(),
            note: c.querySelector('.hx-note').textContent.length, more: !!c.querySelector('.hx-acts a[href*="species/"]'), d3: c.querySelector('a[href$="#real"]') ? 1 : 0 })),
          map: [...P.querySelectorAll('.hx-map-acts a')].map(a => a.getAttribute('href')), mapNote: P.querySelector('.hx-map-note').textContent,
          links: [...P.querySelectorAll('a[href]')].map(a => a.href).filter(h => h.startsWith(location.origin)) };
      });
      r.links.forEach(l => links.add(l));
      ok(r.sel === k && r.hero && r.credit, k + ': selected, photo with its credit');
      ok(r.facts.length === 4 && r.facts.every(n => n > 30) && r.fams >= 1, k + ': climate, ecology, adaptations and families');
      ok(r.cards.length >= 4 && r.cards.every(c => c.img && c.cr && c.name && c.sci && c.range && c.note > 20 && c.more), k + ': ' + r.cards.length + ' species cards with photo, credit, names, range, adaptation, See more info');
      if (k === 'arboreal') ok(r.map.length === 0 && /way of life/.test(r.mapNote), k + ': says there is no map layer for a way of life');
      else ok(r.map.length >= 1 && r.map.every(h => /^\.\.\/\?hab=/.test(h)) && /not.{0,8} the outline/.test(r.mapNote), k + ': map link(s) ' + r.map.join(' ') + ' + the estimated-not-confirmed note');
      await p.evaluate(async () => { for (const i of document.querySelectorAll('#hx-panel img')) { i.loading = 'eager'; } });
      await p.waitForFunction(() => [...document.querySelectorAll('#hx-panel img')].every(i => i.complete), null, { timeout: 15000 }).catch(() => {});
      const bad = await p.$$eval('#hx-panel img', a => a.filter(i => !i.naturalWidth).map(i => i.getAttribute('src')));
      badImg = badImg.concat(bad);
    }
    ok(badImg.length === 0, 'every habitat photo and species photo loads' + (badImg.length ? ': ' + badImg.join(', ') : ''));
    const bad2 = [...links].filter(h => !/\?hab=|#habitat-/.test(h)).filter(h => fileFor(h.split('#')[0]) === false);
    ok(bad2.length === 0, 'all ' + links.size + ' links inside the site point at real files' + (bad2.length ? ': ' + bad2.slice(0, 5).join(', ') : ''));
    // 3D links only for species with a model
    const inv = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/3d-inventory.json'))).species.map(s => s.id));
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'about-snakes/habitat-explorer.json')));
    ok(Object.values(data.species).every(s => s.threeD === inv.has(s.id)), 'Explore in 3D only for species in the 3D inventory');
    // species in several habitats: shown under all of them
    const multi = Object.values(data.species).filter(s => s.habs.length > 1);
    ok(multi.length >= 5, multi.length + ' species appear in more than one habitat (e.g. ' + multi.slice(0, 3).map(s => s.name + ': ' + s.habs.join('/')).join('; ') + ')');
    // keyboard: arrow right moves to the next habitat
    await p.click('[data-hx="rainforest"]'); await p.keyboard.press('ArrowRight');
    ok(await p.evaluate(() => document.activeElement.getAttribute('data-hx') === 'temperate' && window.SL_HX.cur() === 'temperate'), 'arrow keys move between habitats (and focus follows)');
    // "Also" link jumps to that habitat
    await p.click('[data-hx="river"]');
    const also = await p.$('#hx-panel .hx-also a'); const to = await also.getAttribute('data-hx-go'); await also.click();
    ok(await p.evaluate(() => window.SL_HX.cur()) === to, '"Also" link opens the other habitat (' + to + ')');
    // adaptations
    await p.click('[data-hx-mode="ad"]');
    const ad = await p.$$eval('[data-hx-ad]', bs => bs.map(b => b.textContent));
    ok(ad.length === 6, 'six adaptations: ' + ad.join(', '));
    for (const name of ad) {
      await p.click('[data-hx-ad]:text("' + name + '")');
      const r = await p.evaluate(() => { const P = document.getElementById('hx-ad-panel'); return { h: P.querySelector('h3').textContent, refs: P.querySelectorAll('.as-ref a').length, img: !!P.querySelector('img'), hab: P.querySelectorAll('[data-hx-go]').length }; });
      ok(r.h === name && r.refs >= 1 && r.img && r.hab >= 1, 'adaptation ' + name + ': text, ' + r.refs + ' source(s), photo, habitats');
    }
    const refsOk = await p.evaluate(() => [...document.querySelectorAll('#hx-ad-panel .as-ref a, #hx-panel .as-ref a')].every(a => document.querySelector(a.getAttribute('href'))));
    ok(refsOk, 'every source number points into the Sources list');
    await p.click('#hx-ad-panel [data-hx-go]');
    ok(await p.evaluate(() => window.SL_HX.mode() === 'hab' && !document.getElementById('hx-hab').hidden), 'a habitat link in Adaptations goes back to Habitats');
    ok(errs.length === 0, 'desktop: no page errors');
    await ctx.close();
  }
  // 3. deep link
  {
    const { ctx, p, errs } = await open(browser, { hash: '#habitat-marine' });
    await p.waitForSelector('.hx-panel h3', { timeout: 10000 });
    ok(await p.evaluate(() => window.SL_HX.cur()) === 'marine', '#habitat-marine opens Marine directly');
    ok(errs.length === 0, 'deep link: no page errors');
    await ctx.close();
  }
  // 4. four looks + shots
  for (const phone of [false, true]) for (const dark of [false, true]) {
    const o = { phone, dark }, { ctx, p, errs } = await open(browser, o);
    await p.evaluate(() => document.getElementById('habitats').scrollIntoView());
    await p.waitForSelector('.hx-panel h3');
    for (const k of ['rainforest', 'desert', 'marine', 'underground']) {
      await p.click('[data-hx="' + k + '"]');
      await p.evaluate(() => { for (const i of document.querySelectorAll('#hx-panel img')) i.loading = 'eager'; });
      await p.waitForTimeout(400);
      const sw = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      ok(sw[0] <= sw[1] + 1, tag(o) + ' ' + k + ': no sideways scrolling (' + sw[0] + '/' + sw[1] + ')');
      if (SHOTS && (k === 'rainforest' || k === 'desert' || (k === 'marine' && !phone))) {
        await p.waitForFunction(() => [...document.querySelectorAll('#hx-panel img')].every(i => i.complete), null, { timeout: 15000 }).catch(() => {});
        const el = await p.$('#hx-hab');
        await el.screenshot({ path: path.join(SHOTS, 'hx-' + k + '-' + (phone ? 'phone' : 'desktop') + '-' + (dark ? 'dark' : 'light') + '.jpg'), type: 'jpeg', quality: phone ? 62 : 70 });
      }
    }
    if (phone) {
      const chips = await p.evaluate(() => { const c = document.querySelector('.hx-chips'); return { h: c.getBoundingClientRect().height, sw: c.scrollWidth, cw: c.clientWidth }; });
      ok(chips.h < 70 && chips.sw > chips.cw, tag(o) + ': habitats on one line that slides sideways (' + Math.round(chips.h) + 'px tall)');
      const tap = await p.$$eval('.hx-chips button, .hx-btn', a => a.filter(b => b.getBoundingClientRect().height && b.getBoundingClientRect().height < 34).length);
      ok(tap === 0, tag(o) + ': buttons are at least 34 px tall');
    }
    await p.click('[data-hx-mode="ad"]'); await p.waitForTimeout(300);
    if (SHOTS) { const el = await p.$('#hx-ad'); await el.screenshot({ path: path.join(SHOTS, 'hx-adapt-' + (phone ? 'phone' : 'desktop') + '-' + (dark ? 'dark' : 'light') + '.jpg'), type: 'jpeg', quality: 70 }); }
    const sw = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    ok(sw[0] <= sw[1] + 1, tag(o) + ' adaptations: no sideways scrolling');
    ok(errs.length === 0, tag(o) + ': no page errors' + (errs.length ? ' ' + errs.join(' | ') : ''));
    await ctx.close();
  }
  await browser.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
