// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/opening-final.js [screenshot-dir]
// The opening (wall of photos -> the opening photo -> logo and words -> Scroll to continue) as ONE timeline
// (docs/audit/opening-final.md). Checked on a computer (1280 x 800) and a phone (390 x 844):
//   * no black frame and no pale frame from the first dark frame until the photo screen has settled (Chrome's screencast)
//   * the wall starts once all its photos are decoded (none still waiting when it starts), and the hand-over starts only once the
//     opening photo is decoded (it is never shown half-drawn or popping in)
//   * the logo is revealed once: when the gliding logo lands it sits exactly on the photo's own identical logo
//   * the hand-over is Web Animations (graphics chip), all on one clock: the logo glide, the wall's fade and the photo's settle
//     share one start time
//   * the opening photo: never the same as last visit, stable for the whole visit (a reload keeps it), a photo chosen in Settings
//     wins (even one that has since left the rotation), and the rotation only has photos with a recorded licence
//   * F5 (1 Dec 2026) + H7 (5 Dec 2026, Eduardo: "scrolling during the opening creates lag"): a scroll during the opening answers at
//     once - what is left of the opening plays faster - but it never carries on past the photo (nothing is kept for later); a new
//     scroll on the photo then goes on down into SnakeList at once
//   * H7 / G13: a real Skip button is on screen while the opening plays and is gone once it has ended
//   * a returning visitor gets a shorter opening than a first visit
//   * reduced motion: nothing glides - the opening fades into the photo
//   * no page errors
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/' + (process.env.PAGE || '');
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const SIZES = { computer: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } };

