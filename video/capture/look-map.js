// Look-around for the map scene (real time, no capture clock).
const L = require('./lib');
const W = '/tmp/claude-0/s/567477170536/scratchpad/video/work/';
(async () => {
  const b = await L.launch();
  const p = await L.openPage(b, { demo: true, clock: false });
  await L.go(p, process.env.Q || 'index.html?tab=map', 'load');
  await p.waitForTimeout(6000);
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(800);
  await p.screenshot({ path: W + 'm1.png' });
  await p.click('#hm-toggle').catch((e) => console.log('hm', e.message.slice(0, 80)));
  await p.waitForTimeout(2500); await p.screenshot({ path: W + 'm2.png' });
  await p.click('#td-toggle').catch((e) => console.log('td', e.message.slice(0, 80)));
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(5000); }
  await p.screenshot({ path: W + 'm3.png' });
  console.log(await p.evaluate(() => { const m = window.SL_MAP3D && SL_MAP3D.map && SL_MAP3D.map(); return m ? JSON.stringify({ z: m.getZoom(), c: m.getCenter(), pitch: m.getPitch() }) : 'no map'; }));
  await b.close();
})();
