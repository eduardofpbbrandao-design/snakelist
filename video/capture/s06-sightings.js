// Scene: My Sightings - the demo profile's seen snakes, then one sighting's own card (date, place, condition).
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b);
  const rec = new L.Recorder('s06-sightings');
  await L.jumpTo(p, '#tab-guide', 24);
  await L.cursorAt(p, 700, 500);
  await rec.hold(p, 0.3);
  await L.clickOn(p, rec, '#tab-sightings', { move: 0.6, after: 1.0 });
  const btn = '#grid .card[data-id="natrix-natrix"] .note-btn';
  const ok = await p.locator(btn).count();
  console.log('note button', ok);
  if (ok) {
    await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), btn);
    await L.clickOn(p, rec, btn, { move: 0.6, after: 2.2, hide: true });
  } else await rec.hold(p, 2);
  console.log('s06 frames', rec.n);
  await b.close();
})();
