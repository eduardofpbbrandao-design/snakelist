/* SnakeList events preview - the Midnight Observatory, New Year 2026-2027 (preview key "newyear"; NY-rows, Dec 2026).
   An ES module, imported by events/lounge.js only when someone opens the Observatory (or the midnight moment plays) on
   a device with WebGL; three.js (species/3d/three.module.min.js, vendored) is handed in. Nothing here loads for anyone
   else. Original art: no game's assets, layout or characters are used.

   The place: a moonlit stone terrace on a hilltop, high above a valley with a frozen-blue lake, a small town and a ring
   of snow-capped mountains. On the terrace: the great countdown clock (an ivory face ringed by a golden serpent that
   bites its own tail, a marquee of light bulbs for the year above it and the countdown below), a domed observatory with
   its telescope out of the slit, the Snake Pavilion (the featured species under a glass bell, and the snake ID boards),
   a brass stargazing telescope, lamp posts, a canopy of party lights strung from the clock, golden snake ornaments,
   silver stars, emerald ribbons and banners. Fireworks rise from beyond the lake.

   Camera: a short cinematic entrance (the valley -> a sweep up the hill -> the clock), then four viewpoints (clock,
   valley view, telescope, pavilion) with smooth eased moves; drag / touch / arrow keys only look around a little
   (bounded). Performance: one renderer, a small hand-made bloom, about 150 draw calls (instancing for repeated parts),
   fireworks as one point cloud (CPU physics, a few thousand sparks at most); the quality steps down by itself on slow
   devices (bloom, shadows, resolution); it renders only while visible; reduce motion: no flight, no rockets (a few
   bursts held still).

   create(THREE, opts) -> the world's API (see the end). Units: metres; y is up; the valley is to the north (-z). */
"use strict";

const TAU = Math.PI * 2;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
// value noise + fbm (deterministic, for the terrain)
function hash2(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, z, o) { let s = 0, a = .5, f = 1; for (let i = 0; i < (o || 4); i++) { s += a * noise(x * f, z * f); f *= 2.03; a *= .5; } return s; }

export const VIEWS = {
  // pos, look-at, field of view; the order is the order of the viewpoint buttons
  clock:     { pos: [0, 2.15, 9.6],   at: [0, 4.6, -6],     fov: 50, name: "The clock" },
  valley:    { pos: [1.2, 2.6, -8.2], at: [-14, 9, -160],   fov: 56, name: "The valley" },
  telescope: { pos: [4.4, 2.35, 3.6], at: [9.6, 2.3, -3.4], fov: 50, name: "The telescope" },
  pavilion:  { pos: [-3.6, 2.3, 5.0], at: [-10.4, 1.8, -1.4], fov: 50, name: "The pavilion" }
};

