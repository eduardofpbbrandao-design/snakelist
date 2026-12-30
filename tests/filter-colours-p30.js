// P30 (30 Dec 2026) - filter colour OPTIONS A/B/C, preview only (docs/requests/2026-12-30/01-multi-search-filter-colours.md, point 7).
// Eduardo: "The colours of buttons should be better for filters." Three options behind ?filtercolors=a|b|c (sessionStorage, ?filtercolors=off ends it).
// Checks:
//  1. WITHOUT the switch nothing changes: the computed colours of the ten big filter buttons (closed, open, with picks), their text,
//     icon, badge and the options inside (at rest + picked) equal the recorded unchanged look (tests/filter-colours-p30-baseline.json,
//     recorded from the build before P30 with RECORD=1).
//  2. With each option, light + dark, desktop 1366 + phone 390 sheet: text on the buttons and options meets WCAG AA (4.5:1) -
//     button label, open button, button with picks, badge number, option at rest, option picked (+ its count), phone subtitle.
//  3. No checkmark on picked options / buttons (no tick character in ::before/::after, no check/tick element).
//  4. No neon: every painted colour in the filter area (text, background, borders, outline, SVG, shadows; alpha >= .35) must stay
//     inside the limit used since P23: FAIL if HSL saturation > 60% with lightness > 55%, or hue 55-160 (yellow-green) with
//     saturation > 45% and lightness 45-82%. Also no almost-black button (background luminance < 0.06).
//  5. No page errors; nothing written to localStorage by the switch (sessionStorage only); the switch is remembered for the tab and
//     ?filtercolors=off ends it.
// Run after python3 build-site.py:   PORT=9771 node tests/filter-colours-p30.js      (RECORD=1 PAGE=<old build> to record the baseline)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = +(process.env.PORT || 9771), PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/';
const BASEFILE = path.join(__dirname, 'filter-colours-p30-baseline.json');
const RECORD = !!process.env.RECORD;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const errs = [];
const SEED = { 'sl-consent': 'essential', 'sl-intro-seen': '1', 'sl-tour-done': '1', 'sl-tour-seen': '1', 'sl-news-off': '1', 'sl-level-seen': '1', 'sl-ann:xmas-extended-2027': 'seen|1' };

async function open(b, { w, h, dark, touch, q }) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(`${w} ${q || ''}: ${e.message}`));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(([seed, dark]) => { if (sessionStorage.getItem('__t_seeded')) return; sessionStorage.setItem('__t_seeded', '1');
    for (const k in seed) localStorage.setItem(k, seed[k]); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, [SEED, dark]);
  await p.goto(BASE + PAGE + (q || ''), { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()));
  return { ctx, p };
}

