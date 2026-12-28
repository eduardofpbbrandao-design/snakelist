// Click effect (Settings > Display > "Click effect", snakelist-synced.html #sl-cfx-js; Eduardo, 7 Dec 2026: "Make in settings
// you be able to change your click effect when you click something with the subscription having more stuff to use").
// Against the real built page (index.html) over a local web server:
//   - the section sits right after the Cursor section, in the same chip style; 9 choices: None/Ripple/Sparkle burst free,
//     Snowflake burst free at Christmas, Hearts/Confetti/Snake scales/Stars/Leaf swirl locked "SnakeList Plus · Coming soon"
//   - default None: a click makes nothing; picking one remembers it (sl-click-effect) across a reload, and plays a preview
//   - a locked Plus effect only previews - never chosen, set() refuses it; the events preview's labelled TEST switch
//     (the same Plus check the cursor uses) unlocks them
//   - Snowflake burst outside Christmas (a February clock) is locked
//   - the effect: a few nodes, pointer-events none, gone by ~650 ms, at most 6 at once, nothing left when idle, the click
//     itself still works (the button under it gets it), works with touch (tap)
//   - prefers-reduced-motion and Calm mode: no effect
//   - account sync: rides in the cursor settings' p as "tap" (no new keys)
// Run: python3 build-site.py, then  node tests/click-effects.js [screenshot-dir]   (uses/starts http://127.0.0.1:8998/)
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.join(__dirname, '..'), PORT = 8998, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const up = () => new Promise((res) => { const r = http.get(BASE + 'version.json', (x) => { x.resume(); res(true); }); r.on('error', () => res(false)); r.setTimeout(2000, () => { r.destroy(); res(false); }); });
const SEED = { 'sl-consent': 'essential', 'sl-intro-done': '1', 'sl-tour-done': '1', 'sl-xmas-welcome-seen:xmas2026': '1', 'sl-ann:xmas-extended-2027': '1', 'sl-season:seen:xmas2027': '1', 'sl-season:seen:newyear2027': '1' };
const PLUS = ['hearts', 'confetti', 'scales', 'stars', 'leaves'];

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 900 } }, o.ctx || {}));
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.addInitScript(([seed, extra]) => {
    if (sessionStorage.getItem('cfx-seeded')) return; sessionStorage.setItem('cfx-seeded', '1');
    Object.assign(seed, extra || {}); Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); localStorage.setItem('sl-clip-at', String(Date.now()));
  }, [SEED, o.seed || null]);
  if (o.time) await p.clock.install({ time: o.time });
  await p.goto(BASE + 'index.html' + (o.query || ''), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_CLICKFX && window.__introDone, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(o.settle || 1500);
  return { ctx, p };
}
const openSettings = async (p) => {
  await p.evaluate(() => window.SL_OPEN_SETTINGS('display'));
  await p.waitForSelector('#sl-settings .sl-cfx-sec', { timeout: 10000 });
  await p.waitForTimeout(400);
};
const closeSettings = (p) => p.evaluate(() => { const x = document.querySelector('#sl-settings .sl-aclose'); if (x) x.click(); });
const fxCount = (p) => p.evaluate(() => document.querySelectorAll('.sl-cfx').length);
// freeze every running effect at `t` ms (for a screenshot that shows it)
const freeze = (p, t) => p.evaluate((t) => document.querySelectorAll('.sl-cfx').forEach((b) => b.getAnimations({ subtree: true }).forEach((a) => { a.pause(); a.currentTime = t; })), t);
const shot = async (p, name, o) => { if (SHOTS) await p.screenshot(Object.assign({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 }, o || {})); };
// a free spot on the page (no control there) to click on
const spot = (p) => p.evaluate(() => { for (let y = 200; y < innerHeight - 50; y += 40) for (let x = 60; x < innerWidth - 60; x += 60) { const e = document.elementFromPoint(x, y); if (e && !e.closest('button,a,input,select,textarea,label,[role=button],[onclick]')) return { x, y }; } return { x: innerWidth / 2, y: innerHeight / 2 }; });

