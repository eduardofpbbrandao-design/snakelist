// v7.06 pages2: ONE source of truth for "Danger to humans" - the checklist filter, the species boxes, Snake vs Snake,
// the quiz and the species pages all use data/danger.json (the app reads the compact #danger-data that
// tools/build_danger.py writes from it).
// Checks: #danger-data = data/danger.json for every species; the four chips' counts = the data; one chip / two chips (OR) /
// with Venomous, Live young and a country (AND); old ?f=chip-harmful / chip-harmless links and old saved filters;
// design B (no tick, no size change when picked, own colour per chip, contrast >= 4.5 light + dark); phones 390 + 320;
// six well-known species show the same category in the data, the app (filter, map box, quick view, Snake vs Snake) and
// on their species page (badge + key-facts tag link).
// Run after python3 build-site.py, with the worktree served on PORT:
//   PORT=9265 PAGE=index.html node tests/danger-filter-v706.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const PORT = +(process.env.PORT || 9265), BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'danger.json'), 'utf8'));
const CAT = {}; Object.entries(D.species).forEach(([id, v]) => { CAT[id] = v.cat; });
const NDATA = {}; Object.values(CAT).forEach((k) => { NDATA[k] = (NDATA[k] || 0) + 1; });
const CHIPS = { low: 'chip-dg-low', injury: 'chip-dg-injury', medical: 'chip-dg-medical', unknown: 'chip-dg-unknown' };
const LABEL = { low: 'Generally low risk', injury: 'Can cause injury', medical: 'Medically significant venom', unknown: 'Insufficient information' };
// Eduardo's example + the danger helper's five (data/danger.json, checked against their sources in docs/quality/danger-v706.md)
const SIX = { 'morelia-viridis': 'injury', 'python-bivittatus': 'injury', 'oxyuranus-microlepidotus': 'medical', 'dispholidus-typus': 'medical',
  'pantherophis-guttatus': 'low', 'indotyphlops-braminus': 'low' };

// ---- 1. the data file and the app's copy agree
const APP = fs.readFileSync(path.join(ROOT, 'snakelist-synced.html'), 'utf8');
const blob = JSON.parse(APP.match(/<script type="application\/json" id="danger-data">(.*?)<\/script>/s)[1]);
const appCat = {}; ['medical', 'injury', 'low', 'unknown', 'extinct'].forEach((k) => (blob[k] || []).forEach((id) => { appCat[id] = k; }));
const cards = [...APP.matchAll(/<div class="card" data-id="([^"]+)"/g)].map((m) => m[1]);
ok(cards.length > 4000 && cards.every((id) => appCat[id] && appCat[id] === CAT[id]), '#danger-data has the data/danger.json category for every one of ' + cards.length + ' cards');
ok(Object.keys(appCat).length === Object.keys(CAT).length, 'no extra or missing ids (' + Object.keys(appCat).length + ' / ' + Object.keys(CAT).length + ')');
ok(Object.entries(LABEL).every(([k, l]) => blob.labels[k] === l && D._categories[k].label === l), 'labels in the app = labels in data/danger.json');
for (const [id, k] of Object.entries(SIX)) ok(CAT[id] === k && appCat[id] === k, 'data: ' + id + ' = ' + LABEL[k]);
ok(!/id="chip-harmful"|id="chip-harmless"/.test(APP), 'the old group-based "Dangerous to people" / "Low risk" chips are gone (their links are redirected)');

async function route(r) { const u = r.request().url(); if (u.startsWith(BASE)) return r.continue(); return r.abort(); }
async function open(b, vp, opts) {
  opts = opts || {}; const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, colorScheme: opts.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/.*/, route);
  await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-seen', 'sl-tour-done', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, !!opts.dark);
  await p.goto(BASE + (opts.url || PAGE), { waitUntil: 'load', timeout: 180000 });
  if (opts.species) return { ctx, p };
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card') && window.SL_LIST_READY, null, { timeout: 120000 });
  await p.waitForTimeout(opts.wait || 700);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()); });
  return { ctx, p };
}
const count = (p) => p.evaluate(() => { const m = (document.getElementById('result-count').textContent || '').match(/^([\d,]+)/); return m ? +m[1].replace(/,/g, '') : -1; });
const chipN = (p, id) => p.evaluate((id) => { const b = document.querySelector('#' + id + ' .chip-n'); return b ? +b.textContent.replace(/,/g, '') : null; }, id);
const click = async (p, id) => { await p.evaluate((id) => document.getElementById(id).click(), id); await p.waitForTimeout(450); };
const reset = async (p) => { for (let i = 0; i < 3; i++) { await p.evaluate(() => document.getElementById('fbar-reset').click()); await p.waitForTimeout(1300);
  if (await p.evaluate(() => !document.querySelector('#fsecs .chip.active') && !document.querySelectorAll('#fbar-pills .fbar-pill').length)) return; } };
