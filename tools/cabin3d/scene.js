/* SnakeList - the Christmas Cabin's room, built in 3D and rendered once, offline (never in the visitor's browser).
   tools/cabin3d/render.js opens this in Chromium (three.js from species/3d), calls window.cabinRender() and saves what
   it returns; tools/cabin3d/pack.py turns that into the pictures the page uses:
     xmas-cabin.webp        the room (no presents): log walls, window with snow outside, the tree, the stone
                            fireplace with its mantel, stockings and the Advent calendar board, armchair, rug
     xmas-cabin-gifts.webp  every present spot twice - wrapped and opened - with its own soft shadow
     xmas-cabin-glow.webp   soft glows the shape of the tree, the fireplace and the Advent board (shown on hover/focus)
     cabin-layout.json      where things are in the picture (1600 x 1000 units): presents, tree spots, garland, ...
   v6.76 (7 Dec 2026, Eduardo: "the cabin is too realistic ... should look good"): a cartoon game look of our own -
   bright, saturated colours, chunky rounded shapes (thick logs, big pillowy stones, a tree of puffy tiers, chunky
   presents with big bows), soft toon shading in a few clean steps of light (MeshToonMaterial + a soft ramp) and a dark
   ink outline round every part (inverted hull). Snake touches: a candy-striped snake garland on the mantel and a snake
   plush on the armchair.
   Everything is made here from simple shapes and textures painted on canvases - no downloaded models or images. */
import * as THREE from "../../species/3d/three.module.min.js";

const W = 1600, H = 1000;
/* ---------------- small helpers ---------------- */
let SEED = 7;
function rnd() { SEED = (SEED * 16807) % 2147483647; return (SEED - 1) / 2147483646; }
function rr(a, b) { return a + (b - a) * rnd(); }
function tex(w, h, draw, srgb = true, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
const PERM = []; for (let i = 0; i < 512; i++) PERM[i] = Math.floor(rr(0, 256));
function hash(x, y) { return PERM[(PERM[x & 255] + y) & 511] / 255; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); a *= .5; f *= 2; } return s; }
function lrand(seed) { let v = seed; return (a, b) => { v = (v * 16807) % 2147483647; return a + (b - a) * ((v - 1) / 2147483646); }; }
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c; }
function roundBox(w, h, d, r, seg = 4) {
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
  s.moveTo(x, y); s.lineTo(x + ww, y); s.lineTo(x + ww, y + hh); s.lineTo(x, y + hh); s.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals(); return g;
}
// a box with properly rounded corners on every edge (pillowy: for presents, cushions, the mantel)
function pillow(w, h, d, r, seg = 6) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg * 2, seg * 2, seg * 2), p = g.attributes.position, hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * w, y = p.getY(i) * h, z = p.getZ(i) * d;
    const cx = Math.max(-hw, Math.min(hw, x)), cy = Math.max(-hh, Math.min(hh, y)), cz = Math.max(-hd, Math.min(hd, z));
    const v = new THREE.Vector3(x - cx, y - cy, z - cz); if (v.lengthSq() < 1e-12) v.set(0, 1, 0); v.normalize().multiplyScalar(r);
    p.setXYZ(i, cx + v.x, cy + v.y, cz + v.z);
  }
  g.computeVertexNormals(); return g;
}
function mesh(g, m, x = 0, y = 0, z = 0, cast = true, recv = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = recv; return o; }

/* ---------------- the cartoon look: toon shading + ink outlines ---------------- */
// the light ramp: three clean steps (shadow side, half-lit, lit) with soft edges between them
const RAMP = (() => {
  const n = 256, d = new Uint8Array(n * 4);
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) { const x = i / (n - 1), v = .46 + .26 * sm(.47, .53, x) + .28 * sm(.70, .76, x); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(v * 255); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
function toon(o) { if (typeof o === "string") o = { color: o }; return new THREE.MeshToonMaterial(Object.assign({ gradientMap: RAMP }, o)); }
const glowM = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
// ink: a slightly bigger copy of each part, inside out, in a dark shade of its own colour; its thickness follows the
// distance so the line is about the same width everywhere in the picture
const INK = new Map();
function inkMat(col, k) {
  const key = col.getHexString() + k; if (INK.has(key)) return INK.get(key);
  const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "attribute vec3 onormal;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      "vec3 transformed = vec3(position); { vec4 mvq = modelViewMatrix * vec4(position, 1.0); float sc = length(modelMatrix[0].xyz); transformed += normalize(onormal) * " + (0.0027 * k).toFixed(5) + " * (-mvq.z) / sc; }");
  };
  m.customProgramCacheKey = () => "ink" + k; INK.set(key, m); return m;
}
// normals averaged over every copy of a corner (so the hull does not split at hard edges)
function inkNormals(g) {
  if (g.attributes.onormal) return;
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = (i) => Math.round(p.getX(i) * 2e3) + "," + Math.round(p.getY(i) * 2e3) + "," + Math.round(p.getZ(i) * 2e3);
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sum.set(k, s); }
  const a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)), l = Math.hypot(s[0], s[1], s[2]) || 1; a[i * 3] = s[0] / l; a[i * 3 + 1] = s[1] / l; a[i * 3 + 2] = s[2] / l; }
  g.setAttribute("onormal", new THREE.BufferAttribute(a, 3));
}
function addInk(root) {
  const list = []; root.traverse((o) => { if (o.isMesh && !o.userData.isInk && o.userData.ink !== 0 && (Array.isArray(o.material) ? o.material[0] : o.material).isMeshToonMaterial) list.push(o); });
  list.forEach((o) => {
    const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
    const base = o.userData.inkCol ? new THREE.Color(o.userData.inkCol) : m0.map && !o.userData.inkTint ? new THREE.Color("#2b1408") : m0.color.clone().multiplyScalar(.22).lerp(new THREE.Color("#1d0d06"), .45);
    inkNormals(o.geometry);
    const l = new THREE.Mesh(o.geometry, inkMat(base, o.userData.ink || 1)); l.userData.isInk = true; l.castShadow = false; l.receiveShadow = false; o.add(l);
  });
}

