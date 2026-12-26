# map-landscape-p26 - the map on a phone held sideways, real full screen, Hide/Show controls, leaving full screen in place, the map key (26 Dec 2026)

Owner requests: `docs/requests/2026-12-26/01-mobile-landscape-fullscreen-map.md` sections B and C, plus D26-MAP-LEGEND (verbatim:
"The recorded here and not recorded here thing when clicking atates or whatver im the kap should be at the bottom right not center right").
Rows: `D26-MAP-FSEXIT`, `D26-MAP-LAND-01` ... `D26-MAP-LAND-10`, `D26-MAP-LEGEND`. Status: **TESTED - NOT DEPLOYED** (worktree branch only).
Code: one new block at the end of `snakelist-synced.html`: `<style id="sl-map-p26-css">` + `<script id="sl-map-p26">` (between the
`map-p25 (end)` and `map-p26 (end)` markers), and one number in the map's `legendFit()` (the one-line key below 420 px of map height, was 380).
Test: `tests/map-landscape-p26.js`. Evidence: `docs/evidence/map-landscape-p26/`.

## Before (measured on https://snakelist.com, toolbar scrolled to the top of the screen)

| Screen | Toolbar | Map in view | Full screen | Leaving full screen |
|---|---|---|---|---|
| 844x390 phone sideways | 96 px, 2 rows, plus a 52 px search bar above it | 285 of 390 px (73%) | a 216 px bar (search, 2 tool rows, See islands) and a **174 px strip of map (45%)** with the world repeated | page jumped from scrollY 863 to 594 |
| 915x412 | 96 px, 2 rows + 52 px search | 74% | 216 px bar, 196 px map (48%) | 795 -> 505 |
| 390x844 portrait | 158 px, 3 rows | (unchanged) | 270 px bar, 574 px map | 965 -> 288 |
| 1366x900 desktop | 54 px, 1 row | (unchanged) | 135 px bar, 765 px map | 724 -> 149 |

Causes:
- the toolbar (`#mx-bar`, sl-mx-js) wraps its four groups into two rows below ~940 px and the search sits above it as a full bar; nothing
  was specific to a short, wide screen;
- full screen (`setFull`, v7.04) puts the search, the toolbar and the search's buttons in a bar ABOVE the map (`#mx-fhead`) and starts the
  map under it - on a 390 px tall screen that bar took more than half;
- the map's height on a touch screen is `min(width / 2, innerHeight - 56)` (resize()), so sideways it was 334 px whatever the toolbar did;
- leaving full screen: while the map is full screen the page under it loses the moved search/toolbar/map from its flow, the document gets
  shorter and the browser clamps scrollY; nothing put it back (Eduardo's "it should never go up and down");
- the key (`#map-legend`) was placed by several older fixed rules: lifted to `48% + 54px` over a full-screen half sheet (the middle of the
  right edge) and, in the page, left under the half bottom sheet (out of sight).

## What changed

On a short wide screen - `(orientation: landscape) and (max-height: 540px)`, by size only, never by device:
- **one compact toolbar row** (46 px, 12% of 390): a search icon, Plain / Heatmap / Habitats / Sightings, Filters, Places, map style (its
  icon; the menu is unchanged), **More**, 3D, Full screen. **More** is one small menu with the rest - Near me, Bookmarks, Latest (and
  Places when the toolbar is narrower than 790 px, e.g. a phone with a notch) - each item presses the REAL button, so every panel, state
  and keyboard behaviour is the same; a dot on More while one of them is on. Nothing was removed. The phones' fold button is not used
  sideways (More + the one row replace it) and its saved state comes back upright.
- **search icon**: opens the search as one slim line above the toolbar (keyboard in it); it stays open while it holds a search.
- **the map is as tall as the screen allows** under that row (`SL_MAP_SIZE_HOOK`: innerHeight - toolbar - 4 px - bottom safe area):
  340 of 390 px (87%), 362 of 412.
- **full screen starts unobstructed**: the map is the whole screen (844x390, canvas 1688x780); zoom (+ / - / reset) and a small corner
  group - **Show/Hide map controls** (eye icon, `aria-expanded`, `aria-controls="mx-fhead"`) and **Exit full screen** - always stay, in the
  column the species panel leaves free. Show controls lays the toolbar over the map as a translucent bar (one row + See islands/caption),
  the map does not move; nothing hides by itself. The notch frame is the map's sea colour (it was almost black).

Everywhere (portrait, tablet, desktop):
- full screen also asks the browser for **real full screen** (`requestFullscreen` in the tap, `navigationUI: "hide"`) where allowed; where
  it is not (an iPhone, an embedded page) the page's own fixed full-screen layout is used as before. Leaving map full screen leaves the
  browser's full screen; the browser's own exit (Esc / Android Back / its button) leaves map full screen too. A site full screen that was
  already on (the header's button) is left alone.
- the corner group is on every full-screen map; on portrait and desktop full screen starts with the bar shown (room for it) and **Hide
  controls** gives the whole screen to the map (desktop: 1356x900 distraction-free).
- **leaving full screen keeps the page exactly where it was** (Esc, the corner Exit, the toolbar's Exit, browser Back): while the map is
  full screen the page keeps its height (`html.p26-keep body { min-height }`) so it never scrolls under the map, and scrollY is put back in
  the same task as the exit (before the browser paints) and held for 1.2 s while the browser's own full screen ends, unless you scroll.
- the canvas follows its box after rotation, orientation change, visual-viewport changes and box resizes (a resize is passed to the map
  once per new size).
- **the key** (`#map-legend`, `#area-key`) sits in the bottom-right corner of the part of the map you can see: above a bottom sheet / panel
  that covers the map's lower part, the bottom navigation, an attribution line and the bottom safe area; when the visible map is too short
  for both, it sits just left of the zoom buttons (still at the bottom). Sideways and in full screen on a phone it is the one-line key.
- Browser Back while in full screen already closed it (batch110 history steps); unchanged and tested.

Not changed: portrait toolbar and full-screen layout, desktop toolbar, the country panel / bottom sheet (another helper's scope; only its
overlap with the new controls was checked), projection. World wrapping is the map's intended continuous drag (drawWrapEdges); with the map
now the screen's own shape (2.16:1) only thin edges of the next world show, instead of the repeated worlds of the 174 px strip.

## Tests (local build, `python3 build-site.py`, Chromium + Playwright)

- `tests/map-landscape-p26.js` (new): see the latest run in the report; parts L (844x390, 915x412, 852x393 with safe-area emulation
  47/47/21 px via `Emulation.setSafeAreaInsetsOverride`), R (rotation 390x844 <-> 844x390, normal and full screen), D (1366x900),
  P (390x844), K (the key: portrait half + lowered sheet, landscape, desktop, full screen with controls shown and hidden).
- Re-run: map-p24 129/2 (the 2 fails, "A 360: top tabs visible -> bottom bar hidden", fail the same way on HEAD's index.html - the tabs'
  bottom bar, not the map), map-scroll-p25 92/0, mobile-p18 221/0, buttons-p18 264/0, qa-p25 102/0, no-overlap-p24 618/0 (438 in the first run, whose last 81 states lost the local server at its 2 h limit; those three viewports - 1024x1366, 1366x900, 1920x1080 - re-run: 180/0).
- Not possible here: a real iPhone/Android device (emulated with isMobile + hasTouch + safe-area override), the deployed site (this branch
  is not deployed - the "verify live" part of D26-MAP-LAND-10 stays open).
