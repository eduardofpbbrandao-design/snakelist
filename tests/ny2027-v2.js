// ny2027-v2 (28 Dec 2026, docs/quality/ny2027-v2.md) - the New Year 2027 redesign, PREVIEW ONLY (rows D28-NY-01..)
//  A. OFF      without ?ny2027preview=1 nothing of the redesign loads (no script, no class, no overlay, no panel); ?ny2027preview=0 ends it
//  B. SCENES   the preview plays every scene of the celebration (1..7), 2026 -> 2027, HAPPY NEW YEAR 2027!, the real wordmark
//  C. SKIP     Skip and Escape end it at once; Replay from the preview panel plays it again
//  D. STATE    nothing is saved: no seen flag, reward, achievement or season key is written to localStorage while it plays
//  E. RELEASE  after the end the frame loop stops, the canvas is emptied and removed, html.ny2-playing goes
//  F. HATS     every photograph with a head position gets a party hat inside its photo, never hanging below the brim (over the eyes),
//              leaning away from the face; photos without a head position get none
//  G. LOGO     the overlay's tick is the header's own tick (same paths), never the Christmas stocking (also after xmas.js re-dresses)
//  H. LAYOUT   phone 390x844, landscape 844x390, tablet 820x1180, desktop 1366x900: photo, words and controls on screen, words never
//              over the photo, no page errors
//  I. CALM     reduced motion: a still version (no rockets, no frame loop running on), words still shown; sound never starts by itself
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/ny2027-v2.js   (PART=A,B,...)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || ('http://127.0.0.1:' + (process.env.PORT || 9621) + '/');
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'A,B,C,D,E,F,G,H,I').split(',');
const T = 30000;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026'];

async function ctxOf(b, { w = 1366, h = 900, reduce = false } = {}) {
  const phone = Math.min(w, h) < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await ctx.addInitScript((keys) => {
    try { keys.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); } catch (e) {}
    // every localStorage write and every AudioContext is counted from the first moment
    window.__lsw = []; const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (this === window.localStorage) window.__lsw.push(String(k)); return set.apply(this, arguments); };
    window.__ac = 0; const A = window.AudioContext; if (A) window.AudioContext = function () { window.__ac++; return new A(...arguments); };
  }, SKIP);
  return ctx;
}
async function open(ctx, q) {
  const p = await ctx.newPage(); p.errs = []; p.reqs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('request', (r) => p.reqs.push(r.url()));
  await p.goto(BASE + PAGE + q, { waitUntil: 'load', timeout: 120000 });
  return p;
}
const ready = (p) => p.waitForFunction(() => window.SL_NY2 && document.querySelector('.ny2-panel'), null, { timeout: 120000 });
// plays a mode at n x speed (the score's own timing, only faster), watching the scenes it goes through
async function playFast(p, mode, n) {
  await p.evaluate(([mode, n]) => {
    const cur = SL_NY2.current(); if (cur) cur.finish(true);
    window.__scenes = []; window.__ended = 0; SL_NY2.speed(n);
    SL_NY2.play(mode, () => { window.__ended = Date.now(); });
    const ov = document.querySelector('.ny2-ov');
    if (ov) new MutationObserver(() => { const s = ov.getAttribute('data-scene'); if (s && window.__scenes[window.__scenes.length - 1] !== s) window.__scenes.push(s); }).observe(ov, { attributes: true, attributeFilter: ['data-scene'] });
  }, [mode, n]);
}

