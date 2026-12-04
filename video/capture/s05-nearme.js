// Scene: See near me - a demo position (Costa Rica, early evening), the map shows the snakes that live there and which are
// likely out right now. LOOK=1: real-time screenshots only (to plan).
const L = require('./lib');
const GEO = { latitude: 10.3, longitude: -84.8 }; // Monteverde area, Costa Rica (a demo position)
(async () => {
  const b = await L.launch();
  const seed = { 'sl-nearme': JSON.stringify({ ans: 'yes', lat: 10.3, lon: -84.8, t: Date.now() }) };
  const look = !!process.env.LOOK;
  const p = await L.home(b, { url: 'index.html?tab=map', geo: GEO, tz: 'America/Costa_Rica', seed, time: Date.parse('2026-12-05T01:20:00Z'),
    waitFor: () => window.__introDone && window.SL_MAP_GEO_DONE && window.SL_NEARME && window.SL_NEARME_MAP && window.SL_NEARME_MAP.ready(), settle: 3000,
    prep: async (p) => {
      await p.evaluate(() => { window.SL_NEARME.check(); document.getElementById('globe-stage').scrollIntoView({ block: 'start' }); });
      await p.waitForSelector('#nm-toggle:not([hidden])', { timeout: 30000 });
    } });
  if (look) { await p.clock.resume(); await p.screenshot({ path: '/tmp/claude-0/s/567477170536/scratchpad/video/work/nm1.png' }); }
  const rec = new L.Recorder('s05-nearme');
  await L.cursorAt(p, 900, 500);
  await rec.hold(p, 0.3);
  await L.moveTo(p, rec, '#nm-toggle', 0.7); await L.ripple(p);
  await p.click('#nm-toggle');
  if (look) { await p.waitForTimeout(5000); await p.screenshot({ path: '/tmp/claude-0/s/567477170536/scratchpad/video/work/nm2.png' }); }
  await rec.hold(p, 0.8);
  await L.clickOn(p, rec, 'button:has-text("Use my location")', { move: 0.6, after: 0.2 });
  // the position comes back from the (demo) GPS in real time
  await p.clock.resume(); await p.waitForSelector('#cp-list .cp-row.cp-sp', { timeout: 30000 }).catch(() => console.log('no list'));
  await p.waitForTimeout(2500);
  await L.freeze(p);
  if (look) { await p.clock.resume(); await p.screenshot({ path: '/tmp/claude-0/s/567477170536/scratchpad/video/work/nm2b.png' }); }
  await rec.hold(p, 1.4);
  await L.hideCursor(p);
  const y = await L.topOf(p, '#country-panel', 10).catch(() => null);
  if (y != null) await L.scrollTo(p, rec, y, 1.4);
  await rec.hold(p, 1.6);
  if (look) await p.screenshot({ path: '/tmp/claude-0/s/567477170536/scratchpad/video/work/nm3.png' });
  console.log('s05 frames', rec.n);
  await b.close();
})();
