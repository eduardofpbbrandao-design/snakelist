/* SnakeList - the Christmas Cabin's room, built in 3D and rendered once, offline (never in the visitor's browser).
   tools/cabin3d/render.js opens tools/cabin3d/scene.html in Chromium (three.js from species/3d), calls
   window.cabinRender() and saves what it returns; tools/cabin3d/pack.py turns that into the pictures the page uses:
     xmas-cabin.webp        the room (no presents): log walls, window with snow outside, the tree, the stone
                            fireplace with its mantel, stockings and the Advent calendar board, armchair, rug
     xmas-cabin-gifts.webp  every present spot twice - wrapped and opened - with its own soft shadow
     xmas-cabin-glow.webp   soft glows the shape of the tree, the fireplace and the Advent board (shown on hover/focus)
     cabin-layout.json      where things are in the picture (1600 x 1000 units): presents, tree spots, garland, ...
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
// value noise (for wood grain, stone, fabric)
const PERM = []; for (let i = 0; i < 512; i++) PERM[i] = Math.floor(rr(0, 256));
function hash(x, y) { return PERM[(PERM[x & 255] + y) & 511] / 255; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); a *= .5; f *= 2; } return s; }
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c; }
function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: .8, metalness: 0 }, o)); }
function roundBox(w, h, d, r, seg = 3) {
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
  s.moveTo(x, y); s.lineTo(x + ww, y); s.lineTo(x + ww, y + hh); s.lineTo(x, y + hh); s.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals(); return g;
}
function mesh(g, m, x = 0, y = 0, z = 0, cast = true, recv = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = recv; return o; }

/* ---------------- textures ---------------- */
function woodTex(base, dark, w = 1024, h = 256, freq = 1, rep) {
  return tex(w, h, (g) => {
    const img = g.createImageData(w, h), b = new THREE.Color(base), d = new THREE.Color(dark);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = fbm(x / 140 * freq, y / 9 * freq, 5), s = Math.sin((y / h * 18 + n * 6) * Math.PI) * .5 + .5;
      const k = Math.min(1, Math.max(0, .35 + .55 * n * s + .2 * fbm(x / 30, y / 3, 2) - .1));
      const i = (y * w + x) * 4;
      img.data[i] = (b.r + (d.r - b.r) * k) * 255; img.data[i + 1] = (b.g + (d.g - b.g) * k) * 255; img.data[i + 2] = (b.b + (d.b - b.b) * k) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, true, rep);
}
function planksTex() {
  return tex(1024, 1024, (g, w, h) => {
    const rows = 8, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rr(0, 400);
      while (x < w) {
        const L = rr(380, 720), tone = rr(.82, 1.12);
        const grd = g.createLinearGradient(0, r * rh, 0, r * rh + rh);
        grd.addColorStop(0, `rgb(${120 * tone | 0},${78 * tone | 0},${46 * tone | 0})`); grd.addColorStop(1, `rgb(${104 * tone | 0},${66 * tone | 0},${38 * tone | 0})`);
        g.fillStyle = grd; g.fillRect(x, r * rh, L, rh);
        g.globalAlpha = .22; g.strokeStyle = "#3a2312";
        for (let k = 0; k < 9; k++) { g.lineWidth = rr(.6, 2); g.beginPath(); const yy = r * rh + rr(4, rh - 4); g.moveTo(x, yy); for (let s = 0; s <= L; s += 40) g.lineTo(x + s, yy + Math.sin(s / rr(60, 140) + k) * rr(1, 4)); g.stroke(); }
        g.globalAlpha = 1; g.fillStyle = "#1e120a"; g.fillRect(x, r * rh, 3, rh);
        x += L;
      }
      g.fillStyle = "#1a0f07"; g.fillRect(0, r * rh, w, 3);
    }
  }, true, [3, 3]);
}
function stoneTex() {
  return tex(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = fbm(x / 22, y / 22, 5), k = .72 + n * .45 + (hash(x, y) - .5) * .08, i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, k * 200); img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
  }, true, [1, 1]);
}
function knitTex(col, col2) {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
      for (const s of [-1, 1]) { g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(x + 8 + s * 3.5, y + 8, 4, 7.5, s * .45, 0, 7); g.fill();
        g.fillStyle = "rgba(255,255,255,.10)"; g.beginPath(); g.ellipse(x + 8 + s * 3.5, y + 7, 2.6, 5.5, s * .45, 0, 7); g.fill(); }
    }
    if (col2) { g.fillStyle = col2; for (let x = 0; x < w; x += 32) for (const yy of [64, 176]) { g.beginPath(); g.moveTo(x + 16, yy - 10); g.lineTo(x + 26, yy); g.lineTo(x + 16, yy + 10); g.lineTo(x + 6, yy); g.fill(); } }
  });
}
function lrand(seed) { let v = seed; return (a, b) => { v = (v * 16807) % 2147483647; return a + (b - a) * ((v - 1) / 2147483646); }; }
// the inside of the firebox: painted, not lit (old soot-black brick with the fire's own warm glow low in the middle)
function fireboxTex(kind) {
  const R = lrand(kind.length * 977 + 11);
  return tex(512, 256, (g, w, h) => {
    g.fillStyle = "#120a06"; g.fillRect(0, 0, w, h);
    if (kind !== "floor") {
      // brick courses
      for (let y = 0, row = 0; y < h; y += 22, row++) for (let x = (row % 2) * -24; x < w; x += 48) {
        const k = R(.6, 1.1); g.fillStyle = `rgb(${(34 * k) | 0},${(20 * k) | 0},${(14 * k) | 0})`; g.fillRect(x + 2, y + 2, 44, 18);
      }
    } else {
      for (let i = 0; i < 1400; i++) { const k = R(.3, 1); g.fillStyle = `rgba(${(90 * k) | 0},${(80 * k) | 0},${(72 * k) | 0},${R(.2, .6)})`; g.fillRect(R(0, w), R(0, h), R(1, 4), R(1, 3)); }
    }
    // the fire's glow on it: strongest low in the middle (floor: towards the back, where the logs are)
    const gx = w / 2, gy = kind === "floor" ? h * .35 : h * 1.02, rad = kind === "side" ? w * .9 : w * .55;
    const gr = g.createRadialGradient(gx, gy, 4, gx, gy, rad);
    gr.addColorStop(0, "rgba(255,150,60,.85)"); gr.addColorStop(.35, "rgba(200,80,24,.45)"); gr.addColorStop(1, "rgba(60,20,6,0)");
    g.globalCompositeOperation = "lighter"; g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over";
    // soot higher up
    const sg = g.createLinearGradient(0, 0, 0, h); sg.addColorStop(0, "rgba(0,0,0,.75)"); sg.addColorStop(.6, "rgba(0,0,0,.2)"); sg.addColorStop(1, "rgba(0,0,0,0)");
    if (kind !== "floor") { g.fillStyle = sg; g.fillRect(0, 0, w, h); }
    if (kind === "floor") for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,${(R(90, 190)) | 0},40,${R(.3, .9)})`; g.beginPath(); g.arc(w / 2 + R(-w * .3, w * .3), h * .35 + R(-h * .25, h * .3), R(1, 3.5), 0, 7); g.fill(); }
  });
}
// charred logs: dark bark with glowing cracks on the side facing the embers (an emissive map)
function charTex(glow) {
  const R = lrand(glow ? 4242 : 1717);
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = glow ? "#000" : "#2a1a10"; g.fillRect(0, 0, w, h);
    if (!glow) { for (let i = 0; i < 900; i++) { const k = R(.3, 1.2); g.fillStyle = `rgba(${(60 * k) | 0},${(40 * k) | 0},${(26 * k) | 0},.7)`; g.fillRect(R(0, w), R(0, h), R(2, 10), R(1, 3)); }
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(8,5,3,${R(.4, .9)})`; g.fillRect(R(0, w), R(0, h), R(3, 14), R(1, 2)); } return; }
    // cracks only on the lower half of the log's round (u from .35 to .9)
    g.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      const u = R(0, 1) * w, v = R(0, h), len = R(8, 40), hot = R(0, 1);
      g.strokeStyle = `rgba(255,${(100 + hot * 120) | 0},${(20 + hot * 60) | 0},${R(.5, 1)})`; g.lineWidth = R(1, 3.2);
      g.beginPath(); g.moveTo(u, v); g.lineTo(u + R(-6, 6), v + len); g.stroke();
    }
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(.3, "rgba(0,0,0,1)"); gr.addColorStop(.6, "rgba(120,36,6,.0)"); gr.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = "rgba(150,50,10,.35)"; g.fillRect(w * .45, 0, w * .4, h);
  }, true);
}
function furTex() {
  return tex(256, 256, (g, w, h) => { g.fillStyle = "#f4efe6"; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? "255,255,255" : "190,180,165"},${rr(.1, .45)})`; g.beginPath(); g.arc(rr(0, w), rr(0, h), rr(1, 3), 0, 7); g.fill(); } });
}
function fabricTex(a, b, kind) {
  return tex(512, 512, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    if (kind === "tartan") {
      g.globalAlpha = .55; g.fillStyle = b; for (let x = 0; x < w; x += 128) { g.fillRect(x + 20, 0, 40, h); g.fillRect(0, x + 20, w, 40); }
      g.globalAlpha = .5; g.fillStyle = "#e9cf86"; for (let x = 0; x < w; x += 128) { g.fillRect(x + 90, 0, 5, h); g.fillRect(0, x + 90, w, 5); }
      g.globalAlpha = .35; g.fillStyle = "#101010"; for (let x = 0; x < w; x += 128) { g.fillRect(x + 36, 0, 8, h); g.fillRect(0, x + 36, w, 8); }
    }
    g.globalAlpha = .08; for (let y = 0; y < h; y += 2) { g.fillStyle = y % 4 ? "#000" : "#fff"; g.fillRect(0, y, w, 1); }
    g.globalAlpha = 1;
  }, true, [2, 2]);
}
function rugTex() {
  return tex(1024, 1024, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const rings = [["#4a171b", 1], ["#64202a", .93], ["#bda677", .86], ["#64202a", .83], ["#22392b", .70], ["#294433", .66], ["#bda677", .5], ["#561c22", .47], ["#64202a", .3], ["#bda677", .1]];
    for (const [c, r] of rings) { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r * w / 2, 0, 7); g.fill(); }
    g.strokeStyle = "rgba(233,207,134,.55)"; g.lineWidth = 6;
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * w * .385, cy + Math.sin(a) * w * .385, 16, 0, 7); g.stroke(); }
    const img = g.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) { const n = .8 + fbm((i >> 2) % 1024 / 3, (i >> 12) / 3, 2) * .35; img.data[i] *= n; img.data[i + 1] *= n; img.data[i + 2] *= n; }
    g.putImageData(img, 0, 0);
  });
}
function frondTex() {
  // one fir sprig: a twig along x with dense needles on both sides, pointing forwards; transparent elsewhere
  return tex(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#4a3320"; g.lineWidth = 3; g.beginPath(); g.moveTo(4, h / 2); g.quadraticCurveTo(w / 2, h / 2 + 2, w - 10, h / 2 - 1); g.stroke();
    const greens = ["#173d24", "#1d4a2c", "#245a36", "#2b6a40", "#337649", "#3e8453", "#4c925c", "#5c9f66"];
    for (let i = 0; i < 520; i++) {
      const t = Math.pow(rnd(), .8), x = 6 + t * (w - 20), yc = h / 2, side = rnd() < .5 ? -1 : 1;
      const L = (20 + rnd() * 30) * (1 - t * .5), ang = side * (.45 + rnd() * .75);
      const ci = Math.min(greens.length - 1, Math.max(0, Math.floor(rnd() * 5 + t * 3.2)));
      g.strokeStyle = greens[ci]; g.lineWidth = rr(1.8, 3.2); g.lineCap = "round";
      g.beginPath(); g.moveTo(x, yc); g.quadraticCurveTo(x + Math.cos(ang) * L * .4, yc + Math.sin(ang) * L * .6, x + Math.cos(ang) * L * .75, yc + Math.sin(ang) * L); g.stroke();
    }
    for (let i = 0; i < 60; i++) { const x = w * (.72 + rnd() * .24), y = h / 2 + rr(-16, 16); g.strokeStyle = rnd() < .5 ? "#79b07a" : "#6aa06c"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(5, 12), y + rr(-7, 7)); g.stroke(); }
  });
}
function nightTex() {
  // the view outside: a snowy night, moonlit pines on gentle hills (bright enough to read through the window)
  return tex(1024, 768, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#0d1a3a"); sky.addColorStop(.55, "#24406e"); sky.addColorStop(1, "#5b79a8");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${rr(.2, .9)})`; g.fillRect(rr(0, w), rr(0, h * .5), 1.6, 1.6); }
    const m = g.createRadialGradient(w * .72, h * .2, 4, w * .72, h * .2, 120); m.addColorStop(0, "rgba(255,250,230,1)"); m.addColorStop(.18, "rgba(255,248,225,.95)"); m.addColorStop(.2, "rgba(220,230,255,.35)"); m.addColorStop(1, "rgba(200,215,255,0)");
    g.fillStyle = m; g.fillRect(0, 0, w, h);
    const hill = (y0, amp, col, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / 160 + ph) * amp + Math.sin(x / 47 + ph * 2) * amp * .25); g.lineTo(w, h); g.fill(); };
    const pine = (x, base, ht, dark, snow) => {
      g.fillStyle = "#2b1e14"; g.fillRect(x - ht * .03, base - ht * .1, ht * .06, ht * .12);
      for (let k = 0; k < 5; k++) { const yy = base - ht * .08 - k * ht * .18, ww = ht * .3 * (1 - k * .17);
        g.fillStyle = dark; g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x, yy - ht * .3); g.lineTo(x + ww, yy); g.fill();
        g.fillStyle = snow; g.beginPath(); g.moveTo(x - ww * .95, yy - 1); g.quadraticCurveTo(x - ww * .3, yy - ht * .08, x, yy - ht * .3); g.quadraticCurveTo(x - ww * .1, yy - ht * .1, x - ww * .95, yy - 1); g.fill(); }
    };
    hill(h * .58, 18, "#8fa5c9", 1); for (let x = 20; x < w; x += rr(40, 80)) pine(x, h * .58 + Math.sin(x / 160 + 1) * 18 + 4, rr(60, 90), "#1c3346", "#c9d8ee");
    hill(h * .7, 14, "#b9cbe6", 2.2); for (let x = 0; x < w; x += rr(70, 130)) pine(x, h * .7 + Math.sin(x / 160 + 2.2) * 14 + 6, rr(120, 170), "#172b3b", "#dfe9f8");
    hill(h * .84, 10, "#dfe8f6", .5);
  });
}
function dayTex() {
  return tex(1024, 768, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#5f97cf"); sky.addColorStop(.55, "#a9cdee"); sky.addColorStop(1, "#e4f0fa");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * .74, h * .2, 6, w * .74, h * .2, 150); sun.addColorStop(0, "rgba(255,252,235,1)"); sun.addColorStop(.15, "rgba(255,246,214,.9)"); sun.addColorStop(1, "rgba(255,246,214,0)");
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,.85)"; [[200, 140, 70, 18], [250, 128, 40, 18], [560, 220, 60, 14]].forEach(([x, y, rx, ry]) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); });
    const hill = (y0, amp, col, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / 160 + ph) * amp + Math.sin(x / 47 + ph * 2) * amp * .25); g.lineTo(w, h); g.fill(); };
    const pine = (x, base, ht, dark, snow) => {
      g.fillStyle = "#4a3424"; g.fillRect(x - ht * .03, base - ht * .1, ht * .06, ht * .12);
      for (let k = 0; k < 5; k++) { const yy = base - ht * .08 - k * ht * .18, ww = ht * .3 * (1 - k * .17);
        g.fillStyle = dark; g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x, yy - ht * .3); g.lineTo(x + ww, yy); g.fill();
        g.fillStyle = snow; g.beginPath(); g.moveTo(x - ww * .95, yy - 1); g.quadraticCurveTo(x - ww * .3, yy - ht * .08, x, yy - ht * .3); g.quadraticCurveTo(x - ww * .1, yy - ht * .1, x - ww * .95, yy - 1); g.fill(); }
    };
    hill(h * .58, 18, "#dce8f5", 1); for (let x = 20; x < w; x += 40 + (x * 7 % 40)) pine(x, h * .58 + Math.sin(x / 160 + 1) * 18 + 4, 60 + (x * 13 % 30), "#3a6b55", "#ffffff");
    hill(h * .7, 14, "#eef4fb", 2.2); for (let x = 0; x < w; x += 70 + (x * 11 % 60)) pine(x, h * .7 + Math.sin(x / 160 + 2.2) * 14 + 6, 120 + (x * 3 % 50), "#2c5a46", "#ffffff");
    hill(h * .84, 10, "#ffffff", .5);
  });
}
function wrapTex(kind, a, b) {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    if (kind === "stripes") { g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 4); for (let x = -w; x < w; x += 44) g.fillRect(x, -h, 14, 2 * h); g.restore(); }
    if (kind === "dots") for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 16; x < w; x += 32) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    if (kind === "stars") { for (let y = 16; y < h; y += 48) for (let x = (y / 48 % 2) * 24 + 12; x < w; x += 48) { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 10, an = k / 10 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); } g.fill(); } }
    if (kind === "tartan") { g.globalAlpha = .5; for (let x = 0; x < w; x += 64) { g.fillRect(x + 10, 0, 22, h); g.fillRect(0, x + 10, w, 22); } g.globalAlpha = .6; g.fillStyle = "#e7c66f"; for (let x = 0; x < w; x += 64) { g.fillRect(x + 46, 0, 3, h); g.fillRect(0, x + 46, w, 3); } g.globalAlpha = 1; }
    if (kind === "snow") { for (let i = 0; i < 26; i++) { const x = rr(0, w), y = rr(0, h); g.strokeStyle = b; g.lineWidth = 2; for (let k = 0; k < 3; k++) { const an = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(an) * 8, y - Math.sin(an) * 8); g.lineTo(x + Math.cos(an) * 8, y + Math.sin(an) * 8); g.stroke(); } } }
    g.globalAlpha = .06; for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < .5 ? "#fff" : "#000"; g.fillRect(rr(0, w), rr(0, h), 2, 2); } g.globalAlpha = 1;
  });
}
function adventTex() {
  // the Advent calendar board: a wooden frame, 24 little painted doors in 4 rows, numbers in cream
  return tex(1024, 880, (g, w, h) => {
    const wood = g.createLinearGradient(0, 0, w, h); wood.addColorStop(0, "#6b3f22"); wood.addColorStop(1, "#4e2c17");
    g.fillStyle = wood; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(30,15,6,${rr(.08, .2)})`; g.lineWidth = rr(1, 3); g.beginPath(); const y = rr(0, h); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rr(-8, 8), w * .7, y + rr(-8, 8), w, y + rr(-6, 6)); g.stroke(); }
    g.fillStyle = "#2a160a"; g.fillRect(60, 150, w - 120, h - 210);
    // the title band
    g.fillStyle = "#8c1f2c"; g.fillRect(60, 40, w - 120, 90); g.fillStyle = "#e9cf86"; g.fillRect(60, 40, w - 120, 6); g.fillRect(60, 124, w - 120, 6);
    g.fillStyle = "#f6ead0"; g.font = "italic 700 58px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Advent", w / 2, 87);
    const cols = ["#9e2433", "#245e3e", "#b8892e", "#2a4d7a", "#7a2a55", "#2f6b52"];
    const nums = [7, 18, 3, 22, 11, 1, 15, 9, 24, 5, 13, 20, 2, 17, 10, 6, 21, 14, 8, 23, 4, 12, 19, 16];
    const cw = (w - 160) / 6, ch = (h - 250) / 4;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const x = 80 + c * cw, y = 170 + r * ch, n = nums[r * 6 + c], col = cols[(r * 6 + c * 5) % cols.length];
      g.fillStyle = col; g.fillRect(x + 8, y + 8, cw - 16, ch - 16);
      g.strokeStyle = "rgba(255,240,200,.35)"; g.lineWidth = 3; g.strokeRect(x + 14, y + 14, cw - 28, ch - 28);
      g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + 8, y + ch - 14, cw - 16, 6);
      g.fillStyle = "#f6ead0"; g.font = "700 52px Georgia, serif"; g.fillText(String(n), x + cw / 2, y + ch / 2 + 2);
      g.fillStyle = "#e3c06b"; g.beginPath(); g.arc(x + cw - 26, y + ch / 2, 5, 0, 7); g.fill();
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
const gifts = [];

function materials() {
  M.log = std({ map: woodTex("#b88e66", "#5e4129", 1024, 256, 1, [3, 1]), roughness: .82 });
  M.logEnd = std({ color: "#c79a62", roughness: .7 });
  M.chink = std({ color: "#8a7458", roughness: 1 });
  M.floor = std({ map: planksTex(), roughness: .62 });
  M.beam = std({ map: woodTex("#6e4524", "#3a2210", 1024, 128, 1.4, [2, 1]), roughness: .7 });
  M.stone = stoneTex();
  M.soot = std({ color: "#1b1310", roughness: 1 });
  M.brick = std({ color: "#5a2c1e", roughness: .95 });
  M.mantel = std({ map: woodTex("#5d3a1e", "#2f1a0b", 1024, 128, 1.2, [1, 1]), roughness: .55 });
  M.iron = std({ color: "#1e1c1b", roughness: .45, metalness: .7 });
  M.bark = std({ map: woodTex("#5a4030", "#2a1d14", 512, 128, 2, [1, 1]), roughness: .95 });
  M.cut = std({ color: "#c99a66", roughness: .8 });
  M.ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, .62, .16) });
  M.frame = std({ map: woodTex("#f0e6d2", "#cdbf9f", 512, 128, 1, [1, 1]), roughness: .6 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: "#9fb6d8", transparent: true, opacity: .12, roughness: .05, metalness: 0 });
  M.night = new THREE.MeshBasicMaterial({ map: nightTex() });
  M.curtain = std({ map: fabricTex("#7c1a28", "#14482f", "plain"), roughness: .9 });
  M.tieback = std({ color: "#d8b46a", roughness: .4, metalness: .6 });
  // the stockings: "Classic red" (soft felt) in the room picture; the other two kinds are rendered apart (variants)
  M.feltTex = tex(256, 256, (g, w, h) => { g.fillStyle = "#8a1323"; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? "255,255,255" : "40,0,0"},${rr(.03, .09)})`; g.fillRect(rr(0, w), rr(0, h), rr(1, 3), rr(1, 3)); } });
  M.knitTex = tex(256, 256, (g, w, h) => {
    const k = knitTex("#8e1426").image; g.drawImage(k, 0, 0);
    g.fillStyle = "#efe2c6"; for (const yy of [40, 168]) { g.fillRect(0, yy, w, 14); g.fillRect(0, yy + 50, w, 14); for (let x = 0; x < w; x += 42) { g.beginPath(); g.moveTo(x + 21, yy + 18); g.lineTo(x + 33, yy + 32); g.lineTo(x + 21, yy + 46); g.lineTo(x + 9, yy + 32); g.fill(); } }
    g.globalAlpha = .25; g.drawImage(k, 0, 0); g.globalAlpha = 1;
  });
  M.flakeTex = tex(256, 256, (g, w, h) => {
    g.drawImage(M.feltTex.image, 0, 0); g.strokeStyle = "#fbf6ec"; g.lineCap = "round";
    [[60, 60, 34], [190, 120, 28], [90, 200, 26], [210, 230, 20], [150, 20, 18]].forEach(([x, y, r]) => { g.lineWidth = r / 5; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, px = x + Math.cos(a) * r * .55, py = y + Math.sin(a) * r * .55; g.lineWidth = r / 8; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a + .7) * r * .3, py + Math.sin(a + .7) * r * .3); g.moveTo(px, py); g.lineTo(px + Math.cos(a - .7) * r * .3, py + Math.sin(a - .7) * r * .3); g.stroke(); } });
  });
  M.stockBody = std({ map: M.feltTex, roughness: 1 });
  M.patch = std({ color: "#efe4cf", roughness: 1 });
  M.fur = std({ map: furTex(), roughness: 1 });
  M.gold = std({ color: "#d8ac4a", roughness: .3, metalness: .85 });
  M.chair = std({ map: fabricTex("#6b1520", "#1d4a30", "tartan"), roughness: .92 });
  M.cushion = std({ color: "#e8dcc2", roughness: .95 });
  M.rug = std({ map: rugTex(), roughness: 1 });
  M.skirt = std({ color: "#8e1827", roughness: .9 });
  M.trunk = std({ color: "#3e2a1a", roughness: 1 });
  M.needle = std({ map: frondTex(), alphaTest: .45, side: THREE.DoubleSide, roughness: .85 });
  M.inner = std({ color: "#123521", roughness: 1 });
  M.advent = std({ map: adventTex(), roughness: .6 });
  M.basket = std({ map: woodTex("#9a7040", "#5a3c1c", 256, 256, 3, [4, 2]), roughness: .9 });
  M.wax = std({ color: "#f4ead6", roughness: .5 });
  M.flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.3, .5) });
  M.berry = std({ color: "#b3162a", roughness: .3 });
  M.pine = std({ color: "#1f4a2c", roughness: .9 });
}

