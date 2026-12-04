// Measures what each captured frame costs (virtual clock, animation step, screenshot).
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.openPage(b, { fresh: !!process.env.FRESH });
  await L.go(p, process.env.URL || 'index.html', 'domcontentloaded');
  if (!process.env.FRESH) await p.waitForTimeout(5000);
  if (process.env.SCROLL) await p.evaluate((y) => scrollTo(0, y), +process.env.SCROLL), await p.waitForTimeout(1500);
  await p.clock.pauseAt(await p.evaluate(() => Date.now() + 1500));
  const cdp = await p.ctx.newCDPSession(p);
  const tm = { run: 0, vt: 0, shot: 0, cdp: 0 };
  for (let i = 0; i < 8; i++) {
    let t = Date.now(); await p.clock.runFor(L.DT); tm.run += Date.now() - t;
    t = Date.now(); const n = await p.evaluate((dt) => window.__vtStep(dt), L.DT); tm.vt += Date.now() - t;
    t = Date.now(); await p.screenshot({ type: 'jpeg', quality: 93 }); tm.shot += Date.now() - t;
    t = Date.now(); await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 }); tm.cdp += Date.now() - t;
    if (i === 0) console.log('animations', n, await p.evaluate(() => document.getAnimations().length));
  }
  console.log(JSON.stringify(tm));
  await b.close();
})();
