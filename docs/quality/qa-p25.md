# qa-p25 - site-wide mobile / tablet / desktop QA round (25 Dec 2026)

Owner request: `docs/requests/2026-12-25/10-mobile-map-scroll-and-qa-overhaul.md` (sections 1, 2, 3, 4 except the map sheet, 6, 7, 10, 11, 12, 13, 16, 17, 18 in this helper's scope).
Rows: `D25-QA-01` ... in `SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md`. Test: `tests/qa-p25.js`. Evidence: `docs/evidence/qa-p25/` (`before/` = the live site or the build before the fix, `after/` = this branch).

Status of every fix: **TESTED - NOT DEPLOYED** (worktree branch only; not pushed, not live).

## How the audit was done

- **Live site first** (https://snakelist.com, v7.19), Playwright Chromium through the session proxy, then the same states on this branch.
- **Viewports:** 320x568, 360x780, 390x844, 412x915, 430x932, 844x390 and 915x412 (phones sideways), 768x1024, 1024x1366, 1366x900, 1920x1080. Touch (`hasTouch`, `isMobile`) up to 1024 px, mouse above.
- **Themes:** light and dark (the app's saved choice against the opposite device setting too). **Text size:** the app's Extra Large (130%).
- **Languages:** English, German, French, Arabic (right-to-left) through the **real Google Translate widget**; Portuguese/Spanish runs were attempted but the widget did not always finish within 60 s through the proxy (German and French did).
- **States (app):** opening photo passed, home top / middle / bottom, search "python" + the filter sheet, filters closed with the search kept, the photo viewer (one-photo and several-photo snakes), Explore, Want to see, Following, Quiz (menu, a question, an answer), Camera, Settings. **Static pages:** install, about-snakelist, about, privacy, terms, support, about-snakes, species index, recently described, a category, a family, a genus, a country, a region, a city, a species page (light/dark, 320/390/844x390/768/1024/1366), photo credits, a 404.
- **Automatic checks:** page wider than the screen; elements sticking out of the viewport (not inside a scroller); words running outside their control or clipped without an ellipsis; header controls outside the screen; page errors and console errors; same-site 4xx; the phone's top strip colour. Screens were then looked at by eye (contact sheets) for overlaps the scanner can't judge.
- The existing overlap audit (`tests/no-overlap-p24.js`, 600 checks) already covers control-over-control overlaps across 31 states; it was re-run after the fixes (see the end).

## Problems found

| # | Issue | Device / viewport | Language / theme | Cause | Severity | Status |
|---|---|---|---|---|---|---|
| QA-01 | In every translated language the empty-photo words ("Keine Fotos gefunden", "aucune photo trouvée", Arabic...) were drawn **over every card's photo** | all | any translated language, both themes | D23B-LANG draws CSS words in translation with `html.translated-ltr body .card::before { content: ... }`; that selector outweighed the per-card `.card[data-id=..]::before { content: "" }` that empties the band on a card with a photo | High | FIXED |
| QA-02 | Card buttons cut off: "Mark Se", "Weitere Informationen a", "Marquer comme v", Arabic labels | phones 360-430 (and narrow tablet columns) | de, fr, ar, pt... | D23B-LONGLBL kept the buttons one line (`white-space: nowrap`) and faded/clipped the end | Medium | FIXED (two lines inside the button in translated pages; English unchanged) |
| QA-03 | Photo viewer on a phone held sideways: the figure was taller than the screen (top 6-24 px above it, hints below it); See more info / Explore in 3D / Compare squeezed into 75 px circles of 3-4 lines; with several photos "Compare with another snake" ran **8 px outside its button** (the older open item) | 844x390, 915x412 | all, both | one 240 px column (photo width from `(100vh - 230px) * 1.5`) for photo, zoom, thumbnails, name, three buttons, credit and hint | Medium-High | FIXED (photo left, caption and one-line buttons right) |
| QA-04 | The phone's top strip (`<meta name="theme-color">`) was always dark forest green (#173D2C / #1F5A3A), above a light page | phones (Android Chrome, installed app) | light theme (and dark: a different green from the page) | a fixed colour in every page's head | Medium | FIXED (follows the colour at the top of the page for the theme in use, and theme changes) |
| QA-05 | "3D" on the cards was translated (Arabic: two words) and cut in its 44 px button | phones | ar (any language that translates "3D") | the label was plain text | Low | FIXED (`translate="no"`) |
| QA-06 | Phones' bottom bar labels cut: "Liste de c...", "Observati..." | phones | fr, de, pt... | `white-space: nowrap; text-overflow: ellipsis` | Low-Medium | FIXED (two short lines allowed in translated pages; the bar keeps 60 px; a single word too long for 70 px still ends in "...") |
| QA-07 | Site pages' header links wrap into two rows on phones ("Support" alone on the second row; About snakes: "About  Support") | 320-412 (about-snakes up to 430) | all | `.site-top nav { flex-wrap: wrap }` with five links | Low-Medium | FIXED (one row that scrolls sideways on phones; the current page's link is scrolled into view) |
| QA-08 | Quiz game question bar at 320: "Quiz menu" wraps onto a row of its own | 320-360 | all | Difficulty + question number + score + Filters + Quiz menu don't fit one row | Low | FIXED (the score shares the progress line's row on <= 400 px) |
| QA-09 | Floating "Back to top" button sits over a card's photo in the list | 412x915, 768x1024 (any phone/tablet while scrolling) | all | a floating button centred above the bottom bar | Low | NEEDS OWNER APPROVAL (see below) |
| QA-10 | Floating "Bookmarks" pill + its 72 px strip over the top of the list on a phone held sideways (18% of a 390 px-high screen) | 844x390, 915x412 | all | D25-BOOKMARKS removed it on phones only when the bottom bar is on (<= 600 px wide); sideways phones have no bottom bar | Low-Medium | FIXED for sideways phones (Eduardo's D25-BOOKMARKS rule: integrate when it overlaps; Bookmarks stays in the home chip and the Map toolbar). Tablets/desktop unchanged as decided in D25-BOOKMARKS |
| QA-11 | Species page full-screen photo viewer sideways: the photo is small (210x140 at 844x390) - everything fits, but it wastes the width | 844x390 | all | same stacked layout as the app viewer had | Low | NOT FIXED (species pages' `sp.js`; same two-column fix can be applied next) |
| QA-12 | German countdown unit "HOURS" translated as "ÖFFNUNGSZEITEN" and cut off | phones | de | `events/countdown.js` unit labels are translatable text | Low | NOT FIXED - events helper's file (see "other helpers") ; not on screen today (the New Year countdown starts 26 Dec) |
| QA-13 | Christmas: "MERRY CHRISTMAS FROM SN..." pill cut at 320; Advent / Tasks chips wrap to 2 lines; the Christmas logo decoration (`.xm-sim`) starts 6-10 px left of the screen (no sideways scroll: clipped) | 320-360 | all | seasonal | Low | NOT FIXED - Christmas helper's files |
| QA-14 | Species pages: console errors from the Wikipedia summary request (CORS / 429 Too Many Requests) and a "Permissions policy: unload" warning on genus pages | all | all | Wikipedia rate limit answers without CORS headers; a third-party `unload` handler | Low | NOT FIXED (no visible effect; listed) |
| QA-15 | Install page in dark mode shows the light screenshots in white browser frames | all | dark | only light screenshots exist (`app/screenshots/install/`) | Low | NOT FIXED (needs new dark screenshots; photographs/screenshots are allowed to stay light by the theme rule) |

Checked and **fine** (no change needed): no sideways scrolling anywhere (app home/list/filters/viewer, species, country, region, city, family, genus, category, install, about pages, support, 404) at 320-1920 px; the app header at 320 (two tidy rows, nothing outside); Settings, Quiz, Camera, Want to see, Following in light and dark; text size Extra Large at 360; dark mode surfaces consistent (no near-black panels); the Install page is fully light / fully dark apart from its screenshots; language and theme survive reloads and carry to species pages; a search survives a reload and Back from a species page; See more info addresses stay valid with translated names (D23B-404 still holds); no page errors in any audited state; no same-site 404 except the deliberate 404 test.

## Fixes (files)

- `snakelist-synced.html` (-> `index.html` by `build-site.py`):
  - `#sl-qa-p25-css` (new, after `#sl-lang-p23-css`): QA-02 card buttons in translated pages (two lines, "..." only beyond two), QA-06 bottom bar labels, QA-03 the sideways photo viewer (`@media (orientation: landscape) and (max-height: 520px)`: a two-column grid, figure `max-height: 100dvh - 20px`, buttons one line), QA-10 no floating Bookmarks pill/strip on short sideways touch screens.
  - `#sl-qa-p25-js` (new): QA-04 "sl-strip shared" - sets `meta[name=theme-color]` from the header's (else the page's) solid background, on load, on `data-theme` / `data-sl-theme` / class changes and on the device scheme changing; leaves the creator's gold strip alone and keeps `dataset.orig` for it.
  - D23B-LANG pseudo-words (`sl-tx-pool`): QA-01 - an entry may be marked "weak" and is then written as `:where(html.translated-ltr, html.translated-rtl) .card::before`, so a card's own photo rule still wins.
  - 3D card button: QA-05 `<span translate="no" class="notranslate">3D</span>`.
- `build_species.py`: copies the app's "sl-strip shared" part into `sl-lang.js` / `sl-fx.js` / `sp.js` / `country.js` (QA-04 on every static page); QA-07 header CSS added to `sl-fx.css` and the current-link scroll to the same scripts. Generated: `species/sl-fx.js`, `species/sl-fx.css`, `species/sp.js`, `species/country.js`, `species/sl-lang.js`.
- `about-snakes/about-snakes.css`: QA-07 for the About snakes header.
- `features/idgame.css`: QA-08.

## Needs owner approval (not shipped)

- **QA-09 floating Back-to-top over content.** The brief says "do not place floating controls over content". Moving or hiding "Back to top" is a visible change to a feature, so it is proposed, not done. Proposal: on phones, tapping the current bottom-bar tab (Checklist) again scrolls to the top (the usual phone pattern) and the floating Back-to-top shows only near the end of the list. Screens of the current state: `docs/evidence/qa-p25/before/09-10-floating-buttons-412-768.jpg` (412: over a photo; 768: Bookmarks pill on its strip + Back to top; 844x390: the strip that QA-10 removes).

## Other helpers' areas (found, not touched)

- **Seasonal (events/*, christmas/*):** QA-12 German countdown label (`events/countdown.js` and `events/lounge.js` / `events/ny-studio.js` / `events/ny-world.js` unit words "DAYS/HOURS/MIN/SEC": mark them `translate="no"` and translate them in code); QA-13 the Christmas pill and chips at 320 and the `.xm-sim` decoration 6-10 px left of the screen.
- **Map tab / sheet:** not audited beyond what the generic scan saw (no overflow found on the Map tab at the audited sizes). The translated "No photos found" fix (QA-01) also applies to the map sheet's copy of the cards (`#cp-list`) because the rule is generic - no map code was edited.
- **Sightings:** no Sightings code touched; the generic scan found nothing on the tab in English.

## Tests

`tests/qa-p25.js` (A-J, see its header). It **fails on the live build** and **passes on this branch**:

- Live (https://snakelist.com, v7.19): A 1 fail (words over the photos), B 6 fails (de/fr/ar labels cut 7-46 px), C 1 fail ("Liste de contrôle" 88 px in 66), D 1 fail, E 13 fails (figure -24..414 of 390, buttons 80 px high, "Compare" 8 px outside its button), F 9 fails (strip #173D2C / #1F5A3A whatever the theme).
- This branch: 129 passed, 0 failed (A-I 99, J 30).

Re-run suites (this branch, local server): no-overlap-p24 300/0 (5 sizes; the old 844x390 'Compare' failure gone), buttons-p18 264/0, mobile-p18 221/0 (re-run; first run 2 timing failures under load), home-p23 94/0, shell-v698 173/0, neon-p23 63/0, logo-theme-p24 1762/0, ui-approved-p25 165/0, gallery-p24 76/0, quiz-p17 130/0, about-snakes 90/0, seo-p19 53/0, lang-fix-p23b 47/0, lang-cards-p23c 20/0, lang-p23 43/10 (D1/D2 updated for QA-02; the 10 = A4/C need clean URLs + the 404 fallback the local server lacks), install-v705 61/8 (same 8 on the base page: pre-existing).
