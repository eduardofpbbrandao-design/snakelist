// SnakeList class presentation film (6KH, 17 Dec 2026) - captures of the REAL, BUILT site (index.html, species pages) on the
// virtual clock of lib.js (every frame exactly 1/30 s apart, however slow the software-GPU browser is).
//   PORT=9302 FRAMES=<scratch>/classvideo/w/frames node tools/video/capture/filmcv.js [scene ...]
// The site as a visitor sees it on 16-17 Dec 2026 (Christmas look on, light theme), opening/tour/cookie/nudges skipped,
// a made-up demo profile (lib.js DEMO_STATE + a few journal entries with country names only: no account, no real person's
// sightings, no coordinates, no emails). Hidden in every shot: cookie bar / nudges / toasts (lib.js + HIDE), the map's
// "New to the map?" tip, the Plus promo card, the Plus bonus rows of the Advent reward (Plus is not on sale).
//   home    hero photo screen (Christmas logo, snow) -> scroll to the checklist -> search "viper" -> real photo cards
//   filter  checklist: "Venom & poison" opened, "Venomous" clicked (the species count changes)
//   seen    checklist "eyelash viper" searched, Mark Seen clicked, pointer to "See more info"
//   page    Eyelash Viper species page: photo, name, facts, a slow scroll
//   map     Map tab: Brazil clicked on the map (zooms, its species panel opens), scroll to the panel
//   td      Corn Snake 3D model (full screen): drag-orbit, then zoom towards the head
//   quiz    Snake ID Challenge: the right answer is clicked, the feedback appears
//   sight   Sightings > My field journal (demo entries), then "Add sighting" opens the form
//   xmas    Christmas Cabin (the simple cabin this machine gets), today's present (door 16) tapped, the reward
//   ach     Achievements panel
//   grid    the checklist's photo cards, slow scroll
//   logo    the opening's own logo animation (site markup + CSS keyframes, year-round logo), transparent PNGs at 2x
//   old     the first version of the app saved in Git, rendered from `git show <first>:snakelist-synced.html` (still)
//   now     today's checklist (still, same framing as `old`)
const L = require('./lib');
const fs = require('fs'), path = require('path'), cp = require('child_process');

const OUT = process.env.FRAMES || '/tmp/claude-0/s/567477170536/scratchpad/classvideo/w/frames';
const ROOT = path.resolve(__dirname, '../../..');
const HIDE = 'html { scrollbar-gutter: auto !important; } #sl-slowconn, #bm-corner, .sl-tour-tip, .xc-lite { display: none !important; }'
  + ' #sl-top, .sl-top, #slp-card, .sl-ev-xn.is-hot, .xa-toast-wrap, .xa-toast, .sl-mtoast, .sla-toast, .sla-celeb, .ac-toast, .sl-toast, .toast, #toast { visibility: hidden !important; }'
  + ' .sl-mtoast, .sla-toast, .xa-toast-wrap, .ac-toast, .sl-ev-rv-bonus, .sl-ev-rv-skipanim, .sla-celeb, .sla-celeb-card, .ac-reveal, .sl-ev-toast { display: none !important; }';
const T0 = Date.parse('2026-12-16T15:30:00Z');
const DEMO = JSON.parse(JSON.stringify(L.DEMO_STATE));
DEMO.done = DEMO.done.filter((x) => x !== 'bothriechis-schlegelii');
DEMO.notes = {
  'vipera-latastei': { iso: '2026-05-02', when: '2 May 2026', where: 'Portugal', cond: 'alive' },
  'zamenis-longissimus': { iso: '2026-07-09', when: '9 Jul 2026', where: 'France', cond: 'alive' },
  'natrix-maura': { iso: '2026-06-21', when: '21 Jun 2026', where: 'Spain', cond: 'alive', n: '2' },
  'malpolon-monspessulanus': { iso: '2026-08-15', when: '15 Aug 2026', where: 'Portugal', cond: 'alive' },
};
// Advent: doors 1-15 opened on their days (a made-up demo history), so today's door 16 is the one waiting
const DOORS = {}; for (let d = 1; d <= 15; d++) DOORS[d] = { at: Date.parse('2026-12-01T10:00:00Z') + (d - 1) * 864e5, via: 'day', run: d, ahead: 0, bonus: false };
const SP = 'species/eyelash-viper-bothriechis-schlegelii.html';
const SPFONT = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&display=swap';
const HOMEREADY = () => window.__introDone && document.getElementById('grid') && document.querySelectorAll('#grid .card').length > 8;

