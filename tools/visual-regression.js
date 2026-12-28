// Visual regression baseline (P22, 22 Dec 2026). Takes the same set of screenshots of the built site every time, so a design change can be
// compared with the last approved look before it ships.
//   python3 build-site.py; (serve the folder, e.g. python3 -m http.server 9571)
//   PORT=9571 PAGE=index.html node tools/visual-regression.js [outDir=docs/evidence/visual-baseline] [--compare=<otherDir>]
// Shots: home hero, filter row (rest), filter description card (hover), one open filter panel, species cards, main tabs - light + dark at
// 1366x900, plus home, cards and the filter sheet at 390x844. Images are JPEG (quality 72) to stay small. With --compare it reports, per shot,
// the share of pixels that differ by more than 24/255 in any channel (the browser decodes both images, so no extra package is needed).
// Note: the opening photo and the cards are picked per day, so home/cards shots differ between days even with no design change.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = +(process.env.PORT || 9571), PAGE = process.env.PAGE || 'index.html', BASE = 'http://127.0.0.1:' + PORT + '/';
const args = process.argv.slice(2), OUT = args.find((a) => !a.startsWith('--')) || 'docs/evidence/visual-baseline';
const CMP = (args.find((a) => a.startsWith('--compare=')) || '').slice(10);
fs.mkdirSync(OUT, { recursive: true });
const seen = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027'];
async function open(b, w, h, dark, mobile) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  const p = await ctx.newPage(); await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(([seen, dark]) => { seen.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); if (dark) localStorage.setItem('snakelist.theme', 'dark'); }, [seen, dark]);
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
  await p.addStyleTag({ content: '.snow, .sl-snow, canvas.snowfall, .sl-nudge, .keep-nudge, .ck-bar, .ff-toast, .sl-mtoast { display: none !important; } *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }' });
  await p.waitForTimeout(1200);
  return { ctx, p };
}
const at = async (p, sel, pad = 16) => { await p.evaluate((s) => { const e = document.querySelector(s); if (e) window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 40); }, sel); await p.waitForTimeout(400);
  const r = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }, sel);
  if (!r) return null; const vw = p.viewportSize(); return { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(vw.width, r.w + 2 * pad), height: Math.min(vw.height - Math.max(0, r.y - pad), r.h + 2 * pad) }; };
async function shot(p, name, clip) { const f = path.join(OUT, name + '.jpg'); await p.screenshot({ path: f, type: 'jpeg', quality: 72, clip: clip || undefined }); return f; }
(async () => {
  const b = await chromium.launch(), made = [];
  for (const dark of [false, true]) {
    const t = dark ? 'dark' : 'light', { ctx, p } = await open(b, 1366, 900, dark, false);
    made.push(await shot(p, `home-${t}`));
    made.push(await shot(p, `tabs-${t}`, await at(p, '.tabs')));
    made.push(await shot(p, `filters-${t}`, await at(p, '#fsecs')));
    const s = await p.$('#fsecs > .fsec[data-sec="family"] > summary');
    if (s) { await p.mouse.move(5, 5); await s.hover(); await p.mouse.move((await s.boundingBox()).x + 30, (await s.boundingBox()).y + 12); await p.waitForTimeout(700);
      made.push(await shot(p, `filters-hover-${t}`, await at(p, '#fsecs', 120))); await s.click(); await p.waitForTimeout(700); made.push(await shot(p, `filters-open-${t}`, await at(p, '#fsecs'))); await s.click(); }
    made.push(await shot(p, `cards-${t}`, await at(p, '#grid', 0)));
    await ctx.close();
    const m = await open(b, 390, 844, dark, true);
    made.push(await shot(m.p, `m390-home-${t}`));
    made.push(await shot(m.p, `m390-cards-${t}`, await at(m.p, '#grid', 0)));
    if (await m.p.$('#sl-fbtn')) { await m.p.tap('#sl-fbtn'); await m.p.waitForTimeout(900); made.push(await shot(m.p, `m390-sheet-${t}`)); }
    await m.ctx.close();
  }
  console.log('wrote ' + made.length + ' screenshots to ' + OUT);
  if (CMP) {
    const p = await (await b.newContext()).newPage();
    for (const f of made) {
      const o = path.join(CMP, path.basename(f)); if (!fs.existsSync(o)) { console.log('NEW  ' + path.basename(f)); continue; }
      const d = await p.evaluate(async ([a, c]) => { const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
        const [x, y] = await Promise.all([load(a), load(c)]); if (x.width !== y.width || x.height !== y.height) return -1;
        const cv = (i) => { const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
        const A = cv(x), C = cv(y); let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - C[i]) > 24 || Math.abs(A[i + 1] - C[i + 1]) > 24 || Math.abs(A[i + 2] - C[i + 2]) > 24) n++; return n / (A.length / 4); },
        ['data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'), 'data:image/jpeg;base64,' + fs.readFileSync(o).toString('base64')]);
      console.log((d < 0 ? 'SIZE ' : d > 0.02 ? 'DIFF ' : 'same ') + path.basename(f) + (d >= 0 ? ' ' + (d * 100).toFixed(1) + '% pixels changed' : ' (size changed)'));
    }
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
