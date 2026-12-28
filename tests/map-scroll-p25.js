// map-scroll-p25 (25 Dec 2026, D25-MAPSCROLL) - Eduardo: "On mobile snakelist when clicking a country in map it doesn't let you
// see more species by scrolling fix this."  Before: on a phone the country's sheet showed "455 species" as one sideways strip with
// one card in view, and an upward swipe did nothing (no scroll, the sheet stayed at half height); pulled up, it was still a strip.
// Every gesture here is a real touch through the browser's input pipeline (CDP Input.dispatchTouchEvent: the browser itself
// decides what scrolls, exactly as for a finger; Input.synthesizeScrollGesture is also tried, but this headless build does not
// deliver its touch moves to the page, so it is reported, not relied on).
//  P PHONES  360x780 (dark), 390x844, 412x915, upright (the map's bottom sheet): Brazil -> half sheet with "Swipe up to see all
//            455 species"; the map still pans and zooms above it and its + / - / reset buttons are not covered; a swipe up on the
//            list (and on the header) pulls the sheet up; pulled up the species are a grid (2 a row on phones, 3 on wider) of
//            equal cards (one photo height, cover-cropped, the buttons at one height inside each card) that a swipe scrolls up and
//            down inside the sheet: scrollTop grows and later species come into view, built lazily (a few dozen cards at most);
//            the page behind never scrolls; the last species is reachable above the bottom bar; a swipe down at the top of the
//            list, or on the header, puts it back to half; the grab handle still cycles the sizes and "Swipe up..." pulls it up
//  F FAST    the USA list: swiping through it builds only the cards near the view, with no long main-thread stall
//  W WIDER   844x390 (a phone on its side) and 768x1024 (tablet): the panel below the map (not a sheet); a swipe inside the
//            species list scrolls it and later species appear; on its side the list is never taller than the screen
//  S SHOTS   screenshots (light + dark) for docs/evidence/map-scroll-p25 when a folder is given
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/map-scroll-p25.js [shot-dir]   (PART=P,F,W)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:' + (process.env.PORT || 9871) + '/';
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'P,F,W').split(',');
const SHOTS = process.argv[2] || '';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(b, w, h, o) {
  o = o || {};
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, locale: 'en-GB', colorScheme: o.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(([k, dark]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
  }, [SKIP, !!o.dark]);
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(1200);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(500);
  p.cdp = await ctx.newCDPSession(p);
  return { ctx, p };
}
async function toMap(p, cc) {
  await p.evaluate(() => document.getElementById('tab-map').click());
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && window.SL_MAP_SELECT_COUNTRY, null, { timeout: 40000 });
  await p.evaluate(() => window.scrollTo(0, document.getElementById('globe-stage').getBoundingClientRect().top + scrollY - 90));
  await p.waitForTimeout(600);
  await p.evaluate((c) => window.SL_MAP_SELECT_COUNTRY(c), cc);
  await p.waitForFunction(() => { const c = document.getElementById('country-panel'); return c && !c.hidden && document.querySelectorAll('#cp-list > .cp-sp > .cpc-card').length > 0; }, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1800);
}
async function shot(p, name) { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 80 }); }
// a finger: down, a few moves, up (the browser scrolls / the page's own handlers react exactly as for a real touch)
async function swipe(p, x, y0, dy, dx, steps, ms) {
  dx = dx || 0; steps = steps || 10; ms = ms || 220;
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= steps; i++) { await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / steps, y: y0 + dy * i / steps }] }); await sleep(ms / steps); }
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(700);
}
const state = (p) => p.evaluate(() => {
  const cp = document.getElementById('country-panel'), L = document.getElementById('cp-list'), lr = L.getBoundingClientRect(), n = document.getElementById('sl-bnav'), ncs = n ? getComputedStyle(n) : null;
  const navTop = !n || ncs.display === 'none' || ncs.visibility === 'hidden' ? innerHeight : Math.round(n.getBoundingClientRect().top);
  const rows = [...L.querySelectorAll(':scope > .cp-sp')], cs = getComputedStyle(L), m = document.querySelector('.p25-more');
  const vis = rows.map((r, i) => [i, r.getBoundingClientRect()]).filter(([, r]) => r.bottom > lr.top + 4 && r.top < lr.bottom - 4 && r.right > lr.left + 4 && r.left < lr.right - 4).map(([i]) => i);
  return { st: cp.getAttribute('data-sheet') || '', sheet: cp.classList.contains('slm-sheet'), flow: cs.gridAutoFlow, cols: cs.gridTemplateColumns.split(' ').length, oy: cs.overflowY,
    top: L.scrollTop, left: L.scrollLeft, sh: L.scrollHeight - L.clientHeight, lt: lr.top, lb: lr.bottom, lh: lr.height, navTop, win: Math.round(scrollY), rows: rows.length,
    built: L.querySelectorAll(':scope > .cp-sp > .cpc-card').length, vis, more: m && !m.hidden && m.offsetHeight ? m.textContent.trim() : '', H: innerHeight,
    sheetTop: Math.round(cp.getBoundingClientRect().top) };
});
const cards = (p) => p.evaluate(() => {
  const L = document.getElementById('cp-list'), lr = L.getBoundingClientRect();
  return [...L.querySelectorAll(':scope > .cp-sp > .cpc-card')].map((c) => { const r = c.getBoundingClientRect(), b = getComputedStyle(c, '::before'), bt = c.querySelector('.card-bottom'), br = bt.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, h: Math.round(r.height), w: Math.round(r.width), ph: Math.round(parseFloat(b.height)), bs: b.backgroundSize, clip: c.scrollHeight - c.clientHeight, btn: Math.round(br.bottom - r.top), inList: r.top >= lr.top - 1 && r.bottom <= lr.bottom + 1 };
  }).filter((c) => c.inList);
});
const mid = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), t: r.top, b: r.bottom }; }, sel);
const view = (p) => p.evaluate(() => { const v = window.SL_MAP_VIEW && window.SL_MAP_VIEW(); return v ? { w: v.w, e: v.e, n: v.n, s: v.s } : null; });

