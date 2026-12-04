// Scene: realistic 3D snakes - the Western Diamond-backed Rattlesnake's page, "Explore in 3D", then a slow orbit round
// the model (a real mouse drag) and "Open mouth". Clips: s09-3d (the button) and s09b-3d (the viewer).
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b, { url: 'species/western-diamond-backed-rattlesnake-crotalus-atrox.html', waitFor: () => document.readyState === 'complete', settle: 3000 });
  const rec = new L.Recorder('s09-3d');
  await L.cursorAt(p, 900, 600);
  await rec.hold(p, 0.4);
  await L.moveTo(p, rec, '.sp-realbtn', 0.8); await L.ripple(p);
  await rec.hold(p, 0.3);
  console.log('s09 frames', rec.n);
  await L.hideCursor(p);
  await p.click('.sp-realbtn');
  await p.clock.resume();
  await p.waitForFunction(() => document.querySelector('canvas.sp3d-canvas') && (!document.querySelector('.sp3d-busy') || document.querySelector('.sp3d-busy').hidden), null, { timeout: 180000 }).catch(() => console.log('3d wait timed out'));
  await p.waitForTimeout(6000);
  await L.freeze(p);
  const rec2 = new L.Recorder('s09b-3d');
  const cv = await p.locator('canvas.sp3d-canvas').first().boundingBox();
  const cx = cv.x + cv.width * 0.5, cy = cv.y + cv.height * 0.62;
  await rec2.hold(p, 0.4);
  // orbit: drag left slowly (the hand-drawn pointer is hidden - it's the camera that moves)
  await p.mouse.move(cx + 200, cy); await p.mouse.down();
  const n = Math.round(2.4 * L.FPS);
  await rec2.frames(p, n, async (i) => { await p.mouse.move(cx + 200 - 520 * L.ease((i + 1) / n), cy - 40 * L.ease((i + 1) / n)); });
  await p.mouse.up();
  await rec2.hold(p, 0.3);
  await L.cursorAt(p, cx + 100, cy - 120);
  await L.moveTo(p, rec2, 'button:has-text("Open mouth")', 0.6); await L.ripple(p);
  await p.locator('button:has-text("Open mouth")').first().click();
  await rec2.hold(p, 0.4);
  await L.hideCursor(p);
  // keep orbiting gently while the mouth opens
  await p.mouse.move(cx - 150, cy); await p.mouse.down();
  const m = Math.round(2.6 * L.FPS);
  await rec2.frames(p, m, async (i) => { await p.mouse.move(cx - 150 + 300 * L.ease((i + 1) / m), cy + 25 * L.ease((i + 1) / m)); });
  await p.mouse.up();
  await rec2.hold(p, 0.8);
  console.log('s09b frames', rec2.n);
  await b.close();
})();
