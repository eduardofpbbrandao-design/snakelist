// D19-CAT-EXTINCT (19 Dec 2026, docs/quality/extinct-p19.md): the extinct-snake catalogue from the Paleobiology Database
//  A. APP    counts come from the cards (living + extinct = all, matches about/stats.json); every catalogued fossil has a card;
//            demoted cards are gone; added species are found by the search; synonyms / other names find their card;
//            the Extinct filter shows only extinct/fossil cards; a fossil card shows the "No verified image available" placeholder
//  B. PAGES  an added species' page shows its classification, geological age, localities, references (PBDB + the name's reference),
//            the placeholder, and nothing about living snakes (no conservation status, venom, reproduction, range map of a living range);
//            a demoted card's page redirects to the species it is a name of
//  C. PHONE  an added species' page fits a 390 px phone with no sideways scroll
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/extinct-p19.js  (PART=A,B,C)
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9491) + '/';
const PART = (process.env.PART || 'A,B,C').split(',');
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const STATS = JSON.parse(fs.readFileSync(path.join(ROOT, 'about/stats.json'), 'utf8'));
const CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/fossil-catalog.json'), 'utf8'));
const ADDED = Object.keys(CAT.added);
const DEMOTED = Object.entries(CAT.existing).filter(([, e]) => e.status === 'demoted');
const KEPT = Object.entries(CAT.existing).filter(([, e]) => e.status !== 'demoted').map(([k]) => k);

async function open(b, url, { w = 1366, h = 900 } = {}) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  await p.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  return { ctx, p };
}
async function search(p, q) {
  await p.fill('#search', q); await p.press('#search', 'Enter'); await p.waitForTimeout(900);
  return p.evaluate(() => [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent !== null).map((c) => c.dataset.id));
}

