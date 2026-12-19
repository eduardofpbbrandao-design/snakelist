# Catalog p19: living snake species reconciled with The Reptile Database

Checklist rows: D19-CAT-LIVING, D19-CAT-PAGES (living species), D19-CAT-COUNTS, D19-CAT-SEARCH, D19-CAT-USERDATA,
D19-CAT-WORKFLOW, D19-CAT-PHOTOS. Status: TESTED - NOT DEPLOYED (worktree branch, merged and published by the lead).

Reference: **The Reptile Database (RDB), checklist of 19 December 2026** - 4,252 snake species (the RDB statistics page,
October 2026). Snapshot of names, authorities and years only (no RDB text): `data/taxonomy/rdb-snakes-2026-12-19.json`.
Review report (what the script found before any decision): `docs/quality/taxonomy-2026-12-19.md` + `data/taxonomy/review-2026-12-19.json`.
What was applied (the approved file): `data/taxonomy/approved-2026-12-19.json`. Result index: `data/taxonomy/names.json`.

## Counts, before and after (all computed from the card data)

| | before (base 394b9b475) | after |
|---|---|---|
| cards in the app | 4,273 | 4,459 |
| extinct or fossil cards (EXTINCT list + fossil list) | 175 | 175 |
| **living species** (cards minus extinct/fossil) | **4,098** | **4,284** |
| families | 37 | 38 (Cyclocoridae added) |
| living cards whose name RDB uses exactly | 3,769 | 4,247 |
| living cards not on the RDB list (kept, flagged) | 329 unresolved | 37 |

**Where 4,098 came from:** it was already computed from the data (4,273 cards minus 175 extinct/fossil cards,
`tools/build_about_stats.gone_ids`), not typed in. It was smaller than RDB's 4,252 because 268 accepted species had no
card, while 329 living cards used names RDB no longer accepts (old genus, old spelling, synonyms of other cards).

**Change:** 4,098 - 81 duplicates merged + 267 species added = 4,284. 4,459 = 4,273 - 81 + 267.
The app, the species index, the home page and `about/stats.json` all read the same computed number; the species
index now says "4,247 of SnakeList's 4,284 living species are names on that list; the other 37 are kept while their
names are reviewed." "N cards loaded" is never shown as the species total.

## Every RDB name accounted for (4,252)

| | species |
|---|---|
| exact name match with an existing card | 3,769 |
| matched by renaming an existing card (incl. 2 lump targets) | 211 |
| added as new cards | 267 |
| recently extinct species RDB still counts, which SnakeList lists as extinct (*Bolyeria multocarinata*, *Clelia errabunda*, *Borikenophis sanctaecrucis*, *Erythrolamprus cursor*, *Erythrolamprus perfuscus*) | 5 |
| **total** | **4,252** |

All 329 unmatched living cards are accounted for: 211 renamed + 81 merged + 37 kept and flagged.

## Classification (what each class means and what was done)

| class | count | done |
|---|---|---|
| renamed - genus move | 175 (+1 genus move + now part of another species) | card keeps its id; shown scientific name = accepted name; old name searchable; page URL unchanged |
| renamed - spelling / gender ending | 28 | same |
| renamed - now part of another species (lumped, no card for the accepted species yet) | 7 | same |
| true duplicate (card name is an RDB synonym of a species that already has a card) | 81 | card removed with `tools/remove_cards.py`; `SL_ALIAS` moves Seen / Want to see / Following / notes / favourites / sightings / photos to the kept card; old page redirects |
| genuinely missing (accepted in RDB, no card) | 267 | added at the END of the card list (habitat bitsets stay valid) |
| not recognised by RDB, no synonym line found | 37 | kept and flagged (list below), nothing deleted |
| wrong living/extinct | 5 | no change: they are the recently extinct species above; SnakeList keeps them in Extinct |

The review script proposed 208 renames, 5 lumps, 78 duplicates, 268 missing and 38 flagged. Manual decisions in the
approved file (each from the RDB synonym lists): *Fowlea melanozostus* renamed to *Fowlea melanzosta* (spelling,
instead of adding a second card); *Lycodon flavozonatus* renamed to *Dinodon flavozonatus*, with *Lycodon meridionalis*
and *Lycodon meridionale* merged into it; *Pareas xuelinensis* renamed to *Pareas yunnanensis*, with *Pareas geminatus*
merged into it.

Facts on added cards come only from RDB: authority + year, family (SnakeList's family for the genus when SnakeList has
the genus, else RDB's), countries mapped to SnakeList's country names (provinces never guessed), an English common name
only when RDB lists one (otherwise the scientific name is shown), the original description and the RDB url as references.
Type (colubrid, viper, ...) and venom status follow SnakeList's majority for the genus (else the family), like every
earlier added species (`tools/new_species.py derive`). Overrides with reasons are in the approved file:
*Boaedon subniger* (Somalia), *Lampropeltis floridana* (United States), *Ophiophagus salvatana* (Philippines) - RDB's
distribution text did not map automatically; the 8 Cyclocoridae species (a family new to SnakeList: *Cyclocorus
lineatus*, *C. nuchalis*, *Hologerrhum dermali*, *H. philippinum*, *Levitonius mirus*, *Myersophis alpestris*,
*Oxyrhabdium leporinum*, *O. modestum*) are type "Other", not venomous, flagged for review.

## Search, pages and user data

- Search: the app's search text for each card now also includes its RDB synonyms (`#taxo-data`, from names.json), so
  old names (*Lycodon fasciatus*), new names (*Dinodon fasciatus*), common names, genus and family all find the card.
- Species pages: every renamed card keeps its page URL; merged cards' pages (both `<id>.html` and old
  `<common-name>-<id>.html`) redirect to the kept card (noindex + canonical). Each living page's Classification shows
  "Taxonomy: The Reptile Database, checklist of 19 December 2026 (4,252 snake species, October 2026 statistics)",
  the former SnakeList name or merged cards, and the original description.
- User data: Seen / Want to see / Following / notes / favourites / pinned / sightings / sighting photos are keyed by
  card id. Renames keep the id, so nothing moves. Merges use the existing `SL_ALIAS` migration (local data on load,
  backups on import, cloud merge). Tested in `tests/catalog-p19.js` part D.

## Repeatable workflow

`tools/taxonomy_sync.py` (usage in its header): `snapshot` (dated RDB name list) -> `compare` (review report, nothing
applied) -> a person copies the agreed items into `data/taxonomy/approved-<date>.json` -> `apply` (only that file) ->
`python3 tools/taxonomy_photos.py` (photos for added species) -> `python3 build-site.py`. RDB pages are fetched at most
one per second and cached.

## Photos for added species

`tools/taxonomy_photos.py`: iNaturalist, exact species name, research-grade observations, photo licence CC0 or CC BY
only (the repo licence policy), attribution kept in the photo index and `data/photo-licences.json`; otherwise the
normal placeholder. Result in `data/taxonomy/photos-2026-12-19.json`: **86 of 267** have a photo, **181** show the
placeholder (listed at the end).

## Uncertain items (for review, not guessed)

- 37 kept-and-flagged cards (list below): RDB lists neither the name nor a synonym line that resolves it. Some are
  probably valid newer descriptions not yet on the October list; some are old names (e.g. *Coluber ibiboboca*: RDB's
  original name is *Elaps ibiboboca*, probably *Micrurus ibiboboca*). None were deleted.
- Cyclocoridae venom status and type: set "not venomous / Other" with a flag; no SnakeList genus to copy from.
- RDB English names are copied as RDB writes them (capitalisation and alternative names included).
- *Acanthophis wellsi* HOSER, 1998 is accepted by RDB, so it was added like any other accepted name.
- Data that was already odd before this work (e.g. a renamed card with continents "Asia · Europe") was not changed.

## Performance (gzip server, `tools/perf/measure.js`, 3 runs, median; shared 4-core machine, so +-10% is noise)

| | before | after |
|---|---|---|
| index.html size (raw / gzip -9) | 8,016,424 / 1,718,862 bytes | 8,207,515 / 1,743,778 bytes (+2.4% / +1.5%) |
| phone (slow 4G, 4x CPU) | FCP 2944 ms, LCP 8032, usable 22809, CLS 0.002, TBT 9071, DCL 22451 | FCP 2728 ms, LCP 6408, usable 20326, CLS 0.000, TBT 7760, DCL 20017 |
| desktop | FCP 848 ms, LCP 1016, usable 3918, TBT 1711, DCL 3567 | FCP 812 ms, LCP 812, usable 3529, TBT 806, DCL 2138 |

186 more cards and the synonym index (+25 KB gzipped) did not measurably slow the page; the "after" runs being faster
is machine noise, not an improvement claimed by this work. `tests/perf-p18.js` passes (18/18).

## Tests (local server, after `python3 build-site.py`)

| test | result |
|---|---|
| tests/catalog-p19.js (new: counts, added species search/page/photo, renamed old+new name, saved lists survive renames and merges) | 56 passed, 0 failed |
| tests/shell-v698.js (all widths) | 173 passed, 0 failed |
| tests/mobile-p18.js | 221 passed, 0 failed |
| tests/home-p17.js | 17 passed, 0 failed |
| tests/achievements-v680.js | 82 passed, 0 failed |
| tests/data-seo.js | 40 passed, 0 failed (A-Z page sentence reworded so RDB's 4,252 is not read as SnakeList's total) |
| tests/filters-p17.js | 41 passed, 0 failed (expectation "4,2xx species" -> "4,xxx species": the list grew to 4,459) |
| tests/filters2-p18.js | 38 passed, 0 failed (expectation "Colubridae 2,0xx" -> "2,xxx": now 2,182) |
| tests/perf-p18.js | 18 passed, 0 failed |
| tests/home-search-v679.js | 59 passed, 9 failed - all 9 are HS3 filter-colour checks that fail the same way on the base commit; HS7 now expects 5 snakes named Arizona (*Arizona occidentalis* added) |
| tests/data-safety.js | 64 passed, 5 failed - same 5 failures on the base commit (Christmas decoration is on during the season; date-dependent) |
| tests/sci-filters-v706.js | 8 failed - the base commit fails the same 8 checks plus one more (colour/tick and combination-rule checks, unrelated) |

## Lists

### Added (267 accepted living species, new cards at the end of the list)

