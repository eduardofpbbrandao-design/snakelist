// New Year 2026-27, NY-rows (8 Dec 2026): the Midnight Observatory redesigned - a moonlit terrace in a stylized 3D
// look (events/ny-world.js + three.js from species/3d/, events/lounge.js, events/ny-observatory.css), with a still
// picture of it where WebGL is missing. Checks: nothing 3D is fetched until it opens; the entrance plays once per visit
// (Skip intro; none with reduced motion); four viewpoints with smooth moves; look-around is bounded; the countdown
// (days/hours/minutes/seconds to midnight in Lisbon) is never negative and says HAPPY NEW YEAR 2027! at zero; the golden
// snake hunt and the ID challenge count only during the event (the preview never records or awards); the ten medals
// each have their own art; the midnight moment plays in the 3D world; phone layout; the hat snake (simplified in the
// header, the readable HAPPY NEW YEAR! hat on the card). Supersedes tests/newyear-h16.js (the old 3D room).
// Run: python3 build-site.py, then  node tests/newyear-observatory.js [screenshot-dir]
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
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss()); p.on('crash', () => console.log('   (the page crashed - out of memory on this machine?)'));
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
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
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
  await p.evaluate(() => document.querySelector('#sl-lounge .nw-stage').scrollIntoView({ block: 'center' }));
  await p.clock.runFor(400);
}
const vis = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('sl-ev-visits') || '{}'));
const earned = (p) => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('sl-ev-ach') || '{}')).filter((k) => /^n-/.test(k)));
const cdText = (p) => p.evaluate(() => [...document.querySelectorAll('#sl-lounge .nw-cd .nw-cc')].map((c) => c.textContent).join('|') || document.querySelector('#sl-lounge .nw-cd').textContent);

