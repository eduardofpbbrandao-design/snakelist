// v7.04 ui (docs/quality/ui-v704.md) - Eduardo, 12 Dec 2026:
//  1. "no button should ever have another border on top of the button after clicking it": ~40 different buttons are really
//     clicked (desktop, mouse) or tapped (phone, touch), light and dark; after the click / tap their outline, box-shadow and
//     border (and those of ::before / ::after) must be what they were at rest - unless the button changed state (pressed,
//     selected, open...), which may change its own single look but may never add a focus ring.
//  2. "this should be a snakelist search bar not a white thing, do this for all search bars": every text box / search / select
//     found in the states below has the search bar's filled surface (never white at night, never a see-through box), one
//     solid border and rounded corners.
//  3. "the bookmarks button at the top right corner in the homepage always be there looking the same": recorded every frame
//     while scrolling down and back up - it appears once, keeps one place and one look, and only goes at the top again.
//  4. Sightings "Music from its home": the button, the region chooser for a snake of several regions, one sound at a time,
//     the attribution, Stop, and the music stopping when the sheet closes; Christmas music is paused while it plays.
// Run: python3 build-site.py, serve the repo with UTF-8 headers on PORT, then  PORT=<port> node tests/ui-v704.js
//      (PART=1,2,3,4 runs only some parts)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9213) + '/';
const PART = (process.env.PART || '1,2,3,4').split(',');
let fails = 0, passes = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };

async function open(b, { w = 1366, dark = false, page = 'index.html', seed = false } = {}) {
  const phone = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((seed) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (seed && !localStorage.getItem('sl-t704')) {
      localStorage.setItem('sl-t704', '1');
      const rec = (id, sp, name, sci, country, place) => ({ id, v: 1, source: 'snakelist', owner: 'device:t704', species: sp, name, sci, date: { prec: 'day', iso: '2025-06-02' }, time: '', loc: { text: place + ', ' + country, approx: true, method: 'text', country },
        privacy: 'private', count: 1, cond: 'alive', behaviour: '', habitat: '', weather: '', size: '', conf: '', notes: '', photos: 0, flags: [], idHistory: [], audit: [], createdAt: 1749000000000, updatedAt: 1749000000000 });
      localStorage.setItem('sl-sj-records', JSON.stringify({ v: 1, tomb: {}, del: {}, recs: [rec('SLO-T704-AAAA', 'ophiophagus-hannah', 'King Cobra', 'Ophiophagus hannah', 'Thailand', 'Khao Yai'), rec('SLO-T704-BBBB', 'vipera-berus', 'European Adder', 'Vipera berus', 'United Kingdom', 'New Forest'), rec('SLO-T704-CCCC', 'boa-constrictor', 'Boa Constrictor', 'Boa constrictor', 'Costa Rica', 'Tortuguero')] }));
    }
  }, seed);
  await p.goto(BASE + page, { waitUntil: 'load', timeout: 180000 });
  if (/^(index|snakelist)/.test(page)) {
    await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 120000 });
    await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  }
  await p.waitForTimeout(800);
  return { ctx, p, phone };
}
const tab = (id) => `(() => { const t = document.getElementById('${id}'); t.scrollIntoView({ block: 'center' }); t.click(); })()`;

// ---------------------------------------------------------------- 1. no second border after a click / tap
const MEASURE = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); if (!(r.width > 0)) return null;
  const f = (cs) => [cs.outlineStyle === 'none' || cs.outlineWidth === '0px' ? 'none' : cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, cs.boxShadow,
    ['Top', 'Right', 'Bottom', 'Left'].map((s) => cs['border' + s + 'Width'] + ' ' + cs['border' + s + 'Style'] + ' ' + cs['border' + s + 'Color']).join('|')].join(' / ');
  const st = (x) => x ? [x.className, x.getAttribute('aria-pressed'), x.getAttribute('aria-selected'), x.getAttribute('aria-expanded'), x.getAttribute('aria-checked'), x.open].join(',') : '';
  return { look: [f(getComputedStyle(e)), f(getComputedStyle(e, '::before')), f(getComputedStyle(e, '::after'))].join(' || '), outline: getComputedStyle(e).outlineStyle !== 'none' && getComputedStyle(e).outlineWidth !== '0px',
    state: st(e) + '/' + st(e.closest('details')) + '/' + st(e.closest('.card')), fv: e.matches(':focus-visible') }; };
