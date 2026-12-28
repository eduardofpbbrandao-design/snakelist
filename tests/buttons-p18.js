// P18 (buttons): no browser-default ("unstyled") controls anywhere on SnakeList.
// Run: python3 build-site.py, serve the repo, then
//   PORT=<port> node tests/buttons-p18.js [--json out.json] [--quick] [--ny-only] [screenshot-dir]
// What it does, at 1366x900 and 390x844 (phone: touch), light and dark:
//   * opens every tab and the panels/dialogs people reach from them (filters, Map + a country's species cards, Sightings +
//     Add sighting, Quiz + Snake ID Game, Following, Want to see, Guide, Camera, Settings and each of its tabs, Report,
//     Bookmarks, Achievements, Plus, the Christmas door + tasks chips, Share), and the other pages (a species page with no
//     photo, about pages, install, support, donate, privacy, terms, 404, sizers)
//   * in each state, every VISIBLE button / input / select / textarea / summary / [role=button] is checked against
//     Chromium's own default look: grey face rgb(239,239,239) (dark rgb(107,107,107)), outset/inset 2px borders, the
//     default control font (13.3333px Arial) with no radius. Two or more of those signals = "browser default" = FAIL.
//   * the Map's "Have a photo? Send it to SnakeList" (a card copied into the country panel) is styled like the checklist's
//     and pressing it opens the photo form (it used to be a plain white rectangle and opened the snake instead)
// The Christmas Cabin page (christmas/index.html) is listed but not failed (another helper owns it).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9401, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const QUICK = args.includes('--quick'), NY_ONLY = args.includes('--ny-only');
const SHOTS = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--json') || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const report = [];

