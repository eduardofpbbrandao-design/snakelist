// P18 (18 Dec 2026, docs/quality/filters2-p18.md) - the ten big filter buttons, calm palette + better preview:
// (P21, 21 Dec 2026: updated where the brief changed the design - each button its own light colour; the preview pop-up was
//  replaced by the real panel dropping down under its button; the still-mouse guard is kept and still tested)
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
  await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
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
    // P21: on the button row the line icon is summary::before (no tile any more); in the phone sheet summary::before is the tile
    return { s, btn: rgb(getComputedStyle(d).backgroundColor), tile: rgb(getComputedStyle(sm, '::before').backgroundColor), ico: rgb(getComputedStyle(sm, '::before').backgroundColor), hue: getComputedStyle(d).getPropertyValue('--s').trim() }; });
}, SECS);
// chroma (max - min of r,g,b): how colourful a fill is, fair for light AND dark colours (the P17 night tile #d0e47f was 0.40, its day tile #5a6c12 0.35)
const sat = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b);
const f2 = (v) => v.toFixed(2);
// P22 (22 Dec 2026): hovering a big button shows a small description card under it (#sl-fdesc); its panel opens only on a click
async function hoverPreview(p, sec) {
  const bb = await (await p.$(sum(sec))).boundingBox();
  await p.mouse.move(bb.x + 40, bb.y + bb.height / 2 - 3); await p.mouse.move(bb.x + 44, bb.y + bb.height / 2); await p.waitForTimeout(800);
  return p.evaluate(() => { const e = document.getElementById('sl-fdesc'); if (!e || !e.classList.contains('on')) return null;
    return { t: e.textContent, open: document.querySelectorAll('#fsecs > .fsec[open]').length, w: e.getBoundingClientRect().width, r: e.getBoundingClientRect().right }; });
}
// which button's description card is showing ('' = none) - P22: the hover card, not an opened panel
const openNow = (p) => p.evaluate(() => { const e = document.getElementById('sl-fdesc'); if (!e || !e.classList.contains('on')) return ''; const t = e.querySelector('b').textContent;
  const d = [...document.querySelectorAll('#fsecs > .fsec:not(.sl-fghost)')].find((x) => x.querySelector('.fsec-t').textContent.trim().startsWith(t)); return d ? d.dataset.sec : '?'; });
