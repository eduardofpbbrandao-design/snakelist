// v2 typography - "SNAKELIST - THE FIRST OFFICIAL UPDATE FILM": title, logo + DISCOVER. EXPLORE. REMEMBER., lower thirds,
// photo credits, end card, credits, thumbnail and the vertical short's cards, as PNG layers (edit.py animates them).
// Typeface Outfit (SIL Open Font License, events/fonts/OFL.txt); SnakeList's own logo.
//   node video/cards-v2.js OUTDIR
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = process.argv[2] || '/tmp/claude-0/s/567477170536/scratchpad/video2/cards';
const TL = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeline-v2.json'), 'utf8'));
const WILD = JSON.parse(fs.readFileSync(path.join(__dirname, 'wild.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const f = (p) => 'file://' + path.join(ROOT, p);
const LOGO = f('snakelist-logo.png');
const CSS = `
@font-face { font-family: Outfit; font-weight: 500; src: url(${f('events/fonts/outfit-latin-500.woff2')}) format('woff2'); }
@font-face { font-family: Outfit; font-weight: 800; src: url(${f('events/fonts/outfit-latin-800.woff2')}) format('woff2'); }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1920px; height: 1080px; background: transparent; font-family: Outfit, sans-serif; color: #fff; overflow: hidden; }
.bg { position: absolute; inset: 0; background: radial-gradient(1300px 760px at 50% 46%, #143826 0%, #0a1f15 52%, #040b07 100%); }
.grain { position: absolute; inset: 0; opacity: .06; background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/></filter><rect width='220' height='220' filter='url(%23n)' opacity='.9'/></svg>"); }
.c { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.logo { width: 820px; filter: brightness(1.5) saturate(1.05) drop-shadow(0 12px 34px rgba(0,0,0,.45)); }
.hide { color: transparent !important; text-shadow: none !important; }
`;
const html = (body, w = 1920, h = 1080) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS} html,body{width:${w}px!important;height:${h}px!important}</style></head><body>${body}</body></html>`;
const cards = {};

// ---- 1. title: SNAKELIST - THE FIRST OFFICIAL UPDATE FILM (layers: background, word, rule, subtitle)
cards['bg'] = html(`<div class="bg"></div><div class="grain"></div>`);
cards['title-a'] = html(`<div class="c"><div style="font-weight:800;font-size:150px;letter-spacing:.30em;margin-right:-.30em;line-height:1;margin-top:-90px;text-shadow:0 10px 50px rgba(0,0,0,.5)">SNAKELIST</div></div>`);
cards['title-rule'] = html(`<div class="c"><div style="margin-top:110px;display:flex;align-items:center;gap:26px">
  <div style="width:300px;height:2px;background:linear-gradient(90deg,transparent,#8fdc9a)"></div><div style="font-weight:500;font-size:34px;color:#8fdc9a">&mdash;</div>
  <div style="width:300px;height:2px;background:linear-gradient(90deg,#8fdc9a,transparent)"></div></div></div>`);
cards['title-b'] = html(`<div class="c"><div style="margin-top:250px;font-weight:500;font-size:40px;letter-spacing:.42em;margin-right:-.42em;color:#d9ecd9">THE FIRST OFFICIAL UPDATE FILM</div></div>`);

// ---- 2. the logo + DISCOVER. EXPLORE. REMEMBER. (each word its own layer, all laid out on the same line)
cards['logo'] = html(`<div class="c"><img class="logo" src="${LOGO}" style="margin-top:-120px"></div>`);
const WORDS = ['DISCOVER.', 'EXPLORE.', 'REMEMBER.'];
WORDS.forEach((w, i) => {
  cards['word-' + i] = html(`<div class="c"><div style="margin-top:300px;font-weight:800;font-size:58px;letter-spacing:.34em;margin-right:-.34em;white-space:nowrap">
    ${WORDS.map((x, j) => `<span class="${j === i ? '' : 'hide'}" style="${j === 1 ? 'color:#86df93' : ''}">${x}</span>`).join('&ensp;')}</div></div>`);
});

// ---- 3. end card: SnakeList / Discover More. Explore Further. / snakelist.com
cards['end-a'] = html(`<div class="c"><div style="margin-top:110px;font-weight:500;font-size:62px;letter-spacing:.02em;color:#f2faf2">Discover More. <span style="color:#86df93">Explore Further.</span></div></div>`);
cards['end-b'] = html(`<div class="c"><div style="margin-top:330px;font-weight:800;font-size:40px;letter-spacing:.22em;margin-right:-.22em;color:#86df93">SNAKELIST.COM</div></div>`);

// ---- 4. credits
const extra = [
  ['Asian Vine Snake (the app\'s opening photo)', 'Eric Lopes', 'CC BY-SA 4.0', 'iNaturalist'],
  ['European Adder (camera demo)', 'Johan Kj&aelig;r Prehn', 'CC BY', 'iNaturalist'],
  ['Florida Cottonmouth (See the spot sighting)', 'Court Harding', 'CC BY', 'iNaturalist'],
];
cards['credits'] = html(`<div class="bg"></div><div class="grain"></div><div class="c">
  <div style="font-weight:800;font-size:30px;color:#86df93;letter-spacing:.4em;margin-right:-.4em;margin-bottom:34px">CREDITS</div>
  <div style="font-weight:800;font-size:22px;color:#a9cdb0;letter-spacing:.22em;margin-bottom:12px">PHOTOGRAPHY</div>
  <div style="font-weight:500;font-size:25px;line-height:1.55;color:#e4f1e5">
  ${WILD.map((w) => `${w.name} &middot; ${w.author} &middot; ${w.licence} (${w.source})`).concat(extra.map((e) => `${e[0]} &middot; ${e[1]} &middot; ${e[2]} (${e[3]})`)).join('<br>')}
  <br>Every species photo in the app is credited on its page, with its licence</div>
  <div style="display:flex;gap:110px;margin-top:38px;text-align:center">
   <div><div style="font-weight:800;font-size:22px;color:#a9cdb0;letter-spacing:.22em;margin-bottom:10px">MUSIC</div><div style="font-weight:500;font-size:25px;color:#e4f1e5">Original score and sound design,<br>composed for this film</div></div>
   <div><div style="font-weight:800;font-size:22px;color:#a9cdb0;letter-spacing:.22em;margin-bottom:10px">TYPE</div><div style="font-weight:500;font-size:25px;color:#e4f1e5">Outfit<br>SIL Open Font License</div></div>
   <div><div style="font-weight:800;font-size:22px;color:#a9cdb0;letter-spacing:.22em;margin-bottom:10px">FOOTAGE</div><div style="font-weight:500;font-size:25px;color:#e4f1e5">Recorded live from SnakeList<br>with a demo profile</div></div></div>
  <div style="margin-top:44px;font-weight:500;font-size:24px;color:#86df93;letter-spacing:.18em">SNAKELIST &middot; DECEMBER 2026</div></div>`);

// ---- 5. lower thirds (label, sub, optional badge e.g. COMING SOON / PREVIEW)
for (const s of TL.scenes) if (s.label) {
  const badge = s.badge ? `<div style="display:inline-block;margin-left:18px;vertical-align:6px;padding:7px 16px 6px;border-radius:999px;font-weight:800;font-size:22px;letter-spacing:.16em;
     color:#2a1d00;background:linear-gradient(135deg,#f6dc8a,#d8a93a);box-shadow:0 4px 14px rgba(0,0,0,.3)">${s.badge}</div>` : '';
  cards['lt-' + s.id] = html(`<div style="position:absolute;left:84px;bottom:84px;display:flex;align-items:center;gap:22px;padding:22px 40px 24px 26px;border-radius:22px;
     background:linear-gradient(135deg,rgba(10,34,22,.92),rgba(20,62,38,.88));box-shadow:0 18px 50px rgba(0,0,0,.38),inset 0 0 0 1.5px rgba(140,220,150,.22)">
     <div style="width:8px;align-self:stretch;border-radius:6px;background:linear-gradient(#8be297,#3fae55)"></div>
     <div><div style="font-weight:800;font-size:48px;line-height:1.05;letter-spacing:.005em">${s.label}${badge}</div>
     ${s.sub ? `<div style="font-weight:500;font-size:28px;color:#bfe6c4;margin-top:8px">${s.sub}</div>` : ''}</div></div>`);
}

// ---- 6. the wildlife photos: two lines + each photo's credit
const big = (t) => html(`<div class="c" style="justify-content:flex-end;padding-bottom:150px"><div style="font-weight:800;font-size:88px;letter-spacing:.01em;text-shadow:0 6px 40px rgba(0,0,0,.7)">${t}</div></div>`);
cards['wild-1'] = big('4,273 kinds of snake.');
cards['wild-2'] = big('One list for all of them.');
WILD.forEach((w, i) => {
  cards['credit-' + i] = html(`<div style="position:absolute;left:48px;bottom:40px;font-weight:500;font-size:22px;color:rgba(255,255,255,.9);text-shadow:0 2px 10px rgba(0,0,0,.85)">
    <b style="font-weight:800">${w.name}</b> &nbsp;<i>${w.sci}</i><br><span style="font-size:18px;opacity:.85">Photo: ${w.author}, ${w.licence}</span></div>`);
});

// ---- 7. thumbnail (1280 x 720)
const th = WILD.find((w) => w.id === 'dendroaspis-angusticeps') || WILD[0];
cards.thumbnail = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}
 html,body{width:1280px;height:720px} .ph{position:absolute;inset:0;background:url(${f('species-photos/hero/' + th.id + '-1920.webp')}) ${th.pos || '30% 40%'}/cover;filter:saturate(1.08) contrast(1.05)}
 .sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(4,14,9,0) 26%,rgba(4,14,9,.80) 58%,rgba(4,14,9,.96))}</style></head><body>
 <div class="ph"></div><div class="sh"></div>
 <div style="position:absolute;right:60px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start">
 <div style="font-weight:800;font-size:22px;letter-spacing:.32em;color:#86df93">THE FIRST OFFICIAL</div>
 <div style="font-weight:800;font-size:76px;line-height:1;margin-top:10px">UPDATE<br>FILM</div>
 <img src="${LOGO}" style="width:470px;margin-top:30px;filter:brightness(1.5) drop-shadow(0 6px 18px rgba(0,0,0,.5))">
 <div style="font-weight:500;font-size:25px;color:#cfe9d2;margin-top:18px">Map &middot; 3D snakes &middot; Camera ID &middot; Christmas</div>
 <div style="font-weight:800;font-size:22px;letter-spacing:.2em;color:#86df93;margin-top:22px">SNAKELIST.COM</div></div>
 <div style="position:absolute;left:18px;bottom:12px;font-size:14px;color:rgba(255,255,255,.75);font-weight:500">Photo: ${th.author}, ${th.licence}</div></body></html>`;

// ---- 8. the vertical short (1080 x 1920)
const VS = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeline-short-v2.json'), 'utf8'));
for (const s of VS.scenes) if (s.title) cards['v-' + s.id] = html(`<div style="position:absolute;left:0;right:0;top:${s.titleTop || 300}px;text-align:center;padding:0 70px">
   ${s.eyebrow ? `<div style="font-weight:800;font-size:30px;letter-spacing:.3em;color:#86df93;margin-bottom:18px">${s.eyebrow}</div>` : ''}
   <div style="font-weight:800;font-size:80px;line-height:1.06;text-shadow:0 6px 30px rgba(0,0,0,.55)">${s.title}</div></div>`, 1080, 1920);
cards['v-bottom'] = html(`<div style="position:absolute;left:0;right:0;bottom:230px;display:flex;flex-direction:column;align-items:center">
  <img src="${LOGO}" style="width:560px;filter:brightness(1.5) drop-shadow(0 6px 20px rgba(0,0,0,.5))">
  <div style="font-weight:800;font-size:36px;letter-spacing:.22em;color:#86df93;margin-top:16px">SNAKELIST.COM</div></div>`, 1080, 1920);
cards['v-wild'] = html(`<div style="position:absolute;left:0;right:0;bottom:430px;text-align:center"><div style="font-weight:800;font-size:30px;letter-spacing:.3em;color:#bff0c6;text-shadow:0 2px 14px rgba(0,0,0,.8);margin-bottom:18px">THE FIRST OFFICIAL UPDATE FILM</div>
  <div style="font-weight:800;font-size:96px;line-height:1.04;text-shadow:0 6px 40px rgba(0,0,0,.75)">4,273 kinds<br>of snake.</div></div>`, 1080, 1920);
cards['v-end'] = html(`<div class="bg"></div><div class="grain"></div><div class="c">
    <img class="logo" style="width:820px" src="${LOGO}">
    <div style="margin-top:56px;font-weight:500;font-size:66px;line-height:1.22">Discover More.<br><span style="color:#86df93">Explore Further.</span></div>
    <div style="margin-top:56px;font-weight:800;font-size:44px;letter-spacing:.22em;color:#86df93">SNAKELIST.COM</div></div>`, 1080, 1920);
WILD.forEach((w, i) => {
  cards['v-credit-' + i] = html(`<div style="position:absolute;left:44px;bottom:60px;font-weight:500;font-size:26px;color:rgba(255,255,255,.9);text-shadow:0 2px 10px rgba(0,0,0,.8)">
    <b style="font-weight:800">${w.name}</b><br><span style="font-size:22px;opacity:.85">Photo: ${w.author}, ${w.licence}</span></div>`, 1080, 1920);
});

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const only = process.argv[3] ? process.argv[3].split(',') : null;
  for (const [name, h] of Object.entries(cards)) {
    if (only && !only.includes(name)) continue;
    const thumb = name === 'thumbnail', vert = name.startsWith('v-');
    const p = await b.newPage({ viewport: thumb ? { width: 1280, height: 720 } : vert ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 } });
    const file = path.join(OUT, '_' + name + '.html'); fs.writeFileSync(file, h);
    await p.goto('file://' + file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(OUT, name + (thumb ? '.jpg' : '.png')), omitBackground: !thumb, ...(thumb ? { type: 'jpeg', quality: 93 } : {}) });
    await p.close(); fs.unlinkSync(file);
  }
  console.log('cards:', Object.keys(cards).length);
  await b.close();
})();