async function open(b, o) {
  o = Object.assign({ view: { width: 1024, height: 576 }, dsf: 2, time: T0 }, o);
  o.seed = Object.assign({ 'sl-web-state': JSON.stringify(DEMO), 'sl-sounds': 'off', 'sl-ev-advent:xmas2026:local': JSON.stringify({ doors: DOORS, earned: 1, earnedUsed: 0, subUsed: 0 }) }, o.seed || {});
  o.demo = false; o.url = o.url || 'index.html';
  const p = await L.openPage(b, o);
  if (o.random != null) {
    await p.addInitScript((s) => { let x = s >>> 0; Math.random = () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, o.random);
  }
  if (o.init) await p.addInitScript(o.init);
  // the demo profile's seeded Advent doors earn achievements on load; their "Achievement unlocked" card is dismissed with its
  // own "Nice!" button the moment it appears, so it never covers the footage
  await p.addInitScript(() => {
    new MutationObserver(() => { for (const c of document.querySelectorAll('.sla-celeb')) { const ok = c.querySelector('[data-c=ok]'); if (ok && !ok.__vid) { ok.__vid = 1; ok.click(); } c.style.setProperty('display', 'none', 'important'); } })
      .observe(document.documentElement, { childList: true, subtree: true });
    // the newer unlock reveal (SL_ACH_UI.celebrate): skipped in the footage (the achievement is still earned)
    const patch = () => { const u = window.SL_ACH_UI; if (u && u.celebrate && !u.__vid) { u.__vid = 1; u.celebrate = (b, next) => { if (next) setTimeout(next, 0); }; } };
    let k = 0; const iv = setInterval(() => { patch(); if (++k > 4000) clearInterval(iv); }, 25);
  });
  await L.go(p, o.url, 'load');
  await p.waitForFunction(o.waitFor || HOMEREADY, null, { timeout: 120000 });
  if (o.url.startsWith('species/')) {
    await p.addStyleTag({ url: SPFONT }).catch(() => {});
    await p.evaluate(() => document.fonts.ready);
  }
  await p.addStyleTag({ content: HIDE });
  if (o.prep) await o.prep(p);
  await p.waitForTimeout(o.settle || 2500);
  if (o.freeze !== false) await L.freeze(p);
  await L.cursorInit(p);
  return p;
}
const log = (dir, o) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'geo.json'), JSON.stringify(o, null, 1)); console.log('  ' + JSON.stringify(o).slice(0, 600)); };
const vtop = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + scrollY : null; }, sel);
async function glide(p, rec, y, sec) { return L.scrollTo(p, rec, y, sec); }
// glide so that `sel` ends `off` px below the window top, re-measuring every frame (the hero screen changes the layout
// while it scrolls away)
async function glideTo(p, rec, sel, off, sec) {
  const y0 = await p.evaluate(() => scrollY), n = Math.round(sec * L.FPS);
  await rec.frames(p, n, async (i) => { await p.evaluate(([s, o, y0, u]) => { const e = document.querySelector(s); const ty = e.getBoundingClientRect().top + scrollY - o; window.scrollTo(0, y0 + (ty - y0) * u); }, [sel, off, y0, L.ease((i + 1) / n)]); });
}

