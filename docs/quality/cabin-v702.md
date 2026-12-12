# Christmas Cabin v7.02 - snake, star, materials, entrance (cabin helper)

Eduardo (12 Dec): the Cabin is "still terrible". The snake "looks horrible" ("a toy worm"). The star "does not fit". The objects look "poorly modeled" and "clay". The entrance "freezes or suddenly stops".

This round builds on v6.99 and does not redo it. These are all kept as they were:
- lighting design;
- prepare() / no compiles during the walk;
- adaptive quality;
- the 2D fallback;
- Advent rules, storage keys and rewards.

Files:
- `tools/christmas/cabin3d.js` (all the 3D work) and the generated `christmas/cabin3d.js`;
- `tests/cabin-v698.js` (one check rewritten for the new light design; see below).

`cabin.js` and `cabin.css` were not changed.

All screenshots come from the real 3D path. The machine has no GPU (SwiftShader software WebGL), so the shots force the 3D Cabin (`XM_CABIN_QUALITY` / `XM_CABIN_3D`). Without that it would fall back to the 2D Cabin. Shots use fixed quality 3 (desktop) and 3 (phone, 390x844 @2x), night, 9 Dec 2026.

## Classification

| Component | Verdict | Reason / change |
|---|---|---|
| Decor snake (the "plush") | REBUILD | It was a round tube plus a ball head (a toy worm). It is now a modelled Emerald Tree Boa made as one continuous sweep, with a real neck and head, eyes, mouth, nostrils, tongue, scales and a pattern. It sits in a natural resting coil with the neck raised in an S, and it is animated. |
| Snake ornaments on the tree (12) | REBUILD | They are built from the same snake model: a tapered coil, a distinct head with a neck, glossy eyes with highlights and bands. Still one instanced draw call. |
| Snake on the middle stocking | REBUILD | It was a green tube with a sphere. It is now the same snake model. |
| Gold snake topper (`top-snake`) | REBUILD | It was a flat sprite. It is now a modelled gold snake on a foot. |
| Golden / Aurora star toppers | REBUILD | It was an over-sized (0.68 m) puffy extrusion that turned to and fro and sat right against a beam. It is now a faceted five-point star, 0.375 m, standing on a gold collar over the leader tip and facing the room. It no longer spins. |
| Roof trusses | REDESIGN | The tie beams at the top of the walls (y 3.6-3.9) ran through the topper's height. They became collar ties at y 4.42-4.68. The back truss has no collar tie, because it sat visually right behind the topper. |
| Finial (default topper) | POLISH | Slightly smaller (0.56 m), sits on the leader. |
| Tree foliage | POLISH | It read as big banana leaves. Changes: 17 → 8 lobes per tier (was 12 → 6), each branch a slightly different length, a lower rib, and a fine needle texture with no dark middle "vein". |
| Fireplace stone | POLISH | The dense pits read as sponge cake. The stone now has quieter grain, wrapped soft mottling (no tile seams), a lower bump and cooler tones. |
| Stockings | REBUILD | They were flat cookie-cutter extrusions. They are now soft, rounded knitted stockings (leg, heel, foot). Same names, positions and tap target. |
| Mantel garland | POLISH | 460 slimmer sprigs in deeper, varied greens (was 260 fat five-sided spikes). |
| Lights (performance) | SIMPLIFY | The outdoor lantern and window lights, plus a second moon, were separate lights kept at 0 indoors, and every room pixel still paid for them. Now the same 3 point lights play both parts, and the key light is the moon outside. The scene has 7 lights, not 11, and the count is the same outside and inside. |
| Entrance lighting | POLISH | The point lights blend from their outdoor to their indoor roles as the camera nears the door, so the room seen through the opening door is already lit. |
| Main view | POLISH | FOV 50 → 52 and the target 0.08 m higher, so the topper has headroom in the frame. |
| Everything else (presents, rug, sofa, armchair, Advent board, windows, exterior, prepare(), quality levels, 2D fallback, rewards) | KEEP | Unchanged, apart from the light sharing. |

## 1. The snake

**Problem.**
- A uniform tube (radius 0.085) with a squashed sphere for a head, so there was no neck and no head shape.
- Button eyes, no mouth.
- A flat stripe texture.
- Coiled like a spring.

**Root cause:** primitives (TubeGeometry + SphereGeometry) stuck together.