(async () => {
  const b = await chromium.launch();

  if (PART.includes('A')) {
    const ctx = await ctxOf(b, { w: 390, h: 844 });
    const p = await open(ctx, '');
    await p.waitForTimeout(4000);
    const s = await p.evaluate(() => ({ cls: document.documentElement.classList.contains('ny2-pv') || document.documentElement.classList.contains('ny2-cover'),
      api: typeof window.SL_NY2, ov: !!document.querySelector('.ny2-ov, .ny2-panel, .ny2-hat'), ss: sessionStorage.getItem('sl-ny2-pv') }));
    ok(!s.cls && s.api === 'undefined' && !s.ov && s.ss === null, 'A preview off: no ny2 class, API, overlay, panel or hat ' + JSON.stringify(s));
    ok(!p.reqs.some((u) => /ny2027v2\.(js|css)/.test(u)), 'A preview off: events/ny2027v2.js/.css are never requested');
    ok(p.errs.length === 0, 'A no page errors (off) ' + p.errs.slice(0, 2).join(' | '));
    // on, then =0 ends it for the tab
    await p.goto(BASE + PAGE + '?ny2027preview=1&ny2scene=none', { waitUntil: 'load', timeout: 120000 }); await ready(p);
    ok(await p.evaluate(() => document.documentElement.classList.contains('ny2-pv') && sessionStorage.getItem('sl-ny2-pv') === '1'), 'A ?ny2027preview=1 turns the preview on for this tab only (sessionStorage)');
    ok(await p.evaluate(() => localStorage.getItem('sl-ny2-pv') === null), 'A the preview switch is never put in localStorage');
    await p.goto(BASE + PAGE + '?ny2027preview=0', { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(2500);
    ok(await p.evaluate(() => !document.documentElement.classList.contains('ny2-pv') && typeof window.SL_NY2 === 'undefined' && sessionStorage.getItem('sl-ny2-pv') === null), 'A ?ny2027preview=0 switches it off again');
    await ctx.close();
  }

  if (PART.some((x) => 'BCDE'.includes(x))) {
    const ctx = await ctxOf(b, { w: 1366, h: 900 });
    const p = await open(ctx, '?ny2027preview=1&ny2scene=none&ny2photo=naja-kaouthia');
    await ready(p);
    await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => {});
    const before = await p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } window.__lsw = []; return o; });
    if (PART.includes('B') || PART.includes('D') || PART.includes('E')) {
      await playFast(p, 'visit', 3);
      // the year in the middle of the show
      await p.waitForFunction(() => document.querySelector('.ny2-ov[data-scene="3"]'), null, { timeout: T });
      const y1 = await p.evaluate(() => document.querySelector('.ny2-year').textContent.replace(/\s/g, ''));
      await p.waitForFunction(() => window.__ended, null, { timeout: 60000 });
      const sc = await p.evaluate(() => window.__scenes);
      ok(['1', '2', '3', '4', '5', '6', '7'].every((s) => sc.includes(s)), 'B every scene plays: ' + sc.join(','));
      ok(/2026/.test(y1), 'B "2026" first (' + y1 + ')');
      // replay and catch the greeting
      await playFast(p, 'visit', 2);
      await p.waitForFunction(() => document.querySelector('.ny2-ov.ny2-done.ny2-greet-in.ny2-logo-in'), null, { timeout: 60000 });
      await p.waitForTimeout(700);
      const g = await p.evaluate(() => { const ov = document.querySelector('.ny2-ov'), r = (s) => { const e = ov.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: e.textContent.replace(/\s+/g, ' ').trim(), op: +getComputedStyle(e).opacity, w: b.width, vis: getComputedStyle(e).opacity > 0.5 && b.width > 0 }; };
        const yc = ov.querySelector('.ny2-year').cloneNode(true); yc.querySelectorAll('.ny2-o').forEach((x) => x.remove());
        return { greet: r('.ny2-greet'), year: { t: yc.textContent.replace(/\s/g, '') }, wm: r('.ny2-wm'), sub: r('.ny2-sub'), photo: !!ov.querySelector('.ny2-frame img'), hat: !!ov.querySelector('.ny2-frame .ny2-hat') }; });
      ok(g.greet && g.greet.vis && /HAPPY NEW YEAR/i.test(g.greet.t), 'B HAPPY NEW YEAR is shown (' + JSON.stringify(g.greet) + ')');
      ok(g.year && /^2027!?$/.test(g.year.t), 'B 2027 after the change (' + (g.year && g.year.t) + ')');
      ok(g.wm && g.wm.vis && /nakeList/.test(g.wm.t), 'B the real SnakeList wordmark is in the finale');
      ok(g.photo && g.hat, 'B a real snake photograph with its party hat is in the scene (never only "2027" on an empty screen)');
      await p.waitForFunction(() => window.__ended, null, { timeout: 60000 });
    }
    if (PART.includes('C')) {
      await playFast(p, 'visit', 1);
      await p.waitForSelector('.ny2-ov .ny2-skip', { timeout: T }); await p.waitForTimeout(800);
      // (timed inside the page: a busy test machine makes Playwright's own click take seconds)
      const k = await p.evaluate(() => new Promise((res) => { const ov = document.querySelector('.ny2-ov'), f0 = SL_NY2.stats().frames, t0 = performance.now();
        ov.querySelector('.ny2-skip').click(); const stop = performance.now() - t0, out = ov.classList.contains('ny2-out');
        const iv = setInterval(() => { if (!ov.isConnected) { clearInterval(iv); res({ out, stop: Math.round(stop), gone: Math.round(performance.now() - t0), frames: SL_NY2.stats().frames - f0 }); } }, 10); }));
      const s = await p.evaluate(() => ({ gone: !document.querySelector('.ny2-ov'), st: SL_NY2.stats(), playing: document.documentElement.classList.contains('ny2-playing') }));
      ok(k.out && k.frames === 0 && k.stop < 1000, 'C Skip ends it at once: fading out at once, loop stopped in ' + k.stop + ' ms, ' + k.frames + ' frames after');
      ok(s.gone && k.gone < 10000, 'C ... and the overlay is removed (after ' + k.gone + ' ms; a 340 ms fade, longer on a busy machine)');
      ok(s.st.skipped >= 1 && !s.st.running && !s.playing, 'C after Skip: counted as skipped, not running, html.ny2-playing removed');
      await playFast(p, 'opening', 1); await p.waitForSelector('.ny2-ov', { timeout: T }); await p.waitForTimeout(600);
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => !document.querySelector('.ny2-ov'), null, { timeout: 5000 }).catch(() => {});
      ok(await p.evaluate(() => !document.querySelector('.ny2-ov')), 'C Escape ends it too');
      // Replay from the preview panel
      await p.evaluate(() => { const t = document.querySelector('.ny2-panel-tog'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); });
      const rep = await p.$('.ny2-panel button[data-a="replay"]');
      ok(!!rep, 'C the preview panel has Replay');
      if (rep) { await rep.click(); await p.waitForSelector('.ny2-ov', { timeout: T }).catch(() => {}); ok(await p.evaluate(() => !!document.querySelector('.ny2-ov') && SL_NY2.stats().running), 'C Replay plays it again');
        await p.evaluate(() => SL_NY2.current() && SL_NY2.current().finish(true)); await p.waitForTimeout(800); }
      const names = await p.evaluate(() => [...document.querySelectorAll('.ny2-panel button[data-a]')].map((x) => x.getAttribute('data-a')));
      ok(['opening', 'visit', 'ten', 'midnight', 'jan1', 'replay', 'hats', 'calm', 'exit'].every((n) => names.includes(n)), 'C preview controls: ' + names.join(','));
    }
    if (PART.includes('D')) {
      const after = await p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return { o, w: window.__lsw }; });
      // (sl-ev-visits is the page's own visit diary, kept from the trusted clock on every page - it must hold no New Year entry)
      const bad = after.w.filter((k) => k !== 'sl-ev-visits' && /seen|reward|ach|badge|xp|season|newyear|ny2|ny-|2027|event|ev-/i.test(k));
      const vis = JSON.parse(after.o['sl-ev-visits'] || '{}');
      ok(!vis.newyear2027 && !vis.nyEve && !vis.nyCharms && !vis.nyDays, 'D the visit diary holds no New Year visit, Eve or charm from the preview');
      ok(bad.length === 0, 'D no seen flag / reward / season key written while it played (' + (bad.join(',') || 'none') + ')');
      const added = Object.keys(after.o).filter((k) => !(k in before) && /seen|reward|ach|badge|season|newyear|ny/i.test(k));
      ok(added.length === 0, 'D localStorage has no new event keys (' + (added.join(',') || 'none') + ')');
      ok(await p.evaluate(() => window.__ac === 0), 'D no sound started by itself (no AudioContext created)');
    }
    if (PART.includes('E')) {
      await playFast(p, 'opening', 4);
      await p.waitForFunction(() => SL_NY2.stats().frames > 10, null, { timeout: T });
      const mid = await p.evaluate(() => ({ cv: document.querySelectorAll('canvas.ny2-cv').length, run: SL_NY2.stats().running }));
      ok(mid.cv === 1 && mid.run, 'E one canvas while it plays (' + mid.cv + ')');
      await p.waitForFunction(() => window.__ended, null, { timeout: 60000 }); await p.waitForTimeout(1200);
      const f1 = await p.evaluate(() => SL_NY2.stats().frames); await p.waitForTimeout(1200);
      const e = await p.evaluate(() => ({ f: SL_NY2.stats().frames, cv: document.querySelectorAll('canvas.ny2-cv').length, ov: !!document.querySelector('.ny2-ov'), run: SL_NY2.stats().running, cls: document.documentElement.classList.contains('ny2-playing') }));
      ok(e.f === f1, 'E the frame loop stops after the end (' + f1 + ' -> ' + e.f + ' frames)');
      ok(e.cv === 0 && !e.ov && !e.run && !e.cls, 'E canvas and overlay removed, not running, html.ny2-playing gone');
      ok(p.errs.length === 0, 'E no page errors ' + p.errs.slice(0, 2).join(' | '));
    }
    await ctx.close();
  }

  if (PART.includes('F')) {
    for (const [w, h] of [[1366, 900], [390, 844]]) {
      const ctx = await ctxOf(b, { w, h });
      const p = await open(ctx, '?ny2027preview=1&ny2scene=none');
      await ready(p);
      await p.evaluate(() => SL_NY2.gallery());
      await p.waitForFunction(() => [...document.querySelectorAll('.ny2-gal img')].every((i) => i.complete && i.naturalWidth), null, { timeout: 90000 }).catch(() => {});
      const r = await p.evaluate(() => [...document.querySelectorAll('.ny2-gph')].map((box) => {
        const k = box.getAttribute('data-k'), hat = box.querySelector('.ny2-hat'), img = box.querySelector('img');
        if (!hat) return { k, hat: false };
        const i = hat.__ny2, L = hat.parentNode.getBoundingClientRect(), B = box.getBoundingClientRect(), H = hat.getBoundingClientRect(), P = SL_NY2.hats[k];
        const ax = L.left + i.x, ay = L.top + i.y;
        const rot = i.rot * Math.PI / 180, allow = (i.w / 2) * Math.abs(Math.sin(rot)) + i.h * (1 - i.ay) + 2;
        const cx = (H.left + H.right) / 2, fwd = P[4] ? -1 : 1;
        return { k, hat: true, img: !!(img && img.naturalWidth),
          inside: H.left >= B.left - 1 && H.right <= B.right + 1 && H.top >= B.top - 1 && H.bottom <= B.bottom + 1,
          anchorIn: ax > B.left && ax < B.right && ay > B.top && ay < B.bottom,
          below: +(H.bottom - ay).toFixed(1), allow: +allow.toFixed(1),
          forward: Math.abs(P[5]) > 40 ? 0 : +(((cx - ax) * fwd) / i.w).toFixed(2) };
      }));
      const hatted = r.filter((x) => x.hat);
      ok(r.length === 23, 'F[' + w + '] the gallery shows all 23 photographs with a head position (' + r.length + ')');
      ok(hatted.length === r.length, 'F[' + w + '] each of them has its party hat (' + hatted.length + ')');
      ok(hatted.every((x) => x.img), 'F[' + w + '] every photo loaded');
      const out = hatted.filter((x) => !x.inside || !x.anchorIn); ok(out.length === 0, 'F[' + w + '] every hat sits inside its photo, on the head point (' + (out.map((x) => x.k).join(',') || 'all in') + ')');
      const low = hatted.filter((x) => x.below > x.allow); ok(low.length === 0, 'F[' + w + '] no hat hangs below its brim, so never over the eyes (' + (low.map((x) => x.k + ':' + x.below + '>' + x.allow).join(',') || 'none') + ')');
      const fw = hatted.filter((x) => x.forward > 0.05); ok(fw.length === 0, 'F[' + w + '] every hat leans back, away from the face (' + (fw.map((x) => x.k + ':' + x.forward).join(',') || 'none') + ')');
      const dirs = await p.evaluate(() => { const H = SL_NY2.hats; let l = 0, rr = 0, us = 0; Object.keys(H).forEach((k) => { if (Math.abs(H[k][5]) > 40) us++; else if (H[k][4]) l++; else rr++; }); return { left: l, right: rr, towardsUs: us }; });
      ok(dirs.left >= 5 && dirs.right >= 5 && dirs.towardsUs >= 1, 'F[' + w + '] tested on snakes facing left, right and towards us ' + JSON.stringify(dirs));
      // no data = no hat
      const none = await p.evaluate(() => ['lampropeltis-gentilis', 'micrurus-tener'].map((k) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:300px;height:200px'; document.body.appendChild(d); const r = SL_NY2.fillPhoto(d, k, {}); const has = !!d.querySelector('.ny2-hat'); d.remove(); return has; }));
      ok(none.every((x) => !x), 'F[' + w + '] photos without a head position get no hat');
      ok(p.errs.length === 0, 'F[' + w + '] no page errors ' + p.errs.slice(0, 2).join(' | '));
      await ctx.close();
    }
  }

  if (PART.includes('G')) {
    const ctx = await ctxOf(b, { w: 1366, h: 900 });
    const p = await open(ctx, '?ny2027preview=1&ny2scene=none');
    await ready(p);
    await playFast(p, 'visit', 3);
    await p.waitForFunction(() => document.querySelector('.ny2-ov.ny2-logo-in'), null, { timeout: 60000 });
    await p.evaluate(() => SL_NY2.speed(0.1));   // (slow the rest of the score so the finale is still on screen after the 3 s wait, on a fast machine too)
    await p.waitForTimeout(3000);   // (xmas.js re-dresses every svg.sl-tick it finds - the overlay's must stay a tick)
    const g = await p.evaluate(() => {
      const head = document.querySelector('.sl-header svg.sl-tick'), tick = document.querySelector('.ny2-ov .ny2-wm .ny2-tick');
      const paths = (s) => s ? [...s.querySelectorAll('path')].filter((x) => !x.closest('.xm-stk')).map((x) => x.getAttribute('d')).join('|') : '';
      return { has: !!tick, same: !!tick && paths(head) === paths(tick) && paths(tick).length > 0, stk: document.querySelectorAll('.ny2-ov .xm-stk').length,
        vb: tick && head ? tick.getAttribute('viewBox') === head.getAttribute('viewBox') : false, s: !!document.querySelector('.ny2-ov .ny2-wm svg.snake-s, .ny2-ov .ny2-wm .snake-s'), hatS: /newyear|ny-hat|party/i.test(document.querySelector('.ny2-ov .ny2-wm') ? document.querySelector('.ny2-ov .ny2-wm').innerHTML : '') };
    });
    ok(g.has && g.same && g.vb, 'G the overlay tick is the header\'s own tick (same viewBox and paths)');
    ok(g.stk === 0, 'G no Christmas stocking in the New Year overlay, even after xmas.js re-dresses the page (' + g.stk + ')');
    ok(g.s, 'G the wordmark uses the real snake S');
    ok(p.errs.length === 0, 'G no page errors ' + p.errs.slice(0, 2).join(' | '));
    await ctx.close();
  }

  if (PART.includes('H')) {
    for (const [w, h, name] of [[390, 844, 'phone'], [844, 390, 'landscape'], [820, 1180, 'tablet'], [1366, 900, 'desktop']]) {
      const ctx = await ctxOf(b, { w, h });
      const p = await open(ctx, '?ny2027preview=1&ny2scene=none&ny2photo=gonyosoma-oxycephalum');
      await ready(p);
      await playFast(p, 'visit', 3);
      await p.waitForFunction(() => document.querySelector('.ny2-ov.ny2-greet-in.ny2-logo-in'), null, { timeout: 60000 });
      await p.waitForTimeout(900);
      const L = await p.evaluate(() => {
        const ov = document.querySelector('.ny2-ov'), R = (s) => { const e = ov.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
        const words = ['.ny2-greet', '.ny2-year', '.ny2-sub', '.ny2-wm'].map(R).filter((x) => x && x.w > 0);
        return { lay: (ov.className.match(/ny2-L-(\w+)/) || [])[1], frame: R('.ny2-frame'), words, ctl: R('.ny2-ctl'), vw: innerWidth, vh: innerHeight };
      });
      const onScreen = (x) => x && x.l >= -1 && x.t >= -1 && x.r <= L.vw + 1 && x.b <= L.vh + 1;
      const over = (a, c) => a.l < c.r - 2 && a.r > c.l + 2 && a.t < c.b - 2 && a.b > c.t + 2;
      ok(onScreen(L.frame) && L.frame.w > 120, 'H[' + name + '] the photo is on screen (' + L.lay + ', ' + Math.round(L.frame.w) + 'x' + Math.round(L.frame.h) + ')');
      ok(L.words.length >= 3 && L.words.every(onScreen), 'H[' + name + '] HAPPY NEW YEAR, 2027 and the wordmark are fully on screen');
      ok(L.words.every((x) => !over(x, L.frame)), 'H[' + name + '] the words never cover the photo');
      ok(onScreen(L.ctl) && !over(L.ctl, L.frame), 'H[' + name + '] Skip / Sound on screen, off the photo');
      ok(p.errs.length === 0, 'H[' + name + '] no page errors ' + p.errs.slice(0, 2).join(' | '));
      await p.evaluate(() => SL_NY2.current() && SL_NY2.current().finish(true));
      await ctx.close();
    }
  }

  if (PART.includes('I')) {
    const ctx = await ctxOf(b, { w: 390, h: 844, reduce: true });
    const p = await open(ctx, '?ny2027preview=1&ny2scene=none');
    await ready(p);
    await playFast(p, 'visit', 3);
    await p.waitForSelector('.ny2-ov', { timeout: T });
    const s = await p.evaluate(() => ({ still: document.querySelector('.ny2-ov').classList.contains('ny2-still') }));
    ok(s.still, 'I reduced motion gives the still version');
    await p.waitForFunction(() => document.querySelector('.ny2-ov.ny2-greet-in'), null, { timeout: 60000 }).catch(() => {});
    const r = await p.evaluate(() => ({ greet: !!document.querySelector('.ny2-ov.ny2-greet-in'), rockets: (() => { const c = SL_NY2.current(), n = c && c.night && c.night(); return n && n.rockets ? n.rockets.length : 0; })() }));
    ok(r.greet && r.rockets === 0, 'I reduced motion still shows HAPPY NEW YEAR, with no rockets flying');
    await p.waitForFunction(() => window.__ended, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
    const f1 = await p.evaluate(() => SL_NY2.stats().frames); await p.waitForTimeout(1000);
    ok(await p.evaluate((f) => SL_NY2.stats().frames === f && !document.querySelector('canvas.ny2-cv'), f1), 'I nothing keeps running afterwards');
    ok(await p.evaluate(() => window.__ac === 0), 'I no sound without asking');
    ok(p.errs.length === 0, 'I no page errors ' + p.errs.slice(0, 2).join(' | '));
    await ctx.close();
  }

  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})().catch((e) => { console.error(e); process.exit(1); });
