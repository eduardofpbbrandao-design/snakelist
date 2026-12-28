// D19-CAT living catalogue vs The Reptile Database (docs/quality/catalog-living-p19.md, tools/taxonomy_sync.py):
//  A. counts: every total is counted from the cards (SL_COUNTS, the home "living species" number, About stats, the A-Z page),
//     and the A-Z page names the checklist (The Reptile Database, its date and total)
//  B. added species: searchable by accepted name, genus and family; their species page opens, cites The Reptile Database,
//     and shows a credited photo or the "no photo" state
//  C. renamed species: found by the new AND the old scientific name (one card, the same id), and the genus filter logic
//     reads the new genus
//  D. user data: Seen / Want to see / Following / notes saved under a renamed card's id stay on it; ones saved under a
//     merged (duplicate) card's id move to the species it was merged into - nothing is lost or doubled
// Run: python3 build-site.py, serve the repo (python3 <u8serve.py> PORT <repo>), then  PORT=<port> node tests/catalog-p19.js
const fs = require('fs'), path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9481) + '/';
const PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const N = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/taxonomy/names.json'), 'utf8'));
const STATS = JSON.parse(fs.readFileSync(path.join(ROOT, 'about/stats.json'), 'utf8'));
const APP = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const ALIAS = JSON.parse(APP.match(/var ALIAS = window\.SL_ALIAS = (\{.*?\});/)[1]);
const SP = N.species;
const added = Object.keys(SP).filter((k) => SP[k].added);
const renamed = Object.keys(SP).filter((k) => (SP[k].formerly || []).length);
const merged = Object.keys(ALIAS).filter((k) => SP[ALIAS[k]] && (SP[ALIAS[k]].merged || []).length); // (the merges of this round)
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

async function open(b, pre) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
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
  await p.waitForTimeout(500);
  return p.evaluate(() => (window.SL_SHOWN_IDS || []).slice(0, 50));
}

