// The 2027 small festivals + the events calendar (events/festivals.js, 8 Dec 2026 - checklist SF rows).
// Checks, with a fake clock in Europe/Lisbon and the "server" Date header following that clock:
//   1. dates: every festival's start/end comes from events/festival-dates.js (SL_FESTIVALS) and equals config.js and the
//      verified 2027 dates (Three Kings 6 Jan; Lunar New Year 6-8 Feb, Year of the Goat; Carnival 6-9 Feb, Carnival Tuesday
//      9 Feb; St Patrick 17 Mar; Easter Good Friday 26 - Easter Monday 29 Mar, Easter Sunday 28 Mar); the Firestore rules agree
//   2. public (no preview): nothing from festivals is fetched far from a festival; COMING SOON banner 3 days before, with a
//      countdown; the panel is a teaser (activities locked); LIVE on the day: every activity works and earns the
//      achievements + the collectible; after the end: archive, nothing more can be earned; a device clock that lies
//      (server says "before") earns nothing
//   3. preview (?preview=festivals) before the dates: every panel playable, labelled PREVIEW, nothing saved or awarded
//   4. Lunar New Year and Carnival share 6-8 Feb: exactly one banner (Lunar New Year), Carnival as "also on"
//   5. Christmas and New Year unaffected (their countdown / card still there, festivals never take the countdown)
//   6. screenshots: banner + panel of each festival, desktop 1280 and phone 390, light and dark; the calendar
//   7. no page errors
// Run: python3 build-site.py, then  node tests/festivals-2027.js [screenshot-dir]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (p, name, el) => { if (!SHOTS) return; const f = path.join(SHOTS, name + '.jpg'); if (el) { const h = await p.$(el); if (h) return h.screenshot({ path: f, type: 'jpeg', quality: 82 }); } await p.screenshot({ path: f, type: 'jpeg', quality: 82 }); };
const CFG = require(path.join(ROOT, 'events', 'config.js'));
const FEST = CFG.events.filter((e) => e.festival);
const EXPECT = {
  kings2027: ['2027-01-06T00:00:00.000Z', '2027-01-07T00:00:00.000Z'],
  lunar2027: ['2027-02-06T00:00:00.000Z', '2027-02-09T00:00:00.000Z'],
  carnival2027: ['2027-02-06T00:00:00.000Z', '2027-02-10T00:00:00.000Z'],
  stpatrick2027: ['2027-03-17T00:00:00.000Z', '2027-03-18T00:00:00.000Z'],
  easter2027: ['2027-03-26T00:00:00.000Z', '2027-03-29T23:00:00.000Z']
};

