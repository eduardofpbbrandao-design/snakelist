# Christmas Cabin v7.05 - art direction + entrance freeze (cabin helper)

Eduardo (12 Dec): "Christmas Cabin - Create a genuinely improved, cozy, Fortnite Winterfest-inspired stylized 3D interior,
with beautiful presents, tree, fireplace, and lighting. Fix the freezing entrance animation." Earlier updates made "no
noticeable difference", so this round is about changes you can see at normal size, plus a measured fix for the stalls.

Builds on v6.99 / v7.02 (not redone): prepare() before the walk, the same light count outside and inside, adaptive
quality, the 2D fallback, the snake model, the Advent rules, storage keys and rewards.

Files: `tools/christmas/cabin3d.js` (almost all), `tools/christmas/cabin.js` (classic baubles default, page-snow pause
flag), `tools/christmas/xmas.js` (page snow rests while the Cabin loads / walks in). Generated: `christmas/cabin3d.js`,
`christmas/xmas.js` (`python3 tools/build-christmas.py`).

**Limits of every number below.** This machine has no GPU: headless Chromium draws WebGL with SwiftShader (software, on
the CPU), and during this round the 4-core machine had a load average of 17-28 from other helpers. Absolute times are
10-100x slower than a real phone and noisy; only before/after comparisons run back to back on the same setup are used.
No real phone, iPad or Safari was tested.

## Classification

| Component | Verdict | Reason / change |
|---|---|---|
| Entrance / loading stalls | REBUILD (root causes) | See section 1: environment map rendered the whole cabin 6x and compiled every material twice; the shadow map was redrawn every frame; shapes behind the camera were first uploaded mid-walk; page snow ran behind the room. |
| Lighting + grade | REDESIGN | Brighter, warmer "lodge" grade: exposure 0.95 -> 1.12, stronger amber hearth key, warmer floor bounce, a stronger cool moonlit rim on every rounded edge, much thinner haze (fog 0.03 -> 0.014), lighter vignette, stronger cool window light and shafts. The room was dark muddy brown. |
| Reflections (environment map) | REBUILD | A tiny stand-in room (warm/cool dome + glowing cards for fire, tree, window, ceiling) instead of rendering the cabin: glossy baubles, gold and the snake get warm highlights. |
| Log walls, chinking, floor, ceiling, beams | POLISH | Warm honey logs with a painted highlight along the top (were dark walnut), lighter oak floor, warmer ceiling and beams. Same geometry. |
| Tree | POLISH | Fresher, richer greens with bright tips; every branch now has a serrated, needly edge (was smooth lobes that read as leaves); quieter needle bump; thicker leader under the topper; brighter warm haze. |
| Baubles | REDESIGN | The tree was bare for everyone who had not won a bauble reward ("No baubles" was the starting choice). New free "Classic glass baubles" (cranberry + winter blue) are the start; "No baubles" is still a choice and is respected once picked. 34 baubles (was 26), a bit bigger, glossier. |
| Star toppers (Golden / Aurora) | REBUILD | Chunky bevelled star with faceted fronts, 0.49 m wide (a sixth of the tree; was 0.375 m and read small and pale), sits on the leader tip (foot 0.065 m below the tip), richer gold, bigger glow. Checked against every beam: 0 hits, 0.44 m clear. |
| Finial (default topper) | KEEP | Unchanged. |
| Presents | REDESIGN | Festive saturated palette (candy red, emerald, royal blue, gold, violet, teal, snow white; was wine/bottle green/navy that sank into the shadow), satin paper sheen, glossier ribbons, fuller bows (+22%). Same patterns, slots, tags and opening. |
| Fireplace | POLISH | Warmer, lighter stone; darker sooty firebox so the flames stand out; bigger soft glow round the opening. Flame shader: softer edges. (An additive-flame variant was tried and REVERTED: it burned to a white blob.) |
| Wall string lights | REDESIGN | Now on a full fir garland with berries, with festive coloured bulbs among the warm ones (was bare wire + bulbs). |
| Snowy windows | POLISH | A deep drift of moonlit snow against the bottom of the back window, and a new drift on the side window. |
| Cabin snake | POLISH | 9% larger, livelier emerald, glossier scales, slightly larger eyes (face reads from across the room), Santa hat 25% bigger - still on the crown behind the eyes, never over the face. Pose kept. |
| Stockings, Advent board, wreaths, rug, sofa, armchair, lamp, exterior | KEEP | Only the new lighting/wood changes their look. |
| Camera moves, interactions, rewards, storage | KEEP | Unchanged (eased moves, the same buttons and taps). |
| `view("out")` on tall screens | POLISH (bug) | The phone framing pulled the outside view's camera inside the cabin (debug views only; the entrance did not use it). |

## 1. Entrance / loading freeze

