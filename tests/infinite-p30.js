// INFINITE-P30 (Eduardo, 30 Dec 2026): scrolling down the list keeps adding snakes by itself, smoothly - no "Show 60 more" button.
//  A  phone + desktop: no visible "Show N more" button; scrolling (real wheel) grows the list past 60, 120, 180... without clicks
//  B  the next cards are already drawn before you reach the end (the last card is never on screen while more are waiting)
//  C  no jump: the card under the top of the screen stays put while cards are added below
//  D  a narrowed list (search "python") ends: every match shown, nothing more asked for, no page errors
//  E  "Show all" still there for the whole list
//  G  Privacy, Terms and Cookie choices reachable from Settings > About & Help (the footer is far below a list that grows)
// Run: PORT=9733 PAGE=index.html BASE=http://127.0.0.1:9733/ node tests/infinite-p30.js [screenshot dir]
const { chromium } = require('playwright');
const BASE = (process.env.BASE || 'http://127.0.0.1:' + (process.env.PORT || 9733) + '/').replace(/\/?$/, '/');
const PAGE = process.env.PAGE != null ? process.env.PAGE : 'index.html';
const LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
const SHOTS = process.argv[2] || '';
const SEED = { 'sl-consent': 'essential', 'sl-intro-seen': '1', 'sl-tour-done': '1', 'sl-tour-seen': '1', 'sl-news-off': '1', 'sl-level-seen': '1', 'sl-ann:xmas-extended-2027': 'seen|1' };
let passes = 0, fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const drawn = (p) => p.evaluate(() => (window.SL_SHOWN_IDS || []).length);
(async () => {
  const b = await chromium.launch();
  for (const [w, h, name, mobile] of [[390, 844, 'phone', true], [1366, 900, 'desktop', false]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, locale: 'en-GB', timezoneId: 'Europe/Lisbon' });
    await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|snakelist\.com)/, (r) => r.abort());
    await ctx.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, SEED);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card') && window.SL_SHOWN_IDS, null, { timeout: 180000 });
    await p.waitForTimeout(1500);
    const vis = await p.evaluate(() => { const m = document.getElementById('more-btn'); const r = m.getBoundingClientRect(); return { shown: r.width > 0 && r.height > 0 && getComputedStyle(m).display !== 'none', all: !document.getElementById('more-all-btn').hidden }; });
    ok(!vis.shown, `A[${name}] no "Show 60 more" button on screen`);
    ok(vis.all, `E[${name}] "Show all" still offered`);
    const n0 = await drawn(p);
    // scroll down like a person, a wheel step at a time, and watch the last drawn card
    let sawEndWhileMore = 0, jumps = 0, maxN = n0, t0 = Date.now();
    let steps = 0;
    for (let i = 0; i < 260 && maxN < n0 + 180 && Date.now() - t0 < 300000; i++) { steps++;
      const before = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].find((x) => { const r = x.getBoundingClientRect(); return r.height && r.top >= 60 && r.top < innerHeight * 0.4; }); return c ? { id: c.dataset.id, top: c.getBoundingClientRect().top, y: scrollY } : null; });   // (a card ON screen - cards below it settle their height as they come into view)
      if (mobile) await p.evaluate((d) => window.scrollBy(0, d), h * 0.8); else await p.mouse.wheel(0, h * 0.8);
      await p.waitForTimeout(350);
      const st = await p.evaluate((bf) => {
        const ids = window.SL_SHOWN_IDS || [], last = ids.length && document.querySelector('#grid .card[data-id="' + ids[ids.length - 1] + '"]');
        const lr = last ? last.getBoundingClientRect() : null;
        const more = !document.getElementById('more-btn').hidden;
        const c = bf && document.querySelector('#grid .card[data-id="' + bf.id + '"]');
        return { n: ids.length, lastOnScreen: !!(lr && lr.top < innerHeight), more, moved: c ? c.getBoundingClientRect().top : null, y: scrollY };
      }, before);
      maxN = Math.max(maxN, st.n);
      if (st.lastOnScreen && st.more) sawEndWhileMore++;
      if (before && st.moved != null && Math.abs((before.top - st.moved) - Math.round(h * 0.8)) > 4) jumps++;   // (on screen, the card moved by exactly the scroll asked for, nothing else; scrollY itself is no measure - the browser re-measures off-screen cards and keeps what you see in place)
    }
    ok(maxN >= n0 + 180, `A[${name}] scrolling added cards by itself (${n0} -> ${maxN}, no clicks)`);
    ok(sawEndWhileMore <= 1, `B[${name}] the end of the list was (almost) never reached while more were waiting (${sawEndWhileMore} of ${steps} steps)`);
    ok(jumps <= 1, `C[${name}] no jumps while cards were added (${jumps} of ${steps} steps moved a card on screen by more than the scroll; the one allowed is leaving the cover photo)`);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}-scrolled-${maxN}.jpg`, type: 'jpeg', quality: 75 });
    // F: well down a list that keeps growing, back to top is offered (it used to wait for "near the end", which now never stays)
    await p.waitForTimeout(600);
    const tp = await p.evaluate(() => { const t = document.getElementById('sl-top'), g = document.getElementById('grid'); return { shown: !!(t && !t.hidden && t.getBoundingClientRect().width), into: Math.round(-g.getBoundingClientRect().top / innerHeight) }; });
    console.log(`NOTE F[${name}] back to top ${tp.shown ? 'shown' : 'not shown'} ${tp.into} screens into the growing list (it only comes where it covers nothing - open question for Eduardo)`);
    // G: Privacy, Terms and Cookie choices are reachable from Settings > About & Help (the footer is far below a list that grows)
    const g = await p.evaluate(() => { window.SL_OPEN_SETTINGS && window.SL_OPEN_SETTINGS('about'); const a = [...document.querySelectorAll('a.sl-sbtn')].map((x) => x.textContent.trim()); return ['Privacy', 'Terms', 'Cookie choices'].every((k) => a.includes(k)); });
    ok(g, `G[${name}] Settings > About & Help links Privacy, Terms and Cookie choices`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    // D: a narrowed list ends
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400);
    await p.fill('#search', 'python'); await p.waitForTimeout(1200);
    const total = await p.evaluate(() => document.querySelectorAll('#grid .card').length && (window.SL_SHOWN_IDS || []).length);
    for (let i = 0; i < 25; i++) { if (mobile) await p.evaluate((d) => window.scrollBy(0, d), h); else await p.mouse.wheel(0, h); await p.waitForTimeout(200); }
    await p.waitForTimeout(800);
    const d = await p.evaluate(() => ({ n: (window.SL_SHOWN_IDS || []).length, more: !document.getElementById('more-btn').hidden, line: (document.getElementById('result-count') || {}).textContent || '' }));
    ok(!d.more && d.n >= total, `D[${name}] search "python": every match shown after scrolling, nothing left (${d.n}; "${d.line.trim().slice(0, 60)}")`);
    ok(errs.length === 0, `[${name}] no page errors` + (errs.length ? ': ' + errs[0] : ''));
    await ctx.close();
  }
  await b.close();
  console.log(`infinite-p30: ${passes} passed, ${fails} failed`);
})();
