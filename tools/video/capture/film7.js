// SnakeList combined preview v7 - captures of the real, BUILT site (index.html + species pages), on the virtual clock of lib.js.
//   PORT=9233 FRAMES=<scratch>/video/v7/w/frames node tools/video/capture/film7.js [scene ...]
// Year-round look (?christmas=off&logo=normal), light theme (the default), the demo profile from lib.js (made-up, local only;
// no account, no real person's sightings). Every overlay that covers content is hidden: cookie bar / nudges (lib.js), the
// back-to-top button, the Bookmarks corner button, toasts, "slow connection" notice, scrollbar gutter.
//   page   the Eyelash Viper species page head (photo, name, facts, buttons) - a still at 3x (the page does not move) + geometry
//   map    the same page's range map: the pointer clicks "Show states & provinces" and the map changes (3x frames)
//   seen   the checklist filtered to "eyelash viper": the pointer clicks Mark Seen, the button and the "Snakes seen" count change (3x)
//   logo   the opening's own logo animation (site markup + CSS keyframes), made LARGE with CSS zoom, transparent PNG frames at 2x
// Species pages: their CSS asks for Fraunces (headings) but the public page only loads it in the design preview, so a visitor
// sees Georgia/system serif. FRAUNCES=1 (default) loads the same Google Fonts request the page itself uses in that preview;
// FRAUNCES=0 films the page exactly as served. (Documented in docs/quality/video-v7.md.)
const L = require('./lib');
const fs = require('fs'), path = require('path');

const Q = '?christmas=off&logo=normal';
const OUT = process.env.FRAMES || '/tmp/claude-0/s/567477170536/scratchpad/video/v7/w/frames';
const HIDE = 'html { scrollbar-gutter: auto !important; } #sl-slowconn, #bm-corner { display: none !important; }'
  + ' #sl-top, .sl-top, #sl-foot, .sl-foot, #slp-card, .sl-ev-xn.is-hot, .xa-toast-wrap, .xa-toast, .sl-mtoast, .sla-toast, .sla-celeb, .ac-toast, .sl-toast, .toast, #toast { visibility: hidden !important; }'
  + ' .sl-mtoast, .sla-toast, .xa-toast-wrap, .ac-toast { display: none !important; }';
const SPFONT = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&display=swap";
const T0 = Date.parse('2026-11-20T16:30:00Z');
const DEMO = JSON.parse(JSON.stringify(L.DEMO_STATE));
DEMO.done = DEMO.done.filter((x) => x !== 'bothriechis-schlegelii');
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
  const p = await L.home(b, o);
  await p.addStyleTag({ content: HIDE });
  return p;
}
const rect = (p, sels) => p.evaluate((sels) => { const o = {}; for (const s of sels) { const e = document.querySelector(s); if (!e) { o[s] = null; continue; } const b = e.getBoundingClientRect(); o[s] = [b.left + scrollX, b.top + scrollY, b.width, b.height]; } o.scroll = [scrollX, scrollY]; return o; }, sels);

const SCENES = {
  async page(b) {
    const dir = path.join(OUT, 'page'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const p = await open(b, { url: SP, waitFor: () => document.readyState === 'complete' && document.querySelector('.sp-photo img').complete, settle: 3500 });
    await L.hideCursor(p);
    await p.evaluate(() => window.scrollTo(0, 0)); await L.idle(p, 300);
    await p.screenshot({ path: path.join(dir, 'ui.png') });
    const geo = await rect(p, ['.sp-photo img', '.sp-title', '.sp-title h1', '.sp-head', 'nav[aria-label], .crumbs, nav', '.sp-intro', '.sl-header, header']);
    geo.fonts = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight).join(', '));
    geo.h1font = await p.evaluate(() => { const e = document.querySelector('.sp-title h1') || document.querySelector('h1'); return e ? getComputedStyle(e).fontFamily + ' | ' + e.textContent.trim() : ''; });
    geo.objpos = await p.evaluate(() => getComputedStyle(document.querySelector('.sp-photo img')).objectPosition);
    geo.btns = await p.evaluate(() => [...document.querySelectorAll('.sp-head button, .sp-head a')].filter((e) => e.getBoundingClientRect().width).map((e) => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 24), Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]; }));
    fs.writeFileSync(path.join(dir, 'geo.json'), JSON.stringify(geo, null, 1));
    console.log(JSON.stringify(geo).slice(0, 900));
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
    await rec.hold(p, 2.2);
    const geo1 = await rect(p, ['.sp-map', '.sp-stbtn', '.sp-mapbar', '.sp-legend']);
    fs.writeFileSync(path.join(rec.dir, 'geo.json'), JSON.stringify({ before: geo0, after: geo1 }, null, 1));
    console.log('  frames', rec.n, JSON.stringify(geo0), JSON.stringify(geo1));
    await p.ctx.close();
  },
  async seen(b) {
    // 1280x720 at 3x, scrolled so the "Snakes seen" count is at the top edge (the tab bar just above the frame): the count, the
    // search, the filters and both cards fit one 16:9 frame with nothing cut at the edges (a narrower window makes cards taller)
    const p = await open(b, {});
    await L.jumpTo(p, '#tab-guide', 18);
    await p.evaluate(() => { const s = document.getElementById('search'); s.value = 'eyelash viper'; s.dispatchEvent(new Event('input', { bubbles: true })); s.blur(); });
    await L.idle(p, 1500);
    await p.evaluate(() => { const w = [...document.querySelectorAll('*')].find((e) => e.children.length < 4 && /^Snakes seen/.test(e.textContent.trim())); window.scrollTo(0, w.getBoundingClientRect().top + scrollY - 18); });
    await L.idle(p, 300);
    const card = '#grid .card[data-id="bothriechis-schlegelii"]';
    const geo0 = await rect(p, [card, card + ' .seen-btn', '#search', '#tab-guide', '.seen-count, #seen-count, .sl-count']);
    geo0.counter = await p.evaluate(() => { const w = [...document.querySelectorAll('*')].find((e) => e.children.length < 4 && /^Snakes seen/.test(e.textContent.trim())); if (!w) return null; const r = w.getBoundingClientRect(); return [r.left + scrollX, r.top + scrollY, r.width, r.height, w.textContent.trim()]; });
    const rec = new L.Recorder('seen');
    await L.cursorAt(p, 900, 600);
    await rec.hold(p, 0.4);
    await L.clickOn(p, rec, card + ' .seen-btn', { move: 0.7, after: 0.15, hide: true });
    await rec.hold(p, 2.4);
    geo0.after = await p.evaluate(() => { const w = [...document.querySelectorAll('*')].find((e) => e.children.length < 4 && /^Snakes seen/.test(e.textContent.trim())); return w ? w.textContent.trim() : null; });
    fs.writeFileSync(path.join(rec.dir, 'geo.json'), JSON.stringify(geo0, null, 1));
    console.log('  frames', rec.n, JSON.stringify(geo0));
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
    const dir = path.join(OUT, 'logo'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const clip = { x: Math.max(0, Math.floor(bb[0] - 60)), y: Math.max(0, Math.floor(bb[1] - 60)), width: Math.ceil(bb[2] + 120), height: Math.ceil(bb[3] + 120) };
    fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify({ clip, line: bb, zoom: ZOOM }));
    console.log('  line', JSON.stringify(bb), 'animations', await p.evaluate(() => document.querySelector('.vid-intro').getAnimations({ subtree: true }).length));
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