(async () => {
  const b = await chromium.launch();
  for (const dark of [false, true]) {
    const { ctx, p } = await open(b, { w: 1366, dark });
    const M = dark ? 'dark' : 'light';
    const c = await colours(p);
    // P21 (21 Dec 2026): each big button has its own light natural colour; none near-black, none neon
    const maxBtn = Math.max(...c.map((x) => sat(x.btn))), lum = (x) => 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2];
    ok(maxBtn <= (dark ? 0.3 : 0.14), M + ': buttons are soft natural tints, no fluorescent fill (max chroma ' + f2(maxBtn) + ')');
    ok(c.every((x) => lum(x.btn) >= (dark ? 0.3 : 0.7)), // (P22 B1: v7.14 near-black was ~0.2; P23 day sage ~0.8)
    M + ': no near-black button (min brightness ' + f2(Math.min(...c.map((x) => lum(x.btn)))) + ')');
    if (!dark) ok(c.every((x) => Math.max(...x.ico) <= 0.7), 'light: line icons are deep colours (brightest channel ' + f2(Math.max(...c.map((x) => Math.max(...x.ico)))) + ')');
    else ok(c.every((x) => sat(x.ico) <= 0.3), 'dark: line icons are soft pastels, not neon - P17 night icons/tiles were 0.36-0.45 (max chroma ' + f2(Math.max(...c.map((x) => sat(x.ico)))) + ')');
    const fam = c.find((x) => x.s === 'family');
    ok(!(fam.btn[1] > 0.75 && fam.btn[0] > 0.6 && fam.btn[2] < 0.55), M + ': Snake family is not yellow-green (rgb ' + fam.btn.map((v) => Math.round(v * 255)).join(',') + ')');
    ok(new Set(c.map((x) => x.btn.join())).size === 10, M + ': ten coordinated colours, not all the same - P21');
    // open = (P22) the panel opens in the page under the rows, a copy of the button stays in the row: same size, no tick
    const w0 = await p.evaluate(() => [...document.querySelectorAll('#fsecs > .fsec:not([open]) > summary')].map((s) => Math.round(s.getBoundingClientRect().width * 10) / 10));
    await p.click(sum('habitats')); await p.waitForTimeout(700); await p.mouse.move(5, 5); await p.waitForTimeout(500);
    const g = await p.evaluate(() => { const gh = document.querySelector('#fsecs > .sl-fghost'); const s = gh.querySelector('summary'); return { w: s.getBoundingClientRect().width, txt: s.textContent }; });
    ok(Math.abs(g.w - w0[2]) <= 0.5, M + ': the open button keeps its size (' + g.w + ' vs ' + w0[2] + ')');
    ok(!/[\u2713\u2714\u2705\u2611]/.test(g.txt), M + ': no tick on the open button');
    await p.click('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(600);
    if (!dark) {
      // P22: hovering shows each section's short description (what it contains); no panel opens
      const want = { family: [/Viperidae/, /Elapidae/, /Colubridae/, /Pythonidae/], location: [/country/, /region/], habitats: [/rainforests/, /deserts/], traits: [/color/, /patterns/],
        venom: [/venomous/, /poisonous/], danger: [/low risk/, /medically significant venom/], repro: [/laying eggs/, /live young/], other: [/common/, /new and extinct/],
        cons: [/Least Concern/, /Critically Endangered/], mine: [/Want to see/, /sightings/] };
      for (const s of SECS) {
        await p.mouse.move(5, 5); await p.waitForTimeout(500);
        const pv = await hoverPreview(p, s);
        const miss = pv ? want[s].filter((re) => !re.test(pv.t)) : want[s];
        ok(pv && pv.open === 0 && !miss.length && pv.r <= 1366 && pv.w <= 300, 'hover ' + s + ': a short description under it, no panel opens (' + (pv ? Math.round(pv.w) + 'px wide' : 'NOT SHOWN') + ')' + (miss.length ? ' MISSING ' + miss.join(' ') : ''));
      }
      await p.mouse.move(5, 5); await p.waitForTimeout(600);
      // keyboard focus alone opens no panel (Enter does - tests/filters-hover-p22.js)
      await p.focus(sum('family')); await p.keyboard.press('Tab'); await p.waitForTimeout(800);
      ok((await p.evaluate(() => document.querySelectorAll('#fsecs > .fsec[open]').length)) === 0, 'keyboard: Tab onto a big button does not open its panel by itself');
      await p.evaluate(() => document.activeElement.blur());
      // still mouse + moving layout: nothing opens. Turn a filter on, put the mouse where Location sits once the filter is cleared
      const L0 = await (await p.$(sum('location'))).boundingBox();
      await p.evaluate(() => document.getElementById('chip-venom').click()); await p.waitForTimeout(1200);
      const L1 = await (await p.$(sum('location'))).boundingBox();
      const pt = { x: L0.x + 30, y: L0.y + L0.height / 2 };
      const under = await p.evaluate((pt) => { const e = document.elementFromPoint(pt.x, pt.y); const s = e && e.closest('#fsecs > .fsec > summary'); return s ? s.parentNode.dataset.sec : (e ? e.tagName + '.' + e.className : ''); }, pt);
      await p.mouse.move(pt.x, pt.y); await p.waitForTimeout(900);
      await p.evaluate(() => { const d = document.querySelector('#fsecs > .fsec[open]'); if (d) d.open = false; });
      await p.waitForTimeout(300);
      // the mouse now stays still and the filters are cleared (the row moves under it)
      await p.evaluate(() => document.getElementById('sl-fm-clear').click()); await p.waitForTimeout(1600);
      const L2 = await (await p.$(sum('location'))).boundingBox();
      const after = await p.evaluate((pt) => { const e = document.elementFromPoint(pt.x, pt.y); const s = e && e.closest('#fsecs > .fsec > summary'); const d = document.querySelector('#fsecs > .fsec[open]'); return { sec: s ? s.parentNode.dataset.sec : '', open: d ? d.dataset.sec : '' }; }, pt);
      console.log('  (layout: Location y ' + L0.y + ' -> ' + L1.y + ' with a filter on -> ' + L2.y + ' after Clear all; under the still mouse before: ' + under + ', after: ' + after.sec + ')');
      const card2 = await openNow(p);
      ok(after.open === '' && (card2 === '' || card2 === under), 'Clear all with a still mouse: no panel and no description card appear for the button that moved under it (' + JSON.stringify(after) + ', card ' + JSON.stringify(card2) + ')');
      await p.mouse.move(pt.x + 4, pt.y + 1); await p.waitForTimeout(900);
      const again = await openNow(p);
      ok(after.sec !== 'location' || again === 'location', '...and a real movement then opens it (' + again + ')');
    }
    ok(p.errs.length === 0, M + ': no page errors ' + p.errs.join(' | '));
    await ctx.close();
  }
  // phone sheet: one line per section from the same lists; no preview
  const { ctx, p } = await open(b, { w: 390 });
  await p.evaluate(() => document.getElementById('grid').scrollIntoView()); await p.waitForTimeout(300);
  await p.tap('#sl-fbtn'); await p.waitForTimeout(1500);
  const subs = await p.evaluate((SECS) => SECS.map((s) => (document.querySelector(`#fsecs > .fsec[data-sec="${s}"] .fsec-t`).getAttribute('data-sub') || '')), SECS);
  ok(/Colubridae/.test(subs[0]) && /country/.test(subs[1]) && subs.every((x) => x.length > 3), 'phone sheet: each section says what is inside - P22: its short description (' + subs.slice(0, 3).join(' | ') + ')');
  const ph = await colours(p);
  ok(Math.max(...ph.map((x) => sat(x.tile))) <= 0.16, 'phone sheet: soft icon tiles (max chroma ' + f2(Math.max(...ph.map((x) => sat(x.tile)))) + ')');
  ok(new Set(ph.map((x) => x.btn.join())).size === 10 && Math.max(...ph.map((x) => sat(x.btn))) <= 0.14, 'phone sheet: each section a light button of its own colour (P21)');
  await p.tap(sum('family')); await p.waitForTimeout(800);
  ok(await p.evaluate(() => { const e = document.getElementById('sl-fdesc'); return !e || !e.classList.contains('on'); }), 'phone: no description card on a touch screen');
  ok(p.errs.length === 0, 'phone: no page errors ' + p.errs.join(' | '));
  await ctx.close(); await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
