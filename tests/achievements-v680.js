// The rebuilt Achievements (R45), the Trophies place (R47) and the secret Easter eggs (R43) - 8 Dec 2026.
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/achievements-v680.js [screenshot-dir]
// Checks, on the real built page (index.html):
//   - an OLD-format save (v5.41 goal-number keys, "" dates, the old badge names list, seasonal records, a showcase, the Cabin
//     helper's own surprise-present key) keeps every earned item: nothing removed, no date changed, all shown as earned
//   - the new panel: six groups + All, filters, search, details, Back / Escape, showcase add / reorder / remove
//   - Trophies: one trophy per event taken part in, its awards; an honest empty state for someone with none
//   - the eggs: each trigger works once, found eggs stay found, all of them earn Golden Egg Hunter (and the gold frame)
//   - the unlock toast and reveal (and Calm / reduced motion: no animation)
//   - if achievements/ can't load, the earlier panel still opens
//   - phone + desktop, light + dark: nothing wider than the panel, no page errors
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const PORT = process.env.PORT || 8981, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const T = (d) => new Date('2026-12-0' + d + 'T10:00:00').getTime();
const doors = {}; for (let d = 1; d <= 4; d++) doors[d] = { at: T(d), via: 'day' };
const BASIC = { 'sl-consent': 'essential', 'sl-intro-done': '1', 'sl-intro-seen': '1', 'sl-tour-done': '1', 'sl-tour-seen': '1', 'sl-news-off': '1', 'sl-level-seen': '1', 'sl-xmas-welcome-seen:xmas2026': '1', 'sl-ann:xmas-extended-2027': '1', 'sl-season:seen:xmas2027': '1', 'sl-season:seen:newyear2027': '1' };
const OLD_DATES = { 1: '2024-03-01T09:00:00Z', 25: '2024-09-09T09:00:00Z', sp5: '2024-04-01T09:00:00Z', rec1: '', q1: '2025-01-02T10:00:00Z', xSerp: '2026-11-30T10:00:00Z', fam10: '' };
const OLD = Object.assign({}, BASIC, {
  'sl-web-state': JSON.stringify({ done: ['boa-constrictor', 'python-regius', 'natrix-natrix'], wish: [], follow: [], notes: { 'boa-constrictor': { iso: '2024-05-12', where: 'Tortuguero, Costa Rica' } } }),
  'sl-ach-dates': JSON.stringify(OLD_DATES),
  'sl-ach-seen': JSON.stringify(['Mark seen', 'Log the date']),
  'sl-ach-show': JSON.stringify(['sp5', 'q1', 'xSerp']),
  'sl-ev-ach': JSON.stringify({ 'x-first': '2026-12-01T10:00:00.000Z', 'f-pioneer': '2026-12-01T10:00:00.000Z', 'c-home': '2026-12-02T10:00:00.000Z' }),
  'sl-ev-visits': JSON.stringify({ xmas2026: '2026-12-01T10:00:00.000Z', cabin: '2026-12-02T10:00:00.000Z' }),
  'sl-ev-advent:xmas2026:local': JSON.stringify({ doors, earned: 1, earnedUsed: 0, subUsed: 0 }),
  'sl-egg-countdown-present': '2026-12-06T18:00:00.000Z',
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(b, seed, o) {
  o = o || {};
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 }, o.ctx || {}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
  if (o.block) await p.route(/\/achievements\//, (r) => r.abort());
  await p.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { Object.keys(s).forEach((k) => localStorage.setItem(k, s[k])); sessionStorage.setItem('seeded', '1'); } }, Object.assign({}, seed, o.dark ? { 'snakelist.theme': 'dark' } : {}));
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && window.SL_openAch && window.SL_EGGS, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  return { ctx, p, errs };
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 80 }); };
const openPanel = async (p, what) => { await p.evaluate((w) => window.SL_openAch(w), what || null); await p.waitForSelector('#sl-achdlg.ac-dlg .ac-hero, #sl-achdlg.ac-dlg .ac-det, #sl-achdlg.ac-dlg .ac-tro', { timeout: 20000 }); await p.waitForTimeout(300); };
const closePanel = (p) => p.evaluate(() => { const x = document.querySelector('#sl-achdlg .sl-aclose'); if (x) x.click(); });
const ls = (p, k) => p.evaluate((k) => localStorage.getItem(k), k);
const noOverflow = (p) => p.evaluate(() => { const bx = document.querySelector('#sl-achdlg .sl-achbox'); if (!bx) return false; const r = bx.getBoundingClientRect(); return bx.scrollWidth <= bx.clientWidth + 1 && r.left >= -1 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; });