// ---- the scanner (runs in the page) ----
const SCAN = () => {
  const DEF_BG = ['rgb(239, 239, 239)', 'rgb(240, 240, 240)', 'rgb(107, 107, 107)', 'rgb(233, 233, 237)'];
  const path = (e) => { const out = []; for (let x = e; x && x.nodeType === 1 && out.length < 4; x = x.parentElement) {
    let s = x.tagName.toLowerCase(); if (x.id) { out.unshift(s + '#' + x.id); break; }
    const c = [...x.classList].filter((k) => !/^(on|is-|open|active)/.test(k)).slice(0, 2); if (c.length) s += '.' + c.join('.'); out.unshift(s); } return out.join(' > '); };
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    if (r.bottom < -2000 || r.top > innerHeight + 4000) return true; // far off but laid out: still check
    for (let x = e; x; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; }
    const cs = getComputedStyle(e); if (cs.clipPath && cs.clipPath !== 'none' && /inset\(50%|circle\(0/.test(cs.clipPath)) return false;
    if (cs.clip && /rect\(0px,? 0px,? 0px,? 0px\)|rect\(1px/.test(cs.clip)) return false;
    return true; };
  const SEL = 'button, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]), select, textarea, summary, [role=button], a[class*=btn], a[class*=button]';
  const out = [];
  document.querySelectorAll(SEL).forEach((e) => {
    if (!vis(e)) return;
    if (e.closest('.maplibregl-ctrl-attrib, .leaflet-control-attribution')) return;
    const cs = getComputedStyle(e), sig = [];
    const tag = e.tagName.toLowerCase();
    if (DEF_BG.includes(cs.backgroundColor) && cs.backgroundImage === 'none') sig.push('grey face ' + cs.backgroundColor);
    const bs = [cs.borderTopStyle, cs.borderLeftStyle];
    if (bs.some((s) => s === 'outset' || s === 'inset')) sig.push('border ' + cs.borderTopWidth + ' ' + cs.borderTopStyle);
    if (cs.fontSize === '13.3333px' && /^(Arial|"?Liberation Sans|system-ui|-webkit-small-control|sans-serif|monospace)/i.test(cs.fontFamily)) sig.push('default font ' + cs.fontSize + ' ' + cs.fontFamily.split(',')[0]);
    if (tag !== 'summary' && cs.borderTopLeftRadius === '0px' && /^(1px|2px)$/.test(cs.borderTopWidth) && /rgb\((118|133|0), (118|133|0), (118|133|0)\)/.test(cs.borderTopColor) && cs.borderTopStyle !== 'none') sig.push('square ' + cs.borderTopWidth + ' ' + cs.borderTopColor + ' border');
    // words written straight in the control (not in a styled child, not an icon-only button) in the default font are visible
    const ownText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (/^(input|select|textarea)$/.test(tag) && (e.value || e.placeholder || e.type === 'file'));
    const fontHard = sig.some((x) => /^default font/.test(x)) && ownText;
    if (tag === 'summary' || e.getAttribute('role') === 'button' && tag !== 'button') { if (sig.length < 2 && !fontHard) return; } // summaries/role=buttons: only the hard cases
    if (sig.length) out.push({ el: path(e), tag, text: (e.innerText || e.value || e.getAttribute('aria-label') || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 50), sig, hard: sig.length >= 2 || fontHard });
  });
  return out;
};

async function newPage(b, vp, scheme) {
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, colorScheme: scheme });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  return { ctx, p };
}
async function openApp(p) {
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 });
  await p.waitForTimeout(800);
}
const tab = (id) => `(() => { const t = document.getElementById('${id}'); if (!t) throw new Error('no ${id}'); t.scrollIntoView({ block: 'center' }); t.click(); })()`;
const close = async (p) => { for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(120); } };
// [name, setup js (string, may be async via await in a function), wait ms, reload first?]
const STATES = [
  ['home', null, 0],
  ['filters open', "document.querySelector('.sl-fbtn').click(); document.querySelectorAll('details.fsec').forEach((d) => d.open = true)", 600],
  ['search typed', "(() => { const s = document.getElementById('search'); if (s) { s.value = 'python'; s.dispatchEvent(new Event('input', { bubbles: true })); } })()", 900, true],
  ['settings', "window.SL_OPEN_SETTINGS ? SL_OPEN_SETTINGS() : document.getElementById('set-btn').click()", 700, true, 'settings-tabs'],
  ['report form', "SL_REPORT_OPEN('Bug')", 600, true],
  ['photo form', "SL_REPORT_OPEN('Photo', 'x', 'Send a photo to SnakeList', 'sub')", 600, true],
  ['bookmarks', "document.getElementById('bm-home').click()", 700, true],
  ['achievements', "document.getElementById('sl-ach-btn').click()", 1500, true],
  ['plus', "document.getElementById('slp-chip').click()", 900, true],
  ['share', "document.getElementById('share-btn').click()", 600, true],
  ['christmas door', "document.querySelectorAll('.sl-ev-xn')[0].click()", 1500, true],
  ['christmas tasks', "document.querySelectorAll('.sl-ev-xn')[1].click()", 1500, true],
  ['want to see', tab('tab-wish'), 700, true],
  ['following', tab('tab-follow'), 700, true],
  ['guide', tab('tab-guide'), 1500, true],
  ['camera', tab('tab-cam'), 1500, true],
  ['quiz', tab('tab-quiz'), 900, true],
  ['snake id game', "document.getElementById('idg-card').click()", 2500],
  ['snake id game round', "(() => { const s = document.querySelector('#idg .idg-primary'); if (s) s.click(); })()", 2000],
  ['sightings', tab('tab-sightings'), 2500, true],
  ['add sighting', "window.SL_SJ && SL_SJ.add()", 1500],
  ['sightings journal', "(() => { document.querySelectorAll('.sj-sheet-wrap .sj-x').forEach((x) => x.click()); const j = document.getElementById('sj-tab-journal'); if (j) j.click(); })()", 1200],
  ['map', tab('tab-map'), 0, true, 'map'],
  ['map country cards', "SL_MAP_SELECT_COUNTRY('id')", 2000, false, 'askph'],
];
const PAGES = ['species/galapagos-racer-pseudalsophis-biserialis.html', 'species/naja-naja.html', 'species/country/portugal.html', 'species/city/ae-dubai.html',
  'species/family/elapidae.html', 'species/genus/naja.html', 'species/region/ae-emirate-of-dubai.html', 'support/thanks/', 'about.html', 'about-snakelist.html', 'about-snakes/', 'install.html',
  'support/', 'donate/', 'privacy.html', 'terms.html', '404.html', 'snake-sizer.html', 'tick-sizer.html', 'christmas/'];

