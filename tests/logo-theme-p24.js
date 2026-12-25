// D24-LOGO + D24-DARKPAGES (24 Dec 2026). Eduardo: "the logo is wrong for snakelist in lots of pages with letters instead of the
// logo fix this" and "Light Mode -> every page/component light; Dark -> all dark; default -> consistently follows default".
// For a sample of every page type (website pages, species, country, family, genus, region, city, species index, photo credits,
// a new-design species page), phone + desktop, theme picked in the app (snakelist.theme / sl-open-theme) against the opposite
// device setting, and "device" both ways:
//   - the header shows the real SnakeList wordmark (img.sl-wm from species/logo-*.svg, loaded, >= 30 px tall, alt "SnakeList",
//     no typed "SnakeList" text in the logo link), the light or dark drawing matching the theme;
//   - <html data-theme> follows the app's choice; body, header and footer backgrounds match the theme; no large panel of the
//     other theme (photographs, screenshots/mockups, buttons and badges excepted);
//   - with the Christmas decorations on, the header shows the seasonal wordmark of the matching kind.
// Run: serve the repo on PORT (node tools/perf/ghserve.js 9751 .), then  PORT=9751 node tests/logo-theme-p24.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9751) + '/';
const PAGES = ['install.html', 'about.html', 'about-snakelist.html', 'privacy.html', 'terms.html', '404.html', 'support/', 'support/thanks/',
  'about-snakes/', 'species/', 'species/photo-credits.html', 'species/common-death-adder-acanthophis-antarcticus.html',
  'species/gaboon-viper-bitis-gabonica.html', 'species/country/afghanistan.html', 'species/family/acrochordidae.html',
  'species/genus/acanthophis.html', 'species/region/ae-emirate-of-abu-dhabi.html', 'species/city/ae-abu-dhabi.html'];
// [name, localStorage, device colour scheme, expected dark]
const MODES = [
  ['app-light/device-dark', { 'snakelist.theme': 'light' }, 'dark', false],
  ['app-dark/device-light', { 'snakelist.theme': 'dark' }, 'light', true],
  ['opening-dark/device-light', { 'sl-open-theme': 'dark' }, 'light', true],
  ['device-dark', {}, 'dark', true],
  ['device-light', {}, 'light', false],
];
const VIEWS = [['phone', 390, 844], ['desktop', 1280, 800]];
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

async function check(p, dark) {
  return p.evaluate(async (dark) => {
    const lum = (c) => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c || ''); if (!m || (m[4] != null && +m[4] < .5)) return null;
      const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(+m[1]) + .7152 * f(+m[2]) + .0722 * f(+m[3]); };
    const bgOf = (e) => { for (; e && e.nodeType === 1; e = e.parentElement) { const L = lum(getComputedStyle(e).backgroundColor); if (L != null) return L; } return lum(getComputedStyle(document.documentElement).backgroundColor) ?? 1; };
    const head = document.querySelector('header.sl-top, header.site-top, header.as-top, a.top');
    const link = head && (head.matches('a') ? head : head.querySelector('.sl-brand, .site-logo, .as-brand'));
    const imgs = link ? [...link.querySelectorAll('img.sl-wm')] : [];
    const vis = imgs.filter(i => getComputedStyle(i).display !== 'none' && i.getBoundingClientRect().height > 0);
    if (vis[0] && !vis[0].complete) await new Promise(r => { vis[0].onload = vis[0].onerror = r; setTimeout(r, 4000); });
    const im = vis[0];
    const r = {
      hasHeader: !!head, nLogo: imgs.length, nVisible: vis.length,
      src: im ? im.currentSrc || im.src : '', loaded: !!(im && im.complete && im.naturalWidth > 0), h: im ? Math.round(im.getBoundingClientRect().height) : 0,
      alt: im ? im.alt : '', linkText: link ? link.textContent.trim() : '(no link)',
      theme: document.documentElement.getAttribute('data-theme'),
      body: bgOf(document.body), header: head ? bgOf(head) : null,
      footer: (() => { const f = document.querySelector('footer'); return f ? bgOf(f) : null; })(),
      bad: [],
    };
    const skip = 'img,picture,video,canvas,iframe,svg,button,figure,.btn,[class*="-btn"],.win,.phone,.ab-hero,.sp-hero,.as-hero,.ab-end,.fg-sbar,.sp-lb,.sl-rep,[hidden]';
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest(skip)) continue;
      const b = e.getBoundingClientRect(); const area = b.width * b.height; if (area < 30000) continue;
      const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || cs.position === 'fixed') continue;
      const L = lum(cs.backgroundColor); if (L == null) continue;
      if (dark ? L > .45 : L < .08) r.bad.push(e.tagName.toLowerCase() + '.' + String(e.className).trim().split(/\s+/).join('.') + ' ' + cs.backgroundColor);
    }
    return r;
  }, dark);
}

