// P21 (21 Dec 2026, docs/quality/filters-p21.md) - lighter big filter buttons + the panel dropping down under its button.
//  - every big button: its own light natural colour (light: luminance >= 0.78, dark: lighter than the page, never near-black),
//    text >= 4.5:1, not all the same colour; a small dot beside the label; a line icon
//  - (P22, 22 Dec 2026: Eduardo no longer wants the panel opening on hover) mouse: resting on a button shows a short description card,
//    nothing opens; a click opens the panel in the page under the rows (as in v7.14); a click on its button / Esc / Done closes it
//  - touch (iPad-size row): a tap opens, a second tap closes - no hover card
//  - "Expand all sections" still opens every panel (full width, as before)
//  - picked options: no tick, no overlay pseudo-element, photo veil neutral (no colour wash); Venomous / Non-venomous replace each other
//  - phone sheet: each section is a light button of its own colour; zero page errors
// Run after python3 build-site.py, with the worktree served on PORT:   PORT=9551 PAGE=index.html node tests/filters-p21.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9551), PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SECS = ['family', 'location', 'habitats', 'traits', 'venom', 'danger', 'repro', 'other', 'cons', 'mine'];
const errs = [];
async function open(b, { w = 1366, h = 900, dark = false, touch = false, mobile = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: touch, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(w + ': ' + e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, dark);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()));
  await p.evaluate(() => { const f = document.getElementById('fsecs'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 120); });
  await p.waitForTimeout(300);
  return { ctx, p };
}
const sum = (s) => `#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost) > summary`;
const sec = (s) => `#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost)`;
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const CR = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const col = (p, sel, prop, pseudo) => p.evaluate(([sel, prop, pseudo]) => { const e = document.querySelector(sel); if (!e) return null; const cv = document.createElement('canvas').getContext('2d');
  cv.fillStyle = '#000'; cv.fillStyle = getComputedStyle(e, pseudo || null)[prop]; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255); }, [sel, prop, pseudo]);
const rowBoxes = (p) => p.evaluate((SECS) => SECS.map((s) => { const r = document.querySelector(`#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost) > summary`).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v)).join(','); }).join(' '), SECS);
const gridTop = (p) => p.evaluate(() => Math.round(document.getElementById('grid').getBoundingClientRect().top));
const state = (p, s) => p.evaluate((s) => { const d = document.querySelector(`#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost)`); return { open: d.open, drop: d.classList.contains('sl-fd') }; }, s);
const CHECK = /[\u2713\u2714\u2705\u2611\u2612\u2717]/;

