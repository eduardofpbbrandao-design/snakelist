// home-p23 (23 Dec 2026, docs/quality/home-p23.md) - Eduardo's evening brief, rows D23B-PANELS, -QUIZPANEL, -SEARCHFILT, -SEARCHCHIP, -COUNTRY
//  A. PANELS   the season box and the quiz panel are in the page < 3 s after the list is ready (returning visitor) and are already
//              there when the opening ends (first visit); nothing pops up over the opening; a failed server-time check is retried
//              within seconds (it used to wait 10 minutes: the Advent row / "Live now" came that late); Settings order is kept
//              (quiz above the season box stays there); a panel switched off stays off after a reload
//  B. QUIZ     "How Well Do You Know Snakes? 🐍", the exact text, "Try the Snake Quiz" opens the Quiz tab, a real photo with its
//              credit, hidden on the Quiz tab, compact one line on phones; listed in Settings > Homepage panels
//  C. SEARCH   Viper + "Bothrops" = both (every card a viper matching Bothrops); + Brazil narrows further; changing a filter keeps
//              the search, changing the sort keeps both, Map and back, a species page (link back and browser Back), a refresh: both kept
//  D. CHIP     "Search: Bothrops" chip before the filter chips (Family: Viper, Place: Brazil), its x clears the box, clearing the box
//              removes it, typing brings it back, no duplicates; the phone's Filters badge counts filters only
//  E. COUNTRY  "See snakes from" sits right under the search box, in the page (never fixed), lined up with it, not overlapping
//              anything, not moving, at 360/390/768/1366/1920; in place when the list shows; its x keeps it away after a reload
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/home-p23.js   (PART=A,B,C,D,E)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9621) + '/';
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'A,B,C,D,E').split(',');
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

async function ctxOf(b, { w = 1366, h, dark = false } = {}) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: h || (phone ? 844 : 900) }, isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  return ctx;
}
async function open(ctx, { skip = true, ls = {}, url = PAGE } = {}) {
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.addInitScript(([skip, ls, SKIP]) => {
    if (sessionStorage.getItem('__p23')) return; sessionStorage.setItem('__p23', '1');
    if (skip) { SKIP.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); }
    Object.entries(ls).forEach(([k, v]) => localStorage.setItem(k, v));
  }, [skip, ls, SKIP]);
  await p.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  return p;
}
const ready = (p) => p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
async function enter(p, w) { // into the list from the opening photo, as a person does
  if (w < 600) await p.evaluate(() => { const c = document.getElementById('hero-cue'); if (c) c.click(); });
  else { await p.mouse.move(600, 400); await p.mouse.wheel(0, 200); }
  await p.waitForFunction(() => window.__heroEntered || !document.getElementById('sl-hero') || document.getElementById('sl-hero').hidden, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(900);
}
const vis = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.display !== 'none' && c.visibility !== 'hidden'; }, sel);
const xmasOn = (p) => p.evaluate(() => !!(window.SL_EV && window.SL_EV.pub));
const state = (p) => p.evaluate(() => ({
  q: document.getElementById('search').value,
  n: +((document.getElementById('result-count').textContent.match(/^[\d,]+/) || ['0'])[0].replace(/,/g, '')),
  viper: !!document.querySelector('#type-chips .chip.active[data-type="Viper"]'),
  pills: [...document.querySelectorAll('#fbar .fbar-pill')].filter((x) => x.offsetParent || x.closest('#sl-fsheet')).map((x) => x.textContent.replace(/\s*×\s*$/, '').trim()),
  qpill: (document.querySelector('#fbar-q .fbar-qpill') || {}).textContent || '',
}));
const cards = (p) => p.evaluate(() => [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).map((c) => ({ type: c.dataset.type, txt: (c.textContent + ' ' + (c.dataset.id || '')).toLowerCase(), cs: c.getAttribute('data-countries') || '' })));
async function typeSearch(p, t) { await p.evaluate(() => { const s = document.getElementById('search'); s.scrollIntoView({ block: 'center' }); }); await p.click('#search'); await p.fill('#search', ''); await p.keyboard.type(t, { delay: 25 }); await p.keyboard.press('Enter'); await p.waitForTimeout(1300); }
const chip = (p, sel) => p.evaluate((sel) => { const c = document.querySelector(sel); c.click(); }, sel).then(() => p.waitForTimeout(1200));

