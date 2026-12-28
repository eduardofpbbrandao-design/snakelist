// seasonal-mobile-p25 (25 Dec 2026, owner brief docs/requests/2026-12-25/10-mobile-map-scroll-and-qa-overhaul.md section 9):
// the winter season on phones. Season preview stages (?season-preview=<stage>: the countdown's display clock pretends, nothing
// is saved or awarded); outside sites are blocked.
//  A. COUNTDOWN WORDS: the unit words under the digits are "notranslate" (Google Translate's widget turned a lone "HOURS" into
//     German "ÖFFNUNGSZEITEN") and come in the visitor's SnakeList language from the browser (German: Tage / Stunden / Minuten /
//     Sekunden); none is cut off or runs out of its cell at 320, 360 and 390 px; English stays "Days / Hours / Minutes / Seconds".
//  B. SMALL PHONE (320x568, 25 Dec): the Christmas shortcuts (Advent / Tasks / Cabin) each fit in their pill and inside the box;
//     the box's small label ("Merry Christmas from SnakeList") is not cut off with "...".
//  C. THREE KINGS: on a phone the guiding star's tail of light stays out of the clock (it crossed the SECONDS cell).
//  D. LIGHTER EFFECTS (christmas/xmas.js SL_FX_LITE): off on an ordinary device; on with 2 GB of memory or less (the lights stay
//     lit but stop twinkling); localStorage sl-fx "full" keeps everything; "lite" forces it.
// Run: python3 build-site.py; node tools/perf/ghserve.js 9903 .; PORT=9903 node tests/seasonal-mobile-p25.js   (PART=ABCD)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9903), PAGE = process.env.PAGE || 'index.html';
const BASE = process.env.BASE || 'http://127.0.0.1:' + PORT + '/';
const PART = process.env.PART || 'ABCD';
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];

async function open(b, o) {
  const [w, h] = (o.vp || '390x844').split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e).slice(0, 160)));
  await p.route((u) => new URL(u.href || u).host !== new URL(BASE).host, (r) => r.abort());
  await p.addInitScript(([skip, o]) => {
    skip.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential');
    ['xmas2027', 'newyear2027', 'nyopen2027', 'kings2027'].forEach((k) => sessionStorage.setItem('sl-season-pv:seen:' + k, '1'));
    if (o.lang) localStorage.setItem('sl-lang', o.lang);
    if (o.fx) localStorage.setItem('sl-fx', o.fx);
    if (o.mem) Object.defineProperty(Navigator.prototype, 'deviceMemory', { configurable: true, get: () => o.mem });
  }, [SKIP, { lang: o.lang || '', fx: o.fx || '', mem: o.mem || 0 }]);
  await p.goto(BASE + PAGE + (o.stage ? '?season-preview=' + o.stage : ''), { waitUntil: 'domcontentloaded', timeout: 240000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 240000 });
  if (o.stage) {
    await p.waitForFunction(() => document.querySelector('.sl-ev-pubwrap .sl-ev-banner'), null, { timeout: 120000 });
    // a preview celebration that plays on its own is skipped (it is not what is checked here)
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const s = document.querySelector('.sn-ov:not(.sn-out) .sn-skip'); if (s) s.click(); });
    await p.waitForTimeout(1200);
    await p.evaluate(() => document.querySelector('.sl-ev-pubwrap').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(900);
  }
  return { ctx, p };
}

const units = (p) => p.evaluate(() => [...document.querySelectorAll('#sl-ev-banner .sl-ev-g')].map((g) => {
  const s = g.querySelector('small'); const r = s.getBoundingClientRect(), c = g.getBoundingClientRect();
  return { u: g.getAttribute('data-u'), t: s.textContent.trim(), nt: s.classList.contains('notranslate') && s.getAttribute('translate') === 'no',
    fits: s.scrollWidth <= s.clientWidth + 1 && r.left >= c.left - 0.5 && r.right <= c.right + 0.5, w: Math.round(r.width), cw: Math.round(c.width) };
}));

