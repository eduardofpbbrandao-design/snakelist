// SnakeList launch film v3 - every piece of typography as a transparent 1920x1080 PNG layer (edit3.py animates them).
// One type family: Outfit (variable, SIL Open Font License - tools/video/fonts/OFL.txt), in three weights only:
// 300 (lines on photos), 500 (sub lines, credits), 600 (headlines, eyebrows). Sizes: eyebrow 26 px tracked 0.3 em in
// emerald, headline 76 px, sub 34 px, credits 22 px. Safe area: 120 px left/right, 96 px top/bottom.
//   node tools/video/cards3.js OUTDIR [name,name]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2];
const FILM = JSON.parse(fs.readFileSync(path.join(__dirname, 'film3.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const f = (p) => 'file://' + path.join(ROOT, p);
const EM = '#6fd896';           // emerald accent (SnakeList green, lifted for a dark background)
const INK = '#f2f6f3';
const SOFT = 'rgba(226,238,230,.78)';
const CSS = `
@font-face { font-family: Outfit; font-weight: 100 900; src: url(${f('tools/video/fonts/Outfit-Variable.ttf')}) format('truetype'); }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1920px; height: 1080px; background: transparent; font-family: Outfit, sans-serif; color: ${INK}; overflow: hidden;
  -webkit-font-smoothing: antialiased; font-feature-settings: "kern", "liga"; }
.eb { font-weight: 600; font-size: 26px; letter-spacing: .3em; color: ${EM}; text-transform: uppercase; }
.hl { font-weight: 600; font-size: 76px; line-height: 1.04; letter-spacing: -.012em; }
.sub { font-weight: 400; font-size: 34px; line-height: 1.3; color: ${SOFT}; }
.shadow { text-shadow: 0 2px 24px rgba(0,0,0,.55), 0 1px 3px rgba(0,0,0,.45); }
`;
const page = (body, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${extra}</style></head><body>${body}</body></html>`;
const cards = {};

// the backdrop for app panels and titles: deep forest green, lit from the upper middle, fine grain (opaque)
cards.backdrop = page(`<div style="position:absolute;inset:0;background:
  radial-gradient(1500px 900px at 52% 30%, #163a28 0%, #0c2419 45%, #06130c 100%)"></div>
  <div style="position:absolute;inset:0;opacity:.07;background-image:url(&quot;data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='240' height='240' filter='url(%23n)'/></svg>&quot;)"></div>`);

// lines over the opening photographs: centred low, light weight, large
for (const [k, t] of Object.entries(FILM.lines)) {
  cards['line-' + k] = page(`<div style="position:absolute;left:0;right:0;bottom:0;height:420px;background:linear-gradient(to top, rgba(2,8,5,.62), rgba(2,8,5,0))"></div>
   <div class="shadow" style="position:absolute;left:120px;right:120px;bottom:128px;text-align:center;font-weight:300;font-size:84px;letter-spacing:-.01em">${t}</div>`);
}
// photo credits: small, bottom left, inside the safe area (also listed in the end block)
for (const p of FILM.photos) {
  cards['credit-' + p.id] = page(`<div class="shadow" style="position:absolute;left:120px;bottom:54px;font-weight:500;font-size:22px;color:rgba(255,255,255,.86);letter-spacing:.01em">
    ${p.name} <span style="font-weight:400;font-style:italic;opacity:.85">${p.sci}</span> &nbsp;&middot;&nbsp; Photo: ${p.author}, ${p.licence}</div>`);
}

// title: the SnakeList logo, then why it exists
cards['title-logo'] = page(`<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">
  <img src="${f('snakelist-logo.png')}" style="width:900px;margin-top:-90px;filter:brightness(1.55) saturate(1.05) drop-shadow(0 14px 40px rgba(0,0,0,.45))"></div>`);
cards['title-sub'] = page(`<div style="position:absolute;left:0;right:0;top:640px;text-align:center;font-weight:300;font-size:50px;letter-spacing:.005em;color:${INK}">${FILM.title_sub}</div>`);

// captions. "side": on the backdrop, left column next to the floating app panel. "plate": bottom left on a dark glass
// plate, for full-frame shots.
for (const [k, c] of Object.entries(FILM.captions)) {
  cards['cap-side-' + k] = page(`<div style="position:absolute;left:120px;top:0;bottom:0;width:490px;display:flex;flex-direction:column;justify-content:center">
    <div class="eb">${c[0]}</div><div class="hl" style="margin-top:22px;font-size:64px">${c[1]}</div>${c[2] ? `<div class="sub" style="margin-top:22px">${c[2]}</div>` : ''}</div>`);
  cards['cap-plate-' + k] = page(`<div style="position:absolute;left:96px;bottom:96px;max-width:1100px;padding:30px 44px 36px;border-radius:26px;
    background:rgba(6,20,13,.80);box-shadow:0 20px 60px rgba(0,0,0,.35), inset 0 0 0 1px rgba(255,255,255,.07);backdrop-filter:blur(8px)">
    <div class="eb">${c[0]}</div><div class="hl" style="margin-top:14px;font-size:64px">${c[1].replace(/<br>/g, ' ')}</div></div>`);
}

// coming soon: three upcoming things, clearly labelled
cards['soon-head'] = page(`<div style="position:absolute;left:0;right:0;top:150px;text-align:center">
  <div class="eb" style="font-size:28px">Coming soon</div><div class="hl" style="margin-top:20px">What&rsquo;s next for SnakeList</div></div>`);
FILM.soon.forEach((s, i) => {
  cards['soon-' + i] = page(`<div style="position:absolute;left:0;right:0;top:${410 + i * 172}px;display:flex;justify-content:center">
    <div style="width:1080px;display:flex;align-items:center;gap:34px;padding:26px 40px;border-radius:24px;background:rgba(255,255,255,.045);box-shadow:inset 0 0 0 1px rgba(160,230,185,.16)">
      <div style="flex:none;padding:9px 18px 8px;border-radius:999px;font-weight:600;font-size:20px;letter-spacing:.18em;color:#06130c;background:${EM}">${s[2] || 'COMING SOON'}</div>
      <div><div style="font-weight:600;font-size:44px;letter-spacing:-.005em">${s[0]}</div><div class="sub" style="font-size:28px;margin-top:4px">${s[1]}</div></div></div></div>`);
});

// finale: SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com, then the billing block (credits)
cards['end-mark'] = page(`<div style="position:absolute;left:0;right:0;top:270px;display:flex;flex-direction:column;align-items:center">
  <img src="${f('brand/snakelist-icon.png')}" style="width:132px;height:132px;border-radius:30px;box-shadow:0 14px 40px rgba(0,0,0,.4)">
  <div style="margin-top:40px;font-weight:600;font-size:148px;letter-spacing:.24em;margin-right:-.24em;line-height:1">SNAKELIST</div></div>`);
cards['end-words'] = page(`<div style="position:absolute;left:0;right:0;top:628px;text-align:center;font-weight:500;font-size:46px;letter-spacing:.3em;margin-right:-.3em">
  DISCOVER.&ensp;<span style="color:${EM}">EXPLORE.</span>&ensp;REMEMBER.</div>`);
cards['end-url'] = page(`<div style="position:absolute;left:0;right:0;top:730px;text-align:center;font-weight:400;font-size:42px;letter-spacing:.06em;color:${SOFT}">snakelist.com</div>`);
cards['end-billing'] = page(`<div style="position:absolute;left:120px;right:120px;bottom:44px;text-align:center;font-weight:400;font-size:23px;line-height:1.55;color:rgba(226,238,230,.68);letter-spacing:.02em">
  ${FILM.billing.map((l) => l).join('<br>')}</div>`);

// thumbnail 1920x1080 (opaque): the Bamboo Pit Viper with the logo lockup
const th = FILM.photos.find((p) => p.id === FILM.thumbnail);
cards.thumbnail = page(`<div style="position:absolute;inset:0;background:url(${f('species-photos/hero/' + th.id + '-1920.webp')}) ${th.thumb_pos || '70% 50%'}/cover;filter:saturate(1.05) contrast(1.04)"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(90deg, rgba(5,15,10,.96) 0%, rgba(5,15,10,.86) 34%, rgba(5,15,10,.15) 62%, rgba(5,15,10,0) 75%)"></div>
  <div style="position:absolute;left:120px;top:0;bottom:0;width:760px;display:flex;flex-direction:column;justify-content:center">
   <img src="${f('snakelist-logo.png')}" style="width:700px;margin-left:-8px;filter:brightness(1.55) saturate(1.05) drop-shadow(0 8px 24px rgba(0,0,0,.5))">
   <div style="margin-top:36px;font-weight:600;font-size:40px;letter-spacing:.26em;white-space:nowrap">DISCOVER. <span style="color:${EM}">EXPLORE.</span> REMEMBER.</div>
   <div class="sub" style="margin-top:26px;font-size:36px">Every snake on Earth, in one place.</div>
   <div style="margin-top:30px;font-weight:600;font-size:30px;letter-spacing:.2em;color:${EM}">SNAKELIST.COM</div></div>
  <div style="position:absolute;right:28px;bottom:20px;font-weight:500;font-size:20px;color:rgba(255,255,255,.82)">${th.name} &middot; Photo: ${th.author}, ${th.licence}</div>`);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const only = process.argv[3] ? process.argv[3].split(',') : null;
  for (const [name, h] of Object.entries(cards)) {
    if (only && !only.includes(name)) continue;
    const opaque = name === 'thumbnail' || name === 'backdrop';
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    const file = path.join(OUT, '_' + name + '.html'); fs.writeFileSync(file, h);
    await p.goto('file://' + file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    const fam = await p.evaluate(() => document.fonts.check('600 40px Outfit'));
    if (!fam) console.log('  ! font not loaded for', name);
    await p.screenshot({ path: path.join(OUT, name + (name === 'thumbnail' ? '.jpg' : '.png')), omitBackground: !opaque, ...(name === 'thumbnail' ? { type: 'jpeg', quality: 92 } : {}) });
    await p.close(); fs.unlinkSync(file);
  }
  console.log('cards:', Object.keys(cards).length);
  await b.close();
})();
