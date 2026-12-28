// v6.79 (8 Dec 2026): the Christmas Cabin as a 3D room (tools/christmas/cabin3d.js, three.js loaded only when the Cabin opens).
// Checks on a computer (1280 x 800) and a phone (iPhone 13, touch):
//  - the 3D code is not loaded before the Cabin opens; then a WebGL canvas fills the room's frame, no sideways scroll;
//  - the entrance can be skipped; the view buttons move the camera;
//  - today's present takes 3 taps (the camera comes close on the first; a tear shows on each; the shake sound plays,
//    only when sounds are on), then the very same Advent claim as the calendar's door, once; afterwards it is opened;
//  - an opened present shows its reward again and claims nothing;
//  - the countdown's surprise (sessionStorage "sl-cabin-surprise" / the "sl:cabin-surprise" event): one gold present,
//    3 taps, remembered in localStorage "sl-egg-countdown-present", SL_EGGS.found("countdown-present") if it exists,
//    the flag cleared, and the Advent calendar untouched;
//  - Full screen on and off; Exit Cabin; nothing saved is lost; no page errors.
// Run: python3 tools/build-christmas.py && python3 build-site.py, then  node tests/cabin-3d.js [screenshot-dir]
// No web server needed (files from disk via page.route). Software WebGL is slow, so the page is asked for the lowest
// quality and a fixed animation step (window.XM_CABIN_QUALITY / XM_CABIN_STEP) - the same code, just fewer pixels.
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const DAY = 864e5, T0 = Date.parse('2026-12-01T00:00:00Z');
const door = (at, via, extra) => Object.assign({ at, via, run: 1, ahead: 0, bonus: false }, extra || {});
const AKEY = 'sl-ev-advent:xmas2026:local', CKEY = 'sl-xmas-cabin-state', EGG = 'sl-egg-countdown-present';
const IPHONE = devices['iPhone 13'];
const VPS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: IPHONE.viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IPHONE.userAgent }
};

async function open(b, vp, o) {
  const ctx = await b.newContext(Object.assign({}, VPS[vp], o.ctx || {}));
  const p = await ctx.newPage(); p.errs = []; p.reqs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  p.on('request', (r) => p.reqs.push(r.url()));
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((a) => {
    window.XM_CABIN_QUALITY = 0; window.XM_CABIN_STEP = 150;
    ['sl-intro-seen', 'sl-intro-done', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-clip-at', String(Date.now()));
    if (a.sounds) localStorage.setItem('sl-sounds', a.sounds);
    if (a.seed && !sessionStorage.getItem('seeded')) { Object.keys(a.seed).forEach((k) => localStorage.setItem(k, a.seed[k])); sessionStorage.setItem('seeded', '1'); }
  }, { seed: o.seed || null, sounds: o.sounds || null });
  await p.clock.install({ time: o.time }); await p.clock.resume();
  await p.goto(HOST + 'index.html?preview=events&christmas', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent && SL_EVENTS.time.trusted() && window.XM && XM.cabin && document.getElementById('tab-cabin'), null, { timeout: 60000 });
  return { ctx, p };
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.jpg'), quality: 70 }); };
const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms || 90000, polling: 250 }).then(() => true, () => false);
const settle = (p) => until(p, () => { const g = XM.cabin.three(); return g && !g.busy(); });
// press a thing in the 3D room where it is really on top (the 3D picking decides, as for a person)
const press = async (p, vp, kind, id) => {
  await p.evaluate(() => { const s = document.querySelector('#xm-cabin .xc-stage'); const r = s.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) s.scrollIntoView({ block: 'end' }); });
  const pt = await p.evaluate((a) => XM.cabin.point(a[0], a[1]), [kind, id]);
  if (!pt) return false;
  if (vp === 'phone') await p.touchscreen.tap(pt[0], pt[1]); else await p.mouse.click(pt[0], pt[1]);
  return true;
};
const doorsOf = (p) => p.evaluate((k) => Object.keys((JSON.parse(localStorage.getItem(k) || '{}').doors) || {}).map(Number).sort((a, b) => a - b).join(','), AKEY);
const closeReveal = async (p) => { const sk = await p.$('.sl-ev-reveal [data-skipanim]'); if (sk) await sk.click({ timeout: 3000 }).catch(() => {}); await p.click('.sl-ev-reveal [data-close]', { timeout: 10000 }).catch(() => {}); await until(p, () => !document.querySelector('.sl-ev-reveal'), null, 10000);
  // (the page lets the room be pressed again a frame later - the open-window guard un-freezes what was behind it; a person is never that quick)
  await until(p, () => !(document.querySelector('.sl-root') || {}).inert, null, 5000); };

