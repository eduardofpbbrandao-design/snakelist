// Scene: SnakeList Plus - the Plus page (v6.65: opened from the header's "SnakeList Plus" button, #slp-chip): price and
// the benefits it lists, shown exactly as the app shows them today. Plus is NOT on sale yet; the edit puts a
// "Coming soon" title over this real footage (the page itself is never altered). Separately re-capturable once Plus gets
// its own Coming Soon badge:  PORT=8979 DSF=2 FRAMES=<dir>/frames node video/capture/s13-plus.js
const L = require('./lib');
const W = process.env.LOOKDIR || '/tmp/claude-0/s/567477170536/scratchpad/video2/look/';
(async () => {
  const b = await L.launch();
  const look = !!process.env.LOOK;
  const p = await L.home(b, { waitFor: () => window.__introDone && document.querySelectorAll('#grid .card').length > 8 && document.getElementById('slp-chip') });
  const rec = new L.Recorder('s13-plus');
  await p.evaluate(() => window.scrollTo(0, 0));
  await L.cursorAt(p, 1100, 420);
  await rec.hold(p, 0.3);
  await L.moveTo(p, rec, '#slp-chip', 0.7); await L.ripple(p);
  await p.evaluate(() => document.getElementById('slp-chip').click());
  await rec.hold(p, 0.2);
  await L.hideCursor(p);
  await rec.hold(p, 1.4);
  if (look) await p.screenshot({ path: W + 'plus1.png' });
  const sc = await p.evaluate(() => {
    const root = document.getElementById('sl-plus-page'); if (!root) return null;
    const els = [root, ...root.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY));
    if (!els.length) return null; els[0].setAttribute('data-vid-scroll', '1'); return els[0].scrollTop;
  });
  if (sc != null) {
    const n = Math.round(2.0 * L.FPS);
    await rec.frames(p, n, async (i) => { await p.evaluate((y) => { document.querySelector('[data-vid-scroll]').scrollTop = y; }, sc + (+(process.env.DY || 300)) * L.ease((i + 1) / n)); });
  }
  await rec.hold(p, 1.6);
  if (look) await p.screenshot({ path: W + 'plus2.png' });
  console.log('s13 frames', rec.n, 'scrolled', sc != null);
  await b.close();
})();
