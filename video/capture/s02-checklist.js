// Scene: the Species Checklist - search, the filters, and the New species filter.
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b);
  const rec = new L.Recorder('s02-checklist');
  await L.jumpTo(p, '#tab-guide', 24);
  await L.cursorAt(p, 1100, 700);
  await rec.hold(p, 0.4);
  await L.clickOn(p, rec, '#search', { move: 0.7, after: 0.2 });
  await L.typeIn(p, rec, '#search', 'python', 3);
  await rec.hold(p, 1.1);
  // back to the full list, then Other filters > New species
  await p.evaluate(() => { const s = document.getElementById('search'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); s.blur(); });
  await L.clickOn(p, rec, '.fsec[data-sec="other"] > summary', { move: 0.6, after: 0.5 });
  await L.clickOn(p, rec, '#chip-newsp', { move: 0.6, after: 0.6 });
  const y = await L.topOf(p, '#grid', 120);
  await L.hideCursor(p);
  await L.scrollTo(p, rec, y, 1.6);
  await rec.hold(p, 1.2);
  console.log('s02 frames', rec.n);
  await b.close();
})();
