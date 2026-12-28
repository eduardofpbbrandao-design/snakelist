// qa-p25 (25 Dec 2026, docs/quality/qa-p25.md, rows D25-QA-xx) - the site-wide mobile / tablet / desktop QA round.
// Eduardo (25 Dec): "SNAKELIST NEEDS A SERIOUS WEBSITE-WIDE QUALITY IMPROVEMENT. MOBILE IS NOT GOOD ENOUGH." This test keeps the bugs
// that round found and fixed from coming back:
//  A. D25-QA-01 in a translated page (stand-in for Google Translate: html.translated-ltr + the words Google would write), the words
//     of the EMPTY photo band ("No photos found" -> "Keine Fotos gefunden") are not drawn over a card that HAS a photo; a card without
//     a photo still shows them, translated
//  B. D25-QA-02 a card's Mark Seen / See more info in long translations (German, French, Arabic) at 360 px: every word is inside its
//     button, nothing cut off (two lines allowed); English stays one line
//  C. D25-QA-06 the phones' bottom bar: a long translated label ("Liste de contrôle") is not cut ("Liste de c..."), the bar keeps 60px
//  D. D25-QA-05 the card's "3D" is never translated (translate="no")
//  E. D25-QA-03 photo viewer on a phone held sideways (844x390, 915x412), a one-photo snake and a several-photo snake: the whole
//     viewer is on the screen (no part above or below it), the three buttons are one line each and their words inside them; a
//     portrait phone (390) keeps its stacked full-width buttons
//  F. D25-QA-04 the phone's top strip (meta theme-color) follows the theme: light page -> light strip, dark -> dark, on the Install
//     page, a species page, a country page and the app, with the app's choice against the opposite device setting, and it follows a
//     theme change without a reload
//  G. no sideways scrolling: app (top, list, filters sheet, photo viewer), species page, country page, install page at 320x568,
//     360x780, 390x844, 844x390, 768x1024 and 1366x900
//  H. species URLs stay valid after a language change: with every visible card's name "translated", See more info's address of
//     each is a real page (HTTP 200)
//  I. language and theme are remembered across reloads (sl-lang -> googtrans cookie; snakelist.theme -> data-theme on the app and
//     on a species page); a search typed in the app survives a reload and Back from a species page
//  J. accessibility basics on the app's home and a species page: <html lang>, every visible button / link has a name, every
//     visible image has an alt, inputs have a label, no duplicate ids among visible controls
// Run: python3 build-site.py; node tools/perf/ghserve.js 9881 . ; then
//   PORT=9881 PAGE=index.html BASE=http://127.0.0.1:9881/ node tests/qa-p25.js [shot-dir]      (PART=ABCDEFGHIJ by default)
// Against the live site (the build before this round): BASE=https://snakelist.com/ PAGE= node tests/qa-p25.js
// Nothing outside the served site is reached except iNaturalist's open photos (when BASE is local).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = +(process.env.PORT || 9881), PAGE = process.env.PAGE == null ? 'index.html' : process.env.PAGE;
const BASE = process.env.BASE || 'http://127.0.0.1:' + PORT + '/';
const LIVE = /^https:/.test(BASE), HTML = LIVE ? '' : '.html';
const PART = process.env.PART || 'ABCDEFGHIJ';
const SHOTS = process.argv[2] || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const T = +(process.env.TMO || 180000);
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const SP = 'species/western-diamond-backed-rattlesnake-crotalus-atrox' + HTML, CY = 'species/country/brazil' + HTML;

