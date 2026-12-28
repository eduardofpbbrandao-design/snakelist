// Realistic scenery for the SnakeList 3D viewer (v4.80): rolling textured land, real-looking trees (bark, branches,
// crowns of leaf sprays), undergrowth, rocks, a carpet of 3D fallen leaves and only a gentle haze far away.
// viewer.js calls build(args) once per scene, right after the near ground is made.
// Return true to replace viewer.js's own far scenery (hills + simple trees/boulders), false to keep it.

const TAU = Math.PI * 2;
const GROUND_COVER = { reeds: 1, carpet: 1, grass: 1, heather: 1, spinifex: 1, lignum: 1 }; // (v6.00: never hidden by the camera)

// what grows where. trees: [type, share]; spacing: metres between trees; clump: trees only in groves (open land)
const HAB = {
  litter:     { forest: 1, trees: [['broad', 0.8], ['spruce', 0.2]], spacing: 6.5, hills: 0.05, under: 'forest', rock: 'moss', litter: 1, haze: '#55654c' },
  forest:     { forest: 1, trees: [['broad', 0.6], ['spruce', 0.4]], spacing: 6, hills: 0.06, under: 'forest', rock: 'moss', litter: 1, haze: '#526249' },
  soil:       { forest: 1, trees: [['broad', 0.9], ['spruce', 0.1]], spacing: 7, hills: 0.05, under: 'forest', rock: 'soil', litter: 0.6, haze: '#58664f' },
  rainforest: { forest: 1, trees: [['tropic', 0.6], ['palm', 0.25], ['broad', 0.15]], spacing: 5.5, hills: 0.07, under: 'jungle', rock: 'moss', litter: 1.2, haze: '#4b5d45' },
  riverbank:  { trees: [['broad', 0.8], ['spruce', 0.2]], spacing: 8, clump: 0.5, hills: 0.05, under: 'meadow', rock: 'grey' },
  grass:      { trees: [['savanna', 1]], spacing: 15, clump: 0.58, hills: 0.05, under: 'grass', rock: 'grey' },
  heath:      { trees: [['pine', 0.65], ['spruce', 0.35]], spacing: 8, clump: 0.55, hills: 0.09, under: 'heath', rock: 'grey' },
  arid:       { trees: null, hills: 0.07, ridge: 0.2, under: 'arid', rock: 'red' },
  sand:       { trees: null, dunes: 1, under: 'sand', rock: 'sandstone' },
  gibber:     { trees: null, hills: 0.012, mesas: 1, under: 'gibber', rock: 'gibber' },
  // v5.93: the Channel Country's cracking-clay floodplains (open plain, coolibahs in far-off lines along the channels),
  // swamps (trees standing in the water) and a rocky sea shore
  clay:       { trees: [['coolibah', 1]], spacing: 16, clump: 0.64, hills: 0.006, under: 'clay', rock: 'gibber', haze: '#c9b49a' },
  swamp:      { trees: [['cypress', 1]], spacing: 6.5, wetTrees: 1, hills: 0.012, under: 'swamp', rock: 'moss', haze: '#5c6450' },
  shore:      { trees: [['palm', 1]], spacing: 12, clump: 0.6, hills: 0.03, under: 'shore', rock: 'basalt' },
};
// a swamp's trees by its flavour (tools/habitat_looks.py)
const SWAMP_TREES = { cypress: [['cypress', 1]], tropic: [['tropic', 0.55], ['palm', 0.45]], reed: [['savanna', 1]], mangrove: [['tropic', 0.7], ['palm', 0.3]] };
const BY_GROUND = { litter: 'litter', soil: 'soil', gravel: 'arid', heath: 'heath', pebbles: 'riverbank', dry: 'grass', sand: 'sand', gibber: 'gibber' };

export function build(A) {
  const { S, scene } = A;
  if (!S || !S.ground || S.water === 'sea' || typeof document === 'undefined') return false;
  const before = new Set(scene.children);
  try { buildAll(A); return true; } catch (e) {
    console.warn('nature.js: using the simple scenery instead', e);
    for (const o of scene.children.slice()) if (!before.has(o)) scene.remove(o);
    return false;
  }
}

