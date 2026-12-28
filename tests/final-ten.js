// v6.51 (Eduardo, 1 Dec 2026: "make SnakeList flash in the last 10 seconds"): the final ten seconds of a countdown
// (events/countdown.js finalTen) - here the Christmas Day countdown at 24 Dec 23:59:50 local time: a big 10 ... 1 in
// the middle (role=status, aria-live polite, never takes clicks), the countdown box glowing and the screen's edges
// flashing; with reduce motion only the numbers; gone at midnight. Simulated dates only (page.clock); no web server.
// Run: python3 build-site.py && python3 tools/build-christmas.py, then  node tests/final-ten.js [screenshot-dir]
//      (SL_ROOT=<folder> serves another copy of the site)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.env.SL_ROOT || path.join(__dirname, '..')), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(b, tz, time, reduced) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: tz, reducedMotion: reduced ? 'reduce' : 'no-preference' });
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
  await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-xmas-welcome-seen:xmas2026', '1'), localStorage.setItem('sl-ann:xmas-extended-2027', '1');
  });
  await p.clock.install({ time });
  await p.goto(HOST + 'index.html', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
  await p.evaluate(() => { const h = document.getElementById('sl-hero'); if (h && !h.hidden) scrollTo(0, h.getBoundingClientRect().bottom + scrollY); });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted() && document.getElementById('sl-ev-banner'), null, { timeout: 60000 });
  return { ctx, p };
}
const leftMs = (p) => p.evaluate(() => SL_EVENTS.countdownState().left);
const state = (p) => p.evaluate(() => {
  // (season-p24: for Christmas Day, New Year and Three Kings Day the final ten is the season one - events/season.js .sn-ten,
  // Eduardo's 24 Dec brief; other countdowns keep the v6.51 .sl-ev-ten. The checks read whichever is on the page.)
  const sn = document.querySelector('.sn-ten'), t = sn || document.querySelector('.sl-ev-ten'), e = document.querySelector('.sl-ev-edge'), bn = document.getElementById('sl-ev-banner');
  const ne = sn ? sn.querySelector('.sn-ten-n') : t;
  const r = ne && ne.getBoundingClientRect(), hit = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { season: !!sn, darkening: !!sn && document.documentElement.classList.contains('sn-ten-on'),
    ten: !!t, n: t ? +(sn ? ne : t.querySelector('b')).textContent : null, k: t ? t.querySelector(sn ? '.sn-ten-k' : '.sl-ev-ten-k').textContent : '',
    role: t && t.getAttribute('role'), live: t && t.getAttribute('aria-live'), pe: t && getComputedStyle(t).pointerEvents,
    secs: Math.floor(SL_EVENTS.countdownState().left / 1000), geo: r ? [r.left, r.top, r.width, r.height, document.documentElement.clientWidth, document.documentElement.clientHeight].map(Math.round).join(',') : '', under: !!(hit && t && !t.contains(hit)), mid: r ? Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2) < 8 && Math.abs(r.top + r.height / 2 - document.documentElement.clientHeight / 2) < (sn ? 40 : 8) : false   /* (season ten: its small label sits above the numeral) */,
    edge: !!(e && getComputedStyle(e).display !== 'none'), edgeAnim: e ? getComputedStyle(e).animationName : '',
    box: bn ? getComputedStyle(bn).animationName : '', flash: document.documentElement.classList.contains('sl-ev-final10'),
    banner: bn ? bn.textContent.replace(/\s+/g, ' ').slice(0, 80) : '' };
});

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    for (const tz of ['Europe/Lisbon', 'America/New_York']) {
      // 24 Dec 23:59:30 in that time zone (Lisbon = UTC in December; New York = UTC-5)
      const t0 = Date.parse('2026-12-24T23:59:30Z') + (tz === 'America/New_York' ? 5 * 3600e3 : 0);
      console.log('--- ' + tz + ': 24 Dec 23:59:30 local, counting to Christmas Day');
      const { ctx, p } = await open(b, tz, t0, false);
      let s = await state(p);
      let left = await leftMs(p);
      ok(!s.ten && !s.flash && left > 10500, Math.round(left / 1000) + ' seconds before: no 10 ... 1 yet, nothing flashing (' + s.banner + ')');
      await p.clock.runFor(Math.max(0, left - 9600)); await sleep(300); s = await state(p);
      ok(s.ten && s.n >= 8 && s.n <= 10 && s.mid, 'last ten seconds: a big ' + s.n + ' in the middle of the screen (' + s.k + ') ' + s.geo);
      ok(s.n === s.secs, 'the big number is the same as the countdown box\'s seconds (' + s.n + ' / ' + s.secs + ')');
      ok(s.role === 'status' && s.live === 'polite' && s.pe === 'none' && s.under, 'it is read out politely (role=status, aria-live=polite) and never takes clicks');
      // (season-p24: the season ten replaces the v6.51 edge flashing with the night sky darkening toward midnight - no flashes)
      ok(s.season ? (s.darkening && !s.edge) : (s.flash && s.edge && s.edgeAnim === 'sl-ev-edge' && s.box === 'sl-ev-boxglow'), s.season ? 'the season final ten: the screen darkens toward midnight, no flashing edges' : 'SnakeList flashes: the screen\'s edges and the countdown box glow in time');
      if (SHOTS && tz === 'Europe/Lisbon') await p.screenshot({ path: path.join(SHOTS, '3-after.png') });
      const seen = new Set([s.n]);
      for (let i = 0; i < 9; i++) { await p.clock.runFor(1000); await sleep(120); const x = await state(p); if (x.ten) seen.add(x.n); }
      const sq = [...seen]; ok(sq.includes(1) && sq.length >= 7 && sq.every((v, i) => i === 0 || v < sq[i - 1]), 'it counts down to 1, always going down (' + sq.join(' ') + ') - the test clock runs on during its own waits, so a second can pass between two looks');
      await p.clock.runFor(2500); await sleep(400); s = await state(p);
      ok(!s.ten && !s.flash && !s.edge, 'midnight: the 10 ... 1 and the flashing are gone (' + s.banner + ')');
      ok(!p.errs.length, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }
    console.log('--- reduce motion');
    {
      const { ctx, p } = await open(b, 'Europe/Lisbon', Date.parse('2026-12-24T23:59:30Z'), true);
      await p.clock.runFor(Math.max(0, (await leftMs(p)) - 7600)); await sleep(300); const s = await state(p);
      ok(s.ten && s.n >= 6 && s.n <= 8, 'reduce motion: the numbers are still there (' + s.n + ')');
      ok(!s.edge && (s.box === 'none' || s.box === ''), 'reduce motion: no flashing edges, no glowing box (' + s.box + ')');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, '3-after-reduced-motion.png') });
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