const openSec = (p, n) => p.evaluate((n) => { const d = document.querySelector('.fsec[data-sec="' + n + '"]'); if (!d.open) d.querySelector('summary').click(); }, n);
// an independent count from the cards, #danger-data and #sci-data (not the page's filter code)
const expect = (p, f) => p.evaluate((f) => {
  const dd = JSON.parse(document.getElementById('danger-data').textContent), C = {}; ['medical', 'injury', 'low', 'unknown', 'extinct'].forEach((k) => dd[k].forEach((id) => { C[id] = k; }));
  const sd = JSON.parse(document.getElementById('sci-data').textContent), live = new Set(sd.live.concat(sd.both));
  let n = 0;
  document.querySelectorAll('#grid .card[data-id]').forEach((c) => {
    const id = c.dataset.id;
    if (f.dg && !f.dg.includes(C[id])) return;
    if (f.venom && c.dataset.venomous !== '1') return;
    if (f.live && !live.has(id)) return;
    if (f.country && !(c.dataset.countries || '').split('|').includes(f.country)) return;
    n++;
  });
  return n;
}, f);
const lum = (rgb) => { const srgb = /^color\(srgb/.test(rgb); const a = rgb.replace(/^color\(srgb/, '').match(/[\d.]+/g).slice(0, 3).map((v) => { v = srgb ? +v : +v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const shot = async (p, name, el) => { if (!SHOTS) return; const o = { path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 80 }; if (el) await el.screenshot(o); else await p.screenshot(o); };
const LOOK = () => { // each chip unpicked and picked: colours, size, tick, label centring
  const out = {};
  // FC18: the unpicked pill is translucent at night - its real background is worked out over the panels behind it
  const eff = (el) => { const cv = document.createElement('canvas').getContext('2d'); const st = []; for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; st.push(c); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); if (cv.getImageData(0, 0, 1, 1).data[3] === 255 && !/rgba\(0, 0, 0, 0\)/.test(c)) break; }
    cv.clearRect(0, 0, 1, 1); st.reverse().forEach((c) => { cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); }); const d = cv.getImageData(0, 0, 1, 1).data; return 'rgb(' + d[0] + ', ' + d[1] + ', ' + d[2] + ')'; };
  for (const id of ['chip-dg-low', 'chip-dg-injury', 'chip-dg-medical', 'chip-dg-unknown']) {
    const el = document.getElementById(id); const u = getComputedStyle(el), r0 = el.getBoundingClientRect(); const un = { bg: eff(el), fg: u.color, w: r0.width, h: r0.height };
    el.click();
    const cs = getComputedStyle(el), bf = getComputedStyle(el, '::before'), af = getComputedStyle(el, '::after'), r = el.getBoundingClientRect();
    const lab = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : el.querySelector('.chip-n');
    const rg = document.createRange(); rg.selectNodeContents(lab); const t = rg.getBoundingClientRect();
    out[id] = { un, bg: cs.backgroundColor, fg: cs.color, w: r.width, h: r.height, border: cs.borderTopColor,
      tick: /[✓✔☑]/.test(el.textContent) || (bf.content !== 'none' && bf.content !== 'normal' && bf.content !== '""') || (af.display !== 'none' && af.content !== 'none' && af.content !== 'normal'),
      off: Math.abs((t.top + t.bottom) / 2 - (r.top + r.bottom) / 2), active: el.classList.contains('active') };
    el.click();
  }
  return out;
};

(async () => {
  const b = await chromium.launch();
  // ---- 2. desktop light
  {
    const { ctx, p } = await open(b, { width: 1366, height: 900 });
    const TOTAL = await count(p);
    const st = await p.evaluate(() => ({ secs: [].map.call(document.querySelectorAll('#fsecs > .fsec'), (d) => d.dataset.sec),
      inDanger: ['chip-dg-low', 'chip-dg-injury', 'chip-dg-medical', 'chip-dg-unknown'].every((id) => document.getElementById(id).closest('.fsec').dataset.sec === 'danger'),
      order: [].map.call(document.querySelectorAll('.fsec[data-sec="danger"] .chip'), (c) => c.id) }));
    ok(st.inDanger && st.secs.indexOf('danger') === st.secs.indexOf('venom') + 1, 'a "Danger to humans" section right after Venom & poison: ' + st.secs.join(','));
    await openSec(p, 'danger'); await p.waitForTimeout(400);
    const help = await p.evaluate(() => { const d = document.querySelector('.fsec[data-sec="danger"]'), h = d.querySelector('.sl-fhelp'), n = d.querySelector('.sci-help');
      const before = !!n.offsetParent; h.click(); const after = !!n.offsetParent; const txt = n.textContent; h.click();
      return { has: !!h, before, after, all: ['Medically significant venom:', 'Can cause injury:', 'Generally low risk:', 'Insufficient information:'].every((w) => txt.includes(w)),
        notSame: /does not always mean dangerous/.test(txt) && /not mean completely harmless/.test(txt), titles: d.querySelectorAll('[title]').length,
        rule: !!d.querySelector('.sci-rule').offsetParent }; });
    ok(help.has && !help.before && help.after && help.all && help.notSame && help.titles === 0 && help.rule, 'the "?" explains all four categories (venomous != dangerous, non-venomous != harmless), the OR rule is visible, no title tooltips ' + JSON.stringify(help));
    // chip numbers = data/danger.json
    for (const [k, id] of Object.entries(CHIPS)) {
      const n = await chipN(p, id), lab = await p.evaluate((id) => document.getElementById(id).firstChild.textContent.trim(), id);
      ok(n === NDATA[k] && lab === LABEL[k], id + ': "' + lab + '" ' + n + ' = data/danger.json ' + NDATA[k]);
    }
    ok(Object.keys(CHIPS).reduce((s, k) => s + NDATA[k], 0) + (NDATA.extinct || 0) === TOTAL, 'the four + ' + NDATA.extinct + ' fossils (shown as Extinct, as on the species pages) = all ' + TOTAL);
    // one chip: the list = that category, every listed snake has it
    for (const [k, id] of Object.entries(CHIPS)) {
      await click(p, id); await p.waitForTimeout(500);
      const c = await count(p), bad = await p.evaluate((k) => [...document.querySelectorAll('#grid .card')].filter((c) => getComputedStyle(c).display !== 'none' && c.offsetParent).filter((c) => window.SL_DANGER(c.dataset.id) !== k).length, k);
      ok(c === NDATA[k] && bad === 0, id + ' alone lists ' + c + ' (data ' + NDATA[k] + '), no card of another category on screen');
      await reset(p);
    }
    // OR within the group
    await click(p, 'chip-dg-medical'); await click(p, 'chip-dg-injury'); await p.waitForTimeout(500);
    ok(await count(p) === NDATA.medical + NDATA.injury, 'Medically significant + Can cause injury = either (' + await count(p) + ')');
    await reset(p);
    // AND with other groups
    await click(p, 'chip-dg-unknown'); await click(p, 'chip-venom'); await p.waitForTimeout(500);
    let c = await count(p); ok(c === await expect(p, { dg: ['unknown'], venom: true }) && c > 0 && c < NDATA.unknown, 'Insufficient information + Venomous = both (' + c + ')');
    await reset(p);
    await click(p, 'chip-dg-medical'); await click(p, 'chip-live'); await p.waitForTimeout(500);
    const a1 = await count(p); ok(a1 === await expect(p, { dg: ['medical'], live: true }) && a1 > 0, 'Medically significant venom + Gives birth to live young = ' + a1);
    await p.evaluate(() => window.SL_CK_COUNTRY.set(['Australia'])); await p.waitForTimeout(1000);
    const a2 = await count(p); ok(a2 === await expect(p, { dg: ['medical'], live: true, country: 'Australia' }) && a2 > 0 && a2 < a1, '+ Australia = ' + a2);
    const pills = await p.evaluate(() => [...document.querySelectorAll('#fbar-pills .fbar-pill')].map((x) => x.textContent.replace(/\s*×\s*$/, '').trim()));
    ok(pills.includes('Medically significant venom') && pills.includes('Gives birth to live young'), 'active pills: ' + pills.join(' | '));
    ok(await p.evaluate(() => document.querySelector('.fsec[data-sec="danger"] .fsec-n').textContent) === '1 selected', 'section badge "1 selected"');
    await shot(p, 'after-filters-combo-desktop', await p.$('.fsec[data-sec="danger"]'));
    await reset(p);
    ok(await count(p) === TOTAL && await p.evaluate(() => !document.querySelector('.fsec[data-sec="danger"] .chip.active')), 'Reset clears the group');
    // bookmarks: new + old saved filters
    await p.evaluate(() => window.SL_CK_APPLY({ dangerFilters: ['low', 'bogus', 'low'] })); await p.waitForTimeout(900);
    ok(JSON.stringify(await p.evaluate(() => window.SL_DG.get())) === '["low"]' && await count(p) === NDATA.low, 'a saved filter is cleaned and applied (low ' + NDATA.low + ')');
    const snap = await p.evaluate(() => window.SL_CK_SNAP());
    ok(JSON.stringify(snap.dangerFilters) === '["low"]' && !('harmfulOnly' in snap), 'bookmarks save dangerFilters');
    await p.evaluate(() => window.SL_CK_APPLY({ harmfulOnly: true })); await p.waitForTimeout(900);
    ok(JSON.stringify(await p.evaluate(() => window.SL_DG.get().sort())) === '["injury","medical"]' && await count(p) === NDATA.medical + NDATA.injury, 'an old bookmark "Dangerous to people" = Medically significant venom + Can cause injury');
    await p.evaluate(() => window.SL_CK_APPLY({ harmlessOnly: true })); await p.waitForTimeout(900);
    ok(JSON.stringify(await p.evaluate(() => window.SL_DG.get())) === '["low"]', 'an old bookmark "Low risk" = Generally low risk');
    await reset(p);
    // design B: own colour per chip, picked = fill + border + contrast, no tick, no size change, label centred
    const look = await p.evaluate(LOOK);
    // FC18 (18 Dec 2026): the natural palette (sage, ochre, rust, slate) - was 'rgb(74, 107, 89)', 'rgb(143, 93, 0)', 'rgb(189, 62, 45)', 'rgb(74, 85, 104)'
    const want = { 'chip-dg-low': 'rgb(77, 109, 89)', 'chip-dg-injury': 'rgb(133, 102, 31)', 'chip-dg-medical': 'rgb(161, 69, 47)', 'chip-dg-unknown': 'rgb(78, 89, 94)' };
    for (const [id, L] of Object.entries(look)) {
      ok(L.active && L.bg === want[id] && L.border === want[id] && contrast(L.fg, L.bg) >= 4.5 && contrast(L.un.fg, L.un.bg) >= 4.5 && !L.tick && Math.abs(L.w - L.un.w) < 0.6 && Math.abs(L.h - L.un.h) < 0.6 && L.off <= 1.5,
        'light ' + id + ': picked ' + L.bg + ' ' + contrast(L.fg, L.bg).toFixed(2) + ':1, unpicked ' + contrast(L.un.fg, L.un.bg).toFixed(2) + ':1, no tick, size ' + L.un.w.toFixed(1) + 'x' + L.un.h.toFixed(1) + ' -> ' + L.w.toFixed(1) + 'x' + L.h.toFixed(1) + ', label off-centre ' + L.off.toFixed(1) + 'px');
    }
    // FC18: at rest every option is the same muted cream pill; each one reveals its own colour when picked
    ok(new Set(Object.values(look).map((L) => L.bg)).size === 4 && new Set(Object.values(look).map((L) => L.un.bg)).size === 1, 'each chip reveals its own colour when picked (muted alike at rest)');
    await shot(p, 'after-filters-desktop-light', await p.$('.fsec[data-sec="danger"]'));
    // the species boxes: map box and quick view show the page's category + "Read why"
    for (const [id, k] of Object.entries(SIX)) {
      await p.evaluate(() => document.getElementById('tab-guide').click()); await p.waitForTimeout(200);
      const q = await p.evaluate((id) => { window.SL_PREVIEW(id); const dd = document.querySelector('.qp-panel .qp-dg'); const a = dd && dd.querySelector('a.sl-dg-why');
        return { lab: dd && dd.querySelector('.sl-dg') && dd.querySelector('.sl-dg').textContent, href: a && a.getAttribute('href'), venom: [...document.querySelectorAll('.qp-facts dt')].map((d) => d.textContent + ':' + d.nextElementSibling.textContent).join(' | ') }; }, id);
      ok(q.lab === LABEL[k] && /#danger$/.test(q.href || '') && q.href.includes(id), 'quick view ' + id + ': ' + q.lab + ', Read why -> ' + q.href);
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      const m = await p.evaluate((id) => { if (!window.SL_MAP_SPECIES_INFO || !window.SL_MAP_SPECIES_INFO(id)) return {}; const dd = document.querySelector('.sp-info .sp-info-dg'); const a = dd && dd.querySelector('a.sl-dg-why');
        return { lab: dd && dd.querySelector('.sl-dg').textContent, href: a && a.getAttribute('href'), harm: /Harm<|>Low risk<|Dangerous to people/.test(document.querySelector('.sp-info').innerHTML) }; }, id);
      ok(m.lab === LABEL[k] && /#danger$/.test(m.href || '') && !m.harm, 'map box ' + id + ': ' + m.lab + ', Read why -> ' + m.href + ', no old Harm row');
      await p.evaluate(() => { const x = document.querySelector('.sp-info-x'); if (x) x.click(); }); await p.waitForTimeout(200);
    }
    // Snake vs Snake
    await p.evaluate(() => document.getElementById('tab-guide').click());
    const vs = await p.evaluate(async () => { if (!window.SL_FEAT_LOAD) return { err: 'no SL_FEAT_LOAD' };
      try { await window.SL_FEAT_LOAD('vs'); } catch (e) { return { err: String(e) }; } // the app's loader (vs.js + vs.css)
      if (!window.SL_VS) return { err: 'no SL_VS' };
      window.SL_VS.open(['morelia-viridis', 'oxyuranus-microlepidotus', 'pantherophis-guttatus']); for (let i = 0; i < 80 && !document.querySelector('.vs-row[data-k="danger"] .sl-dg'); i++) await new Promise((r) => setTimeout(r, 150));
      const row = document.querySelector('.vs-row[data-k="danger"]'); if (row) row.scrollIntoView({ block: 'center' });
      const cells = row ? [...row.querySelectorAll('.sl-dg')].map((e) => e.textContent) : [];
      const links = row ? [...row.querySelectorAll('a.sl-dg-why')].map((a) => a.getAttribute('href')) : [];
      return { cells, links, head: row && row.querySelector('h4').textContent }; });
    ok(JSON.stringify(vs.cells) === JSON.stringify([LABEL.injury, LABEL.medical, LABEL.low]) && vs.links.length === 3 && vs.links.every((h) => /#danger$/.test(h)), 'Snake vs Snake: Danger to humans row ' + JSON.stringify(vs));
    await shot(p, 'after-vs-danger-row');
    await p.evaluate(() => window.SL_VS && window.SL_VS.close && window.SL_VS.close());
    // ?f= links: old ids still work
    for (const [f, want2] of [['chip-harmful', ['chip-dg-medical', 'chip-dg-injury']], ['chip-harmless', ['chip-dg-low']], ['chip-dg-unknown', ['chip-dg-unknown']]]) {
      await p.goto(BASE + PAGE + '?f=' + f, { waitUntil: 'load', timeout: 180000 });
      await p.waitForFunction(() => window.__introDone && window.SL_LIST_READY, null, { timeout: 120000 }); await p.waitForTimeout(3000);
      const on = await p.evaluate(() => [...document.querySelectorAll('.fsec[data-sec="danger"] .chip.active')].map((c) => c.id).sort());
      const nn = want2.reduce((s, id) => s + NDATA[Object.keys(CHIPS).find((k) => CHIPS[k] === id)], 0);
      ok(JSON.stringify(on) === JSON.stringify(want2.slice().sort()) && await count(p) === nn, '?f=' + f + ' opens ' + on.join(' + ') + ' (' + nn + ')');
    }
    ok(!p.errs.length, 'desktop light: no page errors ' + p.errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // ---- 3. dark
  {
    const { ctx, p } = await open(b, { width: 1366, height: 900 }, { dark: true });
    await openSec(p, 'danger'); await p.waitForTimeout(400);
    const look = await p.evaluate(LOOK);
    for (const [id, L] of Object.entries(look)) ok(contrast(L.fg, L.bg) >= 4.5 && contrast(L.un.fg, L.un.bg) >= 4.5 && !L.tick && Math.abs(L.w - L.un.w) < 0.6,
      'dark ' + id + ': picked ' + L.bg + ' ' + contrast(L.fg, L.bg).toFixed(2) + ':1, unpicked ' + L.un.fg + ' on ' + L.un.bg + ' ' + contrast(L.un.fg, L.un.bg).toFixed(2) + ':1, no tick, same size');
    await shot(p, 'after-filters-desktop-dark', await p.$('.fsec[data-sec="danger"]'));
    // the quick view label in dark mode is readable
    const q = await p.evaluate(() => { window.SL_PREVIEW('morelia-viridis'); const e = document.querySelector('.qp-panel .sl-dg'); const cs = getComputedStyle(e); return { fg: cs.color, bg: cs.backgroundColor }; });
    ok(contrast(q.fg, q.bg) >= 4.5, 'dark quick view label ' + contrast(q.fg, q.bg).toFixed(2) + ':1');
    ok(!p.errs.length, 'dark: no page errors');
    await ctx.close();
  }
  // ---- 4. phones: the Filters sheet
  for (const w of [390, 320]) {
    const { ctx, p } = await open(b, { width: w, height: 800 });
    const TOTAL = await count(p);
    await p.click('#sl-fbtn'); await p.waitForTimeout(500);
    await openSec(p, 'danger'); await p.waitForTimeout(500);
    const m = await p.evaluate(() => { const els = ['chip-dg-low', 'chip-dg-injury', 'chip-dg-medical', 'chip-dg-unknown'].map((id) => document.getElementById(id));
      return { inSheet: els.every((e) => e.closest('#sl-fsheet')), small: els.filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.id),
        wide: [...document.querySelectorAll('#sl-fsheet .fsec[data-sec="danger"] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.id || e.className).slice(0, 4),
        over: document.documentElement.scrollWidth - innerWidth }; });
    ok(m.inSheet && !m.small.length && !m.wide.length && m.over <= 0, w + 'px: the four chips in the sheet, >= 40px tall, nothing sticks out ' + JSON.stringify(m));
    await p.evaluate(() => document.querySelector('#sl-fsheet .fsec[data-sec="danger"]').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
    const look = await p.evaluate(LOOK);
    ok(Object.values(look).every((L) => !L.tick && Math.abs(L.w - L.un.w) < 0.6 && Math.abs(L.h - L.un.h) < 0.6), w + 'px: no tick, no size change when picked');
    await p.click('#chip-dg-medical'); await p.waitForTimeout(500); await p.click('#chip-venom').catch(async () => { await openSec(p, 'venom'); await p.click('#chip-venom'); }); await p.waitForTimeout(1200);
    const exp = await expect(p, { dg: ['medical'], venom: true });
    const n1 = await p.evaluate(() => ({ badge: document.getElementById('sl-fbtn-n').textContent, done: document.getElementById('sl-fsheet-done').textContent }));
    ok(n1.badge === '2' && n1.done.includes(exp.toLocaleString('en-US')) && await count(p) === exp, w + 'px: Medically significant venom + Venomous in the sheet = ' + exp + ' ' + JSON.stringify(n1));
    await p.evaluate(() => document.querySelector('#sl-fsheet .fsec[data-sec="danger"]').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
    await shot(p, 'after-filters-phone-' + w);
    await p.click('#sl-fsheet-clear'); await p.waitForTimeout(1500);
    ok(await count(p) === TOTAL, w + 'px: Clear all resets to ' + TOTAL);
    ok(!p.errs.length, w + 'px: no page errors ' + p.errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  // ---- 5. the species pages say the same
  {
    const page = (id) => fs.readdirSync(path.join(ROOT, 'species')).filter((x) => x.endsWith('-' + id + '.html') || x === id + '.html').sort((a, b) => b.length - a.length)[0];
    for (const [id, k] of Object.entries(SIX)) {
      const f = page(id); const h = fs.readFileSync(path.join(ROOT, 'species', f), 'utf8');
      const badge = (h.match(/<span class="dg-badge dg-b-(\w+)">([^<]+)<\/span>/) || []);
      const pro = /href="pro\.css"/.test(h), tag = pro || new RegExp('href="\\.\\./\\?f=' + CHIPS[k] + '"').test(h); // (the 5 "pro design" pages have no key-facts tags)
      const old = /f=chip-harmful|f=chip-harmless|Dangerous to people<|Low risk to people/.test(h);
      ok(badge[1] === k && badge[2] === LABEL[k] && tag && !old, 'species page ' + f + ': badge "' + badge[2] + '", key-facts tag links to ?f=' + CHIPS[k] + ', no old group wording');
    }
    // a country page uses the same four
    const br = fs.readFileSync(path.join(ROOT, 'species', 'country', 'brazil.html'), 'utf8');
    ok(/Danger to humans/.test(br) && /medically significant venom/.test(br) && /insufficient information/.test(br) && !/dangerously venomous|giant constrictors<|harmful to people/.test(br), 'country page (Brazil): the same four categories, no old split');
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