function logWall(scene, axis, at, from, to, holes) {
  // horizontal logs stacked up the wall; holes: [[a0, a1, y0, y1]] left open (the window)
  const r = .125, step = .235;
  for (let y = r * .9, i = 0; y < CEIL + .1; y += step, i++) {
    let segs = [[from, to]];
    holes.forEach((h) => { if (y + r > h[2] && y - r < h[3]) { segs = segs.flatMap(([a, b]) => { const o = []; if (h[0] > a) o.push([a, Math.min(b, h[0])]); if (h[1] < b) o.push([Math.max(a, h[1]), b]); return o; }); } });
    segs.forEach(([a, b]) => {
      if (b - a < .02) return;
      const g = new THREE.CylinderGeometry(r * rr(.94, 1.04), r, b - a, 22, 1);
      g.rotateZ(Math.PI / 2);
      const m = M.log.clone(); m.map = M.log.map.clone(); m.map.offset.set(rnd(), rnd()); m.map.needsUpdate = true; m.color = new THREE.Color().setHSL(.08, .22, rr(.78, .95));
      const o = mesh(g, m, 0, y, 0, true, true);
      if (axis === "x") { o.position.set((a + b) / 2, y, at); } else { o.rotation.y = Math.PI / 2; o.position.set(at, y, (a + b) / 2); }
      scene.add(o);
    });
  }
  const sh = new THREE.Shape(); sh.moveTo(from, 0); sh.lineTo(to, 0); sh.lineTo(to, CEIL); sh.lineTo(from, CEIL); sh.lineTo(from, 0);
  holes.forEach((h) => { const hp = new THREE.Path(); hp.moveTo(h[0], h[2]); hp.lineTo(h[0], h[3]); hp.lineTo(h[1], h[3]); hp.lineTo(h[1], h[2]); hp.lineTo(h[0], h[2]); sh.holes.push(hp); });
  const pl = new THREE.Mesh(axis === "x" ? new THREE.ShapeGeometry(sh) : new THREE.PlaneGeometry(to - from, CEIL), M.chink);
  if (axis === "x") pl.position.set(0, 0, at - .05); else { pl.rotation.y = at < 0 ? Math.PI / 2 : -Math.PI / 2; pl.position.set(at + (at < 0 ? -.05 : .05), CEIL / 2, (from + to) / 2); }
  pl.receiveShadow = true; scene.add(pl);
}