**What freezes.** Opening the Cabin runs `create()` (build the room, synchronous), then `prepare()` (textures, shaders,
a first frame) behind "Lighting the fire...", then the walk-in. Profiles (CDP CPU profile + timeline trace, 4x CPU
throttle) of the old build showed:

1. `create()` spent most of its time in `PMREMGenerator.fromScene(scene)`: the reflections were made by rendering the
   WHOLE cabin into a cube 6 times - and because no environment map existed yet, every material's shader was compiled
   a second time just for that. Profile: `fromScene` 7.6 s of `create`'s 10.9 s (4x throttle). Long task 15.6 s.
2. `prepare()`'s first frame drew only what the camera saw. Shapes and shaders outside that view (behind the camera
   on the way in, the far side of the room) were finished/uploaded on the first frame that showed them - during the walk.
3. With shadows on (computers), the shadow map was redrawn every frame: every entrance frame drew the room twice.
4. The page's own snow simulation and its button scan (`measureHoles`, `getBoundingClientRect` on every button) kept
   running behind the Cabin on every frame.

**Fixes.**
1. Reflections from a tiny stand-in scene (a gradient dome and 4 glowing cards): a few milliseconds, no extra compiles.
2. `warm()` in `prepare()`: one draw of EVERYTHING (frustum culling off) in 16 slices with a pause between them, from
   outside and from inside, so no shader or shape is first used during the walk, and no single loading task holds the
   page for the whole time.
3. `shadowMap.autoUpdate = false`; the shadow map is redrawn only when something that casts a shadow changes (lights
   changing role at the door, presents moving or opening, new decorations).
4. Dynamic resolution during the walk: a sharp screen (pixel ratio > 1.1, i.e. phones) draws the walk at 3/4 of its
   pixel ratio (about 44% fewer pixels) and goes back to full sharpness when the camera settles (also on Skip).
5. The page snow rests while the Cabin loads and walks in (`window.__xcBusy`), and comes back after.

**Measurements** (same machine, back to back; see limits above).

Harness = the Cabin module alone (`create` + `prepare` + the walk-in), headless, software WebGL, Q3, same machine.

| Measure | Before (v7.04) | After (v7.05) | Notes |
|---|---|---|---|
| `create()` time, 1300x640, no throttle | 4171 ms | 1100-1600 ms (3 runs) | the environment map no longer renders the room |
| Shader compile in `prepare()`, 1300x640 | 10026 ms | 2000-2600 ms | |
| Shader programs (desktop size / real phone page) | 66 / 59 | 40 / 36 | no second compile without the env map |
| Longest loading task, 320x200, 4x CPU throttle | 15.2 s, 15.7 s (2 runs; second-longest 11.5 s, 9.7 s) | first fix: 15.6 s, 12.1 s (second-longest 1.8 s, 2.7 s); with `warm()` slicing: 8.0 s (second 5.4 s) | one huge task -> shorter pieces; the remaining big piece is three.js linking programs |
| Whole Cabin load, 320x200, 4x throttle | 43.6 s, 40.7 s | 25.1 s, 28.5 s (before `warm()`); 42 s with `warm()` on a busier machine (load avg ~30) | `warm()` moves work from the walk to the loading screen |
| Walk-in, 1300x640, 4x throttle, shadows on | 151.5 s for the walk, median frame 4250 ms, camera stood still up to 9.3 s | 31.0 s, median frame 2533 ms, longest stand-still 5.5 s | shadow map no longer redrawn every frame (before `warm()`; not re-run after) |
| Real page desktop trace, 4x throttle (load avg ~27) | entrance tasks 44.3 s over a 45.5 s walk | 22.8 s over 23.5 s | GPU work per walk frame roughly halved |
| Real page phone 390x844 dpr 2: draw calls / triangles | 217 / 249,686 | 223 / 278,908 | +12% triangles: denser tree edge, garland, more baubles; the snake ornaments and garland were slimmed to pay for most of it |
| Desktop harness triangles | 273,672 | 302,050 | was 341k before trimming |

Honest reading: the big wins are measured (create 3x faster, compile 4-5x less, 23-39% fewer programs, walk-in
frames about half the cost). In software rendering every walk frame still takes hundreds of milliseconds because the
CPU draws the pixels; that says nothing about a real GPU. `warm()` costs loading time in software (26 s on the busy
phone-page run); on a real GPU it is 32 ordinary draws spread over idle moments. No real-device measurement was possible.
Entrance frame captures (old vs new, harness): `/tmp/claude-0/s/567477170536/scratchpad/cabin/` (not in git).

## 2. Art direction

Evidence (real page `index.html`, phone 390x844, all 3D views; and the harness with the Golden star topper owned):

- `docs/evidence/cabin-v705/phone-overview.jpg` - all 10 views before | after
- `phone-out.jpg`, `phone-main.jpg`, `phone-tree.jpg`, `phone-star.jpg`, `phone-fire.jpg`, `phone-presents.jpg`, `phone-snakehead.jpg`
- `harness-golden-star-{star,tree,presents,main}.jpg` - 1300x640 with the Golden star topper (the real page shows the
  default finial unless a star has been won)
