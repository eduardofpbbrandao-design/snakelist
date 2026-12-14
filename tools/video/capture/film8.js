// SnakeList full film draft v8 - captures of the real, BUILT site (index.html, species pages, install.html) on the virtual clock
// of lib.js (every frame exactly 1/30 s apart, however slow the software-GPU browser is).
//   PORT=9260 FRAMES=<scratch>/video/v8/w/frames node tools/video/capture/film8.js [scene ...]
// Year-round look (?christmas=off&logo=normal), light theme, the demo profile (made-up, local only: no account, no real person's
// sightings or places). Hidden in every shot: cookie bar / nudges (lib.js), back-to-top, Bookmarks corner button, toasts,
// slow-connection notice, scrollbar gutter. Species pages load Fraunces (their CSS asks for it; the live fix is in progress).
//   page    Eyelash Viper species page head (photo, name, facts, buttons): still at 3x + geometry  (as film7)
//   danger  the same page's "Danger to humans" section: still at 3x (tall window, the camera drifts over it)
//   map     the same page's range map: "Show states & provinces" is clicked (as film7)
//   filter  checklist, 1024 px window: "Venom & poison" opened, "Venomous" clicked (the species count changes)
//   seen    checklist "eyelash viper" searched, Mark Seen clicked (1024 px window, framed tight in the edit)
//   quiz    Snake ID Challenge (Beginner): the right name is clicked, the answer + "how to tell" appear
//   sight   Sightings > My field journal with made-up demo entries (1024 px window, still at 3x, tall)
//   install install.html hero at 1024 px (its hero is then ~16:9), as Chrome shows it when it offers the install window (still, 3x)
//   logo    the opening's own logo animation (site markup + CSS keyframes), made large with CSS zoom, transparent PNGs at 2x
const L = require('./lib');
const fs = require('fs'), path = require('path');

const Q = '?christmas=off&logo=normal';
const OUT = process.env.FRAMES || '/tmp/claude-0/s/567477170536/scratchpad/video/v8/w/frames';
const HIDE = 'html { scrollbar-gutter: auto !important; } #sl-slowconn, #bm-corner { display: none !important; }'
  + ' #sl-top, .sl-top, #sl-foot, .sl-foot, #slp-card, .sl-ev-xn.is-hot, .xa-toast-wrap, .xa-toast, .sl-mtoast, .sla-toast, .sla-celeb, .ac-toast, .sl-toast, .toast, #toast { visibility: hidden !important; }'
  + ' .sl-mtoast, .sla-toast, .xa-toast-wrap, .ac-toast { display: none !important; }';
const SPFONT = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&display=swap';
const T0 = Date.parse('2026-11-20T16:30:00Z');
const DEMO = JSON.parse(JSON.stringify(L.DEMO_STATE));
DEMO.done = DEMO.done.filter((x) => x !== 'bothriechis-schlegelii');
// made-up journal entries for the Sightings shot: generic places only, never a real person's sighting or location
DEMO.notes = {
  'vipera-latastei': { iso: '2026-05-02', when: '2 May 2026', where: 'Portugal', cond: 'alive' },
  'zamenis-longissimus': { iso: '2026-07-09', when: '9 Jul 2026', where: 'France', cond: 'alive' },
  'natrix-maura': { iso: '2026-06-21', when: '21 Jun 2026', where: 'Spain', cond: 'alive', n: '2' },
  'malpolon-monspessulanus': { iso: '2026-08-15', when: '15 Aug 2026', where: 'Portugal', cond: 'alive' },
};
const SP = 'species/eyelash-viper-bothriechis-schlegelii.html';

