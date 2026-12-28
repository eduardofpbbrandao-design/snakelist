// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/licence-photos.js [screenshot-dir] [before|after]
// Photo licences (Dec 2026): iNaturalist photos only when their licence is CC0 or CC BY (or a recorded permission);
// every shown photo carries a compact credit (creator · source · licence + version linked to its deed · modification);
// a hidden photo falls back to the "No openly licensed photo yet" placeholder (or a live CC0 / CC BY photo);
// in the iNaturalist feed an observation that is not CC0 / CC BY shows only minimal facts, and obscured / private
// positions never show precise coordinates. iNaturalist is MOCKED with tests/fixtures/inat-licence.json (made-up people).
// With "before" it only takes the screenshots (the checks are expected to fail on the old build).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/', ROOT = path.join(__dirname, '..');
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TAG = process.argv[3] || 'after';
const FIX = require(path.join(__dirname, 'fixtures', 'inat-licence.json')).results;
const TILE = fs.readFileSync(path.join(ROOT, 'species-photos', 't', '20-11.webp'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; if (TAG !== 'before') process.exitCode = 1; } };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, TAG + '-' + n + '.jpg'), type: 'jpeg', quality: 78 }); };

async function ctxFor(b, vp) {
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    localStorage.setItem('sl-xphoto-v', '99'); // (no live photo lookups in the grid: the placeholder must show)
  });
  return ctx;
}
async function page(ctx, opts) {
  opts = opts || {};
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.outside = [];
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url(); p.outside.push(u);
    const J = (o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    // photos (iNaturalist's open data / static servers): any snake tile, so the screenshots show a photo
    if (/(inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org)\/photos\//.test(u)) return r.fulfill({ status: 200, contentType: 'image/webp', body: TILE });
    if (/api\.inaturalist\.org\/v[12]\/observations\?/.test(u) && !opts.noInat) return J({ total_results: FIX.length, results: FIX });
    return r.abort();
  });
  return p;
}
async function app(p) {
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
}

