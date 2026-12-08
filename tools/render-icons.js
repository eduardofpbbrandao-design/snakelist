// Draws SVG icons to PNG with Playwright + Chromium (used by tools/make_favicons.py, tools/christmas-icons.js):
//   node tools/render-icons.js jobs.json      jobs: [[svgFile, outPng, size, opaque], ...]
// Each SVG is drawn as an <img> - as a browser draws a favicon - so the media queries inside it see the icon's own size
// (favicon.svg switches to its small drawing at 40 px and under). opaque: no transparent background (square icons).
const fs = require('fs');
let pw; try { pw = require(process.env.PLAYWRIGHT || 'playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const opts = process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {};
  const b = await pw.chromium.launch(opts);
  for (const [svg, out, n, opaque] of jobs) {
    const p = await b.newPage({ viewport: { width: n, height: n } });
    const url = 'data:image/svg+xml;base64,' + Buffer.from(fs.readFileSync(svg, 'utf8')).toString('base64');
    await p.setContent(`<html><body style="margin:0;background:transparent"><img src="${url}" width="${n}" height="${n}" style="display:block"></body></html>`);
    await p.waitForFunction(() => document.images[0].complete);
    await p.waitForTimeout(60);
    await p.screenshot({ path: out, omitBackground: !opaque, clip: { x: 0, y: 0, width: n, height: n } });
    await p.close();
    console.log(out.replace(/^.*?\/(app|christmas|tools)\//, '$1/'));
  }
  await b.close();
})();
