// P18 cabinux (18 Dec 2026): the Christmas Cabin's camera, labels, buttons and presents.
// Checks (headless Chromium, software WebGL, lowest quality + a fixed animation step, as tests/cabin-3d.js):
//  - full look-around: the arrow keys and a mouse drag turn the view past the old +-43 degree limit, a full 360; the
//    tilt is held within +-66 degrees; the wheel and the buttons zoom within the limits; Reset view comes back;
//  - the camera stays inside the room (every viewpoint, every turn), and a view change after turning right round turns
//    back the short way, with no jump between frames;
//  - labels: a point behind a wall / the closed door is "hidden", one in the open room is not; today's gift tag hides
//    when its present is behind you, follows it on a resize, and sits on the present;
//  - buttons: the dock and the camera buttons are light (no dark bar), 44 px touch targets, nothing overflows sideways;
//  - presents: Shake shakes (and jingles only with sounds on) but claims nothing; Unwrap claims the day once with the
//    calendar's own claim; a double press claims nothing twice; pressing it again shows the reward again.
// Run: python3 tools/build-christmas.py && python3 build-site.py, then  node tests/cabinux-p18.js [screenshot-dir]
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const DAY = 864e5, T0 = Date.parse('2026-12-01T00:00:00Z');
const AKEY = 'sl-ev-advent:xmas2026:local';
const door = (d) => ({ at: T0 + (d - 1) * DAY + 5e6, via: 'day', run: d, ahead: 0, bonus: false });
const IPHONE = devices['iPhone 13'];
const VPS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IPHONE.userAgent }
};

async function open(b, vp, o) {
  const ctx = await b.newContext(VPS[vp]);
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  const doors = {}; for (let d = 1; d <= 4; d++) doors[d] = door(d);
  await p.addInitScript((a) => {
    window.XM_CABIN_QUALITY = 0; window.XM_CABIN_STEP = 60;
    ['sl-intro-seen', 'sl-intro-done', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-clip-at', String(Date.now()));
    if (a.sounds) localStorage.setItem('sl-sounds', a.sounds);
    if (!sessionStorage.getItem('seeded')) { localStorage.setItem(a.k, a.v); sessionStorage.setItem('seeded', '1'); }
  }, { k: AKEY, v: JSON.stringify({ doors, earned: 1, earnedUsed: 0, subUsed: 0 }), sounds: o.sounds || null });
  await p.clock.install({ time: new Date('2026-12-05T10:00:00Z') }); await p.clock.resume();
  await p.goto(HOST + 'index.html?preview=events&christmas', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent && SL_EVENTS.time.trusted() && window.XM && XM.cabin && document.getElementById('tab-cabin'), null, { timeout: 90000 });
  return { ctx, p };
}
const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms || 90000, polling: 200 }).then(() => true, () => false);
const settle = (p) => until(p, () => { const g = XM.cabin.three(); return g && !g.busy(); });
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), quality: 70 }); };
const doorsOf = (p) => p.evaluate((k) => Object.keys((JSON.parse(localStorage.getItem(k) || '{}').doors) || {}).map(Number).sort((a, b) => a - b).join(','), AKEY);
const closeReveal = async (p) => { const sk = await p.$('.sl-ev-reveal [data-skipanim]'); if (sk) await sk.click({ timeout: 3000 }).catch(() => {}); await p.click('.sl-ev-reveal [data-close]', { timeout: 10000 }).catch(() => {}); await until(p, () => !document.querySelector('.sl-ev-reveal'), null, 10000); await until(p, () => !(document.querySelector('.sl-root') || {}).inert, null, 5000); };
const waitLook = (p) => until(p, () => { const l = XM.cabin.three().look(); return Math.abs(l.yaw - l.ty) < .01 && Math.abs(l.pitch - l.tp) < .01 && Math.abs(l.zoom - l.tz) < .01; }, null, 30000);
// the camera's room bounds (cabin3d.js: x -5..5, z -4..4, walls 3.7 high), with the margin the camera keeps
const inRoom = (e) => Math.abs(e[0]) <= 4.56 && e[2] >= -3.56 && e[2] <= 3.71 && e[1] >= .44 && e[1] <= 3.61;

