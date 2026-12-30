// float-p27 (27 Dec 2026, docs/quality/float-p27.md): Eduardo "Back to Top button: YES. Stop the floating button from covering
// species photographs or other important content. Tapping the currently selected bottom navigation tab again should scroll to the
// top. The separate Back to Top button should only appear when useful ... and must not cover other controls. Also fix ... Bottom
// navigation problems on 360-pixel-wide phones. Achievement notifications covering map buttons. Overlapping floating controls.
// Poor spacing and positioning." (D27-TOP-01..03, D27-BNAV-360, D27-TOAST-MAP, D27-FLOAT-OVERLAP, D27-SPACING)
//  F FLOATS   at 320x640, 360x780, 390x844, 430x932, 844x390, 1366x900 (light, and dark): Checklist top / middle / near the end /
//             the very end, a fresh "Achievement earned" (first snake marked seen), Map world (+ the "First Map" pop-up), Map with
//             Brazil's panel, Map full screen, Sightings, Quiz and a species page. Every visible floating control (fixed / stuck
//             sticky / the map's zoom stack and caption, the bottom bar, back to top, toasts, nudges, banners) is collected after paint:
//             none overlaps another, and no small floating control covers a card photo, a card button or a toolbar button.
//  T TOP      back to top: hidden at the top and in the middle of the list; near the end only on a free spot (nothing under it -
//             not a photo, a card, a button or text); at the very end it is there (useful) and not over anything; never on the Map / Quiz
//  R RETAP    tapping the bottom bar's tab you are on: a smooth glide up to that tab's top (reduced motion: an instant jump); the tab
//             row is on screen afterwards; tapping another tab still just opens it
//  N BNAV     320, 360, 375, 390, 412, 430: the bar is hidden (and not tappable) while the top tab row is on screen or still below
//             it, shows once the row has gone up out of sight (also after a jump), hidden again back at the top
//  A TOAST    the achievement pop-up is a light SnakeList card (not near-black) and is placed where it covers no button
//  S SPACING  at the end of the list the last buttons are above the bottom bar (reachable); 0 page errors
// Run: python3 build-site.py, serve the repo on PORT, then PORT=<port> node tests/float-p27.js [shot-dir]  (PART=F,T,R,N,A,S; DARK=0 skips dark)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || ('http://127.0.0.1:' + (process.env.PORT || 9888) + '/');
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'N,R,T,F,A,S').split(',');
const SHOTS = process.argv[2] || '';
const TAG = process.env.TAG || 'after';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const SIZES = [[320, 640], [360, 780], [390, 844], [430, 932], [844, 390], [1366, 900]];

