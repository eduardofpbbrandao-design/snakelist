// Scene: camera identification - a demo position (New Forest, England), a photo of a European Adder (Johan Kjær Prehn, CC BY - one of
// SnakeList's own credited photos) is chosen, the recogniser runs on the device and lists its guesses.
// Two clips: s08-camera (location + choosing the photo) and s08b-camera (the result). LOOK=1 also saves screenshots.
const L = require('./lib');
const path = require('path');
const W = '/tmp/claude-0/s/567477170536/scratchpad/video/work/';
const PHOTO = path.join(__dirname, '..', '..', 'species-photos/hero/' + (process.env.PH || 'vipera-berus') + '-1400.webp');
const GEO = process.env.GEO ? JSON.parse(process.env.GEO) : { latitude: 50.9, longitude: -1.6 }; // New Forest, England (a demo position)
(async () => {
  const b = await L.launch();
  const look = !!process.env.LOOK;
  const p = await L.home(b, { geo: GEO, tz: process.env.TZ2 || 'Europe/London',
    prep: async (p) => { await p.evaluate(() => document.getElementById('tab-cam').click()); } });
  const rec = new L.Recorder('s08-camera');
  await L.jumpTo(p, '#tab-guide', 24);
  await L.cursorAt(p, 1000, 600);
  await rec.hold(p, 0.4);
  await L.moveTo(p, rec, '#cam-loc-btn', 0.6); await L.ripple(p);
  await p.click('#cam-loc-btn');
  await p.clock.resume(); await p.waitForTimeout(4000);
  await L.freeze(p);
  if (look) await p.screenshot({ path: W + 'cam1.png' });
  await rec.hold(p, 0.6);
  await L.moveTo(p, rec, '#cam-pick', 0.6); await L.ripple(p); await rec.hold(p, 0.3);
  await p.setInputFiles('#cam-file-pick', PHOTO);
  await rec.hold(p, 0.6);
  console.log('s08 frames', rec.n);
  // the recogniser loads and runs (real time, uncaptured)
  await p.clock.resume();
  await p.waitForFunction(() => { const r = document.getElementById('cam-results'); return r && !r.hidden && r.textContent.trim().length > 20; }, null, { timeout: 180000 }).catch(() => console.log('no results'));
  await p.waitForTimeout(2500);
  await L.hideCursor(p);
  await p.evaluate(() => { const w = document.getElementById('cam-work') || document.getElementById('cam-results'); w.scrollIntoView({ block: 'start' }); window.scrollBy(0, -20); });
  await p.waitForTimeout(1200);
  if (look) await p.screenshot({ path: W + 'cam2.png' });
  await L.freeze(p);
  const rec2 = new L.Recorder('s08b-camera');
  await rec2.hold(p, 1.0);
  const y = await p.evaluate(() => scrollY);
  await L.scrollTo(p, rec2, y + 120, 1.6);
  await rec2.hold(p, 1.4);
  if (look) await p.screenshot({ path: W + 'cam3.png' });
  console.log('s08b frames', rec2.n, (await p.evaluate(() => document.getElementById('cam-results').innerText)).slice(0, 300).replace(/\n/g, ' | '));
  await b.close();
})();