(async () => {
  const b = await chromium.launch();
  try {
    /* ---------------------------------------------------------------- P PHONES */
    if (PART.includes('P')) {
      for (const [w, h, dark] of [[390, 844, false], [360, 780, true], [412, 915, false]]) {
        const T = `P ${w}x${h}${dark ? ' dark' : ''}`;
        const { ctx, p } = await open(b, w, h, { dark });
        await toMap(p, 'br');
        let s = await state(p);
        ok(s.sheet && s.st === 'half', `${T}: Brazil opens the bottom sheet at half height (${s.st})`);
        ok(/Swipe up to see all 455 species/.test(s.more), `${T}: it says more species exist: "${s.more}"`);
        await shot(p, `after-half-${w}${dark ? '-dark' : ''}`);
        // synthesizeScrollGesture (reported only: this headless build does not deliver its touch moves to the page)
        const lm = await mid(p, '#cp-list');
        await p.cdp.send('Input.synthesizeScrollGesture', { x: lm.x, y: lm.y, yDistance: -250, speed: 800, gestureSourceType: 'touch' }).catch(() => {});
        await p.waitForTimeout(700);
        const sg = await state(p);
        console.log(`info ${T}: after Input.synthesizeScrollGesture (touch) the sheet is "${sg.st}" (headless shell: its touch moves are not dispatched)`);
        if (sg.st !== 'half') { await p.evaluate(() => window.SL_MAP_SHEET.current().set('half')); await p.waitForTimeout(700); }
        // the map above the half sheet: its buttons are not covered, it pans with a finger and zooms with +
        const ctl = await p.evaluate(() => ['globe-in', 'globe-out'].map((id) => { const e = document.getElementById(id); if (!e || !e.offsetParent) return id + ':hidden'; const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return hit && (hit === e || e.contains(hit)) ? 'ok' : id + ':covered'; }));
        ok(ctl.every((x) => x === 'ok'), `${T}: the map's zoom buttons are not covered by the half sheet (${ctl})`);
        const g = await mid(p, '#globe'), v0 = await view(p);
        const panY = Math.round(Math.max(g.t + 40, Math.min(s.sheetTop - 60, g.t + 160)));
        await swipe(p, Math.round(w / 2), panY, 0, -120, 10, 260);
        const v1 = await view(p);
        ok(v0 && v1 && Math.abs(v1.w - v0.w) > 0.5, `${T}: a finger drag on the map above the half sheet pans it (west edge ${v0 && v0.w.toFixed(1)} -> ${v1 && v1.w.toFixed(1)})`);
        await p.touchscreen.tap((await mid(p, '#globe-in')).x, (await mid(p, '#globe-in')).y); await p.waitForTimeout(900);
        const v2 = await view(p);
        ok(v1 && v2 && (v2.e - v2.w) < (v1.e - v1.w) - 0.5, `${T}: tapping + zooms in with the sheet at half height (span ${(v1.e - v1.w).toFixed(1)} -> ${(v2.e - v2.w).toFixed(1)})`);
        s = await state(p);
        ok(s.st === 'half', `${T}: the sheet stayed at half height while the map was used (${s.st})`);
        // swipe up on the list -> pulled up
        const win0 = s.win;
        const lm2 = await mid(p, '#cp-list');
        await swipe(p, Math.round(w / 2), lm2.y, -260);
        s = await state(p);
        ok(s.st === 'expanded', `${T}: a swipe up on the species list pulls the sheet up (${s.st})`);
        ok(s.win === win0, `${T}: the page behind did not scroll (scrollY ${win0} -> ${s.win})`);
        ok(s.flow.indexOf('row') === 0 && s.oy === 'auto' && s.cols === (w >= 560 ? 3 : 2), `${T}: pulled up, the species are a vertical grid, ${s.cols} a row (flow ${s.flow}, overflow-y ${s.oy})`);
        ok(s.lb <= s.navTop + 1, `${T}: the list ends above the bottom bar (list ${Math.round(s.lb)}, bar ${s.navTop})`);
        const c = await cards(p);
        const hs = [...new Set(c.map((x) => x.h))], phs = [...new Set(c.map((x) => x.ph))], bts = [...new Set(c.map((x) => x.btn))];
        ok(c.length >= 2 && hs.length === 1 && phs.length === 1, `${T}: ${c.length} whole cards in view, one card height (${hs}), one photo height (${phs})`);
        ok(c.every((x) => /cover/.test(x.bs)), `${T}: photos cover-cropped (${c[0] && c[0].bs})`);
        ok(c.every((x) => x.clip <= 1) && bts.length === 1, `${T}: every card's buttons inside it, at one height (${bts})`);
        await shot(p, `after-expanded-${w}${dark ? '-dark' : ''}`);
        // swipe within the list: it scrolls (inside the sheet only), later species come into view
        const vis0 = s.vis, top0 = s.top;
        for (let i = 0; i < 3; i++) await swipe(p, Math.round(w / 2), Math.round(s.lt + s.lh * 0.8), -Math.round(s.lh * 0.55), 0, 8, 160);
        await p.waitForTimeout(500);
        const s2 = await state(p);
        ok(s2.top > top0 + 200, `${T}: swiping up in the list scrolls it (scrollTop ${top0} -> ${s2.top} of ${s2.sh})`);
        ok(Math.max(...s2.vis) > Math.max(...vis0) + 2, `${T}: later species come into view (in view: #${vis0.join(',')} -> #${s2.vis.join(',')})`);
        ok(s2.st === 'expanded' && s2.win === win0, `${T}: the sheet stays pulled up and the page behind did not scroll (scrollY ${s2.win})`);
        ok(s2.built < 40 && s2.built >= s2.vis.length, `${T}: cards built lazily: ${s2.built} of ${s2.rows} rows built`);
        await shot(p, `after-scrolled-${w}${dark ? '-dark' : ''}`);
        // the last species: reachable above the bottom bar
        await p.evaluate(() => { const L = document.getElementById('cp-list'); L.scrollTop = L.scrollHeight; }); await p.waitForTimeout(900);
        await swipe(p, Math.round(w / 2), Math.round(s.lt + s.lh * 0.7), -200, 0, 8, 160);
        const last = await p.evaluate(() => { const L = document.getElementById('cp-list'), lr = L.getBoundingClientRect(), k = [...L.querySelectorAll(':scope > .cp-sp')], e = k[k.length - 1], er = e.getBoundingClientRect(), bt = e.querySelector('.card-bottom'), n = document.getElementById('sl-bnav'), ncs = getComputedStyle(n);
          return { n: k.length, top: er.top, bottom: er.bottom, btn: bt ? bt.getBoundingClientRect().bottom : 1e9, lt: lr.top, lb: lr.bottom, nav: ncs.display === 'none' || ncs.visibility === 'hidden' ? innerHeight : n.getBoundingClientRect().top, win: Math.round(scrollY) }; });
        ok(last.top >= last.lt - 1 && last.bottom <= last.lb + 1 && last.btn <= last.nav, `${T}: the last of ${last.n} species is fully in view, its buttons above the bar (${Math.round(last.btn)} <= ${Math.round(last.nav)})`);
        ok(last.win === win0, `${T}: swiping past the end of the list does not scroll the page behind (scrollY ${last.win})`);
        // back to the top, then a swipe down on the list puts the sheet back to half
        await p.evaluate(() => { document.getElementById('cp-list').scrollTop = 0; }); await p.waitForTimeout(600);
        const s3 = await state(p);
        await swipe(p, Math.round(w / 2), Math.round(s3.lt + 40), 260);
        let s4 = await state(p);
        ok(s4.st === 'half' && s4.flow.indexOf('column') === 0, `${T}: a swipe down at the top of the list puts the sheet back to half height, the sideways peek again (${s4.st}, ${s4.flow})`);
        ok(s4.win === win0, `${T}: the page behind did not scroll (scrollY ${s4.win})`);
        // the header drags too
        let hd = await mid(p, '#cp-sub');
        await swipe(p, Math.round(w / 2), hd.y, -220);
        s4 = await state(p);
        ok(s4.st === 'expanded', `${T}: a swipe up on the words under the title pulls the sheet up (${s4.st})`);
        hd = await mid(p, '#country-panel .cp-head');
        await swipe(p, 60, hd.y, 220);
        s4 = await state(p);
        ok(s4.st === 'half' && s4.win === win0, `${T}: a swipe down on the header puts it back to half (${s4.st}, scrollY ${s4.win})`);
        // a sideways swipe on the half strip still moves it sideways (and leaves the sheet alone)
        const lm3 = await mid(p, '#cp-list');
        await swipe(p, Math.round(w * 0.8), lm3.y, 0, -Math.round(w * 0.5));
        s4 = await state(p);
        ok(s4.left > 40 && s4.st === 'half', `${T}: a sideways swipe on the half sheet's strip scrolls it sideways (scrollLeft ${s4.left}, ${s4.st})`);
        // the grab handle and "Swipe up to see all" (taps)
        const gr = await mid(p, '#country-panel .slm-grab');
        await p.touchscreen.tap(gr.x, gr.y); await p.waitForTimeout(700);
        const a1 = (await state(p)).st;
        await p.touchscreen.tap((await mid(p, '#country-panel .slm-grab')).x, (await mid(p, '#country-panel .slm-grab')).y); await p.waitForTimeout(700);
        const a2 = (await state(p)).st;
        await p.touchscreen.tap((await mid(p, '#country-panel .slm-grab')).x, (await mid(p, '#country-panel .slm-grab')).y); await p.waitForTimeout(700);
        const a3 = (await state(p)).st;
        ok(a1 === 'expanded' && a2 === 'collapsed' && a3 === 'half', `${T}: tapping the grab handle still cycles half -> ${a1} -> ${a2} -> ${a3}`);
        const mo = await mid(p, '.p25-more');
        await p.touchscreen.tap(mo.x, mo.y); await p.waitForTimeout(700);
        ok((await state(p)).st === 'expanded', `${T}: tapping "Swipe up to see all" pulls the sheet up too`);
        ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
    /* ---------------------------------------------------------------- F FAST: a long list */
    if (PART.includes('F')) {
      const { ctx, p } = await open(b, 390, 844);
      await toMap(p, 'us');
      await p.evaluate(() => { window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: false }); } catch (e) {} });
      const lm = await mid(p, '#cp-list');
      await swipe(p, 195, lm.y, -260);
      let s = await state(p);
      ok(s.st === 'expanded' && s.rows > 100, `F USA: ${s.rows} species, the sheet pulled up by a swipe (${s.st})`);
      const t0 = Date.now();
      for (let i = 0; i < 8; i++) await swipe(p, 195, Math.round(s.lt + s.lh * 0.85), -Math.round(s.lh * 0.7), 0, 6, 120);
      const dt = Date.now() - t0;
      const s2 = await state(p), lt = await p.evaluate(() => window.__lt);
      ok(s2.top > 1500 && s2.built < 40, `F USA: 8 swipes scroll ${s2.top}px with ${s2.built} cards built (lazy) in ${dt} ms`);
      ok(!lt.some((x) => x > 250), `F USA: no long main-thread stall while swiping (long tasks: ${lt.join(', ') || 'none'})`);
      ok(p.errs.length === 0, `F USA: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
      await ctx.close();
    }
    /* ---------------------------------------------------------------- W WIDER: on its side, tablet */
    if (PART.includes('W')) {
      for (const [w, h] of [[844, 390], [768, 1024]]) {
        const T = `W ${w}x${h}`;
        const { ctx, p } = await open(b, w, h);
        await toMap(p, 'br');
        await p.evaluate(() => { const L = document.getElementById('cp-list'); window.scrollTo(0, L.getBoundingClientRect().top + scrollY - 12); }); await p.waitForTimeout(800);
        const s = await state(p);
        ok(!s.sheet && s.oy === 'auto' && s.flow.indexOf('row') === 0, `${T}: the panel below the map (not a sheet), a species grid that scrolls up and down (${s.flow}, ${s.oy})`);
        if (h < 500) ok(s.lh <= h - 20, `${T}: the list is never taller than the screen, so its end can be reached (${Math.round(s.lh)} <= ${h - 20})`);
        await swipe(p, Math.round(w / 2), Math.round(Math.min(s.lb, h) - 40), -Math.round(Math.min(s.lh, h) * 0.6), 0, 8, 160);
        await swipe(p, Math.round(w / 2), Math.round(Math.min(s.lb, h) - 40), -Math.round(Math.min(s.lh, h) * 0.6), 0, 8, 160);
        const s2 = await state(p);
        ok(s2.top > s.top + 100 && Math.max(...s2.vis) > Math.max(...s.vis), `${T}: a swipe inside the list scrolls it (scrollTop ${s.top} -> ${s2.top}), later species in view (#${s.vis.slice(-2)} -> #${s2.vis.slice(-2)})`);
        await shot(p, `after-${w}x${h}`);
        ok(p.errs.length === 0, `${T}: no page errors (${p.errs.slice(0, 2).join(' | ')})`);
        await ctx.close();
      }
    }
  } catch (e) { ok(false, 'crashed: ' + (e.stack || e).toString().slice(0, 400)); }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})();