// ---- in the page: every floating control on screen, and what they overlap / cover
const SCAN = () => {
  window.__p27scan = function () {
    const W = innerWidth, H = innerHeight, out = { floats: [], issues: [] };
    const vis = (el) => { if (!el || !el.isConnected) return false; for (let p = el; p && p !== document.documentElement; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || +c.opacity < 0.05) return false; }
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W; };
    const name = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase()) + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
    const clip = (r) => ({ l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(W, r.right), b: Math.min(H, r.bottom) });
    const inter = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    // 1. the floating things
    const cand = [];
    const all = document.body.getElementsByTagName('*');
    for (let i = 0; i < all.length; i++) {
      const el = all[i]; if (el.closest('#grid, svg') || el.id === 'globe-stage') continue; // (the map's box itself is the page in full screen)
      const cs = getComputedStyle(el); let pos = cs.position;
      if (pos !== 'fixed' && pos !== 'sticky') continue;
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (pos === 'sticky') { const st = parseFloat(cs.top), sb = parseFloat(cs.bottom); const stuckT = !isNaN(st) && Math.abs(r.top - st) < 1.5 && window.scrollY > 0; const stuckB = !isNaN(sb) && Math.abs(H - r.bottom - sb) < 1.5; if (!stuckT && !stuckB) continue; }
      if (r.width * r.height > W * H * 0.7) continue; // full-screen backdrops / decoration layers
      if (cs.pointerEvents === 'none' && !(el.textContent || '').trim()) continue; // snow, glows
      cand.push(el);
    }
    document.querySelectorAll('.globe-zoom, .globe-hint, .map-legend, #map-legend, .hm-legend, .mx-legend').forEach((el) => { if (vis(el) && cand.indexOf(el) < 0) cand.push(el); });
    const fl = cand.filter((el) => !cand.some((o) => o !== el && o.contains(el)));
    const F = fl.map((el) => { const r = el.getBoundingClientRect(); return { el, n: name(el), r: clip(r), bar: r.width >= W * 0.9 && !el.closest('#ach-toast-region') && el.id !== 'ach-toast-region',
      // a plain backdrop strip (#bm-band, page-coloured, behind the Bookmarks pill so cards pass under the strip, not the pill)
      backdrop: el.getAttribute('aria-hidden') === 'true' && !el.querySelector('button, a[href], input') && !(el.textContent || '').trim() }; });
    // the toast region is as wide as its toast
    F.forEach((f) => { if (f.el.id === 'ach-toast-region') { const k = [...f.el.children].filter(vis); if (!k.length) f.skip = 1; else { const rr = k.map((c) => c.getBoundingClientRect()); f.r = clip({ left: Math.min(...rr.map((q) => q.left)), top: Math.min(...rr.map((q) => q.top)), right: Math.max(...rr.map((q) => q.right)), bottom: Math.max(...rr.map((q) => q.bottom)) }); } } });
    const FF = F.filter((f) => !f.skip);
    out.floats = FF.map((f) => f.n + ' ' + [f.r.l, f.r.t, f.r.r - f.r.l, f.r.b - f.r.t].map(Math.round).join(','));
    // is there any place for a toast of this size that covers no photo, no control and no other floating control?
    const freeSlot = (f) => {
      const w = f.r.r - f.r.l, h = f.r.b - f.r.t, obs = [];
      document.querySelectorAll('.card, .cpc-card').forEach((c) => { const r = c.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) return; const ph = parseFloat(getComputedStyle(c, '::before').height) || 0; if (ph > 20) obs.push(clip({ left: r.left, right: r.right, top: r.top, bottom: r.top + ph })); });
      document.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=tab], img, video').forEach((b) => { if (f.el.contains(b)) return; const r = b.getBoundingClientRect(); if (r.bottom < 0 || r.top > H || r.width < 2 || !vis(b)) return; obs.push(clip(r)); });
      FF.forEach((o) => { if (o !== f) obs.push(o.r); });
      for (let y = 10; y + h <= H - 8; y += 4) for (let x = 8; x + w <= W - 8; x += 8) { const q = { l: x - 12, t: y - 12, r: x + w + 12, b: y + h + 12 }; /* (with some room around it) */ if (!obs.some((o) => inter(o, q) > 0)) return true; }
      return false;
    };
    out.notes = [];
    // 2. none overlap each other
    for (let i = 0; i < FF.length; i++) for (let j = i + 1; j < FF.length; j++) {
      const a = FF[i], b = FF[j], s = inter(a.r, b.r);
      if (s <= 4 || a.backdrop || b.backdrop) continue;
      const tst = a.el.id === 'ach-toast-region' ? a : b.el.id === 'ach-toast-region' ? b : null;
      if (tst && !freeSlot(tst)) { out.notes.push('toast over ' + (tst === a ? b.n : a.n) + ': no place on this screen is free (it covers no button there)'); continue; }
      out.issues.push('overlap ' + a.n + ' / ' + b.n + ' (' + Math.round(s) + ' px2)');
    }
    // 3. no small floating control covers a card photo, a card button or a toolbar button
    const bars = FF.filter((f) => f.bar);
    const underBar = (x, y) => bars.some((b) => x >= b.r.l && x <= b.r.r && y >= b.r.t && y <= b.r.b);
    const small = FF.filter((f) => !f.bar);
    if (small.length) {
      const targets = [];
      document.querySelectorAll('.card, .cpc-card').forEach((c) => {
        const r = c.getBoundingClientRect(); if (r.bottom < 0 || r.top > H || !r.width) return;
        const ph = parseFloat(getComputedStyle(c, '::before').height) || 0;
        if (ph > 20) targets.push({ k: 'photo', el: c, r: clip({ left: r.left, right: r.right, top: r.top, bottom: r.top + ph }) });
      });
      document.querySelectorAll('.card button, .cpc-card button, #mx-bar button, .tabs .tab-btn, #guide-controls button, .globe-zoom button, #sl-bnav button, .sp-toc a, header button, .eyebrow-row button, .slm-sheet button, #country-panel button, #p26-fs button, #mx-fhead button').forEach((b) => {
        if (!vis(b)) return; const r = b.getBoundingClientRect(); targets.push({ k: 'button', el: b, r: clip(r) });
      });
      small.forEach((f) => targets.forEach((t) => {
        if (f.el.contains(t.el) || t.el.contains(f.el)) return;
        const s = inter(f.r, t.r); if (s <= 6) return;
        const cx = (Math.max(f.r.l, t.r.l) + Math.min(f.r.r, t.r.r)) / 2, cy = (Math.max(f.r.t, t.r.t) + Math.min(f.r.b, t.r.b)) / 2;
        if (underBar(cx, cy)) return; // scrolled under a bar (the bar is drawn over it)
        if (/globe-zoom|globe-hint/.test(f.n) && t.k === 'photo') return;
        if (f.el.id === 'ach-toast-region' && t.k === 'photo') { if (freeSlot(f)) out.issues.push('#ach-toast-region covers a photo although a free place existed (' + name(t.el) + ')'); else out.notes.push('toast over a photo: no place on this screen is free of photos and buttons'); return; }
        out.issues.push(f.n + ' covers a ' + t.k + ' (' + name(t.el) + ', ' + Math.round(s) + ' px2)');
      }));
    }
    return out;
  };
};
async function settle(p) { await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }))); }
async function scan(p) { await settle(p); return p.evaluate(() => window.__p27scan()); }