/* ---------------- textures (bold, painted) ---------------- */
function logTex() {
  return tex(512, 128, (g, w, h) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    const R = lrand(99);
    g.lineCap = "round";
    for (let i = 0; i < 16; i++) { const y = R(8, h - 8), x = R(-60, w), L = R(80, 260); g.strokeStyle = `rgba(150,70,25,${R(.18, .32)})`; g.lineWidth = R(2, 4);
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + L * .3, y + R(-5, 5), x + L * .7, y + R(-5, 5), x + L, y + R(-3, 3)); g.stroke(); }
    for (let i = 0; i < 3; i++) { const x = R(40, w - 40), y = R(30, h - 30); g.fillStyle = "rgba(140,62,20,.35)"; g.beginPath(); g.ellipse(x, y, 10, 6, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,230,190,.35)"; g.beginPath(); g.ellipse(x - 1, y - 1, 4, 2.5, 0, 0, 7); g.fill(); }
  }, true, [2, 1]);
}
function ringsTex(a = "#f6c77e", b = "#d99a4e", bark = "#7a3f1c") {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = bark; g.fillRect(0, 0, w, h);
    g.fillStyle = a; g.beginPath(); g.arc(w / 2, h / 2, w * .44, 0, 7); g.fill();
    g.strokeStyle = b; g.lineWidth = 7; for (const r of [.1, .2, .3, .38]) { g.beginPath(); g.arc(w / 2 + 2, h / 2 - 1, w * r, 0, 7); g.stroke(); }
    g.fillStyle = b; g.beginPath(); g.arc(w / 2 + 2, h / 2 - 1, 7, 0, 7); g.fill();
  });
}
function planksTex(c1, c2, groove, rows = 6) {
  return tex(1024, 1024, (g, w, h) => {
    const rh = h / rows, R = lrand(c1.length * 31 + rows);
    for (let r = 0; r < rows; r++) {
      let x = -R(0, 400);
      while (x < w) {
        const L = R(420, 760), k = R(0, 1);
        g.fillStyle = k < .5 ? c1 : c2; g.fillRect(x, r * rh, L, rh);
        g.fillStyle = "rgba(255,240,210,.16)"; g.fillRect(x, r * rh + 6, L, rh * .22);
        g.strokeStyle = "rgba(110,50,15,.22)"; g.lineWidth = 3; g.lineCap = "round";
        for (let q = 0; q < 3; q++) { const yy = r * rh + R(rh * .35, rh * .9), x0 = x + R(20, L * .5); g.beginPath(); g.moveTo(x0, yy); g.quadraticCurveTo(x0 + 60, yy + R(-6, 6), x0 + R(90, 200), yy + R(-3, 3)); g.stroke(); }
        g.fillStyle = groove; g.fillRect(x, r * rh, 8, rh);
        g.fillStyle = "rgba(60,25,8,.55)"; for (const yy of [.3, .7]) { g.beginPath(); g.arc(x + 24, r * rh + rh * yy, 5, 0, 7); g.fill(); }
        x += L;
      }
      g.fillStyle = groove; g.fillRect(0, r * rh, w, 9);
    }
  }, true, [3, 3]);
}
function fireboxTex(kind) {
  return tex(512, 256, (g, w, h) => {
    g.fillStyle = "#3a1d2a"; g.fillRect(0, 0, w, h);
    if (kind !== "floor") for (let y = 0, row = 0; y < h; y += 34, row++) for (let x = (row % 2) * -36; x < w; x += 72) {
      g.fillStyle = "#4f2733"; g.beginPath(); g.roundRect(x + 4, y + 4, 64, 26, 8); g.fill();
    }
    const gx = w / 2, gy = kind === "floor" ? h * .35 : h * 1.02, rad = kind === "side" ? w * .95 : w * .6;
    const gr = g.createRadialGradient(gx, gy, 4, gx, gy, rad);
    gr.addColorStop(0, "rgba(255,190,70,1)"); gr.addColorStop(.3, "rgba(255,110,40,.75)"); gr.addColorStop(.7, "rgba(170,40,40,.25)"); gr.addColorStop(1, "rgba(90,20,30,0)");
    g.globalCompositeOperation = "lighter"; g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over";
    if (kind === "floor") for (let i = 0; i < 70; i++) { g.fillStyle = ["#ffd25e", "#ff9a3c", "#ff6a2c"][i % 3]; g.beginPath(); g.arc(w / 2 + rr(-w * .3, w * .3), h * .35 + rr(-h * .2, h * .3), rr(3, 7), 0, 7); g.fill(); }
  });
}
function rugTex() {
  return tex(1024, 1024, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const rings = [["#c9283d", 1], ["#fff0cf", .92], ["#c9283d", .88], ["#2f9e5a", .74], ["#fff0cf", .58], ["#e6453f", .54], ["#ffcf4a", .36], ["#e6453f", .3], ["#fff0cf", .1]];
    for (const [c, r] of rings) { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r * w / 2, 0, 7); g.fill(); }
    // a ring of white snowflake-dots and a zigzag on the green band
    g.fillStyle = "#fff0cf"; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * w * .405, cy + Math.sin(a) * w * .405, 13, 0, 7); g.fill(); }
    g.strokeStyle = "#ffcf4a"; g.lineWidth = 10; g.lineJoin = "round"; g.beginPath();
    for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, r = w * (i % 2 ? .345 : .31); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.stroke();
    g.fillStyle = "#2f9e5a"; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * w * .21, cy + Math.sin(a) * w * .21, 16, 0, 7); g.fill(); }
  });
}
function cartoonPine(g, x, base, ht, dark, light, snow) {
  g.fillStyle = "#6b3a22"; g.fillRect(x - ht * .04, base - ht * .12, ht * .08, ht * .14);
  for (let k = 0; k < 3; k++) {
    const yy = base - ht * .1 - k * ht * .26, ww = ht * .36 * (1 - k * .24), tip = yy - ht * .42;
    g.fillStyle = dark; g.beginPath(); g.moveTo(x - ww, yy); g.quadraticCurveTo(x - ww * .3, yy - ht * .1, x, tip); g.quadraticCurveTo(x + ww * .3, yy - ht * .1, x + ww, yy); g.quadraticCurveTo(x, yy + ht * .07, x - ww, yy); g.fill();
    g.fillStyle = light; g.beginPath(); g.moveTo(x - ww * .2, yy - ht * .04); g.quadraticCurveTo(x - ww * .25, yy - ht * .2, x, tip); g.quadraticCurveTo(x - ww * .05, yy - ht * .15, x - ww * .2, yy - ht * .04); g.fill();
    g.fillStyle = snow; g.beginPath(); g.moveTo(x - ww * .55, tip + ht * .22); g.quadraticCurveTo(x - ww * .3, tip + ht * .08, x, tip); g.quadraticCurveTo(x + ww * .3, tip + ht * .08, x + ww * .55, tip + ht * .22);
    for (let s = 0; s < 4; s++) { const px = x + ww * (.55 - s * .37); g.quadraticCurveTo(px - ww * .1, tip + ht * .3, px - ww * .37, tip + ht * .22); }
    g.fill();
  }
}
function hills(g, w, h, rows) {
  rows.forEach(([y0, amp, col, ph, top]) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / 190 + ph) * amp); g.lineTo(w, h); g.fill();
    if (top) { g.strokeStyle = top; g.lineWidth = 6; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / 190 + ph) * amp + 3); g.stroke(); }
  });
}
function star(g, x, y, r) { g.beginPath(); for (let k = 0; k < 8; k++) { const rr2 = k % 2 ? r * .32 : r, an = k / 8 * Math.PI * 2; g.lineTo(x + Math.cos(an) * rr2, y + Math.sin(an) * rr2); } g.fill(); }
function nightTex() {
  return tex(1024, 768, (g, w, h) => {
    const R = lrand(55);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#1a2470"); sky.addColorStop(.5, "#3550b8"); sky.addColorStop(.75, "#6d84d8"); sky.addColorStop(1, "#a7b6ee");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { g.fillStyle = i % 4 ? "#fff6c9" : "#ffffff"; star(g, R(0, w), R(0, h * .5), R(3, i % 5 ? 7 : 12)); }
    const m = g.createRadialGradient(w * .7, h * .2, 4, w * .7, h * .2, 150); m.addColorStop(0, "rgba(255,248,215,.0)"); m.addColorStop(.38, "rgba(255,248,215,.55)"); m.addColorStop(1, "rgba(200,215,255,0)");
    g.fillStyle = m; g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff4cf"; g.beginPath(); g.arc(w * .7, h * .2, 54, 0, 7); g.fill();
    g.fillStyle = "#f2e3ad"; [[-14, -12, 10], [16, 10, 8], [-6, 22, 6]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(w * .7 + dx, h * .2 + dy, r, 0, 7); g.fill(); });
    hills(g, w, h, [[h * .6, 22, "#9fb4ea", 1, "#c9d6fb"]]);
    for (let x = 10; x < w; x += R(60, 100)) cartoonPine(g, x, h * .6 + Math.sin(x / 190 + 1) * 22 + 8, R(80, 110), "#1d6e74", "#2a8b86", "#f4f8ff");
    hills(g, w, h, [[h * .74, 16, "#d6e2ff", 2.2, "#ffffff"]]);
    for (let x = 0; x < w; x += R(120, 180)) cartoonPine(g, x, h * .74 + Math.sin(x / 190 + 2.2) * 16 + 10, R(150, 200), "#17605f", "#23807a", "#ffffff");
    hills(g, w, h, [[h * .87, 12, "#f4f8ff", .5]]);
  });
}
function dayTex() {
  return tex(1024, 768, (g, w, h) => {
    const R = lrand(77);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#4fb2ff"); sky.addColorStop(.6, "#9fdcff"); sky.addColorStop(1, "#dff4ff");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,246,200,.45)"; g.beginPath(); g.arc(w * .74, h * .2, 90, 0, 7); g.fill();
    g.fillStyle = "#fff3b0"; g.beginPath(); g.arc(w * .74, h * .2, 56, 0, 7); g.fill();
    g.fillStyle = "#ffffff"; [[200, 150, 1], [560, 230, .8], [880, 110, .7]].forEach(([x, y, s]) => { [[0, 0, 46], [44, -14, 40], [86, 2, 34], [-40, 6, 30]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); g.fill(); }); });
    hills(g, w, h, [[h * .6, 22, "#e6f1ff", 1, "#ffffff"]]);
    for (let x = 10; x < w; x += R(60, 100)) cartoonPine(g, x, h * .6 + Math.sin(x / 190 + 1) * 22 + 8, R(80, 110), "#2c9a6a", "#43b97e", "#ffffff");
    hills(g, w, h, [[h * .74, 16, "#f6faff", 2.2, "#ffffff"]]);
    for (let x = 0; x < w; x += R(120, 180)) cartoonPine(g, x, h * .74 + Math.sin(x / 190 + 2.2) * 16 + 10, R(150, 200), "#238a5d", "#37a874", "#ffffff");
    hills(g, w, h, [[h * .87, 12, "#ffffff", .5]]);
  });
}
function wrapTex(kind, a, b) {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    if (kind === "stripes") { g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 4); for (let x = -w * 1.5; x < w * 1.5; x += 64) g.fillRect(x, -h, 26, 2 * h); g.restore(); }
    if (kind === "dots") for (let y = 0; y < h + 32; y += 64) for (let x = (y / 64 % 2) * 32; x < w + 32; x += 64) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
    if (kind === "stars") { for (let y = 32; y < h; y += 96) for (let x = (y / 96 % 2) * 48 + 24; x < w + 48; x += 96) { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 9 : 22, an = k / 10 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); } g.fill(); } }
    if (kind === "zig") { g.lineWidth = 16; g.strokeStyle = b; g.lineJoin = "round"; for (let y = 32; y < h + 64; y += 64) { g.beginPath(); for (let x = -32; x <= w + 32; x += 32) g.lineTo(x, y + ((x / 32) % 2 ? 14 : -14)); g.stroke(); } }
    if (kind === "check") { const s = 64; for (let y = 0; y < h; y += s) for (let x = (y / s % 2) * s; x < w; x += 2 * s) g.fillRect(x, y, s, s); }
    if (kind === "snow") { g.strokeStyle = b; g.lineCap = "round"; g.lineWidth = 6; [[48, 52], [176, 64], [112, 150], [40, 210], [210, 200]].forEach(([x, y]) => { for (let k = 0; k < 3; k++) { const an = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(an) * 20, y - Math.sin(an) * 20); g.lineTo(x + Math.cos(an) * 20, y + Math.sin(an) * 20); g.stroke(); } }); }
  });
}
function adventTex() {
  // the Advent calendar board: a chunky painted board, a red title band, 24 bright little doors with big numbers
  return tex(1024, 880, (g, w, h) => {
    g.fillStyle = "#1f7a4d"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#2a9660"; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(rr(0, w), rr(150, h), rr(20, 60), 0, 7); g.globalAlpha = .25; g.fill(); } g.globalAlpha = 1;
    g.fillStyle = "#e8323f"; g.beginPath(); g.roundRect(70, 30, w - 140, 104, 40); g.fill();
    g.fillStyle = "#b51f30"; g.beginPath(); g.roundRect(70, 112, w - 140, 22, [0, 0, 40, 40]); g.fill();
    g.fillStyle = "#ffffff"; g.font = "900 70px 'Arial Rounded MT Bold', 'Trebuchet MS', Verdana, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ADVENT", w / 2, 80);
    g.fillStyle = "#ffd84a"; star(g, 150, 80, 26); star(g, w - 150, 80, 26);
    const cols = ["#ff4d5e", "#ffc23d", "#3fa2ff", "#b46bff", "#ff8a3c", "#3fd08a"];
    const nums = [7, 18, 3, 22, 11, 1, 15, 9, 24, 5, 13, 20, 2, 17, 10, 6, 21, 14, 8, 23, 4, 12, 19, 16];
    const cw = (w - 120) / 6, ch = (h - 200) / 4;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const x = 60 + c * cw, y = 170 + r * ch, n = nums[r * 6 + c], col = cols[(r * 6 + c * 5) % cols.length];
      g.fillStyle = shade(col, .62).getStyle(); g.beginPath(); g.roundRect(x + 10, y + 16, cw - 20, ch - 22, 20); g.fill();
      g.fillStyle = col; g.beginPath(); g.roundRect(x + 10, y + 8, cw - 20, ch - 24, 20); g.fill();
      g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.roundRect(x + 22, y + 16, cw - 44, 16, 8); g.fill();
      g.fillStyle = "#ffffff"; g.font = "900 60px 'Arial Rounded MT Bold', 'Trebuchet MS', Verdana, sans-serif"; g.fillText(String(n), x + cw / 2, y + ch / 2 + 2);
      g.fillStyle = "#ffe48a"; g.beginPath(); g.arc(x + cw - 30, y + ch / 2, 7, 0, 7); g.fill();
    }
  });
}

