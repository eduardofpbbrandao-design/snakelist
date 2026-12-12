# Sightings sessions + Wildlife Trips (v7.02 work, 12 Dec 2026)

Eduardo asked for two things in My Sightings: (A) one outing can hold several species, each with a count, and optional
notes about single snakes; (B) Wildlife Trips that group outings. He also said: "DO NOT MAKE THE SIGHTINGS SYSTEM MORE
COMPLICATED". So the plan was to keep the same form, journal and detail views and add the smallest pieces that cover
the request. There are no new tabs: the journal has one three-way switch (Outings / Species / Trips).

## Classification

| Item | Class | What happened |
|---|---|---|
| Add sighting form (one snake) | POLISH | Same sheet, now in the order When, Where, Which snake, How many (default 1). Everything else stays folded. |
| Several species in one outing | NEW (in the same form) | "+ Add another species" adds a row (up to 30). A live total shows, e.g. "8 snakes · 2 species · 1 unknown". |
| Counts | NEW | A stepper and a number box. 0, negative numbers, decimals, empty boxes and numbers over 999 are refused with a message next to the box. "About (an estimate)" marks an estimate. |
| Unknown snake | KEEP + POLISH | "I don't know which snake it is" is now per row. The snake still says **Needs ID**. No "ask for ID help" button, because no such service exists yet. |
| Individual snakes | NEW (folded) | In the detail view: alive/dead, adult/juvenile, size, sex (male/female, "only if you are sure"), behaviour, habitat, photo, notes, "maybe the same snake as an earlier sighting". You can't describe more snakes than the count. |
| Outing summary after saving | NEW | Title — date, count line, species with their counts and photos, privacy. You can edit it. |
| Journal cards | POLISH | A one-record outing still shows the old card plus a count chip. A multi-species outing gets one card with a count line and the species list. |
| Journal tiles and facts | POLISH | Outings / Snakes / Species / Countries / Need an ID. Outings, snakes and species are now three separate numbers. |
| "Your numbers" | NEW (folded `<details>`) | Outings, snakes counted, species, observations, "maybe seen twice", most frequent, most in one outing, countries, by year, by month, discoveries (1st, 5th, 10th… species). |
| Species view | NEW (switch) | One card per species with outings, snakes and the first date. Unknown snakes get a separate card. Tapping a card lists its outings. |
| Achievements | NEW (6) | First Outing, Mixed Bag (two species in one outing), Five in the Journal, Ten Snakes Counted, Field Journal Keeper (10 outings), First Wildlife Trip (a trip with 2+ encounters). They're worked out from saved data. Each observation counts for at most 5 snakes, so typing one big number can't unlock them. |
| Status labels | POLISH (wording) | "Unverified" became **User-reported** and "Verified" became **Expert-reviewed**. The keys are unchanged. Estimated and photo-supported are per observation. |
| Wildlife Trips | NEW (switch) | Start a trip (live) or Add a past trip, a live bar (Add encounter / Pause / Resume / Finish), the trip page (numbers, map, timeline) and "Add sightings you already saved". |
| Trip map | NEW (reuses the shared map) | The main SnakeList map is lent to the trip page through `smLend`, the same way as the place picker and the sightings map. It shows one marker per encounter and a popup. "Connect in time order (not your real route)" draws an optional dashed line. |
| Extra chips (microhabitat, weather) | SKIPPED | The existing Behaviour / Habitat / Weather selects already cover these. New chips would add more options without new information. |
| Community publishing of counts | NOT DONE (sightmap / lead) | `community.js` is untouched and still publishes each observation as before, without a count. `publicSession()` / `publicTrip()` define what a shared outing or trip may show. They aren't uploaded anywhere yet ("Trip sharing isn't open yet: nothing is uploaded"). |

## Data model

* **Records** (`sl-sj-records`, `{v:1, recs, tomb, del}`) are unchanged. One record is one *species observation* (species
  or unknown, `count`, date, place, photos, notes…). `count: null` means "not known". Older SnakeList versions read
  these records unchanged.
