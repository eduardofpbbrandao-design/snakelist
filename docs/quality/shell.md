# App shell on phones: filters sheet, filter colours, navigation, map toolbar (v698 shell)

Area: `shell`. Everything new is in one block in `snakelist-synced.html`, between
`<!-- ==== v698 shell (start) ... -->` and `<!-- ==== v698 shell (end) ==== -->`, which holds
`<style id="sl-shell698-css">` and `<script id="sl-shell698-js">`. It sits just before `<script id="sl-g-js">`.
No filtering code was changed. The filter controls are moved into a new panel, with their ids and handlers unchanged.

Evidence: `docs/evidence/shell-v698/before/` and `after/`. Each folder has 11 states at 7 widths:
`home`, `nav`, `filters`, `filters2` (Venomous + Black picked, Characteristics open), `map`, `species`, `view3d`,
`quiz`, `camera`, `achievements`, `settings`, at widths `-320/-360/-375/-390/-430/-768/-1366`. Each folder also has a `report.json` with scrollWidth per shot.
The side-by-side contact sheets are `contact-phone-320.jpg`, `contact-phone-390.jpg`, `contact-tablet-768.jpg` and `contact-desktop-1366.jpg`.
All shots are of the built `index.html`. `snakelist-synced.html` has no viewport meta, so a phone renders it at 980 px wide.

