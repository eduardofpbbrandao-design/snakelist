// map-panel-p26 (26 Dec 2026, D26-PANEL-01..07 + D26-MAPFILTER-01..10 + D26-MAP-COUNTRYPHOTO) - the map's country/region panel.
// Eduardo: "FIX THE WHOLE HEADER COMPOSITION, NOT JUST THE TEXT SIZE" (Australia far left, grid / Clear / Close far right, an empty gap
// between) and "WHEN I SEARCH FOR SOMETHING AND THEN CLICK A COUNTRY, ONLY THE SPECIES FROM THAT COUNTRY MATCHING MY SEARCH SHOULD APPEAR"
// (+ "click a country and search of that country ... it says searching from whatever country you clicked"; "The map glitches sometimes and
// doesn't show the country image when showing a country").
//  H HEADER  320x640 360x740 390x844 430x932 844x390 768x1024 1366x900 x Australia, Brazil, United States, United Kingdom, Papua New
//            Guinea, Saint Vincent and the Grenadines (+ German-length words written into the title and buttons, the way a translated
//            page reads): the name never overflows the panel, nothing in the header overlaps, the toolbar starts under the name (no
//            far-side gap), every control >= 40 px; the strip's cards are one width, photos on one line, no text sticking out
//  F FILTER  the 11 cases of brief 03 section 9 + D26-MAPFILTER-10: every set is compared with the checklist's own rule (SL_CK.pass
//            with the same words and country - computed here from the app's data, nothing hardcoded); chips; zero state; placeholders
//  P PHOTOS  30 countries (8 picked in a quick burst first): the picked country is drawn on the map, and each card in view shows its
//            own species' photo (loaded, the file that species has) - never another country's or species'
//  S SHOTS   light + dark screenshots when a folder is given
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/map-panel-p26.js [shot-dir]   (PART=H,F,P)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:' + (process.env.PORT || 9822) + '/';
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'H,F,P').split(',');
const SHOTS = process.argv[2] || '';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
let allErrs = [];

async function open(b, w, h, o) {
  o = o || {};
  const mob = w < 900;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, locale: 'en-GB', colorScheme: o.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => { p.errs.push(e.message); allErrs.push(w + 'x' + h + ': ' + e.message); });
  if (LOCAL) await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(([k, dark]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
  }, [SKIP, !!o.dark]);
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(1000);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(400);
  return { ctx, p };
}
async function toMap(p) {
  await p.evaluate(() => document.getElementById('tab-map').click());
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && window.SL_MAP_SELECT_COUNTRY && window.SL_MAP_P26_API, null, { timeout: 60000 });
  await p.evaluate(() => window.scrollTo(0, document.getElementById('globe-stage').getBoundingClientRect().top + scrollY - 90));
  await p.waitForTimeout(700);
}
async function pick(p, cc) { await p.evaluate((c) => window.SL_MAP_SELECT_COUNTRY(c), cc); await p.waitForTimeout(1500); }
async function search(p, q) { await p.fill('#heat-search', q); await p.waitForTimeout(1300); }
async function shot(p, name) {
  if (!SHOTS) return;
  // (below the map on a tablet, a computer or a phone on its side: the panel is brought into view first)
  await p.evaluate(() => { const c = document.getElementById('country-panel'); if (c && !c.hidden && !c.classList.contains('slm-sheet')) { const r = c.getBoundingClientRect(); if (r.top > innerHeight * 0.5 || r.top < 0) window.scrollBy(0, r.top - 70); } });
  await p.waitForTimeout(400);
  await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 80 });
}

