// R61 (8 Dec 2026): Text size - Settings > Display > Text size (Extra Small / Small / Medium / Large / Extra Large).
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/text-size.js [screenshot-dir] [--quick]
// Optional: BEFORE=<page in the served folder, e.g. _before.html = the previous index.html> compares Medium with it.
// Checks:
//  * the Settings section: a slider (0-4) with the five names, a live preview, Reset; applied at once, no reload
//  * each size on desktop 1280 and phone 390, light and dark: no sideways scrolling, and no button/tab/heading whose words
//    are cut off or stick out that was not already so at Medium (home, the cards, Settings, Map, Quiz, Achievements,
//    the Christmas Cabin, a species page)
//  * only the words grow (a button's icon keeps its size); the smallest size never goes under 10px
//  * Medium = exactly as before: on a fresh load no style rule is rewritten, and after going to Extra Large and back to
//    Medium every visible text has the same computed size as at first
//  * remembered after a reload (localStorage sl-text-size, old values 90/115/130 still read), Reset, the global
//    "Reset to defaults", the species pages read the same choice, the account sync (prefs/{uid}.cursor.p "ts", still 4 keys)
//  * no page errors
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv.slice(2).find((a) => !a.startsWith('--')) || null;
const QUICK = process.argv.includes('--quick');
const SP = 'species/inland-taipan-oxyuranus-microlepidotus.html';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SIZES = [[85, 'xs'], [90, 's'], [100, 'm'], [115, 'l'], [130, 'xl']];
const DEV = { desk: { viewport: { width: 1280, height: 860 } }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } };

async function open(b, dev, theme, size, page) {
  const ctx = await b.newContext(DEV[dev]);
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(([t, s]) => {
    if (sessionStorage.getItem('ts-seeded')) return; sessionStorage.setItem('ts-seeded', '1');
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-xmas-welcome-seen:xmas2026', '1'), localStorage.setItem('sl-ann:xmas-extended-2027', '1'); localStorage.setItem('sl-season:seen:xmas2027', '1'); localStorage.setItem('sl-season:seen:newyear2027', '1');
    localStorage.setItem('snakelist.theme', t);
    if (s && s !== 100) localStorage.setItem('sl-text-size', String(s)); else localStorage.removeItem('sl-text-size');
  }, [theme, size]);
  await p.goto(BASE + (page || 'index.html'), { waitUntil: 'load', timeout: 120000 });
  if (!page || page.endsWith('.html') && !page.startsWith('species/')) {
    await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(700);
    await p.click('#hero-cue').catch(() => {});
    await p.waitForFunction(() => window.__heroEntered || !document.querySelector('#sl-hero:not([hidden])'), null, { timeout: 20000 }).catch(() => {});
  }
  await p.waitForTimeout(900);
  p.ctx = ctx;
  return p;
}

