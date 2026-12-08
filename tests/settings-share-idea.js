// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/settings-share-idea.js [screenshot-dir]
// v6.11:
//  * Settings - the gear at the top replaces the light/dark and translate buttons. Its panel is the size of the
//    Achievements panel; every setting works at once and is remembered (localStorage): light/dark, "Open SnakeList in",
//    brightness for light and for dark, text size (with Default), full screen, language (the translate menu opens over the
//    panel), location sharing (needs an account), "Account to open with" (greyed out unless 2+ accounts), reduce motion,
//    sounds, What's new pop-ups, restart tutorial, reset.
//  * Share - the share button at the top opens a share sheet (link, Copy link, WhatsApp/Telegram/X/Facebook/Email, the
//    phone's own Share when there is one); "Share my sightings" makes a picture + text of your sightings.
//  * The "Have an idea? Send it to the developer." tip - after a few minutes of use (SL_IDEA_AFTER shortens it here), next to
//    Report, nothing dimmed, an x closes it for good; never over another pop-up.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };

async function open(b, o = {}) {
  const ctx = o.ctx || await b.newContext(o.phone ? { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 } });
  try { await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(/\/$/, '') }); } catch (e) {}
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.errs = errs;
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  if (!o.ctx) await p.addInitScript((idea) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-level-seen', 'sl-news-off'].forEach((k) => { if (localStorage.getItem(k) == null) localStorage.setItem(k, '1'); });
    if (localStorage.getItem('sl-consent') == null) localStorage.setItem('sl-consent', 'yes');
    if (idea) window.SL_IDEA_AFTER = idea;
  }, o.idea || 0);
  if (o.init) await p.addInitScript(o.init);
  await p.goto(BASE, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__introDone, null, { timeout: 90000 });
  await p.waitForTimeout(800);
  await p.click('#hero-cue').catch(() => {});
  await p.waitForFunction(() => window.__heroEntered || !document.querySelector('#sl-hero:not([hidden])'), null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(700);
  return p;
}
const vis = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && !e.closest('[hidden]'); }, sel);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });

  // ---------------- Settings ----------------
  let p = await open(b);
  ok(await vis(p, '#set-btn') && !(await vis(p, '#theme-btn')) && !(await vis(p, '#lang-btn')), 'the gear is at the top; the light/dark and translate buttons are not (they are in Settings)');
  // the Achievements panel's size, to compare
  await p.click('#sl-ach-btn'); await p.waitForTimeout(400);
  const achW = await p.evaluate(() => document.querySelector('#sl-achdlg .sl-achbox').getBoundingClientRect().width);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.click('#set-btn'); await p.waitForTimeout(400);
  ok(await vis(p, '#sl-settings .sl-achbox'), 'the gear opens Settings');
  const setW = await p.evaluate(() => document.querySelector('#sl-settings .sl-achbox').getBoundingClientRect().width);
  ok(Math.abs(setW - achW) < 2, 'Settings is the same width as Achievements (' + Math.round(setW) + ' / ' + Math.round(achW) + ' px)');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/test-settings.png' });
  await p.click('#ss-theme [data-v="dark"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-sl-theme') === 'dark' && localStorage.getItem('snakelist.theme') === 'dark'), 'Dark: SnakeList turns dark at once and remembers it');
  await p.evaluate(() => { const r = document.getElementById('ss-bd'); r.value = '70'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  ok(await p.evaluate(() => localStorage.getItem('sl-bright-dark') === '70' && Math.abs(parseFloat(getComputedStyle(document.documentElement, '::after').opacity) - 0.3) < 0.01), 'brightness in dark mode 70%: the screen dims by 30% at once');
  await p.click('#ss-theme [data-v="light"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement, '::after').opacity) === 0), 'light mode keeps its own brightness (100%)');
  // v6.28: Settings in tabs, with keyboard navigation
  ok(await p.evaluate(() => [...document.querySelectorAll('#sl-settings [role="tab"]')].map((t) => t.textContent).join('|') === 'Display|Language & Region|Account|Accessibility|Notifications|About & Help'), 'Settings has tabs: Display, Language & Region, Account, Accessibility, Notifications, About & Help');
  ok(await p.evaluate(() => document.getElementById('sst-display').getAttribute('aria-selected') === 'true' && !document.getElementById('ssp-display').hidden && document.getElementById('ssp-access').hidden), 'Display is shown first; the other sections are hidden');
  await p.focus('#sst-display'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.activeElement.id === 'sst-lang' && !document.getElementById('ssp-lang').hidden && document.getElementById('ssp-display').hidden), 'ArrowRight moves to the next tab and shows its section');
  await p.keyboard.press('End'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.activeElement.id === 'sst-about' && !document.getElementById('ssp-about').hidden), 'End goes to the last tab');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.activeElement.id === 'sst-display'), 'ArrowRight on the last tab wraps to the first');
  ok(await p.evaluate(() => !document.querySelector('#ss-open [data-v="device"]') && document.querySelectorAll('#ss-open button').length === 3), '"Open SnakeList in" has no "Follow device" (Last used, Light, Dark)');
  // R61: Text size is in Display now (a slider with five names); Large makes the words (not the whole page) bigger at once
  const fs0 = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#grid .card .card-name')).fontSize));
  await p.click('#sst-display'); await p.waitForTimeout(100);
  await p.click('#ss-text [data-v="115"]'); await p.waitForTimeout(200);
  ok(await p.evaluate((f) => document.documentElement.getAttribute('data-sl-ts') === '115' && Math.abs(parseFloat(getComputedStyle(document.querySelector('#grid .card .card-name')).fontSize) - f * 1.15) < 0.6, fs0), 'text size Large: the words grow at once');
  await p.click('#ss-text [data-v="100"]'); await p.waitForTimeout(100);
  ok(await p.evaluate((f) => !document.documentElement.hasAttribute('data-sl-ts') && !localStorage.getItem('sl-text-size') && parseFloat(getComputedStyle(document.querySelector('#grid .card .card-name')).fontSize) === f, fs0), 'Medium (the default) puts the text size back');
  await p.click('#sst-access'); await p.waitForTimeout(100);
  await p.click('#ss-calm'); await p.click('#sst-display'); await p.click('#ss-open [data-v="dark"]'); await p.click('#sst-notify'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => localStorage.getItem('sl-open-theme') === 'dark' && document.documentElement.classList.contains('sl-calm') && !!document.getElementById('ss-allupd-n') && !!document.getElementById('ss-allupd') && !document.getElementById('ss-news')), 'Open in Dark and reduce motion are remembered; no "What\'s new" pop-up switch (it never pops up), "All SnakeList updates" instead');
  ok(await p.evaluate(() => document.getElementById('ss-acct').disabled && document.getElementById('ss-acct').closest('.sl-srow').classList.contains('is-off')), 'Account to open with is greyed out with only one account');
  ok(await p.evaluate(() => document.getElementById('ss-loc').disabled), 'Share my location needs an account (signed out: off)');
  // the language menu opens over the panel
  await p.click('#sst-lang'); await p.click('#ss-lang'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const m = document.querySelector('.lang-menu'); if (!m || m.hidden) return false; const r = m.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + 20); return m.contains(top); }), 'Language opens the language list on top of Settings');
  ok(await p.evaluate(() => { const r = document.querySelector('.lang-menu').getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 3 && Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) < 3; }), 'the language list opens in the centre of the screen');
  ok(await p.evaluate(() => { const i = document.querySelector('.lang-menu input'), d = document.querySelector('.lang-menu .lang-def'); return d && i.compareDocumentPosition(d) & 4 && /English/.test(d.textContent) && /Default language/.test(d.textContent); }), 'under the search field: the language now on (English), already the default');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(!(await vis(p, '#sl-settings .sl-achbox')), 'Escape closes Settings');
  ok(!p.errs.length, 'Settings: no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
  // remembered next time: opens in dark (Open in: Dark), calm on
  const ctx = p.context(); await p.close();
  p = await open(b, { ctx });
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-sl-theme') === 'dark' && document.documentElement.classList.contains('sl-calm')), 'next visit: opens in dark and with reduce motion, as chosen');
  await ctx.close();
  // two accounts on this device: the choice can be made
  p = await open(b, { init: () => { localStorage.setItem('sl-accounts', JSON.stringify([{ id: 'a1', name: 'One' }, { id: 'a2', name: 'Two' }])); localStorage.setItem('sl-acct-cur', 'a1'); } });
  await p.click('#set-btn'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('ss-acct').disabled && document.querySelectorAll('#ss-acct option').length === 2), 'with two accounts, Account to open with can be chosen');
  await p.context().close();
  // phone + dark screenshots
  p = await open(b, { phone: true, init: () => localStorage.setItem('snakelist.theme', 'dark') });
  await p.click('#set-btn'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const r = document.querySelector('#sl-settings .sl-achbox').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; }), 'phone: Settings fits the screen');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/test-settings-phone-dark.png' });
  await p.context().close();

  // ---------------- Share ----------------
  p = await open(b);
  await p.click('#share-btn'); await p.waitForTimeout(300);
  ok(await vis(p, '#sl-share .sl-achbox') && await p.evaluate(() => document.querySelector('#sl-share .sl-shr-link input').value === 'https://snakelist.com/'), 'the share button opens a share sheet with the SnakeList link');
  ok(await p.evaluate(() => ['whatsapp', 'telegram', 'x', 'facebook', 'email'].every((k) => { const a = document.querySelector('#sl-share [data-t="' + k + '"]'); return a && /snakelist\.com/.test(decodeURIComponent(a.href)); })), 'share to WhatsApp, Telegram, X, Facebook and email, each with the link');
  await p.click('#sl-share [data-a="copy"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /copied|Couldn't copy/.test(document.querySelector('#sl-share .sl-shr-msg').textContent)), 'Copy link answers (' + await p.evaluate(() => document.querySelector('#sl-share .sl-shr-msg').textContent) + ')');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/test-share.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // share my sightings: two snakes marked seen
  await p.evaluate(() => { [...document.querySelectorAll('#grid .card')].filter((c) => c.offsetParent).slice(0, 2).forEach((c) => c.querySelector('.seen-btn').click()); });
  await p.waitForTimeout(600);
  const noteOpen = await p.evaluate(() => !!document.querySelector('.note-sheet.open')); if (noteOpen) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  ok(await vis(p, '#sl-share-sightings'), 'Share my sightings is next to Snakes seen and Achievements');
  await p.click('#sl-share-sightings'); await p.waitForTimeout(500);
  const sh = await p.evaluate(() => ({ img: !!document.querySelector('#sl-share .sl-shr-card[src^="data:image/png"]'), sub: document.querySelector('#sl-share .sl-ahead p').textContent, note: (document.querySelector('#sl-share .sl-shr-note') || {}).textContent || '' }));
  ok(sh.img && /\d+ species seen/.test(sh.sub), 'Share my sightings makes a picture of your sightings (' + sh.sub + ')');
  ok(/no public page/.test(sh.note), 'it says plainly that there is no public link to a list (no server for that)');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/test-share-sightings.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // v6.28: Share my sightings in the My Sightings tab as well (only there, not on the other tabs' result bar)
  ok(!(await vis(p, '#sl-share-sightings-tab')), 'the My Sightings share button is not shown on the Species Checklist');
  await p.evaluate(() => document.getElementById('tab-sightings').click()); await p.waitForTimeout(500); await p.evaluate(() => { const t = document.getElementById('sj-tab-seen'); if (t) t.click(); }); await p.waitForTimeout(300);
  ok(await vis(p, '#sl-share-sightings-tab'), 'Share my sightings is in the My Sightings tab');
  await p.click('#sl-share-sightings-tab'); await p.waitForTimeout(800);
  ok(await vis(p, '#sl-share .sl-achbox') && await p.evaluate(() => /species seen/.test(document.querySelector('#sl-share .sl-ahead p').textContent)), '...and it opens the same Share my sightings sheet');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/test-share-sightings-tab.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(!p.errs.length, 'Share: no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
  await p.context().close();

  // ---------------- v6.28: the opening photo (Settings > Display) ----------------
  p = await open(b);
  await p.click('#set-btn'); await p.click('#sst-display'); await p.waitForTimeout(400);
  const nPh = await p.evaluate(() => (window.SL_HERO_PHOTOS || []).length);
  ok(await p.evaluate((n) => document.querySelectorAll('#ss-hero [role="radio"]').length === n + 2 && document.querySelector('#ss-hero [data-h="random"]').getAttribute('aria-checked') === 'true', nPh), 'opening photo: Random (chosen), all ' + nPh + ' photos and "Your own photo"');
  // (R61: the Text size section now sits above the photos, so they are scrolled to first - they load as they come into view)
  await p.evaluate(() => document.getElementById('ss-hero').scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => [...document.querySelectorAll('#ss-hero img')].every((im) => im.complete && im.naturalWidth > 0)), 'every opening photo has its thumbnail');
  await p.click('#ss-hero [data-h="naja-kaouthia"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => localStorage.getItem('sl-hero-pick') === 'naja-kaouthia' && /naja-kaouthia/.test(document.querySelector('#sl-hero .hero-media img:not(.hero-fill)').getAttribute('src'))), 'choosing a photo saves it and puts it on the opening');
  // your own photo: the file picker, downscaled, kept in IndexedDB
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const g = c.getContext('2d'); g.fillStyle = '#3a6'; g.fillRect(0, 0, 3000, 2000); g.fillStyle = '#222'; g.fillRect(800, 500, 1400, 900); return c.toDataURL('image/png').split(',')[1]; });
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#ss-hero [data-h="own"]')]);
  await fc.setFiles({ name: 'mine.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForFunction(() => localStorage.getItem('sl-hero-pick') === 'own', null, { timeout: 8000 }).catch(() => {});
  const own = await p.evaluate(() => new Promise((res) => { const r = indexedDB.open('sl-hero', 1); r.onsuccess = () => { const g = r.result.transaction('photos').objectStore('photos').get('own'); g.onsuccess = () => { const bl = g.result; if (!bl) return res(null); const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight, size: bl.size, type: bl.type }); im.src = URL.createObjectURL(bl); }; }; }));
  ok(own && own.w === 1920 && Math.abs(own.h - 1243) <= 1 && own.size < 1500000, 'your own photo is stored on this device, made the opening\'s shape and size (' + JSON.stringify(own) + ')');
  ok(await p.evaluate(() => /^blob:/.test(document.querySelector('#sl-hero .hero-media img:not(.hero-fill)').src) && document.getElementById('hero-sp').textContent === 'Your photo' && !document.getElementById('hero-sp').hasAttribute('href')), 'your own photo goes on the opening (named "Your photo", not a link)');
  const ctx3 = p.context(); await p.close();
  p = await open(b, { ctx: ctx3 });
  ok(await p.evaluate(() => /^blob:/.test(document.querySelector('#sl-hero .hero-media img:not(.hero-fill)').src) && document.querySelector('#sl-hero .hero-media img:not(.hero-fill)').naturalWidth === 1920), 'next visit: SnakeList opens with your own photo');
  await p.click('#set-btn'); await p.click('#sst-display'); await p.click('#ss-hero-del'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !localStorage.getItem('sl-hero-pick') && document.querySelector('#ss-hero [data-h="random"]').getAttribute('aria-checked') === 'true'), 'removing your photo goes back to Random');
  ok(!p.errs.length, 'opening photo: no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
  await ctx3.close();
  // the first-visit rule (Smooth Green Snake) only when nothing was chosen
  p = await open(b, { init: () => { localStorage.removeItem('sl-hero-last'); localStorage.setItem('sl-hero-pick', 'micrurus-tener'); } });
  ok(await p.evaluate(() => window.SL_HERO && window.SL_HERO[0] === 'micrurus-tener'), 'a chosen photo wins over the first-visit Smooth Green Snake');
  await p.context().close();

  // ---------------- "Have an idea?" ----------------
  p = await open(b, { idea: 2500 });
  await p.waitForTimeout(4000);
  ok(await vis(p, '#sl-idea'), 'after a while of use the "Have an idea?" tip shows');
  const g = await p.evaluate(() => { const t = document.getElementById('sl-idea').getBoundingClientRect(), r = document.getElementById('report-btn').getBoundingClientRect(); return { below: t.top > r.bottom - 1 && t.top - r.bottom < 30, ax: parseFloat(getComputedStyle(document.getElementById('sl-idea')).getPropertyValue('--ax')) + t.left, mid: r.left + r.width / 2, text: document.getElementById('sl-idea').textContent }; });
  ok(g.below && Math.abs(g.ax - g.mid) < 2, 'it sits under the Report button with its arrow pointing at it');
  ok(/Have an idea\?\s*Send it to the developer\./.test(g.text), 'it says "Have an idea? Send it to the developer."');
  ok(await p.evaluate(() => document.getElementById('tour-layer').hidden && !document.querySelector('.sl-achdlg:not([hidden])') && !document.documentElement.classList.contains('sl-achdlg-on')), 'nothing else is dimmed or blurred');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/test-idea.png' });
  // never over another pop-up
  await p.click('#set-btn'); await p.waitForTimeout(700);
  ok(!(await vis(p, '#sl-idea')), 'it hides while another panel is open');
  await p.keyboard.press('Escape'); await p.waitForTimeout(700);
  ok(await vis(p, '#sl-idea'), '...and comes back when it closes');
  await p.click('#sl-idea .sl-idea-x'); await p.waitForTimeout(300);
  ok(!(await p.$('#sl-idea')) && await p.evaluate(() => localStorage.getItem('sl-idea-tip') === '1'), 'the x closes it and it is remembered');
  const ctx2 = p.context(); await p.close();
  p = await open(b, { ctx: ctx2 }); await p.evaluate(() => { window.SL_IDEA_AFTER = 1000; }); await p.waitForTimeout(4000);
  ok(!(await p.$('#sl-idea')), 'once closed it never shows again');
  ok(!p.errs.length, 'idea tip: no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
  await ctx2.close();
  // clicking it opens Report and also counts as done
  p = await open(b, { idea: 1500 }); await p.waitForTimeout(3000);
  await p.click('#sl-idea .sl-idea-go'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => localStorage.getItem('sl-idea-tip') === '1' && !!document.querySelector('.report-sheet.open')), '"Send an idea" opens Report and the tip is done');
  await p.context().close();

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
