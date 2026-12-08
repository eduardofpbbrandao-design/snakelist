// SnakeList preview film - every real-app scene, recorded in virtual time (see lib.js) from a local server.
//   python3 -m http.server 8986 --bind 127.0.0.1        (repo root)
//   node tools/video/capture/scenes.js home checklist ...   (no names = all scenes)
// Frames: $FRAMES/<clip>/00000.jpg (default scratchpad/video/v3/frames). DSF per scene below (2 = 2880x1620 for push-ins).
// A made-up demo profile is seeded (no account, places say "Demo place"); ads / analytics / IP lookups are blocked.
const L = require('./lib');

const SCENES = {
  // homepage hero (December logo, snow), then a glide down to the tabs
  async home(b) {
    const p = await L.home(b, { dsf: 4 / 3, settle: 4000 });
    const rec = new L.Recorder('home');
    // v6.98: no pop-ups or to-dos in the opening shot - the SnakeList Plus card and the red "Door N is ready to open" /
    // "Christmas tasks ... present ready" chips (the countdown banner and the Christmas Cabin chip stay)
    await p.addStyleTag({ content: '#slp-card, .sl-ev-xn.is-hot { display: none !important; }' });
    await p.evaluate(() => window.scrollTo(0, 0));
    await rec.hold(p, 2.6);
    const y = await L.topOf(p, '#tab-guide', 470).catch(() => 700);
    await L.scrollTo(p, rec, Math.max(0, y), 2.2);
    await rec.hold(p, 1.0);
    return rec.n;
  },
  // checklist: search "python", then Other filters > New species
  async checklist(b) {
    const p = await L.home(b, { dsf: 4 / 3 });
    const rec = new L.Recorder('checklist');
    await L.jumpTo(p, '#tab-guide', 24);
    await L.cursorAt(p, 1100, 700);
    await rec.hold(p, 0.3);
    await L.clickOn(p, rec, '#search', { move: 0.6, after: 0.2 });
    await L.typeIn(p, rec, '#search', 'python', 3);
    await rec.hold(p, 1.2);
    await p.evaluate(() => { const s = document.getElementById('search'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); s.blur(); });
    await L.clickOn(p, rec, '.fsec[data-sec="other"] > summary', { move: 0.6, after: 0.4 });
    await L.clickOn(p, rec, '#chip-newsp', { move: 0.6, after: 0.5 });
    const y = await L.topOf(p, '#grid', 120);
    await L.hideCursor(p);
    await L.scrollTo(p, rec, y, 1.5);
    await rec.hold(p, 1.0);
    return rec.n;
  },
  // a species page: photo with credit, facts, scroll to the distribution
  async species(b) {
    const p = await L.home(b, { dsf: 4 / 3, url: 'species/green-mamba-dendroaspis-angusticeps.html', waitFor: () => document.readyState === 'complete', settle: 4000 });
    const rec = new L.Recorder('species');
    await rec.hold(p, 1.5);
    const target = await p.evaluate(() => { const h = [...document.querySelectorAll('h2,h3')].find((e) => /^\s*Distribution/.test(e.textContent)); return h ? h.getBoundingClientRect().top + scrollY - 40 : 1300; });
    await L.scrollTo(p, rec, target, 2.4);
    await rec.hold(p, 1.6);
    return rec.n;
  },
  // the map: Species Heatmap, then the 3D globe flying over South America (two clips)
  async map(b) {
    const p = await L.home(b, { dsf: 4 / 3, url: 'index.html?tab=map', waitFor: () => window.__introDone && document.getElementById('globe-stage') && window.SL_MAP_GEO_DONE, settle: 4000,
      prep: async (p) => { await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' })); } });
    const rec = new L.Recorder('map');
    await L.cursorAt(p, 1000, 640);
    await rec.hold(p, 0.4);
    await L.moveTo(p, rec, '#hm-toggle', 0.7); await L.ripple(p);
    await p.click('#hm-toggle');
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
    await rec.hold(p, 1.0);
    if (await p.locator('#hm-collapse').isVisible().catch(() => false)) await L.clickOn(p, rec, '#hm-collapse', { move: 0.5, after: 0.5 });
    await L.hideCursor(p);
    await rec.hold(p, 1.2);
    const n1 = rec.n;
    await p.click('#td-toggle');
    await p.clock.resume();
    await p.waitForFunction(() => window.SL_MAP3D && SL_MAP3D.map && SL_MAP3D.map() && SL_MAP3D.map().loaded() && SL_MAP3D.map().areTilesLoaded(), null, { timeout: 120000 });
    await p.waitForTimeout(4000);
    await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(1500);
    await L.freeze(p);
    const rec2 = new L.Recorder('map3d');
    await rec2.hold(p, 0.4);
    await p.evaluate(() => SL_MAP3D.map().flyTo({ center: [-63, -6], zoom: 3.9, pitch: 62, bearing: -18, duration: 4200, essential: true }));
    await rec2.frames(p, Math.round(4.6 * L.FPS), async () => { await L.sleep(120); });
    await rec2.hold(p, 0.5);
    return n1 + '+' + rec2.n;
  },
  // My Sightings (cards with the demo notes), then the Journal view
  async sightings(b) {
    const p = await L.home(b, { dsf: 2 });
    const rec = new L.Recorder('sightings');
    await L.jumpTo(p, '#tab-guide', 24);
    await L.cursorAt(p, 700, 500);
    await rec.hold(p, 0.3);
    await L.clickOn(p, rec, '#tab-sightings', { move: 0.6, after: 1.4 });
    const j = 'button:has-text("Journal") >> nth=0';
    if (await p.locator(j).count()) await L.clickOn(p, rec, j, { move: 0.7, after: 2.4, hide: true });
    else await rec.hold(p, 2);
    return rec.n;
  },
  // 3D: the rattlesnake's page, Explore in 3D, a slow orbit, Open mouth (two clips)
  async viewer3d(b) {
    const p = await L.home(b, { dsf: 4 / 3, url: 'species/western-diamond-backed-rattlesnake-crotalus-atrox.html', waitFor: () => document.readyState === 'complete', settle: 3000 });
    const rec = new L.Recorder('3d');
    await L.cursorAt(p, 900, 600);
    await rec.hold(p, 0.4);
    await L.moveTo(p, rec, '.sp-realbtn', 0.8); await L.ripple(p);
    await rec.hold(p, 0.3);
    await L.hideCursor(p);
    await p.click('.sp-realbtn');
    await p.clock.resume();
    await p.waitForFunction(() => document.querySelector('canvas.sp3d-canvas') && (!document.querySelector('.sp3d-busy') || document.querySelector('.sp3d-busy').hidden), null, { timeout: 180000 }).catch(() => console.log('3d wait timed out'));
    await p.waitForTimeout(6000);
    await L.freeze(p);
    const rec2 = new L.Recorder('3d-b');
    const cv = await p.locator('canvas.sp3d-canvas').first().boundingBox();
    const cx = cv.x + cv.width * 0.5, cy = cv.y + cv.height * 0.62;
    await rec2.hold(p, 0.4);
    await p.mouse.move(cx + 200, cy); await p.mouse.down();
    const n = Math.round(2.4 * L.FPS);
    await rec2.frames(p, n, async (i) => { await p.mouse.move(cx + 200 - 520 * L.ease((i + 1) / n), cy - 40 * L.ease((i + 1) / n)); });
    await p.mouse.up();
    await rec2.hold(p, 0.3);
    const om = 'button:has-text("Open mouth")';
    if (await p.locator(om).count()) {
      await L.cursorAt(p, cx + 100, cy - 120);
      await L.moveTo(p, rec2, om, 0.6); await L.ripple(p);
      await p.locator(om).first().click();
      await rec2.hold(p, 0.4);
      await L.hideCursor(p);
    }
    await p.mouse.move(cx - 150, cy); await p.mouse.down();
    const m = Math.round(2.6 * L.FPS);
    await rec2.frames(p, m, async (i) => { await p.mouse.move(cx - 150 + 300 * L.ease((i + 1) / m), cy + 25 * L.ease((i + 1) / m)); });
    await p.mouse.up();
    await rec2.hold(p, 0.8);
    return rec.n + '+' + rec2.n;
  },
  // quiz: the menu, then "Name that snake" (photo quiz): a question answered correctly. The answer is found by matching
  // the question's photo against window.SL_PHOTOS (the photo sheets the quiz itself uses).
  async quiz(b) {
    const p = await L.home(b, { dsf: 2, prep: async (p) => { await p.evaluate(() => document.getElementById('tab-quiz').click()); } });
    const rec = new L.Recorder('quiz');
    await L.jumpTo(p, '#tab-guide', 24);
    await L.cursorAt(p, 1150, 640);
    await rec.hold(p, 0.6);
    await L.clickOn(p, rec, '.pq-mode[data-mode="name"]', { move: 0.8, after: 0.7 });
    await L.clickOn(p, rec, '.pq-btn[data-act="start"]', { move: 0.6, after: 0.2 });
    await L.jumpTo(p, '#tab-guide', 24);
    await rec.hold(p, 1.0);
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
    if (right) await L.clickOn(p, rec, '.pq-choice[data-id="' + right + '"]', { move: 0.8, after: 2.2, hide: true });
    else await rec.hold(p, 2);
    return rec.n;
  },
  // achievements: the trophy room, scrolled a little
  async achievements(b) {
    const p = await L.home(b, { dsf: 2 });
    const rec = new L.Recorder('achievements');
    await L.jumpTo(p, '#tab-guide', 24);
    await L.cursorAt(p, 900, 500);
    await rec.hold(p, 0.3);
    const btn = 'button:has-text("Achievements") >> nth=0';
    await L.moveTo(p, rec, btn, 0.7); await L.ripple(p);
    await p.locator(btn).click();
    await rec.hold(p, 1.6);
    await L.hideCursor(p);
    const sc = await p.evaluate(() => {
      const els = [...document.querySelectorAll('dialog[open] *, .ach-panel *, [role=dialog] *')].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      if (!els.length) return null; els[0].setAttribute('data-vid-scroll', '1'); return els[0].scrollTop;
    });
    if (sc != null) {
      const n = Math.round(1.6 * L.FPS);
      await rec.frames(p, n, async (i) => { await p.evaluate((y) => { document.querySelector('[data-vid-scroll]').scrollTop = y; }, sc + 300 * L.ease((i + 1) / n)); });
    }
    await rec.hold(p, 1.6);
    return rec.n;
  },
  // Christmas Cabin, then today's Advent present opened in the room (the reward reveal)
  async cabin(b) {
    const p = await L.home(b, { dsf: 2, waitFor: () => window.__introDone && document.querySelectorAll('#grid .card').length > 8 && window.SL_EVENTS && document.getElementById('tab-cabin'), settle: 3000,
      prep: async (p) => { await p.evaluate(() => document.getElementById('tab-cabin').click()); await p.waitForTimeout(4000); } });
    await L.jumpTo(p, '#xm-cabin', 10).catch(() => {});
    const rec = new L.Recorder('cabin');
    await rec.hold(p, 2.6);
    const today = '.xc-pr.is-hero';
    if (await p.locator(today).count()) {
      const d = await L.center(p, today);
      await L.cursorAt(p, d.x + 260, d.y - 120);
      await L.moveTo(p, rec, today, 0.8); await L.ripple(p);
      await p.locator(today).first().click();
      await rec.hold(p, 0.15);
      await L.hideCursor(p);
      await rec.hold(p, 4.2);
    } else { console.log('  no present for today'); await rec.hold(p, 3); }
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
