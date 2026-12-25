// P18 (18 Dec 2026) "polish2": leftovers after v7.10.
//  A. Map on an upright tablet (768x1024, 834x1194, 1024x1366): the map uses the screen (about 60 % of its height, was half
//     the width), it is never taller than the screen, its zoom buttons and hint sit inside it and nothing sticks out;
//     phones (390x844, 360x780), a computer (1366x900, 1920x1080) and a phone on its side (844x390) keep their sizes.
//  B. Small text: the map toolbar's words, its hint, the "Coming soon" / "Soon" badges and the country list are at least
//     11.5 px; at 320-430 px the seven map tools sit in two tidy rows (4 + 3), none cut off, every one at least 44 px tall.
//  C. The home row "Snakes seen / Achievements / Share my sightings" is one row at 320-430 px, its buttons at least 40 px
//     tall, nothing outside the screen; Share keeps its full name for screen readers; on a computer nothing changes.
//  D. Christmas Cabin (forced 3D, software WebGL): the tree has its fir boughs (one mesh) and the sofa is the new one,
//     baubles are real sizes (radius under 9.5 cm), and the room still draws with no page errors.
// Run: python3 build-site.py, serve the repo, then PORT=<port> node tests/polish2-p18.js   (CABIN=0 skips part D)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 9422, BASE = 'http://localhost:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SEED = () => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); };
async function open(b, w, h, touch, q) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await p.addInitScript(SEED);
  await p.goto(BASE + PAGE + (q || ''), { waitUntil: 'load', timeout: 120000 });
  return { ctx, p };
}
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    // ---- A + B: the map ----
    const SIZES = [[768, 1024, 1, 1], [834, 1194, 1, 1], [1024, 1366, 1, 1], [390, 844, 1, 0], [360, 780, 1, 0], [320, 700, 1, 0], [430, 932, 1, 0], [1366, 900, 0, 0], [1920, 1080, 0, 0], [844, 390, 1, 0]];
    for (const [w, h, touch, tablet] of SIZES) {
      const tag = w + 'x' + h;
      const { ctx, p } = await open(b, w, h, !!touch, '?tab=map');
      await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 }).catch(() => {});
      await p.waitForTimeout(1500);
      const g = await p.evaluate(() => {
        const st = document.getElementById('globe-stage'), cv = document.getElementById('globe');
        const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
        const zoom = document.querySelector('.globe-zoom'), hint = document.querySelector('.globe-hint');
        return { stage: r(st), cv: r(cv), zoom: zoom && zoom.offsetParent ? r(zoom) : null, hint: hint && getComputedStyle(hint).display !== 'none' && hint.offsetParent ? r(hint) : null,
          sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight };
      });
      if (tablet) {
        ok(g.cv.h > g.cv.w / 2 + 60, `${tag}: the map is taller than half its width (${Math.round(g.cv.h)} px, half the width is ${Math.round(g.cv.w / 2)})`);
        ok(g.cv.h >= g.ih * 0.55 && g.cv.h <= g.ih - 56, `${tag}: the map is ${Math.round(g.cv.h / g.ih * 100)} % of the screen's height and shorter than the screen`);
      } else if (w > 700 && h < w && w < 1000) {
        ok(g.cv.h <= g.ih - 56 + 1, `${tag}: on its side the map still fits the screen (${Math.round(g.cv.h)} of ${g.ih})`);
      } else if (w >= 1100) {
        ok(Math.abs(g.cv.h - Math.min(g.cv.w / 2, Math.max(320, g.ih - 96))) <= 2, `${tag}: the computer's map keeps its size (${Math.round(g.cv.h)} px)`);
      } else {
        ok(Math.abs(g.cv.h - Math.round(Math.min(g.ih * 0.56, g.cv.w * 1.25))) <= 2, `${tag}: the upright phone's map keeps its size (${Math.round(g.cv.h)} px)`);
      }
      if (g.zoom) ok(g.zoom.l >= g.stage.l && g.zoom.r <= g.stage.r + 1 && g.zoom.t >= g.stage.t && g.zoom.b <= g.stage.b + 1, `${tag}: the zoom buttons are inside the map`);
      if (g.hint && g.zoom) ok(!(g.hint.r > g.zoom.l && g.hint.b > g.zoom.t && g.hint.t < g.zoom.b), `${tag}: the hint does not run under the zoom buttons`);
      ok(g.sw <= g.iw, `${tag}: nothing sticks out sideways (${g.sw} <= ${g.iw})`);
      // small text (B)
      const t = await p.evaluate(() => {
        const vis = (e) => e && e.offsetParent && e.getBoundingClientRect().width > 0;
        const tools = [...document.querySelectorAll('#mx-bar .mx-b:not(.mx-segb)')].filter(vis);
        const fs = (e, pseudo) => parseFloat(getComputedStyle(e, pseudo).fontSize);
        const sizes = tools.map(e => e.id === 'td-toggle' ? fs(e, '::after') : fs(e));
        const rows = {}; tools.forEach(e => { const k = Math.round(e.getBoundingClientRect().top); rows[k] = (rows[k] || 0) + 1; });
        const cut = tools.filter(e => e.scrollWidth > e.clientWidth + 1 || [...e.querySelectorAll('span')].some(s => s.offsetParent && s.scrollWidth > s.clientWidth + 1)).map(e => e.id);
        const hint = document.querySelector('.globe-hint'), mt = [...document.querySelectorAll('.mt-n small')].filter(vis);
        const badges = [...document.querySelectorAll('.slp-badge, .slp-chip .slp-cs')].filter(vis);
        return { min: Math.min(...sizes), n: tools.length, rows: Object.values(rows), cut, minH: Math.min(...tools.map(e => e.getBoundingClientRect().height)),
          hint: vis(hint) ? fs(hint) : null, mt: mt.length ? Math.min(...mt.map(e => fs(e))) : null, badge: badges.length ? Math.min(...badges.map(e => fs(e))) : null };
      });
      ok(t.n > 0 && t.min >= 11.5, `${tag}: the map tools' words are at least 11.5 px (smallest ${t.min} px, ${t.n} tools)`);
      ok(!t.cut.length, `${tag}: no map tool's word is cut off (${t.cut.join(', ') || 'none'})`);
      if (w <= 430 && h > w) ok(t.rows.length === 2 && t.rows[0] === 4 && t.rows[1] === 3 && t.minH >= 44, `${tag}: the seven tools sit in two rows of 4 + 3, each at least 44 px tall (${t.rows.join(' + ')}, ${Math.round(t.minH)} px)`);
      if (t.hint != null) ok(t.hint >= 11.5, `${tag}: the map's hint is ${t.hint} px`);
      if (t.mt != null) ok(t.mt >= 11.5, `${tag}: the country list's "species" is ${t.mt} px`);
      if (t.badge != null) ok(t.badge >= 11.5, `${tag}: "Coming soon" / "Soon" badges are ${t.badge} px`);
      ok(!p.errs.length, `${tag}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
      await ctx.close();
    }
    // ---- C: the home row ----
    for (const [w, h, touch] of [[320, 700, 1], [360, 780, 1], [390, 844, 1], [430, 932, 1], [768, 1024, 1], [1366, 900, 0]]) {
      const tag = 'home ' + w;
      const { ctx, p } = await open(b, w, h, !!touch);
      await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 }).catch(() => {});
      await p.waitForTimeout(1500);
      const r = await p.evaluate(() => {
        const row = document.getElementById('sl-achrow'), kids = [...row.children].filter(e => e.offsetParent && getComputedStyle(e).display !== 'none');
        const R = kids.map(e => { const b = e.getBoundingClientRect(); return { id: e.id || e.className, t: b.top, b: b.bottom, l: b.left, r: b.right, h: b.height, cy: b.top + b.height / 2 }; });
        const sh = document.getElementById('sl-share-sightings'), seen = document.querySelector('#sl-achrow .sl-seen');
        return { R, iw: innerWidth, share: sh ? { aria: sh.getAttribute('aria-label'), text: sh.textContent.trim() } : null, seenText: seen.innerText.replace(/\s+/g, ' ').trim() };
      });
      const btns = r.R.filter(k => /btn|share/.test(k.id));
      const oneRow = r.R.every(k => Math.abs(k.cy - r.R[r.R.length - 1].cy) < 12);
      if (w <= 430) {
        ok(oneRow, `${tag}: Seen, Achievements and Share are one row (${r.R.map(k => k.id + '@' + Math.round(k.cy)).join(', ')})`);
        ok(btns.length >= 2 && btns.every(k => k.h >= 40), `${tag}: the buttons are at least 40 px tall (${btns.map(k => Math.round(k.h)).join(', ')})`);
        ok(/^SEEN \d+ of 4,0\d\d$/i.test(r.seenText) || /^Seen\s*\d+\s*of/i.test(r.seenText), `${tag}: the count reads "${r.seenText}"`);
      } else ok(/^Snakes seen \d+ of/.test(r.seenText), `${tag}: a wider screen keeps "Snakes seen" (${r.seenText})`);
      ok(r.R.every(k => k.l >= 0 && k.r <= r.iw + 0.5), `${tag}: nothing outside the screen`);
      ok(r.share && r.share.aria === 'Share my sightings', `${tag}: Share keeps its full name for screen readers (shows "${r.share && r.share.text}")`);
      await ctx.close();
    }
    // ---- D: the Cabin (forced 3D) ----
    if (process.env.CABIN !== '0') {
      const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
      await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
      await p.addInitScript(() => { window.XM_CABIN_3D = 1; window.XM_CABIN_QUALITY = 0; });
      await p.addInitScript(SEED);
      await p.goto(BASE + PAGE + '?preview=events&christmas', { waitUntil: 'load', timeout: 120000 });
      await p.waitForFunction(() => window.XM && XM.cabin && document.getElementById('tab-cabin'), null, { timeout: 60000 });
      await p.evaluate(() => XM.cabin.open(true));
      const ready = await p.evaluate(() => XM.cabin.ready().then(() => true, () => false));
      ok(ready, 'cabin: the 3D room loads');
      await p.waitForFunction(() => XM.cabin.three() && !XM.cabin.three().busy(), null, { timeout: 120000 }).catch(() => {});
      const s = await p.evaluate(() => {
        const out = { fronds: 0, frondTris: 0, sofa: 0, baubleMax: 0 };
        XM.cabin.three().scene().traverse((o) => {
          if (o.userData.p18 === 'fronds') { out.fronds++; out.frondTris = o.geometry.index.count / 3; }
          if (o.userData.p18 === 'sofa') out.sofa++;
          if (o.isInstancedMesh && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius === 1 && o.geometry.parameters.widthSegments === 20) {
            const m = new o.matrix.constructor(), v = new o.position.constructor(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixScale(m); out.baubleMax = Math.max(out.baubleMax, v.x); } }
        });
        out.stats = XM.cabin.three().stats(); return out;
      });
      ok(s.fronds === 1 && s.frondTris > 3000, `cabin: the tree has its fir boughs, one mesh (${s.frondTris} triangles)`);
      ok(s.sofa === 1, 'cabin: the rebuilt sofa is in the room');
      ok(s.baubleMax > 0 && s.baubleMax < .095, `cabin: baubles are real sizes (largest radius ${(s.baubleMax * 100).toFixed(1)} cm)`);
      console.log('INFO cabin stats ' + JSON.stringify(s.stats));
      ok(!errs.length, 'cabin: no page errors (' + errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(`\n${passes} passed, ${fails} failed`);
})();
