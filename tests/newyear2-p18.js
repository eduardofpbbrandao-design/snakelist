// newyear2-p18 (18 Dec 2026) - the New Year preview: a full-screen midnight scene on a SIMULATED clock
// (events/ny-studio.js + ny-studio.css, opened by events/newyear.js) and the live New Year look (events/ny-live.css).
// Checks:
//  - nothing of the preview is fetched until it is opened; the card's "New Year preview" button opens it
//  - six scene buttons (Countdown 31 Dec 23:58, Last 10 seconds, Midnight, Fireworks, Greeting, Back to normal 2 Jan)
//    jump the simulated clock; each shows its own state; the countdown is right for midnight in Lisbon
//  - the clock runs on by itself: from the last ten seconds into midnight (HAPPY NEW YEAR), the fireworks, the greeting
//  - particles capped (320 desktop / 160 phone); the loop stops when it closes
//  - SAFE: localStorage is byte-for-byte the same before and after using every scene (no rewards, records, claims)
//  - Escape closes it, focus and scroll come back; ?ny-preview=<scene> and Settings > Previews open it
//  - reduced motion: still frames, no rockets flying; phones 320/360/390 + tablet 768 + landscape 844x390: no
//    horizontal overflow, every scene button on screen and at least 44 px tall
//  - New York: the line under the countdown says what Lisbon's midnight is on the viewer's own clock
//  - the live look: on 31 Dec the countdown box gets html.sl-nyl-eve (New Year digits), gone after midnight
//  - no page errors
// Run (about 12 minutes on a busy 4-core machine): python3 build-site.py, then  node tests/newyear2-p18.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://snakelist.test/';
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const allErrs = [];
const PART = process.env.PART || '';   // PART=1,6 node tests/newyear2-p18.js runs only those parts

