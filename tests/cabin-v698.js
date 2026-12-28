// v6.98 (8 Dec 2026): the Christmas Cabin's entrance no longer stops halfway, and slow devices get the simple Cabin.
// Root cause (docs/quality/cabin.md): shaders were compiled DURING the walk in - on its first frame, again at the door
// (the outdoor lights were hidden, which changes every lit shader) and again when the automatic quality step turned the
// shadows off. Now cabin3d.js prepare() makes everything ready behind "Lighting the fire..." first.
// Checks (headless Chromium, software WebGL):
//  - the 3D room (forced on) prepares before the entrance: no shader program is compiled from the first entrance frame
//    to the room, the outdoor lights stay in the scene (same light count outside and inside), the camera keeps moving;
//  - today's present follows the (faked) date: on 12 Dec the highlighted present is day 12, with its sparkles;
//  - a software renderer (no graphics card) gets the simple 2D Cabin straight away, with "Try 3D"; the choice is
//    remembered (no three.js download next time) and "Try 3D" brings the 3D room back;
//  - in the simple Cabin today's present still opens with the calendar's own claim, once, and stays opened after a reload.
// Run: python3 tools/build-christmas.py, then  node tests/cabin-v698.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const DAY = 864e5, T0 = Date.parse('2026-12-01T00:00:00Z');
const AKEY = 'sl-ev-advent:xmas2026:local', CKEY = 'sl-xmas-cabin-state';
const door = (d) => ({ at: T0 + (d - 1) * DAY + 5e6, via: 'day', run: d, ahead: 0, bonus: false });

async function open(b, o) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 800 } }, o.ctx || {}));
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
    if (a.q != null) window.XM_CABIN_QUALITY = a.q;
    if (a.force) window.XM_CABIN_3D = 1;
    window.XM_CABIN_STEP = 150;
    ['sl-intro-seen', 'sl-intro-done', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-clip-at', String(Date.now())); localStorage.setItem('sl-sounds', 'off');
    if (a.seed && !sessionStorage.getItem('seeded')) { Object.keys(a.seed).forEach((k) => localStorage.setItem(k, a.seed[k])); sessionStorage.setItem('seeded', '1'); }
  }, { seed: o.seed || null, q: o.q, force: !!o.force });
  await p.clock.install({ time: o.time }); await p.clock.resume();
  const load = async () => {
    for (let i = 0; i < 3; i++) { try { await p.goto(HOST + 'index.html?preview=events&christmas', { waitUntil: 'load', timeout: 120000 }); break; } catch (e) { if (i === 2 || !/ERR_ABORTED|interrupted/.test(e.message)) throw e; await p.waitForTimeout(1500); } }
    await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent && SL_EVENTS.time.trusted() && window.XM && XM.cabin && document.getElementById('tab-cabin'), null, { timeout: 60000 });
  };
  await load(); p.reload2 = load;
  return { ctx, p };
}
const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms || 90000, polling: 250 }).then(() => true, () => false);
const doorsOf = (p) => p.evaluate((k) => Object.keys((JSON.parse(localStorage.getItem(k) || '{}').doors) || {}).map(Number).sort((a, b) => a - b).join(','), AKEY);

