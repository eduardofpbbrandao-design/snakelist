/* SnakeList - the Christmas Cabin in real-time 3D (8 Dec 2026).
   Eduardo: "I WANT HIGH-QUALITY, STYLIZED 3D GAME GRAPHICS" - a cosy, colourful winter lodge of our own (no layout,
   models or artwork taken from any game): chunky log walls, a vaulted wooden roof, a big full Christmas tree with warm
   lights and ornaments, a stone fireplace with stylized flames, big wrapped presents, stockings, snowy windows, an
   armchair, and a few SnakeList touches (a snake plush in a Santa hat, the Advent board, the SnakeList picture).
   Everything is built here from simple shapes and textures painted on canvases - nothing is downloaded but three.js
   itself (species/3d/three.module.min.js, already used by the 3D snake viewer). Loaded only when the Cabin opens.

   create(THREE, host, opts) puts a <canvas> into host and returns the API that tools/christmas/cabin.js drives:
     setGifts(list)         the 24 Advent presents [{ d, st: open|claimed|locked|missed|reserved|closed, hero }]
     setDeco(deco)          the tree's lights / baubles / ribbon / ornaments / topper and the stockings
     setAdvent(days, today) which doors the Advent board shows opened
     enter(intro)           the entrance: the cabin outside, through the door, the room (or straight in)
     view(name)             smooth camera move to a viewing spot (main, tree, fire, presents, advent, stockings, gift:<d>)
     tug(d, n) / unwrap(d)  the 3-tug present opening (shake + the paper tearing a bit more each time) and the lid coming off
     project(kind, id)      the screen box of a thing (for the page's own buttons, labels and keyboard focus)
   opts: onPick(kind, id, how), onHover(kind, id), onCamera(), onView(name), reduced() -> bool, day -> bool,
         ornImage(key) -> Promise<Image|Canvas>, logo -> URL of SnakeList's icon */
export function create(T, host, O) {
  O = O || {};
  const PI = Math.PI, TAU = PI * 2;
  const reduced = () => !!(O.reduced && O.reduced());
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let SEED = 11;
  const rnd = () => { SEED = (SEED * 16807) % 2147483647; return (SEED - 1) / 2147483646; };
  const srand = (s) => { SEED = s; };
  const col = (c) => new T.Color(c);
  let dirty = true;
  // (v7.05) the shadow map is drawn again only when something that casts a shadow has moved (the lights changing role,
  // presents being opened, new decorations) - not on every frame: it was a second full draw of the room each frame
  let shDirty = true;
  // the clock: real time, or (O.step, for making recordings on a slow machine) a fixed step per drawn frame
  let simNow = performance.now();
  const clock = () => O.step ? simNow : performance.now();
  const extPts = [], viewPlanes = [], extLights = [];
  // outside <-> inside. The outdoor lights are never hidden, only dimmed to 0: hiding them changed the number of lights,
  // and three.js then rebuilt EVERY lit material's shader in the middle of the walk through the door - the entrance's
  // freeze "halfway" (v6.98, see docs/quality/cabin.md). Same lights in the scene at all times = no recompiles.
  // (v6.99) the light changes its role, never its number: outside the "key" is the moon (or the winter sun) over the
  // cabin; inside it is the fire's warm direction, so the presents and the tree throw soft shadows away from the hearth.
  // Only colours, intensities and positions change here - nothing that rebuilds a shader.
  function showOut(on) {
    shDirty = true;
    OUT.visible = on; viewPlanes.forEach((v) => { v.visible = !on; }); extLights.forEach((l) => { l.intensity = on ? l.userData.i : 0; });
    if (!key) return;
    ROOM.updateMatrixWorld(true); lightRoles(on ? 1 : 0);
    if (on) {
      key.position.set(-6, 11, 12); key.target.position.set(0, 0, 0); key.color.set(DAY ? 0xfff4e4 : 0x96aef6); key.intensity = DAY ? 3.6 : 1.2;   // (v7.02) the moon (or sun) alone
      hemi.color.set(DAY ? 0xcfe0ff : 0x6c84c4); hemi.groundColor.set(DAY ? 0xb8c4d8 : 0x2a3350); hemi.intensity = DAY ? 1.3 : .75; amb.intensity = DAY ? .3 : .12;
      RIM.c.value.set(DAY ? 0x9fb8e8 : 0x6f8ee0); RIM.k.value = .3;
      scene.fog.color.set(DAY ? 0xc9d8ee : 0x14203e); scene.fog.density = DAY ? .012 : .02;
    } else {
      // (v7.05) a brighter, warmer room: a stronger amber key from the hearth, a warmer floor bounce, a cool moonlit rim
      // on every rounded edge and much thinner haze (the old thick warm fog made the room muddy brown)
      key.position.set(FIRE.x - .2, 2.7, -2.1); key.target.position.set(-1.6, 0, 1.6); key.color.set(0xffb070); key.intensity = 1.75;   // (cabin2: a less saturated amber - walls were orange)
      hemi.color.set(DAY ? 0xb4c6ee : 0x8098d8); hemi.groundColor.set(0x5c3e28); hemi.intensity = DAY ? 1 : .82; amb.intensity = DAY ? .24 : .16;
      RIM.c.value.set(0x6f92ec); RIM.k.value = DAY ? .24 : .34;
      scene.fog.color.set(0x2e1b10); scene.fog.density = .014;
    }
    key.target.updateMatrixWorld();
  }

  /* ---------------- renderer, adaptive quality ---------------- */
  const canvas = document.createElement("canvas");
  canvas.className = "xc-gl-c";
  host.appendChild(canvas);
  const coarse = matchMedia("(pointer: coarse)").matches, small = Math.min(screen.width, screen.height) < 600;
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  // quality levels: [pixel ratio cap, shadows, shadow map size, snow flakes outside]. Phones: sharpness first, no shadow
  // maps (the soft contact shadows under things are painted, so the room still sits on the floor). Computers: when
  // frames get slow the pixel ratio goes down first and the shadows go last. (v6.98)
  const phoneish = coarse || small;
  const LV = phoneish ? [[.75, false, 0, 350], [1, false, 0, 600], [1.25, false, 0, 900], [1.5, false, 0, 1100], [2, false, 0, 1400]]
                      : [[.75, false, 0, 350], [1, false, 0, 700], [1, true, 1024, 1000], [1.25, true, 1024, 1400], [1.5, true, 1024, 1400], [2, true, 2048, 1400]];
  const weak = mem <= 2 || cores <= 2;
  let lv = O.quality != null ? Math.min(O.quality, LV.length - 1) : phoneish ? (weak ? 1 : 3) : (weak ? 1 : 4);
  let ceil = LV.length - 1;   // never step back up past a level that was too slow
  const renderer = new T.WebGLRenderer({ canvas, antialias: !phoneish && lv >= 2, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = T.SRGBColorSpace;
  // (v6.99) ACES with a lower exposure: with the darker, less saturated woods the warm light no longer burns the room to
  // flat orange, and the festive reds and greens stay rich (AgX was tried and turned the reds pink)
  const TONE_ = (window.XM_CABIN_TONE || "aces,1.12").split(",");
  renderer.toneMapping = TONE_[0] === "agx" && T.AgXToneMapping != null ? T.AgXToneMapping : T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = +TONE_[1];
  renderer.shadowMap.enabled = LV[lv][1];
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;   // (v7.05) see shDirty
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 1.6, .05, 260);
  scene.add(camera);
  // (v6.99) a soft vignette drawn over the picture (one full-screen triangle pair, no post-processing pass): the edges
  // sink into a deep warm shadow, which pulls the eye to the tree and the fire and gives the picture a finished look
  const VIG = { value: .36 };
  const vignette = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { k: VIG, asp: { value: 1.6 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }",
    fragmentShader: "varying vec2 vUv; uniform float k; uniform float asp; void main(){ vec2 d=(vUv-.5)*vec2(min(asp,1.8),1.0); float v=smoothstep(.38,1.05,length(d)*1.25); gl_FragColor=vec4(.05,.025,.03,v*k); }"
  }));
  vignette.frustumCulled = false; vignette.renderOrder = 999; camera.add(vignette);

  /* ---------------- painted textures ---------------- */
  function paint(w, h, fn, o) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); fn(g, w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = o && o.linear ? T.NoColorSpace : T.SRGBColorSpace;
    t.anisotropy = maxAniso;
    if (o && o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
    return t;
  }
  function radial(g, x, y, r, stops) { const gr = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s) => gr.addColorStop(s[0], s[1])); return gr; }
  // a soft round glow (for every light's halo, made additive)
  const GLOW = paint(128, 128, (g) => { g.fillStyle = radial(g, 64, 64, 64, [[0, "rgba(255,255,255,1)"], [.18, "rgba(255,255,255,.75)"], [.45, "rgba(255,255,255,.22)"], [1, "rgba(255,255,255,0)"]]); g.fillRect(0, 0, 128, 128); });
  // (cabin2) soft star rays (for the earned tree stars)
  const RAYS = paint(256, 256, (g) => { g.translate(128, 128); for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); const L = i % 2 ? 80 : 124; const gr = g.createLinearGradient(0, 0, 0, -L); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(-5, 0); g.lineTo(0, -L); g.lineTo(5, 0); g.fill(); } });
  const SOFT = paint(128, 128, (g) => { g.fillStyle = radial(g, 64, 64, 64, [[0, "rgba(0,0,0,.75)"], [.5, "rgba(0,0,0,.4)"], [1, "rgba(0,0,0,0)"]]); g.fillRect(0, 0, 128, 128); });
  // log bark: warm brown with long lighter grain strokes and darker cracks (u runs round the log, v along it)
  const barkPaint = (g, w, h) => {
    // (cabin2) stylized peeled logs, less orange: a soft warm-grey brown (the firelight adds the warmth), only a gentle
    // darkening towards the sides (the lighting already rounds the log - a painted dark edge made hard stripes), long
    // painted grain in two tones that bends round the knots, a few dry checks (cracks) and small knots with rings
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, "#66533f"); gr.addColorStop(.18, "#7f6a55"); gr.addColorStop(.42, "#927d66"); gr.addColorStop(.55, "#9c876e"); gr.addColorStop(.7, "#8c7761"); gr.addColorStop(.86, "#7b6651"); gr.addColorStop(1, "#66533f");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    srand(5);
    const knots = []; for (let i = 0; i < 5; i++) knots.push([w * (.25 + rnd() * .5), 30 + rnd() * (h - 60), 5 + rnd() * 5]);
    // grain: wavy strokes along the log; near a knot they swing round it
    for (let i = 0; i < 120; i++) {
      const x0 = rnd() * w, dark = rnd() < .62;
      g.strokeStyle = dark ? "rgba(52,36,22," + (.09 + rnd() * .12) + ")" : "rgba(214,188,150," + (.05 + rnd() * .08) + ")"; g.lineWidth = .8 + rnd() * 2.2;   // (P18 cabinart: quieter grain)
      g.beginPath();
      for (let y = -10; y <= h + 10; y += 8) {
        let x = x0 + Math.sin(y * .013 + x0) * 3;
        knots.forEach((k) => { const dy = y - k[1], dx = x - k[0], d = Math.hypot(dx, dy * .5); if (d < k[2] * 5) x += Math.sign(dx || 1) * (k[2] * 5 - d) * .45; });
        y < 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
    knots.forEach((k) => {
      for (let r = 3; r >= 1; r--) { g.strokeStyle = "rgba(70,46,26," + (.1 + .06 * r) + ")"; g.lineWidth = 1.2; g.beginPath(); g.ellipse(k[0], k[1], k[2] * (.6 + r * .45), k[2] * (1.1 + r * .8), 0, 0, TAU); g.stroke(); }
      g.fillStyle = "rgba(58,38,22,.75)"; g.beginPath(); g.ellipse(k[0], k[1], k[2] * .55, k[2] * .9, 0, 0, TAU); g.fill();
      g.fillStyle = "rgba(220,190,150,.25)"; g.beginPath(); g.ellipse(k[0] - 1, k[1] - 2, k[2] * .22, k[2] * .35, 0, 0, TAU); g.fill();
    });
    // dry checks: thin dark cracks with a pale lip
    for (let i = 0; i < 6; i++) { const x = w * (.3 + rnd() * .4), y = rnd() * h, l = 40 + rnd() * 90;
      g.strokeStyle = "rgba(40,26,14,.5)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 2, y + l * .3, x - 2, y + l * .7, x + 1, y + l); g.stroke();
      g.strokeStyle = "rgba(225,200,160,.18)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2, y); g.bezierCurveTo(x + 4, y + l * .3, x, y + l * .7, x + 3, y + l); g.stroke(); }
    // fine speckle (painted texture, never flat colour)
    for (let i = 0; i < 2200; i++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "40,26,14" : "230,210,180") + "," + (rnd() * .06) + ")"; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 2 + rnd() * 5); }
  };
  // (P18 cabinart) the same painting is the logs' bump map, so the grain, checks and knots catch the light instead of
  // being only painted on; the painted grain itself is quieter (it read as cartoon wood)
  const BARK = paint(256, 512, barkPaint, { repeat: [1, 5] }), BARK_B = paint(256, 512, barkPaint, { repeat: [1, 5], linear: true });
  const RINGS = paint(256, 256, (g) => {
    // (cabin2) the sawn end of a log: pale end grain with growth rings, darker heartwood, radial checks and a bark rim
    g.fillStyle = "#c8ab84"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = radial(g, 128, 128, 120, [[0, "rgba(140,96,56,.55)"], [.25, "rgba(196,160,116,.2)"], [.8, "rgba(236,214,178,.25)"], [1, "rgba(120,84,50,.3)"]]); g.fillRect(0, 0, 256, 256);
    srand(23);
    for (let r = 112; r > 5; r -= 6 + rnd() * 5) { g.strokeStyle = "rgba(118,80,44," + (.25 + rnd() * .3) + ")"; g.lineWidth = 1 + rnd() * 1.5; g.beginPath(); for (let a = 0; a <= TAU + .01; a += .2) { const rr = r * (1 + .03 * Math.sin(a * 3 + r)); const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.strokeStyle = "#4a3422"; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 123, 0, TAU); g.stroke();
    g.strokeStyle = "rgba(255,240,210,.25)"; g.lineWidth = 2; g.beginPath(); g.arc(128, 128, 114, 0, TAU); g.stroke();
    g.strokeStyle = "rgba(60,38,20,.6)"; g.lineWidth = 2.5; [[.8, 70], [2.6, 95], [4.4, 60]].forEach((c) => { g.beginPath(); g.moveTo(128 + Math.cos(c[0]) * 18, 128 + Math.sin(c[0]) * 18); g.lineTo(128 + Math.cos(c[0]) * c[1], 128 + Math.sin(c[0]) * c[1]); g.stroke(); });
  });
  // (cabin2) the chinking between the logs: a pale lime mortar, lightly trowelled (a fine painted noise)
  const CHINK = paint(256, 256, (g, w, h) => {
    g.fillStyle = "#d3c3a3"; g.fillRect(0, 0, w, h); srand(27);
    for (let i = 0; i < 1800; i++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "120,100,72" : "250,242,226") + "," + (rnd() * .12) + ")"; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 6, 1 + rnd() * 2); }
  }, { repeat: [6, 6] });
  // floor planks: honey-coloured boards of slightly different tones, dark gaps, a few knots
  const PLANKS = paint(512, 512, (g, w, h) => {
    // (v6.99) warm oak boards: narrower, richer and darker than the old honey planks, each board its own tone with
    // grain, butt joints, little pegs, and a soft darker edge (a painted ambient occlusion between the boards)
    const n = 8, pw = w / n; srand(9);
    const tones = ["#8c5430", "#9a6038", "#84502c", "#a46a40", "#905a33", "#7e4a2a", "#9c643c", "#885330"];   // (v7.05) warmer, lighter oak
    for (let i = 0; i < n; i++) {
      const x0 = i * pw;
      const gr = g.createLinearGradient(x0, 0, x0 + pw, 0); gr.addColorStop(0, "#3a2414"); gr.addColorStop(.08, tones[i]); gr.addColorStop(.9, tones[i]); gr.addColorStop(1, "#3f2716");
      g.fillStyle = gr; g.fillRect(x0, 0, pw, h);
      for (let k = 0; k < 16; k++) { g.strokeStyle = rnd() < .7 ? "rgba(40,22,10," + (.10 + rnd() * .16) + ")" : "rgba(214,170,120," + (.05 + rnd() * .08) + ")"; g.lineWidth = .8 + rnd() * 1.8; const x = x0 + 5 + rnd() * (pw - 10); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 5, h * .3, x - 5, h * .7, x + 2, h); g.stroke(); }
      const cut = rnd() * h; g.fillStyle = "rgba(30,16,6,.7)"; g.fillRect(x0, cut, pw, 2.5); g.fillStyle = "rgba(255,220,170,.07)"; g.fillRect(x0, cut + 2.5, pw, 2);
      g.fillStyle = "rgba(30,16,6,.55)"; [cut - 10, cut + 12].forEach((y) => { g.beginPath(); g.arc(x0 + pw / 2, (y + h) % h, 2.6, 0, TAU); g.fill(); });
      if (rnd() < .5) { g.fillStyle = "rgba(50,28,12,.45)"; g.beginPath(); g.ellipse(x0 + pw * (.3 + rnd() * .4), rnd() * h, 4, 8, 0, 0, TAU); g.fill(); }
    }
    srand(10); for (let i = 0; i < 1600; i++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "20,10,4" : "255,230,190") + "," + (rnd() * .05) + ")"; g.fillRect(rnd() * w, rnd() * h, 2, 6); }
  }, { repeat: [3, 2] });
  const CEIL = paint(256, 256, (g, w, h) => {
    const n = 5, pw = h / n; srand(14);
    for (let i = 0; i < n; i++) { g.fillStyle = ["#8a6a4e", "#967556", "#83644a", "#9c7b5a", "#8e6e51"][i]; g.fillRect(0, i * pw, w, pw);   // (cabin2: boards less orange, like the walls) (P18 cabinart: this fill was commented out by accident - the ceiling boards were never painted)
      for (let k = 0; k < 6; k++) { g.strokeStyle = "rgba(25,12,4," + (.12 + rnd() * .12) + ")"; g.lineWidth = 1; const y = i * pw + 4 + rnd() * (pw - 8); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 3, w * .6, y - 3, w, y); g.stroke(); }
      g.fillStyle = "#24140a"; g.fillRect(0, i * pw, w, 3); }
  }, { repeat: [4, 4] });
  // (v6.99) a rectangular wool rug with a Nordic border: a deep wine field with a quiet diamond lattice, a cream band of
  // little stepped diamonds in green and cranberry, a dark edge and a short fringe (was a loud red-and-green bullseye)
  const RUG = paint(512, 384, (g, w, h) => {
    g.fillStyle = "#3a1a18"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#e0d2b4"; g.fillRect(14, 8, w - 28, h - 16);                                  // fringe base
    for (let x = 14; x < w - 14; x += 4) { g.fillStyle = x % 8 ? "rgba(120,96,70,.5)" : "rgba(255,250,235,.4)"; g.fillRect(x, 0, 2, 16); g.fillRect(x, h - 16, 2, 16); }
    g.fillStyle = "#4a1f20"; g.fillRect(16, 16, w - 32, h - 32);                                  // dark edge
    g.fillStyle = "#d9c8a4"; g.fillRect(30, 30, w - 60, h - 60);                                  // cream band
    const step = (x, y, s, c1, c2) => { g.fillStyle = c1; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.fill(); g.fillStyle = c2; g.fillRect(x - s * .3, y - s * .3, s * .6, s * .6); };
    for (let x = 46; x < w - 40; x += 26) { step(x, 44, 9, (x / 26) % 2 < 1 ? "#2f5a41" : "#8e2a33", "#d9c8a4"); step(x, h - 44, 9, (x / 26) % 2 < 1 ? "#2f5a41" : "#8e2a33", "#d9c8a4"); }
    for (let y = 70; y < h - 60; y += 26) { step(44, y, 9, (y / 26) % 2 < 1 ? "#8e2a33" : "#2f5a41", "#d9c8a4"); step(w - 44, y, 9, (y / 26) % 2 < 1 ? "#8e2a33" : "#2f5a41", "#d9c8a4"); }
    g.fillStyle = "#4a1f20"; g.fillRect(58, 58, w - 116, h - 116);
    g.fillStyle = "#5c2427"; g.fillRect(64, 64, w - 128, h - 128);                                 // the field
    g.save(); g.beginPath(); g.rect(64, 64, w - 128, h - 128); g.clip();
    g.strokeStyle = "rgba(30,8,8,.35)"; g.lineWidth = 2; for (let k = -h; k < w; k += 36) { g.beginPath(); g.moveTo(k, 64); g.lineTo(k + h, 64 + h); g.stroke(); g.beginPath(); g.moveTo(k + h, 64); g.lineTo(k, 64 + h); g.stroke(); }
    g.fillStyle = "rgba(224,176,78,.35)"; for (let y = 82; y < h - 64; y += 36) for (let x = 82 + ((y - 82) / 36 % 2) * 18; x < w - 64; x += 36) { g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); }
    g.restore();
    srand(21); for (let k = 0; k < 5000; k++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "255,240,220" : "20,8,4") + "," + (rnd() * .07) + ")"; g.fillRect(rnd() * w, rnd() * h, 2, 1 + rnd() * 2); }
  });
  // (v6.99) stone: warm grey grain with darker pits, pale chips and a few hairline cracks; also used as a bump map
  // (v7.02) quieter stone: soft large mottling and a fine grain, only a few small pits (the old dense pits read as
  // sponge cake under the firelight), and a couple of faint veins
  const stonePaint = (g) => {
    g.fillStyle = "#a29d97"; g.fillRect(0, 0, 256, 256); srand(44);
    for (let i = 0; i < 14; i++) { const x = rnd() * 256, y = rnd() * 256, r = 30 + rnd() * 50, cc = rnd() < .5 ? "rgba(70,66,64,.18)" : "rgba(214,206,194,.18)";
      for (let ox = -256; ox <= 256; ox += 256) for (let oy = -256; oy <= 256; oy += 256) { const X = x + ox, Y = y + oy; if (X + r < 0 || Y + r < 0 || X - r > 256 || Y - r > 256) continue; g.fillStyle = radial(g, X, Y, r, [[0, cc], [1, "rgba(0,0,0,0)"]]); g.fillRect(X - r, Y - r, 2 * r, 2 * r); } }   // wrapped: no seams
    for (let i = 0; i < 3200; i++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "60,56,54" : "245,240,232") + "," + (rnd() * .1) + ")"; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 1.5, 1 + rnd() * 1.5); }
    for (let i = 0; i < 14; i++) { g.fillStyle = "rgba(60,54,50," + (.08 + rnd() * .12) + ")"; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 1 + rnd() * 2.5, 0, TAU); g.fill(); }
    for (let i = 0; i < 4; i++) { g.strokeStyle = "rgba(60,54,50,.18)"; g.lineWidth = 1; let x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rnd() * 24 - 12; y += rnd() * 16 - 4; g.lineTo(x, y); } g.stroke(); }
  };
  const STONE = paint(256, 256, stonePaint, { repeat: [1, 1] });
  const STONE_B = paint(256, 256, stonePaint, { repeat: [1, 1], linear: true });
  // the firebox's brick: dark, sooty, glowing from below (BRICK) with its glow kept separately (FIREGLOW)
  const BRICK = paint(256, 256, (g, w, h) => {
    g.fillStyle = "#24140e"; g.fillRect(0, 0, w, h); srand(46);
    for (let y = 0, r = 0; y < h; y += 26, r++) for (let x = (r % 2) * -28; x < w; x += 56) { const t = 40 + rnd() * 30; g.fillStyle = "rgb(" + (t + 40) + "," + (t * .45) + "," + (t * .3) + ")"; g.fillRect(x + 2, y + 2, 52, 22); }
    const sg = g.createLinearGradient(0, 0, 0, h); sg.addColorStop(0, "rgba(8,4,2,.92)"); sg.addColorStop(.6, "rgba(8,4,2,.35)"); sg.addColorStop(1, "rgba(8,4,2,0)"); g.fillStyle = sg; g.fillRect(0, 0, w, h);
  }, { repeat: [2, 2] });
  const FIREGLOW = paint(16, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#000"); gr.addColorStop(.55, "#1a0800"); gr.addColorStop(.85, "#a04010"); gr.addColorStop(1, "#ffb060"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  // glowing embers under the logs
  const EMBERS = paint(128, 128, (g, w, h) => {
    g.fillStyle = radial(g, 64, 64, 64, [[0, "rgba(255,190,90,1)"], [.45, "rgba(230,80,20,.95)"], [.8, "rgba(90,20,6,.7)"], [1, "rgba(30,8,4,0)"]]); g.fillRect(0, 0, w, h); srand(48);
    for (let i = 0; i < 70; i++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "40,12,6" : "255,220,140") + "," + (.3 + rnd() * .5) + ")"; g.beginPath(); g.arc(64 + (rnd() - .5) * 90, 64 + (rnd() - .5) * 90, 2 + rnd() * 5, 0, TAU); g.fill(); }
  });
  // the mantel's dark oak: long horizontal grain
  const BEAM = paint(512, 128, (g, w, h) => {
    g.fillStyle = "#5a3920"; g.fillRect(0, 0, w, h); srand(52);
    for (let i = 0; i < 70; i++) { g.strokeStyle = rnd() < .65 ? "rgba(30,16,6," + (.15 + rnd() * .25) + ")" : "rgba(190,140,90," + (.08 + rnd() * .12) + ")"; g.lineWidth = .8 + rnd() * 2; const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rnd() * 10 - 5, w * .7, y + rnd() * 10 - 5, w, y + rnd() * 6 - 3); g.stroke(); }
  }, { repeat: [1, 1] });
  const PLAID = paint(256, 256, (g) => {
    g.fillStyle = "#b52c3a"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "rgba(30,60,40,.55)"; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 10, 0, 22, 256); g.fillRect(0, i * 64 + 10, 256, 22); }
    g.fillStyle = "rgba(255,230,180,.55)"; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 44, 0, 4, 256); g.fillRect(0, i * 64 + 44, 256, 4); }
  }, { repeat: [2, 2] });
  const KNIT = paint(128, 128, (g) => {
    g.fillStyle = "#2f7a68"; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) { g.fillStyle = "rgba(255,255,255,.07)"; g.beginPath(); g.ellipse(x + 2, y + 4, 2.4, 4, .5, 0, TAU); g.ellipse(x + 6, y + 4, 2.4, 4, -.5, 0, TAU); g.fill(); }
  }, { repeat: [3, 3] });

  // the sofa's woven fabric: warm cranberry with a fine basket weave and soft lighter threads (v6.98 v2)
  const WEAVE = paint(256, 256, (g, w, h) => {
    g.fillStyle = "#a2362f"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const o = ((x + y) / 8) % 2; g.fillStyle = o ? "rgba(255,210,170,.08)" : "rgba(60,10,10,.10)"; g.fillRect(x, y, o ? 8 : 4, o ? 4 : 8); }
    srand(12); for (let i = 0; i < 260; i++) { g.fillStyle = "rgba(255,225,190," + (rnd() * .07) + ")"; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1); }
  }, { repeat: [3, 3] });
  const COOKIE = paint(128, 128, (g, w, h) => {
    g.fillStyle = "#c88a4a"; g.fillRect(0, 0, w, h); srand(19);
    for (let i = 0; i < 60; i++) { g.fillStyle = "rgba(255,220,160," + (rnd() * .25) + ")"; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 3, 0, TAU); g.fill(); }
    g.fillStyle = "#4a2614"; for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 4 + rnd() * 3, 3 + rnd() * 2, rnd() * 3, 0, TAU); g.fill(); }
  });

  // (cabin2) a round stylized rug: a cream wool field, a cranberry and an evergreen ring, a ring of little triangles
  // ("teeth") and a big eight-point Nordic star in the middle - bold, simple shapes that read from across the room
  // ===== P18 cabinart: a braided wool rug (classic cabin rug) instead of the loud poinsettia rug =====
  // Eduardo (18 Dec): "decorations not delicate enough". Concentric braided rings in muted cranberry, oatmeal, cream,
  // forest and sage: each ring is three-strand braid (slanted, shaded loops), grouped in colour families like a real
  // hand-braided rug. The same drawing (grey) is its bump map, so the braids catch the firelight.
  const braidPaint = (mono) => (g, w, h) => {
    const c = w / 2; g.fillStyle = mono ? "#404040" : "#3a2a24"; g.fillRect(0, 0, w, h);
    const fam = [["#7b2c30", "#8e3639", "#6c262a"], ["#cdb894", "#d9c8a6", "#bea783"], ["#e6dcc6", "#d8ccb2"], ["#33553f", "#3e6249", "#2b4736"], ["#7c8a68", "#6c7a5a"], ["#6e4c36", "#7d5a40"]];
    const seq = [1, 1, 2, 0, 0, 1, 3, 3, 2, 1, 0, 0, 0, 2, 4, 4, 1, 3, 3, 2, 0, 0, 5, 1, 1, 2, 3, 3, 3, 0];
    srand(64); let r = 4, k = 0;
    while (r < c - 2) {
      const bw = 8.2, rr = r + bw / 2, n = Math.max(6, Math.round(rr * TAU / 6.2)), F = fam[seq[k % seq.length]], dir = k % 2 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr, base = F[(i + k) % F.length];
        g.save(); g.translate(x, y); g.rotate(a + PI / 2 + dir * .62);
        if (mono) g.fillStyle = radial(g, 0, 0, 4.6, [[0, "#d8d8d8"], [.65, "#9a9a9a"], [1, "#3c3c3c"]]);
        else { const gr = g.createRadialGradient(-1, -1, .5, 0, 0, 4.8); gr.addColorStop(0, "rgba(255,248,232,.28)"); gr.addColorStop(.35, base); gr.addColorStop(1, "rgba(30,18,12,.9)"); g.fillStyle = base; g.beginPath(); g.ellipse(0, 0, 4.9, 2.7, 0, 0, TAU); g.fill(); g.fillStyle = gr; }
        g.beginPath(); g.ellipse(0, 0, 4.9, 2.7, 0, 0, TAU); g.fill(); g.restore();
      }
      if (!mono) { g.strokeStyle = "rgba(25,14,10,.35)"; g.lineWidth = 1; g.beginPath(); g.arc(c, c, r + bw, 0, TAU); g.stroke(); }
      r += bw; k++;
    }
    if (!mono) for (let i = 0; i < 6000; i++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "255,246,226" : "20,10,6") + "," + (rnd() * .07) + ")"; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
  };
  const RUG2 = paint(512, 512, braidPaint(false)), RUG2_B = paint(512, 512, braidPaint(true), { linear: true });
  // ===== /P18 cabinart =====
  // (cabin2) forest-green velvet for the armchair: a soft sheen running across the pile and a faint crushed texture
  // ===== P18 cabinart: velvet without painted stripes - a fine pile (colour + its own bump); the sheen is real =====
  const velvetPaint = (mono) => (g, w, h) => {
    g.fillStyle = mono ? "#808080" : "#2d5f45"; g.fillRect(0, 0, w, h); srand(mono ? 34 : 33);
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 40; for (let ox = -w; ox <= w; ox += w) for (let oy = -h; oy <= h; oy += h) { g.fillStyle = radial(g, x + ox, y + oy, r, [[0, mono ? "rgba(255,255,255,.08)" : (rnd() < .5 ? "rgba(120,180,140,.06)" : "rgba(8,30,18,.08)")], [1, "rgba(0,0,0,0)"]]); g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r); } }
    for (let i = 0; i < 9000; i++) { const l = rnd() < .5; g.fillStyle = mono ? (l ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.16)") : (l ? "rgba(170,220,185,.06)" : "rgba(0,22,10,.08)"); g.fillRect(rnd() * w, rnd() * h, 1, 1 + rnd()); }
  };
  const VELVET = paint(256, 256, velvetPaint(false), { repeat: [2, 2] }), VELVET_B = paint(256, 256, velvetPaint(true), { repeat: [2, 2], linear: true });
  function velvetMat(c) {
    const m = new T.MeshPhysicalMaterial({ map: VELVET, bumpMap: VELVET_B, bumpScale: .35, color: c == null ? 0xffffff : c, roughness: .8, metalness: 0, sheen: 1, sheenRoughness: .42, sheenColor: col(0x8fd0a8) });
    m.onBeforeCompile = rimHook; return m;
  }
  // ===== /P18 cabinart =====
  // (cabin2) a chunky cream cable-knit blanket: two cables and seed stitch between them
  const CABLE = paint(256, 256, (g, w, h) => {
    g.fillStyle = "#eadfc8"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) { g.fillStyle = (x + y) % 12 ? "rgba(120,96,60,.12)" : "rgba(255,255,255,.18)"; g.fillRect(x, y, 3, 3); }
    [64, 192].forEach((cx) => {
      g.fillStyle = "rgba(90,70,40,.22)"; g.fillRect(cx - 34, 0, 6, h); g.fillRect(cx + 28, 0, 6, h);
      for (let y = -32; y < h + 32; y += 64) [-1, 1].forEach((sd) => { g.strokeStyle = "rgba(255,252,240,.85)"; g.lineWidth = 16; g.beginPath(); g.moveTo(cx - 14 * sd, y); g.bezierCurveTo(cx - 14 * sd, y + 22, cx + 14 * sd, y + 10, cx + 14 * sd, y + 32); g.bezierCurveTo(cx + 14 * sd, y + 54, cx - 14 * sd, y + 42, cx - 14 * sd, y + 64); g.stroke();
        g.strokeStyle = "rgba(110,86,52,.3)"; g.lineWidth = 2; g.stroke(); });
    });
  }, { repeat: [1, 1] });
  // (cabin2) a cushion cover: cranberry with a white snowflake
  const FLAKEPIL = paint(128, 128, (g, w, h) => {
    g.fillStyle = "#b32a37"; g.fillRect(0, 0, w, h); g.strokeStyle = "#f6efe2"; g.lineWidth = 5; g.lineCap = "round";
    for (let a = 0; a < 6; a++) { const c = Math.cos(a * PI / 3), sn = Math.sin(a * PI / 3); g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + c * 36, 64 + sn * 36); g.moveTo(64 + c * 22, 64 + sn * 22); g.lineTo(64 + c * 22 + Math.cos(a * PI / 3 + .8) * 11, 64 + sn * 22 + Math.sin(a * PI / 3 + .8) * 11); g.moveTo(64 + c * 22, 64 + sn * 22); g.lineTo(64 + c * 22 + Math.cos(a * PI / 3 - .8) * 11, 64 + sn * 22 + Math.sin(a * PI / 3 - .8) * 11); g.stroke(); }
  });

  /* ---------------- shapes ---------------- */
  // a box with round edges (smooth normals, so the light rolls over its edges like a soft game prop)
  function rbox(w, h, d, r, s) {
    s = s || 12; r = Math.min(r, w / 2, h / 2, d / 2) * .999;
    const g = new T.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, nrm = g.attributes.normal;
    const half = [w / 2, h / 2, d / 2], a = half.map((x) => 1 - r / x);
    const f = (u, i) => { const m = Math.abs(u) * 2, sg = Math.sign(u); return sg * half[i] * (m <= .5 ? m / .5 * a[i] : a[i] + (m - .5) / .5 * (1 - a[i])); };
    const v = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.set(f(p.getX(i), 0), f(p.getY(i), 1), f(p.getZ(i), 2));
      c.set(clamp(v.x, -half[0] + r, half[0] - r), clamp(v.y, -half[1] + r, half[1] - r), clamp(v.z, -half[2] + r, half[2] - r));
      v.sub(c);
      if (v.lengthSq() > 1e-12) { v.normalize(); nrm.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); }
      v.add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
  // every lit material shares one small addition (v6.99): a gentle rim light (fresnel) in the room's moonlight colour,
  // so rounded shapes get a soft painted edge instead of looking like flat plastic or wet clay. One shared uniform
  // object, one shader variant (the cache key is this function's text), so it costs no extra compiles.
  const RIM = { c: { value: col(0x5d78c0) }, k: { value: .22 } };
  const rimHook = (sh) => {
    sh.uniforms.rimC = RIM.c; sh.uniforms.rimK = RIM.k;
    sh.fragmentShader = "uniform vec3 rimC; uniform float rimK;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); totalEmissiveRadiance += rimC * (rimK * rimF * rimF * rimF) * diffuseColor.rgb;");
  };
  function std(o) { const m = new T.MeshStandardMaterial(Object.assign({ roughness: .8, metalness: 0 }, o)); m.onBeforeCompile = rimHook; return m; }
  function mesh(geo, mat, x, y, z, o) {
    const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = !(o && o.noCast); m.receiveShadow = true; return m;
  }
  // a soft dark blot under things standing on the floor (ties them to the ground like baked ambient occlusion)
  const blotMat = new T.MeshBasicMaterial({ map: SOFT, transparent: true, depthWrite: false, opacity: .8, toneMapped: false });
  function blot(parent, x, z, w, d, op, y) {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), blotMat.clone()); m.material.opacity = op == null ? .8 : op;
    m.rotation.x = -PI / 2; m.position.set(x, (y || 0) + .006, z); m.renderOrder = 1; parent.add(m); return m;
  }
  // many copies of one shape with one material = one draw call (was: one mesh - one draw call - each)
  function inst(geo, mat, list, o) {
    if (!list.length) return null;
    const im = new T.InstancedMesh(geo, mat, list.length), mm = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3();
    list.forEach((L, i) => { q.setFromEuler(new T.Euler(L.rx || 0, L.ry || 0, L.rz || 0)); sc.set(L.sx || L.s || 1, L.sy || L.s || 1, L.sz || L.s || 1); mm.compose(new T.Vector3(L.x, L.y, L.z), q, sc); im.setMatrixAt(i, mm); });
    im.castShadow = !(o && o.noCast); im.receiveShadow = !(o && o.noReceive); return im;
  }
  const glows = [];
  function glow(parent, x, y, z, s, c, op) {
    const m = new T.Sprite(new T.SpriteMaterial({ map: GLOW, color: col(c), transparent: true, opacity: op == null ? .6 : op, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.position.set(x, y, z); m.scale.set(s, s, s); parent.add(m); glows.push(m); return m;
  }

  const BERRY_G = new T.SphereGeometry(1, 8, 6), BERRY_M = std({ color: 0xd0202c, roughness: .3 });   // holly berries, bulbs

  /* ---------------- the world ---------------- */
  const ROOM = new T.Group(), OUT = new T.Group();
  scene.add(ROOM, OUT);
  const RW = 5, RD = 4, WALL_H = 3.7, RIDGE = 6.3;
  const COLLAR = 4.55, ARCH = [];   // (v7.02) the collar ties' height; ARCH: the roof's beams (for the topper's fit check)   // the room: x -5..5, z -4..4 (back wall z = -4, the door in z = 4)
  const picks = [];   // what can be pressed: meshes with userData.pick = [kind, id]
  function pickable(obj, kind, id) { obj.userData.pick = [kind, id]; picks.push(obj); return obj; }

  // logs: one instanced mesh for all of them (bark round, ring-cut ends)
  const logGeo = new T.CylinderGeometry(.5, .5, 1, 18, 1);
  const barkMat = std({ map: BARK, bumpMap: BARK_B, bumpScale: .8, color: 0xffffff, roughness: .86 }), ringMat = std({ map: RINGS, roughness: .9 });
  const LOGS = [];
  function log(x, y, z, len, axis, r) {
    LOGS.push({ x, y, z, len, axis, r: r || .19 });
  }
  function flushLogs(parent) {
    const n = LOGS.length;
    const side = new T.InstancedMesh(logGeo, [barkMat, ringMat, ringMat], n);
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), p = new T.Vector3();
    const c = new T.Color();
    srand(31);
    LOGS.forEach((L, i) => {
      e.set(L.axis === "x" ? 0 : PI / 2, 0, L.axis === "x" ? PI / 2 : 0); if (L.axis === "y") e.set(0, 0, 0);
      q.setFromEuler(e); s.set(L.r * 2, L.len, L.r * 2); p.set(L.x, L.y, L.z);
      m.compose(p, q, s); side.setMatrixAt(i, m);
      // (cabin2) every log its own seasoning: a few greyer, a few warmer, a few darker - never one orange mass
      const k = .9 + rnd() * .16, tint = [[1, 1, 1], [.94, .93, .92], [1.04, .98, .9], [.86, .84, .82], [1, .97, .94]][Math.floor(rnd() * 5)];
      side.setColorAt(i, c.setRGB(k * tint[0], k * tint[1], k * tint[2]));
    });
    side.castShadow = true; side.receiveShadow = true;
    parent.add(side); return side;
  }
  // walls of logs: back (z = -4), left / right (x = -5 / 5), front with the door gap
  // window openings in the walls (the logs stop at them): back wall [x0, x1, y0, y1], right wall [z0, z1, y0, y1]
  const HOLE_B = [-3.32, -1.58, 1.13, 2.77], HOLE_R = [-.12, 1.32, 1.18, 2.72], HOLE_F = [-.68, .68, 0, 2.42];
  function run(axis, fixed, y, a0, a1, hole, r) {
    const segs = hole && y + r > hole[2] && y - r < hole[3] ? [[a0, hole[0]], [hole[1], a1]] : [[a0, a1]];
    segs.forEach((sg) => { const len = sg[1] - sg[0]; if (len < .05) return; const c = (sg[0] + sg[1]) / 2; if (axis === "x") log(c, y, fixed, len, "x", r); else log(fixed, y, c, len, "z", r); });
  }
  (function walls() {
    // (v6.99) slimmer logs with a band of pale chinking between them (classic log-cabin walls: the logs read one by one
    // instead of melting into one orange mass); the chinking is one flat wall behind the logs, with the openings cut out
    const r = .163, step = .36, ex = .55;   // (cabin2: a touch slimmer, so a pale band of chinking shows between the logs)
    const chinkM = std({ map: CHINK, color: 0xf2ece0, roughness: 1, side: T.DoubleSide });
    const wallShape = (x0, x1, gable, holes) => {
      const sh = new T.Shape(); sh.moveTo(x0, 0); sh.lineTo(x1, 0); sh.lineTo(x1, WALL_H + .1); if (gable) sh.lineTo(0, RIDGE); sh.lineTo(x0, WALL_H + .1); sh.closePath();
      (holes || []).forEach((h) => { const p = new T.Path(); p.moveTo(h[0], h[2]); p.lineTo(h[0], h[3]); p.lineTo(h[1], h[3]); p.lineTo(h[1], h[2]); p.closePath(); sh.holes.push(p); });
      return new T.ShapeGeometry(sh);
    };
    const shell = (m) => { m.userData.shell = 1; return m; };   // (cabin2) seen from outside too: drawn in the entrance preview
    const wb = shell(new T.Mesh(wallShape(-RW - .05, RW + .05, true, [HOLE_B]), chinkM)); wb.position.z = -RD - .05; wb.receiveShadow = true; ROOM.add(wb);
    const wf = shell(new T.Mesh(wallShape(-RW - .05, RW + .05, true, [HOLE_F]), chinkM)); wf.position.z = RD + .05; wf.rotation.y = PI; wf.receiveShadow = true; ROOM.add(wf);
    const wl = shell(new T.Mesh(wallShape(-RD - .05, RD + .05, false), chinkM)); wl.position.x = -RW - .05; wl.rotation.y = PI / 2; wl.receiveShadow = true; ROOM.add(wl);
    const wr = shell(new T.Mesh(wallShape(-RD - .05, RD + .05, false, [HOLE_R]), chinkM)); wr.position.x = RW + .05; wr.rotation.y = -PI / 2; wr.receiveShadow = true; ROOM.add(wr);
    for (let y = r; y < WALL_H; y += step) {
      run("x", -RD - .05, y, -RW - ex, RW + ex, HOLE_B, r);
      run("x", RD + .05, y, -RW - ex, RW + ex, HOLE_F, r);
      run("z", -RW - .05, y + step / 2, -RD - ex, RD + ex, null, r);
      run("z", RW + .05, y + step / 2, -RD - ex, RD + ex, HOLE_R, r);
    }
    // gables: shorter logs up to the ridge (front and back)
    for (let y = WALL_H + .05; y < RIDGE - .2; y += step) {
      const wv = RW * (1 - (y - WALL_H) / (RIDGE - WALL_H)) + .2;
      log(0, y, -RD - .05, wv * 2, "x", r); log(0, y, RD + .05, wv * 2, "x", r);
    }
    shell(flushLogs(ROOM));
  })();
  // the floor
  const floor = mesh(new T.PlaneGeometry(RW * 2 + .4, RD * 2 + .4), std({ map: PLANKS, roughness: .62 }), 0, 0, 0, { noCast: true });
  floor.rotation.x = -PI / 2; ROOM.add(floor);
  // the vaulted roof: wooden boards inside, rafters, a ridge beam; outside, thick snow (see the exterior)
  (function roof() {
    const slope = Math.hypot(RW + .6, RIDGE - WALL_H), ang = Math.atan2(RIDGE - WALL_H, RW + .6);
    const inner = std({ map: CEIL, roughness: .85, side: T.DoubleSide });
    [-1, 1].forEach((sd) => {
      const p = mesh(new T.PlaneGeometry(slope, RD * 2 + 1), inner, sd * (RW + .6) / 2, (WALL_H + RIDGE) / 2 - .02, 0, { noCast: true });
      p.rotation.order = "YXZ"; p.rotation.y = 0; p.rotation.z = sd * -ang; p.rotation.x = -PI / 2; p.rotation.set(-PI / 2, sd * ang, 0, "XYZ");
      p.rotation.set(0, 0, 0); p.geometry = new T.PlaneGeometry(slope, RD * 2 + 1); p.geometry.rotateX(PI / 2); p.rotation.z = -sd * ang;
      p.position.set(sd * (RW + .6) / 2, (WALL_H + RIDGE) / 2 + .02, 0); ROOM.add(p);
    });
    const beamM = std({ map: BEAM, color: 0xd8c2a8, roughness: .7 });   // (cabin2: grained, less orange beams)
    const ridge = mesh(rbox(.34, .38, RD * 2 + .9, .06, 6), beamM, 0, RIDGE - .14, 0); ROOM.add(ridge); ARCH.push(ridge);
    // (v7.02) the trusses: rafters every 1.6 m as before, but the cross ties are COLLAR ties up under the roof (y = COLLAR)
    // instead of tie beams at the top of the walls (y = 3.75). The old tie beam ran 0.5 m in front of the tree's top
    // at exactly the topper's height, so from the room every topper looked jammed into it. Up here they clear the tree
    // and its topper by ~0.4 m (checked with bounding boxes: fit() below) and the vaulted ceiling opens up.
    for (let z = -RD + .6; z <= RD - .5; z += 1.6) {
      [-1, 1].forEach((sd) => {
        const b = mesh(rbox(slope, .26, .24, .05, 6), beamM, sd * (RW + .6) / 2, (WALL_H + RIDGE) / 2 - .16, z);
        b.rotation.z = -sd * ang; ROOM.add(b); ARCH.push(b);
      });
      const half = (RW + .6) * (1 - (COLLAR + .15 - WALL_H) / (RIDGE - WALL_H)) - .05;
      // (no collar tie in the last truss by the back wall: from the room it would sit right behind the topper)
      if (z > -RD + 1) { const tie = mesh(rbox(half * 2, .26, .24, .06, 6), beamM, 0, COLLAR, z); ROOM.add(tie); ARCH.push(tie); }
    }
  })();

  /* ---------------- the window (back wall, behind the tree) and the snowy night / day outside ---------------- */
  const WIN = { x: -2.45, y: 1.95, w: 1.7, h: 1.6, z: -RD };
  let WIN_SNOW = null;
  const VIEW_TEX = {};
  function outsidePic(day) {
    return paint(1024, 640, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h * .7);
      if (day) { sky.addColorStop(0, "#7fb3e8"); sky.addColorStop(1, "#d9ecfb"); } else { sky.addColorStop(0, "#0e1a3c"); sky.addColorStop(.6, "#28447a"); sky.addColorStop(1, "#5a6fa5"); }
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      srand(77);
      if (!day) { for (let i = 0; i < 120; i++) { g.fillStyle = "rgba(255,255,255," + (.4 + rnd() * .6) + ")"; g.beginPath(); g.arc(rnd() * w, rnd() * h * .5, rnd() * 1.6 + .3, 0, TAU); g.fill(); }
        g.fillStyle = radial(g, w * .78, h * .18, 70, [[0, "rgba(255,250,225,1)"], [.35, "rgba(255,248,220,.95)"], [.4, "rgba(220,230,255,.35)"], [1, "rgba(220,230,255,0)"]]); g.fillRect(w * .6, 0, 300, 200); }
      // far hills, then pines with snow on them, then the near snow
      const hill = (y0, c, amp) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x * .006 + amp) * 26 + Math.sin(x * .017) * 10); g.lineTo(w, h); g.fill(); };
      hill(h * .52, day ? "#cfe0f2" : "#6f86b8", 1); hill(h * .6, day ? "#e9f2fb" : "#8ea2cf", 3);
      const pine = (x, y, s, dark) => {
        for (let k = 0; k < 4; k++) { const ty = y - s * (k * .55), wv = s * (1 - k * .2) * .55;
          g.fillStyle = dark; g.beginPath(); g.moveTo(x - wv, ty); g.quadraticCurveTo(x, ty - s * .15, x + wv, ty); g.lineTo(x, ty - s * .8); g.fill();
          g.fillStyle = day ? "#f8fbff" : "#d8e4ff"; g.beginPath(); g.moveTo(x - wv * .6, ty - s * .3); g.quadraticCurveTo(x, ty - s * .55, x + wv * .4, ty - s * .42); g.lineTo(x, ty - s * .8); g.fill(); }
      };
      for (let i = 0; i < 16; i++) pine(rnd() * w, h * (.6 + rnd() * .08), 50 + rnd() * 50, day ? "#2f6a54" : "#1b3550");
      for (let i = 0; i < 7; i++) pine(rnd() * w, h * (.78 + rnd() * .1), 110 + rnd() * 70, day ? "#24583f" : "#142a40");
      hill(h * .8, day ? "#ffffff" : "#b9c7ea", 5);
      if (!day) { g.fillStyle = "rgba(255,190,110,.5)"; g.beginPath(); g.arc(w * .2, h * .66, 5, 0, TAU); g.fill(); }
    });
  }
  const outsideMat = new T.MeshBasicMaterial({ toneMapped: false, fog: false });
  // a light shaft: a soft gradient sheet leaning from a window into the room (v6.99; additive, one draw call each)
  const SHAFT = paint(64, 256, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "rgba(255,255,255,.95)"); v.addColorStop(.45, "rgba(255,255,255,.4)"); v.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-in"; const u = g.createLinearGradient(0, 0, w, 0); u.addColorStop(0, "rgba(0,0,0,0)"); u.addColorStop(.25, "rgba(0,0,0,1)"); u.addColorStop(.75, "rgba(0,0,0,1)"); u.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = u; g.fillRect(0, 0, w, h);
  });
  const shaftMat = new T.MeshBasicMaterial({ map: SHAFT, color: 0x9fbcff, transparent: true, opacity: .14, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
  function shaft(parent, x, y, z, w, h, len, ry) {
    // a box-like bundle of two sheets: one leaning down into the room, one across it (so it reads from any side)
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
    [0, 1].forEach((k) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, 3.4), shaftMat); m.geometry.translate(0, -1.7, 0);
      m.rotation.x = -.62 - k * .12; m.position.y = h * (k ? -.25 : .25); m.renderOrder = 4; g.add(m);
    });
    void len; return g;
  }
  (function windowFrame() {
    const g = new T.Group(); g.position.set(WIN.x, WIN.y, WIN.z + .05); ROOM.add(g);
    // the scene outside, a little way behind the glass (so it moves as you look round, like a real window)
    const view = new T.Mesh(new T.PlaneGeometry(WIN.w * 4, WIN.h * 2.6), outsideMat); view.position.set(0, .1, -1.6); g.add(view); viewPlanes.push(view);
    // the wall around the window: a cut-out (the logs are hidden there by a frame box of dark wood)
    const wood = std({ color: 0xcfc1a6, roughness: .6 }), trim = std({ color: 0x5e3a20, roughness: .7 });
    const fw = .16, d = .34;
    [[0, WIN.h / 2 + fw / 2, WIN.w + fw * 2, fw], [0, -WIN.h / 2 - fw / 2, WIN.w + fw * 2, fw], [-WIN.w / 2 - fw / 2, 0, fw, WIN.h], [WIN.w / 2 + fw / 2, 0, fw, WIN.h]].forEach((b) => {
      g.add(mesh(rbox(b[2], b[3], d, .04, 4), wood, b[0], b[1], .02));
    });
    // muntins (a cross) and a deep reveal so no log shows through the opening
    g.add(mesh(rbox(.07, WIN.h, .08, .02, 3), wood, 0, 0, -.05)); g.add(mesh(rbox(WIN.w, .07, .08, .02, 3), wood, 0, 0, -.05));
    const rev = std({ color: 0x5a3720, roughness: .9, side: T.BackSide }), none = new T.MeshBasicMaterial({ visible: false });
    const box = new T.Mesh(new T.BoxGeometry(WIN.w, WIN.h, .9), [rev, rev, rev, rev, none, none]); box.position.z = -.4; g.add(box);
    // the sill with a puffy pile of snow outside and a frosted rim on the glass
    g.add(mesh(rbox(WIN.w + .5, .1, .42, .04, 4), trim, 0, -WIN.h / 2 - .2, .12));
    // (v7.05) a deep, soft drift of snow banked up against the bottom of the glass, catching the moonlight
    const snowM = std({ color: 0xf4f8ff, roughness: .5, emissive: 0x31466e, emissiveIntensity: .45 });
    WIN_SNOW = snowM;
    for (let i = 0; i < 11; i++) { const s = mesh(new T.SphereGeometry(.17, 16, 10), snowM, -WIN.w / 2 + .05 + i * WIN.w / 10.2, -WIN.h / 2 + .05, -.3, { noCast: true }); s.scale.set(1.35, .75 + Math.sin(i * 2.3) * .18 + (i === 0 || i === 10 ? .35 : 0), 1); g.add(s); }
    const frost = paint(256, 256, (c, w, h) => {
      const add = (x, y) => { c.fillStyle = radial(c, x, y, 120, [[0, "rgba(255,255,255,.85)"], [.4, "rgba(235,244,255,.35)"], [1, "rgba(235,244,255,0)"]]); c.fillRect(0, 0, w, h); };
      add(0, h); add(w, h); add(0, 0); add(w, 0);
      for (let i = 0; i < 60; i++) { c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1; const x = Math.random() < .5 ? Math.random() * 60 : w - Math.random() * 60, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.random() * 30 - 15, y + Math.random() * 30 - 15); c.stroke(); }
    });
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach((q) => {
      const p = new T.Mesh(new T.PlaneGeometry(WIN.w / 2, WIN.h / 2), new T.MeshBasicMaterial({ map: frost, transparent: true, opacity: .5, depthWrite: false, toneMapped: false }));
      p.position.set(q[0] * WIN.w / 4, q[1] * WIN.h / 4, -.02); g.add(p);
    });
    // a soft cool light from the window onto the floor
    const wl = new T.SpotLight(0x9db8ff, 9, 9, .75, .8, 1.5); wl.position.set(WIN.x, WIN.y + .4, -RD + .3); wl.target.position.set(WIN.x + .6, 0, -1); ROOM.add(wl, wl.target);   // (v7.05) a clearer cool moonlight against the warm room (P18 cabinart: un-commented - this light was never added)
    VIEW_TEX.light = wl;
    // soft shafts of moonlight from the window down to the floor (additive, a little dust in the air; no extra light)
    shaft(ROOM, WIN.x, WIN.y, -RD + .1, WIN.w * .95, WIN.h * .9, .9, 0);
  })();
  // a second window, on the right wall beside the armchair
  const WIN2 = { z: .6, y: 1.95, w: 1.4, h: 1.5 };
  (function window2() {
    const g = new T.Group(); g.position.set(RW - .05, WIN2.y, WIN2.z); g.rotation.y = -PI / 2; ROOM.add(g);
    const view = new T.Mesh(new T.PlaneGeometry(WIN2.w * 4.6, WIN2.h * 2.6), outsideMat); view.position.set(0, .1, -1.6); g.add(view); viewPlanes.push(view);
    const wood = std({ color: 0xcfc1a6, roughness: .6 }), fw = .15;
    [[0, WIN2.h / 2 + fw / 2, WIN2.w + fw * 2, fw], [0, -WIN2.h / 2 - fw / 2, WIN2.w + fw * 2, fw], [-WIN2.w / 2 - fw / 2, 0, fw, WIN2.h], [WIN2.w / 2 + fw / 2, 0, fw, WIN2.h]].forEach((b) => g.add(mesh(rbox(b[2], b[3], .32, .04, 4), wood, b[0], b[1], .02)));
    g.add(mesh(rbox(.07, WIN2.h, .08, .02, 3), wood, 0, 0, -.05)); g.add(mesh(rbox(WIN2.w, .07, .08, .02, 3), wood, 0, 0, -.05));
    const rv2 = std({ color: 0x5a3720, roughness: .9, side: T.BackSide }), nv2 = new T.MeshBasicMaterial({ visible: false }); const box = new T.Mesh(new T.BoxGeometry(WIN2.w, WIN2.h, .9), [rv2, rv2, rv2, rv2, nv2, nv2]); box.position.z = -.4; g.add(box);
    g.add(mesh(rbox(WIN2.w + .45, .1, .4, .04, 4), std({ color: 0x7a4a28 }), 0, -WIN2.h / 2 - .2, .12));
    // (v7.05) snow drifted against this window too
    for (let i = 0; i < 9; i++) { const s = mesh(new T.SphereGeometry(.16, 14, 9), WIN_SNOW, -WIN2.w / 2 + .05 + i * WIN2.w / 8.2, -WIN2.h / 2 + .05, -.3, { noCast: true }); s.scale.set(1.35, .7 + Math.sin(i * 1.7) * .18 + (i === 0 || i === 8 ? .35 : 0), 1); g.add(s); }
    // a little wreath on this window
    const wr = wreath(.26, .08); wr.position.set(0, 0, .14); g.add(wr);
    const bw = new T.Mesh(new T.SphereGeometry(.07, 12, 8), std({ color: 0xc42638, roughness: .4 })); bw.position.set(0, -.27, .2); bw.scale.set(1.6, 1, .8); g.add(bw);
  })();

  /* ---------------- the Christmas tree ---------------- */
  const TREE = { x: -2.55, z: -2.3, base: .32, h: 3.15 };
  const tree = new T.Group(); tree.position.set(TREE.x, 0, TREE.z); ROOM.add(tree);
  const spots = [];   // points on the tips of the branches facing out (ornaments, lights)
  (function buildTree() {
    // (v6.99) a stylized fir built as layered foliage, not a cone with leaves glued on: 8 tiers, each made of two
    // shells of drooping branch lobes (the upper shell turned half a lobe, so the branches overlap like a full tree).
    // Each lobe is one branch: a raised rib down its middle, herringbone needles painted along it, pointed drooping
    // tips. Colour is baked into the vertices: deep shadow green inside and under each tier (ambient occlusion), fresh
    // green at the tips. Everything is ONE mesh (one draw call) - the old tree was ~10 meshes and 1 500 leaf clumps.
    const tiers = 7, top = TREE.base + TREE.h, NL = phoneish ? 12 : 16;
    // ===== P18 polish2: natural fir branches (fronds) over the old lobed shells =====
    const FRONDS_OFF = !!window.XM_CABIN_OLDTREE;   // (a switch for side-by-side checks only)
    const deep = col(0x0a3424), dark = col(FRONDS_OFF ? 0x145a38 : 0x0f4229), mid = col(FRONDS_OFF ? 0x2a8a4a : 0x1c5e36), tip = col(FRONDS_OFF ? 0x62be5a : 0x2f7a42), tipHi = col(FRONDS_OFF ? 0x9ad873 : 0x3f8a4c);   // (v7.05) fresher, richer greens (P18 polish2: deeper when the fronds are on)
    // ===== /P18 polish2 =====
    // needles: a herringbone along the middle of each lobe (u = across the lobe, v = from the trunk to the tip)
    const needleCv = document.createElement("canvas"); needleCv.width = 128; needleCv.height = 256;
    { const g = needleCv.getContext("2d"); g.fillStyle = "#c8c8c8"; g.fillRect(0, 0, 128, 256); srand(3);
      // (v7.02) many short, fine needles in tufts (no dark middle vein: the branches read as fir, not as big leaves)
      for (let i = 0; i < 1500; i++) {
        const y = rnd() * 272 - 8, side = rnd() < .5 ? -1 : 1, x0 = 64 + side * rnd() * 56, l = 6 + rnd() * 9, an = .45 + rnd() * .5;
        const lt = rnd() < .5; g.strokeStyle = lt ? "rgba(255,255,255," + (.18 + rnd() * .3) + ")" : "rgba(50,50,50," + (.18 + rnd() * .3) + ")"; g.lineWidth = 1.2 + rnd() * 1.1; g.lineCap = "round";
        g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + side * Math.sin(an) * l, y + Math.cos(an) * l); g.stroke();
      } }
    const needle = new T.CanvasTexture(needleCv); needle.colorSpace = T.SRGBColorSpace; needle.wrapS = needle.wrapT = T.RepeatWrapping; needle.anisotropy = maxAniso;
    const needleB = new T.CanvasTexture(needleCv); needleB.colorSpace = T.NoColorSpace; needleB.wrapS = needleB.wrapT = T.RepeatWrapping;
    const pos = [], cols = [], uv = [], idx = [];
    let base = 0;
    const c = new T.Color();
    // one shell: lobes around, from the trunk (t = 0) out to the drooping tips (t = 1), then curling under and back
    const shell = (R, yRim, hgt, L, off, droop, f, upper) => {
      const NA = L * NL, M = 11;   // (v7.05: 16 across each branch on a computer, 12 on a phone, for its serrated edge)
      const prof = []; for (let j = 0; j <= M; j++) prof.push([j / M, 1]);
      prof.push([.97, 0], [.75, 0], [.35, 0], [.08, 0]);
      const rows = prof.length;
      for (let j = 0; j < rows; j++) {
        const t = prof[j][0], outer = prof[j][1];
        for (let i = 0; i <= NA; i++) {
          const a = i / NA * TAU + off, u = (i / NL) % 1, lob = Math.pow(.5 + .5 * Math.cos((u - .5) * TAU), .8), li = Math.floor(i / NL) % L;
          const lenK = 1 + .09 * Math.sin(li * 12.9898 + R * 78.233 + (upper ? 3 : 0));   // (v7.02) every branch a little different
          const sub = (.03 * Math.sin(u * TAU * 3) + .035 * Math.abs(Math.sin(u * TAU * 5))) * t;   // (v7.05) a serrated, needly edge on every branch
          const rr = R * t * (.62 + .38 * lob + sub) * (outer ? 1 : .96) * lerp(1, lenK, t);
          let y = yRim + hgt * Math.pow(1 - t, 1.7) - droop * t * t * t * (.4 + .6 * lob);
          if (outer) y += .03 * t * (1 - t * .6) * Math.pow(lob, 2);                  // the branch's raised rib
          else y = yRim - droop * (.6 + .4 * lob) * (t > .9 ? 1 : 0) - .05 + (1 - t) * hgt * .35;   // underneath
          pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
          uv.push(i / NL, t * 2.2);
          if (outer) {
            c.copy(dark).lerp(mid, clamp(t * 1.7, 0, 1));
            c.lerp(f > .55 ? tipHi : tip, clamp(Math.pow(Math.max(0, t - .35) / .65, 1.4) * (.45 + .55 * lob), 0, 1));
            const ao = (1 - lob) * .22 * t + (upper ? 0 : clamp((.45 - t) * .9, 0, .3));    // between branches / under the tier above
            c.multiplyScalar(1 - ao);
          } else c.copy(deep).multiplyScalar(.55);
          cols.push(c.r, c.g, c.b);
          // spots for decorations: branch tips (ornaments hang just under them) and along the ribs (lights)
          if (FRONDS_OFF && outer && i < NA && (i % NL === NL / 2)) {   // (P18 polish2: the fronds give the spots now)
            const sp = (tt, k) => { const r2 = R * tt + .03, y2 = yRim + hgt * Math.pow(1 - tt, 1.7) - droop * tt * tt * tt + .045 * tt * (1 - tt * .6) - .015;
              spots.push({ p: new T.Vector3(Math.cos(a) * r2, y2, Math.sin(a) * r2), a, f, y: y2, out: 1, tip: k }); };
            if (j === M - 1) sp(.9, 1);
            if (j === M - 5 && !upper) sp(.6, 0);
          }
        }
      }
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < NA; i++) { const A = base + j * (NA + 1) + i, B = A + NA + 1; idx.push(A, A + 1, B, B, A + 1, B + 1); }
      base += rows * (NA + 1);
    };
    for (let k = 0; k < tiers; k++) {
      const f = k / (tiers - 1);
      const R = lerp(1.42, .36, Math.pow(f, .9)), yRim = TREE.base + .2 + f * (TREE.h - 1.05), hgt = lerp(.82, .6, f);
      const L = Math.round(lerp(17, 8, f)), droop = lerp(.26, .12, f), off = k * .9;
      const CK = FRONDS_OFF ? 1 : .8;   // (P18 polish2: the shells are the tree's shaded inside; the fronds reach past them)
      shell(R * CK, yRim, hgt, L, off, droop, f, false);
      shell(R * .8 * CK, yRim + hgt * .28, hgt * .82, L, off + PI / L, droop * .8, f, true);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    // the leader at the very top: a small upright cluster (merged in)
    const lead = new T.ConeGeometry(.1, .52, 8, 3); lead.translate(0, top - .22, 0);
    { const n = lead.attributes.position.count, cl = []; for (let i = 0; i < n; i++) { const yy = lead.attributes.position.getY(i); c.copy(mid).lerp(tipHi, clamp((yy - (top - .45)) / .5, 0, 1)); cl.push(c.r, c.g, c.b); } lead.setAttribute("color", new T.Float32BufferAttribute(cl, 3)); }
    const merged = mergeIndexed([g, lead]);
    const mat = std({ vertexColors: true, map: needle, bumpMap: needleB, bumpScale: .28, roughness: .78 });
    const m = new T.Mesh(merged, mat); m.castShadow = true; m.receiveShadow = true; tree.add(m); pickable(m, "tree", "tree");
    if (!FRONDS_OFF) buildFronds(top);
    // the trunk and a wooden tub with brass bands (the stand)
    const trunk = mesh(new T.CylinderGeometry(.1, .14, .9, 10), std({ map: BARK, color: 0x8a6a50 }), 0, .45, 0); tree.add(trunk);
    const tubM = std({ map: PLANKS, color: 0xa07858, roughness: .7 }), bandM = std({ color: 0xc8a050, metalness: .7, roughness: .35 });
    const tub = mesh(new T.CylinderGeometry(.42, .34, .36, 20, 1), tubM, 0, .18, 0); tree.add(tub);
    [.07, .29].forEach((y) => { const b = mesh(new T.TorusGeometry(lerp(.345, .415, y / .36), .016, 6, 32), bandM, 0, y, 0, { noCast: true }); b.rotation.x = PI / 2; tree.add(b); });
    const soil = mesh(new T.CircleGeometry(.4, 20), std({ color: 0x3a2618, roughness: 1 }), 0, .35, 0, { noCast: true }); soil.rotation.x = -PI / 2; tree.add(soil);
    // a soft warm haze inside the branches (the fairy lights lighting the tree from within; additive, very faint)
    glow(tree, 0, 1.55, .25, 3.1, 0xffb35a, .19).raycast = () => {};
    spots.sort((a, b) => a.y - b.y);
  })();
  // ===== P18 polish2: the tree's branches =====
  // Eduardo (18 Dec) wanted a more natural tree. The old one was smooth lobes, like big leaves. Now every bough is a real
  // fir spray: a painted twig with side branchlets and needles (cut out with alphaTest), bent along its length (it
  // rises from the trunk, then droops), arched across its width, with two side sprays. Whorls of boughs go up the trunk
  // (golden-angle turned, so no columns), with shorter inner boughs between them for depth; colour is baked per vertex:
  // dark near the trunk and under each whorl, fresh green at the tips, a little different on every bough. All boughs
  // are ONE mesh (one draw call; about 9k triangles on a computer, 6k on a phone). The old lobed shells stay inside,
  // smaller and darker, as the shaded depth of the tree. The decoration spots (baubles, lights, garland) now sit on the
  // boughs' tips and along them.
  function buildFronds(top) {
    const TW = phoneish ? 128 : 256, TH = TW * 2;
    const cv = document.createElement("canvas"); cv.width = TW; cv.height = TH;
    { const g = cv.getContext("2d"), k = TW / 256; srand(77); g.lineCap = "round";
      const greens = ["#245a26", "#2b682a", "#34762f", "#3e8434", "#2f6c2c"], fresh = ["#68a040", "#76ae48", "#86ba50"];
      // a twig with needles from (x0,y0) to (x1,y1); needles point forward along it
      const twig = (x0, y0, x1, y1, w, nl, dens) => {
        g.strokeStyle = "#4a3422"; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, n = Math.round(L * dens);
        for (let i = 0; i < n; i++) {
          const t = rnd(), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
          [-1, 1].forEach((sd) => {
            const an = (.75 + rnd() * .45) * sd, ca = Math.cos(an), sa = Math.sin(an), l = nl * (.7 + rnd() * .5) * (1 - t * .35);
            const dx = ux * ca - uy * sa, dy = ux * sa + uy * ca;
            g.strokeStyle = t > .78 && rnd() < .7 ? fresh[(rnd() * 3) | 0] : greens[(rnd() * 5) | 0];
            g.lineWidth = (1.6 + rnd() * 1.3) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * l, y + dy * l); g.stroke();
          });
        }
        // a few needles lying over the top of the twig (so it is not a bare stick seen from above)
        for (let i = 0; i < n * .5; i++) { const t = rnd(), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, an = (rnd() - .5) * .8, l = nl * .6;
          g.strokeStyle = greens[(rnd() * 5) | 0]; g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (ux * Math.cos(an) - uy * Math.sin(an)) * l, y + (ux * Math.sin(an) + uy * Math.cos(an)) * l); g.stroke(); }
      };
      const cx = TW / 2, yB = TH - 4 * k, yT = 10 * k;
      // side branchlets first (under the main twig), alternating, shorter towards the tip
      for (let j = 0; j < 9; j++) {
        const t = .12 + j * .088, y = yB + (yT - yB) * t, sd = j % 2 ? 1 : -1, len = TW * .44 * (1 - t * .62) * (.85 + rnd() * .3);
        const ex = cx + sd * len * .8, ey = y - len * .62;
        twig(cx, y, ex, ey, 2.2 * k, 19 * k, .62 / k);
        if (j < 6) { const t2 = .5, mx = cx + (ex - cx) * t2, my = y + (ey - y) * t2; twig(mx, my, mx + sd * len * .28, my - len * .42, 1.4 * k, 13 * k, .62 / k); }
      }
      twig(cx, yB, cx, yT, 3.4 * k, 22 * k, .7 / k);
    }
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = maxAniso;
    const fmat = new T.MeshStandardMaterial({ map: tex, alphaTest: .42, side: T.DoubleSide, vertexColors: true, roughness: .82, metalness: 0 });   // (no moonlit rim: on thin sprays it turned the needles blue-grey)
    const P = [], C = [], U = [], I = [];
    const c = new T.Color(), cDark = col(0x34442a), cLit = col(0xe6edc4);
    srand(91);
    // one spray: from point (bx, by, bz), heading azimuth a, rising at el, length L, width W, drooping by dr
    const spray = (bx, by, bz, a, el, L, W, dr, arch, ao0, tint, f, spotK) => {
      const S = 5, base = P.length / 3, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j <= S; j++) {
        const t = j / S, h = L * t, x = bx + ca * h * Math.cos(el), z = bz + sa * h * Math.cos(el), y = by + h * Math.sin(el) - dr * t * t;
        const w = W * (.55 + .45 * Math.sin(Math.min(1, t * 1.6 + .2) * PI / 2));
        for (let q = -1; q <= 1; q++) {
          P.push(x - sa * q * w / 2, y - Math.abs(q) * w * arch, z + ca * q * w / 2);
          U.push((q + 1) / 2, t);
          const ao = lerp(ao0, 1, Math.pow(t, .8)) * (q ? .86 : 1);
          c.copy(cDark).lerp(cLit, ao).multiply(tint); C.push(c.r, c.g, c.b);
        }
        if (spotK && j === S) spots.push({ p: new T.Vector3(x, y + .01, z), a, f, y: y + .01, out: 1, tip: 1 });
        if (spotK > 1 && j === 2) spots.push({ p: new T.Vector3(x, y + .01, z), a, f, y: y + .01, out: 1, tip: 0 });
      }
      for (let j = 0; j < S; j++) for (let q = 0; q < 2; q++) { const A = base + j * 3 + q, B = A + 3; I.push(A, B, A + 1, A + 1, B, B + 1); }
    };
    const bough = (y, a, L, f, ao0, main) => {
      const tint = new T.Color(1 + (rnd() - .5) * .14, 1 + (rnd() - .5) * .1, 1 + (rnd() - .5) * .14);
      const el = lerp(.2, .42, f) + (rnd() - .5) * .12, dr = L * lerp(.34, .2, f) * (.8 + rnd() * .4), W = L * .62;
      const r0 = .04;
      spray(Math.cos(a) * r0, y, Math.sin(a) * r0, a, el, L, W, dr, .18, ao0, tint, f, main ? 2 : 0);
      // two side sprays from a third of the way out, turned off to each side and a little lower
      [-1, 1].forEach((sd) => { const h = L * .34, sx = Math.cos(a) * (r0 + h * Math.cos(el)), sz = Math.sin(a) * (r0 + h * Math.cos(el)), sy = y + h * Math.sin(el) - dr * .12;
        spray(sx, sy, sz, a + sd * (.5 + rnd() * .2), el * .6, L * (.56 + rnd() * .12), W * .62, dr * .5, .14, lerp(ao0, 1, .35), tint, f, main ? 1 : 0); });
    };
    const whorls = phoneish ? 12 : 14, y0 = TREE.base + .34, y1 = top - .22;
    let ang = 0;
    for (let k = 0; k < whorls; k++) {
      const f = k / (whorls - 1), y = lerp(y0, y1, Math.pow(f, .92));
      const Rr = lerp(1.38, .2, Math.pow(f, .95));                       // the tree's outline at this height
      const n = Math.max(5, Math.round(lerp(phoneish ? 13 : 16, 6, f)));
      const ao0 = lerp(.3, .5, f);
      for (let i = 0; i < n; i++) { ang += 2.39996; bough(y + (rnd() - .5) * .06, ang + (rnd() - .5) * .25, Rr * (.88 + rnd() * .2), f, ao0, true); }
      // shorter, darker inner boughs half a whorl up (they fill the gaps and give the tree its depth)
      if (k < whorls - 1) { const fy = (k + .5) / (whorls - 1), yy = lerp(y0, y1, Math.pow(fy, .92)), Ri = lerp(1.38, .2, Math.pow(fy, .95)) * .72;
        for (let i = 0; i < Math.max(3, n - 3); i++) { ang += 2.39996; bough(yy, ang, Ri * (.85 + rnd() * .2), fy, ao0 * .8, false); } }
    }
    // the leader: a few short sprays pointing up round the top
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, tint = new T.Color(1, 1, 1); spray(Math.cos(a) * .02, top - .42 + (i % 2) * .08, Math.sin(a) * .02, a, 1.15, .4, .17, -.02, .1, .6, tint, 1, 0); }
    [0, PI / 2].forEach((a) => spray(0, top - .6, 0, a, 1.52, .66, .15, 0, .05, .7, new T.Color(1, 1, 1), 1, 0));   // the leader itself (two crossed sprays)
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2));
    g.setIndex(I); g.computeVertexNormals();
    // the boughs' normals: bent mostly outwards (a flat spray facing up caught only the cool blue sky light and looked grey)
    { const N = g.attributes.normal, Pp = g.attributes.position, v = new T.Vector3(), o = new T.Vector3();
      for (let i = 0; i < N.count; i++) { v.set(N.getX(i), N.getY(i), N.getZ(i)); if (v.y < 0) v.negate(); o.set(Pp.getX(i), 0, Pp.getZ(i)).normalize(); v.lerp(o, .72); v.y *= .55; v.normalize(); N.setXYZ(i, v.x, v.y, v.z); } }
    const fm = new T.Mesh(g, fmat); fm.castShadow = true; fm.receiveShadow = true; fm.userData.p18 = "fronds"; tree.add(fm); pickable(fm, "tree", "tree");
  }
  // ===== /P18 polish2 =====
  // merge indexed geometries that share position / colour / uv (and normals) into one
  function mergeIndexed(list) {
    const P = [], N = [], C = [], U = [], I = []; let o = 0;
    list.forEach((g) => {
      if (!g.attributes.normal) g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal, cc = g.attributes.color, uu = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(cc ? cc.getX(i) : 1, cc ? cc.getY(i) : 1, cc ? cc.getZ(i) : 1); U.push(uu ? uu.getX(i) : 0, uu ? uu.getY(i) : 0); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o); else for (let i = 0; i < p.count; i++) I.push(i + o);
      o += p.count;
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2));
    g.setIndex(I); return g;
  }
  blot(ROOM, TREE.x, TREE.z, 3.6, 3.6, .55);
  // the tree's own warm light
  const treeLight = new T.PointLight(0xffc27a, 9, 6, 1.45); treeLight.position.set(TREE.x + .6, 1.7, TREE.z + 2.0); ROOM.add(treeLight);

  // decorations (rebuilt by setDeco)
  const decoG = new T.Group(); tree.add(decoG);
  let bulbPts = null, bulbData = [];
  const bulbMat = new T.ShaderMaterial({
    uniforms: { map: { value: GLOW }, t: { value: 0 }, px: { value: 1 }, tw: { value: 0 } },
    vertexShader: "attribute vec3 c; attribute float ph; varying vec3 vc; varying float va; uniform float t; uniform float px; uniform float tw;" +
      "void main(){ vc=c; va = 1.0 - tw*(.5+.5*sin(t*2.2+ph*6.28))*.75; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize = px*125.0/ -mv.z; gl_Position=projectionMatrix*mv; }",
    fragmentShader: "uniform sampler2D map; varying vec3 vc; varying float va; void main(){ vec4 g=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vc*g.a*va*.85, g.a*va); }",
    transparent: true, depthWrite: false, blending: T.AdditiveBlending
  });
  const BEAD_G = new T.SphereGeometry(1, 7, 5), BEAD_M = std({ color: 0xffffff, roughness: .35 });
  const ORN_CACHE = {};
  function ornTex(k) {
    if (ORN_CACHE[k]) return ORN_CACHE[k];
    const tex = new T.Texture(); tex.colorSpace = T.SRGBColorSpace; ORN_CACHE[k] = tex;
    tex.userData.ready = O.ornImage ? Promise.resolve(O.ornImage(k)).then((img) => { if (img) { tex.image = img; tex.needsUpdate = true; } }).catch(() => {}) : Promise.resolve();
    return tex;
  }
  // (v7.02) a faceted five-point star: every point is two flat facets meeting along a sharp ridge, front and back (like
  // a real glass or gilt tree star) - it catches the light facet by facet instead of looking like a puffy extrusion
  function starGeo(R, r, dz) {
    const P = [], rim = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i / 10 * TAU, rr = i % 2 ? r : R; rim.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    [1, -1].forEach((sd) => { for (let i = 0; i < 10; i++) { const A = rim[i], B = rim[(i + 1) % 10];
      if (sd > 0) P.push(0, 0, dz, A[0], A[1], 0, B[0], B[1], 0); else P.push(0, 0, -dz, B[0], B[1], 0, A[0], A[1], 0); } });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
  }
  let DECO = null, decoKey = "";
  function setDeco(d) {
    // (the same decorations again: nothing to rebuild - rebuilding made new shapes to upload on the way in)
    const dk = JSON.stringify(d); if (dk === decoKey) return; decoKey = dk; shDirty = true;
    DECO = d;
    decoG.clear();
    const used = [];
    const take = (pred, minD) => {
      for (const s of spots) {
        if (!pred(s)) continue;
        if (used.some((u) => u.distanceTo(s.p) < minD)) continue;
        used.push(s.p); return s;
      }
      return null;
    };
    // spread spots: walk them in a shuffled but fixed order
    srand(41); const order = spots.map((s, i) => [rnd(), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const pick = (pred, minD) => { for (const s of order) { if (!pred(s)) continue; if (used.some((u) => u.distanceTo(s.p) < minD)) continue; used.push(s.p); return s; } return null; };
    void take;
    // the topper (v7.02): every topper now sits ON the leader's tip - its foot fits over the tip - sized to the tree
    // (about a sixth of the tree's width), turned to face the room's main view, never spinning. Its box is checked
    // against the roof's beams in fit().
    const lead = TREE.base + TREE.h + .03, tk = d.topper || "top-starlet";
    const faceRoom = Math.atan2(VIEWS.main.p[0] - TREE.x, VIEWS.main.p[2] - TREE.z);
    const tag = (o) => { o.userData.topper = 1; o.raycast = () => {}; return o; };
    if (tk !== "top-none") {
      if (tk === "top-starlet") {
        // (cabin2) the tree's own star for everyone (the default): a chunky, softly bevelled gold star with a warm glow
        // and a slow gentle twinkle - smaller and plainer than the earned Golden star (which is faceted, with rays)
        const R = .21, r = .095, th = .03;
        const st = new T.Group(); st.rotation.y = faceRoom; decoG.add(tag(st));
        const sm = std({ color: 0xffc23a, metalness: .7, roughness: .26, emissive: 0xff9a10, emissiveIntensity: .5, envMapIntensity: 1.3 });
        const shp = new T.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i / 10 * TAU, rr = i % 2 ? r : R; i ? shp.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : shp.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        const slab = new T.ExtrudeGeometry(shp, { depth: th * 2, bevelEnabled: true, bevelThickness: .03, bevelSize: .022, bevelSegments: 4, curveSegments: 1 }); slab.translate(0, 0, -th);
        const body = tag(new T.Mesh(slab, sm)); body.castShadow = true; body.userData.twinkle = .5; st.add(body);
        st.add(tag(mesh(new T.CylinderGeometry(.026, .038, .13, 12), std({ color: 0xd9a93c, metalness: .7, roughness: .3 }), 0, -R * .81 - .04, 0, { noCast: true })));
        st.position.set(0, lead + R * .81 + .05, 0);
        glow(decoG, 0, st.position.y, .05, 1.0, 0xffd27a, .5).userData.topper = 1;
      } else if (tk === "top-star" || tk === "top-aurora") {
        // (v7.05) a chunky game-style star: a bevelled slab with faceted fronts (it reads at a glance from across the room),
        // 0.47 m wide - a sixth of the tree's width - glowing warmly; its lower points sit just above the top branches
        const aur = tk === "top-aurora", R = .25, r = .112, dz = .055, th = .028;
        const st = new T.Group(); st.rotation.y = faceRoom; decoG.add(tag(st));
        const sm = std({ color: aur ? 0x8eead2 : 0xffbf2e, metalness: .78, roughness: .2, emissive: aur ? 0x1fa88a : 0xff8a00, emissiveIntensity: .42, envMapIntensity: 1.4 });
        const shp = new T.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i / 10 * TAU, rr = i % 2 ? r : R; i ? shp.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : shp.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        const slab = new T.ExtrudeGeometry(shp, { depth: th * 2, bevelEnabled: true, bevelThickness: .012, bevelSize: .014, bevelSegments: 2, curveSegments: 1 }); slab.translate(0, 0, -th);
        const fr = starGeo(R * .94, r * .94, dz); { const P = fr.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i); P.setZ(i, z + Math.sign(z || 1) * (th + .012)); } fr.computeVertexNormals(); }
        st.add(tag(new T.Mesh(slab, sm)), tag(new T.Mesh(fr, sm)));   // (the facets are non-indexed: every facet is flat)
        st.children[0].userData.twinkle = .42;
        // the foot: a short gold collar that slips over the tip of the leader
        const foot = tag(mesh(new T.CylinderGeometry(.028, .04, .14, 12), std({ color: 0xd9a93c, metalness: .7, roughness: .3 }), 0, -R * .81 - .045, 0, { noCast: true })); st.add(foot);
        st.position.set(0, lead + R * .81 + .05, 0); st.children[0].castShadow = true;
        glow(decoG, 0, st.position.y, .05, 1.25, aur ? 0x7fffe0 : 0xffd27a, .55).userData.topper = 1;
        // (cabin2) the earned stars also shine: soft rays that turn very slowly behind them
        const ry = new T.Sprite(new T.SpriteMaterial({ map: RAYS, color: aur ? 0x9ffff0 : 0xffe2a0, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
        ry.position.set(0, st.position.y, -.02); ry.scale.setScalar(1.15); ry.userData.topper = 1; ry.userData.rays = 1; ry.raycast = () => {}; decoG.add(ry); glows.push(ry);
      } else if (tk === "top-finial") {
        const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new T.Vector2(.02 + .11 * Math.sin(t * PI) * (t < .5 ? 1.2 : .6) * (1 - t * .5), t * .56)); }
        const fm = tag(new T.Mesh(new T.LatheGeometry(pts, 20), std({ color: 0xf0c050, metalness: .8, roughness: .2, emissive: 0x6a4000, emissiveIntensity: .3 })));
        fm.position.y = lead - .1; decoG.add(fm); glow(decoG, 0, lead + .2, .05, .55, 0xffd27a, .35).userData.topper = 1;
      } else if (tk === "top-snake") {
        // the gold snake topper, modelled: the ornament snake made big and gold, coiled upright on a small gold foot
        const sg = new T.Group(); sg.rotation.y = faceRoom; sg.position.set(0, lead + .27, 0); decoG.add(tag(sg));
        const gm = std({ vertexColors: true, color: 0xf2c24e, metalness: .7, roughness: .26, emissive: 0x6a4300, emissiveIntensity: .35 });
        const sm = tag(new T.Mesh(snakeOrnGeo(), gm)); sm.scale.setScalar(3.2); sm.position.y = -.02; sg.add(sm);
        sg.add(tag(mesh(new T.CylinderGeometry(.026, .04, .14, 12), std({ color: 0xd9a93c, metalness: .7, roughness: .3 }), 0, -.24, 0, { noCast: true })));
        glow(decoG, 0, lead + .27, .05, .8, 0xffd27a, .4).userData.topper = 1;
      } else {
        const sp = tag(new T.Sprite(new T.SpriteMaterial({ map: ornTex(tk), transparent: true }))); sp.scale.set(.5, .5, .5); sp.position.set(0, lead + .24, 0); decoG.add(sp);
        glow(decoG, 0, lead + .24, .05, .8, 0xffd27a, .4).userData.topper = 1;
      }
    }
    // baubles: glossy glass balls in the chosen two colours
    // (v7.05) with no baubles chosen yet the tree still gets the room's own glass baubles (cranberry, gold and a winter
    // blue), so it is never bare; choosing "No baubles" (an empty list) still leaves them off
    const bcs = d.baubles == null ? ["#d3243a", "#f0b332", "#2f7fd6"] : d.baubles;
    if (bcs && bcs.length) {
      const g = new T.SphereGeometry(1, 20, 14), caps = new T.CylinderGeometry(.3, .3, .35, 10);
      const ms = bcs.map((c) => std({ color: col(c), roughness: d.frost ? .5 : .12, metalness: d.frost ? 0 : .45, envMapIntensity: 1.5 }));
      const capM = std({ color: 0xd8b25a, metalness: .8, roughness: .3 });
      const byM = ms.map(() => []), capL = [], thrL = [];
      for (let i = 0; i < 42; i++) {
        const s = pick((x) => x.f < .92 && x.tip, .24); if (!s) break;
        // each bauble hangs on a short gold thread just under a branch tip (v6.99: attached, not floating)
        // (P18 polish2: real bauble sizes - about 8 to 15 cm across, a few bigger low down - they were 17 to 25 cm)
        const r = lerp(.072, .05, s.f) * (i % 5 === 0 ? 1.25 : i % 3 === 0 ? .85 : 1), drop = .05 + (i % 3) * .015, y = s.p.y - drop - r;
        byM[i % ms.length].push({ x: s.p.x, y, z: s.p.z, s: r }); capL.push({ x: s.p.x, y: y + r * 1.02, z: s.p.z, s: r });
        thrL.push({ x: s.p.x, y: s.p.y - drop / 2 + .01, z: s.p.z, sx: 1, sz: 1, sy: drop + .02 });
      }
      byM.forEach((L, i) => { const im = inst(g, ms[i], L, { noReceive: true }); if (im) decoG.add(im); });
      const ci = inst(caps, capM, capL, { noCast: true }); if (ci) decoG.add(ci);
      const ti = inst(new T.CylinderGeometry(.003, .003, 1, 3), capM, thrL, { noCast: true, noReceive: true }); if (ti) decoG.add(ti);
    }
    // SnakeList's own snake ornaments: glossy coiled snakes in emerald, red and gold, striped like the logo's snake,
    // hung on the branch tips for everyone (v6.98; one instanced mesh, so one draw call for all of them)
    {
      const SL = [], cols = [0x1f9a5a, 0xc62b3b, 0xe2b13c, 0x1f9a5a, 0xe2b13c, 0xc62b3b];
      for (let i = 0; i < 12; i++) {
        const s = pick((x) => x.f < .86 && x.f > .04, .36); if (!s) break;
        const sc = lerp(.95, .75, s.f);   // (P18 polish2: about 15-19 cm across, was 23-31 cm)
        SL.push({ x: s.p.x * 1.05, y: s.p.y - .1 * sc, z: s.p.z * 1.05, ry: PI / 2 - s.a, rz: (i % 3 - 1) * .25, s: sc, c: cols[i % cols.length] });
      }
      const im = inst(snakeOrnGeo(), SNAKE_M, SL, { noReceive: true });
      // (v7.02) a close-up spot on the first one (for checking the look; not one of the page's views)
      if (SL[0]) { const L = SL[0], o = new T.Vector3(L.x, 0, L.z).normalize(), w = new T.Vector3(L.x + TREE.x, L.y, L.z + TREE.z); VIEWS.orn = { p: w.clone().addScaledVector(o, .5).add(new T.Vector3(0, .06, 0)).toArray(), t: w.toArray(), fov: 40 }; }
      if (im) { SL.forEach((L, i) => im.setColorAt(i, col(L.c))); decoG.add(im); }
    }
    // the ornaments you own (their own drawings, hung on the branch tips)
    (d.orns || []).forEach((k, i) => {
      const s = pick((x) => x.f < .85 && x.f > .05, .42); if (!s) return;
      const sp = new T.Sprite(new T.SpriteMaterial({ map: ornTex(k), transparent: true, alphaTest: .05 }));
      const sz = lerp(.27, .21, s.f); sp.scale   /* (P18 polish2: was .36-.28) */.set(sz, sz, sz); sp.center.set(.5, .92);
      sp.position.copy(s.p).multiplyScalar(1.03); sp.position.y = s.p.y + .02; decoG.add(sp);
      void i;
    });
    // ribbon: a gold garland spiralling down, or red velvet bows
    if (d.ribbon === "gold") {
      // (P18 cabinart) the garland follows the tree's own outline (it floated in a wide hoop outside the branches), weaving
      // a little in and out of the boughs, and is a finer cord
      const radY = (y) => { let m = 0; for (const sp of spots) if (Math.abs(sp.y - y) < .16) m = Math.max(m, Math.hypot(sp.p.x, sp.p.z)); return m || .3; };
      const pts = []; for (let i = 0; i <= 200; i++) { const t = i / 200, y = TREE.base + TREE.h - .55 - t * (TREE.h - .75), a = t * TAU * 3.4 + .8, R = radY(y) * (.8 + .05 * Math.sin(a * 4.3));   /* (P18 polish2: .93 -> .8, it lies in the boughs) */ pts.push(new T.Vector3(Math.cos(a) * R, y - Math.abs(Math.sin(a * 2)) * .04, Math.sin(a) * R)); }
      const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 480, .011, 6, false), std({ color: 0xffcf5a, metalness: .75, roughness: .28, emissive: 0x553300, emissiveIntensity: .3 }));
      decoG.add(tube);
    } else if (d.ribbon === "red") {
      const bm = std({ color: 0xc0202f, roughness: .45 });
      for (let i = 0; i < 9; i++) { const s = pick((x) => x.f < .9, .4); if (!s) break; const b = bow3d(bm, .16); b.position.copy(s.p).multiplyScalar(1.02); b.lookAt(s.p.clone().multiplyScalar(3).setY(s.p.y)); decoG.add(b); }
    }
    // a cranberry and gold bead garland (v6.99: smaller, gold instead of popcorn white) draped in swags round the tree (v6.98 v2; one draw call)
    {
      const rad = (y) => { let m = 0; for (const s of spots) if (Math.abs(s.y - y) < .2) m = Math.max(m, Math.hypot(s.p.x, s.p.z)); return m; };
      const BL = [];
      for (let r = 0; r < 5; r++) {
        const y0 = TREE.base + .62 + r * .5, R0 = rad(y0); if (!R0) continue;
        const swags = 6 - r, N = Math.round(R0 * 70);
        for (let i = 0; i < N; i++) { const t = i / N, a = t * TAU + r * .9, sag = Math.sin((t * swags % 1) * PI), R = R0 * (.8 + sag * .07) * (1 + .02 * r);   /* (P18 polish2: .9 -> .8) */ BL.push({ x: Math.cos(a) * R, y: y0 - sag * .2, z: Math.sin(a) * R, s: i % 3 ? .0145 : .02, red: i % 3 !== 0 }); }
      }
      const im = inst(BEAD_G, BEAD_M, BL, { noCast: true });
      if (im) { const cr = col(0x9e1b32), pc = col(0xe0b04e); BL.forEach((L, i) => im.setColorAt(i, L.red ? cr : pc)); decoG.add(im); }
    }
    // fairy lights: little glowing bulbs on the branch tips (one draw call for all their glows)
    const lc = (d.lights && d.lights.length ? d.lights : ["#ffe9a8"]).map(col);
    const P = [], C = [], PH = [], bulbGeo = new T.SphereGeometry(.019, 8, 6);
    const bm = lc.map((c) => new T.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.15), toneMapped: false, fog: false }));
    let n = 0; const bl = bm.map(() => []);
    for (const s of order) {
      if (used.some((u) => u.distanceTo(s.p) < .16)) continue;
      if (n > 150) break;
      const c = lc[n % lc.length], p = s.p.clone().multiplyScalar(1.01);
      P.push(p.x, p.y, p.z); C.push(c.r, c.g, c.b); PH.push(rnd());
      bl[n % bm.length].push({ x: p.x, y: p.y, z: p.z });
      n++;
    }
    bl.forEach((L, i) => { const im = inst(bulbGeo, bm[i], L, { noCast: true, noReceive: true }); if (im) decoG.add(im); });
    const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(P, 3)); pg.setAttribute("c", new T.Float32BufferAttribute(C, 3)); pg.setAttribute("ph", new T.Float32BufferAttribute(PH, 1));
    bulbPts = new T.Points(pg, bulbMat); bulbPts.renderOrder = 5; decoG.add(bulbPts);
    bulbMat.uniforms.tw.value = reduced() ? 0 : d.twinkle ? 1 : .32;   // (cabin2) every light set twinkles gently; gold / ice ones sparkle more
    { const tc = lc[0].clone().lerp(col(0xffc27a), .5); if (treeLight.userData.in) treeLight.userData.in.c = tc.getHex(); if (!OUT.visible) treeLight.color.copy(tc); }
    // stockings
    stockKind(d.stocking || "stock-plain");
    dirty = true;
  }
  /* ---------------- (v7.02) SnakeList's snakes: ONE proper snake model, used for the decor snake and the ornaments ----------------
     Eduardo (12 Dec): "the snake looks horrible ... an attractive, recognizable snake, not a toy worm". The old ones were a
     round tube with a ball stuck on the end. Now every snake is one continuous sweep along its pose: a tail that tapers
     to a point, a body with a rounded back and a flatter belly, a NECK that is narrower than the head, and a head shaped
     like a real one (after the Emerald Tree Boa, Corallus caninus, in species-photos/hero): widest at the angle of the
     jaws, flatter than the body, a rounded snout. The colours are painted per vertex (emerald back, white vertebral bars,
     yellow lips and belly), a fine overlapping-scale texture with its own bump sits on top, the eyes have a pale iris,
     a vertical slit pupil and a highlight, a dark mouth line runs from the snout to the jaw angle, two nostrils. */
  const sm3 = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  // the head's profile from the snout tip, in body radii (q): [q, width, height]
  const HEADK = [[0, 0, 0], [.35, .56, .42], [.9, .82, .58], [1.7, 1.05, .7], [2.55, 1.24, .8], [3.05, 1.16, .8], [3.8, .84, .74], [4.8, .86, .84], [6.2, 1, 1]];
  function headAt(q) {
    if (q >= 6.2) return [1, 1];
    if (q < .35) { const k = Math.sqrt(q / .35); return [.56 * k, .42 * k]; }   // a rounded snout, not a point
    for (let i = 1; i < HEADK.length; i++) if (q <= HEADK[i][0]) { const A = HEADK[i - 1], B = HEADK[i], u = sm3(A[0], B[0], q); return [lerp(A[1], B[1], u), lerp(A[2], B[2], u)]; }
    return [1, 1];
  }
  // the scales: rows of overlapping, rounded diamond scales, each a little lighter in the middle (grey, multiplied by the
  // painted colours) - and the same picture as a bump map, so the light catches the scale edges
  let SCALE_T = null;
  function scaleTex() {
    if (SCALE_T) return SCALE_T;
    const draw = (g, w, h) => {
      g.fillStyle = "#9c9c9c"; g.fillRect(0, 0, w, h);
      // shingles: rounded scales with their free edge towards the tail (v runs tail -> head, the canvas top is the head
      // side); each row is drawn after the one behind it, so a scale lies over the base of the one behind, as on a
      // real snake. Lit in the middle, a darker rim along the free edge - the scales read one by one.
      const cols = 6, cw = w / cols, rs = cw * .62, rows = Math.round(h / rs);
      for (let r = rows + 1; r >= -1; r--) for (let c = -1; c <= cols; c++) {
        const x = (c + (r % 2 ? .5 : 0)) * cw, y = r * (h / rows);
        const gr = g.createRadialGradient(x, y - rs * .35, 1, x, y - rs * .1, cw * .62);
        gr.addColorStop(0, "#ffffff"); gr.addColorStop(.55, "#ededed"); gr.addColorStop(.85, "#c2c2c2"); gr.addColorStop(1, "#8c8c8c");
        g.fillStyle = gr; g.beginPath(); g.moveTo(x - cw * .5, y - rs * 1.2); g.lineTo(x - cw * .5, y - rs * .05);
        g.bezierCurveTo(x - cw * .48, y + rs * .55, x + cw * .48, y + rs * .55, x + cw * .5, y - rs * .05); g.lineTo(x + cw * .5, y - rs * 1.2); g.closePath(); g.fill();
        g.strokeStyle = "rgba(70,70,70,.4)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - cw * .5, y - rs * .05);
        g.bezierCurveTo(x - cw * .48, y + rs * .55, x + cw * .48, y + rs * .55, x + cw * .5, y - rs * .05); g.stroke();
      }
    };
    const a = paint(256, 256, draw, { repeat: [1, 1] }), b = paint(256, 256, draw, { repeat: [1, 1], linear: true });
    SCALE_T = [a, b]; return SCALE_T;
  }
  // the sweep. pts: the spine; o: { rb, segs, rad, up, tail (length of the taper, in m), paint(c, u, th, q, side) }
  // returns { geo, at(q, th, k) -> point on the surface q body radii from the snout (k = radius factor), frame(q) }
  function snakeSweep(pts, o) {
    const curve = new T.CatmullRomCurve3(pts, false, "centripetal"), L = curve.getLength(), rb = o.rb, RS = o.rad;
    const upW = o.up || new T.Vector3(0, 1, 0);
    // samples: even along the body, four times denser over the head and neck
    const us = [], headLen = 7 * rb, step = L / o.segs;
    for (let s = 0; s < L - headLen; s += step) us.push(s / L);
    for (let s = L - headLen; s < L; s += step / 4) us.push(s / L);
    us.push(1);
    const P = [], N = [], B = [], Tn = [], W = [], H = [];
    const pnt = new T.Vector3(), tan = new T.Vector3(), nn = new T.Vector3(), prevN = new T.Vector3().copy(upW);
    us.forEach((u) => {
      curve.getPointAt(u, pnt); curve.getTangentAt(u, tan);
      nn.copy(upW).addScaledVector(tan, -upW.dot(tan));
      if (nn.lengthSq() < .02) nn.copy(prevN).addScaledVector(tan, -prevN.dot(tan));
      nn.normalize(); prevN.copy(nn);
      const q = (1 - u) * L / rb, hw = headAt(q), tk = Math.pow(clamp(u * L / o.tail, 0, 1), .62);
      P.push(pnt.clone()); Tn.push(tan.clone()); N.push(nn.clone()); B.push(new T.Vector3().crossVectors(tan, nn).normalize());
      const mid = 1 + (o.girth || 0) * Math.sin(clamp(u * 1.15, 0, 1) * PI);   // a little fuller mid-body
      W.push(hw[0] * Math.max(tk, .02) * mid); H.push(hw[1] * Math.max(tk, .02) * mid);
    });
    const n = us.length, pos = [], cl = [], uv = [], bw = [], idx = [], c = new T.Color();
    const shape = (th, w, h) => { const cs = Math.cos(th), sn = Math.sin(th);
      if (sn >= 0) return [cs * w, sn * h];
      return [Math.sign(cs) * Math.pow(Math.abs(cs), .82) * w, -Math.pow(-sn, .55) * h * .8]; };   // a flatter belly
    const circ = TAU * rb, around = o.around || 3;
    for (let i = 0; i < n; i++) {
      const q = (1 - us[i]) * L / rb;
      for (let j = 0; j <= RS; j++) {
        const th = j / RS * TAU, xy = shape(th, W[i] * rb, H[i] * rb);
        pos.push(P[i].x + B[i].x * xy[0] + N[i].x * xy[1], P[i].y + B[i].y * xy[0] + N[i].y * xy[1], P[i].z + B[i].z * xy[0] + N[i].z * xy[1]);
        o.paint(c, us[i], th, q, us[i] * L / rb); cl.push(c.r, c.g, c.b);
        uv.push(j / RS * around, us[i] * L / (circ / around));
        bw.push(o.bend ? sm3(o.bend[0], o.bend[1], q) : 0);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < RS; j++) { const a = i * (RS + 1) + j, b2 = a + RS + 1; idx.push(a, b2, a + 1, a + 1, b2, b2 + 1); }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(cl, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    if (o.bend) g.setAttribute("bw", new T.Float32BufferAttribute(bw, 1));
    g.setIndex(idx); g.computeVertexNormals();
    // close the seam (the first and last vertex of every ring are the same point: share their normal)
    const nm = g.attributes.normal, tv = new T.Vector3();
    for (let i = 0; i < n; i++) { const a = i * (RS + 1), b2 = a + RS; tv.set(nm.getX(a) + nm.getX(b2), nm.getY(a) + nm.getY(b2), nm.getZ(a) + nm.getZ(b2)).normalize(); nm.setXYZ(a, tv.x, tv.y, tv.z); nm.setXYZ(b2, tv.x, tv.y, tv.z); }
    // a point on the surface: q body radii back from the snout tip, at angle th round the body (0 = side, PI/2 = top)
    const iq = (q) => { let best = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.abs((1 - us[i]) * L / rb - q); if (d < bd) { bd = d; best = i; } } return best; };
    const at = (q, th, k) => { const i = iq(q), xy = shape(th, W[i] * rb * (k || 1), H[i] * rb * (k || 1)); return P[i].clone().addScaledVector(B[i], xy[0]).addScaledVector(N[i], xy[1]); };
    const frame = (q) => { const i = iq(q); return { p: P[i].clone(), t: Tn[i].clone(), n: N[i].clone(), b: B[i].clone(), w: W[i] * rb, h: H[i] * rb }; };
    return { geo: g, at, frame, len: L };
  }
  // the emerald boa's colours: emerald back, a row of white bars across the spine, yellow-green flanks, a pale yellow
  // belly; on the head yellow lips under the mouth line and a darker crown
  const SN_COL = { back: col(0x12904a), flank: col(0x46c35a), belly: col(0xf0de7a), bar: col(0xf8faee), crown: col(0x0d7038), lip: col(0xf2e47e) };   // (v7.05) livelier emerald
  function emeraldPaint(c, u, th, q, s) {
    const sn = Math.sin(th), cs = Math.cos(th);
    c.copy(SN_COL.flank).lerp(SN_COL.back, sm3(.15, .75, sn));
    c.lerp(SN_COL.belly, sm3(-.35, -.7, sn));
    if (q > 4.2) {
      // white bars across the back, slightly irregular (each one a little different), every ~3.4 body radii
      const ph = s / 3.8, k = ph - Math.floor(ph), id = Math.floor(ph), wob = .06 * Math.sin(id * 2.7);
      const e = Math.pow((k - .5 + wob) / .1, 2) + Math.pow(cs / (.5 + .12 * Math.sin(id * 1.9)), 2);   // an oval spot across the spine
      const bar = (1 - sm3(.55, 1.05, e)) * sm3(.35, .7, sn) * (id % 5 === 4 ? .5 : 1);
      c.lerp(SN_COL.bar, bar * sm3(4.2, 6, q));
    } else {
      // head: darker crown, yellow lips below the mouth line
      c.lerp(SN_COL.crown, sm3(.55, .95, sn) * .45);
      const mouth = -.2 - .12 * sm3(1, 2.8, q);
      c.lerp(SN_COL.lip, sm3(mouth - .02, mouth - .14, sn) * (1 - sm3(2.7, 3.6, q)));
    }
    // a soft darkening along the edge where the belly meets the floor (contact shade), very slight
    c.multiplyScalar(1 - .2 * sm3(-.85, -1, sn));
  }
  // the eye: pale silver-green iris, a vertical slit pupil, a thin dark rim and a bright highlight (painted where the
  // sphere's +Z points, u = .25, v = .5, so lookAt() aims the eye)
  let EYE_T = null;
  function eyeTex() {
    if (EYE_T) return EYE_T;
    EYE_T = paint(256, 128, (g, w, h) => {
      g.fillStyle = "#1a2a16"; g.fillRect(0, 0, w, h);
      const cx = w * .25, cy = h * .5, R = 34;
      g.save(); g.translate(cx, cy);
      g.fillStyle = radial(g, 0, 0, R, [[0, "#e9eccf"], [.55, "#c4cfa4"], [.85, "#8ea06a"], [1, "#2c3a22"]]); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
      for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; g.strokeStyle = i % 2 ? "rgba(120,110,40,.35)" : "rgba(255,255,230,.25)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); g.lineTo(Math.cos(a) * R * .9, Math.sin(a) * R * .9); g.stroke(); }
      g.fillStyle = "#050505"; g.beginPath(); g.ellipse(0, 0, 4.6, 27, 0, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(-11, -12, 6, 5, -.5, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(9, 11, 2.5, 0, TAU); g.fill();
      g.restore();
    });
    return EYE_T;
  }
  // the decor snake bends its neck: the body's vertices with a "bw" weight turn round a pivot (one small vertex-shader
  // addition, compiled up front with the rest); the eyes, mouth, tongue and hat ride on a group turned the same way
  const SNB = { piv: { value: new T.Vector3() }, yaw: { value: 0 }, lift: { value: 0 } };
  let SNAKE_BODY_M = null;
  function snakeBodyMat() {
    if (SNAKE_BODY_M) return SNAKE_BODY_M;
    const st = scaleTex();
    SNAKE_BODY_M = std({ vertexColors: true, map: st[0], bumpMap: st[1], bumpScale: .35, roughness: .3, envMapIntensity: 1.1 });
    SNAKE_BODY_M.onBeforeCompile = bendHook; return SNAKE_BODY_M;
  }
  const bendHook = (sh) => {
    rimHook(sh);
    sh.uniforms.sPiv = SNB.piv; sh.uniforms.sYaw = SNB.yaw; sh.uniforms.sLift = SNB.lift;
    sh.vertexShader = "attribute float bw; uniform vec3 sPiv; uniform float sYaw; uniform float sLift;\n" + sh.vertexShader
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n float sA = sYaw * bw; float sC = cos(sA), sS = sin(sA); objectNormal = vec3(sC * objectNormal.x + sS * objectNormal.z, objectNormal.y, -sS * objectNormal.x + sC * objectNormal.z);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n { vec3 d = transformed - sPiv; transformed = sPiv + vec3(sC * d.x + sS * d.z, d.y + sLift * bw, -sS * d.x + sC * d.z); }");
  };
  // one coiled snake ornament (about 20 cm across), v7.02: the same snake model as the decor snake - a body coiled flat
  // from the tapering tail in the middle out to the head, which rests on the outer turn looking forward, two glossy
  // eyes with a highlight, darker bands across the back, and a little gold hanging loop. The vertex colours carry the
  // bands, the instance colour the snake's colour (emerald, cranberry or gold).
  let SNAKE_G = null;
  const SNAKE_M = std({ vertexColors: true, roughness: .26, metalness: .25, envMapIntensity: 1.3 });
  function mergeGeos(list) {
    const P = [], N = [], C = [], U = [];
    list.forEach(([g, c]) => {
      const q = g.index ? g.toNonIndexed() : g, pa = q.attributes.position, na = q.attributes.normal, ca = q.attributes.color, ua = q.attributes.uv;
      for (let i = 0; i < pa.count; i++) {
        P.push(pa.getX(i), pa.getY(i), pa.getZ(i)); N.push(na.getX(i), na.getY(i), na.getZ(i));
        if (ca) C.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else C.push(c[0], c[1], c[2]);
        if (ua && ca) U.push(ua.getX(i), ua.getY(i)); else U.push(.5, .5);   // (scales on the snake's skin, plain elsewhere)
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2));
    return g;
  }
  function snakeOrnGeo() {
    if (SNAKE_G) return SNAKE_G;
    const rb = .0135, pts = [];
    // a flat spiral in the ornament's plane (x, y), facing +z; the head ends at the top right, looking out sideways
    for (let i = 0; i <= 26; i++) { const t = i / 26, a = -PI * .5 - t * TAU * 1.55, r = .012 + t * .056; pts.push(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, .004 * Math.sin(t * PI))); }
    const last = pts[pts.length - 1], dir = last.clone().sub(pts[pts.length - 2]).setZ(0).normalize();
    pts.push(last.clone().addScaledVector(dir, .03).add(new T.Vector3(0, 0, .008)), last.clone().addScaledVector(dir, .055).add(new T.Vector3(0, 0, .012)));
    const sw = snakeSweep(pts, { rb, segs: 46, rad: 8, tail: .06, up: new T.Vector3(0, 0, 1), around: 2,   // (v7.05: lighter - they are small)

      paint: (c, u, th, q, s) => { const band = q > 5 && (s / 2.6) % 1 < .32 ? .62 : 1; const v = band * (Math.sin(th) < -.3 ? .8 : 1); c.setRGB(v, v, v); } });
    const parts = [[sw.geo]];
    [1, -1].forEach((sd) => {
      const p = sw.at(1.4, sd > 0 ? .55 : PI - .55, .78);
      const e = new T.SphereGeometry(rb * .3, 8, 6); e.translate(p.x, p.y, p.z); parts.push([e, [.03, .03, .03]]);
      const f = sw.frame(1.4), hp = p.clone().addScaledVector(p.clone().sub(f.p).normalize(), rb * .22).addScaledVector(f.n, rb * .08);
      const h = new T.SphereGeometry(rb * .09, 5, 4); h.translate(hp.x, hp.y, hp.z); parts.push([h, [3, 3, 3]]);
    });
    const loop = new T.TorusGeometry(.012, .003, 5, 12); loop.translate(0, .078, 0); parts.push([loop, [1.6, 1.3, .6]]);
    SNAKE_G = mergeGeos(parts);
    return SNAKE_G;
  }
  // a full wreath: a dark ring covered in soft fir clumps with red berries
  var WG_ = null;
  function makeWG() { const g = new T.SphereGeometry(1, 7, 5); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i), k = 1 - .7 * Math.max(0, z); P.setX(i, P.getX(i) * k); P.setY(i, P.getY(i) * k); } g.computeVertexNormals(); g.translate(0, 0, .5); return g; }
  function wreath(R0, th) {
    const WG = WG_ || (WG_ = makeWG());
    const g = new T.Group();
    g.add(new T.Mesh(new T.TorusGeometry(R0, th * .7, 8, 28), std({ color: 0x1b4a2a, roughness: .9 })));
    const n = Math.round(R0 * 300), im = new T.InstancedMesh(WG, std({ color: 0xffffff, roughness: .75 }), n), m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), z = new T.Vector3(0, 0, 1);
    srand(Math.round(R0 * 1000));
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rnd() * .1, b = rnd() * TAU, cp = new T.Vector3(Math.cos(a) * R0, Math.sin(a) * R0, 0);
      const out = new T.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)).multiplyScalar(th * .6);
      const d = new T.Vector3(-Math.sin(a), Math.cos(a), 0).multiplyScalar(.8).add(out.clone().normalize()).normalize();
      q.setFromUnitVectors(z, d); const L = th * (.75 + rnd() * .35);
      m4.compose(cp.add(out), q, new T.Vector3(L * .32, L * .14, L)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(0x245f35).lerp(col(0x6cbc5a), rnd() * .8));
    }
    im.castShadow = true; g.add(im);
    const BL = []; for (let i = 0; i < Math.round(R0 * 30); i++) { const a = rnd() * TAU; BL.push({ x: Math.cos(a) * R0, y: Math.sin(a) * R0, z: th * .8, s: th * .28 }); }
    g.add(inst(BERRY_G, BERRY_M, BL, { noCast: true }));   // (one draw call for the berries, was one each)
    return g;
  }
  // (v6.99) a modelled ribbon bow: two loops and two tails cut in a V, made of a real flat ribbon (a thin strip with a
  // slight cup across its width, pinched where it meets the knot) - the old bow was two fat doughnuts and read as clay.
  // Built once at unit size and shared; "top" = lying on a present (loops up, tails along the lid towards the front),
  // otherwise turned to face forward (wreaths, the door, the Advent board: the tails hang down).
  function strip(P, segs, W, th, cup, notch) {
    // P(s) -> [point, widthDir, normalDir]; W(s) -> width. A closed flat ribbon cross-section (6 across, top + bottom).
    const pos = [], idx = [], K = 6, ring = K * 2;
    for (let j = 0; j <= segs; j++) {
      for (let r = 0; r < ring; r++) {
        const top = r < K, k = top ? r : ring - 1 - r, u = k / (K - 1);
        let s = j / segs; if (notch && j === segs) s = 1 - notch * (1 - Math.abs(2 * u - 1));
        const f = P(s), w = W(s), c = cup * (1 - Math.pow(2 * u - 1, 2)) * w;
        const p = f[0].clone().addScaledVector(f[1], (u - .5) * w).addScaledVector(f[2], (top ? th / 2 : -th / 2) + c);
        pos.push(p.x, p.y, p.z);
      }
    }
    for (let j = 0; j < segs; j++) for (let r = 0; r < ring; r++) { const a = j * ring + r, b = j * ring + (r + 1) % ring, c = a + ring, d = b + ring; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  let BOW_G = null;
  function bowGeo() {
    if (BOW_G) return BOW_G;
    const up = new T.Vector3(0, 1, 0), parts = [], W = .26, th = .025;
    [-1, 1].forEach((sd) => {
      // a loop: an ellipse through the knot, tilted up ~38 degrees and splayed a little back
      const d = new T.Vector3(sd, 0, -.28).normalize(), al = .66, L = .78, H = .44;
      const m = d.clone().multiplyScalar(Math.cos(al)).addScaledVector(up, Math.sin(al)), q = d.clone().multiplyScalar(-Math.sin(al)).addScaledVector(up, Math.cos(al));
      const wv = new T.Vector3().crossVectors(m, q).normalize();
      const lp = (s) => { const th2 = s * TAU; return m.clone().multiplyScalar(L * .5 * (1 - Math.cos(th2))).addScaledVector(q, H * .5 * Math.sin(th2) * sd).add(new T.Vector3(0, .1, 0)); };
      parts.push(strip((s) => { const p = lp(s), tg = lp(Math.min(1, s + .01)).sub(lp(Math.max(0, s - .01))).normalize(); return [p, wv, new T.Vector3().crossVectors(tg, wv).normalize()]; }, 36,
        (s) => W * (.42 + .58 * Math.pow(Math.sin(PI * s), .5)), th, .08));
      // a tail: along the lid towards the front, lifting a little, ending in a V-notch
      const td = new T.Vector3(sd * .5, 0, 1).normalize(), tw = new T.Vector3().crossVectors(up, td).normalize(), Lt = .72;
      const tp = (s) => td.clone().multiplyScalar(s * Lt).add(new T.Vector3(0, .04 + .05 * Math.sin(PI * s * .8), 0));
      parts.push(strip((s) => [tp(s), tw, up.clone()], 10, (s) => W * (.7 + .3 * Math.min(1, s * 3)), th, .05, .14));
    });
    const knot = rbox(W * 1.15, W * .8, W * 1.05, W * .3, 4); knot.translate(0, W * .42, 0);
    BOW_G = mergeIndexed(parts.concat([knot]));
    return BOW_G;
  }
  function bow3d(m, s, top) {
    const g = new T.Group(), b = new T.Mesh(bowGeo(), m);
    b.scale.setScalar(s); b.castShadow = true; b.receiveShadow = true;
    if (!top) { b.rotation.x = PI / 2 - .25; b.position.y = -s * .1; }
    g.add(b); return g;
  }

  /* ---------------- the fireplace: chunky stones, a wooden mantel, logs and stylized flames ---------------- */
  const FIRE = { x: 2.35, z: -RD + .02, w: 2.5 };
  const fire = new T.Group(); fire.position.set(FIRE.x, 0, FIRE.z); ROOM.add(fire);
  const flames = [];
  let fireLight = null, emberM = null, firePool = null, sparks = null;
  const FIRE_P18 = { charM: null }, FIRE_I = 16;
  const P18T = [];   // (P18 cabinart) per-frame art animations: f(t seconds, reduced motion, dt ms)
  P18T.push((t, rm) => { if (FIRE_P18.charM) FIRE_P18.charM.emissiveIntensity = rm ? 1 : .95 + .2 * Math.sin(t * 2.1) + .12 * Math.sin(t * 5.3 + 1); });   // (P18 cabinart: the logs' glowing cracks breathe with the fire)
  (function buildFire() {
    // (v6.99) cut fieldstone instead of pillowy round stones: chunky blocks with small bevelled edges, a little
    // irregular, in warm greys and sandstone, set in dark mortar; a dark oak mantel beam on corbels; a sooty brick
    // firebox lit from below; flagstone hearth; layered noise flames, glowing embers and rising sparks.
    const stoneM = std({ map: STONE, roughness: .88, bumpMap: STONE_B, bumpScale: .9 });
    const sg = boxUV(rbox(2, 2, 2, .3, 3), .45);
    { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .07 * Math.sin(x * 3.1 + y * 1.7) * Math.cos(y * 2.3 - z) + (z > .5 ? -.05 * (x * x) : 0); p.setXYZ(i, x * k, y * (1 + .05 * Math.sin(x * 4.3)), z * k); } sg.computeVertexNormals(); }
    const STONES = [];
    const W = FIRE.w, H = 5.9, open = { w: 1.22, h: 1.02 };
    srand(29);
    // the chimney breast: courses of stones of different lengths, leaving the firebox opening
    for (let y = .18, row = 0; y < H; row++) {
      const sh = .19 + rnd() * .09, ww = y > 1.82 ? W * .82 : W;
      let x = -ww / 2 + (row % 2 ? .12 : 0) - .02;
      while (x < ww / 2 - .04) {
        let sw = .24 + rnd() * .26; if (x + sw > ww / 2) sw = ww / 2 - x; const cx = x + sw / 2;
        if (sw > .08 && !(y < open.h + .32 && Math.abs(cx) < open.w / 2 + .12)) STONES.push([cx, y + sh / 2, .22 + rnd() * .03, sw / 2 - .006, sh / 2 - .006, .085 + rnd() * .025]);
        x += sw;
      }
      y += sh;
    }
    // a long stone lintel over the opening (with a slightly taller keystone in the middle)
    STONES.push([0, open.h + .13, .25, open.w / 2 + .2, .12, .1, 0], [0, open.h + .16, .27, .14, .15, .1, 0]);
    // the jambs either side of the opening
    for (let y = .18; y < open.h; y += .27) [-1, 1].forEach((sd) => STONES.push([sd * (open.w / 2 + .1), y + .12, .24, .1, .12, .1]));
    const im = new T.InstancedMesh(sg, stoneM, STONES.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
    const tones = [0xa19688, 0x928a80, 0xb3a28a, 0x857d76, 0xbba68a, 0x9a928c, 0x8f8274];   // (v7.05) warm river stone and sandstone, lighter   // (v7.02) a touch cooler: grey, slate and a few sandstones
    STONES.forEach((s, i) => {
      q.setFromEuler(new T.Euler(0, rnd() < .5 ? 0 : PI, (s[6] || 0) + (rnd() < .5 ? 0 : PI) + (rnd() - .5) * .08));
      m4.compose(new T.Vector3(s[0], s[1], s[2]), q, new T.Vector3(s[3], s[4], s[5])); im.setMatrixAt(i, m4);
      im.setColorAt(i, c.set(tones[Math.floor(rnd() * tones.length)]).multiplyScalar(.92 + rnd() * .16));
    });
    im.castShadow = true; im.receiveShadow = true; fire.add(im); pickable(im, "fire", "fire");
    // the mortar behind the stones
    const mortM = std({ color: 0x5a4a3c, roughness: 1 });
    // (P18 cabinart) the mortar slab behind the stones now has the firebox opening cut out of it: before, its front face
    // stood INSIDE the opening (z .2) and was all you saw there - a flat orange wall lit by the fire, with no firebox behind
    { const sw = (W - .02 - open.w) / 2, oh = open.h + .22;
      [-1, 1].forEach((sd) => fire.add(mesh(new T.BoxGeometry(sw, oh, .3), mortM, sd * (open.w / 2 + sw / 2), oh / 2, .05)));
      fire.add(mesh(new T.BoxGeometry(W - .02, 3.7 - oh, .3), mortM, 0, oh + (3.7 - oh) / 2, .05)); }
    const back2 = mesh(new T.BoxGeometry(W * .82, 2.6, .3), mortM, 0, 3.7 + 1.3, .05); fire.add(back2);
    // the firebox: sooty brick, glowing warm from the fire at the bottom (an emissive gradient, no extra light)
    const brick = std({ map: BRICK, color: 0x231a16, emissive: 0xff5a1a, emissiveMap: FIREGLOW, emissiveIntensity: .42, roughness: 1, envMapIntensity: .1 });   // (P18 cabinart: sooty, so the flames read against it - it was lit to a flat yellow)   // (v7.05) a darker firebox: the flames stand out against it
    const soot = std({ color: 0x0c0705, roughness: 1, envMapIntensity: .2 });
    const box = new T.Mesh(new T.BoxGeometry(open.w, open.h + .2, .27),   // (P18 cabinart: was .62 deep - its back was buried inside the log wall)
      [brick, brick, soot, std({ color: 0x2a1610, emissive: 0xff5a1a, emissiveIntensity: .35 }), soot, brick].map((x) => { x.side = T.BackSide; return x; }));
    box.position.set(0, (open.h + .2) / 2 + .02, .235); fire.add(box);
    // flagstone hearth
    const flagM = std({ map: STONE, bumpMap: STONE_B, bumpScale: .6, color: 0x55504c, roughness: .85 });   // (P18 cabinart: darker slate hearth)
    [[-.82, .9], [.08, .95], [.98, .85]].forEach((f, i) => fire.add(mesh(boxUV(rbox(f[1], .14, .92, .03, 3), .9), flagM, f[0], .07, .56 + (i % 2) * .01)));
    // the mantel: a thick dark oak beam on two corbels
    const oak = std({ map: BEAM, roughness: .62 });
    const mantel = mesh(boxUV(rbox(W + .5, .24, .5, .035, 3), 1.2), oak, 0, 1.74, .38); fire.add(mantel); pickable(mantel, "fire", "fire");
    [-1, 1].forEach((sd) => fire.add(mesh(boxUV(rbox(.16, .3, .3, .03, 3), 1.2), oak, sd * (W / 2 - .05), 1.48, .34)));
    // logs in the grate on a little iron fire-dog
    // ===== P18 cabinart: the logs are charred, with glowing cracks on their undersides; a bed of ash and embers =====
    const grate = new T.Group(); grate.position.z = .12; fire.add(grate);   // (the firebox's back is now just in front of the log wall)
    // cracks: short random-walk lines mostly along the grain with cross checks (the same cracks in both pictures)
    const CRK = []; srand(71);
    for (let i = 0; i < 70; i++) { let x = rnd() * 128, y = rnd() * 256; const along = rnd() < .65, pts = [[x, y]]; for (let k = 0; k < 4 + rnd() * 5; k++) { if (along) { y += 6 + rnd() * 8; x += (rnd() - .5) * 5; } else { x += 4 + rnd() * 6; y += (rnd() - .5) * 5; } pts.push([x, y]); } CRK.push(pts); }
    const charPaint = (glowing) => (g, w, h) => {
      g.fillStyle = glowing ? "#000" : "#231b17"; g.fillRect(0, 0, w, h); srand(72);
      if (!glowing) { for (let i = 0; i < 1400; i++) { g.fillStyle = "rgba(" + (rnd() < .45 ? "92,80,72" : "6,4,3") + "," + (rnd() * .35) + ")"; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 1 + rnd() * 3); } }
      CRK.forEach((c) => { const u = c[0][0] / w, low = Math.max(0, -Math.sin(u * TAU));   // (u runs round the log: the underside, facing the embers, glows)
        if (glowing) { if (low < .15) return; g.strokeStyle = "rgba(255," + Math.round(90 + 90 * low) + ",25," + (low * low) + ")"; g.lineWidth = 1 + low * 1.6; }
        else { g.strokeStyle = "rgba(4,3,2,.95)"; g.lineWidth = 1.8; }
        g.beginPath(); c.forEach((q, k) => k ? g.lineTo(q[0], q[1] % h) : g.moveTo(q[0], q[1] % h)); g.stroke(); });
      if (glowing) { const gr = g.createLinearGradient(0, 0, w, 0); [0, .5, .75, 1].forEach((k) => gr.addColorStop(k, k === .75 ? "rgba(255,90,20,.35)" : "rgba(0,0,0,0)")); g.fillStyle = gr; g.globalCompositeOperation = "lighter"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
    };
    const CHAR = paint(128, 256, charPaint(false), { repeat: [1, 1] }), CHAR_E = paint(128, 256, charPaint(true), { repeat: [1, 1] });
    const charM = std({ map: CHAR, emissive: 0xffffff, emissiveMap: CHAR_E, emissiveIntensity: 1, roughness: .95 });
    const endM = std({ color: 0x1c1512, emissive: 0xff6a20, emissiveIntensity: .35, roughness: 1 });
    FIRE_P18.charM = charM;
    // two logs on the fire-dogs, one laid across them, a split piece leaning in front (sizes of real firewood)
    [[-.02, .16, .62, .085, .12, 0], [.03, .15, .58, .078, -.1, .17], [0, .29, .56, .07, .32, .08], [.14, .12, .34, .055, -.55, .32]].forEach((L) => {
      const lg = new T.Mesh(new T.CylinderGeometry(L[3], L[3] * 1.06, L[2], 14), [charM, endM, endM]); lg.rotation.z = PI / 2; lg.rotation.y = L[4]; lg.position.set(L[0], L[1], L[5]); grate.add(lg);
    });
    const iron = std({ color: 0x1c1816, roughness: .5, metalness: .6 });
    [-.34, .34].forEach((x) => { grate.add(mesh(new T.BoxGeometry(.035, .035, .5), iron, x, .06, .12)); grate.add(mesh(new T.CylinderGeometry(.018, .022, .26, 8), iron, x, .16, .36)); grate.add(mesh(new T.SphereGeometry(.03, 10, 8), iron, x, .3, .36)); });
    bake(grate);
    emberM = new T.MeshBasicMaterial({ map: EMBERS, color: 0xffffff, toneMapped: false });
    const emb = new T.Mesh(new T.CircleGeometry(.42, 24), emberM); emb.rotation.x = -PI / 2; emb.scale.set(1.1, .62, 1); emb.position.set(0, .03, .26); fire.add(emb);
    // grey ash round the ember bed
    { const ash = paint(128, 128, (g, w, h) => { g.fillStyle = radial(g, 64, 64, 64, [[0, "rgba(120,110,104,0)"], [.45, "rgba(120,110,104,.85)"], [.8, "rgba(90,84,80,.7)"], [1, "rgba(60,56,54,0)"]]); g.fillRect(0, 0, w, h); srand(73); for (let i = 0; i < 400; i++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "190,184,176" : "40,36,34") + "," + (rnd() * .5) + ")"; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } });
      const am = new T.Mesh(new T.CircleGeometry(.6, 24), new T.MeshStandardMaterial({ map: ash, transparent: true, depthWrite: false, roughness: 1 })); am.rotation.x = -PI / 2; am.scale.set(1, .5, 1); am.position.set(0, .022, .25); fire.add(am); }
    // ===== /P18 cabinart =====
    // the flames: layered sheets with drifting noise - dark red edges, orange, gold, a pale core; tongues break off at
    // the top and the whole fire sways and licks (no flat triangles)
    const fmat = (seed, s, hot) => new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, seed: { value: seed }, k: { value: s }, hot: { value: hot } },
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      // (P18 cabinart) natural flames: teardrop tongues that narrow and tear apart as they rise, a white-gold core,
      // orange body, deep red edges, a faint blue at the root; added to the picture (additive), so the fire glows
      fragmentShader: "varying vec2 vUv; uniform float t; uniform float seed; uniform float k; uniform float hot;" +
        "float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }" +
        "float nz(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h1(i),h1(i+vec2(1.0,0.0)),f.x), mix(h1(i+vec2(0.0,1.0)),h1(i+vec2(1.0,1.0)),f.x), f.y); }" +
        "float fbm(vec2 p){ return nz(p)*.55 + nz(p*2.07+1.7)*.3 + nz(p*4.13+3.1)*.15; }" +
        "void main(){ float y=vUv.y; float tt=t*k;" +
        " float n1=fbm(vec2(vUv.x*2.6+seed, y*2.0-tt*2.1));" +
        " float n2=fbm(vec2(vUv.x*5.5-seed*1.3, y*3.6-tt*3.3));" +
        " float x=vUv.x-.5+(n1-.5)*.36*y+sin(tt*1.4+seed)*.035*y*y;" +
        " float w=.34*pow(max(0.0,1.0-y),.75)*smoothstep(0.0,.1,y+.02);" +
        " float body=1.0-smoothstep(w*.2,w,abs(x));" +
        " float tear=smoothstep(.22,.58,n2+(1.0-y)*.8-.38);" +
        " float a=body*tear*smoothstep(1.0,.5,y); if(a<.015) discard;" +
        " float heat=a*(1.0-y*.85)*hot;" +
        " vec3 c=vec3(.5,.07,.02);" +
        " c=mix(c,vec3(1.0,.34,.05),smoothstep(.12,.45,heat)); c=mix(c,vec3(1.0,.66,.2),smoothstep(.38,.72,heat)); c=mix(c,vec3(1.0,.92,.72),smoothstep(.7,.95,heat));" +
        " c=mix(c,vec3(.3,.4,1.0),smoothstep(.1,0.0,y)*body*.45);" +
        " gl_FragColor=vec4(c*a*1.35,a); }",
      blending: T.AdditiveBlending,
      transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false
    });
    // [x, width, height, seed, depth offset, heat]  (back sheets are taller and redder, front ones smaller and hotter)
    [[-.24, .5, .68, 1, .08, .6], [.22, .48, .64, 2.3, .08, .6], [-.04, .58, .84, 4.1, .12, .8], [.08, .46, .72, 9.7, .14, .9], [-.16, .4, .54, 5.3, .2, 1], [.15, .38, .5, 6.9, .2, 1], [0, .34, .42, 8.2, .26, 1.2], [-.28, .24, .3, 3.3, .26, 1.1], [.3, .22, .28, 7.7, .25, 1.1]].forEach((F, i) => {   // (P18 cabinart: nine smaller tongues over the logs)
      const q2 = new T.Mesh(new T.PlaneGeometry(F[1], F[2]), fmat(F[3], .85 + i * .09, F[5]));
      q2.geometry.translate(0, F[2] / 2, 0); q2.position.set(F[0], .14, F[4] + .12); q2.userData.h = F[2]; q2.renderOrder = 3 + i; fire.add(q2); flames.push(q2);
    });
    glow(fire, 0, .42, .45, 1.3, 0xff8a3a, .32);   // (P18 cabinart: a smaller, softer glow - the big one washed the opening out to flat yellow)
    glow(fire, 0, .5, .75, 4.4, 0xff7a2a, .14);   // (v7.05) a stronger soft bloom round the opening   // a wide soft halo round the opening (a cheap bloom)
    // sparks rising from the fire (one points draw; they drift, cool and fade)
    sparks = (() => {
      const P = [], PH = []; srand(61); for (let i = 0; i < 44; i++) { P.push((rnd() - .5) * .6, 0, .3 + (rnd() - .5) * .16); PH.push(rnd()); }   // (P18 cabinart: more, finer embers)
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("ph", new T.Float32BufferAttribute(PH, 1));
      const m = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, map: { value: GLOW }, px: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: "attribute float ph; uniform float t; uniform float px; varying float va; void main(){ vec3 p=position; float k=fract(t*(.22+.14*fract(ph*7.3))+ph); p.y=.25+k*1.1; p.x+=sin(t*2.0+ph*30.0)*.1*k; p.z+=k*k*.12*sin(ph*21.0); p.x*=1.0-k*.4; va=(1.0-k)*smoothstep(0.0,.1,k)*(.6+.4*sin(t*9.0+ph*40.0)); vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=px*(3.5+3.0*fract(ph*13.1))/-mv.z; gl_Position=projectionMatrix*mv; }",
        fragmentShader: "uniform sampler2D map; varying float va; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vec3(1.0,.62,.22)*a*va, a*va); }" });
      const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 9; fire.add(pts); return pts;
    })();
    // the firelight's warm pool on the floor and hearth in front of the fire (additive, no extra light)
    const pool = blot(ROOM, FIRE.x, FIRE.z + 1.45, 3.6, 2.6, 0);
    pool.material = new T.MeshBasicMaterial({ map: GLOW, color: 0xff9a4a, transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); firePool = pool;
    fireLight = new T.PointLight(0xff9a4c, FIRE_I, 10, 1.25);   // (P18 cabinart: 16 with a softer fall-off - the same light across the room, less burn-out by the hearth)
    fireLight.position.set(0, .78, 1.45); fire.add(fireLight);   // (P18 cabinart: further out - from 0.9 m it burned the firebox, the logs and the hearth to flat orange)
    // a basket of firewood beside the hearth
    const bas = mesh(new T.CylinderGeometry(.34, .28, .42, 18, 1, true), std({ map: KNIT, color: 0xc69a5e, roughness: 1, side: T.DoubleSide }), W / 2 + .45, .21, .55); fire.add(bas);
    const wood = new T.Group(); fire.add(wood);
    for (let i = 0; i < 5; i++) { const lg = new T.Mesh(new T.CylinderGeometry(.07, .07, .62, 10), [barkMat, ringMat, ringMat]); lg.rotation.z = PI / 2 + (i - 2) * .08; lg.rotation.y = .3 + i * .1; lg.position.set(W / 2 + .45 + (i % 2 ? .06 : -.06), .42 + (i > 2 ? .1 : 0), .55 + (i - 2) * .08); wood.add(lg); }
    bake(wood);   // (5 logs x 3 materials = 15 draws -> 2)
    blot(ROOM, FIRE.x + W / 2 + .45, FIRE.z + .55, 1, 1, .6);
  })();

  /* ---------------- the mantel: garland with lights, stockings, a candle, the SnakeList picture ---------------- */
  const stockG = new T.Group(); fire.add(stockG);
  const STOCK_TEX = {};
  function stockTex(kind) {
    if (STOCK_TEX[kind]) return STOCK_TEX[kind];
    return (STOCK_TEX[kind] = paint(256, 256, (g, w, h) => {
      // (v6.99) knitted: a fine stitch texture under every pattern, in the room's palette
      const stitch = (c1) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.fillStyle = "rgba(255,255,255,.07)"; g.beginPath(); g.ellipse(x + 2, y + 4, 2.2, 3.6, .5, 0, TAU); g.ellipse(x + 6, y + 4, 2.2, 3.6, -.5, 0, TAU); g.fill(); g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(x + 3.6, y, .8, 8); } };
      if (kind === "stock-knit") { stitch("#8f1d30");
        g.fillStyle = "#efe2c6"; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 120); g.lineTo(x + 16, 104); g.lineTo(x + 32, 120); g.lineTo(x + 16, 136); g.fill(); }
        g.fillStyle = "#1f5a3d"; g.fillRect(0, 92, w, 6); g.fillRect(0, 142, w, 6); }
      else if (kind === "stock-flake") { stitch("#1c2f55"); g.strokeStyle = "#eef2f8"; g.lineWidth = 3; for (let i = 0; i < 7; i++) { const x = 30 + (i * 73) % 220, y = 30 + (i * 59) % 210; for (let a = 0; a < 6; a++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a * PI / 3) * 13, y + Math.sin(a * PI / 3) * 13); g.stroke(); } } }
      else { stitch("#9a1f32");
        g.fillStyle = "#1f5a3d"; for (let y = 40; y < h; y += 64) g.fillRect(0, y, w, 10); g.fillStyle = "#e0b04e"; for (let y = 40; y < h; y += 64) for (let x = 6; x < w; x += 22) g.fillRect(x, y + 3, 8, 4); }
      // a cream knitted heel and toe (v6.98 v2), stitched round the edge
      const patch = (x, y, rx, ry) => { g.fillStyle = "#f4ead6"; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); g.strokeStyle = "rgba(120,60,40,.45)"; g.setLineDash([6, 5]); g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, rx - 7, ry - 7, 0, 0, TAU); g.stroke(); g.setLineDash([]); };
      patch(270, 245, 80, 50); patch(70, 250, 55, 45);
    }));
  }
  const stockMeshes = [];
  (function buildStockings() {
    // (v7.02) a soft, round knitted stocking (a leg, a heel and a foot, slightly flattened) instead of a flat
    // cookie-cutter shape with bevelled edges
    const leg = new T.CylinderGeometry(.148, .138, .48, 24, 8, true); leg.translate(0, -.24, 0);
    const heel = new T.SphereGeometry(.139, 24, 14); heel.translate(0, -.48, 0);
    const foot = new T.CapsuleGeometry(.12, .2, 8, 24); foot.rotateZ(PI / 2); foot.translate(.14, -.56, 0);
    const geo = mergeIndexed([leg, heel, foot]); geo.scale(1, 1, .56); geo.translate(0, 0, .04);
    // uvs from x/y so the knit pattern lies flat on the front (heel and toe patches where they were)
    const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 1.4 + .5, p.getY(i) * 1.4 + 1);
    // a name stitched on each fluffy cuff (three snake-pet names, just for fun)
    const NAMES = ["Noodle", "Hiss", "Ziggy"];
    const cuffTex = (nm) => paint(256, 96, (g, w, h) => {
      g.fillStyle = "#fbf5ea"; g.fillRect(0, 0, w, h); srand(nm.length * 7);
      for (let i = 0; i < 300; i++) { g.fillStyle = "rgba(200,180,150," + (rnd() * .25) + ")"; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 3, 0, TAU); g.fill(); }
      g.font = "700 54px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 5; g.strokeStyle = "rgba(255,255,255,.9)"; g.strokeText(nm, w / 2, h / 2 + 3); g.fillStyle = "#a81f30"; g.fillText(nm, w / 2, h / 2 + 3);
    });
    [-.75, 0, .75].forEach((x, i) => {
      const cuffM = std({ map: cuffTex(NAMES[i]), roughness: 1 });
      const g = new T.Group(); g.position.set(x, 1.6, .62); g.rotation.z = (i - 1) * .04;
      const s = new T.Mesh(geo, std({ map: stockTex("stock-plain"), roughness: .9 })); s.castShadow = true; g.add(s); stockMeshes.push(s);
      const cuff = new T.Mesh(rbox(.36, .14, .2, .06, 6), cuffM); cuff.position.set(0, -.04, .075); cuff.castShadow = true; g.add(cuff);
      if (i === 1) {   // (v7.02) SnakeList's emerald snake winding down the middle one - the same snake model as the rest
        const pts = []; for (let k = 0; k <= 24; k++) { const t = 1 - k / 24; pts.push(new T.Vector3(Math.sin(t * PI * 2.1 + .3) * .06, -.15 - t * .36, .128)); }
        const sw = snakeSweep(pts, { rb: .016, segs: 60, rad: 10, tail: .12, up: new T.Vector3(0, 0, 1), paint: emeraldPaint });
        const parts = [[sw.geo]];
        [1, -1].forEach((sd) => { const q = sw.at(1.35, sd > 0 ? .55 : PI - .55, .8); const e = new T.SphereGeometry(.016 * .3, 8, 6); e.translate(q.x, q.y, q.z); parts.push([e, [.03, .03, .03]]); });
        g.add(new T.Mesh(mergeGeos(parts), snakeBodyMat()));   // (the decor snake's own material: no extra shader to compile)
      }
      const hook = new T.Mesh(new T.TorusGeometry(.03, .008, 6, 12), std({ color: 0xd8b25a, metalness: .8, roughness: .3 })); hook.position.set(0, .06, .02); g.add(hook);
      stockG.add(g); pickable(g, "stockings", "stockings"); g.traverse((o) => { if (o.isMesh) o.userData.pick = ["stockings", "stockings"]; });
    });
  })();
  function stockKind(k) { stockMeshes.forEach((m) => { m.material.map = stockTex(k); m.material.needsUpdate = true; }); }
  // the mantel garland: soft fir rope with warm bulbs, a few red berries and pine cones
  (function garland() {
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new T.Vector3(-FIRE.w / 2 - .15 + t * (FIRE.w + .3), 1.86 - Math.sin(t * PI * 3) * .02 - (t < .1 || t > .9 ? (Math.abs(t - .5) - .4) * 2.2 : 0), .58)); }
    const curve = new T.CatmullRomCurve3(pts);
    // (v7.02) a fuller rope of slimmer fir sprigs in deeper, varied greens (was fewer, fat five-sided spikes)
    const tg = new T.ConeGeometry(.026, .17, 6); tg.scale(1, .55, 1); tg.rotateX(PI / 2);
    const im = new T.InstancedMesh(tg, std({ color: 0xffffff, roughness: .8 }), 460), m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
    srand(5);
    for (let i = 0; i < 460; i++) { const p = curve.getPoint(i / 459); const d = new T.Vector3(rnd() - .5, rnd() - .4, rnd() - .3).normalize(); q.setFromUnitVectors(new T.Vector3(0, 0, 1), d); m4.compose(p.clone().addScaledVector(d, .04), q, new T.Vector3(1, 1, 1).multiplyScalar(.7 + rnd() * .6)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(0x173f26).lerp(col(0x4f9a4a), Math.pow(rnd(), 1.4))); }
    im.castShadow = true; fire.add(im);
    const bm = new T.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false }), rm = std({ color: 0xd0202c, roughness: .3 });
    const GB = [], GR = [];
    for (let i = 0; i < 9; i++) { const p = curve.getPoint((i + .5) / 9).add(new T.Vector3(0, -.05, .07)); GB.push({ x: p.x, y: p.y, z: p.z, s: .035 }); glow(fire, p.x, p.y, p.z + .02, .32, 0xffcf80, .5); }
    for (let i = 0; i < 14; i++) { const p = curve.getPoint(rnd()).add(new T.Vector3(rnd() * .06, .02, .08)); GR.push({ x: p.x, y: p.y, z: p.z, s: .028 }); }
    fire.add(inst(BERRY_G, bm, GB, { noCast: true, noReceive: true }), inst(BERRY_G, rm, GR, { noCast: true }));   // (23 draws -> 2)
    // two candles in brass holders, and SnakeList's picture in a frame between them
    // (cabin2) a cluster of three church candles at each end (different heights, cream and cranberry wax, a soft warm
    // glow on each flame); baked: two clusters are a handful of draws
    const cnd = new T.Group(); fire.add(cnd);
    const brassM = std({ color: 0xd8b25a, metalness: .7, roughness: .3 }), waxM = std({ color: 0xf5ead6, roughness: .6, emissive: 0x6a3410, emissiveIntensity: .25 }), waxR = std({ color: 0xb02a36, roughness: .55, emissive: 0x401008, emissiveIntensity: .2 });
    const flM = new T.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false });
    [-1.02, 1.02].forEach((x, side) => [[-.11, .02, .2, .05], [0, -.03, .32, .058], [.11, .04, .15, .045]].forEach((c, i) => {
      const cx = x + c[0] * (side ? -1 : 1), cz = .3 + c[1], hh = c[2];
      cnd.add(mesh(new T.CylinderGeometry(c[3] + .02, c[3] + .03, .03, 14), brassM, cx, 1.875, cz));
      cnd.add(mesh(new T.CylinderGeometry(c[3], c[3], hh, 16), i === 1 ? waxR : waxM, cx, 1.89 + hh / 2, cz));
      const fl = new T.Mesh(new T.SphereGeometry(.02, 8, 6), flM); fl.scale.y = 1.9; fl.position.set(cx, 1.89 + hh + .035, cz); cnd.add(fl);
      glow(fire, cx, 1.89 + hh + .04, cz + .02, .42, 0xffb84a, .55);
    }));
    bake(cnd);
    const frame = mesh(rbox(.84, .68, .07, .03, 4), std({ color: 0xc89a48, roughness: .35, metalness: .6 }), 0, 2.48, .45); fire.add(frame);
    const pic = new T.Mesh(new T.PlaneGeometry(.68, .52), std({ color: 0xffffff, roughness: .7 })); pic.position.set(0, 2.48, .49); fire.add(pic);
    pic.material.map = paint(512, 400, (g, w, h) => { g.fillStyle = "#f3ead8"; g.fillRect(0, 0, w, h); g.fillStyle = "#1d5c3a"; g.font = "600 46px Georgia, serif"; g.textAlign = "center"; g.fillText("SnakeList", w / 2, h - 40); });
    if (O.logo) { const img = new Image(); img.onload = () => { const t = pic.material.map; if (!t || !t.image) return; const g = t.image.getContext("2d"); g.drawImage(img, 512 / 2 - 130, 30, 260, 260); t.needsUpdate = true; dirty = true; }; img.src = O.logo; }
    // a wreath above
    const wr = wreath(.38, .11); wr.position.set(0, 3.32, .38); fire.add(wr);
    const bowM = std({ color: 0xc42638, roughness: .45 }); const bw = bow3d(bowM, .22); bw.position.set(0, 3.0, .42); fire.add(bw);
  })();

  /* ---------------- furniture: armchair with a plaid blanket, side table with cocoa, rug, the snake plush ---------------- */
  (function furniture() {
    // (cabin2) a round stylized rug (an oval, a little thick, with a darker rolled edge)
    // (P18 cabinart: the braided rug, with its braids as a bump map; a dark braided edge)
    const rugEdge = std({ color: 0x4a2a24, roughness: 1 });
    const rug = new T.Mesh(new T.CylinderGeometry(1, 1, .02, 72), [rugEdge, std({ map: RUG2, bumpMap: RUG2_B, bumpScale: 1.2, roughness: 1 }), rugEdge]);
    rug.scale.set(1.75, 1, 1.2); rug.position.set(.5, .012, -.5); rug.rotation.y = -.06; rug.receiveShadow = true; ROOM.add(rug);
    // (cabin2) a deep, chunky armchair in forest-green velvet: fat rounded arms, a puffy seat cushion, a tall soft back,
    // turned wooden feet; a cream cable-knit blanket hangs over one arm and a snowflake cushion sits in the corner
    // ===== P18 cabinart: the armchair, rebuilt =====
    // Eduardo (18 Dec): the green armchair "looks too chunky and artificial". Now a real club-chair build at real sizes
    // (seat 45 cm, arms 66 cm, back 1.02 m, 92 x 86 cm): slim rolled arms with piped scroll fronts, a crowned seat
    // cushion with piped seams, a slightly reclined button-tufted back (dimples pulled in at each button, the fabric
    // puffing between them), a piped seam round the base and turned walnut legs. Velvet with a real sheen.
    const ch = new T.Group(); ch.position.set(3.35, 0, -.35); ch.rotation.y = -.75; ROOM.add(ch);
    const fab = velvetMat(), pipeM = velvetMat(0xb8d6c2), legM = std({ color: 0x4a2c18, roughness: .42 }), btnM = velvetMat(0x8fb69c);
    // a piping cord round a rounded rectangle (w x d, corner radius cr) at height y
    const pipe = (w, d, cr, y, z0, r) => { const sh = new T.Shape(), hw = w / 2 - cr, hd = d / 2 - cr; sh.absarc(hw, hd, cr, 0, PI / 2); sh.absarc(-hw, hd, cr, PI / 2, PI); sh.absarc(-hw, -hd, cr, PI, PI * 1.5); sh.absarc(hw, -hd, cr, PI * 1.5, TAU);
      const pts = sh.getSpacedPoints(64).map((q) => new T.Vector3(q.x, y, z0 - q.y)); return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 96, r || .007, 6, true), pipeM, 0, 0, 0, { noCast: true }); };
    // the base (frame) with a piped top seam
    ch.add(mesh(rbox(.9, .27, .84, .06, 8), fab, 0, .275, 0));
    ch.add(pipe(.9, .84, .06, .405, 0));
    // the seat cushion: crowned top, piped top and bottom seams
    { const g = rbox(.6, .13, .66, .055, 14), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i) / .3, z = P.getZ(i) / .33; if (P.getY(i) > 0) P.setY(i, P.getY(i) + .028 * Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z)); }
      g.computeVertexNormals(); ch.add(mesh(g, fab, 0, .475, .07)); ch.add(pipe(.6, .66, .055, .528, .07, .006)); ch.add(pipe(.6, .66, .055, .418, .07, .006)); }
    // the rolled arms: an upholstered panel with a soft scroll along the top and a piped round front
    [-1, 1].forEach((sd) => {
      ch.add(mesh(rbox(.14, .3, .8, .05, 8), fab, sd * .38, .54, .01));
      const roll = new T.CapsuleGeometry(.085, .66, 8, 20); roll.rotateX(PI / 2);
      ch.add(mesh(roll, fab, sd * .395, .665, .02));
      const ring = mesh(new T.TorusGeometry(.083, .007, 6, 28), pipeM, sd * .395, .665, .36, { noCast: true }); ch.add(ring);
      const face = mesh(new T.CircleGeometry(.078, 24), fab, sd * .395, .665, .372, { noCast: true }); ch.add(face);
    });
    // the back frame, then the tufted back panel leaning back a little, with a soft roll along its top
    ch.add(mesh(rbox(.9, .72, .16, .06, 8), fab, 0, .7, -.35));
    { const bw = .64, bh = .5, g = new T.BoxGeometry(bw, bh, .12, 32, 24, 1), P = g.attributes.position, B = [];
      const rows = [[-.13, [-.21, 0, .21]], [.03, [-.105, .105]], [.18, [-.21, 0, .21]]].forEach((r) => r[1].forEach((x) => B.push([x, r[0]])));
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (z <= 0) continue;
        const ex = 1 - Math.pow(Math.abs(x) / (bw / 2), 4), ey = 1 - Math.pow(Math.abs(y) / (bh / 2), 4);
        let d = .05 * Math.max(0, ex) * Math.max(0, ey);
        B.forEach((b) => { const r2 = (x - b[0]) * (x - b[0]) + (y - b[1]) * (y - b[1]); d -= .052 * Math.exp(-r2 / .0011); });
        P.setZ(i, z + d); }
      g.computeVertexNormals();
      const back = new T.Group(); back.position.set(0, .76, -.255); back.rotation.x = -.13; ch.add(back);
      back.add(mesh(g, fab, 0, 0, 0));
      B.forEach((b) => back.add(mesh(new T.SphereGeometry(.013, 10, 6), btnM, b[0], b[1], .068, { noCast: true })));
      const top = new T.CapsuleGeometry(.075, .6, 8, 20); top.rotateZ(PI / 2); back.add(mesh(top, fab, 0, bh / 2 + .02, -.02)); }
    // turned walnut legs
    { const prof = [[.0001, 0], [.022, 0], [.026, .02], [.032, .05], [.03, .09], [.038, .115], [.04, .14], [.0001, .14]].map((q) => new T.Vector2(q[0], q[1]));
      [[-.37, .33], [.37, .33], [-.37, -.33], [.37, -.33]].forEach((l) => ch.add(mesh(new T.LatheGeometry(prof, 14), legM, l[0], 0, l[1]))); }
    // the cream cable-knit blanket laid over the left arm: tucked in beside the cushion, over the roll and down the
    // outside, with soft folds growing towards its hem (a path round the arm, not a floating sheet)
    { const C = [-.395, .665], R = .1, pts = [];
      for (let k = 0; k <= 20; k++) { const th = lerp(-.35, PI, k / 20); pts.push([C[0] + Math.cos(th) * R, C[1] + Math.sin(th) * R]); }
      for (let k = 1; k <= 10; k++) pts.push([C[0] - R - .006 * k, C[1] - k * .04]);
      const L = [0]; for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      const tg = new T.PlaneGeometry(1, .56, 40, 16), P = tg.attributes.position, tot = L[L.length - 1];
      for (let v = 0; v < P.count; v++) { const u = P.getX(v) + .5, z = P.getY(v), d = u * tot; let k = 1; while (k < L.length - 1 && L[k] < d) k++;
        const f = (d - L[k - 1]) / (L[k] - L[k - 1] || 1), x = lerp(pts[k - 1][0], pts[k][0], f), y = lerp(pts[k - 1][1], pts[k][1], f), hang = clamp((d - .3) / (tot - .3), 0, 1);
        P.setXYZ(v, x - Math.abs(Math.sin(z * 14 + 1)) * .03 * hang, y + (u > .97 ? Math.sin(z * 22) * .01 : 0), z * (1 + .12 * hang) + Math.sin(z * 14 + 1) * .012 * hang); }
      tg.computeVertexNormals(); ch.add(mesh(tg, std({ map: CABLE, roughness: 1, side: T.DoubleSide }), 0, 0, .03)); }
    const pil = mesh(rbox(.32, .28, .11, .09, 10), std({ map: FLAKEPIL, roughness: 1 }), .18, .66, -.13); pil.rotation.set(-.3, -.28, -.1); ch.add(pil);
    bake(ch); ch.userData.p18 = "armchair";
    // ===== /P18 cabinart =====
    blot(ROOM, 3.35, -.35, 1.9, 1.9, .55);
    // side table with a mug of cocoa
    const tb = new T.Group(); tb.position.set(2.0, 0, .55); ROOM.add(tb);
    tb.add(mesh(new T.CylinderGeometry(.42, .42, .07, 32), std({ map: BARK, color: 0xc08a58, roughness: .6 }), 0, .66, 0));
    // a plate of chocolate-chip cookies beside the cocoa
    const plate = std({ color: 0xf6f1e8, roughness: .3 });
    tb.add(mesh(new T.CylinderGeometry(.17, .13, .025, 24), plate, -.14, .71, -.1));
    const ck = std({ map: COOKIE, roughness: .85 });
    [[-.19, .74, -.14, .2], [-.08, .74, -.13, -.3], [-.14, .74, -.03, .5], [-.13, .765, -.1, .9]].forEach((c, i) => { const m = mesh(new T.CylinderGeometry(.062, .066, .022, 16), ck, c[0], c[1], c[2]); m.rotation.set(i === 3 ? .25 : .05, c[3], i === 3 ? .15 : 0); tb.add(m); });
    tb.add(mesh(new T.CylinderGeometry(.06, .08, .62, 12), legM, 0, .33, 0));
    tb.add(mesh(new T.CylinderGeometry(.22, .25, .05, 20), legM, 0, .025, 0));
    const mugM = std({ color: 0xc42638, roughness: .35 });   // (mug + handle share one material: one draw once baked)
    tb.add(mesh(new T.CylinderGeometry(.07, .065, .16, 18), mugM, .05, .78, .02));
    const coco = new T.Mesh(new T.CircleGeometry(.062, 18), std({ color: 0x6b3a1f, roughness: .3 })); coco.rotation.x = -PI / 2; coco.position.set(.05, .85, .02); tb.add(coco);
    const mh = new T.Mesh(new T.TorusGeometry(.045, .014, 8, 16), mugM); mh.position.set(.13, .78, .02); tb.add(mh);
    const mm = std({ color: 0xffffff }); for (let i = 0; i < 3; i++) { const m = new T.Mesh(rbox(.035, .03, .035, .012, 3), mm); m.position.set(.03 + i * .02, .87, .02 + (i - 1) * .015); tb.add(m); }
    // a curl of steam is a glow, not a mesh
    glow(tb, .05, 1.0, .02, .22, 0xfff0d8, .25);
    bake(tb);
    blot(ROOM, 2.0, .55, 1.0, 1.0, .5);
  })();
  // a deep cranberry sofa facing the fire, the side table in front of it like a coffee table (v6.98 v2; baked)
  // ===== P18 polish2: the sofa, rebuilt to match the club armchair =====
  // Eduardo (18 Dec): the red sofa looked like a toy next to the new armchair (seat 78 cm high, slab cushions, a
  // stretched basket-weave print, bright orange-red). Now it is built at real sizes like the armchair: seat 47 cm,
  // arms 70 cm, back 98 cm, 2.0 x 0.92 m. A frame with a piped top seam; two crowned seat cushions and two plump back
  // cushions, each with piped seams and a little gap between them; rolled arms with piped round fronts; turned walnut
  // legs. The fabric is a deep cranberry chenille: a woven texture laid on in real-world size (no stretching on the
  // long pieces) with its own bump map and a soft sheen. The cushions, throw and blanket stay, moved onto the new seat.
  const sofaPaint = (mono) => (g, w, h) => {
    g.fillStyle = mono ? "#808080" : "#6c1d24"; g.fillRect(0, 0, w, h); srand(mono ? 58 : 57);
    // a fine basket weave (2 over 2), shaded thread by thread
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const o = ((x >> 2) + (y >> 2)) % 2, v = rnd() * .06;
      g.fillStyle = mono ? (o ? "rgba(255,255,255," + (.14 + v) + ")" : "rgba(0,0,0," + (.14 + v) + ")") : (o ? "rgba(255,190,170," + (.05 + v * .6) + ")" : "rgba(40,0,6," + (.1 + v) + ")");
      if (o) g.fillRect(x, y + .5, 4, 3); else g.fillRect(x + .5, y, 3, 4); }
    // chenille slubs and soft cloudy variation
    for (let i = 0; i < 18; i++) { const x = rnd() * w, y = rnd() * h, r = 18 + rnd() * 30; for (let ox = -w; ox <= w; ox += w) for (let oy = -h; oy <= h; oy += h) { g.fillStyle = radial(g, x + ox, y + oy, r, [[0, mono ? "rgba(255,255,255,.06)" : (rnd() < .5 ? "rgba(255,170,150,.06)" : "rgba(30,0,4,.08)")], [1, "rgba(0,0,0,0)"]]); g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r); } }
    for (let i = 0; i < 700; i++) { g.fillStyle = mono ? "rgba(255,255,255,.22)" : "rgba(255,200,180,.07)"; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 1); }
  };
  const SOFA_T = paint(256, 256, sofaPaint(false), { repeat: [1, 1] }), SOFA_B = paint(256, 256, sofaPaint(true), { repeat: [1, 1], linear: true });
  (function sofa() {
    const so = new T.Group(); so.position.set(1.95, 0, 1.62); so.rotation.y = PI - .2; ROOM.add(so);
    const fabM = (c) => { const m = new T.MeshPhysicalMaterial({ map: SOFA_T, bumpMap: SOFA_B, bumpScale: .45, color: c == null ? 0xffffff : c, roughness: .86, metalness: 0, sheen: .4, sheenRoughness: .55, sheenColor: col(0xb8645c) }); m.onBeforeCompile = rimHook; return m; };
    const fab = fabM(), pipeM = fabM(0x8a6a66), legM = std({ color: 0x4a2c18, roughness: .42 });
    const pipe = (w, d, cr, x, y, z0, r) => { const sh = new T.Shape(), hw = w / 2 - cr, hd = d / 2 - cr; sh.absarc(hw, hd, cr, 0, PI / 2); sh.absarc(-hw, hd, cr, PI / 2, PI); sh.absarc(-hw, -hd, cr, PI, PI * 1.5); sh.absarc(hw, -hd, cr, PI * 1.5, TAU);
      const pts = sh.getSpacedPoints(72).map((q) => new T.Vector3(q.x + x, y, z0 - q.y)); return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 110, r || .007, 6, true), pipeM, 0, 0, 0, { noCast: true }); };
    // a cushion: a rounded box whose top (or front) puffs up in the middle
    const cushion = (w, h, d, r, ax, amt) => { const g = rbox(w, h, d, r, 14), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i) / (w / 2), y = P.getY(i) / (h / 2), z = P.getZ(i) / (d / 2);
        if (ax === "y" && y > 0) P.setY(i, P.getY(i) + amt * Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z));
        if (ax === "z" && z > 0) P.setZ(i, P.getZ(i) + amt * Math.max(0, 1 - x * x) * Math.max(0, 1 - y * y)); }
      g.computeVertexNormals(); return g; };
    // the frame, with a piped seam along its top
    so.add(mesh(rbox(2.0, .27, .88, .06, 8), fab, 0, .275, 0));
    so.add(pipe(2.0, .88, .06, 0, .408, 0));
    // two seat cushions (a 1.5 cm gap between them), crowned, piped top and bottom
    [-.418, .418].forEach((x) => { so.add(mesh(cushion(.82, .13, .68, .05, "y", .026), fab, x, .475, .08));
      so.add(pipe(.82, .68, .05, x, .54, .08, .006)); so.add(pipe(.82, .68, .05, x, .412, .08, .006)); });
    // the back frame, and two plump back cushions leaning back a little, piped round their fronts
    so.add(mesh(rbox(2.0, .6, .2, .07, 8), fab, 0, .68, -.36));
    [-.418, .418].forEach((x) => { const bk = new T.Group(); bk.position.set(x, .74, -.22); bk.rotation.x = -.16; so.add(bk);
      bk.add(mesh(cushion(.82, .44, .15, .06, "z", .045), fab, 0, 0, 0));
      const sh = pipe(.82, .44, .06, 0, 0, 0, .006); sh.rotation.x = PI / 2; sh.position.z = .075; bk.add(sh); });
    // rolled arms: an upholstered panel, a soft scroll along the top, a piped round front
    [-1, 1].forEach((sd) => {
      so.add(mesh(rbox(.17, .34, .88, .05, 8), fab, sd * .915, .56, 0));
      const roll = new T.CylinderGeometry(.095, .095, .88, 24, 1); roll.rotateX(PI / 2);   // (a flat round front, piped)
      so.add(mesh(roll, fab, sd * .92, .69, .01));
      const ring = mesh(new T.TorusGeometry(.092, .008, 6, 28), pipeM, sd * .92, .69, .45, { noCast: true }); so.add(ring);
    });
    // turned walnut legs (the armchair's)
    { const prof = [[.0001, 0], [.022, 0], [.026, .02], [.032, .05], [.03, .09], [.038, .115], [.04, .14], [.0001, .14]].map((q) => new T.Vector2(q[0], q[1]));
      [[-.93, .38], [.93, .38], [-.93, -.38], [.93, -.38]].forEach((l) => so.add(mesh(new T.LatheGeometry(prof, 14), legM, l[0], 0, l[1]))); }
    // the cushions, the throw and the blanket, on the new seat
    const p1 = mesh(rbox(.42, .38, .14, .12, 8), std({ map: FLAKEPIL, roughness: 1 }), -.62, .73, -.1); p1.rotation.set(-.22, .3, .1); so.add(p1);   // (cabin2: a snowflake cushion)
    const creamM = std({ color: 0xf2e6d0, roughness: 1 });
    const p2 = mesh(rbox(.4, .36, .13, .12, 8), creamM, .6, .72, -.1); p2.rotation.set(-.22, -.3, -.08); so.add(p2);
    // a sage cable-knit throw draped over the right arm (it folds down over the outside of the arm)
    // (its inner end now slopes down onto the seat cushion instead of floating level with the arm)
    { const tg = new T.PlaneGeometry(1, .56, 12, 8), P = tg.attributes.position; for (let v = 0; v < P.count; v++) { const x = P.getX(v), y = P.getY(v), u = x + .5; const ang = clamp((u - .3) / .4, 0, 1) * PI / 2; const R0 = .16; let px, py; if (u < .3) { const q = (.3 - u) / .3; px = -.3 + u; py = -.25 * Math.sin(q * PI / 2); } else if (u > .7) { px = R0; py = -(u - .7) - R0 * .9; } else { px = Math.sin(ang) * R0; py = -(1 - Math.cos(ang)) * R0; } P.setXYZ(v, px, Math.max(py, -.62) + Math.sin(y * 9 + x * 4) * .012, y); }
      tg.computeVertexNormals(); so.add(mesh(tg, std({ map: CABLE, color: 0xb9e0cf, roughness: 1, side: T.DoubleSide }), .9, .812, .2)); }
    // (cabin2) a folded cream knitted blanket on the left seat
    { const fb = mesh(rbox(.6, .09, .44, .04, 6), std({ map: CABLE, roughness: 1 }), -.4, .6, .14); fb.rotation.y = .12; so.add(fb); }
    bake(so);
    // the fabric laid on at its real size: each vertex takes the two coordinates across its face (a box projection),
    // so the weave is the same size on the long frame as on a cushion (rbox UVs stretch a texture over each face)
    so.children.forEach((m) => { if (!m.isMesh || (m.material !== fab && m.material !== pipeM)) return;
      const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, U = m.geometry.attributes.uv, k = 3.2;
      for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
        if (ax >= ay && ax >= az) U.setXY(i, P.getZ(i) * k, P.getY(i) * k); else if (ay >= az) U.setXY(i, P.getX(i) * k, P.getZ(i) * k); else U.setXY(i, P.getX(i) * k, P.getY(i) * k); }
      U.needsUpdate = true; });
    so.userData.p18 = "sofa";
    blot(ROOM, 1.95, 1.62, 2.6, 1.4, .55);
  })();
  // ===== /P18 polish2 =====
  // a floor lamp in the corner behind the tree: a glowing linen shade (emissive + soft halos, no extra light)
  (function lamp() {
    const lp = new T.Group(); lp.position.set(-4.35, 0, -3.45); ROOM.add(lp);
    const brass = std({ color: 0xc99a4a, metalness: .75, roughness: .3 });
    lp.add(mesh(new T.CylinderGeometry(.22, .25, .05, 24), brass, 0, .025, 0));
    lp.add(mesh(new T.CylinderGeometry(.022, .022, 1.5, 8), brass, 0, .78, 0));
    const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new T.Vector2(lerp(.34, .22, t), t * .42)); }
    const shade = new T.Mesh(new T.LatheGeometry(pts, 28), std({ color: 0xfff2dc, emissive: 0xffb45a, emissiveIntensity: .85, roughness: .9, side: T.DoubleSide }));
    shade.position.y = 1.42; lp.add(shade);
    glow(lp, 0, 1.62, 0, 1.5, 0xffc27a, .5); glow(lp, 0, 1.62, .25, 3.2, 0xffa850, .16);
    const pool = blot(ROOM, -4.35, -3.2, 2.4, 2.0, 0);
    pool.material = new T.MeshBasicMaterial({ map: GLOW, color: 0xffb060, transparent: true, opacity: .22, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  })();
  // (cabin2) a reading lamp beside the armchair: a turned wooden standard with a brass collar and a warm pleated drum
  // shade that glows (emissive + soft halos + a warm pool on the floor; no extra light, so no shader changes)
  (function readingLamp() {
    const lp = new T.Group(); lp.position.set(4.3, 0, -1.45); ROOM.add(lp);
    const wood = std({ color: 0x6a4126, roughness: .5 }), brass = std({ color: 0xd2a650, metalness: .75, roughness: .3 });
    const prof = [[.2, 0], [.2, .04], [.07, .07], [.035, .12], [.03, .9], [.045, .95], [.028, 1.0], [.025, 1.42], [.04, 1.46]].map((q) => new T.Vector2(q[0], q[1]));
    lp.add(mesh(new T.LatheGeometry(prof, 18), wood, 0, 0, 0));
    lp.add(mesh(new T.CylinderGeometry(.05, .05, .05, 14), brass, 0, 1.48, 0));
    const sp = []; for (let i = 0; i <= 8; i++) { const t = i / 8; sp.push(new T.Vector2(lerp(.3, .22, t) + .008 * Math.cos(t * PI * 8), t * .36)); }
    const sg = new T.LatheGeometry(sp, 36); { const P = sg.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 + .025 * Math.cos(a * 18); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } sg.computeVertexNormals(); }
    const shade = new T.Mesh(sg, std({ color: 0xfff0d6, emissive: 0xffb460, emissiveIntensity: .95, roughness: .9, side: T.DoubleSide })); shade.position.y = 1.4; lp.add(shade);
    glow(lp, 0, 1.56, 0, 1.3, 0xffc884, .55); glow(lp, 0, 1.5, .2, 2.8, 0xffa850, .18);
    const pool = blot(ROOM, 4.25, -1.3, 2.2, 1.9, 0);
    pool.material = new T.MeshBasicMaterial({ map: GLOW, color: 0xffb060, transparent: true, opacity: .24, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    blot(ROOM, 4.3, -1.45, .6, .6, .5);
  })();
  // warm string lights swagged along the top of the back wall (bulbs: one instanced mesh; halos: one points draw)
  const wallBulbMat = bulbMat.clone(); wallBulbMat.uniforms.tw.value = 0;
  (function wallLights() {
    const A = [-4.7, -2.83, -.97, .9], y0 = 3.58, z = -RD + .3, P = [], B = [], PP = [], C = [], PH = [];
    const at = (k, t) => new T.Vector3(lerp(A[k], A[k + 1], t), y0 - Math.sin(t * PI) * .24, z);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 30; i++) P.push(at(k, i / 30)); P.push(at(2, 1));
    // (v7.05) the lights ride on a full fir garland (one instanced draw of sprigs, like the mantel's) with red berries,
    // and the bulbs are festive colours among the warm white ones - a game-like swag along the back wall
    const curve = new T.CatmullRomCurve3(P), NS = 640;
    { const tg = new T.ConeGeometry(.032, .2, 5); tg.scale(1, .55, 1); tg.rotateX(PI / 2);
      const im = new T.InstancedMesh(tg, std({ color: 0xffffff, roughness: .8 }), NS), m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), zf = new T.Vector3(0, 0, 1), d = new T.Vector3();
      srand(17);
      for (let i = 0; i < NS; i++) { const p = curve.getPoint(i / (NS - 1)); d.set(rnd() - .5, rnd() - .45, rnd() * .8).normalize(); q.setFromUnitVectors(zf, d); m4.compose(p.clone().addScaledVector(d, .05), q, new T.Vector3(1, 1, 1).multiplyScalar(.75 + rnd() * .6)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(0x15502e).lerp(col(0x5cb455), Math.pow(rnd(), 1.3))); }
      im.castShadow = false; im.receiveShadow = true; ROOM.add(im);
      const BR = []; for (let i = 0; i < 40; i++) { const p = curve.getPoint(rnd()); BR.push({ x: p.x + (rnd() - .5) * .08, y: p.y + .02, z: p.z + .07, s: .024 }); }
      ROOM.add(inst(BERRY_G, BERRY_M, BR, { noCast: true })); }
    const WC = [0xffd890, 0xff5a5a, 0xffd890, 0x6fd0ff, 0xffd890, 0x7cf08a, 0xffd890, 0xffc14d].map(col);
    for (let k = 0; k < 3; k++) for (let i = 1; i < 9; i++) { const p = at(k, i / 9), wc = WC[(k * 8 + i) % WC.length]; p.y -= .05; p.z += .06; B.push({ x: p.x, y: p.y, z: p.z, s: .034, sy: .048, c: wc }); PP.push(p.x, p.y, p.z + .02); C.push(wc.r, wc.g, wc.b); PH.push(0); }
    { const im = inst(BERRY_G, new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), B, { noCast: true, noReceive: true }); B.forEach((b, i) => im.setColorAt(i, b.c.clone().multiplyScalar(1.4))); ROOM.add(im); }
    const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(PP, 3)); pg.setAttribute("c", new T.Float32BufferAttribute(C, 3)); pg.setAttribute("ph", new T.Float32BufferAttribute(PH, 1));
    const pts = new T.Points(pg, wallBulbMat); pts.renderOrder = 5; ROOM.add(pts);
  })();
  // (v7.02) SnakeList's snake, curled up by the presents: an emerald boa in a resting coil - two turns lying on the rug,
  // the inner turn riding up on the outer one, the tail tucked round the outside - with the neck lifted in a gentle S
  // and the head held level, looking out into the room. A small Santa hat sits on the crown. It breathes, turns its
  // head a little now and then, and flicks its tongue. (It is decor: not clickable.)
  // (it lies on the open floor in front of the Advent board, clear of every present - the old plush overlapped day 14's box)
  // (cabin2) it now lies on a round velvet floor cushion by the fire, in the warm pool of firelight, curled up and
  // relaxed: the head rests low on its own coil instead of being held up high, and it only now and then turns its
  // head to look round (then back), with a small, quick tongue flick
  const CUSH = { x: .82, z: -2.42, r: .48, h: .15 };   // (P18 cabinart: a little smaller, cream knit - the corn snake reads on it)
  (function cushion() {
    const prof = []; for (let i = 0; i <= 12; i++) { const a = -PI / 2 + i / 12 * PI; prof.push(new T.Vector2(CUSH.r - .07 + Math.cos(a) * .085 + .0001, CUSH.h / 2 + Math.sin(a) * CUSH.h / 2)); }
    prof.unshift(new T.Vector2(0.0001, 0)); prof.push(new T.Vector2(0.0001, CUSH.h - .02));
    const cg = new T.LatheGeometry(prof, 40); { const P = cg.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i), k = 1 + .025 * Math.cos(a * 8) * Math.sin(clamp(y / CUSH.h, 0, 1) * PI); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } cg.computeVertexNormals(); }
    const cm = std({ map: CABLE, color: 0x7f9a80, roughness: 1 });   // (a sage cable-knit cushion)
    const c = mesh(cg, cm, CUSH.x, 0, CUSH.z); ROOM.add(c);
    const pip = mesh(new T.TorusGeometry(CUSH.r - .02, .018, 8, 48), std({ color: 0xe6c27a, roughness: .5, metalness: .3 }), CUSH.x, CUSH.h * .52, CUSH.z, { noCast: true }); pip.rotation.x = PI / 2; ROOM.add(pip);
    blot(ROOM, CUSH.x, CUSH.z, 1.3, 1.3, .55);
  })();
  const plush = new T.Group(); plush.position.set(CUSH.x, CUSH.h - .03, CUSH.z); ROOM.add(plush);
  const P18_NO_PLUSH = true;
  const SNAKE = { headG: null, tongue: null, next: 4, turn0: -99, turnA: 0, nextTurn: 5 };
  (function buildSnake() {
    if (P18_NO_PLUSH) return;   // (P18 cabinart: replaced by the Corn Snake below - kept for reference, not built)
    const rb = .062, pts = [];
    // the head looks out towards the room's middle, turned a little so we see it in three-quarter view
    const hA = 1.95, D = new T.Vector3(Math.cos(hA), 0, Math.sin(hA));
    const aE = hA + PI * .92, a0 = aE - TAU * 2;
    // the tail: lying loose on the rug, then into the coil
    pts.push(new T.Vector3(Math.cos(a0 - 1.25) * .5, rb * .72, Math.sin(a0 - 1.25) * .5));
    pts.push(new T.Vector3(Math.cos(a0 - .6) * .45, rb * .76, Math.sin(a0 - .6) * .45));
    for (let a = a0; a <= aE + 1e-6; a += .35) {
      const k = (a - a0) / TAU;          // 0 .. 2 turns
      const r = (k < 1 ? lerp(.42, .3, k) : lerp(.29, .2, k - 1)) * (1 + .06 * Math.sin(a * 1.0 + .7));   // not a perfect ring
      const y = rb * (.78 + (k < 1 ? 0 : sm3(0, .7, k - 1) * 1.45));
      pts.push(new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    // the neck rises over the middle of the coil in a gentle S, then the head reaches out, level
    const pc = (a, r, y) => new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    // (cabin2) relaxed: the neck rises only a little over the coil and the head rests on the outer turn, chin down a touch
    pts.push(pc(aE + .55, .15, rb * 2.55), pc(aE + 1.15, .1, rb * 3.15), pc(aE + 1.7, .04, rb * 3.5));
    pts.push(D.clone().multiplyScalar(.06).setY(rb * 3.65), D.clone().multiplyScalar(.17).setY(rb * 3.6), D.clone().multiplyScalar(.29).setY(rb * 3.3), D.clone().multiplyScalar(.39).setY(rb * 2.95));
    const sw = snakeSweep(pts, { rb, segs: 180, rad: 28, tail: .55, paint: emeraldPaint, bend: [10, 4.5], around: 3, girth: .1 });
    const mat = snakeBodyMat();
    const body = new T.Mesh(sw.geo, mat); body.castShadow = true; body.receiveShadow = true; plush.add(body);
    SNB.piv.value.copy(sw.frame(10).p);
    // everything rigid on the head turns with it (a group pivoting where the bend starts)
    const hg = new T.Group(); hg.position.copy(SNB.piv.value); plush.add(hg); SNAKE.headG = hg;
    const hc = new T.Group(); hc.position.copy(SNB.piv.value).multiplyScalar(-1); hg.add(hc);
    // eyes: set into the head's sides a third of the way back from the snout, looking out and a little forward
    const eyeM = std({ map: eyeTex(), roughness: .06, metalness: 0, envMapIntensity: 1.6 });
    const er = rb * .33;   // (v7.05) a little larger: the face reads from across the room
    [1, -1].forEach((sd) => {
      const f = sw.frame(1.35), th = sd > 0 ? .5 : PI - .5;
      const p = sw.at(1.35, th, .8);
      const out = p.clone().sub(f.p).normalize().addScaledVector(f.t, .45).normalize();
      const e = new T.Mesh(new T.SphereGeometry(er, 20, 14), eyeM); e.position.copy(p); e.lookAt(p.clone().add(out)); hc.add(e);
    });
    // the mouth line (from the snout round the side to the angle of the jaw, curving up a touch at the back) and nostrils
    const darkM = std({ color: 0x13241a, roughness: .6 });
    [1, -1].forEach((sd) => {
      const mp = []; for (let i = 0; i <= 14; i++) { const q = lerp(.18, 2.75, i / 14), y = -.2 - .12 * sm3(1, 2.8, q) + .06 * sm3(2.2, 2.75, q); mp.push(sw.at(q, sd > 0 ? Math.asin(clamp(y, -1, 1)) : PI - Math.asin(clamp(y, -1, 1)), .985)); }
      hc.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(mp), 28, rb * .022, 4, false), darkM));
      const ns = new T.Mesh(new T.SphereGeometry(rb * .055, 6, 4), darkM); ns.position.copy(sw.at(.32, sd > 0 ? 1.05 : PI - 1.05, .96)); hc.add(ns);
    });
    // the forked tongue (hidden until it flicks)
    { const tip = sw.frame(0), base = sw.at(.05, -PI / 2, .55);
      const tm = std({ color: 0x5a0f1c, roughness: .4 });
      const tg = new T.Group(); tg.position.copy(base); tg.lookAt(base.clone().add(tip.t)); hc.add(tg);
      const stem = new T.Mesh(new T.CylinderGeometry(rb * .03, rb * .055, rb * 1.2, 5), tm); stem.rotation.x = PI / 2; stem.position.z = rb * .6; tg.add(stem);
      [1, -1].forEach((sd) => { const f = new T.Mesh(new T.CylinderGeometry(rb * .008, rb * .03, rb * .6, 4), tm); f.rotation.set(PI / 2, 0, 0); f.rotateZ(sd * .45); f.position.set(sd * rb * .12, 0, rb * 1.42); tg.add(f); });
      tg.scale.set(1, 1, .001); tg.visible = false; SNAKE.tongue = tg; }
    // the Santa hat (cabin2): like the one on the S of SnakeList but its own - soft red felt (a painted fibre texture and
    // a bump, so it reads as cloth, never cel shaded), a few soft folds, the tip flopping over to the back and side, a
    // fluffy white fur brim and a fluffy pompom. It sits on the crown well BEHIND the eyes, so the face stays clear.
    { const f = sw.frame(2.85), crown = sw.at(2.85, PI / 2, .9);
      const hat = new T.Group(); hat.position.copy(crown); hat.scale.setScalar(1.22); hc.add(hat);
      hat.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), f.n.clone().addScaledVector(f.t, -.55).normalize());
      const HH = rb * 2.2, hp = []; for (let i = 0; i <= 18; i++) { const t = i / 18; hp.push(new T.Vector2(rb * .72 * (1 - t) * (1 - .2 * t) * (1 + .06 * Math.sin(t * PI)) + .0001, t * HH)); }
      const hgeo = new T.LatheGeometry(hp, 28), P = hgeo.attributes.position;
      for (let i = 0; i < P.count; i++) { const y = P.getY(i), t = y / HH, a = Math.atan2(P.getZ(i), P.getX(i));
        const fold = 1 + .07 * Math.sin(a * 5 + t * 2.2) * Math.sin(t * PI) + .05 * Math.max(0, Math.sin(a * 3 - 1)) * t;   // soft creases in the cloth
        P.setX(i, P.getX(i) * fold); P.setZ(i, P.getZ(i) * fold);
        P.setZ(i, P.getZ(i) - Math.pow(t, 2.0) * rb * 1.45); P.setX(i, P.getX(i) + Math.pow(t, 2.4) * rb * .45); P.setY(i, y - Math.pow(t, 2.6) * rb * .85); }
      hgeo.computeVertexNormals();
      const felt = (lin) => paint(128, 128, (g, w, h) => { g.fillStyle = lin ? "#808080" : "#c8243a"; g.fillRect(0, 0, w, h); srand(lin ? 91 : 92);
        for (let k = 0; k < 2600; k++) { const l = rnd() < .5; g.fillStyle = lin ? (l ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.18)") : (l ? "rgba(255,170,170,.08)" : "rgba(60,0,10,.12)"); g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1); } }, { repeat: [3, 3], linear: lin });
      const red = std({ map: felt(false), bumpMap: felt(true), bumpScale: .4, roughness: .92, color: 0xffffff });
      // fluff: a smooth sphere with soft lumps (smooth normals - soft fur, never faceted)
      const fluffG = (R, ph, s) => { const g = new T.SphereGeometry(R, 18, 12), Q = g.attributes.position;
        for (let i = 0; i < Q.count; i++) { const x = Q.getX(i) / R, y = Q.getY(i) / R, z = Q.getZ(i) / R;
          const k = 1 + s * (.5 * Math.sin(x * 5.1 + ph) * Math.sin(y * 4.3 + ph * 2) + .3 * Math.sin(z * 6.7 + y * 3.1 + ph) + .2 * Math.sin(x * 11 + z * 9 + ph * 3)); Q.setXYZ(i, Q.getX(i) * k, Q.getY(i) * k, Q.getZ(i) * k); }
        g.computeVertexNormals(); return g; };
      const fur = std({ color: 0xf7f2e8, roughness: 1 });
      const cone = new T.Mesh(hgeo, red); cone.position.y = rb * .12; cone.castShadow = true; hat.add(cone);
      // the fur brim: a ring of overlapping fluffy tufts (one mesh)
      const tufts = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, tg = fluffG(rb * .25, i * 1.7, .16); tg.scale(1, .82, 1); tg.translate(Math.cos(a) * rb * .72, rb * .12, Math.sin(a) * rb * .72); tufts.push(tg); }
      hat.add(new T.Mesh(mergeIndexed(tufts), fur));
      const pom = new T.Mesh(fluffG(rb * .3, 2.3, .14), fur); pom.position.set(rb * .45, HH - rb * .85 + rb * .12, -rb * 1.45); hat.add(pom); }
    blot(plush, 0, .005, 1.0, 1.0, .35);
    SNAKE.sweep = sw;
    const hp = sw.frame(1.6).p.add(plush.position); SNAKE.head = hp; SNAKE.dir = D;
  })();
  // ===== P18 cabinart: three believable, slowly moving snakes (replaces the emerald plush) =====
  // Eduardo (18 Dec): "a few believable animated snakes ... resting near warmth, arboreal on a branch, one exploring".
  // Real species, real colours, real proportions (a little larger than life so they read from across the room):
  //   - a Corn Snake resting in a loose coil on the cushion by the hearth (lifts its head and looks round now and then)
  //   - a Green Tree Python in its typical saddle coil on a branch, head resting on top of its coils
  //   - a young California Kingsnake slowly exploring the bookshelf (it really crawls: the body follows the path its
  //     head took, with pauses to look round)
  // Each snake is one mesh whose body is laid along a path every frame (a cross-section ring per step, the head shape
  // from headAt(), a tapering tail, a flatter belly), so the pattern stays on the body as it moves. Eyes and the
  // flicking tongue follow the head. userData { speciesId, name, fact } on each snake: speciesId is the app's species
  // id; the fact is the app's own text (species pages), never invented.
  const SNK = [];
  const snkUp = new T.Vector3(0, 1, 0);
  function eyeTexP18(iris1, iris2, slit) {
    return paint(128, 64, (g, w, h) => {
      g.fillStyle = "#151510"; g.fillRect(0, 0, w, h);
      const cx = w * .25, cy = h * .5, R = 17; g.save(); g.translate(cx, cy);
      g.fillStyle = radial(g, 0, 0, R, [[0, iris1], [.7, iris2], [.92, "#2a2016"], [1, "#100c08"]]); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
      for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; g.strokeStyle = i % 2 ? "rgba(60,30,10,.35)" : "rgba(255,240,200,.18)"; g.lineWidth = 1; g.beginPath(); g.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); g.lineTo(Math.cos(a) * R * .85, Math.sin(a) * R * .85); g.stroke(); }
      g.fillStyle = "#040404"; g.beginPath(); if (slit) g.ellipse(0, 0, 2.4, 13.5, 0, 0, TAU); else g.arc(0, 0, 7.2, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(-5.5, -6, 3, 2.4, -.5, 0, TAU); g.fill();
      g.restore();
    });
  }
  // o: { rb, len, ring (cross-section steps), paint(c, s, th, q), eye: [iris1, iris2, slit], path(t) -> { pts: [[x,y,z,ux,uy,uz]...], closed },
  //      head(t, pathLen) -> arc length of the head on the path, data: userData, parent, cast }
  function makeSnakeP18(o) {
    const rb = o.rb, RS = 12, ss = [];
    const S = { P: [], U: [], A: [], len: 0, key: "" };
    let L = o.len;
    if (o.fit) { setPath(o.path(0)); L = S.len - .005; }   // (a resting snake: its body exactly fills its pose)
    // rings: dense over the head and neck, a bit sparser down the body
    for (let s = 0; s < 7 * rb; s += rb * .35) ss.push(s);
    for (let s = 7 * rb; s < L; s += rb * 1.1) ss.push(s);
    ss.push(L);
    const n = ss.length, pos = new Float32Array(n * (RS + 1) * 3), cl = [], uv = [], idx = [], c = new T.Color(), W = [], H = [];
    const shape = (th, w, h) => { const cs = Math.cos(th), sn = Math.sin(th); if (sn >= 0) return [cs * w, sn * h]; return [Math.sign(cs) * Math.pow(Math.abs(cs), .82) * w, -Math.pow(-sn, .55) * h * .8]; };
    const XY = [];
    ss.forEach((s, i) => {
      const q = s / rb, hw = headAt(q), tail = Math.pow(clamp((L - s) / (L * .3), 0, 1), .7), mid = 1 + .12 * Math.sin(clamp(s / L * 1.3, 0, 1) * PI);
      W.push(hw[0] * Math.max(tail, .03) * mid * rb); H.push(hw[1] * Math.max(tail, .03) * mid * rb);
      for (let j = 0; j <= RS; j++) { const th = j / RS * TAU; XY.push(shape(th, W[i], H[i])); o.paint(c, s / L, th, q); cl.push(c.r, c.g, c.b); uv.push(j / RS * 3, s / (TAU * rb / 3)); }
    });
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < RS; j++) { const a = i * (RS + 1) + j, b = a + RS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }   // (outward-facing: the body runs head -> tail)
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(cl, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const st = scaleTex();
    const mat = std({ vertexColors: true, map: st[0], bumpMap: st[1], bumpScale: .3, roughness: o.rough || .52, envMapIntensity: .45 });   // (a satin sheen: glossier scales reflected the warm room as white along every side)
    const body = new T.Mesh(g, mat); body.castShadow = !!o.cast; body.receiveShadow = true; body.frustumCulled = false;
    const grp = new T.Group(); grp.add(body); o.parent.add(grp);
    Object.assign(grp.userData, o.data); Object.assign(body.userData, o.data);
    // eyes, nostrils and the tongue ride on the head
    const eyeM = std({ map: eyeTexP18(o.eye[0], o.eye[1], o.eye[2]), roughness: .05, envMapIntensity: 1.6 });
    const eyes = [1, -1].map(() => { const e = new T.Mesh(new T.SphereGeometry(rb * .23, 14, 10), eyeM); grp.add(e); return e; });
    const tm = std({ color: 0x3a0a14, roughness: .4 }), tg = new T.Group();
    { const stem = new T.Mesh(new T.CylinderGeometry(rb * .03, rb * .05, rb * 1.4, 5), tm); stem.rotation.x = PI / 2; stem.position.z = rb * .7; tg.add(stem);
      [1, -1].forEach((sd) => { const f = new T.Mesh(new T.CylinderGeometry(rb * .008, rb * .028, rb * .7, 4), tm); f.rotation.set(PI / 2, 0, 0); f.rotateZ(sd * .5); f.position.set(sd * rb * .14, 0, rb * 1.65); tg.add(f); }); }
    tg.visible = false; grp.add(tg);
    // the path: control points -> a dense polyline with an up vector at each sample
    const tmpP = new T.Vector3(), tmpT = new T.Vector3(), tmpN = new T.Vector3(), tmpB = new T.Vector3(), tmpU = new T.Vector3();
    function setPath(pp) {
      const ctrl = pp.pts.map((q) => new T.Vector3(q[0], q[1], q[2])), ups = pp.pts.map((q) => new T.Vector3(q[3] || 0, q[4] == null ? 1 : q[4], q[5] || 0).normalize());
      const cv = new T.CatmullRomCurve3(ctrl, !!pp.closed, "centripetal"), M = Math.max(60, Math.round(cv.getLength() / .012));
      S.P.length = S.U.length = S.A.length = 0; let acc = 0;
      for (let i = 0; i <= M; i++) {
        const u = i / M, p = cv.getPoint(u), f = u * (pp.closed ? ctrl.length : ctrl.length - 1), k = Math.floor(f), w = f - k;
        const u0 = ups[k % ups.length], u1 = ups[Math.min(pp.closed ? (k + 1) % ups.length : k + 1, ups.length - 1)];
        if (i) acc += p.distanceTo(S.P[i - 1]); S.P.push(p); S.U.push(u0.clone().lerp(u1, w).normalize()); S.A.push(acc);
      }
      S.len = acc; S.closed = !!pp.closed;
    }
    // the point (and tangent) at arc length a along the path
    function sample(a, p, t, up) {
      if (S.closed) a = ((a % S.len) + S.len) % S.len; else a = clamp(a, 0, S.len);
      let lo = 0, hi = S.A.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S.A[m] <= a) lo = m; else hi = m; }
      const w = (a - S.A[lo]) / ((S.A[hi] - S.A[lo]) || 1);
      p.copy(S.P[lo]).lerp(S.P[hi], w); t.copy(S.P[hi]).sub(S.P[lo]).normalize(); up.copy(S.U[lo]).lerp(S.U[hi], w);
    }
    const FR = [];   // the head's frame, for the eyes and tongue
    function update(t) {
      const pp = o.path(t); if (pp.key !== S.key || !S.len) { setPath(pp); S.key = pp.key; }
      const H0 = o.head ? o.head(t, S.len) : S.len;
      for (let i = 0; i < n; i++) {
        sample(H0 - ss[i], tmpP, tmpT, tmpU);
        tmpT.negate();   // (the body runs from the head back along the path; the tangent points to the head)
        tmpN.copy(tmpU).addScaledVector(tmpT, -tmpU.dot(tmpT)).normalize(); tmpB.crossVectors(tmpT, tmpN).normalize();
        if (i === 3) FR[0] = [tmpP.clone(), tmpT.clone(), tmpN.clone(), tmpB.clone(), W[i], H[i]];
        if (i === 0) FR[1] = [tmpP.clone(), tmpT.clone(), tmpN.clone()];
        // lift the body so the belly lies on the surface (the path is the surface line)
        const lift = H[i] * .8;
        for (let j = 0; j <= RS; j++) { const xy = XY[i * (RS + 1) + j], k = (i * (RS + 1) + j) * 3;
          pos[k] = tmpP.x + tmpB.x * xy[0] + tmpN.x * (xy[1] + lift); pos[k + 1] = tmpP.y + tmpB.y * xy[0] + tmpN.y * (xy[1] + lift); pos[k + 2] = tmpP.z + tmpB.z * xy[0] + tmpN.z * (xy[1] + lift); }
      }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
      // eyes: on the head's sides, a third of the way back, looking out and a little forward
      const F = FR[0];
      eyes.forEach((e, k) => { const sd = k ? -1 : 1; e.position.copy(F[0]).addScaledVector(F[3], sd * F[4] * .86).addScaledVector(F[2], F[5] * .3 + F[5] * .8);   // (on the sides, a little above the middle; F[5] * .8 is the body's lift)
        tmpP.copy(F[3]).multiplyScalar(sd).addScaledVector(F[1], .5).add(e.position); e.lookAt(tmpP); });
      const F1 = FR[1]; tg.position.copy(F1[0]).addScaledVector(F1[2], H[0] * .8 - rb * .1); tmpP.copy(tg.position).add(F1[1]); tg.lookAt(tmpP);
    }
    const sn = { grp, body, update, tongue: tg, next: 3 + Math.random() * 4, headPos: () => FR[1] ? FR[1][0].clone() : null, dir: () => FR[1] ? FR[1][1].clone() : null };
    SNK.push(sn); return sn;
  }
  // the tongue flick: two or three quick flicks, now and then
  function flick(sn, t) {
    const k = (t - sn.next) / .7, tg = sn.tongue;
    if (k >= 0 && k <= 1) { tg.visible = true; const f = Math.sin(k * PI); tg.scale.set(1, 1, Math.max(.001, f * (.75 + .25 * Math.sin(k * PI * 6)))); tg.rotation.z = Math.sin(k * PI * 5) * .25; }
    else if (k > 1) { tg.visible = false; sn.next = t + 4 + ((t * 7.31) % 1) * 7; }
  }
  // the species' colours (from photos of each species; see docs/quality/cabinart-p18.md)
  const CS = (h) => col(h);
  const CORN = { gr: CS(0xb24a1a), fl: CS(0xb85a26), sad: CS(0x84180c), rim: CS(0x160a06), bel: CS(0xcfc3b0), chk: CS(0x1a1512), head: CS(0xbf5a26) };   // (deep enough to stay orange in the firelight)
  function cornPaint(c, u, th, q) {
    const sn = Math.sin(th), cs = Math.cos(th), s = q;
    c.copy(CORN.fl).lerp(CORN.gr, sm3(.1, .8, sn));
    if (q > 5.5) {
      // big red saddles across the back, outlined in black, about every 5 body radii; small blotches low on the flanks
      const ph = s / 5.2, k = ph - Math.floor(ph), id = Math.floor(ph);
      const e = Math.pow((k - .5) / .27, 2) + Math.pow(cs / .7, 2);
      const e2 = Math.pow(((ph + .5) % 1 - .5) / .14, 2) + Math.pow((sn + .15) / .2, 2);
      const inS = sn > -.1 ? e : 9, inB = Math.abs(cs) > .5 ? e2 : 9;
      c.lerp(CORN.rim, (1 - sm3(.85, 1.25, Math.min(inS, inB))) * (1 - .1 * Math.sin(id)));
      c.lerp(CORN.sad, 1 - sm3(.55, .85, Math.min(inS, inB)));
      // the belly: white with black checks
      const bel = sm3(-.72, -.92, sn); if (bel > 0) { const chk = ((Math.floor(s / 1.6) + (cs > 0 ? 1 : 0)) % 2) && Math.abs(cs) > .25 ? 1 : 0; c.lerp(CORN.bel, bel); c.lerp(CORN.chk, bel * chk * .85); }
    } else {
      // the head: orange with the corn snake's spear-point mark (darker-edged) on the crown, pale lips
      c.copy(CORN.head); const sp = sm3(.6, .95, sn) * sm3(1.2, 2.6, q); c.lerp(CORN.sad, sp * .7);
      c.lerp(CORN.bel, sm3(-.55, -.85, sn) * .8);
      c.lerp(CORN.rim, sm3(.12, .02, Math.abs(sn + .22)) * sm3(.6, 1.6, q) * (1 - sm3(3.2, 4, q)) * .7);   // the dark line through the eye
    }
    c.multiplyScalar(1 - .18 * sm3(-.85, -1, sn));
  }
  const GTP = { back: CS(0x17742e), fl: CS(0x2f963c), bel: CS(0xc4cc4e), fleck: CS(0xf0f2de), lip: CS(0xd2da92) };
  function gtpPaint(c, u, th, q) {
    const sn = Math.sin(th), cs = Math.cos(th);
    c.copy(GTP.fl).lerp(GTP.back, sm3(.3, .9, sn)); c.lerp(GTP.bel, sm3(-.35, -.75, sn));
    if (q > 5) {
      // a broken line of small white scales along the spine, and a few white flecks on the back
      const ph = q / 2.3, k = ph - Math.floor(ph), id = Math.floor(ph), on = (Math.sin(id * 12.9898) * 43758.5453) % 1;
      if (Math.abs(on) > .45) c.lerp(GTP.fleck, (1 - sm3(.12, .3, Math.abs(cs))) * (1 - sm3(.15, .32, Math.abs(k - .5))) * sm3(.7, .95, sn));
      if (Math.abs(on) < .12) c.lerp(GTP.fleck, (1 - sm3(.08, .2, Math.abs(cs - .45))) * (1 - sm3(.1, .25, Math.abs(k - .5))) * .9);
    } else c.lerp(GTP.lip, sm3(-.15, -.45, sn) * .9);   // pale lip scales (with their heat pits)
    c.multiplyScalar(1 - .15 * sm3(-.85, -1, sn));
  }
  const KING = { dark: CS(0x241b16), band: CS(0xefe6cf), bel: CS(0xdcd2bc) };
  function kingPaint(c, u, th, q) {
    const sn = Math.sin(th);
    c.copy(KING.dark);
    if (q > 4.5) { const ph = q / 4.6, k = ph - Math.floor(ph), wid = .17 + .1 * sm3(.3, -.7, sn);   // cream bands, widening low on the flanks
      c.lerp(KING.band, 1 - sm3(wid, wid + .05, Math.abs(k - .5))); }
    else { c.lerp(KING.band, sm3(-.1, -.4, sn) * sm3(.2, 1.4, q)); c.lerp(KING.band, sm3(.6, .2, q) * .6); }   // pale lips and snout tip
    c.multiplyScalar(1 - .15 * sm3(-.85, -1, sn));
  }
  // --- 1. the Corn Snake, resting on the hearth cushion (in the plush's place, so project("plush") still finds it)
  const cornSn = (() => {
    const rb = .042, lift = (k) => k;
    // a loose, irregular coil: the tail lies along the cushion's edge, one and a half relaxed loops, the neck crosses
    // over the coils and the head rests on the outer loop, facing the room
    const base = [];
    for (let i = 0; i <= 26; i++) { const k = i / 26, a = -2.2 + k * TAU * 1.3, r = lerp(.32, .13, k) * (1 + .08 * Math.sin(a * 2.3 + .4));
      base.push([Math.cos(a) * r, .028 + (1 - r / .4) * .02 + (k > .72 ? (k - .72) / .28 * rb * 2.1 : 0), Math.sin(a) * r]); }   // (on the cushion's domed top)
    const tip = base[base.length - 1];
    const neck = (lift2, turn) => { const out = [[tip[0] * .6, .05 + rb * 2.1 + lift2 * .25, tip[2] * .6 + .06], [-.02 + turn * .04, .045 + rb * 2.3 + lift2 * .6, .2], [-.04 + turn * .1, .035 + rb * 2.1 + lift2, .33 + turn * .02]]; return out; };
    const path = (t) => {
      const ph = (t % 14) / 14, env = clamp(Math.sin(clamp((ph - .55) / .4, 0, 1) * PI) * 1.4, 0, 1), turn = env * Math.sin(t * .35) * 1.2, up = env * .045;
      const key = Math.round(env * 40) + ":" + Math.round(turn * 20);
      return { key, pts: base.concat(neck(up, turn)).map((q) => [q[0], q[1], q[2]]) };
    };
    void lift;
    return makeSnakeP18({ rb, fit: true, paint: cornPaint, eye: ["#e0753a", "#8a2c12", false], path, parent: plush, cast: true,
      data: { speciesId: "pantherophis-guttatus", name: "Corn Snake", fact: "The Corn Snake, also called the Red Rat Snake, is a colourful, non-venomous constrictor of the south-eastern and south-central United States." } });
  })();
  // --- 2. the Green Tree Python on a branch in a stoneware crock by the left wall
  const GTP_AT = { x: -4.3, z: -1.15 };
  const gtpSn = (() => {
    const g = new T.Group(); g.position.set(GTP_AT.x, 0, GTP_AT.z); g.rotation.y = PI / 2 - .35; ROOM.add(g);
    const crock = std({ color: 0x8c7b66, roughness: .55, map: STONE }), band = std({ color: 0x3e5a4a, roughness: .5 }), bark = std({ map: BARK, color: 0xb9a38a, roughness: .85 });
    const prof = [[.0001, 0], [.16, 0], [.2, .04], [.22, .2], [.2, .36], [.17, .42], [.18, .45], [.15, .45], [.0001, .43]].map((q) => new T.Vector2(q[0], q[1]));
    g.add(mesh(new T.LatheGeometry(prof, 28), crock, 0, 0, 0));
    const bd = mesh(new T.TorusGeometry(.222, .012, 6, 32), band, 0, .3, 0, { noCast: true }); bd.rotation.x = PI / 2; g.add(bd);
    // a natural branch: a trunk rising from the crock, forking into a near-horizontal perch and two thin twigs
    const limb = (pts, r0, r1) => { const cv = new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q))), tg = new T.TubeGeometry(cv, 24, 1, 8, false), P = tg.attributes.position;
      // taper: scale each ring about the curve
      for (let i = 0; i <= 24; i++) { const c0 = cv.getPointAt(i / 24), r = lerp(r0, r1, i / 24); for (let j = 0; j <= 8; j++) { const k = i * 9 + j; tmpV.set(P.getX(k), P.getY(k), P.getZ(k)).sub(c0).multiplyScalar(r).add(c0); P.setXYZ(k, tmpV.x, tmpV.y, tmpV.z); } }
      tg.computeVertexNormals(); return mesh(tg, bark, 0, 0, 0); };
    const tmpV = new T.Vector3();
    g.add(limb([[0, .3, 0], [.02, .8, .01], [-.04, 1.25, 0], [-.02, 1.42, 0]], .04, .03));
    g.add(limb([[-.02, 1.36, 0], [.2, 1.43, 0], [.45, 1.46, 0], [.62, 1.52, .01]], .032, .014));
    g.add(limb([[-.02, 1.38, 0], [-.18, 1.45, .01], [-.36, 1.47, 0], [-.48, 1.55, -.01]], .03, .013));
    g.add(limb([[.02, .95, 0], [.14, 1.12, .04], [.3, 1.3, .06], [.4, 1.5, .05]], .018, .006));
    g.add(limb([[-.4, 1.47, 0], [-.48, 1.62, .02], [-.5, 1.8, .03]], .014, .005));
    { const moss = mesh(new T.CircleGeometry(.17, 20), std({ color: 0x3a4a2a, roughness: 1 }), 0, .43, 0, { noCast: true }); moss.rotation.x = -PI / 2; g.add(moss); }
    blot(ROOM, GTP_AT.x, GTP_AT.z, .8, .8, .5);
    // the python's saddle coil: loops draped over the perch (each loop hangs below it), stacked side by side, the
    // head resting on top of the coils in the middle, the tail tip hanging free (the classic resting pose)
    const rb = .03, by = 1.455, br = .03, P = [];
    // (the tail tip hangs below the perch, the body comes up over it into two and a half loops lying on the perch -
    // each loop droops over both sides of the branch - getting smaller and stacking up, the head resting on top)
    P.push([.16, by - .28, .1], [.15, by - .14, .11], [.13, by + br * .2, .1]);
    for (let i = 1; i <= 44; i++) { const k = i / 44, a = PI * .45 + k * 2.4 * TAU, R = lerp(.16, .06, k), x = Math.cos(a) * R * 1.15, z = Math.sin(a) * R;
      const droop = .1 * Math.pow(Math.abs(z) / .16, 1.6), stack = k * rb * 1.6;
      P.push([x, by + br + rb * .1 - droop + stack, z]); }
    const last = P[P.length - 1];
    const headPath = (lift, turn) => [[last[0] * .5, by + br + rb * 2.6 + lift * .3, last[2] * .5], [.03 + turn * .02, by + br + rb * 2.9 + lift, .04 + turn * .03], [.1 + turn * .02, by + br + rb * 2.7 + lift * 1.2, .11 + turn * .06]];
    const path = (t) => { const ph = (t % 19) / 19, env = clamp(Math.sin(clamp((ph - .6) / .35, 0, 1) * PI) * 1.3, 0, 1), turn = env * Math.sin(t * .3), up = env * .03;
      return { key: Math.round(env * 40) + ":" + Math.round(turn * 20), pts: P.concat(headPath(up, turn)).map((q) => [q[0], q[1], q[2], 0, 1, 0]) }; };
    return makeSnakeP18({ rb, fit: true, paint: gtpPaint, eye: ["#d9d2a4", "#8c8a52", true], path, parent: g, cast: true,
      data: { speciesId: "morelia-viridis", name: "Green Tree Python", fact: "Its babies hatch either bright yellow or brick-red - and both kinds turn green later." } });
  })();
  // --- 3. the bookshelf on the left wall, and the young California Kingsnake exploring it
  const SHELF = { x: -RW + .5, z: .35, w: 1.4, h: 1.95, d: .36 };
  const kingSn = (() => {
    const g = new T.Group(); g.position.set(SHELF.x, 0, SHELF.z); g.rotation.y = PI / 2; ROOM.add(g);   // (local +z faces the room)
    const wood = std({ map: BEAM, color: 0xe8cfb2, roughness: .6 }), W = SHELF.w, Hh = SHELF.h, D = SHELF.d, th = .03;
    const boards = [.06, .52, .98, 1.44, Hh];
    [-1, 1].forEach((sd) => g.add(mesh(boxUV(rbox(th, Hh, D, .008, 2), 1.6), wood, sd * (W / 2 - th / 2), Hh / 2, -D / 2)));
    boards.forEach((y) => g.add(mesh(boxUV(rbox(W, th, D, .008, 2), 1.6), wood, 0, y - th / 2, -D / 2)));
    g.add(mesh(new T.BoxGeometry(W - .02, Hh, .01), std({ color: 0x4a3424, roughness: .9 }), 0, Hh / 2, -D + .005, { noCast: true }));
    g.add(mesh(rbox(W, .06, .02, .01, 2), wood, 0, .03, -.005));
    // books: muted cloth and leather colours, different heights and thicknesses, a few leaning, a gap here and there
    const BOOKC = [0x6b2a2a, 0x2f4a3a, 0x2c3a52, 0xa07a38, 0xd8cdb4, 0x5a3c28, 0x7a3a2e, 0x3e5a4a, 0x8a6a4a, 0x4a3a5a, 0xb8a888, 0x2a2a2a];
    const BK = []; srand(91);
    [[.06, -.66, .66], [.52, -.66, .66], [.98, -.66, .64], [1.44, -.66, .2]].forEach((sh, si) => {
      let x = sh[1] + .02;
      while (x < sh[2] - .02) {
        if (rnd() < .12) { x += .06 + rnd() * .1; continue; }
        const tw = .025 + rnd() * .03, hh = (si === 3 ? .16 : .22) + rnd() * .12, dd = .17 + rnd() * .06, lean = x > sh[2] - .12 && rnd() < .5 ? .25 : 0;
        if (x + tw > sh[2] - .02) break;
        BK.push({ x: x + tw / 2 + Math.sin(lean) * hh / 2, y: sh[0] + hh / 2, z: -D + dd / 2 + .02, sx: tw, sy: hh, sz: dd, rz: -lean, c: BOOKC[Math.floor(rnd() * BOOKC.length)] });
        x += tw + .002 + (lean ? hh : 0);
        if (si === 2 && x > -.05 && x < .2) x = .26;   // (an open spot on the top shelf for the lantern)
      }
    });
    // a short stack lying flat on the top shelf
    [[.3, .016, .2, .16], [.29, .016, .19, .15]].forEach((b, i) => BK.push({ x: .42, y: 1.44 + .008 + i * .016, z: -D / 2, sx: b[2], sy: b[1], sz: b[3], c: BOOKC[(i * 5 + 3) % BOOKC.length] }));
    const spine = paint(64, 128, (gg, w, h) => { gg.fillStyle = "#fff"; gg.fillRect(0, 0, w, h); gg.fillStyle = "rgba(0,0,0,.25)"; gg.fillRect(0, 14, w, 3); gg.fillRect(0, h - 18, w, 3); gg.fillStyle = "rgba(255,225,150,.8)"; gg.fillRect(0, 20, w, 2); gg.fillRect(0, h - 24, w, 2); gg.fillRect(w * .3, h * .4, w * .4, 3); });
    const bm = inst(new T.BoxGeometry(1, 1, 1), std({ map: spine, roughness: .75 }), BK);
    BK.forEach((b, i) => bm.setColorAt(i, col(b.c)));
    // a lantern with a candle on the top shelf, two pine cones and a sprig on top of the shelf
    const brass = std({ color: 0x9a7a3a, metalness: .7, roughness: .35 });
    const LY = .98 - 1.36;   // (the lantern stands on the third shelf)
    g.add(mesh(new T.CylinderGeometry(.06, .065, .02, 12), brass, .1, 1.37 + LY, -.16));
    g.add(mesh(new T.CylinderGeometry(.03, .06, .05, 12), brass, .1, 1.565 + LY, -.16));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((q) => g.add(mesh(new T.BoxGeometry(.008, .17, .008), brass, .1 + q[0] * .05, 1.465 + LY, -.16 + q[1] * .05)));
    g.add(mesh(new T.BoxGeometry(.1, .16, .1), new T.MeshStandardMaterial({ color: 0xffe8c0, transparent: true, opacity: .16, roughness: .1, depthWrite: false }), .1, 1.465 + LY, -.16, { noCast: true }));
    g.add(mesh(new T.CylinderGeometry(.022, .022, .07, 10), std({ color: 0xf2e6d0, emissive: 0x6a3410, emissiveIntensity: .3 }), .1, 1.415 + LY, -.16));
    { const fl = new T.Mesh(new T.SphereGeometry(.009, 8, 6), new T.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false })); fl.scale.y = 1.9; fl.position.set(.1, 1.465 + LY, -.16); g.add(fl); }
    glow(g, .1, 1.47 + LY, -.14, .45, 0xffb84a, .5);
    const coneM = std({ color: 0x6a4428, roughness: .8 });
    [[-.32, -.24, .5], [-.22, -.27, -.7]].forEach((p) => { const cg = new T.ConeGeometry(.03, .08, 9, 4); const P = cg.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 1 + .25 * Math.abs(Math.sin(y * 70)); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } cg.computeVertexNormals();
      const m = mesh(cg, coneM, p[0], Hh + .03, p[1]); m.rotation.set(PI / 2, p[2], 0); g.add(m); });
    bake(g); g.add(bm); bm.userData.p18 = "books";   // (instanced books after the bake: bake() keeps only plain meshes and sprites)
    blot(ROOM, SHELF.x + .17, SHELF.z, .6, 1.4, .5);
    // the kingsnake's round: along the middle shelf in front of the books, up round the right-hand side, along the top,
    // down the left-hand side and round its front edge back onto the shelf. Points: [x, y, z, up]
    const yS = .98, yT = Hh, zF = -.06, xi = W / 2 - .07, xo = W / 2 + .012;
    const loop = [
      [-xi + .1, yS, zF, 0, 1, 0], [0, yS, zF + .01, 0, 1, 0], [xi - .1, yS, zF, 0, 1, 0],
      [W / 2 - .02, yS + .04, .03, 0, .4, 1], [xo, yS + .2, -.06, 1, 0, 0], [xo, yS + .5, -.12, 1, 0, 0], [xo, yT - .12, -.16, 1, 0, 0],
      [W / 2 - .06, yT, -.16, 0, 1, 0], [.2, yT, -.12, 0, 1, 0], [-.1, yT, -.1, 0, 1, 0], [-W / 2 + .08, yT, -.16, 0, 1, 0],
      [-xo, yT - .12, -.17, -1, 0, 0], [-xo, yS + .45, -.12, -1, 0, 0], [-xo, yS + .18, -.06, -1, 0, 0], [-W / 2 + .02, yS + .04, .03, 0, .4, 1]
    ];
    // moving: a slow crawl with pauses (it stops, raises its head a little and looks, then goes on)
    // (position from the clock, not summed frame steps, so a slow device sees the same crawl at fewer frames)
    const go = (ph) => ph < 15 ? sm3(0, 1.2, ph) * (1 - sm3(13.6, 15, ph)) : 0;
    const gone = (ph) => { let s = 0; const n = 30, h = Math.min(ph, 15) / n; for (let i = 0; i < n; i++) s += go((i + .5) * h) * h; return s; };
    const CYC = gone(15);
    const path = () => ({ key: "loop", closed: true, pts: loop });
    const head = (t, len) => { const c = Math.floor(t / 22); return ((c * CYC + gone(t - c * 22)) * .045) % len + .95; };
    const sn = makeSnakeP18({ rb: .021, len: .95, paint: kingPaint, eye: ["#5a4a3a", "#2a2018", false], path, head, parent: g, cast: false, rough: .45,
      data: { speciesId: "lampropeltis-californiae", name: "California Kingsnake", fact: "It eats rattlesnakes, and proteins in its blood neutralize their venom." } });
    return sn;
  })();
  // keep the old snake's fields for the views that point at it (VIEWS.snake, VIEWS.snakehead)
  SNK.forEach((sn) => sn.update(0));   // (every snake in its first pose - with reduced motion they stay so)
  { const hp = cornSn.headPos().add(plush.position); SNAKE.head = hp; const d = cornSn.dir(); SNAKE.dir = new T.Vector3(d.x, 0, d.z).normalize(); }
  // the per-frame motion: moving snakes every frame, resting ones only when their pose changes; nothing with reduced motion
  P18T.push((t, rm) => {
    if (rm || OUT.visible) return;
    SNK.forEach((sn) => { sn.update(t); flick(sn, t); });
    if (SNK.length) shDirty = shDirty || false;
  });
  void gtpSn; void kingSn;
  // ===== /P18 cabinart =====
  // ===== P18 cabinux: the three snakes can be tapped (the page shows their info card) =====
  const SNAKE_BY = {};
  [cornSn, gtpSn, kingSn].forEach((sn) => { const d = sn && sn.grp && sn.grp.userData; if (!d || !d.speciesId) return; SNAKE_BY[d.speciesId] = sn; pickable(sn.grp, "snake", d.speciesId); });
  function snakeHead(id) {   // a point just above its head, in the room (the info card and the hover label sit there)
    const sn = SNAKE_BY[id]; if (!sn) return null; const h = sn.headPos(); if (!h) return null;
    sn.grp.updateWorldMatrix(true, false); return sn.grp.localToWorld(h).add(new T.Vector3(0, .1, 0));
  }
  // ===== /P18 cabinux =====

  /* ---------------- the Advent board (left of the fireplace) ---------------- */
  const ADV = { x: .05, y: 2.1, z: -RD + .12, w: 1.25, h: 1.45 };
  let advTex = null, advState = { days: [], today: 0 };
  const advent = new T.Group(); advent.position.set(ADV.x, ADV.y, ADV.z); ROOM.add(advent);
  (function buildAdvent() {
    advent.add(mesh(rbox(ADV.w + .14, ADV.h + .14, .08, .04, 4), std({ color: 0x6e4224, roughness: .6 }), 0, 0, 0));
    advTex = paint(512, 600, () => {});
    const face = new T.Mesh(new T.PlaneGeometry(ADV.w, ADV.h), std({ map: advTex, roughness: .7 })); face.position.z = .045; advent.add(face);
    const sp = mesh(new T.CylinderGeometry(.015, .015, .5, 6), std({ color: 0x3b2a1a }), 0, ADV.h / 2 + .25, -.02); advent.add(sp);
    const nail = new T.Mesh(new T.SphereGeometry(.04, 8, 6), std({ color: 0xd8b25a, metalness: .8, roughness: .3 })); nail.position.set(0, ADV.h / 2 + .5, 0); advent.add(nail);
    [-1, 1].forEach((sd) => { const st = mesh(new T.CylinderGeometry(.008, .008, .7, 4), std({ color: 0xc8b48a }), sd * .3, ADV.h / 2 + .27, .0); st.rotation.z = sd * .9; advent.add(st); });
    const b = bow3d(std({ color: 0xc42638, roughness: .45 }), .16); b.position.set(0, ADV.h / 2 + .05, .1); advent.add(b);
    advent.traverse((o) => { if (o.isMesh) o.userData.pick = ["advent", "advent"]; }); picks.push(advent);
    drawAdvent();
  })();
  function drawAdvent() {
    const c = advTex.image, g = c.getContext("2d"), w = c.width, h = c.height;
    g.fillStyle = "#1f5c3d"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,.05)"; for (let x = 0; x < w; x += 18) g.fillRect(x, 0, 2, h);
    g.fillStyle = "#f6e7c4"; g.font = "700 46px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Advent", w / 2, 44);
    const cols = 4, rows = 6, cw = 104, chh = 80, x0 = (w - cols * cw - (cols - 1) * 14) / 2, y0 = 96;
    for (let d = 1; d <= 24; d++) {
      const i = d - 1, x = x0 + (i % cols) * (cw + 14), y = y0 + Math.floor(i / cols) * (chh + 4);
      const done = advState.days.indexOf(d) >= 0, today = d === advState.today;
      g.fillStyle = done ? "#e8b75a" : today ? "#c42638" : "#f3ead8"; g.beginPath(); g.roundRect(x, y, cw, chh - 6, 10); g.fill();
      g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 3; g.stroke();
      g.fillStyle = done ? "#5a3a10" : today ? "#fff3d0" : "#8a2030"; g.font = "700 36px Inter, Arial, sans-serif"; g.fillText(String(d), x + cw / 2, y + chh / 2 - 2);
      if (done) { g.fillStyle = "#fff6d8"; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 6 : 13, a = -PI / 2 + k / 10 * TAU; g.lineTo(x + cw - 18 + Math.cos(a) * r, y + 18 + Math.sin(a) * r); } g.fill(); }
    }
    advTex.needsUpdate = true; dirty = true;
  }

  /* ---------------- the presents ---------------- */
  // wrapping papers (v6.99): one palette for every present - cranberry, evergreen, warm gold, cream, deep blue and a
  // brown kraft paper - with tasteful patterns: pinstripes, tartan, snowflakes, stars, holly, polka dots and SnakeList's
  // own touches (overlapping snake scales, and little wavy snakes). Each paper gets fine fibres and a soft sheen.
  // [ground, pattern, kind, accent, ribbon]
  const PAPERS = [
    // (cabin2) bright stylized game papers: a solid festive colour with ONE bold simple pattern and a ribbon in a
    // contrasting colour (no tartan, no cream: those read as old blankets under the tree). SnakeList touches stay -
    // snake-scale paper and little wavy snakes.
    ["#d42a3c", "#ffffff", "dots", "#ffd0d6", 0xf2c14e], ["#1d9a5c", "#ffd25e", "star", "#7fe0a8", 0xd42a3c], ["#2a62c8", "#ffffff", "flake", "#a9c8ff", 0xfff6ea], ["#f0b636", "#d42a3c", "candy", "#fff1c8", 0xd42a3c],
    ["#7a43c9", "#ffd25e", "dots", "#b48af0", 0x2fd0b0], ["#15a08e", "#ffffff", "zigzag", "#8ff0de", 0xd42a3c], ["#f7f3ea", "#d42a3c", "candy", "#ffd0d6", 0x1d9a5c], ["#c71f37", "#ffd25e", "flake", "#ff8a98", 0x1d9a5c],
    ["#1d3c94", "#ffd25e", "scales", "#2c54b8", 0xf2c14e], ["#2f9a4a", "#ffffff", "stripe", "#a6e8b4", 0xf2c14e], ["#8fd0f2", "#ffffff", "snake", "#2a62c8", 0xd42a3c], ["#e2532e", "#fff1c8", "star", "#ffb08a", 0x2a62c8]
  ];
  const PAPER_TEX = {};
  function paperTex(i, grey) {
    const key = i + (grey ? "g" : "");
    if (PAPER_TEX[key]) return PAPER_TEX[key];
    const P = PAPERS[i % PAPERS.length];
    return (PAPER_TEX[key] = paint(256, 256, (g, w, h) => {
      g.fillStyle = P[0]; g.fillRect(0, 0, w, h);
      g.fillStyle = P[1]; g.strokeStyle = P[1]; g.lineCap = "round"; g.lineJoin = "round";
      const star = (x, y, r1, r2) => { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? r2 : r1, a = -PI / 2 + k / 10 * TAU; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); };
      const K = P[2];
      if (K === "dots") { for (let y = 16, r = 0; y < h + 16; y += 32, r++) for (let x = (r % 2) * 16 + 16; x < w + 16; x += 32) { g.beginPath(); g.arc(x % w, y % h, 6.5, 0, TAU); g.fill(); }
        g.fillStyle = P[3]; for (let y = 32, r = 0; y < h; y += 32, r++) for (let x = (r % 2) * 16; x < w; x += 32) { g.beginPath(); g.arc(x + 16, y, 2, 0, TAU); g.fill(); } }
      else if (K === "star") { for (let y = 32, r = 0; y < h + 32; y += 64, r++) for (let x = (r % 2) * 32 + 16; x < w + 32; x += 64) star(x % w, y % h, 15, 6.4);
        g.fillStyle = P[3]; for (let y = 0, r = 0; y < h; y += 64, r++) for (let x = (r % 2) * 32 + 48; x < w + 32; x += 64) { g.beginPath(); g.arc(x % w, y, 3, 0, TAU); g.fill(); } }
      else if (K === "flake") { g.lineWidth = 4;
        for (let y = 32, r = 0; y < h + 32; y += 64, r++) for (let x = (r % 2) * 32 + 32; x < w + 32; x += 64) for (let a = 0; a < 6; a++) { const c = Math.cos(a * PI / 3), sn = Math.sin(a * PI / 3), X = x % w, Y = y % h; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + c * 17, Y + sn * 17); g.moveTo(X + c * 10, Y + sn * 10); g.lineTo(X + c * 10 + Math.cos(a * PI / 3 + .9) * 6, Y + sn * 10 + Math.sin(a * PI / 3 + .9) * 6); g.moveTo(X + c * 10, Y + sn * 10); g.lineTo(X + c * 10 + Math.cos(a * PI / 3 - .9) * 6, Y + sn * 10 + Math.sin(a * PI / 3 - .9) * 6); g.stroke(); }
        g.fillStyle = P[3]; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i * 73 + 40) % w, (i * 151 + 10) % h, 2.4, 0, TAU); g.fill(); } }
      else if (K === "candy") { g.save(); g.translate(w / 2, h / 2); g.rotate(-PI / 4); for (let x = -w; x < w; x += 45.25) { g.fillStyle = P[1]; g.fillRect(x, -h, 17, h * 2); g.fillStyle = P[3]; g.fillRect(x + 23, -h, 5, h * 2); } g.restore(); }
      else if (K === "zigzag") { g.lineWidth = 9; for (let y = 20; y < h + 20; y += 42.67) { g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + ((x / 32) % 2 ? 12 : -12)); g.stroke(); }
        g.strokeStyle = P[3]; g.lineWidth = 3; for (let y = 41; y < h + 20; y += 42.67) { g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + ((x / 32) % 2 ? 6 : -6)); g.stroke(); } }
      else if (K === "stripe") { for (let x = 0; x < w; x += 64) { g.fillStyle = P[1]; g.fillRect(x + 8, 0, 20, h); g.fillStyle = P[3]; g.fillRect(x + 40, 0, 6, h); } }
      else if (K === "scales") {
        // SnakeList's scales: overlapping rounded scales in rows (the snake-skin pattern), a bright edge and a highlight
        const sw = 32, sh = 22;
        for (let row = -1, y = h + sh; y > -sh; row++, y -= sh) for (let x = (row % 2) * sw / 2 - sw; x < w + sw; x += sw) {
          g.fillStyle = P[3]; g.beginPath(); g.ellipse(x, y, sw * .52, sh * 1.05, 0, PI, TAU); g.fill();
          g.strokeStyle = P[1]; g.lineWidth = 2.6; g.beginPath(); g.ellipse(x, y, sw * .52, sh * 1.05, 0, PI, TAU); g.stroke();
          g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y - 4, sw * .3, sh * .6, 0, PI * 1.15, PI * 1.6); g.stroke();
        } }
      else if (K === "snake") {
        // little SnakeList snakes: a wavy body with a round head and a tiny tongue, in rows
        for (let y = 32, r = 0; y < h + 32; y += 64, r++) for (let x0 = (r % 2) * 64 - 20; x0 < w + 40; x0 += 128) {
          g.strokeStyle = P[1]; g.lineWidth = 8; g.beginPath(); for (let k = 0; k <= 20; k++) { const t = k / 20, x = x0 + t * 80, yy = y + Math.sin(t * TAU * 1.25) * 8 * (.4 + t * .6); k ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke();
          const hx = x0 + 85, hy = y + Math.sin(TAU * 1.25) * 8; g.fillStyle = P[1]; g.beginPath(); g.ellipse(hx, hy, 8.5, 6.5, 0, 0, TAU); g.fill();
          g.strokeStyle = P[4] === 0xd42a3c ? "#d42a3c" : P[3]; g.lineWidth = 2; g.beginPath(); g.moveTo(hx + 8, hy); g.lineTo(hx + 13, hy); g.lineTo(hx + 15, hy - 2.5); g.moveTo(hx + 13, hy); g.lineTo(hx + 15, hy + 2.5); g.stroke();
          g.fillStyle = P[3]; g.beginPath(); g.arc(hx + 3, hy - 1.8, 1.6, 0, TAU); g.fill();
        } }
      // a soft painted sheen and a very fine fibre (the paper is never flat colour)
      srand(7 + i); for (let k = 0; k < 300; k++) { g.fillStyle = "rgba(" + (rnd() < .5 ? "255,250,240" : "0,0,0") + "," + (rnd() * .04) + ")"; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1); }
      const sh = g.createLinearGradient(0, 0, w, h); sh.addColorStop(0, "rgba(255,255,255,.08)"); sh.addColorStop(.5, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.06)"); g.fillStyle = sh; g.fillRect(0, 0, w, h);
      if (grey) { const d = g.getImageData(0, 0, w, h), a = d.data; for (let k = 0; k < a.length; k += 4) { const l = a[k] * .3 + a[k + 1] * .59 + a[k + 2] * .11; a[k] = lerp(a[k], l, .7) * .72; a[k + 1] = lerp(a[k + 1], l, .7) * .72; a[k + 2] = lerp(a[k + 2], l, .7) * .75; } g.putImageData(d, 0, 0); }
    }, { repeat: [1, 1] }));
  }
  // paper laid on a box like real wrapping: the pattern keeps the same size on every face (projected, not stretched)
  function boxUV(geo, k) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k); else if (ax >= az) uv.setXY(i, p.getZ(i) * k, p.getY(i) * k); else uv.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    return geo;
  }
  const tagTex = {};
  function dayTag(d) {
    if (tagTex[d]) return tagTex[d];
    return (tagTex[d] = paint(128, 96, (g, w, h) => {
      g.fillStyle = "#f8efdc"; g.beginPath(); g.moveTo(22, 4); g.lineTo(w - 6, 4); g.lineTo(w - 6, h - 4); g.lineTo(22, h - 4); g.lineTo(4, h / 2); g.closePath(); g.fill();
      g.strokeStyle = "#b8913f"; g.lineWidth = 4; g.stroke(); g.fillStyle = "#b8913f"; g.beginPath(); g.arc(20, h / 2, 6, 0, TAU); g.fill();
      g.fillStyle = "#8a1f2c"; g.font = "800 52px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(d), 72, h / 2 + 3);
    }));
  }
  // where the 24 presents sit: today's big one out in front, the others around the tree (by day), a few stacked
  const SLOTS = [];
  (function slots() {
    const cx = TREE.x, cz = TREE.z;
    // [angle (0 = towards the camera, + = right), distance, w, h, d, stackOn]
    const S = [
      [-.95, 1.55, .5, .42, .46], [-.55, 1.6, .36, .68, .36], [-.15, 1.5, .4, .34, .48], [.18, 1.6, .52, .4, .44], [.5, 1.55, .38, .46, .38],
      [.82, 1.5, .46, .36, .46], [1.15, 1.45, .42, .4, .4], [1.45, 1.4, .62, .3, .5], [-1.3, 1.5, .42, .38, .42], [-1.65, 1.45, .48, .4, .44],
      [-.75, 2.15, .36, .3, .36], [-.3, 2.4, .4, .32, .4], [.65, 2.2, .34, .3, .34], [1.0, 2.05, .4, .3, .4], [-1.1, 2.05, .34, .36, .34],
      [-.55, 1.6, .3, .24, .3, 1], [.18, 1.6, .32, .22, .32, 3], [.82, 1.5, .28, .22, .28, 5], [-1.65, 1.45, .3, .24, .3, 9], [1.45, 1.4, .3, .22, .3, 7],
      [1.8, 1.3, .44, .36, .4], [-2.0, 1.35, .4, .34, .4], [2.15, 1.75, .36, .3, .36]
    ];
    S.forEach((s, i) => {
      const a = s[0] + .55, r = s[1];   // turned a little so the "front" faces the room's middle
      let x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, y = 0;
      if (s[5] != null) { const b = SLOTS[s[5]]; x = b.x + .03; z = b.z + .02; y = b.y + b.h; }
      SLOTS.push({ x, y, z, w: s[2], h: s[3], d: s[4], ry: (s[0] * .4) + (i % 3 - 1) * .2, hero: false });
    });
    SLOTS.unshift({ x: -.98, y: 0, z: -.5, w: .72, h: .56, d: .66, ry: .35, hero: true });   // today's
    // a stacked present can't sit on an opened (lidless) box: give each one a free spot on the floor to use then
    const taken = SLOTS.filter((o) => !o.y).concat([{ x: .55, z: .05, w: .5, d: .48 }, { x: -4.35, z: -3.45, w: .6, d: .6 }]);   // + the countdown's gold one, the lamp
    const free = (x, z, rr) => Math.abs(x) < RW - .4 && Math.abs(z) < RD - .4 && Math.hypot(x - cx, z - cz) > 1.15 &&
      taken.every((o) => Math.hypot(o.x - x, o.z - z) > rr + Math.max(o.w, o.d) * .62);
    S.forEach((s, i) => {
      if (s[5] == null) return;
      const sl = SLOTS[i + 1], rr = Math.max(sl.w, sl.d) * .62;
      sl.base = SLOTS[s[5] + 1];
      for (const dr of [.45, .55, .7, .3, .85, 1]) for (const da of [0, .18, -.18, .32, -.32, .45, -.45]) {
        if (sl.alt) continue;
        const a = s[0] + .55 + da, r = s[1] + dr, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
        if (free(x, z, rr)) { sl.alt = { x, y: 0, z, w: sl.w, h: sl.h, d: sl.d, ry: sl.ry, hero: false }; taken.push(sl.alt); }
      }
    });
  })();
  // the countdown's surprise present (an easter egg): a gold one on the rug, apart from the 24
  const EGG_SLOT = { x: .55, y: 0, z: .05, w: .5, h: .4, d: .48, ry: -.45, egg: true };
  const GOLD = paint(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#f6d36b"); gr.addColorStop(.5, "#e0a92e"); gr.addColorStop(1, "#f9df8a"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "#fff6cf"; for (let y = 20; y < h; y += 52) for (let x = (y / 52 % 2) * 26 + 14; x < w; x += 52) { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 10, a = -PI / 2 + k / 10 * TAU; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } });
  const giftsG = new T.Group(); ROOM.add(giftsG);
  const GIFTS = {};   // day -> { g, st, parts }
  // satin ribbon: a soft sheen, never shiny plastic (one material per colour, shared)
  const RIBM = {}; const ribMat = (c) => RIBM[c] || (RIBM[c] = std({ color: c, roughness: .3, metalness: .22, envMapIntensity: 1.1 }));
  const inM = std({ color: 0x8a5a2e, roughness: .9 }), tissueM = std({ color: 0xf6ead2, roughness: .95, side: T.DoubleSide });
  function giftMesh(day, slot, st) {
    const g = new T.Group(), wrapped = st !== "claimed", grey = st === "missed" || st === "closed";
    const pi = (day * 5 + 3) % PAPERS.length, w = slot.w, h = slot.h, d = slot.d;
    const PP = PAPERS[pi];
    const paper = slot.egg ? std({ map: GOLD, roughness: .3, metalness: .55 }) : std({ map: paperTex(pi, grey), roughness: day % 4 ? .5 : .34, metalness: day % 4 ? .02 : .12, color: st === "locked" ? 0xe8e8e8 : 0xffffff, envMapIntensity: .7 });   // (v7.05) satin paper
    const rm = slot.egg ? ribMat(0x9e1b32) : ribMat(grey ? 0x8a8478 : PP[4]);
    const lidH = Math.min(.1, h * .2), UVK = 2.3;
    const parts = { paper };
    if (wrapped) {
      // (v6.99) crisp boxes with a small bevel (not pillowy), paper laid on at one scale, flat satin ribbons that sit
      // just proud of the paper, and a modelled bow
      const bh = h - lidH * .55;
      const box = new T.Mesh(boxUV(rbox(w, bh, d, .016, 3), UVK), paper); box.position.y = bh / 2; box.castShadow = box.receiveShadow = true; g.add(box); parts.box = box;
      const lid = new T.Group(); lid.position.y = h - lidH; g.add(lid); parts.lid = lid;
      const lm = new T.Mesh(boxUV(rbox(w + .022, lidH, d + .022, .014, 3), UVK), paper); lm.position.y = lidH / 2; lm.castShadow = true; lid.add(lm);
      const rw = clamp(Math.min(w, d) * .15, .042, .07), rt = .006;
      const r1 = new T.Mesh(rbox(w + rt * 2, bh + rt, rw, .003, 2), rm); r1.position.y = bh / 2; g.add(r1);
      const r2 = new T.Mesh(rbox(rw, bh + rt, d + rt * 2, .003, 2), rm); r2.position.y = bh / 2; g.add(r2);
      const r3 = new T.Mesh(rbox(w + .022 + rt * 2, lidH + rt, rw, .003, 2), rm); r3.position.y = lidH / 2; lid.add(r3);
      const r4 = new T.Mesh(rbox(rw, lidH + rt, d + .022 + rt * 2, .003, 2), rm); r4.position.y = lidH / 2; lid.add(r4);
      parts.ribbons = [r1, r2];
      const bs = clamp(Math.min(w, d) * .44, .12, .25) * (rw / .055);   // (v7.05) fuller bows
      const bw = bow3d(rm, bs, true); bw.position.y = lidH + .002; bw.rotation.y = (day % 3 - 1) * .35; lid.add(bw); parts.bow = bw;
      // the day's paper tag on the front
      if (!slot.egg) {
        const tg = new T.Mesh(new T.PlaneGeometry(.17, .127), new T.MeshStandardMaterial({ map: dayTag(day), roughness: .8, transparent: true, alphaTest: .3 }));
        tg.position.set(w * .2, h * .55, d / 2 + .012); tg.rotation.z = -.12; g.add(tg); parts.tag = tg;
      }
      // tears in the paper (shown one more each tug)
      parts.tears = [];
      for (let k = 0; k < 3; k++) {
        const tt = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ map: TEAR, transparent: true, alphaTest: .4, roughness: .9 }));
        tt.visible = false; g.add(tt); parts.tears.push(tt);
      }
      parts.tears[0].position.set(-w * .22, h * .35, d / 2 + .014); parts.tears[0].scale.set(w * .34, h * .3, 1); parts.tears[0].rotation.z = .5;
      parts.tears[1].position.set(w * .5 + .014, h * .45, -d * .05); parts.tears[1].rotation.y = PI / 2; parts.tears[1].scale.set(d * .5, h * .45, 1);
      parts.tears[2].position.set(w * .1, h * .3, d / 2 + .016); parts.tears[2].scale.set(w * .7, h * .5, 1); parts.tears[2].rotation.z = -.3;
    } else {
      // opened: an open box (cardboard inside) with tissue paper puffing out, the lid leaning against it, torn paper bits
      const t = .03, bh = h * .85;
      const sides = [[0, bh / 2, d / 2 - t / 2, w, bh, t], [0, bh / 2, -d / 2 + t / 2, w, bh, t], [w / 2 - t / 2, bh / 2, 0, t, bh, d], [-w / 2 + t / 2, bh / 2, 0, t, bh, d], [0, t / 2, 0, w, t, d]];
      sides.forEach((s) => { const m = new T.Mesh(boxUV(new T.BoxGeometry(s[3], s[4], s[5]), UVK), [paper, paper, inM, paper, paper, paper]); m.position.set(s[0], s[1], s[2]); m.castShadow = m.receiveShadow = true; g.add(m); });
      const inner = new T.Mesh(new T.BoxGeometry(w - t * 2.2, bh * .98, d - t * 2.2), std({ color: 0x9a6a3c, roughness: .95, side: T.BackSide })); inner.position.y = bh / 2 + .01; g.add(inner);
      srand(day * 13);
      // (v6.99) tissue paper: a few thin crinkled sheets fanning up out of the box (was white blobs)
      for (let k = 0; k < 4; k++) {
        const tg = new T.PlaneGeometry(1, 1, 6, 5), P = tg.attributes.position;
        for (let v = 0; v < P.count; v++) { const x = P.getX(v), y = P.getY(v); P.setZ(v, (rnd() - .5) * .12 + Math.sin(x * 9 + k) * .04 * (y + .5)); P.setX(v, x * (1 - (y + .5) * .25)); }
        tg.computeVertexNormals(); tg.translate(0, .5, 0);
        const ts = new T.Mesh(tg, tissueM); ts.scale.set(w * .62, h * .5, 1); ts.position.set((k - 1.5) * w * .14, bh * .55, (k % 2 - .5) * d * .3); ts.rotation.set((k % 2 - .5) * .5, k * .7, (k - 1.5) * .22); g.add(ts);
      }
      const lid = new T.Mesh(boxUV(rbox(w + .022, lidH, d + .022, .014, 3), UVK), paper); lid.position.set(w * .5 + .1, d * .45, .05); lid.rotation.set(0, 0, PI / 2 - .35); lid.castShadow = true; g.add(lid);
      const sc = new T.Mesh(rbox(Math.min(.09, w * .2), .015, d * 1.4, .005, 2), rm); sc.position.set(-w * .65, .01, d * .1); sc.rotation.y = .7; g.add(sc);
      if (slot.egg) {   // the surprise: a little gold snake figurine, coiled, beside its box
        const pts = []; for (let k = 0; k <= 50; k++) { const t = k / 50, a = t * TAU * 1.5, r = .12 - t * .05; pts.push(new T.Vector3(Math.cos(a) * r, .03 + t * .14, Math.sin(a) * r)); }
        const gm = std({ color: 0xffcf4a, metalness: .85, roughness: .22, emissive: 0x553300, emissiveIntensity: .35 });
        const fig = new T.Group(); fig.position.set(-w * .2, 0, d * .75); g.add(fig);
        fig.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .03, 10), gm));
        const hd = new T.Mesh(new T.SphereGeometry(.045, 14, 10), gm); hd.scale.set(1.3, .9, 1); hd.position.copy(pts[50]).add(new T.Vector3(0, .02, 0)); fig.add(hd);
        glow(fig, 0, .12, 0, .5, 0xffd27a, .35);
      }
    }
    // a present that won't move (not today's, not the surprise) is baked into one mesh per material: ~4 draws, not ~15-35
    if (st !== "open" && !slot.egg) { bake(g); for (const k in parts) if (k !== "paper") delete parts[k]; }
    g.position.set(slot.x, slot.y, slot.z); g.rotation.y = slot.ry;
    g.traverse((o) => { if (o.isMesh) o.userData.pick = ["gift", day]; });
    return { g, parts };
  }
  function bake(g) {
    g.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(g.matrixWorld).invert(), by = new Map(), drop = [];
    const shown = (o) => { for (let p = o; p && p !== g; p = p.parent) if (!p.visible) return false; return true; };
    const take = (mat, geo, a, n) => {
      if (!by.has(mat)) by.set(mat, { p: [], n: [], u: [] });
      const B = by.get(mat), P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
      for (let i = a; i < a + n; i++) { B.p.push(P.getX(i), P.getY(i), P.getZ(i)); B.n.push(N.getX(i), N.getY(i), N.getZ(i)); B.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
    };
    g.traverse((o) => {
      if (o === g) return;
      if (!o.isMesh || o.isInstancedMesh) { if (o.isSprite || o.isPoints) drop.push(o); return; }
      if (!shown(o)) return;
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const n = geo.attributes.position.count;
      if (Array.isArray(o.material)) (geo.groups.length ? geo.groups : [{ start: 0, count: n, materialIndex: 0 }]).forEach((gr) => take(o.material[gr.materialIndex], geo, gr.start, Math.min(gr.count, n - gr.start)));
      else take(o.material, geo, 0, n);
      geo.dispose();
    });
    const keep = drop.filter((o) => shown(o)); keep.forEach((o) => g.attach(o));
    [...g.children].forEach((c) => { if (keep.indexOf(c) < 0) { g.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } });
    by.forEach((B, mat) => {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(B.p, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(B.n, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(B.u, 2));
      const m = new T.Mesh(geo, mat); m.castShadow = !mat.transparent; m.receiveShadow = true; g.add(m);
    });
  }
  const TEAR = paint(128, 128, (g, w, h) => {
    // a jagged hole in wrapping paper: cardboard inside, a curled white paper edge
    g.translate(w / 2, h / 2);
    const pts = []; srand(8); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = 40 + rnd() * 18; pts.push([Math.cos(a) * r, Math.sin(a) * r * .75]); }
    g.fillStyle = "#fffaf0"; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] * 1.12, p[1] * 1.12) : g.moveTo(p[0] * 1.12, p[1] * 1.12)); g.closePath(); g.fill();
    g.fillStyle = "#b07a44"; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    g.strokeStyle = "rgba(90,50,20,.5)"; g.lineWidth = 2; for (let y = -30; y < 30; y += 9) { g.beginPath(); g.moveTo(-34, y); g.lineTo(34, y); g.stroke(); }
  });
  let giftKey = "";
  function setGifts(list) {
    const key = JSON.stringify(list);
    if (key === giftKey) return; giftKey = key; shDirty = true;
    const hero = list.filter((g) => g.hero)[0], others = list.filter((g) => !g.hero);
    const pairs = []; if (hero) pairs.push([SLOTS[0], hero]); others.forEach((g, i) => { if (SLOTS[i + 1]) pairs.push([SLOTS[i + 1], g]); });
    list.filter((g) => g.egg).forEach((g) => pairs.push([EGG_SLOT, g]));
    // a present stacked on one that has been opened moves down to its own spot on the floor
    pairs.forEach((p) => { if (p[0].base && p[0].alt && pairs.some((q) => q[0] === p[0].base && q[1].st === "claimed")) p[0] = p[0].alt; });
    const keep = {}; pairs.forEach((p) => { keep[p[1].d] = 1; });
    Object.keys(GIFTS).forEach((d) => { if (!keep[d]) { const o = GIFTS[d]; giftsG.remove(o.g); o.blot && ROOM.remove(o.blot); delete GIFTS[d]; } });
    pairs.forEach((p) => {
      const slot = p[0], g = p[1], old = GIFTS[g.d];
      const look = g.st === "claimed" ? "claimed" : g.st;
      if (old && old.look === look && old.slot === slot && !old.reset) { old.st = g.st; return; }
      if (old) { giftsG.remove(old.g); old.blot && ROOM.remove(old.blot); }
      const made = giftMesh(g.d, slot, g.st);
      giftsG.add(made.g);
      GIFTS[g.d] = { g: made.g, parts: made.parts, st: g.st, look, slot, hero: !!g.hero, tug: 0, blot: slot.y ? null : blot(ROOM, slot.x, slot.z, slot.w * 1.9, slot.d * 1.9, .55) };
      made.g.userData.base = made.g.position.clone();
    });
    heroSpark.visible = !!hero && hero.st === "open" && !reduced();
    heroFx.visible = !!hero && hero.st === "open";
    rebuildPicks(); dirty = true;
  }
  function rebuildPicks() { picksAll = picks.concat(Object.keys(GIFTS).map((d) => GIFTS[d].g)); SOLIDS = null; }   // (P18 cabinux: the presents hide labels too)
  let picksAll = picks.slice();
  // the today's-present light: a soft warm pool on the floor under it
  const heroGlow = blot(ROOM, SLOTS[0].x, SLOTS[0].z, 1.9, 1.9, 0);
  heroGlow.material = new T.MeshBasicMaterial({ map: GLOW, color: 0xffc070, transparent: true, opacity: .32, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  const heroFx = new T.Group(); heroFx.position.set(SLOTS[0].x, SLOTS[0].y || 0, SLOTS[0].z); heroFx.visible = false; ROOM.add(heroFx);
  const heroHalo = glow(heroFx, 0, SLOTS[0].h * .5, 0, 2.1, 0xffc46a, .3);
  heroHalo.raycast = () => {};   // (the page puts its own "Today - Tap to open" label over it)
  const heroSpark = (() => {
    const P = [], PH = []; srand(77);
    for (let i = 0; i < 22; i++) { const a = rnd() * TAU, r = .35 + rnd() * .35; P.push(Math.cos(a) * r, rnd(), Math.sin(a) * r); PH.push(rnd()); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("ph", new T.Float32BufferAttribute(PH, 1));
    const m = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, map: { value: GLOW }, px: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: "attribute float ph; uniform float t; uniform float px; varying float va; void main(){ vec3 p=position; float k=fract(t*.18+ph); p.y=.1+k*1.25; p.x*=1.0-k*.35; p.z*=1.0-k*.35; va=sin(k*3.14159)*(.55+.45*sin(t*3.0+ph*20.0)); vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=px*15.0/-mv.z; gl_Position=projectionMatrix*mv; }",
      fragmentShader: "uniform sampler2D map; varying float va; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vec3(1.0,.82,.45)*a*va, a*va); }" });
    const pts = new T.Points(g, m); pts.position.set(SLOTS[0].x, SLOTS[0].y || 0, SLOTS[0].z); pts.renderOrder = 6; pts.frustumCulled = false; pts.visible = false; ROOM.add(pts); return pts;
  })();

  /* ---------------- the exterior: the snowy cabin at night (or by day), pines, lanterns, a path to the door ---------------- */
  const door = new T.Group();
  const doorLeaf = new T.Group();
  let skyMat = null;
  const EXTL = new T.Group(); scene.add(EXTL);   // the outdoor lights (always in the scene; see showOut)
  (function exterior() {
    // the ground: soft snow
    const gg = new T.PlaneGeometry(120, 120, 60, 60); gg.rotateX(-PI / 2);
    const gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); const d = Math.hypot(x, z - 2); gp.setY(i, d < 9 ? -.02 : Math.sin(x * .3) * Math.cos(z * .25) * .35 + (d - 9) * .03); }
    gg.computeVertexNormals();
    const snowM = std({ color: 0xdce6fb, roughness: .9 });
    const ground = new T.Mesh(gg, snowM); ground.receiveShadow = true; OUT.add(ground);
    // the path to the door
    const path = new T.Mesh(new T.PlaneGeometry(1.5, 8), std({ color: 0xd8dceb, roughness: .9 })); path.rotation.x = -PI / 2; path.position.set(0, .005, RD + 4.4); OUT.add(path);
    // the roof: snow-covered slabs with a puffy rounded edge, and icicles
    const slope = Math.hypot(RW + .9, RIDGE - WALL_H + .25), ang = Math.atan2(RIDGE - WALL_H + .25, RW + .9);
    const roofM = std({ color: 0x6b3a26, roughness: .85 });
    const ICG = new T.ConeGeometry(.04, .16, 6), ICM = std({ color: 0xdff1ff, roughness: .2, metalness: .1 });
    [-1, 1].forEach((sd) => {
      const sl = new T.Mesh(rbox(slope + .1, .2, RD * 2 + 1.3, .06, 6), roofM); sl.position.set(sd * (RW + .9) / 2, (WALL_H + RIDGE) / 2 + .2, 0); sl.rotation.z = -sd * ang; sl.castShadow = true; OUT.add(sl);
      const sn = new T.Mesh(rbox(slope + .25, .32, RD * 2 + 1.5, .16, 10), snowM); sn.position.set(sd * (RW + .9) / 2, (WALL_H + RIDGE) / 2 + .44, 0); sn.rotation.z = -sd * ang; sn.castShadow = true; OUT.add(sn);
      const IL = []; for (let i = 0; i < 26; i++) { const z = -RD - .5 + i * (RD * 2 + 1) / 25, l = .16 + (i * 37 % 7) * .04; IL.push({ x: sd * (RW + .95), y: WALL_H - .2 - (l - .16) / 2, z, rx: PI, sy: l / .16 }); }
      OUT.add(inst(ICG, ICM, IL, { noCast: true, noReceive: true }));
    });
    // the chimney (above the fireplace, through the back of the roof)
    const chim = new T.Mesh(rbox(1.0, 2.6, .9, .08, 6), std({ map: STONE, color: 0xa99f9a, roughness: .9 })); chim.position.set(FIRE.x, RIDGE - .2, -RD + .6); chim.castShadow = true; OUT.add(chim);
    const chimSnow = new T.Mesh(rbox(1.15, .2, 1.05, .1, 6), snowM); chimSnow.position.set(FIRE.x, RIDGE + 1.12, -RD + .6); OUT.add(chimSnow);
    // the door: a wooden door with a wreath, hinged on the left (it swings in as you arrive)
    door.position.set(-.62, 0, RD + .06); ROOM.add(door);   // (P18 cabinux: in the room's group, so it is there when you turn round inside - it was hidden with the outside, leaving a black hole)
    const DW = 1.24, DH = 2.35;
    doorLeaf.position.set(0, 0, 0); door.add(doorLeaf);
    const dm = std({ color: 0x7e2a24, roughness: .65 });
    const leaf = new T.Mesh(rbox(DW, DH, .1, .03, 4), dm); leaf.position.set(DW / 2, DH / 2, 0); leaf.castShadow = true; doorLeaf.add(leaf);
    [[DW * .5, DH * .72], [DW * .5, DH * .3]].forEach((p) => { const pn = new T.Mesh(rbox(DW * .7, DH * .3, .04, .02, 3), std({ color: 0x7e2c20, roughness: .6 })); pn.position.set(p[0], p[1], .06); doorLeaf.add(pn); pn.position.z = .06; });
    const knob = new T.Mesh(new T.SphereGeometry(.05, 12, 8), std({ color: 0xd8b25a, metalness: .85, roughness: .25 })); knob.position.set(DW - .14, DH * .48, .09); doorLeaf.add(knob);
    const wr = wreath(.34, .11); wr.position.set(DW / 2, DH * .7, .14); doorLeaf.add(wr);   // (cabin2) a fuller wreath with a big bow
    const wb = bow3d(std({ color: 0xc42638, roughness: .45 }), .22); wb.position.set(DW / 2, DH * .7 - .33, .22); doorLeaf.add(wb);
    // door frame
    const fm = std({ color: 0x5a331c, roughness: .8 });
    [[-.07, DH / 2 + .05, .14, DH + .1], [DW + .07, DH / 2 + .05, .14, DH + .1], [DW / 2, DH + .1, DW + .28, .16]].forEach((b) => { const m = new T.Mesh(rbox(b[2], b[3], .4, .04, 4), fm); m.position.set(b[0], b[1], 0); door.add(m); });
    // a little porch roof over the door, with snow, and a lantern
    const pr = new T.Mesh(rbox(2.2, .14, 1.2, .05, 6), roofM); pr.position.set(0, 2.95, RD + .6); pr.rotation.x = .35; OUT.add(pr);
    const ps = new T.Mesh(rbox(2.3, .2, 1.25, .1, 8), snowM); ps.position.set(0, 3.08, RD + .62); ps.rotation.x = .35; OUT.add(ps);
    const lan = new T.Mesh(rbox(.16, .26, .16, .03, 3), new T.MeshBasicMaterial({ color: 0xffd28a, toneMapped: false })); lan.position.set(.95, 2.3, RD + .3); OUT.add(lan);
    glow(OUT, .95, 2.3, RD + .35, 1.4, 0xffb860, .7);
    // (v7.02) the lantern's light: lent by the fire's light while we are outside (see LIGHT_ROLES)
    // two warm windows either side of the door (front wall)
    [-2.9, 2.9].forEach((x) => {
      const wg = new T.Mesh(new T.PlaneGeometry(1.2, 1.1), new T.MeshBasicMaterial({ color: 0xffc070, toneMapped: false })); wg.position.set(x, 1.85, RD + .3); OUT.add(wg);
      const cross = std({ color: 0x5a331c }); [[0, 0, .08, 1.1], [0, 0, 1.2, .08]].forEach((b) => { const m = new T.Mesh(new T.BoxGeometry(b[2], b[3], .05), cross); m.position.set(x + b[0], 1.85 + b[1], RD + .33); OUT.add(m); });
      [[0, .62, 1.45, .14], [0, -.62, 1.55, .16], [-.66, 0, .14, 1.24], [.66, 0, .14, 1.24]].forEach((b) => { const m = new T.Mesh(rbox(b[2], b[3], .2, .04, 3), fm); m.position.set(x + b[0], 1.85 + b[1], RD + .33); OUT.add(m); });
      const sn = new T.Mesh(rbox(1.5, .14, .4, .07, 6), snowM); sn.position.set(x, 1.2, RD + .42); OUT.add(sn);
      glow(OUT, x, 1.85, RD + .5, 2.2, 0xffa850, .45);
      // (v7.02) its warm light on the snow: lent by the tree's light / the room's fill while outside (LIGHT_ROLES)
    });
    // string lights along the front eave
    const P = [], C = [], PH = [], lc = [0xff5d5d, 0xffd34d, 0x5dd0ff, 0x7dff8a, 0xff8cf0].map(col);
    const bulbM = lc.map((c) => new T.MeshBasicMaterial({ color: c, toneMapped: false })), bg = new T.SphereGeometry(.05, 8, 6);
    const EB = bulbM.map(() => []);
    for (let i = 0; i <= 40; i++) { const t = i / 40, x = -RW - .4 + t * (RW * 2 + .8), y = WALL_H + .05 - Math.abs(Math.sin(t * PI * 8)) * .18; const z = RD + .7;
      // follow the roof's front edge (a gable: the lights go up to the ridge)
      const yy = WALL_H + (1 - Math.abs(x) / (RW + .4)) * (RIDGE - WALL_H) + .1 - Math.abs(Math.sin(t * PI * 8)) * .14; void y;
      P.push(x, yy, z); const c = lc[i % lc.length]; C.push(c.r, c.g, c.b); PH.push(Math.random());
      EB[i % bulbM.length].push({ x, y: yy, z }); }
    EB.forEach((L, i) => OUT.add(inst(bg, bulbM[i], L, { noCast: true, noReceive: true })));
    const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(P, 3)); pg.setAttribute("c", new T.Float32BufferAttribute(C, 3)); pg.setAttribute("ph", new T.Float32BufferAttribute(PH, 1));
    const eave = new T.Points(pg, bulbMat.clone()); eave.material.uniforms.map.value = GLOW; eave.material.uniforms.tw.value = 0; eave.userData.px = 2.4; OUT.add(eave); extPts.push(eave);
    // the front gable's face (above the wall logs is already logs) + snowy pines around
    const pine = (x, z, s) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); OUT.add(g);
      const pm = std({ color: 0x1f5a3c, roughness: .85 }), sm = snowM;
      g.add(mesh(new T.CylinderGeometry(.12, .16, .6, 8), std({ color: 0x4a2c18 }), 0, .3, 0));
      for (let k = 0; k < 4; k++) { const r = 1.25 - k * .27, y = .5 + k * .62; const c = new T.Mesh(new T.ConeGeometry(r, 1.05, 14), pm); c.position.y = y + .5; c.castShadow = true; g.add(c);
        const cap = new T.Mesh(new T.ConeGeometry(r * .78, .5, 14), sm); cap.position.y = y + .72; g.add(cap); }
      return g;
    };
    [[-8, -1, 1.5], [-10.5, 4, 1.8], [8.5, -2, 1.7], [10.5, 3.5, 1.4], [-6.8, 8.5, 1.1], [7, 9.5, 1.2], [-13, -6, 2.2], [13, -7, 2.4], [-4, -10, 2], [5, -11, 2.2], [-15, 6, 1.6], [16, 8, 1.9]].forEach((p) => pine(p[0], p[1], p[2]));
    // lanterns along the path
    [[-1.3, RD + 3], [1.3, RD + 5.5], [-1.3, RD + 8]].forEach((p) => {
      OUT.add(mesh(new T.CylinderGeometry(.04, .05, 1.1, 8), std({ color: 0x2a2a2a, metalness: .5, roughness: .5 }), p[0], .55, p[1]));
      const lb = new T.Mesh(rbox(.18, .22, .18, .03, 3), new T.MeshBasicMaterial({ color: 0xffd08a, toneMapped: false })); lb.position.set(p[0], 1.2, p[1]); OUT.add(lb);
      glow(OUT, p[0], 1.2, p[1], 1.2, 0xffb860, .6);
    });
    // snowbanks
    [[-4, RD + 1.6, 2.4], [4.2, RD + 1.4, 2.6], [-7, RD - 3, 3], [7.5, RD - 4, 3.2]].forEach((b) => { const m = new T.Mesh(new T.SphereGeometry(1, 20, 12), snowM); m.scale.set(b[2], .5, b[2] * .5); m.position.set(b[0], -.1, b[1]); OUT.add(m); });
    // (cabin2) soft snow piled along the eaves and the ridge (puffy lumps that hang a little over the edge), deeper snow
    // on the window sills, warm light from the windows and the door spilling onto the snow, and a ring of distant
    // snowy pines (one instanced draw for the trees and one for their snow) so the cabin sits in a winter forest
    { const SL = [], LG = new T.SphereGeometry(1, 14, 9);
      srand(71);
      [-1, 1].forEach((sd) => { for (let i = 0; i <= 22; i++) { const z = -RD - .7 + i * (RD * 2 + 1.4) / 22; SL.push({ x: sd * (RW + 1.0), y: WALL_H + .06, z, sx: .3 + rnd() * .08, sy: .16 + rnd() * .05, sz: .34 }); } });
      for (let i = 0; i <= 18; i++) { const z = -RD - .6 + i * (RD * 2 + 1.2) / 18; SL.push({ x: (rnd() - .5) * .2, y: RIDGE + .62, z, sx: .42, sy: .2 + rnd() * .05, sz: .4 }); }
      [-2.9, 2.9].forEach((x) => { for (let i = 0; i < 5; i++) SL.push({ x: x - .6 + i * .3, y: 1.28, z: RD + .44, sx: .2, sy: .1 + rnd() * .04, sz: .2 }); });
      OUT.add(inst(LG, snowM, SL, { noCast: true })); }
    [[-2.9, RD + 1.6, 2.4, 2.2], [2.9, RD + 1.6, 2.4, 2.2], [0, RD + 1.7, 2.2, 2.8], [.95, RD + .9, 1.6, 1.6]].forEach((q) => {
      const pool = new T.Mesh(new T.PlaneGeometry(q[2], q[3]), new T.MeshBasicMaterial({ map: GLOW, color: 0xffa04a, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      pool.rotation.x = -PI / 2; pool.position.set(q[0], .02, q[1]); pool.renderOrder = 2; OUT.add(pool); });
    // (cabin2) and a soft warm halo round each lit window, so the light reads from far away
    [-2.9, 2.9].forEach((x) => glow(OUT, x, 1.85, RD + .55, 3.4, 0xffb060, .32));
    { const PG = [], parts = [];
      const trunk = new T.CylinderGeometry(.12, .16, .6, 6); trunk.translate(0, .3, 0); parts.push([trunk, 0x4a2c18]);
      for (let k = 0; k < 4; k++) { const r = 1.25 - k * .27, y = .5 + k * .62; const c = new T.ConeGeometry(r, 1.05, 9); c.translate(0, y + .5, 0); parts.push([c, 0x1d4a37]); const cap = new T.ConeGeometry(r * .8, .48, 9); cap.translate(0, y + .74, 0); parts.push([cap, 0xd6e2f6]); }
      const geo = mergeIndexed(parts.map(([g, c]) => { const n = g.attributes.position.count, cc = col(c), a = []; for (let i = 0; i < n; i++) a.push(cc.r, cc.g, cc.b); g.setAttribute("color", new T.Float32BufferAttribute(a, 3)); return g; }));
      srand(83);
      for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 19 + rnd() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r + 2; if (z > 10 && Math.abs(x) < 9) continue; PG.push({ x, y: Math.max(0, Math.hypot(x, z - 2) - 9) * .03 - .1, z, ry: rnd() * TAU, s: 1.4 + rnd() * 1.6 }); }
      OUT.add(inst(geo, std({ vertexColors: true, roughness: .9 }), PG, { noCast: true, noReceive: true })); }
    // the sky: a big dome with a gradient, stars and a moon (or a clear winter day)
    skyMat = new T.ShaderMaterial({ uniforms: { top: { value: col(0x0b1534) }, bot: { value: col(0x3e5a92) } }, side: T.BackSide, depthWrite: false,
      vertexShader: "varying vec3 vp; void main(){ vp=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "varying vec3 vp; uniform vec3 top; uniform vec3 bot; void main(){ float h=clamp(vp.y*1.6+.08,0.0,1.0); gl_FragColor=vec4(mix(bot,top,pow(h,.8)),1.0); }" });
    const sky = new T.Mesh(new T.SphereGeometry(120, 32, 16), skyMat); OUT.add(sky); sky.userData.sky = 1;
    const sp = []; srand(99); for (let i = 0; i < 500; i++) { const a = rnd() * TAU, y = .15 + rnd() * .85, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 110, y * 110, Math.sin(a) * r * 110); }
    const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.Float32BufferAttribute(sp, 3));
    const stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .85, toneMapped: false })); OUT.add(stars); stars.userData.night = 1;
    const moon = new T.Mesh(new T.CircleGeometry(4, 32), new T.MeshBasicMaterial({ color: 0xfff6dc, toneMapped: false })); moon.position.set(-38, 44, -70); moon.lookAt(0, 0, 0); OUT.add(moon); moon.userData.night = 1;
    glow(OUT, -38, 44, -69, 30, 0xbcd0ff, .35).userData.night = 1;
    // smoke from the chimney
    for (let i = 0; i < 6; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: GLOW, color: 0xc8d0e8, transparent: true, opacity: .25, depthWrite: false })); s.position.set(FIRE.x, RIDGE + 1.5 + i * .7, -RD + .6); s.scale.setScalar(.8 + i * .4); s.userData.smoke = i; OUT.add(s); }
  })();

  /* ---------------- falling snow (outside, and seen through the windows) ---------------- */
  function snowField(n, box, size, parent) {
    const P = []; for (let i = 0; i < n; i++) P.push(box[0] + Math.random() * (box[3] - box[0]), box[1] + Math.random() * (box[4] - box[1]), box[2] + Math.random() * (box[5] - box[2]));
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
    const m = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, map: { value: GLOW }, lo: { value: box[1] }, hgt: { value: box[4] - box[1] }, sz: { value: size }, px: { value: 1 } },
      vertexShader: "uniform float t; uniform float lo; uniform float hgt; uniform float sz; uniform float px; void main(){ vec3 p=position; p.y=lo+mod(p.y-lo-t*(.55+fract(p.x*7.1)*.4),hgt); p.x+=sin(t*.7+p.y*1.3+p.z)*.25; vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=px*sz*40.0/-mv.z; gl_Position=projectionMatrix*mv; }",
      fragmentShader: "uniform sampler2D map; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vec3(1.0),a*.9); }",
      transparent: true, depthWrite: false });
    const pts = new T.Points(g, m); pts.frustumCulled = false; parent.add(pts); return pts;
  }
  const snowOut = snowField(1400, [-16, 0, -6, 16, 12, 22], 1.0, OUT);
  const snowWin = snowField(160, [WIN.x - 2.2, .2, -RD - 2.4, WIN.x + 2.2, 4.2, -RD - .4], .8, ROOM);
  const snowWin2 = snowField(140, [RW + .4, .2, WIN2.z - 2.2, RW + 2.4, 4.2, WIN2.z + 2.2], .8, ROOM);

  /* ---------------- lights ---------------- */
  // (v6.99 lighting) inside: the fire is the key - a warm amber direction from the hearth (soft shadows) plus the
  // flickering fire light itself; the tree's fairy lights add a warm glow of their own; cool blue moonlight comes in
  // through the snowy windows (a spot light + soft light shafts); a dim cool sky / warm floor bounce stops anything
  // going black. The old setup lit everything evenly from the front, which made the room flat and orange.
  const hemi = new T.HemisphereLight(0x6f86c6, 0x3a2214, .6); scene.add(hemi);
  const amb = new T.AmbientLight(0xffe2c4, .1); scene.add(amb);
  const key = new T.DirectionalLight(0xffa95e, 1.25); key.position.set(FIRE.x - .2, 2.7, -2.1); key.target.position.set(-1.6, 0, 1.6); scene.add(key, key.target);
  key.castShadow = LV[lv][1]; key.shadow.mapSize.set(LV[lv][2] || 1024, LV[lv][2] || 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -5, near: .3, far: 24 }); key.shadow.bias = -.0005; key.shadow.normalBias = .03; key.shadow.radius = 3;
  scene.fog = new T.FogExp2(0x24160f, .03);   // (one fog for the whole visit: only its colour and density change)
  // a hidden fill so the room's far corners never go black
  const fill = new T.PointLight(0xffcf9e, 4.2, 12, 1.35); fill.position.set(.4, 3.0, 2.6); ROOM.add(fill);
  // (v7.02) fewer lights for every pixel: the outdoor lights (the porch lantern, the two lit windows and a second moon)
  // used to be separate lights, kept in the scene at intensity 0 indoors so the shaders never rebuild - but every
  // lit pixel of the room still paid for them. Now the same three point lights play both parts: indoors the fire, the
  // tree and the fill; outdoors the lantern and the two windows. The number of lights never changes (no rebuilds),
  // the room's pixels light 3 point lights instead of 6, and the moon is the key light itself (one directional, not two).
  const LIGHT_ROLES = [
    [() => fireLight, { c: 0xffb060, i: 7, d: 7, k: 1.6, p: [.95, 2.2, RD + 1.0] }],
    [() => treeLight, { c: 0xffa050, i: 6, d: 5, k: 1.6, p: [-2.9, 1.6, RD + 1.4] }],
    [() => fill, { c: 0xffa050, i: 6, d: 5, k: 1.6, p: [2.9, 1.6, RD + 1.4] }]
  ];
  // k = 1: the outdoor parts, 0: the indoor ones; in between (the walk up to the door) they blend, so the room seen
  // through the opening door is already warmly lit and nothing pops when we step in
  const _lc = new T.Color(), _lv = new T.Vector3();
  function lightRoles(k) {
    k = +k;
    LIGHT_ROLES.forEach(([get, o]) => {
      const l = get(); if (!l) return;
      if (!l.userData.in) l.userData.in = { c: l.color.getHex(), i: l.intensity, d: l.distance, k: l.decay, p: l.position.clone() };
      const v = l.userData.in;
      _lv.set(...o.p); l.parent.worldToLocal(_lv);
      l.color.set(v.c).lerp(_lc.set(o.c), k); l.intensity = lerp(v.i, o.i, k); l.distance = lerp(v.d, o.d, k); l.decay = lerp(v.k, o.k, k);
      l.position.copy(v.p).lerp(_lv, k);
    });
  }

  let DAY = !!O.day;
  function setDay(day) {
    DAY = !!day;
    outsideMat.map = VIEW_TEX[DAY ? "d" : "n"] || (VIEW_TEX[DAY ? "d" : "n"] = outsidePic(DAY)); outsideMat.needsUpdate = true;
    skyMat.uniforms.top.value.set(DAY ? 0x5d97d8 : 0x0b1534); skyMat.uniforms.bot.value.set(DAY ? 0xdcebfa : 0x3e5a92);
    OUT.traverse((o) => { if (o.userData.night) o.visible = !DAY; });
    VIEW_TEX.light.color.set(DAY ? 0xe8f0ff : 0x8fb0ff); VIEW_TEX.light.intensity = DAY ? 18 : 18;
    shaftMat.color.set(DAY ? 0xfff6e6 : 0x9fbcff); shaftMat.opacity = DAY ? .12 : .18;
    showOut(OUT.visible); dirty = true;
  }
  setDay(DAY);

  /* ---------------- the camera: viewing spots, smooth moves, gentle look-around ---------------- */
  const VIEWS = {
    main:      { p: [.55, 2.05, 3.35], t: [-.35, 1.38, -2.6], fov: 52, wide: [-1.2, 1.45, -2.2] },
    tree:      { p: [-1.15, 1.85, .95], t: [-2.6, 1.65, -2.25], fov: 50 },
    fire:      { p: [1.75, 1.55, .9], t: [2.35, 1.35, -3.6], fov: 50 },
    stockings: { p: [2.0, 1.65, -1.1], t: [2.35, 1.4, -3.6], fov: 48 },
    advent:    { p: [.2, 1.95, -.6], t: [.05, 2.05, -4], fov: 48 },
    presents:  { p: [-.4, 1.35, 1.0], t: [-1.9, .45, -1.6], fov: 50 },
    out:       { p: [0, 3.4, 19], t: [0, 2.4, 0], fov: 46 },
    porch:     { p: [0, 1.75, RD + 2.4], t: [0, 1.5, 0], fov: 52 },
    // (v7.02) close-ups used for checking the look (not offered in the page's own buttons)
    snake:     { p: [1.75, 1.0, -1.0], t: [.82, .32, -2.42], fov: 42 },
    star:      { p: [-1.2, 2.9, .2], t: [-2.55, 3.55, -2.3], fov: 44 },
    wall:      { p: [-3.0, 1.75, 1.6], t: [-5, 1.55, -.2], fov: 46 },   // (cabin2) a close look at the log wall (for checking the look)
    snakehead: { p: SNAKE.head.toArray().map((v, i) => v + [-.32 * SNAKE.dir.z + .25 * SNAKE.dir.x, .1, .32 * SNAKE.dir.x + .25 * SNAKE.dir.z][i]), t: SNAKE.head.toArray(), fov: 40 }
  };
  const cam = { p: new T.Vector3(...VIEWS.main.p), t: new T.Vector3(...VIEWS.main.t), fov: 50 };
  /* ---- P18 cabinux: free look-around ----
     look = the turn away from the current view (yaw: any amount - a full 360; pitch: up/down, held so the total stays
     within +-PITCH_MAX of level), a limited zoom (the field of view times zoom: the camera itself never moves, so it can
     never go into a wall or a thing) and, after a flick, a little momentum that dies away. t* = where it eases to. */
  let tween = null, viewName = "main", look = { yaw: 0, pitch: 0, ty: 0, tp: 0, zoom: 1, tz: 1, vy: 0, vp: 0 };
  const PITCH_MAX = 1.15, ZOOM_MIN = .5, ZOOM_MAX = 1.18;
  // the camera always stays inside the room (with a margin from the logs, the floor and the ceiling's beams)
  const BOUND = { x: RW - .45, z0: -RD + .45, z1: RD - .3, y0: .45, y1: WALL_H - .1 };
  function inRoom(p) { p.x = clamp(p.x, -BOUND.x, BOUND.x); p.z = clamp(p.z, BOUND.z0, BOUND.z1); p.y = clamp(p.y, BOUND.y0, BOUND.y1); return p; }
  const wrapPI = (a) => a - TAU * Math.round(a / TAU);
  function angOf(p, t) { const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z, d = Math.hypot(dx, dy, dz) || 1; return { yaw: Math.atan2(dx, dz), pitch: Math.asin(clamp(dy / d, -1, 1)), dist: d }; }
  function dirOf(yaw, pitch, out) { return (out || new T.Vector3()).set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); }
  // where the camera really looks now (the view + the turn), as angles
  function lookAng() { const a = angOf(cam.p, cam.t); return { yaw: a.yaw + look.yaw, pitch: clamp(a.pitch + look.pitch, -PITCH_MAX, PITCH_MAX), dist: a.dist }; }
  // turning right round from a spot near a wall would put your nose on the logs: the further you turn away from the
  // view (from 40 to 115 degrees), the more the eye steps back towards the middle of the room - smoothly, with the turn
  const MID = new T.Vector3(.1, 1.9, .6), eyeV = new T.Vector3();
  function eye() {
    eyeV.copy(cam.p); if (!inside || (tween && tween.path)) return eyeV;
    const u = clamp((Math.abs(wrapPI(look.yaw)) - .7) / 1.3, 0, 1), s = u * u * (3 - 2 * u);
    return s ? eyeV.lerp(MID, s * clamp((cam.p.distanceTo(MID) - .6) / cam.p.distanceTo(MID), 0, .62)) : eyeV;
  }
  let aspect = 1.6;
  // on a tall (phone) screen a view is pulled back and widened so the important things still fit
  function fitted(v) {
    const p = new T.Vector3(...v.p), t = new T.Vector3(...v.t); let fov = v.fov;
    if (aspect < 1.25) {
      const k = clamp((1.25 - aspect) / .7, 0, 1);
      fov = v.fov + 16 * k;
      if (v.wide) t.lerp(new T.Vector3(...v.wide), k);
      const dir = p.clone().sub(t).normalize(); p.addScaledVector(dir, .9 * k);
      if (p.z > RD - .25 && v.p[2] < RD) p.z = RD - .25;   // (v7.05: only views inside the room stay inside)
    }
    if (v.p[2] < RD) inRoom(p);   // (P18 cabinux) a pulled-back phone view never ends in a wall
    return { p, t, fov };
  }
  function giftView(d) {
    const G = GIFTS[d]; if (!G) return null;
    const c = new T.Vector3(G.slot.x, G.slot.y + G.slot.h * .5, G.slot.z);
    // look at the present from the room's middle side, a little above
    const from = new T.Vector3(.4, 0, 1.4).sub(new T.Vector3(c.x, 0, c.z)).normalize();
    const dist = 1.05 + G.slot.w * 1.4 + (aspect < 1 ? .6 : 0);
    // presents tucked in under the tree are seen from higher up, over the ones in front
    const tuck = Math.max(0, 2.5 - Math.hypot(c.x - TREE.x, c.z - TREE.z));
    const p = c.clone().addScaledVector(from, dist + tuck * .25); p.y = c.y + .55 + G.slot.h * .5 + tuck * .7;
    inRoom(p);   // (P18 cabinux)
    return { p, t: c.clone().add(new T.Vector3(0, .05, 0)), fov: aspect < 1 ? 58 : 46 };
  }
  /* (P18 cabinux) a move between two viewing spots: the camera glides along a line - or, when a thing stands in the way
     (the tree, the armchair, the fireplace), along a curve over the middle of the room - and turns its head by the
     shortest way (a person who had turned right round is not spun back the long way). The look-around in progress is
     folded into the start, so nothing jumps. */
  const segRay = new T.Raycaster();
  function blocked(a, b) {
    const d = b.clone().sub(a), L = d.length(); if (L < .05) return false;
    segRay.set(a, d.divideScalar(L)); segRay.near = .05; segRay.far = L - .05;
    return segRay.intersectObjects(solids(), false).length > 0;
  }
  function goTo(target, dur, path) {
    return new Promise((res) => {
      const a = lookAng(); cam.p.copy(eye());
      const from = { p: cam.p.clone(), t: cam.t.clone(), fov: cam.fov * look.zoom, yaw: a.yaw, pitch: a.pitch, dist: a.dist };
      look.yaw = look.ty = look.pitch = look.tp = look.vy = look.vp = 0; look.zoom = look.tz = 1;
      cam.fov = from.fov; cam.t.copy(cam.p).addScaledVector(dirOf(a.yaw, a.pitch), a.dist);
      if (reduced() || !dur) { cam.p.copy(target.p); cam.t.copy(target.t); cam.fov = target.fov; tween = null; dirty = true; res(); return; }
      const ta = angOf(target.p, target.t);
      from.t.copy(cam.t);
      let via = null;
      if (!path && inside && blocked(from.p, target.p)) {
        // over the room's middle, a little above head height
        via = from.p.clone().lerp(target.p, .5); via.lerp(new T.Vector3(.2, 2.25, 1.4), .65); inRoom(via);
      }
      tween = { from, to: target, ta, via, t0: clock(), dur: via ? dur * 1.15 : dur, path, res, wait: !!path };
    });
  }
  function view(name, o) {
    o = o || {};
    let v;
    if (/^gift:/.test(name)) v = giftView(+name.slice(5)); else v = VIEWS[name] && fitted(VIEWS[name]);
    if (!v) return Promise.resolve();
    viewName = name; O.onView && O.onView(name);
    showOut(name === "out" || name === "porch"); inside = !OUT.visible;
    const dist = cam.p.distanceTo(v.p);
    return goTo(v, o.instant ? 0 : clamp(600 + dist * 260, 700, 1700));
  }
  // the entrance: outside -> up the path -> the door swings open -> through it -> the room
  let inside = false;
  function enter(intro) {
    const m = fitted(VIEWS.main);
    if (!intro || reduced()) { setPR(levelPR()); showOut(false); inside = true; doorLeaf.rotation.y = 0; cam.p.copy(m.p); cam.t.copy(m.t); cam.fov = m.fov; viewName = "main"; dirty = true; return Promise.resolve(); }
    showOut(true); inside = false; doorLeaf.rotation.y = 0;
    const o = VIEWS.out; cam.p.set(...o.p); cam.t.set(...o.t); cam.fov = o.fov + (aspect < 1 ? 14 : 0);
    // (v6.99) a weak device gets a shorter, simpler walk-in: from the porch, straight through the door
    const short = weak && !O.fixedQuality;
    const pts = short ? [new T.Vector3(0, 1.8, RD + 4.5), new T.Vector3(0, 1.78, RD + 1.1), new T.Vector3(0, 1.8, RD - .6), m.p.clone()]
      : [new T.Vector3(...o.p), new T.Vector3(1.4, 2.6, 11), new T.Vector3(.2, 1.9, RD + 3.2), new T.Vector3(0, 1.78, RD + 1.1), new T.Vector3(0, 1.8, RD - .6), m.p.clone()];
    if (short) { cam.p.copy(pts[0]); cam.t.set(0, 1.4, RD); }
    const curve = new T.CatmullRomCurve3(pts, false, "centripetal");
    const tgt = { p: m.p.clone(), t: m.t.clone(), fov: m.fov };
    // (v7.05) a moving picture needs fewer pixels: during the walk a sharp (high pixel ratio) screen draws at 3/4 of its
    // ratio - every frame of the entrance costs the graphics chip ~45% less, so it keeps its pace on a phone - and the
    // full sharpness comes back as the camera settles in the room
    const pr0 = renderer.getPixelRatio(), walkPR = pr0 > 1.1 ? Math.max(1, pr0 * .75) : pr0;
    setPR(walkPR);
    const p = goTo(tgt, short ? 3200 : 5600, { curve, door: true, short });
    return p.then(() => { inside = true; showOut(false); setPR(levelPR()); doorLeaf.rotation.y = 0; dirty = true; });   // (P18 cabinux: the door closes behind you)
  }
  function updateTween(now) {
    if (!tween) return false;
    const k = clamp((now - tween.t0) / tween.dur, 0, 1), e = ease(k);
    if (tween.path) {
      const c = tween.path.curve;
      // ease in gently, travel, ease out
      cam.p.copy(c.getPoint(e));
      // look ahead along the path, settling on the room's view at the end
      const ahead = c.getPoint(Math.min(1, e + .12)).clone().add(new T.Vector3(0, -.1, -2.2));
      const doorPt = new T.Vector3(0, 1.4, RD);
      // (v6.99) one continuous blend of where to look - the cabin, then the door, then ahead through it, then the room's
      // view (tree + fire) - with smooth weights, so the turn of the head has no kinks
      const sm = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      const look0 = new T.Vector3(0, 2.4, 0).lerp(doorPt, tween.path.short ? 1 : sm(0, .4, e));
      cam.t.copy(look0.lerp(ahead, sm(.3, .55, e)).lerp(tween.to.t, sm(.5, 1, e)));
      cam.fov = lerp(tween.from.fov, tween.to.fov, e);
      // the door: swings open as you reach the porch
      doorLeaf.rotation.y = -ease(clamp((e - (tween.path.short ? .05 : .28) ) / .27, 0, 1)) * 1.75;
      if (OUT.visible) lightRoles(clamp((cam.p.z - RD) / 3, 0, 1));   // (v7.02) the lights turn indoor as we near the door
      if (cam.p.z < RD + .2 && OUT.visible) showOut(false);
    } else {
      // (P18 cabinux) position along the line (or the curve via the room's middle), the head turning by the shortest way
      const F = tween.from, Tt = tween.to;
      if (tween.via) { const u = 1 - e; cam.p.copy(F.p).multiplyScalar(u * u).addScaledVector(tween.via, 2 * u * e).addScaledVector(Tt.p, e * e); }
      else cam.p.lerpVectors(F.p, Tt.p, e);
      const yaw = F.yaw + wrapPI(tween.ta.yaw - F.yaw) * e, pitch = lerp(F.pitch, tween.ta.pitch, e), dist = lerp(F.dist, tween.ta.dist, e);
      cam.t.copy(cam.p).addScaledVector(dirOf(yaw, pitch, v3), dist);
      if (k >= 1) cam.t.copy(Tt.t);
      cam.fov = lerp(F.fov, Tt.fov, e);
    }
    if (k >= 1) { const r = tween.res; tween = null; if (Math.abs(look.yaw) < .002) look.yaw = 0; r(); }
    return true;
  }

  /* ---------------- pointer: drag to look around, click to pick, very subtle hover outline ---------------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function hitAt(cx, cy) {
    const r = canvas.getBoundingClientRect(); if (!r.width) return null;
    ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(picksAll, true);
    for (const h of hits) { let o = h.object; while (o && !o.userData.pick) o = o.parent; if (o && o.visible !== false) return { kind: o.userData.pick[0], id: o.userData.pick[1], point: h.point }; }
    return null;
  }
  let down = null, hover = null, lastMoveHover = 0;
  /* (P18 cabinux) mouse / touch: drag = look around (grab the room: drag right and the room follows the finger), a
     flick keeps turning a little, two fingers pinch = zoom, the wheel = zoom (in the page, the wheel scrolls the page
     again once the zoom is at its end), a tap or click = pick. O.onExplore(true/false) lets the page make its buttons
     compact while someone is looking round. */
  const ptrs = new Map(); let pinch = null, exploring = false, exploreT = 0;
  function explore(on) {
    clearTimeout(exploreT);
    if (on) { if (!exploring) { exploring = true; O.onExplore && O.onExplore(true); } }
    else exploreT = setTimeout(() => { exploring = false; O.onExplore && O.onExplore(false); }, 900);
  }
  const lookable = () => inside && !(tween && tween.path) && !PREVIEW;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button && e.button !== 0) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2 && lookable()) {
      const q = [...ptrs.values()]; pinch = { d0: Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) || 1, z0: look.tz };
      if (down) { down.moved = true; down.pinched = true; } explore(true); return;
    }
    if (ptrs.size > 2) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, yaw: look.ty, pitch: look.tp, moved: false, t: performance.now(), type: e.pointerType, hit: hitAt(e.clientX, e.clientY), lt: performance.now(), lx: e.clientX, ly: e.clientY };
    look.vy = look.vp = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
  });
  canvas.addEventListener("pointermove", (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptrs.size >= 2) {
      const q = [...ptrs.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) || 1;
      look.tz = clamp(pinch.z0 * pinch.d0 / d, ZOOM_MIN, ZOOM_MAX); if (reduced()) look.zoom = look.tz; dirty = true; return;
    }
    if (down && down.id === e.pointerId) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.moved && Math.hypot(dx, dy) > 7) { down.moved = true; canvas.classList.add("xc-dragging"); setHover(null); }
      if (down.moved && !down.pinched) {
        // a drag on a present that is being opened is a tug, not a look
        if (down.hit && down.hit.kind === "gift" && O.isTugging && O.isTugging(down.hit.id)) { if (!down.tugged && Math.hypot(dx, dy) > 34) { down.tugged = true; O.onPick && O.onPick("gift", down.hit.id, "drag"); } return; }
        if (!lookable()) return;
        explore(true);
        const r = canvas.getBoundingClientRect(), sens = 2.3 * (cam.fov * look.zoom / 50);
        const ny = down.yaw + dx / r.width * sens, np = down.pitch + dy / r.height * sens * .75;
        // the flick's speed (radians per ms), smoothed
        const now = performance.now(), dtm = Math.max(1, now - down.lt);
        down.vy = lerp(down.vy || 0, (ny - look.ty) / dtm, .5); down.vp = lerp(down.vp || 0, (np - look.tp) / dtm, .5); down.lt = now;
        look.ty = ny; look.tp = np;
        if (reduced()) { look.yaw = look.ty; look.pitch = look.tp; }
        dirty = true;
      }
      return;
    }
    if (e.pointerType === "mouse") {
      const now = performance.now(); if (now - lastMoveHover < 40) return; lastMoveHover = now;
      const h = hitAt(e.clientX, e.clientY); setHover(h && (h.kind !== "gift" || O.canHover ? h : h));
    }
  });
  const endDrag = (e) => {
    ptrs.delete(e.pointerId);
    if (pinch && ptrs.size < 2) { pinch = null; explore(false); }
    if (!down || down.id !== e.pointerId) return;
    const d = down; down = null; canvas.classList.remove("xc-dragging");
    if (d.moved) {
      // keep turning for a moment after a flick (not after a slow drag that stopped, not with reduced motion)
      if (!d.pinched && !reduced() && performance.now() - d.lt < 90) { look.vy = clamp(d.vy || 0, -.006, .006); look.vp = clamp(d.vp || 0, -.003, .003); }
      explore(false);
    }
    if (!d.moved && performance.now() - d.t < 900) { const h = hitAt(e.clientX, e.clientY) || d.hit; if (h) O.onPick && O.onPick(h.kind, h.id, d.type === "touch" ? "tap" : "click"); else O.onPick && O.onPick("none", null, "click"); }
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (down && down.id === e.pointerId) { down = null; canvas.classList.remove("xc-dragging"); explore(false); } });
  canvas.addEventListener("wheel", (e) => {
    if (!lookable() || e.deltaY === 0) return;
    const nz = clamp(look.tz * Math.exp((e.ctrlKey ? 2.2 : 1) * e.deltaY * (e.deltaMode === 1 ? .05 : .0016)), ZOOM_MIN, ZOOM_MAX);
    if (Math.abs(nz - look.tz) < 1e-4 && !(O.fullscreen && O.fullscreen())) return;   // at the end: let the page scroll
    e.preventDefault(); look.tz = nz; if (reduced()) look.zoom = nz; explore(true); explore(false); dirty = true;
  }, { passive: false });
  canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !down) setHover(null); });
  // the outline: the hovered thing drawn again slightly bigger, from behind, in a soft warm cream (an "inverted hull")
  const outlineMat = new T.MeshBasicMaterial({ color: 0xfff0c8, side: T.BackSide, transparent: true, opacity: .55, depthWrite: false, toneMapped: false });
  outlineMat.onBeforeCompile = (sh) => { sh.uniforms.ow = OW; sh.vertexShader = "uniform float ow;\n" + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + normal * ow;"); };
  const OW = { value: .014 };
  let outline = null;
  function setHover(h) {
    const k = h ? h.kind + ":" + h.id : "";
    if ((hover ? hover.kind + ":" + hover.id : "") === k) return;
    hover = h;
    if (outline) { outline.forEach((m) => m.parent && m.parent.remove(m)); outline = null; }
    canvas.style.cursor = h ? "pointer" : "";
    if (h) {
      const root = h.kind === "gift" ? GIFTS[h.id] && GIFTS[h.id].g : h.kind === "tree" ? null : h.kind === "fire" ? fire.children.filter((o) => o.isInstancedMesh)[0] : h.kind === "advent" ? advent : h.kind === "stockings" ? stockG : h.kind === "snake" ? SNAKE_BY[h.id] && SNAKE_BY[h.id].body : null;   // (P18 cabinux: a snake: its body)
      outline = [];
      if (root) root.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.material === outlineMat || o.isPoints || o.isSprite) return;
        if (o.material && o.material.transparent) return;
        const c = new T.Mesh(o.geometry, outlineMat); c.renderOrder = -1; o.add(c); outline.push(c);
      });
      if (h.kind === "tree" || h.kind === "fire") {
        // the tree / the fireplace: a soft warm light instead (an outline round every bough would be busy)
        const g = h.kind === "tree" ? tree : fire;
        const s = new T.Sprite(new T.SpriteMaterial({ map: GLOW, color: 0xffe2a0, transparent: true, opacity: .16, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
        if (h.kind === "tree") { s.position.set(0, 1.9, .6); s.scale.set(3.6, 4.4, 1); } else { s.position.set(0, 1.0, .8); s.scale.set(3, 2.4, 1); }
        g.add(s); outline.push(s);
      }
      OW.value = h.kind === "gift" ? .012 : .02;
    }
    O.onHover && O.onHover(h ? h.kind : null, h ? h.id : null);
    dirty = true;
  }

  /* ---------------- the present opening: three tugs, then the lid comes off ---------------- */
  const anims = [];
  function anim(dur, fn, done) { const a = { t0: clock(), dur, fn, done }; anims.push(a); return a; }
  function tug(d, n) {
    const G = GIFTS[d]; if (!G || !G.parts.box) return;
    G.tug = n;
    const parts = G.parts, base = G.g.userData.base;
    // the tears: one more each time, and the bow comes loose
    parts.tears.forEach((t, i) => { t.visible = i < n; });
    if (parts.bow) { parts.bow.rotation.z = n >= 1 ? -.18 : 0; parts.bow.position.x = n >= 2 ? G.slot.w * .12 : 0; }
    if (parts.ribbons && n >= 2) parts.ribbons[1].rotation.z = .08;
    if (reduced()) { dirty = true; return; }
    // (v6.99) a soft rustle - a small, smoothly damped rock from side to side, pivoting on the floor. No hop, no
    // bounce, no growing or spinning (Eduardo: the old shake bounced)
    const amp = .028 + n * .008;
    anim(640, (k) => {
      const env = Math.sin(Math.min(1, k * 4) * PI / 2) * Math.pow(1 - k, 2);
      const s = Math.sin(k * PI * 5) * env * amp;
      G.g.rotation.z = s; G.g.rotation.x = s * .35; G.g.position.y = base.y;
    }, () => { G.g.rotation.z = G.g.rotation.x = 0; G.g.position.y = base.y; G.g.scale.setScalar(1); });
  }
  function unwrap(d) {
    const G = GIFTS[d]; if (!G || !G.parts.lid) return Promise.resolve();
    if (reduced()) return Promise.resolve();
    return new Promise((res) => {
      const lid = G.parts.lid, y0 = lid.position.y;
      const burst = glow(G.g, 0, G.slot.h + .1, 0, .1, 0xffe2a0, 0);
      /* (P18 cabinux) the ribbon unties first - the bow loosens, turns and shrinks away, the bands slip down the
         sides - while the camera leans in a little (a gentle zoom; it eases back with the next view) */
      const bow = G.parts.bow, rb = G.parts.ribbons || [], bs0 = bow ? bow.scale.x : 1, by0 = bow ? bow.position.y : 0, ry0 = rb.map((r) => r.position.y);
      look.vy = look.vp = 0; look.tz = Math.max(ZOOM_MIN, Math.min(look.tz, 1) * .84);
      anim(520, (k) => {
        const e = ease(k);
        if (bow) { bow.scale.setScalar(Math.max(.001, bs0 * (1 - e))); bow.rotation.y += .05; bow.position.y = by0 + .04 * e; }
        rb.forEach((r, i) => { r.scale.y = Math.max(.001, 1 - e); r.position.y = ry0[i] * (1 - e); });
      }, () => { if (bow) bow.visible = false; rb.forEach((r) => { r.visible = false; }); });
      // (v6.99) the lid lifts straight up, then glides to the side and tilts down to rest - one smooth curve - while a
      // warm light rises out of the box
      anim(1450, (k) => {
        k = clamp((k - .28) / .72, 0, 1);   // (P18 cabinux: after the ribbon)
        const up = ease(clamp(k / .45, 0, 1)), side = ease(clamp((k - .25) / .75, 0, 1));
        lid.position.y = y0 + up * .32 + side * .05 - side * side * .3; lid.position.x = side * (G.slot.w * .5 + .22); lid.rotation.z = -side * .55;
        burst.material.opacity = Math.sin(clamp(k * 1.1, 0, 1) * PI) * .75; burst.scale.setScalar(.5 + ease(k) * 1.5); burst.position.y = G.slot.h + .05 + k * .25;
      }, () => { burst.parent && burst.parent.remove(burst); res(); });
    });
  }
  function flare() {
    if (reduced()) return;
    anim(2200, (k) => { const s = 1 + Math.sin(k * PI) * .35; flames.forEach((f) => f.scale.set(1 + (s - 1) * .5, s, 1)); fireLight.userData.boost = Math.sin(k * PI) * 10; }, () => { flames.forEach((f) => f.scale.set(1, 1, 1)); fireLight.userData.boost = 0; });
  }

  /* ---------------- screen positions (for the page's own buttons and labels) ---------------- */
  const box3 = new T.Box3(), v3 = new T.Vector3();
  function project(kind, id) {
    let obj = null;
    if (kind === "gift") obj = GIFTS[id] && GIFTS[id].g; else if (kind === "tree") obj = tree; else if (kind === "fire") obj = fire; else if (kind === "advent") obj = advent; else if (kind === "stockings") obj = stockG; else if (kind === "plush") obj = plush; else if (kind === "mantel") obj = fire; else if (kind === "snake") { obj = SNAKE_BY[id] && SNAKE_BY[id].grp; if (obj) SNAKE_BY[id].body.geometry.computeBoundingBox(); }   // (P18 cabinux: a snake moves - its box is measured again)
    if (!obj) return null;
    // (the size kept by resize(): reading the page's layout here, once per thing per frame, made big pages crawl)
    const W = cw, H = ch; if (!W) return null;
    if (kind === "tree") box3.set(new T.Vector3(TREE.x - 1.3, .1, TREE.z), new T.Vector3(TREE.x + 1.3, TREE.base + TREE.h + .4, TREE.z));
    else if (kind === "mantel") box3.set(new T.Vector3(FIRE.x - .98, 1.86, FIRE.z + .5), new T.Vector3(FIRE.x + .98, 2.16, FIRE.z + .5));
    else if (kind === "fire") box3.set(new T.Vector3(FIRE.x - FIRE.w / 2, 0, FIRE.z + .5), new T.Vector3(FIRE.x + FIRE.w / 2, 1.8, FIRE.z + .5));
    else box3.setFromObject(obj);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = false;
    for (let i = 0; i < 8; i++) {
      v3.set(i & 1 ? box3.max.x : box3.min.x, i & 2 ? box3.max.y : box3.min.y, i & 4 ? box3.max.z : box3.min.z).project(camera);
      if (v3.z > 1) behind = true;
      const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (behind) return null;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  /* (P18 cabinux) what can hide a label: every solid thing of the room (walls, floor, beams, the tree, the fireplace,
     the furniture, the presents) - not glows, snow, sparks or see-through bits. Collected once, again when the
     presents change. A label is hidden when a ray from the camera to its point meets one of them first. */
  let SOLIDS = null;
  function solids() {
    if (SOLIDS) return SOLIDS;
    SOLIDS = [];
    ROOM.updateMatrixWorld(true);
    ROOM.traverse((o) => {
      if (!o.isMesh || o.isPoints || o.isSprite || !o.geometry) return;
      for (let q = o; q; q = q.parent) if (q.visible === false) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || (m.transparent && !m.alphaTest) || m.blending === T.AdditiveBlending || m.depthWrite === false || m.side === T.BackSide) return;
      if (o === vignette || (o.parent && o.parent.isCamera)) return;
      SOLIDS.push(o);
    });
    return SOLIDS;
  }
  const occRay = new T.Raycaster(), occP = new T.Vector3();
  // is the world point p hidden from the camera (or behind it)? `own`: a group whose own parts do not count
  function hidden(p, own) {
    occP.copy(p).project(camera); if (occP.z > 1 || occP.z < -1) return true;
    const d = occP.copy(p).sub(camera.position), L = d.length(); if (L < .05) return false;
    occRay.set(camera.position, d.divideScalar(L)); occRay.near = camera.near; occRay.far = L - .06;
    const hs = occRay.intersectObjects(solids(), false);
    for (const h of hs) { if (own) { let o = h.object, mine = false; while (o) { if (o === own) { mine = true; break; } o = o.parent; } if (mine) continue; } return true; }
    return false;
  }
  function objOf(kind, id) {
    return kind === "gift" ? GIFTS[id] && GIFTS[id].g : kind === "tree" ? tree : kind === "fire" || kind === "mantel" ? fire : kind === "advent" ? advent : kind === "stockings" ? stockG : kind === "plush" ? plush : kind === "snake" ? SNAKE_BY[id] && SNAKE_BY[id].grp : null;   // (P18 cabinux: + the snakes)
  }
  // a thing's label point: the middle of the top of its box (a present: the top of its lid, just in front of the bow)
  function labelPoint(kind, id) {
    const o = objOf(kind, id); if (!o) return null;
    if (kind === "gift") { const G = GIFTS[id]; return G.g.localToWorld(new T.Vector3(G.slot.w * .26, G.slot.h + .015, G.slot.d * .3)); }
    if (kind === "tree") return new T.Vector3(TREE.x, TREE.base + TREE.h * .55, TREE.z + .9);
    if (kind === "mantel") return new T.Vector3(FIRE.x, 2.05, FIRE.z + .5);
    if (kind === "fire") return new T.Vector3(FIRE.x, 1.2, FIRE.z + .55);
    if (kind === "snake") return snakeHead(id);   // (P18 cabinux)
    box3.setFromObject(o); return box3.getCenter(new T.Vector3()).setY(box3.max.y);
  }
  // can the thing be seen? its label point, or (for a present partly behind another) its middle
  function seen(kind, id) {
    const p = labelPoint(kind, id); if (!p) return false;
    const own = objOf(kind, id);
    if (!hidden(p, own)) return true;
    if (kind === "gift") { const G = GIFTS[id]; return !hidden(G.g.localToWorld(new T.Vector3(0, G.slot.h * .55, G.slot.d * .5)), own); }
    return false;
  }
  // a point's place on the screen (null when behind the camera or off the room's frame by more than `m` px)
  function screenOf(p, m) {
    occP.copy(p).project(camera); if (occP.z > 1) return null;
    const x = (occP.x + 1) / 2 * cw, y = (1 - occP.y) / 2 * ch; m = m == null ? 0 : m;
    if (x < -m || y < -m || x > cw + m || y > ch + m) return null;
    return { x, y };
  }
  function pointOf(kind, id) {
    // a point on the screen where that thing really is on top (for tests and the keyboard): sample its box
    const b = project(kind, id); if (!b) return null;
    const r = canvas.getBoundingClientRect();
    for (const fy of [.55, .45, .65, .35, .75, .25]) for (const fx of [.5, .4, .6, .3, .7]) {
      const x = r.left + b.x + b.w * fx, y = r.top + b.y + b.h * fy, h = hitAt(x, y);
      if (document.elementFromPoint(x, y) !== canvas) continue;   // a label or a button of the page is on top there
      if (h && h.kind === kind && String(h.id) === String(id)) return [x, y];
    }
    return null;
  }

  /* ---------------- frame loop, adaptive quality ---------------- */
  let cw = 0, ch = 0, running = false, raf = 0, last = 0, sm = 16, t0 = clock(), frames = [], paused = false, camMoved = true, projDirty = true;
  const lastCam = new T.Matrix4();
  function setShadows(sh) {
    if (renderer.shadowMap.enabled === sh) return;
    renderer.shadowMap.enabled = sh; key.castShadow = sh; shDirty = true; scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
  }
  let shadowWant = null;
  function setLevel(n) {
    lv = clamp(n, 0, LV.length - 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LV[lv][0]));
    // (turning shadows on/off swaps every lit shader: done only while the camera and the presents stand still)
    if (renderer.shadowMap.enabled !== LV[lv][1]) { if (tween || anims.length) shadowWant = LV[lv][1]; else setShadows(LV[lv][1]); }
    const fl = LV[lv][3]; snowOut.geometry.setDrawRange(0, fl); [snowWin, snowWin2].forEach((s) => s.geometry.setDrawRange(0, lv <= 0 ? 60 : Infinity));
    pxUniforms();
    resize(); dirty = true;
  }
  // the glowing points (bulbs, snow, sparks) are sized in device pixels: they follow the pixel ratio
  function pxUniforms() {
    bulbMat.uniforms.px.value = wallBulbMat.uniforms.px.value = renderer.getPixelRatio(); extPts.forEach((p) => { p.material.uniforms.px.value = renderer.getPixelRatio() * (p.userData.px || 1); });
    [snowOut, snowWin, snowWin2, heroSpark, sparks].forEach((s) => { if (s) s.material.uniforms.px.value = renderer.getPixelRatio(); });
  }
  // (v7.05) the pixel ratio for a moment (the entrance), and back to the quality level's own
  function setPR(pr) { if (renderer.getPixelRatio() === pr) return; renderer.setPixelRatio(pr); pxUniforms(); resize(); }
  const levelPR = () => Math.min(window.devicePixelRatio || 1, LV[lv][0]);
  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    cw = host.clientWidth; ch = host.clientHeight;
    aspect = w / h; vignette.material.uniforms.asp.value = aspect; renderer.setSize(w, h, false); camera.aspect = aspect; camera.updateProjectionMatrix(); dirty = true; projDirty = true;   // (P18 cabinux: the labels follow a resize too)
    if (!tween && inside) { const v = /^gift:/.test(viewName) ? giftView(+viewName.slice(5)) : VIEWS[viewName] && fitted(VIEWS[viewName]); if (v) { cam.p.copy(v.p); cam.t.copy(v.t); cam.fov = v.fov; } }
  }
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null; if (ro) ro.observe(host); else window.addEventListener("resize", resize);
  const fwd = new T.Vector3(), rt = new T.Vector3(), upv = new T.Vector3(0, 1, 0);
  function frame() {
    if (O.step) simNow += O.step;
    const now = clock();
    raf = 0; if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = last ? now - last : 16; last = now;
    if (paused) return;
    // a slow frame (shaders compiling, a busy phone) never makes a camera move jump: its clock waits instead
    // (a hitch is a frame far slower than the usual ones; a device that is always slow just moves in bigger steps)
    const hitch = dt > 250 && dt > sm * 3; sm += (Math.min(dt, 1000) - sm) * .15;
    if (tween && (tween.wait || hitch)) { tween.t0 += tween.wait ? now - tween.t0 : dt - 50; tween.wait = false; }
    anims.forEach((a) => { if (hitch) a.t0 += dt - 50; });
    const t = (now - t0) / 1000, rm = reduced();
    const moving = updateTween(now);
    // (P18 cabinux) look-around: momentum after a flick, then a smooth, frame-rate independent ease to the wanted turn
    {
      const D_ = Math.min(dt, 100);
      if (!down && (look.vy || look.vp)) { look.ty += look.vy * D_; look.tp += look.vp * D_; const f = Math.exp(-D_ / 240); look.vy *= f; look.vp *= f; if (Math.abs(look.vy) < 2e-6 && Math.abs(look.vp) < 2e-6) look.vy = look.vp = 0; }
      // the turn up/down: the total (the view's own tilt + the turn) stays within +-PITCH_MAX
      const bp = angOf(cam.p, cam.t).pitch; look.tp = clamp(look.tp, -PITCH_MAX - bp, PITCH_MAX - bp);
      // a full turn round is the same as none: keep the numbers small (both together, so nothing moves)
      if (Math.abs(look.ty) > PI && !down) { const s2 = TAU * Math.round(look.ty / TAU); look.ty -= s2; look.yaw -= s2; }
      const kk = rm ? 1 : 1 - Math.exp(-D_ / 60);
      look.yaw += (look.ty - look.yaw) * kk; look.pitch += (look.tp - look.pitch) * kk; look.zoom += (look.tz - look.zoom) * kk;
      if (Math.abs(look.ty - look.yaw) < 1e-5) look.yaw = look.ty; if (Math.abs(look.tp - look.pitch) < 1e-5) look.pitch = look.tp; if (Math.abs(look.tz - look.zoom) < 1e-5) look.zoom = look.tz;
    }
    for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i], k = clamp((now - a.t0) / a.dur, 0, 1); a.fn(k); if (k >= 1) { anims.splice(i, 1); a.done && a.done(); } }
    // (cabin2) the entrance preview: the cabin outside while the room is still being made ready - a slow, gentle drift
    if (PREVIEW && !tween) { const o = VIEWS.out; cam.p.set(o.p[0] + Math.sin(t * .23) * .35, o.p[1] + Math.sin(t * .31) * .08, o.p[2]); cam.t.set(...o.t); }
    // camera
    // (P18 cabinux) the view's direction turned by the look-around; inside, the camera is held within the room
    if (inside && !(tween && tween.path)) inRoom(cam.p);
    { const la = lookAng(), ep = eye(); dirOf(la.yaw, la.pitch, fwd); camera.position.copy(ep); camera.lookAt(v3.copy(ep).addScaledVector(fwd, la.dist)); }
    const fvz = clamp(cam.fov * look.zoom, 18, 92);
    let projCh = projDirty; projDirty = false;
    if (Math.abs(camera.fov - fvz) > .01) { camera.fov = fvz; camera.updateProjectionMatrix(); projCh = true; }
    camera.updateMatrixWorld();
    camMoved = !camera.matrixWorld.equals(lastCam) || projCh; if (camMoved) lastCam.copy(camera.matrixWorld);
    // living things: flames, fire light, snow, twinkle, smoke, the star turning slowly
    if (!rm) {
      flames.forEach((f, i) => { f.material.uniforms.t.value = t; f.rotation.y = Math.atan2(camera.position.x - (FIRE.x + f.position.x), camera.position.z - (FIRE.z + f.position.z)); void i; });
      if (sparks) sparks.material.uniforms.t.value = t;
      if (!OUT.visible || tween) fireLight.intensity = (OUT.visible ? lerp(FIRE_I, 7, clamp((cam.p.z - RD) / 3, 0, 1)) : FIRE_I) + Math.sin(t * 9) * 1.4 + Math.sin(t * 23.7) * .9 + Math.sin(t * 3.1) * 1.2 + (fireLight.userData.boost || 0);
      emberM.color.setRGB(1, .86 + Math.sin(t * 2.3) * .1, .8 + Math.sin(t * 3.7) * .1);
      if (firePool) firePool.material.opacity = .3 + .045 * Math.sin(t * 9) + .03 * Math.sin(t * 23.7) + .035 * Math.sin(t * 3.1);   // (cabin2) the warm pool flickers with the fire
      [snowOut, snowWin, snowWin2].forEach((s) => { s.material.uniforms.t.value = t; });
      bulbMat.uniforms.t.value = t; heroSpark.material.uniforms.t.value = t;
      OUT.children.forEach((o) => { if (o.userData.smoke != null) { const k = ((t * .25 + o.userData.smoke / 6) % 1); o.position.y = RIDGE + 1.3 + k * 4; o.position.x = FIRE.x + Math.sin(t * .5 + k * 3) * .3 + k * .8; o.material.opacity = .28 * (1 - k); o.scale.setScalar(.7 + k * 2.4); } });
      decoG.traverse((o) => { if (o.userData.twinkle) o.material.emissiveIntensity = o.userData.twinkle * (1 + .12 * Math.sin(t * 1.7) + .06 * Math.sin(t * 4.3)); else if (o.userData.rays) { o.material.rotation = t * .08; o.material.opacity = .42 + .1 * Math.sin(t * 1.3); } });
      // (v7.02) the snake: a slow look round, a gentle breath, now and then a flick of the tongue
      if (SNAKE.headG && inside) {
        // (cabin2) now and then a slow look round and back (not a constant sway), plus a tiny idle drift and a breath
        if (t > SNAKE.nextTurn) { SNAKE.turn0 = t; SNAKE.turnA = (Math.sin(t * 12.9898) > 0 ? 1 : -1) * (.28 + .12 * Math.abs(Math.sin(t * 4.1))); SNAKE.nextTurn = t + 8 + 5 * Math.abs(Math.sin(t * 7.7)); }
        const tk = (t - SNAKE.turn0) / 5.2, env = tk < 0 || tk > 1 ? 0 : tk < .22 ? ease(tk / .22) : tk < .7 ? 1 : 1 - ease((tk - .7) / .3);
        const yaw = SNAKE.turnA * env + .03 * Math.sin(t * .37), lift = .003 * Math.sin(t * 1.25);
        SNB.yaw.value = yaw; SNB.lift.value = lift; SNAKE.headG.rotation.y = yaw; SNAKE.headG.position.y = SNB.piv.value.y + lift;
        const tg = SNAKE.tongue, k = (t - SNAKE.next) / .55;
        if (k >= 0 && k <= 1) { tg.visible = true; tg.scale.z = Math.max(.001, Math.sin(k * PI) * .85); tg.rotation.z = Math.sin(k * PI * 6) * .2; }
        else if (k > 1) { tg.visible = false; SNAKE.next = t + 5 + ((t * 7.31) % 1) * 6; }
      }
    } else flames.forEach((f) => { f.material.uniforms.t.value = 1.3; f.rotation.y = Math.atan2(camera.position.x - FIRE.x, camera.position.z - FIRE.z); });
    P18T.forEach((f) => f(t, rm, dt));   // (P18 cabinart: the art's own small animations - snakes, glowing log cracks)
    // hero present's floor light breathes very gently
    if (renderer.shadowMap.enabled && (shDirty || anims.length)) { renderer.shadowMap.needsUpdate = true; shDirty = false; }
    renderer.render(scene, camera);
    // (cabin2) slices of the room's preparation after a frame of the preview (up to ~half a second, so the wait is not
    // stretched by drawing the outside between every slice), then the frame is shown as drawn
    if (afterDraw.length) { const f0 = performance.now(); do { afterDraw.shift()(); } while (afterDraw.length && performance.now() - f0 < 450); }
    if (camMoved || moving) O.onCamera && O.onCamera();
    dirty = false;
    if (shadowWant != null && !tween && !anims.length) { setShadows(shadowWant); shadowWant = null; }
    if (ftLog.length < 4000) ftLog.push(dt);
    // adaptive quality: if frames are slow for a while, step down (fewer pixels first, shadows last); if they are fast
    // for a long while, step back up - never past a level that was already too slow
    if (!hitch) frames.push(dt); if (frames.length > 90) frames.shift();
    if (O.fixedQuality || PREVIEW) return;
    const avgN = (n) => { const a = frames.slice(-n); return a.reduce((x, y) => x + y, 0) / a.length; };
    if (frames.length >= 6 && lv > 0 && avgN(6) > 90) { ceil = lv - 1; frames = []; setLevel(lv - 1); }
    else if (frames.length >= 30 && lv > 0 && avgN(30) > 30) { ceil = lv - 1; frames = []; setLevel(lv - 1); }
    else if (frames.length >= 90 && lv < ceil && avgN(90) < 13 && now - upAt > 8000) { upAt = now; frames = []; setLevel(lv + 1); }
  }
  let upAt = 0;
  const ftLog = [];
  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  function flushAfter() { while (afterDraw.length) afterDraw.shift()(); }   // (a stopped or covered room still finishes preparing)

  // ===== P18 cabinart: a camera hook for the art checks (tools/tests only; the page never passes O.debugCam) =====
  if (O.debugCam) O.debugCam((p, t, fov) => { tween = null; look.yaw = look.pitch = look.ty = look.tp = 0; cam.p.set(p[0], p[1], p[2]); cam.t.set(t[0], t[1], t[2]); cam.fov = fov || 50; dirty = true; });
  // ===== /P18 cabinart =====
  setLevel(lv);
  resize();
  // the room's own reflections for the glass baubles and the gold (made once from the room itself). This must come
  // BEFORE any shader is compiled: an environment map changes every standard material's shader (v6.98 - it used to be
  // set just after the up-front compile, which made that compile useless).
  try {
    // (v7.05) the reflections come from a tiny stand-in "room" (a warm-to-cool gradient dome and a few glowing cards
    // where the fire, the tree lights and the moonlit windows are), not from rendering the whole cabin six times. That
    // render was the biggest block of work when the Cabin opened (it also compiled every material a second time, without
    // the environment map, for nothing): the loading wait froze for seconds on a phone. Now it is a few milliseconds.
    const pm = new T.PMREMGenerator(renderer), es = new T.Scene();
    es.add(new T.Mesh(new T.SphereGeometry(10, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
      vertexShader: "varying vec3 vp; void main(){ vp=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "varying vec3 vp; void main(){ float h=vp.y; vec3 c=mix(vec3(.16,.08,.04),vec3(.34,.2,.11),smoothstep(-1.0,.1,h)); c=mix(c,vec3(.2,.24,.36),smoothstep(.1,1.0,h)); gl_FragColor=vec4(c,1.0); }" })));
    const card = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
    card(0xff9a40, 7, 6, -1, -5, 4, 3);      // the fire
    card(0xffd08a, 3.5, -6, 1.5, -4, 3, 4);   // the tree's lights
    card(0x9fbcff, 3, -3, 4, -7, 4, 3);       // the moonlit window
    card(0xffe6c0, 1.6, 0, 8, 2, 6, 3);      // the warm ceiling bounce
    const env = pm.fromScene(es, .03).texture; scene.environment = env; pm.dispose();
    es.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  } catch (e) {}

  /* ---------------- prepare(): everything the entrance needs, ready BEFORE it starts (v6.98) ----------------
     Root cause of "the entrance stops halfway" (measured, see docs/quality/cabin.md): shaders were compiled during the
     walk - on the first frame (+10 programs: the presents and tree decorations are added after create(), the
     environment map was set after the up-front compile) and again at the door (+9: the outdoor lights were hidden with
     the exterior, which changes every lit shader), then once more when the automatic quality step turned the shadows
     off (+16). Each is a frame of seconds on a phone, and the camera's clock waited through it: a stop, then a jump.
     Now: wait for the ornament pictures, upload every texture, compile (in parallel where the browser can) for outside
     and inside, draw one frame from each side, time a frame to pick the quality - all while "Lighting the fire..." shows.
     Resolves { lite, ms, level, gpu }: lite = this device is too slow for 3D (or has only a software renderer). */
  let prepP = null;
  const gpuName = (() => { try { const gl = renderer.getContext(), x = gl.getExtension("WEBGL_debug_renderer_info"); return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || ""); } catch (e) { return ""; } })();
  const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName);
  function syncDraw(sh) {
    const t = performance.now();
    if (sh && renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;   // (v7.05: compile the shadow pass now too)
    renderer.render(scene, camera);
    try { const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } catch (e) {}
    return performance.now() - t;
  }
  function placeCam(v) { cam.p.copy(v.p); cam.t.copy(v.t); camera.position.copy(v.p); camera.lookAt(v.t); camera.fov = v.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
  const idle = () => new Promise((r) => setTimeout(r, 0));
  // (v7.05) the first draw of each thing finishes its shader and sends its shape to the graphics card. Done here for
  // EVERYTHING in the room and outside (also what is behind the camera, which used to wait until the walk-in or the
  // first look round turned towards it - a stall in the middle of the entrance), and in slices with a pause between
  // them, so the page never stops for seconds in one go while "Lighting the fire..." shows
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const afterDraw = [];   // (cabin2) work to do right after a frame's draw, in the same task (the preview's slices)
  // list: what to draw (default: everything visible); N slices (0 = one slice per material, so a slice compiles at most
  // one new shader - in software rendering a shader can take seconds, and several in one slice froze the page); onK
  // (fraction done); live: run the slices right after the preview's own frames (budgeted); rest: the layer a drawn
  // slice goes back to (2 = hidden in the preview)
  async function warm(list, N, onK, live, rest) {
    const rend = list ? list.slice() : [], lights = [];
    if (!list) scene.traverseVisible((o) => { if (o.isLight) lights.push(o); else if (o.isMesh || o.isPoints || o.isSprite || o.isLine) rend.push(o); });
    else scene.traverse((o) => { if (o.isLight) lights.push(o); });
    rest = rest || 0;
    let groups = [];
    if (N === 0) { const by = new Map(); rend.forEach((o) => { const k = [].concat(o.material || []).map((m) => m.uuid).join() + (o.isInstancedMesh ? "i" : ""); if (!by.has(k)) by.set(k, []); by.get(k).push(o); }); groups = [...by.values()]; }
    else { N = Math.max(1, Math.min(N || 16, rend.length || 1)); const per = Math.ceil(rend.length / N); for (let k = 0; k < N; k++) groups.push(rend.slice(k * per, (k + 1) * per)); }
    const fc = rend.map((o) => o.frustumCulled), camL = camera.layers.mask;
    lights.forEach((l) => l.layers.enableAll());
    rend.forEach((o) => { o.frustumCulled = false; if (!list) o.layers.set(0); });
    const others = []; if (list) scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && rend.indexOf(o) < 0 && o.layers.isEnabled(1)) { others.push([o, o.layers.mask]); o.layers.disable(1); } });
    // (cabin2) a slice is drawn into ONE pixel in the corner (scissor), over what is already there: the shaders are made
    // and the shapes uploaded just the same, but the pixels cost nothing - and in the live preview the slice runs right
    // after the frame's own draw, in the same task, so what the page shows is always the whole outside view
    let done = 0;
    const slice = (G) => {
      G.forEach((o) => o.layers.set(1));
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
      camera.layers.set(1);
      try { renderer.render(scene, camera); } finally { camera.layers.mask = camL; renderer.setScissorTest(false); renderer.autoClear = ac; }
      G.forEach((o) => o.layers.set(rest));
      done++; if (onK) onK(done / groups.length);
    };
    try {
      if (live && running && !paused) await new Promise((res) => { groups.forEach((G, k) => afterDraw.push(() => { slice(G); if (k === groups.length - 1) res(); })); });
      else for (const G of groups) { slice(G); await idle(); }
    } finally {
      rend.forEach((o, i) => { o.layers.set(rest); o.frustumCulled = fc[i]; }); camera.layers.mask = camL;
      others.forEach(([o, m]) => { o.layers.mask = m; });
      if (!list) lights.forEach((l) => l.layers.set(0));
    }
  }
  function prepare(o) {
    if (prepP) return prepP;
    o = o || {};
    prepP = (async () => {
      const T0 = performance.now(), info = { gpu: gpuName, software };
      // 1. the tree's ornament pictures (never wait for ever)
      await Promise.race([Promise.all(Object.values(ORN_CACHE).map((t) => t.userData.ready)), new Promise((r) => setTimeout(r, 2500))]);
      // (a software renderer - no usable graphics card - gets the simple Cabin straight away: nothing more to prepare)
      if (software && !O.fixedQuality && !O.force3d) { PREP = Object.assign(info, { lite: true, totalMs: Math.round(performance.now() - T0) }); return PREP; }
      // (cabin2) ... and one that asked for the 3D room anyway ("Try 3D") starts at the lowest level: it always ended there,
      // but only after every shader had been made twice (with shadows, then again without - 8 s frozen at a time)
      if (software && !O.fixedQuality) { ceil = 0; setLevel(0); setShadows(false); shadowWant = null; }
      // 2. every texture to the graphics card now
      const texs = new Set();
      scene.traverse((ob) => [].concat(ob.material || []).forEach((m) => {
        for (const k in m) { const v = m[k]; if (v && v.isTexture) texs.add(v); }
        if (m.uniforms) for (const u in m.uniforms) { const v = m.uniforms[u].value; if (v && v.isTexture) texs.add(v); }
      }));
      [GLOW, VIEW_TEX.d, VIEW_TEX.n].forEach((t) => t && texs.add(t));
      texs.forEach((t) => { try { if (t.image) renderer.initTexture(t); } catch (e) {} });
      await idle();
      // 3. the hover outline / glow's shaders, compiled with the rest (a stand-in mesh for a moment)
      const tmp = new T.Mesh(new T.BoxGeometry(.01, .01, .01), outlineMat); tmp.position.set(0, -50, 0); scene.add(tmp);
      const tmpI = new T.Mesh(tmp.geometry, outlineMat); giftsG.add(tmpI);
      const was = OUT.visible;
      const comp = async () => { try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (e) { try { renderer.compile(scene, camera); } catch (e2) {} } };
      const m = fitted(VIEWS.main), out = { p: new T.Vector3(...VIEWS.out.p), t: new T.Vector3(...VIEWS.out.t), fov: VIEWS.out.fov + (aspect < 1 ? 14 : 0) };
      if (o.preview) {
        // (cabin2) the quick entrance: first only what is seen from outside (the snowy cabin, its walls, the sky) is made
        // ready and SHOWN, with the page's progress hint over it; the room inside is then made ready behind it in
        // small slices, each followed by a normal frame of the live outside view (snow falling, a gentle drift) - the
        // picture never freezes for the whole wait, and the walk-in starts from exactly this view
        const rend = [], lights = [], inner = [];
        scene.traverse((ob) => { if (ob.isLight) lights.push(ob); else if (ob.isMesh || ob.isPoints || ob.isSprite || ob.isLine) rend.push(ob); });
        lights.forEach((l) => l.layers.enableAll());
        const inRoom = (ob) => { for (let q = ob; q; q = q.parent) { if (q.userData.shell) return false; if (q === ROOM) return true; } return false; };
        rend.forEach((ob) => { if (inRoom(ob) || ob === tmp || ob === tmpI) { inner.push(ob); ob.layers.set(2); } });
        showOut(true); placeCam(out); PREVIEW = true;
        // (a cheaper picture while it waits: the preview draws at a lower pixel ratio; the walk gets its own back)
        setPR(Math.max(.75, renderer.getPixelRatio() * .6));
        // where the browser can build shaders in the background (KHR_parallel_shader_compile - most real phones and
        // computers), the outside's and then the room's shaders are built that way, and the page keeps drawing
        const par = renderer.extensions.has("KHR_parallel_shader_compile") && renderer.compileAsync;
        const outside = rend.filter((ob) => inner.indexOf(ob) < 0);
        if (par) { try { await renderer.compileAsync(OUT, camera, scene); } catch (e) {} }
        await warm(outside, 0, (k) => o.onProgress && o.onProgress(k * .3));
        syncDraw(true); info.previewMs = Math.round(performance.now() - T0);
        if (o.onPreview) o.onPreview();
        await nextFrame();
        // the room, in slices, between frames of the outside view
        if (par) { try { await renderer.compileAsync(ROOM, camera, scene); } catch (e) {} }
        await warm(inner, 0, (k) => o.onProgress && o.onProgress(.3 + k * .65), true, 2);
        rend.forEach((ob) => ob.layers.set(0)); lights.forEach((l) => l.layers.set(0));
        info.compileMs = Math.round(performance.now() - T0);
        await comp();   // (everything is compiled by now: this only confirms it)
        scene.remove(tmp); giftsG.remove(tmpI);
        info.warmMs = Math.round(performance.now() - T0) - info.compileMs;
      } else {
        // 4. compile, for outside and for inside (KHR_parallel_shader_compile keeps the page responsive where it exists)
        showOut(true); await comp(); showOut(false); await comp(); showOut(was);
        scene.remove(tmp); giftsG.remove(tmpI);
        info.compileMs = Math.round(performance.now() - T0);
        // 5. one real frame from outside and one from inside (uploads every shape), then time a frame inside
        showOut(true); placeCam(out); await warm(); syncDraw(true); await idle();
        showOut(false); placeCam(m); await warm(); syncDraw(true); await idle();
        info.warmMs = Math.round(performance.now() - T0) - info.compileMs;
      }
      if (o.preview) { setPR(levelPR()); showOut(false); placeCam(m); syncDraw(true); }   // (uploads + the shadow pass, from inside; the outside view is drawn again before the page shows a frame)
      let ms = syncDraw();
      // 6. the quality for this device: a slow frame steps the level down now (not in the middle of the walk)
      // (one jump to the level whose pixels should fit ~30 ms - the cost grows with the pixel ratio squared - then one check)
      for (let i = 0; i < 2 && !O.fixedQuality && !o.noBench && ms > 45 && lv > 0; i++) {
        const pr0 = renderer.getPixelRatio(), sh0 = renderer.shadowMap.enabled, dpr = window.devicePixelRatio || 1;
        let t = lv - 1;
        while (t > 0 && ms * Math.pow(Math.min(dpr, LV[t][0]) / pr0, 2) * (sh0 && !LV[t][1] ? .8 : 1) > 30) t--;
        ceil = t; setLevel(t); setShadows(LV[t][1]); shadowWant = null;
        if (sh0 && !renderer.shadowMap.enabled) await comp();
        syncDraw(); if (o.preview) { showOut(true); placeCam(out); renderer.render(scene, camera); }
        await idle(); if (o.preview) { showOut(false); placeCam(m); } ms = syncDraw();
      }
      if (o.preview) { showOut(true); placeCam(out); renderer.render(scene, camera); PREVIEW = false; info.preview = true; } else showOut(was);   // (cabin2: back to the outside view in the same task - no flash of the room)
      info.ms = Math.round(ms); info.level = lv; info.pixelRatio = renderer.getPixelRatio(); info.shadows = renderer.shadowMap.enabled;
      info.lite = !O.fixedQuality && !O.force3d && (software || (lv === 0 && ms > 140));
      info.totalMs = Math.round(performance.now() - T0);
      PREP = info; dirty = true;
      return info;
    })();
    return prepP;
  }
  let PREP = null, PREVIEW = false;

  return {
    canvas, start, stop() { stop(); flushAfter(); }, pause(p) { paused = !!p; if (paused) flushAfter(); }, resize, setDay, setGifts, setDeco, enter, view, tug, unwrap, flare, project, pointOf, prepare,
    prepared: () => PREP, frameTimes: (clear) => { const a = ftLog.slice(); if (clear) ftLog.length = 0; return a; },
    setAdvent(days, today) { const k = days.join() + "|" + today; if (advState.k === k) return; advState = { days: days.slice(), today, k }; drawAdvent(); },
    resetGift(d) { const G = GIFTS[d]; if (!G) return; G.reset = 1; const k = giftKey; giftKey = ""; setGifts(JSON.parse(k || "[]")); },
    size() { return [cw, ch]; },
    stats() { const i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, points: i.render.points, programs: (i.programs || []).length, textures: i.memory.textures, geometries: i.memory.geometries }; },
    projectPoint(x, y, z) { const r = { width: cw, height: ch }; v3.set(x, y, z).project(camera); if (v3.z > 1) return null; return { x: (v3.x + 1) / 2 * r.width, y: (1 - v3.y) / 2 * r.height }; },
    skip() { tween = null; return enter(false); },
    setHover, viewName: () => viewName,
    // (P18 cabinux) the look-around: read it, turn by an amount (arrow keys), set it (tests), zoom, and back to the view
    look: () => ({ yaw: look.yaw, pitch: look.pitch, zoom: look.zoom, ty: look.ty, tp: look.tp, tz: look.tz, away: Math.abs(wrapPI(look.ty)) > .06 || Math.abs(look.tp) > .06 || Math.abs(look.tz - 1) > .03, far: Math.abs(wrapPI(look.yaw)) > .85 || Math.abs(look.pitch) > .6 }),
    lookBy(dy, dp) { if (!inside || (tween && tween.path)) return; look.vy = look.vp = 0; look.ty += dy; look.tp += dp; if (reduced()) { look.yaw = look.ty; look.pitch = look.tp; } dirty = true; },
    setLook(yaw, pitch, zoom, instant) { look.vy = look.vp = 0; look.ty = yaw; look.tp = pitch; if (zoom != null) look.tz = clamp(zoom, ZOOM_MIN, ZOOM_MAX); if (instant) { look.yaw = look.ty; look.pitch = look.tp; look.zoom = look.tz; } dirty = true; },
    zoomBy(f) { if (!inside) return; look.tz = clamp(look.tz * f, ZOOM_MIN, ZOOM_MAX); if (reduced()) look.zoom = look.tz; dirty = true; },
    resetLook() { look.vy = look.vp = 0; look.yaw = wrapPI(look.yaw); look.ty = look.tp = 0; look.tz = 1; if (reduced()) { look.yaw = look.pitch = 0; look.zoom = 1; } dirty = true; },
    zoomRange: () => [ZOOM_MIN, ZOOM_MAX], exploring: () => exploring || !!down,
    snakeInfo: (id) => { const sn = SNAKE_BY[id]; if (!sn) return null; const d = sn.grp.userData; return { speciesId: d.speciesId, name: d.name, fact: d.fact }; }, snakes: () => Object.keys(SNAKE_BY),
    seen, labelPoint, screenOf, solidCount: () => solids().length, hidden: (x, y, z) => hidden(new T.Vector3(x, y, z)),
    busy: () => !!tween, quality: () => ({ level: lv, levels: LV.length, pixelRatio: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled, gpu: gpuName, software }), setQuality: setLevel,
    camera: () => ({ p: cam.p.toArray().map((x) => +x.toFixed(2)), t: cam.t.toArray().map((x) => +x.toFixed(2)), fov: cam.fov, inside,
      eye: camera.position.toArray().map((x) => +x.toFixed(3)), dir: camera.getWorldDirection(new T.Vector3()).toArray().map((x) => +x.toFixed(4)) }),   // (P18 cabinux: where the eye really is and looks)
    hit: hitAt, scene: () => scene,
    // (v7.02) does the tree's topper fit? Its bounding box against the leader's tip, every roof beam and the ceiling,
    // plus (for the current camera) the gap on screen between the topper and the nearest cross tie
    fit() {
      ROOM.updateMatrixWorld(true);
      const tb = new T.Box3(), b = new T.Box3(), lead = TREE.base + TREE.h + .03;
      decoG.traverse((o) => { if (o.userData.topper && (o.isMesh || (o.isSprite && !glows.includes(o)))) { if (o.isSprite) { o.updateMatrixWorld(); const p = new T.Vector3().setFromMatrixPosition(o.matrixWorld); tb.expandByPoint(p.clone().addScalar(-o.scale.x / 2)); tb.expandByPoint(p.clone().addScalar(o.scale.x / 2)); } else tb.union(b.setFromObject(o)); } });
      if (tb.isEmpty()) return { topper: null };
      const gap = (A, B) => Math.hypot(Math.max(0, A.min.x - B.max.x, B.min.x - A.max.x), Math.max(0, A.min.y - B.max.y, B.min.y - A.max.y), Math.max(0, A.min.z - B.max.z, B.min.z - A.max.z));
      let minGap = 1e9, hits = 0;
      // each beam in its own frame (the rafters are sloped: their world box would be far too big)
      const inv = new T.Matrix4(), lb = new T.Box3();
      ARCH.forEach((m) => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); inv.copy(m.matrixWorld).invert(); lb.makeEmpty();
        for (let i = 0; i < 8; i++) lb.expandByPoint(v3.set(i & 1 ? tb.max.x : tb.min.x, i & 2 ? tb.max.y : tb.min.y, i & 4 ? tb.max.z : tb.min.z).applyMatrix4(inv));
        const g = gap(lb, m.geometry.boundingBox); if (g === 0) hits++; minGap = Math.min(minGap, g); });
      const c = tb.getCenter(new T.Vector3()), ceilY = WALL_H + (1 - Math.abs(c.x) / (RW + .6)) * (RIDGE - WALL_H) - .3;
      // on screen: the topper's projected box vs the collar ties' projected boxes (px)
      const rect = (B) => { const r = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < 8; i++) { v3.set(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).project(camera); const x = (v3.x + 1) / 2 * cw, y = (1 - v3.y) / 2 * ch; r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); } return r; };
      const tr = rect(tb); let screenGap = 1e9;
      ARCH.forEach((m) => { if (Math.abs(m.rotation.z) > .01) return; b.setFromObject(m); if (b.max.x - b.min.x < 2) return; const r = rect(b); const dx = Math.max(0, r[0] - tr[2], tr[0] - r[2]), dy = Math.max(0, r[1] - tr[3], tr[1] - r[3]); screenGap = Math.min(screenGap, Math.hypot(dx, dy)); });
      const r3 = (v) => +v.toFixed(3);
      return { topper: { min: tb.min.toArray().map(r3), max: tb.max.toArray().map(r3), size: tb.getSize(new T.Vector3()).toArray().map(r3) }, leaderTip: r3(lead), footBelowTip: r3(lead - tb.min.y),
        beamHits: hits, gapToBeams: r3(minGap), ceilingAbove: r3(ceilY), gapToCeiling: r3(ceilY - tb.max.y), treeWidth: 2.84, screenGapToTies: Math.round(screenGap) };
    },
    // (P0 memory, 27 Dec 2026: everything the room made is let go - geometries, materials, textures (with the canvases they
    // were drawn on), the environment map, the WebGL context itself - so a closed Cabin holds no GPU memory)
    dispose() {
      stop(); if (ro) ro.disconnect(); else window.removeEventListener("resize", resize);
      const seen = new Set(), free = (x) => { if (x && !seen.has(x) && x.dispose) { seen.add(x); try { x.dispose(); } catch (e) {} } };
      // (a material's textures and its shader hook are also unhooked: three.js itself keeps the last InstancedMesh it hit-tested,
      // and through a hook that one kept this whole room - every texture canvas - alive after the room was gone)
      const mats = (m) => { (Array.isArray(m) ? m : [m]).forEach((mt) => { if (!mt || seen.has(mt)) return; for (const k in mt) { const v = mt[k]; if (v && v.isTexture) { free(v); mt[k] = null; } } if (mt.uniforms) for (const k in mt.uniforms) { const v = mt.uniforms[k] && mt.uniforms[k].value; if (v && v.isTexture) { free(v); mt.uniforms[k].value = null; } } free(mt); mt.onBeforeCompile = () => {}; }); };
      try { scene.traverse((o) => { if (o.geometry) free(o.geometry); if (o.material) mats(o.material); if (o.customDepthMaterial) mats(o.customDepthMaterial); if (o.shadow && o.shadow.map) free(o.shadow.map); }); } catch (e) {}
      if (scene.environment && scene.environment.isTexture) free(scene.environment);
      if (scene.background && scene.background.isTexture) free(scene.background);
      scene.clear && scene.clear();
      try { const im = new T.InstancedMesh(new T.BufferGeometry(), new T.MeshBasicMaterial(), 0); im.raycast(new T.Raycaster(), []); } catch (e) {}   // (three.js's kept hit-test object now holds this empty one)
      renderer.dispose(); if (renderer.forceContextLoss) try { renderer.forceContextLoss(); } catch (e) {}
      canvas.remove();
    }
  };
}