* **New key `sl-sj-sessions`** `{v:1, ses:{}, trips:{}, ox:{}, del:{}}`. Old versions' `norm()` drops unknown fields, so new data can't live on the records:
  * `ses[SLS-…]`: an outing (date, start/end time, place, notes, weather, trip id, createdAt/updatedAt).
  * `trips[SLT-…]`: name, from/to, place (country/region text), desc, privacy `private|summary|public`, state `live|paused|done`.
  * `ox[recordId]`: extras per observation. `s` = outing id, `est` = estimate, `ol`/`ot` = own place/time, `ind` = described snakes `[{cond, age, size, sex, beh, hab, ph, notes, same}]`, `at` = time of the last change.
  * `del[id]`: deletion marks, so a deletion survives the account sync.
* A record with no outing object is an **implicit one-observation outing** with the id `R:<recordId>`. That's why migration writes nothing.
* The numbers (`sesStats`, `tripStats`) are always computed from records + links, never stored. A sighting added to a trip is linked, not copied.

## Migration rules (older journals)

* Every older sighting shows as a one-observation outing. Nothing is rewritten, deleted or duplicated. Opening the journal writes no `sl-sj-sessions` key (tested).
* Counts are never invented. An older sighting without a count stays "not known": the detail says *How many: Not recorded*, the tiles show "Snakes 5+", and Edit shows an empty box with "?" and the note "This older sighting never said how many". Saving without a number keeps `null`.
* Photos, places (incl. map spots), dates, times and notes are kept as they were. The Seen-list ("Mark seen") copies are handled the same way.

## Privacy rules

* Outings and trips are **private by default**. The outing sheet's privacy switch sets all of its observations together. That's the existing per-record privacy, which `community.js` already respects.
* `publicSession()` never contains coordinates, times, an observation's own place or notes. It shows species, counts, total, the country and (for adults) the region.
* **Sensitive snakes** (venomous, rare, or IUCN VU/EN/CR from `SL_CONS` or the cached `sl-iucn2`) show only the **month**, and their place stays blurred as before (~100 km).
* `publicTrip()` returns nothing for a private trip. "Summary only" means the name, months, countries and species totals, with **no encounters**. "Public" adds each encounter's general place, never map spots, routes, times or notes.
* Verification is per observation: `user-reported | photo-supported | needs-id | expert-reviewed`, count `counted | estimated | unknown`, and `photoCovers` `all | some | none` (one photo of 4 snakes covers only *some*). `officialMaps: false` is always set: user counts never feed the official distribution maps.

## Account sync

* `sl-sj-sessions` is added to the synced keys (`KV.push`) and to `SJKV`, so it's joined with `SL_SJ_MERGE(a, b, key)` and isn't taken last-write-wins. The join takes the union of both sides by id, keeps the newer `updatedAt` / `at`, and keeps deletion marks. A missing key on one side is **never** treated as a deletion, because older SnakeList versions upload files without it.
* Tested with a fake Google Drive (`tests/sightings-sessions.js`):
  * the uploaded file contains the key;
  * a file from an "older SnakeList" without the key doesn't delete local outings, and the next upload puts them back;
  * the merge rules work;
  * the v7.01 `sightings/sj.js` (from `git show d457c96a9`) opens the new data with no errors and shows all 9 observations with their counts.
* **Not testable here:** the real Google Drive and Firestore (no live accounts). Two real devices syncing at the same moment wasn't tested.

## Per item

**1. Several snakes / species in one outing.**
* Problem: one sighting meant one species and an optional number, with no way to say "3 rainbow snakes and 40 cottonmouths at the same pond".
* Root cause: the form and the data had one species per record.
* Change: rows in the same form. Each row is a normal record linked by `ox[rec].s`. There's a live total, validation, an estimate flag, and an own place and time per row.
* Before/after: `docs/evidence/sessions-v702/before/{desktop,phone}-add*.jpg` → `after/{desktop,phone}-add*.jpg`, `after/desktop-add-three-species.jpg`, `after/phone-add-three-species.jpg`, `after/desktop-add-invalid-count.jpg`.
* Tests: `tests/sightings-sessions.js` (one ×1, one ×5, invalid numbers, three rows incl. unknown and an estimate, own place).

