// v7.06 Reproduction + Venom & poison filters (data/sci-status.json from tools/sci_status.py).
// Checks: the data for well-known species, the two new filter sections, OR within a group / AND between groups,
// counts against an independent count from the data, active pills, section badges, Reset / Clear all, ?f= links,
// bookmarks (SL_CK_SNAP / SL_CK_APPLY), design B colours (contrast, no tick, labels centred), phones 390 + 320,
// the species pages' facts and links, and that Unknown is only ever "no checked source".
// Run after python3 build-site.py, with the worktree served on PORT:
//   PORT=9240 PAGE=index.html node tests/sci-filters-v706.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const PORT = +(process.env.PORT || 8933), BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'sci-status.json'), 'utf8'));
const SP = DATA.species;

// ---- 1. the data: well-known species, each checked against its sources (see docs/quality/scifilters-v706.md)
const R = (id) => (SP[id] || {}).repro || {}, P = (id) => (SP[id] || {}).poison || {};
const EXPECT_R = { 'python-bivittatus': 'eggs', 'boa-constrictor': 'live', 'vipera-berus': 'live', 'naja-naja': 'eggs',
  'oxyuranus-microlepidotus': 'eggs', 'crotalus-atrox': 'live', 'pantherophis-guttatus': 'eggs', 'rhabdophis-tigrinus': 'eggs', 'thamnophis-sirtalis': 'live' };
for (const [id, v] of Object.entries(EXPECT_R)) ok(R(id).value === v && R(id).level === 'species' && (R(id).src || []).length > 0, 'data: ' + id + ' reproduction = ' + v + ' (species level, ' + (R(id).src || []).join('+') + ')');
ok(P('rhabdophis-tigrinus').value === 'poisonous' && P('rhabdophis-tigrinus').src.includes('hutchinson2007'), 'data: Rhabdophis tigrinus poisonous (Hutchinson et al. 2007)');
ok(P('thamnophis-sirtalis').value === 'poisonous' && P('thamnophis-sirtalis').src.includes('williams2004'), 'data: Thamnophis sirtalis poisonous (Williams et al. 2004), and it is non-venomous on the card');
ok(P('pantherophis-guttatus').value === 'non-poisonous', 'data: corn snake non-poisonous');
ok(P('rhabdophis-chrysargos').value === 'non-poisonous' && P('rhabdophis-lineatus').value === 'unknown', 'data: nuchal glands absent -> non-poisonous; not known -> unknown (Takeuchi et al. 2018 Table 1)');
const vals = Object.values(SP);
const nPois = vals.filter((x) => x.poison.value === 'poisonous').length, nVen = (fs.readFileSync(path.join(ROOT, 'snakelist-synced.html'), 'utf8').match(/data-venomous="1"/g) || []).length;
ok(nPois < 40 && nPois >= 10, 'data: poisonous is rare (' + nPois + ') - venomous snakes (' + nVen + ') are not made poisonous');
ok(vals.every((x) => x.repro.value === 'unknown' || (x.repro.src || []).length), 'data: every known reproduction value has a source');
ok(vals.every((x) => x.poison.value === 'unknown' || (x.poison.src || []).length), 'data: every known poison value has a source');
ok(vals.every((x) => x.repro.value === 'unknown' || ['species', 'genus'].includes(x.repro.level)), 'data: every known value says species or genus level');
ok(vals.filter((x) => x.repro.level === 'genus').every((x) => (x.repro.src || []).includes('zimin2022')), 'data: genus-level (estimated) values cite Zimin et al. 2022');
ok(vals.filter((x) => x.repro.ovo).every((x) => x.repro.value === 'live' && (x.repro.ovo === 'rdb' ? /ovovivipar/i.test(x.repro.rdb || '') : /eggs hatch inside|ovovivipar/i.test(x.repro.text || ''))), 'data: the ovoviviparous note only where a source says so (The Reptile Database\'s word, or an account: eggs hatch inside the mother)');