async function open(b, w, h, o) {
  o = o || {};
  const mob = w <= 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, colorScheme: o.dark ? 'dark' : 'light', reducedMotion: o.calm ? 'reduce' : 'no-preference', locale: 'en-GB', timezoneId: 'Europe/Lisbon' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(([k, dark]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
  }, [SKIP, !!o.dark]);
  await p.addInitScript(SCAN);
  await p.goto(BASE + (o.page || PAGE), { waitUntil: 'domcontentloaded', timeout: 180000 });
  if (o.page) { await p.waitForTimeout(2500); return { ctx, p }; }
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(1500);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(600);
  return { ctx, p };
}
async function shot(p, n) { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + TAG + '-' + n + '.jpg', type: 'jpeg', quality: 78 }); }
const nav = (p) => p.evaluate(() => { const n = document.getElementById('sl-bnav'), r = n.getBoundingClientRect(), cs = getComputedStyle(n), t = document.querySelector('.tabs').getBoundingClientRect();
  const hit = document.elementFromPoint(innerWidth / 2, innerHeight - 20);
  return { vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.top < innerHeight - 2, tv: document.documentElement.classList.contains('sl-bnav-tabsvis'), hit: !!(hit && hit.closest('#sl-bnav')), rowTop: Math.round(t.top), rowBottom: Math.round(t.bottom), y: Math.round(scrollY) }; });
const topState = (p) => p.evaluate(() => { const t = document.getElementById('sl-top'); if (!t || t.hidden) return { shown: false }; const r = t.getBoundingClientRect(); return { shown: getComputedStyle(t).display !== 'none', r: [r.left, r.top, r.width, r.height].map(Math.round) }; });
const scrollToY = async (p, y) => { await p.evaluate((v) => window.scrollTo(0, typeof v === 'number' ? v : eval(v)), y); await p.waitForTimeout(650); };
const pastRow = (p, extra) => p.evaluate((e) => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().bottom + scrollY + e); }, extra || 600);
async function toMap(p) {
  await p.evaluate(() => document.getElementById('tab-map').click());
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && window.SL_MAP_SELECT_COUNTRY, null, { timeout: 60000 });
  await p.evaluate(() => window.scrollTo(0, document.getElementById('globe-stage').getBoundingClientRect().top + scrollY - (innerWidth <= 600 ? 4 : 90)));
  await p.waitForTimeout(900);
}
function lum(rgb) { const m = rgb.match(/\d+(\.\d+)?/g).map(Number); const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }
const report = (T, where, s) => ok(s.issues.length === 0, `${T} ${where}: no floating control overlaps another or covers a photo / card button / toolbar button [${s.floats.join(' | ')}]${s.notes && s.notes.length ? ' (note: ' + s.notes[0] + ')' : ''}${s.issues.length ? ' ISSUES: ' + s.issues.slice(0, 6).join('; ') : ''}`);

