# Cabin 3D room: art pass (P18 cabinart)

Scope: the art of the Christmas Cabin's 3D room (`tools/christmas/cabin3d.js`, generated into `christmas/cabin3d.js` by
`tools/build-christmas.py`). This covers geometry, materials, textures, lighting, fire, decorations and new animated
snakes. Camera, controls, labels and present interactions belong to the "cabinux" pass and were not touched.
Every edit sits in a block marked `P18 cabinart`.

Status: **TESTED - NOT DEPLOYED** for the items marked as changed below. The work is on the worktree branch only. Nothing
has been pushed, and the version was not bumped.

## Classification

| Component | Verdict | What happened |
|---|---|---|
| Armchair | REBUILD | It was a chunky toy: a wide slab seat, stretched stripe texture and sausage arms. It is now a club chair at real sizes (seat about 0.45 m high, about 0.9 m wide). It has a base with a piped seam, a crowned cushion with piping, rolled arms with piping and round front faces, and a tufted back with buttons and a top roll. The back leans 7°. It has turned walnut legs, a velvet material with sheen (no stripes), a cable-knit throw over the left arm and a smaller pillow. |
| Fireplace / firebox | REBUILD | **Root cause of the "flat orange box":** the mortar back slab's front face (z .2) covered the whole opening, and the firebox's back was buried inside the log wall. The slab is now cut around the opening, and the firebox is shallow and placed in front of the wall. The opening now reads as a dark sooty box. |
| Fire | REDESIGN | There were a few big orange shapes and two large glow sprites. Now 9 smaller teardrop flame tongues use a noise-torn shader with a white-gold core and a blue root. The glow sprites are smaller, and the sparks are fewer but varied. The light is 16 instead of 22, has distance decay and sits further out, so the hearth is no longer blown out. |
| Logs | REDESIGN | The logs are now charred, with shared crack textures, and their undersides glow with a flicker. There are 4 logs on fire-dogs with knobs. |
| Brick / hearth | POLISH | The brick is darker, with less emissive. The flagstones have a bump map. |
| Rug | REDESIGN | The loud round rug is now a braided wool rug: concentric rings of slanted loops in muted colour families, with a bump map. |
| Log walls (bark) | POLISH | The grain and knots are quieter, and a bump map was added. |
| Ceiling | FIX | A pre-existing bug: a mid-line `//` comment swallowed the ceiling boards' `fillRect`, so they were never painted and the roof read as almost black. It now shows its boards. |
| Window light | FIX | A pre-existing bug of the same kind: the window spotlight was never added to the room. It is now added. |
| Sofa | KEEP (+FIX) | Unchanged, except a pre-existing bug fix: the snowflake pillow was never added, and now is. |
| Tree | POLISH (ribbon only) | The gold ribbon was a wide hoop standing off the tree. It now follows the tree's outline, weaving in and out with a thinner tube. The branches are unchanged; they still need work (see Unfinished). |
| Presents, stockings, garland, advent board, wreath, window | KEEP | These already read well in the before-shots. |
| Hearth cushion | POLISH | It is smaller (r .48) and covered in sage cable-knit, with a contact shadow. It is the Corn Snake's bed. |
| Emerald plush snake | REMOVE | It was replaced by the real species snakes below. The `SNAKE.head`/`SNAKE.dir` fields used by the views are kept and now point at the Corn Snake. |
| Bare left wall | NEW | A walnut bookshelf (instanced books, a lantern and pine cones) and a Green Tree Python perch now fill the empty wall. |

## Snakes (D18-CABIN-SNAKES)

Each snake has a body that follows a path. Every frame, cross-section rings are laid along a dense path. The head is
shaped, the tail tapers, the belly is flat, and the skin is a canvas-painted pattern with a bump map. A forked tongue
flicks now and then. With reduced motion the snakes stay in their first pose. Each snake's group and body carry
`userData { speciesId, name, fact }`.

