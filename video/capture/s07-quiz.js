// Scene: the Quiz - the four difficulties, then an Easy question answered (correctly, from the snake's own country list).
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const p = await L.home(b, { prep: async (p) => { await p.evaluate(() => document.getElementById('tab-quiz').click()); } });
  const rec = new L.Recorder('s07-quiz');
  await L.jumpTo(p, '#tab-guide', 24);
  await L.cursorAt(p, 1150, 640);
  await rec.hold(p, 0.5);
  await L.clickOn(p, rec, '.quiz-level-btn[data-level="easy"]', { move: 0.7, after: 0.1 });
  await L.scrollTo(p, rec, await L.topOf(p, '#tab-guide', 24), 0.5);
  await rec.hold(p, 0.5);
  const ans = await p.evaluate(() => {
    const h = [...document.querySelectorAll('.quiz-panel h2, .quiz-panel h3, .quiz-panel .quiz-q, .quiz-panel [class*="question"]')].map((e) => e.textContent).find((t) => /found in\?|live/.test(t)) || '';
    const m = /the (.+?) (?:found in|live)/.exec(h); if (!m) return { h };
    const c = [...document.querySelectorAll('.card')].find((c) => c.dataset.name === m[1]);
    const list = c ? (c.getAttribute('data-countries') || '').split(/[|,;]/).map((s) => s.trim()).filter(Boolean) : [];
    return { h, name: m[1], list };
  });
  console.log('quiz', JSON.stringify(ans).slice(0, 300));
  if (ans.list && ans.list.length) {
    await L.clickOn(p, rec, '.quiz-answer-input', { move: 0.5, after: 0.1 });
    await L.typeIn(p, rec, '.quiz-answer-input', ans.list[0], 2);
    await rec.hold(p, 0.3);
    await L.clickOn(p, rec, '.quiz-submit >> nth=0', { move: 0.5, after: 1.8, hide: true });
  } else await rec.hold(p, 2);
  console.log('s07 frames', rec.n);
  await b.close();
})();
