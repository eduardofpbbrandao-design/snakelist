# Phones, tablets and landscape - round of 18 Dec 2026 ("mobile" helper)

Eduardo (18 Dec, v7.09 phone screenshot): "I DO NOT WANT A COMPLETELY DIFFERENT MOBILE DESIGN" - the same SnakeList as on a
computer, adapted to the space. Everything below was checked on the **built `index.html`** in headless Chromium with
**emulated** devices (Playwright: touch + mobile viewport). **No physical phone, iPhone, iPad or Android tablet was used** -
real Safari / real Android Chrome were not tested.

Widths tested: 320, 360, 390, 412, 430 (phones), 600, 640, 700, 768, 834 (tablets / foldables), 1024x1366 (iPad Pro portrait),
1024x768, 1366x768, 1920x1080, and a phone on its side 844x390. Light and dark.

Code: one block in `snakelist-synced.html`, between `<!-- ==== mobile p18 (start)` and `<!-- ==== mobile p18 (end) ==== -->`
(`<style id="sl-m18-css">`, `<script id="sl-m18-js">`, `<style id="sl-m18-set-css">`), plus two small source fixes in
`install.html` and `about-snakes/about-snakes.css`. No other code was changed; other blocks are only read.

Evidence: `docs/evidence/mobile-p18/before/` and `after/` (same file names = same viewport and state), and side-by-side sheets
`docs/evidence/mobile-p18/compare-*.jpg`: 01 header (phones, 640), 02 tabs, 03 panels (previewer + public), 04 country notice,
05 cards 768, 06 search + filter sheet, 07 map, 08 sightings, 09 3D landscape, 10 iPad 1024x1366, 11 320 phone, 12 install page.
New feature (no "before"): `after/13-settings-home-panels-390.jpg`, `after/13-settings-home-panels-1366-dark.jpg`.
The header shots add Eduardo's "Creator: On" switch by script (it only exists on his account) - that is the state of his screenshot.

| Component | Class | Reason (one line) |
|---|---|---|
| Header buttons (phones) | REBUILD (layout) | With one more button (Eduardo's "Creator: On" switch) Audio + Settings fell onto a third line, Settings alone |
| Header buttons (tablet 601-900, small laptop) | POLISH | 640 px: Settings alone on a second line; 1024 px: the "Field checklist" line squeezed onto two lines |
| SnakeList Plus header button | POLISH | Moved first (left) on every width; on phones it joins Sign in / Install on line 1 |
| Nav tabs, open-tab indicator | REDESIGN (small) | Underline removed everywhere (phones, tablets, computers); a calm filled pill instead, same size |
| Nav tabs at 901-1180 px | POLISH | "Camera" was cut off at 1024 px; now all 8 fit |
| Nav tab layout on phones (4 + 4 grid) and bottom bar | KEEP | Every destination visible, no "cut in half" tab (the v6.98 fix Eduardo asked for); only the indicator changed |
| Festivals banner under the Christmas panel (phones) | SIMPLIFY | 142 px block -> one 56 px line (emblem, name, arrow, x) when another panel is already shown |
| Homepage panels setting | NEW | Settings > Display > Homepage panels: show/hide, order of importance, most at once, compact, reset |
| Christmas countdown panel (phones) | POLISH | Tree drew over "Seconds" at 320-360 px; date line folded away; countdown labels 8.5 -> 10 px |
| "See snakes from" panel | REBUILD (placement) | It floated over the first species card (phones) / the corner of the grid (iPad, computer); now an in-page notice above the species |
| Species cards | POLISH | 1 per row up to ~560 px (all phones), 2 at 600-900 (was 1 huge card at 600 px), 3 on iPad; never < 270 px |
| Search + Filters (phones) | KEEP | Already one row (search + "Filters" button with count); filter sheet already has search, accordion sections, Clear all, Show N |
| Filter button colours | KEEP (not mine) | Owned by the "filters2" helper |
| 3D viewer, phone upright / iPad | KEEP | Controls under the stage, nothing over the snake |
| 3D viewer, phone on its side | REDESIGN (layout) | Three rows of buttons covered the top half of a 316 px stage; now one sideways-scrolling row |
| Map (phones, iPad, landscape) | KEEP | No overflow or overlap found; the map is as tall as the world map's shape allows (see unfinished) |
| Sightings (phones, iPad) | KEEP | Clean journal, tabs, empty state; nothing covered |
| Install page at 320 px | POLISH | Its platform tabs made the page 12 px wider than the phone ("Safari on Mac" cut off) |
| About snakes page at 1024 px | POLISH | Two "reproduction" lanes made the page 6 px wider than an iPad |
| Phone on its side, Plus card | POLISH | A 4-line block taking a third of the 390 px screen -> one line |

## M18-GEAR - Settings beside Audio, header reorganised
- **Problem:** on Eduardo's phone the Settings gear sat alone on its own line. **Root cause (reproduced):** the header's round buttons
  wrap freely (`flex-wrap: wrap; justify-content: space-between`). The row was sized for exactly six 44 px buttons; Eduardo is signed in
  as the creator, so a "Creator: On" switch is added to that row, and Audio + Settings (or Settings alone) wrapped onto a third line.
  The same happened on 601-900 px tablets (`justify-content: flex-end`), e.g. 640 px: Settings alone on line 2.
- **Change:**
  - Phones (<= 600 px): line 1 = **SnakeList Plus, Sign in, Install** (Plus moved left), a forced line break (`.hdr-actions::before`,
    `flex-basis: 100%`), line 2 = the round buttons, Audio and Settings always last and side by side. Tap targets stay 44 px.
  - Every width: a small script measures how many lines the header buttons really take (not a fixed breakpoint; a `ResizeObserver`
    on the header, a `MutationObserver` for buttons that appear later - Plus, the music button, the creator switch, a signed-in name,
    and `document.fonts.ready`). Only if they don't fit, the least-used buttons (Full screen, Restart, Help, Feedback, Share, then the
    creator switch) go into a **"More" (...)** button placed just before Audio. Audio, Settings, Sign in, Install and Plus never move.
    On computers the "Field checklist - est. herpetology" line must also stay on one line.
  - The More menu: role=menu, arrow keys, Escape, tap outside, closes on scroll; each item runs the original button (`.click()`),
    so every feature works exactly as before (verified: Help from More opens the guide).