(async () => {
  const b = await chromium.launch();

  console.log('--- an old-format save: nothing earned is lost');
  {
    const { ctx, p, errs } = await open(b, OLD);
    await openPanel(p);
    const d = JSON.parse(await ls(p, 'sl-ach-dates') || '{}');
    ok(d.sp1 === OLD_DATES[1] && d.sp25 === OLD_DATES[25], 'the v5.41 goal-number keys became sp1 / sp25 with their dates (' + d.sp1 + ', ' + d.sp25 + ')');
    ok(['sp5', 'q1', 'xSerp'].every((k) => d[k] === OLD_DATES[k]) && d.rec1 === '' && d.fam10 === '', 'every earned id is kept with exactly its date ("" stays "date not saved")');
    const ev = JSON.parse(await ls(p, 'sl-ev-ach') || '{}');
    ok(ev['x-first'] && ev['f-pioneer'] && ev['c-home'], 'the seasonal records are untouched');
    const shown = await p.evaluate(() => ['sp1', 'sp25', 'fam10', 'xSerp', 'rec1'].map((id) => { const it = window.SL_ACH_UI.items().find((x) => x.id === id); return it && it.done; }));
    ok(shown.every(Boolean), 'the new panel shows each of them as earned, even fam10 (3 species seen, earned long ago)');
    ok(await p.$$eval('#sl-achdlg .ac-show .ac-slot.is-full', (l) => l.length) === 3, 'the 3 badges in the old showcase are in the new showcase');
    ok(await p.evaluate(() => SL_EGGS.has('countdown-present') && JSON.parse(localStorage.getItem('sl-eggs')).hasOwnProperty('countdown-present') && localStorage.getItem('sl-egg-countdown-present')), 'the Cabin surprise present saved under its own key counts as that egg (the key is kept)');
    ok(await p.evaluate(() => SL_EGGS.found('countdown-present') === false && SL_EGGS.found('not-an-egg') === false), 'finding it again, or an unknown egg, changes nothing');
    await shot(p, 'v680-migrated-home');
    // reload: still all there, no repeated unlock messages
    await closePanel(p);
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__introDone && window.SL_openAch, null, { timeout: 120000 }); await p.waitForTimeout(3000);
    const d2 = JSON.parse(await ls(p, 'sl-ach-dates') || '{}');
    ok(Object.keys(d).every((k) => d2[k] === d[k]), 'after a reload every earned date is unchanged');
    ok(await p.$$eval('.ac-reveal, .ac-toast, .sla-celeb', (l) => l.length) === 0, 'nothing already earned is announced again after the reload');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- the new panel (desktop)');
  {
    const { ctx, p, errs } = await open(b, OLD);
    await openPanel(p);
    const g = await p.$$eval('#sl-achdlg .ac-groups [data-atab]', (l) => l.map((x) => x.dataset.atab));
    ok(g.join() === 'all,disc,explore,expert,coll,season,special', 'six simple groups plus All (' + g.join() + ')');
    const tot = await p.evaluate(() => ({ a: SL_ACH.items().length, b: SL_ACH_UI.items().length, h: document.querySelector('#sl-achdlg .ac-big').textContent }));
    ok(tot.a === tot.b && new RegExp('of ' + tot.a.toLocaleString('en')).test(tot.h.replace(/ /g, ' ')), 'the overview counts every achievement once (' + tot.h + ')');
    ok(await p.evaluate(() => SL_ACH_UI.items().every((x) => ['disc', 'explore', 'expert', 'coll', 'season', 'special'].includes(x.grp))), 'every achievement sits in one of the six groups');
    ok(await p.evaluate(() => SL_ACH_UI.items().every((x) => ['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(x.r))), 'five rarities only (Mythic is shown as Legendary)');
    ok(await p.evaluate(() => [...document.querySelectorAll('#sl-achdlg .ac-card .ac-rtag')].every((t) => t.querySelector('svg') && /\w/.test(t.textContent))), 'each rarity label has a shape and a word (not colour alone)');
    ok(await p.evaluate(() => !document.querySelector('#sl-achdlg [title]')), 'no hover tooltips');
    await p.click('#sl-achdlg [data-atab="disc"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#sl-achdlg .ac-card')].length > 10 && [...document.querySelectorAll('#sl-achdlg .ac-sech h4')].some((h) => /Species seen/i.test(h.textContent))), 'Snake Discovery: its cards under clear sub-headings');
    await p.click('#sl-achdlg [data-af="done"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#sl-achdlg .ac-card')].every((c) => c.classList.contains('is-done'))), 'Completed shows only earned ones');
    await p.click('#sl-achdlg [data-af="all"]');
    await p.fill('#ac-q', 'python'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => { const c = [...document.querySelectorAll('#sl-achdlg .ac-card')]; return c.length >= 1 && c.every((x) => /python/i.test(x.textContent)); }), 'search finds First Python');
    await p.fill('#ac-q', ''); await p.waitForTimeout(200);
    await p.click('#sl-achdlg [data-ao="sp5"]'); await p.waitForSelector('#sl-achdlg .ac-det');
    ok(/Earned on/.test(await p.textContent('#sl-achdlg .ac-det')), 'details: the date it was earned');
    await shot(p, 'v680-detail');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    ok(!!(await p.$('#sl-achdlg .ac-hero')) && await p.evaluate(() => !document.getElementById('sl-achdlg').hidden), 'Escape goes back from the details (the panel stays open)');
    // showcase: add one more, reorder, remove
    await p.evaluate(() => SL_openAch('sp1')); await p.waitForSelector('#sl-achdlg [data-afeat]');
    await p.click('#sl-achdlg [data-afeat]'); await p.waitForTimeout(200);
    ok(JSON.parse(await ls(p, 'sl-ach-show')).length === 4, 'Add to showcase: 4 favourites');
    await p.click('#sl-achdlg [data-aback]'); await p.waitForTimeout(200);
    await p.click('#sl-achdlg [data-sedit]'); await p.waitForTimeout(200);
    await p.click('#sl-achdlg [data-smove="0:1"]'); await p.waitForTimeout(200);
    ok(JSON.parse(await ls(p, 'sl-ach-show'))[1] === 'sp5', 'the showcase can be reordered');
    await p.click('#sl-achdlg [data-sdel="sp1"]'); await p.waitForTimeout(200);
    ok(JSON.parse(await ls(p, 'sl-ach-show')).indexOf('sp1') < 0, '...and a trophy removed from it');
    await p.click('#sl-achdlg [data-sedit]');
    // Seasonal: Christmas decorations, the Legendary Serpent's own presentation
    await p.click('#sl-achdlg [data-atab="season"]'); await p.waitForSelector('#sl-achdlg .ac-sec[data-sec="xmas2026"]');
    ok(!!(await p.$('#sl-achdlg .ac-sech.t-xmas .ac-garland')) && !!(await p.$('#sl-achdlg .ac-legend[data-ach="x-legend"]')), 'Christmas 2026: a garland heading and the Legendary Christmas Serpent in its own large presentation');
    await shot(p, 'v680-seasonal');
    // Special: the egg hunt shows ??? for eggs not yet found
    await p.click('#sl-achdlg [data-atab="special"]'); await p.waitForSelector('#sl-achdlg .ac-eggs');
    const eg = await p.$$eval('#sl-achdlg .ac-eggt', (l) => l.map((x) => [x.dataset.egg, x.classList.contains('is-found'), x.querySelector('b').textContent]));
    ok(eg.length === 8 && eg.filter((e) => !e[1]).every((e) => e[2] === '???') && eg.some((e) => e[0] === 'countdown-present' && e[1]), 'eggs not yet found show as ???; the found one by name (' + eg.length + ' eggs)');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- Trophies');
  {
    const { ctx, p, errs } = await open(b, OLD);
    await openPanel(p, 'trophies');
    const cards = await p.$$eval('#sl-achdlg [data-trophy]', (l) => l.map((x) => x.dataset.trophy));
    ok(cards.join() === 'xmas2026', 'one trophy: Christmas 2026, the only event taken part in (' + cards.join() + ')');
    await shot(p, 'v680-trophies');
    await p.click('#sl-achdlg [data-trophy="xmas2026"]'); await p.waitForSelector('#sl-achdlg .ac-trohero');
    const t = await p.textContent('#sl-achdlg .ac-tro');
    ok(/First Advent Door/.test(t) && /Christmas Pioneer/.test(t) && /Welcome Home/.test(t), 'its awards: the achievements earned in the event');
    ok(/Advent Calendar/.test(t) && /4 \/ 24 doors/.test(t), '...and the Advent doors opened (4 of 24)');
    await shot(p, 'v680-trophy-open');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    ok(!!(await p.$('#sl-achdlg [data-trophy]')), 'Back from an event goes to the trophy list');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await open(b, BASIC);
    await openPanel(p, 'trophies');
    ok(/No event trophies yet/.test(await p.textContent('#sl-achdlg')) && !(await p.$('#sl-achdlg [data-trophy]')), 'nobody who took part in nothing gets a trophy: an honest empty state');
    await shot(p, 'v680-trophies-empty');
    await ctx.close();
  }

  console.log('--- the secret Easter eggs');
  {
    const { ctx, p, errs } = await open(b, OLD);
    await p.evaluate(() => SL_ACH.ui()); await p.waitForFunction(() => window.SL_ACH_UI && SL_ACH_UI.ready);
    const has = (id) => p.evaluate((id) => SL_EGGS.has(id), id);
    // search
    await p.evaluate(() => { window.scrollTo(0, document.getElementById('search').getBoundingClientRect().top + scrollY - 200); });
    await p.fill('#search', 'hiss'); await p.waitForTimeout(300);
    ok(await has('search-hiss'), 'typing "hiss" in the search');
    ok(!!(await p.$('.ac-critter')) && await p.evaluate(() => getComputedStyle(document.querySelector('.ac-critter')).pointerEvents === 'none'), '...a little snake slithers past (never in the way)');
    await p.fill('#search', 'ouroboros'); await p.waitForTimeout(300);
    ok(await has('search-ouroboros'), 'searching "ouroboros"');
    await p.fill('#search', ''); await p.waitForTimeout(300);
    // the arrow dance (outside a text box)
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']) await p.keyboard.press(k);
    ok(await has('arrow-dance'), 'the arrow dance');
    // the title's word "List", five quick taps
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
    for (let i = 0; i < 5; i++) await p.evaluate(() => document.querySelector('.sl-title em').click());
    if (!(await has('title-list'))) { await p.waitForTimeout(3100); await p.evaluate(() => { for (let i = 0; i < 5; i++) document.querySelector('.sl-title em').click(); }); } // (once more if the title was redrawn mid-way)
    ok(await has('title-list'), 'five taps on "List" in the title');
    // press and hold Snakes seen
    const n = await p.$('#sl-seen-n');
    if (n) { await n.scrollIntoViewIfNeeded(); const bb = await n.boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(2300); await p.mouse.up(); }
    ok(await has('seen-hold'), 'press and hold the Snakes seen number');
    // in Achievements: polish the trophy, the tiny egg
    await openPanel(p);
    const tapped = await p.evaluate(() => { for (let i = 0; i < 7; i++) document.querySelector('#sl-achdlg [data-eggtrophy]').click(); return SL_EGGS.has('trophy-shine'); });
    console.log('  (trophy taps in page: ' + tapped + ')');
    ok(await has('trophy-shine'), 'seven taps on the big trophy');
    await p.click('#sl-achdlg [data-tinyegg]'); await p.waitForTimeout(300);
    ok(await has('tiny-egg'), 'the tiny egg at the bottom of Achievements');
    ok(await p.evaluate(() => SL_EGGS.count() === 8), 'all 8 found (with the countdown present from before)');
    await p.waitForTimeout(1500);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sl-ach-dates')).xEggs != null), 'Golden Egg Hunter is earned');
    await p.waitForFunction(() => !document.querySelector('.ac-reveal'), null, { timeout: 15000 }).catch(() => {});
    await p.evaluate(() => { const r = document.querySelector('.ac-reveal [data-c="ok"]'); if (r) r.click(); });
    await p.evaluate(() => SL_ACH.refresh()); await p.waitForTimeout(400);
    ok(!!(await p.$('#sl-achdlg .ac-hero.is-golden .ac-golden-egg')), 'its reward: the Golden Egg emblem and a gold frame on the trophy room');
    await shot(p, 'v680-golden');
    const before = await ls(p, 'sl-eggs');
    await p.click('#sl-achdlg [data-tinyegg]'); await p.waitForTimeout(200);
    ok(before === await ls(p, 'sl-eggs'), 'finding an egg again changes nothing');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- unlock toast and reveal');
  {
    const { ctx, p } = await open(b, BASIC);
    await p.evaluate(() => SL_ACH.ui()); await p.waitForFunction(() => window.SL_ACH_UI && SL_ACH_UI.ready);
    await p.evaluate(() => SL_ACH_UI.toast({ id: 'sp1', name: 'First Snake', note: 'Mark your first species as seen.', rar: 'common', ic: 'coil', cat: 'disc' }));
    ok(!!(await p.$('#ach-toast-region .ac-toast, .ac-toast')), 'an ordinary unlock is a small toast (no full-screen interruption)');
    await p.evaluate(() => SL_ACH_UI.celebrate({ id: 'x-legend', name: 'Legendary Christmas Serpent', note: 'Cover all 24 doors.', rar: 'legendary', ic: 'serpent', xmas: true, event: 'xmas2026', reward: { text: 'The Legendary Serpent badge' } }, () => { window.__done = 1; }));
    await p.waitForSelector('.ac-reveal.is-big'); await p.waitForTimeout(900);
    ok(await p.$$eval('.ac-reveal-parts i', (l) => l.length) > 0, 'a legendary unlock: a bigger reveal with a few controlled particles');
    await shot(p, 'v680-reveal-legendary');
    await p.click('.ac-reveal [data-c="ok"]'); await p.waitForTimeout(1200);
    ok(await p.evaluate(() => window.__done === 1 && !document.querySelector('.ac-reveal')), '"Nice!" closes it and lets the next one in the queue show');
    await ctx.close();
  }
  {
    const { ctx, p } = await open(b, BASIC, { ctx: { reducedMotion: 'reduce' } });
    await p.evaluate(() => SL_ACH.ui()); await p.waitForFunction(() => window.SL_ACH_UI && SL_ACH_UI.ready);
    await p.evaluate(() => SL_ACH_UI.celebrate({ id: 'q1', name: 'First Quiz', note: 'x', rar: 'legendary', ic: 'quiz' }, () => {}));
    await p.waitForSelector('.ac-reveal');
    ok(await p.evaluate(() => document.querySelector('.ac-reveal').classList.contains('is-calm') && !document.querySelector('.ac-reveal-parts i') && getComputedStyle(document.querySelector('.ac-reveal-art')).animationName === 'none'), 'reduced motion: the reveal does not move and has no particles');
    await ctx.close();
  }

  console.log('--- if the new files cannot load, the earlier panel still opens');
  {
    const { ctx, p, errs } = await open(b, OLD, { block: true });
    await p.evaluate(() => SL_openAch()); await p.waitForSelector('#sl-achdlg .sla-tabs', { timeout: 20000 });
    ok(/First Snake/.test(await p.textContent('#sl-achdlg')) || !!(await p.$('#sl-achdlg .sla-hero')), 'the earlier Achievements panel shows instead');
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  console.log('--- phone + desktop, light + dark');
  for (const [name, o] of [['desktop-light', {}], ['desktop-dark', { dark: true }], ['phone-light', { ctx: devices['iPhone 13'] }], ['phone-dark', { ctx: devices['iPhone 13'], dark: true }]]) {
    const { ctx, p, errs } = await open(b, OLD, Object.assign({}, o, { ctx: Object.assign({ deviceScaleFactor: 1 }, o.ctx || {}) }));
    for (const v of [null, 'season', 'special', 'trophies', 'trophy:xmas2026', 'x-legend']) {
      await openPanel(p, v);
      ok(await noOverflow(p), name + ' ' + (v || 'home') + ': fits, nothing sideways');
      if (v === null || v === 'season') await shot(p, 'v680-' + name + '-' + (v || 'home'));
      await closePanel(p); await p.waitForTimeout(150);
    }
    if (/phone/.test(name)) {
      await openPanel(p);
      const small = await p.evaluate(() => [...document.querySelectorAll('#sl-achdlg button')].filter((x) => x.offsetParent && !x.closest('.ac-foot')).filter((x) => { const r = x.getBoundingClientRect(); return r.height < 28; }).map((x) => x.className || x.textContent.trim().slice(0, 15)));
      ok(small.length === 0, name + ': buttons are big enough to tap (' + small.join(', ') + ')');
    }
    ok(errs.length === 0, name + ': no page errors ' + errs.join(' | '));
    await ctx.close();
  }

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
})();
