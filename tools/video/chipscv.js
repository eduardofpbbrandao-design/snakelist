// SnakeList class film (6KH) - the feature labels over the website footage, drawn by Chromium with the site's fonts and the
// dark theme's card colours (as cards8.js chips), large enough to read from the back of a classroom. Transparent PNGs at 1x.
//   node tools/video/chipscv.js OUTDIR
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const FONTS = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@600&display=swap';
const CSS = `<link href="${FONTS}" rel="stylesheet"><style>html,body{margin:0;background:transparent}#x{display:inline-block;padding:30px}
 .chip{display:inline-flex;flex-direction:column;gap:10px;padding:22px 34px 24px;border-radius:22px;background:rgba(14,47,30,.93);border:1.5px solid #37855f;box-shadow:0 18px 40px rgba(6,20,11,.45)}
 .eb{font:600 22px/1 'Inter',sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#9be07c}
 .t{font:600 46px/1.1 'Fraunces',Georgia,serif;color:#eef6ee;white-space:nowrap}</style>`;
const C = {
  grid: ['Species checklist', 'All 4,098 living snake species'],
  filter: ['Filters', 'Venomous snakes in one click'],
  seen: ['Your life list', 'Mark the snakes you have seen'],
  page: ['Species pages', 'Photos, facts and safety'],
  map: ['Interactive map', 'Click a country, see its snakes'],
  td: ['3D models', 'Spin and explore a 3D snake model'],
  quiz: ['Snake ID quiz', 'Real photos: which snake is it?'],
  sight: ['Sightings', 'Your private field journal'],
  xmas: ['Christmas 2026', 'A present behind every Advent door'],
  ach: ['Achievements', 'Trophies for exploring'],
};
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const p = await b.newPage({ viewport: { width: 1920, height: 400 } });
  for (const [k, [e, t]] of Object.entries(C)) {
    await p.setContent('<!doctype html><html><head><meta charset="utf-8">' + CSS + '</head><body><div id="x"><div class="chip"><span class="eb">' + e + '</span><span class="t">' + t + '</span></div></div></body></html>', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.locator('#x').screenshot({ path: path.join(out, k + '.png'), omitBackground: true });
  }
  await b.close();
})();