(async () => {
  const b = await chromium.launch();
  try {
    // ---------------------------------------------------------------- A. PANELS
    if (PART.includes('A')) {
      for (const w of [1366, 390]) {
        // returning visitor, no opening
        const ctx = await ctxOf(b, { w });
        const p = await open(ctx);
        await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 });
        const t0 = await p.evaluate(() => performance.now());
        await p.waitForFunction(() => document.getElementById('sl-quizp') && (!window.SL_EV || !window.SL_EV.pub || document.getElementById('sl-ev-pub')), null, { timeout: 15000 }).catch(() => {});
        const t1 = await p.evaluate(() => performance.now());
        const on = await xmasOn(p);
        ok(t1 - t0 < 3000, `${w}: returning visit - quiz panel${on ? ' + season box' : ''} in the page ${Math.round(t1 - t0)} ms after the list is ready (< 3 s)`);
        if (on) {
          await p.waitForFunction(() => document.querySelector('#sl-ev-pub .sl-ev-xnav, #sl-ev-banner'), null, { timeout: 10000 }).catch(() => {});
          const t2 = await p.evaluate(() => performance.now());
          ok(t2 - t0 < 6000, `${w}: Christmas box with its Advent row ${Math.round(t2 - t0)} ms after the list is ready (< 6 s)`);
        }
        ok(!p.errs.length, `${w}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
      // first visit with the opening: everything prepared during it, nothing over it
      {
        const ctx = await ctxOf(b, { w: 1366 });
        const p = await open(ctx, { skip: false, ls: { 'sl-ipc': JSON.stringify({ cc: 'BR', src: 'ip', t: Date.now() }) } });
        await p.waitForFunction(() => window.SL_INTRO_TL || document.getElementById('intro'), null, { timeout: 60000 });
        await p.evaluate(() => { window.__over = []; const iv = setInterval(() => { if (window.__introDone) { clearInterval(iv); return; }
          document.querySelectorAll('.sl-nudge, .sl-ev-toast, #xm-welcome, #sl-ann, .ck-bar, .keep-nudge').forEach((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (r.width > 1 && r.height > 1 && c.display !== 'none' && c.visibility !== 'hidden' && (c.position === 'fixed' || c.position === 'sticky')) window.__over.push(e.id || e.className); }); }, 100); });
        await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 });
        await p.waitForTimeout(1500); // (the opening's photo still covers the list: nobody has seen it yet)
        const at = await p.evaluate(() => ({ hero: !window.__heroEntered, quiz: !!document.getElementById('sl-quizp'), ipc: !!(document.getElementById('sl-ipc') && document.getElementById('sl-ipc').closest('#guide-controls')), over: window.__over }));
        ok(at.quiz, 'first visit: the quiz panel is already in the page when the opening ends');
        ok(at.ipc && at.hero, 'first visit: "See snakes from" is already under the search box while the opening photo still covers the list');
        ok(!at.over.length, 'nothing pops up over the opening (' + JSON.stringify(at.over.slice(0, 3)) + ')');
        await ctx.close();
      }
      // the server-time check fails once: retried within seconds, the Christmas parts come right after
      {
        const ctx = await ctxOf(b, { w: 1366 });
        let probes = 0, failed = 0;
        await ctx.route(/sl-time=/, (r) => { probes++; if (!failed) { failed = 1; return r.abort(); } return r.continue(); });
        const p = await open(ctx);
        await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 });
        if (await xmasOn(p)) {
          const t0 = Date.now();
          const got = await p.waitForFunction(() => window.SL_EVENTS && window.SL_EVENTS.time && window.SL_EVENTS.time.trusted(), null, { timeout: 20000 }).then(() => true, () => false);
          ok(got && probes >= 2, `a failed server-time check is tried again (${probes} checks, trusted after ${((Date.now() - t0) / 1000).toFixed(1)} s; it used to wait 10 minutes)`);
          const live = await p.waitForFunction(() => document.querySelector('#sl-ev-pub .sl-ev-xnav') || /live now/i.test((document.getElementById('sl-ev-banner') || {}).textContent || ''), null, { timeout: 15000 }).then(() => true, () => false);
          const evc = await p.evaluate(() => (window.SL_EVENTS_CONFIG || {}).xmasPublic);
          ok(live || evc === false, 'after the retry the Christmas box shows its live state (Advent row / Live now)');
        } else console.log('SKIP time-retry: no public event on this date');
        await ctx.close();
      }
      // Settings order + a panel switched off
      {
        const ctx = await ctxOf(b, { w: 1366 });
        const p = await open(ctx, { ls: { 'sl-home-panels': JSON.stringify({ order: ['quiz', 'season', 'fest', 'country', 'plus'], off: {} }) } });
        await ready(p); await p.waitForTimeout(3000);
        if (await xmasOn(p)) {
          const ord = await p.evaluate(() => { const a = document.getElementById('sl-quizp'), s = document.getElementById('sl-ev-pub'); return a && s ? !!(a.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) : null; });
          await p.waitForTimeout(2000);
          const ord2 = await p.evaluate(() => { const a = document.getElementById('sl-quizp'), s = document.getElementById('sl-ev-pub'); return !!(a.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) && s.nextElementSibling === document.querySelector('.sl-body > .tabs'); });
          ok(ord === true && ord2, 'Settings order kept: quiz first, then the Christmas box, right above the tabs (and it stays so)');
        }
        await p.evaluate(() => window.SL_HOME_PANELS.set({ order: window.SL_HOME_PANELS.cfg().order, off: { quiz: 1 } }));
        await p.waitForTimeout(500);
        ok(!(await vis(p, '#sl-quizp')), 'quiz panel switched off in Settings: hidden at once');
        await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p); await p.waitForTimeout(2500);
        ok(!(await vis(p, '#sl-quizp')), '... and still hidden after a reload');
        await ctx.close();
      }
    }
    // ---------------------------------------------------------------- B. QUIZ PANEL
    if (PART.includes('B')) {
      for (const [w, dark] of [[1366, false], [1366, true], [390, false]]) {
        const ctx = await ctxOf(b, { w, dark });
        const p = await open(ctx, { ls: dark ? { 'snakelist.theme': 'dark' } : {} });
        await ready(p); await p.waitForTimeout(2500);
        const r = await p.evaluate(() => { const s = document.getElementById('sl-quizp'); if (!s) return null; const img = s.querySelector('img'), btn = s.querySelector('.sl-quizp-go');
          const R = s.getBoundingClientRect(), b = btn.getBoundingClientRect();
          return { h: s.querySelector('h2').textContent.trim(), p: (s.querySelector('.sl-quizp-tx p') || {}).textContent, btn: btn.textContent.trim(), img: img ? img.complete && img.naturalWidth > 0 : false,
            imgVis: !!(img && img.offsetParent), cr: (s.querySelector('.sl-quizp-cr') || {}).textContent || '', compact: s.classList.contains('m18-hp-c'), fixed: getComputedStyle(s).position === 'fixed',
            inside: b.right <= R.right + 1 && b.left >= R.left - 1, fit: R.right <= innerWidth + 1, overflow: s.scrollWidth <= s.clientWidth + 1, role: s.getAttribute('role'),
            bg: getComputedStyle(s.firstElementChild).backgroundColor, ink: getComputedStyle(s.querySelector('h2')).color }; });
        const M = `${w}${dark ? ' dark' : ''}`;
        ok(r && r.h === 'How Well Do You Know Snakes? 🐍', M + ': title "' + (r && r.h) + '"');
        ok(r && r.btn === 'Try the Snake Quiz', M + ': button "' + (r && r.btn) + '"');
        ok(r && !r.fixed && r.role !== 'dialog', M + ': part of the page, not a pop-up');
        ok(r && r.inside && r.fit && r.overflow, M + ': fits (button inside the panel, nothing cut off)');
        if (w > 600) {
          ok(r.p === 'Test your knowledge, identify species, and discover fascinating snake facts.', M + ': text');
          ok(r.img && r.imgVis && /eloise kerroux/.test(r.cr) && /CC BY 4\.0/.test(r.cr), M + ': a real licensed photo, loaded, with its credit (' + r.cr + ')');
        } else ok(r.compact ? !r.imgVis : r.img, M + ': phone - ' + (r.compact ? 'compact line (second panel), no photo so no credit needed' : 'full panel with photo'));
        if (dark) ok(r.bg !== 'rgb(247, 251, 242)', M + ': dark theme surface (' + r.bg + ', text ' + r.ink + ')');
        if (!dark && w === 1366) {
          await p.click('#sl-quizp .sl-quizp-go'); await p.waitForTimeout(1500);
          const q = await p.evaluate(() => ({ active: document.getElementById('tab-quiz').classList.contains('active'), panel: !!(document.getElementById('sl-quizp').offsetParent) }));
          ok(q.active, 'the button opens the Quiz tab');
          ok(!q.panel, 'on the Quiz tab the panel is not repeated');
          await p.click('#tab-guide'); await p.waitForTimeout(800);
          // listed in Settings > Homepage panels, with up/down and a switch
          const set = await p.evaluate(() => { const o = document.getElementById('set-btn'); if (o) o.click(); return true; });
          await p.waitForTimeout(1500);
          await p.evaluate(() => { const t = document.querySelector('[data-tab="display"], #sst-display, [aria-controls="ssp-display"]'); if (t) t.click(); });
          await p.waitForTimeout(800);
          const row = await p.evaluate(() => { const r = document.querySelector('#m18-set-hp [data-k="quiz"]'); return r ? { t: r.textContent, sw: !!r.querySelector('[data-hp="quiz"]'), mv: r.querySelectorAll('[data-mv]').length } : null; });
          ok(row && /Snake Quiz/.test(row.t) && row.sw && row.mv === 2, 'Settings > Homepage panels lists "Snake Quiz" with move up/down and a show switch');
        }
        ok(!p.errs.length, M + ': no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
        await ctx.close();
      }
    }
    // ---------------------------------------------------------------- C + D. SEARCH + FILTERS + CHIP
    if (PART.includes('C') || PART.includes('D')) {
      const ctx = await ctxOf(b, { w: 1366 });
      const p = await open(ctx);
      await ready(p); await p.waitForTimeout(2000);
      await chip(p, '#type-chips .chip[data-type="Viper"]');
      const sV = await state(p);
      await typeSearch(p, 'Bothrops');
      const sVB = await state(p);
      const cs = await cards(p);
      ok(sVB.viper && sVB.q === 'Bothrops' && sVB.n > 0 && sVB.n < sV.n, `Viper (${sV.n}) + "Bothrops" -> ${sVB.n} species, both kept`);
      // (a few match by an older name - Metlapilcoatlus nummifer was Bothrops nummifer - so "most" name it on the card)
      ok(cs.length > 0 && cs.every((c) => /viper/i.test(c.type)) && cs.filter((c) => /bothrops/.test(c.txt)).length >= cs.length * 0.85, `every card shown is a viper, and they are the Bothrops matches (${cs.filter((c) => /bothrops/.test(c.txt)).length} of ${cs.length} on screen name it)`);
      // add a country: Brazil
      await p.evaluate(() => { const d = document.querySelector('#fsecs .fsec[data-sec="location"]'); if (d && !d.open) d.querySelector('summary').click(); });
      await p.waitForTimeout(600);
      await p.click('#country-search'); await p.keyboard.type('Brazil', { delay: 30 }); await p.waitForTimeout(700);
      await p.keyboard.press('Enter'); await p.waitForTimeout(1300);
      let sB = await state(p);
      if (!sB.pills.some((x) => /Brazil/.test(x))) { // pick from the list if Enter did not
        await p.evaluate(() => { const o = [...document.querySelectorAll('.country-menu:not([hidden]) [role=option], .country-menu:not([hidden]) li, .country-menu:not([hidden]) button')].find((x) => /^\s*Brazil/.test(x.textContent)); if (o) o.click(); });
        await p.waitForTimeout(1300); sB = await state(p);
      }
      const csB = await cards(p);
      ok(sB.q === 'Bothrops' && sB.viper && sB.pills.some((x) => /Brazil/.test(x)) && sB.n <= sVB.n && csB.every((c) => /brazil/i.test(c.cs)), `+ Brazil -> ${sB.n} species; the search and Viper stay (${JSON.stringify(sB.pills)})`);
      if (PART.includes('D')) {
        const pills = await p.evaluate(() => [...document.querySelectorAll('#fbar .fbar-pill')].map((x) => ({ t: x.textContent.trim(), k: x.getAttribute('data-k') || '', q: x.classList.contains('fbar-qpill'), before: getComputedStyle(x, '::before').content })));
        ok(pills.length >= 3 && pills[0].q && /^Search:\s*Bothrops/.test(pills[0].t), 'the active filters start with the "Search: Bothrops" chip (' + pills.map((x) => (x.k ? x.k + ': ' : '') + x.t.replace(/\s*×$/, '')).join(' | ') + ')');
        ok(pills.some((x) => x.k === 'Family' && /Viper/.test(x.t)) && pills.some((x) => x.k === 'Place' && /Brazil/.test(x.t)), 'filter chips say what they are (Family: Viper, Place: Brazil)');
        const labels = pills.map((x) => x.t.replace(/\s*×$/, '').replace(/^Search:\s*/, '').toLowerCase());
        ok(new Set(labels).size === labels.length, 'no duplicate chips');
        // the search chip's x clears the box; the others stay
        await p.click('#fbar-q .fbar-qpill'); await p.waitForTimeout(1300);
        const s1 = await state(p);
        ok(s1.q === '' && !s1.qpill && s1.viper && s1.pills.some((x) => /Brazil/.test(x)) && s1.n >= sB.n, `the Search chip's x empties the search box and keeps the filters (${s1.n} species)`);
        await typeSearch(p, 'Bothrops');
        const s2 = await state(p);
        ok(/Search:\s*Bothrops/.test(s2.qpill) && s2.n === sB.n, 'typing again brings the chip back (' + s2.n + ')');
        await p.evaluate(() => document.getElementById('clear').click()); await p.waitForTimeout(1200);
        const s3 = await state(p);
        ok(s3.q === '' && !s3.qpill, "clearing the box with its own x removes the chip");
        await typeSearch(p, 'Bothrops');
      }
      // remove Brazil again via its chip
      await p.evaluate(() => { const x = [...document.querySelectorAll('#fbar-pills .fbar-pill')].find((b) => /Brazil/.test(b.textContent)); if (x) x.click(); }); await p.waitForTimeout(1300);
      let s = await state(p);
      ok(s.q === 'Bothrops' && s.viper && s.n === sVB.n, 'removing the Brazil filter keeps the search and Viper (' + s.n + ')');
      // sort
      await p.evaluate(() => { const so = document.querySelector('.sl-sort-wrap select'); if (so) { so.value = so.options[1].value; so.dispatchEvent(new Event('change', { bubbles: true })); } }); await p.waitForTimeout(1200);
      s = await state(p); ok(s.q === 'Bothrops' && s.viper && s.n === sVB.n, 'changing the sort keeps both');
      // open another filter section and close it
      await p.evaluate(() => { const d = document.querySelector('#fsecs .fsec[data-sec="habitats"] summary'); d.click(); }); await p.waitForTimeout(500);
      await p.evaluate(() => { const d = document.querySelector('#fsecs .fsec[data-sec="habitats"] summary'); d.click(); }); await p.waitForTimeout(500);
      s = await state(p); ok(s.q === 'Bothrops' && s.viper && s.n === sVB.n, 'opening another filter section keeps both');
      // map and back
      await p.click('#tab-map'); await p.waitForTimeout(2500); await p.click('#tab-guide'); await p.waitForTimeout(1500);
      s = await state(p); ok(s.q === 'Bothrops' && s.viper && s.n === sVB.n, 'Map tab and back: both kept');
      // a species page and the browser's Back
      const href = await p.evaluate(() => { const a = [...document.querySelectorAll('#grid .card')].find((c) => c.offsetParent); const l = a.querySelector('a[href*="species/"]'); return l ? l.getAttribute('href') : 'species/' + a.dataset.id + '.html'; });
      await p.goto(BASE + href.replace(/^\.?\//, ''), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
      await p.goBack({ waitUntil: 'domcontentloaded' }); await ready(p); await p.waitForTimeout(2500);
      s = await state(p); ok(s.q === 'Bothrops' && s.viper && s.n === sVB.n, `species page + browser Back: "${s.q}" + Viper, ${s.n} species (the words as typed, not lowercased)`);
      if (PART.includes('D')) ok(/Search:\s*Bothrops/.test(s.qpill), '... and the Search chip is back too');
      // a species page and its own "SnakeList" link back
      await p.goto(BASE + href.replace(/^\.?\//, ''), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
      await p.click('a[href="../"]'); await ready(p); await p.waitForTimeout(2500);
      s = await state(p); ok(s.q === 'Bothrops' && s.viper && s.n === sVB.n, 'species page + its link back to SnakeList: both kept');
      // a refresh
      await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p); await p.waitForTimeout(2500);
      s = await state(p); ok(s.q === 'Bothrops' && s.viper && s.n === sVB.n, 'a refresh (also the reload a language change makes) keeps both');
      // Reset all filters clears everything
      await p.evaluate(() => document.getElementById('fbar-reset').click()); await p.waitForTimeout(2000);
      s = await state(p); ok(!s.q && !s.viper && !s.qpill, 'Reset all filters clears the search and the filters');
      ok(!p.errs.length, 'no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
      if (PART.includes('D')) { // phone: the Filters badge counts filters, not the search
        const c2 = await ctxOf(b, { w: 390 });
        const q = await open(c2); await ready(q); await q.waitForTimeout(2000);
        await chip(q, '#type-chips .chip[data-type="Viper"]');
        await typeSearch(q, 'Bothrops');
        const bd = await q.evaluate(() => ({ badge: (document.querySelector('#sl-fbtn .sl-fbtn-n, #sl-fbtn [class*="badge"], #sl-fbtn b') || {}).textContent || document.getElementById('sl-fbtn').textContent.replace(/\D/g, ''), chip: (document.querySelector('#fbar-q .fbar-qpill') || {}).textContent || '' }));
        ok(String(bd.badge).trim() === '1' && /Search: Bothrops/.test(bd.chip), `phone: Filters badge = 1 (Viper only), the search chip in the sheet's active filters (${JSON.stringify(bd)})`);
        await c2.close();
      }
    }
    // ---------------------------------------------------------------- E. COUNTRY PANEL
    if (PART.includes('E')) {
      for (const w of [360, 390, 768, 1366, 1920]) {
        const ctx = await ctxOf(b, { w, h: w >= 1366 ? (w === 1920 ? 1080 : 900) : w === 768 ? 1024 : 800 });
        const p = await open(ctx, { ls: { 'sl-ipc': JSON.stringify({ cc: 'BR', src: 'ip', t: Date.now() }) } });
        await ready(p);
        await p.waitForFunction(() => document.getElementById('sl-ipc') && document.getElementById('sl-ipc').closest('#guide-controls'), null, { timeout: 8000 }).catch(() => {});
        await enter(p, w);
        await p.evaluate(() => { const g = document.getElementById('guide-controls'); window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 60); });
        await p.waitForTimeout(800);
        const geo = () => p.evaluate(() => {
          const e = document.getElementById('sl-ipc'); if (!e) return null;
          const inn = e.querySelector('.p23-in') || e, r = inn.getBoundingClientRect(), c = getComputedStyle(e), ctl = document.querySelector('#guide-controls > .controls').getBoundingClientRect();
          const others = [...document.querySelectorAll('#guide-controls > *:not(#sl-ipc), .sl-resbar, #grid .card')].filter((x) => x.offsetParent && getComputedStyle(x).display !== 'none').map((x) => x.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
          const hit = others.filter((b) => !(b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom)).length;
          let pv = e.previousElementSibling; while (pv && (pv.hidden || getComputedStyle(pv).display === 'none')) pv = pv.previousElementSibling; // (hidden helpers such as the phone's filter sheet may sit between)
          return { pos: c.position, prev: !!(pv && pv.classList.contains('controls')) && r.top - ctl.bottom >= 0 && r.top - ctl.bottom <= 20, top: Math.round(r.top + scrollY), left: Math.round(r.left), ctlLeft: Math.round(ctl.left), right: r.right, h: Math.round(r.height), vw: innerWidth, hit, vis: c.visibility, txt: inn.textContent.replace(/\s+/g, ' ').trim() };
        });
        const g1 = await geo();
        ok(g1 && g1.pos !== 'fixed' && g1.prev, `${w}: "See snakes from" is in the page right under the search box (${g1 && g1.pos})`);
        ok(g1 && Math.abs(g1.left - g1.ctlLeft) <= 1 && g1.right <= g1.vw, `${w}: lined up with the search box (left ${g1 && g1.left} / ${g1 && g1.ctlLeft}), inside the screen`);
        ok(g1 && g1.hit === 0 && g1.vis === 'visible', `${w}: overlaps nothing (${g1 && g1.hit} overlaps), visible`);
        ok(g1 && (w < 600 ? g1.h <= 52 : g1.h <= 46), `${w}: compact, one line (${g1 && g1.h} px): ${g1 && g1.txt}`);
        await p.waitForTimeout(4000);
        const g2 = await geo();
        ok(g2 && g2.top === g1.top, `${w}: does not move (${g1 && g1.top} -> ${g2 && g2.top})`);
        if (w === 390 || w === 1366) {
          await p.click('#sl-ipc .nd-x'); await p.waitForTimeout(500);
          ok(!(await vis(p, '#sl-ipc .p23-in')), `${w}: x closes it`);
          await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p); await p.waitForTimeout(3000);
          ok(!(await vis(p, '#sl-ipc .p23-in')), `${w}: ... and it stays closed after a reload`);
        }
        ok(!p.errs.length, `${w}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
      // looked up late while its spot is on screen: it waits, then goes in where it moves nothing you are reading
      {
        const ctx = await ctxOf(b, { w: 1366 });
        await ctx.route(/api\.country\.is/, async (r) => { await new Promise((res) => setTimeout(res, 3500)); r.fulfill({ status: 200, contentType: 'application/json', body: '{"country":"BR"}' }); });
        const p = await open(ctx);
        await ready(p); await enter(p, 1366);
        await p.evaluate(() => { const g = document.getElementById('guide-controls'); window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 60); });
        const before = await p.evaluate(() => Math.round(document.getElementById('grid').getBoundingClientRect().top));
        await p.waitForTimeout(6000);
        const mid = await p.evaluate(() => ({ g: Math.round(document.getElementById('grid').getBoundingClientRect().top), placed: !!(document.getElementById('sl-ipc') && document.getElementById('sl-ipc').closest('#guide-controls')) }));
        ok(mid.g === before, `answer arrives while the search box is on screen: the list does not jump (${before} -> ${mid.g}, panel ${mid.placed ? 'placed' : 'waiting'})`);
        await p.mouse.wheel(0, 2500); await p.waitForTimeout(1500);
        const card = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].filter((x) => x.offsetParent && x.getBoundingClientRect().top > 0).sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top)[0]; return c ? { id: c.dataset.id, top: Math.round(c.getBoundingClientRect().top) } : null; });
        await p.waitForTimeout(1500);
        const after = await p.evaluate((id) => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'); return { top: Math.round(c.getBoundingClientRect().top), placed: !!(document.getElementById('sl-ipc') && document.getElementById('sl-ipc').closest('#guide-controls')) }; }, card.id);
        ok(after.placed && Math.abs(after.top - card.top) <= 2, `scrolled on: it goes in above, and the card being read stays put (${card.top} -> ${after.top})`);
        await ctx.close();
      }
    }
  } finally { await b.close(); }
  console.log(`\n${passes} passed, ${fails} failed`);
})();
