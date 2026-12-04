// Scene: Christmas 2026 - the countdown banner, the Christmas Cabin (fire, snow, lights), the Advent Calendar and today's
// door opened (signed out: kept on this device only). Clips: s12-christmas (banner + cabin), s12b-advent (calendar + door).
const L = require('./lib');
const W = '/tmp/claude-0/s/567477170536/scratchpad/video/work/';
(async () => {
  const b = await L.launch();
  const look = !!process.env.LOOK;
  const p = await L.home(b, { waitFor: () => window.__introDone && document.querySelectorAll('#grid .card').length > 8 && window.SL_EVENTS && SL_EVENTS.advent && document.getElementById('tab-cabin'), settle: 3000 });
  const rec = new L.Recorder('s12-christmas');
  // the banner and tabs
  await L.jumpTo(p, '#sl-ev-banner, .sl-ev-banner', 90).catch(() => L.jumpTo(p, '#tab-guide', 200));
  await L.cursorAt(p, 1100, 600);
  await rec.hold(p, 0.6);
  await L.moveTo(p, rec, '#tab-cabin', 0.8); await L.ripple(p);
  await p.click('#tab-cabin');
  await rec.hold(p, 0.2);
  await L.hideCursor(p);
  await L.scrollTo(p, rec, await L.topOf(p, '#xm-cabin', 10).catch(() => L.topOf(p, '#tab-guide', 24)), 0.8);
  await rec.hold(p, 2.6);
  if (look) await p.screenshot({ path: W + 'xc1.png' });
  console.log('s12 frames', rec.n);
  // the Advent Calendar from the Cabin's own button
  const rec2 = new L.Recorder('s12b-advent');
  await L.cursorAt(p, 1150, 300);
  await L.moveTo(p, rec2, 'button:has-text("Advent Calendar")', 0.6); await L.ripple(p);
  await p.locator('button:has-text("Advent Calendar")').first().click();
  await rec2.hold(p, 1.0);
  await p.evaluate(() => { const t = document.querySelector('.sl-ev-door.is-today'); if (t) t.scrollIntoView({ block: 'center' }); });
  await rec2.hold(p, 0.4);
  if (look) await p.screenshot({ path: W + 'xc2.png' });
  await L.moveTo(p, rec2, '.sl-ev-door.is-today', 0.7); await L.ripple(p);
  await p.locator('.sl-ev-door.is-today').first().click();
  await rec2.hold(p, 3.2);
  if (look) await p.screenshot({ path: W + 'xc3.png' });
  console.log('s12b frames', rec2.n);
  await b.close();
})();
