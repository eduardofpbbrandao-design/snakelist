# SnakeList Map - inventory, problems found, and the H5/H6 redesign

Written 5 Dec 2026 for checklist rows H5 (map redesign), H6 (near me), H25/H26 (map parts).
All code changes are in `snakelist-synced.html`, inside labelled blocks
(`H5 Map redesign (toolbar, controls, states) - BEGIN/END`, plus small labelled edits in the
sightings, near-me and de-overlap code).

## 1. Every map feature (what is on the Map page)

| Feature | Control (element) | Where it was | Where it is now |
|---|---|---|---|
| Species heatmap (default view) | canvas `#globe` | - | unchanged |
| Search a country/place | `.heat-search` | above the map | unchanged |
| Country panel (species list) | `#hm-panel` | over the map, top left | unchanged (docked under the map on phones) |
| Heatmap legend | `.globe-legend` | bottom of the map | bottom of the map, aligned |
| Heatmap on/off | `#hm-toggle` | pill row over the map | toolbar, Explore |
| Real sightings (iNaturalist) | `#sg-toggle` | pill row over the map | toolbar, Explore |
| Habitats | `#hab-toggle` | pill row over the map | toolbar, Explore |
| Camera traps | `#cam-toggle` | pill row over the map | toolbar, Explore |
| Filters (family, venom, size, my lists...) | `#mf-toggle` + `#mf-panel` | pill row over the map | toolbar, Filter |
| Near me | `#nm-toggle` | round button in the zoom column | toolbar, My wildlife |
| My lists (seen / want to see) | - (was only inside Filters) | - | NEW button in toolbar, My wildlife |
| Bookmarks (saved views) | `#globe-bm` | round button in the zoom column | toolbar, My wildlife |
| Map style (Heatmap, Satellite, Terrain...) | `.layers-wrap` / `#layers-btn` | icon over the map | toolbar, View, with the style's name on it |
| ~~3D view~~ | ~~`#td-toggle`~~ | removed 27 Dec 2026 (P0: the 3D map is intentionally removed; snakes' own 3D models stay) | - |
| Full screen | `#globe-full` | zoom column | toolbar, View (labelled "Full screen" / "Exit") |
| Zoom in / out / reset | `.globe-zoom` | 6-button column | 3-button joined column, top right |
| Undo zoom | `#map-undo` | over the map | unchanged |
| Sightings key / hint | `#sg-hint`, `.sg-note` | over the map | unchanged, re-worded (no groups) |
| Marker popup | `.sg-pop` | over the map | unchanged |
| Pick a spot for Near me | - | did not exist | NEW: "Pick the spot on the map" |

## 2. Problems found (tested in a real browser, desktop 1280x800, tablet 820x1180, phones 390x844 and 320x640)

1. **Too many floating buttons**: 10 controls sat on top of the map (two rows of pills plus a
   6-button column). On a phone they covered about a third of the map.
2. **No grouping**: layers, filters, personal things and view settings were mixed in one row.
3. **Four different "on" looks**: rust, light green, dark green and a gradient. Filters with picks
   active looked "off".
4. **Icon-only buttons** (Near me, Bookmarks, Full screen, Map style) that relied on hover
   tooltips (`title=`), which do not work on touch screens.
5. **Panels opened on top of each other**: Filters and the Near me dialog could both be open and
   overlap. Map style stayed open under Filters.
6. **Sightings were grouped into count circles** (sgClusters), against Eduardo's wish for
   individual dots.
7. **Overlapping dots**: clicking a pile of dots opened one at random. You could never reach the
   others.
8. **Near me: wrong errors**: "unavailable" and "timeout" gave the same message, and there was no
   way to pick a place on the map.
9. **Near me: over-claiming wording**: "Look around here", "records it where you are", "right
   around you" and the title "Near you" were used for country/range-level data.
10. **Near me: wrong source claim**: the country fallback said it came from "your internet
    connection" when it was really a guess from the time zone and language. Offline, a Lisbon user
    was guessed as US.
11. **Outdated help text**: "the round button just above Full screen" no longer existed.
12. **Phone hint**: the "Drag to explore" hint took two lines across the bottom of the map.
13. **Found while testing the new layout**:
    - In full screen, the code that stops overlay controls covering each other pushed the toolbar
      off its own Map style button. The toolbar then jumped between two places every frame, and
      the button could not be clicked. The toolbar's own buttons are now ignored by that check.
    - In full screen on a phone, "Exit" sat at the far end of the scrolling row, out of sight.
      The View group now comes first in full screen.
    - The sightings key still had "a group of nearby dots" text, hidden but still read out.
14. **Tests**: 4 map tests timed out on the Christmas welcome box (missing seed), so they had not
    been checking anything.
15. **Not fixed (noted only)**:
    - Hoedspruit and Kisumu return "0 species" in map-place-species. This was there before.
    - Achievement toasts can sit over the toolbar for a few seconds (they belong to another part
      of the app).
    - The map says "4,098 living species" but the totals page says 4,273. These count different
      things; the difference is left for the data owner.

## 3. What changed

### Layout (H5)

- A toolbar `#mx-bar` now sits **above** the map, joined to it. It has four labelled groups:
  **Explore** (Heatmap, Sightings, Habitats, Camera traps), **Filter** (Filters, with a count
  badge), **My wildlife** (Near me, My lists, Bookmarks) and **View** (Map style with its name,
  3D, Full screen).
- The existing buttons are moved into the toolbar, not copied, so all their handlers keep working.
- Every button has words. Hover tooltips were removed from the toolbar and the country panel; the
  text moved to `aria-label` / `aria-description`.
- There is one "on" look: dark green fill, white text and a tick. Filters lights up when it has
  picks.
- Opening one menu (Map style, Filters, Near me) closes the others.
- Only the zoom column (in, out, reset) is left over the map, as one joined group.
- Narrow screens: captions go first (≤1120 px), then the toolbar becomes a single scrolling row
  with a fade at the edge (≤940 px). Map style opens as a bottom sheet there.
- Full screen: the toolbar floats centred at the top of the map.
- A group with no visible buttons hides itself (for example Filter in the heatmap-only style).

### Markers

- No more count groups. `sgClusters` returns every sighting as its own dot. The old grouping code
  is kept only behind `window.SL_MX_GROUPS`, which the "before" performance comparison uses.
- A click on dots lying on top of each other (6 px apart or closer), where no single dot is
  clearly nearest (by 3 px or more):
  - 2 to 30 dots spread apart (spider) and none opens at random.
  - More than 30 dots: the map zooms in to them, as an Undo step.
  - When one dot is clearly nearest the click, that dot opens straight away.

### Near me (H6)

- Separate messages for each error: blocked (permission), unavailable (location services off or
  no signal), and timeout (over 15 s).
- NEW "Pick the spot on the map": tap anywhere on the map. Escape or Cancel stops it, and the
  mouse wheel still zooms while picking.
- Honest wording:
  - Title: "Snakes recorded in your country/area".
  - Subtitle: "N living species whose range includes <place>".
  - A note explains this comes from range records for the whole area, not sightings at your exact
    spot.
  - Sightings are "within about 2 km of you".
- The country guess says it comes from the device's time zone and language, and that it may be
  wrong.

## 4. Numbers

Measured 5 Dec 2026 in headless Chromium on a shared 4-core machine, with real iNaturalist
sightings over the network.

**Controls over the map**

| Screen | Before | After |
|---|---|---|
| Desktop | 10 | 3 (the zoom group: in, out, reset) |
| Phone | 10 | 3 (the zoom group: in, out, reset) |

**Sightings, world view**

| | Before | After |
|---|---|---|
| Dots | 14 | 11,996 |
| Groups | 93 (holding 4,563 sightings) | 0 |
| Every sighting drawn as its own dot | no | yes |

**Pan + 10 wheel zoom steps** (two runs each; the numbers move with network and CPU load)

| | Before | After |
|---|---|---|
| Total time | 4,632 ms and 2,594 ms | 2,701 ms and 2,657 ms |
| Long tasks | 2,888 ms and 285 ms | 463 ms and 421 ms |
| Frames | 60 of 60 | 60 of 60 |

There is no measurable slowdown, even though every sighting is now drawn as its own dot.

**Idle check**: in 3 s with nothing touched, no DOM changes on the map, in normal or full screen,
on desktop or phone. The old full-screen flicker loop is gone.

**Tests**: the new `tests/map-h5-redesign.js` passes 47 of 47. For the map tests, see the hand-off
report.
