// FC18 (18 Dec 2026, docs/quality/filters-classic-p18.md) - the classic filter design and the selection logic:
//  - big buttons: no neon (light + dark); P21 (21 Dec 2026): each button its own light natural colour, a line icon without a tile
//  - options: muted at rest (photos desaturated, text pills neutral), natural colour when picked; no tick, no underline, no glow,
//    nothing moves when one is clicked (every chip's box is measured before and after)
//  - Snake family / habitats / colours: several at once = any of them (OR); categories combine with AND - every count is checked
//    against a count made here, straight from the species cards and the page's data (#sci-data), not from the filter code
//  - opposites replace each other (Venomous / Non-venomous, Poisonous / Non-poisonous); Venomous + Poisonous together is allowed;
//    Reproduction one at a time; old saved states (both venom chips, two poison keys, a single Type) still load
//  - Clear all filters, one pill's x, no horizontal overflow and 40px touch targets at 360 / 390 / 768, zero page errors
// Run after python3 build-site.py, with the worktree served on PORT:   PORT=9441 PAGE=index.html node tests/filters-classic-p18.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9441), BASE = process.env.BASE ? process.env.BASE.replace(/\/?$/, '/') : 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SECS = ['family', 'location', 'habitats', 'traits', 'venom', 'danger', 'repro', 'other', 'cons', 'mine'];
const errs = [];
async function open(b, { w = 1366, h = 900, dark = false } = {}) {
  const touch = w < 900;
  const ctx = await b.newContext({ viewport: { width: w, height: w < 600 ? 844 : h }, isMobile: touch, hasTouch: touch, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(w + ': ' + e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, dark);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()));
  if (!touch) { await p.evaluate(() => { const f = document.getElementById('fsecs'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 140); }); await p.waitForTimeout(300); }
  return { ctx, p };
}
const sum = (s) => `#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost) > summary`;
const shown = (p) => p.evaluate(() => { const m = /^([\d,]+)/.exec(document.getElementById('result-count').textContent.trim()); return m ? +m[1].replace(/,/g, '') : -1; });
// an independent count, from the cards' own data and #sci-data (never the filter code)
const truth = (p, spec) => p.evaluate((spec) => {
  const sci = JSON.parse(document.getElementById('sci-data').textContent), pois = new Set(sci.pois || []), npois = new Set(sci.npois || []);
  const G = { Viper: ['Viper', 'Pit Viper'], Elapid: ['Elapid', 'Cobra'], Boa: ['Boa'], Python: ['Python'], Colubrid: ['Colubrid'], Other: ['Other', 'Sea Snake', 'Watersnake'] };
  const fam = (c) => c.dataset.family !== undefined ? c.dataset.family : ([...c.querySelectorAll('.card-tags .tag')].map((t) => t.textContent.trim()).find((t) => /idae$/.test(t)) || '');
  return [...document.querySelectorAll('#grid .card[data-id]')].filter((c) => {
    if (spec.types || spec.fams) { const t = (spec.types || []).some((x) => G[x].includes(c.dataset.type)), f = (spec.fams || []).includes(fam(c)); if (!t && !f) return false; }
    if (spec.venom === true && c.dataset.venomous !== '1') return false;
    if (spec.venom === false && c.dataset.venomous === '1') return false;
    if (spec.country && !(c.getAttribute('data-countries') || '').split('|').includes(spec.country)) return false;
    if (spec.pois === true && !pois.has(c.dataset.id)) return false;
    if (spec.pois === false && !npois.has(c.dataset.id)) return false;
    return true;
  }).length;
}, spec);
const actives = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel + ' .chip.active')].map((c) => c.dataset.type || c.dataset.family || c.dataset.habitat || c.dataset.trait || c.id), sel);
const openSec = async (p, s) => { if (!(await p.evaluate((s) => document.querySelector(`#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost)`).open, s))) { await p.click(sum(s)); await p.waitForTimeout(600); } };
const clearAll = async (p) => { await p.evaluate(() => { const b = document.getElementById('sl-fm-clear'); if (b && !b.disabled) b.click(); }); await p.waitForTimeout(1600); };
const boxes = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(','); }), sel);
const rgb = (p, sel, prop, pseudo) => p.evaluate(([sel, prop, pseudo]) => { const e = document.querySelector(sel); if (!e) return null; const cv = document.createElement('canvas').getContext('2d');
  cv.fillStyle = '#000'; cv.fillStyle = getComputedStyle(e, pseudo || null)[prop]; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255); }, [sel, prop, pseudo]);
