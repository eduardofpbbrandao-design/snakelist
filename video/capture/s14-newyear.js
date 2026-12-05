// Scene (v2): New Year 2026-2027 - the app's New Year PREVIEW (tools/previews.js key "newyear", seeded as
// localStorage sl-art-preview-newyear=1): the midnight-navy header with the party-hat logo, "Countdown to 2027" ticking,
// then "Preview the midnight moment" (the skyline window and its fireworks; labelled Preview, nothing recorded).
// Clips: s14-newyear (countdown card), s14b-midnight (the midnight moment). Separately re-capturable:
//   PORT=8979 FRAMES=<dir>/frames node video/capture/s14-newyear.js
const L = require('./lib');
const W = process.env.LOOKDIR || '/tmp/claude-0/s/567477170536/scratchpad/video2/look/';
(async () => {
  const b = await L.launch();
  const look = !!process.env.LOOK;
  const p = await L.home(b, { seed: { 'sl-art-preview-newyear': '1' },
    waitFor: () => window.__introDone && document.querySelectorAll('#grid .card').length > 8 && document.querySelector('.sl-ny-card [data-ny="play"]'), settle: 3500 });
  // the top of the page: header, New Year heading, the countdown card (the Plus nudge between them is hidden for the shot)
  await p.addStyleTag({ content: '.slp-card { display: none !important; }' }).catch(() => {});
  await L.jumpTo(p, '.sl-ny-card', 330);
  const rec = new L.Recorder('s14-newyear');
  await L.cursorAt(p, 1250, 760);
  await rec.hold(p, 2.0);
  await L.moveTo(p, rec, '.sl-ny-card [data-ny="play"]', 0.8); await L.ripple(p);
  await rec.hold(p, 0.2);
  if (look) await p.screenshot({ path: W + 'ny1.png' });
  console.log('s14 frames', rec.n);
  await L.hideCursor(p);
  await p.evaluate(() => document.querySelector('.sl-ny-card [data-ny="play"]').click());
  const rec2 = new L.Recorder('s14b-midnight');
  await rec2.hold(p, +(process.env.SECS || 7));
  if (look) await p.screenshot({ path: W + 'ny2.png' });
  console.log('s14b frames', rec2.n);
  await b.close();
})();
