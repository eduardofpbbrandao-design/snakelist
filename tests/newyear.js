// New Year 2026-27 preview, round 2 (Eduardo 2026-11-30), updated for the G32 redesign (midnight navy, forest green,
// champagne gold, silver; the compact card, nine rewards, the layered Lounge with one action list): the strong countdown with the final ten seconds, the midnight celebration (and reduce motion), the rewards
// strip, the Midnight Lounge (events/lounge.js), SnakeList's little snake as one branding component (window.SL_MARK:
// plain / Santa hat / party hat) in the header and on the cover, phones, and the installed app's manifest and
// December icon (build-site.py -> app/*.webmanifest, sw.js).
// Run: python3 build-site.py && python3 tools/build-christmas.py, then  node tests/newyear.js [screenshot-dir]
// Like tests/events.js it needs no web server: the repo's files are served from disk (page.route) and the "server"
// Date header the app trusts follows the fake clock (page.clock). No real dates or user data are touched.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NY = { 'sl-art-preview-newyear': '1' };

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
    // (the Christmas welcome panel counts as seen: it would sit over the tabs)
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (seed && !sessionStorage.getItem('seeded')) { Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); sessionStorage.setItem('seeded', '1'); }
  }, o.seed || null);
  if (o.time) await p.clock.install({ time: o.time });
  await p.goto(HOST + 'index.html' + (o.query != null ? o.query : '?preview=events&christmas'), { waitUntil: 'load', timeout: 120000 });
  if (o.query === '') await p.waitForFunction(() => window.SL_MARK && document.querySelector('.sl-header .sl-title'), null, { timeout: 40000 });
  else await p.waitForFunction(() => window.SL_EVENTS && window.SL_EVENTS.cursor && SL_EVENTS.time.trusted(), null, { timeout: 40000 });
  return { ctx, p };
}
const shot = async (p, name, opt) => { if (SHOTS) await p.screenshot(Object.assign({ path: path.join(SHOTS, name + '.png') }, opt || {})); };
// past the cover photo ("Explore the species"), so the header and the card can be photographed
const past = async (p) => { await p.evaluate(() => { const b = document.getElementById('hero-go-btn'); if (b) b.click(); }); await p.clock.runFor(2500); await sleep(400); };
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
// the logo on one line (its height is about one line of its font) and the party hat shown on its S
const logoState = (p, sel) => p.evaluate((sel) => {
  const t = document.querySelector(sel); if (!t) return null;
  const s = t.querySelector('svg.snake-s, .hero-mark svg'), r = t.getBoundingClientRect(), fs = parseFloat(getComputedStyle(t).fontSize);
  return { oneLine: r.height < fs * 1.7, hat: s ? getComputedStyle(s).getPropertyValue('--sl-ph-o').trim() : null, santa: s ? getComputedStyle(s).getPropertyValue('--xm-hat-o').trim() : null, w: r.width };
}, sel);

