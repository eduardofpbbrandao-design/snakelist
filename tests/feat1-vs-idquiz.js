// v7.04 feat1: Snake vs Snake (species comparison) + the Snake ID Challenge (Quiz > photo mode).
// Run: python3 build-site.py, serve the repo (python3 -m http.server $PORT --bind 127.0.0.1), then
//   PORT=<port> node tests/feat1-vs-idquiz.js [screenshot-dir] [--quick]
// Checks:
//  Snake vs Snake
//   * lazy: the homepage loads no features/ file; ?vs=a,b opens it once SnakeList is drawn, the URL follows every change
//     and loses ?vs when it closes; focus comes back
//   * rows only from the data: a missing fact is a "Not documented" cell; Family / Genus / Reproduction marked Differs for
//     Green Tree Python vs Emerald Tree Boa; their documented look-alike text with its source
//   * size drawing at true relative scale: each snake's drawn height / the person's height = its typical length / 170 cm
//   * swap (arrows), change and add via search, remove, max 3
//   * the map: one range shape per snake that has a range file, drawn from data/ranges
//   * entry points: the photo viewer's "Compare with another snake" (one snake + its look-alike/relative), SL_compare
//     (the Map list's Compare side by side)
//   * phones 320/360/390/430 + tablet 768 + desktop 1366: no sideways scrolling; dark theme; Extra Large text
//  Snake ID Challenge
//   * the Quiz's photo mode is the Snake ID Challenge: Beginner / Intermediate / Expert, the safety note
//   * a question: photo with the photographer's credit, 4 different names, optional hints from the data
//   * after an answer: how to recognise it / where it lives / how the 3 other choices differ, Compare opens Snake vs Snake
//   * Sharp Eyes can't be farmed: a snake already named once doesn't count again; a hinted answer doesn't count
//   * a round: accuracy, points, hints, best streak, the safety note; the original quiz still works (Where do they live)
//  * no page errors anywhere
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 8766, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv.slice(2).find((a) => !a.startsWith('--')) || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const QUICK = process.argv.includes('--quick');
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };

