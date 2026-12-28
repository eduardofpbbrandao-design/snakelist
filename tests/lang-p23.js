// D23B language round (lang-p23, 23 Dec 2026) - docs/quality/lang-p23.md
// Eduardo: "A visitor should be able to switch from English to Portuguese, open a species, refresh the page, and continue browsing
// without anything breaking." His Portuguese visit ended on /species/jararaca-do-cerrado-paulensis-bothrops-paulensis (404).
//  A. persistence: the language picked in the menu is kept after a refresh, in a new tab, on species / family / genus / country /
//     About / All about snakes / 404 pages (each loads Google Translate for it), and never switched on without a choice (English)
//  B. translation (simulated: Google Translate's script is replaced by a stand-in that rewrites words on the page, "Cerrado
//     Lancehead" -> "Jararaca-do-cerrado", "pauloensis" -> "paulensis", the menu words...): the nav is translated, the scientific
//     names are not (translate="no"), and every species link (card name, card click, map box, See more info API) stays the real page
//     - even when a translator rewrites the scientific names too
//  C. 404 resolver: Eduardo's exact address lands on Bothrops pauloensis; old names / typos resolve; an unknown address stays a
//     real 404 (status 404, no redirect) with "Did you mean" suggestions; a non-species unknown address stays a plain 404
//  D. long labels: German-length labels stay inside the card's buttons with an end fade only when they don't fit (none in
//     English); right-to-left languages fade on the left
// Run: python3 build-site.py, then  PORT=9613 node tests/lang-p23.js  (it starts its own GitHub-Pages-like server on PORT:
// unknown addresses get 404.html with status 404, /x serves x.html). Google Translate itself is never contacted.
const path = require('path'), { spawn } = require('child_process');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const PORT = +(process.env.PORT || 9613);
const BASE = 'http://127.0.0.1:' + PORT + '/';
const PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const ID = 'bothrops-pauloensis', REAL = 'species/cerrado-lancehead-pauloensis-bothrops-pauloensis';

// a stand-in for translate.google.com/translate_a/element.js: a language list, and on a change it rewrites words in every text node
// outside translate="no" / .notranslate (as Google does), now and in whatever is added later
const FAKE_GT = `(function () {
  var DICT = [["Cerrado Lancehead", "Jararaca-do-cerrado"], ["pauloensis", "paulensis"], ["See more info", "Weitere Informationen anzeigen"],
    ["Open SnakeList", "Abrir SnakeList"], ["Species", "Especies"], ["Install", "Instalar"], ["About", "Sobre"], ["Mark Seen", "Als gesehen markieren"], ["Bookmarks", "Favoritos"], ["Near me", "Perto de mim"]];
  function skip(n) { for (var e = n.parentNode; e && e.nodeType === 1; e = e.parentNode) { if (e.getAttribute("translate") === "no" || e.classList.contains("notranslate") || /^(SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName)) return true; } return false; }
  function run(root, all) { var w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (n) { if (!all && skip(n)) return; var t = n.nodeValue, u = t; DICT.forEach(function (d) { u = u.split(d[0]).join(d[1]); }); if (u !== t) n.nodeValue = u; }); }
  window.__fakeGTRun = run;
  window.google = { translate: { TranslateElement: function (o, id) {
    var host = document.getElementById(id), sel = document.createElement("select"); sel.className = "goog-te-combo";
    ["", "pt", "de", "ar"].forEach(function (c) { var op = document.createElement("option"); op.value = c; op.textContent = c || "Select"; sel.appendChild(op); });
    host.appendChild(sel);
    sel.addEventListener("change", function () { window.__fakeGT = sel.value; document.documentElement.classList.add(sel.value === "ar" ? "translated-rtl" : "translated-ltr"); run();
      new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (a) { if (a.nodeType === 1) run(a); }); }); }).observe(document.body, { childList: true, subtree: true }); });
  } } };
  setTimeout(function () { (window.slGTInit || function () {})(); }, 50);
})();`;

async function ctxWith(b, opts, lang) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1366, height: 900 } }, opts || {}));
  const gt = { n: 0 };
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort()); // nothing else (registered first: the later route wins) from the network
  await ctx.route(/translate\.google(apis)?\.com|translate\.googleapis/, (r) => { if (/element\.js/.test(r.request().url())) { gt.n++; return r.fulfill({ contentType: 'text/javascript', body: FAKE_GT }); } return r.abort(); });
  await ctx.addInitScript(([skip, lang]) => {
    if (localStorage.getItem('t-init')) return; localStorage.setItem('t-init', '1');
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    if (lang) localStorage.setItem('sl-lang', lang);
  }, [SKIP, lang || null]);
  return { ctx, gt };
}
async function openApp(ctx) {
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(600);
  return { p, errs };
}
const translated = (p) => p.waitForFunction(() => /translated-/.test(document.documentElement.className), null, { timeout: 15000 }).then(() => true, () => false);

