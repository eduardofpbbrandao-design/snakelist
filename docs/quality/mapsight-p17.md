# Main map + Sightings — P17 presentation round (16 Dec 2026, area `mapsight`)

Base: `3487a2e4b` (v7.08 + New Year, live). Evidence: `docs/evidence/mapsight-p17/` (`before-*` = base, `after-*` = this
branch, same script, same viewport, same seeded data). Test server: headless Chromium, outside network blocked (so
iNaturalist never answers in these shots — the "couldn't load" line under the sightings map is expected here).

## Classification

| Component | Verdict | Reason |
|---|---|---|
| Main map height on a computer | **FIX** | Was always half the width (639 px at 1366 wide). At a classroom projector (1366x768 minus the browser's bars ≈ 657 px of page) the bottom of the world (Antarctica, the hint) was below the screen with the toolbar in view — the "cut off" part. |
| Side room beside the 2:1 world (full screen, the new screen-height map) | **FIX** | Plain sea: Russia's far east, Alaska's islands, Fiji and Antarctica stopped at a straight vertical edge at the date line, which looks like the map was cut. |
| Map toolbar, zoom group, country panel, heatmap/habitats/satellite layers, drag smoothness (v7.04) | KEEP | Checked at 1366x657, 1366x768, 1920x1080, 768 tablet, 390 phone, light/dark, zoom in/out, pan, resize — no other clipping found. |
| Phone map (390) | KEEP | Tall map by design (v4.28): the world fills the height and you drag sideways. Unchanged (test checks the exact box). |
| Antarctica's coast at the date line (~84.7°S) | KEEP | Looked odd at the corner, but it is the real Natural Earth land edge (the Ross Ice Shelf is not land); not a bug. |
| Main map's own markers / popups | KEEP | Nothing clearly weak found; not touched (stability first). |
| Sightings tab: which view opens | **FIX** | It re-opened whatever was used last — often the map, or Community. Eduardo wants My Sightings by default. |
| Empty journal | POLISH | Already a decent empty state, but it showed two Add buttons at once and didn't say what a sighting needs. |
| Sightings map key (legend) | **FIX** | The key said an orange-gold dot means "Several - tap to list", but groups are green numbered badges and orange single pins mean "Needs ID" — the key did not match the pins. |
| Sightings map group list (popup) | **FIX** | Pins showed THROUGH the open list (z-index 3 vs the pin layer's 4); the close button sat alone on an empty first row; the source dot sat alone on its own line above the text (same in the list under the map). |
| Sightings map base map, clusters, "same details as the list" | KEEP | Already the Map tab's own map (same style), already grouped, and a row already opens the same detail sheet as the list (now tested). |
| Community (iNaturalist research-grade view) | NOT STARTED | Out of time after 1–3; nothing half-built was added. |

## 1. Main map cut off (P0)

**Problem.** "There is a part of the main SnakeList map that appears cut off."

**Root cause (measured, `scratchpad/mapsight/scen2.js`).**
1. `resize()` gave the map `h = width / 2` on every computer, whatever the window height. At 1366 wide that is 639 px; with
   the 56 px toolbar above it the map needs ~710 px, but a 1366x768 projector screen with Chrome's bars has ~657 px. So with
   the toolbar in view the bottom 53 px of the world (Antarctica, the hint) were always off screen, and the mouse wheel
   over the map zooms instead of scrolling the page.
2. Whenever the stage is wider than the 2:1 world (full screen: 1356x522 stage, 1044x522 world) the room either side was
   flat sea. The world has no copy past ±180°, so Chukotka, the Aleutians, Fiji and Antarctica ended in straight vertical
   lines (`before-map-fullscreen-1366x657.jpg`, top right and bottom corners).
   (Not the cause: tiles, projection bounds, CSS overflow, missing resize handling — resize to 1920/768/1366 and back gave
   the right box every time; `clampPan` keeps the world inside the stage at every zoom.)

**Change (`snakelist-synced.html`, marked `P17 map (mapsight)`).**
- `resize()`: on a computer (not a touch screen, stage ≥ 700 px, not full screen) the map is never taller than
  `innerHeight − 96` (min 320). Bigger windows are untouched (1366x900 and 1920x1080 keep 1278x639 — tested).
  The world stays 2:1 and centred (existing `baseSize`).
- New `drawWrapEdges(b, w, h)`, called by `renderFlat()` before the world is drawn: when there is room beside the world,
  the other side of the world is drawn there (the same country shapes via `p2Index`/`codePath` shifted ±360°, or the
  satellite picture, or the fallback texture), fading into the sea away from the map. Drawing only — taps, pins and
  colours still belong to the real map (a click on Brazil still opens Brazil — tested).

**Before/after.** `before-map-1366x657.jpg` → `after-map-1366x657.jpg` (whole world + toolbar now on one screen);
`before-map-fullscreen-1366x657.jpg` → `after-map-fullscreen-1366x657.jpg` (coasts carry on and fade);
`after-map-fullscreen-heatmap-dark.jpg` (dark theme + heatmap).

**Limits.** The copies beside the map are plain land (no heatmap colours) — on purpose, faded, so they read as "the world
goes on", not as more clickable map. The map still does not wrap when dragged (that would touch ~20 coordinate functions;
too risky the day before the presentation).

## 2. Sightings opens on My Sightings

**Change.** The tab's `sync()` in `snakelist-synced.html` (marked `P17 (mapsight)`): on entering the tab it opens the
journal, or the Favourites / Seen list chip you were on; never the map, Community or Species Discovered left open last
time. A link that names the part (`?tab=sightings&sj=map`, the main map's "Open in My Sightings") still opens that part.
No sighting data is read or written differently; privacy settings untouched.

**Empty state** (`sightings/sj.js` + `sj.css`, marked): one Add action (the header's copy hides while the journal is
empty) and three small tiles saying what the form asks for — Which snake (or "not sure"), When, Where (roughly — kept
private). Phones: one tile per row. `before-sightings-empty-1366.jpg` / `-390` → `after-sightings-open-empty-1366.jpg` / `-390`.
`before-sightings-open-1366.jpg`: the tab used to open straight on the map.

## 3. Sightings map

**Change** (`sightings/sj.js`, `sj.css`, marked): the key now lists exactly the pins drawn — your sighting (green),
iNaturalist (blue), Needs an ID (orange), a numbered green badge for a group; the group list opens above the pins
(z-index 6 > 4), has a heading ("2 sightings here") with the close button beside it, and the source dot sits inline with
its text (also in the list under the map, which uses the same rows). Single pins 15 → 16 px.
`before-sightings-map-popup-1366.jpg` / `-390` → `after-…`.

## Tests

| Test | Result |
|---|---|
| `tests/mapsight-p17.js` (new) | ALL PASSED (28) |
| map-place-species | 11/0 |
| country-card | 38/0 |
| map-v704 | 29/0 |
| map-sightings | first run 64/1 ("a place with no sightings": the note still said "Loading sightings…" after 2.5 s); re-run 65/0; base 65/0 — timing |
| sightings-v698 | first run 98/2 (phone: Favourites ?sj=favs + Back); re-run 100/0, and a phone-only debug run passed the same steps; base 100/0 — timing |
| sightings-v679 | 91/0 (incl. "the last inner tab is remembered" - Seen list is a My Sightings chip, so it still is) |
| sightings-sessions | 74/0 |
| sightings-community | 88/0 |
| sightings-card | 24/0 |
| sightings-empty-search | 10/0 |
| sightings-live | 20/2 - both fails are "live site is v7.03" (checks snakelist.com's version; network blocked here) - not this branch |
| sightings-panel | 16/0 then crashes at Settings (`set-btn` click: null) - SAME crash on the base build (pre-existing, not this area) |
| mobile | first run crashed at a click timeout after the safe-area checks; re-run 73/0 (base: 72/1, its fail is "an hour later: the opening plays as usual") |

## Unfinished

- Community view of iNaturalist research-grade observations (item 4): NOT STARTED.
- Map dragging across the date line (true wrap-around): not done (see Limits).