/* ---------------- the room ---------------- */
const TREE = { x: -0.62, z: -0.86, y0: 0.24, yt: 2.6, R: 1.0 };
const FIRE = { x: 1.46, w: 1.62, z: -1.55, ox0: 1.08, ox1: 1.84, oy1: 0.64 };
const WIN = { x0: -2.78, x1: -1.66, y0: 0.98, y1: 2.24 };
const WALLZ = -2.0, ROOMX = 3.4, CEIL = 3.15;
const M = {};   // materials
const parts = { tree: [], fire: [], advent: [], stock: [] };

function materials() {
  M.logMap = logTex();
  M.log = toon({ map: M.logMap, color: "#e08a48" });
  M.logEnd = toon({ map: ringsTex() });
  M.chink = toon("#6e3018");
  M.floor = toon({ map: planksTex("#e9a35a", "#df9750", "#7a3b18", 6) });
  M.ceil = toon({ map: planksTex("#a85f33", "#9c552c", "#4e2210", 8) });
  M.beam = toon({ map: M.logMap, color: "#9c4f26" });
  M.mortar = toon("#3b2f55");
  M.mantel = toon({ map: M.logMap, color: "#b8582a" });
  M.iron = toon("#3b3550");
  M.bark = toon({ map: M.logMap, color: "#8a4a24" });
  M.ember = glowM(2.4, 1.1, .25);
  M.frame = toon("#fff4e0");
  M.night = new THREE.MeshBasicMaterial({ map: nightTex() });
  M.curtain = toon("#e8323f");
  M.gold = toon("#ffc83d");
  M.snow = toon({ color: "#ffffff", emissive: new THREE.Color("#8fa6d8"), emissiveIntensity: .25 });
  // the stockings: "Classic red" in the room picture; the other two kinds are rendered apart (variants)
  M.feltTex = tex(256, 256, (g, w, h) => { g.fillStyle = "#e8283b"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.18)"; for (let y = 0; y < h; y += 64) for (let x = (y / 64 % 2) * 32; x < w; x += 64) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } });
  M.knitTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#e8283b"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff"; for (const yy of [40, 168]) { g.fillRect(0, yy, w, 14); g.fillRect(0, yy + 50, w, 14); for (let x = 0; x < w; x += 42) { g.beginPath(); g.moveTo(x + 21, yy + 18); g.lineTo(x + 33, yy + 32); g.lineTo(x + 21, yy + 46); g.lineTo(x + 9, yy + 32); g.fill(); } }
    g.fillStyle = "#2fbf71"; for (const yy of [118, 246]) for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, yy - 8, 8, 0, 7); g.fill(); }
  });
  M.flakeTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#3a7bff"; g.fillRect(0, 0, w, h); g.strokeStyle = "#ffffff"; g.lineCap = "round";
    [[60, 60, 34], [190, 120, 28], [90, 200, 26], [210, 230, 20], [150, 20, 18]].forEach(([x, y, r]) => { g.lineWidth = r / 4; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } });
  });
  M.stockBody = toon({ map: M.feltTex });
  M.fur = toon({ color: "#ffffff", emissive: new THREE.Color("#ffe8d0"), emissiveIntensity: .12 });
  M.chair = toon({ map: tex(256, 256, (g, w, h) => { g.fillStyle = "#d8283b"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(40,120,70,.75)"; for (let x = 0; x < w; x += 128) { g.fillRect(x + 24, 0, 44, h); g.fillRect(0, x + 24, w, 44); } g.fillStyle = "rgba(255,214,90,.8)"; for (let x = 0; x < w; x += 128) { g.fillRect(x + 98, 0, 8, h); g.fillRect(0, x + 98, w, 8); } }, true, [2, 2]) });
  M.cushion = toon("#fff1d2");
  M.rug = toon({ map: rugTex() });
  M.skirt = toon("#e8283b");
  M.trunk = toon("#8a4a24");
  M.advent = toon({ map: adventTex(), emissive: new THREE.Color("#ffffff"), emissiveIntensity: .08 });
  M.wax = toon("#fff6e6");
  M.candleRed = toon("#e8323f");
  M.flame = glowM(2.4, 1.6, .5);
  M.berry = toon("#ff2e45");
  M.pine = toon("#2faa4f");
  M.pineDark = toon("#1f8a45");
}

function logWall(scene, axis, at, from, to, holes) {
  // chunky horizontal logs stacked up the wall, cream chinking between them; holes: [[a0, a1, y0, y1]] left open
  const r = .15, step = .312;
  for (let y = r * .9, i = 0; y < CEIL + .1; y += step, i++) {
    let segs = [[from, to]];
    holes.forEach((h) => { if (y + r > h[2] && y - r < h[3]) { segs = segs.flatMap(([a, b]) => { const o = []; if (h[0] > a) o.push([a, Math.min(b, h[0])]); if (h[1] < b) o.push([Math.max(a, h[1]), b]); return o; }); } });
    segs.forEach(([a, b]) => {
      if (b - a < .02) return;
      const g = new THREE.CylinderGeometry(r, r, b - a, 28, 1);
      g.rotateZ(Math.PI / 2);
      const m = M.log.clone(); m.color = new THREE.Color().setHSL(.058 + rr(-.008, .008), .7, rr(.43, .49));
      const o = mesh(g, [m, M.logEnd, M.logEnd], 0, y, 0, true, true); o.userData.inkCol = "#3b1606";
      if (axis === "x") { o.position.set((a + b) / 2, y, at); } else { o.rotation.y = Math.PI / 2; o.position.set(at, y, (a + b) / 2); }
      scene.add(o);
    });
  }
  const sh = new THREE.Shape(); sh.moveTo(from, 0); sh.lineTo(to, 0); sh.lineTo(to, CEIL); sh.lineTo(from, CEIL); sh.lineTo(from, 0);
  holes.forEach((h) => { const hp = new THREE.Path(); hp.moveTo(h[0], h[2]); hp.lineTo(h[0], h[3]); hp.lineTo(h[1], h[3]); hp.lineTo(h[1], h[2]); hp.lineTo(h[0], h[2]); sh.holes.push(hp); });
  const pl = new THREE.Mesh(axis === "x" ? new THREE.ShapeGeometry(sh) : new THREE.PlaneGeometry(to - from, CEIL), M.chink); pl.userData.ink = 0;
  if (axis === "x") pl.position.set(0, 0, at - .06); else { pl.rotation.y = at < 0 ? Math.PI / 2 : -Math.PI / 2; pl.position.set(at + (at < 0 ? -.06 : .06), CEIL / 2, (from + to) / 2); }
  pl.receiveShadow = true; scene.add(pl);
}

// a string of big round cartoon bulbs along a path (glowing; the bloom in pack.py makes them shine)
const BULBS = [[2.6, .45, .5], [2.4, 1.8, .4], [.5, 1.6, 2.6], [.6, 2.2, .7], [2.2, .7, 2.0]];
function bulbString(add, pts, every, size) {
  const wire = toon("#2c3a2a");
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), L = d.length();
    const c = mesh(new THREE.CylinderGeometry(.006, .006, L, 6), wire, 0, 0, 0, false, false); c.position.copy(a.clone().add(b).multiplyScalar(.5)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); c.userData.ink = 0; add(c);
  }
  for (let i = Math.floor(every / 2), n = 0; i < pts.length; i += every, n++) {
    const p = pts[i], col = BULBS[n % BULBS.length];
    add(mesh(new THREE.CylinderGeometry(size * .45, size * .45, size * .6, 10), toon("#4a5a3a"), p.x, p.y - size * .15, p.z, false, false));
    const bl = mesh(new THREE.SphereGeometry(size, 16, 12).scale(.85, 1.15, .85), glowM(...col), p.x, p.y - size * 1.2, p.z, false, false); add(bl);
  }
}

function room(scene) {
  // floor and rug
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * ROOMX, 9), M.floor); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, 2.5); fl.receiveShadow = true; fl.userData.ink = 0; scene.add(fl);
  const rug = mesh(new THREE.CylinderGeometry(1, 1, .025, 96), [M.rug, M.rug, M.rug], -0.35, .0125, .1, false, true); rug.scale.set(2.05, 1, 1.25); rug.userData.inkCol = "#6b1220"; scene.add(rug);
  // walls
  logWall(scene, "x", WALLZ, -ROOMX, ROOMX, [[WIN.x0 - .06, WIN.x1 + .06, WIN.y0 - .06, WIN.y1 + .06], [FIRE.x - FIRE.w / 2 + .03, FIRE.x + FIRE.w / 2 - .03, -1, CEIL + 1]]);
  logWall(scene, "z", -ROOMX, WALLZ, 5, []);
  logWall(scene, "z", ROOMX, WALLZ, 5, []);
  // ceiling + chunky beams
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(2 * ROOMX, 9), M.ceil); ce.userData.ink = 0;
  ce.rotation.x = Math.PI / 2; ce.position.set(0, CEIL, 2.5); scene.add(ce);
  [-1.35, .4, 2.2].forEach((z) => { const b = mesh(roundBox(2 * ROOMX, .3, .28, .07), M.beam, 0, CEIL - .15, z); b.userData.inkCol = "#2e1206"; scene.add(b); });
  // a swag of big colourful bulbs along the first beam
  const bz = -1.35 + .17, pts = [];
  for (let i = 0; i <= 240; i++) { const t = i / 240, xx = -ROOMX + .2 + t * (2 * ROOMX - .4), sag = Math.abs(Math.sin(t * Math.PI * 5)) * .17; pts.push(new THREE.Vector3(xx, CEIL - .3 - sag, bz)); }
  bulbString((o) => scene.add(o), pts, 10, .04);
  // corner posts
  [-ROOMX + .14, ROOMX - .14].forEach((x) => { const p = mesh(new THREE.CylinderGeometry(.16, .16, CEIL, 24), M.beam, x, CEIL / 2, WALLZ + .12); p.userData.inkCol = "#2e1206"; scene.add(p); });
}

