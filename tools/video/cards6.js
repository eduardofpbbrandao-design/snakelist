// SnakeList style previews v6 - the type and grounds, drawn by the browser with SnakeList's OWN CSS values (fonts from the same
// Google Fonts request as the site, colours from its tokens - see docs/quality/video-v705.md), as 1920x1080 PNG layers.
//   node tools/video/cards6.js OUTDIR
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });

// the site's font request (snakelist-synced.html <head>), unchanged
const FONTS = 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400..800;1,400..800&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap';  // (JetBrains Mono no longer used here)
const BASE = `<link href="${FONTS}" rel="stylesheet"><style>
  html, body { margin: 0; width: 1920px; height: 1080px; background: transparent; overflow: hidden; }
  /* the opening's ground (.intro::after) and its soft green light (.intro::before), exactly as the site paints them */
  .ground { position: absolute; inset: 0; background: radial-gradient(85% 70% at 50% 46%, #1d5234 0%, #12371f 42%, #0a2013 75%, #06140b 100%); }
  .ground::before { content: ""; position: absolute; inset: -10%; background: radial-gradient(38% 34% at 50% 47%, rgba(150,220,120,0.22) 0%, rgba(110,190,95,0.09) 45%, rgba(110,190,95,0) 72%); }
  /* .hero-below .hero-sub.hero-words (the opening photo's words), at its 1920x1080 size (min(1.3vw, 2.3vh) = 24.8px -> clamp 20px) */
  .words { position: absolute; left: 0; right: 0; text-align: center; font: 600 20px/1.3 'Inter', sans-serif; letter-spacing: 0.06em; white-space: nowrap;
    color: #57ab45; background-image: linear-gradient(180deg, #6fc255 0%, #57ab45 55%, #449236 100%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
  .words .d { display: inline-block; margin: 0 0.7em; }
  .url { position: absolute; left: 0; right: 0; text-align: center; font: 500 19px/1.3 'Inter', sans-serif; letter-spacing: 0.02em; color: #a8c9b4; }
  /* the app's eyebrow as the browser paints it (.eyebrow computed: Inter 600, uppercase, 0.14em) and its headings (.card-name: Fraunces 600,
     -0.005em), scaled for 1080p */
  .cap { position: absolute; left: 104px; bottom: 150px; max-width: 1100px; }
  .eb { font: 600 25px/1 'Inter', sans-serif; letter-spacing: 0.14em; text-transform: uppercase; color: #a8c9b4; margin: 0 0 18px;
    text-shadow: 0 1px 2px rgba(0,0,0,0.9), 0 0 20px rgba(0,0,0,0.6); }
  .hd { font: 600 64px/1.08 'Fraunces', Georgia, serif; color: #eef6ee; margin: 0; letter-spacing: -0.005em; text-wrap: balance;
    text-shadow: 0 1px 2px rgba(0,0,0,0.85), 0 0 18px rgba(3,14,7,0.75), 0 0 42px rgba(3,14,7,0.55); }
  /* a soft shade under words on photographs: the photo screen's own .hero-shade colour (rgba(6,22,12,...)), a little deeper at the bottom left */
  .scrim { position: absolute; inset: 0; background: radial-gradient(70% 55% at 18% 100%, rgba(6,22,12,0.62) 0%, rgba(6,22,12,0.3) 55%, rgba(6,22,12,0) 100%); }
  .cap .eb { color: #b4ec9f; }
  /* the opening photo's credit (.hero-sp), x1.5 */
  .credit { position: absolute; left: 24px; bottom: 21px; font: 600 19.5px/1.3 'Inter', sans-serif; color: #e9f6e2; padding: 6px 14px 7px; border-radius: 12px;
    background: rgba(6,20,11,0.55); white-space: nowrap; }
  .credit i { font-weight: 400; opacity: 0.85; margin-left: 6px; }
  .credit small { display: block; margin-top: 1px; font-weight: 500; font-size: 0.72em; opacity: 0.72; }
  /* a label over app footage: the app's own chip look (.sl-ver: pill, --ver-bg on the dark theme) */
  .chip.low { top: auto; bottom: 52px; }
  .chip { position: absolute; right: 56px; top: 52px; display: inline-flex; align-items: center; gap: 14px; padding: 13px 24px 14px; border-radius: 999px;
    background: rgba(14,47,30,0.92); border: 1px solid #37855f; box-shadow: 0 14px 30px rgba(0,0,0,0.42); }
  .chip .eb { margin: 0; font-size: 19px; color: #9be07c; text-shadow: none; }
  .chip .t { font: 600 30px/1 'Fraunces', Georgia, serif; color: #eef6ee; }
</style>`;

const C = {
  ground: '<div class="ground"></div>',
  endwords: '<div class="words" style="top:640px">Explore<span class="d">&bull;</span>Identify<span class="d">&bull;</span>Discover</div><div class="url" style="top:700px">snakelist.com</div>',
  'capA1': '<div class="scrim"></div><div class="cap"><p class="eb">Species checklist</p><p class="hd">4,273 snake species, with photos.</p></div>',
  'capA2': '<div class="scrim"></div><div class="cap"><p class="eb">Field checklist</p><p class="hd">Track every snake species you&rsquo;ve seen.</p></div>',
  'capA3': '<div class="scrim"></div><div class="cap"><p class="eb">Range maps</p><p class="hd">Down to states and provinces.</p></div>',
  'cr-bothriechis-schlegelii': '<div class="credit">Eyelash Viper <i>Bothriechis schlegelii</i><small>Photo: Daniel Mesa &middot; iNaturalist &middot; CC BY 4.0 &middot; Cropped</small></div>',
  'cr-corallus-caninus': '<div class="credit">Emerald Tree Boa <i>Corallus caninus</i><small>Photo: eloise kerroux &middot; iNaturalist &middot; CC BY 4.0 &middot; Cropped</small></div>',
  'cr-dendroaspis-angusticeps': '<div class="credit">Green Mamba <i>Dendroaspis angusticeps</i><small>Photo: Holger Krisp &middot; Wikimedia Commons &middot; CC BY 3.0 &middot; Cropped</small></div>',
  'chipFind': '<div class="chip"><span class="eb">Species checklist</span><span class="t">Track every snake you&rsquo;ve seen</span></div>',
  'chipPage': '<div class="chip"><span class="eb">Species pages</span><span class="t">Photos, range maps and facts</span></div>',
  'chipGrid': '<div class="chip low"><span class="eb">Species checklist</span><span class="t">4,273 snake species, with photos</span></div>',
};

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--font-render-hinting=none'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const [k, html] of Object.entries(C)) {
    await p.setContent('<!doctype html><html><head><meta charset="utf-8">' + BASE + '</head><body>' + html + '</body></html>', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const fam = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight).join(', '));
    await p.screenshot({ path: path.join(out, k + '.png'), omitBackground: k !== 'ground' });
    console.log(k, '| fonts loaded:', fam.slice(0, 160));
  }
  await b.close();
})();
