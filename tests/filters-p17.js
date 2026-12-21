// P17 (16 Dec 2026, docs/quality/filters-p17.md) - the big filter buttons above the checklist:
//  icons (one set, every section its own), colours (FC18: one calm colour for all ten), the hover preview (appears after a short wait, built
//  from the real buttons, never over the row, goes on leave / click / scroll; none on touch screens), clicks that never
//  move the row (geometry of every big button recorded on every frame while opening, switching and closing - desktop
//  1366x768 and phone 390), one panel at a time, selected = colour fill (no tick, no extra border, same size, labels
//  centred), and the management row: Show all sections / Hide all sections, Clear all filters (only when a filter is on).
// Run after python3 build-site.py, with the worktree served on PORT:   PORT=9305 node tests/filters-p17.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9305), BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const SECS = ['family', 'location', 'habitats', 'traits', 'venom', 'danger', 'repro', 'other', 'cons', 'mine'];

async function open(b, { w = 1366, h = 768, dark = false } = {}) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: phone ? 844 : h }, isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, dark);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()));
  if (!phone) { await p.evaluate(() => { const f = document.getElementById('fsecs'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 140); }); await p.waitForTimeout(400); }
  return { ctx, p };
}
// every big button's box on every frame from now until stop()
const rec = (p) => p.evaluate(() => { window.__g = []; window.__gOn = true; (function loop() { if (!window.__gOn) return;
  const r = {}; document.querySelectorAll('#fsecs > .fsec').forEach((d) => { if (d.open && !d.classList.contains('sl-fd')) return; // (P21: an open drop-down keeps its place in the row: measured too)
 const b = d.querySelector('summary').getBoundingClientRect();
    r[(d.classList.contains('sl-fghost') ? 'G-' + (d.__slOf && d.__slOf.dataset.sec) : d.dataset.sec)] = [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10); });
  window.__g.push({ r, sy: scrollY, n: document.querySelectorAll('#fsecs > .fsec[open]').length }); requestAnimationFrame(loop); })(); });
const stop = (p) => p.evaluate(() => { window.__gOn = false; return window.__g; });
// the row of big buttons, in its order, by place: a button and the copy that stands in for it while it is open are the same place
function shift(frames) {
  let max = 0, at = '';
  const norm = (r) => { const o = {}; Object.keys(r).forEach((k) => { o[k.replace(/^G-/, '')] = r[k]; }); return o; };
  const f0 = norm(frames[0].r);
  frames.forEach((f, i) => { const m = norm(f.r); Object.keys(f0).forEach((k) => { if (!m[k]) { if (max < 999) { max = 999; at = k + ' missing in frame ' + i; } return; }
    const d = Math.max(...f0[k].map((v, j) => Math.abs(v - m[k][j]))); if (d > max) { max = d; at = k + ' frame ' + i; } }); });
  return { max, at, scroll: [...new Set(frames.map((f) => Math.round(f.sy)))], maxOpen: Math.max(...frames.map((f) => f.n)) };
}
const sum = (sec) => `#fsecs > .fsec[data-sec="${sec}"]:not(.sl-fghost) > summary`;

