# Christmas Cabin: camera, labels, buttons and presents (helper `cabinux`, 18 Dec 2026)

Status: **TESTED - NOT DEPLOYED** (worktree branch, not merged, version not bumped).
Scope: the 3D Cabin's camera and controls, clipping and label occlusion, every button and label over the room, the
"Today" tag, and the present interactions. The models, materials, lighting and the new snakes are the `cabinart`
helper's work. The only change here to anything in the scene is the door (see "Placement changes").

All tests ran in headless Chromium with SwiftShader (software WebGL) on a shared 4-core container. **No real phone,
tablet or GPU was used.** Frame rates on real devices were not measured.

## Classification

| Component | Verdict | Reason |
|---|---|---|
| Look-around (drag, arrows) | REBUILD | It was hard-capped at +-43 deg left/right and -18/+16 deg up/down, so you could never turn round. There was no zoom and no reset. |
| View transitions (Room / Tree / Fireplace / Presents) | POLISH | The smooth glide is kept. It now turns by the shortest way, folds in your current look, and curves round obstacles. |
| Camera bounds | NEW | The camera is held inside the room with a margin. Zoom changes the field of view only, so the camera never moves into a thing. |
| The door seen from inside | FIX | The door belonged to the "outside" group, which is hidden indoors. Turning round showed a black hole where the door should be. |
| Labels over the room (hover label, mantel shelf, hidden things, Today tag) | FIX | Labels were positioned with no occlusion test. They could show through the tree or the walls, lagged up to 160 ms behind the camera, and went stale after a resize. |
| Viewpoint bar | REDESIGN | It was a dark brown "navigation bar". Eduardo asked for no dark bars. |
| Hover label, first-time hint, Skip | REDESIGN | They were black pills. The phone hint was cut off with "...". |
| Contextual action ("Decorate the tree") | POLISH | It now covers every viewpoint: Warm up the fire, Open today's present. It is styled as the gold primary action. |
| Red "TODAY - Tap to open" bubble | REDESIGN | Eduardo: "too bright, cartoonish, disconnected". |
| Present opening (3 taps) | POLISH + FIX | Kept the 3 taps and the same claim. Added Shake and Unwrap. The unwrap animation was **never visible before** (root cause below). |
| Floating "Bookmarks" pill | FIX (in the Cabin only) | It covered the Cabin's "More" and "Full screen" buttons, on desktop and phone. |
| Cabin top bar on tablets | POLISH | At 768 px the progress text was squeezed into three lines. |
| Exit Cabin, Full screen, More, title | KEEP | Already light SnakeList pills. Unchanged. |
| The 2D (simple) Cabin | KEEP | Untouched. Its red tag `.xc-tag` stays there. In 3D it is replaced by the new tag. |

## 1. Full 360-degree look-around (D18-CABIN-360)

- **Problem:** `lookBy` clamped yaw to +-0.75 rad and pitch to -0.32/+0.28. See `sweep360-before-main-stops-at-43deg.jpg`:
  from 60 deg on, every frame is the same.
- **Change (cabin3d.js, "P18 cabinux" blocks):**
  - Yaw is unlimited and wraps.
  - The total pitch is held within +-66 deg of level, so the view never flips at the poles.
  - Easing is frame-rate independent (`1 - exp(-dt/60ms)`). After a flick the view keeps turning briefly (decay 240 ms). Reduced motion gets no easing and no momentum.
  - Dragging works like Street View: the room follows your finger.
  - Zoom changes the field of view only (x0.50 to x1.18). It works with the wheel, ctrl+wheel (trackpad pinch), a two-finger pinch, the +/- keys and the zoom buttons. In the page, once the zoom reaches its limit, the wheel scrolls the page again. In full screen the wheel always zooms.
  - Keys: arrows to look, + and - to zoom, 0 or Home to reset.
  - A "Reset view" pill appears once you have turned, tilted or zoomed away. It turns back the short way.
  - **Stepping back when you turn round:** the main view stands 0.65 m from the door wall, so turning round put the logs in your face. As you turn from 40 to 115 deg away from a view, the eye moves smoothly towards the middle of the room (up to 62% of the way). It moves with the turn, so nothing jumps.
  - **View changes** start from where you are really looking. They glide along a line, or along a curve over the middle of the room when a raycast finds something solid in the way. The head turns by the shortest way: a test went from looking backwards to the Fireplace, a 177 deg turn, with the biggest step 22 deg per frame at 60 ms per frame.
  - **Room bounds:** inside, the eye is clamped to x +-4.55, z -3.55..3.7, y 0.45..3.6. Phone views and present close-ups are clamped too.
