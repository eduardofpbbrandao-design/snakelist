# Christmas Cabin, round 2 (helper `cabin2`, 14 Dec 2026)

Status: **TESTED - NOT DEPLOYED** (worktree branch, not merged, not live, version not bumped).

Goal (Eduardo): a cosy, premium cabin with the warm, playful, polished feel of a winter-festival game lobby. It should be
stylized, not clay and not photoreal, and use no copied game assets, names or characters. Entering must not stall.

## Verdict (honest)

Clearly better than v7.05 in every view we compared. The walls are no longer orange and stripy: they have grain, knots,
end rings and chinking. The presents look festive and varied, the default topper is a gold star, the snake sits curled
on its own cushion by the fire with its face clear, and the outside has snow on the eaves and sills, warm window glow
and a distant pine forest. The first-visit entrance now shows the snowy cabin within about 5-6 s in every run, instead
of a dark "Lighting the fire..." panel (up to 27.5 s on desktop before).

**Is it at full game-lobby level yet? No.** It is closer, but these things still separate it from a AAA stylized lobby:
- no real-time bloom or post-processing (the glow comes from additive sprites);
- the ceiling corners are still fairly dark in the star close-up;
- the tree and fire are the v7.05 models, with no new animation;
- every check ran on software rendering (SwiftShader) in a loaded container, never on a real phone or GPU.

## What changed, item by item

| # | Request | Change | Evidence |
|---|---|---|---|
| 1 | Walls too orange/stripy | New painted log texture: a warmer, less saturated grey-brown with wavy grain bending round knots, knot rings, dry checks and speckle; end-grain rings on the log ends; a mortar (chinking) texture; a slight tint difference per log; lighter ceiling boards so the room is not muddy | `desktop-1366-a.jpg` (wall, main), `phone-390-a.jpg` |
| 2 | Presents: festive papers | 12 solid festive colours with dots / stars / snowflakes / candy stripes / zigzags / scales / little snakes; no tartan and no cream paper; the sizes and stacking stay as they were (the stacking logic was already varied) | `desktop-1366-b.jpg` (presents) |
| 3 | Furniture, rug, exterior | Green velvet armchair with fat arms, a puffy cushion, a cable-knit blanket over the arm and a snowflake pillow; sofa with a pillow, a throw and a folded blanket; a round Nordic rug; two clusters of church candles on the mantel (stockings kept); a reading lamp with a pleated glowing shade (no extra light, so no shader cost); a bigger door wreath; snow lumps on the eaves, ridge and sills; warm light pools and window halos on the snow; 70 distant pines | `desktop-1366-a/b.jpg`, `real-page-*.jpg` (out) |
| 4 | Gold star topper, twinkle | New free item "Gold tree star" (`top-starlet`), now the default. Saved games whose topper was never chosen (or was the old default) get the star; a topper someone chose or earned is kept. The earned stars get turning rays. Tree lights twinkle gently (off with reduced motion). This also fixes a bug: the old twinkle loop never reached the topper | `desktop-1366-a.jpg` (star, tree) |
| 5 | Snake: relaxed pose, hat | The snake is curled on a woven cushion by the fire, with its head resting low. New fabric Santa hat: felt texture, folds, a drooping tip, a soft fluffy brim and pom. It is shaded like fabric (not cel-shaded) and sits behind the eyes, so the face is fully visible. The snake now turns its head now and then (5 s, every 8-13 s) and flicks its tongue every 5-11 s | `desktop-1366-b.jpg` (snake, snakehead), `real-page-phone-390.jpg` |
| 6 | Lighting | The firelight pool flickers; the indoor key light is warmer, with a cooler blue fill (moonlight); glow sprites stand in for bloom; the ceiling was brightened after the first pass looked muddy | all sheets |
| 7 | Entrance must not stall | See below | `entrance-before-after-phone.mp4` (scratchpad only, not committed) |

### Entrance

The first visit now:
- prepares only what is seen from outside;
- shows that view straight away, with a small "Warming up the cabin... N%" pill;
- prepares the room behind the live outside view, in slices of one material each (so a single task makes at most one
  new shader). Each slice is drawn into a single pixel right after a normal frame, so the page never shows a partial
  picture. The view drifts gently and the snow keeps falling between slices.