// ---- in-page helpers (installed once per page) ----
function helpers() {
  const parse = (s) => { if (!s) return null; let m = s.match(/rgba?\(([^)]+)\)/);
    if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; }
    m = s.match(/color\(srgb ([^)]+)\)/); if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return { r: v[0] * 255, g: v[1] * 255, b: v[2] * 255, a: v.length > 3 ? v[3] : 1 }; }
    return null; };
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = ({ r, g, b }) => 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255);
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  // the colour actually behind an element: its background composited over its ancestors' (box-shadow inset veils ignored)
  const bgOf = (e) => { const layers = []; for (let x = e; x; x = x.parentElement) { const c = parse(getComputedStyle(x).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } }
    let col = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) col = over(layers[i], col); return col; };
  const cr = (fg, bg) => { const f = fg.a < 1 ? over(fg, bg) : fg; const x = lum(f), y = lum(bg); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hsl = ({ r, g, b }) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
    return { h, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l }; };
  const neon = (c) => { const { h, s, l } = hsl(c); return (s > 0.6 && l > 0.55) || (h >= 55 && h <= 160 && s > 0.45 && l >= 0.45 && l <= 0.82); };
  window.__fc = { parse, lum, bgOf, cr, hsl, neon, hex: (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') };
}

// contrast of the text pieces in the filter area; returns [{what, ratio, fg, bg}]
function contrasts(phone) {
  const F = window.__fc, out = [];
  const add = (what, e, pseudo) => { if (!e) return; const cs = getComputedStyle(e, pseudo || null); if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const fg = F.parse(cs.color), bg = F.bgOf(e); if (!fg) return; out.push({ what, ratio: +F.cr(fg, bg).toFixed(2), fg: F.hex(fg), bg: F.hex(bg) }); };
  const secs = phone ? [...document.querySelectorAll('#sl-fsheet-panel #fsecs > .fsec')] : [...document.querySelectorAll('#fsecs > .fsec:not([open]), #fsecs > .fsec.sl-fghost')];
  for (const s of secs) {
    const st = s.classList.contains('sl-fghost') ? 'open' : s.querySelector('.fsec-n:not([hidden])') ? 'with picks' : s.open ? 'open' : 'rest';
    const sum = s.querySelector(':scope > summary');
    add(`button ${s.dataset.sec} (${st}) label`, sum.querySelector('.fsec-t') || sum);
    if (phone) add(`button ${s.dataset.sec} (${st}) subtitle`, sum.querySelector('.fsec-t[data-sub]'), '::after');
    const n = sum.querySelector('.fsec-n:not([hidden])'); if (n) add(`button ${s.dataset.sec} badge number`, n, phone ? null : '::after');
  }
  const scope = phone ? '#sl-fsheet-panel' : '#fsecs';
  for (const c of document.querySelectorAll(`${scope} .fsec[open]:not(.sl-fghost) .chip`)) {
    if (!c.offsetParent || c.matches('#type-chips .chip, #continent-chips .chip, .fam-photo, .hab-chip[data-habitat]')) continue;
    const lab = (c.querySelector('.chip-label') || c).textContent.trim().split('\n')[0].slice(0, 22);
    add(`option "${lab}" ${c.classList.contains('active') ? 'PICKED' : 'rest'}`, c);
    add(`option "${lab}" ${c.classList.contains('active') ? 'PICKED' : 'rest'} count`, c.querySelector('.chip-n'));
  }
  return out;
}

// every painted colour in the filter area that breaks the neon limit + almost-black buttons
function neonScan(roots) {
  const F = window.__fc, bad = [], black = [];
  for (const root of roots.map((s) => document.querySelector(s)).filter(Boolean)) for (const e of [root, ...root.querySelectorAll('*')]) {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || +cs.opacity < 0.05) continue;
    const cd = e.closest('details:not([open])'); if (cd && !e.closest('details:not([open]) > summary')) continue; // inside a closed section = not drawn
    const props = [['background-color', cs.backgroundColor], ['border-top-color', cs.borderTopWidth !== '0px' && cs.borderTopStyle !== 'none' ? cs.borderTopColor : ''], ['border-left-color', cs.borderLeftWidth !== '0px' && cs.borderLeftStyle !== 'none' ? cs.borderLeftColor : '']];
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) props.push(['color', cs.color]);
    if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) props.push(['outline-color', cs.outlineColor]);
    if (e instanceof SVGElement) { props.push(['fill', cs.fill]); props.push(['stroke', cs.stroke]); }
    for (const v of [cs.boxShadow, cs.textShadow]) (v && v !== 'none' ? v.match(/rgba?\([^)]+\)|color\(srgb[^)]+\)/g) || [] : []).forEach((c) => props.push(['shadow', c]));
    for (const ps of ['::before', '::after']) { const pc = getComputedStyle(e, ps); if (pc.content && pc.content !== 'none' && pc.display !== 'none') { props.push([ps + ' background', pc.backgroundColor]); props.push([ps + ' color', pc.color]); } }
    for (const [pn, v] of props) { const c = F.parse(v); if (c && c.a >= 0.35 && F.neon(c)) { const h = F.hsl(c); bad.push(`${e.id || e.className.toString().slice(0, 30)} ${pn} ${v} (h${Math.round(h.h)} s${Math.round(h.s * 100)} l${Math.round(h.l * 100)})`); } }
    if (e.matches('#fsecs > .fsec')) { const c = F.parse(cs.backgroundColor); if (c && c.a > 0.5 && F.lum(c) < 0.06) black.push(e.dataset.sec + ' ' + cs.backgroundColor); }
  }
  return { bad: [...new Set(bad)], black };
}