// ---- the page
async function route(r) { const u = r.request().url(); if (u.startsWith(BASE) || /fonts\.(googleapis|gstatic)\.com/.test(u)) return r.continue(); return r.abort(); }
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
  await p.waitForTimeout(700);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()); });
  return { ctx, p };
}
const count = (p) => p.evaluate(() => { const m = (document.getElementById('result-count').textContent || '').match(/^([\d,]+)/); return m ? +m[1].replace(/,/g, '') : -1; });
const chipN = (p, id) => p.evaluate((id) => { const b = document.querySelector('#' + id + ' .chip-n'); return b ? +b.textContent.replace(/,/g, '') : null; }, id);
const click = async (p, id) => { await p.evaluate((id) => document.getElementById(id).click(), id); await p.waitForTimeout(450); };
const reset = async (p) => { await p.evaluate(() => document.getElementById('fbar-reset').click()); await p.waitForTimeout(1300); };
const openSec = (p, n) => p.evaluate((n) => { const d = document.querySelector('.fsec[data-sec="' + n + '"]'); if (!d.open) d.querySelector('summary').click(); }, n);
// an independent count, from the cards and #sci-data (not the page's own filter code)
const expect = (p, f) => p.evaluate((f) => {
  const d = JSON.parse(document.getElementById('sci-data').textContent || '{}'); const S = {}; Object.keys(d).forEach((k) => { S[k] = new Set(d[k]); });
  let n = 0;
  document.querySelectorAll('#grid .card[data-id]').forEach((c) => {
    const id = c.dataset.id, ven = c.dataset.venomous === '1';
    if (f.venom && !f.safe && !ven) return; if (f.safe && !f.venom && ven) return;
    const r = S.eggs.has(id) ? 'eggs' : S.live.has(id) ? 'live' : S.both.has(id) ? 'both' : 'unknown';
    if (f.repro && !f.repro.some((k) => k === 'runk' ? r === 'unknown' : r === k || r === 'both')) return;
    const po = S.pois.has(id) ? 'p' : S.npois.has(id) ? 'n' : 'u';
    if (f.poison && !f.poison.some((k) => (k === 'pois' && po === 'p') || (k === 'npois' && po === 'n'))) return;
    if (f.country && !(c.dataset.countries || '').split('|').includes(f.country)) return;
    n++;
  });
  return n;
}, f);
const lum = (rgb) => { const srgb = /^color\(srgb/.test(rgb); const a = rgb.replace(/^color\(srgb/, '').match(/[\d.]+/g).slice(0, 3).map((v) => { v = srgb ? +v : +v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const shot = async (p, name, el) => { if (!SHOTS) return; const o = { path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 80 }; if (el) await el.screenshot(o); else await p.screenshot(o); };

(async () => {
  const b = await chromium.launch();
  // ---- 2. desktop light: sections, counts, combinations, pills, reset, links, bookmarks
  {
    const { ctx, p } = await open(b, { width: 1366, height: 900 });
    const TOTAL = await count(p);
    const st = await p.evaluate(() => ({
      venomIn: document.getElementById('chip-venom').closest('.fsec').dataset.sec, nonIn: document.getElementById('chip-nonvenom').closest('.fsec').dataset.sec,
      traitsHasVenom: !!document.querySelector('.fsec[data-sec="traits"] #chip-venom'), secs: [].map.call(document.querySelectorAll('#fsecs > .fsec'), (d) => d.dataset.sec),
      repro: ['chip-eggs', 'chip-live', 'chip-repro-unk'].every((id) => document.getElementById(id).closest('.fsec').dataset.sec === 'repro'),
      poison: ['chip-poison', 'chip-nonpoison'].every((id) => document.getElementById(id).closest('.fsec').dataset.sec === 'venom') }));
    ok(st.venomIn === 'venom' && st.nonIn === 'venom' && !st.traitsHasVenom, 'Venomous / Non-venomous moved (same ids) into Venom & poison, not duplicated in Characteristics');
    ok(st.repro && st.poison && st.secs.includes('repro') && st.secs.includes('venom'), 'new sections present: ' + st.secs.join(','));
    await openSec(p, 'venom'); await openSec(p, 'repro'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => /either/.test(document.querySelector('.fsec[data-sec="venom"] .sci-rule').textContent) && !!document.querySelector('.fsec[data-sec="venom"] .sci-rule').offsetParent), 'the combination rule is visible in the section');
    // the "?" help: notes hidden until asked, then shown; no hover title tooltips
    const help = await p.evaluate(() => { const d = document.querySelector('.fsec[data-sec="repro"]'), h = d.querySelector('.sl-fhelp'), n = d.querySelector('.sci-help');
      const before = !!n.offsetParent; h.click(); const after = !!n.offsetParent; const txt = n.textContent; h.click();
      return { has: !!h, before, after, ovi: /oviparous/.test(txt) && /viviparous/.test(txt) && /ovoviviparous/.test(txt),
        titles: document.querySelectorAll('.fsec[data-sec="repro"] [title], .fsec[data-sec="venom"] [title]').length }; });
    ok(help.has && !help.before && help.after && help.ovi && help.titles === 0, 'Reproduction "?" explains oviparous / viviparous / ovoviviparous; no title tooltips ' + JSON.stringify(help));
    const vh = await p.evaluate(() => { const d = document.querySelector('.fsec[data-sec="venom"]'); d.querySelector('.sl-fhelp').click(); const t = d.querySelector('.sci-help').textContent; d.querySelector('.sl-fhelp').click(); return t; });
    ok(/Venomous:/.test(vh) && /Non-venomous:/.test(vh) && /Poisonous:/.test(vh) && /Non-poisonous:/.test(vh) && /not opposites/.test(vh) && /does not always mean dangerous/.test(vh) && /does not mean safe to handle/.test(vh),
      'Venom & poison "?" explains all four words, not opposites, venomous != dangerous, non-venomous != safe');
    // chip numbers = independent counts
    const nEggs = await chipN(p, 'chip-eggs'), nLive = await chipN(p, 'chip-live'), nUnk = await chipN(p, 'chip-repro-unk'), nP = await chipN(p, 'chip-poison'), nNP = await chipN(p, 'chip-nonpoison');
    ok(nEggs === await expect(p, { repro: ['eggs'] }) && nLive === await expect(p, { repro: ['live'] }) && nUnk === await expect(p, { repro: ['runk'] }), 'chip counts: eggs ' + nEggs + ', live ' + nLive + ', unknown ' + nUnk);
    ok(nP === await expect(p, { poison: ['pois'] }) && nNP === await expect(p, { poison: ['npois'] }), 'chip counts: poisonous ' + nP + ', non-poisonous ' + nNP);
    const nBoth = (JSON.parse(await p.evaluate(() => document.getElementById('sci-data').textContent)).both || []).length;
    ok(nEggs + nLive - nBoth + nUnk === TOTAL, 'eggs + live - both + unknown = all ' + TOTAL + ' species (Unknown = no checked source)');
    // single picks: the list = the chip number
    for (const id of ['chip-eggs', 'chip-live', 'chip-repro-unk', 'chip-poison', 'chip-nonpoison']) {
      const n = await chipN(p, id); await click(p, id); await p.waitForTimeout(500);
      ok(await count(p) === n, id + ': picking it lists ' + n); await reset(p);
    }
    // OR within a group
    await click(p, 'chip-eggs'); await click(p, 'chip-live'); await p.waitForTimeout(500);
    ok(await count(p) === await expect(p, { repro: ['eggs', 'live'] }), 'Lays eggs + Live young = either (' + await count(p) + ')');
    await reset(p);
    await click(p, 'chip-venom'); await click(p, 'chip-nonvenom'); await p.waitForTimeout(500);
    ok(await count(p) === TOTAL, 'Venomous + Non-venomous = either = all ' + TOTAL);
    await reset(p);
    // AND between groups: Venomous + Poisonous
    await click(p, 'chip-venom'); await click(p, 'chip-poison'); await p.waitForTimeout(500);
    const vp = await count(p);
    ok(vp === await expect(p, { venom: true, poison: ['pois'] }) && vp > 0 && vp < nP + 1, 'Venomous + Poisonous = both (' + vp + ')');
    await reset(p);
    // Eduardo's examples: Venomous + Live young + Australia; Non-venomous + Lays eggs + Green
    const demo = [];
    const before0 = await count(p);
    await click(p, 'chip-venom'); const a1 = await count(p);
    await click(p, 'chip-live'); const a2 = await count(p);
    await p.evaluate(() => window.SL_CK_COUNTRY.set(['Australia'])); await p.waitForTimeout(900); const a3 = await count(p);
    ok(a3 === await expect(p, { venom: true, repro: ['live'], country: 'Australia' }) && a3 > 0 && a3 < a2, 'Venomous + Live young + Australia = ' + a3 + ' (all ' + before0 + ' -> ' + a1 + ' -> ' + a2 + ' -> ' + a3 + ')');
    demo.push({ combo: 'Venomous + Live young + Australia', steps: [before0, a1, a2, a3] });
    const pills = await p.evaluate(() => [].map.call(document.querySelectorAll('#fbar-pills .fbar-pill'), (x) => x.textContent.replace('×', '').trim()));
    ok(pills.includes('Venomous') && pills.includes('Gives birth to live young') && pills.some((x) => /Australia/.test(x)), 'active pills: ' + pills.join(' | '));
    const badges = await p.evaluate(() => ({ v: document.querySelector('.fsec[data-sec="venom"] .fsec-n').textContent, r: document.querySelector('.fsec[data-sec="repro"] .fsec-n').textContent }));
    ok(badges.v === '1 selected' && badges.r === '1 selected', 'section badges ' + JSON.stringify(badges));
    await shot(p, 'demo-venomous-live-australia');
    // a pill removes its filter
    await p.evaluate(() => { const b = [].find.call(document.querySelectorAll('#fbar-pills .fbar-pill'), (x) => /live young/.test(x.textContent)); b.click(); }); await p.waitForTimeout(900);
    ok(!(await p.evaluate(() => document.getElementById('chip-live').classList.contains('active'))), 'removing the Live young pill switches the chip off');
    await reset(p);
    ok(await count(p) === TOTAL && !(await p.evaluate(() => document.querySelector('#fsecs .chip.active'))) && !(await p.evaluate(() => window.SL_CK_COUNTRY.get().length)), 'Reset all filters: everything off, all ' + TOTAL);
    await click(p, 'chip-nonvenom'); const b1 = await count(p);
    await click(p, 'chip-eggs'); const b2 = await count(p);
    await openSec(p, 'traits'); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#trait-chips .trait-chip[data-trait="green"]').click()); await p.waitForTimeout(900); const b3 = await count(p);
    const gExp = await p.evaluate(() => { const pass = window.SL_PASSER(); return [].filter.call(document.querySelectorAll('#grid .card[data-id]'), (c) => pass(c)).length; });
    ok(b3 === gExp && b3 > 0 && b3 < b2 && b2 < b1, 'Non-venomous + Lays eggs + Green = ' + b3 + ' (all ' + TOTAL + ' -> ' + b1 + ' -> ' + b2 + ' -> ' + b3 + ')');
    demo.push({ combo: 'Non-venomous + Lays eggs + Green', steps: [TOTAL, b1, b2, b3] });
    // every listed card really is non-venomous and lays eggs
    const bad = await p.evaluate(() => { const d = JSON.parse(document.getElementById('sci-data').textContent); const E = new Set(d.eggs.concat(d.both)); const pass = window.SL_PASSER();
      return [].filter.call(document.querySelectorAll('#grid .card[data-id]'), (c) => pass(c)).filter((c) => c.dataset.venomous === '1' || !E.has(c.dataset.id)).length; });
    ok(bad === 0, 'every snake listed is non-venomous and lays eggs');
    // bookmarks + back: the picks are saved and put back
    const snap = await p.evaluate(() => window.SL_CK_SNAP());
    ok(JSON.stringify(snap.sciFilters) === '["eggs"]' && snap.nonVenomousOnly === true, 'bookmark snapshot keeps the picks ' + JSON.stringify(snap.sciFilters));
    await reset(p);
    await p.evaluate((s) => window.SL_CK_APPLY(s), snap); await p.waitForTimeout(2000);
    const rb = await count(p);
    ok(rb === b3 && await p.evaluate(() => document.getElementById('chip-eggs').classList.contains('active')), 'bookmark restores Non-venomous + Lays eggs + Green = ' + b3 + ' (got ' + rb + ')');
    await p.evaluate(() => window.SL_CK_APPLY({ sciFilters: ['bogus', 'pois', 'pois'] })); await p.waitForTimeout(900);
    ok(JSON.stringify(await p.evaluate(() => window.SL_SCI.get())) === '["pois"]' && await count(p) === nP, 'a saved filter with unknown keys is cleaned');
    // an old saved filter (no sciFilters, venomousOnly) still works
    await p.evaluate(() => window.SL_CK_APPLY({ venomousOnly: true })); await p.waitForTimeout(900);
    ok(await count(p) === nVen && await p.evaluate(() => document.getElementById('chip-venom').classList.contains('active')), 'an old saved filter (venomousOnly) still works: ' + nVen);
    await reset(p);
    fs.writeFileSync(path.join(SHOTS || require('os').tmpdir(), 'sci-demo-counts.json'), JSON.stringify(demo, null, 1));
    // design B: picked = solid fill, white text >= 4.5:1, no tick, label centred; unpicked text readable
    const look = await p.evaluate(() => {
      const out = {};
      for (const id of ['chip-eggs', 'chip-live', 'chip-repro-unk', 'chip-poison', 'chip-nonpoison', 'chip-venom', 'chip-nonvenom']) {
        const el = document.getElementById(id); const cs0 = getComputedStyle(el); const un = { bg: cs0.backgroundColor, fg: cs0.color };
        el.click();
        const cs = getComputedStyle(el), bf = getComputedStyle(el, '::before'), af = getComputedStyle(el, '::after');
        const lab = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : el.querySelector('.chip-n');
        const rg = document.createRange(); rg.selectNodeContents(lab); const t = rg.getBoundingClientRect(), r = el.getBoundingClientRect();
        out[id] = { un, bg: cs.backgroundColor, fg: cs.color, tick: /[✓✔☑]/.test(el.textContent) || (bf.content !== 'none' && bf.content !== 'normal' && bf.content !== '""') || (af.display !== 'none' && af.content !== 'none' && af.content !== 'normal'),
          off: Math.abs((t.top + t.bottom) / 2 - (r.top + r.bottom) / 2), outline: cs.outlineStyle + ' ' + cs.outlineWidth, h: r.height };
        el.click();
      }
      return out;
    });
    const want = { 'chip-eggs': 'rgb(143, 93, 0)', 'chip-live': 'rgb(10, 114, 121)', 'chip-repro-unk': 'rgb(74, 85, 104)', 'chip-poison': 'rgb(107, 64, 194)', 'chip-nonpoison': 'rgb(7, 108, 159)' };
    for (const [id, L] of Object.entries(look)) {
      ok(contrast(L.fg, L.bg) >= 4.5 && contrast(L.un.fg, L.un.bg) >= 4.5 && !L.tick && L.off <= 1.5 && (!want[id] || L.bg === want[id]),
        'light ' + id + ': picked ' + L.bg + ' ' + contrast(L.fg, L.bg).toFixed(2) + ':1, unpicked ' + contrast(L.un.fg, L.un.bg).toFixed(2) + ':1, no tick, label off-centre ' + L.off.toFixed(1) + 'px');
    }
    await reset(p);
    // ?f= links (species pages): the checklist opens with that filter on
    await p.goto(BASE + PAGE + '?f=chip-live', { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.__introDone && window.SL_LIST_READY, null, { timeout: 120000 }); await p.waitForTimeout(2500);
    ok(await p.evaluate(() => document.getElementById('chip-live').classList.contains('active')) && await count(p) === nLive, '?f=chip-live opens the checklist with Live young on (' + nLive + ')');
    ok(!p.errs.length, 'desktop light: no page errors ' + p.errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // ---- 3. dark: colours + contrast
  {
    const { ctx, p } = await open(b, { width: 1366, height: 900 }, { dark: true });
    await openSec(p, 'venom'); await openSec(p, 'repro'); await p.waitForTimeout(400);
    const look = await p.evaluate(() => { const out = {}; for (const id of ['chip-eggs', 'chip-live', 'chip-repro-unk', 'chip-poison', 'chip-nonpoison']) { const el = document.getElementById(id); const u = getComputedStyle(el); const un = { bg: u.backgroundColor, fg: u.color }; el.click(); const cs = getComputedStyle(el); out[id] = { un, bg: cs.backgroundColor, fg: cs.color }; el.click(); } return out; });
    // unpicked buttons are translucent tints over the dark panel: measure against the panel colour the tint sits on (#17392a mixed)
    for (const [id, L] of Object.entries(look)) ok(contrast(L.fg, L.bg) >= 4.5, 'dark ' + id + ': picked ' + L.bg + ' text ' + L.fg + ' ' + contrast(L.fg, L.bg).toFixed(2) + ':1; unpicked text ' + L.un.fg + ' on ' + L.un.bg + ' ' + contrast(L.un.fg, L.un.bg).toFixed(2) + ':1');
    ok(Object.values(look).every((L) => contrast(L.un.fg, L.un.bg) >= 4.5), 'dark: unpicked labels >= 4.5:1');
    await p.evaluate(() => { document.getElementById('chip-poison').click(); document.getElementById('chip-eggs').click(); }); await p.waitForTimeout(600);
    await shot(p, 'dark-picked', await p.$('#fsecs'));
    ok(!p.errs.length, 'dark: no page errors');
    await ctx.close();
  }
  // ---- 4. phones: the Filters sheet
  for (const w of [390, 320]) {
    const { ctx, p } = await open(b, { width: w, height: 800 });
    const TOTAL = await count(p);
    await p.click('#sl-fbtn'); await p.waitForTimeout(500);
    await openSec(p, 'venom'); await openSec(p, 'repro'); await p.waitForTimeout(500);
    const m = await p.evaluate(() => {
      const ids = ['chip-venom', 'chip-nonvenom', 'chip-poison', 'chip-nonpoison', 'chip-eggs', 'chip-live', 'chip-repro-unk'];
      const els = ids.map((id) => document.getElementById(id));
      return { inSheet: els.every((e) => e.closest('#sl-fsheet')), small: els.filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.id),
        wide: [...document.querySelectorAll('#sl-fsheet .fsec[data-sec="venom"] *, #sl-fsheet .fsec[data-sec="repro"] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.id || e.className).slice(0, 4),
        over: document.documentElement.scrollWidth - innerWidth };
    });
    ok(m.inSheet && !m.small.length && !m.wide.length && m.over <= 0, w + 'px: new chips in the sheet, >= 40px tall, nothing sticks out ' + JSON.stringify(m));
    await p.evaluate(() => document.querySelector('.fsec[data-sec="venom"]').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
    await shot(p, 'phone-' + w + '-sections');
    await p.click('#chip-live'); await p.waitForTimeout(500); await p.click('#chip-venom'); await p.waitForTimeout(1200);
    const n1 = await p.evaluate(() => ({ badge: document.getElementById('sl-fbtn-n').textContent, done: document.getElementById('sl-fsheet-done').textContent }));
    const exp = await expect(p, { venom: true, repro: ['live'] });
    ok(n1.badge === '2' && n1.done.includes(exp.toLocaleString('en-US')) && await count(p) === exp, w + 'px: Venomous + Live young in the sheet = ' + exp + ' ' + JSON.stringify(n1));
    await shot(p, 'phone-' + w + '-picked');
    await p.click('#sl-fsheet-clear'); await p.waitForTimeout(1500);
    ok(await count(p) === TOTAL && await p.evaluate(() => !document.querySelector('#fsecs .chip.active')), w + 'px: Clear all resets to ' + TOTAL);
    ok(!p.errs.length, w + 'px: no page errors ' + p.errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  // ---- 5. species pages: the facts, their links and sources
  const page = (id) => { const f = fs.readdirSync(path.join(ROOT, 'species')).filter((x) => x.endsWith('-' + id + '.html') || x === id + '.html').map((x) => path.join(ROOT, 'species', x)).filter((x) => fs.statSync(x).size > 5000)[0]; return f; };
  const SPC = [['python-bivittatus', 'chip-eggs', 'Lays eggs'], ['boa-constrictor', 'chip-live', 'Gives birth to live young'], ['vipera-berus', 'chip-live', 'Gives birth to live young'],
    ['indian-cobra-naja-naja', 'chip-eggs', 'Lays eggs'], ['crotalus-atrox', 'chip-live', 'Gives birth to live young'], ['oxyuranus-microlepidotus', 'chip-eggs', 'Lays eggs']];
  for (const [id, chip, lab] of SPC) {
    const f = page(id.replace(/^indian-cobra-/, '')); const s = f ? fs.readFileSync(f, 'utf8') : '';
    const m = s.match(/<div data-k="reproduction"><dt>Reproduction<\/dt><dd>(.*?)<\/dd>/);
    if (/pro\.css/.test(s)) { // the five hand-curated pages (tools/species_pro.py) keep their own reviewed fact
      const q = s.match(/<dt>Reproduction<\/dt><dd>(.*?)<\/dd>/);
      ok(q && q[1].startsWith(lab) && /sp-ref/.test(q[1]), 'species page ' + id + ' (curated page): Reproduction says ' + lab + ', with a source');
      continue;
    }
    ok(m && m[1].includes('href="../?f=' + chip + '">' + lab + '</a>') && /sp-ref/.test(m[1]), 'species page ' + id + ': Reproduction = ' + lab + ', linked to ' + chip + ', with a source');
  }
  {
    const s = fs.readFileSync(page('rhabdophis-tigrinus'), 'utf8');
    ok(/<dt>Poison<\/dt><dd><a href="\.\.\/\?f=chip-poison">Poisonous<\/a><sup class="sp-ref">/.test(s) && /Hutchinson/.test(s) && /It is also venomous/.test(s), 'species page Rhabdophis tigrinus: Poisonous (cited, Hutchinson et al. 2007) and also venomous');
    const c = fs.readFileSync(page('pantherophis-guttatus'), 'utf8');
    ok(/<dt>Poison<\/dt><dd><a href="\.\.\/\?f=chip-nonpoison">Non-poisonous<\/a>/.test(c) && /Non-venomous|Not venomous/.test(c), 'species page corn snake: non-venomous and non-poisonous');
    const g = fs.readFileSync(page('boa-constrictor'), 'utf8');
    ok(/ovoviviparous/.test(g) === !!R('boa-constrictor').ovo, 'boa: the ovoviviparous note follows the source (' + !!R('boa-constrictor').ovo + ')');
    // an Unknown species: no invented value, no Poison fact
    const unk = Object.keys(SP).find((k) => SP[k].repro.value === 'unknown' && SP[k].poison.value === 'unknown' && page(k));
    const u = fs.readFileSync(page(unk), 'utf8');
    ok(!/<dt>Reproduction<\/dt><dd><a href="\.\.\/\?f=chip-(eggs|live)"/.test(u) && !/<dt>Poison<\/dt>/.test(u) && /Poisonous or not: unknown/.test(u), 'species page ' + unk + ' (unknown): no invented reproduction or poison value');
    const gen = Object.keys(SP).find((k) => SP[k].repro.level === 'genus' && page(k));
    if (gen) { const t = fs.readFileSync(page(gen), 'utf8'); ok(/estimated from its close relatives/.test(t) && /Zimin/.test(t), 'species page ' + gen + ': a genus-level value is marked as an estimate (Zimin et al. 2022)'); }
  }
  // the species page in a browser: the link goes to the filtered checklist
  {
    const { ctx, p } = await open(b, { width: 1366, height: 900 }, { url: 'species/' + path.basename(page('python-bivittatus')), species: true });
    const href = await p.evaluate(() => { const a = [].find.call(document.querySelectorAll('dd a'), (x) => x.textContent === 'Lays eggs'); return a && a.getAttribute('href'); });
    ok(href === '../?f=chip-eggs', 'Burmese python page: "Lays eggs" links to ../?f=chip-eggs');
    if (SHOTS) { await p.evaluate(() => { const k = document.querySelector('[data-k="reproduction"]'); if (k) k.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300); await shot(p, 'species-python-bivittatus'); }
    await ctx.close();
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
