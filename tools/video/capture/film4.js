// SnakeList launch film v4 - new captures of the real app in its DARK theme (deep forest green, the look that sits
// best on the film's dark stage), 1280x720 CSS px at device scale 2 (2560x1440 frames) so the edit can push in.
//   PORT=9205 FRAMES=<scratch>/frames node tools/video/capture/film4.js [scene ...]      (no names = all)
// Scenes: find (search "ball python" + Mark Seen) and log (a sighting saved with the real form), range (the Ball
// Python's range on the dark map), quiz (Name that snake, the right answer clicked), grid (a slow scroll through the
// checklist's photo cards). The globe flight, the species page and the 3D model are reused from the v3 captures
// (capture/film3.js scenes globe / page / td: same app, already 2x-3x, full frame, theme-independent).
// A made-up demo profile is seeded (no account); ads / analytics / IP lookups are blocked (lib.js). The footer (owner's
// name), the Plus promo, the red to-do chips and achievement pop-ups are hidden so nothing covers the action.
const L = require('./lib');

const VIEW = { width: 1280, height: 720 };
const HIDE = '#sl-foot, .sl-foot, #slp-card, .sl-ev-xn.is-hot, #sl-top, .sl-top, .xa-toast-wrap, .xa-toast, .sl-mtoast, .sla-toast, .sla-celeb { visibility: hidden !important; }';
const DEMO = JSON.parse(JSON.stringify(L.DEMO_STATE));
DEMO.done = DEMO.done.filter((x) => x !== 'python-regius');   // the film finds the Ball Python
const PLACE = 'Mole National Park, Ghana';                     // inside the Ball Python's range (West Africa)
const T0 = Date.parse('2026-12-12T16:30:00Z');

async function open(b, opts) {
  const o = Object.assign({ view: VIEW, dsf: 2, time: T0 }, opts);
  o.seed = Object.assign({ 'sl-web-state': JSON.stringify(DEMO), 'snakelist.theme': 'dark' }, o.seed || {});
  o.demo = false;
  const p = await L.home(b, o);
  await p.addStyleTag({ content: HIDE });
  return p;
}

const SCENES = {
  // search "ball python" -> one card -> Mark Seen; then the card's sighting form: Alive, Today, the place, Save
  async find(b) {
    const p = await open(b, {});
    await L.jumpTo(p, '#tab-guide', 18);
    const rec = new L.Recorder('find');
    await L.cursorAt(p, 900, 420);
    await rec.hold(p, 0.4);
    await L.clickOn(p, rec, '#search', { move: 0.6, after: 0.2 });
    await L.typeIn(p, rec, '#search', 'ball python', 3);
    await rec.hold(p, 0.5);
    await p.evaluate(() => { document.getElementById('search').blur(); document.body.click(); });
    await rec.hold(p, 0.4);
    const card = '#grid .card[data-id="python-regius"] .seen-btn';
    await L.clickOn(p, rec, card, { move: 0.7, after: 0.1 });
    console.log('  click seen at frame', rec.n);
    await rec.hold(p, 0.4); await L.hideCursor(p);
    await rec.hold(p, 1.6);
    const rec2 = new L.Recorder('log');
    await L.cursorAt(p, 520, 520);
    await rec2.hold(p, 0.2);
    await L.clickOn(p, rec2, '#grid .card[data-id="python-regius"] .note-btn', { move: 0.5, after: 0.6 });
    await L.clickOn(p, rec2, '.note-cond-b >> nth=0', { move: 0.5, after: 0.25 });
    await L.clickOn(p, rec2, '#note-sheet button:has-text("Today")', { move: 0.5, after: 0.25 });
    await L.clickOn(p, rec2, '#note-where', { move: 0.5, after: 0.15 });
    await L.typeIn(p, rec2, '#note-where', PLACE, 2);
    await rec2.hold(p, 0.4);
    await L.clickOn(p, rec2, '#note-save', { move: 0.6, after: 0.1, hide: true });
    console.log('  save at frame', rec2.n);
    await rec2.hold(p, 2.0);
    return rec.n + '+' + rec2.n;
  },
  // the dark map opened on the Ball Python: its countries lit across West and Central Africa
  async range(b) {
    const p = await open(b, { url: 'index.html?map=Python%20regius', settle: 5000,
      waitFor: () => window.__introDone && document.getElementById('globe-stage') && window.SL_MAP_GEO_DONE,
      prep: async (p) => { await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' })); } });
    await L.hideCursor(p);
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
    const rec = new L.Recorder('range');
    await rec.hold(p, 4.5);
    return rec.n;
  },
  // Quiz: "Name that snake" - a big photo, four names, the right one clicked (read from the quiz's own photo sheets)
  async quiz(b) {
    const p = await open(b, { prep: async (p) => { await p.evaluate(() => document.getElementById('tab-quiz').click()); } });
    await L.jumpTo(p, '#tab-guide', 18);
    await p.click('.pq-mode[data-mode="name"]'); await L.idle(p, 600);
    await p.click('.pq-btn[data-act="start"]'); await L.idle(p, 1800);
    await p.evaluate(() => { const c = [...document.querySelectorAll('.pq-choice')].pop(); const r = c.getBoundingClientRect(); window.scrollBy(0, r.bottom - innerHeight + 20); });
    const right = await p.evaluate(() => {
      const D = window.SL_PHOTOS, st = document.querySelector('.pq-photo').getAttribute('style');
      for (const c of document.querySelectorAll('.pq-choice')) {
        const it = D && D.items[c.dataset.id]; if (!it) continue;
        const col = it[1] % D.cols, row = Math.floor(it[1] / D.cols);
        const url = D.path.replace('%d', it[0]), pos = (D.cols > 1 ? col / (D.cols - 1) * 100 : 0) + '% ' + (D.rows > 1 ? row / (D.rows - 1) * 100 : 0) + '%';
        if (st.includes(url) && st.includes('background-position:' + pos)) return c.dataset.id;
      }
      return null;
    });
    console.log('  quiz answer', right);
    const rec = new L.Recorder('quiz');
    await L.cursorAt(p, 1000, 640);
    await rec.hold(p, 1.0);
    if (right) await L.clickOn(p, rec, '.pq-choice[data-id="' + right + '"]', { move: 0.7, after: 0.2, hide: true });
    await rec.hold(p, 2.0);
    return rec.n;
  },
  // the checklist: a slow scroll through the photo cards
  async grid(b) {
    const p = await open(b, {});
    await L.jumpTo(p, '#grid', 30);
    await L.hideCursor(p);
    const rec = new L.Recorder('grid');
    const y0 = await p.evaluate(() => scrollY);
    await rec.hold(p, 0.3);
    await L.scrollTo(p, rec, y0 + 900, 5.2);
    await rec.hold(p, 0.3);
    return rec.n;
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES);
  for (const n of names) {
    const t = Date.now();
    const b = await L.launch();
    try { console.log(n, 'frames', await SCENES[n](b), ((Date.now() - t) / 60000).toFixed(1), 'min'); }
    catch (e) { console.log(n, 'FAILED', e.message.slice(0, 300)); }
    await b.close();
  }
})();