function room(scene) {
  // floor and rug
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * ROOMX, 9), M.floor); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, 2.5); fl.receiveShadow = true; scene.add(fl);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 96), M.rug); rug.rotation.x = -Math.PI / 2; rug.scale.set(2.05, 1.25, 1); rug.position.set(-0.35, .006, .1); rug.receiveShadow = true; scene.add(rug);
  // walls
  logWall(scene, "x", WALLZ, -ROOMX, ROOMX, [[WIN.x0 - .04, WIN.x1 + .04, WIN.y0 - .04, WIN.y1 + .04], [FIRE.x - FIRE.w / 2 + .03, FIRE.x + FIRE.w / 2 - .03, -1, CEIL + 1]]);
  logWall(scene, "z", -ROOMX, WALLZ, 5, []);
  logWall(scene, "z", ROOMX, WALLZ, 5, []);
  // ceiling + beams
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(2 * ROOMX, 9), std({ map: woodTex("#6a4525", "#3d2612", 1024, 256, 1, [3, 6]), roughness: .9 }));
  ce.rotation.x = Math.PI / 2; ce.position.set(0, CEIL, 2.5); scene.add(ce);
  [-1.35, .4, 2.2].forEach((z) => scene.add(mesh(roundBox(2 * ROOMX, .26, .24, .03), M.beam, 0, CEIL - .13, z)));
  scene.add(mesh(roundBox(.24, .26, 9, .03), M.beam, -1.9, CEIL - .4 + .13, 2.5));
  // a pine swag with warm bulbs along the first beam
  const bz = -1.35 + .14, bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, .75) });
  for (let i = 0; i < 260; i++) { const t = i / 259, xx = -ROOMX + .2 + t * (2 * ROOMX - .4), sag = Math.abs(Math.sin(t * Math.PI * 5)) * .16, yy = CEIL - .26 - sag;
    scene.add(mesh(new THREE.ConeGeometry(.03, .17, 5).rotateZ(rr(-2.4, 2.4)).rotateX(rr(-1, 1)), M.pine, xx + rr(-.02, .02), yy + rr(-.03, .03), bz + rr(-.03, .03))); }
  for (let i = 0; i < 34; i++) { const t = (i + .5) / 34, xx = -ROOMX + .2 + t * (2 * ROOMX - .4), sag = Math.abs(Math.sin(t * Math.PI * 5)) * .16; scene.add(mesh(new THREE.SphereGeometry(.016, 10, 8), bulb, xx, CEIL - .3 - sag, bz + .04, false, false)); }
  // corner posts
  [-ROOMX + .12, ROOMX - .12].forEach((x) => scene.add(mesh(new THREE.CylinderGeometry(.13, .13, CEIL, 18), M.beam, x, CEIL / 2, WALLZ + .1)));
}

