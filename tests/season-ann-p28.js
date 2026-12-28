// season-ann-p28 (28 Dec 2026, docs/requests/2026-12-28/01-christmas-newyear-announcement.md): the "Christmas Isn't Over Yet!"
// announcement (christmas/xmas.js SL_ANN, built from tools/christmas/xmas.js) that replaced the Christmas Day "Merry Christmas
// from SnakeList!" welcome, and the season schedule around it (events/countdown.js, events/season.js).
// Simulated time only: Playwright's clock + a "server" Date header that follows it (the countdown trusts only the server's time),
// timezoneId Europe/Lisbon (the season's midnights are the visitor's own; for a visitor in Portugal = Lisbon). Every file is
// served from this worktree by request interception (BASE is only the address the page believes it is on); anything else
// (Google Translate, Firebase, fonts from elsewhere) is refused, so nothing leaves the machine.
// Run: python3 build-site.py; PAGE=index.html node tests/season-ann-p28.js [screenshot-dir]
//   (default screenshot dir: docs/evidence/season-ann-p28)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const HOST = (process.env.BASE || 'http://snakelist.test/').replace(/\/?$/, '/');
const PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv[2] || path.join(ROOT, 'docs', 'evidence', 'season-ann-p28');
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
fs.mkdirSync(SHOTS, { recursive: true });
const KEY = 'sl-ann:xmas-extended-2027';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const ONBOARDED = { 'sl-intro-seen': '1', 'sl-tour-done': '1', 'sl-tour-seen': '1', 'sl-news-off': '1', 'sl-level-seen': '1' };
const EN = { t: "Christmas Isn't Over Yet!", b: 'Explore the Celebrations',
  p1: "SnakeList has decided to keep the Christmas celebration going! From now until Three Kings Day on January 6, we're combining the magic of Christmas with the excitement of New Year 2027.",
  p2: 'Enjoy Christmas decorations, festive activities, and the upcoming New Year celebration, featuring a special fireworks animation and the transformation from 2026 to 2027!' };