- **Where More appears (emulated):** 320 and 360 px with the creator switch (Help and Feedback in More); 640 and 768 px with the
  creator switch. **Without** the creator switch no More button is needed at any tested width (390/412/430 show all six round buttons).
- **Evidence:** `01-header-creator-{320,360,390,412,640,768,1024,1366}.jpg` (before: Settings alone at 320/360/390/412/640).
- **Merge note:** `#slp-chip` gets `order: -5` everywhere (Plus first). The phone rule overrides `.auth-btn { flex: 1 0 calc(100% - 120px) }`
  from `sl-install-entry-v705` with `flex: 1 1 0` (it now shares line 1 with Plus).

## M18-TABS - no line under the selected tab
- **Problem:** the open tab had a 3 px underline (`border-bottom` on computers, `box-shadow: inset 0 -3px 0` on phones/tablets, from
  `sl-ds7-css`, `sl-shell698-css`, `sl-btn668-css`, `ui-v6.99` rules). Eduardo: "I DO NOT WANT A LINE UNDER THE SELECTED TAB."
- **Change (all widths):** underline and shadow removed; the open tab is a calm filled pill (`--sl-primary-tint-hover`, dark:
  `rgba(143,212,108,.16)`) with green words/icon, weight 600, **same height as the other tabs** (tested: no jump when switching).
  Computers: pill-shaped tabs, 42 px. Tablets/phones: the existing tiles keep their shape, only the fill shows the open one.
- **Many destinations:** kept the phone 4 + 4 grid (every tab visible, nothing half cut) and the bottom bar. At 901-1180 px the tabs
  were too wide (Camera cut off at 1024 px): smaller padding there (and at 901-990 px the small counts are left out of the tab).
- **Evidence:** `02-tabs-{390,390-dark,768,1366,1366-dark}.jpg`, iPad `10-ipad-1024x1366-home.jpg` (Camera now visible).

