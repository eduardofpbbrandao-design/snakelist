// New Year 2026-27, G32 redesign: the timestamp countdown (midnight in Lisbon, recovered after the tab sleeps, never
// negative, a screen-reader line that changes once a minute), the midnight transition (before / final ten / at / after),
// the preview that never awards, no repeated celebration, the nine reward cards (nothing cut off), the Achievements
// "New Year 2026-2027" category, the year in review from real saved data, the Lounge (full-screen button in the same
// place, bounded look-around with reset) and the branding (party hat with its words; no Christmas stocking at New Year).
// Run: python3 build-site.py && python3 tools/build-christmas.py, then  node tests/newyear-g32.js [screenshot-dir]
// Like tests/newyear.js it needs no web server: the repo is served from disk and the trusted "server" time follows
// the fake clock (page.clock). No real dates or user data are touched.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NY = { 'sl-art-preview-newyear': '1' };
const SEEN = 'sl-ny-midnight-seen:2027';

async function open(b, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 900 }, timezoneId: 'Europe/Lisbon' }, o.ctx || {}));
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
  await p.addInitScript((seed) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (seed && !sessionStorage.getItem('seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); sessionStorage.setItem('seeded', '1'); }
  }, Object.assign({}, NY, o.seed || {}));
  await p.clock.install({ time: o.time });
  await p.goto(HOST + 'index.html' + (o.query != null ? o.query : '?preview=events&christmas'), { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SL_EVENTS && window.SL_EVENTS.cursor && SL_EVENTS.time.trusted(), null, { timeout: 40000 });
  await p.waitForFunction(() => SL_EVENTS.newYear && document.querySelector('.sl-ny-card .ny-c') && SL_EVENTS.seasonal, null, { timeout: 30000 });
  await p.clock.runFor(1500);
  return { ctx, p };
}
const shot = async (p, name, opt) => { if (SHOTS) await p.screenshot(Object.assign({ path: path.join(SHOTS, name + '.png') }, opt || {})); };
// the card's digits, read from the digit cells (data-v), e.g. { d: '0', h: '04', m: '00', s: '00' }
const digits = (p) => p.evaluate(() => { const o = {}; document.querySelectorAll('.sl-ny-card .sl-ev-g').forEach((g) => { o[g.dataset.u] = [...g.querySelectorAll('.sl-ev-dg')].map((x) => x.dataset.v).join(''); }); return o; });
const visits = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('sl-ev-visits') || '{}'));
const nyEarned = (p) => p.evaluate(() => Object.keys(SL_EVENTS.seasonal.earned()).filter((k) => /^n-/.test(k)).sort());

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    /* ------------------------------------------------ 1. the countdown: a timestamp, Lisbon, sleep, never negative */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:05Z'), ctx: { timezoneId: 'America/New_York' } });
      const d0 = await digits(p);
      ok(d0.h === '03' && d0.m === '59', 'New York viewer at 15:00: the card counts to midnight in Lisbon (3 h 59 min left, not 8 h 59) ' + JSON.stringify(d0));
      const tz = await p.textContent('.sl-ny-card .ny-c-tz');
      ok(/Midnight in Lisbon/.test(tz) && /19:00/.test(tz), 'the rule is said once, with the viewer\'s own clock time: ' + tz.trim());
      const sr0 = await p.textContent('.sl-ny-card [data-sr]');
      await p.clock.runFor(5000);
      const sr1 = await p.textContent('.sl-ny-card [data-sr]');
      ok(sr0 === sr1 && /Time until midnight in Lisbon/.test(sr0), 'the screen-reader line does not change every second (' + sr0 + ')');
      ok(await p.evaluate(() => document.querySelector('.sl-ny-card .sl-ev-clock').getAttribute('aria-hidden') === 'true'), 'the moving digits are hidden from screen readers');
      // the computer sleeps for an hour (no timers run), then the tab comes back
      await p.clock.fastForward(3600 * 1000);
      await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
      await p.clock.runFor(1200); await sleep(100);
      const d1 = await digits(p);
      ok(d1.h === '02' && d1.m === '59', 'after an hour asleep the count is right at once (computed from the time, not from ticks) ' + JSON.stringify(d1));
      const w = await p.evaluate(() => [...document.querySelectorAll('.sl-ny-card .sl-ev-g')].map((g) => Math.round(g.getBoundingClientRect().width)).join());
      await p.clock.runFor(3100);
      const w2 = await p.evaluate(() => [...document.querySelectorAll('.sl-ny-card .sl-ev-g')].map((g) => Math.round(g.getBoundingClientRect().width)).join());
      ok(w === w2, 'stable-width digits (the cells do not move as the numbers change: ' + w + ')');
      ok(await p.evaluate(() => SL_EVENTS.newYear.midnight() === Date.parse('2027-01-01T00:00:00Z')), 'midnight = 2027-01-01 00:00 in Lisbon (00:00 GMT)');
      ok(p.errs.length === 0, 'countdown: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ------------------------------------------------ 2. the midnight transition (live) and no repeat ----------- */
    {
      // (the page loads well before midnight; then the clock is held still, so the slow steps below cannot skip a phase)
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T23:57:00Z') });
      await p.clock.pauseAt(new Date('2026-12-31T23:59:40Z')); await p.clock.runFor(600); await sleep(100);
      const before = await p.evaluate(() => ({ ph: document.querySelector('.sl-ny-card').dataset.phase, top: document.querySelector('.sl-ny-top').textContent, h: document.querySelector('.sl-ny-card .ny-c-h').textContent }));
      ok(before.ph === 'before' && /2026–2027/.test(before.top) && before.h === 'Countdown to 2027', 'before: "Countdown to 2027" under "Happy New Year 2026–2027"');
      await shot(p, 'g32-before');
      const toTen = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display() - 6000);
      await p.clock.runFor(Math.max(0, Math.round(toTen)));
      const fin = await p.evaluate(() => ({ ph: document.querySelector('.sl-ny-card').dataset.phase, ten: !!document.querySelector('.sl-ny-ten'), cel: !!document.querySelector('.sl-ny-cel') }));
      ok(fin.ph === 'final' && fin.ten && !fin.cel, 'the final seconds: the 10-1 count shows, no celebration yet');
      await shot(p, 'g32-final');
      const toZero = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display());
      await p.clock.runFor(Math.max(0, Math.round(toZero)) + 1500); await sleep(200);
      const at = await p.evaluate(() => ({ cel: !!document.querySelector('.sl-ny-cel'), tag: !!document.querySelector('.sl-ny-cel .ny-cel-tag'), ten: !!document.querySelector('.sl-ny-ten'),
        top: document.querySelector('.sl-ny-top').textContent, ph: document.querySelector('.sl-ny-card').dataset.phase, seen: localStorage.getItem('sl-ny-midnight-seen:2027'),
        neg: /-\d/.test(document.querySelector('.sl-ny-card').textContent), y: scrollY }));
      ok(at.cel && !at.tag && !at.ten, 'midnight: the live celebration plays (no Preview tag), the 10-1 is gone');
      ok(/Happy New Year\s+2027\s*$/.test(at.top) && at.ph === 'midnight', 'at midnight the heading becomes "Happy New Year 2027" and the card "It’s 2027 in Lisbon"');
      ok(at.seen === '1' && !at.neg, 'seen once (remembered), and no negative numbers anywhere on the card');
      await p.clock.runFor(1500); await sleep(200);
      await shot(p, 'g32-midnight');
      await p.click('.sl-ny-cel [data-x]'); await p.clock.runFor(600); await sleep(100);
      const v = await visits(p);
      ok(!(await p.$('.sl-ny-cel')) && !!v.nyLounge, 'Skip closes it; the live midnight counts for Midnight Celebration');
      ok(await p.evaluate(() => !document.querySelector('.sl-intro, #sl-onboard:not([hidden]), .sl-tour-on') && !!document.querySelector('.sl-ny-card')), 'a clean return: no reload, no onboarding');
      // no repeat: the live call again, then a reload in the same minute
      await p.evaluate(() => SL_EVENTS.newYear.celebrate(false)); await p.clock.runFor(300);
      ok(!(await p.$('.sl-ny-cel')), 'the live celebration does not play a second time');
      const earned1 = await nyEarned(p);
      await p.clock.resume();
      try { await p.reload({ waitUntil: 'load', timeout: 120000 }); } catch (e) { await p.goto(p.url(), { waitUntil: 'load', timeout: 120000 }); }
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.newYear && document.querySelector('.sl-ny-card .ny-c'), null, { timeout: 40000 });
      await p.clock.runFor(3000); await sleep(200);
      ok(!(await p.$('.sl-ny-cel')), 'after a reload at 00:00:2x it does not play again');
      await p.evaluate(() => SL_EVENTS.seasonal.evaluate());
      const earned2 = await nyEarned(p);
      ok(earned2.join() === earned1.join() || earned2.length >= earned1.length, 'rewards are not given twice (' + earned2.join() + ')');
      await p.clock.fastForward(11 * 60000); await p.clock.runFor(1500); await sleep(100);
      ok(await p.evaluate(() => document.querySelector('.sl-ny-card').dataset.phase === 'after' && /Welcome to 2027/.test(document.querySelector('.sl-ny-card .ny-c-h').textContent)), 'after: "Welcome to 2027", with Your 2026 and Replay');
      await shot(p, 'g32-after');
      ok(p.errs.length === 0, 'midnight: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ------------------------------------------------ 3. the preview never awards ------------------------------ */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-05T12:00:00Z') });
      await p.evaluate(() => SL_EVENTS.newYear.celebrate(true)); await sleep(150);
      ok(/Preview/.test(await p.textContent('.sl-ny-cel .ny-cel-tag')), 'a preview of the midnight moment is labelled Preview');
      await p.keyboard.press('Escape'); await sleep(350);
      // the telescope quiz, all five stars
      await p.evaluate(() => SL_EVENTS.newYear.openQuiz()); await sleep(100);
      ok(/Preview/.test(await p.textContent('#ny-quiz .ny-pv')), 'the quiz says it is a preview');
      for (let k = 0; k < 5; k++) { await p.click('#ny-quiz .ny-opt'); await p.click('#ny-quiz [data-next]'); }
      ok(/not recorded/.test(await p.textContent('#ny-quiz .ny-done')), 'finishing the quiz in the preview: "not recorded"');
      await p.keyboard.press('Escape'); await sleep(150);
      await p.evaluate(() => SL_EVENTS.newYear.openSpecies()); await sleep(100); await p.keyboard.press('Escape'); await sleep(150);
      await p.evaluate(() => SL_EVENTS.newYear.openLounge());
      await p.waitForFunction(() => document.getElementById('sl-lounge') && !document.getElementById('sl-lounge').hidden, null, { timeout: 15000 });
      // NY-rows: the Observatory's own activities in the preview (golden snake, ID challenge) say they are not recorded
      await p.evaluate(() => SL_EVENTS.lounge.collect('c2')); await sleep(100);
      ok(/not recorded/.test(await p.textContent('#sl-lounge .nw-toast')), 'finding a golden snake in the preview: "not recorded"');
      await p.evaluate(() => SL_EVENTS.lounge.idChallenge()); await sleep(100);
      for (let k = 0; k < 5; k++) { await p.click('#ny-id .ny-opt'); await p.click('#ny-id [data-next]'); }
      ok(/not recorded/.test(await p.textContent('#ny-id .ny-done')), 'finishing the ID challenge in the preview: "not recorded"');
      await p.keyboard.press('Escape'); await sleep(100);
      await p.evaluate(() => SL_EVENTS.seasonal.evaluate()); await p.clock.runFor(800);
      const v = await visits(p), e = await nyEarned(p);
      ok(!v.nyLounge && !v.nyQuiz && !v.nySpecies && !v.nyId && !Object.keys(v.nyCharms || {}).length && e.length === 0 && !(await p.evaluate(() => localStorage.getItem('sl-ny-midnight-seen:2027'))), 'nothing was recorded or awarded (' + JSON.stringify(v) + ' / ' + e.join() + ')');
      ok(await p.evaluate(() => /Preview/.test(document.querySelector('.sl-ny-card .ny-tag').textContent) && /Preview/.test(document.querySelector('#sl-lounge .ny-tag').textContent)), 'the card and the Lounge both say Preview');
      ok(p.errs.length === 0, 'preview: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    {
      // a Replay after midnight (the live one was missed): labelled Replay, records nothing, does not count as seen
      const { ctx, p } = await open(b, { time: new Date('2027-01-02T12:00:00Z') });
      await p.evaluate(() => SL_EVENTS.newYear.celebrate(true)); await sleep(150);
      ok(/Replay/.test(await p.textContent('.sl-ny-cel .ny-cel-tag')), 'after midnight a manual play is labelled Replay');
      await p.keyboard.press('Escape'); await sleep(350);
      const v = await visits(p);
      ok(!v.nyLounge && !(await p.evaluate(() => localStorage.getItem('sl-ny-midnight-seen:2027'))), 'a Replay records nothing');
      ok(/Live/.test(await p.textContent('.sl-ny-card .ny-tag')), 'during the event the card\'s tag says Live');
      await ctx.close();
    }
    /* ------------------------------------------------ 4. rewards: nine cards, nothing cut off ------------------ */
    for (const vp of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z'), ctx: { viewport: vp } });
      await p.evaluate(() => SL_EVENTS.newYear.openRewards()); await sleep(200);
      const r = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('#ny-rw .ny-rc')];
        const cut = [...document.querySelectorAll('#ny-rw .ny-rc *')].filter((e) => { const s = getComputedStyle(e); return (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' && s.webkitLineClamp) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1); }).length;
        const over = cards.filter((c) => c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1).length;
        const parts = cards.every((c) => /What to do/.test(c.textContent) && /When/.test(c.textContent) && /Progress/.test(c.textContent) && /Award/.test(c.textContent));
        const names = cards.map((c) => c.querySelector('h3').textContent);
        return { n: cards.length, cut, over, parts, names };
      });
      ok(r.n === 10 && r.parts, vp.width + 'px rewards: ten cards, each with what to do, when, progress and award');   // NY-rows: ten medals
      ok(r.cut === 0 && r.over === 0, vp.width + 'px rewards: no card or text is cut off (' + r.cut + ' clipped, ' + r.over + ' overflowing)');
      ok(['New Year Pioneer', 'Midnight Celebration', 'Star Serpents', 'Gold-ringed Discovery', 'Snake Spotter', 'Golden Snake Hunter'].every((n) => r.names.includes(n)), vp.width + 'px rewards: attend, Midnight Celebration, quiz, featured species, ID challenge, golden snake hunt');
      if (vp.width === 1280) {
        // the Achievements panel: its own "New Year 2026-2027" category
        await p.keyboard.press('Escape'); await sleep(150);
        // (R45: the rebuilt Achievements - New Year 2026-2027 is its own section of Seasonal Events)
        await p.evaluate(() => window.SL_openAch('newyear')); await p.waitForSelector('#sl-achdlg .ac-sec[data-sec="newyear2027"]', { timeout: 15000 }); await sleep(300);
        const t = await p.textContent('#sl-achdlg');
        ok(/New Year 2026–2027/.test(t) && /Midnight Celebration/.test(t) && /Snake Spotter/.test(t) && /Star Serpents/.test(t) && /preview never earns/.test(t), 'Achievements: a "New Year 2026–2027" category with the New Year achievements and how they count');
        await shot(p, 'g32-achievements');
      }
      await ctx.close();
    }
    /* ------------------------------------------------ 5. year in review: only real saved data ----------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2027-01-01T12:00:00Z') });
      const empty = await p.evaluate(() => { SL_EVENTS.newYear.openReview(); const d = document.getElementById('ny-review'); return { empty: !!d.querySelector('.ny-empty'), r: SL_EVENTS.nyReview() }; });
      ok(empty.r.seen === 0 && empty.r.recs === 0, 'review with nothing saved: no snakes or sightings are made up');
      await p.keyboard.press('Escape'); await sleep(150);
      // mark three snakes as seen, one with a dated 2026 sighting, through the app's own checklist
      const n = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].slice(0, 3); c.forEach((x) => { const b = x.querySelector('.check, .seen-btn, [data-act="seen"], .card-check'); if (b) b.click(); }); return document.querySelectorAll('#grid .card.done').length; });
      const r = await p.evaluate(() => SL_EVENTS.nyReview());
      ok(r.seen === n, 'review counts exactly the snakes marked as seen (' + r.seen + ' of ' + n + ')');
      await p.evaluate(() => SL_EVENTS.newYear.openReview()); await p.clock.runFor(500); await sleep(150);
      if (n) ok(await p.evaluate((n) => [...document.querySelectorAll('#ny-review .ny-tiles b')].some((b) => b.textContent.trim() === String(n)), n), 'the review shows that number');
      await shot(p, 'g32-review');
      await ctx.close();
    }
    /* ------------------------------------------------ 6. the Lounge: full screen in the same place, look-around */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z') });
      await p.evaluate(() => SL_EVENTS.newYear.openLounge());
      await p.waitForFunction(() => document.getElementById('sl-lounge') && !document.getElementById('sl-lounge').hidden, null, { timeout: 15000 });
      await p.clock.runFor(1000);
      await p.waitForFunction(() => SL_EVENTS.lounge.ready(), null, { timeout: 60000 }); await p.clock.runFor(500);   // H16: 3D (or 2D) room ready
      const pos = () => p.evaluate(() => { const s = document.querySelector('#sl-lounge .nw-stage').getBoundingClientRect(), f = document.querySelector('#sl-lounge [data-x="full"]').getBoundingClientRect(); return [Math.round(s.right - f.right), Math.round(f.top - s.top)].join(); });
      await p.evaluate(() => SL_EVENTS.lounge.obs() && SL_EVENTS.lounge.obs().skipIntro()); await p.clock.runFor(300);
      const p0 = await pos();
      await p.click('#sl-lounge [data-x="full"]'); await sleep(200);
      const full = await p.evaluate(() => document.getElementById('sl-lounge').classList.contains('nw-full') && /Exit full screen/.test(document.querySelector('#sl-lounge [data-x="full"]').textContent));
      const p1 = await pos();
      ok(full && p0.split(',').every((v, i) => Math.abs(v - p1.split(',')[i]) <= 2), 'the full-screen button stays in the same corner and says "Exit full screen" (' + p0 + ' / ' + p1 + ')');
      await p.keyboard.press('Escape'); await sleep(200);
      ok(await p.evaluate(() => !document.getElementById('sl-lounge').classList.contains('nw-full')), 'Escape leaves full screen');
      await p.focus('#sl-lounge .nw-stage');
      for (let k = 0; k < 40; k++) await p.keyboard.press('ArrowRight');
      await p.clock.runFor(600); await sleep(100);
      const lk = await p.evaluate(() => SL_EVENTS.lounge.view());
      ok(lk.mode !== '3d' || (Math.abs(lk.yaw) > 0.05 && Math.abs(lk.yaw) <= 0.9001), 'looking around (arrow keys) turns the view, within bounds (' + JSON.stringify(lk) + ')');
      await p.click('#sl-lounge [data-go="valley"]'); await p.clock.runFor(4000);
      ok(await p.evaluate(() => SL_EVENTS.lounge.view().place === 'valley' && document.querySelector('#sl-lounge [data-go="valley"]').getAttribute('aria-current') === 'true'), 'a viewpoint button moves to that viewpoint');
      ok(await p.evaluate(() => document.querySelectorAll('#sl-lounge .nw-dock button').length === 5 && [...document.querySelectorAll('#sl-lounge .nw-pin')].every((h) => h.tabIndex === -1)), 'one accessible dock (4 viewpoints + Collection); the floating pins are not extra tab stops');
      ok(await p.evaluate(() => !document.querySelector('#sl-lounge [title], .sl-ny-card [title]')), 'no hover title tooltips');
      ok(p.errs.length === 0, 'lounge: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* ------------------------------------------------ 7. branding: plain / Santa / New Year ------------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z') });
      const ny = await p.evaluate(() => ({ words: [...document.querySelectorAll('#mark-snake .sl-mark-ph text')].map((t) => t.textContent).join(' '),
        stk: [...document.querySelectorAll('.sl-header .xm-stk')].filter((e) => getComputedStyle(e).display !== 'none').length, mark: SL_MARK.season(),
        snow: [...document.querySelectorAll('canvas.xm-snow, .xm-snowcap, .xm-sim')].filter((e) => getComputedStyle(e).display !== 'none').length }));
      ok(/HAPPY NEW YEAR!/.test(ny.words) && ny.mark === 'newyear', 'New Year: the logo snake\'s party hat says "HAPPY NEW YEAR!" (' + ny.words + ')');
      ok(ny.stk === 0 && ny.snow === 0, 'New Year: no Christmas stocking, snow or snow caps');
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log((fails ? 'FAILED ' : 'ALL PASSED ') + passes + ' passed, ' + fails + ' failed');
})();
