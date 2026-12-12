// Grab frames from MP4s the way a viewer sees them: Chromium's own <video> decoder (its colour conversion), drawn to a canvas.
//   node tools/video/grab6.js OUTDIR file.mp4:t1,t2,... [file2.mp4:t...]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'] });
  const p = await b.newPage();
  await p.goto('file://' + path.resolve(out));
  for (const spec of process.argv.slice(3)) {
    const i = spec.lastIndexOf(':'); const file = path.resolve(spec.slice(0, i)); const ts = spec.slice(i + 1).split(',').map(Number);
    const tag = path.basename(file, '.mp4');
    for (const t of ts) {
      const data = await p.evaluate(async ([src, t]) => {
        const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = src;
        await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error('video error ' + (v.error && v.error.code))); });
        await new Promise((r) => { v.onseeked = r; v.currentTime = t; });
        const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
        c.getContext('2d', { colorSpace: 'srgb' }).drawImage(v, 0, 0);
        return c.toDataURL('image/png');
      }, ['file://' + file, t]);
      const f = path.join(out, tag + '@' + t.toFixed(2) + '.png');
      fs.writeFileSync(f, Buffer.from(data.split(',')[1], 'base64')); console.log(f);
    }
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