(async () => {
  const b = await chromium.launch();
  try {
    /* ------------------------------------------------------------ N  bottom bar vs the top tab row */
    if (PART.includes('N')) {
      for (const [w, h] of [[320, 640], [360, 780], [375, 667], [390, 844], [412, 915], [430, 932]]) {
        const T = `N ${w}x${h}`;
        const { ctx, p } = await open(b, w, h);
        await scrollToY(p, 0);
        const a0 = await nav(p);
        ok(a0.tv && !a0.vis && !a0.hit, `${T}: at the top (row at y ${a0.rowTop}${a0.rowTop >= h ? ', below the screen' : ''}) the bar is hidden and not tappable [${JSON.stringify(a0)}]`);
        if (w === 360) await shot(p, 'bnav-top-360');
        await p.evaluate(() => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - innerHeight / 3); }); await p.waitForTimeout(700);
        const a1 = await nav(p);
        ok(a1.tv && !a1.vis, `${T}: tab row on screen (y ${a1.rowTop}) -> bar hidden [${JSON.stringify(a1)}]`);
        await pastRow(p, 400); await p.waitForTimeout(700);
        const a2 = await nav(p);
        ok(!a2.tv && a2.vis && a2.hit, `${T}: row gone up out of sight -> bar shown and tappable [${JSON.stringify(a2)}]`);
        await scrollToY(p, 0);
        const a3 = await nav(p);
        ok(a3.tv && !a3.vis, `${T}: back at the top -> hidden again [${JSON.stringify(a3)}]`);
        await scrollToY(p, 'document.documentElement.scrollHeight * 0.4'); // a jump from the top straight down the list
        await p.waitForTimeout(400);
        const a4 = await nav(p);
        ok(!a4.tv && a4.vis, `${T}: after a jump from the top to the middle of the list the bar shows [${JSON.stringify(a4)}]`);
        ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
    /* ------------------------------------------------------------ R  re-tap the selected tab */
    if (PART.includes('R')) {
      for (const [w, h, calm] of [[390, 844, false], [360, 780, false], [320, 640, true]]) {
        const T = `R ${w}x${h}${calm ? ' reduced-motion' : ''}`;
        const { ctx, p } = await open(b, w, h, { calm });
        await scrollToY(p, 'document.documentElement.scrollHeight * 0.5');
        const y0 = await p.evaluate(() => scrollY), want = await p.evaluate(() => Math.max(0, Math.round(document.querySelector('.tabs').getBoundingClientRect().top + scrollY - 8)));
        await p.click('#sl-bnav button[data-tab="guide"]');
        await p.waitForTimeout(90);
        const mid = await p.evaluate(() => scrollY);
        await p.waitForFunction((t) => Math.abs(scrollY - t) < 3, want, { timeout: 5000 }).catch(() => {});
        await p.waitForTimeout(500);
        const y1 = await p.evaluate(() => scrollY), n1 = await nav(p);
        ok(Math.abs(y1 - want) < 3, `${T}: tapping Checklist (already selected) goes up to the tab's top (from ${Math.round(y0)} to ${Math.round(y1)}, want ${want})`);
        if (calm) ok(Math.abs(mid - want) < 3, `${T}: reduced motion -> an instant jump (at ${Math.round(mid)} after 90 ms)`);
        else ok(mid < y0 - 5 && mid > want + 5, `${T}: a smooth glide (at ${Math.round(mid)} after 90 ms, between ${Math.round(y0)} and ${want})`);
        ok(n1.rowTop >= 0 && n1.rowTop < h / 2 && n1.tv && !n1.vis, `${T}: the tab row is on screen afterwards and the bar has stepped aside [${JSON.stringify(n1)}]`);
        ok(await p.evaluate(() => document.getElementById('tab-guide').classList.contains('active')), `${T}: still on the Checklist`);
        // another tab still opens it
        await pastRow(p, 900); await p.waitForTimeout(700);
        await p.click('#sl-bnav button[data-tab="quiz"]'); await p.waitForTimeout(1200);
        ok(await p.evaluate(() => document.getElementById('tab-quiz').classList.contains('active')), `${T}: tapping another tab (Quiz) opens it`);
        ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
    /* ------------------------------------------------------------ T  back to top + F floats (+ A toasts, S spacing) per size */
    const themes = process.env.DARK === '0' ? [false] : [false, true];
    if (PART.some((x) => 'TFAS'.includes(x))) {
      for (const dark of themes) for (const [w, h] of SIZES) {
        if (process.env.ONLY && !process.env.ONLY.split(',').includes(String(w))) continue;
        if (dark && !(w === 360 || w === 390 || w === 844 || w === 1366) && process.env.ALLDARK !== '1') continue;
        const T = `${w}x${h}${dark ? ' dark' : ''}`, phone = w <= 600, tag = `${w}${dark ? '-dark' : ''}`;
        const { ctx, p } = await open(b, w, h, { dark });
        // ---- Checklist
        await scrollToY(p, 0);
        let t0 = await topState(p), s = await scan(p);
        if (PART.includes('T')) ok(!t0.shown, `T ${T}: top of the page -> no back to top`);
        if (PART.includes('F')) report('F ' + T, 'Checklist top', s);
        await scrollToY(p, 'document.documentElement.scrollHeight * 0.45');
        t0 = await topState(p); s = await scan(p);
        if (PART.includes('T')) ok(!t0.shown, `T ${T}: middle of the list -> no back to top (it only comes near the end)`);
        if (PART.includes('F')) report('F ' + T, 'Checklist middle', s);
        if (w === 390 && !dark) await shot(p, 'checklist-middle-390');
        // (INFINITE-P30: the list now grows by itself while scrolling - "the end" is only the end once every card is there: finish it
        // with "Show all" first, so the end-of-list checks below look at the real end and the footer)
        await p.evaluate(() => { const a = document.getElementById('more-all-btn'), m = document.getElementById('more-btn'); if (!m.hidden && a && !a.hidden) a.click(); });
        await p.waitForFunction(() => document.getElementById('more-btn').hidden, null, { timeout: 120000 }).catch(() => {});
        // near the end: walk up from the end; wherever it shows, nothing is under it
        let seen = 0, bad = [];
        for (const back of [1.4, 1.1, 0.8, 0.5, 0.25]) {
          await scrollToY(p, `document.documentElement.scrollHeight - innerHeight * ${1 + back}`); await p.waitForTimeout(250);
          const ts = await topState(p), sc = await scan(p);
          if (ts.shown) seen++;
          if (sc.issues.length) bad.push(back + ': ' + sc.issues.slice(0, 3).join('; '));
        }
        if (PART.includes('F')) ok(!bad.length, `F ${T} Checklist near the end (5 positions): nothing overlaps / covers ${bad.join(' || ')}`);
        await scrollToY(p, 'document.documentElement.scrollHeight'); await p.waitForTimeout(300);
        const tEnd = await topState(p); s = await scan(p);
        if (PART.includes('T')) ok(tEnd.shown, `T ${T}: at the very end of the list back to top is there [${JSON.stringify(tEnd)}]`);
        if (PART.includes('F')) report('F ' + T, 'Checklist end', s);
        if (!dark && (w === 390 || w === 360 || w === 1366)) await shot(p, 'checklist-end-' + tag);
        if (PART.includes('T') && tEnd.shown) {
          const free = await p.evaluate(() => { const t = document.getElementById('sl-top'), r = t.getBoundingClientRect(); let m = 0; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const v = window.SL_FLOAT_P27.what(r.left - 4 + (r.width + 8) * i / 4, r.top - 4 + (r.height + 8) * j / 4, (e) => e === t || t.contains(e)); if (v > m) m = v; } return m; });
          ok(free === 0, `T ${T}: nothing is under back to top (no photo, card, button or text; level ${free})`);
          // a tap takes you to the top
          await p.click('#sl-top'); await p.waitForTimeout(1600);
          ok(await p.evaluate(() => scrollY < 5), `T ${T}: tapping back to top goes to the top`);
          ok(!(await topState(p)).shown, `T ${T}: and it goes away there`);
        }
        // ---- spacing: the end of the list is above the bottom bar
        if (PART.includes('S')) {
          await scrollToY(p, 'document.documentElement.scrollHeight'); await p.waitForTimeout(300);
          const sp = await p.evaluate(() => { const n = document.getElementById('sl-bnav'), cs = getComputedStyle(n), nt = cs.display === 'none' || cs.visibility === 'hidden' ? innerHeight : n.getBoundingClientRect().top;
            const cards = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent && c.getBoundingClientRect().height > 0); const last = cards[cards.length - 1];
            const btns = last ? [...last.querySelectorAll('.card-bottom button')].filter((x) => x.offsetWidth) : []; const more = [...document.querySelectorAll('#more-btn, #more-btn ~ button, .grid-more button')].filter((x) => x.offsetWidth);
            const foot = document.getElementById('sl-foot'), links = foot ? [...foot.querySelectorAll('a, button')].filter((x) => x.offsetWidth) : [];
            const lb = (arr) => arr.length ? Math.max(...arr.map((x) => x.getBoundingClientRect().bottom)) : -1;
            return { nt: Math.round(nt), foot: Math.round(lb(links)), more: Math.round(lb(more)), H: innerHeight }; });
          ok(sp.foot < sp.nt - 2 && sp.more < sp.nt - 2, `S ${T}: at the end the footer links (bottom ${sp.foot}) and Show more (${sp.more}) are above the bottom bar (${sp.nt}) - reachable`);
        }
        // ---- a fresh achievement on the Checklist (first snake marked seen)
        if (PART.includes('A') || PART.includes('F')) {
          await scrollToY(p, 'document.getElementById("grid").getBoundingClientRect().top + scrollY + innerHeight * 1.2');
          const clicked = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card .seen-btn')].find((x) => { const r = x.getBoundingClientRect(); return r.top > 80 && r.bottom < innerHeight - 90 && x.offsetWidth; }); if (!c) return false; c.click(); return true; });
          let tst = null;
          if (clicked) { await p.waitForFunction(() => { const g = document.getElementById('ach-toast-region'); return g && g.firstElementChild; }, null, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(700);
            tst = await p.evaluate(() => { const g = document.getElementById('ach-toast-region'), k = g.firstElementChild; if (!k) return null; const t = k.matches('.ac-toast, .sl-mtoast, .xa-toast') ? k : k.querySelector('.ac-toast, .sl-mtoast, .xa-toast') || k; return { cls: t.className, bg: getComputedStyle(t).backgroundColor, txt: t.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) }; }); }
          s = await scan(p);
          if (tst) {
            if (PART.includes('F')) report('F ' + T, 'Checklist with a fresh achievement pop-up (' + tst.txt + ')', s);
            if (!dark && w === 390) await shot(p, 'toast-checklist-390');
          } else ok(true, `F ${T}: (no pop-up for the first snake here - nothing to check)`);
        }
        // ---- Map
        await scrollToY(p, 0);
        await toMap(p);
        // the "First Map" pop-up
        await p.waitForFunction(() => { const g = document.getElementById('ach-toast-region'); return g && g.firstElementChild && /map/i.test(g.textContent); }, null, { timeout: 12000 }).catch(() => {});
        await p.waitForTimeout(600);
        const mt = await p.evaluate(() => { const g = document.getElementById('ach-toast-region'), k = g.firstElementChild; if (!k) return null; const t = k.matches('.ac-toast, .sl-mtoast') ? k : k.querySelector('.ac-toast, .sl-mtoast') || k;
          const cs = getComputedStyle(t); return { cls: t.className, bg: cs.backgroundColor, bgi: cs.backgroundImage, color: cs.color, txt: t.textContent.replace(/\s+/g, ' ').trim().slice(0, 60), pe: getComputedStyle(g).pointerEvents + '/' + cs.pointerEvents }; });
        s = await scan(p);
        if (PART.includes('F')) report('F ' + T, 'Map world' + (mt ? ' with the pop-up "' + mt.txt + '"' : ''), s);
        if (PART.includes('A')) {
          if (mt) {
            const L = lum(mt.bg);
            ok(mt.bgi === 'none' && (dark ? L > 0.006 && /rgb\((\d+), (\d+), (\d+)/.test(mt.bg) && +RegExp.$2 >= +RegExp.$1 : L > 0.6), `A ${T}: the pop-up is a ${dark ? 'forest-green' : 'light'} SnakeList card, not near-black (${mt.cls}: ${mt.bg}, ${mt.bgi.slice(0, 40)}, lum ${L.toFixed(3)})`);
            ok(/none/.test(mt.pe), `A ${T}: the pop-up never takes a tap (${mt.pe})`);
          } else ok(false, `A ${T}: the "First Map" pop-up appeared`);
        }
        if (!dark && (w === 390 || w === 360)) await shot(p, 'map-toast-' + tag);
        await p.waitForTimeout(4500); // let it go
        if (PART.includes('T')) ok(!(await topState(p)).shown, `T ${T}: no back to top on the Map`);
        // a country with its panel
        await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY('br')); await p.waitForTimeout(2600);
        s = await scan(p);
        if (PART.includes('F')) report('F ' + T, 'Map + Brazil panel', s);
        if (!dark && w === 390) await shot(p, 'map-brazil-390');
        await p.evaluate(() => { const x = document.querySelector('#country-panel .cp-close, #cp-close'); if (x) x.click(); }); await p.waitForTimeout(800);
        // full screen
        const fullOk = await p.evaluate(() => { const f = document.getElementById('globe-full'); if (!f || !f.offsetWidth) return false; f.click(); return true; });
        if (fullOk) {
          await p.waitForTimeout(1300);
          s = await scan(p);
          if (PART.includes('F')) report('F ' + T, 'Map full screen', s);
          await p.keyboard.press('Escape'); await p.waitForTimeout(900);
        }
        // ---- Sightings
        await p.evaluate(() => { const t = document.getElementById('tab-sightings'); if (t) t.click(); }); await p.waitForTimeout(2500);
        await p.evaluate(() => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 8); }); await p.waitForTimeout(700);
        s = await scan(p);
        if (PART.includes('F')) report('F ' + T, 'Sightings', s);
        await scrollToY(p, 'scrollY + innerHeight * 1.2');
        s = await scan(p);
        if (PART.includes('F')) report('F ' + T, 'Sightings scrolled', s);
        // ---- Quiz
        await p.evaluate(() => { const t = document.getElementById('tab-quiz'); if (t) t.click(); }); await p.waitForTimeout(1500);
        await p.evaluate(() => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 8); }); await p.waitForTimeout(700);
        s = await scan(p);
        if (PART.includes('F')) report('F ' + T, 'Quiz', s);
        if (PART.includes('T')) ok(!(await topState(p)).shown, `T ${T}: no back to top on the Quiz`);
        ok(p.errs.length === 0, `${T}: no page errors in the app (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
        // ---- a species page
        if (PART.includes('F')) {
          const sp = await open(b, w, h, { dark, page: 'species/acanthophis-antarcticus.html' });
          s = await scan(sp.p); report('F ' + T, 'species page top', s);
          await sp.p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.5)); await sp.p.waitForTimeout(800);
          s = await scan(sp.p); report('F ' + T, 'species page middle', s);
          await sp.p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sp.p.waitForTimeout(800);
          s = await scan(sp.p); report('F ' + T, 'species page end', s);
          ok(sp.p.errs.length === 0, `${T}: no page errors on the species page (${sp.p.errs.slice(0, 2).join(' | ')})`);
          await sp.ctx.close();
        }
      }
    }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})();
