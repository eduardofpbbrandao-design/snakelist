// Quick look-around: screenshots of the main tabs at 1920x1080 (used to plan the video's scenes).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const OUT = process.env.OUT || '/tmp/claude-0/s/567477170536/scratchpad/video/explore/';
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 150)));
  const ext = new Set(); p.on('request', (r) => { const u = new URL(r.url()); if (!/127\.0\.0\.1/.test(u.host)) ext.add(u.host); });
  await p.addInitScript(() => { ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027'].forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); });
  await p.goto('http://127.0.0.1:8968/index.html', { waitUntil: 'load', timeout: 120000 });
  await p.waitForTimeout(6000); await p.screenshot({ path: OUT + '01-home.png' });
  await p.mouse.wheel(0, 900); await p.waitForTimeout(2500); await p.screenshot({ path: OUT + '02-scroll.png' });
  await p.mouse.wheel(0, 900); await p.waitForTimeout(2500); await p.screenshot({ path: OUT + '03-scroll.png' });
  for (const t of ['map', 'sightings', 'quiz', 'cam', 'guide', 'wish', 'follow']) {
    try { await p.evaluate((t) => document.getElementById('tab-' + t).click(), t); await p.waitForTimeout(4000); await p.screenshot({ path: OUT + 'tab-' + t + '.png' }); } catch (e) { console.log(t, e.message.slice(0, 100)); }
  }
  console.log([...ext].join(' '));
  await b.close();
})();