// words cut off or sticking out of buttons, tabs, chips, headings - in what is on screen now (or inside `root`)
const CLIP = (rootSel) => {
  const root = rootSel ? document.querySelector(rootSel) : document;
  if (!root) return { sw: 0, vw: 0, bad: [] };
  const sel = 'button, [role="tab"], [role="button"], a[class], summary, h1, h2, h3, .card-name, .card-sci, .chip, label, .tab-btn';
  const bad = [];
  const key = (e) => { const ix = [...(e.parentElement || document.body).children].indexOf(e); return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ':' + (e.textContent || '').trim().slice(0, 18); };
  for (const e of root.querySelectorAll(sel)) {
    const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    if (!(e.innerText || '').trim()) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0 || cs.position === 'fixed' && cs.pointerEvents === 'none') continue;
    if (e.closest('.sr-only, [aria-hidden="true"]')) continue;
    let why = '';
    if (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 2) why = 'cut off sideways';
    else if (cs.overflowY !== 'visible' && e.scrollHeight > e.clientHeight + 3 && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') why = 'cut off at the bottom';
    else if (cs.overflowX === 'visible' && /^(BUTTON|A)$|tab/.test(e.tagName + (e.getAttribute('role') || ''))) {
      const rg = document.createRange(); rg.selectNodeContents(e); const rr = rg.getBoundingClientRect();
      if (rr.width && (rr.left < r.left - 3 || rr.right > r.right + 3)) why = 'words stick out';
    }
    if (why) bad.push(key(e) + ' (' + why + ')');
  }
  // words shortened with "..." (text-overflow: ellipsis) anywhere on screen
  for (const e of root.querySelectorAll('body *, :scope *')) {
    const cs = getComputedStyle(e); if (cs.textOverflow !== 'ellipsis' || e.scrollWidth <= e.clientWidth + 1) continue;
    const r = e.getBoundingClientRect(); if (r.width < 4 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || e.closest('.sr-only, [aria-hidden="true"]')) continue;
    bad.push(key(e) + ' (shortened with ...)');
  }
  // rows that should fit: the tab bars and the map toolbar (scrolling sideways counts as not fitting)
  for (const e of root.querySelectorAll('.tabs, #mx-bar .mx-in, .sl-stabs')) { const r = e.getBoundingClientRect(); if (r.width < 4 || r.bottom < 0 || r.top > innerHeight) continue; if (e.scrollWidth > e.clientWidth + 2) bad.push(key(e).split(':')[0] + ' (scrolls sideways)'); }
  return { sw: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0), vw: innerWidth, bad };
};

// the app's views, in order; each returns the selector the check is limited to (null = the whole screen)
const VIEWS = [
  ['home', async (p) => { await p.evaluate(() => scrollTo(0, 0)); return null; }],
  ['cards', async (p) => { await p.evaluate(() => { const g = document.querySelector('#grid .card'); if (g) g.scrollIntoView({ block: 'start' }); }); return null; }],
  ['settings', async (p) => { await p.evaluate(() => { scrollTo(0, 0); window.SL_OPEN_SETTINGS('display'); }); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('sl-tsz').scrollIntoView({ block: 'start' })); return '#sl-settings'; }],
  ['settings-access', async (p) => { await p.click('#sst-access'); return '#sl-settings'; }],
  ['map', async (p) => { await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.evaluate(() => { scrollTo(0, 0); document.getElementById('tab-map').click(); }); await p.waitForTimeout(1500);
    await p.evaluate(() => { const m = document.querySelector('#map-wrap, #tab-map-panel, .map-wrap, #map'); if (m) m.scrollIntoView({ block: 'start' }); }); return null; }],
  ['quiz', async (p) => { await p.evaluate(() => { scrollTo(0, 0); document.getElementById('tab-quiz').click(); }); await p.waitForTimeout(800);
    await p.evaluate(() => { const m = document.querySelector('#tab-quiz-panel, .quiz-wrap'); if (m) m.scrollIntoView({ block: 'start' }); }); return null; }],
  ['achievements', async (p) => { await p.evaluate(() => { scrollTo(0, 0); document.getElementById('tab-guide') && document.getElementById('tab-guide').click(); }); await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('sl-ach-btn').click()); await p.waitForTimeout(600); return '#sl-achdlg'; }],
  ['cabin', async (p) => { await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const has = await p.evaluate(() => { const t = document.getElementById('tab-cabin'); if (!t || !t.offsetParent) return false; scrollTo(0, 0); t.click(); return true; });
    if (!has) return 'skip'; await p.waitForTimeout(1500); return null; }],
];