function windowPart(scene) {
  const { x0, x1, y0, y1 } = WIN, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ww = x1 - x0, hh = y1 - y0;
  // outside
  const out = new THREE.Mesh(new THREE.PlaneGeometry(ww * 3.2, hh * 2.4), M.night); out.position.set(cx, cy + .1, WALLZ - .9); scene.add(out);
  // snow on the outer sill
  scene.add(mesh(roundBox(ww + .1, .05, .25, .02), std({ color: "#eef3fb", roughness: .9 }), cx, y0 - .02, WALLZ - .28, false, true));
  // frame: sill, head, jambs, mullions
  const t = .07, d = .3;
  scene.add(mesh(roundBox(ww + .26, .07, d + .12, .015), M.frame, cx, y0 - .02, WALLZ + .08));
  scene.add(mesh(roundBox(ww + .2, t, d, .01), M.frame, cx, y1 + t / 2, WALLZ));
  [x0 - t / 2, x1 + t / 2].forEach((x) => scene.add(mesh(roundBox(t, hh + .12, d, .01), M.frame, x, cy, WALLZ)));
  scene.add(mesh(new THREE.BoxGeometry(.035, hh, .05), M.frame, cx, cy, WALLZ - .02));
  scene.add(mesh(new THREE.BoxGeometry(ww, .035, .05), M.frame, cx, cy + hh * .12, WALLZ - .02));
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(ww, hh), M.glass); gl.position.set(cx, cy, WALLZ - .03); scene.add(gl);
  // a little snow in the lower corners of the panes (inside the glass)
  const snowM = std({ color: "#f3f7fd", roughness: .95 });
  [[x0 + .02, -1], [cx + .02, -1], [cx - .02, 1], [x1 - .02, 1]].forEach(([x, s]) => { const g = new THREE.CircleGeometry(.09, 20, 0, Math.PI / 2); const o = new THREE.Mesh(g, snowM); o.position.set(x, y0 + .005, WALLZ - .045); o.rotation.z = s < 0 ? 0 : Math.PI / 2; o.scale.set(1, .55, 1); scene.add(o); });
  // curtains: soft folds, tied back
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(.5, hh + .55, 40, 30), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), v = (y + (hh + .55) / 2) / (hh + .55);
      const pinch = v < .42 ? 1 - Math.sin(v / .42 * Math.PI / 2) * .0 : 1;
      const tb = Math.exp(-Math.pow((v - .36) / .08, 2));
      const xx = x * (1 - .62 * tb * 1) * pinch;
      p.setX(i, xx + s * tb * .06); p.setZ(i, Math.sin((x + .25) * 38) * .035 * (1 - tb * .5) + .0);
    }
    g.computeVertexNormals();
    const c = new THREE.Mesh(g, M.curtain); c.castShadow = true; c.receiveShadow = true;
    c.position.set(s < 0 ? x0 - .1 : x1 + .1, cy + .02, WALLZ + .22); scene.add(c);
    scene.add(mesh(new THREE.TorusGeometry(.05, .012, 8, 20), M.tieback, s < 0 ? x0 - .1 + .01 : x1 + .1 - .01, y0 + (hh + .55) * .36 - .27 + .02, WALLZ + .25));
  }
  scene.add(mesh(new THREE.CylinderGeometry(.018, .018, ww + .9, 10).rotateZ(Math.PI / 2), M.iron, cx, y1 + .27, WALLZ + .24));
  // a lantern with a candle on the inner sill
  const lx = cx + .3, ly = y0 + .03, lz = WALLZ + .17;
  scene.add(mesh(new THREE.CylinderGeometry(.035, .035, .12, 16), M.wax, lx, ly + .06, lz));
  scene.add(mesh(new THREE.SphereGeometry(.014, 10, 8).scale(1, 2, 1), M.flame, lx, ly + .145, lz, false, false));
  // a small pine sprig and berries on the sill
  for (let i = 0; i < 9; i++) scene.add(mesh(new THREE.ConeGeometry(.02, .16, 6).rotateZ(Math.PI / 2 + rr(-.4, .4)), M.pine, cx - .35 + i * .035, ly + .02, lz + rr(-.03, .03)));
  for (let i = 0; i < 5; i++) scene.add(mesh(new THREE.SphereGeometry(.014, 10, 8), M.berry, cx - .3 + i * .05, ly + .03, lz + .04));
}