- desktop: the `harness-golden-star-*` pairs are desktop-sized (1300x640); `entrance-strip.jpg` is the walk-in, old row vs new row (harness, 1300x640)

What changed visibly (looked at critically at normal size):
- The room went from a dark brown cave to a warm lit lodge: you can see the log walls, beams, ceiling and floor.
- The tree has baubles for every player now and brighter needles; the star is bigger and sits on the tip.
- The wall lights are a green garland with coloured bulbs; the exterior roof lights are unchanged.
- The fire no longer melts into the stone; the firebox is dark and the flames are clear.
- The snake is brighter green with a bigger hat behind the eyes.
- Phone `out` view shows the cabin from outside (it showed the room's back wall).

Critical notes on my own shots:
- The log walls are now strongly orange with high contrast stripes in close views (stockings, star). Warmer than
  needed; a designer would likely pull the saturation back 10-15%.
- On the real page the presents are still mostly the tartan/cream papers in many views, because the colours depend on
  each present's pattern. The saturated palette shows best in the harness pair.
- Furniture (sofa, armchair, lamp), rug and the exterior were not remodelled.
- This is not yet "Fortnite Winterfest" quality: no new hero models, no stylised rim-lit silhouettes, no custom
  painted textures. It is a clear step, not the end.

## Tests

All with `PAGE=index.html`, headless Chromium, software WebGL, one at a time (machine load average 28-36 from other helpers).

| Test | Result |
|---|---|
| `tests/cabin-v698.js` (prepare before the walk, no shader compiled during the walk - 36 programs over 39 frames, camera never stops or goes back, same 6 lights outside and inside, lite fallback) | 22 PASS, 0 FAIL |
| `tests/cabin-3d.js` (3 taps open a present, rewards, reduced motion, phone + desktop) | first run 71 PASS, 1 FAIL ("reduced motion: door 7 claimed once after the third tap" - taps 2 and 3 were dropped); rerun alone 72 PASS, 0 FAIL |
| `tests/cabin-v672.js` | 69 PASS, 0 FAIL |
| `tests/xmas-v699.js` | 20 PASS, 0 FAIL |
| `tests/christmas-r4.js` | 77 PASS, 0 FAIL |
| `tests/xmas-h12-h15.js` | 22 PASS, 0 FAIL |
| `tests/signin-advent.js` | 16 PASS, 0 FAIL |

About the one failure: the room only accepts a tap when pointer-down and pointer-up are less than 900 ms apart
(`cabin3d.js`, `endDrag`). At load ~36 a software-rendered frame took longer than that, so two clicks were thrown away.
It passed when run again, and passed in every earlier round. The 900 ms rule was not changed; on a real phone a frame is
milliseconds. Worth knowing for the lead if it shows up again on a busy machine.

Not tested: real phones/tablets/GPUs, Safari/iOS, Firefox; long sessions (memory); the day (daylight) look in detail.

## Not done / uncertain

- **No real-GPU measurement.** Every number is software rendering on an overloaded 4-core machine. The entrance
  on a real phone has to be checked by hand after merge (open the Cabin on a phone, watch the walk-in).
- **`warm()` adds loading time in software** (26-30 s in the busy runs, behind the "Lighting the fire" spinner); on a
  real GPU it should be well under a second, but that is an expectation, not a measurement.
- **The largest loading task is still several seconds in software** (three.js linking the shader programs in one go);
  it went from ~16 s to ~6-8 s in the harness, not to zero.
- **Triangles went up** (+12% phone page, +18% desktop harness with the classic baubles): denser tree edge, garland,
  more baubles. Draw calls about the same (+3%). Shader programs down 39%.
- **Walls are too orange/stripy** in close views; not tuned further.
- **Presents on the real page** still show many tartan/cream papers; the brighter palette shows best in the harness.
- **Furniture, rug, exterior, snake pose: unchanged.** No new hero models. Not yet "premium game" level; a clear step.
- **Default topper is still the finial**; the improved star is only seen by players who own the Golden/Aurora star.
- **"Classic glass baubles" is a new free deco item** and the new default (players who picked "No baubles" themselves
  keep it, flag `bSet`). Old saves that have "baubles-none" from the old default are moved to classic once - this
  includes anyone who chose "No baubles" before this release, as the old save cannot tell the two apart.
- Real-page desktop after-shots: not captured. Three attempts at the real page on desktop (1300x900, shadows on, software WebGL) timed out waiting for the room at load average ~35 (the same script captured the "before" set earlier when the machine was quieter). The desktop tests (cabin-3d, cabin-v698, cabin-v672) do open the 3D room on desktop and pass; the desktop look is shown by the harness pairs.
- Not deployed; version not bumped (lead's job).
