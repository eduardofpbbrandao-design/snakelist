// SnakeList video - capture helpers (copied from video/capture/lib.js for the preview film in tools/video/).
// Deterministic "virtual time" capture: the page's JS clock (timers, requestAnimationFrame, Date, performance.now) is
// Playwright's fake clock, and every Web Animation / CSS animation / CSS transition is paused and stepped by hand, so each
// frame is exactly 1/30 s after the last however slow the software-GPU browser is. Frames are written as numbered JPEGs.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');

const PORT = process.env.PORT || 8986;
const BASE = 'http://127.0.0.1:' + PORT + '/';
const FPS = 30, DT = 1000 / FPS;
const OUT = process.env.FRAMES || '/tmp/claude-0/s/567477170536/scratchpad/video/v3/frames';
// 1440 x 810 CSS pixels at 4/3 device pixels each = sharp 1920 x 1080 frames with SnakeList's layout filling the screen.
const VIEW = { width: 1440, height: 810 }, DSF = +(process.env.DSF || 4 / 3);  // DSF=2 -> 2880x1620 frames, for scenes the edit pushes in on (sharp up to 1.5x)
// never in the footage: ads, analytics, and the IP-based "See snakes from: <your country>" guess
const BLOCK = /googlesyndication|doubleclick|google-analytics|googletagmanager|adtrafficquality|adservice|api\.country\.is|ipapi|www\.google\.com/;
const SKIP_ONBOARDING = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027'];

// Demo profile - clearly local, made up for the video (no real account): a few snakes "seen" with notes.
const DEMO_STATE = {
  done: ['natrix-natrix', 'vipera-berus', 'zamenis-longissimus', 'coronella-austriaca', 'malpolon-monspessulanus', 'hierophis-viridiflavus',
    'vipera-latastei', 'natrix-maura', 'zamenis-scalaris', 'rhinechis-scalaris', 'python-regius', 'boa-constrictor', 'thamnophis-sirtalis'],
  wish: ['dendroaspis-angusticeps', 'morelia-viridis', 'corallus-caninus', 'ahaetulla-prasina'],
  follow: [],
  notes: {
    'natrix-natrix': { iso: '2026-06-14', when: '14 Jun 2026', where: 'Demo place', cond: 'alive' },
    'vipera-latastei': { iso: '2026-05-02', when: '2 May 2026', where: 'Demo place', cond: 'alive' },
  },
};

async function launch() {
  const exe = process.env.SHELL_BROWSER ? '/opt/pw-browsers/chromium_headless_shell' : '/opt/pw-browsers/chromium';
  const gl = process.env.GL === 'none' ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  return chromium.launch({ executablePath: exe, args: gl.concat(['--hide-scrollbars', '--font-render-hinting=none']) });
}

// opts: { fresh (true = first visit with the real opening), seed {key: value}, query, view, dsf, demo (seed the demo profile) }
async function openPage(b, opts = {}) {
  const ctx = await b.newContext(Object.assign({ viewport: opts.view || VIEW, deviceScaleFactor: opts.dsf || DSF, locale: 'en-GB', timezoneId: opts.tz || 'Europe/Lisbon' }, opts.geo ? { permissions: ['geolocation'], geolocation: opts.geo } : {}));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 160)));
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  await ctx.route('**/*', (r) => (BLOCK.test(r.request().url()) ? r.abort() : r.continue()));
  const seed = Object.assign({}, opts.seed || {});
  if (opts.demo) seed['sl-web-state'] = JSON.stringify(DEMO_STATE);
  await p.addInitScript(([fresh, seed, keys]) => {
    if (sessionStorage.getItem('vid-seeded')) return; sessionStorage.setItem('vid-seeded', '1');
    localStorage.clear();
    localStorage.setItem('sl-consent', 'essential');
    keys.forEach((k) => { if (!fresh || k !== 'sl-intro-seen') localStorage.setItem(k, '1'); });
    Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k]));
  }, [!!opts.fresh, seed, SKIP_ONBOARDING]);
  await p.addInitScript(() => {
    // no nudges / onboarding pop-ups in the footage (the "See snakes from <country>" corner box, install / keep-your-list
    // nudges, cookie bar, welcome, what's new)
    const css = '.sl-nudge, .keep-nudge, #sl-welcome, .sl-welcome, .ck-bar, #wn-sheet { display: none !important; }';
    const add = () => { const st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
  });
  await p.addInitScript(() => {
    // the hand-stepped animation clock (see the top of this file)
    window.__vtStep = (dt) => {
      let n = 0;
      for (const a of document.getAnimations()) {
        try {
          if (!a.__vt) { if (a.playState !== 'running') continue; a.__vt = true; a.pause(); }
          if (a.playState === 'finished' || a.playState === 'idle') continue;
          const t = (a.currentTime || 0) + dt * (a.playbackRate || 1);
          const end = a.effect ? a.effect.getComputedTiming().endTime : Infinity;
          if (t >= end && isFinite(end)) a.finish(); else a.currentTime = t;
          n++;
        } catch (e) {}
      }
      return n;
    };
  });
  if (opts.clock !== false) { await p.clock.install({ time: opts.time || Date.now() }); if (opts.paused) await p.clock.pauseAt((opts.time || Date.now()) + 1000); }
  p.ctx = ctx; p.dsf = opts.dsf || DSF;
  return p;
}

