// Batch build check of 3D models (v6.68 tracking, stage "tested"): opens each species in the app's 3D panel (Performance
// quality, habitat on), waits for the full model, and records: page errors, whether the model built, the body's contact
// with the ground (no floating stretch, nothing sunk: same measure as tests/viewer3d-realism.js), the head's clearance at
// rest, real length, and head-to-neck width. One page is reused; the panel is closed between species.
// Run: python3 -m http.server $PORT --bind 127.0.0.1 (repo root);
//      PORT=$PORT node tools/3d_batch_check.js OUT.json [N most popular | id id ...]
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8871, BASE = 'http://127.0.0.1:' + PORT;
const OUT = process.argv[2]; const rest = process.argv.slice(3);
const SEEN = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'];
const CHECK = () => {
  const S = window.__sp3d, I = S.info(), B = I.body, F = I.F, fx = S.fx, N = 160, pts = [];
  for (let i = 0; i <= N; i++) { const x = F.Hl * 1.2 + (i / N) * (F.L * 0.97 - F.Hl * 1.2); pts.push({ x, bel: B.surf(x, Math.PI).p, top: B.surf(x, 0).p, c: B.spine(x), r: Math.max(F.W(x), F.Hh(x)) }); }
  const gy = fx.groundY ? fx.groundY(pts.map((p) => [p.bel.x, p.bel.z]), false) : pts.map(() => 0);
  let float = 0, sink = 0, n = 0, worst = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]; if (p.x < F.Hl * 4.5) continue;
    let below = null;
    for (const q of pts) { if (Math.abs(q.x - p.x) < p.r * 6) continue; if (Math.hypot(q.c.x - p.c.x, q.c.z - p.c.z) < F.W(q.x) * 0.6 && q.top.y < p.bel.y + p.r && (below == null || q.top.y > below)) below = q.top.y; }
    const gap = (p.bel.y - Math.max(gy[i] || 0, below != null ? below : -1e9)) / p.r; n++;
    if (gap > 0.35) float++; if (gap < -0.25) sink++; if (Math.abs(gap) > Math.abs(worst)) worst = gap;
  }
  const hb = B.surf(F.Hl * 0.5, Math.PI).p, hg = fx.groundY ? fx.groundY([[hb.x, hb.z]], false)[0] : 0;
  const P = S.P;
  return { built: true, tree: !!I.tree, pose: (P.pose && P.pose.kind) || 'wave', L: +F.L.toFixed(3), headNeck: +(F.W(F.Hl * 0.75) / Math.max(1e-6, F.W(F.Hl * 1.6))).toFixed(2), headClear_mm: +((hb.y - hg) * 1000).toFixed(1), contact: { n, float, sink, worst: +worst.toFixed(2) } };
};
(async () => {
  let ids = rest;
  if (rest.length === 1 && /^\d+$/.test(rest[0])) {
    const app = fs.readFileSync(path.join(__dirname, '..', 'snakelist-synced.html'), 'utf8');
    const fame = JSON.parse(app.match(/<script type="application\/json" id="fame-data">(.*?)<\/script>/s)[1]);
    const models = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'species/3d/models.json'), 'utf8')).species;
    ids = Object.keys(fame).filter((k) => models[k] && !/f/.test((models[k].auto && models[k].auto.x) || '')).sort((a, b) => fame[b] - fame[a]).slice(0, +rest[0]);
  }
  const res = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let ctx = null, pg = null, errs = [], used = 0;
  const fresh = async () => {
    if (ctx) await ctx.close().catch(() => {});
    ctx = await br.newContext({ viewport: { width: 480, height: 360 } }); pg = await ctx.newPage(); pg.setDefaultTimeout(120000); errs = []; used = 0;
    pg.on('pageerror', (e) => errs.push(e.message));
    await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await pg.addInitScript((keys) => { for (const k of keys) localStorage.setItem(k, '1'); window.SL_3D_TEST = true; window.SL_3D_QUALITY = 'low'; }, SEEN);
    await pg.goto(BASE + '/index.html');
    await pg.waitForFunction(() => window.SL_3D && window.SL_3D.panel, null, { timeout: 120000 });
  };
  for (const id of ids) {
    if (res[id] && res[id].built) continue;
    if (!pg || used >= 25) await fresh();
    used++; const e0 = errs.length, t0 = Date.now();
    try {
      await pg.evaluate((id) => window.SL_3D.panel(id, null, ''), id);
      await pg.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info(), null, { timeout: 120000 });
      await pg.evaluate(() => window.__sp3d.envReady);
      const r = await pg.evaluate(CHECK); r.ms = Date.now() - t0; r.errors = errs.slice(e0, e0 + 2);
      res[id] = r;
      await pg.keyboard.press('Escape');
      await pg.waitForFunction(() => !window.__sp3d, null, { timeout: 30000 }).catch(() => {});
    } catch (e) { res[id] = { built: false, error: String(e).slice(0, 200), errors: errs.slice(e0, e0 + 2) }; await fresh(); }
    fs.writeFileSync(OUT, JSON.stringify(res));
    process.stderr.write(id + ' ' + JSON.stringify(res[id]).slice(0, 200) + '\n');
  }
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
