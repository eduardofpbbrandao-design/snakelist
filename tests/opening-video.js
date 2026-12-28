// P17 (16 Dec 2026): the clip no longer plays by itself (never approved by Eduardo - docs/quality/videos-p17.md), so the
// first-visit parts of this test fail by design until he approves a clip; tests/videos-p17.js checks that no video plays.
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/opening-video.js [frames-dir]
// I3 / H7 / H9 (5 Dec 2026): the opening clip (video/web/opening-clip*) as the start of a first visit's opening.
//   * first visit, 1280 x 800 / 390 x 844 (portrait clip) / 820 x 1180 (portrait clip): the clip starts, plays, its logo is moved
//     onto the opening's own logo and fades, and the usual hand-over (logo onto the photo) follows; the video element is gone after;
//     the bytes downloaded for it; no layout shift; no page errors; no pop-up while it plays (SL_canPrompt / SL_promptsReady say no)
//   * the Skip button is on screen during the clip, reachable with Tab, has an aria-label, and Enter ends the clip at once
//   * a scroll (wheel) during the clip ends it too
//   * it can't start in time (video held back by a slow network / slow 3G) or autoplay is blocked: the usual opening, never a stall
//   * NOTHING is downloaded for it: returning visit, reduced motion, Save-Data, a deep link (#plus, ?sp=)
//   * an occasional treat: back after 20 days away (and no clip for 40 days) it plays; back after 20 days but a clip 10 days ago it doesn't
// With a frames-dir: a recording of each first-visit run (Playwright recordVideo) is kept there.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/' + (process.env.PAGE || 'index.html');
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const DAY = 864e5;
const SIZES = {
  computer: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  tablet: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};

