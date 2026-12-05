// Scene (v2): the homepage as a returning visitor sees it in December - the Christmas logo (Santa hat, stocking), falling
// snow and garlands over the opening photo, then a slow glide down into the header, the event card and the tabs.
// Clip: s00-home. The hero (blur + snow) is the heaviest screen to draw: ~3 s per frame here.
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b, { waitFor: () => window.__introDone && document.querySelectorAll('#grid .card').length > 8, settle: 4000 });
  const rec = new L.Recorder('s00-home');
  await p.evaluate(() => window.scrollTo(0, 0));
  await rec.hold(p, +(process.env.HOLD || 3.2));
  const y = await L.topOf(p, '#tab-guide', 470).catch(() => 700);
  await L.scrollTo(p, rec, Math.max(0, y), 2.4);
  await rec.hold(p, 1.4);
  console.log('s00 frames', rec.n, 'y', y);
  await b.close();
})();
