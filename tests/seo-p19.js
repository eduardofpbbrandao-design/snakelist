// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/seo-p19.js            (SAMPLE=<n> random sitemap URLs fetched, default 400)
// Google indexing of the generated site (docs/quality/seo-audit-p19.md):
//  * sitemap.xml is a valid sitemap index; every child is valid XML, < 50,000 URLs, no URL twice, lastmod YYYY-MM-DD and not
//    in the future; the kinds are right (living species / extinct species / families+genera / places / other pages);
//  * every sitemap URL is a page that exists; a sample (plus every non-species page) is fetched from the local server: 200,
//    canonical = its own URL, no noindex, no meta refresh;
//  * ALL species pages: unique titles and descriptions, JSON-LD that parses, a BreadcrumbList that matches the visible
//    breadcrumb, no logo as the snake's picture; noindex only on redirect stubs and the documented thin pages (no photo, no
//    reviewed account), which are never in the sitemap; every stub (old / scientific-name address) is noindex, canonical +
//    refresh to a real species page (no chains);
//  * home: WebSite + Organization JSON-LD; robots.txt names the sitemap index and keeps only the developer files out.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 9501, BASE = 'http://127.0.0.1:' + PORT + '/', SITE = 'https://snakelist.com/';
const SAMPLE = +(process.env.SAMPLE || 400);
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const attr = (t, re) => { const m = re.exec(t); return m ? m[1] : null; };
const head = (t) => t.slice(0, Math.max(0, t.indexOf('</head>')) || 30000);
const unesc = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const fileOf = (u) => { let r = u.slice(SITE.length) || 'index.html'; if (r.endsWith('/')) r += 'index.html'; else if (!r.endsWith('.html')) r += '.html'; return r; };

