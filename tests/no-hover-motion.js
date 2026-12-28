// v6.51 (Eduardo, 1 Dec 2026: "delete the effect of hovering a button and it goes up and down with colours, and delete
// this for all the buttons"): hovering anything on SnakeList may change its colour or border (instantly or with a short
// fade) - never move it (transform / translate / scale / rotate / top / left / margin), never slide or swap a picture or
// gradient (background-image / -position / -size), never start an animation, and the same for its ::before / ::after.
// The probe hovers every visible button, link, door and tile on the main page, in the Christmas Cabin (and its task /
// decoration panels), in the Advent Calendar and in the Christmas welcome panel, with Christmas live (the real date
// during the event, otherwise 2 Dec 2026), and compares each element's styles and box with and without the mouse on it.
// Like tests/events.js it needs no web server: the repo's files are served from disk (page.route).
// Run: python3 build-site.py && python3 tools/build-christmas.py, then  node tests/no-hover-motion.js [screenshot-dir]
//      (SL_ROOT=<folder> serves another copy of the site, e.g. an older version, to compare)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.env.SL_ROOT || path.join(__dirname, '..')), HOST = 'http://snakelist.test/';
const SHOTS = process.argv[2] || null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.webm': 'audio/webm' };
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = Date.now(), XS = Date.parse('2026-12-01T00:00:00Z'), XE = Date.parse('2027-01-01T00:00:00Z');
const T = now >= XS && now < XE ? now : Date.parse('2026-12-02T12:00:00Z');

// everything a hover must not change (on the element and on its ::before / ::after)
const PROPS = ['transform', 'translate', 'scale', 'rotate', 'top', 'left', 'bottom', 'right', 'marginTop', 'marginLeft', 'backgroundImage', 'backgroundPosition', 'backgroundSize', 'animationName'];
const CANDIDATES = 'button, a[href], [role="button"], summary, .chip, .tab-btn, .sl-ev-door, .sl-ev-tile, .sl-ev-rbox, .xa-tile, .sla-card, .xc-present, .xc-hot, [data-act], label.sl-lv-opt, .quiz-level-btn';

async function open(b) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Europe/Lisbon', reducedMotion: 'no-preference' });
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
    localStorage.setItem('sl-consent', 'essential');
    if (!sessionStorage.getItem('hov-welcome')) localStorage.setItem('sl-xmas-welcome-seen:xmas2026', '1'), localStorage.setItem('sl-ann:xmas-extended-2027', '1'); localStorage.setItem('sl-season:seen:xmas2027', '1'); localStorage.setItem('sl-season:seen:newyear2027', '1');
  });
  await p.clock.install({ time: T });
  await p.goto(HOST + 'index.html', { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time.trusted() && SL_EVENTS.live && SL_EVENTS.advent && window.XM && XM.cabin, null, { timeout: 60000 });
  return { ctx, p };
}

// marks the hoverable, visible, uncovered candidates inside `scope` with data-hov="<n>" and returns how many
const mark = (p, scope, max) => p.evaluate(([scope, sel, max]) => {
  document.querySelectorAll('[data-hov]').forEach((e) => e.removeAttribute('data-hov'));
  const root = scope ? document.querySelector(scope) : document; if (!root) return 0;
  let n = 0;
  for (const el of root.querySelectorAll(sel)) {
    if (n >= max) break;
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || r.top < 2 || r.left < 2 || r.bottom > innerHeight - 2 || r.right > innerWidth - 2) continue;
    const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!h || !(h === el || el.contains(h))) continue;
    if (el.parentElement && el.parentElement.closest('[data-hov]')) continue; // one per nest (the outer one is hovered anyway)
    el.setAttribute('data-hov', String(n++));
  }
  return n;
}, [scope, CANDIDATES, max]);

const snap = (p, i) => p.evaluate(([i, props]) => {
  const el = document.querySelector('[data-hov="' + i + '"]'); if (!el) return null;
  const o = {}, r = el.getBoundingClientRect();
  o.box = [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 2) / 2).join(',');
  for (const ps of ['', '::before', '::after']) {
    const cs = getComputedStyle(el, ps || null);
    if (ps && (cs.content === 'none' || cs.content === 'normal')) continue;
    for (const k of props) o[(ps || 'self') + ' ' + k] = cs[k];
  }
  o.label = (el.id ? '#' + el.id : '') + (el.className && el.className.baseVal === undefined ? '.' + String(el.className).trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 24) + '"';
  o.at = [r.left + r.width / 2, r.top + r.height / 2];
  // G25 (4 Dec 2026, Eduardo: "the card pop-up effect sucks now - make it how it used to be"): a checklist card under the
  // mouse lifts 3 px and grows to 1.035 again, and the buttons / tags on it (inside it, or laid over it in #fav-layer /
  // #td-layer) move with it - that one movement is allowed (checked below: only their box changes, by the card's growth)
  o.inCard = !!el.closest('#grid .card, #fav-layer, #td-layer');
  return o;
}, [i, PROPS]);

