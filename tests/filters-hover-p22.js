// P22 (22 Dec 2026, docs/quality/design-p22.md) - the big filter buttons: hover = a small description, click = the panel.
// Eduardo: "I do NOT want the entire filter panel opening on hover. ON HOVER, SHOW A SMALL DESCRIPTION OF WHAT THE CATEGORY CONTAINS."
//  - mouse: resting ~0.25 s on a big button shows a small card (#sl-fdesc) right under that button (above it when there is no room,
//    always inside the window); no panel opens; nothing moves (no layout shift); the card never takes a click; it goes on mouse leave,
//    scroll and Esc; moving to the next button moves the card
//  - every button has aria-describedby pointing at its description (the first line inside its opened panel)
//  - only a click opens the panel (in the page under the rows, as in v7.14); touch: no card at all, the description is inside the panel
//  - light + dark, 1366 + 1920 + 1024 (mouse), iPad touch, no console errors
// Run after python3 build-site.py, with the worktree served on PORT:   PORT=9571 PAGE=index.html node tests/filters-hover-p22.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9571), PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SECS = ['family', 'location', 'habitats', 'traits', 'venom', 'danger', 'repro', 'other', 'cons', 'mine'];
const WANT = { family: 'Filter snakes by family, including Viperidae, Elapidae, Colubridae, Pythonidae and more.',
  traits: 'Explore snakes by color, patterns, scales, horns, rattles and other physical characteristics.',
  venom: 'Filter by scientifically documented venomous and poisonous characteristics.',
  location: 'Find snakes by country, region and geographic distribution.' };
const errs = [];
async function open(b, { w = 1366, h = 900, dark = false, touch = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(w + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(w + ' console: ' + m.text().slice(0, 160)); });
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
const card = (p) => p.evaluate(() => { const e = document.getElementById('sl-fdesc'); if (!e || !e.classList.contains('on')) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
  return { t: e.querySelector('span').textContent, title: e.querySelector('b').textContent, x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, pe: cs.pointerEvents, fs: parseFloat(cs.fontSize),
    up: e.classList.contains('up'), open: document.querySelectorAll('#fsecs > .fsec[open]').length, bg: cs.backgroundColor, ink: cs.color }; });
const layout = (p) => p.evaluate(() => [...document.querySelectorAll('#fsecs > .fsec > summary'), document.getElementById('grid')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(','); }).join(' '));
async function hover(p, s, dx = 30) { const bb = await p.locator(sum(s)).boundingBox(); await p.mouse.move(bb.x + dx, bb.y + bb.height / 2 - 2, { steps: 3 }); await p.mouse.move(bb.x + dx + 4, bb.y + bb.height / 2, { steps: 2 }); return bb; }
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map((v) => +v / 255);
const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const CR = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

