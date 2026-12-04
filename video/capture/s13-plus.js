// Scene: SnakeList Plus - the subscription page: price and the benefits it lists (events/config.js), shown as the app
// shows it today (including its own "coming soon" note while payments are not switched on).
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b, { waitFor: () => window.__introDone && window.SL_EVENTS && SL_EVENTS.subscribe });
  const rec = new L.Recorder('s13-plus');
  await L.jumpTo(p, '#tab-guide', 24);
  await rec.hold(p, 0.2);
  await p.evaluate(() => window.SL_EVENTS.subscribe.open());
  await rec.hold(p, 1.6);
  const sc = await p.evaluate(() => {
    const root = document.getElementById('sl-ev-sub'); if (!root) return null;
    const els = [root, ...root.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY));
    if (!els.length) return null; els[0].setAttribute('data-vid-scroll', '1'); return els[0].scrollTop;
  });
  if (sc != null) {
    const n = Math.round(1.8 * L.FPS);
    await rec.frames(p, n, async (i) => { await p.evaluate((y) => { document.querySelector('[data-vid-scroll]').scrollTop = y; }, sc + 230 * L.ease((i + 1) / n)); });
  }
  await rec.hold(p, 1.8);
  console.log('s13 frames', rec.n, 'scrolled', sc != null);
  await b.close();
})();
