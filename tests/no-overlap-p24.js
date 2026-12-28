// no-overlap-p24 (24 Dec 2026, docs/quality/no-overlap-p24.md, row D24-NOOVERLAP)
// Eduardo (24 Dec): "In snakelist buttons should never go in top of eachother."
// An automated audit: in each state below, every VISIBLE clickable control (buttons, [role=button] / [role=tab], links that look like
// buttons or chips, select, text inputs, labels of checkboxes/radios, summary, floating buttons, map tools, viewer bars, photo-viewer
// arrows, Christmas / New Year banners and panels, popups, the cookie bar) is compared with every other one:
//  OVERLAP  two controls (neither inside the other) whose visible boxes cross by more than 1 px in both directions AND, sampled with
//           elementsFromPoint inside the crossing (so rounded corners and clipping count as the browser draws them), one is drawn on
//           top of the other. If something that is neither of them (an open modal or its backdrop) is on top of both at every point,
//           it is not counted. A floating button on top of another button or a card's buttons IS a failure.
//  OVERFLOW a control whose own words run outside its box by more than 2 px (or are cut off by overflow:hidden without an ellipsis).
// States: home (top, mid-list, bottom), checklist with filters open + active chips + a search, the filter sheet (phones), Map (+ Latest,
// layers, a country's species box), Sightings, Want to see, Following, Quiz, Camera (controls only), Settings, the cookie bar, a species
// page, a country page, the 3D viewer, the photo viewer (app + species page), the install page.
// Viewports: 320x700 360x780 390x844 412x915 430x932 768x1024 844x390 1024x1366 1366x900 1920x1080.
// Languages: en (always); LANGS=en,pt,de adds Portuguese / German through the REAL Google Translate widget (network needed).
// Run: python3 build-site.py; node tools/perf/ghserve.js 9691 . ; then
//   PORT=9691 node tests/no-overlap-p24.js [--json out.json] [--shots dir]   (VP=320x700,1366x900 STATES=home-top,map LANGS=en,pt)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = +(process.env.PORT || 9691), BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const SHOTS = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const ALL_VP = ['320x700', '360x780', '390x844', '412x915', '430x932', '768x1024', '844x390', '1024x1366', '1366x900', '1920x1080'];
const VPS = (process.env.VP ? process.env.VP.split(',') : ALL_VP).map((s) => { const [w, h] = s.split('x').map(Number); return { width: w, height: h }; });
const LANGS = (process.env.LANGS || 'en').split(',');
const ONLY = process.env.STATES ? process.env.STATES.split(',') : null;
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const report = [];
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

