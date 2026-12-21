# Filters p21 - lighter big filter buttons, panel under its button (21 Dec 2026)

Status: **TESTED - NOT DEPLOYED** (helper branch, not pushed; the lead merges and releases).
Source of truth for the look and the drop-down: `tools/filter_style_options.py` (run it, then `python3 build-site.py`).
Test: `tests/filters-p21.js` (new, 49/0). Evidence: `docs/evidence/filters-p21/` (`cmp-*.jpg` = BEFORE live v7.14 | AFTER, same viewport and state; `after-*.jpg` = extra after states).

Eduardo (21 Dec): "THE BIG FILTER BUTTONS ARE STILL TOO DARK... gloomy, heavy, and unattractive... LIGHTEN THE BUTTON COLORS... Do not use nearly
black green backgrounds... Do not make every button exactly the same color... When hovering over a major filter button, its corresponding filter
panel should appear directly underneath it... Unselected individual filter options should look subtly muted, not disabled... DO NOT MAKE ANOTHER
TINY COLOR CHANGE AND CLAIM THE REDESIGN IS COMPLETE."

## Classification

| Component | Verdict | Why |
|---|---|---|
| Big filter buttons, colours (desktop row) | REDESIGN | Night: all ten were `#17392a` (relative luminance 0.033) with an even darker `#12301f` icon tile - darker than the page itself (`#1d5636`, 0.072), so the row read as ten near-black blocks. Day: all ten the same near-white. Now each has its own light natural colour (one lightness, ten hues). |
| Big buttons, anatomy | REDESIGN | The dark/cream square icon tile is gone: a simple line icon in the button's own deep colour (pastel at night), a small 6px dot of the same colour beside the label, a hairline border of the same hue, 600 Inter 14px. Same icon set (FC18 classic, 1.8 stroke) - kept. |
| Hover | REBUILD | Before: a separate preview pop-up (#sl-fprev) under the whole row. Now: a mouse resting on a button ~0.15 s opens ITS real panel directly under it; moving into the panel keeps it open; leaving both closes it after 0.3 s. Hover itself only deepens the hairline + a soft shadow (no brighter cover). |
| Open panel (one section) | REBUILD | Before: a full-width panel under the second row of buttons, with a copy ("ghost") of the button kept in the row. Now: a drop-down hanging under its own button, aligned with its left edge (kept inside the filter area), over the list - so neither the row nor the list moves; scrolls inside if taller than the screen; a live "N species shown" + Done foot. |
| Phone / small-tablet Filters sheet | POLISH | The ten sections were plain list rows with near-black icon tiles at night; each is now a light rounded button of its own colour; the open one turns into a clean panel edged in its colour. Layout, sub-lines, search, Clear all, Show N unchanged. |
| Unpicked options | POLISH | "Muted, not disabled": photo options `grayscale(.85)` -> `grayscale(.5)` (veil .8 -> .74), colour dots/pattern previews `saturate(.2)` -> `saturate(.5)`; at night the option pills were black glass `rgba(0,0,0,.2)`, now a light glass `rgba(255,255,255,.07)`; the Black / Red colour chips used their dark fill colour as their unpicked text (dim at night) - now the normal option ink. |
| Picked options | POLISH | Natural photo with a lighter neutral veil (.38 -> .24 day, .4 -> .3 night) so a picked Viper no longer looks black; text options keep their natural colour fill; no tick, no glow, no overlay (tested). |
| Multi-select + contradiction rules (FC18) | KEEP | Unchanged code; re-tested (Venomous/Non-venomous replace each other, OR within, AND across, 47/0 in filters-classic-p18). |
| "Expand all sections", filter search (several open) | KEEP | Still full-width panels under the row with button copies, as before (they cannot all be drop-downs). |
| Count badge on a button | KEEP (moved) | Still on the icon's corner (now left 24px, top -7px), never widens the button. |
| Management row, active-filter pills | KEEP | Already good. |

## Root cause of "too dark"
1. `--fc-surface` at night = `#17392a` (L 0.033) used as every big button's background, `--fc-tile` `#12301f` (L 0.025) for the icon tile - both darker than the page (L 0.072). That is the "nearly black green" Eduardo saw (his device or site setting is in dark mode; the site follows the device by default).
2. One colour for all ten (`SEC_PAL` = the same forest/sage pair for every section, FC18) - "every button exactly the same color".
3. By day the buttons were near-white `#fbfcf8` with dark square tiles and dark-forest icons: not dark, but flat and colourless.
Fixed at the source (the generator's palette + the button rules were rewritten in place, not a new override block on top): per-section `SEC_COL` (light + dark), `--bbg/--bln/--bac/--bink` per button.

## Colours and luminance (relative luminance, WCAG formula; text = label ink `#1d2a22` by day, `#f7faf5` at night)

| Button | Colour | Light before | Light after (bg / border / icon+dot) | L before→after | text contrast | Dark before | Dark after (bg / border / icon+dot) | L before→after | text contrast |
|---|---|---|---|---|---|---|---|---|---|
| Snake family | Fresh forest green | #fbfcf8 | #daf4e2 / #97cdad / #2b6845 | 0.969 → 0.851 | 12.8:1 | #17392a | #367853 / #52a476 / #9fd8b8 | 0.033 → 0.148 | 5.0:1 |
| Location | Soft emerald | #fbfcf8 | #d3f4e6 / #91cdb8 / #256852 | 0.969 → 0.843 | 12.7:1 | #17392a | #307860 / #49a486 / #94d9c2 | 0.033 → 0.149 | 5.0:1 |
| Habitats | Natural olive | #fbfcf8 | #eaf2d8 / #bbc89b / #546231 | 0.969 → 0.860 | 12.9:1 | #17392a | #5e733b / #849d57 / #c3d1a3 | 0.033 → 0.150 | 5.0:1 |
| Characteristics | Muted mint | #fbfcf8 | #dcf3eb / #9ccbbf / #30665a | 0.969 → 0.853 | 12.8:1 | #17392a | #3d7669 / #59a191 / #a6d5ca | 0.033 → 0.150 | 5.0:1 |
| Venom & poison | Sage green | #fbfcf8 | #e5f2e5 / #afcab2 / #436549 | 0.969 → 0.858 | 12.9:1 | #17392a | #517457 / #789e7f / #bbd1bf | 0.033 → 0.149 | 5.0:1 |
| Danger to humans | Moss gold / warm sage | #fbfcf8 | #f2f0da / #cac49c / #645e31 | 0.969 → 0.863 | 13.0:1 | #17392a | #6c6e4a / #95986b / #cccdb5 | 0.033 → 0.148 | 5.0:1 |
| Reproduction | Fern | #fbfcf8 | #e4f3db / #adcb9d / #446632 | 0.969 → 0.857 | 12.9:1 | #17392a | #51753e / #73a15c / #b7d4a8 | 0.033 → 0.148 | 5.0:1 |
| Other filters | Sage grey | #fbfcf8 | #e6f1ed / #b3c8c3 / #47625f | 0.969 → 0.858 | 12.9:1 | #17392a | #55716e / #7d9a97 / #bdcfcd | 0.033 → 0.149 | 5.0:1 |
| Conservation status | Leaf green | #fbfcf8 | #dff3de / #9ecda0 / #336837 | 0.969 → 0.851 | 12.8:1 | #17392a | #407844 / #60a465 / #acd6af | 0.033 → 0.149 | 5.0:1 |
| My lists | Seafoam | #fbfcf8 | #e1f2f0 / #a2cacb / #386468 | 0.969 → 0.858 | 12.9:1 | #17392a | #447377 / #679ea2 / #afd2d4 | 0.033 → 0.148 | 5.0:1 |


By day the page is L 0.757: the buttons are now soft tints just above it (0.84-0.86), clearly coloured but light (before: 0.969 white, all identical).
At night the page is L 0.072: the buttons went from 0.033 (darker than the page) to 0.148-0.150 - **4.5x lighter, twice the page's luminance**,
white-ish label 5.0:1 (AA). Chroma (max-min of RGB) <= 0.14 by day, <= 0.30 at night; icons <= 0.27 at night (no neon). The dark-mode icons and dot
are soft pastels (contrast >= 3.2:1 on their button).
Drop-down panel surface: `--fc-pop` `#fbfcf8` day / `#245a40` night (lighter than the page). Phone sheet tiles: white glass on the coloured button.

## The drop-down (behaviour)
- Mouse (hover-capable, fine pointer): 150 ms hover intent (90 ms when moving from one open hover panel to the next button); only a REAL pointer movement arms it (the P18 "layout moved under a still mouse after Clear all" bug stays fixed - tested in filters2-p18).
- A click on a hover-opened button pins it (stays open after the mouse leaves) - a second click, Esc, Done or a click anywhere else closes it. Typing in its search box keeps it open.
- Touch (iPad 1024/1366 widths use the row): tap opens, tap again or tap elsewhere closes; no hover.
- Keyboard: Enter/Space opens, Tab moves into the panel, Esc closes and returns focus to the button (rounded focus ring in the button's colour; no ring after a mouse click). Focus leaving the panel for another control closes it.
- Placement: left edge under the button's left edge when there are >= 640 px to the right, else kept inside the filter area; width <= 920 px; max height = space to the bottom of the window (scrolls inside).
- One open section = drop-down (`.sl-fd`, `#fsecs.sl-fdrop`); several (Expand all, filter search) = the old full-width panels.

## Tests (PORT=9551, PAGE=index.html, built page)
| Test | Result | Note |
|---|---|---|
| tests/filters-p21.js (new) | 49 passed, 0 failed | luminance light/dark, contrast, 10 colours, dot + icon; hover opens under the button (gap 7 px, left aligned), row boxes and grid top unchanged, into panel stays, leave closes, switching, pin by click, click elsewhere, Esc, Done, live count; Venomous/Non-venomous; no tick/overlay; neutral photo veil; muted not greyed; keyboard Enter/Esc + rounded ring, no ring after click; Expand/Collapse all; iPad 1366x1024 + 1024x1366 touch tap open/close/elsewhere, nothing moves, panel on screen; phone 390 light/dark sheet colours, no overflow; 0 page errors |
| filters-classic-p18 | 47/0 | updated where this brief changed the design: one colour -> ten, icon tile -> line icon, photo rest grayscale .85 -> .5, badge geometry |
| filters-p17 | 38/0 | updated: icon/dot sizes, ten colours, preview -> drop-down, no ghost for one open section (the frame-by-frame "nothing moves" checks kept and pass) |
| filters2-p18 | 34/0 | updated: colours, open state, preview -> drop-down; the still-mouse "Clear all" guard kept and passes |
| new-filters | 84/3 | the same 3 FAIL on base 1a2340118 (Recently described order x2, 29 cards without common name) - data, not filters |
| buttons-p18 | 264/0 | |
| mobile-p18 | 221/0 | (first run crashed in page.reload in the homepage-panels part - unrelated; passed when re-run alone) |
| shell-v698 | ALL PASSED | |
| home-p17 | 17/0 | |

## Evidence (docs/evidence/filters-p21/)
- Rows, before|after: `cmp-row-{1366x768,1920x1080,1024x1366}-{light,dark}.jpg`
- Hover, before (preview pop-up) | after (the real panel under the button): `cmp-hover-{1366x768,1920x1080}-{light,dark}.jpg`
- Open + picked options: `cmp-open-family-*`, `cmp-open-traits-*` (Elapid + Viper, Green + Striped)
- Phones / tablet sheet: `cmp-sheet-{360x780,390x844,768x1024}-{light,dark}.jpg`, `cmp-open-family-{360x780,390x844,768x1024}-*.jpg`
- After only: `after-expand-all-1366-*`, `after-open-location-1366-*`, `after-hover-mylists-1366-*` (right-hand button: panel kept on screen)
All shots taken on 21 Dec with the Christmas decorations on (they run in December).

## Honest limits / not done
- By day the buttons were already near-white; "lighter" there means fresher and coloured, not a higher luminance (0.969 -> 0.85). The big measurable lightening is at night (0.033 -> 0.15).
- A drop-down from the first row covers the second row of buttons while it is open (normal for a drop-down; it closes when the mouse leaves or with a click elsewhere). The list under it is covered too, so its live count is repeated at the panel's foot.
- Map, Sightings, Quiz, Habitat Explorer and Compare filters were not restyled (D18C-FILT-CONSIST still open).
- Colours were chosen by measured lightness/contrast and judged on screenshots; Eduardo has not seen them yet. The "Moss gold" Danger button is the one warm hue (cream by day, warm sage at night) so it stands apart without being a warning colour.
- Real devices not tested (emulated iPad/phones in Chromium only).
