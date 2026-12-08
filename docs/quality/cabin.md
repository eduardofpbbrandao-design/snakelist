# Christmas Cabin — v6.98 quality notes (area `cabin`)

Helper branch work (not versioned, not deployed, artifact not rebuilt — the lead does that).
Files: `tools/christmas/cabin3d.js`, `tools/christmas/cabin.js`, `tools/christmas/cabin.css` → built by
`python3 tools/build-christmas.py` into `christmas/cabin3d.js`, `christmas/xmas.js`, `christmas/xmas.css`.
New test: `tests/cabin-v698.js`. Evidence: `docs/evidence/cabin-v698/`.

**Important limit for every number below:** this machine has no GPU. Headless Chromium draws WebGL with SwiftShader
(software, on the CPU), so absolute frame rates are 10–100x lower than on any real phone or computer. The numbers are
useful to compare before vs after on the same machine and to see stalls (frames of many seconds), not as real-device
frame rates. No real phone, iPad or Safari was tested.

---

## 1. The entrance stops halfway

**Problem.** Opening the Cabin plays a walk from outside, up the path, through the door into the room. Eduardo: it
freezes/lags and the entrance "stops halfway".

**Root cause (measured).** A frame recorder (camera position, `renderer.info.programs` and the frame time on every
`requestAnimationFrame`) showed three shader-compile stalls *during* the walk:

| When | What happened | Programs | Frame |
|---|---|---|---|
| First frame of the entrance | the presents and tree decorations are added after `create()`, and the environment map (`scene.environment`, PMREM) was set *after* the up-front `renderer.compile()`, which changes every `MeshStandardMaterial` shader — so the up-front compile was wasted and everything compiled on frame 1 | 59 → 69 | 17.6 s desktop / 31.1 s phone |
| Passing the door | the exterior group `OUT` held 4 lights (3 point lights + the moon). `showOut(false)` hid that group, which changes the scene's light count, and three.js rebuilds every lit material's shader when the light count changes | 69 → 78 | 5.1 s desktop / 11.4 s phone |
| Just after (phone) | the automatic quality step turned shadows off (`shadowMap.enabled` is part of every lit shader) | 78 → 94 | 10.8 s |

While a frame takes seconds the picture is frozen; the entrance's clock then skipped ahead (its "hitch" rule), so the
camera **stopped, then jumped** — on the phone run it stood at 16 % of the path for 11 s and then jumped to 97 %
(`entrance-timeline-before-after.png`, bottom panel). On a real phone GPU each compile is tens to hundreds of ms, so
9–16 programs at once is a stall of one to a few seconds at exactly those points — matching "stops halfway".

**Change (implemented).**
- `showOut()` no longer hides lights: the outdoor lights live in their own always-visible group (`EXTL`) and are
  dimmed to intensity 0 inside. Same lights in the scene at all times = no recompiles at the door.
- `scene.environment` is created *before* any compile.
- New `prepare()` in `cabin3d.js`, awaited by `cabin.js start3d()` while the existing "Lighting the fire…" loading
  state shows: waits for the ornament pictures (max 2.5 s), uploads every texture (`renderer.initTexture`), compiles
  for outside and inside with `renderer.compileAsync` (parallel where `KHR_parallel_shader_compile` exists) including
  the hover-outline shader, draws one real frame from outside and one from inside (uploads all geometry), then times a
  frame to choose the quality level (section 3). Only then does the entrance start.
- `setDeco()` skips rebuilding identical decorations (it was rebuilt a second time right before the walk).
- Shadow on/off switches requested by the adaptive quality are deferred until no camera move / animation runs.

**Result (same machine, software WebGL).** No shader is compiled during the entrance any more (programs constant:
73 on the desktop runs, 40 on the phone runs, 41 in `tests/cabin-v698.js`).

| | Desktop before | Desktop after | Phone before | Phone after |
|---|---|---|---|---|
| Longest frame during the entrance | 17 583 ms | 2 383 ms | 31 082 ms | 617–1 017 ms |
| Frames drawn during the entrance | 11 | 14 | 10 | 12–19 |
| Shaders compiled during the entrance | +9 (+10 on frame 1) | 0 | +9 (+10 on frame 1) | 0 |
| Biggest camera jump between two frames | 6.3 m | 3.8 m (even steps) | 12.7 m | 4–5 m (even steps) |
| From pressing the tab to standing in the room | 34.4 s | 44.4 s* | 61.7 s | 29.8–36.8 s |

