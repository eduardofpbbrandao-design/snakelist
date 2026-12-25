// D24-CAMAI (camera-ai-p24): trains the Camera tab's "is this a snake?" check (data/camid2/snakegate.json).
// A logistic regression on the recogniser's own photo features (the 1,408-number average-pool output of data/camid2, averaged
// over the same 8 looks the app takes), standardised. Snake photos = 1, other photos (lizards, slow worms, amphisbaenians,
// caecilians, worms, eels, other animals, plants, fungi) = 0. The threshold is set on held-out folds so that about 2% of
// snake photos would be called "may not be a snake" - the app then still offers the closest snakes.
//
// Needs @tensorflow/tfjs-node (not part of the site):  npm i @tensorflow/tfjs-node@4.22.0
// Usage: node tools/camera/train_snake_gate.js <photo dir with manifest.json [{file,label}]> [out=data/camid2/snakegate.json]
// The training photos (research-grade iNaturalist, CC0 / CC BY, uploaded before 31 Oct 2026) are not kept in the repository;
// docs/quality/camera-ai-p24.md says how they were chosen.
const tf = require(process.env.TFJS_NODE || '@tensorflow/tfjs-node');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const DIR = process.argv[2], OUT = process.argv[3] || path.join(ROOT, 'data/camid2/snakegate.json');
const FEAT = 'StatefulPartitionedCall/functional_5_1/functional_4_1/avg_pool_1/Mean';
const LOOKS = [[1], [1, 0.5, 0.5, 1], [0.8], [0.55], [0.6, 0, 0], [0.6, 1, 0], [0.6, 0, 1], [0.6, 1, 1]];
async function features(model, file) {
  const img = tf.node.decodeImage(fs.readFileSync(file), 3);
  const boxes = LOOKS.map((L) => { const k = L[0], ox = L[1] == null ? 0.5 : L[1], oy = L[2] == null ? 0.5 : L[2]; const x1 = (1 - k) * ox, y1 = (1 - k) * oy; return [y1, x1, y1 + k, x1 + k]; });
  const f = tf.tidy(() => {
    let x = tf.image.cropAndResize(img.expandDims(0).toFloat(), boxes, boxes.map(() => 0), [260, 260], 'bilinear');
    x = tf.stack(tf.unstack(x).map((t, i) => LOOKS[i].length === 4 ? tf.reverse(t, 1) : t));
    return model.execute(x, FEAT).mean(0);
  });
  img.dispose(); const a = Array.from(await f.data()); f.dispose(); return a;
}
function fit(X, y, l2, steps) {
  return tf.tidy(() => {
    const xs = tf.tensor2d(X), ys = tf.tensor1d(y), d = X[0].length;
    const npos = y.filter((v) => v === 1).length, nneg = y.length - npos;
    const sw = tf.tensor1d(y.map((v) => v === 1 ? y.length / (2 * npos) : y.length / (2 * nneg))); // balanced classes
    const w = tf.variable(tf.zeros([d])), b = tf.variable(tf.scalar(0));
    const opt = tf.train.adam(0.01);
    for (let i = 0; i < steps; i++) opt.minimize(() => {
      const z = xs.matMul(w.expandDims(1)).squeeze().add(b);
      const ll = tf.losses.sigmoidCrossEntropy(ys, z, sw);
      return ll.add(w.square().sum().mul(l2));
    });
    return { w: Array.from(w.dataSync()), b: b.dataSync()[0] };
  });
}
const score = (m, x) => { let z = m.b; for (let i = 0; i < x.length; i++) z += m.w[i] * x[i]; return 1 / (1 + Math.exp(-z)); };
(async () => {
  const model = await tf.loadGraphModel(tf.io.fileSystem(path.join(ROOT, 'data/camid2/model.json')));
  const man = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json')));
  // features are cached next to the photos (features.json), so the fit can be re-run quickly
  const cacheF = path.join(DIR, 'features.json'), cache = fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF)) : {};
  const X = [], y = [], seen = new Set();
  for (const m of man) {
    if (seen.has(m.file)) continue; seen.add(m.file);
    try { if (!cache[m.file]) cache[m.file] = (await features(model, path.join(DIR, m.file))).map((v) => +v.toPrecision(5)); X.push(cache[m.file]); y.push(m.label); } catch (e) { console.warn('skip', m.file); }
  }
  fs.writeFileSync(cacheF, JSON.stringify(cache));
  const L2 = +(process.env.L2 || 0.01);
  const d = X[0].length, mu = new Array(d).fill(0), sd = new Array(d).fill(0);
  X.forEach((x) => x.forEach((v, i) => mu[i] += v / X.length));
  X.forEach((x) => x.forEach((v, i) => sd[i] += (v - mu[i]) ** 2 / X.length));
  for (let i = 0; i < d; i++) sd[i] = Math.sqrt(sd[i]) || 1;
  const Z = X.map((x) => x.map((v, i) => (v - mu[i]) / sd[i]));
  // 5 folds: held-out scores pick the threshold
  const K = 5, held = new Array(Z.length);
  const order = Z.map((_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101));
  for (let k = 0; k < K; k++) {
    const te = order.filter((_, j) => j % K === k), tr = order.filter((_, j) => j % K !== k);
    const m = fit(tr.map((i) => Z[i]), tr.map((i) => y[i]), L2, 300);
    te.forEach((i) => held[i] = score(m, Z[i]));
  }
  const ps = held.filter((_, i) => y[i] === 1).sort((a, b) => a - b), ns = held.filter((_, i) => y[i] === 0).sort((a, b) => a - b);
  const th = ps[Math.floor(ps.length * 0.02)];
  const caught = ns.filter((v) => v < th).length;
  console.log('held-out: snakes', ps.length, 'others', ns.length, 'threshold', th.toFixed(3), '-> others caught', caught + '/' + ns.length, '(' + (caught / ns.length * 100).toFixed(0) + '%)');
  const m = fit(Z, y, L2, 300);
  const r = (v) => +v.toPrecision(5);
  fs.writeFileSync(OUT, JSON.stringify({ about: 'SnakeList Camera: is-this-a-snake check on data/camid2 features (tools/camera/train_snake_gate.js, docs/quality/camera-ai-p24.md)', n: { snake: ps.length, other: ns.length }, th: r(th), b: r(m.b), w: m.w.map(r), mu: mu.map(r), sd: sd.map(r) }));
  console.log('wrote', OUT);
})();