(async () => {
  const b = await chromium.launch();
  try {
    for (const vp of (process.env.CABIN_ONLY === 'calm' ? [] : ['desktop', 'phone'])) {
      const doors = {}; for (let d = 1; d <= 3; d++) doors[d] = door(T0 + (d - 1) * DAY + 5e6, 'day', { run: d });
      const cabin = { logs: 3, species: [], done: { 'd1-look': 1 }, opened: { 'd1-look': 1 }, unlocked: { 'orn-bell': 1 }, deco: { lights: 'lights-warm', topper: 'top-star' }, orns: ['orn-bell'], col: {}, cnt: { look: 1 }, daily: {}, opt: {}, keepMe: 'x' };
      const seed = { [AKEY]: JSON.stringify({ doors, earned: 1, earnedUsed: 0, subUsed: 0 }), [CKEY]: JSON.stringify(cabin) };
      // the phone has sounds switched off (the shake sound must then stay silent)
      const { ctx, p } = await open(b, vp, { time: new Date('2026-12-05T10:00:00Z'), seed, sounds: vp === 'phone' ? 'off' : null });

      /* lazy: no 3D before the Cabin opens */
      ok(!p.reqs.some((u) => /cabin3d\.js|three\.module/.test(u)) && !(await p.evaluate(() => XM.cabin.three())), vp + ': the 3D code is not loaded before the Cabin opens');

      /* going in: the entrance from outside, skippable */
      await p.evaluate(() => { if (window.SL_EGGS && window.SL_EGGS.found) { const f0 = window.SL_EGGS.found; window.SL_EGGS.found = function (k) { window.__eggFound = k; return f0.apply(this, arguments); }; } else window.SL_EGGS = { found: (k) => { window.__eggFound = k; } }; XM.cabin.open(true); });
      ok(await p.evaluate(() => XM.cabin.ready().then(() => true, () => false)), vp + ': the 3D room loads when the Cabin opens');
      ok(p.reqs.some((u) => /christmas\/cabin3d\.js/.test(u)) && p.reqs.some((u) => /three\.module\.min\.js/.test(u)), vp + ': ... loading three.js and the room only now');
      const m = await p.evaluate(() => {
        const r = document.getElementById('xm-cabin'), st = r.querySelector('.xc-stage'), c = r.querySelector('.xc-gl canvas'), cb = c && c.getBoundingClientRect(), sb = st.getBoundingClientRect();
        return { three: r.classList.contains('xc-3d'), canvas: !!c, fills: !!c && Math.abs(cb.width - sb.width) <= 3 && Math.abs(cb.height - sb.height) <= 3, intro: r.classList.contains('xc-intro'),
          skip: !r.querySelector('.xc-skip').hidden, over: document.documentElement.scrollWidth > innerWidth + 1, h: Math.round(sb.height), titles: r.querySelectorAll('[title]').length,
          exit: r.querySelector('.xc-back').textContent.trim(), full: !!r.querySelector('.xc-full') };
      });
      ok(m.three && m.canvas && m.fills, vp + ': a WebGL canvas fills the room\'s frame (' + m.h + 'px high)');
      ok(m.intro && m.skip, vp + ': the first visit starts outside with the entrance, and it can be skipped');
      ok(!m.over, vp + ': no sideways page scrolling');
      ok(m.titles === 0, vp + ': no hover tooltips (title attributes)');
      ok(/Exit Cabin/.test(m.exit) && m.full, vp + ': the bar has "Exit Cabin" and a Full screen button');
      await shot(p, vp + '-1-outside');
      await p.click('#xm-cabin .xc-skip');
      ok(await until(p, () => !document.getElementById('xm-cabin').classList.contains('xc-intro') && XM.cabin.three().viewName() === 'main'), vp + ': Skip goes straight into the room');
      await settle(p); await shot(p, vp + '-2-room');

      /* the views */
      await p.click('#xm-cabin .xc-vw[data-view=fire]');
      ok(await until(p, () => XM.cabin.three().viewName() === 'fire' && !XM.cabin.three().busy()) && await p.evaluate(() => document.querySelector('#xm-cabin .xc-vw[data-view=fire]').getAttribute('aria-pressed') === 'true'), vp + ': the Fireplace button moves the camera to the fire');
      await p.click('#xm-cabin .xc-vw[data-view=main]'); await until(p, () => XM.cabin.three().viewName() === 'main' && !XM.cabin.three().busy());

      /* an opened present: its reward again, nothing claimed */
      ok(await press(p, vp, 'gift', 2), vp + ': an opened present (2) can be pressed in the room');
      ok(await until(p, () => /Door 2/.test((document.querySelector('.sl-ev-reveal') || {}).textContent || ''), null, 60000), vp + ': ... and shows its reward again');
      await closeReveal(p);
      ok(await doorsOf(p) === '1,2,3', vp + ': ... nothing new is claimed');

      /* today's present: three taps */
      await p.click('#xm-cabin .xc-vw[data-view=main]'); await settle(p);
      ok(await press(p, vp, 'gift', 5), vp + ': today\'s present can be pressed');
      const t1 = await p.evaluate(() => ({ bar: document.querySelector('#xm-cabin .xc-tugbar').hidden ? '' : document.querySelector('#xm-cabin .xc-tugbar b').textContent, view: XM.cabin.three().viewName(), sfx: XM.lastSfx || '' }));
      ok(t1.bar === 'Shake! 2 more taps to open it' && t1.view === 'gift:5', vp + ': first tap: the camera comes close and it says "' + t1.bar + '"');
      ok(vp === 'phone' ? t1.sfx === '' : t1.sfx === 'shake', vp + ': the shake sound ' + (vp === 'phone' ? 'stays silent with sounds off' : 'plays') + ' (' + (t1.sfx || 'none') + ')');
      ok(await doorsOf(p) === '1,2,3', vp + ': ... nothing claimed yet');
      await settle(p); await shot(p, vp + '-3-first-tap');
      await press(p, vp, 'gift', 5);
      ok(await p.evaluate(() => document.querySelector('#xm-cabin .xc-tugbar b').textContent === 'One more tap!' && document.querySelectorAll('#xm-cabin .xc-pips i.on').length === 2), vp + ': second tap: "One more tap!", two of three marks filled');
      await press(p, vp, 'gift', 5);
      ok(await until(p, () => /Door 5/.test((document.querySelector('.sl-ev-reveal') || {}).textContent || ''), null, 60000), vp + ': third tap: it unwraps and the calendar\'s own reward shows (door 5)');
      ok(await doorsOf(p) === '1,2,3,5', vp + ': door 5 claimed once (the calendar\'s own claim)');
      await shot(p, vp + '-4-reward');
      await closeReveal(p);
      ok(await until(p, () => { const e = document.querySelector('#xm-cabin .xc-pr[data-day="5"]'); return e && /is-claimed/.test(e.className); }, null, 20000), vp + ': afterwards today\'s present is opened');
      await press(p, vp, 'gift', 5);
      ok(await until(p, () => !!document.querySelector('.sl-ev-reveal'), null, 30000) && await doorsOf(p) === '1,2,3,5', vp + ': pressing it again shows the reward again - never a second claim');
      await closeReveal(p);

      /* the countdown's surprise present */
      await p.evaluate(() => { sessionStorage.setItem('sl-cabin-surprise', 'countdown'); window.dispatchEvent(new CustomEvent('sl:cabin-surprise', { detail: { from: 'countdown' } })); });
      ok(await until(p, () => !!document.querySelector('#xm-cabin .xc-pr[data-egg]') && XM.cabin.three().viewName() === 'gift:99', null, 30000), vp + ': the countdown\'s surprise adds one extra present and flies to it');
      ok(await p.evaluate(() => sessionStorage.getItem('sl-cabin-surprise') === null), vp + ': ... the surprise flag is cleared');
      await settle(p); await shot(p, vp + '-5-surprise');
      for (let i = 0; i < 3; i++) { await press(p, vp, 'gift', 99); await p.waitForTimeout(300); }
      ok(await until(p, (k) => !!localStorage.getItem(k), EGG, 30000), vp + ': three taps open it, and it is remembered (' + EGG + ')');
      const eg = await p.evaluate((k) => ({ v: localStorage.getItem(k), found: window.__eggFound || '', reveal: !!document.querySelector('.sl-ev-reveal') }), EGG);
      ok(/^2026-12-05$/.test(eg.v) && eg.found === 'countdown-present', vp + ': ... saved as the day (' + eg.v + ') and SL_EGGS.found("countdown-present") is told');
      ok(!eg.reveal && await doorsOf(p) === '1,2,3,5', vp + ': ... it is only a decoration: no Advent reward, no door claimed');
      ok(await until(p, () => /is-claimed/.test(document.querySelector('#xm-cabin .xc-pr[data-egg]').className), null, 20000), vp + ': ... and it now stays unwrapped');
      await settle(p); await shot(p, vp + '-6-surprise-open');

      /* full screen */
      await p.click('#xm-cabin .xc-full');
      ok(await until(p, () => document.getElementById('xm-cabin').classList.contains('xc-fs') && Math.abs(document.querySelector('#xm-cabin .xc-stage').getBoundingClientRect().width - innerWidth) < 40, null, 10000), vp + ': Full screen makes the room fill the screen');
      await shot(p, vp + '-7-fullscreen');
      await p.click('#xm-cabin .xc-full');
      ok(await until(p, () => !document.getElementById('xm-cabin').classList.contains('xc-fs'), null, 10000), vp + ': ... and the same button goes back');

      /* nothing saved is lost; out again */
      const kept = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), CKEY);
      ok(kept && kept.keepMe === 'x' && kept.done['d1-look'] === 1 && kept.unlocked['orn-bell'] === 1 && kept.deco.topper === 'top-star' && kept.logs === 3, vp + ': the Cabin\'s saved state keeps every field');
      await p.click('#xm-cabin .xc-back');
      ok(await until(p, () => document.getElementById('xm-cabin').hidden && !document.body.classList.contains('xm-cabin-on'), null, 10000), vp + ': "Exit Cabin" leaves the Cabin');
      ok(p.errs.length === 0, vp + ': no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }

    /* a later visit: the surprise present stays opened; Calm / reduced motion: no entrance, still three taps */
    {
      const { ctx, p } = await open(b, 'desktop', { time: new Date('2026-12-07T10:00:00Z'), ctx: { reducedMotion: 'reduce' }, seed: { [EGG]: '2026-12-05' } });
      await p.evaluate(() => { sessionStorage.setItem('sl-cabin-surprise', 'countdown'); XM.cabin.open(false); });
      await p.evaluate(() => XM.cabin.ready());
      ok(await until(p, () => !document.getElementById('xm-cabin').classList.contains('xc-intro') && XM.cabin.three().viewName() !== 'out', null, 30000), 'reduced motion: no entrance animation, straight into the room');
      ok(await until(p, () => { const e = document.querySelector('#xm-cabin .xc-pr[data-egg]'); return e && /is-claimed/.test(e.className); }, null, 20000), 'a later visit: the surprise present is still opened');
      ok(await until(p, () => XM.cabin.three().viewName() === 'gift:99', null, 20000), 'a later visit from the countdown: the camera still goes to it');
      await settle(p);
      await press(p, 'desktop', 'gift', 7);
      ok(await doorsOf(p) === '' && await p.evaluate(() => !document.querySelector('.sl-ev-reveal')), 'reduced motion: still three taps (one tap claims nothing)');
      await press(p, 'desktop', 'gift', 7); await press(p, 'desktop', 'gift', 7);
      const rv = await until(p, () => !!document.querySelector('.sl-ev-reveal'), null, 60000), d7 = await doorsOf(p);
      ok(rv && d7 === '7', 'reduced motion: door 7 claimed once after the third tap (' + d7 + ')');
      if (!rv) console.log(await p.evaluate(() => [document.querySelector('#xm-cabin .xc-tugbar').hidden, document.querySelector('#xm-cabin .xc-tugbar b').textContent, XM.cabin.three().viewName(), !!document.getElementById('sl-ev-adv'), document.body.className].join(' | ')));
      await shot(p, 'calm-third-tap');
      ok(p.errs.length === 0, 'reduced motion: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
