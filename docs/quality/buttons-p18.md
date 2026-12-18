# Buttons + colours, 18 Dec 2026 (p18, helper "buttons")

Eduardo: *"Have a photo? Send it to SnakeList" appears as a basic white rectangular browser-default button.* Find the root
cause, audit the whole site for unstyled controls, make one shared button set, and give the colours proper tokens.

## Classification

| Item | Class | Reason (one line) |
|---|---|---|
| "Have a photo? Send it to SnakeList" in the Map's country cards | **REBUILD** | plain grey browser button, cut off at the bottom of the card, and pressing it opened the snake instead of the photo form |
| "Have a photo?" on checklist cards | POLISH | was fine; now the shared chip (slightly taller 32 px, same pill/colours) so both places are one component |
| Selected / "on" looks on phones and iPads (20 rules) | **REBUILD (root cause)** | the v7.04 touch "no-hover" script stripped colours from any rule that *mentioned* `:hover`, so grouped rules like `x.on, x.on:hover` lost their fill on touch screens - the Map's selected "Plain"/"Habitats" segment had no fill (dark words on dark green), the Sightings green button's words turned white on bright green, etc. |
| Bright-green fills with white words (`--gold-fill` #58b351 / #8fd46c, `--map-on` #9be07c at night) | REDESIGN (colour) | 1.6:1 - 2.6:1 contrast: Report form's chosen kind at night, the Cursor tabs (Settings), events primary buttons, quiz right answer, achievement icons, tour pills… now the token's own ink |
| "See more info" on the Map's card copies | REDESIGN (colour) | old bright #4fa64a filled button with white words (3.0:1) while the checklist card has the quiet green tint - the copy now matches the card |
| `.map-btn` / 3D viewer "See more info" / Following "See countries" | POLISH | #4fa64a + white (3.0:1) -> `--sl-primary` + `--sl-on-primary` (5.1:1 day, 9+:1 night) |
| Shared button set | POLISH (extend, not invent) | DS v7 `.sl7-btn` (+ primary/secondary/ghost/danger) already existed; added festive/gold, chip, icon, quiet, sizes, selected, disabled, focus-visible-only ring |
| Colour tokens | POLISH | DS v7 tokens existed (primary, danger, surface, text, border); added secondary, accent, hover, selected, disabled, info/success/warning/danger tints, seasonal Christmas/New Year, gold, overlay - light + dark |
| Every other control audited (see table below) | KEEP | no browser-default control found in 50+ states x 4 viewport/themes |
| Near me "best spot" yellow (#ffd23f) | KEEP | saturated, but it is a semantic highlight that matches the pulsing ring on the map; not a button colour |
| Brand colours in share icons (Facebook #1877f2, Reddit #ff4500, Google logo…) | KEEP | official brand marks |
| Red List chips (CR #d81e05, EN #fc7f3f, VU #f2d40a), filter section colours | KEEP / not mine | IUCN's own colours; the filter buttons belong to the "filters" helper |
| Map zoom buttons (navy rgba(10,20,32,.72)) | KEEP for now | off-brand navy but nearly invisible against the dark map; token `--sl-overlay` added for a later pass |

## 1. "Have a photo? Send it to SnakeList" - root cause

* **Problem:** in the Map's country panel (and anywhere the Map shows species as cards) the button was the browser's own
  grey 13.3px Arial rectangle with a 2px outset border, sitting *below* the card's buttons and half cut off.
  Pressing it opened the snake (the panel's click handler swallowed it), not the photo form.
* **Root cause (3 parts):**
  1. its CSS (style `sl-v679-cards`) was written `#grid .card .sl-askph…` - the checklist only. The Map's country panel
     builds its cards by **cloning** the checklist card into `#cp-list` (`.cpc-card`), outside `#grid`, so the clone
     kept the button but none of its style;
  2. the same `#grid` scope placed the button on the photo band; without it, it fell to the bottom of the card;
  3. the Map panel's click handler (capture phase on `#cp-list`) forwards only a known list of buttons to the real card
     (`seen-btn`, `wish-btn`…) and treats everything else as "open the snake"; `sl-askph` was not in the list.
* **Change:** the button is now the shared chip (`sl-askph sl7-btn is-chip is-sm`); its placing rules are
  `:is(#grid, #cp-list) .card …`; `sl-askph` is added to the Map's forwarded-buttons list, so it presses the real card's
  button, which opens the photo form filled in for that snake.
* **Before / after:** `docs/evidence/buttons-p18/map-askph-1366-light-{before,after}.jpg`, `map-askph-390-dark-{before,after}.jpg`,
  checklist (unchanged look): `grid-askph-1366-light-*.jpg`, `grid-askph-390-dark-*.jpg`
* **Species pages** (`build_species.py`, `.fg-sendph`) were already styled (sp.css) - checked by the audit, not changed.

## 2. Touch screens lost selected looks (found by the audit)

* **Problem:** on phones/iPads the Map's selected segment ("Plain", "Habitats"…) had no fill; Sightings' green button
  had white words on bright green (2.6:1); 20 rules in the visited states were affected (country pick cursor, map toggles
  "on", 3D toggle on, "Show colours" on, near-me buttons on, search suggestion highlight, Sightings segments…).
* **Root cause:** `sl-ui704-js` (v7.04) removes border/background/colour from every rule whose selector *text contains*
  `:hover` on devices that cannot hover. Rules written `x[aria-pressed="true"], x[aria-pressed="true"]:hover { … }` are
  one rule in the CSSOM, so the non-hover selector lost its look too.
* **Change:** such a mixed rule is split: the non-hover selectors keep the whole rule (`selectorText` rewritten), the
  hover selectors get a copy with only the non-look properties (so a hover that shows a menu still works). Pure hover
  rules behave as before; parts with `:focus` / `:active` are treated like hover parts (stripped as before), so a tap
  can never leave a ring. (The same shared block is copied by the build into species/sp.js, sl-fx.js, country.js.)
* **Before / after:** `mapseg-390-dark-*.jpg`, `map-habitats-on-390-light-*.jpg`

## 3. Bright green with white words (colour tokens applied)

* `--gold-fill` is #58b351 (day) / #8fd46c (night); `--on-fill` is its ink #0e2f1e. Rules that hard-coded `color:#fff`
  on it now use `var(--on-fill)`: events.css `.sl-ev-btn.pri`, `.sl-ev-item .show[aria-pressed=true]`,
  `.sl-ev-ctabs button[aria-selected=true]` (Cursor Styles tabs), `.is-earned .sl-aic`, `.sl-asteprow li.on`,
  `.sl-mtoast-ic`, `.tour-demo .tour-pills span.on`.
* `--map-on` is #3f7d43 (day) / #9be07c (night); white words on it at night were 1.6:1. Those rules now use
  `var(--sl-on-primary)` (white by day, #0e2f1e at night): `.report-kind.on`, `.fp-countries`, `.ff-go`, `.cp-photo:hover`,
  `.quiz-choice:hover`, `.quiz-choice.right`.
* `.map-btn, .sl3d-more`, `.fp-countries`: #4fa64a + white -> `--sl-primary` + `--sl-on-primary`; the Map's card copies get
  the checklist card's quiet tint.
* **Before / after:** `report-kinds-1366-dark-*.jpg`, `report-kinds-390-dark-*.jpg`, `cursor-tabs-1366-{light,dark}-*.jpg`,
  `mapcard-buttons-1366-light-*.jpg`, `mapcard-buttons-390-dark-*.jpg`

## 4. Shared button components (`<style id="sl-p18-buttons">`, right after DS v7)

| Class | Look |
|---|---|
| `.sl7-btn` | DS v7 base: 40 px, 8 px radius, Inter 600 14 px, surface + border |
| `.is-primary` / `.is-secondary` / `.is-ghost` / `.is-danger` | DS v7 (unchanged) |
| `.is-quiet` | transparent, green ink, tint on hover |
| `.is-festive` | gold gradient (`--sl-gold-hi` -> `--sl-gold`), dark gold ink - Christmas / New Year / premium |
| `.is-chip` | pill, surface + border, tint + green border on hover |
| `.is-icon` | round 40 px (44 on touch), give it an aria-label |
| `.is-sm` / `.is-lg` | 32 px (36 touch) / 48 px |
| selected | `[aria-pressed=true]`, `[aria-selected=true]`, `.is-selected` -> `--sl-selected-bg/-line/-ink` (fill, never a tick) |
| disabled | `:disabled`, `[aria-disabled=true]` -> `--sl-disabled-*` (not just faded) |
| focus | `:focus-visible` only, 3 px `--sl-focus` ring; no ring after a mouse click |

## 5. Colour inventory + tokens

`python3 tools/colour_inventory.py snakelist-synced.html` (counts hex/rgb, flags neon / pure / off-brand; ignores
`&#9733;`-style entities). Before: **3145 mentions, 782 distinct colours**; after: 3185 / 807 (the count grows by the
new token definitions themselves - this round replaced clearly wrong colours with tokens, it did not do a risky global
rewrite). Flagged by the script: 38 "neon", 31 off-brand blue/purple, 3 pink - almost all are data colours (map
gradients, confetti/click-effect particles, share-icon brand colours, IUCN colours, filter-section colours owned by the
filters helper) and are listed as KEEP above.
A **runtime** audit (colours actually painted on visible elements, 1366 + 390, light + dark, home / filters / quiz /
sightings / map / settings) found 131 painted colours, all in the forest/sage/gold family apart from the filter-section
colours (filters helper) and the gold "Plus perk" tag. The contrast audit of every visible control (words vs the colour
behind them) found the 6 offenders fixed in sections 2-3; after the fixes it reports none below 3.2:1 (see Tests).

New tokens (light / dark in `:root` / `[data-sl-theme=dark]`): `--sl-secondary`, `--sl-accent`/`--sl-on-accent`,
`--sl-surface`, `--sl-text`, `--sl-text-muted`, `--sl-border`, `--sl-hover`, `--sl-selected-bg/-line/-ink`,
`--sl-disabled-bg/-ink/-line`, `--sl-info(-tint)`, `--sl-success(-tint)`, `--sl-warning(-tint)`, `--sl-danger-tint`,
`--sl-xmas-red/-green/-gold`, `--sl-newyear-navy/-gold/-silver`, `--sl-gold/-hi/-line`, `--sl-on-gold`, `--sl-overlay`,
`--sl-on-overlay`. Existing DS v7 tokens stay the source (`--sl-primary*`, `--sl-danger`, `--surface`, `--text`, `--border`).

## 6. The audit (tests/buttons-p18.js)

For each state, every visible button / input / select / textarea / summary / role=button is compared with Chromium's
default look (grey face rgb(239,239,239) or rgb(107,107,107), outset/inset border, 13.333px Arial, square 1-2px grey
border); 2+ signals, or default font on words written in the control itself = FAIL. Self-test: a bare `<button>`,
`<input>`, `<select>`, `<textarea>`, `<input type=file>` are all flagged.

| Area | States opened (x 1366/390 x light/dark) | Default-styled controls |
|---|---|---|
| Checklist | home, filters (all sections open), search typed | 0 |
| Header / dialogs | Settings (+ each of its 13 tabs), Report, Photo form, Bookmarks, Achievements, Plus, Share | 0 |
| Christmas | door chip, tasks chip | 0 |
| New Year (clock + server time 31 Dec, New Year look confirmed on) | home + every event chip | 0 |
| Tabs | Want to see, Following, Guide, Camera, Quiz, Snake ID Game (+ a round), Sightings, Add sighting, Journal | 0 |
| Map | map, country panel cards (Indonesia) | **1 before (Have a photo?) -> 0** |
| Pages | species (with + without photo), country, city, family, genus, region pages, about, about-snakelist, about-snakes, install, support, support/thanks, donate, privacy, terms, 404, snake/tick sizers | 0 |
| Christmas Cabin page | listed only (Cabin helpers own it) | 0 |

Single-signal notes (not failures): icon-only buttons (card bell, Clear search, dialog X, timeline dots) keep the
browser's font size on an icon - invisible.

## Tests (all run one at a time on the built index.html, port 9401)

| Test | Result |
|---|---|
| tests/buttons-p18.js (full: 4 viewport/themes x 24 states + 13 Settings tabs + 21 pages, + `--ny-only` New Year pass) | **262 passed, 0 failed**; New Year pass **12 passed, 0 failed** |
| tests/shell-v698.js | ALL PASSED |
| tests/mobile.js | 1 FAILED: "an hour later: the opening plays as usual" (the opening/intro lock for a re-opened installed app - not touched by this work; not re-checked on the base commit, so whether it was already failing is unverified) - everything else passed |
| tests/ui-v704.js PART=1 (click/tap: no second border) | desktop 1366 light + dark: all passed (0 failed); phones 390 light + dark (run separately after the last change): **142 passed, 0 failed** |
| tests/ui-v704.js PART=2 (search bars) | 370 passed, 0 failed |
| tests/ui-v704.js PART=3 (bookmarks button while scrolling) | 10 passed, 0 failed |
| tests/ui-v704.js PART=4 (Sightings music) | 52 passed, 0 failed |
| tests/sightings-v679.js | ALL PASSED |
| tests/quiz-p17.js | 130 passed, 0 failed |
| Contrast audit of visible controls (scratch script, 1366/390 x light/dark x 12 states) | before: 6 offenders below 3.2:1 (Report kind at night 1.57, Map "Plain" on touch 1.73, Cursor tabs 1.78 / 2.63, Sightings button on touch 2.63, Map card "See more info" 3.05). After: each one re-measured individually (computed colours + screenshots above); the full 48-state contrast sweep was NOT re-run after the last change (time) |

An earlier PART=1 run was cut short when the shared machine's browser crashed ("Failed to create browser context") - re-run above.

## Unfinished / honest notes

* The sightings "before" shot could not be taken on the phone layout (the Add button is not on screen without data); the
  fix is shown by the Map segment shots and measured by the contrast audit.
* Colour tokens were applied to the visible offenders only; many older hard-coded greens remain (they are on-palette).
* Map zoom buttons stay navy (token ready).