| card id | accepted name + authority | family | countries | English name (RDB) | photo |
|---|---|---|---|---|---|
| acanthophis-wellsi | *Acanthophis wellsi* HOSER, 1998 | Elapidae | Australia | - | yes: dhfischer, CC-BY |
| achalinus-dabieshanensis | *Achalinus dabieshanensis* ZHANG, LIU, HUANG, HU, YU, SUN, ZHANG, WEN & ZHANG, 2023 | Xenodermidae | China | Dabie Mountains Odd‐scaled Snake, Dabie Mountain Burrowing Snake | no (placeholder) |
| achalinus-jianghuaensis | *Achalinus jianghuaensis* HUANG, LIU, ZHANG & WU, 2024 | Xenodermidae | China | - | yes: camellia_l, CC-BY |
| achalinus-nanshanensis | *Achalinus nanshanensis* LI, ZHU, XIAO, WU, YANG, ZHANG & MO, 2024 | Xenodermidae | China | Nanshan odd-scaled snake | no (placeholder) |
| achalinus-quangi | *Achalinus quangi* PHAM, PHAM, LE, NGO, ONG, ZIEGLER & NGUYEN, 2023 | Xenodermidae | Vietnam | Quang’s Odd-Scaled Snake | no (placeholder) |
| achalinus-sheni | *Achalinus sheni* MA, XU, QI, WANG, TANG, HUANG & JIANG, 2023 | Xenodermidae | China | Shen’s Odd-scale Snake, Shen’s Burrowing Snake | no (placeholder) |
| achalinus-vanhoensis | *Achalinus vanhoensis* HA, ZIEGLER, SY, LE, NGUYEN & LUU, 2022 | Xenodermidae | Vietnam | Van Ho burrowing snake | no (placeholder) |
| ahaetulla-flavescens | *Ahaetulla flavescens* (WALL, 1910) | Colubridae | Bhutan, India, Myanmar | Yellow whip snake | yes: chintan sheth, CC-BY |
| ahaetulla-fusca | *Ahaetulla fusca* (DUMÉRIL, BIBRON & DUMÉRIL, 1854) | Colubridae | Cambodia, Myanmar, Thailand, Vietnam | Dark Whip Snake | yes: Noah Kirkland, CC-BY |
| ahaetulla-longirostris | *Ahaetulla longirostris* MIRZA, PATTEKAR, VERMA, STUART, PURKAYASTHA, MOHAPATRA & PATEL, 2024 | Colubridae | India | Long-snouted vine snake | no (placeholder) |
| anguiculus-dicaprioi | *Anguiculus dicaprioi* MIRZA, BHARDWAJ, PAL, LALREMSANGA, VOGEL, CAMPBELL & PATEL, 2024 | Colubridae | India | DiCaprio’s Himalayan snake | no (placeholder) |
| apostolepis-quinquelineata | *Apostolepis quinquelineata* BOULENGER, 1896 | Colubridae | Brazil, French Guiana | Guyana Burrowing Snake | no (placeholder) |
| apostolepis-rondoni | *Apostolepis rondoni* AMARAL, 1925 | Colubridae | Brazil | Rondônia Blackhead | no (placeholder) |
| arizona-occidentalis | *Arizona occidentalis* BLANCHARD, 1924 | Colubridae | Mexico, United States | arenicola: Texas Glossy Snake | yes: Ken-ichi Ueda, CC-BY |
| aspidomorphus-dimorphus | *Aspidomorphus dimorphus* KRAUS, 2025 | Elapidae | Papua New Guinea | - | no (placeholder) |
| atractus-arangoi | *Atractus arangoi* PRADO, 1940 | Colubridae | Colombia | Brown Ground Snake, Big Ground Snake | no (placeholder) |
| atractus-dativus | *Atractus dativus* PASSOS, MENESES-PELAYO, RAMOS, MARTINS, MACHADO, LOPES, BARRIO-AMORÓS & LYNCH, 2024 | Colubridae | Colombia | - | no (placeholder) |
| atractus-muisca | *Atractus muisca* PASSOS, MENESES-PELAYO, RAMOS, MARTINS, MACHADO, LOPES, BARRIO-AMORÓS & LYNCH, 2024 | Colubridae | Colombia | - | no (placeholder) |
| atractus-nemosophis | *Atractus nemosophis* ESQUEDA, ROJAS-RUNJAIC, PRUDENTE, BAZÓ, NAVARRETE, CARMARGO-SILLET, ORTIZ, CORREA, GUERRERO & URRA, 2025 | Colubridae | Venezuela | - | no (placeholder) |
| atractus-pearti | *Atractus pearti* PASSOS, MENESES-PELAYO, RAMOS, MARTINS, MACHADO, LOPES, BARRIO-AMORÓS & LYNCH, 2024 | Colubridae | Colombia | - | no (placeholder) |
| atractus-tritono | *Atractus tritono* PASSOS, MENESES-PELAYO, RAMOS, MARTINS, MACHADO, LOPES, BARRIO-AMORÓS & LYNCH, 2024 | Colubridae | Colombia | - | no (placeholder) |
| atractus-uroborus | *Atractus uroborus* PASSOS, MENESES-PELAYO, RAMOS, MARTINS, MACHADO, LOPES, BARRIO-AMORÓS & LYNCH, 2024 | Colubridae | Colombia | - | no (placeholder) |
| atractus-xaxi | *Atractus xaxi* ESQUEDA, ROJAS-RUNJAIC, PRUDENTE, BAZÓ, NAVARRETE, CARMARGO-SILLET, ORTIZ, CORREA, GUERRERO & URRA, 2025 | Colubridae | Venezuela | - | no (placeholder) |
| boa-sigma | *Boa sigma* (SMITH, 1943) | Boidae | Mexico | Mexican West Coast Boa Constrictor | yes: Francisco Farriols Sarabia, CC-BY |
| boaedon-arabicus | *Boaedon arabicus* PARKER, 1930 | Lamprophiidae | Yemen | Arabian House Snake | no (placeholder) |
| boaedon-broadleyi | *Boaedon broadleyi* HALLERMANN & HAWLITSCHEK, 2025 | Lamprophiidae | Ethiopia | - | no (placeholder) |
| boaedon-montanus | *Boaedon montanus* TRAPE, MEDIANNIKOV, HINKEL & HINKEL, 2022 | Lamprophiidae | Kenya, Rwanda, South Sudan, Sudan, Uganda | - | yes: Jiro Iguchi, CC-BY |
| boaedon-subniger | *Boaedon subniger* HALLERMANN & HAWLITSCHEK, 2025 | Lamprophiidae | Somalia | - | no (placeholder) |
| boiga-ranawanei | *Boiga ranawanei* SAMARAWICKRAMA, SAMARAWICKRAMA, WIJESENA & ORLOV, 2005 | Colubridae | Sri Lanka | Ranawana’s Cat Snake | yes: Thisula Shehan, CC-BY |
| bothriechis-hussaini | *Bothriechis hussaini* ARTEAGA, PYRON, BATISTA, VIEIRA, MENESES-PELAYO, SMITH, BARRIO-AMORÓS, KOCH, AGNE, VALENCIA, BUSTAMANTE & HARRIS, 2024 | Viperidae | Ecuador, Peru | Hussain’s Eyelash-Pitviper | no (placeholder) |
| bothriechis-khwargi | *Bothriechis khwargi* ARTEAGA, PYRON, BATISTA, VIEIRA, MENESES-PELAYO, SMITH, BARRIO-AMORÓS, KOCH, AGNE, VALENCIA, BUSTAMANTE & HARRIS, 2024 | Viperidae | Colombia | Khwarg’s Eyelash-Pitviper. | no (placeholder) |
| bothriechis-klebbai | *Bothriechis klebbai* ARTEAGA, PYRON, BATISTA, VIEIRA, MENESES-PELAYO, SMITH, BARRIO-AMORÓS, KOCH, AGNE, VALENCIA, BUSTAMANTE & HARRIS, 2024 | Viperidae | Colombia | Klebba’s Eyelash-Pitviper | yes: Miguel José Lengua Hernández, CC-BY |
| bothriechis-nigroadspersus | *Bothriechis nigroadspersus* (STEINDACHNER, 1870) | Viperidae | Colombia, Costa Rica, Guatemala, Honduras, Mexico, Nicaragua, Panama | Central Ameri- can Eyelash-Pitviper | yes: no rights reserved, CC0 |
| bothriechis-nitidus | *Bothriechis nitidus* (GÜNTHER, 1859) | Viperidae | Ecuador | Ecuadorian Eyelash-Pitviper | yes: Jackie T, CC-BY |
| bothriechis-rahimi | *Bothriechis rahimi* ARTEAGA, PYRON, BATISTA, VIEIRA, MENESES-PELAYO, SMITH, BARRIO-AMORÓS, KOCH, AGNE, VALENCIA, BUSTAMANTE & HARRIS, 2024 | Viperidae | Colombia, Ecuador | Rahim’s Eye- lash-Pitviper | no (placeholder) |
| bothriechis-rasikusumorum | *Bothriechis rasikusumorum* ARTEAGA, PYRON, BATISTA, VIEIRA, MENESES-PELAYO, SMITH, BARRIO-AMORÓS, KOCH, AGNE, VALENCIA, BUSTAMANTE & HARRIS, 2024 | Viperidae | Colombia | Shah’s Eyelash-Pitviper | yes: desertnaturalist, CC-BY |
| bothriechis-torvus | *Bothriechis torvus* (POSADA-ARANGO, 1889) | Viperidae | Colombia, Panama | Birri Eyelash-Pitviper | no (placeholder) |
| brachyophis-cornii | *Brachyophis cornii* SCORTECCI, 1932 | Atractaspididae | Somalia | - | no (placeholder) |
| brachyophis-krameri | *Brachyophis krameri* LANZA, 1966 | Atractaspididae | Somalia | Kramer’s Short Snake | no (placeholder) |
| brachyorrhos-albus | *Brachyorrhos albus* (LINNAEUS, 1758) | Homalopsidae | Indonesia | Seram Short-tailed Snake | no (placeholder) |
| buhoma-marlieri | *Buhoma marlieri* (LAURENT, 1956) | Pseudoxyrhophiidae | Burundi, Rwanda, Uganda | Marlier's Forest Snake | no (placeholder) |
| bungarus-sagittatus | *Bungarus sagittatus* AKSORNNEAM, RUJIRAWAN, YODTHONG, SUNG & AOWPHOL, 2024 | Elapidae | Thailand | - | no (placeholder) |
| bungarus-wanghaotingi | *Bungarus wanghaotingi* POPE, 1928 | Elapidae | China, Laos, Myanmar, Vietnam | Many-banded Krait | no (placeholder) |
| calamaria-annamensis | *Calamaria annamensis* BOURRET, 1937 | Colubridae | Vietnam | Collared Reed Snake | no (placeholder) |
| calamaria-berezowskii | *Calamaria berezowskii* GÜNTHER, 1896 | Colubridae | China | Berezowski’s Reed Snake | no (placeholder) |
| calamaria-jinggangensis | *Calamaria jinggangensis* CAI, JIANG, WU, HUANG, FEI & DING, 2023 | Colubridae | China | Jinggang Reed Snake | no (placeholder) |
| calamaria-synergis | *Calamaria synergis* ZHANG, XU, NGUYEN, POYARKOV, VOGEL, WANG & HUANG, 2025 | Colubridae | China | - | no (placeholder) |
| chironius-cochranae | *Chironius cochranae* HOGE & ROMANO, 1969 | Colubridae | Brazil, Guyana, Suriname, Trinidad and Tobago, Venezuela | South American Sipo | no (placeholder) |
| chironius-dracomaris | *Chironius dracomaris* SUDRÉ, ANDRADE-JUNIOR, FOLLY, AZEVEDO, ÁVILA, CURCIO, SALES NUNES & PASSOS, 2024 | Colubridae | Brazil | - | no (placeholder) |
| chironius-nigelnoriegai | *Chironius nigelnoriegai* JADIN, JOWERS, BLAIR, LUDWIG, SALGADO-IRAZABAL & MURPHY, 2024 | Colubridae | Trinidad and Tobago | Trinidad Sipo, Trinidadian Sipo | yes: Nicholas, CC-BY |
| chironius-whipala | *Chironius whipala* QUINTEROS-MUÑOZ, GÓMEZ-MURILLO, CAMACHO-BADANI, AGUAYO, CARPIO-REAL, PÉREZ, MARCA, GONZALES & TORRES-CARVAJAL, 2024 | Colubridae | Bolivia, Peru | Whipala Sipos, Whipala snakes | yes: desertnaturalist, CC-BY |
| colubroelaps-adleri | *Colubroelaps adleri* POYARKOV, BRAGIN & NGUYEN, 2024 | Colubridae | Vietnam | Adler’s lace snake | no (placeholder) |
| crotalus-brunneus | *Crotalus brunneus* HARRIS & SIMMONS, 1978 | Viperidae | Mexico | Oaxacan Pygmy Rattlesnake | no (placeholder) |
| crotalus-exiguus | *Crotalus exiguus* CAMPBELL & ARMSTRONG, 1979 | Viperidae | Mexico | Guerreran Pygmy Rattlesnake | no (placeholder) |
| cyclocorus-lineatus | *Cyclocorus lineatus* (REINHARDT, 1843) | Cyclocoridae | Philippines | Reinhardt's Lined Snake | yes: Mark Bulahao, CC-BY |
| cyclocorus-nuchalis | *Cyclocorus nuchalis* TAYLOR, 1923 | Cyclocoridae | Philippines | Southern Triangle-spotted Snake | yes: Casey Clark G. Sumalinog, CC-BY |
| dasypeltis-loveridgei | *Dasypeltis loveridgei* MERTENS, 1954 | Colubridae | Namibia, South Africa | Dwarf Egg Eater | no (placeholder) |
| demansia-cyanochasma | *Demansia cyanochasma* NANKIVELL, MARYAN, BUSH & HUTCHINSON, 2023 | Elapidae | Australia | - | yes: Steve Doyle, CC-BY |
| dendrelaphis-anthracina | *Dendrelaphis anthracina* KRAUS, 2025 | Colubridae | Papua New Guinea | - | no (placeholder) |
| dendrelaphis-atra | *Dendrelaphis atra* KRAUS, 2025 | Colubridae | Papua New Guinea | - | no (placeholder) |
| dendrelaphis-melanarkys | *Dendrelaphis melanarkys* KRAUS, 2025 | Colubridae | Papua New Guinea | - | no (placeholder) |
| dendrelaphis-roseni | *Dendrelaphis roseni* KRAUS, 2025 | Colubridae | Papua New Guinea | - | no (placeholder) |
| dendrelaphis-thasuni | *Dendrelaphis thasuni* ATTHANAGODA, DA SILVA, VOGEL, UDAYANGA, BANDARA, MADAWALA, GRISMER & KARUNARATHNA, 2025 | Colubridae | Sri Lanka | Thasun’s Bronzeback | no (placeholder) |
| dinodon-calcarophilus | *Dinodon calcarophilus* VOGEL, BRAGIN, POYARKOV & NGUYEN, 2025 | Colubridae | Vietnam | Limestone Wolf Snake | no (placeholder) |
| dinodon-duytan | *Dinodon duytan* NGUYEN, POYARKOV & VOGEL, 2025 | Colubridae | Vietnam | - | no (placeholder) |
| dinodon-latifasciatus | *Dinodon latifasciatus* NGUYEN, LEE, JIANG, DING, CHIT, POYARKOV & VOGEL, 2025 | Colubridae | China, Myanmar | East himalayan Banded Wolf Snake | no (placeholder) |
| dinodon-poyarkovi | *Dinodon poyarkovi* NGUYEN & VOGEL, 2025 | Colubridae | Vietnam | Poyarkov’s Big-tooth Snake | no (placeholder) |
| dinodon-yunnanensis | *Dinodon yunnanensis* (WERNER, 1922) | Colubridae | China | Yunnan Wolf Snake | no (placeholder) |
| dipsadoboa-riparia | *Dipsadoboa riparia* TRAPE, MEDIANNIKOV & BALDÉ, 2023 | Colubridae | Guinea, Senegal, Togo | Riparian Tree Snake | no (placeholder) |
| dispholidus-pembae | *Dispholidus pembae* HUGHES, 2021 | Colubridae | Tanzania | - | no (placeholder) |
| dispholidus-punctatus | *Dispholidus punctatus* LAURENT, 1955 | Colubridae | Angola, Democratic Republic of the Congo, Malawi, Zambia | - | no (placeholder) |
| duberria-atriventris | *Duberria atriventris* (STERNFELD, 1912) | Pseudoxyrhophiidae | Democratic Republic of the Congo, Kenya, Rwanda, Tanzania, Uganda | Black-bellied Slug-eater | yes: no rights reserved, CC0 |
| elaphe-druzei | *Elaphe druzei* JABLONSKI, RIBEIRO-JÚNIOR & MEIRI, 2023 | Colubridae | Israel, Lebanon, Syria | - | no (placeholder) |
| erythrolamprus-darwinnunezi | *Erythrolamprus darwinnunezi* TORRES-CARVAJAL, HINOJOSA & PAUCAR, 2024 | Colubridae | Ecuador | - | no (placeholder) |
| fowlea-unicolor | *Fowlea unicolor* (MÜLLER, 1887) | Colubridae | Sri Lanka | - | yes: no rights reserved, CC0 |
| geophis-berillus | *Geophis berillus* BARRAGÁN-RESÉNDIZ, PAVÓN-VÁZQUEZ, CERVANTES-BURGOS, TRUJANO-ORTEGA, CANSECO-MÁRQUEZ & GARCÍA-VÁZQUEZ, 2022 | Colubridae | Mexico | - | no (placeholder) |
| geophis-cansecoi | *Geophis cansecoi* GRÜNWALD, AHUMADA-CARRILLO, GRÜNWALD, MONTAÑO-RUVALCABA & GARCÍA-VÁZQUEZ, 2021 | Colubridae | Mexico | - | no (placeholder) |
| gloydius-variegatus | *Gloydius variegatus* REN, HUANG, WU, JIANG & LI, 2024 | Viperidae | China | - | no (placeholder) |
| gonyosoma-iadinum | *Gonyosoma iadinum* POYARKOV, BRAGIN, IDIIATULLINA, TRAN, LE, DAVID & NGUYEN, 2025 | Colubridae | Laos, Vietnam | Jade Tree Snake | no (placeholder) |
| grayia-obscura | *Grayia obscura* CHANEY, GREENBAUM & PAUWELS, 2024 | Colubridae | Democratic Republic of the Congo | - | no (placeholder) |
| hebius-citrinoventer | *Hebius citrinoventer* XU, YANG, GONG, OUYANG, WENG, DENG, HUANG & PENG, 2024 | Colubridae | China | Yingjiang Keelback Snake | no (placeholder) |
| hebius-gilhodesi | *Hebius gilhodesi* (WALL, 1925) | Colubridae | India, Myanmar | Kachin hills keelback | no (placeholder) |
| hebius-jingdongensis | *Hebius jingdongensis* MA, SHI, AYI & JIANG, 2023 | Colubridae | China | Jingdong Keelback Snake | no (placeholder) |
| hebius-maximus | *Hebius maximus* (MALNATE, 1962) | Colubridae | China | Western China Keelback | yes: no rights reserved, CC0 |
| hebius-shantianfangi | *Hebius shantianfangi* LIU, WANG, HOU, ZHANG, WANG, ZONG, ZHOU, RAO, DAVID & VOGEL, 2025 | Colubridae | China | Shan’s keelback | no (placeholder) |
| hebius-vogeli | *Hebius vogeli* NGUYEN, LI, HUANG, HAN, NGUYEN, POYARKOV, DAVID & REN, 2025 | Colubridae | China, Vietnam | Vogel’s Keelback | no (placeholder) |
| helicops-acangussu | *Helicops acangussu* MORAES-DA-SILVA, WALTERMAN, CITELI, SALES-NUNES & CURCIO, 2022 | Colubridae | Brazil | - | no (placeholder) |
| hemachatus-nyangensis | *Hemachatus nyangensis* REISSIG, MAJOR, RENK, BARLOW, PAIJMANS, MORRIS, HOFREITER, BROADLEY & WÜSTER, 2023 | Elapidae | Zimbabwe | Nyanga rinkhals | no (placeholder) |
| herpetoreas-abros | *Herpetoreas abros* LIU, HOU, ZHOU, ZUO, YIN & RAO, 2024 | Colubridae | China | Cute Himalayas Keelback” | no (placeholder) |
| herpetoreas-davidi | *Herpetoreas davidi* NGUYEN, LALREMSANGA, BIAKZUALA & VOGEL, 2024 | Colubridae | India, Myanmar | Rakhine Keelback | no (placeholder) |
| herpetoreas-murlen | *Herpetoreas murlen* LALREMSANGA, BAL, VOGEL & BIAKZUALA, 2022 | Colubridae | India | Murlen Keelback Snake | no (placeholder) |
| hologerrhum-dermali | *Hologerrhum dermali* BROWN, LEVITON, FERNER & SISON, 2001 | Cyclocoridae | Philippines | Dermal’s Cylindrical Snake; Crombie’s Stripe-lipped Snake | no (placeholder) |
| hologerrhum-philippinum | *Hologerrhum philippinum* GÜNTHER, 1858 | Cyclocoridae | Philippines | Philippine Stripe-lipped Snake | yes: Forest Botial-Jarvis, CC-BY |
| hypsiscopus-indonesiensis | *Hypsiscopus indonesiensis* HAMIDY, ZAKKY, FITRIYANA & ENDARWIN, 2023 | Homalopsidae | Indonesia | Lake Towuti Paddle-tailed water snake | no (placeholder) |
| hypsiscopus-murphyi | *Hypsiscopus murphyi* BERNSTEIN, VORIS, STUART, PHIMMACHAK, SEATEUN, SIVONGXAY, NEANG, KARNS, ANDREWS, OSTERHAGE, PHIPPS & RUANE, 2022 | Homalopsidae | Cambodia, China, Laos, Taiwan, Thailand, Vietnam | Murphy’s Mud Snake | yes: Utain Pummarin, CC-BY |
| hypsiscopus-wettsteini | *Hypsiscopus wettsteini* (AMARAL, 1929) | Homalopsidae | Cambodia, China, Laos, Taiwan, Thailand, Vietnam | Wettstein’s Mud Snake | yes: jimmy, CC-BY |
| indotyphlops-combank | *Indotyphlops combank* WICKRAMASINGHE, VIDANAPATHIRANA, DE SILVA, TENNAKOON, SAMARAKOON & WICKRAMASINGHE, 2023 | Typhlopidae | Sri Lanka | - | no (placeholder) |
| indotyphlops-laca | *Indotyphlops laca* O’SHEA, WALLACH, HSIAO & KAISER, 2023 | Typhlopidae | Timor-Leste | - | no (placeholder) |
| lachesis-rhombeata | *Lachesis rhombeata* (WIED, 1824) | Viperidae | Brazil | Atlantic Forest bushmaster | yes: Salomão Janderson Ferreira Bispo, CC-BY |
| lampropeltis-floridana | *Lampropeltis floridana* (BLANCHARD, 1919) | Colubridae | United States | Florida Kingsnake | yes: Court Harding, CC-BY |
| lampropeltis-nigrita | *Lampropeltis nigrita* (ZWEIFEL & NORRIS, 1955) | Colubridae | Mexico, United States | Mexican Black Kingsnake, Black Desert Kingsnake | no (placeholder) |
| leptodeira-approximans | *Leptodeira approximans* (GÜNTHER, 1872) | Colubridae | Colombia, Ecuador, Peru | - | yes: Antonio W. Salas, CC-BY |
| leptodeira-pulchriceps | *Leptodeira pulchriceps* DUELLMAN, 1958 | Colubridae | Argentina, Bolivia, Brazil, Paraguay | - | yes: Thomaz Ricardo Favreto Sinani, CC-BY |
| leptodeira-tarairiu | *Leptodeira tarairiu* COSTA, GRABOSKI, GRAZZIOTIN, ZAHER, RODRIGUES & PRUDENTE, 2022 | Colubridae | Brazil | - | yes: Carlos Santana, CC-BY |
| leptophis-bocourti | *Leptophis bocourti* BOULENGER, 1898 | Colubridae | Colombia, Ecuador | - | yes: no rights reserved, CC0 |
| leptophis-bolivianus | *Leptophis bolivianus* OLIVER, 1942 | Colubridae | Bolivia | - | yes: Vincent A. Vos, CC-BY |
| leptophis-dibernardoi | *Leptophis dibernardoi* ALBUQUERQUE, SANTOS, BORGES-NOJOSA & ÁVILA, 2022 | Colubridae | Brazil | - | yes: Marcello Mastroianni Albuquerque Araújo, CC-BY |
| leptophis-liocercus | *Leptophis liocercus* (WIED, 1824) | Colubridae | Brazil | - | yes: Henrique Nogueira, CC-BY |
| leptophis-marginatus | *Leptophis marginatus* (COPE, 1862) | Colubridae | Argentina, Brazil, Paraguay, Uruguay | - | yes: no rights reserved, CC0 |
| leptophis-mystacinus | *Leptophis mystacinus* ALBUQUERQUE, MARTINS, CARVALHO, SHEPARD & SANTANA, 2025 | Colubridae | Brazil | - | no (placeholder) |
| leptophis-nigromarginatus | *Leptophis nigromarginatus* (GÜNTHER, 1866) | Colubridae | Bolivia, Brazil, Colombia, Ecuador | - | yes: fern Wildtruth, CC-BY |
| leptophis-occidentalis | *Leptophis occidentalis* (GÜNTHER, 1859) | Colubridae | Colombia, Costa Rica, Honduras, Panama, Venezuela | - | yes: John G. Phillips, CC-BY |
| leptophis-praestans | *Leptophis praestans* (COPE, 1868) | Colubridae | Belize, Guatemala, Honduras, Mexico | - | yes: Court Harding, CC-BY |
| leptophis-urostictus | *Leptophis urostictus* (PETERS, 1873) | Colubridae | Colombia | - | yes: Sylvain Eichhorn, CC-BY |
| leptotyphlops-lepezi | *Leptotyphlops lepezi* (BOULENGER, 1901) | Leptotyphlopidae | Democratic Republic of the Congo | Cape Thread Snake | no (placeholder) |
| letheobia-wrayi | *Letheobia wrayi* MALONZA, 2024 | Typhlopidae | Kenya | Wray’s Gracile Blindsnake | no (placeholder) |
| levitonius-mirus | *Levitonius mirus* WEINELL, PALUH, SILER & BROWN, 2020 | Cyclocoridae | Philippines | Waray Dwarf Burrowing Snake | no (placeholder) |
| liotyphlops-caracasensis | *Liotyphlops caracasensis* (ROZE, 1952) | Anomalepididae | Venezuela | Caracas Blindsnake | no (placeholder) |
| liotyphlops-petersii | *Liotyphlops petersii* (BOULENGER, 1889) | Anomalepididae | Ecuador | Peters’ Blindsnake | no (placeholder) |
| liotyphlops-pino | *Liotyphlops pino* ANTÚNEZ-FONSECA, RAMOS-GALDAMEZ, SOLÍS, DIAZ-RICAURTE & WILSON, 2024 | Anomalepididae | Honduras | - | no (placeholder) |
| lycodon-irwini | *Lycodon irwini* NAVEEN, MIRZA, CHOURE & CHANDRAMOULI, 2025 | Colubridae | India | Irwin’s Wolf Snake | no (placeholder) |
| lycodon-neomaculatus | *Lycodon neomaculatus* (NGUYEN, LEE, PAUWELS, KENNEDY-GOLD, POYARKOV, DAVID & VOGEL, 2024) | Colubridae | Cambodia, China, Laos, Myanmar, Thailand, Vietnam | Indochinese Banded Wolf Snake | yes: Haocong_Cat, CC-BY |
| lycodon-walli | *Lycodon walli* (STEJNEGER, 1907) | Colubridae | Japan | Walls’ Red-banded Snake | yes: Weiting Liu, CC-BY |
| lytorhynchus-gaddi | *Lytorhynchus gaddi* NIKOLSKY, 1907 | Colubridae | Iran, Iraq, Oman, Saudi Arabia, Yemen | - | no (placeholder) |
| masticophis-lineatus | *Masticophis lineatus* BOCOURT, 1890 | Colubridae | Mexico | - | no (placeholder) |
| masticophis-piceus | *Masticophis piceus* (COPE, 1892) | Colubridae | Mexico, United States | Coachwhip | yes: no rights reserved, CC0 |
| metlapilcoatlus-nummifer | *Metlapilcoatlus nummifer* (RÜPPELL, 1845) | Viperidae | Mexico | Jumping Pit Viper | yes: Kristof Zyskowski, CC-BY |
| micrurus-anibal | *Micrurus anibal* NASCIMENTO, GRABOSKI, SILVA JR & PRUDENTE, 2024 | Elapidae | Brazil | - | no (placeholder) |
| micrurus-apiatus | *Micrurus apiatus* (JAN, 1858) | Elapidae | Guatemala, Honduras, Mexico | Variable Coral Snake, Diastema Coral Snake | yes: no rights reserved, CC0 |
| micrurus-balzani | *Micrurus balzani* BOULENGER, 1898 | Elapidae | Bolivia, Peru | Yungas coral snake | no (placeholder) |
| micrurus-bolivianus | *Micrurus bolivianus* ROZE, 1967 | Elapidae | Bolivia | Bolivian coral snake | no (placeholder) |
| micrurus-bonita | *Micrurus bonita* NASCIMENTO, GRABOSKI, SILVA JR & PRUDENTE, 2024 | Elapidae | Brazil | - | yes: Inacio Oliveira, CC-BY |
| micrurus-carvalhoi | *Micrurus carvalhoi* ROZE, 1967 | Elapidae | Argentina, Brazil, Paraguay | Brazilian ribbon coral snake | yes: Henrique Nogueira, CC-BY |
| micrurus-frontifasciatus | *Micrurus frontifasciatus* (WERNER, 1927) | Elapidae | Bolivia, Peru | Bolivian triad coral snake | yes: Vincent A. Vos, CC-BY |
| micrurus-helleri | *Micrurus helleri* SCHMIDT & SCHMIDT, 1925 | Elapidae | Bolivia, Colombia, Ecuador, Peru, Venezuela | Western ribbon coral snake | yes: Rajan Rao, CC-BY |
| micrurus-janisrozei | *Micrurus janisrozei* NASCIMENTO, GRABOSKI, SILVA JR & PRUDENTE, 2024 | Elapidae | Brazil | - | yes: Mayane Alves, CC-BY |
| micrurus-michoacanensis | *Micrurus michoacanensis* DUGES, 1891 | Elapidae | Mexico | Clear-banded coral snake, West Mexican Coral Snake, Common clear-banded coral snake [distans], Michoacan clear-banded coral snake [michoacanensis], Colima clear-banded coral snake [oliveri], Zweifel's coral snake [zweifeli] | no (placeholder) |
| micrurus-oliveri | *Micrurus oliveri* ROZE, 1967 | Elapidae | Mexico | Colima clear-banded coral snake | yes: brendanboyd, CC-BY |
| micrurus-ortoni | *Micrurus ortoni* (SCHMIDT, 1953) | Elapidae | Bolivia, Brazil, Colombia, Ecuador, Peru | Western worm-eating coral snake | yes: Sergio Alejandro DC, CC-BY |
| myersophis-alpestris | *Myersophis alpestris* TAYLOR, 1963 | Cyclocoridae | Philippines | Myers’ Mountain Snake | no (placeholder) |
| myriopholis-mackayi | *Myriopholis mackayi* MALONZA, 2023 | Leptotyphlopidae | Kenya | - | no (placeholder) |
| myrrophis-dakkrongensis | *Myrrophis dakkrongensis* NGUYEN, LE, LATHROP, VO, MURPHY & CHE, 2024 | Homalopsidae | Vietnam | Dak Krong mud snake | no (placeholder) |
| naja-fuxi | *Naja fuxi* SHI, VOGEL, CHEN & DING, 2022 | Elapidae | China, Laos, Myanmar, Thailand, Vietnam | Brown Banded Cobra | yes: luluchouette, CC-BY |
| ninia-guytudori | *Ninia guytudori* ARTEAGA & HARRIS, 2023 | Colubridae | Ecuador | Tudors’s Cof- fee-Snake. | yes: Donna Belder, CC-BY |
| ninia-schmidti | *Ninia schmidti* (JAN, 1862) | Colubridae | Ecuador | Schmidt’s Coffee-Snake. | yes: John G. Phillips, CC-BY |
| oligodon-amabilis | *Oligodon amabilis* (GÜNTHER, 1868) | Colubridae | Myanmar | Southern Burmese Kukri Snake | no (placeholder) |
| oligodon-cicadophagus | *Oligodon cicadophagus* PAUWELS, DONBUNDIT, SUMONTHA & MEESOOK, 2025 | Colubridae | Thailand | - | yes: Ian Dugdale, CC-BY |
| oligodon-russelius | *Oligodon russelius* (DAUDIN, 1803) | Colubridae | India, Nepal, Pakistan | Churah Valley Kukri snake [churahensis] | yes: Rahul kumar, CC-BY |
| oligodon-speleoserpens | *Oligodon speleoserpens* PAWANGKHANANT, POYARKOV, WARD-SMITH, GRASSBY-LEWIS, SUMONTHA, KLIUKIN, IDIIATULLINA, TROFIMETS, SUWANNAPOOM & LEE, 2024 | Colubridae | Thailand | Cave Kukri Snake | yes: Ian Dugdale, CC-BY |
| oligodon-transcaspicus | *Oligodon transcaspicus* (NIKOLSKY, 1903) | Colubridae | Iran, Turkmenistan | Streaked Kukuri Snake | no (placeholder) |
| oligodon-zhangfujii | *Oligodon zhangfujii* JIANG, WU, HUANG, REN, GAO, LYU & LI, 2024 | Colubridae | China | Zhang’s Kukri snake | no (placeholder) |
| opheodrys-carinatus | *Opheodrys carinatus* GROBMAN, 1984 | Colubridae | United States | Florida Rough greensnake | no (placeholder) |
| ophiophagus-bungarus | *Ophiophagus bungarus* SCHLEGEL, 1837 | Elapidae | Indonesia, Malaysia, Philippines, Singapore, Thailand | Sunda king cobra | yes: Ryan van Huyssteen, CC-BY |
| ophiophagus-kaalinga | *Ophiophagus kaalinga* GOWRI SHANKAR, DAS & GANESH, 2024 | Elapidae | India | Western Ghats king cobra | yes: Ashwin Viswanathan, CC-BY |
| ophiophagus-salvatana | *Ophiophagus salvatana* GOWRI SHANKAR, DAS & WÜSTER, 2024 | Elapidae | Philippines | Luzon king cobra | no (placeholder) |
| ovophis-anitae | *Ovophis anitae* DAVID, FRÉTEY & VOGEL, 2024 | Viperidae | China | - | no (placeholder) |
| ovophis-jenkinsi | *Ovophis jenkinsi* QIU, WANG, XIA, JIANG, ZENG, WANG, LI & SHI, 2024 | Viperidae | China, India | Jenkins’ mountain pitviper | no (placeholder) |
| ovophis-zhaoermii | *Ovophis zhaoermii* LIU, HOU, MO, LI, LI, LUO, RAO & LI, 2025 | Viperidae | China | Guanyinshan mountain pitviper” | no (placeholder) |
| oxyrhabdium-leporinum | *Oxyrhabdium leporinum* (GÜNTHER, 1858) | Cyclocoridae | Philippines | Günther's Philippine Shrub Snake | yes: Jay Paroline, CC-BY |
| oxyrhabdium-modestum | *Oxyrhabdium modestum* (DUMÉRIL, 1853) | Cyclocoridae | Philippines | Philippine Shrub Snake | yes: spacegecko, CC-BY |
| paikwaophis-kruki | *Paikwaophis kruki* KOK & MEANS, 2023 | Colubridae | Guyana | - | no (placeholder) |
| pantherophis-quadrivittatus | *Pantherophis quadrivittatus* (HOLBROOK, 1836) | Colubridae | United States | Yellow Rat Snake (quadrivittata) | yes: Riccardo Marchingiglio, CC-BY |
| pareas-baiseensis | *Pareas baiseensis* WU, GONG, HUANG & XU, 2023 | Pareidae | China | - | no (placeholder) |
| pareas-capitulatus | *Pareas capitulatus* STUART, SEATEUN, SIVONGXAY, SOUVANNAVONG & PHIMMACHAK, 2025 | Pareidae | Laos | Narrow-headed Snail-eating Snake | no (placeholder) |
| pareas-dabieshanensis | *Pareas dabieshanensis* ZHANG, PAN & ZHANG, 2025 | Pareidae | China | - | no (placeholder) |
| pareas-dulongjiangensis | *Pareas dulongjiangensis* LIU, YANG, RAO, GUO & RAO, 2023 | Pareidae | China, Myanmar | Dulongjiang Slug‐eating Snake” | no (placeholder) |
| pareas-guanyinshanensis | *Pareas guanyinshanensis* LIU, MO, LI, LI, LUO, RAO & LI, 2024 | Pareidae | China | - | no (placeholder) |
| pareas-melanops | *Pareas melanops* LIU, LI, YANG & RAO, 2025 | Pareidae | China | Black-eyed slug-eating snake | no (placeholder) |
| pareas-orientalis | *Pareas orientalis* ZHANG, PAN & ZHANG, 2025 | Pareidae | China | - | no (placeholder) |
| phalotris-bilineatus | *Phalotris bilineatus* (DUMÉRIL, BIBRON  & DUMÉRIL, 1854) | Colubridae | Argentina | Dumeril's Diadem Snake | no (placeholder) |
| phalotris-punctatus | *Phalotris punctatus* (DE LEMA, 1979) | Colubridae | Argentina, Paraguay | Punctate Burrowing Snake | no (placeholder) |
| phalotris-spegazzinii | *Phalotris spegazzinii* (BOULENGER, 1913) | Colubridae | Argentina, Uruguay | - | yes: micaharkes, CC-BY |
| phalotris-suspectus | *Phalotris suspectus* (AMARAL, 1924) | Colubridae | Argentina | Dumeril's Diadem Snake | no (placeholder) |
| philothamnus-chifunderai | *Philothamnus chifunderai* GREENBAUM, PAUWELS, GVOŽDÍK, VAUGHAN, CHANEY, BUONTEMPO, ARISTOTE, MUNINGA & ENGELBRECHT, 2023 | Colubridae | Democratic Republic of the Congo | Chifundera’s Green Snake | no (placeholder) |
| plagiopholis-acuta | *Plagiopholis acuta* XU, MA & CAI, 2025 | Colubridae | China | Hunan Mountain Snake | no (placeholder) |
| plagiopholis-maculosa | *Plagiopholis maculosa* QI, SONG, YANG, XU, FANG, SU & WANG, 2025 | Colubridae | China | Nanling mountain snake | no (placeholder) |
| plagiopholis-pluvialis | *Plagiopholis pluvialis* CAI, XU & MA, 2025 | Colubridae | China | Western China Mountain Snake” | no (placeholder) |
| platyceps-gallagheri | *Platyceps gallagheri* SCHÄTTI, TILLACK, STUTZ & KUCHARZEWSKI, 2024 | Colubridae | Oman | Gallagher’s Cliff Racer | no (placeholder) |
| platyceps-hajarensis | *Platyceps hajarensis* SCHÄTTI, TILLACK, STUTZ & KUCHARZEWSKI, 2024 | Colubridae | Oman | Hajar Cliff Racer | yes: Julien Renoult, CC-BY |
| platyceps-masirae | *Platyceps masirae* SCHÄTTI, TILLACK, STUTZ & KUCHARZEWSKI, 2024 | Colubridae | Oman | Masirah Cliff Racer | no (placeholder) |
| platyceps-smithii | *Platyceps smithii* (BOULENGER, 1895) | Colubridae | Ethiopia, Kenya, Somalia, Tanzania | Smith's Racer | no (placeholder) |
| prosymna-collaris | *Prosymna collaris* STERNFELD, 1908 | Prosymnidae | Benin, Burkina Faso, Cameroon, Central African Republic, Chad, Ghana, Mali, Mauritania, Niger, Nigeria, Senegal, South Sudan, Sudan, Togo | Southern Sahel speckled shovel-snout | no (placeholder) |
| protobothrops-flavirostris | *Protobothrops flavirostris* GRASSBY-LEWIS, BRAKELS, MAURY, SITTHIVONG, FROHLICH, PAWANGKHANANT, IDIIATULLINA, NGUYEN & POYARKOV, 2025 | Viperidae | Laos | Vang Vieng lance-headed pit viper | no (placeholder) |
| psammophis-trivirgatus | *Psammophis trivirgatus* PETERS, 1878 | Psammophiidae | Ethiopia, Kenya, Somalia, South Sudan, Tanzania | Speckled Sand Racer, Sand snake | yes: Theo Busschau, CC-BY |
| pseudalsophis-eibli | *Pseudalsophis eibli* (MERTENS, 1960) | Colubridae | Ecuador | Galapagos Racer | yes: no rights reserved, CC0 |
| pseudechis-pailsei | *Pseudechis pailsei* (HOSER, 1998) | Elapidae | Australia | False King Brown Snake | no (placeholder) |
| pseudechis-rossignolii | *Pseudechis rossignolii* (HOSER, 2000) | Elapidae | Papua New Guinea | - | no (placeholder) |
| pseudoxenodon-jacobsonii | *Pseudoxenodon jacobsonii* LIDTH DE JEUDE, 1922 | Colubridae | Indonesia | Jacobson’s Bamboo Snake, Jacobson’s False Cobra | no (placeholder) |
| ptyas-bachmaensis | *Ptyas bachmaensis* NGUYEN, VO, ORLOV, PHAN, LE, NGUYEN, TRAN, MURPHY & CHE, 2024 | Colubridae | Vietnam | Bach Ma green rat snake | no (placeholder) |
| ramphotyphlops-erebus | *Ramphotyphlops erebus* KRAUS, 2023 | Typhlopidae | Papua New Guinea | - | no (placeholder) |
| rena-klauberi | *Rena klauberi* FLORES-VILLELA, SMITH, CANSECO-MÁRQUEZ & CAMPBELL, 2022 | Leptotyphlopidae | Mexico | - | no (placeholder) |
| rhabdophis-formosanus | *Rhabdophis formosanus* (MAKI, 1931) | Colubridae | Taiwan | - | yes: Yu-Chang Chen, CC-BY |
| rhabdophis-hmongorum | *Rhabdophis hmongorum* KANE, TAPLEY, LA & NGUYEN, 2023 | Colubridae | Vietnam | H’mong keelback’ | no (placeholder) |
| rhabdophis-kaiyuanensis | *Rhabdophis kaiyuanensis* LIU, LYU, XIE, ZENG & GUO, 2023 | Colubridae | China | Kaiyuan Keelback | no (placeholder) |
| rhabdophis-lateralis | *Rhabdophis lateralis* (BERTHOLD, 1859) | Colubridae | China, North Korea, Russia, South Korea | - | yes: Repina Tatyana, CC-BY |
| rhabdophis-shuichengensis | *Rhabdophis shuichengensis* XU, XIONG, ZHANG, XIANG, CHEN & ZHANG, 2025 | Colubridae | China | Shuicheng groove-necked Snake | no (placeholder) |
| rhabdophis-siamensis | *Rhabdophis siamensis* (MELL, 1931) | Colubridae | Cambodia, China, Thailand, Vietnam | Siamese red-necked keelback | yes: Noah Kirkland, CC-BY |
| rhamphiophis-maradiensis | *Rhamphiophis maradiensis* CHIRIO & INEICH, 1991 | Psammophiidae | Niger | - | no (placeholder) |
| rhinophis-dinarzardae | *Rhinophis dinarzardae* GOWER, SAMPAIO, VIDANAPATHIRANA & WICKRAMASINGHE, 2024 | Uropeltidae | Sri Lanka | Dinarzarde’s’s rhinophis, Dinarzarde’s shieldtail | no (placeholder) |
| rhinophis-martin | *Rhinophis martin* GOWER, SAMPAIO, VIDANAPATHIRANA & WICKRAMASINGHE, 2024 | Uropeltidae | Sri Lanka | Martin’s rhinophis, Martin’s shieldtail | no (placeholder) |
| rhinophis-siruvaniensis | *Rhinophis siruvaniensis* CYRIAC, UMESH, ACHYUTHAN, KULKARNI & GANESH, 2025 | Uropeltidae | India | - | no (placeholder) |
| rhynchocalamus-hejazicus | *Rhynchocalamus hejazicus* LICATA, POLA, ŠMÍD, IBRAHIM, LIZ, SANTOS, PATKÓ, ABDULKAREEM, GONÇALVES, ALSHAMMARI, BUSAIS, EGAN, RAMALHO, SMITHSON & BRITO, 2024 | Colubridae | Saudi Arabia | Hejaz black–collared snake | no (placeholder) |
| sahyadriophis-uttaraghati | *Sahyadriophis uttaraghati* PATEL, THACKERAY, CAMPBELL & MIRZA, 2023 | Colubridae | India | - | yes: Rohit Naniwadekar, CC-BY |
| sibon-hartwegi | *Sibon hartwegi* (PETERS, 1960) | Colubridae | Colombia | Hartweg’s Snail-eating Snake | yes: Catalina Ayala, CC-BY |
| sibon-leucomelas | *Sibon leucomelas* (BOULENGER, 1896) | Colubridae | Colombia, Panama | Cloudy Snail-eating Snake | yes: Tom Kennedy, CC-BY |
| sibon-nigralbus | *Sibon nigralbus* ARTEAGA, FOUQUET, DE SOUSA & AVILA, 2025 | Colubridae | French Guiana | black and white snail-eating snake | yes: Benjamin ZELVELDER, CC-BY |
| sibynophis-grahami | *Sibynophis grahami* (BOULENGER, 1904) | Colubridae | China | - | yes: no rights reserved, CC0 |
| sinomicrurus-annularis | *Sinomicrurus annularis* (GÜNTHER, 1864) | Elapidae | China | MacClelland’s Coral Snake | yes: angryphyco, CC-BY |
| sinomicrurus-boettgeri | *Sinomicrurus boettgeri* (FRITZE, 1894) | Elapidae | Japan | Boettger’s Coral Snake | yes: Raymond Fedrick, CC-BY |
| sinomicrurus-gorei | *Sinomicrurus gorei* (WALL, 1908) | Elapidae | India, Nepal | Gore’s coral snake | no (placeholder) |
| sinomicrurus-iwasakii | *Sinomicrurus iwasakii* (MAKI, 1935) | Elapidae | Japan | Iwasaki's temperate Asian coralsnake | no (placeholder) |
| smithophis-leptofasciatus | *Smithophis leptofasciatus* MUANSANGA, PURKAYASTHA, HRUAIA, VABEIRYUREILAI, BIAKZUALA, DECEMSON, LALREMSANGA & BOHRA, 2025 | Colubridae | India | narrow-banded rain snake | no (placeholder) |
| smithophis-mizoramensis | *Smithophis mizoramensis* MIRZA, BHARDWAJ, LALMUANAWMA, CHOURE, LALREMSANGA, VABEIRYUREILAI, CAPTAIN, ZAGADE & PATEL, 2024 | Colubridae | India | - | no (placeholder) |
| sonora-punctatissima | *Sonora punctatissima* (VAN DENBURGH & SLEVIN, 1921) | Colubridae | Mexico | - | no (placeholder) |
| spilotes-megalolepis | *Spilotes megalolepis* (GÜNTHER, 1865) | Colubridae | Ecuador | Black Chicken Snake, Black Rat Snake | yes: Dan Vickers, CC-BY |
| stegonotus-dorsalis | *Stegonotus dorsalis* WERNER, 1924 | Colubridae | Papua New Guinea | - | no (placeholder) |
| tachymenoides-goodallae | *Tachymenoides goodallae* LEHR, LUNDBERG, CUSI, SITES, TORRES & AGUILAR-PUNTRIANO, 2025 | Colubridae | Peru | Goodall’s Slender Snake | no (placeholder) |
| tachymenoides-harrisonfordi | *Tachymenoides harrisonfordi* LEHR, CUSI, FERNANDEZ, VERA & CATENAZZI, 2023 | Colubridae | Peru | Harrison Ford’s Slender Snake | no (placeholder) |
| tantilla-carolina | *Tantilla carolina* PALACIOS-AGUILAR, FUCSKO, JIMÉNEZ-ARCOS, WILSON & MATA-SILVA, 2022 | Colubridae | Mexico | Carolina’s Little Snake | no (placeholder) |
| tantilla-palamala | *Tantilla palamala* ESQUEDA, ROJAS-RUNJAIC, CORREA, ORTIZ, GUERRERO, JIMÉNEZ, BAZÓ, MORENO-PÉREZ, AGUILAR & URRA, 2025 | Colubridae | Venezuela | - | no (placeholder) |
| tantilla-selmae | *Tantilla selmae* AZEVEDO, FRANCO, MENEZES, SARAIVA-KUNZ & GRAZZIOTIN, 2024 | Colubridae | Brazil | - | no (placeholder) |
| telescopus-crocheti | *Telescopus crocheti* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Somalia | - | no (placeholder) |
| telescopus-forskali | *Telescopus forskali* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Oman, Yemen | - | no (placeholder) |
| telescopus-geniezi | *Telescopus geniezi* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Algeria | - | no (placeholder) |
| telescopus-guentheri | *Telescopus guentheri* (ANDERSON, 1895) | Colubridae | Oman | - | no (placeholder) |
| telescopus-insularis | *Telescopus insularis* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Oman | - | no (placeholder) |
| telescopus-mazuchi | *Telescopus mazuchi* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Somalia | - | no (placeholder) |
| telescopus-reussi | *Telescopus reussi* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Saudi Arabia | - | no (placeholder) |
| telescopus-salvadori | *Telescopus salvadori* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Oman | - | no (placeholder) |
| telescopus-smidi | *Telescopus smidi* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Saudi Arabia | - | no (placeholder) |
| telescopus-somalicus | *Telescopus somalicus* (PARKER, 1949) | Colubridae | Kenya, Somalia, Tanzania | Somali Cat Snake | yes: Annika Lindqvist, CC-BY |
| telescopus-urii | *Telescopus urii* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Egypt, Israel, Jordan, Palestine, Saudi Arabia | - | no (placeholder) |
| telescopus-wangariae | *Telescopus wangariae* RIBEIRO-JÚNIOR, KOCH, FLECKS, CAMPBELL, CALVO, SPAWLS, VIDAL & MEIRI, 2025 | Colubridae | Kenya, South Sudan, Uganda | - | no (placeholder) |
| teretrurus-agumbensis | *Teretrurus agumbensis* CYRIAC, GANESH, MADANI, GHOSH, KULKARNI & SHANKER, 2024 | Uropeltidae | India | - | no (placeholder) |
| teretrurus-albiventer | *Teretrurus albiventer* CYRIAC, GANESH, MADANI, GHOSH, KULKARNI & SHANKER, 2024 | Uropeltidae | India | - | no (placeholder) |
| teretrurus-hewstoni | *Teretrurus hewstoni* (BEDDOME, 1876) | Uropeltidae | India | Hewston's Earth Snake | yes: Ashwin Viswanathan, CC-BY |
| teretrurus-periyarensis | *Teretrurus periyarensis* CYRIAC, GANESH, MADANI, GHOSH, KULKARNI & SHANKER, 2024 | Uropeltidae | India | - | no (placeholder) |
| teretrurus-siruvaniensis | *Teretrurus siruvaniensis* CYRIAC, GANESH, MADANI, GHOSH, KULKARNI & SHANKER, 2024 | Uropeltidae | India | - | no (placeholder) |
| teretrurus-travancoricus | *Teretrurus travancoricus* BEDDOME, 1886 | Uropeltidae | India | Travancore Earth Snake | yes: Ronith Urs, CC-BY |
| thamnophis-ahumadai | *Thamnophis ahumadai* GRÜNWALD, MENDOZA-PORTILLA, GRÜNWALD, MONTAÑO-RUVALCABA, FRANZ-CHÁVEZ, GARCÍA-VÁZQUEZ & REYES-VELASCO, 2024 | Colubridae | Mexico | Ahumada’s Alpine Garter Snake. | yes: Ricardo Betancourt Sánchez, CC-BY |
| thelotornis-oatesi | *Thelotornis oatesi* (GÜNTHER, 1881) | Colubridae | Angola, Botswana, Democratic Republic of the Congo, Malawi, Namibia, Zambia, Zimbabwe | Oates' Vine Snake | yes: Cosimo Costanzia di Costigliole, CC-BY |
| toxicocalamus-loennbergii | *Toxicocalamus loennbergii* (BOULENGER, 1908) | Elapidae | Indonesia | Lönnberg’s forest snake | no (placeholder) |
| toxicocalamus-nymani | *Toxicocalamus nymani* (LÖNNBERG, 1900) | Elapidae | Papua New Guinea | Loria forest snake | no (placeholder) |
| trachischium-nyalamense | *Trachischium nyalamense* GUO, LIU, JIN, SHU, WU & CHE, 2024 | Colubridae | China | - | no (placeholder) |
| trimeresurus-ayeyarwadyensis | *Trimeresurus ayeyarwadyensis* CHAN, ANUAR, SANKAR, LAW, LAW, SHIVARAM, CHRISTIAN, MULCAHY & MALHOTRA, 2023 | Viperidae | Myanmar | Ayeyarwady pit viper | no (placeholder) |
| trimeresurus-calamitas | *Trimeresurus calamitas* VOGEL, DAVID & SIDIK, 2022 | Viperidae | Indonesia | - | no (placeholder) |
| trimeresurus-ciliaris | *Trimeresurus ciliaris* IDIIATULLINA, PAWANGKHANANT, TAWAN, WORRANUCH, DECHOCHAI, SUWANNAPOOM, NGUYEN, CHANHOME & POYARKOV, 2023 | Viperidae | Thailand | Limestone Eyelash Pitviper | yes: Ian Dugdale, CC-BY |
| trimeresurus-cryptographicus | *Trimeresurus cryptographicus* PAWANGKHANANT, IDIIATULLINA, NGUYEN, RUANGSUWAN, MATSUKOJI, DAVID, SUWANNAPOOM & POYARKOV, 2025 | Viperidae | Thailand | Cryptic Green Pitviper | yes: Ian Dugdale, CC-BY |
| trimeresurus-cyanolabris | *Trimeresurus cyanolabris* IDIIATULLINA, NGUYEN, BRAGIN,  PAWANGKHANANT, LE, VOGEL, DAVID & POYARKOV, 2024 | Viperidae | Vietnam | Blue-lipped green Pitviper | no (placeholder) |
| trimeresurus-erythrochloris | *Trimeresurus erythrochloris* PAWANGKHANANT, IDIIATULLINA, SMITS, DUGDALE, PIERCE, SUWANNAPOOM & POYARKOV, 2025 | Viperidae | Thailand | Red-barred Green Pitviper | yes: Ian Dugdale, CC-BY |
| trimeresurus-hongheensis | *Trimeresurus hongheensis* LIANG, DING, WANG, VOGEL, SHI, GONG, WU & CHEN, 2025 | Viperidae | China | Honghe green pit-viper | no (placeholder) |
| trimeresurus-kirscheyi | *Trimeresurus kirscheyi* VOGEL, DAVID & SIDIK, 2022 | Viperidae | Indonesia | Simeulue Pitviper | no (placeholder) |
| trimeresurus-kraensis | *Trimeresurus kraensis* IDIIATULLINA, PAWANGKHANANT, SUWANNAPOOM, TAWAN, CHANHOME, NGUYEN, DAVID, VOGEL & POYARKOV, 2024 | Viperidae | Thailand | - | yes: Ian Dugdale, CC-BY |
| trimeresurus-lanna | *Trimeresurus lanna* IDIIATULLINA, NGUYEN, PAWANGKHANANT, SUWANNAPOOM, CHANHOME, MIRZA, DAVID, VOGEL & POYARKOV, 2024 | Viperidae | Thailand | Lanna green pitviper | yes: Tristan Jobin, CC-BY |
| trimeresurus-loong | *Trimeresurus loong* XU, DENG, ZHANG, NGUYEN, WENG, POYARKOV, VOGEL, SUN, LIAO & PENG, 2025 | Viperidae | China | Kunming Green Pit Viper | no (placeholder) |
| trimeresurus-nujiang | *Trimeresurus nujiang* LIANG, DING, VOGEL, CHEN & WU, 2025 | Viperidae | China | Nujiang green pit-viper” in | no (placeholder) |
| trimeresurus-pretiosus | *Trimeresurus pretiosus* XU, NGUYEN, WANG, ZHANG, POYARKOV, WEI, VOGEL, PENG & WENG, 2025 | Viperidae | China | Yadong Green Pit Viper | no (placeholder) |
| trimeresurus-tenasserimensis | *Trimeresurus tenasserimensis* IDIIATULLINA, NGUYEN, PAWANGKHANANT, SUWANNAPOOM, CHANHOME, MIRZA, DAVID, VOGEL & POYARKOV, 2024 | Viperidae | Thailand | Tenasserim green pitviper | yes: no rights reserved, CC0 |
| trimeresurus-uetzi | *Trimeresurus uetzi* VOGEL, NGUYEN & DAVID, 2023 | Viperidae | India, Myanmar | Uetz’ pit viper | no (placeholder) |
| trimeresurus-whitteni | *Trimeresurus whitteni* VOGEL, DAVID & SIDIK, 2022 | Viperidae | Indonesia | Siberut Pitviper | no (placeholder) |
| tropidodipsas-guerreroensis | *Tropidodipsas guerreroensis* TAYLOR, 1939 | Colubridae | Mexico | Guerrero Snail Sucker | no (placeholder) |
| tropidophis-leonae | *Tropidophis leonae* LANDESTOY, 2023 | Tropidophiidae | Dominican Republic | Jaragua Golden Trope | no (placeholder) |
| typhlops-cubae | *Typhlops cubae* (BIBRON, 1843) | Typhlopidae | Cuba | Cuban Brown Blindsnake, Earthworm Blind Snake | no (placeholder) |
| uropeltis-caudomaculata | *Uropeltis caudomaculata* GOWER, DAS, DEEPAK, GERARD & NARAYANAN, 2024 | Uropeltidae | India | Tailspot uropeltis, Tailspot shieldtail | no (placeholder) |
| uropeltis-guentheri | *Uropeltis guentheri* (BEDDOME, 1878) | Uropeltidae | India | Madura Shieldtail | no (placeholder) |
| xenopeltis-intermedius | *Xenopeltis intermedius* ORLOV, SNETKOV, ERMAKOV, NGUYEN & ANANJEVA, 2022 | Xenopeltidae | Vietnam | - | no (placeholder) |
| xylophis-chenkaruppan | *Xylophis chenkaruppan* NARAYANAN, DAS, GHOSH, PALOT, UMESH, GOWER & DEEPAK, 2025 | Pareidae | India | - | no (placeholder) |

