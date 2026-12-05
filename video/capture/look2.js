// Look-around (v2): node look2.js NAME URL [seedJSON] [js] [scrollY] - a real-time screenshot to $LOOKDIR/NAME.png
const L = require('./lib');
(async () => {
  const [name, url, seed, js, sy] = process.argv.slice(2);
  const b = await L.launch();
  const p = await L.openPage(b, { demo: true, clock: false, seed: seed ? JSON.parse(seed) : {} });
  await L.go(p, url, 'load');
  await p.waitForFunction(() => window.__introDone, null, { timeout: 120000 }).catch(() => console.log('no introDone'));
  await p.waitForTimeout(5000);
  if (js) { console.log(String(await p.evaluate(js)).slice(0, 600)); await p.waitForTimeout(+(process.env.WAIT || 3000)); }
  if (sy) await p.evaluate((y) => scrollTo(0, y), +sy), await p.waitForTimeout(1500);
  await p.screenshot({ path: (process.env.LOOKDIR || '/tmp/claude-0/s/567477170536/scratchpad/video2/look/') + name + '.png' });
  await b.close();
})();