async function open(b, o) {
  o = Object.assign({ view: { width: 1280, height: 720 }, dsf: 3, time: T0, theme: 'light' }, o);
  o.seed = Object.assign({ 'sl-web-state': JSON.stringify(DEMO), 'snakelist.theme': o.theme, 'sl-open-theme': o.theme }, o.seed || {});
  o.demo = false; o.url = (o.url || 'index.html') + Q;
  if (o.url.startsWith('species/') && process.env.FRAUNCES !== '0') {
    o.prep = async (p) => {
      await p.addStyleTag({ url: SPFONT });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForFunction(() => [...document.fonts].some((f) => f.family.includes('Fraunces') && f.status === 'loaded'), null, { timeout: 30000 }).catch(() => console.log('  (Fraunces did not load)'));
    };
  }
  const p = await L.openPage(b, o);
  if (o.random != null) {   // a seeded Math.random (the quiz picks its photos at random): the same take every run
    await p.addInitScript((s) => { let x = s >>> 0; Math.random = () => { x = (x + 0x6D2B79F5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, o.random);
  }
  if (o.init) await p.addInitScript(o.init);
  await L.go(p, o.url, 'load');
  await p.waitForFunction(o.waitFor || (() => window.__introDone && document.getElementById('grid') && document.querySelectorAll('#grid .card').length > 8), null, { timeout: 120000 });
  if (o.prep) await o.prep(p);
  await p.waitForTimeout(o.settle || 2500);
  await L.freeze(p);
  await L.cursorInit(p);
  await p.addStyleTag({ content: HIDE });
  return p;
}
const rect = (p, sels) => p.evaluate((sels) => { const o = {}; for (const s of sels) { const e = document.querySelector(s); if (!e) { o[s] = null; continue; } const b = e.getBoundingClientRect(); o[s] = [b.left + scrollX, b.top + scrollY, b.width, b.height]; } o.scroll = [scrollX, scrollY]; return o; }, sels);
const dirOf = (n) => { const d = path.join(OUT, n); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); return d; };
const save = (d, o) => { fs.writeFileSync(path.join(d, 'geo.json'), JSON.stringify(o, null, 1)); console.log('  ' + JSON.stringify(o).slice(0, 1200)); };
// geometry relative to the viewport (what the frames show)
const vrect = (p, sels) => p.evaluate((sels) => { const o = {}; for (const s of sels) { const e = document.querySelector(s); if (!e) { o[s] = null; continue; } const b = e.getBoundingClientRect(); o[s] = [b.left, b.top, b.width, b.height].map((v) => Math.round(v * 10) / 10); } return o; }, sels);

const SCENES = {
  async page(b) {
    const dir = dirOf('page');
    const p = await open(b, { url: SP, waitFor: () => document.readyState === 'complete' && document.querySelector('.sp-photo img').complete, settle: 3500 });
    await L.hideCursor(p);
    await p.evaluate(() => window.scrollTo(0, 0)); await L.idle(p, 300);
    await p.screenshot({ path: path.join(dir, 'ui.png') });
    const geo = await rect(p, ['.sp-photo img', '.sp-title', '.sp-title h1', '.sp-head', '.sp-intro']);
    geo.h1font = await p.evaluate(() => { const e = document.querySelector('.sp-title h1') || document.querySelector('h1'); return e ? getComputedStyle(e).fontFamily + ' | ' + e.textContent.trim() : ''; });
    geo.fraunces = await p.evaluate(() => document.fonts.check('600 40px Fraunces'));
    save(dir, geo);
    await p.ctx.close();
  },
  async danger(b) {
    const dir = dirOf('danger');
    const p = await open(b, { url: SP, view: { width: 1280, height: 1000 }, waitFor: () => document.readyState === 'complete', settle: 3500 });
    await L.hideCursor(p);
    await p.evaluate(() => { const e = document.querySelector('#danger'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 40); });
    await L.idle(p, 600);
    await p.screenshot({ path: path.join(dir, 'ui.png') });
    const geo = await vrect(p, ['#danger', '#danger h2', '#danger table, #danger dl', '.dg-emerg, #danger [class*=emerg]']);
    geo.blocks = await p.evaluate(() => { const d = document.querySelector('#danger'); return [...d.querySelectorAll('h2, p, tr, dt, .dg-pill, [class*=pill], blockquote, [class*=emerg]')].slice(0, 40).map((e) => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + (e.className || '').toString().slice(0, 20), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), e.textContent.trim().slice(0, 30)]; }); });
    geo.h2font = await p.evaluate(() => getComputedStyle(document.querySelector('#danger h2')).fontFamily);
    save(dir, geo);
    await p.ctx.close();
  },
  async map(b) {
    const p = await open(b, { url: SP, waitFor: () => document.readyState === 'complete', settle: 3500 });
    await L.hideCursor(p);
    await p.evaluate(() => { const e = document.querySelector('.sp-map'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); });
    await L.idle(p, 1500);
    const rec = new L.Recorder('map');
    const geo0 = await rect(p, ['.sp-map', '.sp-stbtn', '.sp-mapbar', '.sp-legend']);
    await L.cursorAt(p, 1010, 640);
    await rec.hold(p, 0.5);
    await L.clickOn(p, rec, '.sp-stbtn', { move: 0.6, after: 0.15, hide: true });
    await rec.hold(p, 3.6);
    const geo1 = await rect(p, ['.sp-map', '.sp-stbtn', '.sp-mapbar', '.sp-legend']);
    save(rec.dir, { before: geo0, after: geo1, frames: rec.n, click: 0.5 + 0.6 });
    await p.ctx.close();
  },
  async filter(b) {
    const p = await open(b, { view: { width: 1024, height: 860 } });
    await L.jumpTo(p, '#search', 16);
    await L.idle(p, 600);
    const sum = 'details[data-sec=venom] > summary';
    const geo0 = await vrect(p, ['#search', sum, 'details[data-sec=repro] > summary', '#tab-guide']);
    const rec = new L.Recorder('filter');
    await L.cursorAt(p, 760, 560);
    await rec.hold(p, 0.5);
    await L.clickOn(p, rec, sum, { move: 0.6, after: 1.1 });   // the panel opens (the site's own animation)
    const chip = await p.evaluate(() => { const c = [...document.querySelectorAll('button, label, [role=button], .chip, span')].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().top > 0).find((e) => /^Venomous\s*[\d,]+$/.test(e.textContent.trim())); if (!c) return null; c.setAttribute('data-vid', 'venomous'); return true; });
    if (!chip) throw new Error('Venomous chip not found');
    const geo1 = await vrect(p, ['details[data-sec=venom]', '[data-vid=venomous]']); geo1.chipTag = await p.evaluate(() => { const e = document.querySelector('[data-vid=venomous]'); return e.tagName + '.' + e.className; });
    await L.clickOn(p, rec, '[data-vid=venomous]', { move: 0.6, after: 0.15, hide: true });
    await rec.hold(p, 3.0);
    const count = await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find((e) => e.children.length < 3 && /species · showing|species$/.test(e.textContent.trim()) && e.getBoundingClientRect().width > 0); return e ? [e.textContent.trim(), e.getBoundingClientRect().top] : null; });
    const geo2 = await vrect(p, ['details[data-sec=venom]', '[data-vid=venomous]', '#grid']);
    save(rec.dir, { before: geo0, open: geo1, after: geo2, count, frames: rec.n, clicks: [1.1, 1.1 + 1.25 + 0.6] });
    await p.ctx.close();
  },
  async seen(b) {
    const p = await open(b, { view: { width: 1024, height: 860 } });
    await p.evaluate(() => { const s = document.getElementById('search'); s.value = 'eyelash viper'; s.dispatchEvent(new Event('input', { bubbles: true })); s.blur(); });
    await L.idle(p, 1500);
    const card = '#grid .card[data-id="bothriechis-schlegelii"]';
    await L.jumpTo(p, card, 230);
    await L.idle(p, 300);
    const geo0 = await vrect(p, [card, card + ' .seen-btn', '#search', card + ' img']);
    geo0.counter = await p.evaluate(() => { const w = [...document.querySelectorAll('*')].find((e) => e.children.length < 4 && /^Snakes seen/.test(e.textContent.trim())); if (!w) return null; const r = w.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, w.textContent.trim()]; });
    const rec = new L.Recorder('seen');
    await L.cursorAt(p, 700, 700);
    await rec.hold(p, 0.5);
    await L.clickOn(p, rec, card + ' .seen-btn', { move: 0.6, after: 0.15, hide: true });
    await rec.hold(p, 3.6);
    geo0.after = await vrect(p, [card, card + ' .seen-btn']);
    geo0.frames = rec.n; geo0.click = 1.1;
    save(rec.dir, geo0);
    await p.ctx.close();
  },
  async quiz(b) {
    // the quiz picks photos and names at random: Math.random is seeded (QSEED), so a dry run with the same seed shows the same
    // question; the dry run clicks a name to learn which one is right, the take then clicks the right one
    const seed = +(process.env.QSEED || 2);
    const setup = async (dsf) => {
      const p = await open(b, { view: { width: 1280, height: 1000 }, dsf, random: seed });
      await p.click('#tab-quiz'); await L.idle(p, 800);
      await p.locator('text=Snake ID Challenge').first().click(); await L.idle(p, 800);
      await p.locator('button:has-text("Start 10 questions")').click();
      await L.idle(p, 1500); await p.waitForTimeout(2500); await L.idle(p, 600);
      await L.jumpTo(p, '#tab-quiz', -2); await L.idle(p, 300);
      return p;
    };
    let p = await setup(1);
    await p.screenshot({ path: path.join(OUT, 'quiz-seed' + seed + '.png') });
    const q0 = await p.evaluate(() => [...document.querySelectorAll('.pq-choice')].map((c) => c.getAttribute('data-id') + '=' + c.textContent.trim()).join(' | '));
    await p.locator('.pq-choice').first().click(); await L.idle(p, 300);
    const right = await p.evaluate(() => { const r = document.querySelector('.pq-choice.right'); return r && r.getAttribute('data-id'); });
    console.log('  seed', seed, 'choices', q0, 'right', right);
    await p.ctx.close();
    if (process.env.QDRY) return;
    p = await setup(3);
    const info = await p.evaluate((id) => {
      const ch = [...document.querySelectorAll('.pq-choice')];
      const r = ch.find((c) => c.getAttribute('data-id') === id); if (r) r.setAttribute('data-vid', 'right');
      const ph = document.querySelector('.pq-photo').getBoundingClientRect();
      return { right: r ? r.textContent.trim() : null, photo: [ph.left, ph.top, ph.width, ph.height], choices: ch.map((c) => { const b = c.getBoundingClientRect(); return [c.textContent.trim(), Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }) };
    }, right);
    if (!info.right) throw new Error('the take shows a different question than the dry run');
    const rec = new L.Recorder('quiz');
    await L.cursorAt(p, 1100, 900);
    await rec.hold(p, 0.5);
    await L.clickOn(p, rec, '[data-vid=right]', { move: 0.6, after: 0.15, hide: true });
    await rec.hold(p, 3.6);
    info.after = await p.evaluate(() => [...document.querySelectorAll('[class*=pq-]')].filter((e) => e.getBoundingClientRect().height > 0).slice(0, 40).map((e) => { const r = e.getBoundingClientRect(); return [e.className.slice(0, 30), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), e.textContent.trim().slice(0, 40)]; }));
    info.frames = rec.n; info.click = 1.1; info.seed = seed;
    save(rec.dir, info);
    await p.ctx.close();
  },
  async sight(b) {
    const dir = dirOf('sight');
    const p = await open(b, { view: { width: 1024, height: 1700 } });
    await p.click('#tab-sightings'); await L.idle(p, 1500);
    await L.jumpTo(p, '#tab-sightings', -2);
    await L.idle(p, 2000);
    await p.screenshot({ path: path.join(dir, 'ui.png') });
    const geo = await p.evaluate(() => [...document.querySelectorAll('h2, h3, button, .card, article, [class*=stat]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.top < 1600; }).slice(0, 80).map((e) => { const r = e.getBoundingClientRect(); return [e.tagName + '.' + (e.className || '').toString().slice(0, 24), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), e.textContent.trim().slice(0, 24)]; }));
    save(dir, { blocks: geo });
    await p.ctx.close();
  },
  async install(b) {
    const dir = dirOf('install');
    const p = await open(b, { url: 'install.html', view: { width: 1024, height: 720 }, waitFor: () => document.readyState === 'complete', settle: 2500 });
    // Chrome / Edge fire this when they can install the site: the page then shows its "Ready to install" state (its own code)
    await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => Promise.resolve(); e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); });
    await L.hideCursor(p);
    await p.evaluate(() => window.scrollTo(0, 0)); await L.idle(p, 800);
    await p.screenshot({ path: path.join(dir, 'ui.png') });
    const geo = await vrect(p, ['h1', 'header, nav', '.ins-hero, .hero, section']);
    geo.state = await p.evaluate(() => document.body.innerText.match(/Ready to install[^\n]*/) ? 'ready' : 'other');
    geo.h1font = await p.evaluate(() => getComputedStyle(document.querySelector('h1')).fontFamily);
    save(dir, geo);
    await p.ctx.close();
  },
  async logo(b) {
    const ZOOM = +(process.env.LOGOZOOM || 1.4);
    const p = await open(b, { view: { width: 1920, height: 1080 }, dsf: 2 });
    const c = await p.ctx.newCDPSession(p); await c.send('Animation.enable'); await c.send('Animation.setPlaybackRate', { playbackRate: 0 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.addStyleTag({ content: 'html, body, .sl-root { background: transparent !important; } .sl-root::before, html::after { display: none !important; } .sl-root > :not(.mark-defs), body > :not(.sl-root):not(.vid-intro) { display: none !important; } .vid-intro::before, .vid-intro::after { display: none !important; }' });
    const bb = await p.evaluate((z) => {
      const w = document.createElement('div'); w.className = 'intro vid-intro'; w.style.zIndex = '2147483000';
      const ic = document.querySelector('#intro .intro-content').cloneNode(true); ic.style.zoom = String(z);
      w.appendChild(ic); document.body.appendChild(w);
      document.getAnimations(); const r = w.querySelector('.intro-line').getBoundingClientRect(); return [r.left, r.top, r.width, r.height];
    }, ZOOM);
    await p.evaluate(() => window.__vtStep(0));
    const dir = dirOf('logo');
    const clip = { x: Math.max(0, Math.floor(bb[0] - 60)), y: Math.max(0, Math.floor(bb[1] - 60)), width: Math.ceil(bb[2] + 120), height: Math.ceil(bb[3] + 120) };
    fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify({ clip, line: bb, zoom: ZOOM }));
    for (let i = 0; i < 72; i++) {   // 2.4 s: the letters, the box, the tick and its markings, then still
      await p.screenshot({ path: path.join(dir, String(i).padStart(5, '0') + '.png'), omitBackground: true, clip });
      await L.step(p);
    }
    await p.ctx.close();
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES);
  const b = await L.launch();
  try { for (const n of names) { console.log('scene', n); const t = Date.now(); await SCENES[n](b); console.log('  done in', Math.round((Date.now() - t) / 1000), 's'); } }
  finally { await b.close(); }
})();
