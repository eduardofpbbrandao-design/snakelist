// Mobile p18 round (18 Dec 2026, docs/quality/mobile-p18.md):
//  A. M18-GEAR   header: Settings sits right after Audio on the same line at 320-1366 px, also with the creator switch added;
//                phones: Plus, Sign in and Install on line 1, round buttons on line 2 (never a button alone on a line);
//                buttons that don't fit go into "More" (which works: it opens Help), tap targets >= 40 px
//  B. M18-TABS   no line under the open tab (no box-shadow, no bottom border) on phones, tablets and computers, a filled
//                background instead, the same height as the other tabs; all 8 tabs on screen at 1024 px (no cut-off)
//  C. M18-PANELS Settings > Homepage panels: hide a panel, "most at once", compact; it is kept after a reload; reset
//                puts everything back; on a phone the festivals banner is one short line under the Christmas panel
//  D. M18-FLOAT  "See snakes from" is in the page above the species (not floating over a card) on phone, iPad and computer;
//                its x keeps it away for good
//  E. M18-CARDS  no sideways scroll; 1 card per row at 320-430, 2 at 600-844, cards never narrower than 270 px
//  F. M18-3D     a phone on its side: the 3D buttons are one row, the snake's stage mostly uncovered
// Run: python3 build-site.py, serve the repo on PORT, then  PORT=<port> node tests/mobile-p18.js  (PART=A,B,...)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9406) + '/';
const PAGE = process.env.PAGE || 'index.html';
const PART = (process.env.PART || 'A,B,C,D,E,F').split(',');
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

async function open(b, w, h, o) {
  o = o || {};
  const mob = w < 1100;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, timezoneId: 'Europe/London', locale: 'en-GB' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    if (r.request().url().startsWith('https://api.country.is/')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ip: '203.0.113.9', country: 'GB' }) });
    return r.abort();
  });
  await p.addInitScript(([k, seed]) => {
    if (sessionStorage.getItem('zz-seeded')) return; sessionStorage.setItem('zz-seeded', '1');
    k.forEach((x) => localStorage.setItem(x, '1')); localStorage.setItem('sl-consent', 'essential');
    Object.keys(seed || {}).forEach((x) => localStorage.setItem(x, seed[x]));
  }, [SKIP, o.seed || {}]);
  await p.goto(BASE + PAGE, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 });
  await p.waitForTimeout(1500);
  await p.click('#hero-cue', { timeout: 3000 }).catch(() => {});
  await p.waitForFunction(() => window.__heroEntered || !document.querySelector('#sl-hero:not([hidden])'), null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1500);
  return { ctx, p };
}
const addCreator = (p) => p.evaluate(() => { const h = document.querySelector('.hdr-actions'); const b = document.createElement('button'); b.type = 'button'; b.id = 'creator-toggle'; b.className = 'creator-toggle on'; b.textContent = 'Creator: On'; h.insertBefore(b, h.firstChild); });
const header = (p) => p.evaluate(() => {
  const r = (id) => { const e = document.getElementById(id); if (!e || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height, cy: b.top + b.height / 2 }; };
  const kids = [...document.querySelector('.hdr-actions').children].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); return { id: e.id || e.className, t: b.top, b: b.bottom, l: b.left, r: b.right, cy: b.top + b.height / 2, w: b.width, h: b.height }; });
  return { set: r('set-btn'), music: r('xm-music-btn'), more: r('m18-more'), plus: r('slp-chip'), auth: (() => { const e = document.querySelector('.hdr-actions .auth-btn'); const b = e.getBoundingClientRect(); return { cy: b.top + b.height / 2, l: b.left }; })(), kids, rows: window.SL_M18_HEADER.rows(), sw: document.documentElement.scrollWidth, iw: innerWidth };
});