// big puffy snow: a row of overlapping soft lumps
function snowPile(add, x0, x1, y, z, h, d) {
  const n = Math.max(3, Math.round((x1 - x0) / (h * 1.4)));
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, r = h * rr(.85, 1.15); const s = mesh(new THREE.SphereGeometry(1, 20, 14), M.snow, x0 + (x1 - x0) * t, y, z, false, true); s.scale.set(r * 1.3, r, d); s.userData.inkCol = "#5b6ea8"; add(s); }
}
function windowPart(scene) {
  const { x0, x1, y0, y1 } = WIN, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ww = x1 - x0, hh = y1 - y0;
  const out = new THREE.Mesh(new THREE.PlaneGeometry(ww * 3.2, hh * 2.4), M.night); out.position.set(cx, cy + .1, WALLZ - .9); scene.add(out);
  // big puffy snow on the outer sill
  snowPile((o) => scene.add(o), x0 + .04, x1 - .04, y0 + .01, WALLZ - .2, .07, .1);
  // chunky painted frame: sill, head, jambs, cross bars
  const t = .1, d = .32;
  const sill = mesh(roundBox(ww + .4, .1, d + .16, .04), M.frame, cx, y0 - .04, WALLZ + .1); scene.add(sill);
  scene.add(mesh(roundBox(ww + .3, t, d, .035), M.frame, cx, y1 + t / 2, WALLZ));
  [x0 - t / 2, x1 + t / 2].forEach((x) => scene.add(mesh(roundBox(t, hh + .16, d, .035), M.frame, x, cy, WALLZ)));
  scene.add(mesh(roundBox(.06, hh, .07, .025), M.frame, cx, cy, WALLZ - .02));
  scene.add(mesh(roundBox(ww, .06, .07, .025), M.frame, cx, cy + hh * .12, WALLZ - .02));
  // snow on top of the window head and fluffy snow in the panes' bottom corners
  snowPile((o) => scene.add(o), x0 - .1, x1 + .1, y1 + t + .015, WALLZ + .05, .045, .14);
  [[x0 + .02, -1], [cx + .04, -1], [cx - .04, 1], [x1 - .02, 1]].forEach(([x, s]) => { const g = new THREE.CircleGeometry(.11, 20, 0, Math.PI / 2); const o = new THREE.Mesh(g, toon("#ffffff")); o.userData.ink = 0; o.position.set(x, y0 + .005, WALLZ - .045); o.rotation.z = s < 0 ? 0 : Math.PI / 2; o.scale.set(1, .6, 1); scene.add(o); });
  // chunky curtains: big soft folds, tied back with gold
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(.52, hh + .6, 40, 30), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), v = (y + (hh + .6) / 2) / (hh + .6);
      const tb = Math.exp(-Math.pow((v - .36) / .09, 2));
      p.setX(i, x * (1 - .6 * tb) + s * tb * .06); p.setZ(i, Math.sin((x + .26) * 24) * .05 * (1 - tb * .5) + .04 * Math.sin(v * 3) * 0);
    }
    g.computeVertexNormals();
    const c = new THREE.Mesh(g, Object.assign(M.curtain.clone(), { side: THREE.DoubleSide })); c.castShadow = true; c.receiveShadow = true; c.userData.ink = 0;
    c.position.set(s < 0 ? x0 - .12 : x1 + .12, cy + .02, WALLZ + .24); scene.add(c);
    scene.add(mesh(new THREE.TorusGeometry(.055, .022, 12, 24), M.gold, s < 0 ? x0 - .12 + .01 : x1 + .12 - .01, y0 + (hh + .6) * .36 - .3 + .02, WALLZ + .28));
  }
  scene.add(mesh(new THREE.CylinderGeometry(.025, .025, ww + 1, 12).rotateZ(Math.PI / 2), M.gold, cx, y1 + .3, WALLZ + .26));
  for (const s of [-1, 1]) scene.add(mesh(new THREE.SphereGeometry(.05, 16, 12), M.gold, cx + s * (ww / 2 + .5), y1 + .3, WALLZ + .26));
  // a cartoon lantern with a candle on the inner sill
  const lx = cx + .3, ly = y0 + .01, lz = WALLZ + .17;
  scene.add(mesh(new THREE.CylinderGeometry(.045, .045, .12, 18), M.candleRed, lx, ly + .06, lz));
  scene.add(mesh(new THREE.SphereGeometry(.02, 12, 10).scale(1, 1.8, 1), M.flame, lx, ly + .16, lz, false, false));
  // holly on the sill
  for (let i = 0; i < 5; i++) { const lf = mesh(new THREE.SphereGeometry(.05, 12, 8).scale(1, .35, .5), M.pine, cx - .32 + i * .06, ly + .02, lz + rr(-.02, .02)); lf.rotation.y = i % 2 ? .6 : -.6; scene.add(lf); }
  for (let i = 0; i < 4; i++) scene.add(mesh(new THREE.SphereGeometry(.022, 12, 10), M.berry, cx - .29 + i * .06, ly + .045, lz + .03));
}

