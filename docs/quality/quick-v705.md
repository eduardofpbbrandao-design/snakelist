# Quick fixes v7.05 (area `quick`): music for every region, filter checkbox, no ticks on filter buttons, centred labels, long photo-viewer buttons

Evidence: `docs/evidence/quick-v705/` (`*-before-*` = the v7.04 build 71080a0f3, `*-after-*` = this branch; same script, same state, side-by-side files are `cmp-*`).
Tests: new `tests/music-v705.js`; updated `tests/ui-v704.js` PART 4 (it now allows the labelled original pieces).

## Classification

| Item | Verdict | Why |
|---|---|---|
| 1. Sightings "Music from its home" | REBUILD (content) | Only 1 of 18 regions had music; a Boa or an Adder got no button. Now 18 of 18: 5 real, checked recordings + 13 original SnakeList pieces, labelled as such. |
| 2. Filters > Characteristics checkbox ("Include species with unknown length") | POLISH | It was the browser's own white box. Now SnakeList's checkbox (the sign-in "Remember me" look). Same for the shared-sightings "Has photo" box. |
| 3. Tick on picked filter buttons | REMOVE | A "✓" was put in front of every picked chip (Characteristics, Other filters, My lists, conservation, types, continents, families, habitats) - it made the chip 16px wider. Gone; fill + ring show "picked"; width no longer changes. |
| 3b. Picked chip gets semibold | SIMPLIFY | Still made 23 chips 0.1-1.3px wider. They keep their resting weight now. |
| 4. Words not in the middle of buttons | POLISH (root cause) | Measured every button in 11 states x 2 widths x 2 themes. The one real fault: the desktop nav tabs (all 8) had their words 1.5px high because the 3px underline sits inside the tab. Fixed in the tab rule. Everything else was centred. |
| 5. Photo viewer buttons | REDESIGN back to the old look | v7.04 made them short, text-wide pills plus a smaller "Compare" pill. Back to the long full-size pill of v7.03, for all three. |
| Map filter panel options | KEEP | They are list rows with their own square box that fills (no tick glyph) - checked. |
| Dropdown menus (Sort by etc.) | KEEP | The ✓ in an open dropdown list marks the current choice of a menu, not a filter button. |
| Filter chip colours | not mine | The filters helper owns the new colours - no colour was changed here. |

## 1. Music for all 18 regions

- **Problem:** `sightings/music/music.json` had 1 region (Southeast Asia). Wikimedia Commons had answered HTTP 429 to every download in v7.04.
- **What I tried for real recordings (12 Dec 2026):**
  - Wikimedia Commons: the wiki pages and the search page answer, but `upload.wikimedia.org` (the files) still answered **HTTP 429 "too many requests"** to every download, tried every 1-5 minutes from 20:35 to after 22:00 with a proper User-Agent. So no Commons file could be downloaded or listened to. The Commons candidates (Waltzing Matilda CC BY-SA 3.0, a Swedish Radio folk tune CC0, Senufo / Dagbani balafon recordings) are listed in `tools/build_music.py` for later.
  - Internet Archive: only the **Musopen** collection was used (a non-profit that paid for orchestral recordings and released them into the public domain in 2012; the IA item `musopen-dvd` carries the Public Domain Mark 1.0 and lists the pieces).
  - Free Music Archive: searched ~70 instrument / region words; kept only tracks whose track page says CC BY / CC BY-SA / CC0 (NC and ND are not allowed and were skipped, e.g. "Field Recordings from India" by Bruce Miller is BY-NC-ND). Most CC tracks are stock "world style" music by people far from the region - not used.
  - Freesound (needs an API key - 403) and ccMixter (timed out) could not be reached.
- **Shipped:**

| Region | Music | Kind | Licence | Source | Edit |
|---|---|---|---|---|---|
| Southeast Asia | Gamelan angka 1, court musicians of the Kraton of Yogyakarta | recording (v7.04) | CC BY 4.0 | Wikimedia Commons | first 60 s |
| South Asia | "Santoor and Tabla at Assi Ghat, Varanasi" - field recording by Samuel Corwin | recording | CC BY 4.0 | freemusicarchive.org (track page) | 3:40-4:40 |
| North America | "Maple Leaf Rag" (Scott Joplin, 1899) - Heftone Banjo Orchestra | recording | CC BY-SA 4.0 (shared alike) | freemusicarchive.org (track page) | first 60 s |
| Europe | "Morning" from Peer Gynt (Grieg) - Musopen | recording | Public domain | archive.org/details/musopen-dvd | first 60 s |
| Central Asia | "In the Steppes of Central Asia" (Borodin) - Musopen | recording; the panel says plainly it is a Russian composer's picture of Central Asia, not music from there | Public domain | archive.org/details/musopen-dvd | 2:40-3:40 |
| West, Central, East, Southern Africa; Madagascar; North Africa & Middle East; East Asia; Australia; Pacific; Mexico & Central America; Caribbean; Andes; South America | **Original SnakeList music inspired by <region>'s traditions** (13 pieces) | original, made by `tools/compose_music.py` (synthesised, no samples, no AI model) | CC0 1.0 (SnakeList's own) | - | 60 s |

  What each original is inspired by is stored in `music.json` ("about") and shown in the panel, e.g. West Africa: balafon, kora and djembe in 12/8 on a five-note scale; North Africa & Middle East: oud in maqam Hijaz with a maqsum rhythm; Andes: quena and charango in a huayno rhythm; Australia: a yidaki (didgeridoo)-like drone and clapsticks, "a simple homage, not an Aboriginal song". The player heading for these is "Original music for <region>" with a "Made by SnakeList" tag, and the title "Original SnakeList music inspired by <region>'s traditions" - they are never called traditional recordings.