async function runState(p, st, tag) {
  const [name, js, wait, reload, extra] = st;
  if (reload) { await close(p); await p.evaluate(() => { const h = document.getElementById('tab-guide'); }); }
  if (js) { try { await p.evaluate(js); } catch (e) { report.push({ tag, state: name, skipped: String(e.message).slice(0, 80) }); console.log('  (skip ' + name + ': ' + String(e.message).slice(0, 80) + ')'); return; } }
  if (extra === 'map') { await p.waitForFunction(() => window.SL_MAP_GEO_DONE, null, { timeout: 90000 }).catch(() => {}); }
  await p.waitForTimeout(wait || 300);
  if (extra === 'askph') {
    let found = false;
    for (let i = 0; i < 60 && !found; i++) {
      found = await p.evaluate(() => { const bt = document.querySelector('#cp-list .cpc-card .sl-askph'); if (!bt) { const L = document.getElementById('cp-list'); L.scrollTop += 400; L.scrollLeft += 400; return false; } bt.scrollIntoView({ block: 'center', inline: 'center' }); return true; });
      if (!found) await p.waitForTimeout(250);
    }
    ok(found, tag + ': the Map\'s country cards include a "Have a photo?" button (Indonesia)');
    if (found) {
      await p.waitForTimeout(500);
      const look = await p.evaluate(() => { const g = document.querySelector('#grid .card .sl-askph'), m = document.querySelector('#cp-list .cpc-card .sl-askph');
        const f = (e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.borderTopStyle, c.borderTopColor, c.borderTopLeftRadius, c.fontFamily.split(',')[0], c.fontSize, c.fontWeight].join('|'); };
        const w = m.parentElement, c = m.closest('.cpc-card'), br = m.getBoundingClientRect(), cr = c.getBoundingClientRect();
        return { grid: g ? f(g) : null, map: f(m), onBand: w.classList.contains('sl-askph-w') && br.bottom <= cr.top + cr.width / 1.5 + 2 && br.top > cr.top }; });
      ok(!/239, 239, 239|outset/.test(look.map) && /Inter/.test(look.map), tag + ': the Map copy of "Have a photo?" is styled (' + look.map + ')');
      ok(!look.grid || look.grid === look.map, tag + ': it looks the same as on the checklist card');
      ok(look.onBand, tag + ': it sits on the card\'s "No photos found" band, not under the buttons');
      const f0 = await p.evaluate(SCAN), h0 = f0.filter((f) => f.hard); report.push({ tag, state: name + ' (before the click)', found: f0 });
      ok(h0.length === 0, tag + ' ' + name + ' (card on screen): no browser-default control' + (h0.length ? ' - ' + h0.map((h) => h.el + ' "' + h.text + '" [' + h.sig.join('; ') + ']').join(' | ') : ''));
      if (SHOTS) { const c = await p.$('#cp-list .cpc-card:has(.sl-askph)'); const r = await c.boundingBox(); const vp = p.viewportSize();
        await p.screenshot({ path: path.join(SHOTS, 'map-askph-' + tag.replace(/\W+/g, '-') + '.jpg'), type: 'jpeg', quality: 80, clip: { x: Math.max(0, r.x - 16), y: Math.max(0, r.y - 16), width: Math.min(vp.width - Math.max(0, r.x - 16), r.width + 32), height: Math.min(r.height + 32, vp.height - Math.max(0, r.y - 16)) } }); }
      await p.evaluate(() => { window.__rep = null; const o = window.SL_REPORT_OPEN; window.SL_REPORT_OPEN = function () { window.__rep = [].slice.call(arguments); return o && o.apply(this, arguments); }; window.__mapLeft = false; });
      await p.click('#cp-list .cpc-card .sl-askph'); await p.waitForTimeout(800);
      const rep = await p.evaluate(() => window.__rep && [window.__rep[0], window.__rep[1].slice(0, 40)]);
      ok(rep && rep[0] === 'Photo' && /I have a photo of /.test(rep[1]), tag + ': pressing it opens the photo form for that snake (' + JSON.stringify(rep) + ')');
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'map-askph-form-' + tag.replace(/\W+/g, '-') + '.jpg'), type: 'jpeg', quality: 78 });
      await close(p);
    }
  }
  const found = await p.evaluate(SCAN);
  report.push({ tag, state: name, found });
  const hard = found.filter((f) => f.hard);
  ok(hard.length === 0, tag + ' ' + name + ': no browser-default control' + (hard.length ? ' - ' + hard.map((h) => h.el + ' "' + h.text + '" [' + h.sig.join('; ') + ']').join(' | ') : '') +
    (found.length - hard.length ? ' (' + (found.length - hard.length) + ' single-signal notes)' : ''));
  if (extra === 'settings-tabs') {
    const n = await p.evaluate(() => document.querySelectorAll('#sl-settings [role=tab]').length);
    for (let i = 0; i < n; i++) {
      await p.evaluate((i) => document.querySelectorAll('#sl-settings [role=tab]')[i].click(), i); await p.waitForTimeout(300);
      const f2 = await p.evaluate(SCAN), h2 = f2.filter((f) => f.hard);
      report.push({ tag, state: name + ' tab ' + (i + 1), found: f2 });
      ok(h2.length === 0, tag + ' settings tab ' + (i + 1) + ': no browser-default control' + (h2.length ? ' - ' + h2.map((h) => h.el + ' "' + h.text + '"').join(' | ') : ''));
    }
  }
}