async function probe(p, name, scope, max) {
  const n = await mark(p, scope, max || 140);
  const bad = [];
  await p.mouse.move(1278, 898); await sleep(400);
  const base = []; for (let i = 0; i < n; i++) base.push(await snap(p, i));
  let tried = 0;
  for (let i = 0; i < n; i++) {
    const a = base[i]; if (!a) continue;
    await p.mouse.move(a.at[0], a.at[1]); await sleep(320);
    const h = await snap(p, i); if (!h) continue;
    tried++;
    let diff = Object.keys(a).filter((k) => k !== 'at' && k !== 'label' && k !== 'inCard' && a[k] !== h[k]);
    if (a.inCard && diff.length === 1 && diff[0] === 'box') { const w0 = +a.box.split(',')[2], w1 = +h.box.split(',')[2]; if (w0 > 0 && Math.abs(w1 / w0 - 1.035) < 0.03) diff = []; }
    if (diff.length) bad.push(a.label + ': ' + diff.map((k) => k + ' [' + String(a[k]).slice(0, 60) + ' -> ' + String(h[k]).slice(0, 60) + ']').join('; '));
    await p.mouse.move(1278, 898); await sleep(60);
  }
  if (bad.length) console.log('   ' + bad.slice(0, 40).join('\n   '));
  ok(tried >= Math.min(3, n) && !bad.length, name + ': ' + tried + ' hovered, ' + bad.length + ' with movement / sliding colour');
  return { tried, bad };
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    const { ctx, p } = await open(b);
    // the main page: the top (header, tabs, hero / countdown), then the species cards
    await p.evaluate(() => scrollTo(0, 0)); await sleep(500);
    await probe(p, 'main page (opening photo)');
    await p.evaluate(() => { const h = document.getElementById('sl-hero'); scrollTo(0, h && !h.hidden ? h.getBoundingClientRect().bottom + scrollY : 0); }); await sleep(900);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'hover-main.png') });
    await probe(p, 'main page (header, tabs, countdown, filters)');
    await p.evaluate(() => scrollBy(0, 600)); await sleep(700);
    await probe(p, 'main page (further down)');
    await p.evaluate(() => { const g = document.getElementById('grid'); if (g) g.scrollIntoView({ block: 'start' }); scrollBy(0, -120); }); await sleep(800);
    await probe(p, 'species cards', '#grid', 90);
    // the Christmas Cabin, its tasks and decorations panels
    await p.evaluate(() => XM.cabin.open(true)); await sleep(1200);
    // H13: the first visit walks in through the front door - wait until that is over (the room settles into place)
    await p.waitForFunction(() => !document.querySelector('#xm-cabin .xc-entry') && !document.querySelector('#xm-cabin .xc-stage').getAnimations().length, null, { timeout: 15000 }).catch(() => {}); await sleep(300);
    await probe(p, 'Christmas Cabin', '#xm-cabin');
    await p.evaluate(() => XM.cabin.showTasks()); await sleep(700);
    await probe(p, 'Cabin: Christmas tasks', '#xm-cabin');
    await p.evaluate(() => XM.cabin.showDecos()); await sleep(700);
    await probe(p, 'Cabin: My decorations', '#xm-cabin');
    await p.evaluate(() => XM.cabin.close()); await sleep(500);
    // the Advent Calendar
    await p.evaluate(() => SL_EVENTS.advent.open()); await sleep(1200);
    await probe(p, 'Advent Calendar', '.sl-ev-dlg');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'hover-advent.png') });
    await p.keyboard.press('Escape'); await sleep(400);
    // the Christmas welcome panel
    await p.evaluate(() => { document.querySelectorAll('.sl-ev-dlg').forEach((d) => d.close && d.close()); XM.welcome(); }); await sleep(1000);
    await probe(p, 'Christmas welcome panel', '#xm-welcome, #sl-ann');
    ok(!p.errs.length, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  } finally { await b.close(); }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