**Change.** A new `snakeSweep()` builds every snake as ONE surface along a spine:
- The tail tapers to a point.
- The body is a little fuller mid-body. Its back is round and its belly flatter (super-ellipse cross-section).
- The head profile comes from a table in body radii (`HEADK`):
  - rounded snout;
  - widest at the angle of the jaws (1.24×);
  - flatter than the body (0.8×);
  - a neck narrower than the head (0.84×).
- Normals are welded across the seam.

The look follows the Emerald Tree Boa photo in `species-photos/hero/corallus-caninus-900.webp`.

- **Colour** is painted per vertex:
  - emerald back with oval white spots across the spine;
  - yellow-green flanks;
  - pale yellow belly;
  - a darker crown and yellow lips on the head.
- **Scales:** an overlapping-shingle scale texture (free edge to the tail) with its own bump map.
- **Eyes:** a pale silver-green iris, a vertical slit pupil, a dark rim and a painted highlight, on a glossy sphere. They are set into the head a third of the way back and look sideways and a little forward.
- **Mouth line:** a thin tube following the surface from the snout to the jaw angle, curving up at the back.
- **Nostrils and tongue:** two nostrils, and a forked tongue.
- **Pose:**
  - two turns of resting coil on the rug, the inner turn riding up on the outer one;
  - an irregular, not perfectly round coil;
  - the tail lying loose;
  - the neck rising in an S with the head held level, in three-quarter view towards the room.
- **Hat:** a small fitted Santa hat with a flopping tip.
- **Animation (cheap):**
  - a vertex-shader bend (`bw` weight, one uniform pair) turns the neck slowly. The head parts ride on a group turned the same way.
  - a slight breathing lift;
  - a tongue flick every 3.5-8.5 s.
  - It stops with reduced motion.
- **Position:** moved to (0.3, -2.0), open floor in front of the Advent board. The old plush overlapped day 14's present by 0.07 m (measured from the slot layout); the new spot has 0.59 m clearance.
- **Ornaments:** the same model at rb 0.0135 in a flat spiral, with the head resting on the outer turn and banded vertex colours. Instance colour (emerald, cranberry, gold) is kept, so it is still one draw call.
- **Stocking snake:** shares the decor snake's material, so no extra shader.

**Evidence:**
- `snake-closeup.jpg` (old closest view vs new head close-up);
- `snake-room.jpg`;
- `snake-vs-reference.jpg` (reference photo vs result);
- `snake-ornament-after.jpg`;
- `phone-snake.jpg`;
- `desktop-main.jpg`.

**Compared with the reference:**
- Matches: head shape (jaw angle wider than the neck, flat crown, rounded snout), slit pupil in a pale eye, scale rows, emerald back with white dorsal marks, yellow belly.
- Differs:
  - the lips are less yellow than the real snake's;
  - there are no labial pits;
  - the head scales are the same size as the body scales (real boas have small granular head scales);
  - the green is deeper, to sit in the warm room.

## 2. The star / topper - measured

Bounding boxes, from scene inspection (`fit2.js`). The new build also exposes `XM.cabin.three().fit()`.

| | Topper box y | Width | Nearest cross beam y | 3D gap to beams | Screen gap to beam, main view 1366x900 |
|---|---|---|---|---|---|
| v7.01 golden star | 3.40-4.04 | 0.68 | tie 3.60-3.90 (z -3.4, behind the tree) | 0.18 m | **0 px (overlaps)** |
| v7.01 finial | 3.40-4.02 | 0.26 | tie 3.60-3.90 | 0.23 m | **0 px (overlaps)** |
| v7.02 golden / aurora star | 3.44-3.90 | 0.375 | collar 4.42-4.68 (z -1.8) | 0.57 m | 79 px |
| v7.02 finial | 3.40-3.96 | 0.24 | collar 4.42-4.68 | 0.53 m | 72 px |
| v7.02 gold snake topper | 3.46-4.05 | 0.455 | collar 4.42-4.68 | 0.43 m | 57 px |

Other measurements:
- **Rafters:** checked in each rafter's own frame, so the slope does not inflate the box. No topper touches any beam (`beamHits: 0`).
- **Ceiling:** 0.78-0.91 m clearance above every topper.
- **Leader tip (3.50):** every topper's foot starts 0.04-0.10 m below the tip, so it sits on the tree, not floating.
- **Size:** the star is 0.375 m wide on a 2.84 m-wide tree.
- **Facing:** all toppers face the main view and do not spin. The star has a gentle emissive twinkle instead.

**Evidence:** `star-closeup.jpg`, `star-main.jpg`, `finial-closeup.jpg`.

