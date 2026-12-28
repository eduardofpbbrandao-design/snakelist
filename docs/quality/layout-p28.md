# Layout audit p28 - overlapping controls everywhere (28 Dec 2026)

Brief: `docs/requests/2026-12-28/03-overlaps-everywhere-quiz-level-setting.md` (Part 2).
Test: `tests/layout-p28.js` (new). It reuses the scanner ideas of `tests/no-overlap-p24.js` and `tests/float-p27.js`, and adds more checks.
Status: **TESTED - NOT DEPLOYED** (worktree branch; nothing pushed, no version bump).

## What the test checks

For each state it scans every visible control (buttons, links, inputs, tabs, `[role=button]`, picture hotspots). It reports:

- **OVERLAP**: two controls' boxes cross. The scanner knows the layers: bar, panel, float, flow. It knows a sheet that covers a page on purpose is not a layout overlap.
- **BLOCKED**: `elementsFromPoint` at the centre of a control does not reach the control. For a link that wraps onto two lines, it uses the centre of its largest line box.
- **HOTSPOT**: a picture hotspot (Cabin presents) has no tappable point at all, sampled 7x7.
- **OFFSCREEN**: a control is partly outside the viewport.
- **CUT**: a control is partly outside a clipping ancestor.
- **HSCROLL**: the page scrolls sideways.
- **SMALL**: a control is under 24 px (the image drawn inside counts as target). Inline text links are exempt (WCAG 2.5.8).
- **TEXT**: a control's text runs outside it.
- **Page errors**: any JS error.

Modes:

- `matrix`: 42 states at 320/360/375/390/430/600/768/1024/1280/1440/1920 plus 640x360/740x360/844x390/932x430/1024x768. Phones and tablets use a touch context. Fullscreen states get a fresh page per size.
- `sweep`: continuous width sweep, 320 to 1920 every 16 px. When it finds something, it looks again 0.9 s later, so only what is still wrong after the page settles counts.
- `rotate`: portrait, landscape, portrait again.
- `zoom`: 125/150/200 %.
- `font`: browser font 20/24 px and SnakeList "Extra Large" text.
- `lang`: pt/de/fr/es on every key state, plus it/nl/pl/ru/fi/ar/ja/ta on 5 states, through the real Google Translate widget.

States covered:

- Homepage top, panels, tabs, search, filters (open, many chosen), cards, footer.
- Species pages, including long names and the middle of a page; the 3D viewer.
- Country and install pages.
- Map, the Layers menu, the map panel, full screen, full screen with the panel.
- Sightings: Explore, My Sightings, Following.
- Quiz.
- Settings: display, quiz level, notifications.
- Achievements, the Plus page ("Coming soon"), the language menu.
- Advent, Christmas Tasks, the Christmas Cabin, the New Year panel, and popups.

## Real failures found (before the fixes, English, first matrix run = 69 failing checks out of ~690)

| Page | Size(s) | Language | What overlaps / goes wrong |
|---|---|---|---|
| Species page, country page, install page, other static pages (header) | 600x960, 640x360, sweep 480-640 | en (all) | The **Report** button (absolutely positioned at <=640 px) sits on top of the last nav link ("About" / "Support"). The link cannot be tapped. |
| Homepage header | 481-600 | en (all; longer in pt/de) | The **Plus chip** text "Plus SOON" runs 23 px outside the round chip. Cause: the 480 px and 600 px rules disagree about when the chip becomes icon-only. |
| Map toolbar | 640x360, 740x360 (landscape phones) | en | **Map style button** squeezed to 17-18 px wide, and "More" wraps. Cause: a <=700 px container rule (`.mx-seg {flex:1 1 calc(100% - 50px)}`) applied on the nowrap landscape row. |
| Map, Layers ("Map style") menu | 1024x768, 1024x1366 | en | The menu opens **2-11 px off the left edge** of the screen. |
| Language menu | 640x360 (after resizing) | en | The **"Find a language" field 106 px off screen**: 160 px minimum list + field + notes is taller than a 360 px screen. |
| Christmas Cabin (simple 2D room) | 430x932, 600x960, 768x1024 | en | The **"Simple Cabin ... / Try 3D"** line sits on the floor over presents 17/18. Those presents cannot be tapped where the line is. |
| Species page, "Sources" row | 360-430 | en | The **source links are folded** under the "See more" clamp. The row of chips was treated as a long paragraph, so links were hidden but still reachable with Tab. |
| Homepage header | 320-352 | en | **"All about snakes" / "About creator" links** only 16 px tall. |
| Homepage header | landscape phones; browser font 20 px | en | **Version chip** 18 px tall; cut by 4 px and truncated to "V7..." with a bigger browser font. |
| Species page key facts, 3D viewer "Information" | 360-768 | en | **Family / venom links** ("Viperidae", "Non-poisonous") 19 px tall. |
| Species gallery thumbnails | 600-1366 | en | The **"Photo unavailable" text** runs 7 px outside a thumbnail. Only happens when a photo fails to load. |
| Settings tabs (after adding "Quiz & Learning") | 768-1280 | en | 7 tabs no longer fit one line (760 px needed, 666-726 px available). They became a sideways-scrolling row with no hint that more tabs exist. |

