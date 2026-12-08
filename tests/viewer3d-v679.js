// tests/viewer3d-v679.js - the 3D viewer's v6.79 changes.
// v6.79 (Eduardo: "in 3d when the snake moves the user is moved too despite if he doesn't move, I've told you to fix this
// more than 5 times"): the 3D camera never follows or drifts with the snake - it moves only when you move it.
// For each case the camera's position and the point it looks at are recorded every 250 ms for 10 s with no input, and
// must not change (beyond float noise, 1e-6 of the viewing distance):
//   1. resting (breathing, tongue flicks, the head turning now and then - Medium detail, where the head turns)
//   2. Slither (it crawls off, comes back and stops)
//   3. See it eat (the show used to frame the action by itself)
//   4. after you drag the view once (and the drag's glide has stopped), Slither again
//   5. after switching modes (Anatomy on and off, Size vs person and back), Slither again
// Also: a drag still turns the camera (the controls still work); and a short frame sequence of Slither is saved (OUT).
// Run: python3 -m http.server 8987 --bind 127.0.0.1 (repo root); BASE=http://127.0.0.1:8987 node tests/viewer3d-v679.js
// Env: BASE, OUT (folder for the frame sequence; none saved if unset), SP (species page), THROTTLE (CPU slow-down, e.g. 4)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const BASE = (process.env.BASE || 'http://127.0.0.1:8987').replace(/\/$/, '');
const OUT = process.env.OUT || '';
const SP = process.env.SP || 'western-diamond-backed-rattlesnake-crotalus-atrox';
const res = []; const ok = (n, c, i) => { res.push((c ? 'PASS ' : 'FAIL ') + n + (i ? ' :: ' + i : '')); if (!c) process.exitCode = 1; };
const camNow = (pg) => pg.evaluate(() => { const s = window.__sp3d, c = s.cam, st = s.controls.st, d = new s.THREE.Vector3(); c.getWorldDirection(d);
  return { p: c.position.toArray(), t: c.position.clone().addScaledVector(d, st.d).toArray(), st: [st.az, st.el, st.d, st.px, st.pz], dist: st.d }; });
