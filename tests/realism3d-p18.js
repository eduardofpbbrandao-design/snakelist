// p18 realism (3D snakes): checks the final profile pass p18Real in species/3d/viewer.js on the viewer's own profile code
// (no browser needed) and the honest wording of the model note. Run: node tests/realism3d-p18.js
//  - true cobras (Naja): the spread hood is about 3 head widths across (it was about 2.1), flatter; other hooded genera unchanged;
//  - Indian cobra: the spectacle's bridge lies behind the two ocelli (towards the tail);
//  - Gaboon viper: fewer, narrow, long buff back blotches with dark hourglasses between; body a little slimmer, head kept;
//  - boa constrictor: fewer saddles that flare on the flanks (hourglass2), dark flank blotches, darker tail saddles;
//  - every other model's profile is untouched by the pass (the 9 other species of the p18 dozen and a sample of 300);
//  - the viewer's model note never says "scientifically reviewed"; it says "Representative model".
const fs = require('fs'), path = require('path');
const ROOT = path.dirname(__dirname);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
(async () => {
  const V = await import(path.join(ROOT, 'species/3d/viewer.js'));
  const I = V._internals, M = JSON.parse(fs.readFileSync(path.join(ROOT, 'species/3d/models.json'), 'utf8')).species;
  const base = (id) => I.v706Acc(I.v705Snake(I.realism(I.normProfile(I.autoProfile(I.realLook(I.withLook(M[id], id), id)), id), id), id, M[id]), id, M[id]);
  const p18 = (id) => I.p18Real(base(id), id, M[id]);
  const meas = (P) => {
    const F = I.makeBodyFns(P, 'medium'); let hw = 0, bw = 0, hood = 0;
    for (let i = 0; i <= 80; i++) { hw = Math.max(hw, F.W(F.Hl * i / 80)); bw = Math.max(bw, F.W(F.L * (0.2 + 0.6 * i / 80))); hood = Math.max(hood, F.W(F.Hl * (1 + 7 * i / 80))); }
    return { F, hw, bw, hood, ld: F.L / (2 * bw) };
  };
  ok(typeof I.p18Real === 'function', 'p18Real is exported');
  // cobras
  const najas = Object.keys(M).filter((id) => /^naja-/.test(id) && !String((M[id].auto || {}).x || '').includes('f'));
  const nb = najas.filter((id) => { const P = p18(id); if (!P.body.hood) return false; const m = meas(P); return m.hood / m.hw < 2.6 || m.hood / m.hw > 3.8; });
  ok(najas.length > 25 && nb.length === 0, najas.length + ' Naja cobras: spread hood 2.6-3.8 head widths (' + nb.slice(0, 4).join(', ') + ')');
  { const m0 = meas(base('naja-naja')), m1 = meas(p18('naja-naja')); ok(m1.hood / m1.hw > (m0.hood / m0.hw) * 1.3, 'Indian cobra hood: ' + (m0.hood / m0.hw).toFixed(2) + ' -> ' + (m1.hood / m1.hw).toFixed(2) + ' head widths'); }
  ok(p18('naja-naja').body.hood.cup <= 0.25, 'cobra hood flatter (cup <= 0.25)');
  { const F = I.makeBodyFns(p18('naja-naja'), 'medium'); ok(F.hoodCup === p18('naja-naja').body.hood.cup, 'body functions carry the hood cup'); }
  for (const id of ['ophiophagus-hannah', 'hemachatus-haemachatus', 'aspidelaps-lubricus', 'pseudohaje-goldii']) if (M[id]) ok(JSON.stringify(p18(id).body.hood) === JSON.stringify(base(id).body.hood), id + ': hood unchanged');
  { const ln = p18('naja-naja').pattern.filter((l) => l.type === 'line' && l.mirror && l.wid >= 0.05); const ring = p18('naja-naja').pattern.find((l) => l.type === 'ring'); ok(ln.length === 1 && ring && ln[0].p0[0] > ring.p[0] && ln[0].p1[0] > ring.p[0], 'Indian cobra: spectacle bridge behind the ocelli'); }
  // Gaboon
  { const P = p18('bitis-gabonica'), m0 = meas(base('bitis-gabonica')), m1 = meas(P);
    const rect = P.pattern.find((l) => l.type === 'blotch' && l.shape === 'rect' && !l.mirror), hg = P.pattern.find((l) => l.shape === 'hourglass');
    ok(rect && rect.count <= 12 && rect.wid < 0.08 && rect.len >= 0.75, 'Gaboon: narrow, long back blotches (' + (rect && [rect.count, rect.wid, rect.len].join('/')) + ')');
    ok(hg && hg.count === rect.count, 'Gaboon: an hourglass between every pair');
    ok(m1.ld > m0.ld * 1.15 && m1.ld < 13, 'Gaboon: a little slimmer, still very stout (1:' + m0.ld.toFixed(1) + ' -> 1:' + m1.ld.toFixed(1) + ')');
    ok(Math.abs(m1.hw - m0.hw) / m0.hw < 0.02, 'Gaboon: head kept at its size');
    ok(m1.hw / m1.bw >= 0.82, 'Gaboon: head still at least 0.82 of the body width (v7.05 rule)'); }
  // Boa
  { const P = p18('boa-constrictor'), sad = P.pattern.find((l) => l.shape === 'hourglass2'), tail = P.pattern.find((l) => l.shape === 'saddle');
    ok(sad && sad.count === 15 && sad.h1 > sad.h0 * 2, 'boa: 15 saddles flaring on the flanks');
    ok(tail && /^#7a3e1e$/i.test(tail.color), 'boa: darker tail saddles');
    ok(P.pattern.some((l) => l.shape === 'diamond' && l.count === 15 && l.wid >= 0.2), 'boa: dark flank blotches'); }
  // untouched
  const same = (id) => JSON.stringify(p18(id)) === JSON.stringify(base(id));
  const others = ['crotalus-atrox', 'dendroaspis-polylepis', 'morelia-viridis', 'python-bivittatus', 'pantherophis-guttatus', 'lampropeltis-californiae', 'natrix-natrix', 'hydrophis-platurus', 'indotyphlops-braminus'];
  ok(others.every(same), 'the other 9 species of the dozen are unchanged by the pass');
  const all = Object.keys(M).filter((id) => !String((M[id].auto || {}).x || '').includes('f') && !/^naja-/.test(id) && id !== 'bitis-gabonica' && id !== 'boa-constrictor');
  const sample = all.filter((_, i) => i % Math.max(1, Math.floor(all.length / 300)) === 0);
  const ch = sample.filter((id) => !same(id));
  ok(ch.length === 0, sample.length + ' other models unchanged (' + ch.slice(0, 4).join(', ') + ')');
  // wording
  const src = fs.readFileSync(path.join(ROOT, 'species/3d/viewer.js'), 'utf8');
  ok(!/'Scientifically reviewed model'/.test(src), 'no "Scientifically reviewed model" note');
  ok(/Representative model \\u00b7 checked against photos/.test(src) && /Representative model \\u00b7 approximate/.test(src), 'model note says "Representative model"');
  console.log(fails ? fails + ' FAILED' : 'all passed');
})().catch((e) => { console.error(e); process.exit(1); });