- **Files:** every file mono MP3 64 kbps, 60 s, 480 KB (all < 600 KB; `build_music.py` now refuses > 600 KB and refuses a region without music). 17 new MP3s = 8.2 MB in the repo.
- **Coverage:** all 210 country names on the 4,273 species cards are in a region (checked in the browser by the test). Every snake now gets the button.
- **Code:** `tools/build_music.py` (TRACKS for 18 regions, `ORIG` for the originals, 600 KB limit), new `tools/compose_music.py`, `sightings/music.js` (heading/tag for originals, no Source link when there is none, plays `track.data` when the claude.ai copy carries it, list fetched as `music.json?v=705a` so an old cached one-region list is never used), `sightings/sj.css` (`.sj-mus-tag`), `sightings/sj.js` (MUS_C regenerated, `music.js?v=705a`), `snakelist-synced.html` (`sl-sj-boot` V = "705a" so the changed sj.js/sj.css load).
- **Screenshots:** `music-{boa,add,tai,mam,lan}-{1366-light,390-dark}.jpg` (Boa Constrictor, Adder, Coastal Taipan, Black Mamba, Common Lancehead: the button, the region chooser, the honest heading).
- **claude.ai artifact:** the copy has 500 supporting files (limit 511 with the page). The 18 MP3s are NOT added as 18 files: `tools/build_artifact.py` puts them inside the one `sightings/music/music.json` as `data:` URLs (~11 MB, under the 16 MB per-file limit). Build check (offline, not published): `sightings/music/music.json` comes out as one 11.5 MB file. A full build could not be finished here (the iNaturalist download cache on this machine is incomplete and refilling it takes hours), so the total is worked out, not measured: v7.04 had 500 supporting files and this change adds exactly one, so about 501 of 511.
- **Honest limits:** I cannot listen to audio on this machine. The originals were checked by spectrograms (tune present for the whole minute, no silent gaps, no clipping - `loudnorm` to -18 LUFS) and play in Chromium, but nobody has listened to them yet. Eduardo should listen and say which ones to keep. As soon as Wikimedia stops refusing downloads, real recordings should replace the originals (the candidates are listed in `build_music.py`).

## 2. Filter checkbox

- **Problem / root cause:** `.len-unk input { accent-color: #58b351 }` only - the box itself stays the browser's white square (and a white square at night).
- **Change:** `#sl-quick705-css`: `appearance: none`, 18px rounded square, 1.5px grey-green edge, white in light / see-through with a light edge in dark, green fill + white tick SVG when on, 2px green `:focus-visible` ring kept (keyboard). The same rules cover `.slx-filters` ("Has photo" in the shared sightings filter row).
- **Before / after:** `cmp-checkbox-*.jpg`, `cmp-filters-*.jpg`.

## 3. No tick on filter buttons

- **Root cause:** one rule (`... .chip.active ... ::before { content: "\2713" }`) for every coloured chip + types, continents, families and habitats.
- **Change:** that rule deleted (comment left where it was). Width: a picked chip was 16-17px wider; still 0.1-1.3px wider afterwards from semibold, so the picked weight of those 23 chips is now their resting weight (500). Colours untouched.
- **Measured (real clicks / taps on every visible chip, 1366 + 390, light + dark):** before 138 chips clicked, 138 got a tick, 138 changed width; after: see Tests.

## 4. Words in the middle of buttons

- **How:** `center.js` (scratch, see the method below) measured every visible button-like element (`button`, role button / tab, chips, `*btn*` links, photo-viewer links) in 11 states - home, filters open (phone: the sheet), Sightings, add sighting, Quiz, Map + map filter panel, Settings, photo viewer, guide, a species page, About snakes - at 1366 and 390, light and dark: the box of the label's text (font content area, which for Inter is where the capitals' middle is) against the button's box; > 1px off is flagged. When an icon sits above / below the words, the icon + words group is used.
- **Before (v7.04): 9,305 measurements, 230 flagged.**
  - 144 real: the 8 desktop nav tabs (Species Checklist, Christmas Cabin, Sightings, Want to see, Following, Map, Quiz, Camera) - words 1.5px above the middle in every state. Root cause: `.sl-root .tabs .tab-btn` had 10px / 10px padding plus the 3px active underline inside the bottom edge. Fix: 11.5px top / 8.5px bottom padding (same 46px height, underline unchanged).
  - 86 not real (looked at one by one): map ranking rows (`.mt-row`: name with a bar drawn under it - the name + bar are centred), the phone bottom bar (the icon sits in a 28px pill; the pill + word are centred), locked cursor tiles in Settings (two lines + a corner lock badge; the group is centred).
