// PROPOSAL previews for Eduardo (D22-LOGO): current vs proposed S icon, drawn by Chromium.
//   node design/icon-p22/previews.js        -> docs/evidence/icon-p22/*.png
// The favicons are shown as the real PNG files at true size: 16 px tabs at 1x, and the 32 px file in a 16-css-px tab
// at 2x (retina). Enlarged views use nearest-neighbour scaling so every pixel can be seen.
const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'evidence', 'icon-p22');
fs.mkdirSync(OUT, { recursive: true });
const d = f => 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, f)).toString('base64');
const CUR = { 16: d('app/favicon-16.png'), 32: d('app/favicon-32.png'), 48: d('app/favicon-48-b.png'),
  180: d('app/apple-touch-icon-b.png'), 192: d('app/icon-192-b.png'), 512: d('app/icon-512-b.png'),
  x16: d('christmas/xmas-icon-16.png'), x32: d('christmas/xmas-icon-32.png'), x48: d('christmas/xmas-icon-48.png'),
  x192: d('christmas/xmas-icon-192.png') };
const P = 'design/icon-p22/png/';
const NEW = { 16: d(P + 'favicon-16.png'), 32: d(P + 'favicon-32.png'), 48: d(P + 'favicon-48.png'),
  180: d(P + 'apple-touch-icon-180.png'), 192: d(P + 'icon-192.png'), 512: d(P + 'icon-512.png'),
  x16: d(P + 'xmas-icon-16.png'), x32: d(P + 'xmas-icon-32.png'), x48: d(P + 'xmas-icon-48.png'),
  x192: d(P + 'xmas-icon-192.png') };

const BASE = `<style>
*{box-sizing:border-box} body{margin:0;font:13px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#22302a;background:#f6f5ef}
h1{font-size:17px;margin:0 0 4px} h2{font-size:14px;margin:18px 0 6px} .note{color:#5b6660;font-size:12px;margin:0 0 10px}
.px{image-rendering:pixelated;image-rendering:crisp-edges}
.lab{font-weight:600;font-size:12px;letter-spacing:.02em;text-transform:uppercase;color:#4a5a51;width:92px}
</style>`;

function strip(theme, icon, size, title) {
  const L = theme === 'light';
  const bar = L ? '#dee1e6' : '#202124', act = L ? '#ffffff' : '#35363a', fg = L ? '#1f1f1f' : '#e8eaed',
    dim = L ? '#5f6368' : '#9aa0a6', other = L ? '#c4c7cc' : '#5f6368';
  const tab = (ic, t, active) => `<div style="display:flex;align-items:center;gap:8px;height:34px;width:210px;padding:0 12px;
    border-radius:8px 8px 0 0;background:${active ? act : 'transparent'};color:${active ? fg : dim};margin-top:6px">
    ${ic}<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px">${t}</span></div>`;
  const blank = `<span style="width:16px;height:16px;border-radius:50%;background:${other};flex:none"></span>`;
  const fav = `<img src="${icon}" width="16" height="16" style="flex:none;display:block">`;
  return `<div style="display:flex;align-items:flex-end;gap:2px;padding:0 8px;background:${bar};height:40px;width:720px">
    ${tab(blank, 'Search results', false)}${tab(fav, title, true)}${tab(blank, 'Field guide notes', false)}</div>
    <div style="height:10px;width:720px;background:${act}"></div>`;
}

async function shot(b, html, file, w, h, dpr) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr || 1 });
  await p.setContent('<html><head>' + BASE + '</head><body>' + html + '</body></html>');
  await p.waitForTimeout(150);
  const hh = await p.evaluate(() => document.body.scrollHeight);
  await p.setViewportSize({ width: w, height: hh });
  await p.screenshot({ path: path.join(OUT, file), fullPage: true });
  await p.close();
  console.log(file);
}

function tabsPage(dprLabel, which, xmas) {
  const k = xmas ? 'x' : '';
  const ic = which === 16 ? 16 : 32;
  const big = (src, n) => `<img class="px" src="${src}" width="${n * (ic === 16 ? 8 : 4)}" height="${n * (ic === 16 ? 8 : 4)}">`;
  const row = (lab, set) => `<div style="display:flex;gap:18px;align-items:center;margin:8px 0">
     <div class="lab">${lab}</div>
     <div>${strip('light', set[k + ic], 16, 'SnakeList - snake checklist')}<div style="height:8px"></div>${strip('dark', set[k + ic], 16, 'SnakeList - snake checklist')}</div>
     <div style="text-align:center">${big(set[k + ic], 16)}<div class="note" style="margin-top:4px">${ic} px file, enlarged ${ic === 16 ? '8x' : '4x (= 8x of a 16 css px tab)'}</div></div></div>`;
  return `<div style="padding:16px 20px">
    <h1>${xmas ? 'Christmas icon' : 'SnakeList icon'} in a browser tab - ${dprLabel}</h1>
    <p class="note">Tabs at true size (${ic === 16 ? 'normal screen: the 16 x 16 icon' : 'retina screen, shown here at 2x: the 32 x 32 icon in a 16 css px slot'}), light and dark browser themes. Right: the same icon enlarged so each pixel is visible.</p>
    ${row('Current', CUR)}${row('Proposed', NEW)}</div>`;
}

