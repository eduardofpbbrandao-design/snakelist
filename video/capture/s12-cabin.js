// Scene (v2): Christmas 2026 - the Christmas Cabin tab: the room (fire, tree, garland, fairy lights, stockings, presents,
// snow outside the window), shown in the Cabin's own full-screen view, then the decorations panel.
// RE-CAPTURE AFTER THE CABIN REBUILD: this script is on its own on purpose (the Cabin is being rebuilt - exterior, door
// opening, interior). Run:  PORT=8979 DSF=2 FRAMES=<dir>/frames node video/capture/s12-cabin.js
// then re-render the "christmas" scene: python3 video/edit.py <dir> --tl video/timeline-v2.json --only christmas, and --join.
// Selectors used: #tab-cabin, #xm-cabin, .xc-fs (full screen). If the rebuilt Cabin has an exterior / door, add its steps here.
const L = require('./lib');
const W = process.env.LOOKDIR || '/tmp/claude-0/s/567477170536/scratchpad/video2/look/';
(async () => {
  const b = await L.launch();
  const look = !!process.env.LOOK;
  const p = await L.home(b, { waitFor: () => window.__introDone && document.querySelectorAll('#grid .card').length > 8 && window.SL_EVENTS && document.getElementById('tab-cabin'), settle: 3000,
    prep: async (p) => { await p.evaluate(() => document.getElementById('tab-cabin').click()); await p.waitForTimeout(3000); } });
  const rec = new L.Recorder('s12-cabin');
  await L.jumpTo(p, '#xm-cabin', 10).catch(() => L.jumpTo(p, '#tab-guide', 24));
  // the Cabin's own full-screen view (the room fills the window)
  const fs = await p.locator('.xc-fs').count();
  if (fs && !process.env.NOFS) {
    await p.evaluate(() => document.querySelector('.xc-fs').click());
    await p.clock.resume(); await p.waitForTimeout(2500); await L.freeze(p);
  }
  if (look) { await p.clock.resume(); await p.waitForTimeout(500); await p.screenshot({ path: W + 'cabin-fs.png' }); await L.freeze(p); }
  await rec.hold(p, +(process.env.SECS || 7));
  console.log('s12-cabin frames', rec.n, 'fullscreen button', fs);
  await b.close();
})();