### Renamed (211 cards; the id stays)

| card id | SnakeList name before | accepted name now | kind | RDB synonym line (evidence) |
|---|---|---|---|---|
| adelophis-copei | *Adelophis copei* | *Thamnophis copei* | genus move | Adelophis copei DUGÈS in COPE 1879: 265 |
| adelophis-foxi | *Adelophis foxi* | *Thamnophis foxi* | genus move | Adelophis foxi ROSSMAN & BLANEY 1968 |
| afrotyphlops-mucruso | *Afrotyphlops mucruso* | *Afrotyphlops dinga* | now part of another species | Afrotyphlops mucruso — HEDGES et al. 2014 |
| ahaetulla-oxyrhyncha | *Ahaetulla oxyrhyncha* | *Ahaetulla oxyrhynca* | spelling | Ahaetulla oxyrhyncha — MALLIK et al. 2020: 19 (in error) |
| anilios-affinis | *Anilios affinis* | *Ramphotyphlops affinis* | genus move | Anilios affinis — WALLACH et al. 2014: 36 |
| anilios-ammodytes | *Anilios ammodytes* | *Ramphotyphlops ammodytes* | genus move | Anilios ammodytes — WALLACH et al. 2014: 36 |
| anilios-aspina | *Anilios aspina* | *Ramphotyphlops aspina* | genus move | Anilios aspina — SHEA 2015 |
| anilios-australis | *Anilios australis* | *Ramphotyphlops australis* | genus move | Anilios australis GRAY 1845: 135 |
| anilios-batillus | *Anilios batillus* | *Ramphotyphlops batillus* | genus move | Anilios batillus — WALLACH et al 2014: 37 |
| anilios-bicolor | *Anilios bicolor* | *Ramphotyphlops bicolor* | genus move | Anilios bicolor — WALLACH et al. 2014: 37 |
| anilios-bituberculatus | *Anilios bituberculatus* | *Ramphotyphlops bituberculatus* | genus move | Anilios bituberculatus — WALLACH et al. 2014: 37 |
| anilios-broomi | *Anilios broomi* | *Ramphotyphlops broomi* | genus move | Anilios broomi — WALLACH et al. 2014: 37 |
| anilios-centralis | *Anilios centralis* | *Ramphotyphlops centralis* | genus move | Anilios centralis — WALLACH, WILLIAMS & BOUNDY 2014: 37 |
| anilios-chamodracaena | *Anilios chamodracaena* | *Ramphotyphlops chamodracaena* | genus move | Anilios chamodracaena — HEDGES et al. 2014 |
| anilios-diversus | *Anilios diversus* | *Ramphotyphlops diversus* | genus move | Anilios diversus — HEDGES et al. 2014 |
| anilios-endoterus | *Anilios endoterus* | *Ramphotyphlops endoterus* | genus move | Anilios endoterus — HEDGES et al. 2014 |
| anilios-erycinus | *Anilios erycinus* | *Ramphotyphlops erycinus* | genus move | Anilios erycinus — HEDGES et al. 2014 |
| anilios-fossor | *Anilios fossor* | *Ramphotyphlops fossor* | genus move | Anilios fossor SHEA 2015 |
| anilios-ganei | *Anilios ganei* | *Ramphotyphlops ganei* | genus move | Anilios ganei — HEDGES et al. 2014 |
| anilios-grypus | *Anilios grypus* | *Ramphotyphlops grypus* | genus move | Anilios grypus — HEDGES et al. 2014 |
| anilios-guentheri | *Anilios guentheri* | *Ramphotyphlops guentheri* | genus move | Anilios guentheri — HEDGES et al. 2014 |
| anilios-hamatus | *Anilios hamatus* | *Ramphotyphlops hamatus* | genus move | Anilios hamatus — HEDGES et al. 2014 |
| anilios-howi | *Anilios howi* | *Ramphotyphlops howi* | genus move | Anilios howi — HEDGES et al. 2014 |
| anilios-insperatus | *Anilios insperatus* | *Ramphotyphlops insperatus* | genus move | Anilios insperatus VENCHI, WILSON & BORSBOOM 2015 |
| anilios-kimberleyensis | *Anilios kimberleyensis* | *Ramphotyphlops kimberleyensis* | genus move | Anilios kimberleyensis — HEDGES et al. 2014 |
| anilios-leptosoma | *Anilios leptosoma* | *Ramphotyphlops leptosoma* | genus move | Anilios leptosoma — ELLIS et al. 2017 |
| anilios-leucoproctus | *Anilios leucoproctus* | *Ramphotyphlops leucoproctus* | genus move | Anilios leucoproctus — HEDGES et al. 2014 |
| anilios-ligatus | *Anilios ligatus* | *Ramphotyphlops ligatus* | genus move | Anilios ligatus — HEDGES et al. 2014 |
| anilios-longissimus | *Anilios longissimus* | *Ramphotyphlops longissimus* | genus move | Anilios longissimus — HEDGES et al. 2014 |
| anilios-margaretae | *Anilios margaretae* | *Ramphotyphlops margaretae* | genus move | Anilios margaretae — HEDGES et al. 2014 |
| anilios-micromma | *Anilios micromma* | *Ramphotyphlops micromma* | genus move | Anilios micromma — EIPPER & EIPPER 2024: 321 |
| anilios-minimus | *Anilios minimus* | *Ramphotyphlops minimus* | genus move | Anilios minimus — HEDGES et al. 2014 |
| anilios-nema | *Anilios nema* | *Ramphotyphlops nema* | genus move | Anilios nema — HEDGES et al. 2014 |
| anilios-nigrescens | *Anilios nigrescens* | *Ramphotyphlops nigrescens* | genus move | Anilios nigrescens GRAY 1845: 135 |
| anilios-obtusifrons | *Anilios obtusifrons* | *Ramphotyphlops obtusifrons* | genus move | Anilios obtusifrons ELLIS & DOUGHTY in ELLIS et al. 2017 |
| anilios-pilbarensis | *Anilios pilbarensis* | *Ramphotyphlops pilbarensis* | genus move | Anilios pilbarensis — HEDGES et al. 2014 |
| anilios-pinguis | *Anilios pinguis* | *Ramphotyphlops pinguis* | genus move | Anilios pinguis — HEDGES et al. 2014 |
| anilios-proximus | *Anilios proximus* | *Ramphotyphlops proximus* | genus move | Anilios proximus — HEDGES et al. 2014 |
| anilios-robertsi | *Anilios robertsi* | *Ramphotyphlops robertsi* | genus move | Anilios robertsi — HEDGES et al. 2014 |
| anilios-silvia | *Anilios silvia* | *Ramphotyphlops silvia* | genus move | Anilios silvia — HEDGES et al. 2014 |
| anilios-splendidus | *Anilios splendidus* | *Ramphotyphlops splendidus* | genus move | Anilios splendidus — HEDGES et al. 2014 |
| anilios-systenos | *Anilios systenos* | *Ramphotyphlops systenos* | genus move | Anilios systenos ELLIS & DOUGHTY in ELLIS et al. 2017 |
| anilios-torresianus | *Anilios torresianus* | *Ramphotyphlops torresianus* | genus move | Anilios torresianus — HEDGES et al. 2014 |
| anilios-tovelli | *Anilios tovelli* | *Ramphotyphlops tovelli* | genus move | Anilios tovelli — HEDGES et al. 2014 |
| anilios-troglodytes | *Anilios troglodytes* | *Ramphotyphlops troglodytes* | genus move | Anilios troglodytes — HEDGES et al. 2014 |
| anilios-unguirostris | *Anilios unguirostris* | *Ramphotyphlops unguirostris* | genus move | Anilios unguirostris — HEDGES et al. 2014 |
| anilios-vagurima | *Anilios vagurima* | *Ramphotyphlops vagurima* | genus move | Anilios vagurima ELLIS 2019 |
| anilios-waitii | *Anilios waitii* | *Ramphotyphlops waitii* | genus move | Anilios waitii — HEDGES et al. 2014 |
| anilios-wiedii | *Anilios wiedii* | *Ramphotyphlops wiedii* | genus move | Anilios wiedii — HEDGES et al. 2014 |
| anilios-yampiensis | *Anilios yampiensis* | *Ramphotyphlops yampiensis* | genus move | Anilios yampiensis — HEDGES et al. 2014 |
| anilios-yirrikalae | *Anilios yirrikalae* | *Ramphotyphlops yirrikalae* | genus move | Anilios yirrikalae — HEDGES et al. 2014 |
| anilios-zonula | *Anilios zonula* | *Ramphotyphlops zonula* | genus move | Anilios zonula ELLIS 2016 |
| antillotyphlops-richardi | *Antillotyphlops richardi* | *Antillotyphlops richardii* | spelling | Antillotyphlops richardi — HEDGES et al. 2014 |
| argyrogena-vittacaudata | *Argyrogena vittacaudata* | *Platyceps vittacaudatus* | genus move | Argyrogena vittacaudata — WALLACH et al. 2014: 54 |
| asthenodipsas-malaccanus | *Asthenodipsas malaccanus* | *Asthenodipsas malaccana* | spelling | Asthenodipsas malaccanus — ISKANDAR & COLIJN 2002 |
| asthenodipsas-tropidonotus | *Asthenodipsas tropidonotus* | *Asthenodipsas tropidonota* | spelling | Asthenodipsas tropidonotus — ISKANDAR & COLIJN 2002 |
| atractus-nigricauda | *Atractus nigricauda* | *Atractus nigricaudus* | spelling | Atractus nigricauda — BÖHME & DENZER 2019 (by implication) |
| blythia-hmuifang | *Blythia hmuifang* | *Trachischium hmuifang* | genus move | Blythia hmuifang VOGEL, LALREMSANGA & VANLALHRIMA 2017 |
| blythia-reticulata | *Blythia reticulata* | *Trachischium reticulata* | genus move | Blythia reticulata — THEOBALD 1868 |
| brygophis-coulangesi | *Brygophis coulangesi* | *Compsophis coulangesi* | genus move | Brygophis coulangesi — DOMERGUE & BOUR 1988 (nom. subst.) |
| calamaria-palawanensis | *Calamaria palawanensis* | *Calamaria palavanensis* | spelling | Calamaria palawanensis — GARCIA (pers. comm.) |
| chironius-scurrulus | *Chironius scurrulus* | *Chironius scurrula* | spelling | Chironius scurrulus (WAGLER) — HOGE & NINA 1964: 72 |
| coronella-brachyura | *Coronella brachyura* | *Wallophis brachyura* | genus move | Coronella brachyura — BOULENGER 1890 |
| craspedocephalus-rubeus | *Craspedocephalus rubeus* | *Trimeresurus rubeus* | genus move | Craspedocephalus rubeus — WALLACH et al. 2014: 188 |
| echinanthera-amoena | *Echinanthera amoena* | *Amnisiophis amoenus* | genus move | Echinanthera amoena — SCHARGEL et al. 2005 |
| elaphe-hodgsoni | *Elaphe hodgsoni* | *Elaphe hodgsonii* | spelling | Elaphe hodgsoni SHAW 1939 |
| euprepiophis-conspicillata | *Euprepiophis conspicillata* | *Euprepiophis conspicillatus* | spelling | Euprepiophis conspicillata — TANG et al. 2021 |
| fowlea-asperrimus | *Fowlea asperrimus* | *Fowlea asperrima* | spelling | Fowlea asperrimus — PURKAYASTHA et al. 2019 |
| fowlea-flavipunctatus | *Fowlea flavipunctatus* | *Fowlea flavipunctata* | spelling | Fowlea flavipunctatus — PURKAYASTHA et al. 2019 |
| fowlea-melanozostus | *Fowlea melanozostus* | *Fowlea melanzosta* | spelling | Xenochrophis melanozostus — DAS 1996: 59 (RDB keeps the original spelling melanzosta) |
| fowlea-punctulatus | *Fowlea punctulatus* | *Fowlea punctulata* | spelling | Fowlea punctulatus — PURKAYASTHA et al. 2019 |
| gloydius-brevicauda | *Gloydius brevicauda* | *Gloydius brevicaudus* | spelling | spelling: Gloydius brevicauda vs Gloydius brevicaudus (no RDB synonym line; one or two letters apart, same range) |
| gongylosoma-longicauda | *Gongylosoma longicauda* | *Gongylosoma longicaudus* | spelling | Gongylosoma longicauda — SMITH 1925 |
| haldea-striatula | *Haldea striatula* | *Virginia striatula* | genus move | Haldea striatula – BAIRD & GIRARD 1853: 122 |
| hapsidophrys-lineatus | *Hapsidophrys lineatus* | *Hapsidophrys lineata* | spelling | Hapsidophrys lineatus FISCHER 1856: 111 |
| hapsidophrys-smaragdinus | *Hapsidophrys smaragdinus* | *Hapsidophrys smaragdina* | spelling | Hapsidophrys smaragdinus – BARBOZA DU BOCAGE 1895: 13 |
| hebius-beddomei | *Hebius beddomei* | *Sahyadriophis beddomei* | genus move | Hebius beddomei — GUO et al. 2014 |
| hebius-monticola | *Hebius monticola* | *Amphiesma monticola* | genus move | Hebius monticola — GUO et al. 2014 |
| hebius-parallelum | *Hebius parallelum* | *Hebius parallelus* | spelling | Hebius parallelum — GUO et al. 2014 |
| hydrophis-gracilis | *Hydrophis gracilis* | *Microcephalophis gracilis* | genus move | Hydrophis gracilis — FISCHER 1856: 54 |
| hypsiscopus-plumbea | *Hypsiscopus plumbea* | *Hypsiscopus plumbeus* | spelling | Hypsiscopus plumbea — MURPHY & VORIS 2014: 26 |
| indotyphlops-exiguus | *Indotyphlops exiguus* | *Pseudoindotyphlops exiguus* | genus move | Indotyphlops exiguus — HEDGES et al. 2014 |
| indotyphlops-porrectus | *Indotyphlops porrectus* | *Pseudoindotyphlops porrectus* | genus move | Indotyphlops porrectus — HEDGES et al. 2014 |
| lamprophis-abyssinicus | *Lamprophis abyssinicus* | *Pseudoboodon abyssinicus* | genus move | Lamprophis abyssinicus MOCQUARD 1906: 249 |
| lamprophis-erlangeri | *Lamprophis erlangeri* | *Bofa erlangeri* | genus move | Lamprophis erlangeri — NECAS 1997 |
| lamprophis-geometricus | *Lamprophis geometricus* | *Boaedon geometricus* | genus move | Lamprophis geometricus — KELLY et al. 2011 |
| lamprophis-guttatus | *Lamprophis guttatus* | *Alopecion guttatum* | genus move | Lamprophis guttatus — BOYCOTT 1992 |
| letheobia-decorosus | *Letheobia decorosus* | *Letheobia decorosa* | spelling | spelling: Letheobia decorosus vs Letheobia decorosa (no RDB synonym line; one or two letters apart, same range) |
| liodytes-pygaea | *Liodytes pygaea* | *Seminatrix pygaea* | genus move | Liodytes pygaea — MCVAY & CARSTENS 2013 |
| liopeltis-calamaria | *Liopeltis calamaria* | *Gongylosoma calamaria* | genus move | Liopeltis calamaria — WALL 1921: 251 |
| liopeltis-frenata | *Liopeltis frenata* | *Gongylosoma frenata* | genus move | Liopeltis frenata — WHITAKER & CAPTAIN 2004 |
| liopeltis-pallidonuchalis | *Liopeltis pallidonuchalis* | *Gongylosoma pallidonuchalis* | genus move | Liopeltis pallidonuchalis POYARKOV, NGUYEN & VOGEL 2019 |
| liopeltis-rappi | *Liopeltis rappi* | *Anguiculus rappii* | genus move | Liopeltis rappi — WALL 1924 |
| lycodon-albofuscus | *Lycodon albofuscus* | *Lepturophis albofuscus* | genus move | Lycodon albofuscus — BOULENGER 1893: 357 |
| lycodon-alcalai | *Lycodon alcalai* | *Stegonotus alcalai* | genus move | Lycodon alcalai OTA & ROSS 1994: 159 |
| lycodon-anakradaya | *Lycodon anakradaya* | *Dinodon anakradaya* | genus move | Lycodon anakradaya NGUYEN, DUONG, WOOD & GRISMER 2022 |
| lycodon-banksi | *Lycodon banksi* | *Dinodon banksi* | genus move | Lycodon banksi LUU, BONKOWSKI, NGUYEN, LE, CALAME & ZIEGLER 2018 |
| lycodon-bibonius | *Lycodon bibonius* | *Stegonotus bibonius* | genus move | Lycodon bibonius OTA & ROSS 1994: 162 |
| lycodon-butleri | *Lycodon butleri* | *Dinodon butleri* | genus move | Lycodon butleri BOULENGER 1900: 336 |
| lycodon-cardamomensis | *Lycodon cardamomensis* | *Dinodon cardamomensis* | genus move | Lycodon cardamomensis DALTRY & WÜSTER 2002: 499 |
| lycodon-cathaya | *Lycodon cathaya* | *Dinodon cathaya* | genus move | Lycodon cathaya WANG, QI, LYU, ZENG & WANG 2020 |
| lycodon-cavernicolus | *Lycodon cavernicolus* | *Dinodon cavernicolus* | genus move | Lycodon cavernicolus GRISMER, QUAH, ANUAR M.S., MuiN, WOOD & NOR 2014 |
| lycodon-chapaensis | *Lycodon chapaensis* | *Dinodon chapaensis* | genus move | Lycodon chapaensis — WANG et al. 2020 |
| lycodon-chrysoprateros | *Lycodon chrysoprateros* | *Stegonotus chrysoprateros* | genus move | Lycodon chrysoprateros OTA & ROSS 1994: 165 |
| lycodon-davidi | *Lycodon davidi* | *Dinodon davidi* | genus move | Lycodon davidi VOGEL, NGUYEN, KINGSADA & ZIEGLER 2012 |
| lycodon-davisonii | *Lycodon davisonii* | *Dryocalamus davisonii* | genus move | Lycodon davisonii — FIGUEROA et al. 2016 |
| lycodon-fasciatus | *Lycodon fasciatus* | *Dinodon fasciatus* | genus move | Lycodon fasciatus — BOULENGER 1890 |
| lycodon-flavozonatus | *Lycodon flavozonatus* | *Dinodon flavozonatus* | genus move | Lycodon flavozonatus — SILER et al. 2013 (by implication) |
| lycodon-futsingensis | *Lycodon futsingensis* | *Dinodon futsingensis* | genus move | Lycodon futsingensis — VOGEL et al. 2009 |
| lycodon-gammiei | *Lycodon gammiei* | *Dinodon gammiei* | genus move | Lycodon gammiei — BOULENGER 1890 |
| lycodon-gongshan | *Lycodon gongshan* | *Dinodon gongshan* | genus move | Lycodon gongshan VOGEL & LUO 2011 |
| lycodon-liuchengchaoi | *Lycodon liuchengchaoi* | *Dinodon liuchengchaoi* | genus move | Lycodon liuchengchaoi ZHANG, JIANG, VOGEL & RAO 2011 |
| lycodon-mackinnoni | *Lycodon mackinnoni* | *Lycodon bicolor* | now part of another species | Lycodon mackinnoni WALL 1906 |
| lycodon-muelleri | *Lycodon muelleri* | *Stegonotus philippinensis* | genus move + now part of another species | Lycodon muelleri — LANZA 1999: 97 |
| lycodon-multifasciatus | *Lycodon multifasciatus* | *Dinodon multifasciatus* | genus move | Lycodon ruhstrati multifasciatus — MORI 1984 |
| lycodon-multizonatus | *Lycodon multizonatus* | *Dinodon multizonatus* | genus move | Lycodon multizonatus — LEI et al. 2014 |
| lycodon-nympha | *Lycodon nympha* | *Dryocalamus nympha* | genus move | Lycodon nympha — SCHLEGEL 1837: 120 |
| lycodon-obvelatus | *Lycodon obvelatus* | *Dinodon obvelatus* | genus move | Lycodon obvelatus WANG, YU, VOGEL & CHE 2020 |
| lycodon-philippinus | *Lycodon philippinus* | *Stegonotus philippinus* | genus move | Lycodon philippinus — FIGUEROA et al. 2016 |
| lycodon-pictus | *Lycodon pictus* | *Dinodon pictus* | genus move | Lycodon pictus JANSSEN, PHAM, NGO, LE, NGUYEN & ZIEGLER 2019 |
| lycodon-rosozonatus | *Lycodon rosozonatus* | *Dinodon rosozonatus* | genus move | Lycodon rosozonatus — SILER et al. 2013 (by implication) |
| lycodon-rufozonatus | *Lycodon rufozonatus* | *Dinodon rufozonatus* | genus move | Lycodon rufozonatus — GÜNTHER 1864: 319 |
| lycodon-ruhstrati | *Lycodon ruhstrati* | *Dinodon ruhstrati* | genus move | Lycodon ruhstrati — LANZA 1999 |
| lycodon-sealei | *Lycodon sealei* | *Dinodon sealei* | genus move | Lycodon subcinctus sealei LEVITON 1955: 195 |
| lycodon-septentrionalis | *Lycodon septentrionalis* | *Dinodon septentrionalis* | genus move | Lycodon septentrionalis – BOULENGER 1890 |
| lycodon-serratus | *Lycodon serratus* | *Dinodon serratus* | genus move | Lycodon serratus WANG, YU, VOGEL & CHE 2020 |
| lycodon-sidiki | *Lycodon sidiki* | *Dinodon sidiki* | genus move | Lycodon sidiki WOSTL, HAMIDY, KURNIAWAN & SMITH 2017 |
| lycodon-solivagus | *Lycodon solivagus* | *Stegonotus solivagus* | genus move | Lycodon solivagus OTA & ROSS 1994 |
| lycodon-subannulatus | *Lycodon subannulatus* | *Dryocalamus subannulatus* | genus move | Lycodon subannulatus — FIGUEROA et al. 2016 |
| lycodon-subcinctus | *Lycodon subcinctus* | *Dinodon subcinctus* | genus move | Lycodon subcinctus SCHLEGEL 1826 (nomen nudum) |
| lycodon-synaptor | *Lycodon synaptor* | *Dinodon synaptor* | genus move | Lycodon synaptor VOGEL & DAVID 2010 |
| lycodon-tristrigatus | *Lycodon tristrigatus* | *Dryocalamus tristrigatus* | genus move | Lycodon tristrigatus — FIGUEROA et al. 2016 |
| lycodon-zayuensis | *Lycodon zayuensis* | *Dinodon zayuensis* | genus move | Lycodon zayuensis JIANG, WANG, JIN & CHE in CHE et al. 2020: 691 |
| lycodon-zoosvictoriae | *Lycodon zoosvictoriae* | *Dinodon zoosvictoriae* | genus move | Lycodon zoosvictoriae NEANG, HARTMANN, HUN, SOUTER & FUREY 2014 |
| lycodonomorphus-inornatus | *Lycodonomorphus inornatus* | *Elaiophis inornatus* | genus move | Lycodonomorphus inornatus — KELLY et al. 2011 |
| lycodonomorphus-subtaeniatus | *Lycodonomorphus subtaeniatus* | *Boaedon subtaeniatus* | genus move | Lycodonomorphus subtaeniatus subtaeniatus LAURENT 1954: 38 |
| micropechis-ikaheka | *Micropechis ikaheka* | *Micropechis ikaheca* | spelling | Micropechis ikaheka — BOULENGER 1896: 346 |
| micrurus-collaris | *Micrurus collaris* | *Leptomicrurus collaris* | genus move | Micrurus collaris — ROMANO 1971 |
| micrurus-narduccii | *Micrurus narduccii* | *Leptomicrurus narduccii* | genus move | Micrurus narduccii — SLOWINSKI 1995 |
| micrurus-renjifoi | *Micrurus renjifoi* | *Leptomicrurus renjifoi* | genus move | Micrurus renjifoi — SLOWINSKI 2001 (by implication) |
| micrurus-scutiventris | *Micrurus scutiventris* | *Leptomicrurus scutiventris* | genus move | Micrurus scutiventris — SLOWINSKI 1995 |
| myriopholis-blanfordi | *Myriopholis blanfordi* | *Myriopholis blanfordii* | spelling | Myriopholis blanfordi — ADALSTEINSSON, BRANCH, TRAPE, VITT & HEDGES 2009 |
| neelaps-bimaculatus | *Neelaps bimaculatus* | *Narophis bimaculatus* | genus move | Neelaps bimaculatus — COGGER 1983: 228 |
| neelaps-calonotus | *Neelaps calonotus* | *Neelaps calonotos* | spelling | Neelaps calonotus — GÜNTHER 1863: 24 (emend. for calonotos) |
| oligodon-kheriensis | *Oligodon kheriensis* | *Oligodon violaceus* | now part of another species | Oligodon kheriensis ACHARJI & RAY 1936: 519 |
| paratapinophis-praemaxillaris | *Paratapinophis praemaxillaris* | *Trimerodytes praemaxillaris* | genus move | Paratapinophis praemaxillaris ANGEL 1929: 78 |
| pareas-menglaensis | *Pareas menglaensis* | *Pareas berdmorei* | now part of another species | Pareas menglaensis WANG, CHE, LIU, KI, JIN, JIANG, SHI & GUO 2020 |
| pareas-xuelinensis | *Pareas xuelinensis* | *Pareas yunnanensis* | now part of another species | Pareas xuelinensis LIU & RAO 2021: 128 |
| philodryas-agassizii | *Philodryas agassizii* | *Pseudablabes agassizii* | genus move | Philodryas agassizii — WALLACH et al. 2014: 549 |
| philodryas-arnaldoi | *Philodryas arnaldoi* | *Pseudablabes arnaldoi* | genus move | Philodryas arnaldoi — GRAZZIOTIN et al. 2012 |
| philodryas-patagoniensis | *Philodryas patagoniensis* | *Pseudablabes patagoniensis* | genus move | Philodryas patagoniensis — HOGE 1964 |
| philodryas-pseudomamba | *Philodryas pseudomamba* | *Pseudablabes pseudomamba* | genus move | Philodryas pseudomamba DI PIETRO, SÁNCHEZ, POLJAK & ALCALDE 2026: 108 |
| phrynonax-polylepis | *Phrynonax polylepis* | *Phrynonax sexcarinatus* | now part of another species | Phrynonax poecilonotus polylepis — AMARAL 1929: 313 |
| pseudotomodon-trigonatus | *Pseudotomodon trigonatus* | *Tachymenis trigonatus* | genus move | Pseudotomodon trigonatus — SERIÉ 1936 |
| ramphotyphlops-acuticauda | *Ramphotyphlops acuticauda* | *Ramphotyphlops acuticaudus* | spelling | Ramphotyphlops acuticauda — PYRON & BURBRINK 2013 |
| rhabdophis-spilogaster | *Rhabdophis spilogaster* | *Tropidonophis spilogaster* | genus move | Rhabdophis spilogaster — HARDING & WELCH 1980 |
| rhinotyphlops-scortecci | *Rhinotyphlops scortecci* | *Rhinotyphlops scorteccii* | spelling | Rhinotyphlops scortecci — MCDIARMID, CAMPBELL & TOURÉ 1999: 87 |
| siagonodon-acutirostris | *Siagonodon acutirostris* | *Trilepida acutirostris* | genus move | Siagonodon acutirostris PINTO & CURCIO 2011 |
| sibon-sanniolus | *Sibon sanniolus* | *Geophis sanniolus* | genus move | Sibon sanniolus — LINER 1994 |
| stegonotus-admiraltiensis | *Stegonotus admiraltiensis* | *Lielaphis admiraltiensis* | genus move | Stegonotus admiraltiensis RUANE, RICHARDS, MCVAY, TJATURADI, KREY & AUSTIN 2017: 21 |
| stegonotus-aplini | *Stegonotus aplini* | *Lielaphis aplini* | genus move | Stegonotus aplini O’SHEA & RICHARDS 2021 |
| stegonotus-aruensis | *Stegonotus aruensis* | *Lielaphis aruensis* | genus move | Stegonotus aruensis — KAISER et al. 2018: 31 |
| stegonotus-australis | *Stegonotus australis* | *Lielaphis australis* | genus move | Stegonotus australis — KAISER et al. 2018: 27 |
| stegonotus-derooijae | *Stegonotus derooijae* | *Lielaphis derooijae* | genus move | Stegonotus derooijae RUANE, RICHARDS, MCVAY, TJATURADI, KREY & AUSTIN 2017: 13 |
| stegonotus-diehli | *Stegonotus diehli* | *Lielaphis diehli* | genus move | Stegonotus diehli LINDHOLM 1905 |
| stegonotus-guentheri | *Stegonotus guentheri* | *Lielaphis guentheri* | genus move | Stegonotus guentheri BOULENGER 1895: 31 |
| stegonotus-heterurus | *Stegonotus heterurus* | *Lielaphis heterurus* | genus move | Stegonotus heterurus BOULENGER 1893: 367 |
| stegonotus-iridis | *Stegonotus iridis* | *Lielaphis iridis* | genus move | Stegonotus iridis RUANE, RICHARDS, MCVAY, TJATURADI, KREY & AUSTIN 2017 |
| stegonotus-keyensis | *Stegonotus keyensis* | *Lielaphis keyensis* | genus move | Stegonotus keyensis — KAISER et al. 2018: 35 |
| stegonotus-melanolabiatus | *Stegonotus melanolabiatus* | *Lielaphis melanolabiatus* | genus move | Stegonotus melanolabiatus RUANE, RICHARDS, MCVAY, TJATURADI, KREY & AUSTIN 2017: 18 |
| stegonotus-modestus | *Stegonotus modestus* | *Lielaphis modestus* | genus move | Stegonotus modestus — WERNER 1899 |
| stegonotus-nancuro | *Stegonotus nancuro* | *Lielaphis nancuro* | genus move | Stegonotus nancuro KAISER, KAISER, MECKE & O’SHEA 2021 |
| stegonotus-reticulatus | *Stegonotus reticulatus* | *Lielaphis reticulatus* | genus move | Stegonotus reticulatus BOULENGER 1895: 31 |
| tachymenis-affinis | *Tachymenis affinis* | *Tachymenoides affinis* | genus move | Tachymenis affinis BOULENGER 1896: 119 |
| tachymenis-attenuata | *Tachymenis attenuata* | *Galvarinus attenuatus* | genus move | Tachymenis attenuata WALKER 1945: 24 |
| tachymenis-chilensis | *Tachymenis chilensis* | *Galvarinus chilensis* | genus move | Tachymenis chilensis — GIRARD 1854: 226 |
| taeniophallus-affinis | *Taeniophallus affinis* | *Dibernardia affinis* | genus move | Taeniophallus affinis — MYERS & CADLE 1994 |
| taeniophallus-bilineatus | *Taeniophallus bilineatus* | *Dibernardia bilineata* | genus move | Taeniophallus bilineatus — MYERS & CADLE 1994 |
| taeniophallus-occipitalis | *Taeniophallus occipitalis* | *Adelphostigma occipitalis* | genus move | Taeniophallus occipitalis — MYERS & CADLE 1994 |
| taeniophallus-persimilis | *Taeniophallus persimilis* | *Dibernardia persimilis* | genus move | Taeniophallus persimilis — SCHARGEL et al. 2005 |
| taeniophallus-poecilopogon | *Taeniophallus poecilopogon* | *Dibernardia poecilopogon* | genus move | Taeniophallus poecilopogon — MYERS & CADLE 1994 |
| taeniophallus-quadriocellatus | *Taeniophallus quadriocellatus* | *Adelphostigma quadriocellata* | genus move | Taeniophallus quadriocellatus SANTOS, DI-BERNARDO & DE LEMA 2008 |
| thamnodynastes-almae | *Thamnodynastes almae* | *Dryophylax almae* | genus move | Thamnodynastes almae FRANCO & FERREIRA 2003 |
| thamnodynastes-ceibae | *Thamnodynastes ceibae* | *Dryophylax ceibae* | genus move | Thamnodynastes ceibae BAILEY & THOMAS 2007 |
| thamnodynastes-chaquensis | *Thamnodynastes chaquensis* | *Dryophylax chaquensis* | genus move | Thamnodynastes chaquensis BERGNA & ALVAREZ 1993: 7 |
| thamnodynastes-chimanta | *Thamnodynastes chimanta* | *Dryophylax chimanta* | genus move | Thamnodynastes chimanta ROZE 1958: 305 |
| thamnodynastes-corocoroensis | *Thamnodynastes corocoroensis* | *Dryophylax corocoroensis* | genus move | Thamnodynastes corocoroensis GORZULA & AYARZAGÜENA 1996 |
| thamnodynastes-dixoni | *Thamnodynastes dixoni* | *Dryophylax dixoni* | genus move | Thamnodynastes dixoni BAILEY & THOMAS 2007 |
| thamnodynastes-duida | *Thamnodynastes duida* | *Dryophylax duida* | genus move | Thamnodynastes duida MYERS & DONNELLY 1996 |
| thamnodynastes-gambotensis | *Thamnodynastes gambotensis* | *Dryophylax gambotensis* | genus move | Thamnodynastes gambotensis PÉREZ-SANTOS & MORENO 1989 |
| thamnodynastes-hypoconia | *Thamnodynastes hypoconia* | *Dryophylax hypoconia* | genus move | Thamnodynastes hypoconia — CEI, BERGNA & ALVAREZ 1992 |
| thamnodynastes-lanei | *Thamnodynastes lanei* | *Zonateres lanei* | genus move | Thamnodynastes lanei BAILEY, THOMAS & DA SILVA 2005 |
| thamnodynastes-longicauda | *Thamnodynastes longicauda* | *Thamnodynastes longicaudus* | spelling | Thamnodynastes longicauda — TREVINE et al. 2021 |
| thamnodynastes-marahuaquensis | *Thamnodynastes marahuaquensis* | *Dryophylax marahuaquensis* | genus move | Thamnodynastes marahuaquensis GORZULA & AYARZAGÜENA 1996 |
| thamnodynastes-nattereri | *Thamnodynastes nattereri* | *Dryophylax nattereri* | genus move | Thamnodynastes nattereri —BOETTGER 1905: 236 |
| thamnodynastes-paraguanae | *Thamnodynastes paraguanae* | *Dryophylax paraguanae* | genus move | Thamnodynastes paraguanae BAILEY & THOMAS 2007 |
| thamnodynastes-phoenix | *Thamnodynastes phoenix* | *Dryophylax phoenix* | genus move | Thamnodynastes phoenix FRANCO, TREVINE, MONTINGELLI & ZAHER 2017 |
| thamnodynastes-ramonriveroi | *Thamnodynastes ramonriveroi* | *Dryophylax ramonriveroi* | genus move | Thamnodynastes ramonriveroi MANZANILLA & SÁNCHEZ 2005 |
| thamnodynastes-rutilus | *Thamnodynastes rutilus* | *Mesotes rutilus* | genus move | Thamnodynastes rutilus — VANZOLINI 1948: 382 |
| thamnodynastes-strigatus | *Thamnodynastes strigatus* | *Mesotes strigatus* | genus move | Thamnodynastes strigatus — BOULENGER 1886: 437 |
| thamnodynastes-yavi | *Thamnodynastes yavi* | *Dryophylax yavi* | genus move | Thamnodynastes yavi MYERS & DONNELLY 1996 |
| tomodon-ocellatus | *Tomodon ocellatus* | *Tachymenis ocellata* | genus move | Tomodon ocellatus — BOULENGER 1886: 435 |
| tomodon-orestes | *Tomodon orestes* | *Apographon orestes* | genus move | Tomodon orestes HARVEY & MUÑOZ 2004 |
| toxicodryas-adamanteus | *Toxicodryas adamanteus* | *Toxicodryas adamantea* | spelling | Toxicodryas adamanteus GREENBAUM, ALLEN, VAUGHAN, PAUWELS, WALLACH, KUSAMBA, MUNINGA, ARISTOTE, MALI, BADJEDJEA, PENNER, RÖDEL, RIVERA, STERKHOVA, JOHNSON, TAPONDJOU & BROWN 2021: 27 |
| trachyboa-boulengeri | *Trachyboa boulengeri* | *Tropidophis boulengeri* | genus move | Trachyboa boulengeri PERACCA 1910 |
| trachyboa-gularis | *Trachyboa gularis* | *Tropidophis gularis* | genus move | Trachyboa gularis PETERS 1860 |
| tropidodipsas-annulifera | *Tropidodipsas annulifera* | *Geophis annuliferus* | genus move | Tropidodipsas annulifera BOULENGER 1894: 297 |
| tropidodipsas-sartorii | *Tropidodipsas sartorii* | *Geophis sartorii* | genus move | Tropidodipsas sartorii COPE 1863: 100 |
| urotheca-dumerilli | *Urotheca dumerilli* | *Urotheca dumerilii* | spelling | Urotheca dumerilli — GARMAN 1887: 280 |
| vipera-transcaucasiana | *Vipera transcaucasiana* | *Vipera meridionalis* | now part of another species | Vipera meridionalis transcaucasiana BOULENGER 1913: 283 |
| xyelodontophis-uluguruensis | *Xyelodontophis uluguruensis* | *Thelotornis uluguruensis* | genus move | Xyelodontophis uluguruensis BROADLEY & WALLACH 2002: 66 |

