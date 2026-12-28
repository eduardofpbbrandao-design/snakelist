// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/sightings-community.js [screenshot-dir]
// v6.94 (8 Dec 2026) Community Sightings + Species Discovered + public profiles (sightings/community.js):
// the three sections, opt-in sharing (default OFF), what a public document may contain, hiding species, distinct-member
// counts, search and filters, profiles, the honest "opens soon" state, phones (360 px) and dark mode.
// The backend is a TEST DOUBLE (window.__SJ_COMMUNITY_MOCK, injected here before the page loads - never in SnakeList).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 74 }); };
const STATE = { done: ['boa-constrictor', 'python-regius', 'natrix-natrix', 'vipera-berus', 'naja-naja'], wish: [], follow: [], notes: {} };
const ALLOWED = ['uid', 'public', 'species', 'name', 'sci', 'family', 'country', 'region', 'month', 'status', 'photo', 'at'].sort().join(',');

// the test double: the same calls as the Firestore adapter in community.js, kept in memory, with every commit recorded
function mockScript(seed) {
  const store = {}, commits = [], NOW = '__NOW__';
  const jpeg = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 320, 240); g.addColorStop(0, '#5d7a3a'); g.addColorStop(1, '#c9a35a'); x.fillStyle = g; x.fillRect(0, 0, 320, 240); x.fillStyle = '#3b2f1c'; x.beginPath(); x.ellipse(160, 130, 90, 22, 0.3, 0, 7); x.fill(); return c.toDataURL('image/jpeg', 0.8); };
  const put = (p, d) => { store[p] = JSON.parse(JSON.stringify(d)); };
  if (seed) {
    const S = (uid, n, sp, o) => put('publicSightings/' + uid + '_SLO-' + n, Object.assign({ uid, public: true, species: sp.id, name: sp.name, sci: sp.sci, family: sp.fam, country: 'Costa Rica', region: '', month: '2026-10', status: 'unverified', photo: '', at: '2026-11-01' }, o || {}));
    const boa = { id: 'boa-constrictor', name: 'Boa Constrictor', sci: 'Boa constrictor', fam: 'Boidae' }, nat = { id: 'natrix-natrix', name: 'Grass Snake', sci: 'Natrix natrix', fam: 'Natricidae' },
      pyr = { id: 'python-regius', name: 'Ball Python', sci: 'Python regius', fam: 'Pythonidae' }, vip = { id: 'vipera-berus', name: 'European Adder', sci: 'Vipera berus', fam: 'Viperidae' };
    [['u1', 'SnakeScout', 'snake', 0, [boa, nat, vip]], ['u2', 'RiverRanger', 'initial', 4, [boa, pyr]], ['u3', 'Herp_Kid', 'initial', 3, [nat]]].forEach(([uid, name, avatar, color, sps]) => {
      put('publicProfiles/' + uid, { uid, public: true, name, avatar, color, species: sps.length, updatedAt: '2026-11-01' });
      put('publicCollections/' + uid, { uid, public: true, ids: sps.map((s) => s.id).join(','), count: sps.length, updatedAt: '2026-11-01' });
    });
    // SnakeScout saw the Boa three times: still ONE member for the Boa
    S('u1', 'A1', boa, { month: '2026-09' }); S('u1', 'A2', boa, { month: '2026-10', photo: 'PHOTO' }); S('u1', 'A3', boa, { month: '2025-04' });
    S('u1', 'A4', nat, { country: 'Portugal', region: 'Lisbon', month: '2026-05', status: 'photo', photo: 'PHOTO' });
    S('u1', 'A5', vip, { country: 'United Kingdom', month: '2025-07' });
    S('u2', 'B1', boa, { country: 'Panama', month: '2026-11' });
    S('u2', 'B2', pyr, { country: 'Ghana', month: '2024', status: 'verified' });
    S('u3', 'C1', nat, { country: 'Spain', month: '2026-06', status: 'needs-id' });
    // a member who switched sharing off long ago but whose old sighting is still in the store: never shown
    S('ghost', 'G1', boa, { country: 'Brazil' });
  }
  let photo = null;
  const fill = (d) => { const c = JSON.parse(JSON.stringify(d)); if (c.photo === 'PHOTO') c.photo = photo || (photo = jpeg()); return c; };
  const rows = (pre, f) => Promise.resolve(Object.keys(store).filter((k) => k.indexOf(pre) === 0 && (!f || f(store[k]))).map((k) => Object.assign(fill(store[k]), { _id: k.slice(pre.length) })));
  const M = {
    me: () => 'me-uid',
    profiles: () => rows('publicProfiles/', (d) => d.public === true),
    collections: () => rows('publicCollections/', (d) => d.public === true),
    sightings: () => rows('publicSightings/', (d) => d.public === true),
    mySightings: (uid) => rows('publicSightings/', (d) => d.uid === uid && d.public === true),
    counts: () => Promise.resolve(window.__SJ_MOCK_COUNTS || []),
    mySettings: (uid) => Promise.resolve(store['communitySettings/' + uid] || null),
    commit: (groups) => {
      groups.forEach((ops) => ops.forEach((o) => {
        const fix = (d) => { const c = {}; Object.keys(d).forEach((k) => { c[k] = d[k] === NOW ? '2026-12-08T12:00:00Z' : d[k]; }); return c; };
        commits.push(JSON.parse(JSON.stringify(o)));
        if (o.del) delete store[o.del]; else if (o.merge) store[o.merge] = Object.assign({}, store[o.merge] || {}, fix(o.data)); else store[o.set] = fix(o.data);
      }));
      return Promise.resolve();
    },
    _store: store, _commits: commits
  };
  window.__SJ_COMMUNITY_MOCK = M;
}