const ROCKS = [];
function rocks() {
  for (let v = 0; v < 8; v++) {
    const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, ox = rr(0, 50), oy = rr(0, 50);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + .07 * (fbm(x * .9 + ox, y * .9 + oy + z, 2) - .5) * 2;
      // a squarish, pillowy stone: pushed towards a rounded box, flat at the back
      const k = 1.7, q = Math.pow(Math.pow(Math.abs(x), 2 * k) + Math.pow(Math.abs(y), 2 * k) + Math.pow(Math.abs(z), 2 * k), 1 / (2 * k));
      x = x / q * n; y = y / q * n; z = z / q * n; if (z < 0) z *= .4;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); ROCKS.push(g);
  }
}
const STONES = ["#8f93cc", "#7d86c2", "#a497d0", "#7b95c6", "#aaa3d6", "#8b8fc0", "#97a8d4"];
function stoneMat(k) { return toon({ color: shade(STONES[(rnd() * STONES.length) | 0], k) }); }
function fireplace(scene) {
  if (!ROCKS.length) rocks();
  const { x, w, z, ox0, ox1, oy1 } = FIRE, x0 = x - w / 2, x1 = x + w / 2, dep = WALLZ - z;
  const fire = new THREE.Group(); scene.add(fire);
  const add = (o) => { fire.add(o); return o; };
  // the chimney breast's core (the mortar between the stones), built around the firebox opening
  const cz = (z + WALLZ) / 2 - .02, cd = dep - .06;
  const core = (g, x_, y_, z_) => { const o = add(mesh(g, M.mortar, x_, y_, z_)); o.userData.ink = 0; return o; };
  core(new THREE.BoxGeometry(ox0 - x0, CEIL, cd), (x0 + ox0) / 2, CEIL / 2, cz);
  core(new THREE.BoxGeometry(x1 - ox1, CEIL, cd), (x1 + ox1) / 2, CEIL / 2, cz);
  core(new THREE.BoxGeometry(ox1 - ox0, CEIL - oy1, cd), (ox0 + ox1) / 2, oy1 + (CEIL - oy1) / 2, cz);
  // big pillowy stones in rough courses on the front face, around the opening
  const mats = []; for (let i = 0; i < 10; i++) mats.push(stoneMat(1));
  const stone = (sw, sh, sd, cx, cy, cz_, rot) => { const o = mesh(ROCKS[(rnd() * ROCKS.length) | 0], mats[(rnd() * mats.length) | 0], cx, cy, cz_); o.scale.set(sw / 2, sh / 2, sd / 2); o.rotation.z = rot; o.userData.inkCol = "#2a2244"; return add(o); };
  let y = 0.0;
  while (y < CEIL) {
    const rh = rr(.17, .24); let xx = x0 - rr(0, .1);
    while (xx < x1) {
      let sw = rr(.2, .38); if (xx + sw > x1 + .02) sw = x1 + .02 - xx; if (sw < .08) break;
      const cx = xx + sw / 2, cy = y + rh / 2 + rr(-.01, .01);
      const inOpen = cx > ox0 - .06 && cx < ox1 + .06 && cy < oy1 + .06;
      if (!inOpen) stone(sw - .035, rh - .035, rr(.11, .14), cx, cy, z + .04 + rr(-.01, .012), rr(-.08, .08));
      xx += sw;
    }
    y += rh;
  }
  // stones down the sides of the breast
  for (const sx of [x0, x1]) { let yy = 0; while (yy < CEIL) { const rh = rr(.17, .24); for (let zz = WALLZ + .04; zz < z - .02; zz += .22) stone(.12, rh - .035, Math.min(.22, z - zz) - .02, sx + (sx < x ? -.015 : .015), yy + rh / 2, zz + .1, rr(-.05, .05)); yy += rh; } }
  // the firebox: painted plum-dark walls lit orange by the fire, and a chunky stone arch over it
  const fd = .42, fw = ox1 - ox0, fcx = (ox0 + ox1) / 2;
  const fbBack = new THREE.MeshBasicMaterial({ map: fireboxTex("back") }), fbSide = new THREE.MeshBasicMaterial({ map: fireboxTex("side") }), fbFloor = new THREE.MeshBasicMaterial({ map: fireboxTex("floor") });
  add(mesh(new THREE.PlaneGeometry(fw, oy1), fbBack, fcx, oy1 / 2, z - fd + .02, false, false));
  for (const s of [-1, 1]) { const pl = mesh(new THREE.PlaneGeometry(fd, oy1), fbSide, fcx + s * (fw / 2 - .012), oy1 / 2, z - fd / 2 + .04, false, false); pl.rotation.y = -s * Math.PI / 2; add(pl); }
  add(mesh(new THREE.PlaneGeometry(fw, fd).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#1e0f18" }), fcx, oy1 - .005, z - fd / 2 + .04, false, false));
  add(mesh(new THREE.PlaneGeometry(fw, fd).rotateX(-Math.PI / 2), fbFloor, fcx, .012, z - fd / 2 + .04, false, false));
  const arch = add(mesh(roundBox(fw + .3, .17, .18, .06), stoneMat(1.05), fcx, oy1 + .085, z + .06)); arch.userData.inkCol = "#2a2244";
  // the hearth: a thick rounded slab
  const hs = add(mesh(roundBox(w + .26, .1, .6, .045), toon("#6c6c9c"), x, .05, z + .27)); hs.userData.inkCol = "#2a2244";
  // chunky logs in the fire, bright cut ends, glowing embers
  const logR = (L, r) => new THREE.CylinderGeometry(r, r, L, 20).rotateZ(Math.PI / 2);
  const cutHot = toon({ map: ringsTex("#ffb347", "#ff7a1c", "#5a2a14"), emissive: new THREE.Color("#ff8a2c"), emissiveIntensity: .5 });
  const barkHot = toon({ map: M.logMap, color: "#7a3a1e", emissive: new THREE.Color("#ff5a1c"), emissiveIntensity: .35 });
  add(mesh(logR(.56, .07), [barkHot, cutHot, cutHot], fcx, .1, z - .27).rotateY(.12));
  add(mesh(logR(.52, .065), [barkHot, cutHot, cutHot], fcx + .02, .1, z - .12).rotateY(-.08));
  add(mesh(logR(.48, .06), [barkHot, cutHot, cutHot], fcx - .01, .2, z - .2).rotateY(.42).rotateX(.5));
  for (let i = 0; i < 16; i++) add(mesh(new THREE.SphereGeometry(rr(.018, .034), 10, 8), M.ember, fcx + rr(-.22, .22), .045 + rr(0, .03), z - rr(.08, .34), false, false));
  // the mantel: a thick, rounded plank on two chunky brackets
  const mt = add(mesh(roundBox(w + .4, .17, .3, .06), M.mantel, x, 1.09, z + .13)); mt.userData.inkCol = "#2e1206";
  for (const s of [-1, 1]) { const c = add(mesh(roundBox(.11, .2, .2, .04), M.mantel, x + s * (w / 2 - .02), .93, z + .08)); c.userData.inkCol = "#2e1206"; }
  // a chunky pine garland with big bulbs along the mantel's front
  const gn = 26;
  for (let i = 0; i < gn; i++) { const t = i / (gn - 1), gx = x0 - .12 + t * (w + .24), gy = 1.07 - Math.sin(t * Math.PI * 3) ** 2 * .055;
    const pf = add(mesh(new THREE.IcosahedronGeometry(.055, 1), i % 2 ? M.pine : M.pineDark, gx, gy, z + .29)); pf.scale.set(1.25, 1, .9); pf.rotation.set(rr(0, 3), rr(0, 3), rr(0, 3)); pf.userData.inkCol = "#0d3a1c"; }
  for (let i = 0; i < 9; i++) { const t = (i + .5) / 9, gx = x0 - .08 + t * (w + .16), gy = 1.07 - Math.sin(t * Math.PI * 3) ** 2 * .055 - .035; add(mesh(new THREE.SphereGeometry(.024, 14, 10).scale(.85, 1.15, .85), glowM(...BULBS[i % BULBS.length]), gx, gy, z + .35, false, false)); }
  // the candy-striped snake garland lying along the mantel top (head at the right end, looking at you)
  snakeGarland(add, x0 + .05, x1 - .05, 1.19, z + .17);
  // two chunky candles on the mantel ends
  for (const s of [-1, 1]) { const cx = x + s * (w / 2 - .02); add(mesh(new THREE.CylinderGeometry(.045, .045, .22, 18), M.candleRed, cx, 1.175 + .11, z + .08)); add(mesh(new THREE.SphereGeometry(.02, 12, 10).scale(1, 1.9, 1), M.flame, cx, 1.175 + .255, z + .08, false, false)); add(mesh(new THREE.CylinderGeometry(.075, .085, .03, 22), M.gold, cx, 1.19, z + .08)); }
  parts.fire.push(fire);
  // stockings hang from the mantel (between the brackets, just above the opening)
  const stock = (sx, mat, ang) => {
    const s = new THREE.Shape(); s.moveTo(-.075, 0); s.lineTo(.075, 0); s.lineTo(.08, -.19); s.quadraticCurveTo(.085, -.26, .16, -.28); s.quadraticCurveTo(.24, -.3, .23, -.36); s.quadraticCurveTo(.22, -.415, .1, -.41); s.lineTo(-.02, -.4); s.quadraticCurveTo(-.095, -.39, -.088, -.3); s.lineTo(-.075, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .035, bevelSize: .025, bevelSegments: 5, curveSegments: 12 });
    g.computeVertexNormals();
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 5);
    const grp = new THREE.Group(); const body = mesh(g, mat, 0, 0, -.025); body.userData.inkCol = "#4a0a14"; grp.add(body);
    const cuff = mesh(pillow(.23, .11, .15, .05), M.fur, 0, -.03, .012); cuff.userData.inkCol = "#6a5a7a"; grp.add(cuff);
    const hook = mesh(new THREE.TorusGeometry(.02, .008, 8, 16), M.gold, 0, .045, 0); grp.add(hook);
    grp.position.set(sx, .945, z + .22); grp.rotation.z = ang; grp.scale.setScalar(.86); fire.add(grp); parts.stock.push(grp);
  };
  stock(x - .53, M.stockBody, .03); stock(x - .18, M.stockBody, -.02); stock(x + .18, M.stockBody, .02); stock(x + .53, M.stockBody, -.03);
  // a poker and a stack of chunky firewood beside the hearth (decoration only)
  scene.add(mesh(new THREE.CylinderGeometry(.018, .018, .62, 10), M.iron, x0 - .2, .33, z + .22));
  scene.add(mesh(new THREE.SphereGeometry(.045, 14, 10), M.gold, x0 - .2, .66, z + .22));
  const bk = new THREE.Group(); bk.position.set(x1 + .45, 0, z + .5); bk.rotation.y = -.35; scene.add(bk);
  [[-.15, .09], [0, .09], [.15, .09], [-.075, .24], [.075, .24], [0, .39]].forEach(([dx, dy]) => { const lg = mesh(new THREE.CylinderGeometry(.08, .08, .55, 22).rotateX(Math.PI / 2), [M.bark, M.logEnd, M.logEnd], dx, dy, rr(-.03, .03)); lg.userData.inkCol = "#2e1206"; bk.add(lg); });
}
// the snake garland: a tube winding along a gentle wave, striped red and white like a candy cane, with a friendly head
function snakeGarland(add, xa, xb, y, z) {
  const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new THREE.Vector3(xa + (xb - xa) * t, y + Math.abs(Math.sin(t * Math.PI * 2)) * .03, z + Math.sin(t * Math.PI * 2.5) * .03)); }
  const curve = new THREE.CatmullRomCurve3(pts), L = 240;
  const g = new THREE.TubeGeometry(curve, L, .045, 16, false), p = g.attributes.position;
  // taper the tail
  for (let i = 0; i <= L; i++) { const t = i / L, k = Math.min(1, .35 + t * 3.5), c = curve.getPointAt(t); for (let j = 0; j <= 16; j++) { const q = i * 17 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * k, c.y + (p.getY(q) - c.y) * k, c.z + (p.getZ(q) - c.z) * k); } }
  g.computeVertexNormals();
  const stripes = tex(512, 64, (q, w, h) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, w, h); q.fillStyle = "#e8283b"; for (let x = -64; x < w + 64; x += 32) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x + 16, 0); q.lineTo(x + 16 + 14, h); q.lineTo(x + 14, h); q.fill(); } }, true, [1.4, 1]);
  const body = mesh(g, toon({ map: stripes }), 0, 0, 0); body.userData.inkCol = "#4a0a14"; add(body);
  const end = curve.getPointAt(1);
  const head = mesh(new THREE.SphereGeometry(.07, 24, 18).scale(1.3, .85, 1), toon("#e8283b"), end.x + .06, y + .02, end.z + .02); head.userData.inkCol = "#4a0a14"; add(head);
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(.024, 14, 10), toon("#ffffff"), end.x + .08 + s * .03, y + .062, end.z + .06); e.userData.inkCol = "#1b0c10"; add(e); add(mesh(new THREE.SphereGeometry(.012, 10, 8), toon("#111111"), end.x + .08 + s * .03, y + .065, end.z + .081, false, false)).userData.ink = 0; }
  const tg = mesh(new THREE.BoxGeometry(.006, .004, .05), toon("#ff6f9a"), end.x + .07, y - .005, end.z + .08, false, false); tg.userData.ink = 0; add(tg);
}