- **After: 9,268 measurements, 96 flagged - 0 real.** The tabs are now 0.5px off at most (sub-pixel rounding) in every state. The 96 left are the same three not-real kinds: 40 map ranking rows, 40 phone bottom-bar buttons, 16 locked cursor tiles. (Counts differ slightly from before because the map list and the lock tiles vary with load timing.)
- **Before / after:** `cmp-tabs-1366-{light,dark}.jpg` (shown at 2x zoom).

## 5. Photo viewer buttons long again

- **Before (v7.03):** one "Explore in 3D" pill as wide as the photo (13px semibold, 7px 14px padding, 32px high).
- **v7.04:** "See more info" + "Explore in 3D" at their text width side by side, and a smaller 12.5px "Compare with another snake" pill under them.
- **Now:** all three the same long, full-size pill as before (13px semibold, 32px high). Phone: one under the other, each as wide as the photo (358px at 390). Wider screens: side by side sharing the photo's width (330px each at 1366) - three full-width pills stacked pushed the top of the photo off a 900px-high screen (tried first; the photo and the credit line were cut off). "See more info" stays filled green, the other two outlined. "Compare with another snake" moved into the same row (`openPhoto()`: one line, `if (vsb) plActs.appendChild(vsb)`).
- **Before / after:** `cmp-lightbox-{1366,390}-{light,dark}.jpg` (v7.03 | v7.04 | now).

## Tests

All run against the built `index.html` on port 9221, one at a time (PAGE=index.html).

| Test | Result |
|---|---|
| `tests/music-v705.js` (new: 18 regions, every card country covered, licence / honest-label data, Boa / Adder / Taipan / Black Mamba / Lancehead in Sightings: button, region chooser, plays, Stop, every MP3 decodes to ~60 s, no page errors) | 160 passed, 0 failed |
| `tests/ui-v704.js` PART 1 | 268 passed, 0 failed |
| `tests/ui-v704.js` PART 2 | 370 passed, 0 failed |
| `tests/ui-v704.js` PART 3 | 10 passed, 0 failed |
| `tests/ui-v704.js` PART 4 (music) | 52 passed, 0 failed - after updating it: first run 48/4 because King Cobra now lives in 3 music regions, so reopening the panel shows the region chooser instead of playing straight away; the test now taps a region first (same behaviour as every other multi-region snake). Its data checks now accept the labelled original pieces. |
| `tests/new-filters.js` | 87 passed, 0 failed |
| `tests/feat1-vs-idquiz.js` | 122 passed, 0 failed |
| `tests/species-v704.js` | 266 passed, 0 failed - after updating it: first run 263/3 because it expected exactly two short buttons on one line in the photo viewer (the v7.04 look Eduardo asked to undo). Now: the first two are still See more info + Explore in 3D, Compare may follow; desktop on one line, phone full width one under the other, none taller than 40px. |
| `tests/sightings-v698.js` | ALL PASSED (100 checks, 0 failed) |
| Filter ticks (scratch `filt.js`, every filter chip clicked at 1366/390, light/dark) | before 138 ticks / 138 width jumps; after 140 chips, 0 ticks, 0 width jumps; checkbox checked = SnakeList green in all 4 |
| Centring audit (scratch `center.js`) | 230 flagged (144 real) -> 96 flagged (0 real) |
| Photo viewer (scratch `lb.js`) | 32px-high pills; 330px each in one row at 1366, 358px stacked at 390 |

Not done: nobody has listened to the 13 original pieces yet - they were checked by decoding (length, loudness), not by ear. Eduardo should listen before release.

## Merge notes (shared code touched)

- `snakelist-synced.html`
  - deleted the `::before { content: "\2713" }` chip rule (block "picked: a ring in its own colour", was "picked: a tick and a ring"); one comment word changed below it.
  - `.sl-root .tabs .tab-btn` padding `10px 14px 10px` -> `11.5px 14px 8.5px` (+ comment).
  - `openPhoto()`: one added line in the "v7.04 pages" block (`if (vsb) plActs.appendChild(vsb);`).
  - `sl-sj-boot`: `V = "704a"` -> `"705a"` (cache key for sightings/sj.js + sj.css).
  - new `<style id="sl-quick705-css">` right after `sl-ui704-js`: checkboxes, chip weight, photo-viewer buttons.
- `sightings/music.js`, `sightings/sj.js` (MUS_C + `?v=705a`), `sightings/sj.css` (`.sj-mus-tag`), `sightings/music/*`, `tools/build_music.py`, new `tools/compose_music.py`, `tools/build_artifact.py` (music inside music.json), `tests/ui-v704.js` PART 4 data / label checks, new `tests/music-v705.js`.