\* desktop is slower overall on the software renderer because `prepare()` steps the quality down there (an extra
compile). A real user on a software renderer does not get the 3D room any more (section 3: simple Cabin in 7 s); on
a real GPU the preparation is a few frames. Phone after = two runs (noise on this machine is large).

Evidence: `entrance-timeline-before-after.png` (camera progress vs time: flat = frozen, vertical = skipped ahead),
`entrance-frames-desktop-before-after.jpg`, `entrance-frames-phone-before-after.jpg` (the walk with a stepped clock so
the frames are evenly spaced; the look of the walk itself is unchanged).

## 2. Measurements (renderer.info, frame times, memory)

Script: `/tmp/.../cabin/measure.js` (not in the repo): desktop 1366x900 DPR 1; phone 390x844 DPR 3, touch, Playwright
CDP `Emulation.setCPUThrottlingRate` 4x. In the room, view "main", after the entrance:

| | Desktop before | Desktop after | Phone before | Phone after |
|---|---|---|---|---|
| Draw calls | 440 | 334 | 293 | 198 |
| Triangles | 373 858 | 284 074 | 340 782 | 251 878 |
| Shader programs | 95 | 73 | 94 | 40 |
| Textures / geometries | 63 / 508 | 64 / 459 | 63 / 438 | 63 / 398 |
| JS heap | 58 MB | 43 MB | 54 MB | 51–61 MB |
| Idle frame time (software) | ~2 000 ms (0.5 fps), lv 1 | 430–820 ms (~1.7 fps), lv 0 | 10 766 ms max, 0.26 fps | 500–717 ms p95, 2.2–3.2 fps |
| Quality level chosen | 3 → 2 → 1 during/after the walk | 0 (chosen while loading) | 2 → 1 after the walk | 0 (chosen while loading) |

Where the draw calls / triangles went: the tree's 110 fairy-light bulbs, 26 baubles + caps, 41 eave bulbs and 52
icicles were one mesh (one draw call) each → now instanced (`inst()`), one draw call per colour; the needle clumps
use an 8x5 instead of 10x7 sphere; the fireplace stones an icosahedron of detail 2 instead of 3, with smooth normals
(so they look as soft as before). The new snake ornaments add 1 draw call (~13k triangles).

## 3. Adaptive quality + lightweight fallback

**Implemented.**
- Two quality tables: phones (`pointer: coarse` or a small screen) = pixel-ratio steps .75/1/1.25/1.5/2 with no
  shadow maps (the painted contact shadows still ground everything); computers = .75/1 without shadows, then
  1/1.25/1.5/2 with shadows. Start: phone 1.5x, computer 1.5x with shadows; weak devices (≤ 2 GB or ≤ 2 cores) lower.
- `prepare()` times a synced frame (render + 1-pixel `readPixels`) and jumps straight to the level whose pixels should
  fit ~30 ms (cost ∝ pixel ratio²), then checks once — so the level is chosen *before* the walk, not during it.
- While running: 6 frames > 90 ms or 30 frames > 30 ms average → one level down (pixel ratio first, shadows last);
  90 frames < 13 ms → one level up, never past a level that was already too slow, at most every 8 s. Snow particles
  follow the level (350–1400 flakes outside, 60 instead of 160 at the windows on the lowest level).
- **Simple Cabin (no 3D):** no WebGL, a software renderer (SwiftShader / llvmpipe / "Basic Render"), or level 0 still
  slower than 140 ms per frame → the existing 2D Cabin (same presents, same Advent claim, same rewards) with one quiet
  line "Simple Cabin - this device is slow for the 3D room" and a **Try 3D** button. The choice is remembered in
  `localStorage["sl-cabin-lite"]="1"` (new key; next visit opens the 2D Cabin straight away without downloading
  three.js); Try 3D removes it and loads the 3D room anyway. `XM_CABIN_QUALITY` (tests) or `XM_CABIN_3D` force 3D.
- Measured: simple Cabin shown 6.8 s (desktop) / 12.7 s (phone, 4x CPU) after pressing the tab on first visit; after
  that it opens immediately with no 3D download (test). Evidence: `simple-cabin-fallback-after.jpg`.

## 4. The look

**Implemented (kept the existing v6.79 room — log cabin, tree, stone fireplace with shader flames, stockings,
wreaths, armchair, side table + cocoa, rug, snowy windows with falling snow, plush snake — and polished it):**
- **Snake ornaments**: 12 glossy coiled snakes (emerald, red, gold) hang on the tree for everyone: a tapering
  spiral body with darker bands like the logo's snake, a round head with two eyes, a little gold loop. Built in code
  (`snakeOrnGeo()`), one instanced mesh. `tree-snake-ornaments-after.jpg`.
