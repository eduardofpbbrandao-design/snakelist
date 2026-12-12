# Map — v7.04 quality pass

Base: v7.03 test build `4377957ba`. Evidence: `docs/evidence/map-v704/` (`before-*` = v7.03, `after-*` = this branch;
`desk` = 1366×900, `phone` = iPhone 13 emulation 390×844; `-dark` = dark theme).
Test environment: headless Chromium with software rendering, 4 shared cores (load average 5–17 while measuring), so
absolute numbers are noisy; every before/after pair was measured the same way, one run at a time.

## Classification

| Component | Verdict | What happened |
|---|---|---|
| Dragging / panning the map | **REBUILD** (render path only) | While the map is only moved (same zoom), the last picture is slid and only the newly revealed strips are drawn. Per-frame page writes and layout reads removed. |
| Toolbar placement (Plain / Heatmap / … / Full screen) | **REDESIGN** | In full screen a new bar ABOVE the map holds the search, the toolbar and the search's buttons (Undo / See species / See states …) and the caption. In the page the toolbar is its own card above the map. Nothing sits over the map any more. |
| Toolbar contents and look | KEEP | Same buttons, icons, colours, order. Only "Full screen" reads "Exit" in the full-screen bar. |
| "Choose a smaller area…" button | **POLISH** | Was the browser's grey Arial button with a 2px black outset border (light and dark). Now a SnakeList outlined button: Inter 600, 10px radius, 1px border, pin icon, focus ring, dark-theme colours. |
| Zoom + / − / reset group | KEEP | In full screen it now sits 10px from the map's top (it was pushed down under the old overlaid bar). |
| Filters panel (accordion, Clear all, chips) | KEEP | Already compact with one "Clear all"; checked in light/dark, desktop/phone. |
| Search box + result buttons | KEEP (moved in full screen) | On a phone in full screen "See cities" / "See islands" were hidden under the country panel; now all reachable in the head bar (one scrolling row). |
| Country panel | KEEP | Unchanged. |
| Species box (3D mode) | POLISH | "View full species page" → "See more info"; "Explore in 3D" shows whenever the snake has a model (not only while 3D mode is on). |
| Sighting card | POLISH | "View species" → "See more info"; "Explore in 3D" added when a model exists (see conflict below). |
| Your-sightings pins | POLISH (performance) | Painted in the same frame as the map; box styles written only when they change. |
| Heatmap / Habitats / Satellite layers | KEEP | Checked pixel-identical mid-drag vs released. |
| Places (geographic drill-down) | KEEP | Reviewed: Country → region → locality is already there from repo data; no boundaries invented; not extended this round. |
| Legends / native-introduced status | untouched | Owned by the status helper. |
| Hover tips (map tip, heatmap tip) | POLISH | Hidden once at the start of a drag instead of being re-written every frame. |
| Background measuring (Christmas snow holes, restack) | POLISH | Skipped while the map is being moved. |

## 1. Dragging is glitchy ("very glitchy to move around when clicking down")

**Problem.** Phone (4× CPU throttle) at world view: 2–3 fps, frames of 0.9–1.1 s at the 90th percentile. Desktop 25–29 fps.

**Root cause (measured with a CDP trace and a mutation/layout counter, `scratchpad/map/muts.js`, `trace.js`).**
1. Every drag frame redrew every country path; in Chromium the path raster happens at "Commit" — ~100 ms per frame on the
   phone trace (13.2 s of Commit in a 16 s drag). Hiding everything but the map still left ~37 ms, so it is the canvas.
2. Every frame wrote `hidden` on the map tip, the heatmap tip and the sightings-pin layer even when unchanged. Each write
   woke three MutationObservers (control de-overlap, the down-arrow painter, the 3D decorator), which each read layout.
3. The Christmas snow's `measureHoles` did ~14,500 `getBoundingClientRect` calls per drag.
   Total per 60-step phone drag: ~14,900 layout reads, 833 `getComputedStyle`, 937 `querySelectorAll`.

**Change.**
- Drag slide in `render()` (`dcSlide`/`dcKeep`): when only the pan changed, copy the canvas onto itself shifted, clip to
  the revealed strips and draw only those (map, pins, overlay). Falls back to a full draw on zoom, pinch, resize, theme
  change, 3D, the satellite overlay box or a jump bigger than 60 % of the canvas. A full draw always follows release.
