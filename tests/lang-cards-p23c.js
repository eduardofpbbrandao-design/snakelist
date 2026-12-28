// D23B language round, part c (lang-cards-p23c, 24 Dec 2026) - docs/quality/lang-cards-p23c.md
// Measured live on snakelist.com (real Google Translate widget, Portuguese): after a search ("Bothrops"), a filter or "Show more"
// the cards that came out kept their English names for good (even 3 minutes later, with the page quiet), while their tags and
// buttons were translated.
// Root cause (read in Google's element.js / el_main.js, "legacy" mode, and confirmed in the live page): Google walks the whole
// page, hidden parts too. Every text node it reads is marked as taken (an expando "_gt_<random>" = 1) at once, but the batch it
// goes into is sent for translation only when one of its elements comes on screen. A hidden card's name is read and marked; its
// batch never goes; and Google never reads a marked node again. A card brought out by a search keeps that same name element
// and text node (only its tags and buttons are new), so its name stayed English. ~1,900-2,700 hidden names were marked at load.
// Fix (snakelist-synced.html, light cards, gtSync/gtMask): in a translated language, cards that are not shown (and light cards)
// carry translate="no", so Google reads and marks nothing in them; the attribute goes as the card is shown (made whole).
// This test:
//  A. ENGLISH: nothing changes - no card gets translate="no", names and "Want to see" are English after a search
//  S. STAND-IN GOOGLE that behaves like the real one (marks every text node it reads, translates only what is on the page,
//     never reads a marked node again; it ignores change batches on elements whose class has "translate" or starts "goog-"):
//     S1 at load no hidden card can be read (translate="no"), the shown cards can
//     S2 search "Bothrops": the cards' names and "Want to see" are translated within a few seconds; scientific names untouched
//     S3 the Viper chip, S4 "Show more" + scrolling, S5 a sort, S6 a language picked later (English first, then Portuguese)
//  R. (REAL=1) the real Google widget, desktop 1366 and phone 412: after the search, the Viper chip and Show more + scroll,
//     the cards on screen get Portuguese names and "Quer ver" within DEADLINE s (default 30); scientific names unchanged
// Run: python3 build-site.py, serve the worktree (node tools/perf/ghserve.js 9662 .), then
//      PORT=9662 node tests/lang-cards-p23c.js           (PART=AS by default; REAL=1 adds R; SHOT_DIR=<dir> saves R screenshots)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9662), PAGE = process.env.PAGE || 'index.html';
const BASE = process.env.BASE || 'http://127.0.0.1:' + PORT + '/';
const PART = process.env.PART || 'AS' + (process.env.REAL ? 'R' : '');
const DEADLINE = +(process.env.DEADLINE || 30) * 1000, FAKE_DEADLINE = 8000;
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

