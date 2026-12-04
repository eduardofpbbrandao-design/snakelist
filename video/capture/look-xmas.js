// Look-around: Christmas 2026 - the banner, the Cabin tab, the Advent Calendar, Achievements, Plus (real time).
const L = require('./lib');
const W = '/tmp/claude-0/s/567477170536/scratchpad/video/work/';
(async () => {
  const b = await L.launch();
  const p = await L.openPage(b, { demo: true, clock: false });
  await L.go(p, 'index.html', 'load');
  await p.waitForFunction(() => window.__introDone && document.querySelectorAll('#grid .card').length > 8, null, { timeout: 120000 });
  await p.waitForTimeout(3000);
  const shot = async (n) => { await p.waitForTimeout(3500); await p.screenshot({ path: W + 'x-' + n + '.png', timeout: 120000 }); console.log('shot', n); };
  const steps = (process.env.STEPS || 'cabin,advent,ach,plus').split(',');
  for (const s of steps) {
    try {
      if (s === 'cabin') { await p.evaluate(() => { const t = document.getElementById('tab-cabin') || [...document.querySelectorAll('[role=tab], .tab, button')].find((e) => /Christmas Cabin/.test(e.textContent)); t.click(); t.scrollIntoView({ block: 'start' }); }); await shot('cabin'); await p.evaluate(() => scrollBy(0, 500)); await shot('cabin2'); }
      if (s === 'advent') { await p.evaluate(() => { document.querySelectorAll('.sl-ev-dlg').forEach((d) => d.close && d.close()); window.SL_EVENTS.advent.open(); }); await shot('advent'); console.log((await p.evaluate(() => (document.querySelector('#sl-ev-adv') || document.body).innerText)).slice(0, 600)); }
      if (s === 'ach') { await p.evaluate(() => { document.querySelectorAll('.sl-ev-dlg, dialog[open]').forEach((d) => d.close && d.close()); const t = document.getElementById('tab-guide'); t.click(); t.scrollIntoView(); const a = [...document.querySelectorAll('button')].find((e) => /^\s*Achievements\s*$/.test(e.textContent)); a.click(); }); await shot('ach'); }
      if (s === 'plus') { await p.evaluate(() => { document.querySelectorAll('.sl-ev-dlg, dialog[open]').forEach((d) => d.close && d.close()); window.SL_EVENTS.subscribe.open(); }); await shot('plus'); console.log((await p.evaluate(() => (document.getElementById('sl-ev-sub') || document.body).innerText)).slice(0, 900)); }
    } catch (e) { console.log(s, 'failed', e.message.slice(0, 200)); }
  }
  await b.close();
})();