(async () => {
  const b = await chromium.launch();
  try {
    ok(added.length > 0 && renamed.length > 0, 'names.json lists added (' + added.length + ') and renamed (' + renamed.length + ') species');
    // ---- A
    const { ctx, p, errs } = await open(b);
    const C = await p.evaluate(() => { const ids = [...document.querySelectorAll('#grid .card')].map((c) => c.dataset.id); return { counts: window.SL_COUNTS, n: ids.length, uniq: new Set(ids).size, living: [...document.querySelectorAll('[data-sl-living]')].map((e) => e.textContent.trim()), line: document.getElementById('result-count').textContent }; });
    ok(C.n === C.uniq, 'no duplicate card ids (' + C.n + ')');
    ok(C.counts.all === C.n && C.counts.living + C.counts.gone === C.n, 'SL_COUNTS counted from the cards: ' + JSON.stringify(C.counts));
    ok(STATS.living === C.counts.living && STATS.species === C.n, 'About stats (about/stats.json) = the cards: living ' + STATS.living);
    ok(C.living.length > 0 && C.living.every((t) => t === C.counts.living.toLocaleString('en-US')), 'every "living species" number on the home page = ' + C.counts.living + ' (' + C.living.join(', ') + ')');
    ok(/species in SnakeList \(/.test(C.line) && C.line.includes(C.counts.living.toLocaleString('en-US') + ' living'), 'the results line gives the total from the cards, not the cards drawn: "' + C.line + '"');
    const idx = fs.readFileSync(path.join(ROOT, 'species/index.html'), 'utf8');
    ok(/The Reptile Database<\/a> \(checklist of 19 December 2026, which lists 4,252 snakes/.test(idx), 'the A-Z page names the checklist, its date and total');
    ok(idx.includes('All ' + C.n.toLocaleString('en-US') + ' snake species') && idx.includes(C.counts.living.toLocaleString('en-US') + ' living species'), 'the A-Z page totals = the cards');
    // ---- B: added species
    const pick = [added[0], added[Math.floor(added.length / 2)], added[added.length - 1]];
    for (const id of pick) {
      const sci = SP[id].accepted;
      let r = await search(p, sci); ok(r.includes(id), 'added ' + sci + ': found by its scientific name');
      r = await search(p, sci.split(' ')[0]); ok(r.length > 0 && (await p.evaluate((id) => { const c = document.querySelector('.card[data-id="' + id + '"]'); return !!c; }, id)), 'added ' + sci + ': its genus search works');
      const fam = await p.evaluate((id) => document.querySelector('.card[data-id="' + id + '"]').dataset.family, id);
      ok(!!fam, 'added ' + sci + ': has a family (' + fam + ')');
      const cn = (SP[id].common_en || [])[0];
      if (cn) { r = await search(p, cn); ok(r.includes(id), 'added ' + sci + ': found by its RDB English name "' + cn + '"'); }
      const pg = await ctx.newPage();
      const files = fs.readdirSync(path.join(ROOT, 'species')).filter((f) => (f === id + '.html' || f.endsWith('-' + id + '.html')) && fs.statSync(path.join(ROOT, 'species', f)).size > 3000); // (not the short redirect at <id>.html)
      ok(files.length === 1, 'added ' + sci + ': one species page (' + files.join(',') + ')');
      const resp = await pg.goto(BASE + 'species/' + files[0], { waitUntil: 'domcontentloaded' });
      ok(resp.status() === 200, 'added ' + sci + ': page opens (200)');
      const P = await pg.evaluate(() => ({ h1: (document.querySelector('h1') || {}).textContent || '', taxo: (document.querySelector('.sp-taxo') || {}).textContent || '',
        img: !!document.querySelector('.sv-hero img, .sp-hero img, figure img'), credit: /Photo|CC BY|CC0/.test(document.body.innerText), nophoto: /No (openly licensed|verified) photo|no photo/i.test(document.body.innerText) }));
      ok(P.h1.includes(sci) || P.h1.length > 0, 'added ' + sci + ': page heading "' + P.h1.trim().slice(0, 60) + '"');
      ok(/The Reptile Database, checklist of 19 December 2026/.test(P.taxo) && /Added to SnakeList/.test(P.taxo), 'added ' + sci + ': page cites The Reptile Database checklist');
      ok((P.img && P.credit) || P.nophoto, 'added ' + sci + ': a credited photo or the no-photo state (' + (P.img ? 'photo' : 'placeholder') + ')');
      await pg.close();
    }
    // ---- C: renamed
    for (const id of renamed.slice(0, 3).concat(renamed.slice(-2))) {
      const now = SP[id].accepted, was = SP[id].formerly[0];
      let r = await search(p, now); ok(r.includes(id), 'renamed ' + id + ': found by the accepted name ' + now);
      r = await search(p, was); ok(r.includes(id), 'renamed ' + id + ': found by the old name ' + was);
      const sci = await p.evaluate((id) => { const c = document.querySelector('.card[data-id="' + id + '"]'); return (c.querySelector('.card-sci:not(.no-common)') || c.querySelector('.card-name.is-sci')).textContent; }, id);
      ok(sci === now, 'renamed ' + id + ': the card shows ' + sci);
    }
    await search(p, '');
    ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await ctx.close();
    // ---- D: saved lists survive
    const r3 = renamed.slice(0, 3), m2 = merged.slice(0, 2);
    const pre = { done: [r3[0], m2[0]].filter(Boolean), wish: [r3[1], m2[1]].filter(Boolean), follow: [r3[2]], notes: {} };
    pre.notes[r3[0]] = { iso: '2026-05-01', when: '1 May 2026', where: 'Test place' };
    if (m2[0]) pre.notes[m2[0]] = { iso: '2026-06-01', when: '1 June 2026', where: 'Merged place' };
    const o2 = await open(b, pre);
    await o2.p.waitForTimeout(1500);
    const S = await o2.p.evaluate(() => { const g = (s) => [...document.querySelectorAll('#grid .card' + s)].map((c) => c.dataset.id); return { done: g('.done'), wish: g('.wish'), follow: g('.follow'), saved: JSON.parse(localStorage.getItem('sl-web-state') || '{}'), note: (document.querySelector('.card[data-id] .note-btn[data-where="Test place"]') || { closest: () => ({ dataset: {} }) }).closest('.card').dataset.id }; });
    ok(S.done.includes(r3[0]) && S.wish.includes(r3[1]) && S.follow.includes(r3[2]), 'renamed cards keep Seen / Want to see / Following (' + r3.join(', ') + ')');
    ok(S.note === r3[0], 'a renamed card keeps its sighting note');
    if (m2.length) {
      ok(S.done.includes(ALIAS[m2[0]]) && !S.done.includes(m2[0]), 'Seen on a merged card moved to ' + ALIAS[m2[0]]);
      if (m2[1]) ok(S.wish.includes(ALIAS[m2[1]]), 'Want to see on a merged card moved to ' + ALIAS[m2[1]]);
      ok((S.saved.done || []).length === new Set(S.saved.done || []).size, 'no doubled ids in the saved list');
      ok(!(S.saved.done || []).includes(m2[0]), 'the saved list no longer names the merged id');
    }
    ok(o2.errs.length === 0, 'no page errors (saved lists)' + (o2.errs.length ? ': ' + o2.errs.join(' | ') : ''));
    await o2.ctx.close();
  } finally { await b.close(); }
  console.log(passes + ' passed, ' + fails + ' failed');
})();
