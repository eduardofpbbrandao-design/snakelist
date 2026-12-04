// Scene: a species page (Green Mamba) - photo with credit, key facts, then down to its distribution map.
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b, { url: 'species/green-mamba-dendroaspis-angusticeps.html', waitFor: () => document.readyState === 'complete', settle: 4000 });
  const rec = new L.Recorder('s03-species');
  await rec.hold(p, 1.6);
  const y = await L.topOf(p, '#distribution, [id*="distribution" i], h2', 0).catch(() => 1300);
  const target = await p.evaluate(() => { const h = [...document.querySelectorAll('h2,h3')].find((e) => /^\s*Distribution/.test(e.textContent)); return h ? h.getBoundingClientRect().top + scrollY - 40 : 1300; });
  await L.scrollTo(p, rec, target, 2.6);
  await rec.hold(p, 1.8);
  console.log('s03 frames', rec.n, y);
  await b.close();
})();