async function open(b, vp, opts) {
  opts = opts || {};
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, colorScheme: opts.dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  p.outside = [];
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => { p.outside.push(r.request().url()); return r.abort(); });
  await p.addInitScript((a) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (a.dark) localStorage.setItem('snakelist.theme', 'dark');
    if (!localStorage.getItem('sl-test-seeded')) { localStorage.setItem('sl-web-state', a.st); localStorage.setItem('sl-test-seeded', '1'); }
  }, { st: JSON.stringify(STATE), dark: !!opts.dark });
  if (opts.mock) await p.addInitScript(mockScript, opts.seed !== false);
  await p.goto(BASE + 'index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  return { ctx, p };
}
async function toSightings(p) {
  await p.evaluate(() => document.getElementById('tab-sightings').click());
  await p.waitForFunction(() => window.SL_SJ && window.SL_SJ.ready, null, { timeout: 20000 });
  // p25b (25 Dec 2026, request 10 section 5): Sightings opens on Explore now - these checks start in My Sightings
  await p.click('#sj-tab-mine');
  await p.waitForTimeout(300);
}
async function section(p, id, wait) {
  // p22 (22 Dec): Community Sightings opens on real iNaturalist observations; the members' part is its "SnakeList members"
  // switch, and Species Discovered is reached from there (no longer a section of its own)
  if (id === 'discovered') await p.evaluate(() => window.SL_SJ.show('discovered', { push: true }));
  // p25b: the members' part is Explore > Feed > "SnakeList members" (Community Sightings is no longer a tab of its own)
  else if (id === 'community') { await p.click('#sj-tab-explore'); await p.waitForSelector('#sj-root [data-ix="xview"][data-v="feed"]', { timeout: 15000 }); if (await p.getAttribute('#sj-root [data-ix="xview"][data-v="feed"]', 'aria-pressed') !== 'true') await p.click('#sj-root [data-ix="xview"][data-v="feed"]'); }
  else await p.click('#sj-tab-' + id);
  if (id === 'community') { await p.waitForSelector('#sj-root [data-ix="src"][data-v="sl"]', { timeout: 15000 }); if (await p.getAttribute('#sj-root [data-ix="src"][data-v="sl"]', 'aria-pressed') !== 'true') await p.click('#sj-root [data-ix="src"][data-v="sl"]'); }
  if (wait) await p.waitForFunction((w) => !!document.querySelector(w), wait, { timeout: 15000 });
  await p.waitForTimeout(250);
}
const text = (p, s) => p.evaluate((s) => (document.querySelector(s) || {}).textContent || '', s).then((t) => t.replace(/\s+/g, ' '));
const noScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
// three journal sightings: two Public (one with notes + exact coordinates + time), one Private with a photo
async function addRecords(p) {
  return p.evaluate(() => {
    const S = window.SL_SJ;
    const a = S.create({ species: 'boa-constrictor', date: { prec: 'day', iso: '2026-11-14' }, time: '06:40', loc: { lat: 10.54321, lng: -83.50432, method: 'gps', text: 'Tortuguero, Limón, Costa Rica', country: 'Costa Rica' }, privacy: 'public-approx', notes: 'Behind the ranger station, next to my house', conf: 'sure' }, ['data:image/jpeg;base64,' + 'A'.repeat(300)]).rec;
    const b = S.create({ species: 'boa-constrictor', date: { prec: 'month', iso: '2026-10' }, loc: { text: 'Limón, Costa Rica', country: 'Costa Rica' }, privacy: 'public-exact' }).rec;
    const c = S.create({ species: 'python-regius', date: { prec: 'day', iso: '2026-01-02' }, loc: { lat: 5.6, lng: -0.19, method: 'map', text: 'Accra, Ghana' }, privacy: 'private', notes: 'secret' }).rec;
    const d = S.create({ species: 'natrix-natrix', date: { prec: 'year', iso: '2025' }, loc: { text: 'Sintra, Lisbon, Portugal', country: 'Portugal' }, privacy: 'public-approx' }).rec;
    return { a: a.id, b: b.id, c: c.id, d: d.id };
  });
}
async function saveSettings(p) {
  await p.click('#sjc-save');
  await p.waitForFunction(() => !document.querySelector('.sj-sheet-wrap') || /Saved on this device/.test((document.getElementById('sjc-msg') || {}).textContent || ''), null, { timeout: 15000 });
  await p.waitForTimeout(400);
}

