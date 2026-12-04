// Scene: Achievements - the trophy room of the demo profile (earned and nearly-there badges).
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b);
  const rec = new L.Recorder('s11-achievements');
  await L.jumpTo(p, '#tab-guide', 24);
  await L.cursorAt(p, 900, 500);
  await rec.hold(p, 0.3);
  const btn = 'button:has-text("Achievements") >> nth=0';
  await L.moveTo(p, rec, btn, 0.7); await L.ripple(p);
  await p.locator(btn).click();
  await rec.hold(p, 1.4);
  await L.hideCursor(p);
  // scroll the panel's own list a little
  const sc = await p.evaluate(() => {
    const els = [...document.querySelectorAll('dialog[open] *, .ach-panel *, [role=dialog] *')].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY));
    if (!els.length) return null; els[0].setAttribute('data-vid-scroll', '1'); return els[0].scrollTop;
  });
  if (sc != null) {
    const n = Math.round(1.6 * L.FPS);
    await rec.frames(p, n, async (i) => { await p.evaluate((y) => { document.querySelector('[data-vid-scroll]').scrollTop = y; }, sc + 320 * L.ease((i + 1) / n)); });
  }
  await rec.hold(p, 1.4);
  console.log('s11 frames', rec.n, 'scrolled', sc != null);
  await b.close();
})();
