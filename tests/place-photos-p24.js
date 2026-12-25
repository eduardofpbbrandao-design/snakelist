// (p24) Eduardo, 24 Dec: "snakes pages of states countries whatver should always have a photo of the place."
// Run: python3 build-site.py, serve the repo (node tools/perf/ghserve.js $PORT .), then
//   PORT=<port> node tests/place-photos-p24.js [screenshot-dir]
// Checked:
//   * every place page in sitemap-places.xml AND every page in species/country, species/region, species/city has a hero photo
//     (figure.pl-hero) whose desktop and phone files exist, within the size budget (desktop <= 120 KB, phone <= 45 KB),
//     with width/height, a non-empty alt, and a credit line: author, licence (public domain / CC0 / CC BY / CC BY-SA only)
//     and a link to the file's page on Wikimedia Commons
//   * a page whose photo is of the broader place it belongs to says so ("Photo: <place>") and the alt says so too
//   * data/place-photos.json: every entry has author, licence, source, Wikidata ID; no map/flag/emblem file names
//   * in a real browser, on a sample of pages (ambiguous names included) at 360, 390 and 1366 px: the photo loads, the page
//     does not scroll sideways, the photo and its caption do not overlap any button, link button or input
const fs = require('fs'), path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 9701, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { console.log('FAIL ' + m); fails++; process.exitCode = 1; } };
const say = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const FREE = /^(public domain|pd\b|pd-|cc0|cc by(-sa)? \d(\.\d)?( [a-z]{2,5})?$|cc by(-sa)?$)/i;
const BAD = /map|flag|coat[ _-]?of[ _-]?arms|emblem|wappen|seal\b|logo|locator|location|diagram/i;

// ---- every page, from the files ----------------------------------------------------------------------
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/place-photos.json'), 'utf8'));
const sm = fs.readFileSync(path.join(ROOT, 'sitemap-places.xml'), 'utf8');
const smPages = [...sm.matchAll(/<loc>https:\/\/snakelist\.com\/(species\/(country|region|city)\/[^<]+)<\/loc>/g)].map(m => m[1]);
say(smPages.length > 2000, 'sitemap-places.xml lists ' + smPages.length + ' place pages');
const all = new Set(smPages);
for (const k of ['country', 'region', 'city'])
  for (const f of fs.readdirSync(path.join(ROOT, 'species', k))) if (f.endsWith('.html')) all.add('species/' + k + '/' + f.slice(0, -5));
