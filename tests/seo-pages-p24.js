// D24-SEOPAGES (brief docs/requests/2026-12-24/07-seo-dedicated-pages.md) - docs/quality/seo-pages-p24.md
// The category pages (species/category/: venomous, medically significant venom, non-venomous, constrictors, invasive and
// introduced, extinct and fossil, and the hub) built by build_categories.py from the same cards and data files as the app:
//  A. files + head: every page exists, unique title (<= 70 chars) and description, one H1, canonical = its own URL, indexable,
//     CollectionPage + BreadcrumbList JSON-LD that parses and matches the visible breadcrumb, same stylesheets as the
//     family/country pages (no new design), no empty section, every species link goes to a species page that exists
//  B. content = data: venomous + non-venomous = the living total of the All species page; every card on the medically
//     significant page is "medical"; the invasive page is exactly data/introduced-status.json, each area with a source; the
//     extinct page lists every fossil / extinct species once; the hub links every category with its count
//  C. sitemaps: sitemap.xml names sitemap-categories.xml and sitemap-genera.xml; categories = exactly the 7 pages; families
//     holds only family pages, genera only genus pages
//  D. links in: species pages link their categories (king cobra, corn snake, a fossil), the All species page links every
//     category, the app's browse line links them, and one family or category filter in the app offers "Explore ..." (a plain
//     link; the filter keeps working)
//  E. in a browser (desktop + phone, light + dark): no page error, no sideways scroll, the search / venom / family filters and
//     "Show more" work; screenshots in docs/evidence/seo-pages-p24/
// Run: python3 build-site.py, node tools/perf/ghserve.js 9801 . &, then  PORT=9801 node tests/seo-pages-p24.js
const fs = require('fs'), path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9801) + '/';
const SITE = 'https://snakelist.com/';
const SHOTS = path.join(ROOT, 'docs/evidence/seo-pages-p24');
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SLUGS = ['venomous-snakes', 'medically-significant-venomous-snakes', 'non-venomous-snakes', 'poisonous-snakes', 'constrictors', 'egg-laying-snakes',
  'live-bearing-snakes', 'invasive-and-introduced-snakes', 'extinct-and-fossil-snakes'];
const PAGES = SLUGS.map((s) => ({ slug: s, file: 'species/category/' + s + '.html', url: SITE + 'species/category/' + s }))
  .concat([{ slug: '', file: 'species/category/index.html', url: SITE + 'species/category/' }]);
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const cardIds = (h) => [...h.matchAll(/<li class="cy-card"[^>]*><a href="\.\.\/([^"]+)"/g)].map((m) => m[1]);
const gridOf = (h) => { const m = h.match(/<ul class="cy-grid" id="cy-grid">([\s\S]*?)<\/ul><p class="cy-empty"/); return m ? m[1] : ''; };
const speciesFile = (href) => 'species/' + href + (href.endsWith('.html') ? '' : '.html');

