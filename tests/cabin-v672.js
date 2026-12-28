// v6.72 (6 Dec 2026): the redesigned Christmas Cabin (since v6.79: its 2D room, for devices without WebGL) - one room, the 24 Advent presents under the tree.
// Checks, on a computer (1280 x 800) and a phone (iPhone 13, touch): going in and back out to SnakeList, the one
// progress line, today's present (opens with the very same claim as the calendar's door, once), an opened present
// (its reward again, nothing claimed), a present still to come (a "no peeking" note, nothing claimed), a missed one
// (the calendar's skip box), the tree / fireplace / Advent board (hover glow on a computer only; a tap just acts),
// nothing saved is lost (the Cabin's own state keeps every field), no sideways page scroll, no page errors.
// Run: python3 tools/build-christmas.py && python3 build-site.py, then  node tests/cabin-v672.js [screenshot-dir]
// Like tests/christmas-r4.js it needs no web server (files from disk via page.route; the "server" Date header follows
// the fake clock), and no real dates or user data are touched.
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const DAY = 864e5, T0 = Date.parse('2026-12-01T00:00:00Z');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const door = (at, via, extra) => Object.assign({ at, via, run: 1, ahead: 0, bonus: false }, extra || {});
const AKEY = 'sl-ev-advent:xmas2026:local', CKEY = 'sl-xmas-cabin-state';
const IPHONE = devices['iPhone 13'];
const VPS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: IPHONE.viewport, deviceScaleFactor: IPHONE.deviceScaleFactor, isMobile: true, hasTouch: true, userAgent: IPHONE.userAgent }
};

