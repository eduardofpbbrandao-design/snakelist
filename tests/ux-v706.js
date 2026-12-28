// v7.06 ux-fixes (docs/quality/ux-v706.md, audit docs/quality/audit-v705.md):
//  A. #5  one honest species count: living species everywhere a single total is shown, extinct ones named next to it
//  B. #10 "Picked for you": the first screenful is living snakes with a photo
//  C. #14 honest labels: Well known / Less well known / Not from North America / Often recorded / Rarely recorded
//  D. #7  the filter section button stays where it was clicked (a selected copy keeps its place in the row)
//  E. #11 search suggestions: as wide as the search row on a phone, closed after the page is scrolled away
//  F. #13 one prompt at a time: the idea tip waits for corner nudges and never shows outside the checklist tab;
//         achievement pop-ups queue; event toasts sit above the phone bottom bar
//  G. #19 Advent: days before a visitor started are "Earlier", not "Missed" (a returning player still sees Missed)
//  H. #18 404.html in the site style (noindex, no ads, search prefilled from the path)
//  I. #12 the corner Bookmarks pill waits until the search, filters and sort row have scrolled away
//  J. country page jump box has a placeholder
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/ux-v706.js
//      (PART=A,B,... runs only some parts)
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9275) + '/';
const PART = (process.env.PART || 'A,B,C,D,E,F,G,H,I,J').split(',');
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const STATS = JSON.parse(fs.readFileSync(path.join(ROOT, 'about/stats.json'), 'utf8'));
const LIV = STATS.living.toLocaleString('en-US'), GONE = STATS.fossilExtinct, ALL = STATS.species;

async function open(b, { w = 1366, dark = false, page = 'index.html', extra = null, init = null, enter = true } = {}) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((extra) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (extra) for (const k in extra) if (localStorage.getItem(k) == null) localStorage.setItem(k, extra[k]);
  }, extra);
  if (init) await p.addInitScript(init);
  await p.goto(BASE + page, { waitUntil: 'load', timeout: 180000 });
  if (/^(index|snakelist)/.test(page)) {
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
    await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
    if (enter && !/[?&#](tab|sp)=/.test(page)) {
      await p.click('#hero-cue', { timeout: 4000 }).catch(() => {});
      await p.waitForFunction(() => window.__heroEntered || !document.querySelector('#sl-hero:not([hidden])'), null, { timeout: 20000 }).catch(() => {});
    }
  }
  await p.waitForTimeout(900);
  return { ctx, p, phone };
}
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

