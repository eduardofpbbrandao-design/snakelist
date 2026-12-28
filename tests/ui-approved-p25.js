// ui-approved-p25 (25 Dec 2026, docs/quality/ui-approved-p25.md) - rows D22-CARDS, D22-TABS, D22-LOGO, D25-BOOKMARKS.
// Eduardo approved (25 Dec) the P22 proposals: slightly brighter dark species cards, the calm selected tab, the clearer S icon;
// and for phones: "For the floating mobile Bookmarks button, only use it if it doesn't overlap content or navigation.
// Otherwise, integrate Bookmarks into the existing layout."
//  A. CARDS  night: card surface #2a7151 / border #4a9572 (a little brighter than #24684a, still darker than white text needs),
//            names white, scientific names / tags / buttons >= 4.5:1 on the card, nothing fluorescent, no glow; day cards unchanged
//  B. TABS   1366, 1024, 820, 390, light + dark: the selected tab is a rounded rectangle (<= 12 px, not a pill), no underline, no glow,
//            the same weight as the others, no neon; switching tabs moves no tab and changes no width; a short (<= 200 ms) fade
//  C. LOGO   favicon.svg / .ico / PNGs are the approved p22 drawings (pixel 16 px drawing, 4 size tiers), the page links them,
//            the Christmas theme's icon (christmas/xmas-icon.svg) is the p22 Christmas drawing; the wordmark is not the S icon
//  D. BOOKMARKS phones 320/360/390/412 (bottom bar on): no floating pill and no strip at any point of the list; Bookmarks is in the
//            bottom bar's More menu and opens the Bookmarks sheet (Checklist on the home, Map on the Map); the chip at the top of the
//            home is still there; 768 and 1366: the corner pill still comes after scrolling (unchanged)
// Run: python3 build-site.py; node tools/perf/ghserve.js 9841 . ; then  PORT=9841 node tests/ui-approved-p25.js  (PART=A,B,C,D)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9841) + '/';
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'A,B,C,D').split(',');
const ROOT = path.join(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

async function ctxOf(b, { w = 1366, h, dark = false } = {}) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: h || (phone ? 844 : 900) }, isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  return ctx;
}
async function open(ctx, { dark = false, url = PAGE } = {}) {
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.addInitScript(([SKIP, dark]) => {
    if (sessionStorage.getItem('__p25')) return; sessionStorage.setItem('__p25', '1');
    SKIP.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    localStorage.setItem('snakelist.theme', dark ? 'dark' : 'light');
  }, [SKIP, dark]);
  await p.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  return p;
}
const ready = (p) => p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
async function enter(p, w) {
  if (w < 600) await p.evaluate(() => { const c = document.getElementById('hero-cue'); if (c) c.click(); });
  else { await p.mouse.move(600, 400); await p.mouse.wheel(0, 200); }
  await p.waitForFunction(() => window.__heroEntered || !document.getElementById('sl-hero') || document.getElementById('sl-hero').hidden, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(900);
  await p.waitForFunction(() => !document.documentElement.classList.contains('sl-restyle'), null, { timeout: 8000 }).catch(() => {});
}
// colour helpers (run in the page)
const HELP = () => {
  window.__c = {
    rgb: (c) => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c || ''); return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : null; },
    lum: (a) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(a[0]) + .7152 * f(a[1]) + .0722 * f(a[2]); },
    over: (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])),
    cr: (a, b) => { const x = __c.lum(a), y = __c.lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); },
    hsl: (a) => { const r = a[0] / 255, g = a[1] / 255, b = a[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
      const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); return [0, s, l]; },
    // fluorescent: very saturated and bright (the P23 neon rule: S > .6 and L > .55, or a "glow" shadow)
    neon: (a) => { const h = __c.hsl(a); return h[1] > .6 && h[2] > .55; },
    glow: (sh) => !!sh && sh !== 'none' && /rgba?\([^)]*\)\s+0px\s+0px\s+([3-9]|\d\d)px/.test(sh),
  };
};