const ROCKS = [];
function rocks() {
  for (let v = 0; v < 10; v++) {
    const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, ox = rr(0, 50), oy = rr(0, 50);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + .16 * (fbm(x * 1.3 + ox, y * 1.3 + oy + z, 3) - .5) * 2;
      // a squarish, pillowy stone: pushed towards a rounded box, flat at the back
      const k = 1.25, q = Math.pow(Math.pow(Math.abs(x), 2 * k) + Math.pow(Math.abs(y), 2 * k) + Math.pow(Math.abs(z), 2 * k), 1 / (2 * k));
      x = x / q * n; y = y / q * n; z = z / q * n; if (z < 0) z *= .4;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); ROCKS.push(g);
  }
}
function stoneMat(k) { const c = rnd() < .3 ? new THREE.Color().setHSL(rr(.55, .62), rr(.03, .08), rr(.17, .27) * k) : new THREE.Color().setHSL(rr(.05, .11), rr(.05, .14), rr(.16, .3) * k); return std({ map: M.stone, color: c, roughness: .88 }); }
function fireplace(scene) {
  if (!ROCKS.length) rocks();
  const { x, w, z, ox0, ox1, oy1 } = FIRE, x0 = x - w / 2, x1 = x + w / 2, dep = WALLZ - z;
  const fire = new THREE.Group(); scene.add(fire);
  const add = (o) => { fire.add(o); return o; };
  // the chimney breast's core (the mortar between the stones), built around the firebox opening
  const mortar = std({ map: M.stone, color: "#3a332d", roughness: 1 }), cz = (z + WALLZ) / 2 - .02, cd = dep - .06;
  add(mesh(new THREE.BoxGeometry(ox0 - x0, CEIL, cd), mortar, (x0 + ox0) / 2, CEIL / 2, cz));
  add(mesh(new THREE.BoxGeometry(x1 - ox1, CEIL, cd), mortar, (x1 + ox1) / 2, CEIL / 2, cz));
  add(mesh(new THREE.BoxGeometry(ox1 - ox0, CEIL - oy1, cd), mortar, (ox0 + ox1) / 2, oy1 + (CEIL - oy1) / 2, cz));
  add(mesh(new THREE.BoxGeometry(ox1 - ox0, oy1, .05), M.soot, (ox0 + ox1) / 2, oy1 / 2, WALLZ + .02));
  // fieldstones: irregular rounded stones in rough courses on the front face, around the opening
  const mats = []; for (let i = 0; i < 14; i++) mats.push(stoneMat(1));
  const stone = (sw, sh, sd, cx, cy, cz, rot) => { const o = mesh(ROCKS[(rnd() * ROCKS.length) | 0], mats[(rnd() * mats.length) | 0], cx, cy, cz); o.scale.set(sw / 2, sh / 2, sd / 2); o.rotation.z = rot; o.rotation.y = rr(-.05, .05); o.rotation.x = rr(-.05, .05); return add(o); };
  let y = 0.0;
  while (y < CEIL) {
    const rh = rr(.12, .19); let xx = x0 - rr(0, .08);
    while (xx < x1) {
      let sw = rr(.13, .32); if (xx + sw > x1 + .02) sw = x1 + .02 - xx; if (sw < .06) break;
      const cx = xx + sw / 2, cy = y + rh / 2 + rr(-.012, .012);
      const inOpen = cx > ox0 - .05 && cx < ox1 + .05 && cy < oy1 + .05;
      if (!inOpen) stone(sw - .022, rh - .024, rr(.09, .13), cx, cy, z + .035 + rr(-.012, .015), rr(-.06, .06));
      xx += sw;
    }
    y += rh;
  }
  // stones down the sides of the breast
  for (const sx of [x0, x1]) { let yy = 0; while (yy < CEIL) { const rh = rr(.12, .19); for (let zz = WALLZ + .04; zz < z - .02; zz += .2) { const o = stone(.1, rh - .022, Math.min(.2, z - zz) - .02, sx + (sx < x ? -.015 : .015), yy + rh / 2, zz + .1, rr(-.04, .04)); } yy += rh; } }
  // the firebox: soot walls, brick floor, a stone arch / lintel over it
  const fd = .42, fw = ox1 - ox0, fcx = (ox0 + ox1) / 2;
  const fbBack = new THREE.MeshBasicMaterial({ map: fireboxTex("back") }), fbSide = new THREE.MeshBasicMaterial({ map: fireboxTex("side") }), fbFloor = new THREE.MeshBasicMaterial({ map: fireboxTex("floor") });
  add(mesh(new THREE.PlaneGeometry(fw, oy1), fbBack, fcx, oy1 / 2, z - fd + .02, false, false));
  for (const s of [-1, 1]) { const pl = mesh(new THREE.PlaneGeometry(fd, oy1), fbSide, fcx + s * (fw / 2 - .012), oy1 / 2, z - fd / 2 + .04, false, false); pl.rotation.y = -s * Math.PI / 2; add(pl); }
  add(mesh(new THREE.PlaneGeometry(fw, fd).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#050302" }), fcx, oy1 - .005, z - fd / 2 + .04, false, false));
  add(mesh(new THREE.PlaneGeometry(fw, fd).rotateX(-Math.PI / 2), fbFloor, fcx, .012, z - fd / 2 + .04, false, false));
  add(mesh(roundBox(fw + .22, .13, .14, .03), stoneMat(.85), fcx, oy1 + .065, z + .05));
  // hearth slab
  add(mesh(roundBox(w + .2, .07, .56, .02), std({ map: M.stone, color: "#6f665e", roughness: .7 }), x, .035, z + .26));
  // andirons + logs + embers
  for (const s of [-1, 1]) { add(mesh(new THREE.BoxGeometry(.03, .03, .3), M.iron, fcx + s * .2, .07, z - .2)); add(mesh(new THREE.CylinderGeometry(.018, .018, .16, 10), M.iron, fcx + s * .2, .1, z - .06)); add(mesh(new THREE.SphereGeometry(.026, 12, 10), M.iron, fcx + s * .2, .185, z - .06)); }
  const logG = (L, r) => new THREE.CylinderGeometry(r, r * 1.05, L, 16).rotateZ(Math.PI / 2);
  const charM = std({ map: charTex(false), emissiveMap: charTex(true), color: "#2c2c2c", emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1.5, roughness: 1 });
  const logR = (L, r) => { const g = new THREE.CylinderGeometry(r, r * 1.05, L, 18, 1, false); g.rotateZ(Math.PI / 2); return g; };
  add(mesh(logR(.58, .055), charM, fcx, .1, z - .27).rotateY(.12));
  add(mesh(logR(.54, .05), charM, fcx + .02, .1, z - .13).rotateY(-.08));
  add(mesh(logR(.5, .045), charM, fcx - .01, .185, z - .2).rotateY(.42).rotateX(.5));
  for (let i = 0; i < 26; i++) add(mesh(new THREE.SphereGeometry(rr(.012, .028), 8, 6), M.ember, fcx + rr(-.22, .22), .045 + rr(0, .03), z - rr(.08, .34), false, false));
  // the mantel: a thick old beam on two small corbels
  add(mesh(roundBox(w + .32, .15, .27, .025), M.mantel, x, 1.09, z + .12));
  for (const s of [-1, 1]) add(mesh(roundBox(.09, .16, .17, .02), M.mantel, x + s * (w / 2 - .02), .95, z + .07));
  // a pine garland with little warm lights along the mantel's front
  const gn = 60;
  for (let i = 0; i < gn; i++) { const t = i / (gn - 1), gx = x0 - .1 + t * (w + .2), gy = 1.075 - Math.sin(t * Math.PI * 3) ** 2 * .05;
    for (let k = 0; k < 3; k++) add(mesh(new THREE.ConeGeometry(.028, .17, 5).rotateZ(rr(-2, 2)).rotateX(rr(-1, 1)), M.pine, gx + rr(-.03, .03), gy + rr(-.03, .03), z + .27 + rr(-.02, .03))); }
  for (let i = 0; i < 11; i++) { const t = (i + .5) / 11, gx = x0 - .05 + t * (w + .1), gy = 1.075 - Math.sin(t * Math.PI * 3) ** 2 * .05 - .02; add(mesh(new THREE.SphereGeometry(.013, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, .7) }), gx, gy, z + .31, false, false)); }
  for (let i = 0; i < 6; i++) add(mesh(new THREE.SphereGeometry(.022, 12, 10), M.berry, x0 + .15 + i * (w - .1) / 5, 1.07 + rr(-.02, .02), z + .3));
  // two candles on the mantel ends
  for (const s of [-1, 1]) { const cx = x + s * (w / 2 - .05); add(mesh(new THREE.CylinderGeometry(.035, .035, .2, 16), M.wax, cx, 1.165 + .1, z + .1)); add(mesh(new THREE.SphereGeometry(.013, 10, 8).scale(1, 2.1, 1), M.flame, cx, 1.165 + .225, z + .1, false, false)); add(mesh(new THREE.CylinderGeometry(.06, .07, .02, 20), M.gold, cx, 1.175, z + .1)); }
  parts.fire.push(fire);
  // stockings hang from the mantel (between the corbels, just above the opening)
  const stock = (sx, mat, ang) => {
    const s = new THREE.Shape(); s.moveTo(-.07, 0); s.lineTo(.07, 0); s.lineTo(.075, -.2); s.quadraticCurveTo(.08, -.27, .15, -.29); s.quadraticCurveTo(.22, -.31, .21, -.36); s.quadraticCurveTo(.2, -.405, .1, -.4); s.lineTo(-.02, -.39); s.quadraticCurveTo(-.085, -.38, -.08, -.3); s.lineTo(-.07, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .025, bevelSize: .02, bevelSegments: 4, curveSegments: 10 });
    g.computeVertexNormals();
    // uv: the shape's x/y in metres -> the knit repeats every 6 cm
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 6);
    const grp = new THREE.Group(); const body = mesh(g, mat, 0, 0, -.025); grp.add(body);
    const cuff = mesh(roundBox(.215, .1, .14, .045), M.fur, 0, -.03, .012); grp.add(cuff);
    // heel and toe in cream felt, sewn on (flat patches just proud of the front)
    const patch = (sh) => { const pg = new THREE.ExtrudeGeometry(sh, { depth: .004, bevelEnabled: true, bevelThickness: .003, bevelSize: .004, bevelSegments: 2, curveSegments: 10 }); return mesh(pg, M.patch, 0, 0, .05); };
    const toe = new THREE.Shape(); toe.moveTo(.125, -.288); toe.quadraticCurveTo(.21, -.3, .208, -.36); toe.quadraticCurveTo(.198, -.398, .11, -.395); toe.quadraticCurveTo(.15, -.35, .125, -.288); grp.add(patch(toe));
    const heel = new THREE.Shape(); heel.moveTo(-.072, -.3); heel.quadraticCurveTo(-.078, -.375, -.02, -.383); heel.lineTo(.01, -.383); heel.quadraticCurveTo(-.035, -.35, -.072, -.3); grp.add(patch(heel));
    const hook = mesh(new THREE.TorusGeometry(.018, .006, 6, 14), M.gold, 0, .04, 0); grp.add(hook);
    grp.position.set(sx, .955, z + .2); grp.rotation.z = ang; fire.add(grp); parts.stock.push(grp);
  };
  stock(x - .53, M.stockBody, .03); stock(x - .18, M.stockBody, -.02); stock(x + .18, M.stockBody, .02); stock(x + .53, M.stockBody, -.03);
  // fire tools and the log basket beside the hearth (decoration only)
  scene.add(mesh(new THREE.CylinderGeometry(.012, .012, .62, 8), M.iron, x0 - .18, .33, z + .2));
  scene.add(mesh(new THREE.SphereGeometry(.03, 10, 8), M.gold, x0 - .18, .66, z + .2));
  const bk = new THREE.Group(); bk.position.set(x1 + .42, 0, z + .5); scene.add(bk);
  bk.add(mesh(new THREE.CylinderGeometry(.26, .22, .3, 24, 1, true), Object.assign(M.basket.clone(), { side: THREE.DoubleSide }), 0, .15, 0));
  for (let i = 0; i < 5; i++) { const lg = mesh(logG(.5, .055 + rr(0, .015)), M.bark, rr(-.08, .08), .3 + (i > 2 ? .07 : 0), rr(-.1, .1)); lg.rotation.y = rr(-.6, .6) + 1.2; bk.add(lg); }
}

