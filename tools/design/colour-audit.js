// D22-NEON (22 Dec 2026): colour audit. Walks the rendered SnakeList screens in light and dark mode and lists every computed colour
// that reads as neon / fluorescent / glowing: high saturation AND high lightness (HSL), plus every gradient background.
// Each finding: screen, theme, CSS property, colour, HSL, how many elements, an example selector, and a screenshot crop.
//   Usage: PORT=9571 PAGE=index.html node tools/design/colour-audit.js [outDir]
//   Writes <outDir>/colour-audit.json and crops <outDir>/crops/*.jpg (default docs/evidence/design-p22/audit)
// Thresholds (HSL, 0-1): "neon" = .45 <= L <= .82 and S >= .62 (S >= .42 for yellow-green hues 55-160) (photos skipped); "harsh" = S >= .5 and .35 <= L < .42 on a background larger
// than 600 px^2; yellow-green (hue 55-150) is called out because Eduardo named neon green and fluorescent yellow.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = +(process.env.PORT || 9571), PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/';
const OUT = process.argv[2] || 'docs/evidence/design-p22/audit';
fs.mkdirSync(path.join(OUT, 'crops'), { recursive: true });
const SCREENS = [
  { id: 'home', tab: null },
  { id: 'sightings', tab: '#tab-sightings' },
  { id: 'map', tab: '#tab-map' },
  { id: 'quiz', tab: '#tab-quiz' },
  { id: 'cabin', tab: '#sl-cabin-tab, [data-sl-cabin-tab], #tab-cabin' },
  { id: 'species-page', url: 'species/' + (process.env.SPECIES || 'king-cobra-ophiophagus-hannah.html') },
];

async function scan(p) {
  return p.evaluate(() => {
    const PROPS = ['color', 'backgroundColor', 'borderTopColor', 'borderLeftColor', 'outlineColor', 'fill', 'stroke', 'boxShadow', 'textShadow'];
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    function rgba(c) { cv.clearRect(0, 0, 1, 1); cv.fillStyle = 'rgba(0,0,0,0)'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }
    function hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l];
      const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }
    function sel(e) { let s = e.tagName.toLowerCase(); if (e.id) return s + '#' + e.id; const c = [...e.classList].slice(0, 2).join('.'); if (c) s += '.' + c;
      const p = e.parentElement; if (p && p !== document.body) { const ps = p.id ? '#' + p.id : (p.classList[0] ? '.' + p.classList[0] : p.tagName.toLowerCase()); s = ps + ' > ' + s; } return s; }
    const out = {};
    const vis = (e, r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight * 3 && getComputedStyle(e).visibility !== 'hidden';
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('img, video, canvas, picture, .card-img, [data-photo]')) continue;
      const r = e.getBoundingClientRect(); if (!vis(e, r)) continue;
      const cs = getComputedStyle(e); if (+cs.opacity < 0.2) continue;
      const area = r.width * r.height;
      for (const pr of PROPS) {
        let vals = [cs[pr]];
        if (pr === 'boxShadow' || pr === 'textShadow') vals = (cs[pr] || '').match(/rgba?\([^)]+\)/g) || [];
        for (const v of vals) {
          if (!v || v === 'none' || /^rgba\(0, 0, 0, 0\)$/.test(v)) continue;
          if (pr === 'color' && !(e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))) continue;
          if ((pr === 'borderTopColor' && parseFloat(cs.borderTopWidth) === 0) || (pr === 'borderLeftColor' && parseFloat(cs.borderLeftWidth) === 0) || (pr === 'outlineColor' && cs.outlineStyle === 'none')) continue;
          if ((pr === 'fill' || pr === 'stroke') && !(e instanceof SVGElement)) continue;
          const c = rgba(v); if (c[3] < 0.35) continue;
          const [h, s, l] = hsl(c);
          // neon: bright and saturated (pale pastels above L .82 are tints, not neon); yellow-green gets a lower saturation bar
          const yg = h >= 55 && h <= 160;
          const neon = l >= 0.45 && l <= 0.82 && s >= (yg ? 0.42 : 0.62);
          const harsh = pr === 'backgroundColor' && area > 600 && s >= 0.5 && l >= 0.35 && l < 0.42;
          const glow = (pr === 'boxShadow' || pr === 'textShadow') && s >= 0.5 && l >= 0.45 && l <= 0.85;
          if (!neon && !harsh && !glow) continue;
          const key = pr + ' ' + c.slice(0, 3).join(',');
          const o = out[key] || (out[key] = { prop: pr, rgb: c.slice(0, 3), hsl: [Math.round(h), +s.toFixed(2), +l.toFixed(2)], kind: glow ? 'glow' : neon ? 'neon' : 'harsh', n: 0, area: 0, sel: sel(e), box: [r.left, r.top + scrollY, r.width, r.height].map(Math.round) });
          o.n++; o.area += area; if (area > (o.bestArea || 0)) { o.bestArea = area; o.sel = sel(e); o.box = [r.left, r.top + scrollY, r.width, r.height].map(Math.round); }
        }
      }
      const bi = cs.backgroundImage;
      if (bi && /gradient/.test(bi) && area > 400) {
        const cols = (bi.match(/rgba?\([^)]+\)/g) || []).map(rgba).filter((c) => c[3] > .35);
        const hot = cols.map((c) => hsl(c)).filter(([h, s, l]) => s >= 0.55 && l >= 0.4);
        const key = 'gradient ' + sel(e);
        if (!out[key]) out[key] = { prop: 'backgroundImage', gradient: bi.slice(0, 160), kind: hot.length ? 'saturated gradient' : 'gradient', n: 0, area: 0, sel: sel(e), box: [r.left, r.top + scrollY, r.width, r.height].map(Math.round) };
        out[key].n++; out[key].area += area;
      }
    }
    return Object.values(out).sort((a, b) => b.area - a.area);
  });
}

