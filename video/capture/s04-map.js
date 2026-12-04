// Scene: the interactive map - the flat map, Species Heatmap on, then the 3D globe (satellite + terrain) and a flight
// down over the Amazon. Two clips: s04-map (flat + heatmap) and s04b-map3d (the globe flight).
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b, { url: 'index.html?tab=map', waitFor: () => window.__introDone && document.getElementById('globe-stage') && window.SL_MAP_GEO_DONE, settle: 4000,
    prep: async (p) => { await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' })); } });
  const rec = new L.Recorder('s04-map');
  await L.cursorAt(p, 1000, 640);
  await rec.hold(p, 0.4);
  await L.moveTo(p, rec, '#hm-toggle', 0.7); await L.ripple(p);
  await p.click('#hm-toggle');
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
  await rec.hold(p, 1.0);
  await L.clickOn(p, rec, '#hm-collapse', { move: 0.5, after: 0.6 });
  await L.moveTo(p, rec, '#td-toggle', 0.8);
  await L.ripple(p); await rec.hold(p, 0.25);
  console.log('s04 frames', rec.n);
  // the 3D map loads (MapLibre + tiles) in real time, uncaptured
  await L.hideCursor(p);
  await p.click('#td-toggle');
  await p.clock.resume();
  await p.waitForFunction(() => window.SL_MAP3D && SL_MAP3D.map && SL_MAP3D.map() && SL_MAP3D.map().loaded() && SL_MAP3D.map().areTilesLoaded(), null, { timeout: 90000 });
  await p.waitForTimeout(4000);
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(1500);
  await L.freeze(p);
  const rec2 = new L.Recorder('s04b-map3d');
  await rec2.hold(p, 0.5);
  await p.evaluate(() => SL_MAP3D.map().flyTo({ center: [-63, -6], zoom: 3.9, pitch: 62, bearing: -18, duration: 4200, essential: true }));
  await rec2.frames(p, Math.round(4.6 * L.FPS), async () => { await L.sleep(120); });
  await rec2.hold(p, 0.6);
  console.log('s04b frames', rec2.n, await p.evaluate(() => JSON.stringify(SL_MAP3D.map().getCenter())));
  await b.close();
})();