const btn = (pg, re) => pg.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('.sp3d-stage button')].find((x) => r.test(x.textContent.trim()) && x.offsetParent); if (b) { b.click(); return true; } return false; }, re.source);
// the recorder runs inside the page (sampling 10 times a second between frames), so a slow software-rendered page still gives
// many samples; it also counts the frames drawn meanwhile (the snake must really have been drawn moving)
async function record(pg, ms, shots) {
  await pg.evaluate(() => { const s = window.__sp3d; window.__camRec = { list: [], f0: (window.__slFrames || []).length };
    const take = () => { const c = s.cam, st = s.controls.st, d = new s.THREE.Vector3(); c.getWorldDirection(d); window.__camRec.list.push({ p: c.position.toArray(), t: c.position.clone().addScaledVector(d, st.d).toArray(), dist: st.d }); };
    take(); window.__camRec.iv = setInterval(take, 100); });
  const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < ms) {
    if (shots && OUT && Date.now() - t0 >= k * 2000) { await pg.screenshot({ path: OUT + '/' + shots + '-' + String(k).padStart(2, '0') + '.jpg', type: 'jpeg', quality: 60, timeout: 120000 }).catch(() => {}); k++; }
    await pg.waitForTimeout(200);
  }
  const r = await pg.evaluate(() => { const R = window.__camRec; clearInterval(R.iv); const s = window.__sp3d, c = s.cam, st = s.controls.st, d = new s.THREE.Vector3(); c.getWorldDirection(d); R.list.push({ p: c.position.toArray(), t: c.position.clone().addScaledVector(d, st.d).toArray(), dist: st.d }); return { list: R.list, frames: (window.__slFrames || []).length - R.f0 }; });
  r.list.frames = r.frames; return r.list;
}
function drift(list) {
  const a = list[0]; let m = 0;
  for (const b of list) for (const q of ['p', 't']) for (let i = 0; i < 3; i++) m = Math.max(m, Math.abs(b[q][i] - a[q][i]));
  return { max: m, rel: m / a.dist, n: list.length, frames: list.frames };
}
const still = (name, list, minF = 3) => { const d = drift(list); ok(name + ': camera and its target unchanged with no input', d.n >= 3 && d.frames >= minF && d.rel < 1e-6, 'max move ' + d.max.toExponential(2) + ' m (' + d.rel.toExponential(2) + ' of the distance), ' + d.n + ' samples, ' + d.frames + ' frames drawn'); };
const settle = (pg) => pg.waitForFunction(() => { const st = window.__sp3d.controls.st; return !st.goal && !window.__sp3d.controls.tweening && st.taz == null && !st.vaz && !st.vel && !st.dragging; }, null, { timeout: 60000 }).catch(() => {});
const bodyMoved = (pg) => pg.evaluate(() => { const r = window.__sp3d.fx.test.rig; return !!(r && r.active); });
(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await br.newContext({ viewport: { width: 820, height: 600 }, deviceScaleFactor: 1 })).newPage(); pg.setDefaultTimeout(180000);
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  // OLD3D=<folder with viewer.js and extras.js>: run the same checks against another build of the viewer (e.g. the one before)
  if (process.env.OLD3D) await pg.route(/\/species\/3d\/(viewer|extras)\.js(\?|$)/, (r) => r.fulfill({ contentType: 'text/javascript', body: require('fs').readFileSync(process.env.OLD3D + '/' + (/viewer\.js/.test(r.request().url()) ? 'viewer.js' : 'extras.js')) }));
  await pg.addInitScript(() => { window.SL_3D_TEST = true; try { localStorage.setItem('sl-3d-tier', 'medium'); localStorage.setItem('sl-consent', 'essential'); } catch (e) {} });
  if (process.env.THROTTLE) { const cdp = await pg.context().newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.THROTTLE }); }
  await pg.goto(BASE + '/species/' + SP + '.html');
  await pg.click('.sp-realbtn');
  await pg.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info() && window.__sp3d.cam, null, { timeout: 180000 });
  await pg.evaluate(() => window.__sp3d.envReady); await pg.waitForTimeout(1500); await settle(pg);

  // 1. resting
  { const l = await record(pg, 10000); still('resting (breathing, tongue, head turns)', l, 1); }
  // 2. Slither
  { ok('Slither starts', await btn(pg, /^Slither$/)); await pg.waitForTimeout(300);
    const l = await record(pg, 10000, 'slither'); ok('the snake really moved meanwhile', await bodyMoved(pg) || await pg.evaluate(() => !!window.__sp3d.fx.test.slither));
    still('Slither', l); await btn(pg, /slither/i); await pg.waitForFunction(() => !window.__sp3d.fx.test.slither, null, { timeout: 120000 }).catch(() => {});
    const a = l[l.length - 1], b = await camNow(pg); ok('Slither: stopping it does not move the camera either', Math.max(...[0, 1, 2].map((i) => Math.abs(a.p[i] - b.p[i]))) / a.dist < 1e-6); }
  // 3. See it eat
  { await settle(pg); ok('See it eat starts', await btn(pg, /^See it eat$/)); await pg.waitForFunction(() => !!window.__sp3d.fx.test.show, null, { timeout: 120000 }).catch(() => {}); await pg.waitForTimeout(300);
    const l = await record(pg, 10000); still('See it eat', l); ok('the show is running', await pg.evaluate(() => !!window.__sp3d.fx.test.show));
    await btn(pg, /^Stop eating$/); await pg.waitForTimeout(1200);
    const a = l[l.length - 1], b = await camNow(pg); ok('See it eat: stopping it does not move the camera', Math.max(...[0, 1, 2].map((i) => Math.abs(a.p[i] - b.p[i]))) / a.dist < 1e-6); }
  // 4. after a drag
  { await settle(pg); const box = await (await pg.$('canvas.sp3d-canvas')).boundingBox(); const az0 = await pg.evaluate(() => window.__sp3d.controls.st.az);
    await pg.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.6); await pg.mouse.down(); await pg.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.55, { steps: 6 }); await pg.waitForTimeout(200); await pg.mouse.up();
    await settle(pg); const az1 = await pg.evaluate(() => window.__sp3d.controls.st.az);
    ok('a drag still turns the camera', Math.abs(az1 - az0) > 0.03, (az1 - az0).toFixed(3));
    await btn(pg, /^Slither$/); await pg.waitForTimeout(300); const l = await record(pg, 12000); still('after a drag: Slither', l);
    await btn(pg, /slither/i); await pg.waitForFunction(() => !window.__sp3d.fx.test.slither, null, { timeout: 120000 }).catch(() => {}); }
  // 5. after switching modes
  { await btn(pg, /^Anatomy$/); await pg.waitForFunction(() => window.__sp3d.fx.test.anat && window.__sp3d.fx.test.anat.on, null, { timeout: 120000 }).catch(() => {}); await settle(pg);
    await btn(pg, /^Normal$/); await pg.waitForFunction(() => !window.__sp3d.fx.test.anat.on, null, { timeout: 120000 }).catch(() => {}); await settle(pg);
    await btn(pg, /^Size vs person$/); await pg.waitForFunction(() => { const s = window.__sp3d.size(); return s.on && !window.__sp3d.controls.tweening; }, null, { timeout: 120000 }).catch(() => {});
    await btn(pg, /^(Back to model|Normal)$/); await pg.waitForFunction(() => { const s = window.__sp3d.size(); return !s.on && !s.leaving && !window.__sp3d.controls.tweening; }, null, { timeout: 120000 }).catch(() => {});
    await pg.waitForTimeout(1500); await settle(pg);
    const r = await record(pg, 4000); still('after Anatomy and Size vs person: resting', r, 0);
    await btn(pg, /^Slither$/); await pg.waitForTimeout(300); const l = await record(pg, 10000); still('after switching modes: Slither', l); }
  // 6. Anatomy (v6.79): fewer labels when zoomed in, "Head parts", a bigger part card; a bigger fullscreen button
  { await btn(pg, /slither/i); await pg.waitForFunction(() => !window.__sp3d.fx.test.slither, null, { timeout: 120000 }).catch(() => {});
    const fsc = await pg.evaluate(() => { const r = document.querySelector('.sp3d-stage .sp3d-fsc').getBoundingClientRect(); return [r.width, r.height]; });
    ok('fullscreen button is big (at least 48 px)', fsc[0] >= 48 && fsc[1] >= 48, JSON.stringify(fsc));
    await pg.waitForFunction(() => window.__sp3d.fx.test.anat, null, { timeout: 60000 }).catch(() => {});
    await btn(pg, /^Anatomy$/); await pg.waitForFunction(() => window.__sp3d.fx.test.anat.on, null, { timeout: 60000 }).catch(() => {});
    const visF = () => [...document.querySelectorAll('.sp3d-reg.sp3d-lab')].filter((e) => !e.hidden && +(e.style.opacity || 0) > 0.3).length;
    const vis = () => pg.evaluate(visF);
    await pg.waitForFunction(visF, null, { timeout: 60000 }).catch(() => {}); await pg.waitForTimeout(1500);
    const far = await vis();
    await pg.evaluate(() => { const s = window.__sp3d, i = s.info(); s.controls.setGoal({ d: i.dMin * 2.2 }, true); });
    await pg.waitForFunction(visF, null, { timeout: 60000 }).catch(() => {}); await pg.waitForTimeout(4000);
    const near = await vis();
    ok('Anatomy zoomed in: at most 5 labels (fewer, not a bunch)', near >= 1 && near <= 5, 'whole view ' + far + ', zoomed in ' + near);
    await pg.evaluate(() => window.__sp3d.fx.test.anat.seeMore('head')); await pg.waitForTimeout(800);
    const h4 = await pg.evaluate(() => (document.querySelector('.sp3d-list h4') || {}).textContent);
    ok('the list says "Head parts"', h4 === 'Head parts', h4);
    await pg.evaluate(() => { const a = window.__sp3d.fx.test.anat; a.select(a.parts.find((q) => q.key === 'heart')); }); await pg.waitForTimeout(800);
    const card = await pg.evaluate(() => { const c = document.querySelector('.sp3d-info'), r = c.getBoundingClientRect(); return { w: r.width, fs: parseFloat(getComputedStyle(c).fontSize), h4: parseFloat(getComputedStyle(c.querySelector('h4')).fontSize) }; });
    ok('the part card is bigger (wider than 300 px, 15.5 px text, 18 px title)', card.w > 300 && card.fs >= 15 && card.h4 >= 18, JSON.stringify(card)); }
  if (process.env.THROTTLE) { const f = await pg.evaluate(() => { const a = (window.__slFrames || []).slice(-200).sort((x, y) => x - y); return { n: a.length, median: a[a.length >> 1], p90: a[Math.floor(a.length * 0.9)] }; }); res.push('INFO CPU x' + process.env.THROTTLE + ' frame work (ms, last 200 frames): ' + JSON.stringify(f)); }
  ok('no page errors', errs.length === 0, errs.join(' | '));
  await br.close();
  console.log(res.join('\n'));
})();
