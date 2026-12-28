// audit-p22 (22 Dec 2026, docs/quality/audit-p22.md): functional / layout bug fixes and a general sweep.
//  A. TIP    the one-time "New to the map?" guide offer leaves when another tab is opened (in-page tabs and the phones' bottom bar)
//  B. PLUS   closing the Plus page (Esc, its Back button, the browser's Back) leaves no "#plus" in the address and no dead Back step
//  C. TAPS   touch screens: a card's Want to see / bell answer a tap area >= 40 px (drawn size unchanged)
//  D. XTASKS Christmas Tasks at 320 px: the "Door N is ready" row puts its button under the text (no 2-word-a-line column)
//  E. MAP    phone on its side, full-screen map: the fold button is there and folding gives the map more room
//  F. SWEEP  phones 320/360/390/430, landscape 844x390, tablets 768/1024, desktops 1366/1920, light + dark: no page errors,
//            no sideways scroll, no two fixed controls on top of each other, on the home screen and every tab
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/audit-p22.js  (PART=A,B,...)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9581) + '/';
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'A,B,C,D,E,F').split(',');
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

async function open(b, w, h, o) {
  o = o || {};
  const mob = o.mob != null ? o.mob : w <= 1024;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, timezoneId: 'Europe/London', locale: 'en-GB', colorScheme: o.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    if (r.request().url().startsWith('https://api.country.is/')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ip: '203.0.113.9', country: 'GB' }) });
    return r.abort();
  });
  await p.addInitScript(([k, dark]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    if (dark) localStorage.setItem('snakelist.theme', 'dark');
  }, [SKIP, !!o.dark]);
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(1500);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForFunction(() => window.__heroEntered || !document.querySelector('#sl-hero:not([hidden])'), null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1200);
  return { ctx, p };
}
const tipOn = (p) => p.evaluate(() => !!document.querySelector('.sl-tour-tip.on'));
const sweep = (p) => p.evaluate(() => {
  const vis = (e) => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const iw = innerWidth, ih = innerHeight, fixed = [];
  document.querySelectorAll('body *').forEach((e) => {
    const s = getComputedStyle(e); if (s.position !== 'fixed' || !vis(e) || s.pointerEvents === 'none') return;
    const r = e.getBoundingClientRect(); if (r.width * r.height > iw * ih * 0.35) return;
    if (r.bottom < 0 || r.top > ih || r.right < 0 || r.left > iw) return;
    if (e.closest('.ac-toast, .ac-reveal, [role=status], .sl-toast')) return; // (short-lived notices)
    fixed.push({ e, id: e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].slice(0, 2).join('.'), r });
  });
  const over = [];
  for (let i = 0; i < fixed.length; i++) for (let j = i + 1; j < fixed.length; j++) {
    const a = fixed[i], c = fixed[j]; if (a.e.contains(c.e) || c.e.contains(a.e)) continue;
    const x = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left), y = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top);
    if (x > 4 && y > 4) over.push(a.id + ' x ' + c.id);
  }
  return { sw: document.documentElement.scrollWidth, iw, over };
});