export function create(THREE, o) {
  o = o || {};
  const RM = o.reducedMotion || (() => false);
  const onBurst = o.onBurst || (() => {});
  const phone = Math.min(window.innerWidth, window.innerHeight) < 600 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

  /* ================= renderer ================= */
  const canvas = document.createElement("canvas"); canvas.className = "nw-gl"; canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y";
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }); }
  catch (e) { throw new Error("webgl"); }
  const GL2 = renderer.capabilities.isWebGL2;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.info.autoReset = false;   // (counted per frame, all passes)
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x050818, 1);
  // quality: 2 = everything, 1 = no shadows + lower resolution, 0 = no bloom either (the page steps down by itself)
  let Q = phone ? 1 : 2;
  if (o.quality != null) Q = o.quality;
  let PR = 1;
  function setPR() { PR = Math.min(window.devicePixelRatio || 1, Q >= 2 ? 1.5 : Q === 1 ? 1.15 : .85); renderer.setPixelRatio(PR); }
  setPR();
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const FOG = new THREE.Color(0x2B3560);   // v6.99: a deep night blue (was a lilac haze)
  scene.fog = new THREE.FogExp2(FOG, 0.0021);
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 3000);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const root = new THREE.Group(); scene.add(root);
  function mesh(geo, m, x, y, z, parent) { const r = new THREE.Mesh(geo, m); r.position.set(x || 0, y || 0, z || 0); (parent || root).add(r); keep(geo); return r; }

  /* ================= textures drawn on canvases ================= */
  function canvasTex(w, h, draw, srgb) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
    const t = keep(new THREE.CanvasTexture(c)); if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t._c = c; t._g = g; return t;
  }
  const glowTex = canvasTex(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.2, "rgba(255,255,255,.5)"); r.addColorStop(.5, "rgba(255,255,255,.12)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  function glow(color, size, op) {
    const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op == null ? 1 : op, blending: THREE.AdditiveBlending, depthWrite: false })));
    s.scale.set(size, size, 1); return s;
  }
  const SERIF = 'Georgia, "Times New Roman", serif', SANS = '"SL Outfit", Outfit, Inter, "Segoe UI", Arial, sans-serif';

  /* ================= materials (a stylized palette: midnight navy, moonlit stone, champagne gold, silver, emerald) ================= */
  const std = (p) => keep(new THREE.MeshStandardMaterial(p));
  const M = {
    gold: std({ color: 0xE9C77E, metalness: 1, roughness: .26, emissive: 0x2a1a04, emissiveIntensity: .6 }),
    goldDim: std({ color: 0xB08A4A, metalness: 1, roughness: .4 }),
    silver: std({ color: 0xE4E9F2, metalness: 1, roughness: .2 }),
    stone: std({ color: 0x9E9C9A, metalness: 0, roughness: .78 }),     // v6.99: moonlit limestone, not lilac plastic
    stoneL: std({ color: 0xBCB8B0, metalness: 0, roughness: .72 }),
    stoneD: std({ color: 0x54576A, metalness: 0, roughness: .85 }),
    navy: std({ color: 0x18224F, metalness: .35, roughness: .38 }),
    lacquer: std({ color: 0x0F2A3C, metalness: .5, roughness: .25 }),
    emerald: std({ color: 0x1F8A5E, metalness: .2, roughness: .35, emissive: 0x062a1b, emissiveIntensity: .7 }),
    velvet: std({ color: 0x17694A, metalness: 0, roughness: .9 }),
    ivory: std({ color: 0xF2E8D0, metalness: 0, roughness: .6 }),
    dome: std({ color: 0xBAC4D2, metalness: .85, roughness: .32 }),
    bulb: keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xFFD996).multiplyScalar(3.2), toneMapped: true })),
    warmWin: keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xFFB868).multiplyScalar(1.6) })),
    pine: std({ color: 0x1B3B4A, metalness: 0, roughness: .9 }),
    trunk: std({ color: 0x2A2234, metalness: 0, roughness: 1 }),
    black: std({ color: 0x0C0C12, metalness: .4, roughness: .3 }),
    glass: keep(new THREE.MeshPhysicalMaterial({ color: 0xDDE8FF, metalness: 0, roughness: .05, transmission: 0, transparent: true, opacity: .16, depthWrite: false, envMapIntensity: 2 }))
  };

  /* ================= light ================= */
  const MOON_DIR = new THREE.Vector3(-.42, .52, -1).normalize();
  const hemi = new THREE.HemisphereLight(0x7E90CE, 0x1C1A26, .8); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xB8C6FF, 1.15); moon.position.copy(MOON_DIR).multiplyScalar(60); moon.target.position.set(0, 0, -2); scene.add(moon, moon.target);
  moon.castShadow = true; moon.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 10, far: 140 }); moon.shadow.bias = -.0004; moon.shadow.normalBias = .03;
  // the terrace's own warm light (from the lamps behind the visitor) and a key light on the clock
  const warm = new THREE.DirectionalLight(0xFFC98A, .55); warm.position.set(6, 9, 16); scene.add(warm);
  const clockKey = new THREE.SpotLight(0xFFE2B0, 60, 30, .55, .6, 1.6); clockKey.position.set(0, 9, 3); clockKey.target.position.set(0, 4.6, -6); scene.add(clockKey, clockKey.target);
  // the fireworks light the terrace as they burst
  const flash = new THREE.PointLight(0xFFE0A0, 0, 0, 0); flash.position.set(0, 60, -160); scene.add(flash);

  // an environment for the metals to reflect: a night sky, warm lamps, a bright moon
  (function env() {
    const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
    const box = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: "varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(.10,.08,.16), vec3(.20,.22,.48), smoothstep(-.3,.1,h)); c = mix(c, vec3(.05,.07,.2), smoothstep(.1,.9,h)); gl_FragColor = vec4(c,1.); }" }));
    es.add(box);
    const lamp = (c, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
    lamp(0xffd49a, 12, 4, 10, 6, 3); lamp(0xffd49a, -12, 4, 10, 6, 3); lamp(0xffe6c0, 0, 6, 16, 8, 3); lamp(0xdfe6ff, -10, 16, -20, 5, 5); lamp(0x8090ff, 0, 2, -28, 30, 6);
    const t = pm.fromScene(es, .02).texture; scene.environment = keep(t); pm.dispose();
    es.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });
  })();

  const U = { uTime: { value: 0 } };

  /* ================= the sky: gradient, stars, the Milky Way, the moon, a few clouds ================= */
  (function sky() {
    const m = keep(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: U.uTime, uMoon: { value: MOON_DIR } },
      vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }",
      fragmentShader: [
        "uniform float uTime; uniform vec3 uMoon; varying vec3 vD;",
        "float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }",
        "float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }",
        "float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p*=2.07; a*=.5; } return s; }",
        "vec3 stars(vec3 d, float scale, float th){ vec2 uv = vec2(atan(d.x,d.z), asin(clamp(d.y,-1.,1.)))*scale; vec2 id=floor(uv), f=fract(uv)-.5; float r=h21(id); if(r<th) return vec3(0.);",
        "  vec2 o = vec2(h21(id+3.1), h21(id+7.7))-.5; float dd = length(f-o*.7); float tw = .65+.35*sin(uTime*(1.+r*3.)+r*40.); float b = smoothstep(.09,.0,dd)*tw*(r-th)/(1.-th);",
        "  vec3 c = mix(vec3(.75,.82,1.), vec3(1.,.9,.75), h21(id+1.3)); return c*b*2.6; }",
        "void main(){ vec3 d = normalize(vD); float h = d.y;",
        "  vec3 zen = vec3(.006,.010,.040), mid = vec3(.035,.035,.13), hor = vec3(.13,.10,.30), warm = vec3(.36,.20,.26);",
        "  vec3 c = mix(hor, mid, smoothstep(-.02,.22,h)); c = mix(c, zen, smoothstep(.2,.85,h));",
        "  float tw = pow(max(0.,dot(normalize(vec2(d.x,d.z)), normalize(vec2(.15,-1.)))),6.); c += warm*tw*smoothstep(.25,-.02,h)*.55;",
        // the Milky Way: a soft band across the northern sky
        "  vec3 bandN = normalize(vec3(.55,.35,.76)); float bd = abs(dot(d, bandN)); float mw = smoothstep(.32,.0,bd)*smoothstep(-.02,.25,h);",
        "  float cl = fb(vec2(atan(d.x,d.z)*3., d.y*6.)+3.); c += vec3(.20,.18,.38)*mw*cl*1.1 + vec3(.35,.3,.5)*mw*pow(cl,3.)*.8;",
        "  c += stars(d, 90., .965) * smoothstep(-.02,.12,h) + stars(d, 210., .985)*(.6+mw*1.2) * smoothstep(0.,.15,h);",
        // the moon's halo
        "  float md = max(0., dot(d, uMoon)); c += vec3(.45,.5,.8)*pow(md, 60.)*.55 + vec3(.25,.28,.5)*pow(md,8.)*.25;",
        "  gl_FragColor = vec4(c, 1.); }"
      ].join("\n")
    }));
    const s = mesh(new THREE.SphereGeometry(2400, 48, 24), m); s.renderOrder = -10; s.frustumCulled = false;
    // the moon itself: a lit disc with soft maria
    const disc = canvasTex(256, 256, (g, w) => {
      const r = g.createRadialGradient(w * .44, w * .42, w * .05, w / 2, w / 2, w * .5);
      r.addColorStop(0, "#FFFDF3"); r.addColorStop(.75, "#EDE9DC"); r.addColorStop(.97, "#CFC9BA"); r.addColorStop(1, "rgba(207,201,186,0)");
      g.fillStyle = r; g.beginPath(); g.arc(w / 2, w / 2, w * .48, 0, TAU); g.fill();
      g.fillStyle = "rgba(150,150,170,.22)"; [[.38, .4, .11], [.6, .56, .08], [.5, .68, .06], [.66, .34, .05], [.32, .62, .05]].forEach((p) => { g.beginPath(); g.arc(w * p[0], w * p[1], w * p[2], 0, TAU); g.fill(); });
    });
    const mm = keep(new THREE.SpriteMaterial({ map: disc, fog: false, depthWrite: false, color: new THREE.Color(1.6, 1.6, 1.6) }));
    const ms = new THREE.Sprite(mm); ms.scale.set(90, 90, 1); ms.position.copy(MOON_DIR).multiplyScalar(1600); ms.renderOrder = -9; root.add(ms);
    const mg = glow(0xA8B8FF, 520, .35); mg.material.fog = false; mg.position.copy(ms.position); mg.renderOrder = -9; root.add(mg);
  })();

  /* ================= the land: the hill, the valley, the lake, mountains ================= */
  const LAKE = { x: 40, z: -230, rx: 150, rz: 62, y: -46 };
  function ground(x, z) {
    const r = Math.hypot(x, z), n = r > 0 ? -z / r : 0;
    let h = -1.4;
    h -= smooth(15, 95, r) * (30 + 14 * Math.max(n, 0));
    h += (fbm(x * .012, z * .012) - .5) * 14 * smooth(22, 90, r);
    // the mountains: a ring far away, highest to the north, jagged
    const a = Math.atan2(x, -z), ring = smooth(330, 620, r) * (1 - smooth(900, 1200, r) * .3);
    h += ring * (120 + 150 * Math.pow(fbm(a * 3.2 + 7, r * .002, 5), 1.6) + 60 * Math.max(n, 0)) * (.55 + .45 * Math.max(n, -.2));
    h += ring * (fbm(x * .02, z * .02, 3) - .5) * 40;
    // the lake
    const lx = (x - LAKE.x) / LAKE.rx, lz = (z - LAKE.z) / LAKE.rz, ld = lx * lx + lz * lz;
    if (ld < 2.2) h = lerp(Math.min(h, LAKE.y - 3), h, smooth(.7, 2.2, ld));
    return h;
  }
  const PINES = [];
  (function terrain() {
    const S = 2600, SEG = Q >= 2 ? 240 : 170;
    const g = new THREE.PlaneGeometry(S, S, SEG, SEG); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const low = new THREE.Color(0x203A52), mid = new THREE.Color(0x35406E), rock = new THREE.Color(0x4C5486), snow = new THREE.Color(0xDDE4FA), grass = new THREE.Color(0x1F4552);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = ground(x, z); p.setY(i, y);
      const v = fbm(x * .05, z * .05, 2);
      c.copy(grass).lerp(low, v); c.lerp(mid, smooth(-30, 40, y) * .8); c.lerp(rock, smooth(40, 120, y)); c.lerp(snow, smooth(115, 170, y + (v - .5) * 50));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const t = mesh(g, std({ vertexColors: true, roughness: .95, metalness: 0 }));
    t.receiveShadow = true;
    // pines on the slopes (instanced): a stack of two cones and a trunk
    const r = rng(5), tg = [];
    for (let k = 0; k < 4000 && tg.length < (Q >= 2 ? 900 : 520); k++) {
      const a = r() * TAU, d = 20 + Math.pow(r(), .7) * 420, x = Math.sin(a) * d, z = -Math.cos(a) * d;
      if (Math.abs(x) < 16 && Math.abs(z) < 16) continue;
      const y = ground(x, z); if (y > 70) continue;
      const lx = (x - LAKE.x) / LAKE.rx, lz = (z - LAKE.z) / LAKE.rz; if (lx * lx + lz * lz < 1.25) continue;
      if (fbm(x * .02, z * .02, 2) < .42) continue;
      tg.push([x, y, z, .7 + r() * .9]);
    }
    const cone1 = new THREE.ConeGeometry(1.5, 3.2, 7); cone1.translate(0, 3.2, 0);
    const cone2 = new THREE.ConeGeometry(1.1, 2.6, 7); cone2.translate(0, 4.9, 0);
    const im = new THREE.InstancedMesh(keep(cone1), M.pine, tg.length), im2 = new THREE.InstancedMesh(keep(cone2), M.pine, tg.length);
    const q = new THREE.Object3D();
    tg.forEach((v, i) => { q.position.set(v[0], v[1] - .3, v[2]); q.scale.setScalar(v[3] * 2.2); q.rotation.y = v[0]; q.updateMatrix(); im.setMatrixAt(i, q.matrix); im2.setMatrixAt(i, q.matrix); PINES.push(v); });
    root.add(im, im2);
    // the lake: dark glassy water that mirrors the sky and catches the moon
    const lg = new THREE.CircleGeometry(1, 64); lg.rotateX(-Math.PI / 2); lg.scale(LAKE.rx * 1.3, 1, LAKE.rz * 1.3);
    const lm = keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uMoon: { value: MOON_DIR }, fogColor: { value: FOG }, fogDensity: { value: .0021 } }, fog: true, transparent: false,
      vertexShader: "varying vec3 vW; \n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition; \n#include <fog_vertex>\n}",
      fragmentShader: "uniform float uTime; uniform vec3 uMoon; varying vec3 vW;\n#include <fog_pars_fragment>\nvoid main(){ vec3 v = normalize(cameraPosition - vW); float fr = pow(1.-max(v.y,0.),4.);" +
        " vec3 c = mix(vec3(.01,.018,.05), vec3(.07,.07,.19), fr); vec3 r = reflect(-v, vec3(sin(vW.x*.15+uTime*.6)*.012, 1., cos(vW.z*.2+uTime*.5)*.02));" +
        " vec3 rn = normalize(r); float al = pow(max(0., dot(normalize(rn.xz), normalize(uMoon.xz))), 400.); float m = al*smoothstep(.0,.5,rn.y)*(.45+.55*sin(vW.z*2.3+uTime*2.)*sin(vW.x*1.7-uTime)); c += vec3(.75,.8,1.)*max(m,0.)*1.6 + vec3(.5,.55,.8)*pow(max(0.,dot(rn,uMoon)),30.)*.5; float s = sin(vW.x*.9+uTime)*sin(vW.z*1.3-uTime*.7); c += vec3(.05,.05,.12)*smoothstep(.9,1.,s)*fr;" +
        " gl_FragColor = vec4(c,1.);\n#include <fog_fragment>\n}" }));
    const lake = mesh(lg, lm, LAKE.x, LAKE.y, LAKE.z); lake.renderOrder = -2;
  })();

  /* ================= the town across the lake and the lights in the valley ================= */
  (function town() {
    const r = rng(11), pts = [], cols = [], sz = [];
    const cl = (cx, cz, n, sp) => { for (let i = 0; i < n; i++) { const x = cx + (r() - .5) * sp, z = cz + (r() - .5) * sp * .5; const y = ground(x, z) + 1 + r() * 3; pts.push(x, y, z); const w = r(); cols.push(1, .62 + w * .25, .3 + w * .2); sz.push(1.2 + r() * 2.2); } };
    cl(-120, -330, 160, 140); cl(140, -320, 120, 110); cl(30, -390, 90, 160); cl(-40, -150, 40, 70); cl(170, -150, 30, 60);
    // a road of lamps winding down from the hill to the town
    for (let i = 0; i < 70; i++) { const t = i / 70, x = Math.sin(t * 7) * 30 + t * -100, z = -30 - t * 290, y = ground(x, z) + 1.2; pts.push(x, y, z); cols.push(1, .78, .45); sz.push(1.4); }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); g.setAttribute("aSize", new THREE.Float32BufferAttribute(sz, 1));
    const m = keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uScale: { value: 500 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute vec3 color; attribute float aSize; uniform float uScale; uniform float uTime; varying vec3 vC; varying float vA; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(aSize*uScale/-mv.z, 1.5, 9.); vC = color; vA = .75+.25*sin(uTime*2.+position.x); }",
      fragmentShader: "varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.0,d); gl_FragColor = vec4(vC*(a*a*2.2)*vA, 1.); }" }));
    const p = new THREE.Points(g, m); p.frustumCulled = false; root.add(p); U.town = m.uniforms.uScale;
    // a little church with a lit tower, by the lake
    const cg = new THREE.Group(); cg.position.set(-60, ground(-60, -300), -300); root.add(cg);
    mesh(new THREE.BoxGeometry(10, 8, 18), M.stoneD, 0, 4, 0, cg); mesh(new THREE.BoxGeometry(5, 20, 5), M.stoneD, 0, 10, 10, cg);
    mesh(new THREE.ConeGeometry(3.8, 8, 4), M.navy, 0, 24, 10, cg).rotation.y = Math.PI / 4;
    mesh(new THREE.BoxGeometry(2.4, 3, .2), M.warmWin, 0, 15, 12.6, cg);
  })();

  /* ================= a few soft clouds, lit by the moon ================= */
  const CLOUDS = [];
  (function clouds() {
    const tex = canvasTex(256, 128, (g, w, h) => {
      const r = rng(3);
      for (let i = 0; i < 26; i++) { const x = w * (.15 + r() * .7), y = h * (.45 + r() * .3), rr = h * (.15 + r() * .22); const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    });
    const r = rng(9);
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(.30, .31, .55), transparent: true, opacity: .42, depthWrite: false, fog: false })));
      const a = (-70 + r() * 140) * Math.PI / 180, d = 700 + r() * 500; s.position.set(Math.sin(a) * d, 120 + r() * 160, -Math.cos(a) * d); s.scale.set(420 + r() * 300, 140 + r() * 80, 1);
      s.renderOrder = -8; root.add(s); CLOUDS.push([s, a, d, .002 + r() * .003]);
    }
  })();

  /* ================= the terrace ================= */
  const TR = 13;
  const HOT = [], ANCHORS = {};
  function hot(id, parent, size, pos, anchor) {
    const pr = new THREE.Mesh(keep(new THREE.BoxGeometry(size[0], size[1], size[2])), keep(new THREE.MeshBasicMaterial({ visible: false })));
    pr.position.set(pos[0], pos[1], pos[2]); pr.userData.hot = id; parent.add(pr); HOT.push(pr);
    if (anchor) { const an = new THREE.Object3D(); an.position.set(anchor[0], anchor[1], anchor[2]); parent.add(an); ANCHORS[id] = an; }
    return pr;
  }
  (function floor() {
    // the floor: dark slate flagstones in rings, gold inlay, the serpent ring and the words around it
    const tex = canvasTex(2048, 2048, (g, w) => {
      const c = w / 2, R = w / 2;
      g.fillStyle = "#2A2E52"; g.fillRect(0, 0, w, w);
      const r = rng(4);
      for (let ring = 0; ring < 12; ring++) {
        const r0 = R * (ring / 12), r1 = R * ((ring + 1) / 12), n = 6 + ring * 7;
        for (let k = 0; k < n; k++) {
          const a0 = k / n * TAU + ring * .3, a1 = (k + 1) / n * TAU + ring * .3, v = 38 + r() * 14;
          g.fillStyle = "hsl(" + (232 + r() * 10) + ",26%," + (v * .42) + "%)";
          g.beginPath(); g.arc(c, c, r1 - 2, a0 + .004, a1 - .004); g.arc(c, c, Math.max(0, r0 + 2), a1 - .004, a0 + .004, true); g.closePath(); g.fill();
        }
      }
      g.strokeStyle = "#D9B46A"; g.lineWidth = 7; [.2, .43, .47, .96].forEach((f) => { g.beginPath(); g.arc(c, c, R * f, 0, TAU); g.stroke(); });
      // a compass star of gold and silver
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * TAU, L = R * (k % 4 === 0 ? .42 : k % 2 ? .22 : .32), W = R * (k % 4 === 0 ? .05 : .03);
        g.fillStyle = k % 2 ? "#9FA8C8" : "#E5C680";
        g.beginPath(); g.moveTo(c + Math.cos(a) * L, c + Math.sin(a) * L); g.lineTo(c + Math.cos(a + 1.57) * W, c + Math.sin(a + 1.57) * W); g.lineTo(c + Math.cos(a - 1.57) * W, c + Math.sin(a - 1.57) * W); g.fill();
      }
      g.fillStyle = "#14204A"; g.beginPath(); g.arc(c, c, R * .07, 0, TAU); g.fill();
      // the words in the gold band
      g.fillStyle = "#E5C680"; g.font = "700 46px " + SERIF; g.textAlign = "center"; g.textBaseline = "middle";
      const words = "SNAKELIST ✦ MIDNIGHT OBSERVATORY ✦ MMXXVI – MMXXVII ✦ HAPPY NEW YEAR ✦ ";
      const rr = R * .45, chars = words.split(""), step = TAU / chars.length;
      chars.forEach((ch, i) => { const a = i * step - Math.PI / 2; g.save(); g.translate(c + Math.cos(a) * rr, c + Math.sin(a) * rr); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); });
    });
    const fg = new THREE.CircleGeometry(TR, 96); fg.rotateX(-Math.PI / 2);
    const f = mesh(fg, std({ map: tex, roughness: .55, metalness: 0 }), 0, 0, 0); f.receiveShadow = true;
    // the slab and two steps down to the hill
    const slab = mesh(new THREE.CylinderGeometry(TR, TR + .3, 1.4, 96, 1, true), M.stoneD, 0, -.7, 0); slab.receiveShadow = true;
    mesh(new THREE.TorusGeometry(TR, .12, 8, 128), M.gold, 0, .02, 0).rotation.x = Math.PI / 2;
    const st1 = mesh(new THREE.CylinderGeometry(TR + 1.2, TR + 1.6, .7, 96), M.stone, 0, -1.6, 0); st1.receiveShadow = true;
    mesh(new THREE.CylinderGeometry(TR + 3, TR + 4.5, 2.5, 64), M.stoneD, 0, -3.2, 0);
  })();

  // the balustrade along the valley side (from the pavilion round the north to the telescope)
  (function balustrade() {
    const A0 = -112, A1 = 112, R = TR - .45, prof = [];
    [[0, 0], [.13, 0], [.13, .08], [.08, .14], [.1, .28], [.16, .42], [.1, .62], [.07, .74], [.11, .8], [.11, .86], [0, .86]].forEach((v) => prof.push(new THREE.Vector2(v[0], v[1])));
    const bg = new THREE.LatheGeometry(prof, 10);
    const pos = [];
    for (let a = A0; a <= A1; a += 2.2) { const r2 = a * Math.PI / 180; pos.push([Math.sin(r2) * R, -Math.cos(r2) * R]); }
    const im = new THREE.InstancedMesh(keep(bg), M.stoneL, pos.length), q = new THREE.Object3D();
    pos.forEach((p, i) => { q.position.set(p[0], .1, p[1]); q.updateMatrix(); im.setMatrixAt(i, q.matrix); });
    im.castShadow = true; root.add(im);
    // the base and the rail: arcs
    const arc = (r0, h, y, w, m) => { const g = new THREE.CylinderGeometry(r0 + w / 2, r0 + w / 2, h, 120, 1, true, (180 - A1) * Math.PI / 180 - .02, (A1 - A0) * Math.PI / 180 + .04); const g2 = new THREE.CylinderGeometry(r0 - w / 2, r0 - w / 2, h, 120, 1, true, (180 - A1) * Math.PI / 180 - .02, (A1 - A0) * Math.PI / 180 + .04); const a = mesh(g, m, 0, y, 0); const b = mesh(g2, m, 0, y, 0); b.material = m; g2.scale(-1, 1, -1); b.rotation.y = Math.PI; return [a, b]; };
    const rail = new THREE.TorusGeometry(R, .13, 8, 140, (A1 - A0) * Math.PI / 180); rail.rotateX(Math.PI / 2); rail.rotateY(-(90 + A0) * Math.PI / 180 + Math.PI);
    const rm = mesh(rail, M.stoneL, 0, 1.0, 0); rm.castShadow = true;
    const bm = mesh(rail.clone(), M.stoneL, 0, .1, 0); bm.scale.set(1, .6, 1);
    const gr = new THREE.TorusGeometry(R, .045, 6, 140, (A1 - A0) * Math.PI / 180); gr.rotateX(Math.PI / 2); gr.rotateY(-(90 + A0) * Math.PI / 180 + Math.PI);
    mesh(gr, M.gold, 0, 1.13, 0);
    // pillars with gold finials, and swags of emerald ribbon with gold bows between them
    const PIL = [];
    for (let a = A0; a <= A1 + .1; a += 28) PIL.push(a);
    const pg = new THREE.BoxGeometry(.5, 1.25, .5), fg = new THREE.SphereGeometry(.16, 14, 10);
    PIL.forEach((a) => {
      const r2 = a * Math.PI / 180, x = Math.sin(r2) * R, z = -Math.cos(r2) * R;
      const p = mesh(pg, M.stoneL, x, .62, z); p.rotation.y = -r2; p.castShadow = true;
      mesh(fg, M.gold, x, 1.42, z);
    });
    // ribbon swags: flat tubes that hang between the pillars
    const curves = [];
    for (let i = 0; i < PIL.length - 1; i++) {
      const pts = [];
      for (let k = 0; k <= 16; k++) { const t = k / 16, a = lerp(PIL[i], PIL[i + 1], t) * Math.PI / 180, sag = Math.sin(t * Math.PI) * .32; pts.push(new THREE.Vector3(Math.sin(a) * (R + .16), 1.05 - sag, -Math.cos(a) * (R + .16))); }
      curves.push(new THREE.CatmullRomCurve3(pts));
    }
    curves.forEach((cv) => { const tg = new THREE.TubeGeometry(cv, 32, .07, 6, false); tg.scale(1, 1.6, 1); const m2 = mesh(tg, M.velvet); m2.scale.set(1, 1 / 1.6, 1); m2.position.y = 1.05 * (1 - 1 / 1.6) * 0; });
    PIL.slice(1, -1).forEach((a) => {
      const r2 = a * Math.PI / 180, x = Math.sin(r2) * (R + .3), z = -Math.cos(r2) * (R + .3);
      const bow = new THREE.Group(); bow.position.set(x, 1.0, z); bow.rotation.y = -r2; root.add(bow);
      const lg = new THREE.TorusGeometry(.13, .04, 6, 16); lg.scale(1.4, 1, .6);
      mesh(lg, M.gold, -.14, 0, 0, bow); mesh(lg, M.gold, .14, 0, 0, bow); mesh(new THREE.SphereGeometry(.06, 10, 8), M.gold, 0, 0, 0, bow);
    });
  })();

  /* ================= the great clock ================= */
  const CLOCK = { g: new THREE.Group(), face: null, hands: {}, panel: null, year: null };
  const CL = { x: 0, z: -6, y: 5.0, R: 2.3 };
  (function clock() {
    const g = CLOCK.g; g.position.set(CL.x, 0, CL.z); root.add(g);
    // the plinth: octagonal tiers with gold bands
    const t1 = mesh(new THREE.CylinderGeometry(2.4, 2.7, .6, 8), M.stoneL, 0, .3, 0, g); t1.rotation.y = Math.PI / 8;
    const t2 = mesh(new THREE.CylinderGeometry(1.8, 2.1, .5, 8), M.stone, 0, .85, 0, g); t2.rotation.y = Math.PI / 8;
    mesh(new THREE.TorusGeometry(1.86, .05, 6, 8), M.gold, 0, 1.1, 0, g).rotation.set(Math.PI / 2, 0, Math.PI / 8);
    // the column: navy lacquer, gold rings, flutes
    const col = mesh(new THREE.CylinderGeometry(.62, .78, 2.2, 24), M.navy, 0, 2.2, 0, g); col.castShadow = true;
    [1.2, 2.2, 3.2].forEach((y) => mesh(new THREE.TorusGeometry(y === 2.2 ? .66 : .74, .06, 8, 32), M.gold, 0, y, 0, g).rotation.x = Math.PI / 2);
    // the countdown panel: an arched plaque on the column with the time left, lit from inside
    const pt = canvasTex(1024, 300, () => {});
    CLOCK.panelTex = pt;
    const pm = keep(new THREE.MeshBasicMaterial({ map: pt, transparent: true, color: new THREE.Color(1.25, 1.25, 1.25) }));
    const pg = new THREE.PlaneGeometry(3.4, 1.0);
    const plaque = mesh(new THREE.BoxGeometry(3.7, 1.22, .18), M.navy, 0, 2.15, .82, g); plaque.castShadow = true;
    mesh(new THREE.BoxGeometry(3.82, .07, .22), M.gold, 0, 2.78, .82, g); mesh(new THREE.BoxGeometry(3.82, .07, .22), M.gold, 0, 1.52, .82, g);
    CLOCK.panel = mesh(pg, pm, 0, 2.15, .92, g);
    // the head: a thick drum facing the terrace
    const head = new THREE.Group(); head.position.set(0, CL.y, 0); g.add(head); CLOCK.head = head;
    const drum = mesh(new THREE.CylinderGeometry(CL.R + .22, CL.R + .22, .7, 64), M.navy, 0, 0, -.1, head); drum.rotation.x = Math.PI / 2; drum.castShadow = true;
    mesh(new THREE.TorusGeometry(CL.R + .12, .12, 12, 96), M.gold, 0, 0, .27, head);
    mesh(new THREE.TorusGeometry(CL.R - .1, .04, 8, 96), M.gold, 0, 0, .27, head);
    // the face (drawn): ivory, roman numerals, a ring of stars, the SnakeList S at the centre
    const ft = canvasTex(1024, 1024, (gg, w) => {
      const c = w / 2;
      const rg = gg.createRadialGradient(c, c * .9, 40, c, c, c); rg.addColorStop(0, "#FFF9EA"); rg.addColorStop(.8, "#F1E4C6"); rg.addColorStop(1, "#D8C39A");
      gg.fillStyle = rg; gg.beginPath(); gg.arc(c, c, c, 0, TAU); gg.fill();
      gg.strokeStyle = "#B08A4A"; gg.lineWidth = 6; gg.beginPath(); gg.arc(c, c, c * .9, 0, TAU); gg.stroke(); gg.lineWidth = 2; gg.beginPath(); gg.arc(c, c, c * .78, 0, TAU); gg.stroke();
      for (let k = 0; k < 60; k++) { const a = k / 60 * TAU; gg.lineWidth = k % 5 ? 3 : 8; gg.strokeStyle = k % 5 ? "#7C6A50" : "#14204A"; gg.beginPath(); gg.moveTo(c + Math.sin(a) * c * .9, c - Math.cos(a) * c * .9); gg.lineTo(c + Math.sin(a) * c * (k % 5 ? .855 : .82), c - Math.cos(a) * c * (k % 5 ? .855 : .82)); gg.stroke(); }
      const RN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
      gg.fillStyle = "#14204A"; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.font = "600 74px " + SERIF;
      RN.forEach((s, k) => { const a = k / 12 * TAU; gg.save(); gg.translate(c + Math.sin(a) * c * .68, c - Math.cos(a) * c * .68); gg.rotate(a); gg.fillText(s, 0, 0); gg.restore(); });
      gg.fillStyle = "#B08A4A"; gg.font = "700 30px " + SANS; gg.fillText("SNAKELIST", c, c - c * .34); gg.font = "600 24px " + SANS; gg.fillText("LISBON TIME", c, c + c * .36);
      // a little ring of stars around the centre
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, x = c + Math.sin(a) * c * .22, y = c - Math.cos(a) * c * .22; gg.fillStyle = "#C9A35E"; gg.beginPath(); for (let j = 0; j < 10; j++) { const rr = j % 2 ? 4 : 10, aa = j / 10 * TAU; gg.lineTo(x + Math.sin(aa) * rr, y - Math.cos(aa) * rr); } gg.fill(); }
    });
    const fm = keep(new THREE.MeshStandardMaterial({ map: ft, roughness: .45, metalness: 0, emissive: 0xFFF2D6, emissiveMap: ft, emissiveIntensity: .32 }));
    CLOCK.face = mesh(new THREE.CircleGeometry(CL.R - .1, 64), fm, 0, 0, .26, head);
    // glass over the face
    const gl = mesh(new THREE.SphereGeometry(CL.R * 2.2, 32, 8, 0, TAU, 0, .48), M.glass, 0, 0, -CL.R * 2.2 * Math.cos(.48) + .3, head); gl.rotation.x = Math.PI / 2;
    // the hands: shaped gold (extruded), the second hand thin
    function hand(len, w, tail, depth) {
      const s = new THREE.Shape(); s.moveTo(-w * .5, -tail); s.lineTo(w * .5, -tail); s.lineTo(w * .35, len * .72); s.lineTo(w * .9, len * .78); s.lineTo(0, len); s.lineTo(-w * .9, len * .78); s.lineTo(-w * .35, len * .72); s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelSegments: 1 }); keep(geo);
      const m2 = new THREE.Mesh(geo, M.gold); m2.castShadow = true; return m2;
    }
    const hp = new THREE.Group(); hp.position.z = .3; head.add(hp);
    CLOCK.hands.h = hand(1.15, .14, .25, .03); CLOCK.hands.m = hand(1.65, .1, .3, .03); CLOCK.hands.m.position.z = .035;
    const sh = mesh(new THREE.BoxGeometry(.025, 1.9, .015), keep(new THREE.MeshStandardMaterial({ color: 0x1F8A5E, metalness: .5, roughness: .3 })), 0, .7, .075); sh.geometry.translate(0, 0, 0);
    CLOCK.hands.s = new THREE.Group(); CLOCK.hands.s.add(sh); hp.remove(sh);
    hp.add(CLOCK.hands.h, CLOCK.hands.m, CLOCK.hands.s);
    mesh(new THREE.CylinderGeometry(.09, .09, .14, 16), M.gold, 0, 0, .06, hp).rotation.x = Math.PI / 2;
    // the golden serpent around the rim: it bites its own tail at the top (the ouroboros, a symbol of the turning year)
    (function serpent() {
      const RR = CL.R + .42, pts = [];
      for (let k = 0; k <= 200; k++) { const t = k / 200, a = .2 + t * (TAU - .5); pts.push(new THREE.Vector3(Math.sin(a) * RR, Math.cos(a) * RR, .2 + Math.sin(a * 9) * .05)); }
      const cv = new THREE.CatmullRomCurve3(pts);
      const tg = new THREE.TubeGeometry(cv, 260, .2, 12, false), p = tg.attributes.position, n = tg.attributes.normal, uv = tg.attributes.uv;
      // taper towards the tail; the body is thickest a third of the way round
      for (let i = 0; i < p.count; i++) {
        const t = uv.getX(i), k = (.8 + .2 * Math.sin(t * 9)) * (1 - smooth(.35, 1, t) * .78);
        const ct = cv.getPointAt(Math.min(1, t)); p.setXYZ(i, ct.x + (p.getX(i) - ct.x) * k, ct.y + (p.getY(i) - ct.y) * k, ct.z + (p.getZ(i) - ct.z) * k);
      }
      tg.computeVertexNormals();
      const sc = canvasTex(512, 64, (gg, w, h) => {
        gg.fillStyle = "#E6C179"; gg.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { gg.fillStyle = ((x + y) / 16) % 2 ? "#C59A4E" : "#F4D898"; gg.beginPath(); gg.moveTo(x + 8, y); gg.lineTo(x + 16, y + 8); gg.lineTo(x + 8, y + 16); gg.lineTo(x, y + 8); gg.fill(); }
        gg.fillStyle = "rgba(31,138,94,.85)"; for (let x = 0; x < w; x += 64) gg.fillRect(x + 28, 0, 6, h);
      });
      sc.wrapS = sc.wrapT = THREE.RepeatWrapping; sc.repeat.set(10, 1);
      const sm = keep(new THREE.MeshStandardMaterial({ map: sc, metalness: .95, roughness: .28, emissive: 0x2a1a04, emissiveIntensity: .5 }));
      const body = mesh(tg, sm, 0, 0, 0, head); body.castShadow = true;
      // the head: at the top, its jaws on the tail
      const hd = new THREE.Group(); const end = cv.getPointAt(0), dir = cv.getTangentAt(0); hd.position.copy(end); head.add(hd);
      const sk = mesh(new THREE.SphereGeometry(.3, 20, 14), sm, 0, 0, 0, hd); sk.scale.set(1.5, .75, .95);
      const jaw = mesh(new THREE.SphereGeometry(.22, 16, 10), sm, .2, -.08, 0, hd); jaw.scale.set(1.3, .5, .8);
      const eyeM = keep(new THREE.MeshStandardMaterial({ color: 0x0FA36B, emissive: 0x18D88E, emissiveIntensity: 1.6, metalness: .2, roughness: .2 }));
      mesh(new THREE.SphereGeometry(.07, 12, 8), eyeM, .12, .1, .22, hd); mesh(new THREE.SphereGeometry(.07, 12, 8), eyeM, .12, .1, -.22, hd);
      hd.rotation.z = Math.atan2(-dir.y, -dir.x);
    })();
    // the marquee above: four digits made of light bulbs (5 x 7 each), in a gold frame
    (function marquee() {
      const MG = new THREE.Group(); MG.position.set(0, CL.y + CL.R + 1.45, -.05); g.add(MG); CLOCK.mq = MG;
      const fr = mesh(new THREE.BoxGeometry(4.6, 1.75, .26), M.navy, 0, 0, -.12, MG); fr.castShadow = true;
      const edge = new THREE.Shape(); edge.moveTo(-2.4, -.98); edge.lineTo(2.4, -.98); edge.lineTo(2.4, .98); edge.lineTo(-2.4, .98); edge.closePath();
      const hole = new THREE.Path(); hole.moveTo(-2.25, -.84); hole.lineTo(-2.25, .84); hole.lineTo(2.25, .84); hole.lineTo(2.25, -.84); hole.closePath(); edge.holes.push(hole);
      mesh(new THREE.ExtrudeGeometry(edge, { depth: .1, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2 }), M.gold, 0, 0, -.02, MG);
      // the star on top
      const st = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU, r = i % 2 ? .22 : .55; if (!i) st.moveTo(Math.sin(a) * r, Math.cos(a) * r); else st.lineTo(Math.sin(a) * r, Math.cos(a) * r); }
      const star = mesh(new THREE.ExtrudeGeometry(st, { depth: .12, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 2 }), M.silver, 0, 1.65, -.06, MG);
      CLOCK.star = star; const sg = glow(0xCFE0FF, 2.4, .5); sg.position.set(0, 1.65, .1); MG.add(sg);
      mesh(new THREE.CylinderGeometry(.05, .05, .6, 8), M.gold, 0, 1.15, -.06, MG);
      // the bulbs
      const FONT = { "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"], "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"], "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"] };
      const N = 4 * 35, bg = new THREE.SphereGeometry(.058, 10, 8);   // (v6.99: smaller, softer bulbs - the year reads instead of blooming into one glow)
      const onM = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xFFD27A).multiplyScalar(1.45) }));
      const offM = keep(new THREE.MeshStandardMaterial({ color: 0x1A1D2C, metalness: .15, roughness: .6 }));   // (v6.99: dark, so the lit year stands out)
      const imOn = new THREE.InstancedMesh(keep(bg), onM, N), imOff = new THREE.InstancedMesh(bg, offM, N);
      MG.add(imOn, imOff); CLOCK.bulbs = { on: imOn, off: imOff, FONT, N, text: "" };
    })();
    hot("clock", g, [5.6, 8, 2.2], [0, CL.y - 1, 0], [0, CL.y + CL.R + .4, .4]);
  })();
  function setYearBulbs(txt, k) {
    // k (0..1): how far a change from one year to the next has gone (the bulbs light from left to right)
    const B = CLOCK.bulbs; if (!B) return; const q = new THREE.Object3D(); let on = 0, off = 0;
    const W = .18, Hh = .2, x0 = -(4 * 5 * W + 3 * W) / 2 + W / 2;
    for (let d = 0; d < 4; d++) { const gl = B.FONT[txt[d]] || B.FONT["0"];
      for (let r = 0; r < 7; r++) for (let c2 = 0; c2 < 5; c2++) {
        const x = x0 + (d * 6 + c2) * W, y = (3 - r) * Hh; q.position.set(x, y, .06); q.scale.setScalar(1); q.updateMatrix();
        const lit = gl[r][c2] === "1" && (k == null || (d * 6 + c2) / 23 <= k);
        if (lit) B.on.setMatrixAt(on++, q.matrix); else B.off.setMatrixAt(off++, q.matrix);
      } }
    B.on.count = on; B.off.count = off; B.on.instanceMatrix.needsUpdate = true; B.off.instanceMatrix.needsUpdate = true; B.text = txt;
  }
  setYearBulbs("2026");

  /* ================= lamp posts and the canopy of party lights ================= */
  const LAMPS = [];
  (function lamps() {
    const A = [-150, -110, -70, -30, 30, 70, 110, 150], R = TR - 1.1;
    const pg = new THREE.CylinderGeometry(.06, .09, 3.4, 10), bg = new THREE.CylinderGeometry(.22, .3, .5, 8), lg = new THREE.CylinderGeometry(.18, .12, .48, 6), cg = new THREE.ConeGeometry(.26, .3, 6);
    const pool = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, "rgba(255,200,130,.55)"); r.addColorStop(1, "rgba(255,200,130,0)"); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const poolM = keep(new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    A.forEach((a) => {
      const r2 = a * Math.PI / 180, x = Math.sin(r2) * R, z = -Math.cos(r2) * R, gg = new THREE.Group(); gg.position.set(x, 0, z); root.add(gg);
      mesh(bg, M.navy, 0, .25, 0, gg); const p = mesh(pg, M.gold, 0, 2.1, 0, gg); p.castShadow = true;
      mesh(lg, M.warmWin, 0, 3.95, 0, gg); mesh(cg, M.gold, 0, 4.33, 0, gg); mesh(new THREE.SphereGeometry(.06, 8, 6), M.gold, 0, 4.52, 0, gg);
      const gl = glow(0xFFC27A, 1.5, .55); gl.position.y = 3.95; gg.add(gl);
      const pl = new THREE.Mesh(keep(new THREE.PlaneGeometry(5, 5)), poolM); pl.rotation.x = -Math.PI / 2; pl.position.y = .03; gg.add(pl);
      LAMPS.push(new THREE.Vector3(x, 4.45, z));
    });
  })();
  const BULBS = [], SWING = [];
  (function canopy() {
    // strings of lights from the star above the clock to each lamp post; small snake ornaments and silver stars hang from them
    const top = new THREE.Vector3(CL.x, CL.y + CL.R + 3.0, CL.z - .05), pts = [], cols = [], C = [new THREE.Color(1, .82, .5), new THREE.Color(1, .93, .78), new THREE.Color(.45, 1, .72), new THREE.Color(1, .82, .5)];
    const wires = [];
    LAMPS.forEach((L, i) => {
      const n = 26; const wire = [];
      for (let k = 0; k <= n; k++) { const t = k / n, p = new THREE.Vector3().lerpVectors(top, L, t); p.y -= Math.sin(t * Math.PI) * 1.5; wire.push(p); if (k > 1 && k < n) { pts.push(p.x, p.y - .06, p.z); const c = C[(k + i) % C.length]; cols.push(c.r, c.g, c.b); BULBS.push(p.clone()); } }
      wires.push(wire);
    });
    // the wires
    const wl = []; wires.forEach((w) => { for (let k = 0; k < w.length - 1; k++) wl.push(w[k].x, w[k].y, w[k].z, w[k + 1].x, w[k + 1].y, w[k + 1].z); });
    const wg = keep(new THREE.BufferGeometry()); wg.setAttribute("position", new THREE.Float32BufferAttribute(wl, 3));
    root.add(new THREE.LineSegments(wg, keep(new THREE.LineBasicMaterial({ color: 0x3A3A55, transparent: true, opacity: .7 }))));
    // the bulbs: small spheres, bright enough to bloom
    const bg = new THREE.SphereGeometry(.055, 8, 6), im = new THREE.InstancedMesh(keep(bg), keep(new THREE.MeshBasicMaterial({ color: 0xffffff })), pts.length / 3), q = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < pts.length / 3; i++) { q.position.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]); q.updateMatrix(); im.setMatrixAt(i, q.matrix); c.setRGB(cols[i * 3] * 3.4, cols[i * 3 + 1] * 3.4, cols[i * 3 + 2] * 3.4); im.setColorAt(i, c); }
    root.add(im); CLOCK.canopy = im; CLOCK.canopyCols = cols;
    // hanging ornaments: gold snake baubles and silver stars, every other string
    const orn = [];
    wires.forEach((w, i) => { [9, 17].forEach((k, j) => { if ((i + j) % 2) orn.push({ p: w[k], kind: "star" }); else orn.push({ p: w[k], kind: "bauble" }); }); });
    orn.forEach((x, i) => { const g2 = ornament(x.kind, i); g2.position.copy(x.p); g2.position.y -= .55; root.add(g2); const line = mesh(new THREE.CylinderGeometry(.006, .006, .5, 4), M.goldDim, x.p.x, x.p.y - .27, x.p.z); line.castShadow = false; SWING.push(g2); });
  })();
  // a gold bauble wrapped by a little coiled snake, or a silver star
  function ornament(kind, seed) {
    const g = new THREE.Group();
    if (kind === "star") {
      const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU, r = i % 2 ? .1 : .25; if (!i) s.moveTo(Math.sin(a) * r, Math.cos(a) * r); else s.lineTo(Math.sin(a) * r, Math.cos(a) * r); }
      const geo = keep(new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: true, bevelThickness: .03, bevelSize: .025, bevelSegments: 2 })); geo.center();
      const m = new THREE.Mesh(geo, M.silver); m.castShadow = true; g.add(m);
    } else {
      const b = mesh(new THREE.SphereGeometry(.2, 20, 14), M.gold, 0, 0, 0, g); b.castShadow = true;
      mesh(new THREE.CylinderGeometry(.06, .07, .07, 10), M.silver, 0, .21, 0, g);
      const coil = []; for (let k = 0; k <= 60; k++) { const t = k / 60, a = t * TAU * 1.6; coil.push(new THREE.Vector3(Math.cos(a) * .215, -.14 + t * .26, Math.sin(a) * .215)); }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 60, .028, 6, false), M.emerald, 0, 0, 0, g);
    }
    g.userData.ph = seed * 1.7; return g;
  }

  /* ================= banners flanking the clock ================= */
  const FLAGS = [];
  (function banners() {
    const tex = canvasTex(256, 768, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#13204D"); gr.addColorStop(1, "#0B1433"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#D9B46A"; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 70);
      g.fillStyle = "#1F8A5E"; g.fillRect(14, h - 140, w - 28, 50);
      g.fillStyle = "#D9B46A"; g.font = "700 30px " + SANS; g.textAlign = "center"; g.fillText("SNAKELIST", w / 2, 90);
      // a coiled snake emblem
      g.strokeStyle = "#E9C77E"; g.lineWidth = 16; g.lineCap = "round"; g.beginPath();
      for (let k = 0; k <= 80; k++) { const t = k / 80, a = t * TAU * 1.4 - .6, r = 70 - t * 42; const x = w / 2 + Math.cos(a) * r, y = 300 + Math.sin(a) * r * .9 + t * 40; if (!k) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke(); g.fillStyle = "#E9C77E"; g.beginPath(); g.ellipse(w / 2 + 58, 268, 18, 13, -.4, 0, TAU); g.fill();
      g.font = "700 86px " + SERIF; g.fillText("2027", w / 2, 520);
      g.font = "600 22px " + SANS; g.fillText("HAPPY NEW YEAR", w / 2, h - 108);
      // the swallow-tail end
      g.globalCompositeOperation = "destination-out"; g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2, h - 52); g.lineTo(w, h); g.fill(); g.globalCompositeOperation = "source-over";
    });
    [-1, 1].forEach((s) => {
      const x = s * 5.4, z = -7.2;
      const p = mesh(new THREE.CylinderGeometry(.08, .1, 9, 10), M.gold, x, 4.5, z); p.castShadow = true;
      mesh(new THREE.SphereGeometry(.18, 14, 10), M.gold, x, 9.1, z); mesh(new THREE.CylinderGeometry(.04, .04, 1.9, 6), M.gold, x - s * .9, 8.6, z).rotation.z = Math.PI / 2;
      const bg = new THREE.PlaneGeometry(1.6, 4.8, 8, 16), m = keep(new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .8, transparent: true, alphaTest: .5 }));
      const b = mesh(bg, m, x - s * .9, 6.2, z + .02); b.castShadow = true; b.userData.base = bg.attributes.position.array.slice(); FLAGS.push(b);
    });
  })();

  /* ================= the observatory (the domed tower) ================= */
  (function observatory() {
    const g = new THREE.Group(); g.position.set(-19, 0, -19); root.add(g);
    const R = 6, a0 = Math.atan2(19, 19);   // a0: the side that faces the terrace
    mesh(new THREE.CylinderGeometry(R + 1.4, R + 2.2, 3, 28), M.stoneD, 0, -1.2, 0, g);
    const drum = mesh(new THREE.CylinderGeometry(R, R, 7.4, 48), M.stoneL, 0, 3.7, 0, g); drum.castShadow = true; drum.receiveShadow = true;
    mesh(new THREE.TorusGeometry(R + .1, .16, 8, 72), M.gold, 0, 7.4, 0, g).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(R + .06, .09, 8, 72), M.gold, 0, 3.5, 0, g).rotation.x = Math.PI / 2;
    // pilasters and tall arched windows glowing warm (none where the door is)
    const ag = new THREE.Shape(); ag.moveTo(-.55, 0); ag.lineTo(.55, 0); ag.lineTo(.55, 1.9); ag.absarc(0, 1.9, .55, 0, Math.PI, false); ag.closePath();
    const wg = new THREE.ShapeGeometry(ag, 12), pg = new THREE.BoxGeometry(.34, 7, .34);
    for (let k = 0; k < 12; k++) {
      const a = a0 + (k + .5) / 12 * TAU, x = Math.sin(a) * (R + .02), z = Math.cos(a) * (R + .02);
      if (k !== 11 && k !== 0) { const w = mesh(wg, M.warmWin, x, 4.3, z, g); w.rotation.y = a; }
      const fr = mesh(pg, M.stone, Math.sin(a + TAU / 24) * R, 3.6, Math.cos(a + TAU / 24) * R, g); fr.rotation.y = a;
    }
    // the dome: silver-blue with gold ribs, an open slit and the big telescope looking out of it
    const dome = mesh(new THREE.SphereGeometry(R + .2, 56, 24, 0, TAU, 0, Math.PI / 2), M.dome, 0, 7.4, 0, g); dome.castShadow = true;
    for (let k = 0; k < 12; k++) { const rib = mesh(new THREE.TorusGeometry(R + .25, .05, 6, 40, Math.PI / 2), M.gold, 0, 7.4, 0, g); rib.rotation.order = "YXZ"; rib.rotation.set(0, a0 + Math.PI / 2 + k / 12 * TAU + .26, Math.PI / 2); }
    const slit = mesh(new THREE.SphereGeometry(R + .23, 6, 16, a0 + Math.PI / 2 - .17, .34, 0, 1.3), keep(new THREE.MeshBasicMaterial({ color: 0x070A18, side: THREE.DoubleSide })), 0, 7.4, 0, g);
    const el = 42 * Math.PI / 180, dir = new THREE.Vector3(Math.sin(a0) * Math.cos(el), Math.sin(el), Math.cos(a0) * Math.cos(el));
    const tg = new THREE.Group(); tg.position.set(0, 7.4, 0).addScaledVector(dir, R * .78); tg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(tg);
    mesh(new THREE.CylinderGeometry(.5, .62, 4.4, 28), M.goldDim, 0, 0, 0, tg).castShadow = true;
    mesh(new THREE.TorusGeometry(.55, .08, 8, 28), M.gold, 0, 2.1, 0, tg).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(.6, .06, 8, 28), M.gold, 0, .2, 0, tg).rotation.x = Math.PI / 2;
    mesh(new THREE.ConeGeometry(.26, 1.2, 12), M.gold, 0, 13.6, 0, g); mesh(new THREE.SphereGeometry(.24, 14, 10), M.gold, 0, 13.0, 0, g);
    // a wide arched door to the terrace, open and lit from inside
    const dg = new THREE.Shape(); dg.moveTo(-1, 0); dg.lineTo(1, 0); dg.lineTo(1, 2.2); dg.absarc(0, 2.2, 1, 0, Math.PI, false); dg.closePath();
    const door = mesh(new THREE.ShapeGeometry(dg, 16), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xFFC27A).multiplyScalar(1.5) })), Math.sin(a0) * (R + .03), 0, Math.cos(a0) * (R + .03), g); door.rotation.y = a0;
    const df = new THREE.Shape(); df.moveTo(-1.35, 0); df.lineTo(1.35, 0); df.lineTo(1.35, 2.2); df.absarc(0, 2.2, 1.35, 0, Math.PI, false); df.closePath(); df.holes.push(dg);
    const dfm = mesh(new THREE.ExtrudeGeometry(df, { depth: .2, bevelEnabled: false }), M.gold, Math.sin(a0) * (R - .05), 0, Math.cos(a0) * (R - .05), g); dfm.rotation.y = a0;
    // a banner across the drum: SNAKELIST OBSERVATORY
    const lt = canvasTex(1024, 96, (gg, w, h) => { gg.fillStyle = "#13204D"; gg.fillRect(0, 0, w, h); gg.strokeStyle = "#D9B46A"; gg.lineWidth = 6; gg.strokeRect(4, 4, w - 8, h - 8); gg.fillStyle = "#E9C77E"; gg.font = "700 52px " + SERIF; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.fillText("SNAKELIST OBSERVATORY", w / 2, h / 2 + 3); });
    const band = mesh(new THREE.CylinderGeometry(R + .08, R + .08, .62, 64, 1, true, a0 - .55, 1.1), keep(new THREE.MeshStandardMaterial({ map: lt, roughness: .6, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: lt, emissiveIntensity: .25 })), 0, 6.6, 0, g);
    band.rotation.y = 0; lt.wrapS = THREE.ClampToEdgeWrapping;
    ANCHORS.observatory = new THREE.Object3D(); ANCHORS.observatory.position.set(0, 13, 0); g.add(ANCHORS.observatory);
  })();

  /* ================= the brass telescope (the star quiz) ================= */
  (function telescope() {
    const g = new THREE.Group(); g.position.set(9.4, 0, -3.6); root.add(g);
    mesh(new THREE.CylinderGeometry(.95, 1.1, .25, 28), M.stoneL, 0, .12, 0, g);
    mesh(new THREE.TorusGeometry(.98, .04, 6, 32), M.gold, 0, .25, 0, g).rotation.x = Math.PI / 2;
    const apex = new THREE.Vector3(0, 1.95, 0), up = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + .4, foot = new THREE.Vector3(Math.sin(a) * .72, .25, Math.cos(a) * .72), d = apex.clone().sub(foot), L = d.length();
      const l = mesh(new THREE.CylinderGeometry(.04, .055, L, 8), M.goldDim, 0, 0, 0, g); l.position.copy(foot).addScaledVector(d, .5); l.quaternion.setFromUnitVectors(up, d.normalize()); l.castShadow = true;
    }
    mesh(new THREE.SphereGeometry(.15, 14, 10), M.gold, 0, 1.97, 0, g);
    const dir = new THREE.Vector3(-.22, .6, -.77).normalize();
    const tb = new THREE.Group(); tb.position.set(0, 2.08, 0); tb.quaternion.setFromUnitVectors(up, dir); g.add(tb);
    const t1 = mesh(new THREE.CylinderGeometry(.19, .23, 2.6, 28), M.gold, 0, .45, 0, tb); t1.castShadow = true;
    mesh(new THREE.CylinderGeometry(.26, .26, .4, 28), M.goldDim, 0, 1.72, 0, tb);
    mesh(new THREE.TorusGeometry(.24, .03, 6, 24), M.silver, 0, .95, 0, tb).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(.22, .03, 6, 24), M.silver, 0, .05, 0, tb).rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(.06, .06, .42, 12), M.black, 0, -1.0, 0, tb);
    mesh(new THREE.CylinderGeometry(.045, .045, .7, 10), M.goldDim, .25, .7, 0, tb);
    const lens = mesh(new THREE.CircleGeometry(.23, 28), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(.35, .45, .8) })), 0, 1.93, 0, tb); lens.rotation.x = -Math.PI / 2;
    hot("telescope", g, [2.2, 3.6, 2.2], [0, 1.6, 0], [0, 3.5, 0]);
  })();

  /* ================= the Snake Pavilion: the featured species under glass, and the ID boards ================= */
  (function pavilion() {
    const g = new THREE.Group(); g.position.set(-9.4, 0, -3.0); root.add(g);
    mesh(new THREE.CylinderGeometry(2.7, 2.9, .3, 6), M.stoneL, 0, .15, 0, g).rotation.y = Math.PI / 6;
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; const c = mesh(new THREE.CylinderGeometry(.11, .13, 3.6, 12), M.ivory, Math.sin(a) * 2.35, 2.1, Math.cos(a) * 2.35, g); c.castShadow = true; mesh(new THREE.TorusGeometry(.15, .04, 6, 16), M.gold, Math.sin(a) * 2.35, 3.85, Math.cos(a) * 2.35, g).rotation.x = Math.PI / 2; }
    const roof = mesh(new THREE.ConeGeometry(3.2, 1.7, 6, 1, true), std({ color: 0xD9B46A, metalness: .55, roughness: .55, side: THREE.DoubleSide }), 0, 4.75, 0, g); roof.rotation.y = Math.PI / 6; roof.castShadow = true;
    mesh(new THREE.CylinderGeometry(3.2, 3.2, .2, 6), M.navy, 0, 3.95, 0, g).rotation.y = Math.PI / 6;
    const ceil = mesh(new THREE.CircleGeometry(3.1, 6), keep(new THREE.MeshStandardMaterial({ color: 0x1B2A5E, roughness: .6, emissive: 0x1a1430, side: THREE.DoubleSide })), 0, 3.86, 0, g); ceil.rotation.set(Math.PI / 2, 0, Math.PI / 6);
    mesh(new THREE.SphereGeometry(.22, 12, 8), M.gold, 0, 5.7, 0, g); mesh(new THREE.ConeGeometry(.08, .6, 8), M.gold, 0, 6.05, 0, g);
    // a string of bulbs round the eaves
    const eb = []; for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; eb.push(new THREE.Vector3(Math.sin(a) * 3.0, 3.82 - (k % 6 === 3 ? 0 : 0), Math.cos(a) * 3.0)); }
    const bim = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(.05, 8, 6)), M.bulb, eb.length), q = new THREE.Object3D();
    eb.forEach((p, i) => { q.position.copy(p); q.updateMatrix(); bim.setMatrixAt(i, q.matrix); }); g.add(bim);
    // the plinth, the bell jar and the snake inside it: glossy black with narrow gold rings, coiled on a branch
    mesh(new THREE.CylinderGeometry(.55, .65, 1.1, 24), M.navy, 0, .85, 0, g);
    mesh(new THREE.TorusGeometry(.6, .04, 6, 32), M.gold, 0, 1.4, 0, g).rotation.x = Math.PI / 2;
    const jar = mesh(new THREE.SphereGeometry(.62, 32, 16, 0, TAU, 0, Math.PI / 2), M.glass, 0, 1.75, 0, g);
    mesh(new THREE.CylinderGeometry(.62, .62, .35, 32, 1, true), M.glass, 0, 1.58, 0, g);
    mesh(new THREE.SphereGeometry(.07, 10, 8), M.gold, 0, 2.4, 0, g);
    const br = mesh(new THREE.CylinderGeometry(.04, .06, 1.0, 8), M.trunk, 0, 1.7, 0, g); br.rotation.z = 1.2;
    const sp = []; for (let k = 0; k <= 90; k++) { const t = k / 90, a = t * TAU * 2.2; sp.push(new THREE.Vector3(Math.cos(a) * (.32 - t * .12), 1.52 + t * .42 + Math.sin(a * 2) * .02, Math.sin(a) * (.32 - t * .12))); }
    const scv = new THREE.CatmullRomCurve3(sp);
    const rt = canvasTex(512, 32, (gg, w, h) => { gg.fillStyle = "#0B0B10"; gg.fillRect(0, 0, w, h); gg.fillStyle = "#F2C94C"; for (let x = 0; x < w; x += 24) gg.fillRect(x, 0, 4, h); });
    rt.wrapS = THREE.RepeatWrapping; rt.repeat.set(2, 1);
    const snm = keep(new THREE.MeshStandardMaterial({ map: rt, metalness: .3, roughness: .22 }));
    const tg = new THREE.TubeGeometry(scv, 140, .045, 8, false); const pp = tg.attributes.position, uv = tg.attributes.uv;
    for (let i = 0; i < pp.count; i++) { const t = uv.getX(i), k = Math.min(1, t * 8) * (.7 + .3 * Math.sin(t * Math.PI)); const ct = scv.getPointAt(t); pp.setXYZ(i, ct.x + (pp.getX(i) - ct.x) * k, ct.y + (pp.getY(i) - ct.y) * k, ct.z + (pp.getZ(i) - ct.z) * k); }
    tg.computeVertexNormals(); mesh(tg, snm, 0, 0, 0, g);
    const hp = scv.getPointAt(1), hd = mesh(new THREE.SphereGeometry(.07, 12, 8), snm, hp.x, hp.y, hp.z, g); hd.scale.set(1.4, .8, 1);
    const jl = glow(0xFFE2A0, 1.2, .25); jl.position.set(0, 1.9, 0); g.add(jl);
    hot("species", g, [1.6, 2.2, 1.6], [0, 1.4, 0], [0, 2.75, 0]);
    // the snake ID boards: three framed photo boards on easels beside the pavilion (the photos are drawn by the page)
    const boards = new THREE.Group(); boards.position.set(-1.3, 0, 3.4); boards.rotation.y = .1; g.add(boards); CLOCK.boards = [];
    [-1, 0, 1].forEach((k) => {
      const e = new THREE.Group(); e.position.set(k * 1.05, 0, Math.abs(k) * .25); e.rotation.y = -k * .2; boards.add(e);
      [-1, 1].forEach((s) => { const l = mesh(new THREE.CylinderGeometry(.025, .03, 2.1, 6), M.goldDim, s * .3, 1.0, 0, e); l.rotation.z = s * .08; });
      mesh(new THREE.CylinderGeometry(.025, .03, 2.0, 6), M.goldDim, 0, .95, -.3, e).rotation.x = -.2;
      mesh(new THREE.BoxGeometry(.9, .7, .05), M.gold, 0, 1.55, .02, e);
      const pic = mesh(new THREE.PlaneGeometry(.8, .6), keep(new THREE.MeshBasicMaterial({ color: 0x2A3358 })), 0, 1.55, .05, e); CLOCK.boards.push(pic);
      mesh(new THREE.BoxGeometry(.5, .14, .04), M.navy, 0, 1.12, .03, e);
    });
    hot("idboards", boards, [3.4, 2.2, 1.2], [0, 1.2, .1], [0, 2.25, 0]);
  })();

  /* ================= the hidden golden snakes (the hunt): six little coiled snakes around the terrace ================= */
  const HIDDEN = [
    { id: "c1", p: [12.12, 1.15, -3.25], hint: "On the balustrade, near the telescope" },
    { id: "c2", p: [-10.7, .02, 4.5], hint: "At the foot of a lamp post by the pavilion" },
    { id: "c3", p: [-8.0, .32, -2.0], hint: "Inside the pavilion, beside the bell jar" },
    { id: "c4", p: [1.7, .62, -4.35], hint: "On the step of the clock" },
    { id: "c5", p: [-11.65, 7.12, -11.3], hint: "High on the observatory's gold cornice" },
    { id: "c6", p: [2.18, .2, -12.3], hint: "Between the balusters, looking over the valley" }
  ];
  const HID = {};
  (function hidden() {
    const coil = []; for (let k = 0; k <= 70; k++) { const t = k / 70, a = t * TAU * 1.8; coil.push(new THREE.Vector3(Math.cos(a) * (.2 - t * .08), t * .2, Math.sin(a) * (.2 - t * .08))); }
    const cg = keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 70, .045, 8, false));
    const hm = keep(new THREE.MeshStandardMaterial({ color: 0xFFD27A, metalness: 1, roughness: .2, emissive: 0x8a5a10, emissiveIntensity: .9 }));
    HIDDEN.forEach((h) => {
      const g = new THREE.Group(); g.position.set(h.p[0], h.p[1], h.p[2]); root.add(g);
      const m = new THREE.Mesh(cg, hm); g.add(m);
      const head = new THREE.Mesh(keep(new THREE.SphereGeometry(.06, 10, 8)), hm); head.position.set(Math.cos(TAU * 1.8) * .12, .22, Math.sin(TAU * 1.8) * .12); g.add(head);
      const gl = glow(0xFFD27A, .9, .55); gl.position.y = .1; g.add(gl);
      const pr = new THREE.Mesh(keep(new THREE.SphereGeometry(.55, 8, 6)), keep(new THREE.MeshBasicMaterial({ visible: false }))); pr.userData.hot = "charm:" + h.id; g.add(pr); HOT.push(pr);
      HID[h.id] = { g, found: false, t: -1, pr };
    });
  })();
  function setFound(map) {
    Object.keys(HID).forEach((k) => { const h = HID[k], f = !!(map && map[k]); if (f && !h.found && h.t < 0) { h.g.visible = false; } if (!f) { h.g.visible = true; h.g.scale.setScalar(1); h.t = -1; } h.found = f; h.pr.userData.hot = f ? null : "charm:" + k; });
  }
  function collectAnim(id) { const h = HID[id]; if (!h) return; h.found = true; h.t = 0; h.pr.userData.hot = null; const wp = new THREE.Vector3(); h.g.getWorldPosition(wp); FW.sparkle(wp); }

  /* ================= the New Year snake (v6.99): SnakeList's own green snake, coiled on the clock's plinth in a party hat =================
     A believable snake, not a cartoon: a tapering body with the logo's dark blotches, a flat wedge of a head, small eyes
     and a champagne-gold party hat (the logo's own, with its navy and emerald bands) sitting on the crown of the head. */
  (function partySnake() {
    const g = new THREE.Group(); g.position.set(-1.05, 1.1, -4.95); g.rotation.y = .25; g.scale.setScalar(1.6); root.add(g);
    // the body: a flat coil of about one and a half turns (tail outside), then the neck rising from the middle
    const pts = [];
    for (let k = 0; k <= 60; k++) { const u = k / 60, a = .4 + u * TAU * 1.45, r = .3 - .17 * u; pts.push(new THREE.Vector3(Math.cos(a) * r, .045 + u * .05, Math.sin(a) * r)); }
    const e = pts[pts.length - 1];
    pts.push(new THREE.Vector3(e.x * .4, .17, e.z * .4 + .02), new THREE.Vector3(0, .27, .07), new THREE.Vector3(.01, .33, .15));
    const cv = new THREE.CatmullRomCurve3(pts);
    const tex = canvasTex(512, 32, (gg, w, h) => {
      gg.fillStyle = "#56B34E"; gg.fillRect(0, 0, w, h);
      gg.fillStyle = "#7BCB63"; gg.fillRect(0, h * .42, w, h * .16);                       // a lighter line along the side
      gg.fillStyle = "#1E5A33"; for (let x = 6; x < w; x += 30) { gg.beginPath(); gg.ellipse(x, h * .25, 8, 6, 0, 0, TAU); gg.fill(); gg.beginPath(); gg.ellipse(x + 15, h * .75, 8, 6, 0, 0, TAU); gg.fill(); }
    });
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(5, 1);
    const skin = keep(new THREE.MeshStandardMaterial({ map: tex, roughness: .42, metalness: .05 }));
    const tg = keep(new THREE.TubeGeometry(cv, 150, .05, 10, false)); const pp = tg.attributes.position, uv = tg.attributes.uv;
    for (let i = 0; i < pp.count; i++) {   // taper: a fine tail tip, a slightly slimmer neck
      const t = uv.getX(i), k = Math.min(1, .15 + t * 6) * (t > .86 ? 1 - (t - .86) * 1.6 : 1), c = cv.getPointAt(t);
      pp.setXYZ(i, c.x + (pp.getX(i) - c.x) * k, c.y + (pp.getY(i) - c.y) * k, c.z + (pp.getZ(i) - c.z) * k);
    }
    tg.computeVertexNormals();
    const body = new THREE.Mesh(tg, skin); body.castShadow = true; g.add(body);
    // the head: a slightly flattened wedge, pointing along the end of the neck
    const end = cv.getPointAt(1), dir = cv.getTangentAt(1);
    const H = new THREE.Group(); H.position.copy(end).addScaledVector(dir, .035); H.lookAt(H.position.clone().add(dir)); g.add(H);
    const hm = keep(new THREE.MeshStandardMaterial({ color: 0x56B34E, roughness: .4, metalness: .05 }));
    const head = new THREE.Mesh(keep(new THREE.SphereGeometry(.06, 18, 12)), hm); head.scale.set(1.05, .62, 1.6); head.position.z = .04; H.add(head);
    const eyeM = keep(new THREE.MeshStandardMaterial({ color: 0x0E2016, roughness: .15, metalness: .2 }));
    [-1, 1].forEach((s) => { const ey = new THREE.Mesh(keep(new THREE.SphereGeometry(.0125, 10, 8)), eyeM); ey.position.set(s * .052, .018, .06); H.add(ey); });
    // the party hat on the crown of the head, tilted back a little
    const ht = canvasTex(256, 128, (gg, w, h) => {
      const gr = gg.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#C9A866"); gr.addColorStop(.5, "#F4E3B2"); gr.addColorStop(1, "#C9A866");
      gg.fillStyle = gr; gg.fillRect(0, 0, w, h);
      gg.fillStyle = "#14224A"; gg.fillRect(0, h * .62, w, h * .12); gg.fillStyle = "#1F7A55"; gg.fillRect(0, h * .3, w, h * .09);
      gg.strokeStyle = "rgba(255,250,235,.7)"; gg.lineWidth = 2; for (let y = 8; y < h; y += 16) { gg.beginPath(); gg.moveTo(0, y); gg.lineTo(w, y); gg.stroke(); }
    });
    const hat = new THREE.Group(); hat.position.set(0, .046, .005); hat.rotation.x = -.22; hat.scale.setScalar(1.3); H.add(hat);   // (big enough to read from the clock view)
    const cone = new THREE.Mesh(keep(new THREE.ConeGeometry(.042, .13, 24, 1, true)), keep(new THREE.MeshStandardMaterial({ map: ht, roughness: .5, metalness: .15, side: THREE.DoubleSide }))); cone.position.y = .065; hat.add(cone);
    const brim = new THREE.Mesh(keep(new THREE.TorusGeometry(.042, .007, 6, 24)), M.silver); brim.rotation.x = Math.PI / 2; brim.position.y = .002; hat.add(brim);
    const top = new THREE.Mesh(keep(new THREE.SphereGeometry(.012, 10, 8)), M.gold); top.position.y = .133; hat.add(top);
  })();

  /* ================= bloom (a small hand-made one: bright pass, blur, add) ================= */
  const POST = (function () {
    const rtT = { type: THREE.HalfFloatType, depthBuffer: true };
    const sceneRT = new THREE.WebGLRenderTarget(4, 4, Object.assign({ samples: GL2 ? (phone ? 2 : 4) : 0 }, rtT));   // (v6.99: 2x MSAA on phones - cheaper)
    const a1 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), b1 = a1.clone(), a2 = a1.clone(), b2 = a1.clone();
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); const sc = new THREE.Scene(); sc.add(quad);
    const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }";
    const bright = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, th: { value: .9 } }, vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: "uniform sampler2D t; uniform float th; varying vec2 vUv; void main(){ vec3 c = texture2D(t,vUv).rgb; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(th, th+1.2, l), 1.); }" });
    const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: "uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t,vUv).rgb*.227; c += (texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c += (texture2D(t,vUv+d*3.23).rgb+texture2D(t,vUv-d*3.23).rgb)*.07; gl_FragColor = vec4(c,1.); }" });
    const comp = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, b1: { value: null }, b2: { value: null }, k: { value: .9 }, vig: { value: .32 } }, vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: "uniform sampler2D t, b1, b2; uniform float k, vig; varying vec2 vUv; void main(){ vec3 c = texture2D(t,vUv).rgb + (texture2D(b1,vUv).rgb*.7 + texture2D(b2,vUv).rgb*1.1)*k; vec2 q = vUv-.5; c *= 1. - vig*dot(q,q)*2.2; gl_FragColor = vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
    comp.toneMapped = true;
    function size(w, h) { sceneRT.setSize(w, h); const w1 = Math.max(1, w >> 2), h1 = Math.max(1, h >> 2); a1.setSize(w1, h1); b1.setSize(w1, h1); a2.setSize(Math.max(1, w1 >> 1), Math.max(1, h1 >> 1)); b2.setSize(Math.max(1, w1 >> 1), Math.max(1, h1 >> 1)); }
    function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(sc, cam); }
    function render() {
      renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
      bright.uniforms.t.value = sceneRT.texture; pass(bright, a1);
      blur.uniforms.t.value = a1.texture; blur.uniforms.d.value.set(1 / a1.width, 0); pass(blur, b1);
      blur.uniforms.t.value = b1.texture; blur.uniforms.d.value.set(0, 1 / a1.height); pass(blur, a1);
      blur.uniforms.t.value = a1.texture; blur.uniforms.d.value.set(2 / a1.width, 0); pass(blur, b2);
      blur.uniforms.t.value = b2.texture; blur.uniforms.d.value.set(0, 2 / a2.height); pass(blur, a2);
      blur.uniforms.t.value = a2.texture; blur.uniforms.d.value.set(1 / a2.width, 0); pass(blur, b2);
      blur.uniforms.t.value = b2.texture; blur.uniforms.d.value.set(0, 1 / a2.height); pass(blur, a2);
      comp.uniforms.t.value = sceneRT.texture; comp.uniforms.b1.value = a1.texture; comp.uniforms.b2.value = a2.texture; pass(comp, null);
    }
    function dispose() { [sceneRT, a1, b1, a2, b2].forEach((x) => x.dispose()); [bright, blur, comp].forEach((x) => x.dispose()); quad.geometry.dispose(); }
    return { size, render, dispose, comp };
  })();

  /* ================= fireworks: elegant shells over the lake ================= */
  const FW = (function () {
    const MAX = phone ? 3500 : 7000;
    const P = new Float32Array(MAX * 3), V = new Float32Array(MAX * 3), C = new Float32Array(MAX * 3), A = new Float32Array(MAX), S = new Float32Array(MAX);
    const life = new Float32Array(MAX), max = new Float32Array(MAX), drag = new Float32Array(MAX), grav = new Float32Array(MAX), kind = new Uint8Array(MAX), base = new Float32Array(MAX * 3), trail = new Float32Array(MAX);
    let n = 0;
    const g = keep(new THREE.BufferGeometry());
    const pa = new THREE.BufferAttribute(P, 3), ca = new THREE.BufferAttribute(C, 3), aa = new THREE.BufferAttribute(A, 1), sa = new THREE.BufferAttribute(S, 1);
    // only the live part of each buffer is sent to the GPU
    const upd = (n) => { for (const [at, k] of [[pa, 3], [ca, 3], [aa, 1], [sa, 1]]) { at.clearUpdateRanges(); at.addUpdateRange(0, Math.max(1, n * k)); } };
    [pa, ca, aa, sa].forEach((x) => x.setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("position", pa); g.setAttribute("color", ca); g.setAttribute("aA", aa); g.setAttribute("aS", sa);
    const mat = keep(new THREE.ShaderMaterial({ uniforms: { uScale: { value: 600 }, uMirror: { value: 0 }, uLake: { value: new THREE.Vector4(LAKE.x, LAKE.z, LAKE.rx * 1.25, LAKE.rz * 1.25) }, uLY: { value: LAKE.y } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute vec3 color; attribute float aA; attribute float aS; uniform float uScale, uMirror, uLY; uniform vec4 uLake; varying vec3 vC; varying float vA;" +
        " void main(){ vec3 p = position; float a = aA; if(uMirror > .5){ p.y = 2.*uLY - p.y; vec2 l = (p.xz-uLake.xy)/uLake.zw; a *= .32*step(dot(l,l),1.); }" +
        " vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(aS*uScale/-mv.z, 1., 18.); vC = color; vA = a; }",
      fragmentShader: "varying vec3 vC; varying float vA; void main(){ if(vA < .003) discard; float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.0,d); a = a*a; float core = smoothstep(.18,.0,d); gl_FragColor = vec4((vC*a + vec3(core)*.6*a)*vA, 1.); }" }));
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; root.add(pts);
    const mm = mat.clone(); mm.uniforms = THREE.UniformsUtils.clone(mat.uniforms); mm.uniforms.uMirror.value = 1; keep(mm);
    const mir = new THREE.Points(g, mm); mir.frustumCulled = false; root.add(mir);
    const PAL = [
      [[1, .82, .45], [1, .95, .8]],         // champagne gold
      [[.9, .93, 1], [.75, .82, 1]],         // silver
      [[1, .78, .38], [.36, 1, .66]],        // gold and emerald
      [[.95, .7, 1], [1, .9, .7]],           // soft rose-violet and gold
      [[.55, .85, 1], [1, 1, 1]]             // ice blue and white
    ];
    function add(x, y, z, vx, vy, vz, c, l, sz, dr, gr, k) {
      if (n >= MAX) return -1; const i = n++;
      P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz;
      base[i * 3] = c[0]; base[i * 3 + 1] = c[1]; base[i * 3 + 2] = c[2]; life[i] = 0; max[i] = l; S[i] = sz; drag[i] = dr; grav[i] = gr; kind[i] = k; A[i] = 1; trail[i] = 0; return i;
    }
    function kill(i) { const j = --n; if (i === j) return; for (let c = 0; c < 3; c++) { P[i * 3 + c] = P[j * 3 + c]; V[i * 3 + c] = V[j * 3 + c]; base[i * 3 + c] = base[j * 3 + c]; C[i * 3 + c] = C[j * 3 + c]; } A[i] = A[j]; S[i] = S[j]; life[i] = life[j]; max[i] = max[j]; drag[i] = drag[j]; grav[i] = grav[j]; kind[i] = kind[j]; trail[i] = trail[j]; }
    const pending = [];   // rockets: {i, burstAt, type, pal}
    const r = Math.random;
    function where() { return [LAKE.x - 150 + r() * 260, LAKE.z - 30 + r() * 80]; }
    function launch(type, pal, at) {
      const w = at || where(), y0 = LAKE.y + 2, h = 70 + r() * 60;
      const t = 2.0 + r() * .5;   // straight up, slowing towards the top
      pending.push({ x: w[0], z: w[1], vx: (r() - .5) * 4, vz: (r() - .5) * 3, y: y0, type: type || pickType(), pal: pal || PAL[(r() * PAL.length) | 0], t: 0, dur: t, y0, h });
    }
    function pickType() { const x = r(); return x < .3 ? "peony" : x < .52 ? "willow" : x < .7 ? "ring" : x < .86 ? "chrys" : "serpent"; }
    function burst(x, y, z, type, pal) {
      flashAt(x, y, z, pal[0]); onBurst(type);
      const big = 1 + r() * .3;
      if (type === "ring") {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 1.2 - .6 + Math.PI / 2, r() * TAU, 0)), v = new THREE.Vector3();
        for (let k = 0; k < 90; k++) { const a = k / 90 * TAU; v.set(Math.cos(a), Math.sin(a), 0).multiplyScalar(34 * big).applyQuaternion(q); add(x, y, z, v.x, v.y, v.z, pal[k % 2 ? 1 : 0], 2.2 + r() * .4, 2.0, 1.4, 4, 2); }
        for (let k = 0; k < 40; k++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); add(x, y, z, Math.cos(a) * s * 8, u * 8, Math.sin(a) * s * 8, pal[1], 1.6, 1.6, 1.6, 4, 2); }
        return;
      }
      if (type === "serpent") {
        // a golden serpent drawn across the sky: a bright head that winds along a curve, leaving glittering scales
        const dir = r() < .5 ? 1 : -1; SERP.push({ x, y, z, t: 0, dir, pal, last: 0 });
        for (let k = 0; k < 50; k++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); add(x, y, z, Math.cos(a) * s * 10, u * 10, Math.sin(a) * s * 10, pal[1], 1.2, 1.6, 1.8, 3, 2); }
        return;
      }
      const N = type === "willow" ? 190 : type === "chrys" ? 210 : 200, sp = (type === "willow" ? 27 : 40) * big;
      for (let k = 0; k < N; k++) {
        // evenly spread directions (a Fibonacci sphere), a little jitter
        const yy = 1 - (k + .5) / N * 2, rr = Math.sqrt(1 - yy * yy), a = k * 2.39996 + r() * .05, s = sp * (.92 + r() * .1);
        const c = type === "peony" ? pal[k % 5 ? 0 : 1] : pal[0];
        const i = add(x, y, z, Math.cos(a) * rr * s, yy * s, Math.sin(a) * rr * s, c, type === "willow" ? 3.8 + r() : 2.2 + r() * .6, type === "willow" ? 2.6 : 3.0, type === "willow" ? 1.9 : 1.3, type === "willow" ? 6 : 5, type === "chrys" ? 3 : type === "willow" ? 4 : 2);
        if (i >= 0 && type !== "peony") trail[i] = 1;
      }
      // a core of white glitter
      for (let k = 0; k < 24; k++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), v = 8 + r() * 8; add(x, y, z, Math.cos(a) * s * v, u * v, Math.sin(a) * s * v, [.9, .85, .7], 1.3 + r(), 1.6, 1.5, 4, 5); }
    }
    const SERP = [];
    let flashC = new THREE.Color(), flashI = 0;
    function flashAt(x, y, z, c) { flash.position.set(x, y, z); flashC.setRGB(c[0], c[1], c[2]); flash.color.copy(flashC); flashI = 1; }
    function sparkle(p) { for (let k = 0; k < 60; k++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), v = 1.2 + r() * 1.8; add(p.x, p.y + .1, p.z, Math.cos(a) * s * v, u * v + 1.2, Math.sin(a) * s * v, k % 3 ? [1, .85, .45] : [1, 1, 1], .9 + r() * .6, .32, 2.2, 1.6, 5); } }
    let auto = false, next = 0, rate = 3.2;
    function update(dt, t) {
      if (auto && t > next && !RM() && !cam.intro) { launch(); if (r() < .35) setTimeout(() => launch(), 260); next = t + rate * (.6 + r() * .8); }
      for (let k = pending.length - 1; k >= 0; k--) {
        const p = pending[k]; p.t += dt; const f = Math.min(1, p.t / p.dur);
        p.y = p.y0 + p.h * (1 - (1 - f) * (1 - f)); p.x += p.vx * dt; p.z += p.vz * dt;
        add(p.x, p.y, p.z, 0, 0, 0, [1.3, 1, .6], .045, 2.4, 0, 0, 7);
        if (r() < .9) add(p.x + (r() - .5) * .3, p.y - .5, p.z, (r() - .5) * .6, -1 - r() * 2, (r() - .5) * .6, [1, .7, .35], .5 + r() * .4, 1.3, 2, 3, 6);
        if (f >= 1) { pending.splice(k, 1); burst(p.x, p.y, p.z, p.type, p.pal); }
      }
      for (let k = SERP.length - 1; k >= 0; k--) {
        const s = SERP[k]; s.t += dt; const tt = s.t;
        const hx = s.x + s.dir * (tt * 32 - 30), hy = s.y + Math.sin(tt * 4.2) * 9 - tt * 4, hz = s.z + Math.cos(tt * 2.1) * 6;
        for (let j = 0; j < 6; j++) add(hx + (r() - .5), hy + (r() - .5), hz, (r() - .5) * 1.5, (r() - .5) * 1.5 - .5, (r() - .5) * 1.5, (j % 2 ? s.pal[1] : [1, .84, .45]), 1.6 + r() * .8, 2.0, 2.5, 1.2, 5);
        add(hx, hy, hz, 0, 0, 0, [1, 1, .9], .12, 4.2, 0, 0, 7);
        if (tt > 2.2) SERP.splice(k, 1);
      }
      for (let i = n - 1; i >= 0; i--) {
        life[i] += dt; if (life[i] >= max[i]) { kill(i); continue; }
        if (kind[i] === 8) continue;
        const d = Math.exp(-drag[i] * dt);
        V[i * 3] *= d; V[i * 3 + 1] = V[i * 3 + 1] * d - grav[i] * dt; V[i * 3 + 2] *= d;
        P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
        const f = life[i] / max[i]; let a = Math.pow(1 - f, 1.6);
        if (kind[i] === 5) a *= .35 + .65 * (Math.sin(t * 40 + i) > .2 ? 1 : .15);
        if (kind[i] === 4 || kind[i] === 3) { a *= 1.2; }
        // the willow and chrysanthemum leave a fine trail of sparks behind them
        if (trail[i] && r() < (kind[i] === 4 ? .32 : .22) && f < .8) add(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], V[i * 3] * .1, V[i * 3 + 1] * .1 - .6, V[i * 3 + 2] * .1, [base[i * 3] * .9, base[i * 3 + 1] * .75, base[i * 3 + 2] * .55], kind[i] === 4 ? 1.4 : .8, 1.4, 2.4, 2.8, 6);
        A[i] = a; const heat = 1 + Math.max(0, 1 - f * 5) * .7;
        C[i * 3] = base[i * 3] * heat * 1.9; C[i * 3 + 1] = base[i * 3 + 1] * heat * 1.9; C[i * 3 + 2] = base[i * 3 + 2] * heat * 1.9;
      }
      g.setDrawRange(0, n); pa.needsUpdate = ca.needsUpdate = aa.needsUpdate = sa.needsUpdate = true;
      upd(n);
      flashI *= Math.exp(-dt * 3.2); flash.intensity = flashI * 1.6;
      return n > 0 || pending.length > 0 || SERP.length > 0;
    }
    // reduce motion: a few bursts, drawn once and held still
    function still() {
      n = 0; pending.length = 0; SERP.length = 0;
      [[-60, 95, LAKE.z - 10, 0], [50, 118, LAKE.z + 10, 1], [140, 90, LAKE.z - 20, 2]].forEach((b) => {
        const pal = PAL[b[3]];
        for (let k = 0; k < 140; k++) { const yy = 1 - (k + .5) / 140 * 2, rr = Math.sqrt(1 - yy * yy), a = k * 2.39996, s = 18; const i = add(b[0] + Math.cos(a) * rr * s, b[1] + yy * s, b[2] + Math.sin(a) * rr * s, 0, 0, 0, pal[k % 4 ? 0 : 1], 1e9, 2.2, 0, 0, 8); if (i >= 0) { A[i] = .8; C[i * 3] = pal[0][0] * 2; C[i * 3 + 1] = pal[0][1] * 2; C[i * 3 + 2] = pal[0][2] * 2; } }
      });
      g.setDrawRange(0, n); pa.needsUpdate = ca.needsUpdate = aa.needsUpdate = sa.needsUpdate = true; upd(n);
    }
    function clear() { n = 0; pending.length = 0; SERP.length = 0; g.setDrawRange(0, 0); }
    return { update, launch, burst, sparkle, still, clear, set auto(v) { auto = !!v; next = 0; }, get auto() { return auto; }, set rate(v) { rate = v; }, count: () => n, uniforms: [mat.uniforms.uScale, mm.uniforms.uScale] };
  })();

  /* ================= confetti for the midnight moment (gold and silver flakes over the terrace) ================= */
  const CONF = (function () {
    const N = phone ? 260 : 520, geo = keep(new THREE.PlaneGeometry(.07, .12)), m = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .9, roughness: .3, side: THREE.DoubleSide, emissive: 0x332200, emissiveIntensity: .4 }));
    const im = new THREE.InstancedMesh(geo, m, N); im.visible = false; im.frustumCulled = false; root.add(im);
    const st = [], q = new THREE.Object3D(), c = new THREE.Color(), cols = [0xF4D898, 0xE4E9F2, 0xE9C77E, 0x3BC48A, 0xFFFFFF];
    for (let i = 0; i < N; i++) { st.push({ x: 0, y: -10, z: 0, vy: 0, ph: Math.random() * TAU, sp: 1 + Math.random() * 2 }); c.set(cols[i % cols.length]); im.setColorAt(i, c); }
    let on = false;
    function start() { on = true; im.visible = true; st.forEach((s) => { s.x = (Math.random() - .5) * 18; s.z = -6 + (Math.random() - .5) * 14; s.y = 9 + Math.random() * 9; s.vy = -(.6 + Math.random() * .8); }); }
    function stop() { on = false; im.visible = false; }
    function update(dt, t) {
      if (!on) return false; let alive = 0;
      st.forEach((s, i) => { s.y += s.vy * dt; s.x += Math.sin(t * s.sp + s.ph) * dt * .6; if (s.y > -.2) alive++; q.position.set(s.x, Math.max(.02, s.y), s.z); q.rotation.set(t * s.sp + s.ph, t * 1.3 + s.ph, 0); q.updateMatrix(); im.setMatrixAt(i, q.matrix); });
      im.instanceMatrix.needsUpdate = true; if (!alive) stop(); return on;
    }
    return { start, stop, update };
  })();

  /* ================= camera: the entrance, the viewpoints, looking around ================= */
  const cam = { pos: new THREE.Vector3(), at: new THREE.Vector3(), fov: 50, view: "clock", yaw: 0, pitch: 0, ty: 0, tp: 0, move: null, intro: null };
  function vec(a) { return new THREE.Vector3(a[0], a[1], a[2]); }
  const fovOf = (v) => v.fovN || v.fov;
  function placeAt(id) { const v = VIEWS[id]; cam.pos.copy(vec(v.pos)); cam.at.copy(vec(v.at)); cam.fov = fovOf(v); cam.view = id; }
  placeAt("clock");
  function goTo(id, instant) {
    if (!VIEWS[id]) return; cam.intro = null;
    cam.ty = 0; cam.tp = 0;
    if (instant || RM()) { placeAt(id); cam.yaw = cam.pitch = 0; cam.move = null; return; }
    const v = VIEWS[id], p0 = cam.pos.clone(), a0 = cam.at.clone(), p1 = vec(v.pos), a1 = vec(v.at);
    // a gentle arc: the middle of the move lifts a little, so the camera glides rather than slides
    const mid = p0.clone().lerp(p1, .5); mid.y += Math.min(2.2, p0.distanceTo(p1) * .12);
    cam.move = { c: new THREE.QuadraticBezierCurve3(p0, mid, p1), a0, a1, f0: cam.fov, f1: fovOf(v), t: 0, d: clamp(p0.distanceTo(p1) * .12 + 1.4, 1.6, 2.8), yaw0: cam.yaw, pitch0: cam.pitch };
    cam.view = id;
  }
  // the cinematic entrance: high over the valley, along the lake, up the hill and onto the terrace, ending at the clock
  const INTRO = { d: 9.5,
    path: new THREE.CatmullRomCurve3([vec([150, 70, -330]), vec([90, 40, -170]), vec([34, 18, -62]), vec([17, 9.5, -12]), vec([8.5, 4.6, 6.5]), vec(VIEWS.clock.pos)], false, "centripetal", .5),
    look: new THREE.CatmullRomCurve3([vec([-15, 6, -15]), vec([-12, 5, -12]), vec([-6, 5, -8]), vec([0, 5, -6]), vec(VIEWS.clock.at), vec(VIEWS.clock.at)], false, "centripetal", .5) };
  function intro(done) {
    if (RM()) { placeAt("clock"); if (done) done(); return; }
    cam.move = null; cam.yaw = cam.pitch = cam.ty = cam.tp = 0; cam.view = "clock"; cam.intro = { t: 0, done }; FW.clear();
  }
  function skipIntro() { if (!cam.intro) return; const d = cam.intro.done; cam.intro = null; placeAt("clock"); if (d) d(); }
  function look(dy, dp) { cam.ty = clamp(cam.ty + dy, -.6, .6); cam.tp = clamp(cam.tp + dp, -.22, .3); }
  function updateCam(dt) {
    let moving = false;
    if (cam.intro) {
      const it = cam.intro; it.t += dt; const f = clamp(it.t / INTRO.d, 0, 1), e = f < .5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      // ease in and out, but keep moving in the middle (the path is long)
      const s = clamp(.5 * e + .5 * (1 - Math.pow(1 - f, 2.2)) * (f < 1 ? 1 : 1), 0, 1);
      cam.pos.copy(INTRO.path.getPointAt(s)); cam.at.copy(INTRO.look.getPointAt(Math.min(1, s * 1.05))); cam.fov = lerp(fovOf(VIEWS.clock) * .84, fovOf(VIEWS.clock), smooth(.6, 1, f));
      if (f >= 1) { const d = it.done; cam.intro = null; placeAt("clock"); if (d) d(); }
      moving = true;
    } else if (cam.move) {
      const m = cam.move; m.t += dt; const f = clamp(m.t / m.d, 0, 1), e = ease(f);
      cam.pos.copy(m.c.getPoint(e)); cam.at.copy(m.a0).lerp(m.a1, e); cam.fov = lerp(m.f0, m.f1, e); cam.yaw = lerp(m.yaw0, 0, e); cam.pitch = lerp(m.pitch0, 0, e);
      if (f >= 1) cam.move = null;
      moving = true;
    } else {
      const k = 1 - Math.exp(-dt * 6);
      const dy = cam.ty - cam.yaw, dp = cam.tp - cam.pitch;
      if (Math.abs(dy) > 1e-4 || Math.abs(dp) > 1e-4) { cam.yaw += dy * k; cam.pitch += dp * k; moving = true; }
    }
    camera.position.copy(cam.pos);
    // look direction turned by yaw / pitch around the camera
    const d = cam.at.clone().sub(cam.pos), len = d.length(); d.normalize();
    const yaw0 = Math.atan2(d.x, -d.z), pit0 = Math.asin(clamp(d.y, -1, 1)), y = yaw0 + cam.yaw, p = clamp(pit0 + cam.pitch, -1.2, 1.2);
    const t = new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)).multiplyScalar(len).add(cam.pos);
    camera.lookAt(t);
    if (Math.abs(camera.fov - cam.fov) > .01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    return moving;
  }

  /* ================= the countdown on the clock ================= */
  const TIME = { left: null, lis: null, phase: "before", year: "2026", flip: -1 };
  function drawPanel() {
    const t = CLOCK.panelTex, g = t._g, w = t._c.width, h = t._c.height;
    g.clearRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#0E1A40"); gr.addColorStop(1, "#091230"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.textAlign = "center"; g.textBaseline = "middle";
    if (TIME.left != null && TIME.left > 0) {
      const s = Math.floor(TIME.left / 1000), parts = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60], lab = ["DAYS", "HOURS", "MIN", "SEC"];
      g.fillStyle = "#C9A35E"; g.font = "600 30px " + SANS; g.fillText("COUNTDOWN TO 2027 · MIDNIGHT IN LISBON", w / 2, 40);
      parts.forEach((v, i) => {
        const x = w * (.14 + i * .24); g.fillStyle = "#FFE4A6"; g.shadowColor = "rgba(255,196,96,.85)"; g.shadowBlur = 18;
        g.font = "700 128px " + SANS; g.fillText(i === 0 ? String(v) : String(v).padStart(2, "0"), x, 152); g.shadowBlur = 0;
        g.fillStyle = "#AEB6D8"; g.font = "600 26px " + SANS; g.fillText(lab[i], x, 252);
        if (i < 3) { g.fillStyle = "#C9A35E"; g.font = "700 90px " + SANS; g.fillText(":", w * (.26 + i * .24), 146); }
      });
    } else {
      g.fillStyle = "#FFE4A6"; g.shadowColor = "rgba(255,196,96,.9)"; g.shadowBlur = 22; g.font = "800 96px " + SANS; g.fillText("HAPPY NEW YEAR", w / 2, 120);
      g.shadowBlur = 0; g.fillStyle = "#9EE8C2"; g.font = "700 58px " + SANS; g.fillText("2027", w / 2, 220);
    }
    t.needsUpdate = true;
  }
  function setTime(left, lisbon) {
    // left: ms until midnight in Lisbon (never below 0); lisbon: {hour, minute, second} on Lisbon's clock now
    const L = left == null ? null : Math.max(0, left), sec = L == null ? -1 : Math.ceil(L / 1000);
    if (sec !== TIME._s) { TIME._s = sec; TIME.left = L; drawPanel(); }
    if (lisbon) TIME.lis = lisbon;
    const yr = L === 0 ? "2027" : "2026";
    if (yr !== TIME.year) { TIME.year = yr; TIME.flip = 0; }
  }
  function updateClock(dt) {
    const l = TIME.lis; if (l) {
      const s = l.second + (l.ms || 0) / 1000, m = l.minute + s / 60, h = (l.hour % 12) + m / 60;
      CLOCK.hands.h.rotation.z = -h / 12 * TAU; CLOCK.hands.m.rotation.z = -m / 60 * TAU; CLOCK.hands.s.rotation.z = -Math.floor(s) / 60 * TAU;
    }
    if (TIME.flip >= 0) {
      TIME.flip += dt; const k = clamp(TIME.flip / 1.6, 0, 1);
      if (k < .4) setYearBulbs(TIME.year === "2027" ? "2026" : "2027", 1 - k / .4); else setYearBulbs(TIME.year, (k - .4) / .6);
      if (k >= 1) { TIME.flip = -1; setYearBulbs(TIME.year); }
      return true;
    }
    return false;
  }

  /* ================= the midnight finale ================= */
  let finaleOn = false, finaleT = 0;
  function finale(on) {
    finaleOn = !!on; finaleT = 0;
    if (on) {
      goTo("valley", true); cam.pos.set(0, 2.4, 6.5); cam.at.set(0, 12, -120); cam.fov = 58;
      if (RM()) { FW.still(); return; }
      CONF.start(); FW.auto = true; FW.rate = 1.1;
      // an opening volley: five shells across the sky at once
      [-120, -60, 0, 60, 120].forEach((dx, i) => setTimeout(() => { if (finaleOn) FW.launch(i % 2 ? "ring" : "peony", null, [LAKE.x + dx - 20, LAKE.z]); }, i * 160));
      setTimeout(() => { if (finaleOn) FW.launch("serpent", null, [LAKE.x - 30, LAKE.z]); }, 1800);
    } else { CONF.stop(); FW.auto = show; FW.rate = 3.2; }
  }
  let show = false;
  function setShow(v) { show = !!v; if (!finaleOn) FW.auto = show && !RM(); if (RM() && show) FW.still(); if (!show && !finaleOn) FW.clear(); }

  /* ================= sizing, picking, markers ================= */
  let host = null, W = 1, Hh = 1;
  function resize() {
    if (!host) return; const r = host.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); Hh = Math.max(1, Math.round(r.height));
    renderer.setSize(W, Hh, false); camera.aspect = W / Hh; camera.updateProjectionMatrix();
    POST.size(Math.round(W * PR), Math.round(Hh * PR));
    const sc = Hh * PR / (2 * Math.tan(camera.fov * Math.PI / 360));
    FW.uniforms.forEach((u) => u.value = sc * .9); if (U.town) U.town.value = sc * .8;
    // phones in portrait: a wider lens so the clock still fits
    const portrait = W / Hh < .9; Object.keys(VIEWS).forEach((k) => { VIEWS[k].fovN = portrait ? Math.min(78, VIEWS[k].fov * 1.42) : VIEWS[k].fov; });
    cam.fov = (VIEWS[cam.view] || VIEWS.clock).fovN || cam.fov;
    dirty = true;
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera); const hits = ray.intersectObjects(HOT.filter((h) => h.userData.hot && h.parent.visible !== false), false);
    return hits.length ? { hot: hits[0].object.userData.hot } : null;
  }
  function markers() {
    const out = [], v = new THREE.Vector3();
    Object.keys(ANCHORS).forEach((id) => {
      ANCHORS[id].getWorldPosition(v); const dist = v.distanceTo(camera.position); v.project(camera);
      out.push({ id, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * Hh, vis: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05, dist });
    });
    return out;
  }

  /* ================= the loop ================= */
  let raf = 0, last = 0, paused = true, alive = true, dirty = true, frames = 0, ft = 0, slow = 0, lastQ = 0;
  const clockT = new THREE.Clock(false);
  function applyQuality() {
    renderer.shadowMap.enabled = Q >= 2; moon.castShadow = Q >= 2;
    scene.traverse((x) => { if (x.material && x.material.needsUpdate !== undefined && x.isMesh) x.material.needsUpdate = true; });
    setPR(); resize();
  }
  function frame(now) {
    raf = 0; if (!alive || paused) return;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    const t = (U.uTime.value += dt);
    let busy = updateCam(dt);
    busy = updateClock(dt) || busy;
    busy = FW.update(dt, t) || busy;
    busy = CONF.update(dt, t) || busy;
    // gentle life: swinging ornaments, waving banners, drifting clouds, twinkling party lights, the hunt's sparkle
    SWING.forEach((s) => { s.rotation.z = Math.sin(t * 1.1 + s.userData.ph) * .08; s.rotation.y = t * .4 + s.userData.ph; });
    FLAGS.forEach((f, j) => { const p = f.geometry.attributes.position, b = f.userData.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], w = (2.4 - y) / 4.8; p.setZ(i, Math.sin(t * 1.6 + y * 1.1 + x * 1.5 + j) * .14 * w); } p.needsUpdate = true; f.geometry.computeVertexNormals(); });
    CLOUDS.forEach((c) => { c[1] += c[3] * dt * .02; c[0].position.x = Math.sin(c[1]) * c[2]; c[0].position.z = -Math.cos(c[1]) * c[2]; });
    Object.keys(HID).forEach((k) => { const h = HID[k]; if (h.t >= 0) { h.t += dt; h.g.position.y += dt * 1.4; h.g.rotation.y += dt * 9; h.g.scale.setScalar(Math.max(.01, 1 - h.t / .7)); if (h.t > .7) { h.g.visible = false; h.t = -1; } } else if (h.g.visible) h.g.rotation.y = t * .8; });
    if (CLOCK.star) CLOCK.star.rotation.y = t * .5;
    if (finaleOn) { finaleT += dt; if (!RM() && finaleT > 1.2) { cam.ty = Math.sin(finaleT * .18) * .18; cam.tp = .08 + Math.sin(finaleT * .23) * .04; } }
    renderer.info.reset();
    if (Q > 0) POST.render(); else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
    dirty = false;
    if (o.onFrame) o.onFrame();
    // adaptive quality: measure the frame time for a while; step down (never up) when it is slow
    frames++; ft += dt;
    if (frames >= 45) { const avg = ft / frames; frames = 0; ft = 0; if (avg > .034 && Q > 0 && now - lastQ > 3000) { if (++slow >= 2) { Q--; slow = 0; lastQ = now; applyQuality(); } } else slow = 0; }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && !paused && alive && host && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  function vis() { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; } else start(); }
  document.addEventListener("visibilitychange", vis);
  const ro = window.ResizeObserver ? new ResizeObserver(() => resize()) : null;
  function attach(el) { if (!el) return; host = el; if (canvas.parentNode !== el) el.insertBefore(canvas, el.firstChild); if (ro) { ro.disconnect(); ro.observe(el); } resize(); start(); }
  function pause(p) { paused = !!p; if (paused) { if (raf) cancelAnimationFrame(raf); raf = 0; } else start(); }
  function destroy() {
    alive = false; if (raf) cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", vis); if (ro) ro.disconnect();
    disposables.forEach((x) => { try { x.dispose(); } catch (e) {} }); POST.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} canvas.remove();
  }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (o.onLost) o.onLost(); });

  if (o.host) attach(o.host);
  applyQuality();

  return {
    canvas, attach, pause, destroy, resize, _dbg: { scene, camera, THREE },
    // tests / screenshots: run the simulation forward by s seconds at 30 steps a second (slow software renderers)
    _step(s) { for (let k = 0; k < Math.round(s * 30); k++) { const t = (U.uTime.value += 1 / 30); updateCam(1 / 30); updateClock(1 / 30); FW.update(1 / 30, t); CONF.update(1 / 30, t); } },
    goTo, intro, skipIntro, inIntro: () => !!cam.intro, paused: () => paused, look, view: () => ({ id: cam.view, yaw: +cam.yaw.toFixed(3), pitch: +cam.pitch.toFixed(3), moving: !!(cam.move || cam.intro) }), views: VIEWS,
    setTime, finale, setShow, show: () => show, launch: (type) => FW.launch(type), fireworks: () => FW.count(),
    setFound, collect: collectAnim, hidden: HIDDEN,
    pick, markers, boards: () => CLOCK.boards,
    setBoard(i, img) { const b = CLOCK.boards && CLOCK.boards[i]; if (!b || !img) return; const tx = keep(new THREE.Texture(img)); tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; b.material = keep(new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(1.15, 1.15, 1.15) })); },
    quality: (q) => { if (q != null) { Q = clamp(q, 0, 2); applyQuality(); } return Q; },
    stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, q: Q, pr: PR, sparks: FW.count() })
  };
}
