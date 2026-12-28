const { chromium } = require('playwright');
const BASE = (process.env.BASE || "http://127.0.0.1:8990") + "/";
(async () => {
  const b = await chromium.launch(); let fails = 0;
  for (const [w,h] of [[1366,900],[390,844]]) {
    const phone = w < 600;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
    await p.addInitScript(() => { for (const k of ['sl-intro-seen','sl-tour-done','sl-tour-seen','sl-news-off','sl-level-seen','sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027']) localStorage.setItem(k,'1'); localStorage.setItem('sl-consent','essential'); });
    const open = () => p.evaluate(() => { const P = document.getElementById('sl-plus-page'); return !!P && !P.hidden; });
    const chk = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + w + ': ' + m); if (!c) fails++; };
    await p.goto(BASE + 'index.html#plus', { waitUntil: 'load' }); await p.waitForTimeout(5000);
    chk(await open(), 'a link to #plus opens the Plus page');
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(5000);
    chk(!(await open()), 'refreshing does NOT open Plus');
    chk(!/#plus/.test(p.url()), 'the address no longer has #plus after refresh (' + p.url().replace(BASE,'') + ')');
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(4000);
    chk(!(await open()), 'a second refresh does not open Plus either');
    await p.evaluate(() => window.SL_PLUS.open()); await p.waitForTimeout(800);
    chk(await open(), 'the Plus button still opens Plus');
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(5000);
    chk(!(await open()), 'refresh while Plus is open lands on the normal page');
    chk(errs.length === 0, 'no page errors ' + errs.slice(0,2).join(' | '));
    await ctx.close();
  }
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
