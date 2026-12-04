// Renders the video's typography (title cards, lower thirds, photo credits, end card, credits, thumbnail) as PNGs
// with Playwright, in Outfit (SIL Open Font License - events/fonts/OFL.txt) and SnakeList's own logo.
//   node video/cards.js OUTDIR
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = process.argv[2] || '/tmp/claude-0/s/567477170536/scratchpad/video/cards';
const TL = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeline.json'), 'utf8'));
const WILD = JSON.parse(fs.readFileSync(path.join(__dirname, 'wild.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const f = (p) => 'file://' + path.join(ROOT, p);
const CSS = `
@font-face { font-family: Outfit; font-weight: 500; src: url(${f('events/fonts/outfit-latin-500.woff2')}) format('woff2'); }
@font-face { font-family: Outfit; font-weight: 800; src: url(${f('events/fonts/outfit-latin-800.woff2')}) format('woff2'); }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1920px; height: 1080px; background: transparent; font-family: Outfit, sans-serif; color: #fff; overflow: hidden; }
.bg { position: absolute; inset: 0; background: radial-gradient(1200px 700px at 50% 42%, #1f5a3a 0%, #123a26 55%, #0a2017 100%); }
.grain { position: absolute; inset: 0; opacity: .07; background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/></filter><rect width='200' height='200' filter='url(%23n)' opacity='.9'/></svg>"); }
.c { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.logo { width: 860px; filter: brightness(1.45) saturate(1.05) drop-shadow(0 10px 30px rgba(0,0,0,.35)); }
.tag { margin-top: 34px; font-weight: 500; font-size: 54px; letter-spacing: .01em; color: #eaf5ea; }
.small { margin-top: 18px; font-weight: 500; font-size: 30px; color: #a9d8ae; letter-spacing: .04em; }
.url { margin-top: 46px; font-weight: 800; font-size: 44px; letter-spacing: .06em; color: #7fdc8a; }
.words { font-weight: 800; font-size: 60px; letter-spacing: .02em; color: #fff; }
.words span { color: #7fdc8a; }
`;
const html = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${body}</body></html>`;

const cards = {
  tagline: html(`<div class="bg"></div><div class="grain"></div><div class="c">
    <img class="logo" src="${f('snakelist-logo.png')}">
    <div class="tag">Your life list of serpents.</div>
    <div class="small">Every snake species on Earth &middot; 4,273 and counting</div></div>`),
  end: html(`<div class="bg"></div><div class="grain"></div><div class="c">
    <img class="logo" src="${f('snakelist-logo.png')}">
    <div class="words" style="margin-top:40px">Discover. <span>Explore.</span> Remember.</div>
    <div class="url">snakelist.com</div></div>`),
  credits: html(`<div class="bg"></div><div class="c" style="justify-content:center">
    <div style="font-weight:800;font-size:40px;color:#7fdc8a;letter-spacing:.08em;margin-bottom:30px">CREDITS</div>
    <div style="font-weight:500;font-size:26px;line-height:1.55;color:#dfeee0;max-width:1500px">
    ${WILD.map((w) => `${w.name} &middot; photo: ${w.author}, ${w.licence} (${w.source})`).join('<br>')}
    <br>Camera demo photo: European Adder &middot; photo: Johan Kj&aelig;r Prehn, CC BY (iNaturalist)
    <br>Opening photo, species photos and app footage: SnakeList (snakelist.com), each photo credited in the app
    <br><br><span style="color:#a9d8ae">Original music and sound effects composed for this video &middot; Typeface: Outfit (SIL Open Font License)</span>
    <br><span style="color:#a9d8ae">App footage recorded from snakelist.com with a demo profile (no real account)</span></div></div>`),
};
// a lower third for each feature scene
for (const s of TL.scenes) if (s.kind === 'clip' && s.label) {
  cards['lt-' + s.id] = html(`<div style="position:absolute;left:84px;bottom:86px;display:flex;align-items:center;gap:22px;padding:22px 40px 24px 26px;border-radius:22px;
     background:linear-gradient(135deg,rgba(14,46,30,.93),rgba(24,74,46,.90));box-shadow:0 18px 50px rgba(0,0,0,.35),inset 0 0 0 1.5px rgba(140,220,150,.25)">
     <div style="width:10px;align-self:stretch;border-radius:6px;background:linear-gradient(#8be297,#3fae55)"></div>
     <div><div style="font-weight:800;font-size:50px;line-height:1.05;letter-spacing:.005em">${s.label}</div>
     ${s.sub ? `<div style="font-weight:500;font-size:28px;color:#bfe6c4;margin-top:8px">${s.sub}</div>` : ''}</div></div>`);
}
// the wildlife intro: two lines of text + each photo's credit
cards['wild-1'] = html(`<div class="c" style="justify-content:flex-end;padding-bottom:150px"><div style="font-weight:800;font-size:92px;letter-spacing:.01em;text-shadow:0 6px 40px rgba(0,0,0,.65)">4,273 kinds of snake.</div></div>`);
cards['wild-2'] = html(`<div class="c" style="justify-content:flex-end;padding-bottom:150px"><div style="font-weight:800;font-size:92px;letter-spacing:.01em;text-shadow:0 6px 40px rgba(0,0,0,.65)">Meet every one of them.</div></div>`);
WILD.forEach((w, i) => {
  cards['credit-' + i] = html(`<div style="position:absolute;left:48px;bottom:40px;font-weight:500;font-size:22px;color:rgba(255,255,255,.88);text-shadow:0 2px 10px rgba(0,0,0,.8)">
    <b style="font-weight:800">${w.name}</b> &nbsp;<i>${w.sci}</i><br><span style="font-size:18px;opacity:.85">Photo: ${w.author}, ${w.licence}</span></div>`);
});
// thumbnail (1280 x 720): the Green Mamba photo + logo + title
const th = WILD.find((w) => w.id === 'dendroaspis-angusticeps') || WILD[0];
cards.thumbnail = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}
 html,body{width:1280px;height:720px} .ph{position:absolute;inset:0;background:url(${f('species-photos/hero/' + th.id + '-1920.webp')}) ${th.pos || '30% 40%'}/cover}
 .sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,24,14,0) 30%,rgba(6,24,14,.82) 62%,rgba(6,24,14,.95))}</style></head><body>
 <div class="ph"></div><div class="sh"></div>
 <div style="position:absolute;right:56px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start">
 <img src="${f('snakelist-logo.png')}" style="width:540px;filter:brightness(1.45) drop-shadow(0 6px 18px rgba(0,0,0,.5))">
 <div style="font-weight:800;font-size:66px;line-height:1.02;margin-top:26px">Every snake<br>on Earth.</div>
 <div style="font-weight:500;font-size:30px;color:#a9e6b0;margin-top:18px">Checklist &middot; Map &middot; 3D &middot; Quiz</div>
 <div style="font-weight:800;font-size:26px;letter-spacing:.08em;color:#7fdc8a;margin-top:30px">SNAKELIST.COM</div></div>
 <div style="position:absolute;left:18px;bottom:12px;font-size:14px;color:rgba(255,255,255,.75);font-weight:500">Photo: ${th.author}, ${th.licence}</div></body></html>`;

// the vertical (1080 x 1920) short: titles above the picture, the logo below, its own wild text and end card
const VT = { 'v-opening': 'Meet SnakeList', 'v-map': 'Explore a 3D world map', 'v-viewer3d': 'Realistic 3D snakes', 'v-christmas': 'Christmas 2026 is here',
  'v-camera': 'Identify a snake from a photo', 'v-checklist': '4,273 species to discover' };
const vhtml = (body) => html(body).replace('<style>', '<style>html,body{width:1080px!important;height:1920px!important} ');
for (const [k, t] of Object.entries(VT)) cards[k] = vhtml(`<div style="position:absolute;left:0;right:0;top:250px;text-align:center;font-weight:800;font-size:78px;line-height:1.08;padding:0 70px;text-shadow:0 6px 30px rgba(0,0,0,.5)">${t}</div>`);
cards['v-bottom'] = vhtml(`<div style="position:absolute;left:0;right:0;bottom:250px;display:flex;flex-direction:column;align-items:center">
  <img src="${f('snakelist-logo.png')}" style="width:600px;filter:brightness(1.45) drop-shadow(0 6px 20px rgba(0,0,0,.5))">
  <div style="font-weight:800;font-size:40px;letter-spacing:.08em;color:#7fdc8a;margin-top:18px">SNAKELIST.COM</div></div>`);
cards['v-wild'] = vhtml(`<div style="position:absolute;left:0;right:0;bottom:420px;text-align:center;font-weight:800;font-size:96px;line-height:1.05;text-shadow:0 6px 40px rgba(0,0,0,.75)">4,273 kinds<br>of snake.</div>`);
cards['v-end'] = vhtml(`<div class="bg"></div><div class="grain"></div><div class="c">
    <img class="logo" style="width:860px" src="${f('snakelist-logo.png')}">
    <div class="words" style="margin-top:50px;font-size:70px;line-height:1.25">Discover.<br><span>Explore.</span><br>Remember.</div>
    <div class="url" style="font-size:52px">snakelist.com</div></div>`);
WILD.forEach((w, i) => {
  cards['v-credit-' + i] = vhtml(`<div style="position:absolute;left:44px;bottom:60px;font-weight:500;font-size:26px;color:rgba(255,255,255,.9);text-shadow:0 2px 10px rgba(0,0,0,.8)">
    <b style="font-weight:800">${w.name}</b><br><span style="font-size:22px;opacity:.85">Photo: ${w.author}, ${w.licence}</span></div>`);
});

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const [name, h] of Object.entries(cards)) {
    const thumb = name === 'thumbnail', vert = name.startsWith('v-');
    const p = await b.newPage({ viewport: thumb ? { width: 1280, height: 720 } : vert ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 } });
    const file = path.join(OUT, '_' + name + '.html'); fs.writeFileSync(file, h);
    await p.goto('file://' + file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(OUT, name + (thumb ? '.jpg' : '.png')), omitBackground: !thumb, ...(thumb ? { type: 'jpeg', quality: 92 } : {}) });
    await p.close(); fs.unlinkSync(file);
  }
  console.log('cards:', Object.keys(cards).join(' '));
  await b.close();
})();
