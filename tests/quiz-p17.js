// P17 (quiz): the Snake ID Game at the top of the Quiz tab.
// Run: python3 build-site.py, serve the repo, then
//   PORT=<port> node tests/quiz-p17.js [screenshot-dir]
// Checks (desktop 1366x768, 1920x1080, phone 390x844; light + dark):
//   * lazy: the homepage loads no features/idgame file; the Quiz tab shows the game's card with a real photo; clicking it loads it
//   * setup: Difficulty / Venom / Danger to humans (the site's 4 categories, the site's own labels) / Family / Country / Habitat /
//     Colour / Pattern; each filter changes the pool and every snake in it passes the checklist's own rule (SL_CK.pass);
//     Venomous and "Medically significant venom" are different filters; a too-narrow combination says so and disables Start
//   * no checkmark glyph in any filter button; selected = filled; labels vertically centred
//   * a full round: progress "n / N" + bar, every question has exactly one right answer and distinct labels, credited photo,
//     an explanation with Family / Danger to humans / Venom after each answer, a species-page link
//   * question kinds come from the data (repro questions only for snakes with a documented eggs/live answer; family = the card's)
//   * results: score, per-kind lines, missed snakes with links, Play again / Change filters / Quiz menu;
//     sl-quiz-rounds +1 (achievements), Quiz menu goes back to the quiz start screen; the other quizzes still start
//   * no page errors, no sideways scrolling
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 9307, BASE = 'http://127.0.0.1:' + PORT + '/', PAGE = process.env.PAGE || 'index.html';
const SHOTS = process.argv.slice(2).find((a) => !a.startsWith('--')) || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else { fails++; process.exitCode = 1; } };

async function open(b, vp, scheme) {
  const phone = vp.width < 600;
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, colorScheme: scheme });
  const p = await ctx.newPage(); p.errs = []; p.feat = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('request', (r) => { if (/\/features\/idgame/.test(r.url())) p.feat.push(r.url()); });
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  await p.addInitScript(() => {
    ['sl-intro-seen', 'sl-tour-done', 'sl-tour-seen', 'sl-news-off', 'sl-level-seen', 'sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'].forEach((k) => localStorage.setItem(k, '1'));
    localStorage.setItem('sl-consent', 'essential');
  });
  await p.goto(BASE + PAGE, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__introDone && document.querySelector('#grid .card'), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  return { ctx, p };
}
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 78 }); };
const noSideways = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const toQuiz = async (p) => {
  await p.evaluate(() => { const t = document.getElementById('tab-quiz'); if (t) t.click(); });
  await p.waitForFunction(() => !document.getElementById('quiz-panel').hidden, null, { timeout: 10000 });
  await p.waitForTimeout(300);
};

