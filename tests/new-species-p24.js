// D24-NEWSPECIES (24 Dec 2026, Eduardo: "WHEN I SAY ADD A MISSING SNAKE SPECIES, I DO NOT MEAN ADD ITS NAME TO A LIST") -
// every species added on 25 Dec from its checked original description (data/new-species.json, addedToSnakeList 2026-12-25)
// must be a complete SnakeList species. For each one:
//   checklist card (once, right family / venom / countries), real app search by scientific name, "New species" filter,
//   A-Z page, family + genus + country pages, direct species page HTTP 200 (indexable, "not yet in The Reptile Database"
//   label with the citation), XML sitemap entry, Recently described page (as newly described), catalogue row, no duplicate
//   (same scientific name on another card, or its id merged away), quiz eligibility (where-it-lives questions only with a
//   documented country; photo quiz only with its own licensed photo; "Venomous or harmless?" only when the answer is sure),
//   photos (right species: the figure from its own description, credit + licence) or the honest no-photo note.
// Also: a Seen / Want to see mark on a new species survives a reload (stable id), and the Recently described page filters
// by kind and by description year.
// Run: python3 build-site.py, serve the repo (python3 <u8serve.py> PORT <repo>), then  PORT=<port> node tests/new-species-p24.js
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 9771;
const BASE = 'http://127.0.0.1:' + PORT + '/';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const slug = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const NS = JSON.parse(rd('data/new-species.json'));
const ADDED = NS.species.filter((x) => x.addedToSnakeList === '2026-12-25');
const CAT = JSON.parse(rd('data/catalog/catalog.json'));
const APP = rd('snakelist-synced.html');
const AZ = rd('species/index.html');
const SM = rd('sitemap-species.xml');
const RD = rd('species/recently-described.html');
const PHOTOS = JSON.parse(APP.match(/<script type="application\/json" id="photo-index">([\s\S]*?)<\/script>/)[1]);
const DANGER = JSON.parse(rd('data/danger.json')).species;
const ALIAS = JSON.parse(APP.split('var ALIAS = window.SL_ALIAS = ')[1].split('};')[0] + '}');
// what each paper documents (expected values written by hand from the descriptions, not read back from the data)
const EXPECT = {
  'lycodon-penrissenensis': { fam: 'Colubridae', venom: 0, countries: ['Malaysia'], photo: false },
  'gloydius-shambhala': { fam: 'Viperidae', venom: 1, countries: ['China'], photo: null },
  'dendrelaphis-beddomei': { fam: 'Colubridae', venom: 0, countries: ['India'], photo: 'card' },
  'gloydius-alticola': { fam: 'Viperidae', venom: 1, countries: ['China'], photo: 'card' },
  'trimeresurus-anantambanii': { fam: 'Viperidae', venom: 1, countries: ['Indonesia'], photo: 'card' },
  'achalinus-fani': { fam: 'Xenodermidae', venom: 0, countries: ['China'], photo: false },
  'dinodon-orlovi': { fam: 'Colubridae', venom: 0, countries: ['Vietnam'], photo: false },
  'calamaria-flavicollaris': { fam: 'Colubridae', venom: 0, countries: ['Thailand'], photo: false },
  'ovophis-orlovi': { fam: 'Viperidae', venom: 1, countries: ['Vietnam', 'Laos'], photo: false },
  'indotyphlops-orlovi': { fam: 'Typhlopidae', venom: 0, countries: ['Vietnam'], photo: false },
};
const get = (u) => new Promise((res) => http.get(u, (r) => { let b = ''; r.on('data', (d) => b += d); r.on('end', () => res({ code: r.statusCode, body: b })); }).on('error', () => res({ code: 0, body: '' })));
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