The walk-in then starts from exactly that view. The page's labels and buttons stay hidden until the room is ready.
On real GPUs with background shader compiling (KHR_parallel_shader_compile), it uses that as well. Headless SwiftShader
does not have it, so none of the numbers below benefit from it.

A software renderer that is forced into 3D ("Try 3D") now starts at the lowest quality level. It always ended there
anyway, but only after making every shader twice (with shadows, then again without), which froze the page for 8 s at a
time on desktop. Real devices with a graphics chip are unaffected.

## Performance (measured, not estimated)

All numbers: headless Chromium with SwiftShader software WebGL, forced 3D, on a shared 4-core container. Load average
is noted for each run, and the runs vary a lot with load. Real page = `index.html?christmas`, first visit, automatic
quality.

**Real-page entrance, phone 390x844 DPR 2**

| Run (load) | First picture | Walk starts | Longest task while loading | Walk frame gap median / max |
|---|---|---|---|---|
| before, low load (6.9) | 5.3 s (dark panel until then) | 5.3 s | 1.8 s | 83 / 200 ms |
| after, low load (6.1) | 4.6 s | 8.9 s | 1.4 s | 117 / 767 ms (first walk frame) |
| before, with screencast (9.4) | 17.7 s | 17.7 s | 4.6 s | 133 / 483 ms |
| after, with screencast (7.9) | 6.1 s | 11.5 s | 1.7 s | 100 / 467 ms |

**Real-page entrance, desktop 1366x900**

| Run (load) | First picture | Walk starts | Longest task | Max frame gap while loading | Walk frame gap median / max | Programs |
|---|---|---|---|---|---|---|
| before (10.1) | 27.5 s | 27.5 s | 8.0 s | 8.0 s | 317 / 950 ms | 76 |
| after (13.4) | 5.5 s | 19.9 s | 3.2 s | 3.2 s | 550 / 4,766 ms (one-off, first walk frame) | 38 |

An earlier "after" version with bigger slices showed the first picture at 24.3 s, with a 9.6 s longest task (load 19).
That led to the one-material slices.

**Scene cost** (fixed quality 3 harness, main view):

| | Draw calls | Triangles | Shader programs |
|---|---|---|---|
| phone 390x640 DPR 2, before / after | 247 / 256 | 265,346 / 273,968 | 35 / 37 |
| desktop 1366x768, before / after | 326 / 336 | 324,988 / 330,572 | 40 / 42 |
| real page phone (auto, level 0), before / after | 223 / 231 | 278,908 / 287,002 | 36 / 38 |
| real page desktop (auto, level 0), before / after | 302 / 312 | 340,916 / 346,500 | 76 / 38 |

No shader is compiled during the walk-in: the program count stays constant over every walk frame (test cabin-v698).

## Known limits / not done

- **Trade-off:** the room is prepared behind a live picture, so on a fast, unloaded machine the walk can start a few
  seconds later than before (phone, low load: 8.9 s vs 5.3 s). In return there is a picture from about 5 s and no
  long freeze.
- On desktop software rendering, the first frame of the walk-in still has a one-off hitch of 2.6-4.8 s. It is not a
  shader compile: the program count stays constant, and the profile shows native rasterizer work. Before, it was 0.95 s.
- Real devices with software rendering get the simple (2D) Cabin anyway, unchanged, so the software-only numbers above
  are a worst case, not what most visitors see.
- Not tested on a real phone or a real GPU.
- Not done: real post-processing bloom, new tree/fire models, new present shapes.

## Tests (all run against the final code, one at a time)

cabin-v698 22/0 (preview path, programs constant over 39 entrance frames) · cabin-3d 72/0 · cabin-v672 69/0 ·
xmas-v699 20/0 · xmas-h12-h15 22/0 · signin-advent 16/0 · christmas-r4 ALL PASSED (run before the last
entrance-timing tweak).

## Evidence files

`docs/evidence/cabin2-v706/`:
- `desktop-1366-a.jpg`: outside, room, wall, tree, star
- `desktop-1366-b.jpg`: fire, presents, stockings, snake, snake close-up
- `phone-390-a.jpg`, `phone-390-b.jpg`: the same views at 390x640 DPR 2
- `real-page-phone-390.jpg`, `real-page-desktop-1366.jpg`: the real page, before and after

Every sheet shows BEFORE (v7.05) on the left and AFTER on the right.