- **Today's present** gets slow warm sparkles rising around it (22 points, one draw call) on top of its existing floor
  glow and "Today / Tap to open" tag; hidden with reduced motion / Calm and once it is opened.
- Softer fireplace stones (smooth normals).
- Soft lighting kept (MeshStandardMaterial + ACES tone mapping, no toon/cel shading). All assets procedural, no new
  binary files, nothing taken from any game.

**First pass, not done then:** no sofa, no new lighting or bloom. The second pass (section 8) adds the sofa,
lamp, string lights, new papers and more. Eduardo has not seen either pass yet.

Evidence: `room-desktop-before-after.jpg`, `room-phone-before-after.jpg`, `tree-snake-ornaments-after.jpg`.

## 5. Interaction + saved progress

Unchanged flow: enter → presents → today's present highlighted (tag + floor glow + new sparkles) → tap 3 times (shake,
tears) → lid off → the Advent calendar's own reward reveal (`EV.advent.door(d)`, the same claim). **No storage key
was renamed or changed in meaning** (`sl-ev-advent:xmas2026:local`, `sl-xmas-cabin-state`, `sl-egg-countdown-present`,
`sl-cabin-hint3d`). The only new key is `sl-cabin-lite` (a per-device display choice).

Checked with the real date (8 Dec): door 8 claimed once, reward shown, after a reload doors are still `1,2,3,4,5,8`
and present 8 shows opened (`is-claimed`) — desktop and phone, before and after (`open-present-*-before-after.jpg`).
Faked date 12 Dec (Playwright clock): today's highlighted present is day 12 (`tests/cabin-v698.js`).

## 6. Tests run

(cabin-v698, cabin-3d and xmas-h12-h15 were re-run on the final build.)

| Test | Result |
|---|---|
| `tests/cabin-v698.js` (new: no compile during the entrance, lights kept, faked date, sparkles, quality API, simple Cabin + remembered + no 3D download + claim once + reload kept + Try 3D) | 22 PASS, ALL PASSED |
| `tests/cabin-3d.js` (desktop + phone + reduced motion: lazy load, entrance + skip, views, 3 taps + claim once, opened present, sound gated, surprise present, full screen, saved state, exit) | 73 PASS, ALL PASSED |
| `tests/cabin-v672.js` (the 2D room = the simple Cabin) | 70 PASS, ALL PASSED |
| `tests/xmas-h12-h15.js` (Christmas tasks + Cabin state, account switch) | 22 PASS, ALL PASSED |
| `tests/christmas-r4.js` | stops with a reload timeout at line 143-144 (33 PASS before it) — the same stop is recorded for the pre-change bundle in the checklist (CB10), not caused by this change |

## 7. Limitations / unfinished

- No GPU here: real-device frame rates, real compile times and the benchmark thresholds (45 ms / 140 ms) are not
  validated on a real phone, iPad or Safari. Thresholds may need tuning after Eduardo tries it.
- Safari has no parallel shader compile, so `prepare()` there compiles synchronously behind the loading state (a
  longer "Lighting the fire…", but no stall in the walk).
- A desktop that steps from shadows to no shadows while idle still compiles once (deferred to a moment when nothing
  moves).
- The first open on a device that ends up on the simple Cabin still downloads three.js and builds the room once
  (to measure it), unless it has a software renderer (decided before the textures/compile step).

## 8. Visual rebuild, second pass (v2)

This builds on the existing room. It is not a new model; everything is still procedural (canvas-painted textures and
code-built shapes), there is no cel shading, and no image or model files were added.

**Added or changed:**

- **Presents.**
  - New wrapping papers in a classic festive palette (cranberry, pine, gold, navy, cream, teal; the old purple and pink are gone).
  - Patterns: candy-cane stripes, polka dots with small dots between, snowflakes with branches, stars, gingham, holly with berries, little pines, and wavy SnakeList snakes. Each paper has a faint sheen.
  - Every third present uses glossier paper.
  - Varied sizes: one tall present and one flat, wide one.
  - Fuller bows.
  - Today's present has a warm additive halo, on top of its floor glow, the rising sparkles and the page's "Today / Tap to open" tag. A 3D "Today" tag was tried and removed because it sat under the page's own tag.
