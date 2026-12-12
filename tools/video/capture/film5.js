// SnakeList launch film v5 (v7.04) - captures of the real, BUILT site (index.html + species pages), recorded on a
// virtual clock (lib.js): every frame is exactly 1/30 s after the last, however slow this software-GPU machine is.
//   PORT=9216 FRAMES=<scratch>/frames node tools/video/capture/film5.js [scene ...]      (no names = all but sightings)
// App scenes use the app's own dark theme (a real setting) at 1280x720 CSS px x2 (2560x1440) so the edit can push in.
// A made-up demo profile is seeded (no account, no real user data); ads / analytics / IP lookups are blocked (lib.js);
// the footer (owner's name), Plus promo, red to-do chips and achievement pop-ups are hidden so nothing covers the action.
//   find     the checklist: search "eyelash viper", its card (photo + name), Mark Seen, then "See more info"
//   page     the Eyelash Viper's species page (what "See more info" opens): hero, then a glide to the key facts
//   heat     the dark map in Species Heatmap mode (how many species live where)
//   globe    the 3D globe flying east: South America -> Africa -> India -> Indonesia (stops match the film's photos)
//   quiz     Name that snake: photo, four names, the right one clicked, the feedback
//   td       the Corn Snake in the 3D viewer (the most faithful of the hand-made models checked - docs/quality/video-v704.md)
//   reveal   today's Advent present, the reward card alone at 2x (no Plus rows)
//   cabin    the rebuilt (v7.02) Christmas Cabin in real 3D: outside, the walk in, the room, tree, fire, today's present
//   sightings  (LIVE site only, BASE=https://snakelist.com/): Add sighting -> 2 species with counts -> Save -> My Sightings
//              -> the map. Fresh browser profile, nothing seeded.
const L = require('./lib');

const VIEW = { width: 1280, height: 720 };
const HIDE = '#sl-foot, .sl-foot, #slp-card, .sl-ev-xn.is-hot, #sl-top, .sl-top, .xa-toast-wrap, .xa-toast, .sl-mtoast, .sla-toast, .sla-celeb { visibility: hidden !important; } .sl-mtoast, .sla-toast, .xa-toast-wrap, .ac-toast { display: none !important; }';
const DEMO = JSON.parse(JSON.stringify(L.DEMO_STATE));
DEMO.done = DEMO.done.filter((x) => x !== 'bothriechis-schlegelii');
const T0 = Date.parse('2026-12-12T16:30:00Z');

