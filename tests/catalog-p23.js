// D23 catalogue (23 Dec 2026, Eduardo: "SNAKELIST STILL HAS MISSING SPECIES, EVEN FROM ITS OWN ALL SPECIES PAGE"; and "each family
// should have a see more instead of showing hundreds of species or thousands") - docs/quality/catalog-p23.md
//  A. catalogue: tools/catalog_consistency.py passes (every list/total agrees with the cards); the app has every card once;
//     the count line says how many are shown of how many
//  B. search (the real app search, all cards - not only the ones drawn): named species by scientific name, common name,
//     older name, merged former card, genus, family; fossil + historically extinct + flagged + no-common-name species
//  C. the "No common name" cause: a snake with no common name keeps its scientific name for the features that read it
//     (SL_LIGHT.nameText k=1, "Similar snakes" by genus), and older names reach renamed species (SL_SYN_ID)
//  D. All species page: each big family shows 15 names + "See more (N)" -> all, "See less"; the page search still finds a
//     hidden name; without JavaScript every species link is there and visible
//  E. saved lists: Seen / Want to see / Following / a sighting note on no-common-name and renamed species, and on merged old
//     ids, survive a reload (moved to the species they are part of, nothing doubled)
// Run: python3 build-site.py, serve the repo (python3 <u8serve.py> PORT <repo>), then  PORT=<port> node tests/catalog-p23.js
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9601) + '/';
const PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/catalog/catalog.json'), 'utf8'));

// [query, id it must find, what kind of name it is]
const SEARCHES = [
  ['Atractus dapsilis', 'atractus-dapsilis', 'scientific name (no common name)'],
  ['Achalinus jianghuaensis', 'achalinus-jianghuaensis', 'scientific name (added 19 Dec)'],
  ['Thamnophis copei', 'adelophis-copei', 'accepted name of a renamed card'],
  ['Adelophis copei', 'adelophis-copei', 'older name (synonym)'],
  ['Xenochrophis piscator', 'fowlea-piscator', 'older name (synonym)'],
  ['Chequered Keelback', 'fowlea-piscator', 'common name'],
  ['Lycodon unicolor', 'lycodon-aulicus', 'name of a former card merged into it'],
  ['Coluber tisiphone', 'agkistrodon-piscivorus', 'name of a former card merged into it'],
  ['Vipera walser', 'vipera-berus', 'name of a former card merged into it'],
  ['Palaeophis typhaeus', 'palaeophis-typhaeus', 'fossil species'],
  ['Bolyeria multocarinata', 'bolyeria-multocarinata', 'historically extinct species'],
  ['Erythrolamprus cursor', 'erythrolamprus-cursor', 'extinct, no country'],
  ['Crotalus caliginis', 'crotalus-caliginis', 'living, flagged (not on the RDB list)'],
  ['Tantilla trilineata', 'tantilla-trilineata', 'living, locality unknown (no country)'],
  ['Achalinus', 'achalinus-jianghuaensis', 'genus'],
  ['Cyclocoridae', 'levitonius-mirus', 'family'],
];

async function open(b, pre, opts) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1366, height: 900 } }, opts || {}));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await p.addInitScript(([skip, pre]) => {
    if (sessionStorage.getItem('t-init')) return; sessionStorage.setItem('t-init', '1');
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (pre) localStorage.setItem('sl-web-state', JSON.stringify(pre));
  }, [SKIP, pre || null]);
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(800);
  return { ctx, p, errs };
}
async function search(p, q) {
  await p.evaluate((q) => { const s = document.getElementById('search'); s.value = q; s.dispatchEvent(new Event('input')); }, q);
  await p.waitForTimeout(400);
  return p.evaluate(() => ({ ids: window.SL_SHOWN_IDS || [], line: (document.getElementById('result-count') || {}).textContent || '' }));
}

