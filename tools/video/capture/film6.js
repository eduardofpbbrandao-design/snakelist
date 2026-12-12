// SnakeList style previews v6 (v7.05 round) - captures of the real, BUILT site (index.html), on the virtual clock of lib.js.
//   PORT=9225 FRAMES=<scratch>/video/v6/w/frames node tools/video/capture/film6.js [scene ...]
// Every look in the previews comes from the site itself: the opening photo screen, the opening's own logo animation (the
// .intro-line markup, played by the site's own CSS keyframes, captured on a transparent background), the wordmark element
// screenshots at 4x, and the app footage. Year-round look: ?christmas=off&logo=normal (no festival accessories).
//   stills    the opening photo screen (with and without its logo layer), wordmark renders (4x and 1x), reference screenshots
//   logoanim  the opening logo animation (fade-up + tick wipe + tick markings), transparent PNG frames
//   find      checklist, light theme: "eyelash viper" typed, Mark Seen, the card's tick
//   page      the Eyelash Viper species page, light theme (hero photo + name), slow scroll
//   griddark  the checklist cards in the dark theme, slow scroll (photos + names)
const L = require('./lib');
const fs = require('fs'), path = require('path');

const Q = '?christmas=off&logo=normal';
const OUT = process.env.FRAMES || '/tmp/claude-0/s/567477170536/scratchpad/video/v6/w/frames';
const STILLS = path.join(path.dirname(OUT), 'stills');
const GUTTER = 'html { scrollbar-gutter: auto !important; } #sl-slowconn { display: none !important; }';  // + the "Poor connection" notice (this shared machine is slow)  // (no empty scrollbar strip down the right: as on a Mac / phone)
const HIDE = GUTTER + ' #sl-top, .sl-top, #sl-foot, .sl-foot, #slp-card, .sl-ev-xn.is-hot, .xa-toast-wrap, .xa-toast, .sl-mtoast, .sla-toast, .sla-celeb, .ac-toast { visibility: hidden !important; } .sl-mtoast, .sla-toast, .xa-toast-wrap, .ac-toast { display: none !important; }';
const T0 = Date.parse('2026-11-20T16:30:00Z');  // outside the festival windows: the normal year-round look
const DEMO = JSON.parse(JSON.stringify(L.DEMO_STATE));
DEMO.done = DEMO.done.filter((x) => x !== 'bothriechis-schlegelii');

async function rate0(p) { const c = await p.ctx.newCDPSession(p); await c.send('Animation.enable'); await c.send('Animation.setPlaybackRate', { playbackRate: 0 }); p.cdp = c; }

async function open(b, o) {
  o = Object.assign({ view: { width: 1280, height: 720 }, dsf: 2, time: T0, theme: 'light' }, o);
  o.seed = Object.assign({ 'sl-web-state': JSON.stringify(DEMO), 'snakelist.theme': o.theme, 'sl-open-theme': o.theme }, o.seed || {});
  o.demo = false; o.url = (o.url || 'index.html') + Q;
  const p = await L.home(b, o);
  await p.addStyleTag({ content: HIDE });
  return p;
}
const shotEl = async (p, sel, file, opts = {}) => { const e = p.locator(sel).first(); await e.screenshot(Object.assign({ path: file, omitBackground: true, animations: 'disabled' }, opts)); };