let n = 0, own = 0, fb = 0, bad = 0;
const fileSize = {};
for (const u of all) {
  const f = path.join(ROOT, u + (u.endsWith('.html') ? '' : '.html'));
  if (!fs.existsSync(f)) { ok(false, u + ': page file missing'); bad++; continue; }
  const s = fs.readFileSync(f, 'utf8');
  const fig = (s.match(/<figure class="pl-hero[^"]*">[\s\S]*?<\/figure>/) || [''])[0];
  n++;
  if (!fig) { ok(false, u + ': no place photo'); bad++; continue; }
  const img = fig.match(/<img src="([^"]+)" width="(\d+)" height="(\d+)" alt="([^"]*)"/);
  const srcset = (fig.match(/srcset="([^"]+)"/) || [])[1];
  if (!img || !srcset) { ok(false, u + ': photo markup incomplete'); bad++; continue; }
  const abs = p => path.resolve(path.dirname(f), p);
  const big = abs(img[1]), small = abs(srcset);
  for (const [p, budget] of [[big, 120 * 1024], [small, 45 * 1024]]) {
    if (!fs.existsSync(p)) { ok(false, u + ': photo file missing ' + p); bad++; continue; }
    const sz = fileSize[p] || (fileSize[p] = fs.statSync(p).size);
    ok(sz <= budget, u + ': ' + path.basename(p) + ' is ' + Math.round(sz / 1024) + ' KB (budget ' + budget / 1024 + ' KB)');
  }
  ok(img[4].length > 10, u + ': alt text');
  ok(+img[2] > 0 && +img[3] > 0, u + ': width/height');
  const cap = (fig.match(/<figcaption>([\s\S]*?)<\/figcaption>/) || [])[1] || '';
  ok(/href="https:\/\/commons\.wikimedia\.org\/wiki\/File:[^"]+"/.test(cap), u + ': link to the source on Wikimedia Commons');
  const lic = cap.replace(/<[^>]+>/g, '').replace(/&middot;/g, '·').split(' · ').map(t => t.trim());
  const licText = cap.replace(/<[^>]+>/g, '');
  ok(/(Public domain|CC0|CC BY)/i.test(licText), u + ': licence in the credit line');
  ok(lic.length >= 4 && lic[1].length > 0, u + ': author in the credit line');
  if (/pl-fb/.test(fig)) { fb++; ok(/Photo: /.test(cap) && /no photo of .+ itself was found/.test(img[4]), u + ': fallback photo labelled with the place it shows'); }
  else own++;
}
say(bad === 0, 'every one of ' + n + ' place pages has a complete place photo (' + own + ' own, ' + fb + ' of the broader place)');
const totalKB = Object.values(fileSize).reduce((a, b) => a + b, 0) / 1024;
console.log('  ' + Object.keys(fileSize).length + ' image files used, ' + (totalKB / 1024).toFixed(1) + ' MB');
let dbad = 0;
for (const [k, e] of Object.entries(data)) {
  const good = e.author && e.licence && FREE.test(e.licence.trim()) && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(e.source) && /^Q\d+$/.test(e.qid) && !BAD.test(e.commons.replace(/^File:/, ''));
  if (!good) { dbad++; ok(false, 'data/place-photos.json ' + k + ': incomplete or not a free licence (' + e.licence + ')'); }
}
say(dbad === 0, 'data/place-photos.json: ' + Object.keys(data).length + ' entries, each with author, free licence, Commons source and Wikidata ID; no map/flag/emblem files');

// ---- in a browser -------------------------------------------------------------------------------------
const SAMPLE = ['species/country/portugal', 'species/country/georgia', 'species/region/us-georgia', 'species/country/brazil',
  'species/country/australia', 'species/region/br-para', 'species/region/pt-porto', 'species/city/pt-porto', 'species/city/cr-san-jose',
  'species/city/us-san-jose', 'species/region/ae-emirate-of-abu-dhabi', 'species/country/united-states', 'species/region/in-kerala',
  'species/city/br-sao-paulo'].filter(u => fs.existsSync(path.join(ROOT, u + '.html')));
const fbs = [...all].filter(u => { const s = fs.readFileSync(path.join(ROOT, u + '.html'), 'utf8'); return /pl-hero pl-fb/.test(s); });
SAMPLE.push(...fbs.slice(0, 3));
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[1366, 900], [390, 844], [360, 740]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 });
    const p = await ctx.newPage();
    await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
    let sbad = 0;
    for (const u of SAMPLE) {
      await p.goto(BASE + u + '.html', { waitUntil: 'load' });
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
          over, figw: fr.width, imgh: img.getBoundingClientRect().height, capin: cap.right <= fr.right + 1 && cap.left >= fr.left - 1 };
      });
      const tag = u + ' @' + w;
      if (r.none) { ok(false, tag + ': no photo'); sbad++; continue; }
      const good = r.loaded && r.sw <= r.iw && r.over.length === 0 && r.capin && r.imgh > 100 && (w > 700 ? !/-m\.webp$/.test(r.cur) : /-m\.webp$/.test(r.cur));
      if (!good) { sbad++; ok(false, tag + ': ' + JSON.stringify(r)); }
      if (SHOTS && (w === 1366 || w === 390)) await p.screenshot({ path: path.join(SHOTS, 'test-' + u.replace(/^species\//, '').replace(/\//g, '_') + '-' + w + '.png') });
    }
    say(sbad === 0, w + ' px: ' + SAMPLE.length + ' pages - photo loads (phone size on phones), no sideways scroll, no overlap with buttons, caption inside');
    await ctx.close();
  }
  await b.close();
  console.log((fails ? 'FAILED ' : 'ALL PASSED ') + '(' + passes + ' checks passed, ' + fails + ' failed)');
})();
