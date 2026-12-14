// Reliability tests for the "Explore in 3D" species viewer (species/3d/viewer.js).
// Run: python3 build-site.py; python3 -m http.server 8857 (repo root); node tests/viewer3d.js
// Env: BASE (default http://127.0.0.1:8857), OUT (folder for screenshots and test-results.txt; default tests/out/).
// Needs Playwright with Chromium; WebGL runs on SwiftShader. External requests are aborted, so it runs offline.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const OUT = (process.env.OUT || path.join(__dirname, 'out')).replace(/\/?$/, '/');
fs.mkdirSync(OUT, { recursive: true });
const BASE = (process.env.BASE || 'http://127.0.0.1:8857').replace(/\/$/, '') + '/species/';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const results = [];
const ok = (name, cond, info) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' :: ' + info : '')); if (!cond) process.exitCode = 1; };
const COUNT_LISTENERS = () => {
  const live = new Map(); window.__lc = live;
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  const key = (t, ty, fn, o) => { if (!t.__lid) t.__lid = Math.random().toString(36).slice(2); return t.__lid + '|' + ty + '|' + (fn && (fn.__fid || (fn.__fid = Math.random().toString(36).slice(2)))) + '|' + !!(o === true || (o && o.capture)); };
  EventTarget.prototype.addEventListener = function (ty, fn, o) { if (fn) live.set(key(this, ty, fn, o), ty); return add.call(this, ty, fn, o); };
  EventTarget.prototype.removeEventListener = function (ty, fn, o) { if (fn) live.delete(key(this, ty, fn, o)); return rem.call(this, ty, fn, o); };
  window.__lcount = () => live.size;
};

let lastCtx = null;
async function newPage(br, opts = {}) {
  if (lastCtx) await lastCtx.close().catch(() => {}); // one page at a time: software WebGL is slow and memory-hungry
  const ctx = lastCtx = await br.newContext(Object.assign({ viewport: { width: 1280, height: 900 } }, opts.ctx || {}));
  const pg = await ctx.newPage();
  const reqs = [];
  pg.on('request', (r) => reqs.push(r.url()));
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await pg.addInitScript(COUNT_LISTENERS);
  await pg.addInitScript(() => { window.SL_3D_TEST = true; });
  if (opts.init) await pg.addInitScript(opts.init);
  return { ctx, pg, reqs, errs };
}
// (v5.74: Reset and the camera buttons glide - a tween - so a view has settled only when that has finished too)
const settle = (pg) => pg.waitForFunction(() => { const c = window.__sp3d.controls, st = c.st; return !st.goal && !st.vaz && !st.vel && !st.dragging && !c.tweening; }, null, { timeout: 60000 }).catch(() => {});
const waitViewer = (pg) => pg.waitForFunction(() => window.__sp3d && document.querySelector('.sp-rl .sp3d-canvas'), null, { timeout: 90000 });

