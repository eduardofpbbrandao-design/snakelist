// SnakeList preview film - typography as PNG layers (edit.py animates them): photo lines + credits, the logo reveal
// with DISCOVER. EXPLORE. REMEMBER., lower thirds, What's next (clearly UPCOMING), the finale, credits and the thumbnail.
// Typeface Outfit (SIL Open Font License, events/fonts/OFL.txt); SnakeList's own logo.
//   node tools/video/cards.js OUTDIR [card,card]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || '/tmp/claude-0/s/567477170536/scratchpad/video/v3/cards';
const TL = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeline.json'), 'utf8'));
const WILD = JSON.parse(fs.readFileSync(path.join(__dirname, 'wild.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const f = (p) => 'file://' + path.join(ROOT, p);
const LOGO = f('snakelist-logo.png');
const ICON = f('brand/snakelist-icon.png');
const GREEN = '#86df93';
const CSS = `
@font-face { font-family: Outfit; font-weight: 500; src: url(${f('events/fonts/outfit-latin-500.woff2')}) format('woff2'); }
@font-face { font-family: Outfit; font-weight: 800; src: url(${f('events/fonts/outfit-latin-800.woff2')}) format('woff2'); }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1920px; height: 1080px; background: transparent; font-family: Outfit, sans-serif; color: #fff; overflow: hidden; }
.bg { position: absolute; inset: 0; background: radial-gradient(1300px 760px at 50% 46%, #143826 0%, #0a1f15 52%, #040b07 100%); }
.grain { position: absolute; inset: 0; opacity: .06; background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/></filter><rect width='220' height='220' filter='url(%23n)' opacity='.9'/></svg>"); }
.c { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.logo { width: 860px; filter: brightness(1.5) saturate(1.05) drop-shadow(0 12px 34px rgba(0,0,0,.45)); }
.hide { color: transparent !important; text-shadow: none !important; }
.eb { font-weight: 800; letter-spacing: .32em; color: ${GREEN}; }
`;
const html = (body, w = 1920, h = 1080) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS} html,body{width:${w}px!important;height:${h}px!important}</style></head><body>${body}</body></html>`;
const cards = {};
cards.bg = html(`<div class="bg"></div><div class="grain"></div>`);

// ---- scene 1: the wildlife photos - two lines + each photo's credit
const big = (t, s) => html(`<div style="position:absolute;left:0;right:0;bottom:0;height:430px;background:radial-gradient(1100px 260px at 50% 78%,rgba(0,8,4,.62),rgba(0,8,4,.34) 55%,rgba(0,8,4,0) 100%)"></div>
  <div class="c" style="justify-content:flex-end;padding-bottom:150px">
  <div style="font-weight:800;font-size:92px;letter-spacing:.005em;text-shadow:0 6px 40px rgba(0,0,0,.75)">${t}</div>
  ${s ? `<div style="font-weight:500;font-size:36px;margin-top:10px;color:#e3f3e5;text-shadow:0 3px 18px rgba(0,0,0,.8)">${s}</div>` : ''}</div>`);
cards['wild-1'] = big('More than 4,000 kinds of snake.');
cards['wild-2'] = big('Every one worth discovering.');
WILD.forEach((w, i) => {
  cards['credit-' + i] = html(`<div style="position:absolute;left:48px;top:40px;font-weight:500;font-size:22px;color:rgba(255,255,255,.92);text-shadow:0 2px 10px rgba(0,0,0,.9)">
    <b style="font-weight:800">${w.name}</b> &nbsp;<i>${w.sci}</i><br><span style="font-size:18px;opacity:.85">Photo: ${w.author}, ${w.licence} (${w.source})</span></div>`);
});

// ---- scene 2: logo reveal + DISCOVER. EXPLORE. REMEMBER. (each word its own layer, laid out on one line)
cards.logo = html(`<div class="c"><img class="logo" src="${LOGO}" style="margin-top:-110px"></div>`);
const WORDS = ['DISCOVER.', 'EXPLORE.', 'REMEMBER.'];
const words = (i, top, size) => `<div style="margin-top:${top}px;font-weight:800;font-size:${size}px;letter-spacing:.34em;margin-right:-.34em;white-space:nowrap">
    ${WORDS.map((x, j) => `<span class="${i === -1 || j === i ? '' : 'hide'}" style="${j === 1 ? 'color:' + GREEN : ''}">${x}</span>`).join('&ensp;')}</div>`;
WORDS.forEach((w, i) => { cards['word-' + i] = html(`<div class="c">${words(i, 310, 58)}</div>`); });

// ---- lower thirds (eyebrow = chapter, label, sub, optional badge)
for (const s of TL.scenes) if (s.label) {
  const badge = s.badge ? `<div style="display:inline-block;margin-left:18px;vertical-align:6px;padding:7px 16px 6px;border-radius:999px;font-weight:800;font-size:22px;letter-spacing:.16em;
     color:#2a1d00;background:linear-gradient(135deg,#f6dc8a,#d8a93a)">${s.badge}</div>` : '';
  cards['lt-' + s.id] = html(`<div style="position:absolute;left:84px;bottom:84px;display:flex;align-items:center;gap:22px;padding:20px 40px 24px 26px;border-radius:22px;
     background:linear-gradient(135deg,rgba(10,34,22,.93),rgba(20,62,38,.89));box-shadow:0 18px 50px rgba(0,0,0,.38),inset 0 0 0 1.5px rgba(140,220,150,.22)">
     <div style="width:8px;align-self:stretch;border-radius:6px;background:linear-gradient(#8be297,#3fae55)"></div>
     <div>${s.eyebrow ? `<div class="eb" style="font-size:20px;margin-bottom:8px">${s.eyebrow}</div>` : ''}
     <div style="font-weight:800;font-size:48px;line-height:1.05;letter-spacing:.005em">${s.label}${badge}</div>
     ${s.sub ? `<div style="font-weight:500;font-size:28px;color:#bfe6c4;margin-top:8px">${s.sub}</div>` : ''}</div></div>`);
}

// ---- scene 9: What's next - every item is marked UPCOMING (none of it is released)
const NEXT = [
  ['Seasonal celebrations', 'New Year, Three Kings Day, Lunar New Year, Carnival, Easter'],
  ['More snakes in 3D', 'More species added to the 3D viewer'],
  ['SnakeList Plus', 'Optional extras for supporters'],
];
cards['next-a'] = html(`<div class="c" style="justify-content:flex-start;padding-top:170px">
  <div class="eb" style="font-size:28px">COMING TO SNAKELIST</div>
  <div style="font-weight:800;font-size:96px;margin-top:14px;letter-spacing:.02em">What&rsquo;s next</div>
  <div style="font-weight:500;font-size:28px;color:#bfe6c4;margin-top:10px">Planned &middot; not released yet</div></div>`);
NEXT.forEach((n, i) => {
  cards['next-' + (i + 1)] = html(`<div style="position:absolute;left:0;right:0;top:${520 + i * 140}px;display:flex;justify-content:center">
   <div style="width:1100px;display:flex;align-items:center;gap:28px;padding:22px 34px;border-radius:22px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1.5px rgba(140,220,150,.25)">
    <div style="padding:8px 16px 7px;border-radius:999px;font-weight:800;font-size:20px;letter-spacing:.16em;color:#2a1d00;background:linear-gradient(135deg,#f6dc8a,#d8a93a)">UPCOMING</div>
    <div style="text-align:left"><div style="font-weight:800;font-size:40px">${n[0]}</div><div style="font-weight:500;font-size:25px;color:#bfe6c4;margin-top:2px">${n[1]}</div></div></div></div>`);
});

// ---- scene 10: finale - SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com
cards['end-title'] = html(`<div class="c"><img src="${ICON}" style="width:150px;border-radius:34px;margin-top:-260px;filter:drop-shadow(0 10px 30px rgba(0,0,0,.5))">
  <div style="font-weight:800;font-size:150px;letter-spacing:.26em;margin-right:-.26em;line-height:1;margin-top:34px;text-shadow:0 10px 50px rgba(0,0,0,.5)">SNAKELIST</div></div>`);
cards['end-words'] = html(`<div class="c">${words(-1, 300, 50)}</div>`);
cards['end-url'] = html(`<div class="c"><div style="margin-top:500px;font-weight:500;font-size:44px;letter-spacing:.12em;color:#d9ecd9">snakelist.com</div></div>`);

// ---- credits
cards.credits = html(`<div class="bg"></div><div class="grain"></div><div class="c">
  <div class="eb" style="font-size:30px;letter-spacing:.4em;margin-right:-.4em;margin-bottom:34px">CREDITS</div>
  <div style="font-weight:800;font-size:22px;color:#a9cdb0;letter-spacing:.22em;margin-bottom:12px">WILDLIFE PHOTOGRAPHY</div>
  <div style="font-weight:500;font-size:25px;line-height:1.55;color:#e4f1e5">
  ${WILD.map((w) => `${w.name} &middot; ${w.author} &middot; ${w.licence} (${w.source})`).join('<br>')}
  <br><span style="color:#a9cdb0">Species photos seen inside SnakeList are credited on their own pages, with their licences</span></div>
  <div style="display:flex;gap:110px;margin-top:40px;text-align:center">
   <div><div style="font-weight:800;font-size:22px;color:#a9cdb0;letter-spacing:.22em;margin-bottom:10px">MUSIC</div><div style="font-weight:500;font-size:25px;color:#e4f1e5">Original score and sound effects,<br>composed for this film</div></div>
   <div><div style="font-weight:800;font-size:22px;color:#a9cdb0;letter-spacing:.22em;margin-bottom:10px">TYPE</div><div style="font-weight:500;font-size:25px;color:#e4f1e5">Outfit<br>SIL Open Font License</div></div>
   <div><div style="font-weight:800;font-size:22px;color:#a9cdb0;letter-spacing:.22em;margin-bottom:10px">FOOTAGE</div><div style="font-weight:500;font-size:25px;color:#e4f1e5">Recorded live from SnakeList<br>with a demo profile</div></div></div>
  <div style="margin-top:44px;font-weight:500;font-size:24px;color:${GREEN};letter-spacing:.18em">SNAKELIST &middot; DECEMBER 2026</div></div>`);

// ---- thumbnail (1280 x 720)
const th = WILD.find((w) => w.id === 'ahaetulla-prasina');
cards.thumbnail = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}
 html,body{width:1280px;height:720px} .ph{position:absolute;inset:0;background:url(${f('species-photos/hero/' + th.id + '-1920.webp')}) 70% 55%/cover;filter:saturate(1.08) contrast(1.05)}
 .sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(4,14,9,.97),rgba(4,14,9,.82) 40%,rgba(4,14,9,0) 72%)}</style></head><body>
 <div class="ph"></div><div class="sh"></div>
 <div style="position:absolute;left:70px;top:0;bottom:0;width:600px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start">
 <img src="${LOGO}" style="width:520px;margin-left:-10px;filter:brightness(1.5) drop-shadow(0 6px 18px rgba(0,0,0,.5))">
 <div style="font-weight:800;font-size:31px;letter-spacing:.2em;margin-top:26px;white-space:nowrap">DISCOVER. <span style="color:${GREEN}">EXPLORE.</span> REMEMBER.</div>
 <div style="font-weight:500;font-size:24px;color:#cfe9d2;margin-top:20px">Species &middot; Map &middot; Sightings &middot; 3D &middot; Quiz &middot; Christmas</div>
 <div style="font-weight:800;font-size:22px;letter-spacing:.2em;color:${GREEN};margin-top:24px">SNAKELIST.COM</div></div>
 <div style="position:absolute;right:18px;bottom:12px;font-size:14px;color:rgba(255,255,255,.8);font-weight:500">Photo: ${th.author}, ${th.licence}</div></body></html>`;

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const only = process.argv[3] ? process.argv[3].split(',') : null;
  for (const [name, h] of Object.entries(cards)) {
    if (only && !only.includes(name)) continue;
    const thumb = name === 'thumbnail';
    const p = await b.newPage({ viewport: thumb ? { width: 1280, height: 720 } : { width: 1920, height: 1080 } });
    const file = path.join(OUT, '_' + name + '.html'); fs.writeFileSync(file, h);
    await p.goto('file://' + file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(OUT, name + (thumb ? '.jpg' : '.png')), omitBackground: !thumb, ...(thumb ? { type: 'jpeg', quality: 93 } : {}) });
    await p.close(); fs.unlinkSync(file);
  }
  console.log('cards:', Object.keys(cards).length);
  await b.close();
})();
