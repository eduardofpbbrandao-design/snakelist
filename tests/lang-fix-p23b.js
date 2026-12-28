// D23B language fix round (lang-fix-p23b, 23 Dec 2026) - docs/quality/lang-fix-p23b.md
// Eduardo (v7.18, Portuguese): the map's "Latest snake sightings" panel stayed in English; the active filter chips said "Search:",
// "Family:" (and "Viper"); the tabs and the cards' "Want to see" stayed English; after a search the result line stayed English until
// a refresh. On a phone the Latest panel's time row ran into "By" ("CustoBy") and its title got a big green box when it opened.
// Root cause of the English: Google Translate's page widget starts its whole-page pass again on every change to the page, and the
// app kept changing it (a banner's class 4x a second, a hit circle, the Plus chip, the Christmas account row...) and rewrote words
// Google had just translated back to English (a "textContent !== ..." test never matches translated text). So the pass rarely got
// to the end. This test checks, with a stand-in for Google Translate (it rewrites words like Google does, so nothing goes to Google):
//  A. ENGLISH unchanged: tabs, result line, "Search: Bothrops" chip, "Family:" drawn before the Viper chip, the Latest panel's words
//     and its time row on one line at 1366 (with OLD_PORT, the panel's controls are placed exactly as in the old build)
//  B. QUIET PAGE: with the page translated and left alone, nothing but the countdown digits (marked notranslate, which Google skips)
//     changes - so Google's pass can finish. And after a search: the tabs, result line and chips are not written again
//  C. TRANSLATED: tabs, result line, "Pesquisar:" chip, "Família:" / "Local:" labels, the Viper chip's value, the cards' "Want to see",
//     the Latest panel (title, buttons, By, status line, placeholder) - scientific names stay as they are
//  D. LAYOUT: the Latest time row and "By" never overlap or clip at 360 / 390 / 412 px, in English, Portuguese and German
//  E. FOCUS: opening Latest with a tap / click draws no box round its title; opening it with the keyboard draws the focus ring
//  R. (REAL=1) the real Google Translate widget, Portuguese: the result line, chip, tabs and the Latest panel end up in Portuguese
// Run: python3 build-site.py, serve the worktree (node tools/perf/ghserve.js 9651 .), then
//      PORT=9651 PAGE=index.html node tests/lang-fix-p23b.js        (PART=ABCDE by default; REAL=1 adds R; OLD_PORT=<old build>)
// Latest uses real iNaturalist data (as tests/map-p23.js does).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9651), PAGE = process.env.PAGE || 'index.html';
const BASE = process.env.BASE || 'http://127.0.0.1:' + PORT + '/';
const PART = process.env.PART || 'ABCDE' + (process.env.REAL ? 'R' : '');
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