function buildAll(A) {
  const { THREE, ctx, scene, S, kind, groundR, farR, Rb, F, L, seed, quality, rng, fbm, sstep, clamp, dist2snake, poseInfo } = A;
  const low = quality === 'low';
  let K = HAB[kind] || HAB[BY_GROUND[S.ground]] || HAB.litter;
  const flavor = (A.sceneP && A.sceneP.flavor) || 'cypress';
  if (kind === 'swamp') K = Object.assign({}, K, { trees: SWAMP_TREES[flavor] || SWAMP_TREES.cypress, spacing: flavor === 'reed' ? 22 : K.spacing, clump: flavor === 'reed' ? 0.6 : 0 });
  // v6.02: savanna woodland (twig snakes, boomslangs): scattered flat-topped acacia-like trees standing in dry grass
  if (kind === 'forest' && flavor === 'savanna') K = Object.assign({}, HAB.grass, { trees: [['savanna', 1]], spacing: 9, clump: 0.3, litter: 0.25, haze: '#b9b8a0' });
  if (kind === 'forest' && flavor === 'eucalypt') K = Object.assign({}, HAB.forest, { trees: [['coolibah', 1]], spacing: 8, forest: 0, clump: 0.2, under: 'grass', litter: 0.7, haze: '#a9b39c' });
  const R = rng(seed + 4421);
  const lerp = (a, b, t) => a + (b - a) * t;
  const track = (o) => { if (o && ctx.track) ctx.track(o); return o; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0), WHITE = new THREE.Color(1, 1, 1);
  const stats = {};
  const addTris = (k, n) => { stats[k] = (stats[k] || 0) + Math.round(n); };

  // ---------- the near ground viewer.js made (its texture continues onto the far land, without a seam) ----------
  let nearMesh = null, water = null;
  for (const o of scene.children) {
    if (!o.isMesh || !o.material) continue;
    if (!nearMesh && o.material.map && o.material.bumpMap === o.material.map) nearMesh = o;
    if (o.renderOrder === 2 && o.material.transparent) water = o;
  }
  if (!nearMesh) throw new Error('no near ground');
  const nearH = ringSampler(nearMesh);

  // ---------- one height function for the whole land ----------
  const wi = S.water === 'river' ? ctx.waterInfo : null;
  // v5.50: the bank, the shoreline's wander and the land's gentle rise are real sizes (viewer.js shares them), not the snake's
  const depth = wi && wi.depth != null ? wi.depth : Math.max(0.03, Rb * 0.12), riverW = clamp(groundR * 1.1, 6, 26);
  const wob = wi && wi.wob ? wi.wob : (al) => (fbm(al / Rb * 1.3, 3.1, 0.7, seed + 19, 3) - 0.5) * Rb * 1.8;
  const riverS = (x, z) => { const al = -x * wi.dir.y + z * wi.dir.x; return x * wi.dir.x + z * wi.dir.y + wob(al); };
  const bankIn = wi && wi.wob ? 0.06 : Rb * 0.25, bankOut = wi && wi.wob ? 0.55 : Rb * 0.7, shelf = wi && wi.wob ? 1 : Rb;
  const rise = A.rise || ((x, z, r) => (fbm(x / (Rb * 6), z / (Rb * 6), 1, seed + 53, 3) - 0.35) * Rb * 0.9 * sstep(Rb * 7, groundR * 0.95, r));
  const inRiver = (x, z, m = 1) => { if (!wi) return false; const s = riverS(x, z); return s > wi.edge - m && s < wi.edge + riverW + m; };
  const hs = wi ? groundR * 1.45 : groundR;
  const rEnd = farR * (K.forest ? 1.6 : 3);
  const base = (x, z, r) => {
    if (wi) {
      const s = riverS(x, z), e = wi.edge;
      return -depth * sstep(e - bankIn, e + bankOut, s) - depth * 0.8 * sstep(e + shelf, e + shelf * 4, s) * (1 - sstep(e + riverW - 2, e + riverW, s))
        + (depth * 1.8 + 0.35) * sstep(e + riverW, e + riverW + Math.max(2, riverW * 0.2), s);
    }
    return rise(x, z, r); // the near ground's own gentle rise
  };
  const drop = (r) => (Rb * 0.04 + F.w0 * 0.3) * (1 - sstep(groundR, groundR * 1.25, r)); // tucked just under the near ground's edge
  const amp = (K.hills || 0) * farR;
  const hills = (x, z, r) => {
    const m = sstep(hs, hs + farR * 0.35, r); if (m <= 0) return 0;
    let h = 0;
    if (amp) h += (fbm(x / (farR * 0.25), z / (farR * 0.25), 1, seed + 71, 4) - 0.32) * amp;
    if (K.ridge) h += Math.max(0, fbm(x / (farR * 0.45), z / (farR * 0.45), 2, seed + 81, 4) - 0.42) * farR * K.ridge * 3 * sstep(farR * 0.5, farR * 1.3, r);
    if (K.dunes) {
      const u = x * 0.8 + z * 0.6, v = -x * 0.6 + z * 0.8, n = fbm(u / 24, v / 70, 3, seed + 61, 3), ridge = 1 - Math.abs(2 * n - 1);
      h += Math.pow(ridge, 1.8) * lerp(1.2, 7, sstep(hs, farR * 1.2, r)) + (fbm(x / 90, z / 90, 4, seed + 63, 3) - 0.45) * 5;
    }
    if (K.mesas) { const n = fbm(x / (farR * 0.3), z / (farR * 0.3), 5, seed + 91, 3); h += sstep(0.58, 0.68, n) * (4 + 4 * fbm(x / 40, z / 40, 6, seed + 93, 2)) * sstep(farR * 1.0, farR * 1.5, r); }
    if (wi) { const s = riverS(x, z); h = Math.max(0, h) * ((1 - sstep(wi.edge - 6, wi.edge - 1, s)) + sstep(wi.edge + riverW + 2, wi.edge + riverW + 10, s)); }
    return h * m;
  };
  const Hgt = (x, z) => { const r = Math.hypot(x, z); return base(x, z, r) - drop(r) + hills(x, z, r); };
  // the ground right under something, wherever it is (the near ground where there is near ground)
  const groundAt = (x, z) => { const r = Math.hypot(x, z); if (r < groundR * 0.985) { if (nearH) return nearH(x, z); if (wi && r < groundR) return base(x, z, r); } return Hgt(x, z); };

  // ---------- small helpers ----------
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  function inst(geo, mat, list, o = {}) {
    if (!list.length || !mat || (geo.index && !geo.index.count)) { geo.dispose(); return null; }
    const im = new THREE.InstancedMesh(geo, mat, list.length), anyCol = list.some((t) => t.col);
    list.forEach((t, i) => {
      ee.set(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ'); qq.setFromEuler(ee); pv.set(t.x, t.y, t.z);
      sv.set(t.s * (t.sx || 1), t.s * (t.sy || 1), t.s * (t.sz || 1)); m4.compose(pv, qq, sv); im.setMatrixAt(i, m4);
      if (anyCol) im.setColorAt(i, t.col || WHITE);
    });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = !!o.cast; im.receiveShadow = !!o.recv; im.name = o.tag || ''; scene.add(im); track(geo); track(mat);
    // v5.12: plants, rocks and logs near the snake step aside (are hidden) while they stand between the camera and what
    // it is looking at (the open mouth, a part in Anatomy, a show), so nothing blocks the view
    // v5.50: the real-size grass carpet too (round a small snake it is taller than the camera is high)
    // v6.00: but never grass and other low ground cover (carpet, grass, heather, spinifex, lignum): hidden and shown again
    // by where the camera stood, tufts kept popping in and out as you went round the snake. Grass now stays put, the same
    // blades in the same places from every side (only right in front of the lens does it bow down out of the way, smoothly: vegetation(), uSlNear)
    if (ctx.occ && o.tag && !GROUND_COVER[o.tag]) {
      if (!geo.boundingSphere) geo.computeBoundingSphere(); const gr = geo.boundingSphere.radius, lim = Rb * 5;
      if (o.occR) { list.forEach((t, i) => { const m = new THREE.Matrix4(); im.getMatrixAt(i, m); ctx.occ.push({ im, i, m, c: new THREE.Vector3(t.x, t.y + o.occR * t.s * 0.5, t.z), r: o.occR * t.s, hid: false }); }); } // (v5.93: big trees near the snake: by their trunk's size, at any distance)
      else list.forEach((t, i) => { if (Math.hypot(t.x, t.z) > lim) return; const r = gr * t.s * Math.max(t.sx || 1, t.sy || 1, t.sz || 1); if (r < F.w0 * 1.5) return; const m = new THREE.Matrix4(); im.getMatrixAt(i, m); ctx.occ.push({ im, i, m, c: new THREE.Vector3(t.x, t.y + r * 0.5, t.z), r, hid: false }); });
    }
    addTris(o.tag || 'misc', ((geo.index ? geo.index.count : geo.attributes.position.count) / 3) * list.length);
    return im;
  }
  // points scattered between rMin and rMax ('area': even cover, 'lin': thinning out with distance), at least minD apart
  function scatter(n, rMin, rMax, minD, ok, distr = 'area', tries = 24) {
    const out = [], grid = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663;
    for (let k = 0; k < n; k++) for (let t = 0; t < tries; t++) {
      const a = R() * TAU, r = distr === 'lin' ? lerp(rMin, rMax, R()) : Math.sqrt(lerp(rMin * rMin, rMax * rMax, R())), x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (ok && !ok(x, z, r)) continue;
      if (minD > 0) {
        const ci = Math.floor(x / minD), cj = Math.floor(z / minD); let bad = false;
        for (let di = -1; di <= 1 && !bad; di++) for (let dj = -1; dj <= 1 && !bad; dj++) { const c = grid.get(key(ci + di, cj + dj)); if (c) for (const p of c) if ((p.x - x) ** 2 + (p.z - z) ** 2 < minD * minD) { bad = true; break; } }
        if (bad) continue;
        const kk = key(ci, cj); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push({ x, z });
      }
      out.push({ x, z, r }); break;
    }
    return out;
  }
  const tex = makeTextures(THREE, rng, fbm, seed, track);

  // ---------- geometry builders ----------
  class GB {
    constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
    v(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
    tri(a, b, c) { this.i.push(a, b, c); }
    geo() {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
    }
  }
  const W1 = [1, 1, 1];
  // a tube along a line of points: trunks, branches, logs
  function tube(gb, pts, rads, seg, o = {}) {
    const n = pts.length, T = V(0, 0, 0), B = V(0, 0, 0), d = V(0, 0, 0); let N = null, vAcc = 0; const start = gb.p.length / 3;
    for (let k = 0; k < n; k++) {
      T.subVectors(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)]).normalize();
      if (!N) N = (Math.abs(T.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)).cross(T).normalize(); else N.addScaledVector(T, -N.dot(T)).normalize();
      B.crossVectors(T, N); if (k) vAcc += pts[k].distanceTo(pts[k - 1]);
      const p = pts[k], col = o.col ? o.col(p.y, k / (n - 1)) : W1;
      for (let s = 0; s <= seg; s++) {
        const th = (s / seg) * TAU, c = Math.cos(th), sn = Math.sin(th);
        d.set(N.x * c + B.x * sn, N.y * c + B.y * sn, N.z * c + B.z * sn);
        const r = rads[k] * (o.flare ? o.flare(th, p.y) : 1);
        gb.v(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r, d.x, d.y, d.z, (s / seg) * (o.uRep || 1), vAcc / (o.vLen || 1), col);
      }
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < seg; s++) { const a = start + k * (seg + 1) + s, b = a + 1, c = a + seg + 1, e = c + 1; gb.tri(a, b, c); gb.tri(b, e, c); }
  }
  function spine(p0, dir, len, n, Rn, up, wob) {
    const pts = [p0.clone()], d = dir.clone().normalize(), p = p0.clone();
    for (let k = 1; k <= n; k++) { d.x += (Rn() - 0.5) * wob; d.z += (Rn() - 0.5) * wob; d.y += (Rn() - 0.5) * wob * 0.5 + up / n; d.normalize(); p.addScaledVector(d, len / n); pts.push(p.clone()); }
    return pts;
  }
  const along = (pts, t) => { const f = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)); return pts[i].clone().lerp(pts[i + 1], f - i); };
  const dirAt = (pts, t) => { const f = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)); return pts[i + 1].clone().sub(pts[i]).normalize(); };
  // a leaf spray card; its normals point out of the crown, so a crown is lit like a soft mass of leaves
  const _a1 = V(0, 0, 0), _a2 = V(0, 0, 0), _o = V(0, 0, 0), _n = V(0, 0, 0), _q = V(0, 0, 0);
  function card(gb, c, w, h, nrm, upv, ctr, crR, o = {}) {
    _a2.copy(upv).addScaledVector(nrm, -upv.dot(nrm)); if (_a2.lengthSq() < 1e-8) _a2.set(0, 1, 0).addScaledVector(nrm, -nrm.y); _a2.normalize();
    _a1.crossVectors(_a2, nrm).normalize();
    const i0 = gb.p.length / 3, sq = o.sq || 1;
    for (const [sx, sy, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      _q.copy(c).addScaledVector(_a1, sx * w * 0.5).addScaledVector(_a2, sy * h * 0.5);
      _o.copy(_q).sub(ctr); _o.y *= sq; const dd = _o.length() / Math.max(1e-6, crR); _o.normalize();
      _n.copy(_o).multiplyScalar(0.8).addScaledVector(nrm, nrm.dot(_o) < 0 ? -0.25 : 0.25).normalize();
      if (o.upN) _n.lerp(UP, o.upN).normalize();
      const sh = clamp(0.42 + 0.62 * dd, 0.4, 1.06) * (o.dark || 1);
      gb.v(_q.x, _q.y, _q.z, _n.x, _n.y, _n.z, u, v, [sh, sh, sh]);
    }
    gb.tri(i0, i0 + 1, i0 + 2); gb.tri(i0, i0 + 2, i0 + 3);
  }
  // a long bent strip: palm fronds, fern fronds, big leaves (a slight V fold along the middle)
  function ribbon(gb, p0, d, len, segs, wK, droop, Rn, o = {}) {
    let across = V(0, 0, 0).crossVectors(d, UP); if (across.lengthSq() < 1e-6) across.set(1, 0, 0); across.normalize().applyAxisAngle(d, (Rn() - 0.5) * 0.7);
    const i0 = gb.p.length / 3, t = V(0, 0, 0), nn = V(0, 0, 0), p = V(0, 0, 0);
    for (let k = 0; k <= segs; k++) {
      const s = k / segs; p.copy(p0).addScaledVector(d, len * s); p.y -= droop * len * s * s;
      t.copy(d).multiplyScalar(len); t.y -= 2 * droop * len * s; t.normalize(); nn.crossVectors(across, t).normalize(); if (nn.y < 0) nn.negate();
      const w = wK(s) * len, fold = w * (o.fold || 0.18), sh = (o.base || 0.7) + 0.35 * s;
      const nOut = V(nn.x * 0.6 + d.x * 0.5, nn.y * 0.6 + 0.2, nn.z * 0.6 + d.z * 0.5).normalize();
      gb.v(p.x - across.x * w * 0.5, p.y - across.y * w * 0.5, p.z - across.z * w * 0.5, nOut.x, nOut.y, nOut.z, 0, s, [sh, sh, sh]);
      gb.v(p.x + nn.x * fold, p.y + nn.y * fold, p.z + nn.z * fold, nOut.x, nOut.y, nOut.z, 0.5, s, [sh, sh, sh]);
      gb.v(p.x + across.x * w * 0.5, p.y + across.y * w * 0.5, p.z + across.z * w * 0.5, nOut.x, nOut.y, nOut.z, 1, s, [sh, sh, sh]);
    }
    for (let k = 0; k < segs; k++) { const a = i0 + k * 3; gb.tri(a, a + 3, a + 1); gb.tri(a + 1, a + 3, a + 4); gb.tri(a + 1, a + 4, a + 2); gb.tri(a + 2, a + 4, a + 5); }
  }
  const woodCol = (moss) => (y) => { const ao = 0.55 + 0.45 * sstep(-0.3, 1.6, y), m = moss * (1 - sstep(0.2, 3.5, y)); return [ao * lerp(1, 0.62, m), ao * lerp(1, 0.86, m), ao * lerp(1, 0.5, m)]; };

  // ---------- trees ----------
  const TREE = {
    broad:   { H: [14, 23], o: { trunkFrac: 0.33, leader: 0.82, spread: 0.36, el0: 28, elR: 32, up: 0.35, card: 0.085, perM: 3.4, nMain: 6, rK: 0.022, moss: 0.5 }, bark: 'furrow', barkTint: '#a59a8c', spray: 'broad' },
    tropic:  { H: [20, 32], o: { trunkFrac: 0.58, leader: 0.8, spread: 0.3, el0: 42, elR: 30, up: 0.2, card: 0.075, perM: 3.2, nMain: 6, rK: 0.019, buttress: 1, moss: 0.9 }, bark: 'smooth', barkTint: '#a8a294', spray: 'tropic' },
    savanna: { H: [6, 10.5], o: { trunkFrac: 0.3, leader: 0.55, spread: 0.55, el0: 52, elR: 26, up: 0.08, card: 0.14, perM: 3.6, nMain: 5, rK: 0.03, moss: 0 }, bark: 'furrow', barkTint: '#8d8070', spray: 'olive' },
    pine:    { H: [10, 18], o: { trunkFrac: 0.6, leader: 0.9, spread: 0.24, el0: 48, elR: 34, up: 0.45, card: 0.075, perM: 3.8, nMain: 6, rK: 0.02, moss: 0.15 }, bark: 'plates', barkTint: '#d7a07a', spray: 'needle' },
    spruce:  { H: [14, 25], spruce: 1, bark: 'plates', barkTint: '#8f8074', spray: 'needle' },
    palm:    { H: [9, 16], palm: 1, bark: 'rings', barkTint: '#a09484', spray: 'palm' },
    // v5.93: coolibah (the eucalypt of the Channel Country's channels: a short crooked trunk, pale bark, a wide open crown of
    // grey-green leaves) and the bald cypress of the swamps of the south-eastern USA
    coolibah: { H: [8, 13], o: { trunkFrac: 0.22, leader: 0.55, spread: 0.5, el0: 38, elR: 32, up: 0.1, card: 0.13, perM: 2.8, nMain: 5, rK: 0.032, moss: 0 }, bark: 'smooth', barkTint: '#cfc6b6', spray: 'saltbush' },
    cypress: { H: [16, 26], cypress: 1, knees: 1, bark: 'furrow', barkTint: '#b3a08a', spray: 'cypress' },
  };
  const treeMats = {};
  function treeGeo(ty, Rn, Ht, lod) { const T = TREE[ty]; return T.palm ? palmTree(Rn, Ht, lod) : T.spruce ? spruceTree(Rn, Ht, lod) : T.cypress ? cypressTree(Rn, Ht, lod) : broadTree(Rn, Ht, lod, T.o); }
  function placeTree(ty, geo, items, occR) {
    const T = TREE[ty];
    if (!treeMats[ty]) treeMats[ty] = { bark: barkMat(tex.bark(T.bark), T.barkTint), fol: foliageMat(tex.spray(T.spray)), moss: null };
    const m = treeMats[ty];
    const oo = occR ? { occR } : {};
    inst(geo.wood, m.bark, items.map((t) => ({ ...t, col: tint(0.85, 1.1, 0.06) })), { tag: 'trees', cast: !!occR, ...oo });
    inst(geo.fol, m.fol, items.map((t) => ({ ...t, col: tint(0.78, 1.12, ty === 'savanna' || ty === 'coolibah' ? 0.2 : 0.14) })), { tag: 'trees', ...oo });
    if (geo.moss) { if (!m.moss) m.moss = foliageMat(tex.spray('smoss'), { alphaTest: 0.3 }); inst(geo.moss, m.moss, items.map((t) => ({ ...t, col: tint(0.85, 1.1, 0.08) })), { tag: 'trees', ...oo }); }
  }
  // cypress knees: woody cones 10-60 cm high that rise from the roots round a bald cypress, out of the water and mud
  let kneeGeo = null, kneeMat = null;
  function knees(trees, k) {
    if (!kneeGeo) {
      const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.11 * Math.pow(1 - t, 0.7) * (1 + 0.5 * Math.exp(-t * 6)) + 0.004, t)); }
      kneeGeo = new THREE.LatheGeometry(pts, low ? 6 : 9); const pp = kneeGeo.attributes.position;
      for (let i = 0; i < pp.count; i++) { const y = pp.getY(i), a = Math.atan2(pp.getZ(i), pp.getX(i)), w = 1 + 0.18 * Math.sin(a * 3 + y * 4); pp.setX(i, pp.getX(i) * w); pp.setZ(i, pp.getZ(i) * w); }
      kneeGeo.computeVertexNormals(); const cl = []; for (let i = 0; i < pp.count; i++) { const k2 = 0.6 + 0.4 * Math.min(1, pp.getY(i) * 2); cl.push(k2, k2, k2); } kneeGeo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
      kneeMat = barkMat(tex.bark('furrow'), '#8b7a66');
    }
    const list = [];
    for (const t of trees) { const n = Math.round((4 + R() * 7) * k); for (let i = 0; i < n; i++) { const a = R() * TAU, r = (1.0 + R() * 2.4) * t.s, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (dist2snake(x, z) < F.w0 * 4 + 0.25) continue; const h = 0.12 + R() * 0.45; list.push({ x, y: groundAt(x, z) - 0.03, z, ry: R() * TAU, rx: (R() - 0.5) * 0.25, rz: (R() - 0.5) * 0.25, s: h, sx: 0.8 + R() * 0.5, sz: 0.8 + R() * 0.5 }); } }
    if (list.length) inst(kneeGeo.clone(), kneeMat, list, { tag: 'knees', cast: true, recv: true });
  }
  // v5.93: a bald cypress: a tall straight trunk swelling into a fluted buttress at the water line, a flat open crown of
  // horizontal limbs with feathery light-green sprays, and grey-green Spanish moss hanging from the limbs
  function cypressTree(Rn, Ht, lod) {
    const wood = new GB(), fol = new GB(), moss = new GB(), rT = Ht * 0.02 * (0.85 + Rn() * 0.3), wc = woodCol(0.25), nT = [12, 7, 4][lod], ph = Rn() * TAU;
    const tp = spine(V(0, -0.6, 0), V((Rn() - 0.5) * 0.05, 1, (Rn() - 0.5) * 0.05), Ht * 0.92 + 0.6, nT, Rn, 0, 0.04);
    const flare = (th, y) => 1 + Math.exp(-Math.max(0, y + 0.2) / (Ht * 0.06)) * (1.3 + (lod < 2 ? 0.9 * Math.pow(Math.abs(Math.cos(th * 3.5 + ph)), 6) : 0.3));
    tube(wood, tp, tp.map((p, i) => rT * (1 - 0.7 * (i / nT))), [14, 8, 5][lod], { flare, uRep: Math.max(2, Math.round((TAU * rT) / 0.45)), vLen: 1.1, col: wc });
    const nMain = [9, 6, 4][lod], cs = Ht * 0.07 * [1, 1.5, 2.4][lod], nrm = V(0, 0, 0), upv = V(0, 0, 0), ctr = V(0, Ht * 0.8, 0);
    for (let b = 0; b < nMain; b++) {
      const y0 = Ht * lerp(0.5, 0.9, (b + Rn() * 0.7) / nMain), org = along(tp, (y0 + 0.6) / (Ht * 0.92 + 0.6)), az = b * 2.4 + Rn() * 0.6, el = (lerp(65, 95, Rn()) * Math.PI) / 180;
      const len = Ht * lerp(0.16, 0.3, Rn()) * (1.1 - (y0 / Ht - 0.5)), dir = V(Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az));
      const bp = spine(org, dir, len, [5, 3, 2][lod], Rn, -0.05, 0.35);
      tube(wood, bp, bp.map((_, i) => rT * 0.38 * (1 - (0.85 * i) / (bp.length - 1)) + 0.01), [5, 4, 3][lod], { uRep: 2, vLen: 1.1, col: wc });
      const nC = Math.max(2, Math.round((len / cs) * [2.4, 1.2, 0.6][lod]));
      for (let k = 0; k < nC; k++) {
        const t = 0.25 + 0.75 * Rn(), p = along(bp, t).add(V(Rn() - 0.5, (Rn() - 0.3) * 0.6, Rn() - 0.5).multiplyScalar(cs * 0.8));
        nrm.set(Rn() - 0.5, 0.6 + Rn() * 0.4, Rn() - 0.5).normalize(); upv.copy(dirAt(bp, t)).addScaledVector(UP, 0.3);
        const sz = cs * (0.8 + Rn() * 0.5); card(fol, p, sz * 1.3, sz, nrm, upv, ctr, Ht * 0.3, { upN: 0.35 });
      }
      // Spanish moss: strands 0.4-1.6 m long hanging straight down from the limb
      const nM = lod === 2 ? 1 : Math.round(lerp(2, 5, Rn()) * (lod ? 0.6 : 1));
      for (let k = 0; k < nM; k++) {
        const t = 0.15 + 0.8 * Rn(), p = along(bp, t), h = lerp(0.5, 1.7, Rn()) * (Ht / 20), w = h * lerp(0.35, 0.6, Rn()), a = Rn() * Math.PI;
        for (const da of [0, Math.PI / 2]) card(moss, V(p.x, p.y - h * 0.5, p.z), w, h, V(Math.cos(a + da), 0, Math.sin(a + da)), UP, V(p.x, p.y + h, p.z), h * 2, { upN: 0.2 });
      }
    }
    return { wood: wood.geo(), fol: fol.geo(), moss: moss.p.length ? moss.geo() : null };
  }
  function broadTree(Rn, Ht, lod, o) {
    const wood = new GB(), fol = new GB(), rT = Ht * o.rK * (0.85 + Rn() * 0.3), wc = woodCol(o.moss || 0);
    const segT = [12, 7, 5][lod], segB = [6, 4, 3][lod], segS = [4, 3, 3][lod], top = Ht * o.leader, nT = [10, 6, 3][lod];
    const tp = spine(V(0, -0.6, 0), V((Rn() - 0.5) * 0.12, 1, (Rn() - 0.5) * 0.12), top + 0.6, nT, Rn, 0, 0.08);
    const bPh = Rn() * TAU;
    const flare = (th, y) => 1 + Math.exp(-Math.max(0, y) / (rT * (o.buttress ? 5 : 2.4))) * (o.buttress && lod < 2 ? 0.25 + 2.8 * Math.pow(Math.abs(Math.cos(th * 2.5 + bPh)), 8) : 0.5);
    tube(wood, tp, tp.map((p, i) => rT * (1 - 0.75 * (i / nT))), segT, { flare, uRep: Math.max(2, Math.round((TAU * rT) / 0.55)), vLen: 1.1, col: wc });
    const leafy = [], nMain = Math.max(3, o.nMain + ((Rn() * 2) | 0) - (lod === 2 ? 2 : 0));
    for (let b = 0; b < nMain; b++) {
      const y0 = Ht * lerp(o.trunkFrac, o.leader * 0.93, (b + Rn() * 0.8) / nMain), org = along(tp, (y0 + 0.6) / (top + 0.6));
      const az = b * 2.4 + Rn() * 0.8, el = ((o.el0 + Rn() * o.elR) * Math.PI) / 180, hf = clamp((y0 / Ht - o.trunkFrac) / (1 - o.trunkFrac), 0, 1);
      const dir = V(Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az));
      const len = Ht * o.spread * (0.75 + Rn() * 0.5) * (1 - 0.5 * hf), bp = spine(org, dir, len, [5, 3, 2][lod], Rn, o.up, 0.3), rb = rT * (0.62 - 0.25 * hf);
      tube(wood, bp, bp.map((_, i) => rb * (1 - (0.85 * i) / (bp.length - 1)) + 0.012), segB, { uRep: 2, vLen: 1.1, col: wc });
      leafy.push({ pts: bp, t0: 0.4, len });
      const nSub = [4, 3, 2][lod];
      for (let s = 0; s < nSub; s++) {
        const ts = 0.3 + (0.62 * (s + Rn() * 0.7)) / nSub, o2 = along(bp, ts), bd = dirAt(bp, ts);
        const side = V(Rn() - 0.5, Rn() * 0.5, Rn() - 0.5); side.addScaledVector(bd, -side.dot(bd)).normalize();
        const d2 = bd.clone().multiplyScalar(0.6).add(side.multiplyScalar(0.8)).normalize(), l2 = len * (0.35 + Rn() * 0.3);
        const sp = spine(o2, d2, l2, [3, 2, 1][lod], Rn, o.up, 0.35);
        if (lod < 2) tube(wood, sp, sp.map((_, i) => rb * 0.42 * (1 - (0.8 * i) / (sp.length - 1)) + 0.006), segS, { uRep: 1, vLen: 1.1, col: wc });
        leafy.push({ pts: sp, t0: 0.1, len: l2 });
      }
    }
    leafy.push({ pts: tp.slice(Math.floor(tp.length * 0.6)), t0: 0, len: top * 0.4 });
    const c = V(0, 0, 0); let cnt = 0, crR = 0;
    for (const lb of leafy) for (const p of lb.pts) { c.add(p); cnt++; }
    c.divideScalar(cnt); for (const lb of leafy) for (const p of lb.pts) crR = Math.max(crR, p.distanceTo(c));
    const cs = Ht * o.card * [1, 1.5, 2.4][lod], per = o.perM * [1, 0.34, 0.1][lod] / (Ht * o.card / 1.5);
    const nrm = V(0, 0, 0), upv = V(0, 0, 0);
    for (const lb of leafy) {
      const n = Math.max(1, Math.round(lb.len * per));
      for (let k = 0; k < n; k++) {
        const t = lerp(lb.t0, 1, Math.pow(Rn(), 0.6)), p = along(lb.pts, t).add(V(Rn() - 0.5, Rn() - 0.5, Rn() - 0.5).multiplyScalar(cs * 0.7));
        const out = p.clone().sub(c); out.y *= 0.7; out.normalize();
        nrm.set(Rn() - 0.5, Rn() - 0.5, Rn() - 0.5).normalize().lerp(out, 0.35).normalize();
        upv.copy(out).add(dirAt(lb.pts, t)).addScaledVector(UP, 0.5);
        const s = cs * (0.7 + Rn() * 0.6); card(fol, p, s, s, nrm, upv, c, crR, { sq: 1.3 });
      }
    }
    return { wood: wood.geo(), fol: fol.geo() };
  }
  function spruceTree(Rn, Ht, lod) {
    const wood = new GB(), fol = new GB(), rT = Ht * 0.017 * (0.85 + Rn() * 0.3), nT = [8, 5, 3][lod], wc = woodCol(0.3);
    const tp = spine(V(0, -0.5, 0), V((Rn() - 0.5) * 0.04, 1, (Rn() - 0.5) * 0.04), Ht + 0.5, nT, Rn, 0, 0.02);
    tube(wood, tp, tp.map((_, i) => rT * (1 - 0.9 * (i / nT)) + 0.01), [10, 6, 4][lod], { flare: (th, y) => 1 + 0.5 * Math.exp(-Math.max(0, y) / (rT * 2.5)), uRep: Math.max(2, Math.round((TAU * rT) / 0.5)), vLen: 1.1, col: wc });
    const bare = Ht * (0.1 + Rn() * 0.18), dy = ([0.55, 0.95, 1.7][lod] * Ht) / 20, cs = Ht * 0.068 * [1, 1.35, 2][lod], nrm = V(0, 0, 0);
    for (let y = bare; y < Ht * 0.96; y += dy * (0.8 + Rn() * 0.4)) {
      const f = (y - bare) / (Ht - bare), len = (1 - f) * Ht * 0.3 * (0.85 + Rn() * 0.3) + 0.35, nb = [5, 4, 3][lod], org = along(tp, (y + 0.5) / (Ht + 0.5));
      for (let b = 0; b < nb; b++) {
        const az = (b / nb) * TAU + Rn() * 0.7 + y * 1.7, dir = V(Math.cos(az), lerp(-0.3, 0.3, f), Math.sin(az)).normalize();
        const bp = spine(org, dir, len, 2, Rn, -0.25 * (1 - f), 0.12);
        if (lod === 0) tube(wood, bp, [rT * 0.28 * (1 - f) + 0.015, 0.012, 0.005], 3, { uRep: 1, vLen: 1, col: wc });
        const nC = lod === 2 ? (b % 2 ? 0 : 1) : Math.max(1, Math.round(len / (cs * (lod ? 0.95 : 0.65))));
        for (let k = 0; k < nC; k++) {
          const t = (k + 0.6) / (nC + 0.2), p = along(bp, t), bd = dirAt(bp, t), side = V(-bd.z, 0, bd.x).normalize();
          nrm.crossVectors(bd, side).normalize(); if (nrm.y < 0) nrm.negate(); nrm.applyAxisAngle(bd, (Rn() - 0.5) * 1.0);
          const s = cs * (0.8 + Rn() * 0.4) * (0.75 + 0.5 * (1 - f));
          card(fol, p, s * 0.8, s * 1.15, nrm, bd, V(0, y - len * 0.5, 0), len + 0.5, { upN: 0.25 });
        }
      }
    }
    for (let k = 0; k < (lod === 2 ? 1 : 3); k++) { const a = (k / 3) * Math.PI; card(fol, V(0, Ht * 0.97, 0), cs * 0.6, cs * 1.2, V(Math.cos(a), 0, Math.sin(a)), UP, V(0, Ht * 0.8, 0), cs); }
    return { wood: wood.geo(), fol: fol.geo() };
  }
  function palmTree(Rn, Ht, lod) {
    const wood = new GB(), fol = new GB(), rT = clamp(Ht * 0.014, 0.08, 0.2), nT = [8, 5, 3][lod], la = Rn() * TAU, lean = 0.1 + Rn() * 0.25;
    const tp = spine(V(0, -0.4, 0), V(Math.cos(la) * lean, 1, Math.sin(la) * lean), Ht + 0.4, nT, Rn, 0.15, 0.03);
    tube(wood, tp, tp.map(() => rT), [9, 6, 4][lod], { flare: (th, y) => 1 + 0.6 * Math.exp(-Math.max(0, y) / 0.5), uRep: 2, vLen: 1, col: woodCol(0.4) });
    const topP = tp[tp.length - 1], nF = [15, 10, 7][lod], fl = clamp(Ht * 0.32, 1.4, 5), segs = [7, 4, 3][lod];
    for (let f = 0; f < nF; f++) {
      const az = f * 2.4 + Rn() * 0.5, el = lerp(0.35, 1.9, Math.pow(Rn(), 0.8)), d = V(Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az));
      ribbon(fol, topP, d, fl * (0.8 + Rn() * 0.4), segs, (s) => 0.3 * Math.pow(Math.sin(Math.PI * (0.08 + 0.92 * s)), 0.7), 0.35 + Rn() * 0.4, Rn, { fold: 0.22, base: 0.55 });
    }
    return { wood: wood.geo(), fol: fol.geo() };
  }
  function shrubGeo(Rn, h, lod, o = {}) {
    const wood = new GB(), fol = new GB(), wc = woodCol(0);
    if (lod === 0 && o.stems !== 0) for (let k = 0; k < 4; k++) { const a = Rn() * TAU, sp = spine(V(0, -0.05, 0), V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4), h * 0.7, 2, Rn, 0, 0.3); tube(wood, sp, [h * 0.02, h * 0.014, h * 0.006], 3, { col: wc }); }
    const c = V(0, h * 0.5, 0), rx = h * 0.62 * (o.wide || 1), ry = h * 0.5, n = Math.round((o.n || 34) * [1, 0.45, 0.22][lod]), cs = h * (o.card || 0.5) * [1, 1.35, 1.8][lod], nrm = V(0, 0, 0);
    for (let k = 0; k < n; k++) {
      let p; for (let t = 0; t < 20; t++) { p = V(Rn() * 2 - 1, Rn() * 2 - 1, Rn() * 2 - 1); if (p.lengthSq() < 1) break; }
      p.multiplyScalar(Math.pow(p.length(), -0.45) || 1); p.set(p.x * rx, Math.max(p.y * ry, -ry * 0.75), p.z * rx).add(c);
      const out = p.clone().sub(c).normalize(); nrm.set(Rn() - 0.5, Rn() - 0.5, Rn() - 0.5).normalize().lerp(out, 0.4).normalize();
      card(fol, p, cs * (0.75 + Rn() * 0.5), cs * (0.75 + Rn() * 0.5), nrm, out.clone().addScaledVector(UP, 0.8), c, Math.max(rx, ry), { dark: o.bright || 1 });
    }
    return { wood: wood.geo(), fol: fol.geo() };
  }
  function rosetteGeo(Rn, h, lod, o) { // ferns and big-leaved plants: fronds arching out of the middle
    const fol = new GB(), nF = Math.max(3, Math.round(o.n * [1, 0.6][Math.min(1, lod)])), segs = [5, 3][Math.min(1, lod)];
    for (let f = 0; f < nF; f++) {
      const az = f * 2.4 + Rn() * 0.6, el = lerp(o.el0, o.el1, Rn()), d = V(Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az));
      ribbon(fol, V(0, 0, 0), d, h * (0.75 + Rn() * 0.5), segs, o.wK, o.droop * (0.7 + Rn() * 0.6), Rn, { fold: o.fold || 0.15, base: 0.55 });
    }
    return fol.geo();
  }
  function tuftGeo(Rn, n, h, cA, cB, spread, o = {}) { // blades of grass, reeds, heather, spinifex
    const pos = [], col = [], ca = new THREE.Color(cA), cb = new THREE.Color(cB), tip = o.tip ? new THREE.Color(o.tip) : null, seg = o.seg || 3;
    for (let b = 0; b < n; b++) {
      const a = Rn() * TAU, r = Math.sqrt(Rn()) * spread, x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, hh = h * (0.5 + Rn() * 0.65);
      const lean = (o.lean || 0.35) * (0.4 + Rn() * 1.1) * (o.outward ? 0.4 + r / Math.max(1e-6, spread) : 1), la = o.outward ? a + (Rn() - 0.5) * 0.6 : Rn() * TAU, w = h * (o.w || 0.03) * (0.7 + Rn() * 0.6);
      const c = ca.clone().lerp(cb, Rn()); let prev = null;
      for (let s = 0; s <= seg; s++) {
        const f = s / seg, y = hh * f * (1 - 0.3 * lean * f), off = lean * hh * f * f * 0.7, cx = x0 + Math.cos(la) * off, cz = z0 + Math.sin(la) * off, ww = w * (1 - f * 0.85);
        const Lp = [cx - Math.sin(la) * ww, y, cz + Math.cos(la) * ww], Rp = [cx + Math.sin(la) * ww, y, cz - Math.cos(la) * ww];
        if (prev) { pos.push(...prev[0], ...prev[1], ...Lp, ...prev[1], ...Rp, ...Lp); const cc = (tip && f > 0.55 ? c.clone().lerp(tip, (f - 0.55) * 1.8) : c.clone()).multiplyScalar(0.45 + 0.55 * f); for (let k = 0; k < 6; k++) col.push(cc.r, cc.g, cc.b); }
        prev = [Lp, Rp];
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    // blades are lit mostly from above, like a meadow (not by their own random facing)
    const nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) { const v = V(nr.getX(i), nr.getY(i), nr.getZ(i)); if (v.y < 0) v.negate(); v.lerp(UP, 0.55).normalize(); nr.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  function clumpGeo(Rn, nC, o = {}) { // a clump of grass: crossed upright cards, each a tuft of many blades
    const gb = new GB(), nrm = V(0, 0, 0);
    for (let k = 0; k < nC; k++) {
      const a = (k / nC) * Math.PI + Rn() * 0.4, w = (o.w || 1.2) * (0.8 + Rn() * 0.4), h = (o.tight ? 0.65 : 0.8) + Rn() * 0.4, sp = o.tight ? 0.12 : 0.25, off = V((Rn() - 0.5) * sp, 0, (Rn() - 0.5) * sp);
      nrm.set(Math.cos(a), 0, Math.sin(a)); const lean = V(Math.cos(a + 1.57), 0, Math.sin(a + 1.57)).multiplyScalar((Rn() - 0.5) * 0.3).add(UP).normalize();
      card(gb, off.clone().addScaledVector(lean, h * 0.5).setY(h * 0.48), w, h, nrm, lean, V(0, -0.6, 0), 1.2, { upN: 0.65 });
    }
    return gb.geo();
  }
  function rockGeo(sd, detail, o = {}) {
    const g = weld(THREE, new THREE.IcosahedronGeometry(1, detail)), p = g.attributes.position, v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const n = fbm(v.x * 1.4 + 5, v.y * 1.4, v.z * 1.4, sd, 4), n2 = fbm(v.x * 4, v.y * 4, v.z * 4, sd + 7, 2);
      v.multiplyScalar(0.68 + n * 0.62 + (n2 - 0.5) * 0.12); v.y *= o.flat || 0.7; if (v.y < -0.22) v.y = -0.22 - (v.y + 0.22) * 0.15;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const nr = g.attributes.normal, uv = [], col = [], moss = new THREE.Color(o.moss || '#6f8a4a'), cc = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      uv.push(p.getX(i) * 0.6 + p.getZ(i) * 0.35, p.getY(i) * 0.8 + p.getZ(i) * 0.5);
      const m = o.moss ? sstep(0.35, 0.85, nr.getY(i) + (fbm(p.getX(i) * 3, p.getY(i) * 3, p.getZ(i) * 3, sd + 3, 2) - 0.5) * 0.8) : 0, ao = 0.6 + 0.4 * sstep(-0.25, 0.3, p.getY(i));
      cc.setRGB(1, 1, 1).lerp(moss, m * 0.85).multiplyScalar(ao); col.push(cc.r, cc.g, cc.b);
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere();
    return g;
  }
  // foliage keeps its crown-shaped normals on both faces (no dark backs), so a crown reads as one soft mass
  const foliageMat = (map, o = {}) => {
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: o.alphaTest || 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.8, metalness: 0, color: o.color || '#ffffff' });
    return track(vegetation(THREE, m, { near: !!o.near }));
  };
  const barkMat = (map, tint) => track(new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.5, roughness: 0.95, metalness: 0, vertexColors: true, color: tint }));

  // ---------- 1. the land ----------
  {
    const r0 = groundR * 0.9, nT = low ? 120 : 240, nR = low ? 44 : 96, nm = nearMesh.material;
    const cnt = (nT + 1) * (nR + 1), pos = new Float32Array(cnt * 3), uv = new Float32Array(cnt * 2), col = new Float32Array(cnt * 3);
    const dark = K.forest ? 0.78 : 0.92;
    for (let j = 0, k = 0; j <= nR; j++) {
      const r = r0 * Math.pow(rEnd / r0, j / nR);
      for (let i = 0; i <= nT; i++, k++) {
        const th = (i / nT) * TAU + (j % 2) * (Math.PI / nT) * 0, x = Math.cos(th) * r, z = Math.sin(th) * r, y = Hgt(x, z);
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 2] = x / (2 * groundR) + 0.5; uv[k * 2 + 1] = 0.5 - z / (2 * groundR);
        // patches of lighter and darker ground, mossy hints in woods, wet dark bed under the river - fading in past the near ground
        const n1 = fbm(x / 9, z / 9, 7, seed + 101, 3), n2 = fbm(x / 23, z / 23, 9, seed + 107, 3), fade = sstep(groundR, groundR * 1.6, r);
        let cr = 1, cg = 1, cb = 1; const b = lerp(1, (0.8 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.35) * dark, fade);
        cr *= b; cg *= b; cb *= b;
        if (K.forest) { const m = sstep(0.55, 0.72, n2) * 0.5 * fade; cr *= 1 - m * 0.3; cg *= 1 + m * 0.05; cb *= 1 - m * 0.45; }
        if (K.under === 'grass' || K.under === 'meadow') { const m = sstep(0.45, 0.7, n1) * 0.35 * fade; cr *= 1 - m * 0.25; cb *= 1 - m * 0.4; }
        if (wi && y < -depth * 0.4) { cr *= 0.5; cg *= 0.5; cb *= 0.45; }
        if (K.mesas) { const s = sstep(1.5, 6, y); cr *= 1 - 0.18 * s; cg *= 1 - 0.28 * s; cb *= 1 - 0.3 * s; }
        col[k * 3] = cr; col[k * 3 + 1] = cg; col[k * 3 + 2] = cb;
      }
    }
    const idx = new Uint32Array(nT * nR * 6);
    for (let j = 0, k = 0; j < nR; j++) for (let i = 0; i < nT; i++) { const a = j * (nT + 1) + i, b = a + 1, c = a + nT + 1, d = c + 1; idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const mat = track(new THREE.MeshStandardMaterial({ map: nm.map, bumpMap: nm.bumpMap, bumpScale: nm.bumpScale, roughness: 0.97, metalness: 0, vertexColors: true }));
    const land = new THREE.Mesh(g, mat); land.receiveShadow = false; scene.add(land); track(g); addTris('land', idx.length / 3);
  }

  // ---------- 2. trees ----------
  const tint = (k0, k1, hueJ) => { const k = lerp(k0, k1, R()); return new THREE.Color(k * (1 + (R() - 0.5) * hueJ), k, k * (1 + (R() - 0.5) * hueJ * 1.4)); };
  const notWet = (x, z) => !inRiver(x, z, 1.5);
  if (K.trees) {
    const rT = farR * (K.forest ? (low ? 1.25 : 1.5) : (low ? 1.6 : 2.1)), sp = K.spacing * (low ? 1.3 : 1), lod0 = low ? 16 : 22, lod1 = low ? 42 : 58;
    const grove = (x, z) => !K.clump || sstep(K.clump - 0.04, K.clump + 0.04, fbm(x / 34, z / 34, 0, seed + 200, 3)) > R() || R() < 0.025;
    const nTry = Math.round((Math.PI * (rT * rT - groundR * groundR)) / (sp * sp) * (K.clump ? 0.6 : 1.05));
    const spots = scatter(nTry, groundR * 1.05 + 0.5, rT, sp * 0.72, (x, z) => (K.wetTrees || notWet(x, z)) && grove(x, z), 'area', 6);
    const types = K.trees, pick = () => { let u = R() * types.reduce((s, t) => s + t[1], 0); for (const t of types) { u -= t[1]; if (u <= 0) return t[0]; } return types[0][0]; };
    const nVar = low ? [2, 2, 1] : [3, 2, 2], groups = new Map();
    for (const p of spots) { const ty = pick(), lod = p.r < lod0 ? 0 : p.r < lod1 ? 1 : 2, v = (R() * nVar[lod]) | 0, key = ty + '|' + lod + '|' + v; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p); }
    const mats = {};
    for (const [key, list] of groups) {
      const [ty, lodS, vS] = key.split('|'), lod = +lodS, T = TREE[ty], Rn = rng(seed + 3000 + ty.length * 97 + lod * 13 + +vS * 7), Ht = lerp(T.H[0], T.H[1], (+vS + 0.5) / nVar[lod] * 0.7 + Rn() * 0.3);
      const geo = treeGeo(ty, Rn, Ht, lod);
      const items = list.map((p) => ({ x: p.x, y: Hgt(p.x, p.z) - 0.05, z: p.z, ry: R() * TAU, rx: (R() - 0.5) * 0.05, rz: (R() - 0.5) * 0.05, s: 0.78 + R() * 0.4, col: null }));
      placeTree(ty, geo, items);
      if (T.knees && lod === 0) knees(items, 1);
    }
    stats.treeCount = spots.length;
  }
  // v5.93: a swamp's own trees stand close round the snake too (in the water and on the mud, never on the snake), with
  // their knees and Spanish moss, so the snake is seen in the swamp and not only in front of a far-off one
  if (kind === 'swamp') {
    const ty = K.trees[0][0], near = scatter(low ? 3 : 5, Math.max(Rb * 2.4, 2.2), groundR * 0.95, 4.5, (x, z) => dist2snake(x, z) > 1.4, 'area', 30);
    const groups = [[], []];
    near.forEach((p, i) => groups[i % 2].push({ x: p.x, y: groundAt(p.x, p.z) - 0.08, z: p.z, ry: R() * TAU, rx: (R() - 0.5) * 0.04, rz: (R() - 0.5) * 0.04, s: 0.75 + R() * 0.35, col: null }));
    groups.forEach((items, v) => { if (!items.length) return; const T = TREE[ty], Rn = rng(seed + 3900 + v * 7); const Ht = lerp(T.H[0], T.H[1], 0.3 + v * 0.4); placeTree(ty, treeGeo(ty, Rn, Ht, 0), items, Ht * 0.07); if (T.knees) knees(items, 1.6); });
  }

  // ---------- 3. undergrowth, shrubs, grass, rocks, logs ----------
  const U = K.under, q = low ? 0.3 : 1, near0 = groundR * 0.9;
  const put = (name, makeGeo, mat, n, rMin, rMax, size, o = {}) => {
    const spots = scatter(Math.round(n * q), rMin, rMax, o.minD || 0, (x, z, r) => (notWet(x, z) || (kind === 'swamp' && name === 'reeds' && !inRiver(x, z, -2.5))) && (!o.ok || o.ok(x, z, r)), o.distr || 'lin', 8);
    if (!spots.length) return;
    const nv = o.variants || 2, lists = Array.from({ length: nv }, () => []);
    for (const p of spots) {
      let s = size[0] + (size[1] - size[0]) * R();
      if (o.sizeAt) s *= o.sizeAt(p.x, p.z, p.r);
      if (o.clr && dist2snake(p.x, p.z) < o.clr(s)) continue;
      if (o.span) { // long things (logs) lie along the slope, both ends on the ground
        const ry = R() * TAU, hl = o.span * s, c = Math.cos(ry), sn = Math.sin(ry), h1 = groundAt(p.x + c * hl, p.z - sn * hl), h2 = groundAt(p.x - c * hl, p.z + sn * hl);
        lists[(R() * nv) | 0].push({ x: p.x, y: (h1 + h2) / 2 + (o.lift || 0) * s, z: p.z, ry, rz: Math.atan2(h1 - h2, 2 * hl), s }); continue;
      }
      lists[(R() * nv) | 0].push({ x: p.x, y: groundAt(p.x, p.z) + (o.lift || 0) * s, z: p.z, ry: R() * TAU, rx: (R() - 0.5) * (o.tilt || 0.1), rz: (R() - 0.5) * (o.tilt || 0.1), s, sy: o.sy ? lerp(o.sy[0], o.sy[1], R()) : 1, col: o.col ? o.col() : null }); }
    lists.forEach((lst, v) => { if (!lst.length) return; const g = makeGeo(rng(seed + name.length * 131 + v * 17), v); if (g.wood) { inst(g.wood, o.wmat, lst, { tag: name }); inst(g.fol, mat, lst, { tag: name }); } else inst(g, mat, lst, { tag: name, cast: o.cast, recv: o.recv }); });
  };
  // v6.26: grass tufts. Close to the snake a tuft is many narrow upright cards round its centre (a real clump, seen from
  // any side) instead of two or three crossed cards over a metre wide - next to a small snake those stood up as big flat
  // cards in the foreground. Further out, where a card is a few pixels, the cheaper wide clumps stay.
  const grassPut = (spray, n, rMin, rMax, size, o = {}) => {
    const rN = Math.min(rMax, rMin + Math.max(5, groundR * 1.5)), aAll = rMax * rMax - rMin * rMin, aN = rN * rN - rMin * rMin, nN = Math.round(n * aN / Math.max(1e-6, aAll) * 1.35);
    const mat = foliageMat(tex.spray(spray), { alphaTest: 0.35, near: true }), opt = { variants: 3, tilt: 0.12, col: () => tint(0.8, 1.12, 0.1), ...o };
    put('grass', (Rn) => clumpGeo(Rn, low ? 4 : 7, { w: (o.w || 1.2) * 0.38, tight: 1 }), mat, nN, rMin, rN, [size[0] * 0.75, size[1] * 0.8], opt);
    if (rMax > rN) put('grass', (Rn) => clumpGeo(Rn, low ? 2 : 3, o.w ? { w: o.w } : {}), mat, Math.max(0, n - Math.round(n * aN / Math.max(1e-6, aAll))), rN, rMax, size, opt);
  };
  const grassMat = () => track(vegetation(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 }), { near: true }));
  const twigMat = () => barkMat(tex.bark('furrow'), '#8a7d6c');
  const rockStyle = { moss: ['#8d8a80', '#6f8a4a'], grey: ['#9a958a', null], red: ['#9c7a62', null] /* (v6.26: a weathered red-tan - pure brick red read as a scatter of chocolate drops) */, sandstone: ['#b98e62', null], gibber: ['#6e3422', null], basalt: ['#57534e', null], soil: ['#6b6157', '#4d6530'] }[K.rock || 'grey'];
  const rockMat = track(new THREE.MeshStandardMaterial({ map: tex.rock(), bumpMap: tex.rock(), bumpScale: 2, roughness: 0.9, metalness: 0, vertexColors: true, color: rockStyle[0] }));
  groundDetail(THREE, rockMat, 'rock', ctx, { tri: true, near: 1.5, far: 9 }); // v5.83: the grain and cracks of real rock, close up
  const rocks = (n, rMin, rMax, size, o = {}) => put('rocks', (Rn, v) => rockGeo(seed + 500 + v * 11 + (o.detail != null ? 50 : 0), o.detail != null ? o.detail : low ? 2 : 3, { moss: rockStyle[1], flat: o.flat || 0.7 }), rockMat, n, rMin, rMax, size, { variants: 3, lift: -0.18, tilt: 0.4, col: () => tint(0.8, 1.1, 0.08), ...o });
  const fernW = (s) => 0.22 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + s)), 0.8);
  if (U === 'forest' || U === 'jungle') {
    const jungle = U === 'jungle';
    put('ferns', (Rn, v) => rosetteGeo(Rn, 1, low ? 1 : 0, { n: 11, el0: 0.5, el1: 1.2, wK: fernW, droop: 0.45 }), foliageMat(tex.spray('fern')), jungle ? 170 : 140, near0, 38, [0.5, 1.1], { variants: 3, tilt: 0.15, col: () => tint(0.8, 1.1, 0.1) });
    put('shrubs', (Rn, v) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 30 }), foliageMat(tex.spray(jungle ? 'tropic' : 'broad')), jungle ? 130 : 110, groundR * 1.05, 45, [0.8, 2.4], { variants: 2, wmat: twigMat(), col: () => tint(0.8, 1.1, 0.12) });
    if (jungle) {
      put('bigleaf', (Rn, v) => rosetteGeo(Rn, 1, low ? 1 : 0, { n: 7, el0: 0.35, el1: 1.1, wK: (s) => 0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + s * 0.98)), 0.7), droop: 0.3, fold: 0.1 }), foliageMat(tex.spray('bigleaf')), 220, near0, 36, [0.7, 1.6], { variants: 3, tilt: 0.15, col: () => tint(0.8, 1.1, 0.1) });
      put('palmlets', (Rn) => palmTree(Rn, 2.5 + Rn() * 2.5, low ? 2 : 1), foliageMat(tex.spray('palm')), 45, groundR * 1.1, 40, [0.8, 1.2], { variants: 2, wmat: barkMat(tex.bark('rings'), '#a09484') });
    }
    // fallen logs, mossy
    const logGeo = (Rn) => { const gb = new GB(), len = 2 + Rn() * 2.5, pts = []; for (let k = 0; k <= 6; k++) pts.push(V(-len / 2 + (len * k) / 6, 0, (Rn() - 0.5) * 0.15)); tube(gb, pts, pts.map((_, k) => 0.22 * (1 - k / 14)), low ? 7 : 12, { uRep: 3, vLen: 1, col: (y, t) => { const m = 0.4 + 0.3 * Math.sin(t * 9); return [lerp(1, 0.66, m), lerp(1, 0.86, m), lerp(1, 0.52, m)]; } }); return gb.geo(); };
    put('logs', logGeo, barkMat(tex.bark('furrow'), '#9a8e7c'), 14, groundR * 1.1, 40, [0.7, 1.3], { variants: 2, lift: 0.06, span: 1.5 });
    // v5.12: soft cushions of moss on the forest floor, some close to the snake (never on it)
    const mossMat = track(new THREE.MeshStandardMaterial({ map: tex.rock(), color: kind === 'soil' ? '#4d6530' : '#6f8f3a', roughness: 1, metalness: 0, vertexColors: true }));
    put('moss', (Rn, v) => rockGeo(seed + 900 + v * 7, low ? 1 : 2, { flat: 0.28 }), mossMat, Math.round(Math.min(jungle ? 90 : 70, (jungle ? 1.6 : 1.2) * Math.PI * (near0 * near0 - Math.max(Rb * 1.2, F.w0 * 8) ** 2))), Math.max(Rb * 1.2, F.w0 * 8), near0, kind === 'soil' ? [0.025, 0.09] : [0.06, 0.32], /* (v6.26: small ones on the soil scene - round a blind snake 12 cm long a 30 cm cushion was a bright green disc) v5.50: cushions their real size, 12-60 cm across, and kept clear of the snake by their own size */ { variants: 3, lift: -0.08, tilt: 0.08, ok: (x, z) => dist2snake(x, z) > F.w0 * 3 + 0.05, clr: (s) => F.w0 * 3 + s * 1.15, col: () => tint(0.75, 1.15, 0.12) });
    rocks(10, groundR * 1.05, 45, [0.3, 1.6], { minD: 2.5 });
  } else if (U === 'meadow') {
    grassPut('grassG', 1700, near0, 36, [0.5, 1.1], { col: () => tint(0.8, 1.12, 0.1) });
    put('shrubs', (Rn) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 30 }), foliageMat(tex.spray('broad')), 60, groundR * 1.1, 45, [0.8, 2.2], { variants: 2, wmat: twigMat(), col: () => tint(0.8, 1.1, 0.12) });
    rocks(13, groundR * 1.0, 30, [0.2, 0.8], { minD: 2.5 });
  } else if (U === 'grass') {
    grassPut('grassD', 3200, near0, 45, [0.6, 1.2], { col: () => tint(0.8, 1.12, 0.1) });
    put('grass', (Rn) => clumpGeo(Rn, low ? 2 : 3), foliageMat(tex.spray('grassD'), { alphaTest: 0.35, near: true }), 1600, 45, 90, [0.8, 1.4], { variants: 3, tilt: 0.12, col: () => tint(0.8, 1.12, 0.1) });
    put('shrubs', (Rn) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 28 }), foliageMat(tex.spray('olive')), 70, groundR * 1.1, 60, [0.8, 2.0], { variants: 2, wmat: twigMat(), col: () => tint(0.8, 1.1, 0.12) });
    rocks(6, groundR * 1.0, 45, [0.3, 1.2], { minD: 2.5 });
  } else if (U === 'heath') {
    put('heather', (Rn) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 24, wide: 1.25, stems: 0, card: 0.55 }), foliageMat(tex.spray('heather'), { near: true }), 1100, near0, 45, [0.35, 0.8], { variants: 3, sy: [0.55, 0.85], lift: -0.12, col: () => tint(0.8, 1.15, 0.12) });
    grassPut('grassG', 800, near0, 40, [0.35, 0.7], { col: () => tint(0.8, 1.12, 0.1) });
    put('shrubs', (Rn) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 26, card: 0.45 }), foliageMat(tex.spray('needle')), 90, groundR * 1.1, 55, [0.7, 1.8], { variants: 2, wmat: twigMat(), col: () => tint(0.75, 1.0, 0.1) });
    rocks(10, groundR * 1.0, 50, [0.3, 1.5], { minD: 2.5 });
  } else if (U === 'arid') {
    put('spinifex', (Rn) => tuftGeo(Rn, low ? 30 : 70, 0.55, '#8a8a52', '#c9b98a', 0.25, { lean: 0.9, w: 0.012, outward: 1 }), grassMat(), 500, near0, 50, [0.6, 1.4], { variants: 3, sy: [0.6, 0.9], col: () => tint(0.8, 1.1, 0.1) });
    put('shrubs', (Rn) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 34, wide: 1.2, bright: 1.35 }), foliageMat(tex.spray('saltbush')), 160, groundR * 1.0, 60, [0.5, 1.4], { variants: 2, wmat: twigMat(), col: () => tint(0.85, 1.1, 0.08) });
    // outcrops: clusters of big boulders, and stones between
    const centres = scatter(Math.round(14 * (low ? 0.6 : 1)), groundR * 1.6, farR * 1.1, 10, null, 'area');
    const okNear = (x, z) => centres.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < 36);
    rocks(45, groundR * 1.3, farR * 1.15, [0.6, 3.8], { ok: okNear, minD: 2 });
    rocks(36, groundR * 1.2, 45, [0.08, 0.5], { variants: 2, detail: 1, minD: 3 }); // v5.05: far fewer loose rocks
  } else if (U === 'sand') {
    grassPut('grassD', 260, near0, 50, [0.35, 0.8], { col: () => tint(0.8, 1.12, 0.1) });
    put('shrubs', (Rn) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 30, wide: 1.3, bright: 1.35 }), foliageMat(tex.spray('saltbush')), 40, groundR * 1.1, 60, [0.4, 1.0], { variants: 2, wmat: twigMat(), col: () => tint(0.85, 1.1, 0.08) });
    rocks(6, groundR * 1.2, 60, [0.3, 1.4], { minD: 2.5 });
  } else if (U === 'gibber') {
    rocks(2200, near0, 32, [0.04, 0.22], { variants: 3, lift: -0.2, flat: 0.55, recv: false, detail: 0 });
    put('shrubs', (Rn) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 30, wide: 1.3, stems: 0, bright: 1.35 }), foliageMat(tex.spray('saltbush')), 140, groundR * 1.0, 60, [0.3, 0.8], { variants: 2, wmat: twigMat(), col: () => tint(0.85, 1.1, 0.08) });
    grassPut('grassD', 220, near0, 45, [0.25, 0.5], { col: () => tint(0.8, 1.12, 0.1) });
    rocks(6, groundR * 1.3, 60, [0.3, 1.0], { minD: 2.5 });
  }
  else if (U === 'clay') {
    // sparse: low saltbush and bluebush, tangled grey lignum, Mitchell grass tussocks, a few gibber stones on the clay
    put('shrubs', (Rn) => shrubGeo(Rn, 1, low ? 1 : 0, { n: 26, wide: 1.4, stems: 0, bright: 1.3 }), foliageMat(tex.spray('saltbush')), 70, near0, 70, [0.3, 0.75], { variants: 2, wmat: twigMat(), lift: -0.08, col: () => tint(0.85, 1.1, 0.08) });
    put('lignum', (Rn) => tuftGeo(Rn, low ? 24 : 46, 1.2, '#5f6448', '#8f9472', 0.5, { lean: 0.8, w: 0.006, outward: 1, seg: 4 }), grassMat(), 55, near0, 60, [0.6, 1.3], { variants: 2, sy: [0.5, 0.8], col: () => tint(0.85, 1.1, 0.08) });
    grassPut('grassD', 260, near0, 50, [0.22, 0.45], { col: () => tint(0.85, 1.12, 0.1), w: 0.9 });
    rocks(160, near0, 30, [0.03, 0.1], { variants: 2, lift: -0.25, flat: 0.5, recv: false, detail: 0 });
  } else if (U === 'swamp') {
    // sawgrass and rushes in clumps on the mud and in the shallows, ferns at the foot of the trees, lily pads on the water
    put('reeds', (Rn) => tuftGeo(Rn, low ? 16 : 30, 1.4, '#4f6234', '#9a9a5c', 0.3, { w: 0.01, lean: 0.35, outward: 1 }), grassMat(), 160, near0, 45, [0.7, 1.3], { variants: 3, col: () => tint(0.85, 1.1, 0.1) });
    if (flavor !== 'reed') put('ferns', (Rn) => rosetteGeo(Rn, 1, low ? 1 : 0, { n: 10, el0: 0.5, el1: 1.2, wK: fernW, droop: 0.45 }), foliageMat(tex.spray('fern')), 60, near0, 30, [0.5, 1.0], { variants: 2, tilt: 0.15, col: () => tint(0.8, 1.1, 0.1) });
    if (wi && water) {
      const padG = new THREE.CircleGeometry(1, 14, 0.25, TAU - 0.25); padG.rotateX(-Math.PI / 2);
      const padM = track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0, side: THREE.DoubleSide }));
      const wy = water.position.y + 0.004, list = [], padC = new THREE.Color('#5f7d34');
      for (let c = 0; c < (low ? 14 : 30); c++) {
        let cx = 0, cz = 0, ok = false; for (let t = 0; t < 30 && !ok; t++) { const a = R() * TAU, r = lerp(Math.max(Rb * 1.5, 1), groundR * 1.6, Math.sqrt(R())); cx = Math.cos(a) * r; cz = Math.sin(a) * r; ok = inRiver(cx, cz, -0.4) && dist2snake(cx, cz) > F.w0 * 4 + 0.3; }
        if (!ok) continue;
        for (let i = 0, n = 4 + ((R() * 10) | 0); i < n; i++) { const x = cx + (R() - 0.5) * 1.6, z = cz + (R() - 0.5) * 1.6; if (!inRiver(x, z, -0.2) || dist2snake(x, z) < F.w0 * 3 + 0.25) continue; list.push({ x, y: wy, z, ry: R() * TAU, s: 0.06 + R() * 0.12, sy: 1, col: tint(0.75, 1.05, 0.12).multiply(padC) }); }
      }
      inst(padG, padM, list, { tag: 'pads', recv: true });
    }
  } else if (U === 'shore') {
    // dark wave-worn boulders on the shore and a few in the water, beach grass between, palms further back
    rocks(40, groundR * 1.0, 50, [0.5, 2.4], { minD: 2.5, flat: 0.62 });
    grassPut('grassD', 140, near0, 45, [0.3, 0.7], { col: () => tint(0.8, 1.12, 0.1) });
    if (wi) { const list = []; for (let i = 0; i < (low ? 8 : 16); i++) { const a = R() * TAU, r = lerp(groundR * 0.4, groundR * 1.8, R()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!inRiver(x, z, 0) || dist2snake(x, z) < 1.5) continue; list.push({ x, y: Hgt(x, z) - 0.1, z, ry: R() * TAU, rx: (R() - 0.5) * 0.4, rz: (R() - 0.5) * 0.4, s: 0.3 + R() * 0.9 }); }
      inst(rockGeo(seed + 777, low ? 2 : 3, { flat: 0.6 }), rockMat, list, { tag: 'rocks', cast: true, recv: true }); }
  }
  if (wi) { // reeds along both banks of the river beyond the near ground
    const tng = V(-wi.dir.y, 0, wi.dir.x), list = [];
    for (let k = 0; k < (low ? 120 : 420); k++) {
      const far = R() < 0.5, s = far ? wi.edge + riverW + (R() - 0.6) * 1.6 : wi.edge + (R() - 0.4) * 1.6, a = (R() - 0.5) * rEnd * 1.4;
      const x = wi.dir.x * s + tng.x * a, z = wi.dir.y * s + tng.z * a; if (Math.hypot(x, z) < groundR * 1.1) continue;
      list.push({ x, y: Hgt(x, z) - 0.05, z, ry: R() * TAU, s: 0.8 + R() * 0.6 });
    }
    inst(tuftGeo(rng(seed + 77), low ? 12 : 18, 1.5, '#55693a', '#a6a46a', 0.25, { w: 0.008, lean: 0.25 }), grassMat(), list, { tag: 'reeds' });
  }

  // ---------- 3b. v4.81: real 3D ground cover on the near ground, round the snake ----------
  // grass and dry grass with ripe seed heads (the painted "wheat" became real blades), heather and grass on heath,
  // and small loose stones on gravel, gibber and sand; densest near the snake, never on it
  {
    // v5.50: grass its real height (a 20 cm snake in a meadow is shorter than the grass), not scaled to the snake. Round the
    // snake it is shorter and keeps back (a little trodden clearing, as in a photo): within reach of the snake no blade
    // is taller than about half its distance from the body, so from the usual viewing angle nothing hides the snake
    const SP = A.sceneP || {}, clearS = (x, z) => dist2snake(x, z) > F.w0 * 2.2 + 0.015;
    const bowl = (h) => (x, z) => { const k = 0.5 * (dist2snake(x, z) - F.w0 * 2) / h; return k >= 1 ? 1 : Math.max(0.12, k * (0.8 + R() * 0.3)); };
    const dens = (n, perM2, r0, r1) => Math.round(Math.min(n, perM2 * Math.PI * (r1 * r1 - r0 * r0)));
    const hasNear = (k) => ({ grass: 1, meadow: 1, heath: 1 })[k];
    if (hasNear(U)) {
      const dry = U === 'grass', heath = U === 'heath', h = (dry ? 0.3 : heath ? 0.17 : 0.24) * (SP.grassH || 1);
      const colA = SP.grassA || (dry ? '#7d7a3e' : heath ? '#55602f' : '#4f7a2e'), colB = SP.grassB || (dry ? '#cdb877' : heath ? '#8a8350' : '#90a64e'), lush = !!SP.grassA && !/^#[89a-f]/i.test(SP.grassA);
      const rIn = Math.max(F.w0 * 2, Rb * 0.05), rOut = Math.min(near0, Math.max(Rb * 5, 3));
      const nTuft = dens(Math.round(3600 * (heath ? 0.7 : 1)), 260, rIn, rOut); // (a real density, at most 3600 tufts)
      put('carpet', (Rn, v) => grassGeo(Rn, low ? 8 : 13, h, colA, colB, h * 0.22, { heads: dry && !lush ? (v === 0 ? 0.22 : 0.1) : heath ? 0 : 0.06, headCol: dry && !lush ? '#cdb06a' : '#9a9a58', tip: dry && !lush ? '#d8c58c' : null, w: 0.035, seg: 3 }), // (v5.93: three parts to a blade, not four: a quarter fewer triangles, the curve still smooth at 30 cm)
        grassMat(), nTuft, rIn, rOut, [0.6, 1.25], { variants: 3, distr: 'lin', ok: clearS, sizeAt: bowl(h), tilt: 0.15, recv: true, col: () => tint(0.85, 1.12, 0.08) });
      // v5.09: beyond it the grass thins out gradually (it used to stop at a hard edge: a dark green ring of grass
      // with bare straw-coloured ground right after it)
      const rFar = Math.min(near0 * 1.6, rOut * 2.6), Rf = rng(seed + 977);
      put('carpet', (Rn, v) => grassGeo(Rn, low ? 5 : 8, h, colA, colB, h * 0.22, { heads: dry && !lush ? 0.15 : heath ? 0 : 0.05, headCol: dry && !lush ? '#cdb06a' : '#9a9a58', tip: dry && !lush ? '#d8c58c' : null, w: 0.042, seg: 2 }), // (v5.93: the outer ring - 3 m and more from the snake - in fewer, slightly wider two-part blades: a third of the triangles, the same look from the viewing distance)
        grassMat(), dens(Math.round(nTuft * 0.9), 120, rOut * 0.85, rFar), rOut * 0.85, rFar, [0.6, 1.25], { variants: 2, distr: 'area', ok: (x, z, r) => Rf() < 1 - sstep(rOut, rFar, r) * 0.92 && clearS(x, z), sizeAt: bowl(h), tilt: 0.15, recv: true, col: () => tint(0.85, 1.12, 0.08) });
      if (heath) put('heather', (Rn) => grassGeo(Rn, low ? 20 : 40, h * 0.9, '#4a5530', '#6a6442', h * 0.5, { lean: 0.8, w: 0.018, tip: '#9a6f8c', heads: 0 }), grassMat(), dens(700, 60, rIn, rOut), rIn, rOut, [0.6, 1.2], { variants: 2, distr: 'lin', ok: clearS, sizeAt: bowl(h * 0.9), col: () => tint(0.85, 1.1, 0.1) });
    }
    if (U === 'arid' || U === 'gibber' || U === 'sand' || U === 'clay') {
      // v5.50: loose stones their real size (gibber 2-8 cm across, gravel and grit 1-4 cm), not the snake's
      const sz = U === 'gibber' || U === 'clay' ? 0.01 : 0.006, r0 = Math.max(F.w0 * 2, Rb * 0.05), r1 = Math.min(near0, Math.max(Rb * 4.5, 2.5));
      const n = dens(U === 'gibber' ? 1500 : U === 'arid' ? 500 : U === 'clay' ? 60 : 200, U === 'gibber' ? 110 : U === 'arid' ? 70 : U === 'clay' ? 4 : 30, r0, r1); // v5.05: fewer small stones
      rocks(n, r0, r1, [sz, sz * 3], { variants: 3, detail: low ? 0 : 1, flat: U === 'gibber' ? 0.5 : 0.65, lift: -0.15, recv: true, distr: 'lin', ok: (x, z) => dist2snake(x, z) > F.w0 * 1.3 + 0.005, clr: (s) => F.w0 * 1.3 + s * 1.6 });
    }
  }
  function grassGeo(Rn, n, h, cA, cB, spread, o = {}) { // blades that curve over, some with a ripe seed head (an ear of grass)
    const pos = [], col = [], ca = new THREE.Color(cA), cb = new THREE.Color(cB), tip = o.tip ? new THREE.Color(o.tip) : null, hc = new THREE.Color(o.headCol || '#d6c07a'), seg = o.seg || 4;
    const quad = (a, b, c, d, cc) => { pos.push(...a, ...b, ...c, ...b, ...d, ...c); for (let k = 0; k < 6; k++) col.push(cc.r, cc.g, cc.b); };
    for (let b = 0; b < n; b++) {
      const a = Rn() * TAU, r = Math.sqrt(Rn()) * spread, x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, head = Rn() < (o.heads || 0);
      const hh = h * (head ? 1.1 + Rn() * 0.5 : 0.45 + Rn() * 0.7), lean = (o.lean || 0.4) * (head ? 0.5 : 0.4 + Rn() * 1.2), la = a + (Rn() - 0.5) * 1.2, w = h * (o.w || 0.03) * (head ? 0.45 : 0.7 + Rn() * 0.6);
      const c = ca.clone().lerp(cb, Rn()); let prev = null, top = null;
      for (let s = 0; s <= seg; s++) {
        const f = s / seg, y = hh * f * (1 - 0.3 * lean * f), off = lean * hh * f * f * 0.7, cx = x0 + Math.cos(la) * off, cz = z0 + Math.sin(la) * off, ww = w * (1 - f * (head ? 0.3 : 0.88));
        const Lp = [cx - Math.sin(la) * ww, y, cz + Math.cos(la) * ww], Rp = [cx + Math.sin(la) * ww, y, cz - Math.cos(la) * ww];
        if (prev) quad(prev[0], prev[1], Lp, Rp, (tip && f > 0.5 ? c.clone().lerp(tip, (f - 0.5) * 1.6) : c.clone()).multiplyScalar(0.5 + 0.5 * f));
        prev = [Lp, Rp]; top = [cx, y, cz];
      }
      if (head) { // two crossed spindle-shaped cards: the ear, nodding a little
        const hl = h * (0.16 + Rn() * 0.08), hw = w * 2.4, dir = [Math.cos(la) * 0.35, 1, Math.sin(la) * 0.35], dl = Math.hypot(...dir);
        for (const rot of [0, Math.PI / 2]) {
          const px = Math.cos(la + rot), pz = Math.sin(la + rot); let pv = null;
          for (let k = 0; k <= 4; k++) { const f = k / 4, wd = hw * Math.sin(Math.PI * Math.min(1, 0.15 + f * 0.85)) * (1 - f * 0.4), cx = top[0] + dir[0] / dl * hl * f, cy = top[1] + dir[1] / dl * hl * f, cz = top[2] + dir[2] / dl * hl * f;
            const Lp = [cx - px * wd, cy, cz - pz * wd], Rp = [cx + px * wd, cy, cz + pz * wd]; if (pv) quad(pv[0], pv[1], Lp, Rp, hc.clone().multiplyScalar(0.8 + 0.3 * f)); pv = [Lp, Rp]; }
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) { const v = V(nr.getX(i), nr.getY(i), nr.getZ(i)); if (v.y < 0) v.negate(); v.lerp(UP, 0.5).normalize(); nr.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }

  // ---------- 4. a carpet of real 3D fallen leaves ----------
  if (K.litter && (S.ground === 'litter' || S.ground === 'soil')) leafCarpet();
  function leafCarpet() {
    const dens = K.litter * (S.props && S.props.leaves ? Math.min(1.3, 0.5 + S.props.leaves * 0.5) : 0.5);
    const atlas = tex.litter(), mat = track(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 }));
    // v5.50: real fallen leaves, 4-11 cm long (rainforest leaves a little bigger), for every snake; round a big snake the
    // carpet is capped (and thinner further out), and the ground's own painted leaves, also real size, fill in
    const len0 = 0.075 * (kind === 'rainforest' ? 1.25 : 1);
    const rIn = clamp(Math.max(Rb * 3.2, len0 * 14), 0, groundR * 0.6), rOut = groundR * 1.1;
    const leafA = 0.3 * len0 * len0, capIn = (low ? 1400 : 5000) * Math.min(1, dens), capOut = (low ? 2400 : 9000) * Math.min(1, dens);
    const nIn = Math.round(Math.min(capIn, ((Math.PI * rIn * rIn * 1.7) / leafA) * dens)), dIn = nIn / (Math.PI * rIn * rIn);
    const nOut = Math.round(Math.min(capOut, dIn * TAU * rIn * (rOut - rIn)));
    let poseR = 0; for (const p of poseInfo.pts) poseR = Math.max(poseR, Math.hypot(p[0], p[1]));
    poseR += F.w0 * 2 + len0;
    const clear = (x, z, l) => Math.hypot(x, z) > poseR + l || dist2snake(x, z) > F.w0 * 0.6 + l * 0.55; // (v5.50: no real-size leaf reaches under a thin snake)
    const pal = kind === 'soil' ? ['#5a4532', '#6b5236', '#4a3826', '#7a6044', '#584430', '#6e5a40']
      : ['#7a5532', '#94683a', '#a8804a', '#5e4128', '#6f4f2c', '#b08850', '#4f3a22', '#8c6a42', '#6b5536', '#9a7a4e', '#5e5032', '#86663f'];
    if (kind === 'rainforest') pal.push('#6f6a3a', '#857a40', '#5c5a30', '#8a6a3a');
    // leaf shapes x curl: detailed near the snake, simpler further out (and fewer triangles on phones)
    const det = [], simp = [];
    for (let sh = 0; sh < 4; sh++) {
      det.push(litterGeo(sh, low ? 2 : 4, low ? 2 : 3, 0.09, 0.05, 0.03), litterGeo(sh, low ? 2 : 4, low ? 2 : 3, 0.24, 0.1, -0.05));
      simp.push(low ? litterGeo(sh, 1, 1, 0, 0, 0) : litterGeo(sh, 2, 2, 0.12, 0.06, 0));
    }
    const bucketsD = det.map(() => []), bucketsS = simp.map(() => []);
    const qy = new THREE.Quaternion(), qx = new THREE.Quaternion(), qz = new THREE.Quaternion(), X = V(1, 0, 0), Z = V(0, 0, 1), cc = new THREE.Color();
    const addLeaf = (x, z, detailed) => {
      const sh = (R() * 4) | 0, l = len0 * (0.6 + R() * 0.8) * [1, 0.95, 1.2, 1.05][sh];
      if (!clear(x, z, l)) return false;
      const gi = detailed ? sh * 2 + (R() < 0.45 ? 1 : 0) : sh, geo = detailed ? det[gi] : simp[gi], flip = R() < 0.3;
      qy.setFromAxisAngle(UP, R() * TAU); qx.setFromAxisAngle(X, (flip ? Math.PI : 0) + (R() - 0.5) * 0.35); qz.setFromAxisAngle(Z, (R() - 0.5) * 0.3);
      qq.copy(qy).multiply(qx).multiply(qz);
      const y = groundAt(x, z) + l * (0.012 + R() * 0.05) + (flip ? geo.userData.maxY * l : 0);
      pv.set(x, y, z); sv.set(l, l, l); m4.compose(pv, qq, sv);
      cc.set(pal[(R() * pal.length) | 0]).multiplyScalar(0.82 + R() * 0.3);
      (detailed ? bucketsD : bucketsS)[gi].push([m4.clone(), cc.clone()]); return true;
    };
    for (let i = 0; i < nIn; i++) for (let t = 0; t < 6; t++) { const a = R() * TAU, r = rIn * Math.sqrt(R()); if (addLeaf(Math.cos(a) * r, Math.sin(a) * r, true)) break; }
    for (let i = 0; i < nOut; i++) for (let t = 0; t < 4; t++) { const a = R() * TAU, r = lerp(rIn, rOut, R()); if (addLeaf(Math.cos(a) * r, Math.sin(a) * r, r < rIn * 1.6 && !low)) break; }
    const mk = (geos, buckets, cast) => geos.forEach((g, i) => {
      const b = buckets[i]; if (!b.length) { g.dispose(); return; }
      const im = new THREE.InstancedMesh(g, mat, b.length); b.forEach(([mm, c], k) => { im.setMatrixAt(k, mm); im.setColorAt(k, c); }); im.name = 'litter'; // (v6.20: See it eat pushes these aside round the prey)
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.castShadow = cast; im.receiveShadow = true; scene.add(im); track(g);
      addTris('leaves', (g.index.count / 3) * b.length);
    });
    mk(det, bucketsD, !low); mk(simp, bucketsS, false);
    stats.leafCount = bucketsD.reduce((s, b) => s + b.length, 0) + bucketsS.reduce((s, b) => s + b.length, 0);
  }
  function litterGeo(cell, nu, nv, cup, bend, twist) {
    const pos = [], uv = [], idx = [], u0 = (cell % 2) * 0.5, v0 = 0.5 - Math.floor(cell / 2) * 0.5;
    let minY = 1e9, maxY = -1e9;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const fx = i / nu - 0.5, fz = j / nv - 0.5, y = cup * (2 * fz) ** 2 + bend * (2 * fx) ** 2 + twist * fx * fz * 4;
      pos.push(fx, y, fz); uv.push(u0 + 0.01 + (i / nu) * 0.48, v0 + 0.01 + (1 - j / nv) * 0.48); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    for (let k = 1; k < pos.length; k += 3) pos[k] -= minY;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    g.userData.maxY = maxY - minY; return g;
  }

  // ---------- 5. haze: gentle, and only far away; the sky's horizon matches it ----------
  const fogCol = new THREE.Color(S.fog);
  if (K.haze) fogCol.lerp(new THREE.Color(K.haze), 0.5);
  else fogCol.lerp(A.gcol.clone().multiplyScalar(0.8), 0.28); // a touch of the land's own colour, so far hills never go pale
  if (scene.fog) {
    scene.fog.color.copy(fogCol); scene.background = scene.fog.color;
    ctx.fogNear0 = Math.max(ctx.fogNear0 || 0, groundR * 1.15);
    const far = K.forest ? farR * 1.45 : farR * 2.9; ctx.farR = far / 0.95; scene.fog.near = ctx.fogNear0; scene.fog.far = far;
  }
  const sk = ctx.skyMesh;
  if (ctx.paintSky) ctx.paintSky(fogCol); // v5.50: viewer.js paints it (blue above the haze, a glow towards the sun)
  else if (sk && sk.geometry.attributes.color) {
    const p = sk.geometry.attributes.position, c = sk.geometry.attributes.color, rad = sk.geometry.parameters.radius || 1, top = new THREE.Color(S.sky[0]), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / rad; t.copy(fogCol).lerp(top, sstep(0, 0.5, y)); c.setXYZ(i, t.r, t.g, t.b); }
    c.needsUpdate = true;
  }
  if (wi && water) { const k = rEnd / groundR; water.scale.set(k, 1, k); const nmap = water.material.normalMap; if (nmap) nmap.repeat.multiplyScalar(k); }
  stats.total = Object.keys(stats).filter((k) => !/Count|total/.test(k)).reduce((s, k) => s + stats[k], 0);
  if (typeof window !== 'undefined' && window.SL_3D_TEST) window.__natureStats = stats;
}

