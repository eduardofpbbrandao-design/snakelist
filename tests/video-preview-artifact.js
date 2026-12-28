// Tests the PRIVATE video preview control of the claude.ai testing copy (tools/build_artifact.py --video-preview).
// Build into <dir>, serve it (u8serve.py <port> <dir>), then: node tests/video-preview-artifact.js http://127.0.0.1:<port>/ <screenshot dir> [1 = expect the control | 0 = build without the option] [prefix]
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const [base, ev, expect = '1', prefix = 'after'] = process.argv.slice(2);
const SKIP = ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
async function run(b, name, ctxOpts, fresh) {
  const ctx = await b.newContext(ctxOpts);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  // the claude.ai publish wraps the page in a document skeleton with a viewport meta; do the same here
  await p.route(/\/index\.html$/, async (r) => { const res = await r.fetch(); const body = await res.text(); await r.fulfill({ response: res, body: '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + body }); });
  if (!fresh) await p.addInitScript((keys) => { keys.forEach((k) => localStorage.setItem(k, '1')); localStorage.setItem('sl-consent', 'essential'); }, SKIP);
  await p.goto(base + 'index.html', { waitUntil: 'domcontentloaded', timeout: 180000 });
  if (fresh) {
    // first visit: the normal opening must still come, and the video must not autoplay
    await p.waitForTimeout(2500);
    const st = await p.evaluate(() => ({ intro: !!document.querySelector('#intro, .intro, #sl-intro'), vpOpen: !!document.querySelector('.sl-vp-back:not([hidden])'), playing: [...document.querySelectorAll('video')].filter((v) => !v.paused).map((v) => v.className) }));
    ok(!st.vpOpen && !st.playing.some((c) => /sl-vp/.test(c)), name + ' fresh visit: video preview not open, nothing of it playing ' + JSON.stringify(st));
    await p.screenshot({ path: ev + '/' + prefix + '-' + name + '-first-visit.jpg', type: 'jpeg', quality: 78 });
    await ctx.close(); return;
  }
  await p.waitForFunction(() => window.__introDone && document.querySelectorAll('#grid .card').length > 8, null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  const pill = await p.$('#sl-vp-pill');
  if (expect === '0') {
    ok(!pill && !(await p.$('.sl-vp-back')), name + ': no video control without --video-preview');
    await p.screenshot({ path: ev + '/' + prefix + '-' + name + '-home.jpg', type: 'jpeg', quality: 78 });
    ok(errs.length === 0, name + ' console errors: ' + JSON.stringify(errs.slice(0, 5)));
    await ctx.close(); return;
  }
  ok(!!pill && (await pill.isVisible()), name + ': pill visible');
  const txt = pill ? (await pill.innerText()) : '';
  ok(/Opening video preview/.test(txt) && /private/i.test(txt), name + ': pill label "' + txt.replace(/\s+/g, ' ') + '"');
  const bb = await p.evaluate(() => { const r = document.getElementById('sl-vp-pill').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, vw: innerWidth, vh: innerHeight }; });
  ok(bb.x >= 0 && bb.x + bb.width <= bb.vw && bb.y + bb.height <= bb.vh, name + ': pill inside the viewport ' + JSON.stringify(bb));
  const credit = await p.evaluate(() => { const a = document.getElementById('sl-vp-pill').getBoundingClientRect(), c = document.querySelector('.hero-sp'); if (!c) return 'no credit'; const b = c.getBoundingClientRect(); return (a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top) ? 'clear' : 'OVERLAP'; });
  ok(credit !== 'OVERLAP', name + ': pill does not cover the hero photo credit (' + credit + ')');
  // what the pill covers
  const under = await p.evaluate(([x, y]) => { const pl = document.getElementById('sl-vp-pill'); pl.style.visibility = 'hidden'; const e = document.elementFromPoint(x, y); pl.style.visibility = ''; return e ? e.tagName + '.' + String(e.className).slice(0, 60) : null; }, [bb.x + bb.width / 2, bb.y + bb.height / 2]);
  console.log('  under the pill (centre): ' + under);
  await p.screenshot({ path: ev + '/' + prefix + '-' + name + '-control.jpg', type: 'jpeg', quality: 78 });
  // video element shouldn't exist / load before opening
  ok(!(await p.$('.sl-vp-v')), name + ': no video element before the control is clicked');
  await pill.click();
  await p.waitForFunction(() => { const b = document.querySelector('.sl-vp-back'); return b && !b.hidden; }, null, { timeout: 30000 });
  const label = await p.innerText('.sl-vp-box');
  ok(/Private preview\s*[—-]\s*not published/.test(label), name + ': modal says "Private preview — not published"');
  const meta = await p.waitForFunction(() => { const v = document.querySelector('.sl-vp-v'); return v && v.readyState >= 1 ? { d: v.duration, w: v.videoWidth, h: v.videoHeight, src: v.currentSrc.slice(0, 80), poster: v.poster.slice(-40) } : null; }, null, { timeout: 90000 }).then((h) => h.jsonValue()).catch(() => null);
  ok(!!meta && meta.d > 60 && meta.w > 0, name + ': metadata loaded ' + JSON.stringify(meta));
  const auto = await p.evaluate(() => document.querySelector('.sl-vp-v').paused);
  ok(auto, name + ': not autoplaying after opening');
  await p.waitForTimeout(800);
  await p.screenshot({ path: ev + '/' + prefix + '-' + name + '-player.jpg', type: 'jpeg', quality: 78 });
  // play (muted for the headless test) and check currentTime advances
  const t = await p.evaluate(async () => { const v = document.querySelector('.sl-vp-v'); v.muted = true; try { await v.play(); } catch (e) { return 'play failed: ' + e.message; } const t0 = v.currentTime; await new Promise((r) => setTimeout(r, 2500)); return [t0, v.currentTime, v.paused]; });
  ok(Array.isArray(t) && t[1] - t[0] > 1, name + ': playing, currentTime ' + JSON.stringify(t));
  // seek mid-way and look
  const sk = await p.evaluate(async () => { const v = document.querySelector('.sl-vp-v'); for (let i = 0; i < 20 && !/^blob:/.test(v.currentSrc) && v.seekable.length && v.seekable.end(0) < v.duration - 1; i++) await new Promise((r) => setTimeout(r, 500)); v.currentTime = 30; await new Promise((r) => setTimeout(r, 2000)); return { t: v.currentTime, src: v.currentSrc.slice(0, 12), seek: v.seekable.length ? v.seekable.end(0) : 0 }; });
  ok(sk.t >= 29.5, name + ': seeking to 0:30 works ' + JSON.stringify(sk));
  await p.screenshot({ path: ev + '/' + prefix + '-' + name + '-playing.jpg', type: 'jpeg', quality: 78 });
  // close button
  await p.click('.sl-vp-x');
  const closed = await p.evaluate(() => ({ hidden: document.querySelector('.sl-vp-back').hidden, paused: document.querySelector('.sl-vp-v').paused, pill: !document.getElementById('sl-vp-pill').hidden, lock: document.documentElement.classList.contains('sl-vp-on') }));
  ok(closed.hidden && closed.paused && closed.pill && !closed.lock, name + ': close works ' + JSON.stringify(closed));
  // Escape closes too
  await pill.click(); await p.keyboard.press('Escape');
  ok(await p.evaluate(() => document.querySelector('.sl-vp-back').hidden), name + ': Escape closes');
  // the Previews panel row
  const prevBtn = await p.$('#sl-art-prev');
  if (prevBtn && await prevBtn.isVisible()) {
    const st = await p.evaluate(() => { const hm = document.querySelector('.hero-media'), r = hm && hm.parentElement.getBoundingClientRect(); return { scrollY, heroBottom: r && Math.round(r.bottom), heroH: r && Math.round(r.height), vh: innerHeight, pill: getComputedStyle(document.getElementById('sl-vp-pill')).visibility }; });
    console.log('  before the Previews panel: ' + JSON.stringify(st));
    ok(st.heroH > 0 && st.heroBottom > st.vh * 0.55 ? st.pill === 'visible' : st.pill === 'hidden', name + ': pill shown only while the hero is on screen');
    await prevBtn.scrollIntoViewIfNeeded(); await prevBtn.click(); await p.waitForTimeout(600);
    if (await p.evaluate(() => { const q = document.querySelector('.sl-art-prev-pop'); return !q || q.hidden; })) { await prevBtn.click(); await p.waitForTimeout(600); }
    ok(await p.evaluate(() => { const q = document.querySelector('.sl-art-prev-pop'); return !!q && !q.hidden; }), name + ': Previews panel open for the screenshot');
    const row = await p.$('.sl-vp-row .sl-vp-play');
    ok(!!row, name + ': row in the Previews panel');
    console.log('  Previews panel at ' + JSON.stringify(await p.evaluate(() => { const r = document.querySelector('.sl-art-prev-pop').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), scrollY }; })));
    await (await p.$('.sl-art-prev-pop')).screenshot({ path: ev + '/' + prefix + '-' + name + '-previews-panel.jpg', type: 'jpeg', quality: 78 });
    if (row) { await row.click(); ok(await p.evaluate(() => !document.querySelector('.sl-vp-back').hidden), name + ': Previews row opens the player'); await p.click('.sl-vp-x'); }
  } else console.log('  (Previews button not visible at this width)');
  // scrolled down to the checklist: the pill over the page
  await p.evaluate(() => { const g = document.getElementById('grid'); if (g) window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 200); });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: ev + '/' + prefix + '-' + name + '-control-scrolled.jpg', type: 'jpeg', quality: 78 });
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('sl-vp-pill')).visibility === 'hidden'), name + ': pill steps aside once scrolled to the checklist');
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800);
  // back at the top: SnakeList folds the hero away once you've scrolled past it, so the pill shows only if the hero is back
  const top = await p.evaluate(() => { const hm = document.querySelector('.hero-media'), r = hm && hm.parentElement.getBoundingClientRect(); return { hero: !!r && r.height > 0 && r.bottom > innerHeight * 0.55, pill: getComputedStyle(document.getElementById('sl-vp-pill')).visibility }; });
  ok(top.hero ? top.pill === 'visible' : top.pill === 'hidden', name + ': back at the top, pill follows the hero ' + JSON.stringify(top));
  await p.screenshot({ path: ev + '/' + prefix + '-' + name + '-top-after-scroll.jpg', type: 'jpeg', quality: 78 });
  ok(errs.filter((e) => !/Failed to load resource|ERR_|net::/.test(e)).length === 0, name + ' page errors: ' + JSON.stringify(errs.slice(0, 6)));
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, 'desktop', { viewport: { width: 1366, height: 900 } });
  await run(b, 'phone390', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  if (expect === '1') await run(b, 'desktop', { viewport: { width: 1366, height: 900 } }, true);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
