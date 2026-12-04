// Look-around: map Sightings layer (real iNaturalist data) round a place, and the dots' data.
const L = require('./lib');
const W = '/tmp/claude-0/s/567477170536/scratchpad/video/work/';
const LAT = +(process.env.LAT || 25.39), LON = +(process.env.LON || -80.6); // Everglades
(async () => {
  const b = await L.launch();
  const p = await L.openPage(b, { demo: true, clock: false });
  await L.go(p, 'index.html?tab=map', 'load');
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && window.__introDone, null, { timeout: 90000 });
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
  await p.evaluate(([la, lo]) => window.SL_FLY_BOX(lo - 0.3, lo + 0.3, la - 0.2, la + 0.2), [LAT, LON]); await p.waitForTimeout(800);
  await p.click('#sg-toggle'); await p.waitForTimeout(6000);
  await p.evaluate(([la, lo]) => window.SL_FLY_BOX(lo - 0.3, lo + 0.3, la - 0.2, la + 0.2), [LAT, LON]); await p.waitForTimeout(5000);
  await p.screenshot({ path: W + 'sp1.png', timeout: 120000 });
  const d = await p.evaluate(() => window.SL_SG_DEBUG());
  console.log(Object.keys(d), (d.dots || []).length, JSON.stringify((d.dots || []).slice(0, 3)).slice(0, 800));
  await b.close();
})();
