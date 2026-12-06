// Measures vertical motion of the 3D snake over time ("the animations make it jump and fall").
// For every drawn frame it records, along the body, the belly's height over the ground under it (or the rest support
// for a snake on a branch), the head's height, the snake group's own height and the camera's height.
// Run: python3 -m http.server $PORT --bind 127.0.0.1 (repo root); PORT=$PORT node tools/3d_motion_probe.js [species...]
// Out: JSON summary per species and scenario on stdout. Needs Playwright + Chromium (SwiftShader).
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8871, BASE = 'http://127.0.0.1:' + PORT;
const SEEN = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'];
const species = process.argv.slice(2).length ? process.argv.slice(2) : ['python-regius', 'crotalus-atrox', 'oxyuranus-microlepidotus', 'nerodia-sipedon'];
const QUALITY = process.env.Q || 'high';
// virtual clock: once switched on, every drawn frame is 1/30 s of the snake's time however slowly the software GPU
// draws, so the animation is sampled evenly (what a viewer sees at 30 fps)
const VCLOCK = () => {
  const real = performance.now.bind(performance); let on = false, vt = 0, lastTs = -1;
  window.__vclock = () => { vt = real(); on = true; };
  performance.now = () => (on ? vt : real());
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((ts) => { if (on && ts !== lastTs) { lastTs = ts; vt += 1000 / 30; } cb(on ? vt : ts); });
};
const PROBE = () => {
  const S = window.__sp3d; window.__probe = { rec: [], tag: 'open' };
  const tick = () => {
    const S = window.__sp3d; if (!S) return;
    try {
      const I = S.info(); if (!I) { requestAnimationFrame(tick); return; }
      const F = I.F, fx = S.fx, rig = fx.test.rig, N = 64, pts = [], hs = [];
      const g = S.group; g.updateMatrixWorld(true); const gy = g.matrixWorld.elements[13];
      const cur = rig && rig.active ? rig.cur() : null, dx = rig ? rig.dx : 0;
      for (let k = 0; k <= N; k++) {
        const x = (k / N) * F.L * 0.98; let c;
        if (cur) { const i = Math.min(rig.N - 1, Math.round(x / dx)); c = { x: cur[i * 3], y: cur[i * 3 + 1], z: cur[i * 3 + 2] }; } else c = I.body.spine(x);
        pts.push([c.x, c.z]); hs.push(c.y + gy - F.Hh(x) * F.bf);
      }
      const gr = fx.groundY ? fx.groundY(pts, false) : pts.map(() => 0);
      const perch = rig ? rig.perchY : 0;
      const clr = hs.map((h, k) => +(h - Math.max(gr[k], perch || -1e9)).toFixed(5));
      window.__probe.rec.push({ t: performance.now(), tag: window.__probe.tag, clr, cam: S.cam.position.y, gy, active: !!(rig && rig.active), L: F.L });
    } catch (e) { window.__probe.err = String(e); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
function summarise(rec, Hl) {
  const by = {};
  for (const r of rec) (by[r.tag] = by[r.tag] || []).push(r);
  const out = {};
  for (const [tag, rs] of Object.entries(by)) {
    const n = rs[0].clr.length, k0 = Math.ceil(n * 0.15); // body = behind the forebody (head/neck may be raised on purpose)
    let bodyMax = -1e9, bodyRise = 0, headMax = -1e9, headRise = 0, headJump = 0, bodyJump = 0, camJump = 0, gyMax = 0;
    const head0 = rs[0].clr[0];
    let prev = null;
    for (const r of rs) {
      const body = r.clr.slice(k0); const bm = Math.max(...body); bodyMax = Math.max(bodyMax, bm);
      headMax = Math.max(headMax, r.clr[0], r.clr[1], r.clr[2]); headRise = Math.max(headRise, r.clr[0] - head0);
      gyMax = Math.max(gyMax, Math.abs(r.gy));
      if (prev) {
        for (let k = k0; k < n; k++) bodyJump = Math.max(bodyJump, Math.abs(r.clr[k] - prev.clr[k]));
        headJump = Math.max(headJump, Math.abs(r.clr[0] - prev.clr[0]));
        camJump = Math.max(camJump, Math.abs(r.cam - prev.cam));
      }
      prev = r;
    }
    const mm = (v) => +(v * 1000).toFixed(1);
    out[tag] = { frames: rs.length, secs: +((rs[rs.length - 1].t - rs[0].t) / 1000).toFixed(1), bodyClearMax_mm: mm(bodyMax), bodyStepMax_mm: mm(bodyJump), headClearMax_mm: mm(headMax), headRise_mm: mm(headRise), headStepMax_mm: mm(headJump), groupY_mm: mm(gyMax), camStepMax_mm: mm(camJump), L_m: +rs[0].L.toFixed(2) };
  }
  return out;
}
(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const all = {};
  for (const id of species) {
    const ctx = await br.newContext({ viewport: { width: +(process.env.VW || 420), height: +(process.env.VH || 320) } });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(240000);
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await pg.addInitScript(([keys, q]) => { for (const k of keys) localStorage.setItem(k, '1'); window.SL_3D_TEST = true; window.SL_3D_QUALITY = q; }, [SEEN, QUALITY]);
    await pg.addInitScript(VCLOCK);
    await pg.goto(BASE + '/index.html');
    await pg.waitForFunction(() => window.SL_3D && window.SL_3D.panel, null, { timeout: 90000 });
    await pg.evaluate((id) => window.SL_3D.panel(id, null, ''), id);
    await pg.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info(), null, { timeout: 240000 });
    await pg.evaluate(PROBE); await pg.evaluate(() => window.__vclock());
    // waits are in snake-time (virtual seconds), not wall time
    const wait = async (sec) => { const t0 = await pg.evaluate(() => performance.now()); await pg.waitForFunction(([t0, ms]) => performance.now() - t0 >= ms, [t0, sec * 1000], { timeout: 900000, polling: 200 }); };
    const tag = (t) => pg.evaluate((t) => { window.__probe.tag = t; }, t);
    const click = (re) => pg.evaluate((re) => { const b = [...document.querySelectorAll('.sp3d-stage .sp3d-b')].find((x) => new RegExp(re).test(x.textContent.trim()) && x.offsetParent && !x.hidden); if (b) { b.click(); return b.textContent.trim(); } return null; }, re);
    await wait(10); // opening + idle (breathing, head turns, tongue)
    await tag('slither'); const s1 = await click('^Slither$'); await wait(14);
    await tag('stop'); await click("^Stop slithering$"); await wait(7);
    await tag('eat'); const e1 = await click('^See it eat$'); await wait(22);
    await tag('after'); await click('^Stop eating$'); await wait(4);
    const rec = await pg.evaluate(() => window.__probe.rec);
    const err = await pg.evaluate(() => window.__probe.err);
    const Hl = await pg.evaluate(() => window.__sp3d.info().F.Hl);
    all[id] = { buttons: { slither: s1, eat: e1 }, err: err || null, pageErrors: errs.slice(0, 3), ...summarise(rec, Hl) };
    console.error(id, JSON.stringify(all[id]));
    if (process.env.DUMP) require('fs').writeFileSync(process.env.DUMP + '/' + id + '.json', JSON.stringify(rec));
    await ctx.close();
  }
  console.log(JSON.stringify(all, null, 1));
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
