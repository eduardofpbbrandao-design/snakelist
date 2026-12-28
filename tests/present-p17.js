// P17 (16 Dec 2026, Eduardo presents SnakeList to his class 6KH): Presentation mode + the Santa-hat pom-pom class video player.
// Presentation mode (snakelist-synced.html: sl-present-early, sl-present-css, sl-present-js):
//   - off for normal visitors (nothing changes); ?present=1 turns it on and it is remembered; ?present=0, the pill's Exit and
//     Settings > Display > Presentation mode turn it off; the Settings switch turns it on again
//   - on: no opening (straight to the photo), and nothing comes up by itself during a 60 s idle on the photo + a long idle in
//     the list, even for a brand-new visitor (level choice, tutorial, welcome, nudges, tips, toasts, promos); the real
//     "seen" settings are not overwritten; messages that answer the user (SL_whenQuiet(fn, true)) still run
// Pom-pom video (sl-classvideo-js, CLASS_VIDEO.enabled = false):
//   - disabled: no hit area, no key button, no player; clicking the pom-pom does nothing; ?classvideo=1 does nothing
//   - test mode (local server only: ?classvideo-test=1&cv-src=...): the pom-pom (checked white in the rendered page) opens the
//     player; the brim, the hat's crown, the S and the letters do not; the header logo's "home" still works elsewhere; keyboard
//     (Enter / Space) opens it; no autoplay; play, pause, volume, mute, seek; at the end "Return to SnakeList"; close / Escape
//     put the page back at the same scroll, focus returns, nothing reloads (a window marker survives); ?classvideo=1 opens it
//   - desktop 1366x768 and 1920x1080, phone 390 (tap)
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//      PORT=<port> VIDEO=<a small .mp4 OUTSIDE the repo> node tests/present-p17.js [evidence-dir]
// (VIDEO: e.g. ffmpeg -f lavfi -i testsrc2=size=640x360:rate=25:duration=4 -f lavfi -i sine=frequency=440:duration=4
//  -c:v libvpx-vp9 -c:a libopus -shortest test.mp4 - never commit a video)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), os = require('os');
const PORT = process.env.PORT || 9303, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const VIDEO = process.env.VIDEO, OUT = process.argv[2] || null, QUICK = !!process.env.QUICK;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SEEN = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const TESTQ = 'classvideo-test=1&cv-src=__cv/test.mp4';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const shot = async (p, name, o) => { if (OUT) await p.screenshot(Object.assign({ path: path.join(OUT, name), type: 'jpeg', quality: 80 }, o || {})); };