function adventBoard(scene) {
  const g = new THREE.Group(), w = .9, h = .78, cx = FIRE.x, cy = 1.9, z = FIRE.z + .16;
  const fr = mesh(roundBox(w + .14, h + .14, .07, .05), M.mantel, 0, 0, -.015); fr.userData.inkCol = "#2e1206"; g.add(fr);
  const f = mesh(new THREE.PlaneGeometry(w, h), M.advent, 0, 0, .025); f.userData.ink = 0; g.add(f);
  // a big red bow on top
  const bowM = toon("#e8283b");
  for (const s of [-1, 1]) { const l = mesh(new THREE.TorusGeometry(.07, .03, 14, 28), bowM, s * .075, h / 2 + .14, .05); l.scale.set(1, .75, .7); l.rotation.z = s * .25; g.add(l); }
  g.add(mesh(new THREE.SphereGeometry(.04, 16, 12), bowM, 0, h / 2 + .14, .07));
  for (const s of [-1, 1]) { const t = mesh(roundBox(.045, .16, .02, .008), bowM, s * .05, h / 2 + .06, .07); t.rotation.z = s * .35; g.add(t); }
  g.add(mesh(new THREE.CylinderGeometry(.006, .006, .4, 6), M.iron, 0, h / 2 + .26, -.01, false, false));
  g.position.set(cx, cy, z); g.rotation.z = -.008; scene.add(g); parts.advent.push(g);
}

function armchair(scene) {
  const g = new THREE.Group();
  g.add(mesh(pillow(.9, .24, .84, .09), M.chair, 0, .34, 0));               // seat base
  g.add(mesh(pillow(.72, .15, .7, .07), M.chair, 0, .51, .04));             // cushion
  g.add(mesh(pillow(.9, .72, .22, .1), M.chair, 0, .78, -.33));             // back
  for (const s of [-1, 1]) { g.add(mesh(pillow(.2, .38, .84, .09), M.chair, s * .43, .56, 0)); g.add(mesh(new THREE.CylinderGeometry(.11, .11, .84, 24).rotateX(Math.PI / 2), M.chair, s * .43, .75, 0)); }
  for (const s of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(new THREE.CylinderGeometry(.04, .03, .24, 12), M.mantel, s[0] * .36, .12, s[1] * .32));
  const cu = mesh(pillow(.4, .36, .14, .07), M.cushion, -.12, .76, -.2); cu.rotation.set(-.25, .2, .12); g.add(cu);
  g.position.set(-2.3, 0, .62); g.rotation.y = .7; scene.add(g);
  // side table with a chunky lantern
  const t = new THREE.Group();
  t.add(mesh(new THREE.CylinderGeometry(.25, .25, .06, 32), M.mantel, 0, .58, 0));
  t.add(mesh(new THREE.CylinderGeometry(.04, .055, .56, 14), M.mantel, 0, .29, 0));
  t.add(mesh(new THREE.CylinderGeometry(.18, .21, .04, 24), M.mantel, 0, .02, 0));
  t.add(mesh(new THREE.CylinderGeometry(.08, .08, .02, 4).rotateY(Math.PI / 4), M.iron, 0, .62, 0));
  const lg = mesh(new THREE.BoxGeometry(.11, .17, .11), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, .55) }), 0, .72, 0, false, false); t.add(lg);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) t.add(mesh(new THREE.BoxGeometry(.018, .19, .018), M.iron, dx * .057, .72, dz * .057));
  t.add(mesh(new THREE.ConeGeometry(.1, .07, 4).rotateY(Math.PI / 4), M.iron, 0, .84, 0));
  t.add(mesh(new THREE.TorusGeometry(.03, .009, 8, 14), M.iron, 0, .89, 0));
  t.position.set(-1.88, 0, -.95); scene.add(t);
}

function plush(scene) {
  const g = new THREE.Group();
  // a cuddly snake plush curled up on the floor in front of the hearth: a green coil with a yellow belly line, big eyes and a little Santa hat
  const coil = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 3.2, r = .2 - t * .09; coil.push(new THREE.Vector3(Math.cos(a) * r, .06 + t * .12, Math.sin(a) * r * .8 + .05)); }
  const cc = new THREE.CatmullRomCurve3(coil), tg = new THREE.TubeGeometry(cc, 200, .055, 16, false);
  const sk = tex(256, 64, (q, w, h) => { q.fillStyle = "#4cc96a"; q.fillRect(0, 0, w, h); q.fillStyle = "#ffd84a"; for (let x = 0; x < w; x += 32) { q.beginPath(); q.arc(x + 16, h / 2, 9, 0, 7); q.fill(); } q.fillStyle = "#2f9e4f"; for (let x = 0; x < w; x += 32) { q.beginPath(); q.arc(x, 8, 7, 0, 7); q.fill(); q.beginPath(); q.arc(x, h - 8, 7, 0, 7); q.fill(); } }, true, [2.2, 1]);
  const body = mesh(tg, toon({ map: sk }), 0, 0, 0); body.userData.inkCol = "#0d3a1c"; g.add(body);
  const hp = cc.getPointAt(1), hd = new THREE.Group(); hd.position.set(hp.x, hp.y + .04, hp.z + .04); g.add(hd);
  const head = mesh(new THREE.SphereGeometry(.085, 24, 18).scale(1.1, .85, 1.15), toon("#4cc96a"), 0, 0, 0); head.userData.inkCol = "#0d3a1c"; hd.add(head);
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(.03, 16, 12), toon("#ffffff"), s * .04, .03, .06); e.userData.inkCol = "#0d1a10"; hd.add(e); const pu = mesh(new THREE.SphereGeometry(.016, 12, 10), toon("#111"), s * .04, .032, .086, false, false); pu.userData.ink = 0; hd.add(pu); }
  const hat = mesh(new THREE.ConeGeometry(.06, .13, 20), toon("#e8283b"), .01, .1, -.01); hat.rotation.z = -.4; hd.add(hat);
  hd.add(mesh(new THREE.TorusGeometry(.055, .018, 10, 24).rotateX(Math.PI / 2), M.fur, 0, .06, 0));
  hd.add(mesh(new THREE.SphereGeometry(.025, 12, 10), M.fur, .06, .15, -.01));
  hd.rotation.y = -.25;
  g.position.set(1.72, 0, -.22); g.rotation.y = -.45; g.scale.setScalar(1.3); scene.add(g);
}