// v5.50: how leaves and grass take the light, the same from every side and every camera angle:
// - both faces keep the plant's own (mostly upward, or crown-shaped) normal: with the usual flip, the half of the
//   blades seen from behind had their normals turned to face the ground and went near black (front-lit grass looked
//   dark blue-green, and which half depended on where you stood)
// - almost no glossy reflection: grass and leaves are matt, but those upward normals mirrored the sun and the bright
//   sky when you looked towards the sun, and the grass went white
// - a little light through the leaves when the sun is behind them, so backlit trees and grass glow softly instead
//   of standing as black cut-outs
// v5.73: wind - grass, leaves, shrubs and tree crowns sway gently all the time, in gusts that roll across the land.
// Done in the vertex shader (no work on the CPU): each plant bends from its base (the instance's origin), the more the
// higher above it; tall things (trees) bend much less per metre than grass. AMB.uT is the clock, AMB.uWind the strength
// (lower at the Light quality setting, 0 with reduced motion).
export const AMB = { uT: { value: 0 }, uWind: { value: 1 }, uDens: { value: 1 }, uNear: { value: 0.05 }, uClr: { value: null }, rip: [], ripN: 0 }; // (v5.93: uDens - viewer.js thins far plants on a slow device)
const WIND_VS = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
vec3 slO = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
#else
vec3 slO = ( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
#endif
vec4 slW = modelMatrix * mvPosition;
#ifdef USE_INSTANCING
// v5.93/v6.00: on a slow device some of the far plants are left out, by a fixed random number per plant - and (v6.00) by
// how far the plant stands from the middle of the scene, where the snake lies, not from the camera: it used to be the
// distance in front of the camera, so going round the snake the same plants came and went. A plant on the edge shrinks
// into the ground rather than vanishing in one frame, and viewer.js eases uDens, so nothing jumps
float slKeep = 1.0;
if ( uSlDens < 0.999 ) { float slR = fract( sin( dot( slO.xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); slKeep = clamp( ( mix( 1.0, uSlDens, smoothstep( 14.0, 28.0, length( slO.xz ) ) ) - slR ) / 0.12 + 1.0, 0.0, 1.0 ); }
vec3 slSc = vec3( slKeep );
#ifdef SL_NEAR
// v6.00: grass right in front of the lens bows down out of the way, smoothly with its distance from the camera (uSlNear:
// about half the way to the snake, 4 cm to 1.4 m), instead of filling the view - the only way the camera changes the grass
float slC = smoothstep( uSlNear * 0.35, uSlNear, distance( slO, cameraPosition ) );
// v6.20: during See it eat, grass standing between the camera and the prey and head (uSlClr: the point looked at, and
// the half-width of a clear corridor to it) bows down smoothly too, so no tuft hides the action from any side
if ( uSlClr.w > 0.0 ) { vec3 slA = cameraPosition, slAB = uSlClr.xyz - slA; float slT = clamp( dot( slO - slA, slAB ) / max( 1e-6, dot( slAB, slAB ) ), 0.0, 1.0 ); vec3 slQ = slA + slAB * slT; float slDd = length( ( slO - slQ ).xz ), slRw = uSlClr.w + ( 1.0 - slT ) * length( slAB ) * 0.32; slC = min( slC, mix( 1.0, smoothstep( slRw * 0.55, slRw * 1.25, slDd ), 1.0 - smoothstep( 0.86, 1.0, slT ) ) ); // (a cone, wider towards the lens: a blade near the camera covers much of the view even off to one side)
  // F57 follow-up: and anything standing in the near part of the view (in front of the camera, less than about two thirds
  // of the way to the head, anywhere across the picture; shrinking less and less up to the head's own distance) bows down too - a tall blade rooted off to one side used to lean
  // across the lens and fill the foreground; the grass level with the head and beyond it stays as it is
  float slTu = dot( slO - slA, slAB ) / max( 1e-6, dot( slAB, slAB ) ); if ( slTu > -0.35 && slDd < ( max( slTu, 0.0 ) * 1.1 + 0.35 ) * length( slAB ) ) slC = min( slC, smoothstep( 0.62, 1.0, slTu ) ); } // (also those rooted beside or just behind the lens, whose blades lean into the picture)
slSc *= vec3( mix( 0.35, 1.0, slC ), slC, mix( 0.35, 1.0, slC ) ); slKeep *= slC;
#endif
if ( slKeep < 0.999 ) slW.xyz = slO + ( slW.xyz - slO ) * slSc;
#endif
if ( uSlWind > 0.0 ) {
  float slH = max( 0.0, slW.y - slO.y ), slK = min( slH, 1.2 );
  float slB = ( slK * slK * 0.06 + max( slH - 1.2, 0.0 ) * 0.011 ) * uSlWind; // how far this point can bend (m)
  vec2 slD = vec2( 0.8, 0.6 ); float slP = dot( slO.xz, slD );
  float slG = 0.55 + 0.45 * sin( uSlT * 0.47 - slP * 0.11 ) * ( 0.6 + 0.4 * sin( uSlT * 0.19 + slP * 0.04 + 1.3 ) ); // gusts rolling across
  float slS = sin( uSlT * 1.5 - slP * 0.8 + slO.x * 2.3 + slO.z * 1.1 ) * 0.55 + sin( uSlT * 2.3 + slO.z * 3.7 - slO.x ) * 0.25; // each plant its own sway
  float slF = sin( uSlT * 4.2 + dot( slW.xyz, vec3( 13.1, 7.3, 11.7 ) ) ) * min( slH, 0.6 ) * 0.009 * uSlWind; // leaves flutter (v5.93: calmer - a fast flutter only looked like jitter between frames)
  vec2 slOff = slD * slB * ( slG * 0.8 + slS * 0.45 * ( 0.5 + slG ) ) + vec2( -slD.y, slD.x ) * slB * slS * 0.25;
  slW.xz += slOff; slW.y -= dot( slOff, slOff ) / max( 0.05, slH ) * 0.5 + slF * 0.3; slW.x += slF; slW.z -= slF * 0.6;
}
mvPosition = viewMatrix * slW;
gl_Position = projectionMatrix * mvPosition;
#ifdef USE_INSTANCING
if ( slKeep <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); // (left out: off screen)
#endif`;
export function tick(t) { AMB.uT.value = t; }
export function vegetation(THREE, m, o = {}) {
  if (!AMB.uClr.value) AMB.uClr.value = new THREE.Vector4(0, 0, 0, 0);
  if (o.near) m.defines = Object.assign({}, m.defines, { SL_NEAR: '' }); // (v6.00: grass and other low ground cover bow out of the lens's way)
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSlT = AMB.uT; sh.uniforms.uSlWind = AMB.uWind; sh.uniforms.uSlDens = AMB.uDens; sh.uniforms.uSlNear = AMB.uNear; sh.uniforms.uSlClr = AMB.uClr;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSlT; uniform float uSlWind; uniform float uSlDens; uniform float uSlNear; uniform vec4 uSlClr;').replace('#include <project_vertex>', WIND_VS);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular *= 0.1; reflectedLight.indirectSpecular *= 0.25;
      #if NUM_DIR_LIGHTS > 0
      { vec3 sl_L = directionalLights[ 0 ].direction; float sl_t = clamp( 0.35 - dot( normal, sl_L ), 0.0, 1.0 ) * ( 0.35 + 0.65 * clamp( dot( -geometryViewDir, sl_L ), 0.0, 1.0 ) );
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[ 0 ].color * sl_t * 0.22; }
      #endif`);
  };
  m.customProgramCacheKey = () => (o.near ? 'sl-veg4n' : 'sl-veg4');
  return m;
}

// height of a RingGeometry ground (rotated flat) at x, z, read straight from its vertices
function ringSampler(mesh) {
  const g = mesh.geometry, P = g.parameters, pos = g.attributes.position;
  if (!P || P.thetaSegments == null || P.innerRadius !== 0) return null;
  const nt = P.thetaSegments, np = P.phiSegments, R0 = P.outerRadius;
  const Y = (j, i) => pos.getY(j * (nt + 1) + i);
  return (x, z) => {
    const r = Math.hypot(x, z); let th = Math.atan2(-z, x); if (th < 0) th += TAU;
    const fi = (th / TAU) * nt, fj = Math.min(np - 1e-6, (r / R0) * np), i = Math.min(nt - 1, Math.floor(fi)), j = Math.floor(fj), a = fi - i, b = fj - j;
    return (Y(j, i) * (1 - a) + Y(j, i + 1) * a) * (1 - b) + (Y(j + 1, i) * (1 - a) + Y(j + 1, i + 1) * a) * b;
  };
}
function weld(THREE, g) {
  const p = g.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4); let j = map.get(k); if (j == null) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(j); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); g.dispose(); return o;
}