/* ------------------------------------------------------------------ 1. the manifest and the December icon (no browser) */
async function manifestTests() {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/snakelist.webmanifest'), 'utf8'));
  ok(m.display === 'standalone' && JSON.stringify(m.display_override) === JSON.stringify(['window-controls-overlay', 'standalone', 'minimal-ui']), 'manifest: an app window (standalone; window-controls-overlay first, minimal-ui as the fallback)');
  ok(m.id === '/' && m.theme_color && m.background_color, 'manifest: the same app id, theme and background colours');
  ok(m.icons.length === 3 && m.icons.every((i) => /\?v=[0-9a-f]{8}$/.test(i.src) && fs.existsSync(path.join(ROOT, 'app', i.src.split('?')[0]))), 'manifest: every icon address carries its own content hash (?v=) and exists');
  ok(fs.readFileSync(path.join(ROOT, 'app/manifest.webmanifest'), 'utf8') === fs.readFileSync(path.join(ROOT, 'app/snakelist.webmanifest'), 'utf8'), 'the older manifest name is the same file');
  ['icon-192-xmas.png', 'icon-512-xmas.png', 'icon-maskable-512-xmas.png'].forEach((f) => ok(fs.existsSync(path.join(ROOT, 'app', f)), 'Christmas app icon ' + f));
  // the offline helper's manifest answer, run in a sandbox with a fake clock
  const src = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const CFG = require(path.join(ROOT, 'events', 'config.js')), X = CFG.events.filter((e) => e.id === 'xmas2026')[0];
  async function manifestAt(t) {
    const H = {}, store = new Map();
    const cache = { match: async (k) => store.get(String(k.url || k)), put: async (k, v) => { store.set(String(k.url || k), v); }, keys: async () => [], add: async () => {} };
    class FakeDate extends Date { static now() { return t; } }
    const sb = { self: { addEventListener: (n, f) => { H[n] = f; }, skipWaiting() {}, clients: { claim() {}, get: async () => null, matchAll: async () => [] }, location: { origin: 'https://snakelist.com' } },
      caches: { open: async () => cache, match: async (k) => cache.match(k), keys: async () => [], delete: async () => true },
      fetch: async () => new Response(fs.readFileSync(path.join(ROOT, 'app/snakelist.webmanifest')), { headers: { 'Content-Type': 'application/manifest+json' } }),
      Response, Request, URL, Promise, setTimeout, clearTimeout, JSON, Date: FakeDate, console };
    sb.location = sb.self.location;
    vm.runInNewContext(src, sb);
    let out = null;
    await H.fetch({ request: new Request('https://snakelist.com/app/snakelist.webmanifest'), respondWith: (pr) => { out = pr; }, waitUntil() {}, resultingClientId: '' });
    return JSON.parse(await (await out).text());
  }
  ok(/const XMAS = \{"win": \[\d+, \d+\]/.test(src), 'sw.js knows the Christmas window and icons (from events/config.js)');
  const dec = await manifestAt(Date.parse('2026-12-10T12:00:00Z')), nov = await manifestAt(Date.parse(X.start) - 60000), jan = await manifestAt(Date.parse(X.end) + 60000);
  ok(dec.icons.every((i) => /-xmas\.png\?v=/.test(i.src)) && dec.icons.some((i) => i.purpose === 'maskable'), 'in December the app manifest carries the Christmas icons (incl. maskable)');
  ok(nov.icons.every((i) => /-b\.png\?v=/.test(i.src)), 'a minute before the Christmas start: the normal icons');
  ok(jan.icons.every((i) => /-b\.png\?v=/.test(i.src)), 'after Christmas: the normal icons again');
  ok(dec.name === 'SnakeList' && dec.id === '/' && dec.display === 'standalone', 'only the icons change (same name, id, display)');
}

(async () => {
  await manifestTests();
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    /* -------------------------------------------------------------- 2. no preview: the plain little snake ------------ */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-11-30T20:00:00Z'), query: '' });
      await p.clock.runFor(1500);
      ok(await p.evaluate(() => !!window.SL_MARK && SL_MARK.season() === '' && !document.documentElement.hasAttribute('data-sl-mark')), 'normal days: SL_MARK is there and the little snake is plain');
      const lg = await logoState(p, '.sl-header .sl-title');
      ok(lg && lg.oneLine && lg.hat !== '1', 'normal days: the header wordmark on one line, no party hat');
      ok(await p.evaluate(() => !document.getElementById('tab-lounge') && !document.querySelector('.sl-ny-card')), 'normal days: no Midnight Lounge, no New Year card');
      ok(await p.evaluate(() => !(window.SL_EVENTS && SL_EVENTS.newYear && SL_EVENTS.newYear.active()) && !(window.SL_EVENTS && SL_EVENTS.lounge)), 'normal days: the New Year preview is not active, the Lounge not even loaded');
      // the installed app (html.sl-installed, set when the page runs in display-mode standalone): no website-only bits
      const web = await p.evaluate(() => ['.sl-browse', '.sl-foot-ins'].map((s) => getComputedStyle(document.querySelector(s)).display));
      await p.evaluate(() => document.documentElement.classList.add('sl-installed'));
      const app = await p.evaluate(() => ({ hid: ['.sl-browse', '.sl-foot-ins', '#install-btn'].map((s) => getComputedStyle(document.querySelector(s)).display), os: getComputedStyle(document.documentElement).overscrollBehaviorY,
        sel: getComputedStyle(document.querySelector('.tab-btn')).userSelect }));
      ok(web.every((d) => d !== 'none'), 'website: the A-Z species links and "Install app" are shown');
      ok(app.hid.every((d) => d === 'none') && app.os === 'none' && app.sel === 'none', 'installed app: no species-index links, no Install button or footer link, no rubber-band page pull, tabs not text-selectable');
      await ctx.close();
    }
    /* -------------------------------------------------------------- 3. Christmas: the Santa hat ------------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-05T12:00:00Z') });
      await p.waitForFunction(() => document.documentElement.classList.contains('xm'), null, { timeout: 20000 });
      await p.clock.runFor(1500);
      ok(await p.evaluate(() => SL_MARK.season() === 'xmas' && document.documentElement.getAttribute('data-sl-mark') === 'xmas'), 'Christmas: the little snake\'s season is "xmas"');
      const lg = await logoState(p, '.sl-header .sl-title');
      ok(lg && lg.oneLine && lg.hat === '0' && lg.santa !== '0', 'Christmas: the Santa hat shows (no party hat), wordmark on one line');
      ok(await p.evaluate(() => !document.querySelector('.sl-ny-card') && !document.getElementById('tab-lounge')), 'Christmas without the New Year preview: no New Year card or Lounge');
      await shot(p, 'brand-xmas-header', { clip: { x: 0, y: 0, width: 1280, height: 260 } });
      await ctx.close();
    }
    /* -------------------------------------------------------------- 4. New Year preview, desktop ------------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z'), seed: NY });
      await p.waitForFunction(() => SL_EVENTS.newYear && document.querySelector('.sl-ny-card .ny-c'), null, { timeout: 20000 });
      await p.clock.runFor(1500);
      const st = await p.evaluate(() => ({ top: document.querySelector('.sl-ny-top').textContent, card: document.querySelector('.sl-ny-card').textContent,
        items: SL_EVENTS.newYear.rewards().length, rws: (document.querySelector('.sl-ny-card [data-rws]') || {}).textContent || '', mark: document.documentElement.getAttribute('data-sl-mark'),
        bg: getComputedStyle(document.querySelector('.sl-ny-card')).backgroundImage, tok: getComputedStyle(document.querySelector('.sl-ny-card')).getPropertyValue('--ev-d').trim() }));
      ok(/^\s*Happy New Year\s+2026–2027\s*$/.test(st.top), 'banner: "Happy New Year 2026–2027", said once (' + st.top.trim() + ')');
      ok(/Countdown to 2027/.test(st.card) && /Preview|Live/.test(st.card) && /Lisbon/.test(st.card), 'card: countdown to 2027, its status tag, midnight in Lisbon');
      ok(st.items === 11 && /^\d+ of 11 earned$/.test(st.rws.trim()), 'card: a Rewards button with the eleven New Year rewards summed up (' + st.rws + ')');   // H16: +Lucky Charm Hunter, +Firework Maker
      ok(st.mark === 'newyear', 'New Year: the little snake\'s season is "newyear"');
      ok(!/15, 74, 53|30, 122, 85/.test(st.bg), 'its own palette: navy / gold / silver (no Christmas green)');
      const hd = await logoState(p, '.sl-header .sl-title');
      ok(hd && hd.oneLine && hd.hat === '1' && hd.santa === '0', 'header: the little snake wears the party hat (not the Santa hat), wordmark on one line');
      ok(await p.evaluate(() => !!document.querySelector('#mark-snake .sl-mark-ph')), 'the party hat is drawn once, inside the logo symbol (one component)');
      // the cover's wordmark
      const hero = await logoState(p, '#sl-hero .hero-title');
      ok(!hero || (hero.oneLine && hero.hat === '1'), 'cover: the wordmark keeps one line and wears the party hat' + (hero ? '' : ' (no cover in this view)'));
      if (hero) await shot(p, 'ny-desktop-hero');
      await past(p);
      await p.evaluate(() => document.querySelector('.sl-header').scrollIntoView());
      await shot(p, 'ny-desktop-header-card');
      // the Lounge
      await p.evaluate(() => document.querySelector('.sl-ny-card [data-ny="lounge"]').click());
      await p.waitForFunction(() => document.getElementById('sl-lounge') && !document.getElementById('sl-lounge').hidden, null, { timeout: 15000 });
      await p.clock.runFor(1200);
      // H16: the room is 3D where WebGL works (three.js fetched now); 2D otherwise - wait for whichever it is
      await p.waitForFunction(() => SL_EVENTS.lounge.ready(), null, { timeout: 60000 }); await p.clock.runFor(600);
      const lo = await p.evaluate(() => ({ on: document.body.classList.contains('sl-lounge-on'), tab: (document.getElementById('tab-lounge') || {}).getAttribute && document.getElementById('tab-lounge').getAttribute('aria-current'),
        url: location.search, cd: document.querySelector('#sl-lounge .nl-cd').textContent, hots: [...document.querySelectorAll('#sl-lounge .nl-hot')].map((h) => h.dataset.hot).sort().join(),
        acts: [...document.querySelectorAll('#sl-lounge .nl-acts [data-act]')].map((h) => h.dataset.act).join(),
        fw: !!SL_EVENTS.lounge.view().fw && (SL_EVENTS.lounge.mode() === '3d' ? !!document.querySelector('#sl-lounge .nl-scene canvas') : !!document.querySelector('#sl-lounge canvas.sl-ny-fw')), mode: SL_EVENTS.lounge.mode(), grid: getComputedStyle(document.getElementById('grid') || document.body).display, cabin: !document.getElementById('xm-cabin') || document.getElementById('xm-cabin').hidden }));
      ok(lo.on && lo.tab === 'page' && /tab=lounge/.test(lo.url), 'Lounge: opens as a tab (chosen, ?tab=lounge in the address)');
      ok(/^\d{2}:\d{2}:\d{2} to midnight$/.test(lo.cd), 'Lounge: the clock counts down to midnight (' + lo.cd + ')');
      ok(lo.hots === 'album,cabinet,clock,display,fwmaker,species,telescope,window' && lo.acts === 'telescope,charms,fwmaker,cabinet,species,album,window,display,clock,play', 'Observatory (' + lo.mode + '): eight things in the room and one action list (' + lo.acts + ')');
      ok(lo.fw && lo.cabin, 'Lounge: fireworks outside the window; the Christmas Cabin is closed');
      await shot(p, 'ny-lounge-desktop');
      // (achievement toasts may arrive and take the focus: it is set again right before Enter)
      for (let k = 0; k < 3 && !(await p.$('#ny-info')); k++) {
        await p.evaluate(() => document.querySelector('#sl-lounge .nl-acts [data-act="clock"]').focus());
        await p.keyboard.press('Enter'); await sleep(250);
      }
      const inf = await p.evaluate(() => { const d = document.getElementById('ny-info'); return d ? d.textContent : ''; });
      ok(/event is open|Preview/.test(inf) && /Midnight/.test(inf) && /2026/.test(inf) && /Why Lisbon/i.test(inf), 'clock (keyboard Enter): Event info - status, midnight in Lisbon, dates, the time-zone rule' + (inf ? '' : ' (no panel)'));
      if (!/Midnight/.test(inf)) console.log('   info: ' + inf.slice(0, 300));
      await shot(p, 'ny-lounge-info');
      await p.keyboard.press('Escape'); await sleep(150);
      ok(!(await p.$('#ny-info')), 'Escape closes the panel');
      await p.click('#sl-lounge .nl-acts [data-act="cabinet"]'); await sleep(200);
      ok(await p.evaluate(() => document.querySelectorAll('#nl-col .nl-col').length === 11 && /Christmas/.test(document.getElementById('nl-col').textContent)),'Collectibles: nine New Year badges and the Christmas collection');
      await p.click('#nl-col [data-inspect]'); await sleep(150);
      ok(await p.evaluate(() => !!document.querySelector('#nl-col .nl-one h3') && /What to do[\s\S]*When[\s\S]*Progress[\s\S]*Award/.test(document.getElementById('nl-col').textContent)), 'Collectibles: a badge can be inspected (what to do, when, progress, award)');
      await shot(p, 'ny-lounge-inspect');
      await p.click('#nl-col [data-back]'); await sleep(100);
      ok(await p.evaluate(() => document.querySelectorAll('#nl-col .nl-col').length === 11), '... and back to all collectibles');
      await p.keyboard.press('Escape'); await sleep(100);
      await p.click('#sl-lounge .nl-acts [data-act="display"]'); await sleep(200);
      ok(await p.evaluate(() => document.querySelectorAll('#ny-rw .ny-rc').length === 11 && document.querySelectorAll('#ny-rw [role=progressbar]').length === 11), 'Rewards: the eleven achievements with progress bars');
      await shot(p, 'ny-lounge-rewards');
      await p.keyboard.press('Escape'); await sleep(100);
      await p.click('#sl-lounge [data-act="fw"]'); await sleep(100);
      ok(await p.evaluate(() => document.querySelector('#sl-lounge [data-act="fw"]').getAttribute('aria-pressed') === 'false' && !document.querySelector('#sl-lounge canvas.sl-ny-fw') && JSON.parse(localStorage.getItem('sl-ny-lounge')).fw === false), 'the fireworks switch turns them off (remembered)');
      await p.click('#sl-lounge [data-act="fw"]');
      await p.click('#sl-lounge .nl-fs'); await sleep(150);
      ok(await p.evaluate(() => document.getElementById('sl-lounge').classList.contains('nl-full')), 'full screen');
      await p.keyboard.press('Escape'); await sleep(100);
      ok(await p.evaluate(() => !document.getElementById('sl-lounge').classList.contains('nl-full')), 'Escape leaves full screen');
      await p.click('#tab-guide'); await sleep(300);
      ok(await p.evaluate(() => document.getElementById('sl-lounge').hidden && !document.body.classList.contains('sl-lounge-on') && !document.querySelector('#sl-lounge canvas.sl-ny-fw') && (!SL_EVENTS.lounge.obs() || SL_EVENTS.lounge.obs().paused())), 'another tab closes the Observatory (its fireworks stop, the 3D room is paused)');
      if (await p.$('#tab-cabin')) {
        await p.click('#tab-lounge'); await sleep(300); await p.click('#tab-cabin'); await sleep(500);
        ok(await p.evaluate(() => document.getElementById('sl-lounge').hidden && !document.getElementById('xm-cabin').hidden), 'the Christmas Cabin and the Lounge never show together');
      }
      ok(p.errs.length === 0, 'desktop: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* -------------------------------------------------------------- 5. the final ten seconds and midnight ---------- */
    {
      // (loaded early, then the clock is held still: a slow machine cannot skip past the seconds being checked)
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T23:58:00Z'), seed: NY });
      await p.waitForFunction(() => SL_EVENTS.newYear && document.querySelector('.sl-ny-card'), null, { timeout: 20000 });
      await p.clock.pauseAt(new Date('2026-12-31T23:59:45Z'));
      const toTen = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display() - 9500);
      await p.clock.runFor(Math.max(0, Math.round(toTen)));
      await p.clock.runFor(600); await sleep(100);
      const ten = await p.evaluate(() => { const t = document.querySelector('.sl-ny-ten'); return t && { n: +t.querySelector('b').textContent, pe: getComputedStyle(t).pointerEvents, aria: t.getAttribute('aria-hidden') }; });
      ok(ten && ten.n >= 8 && ten.n <= 10 && ten.pe === 'none' && ten.aria === 'true', 'final ten seconds: a big ' + (ten && ten.n) + ' in the middle, never in the way (no clicks, hidden from screen readers)');
      ok(await p.evaluate(() => document.querySelector('.sl-ny-card').classList.contains('ny-soon')), 'the card\'s clock is marked in the last minute');
      await shot(p, 'ny-final-ten');
      const toThree = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display() - 2400);
      await p.clock.runFor(Math.max(0, Math.round(toThree))); await sleep(100);
      ok(await p.evaluate(() => { const t = document.querySelector('.sl-ny-ten'); return t && +t.querySelector('b').textContent <= 3 && t.classList.contains('last'); }), 'the last three seconds are brighter');
      const toZero = await p.evaluate(() => SL_EVENTS.newYear.midnight() - SL_EVENTS.time.display());
      await p.clock.runFor(Math.max(0, Math.round(toZero)) + 600); await sleep(200);
      ok(!!(await p.$('.sl-ny-cel')) && !(await p.$('.sl-ny-ten')), 'midnight: the celebration plays and the 10-1 is gone');
      ok(await p.evaluate(() => /Happy New Year 2027/.test(document.querySelector('.sl-ny-cel').textContent) && !!document.querySelector('.sl-ny-cel canvas') && !document.querySelector('.sl-ny-cel .ny-cel-tag')), 'celebration: "Happy New Year 2027" with fireworks (the live one: no Preview tag)');
      await p.clock.runFor(1200); await sleep(300);
      await shot(p, 'ny-midnight');
      await p.click('.sl-ny-cel [data-x]'); await p.clock.runFor(600); await sleep(100);
      ok(!(await p.$('.sl-ny-cel')) && /2027 in Lisbon/.test(await p.textContent('.sl-ny-card')), 'skippable; afterwards the card says "It\u2019s 2027 in Lisbon"');
      ok(p.errs.length === 0, 'midnight: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* -------------------------------------------------------------- 6. reduce motion ------------------------------ */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T21:00:00Z'), seed: NY, ctx: { reducedMotion: 'reduce' } });
      await p.waitForFunction(() => SL_EVENTS.newYear && document.querySelector('.sl-ny-card'), null, { timeout: 20000 });
      await p.evaluate(() => SL_EVENTS.newYear.celebrate(true)); await sleep(200);
      const rm = await p.evaluate(() => ({ old: getComputedStyle(document.querySelector('.sl-ny-yr .o')).display, anim: getComputedStyle(document.querySelector('.sl-ny-cel h2')).animationName, title: getComputedStyle(document.querySelector('.sl-ny-top .sl-ny-h')).animationName }));
      ok(rm.old === 'none' && rm.anim === 'none' && rm.title === 'none', 'reduce motion: no flip, no shimmer (still fireworks)');
      await shot(p, 'ny-midnight-reduced-motion');
      await p.keyboard.press('Escape'); await sleep(400);
      ok(!(await p.$('.sl-ny-cel')), 'reduce motion: Escape closes the celebration');
      await ctx.close();
    }
    /* -------------------------------------------------------------- 7. phones ------------------------------------- */
    for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z'), seed: NY, ctx: { viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } });
      await p.waitForFunction(() => SL_EVENTS.newYear && document.querySelector('.sl-ny-card .ny-c'), null, { timeout: 20000 });
      await p.clock.runFor(1200);
      const hd = await logoState(p, '.sl-header .sl-title');
      ok(hd && hd.oneLine && hd.hat === '1' && hd.w <= vp.width, vp.width + 'px: the wordmark fits on one line with its party hat');
      ok(await p.evaluate(() => { const b = document.querySelector('.sl-ny-top'), r = b.getBoundingClientRect(); return r.right <= innerWidth + 1 && b.querySelector('.sl-ny-h').getBoundingClientRect().height < 30; }), vp.width + 'px: the banner fits, its words on one line');
      ok(await noOverflow(p), vp.width + 'px: no sideways scrolling');
      ok(await p.evaluate(() => [...document.querySelectorAll('.sl-ny-card .ny-btn')].every((x) => x.getBoundingClientRect().height >= 40)), vp.width + 'px: the card\'s buttons are big enough to tap');
      await past(p);
      await p.evaluate(() => document.querySelector('.sl-ny-top').scrollIntoView());
      await shot(p, 'ny-phone-' + vp.width + '-header', { fullPage: false });
      await p.evaluate(() => document.querySelector('.sl-ny-card').scrollIntoView());
      await shot(p, 'ny-phone-' + vp.width + '-card');
      await p.evaluate(() => SL_EVENTS.newYear.openLounge());
      await p.waitForFunction(() => document.getElementById('sl-lounge') && !document.getElementById('sl-lounge').hidden, null, { timeout: 15000 });
      await p.clock.runFor(1200);
      ok(await noOverflow(p), vp.width + 'px: the Lounge fits (no sideways scrolling)');
      await p.evaluate(() => document.getElementById('sl-lounge').scrollIntoView());
      await shot(p, 'ny-phone-' + vp.width + '-lounge');
      ok(p.errs.length === 0, vp.width + 'px: no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    /* -------------------------------------------------------------- 8. preview switched off again ------------------- */
    {
      const { ctx, p } = await open(b, { time: new Date('2026-12-31T20:00:00Z'), seed: NY });
      await p.waitForFunction(() => document.getElementById('tab-lounge'), null, { timeout: 20000 });
      await p.evaluate(() => { if (window.SL_PREVIEWS && SL_PREVIEWS.set) SL_PREVIEWS.set('newyear', false); else localStorage.setItem('sl-art-preview-newyear', '0'); document.dispatchEvent(new CustomEvent('sl-previews-changed')); });
      await p.clock.runFor(1000); await sleep(100);
      ok(await p.evaluate(() => !document.getElementById('tab-lounge') && !document.querySelector('.sl-ny-card') && !document.documentElement.classList.contains('sl-ny') && (window.SL_LOGO ? SL_MARK.season() === SL_LOGO.today() : SL_MARK.season() !== 'newyear'))  /* (R58: on 31 Dec the New Year LOGO now shows by date for everyone - events/festival-dates.js - only the preview's look goes) */, 'preview off: the Lounge tab, the card and the party hat all go');
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log((fails ? 'FAILED ' : 'ALL PASSED ') + passes + ' passed, ' + fails + ' failed');
})();
