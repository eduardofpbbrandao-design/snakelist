// SnakeList launch film v5 (v7.04) - every piece of typography as a transparent 1920x1080 PNG layer (edit5.py animates
// them). One family: Outfit (variable, SIL Open Font License - tools/video/fonts/OFL.txt). Same type system as v4
// (eyebrow 28 px tracked in emerald, headline 96-104 px), plus: map chips (photo, name, where SnakeList records it),
// the honest "What's next" card (Available now / Coming soon / In development), the finale and a separate credits card.
//   node tools/video/cards5.js OUTDIR [name,name]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2];
const FILM = JSON.parse(fs.readFileSync(path.join(__dirname, 'film5.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const f = (p) => 'file://' + path.join(ROOT, p);
const EM = '#7fe0a2', INK = '#f3f7f4', SOFT = 'rgba(226,238,230,.80)';
const CSS = `
@font-face { font-family: Outfit; font-weight: 100 900; src: url(${f('tools/video/fonts/Outfit-Variable.ttf')}) format('truetype'); }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1920px; height: 1080px; background: transparent; font-family: Outfit, sans-serif; color: ${INK}; overflow: hidden;
  -webkit-font-smoothing: antialiased; font-feature-settings: "kern", "liga"; }
.eb { font-weight: 600; font-size: 28px; letter-spacing: .32em; color: ${EM}; text-transform: uppercase; }
.hl { font-weight: 600; font-size: 96px; line-height: 1.02; letter-spacing: -.02em; }
.shadow { text-shadow: 0 2px 30px rgba(0,0,0,.6), 0 1px 3px rgba(0,0,0,.5); }
`;
const page = (body, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${extra}</style></head><body>${body}</body></html>`;
const grain = `<div style="position:absolute;inset:0;opacity:.06;background-image:url(&quot;data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='240' height='240' filter='url(%23n)'/></svg>&quot;)"></div>`;
const cards = {};
const LOGO = 'data:image/svg+xml;base64,' + Buffer.from(fs.readFileSync(path.join(ROOT, 'brand/snakelist-logo-dark.svg'), 'utf8').replace(/<rect[^>]*\/>/, '')).toString('base64');
const photo = (id) => FILM.photos.find((p) => p.id === id);

cards.stage = page(`<div style="position:absolute;inset:0;background:radial-gradient(1300px 900px at 66% 50%, #123222 0%, #0a1f15 42%, #040d08 100%)"></div>${grain}`);
cards.stage_l = page(`<div style="position:absolute;inset:0;background:radial-gradient(1300px 900px at 34% 50%, #123222 0%, #0a1f15 42%, #040d08 100%)"></div>${grain}`);
cards.stage_c = page(`<div style="position:absolute;inset:0;background:radial-gradient(1400px 820px at 50% 44%, #143826 0%, #0a1f15 45%, #030a06 100%)"></div>${grain}`);

for (const [k, t] of Object.entries(FILM.lines)) {
  cards['line-' + k] = page(`<div style="position:absolute;left:0;right:0;bottom:0;height:460px;background:linear-gradient(to top, rgba(2,8,5,.70), rgba(2,8,5,0))"></div>
   <div class="shadow" style="position:absolute;left:120px;right:120px;bottom:150px;text-align:center;font-weight:400;font-size:92px;letter-spacing:-.015em">${t}</div>`);
}
for (const p of FILM.photos) {
  cards['credit-' + p.id] = page(`<div class="shadow" style="position:absolute;left:120px;bottom:50px;font-weight:500;font-size:22px;color:rgba(255,255,255,.88);letter-spacing:.01em">
    ${p.name} <span style="font-weight:400;font-style:italic;opacity:.85">${p.sci}</span> &nbsp;&middot;&nbsp; Photo: ${p.author}, ${p.licence}</div>`);
}
cards['title-logo'] = page(`<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">
  <img src="${LOGO}" style="width:1060px;margin-top:-110px;filter:drop-shadow(0 16px 44px rgba(0,0,0,.5))"></div>`);
cards['title-sub'] = page(`<div style="position:absolute;left:0;right:0;top:664px;text-align:center;font-weight:400;font-size:54px;letter-spacing:-.005em;color:${INK}">${FILM.title_sub}</div>`);

// captions: "side" (left column beside a window on the right), "sider" (right column, window on the left), "low" (full frame)
for (const [k, c] of Object.entries(FILM.captions)) {
  const col = (left) => page(`<div style="position:absolute;${left ? 'left:120px' : 'right:96px'};top:0;bottom:0;width:${left ? 540 : 560}px;display:flex;flex-direction:column;justify-content:center">
    <div class="eb">${c[0]}</div><div class="hl shadow" style="margin-top:26px">${c[1]}</div>${c[2] ? `<div style="margin-top:28px;font-size:30px;line-height:1.35;color:${SOFT}">${c[2]}</div>` : ''}</div>`);
  cards['side-' + k] = col(true); cards['sider-' + k] = col(false);
  cards['low-' + k] = page(`<div style="position:absolute;left:0;bottom:0;width:1400px;height:520px;background:radial-gradient(1100px 460px at 0% 100%, rgba(2,9,5,.86), rgba(2,9,5,0) 72%)"></div>
    <div style="position:absolute;left:120px;bottom:112px;max-width:1300px"><div class="eb shadow">${c[0]}</div>
    <div class="hl shadow" style="margin-top:22px;font-size:88px">${c[1].replace(/<br>/g, ' ')}</div></div>`);
  // "top": the same, in the top-left corner (for footage whose subject sits low in the frame, e.g. the 3D snake)
  cards['top-' + k] = page(`<div style="position:absolute;left:0;top:0;width:1400px;height:480px;background:radial-gradient(1100px 440px at 0% 0%, rgba(2,9,5,.86), rgba(2,9,5,0) 72%)"></div>
    <div style="position:absolute;left:120px;top:104px;max-width:1300px"><div class="eb shadow">${c[0]}</div>
    <div class="hl shadow" style="margin-top:22px;font-size:88px">${c[1].replace(/<br>/g, ' ')}</div></div>`);
}

// map chips: the species photo in a circle, its name, and where SnakeList records it (its own country records)
for (const ch of FILM.chips) {
  const p = photo(ch.id);
  cards['chip-' + ch.id] = page(`<div style="position:absolute;right:110px;top:110px;display:flex;align-items:center;gap:26px;padding:22px 40px 22px 22px;border-radius:120px;
      background:rgba(5,16,10,.72);backdrop-filter:blur(8px);box-shadow:0 18px 50px rgba(0,0,0,.35);border:1.5px solid rgba(150,220,175,.22)">
    <div style="width:132px;height:132px;border-radius:50%;background:url(${f('species-photos/hero/' + p.id + '-900.webp')}) ${ch.pos || '50% 50%'}/cover;box-shadow:0 0 0 3px rgba(127,224,162,.65)"></div>
    <div><div class="eb" style="font-size:22px">${ch.region}</div>
      <div style="margin-top:8px;font-weight:600;font-size:46px;letter-spacing:-.01em">${p.name}</div>
      <div style="margin-top:4px;font-size:26px;color:${SOFT}"><i>${p.sci}</i> &middot; ${ch.where}</div>
      <div style="margin-top:6px;font-size:18px;color:rgba(226,238,230,.6)">Photo: ${p.author}, ${p.licence}</div></div></div>`);
}

// what's next: three honest labels
const tagc = { 'Available now': ['#7fe0a2', 'rgba(127,224,162,.14)'], 'Coming soon': ['#f2cf7a', 'rgba(242,207,122,.13)'], 'In development': ['#9cc3ff', 'rgba(156,195,255,.13)'] };
FILM.next.forEach((row, i) => {
  const [c, bg] = tagc[row[0]];
  cards['next-' + i] = page(`<div style="position:absolute;left:360px;right:360px;top:${330 + i * 150}px;height:122px;display:flex;align-items:center;gap:34px;padding:0 40px;border-radius:22px;background:rgba(255,255,255,.045);border:1.5px solid rgba(150,220,175,.16)">
    <div style="flex:0 0 300px;text-align:center;padding:10px 0;border-radius:40px;background:${bg};color:${c};font-weight:600;font-size:21px;letter-spacing:.16em;white-space:nowrap;text-transform:uppercase">${row[0]}</div>
    <div><div style="font-weight:600;font-size:42px;letter-spacing:-.01em">${row[1]}</div><div style="margin-top:4px;font-size:25px;color:${SOFT}">${row[2]}</div></div></div>`);
});
cards['next-head'] = page(`<div style="position:absolute;left:0;right:0;top:168px;text-align:center"><div class="eb">SnakeList, December 2026</div>
  <div style="margin-top:18px;font-weight:600;font-size:76px;letter-spacing:-.02em">What&rsquo;s here, what&rsquo;s next</div></div>`);

cards['end-mark'] = page(`<div style="position:absolute;left:0;right:0;top:236px;display:flex;flex-direction:column;align-items:center">
  <img src="${f('brand/snakelist-icon.png')}" style="width:140px;height:140px;border-radius:32px;box-shadow:0 16px 44px rgba(0,0,0,.45)">
  <div style="margin-top:42px;font-weight:600;font-size:156px;letter-spacing:.24em;margin-right:-.24em;line-height:1">SNAKELIST</div></div>`);
cards['end-words'] = page(`<div style="position:absolute;left:0;right:0;top:604px;text-align:center;font-weight:500;font-size:48px;letter-spacing:.3em;margin-right:-.3em">
  DISCOVER.&ensp;<span style="color:${EM}">EXPLORE.</span>&ensp;REMEMBER.</div>`);
cards['end-url'] = page(`<div style="position:absolute;left:0;right:0;top:704px;text-align:center;font-weight:500;font-size:46px;letter-spacing:.05em;color:${INK}">snakelist.com</div>`);
// the credits: their own card (readable: 27-30 px), headings in emerald
cards['credits'] = page(`<div style="position:absolute;inset:0;background:radial-gradient(1400px 820px at 50% 44%, #143826 0%, #0a1f15 45%, #030a06 100%)"></div>${grain}
  <div style="position:absolute;left:140px;right:140px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;text-align:center;gap:34px">
  ${FILM.credits.map((c) => `<div><div class="eb" style="font-size:22px">${c[0]}</div><div style="margin-top:10px;font-size:29px;line-height:1.45;color:rgba(236,244,238,.92)">${c[1]}</div></div>`).join('')}
  </div>`);

const th = photo(FILM.thumbnail);
cards.thumbnail = page(`<div style="position:absolute;inset:0;background:url(${f('species-photos/hero/' + th.id + '-1920.webp')}) ${th.thumb_pos || '70% 50%'}/cover;filter:saturate(1.05) contrast(1.04)"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(90deg, rgba(4,13,8,.97) 0%, rgba(4,13,8,.88) 34%, rgba(4,13,8,.15) 62%, rgba(4,13,8,0) 75%)"></div>
  <div style="position:absolute;left:120px;top:0;bottom:0;width:780px;display:flex;flex-direction:column;justify-content:center">
   <img src="${LOGO}" style="width:720px;margin-left:-6px;filter:drop-shadow(0 8px 24px rgba(0,0,0,.5))">
   <div style="margin-top:40px;font-weight:600;font-size:40px;letter-spacing:.26em;white-space:nowrap">DISCOVER. <span style="color:${EM}">EXPLORE.</span> REMEMBER.</div>
   <div style="margin-top:26px;font-weight:400;font-size:38px;color:${SOFT}">${FILM.title_sub}</div>
   <div style="margin-top:30px;font-weight:600;font-size:32px;letter-spacing:.2em;color:${EM}">SNAKELIST.COM</div></div>
  <div style="position:absolute;right:28px;bottom:20px;font-weight:500;font-size:20px;color:rgba(255,255,255,.85)">${th.name} &middot; Photo: ${th.author}, ${th.licence}</div>`);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const only = process.argv[3] ? process.argv[3].split(',') : null;
  for (const [name, h] of Object.entries(cards)) {
    if (only && !only.includes(name)) continue;
    const opaque = name === 'thumbnail' || name.startsWith('stage') || name === 'credits';
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    const file = path.join(OUT, '_' + name + '.html'); fs.writeFileSync(file, h);
    await p.goto('file://' + file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    if (!(await p.evaluate(() => document.fonts.check('600 40px Outfit')))) console.log('  ! font not loaded for', name);
    await p.screenshot({ path: path.join(OUT, name + (name === 'thumbnail' ? '.jpg' : '.png')), omitBackground: !opaque, ...(name === 'thumbnail' ? { type: 'jpeg', quality: 92 } : {}) });
    await p.close(); fs.unlinkSync(file);
  }
  console.log('cards:', Object.keys(cards).length);
  await b.close();
})();