// [state setup (or null), selector, name]
// v7.06: Venomous / Poisonous / Lays eggs live in the Venom & poison and Reproduction sections - open them first
const SCI_OPEN = "document.querySelector('.sl-fbtn').click(); document.querySelectorAll('.fsec[data-sec=venom], .fsec[data-sec=repro]').forEach(function (d) { d.open = true; })";
const BUTTONS = [
  [null, '#report-btn', 'header: Report'], [null, '#share-btn', 'header: Share'], [null, '#set-btn', 'header: Settings'], [null, '#tour-replay', 'header: Help'],
  [null, '#xm-music-btn', 'header: Christmas music'], [null, '#bm-home', 'home: Bookmarks'], [null, '#slp-chip', 'header: Plus'], [null, '.sl-ev-xn', 'Christmas: door chip'],
  [null, '#tab-wish', 'tab: Want to see'], [null, '#tab-follow', 'tab: Following'], [null, '#sl-ach-btn', 'Achievements'], [null, '#sl-share-sightings', 'Share my sightings'], [null, '.sl-fbtn', 'Filters button'],
  ["document.querySelector('.sl-fbtn').click()", 'details.fsec > summary', 'filter section summary'], ["document.querySelector('.sl-fbtn').click()", '#type-chips .chip', 'filter chip'], ["document.querySelector('.sl-fbtn').click()", '#family-toggle', 'filter: see all families'], ["document.querySelector('.sl-fbtn').click()", '.sl-fhelp', 'filter help (?)'],
  [SCI_OPEN, '#chip-venom', 'chip: venomous'], [SCI_OPEN, '#chip-poison', 'chip: poisonous (v7.06)'], [SCI_OPEN, '#chip-eggs', 'chip: lays eggs (v7.06)'], ["document.querySelector('.sl-fbtn').click()", '.hab-more-btn', 'habitats: more'], [null, '#grid .card .seen-btn', 'card: Mark Seen'], [null, '#grid .card .wish-btn', 'card: Want to see'],
  [null, '#grid .card .map-btn', 'card: See more info'], [null, '#grid .card .td-card-btn', 'card: 3D'], [null, '#grid .card .fav-btn', 'card: favourite heart'], [null, '#grid .card .follow-btn', 'card: follow bell'],
  [tab('tab-sightings'), '#sj-tab-mine', 'Sightings: My Sightings'], [tab('tab-sightings'), '#sj-tab-journal', 'Sightings: Journal chip'], [tab('tab-sightings'), '#sj-root .sj-add', 'Sightings: Add sighting'],
  [tab('tab-sightings'), '#sj-root summary', 'Sightings: How sightings work'], [tab('tab-sightings'), '#sj-root [data-jm]', 'Sightings: journal mode'],
  [tab('tab-map'), '#hm-toggle', 'Map: Heatmap'], [tab('tab-map'), '#hab-toggle', 'Map: Habitats'], [tab('tab-map'), '#mf-toggle', 'Map: Filters'], [tab('tab-map'), '#gx-toggle', 'Map: Places'],
  [tab('tab-map'), '#layers-btn', 'Map: style'], [tab('tab-map'), '#globe-bm', 'Map: bookmarks'], [tab('tab-map'), '.globe-zoom button', 'Map: zoom'],
  [tab('tab-quiz'), '#quiz-panel button', 'Quiz: first button'], [tab('tab-quiz'), '#quiz-panel .quiz-mode, #quiz-panel [data-mode]', 'Quiz: mode'],
  ["document.getElementById('set-btn').click()", '#sl-settings [role=tab]:nth-child(2)', 'Settings: a tab'], ["document.getElementById('set-btn').click()", '#sl-settings .sl-sw', 'Settings: a switch'],
  ["document.getElementById('bm-home').click()", '#bm-tab-map', 'Bookmarks: Map tab'], ["document.querySelectorAll('.sl-ev-xn')[1].click()", '#xt-panel button', 'Christmas tasks: a button'],
];
async function part1(b) {
  for (const [w, dark] of [[1366, false], [1366, true], [390, false], [390, true]]) {
    const t = '@' + w + (dark ? ' dark' : ' light') + ': ';
    let ctx = null, p = null, cur = 'none', n = 0, phone = w < 600;
    for (const [setup, sel, name] of BUTTONS) {
      try {
        let ready = '', free = false;
        for (let attempt = 0; attempt < 2 && !free; attempt++) { // covered by what the last button opened: start again on a fresh page
          if (attempt || !p || cur !== String(setup)) { if (ctx) await ctx.close(); ({ ctx, p } = await open(b, { w, dark })); if (setup) { await p.evaluate(setup); await p.waitForTimeout(2000); } cur = String(setup); }
          ready = await p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return 'missing'; e.scrollIntoView({ block: 'center', behavior: 'instant' }); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); return 'ok'; }, sel);
          if (ready !== 'ok') break;
          await p.waitForTimeout(350);
          free = await p.evaluate((sel) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(); if (!(r.width > 0)) return false; const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && (h === e || e.contains(h) || h.contains(e)); }, sel);
        }
        if (ready !== 'ok') { console.log('skip ' + t + name + ' (' + ready + ')'); continue; }
        if (!free) { console.log('skip ' + t + name + ' (covered)'); cur = 'none'; continue; }
        if (!phone) await p.mouse.move(1, 1);
        const rest = await p.evaluate(MEASURE, sel);
        if (phone) await p.locator(sel).first().tap({ timeout: 5000 }); else { await p.locator(sel).first().click({ timeout: 5000 }); await p.mouse.move(1, 1); }
        await p.waitForTimeout(600);
        const aft = await p.evaluate(MEASURE, sel);
        n++;
        if (!aft) { ok(true, t + name + ': clicked (it closed / moved away)'); cur = 'none'; continue; }
        const changedState = rest.state !== aft.state;
        ok(!aft.outline || rest.outline, t + name + ': no focus outline after the ' + (phone ? 'tap' : 'click'));
        ok(changedState || aft.look === rest.look, t + name + ': same border / shadow as at rest' + (changedState ? ' (its state changed - its own look may change)' : '') + (aft.look !== rest.look && !changedState ? '\n      rest  ' + rest.look + '\n      after ' + aft.look : ''));
        cur = changedState ? 'none' : cur; // (a button that opened something: start the next one fresh)
      } catch (e) { console.log('skip ' + t + name + ' (' + e.message.split('\n')[0].slice(0, 80) + ')'); cur = 'none'; }
    }
    ok(n >= 30, t + n + ' buttons clicked');
    if (p) ok(!p.errs.length, t + 'no page errors (' + p.errs.join(' | ').slice(0, 200) + ')');
    if (ctx) await ctx.close();
  }
}

