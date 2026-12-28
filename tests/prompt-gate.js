// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then PORT=<port> node tests/prompt-gate.js
// H9 (5 Dec 2026, Eduardo: no tasks, rewards, Advent, video/updates or any other pop-up during the opening, and never randomly while
// you are using something else). The one shared pop-up turn (SL_whenPrompt / SL_canPrompt / SL_promptsReady / SL_whenQuiet):
//   * closed while the opening plays and while its photo is on screen; a toast that comes by itself then waits (it is not lost)
//   * closed while the user is busy: typing in a text box, on the map, or within 2.5 s of any click / key / scroll
//   * open again once the user is idle on the list - the waiting toast then shows
//   * deep links (#plus, ?tab=, ?sp=) skip the opening (H7)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/' + (process.env.PAGE || '');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium' });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort()).catch(() => {});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { if (sessionStorage.getItem('pg')) return; sessionStorage.setItem('pg', '1'); localStorage.clear();
    ['sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); });
  await p.goto(BASE, { waitUntil: 'commit', timeout: 120000 });
  await p.waitForFunction(() => window.SL_canPrompt && window.SL_whenQuiet && window.SL_INTRO_TL && window.SL_INTRO_TL.marks.in, null, { timeout: 60000 });
  const during = await p.evaluate(() => { window.__pgShown = 0; window.SL_whenQuiet(() => { window.__pgShown = performance.now(); }); return { can: window.SL_canPrompt(), quiet: window.SL_quietNow(true), done: !!window.__introDone }; });
  ok(!during.done && !during.can && !during.quiet, 'during the opening no pop-up may show, not even one answering a click (' + JSON.stringify(during) + ')');
  await p.waitForFunction(() => window.__introDone, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  const onPhoto = await p.evaluate(() => ({ can: window.SL_canPrompt(), shown: window.__pgShown }));
  ok(!onPhoto.can && !onPhoto.shown, 'over the opening photo no pop-up shows and the waiting toast still waits (' + JSON.stringify(onPhoto) + ')');
  await p.click('#hero-cue', { timeout: 20000 }).catch(() => p.evaluate(() => document.getElementById('hero-cue').click()));
  const busyNow = await p.evaluate(() => window.SL_userBusy());
  await p.waitForFunction(() => window.__heroEntered, null, { timeout: 30000 });
  ok(busyNow, 'right after a click the user counts as busy');
  const idle = await p.waitForFunction(() => window.__pgShown > 0, null, { timeout: 15000, polling: 200 }).then(() => true, () => false);
  ok(idle, 'once the user is idle on the list the waiting toast shows (it was kept, not lost)');
  // typing in the search box
  const box = await p.$('input[type=search], #search, input.search');
  if (box) {
    await box.focus(); await p.waitForTimeout(2700);
    ok(await p.evaluate(() => window.SL_userBusy() && !window.SL_canPrompt()), 'typing in the search box: no pop-up may show');
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
  } else ok(false, 'search box found');
  // the map tab
  const mapBtn = await p.$('#tab-map');
  if (mapBtn) {
    await p.evaluate(() => document.getElementById('tab-map').click()); await p.waitForTimeout(2800);
    ok(await p.evaluate(() => window.SL_userBusy() && !window.SL_canPrompt()), 'on the map: no pop-up may show');
  }
  ok(!errs.length, 'no page errors (' + errs.slice(0, 2).join(' | ') + ')');
  await ctx.close();
  // deep links skip the opening
  for (const q of ['#plus', '?tab=map']) {
    const c2 = await b.newContext({ viewport: { width: 1280, height: 800 } });
    await c2.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort()).catch(() => {});
    const p2 = await c2.newPage();
    await p2.goto(BASE + q, { waitUntil: 'commit', timeout: 120000 });
    await p2.waitForFunction(() => document.getElementById('intro'), null, { timeout: 60000 });
    const lock0 = await p2.evaluate(() => document.documentElement.classList.contains('sl-intro-lock'));
    await p2.waitForFunction(() => document.getElementById('intro').classList.contains('intro-gone'), null, { timeout: 8000 }).catch(() => {});
    const r = await p2.evaluate(() => ({ deep: !!window.SL_DEEP_LINK, lock: document.documentElement.classList.contains('sl-intro-lock'), gone: document.getElementById('intro').classList.contains('intro-gone') }));
    ok(r.deep && !lock0 && !r.lock && r.gone, 'a link to ' + q + ' opens straight there, no opening (' + JSON.stringify(r) + ')');
    await c2.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
})();