(async () => {
  const b = await chromium.launch();
  try {
    if (PART.includes('A')) {
      const { ctx, p } = await open(b, 'index.html');
      await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
      await p.waitForTimeout(2000);
      const d = await p.evaluate(() => ({ C: window.SL_COUNTS, ids: [...document.querySelectorAll('#grid .card')].map((c) => c.dataset.id),
        ext: Object.keys(window.SL_FACTS.EXTINCT) }));
      const ids = new Set(d.ids);
      ok(d.C.all === d.ids.length && ids.size === d.ids.length, `SL_COUNTS.all = every card (${d.ids.length}), ids unique`);
      ok(d.C.all === STATS.species && d.C.living === STATS.living && d.C.gone === STATS.fossilExtinct, `counts match about/stats.json: ${d.C.living} living + ${d.C.gone} extinct = ${d.C.all}`);
      const fossilsNow = KEPT.length + ADDED.length;
      ok(d.C.gone === fossilsNow + Object.keys(CAT.recently_extinct).length, `extinct = ${fossilsNow} fossil species + ${Object.keys(CAT.recently_extinct).length} recently extinct = ${d.C.gone}`);
      ok(ADDED.every((k) => ids.has(k)) && KEPT.every((k) => ids.has(k)), `all ${ADDED.length} added and ${KEPT.length} kept fossil species have a card`);
      ok(DEMOTED.every(([k, e]) => !ids.has(k) && ids.has(e.target)), 'demoted cards are gone, their targets stay: ' + DEMOTED.map(([k, e]) => k + '->' + e.target).join(', '));
      const extSet = new Set(d.ext);
      ok(ADDED.every((k) => extSet.has(k)), 'every added species is marked extinct (fossil)');
      for (const [q, want] of [['Palaeophis grandis', 'palaeophis-grandis'], ['Hibernophis', 'hibernophis-breithaupti'], ['Norisophis begaa', 'norisophis-begaa'],
                               ['Tametara', 'tametara-mirim'], ['Rieppelophis ermannorum', 'messelophis-ermannorum'], ['Morelia antiqua', 'morelia-riversleighensis'],
                               ['Boavus agilis', 'boavus-occidentalis'], ['Anilioides minuatus', 'anilioides-minuatos']]) {
        const r = await search(p, q);
        ok(r.includes(want), `search "${q}" finds ${want} (${r.length} result${r.length === 1 ? '' : 's'})`);
      }
      // a fossil card: placeholder image + "Fossil · ..." tag, no living-snake tags
      await search(p, 'Palaeophis grandis');
      await p.waitForTimeout(1500);
      await p.evaluate(() => document.querySelector('#grid .card[data-id="palaeophis-grandis"]').scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(1500);
      const card = await p.evaluate(() => {
        // (the status tags are drawn in a row over the card - .sl-tagrow - not inside it)
        const c = document.querySelector('#grid .card[data-id="palaeophis-grandis"]'), r = c.getBoundingClientRect();
        const tags = [...document.querySelectorAll('.sl-tag')].filter((t) => { const q = t.getBoundingClientRect(); return q.width && q.left >= r.left - 1 && q.right <= r.right + 1 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1; });
        return { img: (c.getAttribute('style') || '') + ' ' + getComputedStyle(c).getPropertyValue('--slp'), text: c.innerText + ' ' + tags.map((t) => t.textContent).join(' ') };
      });
      ok(/121-5\.webp/.test(card.img), 'card shows the placeholder image (species-photos/t/121-5.webp): ' + card.img.slice(-40));
      console.log("    card text: " + JSON.stringify(card.text.slice(0, 200)));
      ok(/Fossil · /.test(card.text) && !/Venomous|Least Concern|Endangered/i.test(card.text), 'card says "Fossil · ..." and no venom / conservation status');
      await p.locator('#grid .card[data-id="palaeophis-grandis"]').screenshot({ path: path.join(ROOT, 'docs/evidence/extinct-p19/after-card-palaeophis-grandis.jpg'), type: 'jpeg', quality: 80 }).catch(() => {});
      // Extinct filter: clear the search, switch Extinct on (its section opened by a click), every visible card is extinct
      await p.click('#clear'); await p.waitForTimeout(800);
      const chip = p.locator('#chip-extinct');
      if (!(await chip.isVisible())) {
        const head = p.locator('button, summary, [role=button]').filter({ hasText: /^\s*Other filters/ }).first();
        await head.click(); await p.waitForTimeout(600);
      }
      await chip.click(); await p.waitForTimeout(1500);
      const f = await p.evaluate(() => {
        const E = window.SL_FACTS.EXTINCT;
        const vis = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent !== null).map((c) => c.dataset.id);
        return { vis: vis.length, bad: vis.filter((id) => !E[id]), rc: document.getElementById('result-count').textContent, on: document.getElementById('chip-extinct').classList.contains('active') };
      });
      ok(f.on && f.vis > 0 && f.bad.length === 0, `Extinct filter on: ${f.vis} cards drawn, all extinct (${f.rc.trim()})`);
      ok(new RegExp('^' + d.C.gone.toLocaleString('en-US') + ' ').test(f.rc.trim()), `filtered count = ${d.C.gone}: "${f.rc.trim()}"`);
      ok(p.errs.length === 0, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
    if (PART.includes('B')) {
      for (const id of ['palaeophis-grandis', 'norisophis-begaa', 'tametara-mirim', 'coniophis-precedens', 'messelophis-ermannorum']) {
        const { ctx, p } = await open(b, 'species/' + id + '.html');
        await p.waitForLoadState('load'); await p.waitForTimeout(800);
        const t = await p.evaluate(() => document.body.innerText);
        const e = CAT.added[id] || CAT.existing[id];
        ok(/No verified image available/.test(t), `${id}: placeholder "No verified image available"`);
        ok(/Geological age/i.test(t) && /million years ago/.test(t), `${id}: geological age shown`);
        ok((e.countries || []).every((c) => t.includes(c)), `${id}: fossil countries shown (${(e.countries || []).join(', ')})`);
        ok(/Name and classification/.test(t), `${id}: name and classification section`);
        const refs = await p.evaluate(() => [...document.querySelectorAll('.sp-refs a')].map((a) => a.href));
        const wantRef = e.ref && e.ref.doi ? 'doi.org/' + e.ref.doi : (e.pbdb_url ? 'paleobiodb.org' : '');
        ok(refs.some((h) => h.includes('paleobiodb.org') || h.includes('doi.org')) && (!wantRef || refs.some((h) => h.includes(wantRef.replace(/^https?:\/\//, '')))),
           `${id}: references list the PBDB record / the name's reference (${refs.length} refs)`);
        ok(!/IUCN|Red List|Conservation status|Least Concern|Reproduction|Gives birth|Lays eggs|Venom and safety/i.test(t), `${id}: no modern status, reproduction or venom facts`);
        if (id === 'coniophis-precedens') ok(/Disputed/.test(t) && /nomen dubium/.test(t), 'coniophis-precedens: disputed validity explained');
        if (id === 'messelophis-ermannorum') ok(/Rieppelophis ermannorum/.test(t), 'messelophis-ermannorum: current PBDB combination named');
        ok(p.errs.length === 0, `${id}: no page errors`);
        if (id === 'palaeophis-grandis') await p.screenshot({ path: path.join(ROOT, 'docs/evidence/extinct-p19/after-page-palaeophis-grandis-1366.jpg'), type: 'jpeg', quality: 78 });
        await ctx.close();
      }
      for (const [k, e] of DEMOTED) {
        const html = fs.readFileSync(path.join(ROOT, 'species', k + '.html'), 'utf8');
        ok(/http-equiv="refresh"/.test(html) && html.includes(e.target), `demoted ${k}: its page redirects to ${e.target}`);
      }
    }
    if (PART.includes('C')) {
      const { ctx, p } = await open(b, 'species/hibernophis-breithaupti.html', { w: 390, h: 844 });
      await p.waitForLoadState('load'); await p.waitForTimeout(800);
      const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      ok(o.sw <= o.cw + 1, `390 px phone: no sideways scroll (${o.sw} <= ${o.cw})`);
      await p.screenshot({ path: path.join(ROOT, 'docs/evidence/extinct-p19/after-page-hibernophis-390.jpg'), type: 'jpeg', quality: 78 });
      ok(p.errs.length === 0, 'phone page: no page errors');
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(`\n${passes} passed, ${fails} failed`);
})();