// a stand-in for Google's element.js: whole words are replaced in text nodes and in the attributes Google translates, outside
// translate="no" / .notranslate, now and whenever the page adds or changes text (as Google does)
const FAKE_GT = `(function () {
  var DICTS = {
    pt: [["Latest snake sightings", "Avistamentos recentes de cobras"], ["Only with an open-licence photo", "Só com foto de licença aberta"],
      ["Or search a place…", "Ou pesquise um local…"], ["Observed date", "Data de observação"], ["Upload time", "Hora de upload"], ["Species Checklist", "Lista de Espécies"],
      ["Want to see", "Quero ver"], ["Worldwide", "Mundialmente"], ["Near me", "Perto de mim"], ["24 hours", "24 horas"], ["7 days", "7 dias"], ["30 days", "30 dias"],
      ["Custom", "Personalizado"], ["By", "Por"], ["Showing the newest", "Mostrando as mais recentes"], ["species match", "espécies correspondentes"],
      ["Sightings", "Avistamentos"], ["Following", "Seguindo"], ["Search:", "Pesquisar:"], ["Family:", "Família:"], ["Place:", "Local:"], ["Viper", "Víbora"]],
    de: [["Latest snake sightings", "Neueste Schlangensichtungen"], ["Only with an open-licence photo", "Nur mit Foto unter offener Lizenz"],
      ["Or search a place…", "Oder einen Ort suchen…"], ["Observed date", "Beobachtungsdatum"], ["Upload time", "Hochladezeit"], ["Species Checklist", "Artencheckliste"],
      ["Want to see", "Möchte ich sehen"], ["Worldwide", "Weltweit"], ["Near me", "In meiner Nähe"], ["24 hours", "24 Stunden"], ["7 days", "7 Tage"], ["30 days", "30 Tage"],
      ["Custom", "Benutzerdefiniert"], ["By", "Nach"], ["Showing the newest", "Angezeigt werden die neuesten"], ["species match", "passende Arten"],
      ["Sightings", "Sichtungen"], ["Following", "Folge ich"], ["Search:", "Suche:"], ["Family:", "Familie:"], ["Place:", "Ort:"]]
  };
  var RX = [], ATTR = ["placeholder", "aria-label", "title", "alt"];
  function skip(e) { for (; e && e.nodeType === 1; e = e.parentNode) { if (e.getAttribute("translate") === "no" || e.classList.contains("notranslate") || /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(e.tagName)) return true; } return false; }
  function tr(t) { var u = t; RX.forEach(function (d) { u = u.replace(d[0], d[1]); }); return u; }
  function run(root) {
    if (!RX.length || !root) return;
    if (root.nodeType === 3) { if (!skip(root.parentNode)) { var u0 = tr(root.nodeValue); if (u0 !== root.nodeValue) root.nodeValue = u0; } return; }
    if (root.nodeType !== 1 || skip(root)) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (n) { if (skip(n.parentNode)) return; var u = tr(n.nodeValue); if (u !== n.nodeValue) n.nodeValue = u; });
    [root].concat([].slice.call(root.querySelectorAll("[placeholder],[aria-label],[title],[alt]"))).forEach(function (e) {
      if (skip(e)) return; ATTR.forEach(function (a) { var v = e.getAttribute(a); if (v) { var u = tr(v); if (u !== v) e.setAttribute(a, u); } }); });
  }
  function done() { if (window.__dropRecs) window.__dropRecs(); }
  window.google = { translate: { TranslateElement: function (o, id) {
    var host = document.getElementById(id), sel = document.createElement("select"); sel.className = "goog-te-combo";
    ["", "pt", "de"].forEach(function (c) { var op = document.createElement("option"); op.value = c; op.textContent = c || "Select"; sel.appendChild(op); });
    host.appendChild(sel);
    sel.addEventListener("change", function () {
      RX = (DICTS[sel.value] || []).map(function (d) { return [new RegExp("(^|[^\\\\w])" + d[0].replace(/[.*+?^$()|[\\]\\\\]/g, "\\\\$&") + "(?![\\\\w])", "g"), "$1" + d[1]]; });
      document.documentElement.classList.add("translated-ltr"); run(document.body); done();
      new MutationObserver(function (ms) { ms.forEach(function (m) {
        if (m.type === "childList") m.addedNodes.forEach(run); else if (m.type === "characterData") run(m.target); else if (ATTR.indexOf(m.attributeName) >= 0) run(m.target);
      }); done(); }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    });
  } } };
  setTimeout(function () { (window.slGTInit || function () {})(); }, 50);
})();`;