### Duplicates merged (81 cards removed; saved data moves to the kept card via SL_ALIAS; old page redirects)

| removed card id | its name | kept card (same species) | RDB evidence |
|---|---|---|---|
| alsophis-sajdaki | *Alsophis sajdaki* | alsophis-antiguae | Alsophis antiguae sajdaki HENDERSON 1990 |
| apostolepis-cerradoensis | *Apostolepis cerradoensis* | apostolepis-albicollaris | Apostolepis cerradoensis DE LEMA 2003 |
| argyrophis-giandinhensis | *Argyrophis giandinhensis* | argyrophis-giadinhensis | spelling: Argyrophis giandinhensis vs Argyrophis giadinhensis (no RDB synonym line; one or two letters apart, same range) |
| atractus-ochrosetrus | *Atractus ochrosetrus* | atractus-ventrimaculatus | Atractus ochrosetrus ESQUEDA & LA MARCA 2005 |
| atractus-tamaensis | *Atractus tamaensis* | atractus-pamplonensis | Atractus tamaensis ESQUEDA & LA MARCA 2005 |
| australiasis-amethystinus | *Australiasis amethystinus* | simalia-amethistina | Australiasis amethystinus — WELLS & WELLINGTON 1984: 106 |
| azemiops-kharini | *Azemiops kharini* | azemiops-feae | Azemiops kharini ORLOV, RYABOV & NGUYEN 2013: 119 |
| boiga-ochracea | *Boiga ochracea* | boiga-multomaculata | Boiga multomaculata ochracea (THEOBALD 1868) |
| boiga-whitakeri | *Boiga whitakeri* | boiga-dightoni | Boiga whitakeri GANESH, MALLIK, ACHYUTHAN, SHANKER & VOGEL 2021 |
| cerastes-boehmei | *Cerastes boehmei* | cerastes-vipera | Cerastes boehmei WAGNER & WILMS 2010 |
| chionactis-annulata | *Chionactis annulata* | sonora-annulata | Chionactis occipitalis annulata — SMITH & HOLLAND 1971 |
| coluber-slevini | *Coluber slevini* | masticophis-slevini | Coluber slevini — ENDERSON et al. 2009 |
| coluber-viridiflavus | *Coluber viridiflavus* | hierophis-viridiflavus | Coluber viridiflavus viridiflavus — MERTENS 1967: 136 |
| crotalus-tortugensis | *Crotalus tortugensis* | crotalus-atrox | Crotalus tortugensis VAN DENBURGH & SLEVIN 1921 (fide CASTOE et al. 2007) |
| cryptelytrops-honsonensis | *Cryptelytrops honsonensis* | trimeresurus-honsonensis | Cryptelytrops honsonensis GRISMER, NGO & GRISMER 2008 |
| daboia-deserti | *Daboia deserti* | daboia-mauritanica | Daboia lebetina deserti — OBST 1983 |
| elaphe-lineata | *Elaphe lineata* | zamenis-lineatus | Elaphe lineata — LENK & WÜSTER 1999 |
| emydocephalus-szczerbaki | *Emydocephalus szczerbaki* | emydocephalus-annulatus | Emydocephalus szczerbaki DOTSENKO 2011 (fide NANKIVELL et al. 2020) |
| ephalophis-greyi | *Ephalophis greyi* | ephalophis-greyae | Ephalophis greyi SMITH 1931: 397 |
| hydrophis-cantoris | *Hydrophis cantoris* | microcephalophis-cantoris | Hydrophis cantoris GÜNTHER 1864: 374 |
| hydrophis-mcdowelli | *Hydrophis mcdowelli* | hydrophis-macdowelli | Hydrophis mcdowelli — COGGER 2000: 717 |
| leptodeira-polysticta | *Leptodeira polysticta* | leptodeira-septentrionalis | Leptodeira septentrionalis polysticta (GÜNTHER 1895) |
| leptophis-haileyi | *Leptophis haileyi* | leptophis-coeruleodorsus | Leptophis haileyi MURPHY, CHARLES, LEHTINEN & KOELLER 2013 |
| leptotyphlops-ionidesi | *Leptotyphlops ionidesi* | myriopholis-ionidesi | Leptotyphlops ionidesi BROADLEY & WALLACH 2007: 27 |
| leptotyphlops-tanae | *Leptotyphlops tanae* | myriopholis-tanae | Leptotyphlops tanae BROADLEY & WALLACH 2007: 28 |
| liasis-dunni | *Liasis dunni* | liasis-mackloti | Liasis mackloti dunni STULL 1932 |
| liasis-savuensis | *Liasis savuensis* | liasis-mackloti | Liasis mackloti savuensis BRONGERSMA 1956 |
| liotyphlops-beui | *Liotyphlops beui* | liotyphlops-ternetzii | Liotyphlops beui — DIXON & KOFRON 1984: 258 |
| liotyphlops-sousai | *Liotyphlops sousai* | liotyphlops-ternetzii | Liotyphlops sousai MARRA-SANTOS & REIS 2018 |
| lycodon-anamallensis | *Lycodon anamallensis* | lycodon-fasciolatus | Lycodon anamallensis GÜNTHER 1864: 318 |
| lycodon-meridionale | (lumped) | lycodon-flavozonatus | Lycodon meridionale — SILER et al. 2013 (RDB synonym of Dinodon flavozonatus) |
| lycodon-meridionalis | (lumped) | lycodon-flavozonatus | Lycodon meridionalis — HECHT et al. 2013 (RDB synonym of Dinodon flavozonatus) |
| lycodryas-carleti | *Lycodryas carleti* | lycodryas-gaimardi | Lycodryas carleti — NAGY et al. 2010 |
| micrurus-bernadi | *Micrurus bernadi* | micrurus-tener | Micrurus bernadi — SCHMIDT 1933 |
| micrurus-catamayensis | *Micrurus catamayensis* | micrurus-bocourti | Micrurus catamayensis ROZE 1989 (fide VALENCIA et al. 2016) |
| micrurus-nebularis | *Micrurus nebularis* | micrurus-ephippifer | Micrurus nebularis ROZE 1989: 9 |
| micrurus-pachecogili | *Micrurus pachecogili* | micrurus-ephippifer | Micrurus pachecogili CAMPBELL 2000 |
| micrurus-peruvianus | *Micrurus peruvianus* | micrurus-ornatissimus | Micrurus peruvianus SCHMIDT 1936 |
| micrurus-petersi | *Micrurus petersi* | micrurus-ornatissimus | Micrurus steindachneri petersi ROZE 1967: 45 |
| micrurus-steindachneri | *Micrurus steindachneri* | micrurus-ornatissimus | Micrurus steindachneri — ROZE 1967 |
| micrurus-tikuna | *Micrurus tikuna* | micrurus-ornatissimus | Micrurus tikuna FEITOSA, DA SILVA Jr, PIRES, ZAHER & COSTA-PRUDENTE 2015 |
| montivipera-latifii | *Montivipera latifii* | montivipera-raddei | Montivipera raddei latifii (MERTENS, DAREVSKY & KLEMMER 1967) |
| morelia-kinghorni | *Morelia kinghorni* | simalia-kinghorni | Morelia kinghorni — HARVEY et al. 2000: 161 |
| oligodon-cattienensis | *Oligodon cattienensis* | oligodon-cinereus | Oligodon cattienensis VASSILIEVA et al. 2013 |
| pareas-geminatus | (lumped) | pareas-xuelinensis | Pareas geminatus DING et al. 2020 (RDB synonym of Pareas yunnanensis) |
| phisalixella-iarakaensis | *Phisalixella iarakaensis* | phisalixella-arctifasciata | Phisalixella iarakaensis — NAGY et al. 2010 |
| platyceps-insulanus | *Platyceps insulanus* | platyceps-rhodorachis | Platyceps insulanus — WALLACH et al. 2014: 554 |
| platyceps-tessellata | *Platyceps tessellata* | platyceps-rhodorachis | Platyceps tessellata — PERRY 2012 |
| plecturus-aureus | *Plecturus aureus* | plectrurus-aureus | spelling: Plecturus aureus vs Plectrurus aureus (no RDB synonym line; one or two letters apart, same range) |
| plecturus-perroteti | *Plecturus perroteti* | plectrurus-perroteti | spelling: Plecturus perroteti vs Plectrurus perroteti (no RDB synonym line; one or two letters apart, same range) |
| polyodontognathus-caerulescens | *Polyodontognathus caerulescens* | hydrophis-caerulescens | Polyodontognathus caerulescens — WALL 1921: 375 |
| psammophis-namibensis | *Psammophis namibensis* | psammophis-leightoni | Psammophis leightoni namibensis BROADLEY 1975 |
| psammophis-trinasalis | *Psammophis trinasalis* | psammophis-leightoni | Psammophis sibilans trinasalis WERNER 1902: 340 |
| rena-dissecta | *Rena dissecta* | rena-dulcis | Rena dissecta — ADALSTEINSSON et al. 2009 |
| rena-myopica | *Rena myopica* | rena-dulcis | Rena myopica — ADALSTEINSSON, BRANCH, TRAPE, VITT & HEDGES 2009 |
| sinomicrurus-hatori | *Sinomicrurus hatori* | sinomicrurus-sauteri | Sinomicrurus sauteri hatori (TAKAHASHI 1930) |
| sinomicrurus-houi | *Sinomicrurus houi* | sinomicrurus-kelloggi | Sinomicrurus houi WANG, PENG & HUANG in PENG et al. 2018 |
| sinomicrurus-nigriventer | *Sinomicrurus nigriventer* | sinomicrurus-macclellandi | Sinomicrurus macclellandi nigriventer (WALL 1908) |
| sphalerosophis-microlepis | *Sphalerosophis microlepis* | spalerosophis-microlepis | spelling: Sphalerosophis microlepis vs Spalerosophis microlepis (no RDB synonym line; one or two letters apart, same range) |
| stoliczkia-borneensis | *Stoliczkia borneensis* | paraxenodermus-borneensis | Stoliczkia borneensis — MANTHEY & GROSSMANN 1997: 394 |
| thamnophis-conanti | *Thamnophis conanti* | thamnophis-bogerti | Thamnophis conanti ROSSMAN & BURBRINK 2005: 29 |
| thamnophis-lineri | *Thamnophis lineri* | thamnophis-bogerti | Thamnophis lineri ROSSMAN & BURBRINK 2005: 25 |
| thrasops-aethiopissa | *Thrasops aethiopissa* | rhamnophis-aethiopissa | Thrasops aethiopissa aethiopissa — TRAPE & ROUX-ESTÈVE 1995: 40 |
| toxicocalamus-buegersi | *Toxicocalamus buegersi* | toxicocalamus-buergersi | spelling: Toxicocalamus buegersi vs Toxicocalamus buergersi (no RDB synonym line; one or two letters apart, same range) |
| trimeresurus-andalasensis | *Trimeresurus andalasensis* | craspedocephalus-andalasensis | Trimeresurus andalasensis DAVID, VOGEL, VIJAYAKUMAR & VIDAL 2006 |
| trimeresurus-barati | *Trimeresurus barati* | trimeresurus-sabahi | Trimeresurus sabahi barati REGENASS & KRAMER 1981 |
| trimeresurus-buniana | *Trimeresurus buniana* | trimeresurus-sabahi | Trimeresurus sabahi buniana GRISMER, GRISMER & MCGUIRE 2006 |
| trimeresurus-guoi | *Trimeresurus guoi* | trimeresurus-albolabris | Trimeresurus albolabris guoi CHEN, SHI, VOGEL & DING 2021 |
| trimeresurus-macrolepis | *Trimeresurus macrolepis* | craspedocephalus-macrolepis | Trimeresurus macrolepis BEDDOME 1862: 2 |
| trimeresurus-strigatus | *Trimeresurus strigatus* | craspedocephalus-strigatus | Trimeresurus strigatus GRAY 1842: 49 |
| trimeresurus-toba | *Trimeresurus toba* | trimeresurus-sabahi | Trimeresurus sabahi toba DAVID, PETRI, VOGEL & DORIA 2009 |
| trimeresurus-wiroti | *Trimeresurus wiroti* | craspedocephalus-wiroti | Trimeresurus wiroti TRUTNAU 1981: 188 |
| trimeresurus-yingjiangensis | *Trimeresurus yingjiangensis* | trimeresurus-popeiorum | Trimeresurus yingjiangensis CHEN, ZHANG, SHI, TANG, GUO, SONG & DING 2019 |
| vipera-barani | *Vipera barani* | vipera-berus | Vipera berus barani BÖHME & JOGER 1983 |
| vipera-ebneri | *Vipera ebneri* | vipera-eriwanensis | Vipera ursinii ebneri KNÖPFLER & SOCHUREK 1955 |
| vipera-illyrica | *Vipera illyrica* | vipera-ammodytes | Vipera ammodytes illyrica LAURENTI 1768 |
| vipera-walser | *Vipera walser* | vipera-berus | Vipera berus walser GHIELMI, MENEGON, MARSDEN, LADDAGA & URSENBACHER 2016 |
| walterinnesia-morgani | *Walterinnesia morgani* | walterinnesia-aegyptia | Walterinnesia morgani — NILSON & RASTEGAR-POUYANI 2007 |
| xenochrophis-piscator | *Xenochrophis piscator* | fowlea-piscator | Xenochrophis piscator MALNATE & MINTON 1965 |
| xerotyphlops-luristanicus | *Xerotyphlops luristanicus* | xerotyphlops-vermicularis | Xerotyphlops luristanicus TORKI 2017 |
| zaocys-dhumnades | *Zaocys dhumnades* | ptyas-dhumnades | Zaocys dhumnades — COPE 1860 |