async function open(b, vp, o) {
  const ctx = await b.newContext(Object.assign({}, VPS[vp], o.ctx || {}));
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
  // (since v6.79 the Cabin is a 3D room where WebGL works - tests/cabin-3d.js checks that; this file checks the 2D
  // room that devices without WebGL still get, so it asks for it)
  await p.addInitScript(() => { window.XM_CABIN_2D = true; });
  await p.addInitScript((seed) => {
    ['sl-intro-seen', 'sl-intro-done', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-clip-at', String(Date.now()));
    if (seed && !sessionStorage.getItem('seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); sessionStorage.setItem('seeded', '1'); }
  }, o.seed || null);
  await p.clock.install({ time: o.time });
  await p.goto(HOST + 'index.html?preview=events&christmas', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent && SL_EVENTS.time.trusted() && window.XM && XM.cabin && document.getElementById('tab-cabin'), null, { timeout: 40000 });
  return { ctx, p };
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const tick = async (p, ms) => { await p.clock.runFor(ms); await sleep(60); };
// press like a person: at a point of the thing that is really on top there (a present can be partly behind another)
const press = async (p, vp, sel) => {
  const pt = await p.evaluate((s) => {
    const e = document.querySelector(s); if (!e) return null;
    const st = e.closest('.xc-stage'); if (st && st.scrollWidth > st.clientWidth) { const r0 = e.getBoundingClientRect(), s0 = st.getBoundingClientRect(); st.scrollLeft += (r0.left + r0.width / 2) - (s0.left + s0.width / 2); }
    e.scrollIntoView({ block: 'nearest' });
    const r = e.getBoundingClientRect();
    for (const fy of [.6, .5, .7, .4, .8, .3]) for (const fx of [.5, .4, .6, .3, .7, .2, .8]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy, h = document.elementFromPoint(x, y);
      if (h && (h === e || e.contains(h))) return [x, y];
    }
    return null;
  }, sel);
  if (!pt) { if (/xc-pr/.test(sel)) { ok(false, vp + ': ' + sel + ' can be pressed somewhere'); return; } if (vp === 'phone') await p.tap(sel); else await p.click(sel); return; }
  if (vp === 'phone') await p.touchscreen.tap(pt[0], pt[1]); else await p.mouse.click(pt[0], pt[1]);
};
const pr = (d) => '#xm-cabin .xc-pr[data-day="' + d + '"]';
const doorsOf = (p) => p.evaluate((k) => Object.keys((JSON.parse(localStorage.getItem(k) || '{}').doors) || {}).map(Number).sort((a, b) => a - b).join(','), AKEY);
const closeReveal = async (p) => { const sk = await p.$('.sl-ev-reveal [data-skipanim]'); if (sk) { await sk.click({ timeout: 3000 }).catch(() => {}); await tick(p, 200); } await p.click('.sl-ev-reveal [data-close]'); await tick(p, 400); };

(async () => {
  const b = await chromium.launch();
  try {
    for (const vp of ['desktop', 'phone']) {
      // 5 December, 10:00 UTC: doors 1-3 opened on their days, door 4 missed, door 5 is today's
      const doors = {}; for (let d = 1; d <= 3; d++) doors[d] = door(T0 + (d - 1) * DAY + 5e6, 'day', { run: d });
      const cabin = { logs: 3, species: [], done: { 'd1-look': 1 }, opened: { 'd1-look': 1 }, unlocked: { 'orn-bell': 1 }, deco: { lights: 'lights-warm', topper: 'top-star' }, orns: ['orn-bell'], col: {}, cnt: { look: 1 }, daily: {}, opt: {}, keepMe: 'x' };
      const seed = { [AKEY]: JSON.stringify({ doors, earned: 1, earnedUsed: 0, subUsed: 0 }), [CKEY]: JSON.stringify(cabin) };
      const { ctx, p } = await open(b, vp, { time: new Date('2026-12-05T10:00:00Z'), seed });
      await tick(p, 1500);

      /* going in */
      await p.evaluate(() => { const t = document.getElementById('tab-cabin'); t.scrollIntoView({ block: 'center' }); });
      await press(p, vp, '#tab-cabin'); await tick(p, 1600);
      await p.evaluate(() => document.querySelector('#xm-cabin .xc-top').scrollIntoView({ block: 'start' })); await tick(p, 300);
      const m = await p.evaluate(() => {
        const r = document.getElementById('xm-cabin'), st = r.querySelector('.xc-stage'), hero = r.querySelector('.xc-pr.is-hero'), hb = hero.getBoundingClientRect(), sb = st.getBoundingClientRect();
        return { shown: !r.hidden && document.body.classList.contains('xm-cabin-on'), prog: r.querySelector('.xc-prog').textContent, n: r.querySelectorAll('.xc-pr').length,
          hero: hero.getAttribute('data-day') + ' ' + hero.className + ' | ' + hero.textContent.trim(), states: [...r.querySelectorAll('.xc-pr')].reduce((o, e) => { o[e.getAttribute('data-day')] = e.className.replace(/xc-pr |is-hero/g, '').trim(); return o; }, {}),
          labels: [...r.querySelectorAll('.xc-pr')].every((e) => /December/.test(e.getAttribute('aria-label'))), visibleTags: [...r.querySelectorAll('.xc-tag')].length,
          heroInView: hb.left >= sb.left - 1 && hb.right <= sb.right + 1, over: document.documentElement.scrollWidth > innerWidth + 1,
          stageScrolls: st.scrollWidth > st.clientWidth + 4, bottom: sb.bottom - r.querySelector('.xc-top').getBoundingClientRect().top, vh: innerHeight,
          hots: [...r.querySelectorAll('.xc-hot[role=button][tabindex="0"]')].map((h) => h.getAttribute('data-hot')).join(','), titles: r.querySelectorAll('[title]').length };
      });
      ok(m.shown, vp + ': the Cabin opens from its tab');
      ok(m.prog === "Today's present is waiting · 3 of 24 opened", vp + ': one small progress line (' + m.prog + ')');
      ok(m.n === 24 && /^5 .*is-open/.test(m.hero) && /Today\s*Tap to open/.test(m.hero), vp + ': 24 presents; today\'s (5) is the one in front, tagged "Today - Tap to open" (' + m.hero + ')');
      ok(m.visibleTags === 1, vp + ': only today\'s present has a label in the room (the others say their day on hover / focus / to screen readers)');
      ok(m.states[1] === 'is-claimed' && m.states[3] === 'is-claimed' && m.states[4] === 'is-missed' && m.states[12] === 'is-locked' && m.states[24] === 'is-locked', vp + ': opened, missed and locked presents each look different (' + [1, 4, 12].map((d) => d + ':' + m.states[d]).join(' ') + ')');
      ok(m.labels, vp + ': every present has a spoken label with its date');
      ok(m.heroInView, vp + ': today\'s present is in view when the Cabin opens');
      ok(!m.over, vp + ': no sideways page scrolling');
      if (vp === 'phone') ok(m.stageScrolls, 'phone: the room keeps a good height and scrolls sideways inside its frame');
      else ok(m.bottom <= m.vh, 'desktop: the bar and the whole room fit on one screen (' + Math.round(m.bottom) + ' of ' + m.vh + 'px)');
      ok(m.hots === 'tree,fire,advent,stockings', vp + ': only the tree, the fireplace, the Advent board and the stockings are touchable in the room (' + m.hots + ')');
      ok(m.titles === 0, vp + ': no hover tooltips (title attributes)');
      await shot(p, vp + '-1-room');

      /* a present still to come: a friendly note, nothing claimed */
      await press(p, vp, pr(12)); await tick(p, 300);
      const t12 = await p.evaluate(() => (document.getElementById('xm-toast') || {}).textContent || '');
      ok(/no peeking/i.test(t12) && /December/.test(t12), vp + ': a locked present says when it opens (' + t12.trim().slice(0, 70) + ')');
      ok(await doorsOf(p) === '1,2,3', vp + ': ... and nothing is claimed');
      await shot(p, vp + '-2-locked');

      /* an opened present: its reward again, nothing claimed */
      await press(p, vp, pr(2)); await p.waitForSelector('.sl-ev-reveal', { timeout: 8000 }).catch(() => {});
      ok(await p.evaluate(() => /Door 2/.test((document.querySelector('.sl-ev-reveal') || {}).textContent || '')), vp + ': an opened present shows its reward again (door 2)');
      await shot(p, vp + '-3-claimed');
      await closeReveal(p);
      ok(await doorsOf(p) === '1,2,3', vp + ': ... and nothing new is claimed');

      /* today's present: unwraps under the tree, then the calendar's reward; claimed once */
      await press(p, vp, pr(5)); await tick(p, 200);
      ok(await p.evaluate(() => document.querySelector('#xm-cabin .xc-pr[data-day="5"]').classList.contains('is-unwrapping')), vp + ': today\'s present unwraps right there under the tree');
      await shot(p, vp + '-4-unwrapping');
      await tick(p, 1000); await p.waitForSelector('.sl-ev-reveal', { timeout: 8000 }).catch(() => {});
      ok(await p.evaluate(() => /Door 5/.test((document.querySelector('.sl-ev-reveal') || {}).textContent || '')), vp + ': then its reward is shown (door 5, the calendar\'s own reveal)');
      ok(await doorsOf(p) === '1,2,3,5', vp + ': door 5 is claimed (the same claim as the calendar\'s door, server time)');
      await shot(p, vp + '-5-reward');
      await closeReveal(p); await tick(p, 1600);
      const after = await p.evaluate(() => ({ cls: document.querySelector('#xm-cabin .xc-pr[data-day="5"]').className, tag: document.querySelector('#xm-cabin .xc-pr.is-hero').textContent.trim(), prog: document.querySelector('#xm-cabin .xc-prog').textContent }));
      ok(/is-claimed/.test(after.cls) && /Opened/.test(after.tag) && after.prog === 'Next present tomorrow · 4 of 24 opened', vp + ': it now shows opened, and the progress line moves on (' + after.prog + ')');
      await shot(p, vp + '-6-opened');
      await press(p, vp, pr(5)); await p.waitForSelector('.sl-ev-reveal', { timeout: 8000 }).catch(() => {});
      ok(await doorsOf(p) === '1,2,3,5' && !!(await p.$('.sl-ev-reveal')), vp + ': pressing it again shows the reward again - never a second claim');
      await closeReveal(p);

      /* a missed present: the calendar's skip box */
      await press(p, vp, pr(4)); await tick(p, 600);
      ok(await p.evaluate(() => { const s = document.querySelector('#sl-ev-adv [data-skip]'); return !!s && !s.hidden && /Recover a missed day/.test(s.textContent); }), vp + ': a missed present opens the calendar at its "Recover a missed day" box');
      ok(await doorsOf(p) === '1,2,3,5', vp + ': ... and nothing is spent');
      await p.keyboard.press('Escape'); await tick(p, 400);
      ok(await p.evaluate(() => !document.getElementById('sl-ev-adv')), vp + ': Escape closes the calendar again');

      /* the tree: a soft glow + small label on a computer's hover, never on touch; pressing it opens the decorations */
      await p.evaluate(() => document.querySelector('#xm-cabin .xc-top').scrollIntoView({ block: 'start' })); await tick(p, 200);
      if (vp === 'desktop') {
        const tb = await p.evaluate(() => { const r = document.querySelector('#xm-cabin .xc-hot[data-hot=tree]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .45]; });
        await p.mouse.move(tb[0], tb[1]); await tick(p, 500);
        const h = await p.evaluate(() => ({ on: document.getElementById('xm-cabin').classList.contains('xc-h-tree'), glow: getComputedStyle(document.querySelector('#xm-cabin .xc-glow-tree')).opacity, prompt: document.querySelector('#xm-cabin .xc-prompt.on') ? document.querySelector('#xm-cabin .xc-prompt').textContent : '' }));
        ok(h.on && +h.glow > .5 && h.prompt === 'Decorate the tree', 'desktop: hovering the tree lights a soft glow around it and a small "Decorate the tree" label (opacity ' + h.glow + ')');
        await shot(p, vp + '-7-tree-hover');
        await p.mouse.click(tb[0], tb[1]); await tick(p, 300);
        await p.mouse.move(5, 5); await tick(p, 400);
        ok(await p.evaluate(() => !document.getElementById('xm-cabin').classList.contains('xc-h-tree')), 'desktop: the glow goes again when the mouse leaves');
      } else {
        const tb = await p.evaluate(() => { const st = document.querySelector('#xm-cabin .xc-stage'), r = st.getBoundingClientRect(), t = document.querySelector('#xm-cabin .xc-hot[data-hot=tree]').getBoundingClientRect(); return [Math.min(r.right - 10, Math.max(r.left + 10, t.left + t.width / 2)), t.top + t.height * .4]; });
        await p.touchscreen.tap(tb[0], tb[1]); await tick(p, 300);
        ok(await p.evaluate(() => !document.getElementById('xm-cabin').classList.contains('xc-h-tree')), 'phone: a tap on the tree shows no hover glow (it just acts)');
      }
      ok(await p.evaluate(() => !document.querySelector('#xm-cabin .xc-dlg-decos').hidden), vp + ': pressing the tree opens "Decorate the tree"');
      await shot(p, vp + '-8-decorate');
      await p.keyboard.press('Escape'); await tick(p, 300);
      ok(await p.evaluate(() => document.querySelector('#xm-cabin .xc-dlg-decos').hidden), vp + ': Escape closes it');

      /* the Advent board opens the calendar */
      await p.focus('#xm-cabin .xc-hot[data-hot=advent]'); await p.keyboard.press('Enter'); await tick(p, 600);
      ok(await p.evaluate(() => { const d = document.getElementById('sl-ev-adv'); return !!d && d.getBoundingClientRect().width > 0; }), vp + ': the Advent board opens the Advent calendar (keyboard too)');
      await p.keyboard.press('Escape'); await tick(p, 400);

      /* More: the optional things; Plus extras marked "Coming soon", never sold */
      await press(p, vp, '#xm-cabin .xc-more'); await tick(p, 300);
      const more = await p.evaluate(() => document.querySelector('#xm-cabin .xc-dlg-more .xc-body').textContent);
      ok(/Advent calendar/.test(more) && /My rewards/.test(more) && /Christmas tasks/.test(more) && /Decorate the tree/.test(more), vp + ': "More" holds the calendar, rewards, tasks and decorations');
      ok(/Coming soon/.test(more) && /Not available to buy yet/.test(more) && !/Subscribe|Buy now|£|\$|€/.test(more), vp + ': the Plus extras say "Coming soon" and never offer a purchase');
      await shot(p, vp + '-9-more');
      await p.keyboard.press('Escape'); await tick(p, 300);

      /* nothing saved is lost */
      const kept = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), CKEY);
      ok(kept && kept.keepMe === 'x' && kept.done['d1-look'] === 1 && kept.opened['d1-look'] === 1 && kept.unlocked['orn-bell'] === 1 && kept.deco.topper === 'top-star' && kept.orns.indexOf('orn-bell') >= 0 && kept.logs === 3, vp + ': the Cabin\'s saved state keeps every field (tasks, opened presents, decorations, even unknown ones)');

      /* back to SnakeList */
      await press(p, vp, '#xm-cabin .xc-back'); await tick(p, 500);
      ok(await p.evaluate(() => document.getElementById('xm-cabin').hidden && !document.body.classList.contains('xm-cabin-on') && document.getElementById('tab-guide').classList.contains('active')), vp + ': "SnakeList" leaves the Cabin, back to the Species Checklist');
      await shot(p, vp + '-10-back');
      ok(p.errs.length === 0, vp + ': no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }

    /* moving less: no unwrapping animation, the reward comes straight away */
    {
      const { ctx, p } = await open(b, 'phone', { time: new Date('2026-12-07T10:00:00Z'), ctx: { reducedMotion: 'reduce' } });
      await tick(p, 1500);
      await p.evaluate(() => XM.cabin.open(false)); await tick(p, 1600);
      const anim = await p.evaluate(() => ['.xc-fl', '.xc-halo', '.xc-tw'].map((s) => { const e = document.querySelector('#xm-cabin ' + s); return e ? getComputedStyle(e).animationName : 'none'; }).concat(getComputedStyle(document.querySelector('#xm-cabin .xc-wsnow')).display));
      ok(anim.every((a) => a === 'none'), 'reduced motion: no flames swaying, no glow pulsing, no twinkling, no window snow (' + anim.join(',') + ')');
      await p.evaluate(() => document.querySelector('#xm-cabin .xc-pr.is-hero').click()); await tick(p, 150);
      ok(await p.evaluate(() => !document.querySelector('#xm-cabin .xc-pr.is-unwrapping')) && !!(await p.waitForSelector('.sl-ev-reveal', { timeout: 4000 }).catch(() => null)), 'reduced motion: today\'s present opens straight to its reward');
      ok(await doorsOf(p) === '7', 'reduced motion: door 7 claimed once');
      ok(p.errs.length === 0, 'reduced motion: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
