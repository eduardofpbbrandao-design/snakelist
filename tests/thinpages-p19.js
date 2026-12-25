// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/thinpages-p19.js        (SAMPLE=<n> rendered pages, default 8)
// D19-THIN (docs/quality/thinpages-p19.md): species accounts written by tools/species_accounts.py for pages that were
// noindex ("thin"):
//  * counts noindex vs indexable species pages (redirect stubs left out);
//  * the species + extinct sitemaps hold exactly the indexable species pages; no noindex page is in any sitemap;
//  * every generated account: every statement has src keys that its sources define; "ready" follows the written rule
//    (a size or identification statement + at least two more sourced sections); a ready account's page is indexable and a
//    not-ready one's page stays noindex unless it has a photo;
//  * a sample of ready pages renders in Chromium (phone + desktop) without console errors and shows the new sections.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 9521, BASE = 'http://127.0.0.1:' + PORT + '/', SITE = 'https://snakelist.com/';
const SAMPLE = +(process.env.SAMPLE || 8);
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

(async () => {
  // ------------------------------------------------------------ species pages: noindex vs indexable
  const files = fs.readdirSync(path.join(ROOT, 'species')).filter((f) => f.endsWith('.html') && f !== 'index.html' && f !== 'photo-credits.html' && f !== 'recently-described.html');  // (seo-species-p24: not a species page)
  const noidx = new Set(), idx = new Set(), byId = {};
  for (const f of files) {
    const h = rd('species/' + f).slice(0, 8000);
    if (/http-equiv="refresh"/.test(h)) continue;  // old / scientific-name addresses
    (/<meta name="robots" content="noindex/.test(h) ? noidx : idx).add(f);
  }
  console.log('INFO species pages: ' + idx.size + ' indexable, ' + noidx.size + ' noindex (thin)');
  const pageOf = (id) => { if (byId[id] !== undefined) return byId[id]; const f = [...idx, ...noidx].filter((x) => x === id + '.html' || x.endsWith('-' + id + '.html')).sort((a, b) => a.length - b.length)[0]; return (byId[id] = f || null); };

  // ------------------------------------------------------------ sitemaps
  const sm = new Set();
  for (const k of ['species', 'extinct', 'families', 'places', 'pages']) {
    const t = rd('sitemap-' + k + '.xml');
    for (const m of t.matchAll(/<loc>([^<]+)<\/loc>/g)) sm.add(m[1]);
  }
  const urlOf = (f) => SITE + 'species/' + f.replace(/\.html$/, '');
  const missing = [...idx].filter((f) => !sm.has(urlOf(f)));
  const extra = [...noidx].filter((f) => sm.has(urlOf(f)));
  ok(!missing.length, 'every indexable species page is in the sitemaps ' + missing.slice(0, 5).join(' '));
  ok(!extra.length, 'no noindex species page is in any sitemap ' + extra.slice(0, 5).join(' '));
  const spUrls = new Set([...rd('sitemap-species.xml').matchAll(/<loc>(https:\/\/snakelist\.com\/species\/[^<\/]+)<\/loc>/g), ...rd('sitemap-extinct.xml').matchAll(/<loc>(https:\/\/snakelist\.com\/species\/[^<\/]+)<\/loc>/g)].map((m) => m[1]).filter((u) => !/photo-credits/.test(u)));
  const idxUrls = new Set([...idx].map(urlOf));
  ok(spUrls.size === idxUrls.size && [...spUrls].every((u) => idxUrls.has(u)), 'sitemap-species + sitemap-extinct = exactly the indexable species pages (' + spUrls.size + ' vs ' + idxUrls.size + ')');

  // ------------------------------------------------------------ generated accounts
  const dir = path.join(ROOT, 'data/species-info');
  const gen = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))).filter((a) => a.generator === 'tools/species_accounts.py');
  const ready = gen.filter((a) => a.ready), notReady = gen.filter((a) => !a.ready);
  console.log('INFO generated accounts: ' + gen.length + ' (' + ready.length + ' ready, ' + notReady.length + ' not ready)');
  const badSrc = [], badRule = [], readyNoidx = [], notReadyIdx = [];
  const CORE = ['size', 'identification'], MORE = ['distribution', 'habitat', 'diet', 'conservation', 'type', 'naming', 'similar'];
  for (const a of gen) {
    const keys = new Set(Object.keys(a.sources || {}));
    const stm = [];
    for (const [k, v] of Object.entries(a.sections || {})) for (const x of v) stm.push([k, x]);
    for (const x of a.similar || []) stm.push(['similar', x]);
    if (a.synonyms) stm.push(['synonyms', a.synonyms]);
    for (const [k, x] of stm) if (!(x.src || []).length || !(x.src || []).every((s) => keys.has(s)) || (k !== 'synonyms' && !(x.text || '').trim())) badSrc.push(a.id + ':' + k);
    const have = new Set(a.sections_found || []);
    const rule = CORE.some((k) => have.has(k)) && MORE.filter((k) => have.has(k)).length >= 2;
    // the sections it claims are really there
    const real = (k) => k === 'type' ? (a.sections.taxonomy || []).some((x) => /^Type/.test(x.label || '')) : k === 'naming' ? (a.sections.taxonomy || []).some((x) => x.label === 'Name') : k === 'similar' ? (a.similar || []).length > 0 : (a.sections[k] || []).length > 0;
    if (rule !== !!a.ready || ![...have].every(real)) badRule.push(a.id);
    const f = pageOf(a.id);
    if (!f) continue;
    if (a.ready && noidx.has(f)) readyNoidx.push(f);
    // seo-species-p24: a not-ready account with at least two sourced species-specific sections makes the page indexable (but
    // ad-free: sl-ads off); with fewer, the page (without photo) stays noindex
    const limitedOk = [...CORE, ...MORE].filter((k) => have.has(k)).length >= 2;
    if (!a.ready && idx.has(f) && !/<figure class="sp-photo fg-ph/.test(rd('species/' + f)) && !(limitedOk && /<meta name="sl-ads" content="off">/.test(rd('species/' + f).slice(0, 8000)))) notReadyIdx.push(f);
  }
  ok(!badSrc.length, 'every statement in the generated accounts has source keys its account defines ' + badSrc.slice(0, 5).join(' '));
  ok(!badRule.length, '"ready" follows the rule (size/identification + 2 more sourced sections) and the sections it lists exist ' + badRule.slice(0, 5).join(' '));
  ok(!readyNoidx.length, 'every ready account makes its page indexable ' + readyNoidx.slice(0, 5).join(' '));
  ok(!notReadyIdx.length, 'a not-ready account makes a page (without photo) indexable only with 2+ sourced sections, and then ad-free (seo-species-p24) ' + notReadyIdx.slice(0, 5).join(' '));
  ok(!gen.some((a) => JSON.stringify(a).match(/Unfortunately we had to|get paper here/)), 'no RDB boilerplate copied into the accounts');

  // ------------------------------------------------------------ rendered pages
  let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (e) { pw = null; }
  if (!pw) { ok(false, 'playwright is available'); return; }
  const rnd = (() => { let s = 19; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const pick = ready.slice().sort(() => rnd() - 0.5).slice(0, SAMPLE).map((a) => [a, pageOf(a.id)]).filter((x) => x[1]);
  const br = await pw.chromium.launch();
  for (const [vp, mob] of [[{ width: 390, height: 844 }, true], [{ width: 1366, height: 900 }, false]]) {
    const ctx = await br.newContext({ viewport: vp, isMobile: mob, hasTouch: mob });
    for (const [a, f] of pick) {
      const p = await ctx.newPage(), errs = [];
      p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|googlesyndication|adsbygoogle|gstatic|wikipedia|wikidata|CORS policy/i.test(m.text())) errs.push(m.text()); });
      p.on('pageerror', (e) => errs.push(String(e)));
      await p.goto(BASE + 'species/' + f, { waitUntil: 'load' });
      const r = await p.evaluate(() => ({ robots: (document.querySelector('meta[name=robots]') || {}).content || '', txt: document.body.innerText, w: document.documentElement.scrollWidth }));
      ok(!errs.length && /^index/.test(r.robots) && /First described|Type locality|Published range/.test(r.txt) && r.w <= vp.width + 1,
        vp.width + 'px ' + f + ': indexable, shows the account, no console errors, no sideways scroll ' + errs.slice(0, 2).join(' | '));
      await p.close();
    }
    await ctx.close();
  }
  await br.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})().catch((e) => { console.error(e); process.exit(1); });
