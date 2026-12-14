# Reproduction + Venom & poison filters (v7.06 helper "sci-filters")

Status: **TESTED - NOT DEPLOYED** (worktree branch; no version bump; not pushed).

Eduardo (11): "In filters there should be poisonous as a filter next to venomous, there should also be non poisonous" + his full spec
(Reproduction category, Venom & Poison category, sourced per species, never from the family alone, Unknown when evidence is missing,
design B buttons, AND between categories / OR within, species-page facts, simple explanations, tests, evidence).

## Classification

| Part | Verdict | Reason / change |
|---|---|---|
| Venomous / Non-venomous chips (were in Characteristics) | MOVE, KEEP logic | Moved into the new **Venom & poison** section with the same ids (`chip-venom`, `chip-nonvenom`), the same data (`data-venomous`, data/venom-status.json) and the same colours. Old saved filters, bookmarks and `?f=chip-venom` links still work (tested). One intentional change: picking both now means "either" (OR within a group) instead of one switching the other off. |
| Poisonous / Non-poisonous | NEW | Venom & poison section, second group. Data: data/sci-status.json. |
| Reproduction: Lays eggs / Gives birth to live young / Unknown | NEW | Own section. |
| Characteristics section | KEEP (minus the two chips) | "Hunting" group heading kept; "Venom" heading removed (its chips moved). |
| Design B look | KEEP, extended | New chips added to `tools/filter_style_options.py` (MAP, SEC_ICON, SEC_HUE) from B's existing, already contrast-checked palette: Poisonous purple, Non-poisonous sky, Lays eggs gold (warm amber), Live young teal, Unknown slate; Venom & poison section rose with a drop icon, Reproduction teal with an egg icon. Picked = solid fill, **no tick** (Eduardo's live rule beats the "clear checkmarks" line in the new spec), labels centred. |
| "?" help | KEEP pattern | The site's existing section "?" (`.sl-fhelp`) shows the explanations; no hover `title` tooltips. |
| Species pages | EXTEND | Key fact "Reproduction" now says Lays eggs / Gives birth to live young as a link to `../?f=chip-eggs` / `chip-live`, with sources; new key fact "Poison" when known; Reproduction section gets "How it reproduces" (+ ovoviviparous note where a source says so, + estimate note for genus-level); Venom and safety section gets a "Poison" part on every living species. |

## The rule for combining
Within a group any picked button matches (OR); groups and sections must all match (AND). Venom and Poison are two groups inside one
section, because "venomous and poisonous are not opposites": Venomous + Poisonous = snakes that are both (14 keelbacks), not every
venomous snake. Shown in the section (always visible): "Picking two buttons in one group shows snakes with either. Different groups
and sections must all match: Venomous + Poisonous shows snakes that are both."
(This reads Eduardo's "OR within a category" with Venom and Poison as two sub-groups. With a single OR across all four buttons,
Venomous + Poisonous would just list every venomous snake, which is the mistake the spec warns about.)

## Data: what each value means and where it comes from
Generator: `tools/sci_status.py` (writes data/sci-status.json and the compact `<script id="sci-data">` lists the checklist reads).
Fetcher: `tools/sci_status_fetch.py` (The Reptile Database cache, data/sci-status-rdb.json). Per species: `value`, `level`
(species | genus), `src`, and the evidence text.

**Reproduction** - never assigned from the family:
1. SnakeList's own sourced species accounts (data/species-info, facts.reproduction) - species level.
2. The Reptile Database species account, "Reproduction" row - species level.
3. Rows marked "(manual imputation, fide Zimin et al. 2022)" = estimated from relatives in that study, not observed: kept, but
   **level genus**, cited to Zimin et al. 2022 and shown on the page as an estimate. ("(not imputed, fide Zimin...)" = documented, species level.)
4. "X or Y (Tinkle & Gibbons 1977)", "presumably", and rows where the two modes contradict each other without a caveat -> Unknown
   (Pseudechis colletti / papuanus / butleri / guttatus / weigeli "oviparous (ovoviviparous)", Rhinoplocephalus bicolor, Argyrophis
   diardii / muelleri, Cacophis krefftii, Xenodermus javanicus). Python regius: the database row is "oviparous or viviparous", its
   SnakeList account says it lays eggs -> eggs (account). One row read by hand (RDB_FIX): Leptodeira annulata (row says oviparous;
   "give birth" later refers to sperm storage).
5. "both" only where a source documents both modes in the species: Helicops angulatus.
6. Ovoviviparous counts as live young; the page note appears only where The Reptile Database uses the word (or the account says the eggs
   hatch inside the mother) - 622 species.

**Poison** - toxins in the snake's own body that harm an animal that eats or bites into it:
- Poisonous (15, species level, primary literature): Rhabdophis tigrinus (Hutchinson et al. 2007; Takeuchi et al. 2018), R. ceylonensis,
  plumbicolor, rhodomelas, flaviceps, subminiatus, adleri, callichroma, himalayanus, nigrocinctus (Takeuchi et al. 2018 Table 1; Anita et
  al. 2025), R. nuchalis, pentasupralabialis, leonardi (firefly toxins, Yoshida et al. 2020), R. chiwen (Fukuda et al. 2025), and
  Thamnophis sirtalis (newt tetrodotoxin kept in the liver, Williams et al. 2004 - only populations that eat the newts). R. adleri: Table 1
  lists glands (citing Mori et al. 2016) but an older diagnosis quoted by The Reptile Database says none - kept poisonous with that note.