// ---------- procedural textures (drawn once per scene, cached by name) ----------
function makeTextures(THREE, rng, fbm, seed, track) {
  const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, track(f())); return cache.get(k); };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const canvasTex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  // see-through textures: the clear pixels take the average leaf colour, so distant (mip-mapped) edges don't go dark
  const alphaTex = (c) => {
    const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
    let sr = 0, sg = 0, sb = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++; }
    n = Math.max(1, n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4;
      if (d[s + 3] < 8) { out[o] = sr / n; out[o + 1] = sg / n; out[o + 2] = sb / n; out[o + 3] = 0; } else { out[o] = d[s]; out[o + 1] = d[s + 1]; out[o + 2] = d[s + 2]; out[o + 3] = d[s + 3]; }
    }
    const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
  };
  const leafPath = (x, l, w) => { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.25, -w * 0.62, l * 0.7, -w * 0.52, l, 0); x.bezierCurveTo(l * 0.7, w * 0.52, l * 0.25, w * 0.62, 0, 0); x.closePath(); };
  const shade = (hex, k) => { const v = parseInt(hex.slice(1), 16); return 'rgb(' + [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => Math.max(0, Math.min(255, Math.round(c * k)))).join(',') + ')'; };
  const SPR = {
    broad: { pal: ['#3c5a26', '#4a6b2c', '#56782f', '#2f4a20', '#66843a', '#44622a', '#587a34'], l: [44, 66], w: 0.48, tw: 6 },
    tropic: { pal: ['#2f5224', '#3b6328', '#254a1e', '#4a7030', '#35582a'], l: [58, 84], w: 0.42, tw: 5 },
    olive: { pal: ['#5f6e3a', '#6e7c44', '#58663a', '#7d8a52', '#4f5e32'], l: [26, 40], w: 0.4, tw: 7 },
    heather: { pal: ['#3c4426', '#4a5230', '#5a4048', '#6e4a62', '#34401f', '#7a5272'], l: [12, 20], w: 0.5, tw: 9 },
    saltbush: { pal: ['#7f8a6c', '#8f9a7e', '#6f7a60', '#9aa38a', '#76806a'], l: [26, 38], w: 0.62, tw: 9, twig: '#7a7262' },
    needle: { pal: ['#263f22', '#2f4a28', '#3a5530', '#22381e', '#34502c'], needle: 1, tw: 7 },
    cypress: { pal: ['#4f6e30', '#5d7d38', '#46632a', '#6a8a40', '#557434'], needle: 1, tw: 9 }, // (v5.93: the soft feathery sprays of a bald cypress)
  };
  function sprayCanvas(style) {
    const P = SPR[style], Rn = rng(seed + 900 + style.length * 31), S = 512, [c, x] = mk(S, S);
    const twigs = [], main = []; let px = S / 2, py = S - 6, a = -Math.PI / 2 + (Rn() - 0.5) * 0.2;
    for (let k = 0; k < 24; k++) { main.push([px, py]); a += (Rn() - 0.5) * 0.12; px += Math.cos(a) * 20; py += Math.sin(a) * 20; if (py < 40) break; }
    twigs.push({ pts: main, w: 5 });
    for (let k = 0; k < P.tw; k++) {
      const i0 = Math.floor(main.length * (0.12 + 0.75 * (k + Rn() * 0.6) / P.tw)), side = k % 2 ? 1 : -1, pts = []; let [qx, qy] = main[i0], b = -Math.PI / 2 + side * (0.6 + Rn() * 0.5);
      const len = (main.length - i0) * 20 * (0.45 + Rn() * 0.3) + 60;
      for (let s = 0; s < len; s += 16) { pts.push([qx, qy]); b -= side * 0.05; qx += Math.cos(b) * 16; qy += Math.sin(b) * 16; if (qx < 30 || qx > S - 30 || qy < 30) break; }
      if (pts.length > 1) twigs.push({ pts, w: 2.5 });
    }
    x.lineCap = 'round';
    for (const t of twigs) { x.strokeStyle = P.twig || '#4a3a2a'; x.lineWidth = t.w; x.beginPath(); t.pts.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); x.stroke(); }
    const walk = (fn, step) => { for (const t of twigs) { let acc = 0; for (let i = 1; i < t.pts.length; i++) { const [x0, y0] = t.pts[i - 1], [x1, y1] = t.pts[i], dl = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0); for (let s = 0; s < dl; s += step) { acc++; fn(x0 + (x1 - x0) * (s / dl), y0 + (y1 - y0) * (s / dl), ang, acc, i / t.pts.length); } } } };
    if (P.needle) {
      walk((u, v, ang, k) => { for (const sd of [-1, 1]) { const l = 16 + Rn() * 12, an = ang + sd * (0.7 + Rn() * 0.4); x.strokeStyle = shade(P.pal[(Rn() * P.pal.length) | 0], 0.8 + Rn() * 0.5); x.lineWidth = 2.2; x.beginPath(); x.moveTo(u, v); x.lineTo(u + Math.cos(an) * l, v + Math.sin(an) * l); x.stroke(); } }, 3.2);
    } else {
      for (const layer of [0, 1]) walk((u, v, ang, k, f) => {
        if (Rn() < 0.35) return;
        const sd = k % 2 ? 1 : -1, l = (P.l[0] + Rn() * (P.l[1] - P.l[0])) * (layer ? 1 : 1.1), w = l * P.w, an = ang + sd * (0.55 + Rn() * 0.5), col = P.pal[(Rn() * P.pal.length) | 0], lit = (layer ? 0.9 + Rn() * 0.45 : 0.6 + Rn() * 0.25) * (P.twig ? 1.15 : 1);
        x.save(); x.translate(u, v); x.rotate(an); leafPath(x, l, w);
        const g = x.createLinearGradient(0, -w / 2, 0, w / 2); g.addColorStop(0, shade(col, lit * 1.15)); g.addColorStop(1, shade(col, lit * 0.8)); x.fillStyle = g; x.fill();
        if (!P.twig) { x.strokeStyle = 'rgba(20,30,10,.35)'; x.lineWidth = 1; x.stroke(); }
        x.strokeStyle = 'rgba(230,240,190,.22)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(1, 0); x.lineTo(l * 0.92, 0); x.stroke();
        x.restore();
      }, layer ? 24 : 30);
    }
    return c;
  }
  function grassCanvas(dry) { // a tuft of blades, bases together at the bottom
    const Rn = rng(seed + 1300 + (dry ? 1 : 0)), W = 256, H = 256, [c, x] = mk(W, H);
    const pal = dry ? ['#8a8450', '#a39a62', '#c2b47a', '#7a7a44', '#b8a870', '#6f7440'] : ['#4f6a2c', '#5d7a34', '#6f8a3c', '#8a9a52', '#47602a', '#a3a46a'];
    x.lineCap = 'round';
    for (let k = 0; k < 120; k++) {
      const x0 = W / 2 + (Rn() - 0.5) * 70, h = H * (0.45 + Rn() * 0.52), bend = (Rn() - 0.5) * 140, col = pal[(Rn() * pal.length) | 0], lit = 0.75 + Rn() * 0.45;
      const g = x.createLinearGradient(0, H, 0, H - h); g.addColorStop(0, shade(col, lit * 0.55)); g.addColorStop(1, shade(col, lit * 1.1));
      x.strokeStyle = g; x.lineWidth = 2 + Rn() * 2.5; x.beginPath(); x.moveTo(x0, H); x.quadraticCurveTo(x0 + bend * 0.3, H - h * 0.6, x0 + bend, H - h); x.stroke();
    }
    return c;
  }
  function frondCanvas(kind) { // palm, fern and big leaf, drawn base at the bottom
    const Rn = rng(seed + 1200 + kind.length), W = 256, H = kind === 'bigleaf' ? 512 : 1024, [c, x] = mk(W, H), cx = W / 2;
    x.lineCap = 'round';
    if (kind === 'bigleaf') {
      const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#2a4a1e'); g.addColorStop(0.5, '#3f6a2a'); g.addColorStop(1, '#2c4c20');
      x.fillStyle = g; x.beginPath(); x.moveTo(cx, H - 4); x.bezierCurveTo(-30, H * 0.7, 10, H * 0.15, cx, 6); x.bezierCurveTo(W - 10, H * 0.15, W + 30, H * 0.7, cx, H - 4); x.fill();
      x.strokeStyle = 'rgba(210,230,160,.35)'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx, H - 4); x.lineTo(cx, 10); x.stroke();
      x.lineWidth = 1.5; for (let y = H - 40; y > 40; y -= 26) for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(cx, y); x.quadraticCurveTo(cx + sd * 50, y - 20, cx + sd * 100, y - 50); x.stroke(); }
      for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(${Rn() < 0.5 ? '255,255,220' : '0,20,0'},${0.04 + Rn() * 0.05})`; x.beginPath(); x.arc(Rn() * W, Rn() * H, 6 + Rn() * 20, 0, Math.PI * 2); x.fill(); }
      x.globalCompositeOperation = 'destination-in'; x.beginPath(); x.moveTo(cx, H - 4); x.bezierCurveTo(-30, H * 0.7, 10, H * 0.15, cx, 6); x.bezierCurveTo(W - 10, H * 0.15, W + 30, H * 0.7, cx, H - 4); x.fill(); x.globalCompositeOperation = 'source-over';
      return c;
    }
    const palm = kind === 'palm', pal = palm ? ['#3d5a28', '#4a6a2e', '#36522a', '#56733a'] : ['#3f6a2c', '#4d7a34', '#5a8a3c', '#467030'];
    x.strokeStyle = palm ? '#6a6a3a' : '#4a5a2a'; x.lineWidth = palm ? 7 : 4; x.beginPath(); x.moveTo(cx, H); x.lineTo(cx, 8); x.stroke();
    for (let y = H - 30; y > 16; y -= palm ? 13 : 22) {
      const f = 1 - y / H, len = (palm ? 122 : 116) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.95)), 0.7);
      for (const sd of [-1, 1]) {
        const col = pal[(Rn() * pal.length) | 0], ex = cx + sd * len, ey = y - len * (palm ? 0.55 : 0.3);
        if (palm) { x.strokeStyle = shade(col, 0.85 + Rn() * 0.35); x.lineWidth = 6 * (1 - f * 0.5); x.beginPath(); x.moveTo(cx, y); x.quadraticCurveTo(cx + sd * len * 0.5, y - len * 0.45, ex, ey + 8); x.stroke(); }
        else for (let s = 0.12; s < 1; s += 0.11) { const lx = cx + sd * len * s, ly = y - len * 0.3 * s, r = 9 * (1 - s * 0.6); x.fillStyle = shade(col, 0.85 + Rn() * 0.3); x.beginPath(); x.ellipse(lx, ly - 2, r * 0.9, r * 0.55, sd * 0.5 - 0.3, 0, Math.PI * 2); x.fill(); }
      }
    }
    return c;
  }
  function mossCanvas() { // v5.93: Spanish moss - a curtain of thin, wavy, grey-green strands, thickest at the top
    const Rn = rng(seed + 1450), W = 256, H = 512, [c, x] = mk(W, H); x.lineCap = 'round';
    for (let k = 0; k < 150; k++) {
      let u = W * (0.15 + 0.7 * Rn()), v = Rn() * 30; const len = H * (0.35 + 0.6 * Math.pow(Rn(), 0.7)), col = ['#8e9a86', '#a3ad98', '#7a8672', '#b4bcaa', '#6c7864'][(Rn() * 5) | 0];
      x.strokeStyle = col; x.lineWidth = 1.2 + Rn() * 1.6; x.globalAlpha = 0.75 + Rn() * 0.25; x.beginPath(); x.moveTo(u, v);
      const ph = Rn() * 6, amp = 3 + Rn() * 6; for (let s = 0; s < len; s += 8) { v += 8; u += Math.sin(ph + s * 0.05) * amp * 0.25 + (Rn() - 0.5) * 2; x.lineTo(u, v); }
      x.stroke();
    }
    x.globalAlpha = 1; return c;
  }
  function barkCanvas(style) {
    const Rn = rng(seed + 1500 + style.length * 13), W = 256, H = 512, [c, x] = mk(W, H);
    const wrap = (fn) => { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { x.save(); x.translate(ox, oy); fn(); x.restore(); } };
    const baseCol = { furrow: '#6e6152', smooth: '#857f72', plates: '#6a5546', rings: '#7a6c5a' }[style];
    x.fillStyle = baseCol; x.fillRect(0, 0, W, H);
    for (let k = 0; k < 900; k++) { const u = Rn() * W, v = Rn() * H, l = 10 + Rn() * 70, col = Rn() < 0.5 ? `rgba(30,22,14,${0.1 + Rn() * 0.15})` : `rgba(200,190,170,${0.06 + Rn() * 0.1})`, w = 1 + Rn() * 3; wrap(() => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(u, v); x.lineTo(u + (Rn() - 0.5) * 4, v + l); x.stroke(); }); }
    if (style === 'furrow') for (let k = 0; k < 26; k++) {
      let u = Rn() * W; const pts = []; for (let v = -20; v < H + 20; v += 10) { u += (Rn() - 0.5) * 7; pts.push([u, v]); }
      const w = 2 + Rn() * 5;
      wrap(() => { x.strokeStyle = 'rgba(25,18,12,.85)'; x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); x.strokeStyle = 'rgba(190,180,160,.25)'; x.lineWidth = 1.5; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a + w, b) : x.moveTo(a + w, b))); x.stroke(); });
    }
    if (style === 'plates') for (let v = 0; v < H; v += 26 + Rn() * 20) for (let u = Rn() * 30; u < W; u += 30 + Rn() * 24) {
      const w = 22 + Rn() * 20, h = 18 + Rn() * 22, col = shade(['#9a6a4a', '#8a6a52', '#7a5a44', '#a07858'][(Rn() * 4) | 0], 0.85 + Rn() * 0.3);
      wrap(() => { x.fillStyle = 'rgba(20,14,10,.8)'; x.fillRect(u - 2, v - 2, w + 4, h + 4); x.fillStyle = col; x.beginPath(); x.moveTo(u, v + Rn() * 4); x.lineTo(u + w, v + Rn() * 4); x.lineTo(u + w - Rn() * 4, v + h); x.lineTo(u + Rn() * 4, v + h); x.fill(); });
    }
    if (style === 'rings') for (let v = 0; v < H; v += 16 + Rn() * 10) { x.strokeStyle = 'rgba(30,22,14,.6)'; x.lineWidth = 2 + Rn() * 3; x.beginPath(); x.moveTo(0, v); for (let u = 0; u <= W; u += 16) x.lineTo(u, v + (Rn() - 0.5) * 3); x.stroke(); }
    if (style === 'smooth' || style === 'furrow') for (let k = 0; k < 50; k++) { const u = Rn() * W, v = Rn() * H, r = 4 + Rn() * 18, col = Rn() < 0.6 ? `rgba(120,140,90,${0.15 + Rn() * 0.2})` : `rgba(170,170,150,${0.12 + Rn() * 0.15})`; wrap(() => { x.fillStyle = col; x.beginPath(); x.ellipse(u, v, r, r * (0.6 + Rn() * 0.6), 0, 0, Math.PI * 2); x.fill(); }); }
    return c;
  }
  function rockCanvas() {
    const S = 256, [c, x] = mk(S, S), img = x.createImageData(S, S), Rn = rng(seed + 1700), f = (u, v) => fbm(u * 6, v * 6, 0.5, seed + 1701, 4);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = i / S, v = j / S, n = f(u, v) * (1 - u) * (1 - v) + f(u - 1, v) * u * (1 - v) + f(u, v - 1) * (1 - u) * v + f(u - 1, v - 1) * u * v;
      const g = 150 + (n - 0.5) * 230 + (Rn() - 0.5) * 26, k = (j * S + i) * 4; img.data[k] = g; img.data[k + 1] = g * 0.97; img.data[k + 2] = g * 0.92; img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    for (let k = 0; k < 40; k++) { let u = Rn() * S, v = Rn() * S; x.strokeStyle = `rgba(20,15,10,${0.2 + Rn() * 0.3})`; x.lineWidth = 0.8 + Rn() * 1.5; x.beginPath(); x.moveTo(u, v); for (let s = 0; s < 6; s++) { u += (Rn() - 0.5) * 30; v += (Rn() - 0.5) * 30; x.lineTo(u, v); } x.stroke(); }
    for (let k = 0; k < 120; k++) { x.fillStyle = Rn() < 0.5 ? `rgba(0,0,0,${0.08 + Rn() * 0.1})` : `rgba(255,250,230,${0.05 + Rn() * 0.08})`; x.beginPath(); x.arc(Rn() * S, Rn() * S, 1 + Rn() * 4, 0, Math.PI * 2); x.fill(); }
    return c;
  }
  function litterCanvas() { // four kinds of fallen leaf (oak, beech, willow/eucalypt, maple) in a 2 x 2 atlas, pale - tinted per leaf
    const S = 512, [c, x] = mk(S, S), Rn = rng(seed + 1900);
    const outline = (cell) => {
      const pts = [], N = 64;
      if (cell === 3) { for (let k = 0; k <= N * 2; k++) { const a = (k / (N * 2)) * Math.PI * 2, r = 100 * (0.42 + 0.58 * Math.pow(Math.abs(Math.cos(2.5 * a + Math.PI / 2)), 0.55)) * (1 + 0.06 * Math.sin(a * 30)); pts.push([Math.cos(a) * r * 1.05 + 6, Math.sin(a) * r]); } return pts; }
      const half = (t, sd) => {
        if (cell === 0) return 46 * Math.pow(Math.sin(Math.PI * t), 0.6) * (0.6 + 0.4 * Math.abs(Math.sin(Math.PI * t * 4.5 + (sd > 0 ? 0 : 0.4))));
        if (cell === 1) return 50 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) + 1.8 * Math.sin(t * 70);
        return 22 * Math.pow(Math.sin(Math.PI * t), 1.1);
      };
      const bow = (t) => (cell === 2 ? 22 * Math.sin(Math.PI * t) - 11 : 0);
      for (let k = 0; k <= N; k++) { const t = k / N; pts.push([-112 + 224 * t, bow(t) - half(t, 1)]); }
      for (let k = N; k >= 0; k--) { const t = k / N; pts.push([-112 + 224 * t, bow(t) + half(t, -1)]); }
      return pts;
    };
    for (let cell = 0; cell < 4; cell++) {
      const pts = outline(cell); x.save(); x.translate((cell % 2) * 256 + 128, Math.floor(cell / 2) * 256 + 128);
      const path = () => { x.beginPath(); pts.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); x.closePath(); };
      // petiole
      x.strokeStyle = '#8a7a64'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(cell === 3 ? 0 : -108, cell === 2 ? -11 : 0); x.lineTo(-124, cell === 2 ? -14 : 2); x.stroke();
      path(); x.fillStyle = '#ece3d2'; x.fill(); x.save(); path(); x.clip();
      for (let k = 0; k < 70; k++) { const u = (Rn() - 0.5) * 230, v = (Rn() - 0.5) * 230, r = 6 + Rn() * 30, g = x.createRadialGradient(u, v, 0, u, v, r); const dk = Rn() < 0.6; g.addColorStop(0, dk ? `rgba(60,40,20,${0.12 + Rn() * 0.22})` : `rgba(255,250,235,${0.15 + Rn() * 0.2})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(u - r, v - r, r * 2, r * 2); }
      x.strokeStyle = 'rgba(70,45,22,.45)'; x.lineWidth = 9; path(); x.stroke();
      x.strokeStyle = 'rgba(90,60,30,.5)'; x.lineWidth = 3; x.beginPath();
      if (cell === 3) { for (let k = 0; k < 5; k++) { const a = Math.PI + (k - 2) * 1.05; x.moveTo(6, 0); x.lineTo(6 + Math.cos(a + Math.PI) * 95, Math.sin(a + Math.PI) * 95); } }
      else { const bw = (t) => (cell === 2 ? 22 * Math.sin(Math.PI * t) - 11 : 0); for (let k = 0; k <= 20; k++) { const t = k / 20; k ? x.lineTo(-112 + 224 * t, bw(t)) : x.moveTo(-112, bw(0)); } }
      x.stroke(); x.lineWidth = 1.3; x.strokeStyle = 'rgba(90,60,30,.35)'; x.beginPath();
      if (cell !== 3) for (let t = 0.1; t < 0.92; t += cell === 2 ? 0.07 : 0.1) for (const sd of [-1, 1]) { const u = -112 + 224 * t, v = cell === 2 ? 22 * Math.sin(Math.PI * t) - 11 : 0; x.moveTo(u, v); x.lineTo(u + 30, v + sd * (cell === 2 ? 16 : 40)); }
      x.stroke();
      for (let k = 0; k < 5; k++) { x.fillStyle = `rgba(40,25,12,${0.3 + Rn() * 0.3})`; x.beginPath(); x.arc((Rn() - 0.5) * 140, (Rn() - 0.5) * 50, 2 + Rn() * 5, 0, Math.PI * 2); x.fill(); }
      x.globalCompositeOperation = 'destination-out'; for (let k = 0; k < (cell === 1 ? 3 : 1); k++) { x.beginPath(); x.arc((Rn() - 0.5) * 120, (Rn() - 0.5) * 40, 3 + Rn() * 6, 0, Math.PI * 2); x.fill(); } x.globalCompositeOperation = 'source-over';
      x.restore(); x.restore();
    }
    return c;
  }
  return {
    spray: (style) => once('spray-' + style, () => alphaTex(style === 'grassG' || style === 'grassD' ? grassCanvas(style === 'grassD') : style === 'smoss' ? mossCanvas() : style === 'palm' || style === 'fern' || style === 'bigleaf' ? frondCanvas(style) : sprayCanvas(style))),
    bark: (style) => once('bark-' + style, () => canvasTex(barkCanvas(style))),
    rock: () => once('rock', () => canvasTex(rockCanvas())),
    litter: () => once('litter', () => alphaTex(litterCanvas())),
  };
}

