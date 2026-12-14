// SnakeList full film draft v8 - type layers (as cards7.js, plus the v8 photos, chips and end-card credits) drawn by the browser with SnakeList's OWN fonts (the site's Google Fonts request)
// and colour tokens (docs/quality/video-v705.md section 2), as tight transparent PNGs at 2x (placed and scaled by edit7.py).
//   node tools/video/cards8.js OUTDIR
// Words are the site's own: the species' names and photo credits as the site shows them, the meta descriptions
// ("Track every snake species you've seen", "range maps down to states and provinces", "photos, a range map and facts"),
// and the photo screen's "Explore • Identify • Discover".
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const FONTS = 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400..800;1,400..800&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap';
const CSS = `<link href="${FONTS}" rel="stylesheet"><style>
  html, body { margin: 0; background: transparent; }
  #x { display: inline-block; padding: 24px; }
  /* the opening's ground (.intro::after) and its soft green light (.intro::before), exactly as the site paints them */
  .ground { position: fixed; inset: 0; background: radial-gradient(85% 70% at 50% 46%, #1d5234 0%, #12371f 42%, #0a2013 75%, #06140b 100%); }
  .ground::before { content: ""; position: absolute; inset: -10%; background: radial-gradient(38% 34% at 50% 47%, rgba(150,220,120,0.22) 0%, rgba(110,190,95,0.09) 45%, rgba(110,190,95,0) 72%); }
  /* lower third on a photograph: species name (Fraunces 600, as card names), scientific name (Fraunces 500 italic), the site's
     credit line (.hero-sp: Inter, #e9f6e2); dark shadows as the photo screen's words */
  .lt .n { font: 600 50px/1.05 'Fraunces', Georgia, serif; color: #eef6ee; letter-spacing: -0.005em; margin: 0;
    text-shadow: 0 1px 2px rgba(0,0,0,0.85), 0 0 18px rgba(3,14,7,0.7), 0 0 40px rgba(3,14,7,0.5); }
  .lt .s { font: italic 500 29px/1.2 'Fraunces', Georgia, serif; color: #cfe3d5; margin: 6px 0 0;
    text-shadow: 0 1px 2px rgba(0,0,0,0.85), 0 0 16px rgba(3,14,7,0.7); }
  .lt .c { font: 500 17px/1.3 'Inter', sans-serif; color: #e9f6e2; opacity: 0.82; margin: 14px 0 0; letter-spacing: 0.01em;
    text-shadow: 0 1px 2px rgba(0,0,0,0.9), 0 0 10px rgba(3,14,7,0.7); }
  .lt .rule { width: 56px; height: 3px; border-radius: 2px; background: #5fbf56; margin: 0 0 18px; }
  /* a label over app footage: the dark theme's card (surface rgba(14,47,30,.94), border #37855f), eyebrow = .eyebrow
     (Inter 600 uppercase 0.14em, dark-theme accent #9be07c), title = Fraunces 600 #eef6ee */
  .chip { display: inline-flex; flex-direction: column; gap: 8px; padding: 18px 28px 20px; border-radius: 18px;
    background: rgba(14,47,30,0.94); border: 1px solid #37855f; box-shadow: 0 16px 34px rgba(6,20,11,0.35); }
  .chip .eb { font: 600 18px/1 'Inter', sans-serif; letter-spacing: 0.14em; text-transform: uppercase; color: #9be07c; }
  .chip .t { font: 600 36px/1.1 'Fraunces', Georgia, serif; color: #eef6ee; letter-spacing: -0.005em; white-space: nowrap; }
  /* end card words: .hero-sub.hero-words (Inter 600, 0.06em, the green gradient) and the address */
  .words { font: 600 40px/1.3 'Inter', sans-serif; letter-spacing: 0.06em; white-space: nowrap; color: #57ab45;
    background-image: linear-gradient(180deg, #6fc255 0%, #57ab45 55%, #449236 100%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
  .words .d { display: inline-block; margin: 0 0.6em; }
  .url { font: 500 30px/1.3 'Inter', sans-serif; letter-spacing: 0.04em; color: #a8c9b4; }
  /* end-card credits: the site's credit line style (.hero-sp: Inter 13px #e9f6e2), quiet */
  .cred { font: 500 21px/1.3 'Inter', sans-serif; letter-spacing: 0.02em; color: #8fb39c; white-space: nowrap; }
</style>`;
const C = {
  'lt-bamboo': '<div class="lt"><div class="rule"></div><p class="n">Common Bamboo Viper</p><p class="s">Craspedocephalus gramineus</p><p class="c">Photo: Tejas M &middot; iNaturalist &middot; CC BY 4.0 &middot; Cropped</p></div>',
  'lt-etb': '<div class="lt"><div class="rule"></div><p class="n">Emerald Tree Boa</p><p class="s">Corallus caninus</p><p class="c">Photo: eloise kerroux &middot; iNaturalist &middot; CC BY 4.0 &middot; Cropped</p></div>',
  'lt-vine': '<div class="lt"><div class="rule"></div><p class="n">Asian Vine Snake</p><p class="s">Ahaetulla prasina</p><p class="c">Photo: Eric Lopes &middot; iNaturalist &middot; CC BY-SA 4.0 &middot; Cropped</p></div>',
  'lt-eyelash': '<div class="lt"><div class="rule"></div><p class="n">Eyelash Viper</p><p class="s">Bothriechis schlegelii</p><p class="c">Photo: Daniel Mesa &middot; iNaturalist &middot; CC BY 4.0 &middot; Cropped</p></div>',
  'chip-map': '<div class="chip"><span class="eb">Range maps</span><span class="t">Down to states and provinces</span></div>',
  'chip-filter': '<div class="chip"><span class="eb">Species checklist</span><span class="t">4,273 snake species</span></div>',
  'chip-seen': '<div class="chip"><span class="eb">Mark Seen</span><span class="t">Track every snake species you&rsquo;ve seen</span></div>',
  'chip-quiz': '<div class="chip"><span class="eb">Snake ID Challenge</span><span class="t">Real photos: which snake is it?</span></div>',
  'chip-sight': '<div class="chip"><span class="eb">Sightings</span><span class="t">Every snake you find, in one place</span></div>',
  'words': '<div class="words">Explore<span class="d">&bull;</span>Identify<span class="d">&bull;</span>Discover</div>',
  'url': '<div class="url">snakelist.com</div>',
  'credits': '<div class="cred">Music: &lsquo;Rites of Passage&rsquo; by Scott Buckley (CC BY 4.0) &middot; Photos: Tejas M, eloise kerroux, Eric Lopes, Daniel Mesa (iNaturalist, CC BY 4.0 / CC BY-SA 4.0)</div>',
};
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--font-render-hinting=none'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  await p.setContent('<!doctype html><html><head><meta charset="utf-8">' + CSS + '</head><body><div class="ground"></div></body></html>', { waitUntil: 'networkidle' });
  await p.screenshot({ path: path.join(out, 'ground.png') });
  // a soft shade under the lower thirds: the photo screen's own shade colour (.hero-shade rgba(6,22,12,...)), deepest bottom-left
  await p.setContent('<!doctype html><html><body style="margin:0;background:transparent"><div style="position:fixed;inset:0;background:radial-gradient(62% 52% at 12% 100%, rgba(6,22,12,0.66) 0%, rgba(6,22,12,0.32) 50%, rgba(6,22,12,0) 100%)"></div></body></html>');
  await p.screenshot({ path: path.join(out, 'scrim.png'), omitBackground: true });
  for (const [k, html] of Object.entries(C)) {
    await p.setContent('<!doctype html><html><head><meta charset="utf-8">' + CSS + '</head><body><div id="x">' + html + '</div></body></html>', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const fam = await p.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))].join(', '));
    await p.locator('#x').screenshot({ path: path.join(out, k + '.png'), omitBackground: true });
    console.log(k, '| fonts loaded:', fam);
  }
  await b.close();
})();