- Non-poisonous: glands reported absent (R. chrysargos, conspicillatus, spilogaster; Fowlea melanzostus, Xenochrophis trianguligerus,
  Tropidonophis mairii, T. doriae - Takeuchi 2018, Anita 2025) and species with a SnakeList sourced account that reports no toxin glands,
  no stored toxins and no toxic prey. **Not** assumed from being non-venomous.
- Unknown: everything else, including accounts that say the snake eats toads or newts (whether it keeps the toxins is not studied in
  SnakeList's sources: e.g. hognose snakes, grass snakes, Xenodon), Rhabdophis species with gland status unknown or disputed in Table 1.
- Venomous snakes are not made poisonous: of 1,428 venomous cards, 14 are poisonous (all keelbacks).

**Venom** is unchanged: data/venom-status.json (presence of venom delivered by a bite), the app's #harm-data for danger to people
(medical significance) - three separate things. Rear-fanged snakes stay "mildly venomous", never "harmless".

### Coverage (4,273 species cards)
| Field | Species level | Genus level (estimate, Zimin et al. 2022) | Unknown |
|---|---|---|---|
| Reproduction | 3,279 (eggs 2,592, live young 686, both 1) | 87 (eggs 70, live 17) | 907 |
| Poison | 220 (poisonous 15, non-poisonous 205) | 0 | 4,053 |

Reproduction sources behind the species-level values: Reptile Database only 3,076; account + Reptile Database (agreeing) 199; account only 4.
The Reptile Database: 4,273 pages requested, 3,774 found under SnakeList's name, 3,379 with a Reproduction row. 499 not found (newer /
different names, e.g. the Australian Anilios blind snakes, and the fossil-only species) stay Unknown.

## Sources tried
| Source | Result |
|---|---|
| The Reptile Database species pages | **Worked** - fetched all 4,273 (3 workers, ~1 req/s each), 14 Dec 2026. |
| Its synonym search (to find renamed species) | Did not work (the advanced search ignores the synonym field; the quick search needs a session). |
| Wikidata "mode of reproduction" (P13318) | Worked, useless: used on ~50 items in the whole of Wikidata, none of our snakes. |
| Wikipedia text | Blocked: the API answered 429 "too many requests" from this network. |
| PubMed / Europe PMC / Crossref | Worked: verified every poison paper and the Zimin et al. 2022 citation; read Takeuchi 2018 Table 1, Anita 2025 tables, Yoshida 2020 full text, and the abstracts of Williams 2004 and Fukuda 2025. |
| GBIF name match | Worked, but gives the same names as SnakeList for the not-found species, so it could not map them. |

## Evidence
`docs/evidence/scifilters-v706/`:
- before/after filter panel: `before-filters-desktop-light.jpg` / `after-...`, `...-desktop-dark.jpg`, `...-phone390.jpg`
- before/after species pages: `...-species-boa-constrictor.jpg`, `...-species-tiger-keelback-rhabdophis-tigrinus.jpg`, `...-species-indian-cobra-naja-naja.jpg`
- side by side: `compare-filters-desktop-light.jpg`, `compare-filters-desktop-dark.jpg`, `compare-filters-phone390.jpg`, `compare-species-*.jpg`
- `demo-counts-strip.jpg` (+ `sci-demo-counts.json`): counts at each step, measured by the test on the final build:
  Venomous + Live young + Australia = 4,273 > 1,428 > 456 > 74; Non-venomous + Lays eggs + Green = 4,273 > 2,845 > 1,935 > 120
- test shots `test-*.jpg` (phone 390 and 320 with picks, dark mode with picks, the Australia demo, the Python page)

## Tests
Final build (14 Dec 2026), local server, one test at a time, `PAGE=index.html`:

| Test | Result |
|---|---|
| tests/sci-filters-v706.js (new) | 82 passed, 0 failed |
| tests/new-filters.js | 87 passed, 0 failed |
| tests/shell-v698.js | ALL PASSED (updated: opens the Venom & poison section before tapping Venomous in the phone sheet) |
| tests/species-v704.js | 266 passed, 0 failed |
| tests/ui-v704.js | 718 passed, 0 failed (interim build; updated: the three new chips added to its button list) |
| tests/mobile.js | 72 passed, 1 failed (interim build): "an hour later: the opening plays as usual" - the opening animation, not filters; not confirmed whether it also fails on the base build |

## Limits (honest)
- 907 species (21%) have no reproduction value: no Reptile Database row, a renamed species, or a contradictory row. Fossils are always Unknown.
- 87 values are published estimates from relatives (marked "genus level" and on the page), not observations of the species.
- Poison is unknown for 95% of snakes, because almost none have been studied for it. Non-poisonous is shown only where SnakeList checked
  (sourced accounts + gland studies), so the Non-poisonous button lists 205 snakes, not "all the others".
- Thamnophis sirtalis is poisonous only where it eats toxic newts; the page says so.
- The Reptile Database rows were parsed by rules (all mixed rows were listed and read; see `_conflicts` in data/sci-status.json); a row
  that is itself wrong in the database would be wrong here too.
- The ovoviviparous / viviparous distinction is not a filter (Eduardo: keep filters simple); it is on the species pages.
