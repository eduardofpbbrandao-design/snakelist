# Christmas Cabin v6.99 - art direction rebuild (cabin helper)

Eduardo (11): the Cabin is "ugly, not cozy, resembles a poorly made clay project".
Goal: a polished, cosy, stylised winter cabin made from original procedural assets. It should be neither photoreal nor a childish cartoon, and not plastic or clay.
Lighting comes first: warm amber firelight, soft tree lights and cool blue moonlight through the windows.

The v6.98 work is all kept:
- the entrance fix (prepare() compiles every shader before the walk-in);
- adaptive quality and the 2D fallback (`sl-cabin-lite`);
- the Advent rules;
- the claimed rewards and progress (no storage key or format touched).

Files: `tools/christmas/cabin3d.js` (almost everything) and `tools/christmas/cabin.js` (one function, `tugGift`). The `christmas/` bundle is regenerated with `python3 tools/build-christmas.py`.

## Classification (KEEP / POLISH / REDESIGN / SIMPLIFY / REMOVE / REBUILD)

| Component | Verdict | What changed |
|---|---|---|
| Lighting | REBUILD | Firelight key light (shadows) from the hearth. Cool hemisphere sky. One warm fill. Tree glow light. Moonlight spot light and light shafts at the windows. The light count is the same outside and inside, so there are no recompiles on entry. |
| Tone mapping / grade | REDESIGN | ACES at exposure 0.95 (AgX was tested and rejected: it turned the reds pink). Soft rim light on every material, warm fog, a gentle vignette. |
| Log walls | REBUILD | Thinner dark-walnut logs with bark texture and end rings. Pale chinking walls between the logs (the logs used to read as orange clay tubes). |
| Beams / ceiling | POLISH | Oak beam texture, dark plank ceiling. |
| Windows | POLISH | Cream frames with dark trim. Fog-free snowy night outside. Moonlight shaft on the floor. |
| Floor | REDESIGN | Eight-board oak planks (were stretched orange boards). |
| Rug | REDESIGN | Rectangular Nordic-border wool rug in deep cranberry (was a loud red/green bullseye). |
| Sofa / armchair | POLISH | Draped tartan plaid instead of the flat cream throw; shapes kept. |
| Side table, mug, cookies, lamp | KEEP | - |
| Tree | REBUILD | 7 tiers of lobed, drooping branch shells with needle texture and bump, built as one merged mesh. Trunk, wooden tub with brass bands, soil, inner glow. |
| Ornaments | REDESIGN | Baubles hang on gold threads under branch tips (they used to float on the surface). |
| Snake ornaments | KEEP | The 12 coiled snakes from v6.98, now hung on the new branches. |
| Garland | POLISH | Smaller gold and cranberry beads in gentle swags. |
| Tree lights | POLISH | Smaller warm bulbs on the branch tips and ribs. A brighter tree light. |
| Topper | KEEP | - |
| Presents (paper) | REDESIGN | Nine printed papers: pinstripe, snake scales, snowflakes, tartan, stars, little snakes, holly, dots and kraft. Box-projected UVs give the same pattern scale on every face. Crisp bevelled boxes. |
| Ribbons / bows | REBUILD | Flat satin ribbons and a modelled two-loop bow with tails (was a puffy yellow tube bow). |
| Present opening | POLISH | Gentle sway that settles (no bouncing or spinning). The lid lifts, glides and tilts with a rising warm glow. Crinkled tissue paper inside. The camera eases back to the room after the reward is closed. |
| Fireplace | REBUILD | Cut-stone face with jitter and mortar, a lintel with keystone, and jambs. Brick firebox with ember glow. Flagstone hearth. Oak mantel with corbels. Iron fire-dog. |
| Flames | REBUILD | New layered noise (fbm) flame shader (6 sheets), an ember bed, rising sparks and stronger firelight flicker. |
| Stockings | POLISH | Knitted stitch texture and a thinner, cleaner shape. Names and positions kept. |
| Plush snake | POLISH | Forest-green body and small button eyes (was a lime toy). |
| Advent calendar, wreath, picture | KEEP | - |
| Exterior | POLISH | Moonlit key light. Deep-red door. Brighter porch lantern. Cool night fog. |
| Entrance | POLISH | The look target blends smoothly from the cabin to the door to the room (it used to turn suddenly). The door opens in time with the walk. Weak devices (memory ≤ 2 GB or ≤ 2 cores) get a shorter 3.2 s walk from the porch. |
| prepare() / adaptive quality / 2D fallback | KEEP | Not changed; tests still pass. |
| Rewards, Advent rules, storage keys | KEEP | Not touched. |
| Interactions | KEEP | Presents/Advent, tree, fireplace, stockings and Exit only. |

