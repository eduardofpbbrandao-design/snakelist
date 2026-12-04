// Look-around: species pages' "Explore in 3D" viewer.  node look-3d.js slug [slug...]
const L = require('./lib');
const W = '/tmp/claude-0/s/567477170536/scratchpad/video/work/';
(async () => {
  const b = await L.launch();
  for (const slug of process.argv.slice(2)) {
    const p = await L.openPage(b, { demo: true, clock: false });
    await L.go(p, 'species/' + slug + '.html', 'load');
    await p.waitForTimeout(2500);
    await p.click('.sp-realbtn').catch((e) => console.log('no 3d button', slug)); console.log('clicked');
    await p.waitForFunction(() => window.__sp3d && (!document.querySelector('.sp3d-busy') || document.querySelector('.sp3d-busy').hidden), null, { timeout: 120000 }).catch(() => console.log('timeout', slug));
    await p.waitForTimeout(3000);
    console.log('shooting'); await p.screenshot({ path: W + '3d-' + slug.slice(0, 20) + '.png', timeout: 120000 });
    console.log(slug, JSON.stringify(await p.evaluate(() => window.__sp3d && window.__sp3d.controls && window.__sp3d.controls.st)));
    await p.ctx.close();
  }
  await b.close();
})();