(async () => {
  const b = await chromium.launch();
  for (const vp of [{ width: 1366, height: 900, n: 'desk' }, { width: 390, height: 844, n: 'phone' }]) {
    const ctx = await ctxFor(b, vp);
    // ---- 1. a species page with an allowed (CC BY) photo: the credit under it
    let p = await page(ctx, { noInat: true });
    await p.goto(BASE + 'species/common-death-adder-acanthophis-antarcticus.html', { waitUntil: 'load' });
    await p.waitForTimeout(600);
    const cap = await p.evaluate(() => { const f = document.querySelector('.sp-photo figcaption'); return f ? { t: f.textContent.replace(/\s+/g, ' ').trim(), links: [].map.call(f.querySelectorAll('a'), (a) => a.href) } : null; });
    console.log('  species credit:', cap && cap.t);
    ok(cap && /^Photo: Nathan Ruser · iNaturalist · CC BY 4\.0 · Cropped/.test(cap.t), vp.n + ': species page credit reads "Photo: <creator> · iNaturalist · CC BY 4.0 · Cropped"');
    ok(cap && cap.links.indexOf('https://creativecommons.org/licenses/by/4.0/') >= 0 && cap.links.some((h) => /inaturalist\.org\/photos\/476691911/.test(h)), vp.n + ': the credit links the licence deed and the iNaturalist source');
    ok(cap && !/©\s*SnakeList|by SnakeList/i.test(cap.t), vp.n + ': no ownership claim by SnakeList in the credit');
    await p.evaluate(() => { const f = document.querySelector('.sp-photo'); if (f) f.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(300);
    await shot(p, vp.n + '-species-credit');
    // ---- 2. a species page whose photo is CC BY-NC on iNaturalist: hidden, the neutral placeholder instead
    await p.goto(BASE + 'species/barkly-tableland-death-adder-acanthophis-hawkei.html', { waitUntil: 'load' });
    await p.waitForTimeout(800);
    const hid = await p.evaluate(() => ({ img: !!document.querySelector('img[src*="377597102"], img[data-fb*="20-9.webp"]'), ph: (document.querySelector('.sp-nophoto') || {}).textContent || '' }));
    ok(!hid.img, vp.n + ': the CC BY-NC photo (iNaturalist photo 377597102) is not on its species page');
    ok(/No openly licensed photo yet/.test(hid.ph), vp.n + ': the placeholder says "No openly licensed photo yet"');
    await p.evaluate(() => { const f = document.querySelector('.sp-nophoto'); if (f) f.scrollIntoView({ block: 'center' }); });
    await shot(p, vp.n + '-species-hidden');
    ok(!p.errs.length, vp.n + ': species pages: no script errors ' + p.errs.join(' | '));
    await p.close();

    // ---- 3. the app: a hidden photo's card, and the photo viewer's credit for an allowed one
    p = await page(ctx, { noInat: true });
    await app(p);
    const data = await p.evaluate(() => { const D = window.SL_PHOTOS || {}; return { inItems: !!(D.items || {})['acanthophis-hawkei'], hidden: !!(D.hidden || {})['acanthophis-hawkei'], ok: !!(D.items || {})['acanthophis-antarcticus'] }; });
    ok(!data.inItems && data.hidden && data.ok, vp.n + ': the app\'s photo index keeps the CC BY-NC photo out of "items" (in "hidden"), the CC BY one in');
    await p.fill('#search', 'death adder'); await p.waitForTimeout(1200);
    await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    await p.mouse.click(5, 300); await p.waitForTimeout(400);
    const card = await p.evaluate(() => { const c = document.querySelector('#grid .card[data-id="acanthophis-hawkei"]'); if (!c) return null; c.scrollIntoView({ block: 'center' }); const st = getComputedStyle(c, '::before'); return { bg: st.backgroundImage, txt: st.content, cls: c.className }; });
    console.log('  hidden card:', JSON.stringify(card));
    ok(card && !/20-9\.webp/.test(card.bg), vp.n + ': the hidden photo is not drawn on its card');
    ok(card && /No openly licensed photo yet/.test(card.txt), vp.n + ': its card shows "No openly licensed photo yet"');
    await p.waitForTimeout(400);
    await shot(p, vp.n + '-card-hidden');
    await p.evaluate(() => window.SL_openPhoto && window.SL_openPhoto('acanthophis-antarcticus', 'Common Death Adder', 'Acanthophis antarcticus'));
    await p.waitForTimeout(700);
    const vcap = await p.evaluate(() => { const f = document.querySelector('.photo-lightbox figcaption small'); return f ? { t: f.textContent.replace(/\s+/g, ' ').trim(), links: [].map.call(f.querySelectorAll('a'), (a) => a.href) } : null; });
    console.log('  viewer credit:', vcap && vcap.t);
    ok(vcap && /Photo: Nathan Ruser · iNaturalist · CC BY 4\.0 · Cropped/.test(vcap.t) && vcap.links.indexOf('https://creativecommons.org/licenses/by/4.0/') >= 0, vp.n + ': the photo viewer credits it the same way, with the deed link');
    await shot(p, vp.n + '-viewer-credit');
    await p.keyboard.press('Escape');
    ok(!p.errs.length, vp.n + ': app: no script errors ' + p.errs.join(' | '));
    await p.close();

    // ---- 4. the iNaturalist feed (Sightings > Map) with the made-up observations
    p = await page(ctx);
    await app(p);
    await p.evaluate(() => { document.getElementById('tab-sightings').click(); });
    await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.ready, null, { timeout: 20000 });
    await p.click('#sj-tab-map');
    await p.waitForFunction(() => /recent iNaturalist observations/.test((document.getElementById('sj-inat-status') || {}).textContent || ''), null, { timeout: 20000 });
    await p.click('[data-mf="src"][data-v="inat"]'); await p.waitForTimeout(500);
    const rows = await p.evaluate(() => [].map.call(document.querySelectorAll('#sj-maplist .sj-pop-row'), (r) => ({ k: r.getAttribute('data-open'), ph: !!(r.querySelector('.sj-pop-ph') || {}).style && /url\(/.test(r.querySelector('.sj-pop-ph').style.backgroundImage), t: r.textContent })));
    const rowOf = (id) => rows.filter((r) => r.k === 'inat:' + id)[0] || {};
    ok(rowOf(8101).ph && rowOf(8102).ph && rowOf(8104).ph, vp.n + ': feed: CC BY and CC0 photos show (8101, 8102, and 8104 whose record is NC but photo CC BY)');
    ok(!rowOf(8103).ph && !rowOf(8106).ph && !rowOf(8107).ph, vp.n + ': feed: CC BY-NC, CC BY-SA and unlicensed photos are not shown (8103, 8106, 8107)');
    const sj = await p.evaluate(() => (window.SL_SJ && window.SL_SJ.inatList ? window.SL_SJ.inatList() : []).map((o) => ({ id: o.id, lat: o.lat, lng: o.lng, place: o.place, min: o.minimal })));
    const o5 = sj.filter((o) => o.id === 8105)[0] || {}, o3 = sj.filter((o) => o.id === 8103)[0] || {};
    ok(o5.lat != null && Math.abs(o5.lat * 10 - Math.round(o5.lat * 10)) < 1e-9 && Math.abs(o5.lng * 10 - Math.round(o5.lng * 10)) < 1e-9, vp.n + ': feed: the obscured observation\'s position is rounded (' + o5.lat + ', ' + o5.lng + ')');
    ok(o3.min && !/Rua das Flores/.test(o3.place || ''), vp.n + ': feed: an NC observation keeps only minimal facts (no street-level place text): "' + (o3.place || '') + '"');
    await p.click('#sj-maplist [data-open="inat:8101"]'); await p.waitForSelector('.sj-det');
    const d1 = await p.evaluate(() => { const d = document.querySelector('.sj-det'); return { t: d.textContent.replace(/\s+/g, ' '), links: [].map.call(d.querySelectorAll('a'), (a) => a.href) }; });
    console.log('  feed credit:', (/Photo: [^·]+· iNaturalist · [^·]+(· \w+)?/.exec(d1.t) || [''])[0]);
    ok(/Photo: Jane Doe · iNaturalist · CC BY 4\.0 · Cropped/.test(d1.t) && d1.links.indexOf('https://creativecommons.org/licenses/by/4.0/') >= 0 && d1.links.indexOf('https://www.inaturalist.org/observations/8101') >= 0, vp.n + ': feed item: compact credit with the deed link, and the link back to iNaturalist');
    await shot(p, vp.n + '-feed-credit');
    await p.evaluate(() => { const x = document.querySelector('.sj-sheet-wrap [data-close]'); if (x) x.click(); });
    await p.waitForTimeout(300);
    await p.click('#sj-maplist [data-open="inat:8103"]'); await p.waitForSelector('.sj-det');
    const d3 = await p.evaluate(() => { const d = document.querySelector('.sj-det'); return { t: d.textContent.replace(/\s+/g, ' '), bg: (d.querySelector('.sj-det-ph') || {}).style ? d.querySelector('.sj-det-ph').style.backgroundImage : '', links: [].map.call(d.querySelectorAll('a'), (a) => a.href) }; });
    ok(!/url\(/.test(d3.bg) && !/SECRET-NOTE/.test(d3.t) && d3.links.indexOf('https://www.inaturalist.org/observations/8103') >= 0, vp.n + ': feed item with an NC photo + NC record: no photo, no notes, still links to iNaturalist');
    await shot(p, vp.n + '-feed-hidden');
    await p.evaluate(() => { const x = document.querySelector('.sj-sheet-wrap [data-close]'); if (x) x.click(); });
    await p.waitForTimeout(300);
    await p.click('#sj-maplist [data-open="inat:8105"]'); await p.waitForSelector('.sj-det');
    const d5 = await p.evaluate(() => document.querySelector('.sj-det').textContent);
    ok(!/38\.57123|7\.91234/.test(d5), vp.n + ': the obscured observation never shows its coordinates precisely');
    ok(!p.errs.length, vp.n + ': feed: no script errors ' + p.errs.join(' | '));
    await p.close();
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' check(s) failed' : 'all checks passed');
})().catch((e) => { console.error(e); process.exit(2); });