async function ctxFor(b, w, h, o) {
  o = o || {};
  const touch = w <= 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch, colorScheme: o.scheme || 'light', locale: 'en-GB', timezoneId: 'Europe/London' });
  if (!LIVE) await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    const u = r.request().url();
    if (/^https:\/\/(api\.inaturalist\.org|static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\//.test(u)) return r.continue();
    if (u.startsWith('https://api.country.is/')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ip":"203.0.113.9","country":"GB"}' });
    return r.abort();
  });
  await ctx.addInitScript(([skip, st]) => {
    if (sessionStorage.getItem('qa25-init')) return; sessionStorage.setItem('qa25-init', '1');
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    Object.keys(st).forEach((k) => localStorage.setItem(k, st[k]));
  }, [SKIP, o.store || {}]);
  return ctx;
}
async function openApp(ctx, q) {
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(String(e.message).slice(0, 160)));
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  await p.goto(BASE + PAGE + (q || ''), { waitUntil: 'domcontentloaded', timeout: T });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: T });
  await p.waitForTimeout(600); await p.click('#hero-cue', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(1200);
  return p;
}
async function openPage(ctx, url) {
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(String(e.message).slice(0, 160)));
  await p.goto(BASE + url, { waitUntil: 'load', timeout: T }); await p.waitForTimeout(900);
  return p;
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 70 }).catch(() => {}); };
const toList = (p) => p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent)[3]; window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 60); });
// the stand-in for Google Translate: the page is marked translated and the given words replace the English ones
const TRANSLATE = (map) => {
  document.documentElement.classList.add('translated-ltr');
  const rep = (el, t) => { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, first = true; const all = []; while ((n = tw.nextNode())) if (n.textContent.trim()) all.push(n);
    all.forEach((x) => { x.textContent = first ? t : ''; first = false; }); };
  [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).forEach((c) => {
    const mb = c.querySelector('.card-bottom .map-btn'); if (mb && map.more) rep(mb, map.more);
    const sb = c.querySelector('.card-bottom .seen-btn .lbl-mark') || c.querySelector('.card-bottom .seen-btn'); if (sb && map.mark) rep(sb, map.mark);
    const nm = c.querySelector('.card-name:not(.is-sci)'); if (nm && map.name) rep(nm, map.name);
  });
  const bl = document.querySelector('#sl-bnav .sl-bn-l'); if (bl && map.bnav) bl.textContent = map.bnav;
  if (window.SL_FIT_LABELS) window.SL_FIT_LABELS();
};
// words of a control that are hidden (cut off by the control or by the box that clips them), in px
const CUT = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent).slice(0, 6).map((e) => {
  const r = e.getBoundingClientRect(); let worst = 0;
  const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const par = n.parentElement; const cs = getComputedStyle(par); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const pr = par.getBoundingClientRect(); if (pr.width <= 2 || pr.height <= 2) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const q of rg.getClientRects()) worst = Math.max(worst, r.left - q.left, q.right - r.right, r.top - q.top, q.bottom - r.bottom); }
  // a box inside the control that clips its words (the label span): its words must fit it
  for (const x of [e, ...e.querySelectorAll('*')]) { const cs = getComputedStyle(x); if (cs.display === 'none' || !x.textContent.trim()) continue;
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') worst = Math.max(worst, x.scrollWidth - x.clientWidth - 1, x.scrollHeight - x.clientHeight - 1); }
  return { t: e.innerText.trim().replace(/\s+/g, ' ').slice(0, 34), cut: Math.round(worst), h: Math.round(r.height) };
});