async function open(b, opts) {
  const o = Object.assign({ view: VIEW, dsf: 2, time: T0 }, opts);
  o.seed = Object.assign({ 'sl-web-state': JSON.stringify(DEMO), 'snakelist.theme': 'dark' }, o.seed || {});
  o.demo = false;
  o.seed['vid-hide'] = HIDE;
  const p = await L.home(b, o);
  await p.addStyleTag({ content: HIDE });
  console.log('  toasts visible:', await p.evaluate(() => [...document.querySelectorAll('.sl-mtoast')].filter((e) => getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden').length));
  return p;
}
const MAPREADY = () => window.__introDone && document.getElementById('globe-stage') && window.SL_MAP_GEO_DONE;

const SCENES = {
  async find(b) {
    const p = await open(b, {});
    await L.jumpTo(p, '#tab-guide', 18);
    const rec = new L.Recorder('find');
    await L.cursorAt(p, 760, 420);
    await rec.hold(p, 0.3);
    await L.clickOn(p, rec, '#search', { move: 0.5, after: 0.15 });
    await L.typeIn(p, rec, '#search', 'eyelash viper', 2);
    await rec.hold(p, 0.4);
    await p.evaluate(() => { document.getElementById('search').blur(); });
    await rec.hold(p, 0.5);
    const card = '#grid .card[data-id="bothriechis-schlegelii"]';
    await L.clickOn(p, rec, card + ' .seen-btn', { move: 0.7, after: 0.9 });
    console.log('  mark seen clicked at frame', rec.n);
    await L.clickOn(p, rec, card + ' .map-btn', { move: 0.6, after: 0.0, js: true, nav: true });
    console.log('  see more info at frame', rec.n);
    return rec.n;
  },
  async page(b) {
    const p = await open(b, { url: 'species/eyelash-viper-bothriechis-schlegelii.html', waitFor: () => document.readyState === 'complete', settle: 3500 });
    await L.hideCursor(p);
    const rec = new L.Recorder('page');
    await rec.hold(p, 1.4);
    await L.scrollTo(p, rec, 240, 3.0);
    await rec.hold(p, 1.2);
    return rec.n;
  },
  async heat(b) {
    const p = await open(b, { url: 'index.html?map=Bothriechis%20schlegelii', waitFor: MAPREADY, settle: 4000,
      prep: async (p) => { await p.evaluate(() => { const t = document.getElementById('tab-map'); if (t) t.click(); document.getElementById('globe-stage').scrollIntoView({ block: 'center' }); }); } });
    await L.hideCursor(p);
    await p.locator('button', { hasText: 'Species Heatmap' }).first().evaluate((e) => e.click());
    await L.idle(p, 2500);
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
    await L.idle(p, 600);
    const rec = new L.Recorder('heat');
    await rec.hold(p, 1.0);
    return rec.n;
  },
  async globe(b) {
    const p = await open(b, { url: 'index.html?map=Bothriechis%20schlegelii', waitFor: MAPREADY, settle: 3000,
      prep: async (p) => { await p.evaluate(() => { const t = document.getElementById('tab-map'); if (t) t.click(); document.getElementById('globe-stage').scrollIntoView({ block: 'center' }); }); } });
    await L.hideCursor(p);
    await p.click('#td-toggle');
    await p.clock.resume();
    await p.waitForFunction(() => window.SL_MAP3D && SL_MAP3D.map && SL_MAP3D.map() && SL_MAP3D.map().loaded(), null, { timeout: 120000 });
    await p.addStyleTag({ content: '#globe-stage .maplibregl-ctrl, #globe-stage .maplibregl-ctrl-attrib, #globe-stage [class*="hint"] { opacity: 0 !important; }' });
    // the route, eastwards; each stop is where the species shown there lives (SnakeList's own country records)
    const STOPS = [
      { center: [-76.5, 1.5], zoom: 3.15, pitch: 40, bearing: -8 },    // Colombia + Ecuador: Eyelash Viper
      { center: [33.5, -6.0], zoom: 3.0, pitch: 42, bearing: 6 },      // East Africa: Green Mamba
      { center: [78.0, 14.0], zoom: 3.15, pitch: 40, bearing: -6 },    // India: Common Bamboo Viper
      { center: [121.5, -8.8], zoom: 3.35, pitch: 44, bearing: 8 },    // Lesser Sunda Islands: White-lipped Island Pitviper
    ];
    await p.evaluate((s) => SL_MAP3D.map().jumpTo(Object.assign({}, s, { center: [s.center[0] - 22, s.center[1] + 4], zoom: s.zoom - 0.5 })), STOPS[0]);
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
    // preload every stop's imagery so the flight never shows empty tiles
    for (const s of STOPS.concat([STOPS[0]])) {
      await p.evaluate((s) => SL_MAP3D.map().jumpTo(s), s);
      await p.waitForFunction(() => SL_MAP3D.map().areTilesLoaded(), null, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(1500);
    }
    await p.evaluate((s) => SL_MAP3D.map().jumpTo(Object.assign({}, s, { center: [s.center[0] - 22, s.center[1] + 4], zoom: s.zoom - 0.5 })), STOPS[0]);
    await p.waitForFunction(() => SL_MAP3D.map().areTilesLoaded(), null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(2000);
    await L.freeze(p);
    const rec = new L.Recorder('globe');
    const leg = async (s, ms, frames) => {
      await p.evaluate(([s, ms]) => SL_MAP3D.map().flyTo(Object.assign({ duration: ms, curve: 1.25, essential: true }, s)), [s, ms]);
      await rec.frames(p, frames, async () => { await L.sleep(120); });
    };
    await leg(STOPS[0], 1800, 60);     // arrive over South America
    await leg(STOPS[1], 2800, 90);
    await leg(STOPS[2], 2400, 80);
    await leg(STOPS[3], 2400, 84);
    console.log('  legs end at frames 60 150 230 314');
    return rec.n;
  },
  async quiz(b) {
    const p = await open(b, { view: { width: 1280, height: 880 }, prep: async (p) => { await p.evaluate(() => document.getElementById('tab-quiz').click()); } });
    await L.jumpTo(p, '#tab-guide', 18);
    await p.click('.pq-mode[data-mode="name"]'); await L.idle(p, 600);
    await p.click('.pq-btn[data-act="start"]'); await L.idle(p, 1800);
    await p.evaluate(() => { const c = document.querySelector('.pq-photo'); const r = c.getBoundingClientRect(); window.scrollBy(0, r.top - 28); });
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
    await rec.hold(p, 0.8);
    if (right) await L.clickOn(p, rec, '.pq-choice[data-id="' + right + '"]', { move: 0.7, after: 0.2, hide: true });
    console.log('  answered at frame', rec.n);
    await rec.hold(p, 3.0);
    return rec.n;
  },
  async td(b) {
    const p = await open(b, { url: 'species/corn-snake-pantherophis-guttatus.html', waitFor: () => document.readyState === 'complete', settle: 3000 });
    await L.hideCursor(p);
    await p.click('.sp-realbtn');
    await p.clock.resume();
    await p.waitForFunction(() => document.querySelector('canvas.sp3d-canvas') && (!document.querySelector('.sp3d-busy') || document.querySelector('.sp3d-busy').hidden), null, { timeout: 180000 }).catch(() => console.log('3d wait timed out'));
    await p.waitForTimeout(3000);
    await p.click('button.sp3d-fsc');
    await p.waitForTimeout(5000);
    await p.addStyleTag({ content: '.sp3d-bar, .sp3d-views, .sp3d-hint, .sp3d-fsc, .sp3d-cap, .sp3d-wrap button, .sp3d-about, .sp3d-more { opacity: 0 !important; pointer-events: none; }' });
    await p.waitForTimeout(500);
    await L.freeze(p);
    const cv = await p.locator('canvas.sp3d-canvas').first().boundingBox();
    const cx = cv.x + cv.width * 0.5, cy = cv.y + cv.height * 0.55;
    // a slow, short orbit at the viewer's own framing (the edit pushes in; turning further shows the scene's edge)
    const rec = new L.Recorder('td');
    await rec.hold(p, 0.2);
    await p.mouse.move(cx + 120, cy); await p.mouse.down();
    const n = Math.round(6.0 * L.FPS);
    await rec.frames(p, n, async (i) => { const u = L.ease((i + 1) / n); await p.mouse.move(cx + 120 - 230 * u, cy - 8 * u); });
    await p.mouse.up();
    await rec.hold(p, 0.5);
    return rec.n;
  },
  // the rebuilt Christmas Cabin (v7.02), forced into its real 3D path (this machine has no GPU, so the page would pick
  // the simple 2D Cabin). XM_CABIN_STEP = one 60 Hz frame of the Cabin's own clock per drawn frame.
  async cabin(b) {
    const doors = {}; const DAY = 864e5, D1 = Date.parse('2026-12-01T00:00:00Z');
    for (let d = 1; d <= 11; d++) doors[d] = { at: D1 + (d - 1) * DAY + 5e6, via: 'day', run: d, ahead: 0, bonus: false };
    const seed = { 'sl-ev-advent:xmas2026:local': JSON.stringify({ doors, earned: 1, earnedUsed: 0, subUsed: 0 }), 'sl-sounds': 'off' };
    const p = await L.openPage(b, { view: { width: 1440, height: 810 }, dsf: 4 / 3, seed, demo: true, time: Date.parse('2026-12-12T18:30:00Z') });
    await p.addInitScript(() => { window.XM_CABIN_QUALITY = 3; window.XM_CABIN_3D = 1; window.XM_CABIN_STEP = 1000 / 60; });
    await L.go(p, 'index.html?christmas', 'load');
    await p.waitForFunction(() => window.__introDone && window.XM && XM.cabin && window.SL_EVENTS && SL_EVENTS.advent, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.addStyleTag({ content: HIDE + ' .xc-skip, .xc-views, .xc-prompt, .xm-hint, .xc-hint, .xc-top .xm-px { opacity: 0 !important; } .sl-ev-reveal .sl-ev-skip, .sl-ev-reveal [class*="plus"], .sl-ev-reveal [class*="Plus"] { display: none !important; }' });
    await p.evaluate(() => XM.cabin.open(true));
    await p.waitForFunction(() => XM.cabin.ready && true, null, { timeout: 60000 });
    await p.evaluate(() => XM.cabin.ready());
    await L.freeze(p);
    const rec = new L.Recorder('cabin');
    const three = () => p.evaluate(() => { const g = XM.cabin.three(); return { v: g.viewName(), busy: g.busy(), intro: document.getElementById('xm-cabin').classList.contains('xc-intro') }; });
    // the entrance plays by itself: outside -> the door -> the room
    let guard = 0;
    while (guard++ < 30 * 30) { await rec.frames(p, 15); const s = await three(); if (!s.intro && !s.busy) break; }
    console.log('  entrance done at frame', rec.n);
    await rec.hold(p, 0.8);
    for (const v of ['tree', 'fire', 'presents']) {
      // view() returns a promise that resolves when the move ends; on the frozen clock it would never resolve, so do not await it
      await p.evaluate((v) => { XM.cabin.three().view(v); }, v);
      guard = 0; while (guard++ < 200) { await rec.frames(p, 6); if (!(await three()).busy) break; }
      await rec.hold(p, 0.6);
      console.log('  view', v, 'settled at frame', rec.n);
    }
    // today's present (12 Dec): three taps, the unwrap, the reward
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => { const e = document.querySelector('#xm-cabin .xc-pr[data-day="12"]'); if (e) e.click(); });
      await rec.hold(p, 0.55);
    }
    console.log('  taps done at frame', rec.n);
    guard = 0; while (guard++ < 40) { await rec.frames(p, 15); if (await p.evaluate(() => !!document.querySelector('.sl-ev-reveal'))) break; }
    await rec.hold(p, 3.5);
    console.log('  reward at frame', rec.n);
    return rec.n;
  },
  // today's Advent reward, sharp: the same Cabin at twice the pixel density, the entrance skipped (it is in 'cabin'),
  // the 3D paused once the reward is up so only the card is drawn. The card's "Plus bonus" rows and "Skip animation"
  // are hidden: SnakeList Plus is not on sale yet, so the film must not show its rewards.
  async reveal(b) {
    const doors = {}; const DAY = 864e5, D1 = Date.parse('2026-12-01T00:00:00Z');
    for (let d = 1; d <= 11; d++) doors[d] = { at: D1 + (d - 1) * DAY + 5e6, via: 'day', run: d, ahead: 0, bonus: false };
    const seed = { 'sl-ev-advent:xmas2026:local': JSON.stringify({ doors, earned: 1, earnedUsed: 0, subUsed: 0 }), 'sl-sounds': 'off' };
    const p = await L.openPage(b, { view: { width: 1440, height: 810 }, dsf: 2, seed, demo: true, time: Date.parse('2026-12-12T18:30:00Z') });
    await p.addInitScript(() => { window.XM_CABIN_QUALITY = 3; window.XM_CABIN_3D = 1; });
    await L.go(p, 'index.html?christmas', 'load');
    await p.waitForFunction(() => window.__introDone && window.XM && XM.cabin && window.SL_EVENTS && SL_EVENTS.advent, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.addStyleTag({ content: HIDE + ' .xc-skip, .xc-views, .xc-prompt, .xm-hint, .xc-hint, .xc-hint3d, .xc-top .xm-px { opacity: 0 !important; } .sl-ev-rv-bonus, .sl-ev-rv-skipanim { display: none !important; }' });
    await p.evaluate(() => XM.cabin.open(true));
    await p.waitForFunction(() => XM.cabin.ready && true, null, { timeout: 60000 });
    await p.evaluate(() => XM.cabin.ready());
    await p.waitForFunction(() => XM.cabin.three && XM.cabin.three(), null, { timeout: 120000 });
    await p.evaluate(() => { XM.cabin.three().skip(); });
    await p.waitForTimeout(3000);
    await p.evaluate(() => { XM.cabin.three().view('presents'); });
    await p.waitForFunction(() => !XM.cabin.three().busy(), null, { timeout: 180000, polling: 500 });
    await p.waitForTimeout(1500);
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => { const e = document.querySelector('#xm-cabin .xc-pr[data-day="12"]'); if (e) e.click(); });
      if (i < 2) await p.waitForTimeout(1500);
    }
    await p.waitForFunction(() => !!document.querySelector('.sl-ev-reveal'), null, { timeout: 60000, polling: 50 });
    await p.evaluate(() => XM.cabin.three().pause(true));
    await L.freeze(p);
    console.log('  bonus rows visible:', await p.evaluate(() => [...document.querySelectorAll('.sl-ev-rv-bonus')].filter((e) => e.offsetParent).length));
    const rec = new L.Recorder('reveal');
    await rec.hold(p, 4.0);
    return rec.n;
  },
  // LIVE site, fresh profile (only the onboarding-skip keys and the dark theme setting; no demo data, no account)
  async sightings(b) {
    const LIVE = process.env.LIVE || 'https://snakelist.com/';
    // 'Use my location' is answered with a point in Everglades National Park, Florida (the browser's test geolocation)
    const p = await L.openPage(b, { view: { width: 1280, height: 900 }, dsf: 2, seed: { 'snakelist.theme': 'dark' }, time: T0, geo: { latitude: 25.39, longitude: -80.93 } });
    await p.goto(LIVE, { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 180000 });
    console.log('  live version', await p.evaluate(() => (document.querySelector('.sl-ver') || {}).textContent));
    await p.click('#tab-sightings');
    await p.waitForFunction(() => window.SL_SJ && SL_SJ.ready, null, { timeout: 90000 });
    await p.waitForTimeout(2000);
    await p.addStyleTag({ content: HIDE });
    await L.jumpTo(p, '#sj-subnav', 120);
    await p.waitForTimeout(500);
    await L.freeze(p);
    await L.cursorInit(p);
    const tag = (sel, id) => p.evaluate(([sel, id]) => { const q = document.querySelector(sel); const bs = [...q.parentElement.querySelectorAll('button')]; bs[bs.length - 1].id = id; }, [sel, id]);
    // smooth scroll of the sheet's own scroller so `sel` sits at `frac` of the window height
    const glide = async (rec, sel, frac, sec) => {
      const n = Math.round(sec * L.FPS);
      const [y0, y1] = await p.evaluate(([sel, frac]) => {
        const e = document.querySelector(sel); let s = e.parentElement; while (s && !(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
        window.__glide = s; const r = e.getBoundingClientRect(); return [s.scrollTop, s.scrollTop + r.top - innerHeight * frac];
      }, [sel, frac]);
      await rec.frames(p, n, async (i) => { await p.evaluate((y) => { window.__glide.scrollTop = y; }, y0 + (y1 - y0) * L.ease((i + 1) / n)); });
    };
    const rec = new L.Recorder('sightings');
    await L.cursorAt(p, 1000, 700);
    await rec.hold(p, 0.3);
    await L.clickOn(p, rec, '.sj-add', { move: 0.6, after: 0.7 });
    console.log('  form open at frame', rec.n);
    await p.evaluate(() => { const f = document.querySelector('#sj-f-where').closest('form, [class*="sheet"], [role="dialog"]') || document; const b = [...f.querySelectorAll('button')].find((b) => b.offsetParent && /Use my location/.test(b.textContent)); b.id = 'vid-loc'; });
    await L.clickOn(p, rec, '#vid-loc', { move: 0.5, after: 0.1 });
    for (let i = 0; i < 40; i++) { await rec.frames(p, 1); await L.sleep(50); }
    console.log('  where =', await p.evaluate(() => document.querySelector('#sj-f-where').value));
    await L.clickOn(p, rec, '#sj-f-sp', { move: 0.5, after: 0.1 });
    await L.typeIn(p, rec, '#sj-f-sp', 'burmese python', 2);
    await rec.hold(p, 0.5);
    await p.keyboard.press('Enter'); await rec.hold(p, 0.4);
    console.log('  species 1 at frame', rec.n);
    await tag('#sj-f-qty', 'vid-plus0');
    await L.clickOn(p, rec, '#vid-plus0', { move: 0.5, after: 0.35 });
    await glide(rec, '#sj-f-addrow', 0.55, 0.6);
    await L.clickOn(p, rec, '#sj-f-addrow', { move: 0.5, after: 0.3 });
    await glide(rec, '#sj-fr1-sp', 0.42, 0.6);
    await L.clickOn(p, rec, '#sj-fr1-sp', { move: 0.4, after: 0.1 });
    await L.typeIn(p, rec, '#sj-fr1-sp', 'southern water snake', 2);
    await rec.hold(p, 0.5);
    await p.keyboard.press('Enter'); await rec.hold(p, 0.4);
    console.log('  species 2 at frame', rec.n);
    await tag('#sj-fr1-qty', 'vid-plus1');
    await L.clickOn(p, rec, '#vid-plus1', { move: 0.5, after: 0.25 });
    await L.clickOn(p, rec, '#vid-plus1', { move: 0.1, after: 0.4 });
    console.log('  total', await p.evaluate(() => document.querySelector('#sj-f-total').textContent));
    await L.clickOn(p, rec, '#sj-f-save', { move: 0.6, after: 0.1, hide: true });
    console.log('  saved at frame', rec.n);
    for (let i = 0; i < 75; i++) { await rec.frames(p, 1); await L.sleep(60); }   // the outing's species photos load
    console.log('  summary shown, frame', rec.n);
    // close the summary: My Sightings, then its map
    await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.offsetParent && /close/i.test(b.getAttribute('aria-label') || '') && b.closest('[class*="sj"]')); if (x) x.click(); });
    await rec.hold(p, 0.6);
    console.log('  journal at frame', rec.n);
    await rec.hold(p, 1.2);
    await L.clickOn(p, rec, '#sj-subnav [data-sub="map"]', { move: 0.5, after: 0.0, hide: true });
    console.log('  map clicked at frame', rec.n);
    for (let i = 0; i < 30; i++) { await rec.frames(p, 1); await L.sleep(60); }
    const my = await p.evaluate(() => { const m = document.querySelector('#sj-subnav'); return m.getBoundingClientRect().top + scrollY - 70; });
    await L.scrollTo(p, rec, my, 0.8);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button, label')].find((b) => b.offsetParent && /SnakeList \(yours\)/.test(b.textContent)); if (b) b.id = 'vid-yours'; });
    if (await p.$('#vid-yours')) await L.clickOn(p, rec, '#vid-yours', { move: 0.5, after: 0.0, hide: true });
    console.log('  yours clicked at frame', rec.n);
    for (let i = 0; i < 110; i++) { await rec.frames(p, 1); await L.sleep(80); }
    // tidy up: delete the test outing (the profile is thrown away anyway)
    await p.evaluate(() => { const d = document.querySelector('.sj-card.sj-ses [data-act="ses-del"]'); if (d) d.click(); }).catch(() => {});
    return rec.n;
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES).filter((k) => k !== 'sightings');
  for (const n of names) {
    const t = Date.now();
    const b = await L.launch();
    try { console.log(n, 'frames', await SCENES[n](b), ((Date.now() - t) / 60000).toFixed(1), 'min'); }
    catch (e) { console.log(n, 'FAILED', e.message.slice(0, 400)); }
    await b.close();
  }
})();