- `window.SL_MAP_MOVING` timestamp set by pointerdown / drag move / pinch / wheel; helpers skip non-urgent work for 400 ms.
- Tips: `if (!x.hidden) x.hidden = true` (no redundant writes); heatmap tip hides once when a drag starts.
- The three observers ignore mutations inside `.map-tip, .hm-tip, .sj-pins`.
- `mapTopSync` debounced (was a 200 ms throttle during drags); `liftOverPanel` skipped while dragging; restack tick skipped
  while moving.
- `sightings/sj.js`: pins painted synchronously in the map's draw hook; box style written only on change; count debounced.
- `tools/christmas/xmas.js`: `measureHoles` skipped while the map is moving.

**Numbers (same drags, before → after).**

| Measure | Before (v7.03) | After |
|---|---|---|
| Layout reads per phone drag (`getBoundingClientRect`) | ~14,900 | ~1,570 |
| `getComputedStyle` / `querySelectorAll` per drag | 833 / 937 | 224 / 270 |
| Phone trace, 60-step drag: wall time | 16.1 s | 4.4 s |
| Phone trace: Commit (raster) | 13.2 s (~100 ms/frame) | 3.1 s (~19 ms/frame) |
| Phone trace: script (FunctionCall) | 2.35 s | 0.55 s |
| Phone 4×, world view: fps / p50 / p90 | 2–3 fps / 133–316 ms / 916–1150 ms | 7.8–9.5 fps / 33–50 ms / 250–300 ms |
| Desktop, world view: fps / p90 / janky frames | 25–29 / 66–100 ms / 71 of 85 | p90 16.7 ms / 1–6 janky |
| Desktop, zoomed in ×4 (real panning), two drags: fps / p90 / janky / long tasks | 41–49 / 33 ms / 26 + 12 / 2.6 s + 2.6 s | 58–61 / 16.7 ms / 1 + 0 / 0.1 s + 0.35 s |
| Phone 4×, zoomed in ×4, two drags: fps / p50 / p90 / janky | 12–15 / 50–67 ms / 133–183 ms / 101 + 92 | 13–18 / 33 ms / 150–200 ms / 89 + 74 |

World-view rows were measured earlier in the round (same script, `scratchpad/map/perf.js`); the zoomed rows were measured
back to back at load average 13–18, before on a copy of v7.03 and after on this branch. On the throttled phone the
median frame halves, but the slow tail stays: what is left is mostly the events banner tick (see Limitations).

Correctness: `slidecheck.js` compares the canvas mid-drag (slid) with the full drawing after release: 0 % different
pixels for plain, heatmap and satellite on desktop and phone (30 slid frames each); 0.41 % on Brazil-states desktop,
which is the hover tip appearing after release. The new `tests/map-v704.js` repeats this check.

## 2. Toolbar above the map, never inside it

**Problem.** In full screen the toolbar, the search box and the search's result buttons floated over the map; on a phone
"See cities" / "See islands" were under the country panel. In the page the toolbar was glued to the map's top edge.

**Change.** `setFull(on)` now moves the search, the result buttons and the caption into a new `#mx-fhead` bar placed
before the stage; the mx script's `home()` puts the toolbar there too. The stage starts below the bar (`--mx-fhead-h`
from a ResizeObserver). Desktop ≥1000 px: search and buttons share row 1, toolbar row 2, caption row 3. Phone: the
result buttons are one horizontally scrolling row. Leaving full screen restores everything (unchanged restore code).
In the page the toolbar has its own rounded card with an 8 px gap above the map.

Evidence: `compare-phone-fullscreen.jpg`, `before/after-{desk,phone}-full(-brazil).jpg`, `before/after-*-map.jpg`,
`before/after-*-toolbar.jpg`, `compare-desk-map.jpg`.

**Unfinished.** On a phone with a country picked the head bar is ~240 px tall (search, two toolbar rows, buttons,
caption); the map still has ~600 px. A collapsible head would be a bigger redesign — not done without asking.

## 3. "Choose a smaller area…"

Before (v7.03, light and dark): background rgb(239,239,239), `2px outset` black border, Arial, square corners — the
browser's own button until the Places script's stylesheet arrives (and that stylesheet never styled it).
After: Inter 600 13 px, 10 px radius, 1 px solid border, pin icon, light background rgb(246,250,241) / dark rgb(36,104,74),
hover gold-soft, focus-visible ring, 44 px tall in the phone sheet.
Evidence: `before/after-gxbtn-{desk,phone}-{light,dark}.jpg`, `gx-compare.jpg`.