async function ctxOf(b, o) {
  o = o || {};
  const phone = o.w && o.w < 700;
  const ctx = await b.newContext(Object.assign({ viewport: { width: o.w || 1366, height: phone ? 860 : 900 }, locale: 'en-GB' }, phone ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}));
  if (!o.real) {
    await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
      const u = r.request().url();
      if (/^https:\/\/(api\.inaturalist\.org|static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\//.test(u)) return r.continue();
      return r.abort();
    });
    await ctx.route(/translate\.google(apis)?\.com|translate\.googleapis/, (r) => /element\.js/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', body: FAKE_GT }) : r.abort());
  }
  await ctx.addInitScript(([skip, lang]) => {
    if (localStorage.getItem('t-init')) return; localStorage.setItem('t-init', '1');
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (lang) { localStorage.setItem('sl-lang', lang); localStorage.setItem('sl-lang-at', String(Date.now())); }
  }, [SKIP, o.lang || null]);
  return ctx;
}
async function open(ctx, base, lang) {
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e).slice(0, 200)));
  await p.goto((base || BASE) + PAGE, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  if (lang) await p.waitForFunction(() => /translated-/.test(document.documentElement.className), null, { timeout: 40000 }).catch(() => {});
  await p.waitForTimeout(1500);
  return p;
}
const TABS = ['tab-guide', 'tab-sightings', 'tab-wish', 'tab-follow'];
const state = (p) => p.evaluate((T) => ({
  count: document.getElementById('result-count').textContent.trim(),
  tabs: T.map((i) => document.getElementById(i).textContent.replace(/\s+/g, ' ').trim()),
  pills: [...document.querySelectorAll('#fbar .fbar-pill')].map((x) => ({ t: x.textContent.replace(/\s+/g, ' ').trim(), k: x.getAttribute('data-k') || '', before: getComputedStyle(x, '::before').content })),
  sci: [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).slice(0, 6).map((c) => { const s = (c.querySelector('.card-name.is-sci') || c.querySelector('.card-sci:not(.no-common)')); return s ? { t: s.textContent.trim(), no: !!s.closest('[translate="no"], .notranslate') } : null; }).filter(Boolean),
  wish: [...document.querySelectorAll('#grid .card .wish-off')].filter((c) => c.offsetParent).slice(0, 4).map((x) => x.textContent.trim()),
}), TABS);
async function viperBothrops(p) {
  await p.click('#hero-cue', { timeout: 1500 }).catch(() => {});
  await p.evaluate(() => document.querySelector('#type-chips .chip[data-type="Viper"]').click());
  await p.waitForTimeout(700);
  await p.evaluate(() => { const s = document.getElementById('search'); s.focus(); });
  await p.keyboard.type('Bothrops', { delay: 25 });
  await p.waitForFunction(() => /^\D*69\b|^69\b/.test(document.getElementById('result-count').textContent.trim()), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(1200);
}
async function openLatest(p, how) {
  await p.evaluate(() => document.getElementById('tab-map').click());
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && document.getElementById('lt-toggle'), null, { timeout: 40000 });
  await p.evaluate(() => document.getElementById('lt-toggle').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  if (how === 'key') { await p.focus('#lt-toggle'); await p.keyboard.press('Enter'); }
  else if (how === 'tap') await p.tap('#lt-toggle');
  else await p.click('#lt-toggle');
  await p.waitForFunction(() => window.SL_LATEST && ['ok', 'err'].includes(window.SL_LATEST.state().state), null, { timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(900);
}
const panel = (p) => p.evaluate(() => {
  const P = document.getElementById('lt-panel'); if (!P) return null;
  const a = document.activeElement, cs = a ? getComputedStyle(a) : null;
  return { title: P.querySelector('.lt-h').textContent.trim(), text: P.innerText.replace(/\s+/g, ' '), ph: (P.querySelector('#lt-place') || {}).placeholder,
    count: (P.querySelector('.lt-count') || {}).textContent || '', state: window.SL_LATEST.state().state,
    focus: a ? (a.className || a.tagName) : '', outline: cs ? cs.outlineStyle + ' ' + cs.outlineWidth : '',
    sciNo: [...P.querySelectorAll('.lt-rt > i')].every((e) => e.getAttribute('translate') === 'no') && (window.SL_LATEST.state().list || []).every((o) => {
      const r = P.querySelector('.lt-row[data-id="' + o.id + '"] .lt-rt > b'); if (!r || !o.sci) return true;
      // a title that is the scientific name (no common name) keeps it out of translation too
      return !r.textContent.endsWith(o.sci) || !!r.querySelector('[translate="no"]'); }) };
});
// the Latest panel's time row: every button and "By" inside the row, apart, and nothing clipped
const timeRow = (p) => p.evaluate(() => {
  const P = document.getElementById('lt-panel'), when = P.querySelector('.lt-when'); if (!when) return null;
  const els = [...when.querySelectorAll('.lt-seg-t button'), when.querySelector('.lt-by span'), when.querySelector('.lt-by select')].filter(Boolean);
  const R = els.map((e) => e.getBoundingClientRect()), W = when.getBoundingClientRect(), pr = P.getBoundingClientRect(), bad = [];
  for (let i = 0; i < R.length; i++) {
    const e = els[i];
    if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) bad.push('clipped: ' + e.textContent.trim());
    if (R[i].right > Math.min(W.right, pr.right) + 0.5 || R[i].left < W.left - 0.5) bad.push('outside: ' + e.textContent.trim().slice(0, 20));
    for (let j = i + 1; j < R.length; j++) {
      if (els[i].closest('.lt-by') && els[j].closest('.lt-by')) continue; // ("By" and its menu are one label)
      const a = R[i], b = R[j], ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ix > 0.5 && iy > 0.5) bad.push('overlap: ' + els[i].textContent.trim().slice(0, 18) + ' / ' + els[j].textContent.trim().slice(0, 18));
    }
  }
  const btn = [...when.querySelectorAll('.lt-seg-t button')].map((b) => b.textContent.trim());
  return { bad, btn, by: (when.querySelector('.lt-by span') || {}).textContent, oneLine: new Set(R.slice(0, btn.length).map((r) => Math.round(r.top))).size === 1,
    geo: R.map((r) => [Math.round(r.left - pr.left), Math.round(r.top - pr.top), Math.round(r.width), Math.round(r.height)]) };
});
// what the page changes while it is left alone (Google ignores changes to .notranslate / goog- elements: those are left out)
async function watch(p, ms, sel) {
  await p.evaluate((sel) => {
    window.__muts = [];
    const ign = (n) => { const e = n.nodeType === 1 ? n : n.parentNode; const c = e && typeof e.className === 'string' ? e.className : ''; return /translate/.test(c) || /^goog-/.test(c); };
    const key = (n) => { const e = n.nodeType === 1 ? n : n.parentNode; return e ? (e.id ? '#' + e.id : e.tagName + '.' + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className).split(' ')[0]) : '?'; };
    const o = new MutationObserver((ms) => ms.forEach((m) => { if (!ign(m.target)) window.__muts.push(m.type + (m.attributeName ? '@' + m.attributeName : '') + ' ' + key(m.target)); }));
    o.observe(sel ? document.querySelector(sel) : document.body, { childList: true, subtree: true, characterData: true, attributes: true });
    window.__dropRecs = () => o.takeRecords(); window.__stopW = () => o.disconnect();
  }, sel || null);
  await p.waitForTimeout(ms);
  return p.evaluate(() => { window.__stopW(); const c = {}; window.__muts.forEach((k) => { c[k] = (c[k] || 0) + 1; }); return { n: window.__muts.length, top: Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6) }; });
}