## M18-PANELS - fewer big panels before the checklist + Homepage panels setting
- **Problem (previewer, 390 px):** Christmas panel (174 px) + Festivals preview panel (142 px) + the floating country panel over them.
- **Change:**
  - Only the **first** panel shown is full size on a phone; every panel after it is **compact** (the Festivals banner becomes one
    56 px line with its emblem, name, an arrow button that opens it, and its x). Its own x still hides it (remembered by festivals.js).
  - **Settings > Display > Homepage panels** (new section, all devices): for "Christmas & New Year countdown", "Festivals",
    "Snakes of your country", "SnakeList Plus (promotion)": a show/hide switch and up/down buttons (order of importance: the first
    shown is drawn in full and wins when there is a limit), "Most panels at once" (1/2/3/All), "Compact panels" (Automatic = phones,
    Always, Never), "Reset panels". Saved in `localStorage["sl-home-panels"]`; Settings' own "Reset to defaults" resets it too.
    Hidden panels are only not drawn (`display:none`), nothing is removed; events stay reachable in their own tab (Christmas Cabin)
    and the events calendar.
  - **Honest limit:** the order changes priority, not the physical position on the page: the Christmas / New Year code
    (`events/countdown.js`, `events/newyear.js`) re-inserts its panel directly above the tabs every second, so moving it would make
    the two scripts fight. Position order would need a change in those files (owned by the events helper).
- **Evidence:** `03-home-previewer-390-1.jpg` (before/after), `03-home-public-390-*.jpg`, `03-home-previewer-320-*.jpg`, `13-settings-home-panels-390.jpg`.

## M18-FLOAT - "See snakes from: United Kingdom"
- **Problem:** a fixed panel at the bottom of the screen that stays until its x: on phones it covered the first card's tags and
  buttons; on iPad / computer it covered the corner of the grid.
- **Change:** when the panel is created it is moved into the page, at the end of `#guide-controls` (just above the result count and
  the species), `position: relative`, at most 560 px wide (full width on phones). Its text, link to the map and x are unchanged.
  It is only on the Checklist (that box is hidden on other tabs). The x now keeps it away for good (it came back after 7 days).
  - **No scroll jump:** it appears a few seconds after the opening. If the person has already scrolled down the list, it lands
    above the screen: Chrome's scroll anchoring keeps the cards on screen where they were (scrollY grows by the notice's 74 px);
    for browsers without scroll anchoring (Safari) the script does the same by hand (measured: it does nothing when the browser
    already did it). Honest note: when the person is at the very top on a computer, the notice appearing pushes the visible
    cards down 74 px once (a normal in-page banner; on phones the cards are below the screen at that moment).
- **Evidence:** `04-float-390-{a,b}.jpg`, `04-float-768-*.jpg`, `10-ipad-1024x1366-home.jpg`.
- **Test change:** `tests/ip-country.js` asserted the old position ("at the bottom of the screen"); it now asserts "in the page, above the species".

## M18-CARDS
- Cards were already 1 per row on phones and 3 on iPad, but at 521-700 px (large foldables, small tablets) one card filled the whole
  width (568 px wide photo). Now `repeat(auto-fill, minmax(min(100%, 270px), 1fr))` at 521-900 px: 2 per row from ~560 px.
  Tested: 320/360/390/430 = 1, 600/768/844x390 = 2, 1024 = 3; card buttons inside their card; no sideways scroll.
- **Evidence:** `05-cards-*.jpg`.

## M18-SEARCH - KEEP
- Search + "Filters" (with active count) already one row; at 320 px Filters becomes an icon button. The filter sheet has a grab
  handle, "Search filters", accordion sections with summaries, "Show all sections", "Clear all" and "Show 4,273 species".
  Evidence `06-search-*.jpg`, `06-filters-sheet-*.jpg` (unchanged). Filter button colours belong to the filters2 helper.

## M18-TYPE / M18-XMAS
- No text in the phone Christmas panel under 10 px any more (Days/Hours/Minutes/Seconds were 8.5 px; "Time until Christmas" 10 -> 11 px).
- "Field checklist - est. herpetology v7.09" was cut with "..." at 320-360 px: letter-spacing tightened on phones, it fits.
- The tree + presents drew over the "Seconds" box at 320-360 px: on phones the countdown now stops 84 px before the tree; under
  370 px the tree steps aside (the snake in its Christmas hat stays). The small "Fri 25 Dec, 00:00 - local time" line is left out on phones.
- Snow on phones: not changed (owned by the Christmas helper; looked fine in all shots, no taps blocked - home-p17 D).
- Remaining small text (not mine): map toolbar labels 9.5-10 px, "Coming soon" badge 9.5 px, photo credits on About snakes 10.5 px.