## Per item

### Lighting and grade
- **Problem:** flat, evenly orange light everywhere. Nothing reads as firelight or moonlight. The colours were saturated like toy plastic.
- **Root cause:** a strong ambient light plus a neutral key light. No tone mapping strategy. No contrast between warm and cool.
- **Planned / implemented:**
  - weak ambient (0.1);
  - warm key DirectionalLight (0xffa95e, 1.25) coming from the fire, with soft shadows;
  - cool hemisphere (0x6f86c6 / 0x3a2214);
  - a single warm fill;
  - the fire PointLight (17, flickering);
  - the tree glow light;
  - a moonlight spot at the window, plus additive shaft planes;
  - ACES at 0.95;
  - a shared rim-light uniform (one shader variant);
  - warm FogExp2, and a vignette quad on the camera.

  showOut() only changes intensities, colours and positions: there are never new lights and never fog = null. That keeps prepare()'s compiled programs valid.
- **Screenshots:** `docs/evidence/cabin-v699/desktop-main.jpg`, `phone-main.jpg`.
- **Limitations:** the overall picture is darker and moodier than v6.98 on purpose. On a very dim screen the corners can look dark.

### Architecture (logs, beams, windows, floor, rug, furniture)
- **Problem:** fat orange logs and stretched boards. The rug was a bullseye. Everything had the same soft, clay-like shading.
- **Implemented:**
  - logs radius 0.168 with bark and end-ring textures;
  - chinking walls (ShapeGeometry with window and door holes);
  - oak plank floor;
  - dark ceiling, oak beams;
  - a Nordic-border rug;
  - a plaid on the sofa;
  - cream window frames.
- **Screenshots:** `desktop-main.jpg`, `desktop-exterior.jpg`.

### Tree
- **Problem:** a smooth cone of leaf cards. Ornaments floated on the surface.
- **Root cause:** cone geometry with leaves stuck on top; no branch silhouette.
- **Implemented:**
  - 7 tiers × 2 shells of lobed, drooping branch rings;
  - vertex colours from dark inside to light tips;
  - herringbone needle texture plus bump;
  - leader cone merged in, so the whole tree is one mesh (one draw call);
  - trunk, tub with brass bands, soil, inner glow;
  - baubles on threads under branch tips (instanced);
  - snake ornaments on branches;
  - garland swags;
  - small warm bulbs.

  One bug was found and fixed: reversed index winding had made the faces point down.
- **Screenshots:** `desktop-tree.jpg`, `phone-tree.jpg`.

### Presents and opening
- **Problem:** plain paper, a puffy tube bow, and the pattern stretched on the sides.
- **Implemented:**
  - nine pattern papers (including snake scales and little snakes) with box-projected UVs;
  - bevelled boxes;
  - flat satin ribbons;
  - a modelled bow (strip geometry, cached);
  - tissue paper in opened boxes.
- **Interaction:**
  - tap → the camera eases in → subtle sparkle highlight;
  - each tap gives a small sway that settles (sine envelope, 0.64 s; no bounce, no spin);
  - the third tap opens it: the lid lifts and glides off, with a warm glow rising;
  - the reward follows;
  - 0.7 s after the reward is closed, the camera eases back to the room (`easeBack` in cabin.js `tugGift`).
- **Screenshots:** `desktop-presents.jpg`, `phone-presents.jpg`, `opening-before.jpg`, `opening-after.jpg`, `opening-unwrap-after.jpg`, `phone-open2.jpg`, `phone-open5-after.jpg`.

### Fireplace and stockings
- **Problem:** pillowy round stones, a flat cartoon flame, plain red stockings.
- **Implemented:**
  - instanced cut stones;
  - lintel and keystone;
  - brick firebox with ember glow;
  - flagstones;
  - oak mantel with corbels;
  - fire-dog and ember bed;
  - an fbm flame shader with 6 layered sheets, plus sparks;
  - knitted stockings (same names, same tap target).
- **Screenshots:** `desktop-fire.jpg`, `desktop-stockings.jpg`, `phone-fire.jpg`, `phone-stockings.jpg`.

