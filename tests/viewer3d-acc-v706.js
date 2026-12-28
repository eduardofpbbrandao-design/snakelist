// v7.06 (3D accuracy), browser half: real one-finger touch orbit on a phone, sidewinding only for sidewinders (with still
// contact points), the rattle shake, hood only on cobras. The anatomy tables are checked offline by viewer3d-acc-v706.mjs.
// Run: python3 build-site.py; serve the repo root; BASE=http://127.0.0.1:<port> node tests/viewer3d-acc-v706.js
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const BASE = (process.env.BASE || 'http://127.0.0.1:9255').replace(/\/$/, '');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const SEEN = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
let fails = 0; const ok = (m, c, info) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (info ? ' :: ' + info : '')); if (!c) { fails++; process.exitCode = 1; } };
async function page(br, ctxOpts) {
  const ctx = await br.newContext(ctxOpts); const pg = await ctx.newPage(); pg.setDefaultTimeout(240000);
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await pg.addInitScript((keys) => { for (const k of keys) localStorage.setItem(k, '1'); localStorage.setItem('sl-consent', 'essential'); window.SL_3D_TEST = true; }, SEEN);
  return { ctx, pg, errs };
}
async function panel(pg, id) {
  if (!/index\.html/.test(pg.url())) { await pg.goto(BASE + '/index.html'); await pg.waitForFunction(() => window.SL_3D && window.SL_3D.panel, null, { timeout: 120000 }); }
  await pg.evaluate((id) => window.SL_3D.panel(id, null, ''), id);
  await pg.waitForFunction((id) => window.__sp3d && window.__sp3d.info && window.__sp3d.info() && window.__sp3d.P && window.__sp3d.fx && window.__sp3d.fx.test.P === window.__sp3d.P, id, { timeout: 240000 });
  await pg.evaluate(() => window.__sp3d.envReady); await pg.waitForTimeout(800);
}
const clickSlither = (pg) => pg.evaluate(() => { const b = window.__sp3d.fx.buttons.slither; b.click(); return b.textContent; });
(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ARGS });
  // 1. phone: one finger orbits (real touch events through the browser, and synthetic touch pointers after the frames)
  {
    const { ctx, pg, errs } = await page(br, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await pg.goto(BASE + '/species/western-diamond-backed-rattlesnake-crotalus-atrox.html');
    await pg.click('.sp-realbtn');
    await pg.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info(), null, { timeout: 240000 }); await pg.waitForTimeout(2000);
    const r = await pg.evaluate(() => { const b = document.querySelector('.sp3d-canvas').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, ta: getComputedStyle(document.querySelector('.sp3d-canvas')).touchAction }; });
    const cdp = await ctx.newCDPSession(pg);
    const s0 = await pg.evaluate(() => ({ az: window.__sp3d.controls.st.az, el: window.__sp3d.controls.st.el, sy: scrollY }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
    for (let k = 1; k <= 12; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + k * 12, y: r.y + k * 3 }] }); await pg.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pg.waitForTimeout(1200);
    const s1 = await pg.evaluate(() => ({ az: window.__sp3d.controls.st.az, el: window.__sp3d.controls.st.el, sy: scrollY }));
    ok('phone 390: a one-finger touch drag turns the view (real touch events)', Math.abs(s1.az - s0.az) > 0.2 && s1.sy === s0.sy, JSON.stringify({ daz: +(s1.az - s0.az).toFixed(3), scroll: s1.sy - s0.sy, touchAction: r.ta }));
    const a0 = await pg.evaluate(() => { const c = document.querySelector('.sp3d-canvas'), b = c.getBoundingClientRect(), s = window.__sp3d, az0 = s.controls.st.az;
      const ev = (t, x) => c.dispatchEvent(new PointerEvent(t, { pointerId: 21, pointerType: 'touch', clientX: b.left + x, clientY: b.top + 150, bubbles: true, isPrimary: true, button: 0 }));
      ev('pointerdown', 100); for (let k = 1; k <= 6; k++) ev('pointermove', 100 + k * 15); ev('pointerup', 190); return az0; });
    await pg.waitForTimeout(700);
    const a1 = await pg.evaluate(() => window.__sp3d.controls.st.az);
    ok('phone 390: synthetic one-finger touch pointers orbit (after the camera has followed)', Math.abs(a1 - a0) > 0.05, (a1 - a0).toFixed(3));
    ok('phone: no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  const { ctx, pg, errs } = await page(br, { viewport: { width: 1100, height: 800 } });
  // 2. sidewinding: the sidewinder throws its body into lifted waves; the parts touching the sand stay put
  {
    await panel(pg, 'crotalus-cerastes');
    ok('sidewinder model: loco sidewind', (await pg.evaluate(() => window.__sp3d.P.loco)) === 'sidewind');
    await clickSlither(pg);
    await pg.waitForFunction(() => { const S = window.__sp3d.fx.test.slitherS; return S && S.side && S.ph === 'go' && S.v > S.w0 * 0.5; }, null, { timeout: 60000 }).catch(() => {});
    const sw = await pg.evaluate(() => window.__sp3d.fx.sidewinding);
    ok('Crotalus cerastes: Slither sidewinds', sw);
    const m = await pg.evaluate(async () => {
      const R = window.__sp3d.fx.test.rig, F = window.__sp3d.info().F, a = R.cur().slice(); let b = a; for (let k = 0; k < 40 && b.every((v, i) => v === a[i]); k++) { await new Promise((r) => setTimeout(r, 100)); b = R.cur().slice(); } const N = R.N; // (the next drawn frame: software GL can take longer than 100 ms per frame)
      const ys = []; for (let i = 0; i < N; i++) ys.push(a[i * 3 + 1] - F.Hh(i * R.dx) * F.bf);
      const lo = Math.min(...ys), hi = Math.max(...ys), idx = [...ys.keys()].filter((i) => i > N * 0.1 && i < N * 0.9), mv = (i) => Math.hypot(b[i * 3] - a[i * 3], b[i * 3 + 2] - a[i * 3 + 2]);
      const low = idx.filter((i) => ys[i] < lo + (hi - lo) * 0.08), high = idx.filter((i) => ys[i] > lo + (hi - lo) * 0.7), avg = (l) => l.reduce((s, i) => s + mv(i), 0) / Math.max(1, l.length);
      return { lift: (hi - lo) / F.w0, low: avg(low), high: avg(high), nLow: low.length };
    });
    ok('sidewinding: the body is lifted in waves (more than two body radii)', m.lift > 2, JSON.stringify(m));
    ok('sidewinding: the parts touching the sand move much less than the lifted parts (static contact)', m.nLow > 5 && m.low < m.high * 0.45, JSON.stringify(m));
    await clickSlither(pg);
    const back = await pg.waitForFunction(() => !window.__sp3d.fx.test.slither, null, { timeout: 60000 }).then(() => true, () => false);
    ok('sidewinding: pressed again it winds back and settles', back);
  }
  // 3. a non-sidewinder slithers by following its trail
  {
    await panel(pg, 'crotalus-atrox');
    ok('western diamondback: no sidewinding', (await pg.evaluate(() => window.__sp3d.P.loco)) !== 'sidewind');
    await clickSlither(pg); await pg.waitForTimeout(1500);
    ok('western diamondback: Slither is lateral undulation (not sidewinding)', !(await pg.evaluate(() => window.__sp3d.fx.sidewinding)) && (await pg.evaluate(() => window.__sp3d.fx.test.slither)));
    await clickSlither(pg); await pg.waitForFunction(() => !window.__sp3d.fx.test.slither || window.__sp3d.fx.test.parked, null, { timeout: 60000 }).catch(() => {});
    // 4. the rattle: the tail rises and trembles (rattlesnakes only)
    await panel(pg, 'crotalus-atrox');
    const t0 = await pg.evaluate(() => { const R = window.__sp3d.fx.test.rig; return R ? R.point(window.__sp3d.info().F.L * 0.995).y : null; });
    await pg.waitForTimeout(4000); // let the idle loop start (it resets its state when it is set up)
    const started = await pg.evaluate(() => window.__sp3d.fx.rattleNow());
    let t1 = null;
    for (let k = 0; k < 8; k++) { // the highest tail point seen over about 1.6 s
      await pg.waitForTimeout(200);
      const t = await pg.evaluate(() => { const S = window.__sp3d, R = S.fx.test.rig, F = S.info().F; return R && R.active ? { y: R.point(F.L * 0.995).y, rest: S.info().body.spine(F.L * 0.995).y, w0: F.w0 } : null; });
      if (t && (!t1 || t.y > t1.y)) t1 = t;
    }
    ok('rattlesnake: the tail rises to shake the rattle (more than one body radius)', started && t1 && t1.y - t1.rest > t1.w0, JSON.stringify({ t0, t1 }));
  }
  // 5. hood only on cobras
  {
    await panel(pg, 'naja-naja');
    ok('Indian cobra: spread hood in its raised pose', await pg.evaluate(() => !!window.__sp3d.info().F.hood && window.__sp3d.P.pose.kind === 'raised'));
    ok('Indian cobra: no rattle shake, no sidewinding', await pg.evaluate(() => !window.__sp3d.fx.rattleNow() && window.__sp3d.P.loco !== 'sidewind'));
    await panel(pg, 'walterinnesia-aegyptia');
    ok('desert black snake: no hood, not raised', await pg.evaluate(() => !window.__sp3d.info().F.hood && window.__sp3d.P.pose.kind !== 'raised'));
  }
  ok('desktop: no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close(); await br.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
})().catch((e) => { console.error(e); process.exit(1); });
