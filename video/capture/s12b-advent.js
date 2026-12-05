// Scene (v2): Christmas 2026 - the Advent Calendar (from the Christmas Cabin), today's door opened and its reward revealed.
// Signed out, the demo profile: the door is kept on this device only. The pointer leaves after the click (v1 left it
// resting on the reward's title). Separately re-capturable:
//   PORT=8979 DSF=2 FRAMES=<dir>/frames node video/capture/s12b-advent.js
const L = require('./lib');
const W = process.env.LOOKDIR || '/tmp/claude-0/s/567477170536/scratchpad/video2/look/';
(async () => {
  const b = await L.launch();
  const look = !!process.env.LOOK;
  const p = await L.home(b, { waitFor: () => window.__introDone && document.querySelectorAll('#grid .card').length > 8 && window.SL_EVENTS && SL_EVENTS.advent && document.getElementById('tab-cabin'), settle: 3000,
    prep: async (p) => { await p.evaluate(() => document.getElementById('tab-cabin').click()); await p.waitForTimeout(3000); } });
  await L.jumpTo(p, '#xm-cabin', 10).catch(() => L.jumpTo(p, '#tab-guide', 24));
  const rec = new L.Recorder('s12b-advent');
  await L.cursorAt(p, 1150, 300);
  await rec.hold(p, 0.2);
  await L.moveTo(p, rec, 'button:has-text("Advent Calendar")', 0.6); await L.ripple(p);
  await p.locator('button:has-text("Advent Calendar")').first().click();
  await rec.hold(p, 0.3);
  await L.hideCursor(p);
  await rec.hold(p, 0.7);
  await p.evaluate(() => { const t = document.querySelector('.sl-ev-door.is-today'); if (t) t.scrollIntoView({ block: 'center' }); });
  await rec.hold(p, 0.4);
  if (look) await p.screenshot({ path: W + 'adv1.png' });
  const d = await L.center(p, '.sl-ev-door.is-today');
  await L.cursorAt(p, d.x + 180, d.y + 140);
  await L.moveTo(p, rec, '.sl-ev-door.is-today', 0.7); await L.ripple(p);
  await p.locator('.sl-ev-door.is-today').first().click();
  await rec.hold(p, 0.15);
  await L.hideCursor(p);                       // no pointer resting on the reward
  await rec.hold(p, +(process.env.SECS || 3.6));
  if (look) await p.screenshot({ path: W + 'adv2.png' });
  console.log('s12b frames', rec.n);
  await b.close();
})();
