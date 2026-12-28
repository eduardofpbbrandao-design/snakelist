// P17 homepage round (16 Dec 2026, docs/quality/home-p17.md):
//  A. P17-COUNT  the results line is counted from the cards: whole list = all species with living / extinct apart,
//                a narrowed list = how many match out of how many, and how many are on screen
//  B. P17-SHOWALL "Show all" sits beside "Show 60 more" on the whole list too, draws all 4,273 cards in a few chunks
//                (no task over 1.5 s, done in under 20 s on this machine), then the count says "all shown"
//  C. P17-OPEN   the very first visit opens on a random photo of the licensed hero set (several fresh visits differ)
//  D. P17-SNOW   the snow layer never takes taps, and no snow gap is cut for big boxes (the logo heading) any more
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/home-p17.js  (PART=A,B,...)
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9304) + '/';
const PART = (process.env.PART || 'A,B,C,D').split(',');
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const STATS = JSON.parse(fs.readFileSync(path.join(ROOT, 'about/stats.json'), 'utf8'));
const n = (x) => x.toLocaleString('en-US');

async function open(b, { w = 1366, h = 768, skip = true } = {}) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  if (skip) await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 180000 });
  return { ctx, p };
}
async function enter(p) {
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  await p.mouse.move(600, 400); await p.mouse.wheel(0, 100);
  await p.waitForFunction(() => document.getElementById('grid').getBoundingClientRect().height > 500, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
}
const rc = (p) => p.evaluate(() => document.getElementById('result-count').textContent);

(async () => {
  const b = await chromium.launch();
  try {
    if (PART.includes('A') || PART.includes('B') || PART.includes('D')) {
      const { ctx, p } = await open(b); await enter(p);
      const c = await p.evaluate(() => ({ C: window.SL_COUNTS, cards: document.querySelectorAll('#grid .card').length, ids: new Set([...document.querySelectorAll('#grid .card')].map((x) => x.dataset.id)).size }));
      if (PART.includes('A')) {
        ok(c.C && c.C.all === c.cards && c.ids === c.cards, `SL_COUNTS.all = every card (${c.cards}), all ids unique`);
        ok(c.C.living === STATS.living && c.C.all === STATS.species, `SL_COUNTS matches the build (${c.C.living} living of ${c.C.all})`);
        const t = await rc(p);
        ok(t === `${n(c.C.all)} species in SnakeList (${n(c.C.living)} living, ${n(c.C.gone)} extinct) · showing the first 60`, 'whole list: ' + t);
        await p.evaluate(() => { const i = document.getElementById('search'); i.value = 'cobra'; i.dispatchEvent(new Event('input')); });
        await p.waitForTimeout(1200);
        const t2 = await rc(p), shown = await p.evaluate(() => (window.SL_SHOWN_IDS || []).length);
        ok(new RegExp('^\\d+ species match(es)? · ' + n(c.C.all) + ' in SnakeList').test(t2) && !/living/.test(t2), 'narrowed list: ' + t2);
        ok(+t2.match(/^\d+/)[0] >= shown && shown > 0, `the count is the number listed (${shown} on screen)`);
        await p.evaluate(() => { const i = document.getElementById('search'); i.value = ''; i.dispatchEvent(new Event('input')); });
        await p.waitForTimeout(1200);
      }
      if (PART.includes('B')) {
        const vis = await p.evaluate(() => ({ more: !document.getElementById('more-btn').hidden, all: !document.getElementById('more-all-btn').hidden, txt: document.getElementById('more-all-btn').textContent }));
        ok(vis.more && vis.all && vis.txt === 'Show all', 'whole list: "Show all" beside "Show 60 more"');
        await p.evaluate(() => { window.__LT = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__LT.push(e.duration))).observe({ entryTypes: ['longtask'] }); });
        const t0 = Date.now();
        await p.click('#more-all-btn');
        await p.waitForFunction(() => document.getElementById('more-btn').hidden, null, { timeout: 90000 });
        const ms = Date.now() - t0;
        const r = await p.evaluate(() => ({ lt: window.__LT, shown: (window.SL_SHOWN_IDS || []).length, flex: [...document.querySelectorAll('#grid .card')].filter((x) => getComputedStyle(x).display !== 'none').length, allHidden: document.getElementById('more-all-btn').hidden }));
        const max = Math.max(0, ...r.lt);
        ok(r.shown === c.cards && r.flex === c.cards, `all ${c.cards} cards drawn (${r.flex} visible)`);
        ok(ms < 20000, `Show all finished in ${(ms / 1000).toFixed(1)} s`);
        ok(max < 1500, `no long task over 1.5 s (longest ${Math.round(max)} ms, ${r.lt.length} long tasks)`);
        ok(r.allHidden, 'the Show all button goes once everything is shown');
        const t = await rc(p);
        ok(/ · all shown$/.test(t), 'count after Show all: ' + t);
        // the page answers while long: a scroll moves it
        const y0 = await p.evaluate(() => scrollY); await p.mouse.wheel(0, 3000); await p.waitForTimeout(800);
        ok((await p.evaluate(() => scrollY)) > y0 + 1000, 'the long list scrolls');
      }
      if (PART.includes('D')) {
        const r = await p.evaluate(() => { const s = document.querySelector('.xm-side-all'); return s ? { pe: getComputedStyle(s).pointerEvents, z: getComputedStyle(s).zIndex } : null; });
        ok(!r || (r.pe === 'none' && +r.z < 0), 'snow layer: no taps, behind the page ' + JSON.stringify(r));
        const src = fs.readFileSync(path.join(ROOT, 'christmas/xmas.js'), 'utf8');
        ok(/function holeOK/.test(src) && /:not\(#grid \*\)/.test(src), 'snow gaps only for button-sized boxes outside the cards');
      }
      ok(!p.errs.length, 'no page errors ' + p.errs.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (PART.includes('C')) {
      const seen = new Set(); let list = null;
      for (let i = 0; i < 5; i++) {
        const ctx = await b.newContext(); const p = await ctx.newPage();
        await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
        await p.goto(BASE + 'index.html?sp=x', { waitUntil: 'commit' });
        await p.waitForFunction(() => window.SL_HERO && window.SL_HERO_PHOTOS, null, { timeout: 60000 });
        const r = await p.evaluate(() => ({ h: window.SL_HERO[0], list: window.SL_HERO_PHOTOS.map((x) => x[0]) }));
        list = r.list; seen.add(r.h); await ctx.close();
      }
      ok([...seen].every((h) => list.includes(h)), 'first visits open on photos of the hero set: ' + [...seen].join(', '));
      ok(seen.size >= 2, `the first photo is random (${seen.size} different in 5 fresh visits)`);
    }
  } finally { await b.close(); }
  console.log(`\n${passes} passed, ${fails} failed`);
})();
