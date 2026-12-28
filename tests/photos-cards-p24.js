// photos-p24 (25 Dec 2026, docs/quality/photos-p24.md, rows D24-PHOTOS): the app's cards agree with the species pages.
// gallery-p24 gave species their first openly licensed photo on their pages; their app cards still said "No openly licensed
// photo yet". Now a species whose only verified photos are gallery photos (species-photos/gallery.json) shows the first of them on
// its card - the photo its page leads with - credited like any card photo, and the photo-credits page lists every gallery photo.
//  D data: #sl-photos-p24-cards == every living species with gallery photos and no built-in card photo, first gallery photo each;
//    #sl-gallery-p24-counts includes them (2+ photos)
//  A app desktop 1366: in the browser every such species has its card photo (SL_EXTRA_PHOTOS = that photo, SL_PHOTO_OFF false);
//    3 sample cards in the list: the photo (not the placeholder), no "Have a photo?" button, the photo count when 2+; a click
//    opens the viewer with that photo, "Photo 1 of N" (N = its gallery), credit = photographer + iNaturalist link + licence deed +
//    "all photo credits"; Next goes to photo 2 of the same snake
//  B phone 390: the card photo shows; no sideways overflow
//  C species page of a sample: leads with the same photo id as the card
//  E the photo-credits page: one row per gallery photo (count == data), each card-photo species has a row #<id> with its
//    photographer and licence; the "Find a snake or photographer" box filters the gallery rows too
//  F a card with neither (no built-in, no gallery photo) still shows the honest placeholder
// Run: python3 build-site.py, serve the repo (node tools/perf/ghserve.js <port> .), then PORT=<port> node tests/photos-cards-p24.js [shot-dir]
// Nothing outside localhost is reached except iNaturalist's open-data photo copies (every other request is aborted).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9811, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const ROOT = path.join(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

const GAL = JSON.parse(fs.readFileSync(path.join(ROOT, 'species-photos', 'gallery.json'), 'utf8')).s;
const APP = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const blk = (id) => JSON.parse(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>').exec(APP)[1]);
const PIDX = blk('photo-index'), CARDS = blk('sl-photos-p24-cards'), COUNTS = blk('sl-gallery-p24-counts');
const ITEMS = PIDX.items, HIDDEN = PIDX.hidden || {};
const realPhoto = (id) => ITEMS[id] && !/^Illustration/.test(ITEMS[id][2]);
const CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'catalog', 'catalog.json'), 'utf8')).species;
const byId = Object.fromEntries(CAT.map((c) => [c.id, c]));
const living = CAT.filter((c) => c.status === 'living').map((c) => c.id);
const WANT = living.filter((id) => !realPhoto(id) && GAL[id] && GAL[id].length);
const pageOf = (id) => {
  const f = path.join(ROOT, 'species', id + '.html'); if (!fs.existsSync(f)) return null;
  const m = /<meta http-equiv="refresh" content="0; url=([^"]+)">/.exec(fs.readFileSync(f, 'utf8').slice(0, 600));
  return 'species/' + (m ? m[1] + '.html' : id + '.html');
};
// samples: a well-known one with several photos, one with exactly one gallery photo if any, and a third
const pick = (f) => WANT.find(f);
const SAMPLES = [...new Set([pick((id) => id === 'bitis-arietans') || pick((id) => GAL[id].length >= 3), pick((id) => GAL[id].length === 1), pick((id) => GAL[id].length === 2)].filter(Boolean))];
const NONE = living.find((id) => !ITEMS[id] && HIDDEN[id] && !GAL[id] && pageOf(id));
console.log('species whose card gets its first gallery photo: ' + WANT.length + '; samples ' + SAMPLES.join(', ') + '; no photo at all: ' + NONE);

async function open(b, w, h, q) {
  const mob = w < 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => /^https:\/\/(inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org)\//.test(r.request().url()) ? r.continue() : r.abort());
  await p.addInitScript((k) => { if (sessionStorage.getItem('zz')) return; sessionStorage.setItem('zz', '1'); k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential'); }, SKIP);
  await p.goto(BASE + (q && q.page ? q.page : PAGE + (q || '')), { waitUntil: q && q.page ? 'load' : 'domcontentloaded', timeout: 180000 });
  if (!(q && q.page)) {
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
    await p.waitForTimeout(1500);
    await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(600);
  } else await p.waitForTimeout(1200);
  return { ctx, p };
}
const shot = async (p, name, el) => { if (SHOTS) await (el || p).screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 80 }); };
const cardState = (p, id) => p.evaluate((id) => {
  const c = document.querySelector('#grid .card[data-id="' + id + '"]'); if (!c) return null;
  c.scrollIntoView({ block: 'center' });
  const cs = getComputedStyle(c, '::before'), r = c.getBoundingClientRect();
  return { bg: cs.backgroundImage, content: cs.content, off: c.hasAttribute('data-ph-off'), ask: !!c.querySelector('.sl-askph-w'), ind: (c.querySelector('.g24-ind') || {}).textContent || '',
    x: r.left + r.width * 0.35, y: r.top + r.width / (window.SL_PHOTO_AR || 1.5) * 0.4 };
}, id);

