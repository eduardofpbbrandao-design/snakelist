// v7.06 (3D accuracy): renders fixed views of 3D snake models for the accuracy before/after sheets.
// Like tools/3d_render_views.js, plus an eye close-up, a head-on 3/4 view (heat pits, horns) and optional movement strips.
// Views: scene (default opening view, habitat on), then habitat hidden: side, top, head (side close-up), eye (very close),
// q34 (head from the front quarter, a little below eye level: pits and horns).
// Run: python3 -m http.server $PORT --bind 127.0.0.1 (repo root)
//      PORT=$PORT OUT=<dir> [MOVE=1] [RATTLE=1] node tools/3d_render_acc.js species-id [species-id ...]
// MOVE=1: also presses Slither and saves 6 frames (move1..move6, habitat on, about 0.9 s apart).
// RATTLE=1: saves 4 idle frames with the rattle shaking (rattlesnakes only; window.__sp3d.fx.rattleNow()).
// Writes <id>__<view>.png and perf.json (load time, draw calls, triangles - software GL, relative numbers only).
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9255, BASE = 'http://127.0.0.1:' + PORT;
const OUT = process.env.OUT || 'tests/out/3d-acc'; fs.mkdirSync(OUT, { recursive: true });
const SEEN = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'];
const ids = process.argv.slice(2);
(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const perf = fs.existsSync(path.join(OUT, 'perf.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'perf.json'), 'utf8')) : {};
  for (const id of ids) {
    const ctx = await br.newContext({ viewport: { width: +(process.env.VW || 640), height: +(process.env.VH || 440) } });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(300000);
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    const move = !!process.env.MOVE;
    await pg.addInitScript(([keys, q, move]) => { for (const k of keys) localStorage.setItem(k, '1'); window.SL_3D_TEST = true; window.SL_3D_QUALITY = q; if (!move) window.matchMedia = ((mm) => (q2) => (/prefers-reduced-motion/.test(q2) ? { matches: true, media: q2, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q2)))(window.matchMedia.bind(window)); }, [SEEN, process.env.Q || 'medium', move]);
    await pg.goto(BASE + '/index.html');
    await pg.waitForFunction(() => window.SL_3D && window.SL_3D.panel, null, { timeout: 120000 });
    const t0 = Date.now();
    await pg.evaluate((id) => window.SL_3D.panel(id, null, ''), id);
    await pg.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info(), null, { timeout: 300000 });
    const tFirst = Date.now() - t0;
    await pg.evaluate(() => window.__sp3d.envReady);
    const tFull = Date.now() - t0;
    await pg.waitForTimeout(1500);
    const mem = await pg.evaluate(() => { const S = window.__sp3d, R = S.renderer, r = R.info; r.autoReset = false; r.reset(); R.render(S.scene, S.cam); const calls = r.render.calls, tris = r.render.triangles; r.autoReset = true; return { drawCalls: calls, triangles: tris, geometries: r.memory.geometries, textures: r.memory.textures }; });
    const fr = await pg.evaluate(() => new Promise((res) => { const ts = []; const f = (t) => { ts.push(t); if (ts.length < 12) requestAnimationFrame(f); else res(ts); }; requestAnimationFrame(f); }));
    const dts = fr.slice(1).map((t, i) => t - fr[i]).sort((a, b) => a - b);
    perf[id] = { firstPicture_ms: tFirst, fullDetail_ms: tFull, frame_ms_median: +dts[dts.length >> 1].toFixed(1), ...mem, errors: errs.slice(0, 2) };
    const shot = async (name) => { const b64 = await pg.evaluate(() => { window.__sp3d.frame(); return window.__sp3d.renderer.domElement.toDataURL('image/png').split(',')[1]; }); fs.writeFileSync(path.join(OUT, id + '__' + name + '.png'), Buffer.from(b64, 'base64')); };
    await shot('scene');
    if (move) {
      const btn = await pg.$('.sp3d-stage button:has-text("Slither")');
      if (btn) { await btn.click(); for (let k = 1; k <= 6; k++) { await pg.waitForTimeout(900); await shot('move' + k); } await btn.click().catch(() => {}); await pg.waitForTimeout(2500); }
    }
    if (process.env.RATTLE) {
      const ok = await pg.evaluate(() => !!(window.__sp3d.fx && window.__sp3d.fx.rattleNow && window.__sp3d.fx.rattleNow()));
      if (ok) for (let k = 1; k <= 4; k++) { await pg.waitForTimeout(260); await shot('rattle' + k); }
    }
    const views = await pg.evaluate(() => {
      const S = window.__sp3d, T = S.THREE, I = S.info(), F = I.F, g = S.group; g.updateMatrixWorld(true);
      const box = new T.Box3(); for (let i = 0; i <= 200; i++) { const x = (i / 200) * F.L, q = I.body.spine(x).clone().applyMatrix4(g.matrixWorld), r = Math.max(F.W(x), F.Hh(x)); box.expandByPoint(q.clone().addScalar(r)); box.expandByPoint(q.clone().addScalar(-r)); }
      const c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
      const hp = I.headPos.clone().applyMatrix4(g.matrixWorld), hd = I.headDir.clone().transformDirection(g.matrixWorld); hd.y = 0; hd.normalize();
      const side = new T.Vector3(-hd.z, 0, hd.x), R = Math.max(sz.x, sz.z, sz.y) * 0.5, fov = S.cam.fov * Math.PI / 180, dFit = R / Math.tan(fov / 2) * 0.95, hl = F.Hl;
      const v = (p, t) => ({ pos: [p.x, p.y, p.z], tgt: [t.x, t.y, t.z] });
      const P = S.P, eX = (P.head.eyeX || 0.3), ax = I.body.spine(eX * hl).clone().applyMatrix4(g.matrixWorld);
      const eyeP = I.eyePos && I.eyePos[0] ? I.eyePos[0].clone().applyMatrix4(g.matrixWorld) : I.body.surf(eX * hl, 0.9).p.clone().applyMatrix4(g.matrixWorld);
      const out = eyeP.clone().sub(ax); out.y = Math.max(out.y, 0); if (out.lengthSq() < 1e-12) out.copy(side); out.normalize();
      return {
        side: v(c.clone().addScaledVector(side, dFit).setY(c.y + dFit * 0.14), c),
        top: v(c.clone().add(new T.Vector3(0.0001, dFit * 1.05, dFit * 0.02)), c),
        head: v(hp.clone().addScaledVector(side, hl * 4.2).addScaledVector(hd, hl * 0.4).setY(hp.y + hl * 0.9), hp.clone().addScaledVector(hd, -hl * 0.35)),
        eye: v(eyeP.clone().addScaledVector(out, hl * 0.95).addScaledVector(hd, hl * 0.2).add(new T.Vector3(0, hl * 0.15, 0)), eyeP),
        q34: v(hp.clone().addScaledVector(hd, hl * 2.4).addScaledVector(side, hl * 1.6).setY(hp.y + hl * 0.35), hp.clone().addScaledVector(hd, -hl * 0.3)),
      };
    });
    await pg.evaluate(() => window.__sp3d.setScene(false)); await pg.waitForTimeout(300);
    for (const [name, o] of Object.entries(views)) {
      await pg.evaluate((o) => { const T = window.__sp3d.THREE; window.__sp3dCam = { pos: new T.Vector3(...o.pos), tgt: new T.Vector3(...o.tgt), near: 0.001 }; }, o);
      await pg.waitForTimeout(150); await shot(name);
    }
    perf[id].model = await pg.evaluate(() => { const P = window.__sp3d.P; return { group: P.realism || P.plan, pupil: P.head.pupil, pits: P.head.pits || null, keel: P.scales.keel || 0, horns: P.head.horns || null, loco: P.loco || null, review: P.review && P.review.status }; });
    console.error(id, JSON.stringify(perf[id]));
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'perf.json'), JSON.stringify(perf, null, 1));
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