(async () => {
  const L = () => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  let b = await L();
  const FROM = +process.env.FROM || 1;   // FROM=3 node tests/newyear-observatory.js runs parts 3 onwards
  // (a fresh browser for each part: a long software-WebGL run on a busy machine stays light)
  const fresh = async () => { await b.close().catch(() => {}); b = await L(); };
  try {
    /* ---------------- 1. lazy, the entrance, viewpoints, bounded look, pins, picking ---------------- */
    if (FROM <= 1) {
      const { ctx, p } = await open(b, { time: new Date('2026-12-28T15:00:00Z') });
      ok(!p.reqs.some((u) => /ny-world\.js|three\.module/.test(u)), 'nothing 3D is fetched before the Observatory opens');
      const br = await p.evaluate(() => {
        const hs = document.querySelector('.sl-header .sl-title svg.snake-s'), cs = document.querySelector('.sl-ny-card .ny-c-mark svg');
        const w = cs && cs.querySelector('text') ? [...cs.querySelectorAll('text')].map((t) => t.textContent).join(' ') : '';
        const tb = cs && cs.querySelectorAll('text')[2] ? cs.querySelectorAll('text')[2].getBoundingClientRect() : null;
        return { hw: hs ? getComputedStyle(hs).getPropertyValue('--sl-ph-w').trim() || '0' : null, words: w, yearPx: tb ? Math.round(tb.height) : 0 };
      });
      ok(br.hw === '0', 'header: the party hat is the simplified one (no tiny lettering)');
      ok(br.words === 'HAPPY NEW YEAR!' && br.yearPx >= 9, 'card: the snake\'s big hat says HAPPY NEW YEAR! at a readable size (YEAR! ' + br.yearPx + 'px tall)');
      await openRoom(p);
      ok(await p.evaluate(() => SL_EVENTS.lounge.mode()) === '3d', 'with WebGL the Observatory is the 3D terrace');
      ok(p.reqs.some((u) => /events\/ny-world\.js/.test(u)) && p.reqs.some((u) => /three\.module\.min\.js/.test(u)) && !p.reqs.some((u) => /events\/observatory\.js/.test(u)), '... ny-world.js and three.js were fetched only now (the old room is gone)');
      // the entrance: plays the first time in a visit, HUD hidden, Skip intro works
      const i0 = await p.evaluate(() => ({ intro: SL_EVENTS.lounge.obs().inIntro(), cls: document.getElementById('sl-lounge').classList.contains('nw-intro'), skip: getComputedStyle(document.querySelector('#sl-lounge .nw-skip')).display !== 'none' }));
      ok(i0.intro && i0.cls && i0.skip, 'the entrance plays the first time (Skip intro shows) ' + JSON.stringify(i0));
      await p.clock.runFor(2500); await shot(p, 'obs-intro');
      await p.click('#sl-lounge .nw-skip'); await p.clock.runFor(400);
      ok(await p.evaluate(() => !SL_EVENTS.lounge.obs().inIntro() && !document.getElementById('sl-lounge').classList.contains('nw-intro')), 'Skip intro goes straight to the clock');
      const cd = await cdText(p);
      ok(/^3days\|08hours\|\d{2}min\|\d{2}sec$/.test(cd), 'countdown: days, hours, minutes, seconds to midnight in Lisbon (' + cd + ')');
      const st = await p.evaluate(() => SL_EVENTS.lounge.obs().stats());
      ok(st.calls > 0 && st.calls < 500 && st.tris < 900000, 'a light scene: ' + st.calls + ' draw calls, ' + st.tris + ' triangles');
      await p.clock.runFor(800); await sleep(100);
      const pins = await p.evaluate(() => [...document.querySelectorAll('#sl-lounge .nw-pin.on')].map((m) => m.dataset.pin));
      ok(pins.includes('telescope'), 'pins float over the things you can use (' + pins.join() + ')');
      const pk = await p.evaluate(() => { const o = SL_EVENTS.lounge.obs(), r = o.canvas.getBoundingClientRect(), m = o.markers().filter((x) => x.id === 'telescope')[0]; return o.pick(r.left + m.x, r.top + m.y); });
      ok(pk && pk.hot === 'telescope', 'picking at the telescope\'s pin finds the telescope (' + JSON.stringify(pk) + ')');
      await shot(p, 'obs-clock');
      for (const v of ['valley', 'telescope', 'pavilion', 'clock']) {
        await p.click('#sl-lounge [data-go="' + v + '"]');
        await p.clock.runFor(300);
        const mid = await p.evaluate(() => SL_EVENTS.lounge.view().moving);
        await p.clock.runFor(3500);
        const w = await p.evaluate(() => SL_EVENTS.lounge.view());
        const h3 = await p.textContent('#sl-lounge .nw-card h3');
        ok(mid && w.id === v && !w.moving && /\S/.test(h3), 'viewpoint ' + v + ': a smooth move, then its card (' + h3 + ')');
        if (v !== 'clock') await shot(p, 'obs-' + v);
      }
      await p.focus('#sl-lounge .nw-stage');
      for (let k = 0; k < 40; k++) await p.keyboard.press('ArrowLeft');
      for (let k = 0; k < 20; k++) await p.keyboard.press('ArrowUp');
      await p.clock.runFor(1500);
      const lv = await p.evaluate(() => SL_EVENTS.lounge.view());
      ok(Math.abs(lv.yaw) > .3 && Math.abs(lv.yaw) <= .6001 && lv.pitch <= .3001, 'look-around turns, but only so far (yaw ' + lv.yaw + ', pitch ' + lv.pitch + ')');
      ok(await p.evaluate(() => !document.querySelector('#sl-lounge [title]')), 'no hover title tooltips');
      ok(await p.evaluate(() => !document.querySelector('.sl-ev-dlg')), 'nothing popped up by itself');
      // a firework from the valley card
      await p.click('#sl-lounge [data-go="valley"]'); await p.clock.runFor(3500);
      await p.evaluate(() => SL_EVENTS.lounge.obs().setShow(false)); await p.clock.runFor(4000);
      const f0 = await p.evaluate(() => SL_EVENTS.lounge.obs().fireworks());
      await p.click('#sl-lounge .nw-card [data-x="launch"]'); await p.clock.runFor(2200);
      const f1 = await p.evaluate(() => SL_EVENTS.lounge.obs().fireworks());
      ok(f1 > f0, 'Launch a firework sends one up, even with the automatic show off (' + f0 + ' -> ' + f1 + ' sparks)');
      // closing pauses rendering
      await p.click('#tab-guide'); await p.clock.runFor(300);
      ok(await p.evaluate(() => document.getElementById('sl-lounge').hidden && SL_EVENTS.lounge.obs().paused()), 'another tab closes the Observatory and pauses the 3D world');
      // the entrance is once per visit
      await p.click('#tab-lounge'); await p.clock.runFor(500);
      ok(await p.evaluate(() => !SL_EVENTS.lounge.obs().inIntro()), 'the entrance does not play a second time in the same visit');
      ok(p.errs.length === 0, '3D: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ---------------- 2. activities count only during the event ---------------- */
    if (FROM <= 2) for (const [when, live] of [['2026-12-20T18:00:00Z', false], ['2026-12-31T20:00:00Z', true]]) {
      await fresh();
      const { ctx, p } = await open(b, { time: new Date(when) });
      await p.evaluate(() => sessionStorage.setItem('sl-ny-intro', '1'));
      await openRoom(p);
      const tag = live ? 'event' : 'preview';
      // two golden snakes: one tapped in the world, one through the API
      await p.evaluate(() => document.querySelector('#sl-lounge .nw-stage').scrollIntoView({ block: 'start' })); await p.clock.runFor(300);
      const pt = await p.evaluate(() => { const o = SL_EVENTS.lounge.obs(), { camera, THREE } = o._dbg, h = o.hidden.filter((x) => x.id === 'c4')[0].p; const v = new THREE.Vector3(h[0], h[1] + .1, h[2]).project(camera); const r = o.canvas.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; });
      await p.mouse.click(pt.x, pt.y); await p.clock.runFor(400);
      await p.evaluate(() => SL_EVENTS.lounge.collect('c1')); await p.clock.runFor(300);
      const f = await p.evaluate(() => SL_EVENTS.lounge.found());
      ok(f.c4 && f.c1, tag + ': tapping a golden snake in the world finds it (' + JSON.stringify(f) + ')');
      ok(/2 \/ 6/.test(await p.textContent('#sl-lounge .nw-hunt-chip')), tag + ': the hunt chip counts 2 / 6');
      ok(!(await p.evaluate(() => SL_EVENTS.lounge.collect('c1'))), tag + ': the same snake cannot be found twice');
      // the ID challenge to the end
      await p.evaluate(() => SL_EVENTS.lounge.idChallenge()); await sleep(100);
      const n = await p.evaluate(() => document.querySelectorAll('#ny-id .ny-opt').length);
      const ph = await p.evaluate(() => /url\(/.test(document.querySelector('#ny-id .nw-id-ph span').getAttribute('style')));
      ok(n === 3 && ph, tag + ': the ID challenge shows a real photo and three names');
      for (let k = 0; k < 5; k++) { await p.click('#ny-id .ny-opt'); await p.click('#ny-id [data-next]'); }
      const idDone = await p.textContent('#ny-id .ny-done');
      ok(live ? /counts towards/.test(idDone) : /not recorded/.test(idDone), tag + ': the ID challenge ends with an honest line (' + idDone.slice(0, 90).replace(/\s+/g, ' ') + ')');
      await p.keyboard.press('Escape'); await sleep(100);
      await p.evaluate(() => SL_EVENTS.seasonal.evaluate()); await p.clock.runFor(800);
      const v = await vis(p), e = await earned(p);
      if (live) ok(Object.keys(v.nyCharms || {}).length === 2 && v.nyId && v.nyLounge && e.includes('n-spotter') && e.includes('n-celebrate'), 'during the event: 2 golden snakes, the ID challenge and the visit are recorded; Snake Spotter and Midnight Celebration earned (' + e.join() + ')');
      else ok(!Object.keys(v.nyCharms || {}).length && !v.nyId && !v.nyLounge && e.length === 0, 'preview before the event: nothing is recorded or awarded (' + JSON.stringify(v) + ' / ' + e.join() + ')');
      if (!live) ok(await p.evaluate(() => JSON.parse(sessionStorage.getItem('sl-ny-charms-pv') || '{}').c4 === 1), 'preview finds last only for the visit (sessionStorage)');
      await p.evaluate(() => SL_EVENTS.lounge.hunt()); await sleep(150);
      ok(await p.evaluate(() => document.querySelectorAll('#ny-hunt .nw-hunt li').length === 6 && document.querySelectorAll('#ny-hunt .nw-hunt li.is-f').length === 2), tag + ': the hunt panel lists six hints, two found');
      await p.keyboard.press('Escape'); await sleep(100);
      await p.evaluate(() => SL_EVENTS.lounge.collection()); await sleep(150);
      const col = await p.evaluate(() => ({ n: document.querySelectorAll('#ny-coll .nw-coll li').length, art: new Set([...document.querySelectorAll('#ny-coll .nw-coll svg.ny-badge')].map((s) => s.innerHTML.length)).size, e: document.querySelectorAll('#ny-coll .nw-coll li.is-e').length }));
      ok(col.n === 10 && col.art >= 9, tag + ': the collection shows ten medals with their own art (' + col.art + ' different)');
      ok(live ? col.e >= 2 : col.e === 0, tag + ': medals shown as earned: ' + col.e);
      if (live) await shot(p, 'obs-collection-live');
      await p.keyboard.press('Escape'); await sleep(100);
      ok(p.errs.length === 0, tag + ': no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ---------------- 3. without WebGL: a still picture of the terrace, the same activities, no 3D fetched ---------------- */
    await fresh();
    if (FROM <= 3) {
      const { ctx, p } = await open(b, { time: new Date('2026-12-28T15:00:00Z'), q: '&ny2d=1' });
      await openRoom(p);
      await p.waitForFunction(() => { const i = document.querySelector('#sl-lounge .nw-poster'); return i && i.complete; }, null, { timeout: 15000 }).catch(() => {});
      const d = await p.evaluate(() => { const i = document.querySelector('#sl-lounge .nw-poster'); return { mode: SL_EVENTS.lounge.mode(), img: !!i, ok: !!(i && i.complete && i.naturalWidth > 0), acts: document.querySelectorAll('#sl-lounge .nw-below [data-a]').length, cd: !!document.querySelector('#sl-lounge .nw-cd .nw-cc') }; });
      ok(d.mode === '2d' && d.img && d.ok && d.acts === 4 && d.cd, 'without WebGL: the still picture, the countdown and the four activities ' + JSON.stringify(d));
      ok(!p.reqs.some((u) => /ny-world\.js|three\.module/.test(u)), '... and no 3D files are fetched');
      await shot(p, 'obs-2d');
      ok(p.errs.length === 0, '2D: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ---------------- 4. reduced motion: no entrance ---------------- */
    await fresh();
    if (FROM <= 4) {
      const { ctx, p } = await open(b, { time: new Date('2026-12-28T15:00:00Z'), ctx: { reducedMotion: 'reduce' } });
      await openRoom(p);
      ok(await p.evaluate(() => SL_EVENTS.lounge.mode() === '3d' && !SL_EVENTS.lounge.obs().inIntro() && !document.getElementById('sl-lounge').classList.contains('nw-intro')), 'reduced motion: no entrance, straight to the clock');
      await ctx.close();
    }
    /* ---------------- 5. phone ---------------- */
    await fresh();
    if (FROM <= 5) {
      const { ctx, p } = await open(b, { time: new Date('2026-12-28T15:00:00Z'), ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } });
      await p.evaluate(() => sessionStorage.setItem('sl-ny-intro', '1'));
      await openRoom(p);
      await p.evaluate(() => document.querySelector('#sl-lounge .nw-stage').scrollIntoView({ block: 'start' })); await p.clock.runFor(600);
      const lay = await p.evaluate(() => {
        const s = document.querySelector('#sl-lounge .nw-stage').getBoundingClientRect(), box = (q) => { const e = document.querySelector(q); return e ? e.getBoundingClientRect() : null; };
        const parts = ['.nw-cd', '.nw-card', '.nw-dock', '.nw-top', '.nw-hunt-chip'].map((q) => [q, box('#sl-lounge ' + q)]);
        const inside = parts.every(([, r]) => r && r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1);
        const hit = (a, c) => a && c && a.width && c.width && !(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top);
        const pairs = []; for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (hit(parts[i][1], parts[j][1])) pairs.push(parts[i][0] + '/' + parts[j][0]);
        return { inside, pairs, sw: document.documentElement.scrollWidth, w: innerWidth, h: Math.round(s.height) };
      });
      ok(lay.inside && lay.pairs.length === 0, '390px: the countdown, card, dock, title and hunt chip sit inside the stage without overlapping (' + lay.pairs.join() + ')');
      ok(lay.sw <= lay.w, '390px: no sideways scroll (' + lay.sw + ' / ' + lay.w + ')');
      await shot(p, 'obs-phone');
      ok(p.errs.length === 0, 'phone: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ---------------- 6. the midnight moment in the 3D world; the countdown at zero ---------------- */
    await fresh();
    if (FROM <= 6) {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T23:58:00Z') });
      await p.evaluate(() => sessionStorage.setItem('sl-ny-intro', '1'));
      await p.clock.pauseAt(new Date('2026-12-31T23:58:30Z'));
      await p.clock.runFor(1500);
      const toPrep = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display() - 100000);
      await p.clock.fastForward(Math.max(0, Math.round(toPrep))); await p.clock.runFor(600);
      await p.waitForFunction(() => window.SL_EVENTS.lounge && SL_EVENTS.lounge.obs(), null, { timeout: 90000 });
      ok(true, 'two minutes before midnight the world is made in advance (hidden)');
      const toZero = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display());
      await p.clock.fastForward(Math.max(0, Math.round(toZero) - 600)); await p.clock.runFor(1600);
      await p.waitForFunction(() => document.querySelector('.sl-ny-cel.is-3d-on'), null, { timeout: 30000 });
      await p.clock.runFor(2500); await sleep(200);
      const c = await p.evaluate(() => ({ cel: document.querySelectorAll('.sl-ny-cel').length, canvas: !!document.querySelector('.sl-ny-cel .ny-win-3d canvas'), tag: !!document.querySelector('.sl-ny-cel .ny-cel-tag'), h: (document.querySelector('.sl-ny-cel h2') || {}).textContent }));
      ok(c.cel === 1 && c.canvas && !c.tag && /HAPPY NEW YEAR 2027!/.test(c.h), 'midnight: one celebration, HAPPY NEW YEAR 2027!, inside the 3D world (live: no Preview tag) ' + JSON.stringify(c));
      await shot(p, 'obs-midnight-3d');
      await p.click('.sl-ny-cel [data-x]'); await p.clock.runFor(600);
      ok(await p.evaluate(() => !document.querySelector('.sl-ny-cel') && !document.querySelector('.ny-win-3d canvas')), 'skipping gives the world back');
      await p.evaluate(() => SL_EVENTS.newYear.openLounge()); await p.waitForFunction(() => SL_EVENTS.lounge.ready(), null, { timeout: 60000 }); await p.clock.runFor(600);
      const z = await p.evaluate(() => document.querySelector('#sl-lounge .nw-cd').textContent);
      ok(/HAPPY NEW YEAR 2027!/.test(z) && !/\d\s*(days?|hours|min|sec)/.test(z), 'after midnight the countdown says HAPPY NEW YEAR 2027! (never negative): ' + z);
      await shot(p, 'obs-after-midnight');
      await p.clock.runFor(5000);
      ok(await p.evaluate(() => !document.querySelector('.sl-ny-cel')), 'no second celebration');
      ok(p.errs.length === 0, 'midnight: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ---------------- 7. the preview midnight moment shows the world AT midnight, records nothing ---------------- */
    await fresh();
    if (FROM <= 7) {
      const { ctx, p } = await open(b, { time: new Date('2026-12-28T15:00:00Z') });
      await p.evaluate(() => SL_EVENTS.newYear.celebrate(true));
      await p.waitForFunction(() => document.querySelector('.sl-ny-cel.is-3d-on'), null, { timeout: 60000 });
      await p.clock.runFor(1500);
      const w = await p.evaluate(() => ({ tag: (document.querySelector('.sl-ny-cel .ny-cel-tag') || {}).textContent || '', cd: document.querySelector('#sl-lounge .nw-cd') ? 1 : 0 }));
      ok(/Preview/.test(w.tag), 'the preview midnight moment is labelled Preview (' + w.tag + ')');
      await p.keyboard.press('Escape'); await p.clock.runFor(600);
      const v = await vis(p), e = await earned(p);
      ok(!v.nyLounge && e.length === 0 && !(await p.evaluate(() => localStorage.getItem('sl-ny-midnight-seen:2027'))), 'the preview midnight moment records nothing');
      ok(p.errs.length === 0, 'preview midnight: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