function inPage() {
  const L = window.__OF = { errs: [], waitingTiles: -1, photoAtHandover: null, land: null };
  const de = document.documentElement;
  // (watched from the moment the opening is in the page - it starts long before the rest of the page has arrived)
  const attach = (intro) => {
    let held = intro.classList.contains('intro-hold');
    new MutationObserver(() => {
      if (held && !intro.classList.contains('intro-hold')) { held = false; L.waitingTiles = intro.querySelectorAll('.ph.ph-wait').length; }
      if (intro.classList.contains('intro-glide') && L.photoAtHandover == null) {
        const md = document.querySelector('#sl-hero .hero-media'), im = md && md.querySelector('img:not(.hero-fill)');
        L.photoAtHandover = !!(im && im.complete && im.naturalWidth > 0 && !md.classList.contains('hm-wait'));
        const an = document.getAnimations().filter((a) => a.effect && a.effect.target && (a.effect.target.closest && (a.effect.target.closest('#intro') || a.effect.target.classList.contains('hero-media'))) && !a.animationName && !a.transitionProperty);
        L.waapi = an.length;
        Promise.all(an.map((a) => a.ready)).then(() => { const st = an.map((a) => a.startTime).filter((x) => x != null); L.startSpread = st.length ? Math.max(...st) - Math.min(...st) : -1; });
      }
      if (intro.classList.contains('intro-wipe') && !L.land) {
        const a = intro.querySelector('.intro-line'), b = document.querySelector('#sl-hero .hero-line') || document.querySelector('#sl-hero .hero-title');
        if (a && b) { const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect(); L.land = { dx: Math.abs(r1.left - r2.left), dy: Math.abs(r1.top - r2.top), dw: Math.abs(r1.width - r2.width) }; }
      }
    }).observe(intro, { attributes: true, attributeFilter: ['class'] });
  };
  const find = new MutationObserver(() => { const i = document.getElementById('intro'); if (i) { find.disconnect(); attach(i); } });
  find.observe(document, { childList: true, subtree: true });
  document.addEventListener('sl-intro-done', () => { L.doneAt = performance.now(); L.yAtDone = scrollY; });
  document.addEventListener('sl-hero-entered', () => { L.enteredAt = performance.now(); });
  L.perf0 = Date.now() - performance.now();
}
async function open(b, o) {
  const ctx = o.ctx || await b.newContext(Object.assign({}, SIZES[o.size || 'computer'], o.reduce ? { reducedMotion: 'reduce' } : {}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort()).catch(() => {});
  if (!o.keep) await p.addInitScript(([seen]) => {
    if (sessionStorage.getItem('of-seeded')) return; sessionStorage.setItem('of-seeded', '1');
    localStorage.clear();
    ['sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    // (I3: a first visit now starts with the opening clip - tests/opening-video.js checks that; here the opening itself is checked,
    // as a first visit sees it when the clip can't play: "a clip was just seen" keeps it away)
    localStorage.setItem('sl-clip-at', String(Date.now()));
    if (seen) localStorage.setItem('sl-intro-seen', '1');
  }, [!!o.seen]);
  if (o.init) await p.addInitScript(o.init);
  await p.addInitScript(inPage);
  return { ctx, p, errs };
}
const waitDone = (p, ms) => p.waitForFunction(() => window.__introDone, null, { timeout: ms || 60000 }).then(() => true, () => false);
const tl = (p) => p.evaluate(() => ({ tl: window.SL_INTRO_TL, of: window.__OF, hero: window.SL_HERO && window.SL_HERO[0], y: scrollY }));

// frames from Chrome's screencast, shrunk and measured (mean grey, share of near-black pixels)
async function screencast(ctx, p) {
  const cdp = await ctx.newCDPSession(p), frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push({ ts: f.metadata.timestamp * 1000, data: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 50, maxWidth: 400 });
  return { stop: async () => { await cdp.send('Page.stopScreencast').catch(() => {}); return frames; } };
}
async function measure(ctx, frames) {
  const an = await ctx.newPage();
  const r = await an.evaluate(async (fr) => {
    const c = document.createElement('canvas'); c.width = 80; c.height = 60; const g = c.getContext('2d', { willReadFrequently: true }); const out = [];
    for (const f of fr) { const im = new Image(); im.src = 'data:image/jpeg;base64,' + f.data; await im.decode(); g.drawImage(im, 0, 0, 80, 60);
      const px = g.getImageData(0, 0, 80, 60).data; let m = 0, blk = 0; for (let i = 0; i < px.length; i += 4) { const v = (px[i] + px[i + 1] + px[i + 2]) / 3; m += v; if (px[i] < 9 && px[i + 1] < 9 && px[i + 2] < 9) blk++; }
      out.push({ ts: f.ts, mean: m / 4800, black: blk / 4800 }); }
    return out;
  }, frames);
  await an.close(); return r;
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    const plan = {};
    for (const size of (process.env.SIZES || 'computer,phone').split(',')) {
      for (const seen of [false, true]) {
        const label = size + ', ' + (seen ? 'returning' : 'first visit');
        const s = await open(b, { size, seen });
        const sc = await screencast(s.ctx, s.p);
        await s.p.goto(BASE, { waitUntil: 'commit', timeout: 120000 });
        const done = await waitDone(s.p);
        await s.p.waitForTimeout(2500);
        const frames = await sc.stop();
        const r = await tl(s.p);
        if (SHOTS) await s.p.screenshot({ path: SHOTS + '/opening-final-' + label.replace(/[^a-z]+/gi, '-') + '.png' });
        ok(done, label + ': the opening ends');
        const m = await measure(s.ctx, frames), perf0 = r.of.perf0;
        const firstDark = m.findIndex((x) => x.mean < 90), end = perf0 + (r.of.doneAt || 0) + 2000;
        const span = firstDark < 0 ? [] : m.slice(firstDark).filter((x) => x.ts <= end);
        const black = span.filter((x) => x.black > 0.5), pale = span.filter((x) => x.mean > 150);
        ok(span.length > 3 && !black.length, label + ': no black frame (' + span.length + ' frames checked' + (black.length ? ', black at ' + black.map((x) => Math.round(x.ts - perf0)).join(', ') + ' ms' : '') + ')');
        ok(span.length > 3 && !pale.length, label + ': no pale flash between the dark opening and the photo screen' + (pale.length ? ' (at ' + pale.map((x) => Math.round(x.ts - perf0)).join(', ') + ' ms)' : ''));
        ok(r.of.waitingTiles === 0, label + ': the wall starts with all its photos decoded (' + r.of.waitingTiles + ' still waiting)');
        ok(r.of.photoAtHandover === true, label + ': the opening photo is decoded before the hand-over shows it');
        ok(r.of.waapi >= 4 && r.of.startSpread >= 0 && r.of.startSpread <= 20, label + ': the hand-over is ' + r.of.waapi + ' Web Animations on one clock (start times within ' + r.of.startSpread + ' ms)');
        ok(r.of.land && r.of.land.dx < 2.5 && r.of.land.dy < 2.5 && r.of.land.dw < 3, label + ': the logo lands exactly on the photo\'s own logo - one logo, no second reveal ' + JSON.stringify(r.of.land));
        ok(r.tl && r.tl.seen === seen, label + ': ' + (seen ? 'returning' : 'first') + ' visit recognised');
        ok(r.y === 0 && r.of.yAtDone === 0, label + ': no scroll jump when the opening ends');
        ok(!s.errs.length, label + ': no page errors' + (s.errs.length ? ': ' + s.errs.slice(0, 2).join(' | ') : ''));
        const mk = r.tl && r.tl.marks; plan[label] = { look: r.tl.T.look, glide: r.tl.T.glide, inToLanded: Math.round(r.tl.glideStart + r.tl.T.glide - mk.in), inToHand: mk.handover - mk.in, handToLand: mk.landed - mk.handover };
        console.log('   ' + label + ': ' + JSON.stringify(plan[label]));
        // the photo stays for the visit: a reload (no replay of the opening) shows the same one
        const h1 = r.hero; await s.p.reload({ waitUntil: 'commit' }); await s.p.waitForFunction(() => window.SL_HERO, null, { timeout: 30000 });
        ok((await s.p.evaluate(() => window.SL_HERO[0])) === h1, label + ': a reload keeps the same opening photo (' + h1 + ')');
        await s.ctx.close();
      }
      const f = plan[size + ', first visit'], rr = plan[size + ', returning'];
      ok(rr.look < f.look && rr.glide < f.glide, size + ': a returning visitor gets a shorter opening (look ' + rr.look + ' < ' + f.look + ' ms, glide ' + rr.glide + ' < ' + f.glide + ' ms)');
      // (measured: from the wall's start to the logo landing - a busy machine can stretch both, so only the order is checked)
      ok(rr.inToLanded < f.inToLanded, size + ': ...and it is shorter on screen too (' + rr.inToLanded + ' < ' + f.inToLanded + ' ms from the wall to the landed logo)');
    }

    // photo choice: no immediate repeat across visits, licensed photos only, Settings choice wins
    {
      const ctx = await b.newContext(SIZES.computer);
      await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
      const seq = []; let list = null, retired = null;
      for (let i = 0; i < 7; i++) {
        const p = await ctx.newPage(); // (a new tab: a new visit)
        await p.goto(BASE + '?sp=x', { waitUntil: 'commit' }); // (no opening needed to read the choice)
        await p.waitForFunction(() => window.SL_HERO, null, { timeout: 30000 });
        const r = await p.evaluate(() => ({ h: window.SL_HERO[0], list: window.SL_HERO_PHOTOS.map((x) => x[0]), retired: (window.SL_HERO_RETIRED || []).map((x) => x[0]) }));
        seq.push(r.h); list = r.list; retired = r.retired; await p.close();
      }
      ok(seq.every((h, i) => i === 0 || h !== seq[i - 1]), 'no photo twice in a row across 7 visits: ' + seq.join(', '));
      // (P17-OPEN, 16 Dec 2026: the very first visit is a random photo of the licensed hero set too - it was always the Amazon Tree Boa)
      ok(list.indexOf(seq[0]) >= 0, 'the very first visit opens on one photo of the licensed hero set: ' + seq[0]);
      ok(list.indexOf('rough-green-hq') < 0 && list.indexOf('ahaetulla-prasina') < 0 && list.indexOf('natrix-natrix') < 0, 'photos with no CC0 / CC BY licence are out of the rotation and of Settings');
      const p = await ctx.newPage();
      await p.addInitScript(() => localStorage.setItem('sl-hero-pick', 'micrurus-tener'));
      await p.goto(BASE + '?sp=x', { waitUntil: 'commit' }); await p.waitForFunction(() => window.SL_HERO, null, { timeout: 30000 });
      ok((await p.evaluate(() => window.SL_HERO[0])) === 'micrurus-tener', 'a photo chosen in Settings earlier still opens, even though it left the rotation');
      await ctx.close();
    }

    // F5 + H7: a scroll during the opening hurries it (it answers) but is not kept for later; a new scroll on the photo then goes on down
    // into SnakeList at once
    for (const size of ['computer', 'phone']) {
      const s = await open(b, { size });
      await s.p.goto(BASE, { waitUntil: 'commit', timeout: 120000 });
      await s.p.waitForFunction(() => window.SL_INTRO_TL && window.SL_INTRO_TL.marks.in, null, { timeout: 30000 });
      await s.p.waitForTimeout(400);
      const c = await s.ctx.newCDPSession(s.p);
      const scroll = async () => { if (size === 'phone') await c.send('Input.synthesizeScrollGesture', { x: 195, y: 600, yDistance: -300, speed: 1200 }).catch(() => {});
        else { await s.p.mouse.move(640, 400); await s.p.mouse.wheel(0, 300); } };
      const sk = await s.p.evaluate(() => { const b = document.getElementById('intro-skip'); return !!(b && b.tagName === 'BUTTON' && b.getBoundingClientRect().width > 30); });
      ok(sk, size + ': a Skip button is on screen while the opening plays');
      await scroll();
      const st = await s.p.evaluate(() => ({ skipped: !!window.__introSkipped, wants: !!window.__introWantsIn, y: scrollY }));
      ok(st.skipped && !st.wants && st.y === 0, size + ': a scroll during the opening hurries it (it answers at once) but is not kept for later (' + JSON.stringify(st) + ')');
      await waitDone(s.p); await s.p.waitForTimeout(2500);
      const r0 = await s.p.evaluate(() => ({ entered: !!window.__heroEntered, y: scrollY, hero: !document.getElementById('sl-hero').hidden }));
      ok(!r0.entered && r0.y === 0 && r0.hero, size + ': ...the photo stays on screen afterwards (' + JSON.stringify(r0) + ')');
      ok(!(await s.p.evaluate(() => !!document.getElementById('intro-skip'))), size + ': ...and the Skip button has gone with the opening');
      await scroll();
      const t0 = Date.now(), entered = await s.p.waitForFunction(() => window.__heroEntered, null, { timeout: 20000 }).then(() => true, () => false);
      const r = await tl(s.p);
      ok(entered && r.y === 0, size + ': a scroll on the photo goes on into SnakeList (entered ' + entered + ' after ' + (Date.now() - t0) + ' ms, at its top: ' + r.y + ')');
      ok(r.of.photoAtHandover === true, size + ': ...and the hand-over waited for the decoded photo');
      ok(!s.errs.length, size + ': no page errors when scrolling during the opening');
      await s.ctx.close();
    }

    // reduced motion: no glide, the opening fades into the photo
    {
      const s = await open(b, { size: 'computer', reduce: true });
      await s.p.goto(BASE, { waitUntil: 'commit', timeout: 120000 });
      const done = await waitDone(s.p);
      const r = await s.p.evaluate(() => ({ glide: document.getElementById('intro').classList.contains('intro-glide'), marks: window.SL_INTRO_TL.marks, lineT: getComputedStyle(document.querySelector('#intro .intro-line')).transform }));
      ok(done && !r.glide && r.marks.landed > 0 && r.lineT === 'none', 'reduced motion: nothing glides, the opening fades into the photo (' + JSON.stringify(r) + ')');
      ok(!s.errs.length, 'reduced motion: no page errors');
      await s.ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'all passed');
})();