async function open(b, vp, url, o) {
  o = o || {};
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage(); p.errs = []; p.feat = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('request', (r) => { if (/\/features\//.test(r.url())) p.feat.push(r.url()); });
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript((o) => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
    if (o.theme) localStorage.setItem('sl-theme', o.theme);
    if (o.ts) localStorage.setItem('sl-text-size', String(o.ts));
  }, o);
  await p.goto(BASE + (url || PAGE), { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const i = document.getElementById('intro'); if (i) i.remove(); });
  if (o.theme === 'dark') { await p.evaluate(() => window.SL_SET_THEME && window.SL_SET_THEME('dark')); await p.waitForTimeout(300); }
  return { ctx, p };
}
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 78 }); };
const vsReady = (p) => p.waitForFunction(() => document.querySelector('.vs-sheet.open .vs-row') && document.querySelectorAll('.vs-sheet.open .vs-heads .vs-h:not(.picking)').length >= 2, null, { timeout: 30000 });
const heads = (p) => p.evaluate(() => [...document.querySelectorAll('.vs-heads .vs-h[data-i]')].map((h) => h.querySelector('.vs-hn b').textContent));
const noSideways = (p) => p.evaluate(() => { const c = document.querySelector('.vs-sheet.open .vs-card') || document.body; return { doc: document.documentElement.scrollWidth <= innerWidth + 1, card: c.scrollWidth <= c.clientWidth + 1, w: c.scrollWidth, cw: c.clientWidth }; });

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });

  // ---------------- Snake vs Snake: desktop, full flow ----------------
  {
    const { ctx, p } = await open(b, { width: 1366, height: 900 });
    ok(p.feat.length === 0, 'homepage: no features/ file is loaded with the homepage (' + p.feat.length + ')');
    ok(await p.evaluate(() => !window.SL_VS && typeof window.SL_VS_OPEN === 'function'), 'homepage: Snake vs Snake not loaded until used');
    await ctx.close();
  }
  {
    const { ctx, p } = await open(b, { width: 1366, height: 900 }, PAGE + '?vs=morelia-viridis,corallus-caninus');
    await vsReady(p); await p.waitForTimeout(600);
    ok(JSON.stringify(await heads(p)) === JSON.stringify(['Green Tree Python', 'Emerald Tree Boa']), '?vs=: opens Green Tree Python vs Emerald Tree Boa');
    ok(await p.evaluate(() => document.querySelectorAll('.vs-heads .vs-ph[style*="url"]').length === 2 && [...document.querySelectorAll('.vs-hn i')].map((e) => e.textContent).join() === 'Morelia viridis,Corallus caninus'), 'real photos and scientific names in the headers');
    ok(await p.evaluate(() => [...document.querySelectorAll('.vs-cr')].every((e) => /Photo: .+ · .*CC/.test(e.textContent))), 'each photo shows its photographer and licence');
    const R = await p.evaluate(() => { const o = {}; SL_VS._rows().forEach((r) => { o[r.k] = { st: r.state || '', nd: r.cells.map((c) => /Not documented/.test(c.html)) }; }); return o; });
    ok(R.fam.st === 'diff' && R.gen.st === 'diff' && R.repro.st === 'diff', 'Family, Genus and Reproduction are marked as different (' + [R.fam.st, R.gen.st, R.repro.st] + ')');
    ok(R.venom.st === 'same', 'Venom: the same (both non-venomous)');
    ok(R.len.nd[0] === false && R.len.nd[1] === true, 'typical length: documented for the python, "Not documented" for the boa (no invented number)');
    ok(await p.evaluate(() => document.querySelectorAll('.vs-row .vs-nd').length >= 3), 'missing facts are clear "Not documented" cells');
    ok(await p.evaluate(() => /live young/.test(document.querySelector('.vs-look').textContent) && !!document.querySelector('.vs-look .vs-src a[href*="wikipedia"]')), 'look-alike section: the accounts\' own words, with the source');
    ok(await p.evaluate(() => /Lays eggs/.test(document.querySelector('.vs-row[data-k="repro"] .vs-cell.vs-ca').textContent) && /live young/.test(document.querySelector('.vs-row[data-k="repro"] .vs-cell.vs-cb').textContent)), 'reproduction: lays eggs vs gives birth to live young');
    ok(await p.evaluate(() => /vs=morelia-viridis,corallus-caninus/.test(location.search)), 'the URL says what is compared');
    ok(await p.evaluate(() => document.documentElement.classList.contains('sl-lock')), 'the page behind does not scroll (the app\'s own panel lock)');
    await shot(p, 'vs-desktop-1366-top');
    // swap
    await p.click('.vs-heads [data-act="right"][data-i="0"]'); await vsReady(p);
    ok(JSON.stringify(await heads(p)) === JSON.stringify(['Emerald Tree Boa', 'Green Tree Python']) && /vs=corallus-caninus,morelia-viridis/.test(await p.evaluate(() => location.search)), 'swap: the arrows swap them, and the URL follows');
    // add a third via search
    await p.click('.vs-add'); await p.waitForSelector('.vs-q'); await p.fill('.vs-q', 'vipera ber'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => /European Adder/.test(document.querySelector('.vs-res').textContent)), 'search finds by scientific name');
    await p.click('.vs-res button'); await vsReady(p); await p.waitForTimeout(300);
    ok((await heads(p)).length === 3 && (await heads(p))[2] === 'European Adder' && !(await p.$('.vs-add')), 'add: a third snake, and no fourth slot');
    // change the first
    await p.click('.vs-heads [data-act="pick"][data-i="0"]'); await p.fill('.vs-q', 'copperhead'); await p.waitForTimeout(200);
    await p.click('.vs-res button'); await vsReady(p);
    ok((await heads(p))[0] === 'Eastern Copperhead' || /Copperhead/.test((await heads(p))[0]), 'change: the first snake replaced (' + (await heads(p))[0] + ')');
    // size to scale (3 documented: copperhead + python; adder?)
    await p.waitForTimeout(300);
    const sc = await p.evaluate(() => {
      const per = document.querySelector('.vs-person').getBBox().height * (document.querySelector('.vs-person').transform.baseVal[1] ? document.querySelector('.vs-person').transform.baseVal[1].matrix.d : 1);
      const L = {}; SL_VS.ids().forEach((id, i) => { const g = document.querySelectorAll('.vs-size-svg g.vs-c' + 'abc'[i])[0]; const sn = g ? [...g.querySelectorAll('.vs-snk')].map((e) => e.getBBox()) : [];
        L[id] = sn.length ? Math.max(...sn.map((r) => r.y + r.height)) - Math.min(...sn.map((r) => r.y)) : null; });
      return { per, L };
    });
    const al = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'adult-length.json'), 'utf8')).species;
    let scaleOk = true, checked = 0;
    for (const id of Object.keys(sc.L)) {
      if (!al[id]) { if (sc.L[id] !== null) scaleOk = false; continue; }
      const want = (al[id].min_cm + al[id].max_cm) / 2 / 170, got = sc.L[id] / sc.per; checked++;
      if (Math.abs(got - want) / want > 0.04) { scaleOk = false; console.log('  scale', id, got.toFixed(3), want.toFixed(3)); }
    }
    ok(scaleOk && checked >= 1, 'size drawing: drawn height / person = typical length / 170 cm for every documented snake (' + checked + ' checked), none drawn without a length');
    await shot(p, 'vs-desktop-1366-three');
    // remove
    await p.click('.vs-heads [data-act="remove"][data-i="2"]'); await vsReady(p);
    ok((await heads(p)).length === 2 && !(await p.$('.vs-heads [data-act="remove"]')), 'remove: back to two (two can\'t be removed)');
    // map
    await p.evaluate(() => { const s = document.querySelector('.vs-scroll'); s.scrollTop = s.scrollHeight; });
    await p.waitForFunction(() => document.querySelector('.vs-map-svg'), null, { timeout: 30000 });
    const M = await p.evaluate(() => ({ n: document.querySelectorAll('.vs-map-svg .vs-range').length, land: document.querySelectorAll('.vs-map-svg .vs-land path').length, leg: document.querySelectorAll('.vs-legend li').length, txt: document.querySelector('.vs-map').textContent }));
    ok(M.n === 2 && M.land > 100 && M.leg === 2 && /not individual sightings/.test(M.txt), 'map: both ranges on the land, a legend, "not individual sightings" (' + JSON.stringify([M.n, M.land, M.leg]) + ')');
    await p.waitForTimeout(400); await shot(p, 'vs-desktop-1366-map');
    // close
    await p.keyboard.press('Escape'); await p.waitForTimeout(2000);
    const E = await p.evaluate(() => ({ open: !!document.querySelector('.vs-sheet.open'), q: location.search, lock: document.documentElement.classList.contains('sl-lock'), a: document.activeElement && (document.activeElement.className || document.activeElement.tagName) }));
    ok(!E.open && !/vs=/.test(E.q) && !E.lock, 'Escape closes it; ?vs= leaves the URL ' + JSON.stringify(E));
    ok(p.errs.length === 0, 'desktop: no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
    await ctx.close();
  }
  // ---------------- entry points ----------------
  {
    const { ctx, p } = await open(b, { width: 1366, height: 900 });
    const r = await p.evaluate(() => { const c = document.querySelector('#grid .card[data-id="morelia-viridis"]') || [...document.querySelectorAll('#grid .card')].find((e) => e.offsetParent); return c.dataset.id; });
    await p.evaluate((id) => { const c = document.querySelector('#grid .card[data-id="' + id + '"]'); window.SL_openPhoto(id, c.dataset.name, ''); }, r);
    await p.waitForSelector('.photo-lightbox.open .pl-vs');
    ok(await p.evaluate(() => document.querySelector('.photo-lightbox .pl-vs').textContent === 'Compare with another snake'), 'photo viewer: a small "Compare with another snake" under Explore in 3D');
    await shot(p, 'vs-entry-photo-viewer');
    await p.click('.photo-lightbox .pl-vs'); await vsReady(p);
    const H = await heads(p);
    ok(H.length === 2 && await p.evaluate(() => !document.querySelector('.photo-lightbox.open')), 'photo viewer: opens Snake vs Snake with the snake and a partner (' + H.join(' vs ') + ')');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.evaluate(() => window.SL_compare('vipera-berus')); await vsReady(p);
    ok((await heads(p))[0] === 'European Adder', 'SL_compare (the Map list\'s Compare side by side) opens Snake vs Snake');
    await p.waitForTimeout(2000); // (the app's Back-button layer is added within ~1.5 s)
    await p.evaluate(() => history.back()); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => !document.querySelector('.vs-sheet.open') && !!document.querySelector('#grid') && !/vs=/.test(location.search)), 'the phone\'s Back button closes it and SnakeList stays');
    ok(await p.evaluate(() => document.querySelector('.vs-sheet').classList.contains('cmp-sheet')), 'the sheet carries .cmp-sheet (the app\'s panel lock, bars waiting, the Side by Side achievement)');
    ok(p.errs.length === 0, 'entry points: no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
    await ctx.close();
  }
  // ---------------- phones, tablet, dark, big text ----------------
  const VPS = QUICK ? [[390, 844]] : [[320, 640], [360, 760], [390, 844], [430, 932], [768, 1024]];
  for (const [w, h] of VPS) {
    for (const ids of ['morelia-viridis,corallus-caninus', 'malayopython-reticulatus,naja-naja,vipera-berus']) {
      const { ctx, p } = await open(b, { width: w, height: h }, PAGE + '?vs=' + ids);
      await vsReady(p); await p.waitForTimeout(500);
      const n = ids.split(',').length, s1 = await noSideways(p);
      ok(s1.doc && s1.card, w + 'x' + h + ' ' + n + ' snakes: no sideways scrolling (' + s1.w + '/' + s1.cw + ')');
      const hh = await p.evaluate(() => document.querySelector('.vs-heads').getBoundingClientRect().height);
      ok(w >= 600 || hh < h * 0.25, w + 'x' + h + ' ' + n + ' snakes: the sticky headers stay small (' + Math.round(hh) + ' px)');
      if (w === 390 || w === 320) await shot(p, 'vs-phone-' + w + '-' + n);
      if (w === 390 && n === 2) {
        await p.evaluate(() => { const s = document.querySelector('.vs-scroll'); s.scrollTop = 900; }); await p.waitForTimeout(300);
        ok(await p.evaluate(() => document.querySelector('.vs-heads').getBoundingClientRect().top >= 0 && document.querySelector('.vs-heads').getBoundingClientRect().top < 80), '390: the snakes stay on top while scrolling');
        await shot(p, 'vs-phone-390-scrolled');
      }
      ok(p.errs.length === 0, w + ' ' + n + ': no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
      await ctx.close();
    }
  }
  if (!QUICK) {
    const { ctx, p } = await open(b, { width: 390, height: 844 }, PAGE + '?vs=morelia-viridis,corallus-caninus', { theme: 'dark', ts: 130 });
    await vsReady(p); await p.waitForTimeout(500);
    const s = await noSideways(p);
    ok(s.doc && s.card, 'dark + Extra Large text, 390: no sideways scrolling');
    ok(await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.vs-cell')).fontSize) > 14), 'Extra Large text: the rows\' text is bigger (' + await p.evaluate(() => getComputedStyle(document.querySelector('.vs-cell')).fontSize) + ')');
    await shot(p, 'vs-phone-390-dark-xl');
    ok(p.errs.length === 0, 'dark/XL: no page errors');
    await ctx.close();
  }
  if (!QUICK) {
    const { ctx, p } = await open(b, { width: 1366, height: 900 }, PAGE + '?vs=morelia-viridis,corallus-caninus', { theme: 'dark' });
    await vsReady(p); await p.waitForTimeout(500); await shot(p, 'vs-desktop-1366-dark');
    await ctx.close();
  }

  // ---------------- Snake ID Challenge ----------------
  for (const vp of QUICK ? [{ width: 1366, height: 900 }] : [{ width: 1366, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 640 }]) {
    const tag = vp.width + 'x' + vp.height;
    const { ctx, p } = await open(b, vp);
    await p.click('#tab-quiz'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => /Snake ID Challenge/.test(document.querySelector('.pq-mode[data-mode="name"]').textContent) && !!document.querySelector('.quiz-level-btn[data-level="easy"]')), tag + ': the Quiz shows the Snake ID Challenge next to the original quiz');
    await p.click('.pq-mode[data-mode="name"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#pq [data-k="level"] button')].map((x) => x.textContent).join() === 'Beginner,Intermediate,Expert' && /safe distance/.test(document.querySelector('#pq .pq-safe').textContent)), tag + ': levels Beginner / Intermediate / Expert, and the safety note');
    if (vp.width === 1366) await shot(p, 'idq-setup-' + tag);
    for (const lvl of vp.width === 1366 ? ['easy', 'hard'] : ['medium']) {
      if (!(await p.evaluate(() => !!document.querySelector('#pq:not([hidden]) [data-k="level"]')))) { await p.click('.pq-mode[data-mode="name"]'); await p.waitForTimeout(200); }
      await p.click('#pq [data-k="level"] [data-v="' + lvl + '"]');
      await p.click('#pq [data-act="start"]'); await p.waitForTimeout(300);
      const Q = await p.evaluate(() => ({ n: document.querySelectorAll('#pq .pq-choice').length, names: new Set([...document.querySelectorAll('#pq .pq-choice span')].map((e) => e.firstChild.textContent)).size,
        credit: document.querySelector('#pq .pq-credit').textContent, tag: document.querySelector('#pq .pq-tag').textContent }));
      ok(Q.n === 4 && Q.names === 4 && /^Photo: .+ · .+ · (CC|Public)/.test(Q.credit), tag + ' ' + lvl + ': photo with its photographer + licence, 4 different names (' + Q.credit.slice(0, 50) + ')');
      ok(/Beginner|Intermediate|Expert/.test(Q.tag), tag + ' ' + lvl + ': the level\'s name shows (' + Q.tag + ')');
      if (lvl === 'hard') { // Expert: look-alikes from the same family
        let same = 0, tot = 0;
        for (let i = 0; i < 3; i++) {
          const f = await p.evaluate(() => { const c = SL_PQ.cur(); const fam = (id) => (document.querySelector('#grid .card[data-id="' + id + '"]') || {}).dataset.family; return [...document.querySelectorAll('#pq .pq-choice')].map((b) => fam(b.dataset.id) === fam(c.id)); });
          same += f.filter(Boolean).length - 1; tot += 3;
          await p.keyboard.press('1'); await p.waitForTimeout(100); await p.$eval('#pq [data-act="next"]', (b) => b.click()); await p.waitForTimeout(150);
        }
        ok(same / tot >= 0.6, tag + ' Expert: most wrong choices are from the same family as the answer (' + same + '/' + tot + ')');
        await p.click('#pq [data-act="back"]'); await p.waitForTimeout(200);
        continue;
      }
      // hints
      await p.click('#pq [data-act="hint"]'); await p.waitForFunction(() => document.querySelectorAll('#pq-hints li').length === 1, null, { timeout: 15000 });
      const h1 = await p.evaluate(() => document.querySelector('#pq-hints li').textContent);
      ok(/^Region/.test(h1), tag + ': first hint = the region (' + h1.slice(0, 50) + ')');
      if (vp.width === 1366) { await p.click('#pq [data-act="hint"]'); await p.waitForTimeout(500); }
      if (vp.width !== 1366 || true) await shot(p, 'idq-question-hint-' + tag);
      const before = await p.evaluate(() => +localStorage.getItem('sl-quiz-photo-ok') || 0);
      // a right answer WITH a hint: no Sharp Eyes count
      const k = await p.evaluate(() => { const c = SL_PQ.cur(); return 1 + [...document.querySelectorAll('#pq .pq-choice')].findIndex((b) => b.dataset.id === c.id); });
      await p.keyboard.press(String(k));
      await p.waitForFunction(() => document.querySelector('#pq-why .idq-sec'), null, { timeout: 15000 });
      ok(await p.evaluate(() => +localStorage.getItem('sl-quiz-photo-ok') || 0) === before, tag + ': a right answer after a hint does not count for Sharp Eyes');
      const W1 = await p.evaluate(() => ({ h: [...document.querySelectorAll('#pq-why h4')].map((e) => e.textContent), others: document.querySelectorAll('#pq-why .idq-others li').length, cmp: !!document.querySelector('#pq-why [data-act="vs"]'), safe: /safe distance/.test(document.getElementById('pq-fb').textContent), link: !!document.querySelector('#pq .pq-fb a[href*="species"]') }));
      ok(W1.h.join('|') === 'How to recognise it|Where it lives|How the other choices differ' && W1.others === 3, tag + ': after the answer: how to recognise it, where it lives, how the 3 other choices differ');
      ok(W1.cmp && W1.safe && W1.link, tag + ': a Compare button, a link to the species page and the safety note');
      if (vp.width === 1366) { await p.evaluate(() => document.getElementById('pq-fb').scrollIntoView({ block: 'start' })); await shot(p, 'idq-answer-why-' + tag); }
      // farm-proof: the next snake already "known" -> a right answer without a hint doesn't count again
      await p.$eval('#pq [data-act="next"]', (b) => b.click()); await p.waitForTimeout(200);
      await p.evaluate(() => { const c = SL_PQ.cur(); localStorage.setItem('sl-quiz-id-known', JSON.stringify([c.id])); });
      const b2 = await p.evaluate(() => +localStorage.getItem('sl-quiz-photo-ok') || 0);
      const k2 = await p.evaluate(() => { const c = SL_PQ.cur(); return 1 + [...document.querySelectorAll('#pq .pq-choice')].findIndex((b) => b.dataset.id === c.id); });
      await p.keyboard.press(String(k2)); await p.waitForTimeout(200);
      ok(await p.evaluate(() => +localStorage.getItem('sl-quiz-photo-ok') || 0) === b2, tag + ': a snake already named once does not count again (no farming)');
      // the next: a new snake without a hint counts once
      await p.$eval('#pq [data-act="next"]', (b) => b.click()); await p.waitForTimeout(200);
      const k3 = await p.evaluate(() => { const c = SL_PQ.cur(); return 1 + [...document.querySelectorAll('#pq .pq-choice')].findIndex((b) => b.dataset.id === c.id); });
      await p.keyboard.press(String(k3)); await p.waitForTimeout(200);
      ok(await p.evaluate(() => +localStorage.getItem('sl-quiz-photo-ok') || 0) === b2 + 1, tag + ': a new snake named without a hint counts once');
      // a wrong answer -> Compare opens Snake vs Snake with the answer and the wrong pick
      await p.$eval('#pq [data-act="next"]', (b) => b.click()); await p.waitForTimeout(200);
      ok(await p.evaluate(() => /Streak 3/.test(document.querySelector('#pq .pq-top').textContent)), tag + ': three right in a row: "Streak 3"');
      const pair = await p.evaluate(() => { const c = SL_PQ.cur(); const bs = [...document.querySelectorAll('#pq .pq-choice')]; const i = bs.findIndex((b) => b.dataset.id !== c.id); return [c.id, bs[i].dataset.id, i + 1]; });
      await p.keyboard.press(String(pair[2]));
      await p.waitForSelector('#pq-why [data-act="vs"]', { timeout: 15000 });
      ok(await p.evaluate(() => !!document.querySelector('#pq-why .idq-picked .idq-you')), tag + ': your wrong pick is marked in "how the other choices differ"');
      await p.click('#pq-why [data-act="vs"]'); await vsReady(p);
      ok(JSON.stringify(await p.evaluate(() => SL_VS.ids())) === JSON.stringify(pair.slice(0, 2)), tag + ': Compare opens Snake vs Snake with the answer and your pick');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => !document.getElementById('pq').hidden && !!SL_PQ.cur()), tag + ': closing it returns to the same question');
      // finish the round
      for (let i = 4; i < 10; i++) { await p.$eval('#pq [data-act="next"]', (b) => b.click()); await p.waitForTimeout(80); await p.keyboard.press('1'); await p.waitForTimeout(80); }
      await p.$eval('#pq [data-act="next"]', (b) => b.click()); await p.waitForTimeout(300);
      const Rz = await p.evaluate(() => ({ st: (document.querySelector('#pq .pq-stats') || {}).textContent || '', safe: /safe distance/.test(document.querySelector('#pq .pq-res').textContent) }));
      ok(/Accuracy \d+%/.test(Rz.st) && /Hints [12]/.test(Rz.st) && /Best streak/.test(Rz.st) && Rz.safe, tag + ': the round\'s results: accuracy, points, hints, best streak, safety note (' + Rz.st + ')');
      ok(await p.evaluate(() => +localStorage.getItem('sl-quiz-photo-perfect') || 0) === 0, tag + ': a round with hints is not a perfect round for Photo Detective');
      await shot(p, 'idq-results-' + tag);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
      ok(ov, tag + ': no sideways scrolling');
      await p.click('#pq [data-act="back"]'); await p.waitForTimeout(200);
    }
    // the original quiz still starts
    if (await p.evaluate(() => document.getElementById('quiz-levels').hidden)) { await p.click('#pq [data-act="back"]'); await p.waitForTimeout(200); }
    await p.click('.quiz-level-btn[data-level="easy"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('quiz-play').hidden && !!document.getElementById('quiz-question').textContent), tag + ': the original "Where do these snakes live?" quiz still starts');
    ok(p.errs.length === 0, tag + ': no page errors ' + JSON.stringify(p.errs.slice(0, 3)));
    await ctx.close();
  }
  await b.close();
  console.log((fails ? fails + ' FAILED, ' : 'ALL PASS, ') + passes + ' passed');
})();