(async () => {
  const b = await chromium.launch();

  // ================================================================== backend not there (the real situation until the rules are deployed)
  {
    const { ctx, p } = await open(b, { width: 1280, height: 860 });
    const before = await p.evaluate(() => [localStorage.getItem('sl-web-state'), localStorage.getItem('sl-sj-records')]);
    await toSightings(p);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#sj-nav [role=tab]')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
    ok(tabs.length === 2 && /^Explore/.test(tabs[0]) && /^My Sightings/.test(tabs[1]), 'p25b: two main sections: Explore (Feed / Map: iNaturalist + SnakeList members), My Sightings (' + tabs.join(' | ') + ')');
    const chips = await p.evaluate(() => [...document.querySelectorAll('#sj-subnav [data-sub]')].map((b) => b.textContent.trim()));
    ok(chips.join(',') === 'Journal,Map,Favourites,Seen list' && await p.isVisible('#sj-subnav'), 'My Sightings keeps Journal / Map / Favourites / Seen list as chips (no extra tabs)');
    await p.click('#sj-tab-map'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => window.SL_SJ.sub() === 'map' && document.querySelector('#sj-tab-mine').getAttribute('aria-selected') === 'true'), 'the Map chip opens the sightings map inside My Sightings');
    await p.click('#sj-tab-seen'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.documentElement.classList.contains('sj-panel') && document.querySelectorAll('#grid .card.done').length >= 4), 'the Seen list chip still shows the Seen cards');
    await p.click('#sj-tab-journal'); await p.waitForTimeout(300);
    await section(p, 'community', '.sjc-soon');
    const t = await text(p, '#sj-root');
    ok(/Community sharing opens soon/.test(t) && /nothing is uploaded/.test(t), 'backend unavailable: Community Sightings says "Community sharing opens soon" and nothing is uploaded');
    ok(await p.evaluate(() => document.querySelectorAll('.sjc-card, .sjc-person, .sjc-dcard').length === 0), 'backend unavailable: no made-up members or sightings are shown');
    ok(!(await p.isVisible('#sj-subnav')), 'the My Sightings chips are put away in the other sections');
    await section(p, 'discovered', '.sjc-soon');
    ok(/Community sharing opens soon/.test(await text(p, '#sj-root')), 'backend unavailable: Species Discovered says it opens soon too');
    await p.click('#sj-root [data-c="settings"]'); await p.waitForSelector('#sjc-share');
    await p.click('#sjc-share'); await saveSettings(p);
    ok(/opens soon - nothing has been uploaded/.test(await text(p, '#sjc-msg')), 'switching sharing on while the backend is missing: "saved on this device ... nothing has been uploaded"');
    await p.keyboard.press('Escape');
    ok(!p.outside.some((u) => /firestore\.googleapis|firebaseio/.test(u)), 'no Firestore data request was sent');
    const after = await p.evaluate(() => [localStorage.getItem('sl-web-state'), localStorage.getItem('sl-sj-records')]);
    ok(after[0] === before[0], 'sl-web-state is untouched');
    ok(p.errs.length === 0, 'no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
    await ctx.close();
  }

  // ================================================================== with the test backend - desktop, light
  for (const dark of [false, true]) {
    const tag = dark ? 'desktop dark' : 'desktop';
    const { ctx, p } = await open(b, { width: 1280, height: 860 }, { mock: true, dark });
    await toSightings(p);
    const ids = await addRecords(p);
    await section(p, 'community', '.sjc-card');
    await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView());
    if (!dark) {
      // ---- the opt-in switches start OFF
      await p.click('#sj-root [data-c="settings"]'); await p.waitForSelector('#sjc-share');
      const sw = await p.evaluate(() => ({ share: document.getElementById('sjc-share').getAttribute('aria-checked'), photos: document.getElementById('sjc-photos').getAttribute('aria-checked'), young: document.getElementById('sjc-young').getAttribute('aria-checked'),
        boxes: Object.fromEntries([...document.querySelectorAll('[data-sp]')].map((c) => [c.getAttribute('data-sp'), c.checked])) }));
      ok(sw.share === 'false' && sw.photos === 'false', 'opt-in: "Share my collection" and "Share my photos" start OFF');
      ok(sw.young === 'true', 'Extra-safe (country only) starts ON');
      ok(sw.boxes['boa-constrictor'] === true && sw.boxes['natrix-natrix'] === true && sw.boxes['vipera-berus'] === false && sw.boxes['naja-naja'] === false && sw.boxes['python-regius'] === false,
        'marking a snake Seen does not make it public: only species with a Public sighting are ticked');
      ok(await p.evaluate(() => Object.keys(window.__SJ_COMMUNITY_MOCK._store).every((k) => k.indexOf('me-uid') < 0)), 'nothing of mine is public before I switch sharing on');
      await p.waitForTimeout(600); await shot(p, 'after-settings-desktop-light');
      // ---- switch on and publish
      await p.fill('#sjc-nick', 'Eddie Herper');
      await p.click('#sjc-share'); await saveSettings(p);
      const st = await p.evaluate(() => window.__SJ_COMMUNITY_MOCK._store);
      const mine = Object.keys(st).filter((k) => /^publicSightings\/me-uid_/.test(k)).map((k) => st[k]);
      ok(mine.length === 3, 'publishing shares exactly the 3 Public sightings (the Private one stays private): ' + mine.length);
      ok(mine.every((d) => Object.keys(d).sort().join(',') === ALLOWED), 'each public sighting has only the allowed fields (no notes, coordinates, time, owner name)');
      const blob = JSON.stringify(Object.keys(st).filter((k) => /^public/.test(k)).map((k) => st[k]));
      ok(!/ranger station|secret|10\.54|83\.50|06:40|Tortuguero|"lat"|"lng"|"notes"|"time"|"loc"/.test(blob), 'no notes, coordinates, time or town anywhere in the public documents');
      const boa1 = st['publicSightings/me-uid_' + ids.a];
      ok(boa1 && boa1.month === '2026-11' && boa1.region === '' && boa1.country === 'Costa Rica' && boa1.photo === '' && boa1.status !== 'verified', 'a day becomes its month, Extra-safe gives no region, photos not shared unless chosen, never "verified"');
      ok(st['publicSightings/me-uid_' + ids.d].month === '2025', 'a year-only date stays a year');
      const col = st['publicCollections/me-uid'];
      ok(col && col.ids === 'boa-constrictor,natrix-natrix' && col.count === 2, 'the public collection holds only the shared species, once each (' + (col && col.ids) + ')');
      ok(st['publicProfiles/me-uid'] && st['publicProfiles/me-uid'].name === 'Eddie Herper' && st['publicProfiles/me-uid'].species === 2 && !('email' in st['publicProfiles/me-uid']), 'the public profile: nickname, avatar, species count - no e-mail or photo');
      ok(st['communitySettings/me-uid'].share === true && st['communitySettings/me-uid'].young === true, 'the private settings document says share on, extra-safe on');
      // ---- Extra-safe off: a region (the middle part of "Town, Region, Country") - never the town
      await p.click('#sj-root [data-c="settings"]'); await p.waitForSelector('#sjc-young');
      await p.click('#sjc-young'); await saveSettings(p);
      const st2 = await p.evaluate(() => window.__SJ_COMMUNITY_MOCK._store);
      ok(st2['publicSightings/me-uid_' + ids.a].region === 'Limón' && st2['publicSightings/me-uid_' + ids.d].region === 'Lisbon' && st2['publicSightings/me-uid_' + ids.b].region === '', 'with Extra-safe off: region only (Limón, Lisbon), never the town');
      // ---- hide a species
      await p.click('#sj-root [data-c="settings"]'); await p.waitForSelector('#sjc-share');
      await p.uncheck('[data-sp="boa-constrictor"]'); await p.check('[data-sp="vipera-berus"]'); await saveSettings(p);
      const st3 = await p.evaluate(() => window.__SJ_COMMUNITY_MOCK._store);
      ok(st3['publicCollections/me-uid'].ids === 'natrix-natrix,vipera-berus', 'hiding the Boa removes it from the public collection; ticking the Adder adds it (' + st3['publicCollections/me-uid'].ids + ')');
      ok(!st3['publicSightings/me-uid_' + ids.a] && !st3['publicSightings/me-uid_' + ids.b], "the hidden species' sightings are taken down");
      ok(st3['communitySettings/me-uid'].hidden.indexOf('boa-constrictor') >= 0, 'the hidden species is remembered in the private settings');
      ok(await p.evaluate(() => window.SL_SJ.get(window.SL_SJ.all().find((r) => r.species === 'boa-constrictor').id).privacy === 'public-approx'), 'hiding does not change the journal record itself');
    }

    // ---- community feed: search and filters
    await p.click('#sj-root [data-c="reload"]'); await p.waitForSelector('.sjc-card');
    const nAll = await p.$$eval('#sjc-list .sjc-card', (e) => e.length);
    ok(nAll >= 8 && !(await text(p, '#sjc-list')).includes('Brazil'), tag + ': the feed shows shared sightings (' + nAll + '), never one whose owner stopped sharing');
    await p.selectOption('#sjc-fam', 'Natricidae'); await p.waitForTimeout(200);
    ok(await p.$$eval('#sjc-list .sjc-card .sj-name', (e) => e.length > 0 && e.every((x) => /Grass Snake/.test(x.textContent))), tag + ': family filter (Natricidae) shows only Grass Snakes');
    await p.selectOption('#sjc-fam', ''); await p.selectOption('#sjc-st', 'verified'); await p.waitForTimeout(200);
    ok(await p.$$eval('#sjc-list .sjc-card', (e) => e.length === 1 && /Ball Python/.test(e[0].textContent) && /Verified/.test(e[0].textContent)), tag + ': verification filter shows the reviewer-verified Ball Python only');
    await p.selectOption('#sjc-st', ''); await p.selectOption('#sjc-country', 'Portugal'); await p.waitForTimeout(200);
    ok(await p.$$eval('#sjc-list .sjc-card', (e) => e.length >= 1 && e.every((x) => /Portugal/.test(x.textContent))), tag + ': country filter');
    await p.selectOption('#sjc-country', ''); await p.selectOption('#sjc-year', '2025'); await p.waitForTimeout(200);
    ok(await p.$$eval('#sjc-list .sjc-card', (e) => e.length >= 1 && e.every((x) => /2025/.test(x.textContent))), tag + ': date (year) filter');
    await p.selectOption('#sjc-year', '');
    await p.fill('#sjc-q', 'RiverRanger'); await p.waitForTimeout(200);
    ok(await p.$$eval('#sjc-list .sjc-card', (e) => e.length === 2 && e.every((x) => /RiverRanger/.test(x.textContent))), tag + ': search by display name');
    await p.fill('#sjc-q', 'adder'); await p.waitForTimeout(200);
    ok(await p.$$eval('#sjc-list .sjc-card .sj-name', (e) => e.length >= 1 && e.every((x) => /Adder/.test(x.textContent))), tag + ': search by species');
    await p.fill('#sjc-q', '');
    if (!dark) await shot(p, 'after-community-desktop-light'); else await shot(p, 'after-community-desktop-dark');
    // members + account search
    await p.click('[data-ct="members"]'); await p.waitForSelector('.sjc-person');
    await p.fill('#sjc-who', 'kid'); await p.waitForTimeout(200);
    ok(await p.$$eval('.sjc-person', (e) => e.length === 1 && /Herp_Kid/.test(e[0].textContent)), tag + ': account search by nickname');
    await p.fill('#sjc-who', '');
    // ---- a profile
    await p.click('.sjc-person:has-text("SnakeScout")'); await p.waitForSelector('.sjc-card-acct');
    const prof = await text(p, '#sj-root');
    ok(/SnakeScout/.test(prof) && /3\s*Species shared/.test(prof) && /5\s*Public sightings/.test(prof), tag + ': profile shows the nickname, species shared (3) and public sightings (5)');
    ok(await p.$$eval('.sjc-grid .sjc-sp', (e) => e.length === 3) && await p.$$eval('.sjc-photo img', (e) => e.length === 2), tag + ': profile shows the public collection (3 species) and the wildlife photos (2)');
    ok(/Wildlife photographer/.test(prof) && /First shared sighting/.test(prof), tag + ': public milestones worked out from the public data');
    ok(await p.evaluate(() => !document.querySelector('.sjc-card-acct img') && !/@/.test(document.querySelector('.sjc-card-acct').textContent)), tag + ': no photo of the person and no e-mail on the account card');
    await shot(p, 'after-profile-desktop' + (dark ? '-dark' : '-light'));
    await p.click('.sjc-grid .sjc-sp:has-text("Boa")'); await p.waitForTimeout(900);
    ok(await p.evaluate(() => { const m = document.getElementById('map-sheet'); return m && m.classList.contains('open') && /Boa constrictor/i.test(m.textContent); }), tag + ': clicking a species opens its SnakeList species page');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.evaluate(() => { const m = document.getElementById('map-sheet'); if (m && m.classList.contains('open')) { const x = m.querySelector('[aria-label*="Close"], .close, .sheet-close'); if (x) x.click(); } });
    await p.waitForTimeout(300);
    await p.click('[data-c="back"]'); await p.waitForSelector('.sjc-me');

    // ---- species discovered: distinct members
    await section(p, 'discovered', '.sjc-dcard');
    const per = await p.$$eval('.sjc-dcard', (e) => Object.fromEntries(e.map((x) => [x.getAttribute('data-species'), +x.querySelector('[data-users]').getAttribute('data-users')])));
    ok(per['boa-constrictor'] === (dark ? 2 : 2), tag + ': Boa Constrictor = 2 members, although SnakeScout shared it 3 times (never double counted)');
    ok(per['natrix-natrix'] === (dark ? 2 : 3) && per['python-regius'] === 1, tag + ': Grass Snake / Ball Python counted per member (' + JSON.stringify(per) + ')');
    ok(await p.$$eval('.sjc-dcard', (e) => e.every((x) => x.querySelector('.sj-ph') && x.querySelector('.sjc-sp-t b') && x.querySelector('.sjc-sp-t i'))), tag + ': each species card has a photo, a common name and a scientific name');
    await p.fill('#sjc-dq', 'python'); await p.waitForTimeout(200);
    ok(await p.$$eval('.sjc-dcard', (e) => e.length === 1), tag + ': species search in Species Discovered');
    await p.fill('#sjc-dq', ''); await p.selectOption('#sjc-dfam', 'Boidae'); await p.waitForTimeout(200);
    ok(await p.$$eval('.sjc-dcard', (e) => e.length === 1 && e[0].getAttribute('data-species') === 'boa-constrictor'), tag + ': family filter in Species Discovered');
    await p.selectOption('#sjc-dfam', '');
    await shot(p, 'after-discovered-desktop' + (dark ? '-dark' : '-light'));
    await p.click('.sjc-dcard[data-species="boa-constrictor"] [data-c="obs"]'); await p.waitForSelector('.sjc-active');
    ok(await p.$$eval('#sjc-list .sjc-card .sj-name', (e) => e.length === 4 && e.every((x) => /Boa/.test(x.textContent))), tag + ': "public sightings" opens the eligible public observations of that species (4)');
    // server-side counts (the Cloud Function) are used when they exist
    await p.evaluate(() => { window.__SJ_MOCK_COUNTS = [{ _id: 'boa-constrictor', users: 7 }]; window.SL_SJC.reload(); });
    await section(p, 'discovered', '.sjc-dcard');
    ok(await p.$eval('.sjc-dcard[data-species="boa-constrictor"] [data-users]', (e) => e.getAttribute('data-users') === '7'), tag + ': the speciesCounts from the Cloud Function are shown when present');
    await p.evaluate(() => { window.__SJ_MOCK_COUNTS = []; window.SL_SJC.reload(); });

    if (!dark) {
      // ---- sharing off: everything of mine goes
      await section(p, 'community', '.sjc-me');
      await p.click('#sj-root [data-c="settings"]'); await p.waitForSelector('#sjc-share');
      await p.click('#sjc-share'); await saveSettings(p);
      const st4 = await p.evaluate(() => window.__SJ_COMMUNITY_MOCK._store);
      ok(!Object.keys(st4).some((k) => /^public(Profiles|Collections|Sightings)\/me-uid/.test(k)) && st4['communitySettings/me-uid'].share === false, 'switching sharing off deletes my profile, collection and every shared sighting');
      ok(await p.evaluate(() => window.SL_SJ.all().length === 4), 'the journal keeps all 4 sightings');
    }
    ok(p.errs.length === 0, tag + ': no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
    await ctx.close();
  }

  // ================================================================== phones (360 px), light and dark
  for (const dark of [false, true]) {
    const tag = 'phone 360' + (dark ? ' dark' : '');
    const { ctx, p } = await open(b, { width: 360, height: 760 }, { mock: true, dark });
    await toSightings(p);
    await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView());
    ok(await noScroll(p), tag + ': My Sightings fits (no horizontal scroll)');
    const navOk = await p.evaluate(() => [...document.querySelectorAll('#sj-nav [role=tab]')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; }));
    ok(navOk, tag + ': both section tabs are fully on screen');
    await section(p, 'community', '.sjc-card'); await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView());
    ok(await noScroll(p), tag + ': Community Sightings fits');
    await shot(p, 'after-community-phone' + (dark ? '-dark' : '-light'));
    await p.click('.sjc-by'); await p.waitForSelector('.sjc-card-acct'); await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView());
    ok(await noScroll(p), tag + ': a profile fits');
    await shot(p, 'after-profile-phone' + (dark ? '-dark' : '-light'));
    await section(p, 'discovered', '.sjc-dcard'); await p.evaluate(() => document.getElementById('sj-nav').scrollIntoView());
    ok(await noScroll(p), tag + ': Species Discovered fits');
    await shot(p, 'after-discovered-phone' + (dark ? '-dark' : '-light'));
    await section(p, 'community', '.sjc-me');
    await p.click('#sj-root [data-c="settings"]'); await p.waitForSelector('#sjc-share');
    await p.waitForTimeout(600);
    ok(await noScroll(p), tag + ': the sharing settings fit');
    await shot(p, 'after-settings-phone' + (dark ? '-dark' : '-light'));
    if (dark) {
      const bg = await p.evaluate(() => getComputedStyle(document.querySelector('.sj-sheet')).backgroundColor);
      const lum = bg.match(/\d+/g).slice(0, 3).map(Number).reduce((a, x) => a + x, 0) / 3;
      ok(lum < 90, tag + ': dark mode - the settings sheet is dark (' + bg + ')');
    }
    ok(p.errs.length === 0, tag + ': no page errors' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(`\nsightings-community: ${passes} passed, ${fails} failed`);
})().catch((e) => { console.error(e); process.exit(1); });