Not real (fixed in the scanner, not in the app):

- Content of a closed `<details>`.
- Wrapped inline footer links.
- The Bookmarks band.
- SVG picture hotspots.
- The 3D viewer's loading cover and the Cabin's "Lighting the fire..." cover (busy states).
- The `#fav-layer` hearts during the 200 ms after a resize, before they re-place themselves.
- The footer wordmark (its 32 px image overflows the 17 px link box, but the image is part of the link and tappable).

## Root causes and fixes (shared components)

All app CSS/JS is in the marked block `<!-- ==== layout-p28 ... -->` at the end of `snakelist-synced.html` (`<style id="sl-layout-p28">`, `<script id="sl-layout-p28-js">`). The fixes outside that block are listed separately below.

1. **Static-page header (all species, country, region, install, about pages)**: `build_species.py` `PAGE_REPORT_CSS/JS`.
   - The Report button is now a flex item placed after the nav instead of being absolutely positioned.
   - At <=640 px it sits on the logo row (`order:1; margin-left:auto`) and the nav takes its own full-width row (`order:2; flex:1 1 100%`). Nothing is on top of anything.
   - Desktop is unchanged: the nav, then the Report button.
2. **Plus chip 481-600**: the "Plus" / "SOON" text inside `#slp-chip` is icon-only up to 600 px, the same point where the chip turns round.
3. **Map toolbar, landscape phones** (`orientation: landscape and max-height: 540px`):
   - The view choices take the free space (`flex:1 1 auto; min-width:0`).
   - Icon buttons, More and the Map style button keep their size (`flex:0 0 auto`, Map style `min-width:40px`).
   - "More" stays on one line.
4. **Map style menu**: a small script runs when the menu opens and on resize. It measures the menu and nudges it with the CSS `translate` property (not `transform`, so it doesn't fight the opening animation), so it stays 8 px inside the screen. It does nothing when the menu is a fixed sheet on phones.
5. **Language menu** (`place()`): if the panel is taller than the screen, the list shrinks first, down to 3 rows, so the search field and the whole panel stay on screen.
6. **Christmas Cabin**: the quiet "Simple Cabin / Try 3D" line moved from the floor to the top of the room (under the beam), where nothing is tapped. The design is otherwise unchanged.
7. **Species "Sources"**: the "See more" clamp (`build_regions.py` `WD_JS` -> `species/wd.js`) now skips `.p18-src`, which is a row of source chips, not prose.
8. **Small targets**:
   - Header links get 4 px vertical padding (24 px targets).
   - The version chip has `min-height:24px` and the eyebrow may wrap instead of being cut ("V7..." -> "V7.19" on its own line with a big font).
   - Species `dd` links (`.sp-key/.sv-dl/.sp-tax/.sx-meta dd>a`) get `inline-block; padding:3px 0`.
9. **Gallery thumbnails**: the "Photo unavailable" placeholder fills its thumbnail (`font-size:0` text replaced by the icon). It no longer spills out.
10. **Settings tabs** (7 tabs now):
    - Slightly less padding, so the seven fit on one line in the desktop panel.
    - Where they still don't fit (tablet panel, longer language, bigger text), a script lays them out as a balanced grid: 4 + 3, every tab whole.
    - On phones they stay one sliding row with a soft fade on the side that has more, and the chosen tab scrolls into view.
    - No pill, underline, glow or size jump. Same colours.

No `overflow:hidden` was used to hide an overlap. No feature was removed. No `title` tooltips were added. Filter buttons, tabs and the logo are untouched.

## Results after the fixes

| Run | Result |
|---|---|
| matrix, all 42 states x 16 sizes, en (3 shards) | 743 passed, 41 failed. The failures were then fixed one by one: footer wordmark (scanner), Map style menu (script reset bug), Cabin "Try 3D", species dd links, Sources clamp, language menu. Re-checked with `STATES=xmas-cabin,map-layers`: only the Cabin present-pile items listed below remain. |
| sweep 320-1920 step 16 (touch <=1024) | see the checklist row D28-LAYOUT-03 for the final count |
| rotate / zoom / font / lang | see the checklist rows D28-LAYOUT-04..06 |

## Remaining (honest)

- **Christmas Cabin present pile** (768x1024, 1024x1366): in the simple 2D room, presents "5" and "6" are completely covered by the presents in front of them. The pile is drawn that way (the overlap is between presents, not UI). Advent is over, so they are display-only now. Changing the pile is Cabin design work, which this brief excluded. Logged, not changed.
- **Cabin "Day 24" label**: the label is wider than its present on purpose (a name tag above the gift). It is reported by TEXT, but it is not an overlap.
- Real Google Translate runs depend on the network. Languages that could not load are listed as skipped in the lang run, never as passed.
