// gallery-p24 (24 Dec 2026, docs/quality/gallery-p24.md, row D24-GALLERY; Eduardo: "Snakelist should let you see more than one photo.")
//  A app, desktop 1366: a card with several photos shows its count; its photo opens the viewer on "Photo 1 of N" (N = the
//    species' real number of photos: its card photo + its records in species-photos/gallery.json); Next / Previous buttons, the
//    arrow keys and a thumbnail move through THAT snake's photos; each photo carries its own credit (photographer, iNaturalist
//    link, licence deed); the last photo disables Next; only the photo shown and its neighbours are fetched in large size;
//    See more info is the species page; a one-photo snake has no arrows and no counter; a card with no photo shows the
//    placeholder and opens nothing
//  B app, phone 390 (touch): swipe left / right changes the photo; no thumbnails on a phone; nothing wider than the screen
//  C species page, desktop: the hero photo is a gallery (counter, arrows, thumbnails = N), arrows / keys / thumbnails move it,
//    only current + neighbours are requested; a click opens full screen with counter, arrows, credit + licence + source, name,
//    See more info and Explore in 3D; arrow keys there; Esc closes and the page gallery is on the same photo
//  D species page, phone (touch): a swipe moves the gallery, a vertical drag still scrolls the page
//  C2 View all photos: a grid of all N photos (own shapes, lazy), groups only from the source's life-stage records, a photo opens
//    full screen, Esc goes back to the grid, then to the page
//  E a one-photo species page has no gallery and no arrows; a species with no photo keeps its honest placeholder; a species
//    with no built-in photo but verified gallery photos leads with the first of them
//  F 360 / 390 / 412 / 768 / 1366: no sideways overflow, no gallery control overlapping another (page gallery + app viewer)
// Run: python3 build-site.py, serve the repo (node tools/perf/ghserve.js <port> .), then
//   PORT=<port> node tests/gallery-p24.js [shot-dir]        (PAGE=<file> tests another built app page)
// Nothing outside localhost is reached except iNaturalist's open-data photo copies (every other request is aborted).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9721, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const ROOT = path.join(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

// ---- the real numbers, from the data files ----
const GAL = JSON.parse(fs.readFileSync(path.join(ROOT, 'species-photos', 'gallery.json'), 'utf8')).s;
const APP = fs.readFileSync(path.join(ROOT, 'snakelist-synced.html'), 'utf8');
const PIDX = JSON.parse(/<script type="application\/json" id="photo-index">([\s\S]*?)<\/script>/.exec(APP)[1]);
const ITEMS = PIDX.items, HIDDEN = PIDX.hidden || {};
const realPhoto = (id) => ITEMS[id] && !/^Illustration/.test(ITEMS[id][2]);
const nPhotos = (id) => (realPhoto(id) ? 1 : 0) + (GAL[id] || []).length;
const CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'catalog', 'catalog.json'), 'utf8')).species;
const living = CAT.filter((c) => c.status === 'living').map((c) => c.id);
const MULTI = 'pantherophis-guttatus';
const pageOf = (id) => { // the species' own page (species/<id>.html is often a redirect to species/<common-name>-<id>.html)
  const f = path.join(ROOT, 'species', id + '.html'); if (!fs.existsSync(f)) return null;
  const m = /<meta http-equiv="refresh" content="0; url=([^"]+)">/.exec(fs.readFileSync(f, 'utf8').slice(0, 600));
  return 'species/' + (m ? m[1] + '.html' : id + '.html');
};
const ONE = living.find((id) => realPhoto(id) && !GAL[id] && ITEMS[id][4] && pageOf(id));
const NONE = living.find((id) => !ITEMS[id] && !HIDDEN[id] && !GAL[id] && pageOf(id));
const LEAD = living.find((id) => !ITEMS[id] && GAL[id] && GAL[id].length >= 2 && pageOf(id));
const N = nPhotos(MULTI);
console.log('species: multi ' + MULTI + ' (' + N + ' photos), one ' + ONE + ', none ' + NONE + ', lead ' + LEAD + ' (' + (LEAD ? GAL[LEAD].length : 0) + ')');