(async () => {
  const pr = process.env.HTTPS_PROXY;
  const b = await chromium.launch({ proxy: LIVE && pr ? { server: pr } : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    if (/[ABCDH]/.test(PART)) { // ---- A B C D H: one phone, the app, a stand-in translation ----
      const ctx = await ctxFor(b, 360, 780); const p = await openApp(ctx);
      await toList(p); await p.waitForTimeout(900);
      if (/B/.test(PART)) {
        const en = await p.evaluate(CUT, '#grid .card-bottom .map-btn');
        ok(en.length && en.every((x) => x.h <= 40), 'B English: See more info stays one line (' + en.map((x) => x.h).join(',') + 'px)');
      }
      // the photo band: which cards have a photo, which have none (Search "a" brings no-photo cards too - use the list as it is)
      if (/A/.test(PART)) {
        await p.evaluate(() => { document.documentElement.classList.add('translated-ltr'); window.SL_TX_PSEUDO && window.SL_TX_PSEUDO(); });
        await p.waitForTimeout(400);
        const ready = await p.evaluate(() => { const pool = document.getElementById('sl-tx-pool'); if (!pool) return false;
          const sp = [...pool.children].find((s) => s.textContent.trim() === 'No photos found'); if (!sp) return false; sp.textContent = 'Keine Fotos gefunden';
          const o = [...pool.children].find((s) => s.textContent.trim() === 'No openly licensed photo yet'); if (o) o.textContent = 'Noch kein frei lizenziertes Foto';
          window.SL_TX_PSEUDO(); return true; });
        ok(ready, 'A the translated words for the photo band are in place (stand-in)');
        await p.waitForTimeout(500);
        const r = await p.evaluate(() => { const out = { photo: [], none: [] };
          [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).forEach((c) => { const cs = getComputedStyle(c, '::before');
            (cs.backgroundImage && cs.backgroundImage !== 'none' ? out.photo : out.none).push(cs.content); });
          // a card with no photo, made on purpose (a copy of a card, its photo rules don't match the made-up id)
          const g = document.getElementById('grid'), c0 = g.querySelector('.card'); const k = c0.cloneNode(true); k.dataset.id = 'qa25-none'; k.removeAttribute('style'); k.style.cssText = '';
          g.appendChild(k); const cs = getComputedStyle(k, '::before'); out.made = cs.content; out.madeBg = cs.backgroundImage; k.remove(); return out; });
        ok(r.photo.length >= 3 && r.photo.every((c) => !/Keine|No photos/.test(c)), 'A no words over a photo in a translated page (' + r.photo.length + ' cards with a photo, contents ' + [...new Set(r.photo)].join(' | ').slice(0, 60) + ')');
        ok(/Keine Fotos gefunden/.test(r.made) && r.madeBg === 'none', 'A a card without a photo still shows the band\'s words, translated (' + String(r.made).slice(0, 40) + ')');
        await shot(p, 'A-translated-cards-360');
      }
      if (/D/.test(PART)) {
        const d = await p.evaluate(() => [...document.querySelectorAll('#grid .card .td-card-btn')].filter((e) => e.offsetParent).slice(0, 5).map((e) => { const t = e.closest('[translate="no"], .notranslate'); const s = e.querySelector('[translate="no"]'); return !!(s && s.textContent.trim() === '3D') || !!t; }));
        ok(d.length && d.every(Boolean), 'D the cards\' "3D" is marked translate="no" (' + d.length + ' cards)');
      }
      if (/B/.test(PART)) {
        for (const [lang, more, mark] of [['de', 'Weitere Informationen anzeigen', 'Mark Seen'], ['fr', "Voir plus d'infos", 'Marquer comme vu'], ['ar', 'اطلع على مزيد من المعلومات', 'علامة المشاهدة']]) {
          await p.evaluate(TRANSLATE, { more, mark }); await p.waitForTimeout(700);
          const m = await p.evaluate(CUT, '#grid .card-bottom .map-btn'), s = await p.evaluate(CUT, '#grid .card-bottom .seen-btn');
          ok(m.length && m.every((x) => x.cut <= 1), `B ${lang}: "${more}" is whole inside See more info (cut px: ${m.map((x) => x.cut).join(',')})`);
          ok(s.length && s.every((x) => x.cut <= 1), `B ${lang}: "${mark}" is whole inside Mark Seen (cut px: ${s.map((x) => x.cut).join(',')})`);
          const row = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent)[3]; const bs = [...c.querySelectorAll('.card-bottom > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
            let bad = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], q = bs[j]; if (a.left < q.right - 1 && q.left < a.right - 1 && a.top < q.bottom - 1 && q.top < a.bottom - 1) bad++; }
            const cr = c.getBoundingClientRect(); return { bad, inside: bs.every((r) => r.left >= cr.left - 1 && r.right <= cr.right + 1) }; });
          ok(row.bad === 0 && row.inside, `B ${lang}: the card's buttons don't overlap and stay inside the card`);
          if (lang === 'de') await shot(p, 'B-de-cards-360');
        }
      }
      if (/C/.test(PART)) {
        await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800);
        await p.evaluate(TRANSLATE, { bnav: 'Liste de contrôle' }); await p.waitForTimeout(400);
        const c = await p.evaluate(() => { const n = document.getElementById('sl-bnav'); const bt = n && n.querySelector('button'); const l = bt && bt.querySelector('.sl-bn-l'); if (!l || !n.offsetWidth) return null;
          const lh = parseFloat(getComputedStyle(l).lineHeight) || 12; return { sw: l.scrollWidth, cw: l.clientWidth, sh: l.scrollHeight, ch: l.clientHeight, lines: Math.round(l.getBoundingClientRect().height / lh), bh: Math.round(bt.getBoundingClientRect().height), nh: Math.round(n.getBoundingClientRect().height) }; });
        ok(c && c.sw <= c.cw + 1 && c.sh <= c.ch + 1, 'C bottom bar: "Liste de contrôle" is not cut off ' + JSON.stringify(c));
        ok(c && c.lines <= 2 && c.bh <= 61, 'C bottom bar: at most two lines and the bar keeps its height (button ' + (c && c.bh) + 'px)');
        await shot(p, 'C-fr-bnav-360');
      }
      if (/H/.test(PART)) {
        await toList(p); await p.waitForTimeout(500);
        await p.evaluate(TRANSLATE, { name: 'Westliche Diamant-Klapperschlange' }); await p.waitForTimeout(300);
        const urls = await p.evaluate(() => [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).slice(0, 24).map((c) => window.SL_SP_PAGE_URL ? window.SL_SP_PAGE_URL(c.dataset.id) : ''));
        const st = await p.evaluate(async (us) => Promise.all(us.map((u) => fetch(u, { method: 'HEAD' }).then((r) => r.status).catch(() => 0))), urls);
        ok(urls.length >= 10 && st.every((s) => s === 200), 'H after a language change every card\'s species page exists (' + st.filter((s) => s === 200).length + '/' + urls.length + ')' + (st.some((s) => s !== 200) ? ' bad: ' + urls.filter((u, i) => st[i] !== 200).slice(0, 3).join(' ') : ''));
      }
      ok(p.errs.length === 0, 'no page errors (A-D, H)' + (p.errs.length ? ': ' + p.errs.slice(0, 2).join(' | ') : ''));
      await ctx.close();
    }

    if (/E/.test(PART)) { // ---- E the photo viewer on a phone held sideways ----
      for (const [w, h] of [[844, 390], [915, 412], [390, 844]]) for (const many of [false, true]) {
        const ctx = await ctxFor(b, w, h); const p = await openApp(ctx, many ? '?q=Pantherophis' : '?q=Bothrops');
        const id = await p.evaluate((many) => { const all = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent && getComputedStyle(c, '::before').backgroundImage !== 'none');
          const c = many ? document.querySelector('#grid .card[data-id="pantherophis-guttatus"]') : all.find((c) => !c.querySelector('.g24-count, .g24-ind')) || all[0]; c.scrollIntoView({ block: 'center' }); return c.dataset.id; }, many);
        await p.waitForTimeout(1000);
        const xy = await p.evaluate((id) => { const r = document.querySelector('#grid .card[data-id="' + id + '"]').getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.width / (window.SL_PHOTO_AR || 1.5) * 0.4 }; }, id);
        await p.mouse.click(xy.x, xy.y); await p.waitForTimeout(2000);
        const r = await p.evaluate(() => { const lb = document.querySelector('.photo-lightbox.open'); if (!lb) return null; const f = lb.querySelector('figure').getBoundingClientRect(), fr = lb.querySelector('.pl-frame').getBoundingClientRect();
          const acts = [...lb.querySelectorAll('.pl-acts > a, .pl-acts > button')].filter((e) => e.offsetParent).map((e) => { const q = e.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(); return { h: Math.round(q.height), w: Math.round(q.width), out: Math.round(Math.max(q.left - t.left, t.right - q.right, 0)) }; });
          const ctl = [...lb.querySelectorAll('button, a')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((q) => q.width > 4);
          return { top: Math.round(f.top), bottom: Math.round(f.bottom), frameW: Math.round(fr.width), frameTop: Math.round(fr.top), acts, offs: ctl.filter((q) => q.top < -1 || q.bottom > innerHeight + 1 || q.left < -1 || q.right > innerWidth + 1).length, W: innerWidth, H: innerHeight }; });
        const tag = `E ${w}x${h} ${many ? 'several photos' : 'one photo'} (${id})`;
        ok(!!r, tag + ': the viewer opened');
        if (r) {
          ok(r.top >= -1 && r.bottom <= r.H + 1 && r.frameTop >= -1, `${tag}: the whole viewer is on the screen (figure ${r.top}..${r.bottom} of ${r.H})`);
          ok(r.offs === 0, `${tag}: no button outside the screen`);
          ok(r.acts.length >= 2 && r.acts.every((a) => a.out <= 1), `${tag}: the buttons' words are inside them (${r.acts.map((a) => a.out).join(',')})`);
          if (w > h) { ok(r.acts.every((a) => a.h <= 40), `${tag}: each button is one line (${r.acts.map((a) => a.h).join(',')}px high)`); ok(r.frameW >= r.W * 0.38, `${tag}: the photo is big enough (${r.frameW}px wide)`); }
          else ok(r.acts.every((a) => a.w >= r.W - 40), `${tag}: portrait keeps the full-width stacked buttons`);
        }
        await shot(p, `E-viewer-${w}x${h}-${many ? 'many' : 'one'}`);
        await ctx.close();
      }
    }

    if (/F/.test(PART)) { // ---- F the phone's top strip follows the theme ----
      const lum = (hex) => { const m = String(hex || '').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i); if (!m) return -1; const [r, g, b2] = m.slice(1).map((x) => parseInt(x, 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b2; };
      for (const [name, url] of [['install', 'install.html'], ['species page', SP], ['country page', CY], ['app', PAGE + '#']]) for (const [app, dev] of [['light', 'dark'], ['dark', 'light']]) {
        const ctx = await ctxFor(b, 390, 844, { scheme: dev, store: { 'snakelist.theme': app } });
        const p = name === 'app' ? await openApp(ctx) : await openPage(ctx, url); await p.waitForTimeout(1200);
        const c = await p.evaluate(() => { const m = document.querySelector('meta[name="theme-color"]'); return m ? m.content : ''; });
        const L = lum(c);
        ok(app === 'light' ? L > 0.6 : L >= 0 && L < 0.4, `F ${name}: app theme ${app} on a ${dev} device -> top strip ${c} (luminance ${L.toFixed(2)})`);
        if (name === 'install' && app === 'light') { // a theme change without a reload
          await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await p.waitForTimeout(900);
          const c2 = await p.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
          ok(lum(c2) >= 0 && lum(c2) < 0.4, `F install: switching to dark changes the strip at once (${c2})`);
        }
        await ctx.close();
      }
    }

    if (/G/.test(PART)) { // ---- G no sideways scrolling ----
      const OV = () => ({ sw: document.documentElement.scrollWidth, w: innerWidth });
      for (const [w, h] of [[320, 568], [360, 780], [390, 844], [844, 390], [768, 1024], [1366, 900]]) {
        const ctx = await ctxFor(b, w, h); const p = await openApp(ctx);
        const res = [];
        res.push(['home', await p.evaluate(OV)]);
        await toList(p); await p.waitForTimeout(600); res.push(['list', await p.evaluate(OV)]);
        await p.evaluate(() => { const s = document.getElementById('search'); s.value = 'python'; s.dispatchEvent(new Event('input', { bubbles: true })); const f = document.querySelector('.sl-fbtn'); if (f) f.click(); }); await p.waitForTimeout(900);
        res.push(['filters', await p.evaluate(OV)]);
        for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
        for (const [n, u] of [['species', SP], ['country', CY], ['install', 'install.html']]) { const q = await openPage(ctx, u); res.push([n, await q.evaluate(OV)]); await q.close(); }
        const bad = res.filter(([, r]) => r.sw > r.w + 1);
        ok(bad.length === 0, `G ${w}x${h}: no sideways scrolling (${res.map(([n, r]) => n + ' ' + r.sw).join(', ')})`);
        await ctx.close();
      }
    }

    if (/I/.test(PART)) { // ---- I remembered across reloads ----
      { const ctx = await ctxFor(b, 390, 844, { store: { 'sl-lang': 'de', 'sl-lang-at': String(Date.now()) } }); const p = await openApp(ctx);
        await p.reload({ waitUntil: 'domcontentloaded', timeout: T }); await p.waitForFunction(() => window.__introDone, null, { timeout: T }); await p.waitForTimeout(800);
        const r = await p.evaluate(() => ({ ls: localStorage.getItem('sl-lang'), ck: /googtrans=\/(en|auto)\/de/.test(document.cookie) }));
        ok(r.ls === 'de' && r.ck, 'I language: German is still chosen after a reload (sl-lang ' + r.ls + ', googtrans cookie ' + r.ck + ')');
        const q = await openPage(ctx, SP); const r2 = await q.evaluate(() => ({ ls: localStorage.getItem('sl-lang'), ck: /googtrans=\/(en|auto)\/de/.test(document.cookie) }));
        ok(r2.ls === 'de' && r2.ck, 'I language: a species page opened next keeps German');
        await ctx.close(); }
      { const ctx = await ctxFor(b, 390, 844, { scheme: 'light', store: { 'snakelist.theme': 'dark' } }); const p = await openApp(ctx);
        await p.reload({ waitUntil: 'domcontentloaded', timeout: T }); await p.waitForFunction(() => window.__introDone, null, { timeout: T }); await p.waitForTimeout(800);
        const t1 = await p.evaluate(() => document.documentElement.getAttribute('data-sl-theme') || document.documentElement.getAttribute('data-theme'));
        const q = await openPage(ctx, SP); const t2 = await q.evaluate(() => document.documentElement.getAttribute('data-theme'));
        ok(t1 === 'dark' && t2 === 'dark', `I theme: dark stays dark after a reload (${t1}) and on a species page (${t2}) on a light device`);
        await ctx.close(); }
      { const ctx = await ctxFor(b, 390, 844); const p = await openApp(ctx);
        await p.evaluate(() => { const s = document.getElementById('search'); s.scrollIntoView({ block: 'center' }); s.focus(); });
        await p.keyboard.type('python', { delay: 40 }); await p.waitForTimeout(1500);
        const n0 = await p.evaluate(() => [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).length);
        await p.reload({ waitUntil: 'domcontentloaded', timeout: T }); await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: T }); await p.waitForTimeout(1500);
        const v1 = await p.evaluate(() => document.getElementById('search').value);
        ok(v1 === 'python', `I search: "python" is still in the box after a reload ("${v1}", ${n0} cards before)`);
        await p.goto(BASE + SP, { waitUntil: 'load', timeout: T }); await p.waitForTimeout(600);
        await p.goBack({ waitUntil: 'domcontentloaded', timeout: T }); await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: T }); await p.waitForTimeout(1500);
        const v2 = await p.evaluate(() => ({ v: document.getElementById('search').value, n: [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).length }));
        ok(v2.v === 'python' && v2.n <= Math.max(n0, 60), `I search: Back from a species page keeps "python" and its results ("${v2.v}", ${v2.n} cards)`);
        await ctx.close(); }
    }

    if (/J/.test(PART)) { // ---- J accessibility basics ----
      const A11Y = () => { const vis = (e) => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden' || x.getAttribute('aria-hidden') === 'true') return false; } return true; };
        const nm = (e) => (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') && (document.getElementById(e.getAttribute('aria-labelledby')) || {}).textContent || e.innerText || e.textContent || e.title || e.value || (e.querySelector('img[alt]') || {}).alt || '').trim();
        const ctl = [...document.querySelectorAll('button, a[href], [role=button]')].filter(vis);
        const noName = ctl.filter((e) => !nm(e)).map((e) => e.outerHTML.slice(0, 80));
        const imgs = [...document.querySelectorAll('img')].filter(vis).filter((i) => !i.hasAttribute('alt')).map((i) => i.src.split('/').pop().slice(0, 40));
        const inp = [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(vis).filter((i) => !(i.labels && i.labels.length) && !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby') && !i.placeholder && !i.title).map((i) => i.id || i.name || i.type);
        const ids = {}; document.querySelectorAll('[id]').forEach((e) => { if (vis(e) && e.matches('button, a, input, select, textarea, [role]')) ids[e.id] = (ids[e.id] || 0) + 1; });
        return { lang: document.documentElement.lang, noName, imgs, inp, dup: Object.keys(ids).filter((k) => ids[k] > 1) }; };
      for (const [w, h] of [[390, 844], [1366, 900]]) {
        const ctx = await ctxFor(b, w, h);
        for (const [name, url] of [['app', null], ['species page', SP], ['install', 'install.html']]) {
          const p = url ? await openPage(ctx, url) : await openApp(ctx);
          const r = await p.evaluate(A11Y);
          ok(/^en/.test(r.lang), `J ${name} ${w}: <html lang="${r.lang}">`);
          ok(r.noName.length === 0, `J ${name} ${w}: every visible button / link has a name` + (r.noName.length ? ' - ' + r.noName.length + ': ' + r.noName.slice(0, 2).join(' | ') : ''));
          ok(r.imgs.length === 0, `J ${name} ${w}: every visible image has an alt` + (r.imgs.length ? ': ' + r.imgs.slice(0, 3).join(', ') : ''));
          ok(r.inp.length === 0, `J ${name} ${w}: every visible field has a label` + (r.inp.length ? ': ' + r.inp.slice(0, 3).join(', ') : ''));
          ok(r.dup.length === 0, `J ${name} ${w}: no two visible controls share an id` + (r.dup.length ? ': ' + r.dup.slice(0, 3).join(', ') : ''));
          await p.close();
        }
        await ctx.close();
      }
    }
  } catch (e) { ok(false, 'test crashed: ' + (e && e.stack || e).toString().slice(0, 400)); }
  await b.close();
  console.log(`\nqa-p25: ${passes} passed, ${fails} failed`);
})();
