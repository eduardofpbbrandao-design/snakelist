// Scene: the real cinematic opening (first visit): wall of photos -> opening photo -> SnakeList logo and words.
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.openPage(b, { fresh: true, paused: true });
  const t0 = Date.now();
  await p.goto(L.BASE + 'index.html', { waitUntil: 'commit' });
  const rec = new L.Recorder('s01-opening');
  // wait (in virtual time, without capturing) until the opening's wall is ready to go
  for (let i = 0; i < 400; i++) {
    const st = await p.evaluate(() => { const i = document.getElementById('intro'); return i ? i.className : 'none'; });
    if (!/intro-hold/.test(st) && st !== 'none') { console.log('started after', i, 'steps:', st); break; }
    await L.step(p); await L.sleep(30);
  }
  const secs = +(process.env.SECS || 11);
  await rec.frames(p, secs * L.FPS);
  console.log('opening frames', rec.n, 'in', ((Date.now() - t0) / 1000).toFixed(0), 's; marks', JSON.stringify(await p.evaluate(() => window.SL_INTRO_TL && window.SL_INTRO_TL.marks)));
  await b.close();
})();