async function open(b, w, h, o) {
  o = o || {};
  const mob = w < 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  p.reqs = []; p.on('request', (r) => { const m = /inaturalist-open-data\.s3\.amazonaws\.com\/photos\/(\d+)\/(\w+)\./.exec(r.url()); if (m) p.reqs.push(m[1] + ':' + m[2]); });
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => /^https:\/\/(inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org)\//.test(r.request().url()) ? r.continue() : r.abort());
  await p.addInitScript((k) => { if (sessionStorage.getItem('zz')) return; sessionStorage.setItem('zz', '1'); k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential'); }, SKIP);
  await p.goto(BASE + (o.page || PAGE + (o.q || '')), { waitUntil: o.page ? 'load' : 'domcontentloaded', timeout: 180000 });
  if (!o.page) {
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
    await p.waitForTimeout(1500);
    await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(600);
  } else await p.waitForTimeout(1500);
  return { ctx, p };
}
const shot = async (p, name, el) => { if (SHOTS) await (el || p).screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 80 }); };
const S = (p) => p.evaluate(() => window.SL_PHOTO_P23 && window.SL_PHOTO_P23.state());
// rectangles of the visible elements; any two that overlap by more than 2 px each way
const overlaps = (p, sels) => p.evaluate((sels) => {
  const R = [];
  sels.forEach((s) => document.querySelectorAll(s).forEach((e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && e.offsetParent !== null) R.push([s + (e.textContent.trim() ? '"' + e.textContent.trim().slice(0, 18) + '"' : ''), r]); }));
  const bad = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i][1], b = R[j][1];
    if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) { const inside = (x, y) => x.left >= y.left && x.right <= y.right && x.top >= y.top && x.bottom <= y.bottom; if (!inside(a, b) && !inside(b, a)) bad.push(R[i][0] + ' x ' + R[j][0]); } }
  return { n: R.length, bad };
}, sels);
const overflow = (p) => p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
async function cardPhoto(p, id) {
  await p.evaluate((id) => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'); if (c) c.scrollIntoView({ block: 'center' }); }, id);
  await p.waitForTimeout(1200);
  return p.evaluate((id) => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.width / (window.SL_PHOTO_AR || 1.5) * 0.4 }; }, id);
}
async function swipe(p, cdp, x, y, dx, dy) {
  dy = dy || 0;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x, y: y }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 8, y: y + dy * i / 8 }] }); await sleep(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(900);
}

