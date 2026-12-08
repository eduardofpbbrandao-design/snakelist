// The installed app's Christmas icons (the web app manifest's December icons, see build-site.py MANIFEST / sw.js):
//   node tools/app-icons-xmas.js
//   -> app/icon-192-xmas.png, app/icon-512-xmas.png        "any": christmas/xmas-icon.svg, full bleed (the system rounds it)
//   -> app/icon-maskable-512-xmas.png                       "maskable": the same picture inside the 80 % safe zone
// Drawn from christmas/xmas-icon.svg (tools/build-christmas.py makes it: SnakeList's own icon with the Santa hat), with
// Playwright + Chromium. Run it again whenever that icon changes; the manifest's ?v= is the file's own hash, so the
// browsers that update installed icons notice the change.
const fs = require('fs'), path = require('path');
let pw; try { pw = require(process.env.PLAYWRIGHT || 'playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }
(async () => {
  const root = path.join(__dirname, '..');
  const opts = process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : (fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const b = await pw.chromium.launch(opts);
  const src = fs.readFileSync(path.join(root, 'christmas', 'xmas-icon.svg'), 'utf8');
  // full bleed: the rounded square's corners squared off (the launcher masks the icon itself)
  const full = src.replace(/(<rect width="512" height="512") rx="\d+"/, '$1').replace(/<rect class="rim"[^>]*\/>/, '')
    .replace('<g class="t-b">', '<g class="t-b" transform="translate(25.6 25.6) scale(.9)">');   // (the S at 90 %, as tools/make_favicons.py app_tile)
  const inner = full.replace(/^<svg [^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const bg = (/<rect width="512" height="512"[^>]*>/.exec(full) || [''])[0];
  const defs = (/<defs>.*?<\/defs>/.exec(full) || [''])[0];
  // maskable: the background everywhere, the picture scaled to 80 % in the middle (the safe zone is a circle of 80 %)
  const mask = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' + defs + bg + '<g transform="translate(51.2 51.2) scale(.8)">' + inner.replace(bg, '').replace(defs, '') + '</g></svg>';
  const jobs = [[full, 192, 'icon-192-xmas.png'], [full, 512, 'icon-512-xmas.png'], [mask, 512, 'icon-maskable-512-xmas.png']];
  for (const [svg, n, out] of jobs) {
    const p = await b.newPage({ viewport: { width: n, height: n } });
    // (v6.98) as an <img>: the icon's media queries see its own size (512 / 192 = the logo S, not the small tab S)
    const url = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
    await p.setContent(`<html><body style="margin:0;background:#164229"><img src="${url}" width="${n}" height="${n}" style="display:block"></body></html>`);
    await p.waitForFunction(() => document.images[0].complete); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(root, 'app', out), clip: { x: 0, y: 0, width: n, height: n } });
    await p.close();
    console.log('app/' + out);
  }
  await b.close();
})();
