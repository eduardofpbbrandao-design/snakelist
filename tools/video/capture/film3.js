// SnakeList launch film v3 - the real app, recorded in virtual time (lib.js) at high resolution so the edit can frame
// details: UI scenes at 1280x720 CSS px x 3 (3840x2160 frames), WebGL scenes (globe, 3D) x 2 (2560x1440).
//   PORT=9101 FRAMES=<scratch>/frames node tools/video/capture/film3.js [scene ...]      (no names = all)
// A made-up demo profile is seeded (no account); ads / analytics / IP lookups are blocked (lib.js). The site footer is
// hidden in every shot (it carries the owner's name), as are the SnakeList Plus promo card and the red to-do chips.
// Scenes: find (search + Mark Seen) and log (a sighting saved with the real form) in one session, globe + range,
// page, journal, quiz, td (3D Ball Python), xmas (festive homepage), cabin (Christmas Cabin + today's present).
const L = require('./lib');

const VIEW = { width: 1280, height: 720 };
const HIDE = '#sl-foot, .sl-foot, #slp-card, .sl-ev-xn.is-hot, #sl-top, .sl-top { visibility: hidden !important; }';
const DEMO = JSON.parse(JSON.stringify(L.DEMO_STATE));
DEMO.done = DEMO.done.filter((x) => x !== 'python-regius');   // the film finds the Ball Python
const PLACE = 'Mole National Park, Ghana';                     // inside the Ball Python's range (West Africa)
const DEMO_AFTER = JSON.parse(JSON.stringify(L.DEMO_STATE));    // the same profile after the sighting was saved
DEMO_AFTER.notes['python-regius'] = { iso: '2026-12-09', when: '9 Dec 2026', where: PLACE, cond: 'alive' };
const T0 = Date.parse('2026-12-09T16:30:00Z');

async function open(b, opts) {
  const o = Object.assign({ view: VIEW, dsf: 3, time: T0 }, opts);
  if (o.seed && o.seed['sl-web-state']) o.demo = false;   // our own profile, not lib's default demo one
  const p = await L.home(b, o);
  await p.addStyleTag({ content: HIDE });
  return p;
}