(async () => {
  const b = await chromium.launch();
  const runs = [['1366', { width: 1366, height: 768 }, 'light', true], ['1920', { width: 1920, height: 1080 }, 'dark', false], ['390', { width: 390, height: 844 }, 'light', true], ['390', { width: 390, height: 844 }, 'dark', false]];
  for (const [tag0, vp, scheme, full] of runs) {
    const tag = tag0 + '-' + scheme;
    const { ctx, p } = await open(b, vp, scheme);
    ok(p.feat.length === 0, tag + ': the homepage loads no features/idgame file');
    await toQuiz(p);
    ok(await p.evaluate(() => { const c = document.getElementById('idg-card'); const ph = c && c.querySelector('.idg-card-ph'); return !!c && c.getBoundingClientRect().height > 100 && /species-photos\/p\d+\.jpg/.test(ph.style.backgroundImage); }), tag + ': the Quiz tab shows the Snake ID Game card with a real photo');
    if (tag0 === '390') { // the card is at the top of the quiz start screen; Play is a full-width button
      ok(await p.evaluate(() => { const e = document.querySelector('#idg-card em'); const r = e.getBoundingClientRect(); return r.width > 250; }), tag + ': the Play button is full width on a phone');
    }
    await p.evaluate(() => document.getElementById('quiz-panel').scrollIntoView({ block: 'start' }));
    await shot(p, 'menu-' + tag);
    await p.click('#idg-card');
    await p.waitForSelector('#idg .idg-set', { timeout: 20000 }); await p.waitForTimeout(500);
    ok(p.feat.length >= 2, tag + ': clicking the card loads features/idgame.js + .css');
    ok(await p.evaluate(() => document.getElementById('quiz-levels').hidden && !document.getElementById('idg').hidden), tag + ': the game replaces the quiz start screen (one panel at a time)');
    await shot(p, 'setup-' + tag);

    // ---- the setup screen ----
    const labels = await p.evaluate(() => [...document.querySelectorAll('#idg .idg-lab')].map((e) => e.textContent.trim().toLowerCase()));
    ok(['difficulty', 'venom', 'danger to humans', 'family', 'country', 'habitat', 'colour', 'pattern'].every((l) => labels.includes(l)), tag + ': setup has Difficulty, Venom, Danger to humans, Family, Country, Habitat, Colour, Pattern (' + labels.join(', ') + ')');
    const dgl = await p.evaluate(() => [...document.querySelectorAll('#idg [data-k="dg"] button')].map((e) => [e.getAttribute('data-v'), e.textContent.trim(), SL_DANGER_LABEL(e.getAttribute('data-v'))]));
    ok(dgl.length === 4 && dgl.map((x) => x[0]).join() === 'low,injury,medical,unknown' && dgl.every((x) => x[1] === x[2]), tag + ': Danger to humans = the site\'s 4 categories with its own labels (' + dgl.map((x) => x[1]).join(' / ') + ')');
    const noCheck = () => p.evaluate(() => [...document.querySelectorAll('#idg button')].every((b) => !/[\u2713\u2714\u2611\u2705]/.test(b.textContent + getComputedStyle(b, '::before').content + getComputedStyle(b, '::after').content)));
    const centred = () => p.evaluate(() => [...document.querySelectorAll('#idg .idg-seg button, #idg .idg-primary, #idg .idg-choice')].filter((b) => b.offsetParent).every((b) => {
      const r = b.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(b); const rs = [...range.getClientRects()].filter((x) => x.height > 4);
      if (!rs.length) return true; const top = Math.min(...rs.map((x) => x.top)), bot = Math.max(...rs.map((x) => x.bottom));
      return Math.abs((top - r.top) - (r.bottom - bot)) <= 4; }));
    const pool = () => p.evaluate(() => SL_IDG._pool());
    if (full) {
      // reset to Hard + no filters (the widest pool)
      await p.evaluate(() => { const r = document.querySelector('#idg [data-act="reset"]'); if (r && !r.hidden) r.click(); });
      await p.click('#idg [data-k="diff"] [data-v="hard"]');
      const all = await pool();
      ok(all.length > 1000, tag + ': Hard with no filters: ' + all.length + ' snakes with photos');
      await p.click('#idg [data-k="venom"] [data-v="ven"]');
      const ven = await pool();
      ok(ven.length > 50 && ven.length < all.length, tag + ': Venomous narrows the pool (' + ven.length + ')');
      ok(await p.evaluate((ids) => ids.every((id) => SL_CK.pass(id, { venom: true })), ven), tag + ': every snake in it passes the checklist\'s Venomous filter');
      ok(await p.evaluate(() => document.querySelector('#idg [data-k="venom"] [data-v="ven"]').getAttribute('aria-pressed') === 'true' && getComputedStyle(document.querySelector('#idg [data-k="venom"] [data-v="ven"]')).backgroundColor !== getComputedStyle(document.querySelector('#idg [data-k="venom"] [data-v="any"]')).backgroundColor), tag + ': the selected button is shown by its fill');
      ok(await noCheck(), tag + ': no checkmark glyph on any button');
      ok(await centred(), tag + ': button labels are vertically centred (setup)');
      await p.click('#idg [data-k="dg"] [data-v="medical"]');
      const venMed = await pool();
      ok(venMed.length > 10 && venMed.length < ven.length, tag + ': Venomous + Medically significant venom is smaller than Venomous alone (' + venMed.length + ' < ' + ven.length + ') - venomous is not the same as dangerous');
      ok(await p.evaluate((ids) => ids.every((id) => SL_DANGER(id) === 'medical'), venMed), tag + ': every snake is "medical" in danger-data');
      await p.click('#idg [data-k="venom"] [data-v="any"]'); await p.click('#idg [data-k="dg"] [data-v="medical"]');
      await p.click('#idg [data-k="venom"] [data-v="non"]');
      const non = await pool();
      ok(await p.evaluate((ids) => ids.length > 50 && ids.every((id) => SL_CK.pass(id, { safe: true })), non), tag + ': Non-venomous (' + non.length + ') = the checklist\'s rule');
      await p.click('#idg [data-k="venom"] [data-v="any"]');
      await p.selectOption('#idg .idg-sel[data-k="fam"]', 'Viperidae');
      const vip = await pool();
      ok(vip.length > 20 && await p.evaluate((ids) => ids.every((id) => document.querySelector('#grid .card[data-id="' + id + '"]').dataset.family === 'Viperidae'), vip), tag + ': Family Viperidae (' + vip.length + ')');
      await p.selectOption('#idg .idg-sel[data-k="country"]', 'Brazil');
      const vb = await pool();
      ok(vb.length > 3 && vb.length < vip.length && await p.evaluate((ids) => ids.every((id) => SL_CK.pass(id, { families: ['Viperidae'], countries: ['Brazil'] })), vb), tag + ': + Country Brazil (' + vb.length + ')');
      await p.selectOption('#idg .idg-sel[data-k="col"]', 'blue');
      await p.selectOption('#idg .idg-sel[data-k="pat"]', 'zigzag');
      const tiny = await pool();
      const st = await p.evaluate(() => ({ dis: document.querySelector('#idg [data-act="start"]').disabled, t: document.getElementById('idg-n').textContent }));
      ok(tiny.length < 6 && st.dis && /widen|harder/i.test(st.t), tag + ': a too-narrow combination (' + tiny.length + ') says so and Start is disabled: "' + st.t + '"');
      await shot(p, 'setup-narrow-' + tag);
      await p.click('#idg [data-act="reset"]'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => !document.querySelector('#idg [data-act="start"]').disabled), tag + ': Clear filters makes it playable again');
      // habitat + pattern use the checklist's own rules too
      const habOpt = await p.evaluate(() => [...document.querySelectorAll('#idg .idg-sel[data-k="hab"] option')].filter((o) => /Deserts/.test(o.textContent))[0].value);
      await p.selectOption('#idg .idg-sel[data-k="hab"]', habOpt);
      const des = await pool();
      ok(des.length > 20 && des.length < all.length, tag + ': Habitat Deserts & dunes (' + des.length + ')');
      await p.selectOption('#idg .idg-sel[data-k="hab"]', '');
      await p.selectOption('#idg .idg-sel[data-k="pat"]', 'banded');
      const band = await pool();
      ok(band.length > 20 && await p.evaluate((ids) => ids.every((id) => SL_CK.pass(id, { traits: ['banded'] })), band), tag + ': Pattern Banded (' + band.length + ') = the checklist\'s rule');
      await p.selectOption('#idg .idg-sel[data-k="pat"]', '');
      // Easy = well-known snakes: smaller than Hard
      await p.click('#idg [data-k="diff"] [data-v="easy"]');
      const easy = await pool();
      ok(easy.length >= 10 && easy.length < all.length, tag + ': Easy uses well-known snakes (' + easy.length + ')');
    }

    if (!full) await p.click('#idg [data-k="diff"] [data-v="' + (tag0 === '1920' ? 'hard' : 'medium') + '"]'); // (the other levels: genus look-alike questions too)
    // ---- a full round ----
    await p.click('#idg [data-act="start"]');
    await p.waitForSelector('#idg .idg-choice'); await p.waitForTimeout(500);
    await shot(p, 'q1-' + tag);
    const kinds = {}; let n = 0, bad = [], noExpl = 0, noCredit = 0, wrongProg = 0, dataBad = [];
    const r0 = await p.evaluate(() => +localStorage.getItem('sl-quiz-rounds') || 0);
    for (let i = 0; i < 12; i++) {
      const q = await p.evaluate(() => {
        const c = SL_IDG._cur(); if (!c) return null;
        const btns = [...document.querySelectorAll('#idg .idg-choice')].map((b) => b.textContent.trim());
        const card = document.querySelector('#grid .card[data-id="' + c.id + '"]');
        return Object.assign(c, { labels: btns, prog: document.querySelector('#idg .idg-prog').textContent.replace(/\s+/g, ''), credit: document.querySelector('#idg .idg-credit').textContent,
          photo: /species-photos\/p\d+\.jpg/.test(document.querySelector('#idg .idg-photo').style.backgroundImage), repro: SL_SCI.repro(c.id), fam: card.dataset.family,
          q: document.getElementById('idg-q').textContent });
      });
      if (!q) break;
      n++; kinds[q.t] = (kinds[q.t] || 0) + 1;
      if (q.right.filter(Boolean).length !== 1 || new Set(q.labels.map((l) => l.replace(/^\d/, ''))).size !== q.labels.length) bad.push(q.id + ':' + q.t);
      if (!q.photo || !/Photo|©/.test(q.credit)) noCredit++;
      if (!new RegExp('^' + (i + 1) + '/').test(q.prog)) wrongProg++;
      if (q.t === 'repro' && !/^(eggs|live)$/.test(q.repro)) dataBad.push(q.id + ' repro ' + q.repro);
      if (q.t === 'family') { const rl = q.labels[q.right.indexOf(true)]; if (rl.indexOf(q.fam) < 0) dataBad.push(q.id + ' family ' + rl + ' vs ' + q.fam); }
      if (i === 1 || i === 2) ok(await centred(), tag + ': answer labels vertically centred (question ' + (i + 1) + ', ' + q.t + ')');
      const k = i % 3 === 1 ? q.right.findIndex((x) => !x) : q.right.indexOf(true);
      await p.click('#idg .idg-choice[data-i="' + k + '"]'); await p.waitForTimeout(450);
      const fb = await p.evaluate(() => { const f = document.querySelector('#idg .idg-fbox'); if (!f) return null; const dts = [...f.querySelectorAll('dt')].map((d) => d.textContent);
        const nb = f.querySelector('[data-act="next"]').getBoundingClientRect(), bar = document.getElementById('sl-bnav'), lim = bar && bar.getBoundingClientRect().height ? bar.getBoundingClientRect().top : innerHeight;
        return { dts: dts, link: !!f.querySelector('a[href*="species/"]'), nextVisible: nb.bottom <= lim + 2 && nb.top >= 0, right: document.querySelectorAll('#idg .idg-choice.right').length, disabled: [...document.querySelectorAll('#idg .idg-choice')].every((b) => b.disabled) }; });
      if (!fb || !fb.dts.includes('Family') || !fb.dts.includes('Danger to humans') || !fb.dts.includes('Venom') || !fb.link || fb.right !== 1 || !fb.disabled) noExpl++;
      if (i === 0) { await p.waitForTimeout(500); const f2 = await p.evaluate(() => { const nb = document.querySelector('#idg [data-act="next"]').getBoundingClientRect(), bar = document.getElementById('sl-bnav'), lim = bar && bar.getBoundingClientRect().height ? bar.getBoundingClientRect().top : innerHeight; return nb.bottom <= lim + 2 && nb.top >= 0; });
        ok(f2, tag + ': after an answer the Next button is on screen'); await shot(p, 'answer-' + tag); }
      if (i === 1) await shot(p, 'answer-wrong-' + tag);
      await p.click('#idg [data-act="next"]'); await p.waitForTimeout(350);
    }
    ok(n >= 6 && n <= 10, tag + ': a round of ' + n + ' questions');
    ok(bad.length === 0, tag + ': every question has exactly one right answer and distinct choices' + (bad.length ? ' - ' + bad.join(', ') : ''));
    ok(noCredit === 0, tag + ': every question shows a real photo with its credit');
    ok(wrongProg === 0, tag + ': progress shows "n / ' + n + '"');
    ok(noExpl === 0, tag + ': every answer shows an explanation (Family, Danger to humans, Venom, species page link) and marks the one right answer');
    ok(dataBad.length === 0, tag + ': repro/family answers match the data' + (dataBad.length ? ' - ' + dataBad.join(', ') : ''));
    ok(Object.keys(kinds).length >= 4, tag + ': mixed question kinds: ' + JSON.stringify(kinds));
    const res = await p.evaluate(() => { const r = document.querySelector('#idg .idg-res'); return r && { ring: r.querySelector('.idg-ring b').textContent, kinds: r.querySelectorAll('.idg-kinds li').length, miss: r.querySelectorAll('.idg-miss li a[href*="species/"]').length,
      acts: [...r.querySelectorAll('.idg-res-acts button')].map((b) => b.textContent), rounds: +localStorage.getItem('sl-quiz-rounds') || 0 }; });
    ok(!!res && +res.ring >= 0 && res.kinds >= 4 && res.miss >= 1 && res.acts.join('|') === 'Play again|Change filters|Quiz menu', tag + ': results: score ' + (res && res.ring) + ', ' + (res && res.kinds) + ' kinds, ' + (res && res.miss) + ' missed snakes with links, ' + (res && res.acts.join(' / ')));
    ok(res && res.rounds === r0 + 1, tag + ': a finished round counts in sl-quiz-rounds (achievements)');
    await p.waitForTimeout(300); await shot(p, 'results-' + tag);
    ok(await noSideways(p), tag + ': no sideways scrolling');
    // Play again starts a new round with the same filters; Quiz menu goes back
    await p.click('#idg .idg-res [data-act="start"]'); await p.waitForSelector('#idg .idg-choice');
    ok(await p.evaluate(() => /^1\//.test(document.querySelector('#idg .idg-prog').textContent.replace(/\s+/g, ''))), tag + ': Play again starts a new round');
    // the tab keeps the game when you come back to it
    await p.evaluate(() => { const t = document.getElementById('tab-guide') || document.querySelector('[data-tab="guide"]'); if (t) t.click(); });
    await p.waitForTimeout(300); await toQuiz(p);
    ok(await p.evaluate(() => !document.getElementById('idg').hidden && !!document.querySelector('#idg .idg-choice') && document.getElementById('quiz-levels').hidden), tag + ': leaving the tab and coming back keeps the round');
    await p.click('#idg .idg-bar [data-act="menu"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.getElementById('idg').hidden && !document.getElementById('quiz-levels').hidden && !document.querySelector('.quiz-panel').classList.contains('idg-on')), tag + ': Quiz menu goes back to the quiz start screen');
    if (full) { // the other quizzes still start
      await p.click('.quiz-level-btn[data-level="easy"]'); await p.waitForTimeout(400);
      ok(await p.evaluate(() => !document.getElementById('quiz-play').hidden && !!document.getElementById('quiz-question').textContent), tag + ': "Where do these snakes live?" still starts');
      await p.evaluate(() => document.getElementById('quiz-quit').click()); await p.waitForTimeout(300);
      await p.click('.pq-mode[data-mode="name"]'); await p.waitForTimeout(400);
      ok(await p.evaluate(() => !document.getElementById('pq').hidden && document.getElementById('idg').hidden), tag + ': the Snake ID Challenge still opens');
    }
    ok(p.errs.length === 0, tag + ': no page errors' + (p.errs.length ? ' - ' + p.errs.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
})();