(async () => {
  const b = await chromium.launch();
  try {
    if (PART.includes('A')) {
      for (const [w, h, via] of [[390, 844, 'bottom bar'], [390, 844, 'tab'], [1366, 768, 'tab']]) {
        const { ctx, p } = await open(b, w, h);
        await p.click('#tab-map'); await p.waitForTimeout(4000);
        ok(await tipOn(p), `${w}px: opening the Map offers its guide ("New to the map?")`);
        if (via === 'bottom bar') await p.click('#sl-bnav button:nth-child(4)'); else { await p.evaluate(() => scrollTo(0, 0)); await p.click('#tab-quiz'); }
        await p.waitForTimeout(1200);
        ok(!(await tipOn(p)), `${w}px: the map's guide offer leaves when the Quiz is opened from the ${via}`);
        await p.click('#tab-cam').catch(() => {}); await p.waitForTimeout(4000);
        if (await tipOn(p)) { await p.evaluate(() => scrollTo(0, 0)); await p.click('#tab-cabin').catch(() => {}); await p.waitForTimeout(1500); ok(!(await tipOn(p)), `${w}px: the Camera's guide offer leaves when the Christmas Cabin is opened`); }
        ok(p.errs.length === 0, `${w}px: no page errors (${p.errs.join('; ')})`);
        await ctx.close();
      }
    }
    if (PART.includes('B')) {
      for (const [w, h] of [[390, 844], [1366, 768]]) {
        const { ctx, p } = await open(b, w, h);
        const st = () => p.evaluate(() => ({ hash: location.hash, open: !!document.getElementById('sl-plus-page') && !document.getElementById('sl-plus-page').hidden, len: history.length }));
        const s0 = await st();
        await p.click('.slp-btn'); await p.waitForTimeout(1500);
        let s = await st(); ok(s.open && s.hash === '#plus', `${w}px: Learn more opens the Plus page (#plus)`);
        const txt = await p.evaluate(() => document.getElementById('sl-plus-page').textContent);
        ok(/coming soon/i.test(txt) && !/subscribe now/i.test(txt), `${w}px: the Plus page still says Coming soon`);
        await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
        s = await st(); ok(!s.open && s.hash === '', `${w}px: Esc closes it and the address has no #plus (hash "${s.hash}")`);
        ok(s.len === s0.len + 1 || s.len === s0.len, `${w}px: no extra history step left (length ${s0.len} -> ${s.len})`);
        await p.click('.slp-btn'); await p.waitForTimeout(1500);
        await p.click('#sl-plus-page [data-act="close"]'); await p.waitForTimeout(1500);
        s = await st(); ok(!s.open && s.hash === '', `${w}px: its Back button closes it, no #plus left`);
        await p.click('.slp-btn'); await p.waitForTimeout(1500);
        await p.goBack(); await p.waitForTimeout(1500);
        s = await st(); ok(!s.open && s.hash === '' && /index\.html|\/$/.test(p.url()), `${w}px: the browser's Back closes it and stays on SnakeList`);
        ok(p.errs.length === 0, `${w}px: no page errors`);
        await ctx.close();
      }
    }
    if (PART.includes('C')) {
      for (const [w, h] of [[390, 844], [768, 1024], [1024, 1366]]) {
        const { ctx, p } = await open(b, w, h);
        const id = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].find((c) => c.getBoundingClientRect().height > 100 && !c.classList.contains('done')); c.scrollIntoView({ block: 'center' }); return c.id; });
        await p.waitForTimeout(600);
        const m = await p.evaluate((id) => {
          const c = document.getElementById(id);
          const span = (e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2; let lo = r.top, hi = r.bottom;
            for (let y = r.top - 14; y < r.top; y++) { const h = document.elementFromPoint(x, y); if (h && (h === e || e.contains(h))) { lo = y; break; } }
            for (let y = r.bottom + 14; y > r.bottom; y--) { const h = document.elementFromPoint(x, y); if (h && (h === e || e.contains(h))) { hi = y; break; } }
            return { drawn: Math.round(r.height), tap: Math.round(hi - lo) }; };
          return { wish: span(c.querySelector('.wish-btn')), bell: span(c.querySelector('.follow-btn')) };
        }, id);
        ok(m.wish.tap >= 40, `${w}px touch: Want to see answers a ${m.wish.tap} px tall tap (drawn ${m.wish.drawn} px)`);
        ok(m.bell.tap >= 40, `${w}px touch: the bell answers a ${m.bell.tap} px tall tap (drawn ${m.bell.drawn} px)`);
        ok(m.wish.drawn <= 30 && m.bell.drawn <= 36, `${w}px: the buttons are drawn the same size as before`);
        // the bigger tap area must not swallow a tap on the card's other buttons
        const before = await p.evaluate((id) => document.getElementById(id).className, id);
        await p.click('#' + id + ' .wish-btn'); await p.waitForTimeout(700);
        ok(await p.evaluate((id) => document.getElementById(id).classList.contains('wish'), id), `${w}px: tapping Want to see still works`);
        await p.click('#' + id + ' .seen-btn'); await p.waitForTimeout(700);
        ok(await p.evaluate((id) => document.getElementById(id).classList.contains('done'), id), `${w}px: Mark Seen still works (card was "${before}")`);
        await ctx.close();
      }
      { const { ctx, p } = await open(b, 1366, 768, { mob: false });
        const r = await p.evaluate(() => { const c = [...document.querySelectorAll('#grid .card')].find((c) => c.getBoundingClientRect().height > 100); c.scrollIntoView({ block: 'center' }); const e = c.querySelector('.wish-btn'); return getComputedStyle(e, '::after').content; });
        ok(r === 'none' || r === 'normal', `1366px mouse: no extra tap area added (::after ${r})`);
        await ctx.close(); }
    }
    if (PART.includes('D')) {
      for (const w of [320, 360, 430]) {
        const { ctx, p } = await open(b, w, 700);
        await p.click('.sl-ev-xn:nth-of-type(2)'); await p.waitForTimeout(1500);
        const r = await p.evaluate(() => { const row = document.querySelector('#xt-panel .xt-adv'); if (!row) return null; const t = row.querySelector('span').getBoundingClientRect(), bt = row.querySelector('.xt-btn').getBoundingClientRect(); return { tw: Math.round(t.width), below: bt.top >= t.bottom - 1, rw: Math.round(row.getBoundingClientRect().width) }; });
        if (!r) { ok(true, `${w}px: no "Door is ready" row today (nothing to check)`); await ctx.close(); continue; }
        ok(r.tw >= r.rw * (w <= 400 ? 0.7 : 0.45), `${w}px: the Door row's text is not squeezed (${r.tw} of ${r.rw} px)`);
        if (w <= 400) ok(r.below, `${w}px: its button sits under the text`);
        await ctx.close();
      }
    }
    if (PART.includes('E')) {
      const { ctx, p } = await open(b, 844, 390);
      await p.click('#tab-map'); await p.waitForTimeout(3500); await p.evaluate(() => { const x = document.querySelector('.sl-tour-tip .x'); if (x) x.click(); });
      await p.click('#globe-full'); await p.waitForTimeout(1500);
      const mh = () => p.evaluate(() => Math.round(document.querySelector('.globe-stage.full').getBoundingClientRect().height));
      const h0 = await mh();
      const f = await p.$('#sl-mx-fold'); ok(f && await f.isVisible(), '844x390 full-screen map: the fold button is there');
      await p.click('#sl-mx-fold'); await p.waitForTimeout(800);
      const h1 = await mh(); ok(h1 > h0 + 30, `844x390: folding the tools gives the map more room (${h0} -> ${h1} px)`);
      await p.click('#sl-mx-fold'); await p.waitForTimeout(500);
      ok(await p.evaluate(() => !!document.querySelector('#mx-bar:not(.sl-mx-folded)')), '844x390: unfolding brings the tools back');
      await p.keyboard.press('Escape'); await p.waitForTimeout(800);
      ok(!(await p.evaluate(() => !!document.querySelector('.globe-stage.full'))), '844x390: Esc leaves full screen');
      await ctx.close();
      const q = await open(b, 1366, 768, { mob: false });
      await q.p.click('#tab-map'); await q.p.waitForTimeout(3000);
      ok(!(await q.p.evaluate(() => { const f = document.getElementById('sl-mx-fold'); return !!f && f.getBoundingClientRect().width > 0; })), '1366px: no fold button on a computer (unchanged)');
      await q.ctx.close();
    }
    if (PART.includes('F')) {
      const VPS = [[320, 568], [360, 780], [390, 844], [430, 932], [844, 390], [768, 1024], [1024, 1366], [1366, 768], [1920, 1080]];
      for (const [w, h] of VPS) for (const dark of [false, true]) {
        if (dark && ![390, 768, 1366].includes(w)) continue;
        const tag = `${w}x${h}${dark ? ' dark' : ''}`;
        const { ctx, p } = await open(b, w, h, { dark });
        let bad = [];
        for (const t of ['home', 'guide', 'sightings', 'wish', 'follow', 'map', 'quiz', 'cam', 'cabin']) {
          if (t !== 'home') { await p.evaluate(() => scrollTo(0, 0)); const e = await p.$('#tab-' + t); if (!e) continue; await e.click().catch(() => {}); await p.waitForTimeout(t === 'map' ? 2500 : 900); }
          const s = await sweep(p);
          if (s.sw > s.iw) bad.push(`${t}: sideways scroll ${s.sw}/${s.iw}`);
          if (s.over.length) bad.push(`${t}: ${s.over.join(', ')}`);
        }
        ok(!bad.length, `${tag}: no sideways scroll, no fixed controls on top of each other (${bad.join('; ')})`);
        ok(p.errs.length === 0, `${tag}: no page errors (${p.errs.join('; ').slice(0, 300)})`);
        await ctx.close();
      }
    }
  } finally { await b.close(); }
  console.log(`\n${passes} passed, ${fails} failed`);
})();
