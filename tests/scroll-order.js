// Eduardo: "when you open snakelist filter buttons of the homepage of species are in the sky still" - scrolling from the
// opening photo into the list, the filter rows and the first cards were drawn too high for a moment (right under the
// Christmas countdown box, where the tabs, search and Snake family row belong) and then jumped into place.
// From the opening photo, a scroll down into SnakeList is sampled every frame: in each, what is on the page must be in order - header, countdown (when there is one), tabs,
// search, the filter rows (Snake family, then Habitats), the first card - with nothing overlapping, and once the list
// has come in (and during the glide), nothing may move except by the scroll itself.
// Checked at 1280 x 860 (wheel), 390 x 844 (touch) and an iPad Pro 11 (touch).
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/scroll-order.js [screenshot-dir]
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function sampler() {
  const L = window.__SO = { rows: [], on: false };
  const SEL = [['header', '.sl-header'], ['countdown', '#sl-ev-banner'], ['tabs', '.tabs'], ['search', '.controls .search-box'],
    ['family', 'details.fsec[data-sec="family"]'], ['habitats', 'details.fsec[data-sec="habitats"]'], ['card', null]];
  const rect = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0 ? [Math.round(r.top), Math.round(r.bottom)] : null; };
  const tick = () => {
    if (L.on) {
      const hero = document.getElementById('sl-hero'), row = { t: Math.round(performance.now()), y: Math.round(scrollY), hero: !!(hero && !hero.hidden), io: !!document.querySelector('.sl-root.intro-on') };
      const first = (window.SL_SHOWN_IDS || [])[0]; // the first card shown (the list's own order, not the page's)
      SEL.forEach(([k, s]) => { row[k] = rect(s ? document.querySelector(s) : first && document.querySelector('#grid > .card[data-id="' + first + '"]')); });
      L.rows.push(row);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const ORDER = ['header', 'countdown', 'tabs', 'search', 'family', 'habitats', 'card'];

async function run(b, label, ctxOpts, touch) {
  const ctx = await b.newContext(ctxOpts); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(() => { localStorage.setItem('sl-consent', 'essential'); ['sl-tour-seen', 'sl-news-off', 'sl-level-seen'].forEach((k) => localStorage.setItem(k, '1')); });
  await p.addInitScript(sampler);
  const cdp = await ctx.newCDPSession(p);
  await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await sleep(5000);
  // (F5: a scroll during the opening does nothing - the scroll below is made on the photo)
  await p.waitForFunction(() => window.__introDone, null, { timeout: 60000 }).catch(() => {}); await sleep(400);
  const vw = ctxOpts.viewport.width, vh = ctxOpts.viewport.height;
  await p.evaluate(() => { window.__SO.on = true; });
  if (touch) { // a swipe up (touch events, as a finger does it)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: vw / 2, y: vh * 0.7 }] });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: vw / 2, y: vh * 0.7 - i * 40 }] }); await sleep(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else { await p.mouse.move(vw / 2, vh / 2); await p.mouse.wheel(0, 300); }
  await sleep(250);
  if (SHOTS) await p.screenshot({ path: SHOTS + '/scroll-order-' + label + '-250ms.png' });
  await sleep(1250);
  if (SHOTS) await p.screenshot({ path: SHOTS + '/scroll-order-' + label + '-1500ms.png' });
  await p.waitForFunction(() => window.__heroEntered, null, { timeout: 30000 }).catch(() => {}); await sleep(300);
  // a little further down the list too, by the wheel / a swipe
  if (touch) await p.evaluate(() => window.scrollBy(0, 400)); else await p.mouse.wheel(0, 400);
  await sleep(1500);
  const rows = await p.evaluate(() => { window.__SO.on = false; return window.__SO.rows; });
  const entered = await p.evaluate(() => !!window.__heroEntered);
  ok(entered && rows.length > 10, label + ': the scroll went from the photo into the list (' + rows.length + ' frames sampled)');

  // 1. order and no overlap, every frame
  const bad = [];
  rows.forEach((r) => {
    const seq = ORDER.filter((k) => r[k]);
    for (let i = 1; i < seq.length; i++) { const a = r[seq[i - 1]], c = r[seq[i]]; if (c[0] < a[1] - 1) { bad.push(r.t + 'ms ' + seq[i] + ' ' + JSON.stringify(c) + ' over ' + seq[i - 1] + ' ' + JSON.stringify(a)); break; } }
  });
  ok(bad.length === 0, label + ': every frame header > countdown > tabs > search > Snake family > Habitats > first card, nothing overlapping' + (bad.length ? ' ' + bad.slice(0, 3).join(' | ') : ''));
  // 2. once the list is in (no photo), the parts keep their places relative to the header (only the scroll moves them)
  const after = rows.filter((r) => !r.hero && !r.io && r.header);
  const rel = (r) => ORDER.slice(1).map((k) => (r[k] ? r[k][0] - r.header[0] : null));
  const moves = [];
  for (let i = 1; i < after.length; i++) { const a = rel(after[i - 1]), c = rel(after[i]); a.forEach((v, j) => { if (v != null && c[j] != null && Math.abs(v - c[j]) > 1) moves.push(after[i].t + 'ms ' + ORDER[j + 1] + ' ' + v + '->' + c[j]); }); }
  ok(after.length >= 5 && moves.length === 0, label + ': after the hand-over nothing moves relative to the header (' + after.length + ' frames)' + (moves.length ? ' ' + moves.slice(0, 4).join(' | ') : ''));
  // 3. during the glide too (photo still on): the list's parts keep their places relative to the header
  const glide = rows.filter((r) => r.hero && !r.io && r.header && r.tabs);
  const gm = [];
  for (let i = 1; i < glide.length; i++) { const a = rel(glide[i - 1]), c = rel(glide[i]); a.forEach((v, j) => { if (v != null && c[j] != null && Math.abs(v - c[j]) > 1) gm.push(glide[i].t + 'ms ' + ORDER[j + 1] + ' ' + v + '->' + c[j]); }); }
  ok(gm.length === 0, label + ': during the glide nothing under the header moves on its own (' + glide.length + ' frames)' + (gm.length ? ' ' + gm.slice(0, 4).join(' | ') : ''));
  ok(errs.length === 0, label + ': no page errors ' + errs.slice(0, 2).join(' | '));
  await ctx.close();
}

// the countdown box arriving late (a slow connection: its styles come 4 s after its script) goes in once, at its own size -
// never unstyled first (it was a 621 px tall plain button for 2 s, then shrank to 107 px: everything under it jumped twice)
async function lateCountdown(b) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = await ctx.newPage();
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.route(/events\/events\.css/, async (r) => { await sleep(4000); r.continue().catch(() => {}); });
  await p.addInitScript(() => { localStorage.setItem('sl-consent', 'essential'); ['sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-intro-seen'].forEach((k) => localStorage.setItem(k, '1'));
    const L = window.__CD = []; const t = () => { const e = document.getElementById('sl-ev-banner'), tb = document.querySelector('.tabs');
      const k = (e && e.isConnected ? Math.round(e.getBoundingClientRect().height) : -1) + '|' + (tb ? Math.round(tb.getBoundingClientRect().top + scrollY) : -1);
      if (!L.length || L[L.length - 1] !== k) L.push(k); requestAnimationFrame(t); }; requestAnimationFrame(t); });
  await p.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => document.getElementById('sl-ev-banner') || !document.documentElement.classList.contains('sl-ev-pub'), null, { timeout: 30000 }).catch(() => {});
  await sleep(1500);
  const L = await p.evaluate(() => window.__CD.filter((k) => !/\|-1$/.test(k)));
  const has = L.some((k) => !/^-1\|/.test(k));
  if (!has) console.log('(no countdown on today\'s date - the late-countdown check is skipped)');
  else ok(L.filter((k) => !/^-1\|/.test(k)).map((k) => k.split('|')[0]).filter((v, i, a) => a.indexOf(v) === i).length === 1 && L.length <= 2,
    'computer: a countdown whose styles come late goes in once, at its own size (heights|tabs: ' + L.join(', ') + ')');
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  await lateCountdown(b);
  await run(b, 'computer', { viewport: { width: 1280, height: 860 } }, false);
  await run(b, 'phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, true);
  const ipad = devices['iPad Pro 11'];
  await run(b, 'ipad', Object.assign({}, ipad), true);
  await b.close();
  console.log((fails ? 'FAILED ' : 'OK ') + passes + ' passed, ' + fails + ' failed');
})();