### Kept and flagged: not an accepted name in the RDB checklist, no RDB synonym line found (37)

crotalus-caliginis (*Crotalus caliginis*), crotalus-muertensis (*Crotalus muertensis*), coluber-ibiboboca (*Coluber ibiboboca*), pseudoboa-krait (*Pseudoboa krait*), hebius-nicobariensis (*Hebius nicobariensis*), oligodon-lipipengi (*Oligodon lipipengi*), acrochordus-dubius (*Acrochordus dubius*), popeia-buniana (*Popeia buniana*), macrovipera-schweizeri (*Macrovipera schweizeri*), geophis-russatus (*Geophis russatus*), uromacerina-ricardinii (*Uromacerina ricardinii*), storeria-hidalgoensis (*Storeria hidalgoensis*), argyrogena-fasciolata (*Argyrogena fasciolata*), atractus-vertebrolineatus (*Atractus vertebrolineatus*), atractus-mijaresi (*Atractus mijaresi*), atractus-trivittatus (*Atractus trivittatus*), eridiphas-marcosensis (*Eridiphas marcosensis*), lycodon-dumerilii (*Lycodon dumerilii*), pantherophis-spiloides (*Pantherophis spiloides*), rhabdophis-guangdongensis (*Rhabdophis guangdongensis*), montivipera-kuhrangica (*Montivipera kuhrangica*), coluber-rubriceps (*Coluber rubriceps*), crotalus-lugubris (*Crotalus lugubris*), liasis-timoriensis (*Liasis timoriensis*), atractus-eriki (*Atractus eriki*), bothrops-rhombeatus (*Bothrops rhombeatus*), coluber-alternans (*Coluber alternans*), coluber-melanepis (*Coluber melanepis*), coluber-gyarosensis (*Coluber gyarosensis*), oligodon-arenarius (*Oligodon arenarius*), platyceps-atayevi (*Platyceps atayevi*), holarchus-konishii (*Holarchus konishii*), apostolepis-mariae (*Apostolepis mariae*), atractus-pyroni (*Atractus pyroni*), platyceps-schmidtleri (*Platyceps schmidtleri*), apostolepis-alphonsehogei (*Apostolepis alphonsehogei*), apostolepis-collaris (*Apostolepis collaris*)