(async () => {
  const b = await chromium.launch();
  try {
    /* 1. the 3D entrance: everything ready before it starts, nothing compiled on the way in */
    {
      const doors = {}; for (let d = 1; d <= 3; d++) doors[d] = door(d);
      const { ctx, p } = await open(b, { time: new Date('2026-12-12T10:00:00Z'), q: 0, seed: { [AKEY]: JSON.stringify({ doors, earned: 1, earnedUsed: 0, subUsed: 0 }) } });
      await p.evaluate(() => {
        const R = window.__rec = [];
        (function loop() { const g = XM.cabin.three && XM.cabin.three(); if (g) { const s = g.stats(), c = g.camera(); R.push({ intro: document.getElementById('xm-cabin').classList.contains('xc-intro'), wait: document.getElementById('xm-cabin').classList.contains('xc-3d-wait'), pr: s.programs, z: c.p[2], inside: c.inside }); } if (R.length < 5000) requestAnimationFrame(loop); })();
        XM.cabin.open(true);
      });
      ok(await p.evaluate(() => XM.cabin.ready().then(() => true, () => false)), '3D: the room loads and prepares');
      const prep = await p.evaluate(() => XM.cabin.three().prepared());
      ok(prep && prep.compileMs >= 0 && prep.lite === false, '3D: prepare() ran before the entrance (' + JSON.stringify(prep && { compileMs: prep.compileMs, ms: prep.ms, level: prep.level }) + ')');
      ok(await until(p, () => !document.getElementById('xm-cabin').classList.contains('xc-intro') && XM.cabin.three().viewName() === 'main' && !XM.cabin.three().busy(), null, 240000), '3D: the entrance plays to the end, into the room');
      const R = await p.evaluate(() => window.__rec);
      const ent = R.filter((r) => r.intro && !r.wait);
      const prs = [...new Set(ent.map((r) => r.pr))];
      ok(ent.length >= 5 && prs.length === 1, '3D: no shader compiled during the entrance (programs ' + prs.join(' -> ') + ' over ' + ent.length + ' frames)');
      // (the path's last bend may settle a few cm back into the room's view; a stop is the same place for many frames
      // in the middle of the walk)
      const zs = ent.map((r) => r.z); let back = 0, still = 0, run = 0; for (let i = 1; i < zs.length; i++) { if (zs[i] > zs[i - 1] + .25) back++; if (zs[i] === zs[i - 1] && zs[i] > 4) { run++; still = Math.max(still, run); } else run = 0; }
      ok(zs[0] > 15 && zs[zs.length - 1] < 4.5 && back === 0 && still <= 2, '3D: the camera goes from outside (z ' + zs[0] + ') to the room (z ' + zs[zs.length - 1] + ') without stopping or going back (z: ' + zs.map((z) => z.toFixed(1)).join(' ') + ')');
      const lights = await p.evaluate(() => { const sc = XM.cabin.three().scene(); let n = 0, dark = 0; sc.traverseVisible((o) => { if (o.isLight) { n++; if (!o.intensity) dark++; } }); return { n, dark }; });
      // (v7.02) the outdoor lights are no longer separate lights kept at 0 indoors: the same lights play both parts (fire /
      // tree / fill inside, lantern / windows outside). What matters is unchanged: the SAME number of lights outside and
      // inside (so no shader rebuilds at the door), and now no wasted dark lights inside.
      const lightsOut = await p.evaluate(async () => { const g = XM.cabin.three(); await g.view('out', { instant: true }); const sc = g.scene(); let n = 0; sc.traverseVisible((o) => { if (o.isLight) n++; }); await g.view('main', { instant: true }); return n; });
      ok(lights.n === lightsOut && lights.dark === 0, '3D: the same lights outside and inside, none wasted (' + lightsOut + ' outside, ' + lights.n + ' inside, ' + lights.dark + ' dark inside)');
      const hero = await p.evaluate(() => { const e = document.querySelector('#xm-cabin .xc-pr.is-hero'); return e ? +e.getAttribute('data-day') : 0; });
      ok(hero === 12, '3D: with the date faked to 12 Dec, today\'s highlighted present is day 12 (' + hero + ')');
      const sp = await p.evaluate(() => { let v = false; XM.cabin.three().scene().traverse((o) => { if (o.isPoints && o.material.uniforms && o.material.uniforms.t && o.geometry.attributes.ph && o.geometry.attributes.position.count === 22) v = o.visible; }); return v; });
      ok(sp, '3D: today\'s present has its rising sparkles');
      const q = await p.evaluate(() => XM.cabin.three().quality());
      ok(q && q.level === 0 && typeof q.pixelRatio === 'number', '3D: quality API (' + JSON.stringify({ level: q.level, pr: q.pixelRatio, shadows: q.shadows }) + ')');
      ok(p.errs.length === 0, '3D: no page errors ' + p.errs.slice(0, 2).join(' | '));
      await ctx.close();
    }

    /* 2. a software renderer: the simple Cabin straight away, remembered, "Try 3D" */
    {
      const doors = {}; for (let d = 1; d <= 3; d++) doors[d] = door(d);
      const { ctx, p } = await open(b, { time: new Date('2026-12-05T10:00:00Z'), seed: { [AKEY]: JSON.stringify({ doors, earned: 1, earnedUsed: 0, subUsed: 0 }), [CKEY]: JSON.stringify({ logs: 3, done: {}, opened: {}, unlocked: {}, deco: {}, orns: [], keepMe: 'x' }) } });
      const gpu = await p.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'); const x = c && c.getExtension('WEBGL_debug_renderer_info'); return x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; });
      await p.evaluate(() => XM.cabin.open(true));
      ok(await until(p, () => { const r = document.getElementById('xm-cabin'); return r && !r.classList.contains('xc-3d') && !r.querySelector('.xc-lite').hidden; }, null, 120000), 'lite: software WebGL (' + String(gpu).slice(0, 40) + '...) -> the simple Cabin with its note');
      const m = await p.evaluate(() => ({ prs: document.querySelectorAll('#xm-cabin .xc-pr').length, pic: !!document.querySelector('#xm-cabin .xc-pic[src]'), canvas: !!document.querySelector('#xm-cabin .xc-gl canvas'), saved: localStorage.getItem('sl-cabin-lite'), txt: document.querySelector('#xm-cabin .xc-lite').textContent }));
      ok(m.prs === 24 && m.pic && !m.canvas, 'lite: the 2D room with all 24 presents, no 3D canvas left (' + m.prs + ')');
      ok(m.saved === '1' && /Try 3D/.test(m.txt), 'lite: remembered ("sl-cabin-lite"), with a "Try 3D" button');
      // open today's present in the simple Cabin: the calendar's own claim, once
      await p.evaluate(() => { const e = document.querySelector('#xm-cabin .xc-pr[data-day="5"]'); e.scrollIntoView({ block: 'center' }); });
      await p.click('#xm-cabin .xc-pr[data-day="5"]');
      await until(p, () => !!document.querySelector('#xm-cabin .xc-open-now, .sl-ev-reveal'), null, 15000);
      const btn = await p.$('#xm-cabin .xc-open-now'); if (btn) await btn.click();
      ok(await until(p, () => /Door 5/.test((document.querySelector('.sl-ev-reveal') || {}).textContent || ''), null, 60000), 'lite: today\'s present opens and shows the calendar\'s reward');
      ok(await doorsOf(p) === '1,2,3,5', 'lite: door 5 claimed once');
      const sk = await p.$('.sl-ev-reveal [data-skipanim]'); if (sk) await sk.click().catch(() => {});
      await p.click('.sl-ev-reveal [data-close]', { timeout: 10000 }).catch(() => {});
      // reload: straight to the simple Cabin (no three.js download), the present stays opened, the Cabin state is intact
      p.reqs.length = 0;
      await p.reload2();
      await p.evaluate(() => XM.cabin.open(true));
      ok(await until(p, () => { const r = document.getElementById('xm-cabin'); return r && !r.querySelector('.xc-lite').hidden && !!r.querySelector('.xc-pr[data-day="5"]'); }, null, 60000), 'lite: after a reload the simple Cabin opens again by itself');
      ok(!p.reqs.some((u) => /three\.module|cabin3d\.js/.test(u)), 'lite: ... without downloading the 3D code');
      ok(await doorsOf(p) === '1,2,3,5' && await p.evaluate(() => /is-claimed/.test(document.querySelector('#xm-cabin .xc-pr[data-day="5"]').className)), 'lite: ... and present 5 is still opened (progress kept)');
      ok(await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).keepMe === 'x', CKEY), 'lite: the Cabin\'s saved state keeps every field');
      // Try 3D
      await p.click('#xm-cabin .xc-lite-go');
      ok(await until(p, () => !!(XM.cabin.three && XM.cabin.three()) && document.getElementById('xm-cabin').classList.contains('xc-3d') && !!document.querySelector('#xm-cabin .xc-gl canvas'), null, 240000), 'lite: "Try 3D" brings the 3D room back');
      ok(await p.evaluate(() => localStorage.getItem('sl-cabin-lite')) === null, 'lite: ... and forgets the simple choice');
      ok(p.errs.length === 0, 'lite: no page errors ' + p.errs.slice(0, 2).join(' | '));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