(async () => {
  const b = await chromium.launch();
  try {
    for (const vp of (process.env.VPS ? process.env.VPS.split(',') : ['desktop', 'phone'])) {
      const { ctx, p } = await open(b, vp, { sounds: vp === 'desktop' ? 'on' : 'off' });
      await p.evaluate(() => XM.cabin.open(false)); await p.evaluate(() => XM.cabin.ready());
      await until(p, () => !document.getElementById('xm-cabin').classList.contains('xc-intro') && XM.cabin.three().viewName() === 'main', null, 120000);
      await settle(p);
      await p.evaluate(() => document.querySelector('#xm-cabin .xc-stage').scrollIntoView({ block: 'center' }));
      await shot(p, vp + '-1-room');

      /* the buttons: light, big enough, nothing overflowing */
      const ui = await p.evaluate(() => {
        const r = document.getElementById('xm-cabin'), lum = (el) => { const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g).map(Number); return m.length > 3 && m[3] === 0 ? 1 : (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
        const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).display !== 'none'; };
        const btns = [...r.querySelectorAll('.xc-views .xc-vw, .xc-camc .xc-cb')].filter(vis);
        const sb = r.querySelector('.xc-stage').getBoundingClientRect(), db = r.querySelector('.xc-views').getBoundingClientRect();
        return { viewsLum: lum(r.querySelector('.xc-views')), min: Math.min(...btns.map((e) => Math.min(e.getBoundingClientRect().height, e.getBoundingClientRect().width))), n: btns.length,
          inside: db.left >= sb.left - 1 && db.right <= sb.right + 1, over: document.documentElement.scrollWidth > innerWidth + 1, bm: (() => { const e = document.getElementById('bm-corner'); return !e || getComputedStyle(e).display === 'none' || e.hidden; })(),
          titles: r.querySelectorAll('[title]').length };
      });
      ok(ui.viewsLum > .8, vp + ': the viewpoint dock is a light cream pill, not a dark bar (luminance ' + ui.viewsLum.toFixed(2) + ')');
      ok(ui.min >= 43.5, vp + ': every dock / camera button is a 44 px touch target (smallest ' + ui.min.toFixed(1) + ' px of ' + ui.n + ')');
      ok(ui.inside && !ui.over, vp + ': the dock fits inside the room, no sideways scrolling');
      ok(ui.bm, vp + ': the floating Bookmarks pill does not cover the Cabin\'s buttons');
      ok(ui.titles === 0, vp + ': no hover tooltips');

      /* today's gift tag: on the present */
      const tag = await p.evaluate(() => { const g = XM.cabin.three(), t = document.querySelector('#xm-cabin .xc-gtag'); if (!t || t.hidden) return null; const lp = g.screenOf(g.labelPoint('gift', 5)), pr = g.project('gift', 5); const m = t.style.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/); return { txt: t.textContent, x: +m[1], y: +m[2], lp, pr, off: t.classList.contains('is-off') }; });
      ok(tag && /Today\s*Tap to open/.test(tag.txt) && !tag.off, vp + ': today\'s present has the gift tag "Today - Tap to open"');
      ok(tag && Math.abs(tag.x - tag.lp.x) < 2 && Math.abs(tag.y - tag.lp.y) < 2 && tag.x >= tag.pr.x - 2 && tag.x <= tag.pr.x + tag.pr.w + 2 && tag.y >= tag.pr.y - 2 && tag.y <= tag.pr.y + tag.pr.h + 2, vp + ': ... its thread is tied to a point on the present itself');

      /* full look-around with the keyboard */
      await p.focus('#xm-cabin .xc-stage .xc-hot');
      for (let i = 0; i < 13; i++) await p.keyboard.press('ArrowLeft');
      const k0 = await p.evaluate(() => XM.cabin.three().look());
      for (let i = 0; i < 13; i++) await p.keyboard.press('ArrowLeft');
      const k1 = await p.evaluate(() => XM.cabin.three().look());
      const wrapd = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      // 13 presses of 0.14 rad = 104 deg (the old stop was 43); 26 = 209 deg, the same as -151 deg (kept wrapped)
      ok(Math.abs(k0.ty - 1.82) < .02 && Math.abs(wrapd(k1.ty - 3.64)) < .02, vp + ': the arrow keys turn on past the old 43 degree stop, all the way round (' + (k0.ty * 180 / Math.PI).toFixed(0) + ' deg, then ' + (k1.ty * 180 / Math.PI).toFixed(0) + ' = 209 deg wrapped)');
      for (let i = 0; i < 30; i++) await p.keyboard.press('ArrowUp');
      await waitLook(p);
      const k2 = await p.evaluate(() => { const g = XM.cabin.three(), c = g.camera(); return { look: g.look(), eye: c.eye, dir: c.dir }; });
      ok(k2.dir && Math.asin(k2.dir[1]) <= 1.151 && Math.asin(k2.dir[1]) > .9, vp + ': looking up stops at about 66 degrees (' + (Math.asin(k2.dir[1]) * 180 / Math.PI).toFixed(0) + ')');
      ok(inRoom(k2.eye), vp + ': turned right round, the eye is still inside the room ' + JSON.stringify(k2.eye));
      ok(await p.evaluate(() => !document.querySelector('#xm-cabin .xc-reset').hidden), vp + ': "Reset view" shows once you have looked away');
      // the tag of a present behind you is not drawn through the wall
      await p.evaluate(() => XM.cabin.three().setLook(Math.PI, 0, 1, true)); await p.waitForTimeout(800);
      ok(await p.evaluate(() => { const t = document.querySelector('#xm-cabin .xc-gtag'); return t.hidden || t.classList.contains('is-off'); }), vp + ': turned round, today\'s tag (behind you) is hidden');
      await shot(p, vp + '-2-turned');
      await p.click('#xm-cabin .xc-reset');
      ok(await waitLook(p) && await p.evaluate(() => { const l = XM.cabin.three().look(); return Math.abs(l.yaw) < .02 && Math.abs(l.pitch) < .02 && Math.abs(l.zoom - 1) < .02; }), vp + ': Reset view turns back to the view');

      /* occlusion: behind the back wall / the closed door vs the open room */
      const occ = await p.evaluate(() => { const g = XM.cabin.three(); return { wall: g.hidden(0, 1.5, -5.5), door: g.hidden(-.05, 1.2, 5.2), open: g.hidden(.2, 1.6, .4) }; });
      ok(occ.wall && occ.door && !occ.open, vp + ': a point behind the back wall and one behind the closed door are hidden, one in the open room is not ' + JSON.stringify(occ));

      /* mouse / touch drag, zoom */
      const st = await p.evaluate(() => { const b = document.querySelector('#xm-cabin .xc-gl canvas').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * .35, w: b.width }; });
      const y0 = await p.evaluate(() => XM.cabin.three().look().ty);
      if (vp === 'desktop') {
        await p.mouse.move(st.x, st.y); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(st.x + i * st.w * .06, st.y); await p.mouse.up();
        const y1 = await p.evaluate(() => XM.cabin.three().look().ty);
        ok(y1 - y0 > .9, vp + ': a mouse drag to the right turns the room with it (' + ((y1 - y0) * 180 / Math.PI).toFixed(0) + ' deg)');
        const z0 = await p.evaluate(() => XM.cabin.three().look().tz);
        await p.mouse.move(st.x, st.y + 30); for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -200);
        const z1 = await p.evaluate(() => XM.cabin.three().look().tz);
        for (let i = 0; i < 40; i++) await p.mouse.wheel(0, -400);
        const z2 = await p.evaluate(() => ({ l: XM.cabin.three().look().tz, r: XM.cabin.three().zoomRange() }));
        ok(z1 < z0 && Math.abs(z2.l - z2.r[0]) < 1e-6, vp + ': the wheel zooms in, and stops at the limit (' + z0.toFixed(2) + ' -> ' + z1.toFixed(2) + ' -> ' + z2.l.toFixed(2) + ')');
        await p.click('#xm-cabin .xc-zout'); await p.click('#xm-cabin .xc-zout');
        ok(await p.evaluate((a) => XM.cabin.three().look().tz > a, z2.l), vp + ': the zoom-out button zooms out');
        await p.keyboard.press('0'); await waitLook(p);
      } else {
        // a one-finger drag and a two-finger pinch, through the browser's own touch events
        const cdp = await ctx.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
        await T('touchStart', [[st.x, st.y]]); for (let i = 1; i <= 8; i++) await T('touchMove', [[st.x + i * 18, st.y]]); await T('touchEnd', []);
        const y1 = await p.evaluate(() => XM.cabin.three().look().ty);
        ok(y1 - y0 > .5, vp + ': a finger drag turns the room (' + ((y1 - y0) * 180 / Math.PI).toFixed(0) + ' deg)');
        const z0 = await p.evaluate(() => XM.cabin.three().look().tz);
        await T('touchStart', [[st.x - 30, st.y], [st.x + 30, st.y]]); for (let i = 1; i <= 8; i++) await T('touchMove', [[st.x - 30 - i * 10, st.y], [st.x + 30 + i * 10, st.y]]); await T('touchEnd', []);
        const z1 = await p.evaluate(() => XM.cabin.three().look().tz);
        ok(z1 < z0 * .7, vp + ': two fingers pinching apart zoom in (' + z0.toFixed(2) + ' -> ' + z1.toFixed(2) + ')');
        ok(await p.evaluate(() => !document.querySelector('.xc-zin').offsetParent), vp + ': on touch the zoom buttons step aside (pinch instead)');
        await p.evaluate(() => XM.cabin.three().resetLook()); await waitLook(p);
      }

      /* every viewpoint, turned all the way round: the eye always inside the room */
      let outs = [];
      for (const v of ['main', 'tree', 'fire', 'presents', 'gift:5']) {
        await p.evaluate((v) => XM.cabin.three().view(v), v); await settle(p);
        for (let a = 0; a < 360; a += 45) { const e = await p.evaluate((y) => { const g = XM.cabin.three(); g.setLook(y, 0, 1, true); return g.camera().eye; }, a * Math.PI / 180); await p.waitForTimeout(60); const e2 = await p.evaluate(() => XM.cabin.three().camera().eye); if (!inRoom(e2)) outs.push(v + '@' + a + ':' + e2); }
        await p.evaluate(() => XM.cabin.three().setLook(0, 0, 1, true));
      }
      ok(outs.length === 0, vp + ': every viewpoint turned every 45 degrees: the eye stays inside the room ' + outs.slice(0, 3).join(' '));

      /* a view change after turning round: the short way, no jumps */
      await p.evaluate(() => XM.cabin.three().view('main', { instant: true })); await settle(p);
      await p.evaluate(() => XM.cabin.three().setLook(2.8, 0, 1, true)); await p.waitForTimeout(200);
      const path0 = await p.evaluate(async () => {
        const g = XM.cabin.three(), out = []; g.view('fire');
        await new Promise((res) => { const f = () => { const c = g.camera(); out.push(Math.atan2(c.dir[0], c.dir[2])); if (g.busy()) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
        return out;
      });
      const steps = path0.slice(1).map((a, i) => Math.abs(Math.atan2(Math.sin(a - path0[i]), Math.cos(a - path0[i]))));
      const total = steps.reduce((x, y) => x + y, 0);
      ok(path0.length > 5 && Math.max(...steps) < .5 && total < Math.PI + .2, vp + ': from looking backwards to the Fireplace: ' + path0.length + ' frames, biggest step ' + (Math.max(...steps) * 180 / Math.PI).toFixed(0) + ' deg, total turn ' + (total * 180 / Math.PI).toFixed(0) + ' deg (the short way)');

      /* the presents: Shake, Unwrap, never twice */
      await p.evaluate(() => XM.cabin.three().view('main', { instant: true })); await settle(p);
      await until(p, () => { const t = document.querySelector('#xm-cabin .xc-gtag'); return t && !t.hidden && !t.classList.contains('is-off'); }, null, 20000);
      await p.click('#xm-cabin .xc-gtag .xc-gtag-c');
      ok(await until(p, () => !document.querySelector('#xm-cabin .xc-tugbar').hidden, null, 20000), vp + ': the gift tag opens today\'s present card');
      const card = await p.evaluate(() => { const r = document.getElementById('xm-cabin'), bar = r.querySelector('.xc-tugbar'), sb = r.querySelector('.xc-stage').getBoundingClientRect(), bb = bar.getBoundingClientRect(); return { shake: !!r.querySelector('.xc-tshake'), unwrap: !!r.querySelector('.xc-tunwrap'), dock: r.querySelector('.xc-dock').hidden, inside: bb.left >= sb.left - 1 && bb.right <= sb.right + 1 && bb.bottom <= sb.bottom + 1, tagHidden: r.querySelector('.xc-gtag').hidden }; });
      ok(card.shake && card.unwrap && card.dock && card.inside && card.tagHidden, vp + ': the card offers Shake and Unwrap, fits the room, and the dock and the tag step aside');
      await settle(p); await shot(p, vp + '-3-card');
      await p.evaluate(() => { XM.lastSfx = ''; });
      await p.click('#xm-cabin .xc-tshake'); await p.click('#xm-cabin .xc-tshake');
      const sk = await p.evaluate(() => XM.lastSfx || '');
      ok(vp === 'desktop' ? sk === 'jingle' : sk === '', vp + ': Shake ' + (vp === 'desktop' ? 'jingles softly with sounds on' : 'stays silent with sounds off') + ' (' + (sk || 'none') + ')');
      ok(await doorsOf(p) === '1,2,3,4', vp + ': ... and claims nothing');
      await p.evaluate(() => { const b = document.querySelector('#xm-cabin .xc-tunwrap'); b.click(); b.click(); });
      ok(await until(p, () => /Door 5/.test((document.querySelector('.sl-ev-reveal') || {}).textContent || ''), null, 60000), vp + ': Unwrap opens it: the calendar\'s own reward shows (door 5)');
      ok(await doorsOf(p) === '1,2,3,4,5', vp + ': door 5 claimed exactly once, even with a double press');
      await shot(p, vp + '-4-reward');
      await closeReveal(p);
      ok(await until(p, () => { const t = document.querySelector('#xm-cabin .xc-gtag'); return t && !t.hidden && /Opened/.test(t.textContent); }, null, 30000), vp + ': afterwards the tag says "Opened - See your reward"');
      await until(p, () => { const t = document.querySelector('#xm-cabin .xc-gtag'); return t && !t.hidden && !t.classList.contains('is-off'); }, null, 20000);
      await p.click('#xm-cabin .xc-gtag .xc-gtag-c');
      ok(await until(p, () => !!document.querySelector('.sl-ev-reveal'), null, 30000) && await doorsOf(p) === '1,2,3,4,5', vp + ': pressing it again shows the reward again - never a second claim');
      await closeReveal(p);

      /* the snakes: tap one, its info card (name, fact, species page, View in 3D) */
      await p.evaluate(() => XM.cabin.three().view('fire', { instant: true })); await settle(p); await p.waitForTimeout(500);
      const sn = await p.evaluate(() => { const g = XM.cabin.three(); return g.snakes().map((id) => g.snakeInfo(id)); });
      ok(sn.length === 3 && sn.every((x) => x.name && x.fact && x.speciesId), vp + ': the three snakes carry their name and fact (' + sn.map((x) => x.name).join(', ') + ')');
      let cp = null;   // (it moves: a few tries, at the Fireplace, then from the Room)
      for (let i = 0; i < 8 && !cp; i++) { if (i === 4) { await p.evaluate(() => XM.cabin.three().view('main', { instant: true })); await settle(p); } await p.waitForTimeout(400); cp = await p.evaluate(() => XM.cabin.three().pointOf('snake', 'pantherophis-guttatus')); }
      ok(!!cp, vp + ': the Corn Snake can be found on the screen');
      if (cp) {
        if (vp === 'desktop') await p.mouse.click(cp[0], cp[1]); else await p.touchscreen.tap(cp[0], cp[1]);
        ok(await until(p, () => { const c = document.querySelector('#xm-cabin .xc-snk'); return c && !c.hidden && c.classList.contains('on'); }, null, 10000), vp + ': tapping the Corn Snake opens its card');
        await until(p, () => !document.querySelector('#xm-cabin .xc-snk-3d').hidden, null, 15000);
        const sc = await p.evaluate(() => {
          const c = document.querySelector('#xm-cabin .xc-snk'), b = c.getBoundingClientRect(), sb = document.querySelector('#xm-cabin .xc-stage').getBoundingClientRect();
          const btns = [...c.querySelectorAll('a, button')].filter((e) => !e.hidden).map((e) => e.getBoundingClientRect());
          return { n: c.querySelector('.xc-snk-n').textContent, s: c.querySelector('.xc-snk-s').textContent, f: c.querySelector('.xc-snk-f').textContent, href: c.querySelector('.xc-snk-pg').getAttribute('href'),
            rc: [b.left, b.top, b.right, b.bottom, sb.left, sb.top, sb.right, sb.bottom].map(Math.round), b3: !c.querySelector('.xc-snk-3d').hidden, sheet: c.classList.contains('is-sheet'), inside: b.left >= sb.left - 1 && b.right <= sb.right + 1 && b.top >= sb.top - 1 && b.bottom <= sb.bottom + 1,
            lum: getComputedStyle(c).backgroundColor, min: Math.min(...btns.map((r) => r.height)), titles: c.querySelectorAll('[title]').length };
        });
        ok(sc.n === 'Corn Snake' && sc.s === 'Pantherophis guttatus' && /Red Rat Snake/.test(sc.f), vp + ': the card shows its name, scientific name and fact');
        ok(/^species\/corn-snake-pantherophis-guttatus(\.html)?$/.test(sc.href), vp + ': "Species page" is the app\'s own species link (' + sc.href + ')');
        ok(sc.b3, vp + ': "View in 3D" shows (the 3D viewer has the Corn Snake)');
        ok(sc.inside && sc.min >= 43.5 && sc.titles === 0 && /255, 250, 238/.test(sc.lum), vp + ': the card is cream, fits the room, with big buttons and no tooltips ' + JSON.stringify({ inside: sc.inside, min: sc.min, rc: sc.rc }));
        ok(vp === 'desktop' ? !sc.sheet : sc.sheet, vp + ': ' + (vp === 'desktop' ? 'beside the snake' : 'a sheet at the bottom on a phone'));
        await p.click('#xm-cabin .xc-snk-3d');
        ok(await until(p, () => { const o = document.querySelector('.sl3d-ov.sl3d-modal[data-sp-id="pantherophis-guttatus"]'); if (!o) return false; const r = o.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + 30); return r.width > 100 && !!e && !!e.closest('.sl3d-bd'); }, null, 20000), vp + ': "View in 3D" opens the app\'s 3D viewer on top, with the Corn Snake');
        await p.keyboard.press('Escape');
        ok(await until(p, () => !document.querySelector('.sl3d-bd'), null, 10000), vp + ': the 3D viewer closes back to the Cabin');
        const still = await p.evaluate(() => !document.querySelector('#xm-cabin .xc-snk').hidden);
        if (!still) { if (vp === 'desktop') await p.mouse.click(cp[0], cp[1]); else await p.touchscreen.tap(cp[0], cp[1]); await until(p, () => !document.querySelector('#xm-cabin .xc-snk').hidden, null, 5000); }
        await p.evaluate(() => document.querySelector('#xm-cabin .xc-snk-x').focus());
        await p.keyboard.press('Escape');
        ok(await until(p, () => document.querySelector('#xm-cabin .xc-snk').hidden, null, 5000), vp + ': Escape closes the snake\'s card ' + await p.evaluate(() => JSON.stringify({ h: document.querySelector('#xm-cabin .xc-snk').hidden, a: (document.activeElement || {}).className })));
        ok(await doorsOf(p) === '1,2,3,4,5', vp + ': the snakes claim nothing');
      }

      /* the labels follow a resize */
      await p.evaluate(() => XM.cabin.three().view('main', { instant: true })); await settle(p);
      await p.setViewportSize(vp === 'desktop' ? { width: 1000, height: 760 } : { width: 360, height: 740 }); await p.waitForTimeout(1500);
      const rz = await p.evaluate(() => { const g = XM.cabin.three(), t = document.querySelector('#xm-cabin .xc-gtag'); if (t.hidden || t.classList.contains('is-off')) return { skip: true }; const lp = g.screenOf(g.labelPoint('gift', 5)); const m = t.style.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/); return { dx: Math.abs(+m[1] - lp.x), dy: Math.abs(+m[2] - lp.y) }; });
      ok(rz.skip || (rz.dx < 2 && rz.dy < 2), vp + ': after a resize the tag is still on its present ' + JSON.stringify(rz));
      ok(p.errs.length === 0, vp + ': no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