function adventBoard(scene) {
  const g = new THREE.Group(), w = .9, h = .78, cx = FIRE.x, cy = 1.9, z = FIRE.z + .16;
  g.add(mesh(roundBox(w + .08, h + .08, .05, .02), M.mantel, 0, 0, -.01));
  const f = mesh(new THREE.PlaneGeometry(w, h), M.advent, 0, 0, .017); g.add(f);
  // a sprig of holly and a red bow on top
  const bowM = std({ color: "#a3172b", roughness: .45 });
  for (const s of [-1, 1]) { const l = mesh(new THREE.TorusGeometry(.055, .018, 10, 24, Math.PI * 1.6), bowM, s * .055, h / 2 + .05, .04); l.rotation.z = s < 0 ? .3 : Math.PI - .3 + Math.PI; l.scale.set(1, .7, 1); g.add(l); }
  g.add(mesh(new THREE.SphereGeometry(.025, 12, 10), bowM, 0, h / 2 + .05, .05));
  for (const s of [-1, 1]) { const t = mesh(new THREE.BoxGeometry(.03, .12, .01), bowM, s * .03, h / 2 - .02, .05); t.rotation.z = s * .3; g.add(t); }
  g.add(mesh(new THREE.CylinderGeometry(.004, .004, .4, 6), M.iron, 0, h / 2 + .22, -.01, false, false));
  g.position.set(cx, cy, z); g.rotation.z = -.008; scene.add(g); parts.advent.push(g);
}

function armchair(scene) {
  const g = new THREE.Group();
  g.add(mesh(roundBox(.86, .2, .8, .07), M.chair, 0, .34, 0));                 // seat base
  g.add(mesh(roundBox(.7, .12, .66, .05), M.chair, 0, .49, .04));              // cushion
  g.add(mesh(roundBox(.86, .66, .18, .08), M.chair, 0, .76, -.33));            // back
  for (const s of [-1, 1]) { g.add(mesh(roundBox(.16, .34, .8, .07), M.chair, s * .41, .55, 0)); g.add(mesh(new THREE.CylinderGeometry(.09, .09, .8, 20).rotateX(Math.PI / 2), M.chair, s * .41, .72, 0)); }
  for (const s of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(new THREE.CylinderGeometry(.03, .022, .24, 10), M.mantel, s[0] * .36, .12, s[1] * .32));
  const cu = mesh(roundBox(.38, .34, .12, .06), M.cushion, -.12, .72, -.2); cu.rotation.set(-.25, .2, .12); g.add(cu);
  const th = mesh(roundBox(.26, .06, .6, .025), std({ map: knitTex("#1f5a3a", "#f3e7cf"), roughness: .95 }), .42, .9, .05); g.add(th);
  // a folded knitted throw over the arm
  g.position.set(-2.3, 0, .62); g.rotation.y = .7; scene.add(g);
  // side table with a lantern
  const t = new THREE.Group();
  t.add(mesh(new THREE.CylinderGeometry(.24, .24, .04, 32), M.mantel, 0, .58, 0));
  t.add(mesh(new THREE.CylinderGeometry(.03, .04, .56, 12), M.mantel, 0, .29, 0));
  t.add(mesh(new THREE.CylinderGeometry(.18, .2, .03, 24), M.mantel, 0, .015, 0));
  t.add(mesh(roundBox(.13, .2, .13, .01), new THREE.MeshPhysicalMaterial({ color: "#ffe2a6", transparent: true, opacity: .35, roughness: .1 }), 0, .7, 0, false, false));
  t.add(mesh(new THREE.CylinderGeometry(.03, .03, .08, 12), M.wax, 0, .64, 0));
  t.add(mesh(new THREE.SphereGeometry(.012, 10, 8).scale(1, 2, 1), M.flame, 0, .7, 0, false, false));
  t.add(mesh(new THREE.ConeGeometry(.1, .06, 4).rotateY(Math.PI / 4), M.iron, 0, .83, 0));
  t.add(mesh(new THREE.TorusGeometry(.03, .006, 6, 12), M.iron, 0, .875, 0));
  t.position.set(-1.88, 0, -.95); scene.add(t);
}