(async () => {
  const b = await chromium.launch();
  // ---------------- desktop, light
  let { ctx, p } = await open(b, { w: 1366 });
  // 1. icons + colours
  const look = await p.evaluate((SECS) => SECS.map((s) => { const d = document.querySelector(`#fsecs > .fsec[data-sec="${s}"]`); const cs = getComputedStyle(d); const t = d.querySelector('.fsec-t');
    const ib = getComputedStyle(t, '::before'), tile = getComputedStyle(d.querySelector('summary'), '::before');
    // P21: the line icon is drawn by summary::before (no tile any more), .fsec-t::before is the small dot beside the label
    return { s, ico: cs.getPropertyValue('--fs-ico').trim(), mask: tile.webkitMaskImage || tile.maskImage, iw: tile.width, tw: ib.width, hue: cs.getPropertyValue('--s').trim(), bg: cs.backgroundColor, tile: tile.backgroundColor }; }), SECS);
  ok(look.every((x) => /^url\("data:image\/svg\+xml/.test(x.ico) && /svg/.test(x.mask)), 'icons: all 10 big buttons have their icon (inline SVG mask)');
  ok(new Set(look.map((x) => x.ico)).size === 10, 'icons: 10 different icons');
  ok(look.every((x) => x.ico.includes("stroke-width='1.8'") && x.ico.includes("stroke-linecap='round'") && x.ico.includes("viewBox='0 0 24 24'")), 'icons: one style (24 grid, 1.8 stroke, round caps) - FC18 classic set');
  ok(look.every((x) => x.iw === '18px' && x.tw === '6px'), 'icons: 18px line icon and a 6px dot beside the label - P21 (' + look[0].iw + ' / ' + look[0].tw + ')');
  // P21 (21 Dec 2026, Eduardo: "Do not make every button exactly the same color"): each big button its own light natural colour
  ok(new Set(look.map((x) => x.bg)).size === 10, 'colours: ten coordinated light colours, one per big button - P21 (' + look.slice(0, 3).map((x) => x.bg).join(' ') + ' ...)');
  // labels centred, no tick
  const geo = await p.evaluate(() => [...document.querySelectorAll('#fsecs > .fsec > summary')].map((s) => { const a = s.getBoundingClientRect(), t = s.querySelector('.fsec-t').getBoundingClientRect(); return Math.abs((a.top + a.height / 2) - (t.top + t.height / 2)); }));
  ok(Math.max(...geo) <= 1, 'labels vertically centred in the big buttons (max off-centre ' + Math.max(...geo).toFixed(2) + 'px)');
  // 2. hover (P21: the preview pop-up was replaced by the real panel dropping down under its button - tests/filters-p21.js)
  let bb = await (await p.$(sum('traits'))).boundingBox();
  await p.mouse.move(bb.x + 50, bb.y + 20); await p.waitForTimeout(60);
  ok(await p.evaluate(() => !document.querySelector('#fsecs > .fsec[data-sec="traits"]').open), 'hover: nothing opens at once (short wait first)');
  await p.waitForTimeout(700);
  let pv = await p.evaluate(() => { const d = document.querySelector('#fsecs > .fsec[data-sec="traits"]'); if (!d.open) return null; const r = d.querySelector('.fsec-body').getBoundingClientRect(), s = d.querySelector('summary').getBoundingClientRect();
    return { t: d.querySelector('.fsec-body').textContent, top: r.top, sb: s.bottom, left: r.left, right: r.right }; });
  ok(pv && /Black/.test(pv.t) && /Striped/.test(pv.t), 'hover: Characteristics opens its real panel');
  ok(pv && pv.top >= pv.sb && pv.top - pv.sb < 14 && pv.left >= 0 && pv.right <= 1366, 'hover: the panel is right under its button, inside the window');
  await p.mouse.move(bb.x + 50, 890, { steps: 4 }); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.querySelector('#fsecs > .fsec[open]')), 'hover: it goes when the mouse leaves');
  bb = await (await p.$(sum('habitats'))).boundingBox(); await p.mouse.move(bb.x + 50, bb.y + 20); await p.waitForTimeout(900);
  ok(await p.evaluate(() => /Rainforests/.test(document.querySelector('#fsecs > .fsec[data-sec="habitats"]').textContent) && document.querySelector('#fsecs > .fsec[data-sec="habitats"]').open), 'hover: Habitats opens with its habitat names');
  // 3. clicks: the row never moves, one panel at a time, no scrolling
  await rec(p); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(900);
  ok(await p.evaluate(() => document.querySelector('#fsecs > .fsec[data-sec="habitats"]').open), 'a click on the hover-opened button keeps it open (P21)');
  let fr = await stop(p), sh = shift(fr);
  ok(sh.max <= 0.5 && sh.scroll.length === 1, 'click to open Habitats: no other big button moves or resizes on any frame (' + fr.length + ' frames, max ' + sh.max + 'px ' + sh.at + '), page does not scroll');
  ok(await p.evaluate(() => document.querySelectorAll('#fsecs > .fsec[open]').length === 1 && document.querySelectorAll('#fsecs > .sl-fghost').length === 0 && document.querySelector('#fsecs > .fsec.sl-fd')), 'one panel open, dropping down under its own button (P21: no copy needed - the button keeps its place)');
  const gh = await p.evaluate(() => { const g = document.querySelector('#fsecs > .fsec.sl-fd'), o = document.querySelector('#fsecs > .fsec[data-sec="location"]'); const a = getComputedStyle(g), c = getComputedStyle(o), s = g.querySelector('summary');
    return { bw: a.borderTopWidth, bwo: c.borderTopWidth, fw: getComputedStyle(s).fontWeight, fwo: getComputedStyle(o.querySelector('summary')).fontWeight, bg: a.backgroundColor, bgo: c.backgroundColor, out: a.outlineStyle + getComputedStyle(s).outlineStyle, txt: s.textContent }; });
  ok(gh.bw === gh.bwo && gh.fw === gh.fwo, 'open button: same border width and weight as at rest (no extra border, no size change)');
  const op = await p.evaluate(() => { const d = document.querySelector('#fsecs > .fsec.sl-fd'), x = document.createElement('i'); x.style.color = getComputedStyle(d).getPropertyValue('--bac'); d.appendChild(x); const c = getComputedStyle(x).color; x.remove();
    return { bd: getComputedStyle(d).borderTopColor, ac: c, arrow: getComputedStyle(d.querySelector('.fsec-arrow')).transform }; });
  ok(op.bd === op.ac && op.arrow !== 'none', 'open button: shown by its own deep hairline and the turned arrow (P21) (' + op.bd + ', ' + op.arrow + ')');
  ok(!/[\u2713\u2714\u2705\u2611]/.test(gh.txt), 'open button: no tick');
  await rec(p); await p.click(sum('traits')); await p.waitForTimeout(900); fr = await stop(p); sh = shift(fr);
  ok(sh.max <= 0.5 && sh.scroll.length === 1 && sh.maxOpen <= 1, 'switch Habitats -> Characteristics: nothing moves (max ' + sh.max + 'px ' + sh.at + '), never two panels (max open ' + sh.maxOpen + ')');
  await rec(p); await p.click(sum('traits')); await p.waitForTimeout(900); fr = await stop(p); sh = shift(fr);
  ok(sh.max <= 0.5 && sh.scroll.length === 1, 'close by clicking the button again: nothing moves (max ' + sh.max + 'px ' + sh.at + ')');
  ok(await p.evaluate(() => !document.querySelector('#fsecs > .fsec[open]') && !document.querySelector('#fsecs > .sl-fghost')), 'closed: no panel, no copy left');
  // keyboard: Enter on a big button opens it, Enter on its copy closes it
  await p.focus(sum('venom')); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.querySelector('#fsecs > .fsec[data-sec="venom"]').open), 'keyboard: Enter opens a section');
  await p.focus(sum('venom')).catch(() => {}); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.querySelector('#fsecs > .fsec[open]')), 'keyboard: Enter on its button closes it');
  // 4. management row
  const m0 = await p.evaluate(() => { const r = document.getElementById('sl-fmgmt'), a = document.getElementById('sl-fm-all'), c = document.getElementById('sl-fm-clear'), f = document.querySelector('#fsecs > .fsec');
    return { above: r && r.getBoundingClientRect().bottom <= f.getBoundingClientRect().top, all: a.textContent, clr: c.textContent, dis: c.disabled, h: r.getBoundingClientRect().height }; });
  ok(m0.above && m0.h <= 34, 'management row above the big buttons, small (' + m0.h + 'px)');
  ok(m0.all === 'Expand all sections' && m0.clr === 'Clear all filters' && m0.dis, 'management: "Expand all sections", "Clear all filters" switched off while no filter is on');
  await p.click('#sl-fm-all'); await p.waitForTimeout(1500);
  let m1 = await p.evaluate(() => ({ n: document.querySelectorAll('#fsecs > .fsec[open]').length, g: document.querySelectorAll('#fsecs > .sl-fghost').length, all: document.getElementById('sl-fm-all').textContent, ex: document.getElementById('sl-fm-all').getAttribute('aria-expanded') }));
  ok(m1.n === 10 && m1.g === 10 && m1.all === 'Collapse all sections' && m1.ex === 'true', 'Expand all sections opens all 10, the button becomes "Collapse all sections" (' + JSON.stringify(m1) + ')');
  await p.click(sum('cons')); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.querySelectorAll('#fsecs > .fsec[open]').length === 9 && document.getElementById('sl-fm-all').textContent === 'Expand all sections'), 'with every section open, a click on one panel header closes only that one (9 stay open; the button offers Show all again)');
  await p.click('#sl-fm-all'); await p.waitForTimeout(1200);
  const y0 = await p.evaluate(() => document.getElementById('sl-fm-all').getBoundingClientRect().top);
  await p.click('#sl-fm-all'); await p.waitForTimeout(1200);
  m1 = await p.evaluate(() => ({ n: document.querySelectorAll('#fsecs > .fsec[open]').length, g: document.querySelectorAll('#fsecs > .sl-fghost').length, all: document.getElementById('sl-fm-all').textContent, y: document.getElementById('sl-fm-all').getBoundingClientRect().top }));
  ok(m1.n === 0 && m1.g === 0 && m1.all === 'Expand all sections' && Math.abs(m1.y - y0) <= 2, 'Collapse all sections closes them all, and the button stays where it was on the screen');
  await p.evaluate(() => document.getElementById('chip-venom').click()); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.getElementById('sl-fm-clear').disabled), 'Clear all filters switches on when a filter is on');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('fbar-reset')).display === 'none' && getComputedStyle(document.getElementById('fbar')).display !== 'none'), 'the bar of picked filters keeps its pills; its own reset is not shown twice');
  await p.click('#sl-fm-clear'); await p.waitForTimeout(2000);
  // D19-CAT (19 Dec 2026): the whole list grows with the taxonomy (4,273 -> 4,459 cards), so any 4,xxx total
  ok(await p.evaluate(() => !document.querySelector('#fsecs .chip.active#chip-venom') && document.getElementById('sl-fm-clear').disabled && /4,\d{3} species/.test(document.getElementById('result-count').textContent)), 'Clear all filters clears them (whole list back) and switches itself off');
  ok(p.errs.length === 0, 'desktop: no page errors ' + p.errs.join(' | '));
  await ctx.close();
  // ---------------- desktop, dark: the preview and the buttons follow the theme
  ({ ctx, p } = await open(b, { w: 1366, dark: true }));
  bb = await (await p.$(sum('danger'))).boundingBox(); await p.mouse.move(bb.x + 50, bb.y + 20); await p.waitForTimeout(900);
  const dk = await p.evaluate(() => { const d = document.querySelector('#fsecs > .fsec[data-sec="danger"]'); if (!d.open) return null; const e = d.querySelector('.fsec-body'); return getComputedStyle(e).backgroundColor + ' ' + getComputedStyle(e).color + ' ' + e.textContent.slice(0, 80); });
  ok(dk && /rgb\((3[0-9]|[4-9][0-9]), /.test(dk) && /Generally low risk/.test(dk), 'dark: the drop-down panel is a fresh mid green (not near-black) with light words (' + dk + ')');
  ok(p.errs.length === 0, 'dark: no page errors ' + p.errs.join(' | '));
  await ctx.close();
  // ---------------- phone 390 (touch): no preview, one line under each section in the sheet, taps never move the list
  ({ ctx, p } = await open(b, { w: 390 }));
  await p.evaluate(() => document.getElementById('grid').scrollIntoView()); await p.waitForTimeout(300);
  await p.tap('#sl-fbtn'); await p.waitForTimeout(1200);
  const ph = await p.evaluate((SECS) => SECS.map((s) => { const t = document.querySelector(`#fsecs > .fsec[data-sec="${s}"] .fsec-t`); const a = getComputedStyle(t, '::after'); return { s, sub: t.getAttribute('data-sub'), shown: a.content !== 'none' && a.display === 'block', w: t.getBoundingClientRect().right }; }), SECS);
  ok(ph.every((x) => x.sub && x.shown && x.w <= 390), 'phone: every section says what is inside in one line under its name (' + ph.slice(0, 3).map((x) => x.sub).join(' | ') + ')');
  const pm = await p.evaluate(() => ({ all: getComputedStyle(document.getElementById('sl-fm-all')).display, clr: getComputedStyle(document.getElementById('sl-fm-clear')).display, foot: !!document.getElementById('sl-fsheet-clear') }));
  ok(pm.all !== 'none' && pm.clr === 'none' && pm.foot, 'phone: "Show all sections" in the sheet; Clear all stays in the sheet footer (not twice)');
  await rec(p);
  await p.tap(sum('traits')); await p.waitForTimeout(1000);
  fr = await stop(p);
  const before = fr[0].r, after = fr[fr.length - 1].r;
  const moved = ['family', 'location', 'habitats'].map((k) => Math.max(...before[k].map((v, j) => Math.abs(v - after[k][j]))));
  ok(Math.max(...moved) <= 0.5, 'phone: opening Characteristics does not move the sections above it (' + moved.join(',') + ')');
  ok(await p.evaluate(() => { const e = document.getElementById('sl-fprev'); return !e || e.hidden; }), 'phone: no hover preview on a touch screen');
  ok(p.errs.length === 0, 'phone: no page errors ' + p.errs.join(' | '));
  await ctx.close();
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})().catch((e) => { console.error(e); process.exit(1); });
