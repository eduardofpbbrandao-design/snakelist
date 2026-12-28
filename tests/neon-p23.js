// P23 (23 Dec 2026, docs/quality/design-p23-neon-root.md) - NO NEON, NO ALMOST-BLACK in and around the big filter buttons.
// Eduardo: "REMOVE THE NEON COLORS NOW. DO NOT REPLACE THEM WITH ALMOST-BLACK BUTTONS. USE CLASSIC, NATURAL SNAKELIST COLORS."
// Walks every visible element of the filter area - the "Expand all / Clear all" row, the ten big buttons, the hover description card,
// keyboard focus, an open panel with picked options, and the phone Filters sheet (390px, a section open, an option picked, the Show button) -
// in light and dark, with the Christmas theme ON (the page date is not faked: run in December, or set XMAS=force to add the Christmas class
// the page uses), and checks every computed colour that paints something (text, background, borders, outline, SVG fill/stroke, shadows):
//   FAIL "fluorescent": HSL saturation > 60% and lightness > 55%, or a yellow-green (hue 55-160) with saturation > 45% and lightness 45-82%
//   FAIL "almost black": a big button (or sheet section) whose background luminance is below 0.06
// Colours with alpha < 0.35 are tints and are skipped. Photos (background images) are not colours and are skipped.
// AUDIT=1 also prints, for each finding, the CSS rule(s) that set it (selector + <style id> or file) via the DevTools protocol.
// Run after python3 build-site.py:   PORT=9571 PAGE=index.html node tests/neon-p23.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9571), PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/';
const AUDIT = !!process.env.AUDIT;
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const errs = [], found = new Map();

async function open(b, { w, h, dark, touch }) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(w + ': ' + e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, dark);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()));
  return { ctx, p };
}

// runs in the page: every painted colour of the visible elements under the given roots
function scan(roots) {
  const parse = (s) => { const m = s && s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const hsl = ({ r, g, b }) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
    return { h, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l }; };
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = ({ r, g, b }) => 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255);
  const neon = (c) => { const { h, s, l } = hsl(c); return (s > 0.6 && l > 0.55) || (h >= 55 && h <= 160 && s > 0.45 && l >= 0.45 && l <= 0.82); };
  const name = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : '')) + (e.closest('[data-sec]') ? `[${e.closest('[data-sec]').dataset.sec}]` : '');
  const out = [], dark = [];
  let k = 0;
  for (const root of roots.map((s) => document.querySelector(s)).filter(Boolean)) {
    for (const e of [root, ...root.querySelectorAll('*')]) {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || +cs.opacity < 0.05 || r.bottom < 0 || r.top > innerHeight) continue;
      const props = [];
      const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (hasText) props.push(['color', cs.color]);
      props.push(['background-color', cs.backgroundColor]);
      for (const sd of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(cs['border' + sd + 'Width']) > 0 && cs['border' + sd + 'Style'] !== 'none') props.push(['border-' + sd.toLowerCase() + '-color', cs['border' + sd + 'Color']]);
      if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) props.push(['outline-color', cs.outlineColor]);
      if (e instanceof SVGElement) { if (cs.fill !== 'none') props.push(['fill', cs.fill]); if (cs.stroke !== 'none') props.push(['stroke', cs.stroke]); }
      for (const [pn, v] of [['box-shadow', cs.boxShadow], ['text-shadow', cs.textShadow]]) if (v && v !== 'none') (v.match(/rgba?\([^)]+\)/g) || []).forEach((c) => props.push([pn, c]));
      for (const [pn, v] of props) { const c = parse(v); if (!c || c.a < 0.35) continue; if (neon(c)) { if (!e.hasAttribute('data-neon-i')) e.setAttribute('data-neon-i', ++k); out.push({ i: e.getAttribute('data-neon-i'), el: name(e), prop: pn, val: v, hsl: hsl(c) }); } }
      if (e.matches('#fsecs > .fsec:not(.sl-fghost) > summary, .sl-fsheet-body .fsec > summary, #sl-fsheet-panel .fsec > summary')) { const c = parse(cs.backgroundColor); if (c && c.a > 0.5 && lum(c) < 0.06) dark.push(name(e) + ' ' + cs.backgroundColor + ' L ' + lum(c).toFixed(3)); }
    }
  }
  return { out, dark };
}

