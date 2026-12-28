// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT), then
//   PORT=<port> node tests/feat-journal-quiz-cam.js [screenshot-dir]        (CAM=0 skips the camera's real recogniser run)
// H19-H24 (5 Dec 2026):
//  * My Sightings > Journal: every encounter by date (newest year first), your numbers (species, encounters, families,
//    countries, venomous, with your photo), a filter; Edit opens the Mark seen panel on THAT encounter and saving updates
//    the journal; the view is remembered after a reload; the Species Checklist never shows it; it never changes what is saved.
//  * Mark seen panel: the snake's photo in the header; Today / Yesterday set an exact date in one tap.
//  * Quiz > Name that snake / Venomous or harmless?: a round of 10 photos, progress, feedback, results with the snakes to
//    look at again; keys 1-4 answer; switching tabs keeps the round; a perfect round counts for the new achievements
//    (Photo Detective, Venom Spotter) and every round for the quiz-round achievements; the counters are per account
//    (sl-quiz- prefix) and synced (max-merge).
//  * Camera: a confidence level, a meter per match, a loud warning when a likely match is dangerously venomous, and
//    "Try another photo"; choosing a photo counts for the camera achievements (it never did: it listened to a button).
//  * Species pages: a WebPage in the structured data, about / mainEntity the page's Taxon, with dateModified and the
//    photo's credit and licence; every species page's JSON-LD parses.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const ROOT = path.join(__dirname, '..');
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const STATE = { done: ['boa-constrictor', 'python-regius', 'natrix-natrix', 'vipera-berus'], wish: [], follow: [],
  notes: { 'boa-constrictor': { iso: '2024-05-12', when: '12 May 2024', where: 'Tortuguero, Costa Rica' },
    'python-regius': { iso: '2023-08', when: 'Aug 2023', where: 'Accra, Ghana', more: JSON.stringify([{ iso: '2022-01-03', where: 'Kumasi, Ghana', cond: 'dead' }]), n: '2' },
    'natrix-natrix': { where: 'Sintra, Portugal' } } };

async function open(b, vp, extra) {
  const phone = vp.width < 600;
  const ctx = await b.newContext(Object.assign({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone }, extra || {}));
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((st) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (!localStorage.getItem('sl-test-seeded')) { localStorage.setItem('sl-web-state', st); localStorage.setItem('sl-test-seeded', '1'); }
  }, JSON.stringify(STATE));
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  return { ctx, p };
}
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };

