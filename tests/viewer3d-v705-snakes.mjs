// v7.05 (3D snakes): family body plans and the species reviewed one by one, checked on the viewer's own profile code (no
// browser needed). Run: node tests/viewer3d-v705-snakes.mjs   (after python3 build-site.py, for the review entries)
//  - vipers on the ground: head at least ~0.85 of the body's width, neck about half the head's width (Gaboon, puff adder);
//  - rattlesnakes: the tail rings lie on the tail (behind the vent), never on the body; the tail is wide enough for the rattle;
//  - Western Diamond-backed Rattlesnake: slimmer body, head about as wide as the body, broad (length:width <= 1.2);
//  - sand boas: head barely wider than the neck, not half the body's width on a thin neck;
//  - thread snakes thinner than other blind snakes; blind snakes' eye spots small;
//  - sea snakes: sea kraits round in section, microcephalic Hydrophis small-headed;
//  - Texas coral snake: a yellow ring after the black neck ring; flecked red rings;
//  - every model carries a review status; reviewed species have it from data/3d-review.json.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const V = await import(path.join(ROOT, 'species/3d/viewer.js'));
const I = V._internals, M = JSON.parse(fs.readFileSync(path.join(ROOT, 'species/3d/models.json'), 'utf8')).species;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const prof = (id) => I.v705Snake(I.realism(I.normProfile(I.autoProfile(I.realLook(I.withLook(M[id], id), id)), id), id), id, M[id]);
const meas = (P) => {
  const F = I.makeBodyFns(P, 'medium'), L = F.L, Hl = F.Hl; let hw = 0; for (let i = 0; i <= 80; i++) hw = Math.max(hw, F.W(Hl * i / 80));
  let bw = 0; for (let i = 0; i <= 80; i++) bw = Math.max(bw, F.W(L * (0.2 + 0.6 * i / 80)));
  const neck = Math.min(...[1.15, 1.35, 1.6].map((k) => F.W(Hl * k)));
  return { hb: hw / bw, lw: Hl / (2 * hw), nh: neck / hw, ld: L / (2 * bw), F };
};
const all = Object.keys(M).filter((id) => !String((M[id].auto || {}).x || '').includes('f'));
const P = {}; for (const id of all) P[id] = prof(id);
// vipers
const vBad = all.filter((id) => ['viper', 'pitviper', 'rattlesnake'].includes(P[id].realism) && P[id].body.ld < 20 && P[id].body.tailShape !== 'prehensile' && !(P[id].pose && P[id].pose.drape) && meas(P[id]).hb < 0.82);
ok(vBad.length === 0, 'stout ground vipers: head >= 0.82 of the body width (' + vBad.slice(0, 5).join(', ') + ')');
for (const id of ['bitis-gabonica', 'bitis-arietans', 'vipera-berus', 'crotalus-atrox']) { const m = meas(P[id]); ok(m.nh >= 0.4 && m.nh <= 0.56, id + ': neck about half the head width (' + m.nh.toFixed(2) + ')'); }
// rattlesnakes
const rs = all.filter((id) => P[id].realism === 'rattlesnake');
const rBad = rs.filter((id) => (P[id].pattern || []).some((l) => l.type === 'band' && l.t && l.t[0] > 0.75 && l.t[0] < 1 - P[id].body.tail - 0.003));
ok(rs.length > 30 && rBad.length === 0, rs.length + ' rattlesnakes: tail rings start at the vent (' + rBad.slice(0, 5).join(', ') + ')');
{ const m = meas(P['crotalus-atrox']); ok(m.hb >= 0.95 && m.hb <= 1.1 && m.lw <= 1.2 && m.ld >= 19, 'western diamondback: head ' + m.hb.toFixed(2) + ' of body width, l/w ' + m.lw.toFixed(2) + ', body 1:' + m.ld.toFixed(1)); }
// sand boas
for (const id of ['eryx-colubrinus', 'eryx-jaculus', 'eryx-johnii']) if (P[id]) { const m = meas(P[id]); ok(m.hb >= 0.58 && m.nh >= 0.85, id + ': sand boa head ' + m.hb.toFixed(2) + ' of body, neck ' + m.nh.toFixed(2) + ' of head'); }
// blind snakes
ok(meas(P['rena-dulcis']).ld > 55 && meas(P['indotyphlops-braminus']).ld < 45, 'thread snake thinner than the brahminy blind snake');
ok((P['indotyphlops-braminus'].pattern || []).filter((l) => l.type === 'spot' && l.mirror).every((l) => l.r[0] <= 0.04), 'blind snake eye spots small');
// sea snakes
ok(P['laticauda-colubrina'].body.xs >= 0.98, 'sea krait round in section');
ok(meas(P['hydrophis-melanocephalus']).hb < 0.6, 'slender-necked sea snake: small head');
ok(meas(P['hydrophis-platurus']).hb > 0.75, 'yellow-bellied sea snake keeps its head');
// coral snake
{ const pt = P['micrurus-tener'].pattern; const ci = pt.findIndex((l) => l.type === 'cap' && l.x0 === 1); ok(ci >= 0 && pt[ci + 1] && pt[ci + 1].type === 'cap' && /e9c94e/i.test(pt[ci + 1].color), 'texas coral snake: yellow ring after the black neck ring'); ok(pt.some((l) => l.speck), 'texas coral snake: flecked red rings'); }
// review
const noRev = all.filter((id) => !P[id].review || !P[id].review.status);
ok(noRev.length === 0, 'every model has a review status');
const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/3d-review.json'), 'utf8')).species;
const rv = Object.keys(R).filter((k) => R[k].status === 'reviewed');
ok(rv.length >= 20 && rv.every((id) => P[id].review.status === 'reviewed'), rv.length + ' reviewed species carry "reviewed" in the viewer');
ok(P['natrix-maura'].review.status === 'approximate', 'a species not in the table is approximate');
console.log(fails ? fails + ' FAILED' : 'all passed');