(async () => {
  const b = await chromium.launch();
  for (const [vname, w, h] of VIEWS) for (const [mname, store, scheme, dark] of MODES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, isMobile: w < 600, hasTouch: w < 600, reducedMotion: 'reduce' });
    await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript((s) => { localStorage.setItem('sl-consent', 'essential'); for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('sl-xmas-preview', '0'); }, store);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    for (const u of PAGES) {
      const tag = `${u} ${vname} ${mname}`;
      await p.goto(BASE + u, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(400);
      const r = await check(p, dark);
      ok(r.hasHeader && r.nLogo === 2, `${tag}: header with the two wordmark drawings (${r.nLogo})`);
      ok(r.nVisible === 1, `${tag}: exactly one drawing shown (${r.nVisible})`);
      ok(r.loaded && r.h >= 30, `${tag}: wordmark loaded and >= 30px tall (loaded=${r.loaded}, h=${r.h})`);
      ok(new RegExp((dark ? 'logo-dark' : 'logo-light') + '\\.svg').test(r.src), `${tag}: ${dark ? 'dark' : 'light'} drawing (${r.src.split('/').pop()})`);
      ok(r.alt === 'SnakeList' && r.linkText === '', `${tag}: accessible name SnakeList, no typed letters (alt=${r.alt}, text="${r.linkText}")`);
      if (store['snakelist.theme'] || store['sl-open-theme']) ok(r.theme === (dark ? 'dark' : 'light'), `${tag}: data-theme follows the app (${r.theme})`);
      const isDark = L => L != null && L < .2;
      ok(isDark(r.body) === dark, `${tag}: body background matches (${r.body && r.body.toFixed(3)})`);
      ok(r.header == null || isDark(r.header) === dark, `${tag}: header background matches (${r.header && r.header.toFixed(3)})`);
      ok(r.footer == null || isDark(r.footer) === dark, `${tag}: footer background matches (${r.footer && r.footer.toFixed(3)})`);
      ok(!r.bad.length, `${tag}: no panel of the other theme ${r.bad.slice(0, 4).join(' | ')}`);
    }
    ok(!errs.length, `${vname} ${mname}: no page errors ${errs.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  // the Christmas season: the seasonal wordmark of the matching kind (christmas/xmas.js), on every page type that loads it
  for (const [mname, store, scheme, dark] of [MODES[0], MODES[1]]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: scheme, reducedMotion: 'reduce' });
    await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript((s) => { localStorage.setItem('sl-consent', 'essential'); for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('sl-xmas-preview', '1'); }, store);
    const p = await ctx.newPage();
    for (const u of ['install.html', 'about-snakes/', 'support/', 'species/common-death-adder-acanthophis-antarcticus.html', 'species/country/afghanistan.html', 'species/region/ae-emirate-of-abu-dhabi.html']) {
      await p.goto(BASE + u, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(1500);
      const r = await check(p, dark);
      ok(new RegExp('xmas-logo-' + (dark ? 'dark' : 'light') + '\\.svg').test(r.src) && r.loaded && r.nVisible === 1,
        `Christmas ${u} ${mname}: seasonal ${dark ? 'dark' : 'light'} wordmark (${r.src.split('/').pop()}, loaded=${r.loaded})`);
      ok(!(await p.evaluate(() => document.querySelector('header img.xm-wm'))), `Christmas ${u} ${mname}: no second logo added`);
    }
    await ctx.close();
  }
  await b.close();
  console.log(`logo-theme-p24: ${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
})();