(async () => {
  // D data
  const wantCards = Object.fromEntries(WANT.map((id) => [id, GAL[id][0]]));
  const dOk = WANT.length === Object.keys(CARDS).length && WANT.every((id) => CARDS[id] && CARDS[id][0] === GAL[id][0][0] && CARDS[id][2] === GAL[id][0][4] && CARDS[id][3] === GAL[id][0][5]);
  ok(dOk, 'D #sl-photos-p24-cards has every living species with gallery photos and no built-in card photo (' + Object.keys(CARDS).length + ' / ' + WANT.length + '), first gallery photo, its photographer and licence');
  ok(WANT.filter((id) => GAL[id].length >= 2).every((id) => COUNTS[id] === GAL[id].length), 'D their photo counts (2+) are in #sl-gallery-p24-counts');
  ok(Object.keys(CARDS).every((id) => !realPhoto(id)), 'D no species with a built-in photo gets a second card photo');
  const b = await chromium.launch();
  try {
    { // A app desktop
      const { ctx, p } = await open(b, 1366, 900, '?q=' + encodeURIComponent(byId[SAMPLES[0]].name));
      const all = await p.evaluate((W) => {
        const bad = [];
        Object.keys(W).forEach((id) => { const x = window.SL_EXTRA_PHOTOS && window.SL_EXTRA_PHOTOS[id];
          if (!x || !x.g24 || x.url.indexOf('/photos/' + W[id][0] + '/medium.') < 0 || (window.SL_PHOTO_OFF && window.SL_PHOTO_OFF(id))) bad.push(id); });
        return bad;
      }, wantCards);
      ok(all.length === 0, 'A in the app, all ' + WANT.length + ' have their card photo (the first gallery photo) and none is counted as "no photo" ' + all.slice(0, 5).join(', '));
      for (const id of SAMPLES) {
        await p.goto(BASE + PAGE + '?q=' + encodeURIComponent(byId[id].name), { waitUntil: 'domcontentloaded', timeout: 180000 });
        await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 }); await p.waitForTimeout(1500);
        await p.click('#hero-cue', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(600);
        let st = await cardState(p, id); await p.waitForTimeout(1500); st = await cardState(p, id);
        const n = GAL[id].length;
        ok(st && st.bg.includes('/photos/' + GAL[id][0][0] + '/') && !/No openly licensed/.test(st.content) && !st.ask, 'A ' + id + ': the card shows its photo ' + GAL[id][0][0] + ' (not the placeholder, no "Have a photo?" button) ' + (st ? st.content.slice(0, 40) : 'no card'));
        ok(n >= 2 ? st.ind.trim() === String(n) : st.ind === '', 'A ' + id + ': photo count on the card "' + (st && st.ind.trim()) + '" (data: ' + n + ')');
        await shot(p, 'after-card-' + id, await p.$('#grid .card[data-id="' + id + '"]'));
        await p.mouse.click(st.x, st.y); await p.waitForTimeout(2500);
        const v = await p.evaluate(() => { const b = document.querySelector('.photo-lightbox'); const sm = b && b.querySelector('figcaption small');
          return { open: !!(b && b.classList.contains('open')), img: b ? b.querySelector('.pl-img').style.backgroundImage : '', c: b ? (b.querySelector('.pl-count') || {}).textContent : '', t: sm ? sm.textContent : '', a: sm ? [...sm.querySelectorAll('a')].map((a) => a.href) : [] }; });
        const r0 = GAL[id][0];
        ok(v.open && v.img.includes('/photos/' + r0[0] + '/'), 'A ' + id + ': the card photo opens in the viewer');
        ok(n >= 2 ? v.c === 'Photo 1 of ' + n : v.c === '', 'A ' + id + ': counter "' + v.c + '" (data: ' + n + ' photos)');
        ok(v.t.includes(r0[4]) && v.a.includes('https://www.inaturalist.org/photos/' + r0[0]) && v.a.some((h) => h.includes(r0[5] ? 'creativecommons.org/licenses/by/4.0' : 'creativecommons.org/publicdomain/zero/1.0')) && v.a.some((h) => h.endsWith('photo-credits.html#' + id)),
          'A ' + id + ': credit "' + v.t.replace(/\s+/g, ' ').slice(0, 120) + '" (photographer, iNaturalist, licence, all photo credits)');
        await shot(p, 'after-viewer-' + id);
        if (n >= 2) {
          await p.click('.photo-lightbox .pl-next'); await p.waitForTimeout(1500);
          const v2 = await p.evaluate(() => ({ c: document.querySelector('.photo-lightbox .pl-count').textContent, img: document.querySelector('.photo-lightbox .pl-img').style.backgroundImage }));
          ok(v2.c.startsWith('Photo 2 of ' + n) && v2.img.includes('/photos/' + GAL[id][1][0] + '/'), 'A ' + id + ': Next -> photo 2 of the same snake (' + v2.c + ')');
        }
        await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      }
      if (NONE) { // F
        await p.goto(BASE + PAGE + '?q=' + encodeURIComponent(byId[NONE].name), { waitUntil: 'domcontentloaded', timeout: 180000 });
        await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 }); await p.waitForTimeout(1500);
        await p.click('#hero-cue', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(600);
        const st = await cardState(p, NONE);
        ok(st && st.off && /No openly licensed photo yet/.test(st.content), 'F ' + NONE + ' (no usable photo anywhere) keeps the honest placeholder');
      }
      ok(p.errs.length === 0, 'A no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    { // B phone
      const id = SAMPLES[0];
      const { ctx, p } = await open(b, 390, 844, '?q=' + encodeURIComponent(byId[id].name));
      let st = await cardState(p, id); await p.waitForTimeout(1500); st = await cardState(p, id);
      const of = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
      ok(st && st.bg.includes('/photos/' + GAL[id][0][0] + '/') && of.sw <= of.w, 'B 390: ' + id + ' card photo shows, no overflow (' + of.sw + '/' + of.w + ')');
      await shot(p, 'after-card-phone-' + id, await p.$('#grid .card[data-id="' + id + '"]'));
      ok(p.errs.length === 0, 'B no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    { // C species pages
      const { ctx, p } = await open(b, 1366, 900, { page: pageOf(SAMPLES[0]) });
      for (const id of SAMPLES) {
        await p.goto(BASE + pageOf(id), { waitUntil: 'load' }); await p.waitForTimeout(1000);
        const src = await p.evaluate(() => (document.querySelector('.sp-photo img') || {}).src || '');
        ok(src.includes('/photos/' + GAL[id][0][0] + '/'), 'C ' + id + ': its page leads with the same photo as its card (' + GAL[id][0][0] + ')');
      }
      // E credits page
      await p.goto(BASE + 'species/photo-credits.html', { waitUntil: 'load' }); await p.waitForTimeout(800);
      const tot = Object.values(GAL).reduce((a, x) => a + x.length, 0);
      const e = await p.evaluate((W) => {
        const rows = document.querySelectorAll('#pc-g tbody tr'), bad = [];
        Object.keys(W).forEach((id) => { const r = document.getElementById(id); if (!r || !r.closest('#pc-g') || !r.textContent.includes(W[id][4]) || !r.querySelector('a[href="https://www.inaturalist.org/photos/' + W[id][0] + '"]') || !r.querySelector(W[id][5] ? 'a[href="https://creativecommons.org/licenses/by/4.0/"]' : 'a[href="https://creativecommons.org/publicdomain/zero/1.0/"]')) bad.push(id); });
        return { n: rows.length, bad: bad, h: (document.getElementById('gallery') || {}).textContent || '' };
      }, wantCards);
      ok(e.n === tot, 'E photo-credits: ' + e.n + ' gallery rows (data: ' + tot + ' gallery photos) - "' + e.h + '"');
      ok(e.bad.length === 0, 'E photo-credits: each card-photo species has its row #<id> with photographer, iNaturalist link and licence deed ' + e.bad.slice(0, 5).join(', '));
      const someG = Object.keys(GAL).find((id) => realPhoto(id));
      const who = GAL[someG][0][4];
      await p.fill('#pc-q', who); await p.waitForTimeout(600);
      const f = await p.evaluate((pid) => { const r = document.getElementById('g' + pid); return { shown: r && !r.hidden, hiddenSome: [...document.querySelectorAll('#pc-g tbody tr')].some((x) => x.hidden) }; }, GAL[someG][0][0]);
      ok(f.shown && f.hiddenSome, 'E the search box filters the gallery rows ("' + who + '")');
      await shot(p, 'after-photo-credits-gallery', await p.$('#gallery'));
      ok(p.errs.length === 0, 'C/E no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e).toString().slice(0, 600)); }
  await b.close();
  console.log(passes + ' passed, ' + fails + ' failed');
})();
