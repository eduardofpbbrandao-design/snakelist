// Christmas art style v6.99 (docs/quality/xmas-v699.md): one design system, fabric Santa hats, lighter decorations.
//  - the Advent doors are one material (no slate-blue / cream doors), today's door is the cranberry one, a coming door
//    shows only its weekday under its number; the saved calendar is read from the same key and kept
//  - the dead inline hat families are gone from christmas/xmas.js and every photo hat still has its file
//  - the reward artwork still draws every reward (ids unchanged), the new wreath / garland / cane / plush are drawn
//  - off-screen decorations hold their animations still
//  - nothing pops up while the opening plays (a first visit, a door ready, games waiting)
// Run: python3 tools/build-christmas.py && python3 build-site.py, then  node tests/xmas-v699.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const DAY = 864e5, T0 = Date.parse('2026-12-01T00:00:00Z'), NOW = T0 + 8 * DAY + 12 * 3600e3;   // 9 December, 12:00 UTC
const AKEY = 'sl-ev-advent:xmas2026:local';
const door = (d) => ({ at: T0 + (d - 1) * DAY + 3600e3, via: 'day', run: d, ahead: 0, bonus: false });
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

async function context(b, opt) {
  const ctx = await b.newContext(opt || { viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) return r.fulfill({ status: 200, headers: { Date: new Date(NOW + 5000).toUTCString(), 'Cache-Control': 'no-store' }, body: '' });
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  return ctx;
}

(async () => {
  // build output
  const xjs = fs.readFileSync(path.join(ROOT, 'christmas/xmas.js'), 'utf8');
  ok(!/"hatSvgs"|"hatMinis"/.test(xjs), 'christmas/xmas.js no longer carries the unused inline hat families');
  const hats = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/christmas/hats/hats.json'), 'utf8'));
  const ph = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/christmas/photo-hats.json'), 'utf8'));
  const keys = Object.keys(ph).filter((k) => k[0] !== '_');
  ok(keys.every((k) => hats[k] && fs.existsSync(path.join(ROOT, 'christmas/hats', hats[k].f))), 'every photo with a hat entry has its hat file (' + keys.length + ')');
  ok(!/feComponentTransfer[^>]*type="discrete"/.test(fs.readFileSync(path.join(ROOT, 'christmas/hats', hats[keys[0]].f), 'utf8')), 'the hats are soft-shaded (no stepped, cel-like colour)');
  ok(fs.statSync(path.join(ROOT, 'christmas/xmas-corner-l.svg')).size < 220000, 'the cover corners are lighter than before (< 220 KB each)');

  const b = await chromium.launch();
  const seed = { [AKEY]: JSON.stringify({ doors: { 1: door(1), 2: door(2), 3: door(3), 4: door(4), 5: door(5), 6: door(6), 7: door(7) }, earned: 1, earnedUsed: 0, subUsed: 0 }) };
  let ctx = await context(b);
  let p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(([skip, seed]) => { if (!sessionStorage.getItem('t')) { skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); sessionStorage.setItem('t', '1'); } }, [SKIP, seed]);
  await p.clock.install({ time: NOW });
  await p.goto(HOST + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent && SL_EVENTS.time.trusted() && window.XM, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => SL_EVENTS.advent.open());
  await p.waitForSelector('.sl-ev-doors .sl-ev-door', { timeout: 15000 });
  await p.waitForTimeout(800);
  const doors = await p.evaluate(() => [...document.querySelectorAll('.sl-ev-doors > .sl-ev-door')].map((d) => ({ cls: d.className, bg: getComputedStyle(d).getPropertyValue('--da').trim(), when: (d.querySelector('.when') || {}).textContent || '' })));
  const locked = doors.filter((d) => /is-locked/.test(d.cls) && !/is-missed/.test(d.cls));
  const tones = new Set(locked.map((d) => d.bg.toLowerCase()));
  ok(doors.length === 24, '24 doors');
  ok(tones.size <= 2 && [...tones].every((c) => /^#(24613f|1e5739)$/.test(c)), 'coming doors are one material: evergreen tones only (' + [...tones].join(', ') + ')');
  const today = doors.find((d) => /is-open/.test(d.cls));
  ok(today && /^#c23a4c$/i.test(today.bg), "today's door is the cranberry one");
  ok(locked.length > 10 && locked.every((d) => /^[A-Za-z]{2,4}\.?$/.test(d.when.trim())), 'a coming door shows only its weekday under its number (e.g. "' + (locked[0] || {}).when + '")');
  ok(Object.keys((await p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), AKEY)).doors || {}).length === 7, 'the saved calendar (same key) still has its 7 doors');
  // reward artwork
  const art = await p.evaluate(() => {
    const C = SL_EVENTS.cfg, all = [], seen = {};
    (function walk(o, d) { if (!o || d > 5) return; if (Array.isArray(o)) return o.forEach((x) => walk(x, d + 1)); if (typeof o === 'object') { if (o.id && o.name && o.art && !seen[o.id]) { seen[o.id] = 1; all.push(o); } Object.values(o).forEach((x) => walk(x, d + 1)); } })(C, 0);
    const bad = all.filter((d) => { const s = SL_EVENTS.art.item(d, true); return !/^<svg[\s\S]*<\/svg>$/.test(s) || s.length < 300; }).map((d) => d.id);
    const get = (id) => SL_EVENTS.art.item(all.find((d) => d.id === id), true);
    return { n: all.length, bad, wreath: (get('milk-wreath').match(/<ellipse/g) || []).length, cane: /stroke-dasharray="6 7"/.test(get('b-mint-cane')), plush: /<circle[^>]*fill="#1a1410"/.test(get('scarf-python')), serp: !!SL_EVENTS.art.serpent };
  });
  ok(art.n >= 60 && !art.bad.length, 'every reward still draws (' + art.n + ' rewards' + (art.bad.length ? ', broken: ' + art.bad.join(',') : '') + ')');
  ok(art.wreath > 40, 'the wreath is a leafy wreath');
  ok(art.cane, 'the peppermint cane is drawn as a striped cane');
  ok(art.plush, 'the plush snakes have a face');
  ok(art.serp, 'the Legendary Christmas Serpent is still drawn');
  await p.keyboard.press('Escape');
  // off-screen decorations hold still
  await p.evaluate(() => window.scrollTo(0, 2600)); await p.waitForTimeout(1500);
  const paused = await p.evaluate(() => { const b = [...document.querySelectorAll('.xm-bulb')]; return { n: b.length, off: b.filter((x) => x.closest('.xm-off') && getComputedStyle(x).animationPlayState === 'paused').length }; });
  ok(paused.n > 0 && paused.off === paused.n, 'the cover\'s fairy lights pause while the cover is off screen (' + paused.off + '/' + paused.n + ')');
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(1500);
  const back = await p.evaluate(() => {
    const vis = [...document.querySelectorAll('.xm-bulb')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
    return { n: vis.length, run: vis.filter((x) => getComputedStyle(x).animationPlayState === 'running').length, rm: matchMedia('(prefers-reduced-motion: reduce)').matches };
  });
  ok(back.rm || (back.n > 0 && back.run === back.n), '...and twinkle again when it is back (' + back.run + '/' + back.n + ' on screen)');
  // tasks panel: a few games, the rest folded
  await p.evaluate(() => window.SL_XMAS_TASKS && SL_XMAS_TASKS.open()); await p.waitForTimeout(1200);
  const tk = await p.evaluate(() => ({ shown: document.querySelectorAll('.xt-root > .xt-cards > .xt-card').length, more: document.querySelectorAll('.xt-more .xt-card').length }));
  ok(tk.shown > 0 && tk.shown <= 4 && tk.more >= 0, 'the Christmas Tasks panel shows a few games (' + tk.shown + '), the rest folded under "More games" (' + tk.more + ')');
  ok(!errs.length, 'no page errors (' + errs.slice(0, 2).join(' | ') + ')');
  await ctx.close();

  // nothing pops up while the opening plays
  for (const phone of [false, true]) {
    ctx = await context(b, phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : undefined);
    p = await ctx.newPage();
    await p.addInitScript(() => {
      localStorage.setItem('sl-consent', 'essential'); window.__pops = [];
      // sample what is actually on screen (hidden dialogs that sit in the page do not count)
      const seen = new Set();
      const look = () => {
        if (window.__introDone) return;
        document.querySelectorAll('[role=dialog],[role=alertdialog],[class*=toast],.xm-panel,.xt-root,.sl-ev-panel,[class*=reveal]').forEach((n) => {
          const k = ((typeof n.className === 'string' ? n.className : '') + ' ' + n.id).trim();
          if (/sl-ev-pub|sl-hero/.test(k) || seen.has(n)) return; // the countdown banner and the opening photo itself are allowed
          const r = n.getBoundingClientRect(), cs = getComputedStyle(n);
          if (r.width < 8 || r.height < 8 || cs.visibility === 'hidden' || +cs.opacity < 0.05 || r.bottom <= 0 || r.top >= innerHeight || !(n.textContent || '').trim()) return;
          seen.add(n); window.__pops.push(k.slice(0, 60) + ': ' + (n.textContent || '').trim().slice(0, 60));
        });
        setTimeout(look, 200);
      };
      addEventListener('DOMContentLoaded', look);
    });
    await p.clock.install({ time: NOW });
    await p.goto(HOST + 'index.html', { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 }).catch(() => {});
    const pops = await p.evaluate(() => window.__pops);
    ok(!pops.length, (phone ? 'phone' : 'desktop') + ': no task / reward / Christmas pop-up while the opening plays' + (pops.length ? ' (' + pops.join(' | ') + ')' : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