async function sources(p, cdp, sheets) {
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-neon-i]' });
  const res = {};
  for (const nodeId of nodeIds) {
    const { attributes } = await cdp.send('DOM.getAttributes', { nodeId }); const i = attributes[attributes.indexOf('data-neon-i') + 1];
    const m = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
    const rules = [...(m.matchedCSSRules || []).map((x) => [x, 0]), ...(m.inherited || []).flatMap((h, d) => (h.matchedCSSRules || []).map((x) => [x, d + 1]))];
    res[i] = rules.map(([x, inh]) => ({ inh, sel: x.rule.selectorList.text.slice(0, 120), sheet: sheets[x.rule.styleSheetId] || x.rule.origin,
      decl: x.rule.style.cssProperties.filter((d) => d.value && /color|background|border|outline|fill|stroke|shadow|--/.test(d.name)).map((d) => d.name + ': ' + d.value).join('; ').slice(0, 220) })).filter((r) => r.decl);
  }
  await p.evaluate(() => document.querySelectorAll('[data-neon-i]').forEach((e) => e.removeAttribute('data-neon-i')));
  return res;
}

async function check(p, cdp, sheets, M, roots, prop) {
  const { out, dark } = await p.evaluate(scan, roots);
  const src = AUDIT && out.length ? await sources(p, cdp, sheets) : {};
  for (const f of out) { const key = `${M.split(' ')[1]}|${f.el}|${f.prop}|${f.val}`; if (!found.has(key)) found.set(key, { M, ...f, src: src[f.i] }); }
  if (!AUDIT) await p.evaluate(() => document.querySelectorAll('[data-neon-i]').forEach((e) => e.removeAttribute('data-neon-i')));
  ok(out.length === 0, `${M} ${prop}: no fluorescent colour` + (out.length ? ` (${out.length}: ${out.slice(0, 4).map((f) => f.el + ' ' + f.prop + ' ' + f.val).join(' | ')})` : ''));
  ok(dark.length === 0, `${M} ${prop}: no almost-black button` + (dark.length ? ` (${dark.slice(0, 3).join(' | ')})` : ''));
}

