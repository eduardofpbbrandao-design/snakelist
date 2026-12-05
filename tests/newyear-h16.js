// New Year 2026-27, H16 (Dec 2026): the Midnight Observatory - a 3D room (events/observatory.js + three.js from
// species/3d/) with a 2D fallback. Checks: nothing 3D is fetched until the Observatory opens; it opens in 3D where
// WebGL works (markers, picking, bounded camera, Reset view); the lucky charms and the firework maker count only
// during the event (the preview never awards); the 2D room (?ny2d=1) has the same activities; the midnight moment
// plays inside the room; the hat snake: simplified in the header, the readable HAPPY NEW YEAR! hat on the card.
// Run: python3 build-site.py, then  node tests/newyear-h16.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };

async function open(b, o) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 860 }, timezoneId: 'Europe/Lisbon' }, o.ctx || {}));
  const p = await ctx.newPage(); p.errs = []; p.reqs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    p.reqs.push(u.pathname);
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    localStorage.setItem('sl-art-preview-newyear', '1');
  });
  await p.clock.install({ time: o.time });
  await p.goto(HOST + 'index.html?preview=events&christmas' + (o.q || ''), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time && SL_EVENTS.time.trusted(), null, { timeout: 40000 });
  await p.waitForFunction(() => SL_EVENTS.newYear && document.querySelector('.sl-ny-card .ny-c'), null, { timeout: 30000 });
  await p.clock.runFor(1200);
  return { ctx, p };
}
async function openRoom(p) {
  await p.evaluate(() => SL_EVENTS.newYear.openLounge());
  await p.waitForFunction(() => window.SL_EVENTS.lounge && SL_EVENTS.lounge.ready(), null, { timeout: 90000 });
  await p.evaluate(() => document.querySelector('#sl-lounge .nl-stage').scrollIntoView({ block: 'center' }));
  await p.clock.runFor(400);
}
const stats = (p) => p.evaluate(() => { const v = SL_EVENTS.seasonal; const c = v.nyCharms ? Object.keys(v.nyCharms()).length : -1; return { charms: c, fw: v.nyNoted ? v.nyNoted('fw') : null }; });

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    /* ---------------- 1. lazy, 3D, markers, picking, camera ---------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z') });
      ok(!p.reqs.some((u) => /observatory\.js|three\.module/.test(u)), 'nothing 3D is fetched before the Observatory opens');
      // branding: the header snake wears the simplified hat, the card the big readable one
      const br = await p.evaluate(() => {
        const hs = document.querySelector('.sl-header .sl-title svg.snake-s'), cs = document.querySelector('.sl-ny-card .ny-c-mark svg');
        const w = cs && cs.querySelector('text') ? [...cs.querySelectorAll('text')].map((t) => t.textContent).join(' ') : '';
        const tb = cs && cs.querySelector('text:last-of-type') ? cs.querySelectorAll('text')[2].getBoundingClientRect() : null;
        return { hw: hs ? getComputedStyle(hs).getPropertyValue('--sl-ph-w').trim() || '0' : null, words: w, yearPx: tb ? Math.round(tb.height) : 0 };
      });
      ok(br.hw === '0', 'header: the party hat is the simplified one (no tiny lettering)');
      ok(br.words === 'HAPPY NEW YEAR!' && br.yearPx >= 9, 'card: the snake\'s big hat says HAPPY NEW YEAR! at a readable size (YEAR! ' + br.yearPx + 'px tall)');
      await openRoom(p);
      const mode = await p.evaluate(() => SL_EVENTS.lounge.mode());
      ok(mode === '3d', 'with WebGL the Observatory is the 3D room (' + mode + ')');
      ok(p.reqs.some((u) => /events\/observatory\.js/.test(u)) && p.reqs.some((u) => /three\.module\.min\.js/.test(u)), '... observatory.js and three.js were fetched only now');
      await p.clock.runFor(800); await sleep(200);
      const mk = await p.evaluate(() => [...document.querySelectorAll('#sl-lounge .nl-mk')].filter((m) => m.style.visibility !== 'hidden' && +m.style.opacity > 0).map((m) => m.dataset.hot));
      ok(mk.includes('clock') && mk.includes('telescope'), 'markers float over the things you can use (' + mk.join() + ')');
      const pk = await p.evaluate(() => { const o = SL_EVENTS.lounge.obs(), r = o.canvas.getBoundingClientRect(), m = o.markers().filter((x) => x.id === 'clock')[0]; return o.pick(r.left + m.x, r.top + m.y); });
      ok(pk && pk.hot === 'clock', 'picking at the clock\'s marker finds the clock (' + JSON.stringify(pk) + ')');
      const st = await p.evaluate(() => SL_EVENTS.lounge.obs().stats());
      ok(st.calls > 0 && st.calls < 400 && st.tris < 400000, 'a light scene: ' + st.calls + ' draw calls, ' + st.tris + ' triangles');
      await shot(p, 'h16-3d-front');
      await p.focus('#sl-lounge .nl-stage');
      for (let k = 0; k < 30; k++) await p.keyboard.press('ArrowLeft');
      for (let k = 0; k < 12; k++) await p.keyboard.press('-');
      await p.clock.runFor(1500); await sleep(100);
      const v = await p.evaluate(() => SL_EVENTS.lounge.view());
      ok(Math.abs(v.yaw) <= 2.2001 && v.dist <= 6.1001 && v.moved, 'the camera is bounded (yaw ' + v.yaw.toFixed(2) + ', distance ' + v.dist.toFixed(2) + ')');
      ok(await p.evaluate(() => !document.querySelector('#sl-lounge .nl-reset').hidden), '"Reset view" shows once you have moved');
      await shot(p, 'h16-3d-turned');
      await p.click('#sl-lounge .nl-reset'); await p.clock.runFor(1500); await sleep(100);
      const v2 = await p.evaluate(() => SL_EVENTS.lounge.view());
      ok(!v2.moved && Math.abs(v2.yaw) < .01, 'Reset view goes back to the start');
      // full screen: the button stays in the same corner, the scene fills the screen
      const pos = () => p.evaluate(() => { const s = document.querySelector('#sl-lounge .nl-stage').getBoundingClientRect(), f = document.querySelector('#sl-lounge .nl-fs').getBoundingClientRect(); return [Math.round(s.right - f.right), Math.round(f.top - s.top)].join(); });
      const p0 = await pos(); await p.click('#sl-lounge .nl-fs'); await p.clock.runFor(600); await sleep(200);
      const fsz = await p.evaluate(() => { const c = SL_EVENTS.lounge.obs().canvas.getBoundingClientRect(); return { w: Math.round(c.width), h: Math.round(c.height) }; });
      ok((await pos()) === p0 && fsz.w >= 1260 && fsz.h > 500, 'full screen: the exit is in the same place and the room fills the screen (' + fsz.w + 'x' + fsz.h + ')');
      await shot(p, 'h16-3d-full');
      await p.keyboard.press('Escape'); await p.clock.runFor(300);
      ok(p.errs.length === 0, '3D: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ---------------- 2. charms and the firework maker: counted only during the event ---------------- */
    for (const [when, live] of [['2026-12-20T18:00:00Z', false], ['2026-12-31T20:00:00Z', true]]) {
      const { ctx, p } = await open(b, { time: new Date(when) });
      await openRoom(p);
      await p.evaluate(() => { SL_EVENTS.lounge.collect('c1'); SL_EVENTS.lounge.collect('c4'); }); await p.clock.runFor(400);
      const pill = await p.evaluate(() => document.querySelector('#sl-lounge [data-charmn]').textContent);
      ok(/2 of 7/.test(pill), (live ? 'event' : 'preview') + ': found charms show on the counter (' + pill + ')');
      await p.click('#sl-lounge .nl-acts [data-act="fwmaker"]'); await sleep(150);
      ok(await p.evaluate(() => document.querySelectorAll('#nl-fwm .nl-opt[data-shape]').length >= 5 && document.querySelectorAll('#nl-fwm .nl-opt[data-colour]').length >= 4), 'the firework maker offers shapes and colours');
      await p.click('#nl-fwm .nl-opt[data-shape="serpent"]'); await p.click('#nl-fwm .nl-opt[data-colour]:nth-child(3)');
      if (!live) await shot(p, 'h16-fwmaker');
      await p.click('#nl-fwm [data-launch]'); await p.clock.runFor(1500); await sleep(100);
      const s = await stats(p);
      if (live) ok(s.charms === 2 && s.fw === true, 'during the event: 2 charms and the firework are recorded (' + JSON.stringify(s) + ')');
      else ok(s.charms === 0 && !s.fw, 'preview before the event: nothing is recorded or awarded (' + JSON.stringify(s) + ')');
      await p.click('#sl-lounge .nl-acts [data-act="charms"]'); await sleep(150);
      ok(await p.evaluate(() => document.querySelectorAll('#nl-charms .nl-cgrid li.is-found').length === 2 && document.querySelectorAll('#nl-charms .nl-cgrid li').length === 7), 'the charms panel lists 7, two found');
      if (live) await shot(p, 'h16-charms');
      ok(p.errs.length === 0, 'charms / maker: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ---------------- 3. the 2D room (no WebGL) has the same things ---------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z'), q: '&ny2d=1' });
      await openRoom(p);
      const d = await p.evaluate(() => ({ mode: SL_EVENTS.lounge.mode(), charms: document.querySelectorAll('#sl-lounge .nl-charm').length, fwm: !!document.querySelector('#sl-lounge .nl-hot[data-hot="fwmaker"]'), canvas3d: !!document.querySelector('#sl-lounge .nl-scene > canvas') }));
      ok(d.mode === '2d' && d.charms === 7 && d.fwm && !d.canvas3d, 'without WebGL: the 2D room, with the 7 charms and the firework workshop ' + JSON.stringify(d));
      ok(!p.reqs.some((u) => /observatory\.js|three\.module/.test(u)), '... and no 3D files are fetched');
      await p.click('#sl-lounge .nl-charm[data-charm="c3"]', { force: true }); await p.clock.runFor(300);
      ok(await p.evaluate(() => document.querySelector('#sl-lounge .nl-charm[data-charm="c3"]').classList.contains('is-found')), 'a charm in the 2D room can be found');
      await shot(p, 'h16-2d');
      ok(p.errs.length === 0, '2D: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ---------------- 4. the midnight moment plays in the room (once; replay never awards) ---------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T23:58:00Z') });
      await p.clock.pauseAt(new Date('2026-12-31T23:58:30Z'));
      await p.clock.runFor(1500);
      const toPrep = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display() - 100000);
      await p.clock.fastForward(Math.max(0, Math.round(toPrep))); await p.clock.runFor(600);
      await p.waitForFunction(() => window.SL_EVENTS.lounge && SL_EVENTS.lounge.obs(), null, { timeout: 90000 });
      ok(true, 'two minutes before midnight the room is made in advance (hidden)');
      const toZero = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display());
      await p.clock.fastForward(Math.max(0, Math.round(toZero) - 600)); await p.clock.runFor(1600);
      await p.waitForFunction(() => document.querySelector('.sl-ny-cel.is-3d-on'), null, { timeout: 30000 });
      await p.clock.runFor(2500); await sleep(200);
      const c = await p.evaluate(() => ({ cel: document.querySelectorAll('.sl-ny-cel').length, canvas: !!document.querySelector('.sl-ny-cel .ny-win-3d canvas'), tag: !!document.querySelector('.sl-ny-cel .ny-cel-tag'), back: document.querySelector('.sl-ny-cel [data-x]').textContent }));
      ok(c.cel === 1 && c.canvas && !c.tag, 'midnight: one celebration, inside the 3D Observatory (live: no Preview tag)');
      await shot(p, 'h16-midnight-3d');
      await p.click('.sl-ny-cel [data-x]'); await p.clock.runFor(600);
      ok(await p.evaluate(() => !document.querySelector('.sl-ny-cel') && !document.querySelector('.ny-win-3d canvas')), 'skipping gives the room back');
      await p.clock.runFor(5000);
      ok(await p.evaluate(() => !document.querySelector('.sl-ny-cel')), 'no second celebration');
      ok(p.errs.length === 0, 'midnight: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