const SCENES = {
  // search "ball python", the list narrows to one card, Mark Seen (tick, counter 11 -> 12, achievements);
  // then the card's sighting form: Alive, Today, the place, Save
  async find(b) {
    const p = await open(b, { seed: { 'sl-web-state': JSON.stringify(DEMO) } });
    await L.jumpTo(p, '#tab-guide', 18);
    const rec = new L.Recorder('find');
    await L.cursorAt(p, 980, 520);
    await rec.hold(p, 0.5);
    await L.clickOn(p, rec, '#search', { move: 0.7, after: 0.25 });
    await L.typeIn(p, rec, '#search', 'ball python', 3);
    await rec.hold(p, 0.7);
    await p.evaluate(() => { document.getElementById('search').blur(); document.body.click(); });
    await rec.hold(p, 0.6);
    const card = '#grid .card[data-id="python-regius"] .seen-btn';
    await L.clickOn(p, rec, card, { move: 0.8, after: 0.1, hide: true });
    console.log('  click seen at frame', rec.n);
    await rec.hold(p, 3.4);
    const rec2 = new L.Recorder('log');
    await L.cursorAt(p, 700, 380);
    await rec2.hold(p, 0.3);
    await L.clickOn(p, rec2, '#grid .card[data-id="python-regius"] .note-btn', { move: 0.6, after: 0.7 });
    await L.clickOn(p, rec2, '.note-cond-b >> nth=0', { move: 0.6, after: 0.35 });
    await L.clickOn(p, rec2, '#note-sheet button:has-text("Today")', { move: 0.6, after: 0.35 });
    await L.clickOn(p, rec2, '#note-where', { move: 0.6, after: 0.2 });
    await L.typeIn(p, rec2, '#note-where', PLACE, 2);
    await rec2.hold(p, 0.5);
    await L.clickOn(p, rec2, '#note-save', { move: 0.7, after: 0.1, hide: true });
    await rec2.hold(p, 2.2);
    return rec.n + '+' + rec2.n;
  },
  // the map opened on the Ball Python (its countries highlighted), then the 3D globe flying to West Africa
  async globe(b) {
    const p = await open(b, { url: 'index.html?map=Python%20regius', dsf: 2, settle: 4000,
      waitFor: () => window.__introDone && document.getElementById('globe-stage') && window.SL_MAP_GEO_DONE,
      prep: async (p) => { await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' })); } });
    await L.hideCursor(p);
    const rec = new L.Recorder('range');
    await rec.hold(p, 3.2);
    await p.click('#td-toggle');
    await p.clock.resume();
    await p.waitForFunction(() => window.SL_MAP3D && SL_MAP3D.map && SL_MAP3D.map() && SL_MAP3D.map().loaded() && SL_MAP3D.map().areTilesLoaded(), null, { timeout: 120000 });
    await p.evaluate(() => SL_MAP3D.map().jumpTo({ center: [-28, 14], zoom: 1.75, pitch: 35, bearing: 8 }));
    await p.waitForTimeout(5000);
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(1500);
    await L.freeze(p);
    const rec2 = new L.Recorder('globe');
    await rec2.hold(p, 0.3);
    await p.evaluate(() => SL_MAP3D.map().flyTo({ center: [-0.5, 7.5], zoom: 3.5, pitch: 55, bearing: -12, duration: 5600, curve: 1.2, essential: true }));
    await rec2.frames(p, Math.round(6.0 * L.FPS), async () => { await L.sleep(140); });
    await rec2.hold(p, 0.4);
    return rec.n + '+' + rec2.n;
  },
  // the Ball Python's species page: photo, name, facts; a slow scroll to the key facts
  async page(b) {
    const p = await open(b, { url: 'species/ball-python-python-regius.html', waitFor: () => document.readyState === 'complete', settle: 3500 });
    await L.hideCursor(p);
    const rec = new L.Recorder('page');
    await rec.hold(p, 1.6);
    await L.scrollTo(p, rec, 560, 3.2);
    await rec.hold(p, 1.4);
    return rec.n;
  },
  // Sightings: the list with the new Ball Python sighting, then the Journal
  async journal(b) {
    const p = await open(b, { seed: { 'sl-web-state': JSON.stringify(DEMO_AFTER) } });
    await L.jumpTo(p, '#tab-guide', 18);
    const rec = new L.Recorder('journal');
    await L.cursorAt(p, 620, 300);
    await rec.hold(p, 0.3);
    await L.clickOn(p, rec, '#tab-sightings', { move: 0.6, after: 1.2 });
    const j = 'button:has-text("Journal") >> nth=0';
    if (await p.locator(j).count()) await L.clickOn(p, rec, j, { move: 0.7, after: 2.6, hide: true });
    else { console.log('  no Journal button'); await rec.hold(p, 2.5); }
    return rec.n;
  },
  // Quiz: "Name that snake", one question answered correctly (the answer is read from the quiz's own photo sheets)
  async quiz(b) {
    const p = await open(b, { prep: async (p) => { await p.evaluate(() => document.getElementById('tab-quiz').click()); } });
    await L.jumpTo(p, '#tab-guide', 18);
    const rec = new L.Recorder('quiz');
    await L.cursorAt(p, 1000, 560);
    await rec.hold(p, 0.4);
    await L.clickOn(p, rec, '.pq-mode[data-mode="name"]', { move: 0.7, after: 0.5 });
    await L.clickOn(p, rec, '.pq-btn[data-act="start"]', { move: 0.6, after: 0.2 });
    // the photo and all four answers in view (they sit below the fold at 720 px)
    await p.evaluate(() => { const c = [...document.querySelectorAll('.pq-choice')].pop(); const r = c.getBoundingClientRect(); window.scrollBy(0, r.bottom - innerHeight + 24); });
    await rec.hold(p, 0.8);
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
    console.log('  photo quiz answer', right);
    if (right) await L.clickOn(p, rec, '.pq-choice[data-id="' + right + '"]', { move: 0.8, after: 2.0, hide: true });
    else await rec.hold(p, 2);
    return rec.n;
  },
  // 3D: the Ball Python model full screen - a slow orbit with the controls hidden, then a close look at the coils
  async td(b) {
    const p = await open(b, { url: 'species/ball-python-python-regius.html', dsf: 2, waitFor: () => document.readyState === 'complete', settle: 3000 });
    await L.hideCursor(p);
    await p.click('.sp-realbtn');
    await p.clock.resume();
    await p.waitForFunction(() => document.querySelector('canvas.sp3d-canvas') && (!document.querySelector('.sp3d-busy') || document.querySelector('.sp3d-busy').hidden), null, { timeout: 180000 }).catch(() => console.log('3d wait timed out'));
    await p.waitForTimeout(3000);
    await p.click('button.sp3d-fsc');
    await p.waitForTimeout(5000);
    await p.addStyleTag({ content: '.sp3d-bar, .sp3d-views, .sp3d-hint, .sp3d-fsc, .sp3d-cap, .sp3d-wrap button, .sp3d-about { opacity: 0 !important; pointer-events: none; }' });
    await p.waitForTimeout(500);
    await L.freeze(p);
    const cv = await p.locator('canvas.sp3d-canvas').first().boundingBox();
    const cx = cv.x + cv.width * 0.5, cy = cv.y + cv.height * 0.55;
    const rec = new L.Recorder('td-wide');
    await rec.hold(p, 0.3);
    await p.mouse.move(cx + 120, cy); await p.mouse.down();
    let n = Math.round(5.4 * L.FPS);
    await rec.frames(p, n, async (i) => { const u = (i + 1) / n; await p.mouse.move(cx + 120 - 300 * u, cy - 10 * u); });
    await p.mouse.up();
    await rec.hold(p, 0.6);
    // close-up: double-click on the patterned coil (it zooms there), then a slow orbit
    await p.mouse.dblclick(cv.x + cv.width * 0.46, cv.y + cv.height * 0.5);
    await L.idle(p, 2500);
    const rec2 = new L.Recorder('td-close');
    await rec2.hold(p, 0.2);
    await p.mouse.move(cx - 80, cy); await p.mouse.down();
    n = Math.round(4.6 * L.FPS);
    await rec2.frames(p, n, async (i) => { const u = (i + 1) / n; await p.mouse.move(cx - 80 + 200 * u, cy + 6 * u); });
    await p.mouse.up();
    await rec2.hold(p, 0.4);
    return rec.n + '+' + rec2.n;
  },
  // the December homepage: logo with its Santa hat, snow falling
  async xmas(b) {
    const p = await open(b, { dsf: 2, settle: 4000 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await L.hideCursor(p);
    const rec = new L.Recorder('xmas');
    await rec.hold(p, 3.4);
    return rec.n;
  },
  // the Christmas Cabin (v6.99, 3D): the entrance (outside -> path -> door -> room), the room settling, then today's
  // present (door 9) tapped three times, unwrapped, and its reward. At night (19:30) - the look the Cabin was designed
  // for. The capture machine only has software WebGL, where the app would choose the simple 2D Cabin, so the 3D room
  // is forced (XM_CABIN_3D, the same switch the Cabin's own tests use) at a fixed quality level, and its animation
  // clock advances a fixed 1/60 s per drawn frame (XM_CABIN_STEP) - two drawn frames per 1/30 s video frame - so the
  // recording runs at the speed a real device shows it, however slowly each frame renders here.
  async cabin(b) {
    const p = await open(b, { dsf: 2, settle: 3000, time: Date.parse('2026-12-09T19:30:00Z'),
      waitFor: () => window.__introDone && document.querySelectorAll('#grid .card').length > 8 && window.SL_EVENTS && document.getElementById('tab-cabin') });
    await p.evaluate(() => {
      window.XM_CABIN_3D = 1; window.XM_CABIN_QUALITY = 4; window.XM_CABIN_STEP = 1000 / 60;
      try { localStorage.removeItem('sl-cabin-lite'); sessionStorage.setItem('sl-cabin-hint3d', '1'); } catch (e) {}
    });
    await p.addStyleTag({ content: '.xc-skip, .xc-hint3d { visibility: hidden !important; }' });
    await L.hideCursor(p);
    await p.evaluate(() => document.getElementById('tab-cabin').click());
    // the Cabin's own full-window mode (its "Full screen" button, without the browser's fullscreen request)
    await p.waitForFunction(() => document.getElementById('xm-cabin'), null, { timeout: 60000 });
    await p.evaluate(() => { const r = document.getElementById('xm-cabin'); r.classList.add('xc-fs'); document.documentElement.classList.add('xc-fs-on'); window.scrollTo(0, 0); });
    // loading + prepare() ("Lighting the fire...") with the clock stepped; filming starts on the entrance's first frame
    const t0 = Date.now();
    for (;;) {
      await L.step(p);
      const st = await p.evaluate(() => { const r = document.getElementById('xm-cabin'); return { wait: r.classList.contains('xc-3d-wait'), d3: r.classList.contains('xc-3d'), intro: r.classList.contains('xc-intro'), g: !!(window.XM && XM.cabin.three && XM.cabin.three()) }; });
      if (st.d3 && !st.wait && st.g) break;
      if (!st.d3 && Date.now() - t0 > 20000) throw new Error('no 3D cabin ' + JSON.stringify(st));
      if (Date.now() - t0 > 900000) throw new Error('cabin never ready');
    }
    console.log('  cabin ready after', ((Date.now() - t0) / 1000).toFixed(0), 's; prep', JSON.stringify(await p.evaluate(() => window.__cabinPrep && { ms: window.__cabinPrep.ms, level: window.__cabinPrep.level })));
    const rec = new L.Recorder('cabin-in');
    let n = 0;
    while (n < 30 * 12) {   // the entrance (5.6 s on a normal device), then 1.5 s in the room
      await rec.frames(p, 15); n += 15;
      const done = await p.evaluate(() => !document.getElementById('xm-cabin').classList.contains('xc-intro') && XM.cabin.three().viewName() === 'main' && !XM.cabin.three().busy());
      if (done) break;
    }
    console.log('  entrance', n, 'frames');
    await rec.hold(p, 1.5);
    // today's present: three taps (the first brings the camera to it), then the unwrap and the reward
    const rec2 = new L.Recorder('cabin');
    await rec2.hold(p, 0.3);
    const today = '#xm-cabin .xc-pr.is-hero';
    if (!(await p.locator(today).count())) throw new Error('no present for today');
    let c = await L.center(p, today);
    await L.cursorAt(p, c.x + 240, c.y + 160);
    for (let k = 0; k < 3; k++) {
      c = await L.center(p, today);
      await L.moveTo(p, rec2, c, k ? 0.35 : 0.7); await L.ripple(p);
      await p.mouse.click(c.x, c.y);
      console.log('  tap', k + 1, 'at frame', rec2.n);
      await rec2.hold(p, k ? 0.55 : 1.1);
    }
    await L.hideCursor(p);
    await rec2.hold(p, 5.0);
    return rec.n + '+' + rec2.n;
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
