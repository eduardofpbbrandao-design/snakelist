// G30 / G31 checks of the 3D viewer (species/3d/viewer.js):
//  - G30 smooth orbit: the real camera controls driven on a simulated clock (display frames and pointer events at
//    realistic, uneven rates; no GPU in the loop) turn the camera by an even amount each frame and never freeze a frame.
//  - G31 Size by age: Hatchling / Newborn, Juvenile, Adult in the See more menu (narrow view) and behind Show more (wide);
//    each shows the snake at its stage's sourced length (species/3d/growth.json); unsourced stages are greyed out.
// Run: python3 -m http.server 8967 --bind 127.0.0.1 (repo root); node tests/viewer3d-stages.js   (BASE to change the server)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const BASE = (process.env.BASE || 'http://127.0.0.1:8967').replace(/\/$/, '');
const res = []; const ok = (n, c, i) => { res.push((c ? 'PASS ' : 'FAIL ') + n + (i ? ' :: ' + i : '')); if (!c) process.exitCode = 1; };
async function open(br, page, vp) {
  const pg = await (await br.newContext({ viewport: vp })).newPage(); pg.setDefaultTimeout(180000);
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await pg.addInitScript(() => { window.SL_3D_TEST = true; try { localStorage.setItem('sl-3d-tier', 'low'); } catch (e) {} });
  await pg.goto(BASE + '/species/' + page + '.html');
  await pg.click('.sp-realbtn');
  await pg.waitForFunction(() => window.__sp3d && window.__sp3d.info && window.__sp3d.info() && window.__sp3d.cam, null, { timeout: 180000 });
  await pg.evaluate(() => window.__sp3d.envReady);
  return { pg, errs };
}
const sizeOn = (pg) => pg.waitForFunction(() => { const s = window.__sp3d.size(); return s.on && !window.__sp3d.controls.tweening; }, null, { timeout: 90000 });
(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // 1. wide view: Show more has the three; a green tree python has all three sourced
  {
    const { pg, errs } = await open(br, 'green-tree-python-morelia-viridis', { width: 1200, height: 860 });
    await pg.waitForFunction(() => [...document.querySelectorAll('.sp3d-stagegrp .sp3d-b')].some((b) => /Hatchling|Newborn|Baby/.test(b.textContent)) && !document.querySelector('.sp3d-stageb[data-stage="h"]').disabled, null, { timeout: 30000 }).catch(() => {});
    const names = await pg.evaluate(() => [...document.querySelectorAll('.sp3d-stagegrp .sp3d-b')].map((b) => b.textContent.trim() + (b.disabled ? '!' : '')));
    ok('wide: Hatchling / Juvenile / Adult behind Show more (egg-laying python)', JSON.stringify(names) === JSON.stringify(['Hatchling', 'Juvenile', 'Adult']), JSON.stringify(names));
    await pg.click('.sp3d-morebtn');
    await pg.click('.sp3d-stageb[data-stage="h"]'); await sizeOn(pg);
    const h = await pg.evaluate(() => { const s = window.__sp3d.size(); return { m: s.len.m, arc: s.arc, cap: document.querySelector('.sp3d-sizecap').textContent }; });
    ok('Hatchling: shown at its sourced length (30.5 cm, ADW)', Math.abs(h.m - 0.305) < 1e-6 && Math.abs(h.arc - 0.305) < 0.01 && /Animal Diversity Web/.test(h.cap), JSON.stringify(h));
    await pg.click('.sp3d-stageb[data-stage="j"]'); await pg.waitForTimeout(300); await sizeOn(pg);
    const j = await pg.evaluate(() => ({ m: window.__sp3d.size().len.m, pressed: [...document.querySelectorAll('.sp3d-stageb[aria-pressed=true]')].map((b) => b.dataset.stage) }));
    ok('Juvenile: 53-59 cm, the only pressed stage', Math.abs(j.m - 0.56) < 1e-6 && JSON.stringify(j.pressed) === '["j"]', JSON.stringify(j));
    await pg.click('.sp3d-stageb[data-stage="a"]'); await pg.waitForTimeout(300); await sizeOn(pg);
    const a = await pg.evaluate(() => window.__sp3d.size().len);
    ok('Adult: the same length as Size vs person', a.how !== 'stage' && a.m > 1, JSON.stringify({ m: a.m, how: a.how }));
    await pg.click('.sp3d-backchip'); await pg.waitForFunction(() => !window.__sp3d.size().on && !window.__sp3d.size().leaving, null, { timeout: 60000 });
    ok('Back: no stage pressed', await pg.evaluate(() => !document.querySelector('.sp3d-stageb[aria-pressed=true]')));
    ok('no page errors (wide)', errs.length === 0, errs.join(' | '));
    await pg.context().close();
  }
  // 2. narrow view: See more menu; a live-bearing snake says Newborn; unsourced stages greyed out
  {
    const { pg, errs } = await open(br, 'western-diamond-backed-rattlesnake-crotalus-atrox', { width: 520, height: 700 });
    await pg.waitForTimeout(1500);
    await pg.click('.sp3d-vmore'); await pg.waitForTimeout(300);
    const items = await pg.evaluate(() => [...document.querySelectorAll('.sp3d-vmenu .sp3d-stagei')].map((m) => ({ t: m.firstChild.textContent, n: m.lastChild.textContent, d: m.disabled })));
    ok('See more: Newborn for a live-bearing rattlesnake', items[0] && items[0].t === 'Newborn' && !items[0].d, JSON.stringify(items));
    ok('See more: Juvenile greyed out, "size not recorded"', items[1] && items[1].d && items[1].n === 'size not recorded', JSON.stringify(items[1]));
    const fit = await pg.evaluate(() => { const m = document.querySelector('.sp3d-vmenu'), s = document.querySelector('.sp3d-stage').getBoundingClientRect(), r = m.getBoundingClientRect(); return r.bottom <= s.bottom + 1 || m.scrollHeight > m.clientHeight; });
    ok('menu never cut off by the view (fits or scrolls)', fit);
    await pg.click('.sp3d-vmenu .sp3d-stagei[data-stage="h"]'); await sizeOn(pg);
    const h = await pg.evaluate(() => window.__sp3d.size().len);
    ok('Newborn: 30 cm (species account)', Math.abs(h.m - 0.3) < 1e-6 && /^Newborn/.test(h.line), h.line);
    ok('no page errors (narrow)', errs.length === 0, errs.join(' | '));
    // 3. G30: even orbit per frame on a simulated clock
    const sim = await pg.evaluate(() => {
      window.__sp3d.toggleScale(false, { instant: true });
      const S = window.__sp3d, C = S.controls, st = C.st, cv = document.querySelector('canvas.sp3d-canvas'), r = cv.getBoundingClientRect();
      const realNow = performance.now.bind(performance); let T = 0; performance.now = () => T;
      let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
      const fire = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true }));
      const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length, sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
      const run = (fdt, edt) => { T = 1e5; C.setGoal({ az: 0.3, el: 0.4 }, true); C.update(); T += 16; C.update(); const x0 = r.left + 100, y0 = r.top + 200, t0 = T; let ne = T, ft = T; const fr = []; fire('pointerdown', x0, y0);
        while (T < t0 + 1500) { const tf = ft + fdt; while (ne <= tf) { T = ne; fire('pointermove', x0 + 0.3 * (T - t0), y0); ne = T + edt(); } T = ft = tf; C.update(); if (T > t0 + 200) fr.push(st.az); }
        fire('pointerup', x0 + 0.3 * 1500, y0); for (let i = 0; i < 120; i++) { T += fdt; C.update(); }
        const steps = []; for (let i = 1; i < fr.length; i++) steps.push(fr[i] - fr[i - 1]); return { cv: sd(steps) / Math.abs(mean(steps)), frozen: steps.filter((s) => Math.abs(s) < 1e-9).length }; };
      const a = run(16.67, () => 8 + (rnd() - 0.5) * 4), b = run(8.33, () => 16.67 + (rnd() - 0.5) * 4);
      performance.now = realNow; return { a, b };
    });
    ok('orbit: 60 Hz screen, 125 Hz mouse - even steps (CV < 0.1; was 0.17)', sim.a.cv < 0.1 && sim.a.frozen === 0, JSON.stringify(sim.a));
    ok('orbit: 120 Hz screen, 60 Hz touch - no frozen frames (was 1 in 2)', sim.b.cv < 0.2 && sim.b.frozen === 0, JSON.stringify(sim.b));
    await pg.context().close();
  }
  await br.close();
  console.log(res.join('\n'));
})();
