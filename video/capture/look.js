// Look-around helper: node look.js URL OUT.png [scrollY] [jsToRunFirst]
const L = require('./lib');
(async () => {
  const [url, out, sy, js] = process.argv.slice(2);
  const b = await L.launch();
  const p = await L.openPage(b, { demo: true, clock: false });
  await L.go(p, url, 'load');
  await p.waitForTimeout(4000);
  if (js) { console.log(await p.evaluate(js)); await p.waitForTimeout(3000); }
  if (sy) await p.evaluate((y) => scrollTo(0, y), +sy), await p.waitForTimeout(1500);
  await p.screenshot({ path: out });
  await b.close();
})();