// A stand-in for Google's element.js, modelling what the real one does (nothing goes to Google):
//  - a pass walks the page; a translate="no" / .notranslate / .skiptranslate subtree is not read
//  - every text node read is MARKED (like Google's "_gt_" expando); a marked node is never read again
//  - a node that is laid out is translated (wrapped in <font><font>, as Google does); a hidden one (display:none) is put off to
//    a later batch of hidden text, which waits for the screen and is never sent - it stays English and marked
//    (the real widget walks hidden nodes after the visible ones, in their own batches)
//  - any change starts a new pass, except a batch of changes in which an element's class has "translate" or starts "goog-"
const FAKE_GT = `(function () {
  var DICT = [["Lancehead", "Jararaca"], ["Lance-headed", "Cabeça-de-lança"], ["Pit Viper", "Víbora-de-fosseta"], ["Pitviper", "Víbora-de-fosseta"],
    ["Viper", "Víbora"], ["Adder", "Víbora"], ["Want to see", "Quero ver"], ["Mark Seen", "Marcar como visto"], ["See more info", "Ver mais"],
    ["Venomous", "Venenosa"], ["South America", "América do Sul"], ["Snake", "Cobra"], ["species match", "espécies correspondentes"]];
  var RX = DICT.map(function (d) { return [new RegExp("(^|[^\\\\w])" + d[0] + "(?![\\\\w])", "g"), "$1" + d[1]]; });
  var on = false, busy = false, t = 0, mo = null;
  window.__gtStats = { passes: 0, marked: 0, translated: 0, hiddenMarked: 0, gridHiddenMarked: 0 };
  function tr(s) { var u = s; RX.forEach(function (r) { u = u.replace(r[0], r[1]); }); return u; }
  function closed(e) { return e.getAttribute("translate") === "no" || e.classList.contains("notranslate") || e.classList.contains("skiptranslate") || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|SELECT|OPTION|svg)$/i.test(e.tagName); }
  function pass() {
    t = 0; if (!on) return; busy = true; window.__gtStats.passes++;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      if (n.nodeType === 1) return (n.__gtm || closed(n)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      return (!n.__gtm && /[A-Za-z]{2}/.test(n.nodeValue)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
    var list = [], n; while ((n = w.nextNode())) list.push(n);
    list.forEach(function (n) {
      n.__gtm = 1; window.__gtStats.marked++;
      var p = n.parentElement; if (!p) return;
      // hidden (display:none here or above): read and marked, put in a batch of hidden text that never goes - English for good
      var cd = p.closest("#grid .card");
      if (!p.getClientRects().length) { window.__gtStats.hiddenMarked++; if (cd && !cd.getClientRects().length) window.__gtStats.gridHiddenMarked++; return; }
      var f1 = document.createElement("font"), f2 = document.createElement("font"); f1.__gtm = f2.__gtm = 1;
      f1.style.verticalAlign = f2.style.verticalAlign = "inherit"; f2.textContent = tr(n.nodeValue); f1.appendChild(f2);
      p.replaceChild(f1, n); window.__gtStats.translated++;
    });
    if (mo) mo.takeRecords(); busy = false;
  }
  function soon() { if (!t) t = setTimeout(pass, 120); }
  window.google = { translate: { TranslateElement: function (o, id) {
    var host = document.getElementById(id), sel = document.createElement("select"); sel.className = "goog-te-combo";
    ["", "en", "pt"].forEach(function (c) { var op = document.createElement("option"); op.value = c; op.textContent = c || "Select"; sel.appendChild(op); });
    host.appendChild(sel);
    sel.addEventListener("change", function () {
      if (sel.value !== "pt") return;
      on = true; document.documentElement.classList.add("translated-ltr");
      mo = new MutationObserver(function (ms) {
        if (busy) return;
        for (var i = 0; i < ms.length; i++) { var c = ms[i].target && ms[i].target.className; if (typeof c === "string" && (c.indexOf("translate") >= 0 || c.indexOf("goog-") === 0)) return; }
        soon();
      });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
      setTimeout(pass, 300); // (Google's first pass starts a moment after the language is set)
    });
  } } };
  setTimeout(function () { (window.slGTInit || function () {})(); }, 50);
})();`;