(async () => {
  const b = await chromium.launch();
  const combos = QUICK ? [[{ width: 1366, height: 900 }, 'light'], [{ width: 390, height: 844 }, 'dark']]
    : [[{ width: 1366, height: 900 }, 'light'], [{ width: 1366, height: 900 }, 'dark'], [{ width: 390, height: 844 }, 'light'], [{ width: 390, height: 844 }, 'dark']];
  for (const [vp, scheme] of (NY_ONLY ? [] : combos)) {
    const tag = vp.width + '-' + scheme;
    let { ctx, p } = await newPage(b, vp, scheme);
    await openApp(p);
    let n = 0;
    for (const st of STATES) {
      // a fresh page every few states, so one dialog never hides the next
      if (st[3] && ++n % 4 === 0) { await ctx.close(); ({ ctx, p } = await newPage(b, vp, scheme)); await openApp(p); }
      await runState(p, st, tag);
    }
    ok(p.errs.length === 0, tag + ': no page errors' + (p.errs.length ? ' - ' + p.errs.slice(0, 3).join(' | ') : ''));
    await ctx.close();
    // the other pages
    ({ ctx, p } = await newPage(b, vp, scheme));
    for (const u of PAGES) {
      const r = await p.goto(BASE + u, { waitUntil: 'load', timeout: 60000 }).catch((e) => null);
      if (!r || r.status() >= 400 && u !== '404.html') { console.log('  (no page ' + u + ')'); continue; }
      await p.waitForTimeout(1200);
      const found = await p.evaluate(SCAN), hard = found.filter((f) => f.hard);
      report.push({ tag, state: u, found });
      if (u === 'christmas/') { console.log('INFO ' + tag + ' ' + u + ' (Cabin, not failed): ' + (hard.length ? hard.map((h) => h.el + ' "' + h.text + '"').join(' | ') : 'none')); continue; }
      ok(hard.length === 0, tag + ' ' + u + ': no browser-default control' + (hard.length ? ' - ' + hard.map((h) => h.el + ' "' + h.text + '" [' + h.sig.join('; ') + ']').join(' | ') : ''));
    }
    await ctx.close();
  }
  // ---- New Year (31 Dec): the event's chips and panels, with the clock fixed on the day ----
  for (const [vp, scheme] of (QUICK ? [[{ width: 390, height: 844 }, 'dark']] : [[{ width: 1366, height: 900 }, 'light'], [{ width: 390, height: 844 }, 'dark']])) {
    const tag = 'newyear-' + vp.width + '-' + scheme;
    const { ctx, p } = await newPage(b, vp, scheme);
    // the site checks the time with the server (a HEAD request's Date): answer with 31 Dec too
    await p.route('**/*', (r) => { const q = r.request(); if (q.method() === 'HEAD' || new URL(q.url()).searchParams.has('sl-time')) return r.fulfill({ status: 200, headers: { Date: new Date('2026-12-31T15:00:00Z').toUTCString() }, body: '' }); return r.fallback(); });
    await p.clock.setFixedTime(new Date('2026-12-31T15:00:00Z'));
    await openApp(p); await p.waitForTimeout(2500);
    const nyOn = await p.evaluate(() => document.documentElement.getAttribute('data-sl-mark') === 'newyear' || !!window.SL_NYL);
    ok(nyOn, tag + ': the New Year look is on (31 Dec)');
    await runState(p, ['new year home', null, 300], tag);
    const n = await p.evaluate(() => document.querySelectorAll('.sl-ev-xn').length);
    for (let i = 0; i < n; i++) {
      await runState(p, ['new year chip ' + (i + 1), "document.querySelectorAll('.sl-ev-xn')[" + i + "].click()", 1500], tag);
      await close(p);
    }
    ok(p.errs.length === 0, tag + ': no page errors' + (p.errs.length ? ' - ' + p.errs.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