(async () => {
  const b = await chromium.launch();
  if (PART.includes('A')) {
    for (const vp of ['320x568', '360x780', '390x844']) {
      const { ctx, p } = await open(b, { vp, stage: 'ny-countdown', lang: 'de' });
      const u = await units(p);
      ok(u.length === 4 && u.map((x) => x.t).join(',') === 'Tage,Stunden,Minuten,Sekunden', `A ${vp} de: the clock's words are German from the browser (${u.map((x) => x.t).join(', ')})`);
      ok(u.length === 4 && u.every((x) => x.nt), `A ${vp} de: each word is notranslate / translate="no" (Google Translate leaves it alone)`);
      ok(u.length === 4 && u.every((x) => x.fits), `A ${vp} de: no word is cut off or runs out of its cell (${u.map((x) => x.t + ' ' + x.w + '/' + x.cw).join(', ')})`);
      ok(p.errs.length === 0, `A ${vp} de: no page errors` + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
      await ctx.close();
    }
    const { ctx, p } = await open(b, { vp: '320x568', stage: 'kings-countdown' });
    const u = await units(p);
    ok(u.map((x) => x.t).join(',') === 'Days,Hours,Minutes,Seconds' && u.every((x) => x.fits), `A 320 English: Days / Hours / Minutes / Seconds, all inside their cells (${u.map((x) => x.t).join(', ')})`);
    // the language changes while the page is open: the words follow
    const after = await p.evaluate(async () => { localStorage.setItem('sl-lang', 'pt'); window.SL_LANG.code = () => 'pt'; document.dispatchEvent(new CustomEvent('sl-lang-changed', { detail: 'pt' }));
      await new Promise((r) => setTimeout(r, 300)); return [...document.querySelectorAll('#sl-ev-banner .sl-ev-g small')].map((s) => s.textContent.trim()).join(','); });
    ok(/^dias,horas,minutos,segundos$/i.test(after), `A: a language change while the page is open rewrites the words (Portuguese: ${after})`);
    await ctx.close();
  }
  if (PART.includes('B')) {
    for (const vp of ['320x568', '360x780']) {
      const { ctx, p } = await open(b, { vp, stage: 'xmas-day' });
      const r = await p.evaluate(() => {
        const box = document.querySelector('.sl-ev-pubwrap').getBoundingClientRect();
        const xn = [...document.querySelectorAll('.sl-ev-xnav > .sl-ev-xn')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => {
          // the words and icon as drawn: inside the pill with at least 6 px to spare at each end, on one line
          const r = e.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(e);
          const rows = [...rg.getClientRects()].filter((q) => q.width > 0.5);
          const L = Math.min(...rows.map((q) => q.left)), R = Math.max(...rows.map((q) => q.right));
          const lines = new Set(rows.filter((q) => q.height > 6).map((q) => Math.round(q.top / 6))).size;
          return { t: [...e.querySelectorAll('span, b, i')].filter((k) => k.getBoundingClientRect().width > 0 && !k.children.length).map((k) => k.textContent).join(' ').slice(0, 30),
            fits: L >= r.left + 6 && R <= r.right - 6 && r.left >= box.left - 0.5 && r.right <= box.right + 0.5, lines, pad: [Math.round(L - r.left), Math.round(r.right - R)] };
        });
        const sm = document.querySelector('#sl-ev-banner .sl-ev-b-txt small');
        return { xn, tag: sm ? { t: sm.textContent, cut: sm.scrollWidth > sm.clientWidth + 1 } : null };
      });
      ok(r.xn.length >= 2 && r.xn.every((x) => x.fits), `B ${vp} 25 Dec: the Christmas shortcuts each fit in their pill, inside the box (${r.xn.map((x) => x.t + ' [' + x.pad + ']' + (x.fits ? '' : ' CUT')).join(' | ')})`);
      ok(r.xn.every((x) => x.lines === 1), `B ${vp}: no shortcut's words break into two lines (lines ${r.xn.map((x) => x.lines).join('/')})`);
      ok(r.tag && !r.tag.cut, `B ${vp}: the box's label "${r.tag && r.tag.t}" is not cut off`);
      await ctx.close();
    }
  }
  if (PART.includes('C')) {
    for (const vp of ['320x568', '390x844']) {
      const { ctx, p } = await open(b, { vp, stage: 'kings-countdown' });
      const r = await p.evaluate(() => {
        const svg = document.querySelector('#sl-ev-banner .sl-ev-sky-n'); if (!svg || !svg.getBoundingClientRect().width) return { none: true };
        const tail = [...svg.querySelectorAll('path[stroke]')][0]; const t = tail.getBoundingClientRect();
        const cells = [...document.querySelectorAll('#sl-ev-banner .sl-ev-g')].map((g) => g.getBoundingClientRect());
        const hit = cells.some((c) => t.right > c.left + 1 && t.left < c.right - 1 && t.bottom > c.top + 1 && t.top < c.bottom - 1);
        return { hit, t: [Math.round(t.left), Math.round(t.top), Math.round(t.right), Math.round(t.bottom)], c: cells.length };
      });
      ok(!r.none && r.c === 4 && !r.hit, `C ${vp}: the Three Kings star's tail stays out of the clock's cells (tail ${JSON.stringify(r.t)})`);
      await ctx.close();
    }
  }
  if (PART.includes('D')) {
    const look = (p) => p.evaluate(() => ({ lite: document.documentElement.classList.contains('sl-fx-lite'), api: !!window.SL_FX_LITE, why: window.SL_FX_LITE && SL_FX_LITE.why,
      bulbs: [...document.querySelectorAll('.xm-bulb')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }).slice(0, 12).map((e) => getComputedStyle(e).animationPlayState), n: document.querySelectorAll('.xm-bulb').length }));
    let { ctx, p } = await open(b, { vp: '390x844' });
    let r = await look(p);
    ok(r.api && !r.lite && r.bulbs.length > 0 && r.bulbs.every((s) => s === 'running'), `D ordinary phone: full effects, the lights twinkle (${r.n} bulbs, ${[...new Set(r.bulbs)].join('/')})`);
    await ctx.close();
    ({ ctx, p } = await open(b, { vp: '390x844', mem: 1 }));
    r = await look(p);
    ok(r.lite && /memory/.test(r.why || '') && r.bulbs.length > 0 && r.bulbs.every((s) => s === 'paused'), `D 1 GB phone: lighter effects (${r.why}), the lights stay lit without twinkling (${[...new Set(r.bulbs)].join('/')})`);
    const lit = await p.evaluate(() => { const e = [...document.querySelectorAll('.xm-bulb')].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }); return e ? +getComputedStyle(e).opacity : 0; });
    ok(lit > 0.2, `D 1 GB phone: a light is still visibly lit (opacity ${lit.toFixed(2)})`);
    ok(p.errs.length === 0, 'D: no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
    await ctx.close();
    ({ ctx, p } = await open(b, { vp: '390x844', mem: 1, fx: 'full' }));
    r = await look(p);
    ok(!r.lite && r.bulbs.every((s) => s === 'running'), 'D sl-fx "full": everything stays on, even on a 1 GB phone');
    await ctx.close();
    ({ ctx, p } = await open(b, { vp: '390x844', fx: 'lite' }));
    r = await look(p);
    ok(r.lite && r.why === 'setting', 'D sl-fx "lite": lighter effects by choice');
    await ctx.close();
  }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
})();