function inPage() {
  const L = window.__OV = { cls: 0, shifts: 0, promptDuringClip: false, popups: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { L.cls += e.value; L.shifts++; } }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
  // while the clip is on screen: can a pop-up get its turn? is any pop-up showing?
  const SEL = '#sl-welcome, .ck-bar:not([hidden]), .keep-nudge.on, .sl-nudge, #wn-sheet.open, .ff-toast.show, #sl-level.open, .xm-welcome, .sl-achbox';
  const iv = setInterval(() => {
    const c = window.SL_INTRO_TL && window.SL_INTRO_TL.clip;
    if (!c || c.gone) { if (window.__introDone) clearInterval(iv); return; }
    if ((window.SL_canPrompt && window.SL_canPrompt()) || (window.SL_promptsReady && window.SL_promptsReady())) L.promptDuringClip = true;
    [].forEach.call(document.querySelectorAll(SEL), (el) => { if (!el.hidden && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') L.popups.push(el.id || el.className); });
  }, 100);
}
async function open(b, o) {
  const ctx = await b.newContext(Object.assign({}, SIZES[o.size || 'computer'], o.reduce ? { reducedMotion: 'reduce' } : {},
    o.rec && SHOTS ? { recordVideo: { dir: SHOTS, size: { width: Math.round(SIZES[o.size || 'computer'].viewport.width / 2), height: Math.round(SIZES[o.size || 'computer'].viewport.height / 2) } } } : {}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort()).catch(() => {});
  const vids = []; // what was downloaded for the opening clip (video/web/...)
  p.on('response', async (r) => { if (!/\/video\/web\//.test(r.url())) return; let n = 0; try { n = +(await r.headerValue('content-length')) || (await r.body()).length; } catch (e) {} vids.push({ f: r.url().replace(/.*\//, ''), n, st: r.status() }); });
  if (o.slowVideo) await ctx.route(/\/video\/web\//, async (r) => { await new Promise((res) => setTimeout(res, o.slowVideo)); r.continue().catch(() => {}); });
  await p.addInitScript(([seed]) => {
    if (sessionStorage.getItem('ov-seeded')) return; sessionStorage.setItem('ov-seeded', '1');
    localStorage.clear();
    ['sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    Object.keys(seed || {}).forEach((k) => localStorage.setItem(k, typeof seed[k] === 'number' && seed[k] < 0 ? String(Date.now() + seed[k]) : String(seed[k])));
  }, [o.seed || {}]);
  if (o.init) await p.addInitScript(o.init);
  await p.addInitScript(inPage);
  if (o.slow3g) { const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 500 * 1024 / 8 * 0.8, uploadThroughput: 500 * 1024 / 8 * 0.8 }); }
  return { ctx, p, errs, vids };
}
const waitDone = (p, ms) => p.waitForFunction(() => window.__introDone, null, { timeout: ms || 60000 }).then(() => true, () => false);
const state = (p) => p.evaluate(() => ({ clip: window.SL_INTRO_TL && window.SL_INTRO_TL.clip, marks: window.SL_INTRO_TL && window.SL_INTRO_TL.marks, ov: window.__OV,
  el: !!document.querySelector('.intro-clip, #intro video'), y: scrollY, lock: document.documentElement.classList.contains('sl-intro-lock'), nav: performance.timing.navigationStart, t0: performance.timeOrigin }));
const kb = (v) => v.reduce((s, x) => s + x.n, 0);
// a first visit whose clip starts: on this shared, busy test machine the clip sometimes gives up (as designed) because the 1.2 s
// start budget ran out while the server was still streaming the page - that run is reported and tried again (at most 3 times)
async function openPlaying(b, o) {
  for (let i = 0; i < 3; i++) {
    const s = await open(b, o);
    await s.p.goto(BASE, { waitUntil: 'commit', timeout: 120000 });
    await s.p.waitForFunction(() => { const c = window.SL_INTRO_TL && window.SL_INTRO_TL.clip; return c && (c.started || c.over); }, null, { timeout: 20000 }).catch(() => {});
    const c = await s.p.evaluate(() => window.SL_INTRO_TL && window.SL_INTRO_TL.clip && { started: window.SL_INTRO_TL.clip.started, why: window.SL_INTRO_TL.clip.why });
    if ((c && c.started) || i === 2) { s.tries = i + 1; return s; }
    console.log('  (note: the clip gave up this time - ' + JSON.stringify(c) + ' - busy machine; trying again)');
    await s.ctx.close();
  }
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium' });
  const nums = {};
  try {
    // ---- first visit, three sizes: the whole clip ----
    for (const size of (process.env.SIZES || 'computer,phone,tablet').split(',')) {
      const L = 'first visit, ' + size + ' ' + SIZES[size].viewport.width + 'x' + SIZES[size].viewport.height;
      const s = await openPlaying(b, { size, rec: true });
      const started = await s.p.evaluate(() => !!(window.SL_INTRO_TL.clip && window.SL_INTRO_TL.clip.started));
      ok(started, L + ': the opening clip starts');
      const mid = await s.p.evaluate(() => { const v = document.querySelector('.intro-clip video'), sk = document.getElementById('intro-skip');
        return { src: v && v.currentSrc.replace(/.*\//, ''), lock: document.documentElement.classList.contains('sl-intro-lock'), skip: !!sk && !!sk.getAttribute('aria-label'), held: document.getElementById('intro').classList.contains('intro-hold') }; });
      ok(mid.src === (size === 'computer' ? 'opening-clip.webm' : 'opening-clip-portrait.webm'), L + ': the ' + (size === 'computer' ? 'landscape' : 'portrait') + ' clip plays (' + mid.src + ')');
      ok(mid.lock && mid.skip && mid.held, L + ': page locked, Skip button there with its label, the opening waits under the clip ' + JSON.stringify(mid));
      const done = await waitDone(s.p, 40000);
      await s.p.waitForTimeout(1500);
      const r = await state(s.p);
      ok(done, L + ': the opening ends');
      ok(r.clip.played && r.clip.gone && !r.el, L + ': the clip played to its logo, faded and its video element was removed (' + JSON.stringify({ played: r.clip.played, gone: r.clip.gone, el: r.el, k: r.clip.k }) + ')');
      ok(r.marks.landed && r.marks.landed > r.marks['clip-end'], L + ': the usual hand-over (logo onto the photo) follows the clip');
      ok(r.clip.k > 0.7 && r.clip.k < 1.5, L + ': the clip\'s logo is moved onto the opening\'s own logo (scale ' + r.clip.k + ')');
      ok(!r.ov.promptDuringClip && !r.ov.popups.length, L + ': no pop-up could show while the clip played ' + JSON.stringify(r.ov.popups.slice(0, 3)));
      ok(r.ov.cls < 0.01, L + ': no layout shift (CLS ' + r.ov.cls.toFixed(4) + ')');
      ok(r.y === 0 && !r.lock, L + ': at the top, page scrolls again');
      ok(!s.errs.length, L + ': no page errors ' + s.errs.slice(0, 2).join(' | '));
      nums[L] = { videoBytes: kb(s.vids), files: s.vids.map((x) => x.f + ' ' + x.n).join(', '), clipStart: r.marks['clip-play'], clipEnd: r.marks['clip-end'], done: r.marks.done };
      await s.ctx.close();
    }
    // ---- returning visit: nothing at all downloaded, quick as before ----
    {
      const s = await open(b, { seed: { 'sl-intro-seen': '1', 'sl-visit-at': -DAY } });
      await s.p.goto(BASE, { waitUntil: 'commit', timeout: 120000 }); const done = await waitDone(s.p); await s.p.waitForTimeout(800);
      const r = await state(s.p);
      ok(done && !r.clip && !s.vids.length && !r.el, 'returning visit (yesterday): no clip, nothing downloaded for it (' + s.vids.length + ' files)');
      ok(r.ov.cls < 0.01, 'returning visit: no layout shift (CLS ' + r.ov.cls.toFixed(4) + ')');
      nums['returning visit'] = { videoBytes: kb(s.vids), done: r.marks.done };
      await s.ctx.close();
    }
    // ---- the occasional treat ----
    for (const [seed, want, m] of [[{ 'sl-intro-seen': '1', 'sl-visit-at': -20 * DAY, 'sl-clip-at': -40 * DAY }, true, 'back after 20 days away, last clip 40 days ago: the clip plays'],
      [{ 'sl-intro-seen': '1', 'sl-visit-at': -20 * DAY, 'sl-clip-at': -10 * DAY }, false, 'back after 20 days away, but a clip 10 days ago: no clip'],
      [{ 'sl-intro-seen': '1' }, false, 'returning visitor from before the clip existed (no visit date yet): no clip']]) {
      const s = await open(b, { seed });
      await s.p.goto(BASE, { waitUntil: 'commit', timeout: 120000 });
      await s.p.waitForFunction(() => window.SL_INTRO_TL, null, { timeout: 30000 }).catch(() => {}); await s.p.waitForTimeout(300);
      const c = await s.p.evaluate(() => !!(window.SL_INTRO_TL && window.SL_INTRO_TL.clip));
      ok(c === want, m);
      await s.ctx.close();
    }
    // ---- never downloaded: reduced motion, Save-Data, deep links ----
    for (const [o, m] of [[{ reduce: true }, 'reduced motion'], [{ init: () => { try { Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' }, configurable: true }); } catch (e) {} } }, 'Save-Data'],
      [{ q: '#plus' }, 'a link to #plus'], [{ q: '?sp=naja-naja' }, 'a link to ?sp=']]) {
      const s = await open(b, o);
      await s.p.goto(BASE + (o.q || ''), { waitUntil: 'commit', timeout: 120000 }); await waitDone(s.p); await s.p.waitForTimeout(1200);
      const r = await state(s.p);
      ok(!r.clip && !s.vids.length && !r.el, m + ': no clip, nothing downloaded for it (' + s.vids.map((x) => x.f).join(', ') + ')');
      ok(!s.errs.length, m + ': no page errors ' + s.errs.slice(0, 2).join(' | '));
      await s.ctx.close();
    }
    // ---- Skip button with the keyboard during the clip ----
    {
      const s = await openPlaying(b, {});
      await s.p.waitForTimeout(1200);
      let focused = false;
      for (let i = 0; i < 6 && !focused; i++) { await s.p.keyboard.press('Tab'); focused = await s.p.evaluate(() => document.activeElement && document.activeElement.id === 'intro-skip'); }
      ok(focused, 'Skip: reached with Tab during the clip');
      const t = await s.p.evaluate(() => performance.now());
      await s.p.keyboard.press('Enter');
      await s.p.waitForFunction(() => window.SL_INTRO_TL.clip.gone, null, { timeout: 3000 }).catch(() => {});
      const r1 = await s.p.evaluate(() => ({ gone: window.SL_INTRO_TL.clip.gone, at: window.SL_INTRO_TL.marks['clip-gone'], v: window.SL_INTRO_TL.clipAt }));
      ok(r1.gone && r1.at - t < 900, 'Skip (Enter): the clip is gone ' + Math.round(r1.at - t) + ' ms later (it was at ' + r1.v + ' ms of 7000)');
      const done = await waitDone(s.p, 6000); const r = await s.p.evaluate(() => performance.now() - 0);
      ok(done, 'Skip: the opening ends ' + Math.round(r - t) + ' ms after the press (hurried hand-over)');
      ok(!s.errs.length, 'Skip: no page errors');
      await s.ctx.close();
    }
    // ---- a tap on the Skip button (phone) and a wheel scroll (computer) ----
    for (const [size, how] of [['phone', 'tap'], ['computer', 'wheel']]) {
      const s = await openPlaying(b, { size });
      await s.p.waitForTimeout(900);
      const t = await s.p.evaluate(() => performance.now());
      if (how === 'tap') await s.p.tap('#intro-skip'); else { await s.p.mouse.move(600, 400); await s.p.mouse.wheel(0, 300); }
      const done = await waitDone(s.p, 8000);
      const r = await s.p.evaluate(() => ({ now: performance.now(), y: scrollY, c: window.SL_INTRO_TL.clip }));
      ok(done && r.c.gone, how + ' during the clip: the clip ends and the opening finishes ' + Math.round(r.now - t) + ' ms later');
      ok(r.y === 0, how + ' during the clip: the page did not scroll on past the photo');
      await s.ctx.close();
    }
    // ---- can't start in time: video held back 4 s (slow connection) / slow 3G / autoplay blocked ----
    for (const [o, m] of [[{ slowVideo: 4000 }, 'video 4 s late'], [{ slow3g: true }, 'slow 3G'],
      [{ init: () => { HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('blocked', 'NotAllowedError')); }; Object.defineProperty(HTMLMediaElement.prototype, 'autoplay', { set() {}, get() { return false; }, configurable: true }); } }, 'autoplay blocked']]) {
      const s = await open(b, o);
      await s.p.goto(BASE, { waitUntil: 'commit', timeout: 300000 });
      await s.p.waitForFunction(() => window.SL_INTRO_TL && window.SL_INTRO_TL.clip && window.SL_INTRO_TL.clip.over, null, { timeout: 120000 }).catch(() => {});
      const r0 = await s.p.evaluate(() => window.SL_INTRO_TL && window.SL_INTRO_TL.clip && { why: window.SL_INTRO_TL.clip.why, played: window.SL_INTRO_TL.clip.played, at: window.SL_INTRO_TL.marks['clip-off'] - window.SL_INTRO_TL.marks.clip });
      ok(r0 && !r0.played && r0.why && r0.at < 1500, m + ': the clip gives up after ' + (r0 && r0.at) + ' ms (' + (r0 && r0.why) + ') and the usual opening plays');
      const done = await waitDone(s.p, o.slow3g ? 240000 : 30000); await s.p.waitForTimeout(800);
      const r = await state(s.p);
      ok(done && r.marks.landed && !r.el, m + ': the opening finishes normally, no video element left');
      ok(!s.errs.length, m + ': no page errors ' + s.errs.slice(0, 2).join(' | '));
      nums[m] = { videoBytes: kb(s.vids), done: r.marks.done };
      await s.ctx.close();
    }
  } finally { await b.close(); }
  console.log('numbers ' + JSON.stringify(nums, null, 1));
  console.log(fails ? fails + ' FAILED' : 'all passed');
})();
