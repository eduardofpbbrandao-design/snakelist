// Renders fixed views of 3D snake models for before/after comparison sheets (v6.68).
// Views: 'scene' (the default opening view, habitat on), then with the habitat hidden: 'side' (low, from the side of the
// head and neck), 'top' (from above), 'front' (head-on at head height), 'head' (side close-up of the head).
// Also records load timings, frame times, renderer memory and draw calls (performance before/after).
// Run: python3 -m http.server $PORT --bind 127.0.0.1 (repo root);
//      PORT=$PORT OUT=<dir> node tools/3d_render_views.js species-id [species-id ...]
// Env: Q (quality tier, default medium), VW/VH (viewport, default 640x440).
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8871, BASE = 'http://127.0.0.1:' + PORT;
const OUT = process.env.OUT || 'tests/out/3d-views'; fs.mkdirSync(OUT, { recursive: true });
const SEEN = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'];
const ids = process.argv.slice(2);
(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const perf = {};
  for (const id of ids) {
    const ctx = await br.newContext({ viewport: { width: +(process.env.VW || 640), height: +(process.env.VH || 440) } });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(300000);
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await pg.addInitScript(([keys, q]) => { for (const k of keys) localStorage.setItem(k, '1'); window.SL_3D_TEST = true; window.SL_3D_QUALITY = q; window.matchMedia = ((mm) => (q2) => (/prefers-reduced-motion/.test(q2) ? { matches: true, media: q2, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q2)))(window.matchMedia.bind(window)); }, [SEEN, process.env.Q || 'medium']);
    await pg.goto(BASE + '/index.html');
    await pg.waitForFunction(() => window.SL_3D && window.SL_3D.panel, null, { timeout: 120000 });
    const t0 = Date.now();
    await pg.evaluate((id) => window.SL_3D.panel(id, null, ''), id);
    await pg.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info(), null, { timeout: 300000 });
    const tFirst = Date.now() - t0;
    await pg.evaluate(() => window.__sp3d.envReady);
    const tFull = Date.now() - t0;
    await pg.waitForTimeout(1500);
    // frame time of the live loop (software GPU: relative numbers only)
    const fr = await pg.evaluate(() => new Promise((res) => { const ts = []; const f = (t) => { ts.push(t); if (ts.length < 12) requestAnimationFrame(f); else res(ts); }; requestAnimationFrame(f); }));
    const dts = fr.slice(1).map((t, i) => t - fr[i]).sort((a, b) => a - b);
    const mem = await pg.evaluate(() => { const S = window.__sp3d, R = S.renderer, r = R.info; r.autoReset = false; r.reset(); R.render(S.scene, S.cam); const calls = r.render.calls, tris = r.render.triangles; r.autoReset = true; return { calls, triangles: tris, geometries: r.memory.geometries, textures: r.memory.textures, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null }; });
    perf[id] = { firstPicture_ms: tFirst, fullDetail_ms: tFull, frame_ms_median: +dts[dts.length >> 1].toFixed(1), ...mem, errors: errs.slice(0, 2) };
    const views = await pg.evaluate(() => {
      const S = window.__sp3d, T = S.THREE, I = S.info(), F = I.F, g = S.group; g.updateMatrixWorld(true);
      const box = new T.Box3(); for (let i = 0; i <= 200; i++) { const x = (i / 200) * F.L, q = I.body.spine(x).clone().applyMatrix4(g.matrixWorld), r = Math.max(F.W(x), F.Hh(x)); box.expandByPoint(q.clone().addScalar(r)); box.expandByPoint(q.clone().addScalar(-r)); } // (the snake's own body - a tree snake's tree is in its group)
      const c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
      const hp = I.headPos.clone().applyMatrix4(g.matrixWorld), hd = I.headDir.clone().transformDirection(g.matrixWorld); hd.y = 0; hd.normalize();
      const side = new T.Vector3(-hd.z, 0, hd.x), R = Math.max(sz.x, sz.z, sz.y) * 0.5, fov = S.cam.fov * Math.PI / 180, dFit = R / Math.tan(fov / 2) * 0.95;
      const v = (p, t) => ({ pos: [p.x, p.y, p.z], tgt: [t.x, t.y, t.z] });
      const hl = F.Hl;
      return {
        side: v(c.clone().addScaledVector(side, dFit).setY(c.y + dFit * 0.14), c),
        top: v(c.clone().add(new T.Vector3(0.0001, dFit * 1.05, dFit * 0.02)), c),
        front: v(hp.clone().addScaledVector(hd, hl * 6).setY(hp.y + hl * 1.0), hp),
        head: v(hp.clone().addScaledVector(side, hl * 4.2).addScaledVector(hd, hl * 0.4).setY(hp.y + hl * 0.9), hp.clone().addScaledVector(hd, -hl * 0.35)),
      };
    });
    const shot = async (name) => { const b64 = await pg.evaluate(() => { window.__sp3d.frame(); return window.__sp3d.renderer.domElement.toDataURL('image/png').split(',')[1]; }); fs.writeFileSync(path.join(OUT, id + '__' + name + '.png'), Buffer.from(b64, 'base64')); };
    await shot('scene');
    await pg.evaluate(() => window.__sp3d.setScene(false)); await pg.waitForTimeout(300);
    for (const [name, o] of Object.entries(views)) {
      await pg.evaluate((o) => { const T = window.__sp3d.THREE; window.__sp3dCam = { pos: new T.Vector3(...o.pos), tgt: new T.Vector3(...o.tgt), near: 0.002 }; }, o);
      await pg.waitForTimeout(150); await shot(name);
    }
    const look = await pg.evaluate(() => { const P = window.__sp3d.P, I = window.__sp3d.info(); return { L: +I.F.L.toFixed(3), w0: +I.F.w0.toFixed(4), Hl: +I.F.Hl.toFixed(4), group: P.realism || P.plan, pattern: (P.pattern || []).map((l) => l.type + (l.count ? ':' + l.count : '')).join(' ') }; });
    perf[id].model = look;
    console.error(id, JSON.stringify(perf[id]));
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'perf.json'), JSON.stringify(perf, null, 1));
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