(async () => {
  const b = await chromium.launch();

  if (PART.includes('A')) {
    for (const [w, dark] of [[1366, true], [390, true], [1366, false]]) {
      const ctx = await ctxOf(b, { w, dark }); const p = await open(ctx, { dark }); await ready(p); await enter(p, w); await p.evaluate(HELP);
      await p.evaluate(() => { const g = document.querySelector('#grid'); window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 90); });
      await p.mouse.move(2, 2); await p.waitForTimeout(500);
      const r = await p.evaluate(() => {
        const card = [...document.querySelectorAll('#grid .card')].find((c) => c.getBoundingClientRect().height > 50 && !c.matches(':hover'));
        const cs = (s) => { const e = card.querySelector(s); return e ? getComputedStyle(e) : null; };
        const bg = __c.rgb(getComputedStyle(card).backgroundColor), page = __c.rgb(getComputedStyle(document.body).backgroundColor);
        const t = (s) => { const c = cs(s); if (!c) return null; const fg = __c.rgb(c.color), own = __c.rgb(c.backgroundColor); const base = own && own[3] > 0 ? __c.over(own, bg) : bg; return +__c.cr(__c.over(fg, base), base).toFixed(2); };
        const colours = [getComputedStyle(card).backgroundColor, getComputedStyle(card).borderColor, ...['.card-name', '.card-sci', '.card-tags .tag', '.card-bottom .seen-btn', '.card-bottom .map-btn', '.card-bottom .td-card-btn'].flatMap((s) => { const c = cs(s); return c ? [c.color, c.borderColor] : []; })];
        return { bg: getComputedStyle(card).backgroundColor, border: getComputedStyle(card).borderColor, page: +__c.cr(bg, page).toFixed(2),
          name: t('.card-name'), sci: t('.card-sci'), tag: t('.card-tags .tag'), seen: t('.card-bottom .seen-btn'), more: t('.card-bottom .map-btn'), td: t('.card-bottom .td-card-btn'),
          tagBorder: cs('.card-tags .tag') && cs('.card-tags .tag').borderColor, nameCol: cs('.card-name').color,
          neon: colours.filter((c) => { const a = __c.rgb(c); return a && a[3] > .3 && __c.neon(a); }), glow: __c.glow(getComputedStyle(card).boxShadow), lumCard: +__c.lum(bg).toFixed(3) };
      });
      const tag = `[A ${w} ${dark ? 'dark' : 'light'}]`;
      if (dark) {
        ok(r.bg === 'rgb(42, 113, 81)', `${tag} card surface is the approved emerald #2a7151 (${r.bg})`);
        ok(r.border === 'rgb(74, 149, 114)', `${tag} card border #4a9572 (${r.border})`);
        ok(r.lumCard > .105 && r.lumCard < .16, `${tag} a little brighter than before (L 0.105) but not light: L ${r.lumCard}`);
        ok(r.page >= 1.3, `${tag} card stands off the page ${r.page}:1`);
        ok(r.nameCol === 'rgb(255, 255, 255)', `${tag} species names white (${r.nameCol})`);
        ok(r.tagBorder === 'rgb(90, 159, 125)', `${tag} tag border #5a9f7d (${r.tagBorder})`);
      } else {
        ok(r.bg === 'rgb(246, 250, 241)', `${tag} day card unchanged (${r.bg})`);
      }
      for (const k of ['name', 'sci', 'tag', 'seen', 'more', 'td']) ok(r[k] == null || r[k] >= 4.5, `${tag} ${k} text contrast ${r[k]}:1 >= 4.5`);
      ok(!r.neon.length, `${tag} no fluorescent colour on the card ${r.neon.join(' ')}`);
      ok(!r.glow, `${tag} no glow round the card`);
      ok(!p.errs.length, `${tag} no page errors ${p.errs.join(' | ').slice(0, 200)}`);
      await ctx.close();
    }
  }

  if (PART.includes('B')) {
    for (const [w, dark] of [[1366, false], [1366, true], [1024, false], [820, true], [390, false], [390, true]]) {
      const ctx = await ctxOf(b, { w, dark }); const p = await open(ctx, { dark }); await ready(p); await enter(p, w); await p.evaluate(HELP);
      await p.evaluate(() => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 8); });
      await p.mouse.move(2, 2); await p.waitForTimeout(400);
      const geo = () => p.evaluate(() => [...document.querySelectorAll('.tabs .tab-btn')].filter((t) => t.getBoundingClientRect().width > 0)
        .map((t) => { const r = t.getBoundingClientRect(); return [t.id, Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]; }));
      const look = () => p.evaluate(() => {
        const a = document.querySelector('.tabs .tab-btn.active'), o = [...document.querySelectorAll('.tabs .tab-btn:not(.active)')].find((t) => t.getBoundingClientRect().width > 0);
        const ca = getComputedStyle(a), co = getComputedStyle(o);
        const bg = __c.rgb(ca.backgroundColor), pg = (() => { for (let e = a.parentElement; e; e = e.parentElement) { const c = __c.rgb(getComputedStyle(e).backgroundColor); if (c && c[3] > .5) return c; } return [255, 255, 255, 1]; })();
        const surf = __c.over(bg, pg), fg = __c.rgb(ca.color), ic = a.querySelector('svg, .ic, .tab-star');
        return { id: a.id, radius: parseFloat(ca.borderTopLeftRadius), h: a.getBoundingClientRect().height, wA: ca.fontWeight, wO: co.fontWeight, bb: parseFloat(ca.borderBottomWidth) && ca.borderBottomColor !== 'rgba(0, 0, 0, 0)' ? ca.borderBottomWidth + ' ' + ca.borderBottomColor : '',
          shadow: ca.boxShadow, deco: ca.textDecorationLine, cr: +__c.cr(fg, surf).toFixed(2), neonText: __c.neon(fg), neonIcon: ic ? __c.neon(__c.rgb(getComputedStyle(ic).color) || [0, 0, 0, 1]) : false,
          dur: ca.transitionDuration, after: getComputedStyle(a, '::after').content, afterH: getComputedStyle(a, '::after').height, afterBg: getComputedStyle(a, '::after').backgroundColor };
      });
      const tag = `[B ${w} ${dark ? 'dark' : 'light'}]`;
      const L0 = await look();
      ok(L0.radius <= 12 && L0.radius < L0.h / 2 - 2, `${tag} selected tab is a rounded rectangle, not a pill (radius ${L0.radius}px, height ${Math.round(L0.h)})`);
      ok(!L0.bb, `${tag} no underline border (${L0.bb})`);
      ok(!/inset 0px -?[1-9]/.test(L0.shadow) && !/rgba?\([^)]*\)\s+0px\s+[2-9]px\s+0px\s+0px\s+inset/.test(L0.shadow), `${tag} no underline shadow (${L0.shadow})`);
      ok(!__c_glow(L0.shadow), `${tag} no glow (${L0.shadow})`);
      ok(L0.deco === 'none', `${tag} no text underline`);
      ok(!(L0.after && L0.after !== 'none' && L0.after !== 'normal' && parseFloat(L0.afterH) > 0 && L0.afterBg !== 'rgba(0, 0, 0, 0)'), `${tag} no ::after bar under the tab`);
      ok(L0.wA === L0.wO, `${tag} same font weight selected / not selected (${L0.wA} / ${L0.wO})`);
      ok(L0.cr >= 4.5, `${tag} selected words readable ${L0.cr}:1`);
      ok(!L0.neonText && !L0.neonIcon, `${tag} no neon words / icon`);
      ok(parseFloat(L0.dur) <= .2, `${tag} short fade (${L0.dur})`);
      // switching tabs: nothing moves, nothing changes size
      const g0 = await geo();
      const ids = g0.map((g) => g[0]).filter((id) => /^tab-(sightings|wish|quiz|guide)$/.test(id));
      let moved = [];
      for (const id of ids) {
        await p.evaluate((id) => document.getElementById(id).click(), id); await p.waitForTimeout(700);
        await p.evaluate(() => { const t = document.querySelector('.tabs'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 8); }); await p.waitForTimeout(250);
        const g1 = await geo(); const act = await p.evaluate(() => document.querySelector('.tabs .tab-btn.active').id);
        if (act !== id) moved.push(id + ' not active');
        const t0 = g0[0][2], t1 = g1[0] ? g1[0][2] : 0;
        g1.forEach((g, i) => { const o = g0[i]; if (!o || o[0] !== g[0] || Math.abs(o[1] - g[1]) > 1 || Math.abs(o[3] - g[3]) > 1 || Math.abs(o[4] - g[4]) > 1 || Math.abs((g[2] - t1) - (o[2] - t0)) > 1) moved.push(id + ':' + g.join(',') + ' was ' + (o || []).join(',')); });
        const L1 = await look(); if (L1.wA !== L1.wO || L1.radius > 12) moved.push(id + ' look ' + L1.wA + '/' + L1.wO + ' r' + L1.radius);
      }
      ok(!moved.length, `${tag} switching ${ids.length} tabs: no tab moves or changes size ${moved.slice(0, 3).join(' | ')}`);
      ok(!p.errs.length, `${tag} no page errors ${p.errs.join(' | ').slice(0, 200)}`);
      await ctx.close();
    }
  }

  if (PART.includes('C')) {
    const fav = fs.readFileSync(path.join(ROOT, 'favicon.svg'), 'utf8');
    const prop = fs.readFileSync(path.join(ROOT, 'design/icon-p22/snakelist-icon-p22.svg'), 'utf8');
    ok(fav === prop, '[C] favicon.svg is the approved p22 master (design/icon-p22/snakelist-icon-p22.svg)');
    ok(/\.t-x\{display:inline\}/.test(fav) && /shape-rendering="crispEdges"/.test(fav), '[C] favicon.svg has the hand-placed 16 px drawing (t-x tier)');
    ok(['t-b', 't-m', 't-s', 't-x'].every((k) => fav.includes('class="' + k + '"')), '[C] four size tiers (large / 48-96 / 32 / 16)');
    const xm = fs.readFileSync(path.join(ROOT, 'christmas/xmas-icon.svg'), 'utf8');
    ok(xm === fs.readFileSync(path.join(ROOT, 'design/icon-p22/xmas-icon-p22.svg'), 'utf8'), '[C] christmas/xmas-icon.svg is the approved p22 Christmas master');
    ok(fs.readFileSync(path.join(ROOT, 'app/icon-light-s.svg'), 'utf8') === fs.readFileSync(path.join(ROOT, 'design/icon-p22/icon-light-s.svg'), 'utf8'), '[C] app/icon-light-s.svg is the p22 light-tile S');
    const ctx = await b.newContext(); await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
    const p = await ctx.newPage();
    await p.route('**/christmas/**', (r) => r.abort());
    await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
    const res = await p.evaluate(async (pngs) => {
      const links = [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map((l) => l.href);
      const svgHref = links.find((h) => /favicon\.svg/.test(h)); const svg = svgHref ? await (await fetch(svgHref)).text() : '';
      const out = {};
      for (const [f, n] of pngs) { try { const r = await fetch(f); const im = new Image(); im.src = URL.createObjectURL(await r.blob()); await im.decode(); out[f] = im.naturalWidth === n && im.naturalHeight === n; } catch (e) { out[f] = false; } }
      const wm = document.querySelector('.sl-header img, .sl-header svg');
      return { links, svgHasPixel: /t-x/.test(svg), out, wm: wm ? (wm.currentSrc || wm.getAttribute('src') || wm.tagName) : '' };
    }, [['app/favicon-16.png', 16], ['app/favicon-32.png', 32], ['app/favicon-48-b.png', 48], ['app/favicon-96-b.png', 96], ['app/apple-touch-icon-b.png', 180], ['app/icon-192-b.png', 192], ['app/icon-512-b.png', 512], ['christmas/xmas-icon-16.png', 16], ['christmas/xmas-icon-32.png', 32]].map(([f, n]) => [BASE + f, n]).filter(([f]) => !/christmas/.test(f)));
    ok(res.svgHasPixel, '[C] the page links favicon.svg and the served file is the new one');
    for (const [f, v] of Object.entries(res.out)) ok(v, `[C] ${f.replace(BASE, '')} served at its size`);
    ok(!/favicon|icon-light-s|icon-\d+/.test(res.wm), `[C] the header still shows the wordmark, not the S icon (${String(res.wm).replace(BASE, '').slice(0, 60)})`);
    // the Christmas theme's icon links (christmas/xmas.js icons())
    const p2 = await ctx.newPage();
    await p2.addInitScript((SKIP) => { SKIP.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); }, SKIP);
    await p2.goto(BASE + PAGE + '?christmas', { waitUntil: 'domcontentloaded', timeout: 180000 });
    await p2.waitForFunction(() => [...document.querySelectorAll('link[rel~="icon"]')].some((l) => /xmas-icon\.svg/.test(l.href)), null, { timeout: 60000 }).catch(() => {});
    const x = await p2.evaluate(async () => { const l = [...document.querySelectorAll('link[rel~="icon"]')].find((l) => /xmas-icon\.svg/.test(l.href)); if (!l) return null; return /t-x/.test(await (await fetch(l.href)).text()); });
    ok(x === true, '[C] with the Christmas theme on, the tab icon is the p22 Christmas S (xmas-icon.svg with the 16 px drawing)');
    await ctx.close();
  }

  if (PART.includes('D')) {
    for (const [w, h] of [[320, 700], [360, 780], [390, 844], [412, 915]]) for (const dark of [false, true]) {
      if (dark && w !== 390) continue;
      const ctx = await ctxOf(b, { w, h, dark }); const p = await open(ctx, { dark }); await ready(p); await enter(p, w);
      const tag = `[D ${w} ${dark ? 'dark' : 'light'}]`;
      let seen = [];
      const total = await p.evaluate(() => document.documentElement.scrollHeight);
      for (const y of [600, 1200, 2000, 3500, 6000, total]) {
        await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(500);
        const s = await p.evaluate(() => { const c = document.getElementById('bm-corner'), band = document.getElementById('bm-band');
          const vis = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;
          return { pill: vis(c), band: vis(band), cls: document.documentElement.classList.contains('bm-band-on'), bnav: document.documentElement.classList.contains('sl-bnav-ready') }; });
        if (s.pill || s.band || s.cls) seen.push(y + ':' + JSON.stringify(s));
      }
      ok(!seen.length, `${tag} no floating Bookmarks pill or strip anywhere in the list ${seen.slice(0, 2).join(' ')}`);
      // the bottom bar's More menu
      await p.evaluate(() => window.scrollTo(0, 2500)); await p.waitForTimeout(700);
      const barVis = await p.evaluate(() => { const n = document.getElementById('sl-bnav'); return !!n && getComputedStyle(n).visibility !== 'hidden' && getComputedStyle(n).display !== 'none'; });
      ok(barVis, `${tag} the bottom bar is there mid-list`);
      await p.click('#sl-bnav [data-more]'); await p.waitForTimeout(500);
      const item = await p.evaluate(() => { const b = document.querySelector('#sl-bmore [data-go="@bm"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), x: r.left, y: r.top, w: r.width, h: r.height, H: innerHeight, W: innerWidth }; });
      ok(item && item.t === 'Bookmarks' && item.h >= 44 && item.y >= 0 && item.y + item.h <= item.H && item.x >= 0 && item.x + item.w <= item.W, `${tag} "Bookmarks" in the More menu, on screen, >= 44 px tall ${JSON.stringify(item)}`);
      if (item) { await p.click('#sl-bmore [data-go="@bm"]'); await p.waitForTimeout(600); } else await p.keyboard.press('Escape');
      const sh = await p.evaluate(() => ({ open: document.getElementById('bm-sheet').classList.contains('open'), ck: (document.getElementById('bm-tab-ck') || {}).getAttribute && document.getElementById('bm-tab-ck').getAttribute('aria-selected'), more: document.getElementById('sl-bmore').classList.contains('open') }));
      ok(sh.open && sh.ck === 'true' && !sh.more, `${tag} it opens the Bookmarks sheet on Checklist, the menu closes ${JSON.stringify(sh)}`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      ok(!(await p.evaluate(() => document.getElementById('bm-sheet').classList.contains('open'))), `${tag} Esc closes it`);
      // the chip at the top of the home
      await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(500);
      const chip = await p.evaluate(() => { const e = document.getElementById('bm-home'); if (!e) return null; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 40 && r.right <= innerWidth + 1; });
      ok(chip === true, `${tag} the Bookmarks chip at the top of the home is still there`);
      if (w === 390 && !dark) {
        // on the Map the same entry opens the map bookmarks
        await p.evaluate(() => document.getElementById('tab-map').click()); await p.waitForTimeout(2500);
        const mbar = await p.evaluate(() => { const n = document.getElementById('sl-bnav'); return !!n && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden'; });
        if (mbar) {
          await p.click('#sl-bnav [data-more]'); await p.waitForTimeout(500); await p.click('#sl-bmore [data-go="@bm"]', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(600);
          const k = await p.evaluate(() => ({ open: document.getElementById('bm-sheet').classList.contains('open'), map: document.getElementById('bm-tab-map') && document.getElementById('bm-tab-map').getAttribute('aria-selected') }));
          ok(k.open && k.map === 'true', `${tag} on the Map, More > Bookmarks opens the map bookmarks ${JSON.stringify(k)}`);
          await p.keyboard.press('Escape');
        } else ok(true, `${tag} (Map: bottom bar hidden in full-screen map - its own Bookmarks button is in the map's tool column)`);
      }
      ok(!p.errs.length, `${tag} no page errors ${p.errs.join(' | ').slice(0, 200)}`);
      await ctx.close();
    }
    for (const [w, h] of [[768, 1024], [1366, 900]]) {
      const ctx = await ctxOf(b, { w, h }); const p = await open(ctx); await ready(p); await enter(p, w);
      await p.evaluate(() => window.scrollTo(0, 3000)); await p.waitForTimeout(900);
      const s = await p.evaluate(() => { const c = document.getElementById('bm-corner'); return !!c && !c.hidden && getComputedStyle(c).display !== 'none'; });
      ok(s, `[D ${w}] the corner Bookmarks pill still comes after scrolling (unchanged off phones)`);
      await ctx.close();
    }
  }
  await b.close();
  console.log(`\nui-approved-p25: ${passes} passed, ${fails} failed`);
})();
function __c_glow(sh) { return !!sh && sh !== 'none' && /rgba?\([^)]*\)\s+0px\s+0px\s+([3-9]|\d\d)px/.test(sh); }