/* o: { time, vp, mobile, seed (localStorage), onboarded (default true), dark, reduced, state (a storageState to start from) } */
async function open(b, o) {
  o = o || {};
  const vp = o.vp || { width: 1366, height: 860 };
  const ctx = await b.newContext(Object.assign({ viewport: vp, timezoneId: 'Europe/Lisbon', reducedMotion: o.reduced ? 'reduce' : 'no-preference', colorScheme: o.dark ? 'dark' : 'light' },
    o.mobile ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}, o.state ? { storageState: o.state } : {}));
  const p = await ctx.newPage(); p.errs = []; p.reqs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time')) { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    p.reqs.push({ t: Date.now(), u: u.pathname });
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  const seed = Object.assign({ 'sl-consent': 'essential' }, o.onboarded === false || o.state ? {} : ONBOARDED, o.dark ? { 'sl-theme': 'dark' } : {}, o.seed || {});
  if (!o.state || o.seed) await p.addInitScript((seed) => { if (sessionStorage.getItem('seeded')) return; Object.keys(seed).forEach((k) => localStorage.setItem(k, seed[k])); sessionStorage.setItem('seeded', '1'); }, seed);
  await p.clock.install({ time: new Date(o.time) });
  await p.goto(HOST + PAGE, { waitUntil: 'load', timeout: 240000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 200000 });
  p.introAt = Date.now();
  await p.waitForFunction(() => window.SL_EVENTS && SL_EVENTS.time && SL_EVENTS.time.trusted() && document.getElementById('sl-ev-banner'), null, { timeout: 120000 });
  if (o.dark) await p.evaluate(() => document.documentElement.setAttribute('data-sl-theme', 'dark')).catch(() => {});
  return { ctx, p };
}
// into the list (past the cover photo), the way a visitor scrolls
async function enter(p) { await p.mouse.wheel(0, 900).catch(() => {}); await p.evaluate(() => window.scrollBy(0, 400)); await p.waitForFunction(() => window.__heroEntered, null, { timeout: 30000 }).catch(() => {}); }
const annOn = (p) => p.evaluate(() => !!document.querySelector('#sl-ann:not(.sl-ann-out)'));
// a refresh (as a visitor does it); once more if the first is cut off by the page's own navigation
async function again(p) { for (let i = 0; i < 2; i++) { try { await p.reload({ waitUntil: 'load', timeout: 240000 }); break; } catch (e) { if (i) throw e; await p.waitForTimeout(1500); } } await p.waitForFunction(() => window.__introDone, null, { timeout: 200000 }); }
const stored = (p) => p.evaluate((k) => localStorage.getItem(k), KEY);
async function waitAnn(p, ms) { for (let t = 0; t < ms; t += 250) { if (await annOn(p)) return true; await p.waitForTimeout(250); } return annOn(p); }
async function noAnn(p, ms) { for (let t = 0; t < ms; t += 500) { if (await annOn(p)) return false; await p.waitForTimeout(500); } return !(await annOn(p)); }
const shot = (p, n) => p.screenshot({ path: path.join(SHOTS, n + '.png') }).catch(() => {});
const words = (p) => p.evaluate(() => { const w = document.getElementById('sl-ann'); if (!w) return null; return { t: w.querySelector('.sl-ann-tt').textContent, p1: w.querySelector('.sl-ann-p1').textContent, p2: w.querySelector('.sl-ann-p2').textContent, b: w.querySelector('.sl-ann-go').textContent, h: w.querySelector('h2').textContent, auto: w.getAttribute('data-auto'), tr: w.querySelector('.sl-ann-card').getAttribute('translate') }; });
// does everything fit? (the card inside the screen, no text wider than its box, the button reachable)
const fit = (p) => p.evaluate(() => {
  const w = document.getElementById('sl-ann'); if (!w) return { ok: false, why: 'no panel' };
  const c = w.querySelector('.sl-ann-card'), r = c.getBoundingClientRect(), bad = [];
  if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad.push('card outside the screen ' + JSON.stringify([r.left, r.top, r.right, r.bottom]));
  w.querySelectorAll('h2, p, .sl-ann-go').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) bad.push(e.className || e.tagName + ' overflows ' + e.scrollWidth + '>' + e.clientWidth); });
  const g = w.querySelector('.sl-ann-go'); g.scrollIntoView({ block: 'nearest' }); const gr = g.getBoundingClientRect();
  if (gr.bottom > innerHeight + 1 || gr.height < 40) bad.push('button not reachable / too small ' + gr.bottom + ' ' + gr.height);
  const x = w.querySelector('.sl-ann-x').getBoundingClientRect(); if (x.width < 32) bad.push('close button too small');
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page scrolls sideways');
  return { ok: !bad.length, why: bad.join('; '), card: [Math.round(r.width), Math.round(r.height)] };
});
async function langTo(p, code) { await p.evaluate((code) => { window.SL_LANG.open(document.getElementById('lang-btn')); }, code); await p.waitForTimeout(300); await p.evaluate((code) => { const li = document.querySelector('.lang-menu [data-c="' + code + '"]'); if (li) li.click(); }, code); }

