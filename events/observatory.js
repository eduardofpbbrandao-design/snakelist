/* SnakeList events preview - the Midnight Observatory in 3D (New Year 2026-2027; preview key "newyear", H16).
   An ES module, imported by events/lounge.js only when someone opens the Observatory (or plays the midnight moment)
   on a device with WebGL; three.js (species/3d/three.module.min.js, vendored) is handed in. Nothing here loads for
   anyone else, and a device without WebGL keeps the 2D room in lounge.js.

   The room: a ten-sided rotunda on a hill above Lisbon at midnight, under a painted dome with an open observatory
   slit. Five tall arched windows look across the city and the river Tagus to the 25 de Abril bridge and Cristo Rei;
   fireworks are launched from barges on the river and light the room as they burst. In the middle stands the
   countdown clock - a brass globe with four opal faces on Lisbon time (any side reads it) - and above the grand
   window a gold neon year that turns from 2026 to 2027 at midnight. Around the walls: the brass telescope, the
   collectibles vitrine (one medal per New Year achievement, lit when earned), the featured species under a bell jar,
   the year book on its lectern, the reward display, the firework workshop, and seven lucky charms hidden for the
   curious. Decorations: swags of warm lights under the cornice, sconces, an armillary chandelier, and whatever the
   visitor hangs in the grand window.

   Camera: you stand in the room and look around it - yaw, pitch and a short walk towards the clock, all bounded and
   eased (drag, arrow keys, +/-, pinch, wheel in full screen). Things you can use glow softly when the pointer or a
   marker is on them. Performance: one renderer, about 200 draw calls, the city as 3 instanced meshes with windows
   drawn in a shader, fireworks as one point cloud (5,000 sparks at most, mirrored once in the river); it renders at
   60 fps only while something moves, a few frames a second otherwise, and not at all while hidden or off screen;
   the resolution steps down on slow devices. Reduce motion: no rockets or confetti - a few bursts held still.

   create(THREE, opts) -> the room's API (see the end of create()). Units are metres; y is up; the grand window is
   to the north (-z). */
"use strict";

const TAU = Math.PI * 2, D2R = Math.PI / 180;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function polar(deg, r) { const a = deg * D2R; return [Math.sin(a) * r, -Math.cos(a) * r]; }