(async () => {
  const b = await chromium.launch();
  try {
    // ------------------------------------------------------------------ A. ENGLISH unchanged
    if (PART.includes('A')) {
      const ctx = await ctxOf(b);
      const p = await open(ctx);
      await viperBothrops(p);
      const s = await state(p);
      ok(/^69 species match/.test(s.count), 'A English result line: "' + s.count + '"');
      ok(s.tabs.join('|') === 'Species Checklist|Sightings (0)|★ Want to see (0)|Following (0)', 'A English tabs: ' + s.tabs.join(' | '));
      const q = s.pills.find((x) => /^Search:/.test(x.t)), v = s.pills.find((x) => /Viper/.test(x.t));
      ok(q && /^Search: Bothrops ×$/.test(q.t), 'A English chip "' + (q && q.t) + '"');
      ok(v && v.k === 'Family' && v.before === '"Family:"' && /^Viper ×$/.test(v.t), 'A English "Family: Viper" chip (CSS label ' + (v && v.before) + ', text "' + (v && v.t) + '")');
      ok(s.wish.length && s.wish.every((t) => t === '☆ Want to see'), 'A English card button "' + s.wish[0] + '"');
      await openLatest(p, 'click');
      const L = await panel(p), T = await timeRow(p);
      ok(L && L.title === 'Latest snake sightings' && /Worldwide Near me/.test(L.text) && /24 hours 7 days 30 days Custom By Observed date/.test(L.text) && L.ph === 'Or search a place…', 'A English Latest panel words (' + (L && L.text.slice(0, 120)) + ')');
      ok(L && (L.state === 'err' || /^Showing the newest \d+ of [\d,]+ public snake observations worldwide/.test(L.count)), 'A English status line "' + (L && L.count.slice(0, 80)) + '"');
      ok(T && T.oneLine && !T.bad.length && T.by === 'By', 'A desktop 1366: the time row stays on one line, nothing overlaps (' + (T && T.btn.join(', ')) + ' | By)');
      if (process.env.OLD_PORT) {
        const c2 = await ctxOf(b); const p2 = await open(c2, 'http://127.0.0.1:' + process.env.OLD_PORT + '/');
        await openLatest(p2, 'click'); const T2 = await timeRow(p2), L2 = await panel(p2);
        ok(JSON.stringify(T2.geo) === JSON.stringify(T.geo), 'A desktop 1366: Latest controls placed exactly as in the old build (' + JSON.stringify(T.geo).slice(0, 90) + ')');
        ok(L2.title === L.title && L2.ph === L.ph && L2.text.slice(0, 160) === L.text.slice(0, 160), 'A desktop 1366: the panel says the same words as the old build');
        await c2.close();
      }
      ok(!p.errs.length, 'A no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
    }
    // ------------------------------------------------------------------ B + C. Portuguese (stand-in translator)
    if (PART.includes('B') || PART.includes('C')) {
      const ctx = await ctxOf(b, { lang: 'pt' });
      const p = await open(ctx, null, 'pt');
      await p.waitForTimeout(4000);
      if (PART.includes('B')) {
        const w = await watch(p, 8000);
        ok(w.n <= 4, 'B home left alone for 8 s in Portuguese: ' + w.n + ' changes Google would restart on (' + JSON.stringify(w.top) + ')');
      }
      await viperBothrops(p);
      await p.waitForTimeout(2500);
      if (PART.includes('B')) {
        const w = await watch(p, 5000, '#sl-main, main, .sl-body');
        const hot = w.top.filter((x) => /#result-count|#tab-|#fbar|fbar-|tab-n/.test(x[0]));
        ok(!hot.length, 'B after the search: the result line, tabs and chips are not written again (' + JSON.stringify(w.top) + ')');
      }
      if (PART.includes('C')) {
        const s = await state(p);
        ok(/^69 espécies correspondentes/.test(s.count), 'C result line after the search, no refresh: "' + s.count + '"');
        ok(/^Lista de Espécies$/.test(s.tabs[0]) && /^Avistamentos/.test(s.tabs[1]) && /Quero ver/.test(s.tabs[2]) && /^Seguindo/.test(s.tabs[3]), 'C tabs: ' + s.tabs.join(' | '));
        const q = s.pills.find((x) => x.t.includes('Bothrops')), v = s.pills.find((x) => x.k === 'Family');
        ok(q && /^Pesquisar: Bothrops ×$/.test(q.t), 'C search chip "' + (q && q.t) + '" (the search words themselves are not translated)');
        ok(v && v.before === '"Família:"' && /^Víbora ×$/.test(v.t), 'C filter chip: CSS label ' + (v && v.before) + ', value "' + (v && v.t) + '" (as the Viper button says)');
        const css = await p.evaluate(() => window.SL_TX_PSEUDO ? window.SL_TX_PSEUDO() : '');
        ok(/data-k="Place"\]::before[^{]*\{ content: "Local:"/.test(css) && /data-k="Family"\]::before/.test(css), 'C "Place:" / "Family:" chip labels get the translated words too');
        ok(s.wish.length && s.wish.every((t) => /Quero ver/.test(t)), 'C cards\' "Want to see" -> "' + s.wish[0] + '"');
        ok(s.sci.length && s.sci.every((x) => x.no && /^[A-Z][a-z]+ [a-z-]+/.test(x.t)), 'C scientific names untouched and marked not to translate (' + s.sci.slice(0, 2).map((x) => x.t).join(', ') + ')');
        await p.evaluate(() => window.scrollTo(0, 0));
        await openLatest(p, 'click');
        await p.waitForTimeout(1500);
        const L = await panel(p);
        ok(L && L.title === 'Avistamentos recentes de cobras', 'C Latest title "' + (L && L.title) + '"');
        ok(L && /Mundialmente Perto de mim/.test(L.text) && /24 horas 7 dias 30 dias Personalizado Por Data de observação/.test(L.text) && !/Worldwide|Custom|Observed date/.test(L.text), 'C Latest buttons and By: ' + (L && L.text.slice(0, 140)));
        ok(L && L.ph === 'Ou pesquise um local…', 'C Latest placeholder "' + (L && L.ph) + '"');
        ok(L && (L.state === 'err' || /^Mostrando as mais recentes/.test(L.count)), 'C Latest status line "' + (L && L.count.slice(0, 70)) + '"');
        ok(L && L.sciNo, 'C Latest: scientific names in the list are marked not to translate');
        if (PART.includes('B')) {
          const w = await watch(p, 5000, '#lt-panel');
          ok(w.n === 0, 'B Latest panel left alone: not rewritten (' + JSON.stringify(w.top) + ')');
          await p.evaluate(() => document.querySelector('#lt-panel button[data-lt="time"][data-v="7d"], #lt-panel button[data-lt="time"]:nth-child(2)').click());
          await p.waitForFunction(() => window.SL_LATEST.state().state !== 'loading', null, { timeout: 40000 }).catch(() => {});
          await p.waitForTimeout(1500);
          const L2 = await panel(p);
          ok(/Mundialmente/.test(L2.text) && /Personalizado Por/.test(L2.text) && L2.title === 'Avistamentos recentes de cobras', 'B after changing the time, the controls are still in Portuguese (not drawn again in English)');
        }
      }
      ok(!p.errs.length, 'B/C no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
    }
    // ------------------------------------------------------------------ D. LAYOUT 360 / 390 / 412, en / pt / de  +  E. FOCUS
    if (PART.includes('D') || PART.includes('E')) {
      for (const w of [412, 390, 360]) {
        for (const lang of (PART.includes('D') ? ['en', 'pt', 'de'] : ['en'])) {
          if (!PART.includes('D') && w !== 412) continue;
          const ctx = await ctxOf(b, { w, lang: lang === 'en' ? null : lang });
          const p = await open(ctx, null, lang === 'en' ? null : lang);
          await openLatest(p, 'tap');
          const T = await timeRow(p), L = await panel(p);
          if (PART.includes('D')) ok(T && !T.bad.length && (lang === 'en' || !/Custom/.test(T.btn.join())), 'D ' + w + ' px ' + lang + ': ' + (T && T.btn.join(' | ')) + ' | ' + (T && T.by) + ' - ' + (T && T.bad.length ? T.bad.join('; ') : 'nothing overlaps or is cut'));
          if (PART.includes('E') && w === 412 && lang === 'en') {
            ok(L && /lt-h/.test(L.focus) && /^none/.test(L.outline), 'E tap to open: focus is on the title (for screen readers) with no box drawn (' + (L && L.focus) + ', outline ' + (L && L.outline) + ')');
            if (process.env.SHOT_DIR) await p.screenshot({ path: process.env.SHOT_DIR + '/test-412-en-latest.jpg', type: 'jpeg', quality: 70 });
          }
          ok(!p.errs.length, 'D ' + w + ' ' + lang + ': no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
          await ctx.close();
        }
      }
    }
    if (PART.includes('E')) {
      const ctx = await ctxOf(b);
      const p = await open(ctx);
      await openLatest(p, 'key');
      const L = await panel(p);
      ok(L && /lt-h/.test(L.focus) && /^solid 2px/.test(L.outline), 'E keyboard (Enter) to open: the title shows the focus ring (' + (L && L.outline) + ')');
      await p.mouse.click(5, 5); await p.evaluate(() => window.SL_LATEST.close()); await p.waitForTimeout(400);
      await p.click('#lt-toggle'); await p.waitForTimeout(1200);
      const L2 = await panel(p);
      ok(L2 && /lt-h/.test(L2.focus) && /^none/.test(L2.outline), 'E mouse click to open: no box (' + (L2 && L2.outline) + ')');
      await ctx.close();
    }
    // ------------------------------------------------------------------ R. the real Google Translate widget (optional)
    if (PART.includes('R')) {
      const ctx = await ctxOf(b, { lang: 'pt', real: true });
      const p = await open(ctx, null, 'pt');
      const loaded = await p.evaluate(() => /translated-/.test(document.documentElement.className));
      ok(loaded, 'R the real Google Translate widget loaded and switched the page to Portuguese');
      await p.waitForTimeout(6000);
      await viperBothrops(p);
      const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn).catch(() => false)) return (Date.now() - t0) / 1000; await p.waitForTimeout(250); } return -1; };
      const tc = await until(() => /espécies/.test(document.getElementById('result-count').textContent), 45000);
      const tw = await until(() => { const w = [...document.querySelectorAll('#grid .card .wish-off')].filter((c) => c.offsetParent).slice(0, 4); return w.length && !w.some((x) => /Want to see/.test(x.textContent)); }, 45000);
      if (tw < 0) console.log('   (cards now: ' + JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#grid .card .wish-off')].filter((c) => c.offsetParent).slice(0, 4).map((x) => x.textContent))) + ')');
      const s = await state(p);
      ok(tc >= 0, 'R real Google: result line in Portuguese after ' + tc.toFixed(1) + ' s, no refresh ("' + s.count + '")');
      ok(!/Species Checklist|Sightings|Want to see|Following/.test(s.tabs.join('|')), 'R real Google: tabs ' + s.tabs.join(' | '));
      ok(s.pills.some((x) => /^Pesquisar:/.test(x.t)), 'R real Google: chip ' + JSON.stringify(s.pills.map((x) => x.t)));
      ok(tw >= 0 && s.wish.length && !s.wish.some((t) => /Want to see/.test(t)), 'R real Google: cards say "' + s.wish[0] + '" (' + tw.toFixed(1) + ' s after the result line)');
      await openLatest(p, 'click');
      const tl = await until(() => { const P = document.getElementById('lt-panel'); return !/Latest snake sightings|Worldwide|Custom|Observed date|Showing the newest/.test(P.innerText) && !/Or search/.test(P.querySelector('#lt-place').placeholder); }, 45000);
      const L = await panel(p);
      ok(tl >= 0, 'R real Google: Latest panel in Portuguese after ' + tl.toFixed(1) + ' s (' + L.text.slice(0, 150) + ' | ' + L.ph + ')');
      await ctx.close();
    }
  } catch (e) { ok(false, 'test crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