(async () => {
  // ------------------------------------------------------------ sitemap index + children
  const xmlOk = (f) => { try { execFileSync('python3', ['-I', '-c', 'import sys,xml.etree.ElementTree as E;E.parse(sys.argv[1])', path.join(ROOT, f)]); return true; } catch (e) { return false; } };
  const idx = rd('sitemap.xml');
  ok(/<sitemapindex xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/.test(idx) && xmlOk('sitemap.xml'), 'sitemap.xml is a valid sitemap index');
  const kids = [...idx.matchAll(/<sitemap><loc>https:\/\/snakelist\.com\/(sitemap-([a-z]+)\.xml)<\/loc><lastmod>(\d{4}-\d\d-\d\d)<\/lastmod><\/sitemap>/g)].map((m) => ({ f: m[1], kind: m[2], lm: m[3] }));
  ok(['pages', 'species', 'extinct', 'families', 'genera', 'categories', 'places'].every((k) => kids.some((x) => x.kind === k)), 'index names the pages, species, extinct, families, genera, categories and places sitemaps (' + kids.map((x) => x.f).join(', ') + ')');
  const today = new Date().toISOString().slice(0, 10);
  const all = [], kindOf = {};
  for (const k of kids) {
    const t = rd(k.f), rows = [...t.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)];
    ok(xmlOk(k.f) && /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/.test(t), k.f + ' is valid XML (' + rows.length + ' URLs)');
    ok(rows.length > 0 && rows.length < 50000 && t.length < 50 * 1024 * 1024, k.f + ' is under the 50,000 URL / 50 MB limit');
    ok(rows.every((r) => /^\d{4}-\d\d-\d\d$/.test(r[2]) && r[2] <= today), k.f + ': every lastmod is a date, none in the future');
    ok(k.lm === rows.map((r) => r[2]).sort().pop(), k.f + ': its lastmod in the index is its newest page date (' + k.lm + ')');
    for (const r of rows) { all.push(r[1]); kindOf[r[1]] = k.kind; }
  }
  ok(all.length === new Set(all).size, 'no URL is listed twice across the sitemaps (' + all.length + ' URLs)');
  ok(all.every((u) => u.startsWith(SITE)), 'every sitemap URL is https://snakelist.com/...');
  const missingFile = all.filter((u) => !fs.existsSync(path.join(ROOT, fileOf(u))));
  ok(!missingFile.length, 'every sitemap URL is a file in the site ' + missingFile.slice(0, 5).join(' '));
  const wrongKind = all.filter((u) => {
    const r = u.slice(SITE.length), k = kindOf[u];
    if (/^species\/family\//.test(r)) return k !== 'families';
    if (/^species\/genus\//.test(r)) return k !== 'genera';  // D24-SEOPAGES: genera have their own sitemap
    if (/^species\/category\//.test(r)) return k !== 'categories';  // D24-SEOPAGES
    if (/^species\/(country|region|city)\//.test(r)) return k !== 'places';
    if (/^species\/[^/]+$/.test(r) && r !== 'species/photo-credits.html' && r !== 'species/recently-described') {  // (seo-species-p24: a list page, in sitemap-pages)
      const t = rd(fileOf(u)).slice(0, 120000), gone = /<p class="sp-fossil-flag">/.test(t);
      return gone !== (k === 'extinct') || (!gone && k !== 'species');
    }
    return k !== 'pages';
  });
  ok(!wrongKind.length, 'each URL is in the right sitemap (extinct = pages flagged extinct / fossil) ' + wrongKind.slice(0, 5).join(' '));

  // ------------------------------------------------------------ fetched from the server: a sample + every non-species page
  const rnd = (() => { let s = 19; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const pool = all.slice(), pick = new Set(all.filter((u) => kindOf[u] === 'pages'));
  while (pick.size < Math.min(all.length, SAMPLE + 10) && pool.length) pick.add(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  const bad = [];
  const list = [...pick];
  for (let i = 0; i < list.length; i += 8) {
    await Promise.all(list.slice(i, i + 8).map(async (u) => {
      const r = await fetch(BASE + fileOf(u)).catch(() => null);
      if (!r || r.status !== 200) { bad.push(u + ' status ' + (r && r.status)); return; }
      const h = head(await r.text()), canon = attr(h, /<link rel="canonical" href="([^"]*)"/), rob = attr(h, /<meta name="robots" content="([^"]*)"/) || '';
      if (canon !== u) bad.push(u + ' canonical ' + canon);
      if (/noindex/.test(rob)) bad.push(u + ' noindex');
      if (/http-equiv="refresh"/.test(h)) bad.push(u + ' refresh');
    }));
  }
  ok(!bad.length, list.length + ' sitemap URLs fetched: 200, canonical = own URL, indexable, no refresh ' + bad.slice(0, 6).join(' | '));

  // ------------------------------------------------------------ every species page
  const SP = path.join(ROOT, 'species'), pages = [], stubs = [];
  for (const f of fs.readdirSync(SP)) {
    if (!f.endsWith('.html') || f === 'index.html' || f === 'photo-credits.html' || f === 'recently-described.html') continue;  // (list pages, checked below)
    const t = fs.readFileSync(path.join(SP, f), 'utf8');
    (/http-equiv="refresh"/.test(t.slice(0, 1500)) ? stubs : pages).push([f, t]);
  }
  const smSet = new Set(all), urlOf = (f) => SITE + 'species/' + f.replace(/\.html$/, '');
  const seen = { t: {}, d: {} }, e = { ld: [], crumb: [], logo: [], noidxPhoto: [], noidxSm: [], idxMissing: [], canon: [] };
  let thin = 0, imgMeta = 0, withPhoto = 0;
  for (const [f, t] of pages) {
    const h = head(t), title = attr(h, /<title>([^<]*)<\/title>/), desc = attr(h, /<meta name="description" content="([^"]*)"/);
    (seen.t[title] = seen.t[title] || []).push(f); (seen.d[desc] = seen.d[desc] || []).push(f);
    if (attr(h, /<link rel="canonical" href="([^"]*)"/) !== urlOf(f)) e.canon.push(f);
    const noidx = /<meta name="robots" content="noindex/.test(h), photo = /<figure class="sp-photo fg-ph/.test(t);
    if (noidx) { thin++; if (photo) e.noidxPhoto.push(f); if (smSet.has(urlOf(f))) e.noidxSm.push(f); } else if (!smSet.has(urlOf(f))) e.idxMissing.push(f);
    let lds = [];
    try { lds = [...t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => [].concat(JSON.parse(m[1]))); } catch (x) { e.ld.push(f + ' ' + x.message); continue; }
    if (!lds.length) e.ld.push(f + ' none');
    const bc = lds.find((x) => x['@type'] === 'BreadcrumbList'), nav = /<nav class="sp-crumbs"[^>]*>([\s\S]*?)<\/nav>/.exec(t);
    const vis = nav ? nav[1].split('&rsaquo;').map((s) => unesc(s.replace(/<[^>]+>/g, '').trim())) : [];
    if (!bc || JSON.stringify(bc.itemListElement.map((x) => x.name)) !== JSON.stringify(vis) || bc.itemListElement.some((x, i) => x.position !== i + 1)) e.crumb.push(f + ' ' + JSON.stringify(vis));
    if (lds.some((x) => (x['@type'] === 'Taxon' || x['@type'] === '3DModel') && /snakelist-logo/.test(x.image || ''))) e.logo.push(f);
    const wp = lds.find((x) => x['@type'] === 'WebPage');
    if (photo) withPhoto++;
    if (wp && wp.primaryImageOfPage && wp.primaryImageOfPage.contentUrl && wp.primaryImageOfPage.license && t.includes('src="' + wp.primaryImageOfPage.contentUrl + '"')) imgMeta++;
  }
  const dups = (o) => Object.entries(o).filter(([, v]) => v.length > 1);
  ok(pages.length > 4000, 'species pages: ' + pages.length + ', redirect stubs: ' + stubs.length);
  ok(!dups(seen.t).length && !seen.t.null, 'every species page has its own <title> ' + dups(seen.t).slice(0, 3).map(([k, v]) => k + ': ' + v.join('+')).join(' | '));
  ok(!dups(seen.d).length && !seen.d.null, 'every species page has its own meta description ' + dups(seen.d).slice(0, 3).map(([, v]) => v.join('+')).join(' | '));
  ok(!e.canon.length, 'every species page is canonical to its own extension-less URL ' + e.canon.slice(0, 5).join(' '));
  ok(!e.ld.length, 'JSON-LD parses on every species page ' + e.ld.slice(0, 5).join(' | '));
  { // seo-species-p24: the Recently described list page - its BreadcrumbList = its visible breadcrumb
    const t = rd('species/recently-described.html'), nav = /<nav class="sp-crumbs"[^>]*>([\s\S]*?)<\/nav>/.exec(t);
    const vis = nav ? nav[1].split('&rsaquo;').map((s) => unesc(s.replace(/<[^>]+>/g, '').trim())) : [];
    let bc = null; try { bc = [...t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => [].concat(JSON.parse(m[1]))).find((x) => x['@type'] === 'BreadcrumbList'); } catch (x) { bc = null; }
    ok(bc && JSON.stringify(bc.itemListElement.map((x) => x.name)) === JSON.stringify(vis) && vis.length === 3, 'Recently described: BreadcrumbList = the visible breadcrumb ' + JSON.stringify(vis));
  }
  ok(!e.crumb.length, 'BreadcrumbList = the visible breadcrumb (SnakeList > All species > family > genus > species) ' + e.crumb.slice(0, 3).join(' | '));
  ok(!e.logo.length, 'no Taxon / 3DModel uses the SnakeList logo as the snake\'s picture ' + e.logo.slice(0, 5).join(' '));
  ok(imgMeta === withPhoto - pages.filter(([, t]) => /<figure class="sp-photo fg-ph/.test(t) && !/rel="license/.test(t)).length && imgMeta > 1500,
    'image licence metadata (contentUrl = the hero photo\'s src + license) on every page whose photo has a licence: ' + imgMeta + ' of ' + withPhoto + ' photos');
  ok(!e.noidxPhoto.length, 'noindex only on thin pages: no page with a photo is noindex ' + e.noidxPhoto.slice(0, 5).join(' '));
  ok(!e.noidxSm.length && !e.idxMissing.length, 'thin (noindex) pages are out of the sitemap, every indexable species page is in it ' + e.noidxSm.concat(e.idxMissing).slice(0, 5).join(' '));
  console.log('INFO species pages kept out of search as thin (no photo, no reviewed account): ' + thin + ' of ' + pages.length);
  const pageSet = new Set(pages.map(([f]) => f.replace(/\.html$/, '')));
  const badStub = stubs.filter(([f, t]) => {
    const tgt = attr(t, /http-equiv="refresh" content="0; url=([^"]+)"/), canon = attr(t, /<link rel="canonical" href="([^"]*)"/);
    if (!/<meta name="robots" content="noindex">/.test(t)) return true;
    if (tgt === '../' || tgt === './') return canon !== SITE + 'species/';
    return !pageSet.has(tgt) || canon !== SITE + 'species/' + tgt || smSet.has(urlOf(f));
  });
  ok(!badStub.length, stubs.length + ' old / scientific-name addresses: noindex stubs, canonical + refresh to an existing species page (no chains), none in the sitemap ' + badStub.slice(0, 5).map(([f]) => f).join(' '));
  ok(!pages.some(([, t]) => t.includes('href="#ecology"') && !t.includes('id="ecology"')), 'no species page links to a missing #ecology section');

  // ------------------------------------------------------------ home + robots
  const home = head(rd('index.html'));
  let types = [];
  try { types = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => [].concat(JSON.parse(m[1]))).map((x) => x['@type']); } catch (x) { types = ['PARSE ERROR ' + x.message]; }
  ok(['WebSite', 'Organization', 'WebApplication'].every((k) => types.includes(k)), 'home JSON-LD parses: ' + types.join(', '));
  ok(attr(home, /<link rel="canonical" href="([^"]*)"/) === SITE && !/name="robots" content="noindex/.test(home), 'home: canonical https://snakelist.com/, indexable');
  const rob = rd('robots.txt');
  ok(/Sitemap: https:\/\/snakelist\.com\/sitemap\.xml\n/.test(rob) && /User-agent: \*\nAllow: \//.test(rob), 'robots.txt allows crawling and names the sitemap index');
  const dis = [...new Set([...rob.matchAll(/Disallow: (\S+)/g)].map((m) => m[1]))];
  // seo-species-p24: robots.txt also keeps the project notes (CLAUDE.md, SETUP.md, the checklists), docs/, tests/, firebase/ and
  // the raw taxonomy data out of crawling. Those files are still public on GitHub Pages (robots.txt does not hide them); whether to
  // remove them from the site is the owner's decision, so the test checks that nothing public-facing is disallowed instead.
  const PUBLIC = ['/', '/species/', '/about-snakes/', '/about.html', '/about-snakelist.html', '/install.html', '/privacy.html', '/terms.html', '/support/', '/species-photos/', '/sitemap.xml', '/index.html'];
  const DEV = /^\/(design|tools|tests|docs|firebase|data\/taxonomy|data\/fossil-catalog)\/$|^\/(snakelist-synced\.html|CLAUDE\.md|SETUP\.md|SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST\.md|SNAKELIST_MASTER_CHECKLIST\.md|VIDEO_CHECKLIST\.md)$/;
  ok(dis.every((d) => DEV.test(d)) && ['/design/', '/snakelist-synced.html', '/tools/'].every((d) => dis.includes(d)) && !PUBLIC.some((u) => dis.some((d) => u === d || (d.endsWith('/') && u.startsWith(d)))),
    'robots.txt keeps out only the app source, developer folders and project notes - no public page: ' + dis.join(' '));
  ok(!all.some((u) => dis.some((d) => u.slice(SITE.length - 1).startsWith(d))), 'no sitemap URL is disallowed in robots.txt');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
