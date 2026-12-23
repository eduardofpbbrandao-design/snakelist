# Homepage panels, quiz panel, search + filters, country line - home-p23 (23 Dec 2026, evening brief)

Rows: D23B-PANELS, D23B-QUIZPANEL, D23B-SEARCHFILT, D23B-SEARCHCHIP, D23B-COUNTRY. Tests: `tests/home-p23.js` (A-E).
Evidence: `docs/evidence/home-p23/`. No version bump, nothing pushed.

| Component | Class | Reason (one line) |
|---|---|---|
| Christmas box (countdown + Advent/Tasks/Cabin row) | KEEP look, FIX timing | Looks right; its live parts waited for a server-time check that was never retried for 10 minutes |
| Panels made by code at the end of the page | FIX (move earlier) | The page is ~15 MB: code at its end ran 17+ s after the list on a slow phone |
| Snake Quiz panel | NEW | Requested; nothing similar existed (the only "How well do you know snakes?" is the first-visit level chooser, a dialog) |
| Search + filters state | FIX gaps | In-session flows already worked; a refresh dropped everything, the box came back lowercased, the search was missing from the summary |
| Active filters summary | POLISH | Search chip added; filter chips say what they are (Family:, Place:) - same pill style |
| "See snakes from" | REBUILD placement | A pop-up card moved into the page at idle moments: jumped the list, misaligned, sometimes absent |

## D23B-PANELS - "Christmas panels can take approximately five minutes to appear"

**Measured** (Playwright, real Chromium; logs in `docs/evidence/home-p23/panel-timing.txt`):
- Live snakelist.com (v7.17), real network, returning visitor 1366: Christmas box 3.5 s after navigation, Advent row 3.8 s. Fresh profile: box 2.9 s, row 4.6 s. I could not reproduce five minutes on my connection - so I looked for the code paths that produce minutes-long waits.
- 31 Dec (faked clock + server Date header): box ("Time until New Year") and quiz panel in place 47 ms after the list is ready (`panels-after-1366-31dec.jpg`).

**Root causes found**
1. `events/core.js` `EV.time.sync()` (the trusted server time). Everything that is "live" waits for it: `goLive()` (loads the Advent Calendar, achievements, cursor modules), "Live now - door N open", and `events/countdown.js` `xnav()` (the Door / Tasks / Cabin row needs `summary().trusted`). It was asked **once**. A failed check was only repeated by the 10-minute resync (`CFG.timeResync` = 600000 ms) or a tab switch; a check that **hung** on a poor mobile connection left `T.pending` set, so `sync()` kept returning that stuck promise and even the resync never ran. Expected delay after one failed check: up to 10 minutes - about five on average, which matches Eduardo's report. **Fix:** each check gives up after 6 s (AbortController) and a failed one is retried after 2, 4, 8, 15, then every 30 s until the server time is known. Test A forces the first check to fail: a second check follows at once and the box shows its live state.
2. Panels made by code at the **end** of `snakelist-synced.html` (the page is ~15 MB; M18-PANELS `applyPanels`, the country script) run only when the whole document has arrived. With 4x CPU slow-down + a throttled connection (390 px phone, local, uncompressed) the list was on screen at 13.5 s and end-of-page code ran at ~30 s. My first version of the quiz panel was made there and appeared at 30.3 s; it is now made by `#sl-home-p23-early`, right after the tabs in the HTML: **5.0 s, before the list**. That block also applies the Settings rules (off / compact / order) itself until the M18 code arrives, so nothing changes size or place when it does.
3. The country panel waited for the pop-up queue (`SL_whenPrompt` -> `pump()` / `SL_canPrompt`: no click/key/scroll in the last 2.5 s, no other pop-up showing) after the opening and an idle callback: on the live site it came 21.8 s after load, and never while you kept scrolling (see D23B-COUNTRY).

**Unchanged on purpose:** the pop-up queue itself (H9: nothing over the opening, one at a time) - nothing that is a *panel in the page* goes through it any more. The "Merry Christmas" welcome (a dialog) still waits for its turn and is put off on a first visit (G33 rule, by design).

**Order and settings:** Settings > Homepage panels now lists *Snake Quiz* (move up/down, show switch, counted in "Most panels at once" and "Compact"). The panels above the tabs (season box, festival banner, quiz) are put in the Settings order (`applyPanels`); `events/countdown.js pubWrap()` used to pull the Christmas box back next to the tabs 4 times a second - it now accepts other homepage panels between (`aboveTabs()`; same in `events/newyear.js card()`).

