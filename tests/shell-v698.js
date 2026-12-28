// v698 shell (docs/quality/shell.md): the Filters button + bottom sheet, filter counts, the phones' bottom navigation, the map
// toolbar fold, no sideways scroll and no console errors at 320/360/375/390/430/768/1366.
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/shell-v698.js [page] [widths]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9004) + '/';
async function open(b, w, h, opts) {
  opts = opts || {};
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone || w < 1000 });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  p.errs = errs;
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort());
  await p.addInitScript(() => {
    ['sl-intro-seen','sl-tour-done','sl-tour-seen','sl-news-off','sl-level-seen','sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach(k => localStorage.setItem(k,'1'));
    localStorage.setItem('sl-consent','essential');
  });
  await p.goto(BASE + (opts.page || process.env.PAGE || 'index.html'), { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(1000);
  await p.click('#hero-cue', { timeout: 4000 }).catch(() => {});
  await p.waitForFunction(() => window.__heroEntered || !document.querySelector('#sl-hero:not([hidden])'), null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1500);
  await clean(p);
  return { ctx, p };
}
async function clean(p) {
  await p.evaluate(() => document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach(e => e.remove()));
}
// node test.js [page] [widths]  - functional checks of the v698 shell (sheet, counts, nav, overflow, errors)
const PAGE = process.argv[2] || 'index.html';
const WIDTHS = (process.argv[3] || '320,360,375,390,430,768,1366').split(',').map(Number);
const COUNTS_ONLY = !!process.env.COUNTS_ONLY;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const COMBOS = [
  ['chip-venom'], ['chip-dg-medical'], // v7.06 pages2: was chip-harmful
  ['chip-nonvenom', 'chip-common'], ['chip-extinct'],
  ['#type-chips .chip[data-type="Viper"]', '#continent-chips .chip[data-continent="Asia"]'],
  ['chip-constrictor', 'chip-rare'], ['q:python'],
];
const cnt = (p) => p.evaluate(() => { const m = (document.getElementById('result-count').textContent || '').match(/^([\d,]+)/); return m ? +m[1].replace(/,/g, '') : -1; });
async function applyCombo(p, c) {
  for (const s of c) {
    if (s.startsWith('q:')) { await p.evaluate((v) => { const i = document.getElementById('search'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, s.slice(2)); }
    else await p.evaluate((s) => { const e = s.startsWith('#') ? document.querySelector(s) : document.getElementById(s); e.click(); }, s);
    await p.waitForTimeout(700);
  }
  await p.waitForTimeout(900);
}
async function resetAll(p) {
  await p.evaluate(() => { document.getElementById('fbar-reset').click(); const i = document.getElementById('search'); if (i.value) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); } });
  await p.waitForTimeout(1500);
}
const over = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
(async () => {
  const b = await chromium.launch();
  const all = {};
  for (const w of WIDTHS) {
    const { ctx, p } = await open(b, w, w >= 1000 ? 900 : w >= 700 ? 1024 : 800, { page: PAGE });
    const tag = PAGE + '@' + w;
    // counts
    const base = await cnt(p); all[w] = { base };
    for (const c of COMBOS) { await applyCombo(p, c); all[w][c.join('+')] = await cnt(p); await resetAll(p); }
    ok((await cnt(p)) === base, tag + ': reset brings back ' + base);
    if (COUNTS_ONLY) { console.log(w, JSON.stringify(all[w])); await ctx.close(); continue; }
    ok((await over(p)) <= 0, tag + ': no horizontal overflow on the checklist');
    const sheetMode = await p.evaluate(() => document.documentElement.classList.contains('sl-fs-mode'));
    ok(sheetMode === (w <= 900), tag + ': sheet mode ' + sheetMode);
    if (sheetMode) {
      const fb = await p.evaluate(() => { const r = document.getElementById('sl-fbtn').getBoundingClientRect(); return { w: r.width, h: r.height, right: r.right }; });
      ok(fb.h >= 44 && fb.w >= 44 && fb.right <= w, tag + ': Filters button ' + JSON.stringify(fb));
      ok(await p.evaluate(() => getComputedStyle(document.getElementById('fsecs')).display === 'none' || !document.getElementById('fsecs').offsetParent), tag + ': the wall of filters is not on the page');
      await p.click('#sl-fbtn'); await p.waitForTimeout(500);
      const st = await p.evaluate(() => { const pn = document.getElementById('sl-fsheet-panel').getBoundingClientRect(); return { open: document.getElementById('sl-fsheet').classList.contains('open'), top: pn.top, bottom: Math.round(pn.bottom), left: pn.left, right: pn.right, layers: (window.SL_LAYERS ? window.SL_LAYERS() : []) }; });
      ok(st.open && st.bottom <= await p.evaluate(() => innerHeight) + 1 && st.left >= -1 && st.right <= w + 1 && st.top > 0, tag + ': sheet opens on screen ' + JSON.stringify(st));
      ok((await over(p)) <= 0, tag + ': no overflow with the sheet open');
      // inside: sections, search, tap targets
      await p.evaluate(() => { const d = document.querySelector('.fsec[data-sec="traits"]'); if (!d.open) d.querySelector('summary').click(); });
      await p.waitForTimeout(400);
      const small = await p.evaluate(() => [...document.querySelectorAll('#sl-fsheet summary, #sl-fsheet .fsec[data-sec="traits"] .chip-row:not(.trait-row) .chip, #sl-fsheet-x, #sl-fsheet-done, #sl-fsheet-clear')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.height < 40 || r.width < 40).length);
      ok(small === 0, tag + ': tap targets in the sheet >= 40px (' + small + ' smaller)');
      const wide = await p.evaluate(() => [...document.querySelectorAll('#sl-fsheet *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).slice(0, 5).map(e => e.id || e.className));
      ok(!wide.length, tag + ': nothing in the sheet sticks out ' + wide.join(' '));
      // v7.06: Venomous lives in its own Venom & poison section now
      await p.evaluate(() => { const d = document.querySelector('.fsec[data-sec="venom"]'); if (!d.open) d.querySelector('summary').click(); }); await p.waitForTimeout(300);
      await p.click('#chip-venom'); await p.waitForTimeout(1300);
      const n1 = await p.evaluate(() => ({ badge: document.getElementById('sl-fbtn-n').textContent, hidden: document.getElementById('sl-fbtn-n').hidden, done: document.getElementById('sl-fsheet-done').textContent, rc: document.getElementById('result-count').textContent.slice(0, 40) }));
      ok(n1.badge === '1' && !n1.hidden && /Show [\d,]+ species/.test(n1.done) && n1.done.includes(n1.rc.match(/^[\d,]+/)[0]), tag + ': count badge + Show N ' + JSON.stringify(n1));
      ok((await cnt(p)) === all[w]['chip-venom'], tag + ': Venomous in the sheet = ' + all[w]['chip-venom']);
      // search inside the filters
      await p.fill('#sl-fsheet-q', 'desert'); await p.waitForTimeout(300);
      const sr = await p.evaluate(() => ({ secs: [...document.querySelectorAll('#sl-fsheet .fsec')].filter(d => !d.classList.contains('sl-fq-none')).map(d => d.dataset.sec), chips: [...document.querySelectorAll('#sl-fsheet .chip')].filter(c => c.offsetParent).map(c => c.textContent.trim().slice(0, 20)).slice(0, 6) }));
      ok(sr.secs.includes('habitats') && sr.chips.some(t => /desert/i.test(t)), tag + ': filter search "desert" ' + JSON.stringify(sr));
      await p.fill('#sl-fsheet-q', ''); await p.waitForTimeout(200);
      // close: Escape, then scrim, then X, then Clear
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      ok(!(await p.evaluate(() => document.getElementById('sl-fsheet').classList.contains('open'))), tag + ': Escape closes');
      await p.click('#sl-fbtn'); await p.waitForTimeout(400);
      await p.mouse.click(w / 2, 20); await p.waitForTimeout(300);
      ok(!(await p.evaluate(() => document.getElementById('sl-fsheet').classList.contains('open'))), tag + ': tap outside closes');
      await p.click('#sl-fbtn'); await p.waitForTimeout(400);
      await p.click('#sl-fsheet-clear'); await p.waitForTimeout(1500);
      ok((await cnt(p)) === base && await p.evaluate(() => document.getElementById('sl-fbtn-n').hidden), tag + ': Clear all resets to ' + base);
      await p.click('#sl-fsheet-x'); await p.waitForTimeout(300);
      ok(!(await p.evaluate(() => document.getElementById('sl-fsheet').classList.contains('open'))), tag + ': X closes');
      ok(await p.evaluate(() => document.getElementById('fsecs').closest('#guide-controls') !== null), tag + ': filters back in place after closing');
    } else {
      ok(await p.evaluate(() => !!document.getElementById('fsecs').offsetParent && !document.getElementById('sl-fbtn').offsetParent), tag + ': desktop keeps the row of filter sections');
      await p.evaluate(() => document.querySelector('.fsec[data-sec="other"] summary').click()); await p.waitForTimeout(300);
      await p.evaluate(() => document.getElementById('chip-venom').click()); await p.waitForTimeout(1300);
      ok((await cnt(p)) === all[w]['chip-venom'], tag + ': Venomous on desktop = ' + all[w]['chip-venom']);
      await resetAll(p);
    }
    // the bottom navigation
    const bn = await p.evaluate(() => { const n = document.getElementById('sl-bnav'); const r = n.getBoundingClientRect(); return { shown: getComputedStyle(n).display !== 'none', h: r.height, bottom: r.bottom, ih: innerHeight }; });
    ok(bn.shown === (w <= 600), tag + ': bottom nav shown=' + bn.shown + ' ' + JSON.stringify(bn));
    if (bn.shown) {
      await p.evaluate(() => window.scrollTo(0, 3000)); await p.waitForTimeout(300);
      await p.click('#sl-bnav [data-tab="map"]'); await p.waitForTimeout(3000);
      ok(await p.evaluate(() => document.getElementById('tab-map').classList.contains('active') && document.querySelector('#sl-bnav [data-tab="map"]').getAttribute('aria-current') === 'page'), tag + ': nav -> Map');
      ok(await p.evaluate(() => { const s = document.getElementById('globe-stage') || document.querySelector('.globe-stage'); const r = s.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), tag + ': the map is on screen after tapping Map');
      ok((await over(p)) <= 0, tag + ': no overflow on the map');
      // map toolbar fold
      const f = await p.evaluate(() => { const f = document.getElementById('sl-mx-fold'); return f && !!f.offsetParent; });
      ok(f, tag + ': map tools fold button shown');
      if (f) {
        const sgBefore = await p.evaluate(() => { const r = document.getElementById('sg-toggle').getBoundingClientRect(); return r.width > 0; });
        await p.click('#sl-mx-fold'); await p.waitForTimeout(300);
        const fl = await p.evaluate(() => ({ folded: document.getElementById('mx-bar').classList.contains('sl-mx-folded'), filt: !!document.getElementById('mf-toggle').offsetParent, sg: !!document.getElementById('sg-toggle').offsetParent, h: Math.round(document.getElementById('mx-bar').getBoundingClientRect().height) }));
        ok(fl.folded && !fl.filt && fl.sg && sgBefore, tag + ': folded: tools hidden, Sightings still there ' + JSON.stringify(fl));
        await p.click('#sl-mx-fold'); await p.waitForTimeout(300);
        ok(await p.evaluate(() => !!document.getElementById('mf-toggle').offsetParent), tag + ': unfolded: tools back');
        await p.evaluate(() => localStorage.removeItem('sl-mx-folded'));
      }
      // (24 Dec, map-p24: on phones the bottom bar only shows once the main tabs at the top are out of sight - scroll past them first)
      await p.evaluate(() => { const t = document.querySelector('.tabs'); if (t) window.scrollTo(0, t.getBoundingClientRect().bottom + scrollY + 200); });
      await p.waitForFunction(() => { const n = document.getElementById('sl-bnav'); return n && n.getBoundingClientRect().top < innerHeight - 2 && getComputedStyle(n).visibility !== 'hidden'; }, null, { timeout: 5000 }).catch(() => {});
      await p.click('#sl-bnav [data-more]'); await p.waitForTimeout(400);
      const mo = await p.evaluate(() => [...document.querySelectorAll('#sl-bmore.open [data-go]')].map(b => b.textContent));
      ok(mo.length >= 5, tag + ': More lists ' + mo.join(', '));
      await p.click('#sl-bmore [data-go="@set"]'); await p.waitForTimeout(1200);
      ok(await p.evaluate(() => { const s = document.getElementById('sl-settings'); return !!s && !s.hidden; }), tag + ': More -> Settings opens');
      ok(await p.evaluate(() => getComputedStyle(document.getElementById('sl-bnav')).display === 'none'), tag + ': nav hides under Settings');
      await p.keyboard.press('Escape'); await p.waitForTimeout(600);
      await p.click('#sl-bnav [data-tab="guide"]'); await p.waitForTimeout(1500);
      ok(await p.evaluate(() => document.getElementById('tab-guide').classList.contains('active')), tag + ': nav -> Checklist');
    } else {
      await p.click('#tab-map'); await p.waitForTimeout(3500);
      ok((await over(p)) <= 0, tag + ': no overflow on the map');
      const mxh = await p.evaluate(() => Math.round(document.getElementById('mx-bar').getBoundingClientRect().height));
      console.log('     map toolbar height', mxh);
      await p.click('#tab-guide'); await p.waitForTimeout(1000);
    }
    ok(p.errs.length === 0, tag + ': no console errors ' + p.errs.join(' | '));
    console.log(w, 'counts', JSON.stringify(all[w]));
    await ctx.close();
  }
  console.log('COUNTS', JSON.stringify(all));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