(async () => {
  const b = await chromium.launch();
  const run = async (name, f) => { if (ONLY && !ONLY.test(name)) return; console.log('--- ' + name); try { await f(); } catch (e) { ok(false, name + ': ' + e.message.split('\n')[0]); } };
  let state = null;
  try {
    await run('A. 28 Dec, returning visitor, desktop: shown once, promptly, after the opening; dismiss saves it', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-28T18:00:00Z' });
      ok(await p.evaluate(() => !!window.SL_ANN && SL_ANN.eligible() === true && !!window.XM), 'the announcement is loaded with the page and eligible on 28 Dec');
      ok(!(await annOn(p)), 'nothing over the cover photo (before scrolling into SnakeList)');
      await enter(p); const t0 = Date.now();
      ok(await waitAnn(p, 8000), 'shown after the opening once in the list (' + (Date.now() - t0) + ' ms after scrolling in)');
      const w = await words(p);
      ok(w && w.t === EN.t && w.p1 === EN.p1 && w.p2 === EN.p2 && w.b === EN.b, 'the exact English words');
      ok(w && /\u{1F384}/u.test(w.h) && /\u2728/.test(w.h) && w.auto === '1', 'the title carries the tree and sparkles; data-auto=1');
      ok(/^seen\|\d+$/.test(await stored(p)), 'remembered as soon as it shows: ' + await stored(p));
      ok(await p.evaluate(() => !document.querySelector('#sl-ann img') && !/url\(/.test(getComputedStyle(document.querySelector('.sl-ann-art')).backgroundImage)), 'no image requests: the picture is one inline SVG');
      ok(await p.evaluate(() => document.querySelectorAll('#sl-ann canvas').length === 0 && document.querySelectorAll('#sl-ann svg *').length < 900), 'no canvas, a small SVG (' + await p.evaluate(() => document.querySelectorAll('#sl-ann svg *').length) + ' nodes)');
      ok(await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('sl-ann-go')), 'focus on the button');
      await p.waitForTimeout(1200); await shot(p, 'after-desktop-light');
      const f = await fit(p); ok(f.ok, 'desktop: fits ' + JSON.stringify(f.card) + ' ' + f.why);
      await p.click('.sl-ann-x'); await p.waitForTimeout(1200);
      ok(!(await annOn(p)) && /^dismissed\|/.test(await stored(p)), 'Close: gone, remembered as dismissed');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      // tab switching on the homepage
      await p.click('#tab-wish').catch(() => {}); await p.waitForTimeout(600); await p.click('#tab-guide').catch(() => {});
      ok(await noAnn(p, 5000), 'switching tabs: not again');
      // language change (in place)
      await langTo(p, 'de'); ok(await noAnn(p, 5000), 'changing the language: not again');
      await langTo(p, 'en');
      // refresh
      await again(p); await enter(p);
      ok(await noAnn(p, 8000), 'refresh: not again');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      state = await ctx.storageState();
      await ctx.close();
    });
    await run('A2. close the browser and come back (same storage), and the next day', async () => {
      if (!state) throw new Error('no state from A');
      let { ctx, p } = await open(b, { time: '2026-12-28T21:30:00Z', state });
      await enter(p); ok(await noAnn(p, 8000), 'reopened the same evening: not again');
      await ctx.close();
      ({ ctx, p } = await open(b, { time: '2026-12-29T10:00:00Z', state }));
      await enter(p); ok(await noAnn(p, 8000), 'the next day (29 Dec): not again');
      ok(/^dismissed\|/.test(await stored(p)), 'still remembered: ' + await stored(p));
      // ...but it can be read again from the Events row and the Events window
      ok(await p.evaluate(() => !!document.querySelector('[data-xnav="ann"]')), 'the season row under the countdown has the announcement');
      await p.click('[data-xnav="ann"]'); ok(await waitAnn(p, 2000) && (await words(p)).auto === '0', 'the season row opens it again (by choice)');
      await p.keyboard.press('Escape'); await p.waitForTimeout(1200); ok(!(await annOn(p)), 'Escape closes it');
      await p.waitForFunction(() => !document.getElementById('sl-ann'), null, { timeout: 5000 }).catch(() => {});
      await p.locator('#sl-ev-banner').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
      await p.click('#sl-ev-banner');   // (the first time: the short New Year opening plays first, then the Events window)
      const evOpen = await p.waitForSelector('#sl-ev-cd [data-go="ann"]', { timeout: 25000 }).then(() => true, () => false);
      if (!evOpen) {   // say what was on the screen instead
        const why = await p.evaluate(() => ({ cls: document.documentElement.className, top: (() => { const r = document.getElementById('sl-ev-banner').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e ? (e.id || e.className || e.tagName) + '' : 'none'; })(), dlg: [...document.querySelectorAll('dialog[open], .sn-ov, .sl-ev-dlg')].map((d) => d.id || d.className).join(',') }));
        ok(false, 'the countdown box opens the Events window ' + JSON.stringify(why).slice(0, 600));
        await p.evaluate(() => SL_EVENTS.openCountdown()); await p.waitForSelector('#sl-ev-cd [data-go="ann"]', { timeout: 8000 });
      }
      await p.waitForTimeout(600);
      await shot(p, 'after-events-window');
      await p.click('#sl-ev-cd [data-go="ann"]'); ok(await waitAnn(p, 3000), 'the Events window opens it again');
      await p.click('.sl-ann-x'); await p.waitForTimeout(400);
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    await run('B. "Explore the Celebrations": saved, and it opens the Events window', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-30T12:00:00Z', vp: { width: 390, height: 844 }, mobile: true });
      await enter(p); ok(await waitAnn(p, 8000), 'phone 390: shown');
      await p.waitForTimeout(1200); await shot(p, 'after-phone-390-light');
      const f = await fit(p); ok(f.ok, 'phone 390: fits ' + JSON.stringify(f.card) + ' ' + f.why);
      await p.click('.sl-ann-go'); await p.waitForTimeout(900);
      ok(/^explored\|/.test(await stored(p)) && !(await annOn(p)), 'remembered as explored');
      ok(await p.waitForSelector('#sl-ev-cd .sl-ev-box', { timeout: 8000 }).then(() => true, () => false), 'the Events window (New Year countdown, Christmas Cabin) is open');
      await shot(p, 'after-phone-explore');
      await p.evaluate(() => { const x = document.querySelector('#sl-ev-cd .sl-aclose'); if (x) x.click(); });
      await again(p); await enter(p);
      ok(await noAnn(p, 8000), 'refresh after exploring: not again');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    await run('C. brand-new visitor (no storage): after the opening, level choice and tutorial offer - then once', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-28T15:00:00Z', onboarded: false });
      await enter(p);
      let sawOver = false, shownAt = 0;
      for (let i = 0; i < 80 && !shownAt; i++) {
        const s = await p.evaluate(() => ({ ann: !!document.getElementById('sl-ann'), level: !!document.querySelector('#sl-level.open'), tour: !!(document.getElementById('tour-layer') && !document.getElementById('tour-layer').hidden), intro: !document.documentElement.classList.contains('sl-intro-lock') && !!window.__introDone }));
        if (s.ann && (s.level || s.tour || !s.intro)) sawOver = true;
        if (s.ann) { shownAt = i; break; }
        if (s.level) await p.click('#sl-level .sl-lv-skip').catch(() => {});
        else await p.evaluate(() => { const b = [...document.querySelectorAll('.tour-callout button')].find((b) => b.offsetParent && /Skip/.test(b.textContent)); if (b) b.click(); });
        await p.waitForTimeout(500);
      }
      ok(shownAt > 0 && !sawOver, 'shown once the level choice and the tutorial offer are done, never on top of them');
      await shot(p, 'after-first-visit');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      ok(/^dismissed\|/.test(await stored(p)), 'Escape = dismissed, remembered');
      await again(p); await enter(p);
      ok(await noAnn(p, 8000), 'refresh: not again');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    for (const [what, act] of [
      ['the map', async (p) => { await p.click('#tab-map'); }],
      ['the quiz', async (p) => { await p.click('#tab-quiz'); }],
      ['a species page', async (p) => { await p.locator('#grid .card[data-id]:visible .map-btn').first().click(); await p.waitForTimeout(800); p.spOpen = await p.evaluate(() => document.documentElement.className.match(/sl-modal-on|sl-lock|sp-[a-z-]*/g)); }],
      ['the 3D viewer', async (p) => { await p.evaluate(() => document.documentElement.classList.add('sl3d-lock')); }]]) {
      await run('D. never over ' + what + ' (and it waits for the next visit, not remembered as seen)', async () => {
        const { ctx, p } = await open(b, { time: '2026-12-29T16:00:00Z' });
        await enter(p); await p.waitForTimeout(300);
        // the visitor goes straight to the feature before the announcement's moment
        await p.evaluate(() => { window.__annProbe = []; new MutationObserver(() => { if (document.getElementById('sl-ann')) window.__annProbe.push(Date.now()); }).observe(document.body, { childList: true }); });
        const already = await annOn(p), u0 = p.url();
        if (!already) await act(p);
        await p.waitForTimeout(6000);
        const left = new URL(p.url()).pathname !== new URL(u0).pathname;   // (a species page is its own page: SnakeList goes there)
        if (left) ok(!(await annOn(p)) && (await p.evaluate(() => !window.XM || XM.kind !== 'xm-app')), 'nothing over ' + what + ' (' + p.url().replace(HOST, '/') + ': the announcement only lives on the homepage)');
        else ok(already || (!(await annOn(p)) && (await p.evaluate(() => (window.__annProbe || []).length)) === 0), 'nothing over ' + what + (already ? ' (note: it had already shown before the visitor could act)' : ''));
        await shot(p, 'after-not-over-' + what.replace(/\W+/g, '-'));
        if (left) { await p.goBack({ waitUntil: 'domcontentloaded', timeout: 120000 }).catch(() => p.goto(HOST + PAGE, { waitUntil: 'domcontentloaded', timeout: 240000 })); await p.waitForFunction(() => window.__introDone, null, { timeout: 200000 }); }
        if (!already) {
          ok((await stored(p)) === null, 'not remembered as seen (the next visit gets it)');
          await p.evaluate(() => document.documentElement.classList.remove('sl3d-lock'));
          await p.keyboard.press('Escape').catch(() => {}); await p.click('#tab-guide').catch(() => {});
          ok(await noAnn(p, 5000), 'back on the list: it does not pop up in the middle of the visit');
          // the next visit: SnakeList's address typed again (a reload would reopen the tab the visitor was on - ?tab=map / quiz)
          await p.goto(HOST + PAGE, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => window.__introDone, null, { timeout: 200000 }); await enter(p);
          ok(await waitAnn(p, 20000), 'next visit: shown');
        }
        ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
        await ctx.close();
      });
    }
    await run('E. 1 Jan: the New Year celebration is auto-presented once, wins over the announcement, separate saved state; Skip + Replay', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-01T14:00:00Z' });
      await enter(p);
      ok(await p.evaluate(() => SL_ANN.eligible() === false), 'the announcement is not eligible on 1 January');
      let ny = false; for (let i = 0; i < 40 && !ny; i++) { ny = await p.evaluate(() => !!document.querySelector('.sn-ov.sn-k-newyear')); if (!ny) await p.waitForTimeout(500); }
      ok(ny, 'the New Year celebration starts by itself after the opening');
      ok(!(await annOn(p)), 'no announcement at the same time');
      await p.waitForTimeout(2500); await shot(p, 'after-jan1-newyear');
      ok((await p.evaluate(() => localStorage.getItem('sl-season:seen:newyear2027'))) === 'started' && (await stored(p)) === null, 'its own saved state (sl-season:seen:newyear2027), the announcement\'s untouched');
      await p.click('.sn-skip'); await p.waitForTimeout(800);
      ok(!(await p.evaluate(() => !!document.querySelector('.sn-ov:not(.sn-out)'))) && (await p.evaluate(() => localStorage.getItem('sl-season:seen:newyear2027'))) === 'skipped', 'Skip: gone at once, remembered as skipped');
      ok(await noAnn(p, 6000), 'after it: still no announcement popping up');
      await again(p); await enter(p);
      await p.waitForTimeout(7000);
      ok(!(await p.evaluate(() => !!document.querySelector('.sn-ov:not(.sn-out)'))) && !(await annOn(p)), 'refresh: neither plays again');
      ok(await p.evaluate(() => !!document.querySelector('[data-xnav="replay"]')), '"Replay the celebration" is there');
      await p.click('[data-xnav="replay"]'); await p.waitForTimeout(1500);
      ok(await p.evaluate(() => !!document.querySelector('.sn-ov.sn-k-newyear')), 'Replay plays it again, by choice');
      await p.keyboard.press('Escape'); await p.waitForTimeout(800);
      ok(!(await p.evaluate(() => !!document.querySelector('.sn-ov:not(.sn-out)'))), 'Escape skips it');
      ok(await p.evaluate(() => !!document.querySelector('[data-xnav="ann"]')), 'the announcement can still be read from the season row');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    await run('E2. 1 Jan, the announcement already seen in December: the New Year celebration still comes', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-01T09:00:00Z', seed: { [KEY]: 'dismissed|1798480000000' } });
      await enter(p);
      let ny = false; for (let i = 0; i < 40 && !ny; i++) { ny = await p.evaluate(() => !!document.querySelector('.sn-ov.sn-k-newyear')); if (!ny) await p.waitForTimeout(500); }
      ok(ny, 'the New Year celebration starts (separate state)');
      await ctx.close();
    });
    await run('F. 2 Jan: the primary countdown is Three Kings Day; Christmas still open; no automatic announcement', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-02T12:00:00Z', seed: { 'sl-season:seen:newyear2027': 'done' } });
      await enter(p);
      const bx = await p.evaluate(() => ({ t: document.getElementById('sl-ev-banner').textContent.replace(/\s+/g, ' '), s: document.documentElement.getAttribute('data-sl-season') }));
      ok(/Countdown to Three Kings Day/.test(bx.t) && bx.s === 'kings-countdown', 'the box: Countdown to Three Kings Day (' + bx.s + ')');
      ok(await p.evaluate(() => !!window.XM && !!XM.cabin && document.documentElement.classList.contains('xm')), 'Christmas decorations and the Cabin are on');
      ok(await noAnn(p, 6000), 'the announcement does not come by itself any more');
      ok(await p.evaluate(() => !!document.querySelector('[data-xnav="ann"]')), '...but it is in the season row');
      await shot(p, 'after-jan2-kings-countdown');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    await run('F2. the season row on phones (360, 390): the announcement button fits, nothing overlaps', async () => {
      for (const vp of [{ width: 360, height: 740 }, { width: 390, height: 844 }]) {
        const { ctx, p } = await open(b, { time: '2026-12-29T09:00:00Z', vp, mobile: true, seed: { [KEY]: 'dismissed|1' } });
        await enter(p); await p.waitForTimeout(1500);
        const r = await p.evaluate(() => {
          const nav = document.querySelector('.sl-ev-xnav'); if (!nav) return { ok: false, why: 'no row' };
          nav.scrollIntoView({ block: 'center' });
          const its = [...nav.querySelectorAll('.sl-ev-xn')].map((e) => e.getBoundingClientRect()), bad = [];
          for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) { const a = its[i], b = its[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(i + '/' + j); }
          const ann = nav.querySelector('[data-xnav="ann"]'), ar = ann && ann.getBoundingClientRect();
          const cs = getComputedStyle(nav), scrolls = /auto|scroll/.test(cs.overflowX);
          if (!ann) bad.push('no announcement button'); else if (!scrolls && (ar.left < 0 || ar.right > innerWidth)) bad.push('announcement button off screen');
          if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page scrolls sideways');
          return { ok: !bad.length, why: bad.join('; '), n: its.length, t: ann && ann.textContent.trim() };
        });
        ok(r.ok, vp.width + ' px: the season row (' + r.n + ' buttons, "' + r.t + '") ' + r.why);
        await shot(p, 'after-row-phone-' + vp.width);
        if (r.ok) { await p.click('[data-xnav="ann"]'); ok(await waitAnn(p, 3000), vp.width + ' px: the row\'s button opens the announcement'); }
        await ctx.close();
      }
    });
    await run('G. 6 Jan: the Three Kings Day celebration, once per visitor; last day of Christmas', async () => {
      const { ctx, p } = await open(b, { time: '2027-01-06T11:00:00Z', seed: { 'sl-season:seen:newyear2027': 'done' } });
      await enter(p);
      let k = false; for (let i = 0; i < 40 && !k; i++) { k = await p.evaluate(() => !!document.querySelector('.sn-ov.sn-k-kings')); if (!k) await p.waitForTimeout(500); }
      ok(k, 'the Three Kings Day moment starts by itself');
      await p.waitForTimeout(4000); await shot(p, 'after-jan6-kings');
      const txt = await p.evaluate(() => (document.querySelector('.sn-ov .sn-c') || {}).textContent || '');
      ok(/Happy\s*Three\s*Kings\s*Day!/.test(txt), 'its words: ' + txt.replace(/\s+/g, ' ').trim());
      ok(!(await annOn(p)), 'never together with the announcement');
      ok((await p.evaluate(() => localStorage.getItem('sl-season:seen:kings2027'))) === 'started', 'remembered as soon as it starts (sl-season:seen:kings2027 = started)');
      await p.waitForFunction(() => !document.querySelector('.sn-ov:not(.sn-out)'), null, { timeout: 90000 }).catch(() => {});   // (its clock moves at most 0.1 s per frame: slow on a loaded test machine)
      const kv = await p.evaluate(() => [localStorage.getItem('sl-season:seen:kings2027'), !!document.querySelector('.sn-ov:not(.sn-out)'), SL_SEASON.stats.last]);
      ok(kv[0] === 'done' && !kv[1], 'it ends by itself, remembered as done (' + kv.join(' / ') + ')');
      const bx = await p.evaluate(() => ({ t: document.getElementById('sl-ev-banner').textContent.replace(/\s+/g, ' '), s: document.documentElement.getAttribute('data-sl-season') }));
      ok(/Happy Three Kings Day!/.test(bx.t) && bx.s === 'kings-day', 'the box: Happy Three Kings Day!');
      ok(await p.evaluate(() => !!window.XM && !!XM.cabin), 'Christmas (the Cabin) is still open on 6 January');
      await again(p); await enter(p); await p.waitForTimeout(6000);
      ok(!(await p.evaluate(() => !!document.querySelector('.sn-ov:not(.sn-out)'))), 'refresh: not again');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    await run('H. 7 Jan: the Christmas event has ended; rewards, achievements and progress are kept', async () => {
      const keep = { 'sl-ev-advent:xmas2026:local': JSON.stringify({ doors: { 1: { at: '2026-12-01T10:00:00Z', how: 'open' }, 2: { at: '2026-12-02T10:00:00Z', how: 'open' } }, claimed: ['r1'] }),
        'sl-ev-ach': JSON.stringify({ 'x-door1': '2026-12-02T10:00:00Z' }), 'sl-xmas-cabin-state': JSON.stringify({ opened: { 1: 1 }, deco: { star: 1 } }), [KEY]: 'explored|1798480000000',
        'sl-season:seen:newyear2027': 'done', 'sl-season:seen:kings2027': 'done' };
      const { ctx, p } = await open(b, { time: '2027-01-07T10:00:00Z', seed: keep });
      await enter(p); await p.waitForTimeout(3000);
      const s = await p.evaluate(() => ({ stage: document.documentElement.getAttribute('data-sl-season'), xm: !!window.XM, xmc: document.documentElement.classList.contains('xm'), ann: !!window.SL_ANN, chip: !!document.querySelector('[data-xnav="ann"]') }));
      ok(s.stage === 'after' && !s.xm && !s.xmc, 'stage "after", the Christmas decorations are off (' + JSON.stringify(s) + ')');
      ok(!s.chip && !(await annOn(p)), 'no announcement and no announcement button any more');
      const kept = await p.evaluate((keep) => Object.keys(keep).filter((k) => localStorage.getItem(k) !== keep[k]), keep);
      ok(kept.length === 0, 'everything earned is still stored exactly as before' + (kept.length ? ' - changed: ' + kept.join(', ') : ''));
      await shot(p, 'after-jan7-ended');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    await run('I. signed in (simulated account store): another device\'s "seen" counts; seen here goes to the account', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-30T19:00:00Z' });
      const has = await p.evaluate(() => !!(window.SL_EVENTS && SL_EVENTS.cursor && window.SL_ANN_PREF));
      ok(has, 'the account preference hook (events/cursor.js + SL_ANN_PREF) is loaded');
      // a fake Firestore: prefs/{uid} already says the announcement was seen on another device
      await p.evaluate(() => {
        const EV = SL_EVENTS; window.__writes = [];
        const doc = { exists: true, data: () => ({ cursor: { v: 2, p: JSON.stringify({ ann: 'xmas-extended-2027' }), presets: '[]', u: '{}' } }) };
        EV.db = () => Promise.resolve({ collection: () => ({ doc: () => ({ get: () => Promise.resolve(doc), set: (d) => { window.__writes.push(d); return Promise.resolve(); } }) }) });
        EV.user = () => ({ uid: 'test-user' }); EV.emit('auth', { uid: 'test-user' });
      });
      await p.waitForTimeout(600);
      ok(/^account\|/.test(await stored(p) || ''), 'the account\'s id is taken over on this device: ' + await stored(p));
      await enter(p); ok(await noAnn(p, 7000), 'so it is not shown again on this device');
      // the other way round: seen on this device -> written to the account
      await p.evaluate(() => { localStorage.removeItem('sl-ann:xmas-extended-2027'); window.__writes = []; });
      await p.evaluate(() => SL_ANN.open()); await p.waitForTimeout(300); await p.click('.sl-ann-x'); await p.waitForTimeout(500);
      const w = await p.evaluate(() => window.__writes.map((d) => JSON.parse(d.cursor.p).ann));
      ok(w.length > 0 && w.every((a) => /xmas-extended-2027/.test(a)), 'seen + dismissed here: saved in the account preferences (prefs/{uid}.cursor.p ann = ' + w[w.length - 1] + ')');
      ok(await p.evaluate(() => Object.keys(window.__writes[window.__writes.length - 1]).sort().join() === 'cursor,updated' && Object.keys(window.__writes[window.__writes.length - 1].cursor).length <= 4), 'the same document shape the Firestore rule allows (cursor + updated, at most 4 keys)');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    });
    // layouts: phones, landscape, tablet, desktop; light + dark; languages (opened by hand, so each layout is checked the same way)
    const LAY = [['phone-360', { width: 360, height: 740 }, true], ['phone-390', { width: 390, height: 844 }, true], ['landscape-844x390', { width: 844, height: 390 }, true], ['tablet-768', { width: 768, height: 1024 }, true], ['desktop-1366', { width: 1366, height: 860 }, false]];
    const LANGS = [['en', EN.t], ['de', 'Weihnachten ist noch nicht vorbei!'], ['pt-PT', 'O Natal ainda não acabou!'], ['pt', 'O Natal ainda não acabou!'], ['fr', "Noël n'est pas encore fini\u00a0!"], ['es', '¡La Navidad aún no ha terminado!'], ['ar', 'عيد الميلاد لم ينتهِ بعد!'], ['ja', 'クリスマスはまだ終わりません！']];
    await run('J. layouts x light/dark x languages: no overflow, everything reachable', async () => {
      // one page per layout and theme; the languages are switched in place with SnakeList's own language menu (the open panel
      // re-words itself - Google's translation is refused here, so what shows is the hand-written text)
      const settle = (p) => p.waitForFunction(() => { const c = document.querySelector('.sl-ann-card'); return c && c.getAnimations({ subtree: false }).every((a) => a.playState !== 'running'); }, null, { timeout: 5000 }).catch(() => {});
      for (const [n, vp, mob] of LAY) for (const dark of [false, true]) {
        const langs = dark ? [['en', EN.t]] : (n === 'phone-360' || n === 'desktop-1366' || n === 'landscape-844x390') ? LANGS : [['en', EN.t], ['de', LANGS[1][1]], ['pt-PT', LANGS[2][1]]];
        const { ctx, p } = await open(b, { time: '2026-12-29T20:00:00Z', vp, mobile: mob, dark, seed: { [KEY]: 'dismissed|1' } });
        await enter(p); await p.evaluate(() => SL_ANN.open()); await p.waitForTimeout(500); await settle(p);
        for (const [lc, title] of langs) {
          if (lc !== 'en') { await langTo(p, lc); await p.waitForTimeout(400); }
          const w = await words(p), f = await fit(p);
          ok(w && w.t === title && w.tr === 'no', n + (dark ? ' dark' : ' light') + ' ' + lc + ': the words ("' + (w && w.t) + '"), kept out of the page translation');
          ok(f.ok, n + (dark ? ' dark' : ' light') + ' ' + lc + ': fits ' + JSON.stringify(f.card) + ' ' + f.why);
          if (dark) ok(await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.sl-ann-card')).backgroundColor.match(/\d+/g).map(Number); return (c[0] + c[1] + c[2]) / 3 > 40; }), n + ' dark: the card is not near-black');
          if (lc === 'en' || ['de', 'pt-PT', 'ar'].includes(lc)) await shot(p, 'after-' + n + '-' + (dark ? 'dark' : 'light') + (lc === 'en' ? '' : '-' + lc));
        }
        ok(!p.errs.length, n + (dark ? ' dark' : ' light') + ': no page errors ' + p.errs.join(' | '));
        await ctx.close();
      }
      // a language that has no hand-written words: English, left to the page's translation
      const { ctx, p } = await open(b, { time: '2026-12-29T20:00:00Z', seed: { [KEY]: 'dismissed|1', 'sl-lang': 'sw', 'sl-lang-default': 'sw' } });
      await enter(p); await p.evaluate(() => SL_ANN.open()); await p.waitForTimeout(500);
      const w = await words(p); ok(w && w.t === EN.t && w.tr === 'yes', 'Swahili (no hand-written words): English, left to the page translation (translate=' + (w && w.tr) + ')');
      await ctx.close();
    });
    await run('K. reduced motion: a still picture (no twinkle, no fireworks bloom)', async () => {
      const { ctx, p } = await open(b, { time: '2026-12-29T20:00:00Z', reduced: true, seed: { [KEY]: 'dismissed|1' } });
      await enter(p); await p.evaluate(() => SL_ANN.open()); await p.waitForTimeout(400);
      ok(await p.evaluate(() => [...document.querySelectorAll('#sl-ann .sa-tw, #sl-ann .sa-bu, #sl-ann .sl-ann-card')].every((e) => getComputedStyle(e).animationName === 'none')), 'no animation with reduced motion');
      await p.click('.sl-ann-x'); await p.waitForFunction(() => !document.getElementById('sl-ann'), null, { timeout: 5000 }).catch(() => {});
      const kc = await p.evaluate(() => ({ el: !!document.getElementById('sl-ann'), out: !!document.querySelector('#sl-ann.sl-ann-out'), on: document.documentElement.classList.contains('sl-ann-on'), up: document.documentElement.classList.contains('xm-wl-up'), st: localStorage.getItem('sl-ann:xmas-extended-2027') }));
      ok(!kc.el && !kc.on, 'closed and cleaned up (no element, no page class left behind) ' + JSON.stringify(kc));
      await ctx.close();
    });
  } finally {
    await b.close();
    console.log('\n' + passes + ' passed, ' + fails + ' failed');
  }
})();