### Entrance
- **Implemented:**
  - the look target blends smoothly (smoothstep) from the cabin to the door and then into the room;
  - the door opens within the walk;
  - everything is still preloaded by prepare();
  - weak devices get the short porch path (3.2 s instead of 5.6 s).
- **Evidence:** `entrance-strip.jpg`.

## Performance

The machine has no GPU (SwiftShader software WebGL). Other helpers' browsers were running at the same time (load average about 18 on 4 cores). Because of this, absolute frame rates are not real-device numbers. Old (v6.98 bundle) and new were run back to back under the same load. Renderer counts (draw calls, triangles, programs) are exact.

Fixed quality 3, desktop 1366×900, night (`stats.js`):

| View | Draw calls old → new | Triangles old → new | Median frame ms old → new |
|---|---|---|---|
| Exterior | 477 → 471 | 370k → 277k | 1019 → 678 |
| Main | 297 → 295 | 329k → 235k | 2346 → 1562 |
| Tree | 151 → 150 | 253k → 160k | 2965 → 1052 |
| Fireplace | 130 → 134 | 198k → 124k | 1359 → 1185 |
| Presents | 191 → 190 | 271k → 180k | 2095 → 1632 |

Shader programs: 53 → 65. All are compiled in prepare() before the entrance. Textures: 70 → 77.

Phone 390×844, DPR 3, CPU 4x, automatic quality:

| View | Draw calls old → new | Triangles old → new |
|---|---|---|
| Exterior | 255 → 251 | 303k → 210k |
| Main | 215 → 211 | 296k → 202k |
| Tree | 172 → 172 | 263k → 169k |
| Fireplace | 110 → 117 | 86k → 76k |
| Presents | 177 → 178 | 269k → 175k |

Programs: 45 → 57. Both versions chose automatic level 0 (pixel ratio 0.75, no shadows).

Frame time on phone, old and new run alternately (new, old, new, old), median ms:

| View | old run 1 / run 2 | new run 1 / run 2 |
|---|---|---|
| Exterior | 2070 / 1608 | 925 / 1594 |
| Tree | 2431 / 1582 | 784 / 1576 |
| Fireplace | 852 / 919 | 775 / 1231 |

The cleanest single number is prepare()'s own synchronous draw time of the main view, the same draw the adaptive level is chosen from: old 1028 / 961 ms → new 537 / 622 ms. Run-to-run noise on this busy machine is ±50%. The fireplace view may cost slightly more, because of the layered flame shader. Nothing measured is clearly slower than v6.98.

Entrance on phone (`measure.js`, forced 3D, CPU 4x):
- programs stay at 57 from the first entrance frame to the room, so nothing compiles during the walk;
- in the room: 211 draw calls and 202k triangles (old: 408 calls and 367k triangles at the same automatic level 0).

## Tests

After `python3 tools/build-christmas.py` (9 Dec 2026, headless Chromium, software WebGL):

| Test | Result |
|---|---|
| tests/cabin-v698.js | ALL PASSED (22). The entrance compiles no programs, the light count is the same outside and inside, today's present follows the date, and the 2D fallback still claims once. |
| tests/cabin-3d.js | ALL PASSED (72) |
| tests/cabin-v672.js | ALL PASSED (69) |
| tests/xmas-h12-h15.js | ALL PASSED (22) |
| tests/christmas-r4.js | ALL PASSED (77) |

The scripted look run (night, desktop and phone) opened door 9 with three taps, and the claim was saved: doors went from 1–5 to 1–5 plus 9. No page errors appeared; the only console errors were the blocked external requests.

Evidence: `docs/evidence/cabin-v699/`. It holds before | after pairs for each view (desktop-*, phone-*), the opening sequence before and after, the lid frames (opening-unwrap-after.jpg) and entrance-strip.jpg. The entrance strip is 10 frames: exterior → porch → door opening → room → default view.

## Limitations / not done
- All checks ran on headless software WebGL. The look on real phones and GPUs was not seen.
- Shader programs went up by 12. This costs a little more preparation time while "Lighting the fire..." shows, not during the walk.
- The sofa, armchair, topper and Advent calendar shapes are unchanged.
- The snake ornaments are the v6.98 models.
- The entrance frame strip was captured on a busy software renderer. On a real device the walk is smoother than the strip suggests.