### In the RDB checklist and extinct in SnakeList (5, recently extinct species RDB counts)

*Bolyeria multocarinata*, *Clelia errabunda*, *Borikenophis sanctaecrucis*, *Erythrolamprus cursor*, *Erythrolamprus perfuscus*

### Photos: 86 of 267 added species have an openly licensed, research-grade photo; 181 show the placeholder

Without a photo: *Achalinus dabieshanensis*, *Achalinus nanshanensis*, *Achalinus quangi*, *Achalinus sheni*, *Achalinus vanhoensis*, *Ahaetulla longirostris*, *Anguiculus dicaprioi*, *Apostolepis quinquelineata*, *Apostolepis rondoni*, *Aspidomorphus dimorphus*, *Atractus arangoi*, *Atractus dativus*, *Atractus muisca*, *Atractus nemosophis*, *Atractus pearti*, *Atractus tritono*, *Atractus uroborus*, *Atractus xaxi*, *Boaedon arabicus*, *Boaedon broadleyi*, *Boaedon subniger*, *Bothriechis hussaini*, *Bothriechis khwargi*, *Bothriechis rahimi*, *Bothriechis torvus*, *Brachyophis cornii*, *Brachyophis krameri*, *Brachyorrhos albus*, *Buhoma marlieri*, *Bungarus sagittatus*, *Bungarus wanghaotingi*, *Calamaria annamensis*, *Calamaria berezowskii*, *Calamaria jinggangensis*, *Calamaria synergis*, *Chironius cochranae*, *Chironius dracomaris*, *Colubroelaps adleri*, *Crotalus brunneus*, *Crotalus exiguus*, *Dasypeltis loveridgei*, *Dendrelaphis anthracina*, *Dendrelaphis atra*, *Dendrelaphis melanarkys*, *Dendrelaphis roseni*, *Dendrelaphis thasuni*, *Dinodon calcarophilus*, *Dinodon duytan*, *Dinodon latifasciatus*, *Dinodon poyarkovi*, *Dinodon yunnanensis*, *Dipsadoboa riparia*, *Dispholidus pembae*, *Dispholidus punctatus*, *Elaphe druzei*, *Erythrolamprus darwinnunezi*, *Geophis berillus*, *Geophis cansecoi*, *Gloydius variegatus*, *Gonyosoma iadinum*, *Grayia obscura*, *Hebius citrinoventer*, *Hebius gilhodesi*, *Hebius jingdongensis*, *Hebius shantianfangi*, *Hebius vogeli*, *Helicops acangussu*, *Hemachatus nyangensis*, *Herpetoreas abros*, *Herpetoreas davidi*, *Herpetoreas murlen*, *Hologerrhum dermali*, *Hypsiscopus indonesiensis*, *Indotyphlops combank*, *Indotyphlops laca*, *Lampropeltis nigrita*, *Leptophis mystacinus*, *Leptotyphlops lepezi*, *Letheobia wrayi*, *Levitonius mirus*, *Liotyphlops caracasensis*, *Liotyphlops petersii*, *Liotyphlops pino*, *Lycodon irwini*, *Lytorhynchus gaddi*, *Masticophis lineatus*, *Micrurus anibal*, *Micrurus balzani*, *Micrurus bolivianus*, *Micrurus michoacanensis*, *Myersophis alpestris*, *Myriopholis mackayi*, *Myrrophis dakkrongensis*, *Oligodon amabilis*, *Oligodon transcaspicus*, *Oligodon zhangfujii*, *Opheodrys carinatus*, *Ophiophagus salvatana*, *Ovophis anitae*, *Ovophis jenkinsi*, *Ovophis zhaoermii*, *Paikwaophis kruki*, *Pareas baiseensis*, *Pareas capitulatus*, *Pareas dabieshanensis*, *Pareas dulongjiangensis*, *Pareas guanyinshanensis*, *Pareas melanops*, *Pareas orientalis*, *Phalotris bilineatus*, *Phalotris punctatus*, *Phalotris suspectus*, *Philothamnus chifunderai*, *Plagiopholis acuta*, *Plagiopholis maculosa*, *Plagiopholis pluvialis*, *Platyceps gallagheri*, *Platyceps masirae*, *Platyceps smithii*, *Prosymna collaris*, *Protobothrops flavirostris*, *Pseudechis pailsei*, *Pseudechis rossignolii*, *Pseudoxenodon jacobsonii*, *Ptyas bachmaensis*, *Ramphotyphlops erebus*, *Rena klauberi*, *Rhabdophis hmongorum*, *Rhabdophis kaiyuanensis*, *Rhabdophis shuichengensis*, *Rhamphiophis maradiensis*, *Rhinophis dinarzardae*, *Rhinophis martin*, *Rhinophis siruvaniensis*, *Rhynchocalamus hejazicus*, *Sinomicrurus gorei*, *Sinomicrurus iwasakii*, *Smithophis leptofasciatus*, *Smithophis mizoramensis*, *Sonora punctatissima*, *Stegonotus dorsalis*, *Tachymenoides goodallae*, *Tachymenoides harrisonfordi*, *Tantilla carolina*, *Tantilla palamala*, *Tantilla selmae*, *Telescopus crocheti*, *Telescopus forskali*, *Telescopus geniezi*, *Telescopus guentheri*, *Telescopus insularis*, *Telescopus mazuchi*, *Telescopus reussi*, *Telescopus salvadori*, *Telescopus smidi*, *Telescopus urii*, *Telescopus wangariae*, *Teretrurus agumbensis*, *Teretrurus albiventer*, *Teretrurus periyarensis*, *Teretrurus siruvaniensis*, *Toxicocalamus loennbergii*, *Toxicocalamus nymani*, *Trachischium nyalamense*, *Trimeresurus ayeyarwadyensis*, *Trimeresurus calamitas*, *Trimeresurus cyanolabris*, *Trimeresurus hongheensis*, *Trimeresurus kirscheyi*, *Trimeresurus loong*, *Trimeresurus nujiang*, *Trimeresurus pretiosus*, *Trimeresurus uetzi*, *Trimeresurus whitteni*, *Tropidodipsas guerreroensis*, *Tropidophis leonae*, *Typhlops cubae*, *Uropeltis caudomaculata*, *Uropeltis guentheri*, *Xenopeltis intermedius*, *Xylophis chenkaruppan*