(async () => {
  const b = await chromium.launch();
  try {
    ok(N >= 2 && N <= 8, 'data: ' + MULTI + ' has ' + N + ' real photos (cap 8)');
    { // A app desktop
      const { ctx, p } = await open(b, 1366, 900, { q: '?q=Pantherophis' });
      const xy = await cardPhoto(p, MULTI);
      ok(!!xy, 'A the ' + MULTI + ' card is in the list');
      const ind = await p.evaluate((id) => { const e = document.querySelector('#grid .card[data-id="' + id + '"] .g24-ind'); return e ? e.textContent.trim() : ''; }, MULTI);
      ok(ind === String(N), 'A the card shows its photo count on the photo: "' + ind + '" (data: ' + N + ')');
      await shot(p, 'after-card', await p.$('#grid .card[data-id="' + MULTI + '"]'));
      const req0 = p.reqs.length;
      await p.mouse.click(xy.x, xy.y); await p.waitForTimeout(2200);
      let s = await S(p);
      ok(s && s.open && s.g && s.g.id === MULTI && s.g.n === N && s.g.i === 0, 'A the card photo opens its own gallery: ' + JSON.stringify(s && s.g));
      const c0 = await p.evaluate(() => ({ c: document.querySelector('.photo-lightbox .pl-count').textContent, th: document.querySelectorAll('.photo-lightbox .g24-lbt button').length, prev: !document.querySelector('.photo-lightbox .pl-prev').hidden, next: !document.querySelector('.photo-lightbox .pl-next').hidden, pd: document.querySelector('.photo-lightbox .pl-prev').disabled }));
      ok(c0.c === 'Photo 1 of ' + N, 'A counter "' + c0.c + '"');
      ok(c0.th === N, 'A ' + c0.th + ' thumbnails (one per photo)');
      ok(c0.prev && c0.next && c0.pd, 'A both arrows shown; Previous is disabled on the first photo');
      await shot(p, 'after-app-viewer-desktop');
      const x1 = GAL[MULTI][0];
      await p.click('.photo-lightbox .pl-next'); await p.waitForTimeout(1800); s = await S(p);
      const cr = await p.evaluate(() => { const sm = document.querySelector('.photo-lightbox figcaption small'); return { t: sm.textContent, a: [...sm.querySelectorAll('a')].map((a) => a.href) }; });
      ok(s.g.i === 1 && (await p.$eval('.photo-lightbox .pl-count', (e) => e.textContent)).startsWith('Photo 2 of ' + N), 'A Next -> photo 2');
      ok(cr.t.includes(x1[4]) && cr.a.some((h) => h === 'https://www.inaturalist.org/photos/' + x1[0]) && cr.a.some((h) => /creativecommons\.org\/(licenses\/by|publicdomain\/zero)/.test(h)), 'A photo 2 credit: ' + cr.t);
      const bg = await p.evaluate(() => document.querySelector('.photo-lightbox .pl-hql').style.backgroundImage + ' ' + document.querySelector('.photo-lightbox .pl-img').style.backgroundImage);
      ok(bg.includes('/' + x1[0] + '/'), 'A photo 2 is the right photo (' + x1[0] + ')');
      await shot(p, 'after-app-viewer-photo2-desktop');
      await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(800); s = await S(p);
      const back = await p.evaluate(() => document.querySelector('.photo-lightbox figcaption small').textContent);
      ok(s.g.i === 0 && /all photo credits/.test(back), 'A Left key -> back to photo 1, with its own credit');
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(800); s = await S(p);
      ok(s.g.i === 1, 'A Right key -> photo 2');
      // lazy: large copies only for photos 1-3 so far (current + neighbours)
      const want = new Set([String(ITEMS[MULTI][4]).split('.')[0], String(GAL[MULTI][0][0]), String(GAL[MULTI][1] ? GAL[MULTI][1][0] : '')]);
      const larges = p.reqs.slice(req0).filter((r) => /:(large|medium|original)$/.test(r)).map((r) => r.split(':')[0]);
      ok(larges.length > 0 && larges.every((x) => want.has(x)), 'A only the shown photo and its neighbours were fetched: ' + [...new Set(larges)].join(', '));
      // a thumbnail
      await p.click('.photo-lightbox .g24-lbt button:nth-child(' + N + ')'); await p.waitForTimeout(1500); s = await S(p);
      const last = await p.evaluate(() => ({ c: document.querySelector('.photo-lightbox .pl-count').textContent, nd: document.querySelector('.photo-lightbox .pl-next').disabled, cur: [...document.querySelectorAll('.photo-lightbox .g24-lbt button')].findIndex((b) => b.hasAttribute('aria-current')) }));
      ok(s.g.i === N - 1 && last.c.startsWith('Photo ' + N + ' of ' + N) && last.nd && last.cur === N - 1, 'A last thumbnail -> "' + last.c + '", Next disabled');
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
      ok((await S(p)).g.i === N - 1, 'A Right key on the last photo stays there');
      const ov = await overlaps(p, ['.photo-lightbox .pl-nav', '.photo-lightbox .pl-close', '.photo-lightbox .pl-count', '.photo-lightbox .pl-zoom button', '.photo-lightbox .g24-lbt', '.photo-lightbox .pl-acts > *']);
      ok(ov.bad.length === 0, 'A 1366 viewer: no control overlaps another (' + ov.n + ' checked) ' + ov.bad.join('; '));
      const more = await p.evaluate((id) => ({ h: document.querySelector('.photo-lightbox .pl-more').getAttribute('href'), w: window.SL_SP_PAGE_URL(id) }), MULTI);
      ok(more.h === more.w, 'A See more info -> ' + more.h);
      await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      ok(!(await S(p)).open, 'A Esc closes');
      // a one-photo snake: no arrows, no counter, no thumbnails
      let ONEC = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].find((c) => c.offsetParent && window.SL_PHOTOS.items[c.dataset.id] && !/^Illustration/.test(window.SL_PHOTOS.items[c.dataset.id][2]) && !(window.SL_G24.counts()[c.dataset.id] > 1)); return c ? c.dataset.id : null; });
      if (!ONEC && ONE) { // (none in this list: the list for that one snake's name)
        await p.goto(BASE + PAGE + '?q=' + encodeURIComponent(CAT.find((c) => c.id === ONE).name), { waitUntil: 'domcontentloaded', timeout: 180000 });
        await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 }); await p.waitForTimeout(1500);
        await p.click('#hero-cue', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(600);
        ONEC = await p.evaluate((id) => document.querySelector('#grid .card[data-id="' + id + '"]') ? id : null, ONE);
      }
      ok(!!ONEC && nPhotos(ONEC) === 1, 'A a one-photo snake in the list: ' + ONEC + ' (data: ' + (ONEC && nPhotos(ONEC)) + ' photo)');
      if (ONEC) {
        const xy1 = await cardPhoto(p, ONEC); await p.mouse.click(xy1.x, xy1.y); await p.waitForTimeout(1500);
        const one = await p.evaluate(() => ({ s: window.SL_PHOTO_P23.state(), prev: document.querySelector('.photo-lightbox .pl-prev').hidden, next: document.querySelector('.photo-lightbox .pl-next').hidden, c: document.querySelector('.photo-lightbox .pl-count').textContent, th: document.querySelectorAll('.photo-lightbox .g24-lbt button').length }));
        ok(one.s.open && one.prev && one.next && one.c === '' && one.th === 0, 'A one-photo snake (' + ONEC + '): no arrows, no counter, no thumbnails');
        await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
        const s1 = await S(p); ok(s1 && s1.open && s1.id === ONEC, 'A the arrow key does not jump to another snake');
        await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      }
      // a card with no photo: the placeholder, and its photo area opens nothing
      const off = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card[data-ph-off]')].find((c) => c.offsetParent); if (!c) return null; c.scrollIntoView({ block: 'center' }); return c.dataset.id; });
      if (off) {
        await p.waitForTimeout(800);
        // (a click there opens the snake's page, as before - so the viewer is checked right after the click, before that page loads)
        const r = await p.evaluate((id) => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'), r = c.getBoundingClientRect();
          const t = getComputedStyle(c, '::before').content; c.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 20 }));
          return { t: t, open: !!document.querySelector('.photo-lightbox.open') }; }, off);
        ok(/No openly licensed photo yet/.test(r.t) && !r.open, 'A a card with no photo (' + off + ') shows the placeholder and opens no photo viewer');
        await p.waitForTimeout(1500);
      } else console.log('(no card without a photo in this list)');
      ok(p.errs.length === 0, 'A no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    { // B app phone
      const { ctx, p } = await open(b, 390, 844, { q: '?q=Pantherophis' });
      const cdp = await ctx.newCDPSession(p);
      const xy = await cardPhoto(p, MULTI);
      await p.touchscreen.tap(xy.x, xy.y); await p.waitForTimeout(2000);
      let s = await S(p);
      ok(s && s.open && s.g && s.g.n === N, 'B phone: the card photo opens the gallery (' + (s && s.g && s.g.label) + ')');
      const fr = await p.evaluate(() => { const r = document.querySelector('.photo-lightbox .pl-frame').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await swipe(p, cdp, fr.x + 80, fr.y, -160); s = await S(p);
      ok(s.g.i === 1, 'B swipe left -> photo 2');
      await shot(p, 'after-app-viewer-phone');
      await swipe(p, cdp, fr.x - 80, fr.y, 160); s = await S(p);
      ok(s.g.i === 0, 'B swipe right -> photo 1');
      const ph = await p.evaluate(() => ({ th: getComputedStyle(document.querySelector('.photo-lightbox .g24-lbt') || document.body).display, c: document.querySelector('.photo-lightbox .pl-count').textContent }));
      ok(ph.th === 'none' && ph.c === 'Photo 1 of ' + N, 'B no thumbnails on a phone; the counter stays visible ("' + ph.c + '")');
      const ov = await overlaps(p, ['.photo-lightbox .pl-nav', '.photo-lightbox .pl-close', '.photo-lightbox .pl-count', '.photo-lightbox .pl-zoom button', '.photo-lightbox .pl-acts > *']);
      ok(ov.bad.length === 0, 'B 390 viewer: no control overlaps another (' + ov.n + ') ' + ov.bad.join('; '));
      const of = await overflow(p); ok(of.sw <= of.w, 'B no sideways overflow (' + of.sw + ' / ' + of.w + ')');
      ok(p.errs.length === 0, 'B no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    const SP = pageOf(MULTI);
    { // C species page desktop
      const { ctx, p } = await open(b, 1366, 900, { page: SP });
      await shot(p, 'after-species-desktop');
      const g = await p.evaluate(() => ({ c: (document.querySelector('.sp-photo.g24 .g24-count') || {}).textContent, th: document.querySelectorAll('.g24-strip .g24-th').length, sl: document.querySelectorAll('.g24-sl').length, st: window.SL_G24_PAGE && window.SL_G24_PAGE.state() }));
      ok(g.c === 'Photo 1 of ' + N && g.th === N && g.sl === N, 'C page gallery: "' + g.c + '", ' + g.th + ' thumbnails, ' + g.sl + ' slides (data: ' + N + ')');
      const lz0 = p.reqs.filter((r) => /:(medium|large)$/.test(r)).map((r) => r.split(':')[0]);
      const allowed0 = new Set([String(ITEMS[MULTI][4]).split('.')[0], String(GAL[MULTI][0][0])]);
      ok(lz0.every((x) => allowed0.has(x)), 'C on load only photo 1 and its neighbour are fetched: ' + [...new Set(lz0)].join(', '));
      await p.click('.sp-photo.g24 .g24-next'); await p.waitForTimeout(900);
      let st = await p.evaluate(() => ({ s: window.SL_G24_PAGE.state(), cap: document.querySelector('.sp-photo.g24 figcaption').textContent, tr: document.querySelector('.g24-track').style.transform }));
      ok(st.s.i === 1 && st.s.label.startsWith('Photo 2 of ' + N) && st.cap.includes(GAL[MULTI][0][4]) && /-100%/.test(st.tr), 'C Next -> photo 2 (' + st.cap + ')');
      await shot(p, 'after-species-desktop-photo2');
      await p.focus('.g24-vp'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700);
      ok((await p.evaluate(() => window.SL_G24_PAGE.state().i)) === 2, 'C Right arrow key (gallery focused) -> photo 3');
      await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700);
      ok((await p.evaluate(() => window.SL_G24_PAGE.state().i)) === 1, 'C Left arrow key -> photo 2');
      await p.click('.g24-strip .g24-th:nth-child(1)'); await p.waitForTimeout(700);
      ok((await p.evaluate(() => window.SL_G24_PAGE.state().i)) === 0, 'C first thumbnail -> photo 1');
      const lz = p.reqs.filter((r) => /:(medium|large)$/.test(r)).map((r) => r.split(':')[0]);
      const allowed = new Set([String(ITEMS[MULTI][4]).split('.')[0]].concat(GAL[MULTI].slice(0, 3).map((r) => String(r[0]))));
      ok(lz.every((x) => allowed.has(x)), 'C after visiting photos 1-3 only photos 1-4 were fetched: ' + [...new Set(lz)].length + ' photos');
      const ov = await overlaps(p, ['.sp-photo.g24 .g24-nav', '.sp-photo.g24 .g24-count', '.sp-photo .fg-want', '.sp-photo figcaption']);
      ok(ov.bad.length === 0, 'C no gallery control overlaps another (' + ov.n + ') ' + ov.bad.join('; '));
      // full screen
      await p.click('.g24-vp'); await p.waitForTimeout(1500);
      const fs1 = await p.evaluate(() => { const o = document.querySelector('.g24-lb'); if (!o) return null; const q = (s) => o.querySelector(s);
        return { k: q('.g24-lbk').textContent, n: q('.g24-lbn').textContent, cr: q('.g24-lbcr').textContent, lic: !!q('.g24-lbcr a[rel~="license"]'), src: !!q('.g24-lbcr a[href*="inaturalist.org/photos/"]'), more: !!q('.g24-more'), d3: !!q('.g24-3d'), arrows: o.querySelectorAll('.g24-lnav').length, r: getComputedStyle(q('.sp-lb-f')).borderTopLeftRadius }; });
      ok(fs1 && fs1.k.startsWith('Photo 1 of ' + N), 'C full screen opens on the same photo: "' + (fs1 && fs1.k) + '"');
      ok(fs1 && fs1.lic && fs1.src && /Photo: /.test(fs1.cr) && fs1.n.includes('Corn Snake'), 'C full screen: name, credit with licence and source link (' + (fs1 && fs1.cr) + ')');
      ok(fs1 && fs1.more && fs1.d3 && fs1.arrows === 2 && fs1.r === '14px', 'C full screen: See more info, Explore in 3D, two arrows, 14 px corners');
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1200);
      const fs2 = await p.evaluate(() => ({ k: document.querySelector('.g24-lbk').textContent, cr: document.querySelector('.g24-lbcr').textContent, src: document.querySelector('.g24-lb .sp-lb-f img').getAttribute('src') }));
      ok(fs2.k.startsWith('Photo 2 of ' + N) && fs2.src.includes('/' + GAL[MULTI][0][0] + '/') && fs2.cr.includes(GAL[MULTI][0][4]), 'C full screen Right key -> photo 2 (' + fs2.cr + ')');
      await shot(p, 'after-species-fullscreen-desktop');
      await p.click('.g24-lb .g24-next'); await p.waitForTimeout(900);
      ok((await p.$eval('.g24-lbk', (e) => e.textContent)).startsWith('Photo 3 of ' + N), 'C full screen Next button -> photo 3');
      const ovf = await overlaps(p, ['.g24-lb .g24-lnav', '.g24-lb .sp-lb-x', '.g24-lb .sp-lb-z button', '.g24-lb .g24-btn', '.g24-lb .sp-lb-f']);
      ok(ovf.bad.length === 0, 'C full screen: nothing overlaps (' + ovf.n + ') ' + ovf.bad.join('; '));
      await p.keyboard.press('+'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => document.querySelector('.g24-lb .sp-lb-f').classList.contains('zoomed')), 'C full screen + zooms');
      await p.keyboard.press('0'); await p.waitForTimeout(300);
      await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      ok(await p.evaluate(() => !document.querySelector('.g24-lb') && window.SL_G24_PAGE.state().i === 2), 'C Esc closes; the page gallery is on photo 3 too');
      // View all photos (Eduardo, 24 Dec): a grid of every photo; groups only from iNaturalist's life-stage records
      const vb = await p.evaluate(() => { const b = document.querySelector('.g24-all-btn'); return b ? b.textContent.trim() : ''; });
      ok(vb === 'View all ' + N + ' photos', 'C "' + vb + '" button under the photo');
      await p.click('.g24-all-btn'); await p.waitForTimeout(1500);
      const va = await p.evaluate(() => ({ n: document.querySelectorAll('.g24-all .g24-all-it').length, g: [...document.querySelectorAll('.g24-all .g24-all-g')].map((h) => h.firstChild.textContent.trim()), c: [...document.querySelectorAll('.g24-all .g24-all-c')].map((c) => c.textContent), shapes: [...document.querySelectorAll('.g24-all .g24-all-it img')].filter((i) => i.naturalWidth).map((i) => Math.abs(i.naturalWidth / i.naturalHeight - i.getBoundingClientRect().width / i.getBoundingClientRect().height) < 0.04) }));
      const lifeTags = new Set(GAL[MULTI].map((r) => r[7].indexOf('Juvenile') >= 0 ? 'Juveniles' : r[7].indexOf('Adult') >= 0 ? 'Adults' : 'Life stage not recorded').concat(['Life stage not recorded']));
      ok(va.n === N, 'C View all: ' + va.n + ' photos in the grid (data: ' + N + ')');
      ok(va.g.every((g) => lifeTags.has(g)), 'C View all groups come from the source\'s life-stage records only: ' + va.g.join(', '));
      ok(va.c.every((c) => /^Photo \d+ of \d+/.test(c)) && va.c.every((c) => /^Photo 1 of/.test(c) || /(CC BY 4\.0|CC0 1\.0)$/.test(c)), 'C every grid photo has its counter and photographer / licence');
      ok(va.shapes.length > 0 && va.shapes.every(Boolean), 'C grid photos keep their own shape (' + va.shapes.length + ' loaded so far, lazily)');
      await shot(p, 'after-species-viewall-desktop');
      await p.click('.g24-all .g24-all-grid .g24-all-it >> nth=2'); await p.waitForTimeout(1200);
      const vk = await p.evaluate(() => document.querySelector('.g24-lb .g24-lbk') && document.querySelector('.g24-lb .g24-lbk').textContent);
      ok(!!vk && /^Photo \d+ of /.test(vk), 'C a grid photo opens full screen (' + vk + ')');
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      ok(await p.evaluate(() => !document.querySelector('.g24-lb') && !!document.querySelector('.g24-all')), 'C Esc closes the full-screen photo, back to the grid');
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      ok(await p.evaluate(() => !document.querySelector('.g24-all') && !document.documentElement.classList.contains('g24-lock')), 'C Esc closes the grid; the page scrolls again');
      ok(p.errs.length === 0, 'C no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    { // D species page phone
      const { ctx, p } = await open(b, 390, 844, { page: SP });
      const cdp = await ctx.newCDPSession(p);
      await shot(p, 'after-species-phone');
      const vp = await p.evaluate(() => { const r = document.querySelector('.g24-vp').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await swipe(p, cdp, vp.x + 90, vp.y, -180);
      ok((await p.evaluate(() => window.SL_G24_PAGE.state().i)) === 1, 'D swipe left on the page gallery -> photo 2');
      await shot(p, 'after-species-phone-photo2');
      await swipe(p, cdp, vp.x - 90, vp.y, 180);
      ok((await p.evaluate(() => window.SL_G24_PAGE.state().i)) === 0, 'D swipe right -> photo 1');
      const ph = await p.evaluate(() => ({ th: getComputedStyle(document.querySelector('.g24-th')).display, b: (() => { const r = document.querySelector('.g24-all-btn').getBoundingClientRect(); return r.width > 0 && r.right <= innerWidth; })() }));
      ok(ph.th === 'none' && ph.b, 'D no thumbnails on a phone (swipe instead); the View all photos button is there');
      const y0 = await p.evaluate(() => scrollY);
      await swipe(p, cdp, vp.x, vp.y + 60, 4, -260);
      const y1 = await p.evaluate(() => scrollY);
      ok(y1 > y0 + 50 && (await p.evaluate(() => window.SL_G24_PAGE.state().i)) === 0, 'D a vertical drag on the photo still scrolls the page (' + y0 + ' -> ' + y1 + ') and keeps the photo');
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
      await p.tap('.g24-vp'); await p.waitForTimeout(1300);
      ok(await p.evaluate(() => !!document.querySelector('.g24-lb')), 'D a tap opens full screen');
      await shot(p, 'after-species-fullscreen-phone');
      const box = await p.evaluate(() => { const r = document.querySelector('.g24-lb .sp-lb-f').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await swipe(p, cdp, box.x + 80, box.y, -160);
      ok((await p.$eval('.g24-lbk', (e) => e.textContent)).startsWith('Photo 2 of ' + N), 'D swipe in full screen -> photo 2');
      const ovf = await overlaps(p, ['.g24-lb .g24-lnav', '.g24-lb .sp-lb-x', '.g24-lb .sp-lb-z button', '.g24-lb .g24-btn', '.g24-lb .sp-lb-f']);
      ok(ovf.bad.length === 0, 'D phone full screen: nothing overlaps (' + ovf.n + ') ' + ovf.bad.join('; '));
      await p.tap('.g24-lb .sp-lb-x'); await p.waitForTimeout(400);
      ok(p.errs.length === 0, 'D no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    { // E one photo / no photo / lead
      const { ctx, p } = await open(b, 1366, 900, { page: pageOf(ONE) });
      const one = await p.evaluate(() => ({ g: !!document.querySelector('.sp-photo.g24'), nav: document.querySelectorAll('.g24-nav').length, d: !!document.getElementById('g24-data'), img: !!document.querySelector('.sp-photo img') }));
      ok(one.img && !one.g && one.nav === 0 && !one.d && !(await p.$('.g24-all-btn')), 'E one-photo page (' + ONE + '): its photo, no gallery, no arrows, no View all');
      if (NONE) {
        await p.goto(BASE + pageOf(NONE), { waitUntil: 'load' }); await p.waitForTimeout(1200);
        const none = await p.evaluate(() => ({ ph: !!document.querySelector('.sp-nophoto'), t: (document.querySelector('.sp-nophoto') || {}).textContent || '', nav: document.querySelectorAll('.g24-nav').length }));
        ok(none.ph && /No openly licensed photo yet/.test(none.t) && none.nav === 0, 'E no-photo page (' + NONE + '): the honest placeholder, no arrows');
        await shot(p, 'after-species-nophoto-desktop');
      }
      if (LEAD) {
        await p.goto(BASE + pageOf(LEAD), { waitUntil: 'load' }); await p.waitForTimeout(1500);
        const lead = await p.evaluate(() => ({ f: !!document.querySelector('.sp-photo.g24-lead.g24'), c: (document.querySelector('.g24-count') || {}).textContent, src: (document.querySelector('.sp-photo img') || {}).src || '' }));
        ok(lead.f && String(lead.c).startsWith('Photo 1 of ' + GAL[LEAD].length) && lead.src.includes('/' + GAL[LEAD][0][0] + '/'), 'E no built-in photo but ' + GAL[LEAD].length + ' verified ones (' + LEAD + '): leads with the first, "' + lead.c + '"');
        await shot(p, 'after-species-lead-desktop');
      }
      ok(p.errs.length === 0, 'E no page errors ' + p.errs.join(' | ').slice(0, 300));
      await ctx.close();
    }
    for (const [w, h] of [[360, 740], [390, 844], [412, 915], [768, 1024], [1366, 900]]) { // F
      const { ctx, p } = await open(b, w, h, { page: SP });
      const of = await overflow(p);
      const ov = await overlaps(p, ['.sp-photo.g24 .g24-nav', '.sp-photo.g24 .g24-count', '.sp-photo .fg-want', '.sp-photo figcaption', '.g24-th', '.g24-all-btn']);
      const sz = await p.evaluate(() => { const r = document.querySelector('.sp-photo.g24 .g24-next').getBoundingClientRect(), v = document.querySelector('.g24-vp').getBoundingClientRect(); return { w: Math.round(r.width), inside: r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom }; });
      ok(of.sw <= of.w && ov.bad.length === 0 && sz.w >= 40 && sz.inside, 'F ' + w + ': no overflow (' + of.sw + '/' + of.w + '), no overlaps (' + ov.n + ' checked) ' + ov.bad.join('; ') + ', arrows ' + sz.w + ' px inside the photo');
      ok(p.errs.length === 0, 'F ' + w + ': no page errors ' + p.errs.join(' | ').slice(0, 200));
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e).toString().slice(0, 600)); }
  await b.close();
  console.log(passes + ' passed, ' + fails + ' failed');
})();