(async () => {
  ok(ADDED.length === Object.keys(EXPECT).length && ADDED.every((x) => EXPECT[x.id]), 'data/new-species.json: the ' + ADDED.length + ' species added on 25 Dec are the 10 checked ones');
  // ---- static checks per species ----
  for (const x of ADDED) {
    const E = EXPECT[x.id], id = x.id;
    const cards = APP.match(new RegExp('<div class="card" data-id="' + id + '"[^>]*>', 'g')) || [];
    ok(cards.length === 1, id + ': exactly one checklist card');
    const a = cards[0] || '';
    const attr = (k) => (a.match(new RegExp(' data-' + k + '="([^"]*)"')) || [])[1];
    ok(attr('family') === E.fam && attr('venomous') === String(E.venom) && JSON.stringify((attr('countries') || '').split('|')) === JSON.stringify(E.countries),
      id + ': card family ' + attr('family') + ', venomous ' + attr('venomous') + ', countries ' + attr('countries') + ' (as the description documents)');
    const sameSci = (APP.match(/<div class="card" data-id="[^"]+"[^>]*>/g) || []).filter((c) => c.includes('data-name="' + x.sci + '"'));
    const row = CAT.species.filter((r) => r.name === x.sci);
    ok(sameSci.length === 1 && row.length === 1 && !ALIAS[id], id + ': no duplicate (one card and one catalogue row named ' + x.sci + '; id not merged away)');
    ok(row[0] && /^original description/.test(row[0].verification) && row[0].indexable, id + ': catalogue row: ' + (row[0] && row[0].verification) + ', indexable ' + (row[0] && row[0].indexable));
    const page = (row[0] || {}).page ? row[0].page.replace('species/', '') : id;
    ok(AZ.includes('href="' + page + '"'), id + ': on the All species A-Z page');
    const fam = rd('species/family/' + slug(E.fam) + '.html'), gen = rd('species/genus/' + slug(x.sci.split(' ')[0]) + '.html');
    ok(fam.includes('href="../' + page + '"') && gen.includes('href="../' + page + '"'), id + ': on its family (' + E.fam + ') and genus pages');
    ok(E.countries.every((c) => rd('species/country/' + slug(c) + '.html').includes('href="../' + page + '"')), id + ': on its country page(s) ' + E.countries.join(', '));
    ok(SM.includes('<loc>https://snakelist.com/species/' + page + '</loc>'), id + ': in sitemap-species.xml');
    ok(RD.includes('data-kind="new" data-added="1" data-y="2026"><a href="' + page + '"'), id + ': on Recently described as newly described in 2026 and added to SnakeList');
    const r = await get(BASE + 'species/' + page + '.html');
    ok(r.code === 200, id + ': species page HTTP ' + r.code);
    const B = r.body;
    ok(/<meta name="robots" content="index,follow/.test(B) && B.includes('<link rel="canonical" href="https://snakelist.com/species/' + page + '"'), id + ': page indexable with its canonical URL');
    ok(B.includes('Described 2026 &mdash; not yet in The Reptile Database.') && B.includes((x.publication.journal || '').replace(/&/g, '&amp;')), id + ': labelled "Described 2026 - not yet in The Reptile Database" with the citation (' + x.publication.journal + ')');
    if (x.factsFrom === 'abstract') ok(B.includes('come only from the publisher&rsquo;s abstract'), id + ': says its facts come only from the abstract');
    // quiz eligibility: where it lives = documented countries; photo quiz needs its own photo; venom question only when sure
    const ph = PHOTOS.items[id];
    if (E.photo === 'card') {
      ok(ph && /CC BY 4\.0/.test(ph[2]) && /2026/.test(ph[2]) && fs.existsSync(path.join(ROOT, 'species-photos/t/' + ph[0] + '-' + ph[1] + '.webp')), id + ': card photo from its own description (' + (ph && ph[2]) + ') - photo quiz eligible');
    } else ok(!ph, id + ': no card photo, so never in the photo quiz (' + (E.photo === 'page' ? 'its only photo shows the road-killed holotype, on the species page' : 'no licensed photo') + ')');
    if (E.photo) ok(B.includes('species-photos/new-species/' + id + '.webp') && /Credit: [^<]*2026/.test(B) && B.includes('rel="noopener license">CC BY 4.0'), id + ': species page shows the description figure with credit and licence');
    else ok(B.includes('No openly licensed photo yet:'), id + ': honest no-photo note on the species page');
    const dg = (DANGER[id] || {}).cat;
    ok(E.venom ? dg === 'unknown' : dg === 'low', id + ': danger class ' + dg + (E.venom ? ' (venomous, no clinical data: left out of "Venomous or harmless?")' : ' (non-venomous: "harmless" answer is sure)'));
  }
  // ---- the real app ----
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
    await p.addInitScript(([skip]) => { if (sessionStorage.getItem('t-init')) return; sessionStorage.setItem('t-init', '1'); skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
      localStorage.setItem('sl-web-state', JSON.stringify({ done: ['dendrelaphis-beddomei'], wish: ['lycodon-penrissenensis'], follow: [], notes: {} })); }, [SKIP]);
    await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 }); await p.waitForTimeout(1000);
    for (const x of ADDED) {
      await p.evaluate((q) => { const s = document.getElementById('search'); s.value = q; s.dispatchEvent(new Event('input')); }, x.sci); await p.waitForTimeout(350);
      const ids = await p.evaluate(() => window.SL_SHOWN_IDS || []);
      ok(ids[0] === x.id, 'app search "' + x.sci + '" finds ' + x.id + ' first (' + ids.slice(0, 3).join(', ') + ')');
    }
    await p.evaluate(() => { const s = document.getElementById('search'); s.value = ''; s.dispatchEvent(new Event('input')); }); await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('chip-newsp').click()); await p.waitForTimeout(600);
    const nsIds = await p.evaluate(() => window.SL_SHOWN_IDS || []);
    ok(ADDED.every((x) => nsIds.includes(x.id)), 'New species filter shows all 10 (' + nsIds.length + ' species shown)');
    await p.evaluate(() => document.getElementById('chip-newsp').click()); await p.waitForTimeout(300);
    const st = await p.evaluate(() => ({ done: !!document.querySelector('#grid .card.done[data-id="dendrelaphis-beddomei"]'), wish: !!document.querySelector('#grid .card.wish[data-id="lycodon-penrissenensis"]') }));
    ok(st.done && st.wish, 'saved Seen (D. beddomei) and Want to see (L. penrissenensis) show on the new cards (stable ids)');
    await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 120000 }), p.evaluate(() => { location.reload(); })]);
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 }); await p.waitForTimeout(1000);
    const st2 = await p.evaluate(() => !!document.querySelector('#grid .card.done[data-id="dendrelaphis-beddomei"]') && !!document.querySelector('#grid .card.wish[data-id="lycodon-penrissenensis"]'));
    ok(st2, 'after a reload the marks are still there' + (st2 ? '' : ': ' + await p.evaluate(() => localStorage.getItem('sl-web-state').slice(0, 300))));
    ok(errs.length === 0, 'no page errors (app)' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await ctx.close();
    // ---- Recently described page ----
    for (const [label, vp, mob] of [['desktop', { width: 1366, height: 900 }, false], ['phone 390', { width: 390, height: 844 }, true]]) {
      const c2 = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob });
      const q = await c2.newPage(); const e2 = []; q.on('pageerror', (e) => e2.push(String(e)));
      await q.addInitScript(() => localStorage.setItem('sl-consent', 'essential'));
      const resp = await q.goto(BASE + 'species/recently-described.html', { waitUntil: 'load' });
      await q.waitForTimeout(300);
      await q.screenshot({ path: path.join(ROOT, 'docs/evidence/newspecies-p24/recently-described-' + (mob ? 'phone' : 'desktop') + '.jpg'), quality: 70 });
      ok(resp.status() === 200, label + ': Recently described page HTTP 200');
      const vis = () => q.evaluate(() => [...document.querySelectorAll('#rd-grid > li')].filter((li) => !li.hidden).map((li) => li.dataset.kind + ':' + li.dataset.y));
      let v = await vis();
      ok(v.length > 0 && v.every((k) => k.startsWith('new:')), label + ': opens on "Newly described" (' + v.length + ')');
      await q.click('.rd-f[data-y="2026"]'); await q.waitForTimeout(150); v = await vis();
      ok(v.length >= ADDED.length && v.every((k) => k === 'new:2026'), label + ': year 2026 shows only 2026 descriptions (' + v.length + ')');
      await q.click('.rd-k[data-k="added"]'); await q.click('.rd-f[data-y="older"]'); await q.waitForTimeout(150); v = await vis();
      ok(v.length > 0 && v.every((k) => k === 'added:older'), label + ': "Newly added to SnakeList" + "Before 2024" shows only older species SnakeList added (' + v.length + ') - not counted as new discoveries');
      const over = await q.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(over <= 1, label + ': no sideways scrolling (' + over + 'px)');
      ok(e2.length === 0, label + ': no page errors' + (e2.length ? ': ' + e2.join(' | ') : ''));
      await c2.close();
    }
    // screenshots of three species pages (evidence)
    const c4 = await b.newContext({ viewport: { width: 1280, height: 900 } }); const q4 = await c4.newPage(); await q4.addInitScript(() => localStorage.setItem('sl-consent', 'essential'));
    for (const id of ['dendrelaphis-beddomei', 'gloydius-shambhala', 'lycodon-penrissenensis']) {
      await q4.goto(BASE + 'species/' + id + '.html', { waitUntil: 'load' });
      const box = await q4.$('.sp-newsp');
      if (box) await box.screenshot({ path: path.join(ROOT, 'docs/evidence/newspecies-p24/' + id + '-box.jpg'), quality: 70 });
      ok(!!box, id + ': the "Scientifically described in 2026" box is on the page');
    }
    await c4.close();
  } finally { await b.close(); }
  console.log(passes + ' passed, ' + fails + ' failed');
})();