function noTicks() {
  const bad = [];
  for (const e of document.querySelectorAll('#fsecs .chip.active, #fsecs > .fsec.sl-fghost > summary, #fsecs > .fsec:has(.fsec-n:not([hidden])) > summary, #sl-fsheet-panel .chip.active')) {
    for (const ps of ['::before', '::after']) { const c = getComputedStyle(e, ps).content || ''; if (/[\u2713\u2714\u2705\u2611]|\\2713|\\2714/.test(c)) bad.push((e.id || e.className) + ps + ' ' + c); }
    if (e.querySelector('[class*="check"], [class*="tick"], svg[aria-label*="check" i]')) bad.push((e.id || e.className) + ' has a check element');
    if (/[\u2713\u2714\u2705]/.test(e.textContent)) bad.push((e.id || e.className) + ' text tick');
  }
  return bad;
}

// the computed look of the filter area (for the "nothing changes without the switch" comparison)
function snapshot() {
  const props = ['color', 'backgroundColor', 'borderTopColor', 'borderLeftColor', 'boxShadow', 'outlineColor'];
  const take = (e, ps) => { const cs = getComputedStyle(e, ps || null); return props.map((p) => cs[p]).join('|'); };
  const o = {};
  for (const s of document.querySelectorAll('#fsecs > .fsec')) {
    const k = s.dataset.sec + (s.classList.contains('sl-fghost') ? ':ghost' : s.open ? ':open' : '');
    const sum = s.querySelector(':scope > summary');
    o[k] = [take(s), take(sum), take(sum, '::before'), sum.querySelector('.fsec-t') ? take(sum.querySelector('.fsec-t'), '::before') : '', sum.querySelector('.fsec-n') ? take(sum.querySelector('.fsec-n')) : ''].join(' # ');
  }
  for (const c of document.querySelectorAll('#fsecs .fsec[open]:not(.sl-fghost) .chip')) if (c.offsetParent) o['chip ' + (c.id || c.dataset.cons || c.dataset.trait || c.textContent.trim().slice(0, 16)) + (c.classList.contains('active') ? ' on' : '')] = take(c) + ' # ' + (c.querySelector('.chip-n') ? take(c.querySelector('.chip-n')) : '');
  return o;
}

async function desktopStates(p, cb) {
  await p.addScriptTag({ content: '(' + helpers + ')()' });
  await p.evaluate(() => { const f = document.getElementById('fsecs'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 120); });
  await p.mouse.move(3, 3); await p.waitForTimeout(400);
  await cb('closed');
  const sum = (s) => p.locator(`#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost) > summary`);
  await sum('cons').click(); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelectorAll('#fsecs > .fsec[data-sec="cons"][open]:not(.sl-fghost) .chip:is([data-cons="LC"], [data-cons="VU"])').forEach((x) => x.click()));
  await p.waitForTimeout(500); await sum('cons').click(); await p.waitForTimeout(500);
  for (const [s, ids] of [['venom', ['chip-venom', 'chip-poison']], ['other', ['chip-popular', 'chip-rare']], ['mine', ['chip-mine-seen']]]) {
    await sum(s).click(); await p.waitForTimeout(600);
    await p.evaluate((ids) => ids.forEach((id) => { const c = document.getElementById(id); c && c.click(); }), ids);
    await p.mouse.move(3, 3); await p.waitForTimeout(600);
    await cb('open ' + s + ' + picked');
    await sum(s).click(); await p.waitForTimeout(500);
  }
}