(async () => {
  const b = await chromium.launch();
  // ---------------- 1. colours, light + dark
  for (const dark of [false, true]) {
    const M = dark ? 'dark' : 'light';
    const { ctx, p } = await open(b, { dark });
    const page = await col(p, 'body', 'backgroundColor');
    const bgs = new Set(); let minL = 1, maxL = 0, minCR = 99, dots = 0, icons = 0;
    for (const s of SECS) {
      const bg = await col(p, sec(s), 'backgroundColor'), ink = await col(p, sum(s), 'color');
      bgs.add(bg.map((v) => Math.round(v * 255)).join(',')); minL = Math.min(minL, L(bg)); maxL = Math.max(maxL, L(bg)); minCR = Math.min(minCR, CR(bg, ink));
      const dot = await p.evaluate((sel) => { const cs = getComputedStyle(document.querySelector(sel + ' .fsec-t'), '::before'); return cs.content !== 'none' && parseFloat(cs.width) <= 8 && parseFloat(cs.width) >= 4 && cs.borderRadius.includes('50'); }, sum(s));
      const ico = await p.evaluate((sel) => { const cs = getComputedStyle(document.querySelector(sel), '::before'); return (cs.maskImage || cs.webkitMaskImage || '').includes('svg'); }, sum(s));
      if (dot) dots++; if (ico) icons++;
    }
    const pageL = L(page);
    ok(dark ? minL > pageL * 1.25 && minL >= 0.09 : minL >= 0.5 && maxL <= pageL - 0.05, // (P23: day = soft sage a step deeper than the page, not white; night = mid forest green ~0.13, v7.14 was 0.033)
      `${M}: every big button is a natural mid tone (not near-black, not white) (button luminance ${minL.toFixed(3)}-${maxL.toFixed(3)}, page ${pageL.toFixed(3)}${dark ? ', before 0.033' : ''})`);
    ok(minCR >= 4.5, `${M}: label contrast >= 4.5:1 on every button (worst ${minCR.toFixed(2)}:1)`);
    ok(bgs.size >= 8, `${M}: not all the same colour (${bgs.size} different fills for 10 buttons)`);
    ok(dots === 10 && icons === 10, `${M}: a small dot beside each label (${dots}/10) and a line icon (${icons}/10)`);
    await ctx.close();
  }

  // ---------------- 2. desktop mouse (P22, 22 Dec 2026: hover shows a short description card; ONLY a click opens the panel, in the page
  //                    under the rows as in v7.14 - the P21 hover drop-down is gone; see tests/filters-hover-p22.js for the card itself)
  {
    const { ctx, p } = await open(b, { w: 1366, h: 900 });
    const rows0 = await rowBoxes(p), g0 = await gridTop(p);
    await p.hover(sum('traits')); await p.waitForTimeout(700);
    let st = await state(p, 'traits');
    const cardOn = () => p.evaluate(() => { const e = document.getElementById('sl-fdesc'); return !!(e && e.classList.contains('on')); });
    ok(!st.open && !st.drop && (await cardOn()), 'hover on Characteristics: a description card, its panel stays closed (' + JSON.stringify(st) + ')');
    ok((await rowBoxes(p)) === rows0 && (await gridTop(p)) === g0, 'hover: no button and not the list moved');
    await p.mouse.move(20, 880, { steps: 6 }); await p.waitForTimeout(400);
    ok(!(await cardOn()), 'leaving the button hides the card');
    ok(!(await p.evaluate(() => { const e = document.getElementById('sl-fprev'); return e && !e.hidden; })), 'no old preview pop-up');
    // click opens (in the page, a copy of the button stays in the row) / a click on the copy closes, Esc, Done
    await p.click(sum('venom')); await p.waitForTimeout(400);
    st = await state(p, 'venom');
    const ghost = await p.evaluate(() => document.querySelectorAll('#fsecs > .sl-fghost').length);
    ok(st.open && !st.drop && ghost === 1, 'a click opens the panel under the rows (no drop-down, one copy of the button in the row)');
    await p.click('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(400);
    ok(!(await state(p, 'venom')).open, 'a second click (on its button in the row) closes it');
    await p.click(sum('venom')); await p.waitForTimeout(300); await p.focus('#chip-venom'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(!(await state(p, 'venom')).open, 'Esc inside the panel closes it');
    await p.click(sum('venom')); await p.waitForTimeout(300);
    await p.click(sec('venom') + ' .sl-fd-foot button'); await p.waitForTimeout(300);
    ok(!(await state(p, 'venom')).open, '"Done" at the foot of the panel closes it');
    // contradiction prevention + picked look
    await p.click(sum('venom')); await p.waitForTimeout(400);
    await p.click('#chip-venom'); await p.waitForTimeout(900); await p.click('#chip-nonvenom'); await p.waitForTimeout(900);
    const vv = await p.evaluate(() => [document.getElementById('chip-venom').classList.contains('active'), document.getElementById('chip-nonvenom').classList.contains('active')]);
    ok(!vv[0] && vv[1], 'Venomous then Non-venomous: only Non-venomous stays picked');
    const foot = await p.evaluate((sel) => document.querySelector(sel + ' .sl-fd-foot b').textContent, sec('venom')), rc = await p.evaluate(() => document.getElementById('result-count').textContent.trim());
    ok(foot && rc.startsWith(foot.replace(' species', '')), 'the panel foot shows the live count (' + foot + ' / ' + rc.slice(0, 30) + ')');
    const nv = await p.evaluate(() => { const c = document.getElementById('chip-nonvenom'), a = getComputedStyle(c, '::after'), t = c.textContent;
      return { tick: /[\u2713\u2714\u2705\u2611\u2612\u2717]/.test(t), after: a.content !== 'none' && a.display !== 'none' && a.content !== '""' ? a.content : '' }; });
    ok(!nv.tick && !nv.after, 'a picked option has no tick and no overlay pseudo-element');
    await p.click('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(300);
    // photo option: natural photo when picked, the veil is neutral grey (no colour wash)
    await p.click(sum('family')); await p.waitForTimeout(500);
    await p.click('#type-chips .chip[data-type="Viper"]'); await p.waitForTimeout(900);
    const ph = await p.evaluate(() => { const c = document.querySelector('#type-chips .chip[data-type="Viper"]'), cs = getComputedStyle(c);
      const m = [...cs.boxShadow.matchAll(/rgba?\(([^)]+)\)/g)].map((x) => x[1].split(',').map(Number)); const veil = m[m.length - 1];
      return { f: cs.filter, veil, other: getComputedStyle(document.querySelector('#type-chips .chip[data-type="Boa"]')).filter }; });
    ok(ph.f === 'none' && ph.veil && Math.max(...ph.veil.slice(0, 3)) - Math.min(...ph.veil.slice(0, 3)) <= 8, 'picked photo option = the real photo, neutral veil only (' + ph.f + ', veil ' + ph.veil + ')');
    ok(/grayscale\(0\.[3-6]/.test(ph.other), 'unpicked photo options are muted, not greyed out (' + ph.other + ')');
    await p.click('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(300);
    // keyboard
    await p.focus(sum('habitats')); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    ok((await state(p, 'habitats')).open, 'keyboard: Enter on a big button opens its panel');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(!(await state(p, 'habitats')).open && (await p.evaluate(() => document.activeElement && document.activeElement.closest('.fsec') && document.activeElement.closest('.fsec').dataset.sec)) === 'habitats', 'Esc closes it and keeps focus on its button');
    const ring = await p.evaluate(() => { const s = document.activeElement, cs = getComputedStyle(s); return { o: cs.outlineStyle, r: parseFloat(cs.borderTopLeftRadius) }; });
    ok(ring.o === 'solid' && ring.r >= 10, 'keyboard focus ring follows the rounded button (P23: 12px corners) (outline ' + ring.o + ', radius ' + ring.r + 'px)');
    await p.mouse.click(20, 880); await p.waitForTimeout(200);
    await p.click(sum('repro')); await p.waitForTimeout(300); await p.click('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(300);
    ok((await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)) === 'none', 'no ring or extra border after a mouse click');
    // expand all still works (full-width panels, no drop-down)
    await p.click('#sl-fm-all'); await p.waitForTimeout(700);
    const ex = await p.evaluate(() => { const o = [...document.querySelectorAll('#fsecs > .fsec:not(.sl-fghost)')]; return { open: o.filter((d) => d.open).length, drop: o.filter((d) => d.classList.contains('sl-fd')).length }; });
    ok(ex.open === 10 && ex.drop === 0, 'Expand all sections opens all ten as full panels (open ' + ex.open + ', drop-downs ' + ex.drop + ')');
    await p.click('#sl-fm-all'); await p.waitForTimeout(700);
    ok((await p.evaluate(() => document.querySelectorAll('#fsecs > .fsec[open]').length)) === 0, 'Collapse all closes them');
    await ctx.close();
  }

  // ---------------- 3. touch, iPad landscape row (1366x1024) and iPad portrait-wide row (1024x1366): tap opens, tap closes, no hover card
  for (const [w, h] of [[1366, 1024], [1024, 1366]]) {
    const { ctx, p } = await open(b, { w, h, touch: true, mobile: true });
    const sheet = await p.evaluate(() => document.documentElement.classList.contains('sl-fs-mode'));
    if (sheet) { ok(true, `${w}x${h}: uses the Filters sheet (skip row test)`); await ctx.close(); continue; }
    const before = await p.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round).join(','); }, sum('habitats'));
    await p.tap(sum('habitats')); await p.waitForTimeout(600);
    const st = await state(p, 'habitats');
    ok(st.open && !st.drop, `${w}x${h} touch: a tap opens Habitats (in the page under the rows)`);
    const gb = await p.evaluate(() => { const g = document.querySelector('#fsecs > .sl-fghost > summary'); if (!g) return ''; const r = g.getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round).join(','); });
    ok(gb === before, `${w}x${h} touch: its button keeps its place in the row (${before} -> ${gb})`);
    ok(await p.evaluate(() => { const e = document.getElementById('sl-fdesc'); return !e || !e.classList.contains('on'); }), `${w}x${h} touch: no hover description card`);
    ok(/rainforests/.test(await p.evaluate((sel) => (document.querySelector(sel + ' .sl-fdesc-in') || {}).textContent || '', sec('habitats'))), `${w}x${h} touch: the description is the first line of the opened panel`);
    await p.tap('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(600);
    ok(!(await state(p, 'habitats')).open, `${w}x${h} touch: a second tap closes it`);
    await p.tap(sum('cons')); await p.waitForTimeout(500);
    const vp = await p.evaluate((sel) => { const r = document.querySelector(sel + ' .fsec-body').getBoundingClientRect(); return [r.left, r.right, innerWidth]; }, sec('cons'));
    ok(vp[0] >= 0 && vp[1] <= vp[2], `${w}x${h}: the panel stays on screen (${vp.map(Math.round)})`);
    await ctx.close();
  }

  // ---------------- 4. phones: the sheet's sections are light buttons of their own colours
  for (const dark of [false, true]) {
    const { ctx, p } = await open(b, { w: 390, h: 844, touch: true, mobile: true, dark });
    await p.evaluate(() => { const x = document.querySelector('.sl-fbtn'); x && x.click(); }); await p.waitForTimeout(900);
    const t = new Set(); let minL = 1;
    for (const s of SECS) { const c = await col(p, sec(s), 'backgroundColor'); if (!c) continue; t.add(c.join()); minL = Math.min(minL, L(c)); }
    ok(t.size >= 8 && minL >= (dark ? 0.09 : 0.5), `390 ${dark ? 'dark' : 'light'} sheet: each section is a button in its own light colour (${t.size} colours, min luminance ${minL.toFixed(3)})`);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(ov <= 0, '390: no sideways overflow (' + ov + ')');
    await ctx.close();
  }
  ok(errs.length === 0, 'no page errors (' + errs.slice(0, 3).join(' | ') + ')');
  console.log(`\n${passes} passed, ${fails} failed`);
  await b.close();
})();