async function open(b, o) {
  const mob = o.vp && o.vp.width < 600;
  const ctx = await b.newContext({ viewport: o.vp || { width: 1366, height: 768 }, isMobile: !!mob, hasTouch: !!mob, timezoneId: o.tz || 'Europe/Lisbon', deviceScaleFactor: 1,
    reducedMotion: o.reduce ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); p.errs = []; p.fetched = [];
  p.on('pageerror', (e) => { p.errs.push(e.message); allErrs.push((o.name || '') + ': ' + e.message); }); p.on('dialog', (d) => d.dismiss());
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) return r.abort();
    if (u.searchParams.has('sl-time') || r.request().method() === 'HEAD') { let t; try { t = await p.evaluate(() => Date.now()); } catch (e) { t = Date.now(); } return r.fulfill({ status: 200, headers: { Date: new Date(t).toUTCString(), 'Cache-Control': 'no-store' }, body: '' }); }
    p.fetched.push(u.pathname);
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  await p.addInitScript((a) => {
    if (sessionStorage.getItem('t-init')) return; sessionStorage.setItem('t-init', '1');
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential'); if (a.ny) localStorage.setItem('sl-art-preview-newyear', '1');
  }, { ny: o.ny !== false });
  await p.clock.install({ time: new Date(o.time || '2026-12-29T18:00:00Z') });
  await p.goto(HOST + 'index.html' + (o.q != null ? o.q : '?preview=events'), { waitUntil: 'load', timeout: 120000 });
  try { await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 60000 }); } catch (e) {}
  await p.clock.runFor(o.run || 2500);
  return { ctx, p };
}
const st = (p) => p.evaluate(() => {
  const r = document.getElementById('sl-nys'), S = window.SL_NY_STUDIO; if (!r || !S) return null;
  const vis = (q) => { const e = r.querySelector(q); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; };
  return { phase: S.phase(), scene: S.scene(), stats: S.stats(), sim: S.simNow(),
    pressed: [...r.querySelectorAll('[data-sc][aria-pressed="true"]')].map((b) => b.dataset.sc),
    cd: [...r.querySelectorAll('.nys-cd b')].map((b) => b.textContent).join(':'), k: r.querySelector('[data-k]').textContent,
    now: (r.querySelector('[data-now]') || {}).textContent || '', where: r.querySelector('[data-where]').textContent,
    ten: r.querySelector('.nys-clock .tn').textContent, cdVis: vis('.nys-cd'), hny: vis('.nys-hny'), card: vis('[data-card]'), normal: vis('[data-normal]') };
});
const click = (p, sc) => p.evaluate((s) => document.querySelector('#sl-nys [data-sc="' + s + '"]').click(), sc);
const storage = (p) => p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]])); });

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  try {
    /* ---------------- 1. desktop: opening, scenes, the clock running on, safety ---------------- */
    if (!PART || PART.split(',').includes('1'))
    {
      const { ctx, p } = await open(b, { name: 'desktop' });
      ok(!p.fetched.some((u) => /ny-studio/.test(u)), 'nothing of the New Year preview is fetched before it is opened');
      const btn = await p.evaluate(() => { const x = document.querySelector('.sl-ny-card [data-ny="play"]'); return x ? x.textContent.trim() : null; });
      ok(btn === 'New Year preview', 'the New Year card has a "New Year preview" button (' + btn + ')');
      // (the cover photo glides the page on its own just after it loads - let it settle first)
      await p.clock.runFor(4000); await p.evaluate(() => window.scrollTo(0, 1400)); await p.clock.runFor(3000);
      const y0 = await p.evaluate(() => scrollY);
      const before = await storage(p);
      await p.evaluate(() => document.querySelector('.sl-ny-card [data-ny="play"]').click());
      await p.waitForFunction(() => window.SL_NY_STUDIO && SL_NY_STUDIO.isOpen(), null, { timeout: 30000 });
      await p.clock.runFor(600);
      ok(p.fetched.some((u) => /events\/ny-studio\.js/.test(u)) && p.fetched.some((u) => /events\/ny-studio\.css/.test(u)), '... its two files are fetched only now');
      const d0 = await p.evaluate(() => { const r = document.getElementById('sl-nys'); return { role: r.getAttribute('role'), modal: r.getAttribute('aria-modal'), btns: [...r.querySelectorAll('[data-sc]')].map((x) => x.dataset.sc), title: !!r.querySelector('[title]'), logo: !!r.querySelector('.nys-logo svg.snake-s'), yr: (r.querySelector('.nys-yr') || {}).textContent }; });
      ok(d0.role === 'dialog' && d0.modal === 'true', 'it is a modal dialog');
      ok(d0.btns.join() === 'countdown,ten,midnight,fireworks,greeting,normal', 'six scene buttons: ' + d0.btns.join());
      ok(!d0.title, 'no hover title tooltips');
      ok(d0.logo && d0.yr === '2027', 'the SnakeList logo (the snake mark) with the 2027 accent');
      let s = await st(p);
      ok(s.phase === 'countdown' && s.pressed.join() === 'countdown', 'opens on the Countdown scene');
      ok(/^00:(02:00|01:5\d)$/.test(s.cd), 'countdown at 31 Dec 23:58:00 reads 00:02:00 / 00:01:5x (' + s.cd + ')');
      ok(/31 Dec 2026/.test(s.now) && /23:58:0\d/.test(s.now) && /Lisbon/.test(s.now), 'the simulated time is shown in Lisbon (' + s.now + ')');
      ok(/00:00 GMT on Friday 1 January 2027/.test(s.where) && !/your clock/.test(s.where), 'in Lisbon the line just says midnight is 00:00 GMT (' + s.where + ')');
      ok(Math.abs(s.sim - (Date.UTC(2027, 0, 1) - 120000)) < 2000, 'the simulated clock is 2 minutes before 2027-01-01T00:00:00Z');
      ok(s.stats.particles === 0 && s.stats.looping, 'no fireworks before midnight, the scene is animating');
      // last ten seconds, then on by itself into midnight
      await click(p, 'ten'); await p.clock.runFor(1500); s = await st(p);
      ok(s.phase === 'ten' && /^(9|8)$/.test(s.ten) && !s.cdVis && /Ten seconds/.test(s.k), 'Last 10 seconds: the clock face counts (' + s.ten + '), "' + s.k + '"');
      await p.clock.runFor(9500); s = await st(p);
      ok(s.phase === 'midnight' && s.hny && s.pressed.join() === 'midnight', 'the clock runs on into midnight by itself: Happy New Year (' + s.phase + ')');
      await p.clock.runFor(1500); s = await st(p);
      ok(s.stats.particles > 0 && s.stats.particles <= 320 && s.stats.confetti > 0, 'midnight: fireworks (' + s.stats.particles + ' particles, cap 320) and confetti (' + s.stats.confetti + ')');
      await p.clock.runFor(6000); s = await st(p);
      ok(s.phase === 'fireworks' && s.hny, '... then the fireworks scene');
      await p.clock.runFor(16000); s = await st(p);
      ok(s.phase === 'greeting' && s.card && !s.hny, '... then the greeting card');
      ok(s.stats.peak <= 320, 'particles never above the cap (peak ' + s.stats.peak + ')');
      // each button
      for (const [sc, ph] of [['midnight', 'midnight'], ['fireworks', 'fireworks'], ['greeting', 'greeting'], ['normal', 'normal'], ['countdown', 'countdown']]) {
        await click(p, sc); await p.clock.runFor(sc === 'midnight' ? 1700 : 600); s = await st(p);
        ok(s.phase === ph && s.pressed.join() === sc, 'button ' + sc + ' -> ' + s.phase);
      }
      await click(p, 'normal'); await p.clock.runFor(600); s = await st(p);
      ok(s.normal && /2 Jan 2027/.test(s.now) && s.stats.particles === 0, 'Back to normal: 2 January 2027, the everyday note, no fireworks');
      const btnN = await p.evaluate(() => { const r = document.querySelector('#sl-nys [data-sc="normal"]').getBoundingClientRect(); return r.height; });
      ok(btnN >= 44, 'scene buttons are at least 44 px tall (' + btnN + ')');
      const yIn = await p.evaluate(() => scrollY);
      await p.keyboard.press('Escape'); await p.clock.runFor(800);
      console.log('   (scroll: ' + y0 + ' before opening, ' + yIn + ' while open)');
      const closed = await p.evaluate(() => ({ open: SL_NY_STUDIO.isOpen(), el: !!document.getElementById('sl-nys'), cls: document.documentElement.classList.contains('sl-nys-open'), y: scrollY, looping: SL_NY_STUDIO.stats().looping }));
      ok(!closed.open && !closed.el && !closed.cls && !closed.looping, 'Escape closes it: removed, the loop stopped ' + JSON.stringify(closed));
      ok(Math.abs(closed.y - y0) <= 2, 'the page is back at the same scroll position (' + y0 + ' -> ' + closed.y + ')');
      const after = await storage(p);
      const A = new Map(JSON.parse(before)), B = new Map(JSON.parse(after));
      // (sl-seen-ver is the page's own "what's new" version marker, written by the page a few seconds after it loads)
      A.delete('sl-seen-ver'); B.delete('sl-seen-ver');
      const diff = [...new Set([...A.keys(), ...B.keys()])].filter((k) => A.get(k) !== B.get(k));
      console.log('   (localStorage keys that changed while the preview was open: ' + (diff.map((k) => k + ' ' + String(A.get(k)).slice(0, 60) + ' -> ' + String(B.get(k)).slice(0, 60)).join(' | ') || 'none') + ')');
      ok(!diff.length, 'localStorage is exactly the same before and after every scene (nothing recorded, awarded or claimed)');
      const nyKeys = await p.evaluate(() => ['sl-ny-midnight-seen:2027', 'sl-ny-fx-seen:2027'].map((k) => localStorage.getItem(k)));
      ok(nyKeys.every((v) => v === null), 'the real midnight keys are untouched');
      ok(!p.errs.length, 'no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }
    /* ---------------- 2. ?ny-preview=midnight and Settings > Previews ---------------- */
    if (!PART || PART.split(',').includes('2'))
    {
      const { ctx, p } = await open(b, { name: 'url', q: '?preview=events&ny-preview=fireworks' });
      await p.clock.runFor(1500);
      try { await p.waitForFunction(() => window.SL_NY_STUDIO && SL_NY_STUDIO.isOpen(), null, { timeout: 20000 }); } catch (e) {}
      const s = await st(p);
      ok(s && s.phase === 'fireworks', '?ny-preview=fireworks opens the preview on the Fireworks scene (' + (s && s.phase) + ')');
      await p.evaluate(() => SL_NY_STUDIO.close()); await p.clock.runFor(600);
      const set = await p.evaluate(() => {
        const box = document.createElement('div'); document.body.appendChild(box);
        const sec = window.SL_PREVIEWS_SETTINGS_RENDER && SL_PREVIEWS_SETTINGS_RENDER(box);
        const bt = sec && sec.querySelector('[data-pv-try="newyear"]'); const t = bt ? bt.textContent : null; if (bt) bt.click(); return t;
      });
      await p.clock.runFor(800);
      ok(set === 'Open the New Year preview' && await p.evaluate(() => SL_NY_STUDIO.isOpen()), 'Settings > Previews: "Open the New Year preview" opens it (' + set + ')');
      ok(!p.errs.length, 'no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }
    /* ---------------- 3. New York: the viewer's own clock ---------------- */
    if (!PART || PART.split(',').includes('3'))
    {
      const { ctx, p } = await open(b, { name: 'ny', tz: 'America/New_York' });
      await p.evaluate(() => SL_EVENTS.newYear.openStudio('countdown'));
      await p.waitForFunction(() => window.SL_NY_STUDIO && SL_NY_STUDIO.isOpen(), null, { timeout: 30000 }); await p.clock.runFor(600);
      const s = await st(p);
      ok(/19:00 on your clock \(New York\)/.test(s.where) && /23:58/.test(s.now), 'in New York: Lisbon\'s midnight is 19:00 on your clock (' + s.where + ')');
      await ctx.close();
    }
    /* ---------------- 4. reduced motion ---------------- */
    if (!PART || PART.split(',').includes('4'))
    {
      const { ctx, p } = await open(b, { name: 'reduce', reduce: true });
      await p.evaluate(() => SL_EVENTS.newYear.openStudio('fireworks'));
      await p.waitForFunction(() => window.SL_NY_STUDIO && SL_NY_STUDIO.isOpen(), null, { timeout: 30000 }); await p.clock.runFor(1200);
      const a = await st(p); await p.clock.runFor(1500); const c = await st(p);
      const still = await p.evaluate(() => document.getElementById('sl-nys').classList.contains('nys-still'));
      ok(still && a.stats.rockets === 0 && c.stats.rockets === 0 && a.stats.particles === c.stats.particles, 'reduced motion: a still picture of the show (no rockets, nothing moving; ' + a.stats.particles + ' frozen sparks)');
      ok(a.phase === 'fireworks', 'reduced motion: the scenes still work');
      ok(!p.errs.length, 'no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }
    /* ---------------- 5. phones, tablet, landscape ---------------- */
    if (!PART || PART.split(',').includes('5'))
    for (const vp of [{ width: 320, height: 568 }, { width: 360, height: 740 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 844, height: 390 }]) {
      const { ctx, p } = await open(b, { name: vp.width + 'x' + vp.height, vp });
      await p.evaluate(() => SL_EVENTS.newYear.openStudio('countdown'));
      await p.waitForFunction(() => window.SL_NY_STUDIO && SL_NY_STUDIO.isOpen(), null, { timeout: 30000 });
      let bad = [];
      for (const sc of ['countdown', 'ten', 'midnight', 'fireworks', 'greeting', 'normal']) {
        await click(p, sc); await p.clock.runFor(sc === 'midnight' ? 2500 : 900);
        const m = await p.evaluate(() => {
          const r = document.getElementById('sl-nys'), W = innerWidth, H = innerHeight;
          const btns = [...r.querySelectorAll('[data-sc], .nys-x')].map((x) => x.getBoundingClientRect());
          const overflowX = r.scrollWidth > r.clientWidth + 1 || document.documentElement.scrollWidth > W + 1;
          const off = btns.filter((q) => q.left < 0 || q.right > W + .5 || q.top < 0 || q.bottom > H + .5 || q.height < 43.5).length;
          // the stage must not run under the bar
          const st = r.querySelector('.nys-stage').getBoundingClientRect(), bar = r.querySelector('.nys-bar').getBoundingClientRect();
          return { overflowX, off, under: st.bottom > bar.top + 1, phone: SL_NY_STUDIO.stats().phone, cap: SL_NY_STUDIO.stats().cap, peak: SL_NY_STUDIO.stats().peak };
        });
        if (m.overflowX || m.off || m.under) bad.push(sc + ' ' + JSON.stringify(m));
        if (sc === 'fireworks' && vp.width < 600) ok(m.phone && m.cap === 160 && m.peak <= 160, vp.width + ': phone cap 160 particles (peak ' + m.peak + ')');
      }
      ok(!bad.length, vp.width + 'x' + vp.height + ': every scene fits - no sideways scroll, buttons on screen and >= 44 px, stage above the bar' + (bad.length ? ' ' + bad.join(' ; ') : ''));
      ok(!p.errs.length, vp.width + ': no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
    }
    /* ---------------- 6. the live look on New Year's Eve (no preview) ---------------- */
    if (!PART || PART.split(',').includes('6'))
    {
      const { ctx, p } = await open(b, { name: 'eve', ny: false, q: '', time: '2026-12-31T20:00:00Z' });
      await p.clock.runFor(2000);
      const e = await p.evaluate(() => ({ eve: document.documentElement.classList.contains('sl-nyl-eve'), nyl: !!window.SL_NYL, css: !!document.getElementById('sl-nyl-css'),
        season: !!document.querySelector('#sl-ev-banner.sl-ev-t-newyear'),
        num: (() => { const n = document.querySelector('.sl-ev-pubwrap .sl-ev-clock .sl-ev-num'); return n ? getComputedStyle(n).fontFamily : ''; })() }));
      ok(e.nyl && e.eve, 'New Year\'s Eve (live, no preview): html.sl-nyl-eve is set ' + JSON.stringify(e));
      // (season-p24: since 26 Dec the box is the New Year countdown with its own gold Outfit digits; ny-live.css's eve face
      // is scoped away from it on purpose, so the two styles never mix)
      ok(e.season ? /Outfit/.test(e.num) : /Garamond/.test(e.num), 'the countdown box digits use the New Year face (' + e.num + (e.season ? ', season box' : '') + ')');
      ok(!p.fetched.some((u) => /ny-studio/.test(u)), 'the public page never fetches the preview');
      ok(!p.errs.length, 'no page errors (' + p.errs.join(' | ') + ')');
      await ctx.close();
      const o2 = await open(b, { name: 'jan1', ny: false, q: '', time: '2027-01-01T00:30:00Z' });
      await o2.p.clock.runFor(2000);
      const e2 = await o2.p.evaluate(() => ({ nyl: !!window.SL_NYL, eve: document.documentElement.classList.contains('sl-nyl-eve') }));
      ok(e2.nyl && !e2.eve, '... and not after midnight (1 Jan: New Year look on, Eve digits off) ' + JSON.stringify(e2));
      await o2.ctx.close();
    }
  } catch (e) { ok(false, 'test crashed: ' + (e && e.stack || e)); }
  await b.close();
  console.log('\n' + passes + ' PASS, ' + fails + ' FAIL');
})();