// the header's parts and the strip's cards, measured
const header = (p) => p.evaluate(() => {
  const cp = document.getElementById('country-panel'), pr = cp.getBoundingClientRect(), head = cp.querySelector('.cp-head');
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const title = document.getElementById('cp-title'), rg = document.createRange(); rg.selectNodeContents(title);
  const tr = R(title), txt = rg.getClientRects(), lastLine = txt.length ? txt[txt.length - 1] : null;
  const ctrls = [...head.querySelectorAll('.cp-head-btns > *')].filter((e) => e.offsetWidth && getComputedStyle(e).display !== 'none').map((e) => Object.assign(R(e), { n: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24), title: e.hasAttribute('title') }));
  const parts = [title, cp.querySelector('.p26-type'), document.getElementById('cp-sub')].filter((e) => e && e.offsetWidth && !e.hidden).map(R).concat(ctrls);
  let overlaps = 0; for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const a = parts[i], b = parts[j]; if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) overlaps++; }
  const sideBySide = ctrls.length && lastLine ? ctrls.filter((c) => c.t < lastLine.bottom - 2 && c.b > lastLine.top + 2).length : 0;
  return { pl: pr.left, pr: pr.right, title: title.textContent, titleOver: title.scrollWidth > title.clientWidth + 1 || tr.r > pr.right + 0.5 || tr.l < pr.left - 0.5, lines: new Set([...txt].map((r) => Math.round(r.top))).size,
    ctrls, minH: Math.min(...ctrls.map((c) => c.h)), minW: Math.min(...ctrls.map((c) => c.w)), ctrlOut: ctrls.filter((c) => c.r > pr.right + 0.5 || c.l < pr.left - 0.5).length,
    overlaps, sideBySide, firstCtrlL: ctrls.length ? Math.min(...ctrls.map((c) => c.l)) : 0, titleL: tr.l, titles: ctrls.filter((c) => c.title).length,
    headOver: head.scrollWidth > head.clientWidth + 1 };
});
const strip = (p) => p.evaluate(() => {
  const L = document.getElementById('cp-list'), lr = L.getBoundingClientRect();
  const cards = [...L.querySelectorAll(':scope > .cp-sp')].map((r) => ({ r, b: r.getBoundingClientRect() })).filter((x) => x.b.right > lr.left + 2 && x.b.left < lr.right - 2 && x.b.bottom > lr.top + 2 && x.b.top < lr.bottom - 2);
  const widths = cards.map((x) => Math.round(x.b.width));
  const photoTops = cards.map((x) => { const c = x.r.querySelector('.cpc-card'); return c ? Math.round(c.getBoundingClientRect().top) : null; });
  const textOver = cards.filter((x) => [...x.r.querySelectorAll('.card-name, .card-bottom button, .card-bottom a')].some((e) => { const er = e.getBoundingClientRect(), cr = x.b; return er.width && (er.right > cr.right + 1 || er.left < cr.left - 1); })).length;
  const cs = getComputedStyle(L), flow = cs.gridAutoFlow;
  const peek = cards.length > 1 && flow.indexOf('column') === 0 ? Math.round(lr.right - cards[1].b.left) : null;
  return { n: cards.length, widths, photoTops, textOver, flow, peek, vw: Math.round(lr.width) };
});

// the checklist's own answer for a search (+ filters) in one country: living species, by the checklist's rule (SL_CK.pass)
const checklistSet = (p, q, cc, extra) => p.evaluate(([q, cc, extra]) => {
  const g = window.SL_MAP_GEO(), names = Object.keys(g.iso).filter((n) => g.iso[n] === cc);
  const ids = [...document.querySelectorAll('#grid .card')].map((c) => c.dataset.id);
  const st = Object.assign({ q: String(q || '').trim().toLowerCase(), countries: names }, extra || {}); // (the checklist's box is read in lower case)
  return ids.filter((id) => window.SL_CK.pass(id, st) && !window.SL_CK.extinct(id)).sort();
}, [q, cc, extra || null]);
const panelState = (p) => p.evaluate(() => {
  const P = window.SL_MAP_P26, cp = document.getElementById('country-panel');
  return { hidden: cp.hidden, P: P ? JSON.parse(JSON.stringify(P)) : null, sub: document.getElementById('cp-sub').textContent.replace(/\s+/g, ' ').trim(),
    rows: [...document.querySelectorAll('#cp-list > .cp-sp:not(.cp-gone)')].map((r) => r.getAttribute('data-sp')).filter(Boolean),
    chips: [...document.querySelectorAll('#country-panel .p26-chip')].map((c) => c.textContent.replace('\u00d7', '').trim()),
    zero: (() => { const z = document.querySelector('#country-panel .p26-zero'); return z && !z.hidden ? z.textContent.replace(/\s+/g, ' ').trim() : ''; })(),
    q: document.getElementById('heat-search').value, ph: document.getElementById('heat-search').getAttribute('placeholder'),
    sel: window.SL_MAP_P26_API.selected() };
});
function sameSet(a, b) { if (a.length !== b.length) return false; const s = new Set(a); return b.every((x) => s.has(x)); }
async function compare(p, label, q, cc, extra) {
  const s = await panelState(p), want = await checklistSet(p, q, cc, extra);
  const native = s.P ? s.P.ids.filter((id) => s.P.intro.indexOf(id) < 0).sort() : [];
  ok(!s.hidden && s.P && s.P.cc === cc, `${label}: the ${cc} panel is open (${s.P && s.P.cc})`);
  ok(sameSet(native, want), `${label}: the panel's species = the checklist's for the same search + country (${native.length} vs ${want.length}${s.P && s.P.intro.length ? '; +' + s.P.intro.length + ' brought there by people, which the checklist\'s country filter does not list' : ''})`);
  const m = s.sub.match(/^([\d,]+) matching species · ([\d,]+) total species/);
  ok(!!m && +m[1].replace(/,/g, '') === s.P.n && s.P.n === s.P.ids.length && s.rows.length === s.P.ids.length, `${label}: the count says "${s.sub.slice(0, 60)}" - ${s.rows.length} cards listed`);
  return s;
}

