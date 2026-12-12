# Native / introduced / established / invasive status (v7.03 round, helper "status")

Eduardo, 12 Dec 2026: "SnakeList sometimes incorrectly uses the word 'Invasive' to mean 'Non-established.' These are NOT the same thing." Keep the Invasive filter button, but make it show only species genuinely classified as invasive somewhere by reliable evidence. "FIX THE ACTUAL SCIENTIFIC LOGIC, NOT JUST THE WORDS."

Base commit 512feb807. Not versioned, not pushed.

## Classification

| Component | Class | Reason |
|---|---|---|
| `data/introduced-status.json` | REBUILD (extend) | It had one `status` per entry. Now each area has separate `origin`, `establishment`, `invasive` and `evidence` fields, plus `note` and `more_sources`. The old `status`, `text` and `src` fields are kept for older readers. |
| App `INVASIVE` table (the Map's introduced places) | POLISH | Each place now has `est` and `inv`. The name `SL_INVASIVE` is kept so other code still works; a comment says it means "introduced". |
| Invasive filter chip | POLISH (logic) | Before, it matched every introduced species (12). Now it matches only species with at least one sourced invasive place (9). The button, colour and position are unchanged. |
| Card "Invasive" tag | REDESIGN (words) | A bare global "Invasive" became "Invasive in Guam" (`tag-inv`) or "Introduced: Florida, Hawaii" (`tag-intro`, the neutral tag look). |
| Species pages | REBUILD (one block) | New "Native and introduced range" block: native range, then one row per introduced place with Introduced / Established / Invasive or "Not classed as invasive", the reason, and sources. It replaced the "Invasive populations" paragraphs. |
| Species-page wording (summary, key facts, quick facts, map legend, states list, filter tag) | POLISH | "Invasive" appears only where a source says so; elsewhere the page says "introduced". This also fixed a generator bug: `lab = "Invasive" if ... else "Invasive"`. |
| `data/species-info/*.json` key-fact labels "Invasive" | POLISH | 8 of 11 became "Introduced": boa, brown tree snake (its list includes the Caroline Islands), golden flying snake, Brahminy blindsnake, viperine snake, both Nerodia, Aesculapian snake. Kept as "Invasive": Burmese python, California kingsnake, horseshoe whip snake (every place listed is sourced as invasive). |
| Map: place panels, count note, "invasive here" suffix, pins, area key, search caption, where-it-lives sheet, Near me note, quiz | POLISH | Each place gets its own word, for example "Including 3 introduced (2 invasive)" and "invasive in Ibiza, Formentera and Mallorca; introduced in Sardinia and Pantelleria". |
| Province panel: species whose range records in that state are an introduction | FIX | The Brahminy blindsnake's Florida records are an introduction, but it was listed in Florida as if native. It is now marked "introduced here". |
| Map panel card grid (wrapping grid, desktop and tablet) | FIX | Built cards with two rows of tags were taller than their fixed 352/380 px box. Their 3D / Mark Seen / See more info row slid under the next row of cards. I believe this is the overlap in Eduardo's screenshot. |
| Country and region pages (`build_regions.py`, `country_page`) | POLISH | "Invasive in X" sections became "Introduced in X" unless every species there is invasive. Each species is labelled "invasive" or "introduced, not classed as invasive". The Invasive filter explanation is corrected. |
| Help line under Other filters | POLISH | Added one sentence on Invasive and one on Exotic to the existing `nf-help` note. No tooltips. |
| "Exotic" chip | KEEP (clarified) | It means "not native to North America" (pet-trade sense). The help line now says so. The label is unchanged: Eduardo chose it, and it is clear once explained. |
| Native / Introduced chips (place filter) | KEEP | They were already correct: introduced = brought by people, living wild there. |
| Invasive chip colour | KEEP | When active it is the same green as the other chips; when inactive it is the neutral chip look. The rust gradient rule at ~line 40199 is overridden later and is not visible. |
| "What's new" history entries | KEEP | Historical text, not changed. |

## Decision table (species x area)

Origin is "introduced" for every row. Native range is the card's own range data.

| Species | Area | Established | Invasive | Evidence | Key sources |
|---|---|---|---|---|---|
| Burmese python *Python bivittatus* | Florida Everglades | established | **yes** | strong | USGS / Dorcas et al. 2012 PNAS (mammal declines), https://www.usgs.gov/publications/severe-mammal-declines-coincide-proliferation-invasive-burmese-pythons-everglades ; FWC, https://myfwc.com/wildlifehabitats/profiles/reptiles/snakes/burmese-python/ |
| African rock python *Python sebae* | South Florida | **uncertain** | **yes** | moderate | FWC: "considered an invasive species due to their impacts to native wildlife", eradication goal, Prohibited since 2021, https://myfwc.com/wildlifehabitats/profiles/reptiles/snakes/northern-african-python/ ; Reed et al. 2010 "Is the Northern African python established in southern Florida?" (only a *possible* breeding population), https://www.usgs.gov/publications/northern-african-python-python-sebae-established-southern-florida |
| Brown tree snake *Boiga irregularis* | Guam | established | **yes** | strong | USGS, https://www.usgs.gov/publications/biology-and-impacts-pacific-island-invasive-species-2-boiga-irregularis-brown-tree |
| Boa constrictor | Puerto Rico | established | **yes** | moderate | Reynolds et al. 2013, Biological Invasions (USGS), "a novel invasion", breeding population at Mayagüez, https://pubs.usgs.gov/publication/70039860. Harm on Puerto Rico not yet measured, so evidence is "moderate". |
| Boa constrictor | Aruba | established | **yes** | strong | Quick et al. 2005, J. Herpetology (diet: native birds, lizards; culling ineffective), https://bioone.org/journals/journal-of-herpetology/volume-39/issue-2/45-04N/Recent-Occurrence-and-Dietary-Habits-of-Boa-constrictor-on-Aruba/10.1670/45-04N.full ; Bushar et al. 2015 |
| California kingsnake *Lampropeltis californiae* | Canary Islands (Gran Canaria) | established | **yes** | strong | EU LIFE+ Lampropeltis ; Spanish invasive species catalogue: family Colubridae, scope Canary Islands, Ibiza and Formentera (RD 1628/2011, 630/2013), https://www.miteco.gob.es/es/biodiversidad/temas/conservacion-de-especies/Colubridae_2013_tcm30-69937.pdf |
| Corn snake *Pantherophis guttatus* | Cayman Islands (Grand Cayman) | established | **yes** | moderate | IUCN GISD: Grand Cayman, mechanism predation, outcome "reduction in native biodiversity", https://www.iucngisd.org/gisd/speciesname/Elaphe+guttata ; Australian Dept of Agriculture pest profile ("established populations in the Cayman Islands"), https://agriculture.gov.au/about/news/pest-profile-corn-snakes (this one did not respond from the build machine) |
| Common wolf snake *Lycodon capucinus* | Christmas Island | established | **yes** | strong | Emery et al. 2021, Conservation Science and Practice (most likely main cause of the native lizard collapse) |
| Brahminy blindsnake *Indotyphlops braminus* | Florida, Hawaii | established | **unknown → not invasive** | moderate | Florida Museum (non-native, since the 1970s, at least 34 counties), https://www.floridamuseum.ufl.edu/florida-snake-id/snake/brahminy-blindsnake/ ; GISD entry has **no impacts recorded**, https://www.iucngisd.org/gisd/speciesname/Ramphotyphlops+braminus ; Hawaii since about 1930 (Pacific Science) |
| Ladder snake *Zamenis scalaris* | Ibiza and Formentera | established | **yes** | strong | Spanish catalogue (Colubridae, Ibiza and Formentera) ; van den Berg & Zawadzki 2023 ; Govern Balear 2025, https://caib.es/webgoib/es/w/el-govern-sol%C2%B7licita-a-l-estat-ampliar-la-catalogaci%C3%B3-de-les-serps-introdu%C3%AFdes-com-a-esp%C3%A8cies-ex%C3%B2tiques-invasores-a-totes-les-illes-balears |
| Horseshoe whip snake *Hemorrhois hippocrepis* | Ibiza, Formentera and Mallorca | established | **yes** | strong | Spanish catalogue (Ibiza, Formentera) ; Govern Balear 2025 ("especially problematic in Mallorca", asks for Mallorca listing) ; Montes et al. via Reptiles Magazine |
| Horseshoe whip snake | Sardinia and Pantelleria | established | **unknown → not invasive** | moderate | Faraone et al. 2020, Acta Herpetologica (most likely brought from North Africa); no source found documenting harm |
| False smooth snake *Macroprotodon mauritanicus* | Mallorca and Menorca | established (ancient) | **unknown → not invasive** | moderate | Enciclopèdia Catalana (introduced in antiquity) ; Govern Balear 2025 treats it as a native exception (not to be listed) |
| Viperine snake *Natrix maura* | Mallorca and Menorca | established (ancient) | **unknown → not invasive** | moderate | Guicking et al. 2006 (introduced, Roman times; preys on the Mallorcan midwife toad) ; Govern Balear 2025 treats it as a native exception. **Contested**: its predation on *Alytes muletensis* is documented, but no authority lists it as invasive, so SnakeList does not call it invasive. |

Invasive filter: **12 before → 9 after**. Removed: Viperine Snake, False Smooth Snake (mauritanicus), Brahminy Blindsnake. All three keep an "Introduced: ..." tag and still appear in the place-based "Introduced" chip.

## What changed, per item

1. **Data.** `data/introduced-status.json`: every entry gains `place` (the label of the matching app-table entry), `origin`, `establishment`, `invasive`, `evidence`, `note`, and `more_sources` where needed. `status` still equals `invasive == 'yes'`. No correct citation was removed. The Brahminy blindsnake's empty `src` was filled (Florida Museum). The Burmese python's extra FWC link was checked and returns 200. App `INVASIVE` / `INTRODUCED` tables gained `est` / `inv`. `tests/invasive-status.js` keeps the JSON, the app table and the cards in step.
2. **Filter.** The logic is unchanged (`st.invasive && !card.dataset.invasive`), but `data-invasive` now holds only the invasive places. The new `data-introduced` holds every introduced place: the quiz's "not here" test and the species generator use it. The quiz question was "invasive somewhere - living wild outside its home range?". It is now "... harming wildlife in a place people brought it to?", and the "No" answers explain "brought to X, but not classed as invasive there".
3. **Cards.** Tag text as above. Its `aria-description` gives the full reason. Clicking an Invasive tag still turns on the Invasive filter; an Introduced tag does nothing (it is not a filter). The place-list card copies use "Invasive here" or "Introduced here".
4. **Species pages** (generator `build_species.py`): `iw()` helper; status block (`.sp-istat`, `IST_CSS` in sp.css, uses the map's own `--in` orange only for "Invasive"); summary sentence "It was introduced by people to X ... but is not classed as invasive there"; key-fact Distribution line; quick "Where it lives"; map legend "Introduced (by people)" unless every place is invasive; "(introduced)" / "(invasive)" in state lists; "Invasive in" filter tag only when invasive. Page fingerprint ignores the new empty `introduced` field (otherwise every page's date changed). 18 species pages and 210 country pages changed (their Invasive filter explanation was wrong).
5. **Map.** New `window.SL_INTRO` {word, inv, sum, count}. It is used by the where-it-lives count and country list, US states list, search caption, pins and their panel, country and province panels (`cp-inv` class; CSS `· introduced here` muted / `· invasive here` rust), area key (`#ak-intro` splits Invasive / Introduced with a one-line meaning), and the Near me note.
6. **Colours / help.** Only existing colours are used. The help sentence was appended to `#newsp-help`; `chip-invasive` and `chip-exotic` got `aria-describedby`.
7. **Map panel grid.** `@media (min-width:641px) { body:not(:has(.globe-stage.full)) #cp-list.cpc-on > .cp-row.cp-sp.cpc-has { height:auto; min-height:var(--cpc-h) } }`. Only built cards grow. The empty placeholder boxes keep the fixed size, so scrolling stays steady. The phone and full-screen sideways strips are unchanged.

## Before / after (docs/evidence/status-v703/)

- Cards: `before/after-ipad-card-pantherophis-guttatus.jpg` (bare "Invasive" → "Invasive in Cayman Islands"), `before/after-p320-card-natrix-maura.jpg` ("Invasive" → "Introduced: Mallorca, Menorca"), `before/after-desk-card-boiga-irregularis.jpg`.
- Filter: `before/after-desk-invasive-filter.jpg`, `before/after-p390-invasive-filter.jpg` (12 → 9), `before/after-ipad-other-filters.jpg` (help line).
- Map: `before/after-map-florida-panel.jpg` and `-ipad.jpg`: "Including 2 invasive" (Brahminy shown as native) → "Including 3 introduced (2 invasive)", plus the buttons no longer covered by the next row. Also `before/after-where-it-lives-hemorrhois.jpg` and `after-map-area-key-braminus.jpg`.
- Species pages: `before/after-species-natrix-range-390.jpg`, `before/after-species-hemorrhois-1366.jpg`, `after-species-hemorrhois-320.jpg`.

All files are JPEG and under 200 KB.

## Tests (run on the final build, one at a time)

| Test | Result |
|---|---|
| tests/invasive-status.js (new) | 41 pass / 0 fail. Covers data consistency, chip count 9, filter results, tags at 1366 and 320, no tag overlap, help line, where-it-lives sheet, map search caption, Florida panel rows and count, area key for the Brahminy blindsnake and Burmese python, species page blocks, 320 px no sideways scroll, no page errors. |
| map-see-area | 76 / 0 |
| map-place-species | 11 / 0 |
| country-card | 38 / 0 |
| species-v698 | 178 / 0 |
| species-v679 | 247 / 0 |
| new-filters | 85 / 2. Same 2 failures on the base build: phone "no horizontal overflow (scrollWidth 980)". The test serves `snakelist-synced.html`, which has no viewport meta. |
| map-v679 | 47 / 3. Same 3 failures on the base build (sighting card size and phone sheet). |

Other checks: card tag vs button overlap measured at 1366, 1194x834 (mouse and touch), 834x1194, 390 and 320, with no overlap in the checklist grid. The overlap was in the Map's place-panel grid and is fixed (see above). No console errors.

## Unfinished / uncertain

- **Viperine snake on Mallorca** is contested. Its predation on the Mallorcan midwife toad is documented, but the Balearic Government treats it (and *Macroprotodon*) as native, so it is not called invasive. If Eduardo wants, it could be shown as "impact documented, not officially invasive".
- **Boa constrictor in Puerto Rico** is marked invasive on the strength of the USGS "invasion" paper. Its harm there has not been measured (evidence "moderate").
- **African rock python**: invasive per FWC, but establishment is not confirmed (shown as "Establishment not confirmed").
- **Range data, not changed:** the Brahminy blindsnake's card range lists many countries where it is itself introduced (worldwide in plant pots). Only Florida and Hawaii are in the introduced table, so elsewhere it still counts as "native" in SnakeList's records. The horseshoe whip snake's published-distribution text still lists "southern Sardinia and Pantelleria" among native places, and the species-page map paints all of Italy orange until "Show states" is pressed. Both predate this round.
- Other introduced populations mentioned in species accounts (boa on Cozumel and St Croix, *Nerodia* in California, Aesculapian snake in Britain, golden flying snake in Singapore, corn snake elsewhere in the Caribbean) are not in the per-area table. Their labels now say "Introduced", and none was added without a researched source.
- The Australian corn-snake pest profile URL did not respond from this machine (it appeared in search results). Three usgs.gov URLs return 403 to scripts, as before.
