// photo-p23 (23 Dec 2026, docs/quality/map-p23.md, row D23B-PHOTO): the species photo viewer.
//  A desktop 1366x900: a card's photo opens; 14 px rounded frame that clips the photo (also zoomed); the long buttons are
//    still there; next / previous by arrow buttons and the arrow keys; + / - / 0 keys zoom; Tab stays inside; See more info is
//    the right species page and loads it; Esc closes and the page is where it was
//  B phone 390x844 (touch): swipe left / right changes the photo; double-tap zooms; the close button closes; scroll kept
//  C a species page's own viewer (species/*.html): 14 px corners, + key zooms, Esc closes
// gallery-p24 (24 Dec 2026): Eduardo asked for the arrows to go through ONE snake's photos ("Snakelist should let you see more
//    than one photo"; one photo -> no arrows), so A and B now open a snake with several photos (the Pantherophis list) and
//    check that Next / keys / swipe move through that snake's photos instead of on to the next snake in the list.
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/photo-p23.js [shot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9631) + '/';
const PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || '';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function open(b, w, h, o) {
  o = o || {};
  const mob = w <= 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, timezoneId: 'Europe/London', locale: 'en-GB', colorScheme: o.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url();
    if (/^https:\/\/(inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org)\//.test(u)) return r.continue(); // (the large copy of a photo)
    if (u.startsWith('https://api.country.is/')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ip: '203.0.113.9', country: 'GB' }) });
    return r.abort();
  });
  await p.addInitScript(([k, dark]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
  }, [SKIP, !!o.dark]);
  await p.goto(BASE + (o.page || PAGE + '?q=Pantherophis'), { waitUntil: 'domcontentloaded', timeout: 180000 });
  if (!o.page) {
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
    await p.waitForTimeout(1500);
    await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(800);
  }
  return { ctx, p };
}
async function shot(p, name) { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 78 }); }
async function openCard(p, n) {
  await p.mouse.wheel(0, 600); await p.waitForTimeout(500);
  await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent)[0]; window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 150); });
  await p.waitForTimeout(700);
  const r = await p.evaluate((n) => { const all = [...document.querySelectorAll('#grid .card')].filter((c) => { const r = c.getBoundingClientRect(); return c.offsetParent && r.top > 0 && r.bottom < innerHeight + 200; }); const multi = all.filter((c) => window.SL_G24 && window.SL_G24.counts()[c.dataset.id] > 1); const L = multi.length ? multi : all; const c = L[Math.min(n, L.length - 1)]; const r = c.getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.width / (window.SL_PHOTO_AR || 2.5) / 2, id: c.dataset.id }; }, n);
  const y0 = await p.evaluate(() => scrollY);
  await p.mouse.click(r.x, r.y); await p.waitForTimeout(1500);
  return { id: r.id, y0 };
}
const S = (p) => p.evaluate(() => window.SL_PHOTO_P23 && window.SL_PHOTO_P23.state());