async function ctxOf(b, o) {
  o = o || {};
  const phone = o.w && o.w < 700;
  const ctx = await b.newContext(Object.assign({ viewport: { width: o.w || 1366, height: phone ? 860 : 900 }, locale: 'en-GB' }, phone ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}));
  if (!o.real) {
    await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => /translate\.google/.test(r.request().url()) ? r.fallback() : r.abort());
    await ctx.route(/translate\.google(apis)?\.com|translate\.googleapis/, (r) => /element\.js/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', body: FAKE_GT }) : r.abort());
  }
  await ctx.addInitScript(([skip, lang]) => {
    if (localStorage.getItem('t-init')) return; localStorage.setItem('t-init', '1');
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (lang) { localStorage.setItem('sl-lang', lang); localStorage.setItem('sl-lang-at', String(Date.now())); }
  }, [SKIP, o.lang || null]);
  return ctx;
}
async function open(ctx, lang) {
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e).slice(0, 200)));
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  if (lang) p.gtLoaded = await p.waitForFunction(() => /translated-/.test(document.documentElement.className), null, { timeout: 40000 }).then(() => true, () => false);
  await p.waitForTimeout(1500);
  return p;
}
// the cards on screen (or all laid-out cards): is the name / "Want to see" still English, is the scientific name intact
const cardsNow = (p, all) => p.evaluate((all) => [...document.querySelectorAll('#grid .card')].filter((c) => {
  if (!c.getClientRects().length || !c.querySelector('.card-top')) return false;
  if (all) return true; const r = c.getBoundingClientRect(); return r.bottom > 40 && r.top < innerHeight - 40;
}).map((c) => {
  const n = c.querySelector('.card-name'), w = c.querySelector('.wish-off'), s = c.querySelector('.card-sci');
  const isSci = n.classList.contains('is-sci');
  return { id: c.dataset.id, name: n.textContent.trim(), isSci, nameEn: !isSci && !n.querySelector('font') && n.textContent.trim() === (c.dataset.name || '').trim(),
    wish: w ? w.textContent.trim() : '', wishEn: !!w && /Want to see/.test(w.textContent), tn: c.getAttribute('translate'),
    sci: s ? s.textContent.trim() : '', sciOk: !s || s.classList.contains('no-common') || (!s.querySelector('font') && !!s.closest('[translate="no"], .notranslate') && /^[A-Z][a-z]+ [a-z-]+/.test(s.textContent.trim())),
    sciNameOk: !isSci || (!n.querySelector('font') && /^[A-Z][a-z]+ [a-z-]+/.test(n.textContent.trim())) };
}), !!all);
// (the time is counted from the action: the last letter typed, the chip clicked, Show more clicked - p.t0)
async function untilTranslated(p, ms, all) {
  const t0 = p.t0 || Date.now(); let s = [];
  while (Date.now() - t0 < ms) { s = await cardsNow(p, all); if (s.length && !s.some((x) => x.nameEn || x.wishEn)) return { t: (Date.now() - t0) / 1000, s }; await p.waitForTimeout(250); }
  p.t0 = 0; return { t: -1, s };
}
const left = (s) => s.filter((x) => x.nameEn || x.wishEn).slice(0, 3).map((x) => x.name + (x.wishEn ? ' (' + x.wish + ')' : '')).join(', ');
async function search(p, q) {
  await p.evaluate(() => { const s = document.getElementById('search'); s.scrollIntoView({ block: 'center' }); s.focus(); });
  await p.keyboard.type(q, { delay: 25 }); p.t0 = Date.now();
  await p.waitForFunction((q) => (window.SL_SHOWN_IDS || []).length && window.SL_SHOWN_IDS.slice(0, 5).some((i) => i.indexOf(q.toLowerCase()) === 0), q, { timeout: 15000 }).catch(() => {});
  await p.evaluate(() => document.getElementById('grid').scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(150);
}
async function clearSearch(p) {
  await p.evaluate(() => { const s = document.getElementById('search'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(600);
}
async function viper(p) {
  await p.evaluate(() => document.querySelector('#type-chips .chip[data-type="Viper"]').click()); p.t0 = Date.now();
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('grid').scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(150);
}
// tap "Want to see" on the first card on screen: its "★ Want to see" label (hidden until then) must be in Portuguese
async function wishOne(p, ms) {
  const id = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].find((c) => c.getClientRects().length && c.querySelector('.card-top') && c.getBoundingClientRect().top > 60 && !c.classList.contains('wish')); if (!c) return null; c.querySelector('.wish-btn').click(); return c.dataset.id; });
  const t0 = Date.now(); let on = '';
  while (Date.now() - t0 < ms) { on = await p.evaluate((id) => { const e = document.querySelector('#grid .card[data-id="' + id + '"] .wish-on'); return e && e.closest('.card.wish') && e.getClientRects().length && e.getBoundingClientRect().width > 2 ? e.textContent.trim() : ''; }, id); if (on && !/Want to see/.test(on)) break; await p.waitForTimeout(250); }
  await p.evaluate((id) => document.querySelector('#grid .card[data-id="' + id + '"] .wish-btn').click(), id); // (and back)
  return { ok: !!on && !/Want to see/.test(on), on, t: (Date.now() - t0) / 1000 };
}
async function showMore(p) {
  await p.evaluate(() => document.getElementById('more-btn').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('more-btn').click()); p.t0 = Date.now();
  await p.waitForTimeout(300);
  await p.mouse.wheel(0, 900); await p.waitForTimeout(500);
}

(async () => {
  const b = await chromium.launch();
  try {
    // ------------------------------------------------------------------ A. ENGLISH unchanged
    if (PART.includes('A')) {
      const ctx = await ctxOf(b);
      const p = await open(ctx);
      const tn = await p.evaluate(() => document.querySelectorAll('#grid .card[translate]').length);
      ok(tn === 0, 'A English: no card carries translate="no" (' + tn + ')');
      await search(p, 'Bothrops');
      const s = await cardsNow(p, true);
      ok(s.length >= 8 && s.every((x) => !x.tn) && s.filter((x) => !x.isSci).every((x) => x.nameEn) && s.every((x) => x.wish === '☆ Want to see'), 'A English after the search: ' + s.length + ' cards, names and "Want to see" in English (' + s.slice(0, 2).map((x) => x.name).join(', ') + ')');
      ok((await p.evaluate(() => document.querySelectorAll('#grid .card[translate]').length)) === 0, 'A English after the search: still no translate="no" on any card');
      ok(!p.errs.length, 'A no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
    }
    // ------------------------------------------------------------------ S. stand-in Google (Portuguese)
    if (PART.includes('S')) {
      const ctx = await ctxOf(b, { lang: 'pt' });
      const p = await open(ctx, 'pt');
      await p.waitForTimeout(1500);
      const L = await p.evaluate(() => { const all = [...document.querySelectorAll('#grid .card')]; const hid = all.filter((c) => !c.getClientRects().length);
        return { hidden: hid.length, open: hid.filter((c) => !c.closest('[translate="no"]')).length, shownClosed: all.filter((c) => c.getClientRects().length && c.querySelector('.card-top') && c.getAttribute('translate') === 'no').length, st: window.__gtStats }; });
      ok(L.hidden > 4000 && L.open === 0 && L.st.gridHiddenMarked === 0, 'S1 load: none of the ' + L.hidden + ' hidden cards can be read by Google (' + L.open + ' open; hidden card text read and marked: ' + L.st.gridHiddenMarked + ')');
      ok(L.shownClosed === 0, 'S1 load: the shown (whole) cards are open to Google (' + L.shownClosed + ' closed)');
      const s0 = await untilTranslated(p, FAKE_DEADLINE, true);
      ok(s0.t >= 0, 'S1 load: the shown cards are translated (' + s0.s.length + ' cards, ' + s0.t + ' s) ' + left(s0.s));
      await search(p, 'Bothrops');
      const s2 = await untilTranslated(p, FAKE_DEADLINE, true);
      ok(s2.t >= 0 && s2.s.length >= 40, 'S2 search "Bothrops": all ' + s2.s.length + ' cards shown get Portuguese names and "Quero ver" (' + s2.t + ' s) ' + left(s2.s) + ' e.g. ' + s2.s.filter((x) => !x.isSci).slice(0, 2).map((x) => x.name + ' | ' + x.wish).join(' / '));
      ok(s2.s.length && s2.s.every((x) => x.sciOk && x.sciNameOk), 'S2 scientific names untouched and not translatable (' + s2.s.slice(0, 3).map((x) => x.sci).join(', ') + ')');
      ok(s2.s.every((x) => !x.tn), 'S2 no shown card is closed to Google');
      const w2 = await wishOne(p, FAKE_DEADLINE);
      ok(w2.ok, 'S2 "Want to see" tapped on a card: its star label reads "' + w2.on + '" (' + w2.t + ' s)');
      await clearSearch(p); await viper(p);
      const s3 = await untilTranslated(p, FAKE_DEADLINE);
      ok(s3.t >= 0 && s3.s.length >= 4, 'S3 Viper chip: the ' + s3.s.length + ' cards on screen are translated (' + s3.t + ' s) ' + left(s3.s));
      await showMore(p);
      const s4 = await untilTranslated(p, FAKE_DEADLINE);
      ok(s4.t >= 0 && s4.s.length >= 4, 'S4 Show more + scroll: the ' + s4.s.length + ' cards on screen are translated (' + s4.t + ' s) ' + left(s4.s));
      await p.mouse.wheel(0, 2600); p.t0 = Date.now(); await p.waitForTimeout(600);
      const s4b = await untilTranslated(p, FAKE_DEADLINE);
      ok(s4b.t >= 0 && s4b.s.length >= 4, 'S4 scrolled further: the ' + s4b.s.length + ' cards on screen are translated (' + s4b.t + ' s) ' + left(s4b.s));
      await p.evaluate(() => { window.SL_SET_SORT && window.SL_SET_SORT('name-za'); document.getElementById('grid').scrollIntoView({ block: 'start' }); }); p.t0 = Date.now();
      await p.waitForTimeout(500);
      const s5 = await untilTranslated(p, FAKE_DEADLINE);
      ok(s5.t >= 0 && s5.s.length >= 4, 'S5 sort Z-A: the ' + s5.s.length + ' cards on screen are translated (' + s5.t + ' s) ' + left(s5.s));
      const st = await p.evaluate(() => window.__gtStats);
      ok(st.gridHiddenMarked < 50, 'S hidden card text Google read and marked (lost for good) in the whole session: ' + st.gridHiddenMarked + ' (old build: thousands)');
      ok(!p.errs.length, 'S no page errors (' + p.errs.slice(0, 2).join(' | ') + ')');
      await ctx.close();
      // S6: English first, Portuguese picked from the language menu (no reload), then a search
      const c6 = await ctxOf(b);
      const p6 = await open(c6);
      await p6.evaluate(() => document.getElementById('lang-btn').click());
      await p6.waitForTimeout(300);
      await p6.evaluate(() => document.querySelector('.lang-menu [data-c="pt"]').click());
      const on6 = await p6.waitForFunction(() => /translated-/.test(document.documentElement.className), null, { timeout: 20000 }).then(() => true, () => false);
      await p6.waitForTimeout(1200);
      const open6 = await p6.evaluate(() => [...document.querySelectorAll('#grid .card')].filter((c) => !c.getClientRects().length && !c.closest('[translate="no"]')).length);
      ok(on6 && open6 === 0, 'S6 Portuguese picked later: the hidden cards are closed to Google (' + open6 + ' open)');
      await search(p6, 'Bothrops');
      const s6 = await untilTranslated(p6, FAKE_DEADLINE, true);
      ok(s6.t >= 0 && s6.s.length >= 40, 'S6 then search "Bothrops": all ' + s6.s.length + ' cards translated (' + s6.t + ' s) ' + left(s6.s));
      ok(!p6.errs.length, 'S6 no page errors (' + p6.errs.slice(0, 2).join(' | ') + ')');
      await c6.close();
    }
    // ------------------------------------------------------------------ R. the real Google Translate widget
    if (PART.includes('R')) {
      for (const w of (process.env.WIDTHS || '1366,412').split(',').map(Number)) {
        const tag = 'R ' + (w < 700 ? 'phone ' : 'desktop ') + w + ':';
        const ctx = await ctxOf(b, { lang: 'pt', real: true, w });
        const p = await open(ctx, 'pt');
        ok(p.gtLoaded, tag + ' the real Google Translate widget loaded and switched the page to Portuguese');
        if (!p.gtLoaded) { await ctx.close(); continue; }
        await p.waitForTimeout(6000);
        await search(p, 'Bothrops');
        // (SHOT_DIR: a picture SHOT_AT s after the last letter typed, the same moment for every build)
        const shotAt = +(process.env.SHOT_AT || 10) * 1000, t0 = p.t0;
        const shot = process.env.SHOT_DIR ? (async () => { await p.waitForTimeout(Math.max(0, t0 + shotAt - Date.now()));
          await p.screenshot({ path: process.env.SHOT_DIR + '/' + (process.env.SHOT_TAG || 'after') + '-' + (w < 700 ? 'phone-412' : 'desktop-1366') + '-pt-search-' + (shotAt / 1000) + 's.jpg', type: 'jpeg', quality: 72 }); })() : null;
        const r1 = await untilTranslated(p, DEADLINE);
        if (shot) await shot;
        ok(r1.t >= 0, tag + ' search "Bothrops": the ' + r1.s.length + ' cards on screen have Portuguese names and "Quer ver" after ' + r1.t.toFixed(1) + ' s ' + left(r1.s) + ' e.g. ' + r1.s.filter((x) => !x.isSci).slice(0, 2).map((x) => x.name + ' | ' + x.wish).join(' / '));
        ok(r1.s.length && r1.s.every((x) => x.sciOk && x.sciNameOk), tag + ' scientific names unchanged (' + r1.s.slice(0, 3).map((x) => x.sci).join(', ') + ')');
        const w1 = await wishOne(p, DEADLINE);
        ok(w1.ok, tag + ' "Want to see" tapped on a card: its star label reads "' + w1.on + '" after ' + w1.t.toFixed(1) + ' s');
        await p.mouse.wheel(0, w < 700 ? 1400 : 900); p.t0 = Date.now(); await p.waitForTimeout(400);
        const r1b = await untilTranslated(p, DEADLINE);
        ok(r1b.t >= 0, tag + ' scrolled down the results: ' + r1b.s.length + ' cards on screen translated after ' + r1b.t.toFixed(1) + ' s ' + left(r1b.s));
        await clearSearch(p); await viper(p);
        const r2 = await untilTranslated(p, DEADLINE);
        ok(r2.t >= 0, tag + ' Viper chip: the ' + r2.s.length + ' cards on screen translated after ' + r2.t.toFixed(1) + ' s ' + left(r2.s));
        await showMore(p);
        const r3 = await untilTranslated(p, DEADLINE);
        ok(r3.t >= 0 && r3.s.every((x) => x.sciOk && x.sciNameOk), tag + ' Show more + scroll: the ' + r3.s.length + ' cards on screen translated after ' + r3.t.toFixed(1) + ' s, scientific names unchanged ' + left(r3.s));
        await ctx.close();
      }
    }
  } catch (e) { ok(false, 'test crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