async function open(b, o) {
  const vp = o.vp || { width: 1366, height: 768 }, phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, isMobile: phone, hasTouch: phone, deviceScaleFactor: o.dsf || 1 });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort()).catch(() => {});
  if (VIDEO) await ctx.route('**/__cv/test.mp4', (r) => r.fulfill({ status: 200, headers: { 'Content-Type': 'video/mp4' }, body: fs.readFileSync(VIDEO) }));
  const p = await ctx.newPage(); p.errs = []; p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await p.addInitScript((a) => {
    if (sessionStorage.getItem('p17-init')) return; sessionStorage.setItem('p17-init', '1');
    if (!a.fresh) { a.seen.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); }
    (a.ls || []).forEach((kv) => localStorage.setItem(kv[0], kv[1]));
  }, { fresh: !!o.fresh, seen: SEEN, ls: o.ls || [] });
  await p.addInitScript(() => {
    // every panel/toast/tip that shows itself, with the time it came (for the idle checks)
    window.__pops = []; const seen = new Set();
    setInterval(() => {
      const t = Math.round(performance.now() / 1000);
      document.querySelectorAll('[role=dialog], [role=alertdialog], [role=status], [role=alert], [role=region], .sl-nudge, .keep-nudge, .sl-tour-tip, .sl-coach-tip, .sl-ev-toast, #xm-toast, .slp-toast, .xm-pt, #sl-level, #tour-layer, #wn-sheet, #xm-welcome, #sl-ann, #sl-welcome, #sl-idea, #sl-fest-banner, #slp-card, #intro, #intro-skip').forEach((el) => {
        if (el.hidden || el.closest('[hidden]')) return; const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return;
        const r = el.getBoundingClientRect(); if (r.width < 40 || r.height < 20 || r.bottom < 0 || r.top > innerHeight) return;
        if ((el.textContent || '').trim().length < 2 && !/^intro/.test(el.id)) return; // (empty live regions)
        if (cs.position !== 'fixed' && cs.position !== 'sticky' && !/^(sl-fest-banner|slp-card)$/.test(el.id)) return;
        const k = el.id || String(el.className).split(' ')[0]; if (seen.has(k)) return; seen.add(k);
        window.__pops.push({ t, k, txt: (el.innerText || '').replace(/\s+/g, ' ').slice(0, 70) });
      });
    }, 500);
  });
  const t0 = Date.now();
  await p.goto(BASE + PAGE + (o.q ? '?' + o.q : ''), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 });
  p.readyMs = Date.now() - t0;
  await p.waitForTimeout(o.wait == null ? 2500 : o.wait);
  return { ctx, p };
}
// a point of the Santa-hat picture (fractions of its width/height) on screen, for the logo drawn by `sel` - the hat's own
// transforms, worked out here independently of the page's code
const hatPt = (p, sel, fx, fy) => p.evaluate((a) => {
  const svg = document.querySelector(a.sel), g = document.getElementById('mark-snake'), im = g && g.querySelector('.xm-hat image'); if (!svg || !im) return null;
  let m = new DOMMatrix();
  for (let n = im; n && n !== g.parentNode; n = n.parentNode) { const tl = n.transform && n.transform.baseVal; if (tl && tl.numberOfItems) { const q = tl.consolidate().matrix; m = new DOMMatrix([q.a, q.b, q.c, q.d, q.e, q.f]).multiply(m); } }
  const pt = new DOMPoint(im.x.baseVal.value + a.fx * im.width.baseVal.value, im.y.baseVal.value + a.fy * im.height.baseVal.value).matrixTransform(m).matrixTransform(svg.getScreenCTM());
  return { x: pt.x, y: pt.y };
}, { sel, fx, fy });
const HERO = '#sl-hero svg.snake-s', HEAD = '.sl-header .sl-title svg.snake-s';
const POM = [0.1848, 0.5799], BRIM = [0.62, 0.86], CROWN = [0.62, 0.45];
// the colour of the rendered page at one point (to check the pom-pom really is there: white)
async function pixel(p, x, y) {
  const f = path.join(os.tmpdir(), 'p17-px-' + process.pid + '.png');
  await p.screenshot({ path: f, clip: { x: Math.round(x) - 1, y: Math.round(y) - 1, width: 3, height: 3 } });
  const out = execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB")\nw,h=im.size\nprint(*im.getpixel((w//2,h//2)))', f]).toString().trim().split(' ').map(Number);
  fs.unlinkSync(f); return out;
}
const cvOpen = (p) => p.evaluate(() => !!document.querySelector('#sl-cv:not([hidden])'));
// (#intro while the page is still loading = the "Loading SnakeList..." cover every visit has; the opening animation itself
// always shows its Skip button, #intro-skip - that one counts)
const idle = async (p, secs) => { await p.mouse.move(5, 300); await p.waitForTimeout(secs * 1000); return p.evaluate((rs) => window.__pops.filter((x) => !(x.k === 'intro' && x.t <= rs)), Math.ceil(p.readyMs / 1000) + 1); };
const scrollIntoList = async (p) => { await p.evaluate(() => { const t = document.querySelector('.tabs') || document.querySelector('#grid'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 80); }); await p.waitForTimeout(1200); };