(async () => {
  const b = await chromium.launch();
  try {
    { // A desktop
      for (const dark of [false, true]) {
        const { ctx, p } = await open(b, 1366, 900, { dark });
        const c = await openCard(p, 1);
        let s = await S(p);
        ok(s && s.open && s.id === c.id && s.g && s.g.n > 1, (dark ? 'dark ' : '') + 'A a card photo opens in the viewer (' + c.id + ', ' + (s && s.g && s.g.label) + ')');
        const fr = await p.evaluate(() => { const f = document.querySelector('.photo-lightbox .pl-frame'), cs = getComputedStyle(f); return { r: cs.borderTopLeftRadius, o: cs.overflow, acts: [...document.querySelectorAll('.photo-lightbox .pl-acts > *')].map((x) => x.textContent.trim() + ':' + Math.round(x.getBoundingClientRect().width)) }; });
        ok(fr.r === '14px' && fr.o === 'hidden', 'A rounded frame 14 px that clips the photo');
        ok(fr.acts.length >= 2 && fr.acts.every((a) => +a.split(':')[1] >= 200), 'A the long buttons are kept: ' + fr.acts.join(' | '));
        if (!dark) await shot(p, 'after-photo-desktop'); else { await shot(p, 'after-photo-desktop-dark'); ok(p.errs.length === 0, 'dark A no page errors'); await ctx.close(); continue; }
        // next / previous
        await p.click('.photo-lightbox .pl-next'); await p.waitForTimeout(900); s = await S(p);
        const name1 = await p.$eval('.photo-lightbox figcaption b', (e) => e.textContent);
        ok(s.g.i === 1 && s.id === c.id, 'A Next button -> ' + s.g.label + ' of the same snake (' + name1 + ')');
        const idNext = s.g.i;
        await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(800); s = await S(p);
        ok(s.g.i === 0 && s.id === c.id, 'A Left arrow key -> back to ' + s.g.label);
        await p.keyboard.press('ArrowRight'); await p.waitForTimeout(800); s = await S(p);
        ok(s.g.i === idNext, 'A Right arrow key -> ' + s.g.label);
        // zoom with keys; the corners stay rounded while zoomed
        await p.keyboard.press('+'); await p.keyboard.press('+'); await p.waitForTimeout(500);
        const z = await p.evaluate(() => { const f = document.querySelector('.photo-lightbox .pl-frame'); return { zoomed: f.classList.contains('zoomed'), t: document.querySelector('.photo-lightbox .pl-img').style.transform, r: getComputedStyle(f).borderTopLeftRadius, o: getComputedStyle(f).overflow }; });
        ok(z.zoomed && /scale\(2\.5/.test(z.t) && z.r === '14px' && z.o === 'hidden', 'A + + zooms (' + z.t + '), corners still 14 px and clipped');
        await shot(p, 'after-photo-desktop-zoomed');
        await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400);
        ok((await S(p)).g.i === idNext, 'A while zoomed, the arrow keys don\'t change the photo');
        await p.keyboard.press('-'); await p.waitForTimeout(300); await p.keyboard.press('0'); await p.waitForTimeout(400);
        ok(await p.evaluate(() => !document.querySelector('.photo-lightbox .pl-frame').classList.contains('zoomed')), 'A - and 0 zoom back out');
        // the wheel zooms too
        const fb = await p.evaluate(() => { const r = document.querySelector('.photo-lightbox .pl-frame').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
        await p.mouse.move(fb[0], fb[1]); await p.mouse.wheel(0, -300); await p.waitForTimeout(300);
        ok(await p.evaluate(() => document.querySelector('.photo-lightbox .pl-frame').classList.contains('zoomed')), 'A the mouse wheel zooms');
        await p.keyboard.press('0'); await p.waitForTimeout(300);
        // focus stays inside
        let inside = true; for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); if (!(await p.evaluate(() => !!document.activeElement.closest('.photo-lightbox')))) inside = false; }
        ok(inside, 'A Tab stays inside the viewer');
        // See more info: the photo's own species
        const more = await p.evaluate(() => ({ href: document.querySelector('.photo-lightbox .pl-more').getAttribute('href'), want: window.SL_SP_PAGE_URL(window.SL_PHOTO_P23.state().id), name: document.querySelector('.photo-lightbox figcaption b').textContent }));
        ok(more.href === more.want, 'A See more info -> ' + more.href);
        // Esc: closed, and the page is where it was
        await p.keyboard.press('Escape'); await p.waitForTimeout(500);
        const y1 = await p.evaluate(() => scrollY);
        ok(!(await S(p)).open && Math.abs(y1 - c.y0) <= 1, 'A Esc closes; the page is where it was (' + y1 + ' / ' + c.y0 + ')');
        // open again and follow See more info
        await openCard(p, 1);
        const href = await p.evaluate(() => document.querySelector('.photo-lightbox .pl-more').getAttribute('href'));
        const sci = await p.evaluate((id) => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'); return window.SL_LIGHT ? window.SL_LIGHT.nameText(c, 1) : c.querySelector('.card-sci').textContent; }, c.id);
        await Promise.all([p.waitForNavigation({ timeout: 30000 }).catch(() => {}), p.click('.photo-lightbox .pl-more')]);
        const pg = await p.evaluate(() => ({ u: location.pathname, sci: (document.querySelector('.sp-main[data-sci]') || { getAttribute: () => '' }).getAttribute('data-sci'), h: (document.querySelector('h1') || {}).textContent || '' }));
        ok(pg.u.endsWith(href.replace(/^.*\//, '/')) && (pg.sci.trim().toLowerCase() === String(sci).trim().toLowerCase() || pg.h.toLowerCase().includes(String(sci).trim().toLowerCase())), 'A See more info loads the right species page: ' + pg.u + ' (' + (pg.sci || pg.h.trim()) + ')');
        ok(p.errs.length === 0, 'A no page errors ' + p.errs.join(' | ').slice(0, 200));
        await ctx.close();
      }
    }
    { // B phone
      const { ctx, p } = await open(b, 390, 844);
      const cdp = await ctx.newCDPSession(p);
      const c = await openCard(p, 0);
      let s = await S(p);
      ok(s && s.open && s.id === c.id, 'B phone: a card photo opens (' + c.id + ')');
      await shot(p, 'after-photo-phone');
      const fr = await p.evaluate(() => { const r = document.querySelector('.photo-lightbox .pl-frame').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });
      const swipe = async (dx) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fr.x - dx / 2, y: fr.y }] });
        for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fr.x - dx / 2 + dx * i / 6, y: fr.y + i }] }); await sleep(20); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(900);
      };
      await swipe(-160); s = await S(p);
      ok(s.id === c.id && s.g && s.g.i === 1, 'B swipe left -> next photo (' + (s.g && s.g.label) + ')');
      await swipe(160); s = await S(p);
      ok(s.id === c.id && s.g.i === 0, 'B swipe right -> previous photo');
      await p.waitForTimeout(400);
      // double-tap zooms
      for (let k = 0; k < 2; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fr.x, y: fr.y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(120); }
      await p.waitForTimeout(500);
      const zoomed = await p.evaluate(() => document.querySelector('.photo-lightbox .pl-frame').classList.contains('zoomed'));
      ok(zoomed, 'B double-tap zooms in');
      await shot(p, 'after-photo-phone-zoomed');
      await p.tap('.photo-lightbox .pl-close'); await p.waitForTimeout(500);
      const y1 = await p.evaluate(() => scrollY);
      ok(!(await S(p)).open && Math.abs(y1 - c.y0) <= 1, 'B close button closes; the page is where it was (' + y1 + ' / ' + c.y0 + ')');
      ok(p.errs.length === 0, 'B no page errors');
      await ctx.close();
    }
    { // C species page
      const { ctx, p } = await open(b, 1366, 900, { page: 'species/eastern-hognose-snake-heterodon-platirhinos.html' });
      await p.waitForTimeout(1500);
      const has = await p.$('.sp-photo img');
      if (!has) ok(false, 'C species page has a photo');
      else {
        await p.click('.sp-photo img'); await p.waitForTimeout(800);
        const r = await p.evaluate(() => { const f = document.querySelector('.sp-lb-f'); return f ? getComputedStyle(f).borderTopLeftRadius + ' ' + getComputedStyle(f).overflow : ''; });
        ok(r === '14px hidden', 'C species page viewer: 14 px corners (' + r + ')');
        await p.keyboard.press('+'); await p.waitForTimeout(400);
        ok(await p.evaluate(() => document.querySelector('.sp-lb-f').classList.contains('zoomed')), 'C + key zooms');
        await shot(p, 'after-photo-species-page-zoomed');
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
        ok(await p.evaluate(() => !document.querySelector('.sp-lb')), 'C Esc closes');
      }
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e).toString().slice(0, 500)); }
  await b.close();
  console.log(passes + ' passed, ' + fails + ' failed');
})();