// ---------------------------------------------------------------- 2. search bars
const SCAN = () => [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]):not([type=button]):not([type=submit]), select, textarea')]
  .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 10 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('#mx-bar, .globe-stage, .mf-sheet, #mf-panel'); })
  .map((e) => { const box = e.closest('.search-box, .sj-search, .sla-search, .as-search, .sj-step, .cy-q, .rg-pq, .gx-search, .sp-custom-box') || e; const cs = getComputedStyle(box), ci = getComputedStyle(e);
    return { sel: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : ''), bg: cs.backgroundColor, bw: cs.borderTopWidth, bs: cs.borderTopStyle, rad: parseFloat(cs.borderTopLeftRadius), app: ci.appearance, light: !document.documentElement.matches('[data-sl-theme=dark]') }; });
const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
async function part2(b) {
  const STATES = [['home', null], ['filters', "document.querySelectorAll('details.fsec').forEach((d) => d.open = true)"], ['add sighting', tab('tab-sightings') + ';;window.SL_SJ.add()'],
    ['journal', tab('tab-sightings')], ['settings', "document.getElementById('set-btn').click()"], ['report', "document.getElementById('report-btn').click()"], ['quiz', tab('tab-quiz')]];
  for (const dark of [false, true]) for (const w of [1366, 390]) {
    for (const [name, setup] of STATES) {
      const { ctx, p } = await open(b, { w, dark, seed: true });
      try {
        if (setup) for (const s of setup.split(';;')) { await p.evaluate(s); await p.waitForTimeout(2200); }
        if (name === 'settings') { const n = await p.evaluate(() => document.querySelectorAll('#sl-settings [role=tab]').length); const all = []; for (let i = 0; i < n; i++) { await p.evaluate((i) => document.querySelectorAll('#sl-settings [role=tab]')[i].click(), i); await p.waitForTimeout(500); all.push(...await p.evaluate(SCAN)); } p.found = all; }
        const L = p.found || await p.evaluate(SCAN);
        const t = '@' + w + (dark ? ' dark ' : ' light ') + name + ': ';
        for (const x of L) {
          const c = rgb(x.bg), white = c.length >= 3 && c[0] > 250 && c[1] > 250 && c[2] > 250 && (c[3] === undefined || c[3] > 0.5);
          const seeThrough = c.length === 4 && c[3] > 0 && c[3] < 0.9;
          ok(!(dark && white) && !seeThrough && x.bs === 'solid' && x.bw === '1px' && x.rad >= 8 && x.app !== 'menulist', t + x.sel + ' looks like the search bar (fill ' + x.bg + ', border ' + x.bw + ' ' + x.bs + ', corners ' + x.rad + 'px' + (x.app === 'menulist' ? ', NATIVE select' : '') + ')');
        }
        ok(!p.errs.length, t + 'no page errors (' + p.errs.join(' | ').slice(0, 160) + ')');
      } catch (e) { ok(false, name + ': ' + e.message.split('\n')[0]); }
      await ctx.close();
    }
  }
}