(async () => {
  const srv = spawn('python3', [path.join(__dirname, 'fixtures', 'ghpages-serve.py'), String(PORT), ROOT], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch();
  try {
    // ---------------- A + B: pick Portuguese in the menu ----------------
    const { ctx, gt } = await ctxWith(b);
    const { p, errs } = await openApp(ctx);
    ok(await p.evaluate(() => window.SL_LANG.code() === 'en' && !localStorage.getItem('sl-lang')), 'A0 a new visitor starts in English (no language switched on by itself)');
    ok(gt.n === 0, 'A0 English: Google Translate is not loaded (' + gt.n + ')');
    await p.evaluate(() => window.SL_LANG.open());
    await p.fill('.lang-menu input', 'Portugu');
    await p.click('.lang-menu li[data-c="pt"]');
    ok(await translated(p), 'B1 picking Portuguese translates the app (in place)');
    const st = await p.evaluate(() => ({ l: localStorage.getItem('sl-lang'), at: +localStorage.getItem('sl-lang-at'), c: document.cookie }));
    ok(st.l === 'pt' && st.at > 0 && /googtrans=\/en\/pt/.test(st.c), 'A1 the choice is saved: sl-lang=pt, sl-lang-at, googtrans cookie (' + JSON.stringify(st) + ')');
    ok(await p.evaluate(() => { const m = document.querySelector('.lang-menu .lang-def'); return !m || m.hidden || getComputedStyle(m).display === 'none'; }), 'A1 no separate "Make default" step any more (a pick is remembered)');
    // nav + names
    await p.evaluate((id) => { const s = document.getElementById('search'); s.value = 'pauloensis'; s.dispatchEvent(new Event('input')); }, ID);
    await p.waitForTimeout(900);
    const names = await p.evaluate((id) => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'); return c && { n: c.querySelector('.card-name').textContent, s: c.querySelector('.card-sci').textContent, tr: c.querySelector('.card-sci').getAttribute('translate') }; }, ID);
    ok(names && /Jararaca-do-cerrado/.test(names.n), 'B2 the common name is translated on the card (' + (names && names.n) + ')');
    ok(names && names.s.trim() === 'Bothrops pauloensis' && names.tr === 'no', 'B2 the scientific name is not (translate="no"): ' + (names && names.s));
    const nav = await p.evaluate(() => document.body.innerText.match(/Abrir SnakeList|Especies|Sobre/g) || []);
    ok(nav.length > 0, 'B2 nav/menu words are translated (simulated): ' + [...new Set(nav)].join(', '));
    // words drawn by CSS (::after) follow the translation too
    await p.waitForTimeout(2000);
    const pseudo = await p.evaluate(() => { window.SL_TX_PSEUDO(); const b = document.querySelector('#globe-bm'), n = document.querySelector('#nm-toggle');
      return { bm: b ? getComputedStyle(b, '::after').content : 'none', nm: n ? getComputedStyle(n, '::after').content : 'none' }; });
    ok(/Favoritos/.test(pseudo.bm) && /Perto de mim/.test(pseudo.nm), 'B2 the map toolbar words drawn with CSS are translated too: ' + JSON.stringify(pseudo));
    // every species link stays the real page
    const links = await p.evaluate((id) => ({ api: window.SL_SP_PAGE_URL(id) }), ID);
    ok(links.api.indexOf(REAL) === 0, 'B3 the map box / See more info address (SL_SP_PAGE_URL) is the real page: ' + links.api);
    // and even if a translator rewrites the scientific names too (a browser's own translator ignoring translate="no")
    await p.evaluate(() => window.__fakeGTRun(document.body, true));
    const links2 = await p.evaluate((id) => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'); return { api: window.SL_SP_PAGE_URL(id), sci: c.querySelector('.card-sci').textContent }; }, ID);
    ok(/paulensis/.test(links2.sci) && links2.api.indexOf(REAL) === 0, 'B3 with the scientific name rewritten too (' + links2.sci + ') the address is still ' + links2.api);
    // the card's name click (the handler that built Eduardo's address from the words on screen)
    await p.click('#grid .card[data-id="' + ID + '"] .card-name');
    await p.waitForURL(/species\//, { timeout: 20000 }).catch(() => {});
    ok(p.url().indexOf(REAL) > 0, 'B4 clicking the translated card name opens ' + p.url().replace(BASE, '/'));
    ok(await translated(p), 'A2 the species page opens in Portuguese');
    ok(await p.evaluate(() => [...document.querySelectorAll('.fg-hero i, h1 i, .sp-sci')].every((i) => i.closest('[translate=no]'))), 'B5 the species page\'s scientific names are translate="no"');
    await p.reload({ waitUntil: 'domcontentloaded' });
    ok(await translated(p), 'A3 after a refresh the species page is still Portuguese');
    for (const u of ['species/family/viperidae', 'species/genus/bothrops', 'species/country/brazil', 'about-snakelist.html', 'about-snakes/', 'install.html', 'privacy.html', 'species/no-such-snake-xyz']) {
      await p.goto(BASE + u, { waitUntil: 'domcontentloaded' });
      ok(await translated(p), 'A4 still Portuguese on /' + u);
    }
    // a new tab, the app again (sessionStorage is new there)
    const p2 = (await openApp(ctx)).p;
    ok(await p2.evaluate(() => window.SL_LANG.code() === 'pt'), 'A5 a new tab opens SnakeList in Portuguese');
    ok(await translated(p2), 'A5 ... and translated');
    // long labels (D): German-length See more info on a 360 phone width
    await p2.setViewportSize({ width: 360, height: 740 });
    await p2.evaluate(() => { const s = document.getElementById('search'); s.value = 'Bothrops'; s.dispatchEvent(new Event('input')); });
    await p2.waitForTimeout(1200);
    await p2.evaluate(() => window.SL_FIT_LABELS());
    const fitDe = await p2.evaluate(() => [...document.querySelectorAll('#grid .card-bottom .map-btn')].filter((b) => b.offsetWidth).slice(0, 6).map((b) => {
      const r = b.getBoundingClientRect(), t = b.querySelector('.sl-ll-t'), td = b.parentNode.querySelector('.td-card-btn');
      const tr = t && t.getBoundingClientRect(), dr = td && td.getBoundingClientRect();
      return { txt: b.textContent.trim(), inside: b.scrollWidth <= b.clientWidth + 1, fade: !!(t && t.classList.contains('sl-ll-fade')), mask: t ? getComputedStyle(t).maskImage || getComputedStyle(t).webkitMaskImage : '',
        noOverlap: !dr || !tr || tr.right <= dr.left + 1 || tr.left >= dr.right - 1 };
    }));
    ok(fitDe.length > 0 && fitDe.every((x) => x.inside && x.noOverlap), 'D1 the long label stays inside its button, never over the 3D button (' + fitDe.length + ' cards)');
    // D25-QA-02 (qa-p25): in a translated page a long label now takes a second line inside its button instead of fading at the end;
    // the fade is only left for a label that would need more than two lines (none of these). tests/qa-p25.js B checks the words fit.
    ok(fitDe.every((x) => !x.fade || /to right|90deg/.test(x.mask)), 'D1 ... and a fade, where one is still needed, is at the end: ' + JSON.stringify(fitDe[0]));
    await p2.evaluate(() => { document.documentElement.classList.remove('translated-ltr'); document.documentElement.classList.add('translated-rtl'); });
    const rtlMask = await p2.evaluate(() => { const t = document.querySelector('#grid .sl-ll-fade'); return t ? getComputedStyle(t).maskImage || getComputedStyle(t).webkitMaskImage : ''; });
    ok(!rtlMask || /to left|270deg/.test(rtlMask), 'D2 right-to-left: a fade, where one is still needed, is on the left (' + rtlMask.slice(0, 60) + ')');
    await p2.screenshot({ path: '/tmp/lang-p23-fit.jpg', type: 'jpeg', quality: 70 }).catch(() => {});
    // back to English (an explicit choice) - and that is kept too
    await p2.evaluate(() => window.SL_LANG.open());
    await p2.click('.lang-menu li[data-c="en"]');
    ok(await p2.evaluate(() => !localStorage.getItem('sl-lang') && !/googtrans=\/en\//.test(document.cookie)), 'A6 back to English: no language kept, cookie gone');
    ok(errs.length === 0, 'no page errors in the app (' + errs.join(' | ') + ')');
    await ctx.close();

    // ---------------- D3: English has no fade anywhere ----------------
    const e = await ctxWith(b, { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    const pe = (await openApp(e.ctx)).p;
    await pe.evaluate(() => window.SL_FIT_LABELS());
    ok(await pe.evaluate(() => document.querySelectorAll('.sl-ll-fade').length === 0), 'D3 English at 360px: no label fades (they fit)');
    ok(e.gt.n === 0, 'D3 English: Google Translate never loaded');
    // a species page in English: nothing loaded either
    await pe.goto(BASE + REAL, { waitUntil: 'domcontentloaded' }); await pe.waitForTimeout(1200);
    ok(e.gt.n === 0 && !(await pe.evaluate(() => document.documentElement.hasAttribute('data-sl-lang'))), 'A7 English species page: no translation started');
    await e.ctx.close();

    // ---------------- E: routes keep the language (direct links + reload) ----------------
    const R = await ctxWith(b, null, 'pt');
    for (const q of ['?tab=map', '?tab=sightings&sj=nothing-here', '?tab=updates', '?fam=Viperidae', '?q=Bothrops', '?sp=' + ID, '?vs=' + ID, '#plus']) {
      const pr = await R.ctx.newPage(); const errsR = []; pr.on('pageerror', (e) => errsR.push(String(e).slice(0, 120)));
      await pr.goto(BASE + PAGE + q, { waitUntil: 'domcontentloaded', timeout: 120000 });
      const t1 = await translated(pr);
      await pr.waitForTimeout(800);
      await pr.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
      const t2 = await translated(pr);
      const code = await pr.evaluate(() => window.SL_LANG && window.SL_LANG.code());
      ok(t1 && t2 && code === 'pt', 'E ' + q + ': Portuguese on the direct link and after a reload (' + code + ')' + (errsR.length ? ' errors: ' + errsR.join(' | ') : ''));
      await pr.close();
    }
    await R.ctx.close();

    // ---------------- C: the 404 resolver ----------------
    const c = await ctxWith(b);
    const pc = await c.ctx.newPage();
    const cases = [
      ['species/jararaca-do-cerrado-paulensis-bothrops-paulensis', REAL, 'Eduardo\'s translated address'],
      ['species/jararaca-do-cerrado-paulensis-bothrops-paulensis.html', REAL, '... with .html'],
      ['species/Bothrops-Pauloensis/', REAL, 'capitals and a slash'],
      ['species/cerrado-lancehead-bothrops-pauloensi', REAL, 'a typo in the epithet'],
      ['species/zamenophis-australis', 'species/slaty-grey-snake-stegonotus-australis', 'an older name (synonym) with no page of its own'],
      ['species/old-name-lydodon-keyensis', 'species/kei-island-groundsnake-stegonotus-keyensis', 'another older name, after other words'],
    ];
    for (const [from, to, what] of cases) {
      const r = await pc.goto(BASE + from, { waitUntil: 'domcontentloaded' });
      ok(r.status() === 404, 'C status 404 first for ' + what);
      await pc.waitForURL((u) => u.pathname.replace(/\.html$/, '') === '/' + to, { timeout: 10000 }).catch(() => {});
      ok(new URL(pc.url()).pathname.replace(/\.html$/, '') === '/' + to, 'C ' + what + ' /' + from + ' -> ' + new URL(pc.url()).pathname);
    }
    let r = await pc.goto(BASE + 'species/bothrops-zzqqxx', { waitUntil: 'domcontentloaded' });
    await pc.waitForTimeout(1500);
    const dym = await pc.evaluate(() => ({ url: location.pathname, shown: !document.getElementById('nf-dym').hidden, items: [...document.querySelectorAll('#nf-dym-list a')].map((a) => a.getAttribute('href')), h1: document.querySelector('h1').textContent }));
    ok(r.status() === 404 && dym.url === '/species/bothrops-zzqqxx', 'C an unknown species address stays a real 404 (status ' + r.status() + ', no redirect)');
    ok(dym.shown && dym.items.length === 3 && dym.items.every((h) => /bothrops/.test(h)), 'C ... with 3 "Did you mean" Bothrops suggestions: ' + dym.items.join(' '));
    r = await pc.goto(BASE + 'no/such/page', { waitUntil: 'domcontentloaded' });
    await pc.waitForTimeout(800);
    ok(r.status() === 404 && new URL(pc.url()).pathname === '/no/such/page' && await pc.evaluate(() => document.getElementById('nf-dym').hidden), 'C a non-species unknown address: a plain 404 (never sent to the home page)');
    await c.ctx.close();
  } finally {
    await b.close(); srv.kill();
  }
  console.log(`\n${passes} passed, ${fails} failed`);
})().catch((e) => { console.error(e); process.exit(1); });
