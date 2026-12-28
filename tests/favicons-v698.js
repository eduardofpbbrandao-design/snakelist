// v6.98 icon set (drawings replaced by the D22-LOGO icon on 25 Dec, tools/icon_s.py): favicon.svg (four drawings by size), favicon.ico, PNG sizes, apple-touch, the web app manifest's icons,
// the Christmas icons, and mock browser tabs / bookmarks / installed-app pictures for the eye.
//   python3 tools/make_favicons.py && python3 tools/build-christmas.py && python3 build-site.py
//   python3 /path/u8serve.py 9005 . &   node tests/favicons-v698.js [http://127.0.0.1:9005/] [screenshot-dir] [old-icons-dir]
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const HOST = (process.argv[2] || 'http://127.0.0.1:9005/').replace(/\/?$/, '/');
const SHOTS = process.argv[3], OLD = process.argv[4];
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
const flags = () => { for (const k of ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k, '1'); localStorage.setItem('sl-consent', 'essential'); };
// a picture's own size (fetched, then decoded from its bytes - the same for SVG, PNG and ICO)
const LOAD = async (u) => { try { const r = await fetch(u); if (!r.ok) return null; const im = new Image(); im.src = URL.createObjectURL(await r.blob()); await im.decode(); return [im.naturalWidth, im.naturalHeight]; } catch (e) { return null; } };
const b64 = (f) => 'data:' + (f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.ico') ? 'image/x-icon' : 'image/png') + ';base64,' + fs.readFileSync(f).toString('base64');

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  // ---- the head's icon links ----
  // (in December the Christmas theme swaps the links for its own: kept off here, checked further down)
  await p.route('**/christmas/**', (r) => r.abort());
  await p.goto(HOST + 'index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
  const links = await p.evaluate(() => [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')].map((l) => ({ rel: l.rel, href: l.href, sizes: l.getAttribute('sizes'), type: l.type })));
  ok(links.some((l) => /favicon\.svg$/.test(l.href) && l.type === 'image/svg+xml'), 'index.html links favicon.svg (SVG master)');
  ok(links.some((l) => /favicon\.ico$/.test(l.href)), 'index.html links favicon.ico');
  for (const n of [16, 32, 48]) ok(links.some((l) => l.sizes === n + 'x' + n), `index.html links a ${n}x${n} PNG`);
  ok(links.some((l) => l.rel === 'apple-touch-icon'), 'index.html links an apple-touch-icon');
  ok(links.some((l) => l.rel === 'manifest'), 'index.html links the web app manifest');
  // every linked picture loads and has the size it says
  // (loaded from a plain page of the same site: the app's own page keeps a tight watch on what it fetches)
  const np = await ctx.newPage(); await np.goto(HOST + 'robots.txt');
  for (const l of links.filter((x) => x.rel !== 'manifest')) {
    const r = await np.evaluate(LOAD, l.href);
    const want = l.sizes && l.sizes !== 'any' ? +l.sizes.split('x')[0] : l.rel === 'apple-touch-icon' ? 180 : 0;
    ok(r && (!want || (r[0] === want && r[1] === want)), `${l.href.replace(HOST, '')} loads${want ? ' at ' + want + 'px' : ''} (${r && r.join('x')})`);
  }
  // ---- favicon.ico holds 16, 32, 48 ----
  const ico = fs.readFileSync(path.join(ROOT, 'favicon.ico')), cnt = ico.readUInt16LE(4), sz = [];
  for (let i = 0; i < cnt; i++) sz.push(ico[6 + i * 16] || 256);
  ok([16, 32, 48].every((n) => sz.includes(n)), 'favicon.ico holds 16, 32 and 48 (' + sz.join(', ') + ')');
  // ---- favicon.svg: one drawing per size (D22-LOGO, approved 25 Dec, tools/icon_s.py - the v6.98 icon had two: small <= 40 px,
  //      logo S above; now four: t-x hand-placed pixels <= 20 px, t-s smooth S 21-40, t-m softer markings 41-100, t-b the logo S) ----
  for (const [n, want] of [[16, 't-x'], [32, 't-s'], [48, 't-m'], [96, 't-m'], [192, 't-b'], [512, 't-b']]) {
    const q = await b.newPage({ viewport: { width: n, height: n } });
    await q.goto(HOST + 'favicon.svg');
    const d = await q.evaluate(() => ['t-x', 't-s', 't-m', 't-b'].filter((k) => { const e = document.querySelector('.' + k); return e && getComputedStyle(e).display !== 'none'; }));
    ok(d.length === 1 && d[0] === want, `favicon.svg at ${n}px draws only its ${want} drawing (${d.join('/')})`);
    await q.close();
  }
  // ---- the manifest (the installed app's icon) ----
  const man = await (await p.request.get(HOST + 'app/snakelist.webmanifest')).json();
  ok(man.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512'), 'manifest: a 512 maskable icon');
  ok(['192x192', '512x512'].every((s) => man.icons.some((i) => i.sizes === s && i.purpose === 'any')), 'manifest: 192 + 512 "any" icons');
  for (const i of man.icons) {
    const u = new URL(i.src, HOST + 'app/snakelist.webmanifest').href;
    const r = await np.evaluate(LOAD, u);
    ok(r && r.join('x') === i.sizes, `manifest icon ${i.src} is ${i.sizes} (${r && r.join('x')})`);
  }
  // maskable: the S keeps inside the 80 % safe circle (nothing but the tile's own green outside it)
  const safe = await p.evaluate(async (u) => {
    const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, 512, 512).data; let out = 0;
    for (let y = 0; y < 512; y += 2) for (let x = 0; x < 512; x += 2) { const dx = x - 256, dy = y - 256; if (dx * dx + dy * dy < 205 * 205) continue; const k = (y * 512 + x) * 4; if (d[k + 1] > 150) out++; }
    return out;
  }, HOST + 'app/icon-maskable-512-b.png');
  ok(safe === 0, 'maskable icon: the S stays inside the safe circle (' + safe + ' bright pixels outside)');
  // ---- Christmas: the page's icons become the Christmas ones, and they load ----
  const xp = await ctx.newPage(); await xp.addInitScript(flags);
  await xp.goto(HOST + 'index.html?preview=events&christmas', { waitUntil: 'load', timeout: 120000 });
  await xp.waitForFunction(() => document.querySelector('link[data-xm-icon]'), null, { timeout: 60000 }).catch(() => {});
  const xl = await xp.evaluate(() => [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map((l) => [l.href, l.getAttribute('sizes'), l.hasAttribute('data-xm-icon')]));
  ok(xl.length >= 5 && xl.every((l) => l[2]), 'Christmas: every icon link is the Christmas one (' + xl.length + ')');
  for (const [u, s] of xl) {
    const r = await np.evaluate(LOAD, u);
    ok(r && (!s || r[0] === +s.split('x')[0]), `Christmas ${u.replace(HOST, '')} loads (${r && r.join('x')})`);
  }
  // ---- pictures: mock tab strips, bookmark bar, installed-app icons ----
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    const sets = [['after', { svg: path.join(ROOT, 'favicon.svg'), png16: path.join(ROOT, 'app/favicon-16.png'), xsvg: path.join(ROOT, 'christmas/xmas-icon.svg'), app: path.join(ROOT, 'app/icon-512-b.png'), mask: path.join(ROOT, 'app/icon-maskable-512-b.png'), xapp: path.join(ROOT, 'app/icon-512-xmas.png') }]];
    if (OLD) sets.unshift(['before', { svg: path.join(OLD, 'favicon.svg'), png16: path.join(OLD, 'favicon.ico'), xsvg: path.join(OLD, 'xmas-icon.svg'), app: path.join(OLD, 'icon-512-b.png'), mask: path.join(OLD, 'icon-maskable-512-b.png'), xapp: path.join(OLD, 'icon-512-xmas.png') }]);
    for (const [tag, S] of sets) {
      const tab = (icon, title, dark, active) => `<div class="tab ${active ? 'on' : ''}"><img src="${icon}" width="16" height="16"><span>${title}</span></div>`;
      const strip = (dark) => `<div class="strip ${dark ? 'dk' : ''}">${tab(b64(S.svg), 'SnakeList - every snake', dark, true)}${tab(b64(S.xsvg), 'SnakeList (Christmas)', dark, false)}${tab(b64(S.png16), 'favicon.ico / 16px', dark, false)}<div class="tab"><span style="opacity:.6">New tab</span></div></div>
        <div class="bm ${dark ? 'dk' : ''}"><span><img src="${b64(S.svg)}" width="16" height="16">SnakeList</span><span><img src="${b64(S.xsvg)}" width="16" height="16">SnakeList Christmas</span><span><img src="${b64(S.svg)}" width="16" height="16"></span><span><img src="${b64(S.xsvg)}" width="16" height="16"></span></div>`;
      const apps = `<div class="apps">${[S.app, S.mask, S.xapp].map((f, i) => `<div><img src="${b64(f)}" width="96" height="96" style="border-radius:${i === 1 ? '50%' : '22px'}"><b>SnakeList</b></div>`).join('')}
        <div class="dkapps">${[S.app, S.xapp].map((f) => `<div><img src="${b64(f)}" width="64" height="64" style="border-radius:16px"><b>SnakeList</b></div>`).join('')}</div></div>`;
      const html = `<html><head><style>body{margin:0;font:13px system-ui,sans-serif;background:#fff}.strip{display:flex;gap:2px;padding:8px 8px 0;background:#dee1e6}.strip.dk{background:#202124;color:#e8eaed}
        .tab{display:flex;align-items:center;gap:8px;width:210px;height:34px;padding:0 12px;border-radius:8px 8px 0 0}.tab.on{background:#fff}.dk .tab.on{background:#35363a}
        .bm{display:flex;gap:16px;padding:6px 12px;background:#fff;border-bottom:1px solid #ddd}.bm.dk{background:#35363a;color:#e8eaed;border-color:#000}.bm span{display:flex;gap:6px;align-items:center}
        .apps{display:flex;gap:28px;padding:18px;background:linear-gradient(#3a6b8f,#7aa1bf);align-items:flex-end}.apps div{display:flex;flex-direction:column;align-items:center;gap:6px;color:#fff}.dkapps{display:flex;gap:22px;padding:12px;background:#111;border-radius:12px}</style></head>
        <body>${strip(false)}${strip(true)}${apps}</body></html>`;
      for (const dsf of [1, 2]) {
        const q = await b.newPage({ viewport: { width: 900, height: 440 }, deviceScaleFactor: dsf });
        await q.setContent(html); await q.waitForTimeout(300);
        await q.screenshot({ path: path.join(SHOTS, `${tag}-browser-tabs-${dsf}x.jpg`), type: 'jpeg', quality: 85 });
        await q.close();
      }
    }
  }
  await b.close();
  console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL PASSED (${pass})`);
  process.exit(fail ? 1 : 0);
})();