## 1. Filters: a "Filters" button and a bottom sheet (phones and tablets ≤ 900 px)
- **Problem:** on phones the filter sections opened as a long wall of controls in the middle of the checklist.
- **Root cause:** the desktop row of `<details class="fsec">` sections was also used on phones. An open section became a full-width panel inside the page.
- **Change:**
  - `#fbar` (the active-filter pills) and `#fsecs` move into a new `#sl-fsheet` panel. They are the same nodes, not copies.
    - On a computer (> 900 px) the panel is `display: contents`, so the desktop page looks and works as before.
    - At ≤ 900 px (`html.sl-fs-mode`) the panel is a bottom sheet.
  - The sheet has:
    - a grab handle,
    - a title with the active-filter count,
    - a close (X) button,
    - "Search filters" (it hides chips that don't match, opens the sections that do and hides sections with no match),
    - the sections as an accordion of 54 px rows,
    - a footer with "Clear all" (runs the existing `#fbar-reset`) and "Show N species" (the live `#result-count` number; it closes the sheet).
  - Ways to close the sheet: X, a tap on the scrim, Esc, dragging the grab handle or title down more than 90 px, or the phone's Back button.
    - While the sheet is open it is a direct child of `.sl-root`, so the existing layers code (`SL_LAYERS`) makes the page behind it inert and Back closes it.
    - On close it moves back to its place.
  - `#sl-fbtn` "Filters" sits beside the search box and shows an emerald badge with the number of active filters (the number of `.fbar-pill`).
  - When a section header is clicked while the sheet is closed, the sheet opens. Tests and links that open a section still work.
  - `window.SL_FSHEET = { open, close, isOpen }`.
- **Counts unchanged:** the same 7 filter combinations were run on the original page (`zz-orig-index.html`, a copy of the original `index.html`) and on the new one, with identical results:
  - base 4273
  - Venomous 1428
  - Dangerous to people (was "Harmful") 888
  - Non-venomous + Common 343
  - Extinct 175
  - Viper + Asia 173
  - Constrictor + Rare 135
  - search "python" 50

  Original: 390 and 1366 px. New: all 7 widths.

## 2. Filter colours
- **Problem:** rainbow chips. Every filter button had its own colour (G23, HS3): red Venomous, blue Non-constrictor, purple Rare, a red/yellow/green colour fill on each colour characteristic, and so on.
- **Change** (all screen sizes):
  - Neutral chips: surface background, border colour, normal text, counts in muted text.
  - Picked chips are emerald (`--sl-emerald` #047857 light, #34d399 dark) and keep the existing ✓ tick.
  - Colour is used only where it means something: a small dot with the IUCN colour on Conservation status chips, and the colour itself on colour characteristics (Black, Green, Red...).
  - A chip whose count is 0 here and now is dimmed (`.sl-chip-zero`). It still works.
  - Picked place chips, active-filter pills and the section "N selected" counts are emerald too.
  - Photo filter buttons (types, continents, families, habitats) are untouched.
- **How it wins over HS3:** HS3 uses `:not(#sl-zz):not(#sl-zy)`; this block adds one more `:not(#id)`. The dot rule needs a fourth `:not(#sl-zw)` because an `:is()` of attributes only weighs less than `:is(#ids)`. The older G23/HS3 rules are left in the file.
- **Wording:** the "Harmful" filter is now **"Dangerous to people"**. The filter is defined by `#harm-data` and `harmOf()`: venomous elapids and vipers by family, the listed dangerous genera, and the giant constrictors. Because constrictors are included, "medically significant venom" would be wrong. Renamed in the chip, the chip counts, the Map filter labels (`EXTRA_LABEL`), the checklist summary (`CK_FLAGS`, where "Harmless" became "Low risk" to match the chip) and the species facts "Harm" row (two places). The filter logic is unchanged.
- **"?" help:** in each section, the long `.place-note` explanations (Location, Characteristics length note, Conservation source) are behind a small "?" button (`.sl-fhelp`, aria-expanded).
  - Status messages stay visible: `.nf-hint` and `.nf-cons-state`.
  - The New species / photo note (`.nf-help`) also stays visible. Eduardo asked for visible help there, and `tests/new-filters.js` checks it.

## 3. Navigation on phones
- **Problem:** the only way to change section was the 8-tab grid near the top of the page. From far down the checklist you had to scroll all the way back up.
- **Change:** a fixed bottom bar at ≤ 600 px: Checklist / Map / Sightings / Quiz / More.
  - **More** opens a small sheet: Want to see, Following, Camera, Christmas Cabin (only if `#tab-cabin` exists), Achievements and Settings.
  - The buttons click the existing tab buttons, so each tab's own logic and Back history are unchanged. After a tap the page scrolls to the tabs.
  - The active item follows `.tab-btn.active` (`aria-current="page"`).
  - The bar is hidden during the opening/photo (`sl-prompt-hold`), dialogs, the 3D viewer, the full-screen map, the species info view, the filters sheet and while the keyboard is up.
  - These move above the bar: back-to-top, toasts, nudges (including the country nudge `#sl-ipc`), the ck-bar and the guide offer.
  - The in-page tab grid is kept.
- **Tablets 601-900 px:** all tabs now fit in one row, icon over name. Before, the tab bar scrolled sideways with "Following" cut in half. The header's buttons now wrap. Before, the page was 800 px wide at 768 (sideways scroll); it is now 768.
- **Guide offer:** the one-time "New to the map? ..." offer used to be squeezed to one word per line on phones (`left: 50%` shrink-to-fit). It now gets `width: max-content`, still capped at 100vw − 32 px.

## 4. Map toolbar
- **Desktop:** it was already one row, 53 px tall at 1366 (v6.68 design), and is unchanged.
- **Phones:** a new fold button `#sl-mx-fold` sits at the end of the Plain / Heatmap / Habitats / Sightings row.
  - It hides the row of tools: Filters, Places, Near me, Bookmarks, Layers, 3D, Full screen. Folded, the bar is 53 px tall.
  - The choice is remembered in `localStorage["sl-mx-folded"]`. The default is unfolded.
  - If a tool is on while the row is folded, the fold button shows a dot.
  - On bars ≤ 380 px wide, the small icons of the four choices are hidden so the four still fit on one line.
  - The Sightings button (`#sg-toggle`) stays where it is and its handler is unchanged.
- **Tablet 768:** still two rows (95 px).

## 5. Design system
The tokens build on SL DESIGN SYSTEM v7 (`#sl-ds7-css`):
- `--sl-emerald*` and `--sl-sheet-bg` / `--sl-sheet-r` / `--sl-bnav-h`, with light and dark values.
- `.sl-sh-btn` with `.is-primary` / `.is-secondary` / `.is-ghost` (44 px) and `.sl-sh-icon` (44 px round).
- The sheet styles are shared by the filters sheet and the More sheet.
- No other pages were restyled.

## Tests
- **New functional test**, at 320, 360, 375, 390, 430, 768 and 1366 (scratch script). It checks:
  - no horizontal overflow (checklist, sheet open, map),
  - the sheet opens on screen,
  - tap targets in the sheet are ≥ 40 px (chips 40, rows 54, buttons 44),
  - the badge count and "Show N",
  - "desert" search,
  - closing with Esc, tap outside and X,
  - Clear all,
  - the filters go back in place,
  - bottom nav to Map, More, Settings and Checklist,
  - fold and unfold,
  - no console errors.

  Result: **ALL PASSED**.
- **Existing tests** (run against the built `index.html`). "Baseline" means the original page served from a copy of the repo with the old `index.html`.
  - `tests/map-v668-toolbar.js`: 45 pass / 0 fail.
  - `tests/text-size.js`: 400 pass / 0 fail.
  - `PAGE=index.html tests/new-filters.js`: 87 pass / 0 fail.
    - The first run failed 1: the New species help was hidden behind "?". That note now stays visible.
  - `tests/mobile.js`: 72 pass / 1 fail. The failure is "an hour later: the opening plays as usual". The baseline has the same failure (72/1), so it is outside this change (the opening lock).
  - `tests/a11y-perf.js`: 47 pass / 1 fail. The failure is "phone, first visit: during the opening only the opening is in the accessibility tree (2145 nodes)".
    - The baseline is worse: 45 pass / 3 fail. It fails the same check on phone (2238 nodes) and on computer (2198), plus a long-task check.
    - So this failure is not caused by the shell.
- **Dark theme:** `after/dark-filters-390.jpg` and `after/dark-more-390.jpg`. Checked visually.

## Limitations
- At 768 the map toolbar is still two rows.
- The in-page tab grid on phones is kept next to the new bottom bar. It could be dropped later if Eduardo prefers only the bar.
- The filter search matches chip names and section labels. It does not search the full country list: Location has its own country/state/city boxes.
- G23/HS3 (Eduardo, 4 and 8 Dec) asked for every filter button to wear its colour. This brief asks for the opposite (no rainbow). The lead or Eduardo should confirm.