async function open(b, o) {
  const ctx = await b.newContext(Object.assign({ viewport: o.phone ? { width: 390, height: 844 } : { width: 1280, height: 860 }, timezoneId: 'Europe/Lisbon', deviceScaleFactor: 1, isMobile: !!o.phone, hasTouch: !!o.phone }, o.ctx || {}));
  const p = await ctx.newPage(); p.errs = []; p.reqs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    p.reqs.push(u.pathname);
    // the "server" time: the page's (fake) clock, shifted by serverShift when a test wants the device clock to lie
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t + (o.serverShift || 0)).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((o) => {
    if (sessionStorage.getItem('slf-test-seeded')) return; sessionStorage.setItem('slf-test-seeded', '1');
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (o.dark) localStorage.setItem('snakelist.theme', 'dark');
    if (o.preview) localStorage.setItem('sl-art-preview-festivals', '1');
    if (o.ny) localStorage.setItem('sl-art-preview-newyear', '1');
  }, { dark: !!o.dark, preview: !!o.preview, ny: !!o.ny });
  await p.clock.install({ time: o.time });
  await p.goto(HOST + 'index.html' + (o.q || ''), { waitUntil: 'load', timeout: 120000 });
  if (o.noWait) { await p.clock.runFor(4000); return { ctx, p }; }
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time && SL_EVENTS.time.trusted(), null, { timeout: 60000 });
  await p.waitForFunction(() => window.SL_EVENTS.fest && SL_EVENTS.fest.ready, null, { timeout: 30000 });
  // the opening / intro: let the page say it is done (the banner waits for it)
  await p.evaluate(() => { if (!window.__introDone) { window.__introDone = true; document.dispatchEvent(new Event('sl-intro-done')); } });
  await p.clock.runFor(2500);
  return { ctx, p };
}
const banner = (p) => p.evaluate(() => { const b = document.getElementById('sl-fest-banner'); if (!b) return null; const r = b.getBoundingClientRect(); return { cls: b.className, pill: (b.querySelector('.slf-pill') || {}).textContent, title: (b.querySelector('b') || {}).textContent, sub: (b.querySelector('em') || {}).textContent, w: r.width, also: [...b.querySelectorAll('.slf-b-also [data-open]')].map((x) => x.getAttribute('data-open')) }; });
const openPanel = async (p, th) => { await p.evaluate((th) => SL_EVENTS.fest.open(th), th); await p.clock.runFor(300); };
const panelInfo = (p) => p.evaluate(() => { const d = document.getElementById('sl-fest'); if (!d) return null; const box = d.querySelector('.sl-achbox'); return { pill: (d.querySelector('.slf-hero .slf-pill') || {}).textContent, note: (d.querySelector('.slf-banner-note') || {}).textContent, locked: d.querySelectorAll('.slf-locked').length, acts: d.querySelectorAll('.slf-act').length, sw: box ? box.scrollWidth - box.clientWidth : 0, docW: document.documentElement.scrollWidth - innerWidth }; });
const stored = (p) => p.evaluate(() => ({ fest: JSON.parse(localStorage.getItem('sl-fest') || '{}'), ach: JSON.parse(localStorage.getItem('sl-ev-ach') || '{}') }));
// do every activity of the festival in the open panel (clicks, like a person)
async function playAll(p, th) {
  const C = await p.evaluate((th) => SL_EVENTS.fest.content[th].acts.map((a) => ({ key: a.key, type: a.type, n: a.items ? a.items.length : a.qs ? a.qs.length : a.targets, ans: a.qs ? a.qs.map((q) => q.a) : null })), th);
  for (const a of C) {
    const sec = `#sl-fest .slf-act[data-act="${a.key}"]`;
    if (a.type === 'reveal') { for (let i = 0; i < a.n; i++) { await p.click(`${sec} .slf-ri:not(.is-done)`); await p.clock.runFor(50); } }
    else if (a.type === 'quiz') { for (let i = 0; i < a.n; i++) { await p.click(`${sec} .slf-opt[data-q="${i}"][data-o="${a.ans[i]}"]`); await p.clock.runFor(50); } }
    else if (a.type === 'find') {
      // one wrong tap first (the scene answers), then every target
      await p.evaluate((s) => document.querySelector(`${s} .slf-scene svg`).scrollIntoView({ block: "center", behavior: "instant" }), sec); await p.clock.runFor(100);
      const box = await p.evaluate((s) => { const r = document.querySelector(`${s} .slf-scene svg`).getBoundingClientRect(); return { x: r.left, y: r.top }; }, sec);
      await p.mouse.click(box.x + 8, box.y + 8); await p.clock.runFor(50);
      for (let i = 1; i <= a.n; i++) { await p.evaluate(([s, i]) => document.querySelector(`${s} [data-tg="t${i}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), [sec, i]); await p.clock.runFor(50); }
    }
  }
  await p.clock.runFor(1500);
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    /* ---------------- 1. dates ---------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2027-01-04T10:00:00Z') });
      const L = await p.evaluate(() => SL_EVENTS.fest.list());
      for (const e of FEST) {
        const x = L.filter((y) => y.id === e.id)[0];
        ok(x && x.dated && x.start === EXPECT[e.id][0] && x.end === EXPECT[e.id][1], `${e.id}: from SL_FESTIVALS ${x && x.start} - ${x && x.end}`);
        ok(new Date(e.start).toISOString() === EXPECT[e.id][0] && new Date(e.end).toISOString() === EXPECT[e.id][1], `${e.id}: config.js spells out the same instants`);
      }
      const ez = await p.evaluate(() => new Date(SL_EVENTS.fest.easter(2027)).toISOString().slice(0, 10));
      ok(ez === '2027-03-28', 'Easter Sunday 2027 = 28 March (' + ez + ')');
      const rules = fs.readFileSync(path.join(ROOT, 'firebase', 'firestore.rules'), 'utf8');
      ok(/kings2027' \? timestamp\.date\(2027, 1, 6\)/.test(rules) && /kings2027' \? timestamp\.date\(2027, 1, 7\)/.test(rules) && /easter2027' \? timestamp\.date\(2027, 3, 29\) \+ duration\.value\(23, 'h'\)/.test(rules) && /\^cv-/.test(rules), 'Firestore rules: the same dates and the achievement prefixes');
      const lunar = await p.evaluate(() => [SL_FESTIVALS.list.filter((f) => f.id === 'lunar')[0].animal[2027], SL_EVENTS.event('lunar2027').animal]);
      ok(lunar[0] === 'Goat' && lunar[1] === 'Goat', '2027 is the Year of the Goat (never the Snake)');
      const txt = await p.evaluate(() => JSON.stringify(SL_EVENTS.fest.content.lunar));
      ok(!/Year of the Snake[^"]{0,40}2027|2027[^"]{0,30}Year of the Snake/i.test(txt.replace(/not<\/b> the Year of the Snake/, '')), 'Lunar New Year text never calls 2027 the Year of the Snake');
      const an = CFG.events.filter((e) => e.id === 'anniversary2027')[0];
      ok(an.founding && an.founding.status === 'to confirm', 'Anniversary: plan only, founding date marked "to confirm"');
      ok(p.errs.length === 0, 'no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }

    /* ---------------- 2. public: far away, coming soon, live, ended, lying clock ---------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2027-01-20T12:00:00Z'), noWait: true });
      ok(!p.reqs.some((u) => /festivals\.js/.test(u)), 'public, far from any festival (20 Jan): festivals.js is not fetched');
      await ctx.close();
    }
    for (const e of FEST) {
      const th = e.theme, s = Date.parse(EXPECT[e.id][0]), en = Date.parse(EXPECT[e.id][1]);
      // coming soon: 1 day before (Lunar/Carnival start together: Lunar wins)
      {
        const { ctx, p } = await open(b, { time: new Date(s - 86400000 + 3600000) });
        const bn = await banner(p);
        ok(bn && /COMING SOON/.test(bn.pill) && /Starts in/.test(bn.sub), `${th}: a day before - COMING SOON banner with a countdown (${bn && bn.title} / ${bn && bn.sub})`);
        await openPanel(p, th);
        const pi = await panelInfo(p);
        ok(pi && /COMING SOON/.test(pi.pill) && pi.locked === pi.acts, `${th}: the panel is a teaser - every activity locked (${pi && pi.locked}/${pi && pi.acts})`);
        const before = await p.evaluate((id) => SL_EVENTS.fest.mark(id, 'quiz'), e.id);
        const st = await stored(p);
        ok(before && !before.real && !st.fest[e.id], `${th}: before the start nothing can be recorded`);
        ok(p.errs.length === 0, `${th}: no page errors before (${p.errs.join(' | ')})`);
        await ctx.close();
      }
      // live: midday on the first day (Lisbon)
      {
        const { ctx, p } = await open(b, { time: new Date(s + 12 * 3600000) });
        const bn = await banner(p);
        const exp = th === 'carnival' ? 'lunar' : th;
        ok(bn && /LIVE/.test(bn.pill) && bn.cls.indexOf('slf-t-' + exp) >= 0, `${th}: on the day - one LIVE banner (${bn && bn.title})`);
        if (th === 'lunar' || th === 'carnival') ok(bn && bn.also.join() === 'carnival', `${th}: Lunar New Year and Carnival share the day - Carnival shown as "also on" (${bn && bn.also})`);
        ok(await p.evaluate(() => document.querySelectorAll('.slf-banner').length === 1), `${th}: exactly one festival banner`);
        await openPanel(p, th);
        const pi = await panelInfo(p);
        ok(pi && /LIVE/.test(pi.pill) && pi.locked === 0, `${th}: the panel is LIVE, activities open`);
        await playAll(p, th);
        const st = await stored(p);
        const want = CFG.achievements.filter((a) => a.event === e.id).map((a) => a.id);
        ok(st.fest[e.id] && st.fest[e.id].coll, `${th}: the collectible was recorded (${e.collectible.name})`);
        ok(want.every((id) => st.ach[id]), `${th}: all ${want.length} achievements earned (${want.filter((id) => st.ach[id]).join(', ')})`);
        const coll = await p.evaluate(() => !!document.querySelector('#sl-fest .slf-coll.is-got'));
        ok(coll, `${th}: the panel shows the collectible as yours`);
        ok(pi.docW <= 0, `${th}: no sideways scroll`);
        ok(p.errs.length === 0, `${th}: no page errors live (${p.errs.join(' | ')})`);
        await ctx.close();
      }
      // ended: an hour after the end, with a fresh browser: banner gone, archive, nothing earned
      {
        const { ctx, p } = await open(b, { time: new Date(en + 3600000) });
        const bn = await banner(p);
        ok(!bn || bn.cls.indexOf('slf-t-' + th) < 0, `${th}: after the end its banner is gone`);
        await openPanel(p, th);
        const pi = await panelInfo(p);
        ok(pi && /ENDED/.test(pi.pill) && /ended/.test(pi.note), `${th}: after the end the panel is an archive (${pi && pi.pill})`);
        await playAll(p, th);
        const st = await stored(p);
        ok(!st.fest[e.id] && !Object.keys(st.ach).some((k) => CFG.achievements.some((a) => a.id === k && a.event === e.id)), `${th}: practice after the end awards nothing`);
        await ctx.close();
      }
      // a device clock that says "live" while the server says it is a day before: nothing is earned
      {
        const { ctx, p } = await open(b, { time: new Date(s + 12 * 3600000), serverShift: -2 * 86400000 });
        await openPanel(p, th);
        const pi = await panelInfo(p);
        const m = await p.evaluate((id) => [SL_EVENTS.fest.mark(id, 'quiz'), SL_EVENTS.seasonal && SL_EVENTS.seasonal.evaluate()], e.id);
        const st = await stored(p);
        ok(pi && pi.locked === pi.acts && m[0] && !m[0].real && !st.fest[e.id], `${th}: device clock in the window but server time before - activities locked, nothing recorded`);
        await ctx.close();
      }
    }

    /* ---------------- 3. preview before the dates: playable, PREVIEW, nothing saved ---------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-08T15:00:00Z'), preview: true });
      const bn = await banner(p);
      ok(bn && /PREVIEW/.test(bn.pill), 'preview (8 Dec): a PREVIEW banner leads to the calendar (' + (bn && bn.title) + ')');
      for (const e of FEST) {
        await openPanel(p, e.theme);
        const pi = await panelInfo(p);
        ok(pi && /PREVIEW/.test(pi.pill) && /nothing is saved/.test(pi.note) && pi.locked === 0, `${e.theme}: preview panel - labelled PREVIEW, playable`);
        await playAll(p, e.theme);
        const pr = await p.evaluate((id) => SL_EVENTS.fest.practice(id), e.id);
        ok(pr.coll === 'practice', `${e.theme}: the preview walks through to the collectible (practice only)`);
        await p.keyboard.press('Escape');
      }
      const st = await stored(p);
      ok(Object.keys(st.fest).length === 0 && !Object.keys(st.ach).some((k) => /^(k|l|cv|sp|e)-/.test(k)), 'preview: nothing saved, no achievement awarded');
      ok(p.errs.length === 0, 'preview: no page errors (' + p.errs.join(' | ') + ')');
      // the calendar
      await p.evaluate(() => SL_EVENTS.fest.calendar()); await p.clock.runFor(300);
      const cal = await p.evaluate(() => [...document.querySelectorAll('#sl-fest-cal .slf-row')].map((r) => r.querySelector('b').textContent + '=' + r.querySelector('.slf-pill').textContent));
      ok(cal.some((x) => /Christmas 2026=LIVE/.test(x)) && cal.some((x) => /Three Kings Day 2027=PREVIEW/.test(x)) && cal.some((x) => /Anniversary.*=PLANNED/.test(x)), 'calendar: Christmas LIVE, Three Kings PREVIEW, Anniversary PLANNED (' + cal.length + ' rows)');
      const next = await p.evaluate(() => { const g = [...document.querySelectorAll('#sl-fest-cal .slf-cal-g')].filter((x) => /Next/.test(x.querySelector('h4').textContent))[0]; return g ? g.textContent : ''; });
      ok(/New Year/.test(next) && /Starts in/.test(next), 'calendar: the next event (New Year) with its countdown');
      await shot(p, 'calendar-desktop-light', '#sl-fest-cal .sl-achbox');
      await ctx.close();
    }

    /* ---------------- 5. Christmas and New Year unaffected ---------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-08T15:00:00Z'), noWait: true });
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time && SL_EVENTS.time.trusted(), null, { timeout: 60000 });
      await p.evaluate(() => { if (!window.__introDone) { window.__introDone = true; document.dispatchEvent(new Event('sl-intro-done')); } });
      await p.clock.runFor(3000);
      const r = await p.evaluate(() => ({ fest: !!(window.SL_EVENTS && SL_EVENTS.fest), feat: SL_EVENTS.featured() && SL_EVENTS.featured().id, pub: !!document.getElementById('sl-ev-pub') }));
      ok(!r.fest && !p.reqs.some((u) => /festivals\.js/.test(u)), 'public in December: festivals.js not loaded');
      ok(r.feat === 'xmas2026' && r.pub, 'public in December: the Christmas countdown box is still there (' + r.feat + ')');
      ok(p.errs.length === 0, 'December: no page errors');
      await ctx.close();
    }
    {
      const { ctx, p } = await open(b, { time: new Date('2027-01-03T12:00:00Z'), preview: true, ny: true });
      const r = await p.evaluate(() => ({ feat: SL_EVENTS.featured() && SL_EVENTS.featured().id, up: SL_EVENTS.upcoming().map((e) => e.id), ny: !!document.querySelector('.sl-ny-card') }));
      ok(r.feat === 'newyear2027' && !r.up.some((id) => /kings|lunar|carnival|stpatrick|easter/.test(id)), 'New Year: still the featured countdown; festivals never enter it (' + r.feat + ')');
      const bn = await banner(p);
      ok(bn && /COMING SOON/.test(bn.pill) === false, 'New Year card on the page: no second countdown for Three Kings (' + (bn && bn.pill) + ')');
      ok(p.errs.length === 0, 'New Year preview: no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }

    /* ---------------- 6. screenshots: each festival, desktop + phone, light + dark ---------------- */
    for (const e of FEST) {
      for (const v of [{ n: 'desktop', phone: false }, { n: 'phone', phone: true }]) {
        for (const dark of [false, true]) {
          const { ctx, p } = await open(b, { time: new Date(Date.parse(EXPECT[e.id][0]) + 11 * 3600000), phone: v.phone, dark });
          const tag = `${e.theme}-${v.n}-${dark ? 'dark' : 'light'}`;
          const bn = await banner(p);
          if (e.theme !== 'carnival') {
            ok(bn && bn.w <= (v.phone ? 390 : 1280), `${tag}: banner fits (${bn && Math.round(bn.w)}px)`);
            if (SHOTS) { await p.evaluate(() => document.getElementById('sl-fest-banner').scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(700); const r = await p.evaluate(() => { const q = document.getElementById('sl-fest-banner').getBoundingClientRect(); return { y: q.top, h: q.height }; }); const W = v.phone ? 390 : 1280, H0 = v.phone ? 844 : 860, y0 = Math.min(H0 - 60, Math.max(0, r.y - 150)); await p.screenshot({ path: path.join(SHOTS, `${tag}-banner.jpg`), type: 'jpeg', quality: 82, clip: { x: 0, y: y0, width: W, height: Math.max(40, Math.min(H0 - y0, r.h + 260)) } }); }
            if (SHOTS) { await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const e = document.getElementById('sl-fest-banner'); window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + scrollY - 160)); }); await sleep(500); await p.screenshot({ path: path.join(SHOTS, `${tag}-banner.jpg`), type: 'jpeg', quality: 82 }); await p.evaluate(() => { document.documentElement.style.scrollBehavior = ''; window.scrollTo(0, 0); }); }
          }
          await openPanel(p, e.theme);
          const pi = await panelInfo(p);
          ok(pi && pi.sw <= 0 && pi.docW <= 0, `${tag}: panel has no sideways scroll`);
          await shot(p, `${tag}-panel`);
          if (!v.phone && !dark) {
            await playAll(p, e.theme);
            await p.clock.runFor(9000);   // the toasts go by themselves; the app's rare-achievement card is closed with its own button
            for (let k = 0; k < 4; k++) { const q = await p.$('.sla-celeb .sla-btn-q'); if (!q) break; await q.click().catch(() => {}); await p.clock.runFor(800); }
            await p.evaluate(() => document.querySelectorAll('.sl-ev-toast, .sla-toast, .sla-celeb').forEach((x) => x.remove()));
            await p.evaluate(() => { const s = document.querySelector('#sl-fest .slf-act'); s.scrollIntoView({ block: 'start' }); }); await p.clock.runFor(200);
            await shot(p, `${tag}-activities`);
            await p.evaluate(() => { const s = document.querySelector('#sl-fest .slf-rew'); s.scrollIntoView({ block: 'start' }); }); await p.clock.runFor(200);
            await shot(p, `${tag}-rewards`);
          }
          ok(p.errs.length === 0, `${tag}: no page errors (${p.errs.join(' | ')})`);
          await ctx.close();
        }
      }
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})();