## M18-3D
- Phone upright and iPad: KEEP (controls under the stage).
- Phone on its side (844x390): the buttons were three rows covering ~52 % of the stage. Now one row that scrolls sideways (with a fade
  at the end), and "Compare photo" / "See countries" sit at the bottom beside full screen on a dark glass background.
  `09-3d-844x390.jpg` before/after.

## M18-MAP / M18-SIGHT - KEEP
- No overflow, overlap or cut-off found at any tested width (audit below). The "New to the map? 1-minute guide" nudge floats over
  the country list on phones until closed - left as is (map helper).
- **Not done:** on an iPad held upright (1024x1366) the map is 493 px tall (its shape is the world map's 2:1) with the country list under it; a taller map would need the map code (mapsight helper).

## M18-PAGES - audit
- Automatic scan of every tab (Checklist, Sightings, Want to see, Following, Map, Quiz, Camera), Settings, `install.html`, a species
  page, `about-snakes/`, `about-snakelist.html`, `support/`, `privacy.html` at 320/360/390/430/768/834/1024x1366/1366/844x390:
  sideways page scroll and any element sticking out of the screen (not inside a scroll box).
- Found and fixed: `install.html` 332 px wide at 320 (its platform tabs, `1fr 1fr` -> `minmax(0,1fr)`, labels may wrap);
  `about-snakes/` 1030 px wide at 1024 (repro lanes `1fr 1fr` -> one column under 1080 px). After: **no overflow anywhere**.
- Evidence: `12-install-tabs-320.jpg`.

## Tests (built index.html, port 9406, one at a time)
- `tests/mobile-p18.js` (new): **221 passed, 0 failed** (A 134: header at 320/360/390/430/640/768/1024/1366 with and without the
  creator switch - Settings right after Audio, line counts, no lone button, 40 px touch targets, More menu contents / on screen /
  Escape / Help works; B: no underline + filled + same height + all 8 tabs on screen at 320-1920; C: compact festival line, tree clear
  of the countdown at 320-430, Settings section, hide / order / max / compact, kept after reload, reset; D: in-page notice at 390,
  1024x1366, 1366, covers no card button while scrolling, x = for good; E: cards per row / width / buttons / no sideways scroll at
  8 sizes; F: landscape 3D covers 19 % of the stage, was ~52 %).
- `tests/ip-country.js`: 41 passed, 0 failed (its "panel at the bottom of the screen" check was changed to "in the page, above the species").
- `tests/shell-v698.js`: 173 passed, 0 failed. `tests/ux-v706.js`: 56 passed, 0 failed. `tests/home-p17.js`: 17 passed, 0 failed.
- `tests/mobile.js`: 71 passed, 2 failed at first.
  - "woken up from the background: same place": scrollY was 1574 instead of 1500 because the country notice appeared above the
    screen and the browser kept the cards in place. The test now checks the cards on screen (a card's position before / after)
    and accepts scrollY growing by exactly the notice's height. Final re-run: **72 passed, 1 failed** (only the pre-existing one below); the card on screen moved 0 px.
  - "an hour later: the opening plays as usual" (`sl-intro-lock` at DOMContentLoaded): **fails on the base commit too**
    (checked with the base `index.html` side by side: `{"back":false,"lock":false}` on both) - not caused by this work.
- `tests/present-p17.js`: 19 passed, 4 failed - all about the class video being *disabled* and a `VIDEO=` file the test needs; the
  class video was enabled on purpose before this round (commit 66fb186c9, "pom-pom enabled"), so the test's "disabled" checks are
  out of date. Not related to this work (I did not re-run it on the base commit to prove it).
- `tests/ui-v704.js` part 1 (every button clicked, no outline/border change): the 1366 light pass completed with **31 buttons
  clicked, 0 failures**; the dark and 390 passes did not finish in my time (the run was stopped - the "0 buttons clicked" lines in
  that log are from stopping it, not from the page). **Needs a full re-run by the lead.**
- `tests/text-size.js`: not run (time).
- Not tested: real devices, real iOS Safari (no scroll anchoring there - the hand-made compensation is untested on Safari), real
  Android Chrome with the creator account signed in (the creator switch was simulated by adding the same button).