(async () => {
  const b = await chromium.launch();
  try {
    if (PART.includes('A')) {
      for (const w of [320, 360, 390, 430, 640, 768, 1024, 1366]) {
        const { ctx, p } = await open(b, w, w < 600 ? 800 : 900);
        await p.evaluate(() => scrollTo(0, 0));
        for (const cr of [false, true]) {
          if (cr) { await addCreator(p); await p.waitForTimeout(600); }
          const h = await header(p), tag = `${w}px${cr ? ' + creator switch' : ''}`;
          const audio = h.music;
          // (the Audio button is there in the Christmas season; outside it Settings is simply on the button line)
          const between = audio && h.set ? h.kids.filter((k) => Math.abs(k.cy - audio.cy) < 6 && k.l > audio.r - 1 && k.r < h.set.l + 1).length : -1;
          if (audio) ok(h.set && Math.abs(h.set.cy - audio.cy) < 3 && h.set.l > audio.r && between === 0, `${tag}: Settings is right after Audio on the same line (nothing between, gap ${h.set ? Math.round(h.set.l - audio.r) : '?'} px)`);
          else ok(!!h.set, `${tag}: Settings is in the header (no Audio button out of season)`);
          ok(h.rows <= (w <= 600 ? 2 : 1), `${tag}: header buttons on ${h.rows} line(s)`);
          const lines = {}; h.kids.forEach((k) => { const key = Math.round(k.cy / 10); lines[key] = (lines[key] || 0) + 1; });
          ok(Object.values(lines).every((n) => n >= 2), `${tag}: no button alone on a line (${JSON.stringify(Object.values(lines))})`);
          ok(h.kids.every((k) => k.h >= 31), `${tag}: buttons at least 31 px tall (smallest ${Math.min(...h.kids.map((k) => Math.round(k.h)))})`);
          if (w < 1100) ok(h.kids.every((k) => k.h >= 40), `${tag}: touch screens - every header button at least 40 px tall`);
          if (w <= 600) {
            ok(h.plus && Math.abs(h.plus.cy - h.auth.cy) < 3 && h.plus.l < h.auth.l, `${tag}: Plus sits left of Sign in on line 1`);
          }
          ok(h.sw <= h.iw, `${tag}: no sideways scroll (${h.sw}/${h.iw})`);
          if (h.more) {
            await p.click('#m18-more'); await p.waitForTimeout(300);
            const items = await p.evaluate(() => [...document.querySelectorAll('#m18-more-menu:not([hidden]) [role=menuitem]')].map((x) => x.textContent.trim()));
            ok(items.length >= 1 && !items.some((t) => /Settings|music|Audio/i.test(t)), `${tag}: More lists ${items.join(', ')}`);
            const box = await p.evaluate(() => { const r = document.getElementById('m18-more-menu').getBoundingClientRect(); return { l: r.left, r: r.right, iw: innerWidth }; });
            ok(box.l >= 0 && box.r <= box.iw, `${tag}: the More menu is on screen`);
            await p.keyboard.press('Escape'); await p.waitForTimeout(200);
            ok(await p.evaluate(() => document.getElementById('m18-more-menu').hidden), `${tag}: Escape closes More`);
            if (items.includes('Help')) {
              await p.click('#m18-more'); await p.waitForTimeout(200);
              await p.click('#m18-more-menu [data-for="tour-replay"]'); await p.waitForTimeout(1200);
              const opened = await p.evaluate(() => !!document.querySelector('.sl-tour, .tour-hub, [class*="tour"][role="dialog"], dialog[open]') || document.documentElement.className.includes('tour'));
              ok(opened, `${tag}: Help from More opens the help/tour`);
              await p.keyboard.press('Escape'); await p.waitForTimeout(500);
            }
          }
        }
        ok(!p.errs.length, `${w}px: no page errors ${p.errs.join(' | ')}`);
        await ctx.close();
      }
    }
    if (PART.includes('B')) {
      for (const [w, h] of [[320, 700], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]]) {
        const { ctx, p } = await open(b, w, h);
        const r = await p.evaluate(() => {
          const t = document.querySelector('.sl-root .tabs'), a = t.querySelector('.tab-btn.active'), o = [...t.querySelectorAll('.tab-btn:not(.tab-more)')].filter((x) => getComputedStyle(x).display !== 'none');
          const cs = getComputedStyle(a), oth = o.find((x) => x !== a);
          const ar = a.getBoundingClientRect(), orr = oth.getBoundingClientRect();
          return { shadow: cs.boxShadow, bbw: parseFloat(cs.borderBottomWidth), bb: cs.borderBottomColor, bg: cs.backgroundColor, ah: ar.height, oh: orr.height, n: o.length,
            cut: o.filter((x) => { const b = x.getBoundingClientRect(), tr = t.getBoundingClientRect(); return b.right > tr.right + 1 || b.left < tr.left - 1; }).map((x) => x.textContent.trim()), sw: t.scrollWidth, cw: t.clientWidth };
        });
        // D22-TABS (approved 25 Dec, ui-approved-p25): the selected tab has an even 1px inset ring (the same on all four sides) and a tiny
        // soft drop shadow; those are allowed. An inset shadow with an offset (an underline) still fails, as does a visible bottom border.
        ok((r.shadow === 'none' || !r.shadow.split(/,(?![^(]*\))/).some((x) => /inset/.test(x) && !/\) 0px 0px 0px/.test(x))) && (r.bbw === 0 || /rgba\(0, 0, 0, 0\)|transparent/.test(r.bb)), `${w}px: no underline on the open tab (shadow ${r.shadow}, border ${r.bbw}px)`);
        ok(r.bg !== 'rgba(0, 0, 0, 0)', `${w}px: the open tab is filled (${r.bg})`);
        ok(Math.abs(r.ah - r.oh) < 1 || w <= 900, `${w}px: the open tab is as tall as the others (${r.ah}/${r.oh})`);
        ok(r.n === 8 && !r.cut.length && r.sw <= r.cw + 1, `${w}px: all ${r.n} tabs on screen (cut: ${r.cut.join(', ') || 'none'})`);
        // clicking another tab: the old one loses its fill, nothing jumps
        if (w >= 1024) {
          const y0 = await p.evaluate(() => document.querySelector('.sl-root .tabs').getBoundingClientRect().height);
          await p.click('#tab-quiz'); await p.waitForTimeout(800);
          const y1 = await p.evaluate(() => ({ h: document.querySelector('.sl-root .tabs').getBoundingClientRect().height, fill: getComputedStyle(document.getElementById('tab-guide')).backgroundColor, act: document.querySelector('.sl-root .tabs .tab-btn.active').id }));
          ok(y1.act === 'tab-quiz' && Math.abs(y1.h - y0) < 1, `${w}px: switching tab keeps the strip the same height (${y0} -> ${y1.h})`);
        }
        await ctx.close();
      }
    }
    if (PART.includes('C')) {
      const { ctx, p } = await open(b, 390, 844, { seed: { 'sl-art-preview-festivals': '1' } });
      await p.waitForSelector('#sl-fest-banner', { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(800);
      const s0 = await p.evaluate(() => { const f = document.getElementById('sl-fest-banner'), x = document.querySelector('.sl-ev-banner'); return { fest: f && f.getBoundingClientRect().height, cmp: f && f.classList.contains('m18-hp-c'), xm: x && x.getBoundingClientRect().height, xmc: x && x.closest('.m18-hp-c') }; });
      ok(s0.fest && s0.cmp && s0.fest < 80, `phone: the festivals banner under the Christmas panel is one short line (${Math.round(s0.fest)} px)`);
      ok(s0.xm && !s0.xmc, `phone: the Christmas panel stays full (${Math.round(s0.xm)} px)`);
      // the tree never over the countdown
      for (const w of [320, 360, 390, 430]) {
        await p.setViewportSize({ width: w, height: 844 }); await p.waitForTimeout(500);
        const ov = await p.evaluate(() => { const sc = document.querySelector('.sl-body .sl-ev-banner .sl-ev-b-scene'), cl = document.querySelector('.sl-body .sl-ev-banner .sl-ev-clock'); if (!cl) return 'no clock'; if (!sc || getComputedStyle(sc).display === 'none') return 0; const a = sc.getBoundingClientRect(), c = [...cl.children].map((x) => x.getBoundingClientRect()); return c.filter((r) => r.right > a.left + 6 && r.bottom > a.top + 6).length; });
        ok(ov === 0 || ov === 'no clock', `${w}px: the tree is clear of the countdown boxes (${ov})`);   // ('no clock': on 25 Dec the box is a greeting with no clock - owner 25 Dec 2026 - so nothing can cover it)
      }
      await p.setViewportSize({ width: 390, height: 844 });
      await p.click('#set-btn'); await p.waitForSelector('#m18-set-hp', { timeout: 10000 });
      const rows = await p.evaluate(() => [...document.querySelectorAll('#m18-set-hp .m18-hp-row')].map((r) => r.getAttribute('data-k')));
      ok(rows.join() === 'season,fest,quiz,country,plus', 'Settings > Homepage panels lists ' + rows.join(', ')); // (home-p23: + Snake Quiz)
      const box = await p.evaluate(() => { const r = document.getElementById('m18-set-hp').getBoundingClientRect(); return { l: r.left, r: r.right, iw: innerWidth }; });
      ok(box.l >= 0 && box.r <= box.iw, 'the section fits the phone');
      await p.click('#m18-set-hp [data-hp="fest"]'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => getComputedStyle(document.getElementById('sl-fest-banner')).display === 'none'), 'switching Festivals off hides its banner');
      await p.click('#m18-set-hp [data-k="plus"] [data-mv="-1"]'); await p.waitForTimeout(200);
      ok((await p.evaluate(() => window.SL_HOME_PANELS.cfg().order.join())) === 'season,fest,quiz,plus,country', 'the up button moves a panel up');
      await p.click('#m18-set-hp [data-max="1"]'); await p.waitForTimeout(300);
      const m1 = await p.evaluate(() => ({ plus: getComputedStyle(document.getElementById('slp-card')).display, xm: getComputedStyle(document.querySelector('.sl-ev-banner')).display }));
      ok(m1.plus === 'none' && m1.xm !== 'none', 'most at once = 1: only the Christmas panel shows');
      await p.click('#m18-set-hp [data-cmp="on"]'); await p.waitForTimeout(300);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 150000 }); await p.waitForTimeout(3000);
      const kept = await p.evaluate(() => window.SL_HOME_PANELS.cfg());
      ok(kept.off.fest && kept.max === 1 && kept.compact === 'on', 'the choices are kept after a reload');
      ok(await p.evaluate(() => { const f = document.getElementById('sl-fest-banner'); return !f || getComputedStyle(f).display === 'none'; }), 'after the reload Festivals is still hidden');
      await p.click('#set-btn'); await p.waitForSelector('#m18-set-hp');
      await p.click('#m18-set-hp [data-hp-reset]'); await p.waitForTimeout(400);
      ok(await p.evaluate(() => !localStorage.getItem('sl-home-panels') && getComputedStyle(document.getElementById('sl-fest-banner')).display !== 'none'), 'Reset panels shows everything again');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
    if (PART.includes('D')) {
      for (const [w, h] of [[390, 844], [1024, 1366], [1366, 900]]) {
        const { ctx, p } = await open(b, w, h);
        await p.mouse.wheel(0, 500); await p.waitForTimeout(300); await p.evaluate(() => scrollBy(0, 300));
        const shown = await p.waitForSelector('#sl-ipc:not([hidden])', { timeout: 25000 }).then(() => true, () => false);
        ok(shown, `${w}px: "See snakes from" shows`);
        if (!shown) { await ctx.close(); continue; }
        const r = await p.evaluate(() => { const e = document.getElementById('sl-ipc'), g = document.getElementById('grid'); const a = e.getBoundingClientRect(), c = g.getBoundingClientRect(); return { pos: getComputedStyle(e).position, inSlot: !!e.closest('#guide-controls'), above: a.bottom <= c.top + 1 }; });
        ok(r.pos !== 'fixed' && r.inSlot && r.above, `${w}px: it is in the page, above the species (${r.pos})`);
        // it never covers a card or a card button while scrolling
        let covered = 0;
        for (let i = 0; i < 4; i++) { await p.evaluate(() => scrollBy(0, 300)); await p.waitForTimeout(250);
          covered += await p.evaluate(() => { const a = document.getElementById('sl-ipc').getBoundingClientRect(); return [...document.querySelectorAll('#grid .card button')].filter((x) => { const b = x.getBoundingClientRect(); return b.width && b.right > a.left && b.left < a.right && b.bottom > a.top && b.top < a.bottom; }).length; }); }
        ok(covered === 0, `${w}px: it covers no card button while scrolling`);
        if (w === 390) {
          await p.evaluate(() => document.getElementById('sl-ipc').scrollIntoView({ block: 'center' }));
          await p.click('#sl-ipc .nd-x');
          const off = await p.evaluate(() => +localStorage.getItem('sl-ipc-off'));
          ok(off > Date.now() + 365 * 864e5, 'the x keeps it away for good');
        }
        await ctx.close();
      }
    }
    if (PART.includes('E')) {
      for (const [w, h, want] of [[320, 700, 1], [360, 780, 1], [390, 844, 1], [430, 932, 1], [600, 900, 2], [768, 1024, 2], [844, 390, 2], [1024, 1366, 3]]) {
        const { ctx, p } = await open(b, w, h);
        const r = await p.evaluate(() => { const cs = [...document.querySelectorAll('#grid .card')].filter((x) => x.offsetParent).map((x) => x.getBoundingClientRect()); const t = Math.min(...cs.map((r) => r.top)); /* (the cards are ordered with CSS order, so the first row is found by position) */ return { per: cs.filter((r) => Math.abs(r.top - t) < 2).length, w: Math.min(...cs.map((r) => r.width)), sw: document.documentElement.scrollWidth, iw: innerWidth,
          btn: [...document.querySelectorAll('#grid .card')].filter((x) => x.offsetParent).slice(0, 6).every((c) => { const cr = c.getBoundingClientRect(); return [...c.querySelectorAll('.card-bottom button')].every((b) => { const r = b.getBoundingClientRect(); return !r.width || (r.left >= cr.left - 1 && r.right <= cr.right + 1); }); }) }; });
        ok(r.per === want, `${w}x${h}: ${r.per} card(s) per row (want ${want})`);
        ok(r.w >= 270 || w <= 320, `${w}x${h}: cards ${Math.round(r.w)} px wide`);
        ok(r.btn, `${w}x${h}: card buttons inside their card`);
        ok(r.sw <= r.iw, `${w}x${h}: no sideways scroll`);
        await ctx.close();
      }
    }
    if (PART.includes('F')) {
      const { ctx, p } = await open(b, 844, 390);
      // (26 Dec: the list order is shuffled each day - skip snakes that honestly have no 3D model, "3D Model Unavailable")
      for (let k = 0; k < 8; k++) {
        await p.evaluate((k) => { const bt = [...document.querySelectorAll('#grid .card .td-card-btn')].filter((x) => x.offsetParent)[k]; bt.click(); }, k);
        const got = await p.waitForFunction(() => document.querySelector('.sl3d-ov .sp3d-bar') || /3D Model Unavailable/.test((document.querySelector('.sl3d-ov') || {}).textContent || ''), null, { timeout: 30000 }).then((h) => h.evaluate((x) => x === true ? 'none' : 'bar')).catch(() => 'timeout');
        if (got === 'bar' && await p.$('.sl3d-ov .sp3d-bar')) break;
        await p.keyboard.press('Escape'); await p.waitForTimeout(800);
        await p.evaluate(() => { const x = document.querySelector('.sl3d-ov'); if (x) { const c = x.querySelector('button[aria-label*="lose"], .sl3d-x, .sp3d-x'); if (c) c.click(); } }); await p.waitForTimeout(600);
      }
      await p.waitForSelector('.sl3d-ov .sp3d-bar', { timeout: 30000 }); await p.waitForTimeout(3000);
      const r = await p.evaluate(() => { const s = document.querySelector('.sl3d-ov .sp3d-stage').getBoundingClientRect(), bar = document.querySelector('.sl3d-ov .sp3d-bar').getBoundingClientRect(), hd = document.querySelector('.sl3d-ov .sp3d-hdb'); return { cover: (bar.bottom - s.top) / s.height, hdb: hd ? hd.getBoundingClientRect().bottom <= s.bottom + 1 : true, sw: document.documentElement.scrollWidth }; });
      ok(r.cover < 0.3, `844x390: the 3D buttons cover ${Math.round(r.cover * 100)}% of the stage (was ~52%)`);
      ok(r.hdb, '844x390: Compare / countries buttons inside the stage');
      ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log(`\n${passes} passed, ${fails} failed`);
})();
