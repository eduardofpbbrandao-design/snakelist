// time spent in SnakeList's own pagehide + beforeunload handlers when leaving the page (refresh), median of 3
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' } });
  const out = {};
  for (const U of process.argv.slice(2)) {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 860 } }); const p = await ctx.newPage();
    await p.addInitScript(() => {
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); for (const k of ['sl-intro-seen','sl-tour-done','sl-tour-seen','sl-news-off','sl-level-seen','sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027']) localStorage.setItem(k,'1'); localStorage.setItem('sl-consent','essential'); }
      const rec = (k) => { const o = JSON.parse(sessionStorage.getItem('__ul') || '{}'); o[k] = performance.now(); sessionStorage.setItem('__ul', JSON.stringify(o)); };
      addEventListener('beforeunload', () => rec('bu0')); addEventListener('pagehide', () => rec('ph0'));
      addEventListener('load', () => { addEventListener('beforeunload', () => rec('bu1')); addEventListener('pagehide', () => rec('ph1')); });
    });
    const rs = [];
    await p.goto(U); await p.waitForFunction(() => window.__introDone && document.readyState === 'complete' && document.querySelector('#grid .card'), null, { timeout: 180000 });
    for (let i = 0; i < 3; i++) {
      await p.waitForTimeout(3000);
      await p.evaluate(() => sessionStorage.removeItem('__ul'));
      await p.reload(); await p.waitForFunction(() => window.__introDone && document.readyState === 'complete' && document.querySelector('#grid .card'), null, { timeout: 180000 });
      const o = await p.evaluate(() => JSON.parse(sessionStorage.getItem('__ul') || '{}'));
      rs.push({ beforeunload: Math.round(o.bu1 - o.bu0), pagehide: Math.round(o.ph1 - o.ph0) });
    }
    out[U] = rs; console.log(U, JSON.stringify(rs));
    await ctx.close();
  }
  await b.close();
})();