(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ARGS });

  // 1. on-demand loading, open/close/reopen x5, listener stability, one canvas
  {
    const { pg, reqs, errs } = await newPage(br);
    await pg.goto(BASE + 'western-diamond-backed-rattlesnake-crotalus-atrox.html');
    await pg.waitForTimeout(500);
    ok('three.js and viewer not loaded before opening', !reqs.some((u) => /three\.module|viewer\.js|models\.json/.test(u)));
    const base = await pg.evaluate(() => window.__lcount());
    const counts = [];
    for (let i = 0; i < 5; i++) {
      await pg.click('.sp-realbtn');
      await waitViewer(pg);
      await pg.waitForTimeout(200);
      counts.push({ open: await pg.evaluate(() => window.__lcount()), canvases: await pg.evaluate(() => document.querySelectorAll('canvas.sp3d-canvas').length), dialogs: await pg.evaluate(() => document.querySelectorAll('dialog.sp-rl').length) });
      await pg.click('.sp-rl-x');
      // the viewer is taken down on the dialog's "close" event, a task that waits behind the frame being drawn - on
      // software WebGL one frame can take seconds, so wait for the teardown (bounded) rather than a fixed 200 ms
      await pg.waitForFunction(() => !window.__sp3d && !document.querySelector('canvas.sp3d-canvas'), null, { timeout: 30000 }).catch(() => {});
      await pg.waitForTimeout(200);
      counts[i].closed = await pg.evaluate(() => window.__lcount());
      counts[i].canvasAfterClose = await pg.evaluate(() => document.querySelectorAll('canvas.sp3d-canvas').length);
    }
    ok('loaded on first open', reqs.some((u) => /three\.module\.min\.js/.test(u)) && reqs.some((u) => /3d\/viewer\.js/.test(u)));
    ok('exactly one canvas while open, every time', counts.every((c) => c.canvases === 1 && c.dialogs === 1), JSON.stringify(counts.map((c) => c.canvases)));
    ok('no canvas left after closing', counts.every((c) => c.canvasAfterClose === 0));
    ok('listener count stable across 5 open/close cycles', counts.every((c) => c.open === counts[0].open && c.closed === counts[0].closed), 'baseline ' + base + ', ' + JSON.stringify(counts.map((c) => [c.open, c.closed])));
    ok('three.js fetched once (cached module)', reqs.filter((u) => /three\.module\.min\.js/.test(u)).length === 1, String(reqs.filter((u) => /three\.module/.test(u)).length));
    ok('no page errors (atrox)', errs.length === 0, errs.join(' | '));

    // keyboard, orbit limits, zoom limits
    await pg.click('.sp-realbtn'); await waitViewer(pg);
    await pg.focus('.sp3d-canvas');
    const az0 = await pg.evaluate(() => window.__sp3d.controls.st.az);
    await pg.keyboard.press('ArrowLeft'); await settle(pg);
    const az1 = await pg.evaluate(() => window.__sp3d.controls.st.az);
    ok('arrow key orbits', Math.abs(az1 - az0 - 0.17) < 0.02, (az1 - az0).toFixed(3));
    for (let i = 0; i < 30; i++) await pg.keyboard.press('ArrowDown');
    await settle(pg);
    let st = await pg.evaluate(() => { const s = window.__sp3d, c = s.cam; return { el: s.controls.st.el * 180 / Math.PI, y: c.position.y, h: s.info().hMax }; });
    ok('cannot orbit below 8 degrees / under the ground', st.el >= 7.99 && st.y > st.h, JSON.stringify(st));
    for (let i = 0; i < 30; i++) await pg.keyboard.press('ArrowUp');
    await settle(pg);
    st = await pg.evaluate(() => window.__sp3d.controls.st.el * 180 / Math.PI);
    ok('upper orbit limit 80 degrees', st <= 80.01 && st > 79, st.toFixed(2));
    // mouse drag far down: still bounded
    const box = await (await pg.$('.sp3d-canvas')).boundingBox();
    await pg.mouse.move(box.x + box.width / 2, box.y + 50); await pg.mouse.down(); await pg.mouse.move(box.x + box.width / 2 + 300, box.y + box.height - 10, { steps: 12 }); await pg.mouse.up();
    await settle(pg);
    st = await pg.evaluate(() => { const s = window.__sp3d; return { el: s.controls.st.el * 180 / Math.PI, y: s.cam.position.y }; });
    ok('mouse drag orbit stays above ground', st.el >= 7.99 && st.y > 0, JSON.stringify(st));
    for (let i = 0; i < 25; i++) await pg.keyboard.press('+');
    await settle(pg);
    st = await pg.evaluate(() => { const s = window.__sp3d, i = s.info(); return { d: s.controls.st.d, dMin: i.dMin, near: s.cam.near, y: s.cam.position.y, h: i.hMax }; });
    ok('zoom-in stops at the near limit; camera above the body', st.d >= st.dMin * 0.999 && st.y > st.h, JSON.stringify(st));
    await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < 40; i++) await pg.mouse.wheel(0, 200);
    await settle(pg);
    st = await pg.evaluate(() => { const s = window.__sp3d, i = s.info(); return { d: s.controls.st.d, dMax: i.dMax }; });
    ok('wheel zoom-out stops at the far limit', st.d <= st.dMax * 1.001, JSON.stringify(st));
    await pg.keyboard.press('r'); await settle(pg);
    st = await pg.evaluate(() => { const s = window.__sp3d, i = s.info(); return { d: s.controls.st.d, dFit: i.dFit, el: s.controls.st.el }; });
    ok('R resets the view', Math.abs(st.d - st.dFit) / st.dFit < 0.01 && Math.abs(st.el - Math.PI / 6) < 0.01, JSON.stringify(st));
    // no spin: after release with no movement, nothing keeps moving
    await pg.waitForFunction(() => !window.__sp3d.controls.st.goal && !window.__sp3d.controls.tweening, null, { timeout: 120000 }).catch(() => {}); // software rendering is slow; wait for the reset to finish
    const az2 = await pg.evaluate(() => window.__sp3d.controls.st.az); await pg.waitForTimeout(1500);
    ok('no unexpected spin at rest', Math.abs((await pg.evaluate(() => window.__sp3d.controls.st.az)) - az2) < 1e-6);
    // touch: two synthetic touch pointers pinching apart zoom in; one finger orbits
    const one = await pg.evaluate(() => {
      const c = document.querySelector('.sp3d-canvas'), r = c.getBoundingClientRect(), s = window.__sp3d, az0 = s.controls.st.az;
      const ev = (type, id, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: r.left + x, clientY: r.top + y, bubbles: true, isPrimary: id === 11, button: 0 }));
      // (v7.06: since G30 a drag moves a target - st.taz - that the camera follows on the clock, so the turn shows a few
      // frames later, not inside this synchronous call: the drag's target, and the camera after the frames below, are checked)
      ev('pointerdown', 11, 300, 200); ev('pointermove', 11, 360, 200); const tz = s.controls.st.taz; ev('pointerup', 11, 360, 200);
      return { az0, tz };
    });
    await pg.waitForTimeout(600);
    const pinch = await pg.evaluate((o) => {
      const c = document.querySelector('.sp3d-canvas'), r = c.getBoundingClientRect(), s = window.__sp3d, d0 = s.controls.st.d, az0 = o.az0;
      const ev = (type, id, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: r.left + x, clientY: r.top + y, bubbles: true, isPrimary: id === 11, button: 0 }));
      const az1 = s.controls.st.az;
      ev('pointerdown', 11, 300, 200); ev('pointerdown', 12, 340, 200);
      for (let k = 1; k <= 10; k++) { ev('pointermove', 11, 300 - k * 10, 200); ev('pointermove', 12, 340 + k * 10, 200); }
      ev('pointerup', 11, 200, 200); ev('pointerup', 12, 440, 200);
      return { d0, d1: s.controls.st.d, dMin: s.info().dMin, orbited: Math.abs(az1 - az0) > 0.01, target: o.tz != null && Math.abs(o.tz - az0) > 0.01 };
    }, one);
    ok('one-finger touch orbits', pinch.orbited);
    ok('two-finger pinch zooms (bounded)', pinch.d1 < pinch.d0 && pinch.d1 >= pinch.dMin * 0.999, JSON.stringify(pinch));

    // views (v4.63: only Reset is shown under the model; the views still work from code)
    for (const v of ['front', 'side', 'top']) { await pg.evaluate((k) => window.__sp3d.setView(k), v); await settle(pg); }
    st = await pg.evaluate(() => window.__sp3d.controls.st.el * 180 / Math.PI);
    ok('Top view', Math.abs(st - 80) < 0.5, st.toFixed(1));

    // context loss
    const lost = await pg.evaluate(async () => {
      const gl = window.__sp3d.renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context');
      ext.loseContext(); await new Promise((r) => setTimeout(r, 300));
      const msg = document.querySelector('.sp3d-status'); const shown = msg && !msg.hidden ? msg.textContent : '';
      ext.restoreContext(); await new Promise((r) => setTimeout(r, 2500));
      return { shown, hiddenAfter: msg.hidden, canvases: document.querySelectorAll('canvas.sp3d-canvas').length };
    });
    await pg.evaluate(() => window.__sp3d.frame());
    const pix = await pg.evaluate(() => { const c = document.querySelector('.sp3d-canvas'), x = document.createElement('canvas'); x.width = 40; x.height = 40; const g = x.getContext('2d'); g.drawImage(c, 0, 0, 40, 40); const d = g.getImageData(0, 0, 40, 40).data; let v = 0; for (let i = 0; i < d.length; i += 4) v += d[i] + d[i + 1] + d[i + 2]; return v / (d.length / 4); });
    ok('context loss shows a message, restore rebuilds and renders', !!lost.shown && lost.hiddenAfter && lost.canvases === 1 && pix > 20, JSON.stringify(lost) + ' avg ' + pix.toFixed(0));
    await pg.screenshot({ path: OUT + 'test-after-context-restore.png' });

    // v4.63: only Reset stays under the model
    // v5.79: See eye shield removed, Fullscreen is an icon in the view's corner, the rest behind "Show more";
    // v6.13: Normal / Anatomy / Size vs person are a View group (with a "See more" menu of the same three when narrow)
    const bar = await pg.evaluate(() => ({ txt: [].map.call(document.querySelectorAll('.sp3d-bar button'), (b) => b.textContent),
      fsc: (document.querySelector('.sp3d-stage .sp3d-fsc') || {}).getAttribute && document.querySelector('.sp3d-stage .sp3d-fsc').getAttribute('aria-label') }));
    const wantBar = ['Reset', 'Open mouth', 'Normal', 'Anatomy', 'Size vs person', 'See it eat', 'Slither', 'Full body', 'Head close-up', 'Pattern from above', 'Show more'];
    ok('the buttons under the model (Reset, Open mouth, the View group, See it eat, Slither, camera views, Show more; Fullscreen as a corner icon)',
      wantBar.every((t) => bar.txt.includes(t)) && !bar.txt.includes('See eye shield') && bar.fsc === 'Fullscreen', JSON.stringify(bar));
    // v5.50: Compare photo and See countries sit inside the 3D view (top-right; v6.13: the buttons' first line when the view is narrow)
    const hdb = await pg.evaluate(() => [].map.call(document.querySelectorAll('.sp3d-stage .sp3d-hdb button'), (b) => b.textContent));
    ok('Compare photo and See countries in the 3D view (v5.50)', JSON.stringify(hdb) === JSON.stringify(['Compare photo', 'See countries']), JSON.stringify(hdb));
    // resize to phone width
    await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(800);
    // (the canvas follows its box through a ResizeObserver, which runs with the next frame - seconds away on software WebGL)
    await pg.waitForFunction(() => { const c = document.querySelector('.sp3d-canvas'); return c && Math.abs(c.clientWidth - c.width / (window.devicePixelRatio || 1)) < 2; }, null, { timeout: 30000 }).catch(() => {});
    const rs = await pg.evaluate(() => { const c = document.querySelector('.sp3d-canvas'); return { cw: c.clientWidth, ch: c.clientHeight, bw: c.width / (window.devicePixelRatio || 1), aspect: window.__sp3d.cam.aspect, docW: document.documentElement.scrollWidth }; });
    ok('resize to phone updates canvas and aspect; no horizontal scroll', Math.abs(rs.cw - rs.bw) < 2 && Math.abs(rs.aspect - rs.cw / rs.ch) < 0.01 && rs.docW <= 390, JSON.stringify(rs));
    await pg.screenshot({ path: OUT + 'test-resized-phone.png' });
    // v4.81: the shows take the camera and give everything back; buttons stay independent
    await pg.setViewportSize({ width: 1280, height: 900 }); await pg.waitForTimeout(500);
    const sh = await pg.evaluate(async () => {
      const s = window.__sp3d, fx = s.fx, click = (t) => [...document.querySelectorAll('.sp3d-bar button')].find((b) => b.textContent === t).click(), out = {};
      // (some steps finish a moment later on purpose - see below - so each one is waited for, drawing frames meanwhile)
      const until = async (f, n) => { for (let k = 0; k < (n || 100) && !f(); k++) { s.frame(); await new Promise((r) => setTimeout(r, 100)); } return f(); };
      // the hunt's timing follows the snake's diet (v5.78) and its captions' reading time (F58: ~75 s, the strike ~20 s in), so the
      // show is frozen step by step until the mouth opens; since v5.78 you can still turn and zoom during it (never locked)
      click('See it eat'); let mouthMax = 0;
      for (let t = 0.5; t <= 40 && mouthMax <= 0.3; t += 0.5) { fx.test.freeze(t); s.frame(); mouthMax = Math.max(mouthMax, s.mouthGoal); }
      out.eating = { show: fx.test.show && fx.test.show.name, locked: fx.locked, mouth: mouthMax, rig: fx.test.rig.active };
      click('Stop eating'); s.frame(); out.after = { show: fx.test.show, locked: fx.locked, mouth: s.mouthGoal, settling: fx.test.rig.active };
      // v6.68: the body eases back to its resting pose over 0.7 s (it used to drop there in one frame), then the rig lets go
      for (let i = 0; i < 12 && fx.test.rig.active; i++) { await new Promise((r) => setTimeout(r, 150)); s.frame(); } out.after.rig = fx.test.rig.active;
      click('Slither'); await new Promise((r) => setTimeout(r, 400)); s.frame(); out.slither = fx.test.slither && fx.test.rig.active;
      [...document.querySelectorAll('.sp3d-bar button')].find((b) => /slither/i.test(b.textContent)).click(); await until(() => !fx.test.slither, 300); // (v6.02: it slithers home first)
      out.slitherStopped = !fx.test.slither;
      // (v5.09/v5.74: one thing at a time - Open mouth ends Size vs person, as Size vs person closes the mouth)
      const scaleOn = () => [...document.querySelectorAll('.sp3d-bar button[aria-pressed=true]')].some((b) => b.textContent === 'Back to model');
      click('Size vs person'); const wasOn = await until(scaleOn); click('Open mouth'); await until(() => s.mouthGoal === 1);
      out.mouthOnly = { wasOn, scale: scaleOn(), mouth: s.mouthGoal };
      click('Size vs person'); out.mouthOnly.closedBySize = (await until(scaleOn)) && s.mouthGoal === 0;
      const back = [...document.querySelectorAll('.sp3d-bar button')].find((b) => b.textContent === 'Back to model'); if (back) back.click();
      return out;
    });
    ok('See it eat: the show opens the mouth (the camera stays yours), Stop eating gives everything back', sh.eating.show === 'eat' && !sh.eating.locked && sh.eating.mouth > 0.3 && sh.eating.rig && !sh.after.show && !sh.after.locked && sh.after.mouth === 0 && !sh.after.rig, JSON.stringify(sh));
    ok('Slither starts and stops', sh.slither && sh.slitherStopped, JSON.stringify(sh));
    ok('one thing at a time: Open mouth ends Size vs person, Size vs person closes the mouth', sh.mouthOnly.wasOn && !sh.mouthOnly.scale && sh.mouthOnly.mouth === 1 && sh.mouthOnly.closedBySize, JSON.stringify(sh.mouthOnly));
    await settle(pg); // (Back to model glides the camera home first; W during that glide is overridden by it)
    await pg.focus('.sp3d-canvas'); const w0 = await pg.evaluate(() => [window.__sp3d.controls.st.px, window.__sp3d.controls.st.pz]);
    await pg.keyboard.down('w'); await pg.waitForTimeout(1500); await pg.keyboard.up('w');
    const w1 = await pg.evaluate(() => { const st = window.__sp3d.controls.st; return { px: st.px, pz: st.pz, fx: -Math.sin(st.az), fz: -Math.cos(st.az) }; });
    ok('W moves towards where the camera looks', (w1.px - w0[0]) * w1.fx + (w1.pz - w0[1]) * w1.fz > 0, JSON.stringify({ w0, w1 }));
    ok('no page errors after interaction tests', errs.length === 0, errs.join(' | '));
  }

  // 2. another species page opens its own model
  {
    const { pg, errs } = await newPage(br);
    await pg.goto(BASE + 'gaboon-viper-bitis-gabonica.html#real'); await waitViewer(pg);
    const n = await pg.evaluate(() => ({ h: document.querySelector('#sp-rl-h').textContent, rattle: 0 }));
    ok('opens on another species page via #real', /Gaboon Viper/.test(n.h), n.h);
    ok('no page errors (gaboon)', errs.length === 0, errs.join(' | '));
  }

  // 3. reduced motion: no damping/inertia, view changes are instant
  {
    const { pg } = await newPage(br, { ctx: { reducedMotion: 'reduce' } });
    await pg.goto(BASE + 'smooth-snake-coronella-austriaca.html#real'); await waitViewer(pg);
    await pg.evaluate(() => window.__sp3d.setView('top'));
    const r = await pg.evaluate(() => ({ el: window.__sp3d.controls.st.el * 180 / Math.PI, goal: window.__sp3d.controls.st.goal }));
    ok('reduced motion: views jump without animation', Math.abs(r.el - 80) < 0.01 && r.goal === null, JSON.stringify(r));
    const box = await (await pg.$('.sp3d-canvas')).boundingBox();
    await pg.mouse.move(box.x + 200, box.y + 200); await pg.mouse.down(); await pg.mouse.move(box.x + 400, box.y + 200, { steps: 3 }); await pg.mouse.up();
    const a1 = await pg.evaluate(() => window.__sp3d.controls.st.az); await pg.waitForTimeout(600);
    ok('reduced motion: no inertia after a fling', Math.abs((await pg.evaluate(() => window.__sp3d.controls.st.az)) - a1) < 1e-6);
  }

  // 4. a snake without a hand-made profile (v4.63: every snake has a model) gets a generated one
  {
    const { pg } = await newPage(br);
    await pg.goto(BASE + 'common-gartersnake-thamnophis-sirtalis.html#real'); await waitViewer(pg);
    const r = await pg.evaluate(() => ({ canvas: document.querySelectorAll('canvas.sp3d-canvas').length, none: !!document.querySelector('.sp3d-none:not([hidden])'), cap: (document.querySelector('.sp3d-cap') || {}).textContent || '' }));
    ok('generated model: a 3D model is shown, with no "no model" note and no caption under it (v5.68)', r.canvas === 1 && !r.none && !r.cap, JSON.stringify(r));
  }

  // 5. load failure + Retry
  {
    const { pg } = await newPage(br);
    let block = true;
    await pg.route('**/3d/viewer.js', (r) => (block ? r.abort() : r.continue()));
    await pg.goto(BASE + 'viperine-snake-natrix-maura.html#real');
    await pg.waitForSelector('.sp3d-msg[role=alert]', { timeout: 30000 });
    const t = await pg.textContent('.sp3d-msg[role=alert]');
    await (await pg.$('.sp-rl')).screenshot({ path: OUT + 'test-load-error.png' });
    block = false;
    await pg.click('.sp3d-msg button:text-is("Retry")'); await waitViewer(pg);
    ok('load error shows message and Retry recovers', /could not be loaded/.test(t) && (await pg.evaluate(() => document.querySelectorAll('canvas.sp3d-canvas').length)) === 1, t);
  }


  // 5b. failed model data (models.json) + Retry
  {
    const { pg } = await newPage(br);
    let block = true;
    await pg.route('**/3d/models.json', (r) => (block ? r.fulfill({ status: 503, body: 'unavailable' }) : r.continue()));
    await pg.goto(BASE + 'smooth-snake-coronella-austriaca.html#real');
    await pg.waitForSelector('.sp3d-msg[role=alert]', { timeout: 30000 });
    const t = await pg.textContent('.sp3d-msg[role=alert]');
    const hasRetry = !!(await pg.$('.sp3d-msg button:text-is("Retry")'));
    block = false;
    await pg.click('.sp3d-msg button:text-is("Retry")'); await waitViewer(pg);
    const r = await pg.evaluate(() => ({ canvases: document.querySelectorAll('canvas.sp3d-canvas').length, alerts: document.querySelectorAll('.sp3d-msg[role=alert]').length }));
    ok('model data failure shows an error with Retry, and Retry loads the model', hasRetry && r.canvases === 1 && r.alerts === 0, t + ' ' + JSON.stringify(r));
  }

  // 8. zoom and orbit limits scale with the model: a 16 cm blind snake and a 4.5 m python
  for (const [page, label] of [['brahminy-blindsnake-indotyphlops-braminus.html', 'blind snake'], ['reticulated-python-malayopython-reticulatus.html', 'reticulated python']]) {
    const { pg, errs } = await newPage(br);
    await pg.goto(BASE + page + '#real'); await waitViewer(pg);
    const lim = await pg.evaluate(async () => {
      const s = window.__sp3d, c = s.controls, i = s.info(), L = i.F.L, out = { L, Rb: i.Rb, dMin: i.dMin, dMax: i.dMax };
      const probe = (g) => { c.setGoal(g, true); s.frame(); return { d: c.st.d, el: c.st.el * 180 / Math.PI, y: s.cam.position.y }; };
      out.inMost = probe({ d: i.dMin * 0.01, el: 0.3 });
      out.outMost = probe({ d: i.dMax * 100, el: 0.3 });
      out.lowest = probe({ el: -1.2, d: i.dFit });
      out.lowestNear = probe({ el: -1.2, d: i.dMin });
      out.highest = probe({ el: 3, d: i.dFit });
      let minY = 1e9; for (let k = 0; k < 24; k++) { const r = probe({ az: k * Math.PI / 12, el: -1, d: i.dMin + (i.dMax - i.dMin) * (k % 4) / 3 }); minY = Math.min(minY, r.y); }
      out.minY = minY; out.hMax = i.hMax;
      return out;
    });
    ok(label + ': zoom-in limit holds and is relative to its size', lim.inMost.d >= lim.dMin * 0.999 && lim.dMin < lim.L && lim.dMin > lim.L * 0.02, JSON.stringify({ L: lim.L, dMin: +lim.dMin.toFixed(4), d: +lim.inMost.d.toFixed(4) }));
    ok(label + ': zoom-out limit holds and is relative to its size', lim.outMost.d <= lim.dMax * 1.001 && lim.dMax < lim.Rb * 12, JSON.stringify({ Rb: +lim.Rb.toFixed(3), dMax: +lim.dMax.toFixed(3), d: +lim.outMost.d.toFixed(3) }));
    ok(label + ': camera never goes below the ground (24 orbit probes)', lim.lowest.el >= 7.99 && lim.minY > 0 && lim.lowestNear.y > 0, JSON.stringify({ el: +lim.lowest.el.toFixed(2), minY: +lim.minY.toFixed(4), hMax: +lim.hMax.toFixed(4) }));
    ok(label + ': upper orbit bound', lim.highest.el <= 80.01, lim.highest.el.toFixed(2));
    ok(label + ': no page errors', errs.length === 0, errs.join(' | '));
    await (await pg.$('.sp-rl')).screenshot({ path: OUT + 'test-limits-' + label.replace(/ /g, '-') + '.png' });
  }

  // 9. close zoom never puts the camera inside the snake (stacked coil, so body parts sit above the ground)
  {
    const { pg, errs } = await newPage(br);
    await pg.goto(BASE + 'viperine-snake-natrix-maura.html#real'); await waitViewer(pg);
    const r = await pg.evaluate(() => {
      const s = window.__sp3d, c = s.controls, i = s.info(), F = i.F, B = i.body;
      // independent check: distance from the camera to the body's centre line minus the body's half-size there
      const inside = () => { let m = 1e9; for (let k = 0; k <= 600; k++) { const x = (k / 600) * F.L, d = s.cam.position.distanceTo(B.spine(x)) - Math.max(F.W(x), F.Hh(x)); if (d < m) m = d; } return m; };
      let worst = 1e9, n = 0, below = 0;
      for (let a = 0; a < 36; a++) for (const el of [0.14, 0.4, 0.9, 1.3]) for (const dk of [0.6, 1, 1.6]) {
        c.setGoal({ az: (a / 36) * Math.PI * 2, el, d: i.dMin * dk }, true); s.frame(); n++;
        const m = inside(); if (m < worst) worst = m; if (s.cam.position.y <= 0) below++;
      }
      return { probes: n, worstClearance: +worst.toFixed(5), near: +s.cam.near.toFixed(5), below, L: F.L };
    });
    ok('close zoom: camera never inside the snake (432 probes round a stacked coil)', r.worstClearance > 0 && r.below === 0, JSON.stringify(r));
    ok('viperine snake: no page errors', errs.length === 0, errs.join(' | '));
  }

  // 6. WebGL unavailable: fallback message, photos offered
  {
    const { pg } = await newPage(br, { init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return /webgl/.test(t) ? null : g.call(this, t, o); }; } });
    await pg.goto(BASE + 'viperine-snake-natrix-maura.html#real');
    await pg.waitForSelector('.sp3d-msg[role=alert]', { timeout: 30000 });
    const t = await pg.textContent('.sp3d-msg[role=alert]');
    ok('no WebGL: fallback message with an information button', /WebGL/.test(t) && !!(await pg.$('.sp3d-msg button:text-is("See information instead")')), t);
  }

  // 7. hidden tab pauses rendering. v5.73: the scenery (wind in the grass, water, the snake's idle life) keeps moving gently
  // while it is left alone, so "no frames while idle" holds where that is off - with reduced motion
  {
    const { pg } = await newPage(br, { ctx: { reducedMotion: 'reduce' } });
    await pg.goto(BASE + 'smooth-snake-coronella-austriaca.html#real'); await waitViewer(pg);
    await pg.evaluate(() => window.__sp3d.envReady); await pg.waitForTimeout(1500); // the photo surroundings arrive once, then nothing moves
    const r = await pg.evaluate(async () => {
      // (frames the viewer draws - window.__slFrames, one entry per frame in test mode - not every renderer.render call:
      // the photo surroundings arriving late are turned into lighting with render calls of their own, which are not frames)
      const F = () => (window.__slFrames || []).length; let n = 0; const n0 = F(); const cnt = () => (n = F() - n0);
      await new Promise((r) => setTimeout(r, 1000)); const idle = cnt();
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      window.__sp3d.controls.setGoal({ az: 2 }); await new Promise((r) => setTimeout(r, 800)); const hiddenRenders = cnt() - idle;
      return { idle, hiddenRenders };
    });
    ok('renders on demand only (no frames while idle) and pauses while the tab is hidden', r.idle <= 1 && r.hiddenRenders === 0, JSON.stringify(r));
  }
  await br.close();
  const txt = results.join('\n') + '\n\n' + results.filter((r) => r.startsWith('PASS')).length + ' passed, ' + results.filter((r) => r.startsWith('FAIL')).length + ' failed\n';
  fs.writeFileSync(OUT + 'test-results.txt', txt); console.log(txt);
})().catch((e) => { console.error(e); console.log(results.join('\n')); process.exit(1); });
