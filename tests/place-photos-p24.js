// (p24, updated p25) Eduardo, 24 Dec: "snakes pages of states countries whatver should always have a photo of the place."
// p25 (owner decision 25 Dec): the photos are hot-linked from Wikimedia's own thumbnail CDN (thumb.wikimedia.org / upload.wikimedia.org), not stored
// in the repository - see docs/quality/place-photos-plan-p25.md.
// Run: python3 build-site.py, serve the repo (node tools/perf/ghserve.js $PORT .), then
//   PORT=<port> [PL_IMG_DIR=<dir of review copies named <sha1(file)[:12]>.jpg>] node tests/place-photos-p24.js [screenshot-dir]
// The browser never contacts Wikimedia: Wikimedia image requests are answered from PL_IMG_DIR (copies downloaded with the
// project's User-Agent by tools/place_photos.py thumbs) or, without one, with a small generated test picture.
// Checked:
//   * every place page in sitemap-places.xml AND every page in species/country, species/region, species/city has a hero photo
//     (figure.pl-hero): an <img> on Wikimedia's servers whose srcset uses only Wikimedia's standard thumbnail widths
//     (500/960/1280, https://w.wiki/GHai; thumbs on thumb.wikimedia.org, as the Commons API returns them) or the original, width/height (5:2), sizes, loading="lazy", an onerror fallback,
//     a non-empty alt, and a credit line: author, licence (public domain / CC0 / CC BY / CC BY-SA only), file page on Commons
//   * a page whose photo is of the broader place it belongs to says so ("Photo: <place>") and the alt says so too
//   * data/place-photos.json: every entry has author, free licence, Commons source, Wikidata ID, original URL and size;
//     no map/flag/emblem file names; no file in data/place-photos-rejected.json; no place photo files in the repository
//   * species/photo-credits.html lists every place photo file (author, licence, Commons link)
//   * in a real browser, on a sample of pages at 360, 390 and 1366 px: the photo loads, its box has the same height before and
//     after the photo arrives (no layout shift), the page does not scroll sideways, nothing overlaps a button; with
//     Wikimedia unreachable the figure is removed (no broken-image icon)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 9701, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null, IMGDIR = process.env.PL_IMG_DIR || null;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { console.log('FAIL ' + m); fails++; process.exitCode = 1; } };
const say = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const FREE = /^(public domain|pd\b|pd-|cc0|cc by(-sa)? \d(\.\d)?( [a-z]{2,5})?$|cc by(-sa)?$)/i;
const BAD = /map|flag|coat[ _-]?of[ _-]?arms|emblem|wappen|seal\b|logo|locator|location|diagram/i;
const THUMB = /^https:\/\/(?:thumb\.wikimedia\.org\/wikipedia\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+\/(\d+)px-[^/]+|upload\.wikimedia\.org\/wikipedia\/commons\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+())$/;
const STEPS = new Set([500, 960, 1280]);

// ---- every page, from the files ----------------------------------------------------------------------
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/place-photos.json'), 'utf8'));
const sm = fs.readFileSync(path.join(ROOT, 'sitemap-places.xml'), 'utf8');
const smPages = [...sm.matchAll(/<loc>https:\/\/snakelist\.com\/(species\/(country|region|city)\/[^<]+)<\/loc>/g)].map(m => m[1]);
say(smPages.length > 2000, 'sitemap-places.xml lists ' + smPages.length + ' place pages');
const all = new Set(smPages);
for (const k of ['country', 'region', 'city'])
  for (const f of fs.readdirSync(path.join(ROOT, 'species', k))) if (f.endsWith('.html')) all.add('species/' + k + '/' + f.slice(0, -5));