(async () => {
  const b = await chromium.launch();
  let o;

  /* ================= Presentation mode ================= */
  if (!process.env.ONLY_VIDEO) {
  console.log('--- presentation mode: normal visitor (off)');
  o = await open(b, {});
  let st = await o.p.evaluate(() => ({ cls: document.documentElement.classList.contains('sl-present'), on: window.SL_PRESENT && window.SL_PRESENT.on, pill: !!document.querySelector('.sl-pres-pill'), from: localStorage.getItem('sl-start-from') }));
  ok(!st.cls && st.on === false && !st.pill && st.from === null, 'off by default: no class, no pill, settings read as they are ' + JSON.stringify(st));
  await o.ctx.close();

  console.log('--- presentation mode: ?present=1, brand-new visitor (worst case: no "seen" flags at all)');
  o = await open(b, { fresh: true, q: 'present=1', wait: 0 });
  st = await o.p.evaluate(() => ({ on: window.SL_PRESENT.on, cls: document.documentElement.classList.contains('sl-present'), quick: window.SL_QUICK_REOPEN, stored: localStorage['sl-present'],
    realTour: localStorage['sl-tour-seen'] === undefined ? null : localStorage['sl-tour-seen'], realLevel: localStorage['sl-level-seen'] === undefined ? null : localStorage['sl-level-seen'],
    introMarks: window.SL_INTRO_TL ? Object.keys(window.SL_INTRO_TL.marks) : [] }));
  ok(st.on && st.cls && st.stored === '1', 'on with ?present=1 and remembered (localStorage sl-present=1)');
  ok(st.quick === true, 'no opening animation: SnakeList opens straight on the photo (SL_QUICK_REOPEN) - ready in ' + o.p.readyMs + ' ms');
  ok(st.realTour === null && st.realLevel === null, 'the real "seen" settings are not written (tutorial / level choice still unseen underneath)');
  const pill = await o.p.evaluate(() => { const e = document.querySelector('.sl-pres-pill'); if (!e) return null; const r = e.getBoundingClientRect(), h = document.querySelector('#sl-hero .hero-title').getBoundingClientRect(); return { h: r.height, w: r.width, top: r.top, overLogo: !(r.bottom < h.top || r.top > h.bottom || r.right < h.left || r.left > h.right) }; });
  ok(pill && pill.h <= 30 && pill.w < 260 && !pill.overLogo, 'a small pill at the top, not over the logo ' + JSON.stringify(pill));
  await shot(o.p, 'present-on-hero-1366.jpg');
  let pops = await idle(o.p, QUICK ? 15 : 60);
  ok(pops.length === 0, 'idle 60 s on the photo: nothing came up, and no opening (no Skip button ever) ' + JSON.stringify(pops));
  await scrollIntoList(o.p);
  pops = await idle(o.p, QUICK ? 15 : 45);
  ok(pops.length === 0, 'idle 45 s in the list (new visitor): no level choice, tutorial, nudges, tips, toasts or promos ' + JSON.stringify(pops));
  await shot(o.p, 'present-on-list-1366.jpg');
  await o.p.mouse.click(5, 300);
  const q = await o.p.evaluate(() => { let a = 0, d = 0; window.SL_whenQuiet && window.SL_whenQuiet(() => { a = 1; }, false); window.SL_whenQuiet && window.SL_whenQuiet(() => { d = 1; }, true); return new Promise((r) => setTimeout(() => r({ a, d }), 1500)); });
  ok(q.d === 1 && q.a === 0, 'a message answering the user still shows; one that comes by itself does not ' + JSON.stringify(q));
  ok(o.p.errs.length === 0, 'no page errors (presentation mode) ' + o.p.errs.slice(0, 3).join(' | '));
  // still on after a reload (remembered), Settings shows it, and turns it off / on
  await o.p.goto(BASE + PAGE, { waitUntil: 'load' }); await o.p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 }); await o.p.waitForTimeout(1500);
  ok(await o.p.evaluate(() => window.SL_PRESENT.on && !!document.querySelector('.sl-pres-pill')), 'remembered after a reload without ?present');
  await o.p.click('#set-btn'); await o.p.waitForTimeout(600);
  const sw = await o.p.evaluate(() => { const s = document.getElementById('ss-present'); return s && { checked: s.getAttribute('aria-checked'), vis: !!s.getClientRects().length, label: s.closest('.sl-srow').innerText.replace(/\s+/g, ' ') }; });
  ok(sw && sw.checked === 'true' && sw.vis, 'Settings > Display: "Presentation mode" switch shows ON ' + JSON.stringify(sw));
  await shot(o.p, 'present-settings-1366.jpg');
  await o.p.click('#ss-present'); await o.p.waitForTimeout(300);
  st = await o.p.evaluate(() => ({ on: window.SL_PRESENT.on, sw: document.getElementById('ss-present').getAttribute('aria-checked'), cls: document.documentElement.classList.contains('sl-present'), pill: !!document.querySelector('.sl-pres-pill'), stored: localStorage.getItem('sl-present') }));
  ok(!st.on && st.sw === 'false' && !st.cls && !st.pill && st.stored === null, 'Settings switch turns it OFF at once ' + JSON.stringify(st));
  await o.p.click('#ss-present'); await o.p.waitForTimeout(300);
  ok(await o.p.evaluate(() => window.SL_PRESENT.on && document.getElementById('ss-present').getAttribute('aria-checked') === 'true' && !!document.querySelector('.sl-pres-pill')), 'Settings switch turns it back ON');
  await o.p.keyboard.press('Escape'); await o.p.waitForTimeout(400);
  await o.p.click('.sl-pres-pill .sl-pres-exit'); await o.p.waitForTimeout(300);
  ok(await o.p.evaluate(() => !window.SL_PRESENT.on && !document.querySelector('.sl-pres-pill') && localStorage.getItem('sl-present') === null), 'the pill\'s Exit turns it off');
  await o.ctx.close();

  console.log('--- presentation mode: returning visitor with data, hide pill, ?present=0');
  o = await open(b, { q: 'present=1', ls: [['sl-p17-data', 'kept'], ['sl-start-from', 'opening']] });
  await o.p.click('.sl-pres-pill .sl-pres-hide'); await o.p.waitForTimeout(200);
  ok(await o.p.evaluate(() => window.SL_PRESENT.on && !document.querySelector('.sl-pres-pill')), 'x hides the pill (the mode stays on)');
  pops = await idle(o.p, QUICK ? 5 : 20); await scrollIntoList(o.p); pops = pops.concat(await idle(o.p, QUICK ? 10 : 30));
  ok(pops.length === 0, 'returning visitor, idle on the photo and the list: nothing came up ' + JSON.stringify(pops));
  await o.p.goto(BASE + PAGE + '?present=0', { waitUntil: 'load' }); await o.p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
  st = await o.p.evaluate(() => ({ on: window.SL_PRESENT.on, data: localStorage.getItem('sl-p17-data'), from: localStorage.getItem('sl-start-from') }));
  ok(!st.on && st.data === 'kept' && st.from === 'opening', '?present=0 turns it off; data and the user\'s own settings are as they were ' + JSON.stringify(st));
  ok(o.p.errs.length === 0, 'no page errors ' + o.p.errs.slice(0, 3).join(' | '));
  await o.ctx.close();

  }
  /* ================= Pom-pom video: disabled (the default) ================= */
  console.log('--- class video: DISABLED by default');
  for (const q2 of ['', 'classvideo=1', 'classvideo-test=1']) {
    o = await open(b, { q: q2 });
    const d = await o.p.evaluate(() => ({ en: window.SL_CLASSVIDEO && window.SL_CLASSVIDEO.enabled, hit: document.querySelectorAll('.sl-cv-hit').length, key: document.querySelectorAll('.sl-cv-key').length, dlg: !!document.getElementById('sl-cv') }));
    const pt = await hatPt(o.p, HERO, POM[0], POM[1]);
    const y0 = await o.p.evaluate(() => scrollY);
    if (pt) await o.p.mouse.click(pt.x, pt.y); await o.p.waitForTimeout(500);
    ok(d.en === false && !d.hit && !d.key && !d.dlg && !(await cvOpen(o.p)), 'disabled' + (q2 ? ' (?' + q2 + (q2 === 'classvideo-test=1' ? ' without a video' : '') + ')' : '') + ': nothing added, the pom-pom click opens nothing ' + JSON.stringify(d));
    if (!q2) {
      const foc = await o.p.evaluate(() => [...document.querySelectorAll('button, [tabindex]')].some((e) => /class video/i.test(e.getAttribute('aria-label') || '')));
      ok(!foc, 'disabled: no focusable class-video control anywhere');
    }
    await o.ctx.close();
  }

  /* ================= Pom-pom video: test mode ================= */
  if (!VIDEO) { ok(false, 'VIDEO=<small mp4 outside the repo> is needed for the player tests'); }
  else for (const vp of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
    const phone = vp.width < 600, tag = vp.width + 'x' + vp.height;
    console.log('--- class video, test mode, ' + tag);
    o = await open(b, { vp, q: TESTQ, dsf: phone ? 3 : 1 });
    const p = o.p;
    await p.evaluate(() => { window.__p17marker = 'still here'; });
    for (const [name, sel] of [['photo logo', HERO], ['header logo', HEAD]]) {
      if (sel === HEAD) {
        await p.waitForFunction(() => { const h = document.getElementById('sl-hero'); return !h || h.hidden || !h.classList.contains('hero-leaving') || getComputedStyle(h).display === 'none'; }, null, { timeout: 8000 }).catch(() => {});
        await p.waitForTimeout(1500);
        await p.evaluate(() => { const t = document.querySelector('.sl-header .sl-title'); window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + scrollY - 200)); });
      }
      await p.waitForTimeout(1700); // (the hit area follows the layout: re-placed on resize and every 1.5 s)
      const pt = await hatPt(p, sel, POM[0], POM[1]);
      if (pt.y < 4) { await p.evaluate((d) => window.scrollBy(0, d), pt.y - 120); await p.waitForTimeout(600); Object.assign(pt, await hatPt(p, sel, POM[0], POM[1])); }
      const px = await pixel(p, pt.x, pt.y);
      ok(px[0] > 130 && px[2] > 110 && Math.max(...px) - Math.min(...px) < 60, tag + ' ' + name + ': the rendered pom-pom is there (whitish pixel ' + px.join(',') + '; the S around it is green ~90,180,70)');
      const hit = await p.evaluate((a) => { const c = [...document.querySelectorAll(a.sel + ' > circle.sl-cv-hit')][0]; if (!c) return null; const r = c.getBoundingClientRect(); const e = document.elementFromPoint(a.x, a.y); return { d: Math.round(r.width * 10) / 10, top: e && e.classList && e.classList.contains('sl-cv-hit') }; }, { sel, x: pt.x, y: pt.y });
      ok(hit && hit.top && hit.d >= (phone || sel === HEAD ? 4.5 : 9), tag + ' ' + name + ': invisible hit area on the pom-pom, ' + (hit && hit.d) + ' px across, on top');
      const y2 = await p.evaluate(() => scrollY);
      if (phone) await p.touchscreen.tap(pt.x, pt.y); else await p.mouse.click(pt.x, pt.y);
      await p.waitForTimeout(500);
      const pl = await p.evaluate(() => { const d = document.getElementById('sl-cv'), v = d && d.querySelector('video'); const s = d && d.querySelector('.sl-cv-stage').getBoundingClientRect(); return d && { open: !d.hidden, paused: v.paused, src: v.currentSrc || v.src, ratio: s.width / s.height, inView: s.left >= 0 && s.right <= innerWidth + 1 && s.top >= 0 && s.bottom <= innerHeight + 1, focus: d.contains(document.activeElement) }; });
      ok(pl && pl.open && pl.paused && /__cv\/test\.mp4$/.test(pl.src) && Math.abs(pl.ratio - 16 / 9) < 0.02 && pl.inView && pl.focus, tag + ' ' + name + ': clicking exactly the pom-pom opens the player (16:9, on screen, paused - no autoplay, focus inside) ' + JSON.stringify(pl));
      if (sel === HERO) await shot(p, 'player-open-' + tag + '.jpg');
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      const after = await p.evaluate(() => { const h = document.getElementById('sl-hero'); return { open: !!document.querySelector('#sl-cv:not([hidden])'), y: scrollY, m: window.__p17marker, hero: h && !h.hidden && !h.classList.contains('hero-leaving') }; });
      ok(!after.open && Math.abs(after.y - y2) < 2 && after.m === 'still here' && (sel !== HERO || after.hero), tag + ' ' + name + ': Escape closes it; same scroll (' + y2 + ' -> ' + after.y + '), no reload' + (sel === HERO ? ', the cover photo is still there (not entered)' : '') + ', the logo\'s "home" did not run');
      // near misses: the brim, the hat's crown, the S, the letters -> the hit area is not there (what is on top at that point)...
      const others = [['brim', await hatPt(p, sel, BRIM[0], BRIM[1])], ['hat crown', await hatPt(p, sel, CROWN[0], CROWN[1])]];
      const sR = await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); const t = document.querySelector(s).parentNode.getBoundingClientRect(); return { s: { x: r.x + r.width * 0.5, y: r.y + r.height * 0.55 }, txt: { x: r.right + (t.right - r.right) * 0.3, y: r.y + r.height * 0.6 } }; }, sel);
      others.push(['S', sR.s], ['letters', sR.txt]);
      for (const [what, q3] of others) {
        const top = await p.evaluate((a) => { const e = document.elementFromPoint(a.x, a.y); return !!(e && e.classList && e.classList.contains('sl-cv-hit')); }, q3);
        ok(!top, tag + ' ' + name + ': the ' + what + ' is not part of the hit area');
      }
      // ...and real clicks there open nothing (on the cover photo the first click goes into SnakeList, as it always does)
      const y1 = await p.evaluate(() => scrollY);
      for (const [what, q3] of others) {
        if (phone) await p.touchscreen.tap(q3.x, q3.y); else await p.mouse.click(q3.x, q3.y);
        await p.waitForTimeout(350);
        ok(!(await cvOpen(p)), tag + ' ' + name + ': clicking the ' + what + ' does not open the video');
        if (await cvOpen(p)) await p.keyboard.press('Escape');
        if (sel === HERO) break;
        if (what === 'hat crown') break; // (a third click on the S would be the S easter egg's achievement - SnakeList's own, it covers the header)
      }
      if (sel === HEAD) { await p.evaluate((y) => window.scrollTo(0, y), y1); await p.waitForTimeout(300); }
    }
    if (!phone) {
      // the header logo still goes home when its letters are clicked
      await p.evaluate(() => window.scrollTo(0, 50)); await p.waitForTimeout(500);
      const yA = await p.evaluate(() => scrollY);
      const tx = await p.evaluate(() => { const r = document.querySelector('.sl-header .sl-title em').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      await p.waitForFunction(() => !document.querySelector('.sla-celeb, .ac-reveal'), null, { timeout: 15000 }).catch(() => {}); // (the S clicked 3 times above = the S easter-egg achievement's celebration; let it finish)
      const atEm = await p.evaluate((a) => { const e = document.elementFromPoint(a.x, a.y); return e && (e.tagName + '.' + e.className); }, tx);
      await p.mouse.click(tx.x, tx.y); await p.waitForTimeout(2500);
      const yB = await p.evaluate(() => scrollY);
      ok(yA >= 40 && yB < 5 && !(await cvOpen(p)), tag + ': the header logo\'s normal click (home, top of the page) still works, no video (scroll ' + yA + ' -> ' + yB + ', clicked ' + atEm + ')');
      // keyboard: the hidden key button after the logo, Enter and Space
      await p.waitForTimeout(1600);
      const k = await p.evaluate(() => { const b = document.querySelector('.sl-cv-key:not([hidden])'); if (!b) return null; b.focus(); const r = b.getBoundingClientRect(), c = b._svg.querySelector('circle.sl-cv-hit').getBoundingClientRect(); return { label: b.getAttribute('aria-label'), focused: document.activeElement === b, ringOnPom: Math.abs((r.x + r.width / 2) - (c.x + c.width / 2)) < 3 && Math.abs((r.y + r.height / 2) - (c.y + c.height / 2)) < 3 }; });
      ok(k && k.focused && k.ringOnPom && /class video/i.test(k.label), tag + ': keyboard: the hidden button takes the focus and shows a ring on the pom-pom ' + JSON.stringify(k));
      if (vp.width === 1366) await shot(p, 'keyboard-focus-ring-1366.jpg', { clip: await p.evaluate(() => { const r = document.querySelector('.sl-cv-key:not([hidden])').getBoundingClientRect(); return { x: Math.max(0, r.x - 60), y: Math.max(0, r.y - 30), width: 300, height: 110 }; }) });
      await p.keyboard.press('Enter'); await p.waitForTimeout(400);
      ok(await cvOpen(p), tag + ': Enter opens the player');
      // focus stays inside (Tab x12)
      let inside = true; for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); inside = inside && await p.evaluate(() => document.getElementById('sl-cv').contains(document.activeElement)); }
      ok(inside, tag + ': Tab keeps the focus inside the player');
      // play / pause / volume / mute / seek
      await p.click('#sl-cv .sl-cv-play'); await p.waitForTimeout(900);
      let v = await p.evaluate(() => { const x = document.querySelector('#sl-cv video'); return { paused: x.paused, t: x.currentTime, big: document.querySelector('#sl-cv .sl-cv-big').hidden }; });
      ok(!v.paused && v.t > 0.2 && v.big, tag + ': Play plays (t=' + v.t.toFixed(2) + ')');
      await p.click('#sl-cv .sl-cv-play'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.querySelector('#sl-cv video').paused), tag + ': Pause pauses');
      await p.click('#sl-cv .sl-cv-mute'); v = await p.evaluate(() => document.querySelector('#sl-cv video').muted);
      await p.click('#sl-cv .sl-cv-mute'); const v2 = await p.evaluate(() => document.querySelector('#sl-cv video').muted);
      ok(v === true && v2 === false, tag + ': Mute / unmute');
      const vb = await p.$eval('#sl-cv .sl-cv-vol', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, w: r.width, y: r.y + r.height / 2 }; });
      await p.mouse.click(vb.x + vb.w * 0.3, vb.y); await p.waitForTimeout(150);
      const vol = await p.evaluate(() => document.querySelector('#sl-cv video').volume);
      ok(vol > 0.15 && vol < 0.5, tag + ': the volume slider sets the volume (' + vol.toFixed(2) + ')');
      ok(await p.evaluate(() => !document.querySelector('#sl-cv .sl-cv-fs').hidden && /full screen/i.test(document.querySelector('#sl-cv .sl-cv-fs').getAttribute('aria-label'))), tag + ': Full screen button present');
      await p.click('#sl-cv .sl-cv-fs'); await p.waitForTimeout(500);
      const fsOn = await p.evaluate(() => !!document.fullscreenElement);
      if (fsOn) { await p.click('#sl-cv .sl-cv-fs'); await p.waitForTimeout(400); }
      ok(fsOn ? !(await p.evaluate(() => !!document.fullscreenElement)) : true, tag + ': Full screen ' + (fsOn ? 'goes in and out' : '(not available in this headless browser - button only)'));
      // the end: Return to SnakeList
      await p.evaluate(() => { const x = document.querySelector('#sl-cv video'); x.currentTime = Math.max(0, x.duration - 0.4); return x.play(); });
      await p.waitForFunction(() => document.querySelector('#sl-cv video').ended, null, { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(300);
      const e = await p.evaluate(() => { const r = document.querySelector('#sl-cv .sl-cv-ret'); return { endShown: !document.querySelector('#sl-cv .sl-cv-end').hidden, focus: document.activeElement === r, txt: r.textContent }; });
      ok(e.endShown && e.focus && e.txt === 'Return to SnakeList', tag + ': at the end, "Return to SnakeList" is shown and focused ' + JSON.stringify(e));
      if (vp.width === 1366) await shot(p, 'player-end-1366.jpg');
      const vids = await p.evaluate(() => [...document.querySelectorAll('video')].filter((x) => !x.paused && !x.closest('#sl-cv')).length);
      await p.click('#sl-cv .sl-cv-ret'); await p.waitForTimeout(1300);
      const r2 = await p.evaluate(() => ({ open: !!document.querySelector('#sl-cv:not([hidden])'), m: window.__p17marker, focus: document.activeElement && document.activeElement.className, others: [...document.querySelectorAll('video')].filter((x) => !x.paused).length }));
      ok(!r2.open && r2.m === 'still here' && /sl-cv-key/.test(r2.focus) && r2.others === 0 && vids === 0, tag + ': Return to SnakeList closes it, focus back on the logo, no reload, no other video playing ' + JSON.stringify(r2));
      // Space opens too; x closes
      await p.evaluate(() => document.querySelector('.sl-cv-key:not([hidden])').focus()); await p.keyboard.press(' '); await p.waitForTimeout(300);
      ok(await cvOpen(p), tag + ': Space opens the player');
      await p.click('#sl-cv .sl-cv-x'); await p.waitForTimeout(300);
      ok(!(await cvOpen(p)), tag + ': the x closes it');
    }
    ok(p.errs.length === 0, tag + ': no page errors ' + p.errs.slice(0, 3).join(' | '));
    await o.ctx.close();
  }

  if (VIDEO) {
    console.log('--- ?classvideo=1 (the route for after Christmas), test mode');
    o = await open(b, { q: TESTQ + '&classvideo=1', wait: 2500 });
    ok(await cvOpen(o.p), '?classvideo=1 opens the player once SnakeList is on screen');
    await o.p.keyboard.press('Escape'); await o.p.waitForTimeout(300);
    ok(!(await cvOpen(o.p)) && !/classvideo=1/.test(o.p.url()), 'closing it takes ?classvideo=1 out of the address (a refresh does not reopen it) - ' + o.p.url().replace(BASE, ''));
    await o.ctx.close();
    // the debug outline (evidence only): the hit area drawn on the pom-pom, big
    if (OUT) {
      o = await open(b, { q: TESTQ + '&classvideo-debug=1', dsf: 4 });
      const c = await o.p.evaluate(() => { const r = document.querySelector('#sl-hero circle.sl-cv-hit').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; });
      await o.p.screenshot({ path: path.join(OUT, 'debug-pompom-hit-area-hero-4x.jpg'), type: 'jpeg', quality: 85, clip: { x: c.x - 20, y: c.y - 14, width: 80, height: 52 } });
      await o.p.evaluate(() => document.querySelectorAll('circle.sl-cv-hit').forEach((x) => x.classList.remove('sl-cv-dbg')));
      await o.p.screenshot({ path: path.join(OUT, 'debug-pompom-no-outline-hero-4x.jpg'), type: 'jpeg', quality: 85, clip: { x: c.x - 20, y: c.y - 14, width: 80, height: 52 } });
      await o.ctx.close();
    }
  }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})().catch((e) => { console.error(e); process.exit(1); });