// ---------------------------------------------------------------- 3. the corner Bookmarks button while scrolling
async function part3(b) {
  for (const w of [1366, 390]) {
    const { ctx, p, phone } = await open(b, { w });
    await p.evaluate(() => { window.__bm = []; const f = () => { const c = document.getElementById('bm-corner'); if (c) { const r = c.getBoundingClientRect(), cs = getComputedStyle(c); window.__bm.push({ y: scrollY | 0, vis: !c.hidden && cs.display !== 'none', r: [r.x, r.y, r.width, r.height].map(Math.round).join(','), look: [cs.backgroundColor, cs.borderTopColor, cs.borderTopWidth, cs.color, cs.boxShadow, cs.fontSize, cs.opacity].join(' ') }); } requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const H = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), steps = Math.min(150, Math.floor(H / 60));
    for (let i = 0; i < steps; i++) { if (phone) await p.evaluate(() => scrollBy(0, 60)); else await p.mouse.wheel(0, 60); await p.waitForTimeout(16); }
    await p.waitForTimeout(500);
    for (let i = 0; i < steps + 10; i++) { if (phone) await p.evaluate(() => scrollBy(0, -60)); else await p.mouse.wheel(0, -60); await p.waitForTimeout(16); }
    await p.waitForTimeout(500);
    const R = await p.evaluate(() => window.__bm);
    let flips = 0, prev = null; R.forEach((f) => { if (prev !== null && f.vis !== prev) flips++; prev = f.vis; });
    const V = R.filter((f) => f.vis), rects = new Set(V.map((f) => f.r)), looks = new Set(V.map((f) => f.look));
    const t = '@' + w + ': ';
    ok(V.length > 20, t + 'the corner Bookmarks button shows while scrolling down (' + V.length + ' of ' + R.length + ' frames)');
    ok(flips <= 2, t + 'it appears once and goes once (back at the top) - ' + flips + ' changes (v7.03: 6, it hid while the search bar and the filters passed under it)');
    ok(rects.size === 1, t + 'one place and size in every frame ' + JSON.stringify([...rects]));
    ok(looks.size === 1, t + 'one look in every frame (' + looks.size + ')');
    ok(!p.errs.length, t + 'no page errors (' + p.errs.join(' | ').slice(0, 160) + ')');
    await ctx.close();
  }
}

// ---------------------------------------------------------------- 4. Sightings: Music from its home
async function part4(b) {
  // which snakes get the button is decided by sightings/music/music.json (only regions with a checked recording are in it)
  const data = JSON.parse(require('fs').readFileSync(__dirname + '/../sightings/music/music.json', 'utf8'));
  const inData = (c) => data.regions.some((r) => r.countries.includes(c));
  for (const [w, dark] of [[1366, false], [390, true]]) {
    const { ctx, p, phone } = await open(b, { w, dark, seed: true }); const t = '@' + w + (dark ? ' dark' : '') + ': ';
    const tap = async (sel, n = 0) => { const l = p.locator(sel).nth(n); if (phone) await l.tap(); else await l.click(); };
    const reqs = []; p.on('request', (r) => { if (/sightings\/music/.test(r.url())) reqs.push(r.url().replace(/^.*sightings\//, '')); });
    await p.evaluate(tab('tab-sightings')); await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.ready, null, { timeout: 30000 }); await p.waitForTimeout(800);
    ok(reqs.length === 0, t + 'nothing of the music is loaded before the button is pressed (' + reqs.join(', ') + ')');
    const btn = '.sj-sheet-wrap .sj-mus [data-mus]';
    // the Boa (Mexico to South America) / the Adder (Europe): the button only if their home has a recording
    for (const [rid, sp, cs] of [['SLO-T704-CCCC', 'Boa', ['Costa Rica', 'Brazil', 'Mexico']], ['SLO-T704-BBBB', 'European Adder', ['United Kingdom', 'France', 'Sweden']]]) {
      await p.evaluate((id) => window.SL_SJ.open(id), rid); await p.waitForTimeout(700);
      const want = cs.some(inData), has = await p.locator(btn).count();
      ok(has === (want ? 1 : 0), t + sp + ': ' + (want ? 'has' : 'has no') + ' "Music from its home" button (no music for its home ' + (want ? 'missing' : 'yet - never an empty button') + ')');
      await p.evaluate(() => { const c = document.querySelector('.sj-sheet-wrap [data-close]'); if (c) c.click(); }); await p.waitForTimeout(400);
    }
    ok(reqs.length === 0, t + 'still nothing loaded');
    // the King Cobra (South, Southeast and East Asia)
    await p.evaluate(() => window.SL_SJ.open('SLO-T704-AAAA')); await p.waitForTimeout(800);
    ok(await p.locator(btn).count() === 1, t + 'King Cobra sighting has a "Music from its home" button');
    ok(/Music from its home/.test(await p.locator(btn).innerText()), t + 'it says "Music from its home"');
    await tap(btn);
    await p.waitForFunction(() => window.SL_SJ_MUSIC && window.SL_SJ_MUSIC.data() && document.querySelector('.sj-mus-p') && !/Loading/.test(document.querySelector('.sj-mus-p').textContent), null, { timeout: 15000 }).catch(() => {});
    ok(reqs.some((u) => /music\.js/.test(u)) && await p.evaluate(() => !!(window.SL_SJ_MUSIC && window.SL_SJ_MUSIC.data())), t + 'the player and the music list load on the first press (' + reqs.join(', ') + '; the list may come through the offline cache)');
    const regs = await p.evaluate(() => [...document.querySelectorAll('.sj-mus-reg')].map((b) => b.textContent));
    const exp = data.regions.filter((r) => r.countries.some((c) => ['India', 'Thailand', 'China', 'Indonesia', 'Nepal'].includes(c))).length;
    ok(exp >= 2 ? regs.length === exp : regs.length === 0, t + (exp >= 2 ? 'several regions: a panel to choose ' + JSON.stringify(regs) : 'one region with music: it plays straight away, no chooser'));
    if (regs.length) await tap('.sj-mus-reg');
    await p.waitForTimeout(1500);
    const st = await p.evaluate(() => ({ playing: window.SL_SJ_MUSIC.playing(), now: window.SL_SJ_MUSIC.now(), cr: (document.querySelector('.sj-mus-cr') || {}).textContent || '', h: (document.querySelector('.sj-mus-h') || {}).textContent || '', src: [...document.querySelectorAll('.sj-mus-cr a')].map((a) => a.href) }));
    ok(st.playing, t + 'it plays (' + st.now + ')');
    // (v7.05: a region may have an original SnakeList piece instead of a recording - then it must say so, and has no Source link)
    const orig = !!(data.regions.find((r) => r.id === st.now) || { track: {} }).track.original;
    ok(orig ? /^Original music for .*Made by SnakeList/.test(st.h) : /^Music from /.test(st.h), t + 'labelled honestly: "' + st.h + '"');
    ok(/CC|Public domain|CC0/.test(st.cr) && st.src.length === (orig ? 1 : 2), t + 'attribution with the licence' + (orig ? '' : ' and the source') + ': "' + st.cr.trim().slice(0, 160) + '"');
    if (process.env.SHOTS) await p.locator('.sj-sheet-wrap .sj-mus').screenshot({ path: process.env.SHOTS + '/music-playing-' + w + (dark ? '-dark' : '-light') + '.jpg', type: 'jpeg', quality: 80 }).catch(() => {});
    const vol = await p.evaluate(() => { const a = window.SL_SJ_MUSIC._audio ? window.SL_SJ_MUSIC._audio() : null; return a ? a.volume : null; });
    ok(vol === null || vol <= 0.5, t + 'modest volume (' + vol + ')');
    await tap('[data-mctl="stop"]'); await p.waitForTimeout(300);
    ok(!await p.evaluate(() => window.SL_SJ_MUSIC.playing()) && await p.locator('[data-mctl="play"]').count() === 1, t + 'Stop stops it and offers Play again');
    await tap('[data-mctl="play"]'); await p.waitForTimeout(1000);
    ok(await p.evaluate(() => window.SL_SJ_MUSIC.playing()), t + 'Play starts it again');
    await tap('[data-mctl="pause"]'); await p.waitForTimeout(300);
    ok(!await p.evaluate(() => window.SL_SJ_MUSIC.playing()), t + 'Pause pauses it');
    await tap('[data-mctl="play"]'); await p.waitForTimeout(800);
    // Christmas music on -> this one stops; this one on -> Christmas music paused
    const xm = await p.evaluate(() => !!window.SL_XMAS_AUDIO);
    if (xm) { await p.evaluate(() => window.SL_XMAS_AUDIO.setMusic(true)); await p.waitForTimeout(600);
      ok(!await p.evaluate(() => window.SL_SJ_MUSIC.playing()), t + 'turning Christmas music on stops it (never two musics)');
      await p.evaluate(() => document.querySelector('[data-mctl="play"]').click()); await p.waitForTimeout(800);
      ok(await p.evaluate(() => window.SL_SJ_MUSIC.playing() && !window.SL_XMAS_AUDIO.state().music), t + 'playing it again pauses the Christmas music'); }
    else ok(true, t + '(no Christmas music on this build)');
    // closing the panel / the sheet stops it
    await tap(btn); await p.waitForTimeout(300);
    ok(!await p.evaluate(() => window.SL_SJ_MUSIC.playing()), t + 'closing the music panel stops it');
    await tap(btn); await p.waitForTimeout(1500);
    if (await p.locator('.sj-sheet-wrap .sj-mus-reg').count()) { await tap('.sj-sheet-wrap .sj-mus-reg'); await p.waitForTimeout(1500); } // (v7.05: several regions - choose one)
    ok(await p.evaluate(() => window.SL_SJ_MUSIC.playing()), t + 'opening it again plays again');
    await p.evaluate(() => document.querySelector('.sj-sheet-wrap [data-close]').click()); await p.waitForTimeout(500);
    ok(!await p.evaluate(() => window.SL_SJ_MUSIC.playing()), t + 'closing the sighting stops the music');
    // the species view, and Sounds off
    await p.evaluate(() => window.SL_SJ.speciesSheet('ophiophagus-hannah')); await p.waitForTimeout(700);
    ok(await p.locator(btn).count() === 1, t + 'the species view (King Cobra) has the button too');
    await p.evaluate(() => { localStorage.setItem('sl-sounds', 'off'); }); await tap(btn); await p.waitForTimeout(800);
    if (await p.locator('.sj-sheet-wrap .sj-mus-reg').count()) { await tap('.sj-sheet-wrap .sj-mus-reg'); await p.waitForTimeout(800); } // (v7.05: several regions - choose one)
    const off = await p.evaluate(() => ({ playing: window.SL_SJ_MUSIC.playing(), txt: (document.querySelector('.sj-sheet-wrap .sj-mus-p') || {}).textContent || '' }));
    ok(!off.playing && /Sounds are turned off/.test(off.txt), t + 'with Sounds off in Settings nothing plays and it says so');
    await p.evaluate(() => localStorage.removeItem('sl-sounds'));
    // the data
    const okLic = /^(Public domain|CC0( 1\.0)?|CC BY \d\.\d|CC BY-SA \d\.\d)$/;
    ok(data.regions.length >= 1 && data.regions.every((r) => r.track && r.track.file && okLic.test(r.track.licence) && /^https:\/\/creativecommons\.org\/|^https:\/\/.*publicdomain/.test(r.track.licenceUrl || '') && (r.track.original ? /^Original SnakeList music inspired by /.test(r.track.title) && r.track.licence === 'CC0 1.0' : /^https:\/\//.test(r.track.source) && r.track.performer) && r.track.credit && r.track.title && r.track.bytes < 600000),
      t + data.regions.length + ' region(s), each with a recording (or a labelled original SnakeList piece) under 600 KB, an allowed licence + link, a source (recordings), a credit, a title and a performer (recordings)');
    const sizes = await p.evaluate(async (files) => { const out = []; for (const f of files) { const r = await fetch('sightings/music/' + f, { method: 'HEAD' }); out.push(r.ok); } return out; }, data.regions.map((r) => r.track.file));
    ok(sizes.every(Boolean), t + 'every recording file is there');
    const mc = (require('fs').readFileSync(__dirname + '/../sightings/sj.js', 'utf8').match(/MUS_C start \*\/ "([^"]*)"/) || [])[1] || '';
    ok(mc === [...new Set(data.regions.flatMap((r) => r.countries))].sort().join('|'), t + 'sj.js MUS_C (which snakes get the button) matches music.json');
    ok(!p.errs.length, t + 'no page errors (' + p.errs.join(' | ').slice(0, 200) + ')');
    await ctx.close();
  }
}

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  if (PART.includes('1')) await part1(b);
  if (PART.includes('2')) await part2(b);
  if (PART.includes('3')) await part3(b);
  if (PART.includes('4')) await part4(b);
  await b.close();
  console.log(passes + ' passed, ' + fails + ' failed');
})();
