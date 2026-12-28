// xmas-lights-p24 (25 Dec 2026, docs/quality/xmas-lights-p24.md, row D24-LIGHTS, brief docs/requests/2026-12-24/06-christmas-lights.md)
// The Christmas lights: the cover's pine corners carry real little bulbs on their wire (tools/christmas_art.py) with a small
// soft halo each (christmas/xmas.js halo()), and the app's page has one string of lights in the empty band above its header
// (xmas.js garland()). Checked here:
//  DATES      inside the event (25 Dec, fake clock) the lights are on with no switch; after it (1 Feb 2027 - past both the
//             1 January end and a 6 January decorUntil) nothing of them is there and nothing from christmas/ is loaded
//  OFF        ?christmas=off on 25 Dec: no lights, no christmas/ files
//  MOTION     normal: each halo breathes on its own clock (several different lengths and starts - never in step); reduced
//             motion and the site's calm mode (html.sl-calm): no animation at all; a hidden tab: paused
//  CLICKS     the string, the corners and every halo take no clicks (pointer-events none; elementFromPoint at a bulb finds the page)
//  OVERLAP    no bulb of the string touches any visible control or text of the page (and the string ends >= 3 px above the header),
//             at 320, 390, 768, 1366 and 1920 wide, and after a resize it is redrawn to the header's new width
//  ERRORS     no page errors anywhere
// Run: python3 build-site.py && python3 tools/build-christmas.py; node tools/perf/ghserve.js 9821 . ; then
//   PORT=9821 node tests/xmas-lights-p24.js [shots-dir]
// The pages come from the static server; only the app's server-time probe (?sl-time) is answered here, with a Date header
// that follows the fake clock (as tests/christmas-r4.js does), so the event's own date rule is what is tested.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = +(process.env.PORT || 9821), BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const XMAS = Date.parse('2026-12-25T15:00:00Z'), AFTER = Date.parse('2027-02-01T15:00:00Z');
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: o.vp || { width: 1366, height: 900 }, reducedMotion: o.rm ? 'reduce' : 'no-preference', timezoneId: 'Europe/Lisbon' }, o.ctx || {}));
  const p = await ctx.newPage(); p.errs = []; p.xm = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== BASE) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    // (a fetch() of xmas.js is events/festival-logos.js borrowing only the Santa-hat artwork for the festival logo - it runs none
    // of the decorations; a script, stylesheet or picture from christmas/ is what would mean the decorations loaded)
    if (u.pathname.startsWith('/christmas/') && r.request().resourceType() !== 'fetch') p.xm.push(u.pathname);
    return r.continue();
  });
  await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  await p.clock.install({ time: o.time || XMAS });
  await p.goto(BASE + 'index.html' + (o.query || ''), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time && SL_EVENTS.time.trusted(), null, { timeout: 60000 }).catch(() => {});
  await sleep(700);
  return { ctx, p };
}