- **Tree.**
  - A cranberry-and-popcorn bead garland in swags round five tiers (one instanced mesh).
  - Up to 150 fairy lights (was 110).
  - The snake ornaments, star/topper and ribbon choices are unchanged, so the decorations you earn still look the same.
- **Fireplace.**
  - A wide soft halo round the opening.
  - A warm additive pool of firelight on the floor and hearth. No extra light was added, so shaders and light count stay the same.
- **Stockings.**
  - A name stitched on each fluffy cuff ("Noodle", "Hiss", "Ziggy", just for fun).
  - Cream knitted heel and toe on every pattern.
  - The plain pattern gets green and gold bands.
  - The stocking pattern you earn still applies to all three.
- **Sofa.** A new cranberry woven sofa faces the fire, with cushions, a plaid pillow, a cream pillow and a throw. The side table now sits in front of it like a coffee table.
- **Side table.** A bigger top, a plate of chocolate-chip cookies, and a glow of steam over the cocoa.
- **Lamp.** A brass floor lamp with a glowing linen shade (emissive) in the corner behind the tree, with halos and a warm floor pool.
- **String lights.** Warm bulbs swagged along the top of the back wall (bulbs instanced, halos in one points draw).
- **Draw calls.** The armchair, side table, sofa, grate logs and wood basket are each baked into one mesh per material. The mantel bulbs and berries and the wreath berries are instanced. This pays for everything above.

**Numbers** (`renderer.info` in the room after the entrance; same script and sizes as section 2: desktop 1366x900,
phone 390x844 DPR 3; fixed quality level, so before and after are compared like for like):

| View | Desktop lv 0, before → after | Desktop lv 3 (shadows), before → after | Phone lv 1, before → after |
|---|---|---|---|
| Room ("main") draw calls | 334 → 297 | 334 → 300 | 198 → 215 |
| Room triangles | 245 674 → 290 202 | 284 074 → 329 092 | 251 878 → 296 316 |
| Presents view draw calls | 178 → 191 | 178 → 192 | 166 → 177 |
| Tree view draw calls | 137 → 151 | 137 → 152 | 161 → 172 |
| Fire view draw calls | 171 → 130 | 171 → 130 | 155 → 110 |
| Shader programs | 40 → 45 | 48 → 53 | 40 → 45 |
| Textures | 63 → 68 | 64 → 70 | 63 → 68 |

- All views stay within the targets: 350 or fewer desktop draw calls and 220 or fewer on the phone.
- The phone's "main" view is +17 draw calls: it is pulled back, so it now also sees the string lights, garland and sofa corner. That is 215, just under the 220 target, so there is little headroom left.
- Triangles are up about 45k, mostly the bead garland and the sofa.
- The new shader programs are all compiled in `prepare()`. `tests/cabin-v698.js` still checks that the entrance compiles none (45 programs, unchanged over 36 frames).
- Adaptive quality and the simple 2D Cabin are unchanged and still pass their tests.

**Evidence** (in `docs/evidence/cabin-v698/`):

- `room-desktop-before-after-v2.jpg`
- `room-phone-before-after-v2.jpg`
- `open-present-desktop-before-after-v2.jpg` and `open-present-phone-before-after-v2.jpg`: 3 taps, reward, reload. Door 8 was claimed once, and after the reload doors are still `1,2,3,4,5,8` before and after, with 0 page errors.
- `closeups-after-v2.jpg`: presents, stockings, tree, fireplace.

**Limits:**

- Everything was looked at only on software WebGL. Real-GPU frame rates, and how the additive glows look on real screens, have not been checked.
- On desktop the sofa is only partly in the main view (bottom right corner). On the phone only its cream throw shows.
- The lamp is mostly hidden behind the tree in the main view.
- The stocking names are invented, playful snake-pet names, not user data.

**Tests run on the final v2 build:**

| Test | Result |
|---|---|
| `tests/cabin-v698.js` | ALL PASSED (22) |
| `tests/cabin-3d.js` | ALL PASSED |
| `tests/cabin-v672.js` | ALL PASSED |
| `tests/xmas-h12-h15.js` | ALL PASSED in 3 of 5 runs |

The two `xmas-h12-h15.js` failures were both in its two-tab Advent check ("both doors are kept…"). That section claims doors through `SL_EVENTS.advent` in two tabs and never loads the Cabin's 3D code, so the failures look like a timing race in that test rather than this change. It is noted here rather than hidden.