(async () => {
  const b = await chromium.launch();
  /* ---------------------------------------------------------------- H HEADER */
  if (PART.includes('H')) {
    const NAMES = [['au', 'Australia'], ['br', 'Brazil'], ['us', 'United States'], ['gb', 'United Kingdom'], ['pg', 'Papua New Guinea'], ['vc', 'Saint Vincent and the Grenadines']];
    for (const [w, h] of [[320, 640], [360, 740], [390, 844], [430, 932], [844, 390], [768, 1024], [1366, 900]]) {
      const { ctx, p } = await open(b, w, h);
      await toMap(p);
      for (const [cc, nm] of NAMES) {
        await pick(p, cc);
        const H = await header(p);
        const T = `H ${w}x${h} ${nm}`;
        ok(H.title === nm, `${T}: title "${H.title}"`);
        ok(!H.titleOver && !H.headOver, `${T}: the name stays inside the panel (${H.lines} line${H.lines > 1 ? 's' : ''})`);
        ok(H.overlaps === 0 && H.ctrlOut === 0, `${T}: nothing in the header overlaps or leaves the panel (${H.overlaps} overlaps, ${H.ctrlOut} outside)`);
        ok(H.sideBySide === 0 && Math.abs(H.firstCtrlL - H.titleL) <= 26, `${T}: the toolbar sits under the name, starting at its left (${Math.round(H.firstCtrlL)} vs name ${Math.round(H.titleL)}) - no gap across the row`);
        ok(H.minH >= 40 && H.minW >= 40 && H.ctrls.length >= 4, `${T}: ${H.ctrls.length} controls, each >= 40 px (${Math.round(H.minW)}x${Math.round(H.minH)} smallest): ${H.ctrls.map((c) => c.n).join(' / ')}`);
        ok(H.titles === 0, `${T}: no hover tooltips on the header's buttons (aria-labels instead)`);
        if (cc === 'au' || cc === 'vc') {
          const S = await strip(p);
          const sheet = await p.evaluate(() => document.getElementById('country-panel').classList.contains('slm-sheet'));
          ok(S.n > 0 && new Set(S.widths).size <= 1, `${T}: the cards in view are one width (${[...new Set(S.widths)].join('/')} px)`);
          const tops = S.photoTops.filter((x) => x != null);
          ok(S.flow.indexOf('column') !== 0 || new Set(tops).size <= 1, `${T}: photos on one line in the strip (${[...new Set(tops)].join('/')})`);
          ok(S.textOver === 0, `${T}: no name or button sticks out of its card`);
          if (sheet && S.peek != null && cc === 'au') ok(S.peek >= 24 && S.peek <= 0.3 * S.vw, `${T}: the next card shows by ${S.peek} px of ${S.vw} - a deliberate hint`);
        }
        if (cc === 'au' && (w === 390 || w === 844 || w === 1366)) await shot(p, `after-australia-${w}x${h}`);
        if (cc === 'pg' && w === 390) await shot(p, `after-papua-new-guinea-${w}x${h}`);
        if (cc === 'vc' && (w === 390 || w === 320)) await shot(p, `after-st-vincent-${w}x${h}`);
      }
      // a translated page's longer words (Google Translate rewrites the text in place - offline it can't load, so the same lengths are written in)
      if (w === 320 || w === 390 || w === 844) {
        await pick(p, 'gb');
        await p.evaluate(() => {
          document.getElementById('cp-title').textContent = 'Vereinigtes Königreich Großbritannien und Nordirland';
          const pg = document.querySelector('#cp-page span'); if (pg) pg.textContent = 'Weitere Informationen';
          const c = document.getElementById('cp-clear'); if (c) c.textContent = 'Auswahl aufheben';
          const t = document.querySelector('#country-panel .p26-type'); if (t) t.textContent = 'Land';
        });
        await p.waitForTimeout(300);
        const H = await header(p);
        ok(!H.titleOver && H.overlaps === 0 && H.ctrlOut === 0 && H.minH >= 40, `H ${w}x${h} German-length words: name wraps inside (${H.lines} lines), toolbar wraps without overlaps (${H.overlaps}) or leaving the panel (${H.ctrlOut})`);
        if (w === 390) await shot(p, `after-translated-long-${w}x${h}`);
      }
      ok(p.errs.length === 0, `H ${w}x${h}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
      await ctx.close();
    }
    // night
    const { ctx, p } = await open(b, 390, 844, { dark: true });
    await toMap(p); await search(p, 'Python'); await pick(p, 'au');
    const bg = await p.evaluate(() => getComputedStyle(document.getElementById('country-panel')).backgroundColor);
    const lum = (rgb) => { const m = rgb.match(/\d+(\.\d+)?/g).map(Number); const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    ok(lum(bg) > 0.04, `H night: the panel is a natural dark green, not almost black (${bg}, luminance ${lum(bg).toFixed(3)})`);
    const chipCol = await p.evaluate(() => { const c = document.querySelector('#country-panel .p26-chip'); return c ? getComputedStyle(c).color : ''; });
    ok(!!chipCol && lum(chipCol) > 0.5, `H night: the filter chips' words are light on the dark sheet (${chipCol})`);
    await shot(p, 'after-dark-python-australia-390x844');
    ok(p.errs.length === 0, `H night: no page errors`);
    await ctx.close();
  }

  /* ---------------------------------------------------------------- F FILTER */
  if (PART.includes('F')) {
    for (const [w, h] of [[390, 844], [1366, 900]]) {
      const { ctx, p } = await open(b, w, h);
      await toMap(p);
      const T = `F ${w}`;
      // 1 search first, then the country
      await search(p, 'Python'); await pick(p, 'au');
      let s = await compare(p, `${T} 1 "Python" then Australia`, 'Python', 'au');
      ok(s.q === 'Python', `${T} 1: the search box still says "Python"`);
      const full = await checklistSet(p, '', 'au');
      ok(s.P.total > s.P.n && s.P.total >= full.length, `${T} 1: "${s.P.n} matching species · ${s.P.total} total species" - not all ${s.P.total} (checklist: ${full.length} native living)`);
      ok(s.chips.join('|') === 'Search: “Python”|Country: Australia', `${T} 1: chips ${JSON.stringify(s.chips)}`);
      if (w === 390) await shot(p, 'after-search-python-australia-390x844');
      // real tap on the map (another country, outside the search's countries too): the search stays
      const tap = async (lat, lon) => { const xy = await p.evaluate(([la, lo]) => { const cv = document.getElementById('globe'), r = cv.getBoundingClientRect(), bx = window.SL_MAP_BOX(); return [r.left + bx[0] + (lo + 180) / 360 * bx[2], r.top + bx[1] + (90 - la) / 180 * bx[3]]; }, [lat, lon]); if (w < 900) await p.touchscreen.tap(xy[0], xy[1]); else await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(1600); };
      await tap(-25, 134);
      s = await panelState(p);
      ok(s.q === 'Python' && s.P && s.P.cc === 'au' && s.P.q === 'python', `${T} 1b: a real ${w < 900 ? 'tap' : 'click'} on Australia keeps the search and narrows the list (${s.P && s.P.n} of ${s.P && s.P.total})`);
      // 2 Naja + India
      await search(p, 'Naja'); await pick(p, 'in');
      s = await compare(p, `${T} 2 "Naja" + India`, 'Naja', 'in');
      // 3 the country first, then the search (+ the placeholder names the country)
      await search(p, ''); await pick(p, 'au');
      s = await panelState(p);
      ok(s.ph === 'Search snakes in Australia…', `${T} 3: with Australia picked the search box says "${s.ph}"`);
      ok(s.chips.length === 0 && /^[\d,]+ species/.test(s.sub), `${T} 3: no search or filter - the plain count "${s.sub.slice(0, 30)}", no chips`);
      await search(p, 'python');
      s = await compare(p, `${T} 3 Australia then "python"`, 'python', 'au');
      // 4 another country, same search
      for (const cc of ['in', 'pg', 'id']) { await pick(p, cc); s = await compare(p, `${T} 4 "python" kept, now ${cc}`, 'python', cc); ok(s.q === 'python', `${T} 4 ${cc}: search box still "python"`); }
      // 5 scientific name, 6 common name, 7 family
      await pick(p, 'au');
      await search(p, 'Antaresia'); await compare(p, `${T} 5 scientific "Antaresia" + Australia`, 'Antaresia', 'au');
      await search(p, 'brown snake'); await compare(p, `${T} 6 common "brown snake" + Australia`, 'brown snake', 'au');
      await search(p, 'Elapidae'); await compare(p, `${T} 7 family "Elapidae" + Australia`, 'Elapidae', 'au');
      // 8 search + another filter (the map's Filters: Venomous)
      await search(p, 'python');
      await p.evaluate(() => window.SL_MAPF.fromChecklist({ venom: false, families: ['Pythonidae'] })); await p.waitForTimeout(1300);
      s = await compare(p, `${T} 8 "python" + Pythonidae filter + Australia`, 'python', 'au', { families: ['Pythonidae'] });
      ok(s.chips.indexOf('Family: Pythonidae') >= 0 && s.chips.length === 3, `${T} 8: chips ${JSON.stringify(s.chips)}`);
      await p.evaluate(() => window.SL_MAPF.fromChecklist({ safe: true })); await p.waitForTimeout(1300); // (Pythonidae swapped for Non-venomous)
      s = await compare(p, `${T} 8b "python" + Non-venomous + Australia`, 'python', 'au', { safe: true });
      // 9 remove one filter: its chip
      const iSafe = s.chips.findIndex((c) => /Non-venomous/.test(c));
      await p.click(`#country-panel .p26-chip[data-n="${iSafe}"]`); await p.waitForTimeout(1300);
      s = await compare(p, `${T} 9 Non-venomous chip removed`, 'python', 'au');
      ok(s.q === 'python' && s.chips.length === 2, `${T} 9: only that filter went (search "${s.q}", chips ${JSON.stringify(s.chips)})`);
      // ... and the search chip
      await p.click('#country-panel .p26-chip[data-n="0"]'); await p.waitForTimeout(1300);
      s = await panelState(p);
      ok(s.q === '' && s.P && s.P.cc === 'au' && s.P.n === s.P.total && !s.hidden, `${T} 9b: the search chip clears the search only - Australia stays, all ${s.P && s.P.n} species`);
      // 10 clear all
      await search(p, 'python'); await p.evaluate(() => window.SL_MAPF.fromChecklist({ families: ['Pythonidae'] })); await p.waitForTimeout(1300);
      await p.click('#country-panel .p26-clearall'); await p.waitForTimeout(1500);
      s = await panelState(p);
      ok(s.q === '' && s.chips.length === 0 && s.P.cc === 'au' && s.P.n === s.P.total && !s.P.filters, `${T} 10: Clear all - no search, no filters, Australia's ${s.P.n} species`);
      // 11 zero matches
      await search(p, 'python'); await pick(p, 'gb');
      s = await panelState(p);
      ok(/No matching species found in this region\./.test(s.zero) && s.rows.length === 0 && s.P.zero, `${T} 11: "Python" + United Kingdom -> "${s.zero.slice(0, 80)}"`);
      ok(/^0 matching species · [\d,]+ total species/.test(s.sub), `${T} 11: count "${s.sub.slice(0, 44)}"`);
      if (w === 390) await shot(p, 'after-zero-python-uk-390x844');
      await p.click('#country-panel .p26-zero [data-z="filters"]'); await p.waitForTimeout(600);
      ok(await p.evaluate(() => { const m = document.getElementById('mf-panel'); return !!m && !m.hidden; }), `${T} 11: Adjust filters opens the map's Filters`);
      await p.evaluate(() => { const x = document.querySelector('#mf-panel .mf-x'); if (x) x.click(); }); await p.waitForTimeout(300);
      await p.click('#country-panel .p26-zero [data-z="q"]'); await p.waitForTimeout(1300);
      s = await panelState(p);
      ok(s.q === '' && s.P.cc === 'gb' && s.P.n > 0 && !s.zero, `${T} 11: Clear search -> the United Kingdom's ${s.P.n} species`);
      await search(p, 'python');
      await p.click('#country-panel .p26-zero [data-z="region"]'); await p.waitForTimeout(900);
      s = await panelState(p);
      ok(s.hidden && !s.sel && s.q === 'python' && s.ph !== 'Search snakes in United Kingdom…', `${T} 11: Clear region -> the panel goes, the search stays ("${s.q}"), the box's words are back ("${s.ph}")`);
      // a search matching nothing anywhere, with a country picked: the zero state (not a hidden panel)
      await pick(p, 'au'); await search(p, 'qqqzzzxxx');
      s = await panelState(p);
      ok(!s.hidden && /No matching species/.test(s.zero), `${T} 11b: a search found nowhere, Australia picked -> the zero state shows`);
      // long search words (a translated name typed in)
      await search(p, 'Pythons und Riesenschlangen aus dem Norden Australiens');
      const lay = await p.evaluate(() => { const cp = document.getElementById('country-panel').getBoundingClientRect(); return [...document.querySelectorAll('#country-panel .p26-chip, #country-panel .p26-zero button')].filter((e) => e.offsetWidth).every((e) => { const r = e.getBoundingClientRect(); return r.right <= cp.right + 0.5 && r.left >= cp.left - 0.5; }); });
      s = await panelState(p);
      ok(lay && s.chips[0].indexOf('Pythons und') >= 0, `${T} 11c: a long search stays inside the panel (chip "${s.chips[0].slice(0, 40)}...")`);
      if (w === 390) await shot(p, 'after-long-search-390x844');
      await search(p, '');
      ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
      await ctx.close();
    }
    // D26-MAPFILTER-10: the checklist's own box, while the checklist is filtered to one country (kept across a reload, as the app does)
    const { ctx, p } = await open(b, 390, 844);
    await p.evaluate(() => { const put = () => sessionStorage.setItem('sl-list-pos', JSON.stringify({ tab: 'guide', t: Date.now(), f: { query: '', countryFilters: ['Australia'] } })); put(); addEventListener('beforeunload', put); addEventListener('pagehide', put); }); // (after the app's own save of the list's place)
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
    await p.waitForTimeout(2500);
    const ck = await p.evaluate(() => ({ c: window.SL_CK.state().countries, ph: document.getElementById('search').getAttribute('placeholder') }));
    if (ck.c.length === 1) ok(ck.ph === 'Search snakes in Australia…', `F checklist: filtered to ${ck.c[0]}, its search box says "${ck.ph}"`);
    else console.log('NOTE checklist country filter not restored by the reload here (' + JSON.stringify(ck.c) + ') - placeholder check skipped');
    await ctx.close();
  }

  /* ---------------------------------------------------------------- P PHOTOS */
  if (PART.includes('P')) {
    const CC = ['au', 'br', 'us', 'gb', 'pg', 'vc', 'in', 'fr', 'de', 'it', 'es', 'pt', 'mx', 'ca', 'cn', 'jp', 'id', 'za', 'eg', 'ng', 'ke', 'ar', 'cl', 'pe', 'co', 've', 'th', 'vn', 'ph', 'nz'];
    for (const [w, h] of [[390, 844], [1366, 900]]) {
      const { ctx, p } = await open(b, w, h);
      await toMap(p);
      // what is on the screen (a screenshot, read back in the page): on a computer the canvas's own pixels sometimes still held the view before
      const drawn = async (cc) => {
        const pts = await p.evaluate((cc) => { const cv = document.getElementById('globe'), r = cv.getBoundingClientRect(), out = [];
          for (let y = 10; y < r.height - 10; y += 12) for (let x = 10; x < r.width - 10; x += 12) { const vy = r.top + y, vx = r.left + x; if (vy < 0 || vy >= innerHeight || vx < 0 || vx >= innerWidth) continue; if (window.SL_MAP_PICK(x, y) === cc) out.push([vx, vy]); }
          return out; }, cc);
        if (!pts.length) return { tot: 0, green: 0 };
        const png = (await p.screenshot({ type: 'png' })).toString('base64');
        return p.evaluate(([png, pts]) => new Promise((res) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const k = im.width / innerWidth;
          let green = 0; pts.forEach(([x, y]) => { const d = g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data; if (d[1] > d[0] + 20 && d[1] > d[2] + 10) green++; }); res({ tot: pts.length, green }); }; im.src = 'data:image/png;base64,' + png; }), [png, pts]);
      };
      const look = async (cc) => Object.assign(await cards(cc), await drawn(cc));
      const cards = (cc) => p.evaluate(async (cc) => {
        const L = document.getElementById('cp-list'), lr = L.getBoundingClientRect(), P = window.SL_MAP_P26;
        const rows = [...L.querySelectorAll(':scope > .cp-sp:not(.cp-gone)')].filter((q) => { const b = q.getBoundingClientRect(); return b.right > lr.left + 4 && b.left < lr.right - 4 && b.bottom > lr.top + 4 && b.top < lr.bottom - 4; });
        const bad = [];
        for (const q of rows) {
          const id = q.getAttribute('data-sp'), c = q.querySelector('.cpc-card'), it = window.SL_PHOTOS && window.SL_PHOTOS.items[id];
          if (P.ids.indexOf(id) < 0) { bad.push(id + ' not this country'); continue; }
          if (!c) { bad.push(id + ' no card'); continue; }
          const bi = getComputedStyle(c, '::before').backgroundImage, url = (bi.match(/url\("?([^")]+)"?\)/) || [])[1] || '';
          if (!it) { if (/species-photos/.test(url)) bad.push(id + ' shows a photo it has not got'); continue; }
          const want = 'species-photos/t/' + it[0] + '-' + it[1] + '.webp';
          if (url.indexOf(want) < 0) { bad.push(id + ' wrong photo ' + url.slice(-30)); continue; }
          const nw = await new Promise((res) => { const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(-1); im.src = url; });
          if (!(nw > 0)) bad.push(id + ' photo did not load');
          const ph = parseFloat(getComputedStyle(c, '::before').height); if (!(ph >= 40)) bad.push(id + ' photo box ' + ph);
        }
        return { n: rows.length, bad, cc: P.cc };
      }, cc);
      for (const cc of CC.slice(0, 8)) { await p.evaluate((c) => window.SL_MAP_SELECT_COUNTRY(c), cc); await p.waitForTimeout(40); } // a quick burst
      await p.waitForTimeout(1500);
      let L0 = await look(CC[7]);
      ok(L0.cc === CC[7] && L0.bad.length === 0 && L0.tot > 0 && L0.green / L0.tot >= 0.6, `P ${w} burst of 8: the last one (${CC[7]}) shows, drawn ${L0.green}/${L0.tot}, cards ok`);
      let badN = 0, slow = 0, slowCc = '';
      for (const cc of CC) {
        await p.evaluate((c) => window.SL_MAP_SELECT_COUNTRY(c), cc);
        // (the fly-to takes a moment, longer on a busy machine: looked at every 300 ms, up to 6 s)
        const t0 = Date.now(); let L = null; await p.waitForTimeout(900);
        for (;;) { L = await look(cc); if ((L.tot > 0 && L.green / L.tot >= 0.6) || Date.now() - t0 > 6000) break; await p.waitForTimeout(300); }
        const ms = Date.now() - t0; if (ms > slow) { slow = ms; slowCc = cc; }
        const good = L.cc === cc && L.tot > 0 && L.green / L.tot >= 0.6 && L.n > 0 && L.bad.length === 0;
        if (!good) { badN++; console.log('  ' + cc + ' ' + JSON.stringify(L)); }
      }
      ok(badN === 0, `P ${w}: 30 countries one after another - each drawn on the map and every card in view with its own photo (or none, cleanly): ${CC.length - badN}/${CC.length} (slowest drawn after ${slow} ms: ${slowCc})`);
      await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY('au')); await p.waitForTimeout(30); await p.evaluate(() => window.SL_MAP_SELECT_COUNTRY('au')); await p.waitForTimeout(1400);
      L0 = await look('au');
      ok(L0.bad.length === 0 && L0.green / L0.tot >= 0.6, `P ${w}: the same country picked twice in a row still shows (drawn ${L0.green}/${L0.tot})`);
      ok(p.errs.length === 0, `P ${w}: no page errors`);
      await ctx.close();
    }
  }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed` + (allErrs.length ? '\npage errors: ' + allErrs.slice(0, 5).join('\n') : ''));
})().catch((e) => { console.error(e); process.exit(1); });
