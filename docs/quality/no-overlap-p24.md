# no-overlap-p24: buttons never on top of each other (24-25 Dec 2026)

Status: **TESTED - NOT DEPLOYED** (worktree branch, not pushed, version not bumped). Row `D24-NOOVERLAP`.

Eduardo (24 Dec): "In snakelist buttons should never go in top of eachother."

## The audit: `tests/no-overlap-p24.js`

A Playwright audit that opens each state and compares every visible control with every other one.

- **Controls:** `button`, `[role=button|tab|menuitem|switch|checkbox|radio]`, `select`, `summary`, text inputs and `textarea`, the labels of checkboxes and radios, and links (`a[href]`). Links that look like buttons are checked for words running outside them. All links are checked for overlap, so footer links count.
- **Overlap:** two controls (neither inside the other) whose visible boxes cross by more than 1 px in both directions, where one is really drawn on top of the other. A box is "visible" after clipping by `overflow` ancestors and the window; `display: contents`, fixed boxes and top-layer dialogs are handled. Up to 25 points inside the crossing are hit-tested with `elementsFromPoint`, so rounded corners and stacking count the way the browser draws them. It is not counted when:
  - something else that covers the whole screen (a modal or its backdrop) is on top of the lower control;
  - the lower control is page content scrolling under a fixed full-width bar (header, the phones' tab bar, the new Bookmarks strip). The exception is when the page is at its very end or top and the control cannot be scrolled clear: that still fails;
  - the lower control is page content under a popup, sheet or dialog that was opened on purpose;
  - the lower control is a map marker (the map pans).

  It always fails when a floating button (Bookmarks pill, back to top, toasts with buttons) is on top of any control, when a bar is on top of a panel, and when two page controls overlap.
- **Words outside a control:** a button whose own words run more than 2 px outside its box, or are cut off by `overflow: hidden` without an ellipsis.
- **States (31):**
  - home: the opening photo, top, a card row, mid-list, bottom;
  - checklist with filters open + active chips + a search (on phones this is the filter sheet), and the chips row after closing;
  - Map, Map + Latest, Map + Layers, Map + a country's species box;
  - Sightings, Want to see, Following, Quiz, Camera (controls only), Settings;
  - the cookie bar, over the top and over the list;
  - the photo viewer (app), a species page (top, bottom, photo viewer, 3D viewer), a country page (`species/country/brazil.html`, top and middle), the install page;
  - **sweeps:** the home list, a species page and a country page, scrolled step by step (0.41 of a screen each, 12-14 stops). At each stop nothing that floats may rest on a control.
- **Viewports:** 320x700, 360x780, 390x844, 412x915, 430x932, 768x1024, 844x390 (landscape phone), 1024x1366, 1366x900, 1920x1080. Widths up to 1024 run as touch devices.
- **Languages:** English, plus Portuguese and German through the **real Google Translate widget** (no stand-in). Each translated state also checks that the page really is translated (`html.translated-ltr`, and sample button words such as "Installieren | Anmelden | Lesezeichen").

Run: `python3 build-site.py; node tools/perf/ghserve.js 9691 .; PORT=9691 node tests/no-overlap-p24.js [--json out.json] [--shots dir]`. Optional settings: `VP=390x844,1366x900`, `STATES=home-sweep,map`, `LANGS=en,pt,de`.

## What it found, and the fixes

| # | Page / state | Viewport | Language | Controls that overlapped | Fix | Evidence |
|---|---|---|---|---|---|---|
| 1 | Home list (home-list, home-mid, home-bottom, every sweep stop) | all 10 (320 to 1920) | all | The corner **Bookmarks** pill (`#bm-corner`) on top of cards' **See more info**, **3D**, the bell (**Follow this snake**), the **heart**, **Want to see** and tag chips | The pill stays exactly as it is: always there, same place, same look (Eduardo, v7.04). Behind it, while it shows and only where it would be over the list, there is now a calm strip in the page's own colour, 72 px tall (68 px on phones). The list scrolls under the strip, like under a header, never under the pill. New `#bm-band`, created in the bookmarks module's `syncButtons()`. | cmp-bookmarks-pill-390.jpg, cmp-bookmarks-pill-1366.jpg |
| 2 | Home bottom (end of the page) | all | all | **Back to top** (`#sl-top`) on top of the footer links **Support SnakeList**, **Cookie choices**, **All about snakes** | The footer's bottom padding goes from 34 to 78 px, so at the end of the page the links end above the button. | cmp-back-to-top-footer-390.jpg, cmp-back-to-top-footer-1366.jpg |
| 3 | Home list while scrolling (sweep stops, home-mid) | phones especially; also 1366 / 1920 (edge of a card's bell or Want to see) | all | **Back to top** resting on a card's **See more info**, a tag (**Rarely recorded**), the bell or **Want to see** | Back to top already came in only once scrolling paused. Now, when scrolling pauses, it stays (or comes in) only if no button, link or field is under its round spot (33 hit-test points). Otherwise it waits for the next pause where the spot is free. Its spot is measured once per window size, so the page is not changed just to measure it (Google Translate restarts on page changes). `topSpotFree()` next to `paintTop()`. | cmp-back-to-top-card-390.jpg |
| 4 | Map > Layers ("Map style" sheet) | phones (390 etc.) | all | The bottom tab bar (**Checklist / Map / Sightings / Quiz / More**) on top of the sheet's **Satellite** (half hidden) and **Heatmap** (hidden) | On phones with the tab bar, the sheet now ends on top of the bar (`bottom: var(--sl-bnav-h)`). | cmp-map-layers-sheet-390.jpg |
| 5 | Sightings > My Sightings chips | 360x780 | Portuguese | **Lista de vistos** ran 3 px out of its chip | On phones the chips' words may take two lines inside the chip (`sightings/sj.css`). English still fits on one line and looks the same. The sightings asset version `V` changed from p22a to p24a, so browsers fetch the new CSS. | cmp-pt-360-sightings-chip-and-tab.jpg |
| 6 | Tabs (Camera, Sightings, Quiz states) | 360x780, 768x1024 | German (also Portuguese "Avistamentos" when selected) | The **Christmas Cabin** tab, "Weihnachtshütte", ran 7-9 px out of its tab, up to the next tab | On a translated page only, a tab whose word does not fit gets slightly smaller letters until it fits (minimum 9.5 px). Only if that is still too wide may the word break inside the tab. Small script `#sl-nooverlap-p24`. It writes only when a tab's width or words change, and does nothing in English. | cmp-de-360-cabin-tab.jpg |

**6 overlap/overflow problems found and fixed** (4 in English at every size, 2 with Google Translate). Before/after pictures are in `docs/evidence/no-overlap-p24/`: `before-*`, `after-*`, and side-by-side `cmp-*`.

## Results

English, the full matrix: 31 states x 10 viewports.

- **Run 2** (final audit rules, build before fixes 5-6): 320, 360, 390, 412, 430, 768, 844x390 all passed (60/60 checks each). At 1024x1366 the first 22 checks passed, then the browser crashed (machine load 25-44 from other helpers).
- **Run 3** (final build): 1024x1366, 1366x900, 1920x1080 all passed (180/180).
- **Run 1** (earlier audit rules, on the build with fixes 1-4): all 10 viewports passed except one state that did not open (photo viewer at 1920, a test-script problem that was later fixed).

Portuguese + German with real Google Translate: 11 states (home top, a card row, filters, Map, Map + Latest, Sightings, Quiz, Camera, Settings, species page, country page) x 360x780, 768x1024, 1366x900.

- All 66 states were translated.
- 194 checks passed and 4 failed: problems 5 and 6 above.
- After the fixes, the failing states were run again (pt + de, 360 + 768, Sightings + Camera): 24/24 passed.

English pixel check, before vs after (1366 and 1920, top of the app and Map): the only differences are the falling snow, the cursor decoration and the random "Picked for you" card photos. The header, tabs, filters and Map are pixel-identical. The visible changes happen only where something overlapped: the strip behind the Bookmarks pill, the footer's extra bottom space, the Layers sheet on phones, and long translated labels.

Final build, re-checked: the English audit at 320, 390, 768 and 844x390 (card row, page end, home sweep, Sightings, Map Layers, cookie bar over the list, species sweep) passed 56/56. Portuguese + German at 360 and 768 (home top, filters, Map, Sightings, Quiz, Camera, Settings) passed 84/84.

Regression tests on the final build (run one at a time, port 9691, while other helpers' browsers shared the 4 cores):

| Test | Result |
|---|---|
| home-p23 | 94 passed, 0 failed. Two earlier runs under load 25-44 failed once on "species page + its link back: both kept" (a timing problem); part C then passed 3 times in a row. |
| mobile-p18 | Parts A-E: 218 passed, 0 failed. Part F stops at `waitForSelector('.sl3d-ov .sp3d-bar')` (3D viewer at 844x390, software WebGL). It fails the same way on the build without these changes, so the cause was there before. |
| buttons-p18 | 264 passed, 0 failed |
| filters-hover-p22 | 97 passed, 0 failed |
| neon-p23 | 63 passed, 0 failed |
| lang-fix-p23b | 47 passed, 0 failed |
| lang-cards-p23c | 20 passed, 0 failed |
| map-p23 | 60 passed, 0 failed. An earlier run under heavy load failed once on "H flick up -> collapsed" (a timing problem). |
| photo-p23 | 28 passed, 0 failed. An earlier run crashed in its own `openCard` under load. |
| shell-v698 | ALL PASSED. An earlier run under load failed once with "bottom nav shown=false" at 375. |

## Not fixed / notes

- **German countdown label:** Google translates the Christmas countdown's "HOURS" as "ÖFFNUNGSZEITEN" ("opening hours"), and that word is cut off in its small cell (360 px). It is not a control, so the audit does not fail it. It is a Google mistranslation in the events countdown (`events/countdown.js`, owned by the events helper). Possible fix: mark the unit labels `notranslate` and translate them in code.
- **The achievement toast** ("Achievement earned · First Map") covers the Map toolbar's top row (Places / Near me) for a few seconds when the Map opens for the first time. It has no button, so it is not counted. Left alone, because it is timed and goes away.
- **The strip behind the Bookmarks pill is a small visible change** (a page-coloured band at the top while scrolling the list). It is the only way to keep the pill "always there, same place, same look" (v7.04) and still never on a button. The other options (hide the pill while it covers something, or move it to the bottom bar's More menu) go against what Eduardo asked for in v7.04. Show Eduardo `cmp-bookmarks-pill-*.jpg` before deploying.
- **Back to top** can now be absent at a pause where its spot is over a button. It comes back at the next pause where the spot is free, and always at the end of the page.
- Camera identification and country-page photos were not touched (other helpers own them). The audit only checked the Camera tab's controls and the country page's layout.

## Shared code touched (for merging)

- `snakelist-synced.html`:
  - new `<style id="sl-nooverlap-p24-css">` and `<script id="sl-nooverlap-p24">` right after the `sl-lang-p23` style block;
  - the bookmarks module's `syncButtons()`: the band, plus `bm-band-on` removed on its two early returns;
  - the back-to-top `paintTop()`, plus the new `topKey()` / `topSpotFree()`;
  - the sightings loader `V = "p24a"`.
- `sightings/sj.css`: one rule added after the 360 px rule.
- `tests/no-overlap-p24.js`: new.