/* ---------------- the tree ---------------- */
const TREE_SPOTS = [];
function tree(scene) {
  const g = new THREE.Group(); g.position.set(TREE.x, 0, TREE.z); scene.add(g); parts.tree.push(g);
  const { y0, yt, R } = TREE, Ht = yt - y0;
  g.add(mesh(new THREE.CylinderGeometry(.035, .07, yt, 10), M.trunk, 0, yt / 2, 0));
  // the tree skirt (velvet with a white trim) and a wooden stand under it
  g.add(mesh(new THREE.CylinderGeometry(.92, .98, .03, 64), M.skirt, 0, .015, 0, false, true));
  g.add(mesh(new THREE.TorusGeometry(.97, .03, 10, 80).rotateX(Math.PI / 2), M.fur, 0, .03, 0, false, true));
  g.add(mesh(new THREE.CylinderGeometry(.16, .2, .16, 20), M.basket, 0, .08, 0));
  const radius = (y) => { const t = (y - y0) / Ht; return R * Math.pow(Math.max(0, 1 - t), .9) + .03; };
  // a dark green inner body so the tree is full (gaps show deep needles, never the room behind)
  const inner = new THREE.LatheGeometry([...Array(24)].map((_, i) => { const y = y0 + .05 + (Ht - .1) * i / 23; return new THREE.Vector2(Math.max(.01, radius(y) * .7), y); }), 40);
  g.add(mesh(inner, M.inner, 0, 0, 0, false, true));
  // branches in whorls; along each branch, fir sprigs: some lying along it (any roll), some facing outwards (tufts)
  const fronds = [], plane = new THREE.PlaneGeometry(1, .5);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), mtx = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  const put = (p, xAxis, normal, size, k) => {
    X.copy(xAxis).normalize(); Z.copy(normal).sub(X.clone().multiplyScalar(normal.dot(X))).normalize(); Y.crossVectors(Z, X);
    mtx.makeBasis(X, Y, Z).scale(new THREE.Vector3(size, size, size)).setPosition(p); fronds.push([mtx.clone(), k]);
  };
  const whorls = 30;
  for (let i = 0; i < whorls; i++) {
    const t = i / whorls, y = y0 + Ht * t * .97 + rr(-.015, .015), r = radius(y);
    const nb = Math.max(5, Math.round(6 + 15 * r / R)), a0 = rr(0, 6.28);
    for (let b = 0; b < nb; b++) {
      const a = a0 + b / nb * Math.PI * 2 + rr(-.18, .18), L = r * rr(.9, 1.1), droop = .16 + .1 * (1 - t);
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), side = new THREE.Vector3().crossVectors(UP, dir);
      const steps = Math.max(2, Math.round(L / .06));
      for (let s = 1; s <= steps; s++) {
        const u = s / steps, d = L * u, yy = y - droop * L * u * u + u * .03;
        const p = new THREE.Vector3(dir.x * d, yy, dir.z * d);
        const bd = dir.clone().add(new THREE.Vector3(0, -droop * 2 * u + .03, 0)).normalize();
        const size = (.17 + .12 * (1 - t)) * (1 - u * .3) * rr(.85, 1.15), k = .5 + .55 * u + t * .12 + rr(-.08, .08);
        // along the branch, two sprigs angled to each side, any roll
        for (const sd of [-1, 1]) {
          const ax = bd.clone().add(side.clone().multiplyScalar(sd * rr(.4, .9))).normalize();
          const roll = rr(0, Math.PI), n0 = UP.clone().sub(ax.clone().multiplyScalar(UP.dot(ax))).normalize();
          const n = n0.applyAxisAngle(ax, roll);
          put(p, ax, n, size, k);
        }
        // a tuft facing outwards (what you see from in front of the tree)
        if (u > .45) {
          const n = dir.clone().add(new THREE.Vector3(rr(-.3, .3), rr(-.1, .45), rr(-.3, .3))).normalize();
          const ax = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).cross(n).normalize();
          put(p.clone().add(dir.clone().multiplyScalar(.02)), ax, n, size * rr(.75, 1), k + .08);
        }
        if (s === steps || s === Math.round(steps * .6)) TREE_SPOTS.push({ p: p.clone().add(new THREE.Vector3(TREE.x, -.03, TREE.z)), a, u, t });
      }
    }
  }
  // the very top: a leader shoot made of a few sprigs pointing up
  for (let k = 0; k < 12; k++) { const p = new THREE.Vector3(rr(-.01, .01), yt - .14 + k * .014, rr(-.01, .01)); const n = new THREE.Vector3(Math.sin(k * 2.1), 0, Math.cos(k * 2.1)); put(p, new THREE.Vector3(rr(-.2, .2), 1, rr(-.2, .2)), n, .15 - k * .006, 1.05); }
  const im = new THREE.InstancedMesh(plane, M.needle, fronds.length);
  const col = new THREE.Color();
  fronds.forEach(([m, k], i) => { im.setMatrixAt(i, m); col.setRGB(k * rr(.9, 1.04), k * rr(.95, 1.08), k * rr(.88, 1.0)); im.setColorAt(i, col); });
  im.castShadow = true; im.receiveShadow = true; g.add(im);
  console.log("tree sprigs", fronds.length);
}

/* ---------------- the presents (rendered one by one, apart from the room) ---------------- */
const PAPERS = [
  ["plain", "#a3172b", "#a3172b", "#e7c46a"], ["stripes", "#f1e6cf", "#b11d31", "#2f6b47"], ["plain", "#1f5a3a", "#1f5a3a", "#d6342f"],
  ["stars", "#203a6a", "#e9d08a", "#d9dde6"], ["dots", "#7a1f4e", "#f1d7a8", "#e7c46a"], ["tartan", "#8e1a26", "#173f2b", "#e7c46a"],
  ["plain", "#d8ad4c", "#d8ad4c", "#1f5a3a"], ["snow", "#2b6a8a", "#ffffff", "#f1e6cf"], ["dots", "#f4eee2", "#b11d31", "#b11d31"],
  ["plain", "#5b2a6e", "#5b2a6e", "#e7c46a"], ["stripes", "#245e3e", "#e7c46a", "#a3172b"], ["plain", "#c2512e", "#c2512e", "#f4eee2"]
];
// [angle from the front (deg), distance from the tree's middle, width, depth, height, paper]: a pile hugging the tree
// skirt in two rows, today's present (the "hero") out in front
const SLOTS = [[4, 1.36, .4, .36, .3, 0, "hero"]];
[[-104, .95], [-84, .97], [-64, .94], [-44, .96], [-24, .95], [-3, .92], [20, .95], [41, .96], [61, .94], [81, .97], [101, .95],
 [-92, 1.3], [-72, 1.32], [-52, 1.3], [-32, 1.3], [-14, 1.33], [24, 1.32], [44, 1.3], [64, 1.31], [83, 1.3], [101, 1.33],
 [-124, 1.08], [124, 1.1]].forEach(([a, d], i) => { SLOTS.push([a, d, rr(.17, .26), rr(.16, .23), rr(.12, .25), (i * 5 + 1) % PAPERS.length]); });