// every bulb of the string, every visible control / text box near the top of the page, the header's top
function layout(p) {
  return p.evaluate(() => {
    const g = document.querySelector('.xm-garland'), head = document.querySelector('.sl-body > .sl-header');
    if (!g || !head) return null;
    const svg = g.querySelector('svg'), bulbs = [...svg.querySelectorAll('g')].map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom }));
    const hr = head.getBoundingClientRect();
    const SEL = 'button, a[href], input, select, textarea, summary, label, [role="button"], [role="tab"], h1, h2, h3, p, .sl-titletext, img, svg:not(.xm-garland svg)';
    const ctl = [...document.querySelectorAll(SEL)].filter((e) => !e.closest('.xm-garland') && !e.closest('#sl-hero') && !e.closest('#intro') && !e.closest('[hidden]')).map((e) => {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return null;
      if (r.bottom < hr.top - 60 || r.top > hr.top + 140) return null;
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, n: e.tagName + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '') };
    }).filter(Boolean);
    return { bulbs, ctl, headTop: hr.top, headW: Math.round(hr.width), svgW: +svg.getAttribute('width'), pe: getComputedStyle(g).pointerEvents, svgPe: getComputedStyle(svg).pointerEvents };
  });
}
const cross = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  /* ---------------- DATES: on during the event, by itself ---------------- */
  {
    const { ctx, p } = await open(b, { time: XMAS });
    const r = await p.evaluate(() => {
      const hs = [...document.querySelectorAll('#sl-hero .xm-corner .xm-bulb')], gb = [...document.querySelectorAll('.xm-garland .xm-bulb')];
      const an = (e) => { const cs = getComputedStyle(e); return { n: cs.animationName, d: cs.animationDuration, dl: cs.animationDelay, pe: cs.pointerEvents }; };
      return { live: !!(window.XM && XM.live), corner: hs.length, kinds: [...new Set(hs.map((e) => e.className.match(/xm-k\d/)[0]))].length, behind: hs.filter((e) => e.classList.contains('xm-behind')).length,
        garland: gb.length, anim: hs.concat(gb).map(an), cornerPe: getComputedStyle(document.querySelector('#sl-hero > .xm-deco')).pointerEvents };
    });
    ok(r.live, 'DATES: 25 December - the decorations are on by themselves (the live event, no ?christmas)');
    ok(r.corner >= 30, 'DATES: the photo screen\'s pine corners carry their bulbs\' halos (' + r.corner + ')');
    ok(r.kinds >= 3, 'the corner lights use the colour run (warm white, soft gold, muted red, evergreen): ' + r.kinds + ' colours');
    ok(r.behind >= 2, 'some corner bulbs are tucked behind needles and their halos dimmed (' + r.behind + ')');
    ok(r.garland >= 30, 'DATES: the string of lights above the header is there at 1366 wide (' + r.garland + ' bulbs)');
    ok(r.anim.every((a) => a.n === 'xm-tw'), 'MOTION: every halo breathes gently (xm-tw)');
    ok(new Set(r.anim.map((a) => a.d)).size >= 8 && new Set(r.anim.map((a) => a.dl)).size >= 20, 'MOTION: the halos are never in step (' + new Set(r.anim.map((a) => a.d)).size + ' lengths, ' + new Set(r.anim.map((a) => a.dl)).size + ' starts)');
    ok(r.anim.every((a) => a.pe === 'none') && r.cornerPe === 'none', 'CLICKS: no halo and no corner takes a click');
    // (the string on screen: off screen it is held still anyway - offPause)
    await p.evaluate(() => { const h = document.getElementById('sl-hero'); window.scrollTo(0, h && !h.hidden ? h.offsetHeight : 0); });
    await sleep(600);
    // a hidden tab: paused
    const hid = await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
      const st = getComputedStyle(document.querySelector('.xm-garland .xm-bulb')).animationPlayState; const c = document.documentElement.classList.contains('xm-tabhidden');
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
      return { st, c, back: getComputedStyle(document.querySelector('.xm-garland .xm-bulb')).animationPlayState }; });
    ok(hid.c && hid.st === 'paused' && hid.back === 'running', 'MOTION: a hidden tab pauses the lights, and they go on when it is shown again');
    // calm mode
    const calm = await p.evaluate(() => { document.documentElement.classList.add('sl-calm'); const n = getComputedStyle(document.querySelector('.xm-garland .xm-bulb')).animationName; const n2 = getComputedStyle(document.querySelector('#sl-hero .xm-bulb')).animationName; document.documentElement.classList.remove('sl-calm'); return [n, n2]; });
    ok(calm[0] === 'none' && calm[1] === 'none', 'MOTION: the site\'s calm mode makes the lights still');
    // clicks go through a bulb
    const hit = await p.evaluate(() => { const g = document.querySelector('.xm-garland svg g'); const r = g.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e ? !e.closest('.xm-garland') : true; });
    ok(hit, 'CLICKS: a click on a bulb of the string reaches the page under it');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'test-desktop-list.png') });
    ok(p.errs.length === 0, 'ERRORS: no page errors on 25 December' + (p.errs.length ? ' - ' + p.errs.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }

  /* ---------------- DATES: gone after the event ---------------- */
  {
    const { ctx, p } = await open(b, { time: AFTER });
    const r = await p.evaluate(() => ({ xm: !!window.XM, g: document.querySelectorAll('.xm-garland, .xm-bulb, .xm-corner').length }));
    ok(!r.xm && r.g === 0 && p.xm.length === 0, 'DATES: 1 February 2027 - no lights, no corners, nothing loaded from christmas/ (' + p.xm.length + ' files)');
    ok(p.errs.length === 0, 'ERRORS: no page errors after the event');
    await ctx.close();
  }

  /* ---------------- OFF switch ---------------- */
  {
    const { ctx, p } = await open(b, { time: XMAS, query: '?christmas=off' });
    const r = await p.evaluate(() => ({ xm: !!window.XM, g: document.querySelectorAll('.xm-garland, .xm-bulb, .xm-corner').length }));
    ok(!r.xm && r.g === 0 && p.xm.length === 0, 'OFF: ?christmas=off on 25 December - no lights at all and no christmas/ files' + (r.xm || r.g || p.xm.length ? ' ' + JSON.stringify([r, p.xm]) : ''));
    // and it stays off for the tab (the user's choice is kept in this tab's session) after a reload
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 }); await sleep(500);
    const r2 = await p.evaluate(() => ({ xm: !!window.XM, g: document.querySelectorAll('.xm-garland, .xm-bulb').length }));
    ok(!r2.xm && r2.g === 0, 'OFF: still off after a reload in the same tab');
    ok(p.errs.length === 0, 'ERRORS: no page errors with the decorations off');
    await ctx.close();
  }

  /* ---------------- reduced motion ---------------- */
  {
    const { ctx, p } = await open(b, { time: XMAS, rm: true });
    const r = await p.evaluate(() => [...document.querySelectorAll('.xm-bulb')].map((e) => getComputedStyle(e).animationName));
    ok(r.length > 30 && r.every((n) => n === 'none'), 'MOTION: reduced motion - all ' + r.length + ' lights are still (lit, no breathing)');
    const vis = await p.evaluate(() => +getComputedStyle(document.querySelector('.xm-garland .xm-bulb')).opacity);
    ok(vis > 0.3, 'MOTION: still lights stay lit with reduced motion (halo opacity ' + vis + ')');
    ok(p.errs.length === 0, 'ERRORS: no page errors with reduced motion');
    await ctx.close();
  }

  /* ---------------- OVERLAP: the string never touches a control or text ---------------- */
  for (const vp of [{ width: 320, height: 700 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1366, height: 900 }, { width: 1920, height: 1080 }]) {
    for (const theme of ['light', 'dark']) {
      const { ctx, p } = await open(b, { time: XMAS, vp, ctx: { colorScheme: theme, isMobile: vp.width < 600, hasTouch: vp.width < 600 } });
      await p.evaluate(() => { const h = document.getElementById('sl-hero'); window.scrollTo(0, h && !h.hidden ? h.offsetHeight : 0); });
      await sleep(500);
      const L = await layout(p);
      if (!L) { ok(false, 'OVERLAP ' + vp.width + ' ' + theme + ': the string is there'); await ctx.close(); continue; }
      const bad = [];
      L.bulbs.forEach((bb) => L.ctl.forEach((c) => { if (cross(bb, c)) bad.push(c.n); }));
      const low = Math.max(...L.bulbs.map((x) => x.b));
      ok(L.bulbs.length >= 8 && bad.length === 0, 'OVERLAP ' + vp.width + ' ' + theme + ': ' + L.bulbs.length + ' bulbs, none on any of ' + L.ctl.length + ' controls / texts' + (bad.length ? ' - ' + [...new Set(bad)].join(', ') : ''));
      ok(low <= L.headTop - 3, 'OVERLAP ' + vp.width + ' ' + theme + ': the string ends ' + (L.headTop - low).toFixed(1) + ' px above the header');
      ok(L.svgW === L.headW && L.pe === 'none' && L.svgPe === 'none', 'the string spans the header (' + L.svgW + ' / ' + L.headW + ' px) and takes no clicks');
      if (SHOTS && theme === 'light') await p.screenshot({ path: path.join(SHOTS, 'test-' + vp.width + '-list.png') });
      if (vp.width === 1366 && theme === 'light') {
        await p.setViewportSize({ width: 900, height: 900 }); await sleep(700);
        const L2 = await layout(p);
        ok(L2 && L2.svgW === L2.headW && L2.headW < 1000, 'a resize redraws the string to the header\'s new width (' + (L2 && L2.svgW) + ' / ' + (L2 && L2.headW) + ')');
      }
      ok(p.errs.length === 0, 'ERRORS ' + vp.width + ' ' + theme + ': no page errors');
      await ctx.close();
    }
  }

  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