// v5.73: living water - two layers of small waves drifting different ways (normals), a gentle swell in the surface
// itself (fading out next to the snake, so it never cuts through a body lying in it), and rings spreading out where
// something moves in it (ripple(x, z, strength, size)). All in the shaders; the CPU only sets the clock.
const RIPN = 16; // (v5.78: twice as many rings, so a swimming snake leaves a trail of them - its wake)
export function ripple(x, z, k = 1, size = 0.02) {
  const r = AMB.rip; if (!r.length) for (let i = 0; i < RIPN; i++) r.push({ x: 0, z: 0, t: -99, k: 0, s: 0.02 });
  const q = r[AMB.ripN++ % RIPN]; q.x = x; q.z = z; q.t = AMB.uT.value; q.k = k; q.s = size;
  if (AMB.ripU) AMB.ripU.forEach((u) => { u.uRip.value[(AMB.ripN - 1) % RIPN].set(x, z, q.t, k); u.uRipS.value[(AMB.ripN - 1) % RIPN] = size; });
}
export function ripplesAlive() { const t = AMB.uT.value; return AMB.rip.some((q) => t - q.t < 3.5); }
// v5.83 (Eduardo: water "closer to real"): o.refract - the water bends what is under it: the submerged body and the
// river bed are seen through the surface displaced by its ripples (screen-space refraction: three.js's transmission,
// which draws the solid scene once more into a texture), tinted and dimmed with depth; o.bed(x, z) - the height of the
// bed under the water: the shallows are clearer, a line of foam laps at the shore (a small depth map of the bank, so
// it follows the real shoreline), and the bed under the water gets moving caustics (see groundDetail's uCau).
export function water(THREE, mesh, o = {}) {
  const m = mesh.material, calm = o.calm || new THREE.Vector3(0, 0, 0);
  const U = { uRip: { value: Array.from({ length: RIPN }, () => new THREE.Vector4(0, 0, -99, 0)) }, uRipS: { value: new Array(RIPN).fill(0.02) }, uSwell: { value: o.swell || 0.004 }, uCalm: { value: new THREE.Vector4(calm.x, calm.z, o.calmR || 1, 0) }, uDrift: { value: o.drift || 0.03 },
    uDep: { value: null }, uDepK: { value: 0 }, uDepBox: { value: new THREE.Vector4(0, 0, 1, 1) } };
  const refract = !!o.refract;
  if (refract) { // (still flagged transparent: the rest of the viewer finds the water by that)
    m.transmission = 1; m.ior = 1.333; m.thickness = o.thick || 0.05; m.attenuationColor = m.color.clone().lerp(new THREE.Color('#c4dccd'), 0.72); m.attenuationDistance = o.clarity || 0.45;
    m.color.lerp(new THREE.Color('#ffffff'), 0.78); m.roughness = Math.min(m.roughness, 0.06); m.opacity = 1; m.specularIntensity = 1;
  }
  if (o.bed && o.size) { // the water's depth over the bank, 128 x 128 over the water plane (metres, 0.25 m = full)
    const n = 128, d = new Uint8Array(n * n * 4), y0 = mesh.position.y, h = o.size / 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -h + (i + 0.5) / n * o.size, z = -h + (j + 0.5) / n * o.size, dep = Math.max(0, Math.min(1, (y0 - o.bed(x, z)) / 0.25)); d[(j * n + i) * 4] = Math.round(dep * 255); d[(j * n + i) * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.uDep.value = t; U.uDepK.value = 1; U.uDepBox.value.set(-h, -h, o.size, o.size); m.userData.depthTex = t; if (o.track) o.track(t);
  }
  (AMB.ripU || (AMB.ripU = [])).push(U);
  AMB.rip.forEach((q, i) => { U.uRip.value[i].set(q.x, q.z, q.t, q.k); U.uRipS.value[i] = q.s; });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.uniforms.uSlT = AMB.uT; sh.uniforms.uSlWind = AMB.uWind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSlT; uniform float uSlWind; uniform float uSwell; uniform vec4 uCalm; varying vec3 vSlW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 slW0 = modelMatrix * vec4( transformed, 1.0 );
        float slC = smoothstep( uCalm.z, uCalm.z * 2.5, distance( slW0.xz, uCalm.xy ) );
        float slA = uSwell * uSlWind * slC;
        transformed.y += slA * ( sin( dot( slW0.xz, vec2( 2.1, 1.3 ) ) - uSlT * 1.3 ) + 0.6 * sin( dot( slW0.xz, vec2( -1.2, 2.7 ) ) - uSlT * 1.9 ) ); }`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSlW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uSlT; uniform float uSlWind; uniform vec4 uRip[${RIPN}]; uniform float uRipS[${RIPN}]; uniform float uDrift; varying vec3 vSlW;
uniform sampler2D uDep; uniform float uDepK; uniform vec4 uDepBox;
float slDepth() { return uDepK > 0.5 ? texture2D( uDep, ( vSlW.xz - uDepBox.xy ) / uDepBox.zw ).r : 1.0; }`).replace('#include <normalmap_pars_fragment>', `#include <normalmap_pars_fragment>
vec3 slWaterN( vec2 uv ) {
  float d = uDrift * ( 0.4 + 0.6 * uSlWind );
  vec3 a = texture2D( normalMap, uv + vec2( uSlT * d, uSlT * d * 0.55 ) ).xyz * 2.0 - 1.0;
  vec3 b = texture2D( normalMap, uv * 1.43 + vec2( 0.37 - uSlT * d * 0.8, 0.71 + uSlT * d * 0.9 ) ).xyz * 2.0 - 1.0;
  vec3 n = normalize( vec3( a.xy + b.xy, a.z * b.z ) );
  for ( int i = 0; i < ${RIPN}; i ++ ) { // rings spreading from where something moved
    float age = uSlT - uRip[ i ].z; if ( age < 0.0 || age > 3.5 ) continue;
    vec2 dv = vSlW.xz - uRip[ i ].xy; float r = length( dv ), s = uRipS[ i ], front = age * max( 0.12, s * 9.0 );
    float w = s * ( 1.0 + age * 1.5 ), x = ( r - front ) / w;
    float env = exp( - x * x ) * ( 1.0 - age / 3.5 ) * uRip[ i ].w / ( 1.0 + r / ( s * 6.0 ) );
    float slope = sin( x * 3.2 ) * env * 1.6;
    n.xy += ( r > 1e-5 ? dv / r : vec2( 0.0 ) ) * slope * vec2( 1.0, -1.0 ); // (the map's v runs against world z)
  }
  return n;
}`).replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = slWaterN( vNormalMapUv );')
      // v5.78: clearer looking down into it (the body under the surface shows), mirror-like towards the horizon (Fresnel)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + (refract ? '' : '{ float slFr = pow( 1.0 - clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 ), 4.0 ); gl_FragColor.a = clamp( gl_FragColor.a * mix( 0.6, 1.3, slFr ), 0.0, 1.0 ); }\n') + `{ // foam where the water is only a few millimetres deep: a broken, moving line along the shore
  float sd = slDepth();
  if ( uDepK > 0.5 && sd < 0.12 ) {
    vec2 fp = vSlW.xz * 9.0; float fn = sin( fp.x * 1.7 + uSlT * 0.9 + sin( fp.y * 1.3 - uSlT * 0.6 ) * 2.0 ) * sin( fp.y * 2.1 - uSlT * 0.7 + sin( fp.x * 0.9 ) * 1.6 );
    float band = smoothstep( 0.12, 0.02, sd ) * smoothstep( 0.0, 0.015, sd + 0.004 * sin( uSlT * 1.5 + fp.x * 0.4 ) );
    float foam = band * smoothstep( -0.2, 0.6, fn + 0.35 * sin( uSlT * 2.0 + fp.y ) );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.93, 0.95, 0.94 ), foam * 0.8 ); gl_FragColor.a = max( gl_FragColor.a, foam * 0.9 );
  }
  ${refract ? 'gl_FragColor.a = max( gl_FragColor.a, 0.0 );' : 'if ( uDepK > 0.5 ) gl_FragColor.a *= mix( 0.45, 1.0, smoothstep( 0.0, 0.6, sd ) );'}
}`);
  };
  m.customProgramCacheKey = () => 'sl-water3' + (refract ? 'R' : '');
  m.needsUpdate = true;
  return U;
}
export function resetAmbient() { AMB.rip.length = 0; AMB.ripN = 0; AMB.ripU = []; }

// ================================================================= v5.78: the tree a tree snake lies in
// Eduardo: "make the tree branch look longer than 2 arms so make it look real not fake". A real tree: a tall trunk with
// root flare and furrowed bark going on up out of the view, several limbs forking (each fork thinner, twigs at the
// ends, leaves along the twigs), and the limb the snake lies on running on well past its head (to a drooping, forked,
// leafy tip) and back into the trunk, tapering naturally. The bark darkens where the snake's body presses on it (a soft
// contact shadow), and no leaf grows within reach of the snake's head or body, so the snake is always in plain view.
// opt: { kind: 'branch' | 'drape', P, F, pose, seed, spine(x) -> the snake's centre line }. Returns the tree group with
// userData.perch (where prey can sit, for See it eat), like viewer.js's own addBranch / addDrapeBranch.
export function perchTree(THREE, opt) {
  const { P, F, pose, seed, spine } = opt, L = F.L, V = (x, y, z) => new THREE.Vector3(x, y, z), lowQ = opt.quality === 'low';
  let s0 = (seed + 7919) >>> 0 || 1; const R = () => { s0 = (s0 + 0x6D2B79F5) | 0; let t = Math.imul(s0 ^ (s0 >>> 15), 1 | s0); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const g = new THREE.Group(); g.name = 'tree'; g.userData.noRig = true;
  // the snake, sampled: points and half-thicknesses (for the contact shadow and to keep leaves away)
  const snk = []; for (let i = 0; i <= 80; i++) { const x = (i / 80) * L; snk.push([spine(x), Math.max(F.W(x), F.Hh(x))]); }
  const nearSnake = (p, extra) => { let m = 1e9; for (const [q, r] of snk) m = Math.min(m, p.distanceTo(q) - r - extra); return m; };
  const headP = spine(F.Hl * 0.5);
  // v6.02: the tree suits the habitat (Eduardo: "make the tree look real and the habitats"): a thorny acacia-like tree with
  // grey, rough bark and tiny feathery leaflets in savanna and dry woodland (twig snake, boomslang), a rainforest tree with
  // pale mossy bark and big glossy leaves (green tree python, emerald tree boa), a broadleaf tree elsewhere
  const sk = (P.scene && P.scene.kind) || 'forest', sfl = P.scene && P.scene.flavor;
  const style = sfl === 'savanna' || ['grass', 'heath', 'arid', 'sand', 'gibber', 'clay'].includes(sk) ? 'savanna' : sk === 'rainforest' || sk === 'shore' || (sk === 'swamp' && (sfl === 'tropic' || sfl === 'mangrove')) ? 'tropic' : 'temperate';
  const ST = {
    savanna: { bark: '#5f574e', moss: 0.2, leaf: 0.03, narrow: 0.55, hue: [0.17, 0.24], sat: [0.22, 0.36], lit: [0.33, 0.45], per: 3.2, rough: 0.72, top: 1.7, el: [0.18, 0.3], len: [1.0, 1.6] },
    tropic: { bark: '#80806e', moss: 2.2, leaf: 0.13, narrow: 0.62, hue: [0.25, 0.31], sat: [0.42, 0.58], lit: [0.3, 0.42], per: 0.55, rough: 0.42, top: 3.2, el: [0.55, 0.95], len: [0.8, 1.5] },
    temperate: { bark: '#6b5a47', moss: 1, leaf: 0.075, narrow: 0.8, hue: [0.24, 0.29], sat: [0.45, 0.6], lit: [0.42, 0.54], per: 1, rough: 0.62, top: 3.2, el: [0.55, 0.95], len: [0.8, 1.5] },
  }[style];
  g.userData.style = style;
  // ---- bark: furrowed plates, lichen; colour and bump drawn once per tree (512 px)
  const barkCol = (P.scene && P.scene.barkColor) || ST.bark;
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d');
  x.fillStyle = barkCol; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) { const px = R() * 512; let py = -20; x.strokeStyle = 'rgba(18,12,7,' + (0.35 + R() * 0.35) + ')'; x.lineWidth = 2 + R() * 5; x.beginPath(); x.moveTo(px, py); while (py < 532) { py += 14 + R() * 30; x.lineTo(px + (R() - 0.5) * 18, py); } x.stroke(); } // fissures along the wood
  for (let i = 0; i < 900; i++) { const px = R() * 512, py = R() * 512, w = 6 + R() * 22, h = 18 + R() * 50; x.fillStyle = R() < 0.5 ? 'rgba(255,240,220,' + (0.03 + R() * 0.07) + ')' : 'rgba(25,16,8,' + (0.04 + R() * 0.08) + ')'; x.fillRect(px, py, w * 0.3, h); } // plates
  for (let i = 0; i < 60 * ST.moss; i++) { x.fillStyle = 'rgba(' + (R() < 0.5 ? '96,118,62' : '150,150,118') + ',' + (0.08 + R() * 0.16) + ')'; x.beginPath(); x.ellipse(R() * 512, R() * 512, 6 + R() * 26, 4 + R() * 14, R() * 3, 0, Math.PI * 2); x.fill(); } // moss and lichen
  const bmap = new THREE.CanvasTexture(cv); bmap.colorSpace = THREE.SRGBColorSpace; bmap.wrapS = bmap.wrapT = THREE.RepeatWrapping; bmap.anisotropy = 8;
  const bark = new THREE.MeshStandardMaterial({ color: '#ffffff', map: bmap, bumpMap: bmap, bumpScale: 1.2, roughness: 0.93, vertexColors: true });
  // a tube along a smooth curve, radius rad(t); the bark keeps its real size; vertex colours: darker where the snake lies on it
  const tube = (pts, rad, seg, radial, repLen = 0.25, shade) => {
    if (lowQ) { seg = Math.max(6, Math.round(seg * 0.6)); radial = Math.max(5, Math.round(radial * 0.6)); } // (the Light setting: fewer triangles)
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), fr = c.computeFrenetFrames(seg, false), n = (seg + 1) * (radial + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1), idx = [];
    const total = c.getLength(), P0 = new THREE.Vector3(), q = new THREE.Vector3();
    const N0 = fr.normals[0].clone(), T0 = new THREE.Vector3(), B0 = new THREE.Vector3(); // (frames carried along without twisting)
    for (let i = 0; i <= seg; i++) {
      const t = i / seg; c.getPointAt(t, P0); c.getTangentAt(t, T0); N0.addScaledVector(T0, -N0.dot(T0)); if (N0.lengthSq() < 1e-10) N0.set(0, 1, 0).addScaledVector(T0, -T0.y); N0.normalize(); B0.crossVectors(T0, N0); const r = rad(t);
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2, v = i * (radial + 1) + j; q.copy(P0).addScaledVector(N0, Math.cos(a) * r).addScaledVector(B0, Math.sin(a) * r); pos[v * 3] = q.x; pos[v * 3 + 1] = q.y; pos[v * 3 + 2] = q.z;
        uv[v * 2] = (j / radial) * Math.max(1, Math.round((r * Math.PI * 2) / repLen)); uv[v * 2 + 1] = (t * total) / repLen;
        if (shade) { const k = shade(q); col[v * 3] = col[v * 3 + 1] = col[v * 3 + 2] = k; }
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    // (the seam where each ring closes shares its normals)
    const nr = geo.attributes.normal.array; for (let i = 0; i <= seg; i++) { const a = i * (radial + 1), b = a + radial; for (let k = 0; k < 3; k++) { const m = (nr[a * 3 + k] + nr[b * 3 + k]) / 2; nr[a * 3 + k] = nr[b * 3 + k] = m; } }
    woods.push(geo); return c;
  };
  const woods = []; // (all the wood is merged into one mesh at the end: one draw call)
  // the soft dark band where the snake's weight rests on the wood
  const contact = (q) => { let k = 1; for (const [p, r] of snk) { const d = q.distanceTo(p) - r; if (d < r * 1.6) k = Math.min(k, lerp(0.42, 1, sstep(-r * 0.2, r * 1.6, d))); } return k; };
  // ---- leaves: one leaf shape with veins, instanced along the twigs
  const lc = document.createElement('canvas'); lc.width = 64; lc.height = 128; const lx = lc.getContext('2d');
  const lg = lx.createLinearGradient(0, 0, 64, 0); lg.addColorStop(0, '#9fbf6a'); lg.addColorStop(0.5, '#7fa64c'); lg.addColorStop(1, '#6c9640'); lx.fillStyle = lg; lx.fillRect(0, 0, 64, 128);
  lx.strokeStyle = 'rgba(230,245,200,.55)'; lx.lineWidth = 2; lx.beginPath(); lx.moveTo(32, 128); lx.lineTo(32, 0); lx.stroke(); lx.lineWidth = 1;
  for (let i = 0; i < 9; i++) { const y = 118 - i * 12; lx.beginPath(); lx.moveTo(32, y); lx.quadraticCurveTo(44, y - 6, 62, y - 16); lx.moveTo(32, y); lx.quadraticCurveTo(20, y - 6, 2, y - 16); lx.stroke(); }
  const ltex = new THREE.CanvasTexture(lc); ltex.colorSpace = THREE.SRGBColorSpace; ltex.anisotropy = 4;
  const ls = new THREE.Shape(); ls.moveTo(0, 0); ls.bezierCurveTo(0.42, 0.18, 0.4, 0.72, 0, 1); ls.bezierCurveTo(-0.4, 0.72, -0.42, 0.18, 0, 0);
  const leafG = new THREE.ShapeGeometry(ls, 6); { const p = leafG.attributes.position, uv = leafG.attributes.uv; for (let i = 0; i < p.count; i++) { const xx = p.getX(i), yy = p.getY(i); uv.setXY(i, xx + 0.5, yy); p.setZ(i, -0.36 * xx * xx + 0.08 * Math.sin(yy * Math.PI)); } leafG.rotateX(-Math.PI / 2); leafG.computeVertexNormals(); }
  const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: ltex, side: THREE.DoubleSide, roughness: ST.rough, metalness: 0 });
  const leaves = []; // [position, direction of the twig, size]
  const leafSize = ST.leaf * ((P.scene && P.scene.leafSize) || 1), keepOff = Math.max(0.12, F.Hl * 3, L * 0.06);
  const twigLeaves = (c, t0, t1, n) => { for (let k = 0; k < n; k++) { const t = lerp(t0, t1, (k + R() * 0.6) / n), p = c.getPointAt(Math.min(1, t)), d = c.getTangentAt(Math.min(1, t)); leaves.push([p, d, leafSize * (0.75 + R() * 0.5) * (0.7 + 0.3 * t)]); } };
  // a limb that forks: from p0 along dir for len, radius r0, then two thinner branches, twigs and leaves at the ends
  const limb = (p0, dir, len, r0, depth) => {
    const pts = [p0.clone()], d = dir.clone().normalize(), side = new THREE.Vector3(-d.z, 0, d.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); let p = p0.clone(); const dd = d.clone();
    for (let k = 1; k <= 5; k++) { dd.addScaledVector(side, (R() - 0.5) * 0.25).add(V(0, (R() - 0.55) * 0.12 - 0.04, 0)).normalize(); p = p.clone().addScaledVector(dd, len / 5); pts.push(p); }
    const c = tube(pts, (t) => r0 * lerp(1, 0.55, t), Math.max(8, Math.round(len * 36)), depth > 1 ? 10 : 6, 0.25);
    const end = pts[pts.length - 1];
    if (depth > 0) {
      for (const sgn of [-1, 1]) { const nd = dd.clone().addScaledVector(side, sgn * (0.5 + R() * 0.4)).add(V(0, 0.15 + R() * 0.2, 0)).normalize(); limb(end, nd, len * (0.5 + R() * 0.2), r0 * 0.55, depth - 1); }
      if (depth > 1) { const mt = c.getPointAt(0.55), nd = dd.clone().addScaledVector(side, (R() < 0.5 ? -1 : 1) * 0.9).add(V(0, 0.3, 0)).normalize(); limb(mt, nd, len * 0.45, r0 * 0.45, depth - 2); }
    } else {
      twigLeaves(c, 0.25, 1, Math.max(4, Math.round(len * (lowQ ? 16 : 30) * ST.per)));
      if (style === 'savanna') for (let k = 0; k < Math.round(len * 22); k++) { // (paired thorns along acacia twigs)
        const t = 0.1 + R() * 0.85, q = c.getPointAt(t), T = c.getTangentAt(t), sd = V(-T.z, 0, T.x).normalize(), tl = 0.012 + R() * 0.014, rr = r0 * lerp(1, 0.55, t);
        for (const sg of [-1, 1]) { const dd = sd.clone().multiplyScalar(sg).addScaledVector(T, 0.35).add(V(0, 0.15, 0)).normalize(); tube([q.clone().addScaledVector(dd, rr * 0.6), q.clone().addScaledVector(dd, rr + tl)], (u) => rr * 0.3 * (1 - u * 0.92), 1, 4, 0.05); }
      }
    }
    return c;
  };
  let perch = null;
  function trunkAndLimbs(base, hJoin, top, rT, trunkAt, away) {
    const tp = []; for (let k = 0; k <= 12; k++) tp.push(trunkAt(-0.1 + ((top + 0.1) * k) / 12));
    tube(tp, (t) => rT * lerp(1, 0.5, t) * (1 + 0.75 * Math.pow(1 - clamp((t * (top + 0.1)) / 0.4, 0, 1), 2.4)), 90, 18, 0.3);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + R() * 0.7, dd = V(Math.cos(a), 0, Math.sin(a)); tube([base.clone().setY(0.1), base.clone().addScaledVector(dd, rT * 1.7).setY(0.02), base.clone().addScaledVector(dd, rT * 3.4).setY(-0.03)], (t) => rT * 0.42 * (1 - t * 0.8), 12, 8, 0.3); }
    // limbs higher up, spreading away from the snake's side, forking twice; leaves at their ends (high above it)
    const aw = Math.atan2(away.z, away.x);
    for (let k = 0; k < 5; k++) {
      const y0 = hJoin + 0.35 + (top - hJoin - 0.6) * (k / 4) * 0.9, o = trunkAt(y0), a = aw + Math.PI + (k - 2) * 0.95 + (R() - 0.5) * 0.4;
      const nd = V(Math.cos(a), lerp(ST.el[0], ST.el[1], R()), Math.sin(a)).normalize(), len = lerp(ST.len[0], ST.len[1], R());
      limb(o, nd, len, rT * (0.38 - k * 0.03), 2);
    }
    const so = trunkAt(hJoin * 0.55), sa = aw + 2.2; tube([so, so.clone().add(V(Math.cos(sa) * 0.12, 0.06, Math.sin(sa) * 0.12))], (t) => rT * 0.3 * (1 - t * 0.4), 6, 8, 0.25); // (a broken-off stub)
  }
  // v6.02 (Eduardo: "you make the twig of the tree big as hell"): wood of a believable size. The snake lies on a twig or
  // branch about as thick as a real one it would use (a twig snake or vine snake on twigs about 1 cm thick, a boomslang
  // on 1-2 cm, a green tree python or emerald tree boa on a branch 4-5 cm thick), which tapers to a thin tip past its head
  // and thickens gradually back towards the trunk - like a real branch, not a pipe the size of the snake.
  // v6.02: and the way along the branch for Slither (userData.circuit.line): the top of the wood from the snake's head
  // on towards the tip, as far as the branch is thick enough to carry it (it crawls along it and backs into its place again)
  const nearestU = (c, p) => { let bu = 0, bd = 1e9; for (let k = 0; k <= 800; k++) { const u = k / 800, d = c.getPointAt(u).distanceTo(p); if (d < bd) { bd = d; bu = u; } } return bu; };
  let circuit = null; const routePts = [];
  function makeCircuit(c, rad, uQ, uK) {
    const total = c.getLength(), n = Math.max(30, Math.ceil((Math.abs(uK - uQ) * total) / (L / 260))), line = [];
    for (let k = 0; k <= n; k++) { const u = lerp(uQ, uK, k / n); line.push(c.getPointAt(u).add(V(0, rad(u), 0))); }
    for (const p of line) routePts.push(p);
    circuit = { line: line.map((p) => [p.x, p.y, p.z]) };
  }
  if (opt.kind === 'branch') {
    const h = pose.perch, rB = clamp(F.w0 * (style === 'tropic' ? 0.95 : 0.75), 0.0035, 0.024);
    const bY = pose.bY || (() => 0), pt = (xx) => { const a = pose.at(clamp(xx, 0, L)); return V(a[0], h + bY(clamp(xx, 0, L)) - rB * 0.92, a[1]); }; // (v5.83: its rise and fall too)
    const dirAt = (x0, x1) => pt(x1).sub(pt(x0)).setY(0).normalize();
    const d0 = dirAt(F.Hl * 0.5, 0), d1 = dirAt(L * 0.9, L);
    // past the head: a long thin reach, drooping a little, ending in a fork; behind the tail it thickens on to the trunk
    const reach = Math.max(L * 0.5, 0.55), gap = Math.max(0.6, L * 0.4);
    const rT = style === 'savanna' ? clamp(rB * 9, 0.055, 0.1) : style === 'tropic' ? clamp(rB * 12, 0.11, 0.2) : clamp(rB * 10, 0.075, 0.15);
    const pts = [];
    for (let k = 6; k >= 1; k--) { const f = k / 6; pts.push(pt(0).addScaledVector(d0, reach * f).add(V((R() - 0.5) * 0.03 * f, -reach * 0.08 * f * f, (R() - 0.5) * 0.03 * f))); }
    for (let k = 0; k <= 40; k++) pts.push(pt((k / 40) * L));
    const base = pt(L).addScaledVector(d1, gap + rT).setY(0), hJoin = h - rB - Math.min(0.16, h * 0.14);
    const trunkTop = hJoin + ST.top, lean = V((R() - 0.5) * 0.1, 0, (R() - 0.5) * 0.1);
    const trunkAt = (y) => { const f = clamp((y + 0.1) / (trunkTop + 0.1), 0, 1); return V(base.x + lean.x * f * trunkTop + Math.sin(f * 4 + seed) * rT * 0.4, y, base.z + lean.z * f * trunkTop + Math.cos(f * 3 + seed) * rT * 0.4); };
    for (const f of [0.3, 0.6]) pts.push(pt(L).addScaledVector(d1, gap * f).add(V(0, -(h - rB - hJoin) * f * f * 0.8, 0)));
    pts.push(trunkAt(hJoin));
    const mc0 = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), uH = nearestU(mc0, pts[6]), uT = nearestU(mc0, pts[46]);
    // the radius along it: thin at the tip, the twig's own size under the snake, then growing (faster and faster) into the trunk
    const rad = (t) => (t < uH ? rB * lerp(0.28, 1, Math.pow(t / uH, 0.8)) : t < uT ? rB : lerp(rB, rT * 0.5, Math.pow((t - uT) / (1 - uT), 1.7))) * (1 + 0.04 * Math.sin(t * 61));
    const mainC = tube(pts, rad, 240, 12, 0.22, contact);
    const tipD = pts[0].clone().sub(pts[1]).normalize();
    for (const sg of [-1, 1]) limb(pts[0], tipD.clone().add(V(-tipD.z * sg * 0.7, 0.25, tipD.x * sg * 0.7)), reach * 0.35, rB * 0.3, 0);
    makeCircuit(mainC, rad, uH, uH * 0.3);
    for (let k = 0; k < 7; k++) { // side branches: thin twigs past the head, bigger leafy ones off the thick part near the trunk
      const t = k < 3 ? uH * (0.25 + k * 0.22) : uT + (1 - uT) * (0.35 + (k - 3) * 0.16), c = mainC.getPointAt(t), T = mainC.getTangentAt(t), sd = V(-T.z, 0, T.x).multiplyScalar(R() < 0.5 ? 1 : -1);
      const nd = sd.addScaledVector(T, k < 3 ? -0.6 : 0.4).add(V(0, 0.35 + R() * 0.4, 0)).normalize();
      if (nearSnake(c.clone().addScaledVector(nd, 0.12), 0) < keepOff * 0.5) continue;
      limb(c, nd, k < 3 ? 0.16 + R() * 0.2 : 0.35 + R() * 0.3, rad(t) * (k < 3 ? 0.6 : 0.55), k < 3 ? 0 : 1);
    }
    trunkAndLimbs(base, hJoin, trunkTop, rT, trunkAt, d1.clone().negate());
    perch = { a: pt(0).setY(h + bY(0)), dir: d0.clone(), len: reach * 0.7, rB };
  } else {
    const d = pose.drape; let A = V(d.a[0], d.hB, d.a[1]), B = V(d.b[0], d.hB, d.b[1]);
    { const az = Math.atan2(-(d.b[1] - d.a[1]), d.b[0] - d.a[0]) + 0.45, cd = V(Math.sin(az), 0, Math.cos(az)); if (B.clone().sub(A).dot(cd) > 0) { const t = A; A = B; B = t; } }
    const dir = B.clone().sub(A).normalize(), span = A.distanceTo(B), rB = d.rB;
    const tipL = Math.max(span * 1.1, 0.9), gap = Math.max(span * 0.6, 0.45), rT = style === 'savanna' ? clamp(rB * 4, 0.08, 0.14) : clamp(rB * 5, 0.12, 0.22);
    const base = B.clone().addScaledVector(dir, gap + rT).setY(0), hJoin = d.hB - Math.min(0.14, d.hB * 0.12), trunkTop = hJoin + ST.top, lean = V((R() - 0.5) * 0.1, 0, (R() - 0.5) * 0.1);
    const trunkAt = (y) => { const f = clamp((y + 0.1) / (trunkTop + 0.1), 0, 1); return V(base.x + lean.x * f * trunkTop + Math.sin(f * 4 + seed) * rT * 0.4, y, base.z + lean.z * f * trunkTop + Math.cos(f * 3 + seed) * rT * 0.4); };
    const J = trunkAt(hJoin), tipE = A.clone().addScaledVector(dir, -tipL).add(V(0, -tipL * 0.1, 0));
    const pts = [tipE, A.clone().addScaledVector(dir, -tipL * 0.66).add(V(0, -tipL * 0.035, 0)), A.clone().addScaledVector(dir, -tipL * 0.3), A, B, B.clone().addScaledVector(dir, gap * 0.4), B.clone().addScaledVector(dir, gap * 0.75).add(V(0, -(d.hB - hJoin) * 0.35, 0)), J];
    const mc0 = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), uTip = nearestU(mc0, A), uB = nearestU(mc0, B);
    // full thickness under the coils (so they rest on it with no gap), a long taper to the tip, thickening gradually into the trunk
    const rad = (t) => rB * (t < uTip ? lerp(0.25, 1, Math.pow(t / uTip, 0.8)) : t > uB ? lerp(1, (rT * 0.5) / rB, Math.pow((t - uB) / (1 - uB), 1.7)) : 1) * (1 + 0.03 * Math.sin(t * 53));
    const mainC = tube(pts, rad, 240, 14, 0.22, contact);
    const tipD = pts[0].clone().sub(pts[1]).normalize();
    for (const sg of [-1, 1]) limb(pts[0], tipD.clone().add(V(-tipD.z * sg * 0.7, 0.25, tipD.x * sg * 0.7)), tipL * 0.3, rB * 0.3, 0);
    // which way the head faces along the branch: the circuit leads on that way
    const hv = spine(0).sub(spine(F.Hl * 1.5)), toTip = hv.dot(dir) < 0, total = mainC.getLength();
    const uh = nearestU(mainC, spine(0)), uK = toTip ? Math.max(0.03, uTip * 0.3) : Math.min(0.97, uB + (gap * 0.8) / total);
    makeCircuit(mainC, rad, uh, uK);
    for (let k = 0; k < 5; k++) {
      const t = k < 3 ? uTip * (0.2 + k * 0.25) : uB + (1 - uB) * (0.3 + (k - 3) * 0.35), c = mainC.getPointAt(t), T = mainC.getTangentAt(t), sd = V(-T.z, 0, T.x).multiplyScalar(k % 2 ? 1 : -1);
      const nd = sd.addScaledVector(T, -0.4).add(V(0, 0.4 + R() * 0.3, 0)).normalize(); if (nearSnake(c.clone().addScaledVector(nd, 0.12), 0) < keepOff * 0.5) continue;
      limb(c, nd, k < 3 ? 0.2 + R() * 0.25 : 0.4 + R() * 0.3, rad(t) * 0.55, k < 3 ? 0 : 1);
    }
    trunkAndLimbs(base, hJoin, trunkTop, rT, trunkAt, dir.clone().negate());
    perch = { a: A.clone().setY(d.hB + rB), dir: dir.clone().negate(), len: tipL * 0.6, rB };
  }
  // the leaves: instanced, each turned along its twig and tilted to the light; none near the snake
  const nearRoute = (p) => { let m = 1e9; for (const q of routePts) m = Math.min(m, p.distanceTo(q)); return m; };
  const keep = leaves.filter(([p]) => nearSnake(p, 0) > keepOff && p.distanceTo(headP) > keepOff * 2.2 && nearRoute(p) > keepOff * 0.55);
  if (keep.length) {
    const im = new THREE.InstancedMesh(leafG, leafMat, keep.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), c = new THREE.Color();
    keep.forEach(([p, d, s], i) => {
      const yaw = Math.atan2(d.x, d.z) + (i % 2 ? 1 : -1) * (0.7 + R() * 0.5);
      q.setFromEuler(new THREE.Euler(0.35 + R() * 0.5, yaw, (R() - 0.5) * 0.6, 'YXZ')); sc.set(s * ST.narrow, s, s); m4.compose(p, q, sc); im.setMatrixAt(i, m4);
      c.setHSL(lerp(ST.hue[0], ST.hue[1], R()), lerp(ST.sat[0], ST.sat[1], R()), lerp(ST.lit[0], ST.lit[1], R())); im.setColorAt(i, c);
    });
    im.castShadow = true; im.receiveShadow = true; g.add(im);
  } else { leafG.dispose(); leafMat.dispose(); ltex.dispose(); }
  { // merge the wood
    let nv = 0, ni = 0; for (const q of woods) { nv += q.attributes.position.count; ni += q.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), idx = new Uint32Array(ni); let o = 0, oi = 0;
    for (const q of woods) { const n = q.attributes.position.count; pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); uv.set(q.attributes.uv.array, o * 2); col.set(q.attributes.color.array, o * 3); const ix = q.index.array; for (let k = 0; k < ix.length; k++) idx[oi++] = ix[k] + o; o += n; q.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, bark); m.castShadow = m.receiveShadow = true; g.add(m);
  }
  g.userData.perch = perch; g.userData.circuit = circuit;
  return g;
}

// ================================================================= v5.83: sharp ground close up
// Eduardo: the ground was "blurry and low-res up close" - the painted ground texture is about 4 mm a pixel at best. Now,
// near the camera, a photographed surface of the same kind of ground (Poly Haven, CC0; tools/ground_detail.py) adds
// its fine detail: every leaf edge, crumb of soil, grain of sand and pebble gets real relief (its normal map) and
// shading (its brightness, around 1), while the colours stay the habitat's own. It is sampled twice at different sizes
// and angles (so no repeating tile shows), fades out with distance (none of it far away, where it would only shimmer),
// and loads after the scene is up (until then the ground looks as before). One 1024 px image per kind of ground.
const DETAIL = { litter: 1.26, soil: 1.3, gravel: 2.0, heath: 2.0, pebbles: 2.04, dry: 1.3, sand: 1.8, gibber: 1.5, rock: 1.5 }; // its real width in metres
const DETAIL_AS = { clay: 'soil', mud: 'soil' }; // (v5.93: grounds that borrow another's close-up photo)
const detailImg = {};
export function groundDetail(THREE, mat, kind, ctx, o = {}) {
  kind = DETAIL_AS[kind] || kind;
  const size = DETAIL[kind]; if (!size || typeof Image === 'undefined') return;
  const ph = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); ph.needsUpdate = true;
  const U = { uDet: { value: ph }, uDetK: { value: 0 }, uDetS: { value: 1 / size }, uDetN: { value: o.near || 1.2 }, uDetF: { value: o.far || 7 }, uCau: { value: new THREE.Vector2(-1e9, 0) }, uCauT: AMB.uT };
  mat.userData.detail = U; mat.userData.caustics = (y, k = 1.2) => { U.uCau.value.set(y, k); }; // (the bed under water at height y)
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDetW, vDetNW;').replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
{ vec4 dw = vec4(transformed, 1.0); vec3 dn = objectNormal;
#ifdef USE_INSTANCING
dw = instanceMatrix * dw; dn = mat3(instanceMatrix) * dn;
#endif
vDetW = (modelMatrix * dw).xyz; vDetNW = normalize(mat3(modelMatrix) * dn); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vDetW, vDetNW; uniform sampler2D uDet; uniform float uDetK, uDetS, uDetN, uDetF; uniform vec2 uCau; uniform float uCauT;
vec3 detAt(vec2 p) { return texture2D(uDet, p).rgb; }
// caustics: light focused by the moving ripples into a bright, wandering net on the bed (three crossing wave trains,
// warped, kept where they nearly cancel)
float causAt(vec2 p, float t) {
  p += 0.25 * vec2(sin(p.y * 1.7 + t * 0.8), sin(p.x * 1.9 - t * 0.7));
  float h = sin(dot(p, vec2(1.0, 0.2)) * 3.1 + t * 1.1) + sin(dot(p, vec2(-0.5, 0.86)) * 3.3 - t * 0.9) + sin(dot(p, vec2(-0.6, -0.8)) * 2.9 + t * 1.3);
  return pow(clamp(1.0 - abs(h) * 0.55, 0.0, 1.0), 6.0);
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float detF = uDetK * (1.0 - smoothstep(uDetN, uDetF, distance(cameraPosition, vDetW)));
${o.tri ? `vec3 tw = pow(abs(vDetNW), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);
vec3 dT = detAt(vDetW.zy * uDetS) * tw.x + detAt(vDetW.xz * uDetS) * tw.y + detAt(vDetW.xy * uDetS) * tw.z; // (triplanar: rocks face every way)` : `vec2 dp = vDetW.xz * uDetS; vec2 dq = mat2(0.8, -0.6, 0.6, 0.8) * vDetW.xz * uDetS * 0.43 + vec2(0.37, 0.71);
vec3 dA = detAt(dp), dB = detAt(dq);
float dMix = smoothstep(0.3, 0.7, texture2D(uDet, vDetW.xz * uDetS * 0.11 + 0.5).b);
vec3 dT = mix(dA, dB, dMix * 0.5);`}
diffuseColor.rgb *= mix(1.0, clamp(dT.b * 2.0, 0.25, 1.9), detF * 0.75);`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
if (vDetW.y < uCau.x) { float dd = uCau.x - vDetW.y, ck = uCau.y * smoothstep(0.0, 0.02, dd) * (1.0 - smoothstep(0.15, 0.6, dd)); gl_FragColor.rgb += gl_FragColor.rgb * ck * (causAt(vDetW.xz * 6.0, uCauT * 1.2) * 1.4 + causAt(vDetW.xz * 9.0 + 3.0, uCauT * 1.6) * 0.6); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 dn = (dT.rg * 2.0 - 1.0) * detF * 1.1; ${o.tri ? 'normal = normalize(normal + (viewMatrix * vec4(dn.x, dn.y, -dn.x * 0.5, 0.0)).xyz * 0.6);' : 'normal = normalize(normal + (viewMatrix * vec4(dn.x, 0.0, -dn.y, 0.0)).xyz);'} }`);
  };
  mat.customProgramCacheKey = () => 'gdetail' + (o.tri ? 'T' : '');
  mat.needsUpdate = true;
  const sc = ctx.scene, done = (im) => {
    if (ctx.scene !== sc) return; // (closed or rebuilt meanwhile)
    const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = (ctx.renderer && ctx.renderer.capabilities.getMaxAnisotropy()) || 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
    if (ctx.track) ctx.track(t); U.uDet.value = t; U.uDetK.value = 1; ph.dispose(); if (o.onLoad) o.onLoad();
  };
  const src = new URL('env/detail-' + kind + '.webp?r=576', import.meta.url).href;
  // (P0 memory, 27 Dec 2026: one shared promise per kind of ground. Before, the image kept an 'error' listener after it had
  // loaded, and that listener's scope held this viewer's ctx -> renderer -> canvas: every closed 3D viewer stayed in memory,
  // its whole toolbar too. A settled promise keeps no callbacks.)
  loadDetail(kind, src).then(done, () => {});
}
function loadDetail(kind, src) {
  return detailImg[kind] || (detailImg[kind] = new Promise((res, rej) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { im.onload = im.onerror = null; res(im); };
    im.onerror = () => { im.onload = im.onerror = null; delete detailImg[kind]; rej(new Error('ground detail')); };
    im.src = src;
  }));
}