(async () => {
  // ------------------------------------------------------------ A. files + head
  const titles = new Set(), descs = new Set();
  for (const P of PAGES) {
    ok(fs.existsSync(path.join(ROOT, P.file)), P.file + ' exists');
    const h = rd(P.file);
    const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || '', desc = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
    ok(title && title.length <= 70 + 4 /* &amp; */ && !titles.has(title), P.file + ': unique title <= 70 characters: ' + title);
    ok(desc.length > 60 && !descs.has(desc) && !/&amp;[a-z]+;/.test(desc), P.file + ': unique meta description (' + desc.length + ' chars)');
    titles.add(title); descs.add(desc);
    ok((h.match(/<h1[ >]/g) || []).length === 1, P.file + ': one H1');
    ok(h.includes('<link rel="canonical" href="' + P.url + '">'), P.file + ': canonical = ' + P.url);
    ok(/<meta name="robots" content="index,follow/.test(h) && !/noindex/.test(h.slice(0, 4000)), P.file + ': indexable');
    ok(h.includes('href="../sp.css"') && h.includes('href="../country.css"') && h.includes('src="../country.js"'), P.file + ': the family / country pages\' own stylesheets and script (same design)');
    let ld = null; try { ld = JSON.parse((h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1]); } catch (e) { }
    const bc = ld && ld.find((x) => x['@type'] === 'BreadcrumbList'), cp = ld && ld.find((x) => x['@type'] === 'CollectionPage');
    const vis = [...(h.match(/<nav class="cy-crumbs"[\s\S]*?<\/ol>/) || [''])[0].matchAll(/<li[^>]*>(?:<a[^>]*>)?([^<]+)/g)].map((m) => m[1]);
    ok(cp && bc && bc.itemListElement.map((x) => x.name).join(' / ') === vis.join(' / ') && bc.itemListElement[bc.itemListElement.length - 1].item === P.url,
      P.file + ': CollectionPage + BreadcrumbList JSON-LD = visible breadcrumb (' + vis.join(' / ') + ')');
    const empty = [...h.matchAll(/<section[^>]*>([\s\S]*?)<\/section>/g)].map((m) => strip(m[1])).filter((t) => t.split(' ').length < 4);
    ok(!empty.length, P.file + ': no empty section ' + empty.slice(0, 2).join(' | '));
    const sp = [...h.matchAll(/href="\.\.\/([a-z0-9-]+)"/g)].map((m) => m[1]).filter((x) => !['family', 'genus', 'country'].includes(x));
    const missing = [...new Set(sp)].filter((x) => !fs.existsSync(path.join(ROOT, speciesFile(x))));
    ok(!missing.length, P.file + ': every species link (' + new Set(sp).size + ') goes to a species page that exists ' + missing.slice(0, 4).join(' '));
    const hubs = [...h.matchAll(/href="\.\.\/(family|genus|country)\/([a-z0-9-]+)"/g)].map((m) => 'species/' + m[1] + '/' + m[2] + '.html').filter((f) => !fs.existsSync(path.join(ROOT, f)));
    ok(!hubs.length, P.file + ': every family / genus / country link goes to an existing page ' + hubs.slice(0, 3).join(' '));
  }

  // ------------------------------------------------------------ B. content = data
  const idx = rd('species/index.html');
  const living = +((idx.match(/data-sl-living[^>]*>([\d,]+)/) || idx.match(/([\d,]+) living/) || [])[1] || '0').replace(/,/g, '');
  const ven = gridOf(rd('species/category/venomous-snakes.html')), non = gridOf(rd('species/category/non-venomous-snakes.html'));
  const vIds = cardIds(ven), nIds = cardIds(non);
  ok(vIds.length > 1000 && nIds.length > 2000 && vIds.length + nIds.length === living && !vIds.some((x) => nIds.includes(x)),
    'venomous (' + vIds.length + ') + non-venomous (' + nIds.length + ') = the ' + living + ' living species of the All species page, none on both');
  ok(!/data-v="0"/.test(ven) && !/data-v="1"/.test(non), 'every venomous card is venomous, every non-venomous card is not');
  const vh = rd('species/category/venomous-snakes.html');
  ok(new RegExp('Showing ' + vIds.length.toLocaleString('en-US') + ' species').test(vh) && vh.includes('SnakeList lists ' + vIds.length.toLocaleString('en-US') + ' living snake species as venomous'),
    'the venomous page says the same number as its list');
  ok(/Fixed front fangs \(proteroglyphous\)/.test(vh) && /Hinged front fangs/.test(vh) && /rear-fanged/.test(vh), 'venomous page: fang types from the dentition data');
  ok(/not the same as <b>poisonous<\/b>/.test(vh) && /not the same as <b>dangerous to people<\/b>/.test(vh), 'venomous page tells venomous, poisonous and dangerous apart');
  const med = gridOf(rd('species/category/medically-significant-venomous-snakes.html'));
  const medH = [...med.matchAll(/data-h="([a-z]+)"/g)].map((m) => m[1]);
  ok(medH.length > 300 && medH.every((x) => x === 'medical'), 'every one of the ' + medH.length + ' cards on the medically significant page is "medical" (data/danger.json)');
  const danger = JSON.parse(rd('data/danger.json')).species;
  const medData = Object.keys(danger).filter((k) => danger[k].cat === 'medical');
  ok(medH.length === medData.length, 'medically significant page = data/danger.json "medical" (' + medH.length + ' vs ' + medData.length + ')');
  const intro = JSON.parse(rd('data/introduced-status.json')); const iIds = Object.keys(intro).filter((k) => !k.startsWith('_'));
  const ih = rd('species/category/invasive-and-introduced-snakes.html');
  const iCards = cardIds(ih).map((x) => x);
  ok(iCards.length === iIds.length, 'invasive page: one card per species in data/introduced-status.json (' + iCards.length + ' / ' + iIds.length + ')');
  const areas = iIds.reduce((n, k) => n + intro[k].length, 0);
  ok((ih.match(/<small>Source: /g) || []).length === areas, 'invasive page: every one of the ' + areas + ' areas cites its source');
  ok(/Being introduced alone does not make a snake invasive/.test(ih), 'invasive page: introduced is not called invasive');
  const eh = rd('species/category/extinct-and-fossil-snakes.html');
  const eLinks = new Set([...eh.split('<section class="cy-list')[1].split('</section>\n')[0].matchAll(/<li><a href="\.\.\/([a-z0-9-]+)"/g)].map((m) => m[1]));
  const nG = +(eh.match(/SnakeList lists ([\d,]+) fossil snake species and (\d+) snakes extinct/) || [0, '0', '0']).slice(1).reduce((a, b) => a + +String(b).replace(/,/g, ''), 0);
  ok(nG > 250 && eLinks.size === nG, 'extinct page: every fossil / extinct species listed once (' + eLinks.size + ' / ' + nG + ')');
  ok(/id="jurassic"/.test(eh) && /id="cretaceous"/.test(eh) && /id="neogene"/.test(eh), 'extinct page: grouped by geological period');
  const hub = rd('species/category/index.html');
  ok(SLUGS.every((s) => new RegExp('<a href="' + s + '">').test(hub)) && (hub.match(/class="cy-b nv">[\d,]+ species/g) || []).length === SLUGS.length, 'hub: every category, each with its count');
  // poisonous + reproduction = data/sci-status.json (the app's Poisonous and Reproduction filters), living species only
  const sci = JSON.parse(rd('data/sci-status.json')).species;
  const pageIds = (f, grid) => { const h = rd('species/category/' + f + '.html'); return (grid ? cardIds(gridOf(h)) : cardIds(h.split('<section class="cy-list')[1].split('</section>')[0])); };
  const pIds = pageIds('poisonous-snakes', false);
  const pData = Object.keys(sci).filter((k) => sci[k].poison.value === 'poisonous');
  ok(pIds.length === pData.length && pIds.length >= 10, 'poisonous page: one card per species documented poisonous (' + pIds.length + ' / ' + pData.length + ')');
  const ph = rd('species/category/poisonous-snakes.html');
  ok((ph.match(/<small>Source: /g) || []).length === pData.length && /is not the same as <b>venomous<\/b>/.test(ph), 'poisonous page: each species with its source, poisonous told apart from venomous');
  const eggD = Object.keys(sci).filter((k) => ['eggs', 'both'].includes(sci[k].repro.value)), liveD = Object.keys(sci).filter((k) => ['live', 'both'].includes(sci[k].repro.value));
  const eggP = pageIds('egg-laying-snakes', true), liveP = pageIds('live-bearing-snakes', true);
  ok(eggP.length > 2000 && eggP.length <= eggD.length && eggD.length - eggP.length < 40, 'egg-laying page = sci-status "eggs"/"both" living species (' + eggP.length + ' of ' + eggD.length + ' incl. fossils/merged)');
  ok(liveP.length > 600 && liveP.length <= liveD.length && liveD.length - liveP.length < 20, 'live-bearing page = sci-status "live"/"both" living species (' + liveP.length + ' of ' + liveD.length + ')');
  ok(eggP.filter((x) => liveP.includes(x)).length === Object.keys(sci).filter((k) => sci[k].repro.value === 'both').length, 'only the species documented to do both are on both reproduction pages');

  // ------------------------------------------------------------ C. sitemaps
  const smi = rd('sitemap.xml');
  ok(smi.includes(SITE + 'sitemap-categories.xml') && smi.includes(SITE + 'sitemap-genera.xml'), 'sitemap.xml names sitemap-categories.xml and sitemap-genera.xml');
  const locs = (f) => [...rd(f).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const smc = locs('sitemap-categories.xml');
  ok(smc.length === PAGES.length && PAGES.every((P) => smc.includes(P.url)), 'sitemap-categories.xml = exactly the ' + PAGES.length + ' category pages');
  const fam = locs('sitemap-families.xml'), gen = locs('sitemap-genera.xml');
  ok(fam.length > 30 && fam.every((u) => u.startsWith(SITE + 'species/family/')), 'sitemap-families.xml: only family pages (' + fam.length + ')');
  ok(gen.length > 600 && gen.every((u) => u.startsWith(SITE + 'species/genus/')), 'sitemap-genera.xml: only genus pages (' + gen.length + ')');

  // ------------------------------------------------------------ D. links in
  const cats = (f) => ((rd(f).match(/<p class="sp-cats"[^>]*>([\s\S]*?)<\/p>/) || [])[1] || '');
  const kc = cats('species/king-cobra-ophiophagus-hannah.html');
  ok(/category\/venomous-snakes/.test(kc) && /category\/medically-significant-venomous-snakes/.test(kc) && !/non-venomous/.test(kc), 'King Cobra page links Venomous + Medically significant venom');
  const cs = cats('species/corn-snake-pantherophis-guttatus.html');
  ok(/category\/non-venomous-snakes/.test(cs) && /category\/constrictors/.test(cs) && /category\/egg-laying-snakes/.test(cs) && /category\/invasive-and-introduced-snakes/.test(cs), 'Corn Snake page links Non-venomous + Constrictors + Egg-laying + Invasive and introduced');
  const tg = cats('species/tiger-keelback-rhabdophis-tigrinus.html');
  ok(/category\/venomous-snakes/.test(tg) && /category\/poisonous-snakes/.test(tg), 'Tiger Keelback page links both Venomous and Poisonous snakes');
  const fossilPage = fs.readdirSync(path.join(ROOT, 'species')).find((f) => f.startsWith('eophis-underwoodi'));
  ok(fossilPage && /category\/extinct-and-fossil-snakes/.test(cats('species/' + fossilPage)) && !/venomous/.test(cats('species/' + fossilPage)), 'a fossil page (Eophis) links Extinct and fossil snakes only');
  ok(SLUGS.every((s) => idx.includes('href="category/' + s + '"')) && idx.includes('href="category/">Categories</a>'), 'All species page: a Categories jump link and a link to every category');
  const home = rd('index.html');
  ok(/<nav class="sl-browse"[^]*?species\/category\/venomous-snakes[^]*?species\/category\/"/.test(home), 'the app\'s browse line links Venomous snakes and Snake categories');

  // ------------------------------------------------------------ E. browser
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await chromium.launch();
  for (const [phone, dark] of [[false, false], [false, true], [true, false], [true, true]]) {
    const tag = (phone ? 'phone' : 'desktop') + '-' + (dark ? 'dark' : 'light');
    const ctx = await b.newContext(Object.assign(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1366, height: 900 } },
      { colorScheme: dark ? 'dark' : 'light' }));
    await ctx.addInitScript(() => { try { localStorage.setItem('sl-consent', 'essential'); } catch (e) { } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    for (const s of ['venomous-snakes', 'index', 'invasive-and-introduced-snakes', 'extinct-and-fossil-snakes', 'medically-significant-venomous-snakes', 'poisonous-snakes', 'egg-laying-snakes', 'constrictors']) {
      await p.goto(BASE + 'species/category/' + s + '.html', { waitUntil: 'load' }); await p.waitForTimeout(500);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(ov <= 1, tag + ' ' + s + ': no sideways scroll (' + ov + 'px)');
      if (s === 'venomous-snakes' || s === 'index' || (!phone && !dark)) await p.screenshot({ path: path.join(SHOTS, s + '-' + tag + '.png') });
    }
    await p.goto(BASE + 'species/category/venomous-snakes.html', { waitUntil: 'load' }); await p.waitForTimeout(400);
    const vis0 = await p.evaluate(() => [...document.querySelectorAll('#cy-grid > li')].filter((li) => li.offsetParent).length);
    ok(vis0 > 0 && vis0 <= 60, tag + ': the venomous list shows a first page of cards (' + vis0 + ')');
    await p.click('#cy-more'); await p.waitForTimeout(300);
    const vis1 = await p.evaluate(() => [...document.querySelectorAll('#cy-grid > li')].filter((li) => li.offsetParent).length);
    ok(vis1 > vis0, tag + ': "Show more" shows more (' + vis0 + ' -> ' + vis1 + ')');
    await p.fill('#cy-q', 'king cobra'); await p.waitForTimeout(400);
    const hit = await p.evaluate(() => [...document.querySelectorAll('#cy-grid > li')].filter((li) => li.offsetParent).map((li) => li.textContent));
    ok(hit.length >= 1 && hit.every((t) => /cobra/i.test(t)) && hit.some((t) => /King Cobra/.test(t)), tag + ': search "king cobra" finds it (' + hit.length + ')');
    await p.fill('#cy-q', ''); await p.selectOption('#cy-v', 'medical'); await p.waitForTimeout(300);
    const meds = await p.evaluate(() => [...document.querySelectorAll('#cy-grid > li')].filter((li) => li.offsetParent).map((li) => li.dataset.h));
    ok(meds.length > 0 && meds.every((x) => x === 'medical'), tag + ': the danger filter shows only medically significant cards');
    await p.selectOption('#cy-v', ''); await p.selectOption('#cy-f', 'Viperidae'); await p.waitForTimeout(300);
    const vf = await p.evaluate(() => [...document.querySelectorAll('#cy-grid > li')].filter((li) => li.offsetParent).map((li) => li.dataset.f));
    ok(vf.length > 0 && vf.every((x) => x === 'Viperidae'), tag + ': the family filter shows only Viperidae');
    if (phone && !dark) {
      await p.goto(BASE + 'species/king-cobra-ophiophagus-hannah.html', { waitUntil: 'load' }); await p.waitForTimeout(500);
      const cl = await p.$('.sp-cats'); ok(!!cl && await cl.isVisible(), 'phone: the King Cobra page shows its Categories line');
      if (cl) { await cl.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOTS, 'species-page-categories-line-phone-light.png') }); }
    }
    ok(!errs.length, tag + ': no page errors ' + errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  // the app: one family / category filter offers its own page, the filter itself unchanged
  const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
  for (const [q, href, label] of [['fam=Viperidae', 'species/family/viperidae', 'Explore Viperidae'], ['f=chip-venom', 'species/category/venomous-snakes', 'Explore venomous snakes'],
    ['f=chip-dg-medical', 'species/category/medically-significant-venomous-snakes', 'Explore snakes with medically significant venom'], ['', '', '']]) {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
    await ctx.addInitScript((skip) => { if (sessionStorage.getItem('t-init')) return; sessionStorage.setItem('t-init', '1'); skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); }, SKIP);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    await p.goto(BASE + 'index.html' + (q ? '?' + q : ''), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const e = document.getElementById('sl-explore'); const rc = document.getElementById('result-count');
      return { on: !!(e && !e.hidden && e.offsetParent), href: e ? e.getAttribute('href') : '', text: e ? e.textContent : '', next: !!(e && rc && e.previousElementSibling === rc), count: rc ? rc.textContent : '' }; });
    if (href) {
      ok(r.on && r.href === SITE + href && r.text.startsWith(label) && r.next, 'app ?' + q + ': "' + r.text + '" beside the count -> ' + r.href + ' (count: ' + r.count + ')');
      if (q === 'fam=Viperidae') { const box = await p.$('.sl-resbar') || await p.$('#result-count'); await box.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOTS, 'app-explore-viperidae-desktop-light.png') }); }
    } else ok(!r.on, 'app with no filter: no Explore link');
    ok(!errs.length, 'app ?' + q + ': no page errors ' + errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  console.log(fails ? 'SOME FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