| Snake | speciesId (app id) | Pose / motion | Fact (quoted from) |
|---|---|---|---|
| Corn Snake | `pantherophis-guttatus` | A loose coil on the hearth cushion; every so often the head lifts and turns | "The Corn Snake, also called the Red Rat Snake, is a colourful, non-venomous constrictor of the south-eastern and south-central United States." — `species/corn-snake-pantherophis-guttatus.html` |
| Green Tree Python | `morelia-viridis` | The classic flat stacked coil, draped over a perch in a stoneware crock with moss; breathing only | "Its babies hatch either bright yellow or brick-red - and both kinds turn green later." — `species/green-tree-python-morelia-viridis.html` |
| California Kingsnake | `lampropeltis-californiae` | Crawls a closed loop round the bookshelf's middle shelf, sides and top; it rests about 7 s in every 22 s. Its position comes from the clock, so slow devices see the same crawl | "It eats rattlesnakes, and proteins in its blood neutralize their venom." — `species/california-kingsnake-lampropeltis-californiae.html` |

The test checks that each fact appears in that species page's own text and that each id is a species card on the page.
The colours (corn orange-red saddles, python green with a pale dorsal line, kingsnake dark brown with cream bands) were
chosen by eye to match each species' typical appearance; they were not measured from photos.
There is no tap handler yet. Tapping a snake to show its species card belongs to the UI pass (cabinux).

A bug in the new snake code, found and fixed during the pass: the triangle winding was inverted, so the normals
pointed inwards and the snakes' sides washed out white. It is fixed (`idx.push(a, b, a+1, a+1, b, b+1)`).

## Performance

The only renderer available here is SwiftShader (software WebGL in headless Chromium), so frame times are **not**
representative of real devices. The machine's load average was about 15–20 during these runs. **Not tested on a real
GPU, phone or tablet.**

| Measure (quality 3 = full, 1366x768, SwiftShader) | Before | After |
|---|---|---|
| Draw calls | 336 | 352 |
| Triangles | 327k | 328k |
| Shader programs | 42 | 46 |
| Textures | 64 | 71 |
| Frame median (software, loaded machine) | ~1.7–1.8 s | ~1.7 s |

| tests/cabinart-p18.js (quality 0, SwiftShader) | Frames in 4 s | Median frame | Calls | Triangles |
|---|---|---|---|---|
| Desktop 1366x768 | 5–8 | 0.5–1.6 s | ~335–340 | 351k |
| Phone 390x844 | 13–25 | 0.17–0.27 s | 225 | 271k |

The geometry and draw-call budget barely moved, because the new furniture is baked (merged by material) and the books
are one instanced mesh. The snakes rebuild their vertex positions on the CPU each frame (three bodies of a few thousand
vertices). The resting snakes only change slowly, and nothing moves with reduced motion or while the outside view is
shown. The existing quality tiers (shadows, pixel ratio, lite mode) are unchanged and still apply. The goals of 60 fps
on desktop and at least 30 fps on mid phones **cannot be verified here**.

## Evidence

`docs/evidence/cabinart-p18/` holds side-by-side before (v7.09) and after JPEGs from the same fixed cameras. They were
rendered by a standalone harness that imports the room module with a debug camera hook:

- 1366x768: overview, fireplace, tree, presents, furniture, details, snakes, chair, firebox, wide, left, gtp, shelf, corn (`*-1366.jpg`).
- 390x844 at DPR 2: overview, fireplace, tree, presents, furniture, details, snakes, chair (`*-390.jpg`).

## Tests (run one at a time, SwiftShader)

| Test | Result |
|---|---|
| tests/cabinart-p18.js (new) | 32 PASS, 0 FAIL (desktop + phone) |
| tests/cabin-3d.js | 73 PASS, ALL PASSED |
| tests/cabin-v698.js | 23 PASS, ALL PASSED |
| tests/cabin-v672.js | 70 PASS, ALL PASSED |
| tests/xmas-v699.js | 21 PASS, ALL PASSED |
| tests/christmas-r4.js | 26 then 33 PASS, 0 FAIL, but it crashed both times on timing under load (a Playwright `clock.pauseAt` "Cannot fast-forward to the past" error, then a page-load timeout). Both happen in the Advent/events panel steps, which this pass does not touch. **Not a clean pass.** |

## Unfinished

- Tree branches (only the ribbon changed), sofa, presents, windows and stockings were left as they were.
- No tap handler for the snakes (cabinux owns the UI).
- No real-device fps numbers.
- christmas-r4 should be re-run on a quieter machine.