function bowMesh(col, s) {
  const g = new THREE.Group(), m = std({ color: col, roughness: .35, metalness: .25 });
  for (const k of [-1, 1]) for (const ry of [0, Math.PI / 2]) { const l = mesh(new THREE.TorusGeometry(.04 * s, .011 * s, 10, 22), m, 0, .034 * s, 0); l.rotation.set(0, ry, 0); l.rotateZ(k * .9); l.translateX(k * .035 * s); l.scale.set(1, .8, .55); g.add(l); }
  for (const k of [-1, 1]) { const tl = mesh(new THREE.BoxGeometry(.022 * s, .004 * s, .09 * s), m, k * .02 * s, .002, .04 * s); tl.rotation.y = k * .5; g.add(tl); }
  g.add(mesh(new THREE.SphereGeometry(.02 * s, 12, 10).scale(1.2, .8, 1), m, 0, .015 * s, 0));
  return g;
}
function giftMesh(slot, opened) {
  const [ang, dist, w, d, h, pi] = slot, P = PAPERS[pi];
  const paper = std({ map: wrapTex(P[0], P[1], P[2]), roughness: .55 });
  const ribM = std({ color: P[3], roughness: .35, metalness: .25 });
  const g = new THREE.Group();
  const lidH = Math.min(.06, h * .25);
  if (!opened) {
    g.add(mesh(roundBox(w, h - lidH * .6, d, .008), paper, 0, (h - lidH * .6) / 2, 0));
    g.add(mesh(roundBox(w + .014, lidH, d + .014, .008), paper, 0, h - lidH / 2, 0));
    g.add(mesh(new THREE.BoxGeometry(w + .018, h + .002, .045), ribM, 0, h / 2, 0));
    g.add(mesh(new THREE.BoxGeometry(.045, h + .002, d + .018), ribM, 0, h / 2, 0));
    const b = bowMesh(P[3], .42 + w * 1.25); b.position.set(0, h + .002, 0); g.add(b);
  } else {
    // an open box: the base (open at the top, tissue paper inside), the lid leaning against it
    const bh = h - lidH * .6, inner = std({ color: shade(P[1], .55), roughness: .8 }), t = .008;
    const box = new THREE.Group(); g.add(box);
    box.add(mesh(new THREE.BoxGeometry(w, t, d), paper, 0, t / 2, 0));
    for (const s of [-1, 1]) { box.add(mesh(new THREE.BoxGeometry(t, bh, d), [paper, paper, paper, paper, paper, paper].map((m, i) => (i === (s < 0 ? 1 : 0) ? inner : m)), s * (w / 2 - t / 2), bh / 2, 0)); box.add(mesh(new THREE.BoxGeometry(w, bh, t), paper, 0, bh / 2, s * (d / 2 - t / 2))); }
    box.add(mesh(new THREE.BoxGeometry(.045, bh + .002, d + .004), ribM, 0, bh / 2, 0).translateY(0));
    // tissue paper peeking out
    const tis = std({ color: "#f6f0e2", roughness: .9, emissive: new THREE.Color("#ffcf7a"), emissiveIntensity: .25 });
    for (let k = 0; k < 6; k++) { const tp = mesh(new THREE.IcosahedronGeometry(rr(.035, .055), 1), tis, rr(-w * .28, w * .28), bh - .015 + rr(0, .02), rr(-d * .28, d * .28)); tp.scale.set(rr(1, 1.6), rr(.5, .9), rr(1, 1.5)); tp.rotation.set(rr(-.6, .6), rr(0, 3), rr(-.6, .6)); box.add(tp); }
    const lid = new THREE.Group();
    lid.add(mesh(roundBox(w + .014, lidH, d + .014, .008), paper, 0, 0, 0));
    lid.add(mesh(new THREE.BoxGeometry(w + .018, lidH + .002, .045), ribM, 0, 0, 0));
    // the lid on the floor beside the box, a little turned
    lid.position.set(w * .5 + (w + .014) * .42, lidH / 2, d * .25); lid.rotation.set(0, .55, 0);
    g.add(lid);
    const b = bowMesh(P[3], .4 + w * 1.1); b.position.set(w * .5 + (w + .014) * .42, lidH, d * .25); b.rotation.set(0, .55, 0); g.add(b);
  }
  const a = ang * Math.PI / 180;
  g.position.set(TREE.x + Math.sin(a) * dist, 0, TREE.z + Math.cos(a) * dist);
  g.rotation.y = ((pi * 37) % 50 - 25) * Math.PI / 180;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/* ---------------- lights, camera ---------------- */
function lights(scene, giftsOnly) {
  scene.add(new THREE.HemisphereLight(0xffe6c8, 0x3a2414, .7));
  const fire = new THREE.PointLight(0xff8a3c, 9, 0, 2); fire.position.set(FIRE.x, .3, FIRE.z - .06); fire.castShadow = true;
  fire.shadow.mapSize.set(2048, 2048); fire.shadow.bias = -.002; fire.shadow.radius = 6; fire.shadow.camera.near = .05; scene.add(fire);
  const fire2 = new THREE.PointLight(0xff9d52, 2.2, 0, 2); fire2.position.set(FIRE.x, .5, FIRE.z + .9); scene.add(fire2);
  const wash = new THREE.PointLight(0xffc890, 2.4, 0, 2); wash.position.set(.4, 2.7, -.6); scene.add(wash);
  const tl = new THREE.PointLight(0xffc27a, 1.6, 0, 2); tl.position.set(TREE.x + .3, 1.5, TREE.z + 1.5); scene.add(tl);
  const lamp = new THREE.PointLight(0xffb057, 1.6, 0, 2); lamp.position.set(-1.88, .72, -.95); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.radius = 5; lamp.shadow.bias = -.003; scene.add(lamp);
  const moon = new THREE.SpotLight(0x9db8ff, 70, 0, .42, .7, 2); moon.position.set((WIN.x0 + WIN.x1) / 2 + .4, 2.9, WALLZ - 1.6); moon.target.position.set(-1.6, 0, .4);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.radius = 4; moon.shadow.bias = -.002; scene.add(moon); scene.add(moon.target);
  if (giftsOnly) { [fire, lamp, moon].forEach((l) => { l.castShadow = false; }); const top = new THREE.DirectionalLight(0xffffff, .01); top.position.set(TREE.x + .4, 6, TREE.z + 2.4); top.target.position.set(TREE.x, 0, TREE.z + .6); top.castShadow = true; top.shadow.mapSize.set(2048, 2048); top.shadow.radius = 9; top.shadow.blurSamples = 16; Object.assign(top.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 12 }); scene.add(top); scene.add(top.target); }
  const fill = new THREE.PointLight(0xffe2c0, 4.2, 0, 2); fill.position.set(.2, 2.2, 3.6); scene.add(fill);
  const ceil = new THREE.PointLight(0xffb870, 1.2, 0, 2); ceil.position.set(-.5, 2.8, .8); scene.add(ceil);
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
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opt.exposure || 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#120a05");
  room(scene); windowPart(scene); fireplace(scene); adventBoard(scene); armchair(scene); tree(scene); lights(scene);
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
  // masks: the object white, everything else black (for the hover glows and the touch areas)
  const black = new THREE.MeshBasicMaterial({ color: 0 }), white = new THREE.MeshBasicMaterial({ color: 0xffffff }), whiteN = new THREE.MeshBasicMaterial({ color: 0xffffff, map: M.needle.map, alphaTest: .45, side: THREE.DoubleSide }), blackN = new THREE.MeshBasicMaterial({ color: 0, map: M.needle.map, alphaTest: .45, side: THREE.DoubleSide });
  const saved = new Map(); scene.traverse((o) => { if (o.isMesh) saved.set(o, o.material); });
  const bg = scene.background; scene.background = new THREE.Color(0);
  out.masks = {};
  for (const k of ["tree", "fire", "advent"]) {
    const mine = new Set(); parts[k].forEach((g) => g.traverse((o) => { if (o.isMesh) mine.add(o); }));
    scene.traverse((o) => { if (o.isMesh) { const n = o.material === M.needle; o.material = mine.has(o) ? (n ? whiteN : white) : (n ? blackN : black); } });
    renderer.shadowMap.enabled = false; renderer.render(scene, cam); out.masks[k] = shot();
  }
  saved.forEach((m, o) => { o.material = m; }); scene.background = bg; renderer.shadowMap.enabled = true; renderer.shadowMap.needsUpdate = true;
  // the presents, one at a time, wrapped and opened, each with its own shadow on an invisible floor
  const gs = new THREE.Scene();
  lights(gs, true);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .5 })); catcher.rotation.x = -Math.PI / 2; catcher.receiveShadow = true; gs.add(catcher);
  renderer.setClearColor(0, 0);
  out.gifts = [];
  for (let i = 0; i < SLOTS.length; i++) {
    for (const opened of [false, true]) {
      const gm = giftMesh(SLOTS[i], opened); gs.add(gm); renderer.render(gs, cam); out.gifts.push({ slot: i, opened, png: shot() }); gs.remove(gm);
    }
  }
  // where everything is, in the picture's 1600 x 1000 units
  const v = (x, y, z) => proj(cam, new THREE.Vector3(x, y, z));
  const camDir = new THREE.Vector3(); cam.getWorldDirection(camDir);
  const toCam = (p) => cam.position.clone().sub(p).normalize();
  const spots = TREE_SPOTS.filter((s) => { const n = new THREE.Vector3(Math.sin(s.a), 0, Math.cos(s.a)); return n.dot(toCam(s.p)) > .45 && s.u > .5; })
    .map((s) => { const q = proj(cam, s.p); return [q[0], q[1], +s.t.toFixed(3)]; });
  const garland = [];
  for (let k = 0; k < 4; k++) {
    const ya = TREE.y0 + (TREE.yt - TREE.y0) * (.8 - k * .19), yb = ya - .2, pts = [];
    for (let s = 0; s <= 40; s++) { const u = s / 40, a = (-80 + 160 * u) * Math.PI / 180, y = ya + (yb - ya) * u - Math.sin(u * Math.PI) * .07; const t = (y - TREE.y0) / (TREE.yt - TREE.y0); const r = TREE.R * Math.pow(Math.max(0, 1 - t), .92) + .04 + .02;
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
    mantel: [v(FIRE.x - FIRE.w / 2, 1.165, FIRE.z + .12), v(FIRE.x + FIRE.w / 2, 1.165, FIRE.z + .12)].flat().filter((_, i) => i % 3 !== 2),
    gifts: SLOTS.map((s, i) => { const a = s[0] * Math.PI / 180; const x = TREE.x + Math.sin(a) * s[1], z = TREE.z + Math.cos(a) * s[1]; const tp = v(x, s[4], z), bt = v(x, 0, z); return { i, hero: s[6] === "hero", top: [tp[0], tp[1]], foot: [bt[0], bt[1]], depth: +(bt[2]).toFixed(5) }; })
  };
  return out;
};