(async () => {
  const b = await chromium.launch();
  // ---------- 1. without the switch: identical to the recorded unchanged look ----------
  const snaps = {};
  for (const dark of [false, true]) {
    const T = dark ? 'dark' : 'light';
    const { ctx, p } = await open(b, { w: 1366, h: 900, dark });
    ok(await p.evaluate(() => !document.documentElement.hasAttribute('data-sl-fcol')), `${T}: no data-sl-fcol without the switch`);
    await desktopStates(p, async (st) => { snaps[T + ' ' + st] = await p.evaluate(snapshot); });
    await ctx.close();
  }
  if (RECORD) { fs.writeFileSync(BASEFILE, JSON.stringify(snaps, null, 1)); console.log('recorded baseline ->', BASEFILE, Object.keys(snaps).length, 'states'); }
  else {
    const base = JSON.parse(fs.readFileSync(BASEFILE, 'utf8')); let n = 0; const diff = [];
    for (const st in base) for (const k in base[st]) { n++; if (!snaps[st] || snaps[st][k] !== base[st][k]) diff.push(`${st} | ${k}: ${base[st][k]} -> ${snaps[st] && snaps[st][k]}`); }
    ok(diff.length === 0 && n > 100, `without the switch the filter colours equal the unchanged build (${n} element looks compared${diff.length ? ', ' + diff.length + ' differ: ' + diff.slice(0, 3).join(' || ') : ''})`);
  }
  if (RECORD) { await b.close(); return; }

  // ---------- 2-4. each option ----------
  const report = {};
  for (const o of ['a', 'b', 'c']) for (const dark of [false, true]) {
    const T = dark ? 'dark' : 'light', M = `option ${o.toUpperCase()} 1366 ${T}`;
    const { ctx, p } = await open(b, { w: 1366, h: 900, dark, q: '?filtercolors=' + o });
    ok(await p.evaluate((o) => document.documentElement.getAttribute('data-sl-fcol') === o, o), `${M}: switch on (data-sl-fcol="${o}")`);
    const all = [];
    await desktopStates(p, async (st) => {
      all.push(...(await p.evaluate(contrasts, false)).map((x) => ({ ...x, st })));
      const nz = await p.evaluate(neonScan, ['#fsecs', '#sl-fdesc']);
      ok(nz.bad.length === 0, `${M} ${st}: no neon colour` + (nz.bad.length ? ' (' + nz.bad.slice(0, 3).join(' | ') + ')' : ''));
      ok(nz.black.length === 0, `${M} ${st}: no almost-black button` + (nz.black.length ? ' (' + nz.black.join(' | ') + ')' : ''));
      const t = await p.evaluate(noTicks); ok(t.length === 0, `${M} ${st}: no checkmark on picked options / buttons` + (t.length ? ' (' + t.slice(0, 3).join(' | ') + ')' : ''));
    });
    const low = all.filter((x) => x.ratio < 4.5);
    ok(low.length === 0, `${M}: all ${all.length} text pieces on buttons/options >= 4.5:1 (min ${Math.min(...all.map((x) => x.ratio))})` + (low.length ? ' LOW: ' + low.slice(0, 4).map((x) => `${x.st} ${x.what} ${x.ratio} ${x.fg}/${x.bg}`).join(' | ') : ''));
    const grp = (re) => { const v = all.filter((x) => re.test(x.what)).map((x) => x.ratio); return v.length ? Math.min(...v).toFixed(2) : '-'; };
    report[M] = { 'button label': grp(/label/), 'badge': grp(/badge/), 'option rest': grp(/rest$/), 'option picked': grp(/PICKED$/), 'counts': grp(/count/) };
    const ls = await p.evaluate(() => Object.keys(localStorage).filter((k) => /fcol|filtercolou?r/i.test(k) || /^[abc]$/.test(localStorage.getItem(k) || '') && /col/i.test(k)));
    ok(ls.length === 0, `${M}: nothing saved to localStorage by the switch (${ls.join(',')})`);
    await ctx.close();
    // phone sheet
    const P = `option ${o.toUpperCase()} 390 ${T}`;
    const m = await open(b, { w: 390, h: 844, dark, touch: true, q: '?filtercolors=' + o });
    await m.p.addScriptTag({ content: '(' + helpers + ')()' });
    await m.p.tap('#sl-fbtn'); await m.p.waitForTimeout(900);
    const pc = await m.p.evaluate(contrasts, true);
    await m.p.evaluate(() => { const s = document.querySelector('#sl-fsheet-panel .fsec[data-sec="venom"] > summary'); s && s.click(); }); await m.p.waitForTimeout(700);
    await m.p.evaluate(() => ['chip-venom', 'chip-poison'].forEach((id) => { const c = document.querySelector('#sl-fsheet-panel #' + id); c && c.click(); })); await m.p.waitForTimeout(700);
    pc.push(...(await m.p.evaluate(contrasts, true)));
    const plow = pc.filter((x) => x.ratio < 4.5);
    ok(plow.length === 0 && pc.length > 20, `${P} Filters sheet: all ${pc.length} text pieces >= 4.5:1 (min ${Math.min(...pc.map((x) => x.ratio))})` + (plow.length ? ' LOW: ' + plow.slice(0, 4).map((x) => `${x.what} ${x.ratio} ${x.fg}/${x.bg}`).join(' | ') : ''));
    report[P] = { 'button label': Math.min(...pc.filter((x) => /label/.test(x.what)).map((x) => x.ratio)).toFixed(2), 'subtitle': Math.min(...pc.filter((x) => /subtitle/.test(x.what)).map((x) => x.ratio)).toFixed(2), 'option picked': Math.min(...pc.filter((x) => /PICKED$/.test(x.what)).map((x) => x.ratio)).toFixed(2) };
    const nz = await m.p.evaluate(neonScan, ['#sl-fsheet-panel']);
    ok(nz.bad.length === 0 && nz.black.length === 0, `${P} sheet: no neon / almost-black` + (nz.bad.length ? ' (' + nz.bad.slice(0, 3).join(' | ') + ')' : ''));
    const t = await m.p.evaluate(noTicks); ok(t.length === 0, `${P} sheet: no checkmark on picked options`);
    await m.ctx.close();
  }

  // ---------- 5. remembered for the tab, ?filtercolors=off ends it ----------
  {
    const { ctx, p } = await open(b, { w: 1366, h: 900, q: '?filtercolors=b' });
    await p.goto(BASE + PAGE, { waitUntil: 'load' }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.documentElement.getAttribute('data-sl-fcol') === 'b' && sessionStorage.getItem('sl-fcol-p30') === 'b'), 'switch remembered for the tab (sessionStorage) after a reload without ?filtercolors');
    await p.goto(BASE + PAGE + '?filtercolors=off', { waitUntil: 'load' }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.documentElement.hasAttribute('data-sl-fcol') && sessionStorage.getItem('sl-fcol-p30') === null), '?filtercolors=off ends the preview');
    await p.goto(BASE + PAGE + '?filtercolors=zzz', { waitUntil: 'load' }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.documentElement.hasAttribute('data-sl-fcol')), 'an unknown value turns nothing on');
    ok(await p.evaluate(() => !Object.keys(localStorage).some((k) => /fcol|filtercolou?r/i.test(k))), 'no localStorage key for the switch');
    await ctx.close();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ' (' + errs.slice(0, 3).join(' | ') + ')' : ''));
  console.log('\nNeon limit: FAIL if HSL s > 60% with l > 55%, or hue 55-160 with s > 45% and l 45-82% (alpha < .35 skipped); almost-black = button bg luminance < 0.06');
  console.log('Lowest contrast per group (WCAG ratio):'); for (const k in report) console.log('  ' + k + ': ' + Object.entries(report[k]).map(([a, v]) => a + ' ' + v).join(', '));
  console.log(`\n${passes} passed, ${fails} failed`);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