const sat = (c) => Math.max(...c) - Math.min(...c);
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const CHECK = /[\u2713\u2714\u2705\u2611\u2612\u2717]/;

(async () => {
  const b = await chromium.launch();
  // ---------------- big buttons, both themes
  for (const dark of [false, true]) {
    const M = dark ? 'dark' : 'light';
    const { ctx, p } = await open(b, { dark });
    const c = await p.evaluate((SECS) => SECS.map((s) => { const d = document.querySelector(`#fsecs > .fsec[data-sec="${s}"]`), sm = d.querySelector('summary');
      return { s, btn: getComputedStyle(d).backgroundColor, tile: getComputedStyle(sm, '::before').backgroundColor, ico: getComputedStyle(d.querySelector('.fsec-t'), '::before').backgroundColor }; }), SECS);
    const cv = async (col) => p.evaluate((col) => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255); }, col);
    // P21 (21 Dec 2026, docs/quality/filters-p21.md): no icon tile any more (summary::before is the line icon itself); each button has
    // its own light natural colour (Eduardo: "Do not make every button exactly the same color"); still no neon
    let worst = 0, wIco = 0, btns = new Set();
    for (const x of c) { const bt = await cv(x.btn), ic = await cv(x.tile); worst = Math.max(worst, sat(bt)); wIco = Math.max(wIco, sat(ic)); btns.add(x.btn); }
    ok(worst <= (dark ? 0.3 : 0.14), M + ': buttons are calm natural tints, no neon (max chroma ' + worst.toFixed(2) + ')');
    ok(wIco <= 0.3, M + ': line icons are deep (day) / soft pastel (night) colours, no neon (max chroma ' + wIco.toFixed(2) + ')');
    ok(btns.size === 10, M + ': ten coordinated colours, one per button (P21)');
    await ctx.close();
  }

  // ---------------- options and logic (desktop, light)
  const { ctx, p } = await open(b, {});
  const TOTAL = await shown(p);
  ok(TOTAL > 4000, 'start: ' + TOTAL + ' species shown');
  await p.click(sum('family')); await p.waitForTimeout(700);
  // muted -> natural (photo buttons)
  const f0 = await p.evaluate(() => getComputedStyle(document.querySelector('#type-chips .chip[data-type="Viper"]')).filter);
  ok(/grayscale\(0\.5\)/.test(f0), 'unselected photo button is muted, not greyed out (P21: was grayscale 0.85) (filter ' + f0 + ')');
  // lead review: the unpicked words stay readable whatever the photo is - worst case worked out over a black and a white photo
  const phc = await p.evaluate(() => { const c = document.querySelector('#type-chips .chip[data-type="Boa"]'), cs = getComputedStyle(c);
    const m = cs.boxShadow.match(/rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/), ink = cs.color.match(/[\d.]+/g).map(Number);
    const v = m.slice(1, 4).map(Number), a = m[4] == null ? 1 : +m[4];
    const L = (c) => { const x = c.map((u) => { u /= 255; return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }); return 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]; };
    const cr = (x, y) => { const a1 = L(x), b1 = L(y); return (Math.max(a1, b1) + 0.05) / (Math.min(a1, b1) + 0.05); };
    return Math.min(...[0, 255].map((bg) => cr(ink, v.map((u) => u * a + bg * (1 - a))))); });
  ok(phc >= 4.5, 'unpicked photo button: words readable over any photo (worst contrast ' + phc.toFixed(2) + ':1)');
  const before = await boxes(p, '#fsecs .fsec[data-sec="family"] .chip, #fsecs > .fsec:not([open]) > summary');
  await p.click('#type-chips .chip[data-type="Viper"]'); await p.waitForTimeout(600); await p.mouse.move(3, 3); await p.waitForTimeout(300);
  const after = await boxes(p, '#fsecs .fsec[data-sec="family"] .chip, #fsecs > .fsec:not([open]) > summary');
  const moved = before.filter((v, i) => v !== after[i]).length;
  ok(before.length === after.length && moved === 0, 'no layout shift: ' + before.length + ' chips and big buttons keep their boxes after a click (' + moved + ' moved)');
  const f1 = await p.evaluate(() => getComputedStyle(document.querySelector('#type-chips .chip[data-type="Viper"]')).filter);
  ok(f1 === 'none', 'picked photo button shows its natural colours (filter ' + f1 + ')');
  const ring = await p.evaluate(() => getComputedStyle(document.querySelector('#type-chips .chip[data-type="Viper"]')).boxShadow);
  ok(/rgb\(47, 93, 67\) 0px 0px 0px 1px inset/.test(ring) && /0px 0px 0px 2.5px inset/.test(ring), 'picked photo button: a forest ring + a cream inner edge, drawn inside the box (' + ring.slice(0, 90) + ')');
  // the count badge: at the tile's top-right corner, off the icon glyph, at least 18px
  const bd = await p.evaluate(() => { const s = document.querySelector('#fsecs > .fsec.sl-fghost > summary') || document.querySelector('#fsecs > .fsec[data-sec="family"] > summary');
    // P21: the icon is summary::before (18px, first in the row after the summary's left padding), the badge sits on its top-right corner
    const n = s.querySelector('.fsec-n'), r = n.getBoundingClientRect(), sr = s.getBoundingClientRect(), gb = getComputedStyle(s, '::before');
    const gl = sr.left + parseFloat(getComputedStyle(s).paddingLeft), gt = sr.top + sr.height / 2 - parseFloat(gb.height) / 2, gw = parseFloat(gb.width);
    const over = Math.max(0, Math.min(r.right, gl + gw) - Math.max(r.left, gl)) * Math.max(0, Math.min(r.bottom, gt + gw) - Math.max(r.top, gt));
    return { w: r.width, h: r.height, over, txt: getComputedStyle(n, '::after').content, ring: getComputedStyle(n).boxShadow }; });
  ok(bd.w >= 18 && bd.h >= 18 && bd.over <= 4 && /1.5px/.test(bd.ring) && bd.txt === '"1"', 'count badge: ' + bd.w + 'x' + bd.h + 'px at the tile corner, overlap with the icon glyph ' + bd.over.toFixed(1) + 'px2, 1.5px ring (' + bd.ring + ')');
  const bs = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('#type-chips .chip[data-type="Viper"]')); return s.boxShadow; });
  const veil = (bs.match(/rgba?\((\d+), (\d+), (\d+)[^)]*\) 0px 0px 0px 300px/) || []).slice(1).map((v) => v / 255); // (the 300px inset = the veil)
  ok(veil.length === 3 && sat(veil) < 0.05, 'picked photo: a neutral veil only, no coloured overlay (' + bs.slice(0, 60) + ')');
  // multi OR
  await p.click('#type-chips .chip[data-type="Elapid"]'); await p.waitForTimeout(700);
  let a = await actives(p, '#type-chips');
  let n = await shown(p), t = await truth(p, { types: ['Viper', 'Elapid'] });
  ok(a.join() === 'Elapid,Viper' || a.join() === 'Viper,Elapid', 'Viper and Elapid both picked (' + a.join() + ')');
  ok(n === t && t > 700, 'Viper OR Elapid: ' + n + ' shown = ' + t + ' counted from the cards');
  await p.click('#family-toggle'); await p.waitForTimeout(500);
  await p.click('#family-chips .chip[data-family="Typhlopidae"]'); await p.waitForTimeout(700);
  n = await shown(p); t = await truth(p, { types: ['Viper', 'Elapid'], fams: ['Typhlopidae'] });
  ok(n === t && (await actives(p, '#family-chips')).join() === 'Typhlopidae', '(Viper OR Elapid OR Typhlopidae): ' + n + ' = ' + t);
  await p.click('#family-chips .chip[data-family="Typhlopidae"]'); await p.waitForTimeout(600);
  // AND across categories: + Venomous + Australia
  await p.click(sum('venom')); await p.waitForTimeout(600);
  await p.click('#chip-venom'); await p.waitForTimeout(700);
  n = await shown(p); t = await truth(p, { types: ['Viper', 'Elapid'], venom: true });
  ok(n === t, '(Viper OR Elapid) AND Venomous: ' + n + ' = ' + t);
  await p.click(sum('location')); await p.waitForTimeout(600);
  await p.fill('#country-search', 'Australia'); await p.waitForTimeout(700);
  const opt = await p.$('#country-menu [data-country="Australia"], #country-menu > *:first-child');
  if (opt) { await opt.click(); await p.waitForTimeout(900); }
  n = await shown(p); t = await truth(p, { types: ['Viper', 'Elapid'], venom: true, country: 'Australia' });
  ok(n === t && t > 50, '(Viper OR Elapid) AND Australia AND Venomous: ' + n + ' = ' + t + ' counted from the cards');
  // the fbar pills: remove one with its x
  const pills0 = await p.$$eval('#fbar-pills .fbar-pill', (x) => x.map((e) => e.textContent.trim()));
  const vip = await p.$('#fbar-pills .fbar-pill[aria-label="Remove Viper"]');
  if (vip) { await vip.click(); await p.waitForTimeout(900); }
  const pills1 = await p.$$eval('#fbar-pills .fbar-pill', (x) => x.map((e) => e.textContent.trim()));
  n = await shown(p); t = await truth(p, { types: ['Elapid'], venom: true, country: 'Australia' });
  ok(pills0.length === 4 && pills1.length === 3 && !pills1.some((x) => /Viper/.test(x)) && n === t, 'one pill\'s x removes only that filter (' + pills0.join(' | ') + ' -> ' + pills1.join(' | ') + '; ' + n + ' = ' + t + ')');
  ok(!CHECK.test(await p.evaluate(() => document.getElementById('fsecs').innerText + document.getElementById('fbar').innerText)), 'no tick anywhere in the filters');
  const deco = await p.evaluate(() => [...document.querySelectorAll('#fsecs .chip.active, #fsecs .chip.active .chip-label')].map((e) => { const s = getComputedStyle(e); return s.textDecorationLine + '/' + s.borderBottomWidth + '/' + getComputedStyle(e, '::after').content; }));
  ok(deco.length && deco.every((d) => /^none\//.test(d) && !CHECK.test(d)), 'no underline and no tick on picked buttons (' + [...new Set(deco)].join(' ') + ')');
  await clearAll(p);
  ok(await shown(p) === TOTAL && !(await p.$('#fsecs .chip.active')), 'Clear all filters: every filter off, ' + TOTAL + ' shown again');

  // venom: opposites replace each other; venom + poison allowed together
  await openSec(p, 'venom');
  await p.click('#chip-venom'); await p.waitForTimeout(500);
  const vb = await boxes(p, '#fsecs .fsec[data-sec="venom"] .chip');
  await p.click('#chip-nonvenom'); await p.waitForTimeout(700);
  a = await actives(p, '.fsec[data-sec="venom"]');
  n = await shown(p); t = await truth(p, { venom: false });
  ok(a.join() === 'chip-nonvenom' && n === t, 'Venomous then Non-venomous: Non-venomous replaces it (' + a.join() + '; ' + n + ' = ' + t + ')');
  ok(vb.join() === (await boxes(p, '#fsecs .fsec[data-sec="venom"] .chip')).join(), 'venom buttons keep their boxes when the pick swaps');
  const unsel = await rgb(p, '#chip-venom', 'backgroundColor'), sel = await rgb(p, '#chip-nonvenom', 'backgroundColor');
  ok(sat(unsel) < 0.06 && sat(sel) > 0.2, 'text option: muted cream at rest (chroma ' + sat(unsel).toFixed(2) + '), its natural colour when picked (' + sat(sel).toFixed(2) + ')');
  const glow = await p.evaluate(() => getComputedStyle(document.getElementById('chip-nonvenom')).boxShadow);
  ok(glow === 'none', 'no glow on a picked option (' + glow + ')');
  await p.click('#chip-venom'); await p.waitForTimeout(500);
  await p.click('#chip-poison'); await p.waitForTimeout(500);
  await p.click('#chip-nonpoison'); await p.waitForTimeout(700);
  a = await actives(p, '.fsec[data-sec="venom"]');
  n = await shown(p); t = await truth(p, { venom: true, pois: false });
  ok(a.sort().join() === 'chip-nonpoison,chip-venom' && n === t, 'Poisonous then Non-poisonous replaces it; Venomous stays (' + a.join() + '; ' + n + ' = ' + t + ')');
  await p.click('#chip-poison'); await p.waitForTimeout(700);
  n = await shown(p); t = await truth(p, { venom: true, pois: true });
  ok((await actives(p, '.fsec[data-sec="venom"]')).sort().join() === 'chip-poison,chip-venom' && n === t, 'Venomous + Poisonous together allowed (snakes that are both): ' + n + ' = ' + t);
  await clearAll(p);
  // reproduction one at a time
  await openSec(p, 'repro');
  await p.click('#chip-eggs'); await p.waitForTimeout(400); await p.click('#chip-live'); await p.waitForTimeout(600);
  ok((await actives(p, '.fsec[data-sec="repro"]')).join() === 'chip-live', 'Reproduction: Live young replaces Lays eggs');
  await clearAll(p);

  // habitats: several at once (any of them)
  await openSec(p, 'habitats');
  const one = async (id) => { await p.click('#habitat-chips .hab-chip[data-habitat="' + id + '"]'); await p.waitForTimeout(700); return shown(p); };
  const nR = await one(277); await one(277); const nD = await one(281); const nRD = await one(277);
  a = await actives(p, '#habitat-chips .hab-sec > .chip-row');
  ok(a.includes('277') && a.includes('281') && nRD >= Math.max(nR, nD) && nRD <= nR + nD, 'Rainforests OR Deserts: both lit, ' + nRD + ' (Rainforests ' + nR + ', Deserts ' + nD + ')');
  await clearAll(p);
  // characteristics: colours OR, colour AND pattern
  await openSec(p, 'traits');
  const tb = await boxes(p, '#trait-chips .trait-chip');
  await p.click('#trait-chips .trait-chip[data-trait="green"]'); await p.waitForTimeout(700); const nG = await shown(p);
  ok(tb.join() === (await boxes(p, '#trait-chips .trait-chip')).join(), 'a picked characteristic stays where it is (no jump to the front)');
  const gbg = await rgb(p, '#trait-chips .trait-chip[data-trait="green"]', 'backgroundColor');
  ok(gbg[1] > gbg[0] + 0.12 && gbg[1] > gbg[2] + 0.12, 'picked Green shows real green (rgb ' + gbg.map((v) => Math.round(v * 255)).join(',') + ')');
  await p.click('#trait-chips .trait-chip[data-trait="red"]'); await p.waitForTimeout(700); const nGR = await shown(p);
  const rbg = await rgb(p, '#trait-chips .trait-chip[data-trait="red"]', 'backgroundColor');
  ok(rbg[0] > rbg[1] + 0.2, 'picked Red shows real red (rgb ' + rbg.map((v) => Math.round(v * 255)).join(',') + ')');
  await p.click('#trait-chips .trait-chip[data-trait="green"]'); await p.waitForTimeout(700); const nR2 = await shown(p);
  ok(nGR >= Math.max(nG, nR2) && nGR <= nG + nR2, 'Green OR Red: ' + nGR + ' (Green ' + nG + ', Red ' + nR2 + ')');
  await p.click('#trait-chips .trait-chip[data-trait="red"]'); await p.waitForTimeout(500);
  await p.click('#trait-chips .trait-chip[data-trait="green"]'); await p.waitForTimeout(500);
  const pf0 = await p.evaluate(() => getComputedStyle(document.querySelector('#trait-chips .trait-chip[data-trait="striped"]'), '::before').filter);
  await p.click('#trait-chips .trait-chip[data-trait="striped"]'); await p.waitForTimeout(700);
  const nGS = await shown(p);
  const pf1 = await p.evaluate(() => getComputedStyle(document.querySelector('#trait-chips .trait-chip[data-trait="striped"]'), '::before').filter);
  ok(/saturate/.test(pf0) && pf1 === 'none', 'the Striped pattern preview: greyed at rest (' + pf0 + '), natural when picked (' + pf1 + ')');
  ok(nGS <= nG && nGS > 0, 'Green AND Striped: ' + nGS + ' (<= Green ' + nG + ')');
  await clearAll(p);

  // old saved states still load (a single Type string; v7.06 "both" venom / poison picks)
  const st = await p.evaluate(() => { window.SL_CK_APPLY({ typeFilter: 'Viper', venomousOnly: true, nonVenomousOnly: true, sciFilters: ['pois', 'npois', 'eggs', 'live'] });
    return { snap: window.SL_CK_SNAP(), lit: [...document.querySelectorAll('#fsecs .chip.active')].map((c) => c.dataset.type || c.id) }; });
  n = await shown(p); t = await truth(p, { types: ['Viper'] });
  ok(st.snap.typeFilter === 'Viper' && !st.snap.venomousOnly && !st.snap.nonVenomousOnly && st.snap.sciFilters.join() === 'eggs',
    'an old saved state loads: Type Viper; both venom picks = no venom filter; both poison picks dropped; one reproduction kept (' + st.lit.join(',') + ')');
  ok(n <= t && n > 0, 'old state shows Viper + Lays eggs: ' + n + ' (Vipers ' + t + ')');
  const st2 = await p.evaluate(() => { window.SL_CK_APPLY({ typeFilter: 'Viper|Elapid', familyFilters: ['Typhlopidae'] }); return window.SL_CK_SNAP(); });
  n = await shown(p); t = await truth(p, { types: ['Viper', 'Elapid'], fams: ['Typhlopidae'] });
  ok(st2.typeFilter === 'Viper|Elapid' && n === t, 'a new multi state round-trips through the bookmark snapshot: ' + n + ' = ' + t);
  await clearAll(p);
  await ctx.close();

  // ---------------- phones and tablet: the Filters sheet
  for (const w of [360, 390, 768]) {
    const { ctx, p } = await open(b, { w, h: 1024 });
    const fb = await p.$('#sl-fbtn'); if (fb && await fb.isVisible()) { await fb.click(); await p.waitForTimeout(900); }
    for (const s of ['family', 'traits', 'venom']) { const e = await p.$(sum(s)); if (e) { await e.scrollIntoViewIfNeeded(); await e.click(); await p.waitForTimeout(600); } }
    const g = await p.$('#trait-chips .trait-chip[data-trait="green"]'); if (g) { await g.scrollIntoViewIfNeeded(); await g.click(); await p.waitForTimeout(500); }
    const r = await p.evaluate(() => {
      const over = [...document.querySelectorAll('#fsecs .chip, #fsecs summary')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 0.5).length;
      const small = [...document.querySelectorAll('#fsecs .fsec[open] .chip')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40).map((e) => e.textContent.trim().slice(0, 14));
      return { sw: document.documentElement.scrollWidth - innerWidth, over, small, sheet: document.documentElement.classList.contains('sl-fs-mode') };
    });
    ok(r.sw <= 0 && r.over === 0, w + 'px: no horizontal overflow (page ' + r.sw + ', chips past the edge ' + r.over + ')');
    ok(!r.small.length, w + 'px: touch targets >= 40px (' + (r.small.slice(0, 4).join(', ') || 'all') + ')');
    await ctx.close();
  }
  ok(!errs.length, 'zero page errors (' + errs.slice(0, 3).join(' | ') + ')');
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