const SCENES = {
  async home(b) {
    const p = await open(b, {});
    await p.evaluate(() => window.scrollTo(0, 0)); await L.idle(p, 400);
    const rec = new L.Recorder('home');
    await L.hideCursor(p);
    await rec.hold(p, 2.6);
    await glideTo(p, rec, '#search', 150, 1.8);
    await rec.hold(p, 0.2);
    await L.cursorAt(p, 700, 420);
    await L.clickOn(p, rec, '#search', { move: 0.5, after: 0.1 });
    await L.typeIn(p, rec, '#search', 'viper', 4);
    await p.evaluate(() => document.getElementById('search').blur());
    await L.hideCursor(p);
    await rec.hold(p, 0.4);
    await glideTo(p, rec, '#search', 40, 1.4);
    await rec.hold(p, 1.6);
    log(rec.dir, { frames: rec.n, count: await p.evaluate(() => document.querySelectorAll('#grid .card').length) });
    await p.ctx.close();
  },
  async filter(b) {
    const p = await open(b, {});
    await L.jumpTo(p, '#search', 16);
    await L.idle(p, 600);
    const sum = 'details[data-sec=venom] > summary';
    const rec = new L.Recorder('filter');
    await L.cursorAt(p, 760, 460);
    await rec.hold(p, 0.6);
    await L.clickOn(p, rec, sum, { move: 0.7, after: 1.3 });
    const chip = await p.evaluate(() => { const c = [...document.querySelectorAll('button, label, [role=button], .chip, span')].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().top > 0).find((e) => /^Venomous\s*[\d,]+$/.test(e.textContent.trim())); if (!c) return null; c.setAttribute('data-vid', 'venomous'); return true; });
    if (!chip) throw new Error('Venomous chip not found');
    await L.clickOn(p, rec, '[data-vid=venomous]', { move: 0.7, after: 0.15, hide: true });
    await rec.hold(p, 3.5);
    log(rec.dir, { frames: rec.n });
    await p.ctx.close();
  },
  async seen(b) {
    const p = await open(b, {});
    await p.evaluate(() => { const s = document.getElementById('search'); s.value = 'eyelash viper'; s.dispatchEvent(new Event('input', { bubbles: true })); s.blur(); });
    await L.idle(p, 1500);
    const card = '#grid .card[data-id="bothriechis-schlegelii"]';
    await L.jumpTo(p, card, 70);
    await L.idle(p, 300);
    const rec = new L.Recorder('seen');
    await L.cursorAt(p, 760, 480);
    await rec.hold(p, 0.8);
    await L.clickOn(p, rec, card + ' .seen-btn', { move: 0.8, after: 1.8 });
    await L.moveTo(p, rec, card + ' .map-btn', 0.8);
    await rec.hold(p, 0.3);
    await L.ripple(p);
    await rec.hold(p, 1.0);
    log(rec.dir, { frames: rec.n, seen: await p.evaluate((c) => document.querySelector(c).className, card) });
    await p.ctx.close();
  },
  async page(b) {
    const p = await open(b, { url: SP, waitFor: () => document.readyState === 'complete' && document.querySelector('.sp-photo img') && document.querySelector('.sp-photo img').complete, settle: 3500 });
    await L.hideCursor(p);
    await p.evaluate(() => window.scrollTo(0, 0)); await L.idle(p, 300);
    const rec = new L.Recorder('page');
    await rec.hold(p, 3.2);
    await glide(p, rec, 330, 3.2);
    await rec.hold(p, 2.6);
    log(rec.dir, { frames: rec.n, h1: await p.evaluate(() => { const e = document.querySelector('h1'); return getComputedStyle(e).fontFamily + ' | ' + e.textContent.trim(); }) });
    await p.ctx.close();
  },
  async map(b) {
    const p = await open(b, { view: { width: 1280, height: 720 }, dsf: 2, settle: 4000,
      prep: async (p) => { await p.evaluate(() => document.getElementById('tab-map').click()); await p.waitForTimeout(5000); } });
    const stageTop = await vtop(p, '#globe-stage');
    await p.evaluate((y) => window.scrollTo(0, y), stageTop - 24);
    await L.idle(p, 800);
    const rec = new L.Recorder('map');
    const gs = await p.locator('#globe-stage').boundingBox();
    await L.cursorAt(p, gs.x + gs.width * 0.75, gs.y + gs.height * 0.8);
    await rec.hold(p, 1.0);
    // Brazil on the world map: from the explore shot it sits at ~34% / 62% of the map stage
    const bx = gs.x + gs.width * (+(process.env.BRX || 0.385)), by = gs.y + gs.height * (+(process.env.BRY || 0.54));
    await L.moveTo(p, rec, { x: bx, y: by }, 1.0);
    await L.ripple(p);
    await p.mouse.click(bx, by);
    await L.hideCursor(p);
    await rec.hold(p, 3.6);
    const name = await p.evaluate(() => { const e = document.querySelector('.cp-title, .cp-head h3, .cp-name, [class^=cp-] h2, [class^=cp-] h3'); return e ? e.textContent.trim().slice(0, 40) : (document.body.innerText.match(/(\w+)\n[\d,]+ species \(range/) || [])[1]; });
    console.log('  country panel:', name);
    const panel = await p.evaluate(() => { const a = [...document.querySelectorAll('a.cp-page')][0]; if (!a) return null; let e = a; for (let i = 0; i < 6 && e.parentElement; i++) { e = e.parentElement; if (e.getBoundingClientRect().height > 300) break; } return e.getBoundingClientRect().top + scrollY; });
    if (panel) await glide(p, rec, panel - 60, 2.6);
    await rec.hold(p, 1.0);
    const first = await p.evaluate(() => { const c = [...document.querySelectorAll('.card .map-btn')].find((e) => { const r = e.getBoundingClientRect(); return r.top > 100 && r.top < 700 && r.width > 0; }); if (!c) return false; c.setAttribute('data-vid', 'mapfirst'); return true; });
    if (first) { await L.cursorAt(p, 1100, 640); await L.moveTo(p, rec, '[data-vid=mapfirst]', 1.0); await L.ripple(p); }
    await rec.hold(p, 16.5 - rec.n / 30);
    log(rec.dir, { frames: rec.n, country: name, panel, first });
    await p.ctx.close();
  },
  async td(b) {
    const p = await open(b, { url: 'species/corn-snake-pantherophis-guttatus.html', view: { width: 1280, height: 720 }, dsf: 1.5, freeze: false, waitFor: () => document.readyState === 'complete', settle: 2500 });
    await L.hideCursor(p);
    await p.click('.sp-realbtn');
    await p.waitForFunction(() => document.querySelector('canvas.sp3d-canvas') && (!document.querySelector('.sp3d-busy') || document.querySelector('.sp3d-busy').hidden), null, { timeout: 180000 }).catch(() => console.log('3d wait timed out'));
    await p.waitForTimeout(3000);
    await p.click('button.sp3d-fsc').catch((e) => console.log('  no fullscreen button', e.message.slice(0, 80)));
    await p.waitForTimeout(5000);
    await p.addStyleTag({ content: '.sp3d-bar, .sp3d-views, .sp3d-hint, .sp3d-fsc, .sp3d-wrap button, .sp3d-about, .sp3d-more { opacity: 0 !important; pointer-events: none; }' });
    await p.waitForTimeout(800);
    await L.freeze(p);
    const cv = await p.locator('canvas.sp3d-canvas').first().boundingBox();
    console.log('  canvas', JSON.stringify(cv));
    const cx = cv.x + cv.width * 0.5, cy = cv.y + cv.height * 0.55;
    const rec = new L.Recorder('td');
    await rec.hold(p, 0.6);
    await p.mouse.move(cx + 160, cy); await p.mouse.down();
    let n = Math.round(7.5 * L.FPS);
    await rec.frames(p, n, async (i) => { const u = L.ease((i + 1) / n); await p.mouse.move(cx + 160 - 420 * u, cy - 10 * u); });
    await p.mouse.up();
    await rec.hold(p, 0.4);
    // towards the head: the viewer zooms on the wheel (centre of the canvas)
    const head = { x: +(process.env.HX || cx), y: +(process.env.HY || cy) };
    await p.mouse.move(head.x, head.y);
    n = Math.round(4.5 * L.FPS);
    await rec.frames(p, n, async (i) => { if (i % 3 === 0 && i < n - 20) await p.mouse.wheel(0, -60); });
    await rec.hold(p, 16.6 - rec.n / 30);
    log(rec.dir, { frames: rec.n, canvas: cv });
    await p.ctx.close();
  },
  async quiz(b) {
    const seed = +(process.env.QSEED || 2);
    const setup = async (dsf) => {
      const p = await open(b, { view: { width: 1024, height: 576 }, dsf, random: seed });
      await p.evaluate(() => document.getElementById('tab-quiz').click()); await L.idle(p, 800);
      await p.evaluate(() => [...document.querySelectorAll('.pq-mode')].find((e) => /Snake ID Challenge/.test(e.textContent)).click()); await L.idle(p, 1200);
      await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => /Start 10 questions/.test(e.textContent)).click());
      await L.idle(p, 1500); await p.waitForTimeout(2500); await L.idle(p, 600);
      await p.evaluate(() => { const c = document.querySelector('.pq-photo'); const r = c.getBoundingClientRect(); window.scrollBy(0, r.top - 18); });
      await L.idle(p, 300);
      return p;
    };
    // the right answer is read from the question itself: the photo on screen is matched to the species' sprite cell (as film5.js)
    const p = await setup(2);
    const right = await p.evaluate(() => {
      const D = window.SL_PHOTOS, st = document.querySelector('.pq-photo').getAttribute('style') || '';
      for (const c of document.querySelectorAll('.pq-choice')) {
        const it = D && D.items[c.dataset.id]; if (!it) continue;
        const col = it[1] % D.cols, row = Math.floor(it[1] / D.cols);
        const url = D.path.replace('%d', it[0]), pos = (D.cols > 1 ? col / (D.cols - 1) * 100 : 0) + '% ' + (D.rows > 1 ? row / (D.rows - 1) * 100 : 0) + '%';
        if (st.includes(url) && st.includes('background-position:' + pos)) return c.dataset.id;
      }
      return null;
    });
    console.log('  right answer', right);
    const ok = await p.evaluate((id) => { const r = [...document.querySelectorAll('.pq-choice')].find((c) => c.getAttribute('data-id') === id); if (r) r.setAttribute('data-vid', 'right'); return r ? r.textContent.trim() : null; }, right);
    if (!ok) throw new Error('right answer not found');
    const rec = new L.Recorder('quiz');
    await L.cursorAt(p, 900, 520);
    await rec.hold(p, 2.4);
    await L.clickOn(p, rec, '[data-vid=right]', { move: 1.0, after: 0.15, hide: true });
    await rec.hold(p, 1.4);
    // follow the feedback if it sits below the window
    const fb = await p.evaluate(() => { const e = document.querySelector('.pq-feedback, .pq-fb, .pq-result, [class*=pq-ans]'); return e ? [e.getBoundingClientRect().top + scrollY, e.getBoundingClientRect().height, e.className] : null; });
    console.log('  feedback', JSON.stringify(fb));
    if (fb && fb[0] + Math.min(fb[1], 200) > (await p.evaluate(() => scrollY)) + 560) await glide(p, rec, fb[0] + Math.min(fb[1], 220) - 540, 2.0);
    await rec.hold(p, 16.6 - rec.n / 30);
    log(rec.dir, { frames: rec.n, right: ok, seed, fb });
    await p.ctx.close();
  },
  async sight(b) {
    const p = await open(b, { prep: async (p) => { await p.click('#tab-sightings'); await p.waitForTimeout(2000); } });
    await L.jumpTo(p, '#tab-sightings', -4);
    await L.idle(p, 800);
    const rec = new L.Recorder('sight');
    await L.cursorAt(p, 600, 500);
    await rec.hold(p, 1.6);
    const y = await p.evaluate(() => scrollY);
    await glide(p, rec, y + 300, 2.0);
    await rec.hold(p, 0.6);
    await glide(p, rec, y + 60, 1.2);
    await L.clickOn(p, rec, '.sj-add', { move: 0.8, after: 0.15, hide: true });
    await rec.hold(p, 10.2 - rec.n / 30);
    log(rec.dir, { frames: rec.n });
    await p.ctx.close();
  },
  async xmas(b) {
    const p = await open(b, { view: { width: 1280, height: 720 }, dsf: 1.5, prep: async (p) => { await p.click('#tab-cabin'); await p.waitForTimeout(3500); } });
    const top = await p.evaluate(() => { const e = document.querySelector('.xc-pr.is-hero'); let s = e; while (s && s.getBoundingClientRect().height < 300) s = s.parentElement; return s ? s.getBoundingClientRect().top + scrollY : 0; });
    await p.evaluate((y) => window.scrollTo(0, y - 40), top);
    await L.idle(p, 800);
    const rec = new L.Recorder('xmas');
    await L.cursorAt(p, 1100, 300);
    await rec.hold(p, 2.0);
    await L.clickOn(p, rec, '.xc-pr.is-hero', { move: 1.0, after: 0.6 });
    for (let i = 0; i < 2; i++) { if (await p.evaluate(() => !document.querySelector('.sl-ev-reveal'))) { await L.ripple(p); await p.locator('.xc-pr.is-hero').first().click({ force: true }).catch(() => {}); await rec.hold(p, 0.6); } }
    await L.hideCursor(p);
    await rec.hold(p, 10.6 - rec.n / 30);
    log(rec.dir, { frames: rec.n, reveal: await p.evaluate(() => !!document.querySelector('.sl-ev-reveal')), bonus: await p.evaluate(() => [...document.querySelectorAll('.sl-ev-rv-bonus')].filter((e) => e.offsetParent).length) });
    await p.ctx.close();
  },
  async ach(b) {
    const p = await open(b, {});
    await L.jumpTo(p, '#search', 140);
    await L.idle(p, 400);
    const rec = new L.Recorder('ach');
    await L.cursorAt(p, 600, 400);
    await rec.hold(p, 0.3);
    await L.clickOn(p, rec, 'button:has-text("Achievements")', { move: 0.7, after: 0.15, hide: true });
    await rec.hold(p, 6.6 - rec.n / 30);
    log(rec.dir, { frames: rec.n });
    await p.ctx.close();
  },
  async grid(b) {
    const p = await open(b, { view: { width: 1280, height: 720 }, dsf: 1.5 });
    const y0 = (await vtop(p, '#grid')) - 30;
    await p.evaluate((y) => window.scrollTo(0, y), y0); await L.idle(p, 600);
    for (let i = 1; i <= 6; i++) { await p.evaluate((y) => window.scrollTo(0, y), y0 + i * 300); await p.waitForTimeout(700); await L.idle(p, 200); }
    await p.evaluate((y) => window.scrollTo(0, y), y0); await L.idle(p, 300); await p.waitForTimeout(1500);
    await L.hideCursor(p);
    const rec = new L.Recorder('grid');
    const n = Math.round(9 * L.FPS);
    await rec.frames(p, n, async (i) => { await p.evaluate((y) => window.scrollTo(0, y), y0 + 1300 * (i / n)); });
    log(rec.dir, { frames: rec.n });
    await p.ctx.close();
  },
  async logo(b) {
    const ZOOM = +(process.env.LOGOZOOM || 1.4);
    const p = await open(b, { url: 'index.html?christmas=off&logo=normal', view: { width: 1920, height: 1080 }, dsf: 2 });
    const c = await p.ctx.newCDPSession(p); await c.send('Animation.enable'); await c.send('Animation.setPlaybackRate', { playbackRate: 0 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.addStyleTag({ content: 'html, body, .sl-root { background: transparent !important; } .sl-root::before, html::after { display: none !important; } .sl-root > :not(.mark-defs), body > :not(.sl-root):not(.vid-intro) { display: none !important; } .vid-intro::before, .vid-intro::after { display: none !important; }' });
    const bb = await p.evaluate((z) => {
      const w = document.createElement('div'); w.className = 'intro vid-intro'; w.style.zIndex = '2147483000';
      const ic = document.querySelector('#intro .intro-content').cloneNode(true); ic.style.zoom = String(z);
      // v2 fix: the clone's clip path (#tick-clip-intro) had the same id as the hidden original, so url(#tick-clip-intro)
      // resolved to the hidden one and the tick's stroke was drawn unclipped (too thick, a flat end instead of the head).
      // Give the clone's ids their own names and point its references at them.
      for (const el of ic.querySelectorAll('[id]')) {
        const old = el.id, nu = old + '-vid'; el.id = nu;
        for (const r of ic.querySelectorAll('[clip-path], [mask], [fill], [href]')) for (const at of ['clip-path', 'mask', 'fill']) {
          const v = r.getAttribute(at); if (v && v.includes('#' + old + ')')) r.setAttribute(at, v.replace('#' + old + ')', '#' + nu + ')'));
        }
      }
      w.appendChild(ic); document.body.appendChild(w);
      document.getAnimations(); const r = w.querySelector('.intro-line').getBoundingClientRect(); return [r.left, r.top, r.width, r.height];
    }, ZOOM);
    await p.evaluate(() => window.__vtStep(0));
    const dir = path.join(OUT, 'logo'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const clip = { x: Math.max(0, Math.floor(bb[0] - 60)), y: Math.max(0, Math.floor(bb[1] - 60)), width: Math.ceil(bb[2] + 120), height: Math.ceil(bb[3] + 120) };
    fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify({ clip, line: bb, zoom: ZOOM }));
    for (let i = 0; i < 72; i++) {
      await p.screenshot({ path: path.join(dir, String(i).padStart(5, '0') + '.png'), omitBackground: true, clip });
      await L.step(p);
    }
    await p.ctx.close();
  },
  async hlogo(b) {
    // v2: the header logo itself (h1.sl-title: the snake S, "nakeList", the rattlesnake tick), year-round version (no Santa
    // hat, no stocking), rendered in place by the site's own markup and CSS at 1920x1080 x dsf 2, scaled up with a CSS
    // transform (vector), everything else hidden. One transparent PNG; the edit animates it. (The v1 clone of the opening's
    // logo drew the tick wrongly: its clip path pointed at a hidden copy.)
    const SC = +(process.env.LOGOSCALE || 3.2);
    const p = await open(b, { url: 'index.html?christmas=off&logo=normal', view: { width: 1920, height: 1080 }, dsf: 2 });
    if (process.env.DARK) await p.emulateMedia({ colorScheme: 'dark' });
    await p.waitForFunction(() => window.__introDone || !document.querySelector('#intro'), null, { timeout: 120000 }).catch(() => {});
    await p.evaluate(() => { window.scrollTo(0, 0); for (let i = 0; i < 400; i++) window.__vtStep(50); });
    await p.addStyleTag({ content: 'html, body { background: transparent !important; } body * { visibility: hidden !important; animation: none !important; transition: none !important; } h1.sl-title, h1.sl-title *, symbol, symbol *, defs, defs *, .mark-defs, .mark-defs * { visibility: visible !important; } html::before, html::after, body::before, body::after, .sl-root::before, .sl-root::after { display: none !important; }' });
    const bb = await p.evaluate((sc) => {
      const h = document.querySelector('h1.sl-title');
      h.style.cssText += ';position:fixed !important;left:0 !important;top:0 !important;margin:0 !important;transform-origin:0 0 !important;z-index:2147483000 !important;white-space:nowrap !important;';
      h.style.setProperty('transform', 'scale(' + sc + ')', 'important');
      const r = h.getBoundingClientRect(); return [r.left, r.top, r.width, r.height];
    }, SC);
    await p.waitForTimeout(500);
    const dir = path.join(OUT, 'hlogo' + (process.env.DARK ? '-dark' : '')); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const clip = { x: 0, y: 0, width: Math.ceil(bb[2] + 40), height: Math.ceil(bb[3] + 40) };
    fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify({ clip, box: bb, scale: SC }));
    await p.screenshot({ path: path.join(dir, 'logo.png'), omitBackground: true, clip });
    await p.ctx.close();
  },
  async old(b) {
    // the first version of the app in Git, rendered honestly from its own file (served from the worktree so its relative
    // assets resolve); the temp file is deleted afterwards and never committed
    const first = cp.execSync('git log --reverse --format=%h -- snakelist-synced.html', { cwd: ROOT }).toString().split('\n')[0].trim();
    const date = cp.execSync('git log -1 --format=%ad --date=short ' + first, { cwd: ROOT }).toString().trim();
    const html = cp.execSync('git show ' + first + ':snakelist-synced.html', { cwd: ROOT, maxBuffer: 1 << 30 });
    const tmp = path.join(ROOT, '_cv_old_tmp.html'); fs.writeFileSync(tmp, html);
    const ver = (html.toString().match(/class="sl-ver">([^<]+)</) || [])[1];
    try {
      const p = await L.openPage(b, { view: { width: 1280, height: 720 }, dsf: 1.5, clock: false, demo: true, time: Date.parse(date + 'T12:00:00Z') });
      await L.go(p, '_cv_old_tmp.html', 'load');
      await p.waitForFunction(() => document.querySelectorAll('#grid .card').length > 8, null, { timeout: 120000 }).catch(() => console.log('  old: grid wait timed out'));
      await p.addStyleTag({ content: HIDE });
      await p.waitForTimeout(4000);
      const dir = path.join(OUT, 'old'); fs.mkdirSync(dir, { recursive: true });
      await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800);
      await p.screenshot({ path: path.join(dir, 'top.png') });
      log(dir, { commit: first, date, ver });
      await p.ctx.close();
    } finally { fs.rmSync(tmp, { force: true }); }
  },
  async now(b) {
    const p = await open(b, { view: { width: 1280, height: 720 }, dsf: 1.5, freeze: false });
    const y = (await vtop(p, '.sl-header, header')) || 0;
    await p.evaluate(() => { const h = document.querySelector('.sl-hero'); window.scrollTo(0, h ? h.getBoundingClientRect().bottom + scrollY : 700); });
    await p.waitForTimeout(1500);
    const dir = path.join(OUT, 'now'); fs.mkdirSync(dir, { recursive: true });
    await p.screenshot({ path: path.join(dir, 'top.png') });
    log(dir, { y });
    await p.ctx.close();
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES);
  const b = await L.launch();
  try { for (const n of names) { console.log('scene', n); const t = Date.now(); try { await SCENES[n](b); } catch (e) { console.log('  FAILED', n, e.message.slice(0, 300)); } console.log('  done in', Math.round((Date.now() - t) / 1000), 's'); } }
  finally { await b.close(); }
})();