**2. Outing summary, edit, delete.**
* Change: the summary sheet appears after saving.
* Edit opens the whole outing. Removing a row deletes that observation, with Undo.
* Deleting an outing deletes all of its observations in one step, with Undo that also restores the described snakes.
* Evidence: `after/desktop-session-summary.jpg`, `after/phone-session-summary.jpg`.

**3. Individual snakes.**
* Change: added to the detail view behind "Describe one snake". There can't be more described snakes than the count, and lowering the count trims the list.
* "Maybe the same snake as" only offers earlier sightings of the same species. It's labelled *not confirmed*, and the numbers show "at least N different snakes" next to the count.
* Evidence: `after/desktop-individual.jpg`, `after/phone-individual.jpg`, `after/phone-detail-individuals.jpg`.

**4. Personal numbers + species view.**
* Change: tiles, a facts line, "Your numbers" and the Species view.
* The test checks the app's numbers against an independent count of the saved data and against hand-checked values (7 outings, 48 snakes, 4 species, 9 observations, 2 without a count; by year, by month, milestones).
* Evidence: `after/*-numbers.jpg`, `after/*-species-view.jpg`, `after/*-migrated-journal.jpg`, `after/{desktop,phone}-journal*.jpg`.

**5. Achievements.**
* Six new entries in `ACH_LIST`, read from `SL_SIGHT_STATS().ach`. The test checks that the right ones unlock (and that *Five in the Journal* doesn't unlock with 4 species).

**6. Wildlife Trips.**
* Covers start, live bar, add encounter, pause, reload mid-trip, resume, finish (end date set), the trip page (numbers incl. "new for you" without double counting, most frequent, countries/regions), the map (markers, popup, time-order line), linking saved sightings (no new records), editing a finished trip, privacy (private / summary / public), delete + Undo (sightings stay), and offline add.
* No GPS is used: everything is saved locally right away.
* Evidence: `after/desktop-trip*.jpg`, `after/phone-trip*.jpg`, `after/phone-live-bar.jpg`, `after/*-trips*.jpg`.
* Tests: `tests/trips.js`.

**7. Small fixes found on the way.**
* `.sj-check[hidden]` showed "Also mark it Seen" before a species was chosen. This bug was already there: `display:flex` overrode `hidden`.
* "I don't know" is hidden once a species is chosen.
* The phone outing card is no longer pushed wider by a long species line (`min-width:0`).
* On phones the countries no longer appear twice in the facts.

## Test results (port 9206, run one at a time)

| Test | Result |
|---|---|
| tests/sightings-sessions.js (new) | 74 passed, 0 failed |
| tests/trips.js (new) | 44 passed, 0 failed |
| tests/sightings-v698.js | all passed |
| tests/sightings-v679.js | all passed (18 scenarios) |
| tests/sightings-community.js | 88 passed, 0 failed |
| tests/map-sightings.js | all passed |
| tests/ui-v699.js | all passed. One check updated: it looked for "with photos" in the facts line because v6.99 had a With-photos tile. The tiles are now Outings/Snakes/Species/Countries/Need an ID, so the check now asks that the hidden tiles' numbers (countries, needs ID) are still in the lines under the tiles. |
| tests/achievements-v680.js | all passed |
| tests/data-safety.js (extra) | every data check passed. 4 Christmas checks fail ("nothing from christmas/" and "no Christmas decoration"). They depend on today's date (12 Dec) and don't involve sightings. Not compared against the base commit. |

## Unfinished / uncertain

* Real Google Drive / Firestore sync, and two devices at once, are untested (see above).
* Uploading a *shared* outing or trip (with counts) to Community isn't built. `community.js` still shares single observations without counts. The public view is defined (`publicSession` / `publicTrip`), and the screens say nothing is uploaded yet.
* "Ask for ID help" isn't offered because no such service exists. Unknown snakes say Needs ID and can be identified later with Edit.
* A place typed by hand (no map spot, no known town) has no marker on the trip map. The note says "1 without a position".
* If the bigger town list (`data/cities-more.js`) hasn't loaded yet, typing a town that is only in that list shows no suggestion until the next keystroke. This was already the case before this work; the trips test retypes.