(async () => {
  let server = null;
  if (!(await up())) {
    server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 40 && !(await up()); i++) await new Promise((r) => setTimeout(r, 250));
  }
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const b = await chromium.launch();
  try {
    // ------------------------------------------------ 1. desktop: the Settings section, choosing, preview, the effect
    {
      const { ctx, p } = await open(b);
      ok(await p.evaluate(() => SL_CLICKFX.get() === 'none' && localStorage.getItem('sl-click-effect') === null), 'default: None (nothing saved)');
      // default None: a click makes nothing
      let s = await spot(p);
      await p.mouse.click(s.x, s.y); await p.waitForTimeout(80);
      ok((await fxCount(p)) === 0, 'default None: a click shows no effect');

      await openSettings(p);
      const sec = await p.evaluate(() => {
        const s = document.querySelector('#sl-settings .sl-cfx-sec'), prev = s.previousElementSibling;
        return { h: s.querySelector('h3').textContent.trim(), prev: prev && prev.className, n: s.querySelectorAll('[data-cfx]').length,
          items: [...s.querySelectorAll('[data-cfx]')].map((x) => ({ id: x.dataset.cfx, locked: x.classList.contains('is-locked'), note: (x.querySelector('small') || {}).textContent || '', pressed: x.getAttribute('aria-pressed'), label: x.getAttribute('aria-label') || '' })),
          titles: s.querySelectorAll('[title]').length, group: !!s.querySelector('[role=group][aria-label="Click effect"]'), inDisplay: !!s.closest('#ssp-display') };
      });
      ok(sec.h === 'Click effect' && sec.n === 9 && sec.group, 'Settings: a "Click effect" section with 9 choices (' + sec.h + ', ' + sec.n + ')');
      ok(/sl-ev-cur-sec/.test(sec.prev || '') && sec.inDisplay, 'Settings: right after the Cursor section, in Display (' + sec.prev + ')');
      ok(sec.titles === 0, 'Settings: no title tooltips');
      const by = Object.fromEntries(sec.items.map((x) => [x.id, x]));
      ok(['none', 'ripple', 'sparkle'].every((id) => !by[id].locked), 'free: None, Ripple, Sparkle burst are open');
      ok(!by.snow.locked && /Free at Christmas/.test(by.snow.note), 'Christmas (7 Dec): Snowflake burst is open, "Free at Christmas" (' + by.snow.note + ')');
      ok(PLUS.every((id) => by[id].locked && by[id].note === 'SnakeList Plus · Coming soon' && /locked: SnakeList Plus · Coming soon/.test(by[id].label)), 'Plus: Hearts, Confetti, Snake scales, Stars, Leaf swirl locked, "SnakeList Plus · Coming soon"');
      ok(by.none.pressed === 'true', 'None is the one pressed');
      ok(!/buy|purchase|subscribe now|€/i.test(await p.evaluate(() => document.querySelector('.sl-cfx-sec').textContent)), 'no buying words in the section');
      await shot(p, 'settings-desktop-before', { clip: await p.evaluate(() => { const s = document.querySelector('.sl-cfx-sec'); s.scrollIntoView({ block: 'center' }); const r = s.getBoundingClientRect(); return { x: Math.max(0, r.left - 24), y: Math.max(0, r.top - 24), width: r.width + 48, height: Math.min(innerHeight - Math.max(0, r.top - 24), r.height + 48) }; }) });

      // pick Sparkle burst: chosen, saved, a preview plays in the box
      await p.click('.sl-cfx-sec [data-cfx="sparkle"]');
      await p.waitForTimeout(60);
      const pv = await p.evaluate(() => { const r = document.querySelector('[data-cfx-prev]').getBoundingClientRect(), b = document.querySelector('.sl-cfx'); if (!b) return null; const m = /translate\((-?[\d.]+)px, ?(-?[\d.]+)px\)/.exec(b.style.transform); return { x: +m[1], y: +m[2], r: { l: r.left, t: r.top, rr: r.right, b: r.bottom } }; });
      ok(pv && pv.x >= pv.r.l && pv.x <= pv.r.rr && pv.y >= pv.r.t && pv.y <= pv.r.b, 'picking one plays a little preview in the preview box (' + JSON.stringify(pv) + ')');
      ok(await p.evaluate(() => SL_CLICKFX.get() === 'sparkle' && localStorage.getItem('sl-click-effect') === 'sparkle' && document.querySelector('[data-cfx="sparkle"]').getAttribute('aria-pressed') === 'true'), 'Sparkle burst is chosen and saved (sl-click-effect)');
      ok(/Sparkle burst<\/b> is on/.test(await p.evaluate(() => document.querySelector('.sl-cfx-msg').innerHTML)), 'a short message says it is on');
      await p.waitForTimeout(1100);
      // the preview box: tap/click it to try again
      const pb = await p.evaluate(() => { const r = document.querySelector('[data-cfx-prev]').getBoundingClientRect(); return { x: r.left + r.width * 0.7, y: r.top + r.height / 2 }; });
      await p.mouse.click(pb.x, pb.y); await p.waitForTimeout(40);
      const n1 = await fxCount(p); ok(n1 === 1, 'clicking the preview box plays it once (not twice) (' + n1 + ')');
      await p.waitForTimeout(700);

      // a locked Plus effect: only a preview, never chosen
      await p.click('.sl-cfx-sec [data-cfx="hearts"]');
      await p.waitForTimeout(60);
      ok((await fxCount(p)) >= 1, 'locked Hearts: the preview still plays');
      const lk = await p.evaluate(() => ({ cur: SL_CLICKFX.get(), ls: localStorage.getItem('sl-click-effect'), msg: document.querySelector('.sl-cfx-msg').textContent, pressed: document.querySelector('[data-cfx="hearts"]').getAttribute('aria-pressed'), set: SL_CLICKFX.set('hearts'), after: SL_CLICKFX.get() }));
      ok(lk.cur === 'sparkle' && lk.ls === 'sparkle' && lk.pressed === 'false', 'locked Hearts: not chosen - Sparkle burst stays');
      ok(/coming soon - it can't be chosen yet/.test(lk.msg), 'locked Hearts: says Plus is coming soon (' + lk.msg + ')');
      ok(lk.set === false && lk.after === 'sparkle', 'SL_CLICKFX.set refuses a locked effect');
      await freeze(p, 200);
      await shot(p, 'settings-desktop', { clip: await p.evaluate(() => { const s = document.querySelector('.sl-cfx-sec'); const r = s.getBoundingClientRect(); return { x: Math.max(0, r.left - 24), y: Math.max(0, r.top - 24), width: r.width + 48, height: Math.min(innerHeight - Math.max(0, r.top - 24), r.height + 48) }; }) });
      await p.evaluate(() => document.querySelectorAll('.sl-cfx').forEach((b) => b.getAnimations({ subtree: true }).forEach((a) => a.play())));
      await p.waitForTimeout(800);
      // "About SnakeList Plus" opens the Plus page (which says Coming soon) - nothing is sold here
      ok(await p.evaluate(() => !!document.querySelector('.sl-cfx-msg [data-cfx-plus]')), 'locked: an "About SnakeList Plus" link');
      await closeSettings(p); await p.waitForTimeout(300);

      // the effect on the page: where you click, light, gone by itself, the click still works
      await p.evaluate(() => { const b = document.createElement('button'); b.id = 'cfx-probe'; b.textContent = 'probe'; b.style.cssText = 'position:fixed;left:40%;top:45%;z-index:2147483000;padding:20px 30px'; window.__probe = 0; b.addEventListener('click', () => window.__probe++); document.body.appendChild(b); });
      const bb = await p.evaluate(() => { const r = document.getElementById('cfx-probe').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await p.mouse.click(bb.x, bb.y);
      await p.waitForTimeout(40);
      const fx = await p.evaluate(([x, y]) => { const b = document.querySelector('.sl-cfx'); if (!b) return null; const m = /translate\((-?[\d.]+)px, ?(-?[\d.]+)px\)/.exec(b.style.transform), cs = getComputedStyle(b);
        return { x: +m[1], y: +m[2], pe: cs.pointerEvents, pos: cs.position, nodes: b.querySelectorAll('*').length, top: document.elementFromPoint(x, y) && document.elementFromPoint(x, y).id, probe: window.__probe, hidden: b.getAttribute('aria-hidden') }; }, [bb.x, bb.y]);
      ok(fx && Math.abs(fx.x - bb.x) <= 1 && Math.abs(fx.y - bb.y) <= 1, 'the effect plays where you click (' + JSON.stringify(fx && [fx.x, fx.y]) + ' vs ' + JSON.stringify([bb.x, bb.y]) + ')');
      ok(fx && fx.pe === 'none' && fx.pos === 'fixed' && fx.hidden === 'true', 'the effect ignores the pointer (pointer-events none, aria-hidden)');
      ok(fx && fx.nodes <= 30, 'light: a few small nodes (' + (fx && fx.nodes) + ' incl. svg parts)');
      ok(fx && fx.probe === 1 && fx.top === 'cfx-probe', 'never blocks the click: the button got it and is still on top');
      await p.waitForTimeout(700);
      ok((await fxCount(p)) === 0, 'gone by itself within ~650 ms');
      // many quick clicks: at most 6 at once, all gone after
      s = await spot(p);
      let most = 0;
      for (let i = 0; i < 25; i++) { await p.mouse.click(s.x + (i % 5) * 8, s.y); most = Math.max(most, await fxCount(p)); }
      ok(most <= 6, 'many quick clicks: at most 6 effects at once (' + most + ')');
      await p.waitForTimeout(900);
      const idle = await p.evaluate(() => ({ n: document.querySelectorAll('.sl-cfx').length, live: SL_CLICKFX._live(), anims: document.getAnimations().filter((a) => a.animationName && /^sl-cfx/.test(a.animationName)).length }));
      ok(idle.n === 0 && idle.live === 0 && idle.anims === 0, 'idle: nothing left running (' + JSON.stringify(idle) + ')');
      // right-click: nothing
      await p.mouse.click(s.x, s.y, { button: 'right' }); await p.waitForTimeout(40);
      ok((await fxCount(p)) === 0, 'right-click: no effect');
      await p.keyboard.press('Escape');
      // Calm mode: no effect
      await p.evaluate(() => document.documentElement.classList.add('sl-calm'));
      await p.mouse.click(s.x, s.y); await p.waitForTimeout(40);
      ok((await fxCount(p)) === 0, 'Calm mode: no effect');
      await p.evaluate(() => document.documentElement.classList.remove('sl-calm'));
      // remembered after a reload
      await p.reload({ waitUntil: 'load' });
      await p.waitForFunction(() => window.SL_CLICKFX && window.__introDone, null, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(1200);
      ok(await p.evaluate(() => SL_CLICKFX.get() === 'sparkle'), 'remembered after a reload');
      s = await spot(p);
      await p.mouse.click(s.x, s.y); await p.waitForTimeout(40);
      ok((await fxCount(p)) === 1, 'after the reload a click plays it');
      // account sync (with events/cursor.js): the choice rides in prefs/{uid}.cursor.p as "tap", still 4 keys
      const acct = await p.evaluate(async () => {
        const EV = window.SL_EVENTS; if (!EV || !EV.cursor || !EV.cursor.syncTap) return { skip: true };
        let saved = null; const u0 = EV.user, d0 = EV.db;
        EV.user = () => ({ uid: 'test-uid' }); EV.db = () => Promise.resolve({ collection: () => ({ doc: () => ({ set: (d) => { saved = d; return Promise.resolve(); } }) }) });
        SL_CLICKFX.set('ripple'); await new Promise((r) => setTimeout(r, 50));
        EV.user = u0; EV.db = d0; SL_CLICKFX.set('sparkle');
        return { keys: saved && Object.keys(saved.cursor).sort().join(','), tap: saved && JSON.parse(saved.cursor.p).tap };
      });
      ok(acct.skip || (acct.keys === 'p,presets,u,v' && acct.tap === 'ripple'), 'account: saved with the cursor settings as "tap", still the same 4 keys (' + JSON.stringify(acct) + ')');
      ok(p.errs.length === 0, 'no page errors (' + p.errs.slice(0, 3).join(' | ') + ')');
      await ctx.close();
    }
    // ------------------------------------------------ 2. phone (touch): a tap plays it; Settings screenshot
    {
      const { ctx, p } = await open(b, { ctx: devices['iPhone 13'], seed: { 'sl-click-effect': 'ripple' } });
      ok(await p.evaluate(() => SL_CLICKFX.get() === 'ripple'), 'phone: the saved choice is read');
      const s = await spot(p);
      await p.evaluate(() => { window.__pt = []; addEventListener('pointerdown', (e) => window.__pt.push(e.pointerType), true); });
      await p.touchscreen.tap(s.x, s.y); await p.waitForTimeout(40);
      ok((await fxCount(p)) === 1 && (await p.evaluate(() => window.__pt.includes('touch'))), 'phone: a finger tap plays the effect');
      await p.waitForTimeout(800);
      await openSettings(p);
      await p.evaluate(() => document.querySelector('.sl-cfx-sec').scrollIntoView({ block: 'start' }));
      await p.waitForTimeout(300);
      const lay = await p.evaluate(() => { const s = document.querySelector('.sl-cfx-sec'), r = s.getBoundingClientRect(); return { l: r.left, r: r.right, vw: innerWidth, sw: document.documentElement.scrollWidth, cols: getComputedStyle(s.querySelector('.sl-cfx-list')).gridTemplateColumns.split(' ').length, minH: Math.min(...[...s.querySelectorAll('[data-cfx]')].map((x) => x.getBoundingClientRect().height)) }; });
      ok(lay.l >= 0 && lay.r <= lay.vw && lay.sw <= lay.vw + 1 && lay.cols === 2, 'phone: fits, 2 columns, no sideways scroll (' + JSON.stringify(lay) + ')');
      ok(lay.minH >= 36, 'phone: buttons are at least 36 px tall (' + lay.minH + ')');
      const tb = await p.evaluate(() => { const r = document.querySelector('.sl-cfx-sec [data-cfx="stars"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await p.touchscreen.tap(tb.x, tb.y); await p.waitForTimeout(60);
      ok(await p.evaluate(() => SL_CLICKFX.get() === 'ripple' && /Previewing/.test(document.querySelector('.sl-cfx-msg').textContent)), 'phone: tapping locked Stars previews it, Ripple stays');
      await freeze(p, 200);
      await shot(p, 'settings-phone');
      await ctx.close();
    }
    // ------------------------------------------------ 3. reduced motion: no effect, and the section says so
    {
      const { ctx, p } = await open(b, { ctx: { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }, seed: { 'sl-click-effect': 'confetti' } });
      ok(await p.evaluate(() => localStorage.getItem('sl-click-effect') === 'confetti' && SL_CLICKFX.available('confetti') === false), 'a saved Plus effect without Plus is kept but not available');
      await p.evaluate(() => SL_CLICKFX.set('ripple'));
      const s = await spot(p);
      await p.mouse.click(s.x, s.y); await p.waitForTimeout(40);
      ok((await fxCount(p)) === 0 && (await p.evaluate(() => SL_CLICKFX.play('ripple', 100, 100) === null)), 'reduced motion: no effect');
      await openSettings(p);
      ok(/reduced motion/.test(await p.evaluate(() => document.querySelector('[data-cfx-prev]').textContent)), 'reduced motion: the preview box says effects are off');
      await ctx.close();
    }
    // ------------------------------------------------ 4. a saved Plus effect without Plus never plays; the TEST switch unlocks
    {
      const { ctx, p } = await open(b, { seed: { 'sl-click-effect': 'hearts' } });
      const s = await spot(p);
      await p.mouse.click(s.x, s.y); await p.waitForTimeout(40);
      ok((await fxCount(p)) === 0, 'a saved Plus effect (Hearts) does not play without Plus');
      await ctx.close();
    }
    {
      // the events preview with its labelled TEST subscription switch (sl-ev-test-sub) = SL_PLUS.active(), the same check the Cursor uses
      const { ctx, p } = await open(b, { query: '?preview=events', seed: { 'sl-ev-test-sub': '1' }, settle: 3000 });
      await p.waitForFunction(() => window.SL_PLUS && SL_PLUS.active(), null, { timeout: 30000 }).catch(() => {});
      const st = await p.evaluate(() => ({ plus: SL_PLUS.info().state, all: SL_CLICKFX.list().every((x) => x.available) }));
      ok(st.plus === 'test' && st.all, 'TEST switch (Plus preview): every effect is open (' + JSON.stringify(st) + ')');
      ok(await p.evaluate(() => SL_CLICKFX.set('hearts') && SL_CLICKFX.get() === 'hearts'), 'TEST switch: Hearts can be chosen');
      const s = await spot(p);
      await p.mouse.click(s.x, s.y); await p.waitForTimeout(40);
      ok((await fxCount(p)) === 1, 'TEST switch: Hearts plays');
      await ctx.close();
    }
    // ------------------------------------------------ 5. outside Christmas (February): Snowflake burst is locked
    {
      // (v6.82: 3 March, outside every 2027 festival window - on a festival day the events code loads and trusts the test server's
      // own clock, which is really December here, so it would rightly be Christmas)
      const { ctx, p } = await open(b, { time: new Date('2027-03-03T12:00:00Z').getTime() });
      const st = await p.evaluate(() => ({ xm: SL_CLICKFX.xmas(), snow: SL_CLICKFX.available('snow'), set: SL_CLICKFX.set('snow') }));
      ok(!st.xm && !st.snow && !st.set, 'February: not Christmas, Snowflake burst locked (' + JSON.stringify(st) + ')');
      await openSettings(p);
      const note = await p.evaluate(() => { const x = document.querySelector('[data-cfx="snow"]'); return { locked: x.classList.contains('is-locked'), note: x.querySelector('small').textContent }; });
      ok(note.locked && /SnakeList Plus · Coming soon \(free at Christmas\)/.test(note.note), 'February: the Snowflake button says "SnakeList Plus · Coming soon (free at Christmas)" (' + note.note + ')');
      await ctx.close();
    }
  } finally {
    await b.close();
    if (server) server.kill();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