let n = 0, own = 0, fb = 0, bad = 0;
const files = new Set();
for (const u of all) {
  const f = path.join(ROOT, u + '.html');
  if (!fs.existsSync(f)) { ok(false, u + ': page file missing'); bad++; continue; }
  const s = fs.readFileSync(f, 'utf8');
  const fig = (s.match(/<figure class="pl-hero[^"]*">[\s\S]*?<\/figure>/) || [''])[0];
  n++;
  if (!fig) { ok(false, u + ': no place photo'); bad++; continue; }
  const img = fig.match(/<img src="([^"]+)" srcset="([^"]+)" sizes="([^"]+)" width="(\d+)" height="(\d+)" alt="([^"]*)" loading="lazy" decoding="async" onerror="[^"]+">/);
  if (!img) { ok(false, u + ': photo markup incomplete'); bad++; continue; }
  const cands = img[2].split(', ').map(x => x.split(' '));
  let good = THUMB.test(img[1].replace(/&amp;/g, '&')) && cands.length >= 1;
  for (const [url, w] of cands) { const m = url.replace(/&amp;/g, '&').match(THUMB); if (!m || (m[1] && !STEPS.has(+m[1])) || (m[1] && +m[1] + 'w' !== w)) good = false; }
  ok(good, u + ': photo is a Wikimedia thumbnail at standard widths only: ' + img[2].slice(0, 200));
  ok(img[6].length > 10, u + ': alt text');
  ok(+img[4] * 2 === +img[5] * 5, u + ': width/height 5:2');
  const cap = (fig.match(/<figcaption>([\s\S]*?)<\/figcaption>/) || [])[1] || '';
  const src = (cap.match(/href="(https:\/\/commons\.wikimedia\.org\/wiki\/File:[^"]+)"/) || [])[1];
  ok(!!src, u + ': link to the file page on Wikimedia Commons');
  if (src) files.add(src);
  const lic = cap.replace(/<[^>]+>/g, '').replace(/&middot;/g, '·').split(' · ').map(t => t.trim());
  ok(/(Public domain|CC0|CC BY)/i.test(cap.replace(/<[^>]+>/g, '')), u + ': licence in the credit line');
  ok(lic.length >= 4 && lic[1].length > 0, u + ': author in the credit line');
  if (/rel="license/.test(cap)) ok(/href="https?:\/\/(web\.archive\.org\/web\/\d+\/https?:\/\/)?creativecommons\.org\//.test(cap), u + ': licence linked to its deed');
  if (/pl-fb/.test(fig)) { fb++; ok(/Photo: /.test(cap) && /no photo of .+ itself was found/.test(img[6]), u + ': fallback photo labelled with the place it shows'); }
  else own++;
}
say(bad === 0, 'every one of ' + n + ' place pages has a complete place photo (' + own + ' own, ' + fb + ' of the broader place), ' + files.size + ' different files');
let dbad = 0;
const rejPath = path.join(ROOT, 'data/place-photos-rejected.json');
const rej = new Set(fs.existsSync(rejPath) ? Object.keys(JSON.parse(fs.readFileSync(rejPath, 'utf8')).files) : []);
for (const [k, e] of Object.entries(data)) {
  const good = e.author && e.licence && FREE.test(e.licence.trim()) && !/\b(NC|ND)\b/.test(e.licence) && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(e.source) && /^Q\d+$/.test(e.qid) &&
    !BAD.test(e.commons.replace(/^File:/, '')) && /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+$/.test(e.src) && e.ow > 0 && e.oh > 0 && !rej.has(e.commons.replace(/^File:/, ''));
  if (!good) { dbad++; ok(false, 'data/place-photos.json ' + k + ': incomplete, rejected or not a free licence (' + e.licence + ')'); }
}
say(dbad === 0, 'data/place-photos.json: ' + Object.keys(data).length + ' entries, each with author, free licence, Commons source, Wikidata ID and original; no map/flag/emblem or rejected files (' + rej.size + ' rejected)');
const pdir = path.join(ROOT, 'species-photos/place');
say(!fs.existsSync(pdir) || fs.readdirSync(pdir).length === 0, 'no place photo files stored in the repository (hot-linked)');
const credits = fs.readFileSync(path.join(ROOT, 'species/photo-credits.html'), 'utf8');
const cfig = (credits.match(/<table class="pc" id="pc-p">[\s\S]*?<\/table>/) || [''])[0];
const missing = [...files].filter(s => cfig.indexOf('href="' + s + '"') < 0);
say(cfig && missing.length === 0, 'photo-credits.html lists every place photo file (' + files.size + '), missing: ' + missing.slice(0, 3).join(' '));

// ---- in a browser -------------------------------------------------------------------------------------
const SAMPLE = ['species/country/portugal', 'species/country/georgia', 'species/region/us-georgia', 'species/country/brazil',
  'species/country/australia', 'species/region/br-para', 'species/region/pt-porto', 'species/city/pt-porto', 'species/city/cr-san-jose',
  'species/city/us-san-jose', 'species/region/ae-emirate-of-abu-dhabi', 'species/country/united-states', 'species/region/in-kerala',
  'species/city/br-sao-paulo'].filter(u => fs.existsSync(path.join(ROOT, u + '.html')));
const fbs = [...all].filter(u => { const s = fs.readFileSync(path.join(ROOT, u + '.html'), 'utf8'); return /pl-hero pl-fb/.test(s); });
SAMPLE.push(...fbs.slice(0, 3));
// a review copy for a Wikimedia URL (by the file name), else a generated test picture (an SVG gradient, 1200x480)
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const TEST_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="480"><defs><linearGradient id="g"><stop offset="0" stop-color="#4a7a52"/><stop offset="1" stop-color="#9cc3d9"/></linearGradient></defs><rect width="1200" height="480" fill="url(#g)"/></svg>';
function answer(url) {
  let name = url.split('/').pop(); name = decodeURIComponent(name.replace(/^\d+px-/, '')).replace(/_/g, ' ');
  for (const d of [IMGDIR && path.join(IMGDIR, '..', 'hires'), IMGDIR]) {
    if (!d) continue;
    const p = path.join(d, sha(name) + '.jpg');
    if (fs.existsSync(p)) return { status: 200, contentType: 'image/jpeg', body: fs.readFileSync(p) };
  }
  return { status: 200, contentType: 'image/svg+xml', body: TEST_SVG };
}
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[1366, 900], [390, 844], [360, 740]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 });
    const p = await ctx.newPage();
    let delay = 0;
    await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, async r => {
      const u = r.request().url();
      if (/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(u)) { if (delay) await new Promise(z => setTimeout(z, delay)); return r.fulfill(answer(u)); }
      return r.abort();
    });
    let sbad = 0;
    for (const u of SAMPLE) {
      delay = 1500;
      await p.goto(BASE + u + '.html', { waitUntil: 'domcontentloaded' });
      const before = await p.evaluate(() => { const i = document.querySelector('.pl-hero img'); return i ? Math.round(i.getBoundingClientRect().height) : -1; });
      await p.waitForFunction(() => { const i = document.querySelector('.pl-hero img'); return !i || (i.complete && i.naturalWidth > 0); }, null, { timeout: 15000 }).catch(() => {});
      const r = await p.evaluate(() => {
        const fig = document.querySelector('.pl-hero'), img = fig && fig.querySelector('img');
        if (!fig) return { none: true };
        const fr = fig.getBoundingClientRect();
        const over = [...document.querySelectorAll('button, a.cy-btn, .sl-cb, input, select, .cy-top a, nav a')].filter(el => {
          if (fig.contains(el)) return false;
          const q = el.getBoundingClientRect(); if (!q.width || !q.height) return false;
          return q.left < fr.right - 1 && q.right > fr.left + 1 && q.top < fr.bottom - 1 && q.bottom > fr.top + 1;
        }).map(el => el.textContent.trim().slice(0, 30));
        const cap = fig.querySelector('figcaption').getBoundingClientRect();
        return { loaded: img.complete && img.naturalWidth > 0, cur: img.currentSrc, sw: document.documentElement.scrollWidth, iw: innerWidth,
          over, imgh: Math.round(img.getBoundingClientRect().height), capin: cap.right <= fr.right + 1 && cap.left >= fr.left - 1 };
      });
      const tag = u + ' @' + w;
      if (r.none) { ok(false, tag + ': no photo'); sbad++; continue; }
      const good = r.loaded && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(r.cur) && r.sw <= r.iw && r.over.length === 0 && r.capin && r.imgh > 100 && Math.abs(before - r.imgh) <= 1;
      if (!good) { sbad++; ok(false, tag + ': ' + JSON.stringify(Object.assign({ before }, r))); }
      if (SHOTS && (w === 1366 || w === 390)) await p.screenshot({ path: path.join(SHOTS, 'test-' + u.replace(/^species\//, '').replace(/\//g, '_') + '-' + w + '.png') });
    }
    say(sbad === 0, w + ' px: ' + SAMPLE.length + ' pages - photo loads from the Wikimedia URL, same box height before/after loading (no layout shift), no sideways scroll, no overlap with buttons, caption inside');
    await ctx.close();
    // Wikimedia unreachable (a fresh browser context, nothing cached): the figure goes away, no broken image
    const ctx2 = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 });
    const p2 = await ctx2.newPage();
    await p2.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
    let gone = 0;
    for (const u of SAMPLE.slice(0, 4)) {
      await p2.goto(BASE + u + '.html', { waitUntil: 'load' });
      await p2.waitForFunction(() => !document.querySelector('.pl-hero'), null, { timeout: 5000 }).catch(() => {});
      const r = await p2.evaluate(() => ({ fig: !!document.querySelector('.pl-hero'), h1: !!document.querySelector('h1'), sw: document.documentElement.scrollWidth, iw: innerWidth }));
      if (!r.fig && r.h1 && r.sw <= r.iw) gone++; else ok(false, u + ' @' + w + ' offline: ' + JSON.stringify(r));
    }
    say(gone === 4, w + ' px: with Wikimedia unreachable the photo figure is removed on 4/4 pages (no broken image)');
    await ctx2.close();
  }
  await b.close();
  console.log((fails ? 'FAILED ' : 'ALL PASSED ') + '(' + passes + ' checks passed, ' + fails + ' failed)');
})();
