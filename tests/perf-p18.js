// P18 phone loading speed (docs/quality/perf-p18.md). Run: python3 build-site.py, serve the repo like GitHub Pages
//   node tools/perf/ghserve.js 9431 .      then   PORT=9431 node tests/perf-p18.js      (PART=A,B,C)
// A. a cold first load on a slow phone (390x844, 4x CPU, slow 4G - the same profile as tools/perf/phone-p18.js), returning
//    visitor: no page errors, every card is there, and the work stays far below v7.10's (v7.10 on this test: style recalculation
//    16.6 s, TBT 14.5 s; medians of 3 with tools/perf/phone-p18.js: 27-34 s and 16-29 s): limits 10 s / 12 s fail v7.10, pass ~2x over the fix.
//    The poor-connection notice is hidden exactly while the opening's wall plays (html.sl-sc-wall replaced a body:has() rule).
// B. no "html/body/:root :has(... :not([hidden]))" rule anywhere (each restyled the whole page on every show/hide); Show all
//    still shows every card; the Christmas welcome keeps html.xm-wl-up on until it has gone (it hides the preview pill).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9431, URL0 = 'http://127.0.0.1:' + PORT + '/';
const PART = (process.env.PART || 'A,B,C').split(',');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const CARDS = (fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/<div class="card[ "][^>]*data-id="/g) || []).length;

async function partA(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const host = new URL(URL0).host;
  await p.route((u) => new URL(u.href || u).host !== host, (r) => r.abort());
  const errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Performance.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.addInitScript((skip) => {
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    window.__pp = { lt: [], wall: { n: 0, bad: [] } };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) __pp.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
    // the notice must be hidden exactly while #intro (body > .sl-root > #intro) is on without intro-hold / intro-gone / hidden
    setInterval(() => {
      const n = document.getElementById('sl-slowconn'); if (!n || n.classList.contains('out')) return;
      const i = document.getElementById('intro');
      const wall = !!(i && i.parentNode && i.parentNode.classList.contains('sl-root') && i.parentNode.parentNode === document.body && !i.hidden && !i.classList.contains('intro-hold') && !i.classList.contains('intro-gone'));
      const hid = getComputedStyle(n).visibility === 'hidden';
      __pp.wall.n++; if (hid !== wall) __pp.wall.bad.push(Math.round(performance.now()) + ':' + wall + '/' + hid);
    }, 60);
  }, SKIP);
  const t0 = Date.now();
  await p.goto(URL0, { waitUntil: 'commit', timeout: 300000 });
  let usable = null;
  try { await p.waitForFunction(() => document.readyState !== 'loading' && window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000, polling: 100 }); usable = Date.now() - t0; } catch (e) {}
  await p.waitForTimeout(3000);
  const pm = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const r = await p.evaluate((u) => ({ tbt: __pp.lt.filter(([s]) => s < u).reduce((a, [, d]) => a + Math.max(0, d - 50), 0), wall: __pp.wall,
    cards: document.querySelectorAll('#grid .card').length, all: window.SL_COUNTS && SL_COUNTS.all }), usable ? usable : 1e9);
  const style = Math.round(pm.RecalcStyleDuration * 1000);
  console.log(`  phone: usable ${usable} ms, TBT ${Math.round(r.tbt)} ms, style ${pm.RecalcStyleCount}x / ${style} ms, layout ${Math.round(pm.LayoutDuration * 1000)} ms, script ${Math.round(pm.ScriptDuration * 1000)} ms`);
  ok(usable && usable < 32000, `A: usable (opening over, cards there) in ${usable} ms on a slow phone (v7.10: 30-43 s; limit 32 s)`);
  ok(style < 10000, `A: style recalculation ${style} ms (v7.10: 16.6-33.6 s in this window; limit 10 s)`);
  ok(r.tbt < 12000, `A: total blocking time ${Math.round(r.tbt)} ms (v7.10: 14.5-28.9 s; limit 12 s)`);
  ok(errors.length === 0, 'A: no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  ok(r.cards === CARDS && r.all === CARDS, `A: every card is in the list (${r.cards} cards, SL_COUNTS.all ${r.all}, built ${CARDS})`);
  ok(r.wall.bad.length === 0, `A: the poor-connection notice is hidden exactly while the opening's wall plays (${r.wall.n} checks while it was up${r.wall.bad.length ? '; wrong at ' + r.wall.bad.slice(0, 5).join(', ') : ''})`);
  await ctx.close();
}

