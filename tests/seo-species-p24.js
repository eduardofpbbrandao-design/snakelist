// D24-SEO (brief docs/requests/2026-12-24/03-species-seo.md, docs/quality/seo-species-p24.md): the generated species pages
// and their sitemaps, checked on the built site.
//   * every catalogue species has its page; titles name the full binomial (never a bare epithet), are unique, end in SnakeList;
//   * canonical / og:url = https://snakelist.com/species/<page> (extension-less), one H1, a unique meta description;
//   * noindex only by the written rule: no photo, no ready/reviewed account and fewer than two sourced species-specific
//     sections; pages made indexable by that rule stay ad-free (sl-ads off -> data-noads);
//   * sitemap-species + sitemap-extinct = exactly the indexable species pages; no stub, no noindex page, no duplicate, every
//     URL has its file; lastmod = the page's own dateModified = data/page-dates.json; other pages' lastmod = their "@" entry;
//   * every URL of the previous sitemaps (BASE_REF, default origin/main) and every old scientific-name address still has a file
//     (page or redirect stub to an existing page) - nothing that was public 404s;
//   * the A-Z page links (plain <a href>) to every indexable species page;
//   * over HTTP (PORT, served with tools/perf/ghserve.js): sample pages 200 with their title, a missing page 404.
// Run: python3 build-site.py; node tools/perf/ghserve.js 9791 . ; PORT=9791 node tests/seo-species-p24.js
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 9791, BASE_REF = process.env.BASE_REF || 'origin/main';
const SITE = 'https://snakelist.com/';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ex = (f) => fs.existsSync(path.join(ROOT, f));
const unesc = (t) => t.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const few = (L) => L.slice(0, 5).join(' | ');

const CAT = JSON.parse(rd('data/catalog/catalog.json')).species;
const PD = JSON.parse(rd('data/page-dates.json'));
const COUNTS = ['size', 'identification', 'distribution', 'habitat', 'diet', 'conservation', 'type', 'naming', 'similar'];

