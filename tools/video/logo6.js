// Rasterise SnakeList's own vector logo files (brand/*.svg, christmas/xmas-logo-*.svg) with Chromium at a given scale,
// transparent where the SVG has no background.   node tools/video/logo6.js OUTDIR SCALE file.svg [...]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const [out, scale, ...files] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const f of files) {
    const svg = fs.readFileSync(f, 'utf8');
    const vb = /viewBox="([\d.\s-]+)"/.exec(svg)[1].split(/\s+/).map(Number);
    const w = Math.ceil(vb[2]), h = Math.ceil(vb[3]);
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +scale });
    await p.setContent('<!doctype html><html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + '" style="display:block;width:' + w + 'px;height:' + h + 'px"></body></html>');
    await p.waitForTimeout(500);
    const o = path.join(out, path.basename(f, '.svg') + '@' + scale + 'x.png');
    await p.screenshot({ path: o, omitBackground: true }); console.log(o, w + 'x' + h);
    await p.close();
  }
  await b.close();
})();