async function partB(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await p.addInitScript((skip) => { if (sessionStorage.getItem('__s')) return; sessionStorage.setItem('__s', '1'); skip.filter((k) => !/welcome|sl-ann/.test(k)).forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); }, SKIP);
  await p.goto(URL0, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  // 1. no :has() on the whole page with a negated attribute in it
  const bad = await p.evaluate(() => {
    const out = [], re = /(^|[\s,(>~+])(html|body|:root)(\[[^\]]*\]|[.#:][\w-]+(\([^()]*\))?)*:has\((?:[^()]|\([^()]*\))*:not\(\[/;
    const walk = (rules) => { for (const r of rules) { if (r.selectorText && re.test(r.selectorText)) out.push(r.selectorText.slice(0, 120)); if (r.cssRules) walk(r.cssRules); } };
    for (const s of document.styleSheets) { try { walk(s.cssRules); } catch (e) {} }
    return out;
  });
  ok(bad.length === 0, 'B: no html/body/:root :has(...:not([attr])) rule (they restyle the whole page on every show/hide)' + (bad.length ? ': ' + bad.join(' | ') : ''));
  // 2. the Christmas welcome (live event: it opens once you are in the list) keeps html.xm-wl-up on until it has gone
  // (28 Dec: the panel - now the "Christmas Isn't Over Yet!" announcement - waits until you have scrolled past the cover photo,
  // which takes a real scroll, not a scrollTo)
  await p.mouse.wheel(0, 900).catch(() => {}); await p.waitForFunction(() => window.__heroEntered, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { const g = document.getElementById('grid'); window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 200); });
  const wl = await p.waitForFunction(() => document.getElementById('sl-ann'), null, { timeout: 30000 }).then(() => true, () => false);
  if (wl) {
    ok(await p.evaluate(() => document.documentElement.classList.contains('xm-wl-up')), 'B: while the Christmas welcome is open, html.xm-wl-up is on (it hides the preview pill)');
    await p.click('#sl-ann .sl-ann-x');   // (its X: the main button now opens the Events window on top)
    const mid = await p.evaluate(() => ({ el: !!document.getElementById('sl-ann'), up: document.documentElement.classList.contains('xm-wl-up') }));
    await p.waitForFunction(() => !document.getElementById('sl-ann'), null, { timeout: 5000 });
    const up = await p.evaluate(() => document.documentElement.classList.contains('xm-wl-up'));
    ok((!mid.el || mid.up) && !up, `B: ...still on while it fades out (${mid.el}/${mid.up}), off once it has gone (${up})`);
  } else ok(false, 'B: the Christmas welcome opened in the list (live decorations)');
  // 3. Show all still shows every card
  await p.evaluate(() => document.getElementById('more-row').scrollIntoView({ block: 'center' }));
  const vis = await p.evaluate(() => !document.getElementById('more-all-btn').hidden);
  ok(vis, 'B: "Show all" is offered under the first page of cards');
  await p.click('#more-all-btn');
  await p.waitForFunction(() => document.getElementById('more-btn').hidden, null, { timeout: 90000 });
  const s = await p.evaluate(() => ({ shown: (window.SL_SHOWN_IDS || []).length, flex: [...document.querySelectorAll('#grid .card')].filter((x) => getComputedStyle(x).display !== 'none').length }));
  ok(s.shown === CARDS && s.flex === CARDS, `B: Show all shows all ${CARDS} cards (${s.shown} listed, ${s.flex} drawn)`);
  ok(errors.length === 0, 'B: no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// C. the Christmas preview (outside the event's dates, ?christmas): its pill hides while a Cabin dialog is open (html.xc-panel-on,
//    cabin.js) and with html.xm-wl-up (the welcome)
async function partC(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await p.addInitScript((skip) => { if (sessionStorage.getItem('__s')) return; sessionStorage.setItem('__s', '1'); skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); localStorage.setItem('sl-ev-skew', String(-40 * 864e5)); }, SKIP);
  await p.goto(URL0 + '?christmas', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card') && document.querySelector('.xm-pill') && window.XM && XM.cabin, null, { timeout: 120000 });
  const op = () => p.evaluate(() => getComputedStyle(document.querySelector('.xm-pill')).opacity);
  const op0 = await op();
  ok(op0 !== '0', `C: the preview pill shows (opacity ${op0})`);
  await p.evaluate(() => document.documentElement.classList.add('xm-wl-up')); const ow = await op();
  await p.evaluate(() => document.documentElement.classList.remove('xm-wl-up')); const ow2 = await op();
  ok(ow === '0' && ow2 !== '0', `C: html.xm-wl-up hides the pill (${ow}), and it is back without it (${ow2})`);
  await p.evaluate(() => XM.cabin.open());
  const ready = await p.waitForFunction(() => document.querySelector('#xm-cabin .xc-more'), null, { timeout: 30000 }).then(() => true, () => false);
  if (ready) {
    const b0 = await p.evaluate(() => document.documentElement.classList.contains('xc-panel-on'));
    await p.evaluate(() => document.querySelector('#xm-cabin .xc-more').click());
    await p.waitForTimeout(400);
    const d = await p.evaluate(() => ({ open: !!document.querySelector('#xm-cabin .xm-panel-wrap:not([hidden])'), on: document.documentElement.classList.contains('xc-panel-on') }));
    const od = await op();
    ok(!b0 && d.open && d.on && od === '0', `C: a Cabin dialog open -> html.xc-panel-on and the pill hidden (open ${d.open}, class ${d.on}, opacity ${od})`);
    await p.evaluate(() => { const w = document.querySelector('#xm-cabin .xm-panel-wrap:not([hidden])'); const c = w && w.querySelector('.xc-close'); if (c) c.click(); });
    await p.waitForTimeout(600);
    const e = await p.evaluate(() => ({ open: !!document.querySelector('#xm-cabin .xm-panel-wrap:not([hidden])'), on: document.documentElement.classList.contains('xc-panel-on') }));
    const oe = await op();
    ok(!e.open && !e.on && oe !== '0', `C: the dialog closed -> html.xc-panel-on off and the pill back (open ${e.open}, class ${e.on}, opacity ${oe})`);
  } else ok(false, 'C: the Cabin opened');
  ok(errors.length === 0, 'C: no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  try {
    if (PART.includes('A')) await partA(b);
    if (PART.includes('B')) await partB(b);
    if (PART.includes('C')) await partC(b);
  } catch (e) { ok(false, 'crashed: ' + String(e).slice(0, 300)); }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
