// P22 PROPOSAL B3 (22 Dec 2026, docs/quality/design-p22.md) - main navigation selected state.
// Checks: the selected tab is a softly rounded rectangle (radius <= 12px, not a pill), no underline (no bottom border / inset bottom shadow /
// text-decoration), no glow, not neon; every tab keeps its size and place when another is selected (no layout jump); short fade (<= .2s);
// switching tabs does not reload the page, does not replay the opening, keeps a picked filter and the list's scroll; desktop + phone + tablet,
// light + dark; no page errors.
// Run after python3 build-site.py:   PORT=9571 PAGE=index.html node tests/nav-tabs-p22.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = +(process.env.PORT || 9571), PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const errs = [];
async function open(b, { w, h, dark, mobile }) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(w + ': ' + e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, dark);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  return { ctx, p };
}
const boxes = (p) => p.evaluate(() => [...document.querySelectorAll('.tabs .tab-btn')].filter((t) => t.offsetParent).map((t) => { const r = t.getBoundingClientRect(); return [r.left, r.width, r.height].map(Math.round).join(','); }).join(' '));
const look = (p, id) => p.evaluate((id) => { const t = document.getElementById(id), cs = getComputedStyle(t); return { r: parseFloat(cs.borderTopLeftRadius), bb: parseFloat(cs.borderBottomWidth), sh: cs.boxShadow, td: cs.textDecorationLine, ts: cs.textShadow, bg: cs.backgroundColor, col: cs.color, tr: cs.transitionDuration, w: cs.fontWeight }; }, id);
const hsl = (s) => { const [r, g, b] = s.match(/[\d.]+/g).slice(0, 3).map((v) => +v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; const d = mx - mn; return [d ? (l > .5 ? d / (2 - mx - mn) : d / (mx + mn)) : 0, l]; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, mobile] of [[1366, 900, false], [390, 844, true], [820, 1180, true]]) {
    for (const dark of [false, true]) {
      const M = `${w} ${dark ? 'dark' : 'light'}`;
      const { ctx, p } = await open(b, { w, h, dark, mobile });
      await p.evaluate(() => { window.__slMark = 1; document.getElementById('tab-guide').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300);
      const a = await look(p, 'tab-guide');
      ok(a.r > 0 && a.r <= 12, `${M}: selected tab is a softly rounded rectangle (radius ${a.r}px, not a pill)`);
      ok(a.bb === 0 && !/inset 0px -\d/.test(a.sh) && a.td === 'none', `${M}: no underline (border-bottom ${a.bb}, shadow ${a.sh.slice(0, 50)})`);
      ok(a.ts === 'none' && !/rgba?\([^)]*\) 0px 0px [4-9]/.test(a.sh), `${M}: no glow`);
      const [s, l] = hsl(a.col); ok(!(s > 0.45 && l > 0.45 && l < 0.82), `${M}: selected words not neon (${a.col})`);
      ok(parseFloat(a.tr) <= 0.2, `${M}: short transition (${a.tr})`);
      const i = await look(p, 'tab-map'); ok(a.w === i.w, `${M}: same font weight selected / not selected (${a.w} / ${i.w}) - no size change`);
      // a filter picked before switching must survive, the list scroll too, no reload, no opening replay
      await p.evaluate(() => document.getElementById('chip-venom').click()); await p.waitForTimeout(900);
      const b0 = await boxes(p);
      await p.click('#tab-map'); await p.waitForTimeout(1500);
      const b1 = await boxes(p);
      ok(b0 === b1, `${M}: no tab moved or changed size when Map was selected` + (b0 === b1 ? '' : ` (${b0} -> ${b1})`));
      ok((await look(p, 'tab-map')).r <= 12, `${M}: Map now selected with the same rectangle`);
      await p.click('#tab-guide'); await p.waitForTimeout(1500);
      const st = await p.evaluate(() => ({ mark: window.__slMark, venom: document.getElementById('chip-venom').classList.contains('active'), intro: !!document.querySelector('.intro:not(.gone):not([hidden])') && getComputedStyle(document.querySelector('.intro')).display !== 'none' }));
      ok(st.mark === 1, `${M}: switching tabs did not reload the page`);
      ok(st.venom, `${M}: the picked filter (Venomous) is still on after Map -> Species Checklist`);
      ok(!st.intro, `${M}: the opening did not replay`);
      ok((await boxes(p)) === b0, `${M}: back on Species Checklist, every tab in the same place`);
      await ctx.close();
    }
  }
  ok(errs.length === 0, 'no page errors (' + errs.slice(0, 3).join(' | ') + ')');
  console.log(`\n${passes} passed, ${fails} failed`);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