(async () => {
  const b = await chromium.launch(); const all = [];
  for (const dark of [false, true]) {
    for (const sc of SCREENS) {
      const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, colorScheme: dark ? 'dark' : 'light' });
      const p = await ctx.newPage(); await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
      await p.addInitScript((dark) => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027'].forEach((k) => localStorage.setItem(k, '1'));
        localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, dark);
      try {
        await p.goto(BASE + (sc.url || PAGE), { waitUntil: 'load', timeout: 180000 });
        if (!sc.url) { await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 }); }
        await p.waitForTimeout(2000);
        if (sc.tab) { const t = await p.$(sc.tab); if (!t) { console.log('skip', sc.id, '(no tab)'); await ctx.close(); continue; } await t.click(); await p.waitForTimeout(2500); }
        await p.evaluate(() => document.querySelectorAll('.sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast').forEach((e) => e.remove()));
        const res = await scan(p);
        let i = 0;
        for (const f of res.slice(0, 40)) {
          f.screen = sc.id; f.theme = dark ? 'dark' : 'light';
          if (i < 6 && f.kind !== 'gradient' && f.box[2] > 4 && f.box[3] > 4) {
            const pad = 24, clip = { x: Math.max(0, f.box[0] - pad), y: Math.max(0, f.box[1] - pad), width: Math.min(700, f.box[2] + pad * 2), height: Math.min(300, f.box[3] + pad * 2) };
            const file = `crops/${sc.id}-${f.theme}-${i}.jpg`;
            try { await p.screenshot({ path: path.join(OUT, file), clip, fullPage: true, type: 'jpeg', quality: 78 }); f.crop = file; i++; } catch (e) {}
          }
          all.push(f);
        }
        console.log(sc.id, dark ? 'dark' : 'light', res.length, 'findings');
      } catch (e) { console.log('error', sc.id, e.message.slice(0, 120)); }
      await ctx.close();
    }
  }
  fs.writeFileSync(path.join(OUT, 'colour-audit.json'), JSON.stringify(all, null, 1));
  await b.close();
})();