async function attach(p) {
  const cdp = await p.context().newCDPSession(p), sheets = {};
  if (AUDIT) {
    await cdp.send('DOM.enable');
    cdp.on('CSS.styleSheetAdded', async ({ header }) => { sheets[header.styleSheetId] = header.sourceURL && !/index\.html|snakelist-synced/.test(header.sourceURL) ? header.sourceURL.replace(/^.*?\/\/[^/]+\//, '') : 'inline';
      if (header.ownerNode) try { const d = await cdp.send('DOM.describeNode', { backendNodeId: header.ownerNode }); const a = d.node.attributes || []; const id = a[a.indexOf('id') + 1]; if (a.includes('id')) sheets[header.styleSheetId] = '<style id=' + id + '>'; } catch (e) {} });
    await cdp.send('CSS.enable');
  }
  return { cdp, sheets };
}

(async () => {
  const b = await chromium.launch();
  const XROW = ['#fsecs', '#sl-fdesc', '.fsec-tools', '.sl-fmgmt', '#fsecs-tools'];
  for (const dark of [false, true]) {
    const M = `1366 ${dark ? 'dark' : 'light'}`;
    const { ctx, p } = await open(b, { w: 1366, h: 900, dark, touch: false });
    const { cdp, sheets } = await attach(p);
    const xmas = await p.evaluate(() => [...document.documentElement.classList, ...document.body.classList].filter((c) => /^xm$|xmas|christmas|festive/i.test(c)).join(' '));
    ok(!!xmas || process.env.XMAS === 'off', `${M}: Christmas theme is on while checking (${xmas || 'none'})`);
    const roots = ['#fsecs', '#sl-fdesc'].concat(await p.evaluate(() => { const f = document.getElementById('fsecs'); return f && f.parentElement && f.parentElement.id ? ['#' + f.parentElement.id] : []; }));
    await p.evaluate(() => { const f = document.getElementById('fsecs'); window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 140); }); await p.waitForTimeout(400);
    await check(p, cdp, sheets, M, roots, 'rest');
    // hover (description card) on each of three buttons
    for (const s of ['family', 'danger', 'mine']) {
      const bb = await p.locator(`#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost) > summary`).boundingBox();
      await p.mouse.move(bb.x + 20, bb.y + 8, { steps: 3 }); await p.mouse.move(bb.x + 30, bb.y + bb.height / 2, { steps: 3 }); await p.waitForTimeout(700);
      await check(p, cdp, sheets, M, roots, 'hover ' + s);
    }
    await p.mouse.move(5, 5); await p.waitForTimeout(300);
    // keyboard focus ring
    await p.locator('#fsecs > .fsec[data-sec="location"]:not(.sl-fghost) > summary').focus(); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await p.waitForTimeout(400);
    await check(p, cdp, sheets, M, roots, 'focus');
    // open panels with picked options
    for (const s of ['family', 'venom', 'traits', 'cons']) {
      await p.locator(`#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost) > summary`).click(); await p.waitForTimeout(700);
      await p.evaluate((s) => { const body = document.querySelector(`#fsecs > .fsec[data-sec="${s}"][open]:not(.sl-fghost) .fsec-body`); if (!body) return;
        [...body.querySelectorAll('button, label, .chip')].filter((x) => x.offsetParent && !/see all|more|clear|done|\?/i.test(x.textContent)).slice(0, 2).forEach((x) => x.click()); }, s);
      await p.waitForTimeout(800);
      await check(p, cdp, sheets, M, roots, 'open ' + s + ' + picked');
      await p.mouse.move(5, 5);
      await check(p, cdp, sheets, M, roots, 'after picking ' + s + ' (button with picks)');
      await p.locator(`#fsecs > .fsec[data-sec="${s}"]:not(.sl-fghost) > summary`).click(); await p.waitForTimeout(500);
    }
    await ctx.close();
    // phone sheet
    const P = `390 ${dark ? 'dark' : 'light'}`;
    const m = await open(b, { w: 390, h: 844, dark, touch: true });
    const mc = await attach(m.p);
    if (await m.p.$('#sl-fbtn')) {
      await m.p.tap('#sl-fbtn'); await m.p.waitForTimeout(1000);
      const sroots = ['#sl-fsheet-panel', '#sl-fbtn'];
      await check(m.p, mc.cdp, mc.sheets, P, sroots, 'sheet');
      await m.p.evaluate(() => { const s = document.querySelector('#sl-fsheet-panel .fsec[data-sec="venom"] > summary') || document.querySelector('#sl-fsheet-panel .fsec > summary'); s && s.click(); });
      await m.p.waitForTimeout(800);
      await m.p.evaluate(() => { const b = document.querySelector('#sl-fsheet-panel .fsec[open] .fsec-body'); b && [...b.querySelectorAll('button, label, .chip')].filter((x) => x.offsetParent).slice(0, 1).forEach((x) => x.click()); });
      await m.p.waitForTimeout(800);
      await check(m.p, mc.cdp, mc.sheets, P, sroots, 'sheet section open + picked');
    } else ok(false, P + ': phone Filters button #sl-fbtn missing');
    await m.ctx.close();
  }
  ok(errs.length === 0, 'no page errors (' + errs.slice(0, 3).join(' | ') + ')');
  if (AUDIT) {
    console.log('\n=== AUDIT: unique fluorescent colours ===');
    for (const f of found.values()) {
      console.log(`${f.M} | ${f.el} | ${f.prop} | ${f.val} | h${Math.round(f.hsl.h)} s${Math.round(f.hsl.s * 100)} l${Math.round(f.hsl.l * 100)}`);
      (f.src || []).filter((r) => !r.inh || /color|fill|stroke/.test(f.prop) && f.prop !== 'background-color').filter((r) => r.decl.includes(f.prop.replace(/-(top|right|bottom|left)-/, '-').replace('-color', '')) || /var\(/.test(r.decl)).slice(-4).forEach((r) => console.log(`     ${r.inh ? '(inherited) ' : ''}${r.sheet} :: ${r.sel} { ${r.decl} }`));
    }
  }
  console.log(`\n${passes} passed, ${fails} failed`);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