(async () => {
  // ---- species pages: structured data (no browser needed) ----
  {
    let pages = 0, bad = 0, wp = 0;
    for (const f of fs.readdirSync(path.join(ROOT, 'species'))) {
      if (!f.endsWith('.html')) continue;
      const s = fs.readFileSync(path.join(ROOT, 'species', f), 'utf8');
      const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g; let m;
      while ((m = re.exec(s))) { pages++; let d; try { d = JSON.parse(m[1]); } catch (e) { bad++; continue; } (Array.isArray(d) ? d : [d]).forEach((x) => { if (x['@type'] === 'WebPage' && x.mainEntity) wp++; }); }
    }
    ok(bad === 0, 'every species-page JSON-LD block parses (' + pages + ' blocks, ' + bad + ' bad)');
    ok(wp >= 4000, 'species pages carry a WebPage about their Taxon (' + wp + ')');
    const s = fs.readFileSync(path.join(ROOT, 'species', 'boa-constrictor.html'), 'utf8');
    const d = JSON.parse(s.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const W = d.find((x) => x['@type'] === 'WebPage'), T = d.find((x) => x['@type'] === 'Taxon');
    ok(W && T && W.mainEntity['@id'] === T['@id'] && W.about['@id'] === T['@id'], 'Boa constrictor: WebPage.mainEntity/about point at its Taxon');
    ok(W && /^\d{4}-\d\d-\d\d$/.test(W.dateModified) && W.url === 'https://snakelist.com/species/boa-constrictor', 'Boa constrictor: dateModified is an ISO date, url is the canonical one');
    // v7.09 tidy: Boa constrictor's only photo (iNaturalist CC BY-SA) is hidden by the licence policy (photo-index "hidden"),
    // so its page shows no photo and must not claim one; the photo + credit + licence check uses a species that has a photo
    ok(W && !W.primaryImageOfPage, 'Boa constrictor: no photo entry (its only photo is hidden by the licence policy)');
    { const s2 = fs.readFileSync(path.join(ROOT, 'species', 'ball-python-python-regius.html'), 'utf8');
      const W2 = JSON.parse(s2.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).find((x) => x['@type'] === 'WebPage');
      ok(W2 && W2.primaryImageOfPage && W2.primaryImageOfPage.creditText && /creativecommons\.org/.test(W2.primaryImageOfPage.license || ''), 'Ball Python: the photo with its credit and licence'); }
    ok(s.includes('<link rel="canonical" href="https://snakelist.com/species/boa-constrictor">'), 'Boa constrictor: canonical link');
    const app = fs.readFileSync(path.join(ROOT, 'snakelist-synced.html'), 'utf8');
    ok(/ACCT_PRE = \[[^\]]*"sl-quiz-"/.test(app) && /"sl-quiz-photo-perfect", "sl-quiz-venom-perfect"\]/.test(app), 'the photo-quiz counters are per account (sl-quiz-) and synced like the other quiz counters');
  }
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const vp of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const tag = vp.width + 'x' + vp.height; console.log('--- ' + tag);
    const { ctx, p } = await open(b, vp);
    // ---- Journal ----
    const before = await p.evaluate(() => localStorage.getItem('sl-web-state'));
    await p.click('#tab-sightings'); await p.waitForTimeout(300); await p.evaluate(() => { const t = document.getElementById('sj-tab-seen'); if (t) t.click(); }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('jv-bar').hidden && document.getElementById('jv').hidden), tag + ': My Sightings shows Cards / Journal, Cards first');
    await p.click('#jv-bar [data-v="journal"]'); await p.waitForTimeout(400);
    const J = await p.evaluate(() => ({ grid: getComputedStyle(document.getElementById('grid')).display, n: document.querySelectorAll('#jv .jv-e').length,
      stats: [...document.querySelectorAll('.jv-stat b')].map((e) => e.textContent), years: [...document.querySelectorAll('#jv .jv-year')].map((e) => e.firstChild.textContent) }));
    ok(J.grid === 'none' && J.n === 5, tag + ': Journal replaces the cards: 4 encounters + 1 snake with no details (' + J.n + ')');
    ok(J.stats.join(',') === '4,4,4,3,1,0', tag + ': numbers: 4 species, 4 encounters, 4 families, 3 countries, 1 venomous, 0 with your photos (' + J.stats + ')');
    ok(J.years.join(',') === '2024,2023,2022,Date not recorded,Seen, no details yet', tag + ': newest year first, undated and no-details last (' + J.years + ')');
    await shot(p, 'journal-' + tag);
    await p.evaluate(() => [...document.querySelectorAll('#jv .jv-edit')].find((x) => x.dataset.id === 'python-regius' && x.dataset.k === '1').click());
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.getElementById('note-sheet').classList.contains('open') && document.getElementById('note-where').value === 'Kumasi, Ghana'), tag + ': Edit opens Mark seen on that encounter (Kumasi)');
    await p.fill('#note-where', 'Kumasi, Ashanti, Ghana'); await p.click('#note-save'); await p.waitForTimeout(600);
    ok(await p.evaluate(() => [...document.querySelectorAll('#jv .jv-where span')].some((e) => e.textContent === 'Kumasi, Ashanti, Ghana')), tag + ': saving updates the journal');
    await p.fill('#jv-q', 'ghana'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => document.querySelectorAll('#jv .jv-e').length === 2), tag + ': the filter finds the 2 Ghana encounters');
    await p.click('#tab-guide'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.getElementById('jv').hidden && getComputedStyle(document.getElementById('grid')).display !== 'none' && document.getElementById('jv-bar').hidden), tag + ': the Species Checklist shows no journal');
    const after = JSON.parse(await p.evaluate(() => localStorage.getItem('sl-web-state')));
    ok(after.done.length === 4 && JSON.stringify(after.notes['boa-constrictor']) === JSON.stringify(JSON.parse(before).notes['boa-constrictor']), tag + ': the journal changed nothing but the edited encounter');
    // ---- Mark seen: photo in the header, Today / Yesterday ----
    await p.evaluate(() => { const c = document.querySelector('#grid .card[data-id="vipera-berus"]'); c.scrollIntoView({ block: 'center' }); c.querySelector('.note-btn').click(); });
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelector('#note-sheet .note-head').classList.contains('has-th') && /url\(/.test(document.querySelector('.note-th').style.backgroundImage)), tag + ': Mark seen shows the snake\'s photo');
    await p.click('.note-quick [data-d="0"]');
    const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    ok(await p.evaluate((t) => document.getElementById('note-prec').value === 'day' && document.getElementById('note-date').value === t, today), tag + ': Today sets an exact date');
    await shot(p, 'markseen-' + tag);
    await p.click('#note-cancel'); await p.waitForTimeout(300); // (changed fields: the first Cancel asks to confirm)
    if (await p.evaluate(() => document.getElementById('note-sheet').classList.contains('open'))) { await p.click('#note-cancel'); await p.waitForTimeout(300); }
    ok(await p.evaluate(() => !document.getElementById('note-sheet').classList.contains('open') && !(JSON.parse(localStorage.getItem('sl-web-state')).notes || {})['vipera-berus']), tag + ': Cancel keeps nothing');
    // ---- Photo quizzes ----
    await p.waitForTimeout(500); // (Mark seen's double-tap shield swallows clicks for 450 ms after it closes - on purpose)
    await p.click('#tab-quiz'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.querySelectorAll('.pq-mode').length === 2 && [...document.querySelectorAll('.pq-mode-ph')].every((e) => /url\(/.test(e.style.backgroundImage))), tag + ': the quiz offers Name that snake and Venomous or harmless?, with photos');
    for (const mode of ['name', 'venom']) {
      await p.click('.pq-mode[data-mode="' + mode + '"]'); await p.waitForTimeout(200);
      await p.click('#pq [data-act="start"]'); await p.waitForTimeout(200);
      const q0 = await p.evaluate(() => ({ n: document.querySelectorAll('#pq .pq-choice').length, ph: /url\(/.test(document.querySelector('#pq .pq-photo').style.backgroundImage), dots: document.querySelectorAll('#pq .pq-dots i').length }));
      ok(q0.n === (mode === 'name' ? 4 : 2) && q0.ph && q0.dots === 10, tag + ' ' + mode + ': a photo, ' + q0.n + ' answers, 10 progress steps');
      if (mode === 'name') { // names are all different
        ok(await p.evaluate(() => { const t = [...document.querySelectorAll('#pq .pq-choice span')].map((e) => e.firstChild.textContent); return new Set(t).size === t.length; }), tag + ': four different names');
        await p.click('#tab-guide'); await p.click('#tab-quiz'); await p.waitForTimeout(200);
        ok(await p.evaluate(() => !document.getElementById('pq').hidden && document.getElementById('quiz-levels').hidden && !!window.SL_PQ.cur()), tag + ': another tab and back keeps the round');
      }
      for (let i = 0; i < 10; i++) { // a perfect round, answered with the keyboard
        const k = await p.evaluate(() => { const c = window.SL_PQ.cur(); const bs = [...document.querySelectorAll('#pq .pq-choice')]; return 1 + bs.findIndex((b) => b.dataset.id ? b.dataset.id === c.id : b.dataset.v === c.harm); });
        await p.keyboard.press(String(k)); await p.waitForTimeout(60);
        if (i === 0) ok(await p.evaluate(() => !!document.querySelector('#pq .pq-fb.ok') && !!document.querySelector('#pq .pq-choice.right')), tag + ' ' + mode + ': a right answer says so');
        await p.click('#pq [data-act="next"]');
      }
      await p.waitForTimeout(300);
      ok(await p.evaluate(() => /10\s*of 10/.test(document.querySelector('#pq .pq-ring').textContent) && /Perfect/.test(document.querySelector('#pq .pq-res h3').textContent)), tag + ' ' + mode + ': results: 10 of 10, perfect');
      await shot(p, 'pq-' + mode + '-' + tag);
      await p.click('#pq [data-act="back"]'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.getElementById('pq').hidden && !document.getElementById('quiz-levels').hidden), tag + ' ' + mode + ': Quiz menu goes back');
    }
    await p.waitForTimeout(1200);
    const A = await p.evaluate(() => ({ r: +localStorage.getItem('sl-quiz-rounds'), pp: +localStorage.getItem('sl-quiz-photo-perfect'), vp: +localStorage.getItem('sl-quiz-venom-perfect'), d: JSON.parse(localStorage.getItem('sl-ach-dates') || '{}') }));
    ok(A.r === 2 && A.pp === 1 && A.vp === 1, tag + ': two finished rounds, one perfect of each (' + JSON.stringify([A.r, A.pp, A.vp]) + ')');
    ok('qPhotoPerf' in A.d && 'qVenomPerf' in A.d, tag + ': Photo Detective and Venom Spotter earned');
    // reload: still earned
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__introDone && document.getElementById('grid'), null, { timeout: 90000 }); await p.waitForTimeout(800);
    ok(await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('sl-ach-dates') || '{}'); return 'qPhotoPerf' in d && 'qVenomPerf' in d && localStorage.getItem('sl-jv-view') === 'journal'; }), tag + ': after a reload: still earned, the journal view remembered');
    ok(p.errs.length === 0, tag + ': no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
    await ctx.close();
  }
  // ---- Camera (the real recogniser, on a copperhead photo, "in Kentucky") ----
  if (process.env.CAM !== '0') {
    const { ctx, p } = await open(b, { width: 1280, height: 800 }, { geolocation: { latitude: 37.5, longitude: -85.3 }, permissions: ['geolocation'] });
    await p.click('#tab-cam'); await p.click('#cam-loc-btn'); await p.waitForTimeout(1200);
    await p.setInputFiles('#cam-file-pick', path.join(ROOT, 'species-photos', 'hero', 'agkistrodon-contortrix-900.webp'));
    await p.waitForFunction(() => document.querySelector('#cam-results .cam-res, #cam-results [data-retry]'), null, { timeout: 300000 });
    await p.waitForTimeout(800);
    const C = await p.evaluate(() => ({ conf: (document.querySelector('#cam-results .cam-conf') || {}).textContent || '', warn: (document.querySelector('#cam-results .cam-warn') || {}).textContent || '',
      top: (document.querySelector('#cam-results .cam-res.top b') || {}).textContent, meters: document.querySelectorAll('#cam-results .cam-meter').length, again: !!document.querySelector('#cam-results [data-again="pick"]'),
      acts: JSON.parse(localStorage.getItem('sl-ach-acts') || '{}').cam, w: document.querySelector('#cam-panel > .cam-card').getBoundingClientRect().width }));
    ok(/confidence/i.test(C.conf), 'camera: a confidence level (' + C.conf.slice(0, 40) + ')');
    ok(/Copperhead/.test(C.top) && /dangerously venomous/i.test(C.warn), 'camera: the copperhead is the best match, with the venom warning');
    ok(C.meters === 5 && C.again, 'camera: a meter on each of the 5 matches, and Try another photo');
    ok(C.acts === 1, 'camera: choosing a photo counts for the camera achievements (' + C.acts + ')');
    ok(C.w > 600, 'camera: the card uses the panel\'s width (' + Math.round(C.w) + ' px), not the camera-trap pop-up\'s 560 px');
    await shot(p, 'camera-1280x800');
    ok(p.errs.length === 0, 'camera: no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