## 4. Species popup: "See more info" and "Explore in 3D"

- The species box (3D mode) and the sighting card say "See more info" (opens `species/<id>.html`).
- "Explore in 3D" appears when `species/3d/` has a model for the snake (`window.SL_3D_FOR(sci)` → id or null;
  `window.SL_3D_OPEN(id)` opens the viewer). The model list is fetched once, lazily.
- **Conflict to decide:** an earlier request (L9, test `map-sightings` "card (L9): no Explore in 3D…") removed 3D from the
  sighting card. The v7.04 brief asks for it. The new button uses class `.sg2-3d`, so the L9 test (which looks for
  `.sgv-3d`) still passes. If Eduardo prefers the L9 card, remove `sg3dAct` in `sgFill`.

## 5. Things checked and kept

Filters (`before/after-*-filters.jpg`): accordion with one "Clear all" and chips — already compact, no wall of buttons.
Spain picked (`*-spain.jpg`), sightings layer (`*-sightings.jpg`), Places drill-down (`*-places.jpg`): unchanged and fine
in light and dark. Private sightings: untouched (pins still only from the signed-in user's own data; no new sharing).

## Tests (PAGE=index.html, run one at a time)

| Test | Result | Notes |
|---|---|---|
| map-v704 (new) | 30 / 0 | On v7.03 it fails the slide, per-frame-writes (62 `hidden` writes in 30 frames) and toolbar-card checks, so it really tests the fixes. |
| map-sightings | 65 / 0 | Same as v7.02. |
| map-h5-redesign | 47 / 1 | The 1 was already failing on v7.01 ("four groups in order"). Full-screen checks updated on purpose (toolbar now above the map). |
| map-3d-mode | 64 / 0 | Known flaky; passed. |
| map-bookmarks | 88 / 0 | |
| map-borders | 27 / 0 | |
| map-clusters | 37 / 2 | Already failing on v7.01 (2–4 there): docked preview panel, "1 / 2" counter. |
| map-g19-g21 | 70 / 0 | |
| map-place-species | 11 / 0 | |
| map-see-area | 76 / 0 | |
| map-v668-toolbar | 45 / 0 | |
| map-v678 | 52 / 0 | |
| map-v679 | 47 / 3 | The same 3 were already failing on v7.01 (sighting card size / phone sheet / See the spot). |
| new-filters | 88 / 0 | |

## Limitations / not done

- Pinch and wheel zoom still redraw the full map each frame (slide only applies to panning).
- Phone 4× is better but still janky (p90 ~150–300 ms): the remaining cost is the strip raster plus the events
  banner's `core.js` tick (~565 ms of script per throttled drag, toggles `#sl-ev-pub` / `#sl-ev-banner` classes every
  frame). That is the events helper's code — reported, not changed.
- Labels crossing a strip edge are redrawn on the next full draw (at release), so a label may look clipped mid-drag.
- Geographic drill-down was reviewed, not extended.
- Phone full-screen head bar is tall when a country is picked (see §2).

## Shared functions touched (merge notes)

`snakelist-synced.html`: `setFull`, new `fsHead` (`window.SL_MAP_FSHEAD`), `render` (+ new `dcSlide`/`dcKeep`,
`window.SL_MAP_SLID`), end of `renderFlat`, `tipAt`, canvas pointerdown / pointermove / pinch / wheel handlers
(`window.SL_MAP_MOVING`), `mapDrew` (mapTopSync debounce), heatmap-tip block (`tipOff`), de-overlap MutationObserver
filter, down-arrow (`paintDown`/`soonDown`) observer, 3D `decorate` (+ `SL_3D_FOR`, `SL_3D_OPEN`), mx `home()`, restack
`tick`, `obsHTML2` / `sgFill` (+ `sg3dAct`), species-box link text, new `<style id="sl-map-v704-css">` at the end of the
file. `sightings/sj.js`: `smPaint`, the `SL_MAP_DREW` hook. `tools/christmas/xmas.js` (+ generated `christmas/xmas.js`):
`measureHoles`. Test updated on purpose: `tests/map-h5-redesign.js` (full-screen toolbar is now above the map, in
`#mx-fhead`). New test: `tests/map-v704.js`.

Popup evidence: `after-phone-sighting-card.jpg`, `after-phone-dark-sighting-card.jpg` ("Explore in 3D" beside
"See in iNaturalist" / "See the spot" on a Natrix maura card; the test's mocked card has no species page, so "See more
info" does not show there).