// ---------------- the scanner (runs in the page) ----------------
const SCAN = (opt) => {
  opt = opt || {};
  const W = innerWidth, H = innerHeight;
  const name = (e) => { const out = []; for (let x = e; x && x.nodeType === 1 && out.length < 3; x = x.parentElement) {
    let s = x.tagName.toLowerCase(); if (x.id) { out.unshift(s + '#' + x.id); break; }
    const c = [...x.classList].filter((k) => !/^(on|is-|open|active|sel)/.test(k)).slice(0, 2); if (c.length) s += '.' + c.join('.'); out.unshift(s); }
    const t = (e.innerText || e.value || e.getAttribute('aria-label') || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return out.join('>') + (t ? ' "' + t + '"' : ''); };
  const hidden = (e) => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05 || x.hidden) return true;
      if (cs.clipPath && cs.clipPath !== 'none' && /inset\(50%|circle\(0/.test(cs.clipPath)) return true;
      if (cs.position === 'absolute' && /rect\(0px,? 0px,? 0px,? 0px\)|rect\(1px,? 1px,? 1px,? 1px\)/.test(cs.clip)) return true; }
    return false; };
  // the part of e that can be seen: its box cut by every ancestor that clips (overflow other than visible) and by the window
  const visRect = (e) => { const r = e.getBoundingClientRect(); let L = r.left, T = r.top, R = r.right, B = r.bottom;
    // (a dialog in the top layer, an open popover or a fixed box is not clipped by the boxes it sits in)
    const free = (x) => { try { if (x.matches(':modal, :popover-open')) return true; } catch (er) {} return getComputedStyle(x).position === 'fixed'; };
    if (free(e)) return clipWin(r.left, r.top, r.right, r.bottom);
    for (let x = e.parentElement; x && x !== document.documentElement && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x);
      if (cs.display !== 'contents' && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) { const q = x.getBoundingClientRect();
        if (cs.overflowX !== 'visible') { L = Math.max(L, q.left); R = Math.min(R, q.right); } if (cs.overflowY !== 'visible') { T = Math.max(T, q.top); B = Math.min(B, q.bottom); } }
      if (free(x)) break; }
    return clipWin(L, T, R, B); };
  const clipWin = (L, T, R, B) => { L = Math.max(L, 0); T = Math.max(T, 0); R = Math.min(R, W); B = Math.min(B, H);
    return R - L >= 2 && B - T >= 2 ? { L, T, R, B } : null; };
  // which layer a control lives in: 'bar' (a fixed full-width bar at the top or bottom: a header, the phones' tab bar),
  // 'panel' (a popup, sheet, dialog, side panel - something opened ON TOP of the page on purpose), 'float' (a small floating
  // button / pill / toast) or 'flow' (the page itself, which scrolls)
  const layer = (e) => {
    for (let x = e; x && x !== document.body; x = x.parentElement) {
      const cs = getComputedStyle(x);
      const pop = x.matches('[role=dialog], [role=menu], [role=listbox], [aria-modal=true], dialog, [popover]') || /(^|[\s_-])(pop|popup|popover|menu|sheet|dialog|modal|panel|drawer|lb|lightbox|overlay|cp)([\s_-]|$)/i.test(typeof x.className === 'string' ? x.className : '') || /(pop|panel|sheet|dialog|modal|drawer|menu)$/i.test(x.id || '');
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        const r = x.getBoundingClientRect();
        if (r.width >= W * 0.9 && r.height <= H * 0.3 && (r.top <= 2 || r.bottom >= H - 2) && !pop) return { k: 'bar', el: x };
        if (pop || r.width * r.height >= W * H * 0.12) return { k: 'panel', el: x };
        return { k: 'float', el: x };
      }
      if (cs.position === 'absolute' && pop) { const r = x.getBoundingClientRect(); if (r.width * r.height >= 6000) return { k: 'panel', el: x }; }
    }
    return { k: 'flow', el: null };
  };
  const isBar = (x) => { const cs = getComputedStyle(x); if (cs.position !== 'fixed' && cs.position !== 'sticky') return false; const r = x.getBoundingClientRect();
    return r.width >= W * 0.9 && r.height <= H * 0.3 && (r.top <= 2 || r.bottom >= H - 2) && cs.backgroundColor !== 'rgba(0, 0, 0, 0)'; };
  const marker = (e) => !!e.closest('.lt-pins, .maplibregl-marker, .mapboxgl-marker, .leaflet-marker-pane, .sl-map-pins, .gm-pin, [data-map-marker]');
  const looksLikeButton = (a) => { if (/btn|button|chip|pill|tab|tool|fab/i.test(typeof a.className === 'string' ? a.className : '')) return true;
    const cs = getComputedStyle(a); const bg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
    const bd = cs.borderTopStyle !== 'none' && parseFloat(cs.borderTopWidth) > 0 && cs.borderLeftStyle !== 'none';
    return (bg || bd) && parseFloat(cs.paddingLeft) + parseFloat(cs.paddingTop) >= 4 && cs.display !== 'inline'; };
  const SEL = 'button, [role=button], [role=tab], [role=menuitem], [role=switch], [role=checkbox], [role=radio], select, summary, textarea, ' +
    'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]), label, a[href]';
  const all = [];
  document.querySelectorAll(SEL).forEach((e) => {
    const tag = e.tagName.toLowerCase();
    if (tag === 'label') { const i = e.querySelector('input[type=checkbox], input[type=radio]') || (e.htmlFor && document.getElementById(e.htmlFor));
      if (!i || !/checkbox|radio/.test(i.type || '')) return; }
    if (e.closest('.maplibregl-ctrl-attrib, .leaflet-control-attribution, .goog-te-banner-frame, #goog-gt-tt, .skiptranslate')) return;
    if (hidden(e)) return;
    const v = visRect(e); if (!v) return;
    const ly = layer(e);
    all.push({ e, v, n: name(e), ly, mk: marker(e), btn: tag !== 'a' || e.matches('[role]') || looksLikeButton(e) });
  });
  const overlaps = [];
  const sy = scrollY, maxY = document.documentElement.scrollHeight - innerHeight;
  const atEnd = sy >= maxY - 2, atTop = sy <= 2;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const A = all[i], B = all[j];
    const L = Math.max(A.v.L, B.v.L), R = Math.min(A.v.R, B.v.R), T = Math.max(A.v.T, B.v.T), Bo = Math.min(A.v.B, B.v.B);
    if (R - L <= 1 || Bo - T <= 1) continue;
    if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
    if (A.e.tagName === 'LABEL' && A.e.control === B.e || B.e.tagName === 'LABEL' && B.e.control === A.e) continue;
    // sample the crossing (rounded corners, clipping and stacking as the browser hit-tests them)
    let hit = 0, tot = 0, topA = 0, topB = 0;
    const nx = Math.min(5, Math.max(2, Math.round((R - L) / 4))), ny = Math.min(5, Math.max(2, Math.round((Bo - T) / 4)));
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
      const x = L + (R - L) * (a + 0.5) / nx, y = T + (Bo - T) * (b + 0.5) / ny; tot++;
      const st = document.elementsFromPoint(x, y);
      let ia = -1, ib = -1; st.forEach((el, k) => { if (ia < 0 && A.e.contains(el)) ia = k; if (ib < 0 && B.e.contains(el)) ib = k; });
      if (ia < 0 || ib < 0) continue;
      const up = ia < ib ? A : B, lo = ia < ib ? B : A, il = Math.max(ia, ib);
      // the lower one is under a modal / full-screen layer (not one of its own containers): it cannot be seen or pressed
      if (st.slice(0, il).some((el) => !el.contains(lo.e) && !lo.e.contains(el) && (() => { const r = el.getBoundingClientRect(); return r.width >= W * 0.9 && r.height >= H * 0.85; })())) continue;
      // the lower one (page content) is under a strip / bar of its own here (e.g. the strip behind the corner Bookmarks pill): the page
      // scrolls under that bar, which is allowed, and the floating control is on the bar, not on the page's control
      if (lo.ly.k === 'flow' && st.slice(Math.min(ia, ib) + 1, il).some((el) => !el.contains(lo.e) && !el.contains(up.e) && isBar(el))) continue;
      hit++; if (ia < ib) topA++; else topB++;
    }
    if (!hit || hit / tot < 0.15) continue;
    const up = topA >= topB ? A : B, lo = up === A ? B : A;
    // what counts
    let why = null;
    if (lo.mk) continue;                                              // a map marker under a map control: the map pans
    if (up.ly.k === 'float') why = 'floating control on top';
    else if (up.ly.k === 'bar' || up.ly.k === 'panel') {
      if (lo.ly.k === 'flow') {
        if (up.ly.k === 'bar' && (atEnd && lo.v.B > H / 2 || atTop && lo.v.T < H / 2)) why = 'cannot be scrolled clear of the bar';
        else continue;                                                // the page scrolls under a bar / an opened panel: expected
      } else if (lo.ly.el === up.ly.el) why = 'inside the same ' + up.ly.k;
      else why = up.ly.k + ' on top of a ' + lo.ly.k;
    } else { // flow on top
      if (lo.ly.k !== 'flow') { if (!up.mk) why = 'page control on top of a ' + lo.ly.k; else continue; }
      else why = 'layout overlap';
    }
    if (!up.btn && !lo.btn && why === 'layout overlap') continue;     // two plain text links (wrapped lines)
    if (opt.floatOnly && up.ly.k !== 'float' && lo.ly.k !== 'float') continue;
    overlaps.push({ up: up.n, lo: lo.n, why, layers: up.ly.k + '/' + lo.ly.k, box: [Math.round(L), Math.round(T), Math.round(R - L), Math.round(Bo - T)], share: +(hit / tot).toFixed(2) });
  }
  // words outside their own control
  const overflow = [];
  if (!opt.floatOnly) all.forEach(({ e, n, v, btn }) => {
    const tag = e.tagName.toLowerCase(); if (/^(input|select|textarea)$/.test(tag) || !btn) return;
    if (!(e.innerText || '').trim()) return;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (r.width < 8 || r.height < 8) return;
    let wout = 0; const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let t;
    while ((t = tw.nextNode())) { if (!t.textContent.trim()) continue; const pe = t.parentElement; if (hidden(pe)) continue;
      // words cut off on purpose by a clipping child (an ellipsis) are measured on that child
      let clipK = false; for (let x = pe; x && x !== e; x = x.parentElement) { const c2 = getComputedStyle(x); if (c2.overflowX !== 'visible') { clipK = true; break; } }
      if (clipK) continue;
      const r2 = document.createRange(); r2.selectNodeContents(t);
      [...r2.getClientRects()].forEach((q) => { if (q.width < 1) return; wout = Math.max(wout, r.left - q.left, q.right - r.right, r.top - q.top - 1, q.bottom - r.bottom - 1); }); }
    if (cs.overflowX !== 'visible') wout = 0; // drawn inside its own clip: see "cut off"
    const clipped = (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 2 && cs.textOverflow !== 'ellipsis' && !/auto|scroll/.test(cs.overflowX) && !e.querySelector('img, svg, canvas, video')) ? e.scrollWidth - e.clientWidth : 0;
    if (wout > 2 || clipped > 2) overflow.push({ el: n, by: Math.round(Math.max(wout, clipped)), how: clipped > 2 ? 'cut off' : 'outside', box: [Math.round(v.L), Math.round(v.T), Math.round(v.R - v.L), Math.round(v.B - v.T)] });
  });
  return { n: all.length, overlaps, overflow };
};