const SCENES = {
  async stills(b) {
    fs.mkdirSync(STILLS, { recursive: true });
    for (const dsf of [2, 1]) {
      const p = await L.openPage(b, { view: { width: 1920, height: 1080 }, dsf, time: T0, seed: { 'snakelist.theme': 'light', 'sl-open-theme': 'light' } });
      await p.addInitScript((c) => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = c; document.head.appendChild(st); }); }, GUTTER);
      await L.go(p, 'index.html' + Q, 'load');
      await p.waitForFunction(() => window.__introDone && document.querySelector('#sl-hero.hero-go'), null, { timeout: 180000 });
      await p.waitForTimeout(3000); await L.freeze(p);
      await p.evaluate(() => window.scrollTo(0, 0)); await L.idle(p, 500);
      const sfx = dsf === 2 ? '' : '-1x';
      await p.screenshot({ path: path.join(STILLS, 'hero-site' + sfx + '.png') });
      const geo = await p.evaluate(() => {
        const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; };
        return { title: r('#sl-hero .hero-title'), mark: r('#sl-hero .hero-mark'), words: r('#sl-hero .hero-words'), credit: r('#hero-sp'), cue: r('#hero-cue'),
          fs: getComputedStyle(document.querySelector('#sl-hero .hero-title')).fontSize };
      });
      fs.writeFileSync(path.join(STILLS, 'hero-geo' + sfx + '.json'), JSON.stringify(geo, null, 1));
      // the wordmark itself, from the page's own markup, on a transparent background
      await p.addStyleTag({ content: '#sl-hero .hero-title { text-shadow: none; }' });
      await p.evaluate(() => { const h = document.getElementById('sl-hero'); h.querySelector('.hero-media').style.visibility = 'hidden'; h.style.background = 'transparent'; document.documentElement.style.background = 'transparent'; document.body.style.background = 'transparent'; });
      await p.addStyleTag({ content: '.sl-root::before { display: none !important; } #hero-sp, #hero-cue, .hero-below { visibility: hidden !important; }' });
      await L.idle(p, 200);
      await p.screenshot({ path: path.join(STILLS, 'hero-logo-layer' + sfx + '.png'), omitBackground: true });
      await p.addStyleTag({ content: '.hero-below { visibility: visible !important; }' }); await L.idle(p, 100);
      await p.screenshot({ path: path.join(STILLS, 'hero-copy-layer' + sfx + '.png'), omitBackground: true });
      await p.ctx.close();
      // the opening photo screen with its words hidden (the photo, its credit): the first frame of every preview
      const q = await L.openPage(b, { view: { width: 1920, height: 1080 }, dsf, time: T0, seed: { 'snakelist.theme': 'light' } });
      await q.addInitScript((c) => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = c; document.head.appendChild(st); }); }, GUTTER);
      await L.go(q, 'index.html' + Q, 'load');
      await q.waitForFunction(() => window.__introDone && document.querySelector('#sl-hero.hero-go'), null, { timeout: 180000 });
      await q.waitForTimeout(3000); await L.freeze(q);
      await q.addStyleTag({ content: '#sl-hero .hero-copy, #sl-hero .hero-below, #hero-cue { visibility: hidden !important; }' });
      await L.idle(q, 300);
      await q.screenshot({ path: path.join(STILLS, 'hero-photo' + sfx + '.png') });
      await q.addStyleTag({ content: '#hero-sp { visibility: hidden !important; }' }); await L.idle(q, 100);
      await q.screenshot({ path: path.join(STILLS, 'hero-photo-nocredit' + sfx + '.png') });
      await q.ctx.close();
    }
    // header wordmarks (light + dark) at 4x and 1x, and reference screenshots of the app in both themes
    for (const theme of ['light', 'dark']) {
      for (const dsf of [4, 1]) {
        const p = await open(b, { theme, dsf, view: { width: 1366, height: 900 } });
        await L.jumpTo(p, '.sl-header', 10); await L.idle(p, 300);
        await shotEl(p, '.sl-header .sl-title', path.join(STILLS, 'header-mark-' + theme + (dsf === 4 ? '-4x' : '-1x') + '.png'));
        if (dsf === 1) {
          await p.screenshot({ path: path.join(STILLS, 'app-' + theme + '-header.png') });
          await L.jumpTo(p, '#tab-guide', 18); await L.idle(p, 300);
          await p.screenshot({ path: path.join(STILLS, 'app-' + theme + '-list.png') });
        }
        await p.ctx.close();
      }
    }
  },
  // the opening photo's credit (#hero-sp) alone, on a transparent background (it stays still while the photo settles)
  async credit(b) {
    const p = await L.openPage(b, { view: { width: 1920, height: 1080 }, dsf: 2, time: T0, seed: { 'snakelist.theme': 'light' } });
    await p.addInitScript((c) => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = c; document.head.appendChild(st); }); }, GUTTER);
    await L.go(p, 'index.html' + Q, 'load');
    await p.waitForFunction(() => window.__introDone && document.querySelector('#sl-hero.hero-go'), null, { timeout: 180000 });
    await p.waitForTimeout(3000); await L.freeze(p);
    await p.evaluate(() => { const h = document.getElementById('sl-hero'); h.querySelector('.hero-media').style.visibility = 'hidden'; h.style.background = 'transparent'; document.documentElement.style.background = 'transparent'; document.body.style.background = 'transparent'; });
    await p.addStyleTag({ content: '.sl-root::before, html::after { display: none !important; } #sl-hero .hero-copy, #sl-hero .hero-below, #hero-cue { visibility: hidden !important; }' });
    await L.idle(p, 200);
    await p.screenshot({ path: path.join(STILLS, 'hero-credit-layer.png'), omitBackground: true });
    await p.ctx.close();
  },
  // the header wordmark (the page's own markup: snake S symbol + "nake" + "List" in SL Mark + the tick SVG) on a transparent
  // background, 4x and 1x, light and dark theme - plus the same element on its real page background at 1x (for the pixel diff)
  async marks(b) {
    fs.mkdirSync(STILLS, { recursive: true });
    for (const theme of ['light', 'dark']) for (const dsf of [4, 1]) {
      const p = await open(b, { theme, dsf, view: { width: 1366, height: 900 } });
      await L.jumpTo(p, '.sl-header', 10); await L.idle(p, 300);
      const box = await p.evaluate(() => { const t = document.querySelector('.sl-header .sl-title'); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const c of t.children) { const r = c.getBoundingClientRect(); if (!r.width) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); }
        const pad = 14; return { x: Math.floor(x0 - pad), y: Math.floor(y0 - pad), width: Math.ceil(x1 - x0 + 2 * pad), height: Math.ceil(y1 - y0 + 2 * pad), fs: getComputedStyle(t).fontSize }; });
      const tag = theme + '-' + dsf + 'x';
      const clip = { x: box.x, y: box.y, width: box.width, height: box.height };
      await p.screenshot({ path: path.join(STILLS, 'mark-onsite-' + tag + '.png'), clip });
      // (.mark-defs stays visible: the snake S is a <use> of #mark-snake there, and its clone takes that element's styles -
      // hiding the defs took the S's markings off)
      await p.addStyleTag({ content: 'html, body, .sl-root { background: transparent !important; } .sl-root::before, html::after { display: none !important; } body * { visibility: hidden !important; } .sl-header .sl-title, .sl-header .sl-title *, .mark-defs, .mark-defs * { visibility: visible !important; }' });
      await L.idle(p, 200);
      await p.screenshot({ path: path.join(STILLS, 'mark-transparent-' + tag + '.png'), clip, omitBackground: true });
      fs.writeFileSync(path.join(STILLS, 'mark-' + tag + '.json'), JSON.stringify(box));
      await p.ctx.close();
    }
  },
  async logoanim(b) {
    // The opening's logo animation, played by the site's OWN CSS (.intro-title fade-up, .intro-box box-in, .tick-wipe/.tick-unwipe,
    // .tick-detail) on the site's own markup: a fresh copy of the opening's .intro-content is put into a new .intro layer on the
    // loaded page, so the animations start at 0 on our clock (the opening's JS timeline - photo wall, hand-over - is not involved).
    // Two takes: transparent (to lay on the photo) and on the opening's own ground (.intro::after + its green light ::before).
    for (const ground of (process.env.TAKES || 'clear,ground').split(',').map((t) => t === 'ground')) {
      const p = await open(b, { view: { width: 1920, height: 1080 }, dsf: 2 });
      await rate0(p);
      await p.evaluate(() => window.scrollTo(0, 0));
      if (!ground) await p.addStyleTag({ content: 'html, body, .sl-root { background: transparent !important; } .sl-root::before, html::after { display: none !important; } .sl-root > :not(.mark-defs), body > :not(.sl-root):not(.vid-intro) { display: none !important; } .vid-intro::before, .vid-intro::after { display: none !important; }' });
      else await p.addStyleTag({ content: '.sl-root > :not(.mark-defs), body > :not(.sl-root):not(.vid-intro) { visibility: hidden !important; }' });
      const bb = await p.evaluate(() => {
        const w = document.createElement('div'); w.className = 'intro vid-intro'; w.style.zIndex = '2147483000';
        w.appendChild(document.querySelector('#intro .intro-content').cloneNode(true)); document.body.appendChild(w);
        document.getAnimations(); const r = w.querySelector('.intro-line').getBoundingClientRect(); return [r.left, r.top, r.width, r.height];
      });
      await p.evaluate(() => window.__vtStep(0));
      const dir = path.join(OUT, ground ? 'logoground' : 'logoanim'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      const clip = ground ? { x: 0, y: 0, width: 1920, height: 1080 } : { x: Math.floor(bb[0] - 40), y: Math.floor(bb[1] - 40), width: Math.ceil(bb[2] + 80), height: Math.ceil(bb[3] + 80) };
      fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify({ clip, line: bb }));
      console.log('  line', JSON.stringify(bb), 'animations', await p.evaluate(() => document.querySelector('.vid-intro').getAnimations({ subtree: true }).length));
      for (let i = 0; i < 54; i++) {   // 1.8 s: the letters, the box, the tick and its markings
        await p.screenshot({ path: path.join(dir, String(i).padStart(5, '0') + '.png'), omitBackground: !ground, clip });
        await L.step(p);
      }
      await p.ctx.close();
    }
  },
  // reference for the comparisons: the first-visit opening at 1920x1080 at the moment its logo stands on the opening's own dark
  // green ground (after the opening clip, before the glide onto the photo) - a plain browser screenshot of the site
  async ref(b) {
    fs.mkdirSync(STILLS, { recursive: true });
    const p = await L.openPage(b, { fresh: true, view: { width: 1920, height: 1080 }, dsf: 1, time: T0, paused: true, seed: { 'snakelist.theme': 'light' } });
    await p.addInitScript((c) => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = c; document.head.appendChild(st); }); }, GUTTER);
    await L.go(p, 'index.html' + Q, 'domcontentloaded');
    let k = 0;
    for (let i = 0; i < 900; i++) { await L.step(p, 33); await L.sleep(30);
      const c = await p.evaluate(() => document.getElementById('intro').className);
      if (/intro-afterclip/.test(c) && !/intro-glide/.test(c)) { if (k === 0) console.log('  after the clip at step', i); k++;
        if (k === 1 || k === 12 || k === 24) await p.screenshot({ path: path.join(STILLS, 'site-opening-logo-' + k + '.png') }); if (k >= 24) break; }
      if (/intro-glide/.test(c)) { console.log('  glide at step', i, 'k', k); break; }
    }
    await p.ctx.close();
  },
  async find(b) {
    const p = await open(b, { view: { width: 1280, height: 860 } });   // tall enough for the search box and the whole card in one 16:9 frame
    await L.jumpTo(p, '#tab-guide', 18);
    const rec = new L.Recorder('find');
    await L.cursorAt(p, 760, 420);
    await rec.hold(p, 0.2);
    await L.clickOn(p, rec, '#search', { move: 0.4, after: 0.1 });
    await L.typeIn(p, rec, '#search', 'eyelash viper', 2);
    await rec.hold(p, 0.3);
    await p.evaluate(() => { document.getElementById('search').blur(); });
    await rec.hold(p, 0.4);
    const card = '#grid .card[data-id="bothriechis-schlegelii"]';
    await L.clickOn(p, rec, card + ' .seen-btn', { move: 0.6, after: 1.6, hide: true });
    const geo = await p.evaluate((c) => { const r = (s) => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }; return { card: r(c), search: r('#search'), seen: r(c + ' .seen-btn') }; }, card);
    fs.writeFileSync(path.join(rec.dir, 'geo.json'), JSON.stringify(geo));
    console.log('  frames', rec.n, JSON.stringify(geo));
    return rec.n;
  },
  async page(b) {
    const p = await open(b, { url: 'species/eyelash-viper-bothriechis-schlegelii.html', waitFor: () => document.readyState === 'complete', settle: 3500 });
    await L.hideCursor(p);
    const rec = new L.Recorder('page');
    await rec.hold(p, 0.8);
    await L.scrollTo(p, rec, 200, 2.6);
    await rec.hold(p, 0.6);
    return rec.n;
  },
  async griddark(b) {
    const p = await open(b, { theme: 'dark' });
    await L.hideCursor(p);
    await L.jumpTo(p, '#grid', 150);
    const y0 = await p.evaluate(() => scrollY);
    const rec = new L.Recorder('griddark');
    await rec.hold(p, 0.3);
    await L.scrollTo(p, rec, y0 + 260, 3.4);
    await rec.hold(p, 0.3);
    return rec.n;
  },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES);
  const b = await L.launch();
  try { for (const n of names) { console.log('scene', n); const t = Date.now(); await SCENES[n](b); console.log('  done in', Math.round((Date.now() - t) / 1000), 's'); } }
  finally { await b.close(); }
})();