// ------------------------------------------------------------ pages, titles, canonicals, descriptions
const pages = {}, titles = new Map(), descs = new Map();
const noFile = [], badTitle = [], badCanon = [], badH1 = [], noDesc = [];
for (const s of CAT) {
  const f = s.page + '.html';
  if (!ex(f)) { noFile.push(s.id); continue; }
  const h = rd(f), head = h.slice(0, 12000);
  const title = unesc((h.match(/<title>([^<]*)<\/title>/) || [])[1] || '');
  const canon = (head.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  const og = (head.match(/<meta property="og:url" content="([^"]+)"/) || [])[1];
  const desc = unesc((head.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
  const robots = (head.match(/<meta name="robots" content="([^"]+)"/) || [])[1] || '';
  const lm = (h.match(/"dateModified": ?"(\d{4}-\d\d-\d\d)"/) || [])[1];
  pages[s.id] = { s, f, h, title, robots, noindex: /noindex/.test(robots), lm, noads: /<meta name="sl-ads" content="off">/.test(head) };
  if (!title.includes(s.name) || !/SnakeList$/.test(title) || /\([a-z-]+\)/.test(title.replace(s.name, ''))) badTitle.push(s.id + ': ' + title);
  if (s.common && !title.startsWith(s.common.replace(/ \([a-z-]+\)$/, ''))) badTitle.push(s.id + ' (common name missing): ' + title);
  titles.set(title, (titles.get(title) || 0) + 1);
  if (canon !== SITE + s.page || (og && og !== canon)) badCanon.push(s.id + ' ' + canon);
  if ((h.match(/<h1\b/g) || []).length !== 1) badH1.push(s.id);
  if (desc.length < 50) noDesc.push(s.id); else descs.set(desc, (descs.get(desc) || 0) + 1);
}
ok(!noFile.length, 'every catalogue species (' + CAT.length + ') has its page file ' + few(noFile));
ok(!badTitle.length, 'every title names the full binomial and the common name, ends in "SnakeList", no bare "(epithet)" (' + badTitle.length + ') ' + few(badTitle));
ok([...titles.values()].every((n) => n === 1), 'all species titles are unique (' + titles.size + ')');
ok(!badCanon.length, 'canonical (and og:url) = https://snakelist.com/species/<page>, extension-less ' + few(badCanon));
ok(!badH1.length, 'every species page has exactly one H1 ' + few(badH1));
ok(!noDesc.length && [...descs.values()].every((n) => n === 1), 'every species page has its own meta description (none missing, no duplicates) ' + few(noDesc));
const bp = pages['bothrops-pauloensis'];
ok(bp && bp.title.startsWith('Cerrado Lancehead (Bothrops pauloensis)'), 'Bothrops pauloensis: "' + (bp && bp.title) + '"');
const cs = Object.values(pages).find((p) => p.s.name === 'Pantherophis guttatus');
ok(cs && /^Corn Snake \(Pantherophis guttatus\)/.test(cs.title) && !cs.noindex, 'Corn Snake: "' + (cs && cs.title) + '", indexable');

// ------------------------------------------------------------ the noindex rule
const info = (id) => { try { return JSON.parse(rd('data/species-info/' + id + '.json')); } catch (e) { return null; } };
const hasPhoto = (p) => /<figure class="sp-photo fg-ph/.test(p.h) && !/No openly licensed photo yet/.test(p.h.split('</figure>')[0]);
const wrongNoidx = [], wrongIdx = [], adsOn = [];
let nIdx = 0, nNo = 0, nLimited = 0;
for (const p of Object.values(pages)) {
  const a = info(p.s.id), secs = new Set((a && a.sections_found) || []);
  const n = COUNTS.filter((k) => secs.has(k)).length;
  const fullAccount = a && (!a.generator || a.ready);
  if (p.noindex) {
    nNo++;
    if (fullAccount || (n >= 2 && p.s.status !== 'fossil') || (p.s.status === 'living' && p.s.photo === 'photo')) wrongNoidx.push(p.s.id);
  } else {
    nIdx++;
    if (p.noads) { nLimited++; if (n < 2 || fullAccount) wrongIdx.push(p.s.id + ' (limited)'); if (!/data-noads/.test(p.h.slice(0, 12000))) adsOn.push(p.s.id); }
  }
}
console.log('INFO species pages: ' + nIdx + ' indexable (' + nLimited + ' of them with a limited account, ad-free), ' + nNo + ' noindex');
ok(!wrongNoidx.length, 'no page with a photo, a full account or 2+ sourced species-specific sections is noindex ' + few(wrongNoidx));
ok(!wrongIdx.length, 'a page indexable only through its limited account has 2+ sourced sections ' + few(wrongIdx));
ok(!adsOn.length, 'those pages stay ad-free (data-noads on the consent script) ' + few(adsOn));
ok(nNo < 400, 'noindex species pages are the exception (' + nNo + ' of ' + CAT.length + '; were 1,897)');

// ------------------------------------------------------------ sitemaps and lastmod
const smIndex = rd('sitemap.xml');
const kids = [...smIndex.matchAll(/<loc>https:\/\/snakelist\.com\/(sitemap-[a-z]+\.xml)<\/loc>/g)].map((m) => m[1]);
ok(kids.length === 7 && kids.every(ex), 'sitemap.xml is an index of 7 existing sitemaps (pages, species, extinct, families, genera, categories, places) (' + kids.join(', ') + ')');
const rows = [];
for (const k of kids) for (const m of rd(k).matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)) rows.push({ k, u: m[1], d: m[2] });
const locs = rows.map((r) => r.u);
ok(new Set(locs).size === locs.length, 'no URL twice in the sitemaps (' + locs.length + ')');
const fileOf = (u) => { let r = u.slice(SITE.length) || 'index.html'; if (r.endsWith('/')) r += 'index.html'; else if (!r.endsWith('.html')) r += '.html'; return r; };
const noFileSm = locs.filter((u) => !ex(fileOf(u)));
ok(!noFileSm.length, 'every sitemap URL has its file (would answer 200) ' + few(noFileSm));
const stubSm = locs.filter((u) => ex(fileOf(u)) && /http-equiv="refresh"|<meta name="robots" content="noindex/.test(rd(fileOf(u)).slice(0, 8000)));
ok(!stubSm.length, 'no redirect stub or noindex page in any sitemap ' + few(stubSm));
const spRows = rows.filter((r) => r.k === 'sitemap-species.xml' || r.k === 'sitemap-extinct.xml');
const idxUrls = new Set(Object.values(pages).filter((p) => !p.noindex).map((p) => SITE + p.s.page));
ok(spRows.length === idxUrls.size && spRows.every((r) => idxUrls.has(r.u)), 'sitemap-species + sitemap-extinct = exactly the indexable species pages (' + spRows.length + ' / ' + idxUrls.size + ')');
const gone = new Set(CAT.filter((s) => s.status !== 'living').map((s) => SITE + s.page));
ok(rows.filter((r) => r.k === 'sitemap-extinct.xml').every((r) => gone.has(r.u)) && rows.filter((r) => r.k === 'sitemap-species.xml').every((r) => !gone.has(r.u)), 'living species in sitemap-species.xml, extinct/fossil in sitemap-extinct.xml');
const byUrl = {}; for (const p of Object.values(pages)) byUrl[SITE + p.s.page] = p;
const badLm = spRows.filter((r) => { const p = byUrl[r.u]; const e = PD[p.s.page.slice(8)]; return !p || r.d !== p.lm || !e || e[1] !== r.d; });
ok(!badLm.length, 'species lastmod = the page\'s dateModified = data/page-dates.json ' + few(badLm.map((r) => r.u + ' ' + r.d)));
const otherRows = rows.filter((r) => !(r.k === 'sitemap-species.xml' || r.k === 'sitemap-extinct.xml'));
const badLm2 = otherRows.filter((r) => { const e = PD['@' + r.u.slice(SITE.length)]; return !e || e[1] !== r.d; });
ok(!badLm2.length, 'every other page\'s lastmod = its "@" entry in data/page-dates.json (' + otherRows.length + ') ' + few(badLm2.map((r) => r.u)));
ok(!ex('data/sitemap-dates.json'), 'data/sitemap-dates.json (the file that kept being restored) is gone');
const days = new Set(rows.map((r) => r.d));
ok(days.size > 3 && [...days].every((d) => /^2026-1[12]-\d\d$|^202[7-9]-\d\d-\d\d$/.test(d)), 'lastmod dates are real days, not one frozen date (' + [...days].sort().join(', ') + ')');
const idxLm = [...smIndex.matchAll(/<sitemap><loc>[^<]+<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
ok(kids.every((k, i) => idxLm[i] === rows.filter((r) => r.k === k).map((r) => r.d).sort().pop()), 'each sitemap\'s lastmod in the index = its newest page');

// ------------------------------------------------------------ old addresses keep working
let prev = [];
try {
  for (const k of ['species', 'extinct', 'families', 'places', 'pages'])
    prev = prev.concat([...cp.execSync('git show ' + BASE_REF + ':sitemap-' + k + '.xml', { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
} catch (e) { prev = null; }
if (prev) {
  const lost = prev.filter((u) => !ex(fileOf(u)));
  ok(!lost.length, 'every URL in the ' + BASE_REF + ' sitemaps (' + prev.length + ') still has a page or redirect ' + few(lost));
} else ok(false, 'could read the sitemaps of ' + BASE_REF);
const badStub = [];
for (const s of CAT) {
  if (s.page === 'species/' + s.id) continue;
  const f = 'species/' + s.id + '.html';
  if (!ex(f)) { badStub.push(s.id + ' missing'); continue; }
  const t = rd(f);
  if (!/<meta name="robots" content="noindex">/.test(t) || !t.includes('<link rel="canonical" href="' + SITE + s.page + '">') || !t.includes('url=' + s.page.slice(8))) badStub.push(s.id);
}
ok(!badStub.length, 'every scientific-name address (species/<genus>-<epithet>) redirects to its page, canonical to it ' + few(badStub));
// redirect stubs from renamed/merged names point at a page that exists
const stubs = fs.readdirSync(path.join(ROOT, 'species')).filter((f) => f.endsWith('.html')).map((f) => [f, rd('species/' + f).slice(0, 1500)]).filter(([, t]) => /http-equiv="refresh"/.test(t));
const deadStub = stubs.filter(([, t]) => { const m = t.match(/url=([^"]+)"/); if (!m) return true; const to = m[1].replace(/^\.\.\//, ''); return !(to === './' || to === '../' || ex('species/' + to + '.html') || ex(to.startsWith('species') ? to : 'species/' + to) || ex(path.join('species', to, 'index.html'))); });
ok(!deadStub.length, 'all ' + stubs.length + ' redirect stubs lead to a page that exists ' + few(deadStub.map(([f]) => f)));

// ------------------------------------------------------------ crawlable links
const AZ = rd('species/index.html');
const azLinks = new Set([...AZ.matchAll(/<a [^>]*href="([^"#?]+)"/g)].map((m) => m[1].replace(/^\.\//, '')));
const notLinked = Object.values(pages).filter((p) => !p.noindex && !azLinks.has(p.s.page.slice(8)));
ok(!notLinked.length, 'the A-Z page links (<a href>) to every indexable species page ' + few(notLinked.map((p) => p.s.page)));

// ------------------------------------------------------------ HTTP
const get = (u) => new Promise((res) => http.get('http://127.0.0.1:' + PORT + u, (r) => { let b = ''; r.setEncoding('utf8'); r.on('data', (c) => (b += c)); r.on('end', () => res([r.statusCode, b])); }).on('error', () => res([0, ''])));
(async () => {
  const [s0] = await get('/');
  if (!s0) { ok(false, 'a server answers on port ' + PORT + ' (node tools/perf/ghserve.js ' + PORT + ' .)'); }
  else {
    const sample = ['pantherophis-guttatus', 'ophiophagus-hannah', 'eunectes-murinus', 'oxyuranus-microlepidotus', 'python-regius', 'bothrops-pauloensis']
      .map((id) => pages[id]).filter(Boolean);
    const lim = Object.values(pages).filter((p) => p.noads).slice(0, 4);
    for (const p of sample.concat(lim)) {
      const [st, body] = await get('/' + p.s.page + '.html');
      ok(st === 200 && body.includes('<title>') && unesc(body.match(/<title>([^<]*)/)[1]) === p.title && body.includes('<h1'), 'HTTP 200 /' + p.s.page + ' - "' + p.title + '"');
    }
    const [st404] = await get('/species/no-such-snake-xyz.html');
    ok(st404 === 404, 'a missing species page answers 404 (' + st404 + ')');
    const [sts, sm] = await get('/sitemap.xml');
    ok(sts === 200 && /<sitemapindex/.test(sm), 'sitemap.xml served (200)');
  }
  console.log('\nseo-species-p24: ' + passes + ' passed, ' + fails + ' failed');
})();