- **Evidence:** `sweep360-after-{main,tree,fire,presents}.jpg`: 12 frames every 30 deg from each viewpoint.
  `phone-390-turned-round-reset-view.jpg`.

## 2. Nothing floats, clips or shows through walls (D18-CABIN-CLIP)

- **Black hole at the door (fixed):** `door` was added to `OUT`. Moved to `ROOM`. The door now closes behind you when the walk-in ends (`doorLeaf.rotation.y = 0`). See the 120-210 deg frames of every after-sweep.
- **Labels through walls (fixed):** new `solids()` covers every opaque mesh of the room, the presents included. `hidden(p)` casts a ray from the camera; the thing's own parts don't count. `seen(kind,id)` checks the label point, and also a present's front, in case it is partly behind another one. The following use it:
  - the Today tag;
  - the hover label;
  - the mantel shelf;
  - the hidden things of the treasure hunt (these used to show through the walls and the furniture, and even below the room's frame on phones: see the red cane at the bottom edge of the before phone shot).

  Behind the camera, or off the frame: hidden.
  Sweep report: in 48 frames, the tag never showed while `seen()` was false.
- **Labels lagging or misaligned (fixed):**
  - The tag and the hover label move every camera frame with a transform only, so the page is not laid out again. The occlusion test still runs a few times a second.
  - A resize, or a zoom-only change, now counts as a camera change (`projDirty`). Before, the matrix-equality check missed it.
  - Test: after a resize, the tag is within 0.05 px of its present.
- **Near-plane clipping:** none seen in the 48 frames. The near plane is 0.05, and the eye stays at least 0.3-0.45 m from every wall.
- **Floating or intersecting models:** none found in the sweeps that needed a placement fix. The armchair stands very close in the fire view at 330 deg. That is not an intersection; it is how the room is laid out.
- **Not done:** a `polygonOffset` z-fighting audit of every decal. No z-fighting was visible in the sweep frames at software-rendering resolution.

## 3. Buttons and labels in SnakeList style (D18-CABIN-UI)

- **Viewpoint dock:** a frosted cream pill (`rgba(255,250,238,.9)` with backdrop blur and a soft shadow) and forest-green Inter text. The selected place is a deep emerald gradient with a gold hairline and a gold icon. Each place has its own drawn icon (cabin, tree, flame, gift). Every button is 44 px or more (tested). Focus rings are gold.
- **Contextual action:** a gold primary pill: Decorate the tree / Change the stockings / Warm up the fire / Open today's present (only while it is waiting).
  - On screens 1000 px and wider it sits to the left of the dock, so it no longer covers the fire. Narrower, it sits above the dock.
  - It steps aside while you drag, and when you have turned well away from that place.
- **Exploring mode:** while you drag or pinch, the dock folds to its icons and fades to 55%.
- **Camera buttons:** zoom in and zoom out (mouse only; touch screens pinch instead), plus Reset view. Cream round buttons at the top right.
- **Hint, hover label, Skip, "Warming up" pill:** all cream. The phone hint wraps in balance instead of being cut off.
- **Full screen:** a deep forest frame instead of near-black.
- **Bookmarks pill:** hidden while the Cabin is open.
- **Evidence:** `buttons-dock-before-after.jpg`, `overview-desktop-1366.jpg`, `view-{fire,tree,presents}-1366.jpg`.

## 4. The Today tag (D18-TODAY)

- **Old:** a bright red speech bubble with a thick dark-red outline and yellow text. It floated above the present's bounding box, which included the bow, so it hovered far above the box.
- **New (`.xc-gtag`):**
  - A small card-stock gift tag: warm cream paper, a notched end with a punched hole ringed in gold, and a fine dashed inner border.
  - "Today" in Fraunces italic, deep cranberry. "TAP TO OPEN" in small Inter capitals, emerald.
  - A gold thread runs from a knot on the present's lid (a 3D point, projected) up to the hole.
  - It sways gently (4.2 s, 3.5 deg). There is no sway with reduced motion.
  - Its shadow is a drop-shadow on the anchor, because a clip-path would cut off the card's own shadow.
  - It is a real `<button>` with the full day label for screen readers. Pressing it opens the present.
  - It hides while the present is being opened, while it is behind you, or while something solid hides it. Afterwards it reads "Opened - See your reward".
- **Evidence:** `today-tag-before-after.jpg`, `phone-390-room.jpg`.

## 5. Presents: Shake and Unwrap (D18-PRESENTS)

- **Root cause of a hidden bug:** the unwrapping (lid, light) was never seen, even before this round.
  - `advent.door()` claims, then redraws the calendar, which redraws the Cabin's presents, and only then calls the cabin's `pre()`.
  - Because of that redraw, the present had already been replaced by its opened box, so `unwrap()` found no lid and returned at once.
  - Fix: `UNWRAP = d` is set before the claim, so the present stays wrapped until the animation has run.
  - `before/seq` vs `present-shake-unwrap-sequence.jpg`.
- **The card:** cream, with the same words and the three marks (the tests rely on them), plus **Shake**, **Unwrap** (emerald primary) and close. On phones the card is a two-row grid.
- **Shake:** a gentle rock, with a soft sleigh-bell jingle synthesized in Web Audio. It plays only when SnakeList's sounds are on, and it does not count towards opening.
- **Unwrap:**
  - It runs the remaining tugs through the same `tugGift()`, so it uses the same `advent.door()` claim as the third tap.
  - The bow loosens, turns and shrinks, and the ribbons slip off. The lid lifts and slides off with a warm light. The camera leans in (a gentle zoom). The calendar's own reward then shows, and the camera eases back.
  - The dock stays hidden while it unwraps.
- **Never freezes:** `pre()` races the animation against a 3.2 s timer, so a paused or covered room still goes on to the reward.
- **No duplicate claims:** tested with a double press of Unwrap (one claim), a second press of the opened present (reward again, no claim), and the existing 3-tap tests.
- **Not done:** paper tearing while unwrapping (the paper texture is the cabinart helper's), and dragging the lid off by hand.

## 6. Phones and tablets (M18-CABIN)

- At 390 px:
  - The dock has 4 words with no icons (icons come back from 401 px).
  - Pinch replaces the zoom buttons.
  - The stage takes every touch (`touch-action: none`), so a drag looks round and a pinch zooms. The page still scrolls by touching outside the room.
  - The present card is two rows.
  - The tag scales down slightly.
- At 768 px the progress line has its own row.
- Tested at 390x844 (touch, DPR 2) and 360x740 (resize test). Screenshots at 768x1024 (touch).
- Touch drag and pinch were tested with real CDP touch events, not just mouse emulation.
- **Not tested:** real devices, frame rate on a phone GPU, 320 px, landscape phones.

## 7. Tapping a snake (D18-CABIN-SNAKES, the tap part; added after the cabinart merge)

- The three snakes built by cabinart (Corn Snake, Green Tree Python, California Kingsnake) are now pickable (`kind "snake"`, id = `speciesId`). Their facts are cabinart's `userData` (not written here).
- Hover (mouse): the cream label shows the snake's name, and its body gets the same soft outline as the other things.
- Tap or click: a cream info card with the kicker "Living in the cabin", the name, the scientific name (from the id), the fact, and:
  - **Species page**: the app's own link (`SL_SP_PAGE_URL`, so `species/corn-snake-pantherophis-guttatus.html` locally, no `.html` on snakelist.com, a new tab inside the claude.ai artifact);
  - **View in 3D**: shown only when `SL_3D_FOR` finds the species in the 3D viewer's models list (all three are there). It opens the app's normal 3D panel over the Cabin (leaving the room's full screen first). The room's render loop rests while that panel is open.
- On a big screen the card sits beside the snake's head with a small pointer and follows the camera every frame (below the head when there is no room above). Turned away, it stays put without its pointer. On a phone (stage 760 px or narrower, or 460 px tall or less) it is a sheet at the bottom of the room, and the viewpoint dock steps aside while it is open.
- It closes with its X, Escape, a tap on anything else in the room, a viewpoint change, or tapping the same snake again. It claims nothing (tested).
- Evidence: `snake-card-corn-1366.jpg`, `snake-card-python-1366.jpg`, `snake-card-kingsnake-1366.jpg`, `snake-card-phone-390.jpg`, `snake-card-phone-390-view-in-3d.jpg` (the 3D panel opened from the card; the model was still loading in the software renderer).
- Not done: keyboard focus cannot reach the snakes yet (the other things have hidden page buttons for that; the snakes move, so they would need their own). The card is reachable by keyboard once open.

## Placement changes (for the merge)

- `door` group: `OUT.add(door)` became `ROOM.add(door)`. Same position and models. The leaf closes after the walk-in.

No other model, material or position was changed.

## Tests

`tests/cabinux-p18.js` (new): desktop 1280x800 and phone 390x844. Covers 360 turn, tilt limit, eye in the room, Reset view, occlusion (wall, door, open room), mouse drag, wheel and buttons zoom, touch drag and pinch (CDP), every viewpoint turned every 45 deg, short-way transitions, the tag on its present, Shake and jingle, Unwrap with one claim on a double press, reward again with no claim, the tag after a resize, light dock, 44 px targets, no overflow, no tooltips, no errors.
Results: see the table below (each run alone, one at a time, after merging main 7a1407ab1).

| Test | Result |
|---|---|
| cabinux-p18 | 82 passed, 0 failed (desktop + phone; after the cabinart merge, with the snake card) |
| cabinart-p18 | first run: 1 failure (the corn snake's head moved 0.166 m in 10 s, limit 0.15: its own lift-and-turn motion, timing-dependent); run again alone: ALL PASSED |
| cabin-v698 | 22 passed, 0 failed |
| cabin-3d | 72 passed, 0 failed (the 3-tap opening, claims, surprise present, full screen) |
| cabin-v672 | 69 passed, 0 failed |
| xmas-v699 | 20 passed, 0 failed |
| signin-advent | 16 passed, 0 failed |
| christmas-r4 | 77 passed, ALL PASSED |

## Evidence (`docs/evidence/cabinux-p18/`)

Each pair shows BEFORE on the left and AFTER on the right, in the same state.

| File | What it shows |
|---|---|
| `overview-desktop-1366.jpg` | The main room at 1366x768 |
| `view-tree-1366.jpg`, `view-fire-1366.jpg`, `view-presents-1366.jpg` | The other viewpoints |
| `buttons-dock-before-after.jpg` | The viewpoint dock |
| `today-tag-before-after.jpg` | The Today tag |
| `present-card-before-after.jpg` | The present card |
| `present-shake-unwrap-sequence.jpg` | Card, shake, ribbon off, lid lifting, reward |
| `sweep360-before-main-stops-at-43deg.jpg` | The old look-around stopping at 43 deg |
| `sweep360-after-*.jpg` | 30 deg steps from 4 viewpoints |
| `phone-390-room.jpg`, `phone-390-presents.jpg`, `phone-390-turned-round-reset-view.jpg` | Phone |
| `tablet-768-room.jpg` | Tablet |
| `snake-card-*.jpg` | The snake info card: desktop (3 snakes), phone sheet, View in 3D |

## Performance

- Occlusion costs a ray per label against the room's solid meshes (bounding-sphere culled). It runs only in `place3d` (at most about 6 times a second while moving) and for the hovered thing. Positions follow every frame with a transform only, so the page is not laid out again.
- No new shaders, lights or render passes.
- Not measured on real hardware.