(async () => {
  const b = await pw.chromium.launch();
  await shot(b, tabsPage('normal screen (1x, 16 px)', 16), 'tabs-16px-1x.png', 1080, 300, 1);
  await shot(b, tabsPage('retina screen (2x, 32 px)', 32), 'tabs-32px-2x.png', 1080, 300, 2);
  await shot(b, tabsPage('normal screen (1x, 16 px)', 16, true), 'tabs-xmas-16px-1x.png', 1080, 300, 1);

  // size ladder at true size + enlarged small sizes
  const cell = (src, n) => `<div style="text-align:center"><img src="${src}" width="${n}" height="${n}" style="display:block;margin:0 auto"><div class="note" style="margin-top:4px">${n}</div></div>`;
  const ladRow = (lab, s, k) => `<div style="display:flex;gap:22px;align-items:flex-end;margin:10px 0"><div class="lab">${lab}</div>
    ${cell(s[k + 16], 16)}${cell(s[k + 32], 32)}${cell(s[k + 48], 48)}${cell(s[k + 192], 192)}${k ? '' : cell(s[512], 512)}</div>`;
  const zRow = (lab, s, k) => `<div style="display:flex;gap:22px;align-items:flex-end;margin:10px 0"><div class="lab">${lab}</div>
    <div style="text-align:center"><img class="px" src="${s[k + 16]}" width="160" height="160"><div class="note">16 px, 10x</div></div>
    <div style="text-align:center"><img class="px" src="${s[k + 32]}" width="160" height="160"><div class="note">32 px, 5x</div></div>
    <div style="text-align:center"><img class="px" src="${s[k + 48]}" width="192" height="192"><div class="note">48 px, 4x</div></div></div>`;
  await shot(b, `<div style="padding:16px 20px"><h1>Size ladder - true size (16, 32, 48, 192, 512 px)</h1>
    <p class="note">Each size is its own drawing: 16 px is placed pixel by pixel; 32 px is a simplified S without markings; 48 px keeps the markings, softer; 192 and 512 are the full logo S. The eye is smaller at every size.</p>
    ${ladRow('Current', CUR, '')}${ladRow('Proposed', NEW, '')}</div>`, 'ladder-true-size.png', 1080, 400, 1);
  await shot(b, `<div style="padding:16px 20px"><h1>Small sizes enlarged (every pixel visible)</h1>
    ${zRow('Current', CUR, '')}${zRow('Proposed', NEW, '')}<h2>Christmas version (December)</h2>
    ${zRow('Current', CUR, 'x')}${zRow('Proposed', NEW, 'x')}</div>`, 'small-sizes-enlarged.png', 760, 400, 1);
  await shot(b, `<div style="padding:16px 20px"><h1>Christmas icon - true size</h1>
    ${ladRow('Current', CUR, 'x')}${ladRow('Proposed', NEW, 'x')}</div>`, 'ladder-xmas-true-size.png', 760, 300, 1);

  // home screen mock: 180 (iPhone) and 192 (Android) at true pixel size, and a home-screen grid at phone size
  const app = (src, n, r, lab) => `<div style="text-align:center;color:#fff;font-size:11px;text-shadow:0 1px 2px #0008">
    <img src="${src}" width="${n}" height="${n}" style="display:block;border-radius:${r}px;margin:0 auto 4px;box-shadow:0 2px 6px #0004">${lab}</div>`;
  const plain = (c, n, r) => `<div style="text-align:center;color:#fff;font-size:11px;text-shadow:0 1px 2px #0008"><div style="width:${n}px;height:${n}px;border-radius:${r}px;background:${c};margin:0 auto 4px;box-shadow:0 2px 6px #0004"></div>App</div>`;
  const home = (s, lab) => `<div><div class="lab" style="margin-bottom:6px">${lab}</div><div style="width:300px;padding:22px 18px;border-radius:26px;background:linear-gradient(160deg,#5d7f8f,#2f4a5a);display:grid;grid-template-columns:repeat(4,1fr);gap:18px 10px">
    ${plain('#d9d4c7', 56, 13)}${plain('#7d93a8', 56, 13)}${app(s[180], 56, 13, 'SnakeList')}${plain('#b9805e', 56, 13)}
    ${plain('#8fa37a', 56, 13)}${plain('#c9b25f', 56, 13)}${plain('#6f6d8f', 56, 13)}${plain('#a7a7a7', 56, 13)}</div></div>`;
  await shot(b, `<div style="padding:16px 20px"><h1>Home-screen icon</h1>
    <p class="note">Top: true pixel size - iPhone 180 x 180 (the system rounds the corners) and Android 192 x 192 (here in a circle mask, as many Android launchers show it). Bottom: on a home screen at phone size.</p>
    <div style="display:flex;gap:28px;align-items:flex-end">
      <div class="lab">Current</div>${app(CUR[180], 180, 40, '<span style="color:#4a5a51;text-shadow:none">180 iPhone</span>')}${app(CUR[192], 192, 96, '<span style="color:#4a5a51;text-shadow:none">192 Android</span>')}</div>
    <div style="display:flex;gap:28px;align-items:flex-end;margin-top:14px">
      <div class="lab">Proposed</div>${app(NEW[180], 180, 40, '<span style="color:#4a5a51;text-shadow:none">180 iPhone</span>')}${app(NEW[192], 192, 96, '<span style="color:#4a5a51;text-shadow:none">192 Android</span>')}</div>
    <div style="display:flex;gap:24px;margin-top:18px">${home(CUR, 'Current')}${home(NEW, 'Proposed')}</div></div>`, 'home-screen.png', 760, 600, 1);
  await b.close();
})();