// ---------------- pages and states ----------------
async function newCtx(b, vp, lang, o) {
  o = o || {};
  const touch = vp.width <= 1024; // phones, the landscape phone and the tablets are touch devices
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch, locale: 'en-GB', timezoneId: 'Europe/London' });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url();
    if (/^https:\/\/(api\.inaturalist\.org|static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\//.test(u)) return r.continue();
    if (lang !== 'en' && /translate\.google(apis)?\.com|translate\.googleapis\.com|translate-pa\.googleapis\.com|www\.gstatic\.com|fonts\.gstatic\.com|www\.google\.com\/images/.test(u)) return r.continue();
    if (u.startsWith('https://api.country.is/')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ip: '203.0.113.9', country: 'GB' }) });
    return r.abort();
  });
  await ctx.addInitScript(([skip, lang, cookieBar]) => {
    if (sessionStorage.getItem('p24-init')) return; sessionStorage.setItem('p24-init', '1');
    skip.forEach((k) => localStorage.setItem(k, '1'));
    if (cookieBar) localStorage.removeItem('sl-consent'); else localStorage.setItem('sl-consent', 'essential');
    if (lang !== 'en') { localStorage.setItem('sl-lang', lang); localStorage.setItem('sl-lang-at', String(Date.now())); document.cookie = 'googtrans=/en/' + lang + '; path=/'; }
  }, [SKIP, lang, !!o.cookieBar]);
  return ctx;
}
async function openApp(ctx, lang, url, o) {
  o = o || {};
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(String(e.message).slice(0, 160)));
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  await p.goto(BASE + (url || PAGE), { waitUntil: url ? 'load' : 'domcontentloaded', timeout: 180000 });
  if (!url) await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  // past the big opening photo ("Scroll to continue"), as a visitor does - except for the state that checks the photo itself
  if (!url && !o.keepHero) { await p.waitForTimeout(600); await p.click('#hero-cue', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(1200); }
  if (lang !== 'en') { await p.waitForFunction(() => /translated-/.test(document.documentElement.className), null, { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(5000); }
  await p.waitForTimeout(1200);
  return p;
}
const ev = (p, js) => p.evaluate(js);
const tabJs = (id) => `(() => { const t = document.getElementById('${id}'); if (!t) throw new Error('no ${id}'); t.scrollIntoView({ block: 'center' }); t.click(); })()`;
const toTop = "(() => { const g = document.getElementById('grid'); window.scrollTo(0, 0); })()";
// each state: [id, how (async fn(p, vp)), page ('app' | a url | 'app-cookie')]
const STATES = [
  ['home-hero', async (p) => { await p.waitForTimeout(700); }, 'app-hero'],
  ['home-top', async (p) => { await p.waitForTimeout(700); }, 'app'],
  ['home-list', async (p) => { await ev(p, "(() => { const g = document.getElementById('grid'); const c = [...g.querySelectorAll('.card')].filter((c) => c.offsetParent); const k = c[Math.min(c.length - 1, 7)]; window.scrollTo(0, k.getBoundingClientRect().top + scrollY - innerHeight * 0.35); })()"); await p.waitForTimeout(1200); }, 'app'],
  ['home-mid', async (p) => { await ev(p, 'window.scrollTo(0, document.documentElement.scrollHeight / 2)'); await p.waitForTimeout(1500); }, 'app'],
  ['home-bottom', async (p) => { for (let i = 0; i < 3; i++) { await ev(p, 'window.scrollTo(0, document.documentElement.scrollHeight)'); await p.waitForTimeout(900); } }, 'app'],
  ['filters', async (p) => {
    await ev(p, "(() => { const s = document.getElementById('search'); if (s) { s.value = 'Bothrops'; s.dispatchEvent(new Event('input', { bubbles: true })); } })()"); await p.waitForTimeout(900);
    await ev(p, "document.querySelector('.sl-fbtn').click()"); await p.waitForTimeout(600);
    await ev(p, "(() => { document.querySelectorAll('details.fsec').forEach((d) => d.open = true); const c = [...document.querySelectorAll('.fsec button, .fsec .chip, .fsec [data-f]')].filter((b) => b.offsetParent); [0, 3].forEach((i) => c[i] && c[i].click()); })()");
    await p.waitForTimeout(900);
  }, 'app'],
  ['filters-chips', async (p) => {
    await ev(p, "(() => { const s = document.getElementById('search'); if (s) { s.value = 'Bothrops'; s.dispatchEvent(new Event('input', { bubbles: true })); } })()"); await p.waitForTimeout(900);
    await ev(p, "document.querySelector('.sl-fbtn').click()"); await p.waitForTimeout(600);
    await ev(p, "(() => { document.querySelectorAll('details.fsec').forEach((d) => d.open = true); const c = [...document.querySelectorAll('.fsec button, .fsec .chip, .fsec [data-f]')].filter((b) => b.offsetParent); [0, 3].forEach((i) => c[i] && c[i].click()); })()");
    await p.waitForTimeout(600);
    for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
    await ev(p, "(() => { const f = document.getElementById('fbar') || document.getElementById('grid'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 120); })()"); await p.waitForTimeout(900);
  }, 'app'],
  ['map', async (p) => { await ev(p, tabJs('tab-map')); await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 60000 }).catch(() => {});
    await ev(p, "(() => { const g = document.getElementById('globe-stage'); if (g) window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 90); })()"); await p.waitForTimeout(1500); }, 'app'],
  ['map-latest', async (p) => { await ev(p, tabJs('tab-map')); await p.waitForFunction(() => window.SL_MAP_GEO_DONE && document.getElementById('lt-toggle'), null, { timeout: 60000 }).catch(() => {});
    await ev(p, "(() => { const g = document.getElementById('globe-stage'); if (g) window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 90); })()"); await p.waitForTimeout(600);
    await ev(p, "document.getElementById('lt-toggle').click()");
    await p.waitForFunction(() => window.SL_LATEST && ['ok', 'err'].includes(window.SL_LATEST.state().state), null, { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(1500); }, 'app'],
  ['map-layers', async (p) => { await ev(p, tabJs('tab-map')); await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 60000 }).catch(() => {});
    await ev(p, "(() => { const g = document.getElementById('globe-stage'); if (g) window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 90); })()"); await p.waitForTimeout(600);
    await ev(p, "document.getElementById('layers-btn').click()"); await p.waitForTimeout(900); }, 'app'],
  ['map-country', async (p) => { await ev(p, tabJs('tab-map')); await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 60000 }).catch(() => {});
    await ev(p, "(() => { const g = document.getElementById('globe-stage'); if (g) window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 90); })()"); await p.waitForTimeout(600);
    await ev(p, "SL_MAP_SELECT_COUNTRY('br')"); await p.waitForTimeout(3000); }, 'app'],
  ['sightings', async (p) => { await ev(p, tabJs('tab-sightings')); await p.waitForTimeout(2500); }, 'app'],
  ['want-to-see', async (p) => { await ev(p, tabJs('tab-wish')); await p.waitForTimeout(1200); }, 'app'],
  ['following', async (p) => { await ev(p, tabJs('tab-follow')); await p.waitForTimeout(1200); }, 'app'],
  ['quiz', async (p) => { await ev(p, tabJs('tab-quiz')); await p.waitForTimeout(1500); }, 'app'],
  ['camera', async (p) => { await ev(p, tabJs('tab-cam')); await p.waitForTimeout(1800); }, 'app'],
  ['settings', async (p) => { await ev(p, "window.SL_OPEN_SETTINGS ? SL_OPEN_SETTINGS() : document.getElementById('set-btn').click()"); await p.waitForTimeout(1000); }, 'app'],
  ['cookie-bar', async (p) => { await ev(p, 'window.SL_showCookies && window.SL_showCookies()'); await p.waitForSelector('#ck-bar:not([hidden])', { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(1200); }, 'app-cookie'],
  ['cookie-bar-list', async (p) => { await ev(p, 'window.SL_showCookies && window.SL_showCookies()'); await p.waitForSelector('#ck-bar:not([hidden])', { timeout: 6000 }).catch(() => {});
    await ev(p, "(() => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent); const k = c[Math.min(c.length - 1, 5)]; window.scrollTo(0, k.getBoundingClientRect().top + scrollY - innerHeight * 0.4); })()"); await p.waitForTimeout(1500); }, 'app-cookie'],
  ['photo-viewer', async (p) => {
    await ev(p, "(() => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent)[2]; window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 150); })()"); await p.waitForTimeout(900);
    const r = await ev(p, "(() => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => { const r = c.getBoundingClientRect(); return c.offsetParent && r.top > -10 && r.top < innerHeight - 200; })[0]; if (!c) throw new Error('no card on screen at ' + scrollY); const r = c.getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.width / (window.SL_PHOTO_AR || 2.5) / 2 }; })()");
    await p.mouse.click(r.x, r.y); await p.waitForTimeout(1800); }, 'app'],
  ['species-page', async (p) => { await p.waitForTimeout(800); }, 'species/western-diamond-backed-rattlesnake-crotalus-atrox.html'],
  ['species-page-bottom', async (p) => { await ev(p, 'window.scrollTo(0, document.documentElement.scrollHeight)'); await p.waitForTimeout(1200); }, 'species/western-diamond-backed-rattlesnake-crotalus-atrox.html'],
  ['species-photo-viewer', async (p) => { await p.click('.sp-photo img', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(1200); }, 'species/western-diamond-backed-rattlesnake-crotalus-atrox.html'],
  ['viewer-3d', async (p) => { await p.click('.sp-realbtn', { timeout: 5000 }).catch(() => {});
    await p.waitForFunction(() => window.__sp3d || document.querySelector('canvas.sp3d-canvas'), null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(2500); }, 'species/western-diamond-backed-rattlesnake-crotalus-atrox.html'],
  ['country-page', async (p) => { await p.waitForTimeout(800); }, 'species/country/brazil.html'],
  ['country-page-mid', async (p) => { await ev(p, 'window.scrollTo(0, document.documentElement.scrollHeight / 2)'); await p.waitForTimeout(1200); }, 'species/country/brazil.html'],
  ['install', async (p) => { await p.waitForTimeout(800); }, 'install.html'],
  // sweeps: the page scrolled step by step (0.41 of a screen each, from the list down to the end); at each stop, nothing that floats
  // (Bookmarks pill, back to top, toasts...) may sit on a control. The floating buttons come in once scrolling pauses, so each stop waits.
  ['home-sweep', async (p) => { await ev(p, "(() => { const g = document.getElementById('grid'); window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 40); })()"); await p.waitForTimeout(700); }, 'app', { sweep: 14 }],
  ['species-sweep', async (p) => { await p.waitForTimeout(500); }, 'species/western-diamond-backed-rattlesnake-crotalus-atrox.html', { sweep: 12 }],
  ['country-sweep', async (p) => { await p.waitForTimeout(500); }, 'species/country/brazil.html', { sweep: 12 }],
];

(async () => {
  let b = await chromium.launch({ args: GL });
  const t0 = Date.now();
  try {
    for (const lang of LANGS) for (const vp of VPS) {
      const tag = lang + ' ' + vp.width + 'x' + vp.height;
      let ctx = null, p = null, cur = null;
      for (const [id, fn, where, o] of STATES) {
        if (ONLY && !ONLY.includes(id)) continue;
        // a fresh page for every app state (nothing left open from the one before); other pages reuse one per url
        try {
          if (ctx) { await ctx.close().catch(() => {}); ctx = null; }
          ctx = await newCtx(b, vp, lang, { cookieBar: where === 'app-cookie' });
          p = await openApp(ctx, lang, /^app/.test(where) ? null : where, { keepHero: where === 'app-hero' });
          await fn(p, vp);
          let r;
          if (o && o.sweep) {
            r = { n: 0, overlaps: [], overflow: [] }; const seen = new Set();
            for (let k = 0; k <= o.sweep; k++) {
              if (k) { const end = await ev(p, '(() => { const y = scrollY; window.scrollBy(0, Math.round(innerHeight * 0.41)); return Math.abs(scrollY - y) < 2; })()'); if (end && k > 1) break; }
              await p.waitForTimeout(700);
              const q = await p.evaluate(SCAN, { floatOnly: true }); r.n = Math.max(r.n, q.n);
              q.overlaps.forEach((x) => { const key = x.up.replace(/ ".*/, '') + '|' + x.lo.replace(/ ".*/, ''); if (!seen.has(key)) { seen.add(key); x.stop = k; r.overlaps.push(x); } });
              if (SHOTS && q.overlaps.length && r.overlaps.some((x) => x.stop === k)) await p.screenshot({ path: path.join(SHOTS, (lang + '-' + vp.width + 'x' + vp.height + '-' + id + '-' + k).replace(/[^\w.-]+/g, '-') + '.jpg'), type: 'jpeg', quality: 75 });
            }
          } else r = await p.evaluate(SCAN, {});
          let tr = null;
          if (lang !== 'en') {
            tr = await ev(p, "(() => ({ on: /translated-/.test(document.documentElement.className), sample: [...document.querySelectorAll('button')].filter((b) => b.offsetParent && b.innerText.trim().length > 3).slice(0, 4).map((b) => b.innerText.trim().replace(/\\s+/g, ' ').slice(0, 24)) }))()");
            ok(tr.on, tag + ' ' + id + ': the page is translated by Google (' + tr.sample.join(' | ') + ')');
          }
          report.push({ lang, vp: vp.width + 'x' + vp.height, state: id, controls: r.n, overlaps: r.overlaps, overflow: r.overflow, translated: tr });
          const msg = r.overlaps.map((x) => '[' + x.up + ' ON ' + x.lo + ' (' + x.why + ') @' + x.box.join(',') + (x.stop != null ? ' stop ' + x.stop : '') + ']').join(' ');
          ok(r.overlaps.length === 0, tag + ' ' + id + ': no control on top of another (' + r.n + ' controls)' + (msg ? ' - ' + msg : ''));
          ok(r.overflow.length === 0, tag + ' ' + id + ': no words outside their control' + (r.overflow.length ? ' - ' + r.overflow.map((o) => o.el + ' ' + o.how + ' ' + o.by + 'px').join(' | ') : ''));
          if (SHOTS && !(o && o.sweep) && (r.overlaps.length || r.overflow.length || process.env.ALLSHOTS)) await p.screenshot({ path: path.join(SHOTS, (lang + '-' + vp.width + 'x' + vp.height + '-' + id).replace(/[^\w.-]+/g, '-') + '.jpg'), type: 'jpeg', quality: 75 });
        } catch (e) {
          if (/has been closed|Browser closed|crashed/i.test(String(e.message))) { try { await b.close(); } catch (er) {} b = await chromium.launch({ args: GL }); ctx = null; } // (a crashed browser: start a new one)
          report.push({ lang, vp: vp.width + 'x' + vp.height, state: id, error: String(e.message).slice(0, 200) }); ok(false, tag + ' ' + id + ': state could not be opened - ' + String(e.message).slice(0, 160)); }
      }
      if (ctx) await ctx.close().catch(() => {});
      if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
      console.log('  (' + tag + ' done, ' + Math.round((Date.now() - t0) / 1000) + ' s)');
    }
  } catch (e) { ok(false, 'test crashed: ' + (e && e.stack || e)); }
  await b.close();
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