(async () => {
  // ---- A: the catalogue check (python) ----
  let cc = '';
  try { cc = execFileSync('python3', ['tools/catalog_consistency.py', '--no-write'], { cwd: ROOT, encoding: 'utf8' }); ok(true, 'tools/catalog_consistency.py passes: ' + cc.trim().split('\n').pop()); }
  catch (e) { ok(false, 'tools/catalog_consistency.py fails:\n' + String(e.stdout || e).slice(0, 1500)); }
  ok(CAT.species.length === CAT.counts.species && CAT.counts.species === CAT.counts.living + CAT.counts.extinct + CAT.counts.fossil, 'data/catalog/catalog.json: ' + JSON.stringify(CAT.counts));
  const b = await chromium.launch();
  try {
    const { ctx, p, errs } = await open(b);
    const C = await p.evaluate(() => { const ids = [...document.querySelectorAll('#grid .card')].map((c) => c.dataset.id); return { n: ids.length, uniq: new Set(ids).size, counts: window.SL_COUNTS, line: document.getElementById('result-count').textContent.trim(), first: (window.SL_SHOWN_IDS || []).length }; });
    ok(C.n === CAT.counts.species && C.uniq === C.n, 'the app holds every catalogue species once: ' + C.n);
    ok(C.counts && C.counts.all === C.n && C.counts.living === CAT.counts.living, 'SL_COUNTS from the cards: ' + JSON.stringify(C.counts));
    ok(/\d/.test(C.line), 'count line: "' + C.line + '"');
    // ---- B: search ----
    const first60 = await p.evaluate(() => [...document.querySelectorAll('#grid .card:not([hidden])')].slice(0, 60).map((c) => c.dataset.id));
    for (const [q, id, kind] of SEARCHES) {
      const r = await search(p, q);
      ok(r.ids.includes(id), 'search "' + q + '" finds ' + id + ' (' + kind + ')' + (first60.includes(id) ? '' : ' - not among the first 60 cards shown') + ' | ' + r.line.trim());
    }
    await search(p, '');
    // ---- C: no-common-name species keep their scientific name ----
    const L = await p.evaluate(() => {
      const c = document.querySelector('#grid .card[data-id="atractus-dapsilis"]');
      return { sci: window.SL_LIGHT ? window.SL_LIGHT.nameText(c, 1) : null, sim: window.SL_similar ? window.SL_similar('atractus-dapsilis').slice(0, 5) : null,
        syn1: window.SL_SYN_ID && window.SL_SYN_ID('adelophis copei'), syn3: window.SL_SYN_ID && window.SL_SYN_ID('xenochrophis piscator'), syn2: window.SL_SYN_ID && window.SL_SYN_ID('ahaetulla nasuta'),
        relSim: window.SL_similar ? window.SL_similar('atractus-crassicaudatus') : [] };
    });
    ok(L.sci === 'Atractus dapsilis', 'SL_LIGHT.nameText(card, 1) of a no-common-name species is its scientific name ("' + L.sci + '", was "No common name")');
    ok(L.sim && L.sim.length && L.sim.every((i) => i.indexOf('atractus-') === 0), '"Similar snakes" of Atractus dapsilis are Atractus species: ' + (L.sim || []).join(', '));
    ok(L.syn1 === 'adelophis-copei', 'an outside name that is an older name (an iNaturalist taxon "Adelophis copei") reaches the renamed species (Thamnophis copei)');
    ok(L.syn3 === '', 'an older name several species share ("Xenochrophis piscator", 5 cards list it) is not guessed');
    ok(L.syn2 === '', 'an older name used for a different species epithet (split/lump, "Ahaetulla nasuta") is not forced onto another card');
    ok(errs.length === 0, 'no page errors (app)' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await ctx.close();

    // ---- D: All species page ----
    for (const [label, vp, mob] of [['desktop', { width: 1366, height: 900 }, false], ['phone 360', { width: 360, height: 780 }, true]]) {
      const c2 = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob });
      const q = await c2.newPage(); const e2 = []; q.on('pageerror', (e) => e2.push(String(e)));
      await q.goto(BASE + 'species/index.html', { waitUntil: 'load' });
      const vis = () => q.evaluate(() => { const s = document.getElementById('f-colubridae'); return [...s.querySelectorAll('li')].filter((li) => li.offsetParent !== null).length; });
      const all = await q.evaluate(() => document.querySelectorAll('#az li').length);
      ok(all === CAT.counts.species, label + ': the All species page links every species: ' + all);
      ok((await vis()) === 15, label + ': Colubridae shows 15 names before See more');
      const btn = q.locator('#f-colubridae .sx-more');
      const t0 = (await btn.textContent()).trim();
      ok(/^See more \(2,293\)$/.test(t0), label + ': button reads "' + t0 + '"');
      await btn.click(); await q.waitForTimeout(200);
      ok((await vis()) === 2308 && (await btn.textContent()).trim() === 'See less' && (await btn.getAttribute('aria-expanded')) === 'true', label + ': See more shows all 2,308 Colubridae (2,304 + 4 added 25 Dec, D24-NEWSPECIES), the button says See less');
      await btn.click(); await q.waitForTimeout(200);
      ok((await vis()) === 15 && (await btn.textContent()).trim() === t0, label + ': See less folds it back');
      const small = await q.evaluate(() => { const s = document.getElementById('f-cyclocoridae'); return { li: s.querySelectorAll('li').length, btn: !!s.querySelector('.sx-more') }; });
      ok(small.li === 8 && !small.btn, label + ': a small family (Cyclocoridae, 8) has no See more');
      // the search looks through hidden names
      await q.fill('#sx-q', 'Atractus dapsilis'); await q.waitForTimeout(400);
      const hit = await q.evaluate(() => { const a = document.querySelector('#az a[href="atractus-dapsilis"]'); return a && a.offsetParent !== null; });
      ok(hit, label + ': the page search finds Atractus dapsilis (beyond the first 15 Colubridae) and shows it');
      const btnHidden = await q.evaluate(() => [...document.querySelectorAll('.sx-more')].every((b) => b.offsetParent === null));
      ok(btnHidden, label + ': See more buttons are out of the way while searching');
      await q.fill('#sx-q', ''); await q.waitForTimeout(400);
      ok((await vis()) === 15, label + ': clearing the search folds the families again');
      const h = await q.evaluate(() => document.documentElement.scrollHeight);
      ok(h < 40000, label + ': page height now ' + h + 'px');
      ok(e2.length === 0, label + ': no page errors' + (e2.length ? ': ' + e2.join(' | ') : ''));
      await c2.close();
    }
    const c3 = await b.newContext({ javaScriptEnabled: false, viewport: { width: 1366, height: 900 } });
    const q3 = await c3.newPage(); await q3.goto(BASE + 'species/index.html', { waitUntil: 'load' });
    const nojs = await q3.evaluate(() => ({ vis: [...document.querySelectorAll('#az li')].filter((li) => li.offsetParent !== null).length, btn: [...document.querySelectorAll('.sx-more')].filter((b) => b.offsetParent !== null).length }));
    ok(nojs.vis === CAT.counts.species && nojs.btn === 0, 'without JavaScript all ' + nojs.vis + ' species links are visible and no dead buttons are shown');
    await c3.close();

    // ---- E: saved lists ----
    const pre = { done: ['atractus-dapsilis', 'vipera-walser'], wish: ['adelophis-copei', 'lycodon-meridionalis'], follow: ['achalinus-jianghuaensis'], notes: {} };
    pre.notes['atractus-dapsilis'] = { iso: '2026-12-01', when: '1 December 2026', where: 'Test place D23' };
    const o2 = await open(b, pre);
    await o2.p.waitForTimeout(1500);
    const S = await o2.p.evaluate(() => { const g = (s) => [...document.querySelectorAll('#grid .card' + s)].map((c) => c.dataset.id); return { done: g('.done'), wish: g('.wish'), follow: g('.follow'), saved: JSON.parse(localStorage.getItem('sl-web-state') || '{}') }; });
    ok(S.done.includes('atractus-dapsilis') && S.wish.includes('adelophis-copei') && S.follow.includes('achalinus-jianghuaensis'), 'Seen / Want to see / Following kept on no-common-name, renamed and added species');
    ok(S.done.includes('vipera-berus') && !S.done.includes('vipera-walser'), 'Seen on the merged old id vipera-walser now shows on Vipera berus');
    ok(S.wish.includes('lycodon-flavozonatus'), 'Want to see on the merged old id lycodon-meridionalis now shows on lycodon-flavozonatus');
    ok((S.saved.done || []).length === new Set(S.saved.done || []).size, 'no doubled ids in the saved list');
    const r2 = await o2.p.evaluate(() => { location.reload(); });
    await o2.p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 }); await o2.p.waitForTimeout(1200);
    const S2 = await o2.p.evaluate(() => [...document.querySelectorAll('#grid .card.done')].map((c) => c.dataset.id));
    ok(S2.includes('atractus-dapsilis') && S2.includes('vipera-berus'), 'after a reload the saved lists are still there');
    ok(o2.errs.length === 0, 'no page errors (saved lists)' + (o2.errs.length ? ': ' + o2.errs.join(' | ') : ''));
    await o2.ctx.close();
  } finally { await b.close(); }
  console.log(passes + ' passed, ' + fails + ' failed');
})();
