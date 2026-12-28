// perf-p25 (25 Dec 2026, owner brief docs/requests/2026-12-25/10-mobile-map-scroll-and-qa-overhaul.md section 14) -
// docs/quality/perf-p25.md. Phone 390x844, returning visitor; outside sites blocked except a stand-in for iNaturalist.
//  A. CARD PHOTOS FOUND LATER: the background look-up of card photos (one snake every ~2 s, up to 500) puts each photo found on
//     its own card (a custom property) - it no longer rewrites the whole card-photo style sheet, which restyled every card each
//     time (0.3-1.5 s of a 4x-slowed phone per photo found). The photo is on the card; the style sheet is untouched.
//  B. IDLE PAGE: nothing searches the whole page several times a second for ".sl-root.intro-on" (the opening's flag - now
//     remembered: window.SL_INTRO_ON) or for ".sl-ny-ten" (the New Year preview's 10...1, events/countdown.js - only looked for
//     when the events preview is on), and the opening's flag still reads right.
//  C. the page works: every card, no page errors.
//  D. DATA SAVER / SLOW CONNECTION: the background crawl (two iNaturalist requests per snake, up to 1,000 a visit) does not run on Data
//     Saver or a 2G/3G connection - sitting at the top of the page for 20 s asks iNaturalist nothing (it asked ~2 a second).
// Run: python3 build-site.py; node tools/perf/ghserve.js 9904 .; PORT=9904 node tests/perf-p25.js      (PART=ABC)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = +(process.env.PORT || 9904), PAGE = process.env.PAGE || 'index.html';
const BASE = process.env.BASE || 'http://127.0.0.1:' + PORT + '/';
const PART = process.env.PART || 'ABCD';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const CARDS = (fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/<div class="card[ "][^>]*data-id="/g) || []).length;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  const host = new URL(BASE).host;
  let inat = 0, taxId = 5000;
  await p.route((u) => new URL(u.href || u).host !== host, (r) => {
    const u = new URL(r.request().url());
    if (u.host !== 'api.inaturalist.org') return r.abort();
    inat++;
    // a stand-in for iNaturalist: every snake has a taxon and one CC BY sighting marked alive, with a photo on this server
    if (/\/v1\/taxa/.test(u.pathname)) { const q = u.searchParams.get('q') || ''; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: [{ id: ++taxId, name: q, rank: 'species' }] }) }); }
    if (/\/v1\/observations/.test(u.pathname)) { const t = +u.searchParams.get('taxon_id') || 1; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: [{ id: 900000 + t, uri: 'https://www.inaturalist.org/observations/' + (900000 + t), user: { login: 'tester' }, taxon: { id: t, rank: 'species' },
      photos: [{ id: 700000 + t, url: BASE + 'favicon.svg?t=' + t + '/square.jpg', license_code: 'cc-by', attribution: '(c) tester, some rights reserved (CC BY)' }] }] }) }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"results":[]}' });
  });
  await p.addInitScript((skip) => {
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    // count whole-page searches for the two selectors (B)
    window.__q = { intro: 0, nyten: 0 };
    const QS = Document.prototype.querySelector;
    Document.prototype.querySelector = function (s) { if (s === '.sl-root.intro-on') __q.intro++; else if (s === '.sl-ny-ten') __q.nyten++; return QS.call(this, s); };
  }, SKIP);
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 240000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000 });
  const sheet = () => p.evaluate(() => { const s = [...document.querySelectorAll('style')].find((x) => /\.card\[data-id="[^"]+"\]::before\{content:"";cursor:zoom-in/.test(x.textContent)); return s ? { len: s.textContent.length, rules: (s.textContent.match(/\.card\[data-id=/g) || []).length } : null; });
  if (PART.includes('A')) {
    const s0 = await sheet();
    // the background look-up starts 6 s after the opening, then one snake every ~2.2 s
    let got = null; const t0 = Date.now();
    while (Date.now() - t0 < 60000) {
      await p.waitForTimeout(2000);
      got = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].find((c) => /favicon\.svg\?t=/.test(c.style.getPropertyValue('--xp'))); return c ? { id: c.dataset.id, xp: c.hasAttribute('data-xp'), bg: getComputedStyle(c, '::before').backgroundImage.slice(0, 80) } : null; });
      if (got) break;
    }
    await p.waitForTimeout(5000);   // (a couple more found)
    const s1 = await sheet();
    const n = await p.evaluate(() => [...document.querySelectorAll('#grid .card[data-xp]')].length);
    ok(inat > 0, `A: the background look-up asked (the stand-in) iNaturalist ${inat} times`);
    ok(!!got && got.xp && /favicon\.svg\?t=/.test(got.bg), `A: a photo found later is on its card (${got ? 'card ' + got.id + ', ::before ' + got.bg : 'none found in 60 s'}); ${n} card(s) so far`);
    ok(!!s0 && !!s1 && s0.len === s1.len && s0.rules === s1.rules, `A: the card-photo style sheet was not rewritten while photos were found (${s0 && s0.rules} rules, ${s0 && s0.len} -> ${s1 && s1.len} characters)`);
  }
  if (PART.includes('B')) {
    await p.evaluate(() => { __q.intro = 0; __q.nyten = 0; });
    await p.waitForTimeout(6000);
    const q = await p.evaluate(() => { const n = { intro: __q.intro, nyten: __q.nyten }; return Object.assign(n, { flag: window.SL_INTRO_ON ? SL_INTRO_ON() : null, real: !!document.querySelector('.sl-root.intro-on') }); });   // (counted before this check's own search)
    ok(q.intro === 0, `B: in 6 s idle, ".sl-root.intro-on" searched for ${q.intro} times (was several a second)`);
    ok(q.nyten === 0, `B: in 6 s idle, ".sl-ny-ten" searched for ${q.nyten} times (was 4 a second)`);
    ok(q.flag === q.real && q.flag === false, `B: SL_INTRO_ON() says the opening is over, as the page does (${q.flag} / ${q.real})`);
  }
  if (PART.includes('C')) {
    const c = await p.evaluate(() => document.querySelectorAll('#grid .card').length);
    ok(c === CARDS, `C: every card is there (${c} of ${CARDS})`);
    ok(errs.length === 0, 'C: no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  }
  await ctx.close();
  if (PART.includes('D')) {
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const q = await c2.newPage(); let n = 0;
    await q.route((u) => new URL(u.href || u).host !== host, (r) => { if (new URL(r.request().url()).host === 'api.inaturalist.org') n++; return r.abort(); });
    await q.addInitScript((skip) => { skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
      Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => ({ saveData: true, effectiveType: '4g', addEventListener() {} }) }); }, SKIP);
    await q.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 240000 });
    await q.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000 });
    await q.evaluate(() => scrollTo(0, 0)); n = 0;
    await q.waitForTimeout(20000);
    ok(n === 0, `D: Data Saver on, 20 s at the top of the page: ${n} iNaturalist requests (the background crawl made ~2 a second)`);
    await c2.close();
  }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})();