/* ---------------- the tree: puffy tiers with scalloped, rolled edges ---------------- */
const TREE_SPOTS = [];
function tierGeo(yTop, yBot, rTop, rBot, lobes, ph) {
  const NA = 128, NS = 26, pos = [], col = [], idx = [], uv = [];
  const cIn = new THREE.Color("#0f6a34"), cOut = new THREE.Color("#22a64a"), cTip = new THREE.Color("#5fd36a"), tmp = new THREE.Color();
  for (let i = 0; i <= NS; i++) {
    const s = i / NS;
    for (let j = 0; j <= NA; j++) {
      const a = j / NA * Math.PI * 2, lob = .5 + .5 * Math.cos(lobes * a + ph);
      // the profile: a puffy cone that rolls under at its rim (s > .85)
      const sp = Math.min(s, .86) / .86, roll = Math.max(0, (s - .86) / .14);
      let r = rTop + (rBot - rTop) * Math.pow(sp, .85) * (1 + .1 * Math.pow(sp, 3) * lob), yy = yTop + (yBot - yTop) * sp - .05 * Math.pow(sp, 3) * lob;
      if (roll > 0) { const ang = roll * Math.PI * .75; const rad = .055; r += Math.sin(ang) * rad * .6 - (1 - Math.cos(ang)) * rad * .2; yy -= Math.sin(ang) * rad * .2 + (1 - Math.cos(ang)) * rad * .9; r -= roll * roll * rad * .8; }
      pos.push(Math.sin(a) * r, yy, Math.cos(a) * r); uv.push(j / NA, s);
      tmp.copy(cIn).lerp(cOut, Math.min(1, sp * 1.2)); if (sp > .8) tmp.lerp(cTip, (sp - .8) / .2 * .55 * lob);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function tree(scene) {
  const g = new THREE.Group(); g.position.set(TREE.x, 0, TREE.z); scene.add(g); parts.tree.push(g);
  const { y0, yt, R } = TREE, Ht = yt - y0;
  const env = (y) => { const t = (y - y0) / Ht; return R * Math.pow(Math.max(0, 1 - t), .9) + .03; };
  const trunk = mesh(new THREE.CylinderGeometry(.09, .12, .5, 16), M.trunk, 0, .3, 0); trunk.userData.inkCol = "#2e1206"; g.add(trunk);
  // the tree skirt (red with a big fluffy white rim) and a chunky wooden pot
  const sk = mesh(new THREE.CylinderGeometry(.92, .98, .035, 64), M.skirt, 0, .018, 0, false, true); sk.userData.inkCol = "#5a0a16"; g.add(sk);
  const rim = mesh(new THREE.TorusGeometry(.97, .045, 14, 96).rotateX(Math.PI / 2), M.fur, 0, .04, 0, false, true); rim.userData.inkCol = "#6a5a7a"; g.add(rim);
  const pot = mesh(new THREE.CylinderGeometry(.2, .16, .2, 24), toon("#e8283b"), 0, .1, 0); pot.userData.inkCol = "#5a0a16"; g.add(pot);
  g.add(mesh(new THREE.TorusGeometry(.19, .022, 10, 32).rotateX(Math.PI / 2), M.gold, 0, .17, 0));
  const leafTex = tex(512, 256, (q, w, h) => {
    q.fillStyle = "#ffffff"; q.fillRect(0, 0, w, h); const R = lrand(321); q.lineCap = "round";
    for (let i = 0; i < 420; i++) { const x = R(0, w), y = R(0, h), L = R(10, 22); q.strokeStyle = i % 3 ? "rgba(20,70,30,.28)" : "rgba(255,255,220,.35)"; q.lineWidth = R(3, 5);
      q.beginPath(); q.moveTo(x - L * .35, y - L * .5); q.lineTo(x, y); q.lineTo(x + L * .35, y - L * .5); q.stroke(); }
  }, true, [6, 1]);
  const leaf = toon({ color: "#ffffff", vertexColors: true, map: leafTex });
  // tiers from the top down, each tucked under the one above
  const TIERS = 6;
  const bots = []; for (let i = 0; i < TIERS; i++) bots.push(y0 + Ht * (1 - Math.pow((i + 1) / TIERS, .82)) );
  bots[TIERS - 1] = y0 + .02;
  let yTop = yt;
  for (let i = 0; i < TIERS; i++) {
    const yb = bots[i], rB = env(yb) * 1.02, yT = i === 0 ? yt : yTop, rT = i === 0 ? .02 : env(yT) * .38, lobes = 7 + i * 2, ph = i * 1.3;
    const m = mesh(tierGeo(yT, yb, rT, rB, lobes, ph), leaf, 0, 0, 0); m.userData.inkCol = "#0b3d1c"; m.userData.ink = 1.15; g.add(m);
    // spots for decorations and lights: on the rim's lobes (u = 1) and part way up the tier (u = .6), facing out
    for (let j = 0; j < lobes; j++) {
      const a = (j * Math.PI * 2 - ph) / lobes;
      for (const u of [1, .62]) {
        const sp = u === 1 ? .82 : .5, r = rT + (rB - rT) * Math.pow(sp, .85) * (1 + .1 * Math.pow(sp, 3)), yy = yT + (yb - yT) * sp - .05 * Math.pow(sp, 3);
        const p = new THREE.Vector3(Math.sin(a) * r * 1.02 + TREE.x, yy - .02, Math.cos(a) * r * 1.02 + TREE.z);
        TREE_SPOTS.push({ p, a, u, t: (yy - y0) / Ht });
      }
      // and between the lobes, half way up
      const a2 = a + Math.PI / lobes, sp = .7, r2 = rT + (rB - rT) * Math.pow(sp, .85), y2 = yT + (yb - yT) * sp;
      TREE_SPOTS.push({ p: new THREE.Vector3(Math.sin(a2) * r2 * 1.02 + TREE.x, y2, Math.cos(a2) * r2 * 1.02 + TREE.z), a: a2, u: .8, t: (y2 - y0) / Ht });
    }
    yTop = yb + (i === 0 ? .32 : .26) * (yTop - yb) + .02;   // the next tier starts tucked up inside this one
    yTop = Math.min(yb + .42, yTop + .0);
  }
  console.log("tree spots", TREE_SPOTS.length);
}

/* ---------------- the presents (rendered one by one, apart from the room) ---------------- */
const PAPERS = [
  ["plain", "#ff3d55", "#ff3d55", "#ffd23f"], ["stripes", "#ffffff", "#ff3d55", "#2fbf71"], ["dots", "#2fbf71", "#ffffff", "#ff3d55"],
  ["stars", "#4a5cff", "#ffe066", "#ffe066"], ["dots", "#ff6fae", "#ffffff", "#7a3cff"], ["check", "#ff3d55", "#ff8a9a", "#ffffff"],
  ["plain", "#ffc93c", "#ffc93c", "#ff3d55"], ["snow", "#3fa9ff", "#ffffff", "#ffffff"], ["zig", "#9b5cff", "#ffd23f", "#ffd23f"],
  ["stripes", "#2fc4a0", "#ffffff", "#ff6fae"], ["plain", "#ff8a3c", "#ff8a3c", "#ffffff"], ["dots", "#e8283b", "#ffd23f", "#2fbf71"]
];
// [angle from the front (deg), distance from the tree's middle, width, depth, height, paper]: a pile hugging the tree
// skirt in two rows, today's present (the "hero") out in front
const SLOTS = [[4, 1.36, .4, .36, .3, 0, "hero"]];
[[-104, .95], [-84, .97], [-64, .94], [-44, .96], [-24, .95], [-3, .92], [20, .95], [41, .96], [61, .94], [81, .97], [101, .95],
 [-92, 1.3], [-72, 1.32], [-52, 1.3], [-32, 1.3], [-14, 1.33], [24, 1.32], [44, 1.3], [64, 1.31], [83, 1.3], [101, 1.33],
 [-124, 1.08], [124, 1.1]].forEach(([a, d], i) => { SLOTS.push([a, d, rr(.17, .26), rr(.16, .23), rr(.12, .25), (i * 5 + 1) % PAPERS.length]); });
function bowMesh(col, s) {
  const g = new THREE.Group(), m = toon(col);
  // two big puffy loops leaning back and out (seen from the front they read as a bow, not as rings), two tails, a knot
  for (const k of [-1, 1]) {
    const lp = new THREE.Group(); lp.position.set(k * .012 * s, .018 * s, 0); lp.rotation.set(-.55, k * .35, k * .75); g.add(lp);
    const l = mesh(new THREE.TorusGeometry(.04 * s, .02 * s, 14, 28), m, k * .04 * s, 0, 0); l.scale.set(1.15, .95, .55); lp.add(l);
  }
  for (const k of [-1, 1]) { const tl = mesh(roundBox(.034 * s, .01 * s + .002, .1 * s, .004), m, k * .026 * s, .004, .042 * s); tl.rotation.y = k * .5; g.add(tl); }
  g.add(mesh(new THREE.SphereGeometry(.03 * s, 16, 12).scale(1.15, .85, 1), m, 0, .024 * s, .004 * s));
  return g;
}
function giftMesh(slot, opened) {
  const [ang, , w, d, h, pi] = slot, P = PAPERS[pi];
  const paper = toon({ map: wrapTex(P[0], P[1], P[2]) });
  const ribM = toon(P[3]);
  const ink = P[1] === "#ffffff" ? "#5a1a24" : shade(P[1], .25).lerp(new THREE.Color("#1d0d06"), .4).getStyle();
  const g = new THREE.Group();
  const lidH = Math.min(.07, h * .28), r = Math.min(.03, w * .12);
  const inkOf = (o, c) => { o.userData.inkCol = c; return o; };
  if (!opened) {
    g.add(inkOf(mesh(pillow(w, h - lidH * .6, d, r), paper, 0, (h - lidH * .6) / 2, 0), ink));
    g.add(inkOf(mesh(pillow(w + .024, lidH, d + .024, Math.min(r, lidH * .45)), paper, 0, h - lidH / 2, 0), ink));
    const rw = Math.max(.035, w * .16);
    g.add(inkOf(mesh(pillow(w + .03, h + .004, rw, .012), ribM, 0, h / 2, 0), ink));
    g.add(inkOf(mesh(pillow(rw, h + .004, d + .03, .012), ribM, 0, h / 2, 0), ink));
    const b = bowMesh(P[3], .7 + w * 1.6); b.position.set(0, h + .002, 0); b.traverse((o) => { if (o.isMesh) o.userData.inkCol = ink; }); g.add(b);
  } else {
    // an open box: the base (open at the top, tissue paper inside), the lid on the floor beside it
    const bh = h - lidH * .6, inner = toon({ color: shade(P[1], .6), emissive: new THREE.Color("#ffb050"), emissiveIntensity: .15 }), t = .014;
    const box = new THREE.Group(); g.add(box);
    box.add(inkOf(mesh(new THREE.BoxGeometry(w, t, d), paper, 0, t / 2, 0), ink));
    for (const s of [-1, 1]) {
      box.add(inkOf(mesh(new THREE.BoxGeometry(t, bh, d), [paper, paper, paper, paper, paper, paper].map((m, i) => (i === (s < 0 ? 1 : 0) ? inner : m)), s * (w / 2 - t / 2), bh / 2, 0), ink));
      box.add(inkOf(mesh(new THREE.BoxGeometry(w, bh, t), [paper, paper, paper, paper, paper, paper].map((m, i) => (i === (s < 0 ? 4 : 5) ? inner : m)), 0, bh / 2, s * (d / 2 - t / 2)), ink));
    }
    box.add(inkOf(mesh(new THREE.BoxGeometry(Math.max(.035, w * .16), bh + .002, d + .006), ribM, 0, bh / 2, 0), ink));
    // tissue paper puffing out
    const tis = toon({ color: "#fff6e4", emissive: new THREE.Color("#ffcf7a"), emissiveIntensity: .25 });
    for (let k = 0; k < 6; k++) { const tp = mesh(new THREE.IcosahedronGeometry(rr(.04, .06), 1), tis, rr(-w * .26, w * .26), bh - .01 + rr(0, .02), rr(-d * .26, d * .26)); tp.scale.set(rr(1, 1.5), rr(.55, .9), rr(1, 1.4)); tp.rotation.set(rr(-.6, .6), rr(0, 3), rr(-.6, .6)); tp.userData.inkCol = "#8a6a4a"; box.add(tp); }
    const lid = new THREE.Group();
    lid.add(inkOf(mesh(pillow(w + .024, lidH, d + .024, Math.min(r, lidH * .45)), paper, 0, 0, 0), ink));
    lid.add(inkOf(mesh(pillow(w + .03, lidH + .004, Math.max(.035, w * .16), .012), ribM, 0, 0, 0), ink));
    lid.position.set(w * .5 + (w + .024) * .42, lidH / 2, d * .25); lid.rotation.set(0, .55, 0);
    g.add(lid);
    const b = bowMesh(P[3], .66 + w * 1.4); b.position.set(w * .5 + (w + .024) * .42, lidH, d * .25); b.rotation.set(0, .55, 0); b.traverse((o) => { if (o.isMesh) o.userData.inkCol = ink; }); g.add(b);
  }
  const a = ang * Math.PI / 180;
  g.position.set(TREE.x + Math.sin(a) * slot[1], 0, TREE.z + Math.cos(a) * slot[1]);
  g.rotation.y = ((pi * 37) % 50 - 25) * Math.PI / 180;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  addInk(g);
  return g;
}

/* ---------------- lights, camera ---------------- */
function lights(scene, giftsOnly) {
  scene.add(new THREE.HemisphereLight(0xffd8b8, 0x6a3a6a, .5));
  const key = new THREE.DirectionalLight(0xffe2c0, 1.35); key.position.set(-1.2, 5.5, 4.5); key.target.position.set(.2, 0, -1.2);
  key.castShadow = !giftsOnly; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 5; key.shadow.blurSamples = 16; key.shadow.bias = -.0008; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 16 }); scene.add(key); scene.add(key.target);
  const fire = new THREE.PointLight(0xff8a3c, 3.2, 0, 2); fire.position.set(FIRE.x, .45, FIRE.z + .35); scene.add(fire);
  const glowF = new THREE.PointLight(0xffa860, 1.2, 0, 2); glowF.position.set(FIRE.x - .3, .35, FIRE.z + 1.2); scene.add(glowF);
  const tl = new THREE.PointLight(0xffd090, 1.4, 0, 2); tl.position.set(TREE.x + .2, 1.3, TREE.z + 1.4); scene.add(tl);
  const lamp = new THREE.PointLight(0xffc070, 1.1, 0, 2); lamp.position.set(-1.88, .75, -.95); scene.add(lamp);
  const moon = new THREE.PointLight(0x9fb8ff, 1.5, 0, 2); moon.position.set((WIN.x0 + WIN.x1) / 2, 1.6, WALLZ + .6); scene.add(moon);
  if (giftsOnly) { const top = new THREE.DirectionalLight(0xffffff, .01); top.position.set(TREE.x + .4, 6, TREE.z + 2.4); top.target.position.set(TREE.x, 0, TREE.z + .6); top.castShadow = true; top.shadow.mapSize.set(2048, 2048); top.shadow.radius = 9; top.shadow.blurSamples = 16; Object.assign(top.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 12 }); scene.add(top); scene.add(top.target); }
}
function camera() {
  const cam = new THREE.PerspectiveCamera(40, W / H, .05, 40);
  cam.position.set(.12, 1.42, 4.55); cam.lookAt(.12, 1.24, -1.0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return cam;
}
function proj(cam, v) { const p = v.clone().project(cam); return [+((p.x + 1) / 2 * W).toFixed(1), +((1 - p.y) / 2 * H).toFixed(1), p.z]; }

/* ---------------- render everything ---------------- */
window.cabinRender = async function (opt) {
  opt = opt || {}; const SC = opt.scale || 2;
  materials();
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  renderer.setPixelRatio(1); renderer.setSize(W * SC, H * SC, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = opt.exposure || 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#3a1c10");
  room(scene); windowPart(scene); fireplace(scene); adventBoard(scene); armchair(scene); plush(scene); tree(scene); lights(scene);
  addInk(scene);
  const cam = camera();
  const out = {};
  const shot = () => renderer.domElement.toDataURL("image/png");
  renderer.render(scene, cam); out.room = shot();
  if (opt.only === "room") return out;
  // variants of parts of the room (only their own corner is kept): the window by day, the other two stocking kinds
  out.variants = {};
  const nightMap = M.night.map; M.night.map = dayTex(); M.night.needsUpdate = true; renderer.render(scene, cam); out.variants.day = shot(); M.night.map = nightMap; M.night.needsUpdate = true;
  for (const [k, t] of [["stock-knit", M.knitTex], ["stock-flake", M.flakeTex]]) { M.stockBody.map = t; M.stockBody.needsUpdate = true; renderer.render(scene, cam); out.variants[k] = shot(); }
  M.stockBody.map = M.feltTex; M.stockBody.needsUpdate = true;
  // masks: the object white, everything else black (for the hover glows and the touch areas); the ink lines count as
  // part of their object
  const black = new THREE.MeshBasicMaterial({ color: 0 }), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const inkW = inkMat(new THREE.Color(1, 1, 1), 1.15), inkB = inkMat(new THREE.Color(0, 0, 0), 1.15);
  const saved = new Map(); scene.traverse((o) => { if (o.isMesh) saved.set(o, o.material); });
  const bg = scene.background; scene.background = new THREE.Color(0);
  out.masks = {};
  for (const k of ["tree", "fire", "advent"]) {
    const mine = new Set(); parts[k].forEach((g) => g.traverse((o) => { if (o.isMesh) mine.add(o); }));
    scene.traverse((o) => { if (o.isMesh) o.material = o.userData.isInk ? (mine.has(o) ? inkW : inkB) : mine.has(o) ? white : black; });
    renderer.shadowMap.enabled = false; renderer.render(scene, cam); out.masks[k] = shot();
  }
  saved.forEach((m, o) => { o.material = m; }); scene.background = bg; renderer.shadowMap.enabled = true; renderer.shadowMap.needsUpdate = true;
  // the presents, one at a time, wrapped and opened, each with its own shadow on an invisible floor
  const gs = new THREE.Scene();
  lights(gs, true);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .42, color: 0x3a1020 })); catcher.rotation.x = -Math.PI / 2; catcher.receiveShadow = true; gs.add(catcher);
  renderer.setClearColor(0, 0);
  out.gifts = [];
  for (let i = 0; i < SLOTS.length; i++) {
    for (const opened of [false, true]) {
      const gm = giftMesh(SLOTS[i], opened); gs.add(gm); renderer.render(gs, cam); out.gifts.push({ slot: i, opened, png: shot() }); gs.remove(gm);
    }
  }
  // where everything is, in the picture's 1600 x 1000 units
  const v = (x, y, z) => proj(cam, new THREE.Vector3(x, y, z));
  const toCam = (p) => cam.position.clone().sub(p).normalize();
  const spots = TREE_SPOTS.filter((s) => { const n = new THREE.Vector3(Math.sin(s.a), 0, Math.cos(s.a)); return n.dot(toCam(s.p)) > .45 && s.u > .5; })
    .map((s) => { const q = proj(cam, s.p); return [q[0], q[1], +s.t.toFixed(3)]; });
  const garland = [];
  for (let k = 0; k < 4; k++) {
    const ya = TREE.y0 + (TREE.yt - TREE.y0) * (.8 - k * .19), yb = ya - .2, pts = [];
    for (let s = 0; s <= 40; s++) { const u = s / 40, a = (-80 + 160 * u) * Math.PI / 180, y = ya + (yb - ya) * u - Math.sin(u * Math.PI) * .07; const t = (y - TREE.y0) / (TREE.yt - TREE.y0); const r = TREE.R * Math.pow(Math.max(0, 1 - t), .92) + .04 + .06;
      pts.push(proj(cam, new THREE.Vector3(TREE.x + Math.sin(a) * r * .97, y, TREE.z + Math.cos(a) * r * .97))); }
    garland.push("M" + pts.map((p) => p[0] + " " + p[1]).join("L"));
  }
  const base = v(TREE.x, TREE.y0 + .12, TREE.z), top = v(TREE.x, TREE.yt, TREE.z);
  const edgeAt = (y) => { const t = (y - TREE.y0) / (TREE.yt - TREE.y0), r = TREE.R * Math.pow(Math.max(0, 1 - t), .92) + .04; const c = v(TREE.x, y, TREE.z + r * .5), e = v(TREE.x + r, y, TREE.z + r * .5); return [c[1], e[0] - c[0]]; };
  out.layout = {
    size: [W, H],
    tree: { x: base[0], top: top[1], base: base[1], halfBase: edgeAt(TREE.y0 + .12)[1], tip: v(TREE.x, TREE.yt + .02, TREE.z) },
    spots, garland,
    fire: [v(FIRE.ox0, FIRE.oy1, FIRE.z), v(FIRE.ox1, 0, FIRE.z)].flat().filter((_, i) => i % 3 !== 2),
    win: [v(WIN.x0, WIN.y1, WALLZ), v(WIN.x1, WIN.y0, WALLZ)].flat().filter((_, i) => i % 3 !== 2),
    stock: (() => { const bx = new THREE.Box3(); parts.stock.forEach((g) => bx.expandByObject(g)); const c = []; for (const X of [bx.min.x, bx.max.x]) for (const Y of [bx.min.y, bx.max.y]) for (const Z of [bx.min.z, bx.max.z]) c.push(v(X, Y, Z)); return [Math.min(...c.map((q) => q[0])), Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[0])), Math.max(...c.map((q) => q[1]))]; })(),
    mantel: [v(FIRE.x - FIRE.w / 2, 1.175, FIRE.z + .12), v(FIRE.x + FIRE.w / 2, 1.175, FIRE.z + .12)].flat().filter((_, i) => i % 3 !== 2),
    gifts: SLOTS.map((s, i) => { const a = s[0] * Math.PI / 180; const x = TREE.x + Math.sin(a) * s[1], z = TREE.z + Math.cos(a) * s[1]; const tp = v(x, s[4], z), bt = v(x, 0, z); return { i, hero: s[6] === "hero", top: [tp[0], tp[1]], foot: [bt[0], bt[1]], depth: +(bt[2]).toFixed(5) }; })
  };
  return out;
};