(async () => {
  const b = await chromium.launch();

  // ------------------------------------------------------------------ A. counts
  if (PART.includes('A')) {
    ok(STATS.living + GONE === ALL, `stats: ${STATS.living} living + ${GONE} extinct = ${ALL}`);
    const { ctx, p } = await open(b, { w: 1366 });
    const r = await p.evaluate(() => ({ c: window.SL_COUNTS, liv: [...document.querySelectorAll('[data-sl-living]')].map((e) => e.textContent),
      seen: (document.getElementById('sl-seen-n') || {}).parentElement ? document.getElementById('sl-seen-n').parentElement.textContent.replace(/\s+/g, ' ') : '',
      rc: document.getElementById('result-count').textContent, foot: [...document.querySelectorAll('a, p, span')].map((e) => e.textContent).filter((t) => /living species$/.test(t.trim())).slice(0, 2) }));
    ok(r.c && r.c.all === ALL && r.c.living === STATS.living && r.c.gone === GONE, 'app SL_COUNTS matches the build: ' + JSON.stringify(r.c));
    ok(r.liv.length >= 3 && r.liv.every((t) => t === LIV), `every [data-sl-living] says ${LIV} (${r.liv.length} places)`);
    ok(new RegExp('of ' + LIV).test(r.seen), 'seen line counts against living species: ' + r.seen.trim().slice(0, 60));
    ok(r.rc.startsWith(ALL.toLocaleString('en-US') + ' species') && r.rc.includes('(' + LIV + ' living, ' + GONE + ' extinct)'), 'whole-list result count: total, then living and extinct: ' + r.rc);
    // a filtered list keeps the plain "N species" count
    await p.evaluate(() => { const i = document.getElementById('search'); i.value = 'cobra'; i.dispatchEvent(new Event('input')); });
    await p.waitForTimeout(1200);
    const rc2 = await p.evaluate(() => document.getElementById('result-count').textContent);
    ok(/\d+ species/.test(rc2) && !/living/.test(rc2), 'filtered result count stays "N species": ' + rc2);
    ok(!p.errs.length, 'no page errors (counts) ' + p.errs.slice(0, 2).join(' | '));
    await ctx.close();
    const idx = read('index.html');
    ok(idx.includes(LIV + ' living snake species') && idx.includes(GONE + ' extinct'), 'index.html meta description: living + extinct');
    ok(!/A checklist of [\d,]+ snake species/.test(idx), 'index.html no longer gives the mixed total as "snake species"');
    ok(read('species/index.html').includes(LIV + ' living species and ' + GONE + ' extinct ones'), 'species index line: living and extinct');
    ok(read('about-snakes/index.html').includes(LIV), 'About Snakes uses the living count');
    ok(/living/.test(read('llms.txt')) && read('llms.txt').includes(LIV), 'llms.txt: living count');
  }

  // ------------------------------------------------------------------ B. Picked for you
  if (PART.includes('B')) {
    for (const w of [1366, 390]) {
      const { ctx, p } = await open(b, { w });
      const r = await p.evaluate(() => { const cs = [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).slice(0, 60);
        return { n: cs.length, noPhoto: cs.filter((c) => !/--slp:\s*url/.test(c.getAttribute('style') || '')).map((c) => c.dataset.id), gone: cs.filter((c) => /extinct|fossil/i.test(c.querySelector('.card-tags') ? c.querySelector('.card-tags').textContent : '')).map((c) => c.dataset.id),
          sort: (document.getElementById('sort') || {}).value }; });
      ok(r.n >= 20, `${w}: first screenful rendered (${r.n} cards, sort ${r.sort})`);
      ok(!r.noPhoto.length, `${w}: every one of the first ${r.n} picked cards has a photo ` + r.noPhoto.slice(0, 3).join(','));
      ok(!r.gone.length, `${w}: no extinct / fossil snake among the first picked cards ` + r.gone.slice(0, 3).join(','));
      await ctx.close();
    }
  }

  // ------------------------------------------------------------------ C. labels
  if (PART.includes('C')) {
    const { ctx, p } = await open(b, { w: 1366 });
    const t = await p.evaluate(() => Object.fromEntries(['popular', 'uncommon', 'exotic', 'common', 'rare'].map((k) => { const e = document.getElementById('chip-' + k); return [k, e ? e.textContent.replace(/\s+/g, ' ').trim() : null]; })));
    ok(/Well known/.test(t.popular) && /Less well known/.test(t.uncommon) && /Not from North America/.test(t.exotic) && /Often recorded/.test(t.common) && /Rarely recorded/.test(t.rare), 'chip labels: ' + JSON.stringify(t));
    ok(!/\b(Popular|Exotic)\b/.test(Object.values(t).join(' ')), 'old labels Popular / Exotic gone from the chips');
    await ctx.close();
    const sp = read('species/indian-cobra-naja-naja.html');
    ok(/Well known/.test(sp) && /Native to North America/.test(sp) && /iNaturalist records/.test(sp), 'species page key facts use the honest labels');
  }

  // ------------------------------------------------------------------ D. filter button keeps its place
  if (PART.includes('D')) {
    const { ctx, p } = await open(b, { w: 1366 });
    await p.evaluate(() => { document.querySelector('#search').scrollIntoView({ block: 'start' }); window.scrollBy(0, -100); });
    await p.waitForTimeout(500);
    const s = p.locator('#fsecs details.fsec > summary').filter({ hasText: 'Snake family' }).first();
    const bb = await s.boundingBox();
    const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
    await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(800);
    const r = await p.evaluate(([x, y]) => { const g = document.querySelector('.sl-fghost'); const at = document.elementFromPoint(x, y);
      return { ghost: !!g, open: !!document.querySelector('#fsecs details.fsec[open]:not(.sl-fghost)'), under: at && at.closest('.sl-fghost') ? 'ghost' : (at ? at.textContent.trim().slice(0, 20) : ''),
        gtext: g ? g.textContent.trim().slice(0, 20) : '', gopen: g ? g.open : null, check: g ? /✓|✔/.test(g.textContent) : false }; }, [cx, cy]);
    ok(r.open && r.ghost, 'clicking a filter section opens it and leaves its button in the row');
    ok(r.under === 'ghost' && /Snake family/.test(r.gtext), 'the button under the cursor is still "Snake family" (was: ' + r.under + ')');
    ok(r.gopen === false && !r.check, 'the kept button cannot open itself and has no checkmark');
    await p.mouse.click(cx, cy); await p.waitForTimeout(700);
    const r2 = await p.evaluate(() => ({ ghost: !!document.querySelector('.sl-fghost'), open: !!document.querySelector('#fsecs details.fsec[open]') }));
    ok(!r2.ghost && !r2.open, 'a second click on the same spot closes the section');
    ok(!p.errs.length, 'no page errors (filters) ' + p.errs.slice(0, 2).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------------ E. search suggestions
  if (PART.includes('E')) {
    for (const w of [390, 1366]) {
      const { ctx, p } = await open(b, { w });
      await p.evaluate(() => document.querySelector('#search').scrollIntoView({ block: 'center' }));
      await p.click('#search'); await p.keyboard.type('python', { delay: 40 }); await p.waitForTimeout(1200);
      const r = await p.evaluate(() => { const q = document.getElementById('sl-qsug'), i = document.getElementById('search'); const vis = (e) => e && e.offsetParent && getComputedStyle(e).display !== 'none' && !e.hidden;
        const row = (i.closest('.search-row') || i.closest('.search-box')).getBoundingClientRect(), qr = q ? q.getBoundingClientRect() : null, ir = i.getBoundingClientRect();
        return { vis: vis(q), qw: qr && qr.width, rw: row.width, gap: qr && qr.top - ir.bottom }; });
      ok(r.vis && r.gap > -2 && r.gap < 40, `${w}: suggestions open right under the search box (gap ${r.gap && r.gap.toFixed(1)})`);
      if (w < 600) ok(r.qw >= r.rw - 4, `${w}: suggestions as wide as the search row (${Math.round(r.qw)} / ${Math.round(r.rw)})`);
      await p.waitForTimeout(800);
      await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(700);
      const after = await p.evaluate(() => { const q = document.getElementById('sl-qsug'); return !!(q && q.offsetParent && getComputedStyle(q).display !== 'none' && !q.hidden); });
      ok(!after, `${w}: suggestions close once the page is scrolled away`);
      await ctx.close();
    }
  }

  // ------------------------------------------------------------------ F. prompts one at a time
  if (PART.includes('F')) {
    const VIS = () => { const S = '#sl-welcome, .ck-bar, .keep-nudge, .sl-nudge, #wn-sheet.open, .ff-toast.show, #sl-level.open, #sl-idea:not([hidden])';
      return [...document.querySelectorAll(S)].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05; }).map((e) => e.id || e.className.toString().split(' ')[0]); };
    const init = () => { window.SL_IDEA_AFTER = 3000; window.SL_NUDGE_MS = 3500; };
    { const { ctx, p } = await open(b, { w: 1366, init });
      let worst = []; for (let i = 0; i < 14; i++) { await p.waitForTimeout(700); const v = await p.evaluate(VIS); if (v.length > worst.length) worst = v; }
      ok(worst.length <= 1, 'at most one prompt on screen at a time over 10 s (most seen: ' + (worst.join(', ') || 'none') + ')');
      await ctx.close(); }
    { const { ctx, p } = await open(b, { w: 1366, init });
      await p.evaluate(() => document.getElementById('tab-quiz').click());
      await p.waitForTimeout(9000);
      const idea = await p.evaluate(() => { const e = document.getElementById('sl-idea'); return !!(e && !e.hidden && e.getBoundingClientRect().height > 0); });
      ok(!idea, 'the idea tip does not show while the Quiz tab is in use');
      await ctx.close(); }
    { const { ctx, p } = await open(b, { w: 390 });
      const r = await p.evaluate(async () => { const reg = document.getElementById('ach-toast-region'); if (!reg) return null;
        const mk = (t) => { const d = document.createElement('div'); d.className = 'ach-toast'; d.textContent = t; return d; };
        reg.appendChild(mk('first')); reg.appendChild(mk('second'));
        const a = window.SL_ACH_QUEUE(); const shown = [...reg.children].map((e) => e.textContent);
        reg.innerHTML = ''; await new Promise((r) => setTimeout(r, 700));
        const b2 = [...reg.children].map((e) => e.textContent); return { a, shown, b2 }; });
      ok(r && r.shown.length === 1 && r.shown[0] === 'first' && r.a.waiting === 1, 'achievement pop-ups: a second one waits (' + JSON.stringify(r && r.a) + ')');
      ok(r && r.b2.length === 1 && r.b2[0] === 'second', 'the waiting pop-up shows once the first has gone');
      // event toast above the bottom bar
      await p.evaluate(() => { const g = [...document.querySelectorAll('#grid .card')].find((c) => c.offsetParent); window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 80); });
      await p.waitForTimeout(1500);
      await p.evaluate(() => window.SL_EVENTS && window.SL_EVENTS.toast('Test toast', 6000)); await p.waitForTimeout(900);
      const t = await p.evaluate(() => { const n = document.querySelector('.sl-bnav'); const toasts = [...document.querySelectorAll('[class*="toast"]')].filter((e) => /Test toast/.test(e.textContent) && e.getBoundingClientRect().height > 0);
        const tr = toasts.length ? toasts[toasts.length - 1].getBoundingClientRect() : null; const nr = n && n.getBoundingClientRect(); return { tb: tr && tr.bottom, nt: nr && nr.height > 0 ? nr.top : null }; });
      ok(t.tb != null && (t.nt == null || t.tb <= t.nt + 1), `phone: event toast sits above the bottom bar (toast bottom ${t.tb && Math.round(t.tb)}, bar top ${t.nt && Math.round(t.nt)})`);
      await ctx.close(); }
  }

  // ------------------------------------------------------------------ G. Advent earlier days
  if (PART.includes('G')) {
    const run = async (extra) => {
      const { ctx, p } = await open(b, { w: 1366, extra });
      await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.advent && SL_EVENTS.time.trusted && SL_EVENTS.time.trusted(), null, { timeout: 30000 }).catch(() => {});
      const live = await p.evaluate(() => { try { return SL_EVENTS.advent.open(), true; } catch (e) { return false; } });
      await p.waitForTimeout(1500);
      const r = await p.evaluate(() => ({ earlier: document.querySelectorAll('.sl-ev-door.is-earlier').length, missedPills: document.querySelectorAll('.sl-ev-door.is-missed:not(.is-earlier)').length,
        stat: (document.querySelector('[data-stat="missed"]') || {}).textContent, today: new Date().getDate(), month: new Date().getMonth(), key: !!document.querySelector('.k-earlier') }));
      await ctx.close(); return { live, ...r };
    };
    const fresh = await run(null);
    if (fresh.month === 11 && fresh.today > 1 && fresh.today <= 24) {
      ok(fresh.earlier >= fresh.today - 2 && fresh.missedPills === 0, `new visitor: ${fresh.earlier} doors say "Earlier", none "Missed"`);
      ok(fresh.stat === '0' && fresh.key, 'new visitor: Missed days 0 and the key explains "Earlier"');
      const back = await run({ 'sl-ev-advent:xmas2026:joined': '1' });
      ok(back.earlier === 0 && back.missedPills >= fresh.today - 2, `player since day 1: missed doors still say "Missed" (${back.missedPills})`);
      ok(+back.stat >= fresh.today - 2, 'player since day 1: Missed days counted (' + back.stat + ')');
    } else console.log('SKIP G: Advent only runs 2-24 December (today ' + fresh.today + '/' + (fresh.month + 1) + ')');
  }

  // ------------------------------------------------------------------ H. 404
  if (PART.includes('H')) {
    const html = read('404.html');
    ok(/name="robots" content="noindex/.test(html), '404.html is noindex');
    ok(!/adsbygoogle|pagead2|consent\.js|sl-consent-ads/i.test(html), '404.html carries no ad / consent script');
    ok(/action="\/"/.test(html) && /name="q"/.test(html), '404.html search goes to /?q=');
    for (const w of [1366, 390]) {
      const ctx = await b.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, isMobile: w < 600, hasTouch: w < 600 });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
      await p.route(/species\/king-cobraa$/, (r) => r.fulfill({ status: 404, contentType: 'text/html', body: html }));
      await p.goto(BASE + 'species/king-cobraa', { waitUntil: 'load' });
      const r = await p.evaluate(() => ({ q: document.getElementById('nf-q').value, sw: document.documentElement.scrollWidth, iw: innerWidth, links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
        ih: document.getElementById('nf-q').getBoundingClientRect().height }));
      ok(r.q === 'king cobraa', `${w}: the search is prefilled from the missing path ("${r.q}")`);
      ok(r.links.length >= 6 && r.links.every((h) => h.startsWith('/') || h.startsWith('#')), `${w}: links are absolute (work from any depth)`);
      ok(r.sw <= r.iw && r.ih >= 44, `${w}: no sideways scroll, search box ${Math.round(r.ih)} px tall`);
      ok(!errs.length, `${w}: no page errors (404)`);
      await ctx.close();
    }
  }

  // ------------------------------------------------------------------ I. corner Bookmarks pill timing
  if (PART.includes('I')) {
    for (const w of [1366, 390]) {
      const { ctx, p } = await open(b, { w });
      const vis = () => { const e = document.getElementById('bm-corner'); if (!e || e.hidden) return false; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.1; };
      await p.evaluate(() => { const h = document.getElementById('bm-home'); window.scrollTo(0, h.getBoundingClientRect().bottom + scrollY + 30); });
      await p.waitForTimeout(900);
      const a = await p.evaluate((f) => { const v = new Function('return (' + f + ')()')(); const g = document.getElementById('grid').getBoundingClientRect(); return { v, gt: g.top }; }, vis.toString());
      ok(!(a.v && a.gt > 4), `${w}: just past the home Bookmarks button, while the toolbar is still on screen, the corner pill waits (visible ${a.v}, list top ${Math.round(a.gt)})`);
      await p.evaluate(() => { const g = document.getElementById('grid'); window.scrollTo(0, g.getBoundingClientRect().top + scrollY + 400); });
      await p.waitForTimeout(900);
      const v2 = await p.evaluate((f) => new Function('return (' + f + ')()')(), vis.toString());
      ok(v2, `${w}: once the list fills the screen the corner pill is there`);
      await ctx.close();
    }
  }

  // ------------------------------------------------------------------ J. country jump box
  if (PART.includes('J')) {
    const c = read('species/country/mexico.html');
    const m = c.match(/<input[^>]*id="cy-jq"[^>]*>/);
    ok(m && /placeholder="Go to another country/.test(m[0]), 'country page jump box has a placeholder');
  }

  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})().catch((e) => { console.error(e); process.exit(1); });