**Not fixed (seen while measuring):** the Plus card in the header is turned compact by end-of-page code (~29.6 s on the throttled phone, a late size change in the header). Not in my rows; left for the lead.

## D23B-QUIZPANEL

- New panel `#sl-quizp` (in the panel stack above the tabs, the same column as the tabs and the Christmas box; calm surface, 18 px radius, the app's primary button `.sl-btn.is-primary`). Title "How Well Do You Know Snakes? 🐍", text "Test your knowledge, identify species, and discover fascinating snake facts.", button "Try the Snake Quiz" -> opens the Quiz tab (hidden on the Quiz tab itself).
- Photo: SnakeList's own licensed opening photo `species-photos/hero/corallus-caninus-900.webp` (45 KB, lazy): Emerald Tree Boa, *Corallus caninus*, photo eloise kerroux, CC BY 4.0, iNaturalist observation 138380737 (`species-photos/hero/CREDITS.txt`), credited on the panel. If the file is missing (e.g. a copy without photos) the photo and credit are removed, not shown broken.
- Phones: as the second panel it is one compact line (no photo, so no credit needed) by the existing "Compact: Automatic" rule; Compact "Never" shows the full panel (photo above button). Light + dark checked.
- Evidence: `panels-before-1366.jpg` / `panels-after-1366.jpg`, `panels-before-390.jpg` / `panels-after-390.jpg`, `quiz-after-1366-dark.jpg`, `quiz-after-390-dark.jpg`, `quiz-after-390-full.jpg`.

## D23B-SEARCHFILT

**Reproduced in v7.17** (desktop 1366 and phone 390 with the filter sheet): Viper + "Bothrops" = 69 (both applied), then changing a filter, the sort, opening other sections, Map and back, a species page and browser Back, the species page's own "SnakeList" link - **all already kept both**. The one state is the checklist's own variables (`query`, `typeFilter`, ... - the same fields as `SL_CK_SNAP`), saved to sessionStorage `sl-list-pos` by `savePos()`.

**Real gaps found and fixed (snakelist-synced.html, main app script):**
1. A **refresh** - and the reload a language change makes - dropped the search and every filter: the restore only ran when `backNav` (`SL_CAME_BACK`, back/forward) was true. Now `p23Reload` restores the same saved state on a reload within 30 minutes (never for a link that asks for something, `?sp= ?q= ?fam=` ...). The tab and scroll place are still only restored on Back.
2. Coming back, the box showed the normalised `query` ("bothrops") instead of what was typed - now the typed text is saved (`pos.f.qText`) and put back.
3. The search was not in the active-filter summary (`paint()` in the fbar script lists chip states only), so "Viper" alone showed while a search was on - it looked as if the search had been dropped. See D23B-SEARCHCHIP.

**Competing paths reviewed and left as they are (deliberate):** the Camera's `SL_applyFilter` and the species pages' tag links (`openLink`, e.g. `../?fam=Viperidae`) clear the old search and filters because they ask for a new list; the filter sheet's own "find a filter" box (`q` in `sl-shell698-js`) searches filter names and is cleared when the sheet closes; the Map's own search is separate. Searches also match older names (Metlapilcoatlus nummifer was *Bothrops nummifer*), so a few Viper + "Bothrops" cards don't show "Bothrops" - correct, not a bug.

## D23B-SEARCHCHIP

- `paint()` (fbar script) now draws `#fbar-q` before the filter pills: **Search: Bothrops ×** (same pill style). Its × presses the box's own clear (list follows at once); typing, clearing the box, Back, refresh or a bookmark repaint it (search input listener + a watcher on `#result-count`, `SL_FBAR_PAINT`).
- Filter pills say what they are with a quieter word from CSS (`data-k` -> "Family: Viper", "Place: Brazil"); the pill text and its "Remove Viper" name stay as before (other tests read them).
- The search chip sits outside `#fbar-pills`, so every count of filter pills (phone Filters badge, `cleared()`) still counts filters only; `sl-shell698-js count()` now counts `#fbar-pills .fbar-pill` (badge = 1 for Viper + a search).
- No duplicates (test D). Evidence: `search-chip-before-1366.jpg` / `search-chip-after-1366.jpg`.

## D23B-COUNTRY - "See snakes from your country" floats, overlaps, moves, appears at awkward times

**Root causes** (`snakelist-synced.html`, the "See snakes from" script and M18-FLOAT):
- `show()` built it as a fixed bottom-left `.sl-nudge` pop-up on `<body>`; M18-FLOAT `placeIpc()` then moved it into `#guide-controls` at the end (between the filters and the list) - a late insertion that pushed the cards down if that part was on screen.
- `start()` went through `SL_whenPrompt` (the pop-up queue) after the opening + an idle callback: it turned up at a random idle moment (21.8 s on the live site) and never while you kept scrolling.
- `canShow()` hid it after a Back, a quick refresh, any `?` link, on the Map tab or once per tab session - so sometimes it was there and sometimes not.
- M18 inline style: a 560 px card 18 px off the column on desktop (left 20 vs 38), a serif title, a hover `title=` tooltip.

**Fix:** it is now part of the page: one quiet line right under the search box (`SL_IPC_PLACE` in `#sl-home-p23-early`), lined up with it at every width, `role="region"` (not a dialog), no tooltip, Inter type, 44 px desktop / 48 px phone. The country is looked up while the opening plays (cached country = instant; same coarse method as before: country code from api.country.is / geojs, else time zone / language - never an exact location). It goes in while the opening/photo covers the list or while its spot is off screen (above: the page is moved by its height so the card you read stays put); while the spot is on screen it waits - it never pops in under your eyes. Its × keeps it closed for good (M18 rule, unchanged); a tap on it rests it 4 days (unchanged); Settings > Homepage panels can hide it.
- Tested at 360/390/768/1366/1920: in the page, under the search box, aligned, no overlaps, does not move over 4 s; × closes and stays closed after reload; a late answer while on screen does not move the list; scrolling on, it goes in above and the card being read stays at the same pixel.
- Evidence: `country-before-1366.jpg` / `country-after-1366.jpg`, `country-before-390.jpg` / `country-after-390.jpg`.

## Shared code touched (merge notes)
- `events/core.js` `EV.time.sync()` - timeout + retries.
- `events/countdown.js` `pubWrap()` + new `aboveTabs()`; `events/newyear.js` `card()` placement condition.
- `snakelist-synced.html`: main app script - `savePos()` (qText), the Back restore block (`p23Reload`, `backNav &&` on the tab restore); fbar script `paint()` (+`PILLK`, search chip, `SL_FBAR_PAINT`); `sl-shell698-js count()` selector; "See snakes from" script `canShow()`, `show()`, `start()`, `begin()`/`afterOpening()`; `sl-m18-js` PANELS/KEYS (+quiz), `applyPanels()` (stack order), watcher selector, `placeIpc()` early return. New blocks: `<style id="sl-home-p23-css">` + `<script id="sl-home-p23-early">` right after the tabs, `<script id="sl-home-p23">` at the end.

## Tests
`tests/home-p23.js` (PORT=9621, built page): last full run 93/94, the one miss was a test check (hidden filter sheet between the search box and the line at 768) - fixed in the test, part E then 36/36.

Existing tests, one at a time on the built page: home-p17 17/17, filters-p21 44/44, filters-hover-p22 97/97, filters-p17 38/38, filters2-p18 34/34, buttons-p18 264/264, neon-p23 63/63, catalog-p23 56/56, audit-p22 76/76, prompt-gate 9/9, ip-country 41/41, country-card 38/38, filters-classic-p18 47/47, christmas-r4 77/77, xmas-v699 20/20, xmas-h12-h15 22/22, shell-v698 173/173 (the first try timed out on a cold start; passed on re-run), sightings-p22 60/60 (one flaky Google frame CSP report on the first run).
- mobile-p18: 2 checks hard-coded the old 4-row Settings list -> updated for the Snake Quiz row, 221/221.
- events: 2 "banner sits right above the tabs" checks -> now allow the homepage panels (quiz, festival) between, as the Settings order allows. Remaining 3-4 failures are the same on the base commit fcc8d0511 (no countdown with xmasPublic false / after the event - countdownAlways; long-task timing with Sparkling Particles is machine-dependent).
- danger-filter-v706 (4 fails) and sci-filters-v706 (9 fails): identical counts on the base commit - pre-existing, chip colour/wording checks from v7.06, not touched here.

## Unfinished / honest notes
- I could not reproduce "five minutes" on my connection; the fixes remove the code paths that can produce minutes-long waits (one failed or hung time check -> 10 minutes; end-of-page panel code on slow phones). Please verify on Eduardo's phone after deploy.
- Search/filter state is kept in sessionStorage (per tab), not in the URL: a copied link does not carry the search.
- The Plus card's late compact switch (end-of-page code) remains.
- In a fresh profile my probe once saw the page reload itself ~8 s after load after pressing Skip on "How well do you know snakes?"; I did not find the cause (no reload in the level chooser's code) and could not repeat it without interaction.