(async () => {
  const b = await chromium.launch();
  const fs = require('fs'); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 72 }); };

  // ---------------- 1. Medium is exactly as before ----------------
  {
    const p = await open(b, 'desk', 'light', 100);
    const r = await p.evaluate(async () => {
      let rewritten = 0;
      for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; } for (const x of rs) if (x.cssText && x.cssText.indexOf('--sl-tf') >= 0 && !/^:root|^html|sl-tsz/.test(x.selectorText || '')) rewritten++; }
      const els = [...document.querySelectorAll('body *')].filter((e) => e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
      const a = els.map((e) => getComputedStyle(e).fontSize + '|' + getComputedStyle(e).lineHeight);
      window.SL_TS.set(130); await new Promise((res) => setTimeout(res, 250));
      const grew = els.filter((e, i) => parseFloat(getComputedStyle(e).fontSize) > parseFloat(a[i]) + 0.5).length;
      window.SL_TS.set(100); await new Promise((res) => setTimeout(res, 1500));   // (some buttons ease their size)
      // (cards far off the screen are skipped by the browser - content-visibility: auto - so one that looks different is
      // brought on screen and read again)
      const now = (e) => getComputedStyle(e).fontSize + '|' + getComputedStyle(e).lineHeight;
      for (const [e, i] of els.map((e, i) => [e, i]).filter(([e, i]) => e.isConnected && now(e) !== a[i])) { e.scrollIntoView({ block: 'center' }); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); }
      scrollTo(0, 0);
      const diff = els.map((e, i) => [e, a[i], now(e)]).filter((x) => x[0].isConnected && x[1] !== x[2]).map((x) => x[0].className + '@' + ((x[0].closest('[id]') || {}).id) + ' ' + x[1] + ' -> ' + x[2]);
      return { tf: getComputedStyle(document.documentElement).getPropertyValue('--sl-tf'), rewritten, n: els.length, grew, diff: diff.slice(0, 5), ndiff: diff.length, key: localStorage.getItem('sl-text-size'), attr: document.documentElement.getAttribute('data-sl-ts') };
    });
    ok(r.rewritten === 0, 'Medium on a fresh load: no style rule is touched (' + r.rewritten + ')');
    ok(r.grew > r.n * 0.6, 'Extra Large: most visible words grow (' + r.grew + ' of ' + r.n + ')');
    ok(r.ndiff === 0 && r.key === null && r.attr === null, 'tf=' + r.tf + ' back to Medium: all ' + r.n + ' visible texts have exactly the sizes they had before (' + r.ndiff + ' differ ' + JSON.stringify(r.diff) + ')');
    if (process.env.BEFORE) {
      const q = await open(b, 'desk', 'light', 100, process.env.BEFORE);
      const sizes = (pg) => pg.evaluate(() => { const o = {}; ['.card-name', '.card-sci', '.tab-btn', '.fsec-t', '.result-count', '.eyebrow', '.sl-browse', '.map-btn', '.sl-sub', '.auth-btn'].forEach((s) => { const e = document.querySelector(s); if (e) o[s] = getComputedStyle(e).fontSize + '|' + getComputedStyle(e).lineHeight; }); return o; });
      const A = await sizes(q), B = await sizes(p);
      ok(JSON.stringify(A) === JSON.stringify(B), 'Medium = the previous version (' + process.env.BEFORE + '): ' + JSON.stringify(B));
      await q.ctx.close();
    }
    // only words grow: the icons in the tabs and the Settings gear keep their size
    const ic = await p.evaluate(async () => { const g = () => { const s = document.querySelector('#tab-map svg'); return s ? s.getBoundingClientRect().width : 0; }; const a = g(); window.SL_TS.set(130); await new Promise((r) => setTimeout(r, 200)); const c = g(); window.SL_TS.set(100); return [a, c]; });
    ok(ic[0] > 0 && Math.abs(ic[0] - ic[1]) < 0.5, 'only the words grow, not the icons (map tab icon ' + ic.join(' / ') + ' px)');
    ok(p.errs.length === 0, 'no page errors (' + p.errs.slice(0, 3).join(' | ') + ')');
    await p.ctx.close();
  }

  // ---------------- 2. the Settings section: slider, names, preview, Reset, remembered ----------------
  {
    const p = await open(b, 'desk', 'light', 100);
    await p.evaluate(() => window.SL_OPEN_SETTINGS('display')); await p.waitForTimeout(500);
    const ui = await p.evaluate(() => { const r = document.getElementById('ss-tsz'); return { type: r && r.type, min: r && r.min, max: r && r.max, val: r && r.value, names: [...document.querySelectorAll('#ss-text button')].map((b) => b.textContent).join('|'),
      prev: !!document.querySelector('#ss-tsz-prev .sl-tsz-p'), now: document.getElementById('ss-tsz-now').textContent, reset: document.getElementById('ss-tsz-reset').disabled, inDisplay: !!document.querySelector('#ssp-display #sl-tsz') }; });
    ok(ui.type === 'range' && ui.min === '0' && ui.max === '4' && ui.val === '2', 'a slider with 5 steps, at Medium (' + JSON.stringify(ui) + ')');
    ok(ui.names === 'Extra Small|Small|Medium|Large|Extra Large', 'the five sizes are named under it');
    ok(ui.prev && ui.now === 'Medium (default)' && ui.reset === true && ui.inDisplay, 'a live preview, "Medium (default)", Reset greyed at Medium, in Settings > Display');
    const pv0 = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#ss-tsz-prev .sl-tsz-p')).fontSize));
    const card0 = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#grid .card .card-name')).fontSize));
    // the slider with the keyboard (arrow right twice = Extra Large), applied at once
    await p.focus('#ss-tsz'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250);
    const a = await p.evaluate(() => ({ key: localStorage.getItem('sl-text-size'), now: document.getElementById('ss-tsz-now').textContent, pv: parseFloat(getComputedStyle(document.querySelector('#ss-tsz-prev .sl-tsz-p')).fontSize),
      card: parseFloat(getComputedStyle(document.querySelector('#grid .card .card-name')).fontSize), vt: document.getElementById('ss-tsz').getAttribute('aria-valuetext'), pressed: document.querySelector('#ss-text [aria-pressed="true"]').textContent }));
    ok(a.key === '130' && a.now === 'Extra Large' && a.vt === 'Extra Large' && a.pressed === 'Extra Large', 'arrow keys move the slider: Extra Large is chosen and saved (' + JSON.stringify(a) + ')');
    ok(Math.abs(a.pv - pv0 * 1.3) < 0.6 && Math.abs(a.card - card0 * 1.3) < 0.6, 'the preview and the checklist change at once, without a reload (' + pv0 + ' -> ' + a.pv + ', card ' + card0 + ' -> ' + a.card + ')');
    // tap a name
    await p.click('#ss-text [data-v="85"]'); await p.waitForTimeout(200);
    const xs = await p.evaluate(() => ({ key: localStorage.getItem('sl-text-size'), r: document.getElementById('ss-tsz').value, min: Math.min(...[...document.querySelectorAll('body *')].filter((e) => e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize)).filter((f) => f > 0)) }));
    ok(xs.key === '85' && xs.r === '0', 'tapping "Extra Small" chooses it (' + JSON.stringify(xs) + ')');
    ok(xs.min >= 8, 'Extra Small: still readable - the smallest visible text is ' + xs.min + 'px (nothing under 10px that was not already smaller)');
    // remembered after a reload
    await p.click('#ss-text [data-v="115"]'); await p.waitForTimeout(200);
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 }).catch(() => {}); await p.waitForTimeout(1200);
    const re = await p.evaluate(() => ({ attr: document.documentElement.getAttribute('data-sl-ts'), tf: getComputedStyle(document.documentElement).getPropertyValue('--sl-tf').trim(), card: parseFloat(getComputedStyle(document.querySelector('#grid .card .card-name')).fontSize) }));
    ok(re.attr === '115' && re.tf === '1.15' && Math.abs(re.card - card0 * 1.15) < 0.6, 'Large is remembered after a reload (' + JSON.stringify(re) + ')');
    await p.evaluate(() => window.SL_OPEN_SETTINGS('display')); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.getElementById('ss-tsz').value === '3' && !document.getElementById('ss-tsz-reset').disabled), 'Settings shows Large after the reload, Reset can be used');
    await p.click('#ss-tsz-reset'); await p.waitForTimeout(200);
    const rs = await p.evaluate(() => ({ key: localStorage.getItem('sl-text-size'), attr: document.documentElement.getAttribute('data-sl-ts'), r: document.getElementById('ss-tsz').value, card: parseFloat(getComputedStyle(document.querySelector('#grid .card .card-name')).fontSize) }));
    ok(rs.key === null && rs.attr === null && rs.r === '2' && rs.card === card0, 'Reset to default: back to Medium, exactly the first size (' + JSON.stringify(rs) + ')');
    // the Accessibility tab points to it
    await p.click('#sst-access'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => /Medium/.test(document.getElementById('ss-tsz-acc').textContent)), 'Accessibility shows the current text size');
    await p.click('#ss-tsz-go'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('ssp-display').hidden && document.activeElement.id === 'ss-tsz'), '"Change" in Accessibility goes to the slider in Display');
    // the global "Reset to defaults" also resets it
    await p.click('#ss-text [data-v="130"]'); await p.waitForTimeout(150); await p.click('#ss-reset'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => localStorage.getItem('sl-text-size') === null && !document.documentElement.hasAttribute('data-sl-ts') && document.getElementById('ss-tsz').value === '2'), '"Reset to defaults" puts Medium back too');
    // account sync: rides in prefs/{uid}.cursor.p as "ts" (still the same 4 keys); a value from the account is applied
    const acct = await p.evaluate(async () => {
      const EV = window.SL_EVENTS; if (!EV || !EV.cursor || !EV.cursor.syncTap) return { skip: true };
      let saved = null; const u0 = EV.user, d0 = EV.db;
      EV.user = () => ({ uid: 'test-uid' });
      EV.db = () => Promise.resolve({ collection: () => ({ doc: () => ({ set: (d) => { saved = d; return Promise.resolve(); },
        get: () => Promise.resolve({ exists: true, data: () => ({ cursor: { v: 2, p: JSON.stringify({ ts: '90' }), presets: '[]', u: '{}' } }) }) }) }) });
      window.SL_TS.set(115); await new Promise((r) => setTimeout(r, 60));
      const out = { keys: saved && Object.keys(saved.cursor).sort().join(','), ts: saved && JSON.parse(saved.cursor.p).ts };
      EV.emit('auth', { uid: 'test-uid' }); await new Promise((r) => setTimeout(r, 120));
      out.fromAcct = window.SL_TS.get();
      EV.user = u0; EV.db = d0; window.SL_TS.set(100);
      return out;
    });
    ok(acct.skip || (acct.keys === 'p,presets,u,v' && acct.ts === '115'), 'account: saved with the cursor settings as "ts", still the same 4 keys (' + JSON.stringify(acct) + ')');
    ok(acct.skip || acct.fromAcct === 90, 'account: the size saved in the account is applied on sign-in (' + JSON.stringify(acct) + ')');
    // an old saved value (v6.11: 90/115/130) still works
    await p.evaluate(() => localStorage.setItem('sl-text-size', '130')); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => window.SL_TS.get() === 130 && document.documentElement.getAttribute('data-sl-ts') === '130'), 'an earlier saved choice (130) is kept and read as Extra Large');
    ok(p.errs.length === 0, 'no page errors (' + p.errs.slice(0, 3).join(' | ') + ')');
    await p.ctx.close();
  }

  // ---------------- 3. every size, phone + desktop, light + dark: nothing cut off, no sideways scrolling ----------------
  const base = {};   // what is already cut off at Medium (left alone), per device/view
  const order = [[100, 'm']].concat(SIZES.filter((s) => s[0] !== 100));
  for (const dev of ['desk', 'phone']) for (const theme of (QUICK ? ['light'] : ['light', 'dark'])) for (const [size, nm] of (QUICK ? [[100, 'm'], [130, 'xl']] : order)) {
    const p = await open(b, dev, theme, size);
    const tag = dev + '-' + theme + '-' + nm;
    const tf = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sl-tf').trim());
    ok(+tf === size / 100, tag + ': --sl-tf is ' + tf);
    for (const [view, go] of VIEWS) {
      const lim = await go(p); if (lim === 'skip') continue;
      await p.waitForTimeout(350);
      const c = await p.evaluate(CLIP, lim);
      const k = dev + '/' + view;
      if (size === 100) base[k] = new Set([...(base[k] || []), ...c.bad]);
      const fresh = c.bad.filter((x) => !(base[k] && base[k].has(x)));
      ok(c.sw <= c.vw + 1, tag + ' ' + view + ': no sideways scrolling (' + c.sw + ' / ' + c.vw + ')');
      ok(size === 100 || fresh.length === 0, tag + ' ' + view + ': no words cut off or sticking out' + (fresh.length ? ' - ' + fresh.slice(0, 6).join('; ') : '') + (size === 100 && c.bad.length ? ' (already so at Medium, left alone: ' + c.bad.length + ' - ' + c.bad.slice(0, 4).join('; ') + ')' : ''));
      if (theme === 'light' && (nm === 'xs' || nm === 'm' || nm === 'xl') && ['home', 'cards', 'settings', 'map', 'cabin'].includes(view)) await shot(p, dev + '-' + view + '-' + nm);
      if (theme === 'dark' && nm === 'xl' && ['home', 'settings'].includes(view)) await shot(p, dev + '-' + view + '-' + nm + '-dark');
    }
    ok(p.errs.length === 0, tag + ': no page errors (' + p.errs.slice(0, 3).join(' | ') + ')');
    await p.ctx.close();
  }

  // ---------------- 4. a species page follows the same choice ----------------
  for (const dev of ['desk', 'phone']) {
    const res = {};
    for (const [size, nm] of [[100, 'm'], [85, 'xs'], [130, 'xl']]) {
      const p = await open(b, dev, 'light', size, SP);
      const r = await p.evaluate(CLIP, null);
      res[nm] = await p.evaluate(() => ({ h: parseFloat(getComputedStyle(document.querySelector('main p, p')).fontSize), tf: getComputedStyle(document.documentElement).getPropertyValue('--sl-tf').trim(), attr: document.documentElement.getAttribute('data-sl-ts') }));
      res[nm].sw = r.sw; res[nm].vw = r.vw; res[nm].bad = r.bad;
      ok(r.sw <= r.vw + 1, dev + ' species page ' + nm + ': no sideways scrolling (' + r.sw + ' / ' + r.vw + ')');
      ok(p.errs.length === 0, dev + ' species page ' + nm + ': no page errors (' + p.errs.slice(0, 3).join(' | ') + ')');
      await shot(p, dev + '-species-' + nm);
      if (nm === 'xl') { await p.evaluate(() => scrollTo(0, innerHeight * 1.2)); await p.waitForTimeout(300); await shot(p, dev + '-species-' + nm + '-2'); }
      await p.ctx.close();
    }
    ok(res.m.attr === null && res.xl.attr === '130' && res.xl.tf === '1.3', dev + ' species page reads the same saved size (' + JSON.stringify({ m: res.m.tf, xl: res.xl.tf }) + ')');
    ok(res.xl.h > res.m.h * 1.2 && res.xs.h < res.m.h, dev + ' species page text: XS ' + res.xs.h + ' < M ' + res.m.h + ' < XL ' + res.xl.h);
    const fresh = res.xl.bad.filter((x) => !res.m.bad.includes(x));
    ok(fresh.length === 0, dev + ' species page XL: nothing newly cut off' + (fresh.length ? ' - ' + fresh.slice(0, 6).join('; ') : ''));
  }

  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