async function go(p, url, wait = 'load') { await p.goto(BASE + url, { waitUntil: wait, timeout: 180000 }); }

class Recorder {
  constructor(name) {
    this.dir = path.join(OUT + (process.env.PREVIEW ? '-preview' : ''), name); fs.rmSync(this.dir, { recursive: true, force: true }); fs.mkdirSync(this.dir, { recursive: true });
    this.n = 0; this.name = name;
  }
  async shot(p) {
    const f = path.join(this.dir, String(this.n++).padStart(5, '0') + '.jpg');
    const pv = +(process.env.PREVIEW || 0); if (pv && (this.n - 1) % pv) return; // preview: every Nth frame only
    if (!p.cdp) p.cdp = await p.ctx.newCDPSession(p);
    const vp = p.viewportSize(), sc = p.dsf || 1, so = await p.evaluate(() => [scrollX, scrollY]);
    const r = await p.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, optimizeForSpeed: true, clip: { x: so[0], y: so[1], width: vp.width, height: vp.height, scale: sc } });
    fs.writeFileSync(f, Buffer.from(r.data, 'base64'));
  }
  // advance virtual time by one frame (JS clock + all animations) and grab it; fn(i) runs before each step (camera moves etc.)
  async frames(p, count, fn) {
    for (let i = 0; i < count; i++) {
      if (fn) await fn(i, count);
      await step(p);
      await this.shot(p);
    }
  }
  async hold(p, seconds) { return this.frames(p, Math.round(seconds * FPS)); }
}
async function step(p, ms = DT) {
  await p.clock.runFor(ms);
  await p.evaluate((dt) => window.__vtStep(dt), ms);
}
// let time run (no capture) - e.g. while something loads
async function idle(p, ms) { const n = Math.ceil(ms / DT); for (let i = 0; i < n; i++) await step(p); }
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// smooth scroll of the window to y over `sec` seconds, captured
async function scrollTo(p, rec, y, sec) {
  const y0 = await p.evaluate(() => scrollY), n = Math.round(sec * FPS);
  await rec.frames(p, n, async (i) => { await p.evaluate((y) => window.scrollTo(0, y), y0 + (y - y0) * ease((i + 1) / n)); });
}
// a visible mouse pointer (headless shows none) that glides to an element and clicks it
async function cursorInit(p) {
  await p.evaluate(() => {
    if (document.getElementById('vid-cursor')) return;
    const c = document.createElement('div'); c.id = 'vid-cursor';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.4L16.5 21l-3 1.3-4-8.1L4 18.6z" fill="#fff" stroke="#123" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 2147483647, pointerEvents: 'none', transform: 'translate(-100px,-100px)', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))', transition: 'none' });
    const r = document.createElement('div'); r.id = 'vid-ripple';
    Object.assign(r.style, { position: 'fixed', left: '0', top: '0', width: '44px', height: '44px', margin: '-22px 0 0 -22px', borderRadius: '50%', border: '3px solid rgba(255,255,255,.95)', boxShadow: '0 0 0 2px rgba(20,60,30,.35)', zIndex: 2147483646, pointerEvents: 'none', opacity: '0' });
    document.documentElement.append(c, r);
    window.__cur = { x: -100, y: -100 };
  });
}
async function cursorAt(p, x, y) { await p.evaluate(([x, y]) => { window.__cur = { x, y }; document.getElementById('vid-cursor').style.transform = `translate(${x - 4}px,${y - 2}px)`; }, [x, y]); }
async function center(p, sel) {
  const bb = await p.locator(sel).first().boundingBox().catch(() => null);
  return bb ? { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 } : null;
}
async function moveTo(p, rec, sel, sec = 0.8) {
  const to = typeof sel === 'string' ? await center(p, sel) : sel; if (!to) throw new Error('not found ' + sel);
  const from = await p.evaluate(() => window.__cur), n = Math.round(sec * FPS);
  if (from.x < 0) { from.x = to.x + 260; from.y = to.y + 180; }
  await rec.frames(p, n, async (i) => { const t = ease((i + 1) / n); await cursorAt(p, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * 30); });
  return to;
}
async function ripple(p) {
  await p.evaluate(() => { const r = document.getElementById('vid-ripple'), c = window.__cur; r.style.left = c.x + 'px'; r.style.top = c.y + 'px'; r.animate([{ opacity: 1, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 450, easing: 'ease-out' }); });
}
// glide there, click (a real mouse click at that point, or a JS click when js=true), and keep filming `after` seconds
async function clickOn(p, rec, sel, opts = {}) {
  const to = await moveTo(p, rec, sel, opts.move || 0.8);
  await ripple(p);
  if (opts.js) await p.locator(sel).first().evaluate((e) => e.click());
  else await p.mouse.click(to.x, to.y);
  if (opts.hide) { await rec.hold(p, 0.15); await hideCursor(p); }   // v2: the pointer leaves after a click that reveals something
  await rec.hold(p, opts.after == null ? 1 : opts.after);
}
async function hideCursor(p) { await cursorAt(p, -100, -100); }

module.exports = { launch, openPage, go, Recorder, step, idle, ease, sleep, scrollTo, cursorInit, cursorAt, moveTo, clickOn, ripple, center, hideCursor, FPS, DT, BASE, OUT, VIEW, DEMO_STATE };

// SnakeList opened past the opening (onboarding skipped, demo profile), the clock then frozen for capture.
async function home(b, opts = {}) {
  const p = await openPage(b, Object.assign({ demo: true }, opts));
  await go(p, opts.url || 'index.html', 'load');
  if (opts.waitFor !== false) await p.waitForFunction(opts.waitFor || (() => window.__introDone && document.getElementById('grid') && document.querySelectorAll('#grid .card').length > 8), null, { timeout: 120000 });
  if (opts.prep) await opts.prep(p);
  await p.waitForTimeout(opts.settle || 2500);
  await freeze(p);
  await cursorInit(p);
  return p;
}
// scroll so the element's top sits `off` px below the top of the window (instantly)
async function jumpTo(p, sel, off = 20) { await p.evaluate(([s, o]) => { const e = document.querySelector(s); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - o); }, [sel, off]); }
async function topOf(p, sel, off = 20) { return p.evaluate(([s, o]) => { const e = document.querySelector(s); return e.getBoundingClientRect().top + scrollY - o; }, [sel, off]); }
// type text into an input one character per few frames
async function typeIn(p, rec, sel, text, perChar = 3) {
  for (const ch of text) { await p.evaluate(([s, c]) => { const e = document.querySelector(s); e.value += c; e.dispatchEvent(new Event('input', { bubbles: true })); }, [sel, ch]); await rec.frames(p, perChar); }
}
module.exports.home = home; module.exports.jumpTo = jumpTo; module.exports.topOf = topOf; module.exports.typeIn = typeIn;
// stop the (running) virtual clock a moment from now; retried with a wider margin when the page is slow to answer
async function freeze(p) {
  for (const m of [2000, 6000, 15000]) {
    try { await p.clock.pauseAt(await p.evaluate((m) => Date.now() + m, m)); return; } catch (e) { if (!/past/.test(e.message)) throw e; }
  }
  throw new Error('could not pause the clock');
}
module.exports.freeze = freeze;
