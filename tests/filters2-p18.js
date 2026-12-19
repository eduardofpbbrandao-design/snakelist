// P18 (18 Dec 2026, docs/quality/filters2-p18.md) - the ten big filter buttons, calm palette + better preview:
//  no neon (icon tiles and buttons are soft tints, icons deep by day / soft pastel by night, saturation measured), ten distinct
//  colours, open = calm colour fill with the same size; the preview lists real contents for EVERY section (Snake family ->
//  Colubridae, Viperidae, Elapidae, Boidae, Pythonidae ... with counts; Location -> continents + countries with most species;
//  ...), it also appears on keyboard focus, and it never appears because the layout moved under a still mouse (the "Location
//  preview after Clear all" bug) - only after a real pointer movement. Phone sheet: the one-line summary uses the same lists.
// Run after python3 build-site.py, with the worktree served on PORT:   PORT=9402 node tests/filters2-p18.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9402), BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SECS = ['family', 'location', 'habitats', 'traits', 'venom', 'danger', 'repro', 'other', 'cons', 'mine'];
async function open(b, { w = 1366, h = 768, dark = false } = {}) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: phone ? 844 : h }, isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, dark);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()));
  if (!phone) { await p.evaluate(() => { const f = document.getElementById('fsecs'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 140); }); await p.waitForTimeout(400); }
  return { ctx, p };
}
const sum = (sec) => `#fsecs > .fsec[data-sec="${sec}"]:not(.sl-fghost) > summary`;
// colours of every big button: [r,g,b] 0..1 of the button, its icon tile and its icon
const colours = (p) => p.evaluate((SECS) => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255]; };
  return SECS.map((s) => { const d = document.querySelector(`#fsecs > .fsec[data-sec="${s}"]`), sm = d.querySelector('summary');
    return { s, btn: rgb(getComputedStyle(d).backgroundColor), tile: rgb(getComputedStyle(sm, '::before').backgroundColor), ico: rgb(getComputedStyle(d.querySelector('.fsec-t'), '::before').backgroundColor), hue: getComputedStyle(d).getPropertyValue('--s').trim() }; });
}, SECS);
// chroma (max - min of r,g,b): how colourful a fill is, fair for light AND dark colours (the P17 night tile #d0e47f was 0.40, its day tile #5a6c12 0.35)
const sat = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b);
const f2 = (v) => v.toFixed(2);
async function hoverPreview(p, sec) {
  const bb = await (await p.$(sum(sec))).boundingBox();
  await p.mouse.move(bb.x + 40, bb.y + bb.height / 2 - 3); await p.mouse.move(bb.x + 44, bb.y + bb.height / 2); await p.waitForTimeout(800);
  return p.evaluate(() => { const e = document.getElementById('sl-fprev'); if (!e || e.hidden) return null;
    return { t: e.textContent, n: e.querySelectorAll('.sl-fp-c').length, counts: e.querySelectorAll('.sl-fp-c b').length, w: e.getBoundingClientRect().width, r: e.getBoundingClientRect().right }; });
}
(async () => {
  const b = await chromium.launch();
  for (const dark of [false, true]) {
    const { ctx, p } = await open(b, { w: 1366, dark });
    const M = dark ? 'dark' : 'light';
    const c = await colours(p);
    const maxTile = Math.max(...c.map((x) => sat(x.tile))), maxBtn = Math.max(...c.map((x) => sat(x.btn)));
    ok(maxTile <= 0.16, M + ': icon tiles are soft tints, no fluorescent fill (max tile chroma ' + f2(maxTile) + ')');
    ok(maxBtn <= 0.14, M + ': buttons at rest are the plain filter surface (max chroma ' + f2(maxBtn) + ')');
    if (!dark) ok(c.every((x) => Math.max(...x.ico) <= 0.7), 'light: line icons are deep colours (brightest channel ' + f2(Math.max(...c.map((x) => Math.max(...x.ico)))) + ')');
    else ok(c.every((x) => sat(x.ico) <= 0.3), 'dark: line icons are soft pastels, not neon - P17 night icons/tiles were 0.36-0.45 (max chroma ' + f2(Math.max(...c.map((x) => sat(x.ico)))) + ')');
    const fam = c.find((x) => x.s === 'family');
    ok(!(fam.tile[1] > 0.75 && fam.tile[0] > 0.6 && fam.tile[2] < 0.55) && sat(fam.tile) <= 0.16, M + ': Snake family tile is not yellow-green (rgb ' + fam.tile.map((v) => Math.round(v * 255)).join(',') + ')');
    // FC18 (18 Dec 2026): Eduardo asked for natural SnakeList colours, no random colours - one calm colour for all ten now
    ok(new Set(c.map((x) => x.hue)).size === 1, M + ': one calm colour for all ten big buttons - FC18 (' + c.map((x) => x.s + '=' + x.hue).join(' ') + ')');
    // open = calm colour fill, same size, no tick
    const w0 = await p.evaluate(() => [...document.querySelectorAll('#fsecs > .fsec:not([open]) > summary')].map((s) => Math.round(s.getBoundingClientRect().width * 10) / 10));
    await p.click(sum('habitats')); await p.waitForTimeout(700); await p.mouse.move(5, 5); await p.waitForTimeout(200);
    const g = await p.evaluate(() => { const gh = document.querySelector('#fsecs > .sl-fghost'); const s = gh.querySelector('summary'); return { w: s.getBoundingClientRect().width, bg: getComputedStyle(gh).backgroundColor, txt: s.textContent }; });
    ok(Math.abs(g.w - w0[2]) <= 0.5, M + ': the open button keeps its size (' + g.w + ' vs ' + w0[2] + ')');
    ok(!/[\u2713\u2714\u2705\u2611]/.test(g.txt), M + ': no tick on the open button');
    const ob = await p.evaluate(() => { const cv = document.createElement('canvas').getContext('2d'); cv.fillStyle = getComputedStyle(document.querySelector('#fsecs > .sl-fghost')).backgroundColor; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255); });
    const rest = c.find((x) => x.s === 'location').btn, dist = Math.max(...ob.map((v, i) => Math.abs(v - rest[i])));
    ok(sat(ob) <= 0.2 && dist >= 0.03, M + ': open = calm tint of its colour, visibly different from rest (difference ' + f2(dist) + ', chroma ' + f2(sat(ob)) + ')');
    await p.click('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(600);
    if (!dark) {
      // the preview lists real contents for EVERY section
      // D19-CAT (19 Dec 2026): Colubridae grew past 2,100 with the species added from The Reptile Database
      const want = { family: [/Colubridae\s*2,\d{3}/, /Viperidae\s*\d/, /Elapidae/, /Boidae/, /Pythonidae/, /more snake families/], location: [/Asia\s*1,\d{3}/, /Africa/, /Most species: [A-Z]/],
        habitats: [/Rainforests\s*\d/, /Deserts/, /more habitats and regions/], traits: [/Black/, /Striped/], venom: [/Venomous\s*1,\d{3}/, /Non-venomous/], danger: [/Generally low risk/, /Medically significant venom/],
        repro: [/Lays eggs\s*\d/, /live young/], other: [/Often recorded/, /New species/, /and \d+ more/], cons: [/Least Concern/, /Critically Endangered/], mine: [/Want to see/, /My sightings/] };
      for (const s of SECS) {
        await p.mouse.move(5, 5); await p.waitForTimeout(150);
        const pv = await hoverPreview(p, s);
        const miss = pv ? want[s].filter((re) => !re.test(pv.t)) : want[s];
        ok(pv && pv.n >= 2 && !miss.length && pv.r <= 1366, 'preview ' + s + ': ' + (pv ? pv.n + ' items, ' + pv.counts + ' counts: ' + pv.t.replace(/Click to open/, '').slice(0, 120) : 'NOT SHOWN') + (miss.length ? ' MISSING ' + miss.join(' ') : ''));
      }
      const fo = await p.evaluate(() => { const e = document.querySelector('#sl-fprev .sl-fp-l'); return e ? [...e.children].slice(0, 5).map((x) => x.querySelector('span').textContent) : []; });
      // keyboard focus
      await p.mouse.move(5, 5); await p.waitForTimeout(200);
      await p.focus(sum('family')); await p.keyboard.press('Tab'); await p.waitForTimeout(800);
      const kb = await p.evaluate(() => { const e = document.getElementById('sl-fprev'); return { f: document.activeElement && document.activeElement.parentNode.dataset.sec, t: e && !e.hidden ? e.textContent : null }; });
      ok(kb.f === 'location' && kb.t && /Location/.test(kb.t) && /Enter to open/.test(kb.t), 'keyboard: Tab onto Location shows its preview ("Enter to open") (' + JSON.stringify(kb).slice(0, 120) + ')');
      await p.keyboard.press('Tab'); await p.waitForTimeout(800);
      const kb2 = await p.evaluate(() => { const e = document.getElementById('sl-fprev'); return e && !e.hidden ? e.textContent.slice(0, 40) : null; });
      ok(kb2 && /Habitats/.test(kb2), 'keyboard: the next Tab moves the preview to Habitats (' + kb2 + ')');
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.getElementById('sl-fprev').hidden), 'keyboard: Escape hides it');
      await p.evaluate(() => document.activeElement.blur());
      // still mouse + moving layout: no preview. Turn a filter on, put the mouse where Location sits once the filter is cleared
      const L0 = await (await p.$(sum('location'))).boundingBox();
      await p.evaluate(() => document.getElementById('chip-venom').click()); await p.waitForTimeout(1200);
      const L1 = await (await p.$(sum('location'))).boundingBox();
      const pt = { x: L0.x + 30, y: L0.y + L0.height / 2 };
      const under = await p.evaluate((pt) => { const e = document.elementFromPoint(pt.x, pt.y); const s = e && e.closest('#fsecs > .fsec > summary'); return s ? s.parentNode.dataset.sec : (e ? e.tagName + '.' + e.className : ''); }, pt);
      await p.mouse.move(pt.x, pt.y); await p.waitForTimeout(900);
      await p.evaluate(() => { const e = document.getElementById('sl-fprev'); if (e) { e.hidden = true; e.classList.remove('on'); } });
      // the mouse now stays still and the filters are cleared (the row moves under it)
      await p.evaluate(() => document.getElementById('sl-fm-clear').click()); await p.waitForTimeout(1600);
      const L2 = await (await p.$(sum('location'))).boundingBox();
      const after = await p.evaluate((pt) => { const e = document.elementFromPoint(pt.x, pt.y); const s = e && e.closest('#fsecs > .fsec > summary'); const v = document.getElementById('sl-fprev'); return { sec: s ? s.parentNode.dataset.sec : '', shown: !!(v && !v.hidden), txt: v && !v.hidden ? v.textContent.slice(0, 30) : '' }; }, pt);
      console.log('  (layout: Location y ' + L0.y + ' -> ' + L1.y + ' with a filter on -> ' + L2.y + ' after Clear all; under the still mouse before: ' + under + ', after: ' + after.sec + ')');
      ok(!after.shown || after.txt.indexOf('Location') < 0 || under === 'location', 'Clear all with a still mouse: no preview pops up for the button that moved under it (' + JSON.stringify(after) + ')');
      await p.mouse.move(pt.x + 4, pt.y + 1); await p.waitForTimeout(900);
      const again = await p.evaluate(() => { const v = document.getElementById('sl-fprev'); return v && !v.hidden ? v.textContent.slice(0, 20) : null; });
      ok(after.sec !== 'location' || (again && /Location/.test(again)), '...and a real movement then shows it (' + again + ')');
      ok(fo.length > 0, 'preview list present');
    }
    ok(p.errs.length === 0, M + ': no page errors ' + p.errs.join(' | '));
    await ctx.close();
  }
  // phone sheet: one line per section from the same lists; no preview
  const { ctx, p } = await open(b, { w: 390 });
  await p.evaluate(() => document.getElementById('grid').scrollIntoView()); await p.waitForTimeout(300);
  await p.tap('#sl-fbtn'); await p.waitForTimeout(1500);
  const subs = await p.evaluate((SECS) => SECS.map((s) => (document.querySelector(`#fsecs > .fsec[data-sec="${s}"] .fsec-t`).getAttribute('data-sub') || '')), SECS);
  ok(/Colubridae/.test(subs[0]) && /Asia/.test(subs[1]) && subs.every((x) => x.length > 3), 'phone sheet: each section says what is inside (' + subs.slice(0, 3).join(' | ') + ')');
  const ph = await colours(p);
  ok(Math.max(...ph.map((x) => sat(x.tile))) <= 0.16, 'phone sheet: soft icon tiles (max chroma ' + f2(Math.max(...ph.map((x) => sat(x.tile)))) + ')');
  await p.tap(sum('family')); await p.waitForTimeout(800);
  ok(await p.evaluate(() => { const e = document.getElementById('sl-fprev'); return !e || e.hidden; }), 'phone: no preview on a touch screen');
  ok(p.errs.length === 0, 'phone: no page errors ' + p.errs.join(' | '));
  await ctx.close(); await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