## 3. Materials and composition

- **Tree:** more, narrower branches with varied lengths, and fine needles with no centre vein. It reads as fir, not leaves (`desktop-tree.jpg`, `phone-tree.jpg`).
- **Stone:** no sponge texture or tile seams (`desktop-fire.jpg`).
- **Stockings:** round, soft and knitted (`desktop-stockings.jpg`).
- **Garland:** fuller and darker.
- **Ceiling:** the vaulted ceiling opens up with the collar ties, and the main view has the topper fully in frame.

Not changed: the presents (v6.99 papers and bows), the rug and the furniture. The presents and furniture shots show them unchanged apart from the lighting.

## 4. Entrance

Root causes fixed in v6.98/v6.99 (compiles during the walk, light count changes) stay fixed. This round:
- made each frame cheaper (7 lights instead of 11 per lit pixel);
- removed a possible visual pop by blending the lights before the door.

Frame times come from software WebGL on a shared 4-core machine (load average 11-15 from other helpers), so the absolute numbers are not device numbers. What is reliable:
- the counters stay flat through the walk (nothing compiled, uploaded or built);
- the relative numbers, because old and new ran back to back.

**Desktop low-resolution probe** (480x300, forced 3D, auto quality → level 0; `measure.js`). The low resolution makes software raster cheap enough that compile, upload or JS spikes would stand out.

| | Entrance frames | Median frame | p95 | Max | Spikes (> 2.5× median) | Programs / textures / geometries during walk |
|---|---|---|---|---|---|---|
| v7.01 | 43 | 133 ms | 200 ms | 317 ms | 0 | 57 / 79 / 363 (constant) |
| v7.02 | 71 | 83 ms | 117 ms | 167 ms | 0 | 63 / 81 / 364 (constant) |
| v7.02 final (after the light blend) | 73 | 83 ms | 100 ms | 167 ms | 0 | 59 / 81 / 364 (constant) |

**Phone** (390x844 @3x, 4× CPU, forced 3D): both builds run at about 1.5 fps on software GL (median 567 ms old, 633 ms new), so the frame time cannot be judged here. The counters again stay constant through the walk: programs 63, textures 81, geometries 340. Old had 1 spike (1.5 s); new had none.

- **Shader programs after prepare():** 59 new vs 57 old (+1 for the snake's bend shader). Two more were avoided by:
  - reusing the snake material on the stocking;
  - dropping the eye's emissive map;
  - using non-indexed facets instead of `flatShading` for the star.
- **Room:** 269 draw calls (old 261); 276k triangles (old 218k), from the denser tree and the snake.
- **create() cost:** measured per section. The tree costs about +40 ms on this machine and the snake about +25 ms. Most of the open time is the environment-map render (the same as before).

The frame strip (`entrance-strip.jpg`, fixed 120 ms clock step, 12 frames each) shows a continuous walk for both builds: exterior → path → door opening → room. In v7.02 the room is already warmly lit through the opening door.

## Tests (final build, headless Chromium, software WebGL)

| Test | Result |
|---|---|
| tests/cabin-v698.js | ALL PASSED. One check was rewritten. It asserted "≥ 3 outdoor lights dimmed to 0 inside", which is the old mechanism, deliberately replaced. It now asserts the same light count outside and inside (7 / 7) with none wasted (0 dark). "No shader compiled during the entrance" still passes. |
| tests/cabin-3d.js | ALL PASSED |
| tests/cabin-v672.js | ALL PASSED |
| tests/xmas-h12-h15.js | ALL PASSED |
| tests/christmas-r4.js | ALL PASSED |

No page errors. The only console errors are the blocked external requests.

## Not done / uncertain

- Everything was seen on software WebGL only. Real GPUs and phones were not seen, and the frame-time numbers are relative, not device numbers.
- The snake's shadow-map depth pass does not include the neck bend, so the head's shadow lags by the bend angle (at most about 0.2 rad). Phones have no shadow maps.
- The tree is still built from stylized lobes. Very close up (only in the debug `orn` view) the branches look like broad planks.
- Not reworked: the presents, rug, sofa, armchair, wreath and Advent board. Eduardo's "decorations look bad" may still apply to the wreath and the bows.
- The exterior's warm light pools under the windows are a little weaker (the window lights are now the shared lights).
- The debug views `snake`, `snakehead`, `star` and `orn` exist in `VIEWS` for checking. They are not offered in the page UI.
