# 3D scene, viewer UI and habitats - v7.05 ("3d-scene" helper)

Base 71080a0f3 (v7.04). Area: everything around the snake in "Explore in 3D" (species pages and the app's 3D panel):
viewer UI, page layout inside the viewer, habitats, See the spot, scene lighting, performance. The snake models
themselves (geometry, colours, patterns, eyes, motion) belong to the "3d-snakes" helper and were not touched.

Statuses: TESTED - NOT DEPLOYED = opened in a real browser (Chromium, software WebGL), clicked, screenshot looked at, tests run.
Nothing here is deployed (the lead merges and deploys).

## Classification (every part looked at)

| Part | Class | One-line reason |
|---|---|---|
| Control buttons over the 3D view (dark pills top-left + top-right) | REDESIGN | On a phone they covered about three quarters of the view (species page) and the top third (app panel); every button looked the same |
| Button hierarchy / colours / selected state | REDESIGN | One style for everything; View switch, actions and helpers now differ; chosen = forest green #2c7a57 fill, no tick |
| "See more" menu (narrow views) | POLISH | Opened downward off the dock; tick glyph on the chosen item removed (Eduardo: a chosen button never becomes a check) |
| Habitat shown / model review status | REBUILD (new, small) | Nothing in the view said which habitat the scene is; review-status slot asked for by the 3d-snakes helper |
| Touch hint | POLISH | Took two lines on a phone; now one line under 480 px |
| Phone view height (species page) | POLISH | 46vh -> 56vh now nothing sits on top of the view |
| Fullscreen button, loading cover, hint position, Back chip | KEEP | Work well; only the Back chip follows the light dock style |
| Sea habitat (83 sea snakes) - reef floor | POLISH | Coral heads were squashed to 35-80 % of their width and read as flat grey pads |
| Sea habitat - yellow-bellied sea snake (pelagic) | REBUILD | A shallow reef is wrong for an open-ocean snake: now deep blue open water to the horizon with a drift line |
| Forest floors (rainforest / woodland / forest floor, ~2,200 species) | POLISH | Leaf litter stopped ~0.5 m from a small or tree-living snake; the bare floor beyond read as gravel |
| Desert, sand, gibber, clay, grass, heath, swamp, riverbank, soil scenes | KEEP | Distinct and believable in the screenshots; no change this round (see Unfinished) |
| Lighting (sun + sky light + image-based light, ACES) | KEEP | Not flat, not harsh, no coloured light in any shot; no change |
| Camera / rotation / zoom / reset | KEEP | v6.79 camera rules (never follows the snake) kept; tests below |
| See the spot (spot.js) | KEEP (layout checked) | The new dock and the habitat note are hidden/placed so the spot card, credits and lamp are unchanged |
| Performance (draw calls, triangles, textures, adaptive tiers) | KEEP + measured | Already has tiers, dynamic resolution and instancing; new scenery adds 0-1 draw calls (numbers below) |

## 1. Control dock under the view (REDESIGN)

- Problem: the buttons floated over the 3D view in dark glass pills, two to five rows. Species page on a phone (390 px): 6 rows of
  pills covering ~75 % of the snake (species-phone-rattlesnake.jpg). App 3D panel on a phone: 3 rows over the top third. Every button had the
  same weight, so the View switch, the actions and Reset/Night all looked alike; "Show more" was a smaller pill in another font size.
- Root cause: v5.50 moved every button INSIDE the 3D view ("like the map in fullscreen"); later rounds kept adding buttons there.
- Change (species/3d/viewer.js, block "v7.05 3d-scene: control dock"): the toolbar stays a child of `.sp3d-stage` (so every
  selector, test and plugin still finds it) but is laid just under the view (`top:100%`) in one light dock in the map toolbar's
  look (Eduardo's V3-4 request: light bar, thin border, outlined buttons, chosen filled green #2c7a57). The wrap keeps room for it
  (`--sp3d-dockH`, measured with a ResizeObserver). Hierarchy:
  - View (Normal / Anatomy / Size vs person): one segmented control on a soft tint;
  - actions (Open mouth / See it eat / Slither): outlined buttons;
  - helpers (Habitats / Reset / Night / Show more): quiet text buttons, framed only when hovered or open;
  - Compare photo / See countries: right-aligned on the second row (wide) or one row of two at the bottom (phone).
  Wide views use one row when everything fits (app panel at 1366 px) and wrap naturally otherwise (species sheet: two rows);
  narrow views wrap button by button (groups use `display:contents`): app panel at 390 px = 3 rows, species sheet at 390 px =
  4 rows (Night drops onto its own row; about 20 px short - left as is rather than shrink tap targets).
  Labels are centred vertically (inline-flex, line-height 1). Touch: 40-42 px tall buttons. Dark mode uses the page colours; the
  chosen green is brighter in dark. Hidden buttons (Pause/Replay before See it eat) stay hidden.
- The view now holds only: the habitat note (top-left), the hint (bottom-left, fades), Fullscreen (bottom-right).
- Before/after: docs/evidence/3dscene-v705/ (see list at the end).

## 2. Habitat note and model-review slot (new, small)

- A quiet note in the view's top-left corner: "Habitat: Rocky desert" (same plain labels as tools/habitat_looks.py, or the
  hand-checked label such as "Amazon flooded forest"), updated when you pick another habitat. A second line shows
  "Scientifically reviewed model" or "Approximate model" when `MODELS[id].review.status` is 'reviewed' / 'approximate'
  (the 3d-snakes helper's field; empty today, so nothing shows). Hidden in See the spot and in Size vs person. Anatomy labels keep
  clear of it (extras.js obstacle lists).

## 3. Habitats

- Sea (reef, all sea snakes but one): coral heads are rounded mounds 10-52 cm (were squashed into pads), with tan brain-coral,
  muted purple and olive growth colours added to the existing ochre/grey palette.
- Yellow-bellied sea snake (Hydrophis platurus) is pelagic - it lives far out at sea and drifts in slicks where currents gather
  floating debris (Kropach 1975, in Dunson ed., The Biology of Sea Snakes; Reptile Database entry Hydrophis platurus). Its scene
  is now open ocean: deep blue water reaching the horizon, no sea floor in sight, a denser drift line of floating weed. Label
  "Open ocean drift line".
- Forest floors: fallen leaves now cover a circle at least 3.2 m across round the snake (one instanced mesh, same 3,500 cap), so a small snake or
  one up a branch (green tree python) sits over leaf litter, not a gravel-looking bare floor.

## 4. Tests

All on Chromium with software WebGL (swiftshader), port 9228, run one at a time. The machine was heavily loaded (load 8-32).

| Test | Result | Notes |
|---|---|---|
| tests/viewer3d.js | 46 PASS, 1 FAIL | "one-finger touch orbits" fails on base too (known K3D5: synthetic touch vs clock-driven orbit). A late page.goto timeout under load, also seen on old code |
| tests/viewer3d-stages.js | 13 PASS, 0 FAIL | |
| tests/viewer3d-realism.js | 46 PASS, 0 FAIL | includes "every toolbar button inside the view", tap sizes, pinch hint |
| tests/viewer3d-v679.js | 18 PASS, 0 FAIL | camera never follows the snake |
| tests/viewer3d-scene.js | 17 PASS, 1 FAIL | "plays again" - known clock stall, fails on base too |
| tests/spot-3d.js | 44 PASS, 10 FAIL | identical 44/10 with the base viewer/extras/spot files swapped in: the 10 are map-card "See the spot in place of Explore in 3D" / "sighting's dot" checks that conflict with v7.04 MAP704-4, not this work |
| tests/map-3d-mode.js | 64 PASS, 0 FAIL | a first run gave 61/3 (phone 3D map timing); re-run 64/0, base 64/0 |

Looked at by eye (screenshots opened): phone 320/390, tablet 768x1024, desktop 1366x900, dark (app theme), species pages and app
panel; Show more, Habitats list, Anatomy (labels avoid the habitat note), Size vs person, fullscreen (dock at the bottom),
See the spot desktop + phone (no empty strip under the view, card/credits unchanged), sea reef, pelagic sea, green tree python,
anaconda. No console errors from the viewer (only blocked external requests, which the test harness aborts on purpose).

## 5. Performance

renderer.info after load, medium tier, desktop (before -> after):

| Species / scene | Draw calls | Triangles | Textures |
|---|---|---|---|
| Western diamond-backed rattlesnake (rocky desert) | 35 -> 35-36 | 172k -> 172-173k | 18 -> 18 |
| Yellow-bellied sea snake (sea -> open ocean) | 14 -> 12-13 | 119k -> 109k | 15 -> 12 |
| Green tree python (rainforest) | 68 -> 69 | 287k -> 300k | unchanged |
| Green anaconda (swamp) | 35 -> 35 | 262k -> 262k | unchanged |

- Download (gzip): three 166 KB, viewer 188 KB, extras 109 KB, nature 42 KB, models.json 189 KB, habitats.json 11 KB. The dock
  is CSS only (no new files, no new images).
- First-ready time (button click to first frame) was 2-4 s for the rattlesnake both before and after when the load dropped; under
  load it ranged 7-30 s for both. Software rendering gives no meaningful FPS, so no FPS figure is claimed.

## 6. Unfinished / honest notes

- The app's 3D panel toolbar moves from the top of the view (map-style bar, Eduardo's V3-4) to a dock under the view in the same
  light map look. This is a visible layout change: Eduardo should see the before/after (app-desktop-rattlesnake.jpg,
  app-phone-rattlesnake.jpg) before release. `mountOne(host, {dock:false})` restores the old overlay if he prefers it.
- Not changed this round: soil/blind-snake scenes (pebbles), rainforest trees/canopy, desert/sand/grass/heath scenes, lighting,
  See the spot scenes (only checked).
- models.json is still one 189 KB (gzip) file for all species; not split per species.
- Review-status slot is wired but empty until the 3d-snakes helper fills `MODELS[id].review.status`.
- Species sheet at 390 px: 4 dock rows (Night alone on the last button row).
- Timings are noisy (shared, loaded machine); no real-GPU or real-phone test.

## Evidence (docs/evidence/3dscene-v705/)

Before/after sheets (left = base 71080a0f3, right = this work): species-phone-rattlesnake, species-desktop-rattlesnake,
app-phone-rattlesnake, app-desktop-rattlesnake, app-phone-showmore, sea-snake-desktop, sea-snake-phone,
green-tree-python-desktop, anaconda-desktop, tablet-768, phone-320, state-anatomy-desktop, state-habitats-desktop,
state-showmore-desktop, state-size-desktop, state-fullscreen-desktop. After only: dark-phone-states-after (base, Show more,
Habitats, fullscreen in dark), see-the-spot-after (desktop + phone).