export function create(THREE, o) {
  o = o || {};
  const host = o.host;
  const RM = o.reducedMotion || (() => false);
  const PAL = { navy: 0x0B1533, gold: 0xE2C98F, gold2: 0xC9A35E, silver: 0xC9D1DC, white: 0xFBF8F1, emerald: 0x2F9E6E, green: 0x6CC95A };
  const R = 8, N = 10, H = 5.4, A = R * Math.cos(Math.PI / N), BW = 2 * R * Math.sin(Math.PI / N);
  const WATER = -27;

  /* ---------------- renderer, scene, camera ---------------- */
  const canvas = document.createElement("canvas"); canvas.className = "nl-glc"; canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:inherit";
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance", stencil: false }); }
  catch (e) { throw new Error("webgl"); }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x02050f, 1);
  const small = () => Math.min(window.innerWidth, window.innerHeight) < 600;
  let PR = Math.min(window.devicePixelRatio || 1, small() ? 1.25 : 1.5), prMin = 0.7;
  renderer.setPixelRatio(PR);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0d1838, 0.0019);
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.05, 2600);
  const disposables = [];
  function keep(x) { disposables.push(x); return x; }

  /* ---------------- textures drawn on canvases ---------------- */
  function canvasTex(w, h, draw, srgb) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
    const t = keep(new THREE.CanvasTexture(c)); if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t._c = c; t._g = g; return t;
  }
  const glowTex = canvasTex(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.18, "rgba(255,255,255,.55)"); r.addColorStop(.45, "rgba(255,255,255,.14)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  function glow(color, size, op) {
    const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op == null ? 1 : op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    s.scale.set(size, size, 1); return s;
  }

  /* ---------------- materials ---------------- */
  const mat = (o2) => keep(new THREE.MeshStandardMaterial(o2));
  const M = {
    brass: mat({ color: 0xC9A35E, metalness: 1, roughness: .3 }),
    gold: mat({ color: 0xE6C886, metalness: 1, roughness: .22 }),
    goldDim: mat({ color: 0x9C7B42, metalness: 1, roughness: .45 }),
    silver: mat({ color: 0xDCE2EA, metalness: 1, roughness: .25 }),
    iron: mat({ color: 0x1A2035, metalness: .7, roughness: .45 }),
    walnut: mat({ color: 0x2E1F15, metalness: 0, roughness: .5 }),
    walnut2: mat({ color: 0x4A3423, metalness: 0, roughness: .45 }),
    wall: mat({ color: 0x13214A, metalness: 0, roughness: .85 }),
    wall2: mat({ color: 0x0F1B3D, metalness: 0, roughness: .8 }),
    forest: mat({ color: 0x143D30, metalness: 0, roughness: .6 }),
    marbleG: mat({ color: 0x163B30, metalness: .1, roughness: .25 }),
    velvet: mat({ color: 0x13234D, metalness: 0, roughness: 1 }),
    cream: mat({ color: 0xF1E8D2, metalness: 0, roughness: .8 }),
    glass: keep(new THREE.MeshStandardMaterial({ color: 0xD6E4FF, metalness: 0, roughness: .04, transparent: true, opacity: .1, depthWrite: false, envMapIntensity: 1.4 })),
    winGlass: keep(new THREE.MeshStandardMaterial({ color: 0xA9C0F0, metalness: 0, roughness: .05, transparent: true, opacity: .05, depthWrite: false, envMapIntensity: 1.2 })),
    stone: mat({ color: 0x2A3150, metalness: 0, roughness: .9 }),
    bulb: keep(new THREE.MeshBasicMaterial({ color: 0xFFE6B0 })),
    black: mat({ color: 0x0B0B0D, metalness: .2, roughness: .35 })
  };
  M.gold.emissive = new THREE.Color(0x2a1d08);

  /* ---------------- an environment for the metals to reflect (warm lamps, a cool window) ---------------- */
  (function env() {
    const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
    const box = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: 0x0b1430, side: THREE.BackSide }));
    es.add(box);
    const lamp = (c, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
    lamp(0xffd9a0, 6, 3, 4, 3, 2); lamp(0xffd9a0, -6, 3, 4, 3, 2); lamp(0x8fb0ff, 0, 1, -9.5, 8, 5); lamp(0xfff0d0, 0, 5.8, 0, 6, 6); lamp(0x6a5030, 0, -5.8, 0, 14, 14);
    const t = pm.fromScene(es, .035).texture; scene.environment = keep(t); pm.dispose();
    es.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });
  })();

  /* ---------------- helpers ---------------- */
  const root = new THREE.Group(); scene.add(root);
  function mesh(geo, m, x, y, z, parent) { const r = new THREE.Mesh(geo, m); r.position.set(x || 0, y || 0, z || 0); (parent || root).add(r); keep(geo); return r; }
  function cyl(rt, rb, h, seg) { return new THREE.CylinderGeometry(rt, rb, h, seg || 24); }
  function placed(deg, r, parent) { const g = new THREE.Group(), p = polar(deg, r); g.position.set(p[0], 0, p[1]); g.rotation.y = -deg * D2R; (parent || root).add(g); return g; }
  function starShape(ro, ri, n) { const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * TAU + Math.PI / 2, r = i % 2 ? ri : ro; if (!i) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r); } return s; }

  /* ================= outside: sky, stars, moon, hills, the city, the river, the bridge, Cristo Rei ================= */
  const FOGC = new THREE.Color(0x0d1838);
  const tonemapChunks = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";
  const U = { uTime: { value: 0 } };
  // the sky: a gradient with the warm haze of a city at night near the horizon
  (function sky() {
    const m = keep(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }",
      fragmentShader: "varying vec3 vD; void main(){ float h = vD.y; vec3 zen = vec3(.004,.009,.032); vec3 mid = vec3(.016,.03,.085); vec3 hor = vec3(.075,.07,.13); vec3 haze = vec3(.24,.15,.12);" +
        "vec3 c = mix(hor, mid, smoothstep(-.02,.16,h)); c = mix(c, zen, smoothstep(.12,.75,h)); c += haze * exp(-abs(h)*26.0) * .55; if (h < 0.0) c = mix(c, vec3(.03,.035,.07), smoothstep(0.0,-.2,h));" +
        "gl_FragColor = vec4(c,1.0);\n" + tonemapChunks + "}"
    }));
    const s = mesh(new THREE.SphereGeometry(2000, 32, 16), m); s.renderOrder = -10; s.frustumCulled = false;
  })();
  // stars: twinkling points on the sky (only above the horizon)
  (function stars() {
    const n = 1600, r = rng(11), p = new Float32Array(n * 3), a = new Float32Array(n), s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = r() * TAU, v = Math.asin(.04 + r() * .96 * r()) ; const d = 1900;
      p[i * 3] = Math.cos(v) * Math.sin(u) * d; p[i * 3 + 1] = Math.sin(v) * d; p[i * 3 + 2] = -Math.cos(v) * Math.cos(u) * d;
      a[i] = r() * TAU; s[i] = r() < .06 ? 2.6 : r() < .4 ? 1.7 : 1.2;
    }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aPh", new THREE.BufferAttribute(a, 1)); g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
    const m = keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uPR: { value: PR } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: "attribute float aPh; attribute float aS; uniform float uTime; uniform float uPR; varying float vA; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_Position.z = gl_Position.w*.9999; gl_PointSize = aS*uPR; vA = .45 + .55*(.5+.5*sin(uTime*1.3+aPh*7.0)); }",
      fragmentShader: "varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.05,d); gl_FragColor = vec4(vec3(.92,.94,1.0), a*vA); }" }));
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = -9; root.add(pts); U.starsPR = m.uniforms.uPR;
  })();
  // the moon, seen through the dome's open slit
  (function moon() {
    const g = new THREE.Group(), dir = new THREE.Vector3(Math.sin(-4 * D2R) * Math.cos(36 * D2R), Math.sin(36 * D2R), -Math.cos(-4 * D2R) * Math.cos(36 * D2R)).multiplyScalar(1500);
    g.position.copy(dir);
    const disc = canvasTex(256, 256, (c, w) => {
      const r = c.createRadialGradient(w * .45, w * .42, 4, w / 2, w / 2, w * .48); r.addColorStop(0, "#fffbee"); r.addColorStop(1, "#e3dcc5"); c.fillStyle = r; c.beginPath(); c.arc(w / 2, w / 2, w * .48, 0, TAU); c.fill();
      c.fillStyle = "rgba(160,150,130,.25)"; [[.38, .4, .09], [.6, .55, .07], [.5, .68, .05], [.65, .34, .04]].forEach((q) => { c.beginPath(); c.arc(q[0] * w, q[1] * w, q[2] * w, 0, TAU); c.fill(); });
    });
    const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: disc, fog: false, depthWrite: false }))); s.scale.set(46, 46, 1); g.add(s);
    const h = glow(0xbfcfff, 260, .32); g.add(h);
    root.add(g);
  })();

  // the ground: the observatory's hill, rolling city hills, a deep cut for the river
  const RIV = { n: new THREE.Vector2(Math.sin(-8 * D2R), -Math.cos(-8 * D2R)), c: 230, half: 100 };
  const RIVP = new THREE.Vector2(-RIV.n.y, RIV.n.x);  // along the river
  function riverS(x, z) { return x * RIV.n.x + z * RIV.n.y - RIV.c; }
  function ground(x, z) {
    const r = Math.hypot(x, z);
    const amp = clamp((r - 25) / 70, 0, 1);
    let h = -24 + amp * (5 * Math.sin(x * .011 + 1.3) * Math.cos(z * .009) + 3 * Math.sin(x * .023) * Math.sin(z * .019 + .5)) + 21 * Math.exp(-(r / 44) * (r / 44));
    const s = Math.abs(riverS(x, z)); if (s < RIV.half + 30) h = h + (WATER - 4 - h) * (1 - clamp((s - RIV.half) / 30, 0, 1));
    return h;
  }
  (function terrain() {
    const g = new THREE.PlaneGeometry(2400, 2400, 160, 160); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.hypot(x, z) < 12 ? -3 : ground(x, z) - .4); }
    g.computeVertexNormals();
    mesh(g, mat({ color: 0x070b1a, roughness: 1, metalness: 0 }));
    // the river: dark water with a long shimmer of the city lights
    const w = new THREE.PlaneGeometry(4000, RIV.half * 2 + 40); w.rotateX(-Math.PI / 2);
    const wm = keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: false, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
      fragmentShader: "uniform float uTime; varying vec3 vW; float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }" +
        "void main(){ float d = length(vW.xz); vec3 c = vec3(.012,.02,.05); float rip = sin(vW.x*.09+uTime*.6)*sin(vW.z*.13-uTime*.4); float g = smoothstep(.55,1.0,hs(floor(vW.xz*vec2(.25,2.0)))) * (.5+.5*rip);" +
        "c += vec3(.55,.36,.18) * g * .22 * exp(-d*.0016); c = mix(c, vec3(.05,.07,.15), 1.0-exp(-d*.0011)); gl_FragColor = vec4(c,1.0);\n" + tonemapChunks + "}" }));
    const wmesh = mesh(w, wm, RIV.n.x * RIV.c, WATER, RIV.n.y * RIV.c); wmesh.rotation.y = -Math.atan2(RIVP.y, RIVP.x); wmesh.renderOrder = -5;
  })();

  // the city: three instanced blocks of buildings whose windows are drawn in a shader (lit at random, a few go on / off)
  (function city() {
    const r = rng(29), list = [];
    function add(x, z, w, d, h, rot) { list.push([x, z, w, d, h, rot]); }
    for (let i = 0; i < 3400 && list.length < 2300; i++) {
      const rr = 85 + Math.pow(r(), .8) * 560, a = r() * TAU, x = Math.sin(a) * rr, z = -Math.cos(a) * rr;
      const s = riverS(x, z); if (Math.abs(s) < RIV.half + 8) continue;
      const far = s > 0, rot = Math.round((Math.sin(x * .004) + Math.cos(z * .005)) * 2) * .35;
      const hh = (far ? 4 + r() * 12 : 6 + Math.pow(r(), 2.2) * 22) * clamp((rr - 60) / 120, .45, 1);
      add(x, z, 7 + r() * 15, 7 + r() * 13, hh, rot);
    }
    // a few taller towers (as at Amoreiras), far to the north-west
    for (let k = 0; k < 6; k++) { const p = polar(-118 + k * 5, 340 + k * 9); add(p[0], p[1], 14, 14, 42 + k * 7 % 20, .3); }
    const geo = keep(new THREE.BoxGeometry(1, 1, 1)); geo.translate(0, .5, 0);
    const m = keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uFog: { value: .0019 }, uFogC: { value: FOGC } }, fog: false,
      vertexShader: "attribute vec3 aScale; attribute float aSeed; varying vec3 vL; varying vec3 vN; varying float vSeed; varying float vDist;" +
        "void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0); vL = vec3(position.x*aScale.x, position.y*aScale.y, position.z*aScale.z); vN = normal; vSeed = aSeed; vec4 mv = viewMatrix*wp; vDist = -mv.z; gl_Position = projectionMatrix*mv; }",
      fragmentShader: "uniform float uTime; uniform float uFog; uniform vec3 uFogC; varying vec3 vL; varying vec3 vN; varying float vSeed; varying float vDist;" +
        "float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }" +
        "void main(){ vec3 base = vec3(.007,.01,.024) + vec3(.03,.02,.015)*exp(-vL.y*.35); vec3 c = base;" +
        " if (vN.y < .5) { float u = abs(vN.x) > .5 ? vL.z : vL.x; float v = vL.y; vec2 cl = floor(vec2(u/2.5, v/3.2)); vec2 f = fract(vec2(u/2.5, v/3.2));" +
        "  float win = step(.22,f.x)*step(f.x,.78)*step(.28,f.y)*step(f.y,.8)*step(1.5,v);" +
        "  float h = hs(cl + vec2(vSeed*31.0, vN.x*7.0+vN.z*13.0)); float on = step(.74 - .14*fract(vSeed*9.1), h);" +
        "  float blink = step(.985, hs(cl+vSeed)) * step(.5, fract(uTime*.05 + h*7.0)); on = max(on - blink, 0.0);" +
        "  vec3 wc = mix(vec3(1.0,.58,.24), vec3(1.0,.82,.55), fract(h*13.7)); wc = mix(wc, vec3(.75,.85,1.0), step(.9, fract(h*5.3)));" +
        "  c += win * on * wc * (.5 + .5*fract(h*29.0)) * 1.25; }" +
        " c = mix(c, uFogC, (1.0-exp(-vDist*uFog))*.9); gl_FragColor = vec4(c,1.0);\n" + tonemapChunks + "}" }));
    const im = new THREE.InstancedMesh(geo, m, list.length), sc = new Float32Array(list.length * 3), sd = new Float32Array(list.length);
    const q = new THREE.Object3D();
    list.forEach((b, i) => { q.position.set(b[0], ground(b[0], b[1]) - 1, b[1]); q.rotation.set(0, b[5], 0); q.scale.set(b[2], b[4] + 1, b[3]); q.updateMatrix(); im.setMatrixAt(i, q.matrix); sc[i * 3] = b[2]; sc[i * 3 + 1] = b[4] + 1; sc[i * 3 + 2] = b[3]; sd[i] = r(); });
    geo.setAttribute("aScale", new THREE.InstancedBufferAttribute(sc, 3)); geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(sd, 1));
    im.frustumCulled = false; root.add(im);
    // street lights: warm points along the streets, a few white
    const n = 5200, p = new Float32Array(n * 3), cc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x, z, k = 0; do { const rr = 80 + Math.pow(r(), .75) * 600, a = r() * TAU; x = Math.sin(a) * rr; z = -Math.cos(a) * rr; k++; } while (Math.abs(riverS(x, z)) < RIV.half + 4 && k < 9);
      const gx = Math.round(x / 9) * 9 + (r() - .5) * 2, gz = Math.round(z / 23) * 23; const pick = r() < .5;
      p[i * 3] = pick ? gx : x; p[i * 3 + 1] = ground(pick ? gx : x, pick ? z : gz) + 1.2; p[i * 3 + 2] = pick ? z : gz;
      const w = r() < .12; cc[i * 3] = 1; cc[i * 3 + 1] = w ? .93 : .66; cc[i * 3 + 2] = w ? .82 : .34;
    }
    const lg = keep(new THREE.BufferGeometry()); lg.setAttribute("position", new THREE.BufferAttribute(p, 3)); lg.setAttribute("aColor", new THREE.BufferAttribute(cc, 3));
    const lm = keep(new THREE.ShaderMaterial({ uniforms: { uScale: { value: 400 }, uFogC: { value: FOGC } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: "attribute vec3 aColor; uniform float uScale; varying vec3 vC; varying float vF; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(2.2*uScale/-mv.z, 1.0, 6.0); vC = aColor; vF = exp(-(-mv.z)*.0014); }",
      fragmentShader: "varying vec3 vC; varying float vF; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.0,d); gl_FragColor = vec4(vC*(.55+.45*vF), a*(.35+.65*vF)); }" }));
    const lp = new THREE.Points(lg, lm); lp.frustumCulled = false; root.add(lp); U.street = lm.uniforms.uScale;
  })();

  // the 25 de Abril bridge, far to the west across the river, and Cristo Rei on the far bank
  (function landmarks() {
    const g = new THREE.Group(); root.add(g);
    const mid = new THREE.Vector2(RIV.n.x * RIV.c + RIVP.x * -380, RIV.n.y * RIV.c + RIVP.y * -380);
    g.position.set(mid.x, WATER, mid.y); g.rotation.y = -Math.atan2(RIV.n.y, RIV.n.x) + Math.PI / 2;
    // (local x runs across the river)
    const orange = keep(new THREE.MeshBasicMaterial({ color: 0x8a3524, fog: true })), deckM = keep(new THREE.MeshBasicMaterial({ color: 0x1a1410, fog: true }));
    const L = 150, DECK = 22, TOP = 72;
    [-L * .42, L * .42].forEach((x) => { mesh(new THREE.BoxGeometry(4, TOP, 3), orange, x, TOP / 2, -3.4, g); mesh(new THREE.BoxGeometry(4, TOP, 3), orange, x, TOP / 2, 3.4, g); mesh(new THREE.BoxGeometry(4, 3, 10), orange, x, TOP - 6, 0, g); mesh(new THREE.BoxGeometry(4, 3, 10), orange, x, DECK + 6, 0, g); });
    mesh(new THREE.BoxGeometry(L * 2.4, 2.4, 9), deckM, 0, DECK, 0, g);
    // the main cables (catenaries) and the hangers, as lines
    const pts = [], hang = [];
    for (const zz of [-3.4, 3.4]) {
      const seg = (x0, y0, x1, y1, sag) => { let prev = null; for (let i = 0; i <= 24; i++) { const t = i / 24, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - sag * 4 * t * (1 - t); if (prev) pts.push(prev[0], prev[1], zz, x, y, zz); prev = [x, y]; if (i % 2 === 0 && y > DECK + 1) hang.push(x, y, zz, x, DECK, zz); } };
      seg(-L * .42, TOP, L * .42, TOP, TOP - DECK - 4); seg(-L * 1.2, DECK + 2, -L * .42, TOP, -6); seg(L * .42, TOP, L * 1.2, DECK + 2, -6);
    }
    const cg = keep(new THREE.BufferGeometry()); cg.setAttribute("position", new THREE.Float32BufferAttribute(pts.concat(hang), 3));
    g.add(new THREE.LineSegments(cg, keep(new THREE.LineBasicMaterial({ color: 0x6a3a2a, transparent: true, opacity: .8 }))));
    // deck lights and the red lights on the towers
    const dl = []; for (let i = 0; i <= 60; i++) { const x = -L * 1.2 + i * L * 2.4 / 60; dl.push(x, DECK + 1.6, -4.4, x, DECK + 1.6, 4.4); }
    const dg = keep(new THREE.BufferGeometry()); dg.setAttribute("position", new THREE.Float32BufferAttribute(dl, 3));
    g.add(new THREE.Points(dg, keep(new THREE.PointsMaterial({ color: 0xffc27a, size: 2.2, sizeAttenuation: false, transparent: true, opacity: .95, depthWrite: false }))));
    [-L * .42, L * .42].forEach((x) => { const s = glow(0xff4030, 9, .9); s.position.set(x, TOP + 3, 0); g.add(s); s.userData.blink = 1; U.blink = (U.blink || []).concat(s); });
    // Cristo Rei: the pedestal and the statue, lit from below
    const cr = new THREE.Vector2(RIV.n.x * (RIV.c + RIV.half + 40) + RIVP.x * -120, RIV.n.y * (RIV.c + RIV.half + 40) + RIVP.y * -120), y0 = ground(cr.x, cr.y);
    const lit = keep(new THREE.MeshBasicMaterial({ color: 0xd8cbb0, fog: true }));
    const c = new THREE.Group(); c.position.set(cr.x, y0, cr.y); c.lookAt(0, y0, 0); root.add(c);
    mesh(new THREE.BoxGeometry(7, 36, 7), keep(new THREE.MeshBasicMaterial({ color: 0x8c8270, fog: true })), 0, 18, 0, c);
    mesh(cyl(1.3, 2.2, 11, 8), lit, 0, 41.5, 0, c); mesh(new THREE.BoxGeometry(14, 1.6, 1.6), lit, 0, 45, 0, c); mesh(new THREE.SphereGeometry(1.1, 8, 6), lit, 0, 48, 0, c);
    const cg2 = glow(0xffe8c0, 60, .25); cg2.position.set(0, 40, 0); c.add(cg2);
  })();

  /* ================= the room ================= */
  const hots = {};   // id -> { obj, proxy, anchor (Vector3), label }
  function hot(id, group, size, center, anchor) {
    const pr = new THREE.Mesh(keep(new THREE.BoxGeometry(size[0], size[1], size[2])), keep(new THREE.MeshBasicMaterial({ visible: false })));
    pr.position.set(center[0], center[1], center[2]); pr.userData.hot = id; group.add(pr);
    const an = new THREE.Object3D(); an.position.set(anchor[0], anchor[1], anchor[2]); group.add(an);
    // a soft gold ring on the floor and a glow, shown when it is pointed at
    const ring = new THREE.Mesh(keep(new THREE.RingGeometry(Math.max(size[0], size[2]) * .62, Math.max(size[0], size[2]) * .62 + .06, 48)), keep(new THREE.MeshBasicMaterial({ color: 0xF3E2B3, transparent: true, opacity: 0, depthWrite: false })));
    ring.rotation.x = -Math.PI / 2; ring.position.set(center[0], .012, center[2]); group.add(ring);
    const mats = []; group.traverse((x) => { if (x.isMesh && x.material && x.material.isMeshStandardMaterial && x !== pr) { if (!x.material._own) { x.material = x.material.clone(); x.material._own = 1; keep(x.material); } mats.push(x.material); } });
    hots[id] = { group, proxy: pr, anchor: an, ring, mats, k: 0 };
    return pr;
  }

  // the floor: polished midnight marble with a gold compass rose and the year in Roman numerals
  (function floor() {
    const t = canvasTex(2048, 2048, (g, w) => {
      const c = w / 2; g.fillStyle = "#070d22"; g.fillRect(0, 0, w, w);
      const r = rng(5); g.globalAlpha = .08; for (let i = 0; i < 90; i++) { g.strokeStyle = r() < .5 ? "#3a5590" : "#0a0f20"; g.lineWidth = 1 + r() * 4; g.beginPath(); let x = r() * w, y = r() * w; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 400; y += (r() - .5) * 400; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1;
      // the ring bands
      const gold = "#D9BD7E"; g.strokeStyle = gold; g.lineWidth = 10; g.beginPath(); g.arc(c, c, w * .47, 0, TAU); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(c, c, w * .445, 0, TAU); g.stroke();
      g.beginPath(); g.arc(c, c, w * .37, 0, TAU); g.stroke(); g.lineWidth = 6; g.beginPath(); g.arc(c, c, w * .355, 0, TAU); g.stroke();
      g.fillStyle = "#0b1838"; g.beginPath(); g.arc(c, c, w * .35, 0, TAU); g.fill();
      // the ring of text
      g.save(); g.translate(c, c); g.fillStyle = gold; g.font = "600 52px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
      const txt = "·  MMXXVII  ·  OBSERVATORIUM SNAKELIST  ·  LISBOA  ·  ANNO NOVO  ·  MMXXVII  ·  OBSERVATORIUM SNAKELIST  ·  LISBOA  ·  ANNO NOVO ";
      const rr = w * .408, per = TAU / txt.length; for (let i = 0; i < txt.length; i++) { g.save(); g.rotate(i * per); g.translate(0, -rr); g.fillText(txt[i], 0, 0); g.restore(); }
      g.restore();
      // the compass rose (an 8-pointed star of gold and silver), with SnakeList green at its heart
      g.save(); g.translate(c, c);
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, L = k % 2 ? w * .17 : k % 4 ? w * .25 : w * .33, wd = k % 2 ? 30 : 52; g.save(); g.rotate(a);
        g.fillStyle = k % 4 === 0 ? "#C9AE72" : k % 2 ? "#6E7A90" : "#A88A52"; g.beginPath(); g.moveTo(0, -L); g.lineTo(wd, 0); g.lineTo(0, 0); g.closePath(); g.fill();
        g.fillStyle = k % 4 === 0 ? "#8F7444" : k % 2 ? "#465068" : "#7A6036"; g.beginPath(); g.moveTo(0, -L); g.lineTo(-wd, 0); g.lineTo(0, 0); g.closePath(); g.fill(); g.restore(); }
      g.fillStyle = "#0b1430"; g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.fill(); g.strokeStyle = gold; g.lineWidth = 6; g.stroke();
      g.fillStyle = "#5FBF56"; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill();
      g.restore();
      // the tiles outside the rings
      g.strokeStyle = "rgba(217,189,126,.18)"; g.lineWidth = 2; for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * w * .47, c + Math.sin(a) * w * .47); g.lineTo(c + Math.cos(a) * w * .71, c + Math.sin(a) * w * .71); g.stroke(); }
    });
    const f = mesh(new THREE.CircleGeometry(R + .3, 80), mat({ map: t, roughness: .3, metalness: .05, envMapIntensity: .3 }), 0, 0, 0); f.rotation.x = -Math.PI / 2;
    // a terrace outside the windows with a stone balustrade
    const tr = mesh(new THREE.RingGeometry(R - .2, 15, 60, 1), M.stone, 0, -.04, 0); tr.rotation.x = -Math.PI / 2;
    const bal = new THREE.InstancedMesh(keep(cyl(.07, .09, .8, 8)), M.stone, 220), q = new THREE.Object3D();
    for (let i = 0; i < 220; i++) { const a = i / 220 * TAU; q.position.set(Math.sin(a) * 14.2, .38, -Math.cos(a) * 14.2); q.updateMatrix(); bal.setMatrixAt(i, q.matrix); } root.add(bal);
    const rail = mesh(new THREE.TorusGeometry(14.2, .1, 6, 160), M.stone, 0, .82, 0); rail.rotation.x = Math.PI / 2;
  })();

  // the walls: ten bays; windows to the north (bays -2 ... 2), solid walls behind
  const WIN = {}; // bay index -> window spec
  (function walls() {
    const wallMat = M.wall;
    for (let i = 0; i < N; i++) {
      const deg = (i <= N / 2 ? i : i - N) * 36, kind = Math.abs(deg) <= 72 ? (deg === 0 ? "grand" : "win") : "solid";
      const g = placed(deg, 0); g.userData.bay = deg;
      const sh = new THREE.Shape(); sh.moveTo(-BW / 2 - .02, 0); sh.lineTo(BW / 2 + .02, 0); sh.lineTo(BW / 2 + .02, H); sh.lineTo(-BW / 2 - .02, H); sh.closePath();
      let w = null;
      if (kind !== "solid") {
        w = kind === "grand" ? { hw: 1.75, sill: .62, spring: 3.38 } : { hw: 1.3, sill: .95, spring: 3.55 };
        const hp = new THREE.Path(); hp.moveTo(-w.hw, w.sill); hp.lineTo(w.hw, w.sill); hp.lineTo(w.hw, w.spring); hp.absarc(0, w.spring, w.hw, 0, Math.PI, false); hp.lineTo(-w.hw, w.sill); sh.holes.push(hp);
        WIN[deg] = w;
      }
      const wall = mesh(new THREE.ExtrudeGeometry(sh, { depth: .55, bevelEnabled: false, curveSegments: 28 }), wallMat, 0, 0, -A - .55, g);
      // the dado (deep forest green) and its gold rail
      if (kind === "solid") { mesh(new THREE.BoxGeometry(BW, .95, .06), M.forest, 0, .475, -A + .03, g); mesh(new THREE.BoxGeometry(BW, .05, .1), M.gold, 0, .97, -A + .05, g); }
      else {
        const dh = w.sill - .04; mesh(new THREE.BoxGeometry(BW, dh, .06), M.forest, 0, dh / 2, -A + .03, g); mesh(new THREE.BoxGeometry(w.hw * 2 + .5, .1, .32), M.walnut2, 0, w.sill - .02, -A + .1, g);
        // the window frame: a gold moulding round the arch, mullions and a transom, and the glass
        const fr = new THREE.Shape(), o2 = w.hw + .12; fr.moveTo(-o2, w.sill); fr.lineTo(-o2, w.spring); fr.absarc(0, w.spring, o2, Math.PI, 0, true); fr.lineTo(o2, w.sill); fr.lineTo(w.hw, w.sill); fr.lineTo(w.hw, w.spring); fr.absarc(0, w.spring, w.hw, 0, Math.PI, false); fr.lineTo(-w.hw, w.sill); fr.closePath();
        mesh(new THREE.ExtrudeGeometry(fr, { depth: .1, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 28 }), M.gold, 0, 0, -A + .0, g);
        const top = w.spring + w.hw;
        mesh(new THREE.BoxGeometry(.06, top - w.sill, .06), M.gold, 0, (top + w.sill) / 2, -A - .28, g);
        mesh(new THREE.BoxGeometry(w.hw * 2, .06, .06), M.gold, 0, w.spring, -A - .28, g);
        if (kind === "grand") { mesh(new THREE.BoxGeometry(w.hw * 2, .05, .05), M.gold, 0, (w.sill + w.spring) / 2, -A - .28, g); for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(.05, w.spring - w.sill, .05), M.gold, sx * w.hw / 2, (w.sill + w.spring) / 2, -A - .28, g); }
        const arc = mesh(new THREE.TorusGeometry(w.hw * .62, .025, 6, 36, Math.PI), M.gold, 0, w.spring, -A - .28, g); void arc;
        const gs = new THREE.Shape(); gs.moveTo(-w.hw, w.sill); gs.lineTo(w.hw, w.sill); gs.lineTo(w.hw, w.spring); gs.absarc(0, w.spring, w.hw, 0, Math.PI, false); gs.closePath();
        const gl = mesh(new THREE.ShapeGeometry(gs, 24), M.winGlass, 0, 0, -A - .3, g); gl.renderOrder = 2;
      }
      // the cornice
      mesh(new THREE.BoxGeometry(BW + .2, .3, 1.0), M.wall2, 0, H + .15, -A + .25, g);
      mesh(new THREE.BoxGeometry(BW + .2, .06, .1), M.gold, 0, H - .02, -A + .74, g);
      mesh(new THREE.BoxGeometry(BW + .2, .05, .08), M.gold, 0, H + .32, -A + .72, g);
    }
    for (let i = 0; i < N; i++) {
      const deg = i * 36 + 18, g = placed(deg, 0);
      mesh(new THREE.BoxGeometry(.5, H, .3), M.wall2, 0, H / 2, -R * .985 + .1, g);
      mesh(new THREE.BoxGeometry(.56, .3, .36), M.walnut2, 0, .15, -R * .985 + .1, g);
      mesh(new THREE.BoxGeometry(.56, .16, .38), M.gold, 0, H - .1, -R * .985 + .1, g);
      mesh(new THREE.BoxGeometry(.03, H - .8, .02), M.goldDim, 0, H / 2 + .1, -R * .985 + .26, g);
      // a sconce: a brass arm, a small shade, a warm glow
      mesh(new THREE.BoxGeometry(.05, .05, .3), M.brass, 0, 3.05, -R * .985 + .38, g);
      const sh = mesh(cyl(.07, .13, .18, 16, true), keep(new THREE.MeshStandardMaterial({ color: 0xF7E2B0, emissive: 0xFFD79A, emissiveIntensity: 1.6, roughness: .6 })), 0, 3.18, -R * .985 + .52, g); void sh;
      const gl = glow(0xffd08a, 1.6, .55); gl.position.set(0, 3.2, -R * .985 + .55); g.add(gl);
    }
  })();

  // the dome: painted with the snakes of the night sky, gold ribs, and the observatory's open slit to the north
  (function dome() {
    const SL = .34, R2 = R * .985;
    const tex = canvasTex(2048, 1024, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#050b1f"); gr.addColorStop(.7, "#0b1736"); gr.addColorStop(1, "#13224a"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const r = rng(17); for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h * .95; g.fillStyle = "rgba(240,230,200," + (.25 + r() * .6) + ")"; g.beginPath(); g.arc(x, y, r() < .08 ? 2.2 : 1, 0, TAU); g.fill(); }
      // constellation figures in gold: Hydra, Serpens, Draco and Hydrus, round the dome
      const figs = [[[8, 40], [13, 33], [19, 36], [15, 44], [25, 50], [34, 53], [42, 50], [50, 57], [58, 61], [66, 58], [74, 64], [82, 62], [91, 68]], [[10, 66], [16, 55], [22, 46], [19, 36], [26, 29], [32, 34], [27, 41]], [[72, 18], [80, 14], [86, 21], [78, 27], [67, 37], [55, 39], [47, 49], [51, 61], [41, 71], [29, 69], [19, 75], [11, 69]], [[24, 22], [44, 34], [58, 42], [66, 60], [70, 78]]];
      figs.forEach((f, k) => { const ox = (k * .25 + .06) * w, oy = h * .3; g.strokeStyle = "rgba(226,201,143,.55)"; g.lineWidth = 2.5; g.beginPath(); f.forEach((p, i) => { const x = ox + p[0] * 4.4, y = oy + p[1] * 4.4; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
        g.fillStyle = "#FBF3DA"; f.forEach((p) => { g.beginPath(); g.arc(ox + p[0] * 4.4, oy + p[1] * 4.4, 4, 0, TAU); g.fill(); }); });
      g.strokeStyle = "rgba(226,201,143,.3)"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h * .93); g.lineTo(w, h * .93); g.stroke();
    });
    const dm = mat({ map: tex, side: THREE.BackSide, roughness: .9, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .35 });
    // SphereGeometry's phi runs from +x round to -z at 3pi/2 - the slit is centred there (north)
    const d = mesh(new THREE.SphereGeometry(R2, 72, 24, 1.5 * Math.PI + SL / 2, TAU - SL, 0, Math.PI / 2), dm, 0, H + .3, 0);
    void d;
    // gold ribs, and the slit's two shutters' edges
    const ribAt = (phi, rad, m) => { const pts = []; for (let k = 0; k <= 24; k++) { const th = k / 24 * Math.PI / 2; pts.push(new THREE.Vector3(-R2 * .995 * Math.cos(phi) * Math.sin(th), H + .3 + R2 * .995 * Math.cos(th), R2 * .995 * Math.sin(phi) * Math.sin(th))); }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, rad, 6), m || M.gold); };
    for (let i = 0; i < N; i++) { const phi = 1.5 * Math.PI + (i * 36 + 18) * D2R; ribAt(phi, .045); }
    ribAt(1.5 * Math.PI + SL / 2, .09, M.brass); ribAt(1.5 * Math.PI - SL / 2, .09, M.brass);
    const base = mesh(new THREE.TorusGeometry(R2 - .05, .08, 8, 120), M.gold, 0, H + .32, 0); base.rotation.x = Math.PI / 2;
    // a gilded star at the crown of the dome
    const st = mesh(new THREE.ExtrudeGeometry(starShape(.4, .17, 8), { depth: .06, bevelEnabled: false }), M.gold, 0, H + R2 - .25, .9); st.rotation.x = Math.PI / 2;
  })();

  // the chandelier: an armillary sphere of gold rings with small warm lamps, over the clock
  (function chandelier() {
    const g = new THREE.Group(); g.position.set(0, 8.4, 0); root.add(g);
    mesh(cyl(.015, .015, 5.2, 6), M.gold, 0, 2.6, 0, g);
    const r1 = mesh(new THREE.TorusGeometry(1.0, .035, 8, 64), M.gold, 0, 0, 0, g); r1.rotation.x = Math.PI / 2;
    const r2 = mesh(new THREE.TorusGeometry(.8, .03, 8, 64), M.gold, 0, 0, 0, g); r2.rotation.set(.5, 0, .35);
    const r3 = mesh(new THREE.TorusGeometry(.8, .03, 8, 64), M.gold, 0, 0, 0, g); r3.rotation.set(-.5, 0, -.35);
    mesh(new THREE.SphereGeometry(.12, 16, 12), M.gold, 0, 0, 0, g);
    const bm = keep(new THREE.MeshBasicMaterial({ color: 0xFFE7B8 }));
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; mesh(new THREE.SphereGeometry(.04, 8, 6), bm, Math.cos(a), .05, Math.sin(a), g); const s = glow(0xffd8a0, .5, .65); s.position.set(Math.cos(a), .05, Math.sin(a)); g.add(s); }
    const l = new THREE.PointLight(0xffd9a0, 20, 18, 1.6); l.position.set(0, -.3, 0); g.add(l);
    U.chand = g;
  })();

  // swags of warm lights under the cornice
  (function swags() {
    const per = 16, n = N * per, im = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(.03, 8, 6)), keep(new THREE.MeshBasicMaterial({ color: 0xFFE2A8 })), n), q = new THREE.Object3D();
    const gp = new Float32Array(n * 3); let k = 0;
    for (let i = 0; i < N; i++) {
      const a0 = (i * 36 - 18) * D2R, a1 = (i * 36 + 18) * D2R, rr = R * .95;
      const x0 = Math.sin(a0) * rr, z0 = -Math.cos(a0) * rr, x1 = Math.sin(a1) * rr, z1 = -Math.cos(a1) * rr;
      for (let j = 0; j < per; j++) { const t = (j + .5) / per, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = H - .12 - .45 * 4 * t * (1 - t);
        q.position.set(x, y, z); q.updateMatrix(); im.setMatrixAt(k, q.matrix); gp[k * 3] = x; gp[k * 3 + 1] = y; gp[k * 3 + 2] = z; k++; }
    }
    root.add(im);
    const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(gp, 3));
    const m = keep(new THREE.PointsMaterial({ map: glowTex, color: 0xffcf8a, size: .55, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }));
    root.add(new THREE.Points(g, m));
    // the strands
    const ln = []; for (let i = 0; i < n - 1; i++) { if ((i + 1) % per === 0) continue; ln.push(gp[i * 3], gp[i * 3 + 1] + .03, gp[i * 3 + 2], gp[i * 3 + 3], gp[i * 3 + 4] + .03, gp[i * 3 + 5]); }
    const lg = keep(new THREE.BufferGeometry()); lg.setAttribute("position", new THREE.Float32BufferAttribute(ln, 3));
    root.add(new THREE.LineSegments(lg, keep(new THREE.LineBasicMaterial({ color: 0x5a4a2a }))));
  })();

  /* ---------------- the countdown clock (centre): a brass globe with four opal faces on Lisbon time ---------------- */
  const CLK = { faces: [], txt: "", big: "", mode: "" };
  const dialTex = canvasTex(1024, 1024, () => {});
  function drawDial(st) {
    const g = dialTex._g, w = 1024, c = w / 2;
    g.clearRect(0, 0, w, w);
    const gr = g.createRadialGradient(c, c * .9, 40, c, c, c); gr.addColorStop(0, "#FFFBEF"); gr.addColorStop(.75, "#F4EAD2"); gr.addColorStop(1, "#E2D3AE");
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, TAU); g.fill();
    g.strokeStyle = "#B8965A"; g.lineWidth = 10; g.beginPath(); g.arc(c, c, c - 14, 0, TAU); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(c, c, c - 48, 0, TAU); g.stroke();
    if (st.big) {
      // the final seconds and midnight: one big figure (no hands)
      g.fillStyle = "#14224A"; g.textAlign = "center"; g.textBaseline = "middle";
      if (st.big.length <= 2) { g.font = "700 520px Georgia, 'Times New Roman', serif"; g.fillText(st.big, c, c + 30); }
      else { g.font = "700 300px Georgia, serif"; g.fillText(st.big, c, c - 10); g.font = "700 64px Inter, Arial, sans-serif"; g.fillStyle = "#9C7B42"; g.fillText(st.sub || "", c, c + 210); }
      g.font = "600 46px Inter, Arial, sans-serif"; g.fillStyle = "#8A6A35"; g.fillText(st.kick || "", c, c - 300);
    } else {
      // Roman numerals, minute ticks, LISBOA and a little countdown window
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, big = i % 5 === 0, r1 = big ? c - 120 : c - 92; g.strokeStyle = "#14224A"; g.lineWidth = big ? 9 : 3; g.beginPath(); g.moveTo(c + Math.sin(a) * r1, c - Math.cos(a) * r1); g.lineTo(c + Math.sin(a) * (c - 62), c - Math.cos(a) * (c - 62)); g.stroke(); }
      const RN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]; g.fillStyle = "#14224A"; g.font = "600 84px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.save(); g.translate(c + Math.sin(a) * (c - 190), c - Math.cos(a) * (c - 190)); g.rotate(a); g.fillText(RN[i], 0, 0); g.restore(); }
      g.font = "700 44px Inter, Arial, sans-serif"; g.fillStyle = "#8A6A35"; g.fillText("LISBOA", c, c - 150);
      // the countdown window
      g.fillStyle = "#0B1533"; const bw = 420, bh = 108; g.beginPath(); g.roundRect ? g.roundRect(c - bw / 2, c + 120, bw, bh, 18) : g.rect(c - bw / 2, c + 120, bw, bh); g.fill();
      g.strokeStyle = "#C9A866"; g.lineWidth = 5; g.stroke();
      g.fillStyle = "#F3E2B3"; g.font = "700 76px 'SL Outfit', Inter, Arial, sans-serif"; g.fillText(st.txt || "", c, c + 178);
      g.font = "700 30px Inter, Arial, sans-serif"; g.fillStyle = "#8A6A35"; g.fillText(st.sub || "", c, c + 268);
    }
    dialTex.needsUpdate = true;
  }
  (function clock() {
    const g = new THREE.Group(); root.add(g);
    // the plinth and the column: green marble with gold bands
    mesh(cyl(.92, .98, .14, 8), M.marbleG, 0, .07, 0, g); mesh(cyl(.8, .85, .1, 8), M.gold, 0, .19, 0, g); mesh(cyl(.62, .7, .18, 8), M.marbleG, 0, .33, 0, g);
    mesh(cyl(.2, .26, 1.0, 24), M.marbleG, 0, .9, 0, g); mesh(cyl(.27, .27, .06, 24), M.gold, 0, .44, 0, g); mesh(cyl(.25, .25, .05, 24), M.gold, 0, 1.36, 0, g);
    mesh(cyl(.42, .22, .2, 24), M.brass, 0, 1.48, 0, g);
    // the globe and its four faces
    const y = 2.02; mesh(new THREE.SphereGeometry(.46, 48, 32), M.brass, 0, y, 0, g);
    const fm = keep(new THREE.MeshStandardMaterial({ map: dialTex, emissive: 0xfff2d6, emissiveMap: dialTex, emissiveIntensity: .75, roughness: .35, metalness: 0 }));
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Group(); f.rotation.y = k * Math.PI / 2; f.position.set(0, y, 0); g.add(f);
      const drum = mesh(cyl(.35, .33, .2, 48), M.brass, 0, 0, .4, f); drum.rotation.x = Math.PI / 2;
      const face = mesh(new THREE.CircleGeometry(.33, 48), fm, 0, 0, .502, f); void face;
      const bez = mesh(new THREE.TorusGeometry(.34, .03, 10, 64), M.gold, 0, 0, .502, f); void bez;
      const hands = new THREE.Group(); hands.position.set(0, 0, .515); f.add(hands);
      const hh = new THREE.Group(), mh = new THREE.Group(), sh = new THREE.Group(); hands.add(hh, mh, sh);
      const handM = keep(new THREE.MeshStandardMaterial({ color: 0x14224A, metalness: .5, roughness: .4 }));
      mesh(new THREE.BoxGeometry(.03, .19, .008), handM, 0, .07, 0, hh); mesh(new THREE.BoxGeometry(.02, .27, .008), handM, 0, .11, .004, mh); mesh(new THREE.BoxGeometry(.008, .29, .006), M.gold, 0, .1, .009, sh);
      mesh(new THREE.CylinderGeometry(.022, .022, .02, 16), M.gold, 0, 0, .01, hands).rotation.x = Math.PI / 2;
      CLK.faces.push({ hands, hh, mh, sh });
    }
    // the cupola and the gold star on top
    mesh(new THREE.SphereGeometry(.2, 24, 12, 0, TAU, 0, Math.PI / 2), M.gold, 0, y + .42, 0, g);
    mesh(cyl(.02, .04, .4, 8), M.gold, 0, y + .76, 0, g);
    const st = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(starShape(.13, .055, 5), { depth: .03, bevelEnabled: true, bevelSize: .01, bevelThickness: .01, bevelSegments: 1 })), M.gold); st.position.set(-.0, y + 1.04, -.015); g.add(st); CLK.star = st;
    const sg = glow(0xffe6a8, .9, .5); sg.position.set(0, y + 1.05, 0); g.add(sg); CLK.starGlow = sg;
    // a band of gold leaves round the globe's waist
    const band = mesh(new THREE.TorusGeometry(.47, .025, 8, 64), M.gold, 0, y, 0, g); band.rotation.x = Math.PI / 2;
    const sp = new THREE.SpotLight(0xffe2b0, 40, 14, .33, .7, 1.4); sp.position.set(0, 7.6, 2.2); sp.target.position.set(0, 1.6, 0); root.add(sp, sp.target);
    hot("clock", g, [1.4, 3.3, 1.4], [0, 1.6, 0], [0, 2.95, 0]);
  })();

  /* ---------------- the year in gold neon, standing on the cornice above the grand window ---------------- */
  const YEAR = { digits: [], six: null, seven: null, flip: 0, want: 6 };
  function digitCurve(d) {
    const P = (x, y) => new THREE.Vector3(x - .31, y, 0), pts = [];
    if (d === "0") { for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; pts.push(P(.31 + Math.sin(a) * .25, .45 + Math.cos(a) * .41)); } }
    if (d === "2") { for (let i = 0; i <= 18; i++) { const a = (160 - i * 11.5) * D2R; pts.push(P(.31 + Math.cos(a) * .25, .64 + Math.sin(a) * .25)); } pts.push(P(.2, .32), P(.05, .05), P(.33, .05), P(.6, .05)); }
    if (d === "6") { pts.push(P(.55, .86), P(.4, .9), P(.2, .78), P(.08, .5)); for (let i = 0; i <= 26; i++) { const a = Math.PI + i / 26 * TAU; pts.push(P(.31 + Math.cos(a) * .24, .3 + Math.sin(a) * .26)); } }
    if (d === "7") { pts.push(P(.04, .86), P(.33, .86), P(.6, .86), P(.43, .45), P(.26, .05)); }
    return new THREE.CatmullRomCurve3(pts, false, "catmullrom", d === "7" || d === "2" ? .1 : .5);
  }
  (function year() {
    const g = new THREE.Group(); g.position.set(0, H + .34, -A + .45); root.add(g);
    const neon = keep(new THREE.MeshStandardMaterial({ color: 0xFFE8B0, emissive: 0xFFD27A, emissiveIntensity: 2.2, roughness: .3, metalness: 0 }));
    const back = keep(new THREE.MeshStandardMaterial({ color: 0x14224A, metalness: .3, roughness: .5 }));
    const S = 1.05, gap = .78 * S;
    "2026".split("").forEach((d, i) => {
      const x = (i - 1.5) * gap, dg = new THREE.Group(); dg.position.set(x, 0, 0); g.add(dg);
      const mk = (ch) => { const gg = new THREE.Group(); const c = digitCurve(ch); const t = new THREE.Mesh(keep(new THREE.TubeGeometry(c, 90, .045 * S, 10, ch === "0")), neon); t.scale.set(S, S, S); gg.add(t);
        // a dark backing channel behind the tube, and a soft halo
        const bk = new THREE.Mesh(keep(new THREE.TubeGeometry(c, 90, .075 * S, 8, ch === "0")), back); bk.scale.set(S, S, S * .35); bk.position.z = -.07; gg.add(bk);
        const ps = c.getSpacedPoints(26), pa = new Float32Array(ps.length * 3); ps.forEach((p, k) => { pa[k * 3] = p.x * S; pa[k * 3 + 1] = p.y * S; pa[k * 3 + 2] = .02; });
        const pg = keep(new THREE.BufferGeometry()); pg.setAttribute("position", new THREE.BufferAttribute(pa, 3));
        gg.add(new THREE.Points(pg, keep(new THREE.PointsMaterial({ map: glowTex, color: 0xffc870, size: .55, transparent: true, opacity: .42, depthWrite: false, blending: THREE.AdditiveBlending }))));
        return gg; };
      const a = mk(d); dg.add(a);
      if (i === 3) { const b = mk("7"); b.rotation.y = Math.PI; b.visible = false; dg.add(b); YEAR.six = dg; YEAR.a = a; YEAR.b = b; }
      YEAR.digits.push(dg);
    });
    // the little gold feet
    mesh(new THREE.BoxGeometry(3.4, .05, .25), M.gold, 0, .0, -.05, g);
    U.yearLight = new THREE.PointLight(0xffcf7a, 6, 6, 1.8); U.yearLight.position.set(0, .6, .8); g.add(U.yearLight);
  })();
  function yearPose() {
    const f = YEAR.flip, e = f < .5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
    YEAR.six.rotation.y = Math.PI * e; YEAR.a.visible = e < .5; YEAR.b.visible = e >= .5;
  }
  function setYear(seven, instant) {
    YEAR.want = seven ? 7 : 6;
    if (instant || RM()) YEAR.flip = seven ? 1 : 0;
    if (YEAR.six) yearPose();
  }

  /* ---------------- the telescope (pointing out through the slit) ---------------- */
  (function telescope() {
    const g = placed(-38, 4.6);
    // the pier, its feet and the mount
    mesh(cyl(.16, .22, 1.42, 24), M.iron, 0, .71, 0, g);
    for (let k = 0; k < 3; k++) { const f = mesh(new THREE.BoxGeometry(.12, .1, .7), M.iron, 0, .05, 0, g); f.rotation.y = k * TAU / 3; f.translateZ(.3); }
    mesh(cyl(.19, .19, .05, 24), M.brass, 0, 1.0, 0, g); mesh(cyl(.17, .17, .05, 24), M.brass, 0, 1.4, 0, g);
    const head = new THREE.Group(); head.position.set(0, 1.55, 0); g.add(head);
    mesh(new THREE.BoxGeometry(.26, .22, .3), M.brass, 0, 0, 0, head);
    // the tube, aimed at the sky in the slit
    const tube = new THREE.Group(); tube.position.set(0, .2, 0); head.add(tube);
    const len = 3.0;
    const body = mesh(cyl(.145, .12, len, 32), M.brass, 0, 0, 0, tube); body.rotation.x = Math.PI / 2; body.position.z = .5;
    const dew = mesh(cyl(.18, .175, .6, 32, true), M.brass, 0, 0, 0, tube); dew.rotation.x = Math.PI / 2; dew.position.z = 2.15;
    const lens = mesh(new THREE.CircleGeometry(.15, 32), keep(new THREE.MeshStandardMaterial({ color: 0x0a1230, metalness: .2, roughness: .05, envMapIntensity: 2 })), 0, 0, 1.95, tube); void lens;
    [-.6, .2, 1.0, 1.8].forEach((z) => { const b = mesh(new THREE.TorusGeometry(.15, .018, 8, 32), M.gold, 0, 0, z, tube); void b; });
    const fo = mesh(cyl(.06, .06, .3, 16), M.goldDim, 0, 0, 0, tube); fo.rotation.x = Math.PI / 2; fo.position.z = -1.12;
    const ep = mesh(cyl(.035, .045, .14, 16), M.black, 0, -.07, -1.3, tube); void ep;
    const fd = mesh(cyl(.04, .035, .7, 16), M.brass, 0, .2, .7, tube); fd.rotation.x = Math.PI / 2;
    mesh(new THREE.BoxGeometry(.03, .1, .03), M.brass, 0, .15, .5, tube); mesh(new THREE.BoxGeometry(.03, .1, .03), M.brass, 0, .15, .9, tube);
    const cw = mesh(cyl(.02, .02, .7, 8), M.iron, 0, 0, 0, head); cw.rotation.z = Math.PI / 2; cw.position.x = -.35;
    mesh(cyl(.09, .09, .14, 20), M.iron, -.66, 0, 0, head).rotation.z = Math.PI / 2;
    root.updateMatrixWorld(true);
    tube.lookAt(new THREE.Vector3(0, H + 6.5, -5.4));
    hot("telescope", g, [1.4, 2.6, 1.4], [0, 1.3, 0], [0, 2.4, 0]);
  })();

  /* ---------------- the vitrine: one medal per New Year achievement, lit when earned ---------------- */
  const MED = { list: [] };
  (function vitrine() {
    const g = placed(-100, A - .38), W = 1.9, Hc = 2.35, Dp = .55;
    mesh(new THREE.BoxGeometry(W + .1, .34, Dp + .1), M.walnut, 0, .17, 0, g);
    mesh(new THREE.BoxGeometry(W + .14, .14, Dp + .14), M.walnut2, 0, Hc + .07, 0, g); mesh(new THREE.BoxGeometry(W + .18, .03, Dp + .18), M.gold, 0, Hc + .15, 0, g);
    for (const x of [-W / 2, W / 2]) for (const z of [-Dp / 2, Dp / 2]) mesh(new THREE.BoxGeometry(.06, Hc - .34, .06), M.walnut2, x, (Hc + .34) / 2, z, g);
    mesh(new THREE.BoxGeometry(W, Hc - .34, .02), M.velvet, 0, (Hc + .34) / 2, -Dp / 2 + .02, g);
    const shelves = [.98, 1.52, 2.02];
    shelves.forEach((y) => mesh(new THREE.BoxGeometry(W - .06, .02, Dp - .06), M.glass, 0, y - .1, 0, g));
    const strip = mesh(new THREE.BoxGeometry(W - .1, .02, .04), keep(new THREE.MeshBasicMaterial({ color: 0xffe6b8 })), 0, Hc - .03, Dp / 2 - .06, g); void strip;
    const gl = mesh(new THREE.BoxGeometry(W, Hc - .34, .01), M.glass, 0, (Hc + .34) / 2, Dp / 2, g); gl.renderOrder = 3;
    for (const x of [-W / 2, W / 2]) { const s = mesh(new THREE.BoxGeometry(.01, Hc - .34, Dp), M.glass, x, (Hc + .34) / 2, 0, g); s.renderOrder = 3; }
    // the medals (filled in by setRewards)
    const per = [4, 4, 3]; let k = 0;
    shelves.forEach((y, s) => { for (let j = 0; j < per[s]; j++) {
      const x = (j - (per[s] - 1) / 2) * .4, m = new THREE.Group(); m.position.set(x, y - .09 + .12, .02); g.add(m);
      const faceM = keep(new THREE.MeshStandardMaterial({ color: 0x555a66, metalness: 1, roughness: .5 })); faceM._own = 1;
      const coin = mesh(cyl(.1, .1, .022, 32), faceM, 0, 0, 0, m); coin.rotation.x = Math.PI / 2 - .2;
      const rim = mesh(new THREE.TorusGeometry(.1, .012, 8, 32), faceM, 0, 0, 0, m); rim.rotation.x = -.2;
      const rib = mesh(new THREE.BoxGeometry(.06, .12, .01), keep(new THREE.MeshStandardMaterial({ color: 0x1E6B4B, roughness: .7 })), 0, .13, -.03, m); rib.rotation.x = -.2;
      mesh(new THREE.BoxGeometry(.1, .03, .08), M.walnut2, 0, -.105, -.01, m);
      MED.list.push({ m, faceM, k: k++ });
    } });
    hot("cabinet", g, [W + .2, Hc + .1, Dp + .3], [0, Hc / 2, .05], [0, Hc + .35, .2]);
  })();
  function setRewards(items) {
    (items || []).forEach((x, i) => {
      const md = MED.list[i]; if (!md) return;
      const col = x.rar === "rare" || x.rar === "epic" ? 0xE6C886 : x.rar === "uncommon" ? 0x3BA977 : 0xDCE2EA, on = x.status === "earned";
      md.faceM.color.setHex(on ? col : 0x3a3f4c); md.faceM.roughness = on ? .22 : .6; md.faceM.emissive.setHex(on ? 0x2a1d08 : 0); md.faceM._e0 = null; md.faceM.needsUpdate = true;
    });
  }

  /* ---------------- the featured species under a bell jar ---------------- */
  (function species() {
    const g = placed(-140, A - .7);
    mesh(cyl(.32, .38, .9, 8), M.marbleG, 0, .45, 0, g); mesh(cyl(.42, .42, .06, 8), M.gold, 0, .93, 0, g); mesh(cyl(.38, .38, .06, 32), M.walnut2, 0, .99, 0, g);
    // the branch and the gold-ringed cat snake coiled on it
    const br = new THREE.CatmullRomCurve3([new THREE.Vector3(-.28, 1.03, .05), new THREE.Vector3(-.1, 1.15, -.05), new THREE.Vector3(.08, 1.3, .02), new THREE.Vector3(.24, 1.42, -.04)]);
    mesh(new THREE.TubeGeometry(br, 24, .03, 8), keep(new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: .9 })), 0, 0, 0, g);
    const sp = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * TAU * 2.3, rr = .2 - .1 * t; sp.push(new THREE.Vector3(Math.cos(a) * rr * 1.1, 1.06 + t * .34 + Math.sin(a * 2) * .01, Math.sin(a) * rr * .8)); }
    const ringT = canvasTex(512, 64, (c, w, h) => { c.fillStyle = "#0b0b0d"; c.fillRect(0, 0, w, h); c.fillStyle = "#E6C14E"; for (let i = 0; i < 32; i++) c.fillRect(i * w / 32, 0, 3, h); });
    ringT.wrapS = THREE.RepeatWrapping; ringT.repeat.set(1, 1);
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 120, .026, 10), keep(new THREE.MeshStandardMaterial({ map: ringT, roughness: .25, metalness: .2 })), 0, 0, 0, g);
    const hp = sp[sp.length - 1], hd = mesh(new THREE.SphereGeometry(.035, 16, 12), M.black, hp.x + .02, hp.y + .01, hp.z, g); hd.scale.set(1.5, .85, 1);
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.008, 8, 6), M.gold, hp.x + .045, hp.y + .022, hp.z + s * .02, g);
    // the bell jar and a brass name plate
    const jar = mesh(cyl(.36, .36, .7, 40, true), M.glass, 0, 1.37, 0, g); jar.renderOrder = 3;
    const cap = mesh(new THREE.SphereGeometry(.36, 40, 16, 0, TAU, 0, Math.PI / 2), M.glass, 0, 1.72, 0, g); cap.renderOrder = 3;
    mesh(new THREE.SphereGeometry(.035, 12, 8), M.gold, 0, 2.1, 0, g);
    const pl = canvasTex(512, 128, (c, w, h) => { c.fillStyle = "#C9A35E"; c.fillRect(0, 0, w, h); c.fillStyle = "#2a1d08"; c.font = "italic 600 50px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Boiga dendrophila", w / 2, h / 2); });
    mesh(new THREE.PlaneGeometry(.4, .1), mat({ map: pl, metalness: .6, roughness: .4 }), 0, .7, .35, g).rotation.x = -.15;
    hot("species", g, [1.0, 2.2, 1.0], [0, 1.1, 0], [0, 2.3, 0]);
  })();

  /* ---------------- the lectern with the year book ---------------- */
  (function lectern() {
    const g = placed(38, 4.6);   // (its slanted top faces the middle of the room, where you stand)
    mesh(cyl(.06, .08, 1.0, 12), M.walnut2, 0, .55, 0, g); mesh(cyl(.3, .34, .08, 6), M.walnut, 0, .04, 0, g);
    const top = new THREE.Group(); top.position.set(0, 1.08, 0); top.rotation.x = .38; g.add(top);
    mesh(new THREE.BoxGeometry(.7, .04, .5), M.walnut, 0, 0, 0, top); mesh(new THREE.BoxGeometry(.7, .06, .03), M.gold, 0, .02, .26, top);
    const pageT = canvasTex(512, 384, (c, w, h) => { c.fillStyle = "#F3EAD3"; c.fillRect(0, 0, w, h); c.fillStyle = "#8A6A35"; c.font = "600 30px Georgia, serif"; c.textAlign = "center"; c.fillText("2026", w * .25, 52); c.fillText("2027", w * .75, 52);
      c.strokeStyle = "rgba(60,50,40,.35)"; c.lineWidth = 2; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(24, 90 + i * 30); c.lineTo(w / 2 - 24, 90 + i * 30); c.stroke(); } c.strokeStyle = "rgba(201,168,102,.6)"; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
      c.font = "italic 24px Georgia, serif"; c.fillStyle = "#14224A"; c.fillText("a fresh page", w * .75, 200); });
    mesh(new THREE.BoxGeometry(.6, .03, .42), keep(new THREE.MeshStandardMaterial({ color: 0x1B2A55, roughness: .6 })), 0, .035, 0, top);
    const pg = mesh(new THREE.BoxGeometry(.56, .025, .38), keep(new THREE.MeshStandardMaterial({ map: pageT, roughness: .9 })), 0, .06, 0, top); void pg;
    mesh(new THREE.BoxGeometry(.02, .005, .3), M.gold, .05, .075, -.1, top);
    // a little brass lamp beside the book
    const lp = new THREE.Group(); lp.position.set(.42, 1.0, -.05); g.add(lp);
    mesh(cyl(.05, .07, .04, 16), M.brass, 0, 0, 0, lp); mesh(cyl(.012, .012, .3, 8), M.brass, 0, .15, 0, lp);
    mesh(cyl(.06, .1, .1, 16, true), keep(new THREE.MeshStandardMaterial({ color: 0x2F9E6E, emissive: 0x1e6b4b, emissiveIntensity: .6, roughness: .5, side: THREE.DoubleSide })), 0, .3, 0, lp);
    const lg = glow(0xffe0a8, .7, .7); lg.position.set(0, .26, 0); lp.add(lg);
    hot("album", g, [1.0, 1.5, .9], [0, .75, 0], [0, 1.55, 0]);
  })();

  /* ---------------- the reward display: the 2027 medal under glass ---------------- */
  (function display() {
    const g = placed(100, A - .7);
    mesh(cyl(.5, .56, .3, 8), M.marbleG, 0, .15, 0, g); mesh(cyl(.4, .44, .7, 8), M.marbleG, 0, .65, 0, g); mesh(cyl(.47, .47, .05, 8), M.gold, 0, 1.02, 0, g);
    const mt = canvasTex(512, 512, (c, w) => { const r = c.createRadialGradient(w * .4, w * .35, 10, w / 2, w / 2, w / 2); r.addColorStop(0, "#FFF1C8"); r.addColorStop(.6, "#D9B66C"); r.addColorStop(1, "#9C7B42"); c.fillStyle = r; c.fillRect(0, 0, w, w);
      c.strokeStyle = "#7E6234"; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, w / 2, w * .4, 0, TAU); c.stroke(); c.fillStyle = "#3A2B10"; c.font = "800 150px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("2027", w / 2, w / 2 + 8);
      c.font = "700 34px Inter, Arial, sans-serif"; c.fillText("NEW YEAR", w / 2, w * .25); c.fillText("SNAKELIST", w / 2, w * .76); });
    const md = new THREE.Group(); md.position.set(0, 1.55, 0); g.add(md); U.medal = md;
    const coin = mesh(cyl(.28, .28, .04, 48), M.gold, 0, 0, 0, md); coin.rotation.x = Math.PI / 2;
    const face = mesh(new THREE.CircleGeometry(.27, 48), mat({ map: mt, metalness: .85, roughness: .28 }), 0, 0, .021, md); void face;
    const face2 = mesh(new THREE.CircleGeometry(.27, 48), mat({ map: mt, metalness: .85, roughness: .28 }), 0, 0, -.021, md); face2.rotation.y = Math.PI;
    mesh(new THREE.BoxGeometry(.05, .3, .05), M.brass, 0, 1.2, 0, g);
    const rb = mesh(new THREE.BoxGeometry(.14, .26, .01), keep(new THREE.MeshStandardMaterial({ color: 0x1E6B4B, roughness: .7 })), 0, 1.9, -.02, g); void rb;
    const jar = mesh(cyl(.4, .4, .95, 40, true), M.glass, 0, 1.52, 0, g); jar.renderOrder = 3;
    const cap = mesh(new THREE.SphereGeometry(.4, 40, 16, 0, TAU, 0, Math.PI / 2), M.glass, 0, 2.0, 0, g); cap.renderOrder = 3;
    const dg = glow(0xffe0a0, 1.4, .3); dg.position.set(0, 1.55, .1); g.add(dg);
    hot("display", g, [1.1, 2.5, 1.1], [0, 1.2, 0], [0, 2.6, 0]);
  })();

  /* ---------------- the firework workshop ---------------- */
  (function workshop() {
    const g = placed(140, A - .72);
    mesh(new THREE.BoxGeometry(1.5, .06, .7), M.walnut2, 0, .92, 0, g);
    for (const x of [-.68, .68]) for (const z of [-.28, .28]) mesh(new THREE.BoxGeometry(.06, .9, .06), M.walnut, x, .45, z, g);
    mesh(new THREE.BoxGeometry(.7, .14, .26), M.walnut, -.25, 1.02, -.1, g);
    const cols = [0x14224A, 0xE2C98F, 0x2F9E6E, 0xDCE2EA, 0x6CC95A];
    cols.forEach((c, i) => { const x = -.5 + i * .125; const m = keep(new THREE.MeshStandardMaterial({ color: c, roughness: .5, metalness: c === 0xE2C98F || c === 0xDCE2EA ? .7 : .1 }));
      mesh(cyl(.035, .035, .5, 12), m, x, 1.3, -.1, g); mesh(new THREE.ConeGeometry(.045, .12, 12), M.gold, x, 1.61, -.1, g); mesh(cyl(.004, .004, .5, 4), M.walnut2, x, .9, -.1, g); });
    const sp = mesh(new THREE.TorusGeometry(.08, .025, 8, 24), keep(new THREE.MeshStandardMaterial({ color: 0x8a6a35, roughness: .8 })), .35, .98, .1, g); sp.rotation.x = Math.PI / 2;
    // the brass launch lever
    mesh(cyl(.06, .07, .06, 16), M.brass, .55, .98, -.05, g); const lv = mesh(cyl(.015, .015, .32, 8), M.brass, .55, 1.12, -.05, g); lv.rotation.z = -.4; mesh(new THREE.SphereGeometry(.035, 12, 8), keep(new THREE.MeshStandardMaterial({ color: 0xB63848, roughness: .4 })), .62, 1.27, -.05, g);
    // a framed sheet of firework designs on the wall
    const sh = canvasTex(512, 640, (c, w, h) => { c.fillStyle = "#0E1A3C"; c.fillRect(0, 0, w, h); c.strokeStyle = "#E2C98F"; c.fillStyle = "#E2C98F"; c.lineWidth = 2; c.font = "600 32px Georgia, serif"; c.textAlign = "center"; c.fillText("Firework designs", w / 2, 52);
      const burst = (x, y, r, n, k) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; c.beginPath(); c.moveTo(x + Math.cos(a) * r * .25, y + Math.sin(a) * r * .25); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); } c.font = "20px Inter, Arial"; c.fillText(k, x, y + r + 28); };
      burst(130, 180, 70, 24, "Peony"); burst(380, 180, 70, 36, "Ring"); burst(130, 420, 70, 16, "Willow");
      c.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, x = 330 + Math.sin(t * TAU * 1.0) * 60, y = 350 + t * 140; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); c.font = "20px Inter, Arial"; c.fillText("Serpent", 380, 530); });
    mesh(new THREE.BoxGeometry(.98, 1.2, .05), M.gold, 0, 2.35, -.42, g); mesh(new THREE.PlaneGeometry(.88, 1.1), mat({ map: sh, roughness: .8, emissive: 0xffffff, emissiveMap: sh, emissiveIntensity: .12 }), 0, 2.35, -.39, g);
    hot("fwmaker", g, [1.6, 2.0, .9], [0, 1.0, 0], [0, 1.9, .1]);
  })();

  /* ---------------- the grand window (decorations hang here), the door, two star charts ---------------- */
  const DECO = { g: new THREE.Group(), id: "" };
  (function windowHot() {
    const g = placed(0, 0); g.add(DECO.g); DECO.g.position.set(0, 0, -A + .25);
    hot("window", g, [3.6, 4.6, .6], [0, 2.9, -A + .3], [-1.2, 1.25, -A + .4]);
    // the double door behind you (south)
    const d = placed(180, 0);
    mesh(new THREE.BoxGeometry(2.1, 3.3, .08), M.walnut, 0, 1.65, -A + .06, d); mesh(new THREE.BoxGeometry(2.3, .12, .14), M.gold, 0, 3.32, -A + .08, d);
    mesh(new THREE.BoxGeometry(.02, 3.2, .1), M.goldDim, 0, 1.6, -A + .1, d); for (const x of [-.18, .18]) mesh(new THREE.SphereGeometry(.04, 12, 8), M.gold, x, 1.4, -A + .14, d);
    const tr = mesh(new THREE.CircleGeometry(1.05, 32, 0, Math.PI), keep(new THREE.MeshStandardMaterial({ color: 0x1a2650, emissive: 0x3a5090, emissiveIntensity: .3 })), 0, 3.4, -A + .05, d); void tr;
    // star charts above the vitrine and the reward display
    const chart = canvasTex(512, 640, (c, w, h) => { c.fillStyle = "#F0E6CC"; c.fillRect(0, 0, w, h); c.strokeStyle = "#8A6A35"; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h / 2 + 20, 200, 0, TAU); c.stroke(); c.lineWidth = 1; c.beginPath(); c.arc(w / 2, h / 2 + 20, 140, 0, TAU); c.stroke();
      const r = rng(3); c.fillStyle = "#14224A"; for (let i = 0; i < 120; i++) { const a = r() * TAU, d2 = Math.sqrt(r()) * 195; c.beginPath(); c.arc(w / 2 + Math.cos(a) * d2, h / 2 + 20 + Math.sin(a) * d2, r() < .1 ? 3 : 1.4, 0, TAU); c.fill(); }
      c.font = "600 30px Georgia, serif"; c.textAlign = "center"; c.fillText("Serpentes Caeli", w / 2, 60); c.font = "italic 20px Georgia, serif"; c.fillText("the snakes of the sky · MMXXVII", w / 2, h - 30); });
    for (const deg of [-100, 100]) { const p = placed(deg, 0); mesh(new THREE.BoxGeometry(1.06, 1.3, .05), M.gold, 0, 3.75, -A + .05, p); mesh(new THREE.PlaneGeometry(.96, 1.2), mat({ map: chart, roughness: .9 }), 0, 3.75, -A + .08, p); }
  })();
  function decoArt(id) {
    while (DECO.g.children.length) { const c = DECO.g.children.pop(); c.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); }
    DECO.id = id || "";
    const w = WIN[0], top = w.spring + w.hw, g = DECO.g;
    if (id === "garland") {
      const sg = keep(new THREE.ExtrudeGeometry(starShape(.11, .05, 5), { depth: .025, bevelEnabled: false }));
      const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12, x = -w.hw + t * w.hw * 2, y = top - .55 - .7 * Math.sin(t * Math.PI) + .0; pts.push(new THREE.Vector3(x, y + .15, 0)); if (i % 1 === 0 && i > 0 && i < 12) { const s = new THREE.Mesh(sg, i % 2 ? M.silver : M.gold); s.position.set(x, y + .05, .02); g.add(s); } }
      const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .008, 4), M.gold); g.add(c);
    } else if (id === "moon") {
      const s = new THREE.Shape(); s.absarc(0, 0, .42, -1.2, 1.2 + Math.PI * 0, false); s.absarc(0, 0, .42, 1.2, -1.2 + TAU, false);
      const cr = new THREE.Shape(); cr.absarc(0, 0, .42, .5 * Math.PI, 1.5 * Math.PI, false); cr.absarc(-.14, 0, .34, 1.5 * Math.PI, .5 * Math.PI, true);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(cr, { depth: .06, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }), M.silver); m.position.set(0, top - 1.0, 0); g.add(m);
      const th = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .6, 4), M.gold); th.position.set(-.02, top - .3, .03); g.add(th);
      const gl2 = glow(0xd8e4ff, 1.4, .35); gl2.position.set(0, top - 1.0, .1); g.add(gl2);
    } else if (id === "lantern") {
      for (const x of [-.95, .95]) { const l = new THREE.Group(); l.position.set(x, top - 1.25, .05); g.add(l);
        l.add(new THREE.Mesh(new THREE.BoxGeometry(.26, .4, .26), keep(new THREE.MeshStandardMaterial({ color: 0x2F9E6E, emissive: 0x2F9E6E, emissiveIntensity: .7, transparent: true, opacity: .85, roughness: .4 }))));
        const cap = new THREE.Mesh(new THREE.ConeGeometry(.22, .14, 4), M.gold); cap.position.y = .27; cap.rotation.y = Math.PI / 4; l.add(cap);
        const bt = new THREE.Mesh(new THREE.BoxGeometry(.3, .04, .3), M.gold); bt.position.y = -.22; l.add(bt);
        const th = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .7, 4), M.gold); th.position.y = .65; l.add(th);
        const gl2 = glow(0xffe2a0, 1.2, .55); l.add(gl2); }
    }
  }

  /* ---------------- the lucky charms: seven little gold snake coils, hidden around the room ---------------- */
  const CH = { list: [], found: {} };
  const CHARMS = [
    { id: "c1", at: [-100, A - .38], y: 2.6, dx: .7, label: "on top of the vitrine" },
    { id: "c2", at: [-38, 4.6], y: .12, dx: .32, label: "at the foot of the telescope" },
    { id: "c3", at: [72, A - .45], y: .99, dx: -.9, label: "on a window sill" },
    { id: "c4", at: [162, A - .2], y: 3.3, dx: 0, label: "on a sconce behind you" },
    { id: "c5", at: [-52, A - .35], y: H + .45, dx: 0, label: "up on the cornice" },
    { id: "c6", at: [0, 1.3], y: .05, dx: .2, label: "on the floor on the far side of the clock" },
    { id: "c7", at: [140, A - .72], y: .08, dx: -.45, label: "under the firework workshop table" }
  ];
  (function charms() {
    CHARMS.forEach((c, i) => {
      const g = placed(c.at[0], c.at[1]); const m = new THREE.Group(); m.position.set(c.dx, c.y, 0); g.add(m);
      // a little coiled snake in gold: a ring of body and a head
      const pts = []; for (let k = 0; k <= 40; k++) { const t = k / 40, a = t * TAU * 1.6; pts.push(new THREE.Vector3(Math.cos(a) * (.07 - t * .025), .03 + t * .05, Math.sin(a) * (.07 - t * .025))); }
      const body = new THREE.Mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, .014, 6)), M.gold); m.add(body);
      const head = new THREE.Mesh(keep(new THREE.SphereGeometry(.02, 10, 8)), M.gold); head.position.copy(pts[pts.length - 1]); head.scale.set(1.4, .9, 1); m.add(head);
      const gl2 = glow(0xffe08a, .45, .7); gl2.position.y = .06; m.add(gl2);
      const pr = new THREE.Mesh(keep(new THREE.SphereGeometry(.24, 8, 6)), keep(new THREE.MeshBasicMaterial({ visible: false }))); pr.position.y = .05; pr.userData.charm = c.id; m.add(pr);
      CH.list.push({ id: c.id, m, pr, i, label: c.label, gone: 0 });
    });
  })();
  function setCharms(found) { CH.found = found || {}; CH.list.forEach((c) => { const f = !!CH.found[c.id]; if (f) { c.gone = 1; c.m.visible = false; } else { c.gone = 0; c.m.visible = true; c.m.scale.setScalar(1); } }); wake(); }

  /* ---------------- lighting ---------------- */
  scene.add(new THREE.HemisphereLight(0x3a4f8f, 0x1c140c, .9));
  const moonL = new THREE.DirectionalLight(0x9fb6ff, .55); moonL.position.set(-4, 12, -14); scene.add(moonL);
  [[-126, 0xffcf90], [-54, 0xffd8a0], [54, 0xffd8a0], [126, 0xffcf90]].forEach((q) => { const p = polar(q[0] + 18 * 0, R * .8); const l = new THREE.PointLight(q[1], 9, 9, 1.7); l.position.set(p[0], 3.2, p[1]); scene.add(l); });
  // the fireworks' light, coming in through the windows
  const flash = new THREE.PointLight(0xffffff, 0, 60, 1.2); flash.position.set(0, 7, -16); scene.add(flash);
  const flashC = new THREE.Color(), flashT = new THREE.Color(); let flashI = 0;

  /* ================= fireworks: one point cloud (and its reflection in the river) ================= */
  const FW = (function () {
    const MAX = 5200, pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), al = new Float32Array(MAX), sz = new Float32Array(MAX);
    const vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), maxl = new Float32Array(MAX), drag = new Float32Array(MAX), kind = new Uint8Array(MAX), base = new Float32Array(MAX * 3);
    const free = []; for (let i = MAX - 1; i >= 0; i--) free.push(i);
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("aSize", new THREE.BufferAttribute(sz, 1).setUsage(THREE.DynamicDrawUsage));
    const uni = { uScale: { value: 600 }, uMirror: { value: 0 }, uWater: { value: WATER } };
    const vs = "attribute vec3 aColor; attribute float aAlpha; attribute float aSize; uniform float uScale; uniform float uMirror; uniform float uWater; varying vec3 vC; varying float vA;" +
      "void main(){ vec3 p = position; if (uMirror > .5) p.y = 2.0*uWater - p.y; vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = aAlpha <= 0.0 ? 0.0 : clamp(aSize*uScale/-mv.z, 1.0, 90.0); vC = aColor; vA = aAlpha * (uMirror > .5 ? .3 : 1.0); }";
    const fs = "varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.0,d); a = a*a*(1.6-.6*a); gl_FragColor = vec4(vC + vec3(.35)*smoothstep(.18,.0,d), a*vA); }";
    const m1 = keep(new THREE.ShaderMaterial({ uniforms: uni, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const uni2 = Object.assign({}, uni, { uMirror: { value: 1 } });
    const m2 = keep(new THREE.ShaderMaterial({ uniforms: uni2, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const pts = new THREE.Points(geo, m1), refl = new THREE.Points(geo, m2); pts.frustumCulled = refl.frustumCulled = false; pts.renderOrder = 5; refl.renderOrder = -4; root.add(pts, refl);
    // big soft glows where a shell bursts (the lit smoke)
    const halos = []; for (let i = 0; i < 10; i++) { const s = glow(0xffffff, 1, 0); s.visible = false; root.add(s); halos.push({ s, t: 0 }); }
    const rockets = [];
    let live = 0;
    const PALS = {
      gold: [[1, .84, .52], [1, .74, .38], [1, .93, .7]], silver: [[.9, .94, 1], [1, 1, 1], [.78, .84, .95]], emerald: [[.36, .9, .58], [.6, 1, .74], [.2, .7, .45]],
      green: [[.45, .9, .32], [.7, 1, .5], [.3, .75, .25]], night: [[1, .84, .52], [.9, .94, 1], [.4, .9, .6]], champagne: [[1, .9, .7], [1, .97, .88], [.95, .8, .55]]
    };
    function spawn(x, y, z, vx, vy, vz, c, size, lt, dr, k) {
      const i = free.pop(); if (i == null) return -1;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      base[i * 3] = col[i * 3] = c[0]; base[i * 3 + 1] = col[i * 3 + 1] = c[1]; base[i * 3 + 2] = col[i * 3 + 2] = c[2];
      sz[i] = size; life[i] = 0; maxl[i] = lt; drag[i] = dr; kind[i] = k || 0; al[i] = 1; live++; return i;
    }
    let digitPts = null;
    function digits2027() {
      if (digitPts) return digitPts;
      const c = document.createElement("canvas"), w = 220, h = 90; c.width = w; c.height = h; const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.font = "800 78px Georgia, 'Times New Roman', serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("2027", w / 2, h / 2 + 4);
      const d = g.getImageData(0, 0, w, h).data, out = [];
      for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (d[(y * w + x) * 4 + 3] > 128) out.push([(x - w / 2) / (w / 2), -(y - h / 2) / (w / 2)]);
      digitPts = out; return out;
    }
    // the S of SnakeList, as a serpent of sparks
    function serpentPts(n) { const out = []; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = (t * 1.6 - .3) * Math.PI * 2; out.push([Math.sin(a) * .5 * (1 - t * .15), .9 - t * 1.8]); } return out; }
    function burst(p, spec) {
      const pal = PALS[spec.pal] || PALS.night, shape = spec.shape || "peony", big = spec.big ? 1.35 : 1, sp = (spec.speed || 26) * big;
      const view = new THREE.Vector3(-p.x, 2 - p.y, -p.z).normalize(), right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), view).normalize(), up = new THREE.Vector3().crossVectors(view, right).normalize();
      const pc = (k) => pal[k % pal.length];
      if (shape === "ring") {
        const n = 110, tilt = (Math.random() - .5) * 1.0, ax = right.clone().applyAxisAngle(view, tilt), ay = up.clone().multiplyScalar(.55).addScaledVector(view, .45).normalize();
        for (let i = 0; i < n; i++) { const a = i / n * TAU, v = ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(ay, Math.sin(a)).multiplyScalar(sp); spawn(p.x, p.y, p.z, v.x, v.y, v.z, pc(i), 1.3, 1.9 + Math.random() * .4, 1.25, 0); }
        for (let i = 0; i < 40; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(sp * .25); spawn(p.x, p.y, p.z, v.x, v.y, v.z, [1, 1, 1], 1, 1.2, 1.5, 1); }
      } else if (shape === "willow") {
        const n = 150; for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(sp * (.7 + Math.random() * .35)); v.y += 4; spawn(p.x, p.y, p.z, v.x, v.y, v.z, PALS.gold[i % 3], 1.15, 3.4 + Math.random() * .8, 1.9, 2); }
      } else if (shape === "serpent" || shape === "digits") {
        const src = shape === "digits" ? digits2027() : serpentPts(140), scale = shape === "digits" ? 13 * big : 14 * big;
        src.forEach((q, i) => { const v = right.clone().multiplyScalar(q[0] * scale * 1.6).addScaledVector(up, q[1] * scale * 1.6); spawn(p.x, p.y, p.z, v.x, v.y, v.z, pc(i), shape === "digits" ? 1.2 : 1.25, shape === "digits" ? 3.6 : 2.6, 1.6, shape === "digits" ? 4 : 3); });
        if (shape === "serpent") { const v = right.clone().multiplyScalar(src[0][0] * scale * 1.6).addScaledVector(up, src[0][1] * scale * 1.6); spawn(p.x, p.y, p.z, v.x, v.y, v.z, [1, .95, .8], 3.4, 2.6, 1.6, 3); }
      } else if (shape === "glitter") {
        const n = 220; for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(sp * Math.cbrt(Math.random())); spawn(p.x, p.y, p.z, v.x, v.y, v.z, PALS.silver[i % 3], .95, 1.6 + Math.random() * .8, 1.3, 1); }
      } else {
        // peony: an even sphere, with a second colour inside (a pistil)
        const n = 170; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; const v = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(sp * (.92 + Math.random() * .12)); spawn(p.x, p.y, p.z, v.x, v.y, v.z, pc(0), 1.35, 2.0 + Math.random() * .5, 1.3, i % 4 === 0 ? 1 : 0); }
        for (let i = 0; i < 50; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(sp * .42); spawn(p.x, p.y, p.z, v.x, v.y, v.z, pc(1), 1.1, 1.5, 1.4, 0); }
      }
      const h = halos.find((x) => x.t <= 0) || halos[0]; h.s.visible = true; h.s.position.copy(p); h.s.material.color.setRGB(pal[0][0], pal[0][1], pal[0][2]); h.t = 1; h.size = 70 * big;
      flashT.setRGB(pal[0][0], pal[0][1], pal[0][2]); flashI = Math.min(1.6, flashI + (spec.big ? 1.3 : .9)); flashC.copy(flashT);
      if (o.onBurst) try { o.onBurst(); } catch (e) {}
    }
    function launchPos(t) { const along = t == null ? (Math.random() - .5) * 320 : t; return new THREE.Vector3(RIV.n.x * RIV.c + RIVP.x * along, WATER, RIV.n.y * RIV.c + RIVP.y * along); }
    function launch(spec) {
      spec = spec || {};
      const hi = spec.at == null && Math.random() < .45;
      if (hi) spec = Object.assign({ at: 32 + (Math.random() - .5) * 30 }, spec);
      const from = launchPos(spec.at), h = spec.h != null ? spec.h : hi ? 78 + Math.random() * 28 : 18 + Math.random() * 26;
      if (RM()) { burstStill(from.setY(h), spec); return; }
      rockets.push({ p: from, v: new THREE.Vector3((Math.random() - .5) * 2, 0, (Math.random() - .5) * 2), top: h, spec, t: 0 });
    }
    function burstStill(p, spec) {
      // reduce motion: the burst drawn as it looks at its fullest, held still for a few seconds
      burst(p, spec);
      for (let k = 0; k < 18; k++) step(1 / 30, true);
    }
    let rmHold = 0;
    function step(dt, still) {
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]; r.t += dt; const sp = 70; r.p.y += sp * dt; r.p.x += r.v.x * dt; r.p.z += r.v.z * dt;
        if (Math.random() < .9) spawn(r.p.x + (Math.random() - .5) * .3, r.p.y - 1, r.p.z, (Math.random() - .5) * 2, -6 - Math.random() * 6, (Math.random() - .5) * 2, [1, .78, .45], .9, .45 + Math.random() * .3, 2.5, 5);
        if (r.p.y >= r.top) { burst(r.p, r.spec); rockets.splice(i, 1); }
      }
      if (!live) return;
      const t = U.uTime.value;
      for (let i = 0; i < MAX; i++) {
        if (al[i] <= 0) continue;
        {
          life[i] += dt; if (life[i] >= maxl[i]) { al[i] = 0; free.push(i); live--; continue; }
          const k = kind[i], dd = Math.exp(-drag[i] * dt), g = k === 2 ? 5.5 : k === 4 ? 1.8 : 7.5;
          vel[i * 3] *= dd; vel[i * 3 + 1] = vel[i * 3 + 1] * dd - g * dt; vel[i * 3 + 2] *= dd;
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          const f = life[i] / maxl[i]; let a = Math.pow(1 - f, 1.3);
          if (k === 1 && f > .35) a *= .35 + .65 * (Math.sin(t * 40 + i * 1.7) > .2 ? 1 : .15);
          if (k === 2) { const w = Math.min(1, f * 2.5); col[i * 3] = base[i * 3]; col[i * 3 + 1] = base[i * 3 + 1] * (1 - .25 * w); col[i * 3 + 2] = base[i * 3 + 2] * (1 - .55 * w); }
          if (k === 5) a *= .8;
          al[i] = Math.max(.0001, a);
          // the willows and the serpents leave a few drifting sparks
          if ((k === 2 || k === 3) && Math.random() < .06 && f < .7) spawn(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], 0, -1, 0, [1, .8, .5], .7, .7, 3, 5);
        }
      }
    }
    function update(dt) {
      if (RM()) { rmHold -= dt; } else step(dt);
      for (const h of halos) if (h.t > 0) { h.t -= dt * 1.4; const s = h.size * (1.1 - h.t * .2); h.s.scale.set(s, s, 1); h.s.material.opacity = Math.max(0, h.t) * .18; if (h.t <= 0) h.s.visible = false; }
      geo.attributes.position.needsUpdate = true; geo.attributes.aColor.needsUpdate = true; geo.attributes.aAlpha.needsUpdate = true; geo.attributes.aSize.needsUpdate = true;
    }
    function clear() { for (let i = 0; i < MAX; i++) if (al[i] > 0) { al[i] = 0; free.push(i); } live = 0; rockets.length = 0; halos.forEach((h) => { h.t = 0; h.s.visible = false; }); geo.attributes.aAlpha.needsUpdate = true; }
    function sparkle(p, n) {
      for (let i = 0; i < (n || 40); i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(.6 + Math.random() * .9); v.y += .6; spawn(p.x, p.y, p.z, v.x, v.y, v.z, PALS.gold[i % 3], .09, .9 + Math.random() * .5, 1.8, 1); }
    }
    return { launch, burst, update, clear, sparkle, uni, uni2, busy: () => live > 0 || rockets.length > 0, pal: PALS, launchPos, still: burstStill };
  })();

  /* ---------------- confetti at midnight (gold, silver, emerald), inside the room ---------------- */
  const CF = (function () {
    const n = 420, im = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(.05, .03)), keep(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: .7, roughness: .3 })), n), q = new THREE.Object3D(), st = [];
    const cols = [0xE6C886, 0xDCE2EA, 0x3BA977, 0xF3E2B3, 0x6CC95A]; const c = new THREE.Color();
    for (let i = 0; i < n; i++) { c.setHex(cols[i % cols.length]); im.setColorAt(i, c); st.push({ p: new THREE.Vector3(), v: 0, r: new THREE.Euler(), w: new THREE.Vector3(), ph: Math.random() * TAU }); }
    im.visible = false; im.frustumCulled = false; root.add(im); let t = 0;
    function start() { if (RM()) return; t = 14; im.visible = true; st.forEach((s) => { const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * 6.5; s.p.set(Math.sin(a) * rr, 6 + Math.random() * 5, Math.cos(a) * rr); s.v = .55 + Math.random() * .6; s.w.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); }); }
    function update(dt) {
      if (t <= 0) return; t -= dt; if (t <= 0) { im.visible = false; return; }
      st.forEach((s, i) => { s.p.y -= s.v * dt; s.p.x += Math.sin(U.uTime.value * 1.7 + s.ph) * .25 * dt; if (s.p.y < .02) { s.p.y = .015; } else { s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt; }
        q.position.copy(s.p); q.rotation.copy(s.r); q.scale.setScalar(Math.min(1, t / 2)); q.updateMatrix(); im.setMatrixAt(i, q.matrix); });
      im.instanceMatrix.needsUpdate = true;
    }
    return { start, update, busy: () => t > 0, stop: () => { t = 0; im.visible = false; } };
  })();

  /* ================= the camera: you stand in the room and look around ================= */
  const CAM = { yaw: 0, pitch: .13, dist: 5.9, ty: 0, tp: .13, td: 5.9, eye: 1.72, YAW: 2.2, PMIN: -.32, PMAX: .95, DMIN: 2.4, DMAX: 6.1 };
  const DEF = { yaw: 0, pitch: .13, dist: 5.9 };
  function camApply() {
    const v = new THREE.Vector3(Math.sin(CAM.yaw) * Math.cos(CAM.pitch), Math.sin(CAM.pitch), -Math.cos(CAM.yaw) * Math.cos(CAM.pitch));
    const eye = new THREE.Vector3(-Math.sin(CAM.yaw) * CAM.dist, CAM.eye, Math.cos(CAM.yaw) * CAM.dist);
    camera.position.copy(eye); camera.lookAt(eye.clone().add(v));
  }
  function setView(y, p, d, instant) {
    CAM.ty = clamp(y, -CAM.YAW, CAM.YAW); CAM.tp = clamp(p, CAM.PMIN, CAM.PMAX); CAM.td = clamp(d, CAM.DMIN, CAM.DMAX);
    if (instant || RM()) { CAM.yaw = CAM.ty; CAM.pitch = CAM.tp; CAM.dist = CAM.td; }
    wake();
  }
  function camStep(dt) {
    const k = 1 - Math.exp(-dt * 9);
    const dy = CAM.ty - CAM.yaw, dp = CAM.tp - CAM.pitch, dd = CAM.td - CAM.dist;
    CAM.yaw += dy * k; CAM.pitch += dp * k; CAM.dist += dd * k;
    const moving = Math.abs(dy) + Math.abs(dp) + Math.abs(dd) > .0005;
    if (!moving) { CAM.yaw = CAM.ty; CAM.pitch = CAM.tp; CAM.dist = CAM.td; }
    return moving;
  }
  // look towards a thing (used by "show me", the activities and the midnight moment)
  function lookAt(id) {
    const h = hots[id]; let p;
    if (h) { p = new THREE.Vector3(); h.anchor.getWorldPosition(p); }
    else if (id === "sky") p = new THREE.Vector3(0, 30, -90);
    else if (CH.list.find((c) => c.id === id)) { p = new THREE.Vector3(); CH.list.find((c) => c.id === id).m.getWorldPosition(p); }
    if (!p) return;
    // stand on the opposite side of the room from the thing, then face it
    const ang = Math.atan2(p.x, -p.z), far = Math.hypot(p.x, p.z) > 3.5;
    let yaw = far ? ang : CAM.ty; yaw = clamp(yaw, -CAM.YAW, CAM.YAW);
    const d = id === "sky" ? 5.2 : far ? 4.6 : 4.2;
    const eye = new THREE.Vector3(-Math.sin(yaw) * d, CAM.eye, Math.cos(yaw) * d), to = p.clone().sub(eye);
    const yaw2 = Math.atan2(to.x, -to.z), pitch = Math.atan2(to.y, Math.hypot(to.x, to.z));
    setView(far ? yaw2 : yaw, pitch, d);
  }

  /* ---------------- picking and the soft highlight ---------------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pickables = () => Object.keys(hots).map((k) => hots[k].proxy).concat(CH.list.filter((c) => !c.gone).map((c) => c.pr));
  let hoverId = null; const HLC = new THREE.Color(0x4a3a18);
  function pickAt(cx, cy) {
    const r = canvas.getBoundingClientRect(); if (!r.width) return null;
    ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables(), false)[0]; if (!hit) return null;
    return hit.object.userData.charm ? { charm: hit.object.userData.charm } : { hot: hit.object.userData.hot };
  }
  function highlight(id) { if (hoverId === id) return; hoverId = id; wake(); }
  function hlStep(dt) {
    let moving = false;
    Object.keys(hots).forEach((k) => { const h = hots[k], want = k === hoverId ? 1 : 0; if (h.k === want) return;
      if (Math.abs(h.k - want) > .01) { h.k += (want - h.k) * (1 - Math.exp(-dt * 12)); moving = true; } else h.k = want;
      h.ring.material.opacity = h.k * .55; h.mats.forEach((m) => { if (!m._e0) m._e0 = m.emissive.clone(); m.emissive.copy(m._e0).lerp(HLC, h.k * .9); }); });
    return moving;
  }

  /* ---------------- the midnight moment inside the room ---------------- */
  let finaleT = -1, finaleQ = [];
  function finale() {
    finaleT = 0; setYear(true); CF.start(); setView(0, .26, DEF.dist);
    const along = [-120, -60, 0, 60, 120];
    finaleQ = [[0, { shape: "digits", pal: "champagne", h: 92, at: 32 }], [.25, { shape: "peony", pal: "gold", big: 1, at: -110 }], [.4, { shape: "peony", pal: "silver", big: 1, at: 110 }],
      [1.6, { shape: "ring", pal: "emerald", at: -60 }], [2.2, { shape: "willow", pal: "gold", big: 1, at: 40 }], [3.0, { shape: "serpent", pal: "green", h: 88, at: 30 }],
      [3.6, { shape: "glitter", pal: "silver", at: 90 }], [4.3, { shape: "peony", pal: "night", big: 1, at: -140 }], [5.0, { shape: "ring", pal: "gold", at: 20 }], [5.6, { shape: "willow", pal: "gold", big: 1, at: -80 }],
      [6.4, { shape: "peony", pal: "emerald", at: 130 }], [7.0, { shape: "glitter", pal: "silver", at: -30 }], [7.8, { shape: "digits", pal: "gold", h: 96, at: 32 }], [8.6, { shape: "peony", pal: "champagne", big: 1, at: -100 }],
      [9.0, { shape: "peony", pal: "silver", big: 1, at: 100 }], [10.2, { shape: "willow", pal: "gold", big: 1, at: 0 }]];
    void along;
    if (RM()) { FW.clear(); [[0, { shape: "digits", pal: "champagne", h: 92, at: 32 }], [0, { shape: "peony", pal: "gold", at: -110 }], [0, { shape: "ring", pal: "emerald", at: 110 }]].forEach((q) => FW.launch(q[1])); finaleQ = []; }
    wake();
  }
  function finaleStep(dt) {
    if (finaleT < 0) return false; finaleT += dt;
    while (finaleQ.length && finaleQ[0][0] <= finaleT) FW.launch(finaleQ.shift()[1]);
    if (!finaleQ.length && finaleT > 13) finaleT = -1;
    return true;
  }

  /* ---------------- the clock's hands and faces (Lisbon time), the year ---------------- */
  let st = { left: 1e9, lis: { hour: 0, minute: 0, second: 0 } }, dialKey = "";
  function setTime(left, lis, labels) {
    st.left = left; st.lis = lis || st.lis;
    const s = st.lis.second, m = st.lis.minute + s / 60, h = st.lis.hour % 12 + m / 60;
    let dial;
    if (left > 0 && left <= 10000) dial = { big: String(Math.ceil(left / 1000)), kick: "MIDNIGHT IN LISBON" };
    else if (left <= 0) dial = { big: "2027", sub: labels && labels.after || "HAPPY NEW YEAR", kick: "LISBOA" };
    else dial = { txt: labels && labels.txt || "", sub: labels && labels.sub || "TO MIDNIGHT" };
    if (o.finaleDial && finaleT >= 0) dial = { big: "2027", sub: "HAPPY NEW YEAR", kick: "LISBOA" };
    const k = JSON.stringify(dial); if (k !== dialKey) { dialKey = k; drawDial(dial); }
    const big = !!dial.big;
    CLK.faces.forEach((f) => { f.hands.visible = !big; f.hh.rotation.z = -h * TAU / 12; f.mh.rotation.z = -m * TAU / 60; f.sh.rotation.z = -s * TAU / 60; });
    if (!forcedYear) setYear(left <= 0, yearInit);
    yearInit = false;
    wake(true);
  }
  let forcedYear = false, yearInit = true;

  /* ================= the loop ================= */
  let alive = true, raf = 0, idleT = 0, last = 0, fwOn = true, nextAuto = 1.2, visible = true, frames = 0, slowAcc = 0, slowN = 0, paused = false, onFrame = o.onFrame || null;
  const clockStart = performance.now();
  let hostEl = host;
  function size() {
    const w = hostEl.clientWidth || 1, h = hostEl.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w / h < .8 ? 66 : w / h < 1.2 ? 58 : 52; camera.updateProjectionMatrix();
    const sc = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * D2R / 2));
    FW.uni.uScale.value = sc; FW.uni2.uScale.value = sc; if (U.street) U.street.value = sc / renderer.getPixelRatio() * .9; if (U.starsPR) U.starsPR.value = renderer.getPixelRatio();
    wake();
  }
  function busy() { return fwOn || FW.busy() || CF.busy() || finaleT >= 0 || CH.list.some((c) => c.gone > 0 && c.gone < 1) || YEAR.flip !== (YEAR.want === 7 ? 1 : 0); }
  function wake(soft) { if (!alive || paused || !visible) return; if (soft && raf) return; if (!raf) { if (idleT) { clearTimeout(idleT); idleT = 0; } raf = requestAnimationFrame(loop); } }
  function loop(ts) {
    raf = 0; if (!alive || paused || !visible) return;
    const now = ts || performance.now(), dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
    U.uTime.value = (now - clockStart) / 1000;
    let moving = camStep(dt); moving = hlStep(dt) || moving;
    // fireworks: one every few seconds while they are on (never with reduce motion: then a few bursts are held still)
    if (fwOn && !RM() && finaleT < 0) { nextAuto -= dt; if (nextAuto <= 0) { const pk = ["peony", "peony", "ring", "willow", "glitter", "peony", "ring", "serpent"], pals = ["gold", "silver", "emerald", "champagne", "night", "gold"]; FW.launch({ shape: pk[Math.floor(Math.random() * pk.length)], pal: pals[Math.floor(Math.random() * pals.length)] }); if (Math.random() < .25) FW.launch({ shape: "peony", pal: "gold", at: (Math.random() - .5) * 300 }); nextAuto = 1.6 + Math.random() * 2.2; } }
    finaleStep(dt); FW.update(dt); CF.update(dt);
    // the light of the bursts in the room
    flashI *= Math.exp(-dt * 3.2); flash.color.copy(flashC); flash.intensity = flashI * 260;
    // the year flips (the 6 turns round to show the 7)
    const want = YEAR.want === 7 ? 1 : 0; if (YEAR.flip !== want) { const d = want - YEAR.flip, s = dt * 1.1; YEAR.flip = Math.abs(d) <= s ? want : YEAR.flip + Math.sign(d) * s; yearPose(); }
    // the charms bob and turn; a found one shrinks away in a sparkle
    CH.list.forEach((c) => { if (c.gone) { if (c.gone < 1) { c.gone = Math.min(1, c.gone + dt * 2.2); c.m.scale.setScalar(Math.max(.001, 1 - c.gone)); c.m.rotation.y += dt * 9; if (c.gone >= 1) c.m.visible = false; } return; }
      if (!RM()) { c.m.rotation.y += dt * .9; c.m.position.y += Math.sin(U.uTime.value * 2 + c.i) * .0006; } });
    if (U.blink) U.blink.forEach((s) => { s.material.opacity = Math.sin(U.uTime.value * 3) > .3 ? .9 : .1; });
    if (CLK.starGlow && !RM()) CLK.starGlow.material.opacity = .4 + .15 * Math.sin(U.uTime.value * 2.2);
    camApply();
    const t0 = performance.now(); renderer.render(scene, camera); const ft = performance.now() - t0;
    // a slow device: fewer pixels (never below 0.7)
    slowAcc += ft; slowN++; if (slowN >= 40) { const avg = slowAcc / slowN; slowAcc = 0; slowN = 0; if (avg > 26 && PR > prMin) { PR = Math.max(prMin, PR - .2); renderer.setPixelRatio(PR); size(); } }
    frames++;
    if (onFrame) try { onFrame(); } catch (e) {}
    if (busy() || moving) raf = requestAnimationFrame(loop);
    else { last = 0; idleT = setTimeout(() => { idleT = 0; wake(); }, RM() ? 1000 : 120); }
  }
  // paused while the tab is hidden or the room is off screen
  const io = window.IntersectionObserver ? new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) wake(); }) : null;
  const ro = window.ResizeObserver ? new ResizeObserver(() => size()) : null;
  function onVis() { if (!document.hidden) { last = 0; wake(); } }
  document.addEventListener("visibilitychange", onVis);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (o.onLost) o.onLost(); });
  function attach(el) {
    if (io) io.disconnect(); if (ro) ro.disconnect();
    el.appendChild(canvas); hostEl = el;
    if (io) io.observe(el); if (ro) ro.observe(el);
    size(); wake();
  }

  drawDial({ txt: "", sub: "" }); decoArt(o.deco || ""); camApply(); attach(host);
  if (RM()) { [{ shape: "peony", pal: "gold", at: -90, h: 36 }, { shape: "ring", pal: "silver", at: 40, h: 28 }, { shape: "peony", pal: "emerald", at: 120, h: 44 }].forEach((s) => FW.launch(s)); }

  /* ================= the API ================= */
  const tmp = new THREE.Vector3();
  return {
    attach,
    resize: () => size(),
    // where the markers go: [{ id, x, y, on }] in CSS pixels of the host
    markers() {
      const w = hostEl.clientWidth, h = hostEl.clientHeight, out = [];
      Object.keys(hots).forEach((id) => { hots[id].anchor.getWorldPosition(tmp); const d = tmp.distanceTo(camera.position); tmp.project(camera);
        out.push({ id, x: (tmp.x + 1) / 2 * w, y: (1 - tmp.y) / 2 * h, on: tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05, d, hl: id === hoverId }); });
      return out;
    },
    pick: pickAt, highlight, hover: () => hoverId,
    // look around: dy, dp in radians, zoom as a factor
    rotate(dy, dp) { setView(CAM.ty + dy, CAM.tp + dp, CAM.td); },
    zoom(f) { setView(CAM.ty, CAM.tp, CAM.td * f); },
    reset(instant) { setView(DEF.yaw, DEF.pitch, DEF.dist, instant); },
    view() { return { yaw: CAM.ty, pitch: CAM.tp, dist: CAM.td, pan: CAM.ty / CAM.YAW, moved: Math.abs(CAM.ty - DEF.yaw) > .02 || Math.abs(CAM.tp - DEF.pitch) > .02 || Math.abs(CAM.td - DEF.dist) > .05 }; },
    lookAt,
    setFireworks(v) { fwOn = !!v; if (!fwOn) { if (finaleT < 0) FW.clear(); } else nextAuto = .3; wake(); },
    launch(spec) { setView(0, .26, DEF.dist); setTimeout(() => FW.launch(Object.assign({ at: 32, h: 90, big: 1 }, spec)), RM() ? 0 : 500); wake(); },
    finale(on) { if (on === false) { finaleT = -1; finaleQ = []; CF.stop(); forcedYear = false; setYear(st.left <= 0, true); wake(); return; } forcedYear = true; finale(); },
    setTime, setRewards, setCharms, setDeco: (id) => { decoArt(id); wake(); },
    charmGone(id) { const c = CH.list.find((x) => x.id === id); if (!c || c.gone) return; c.gone = .0001; const p = new THREE.Vector3(); c.m.getWorldPosition(p); FW.sparkle(p, 60); wake(); },
    charms: () => CHARMS.map((c) => ({ id: c.id, label: c.label })),
    pause(v) { paused = !!v; if (!paused) { last = 0; wake(); } },
    frames: () => frames, paused: () => paused,
    stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr: renderer.getPixelRatio(), fw: fwOn }),
    canvas,
    destroy() {
      alive = false; if (raf) cancelAnimationFrame(raf); if (idleT) clearTimeout(idleT); if (io) io.disconnect(); if (ro) ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      disposables.forEach((d) => { try { d.dispose(); } catch (e) {} });
      scene.traverse((x) => { if (x.geometry) x.geometry.dispose(); });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} canvas.remove();
    }
  };
}