(async () => {
  const b = await chromium.launch();
  for (const [w, h, dark] of [[1366, 900, false], [1366, 900, true], [1920, 1080, false], [1024, 768, false]]) {
    const M = `${w}x${h} ${dark ? 'dark' : 'light'}`;
    const { ctx, p } = await open(b, { w, h, dark });
    const sheet = await p.evaluate(() => document.documentElement.classList.contains('sl-fs-mode'));
    if (sheet) { ok(true, M + ': uses the Filters sheet (no row, skipped)'); await ctx.close(); continue; }
    // aria-describedby on every button -> its description
    const aria = await p.evaluate((SECS) => SECS.map((s) => { const sm = document.querySelector(`#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost) > summary`); const ids = (sm.getAttribute('aria-describedby') || '').split(' ');
      const e = ids.map((i) => document.getElementById(i)).find((x) => x && x.classList.contains('sl-fdesc-in')); return e ? e.textContent : ''; }), SECS);
    ok(aria.every((t) => t.length > 30), M + ': every big button has aria-describedby pointing at its description');
    const L0 = await layout(p);
    await hover(p, 'family'); await p.waitForTimeout(40); // (the card waits 250 ms; 120 ms here was flaky on a busy machine)
    ok(!(await card(p)), M + ': nothing at once (short wait first)');
    await p.waitForTimeout(500);
    let c = await card(p);
    const fb = await p.locator(sum('family')).boundingBox();
    ok(c && c.t === WANT.family && c.title === 'Snake family', M + ': Snake family -> "' + (c && c.t) + '"');
    ok(c && c.open === 0, M + ': no filter panel opened on hover');
    ok(c && !c.up && c.y >= fb.y + fb.height && c.y - (fb.y + fb.height) <= 14 && c.x >= fb.x - 1 && c.x < fb.x + fb.width, M + ': the card is directly under the hovered button (gap ' + (c && Math.round(c.y - fb.y - fb.height)) + 'px)');
    ok(c && c.w <= 300 && c.h <= 110 && c.fs >= 12.5, M + ': compact (' + (c && Math.round(c.w) + 'x' + Math.round(c.h)) + ', ' + (c && c.fs) + 'px text)');
    ok(c && c.pe === 'none', M + ': the card never takes a click (pointer-events none)');
    ok(c && CR(rgb(c.bg), rgb(c.ink)) >= 7, M + ': readable (' + (c && CR(rgb(c.bg), rgb(c.ink)).toFixed(1)) + ':1)');
    ok((await layout(p)) === L0, M + ': no layout shift (every button and the list in the same place)');
    for (const s of ['traits', 'venom', 'location']) {
      await hover(p, s); await p.waitForTimeout(450); c = await card(p);
      const bb = await p.locator(sum(s)).boundingBox();
      ok(c && c.t === WANT[s] && c.y > bb.y && c.x >= 0 && c.r <= w, M + ': ' + s + ' -> its own description under it, on screen');
    }
    // every section has a description and the card stays inside the window (right-hand buttons too)
    for (const s of SECS) {
      await p.mouse.move(5, 5); await p.waitForTimeout(150); await hover(p, s, 12); await p.waitForTimeout(450); c = await card(p);
      if (!c || c.x < 0 || c.r > w || c.t.length < 30 || c.open) { ok(false, M + ': ' + s + ' card ' + JSON.stringify(c)); }
    }
    ok(true, M + ': all ten buttons show a description inside the window');
    // click on the button under the card: the panel opens (the card did not steal the click), the card goes
    await hover(p, 'habitats'); await p.waitForTimeout(450);
    await p.click(sum('habitats')); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.querySelector('#fsecs > .fsec[data-sec="habitats"]').open), M + ': a click opens the panel');
    ok(!(await card(p)), M + ': the card goes on click');
    const first = await p.evaluate(() => { const b = document.querySelector('#fsecs > .fsec[data-sec="habitats"] > .fsec-body'); const f = b.firstElementChild; return f && f.classList.contains('sl-fdesc-in') ? f.textContent : ''; });
    ok(/rainforests/.test(first), M + ': the description is the first line inside the opened panel');
    // hovering the open button's copy shows nothing
    await p.mouse.move(5, 5); const gb = await p.locator('#fsecs > .sl-fghost > summary').boundingBox(); await p.mouse.move(gb.x + 20, gb.y + 10, { steps: 3 }); await p.waitForTimeout(500);
    ok(!(await card(p)), M + ': no card for the open section');
    await p.click('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(400);
    // leave, scroll, Esc
    await hover(p, 'cons'); await p.waitForTimeout(450); ok(!!(await card(p)), M + ': card shown (before leave)');
    await p.mouse.move(5, h - 5, { steps: 3 }); await p.waitForTimeout(250); ok(!(await card(p)), M + ': goes on mouse leave');
    await hover(p, 'cons'); await p.waitForTimeout(450); await p.mouse.wheel(0, 60); await p.waitForTimeout(250); ok(!(await card(p)), M + ': goes on scroll');
    await p.evaluate(() => { const f = document.getElementById('fsecs'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 120); }); await p.waitForTimeout(200);
    await hover(p, 'repro'); await p.waitForTimeout(450); await p.keyboard.press('Escape'); await p.waitForTimeout(250); ok(!(await card(p)), M + ': goes on Esc');
    // flip above when there is no room below
    await p.mouse.move(5, 5);
    // (make the window end just under the My lists button: scroll it there, or shorten the window when the page is near its top)
    await p.evaluate((h) => { const f = document.querySelector('#fsecs > .fsec[data-sec="mine"]'); window.scrollTo({ top: scrollY + f.getBoundingClientRect().bottom - h + 12, behavior: 'instant' }); }, h); await p.waitForTimeout(600);
    const mb0 = await p.locator(sum('mine')).boundingBox();
    if (mb0.y + mb0.height < h - 30) { await p.setViewportSize({ width: w, height: Math.round(mb0.y + mb0.height + 14) }); await p.waitForTimeout(800); }
    await hover(p, 'mine'); await p.waitForTimeout(450); c = await card(p);
    const mb = await p.locator(sum('mine')).boundingBox();
    ok(c && c.up && c.b <= mb.y && c.y >= 0, M + ': near the bottom of the window the card goes above the button (' + (c && Math.round(c.y)) + ')');
    await ctx.close();
  }
  // touch: no card, tap = open / close, the description inside the panel
  {
    const { ctx, p } = await open(b, { w: 1366, h: 1024, touch: true });
    const sheet = await p.evaluate(() => document.documentElement.classList.contains('sl-fs-mode'));
    if (!sheet) {
      await p.tap(sum('traits')); await p.waitForTimeout(700);
      ok(!(await card(p)), 'iPad touch: no hover card after a tap');
      ok(await p.evaluate(() => document.querySelector('#fsecs > .fsec[data-sec="traits"]').open), 'iPad touch: a tap opens the panel');
      ok(/color, patterns/.test(await p.evaluate(() => (document.querySelector('#fsecs > .fsec[data-sec="traits"] .sl-fdesc-in') || {}).textContent || '')), 'iPad touch: its description is shown inside the panel');
      await p.tap('#fsecs > .sl-fghost > summary'); await p.waitForTimeout(500);
      ok(!(await p.evaluate(() => document.querySelector('#fsecs > .fsec[data-sec="traits"]').open)), 'iPad touch: a second tap closes it');
    } else ok(true, 'iPad touch: Filters sheet');
    await ctx.close();
  }
  // phone sheet: the description is the subtitle; no card
  {
    const { ctx, p } = await open(b, { w: 390, h: 844, touch: true });
    await p.evaluate(() => document.getElementById('grid').scrollIntoView()); await p.waitForTimeout(300);
    await p.tap('#sl-fbtn'); await p.waitForTimeout(1500);
    const subs = await p.evaluate(() => [...document.querySelectorAll('#fsecs > .fsec:not(.sl-fghost) .fsec-t')].map((t) => t.getAttribute('data-sub') || ''));
    ok(subs[0] === WANT.family && subs.every((x) => x.length > 30), 'phone sheet: each section\'s subtitle is its description');
    const fit = await p.evaluate(() => [...document.querySelectorAll('#fsecs > .fsec > summary')].every((s) => s.getBoundingClientRect().right <= innerWidth));
    ok(fit && (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), 'phone sheet: nothing wider than the screen');
    await p.tap(sum('family')); await p.waitForTimeout(700);
    ok(!(await card(p)), 'phone: no description card');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('#fsecs > .fsec[data-sec="family"] .sl-fdesc-in')).display === 'none'), 'phone: the description is not repeated inside the opened section (it is the subtitle)');
    await ctx.close();
  }
  ok(errs.length === 0, 'no page or console errors (' + errs.slice(0, 3).join(' | ') + ')');
  console.log(`\n${passes} passed, ${fails} failed`);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
