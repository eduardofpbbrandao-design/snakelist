# Extinct snake catalogue - D19-CAT-EXTINCT (19 Dec 2026)

Brief (Eduardo): "EXPAND THE EXTINCT SNAKE CATALOG USING RELIABLE FOSSIL RECORDS" - species, not genera; fossil species vs historical
extinctions vs synonyms vs doubtful vs disputed; period, age, localities, references; size only where published; never a reconstruction
presented as a photograph; "No verified image available" placeholder; never claim every extinct snake is known.

Status: **TESTED - NOT DEPLOYED** (branch only; the lead merges).

| Component | Class | Why |
|---|---|---|
| Fossil cards (169) | POLISH | kept; 3 demoted (duplicate / synonyms, user data moved), 1 spelling fixed, 11 shown with PBDB's current combination on the page |
| Extinct catalogue | REBUILD | was 169 hand/PBDB cards with no status check; now a re-runnable PBDB comparison (`tools/fossil_catalog.py`) with hand-checked decisions (`data/fossil-catalog-review.json`) |
| Added species | NEW | 135 extinct species (134 PBDB-valid + *Tametara mirim* 2026), appended at the end of the card list |
| Search | POLISH | synonyms / other combinations of fossil cards find their card (`#fossil-names`) |
| Fossil image placeholder | REDESIGN | old: a generic snake-skeleton drawing (could be read as a reconstruction of that species), caption "no photo can exist" (wrong: fossil photos exist). New: one consistent placeholder that says "No verified image available" on every fossil card and page |
| Fossil species pages | POLISH | new "Name and classification" and "Age range of its fossils" blocks, references (PBDB + the name's reference with DOI), "Known fossil material" listed as not yet documented; "Photos: No verified image available" |
| Recently extinct modern species (6) | KEEP | already labelled in the living taxonomy (`EXTINCT`), not fossil cards |
| Counts | KEEP (mechanism) | `SL_COUNTS` and about/stats.json are computed from the cards: now 4,405 = 4,098 living + 307 extinct (301 fossil-only species + 6 historical extinctions) |

## What PBDB is and is not
Source: The Paleobiology Database (https://paleobiodb.org), API 1.2, downloaded 19 Dec 2026 (`data/fossil-catalog/pbdb-*.json`:
535 species-rank names under Ophidia, 1,509 species-level occurrences, 497 references). Ophidia was used (not just Serpentes) so stem
snakes (Najash, Sanajeh, Haasiophis, Norisophis, Seismophis) are included and labelled "stem snake (Ophidia, outside crown-group Serpentes)".
PBDB is a community database: it is **not complete** (many fossil snake species, e.g. several described by Georgalis, Szyndlar, Head,
are missing or only partly entered), some data are wrong (impossible authority years, homonyms, a few misdated occurrences), and its
family placements are sometimes old (it still uses Crotalidae, Natricidae, Loxocemidae for Ogmophis). The pages say "listed by the
Paleobiology Database" rather than presenting PBDB's opinion as settled. SnakeList does not claim to list every extinct snake.

## Rules used (in `tools/fossil_catalog.py`)
- **Added** only if: PBDB status valid, PBDB marks it extinct, authority + year, a reference, at least one dated occurrence in a known
  country, PBDB places it in a snake group, it is not a living card, and it is not (nearly) the same name + year as an existing card.
- **Card age** = midpoint of the youngest well-dated occurrence (span <= 8 Myr), the same rule as the earlier `data/fossil-pbdb.json`;
  a single record more than 10 Myr younger than all others is not used for the age and is named on the page (2 species).
- **Family**: PBDB's, normalised to SnakeList's (Crotalidae -> Viperidae, Natricidae -> Colubridae, Pachyophiidae -> Simoliophiidae,
  spelling fixes); no family where PBDB has none (the page shows the higher group instead); Ogmophis: family left empty (uncertain).
- **Nothing living-snake-like is invented** for a fossil: venom flag 0, no conservation status, no reproduction, no range map of a
  living range (the map says "where its fossils were found"), Danger to humans = "extinct" (data/danger.json rebuilt).
- Synonyms, nomina dubia/nuda/vana and replaced names are **not counted**; those whose accepted species has a card are searchable.

## Re-running after a merge (merge notes)
```
python3 tools/fossil_catalog.py apply     # uses the cached download + data/fossil-catalog.json; idempotent
python3 build-site.py
```
`apply` (1) demotes the 3 cards with tools/remove_cards.py (ALIAS moves Seen/Want/Follow/notes/photos), (2) appends missing cards with
tools/add_fossils.py at the END of the card list (habitat bitsets padded), (3) keeps the added species' FOSSIL_AGE and
`data/fossil-pbdb.json` page data current, (4) fixes the *Anilioides minuatus* spelling (id kept), (5) rewrites `#fossil-names`,
(6) sets the fossil placeholder caption, (7) runs tools/build_danger.py. Run it again after another helper's card additions: it
skips what exists. `python3 tools/fossil_catalog.py fetch` re-downloads PBDB (polite: one request per call, pauses).

Shared code touched (all small, commented "D19-CAT-EXTINCT"): `snakelist-synced.html` - the search text builder (`c._q`, one added
term + the `FOSSIL_NAMES` reader), new `#fossil-names` JSON block before `#trait-data`; the fossil photo-index caption text.
`build_species.py` - new helpers `fossil_catalog_html`, `fossil_name_status`; fossil key facts (+ "Known fossil material", disputed note);
fossil hero placeholder text; "Photos" row for fossils. `build_regions.authority` - third fallback: fossil authority from the catalogue.
`tools/add_fossils.py` - placeholder caption. `species-photos/t/121-5.webp` - new placeholder image (same size, 10 KB).
The build changes ~3,850 generated species pages (family/genus "fossil species" lists and counts) - regenerate rather than merge them.

## Images
- Fossil photographs: **0**. Scientific reconstructions: **0**. Placeholder "No verified image available": **all 301** fossil cards and pages.
- **BLOCKED**: Wikimedia Commons answered HTTP 429 (Too Many Requests) to the first category query and again ~1 hour later, so no file
  licence could be checked; nothing was hotlinked or copied. Next step: query `Category:<Genus species>` on Commons, keep files whose
  licence is CC0 / CC BY / CC BY-SA / PD and that show the named taxon's fossil (label "Fossil photograph") or a published reconstruction
  (label "Scientific reconstruction (illustration)"), with attribution in data/photo-licences.json.
- Before/after placeholder: `docs/evidence/extinct-p19/before-placeholder-121-5.jpg`, `after-placeholder-121-5.jpg`.

## Evidence (docs/evidence/extinct-p19/)
before/after-search-palaeophis-1366.jpg (cards), before/after-page-laophis-1366.jpg (existing fossil page hero), after-card-palaeophis-grandis.jpg,
after-page-palaeophis-grandis-1366.jpg, after-page-coniophis-precedens-1366.jpg (disputed), after-section-boavus.jpg (synonyms + odd record),
after-section-messelophis.jpg (current PBDB combination), after-page-hibernophis-390.jpg (phone).

## Tests
- `tests/extinct-p19.js` (new): 61 passed, 0 failed - counts = cards = about/stats.json; all 135 added + 166 kept have cards; demoted gone;
  8 searches (added species, synonyms, misspelling) find their card; fossil card shows the placeholder and "Fossil · 44M years ago", no
  venom/status; Extinct filter: 307, every drawn card extinct; 5 pages: placeholder, age, countries, classification, references, no
  modern status/venom/reproduction; disputed Coniophis; demoted pages redirect; 390 px page has no sideways scroll; no page errors.
- `tests/home-p17.js` 17/0, `tests/shell-v698.js` ALL PASSED (Extinct chip 307 at 320-1366 px), `tests/mobile-p18.js` 221/0,
  `tests/species-p18.js` 572/0, `tests/danger-filter-v706.js` 77/0 (after rebuilding data/danger.json), `tests/data-seo.js` ALL PASSED.
- `tests/new-filters.js`: "phone light: no horizontal overflow (scrollWidth 980)" + TimeoutError - **the same failure on the base commit**
  (it tests snakelist-synced.html, which has no viewport meta), not caused by this change.

## What remains uncertain / unfinished
- Images (above): BLOCKED by Commons rate limit.
- PBDB authority/reference data shown as PBDB gives it; the reference is "the reference PBDB lists for the name", sometimes a later
  review (e.g. Rage 1984), not always the original description. Two impossible years corrected by hand and flagged on the page:
  *Ogmophis oregonensis* (PBDB "Cope 1844" -> Cope, 1884) and *Palaeophis littoralis* (PBDB "Cope 1847" -> Cope, 1868); *Ogmophis europaeus*
  authority "Meynarski, 1982" looks like a PBDB misspelling (Młynarski?) - not verified, shown as PBDB gives it.
- Existing cards whose PBDB name is now another combination (11) keep their name and id (no broken links / lost lists); the page names
  the current combination. Renaming them is a taxonomy decision for the lead/Eduardo.
- *Coniophis precedens* (nomen dubium per Head 2020 vs valid per Longrich et al. 2012) and *Parviraptor estesi* (snake status doubted)
  are kept and labelled disputed. *Tetrapodophis amplectus* is not in PBDB's snake list and is not added (re-studied as a non-snake,
  Caldwell et al. 2021).
- Age differences between existing cards and current PBDB (9, listed below) were not changed: the existing values have their own
  sources; worth a manual look (Waincophis australis especially: its middle-Miocene age came from a PBDB record that the current
  rule treats as an outlier; Najash: PBDB dates the Candeleros occurrence older than the Cenomanian age in the literature).
- *Tametara mirim* (Nature 2026) is not yet in PBDB: added from data/new-species.json with no authority shown (not verified).
- PBDB "extant unknown" names that are living species (Natrix natrix, Thamnophis sirtalis, ...) are not added. Two PBDB-"extinct"
  names are modern species (Farancia abacura - a PBDB error; Elaphe longissima = Zamenis longissimus) - not added.
- Recently extinct: *Erythrolamprus perfuscus* is "possibly extinct" but counted in the 307 extinct (as before); IUCN status of
  *Erythrolamprus cursor* and possibly-extinct racers (e.g. *Hypsirhynchus ater*) was not re-checked in this round (IUCN not reachable
  without a key) - living-card labels were not edited.
- Known fossil material and size: no new size estimates were added (PBDB has none); pages say "Known fossil material: not yet documented".

## Exact lists (generated from data/fossil-catalog.json, PBDB download of 2026-12-19)

### 1. Existing fossil cards (169 before this round)

**demoted (3)**

- `macrovipera-gedulyi` -> `vipera-gedulyi`: Duplicate card: Macrovipera gedulyi and Vipera gedulyi are the same species, Vipera gedulyi Bolkay, 1913 (PBDB: Vipera (Daboia) gedulyi; Zerova 1992). The vipera-gedulyi card is kept.
- `morelia-antiqua` -> `morelia-riversleighensis`: Subjective junior synonym of Morelia riversleighensis (Smith & Plane, 1985) according to Scanlon (2001), Memoirs of the Association of Australasian Palaeontologists 25:1-35.
- `crotalus-potterensis` -> `crotalus-viridis`: Pleistocene fossils named Crotalus potterensis Miller, 1912 are treated as the living Prairie Rattlesnake, Crotalus viridis (subjective synonym: Holman 2000, Fossil Snakes of North America). It is a fossil record of a living species, not an extinct species.

**corrected (spelling) (1)**

- `anilioides-minuatos`: shown as *Anilioides minuatus* (id kept)

**kept - other current combination (11)**

- `messelophis-ermannorum` (*Messelophis ermannorum*): PBDB now *Rieppelophis ermannorum* (recombined as)
- `nanus-planicarinatus` (*Nanus planicarinatus*): PBDB now *Coluber planicarinatus* (recombined as)
- `palaeoelaphe-kansensis` (*Palaeoelaphe kansensis*): PBDB now *Elaphe kansensis* (recombined as)
- `coluber-kormosi` (*Coluber kormosi*): PBDB now *Elaphe kormosi* (recombined as)
- `ogmophus-arenarum` (*Ogmophus arenarum*): PBDB now *Ogmophis arenarum* (misspelling of, recombined as)
- `naja-suevica` (*Naja suevica*): PBDB now *Coluber suevicus* (recombined as)
- `dolniceophis-lehmani` (*Dolniceophis lehmani*): PBDB now *Palaeonatrix lehmani* (recombined as)
- `tropidonotus-atavus` (*Tropidonotus atavus*): PBDB now *Rottophis atavus* (recombined as)
- `natrix-hillmani` (*Natrix hillmani*): PBDB now *Nerodia hillmani* (recombined as)
- `aphelophis-talpivorus` (*Aphelophis talpivorus*): PBDB now *Calamagras talpivorus* (recombined as)
- `zamenis-hungaricus` (*Zamenis hungaricus*): PBDB now *Coluber hungaricus* (recombined as)

**kept (154)**

- PBDB valid or listed (149): `laophis-crotaloides`, `paraxenophis-spanios`, `periergophis-micros`, `paleryx-depressus`, `borealilysia-gunnelli`, `psammophis-odysseus`, `rionegrophis-madtsoioides`, `patagoniophis-parvus`, `patagoniophis-australiensis`, `messelophis-variatus`, `platyspondylia-sudrei`, `platyspondylia-lepta`, `platyspondylia-germanica`, `bransateryx-vireti`, `geringophis-depressus`, `geringophis-yatkolai`, `geringophis-vetus`, `tregophis-brevirachis`, `python-maurus`, `hechtophis-austrinus`, `cheilophis-huerfanoensis`, `tallahattaophis-dunni`, `bavarioboa-ultima`, `bavarioboa-hermi`, `bavarioboa-minuta`, `bavarioboa-crocheti`, `bavarioboa-vaylatsae`, `bavarioboa-herrlingensis`, `bavarioboa-bachensis`, `corallus-priscus`, `lithophis-sargenti`, `waincophis-australis`, `naja-antiqua`, `naja-romani`, `naja-iberica`, `zelceophis-xenos`, `elaphe-algorensis`, `elaphe-szyndlari`, `elaphe-paralongissima`, `elaphe-kohfidischi`, `elaphe-nebraskensis`, `miocoluber-dalquesti`, `paracoluber-storeri`, `ameiseophis-robinsoni`, `paleoheterodon-tiheni`, `diadophis-elinorae`, `dryinoides-oxyrhachis`, `acrochordus-dehmi`, `australophis-anilioides`, `colombophis-portai`, `michauxophis-occitanus`, `lampropeltis-intermedius`, `salvadora-paleolineata`, `vipera-maghrebiana`, `coronella-miocaenica`, `coluber-robertmertensi`, `coluber-caspioides`, `natrix-longivertebrata`, `natrix-parva`, `eryx-primitivus`, `liasis-dubudingala`, `pollackophis-depressus`, `micrurus-gallicus`, `vipera-meotica`, `geringophis-robustus`, `vipera-antiqua`, `micronatrix-juliescottae`, `floridaophis-auffenbergi`, `hordleophis-balconae`, `natrix-merkurensis`, `vipera-platyspondyla`, `lampropeltis-similis`, `totlandophis-thomasae`, `naja-austriaca`, `waincophis-pressulus`, `malpolon-mlynarskii`, `vipera-sarmatica`, `hispanophis-coronelloideus`, `colombophis-spinosus`, `incongruelaps-iteratus`, `arizona-voorhiesi`, `morelia-riversleighensis`, `heterodon-plionasicus`, `totlandophis-americanus`, `anilioides-nebraskensis`, `vipera-gedulyi`, `paraungaliophis-pricei`, `coluber-dolnicensis`, `waincophis-cameratus`, `vipera-natiensis`, `elaphe-praelongissima`, `vipera-ukrainica`, `chubutophis-grandis`, `paleoheterodon-arcuatus`, `neurodromicus-dorsalis`, `rukwanyoka-holmani`, `vipera-maxima`, `paleryx-rhombifer`, `zilantophis-schuberti`, `cadurceryx-filholi`, `szyndlaria-aureomontensis`, `natrix-mlynarskii`, `sanjuanophis-froehlichi`, `coluber-cadurci`, `cadurceryx-pearchi`, `paleryx-cayluxi`, `plesiotortrix-edwardsi`, `eunectes-stirtoni`, `titanoboa-cerrejonensis`, `vasuki-indicus`, `gigantophis-garstini`, `madtsoia-bai`, `madtsoia-madagascariensis`, `madtsoia-pisdurensis`, `madtsoia-camposi`, `wonambi-naracoortensis`, `wonambi-barriei`, `yurlunggur-camfieldensis`, `nanowana-godthelpi`, `nanowana-schrenki`, `sanajeh-indicus`, `menarana-nosymena`, `menarana-laurasiae`, `herensugea-caristiorum`, `nidophis-insularis`, `alamitophis-argentinus`, `kelyophis-hechti`, `najash-rionegrina`, `dinilysia-patagonica`, `pachyrhachis-problematicus`, `haasiophis-terrasanctus`, `eupodophis-descouensi`, `simoliophis-rochebrunei`, `lapparentophis-defrennei`, `seismophis-septentrionalis`, `xiaophis-myanmarensis`, `coniophis-precedens`, `portugalophis-lignites`, `diablophis-gilmorei`, `parviraptor-estesi`, `eophis-underwoodi`, `palaeophis-colossaeus`, `palaeophis-maghrebianus`, `pterosphenus-schucherti`, `archaeophis-proavus`, `eoconstrictor-fischeri`, `boavus-idelmani`, `eoanilius-europae`, `boa-blanchardensis`
- not in PBDB, kept on their published description (5): `typhlops-grivensis`, `sivaophis-downsi`, `chotaophis-padhriensis`, `gansophis-potwarensis`, `python-europaeus`
- labelled disputed / stem snake on their page (7): `sanajeh-indicus`, `najash-rionegrina`, `pachyrhachis-problematicus`, `haasiophis-terrasanctus`, `eupodophis-descouensi`, `coniophis-precedens`, `parviraptor-estesi`

**Age / country differences between SnakeList and PBDB (SnakeList's sourced value kept; to review) (9)**

- `cheilophis-huerfanoensis`: SnakeList says early Oligocene (33 Ma); PBDB youngest occurrence early Eocene (48 Ma) - kept SnakeList's (sourced) age
- `waincophis-australis`: SnakeList says middle Miocene (15 Ma); PBDB youngest occurrence early Eocene (52 Ma) - kept SnakeList's (sourced) age
- `salvadora-paleolineata`: SnakeList says middle-late Miocene (12 Ma); PBDB youngest occurrence late Miocene (7.1 Ma) - kept SnakeList's (sourced) age
- `nanus-planicarinatus`: SnakeList: Italy; PBDB: Austria
- `lampropeltis-similis`: SnakeList says late Miocene (7 Ma); PBDB youngest occurrence late Miocene (11 Ma) - kept SnakeList's (sourced) age
- `najash-rionegrina`: SnakeList says Late Cretaceous (Cenomanian) (95 Ma); PBDB youngest occurrence Early Cretaceous (112 Ma) - kept SnakeList's (sourced) age
- `lapparentophis-defrennei`: SnakeList says Cretaceous (late Albian or Cenomanian) (100 Ma); PBDB youngest occurrence Early Cretaceous (118 Ma) - kept SnakeList's (sourced) age
- `palaeophis-colossaeus`: SnakeList says middle Eocene (45 Ma); PBDB youngest occurrence early Eocene (52 Ma) - kept SnakeList's (sourced) age
- `eoconstrictor-fischeri`: SnakeList says middle Eocene (47 Ma); PBDB youngest occurrence late Eocene (36 Ma) - kept SnakeList's (sourced) age

### 2. Added extinct species (135)

| Species | Authority | Family / group | Youngest dated fossils (card age) | Fossil countries | Reference |
|---|---|---|---|---|---|
| *Adinophis fisaka* | Pritchard et al., 2014 | Madtsoiidae | Late Cretaceous, ~69 Ma | Madagascar | [doi](https://doi.org/10.1080/02724634.2014.841706) |
| *Afrotortrix draaensis* | Rage et al., 2021 | Serpentes > Alethinophidia | early Eocene, ~48 Ma | Algeria | [doi](https://doi.org/10.18563/pv.44.1.e1ff.ffhal-03136008f) |
| *Alamitophis elongatus* | Albino, 1994 | Madtsoiidae | Late Cretaceous, ~69 Ma | Argentina | [doi](https://doi.org/10.22456/1807-9806.21251) |
| *Alamitophis tingamarra* | Scanlon, 2005 | Madtsoiidae | early Eocene, ~52 Ma | Australia | PBDB ref |
| *Albaneryx depereti* | Hoffstetter & Rage, 1972 | Boidae | middle Miocene, ~14 Ma | France | PBDB ref |
| *Albaneryx volynicus* | Zerova, 1989 | Boidae | late Miocene, ~10 Ma | Ukraine, Hungary | PBDB ref |
| *Amananulam sanogoi* | McCartney et al., 2018 | Nigerophiidae | late Paleocene, ~59 Ma | Mali | [doi](https://doi.org/10.4202/app.00442.2017) |
| *Amaru scagliai* | Albino, 2018 | Serpentes > Alethinophidia > Macrostomata | early Eocene, ~52 Ma | Argentina | [doi](https://doi.org/10.1016/j.geobios.2018.04.005) |
| *Anomalophis bolcensis* | Auffenberg, 1959 | Anomalophiidae | early Eocene, ~52 Ma | Italy | PBDB ref |
| *Archaeophis turkmenicus* | Tatarinov, 1963 | Palaeophiidae | early Eocene, ~52 Ma | Turkmenistan | PBDB ref |
| *Bitis olduvaiensis* | Rage, 1973 | Viperidae | early Pleistocene, ~1.3 Ma | Tanzania | PBDB ref |
| *Boavus brevis* | Marsh, 1871 | Serpentes > Alethinophidia > Macrostomata > Booidea | early Eocene, ~48 Ma | United States | [doi](https://doi.org/10.2475/ajs.s3-1.5.322) |
| *Boavus occidentalis* | Marsh, 1871 | Serpentes > Alethinophidia > Macrostomata > Booidea | early Oligocene, ~33 Ma | United States | [doi](https://doi.org/10.2475/ajs.s3-1.5.322) |
| *Boipeba tayasuensis* | Fachini et al., 2020 | Serpentes > Scolecophidia > Typhlopoidea | Late Cretaceous, ~75 Ma | Brazil | [doi](https://doi.org/10.1016/j.isci.2020.101834) |
| *Borealilysia carinata* | (Hecht, 1959) | Aniliidae | early Eocene, ~48 Ma | United States | PBDB ref |
| *Cadurcoboa insolita* | Rage, 1978 | Boidae | late Eocene, ~36 Ma | France | PBDB ref |
| *Calamagras angulatus* | (Cope, 1873) | Boidae | early Miocene, ~21 Ma | United States | [doi](https://doi.org/10.3133/70039707) |
| *Calamagras floridanus* | Auffenberg, 1963 | Boidae | early Miocene, ~17 Ma | United States | PBDB ref |
| *Calamagras gallicus* | Rage, 1977 | Boidae | early Eocene, ~52 Ma | France | PBDB ref |
| *Calamagras murivorus* | Cope, 1873 | Boidae | early Oligocene, ~33 Ma | United States | [doi](https://doi.org/10.3133/70039707) |
| *Calamagras platyspondyla* | Holman, 1976 | Boidae | early Miocene, ~21 Ma | United States | PBDB ref |
| *Calamagras primus* | Hecht, 1959 | Boidae | early Eocene, ~48 Ma | United States | PBDB ref |
| *Calamagras turkestanicus* | Danilov & Averianov, 1999 | Boidae | early Eocene, ~52 Ma | Kyrgyzstan | PBDB ref |
| *Calamagras weigeli* | Holman, 1972 | Boidae | middle Miocene, ~14 Ma | Canada, United States | [doi](https://doi.org/10.1139/e72-143) |
| *Cerberophis robustus* | Longrich et al., 2012 | Serpentes > Alethinophidia | Late Cretaceous, ~69 Ma | United States | [doi](https://doi.org/10.1073/pnas.1211526110) |
| *Charina prebottae* | Brattstrom, 1958 | Boidae | late Miocene, ~7.1 Ma | United States, Canada | [doi](https://doi.org/10.2307/1563134) |
| *Coluber acuminatus* | (Cope, 1899) | Colubridae | early Pleistocene, ~0.8 Ma | United States | PBDB ref |
| *Coluber plioagellus* | Wilson, 1968 | Colubridae | late Miocene, ~11 Ma | United States | PBDB ref |
| *Coluber pouchetii* | (Rochebrune, 1880) | Colubridae | late Miocene, ~10 Ma | France, Hungary | PBDB ref |
| *Conantophis alachuaensis* | Holman & Harrison, 2000 | Serpentes > Alethinophidia > Macrostomata > Booidea | early Oligocene, ~31 Ma | United States | PBDB ref |
| *Coprophis dakotaensis* | Parris & Holman, 1978 | Serpentes > Alethinophidia > Henophidia | early Oligocene, ~33 Ma | United States | PBDB ref |
| *Dakotaophis greeni* | Holman, 1976 | Colubridae | middle Miocene, ~14 Ma | United States | PBDB ref |
| *Daunophis langi* | Swinton, 1926 | Boidae | early Pliocene, ~4.0 Ma | Myanmar | PBDB ref |
| *Dawsonophis wyomingensis* | Holman, 1979 | Boidae | middle Eocene, ~43 Ma | United States | PBDB ref |
| *Dunnophis cadurcensis* | Rage, 1974 | Tropidophiidae | late Eocene, ~36 Ma | France | PBDB ref |
| *Dunnophis matronensis* | Rage, 1973 | Tropidophiidae | middle Eocene, ~44 Ma | France, Portugal | PBDB ref |
| *Dunnophis microechinis* | Hecht, 1959 | Tropidophiidae | early Eocene, ~48 Ma | United States | PBDB ref |
| *Elaphe buisi* | Holman, 1973 | Colubridae | late Miocene, ~7.1 Ma | United States | PBDB ref |
| *Elaphe pliocenica* | Holman, 1968 | Colubridae | late Pliocene, ~3.0 Ma | United States | PBDB ref |
| *Eoanilius oligocenicus* | Szyndlar, 1994 | Serpentes > Alethinophidia > Macrostomata > Booidea | early Miocene, ~18 Ma | Germany, France, Turkey, Italy | [doi](https://doi.org/10.1080/02724634.1994.10011536) |
| *Eomadtsoia ragei* | Gómez et al., 2019 | Madtsoiidae | Late Cretaceous, ~69 Ma | Argentina | [doi](https://doi.org/10.1016/j.crpv.2019.09.003) |
| *Eryx linxiaensis* | Shi et al., 2023 | Boidae | late Miocene, ~6.5 Ma | China | [doi](https://doi.org/10.1016/j.palaeo.2023.111491) |
| *Falseryx neervelpensis* | Szyndlar et al., 2008 | Tropidophiidae | early Oligocene, ~31 Ma | Belgium | [doi](https://doi.org/10.1111/j.1096-3642.2007.00357.x) |
| *Falseryx petersbuchi* | Szyndlar & Rage, 2003 | Tropidophiidae | early Miocene, ~16 Ma | Germany, Czechia | PBDB ref |
| *Gaimanophis tenuis* | Albino, 1996 | Boidae | early Miocene, ~19 Ma | Argentina | [doi](https://doi.org/10.1127/njgpa/199/1996/417) |
| *Goinophis minusculus* | Holman, 1976 | Serpentes | late Oligocene, ~27 Ma | United States | PBDB ref |
| *Headonophis harrisoni* | Holman, 1993 | Serpentes > Alethinophidia > Colubroidea | late Eocene, ~36 Ma | United Kingdom | PBDB ref |
| *Helagras orellanensis* | Holman, 1983 | Serpentes > Alethinophidia > Henophidia | early Oligocene, ~33 Ma | United States | [doi](https://doi.org/10.2307/1563601) |
| *Helagras prisciformis* | Cope, 1883 | Serpentes > Alethinophidia > Henophidia | early Paleocene, ~62 Ma | United States | PBDB ref |
| *Heterodon brevis* | Auffenberg, 1963 | Colubridae | late Miocene, ~8.6 Ma | United States | PBDB ref |
| *Hibernophis breithaupti* | Croghan et al., 2024 | Serpentes > Alethinophidia > Macrostomata > Booidea | early Oligocene, ~33 Ma | United States | [doi](https://doi.org/10.1093/zoolinnean/zlae073) |
| *Huberophis georgiensis* | Holman, 1977 | Boidae | late Eocene, ~36 Ma | United States | [doi](https://doi.org/10.2307/1563134) |
| *Indophis fanambinana* | Pritchard et al., 2014 | Nigerophiidae | Late Cretaceous, ~69 Ma | Madagascar | [doi](https://doi.org/10.1080/02724634.2014.841706) |
| *Indophis sahnii* | Rage & Prasad, 1992 | Nigerophiidae | Late Cretaceous, ~69 Ma | India | [doi](https://doi.org/10.1127/njgpa/187/1992/83) |
| *Itaboraiophis depressus* | Rage, 2008 | Serpentes > Alethinophidia | early Eocene, ~54 Ma | Brazil | [doi](https://doi.org/10.18563/pv.36.1-4.37-73) |
| *Kataria anisodonta* | Scanferla et al., 2013 | Serpentes > Alethinophidia > Macrostomata | early Paleocene, ~64 Ma | Bolivia | [doi](https://doi.org/10.1371/journal.pone.0057583) |
| *Krebsophis thobanus* | Rage & Werner, 1999 | Russellophiidae | Late Cretaceous, ~75 Ma | Sudan | PBDB ref |
| *Lapparentophis ragei* | Čerňanský et al., 2019 | Lapparentophiidae | Late Cretaceous, ~97 Ma | Morocco | [doi](https://doi.org/10.1002/ar.24289) |
| *Lunaophis aquaticus* | Albino et al., 2016 | Serpentes | Late Cretaceous, ~97 Ma | Venezuela | [doi](https://doi.org/10.7717/peerj.2027) |
| *Mesophis nopcsai* | Bolkay, 1925 | Simoliophiidae | Late Cretaceous, ~97 Ma | Bosnia and Herzegovina | PBDB ref |
| *Messelopython freyi* | Zaher & Smith, 2020 | Serpentes > Pythonoidea | middle Eocene, ~44 Ma | Germany | [doi](https://doi.org/10.1098/rsbl.2020.0735) |
| *Natrix sansaniensis* | (Lartet, 1851) | Colubridae | middle Miocene, ~12 Ma | Czechia, France, Germany, Hungary | PBDB ref |
| *Nebraskophis skinneri* | Holman, 1973 | Colubridae | late Miocene, ~7.1 Ma | United States | PBDB ref |
| *Neonatrix crassa* | Rage & Holman, 1984 | Colubridae | middle Miocene, ~12 Ma | France | [doi](https://doi.org/10.1016/S0016-6995(84)80007-8) |
| *Neonatrix elongata* | Holman, 1973 | Colubridae | late Miocene, ~7.1 Ma | United States | PBDB ref |
| *Neonatrix europaea* | Rage & Holman, 1984 | Colubridae | middle Miocene, ~12 Ma | France | [doi](https://doi.org/10.1016/S0016-6995(84)80007-8) |
| *Neonatrix infera* | Holman, 1996 | Colubridae | late Miocene, ~11 Ma | United States | [doi](https://doi.org/10.1670/09-248.1) |
| *Neonatrix magna* | Holman, 1982 | Colubridae | middle Miocene, ~14 Ma | United States | PBDB ref |
| *Neonatrix nova* | Szyndlar, 1987 | Colubridae | early Miocene, ~16 Ma | Czechia | [doi](https://doi.org/10.1080/02724634.1987.10011637) |
| *Nessovophis zhylga* | Averianov, 1997 | Palaeophiidae | early Eocene, ~52 Ma | Kazakhstan | PBDB ref |
| *Nigerophis mirus* | Rage, 1975 | Nigerophiidae | late Paleocene, ~59 Ma | Niger | PBDB ref |
| *Norisophis begaa* | Klein et al., 2017 | stem snake (Ophidia, outside crown-group Serpentes) | Late Cretaceous, ~97 Ma | Morocco | [doi](https://doi.org/10.1016/j.cretres.2016.12.001) |
| *Nubianophis afaahus* | Rage & Werner, 1999 | Nigerophiidae | Late Cretaceous, ~75 Ma | Sudan | PBDB ref |
| *Ogmophis compactus* | Lambe, 1908 | Booidea (PBDB lists it in Loxocemidae; its family is uncertain) | early Oligocene, ~33 Ma | Canada, United States | [doi](https://doi.org/10.5962/bhl.title.61444) |
| *Ogmophis europaeus* | Meynarski, 1982 | Booidea (PBDB lists it in Loxocemidae; its family is uncertain) | middle Miocene, ~14 Ma | Poland | PBDB ref |
| *Ogmophis kansasensis* | Wilson, 1968 | Booidea (PBDB lists it in Loxocemidae; its family is uncertain) | late Miocene, ~11 Ma | United States | PBDB ref |
| *Ogmophis miocompactus* | Holman, 1976 | Booidea (PBDB lists it in Loxocemidae; its family is uncertain) | middle Miocene, ~14 Ma | United States | [doi](https://doi.org/10.2307/1563134) |
| *Ogmophis oregonensis* | Cope, 1884 | Booidea (PBDB lists it in Loxocemidae; its family is uncertain) | late Oligocene, ~24 Ma | United States | [doi](https://doi.org/10.2307/1563134) |
| *Ogmophis pauperrimus* | Vanzolini, 1952 | Booidea (PBDB lists it in Loxocemidae; its family is uncertain) | early Miocene, ~17 Ma | United States | PBDB ref |
| *Ogmophis pliocompactus* | Holman, 1975 | Booidea (PBDB lists it in Loxocemidae; its family is uncertain) | late Miocene, ~11 Ma | United States | [doi](https://doi.org/10.2307/1563134) |
| *Ogmophis voorhiesi* | Holman, 1977 | Booidea (PBDB lists it in Loxocemidae; its family is uncertain) | late Eocene, ~36 Ma | United States | [doi](https://doi.org/10.2307/1563134) |
| *Pachyophis woodwardi* | Nopcsa, 1923 | Simoliophiidae | Late Cretaceous, ~97 Ma | Bosnia and Herzegovina | PBDB ref |
| *Palaeonaja depereti* | Hoffstetter, 1939 | Elapidae | late Miocene, ~6.9 Ma | Spain | PBDB ref |
| *Palaeophis africanus* | Andrews, 1924 | Palaeophiidae | late Eocene, ~36 Ma | Togo, Angola, United States | [doi](https://doi.org/10.1656/1528-7092(2005)004[0703:psftle]2.0.co;2) |
| *Palaeophis casei* | Holman, 1982 | Palaeophiidae | early Eocene, ~52 Ma | United States | [doi](https://doi.org/10.1080/02724634.1982.10011927) |
| *Palaeophis ferganicus* | Averianov, 1997 | Palaeophiidae | early Eocene, ~52 Ma | Kyrgyzstan, Tajikistan | PBDB ref |
| *Palaeophis grandis* | (Marsh, 1869) | Palaeophiidae | middle Eocene, ~44 Ma | United States | [doi](https://doi.org/10.2475/ajs.s2-48.144.397) |
| *Palaeophis littoralis* | (Cope, 1868) | Palaeophiidae | early Eocene, ~52 Ma | United States | PBDB ref |
| *Palaeophis longus* | Owen, 1849 | Palaeophiidae | early Eocene, ~52 Ma | United Kingdom | PBDB ref |
| *Palaeophis nessovi* | Averianov, 1997 | Palaeophiidae | late Eocene, ~36 Ma | Ukraine, Kazakhstan | PBDB ref |
| *Palaeophis oweni* | de Zigno, 1881 | Palaeophiidae | middle Eocene, ~39 Ma | Italy | PBDB ref |
| *Palaeophis porcatus* | Owen, 1849 | Palaeophiidae | middle Eocene, ~44 Ma | United Kingdom | PBDB ref |
| *Palaeophis tamdy* | (Averianov, 1997) | Palaeophiidae | middle Eocene, ~39 Ma | Uzbekistan, Ukraine | PBDB ref |
| *Palaeophis toliapicus* | Owen, 1841 | Palaeophiidae | early Eocene, ~52 Ma | United States, Germany, United Kingdom, France | PBDB ref |
| *Palaeophis typhaeus* | Owen, 1850 | Palaeophiidae | middle Eocene, ~44 Ma | France, United Kingdom | [doi](https://doi.org/10.1656/1528-7092(2005)004[0703:psftle]2.0.co;2) |
| *Palaeophis vastaniensis* | Bajpai & Head, 2008 | Palaeophiidae | early Eocene, ~52 Ma | India | PBDB ref |
| *Palaeophis virginianus* | Lynn, 1934 | Palaeophiidae | middle Eocene, ~44 Ma | United States | PBDB ref |
| *Palaeopython cadurcensis* | (Filhol, 1877) | Boidae | late Eocene, ~36 Ma | France, United Kingdom | [doi](https://doi.org/10.1007/s00015-019-00341-6) |
| *Palaeopython ceciliensis* | Barnes, 1927 | Boidae | middle Eocene, ~44 Ma | Germany | PBDB ref |
| *Palaeopython filholi* | de Rochebrune, 1880 | Boidae | late Eocene, ~36 Ma | France | PBDB ref |
| *Palaeopython helveticus* | Georgalis & Scheyer, 2019 | Boidae | late Eocene, ~36 Ma | Switzerland | [doi](https://doi.org/10.1007/s00015-019-00341-6) |
| *Palaeopython neglectus* | de Rochebrune, 1884 | Boidae | late Oligocene, ~27 Ma | France | PBDB ref |
| *Paleryx spinifer* | Barnes, 1927 | Boidae | middle Eocene, ~44 Ma | Germany | PBDB ref |
| *Paraepicrates brevispondylus* | Hecht, 1959 | Boidae | early Eocene, ~48 Ma | United States | PBDB ref |
| *Paraoxybelis floridanus* | Auffenberg, 1963 | Colubridae | early Miocene, ~17 Ma | United States | PBDB ref |
| *Parapalaeophis jeffshawi* | Natarajan & Klompmaker, 2026 | Serpentes > Alethinophidia | early Paleocene, ~63 Ma | United States | [doi](https://doi.org/10.1080/02724634.2026.2663998) |
| *Paraplatyspondylia batesi* | Holman & Harrison, 1998 | Boidae | late Eocene, ~36 Ma | United Kingdom | PBDB ref |
| *Paulacoutophis perplexus* | Rage, 2008 | Serpentes > Alethinophidia | early Eocene, ~54 Ma | Brazil | [doi](https://doi.org/10.18563/pv.36.1-4.37-73) |
| *Platyspondylophis tadkeshwarensis* | Smith et al., 2016 | Madtsoiidae | early Eocene, ~52 Ma | India | [doi](https://doi.org/10.1016/j.gsf.2016.05.001) |
| *Powellophis andina* | Garberoglio et al., 2022 | Madtsoiidae | late Paleocene, ~59 Ma | Argentina | [doi](https://doi.org/10.1080/02724634.2022.2128687) |
| *Procerophis sahnii* | Rage et al., 2008 | Serpentes > Alethinophidia > Colubroidea | early Eocene, ~52 Ma | India | [doi](https://doi.org/10.4202/app.2008.0303) |
| *Pseudocemophora antiqua* | Auffenberg, 1963 | Colubridae | middle Miocene, ~14 Ma | United States | PBDB ref |
| *Pterosphenus biswasi* | Rage et al., 2003 | Palaeophiidae | middle Eocene, ~39 Ma | India | PBDB ref |
| *Pterosphenus kutchensis* | Rage et al., 2003 | Palaeophiidae | middle Eocene, ~39 Ma | India | PBDB ref |
| *Pterosphenus schweinfurthi* | (Andrews, 1901) | Palaeophiidae | late Eocene, ~36 Ma | Angola, Libya, Egypt | [doi](https://doi.org/10.1017/s0016756800179750) |
| *Pterosphenus sheppardi* | Hoffstetter, 1958 | Palaeophiidae | late Eocene, ~36 Ma | Ecuador | [doi](https://doi.org/10.2113/gssgfbull.s6-viii.1.45) |
| *Pterygoboa delawarensis* | Holman, 1998 | Boidae | early Miocene, ~18 Ma | United States | PBDB ref |
| *Pterygoboa miocenica* | Holman, 1976 | Boidae | middle Miocene, ~14 Ma | United States | PBDB ref |
| *Python euboicus* | Roemer, 1870 | Pythonidae | early Miocene, ~20 Ma | Greece | PBDB ref |
| *Rageryx schmidi* | Smith & Scanferla, 2021 | Serpentes > Alethinophidia > Macrostomata > Booidea | early Eocene, ~48 Ma | Germany | [doi](https://doi.org/10.5252/geodiversitas2021v43a1.http://geodiversitas.com/43/1) |
| *Regina intermedia* | Meylan, 1982 | Colubridae | early Pleistocene, ~2.2 Ma | United States | PBDB ref |
| *Russellophis crassus* | Rage et al., 2008 | Russellophiidae | early Eocene, ~52 Ma | India | [doi](https://doi.org/10.4202/app.2008.0303) |
| *Russellophis tenuis* | Rage, 1975 | Russellophiidae | early Eocene, ~52 Ma | France, United Kingdom | PBDB ref |
| *Simoliophis libycus* | Nessov et al., 1998 | Simoliophiidae | Late Cretaceous, ~97 Ma | Libya, Morocco | [doi](https://doi.org/10.1016/s0753-3969(99)80002-0) |
| *Texasophis bohemiacus* | Szyndlar, 1987 | Colubridae | early Miocene, ~16 Ma | Germany, Czechia | [doi](https://doi.org/10.1080/02724634.1987.10011637) |
| *Texasophis fossilis* | Holman, 1977 | Colubridae | middle Miocene, ~14 Ma | United States | PBDB ref |
| *Texasophis galbreathi* | Holman, 1984 | Colubridae | early Oligocene, ~33 Ma | United States | [doi](https://doi.org/10.1080/02724634.1984.10011978) |
| *Texasophis hecki* | Böhme, 2008 | Colubridae | late Oligocene, ~25 Ma | Germany | PBDB ref |
| *Texasophis meini* | Rage & Holman, 1984 | Colubridae | middle Miocene, ~12 Ma | France, Germany, Hungary | [doi](https://doi.org/10.1016/S0016-6995(84)80007-8) |
| *Texasophis wilsoni* | Holman, 1984 | Colubridae | late Miocene, ~11 Ma | United States | [doi](https://doi.org/10.2307/1445146) |
| *Vectophis wardi* | Rage & Ford, 1980 | Serpentes > Alethinophidia > Colubroidea | late Eocene, ~36 Ma | United Kingdom | PBDB ref |
| *Vialovophis zhylan* | Nessov, 1984 | Palaeophiidae | late Paleocene, ~58 Ma | Kazakhstan | PBDB ref |
| *Vipera burgenlandica* | (Bachmayer & Szyndlar, 1987) | Viperidae | late Miocene, ~8.3 Ma | Austria | PBDB ref |
| *Woutersophis novus* | Rage, 1980 | Nigerophiidae | middle Eocene, ~44 Ma | Belgium | PBDB ref |
| *Tametara mirim* | not verified | early snake (Serpentes; exact position as given in the original description) | Late Cretaceous, ~80 Ma | Brazil | [doi](https://doi.org/10.1038/s41586-026-10809-9) |

### 3. Synonyms and other names (not counted as species)

**Searchable - each finds its accepted card (26)**

- *Archaeophis bolcensis* (replaced by) -> `anomalophis-bolcensis`
- *Boavus affinis* (subjective synonym of) -> `boavus-occidentalis`
- *Boavus agilis* (subjective synonym of) -> `boavus-occidentalis`
- *Bransateryx septentrionalis* (replaced by) -> `falseryx-petersbuchi`
- *Calamagras truxalis* (subjective synonym of) -> `calamagras-murivorus`
- *Coluber papyraceus* (objective synonym of) -> `tropidonotus-atavus`
- *Morelia papyracea* (subjective synonym of) -> `tropidonotus-atavus`
- *Ophiomorphus colberti* (subjective synonym of) -> `pachyrhachis-problematicus`
- *Palaeophis udovichenkoi* (subjective synonym of) -> `palaeophis-nessovi`
- *Protagras lacustris* (subjective synonym of) -> `boavus-occidentalis`
- *Macrovipera gedulyi* (demoted card: Duplicate card: Macrovipera gedulyi and Vipera) -> `vipera-gedulyi`
- *Morelia antiqua* (demoted card: Subjective junior synonym of Morelia riverslei) -> `morelia-riversleighensis`
- *Crotalus potterensis* (demoted card: Pleistocene fossils named Crotalus potterensis) -> `crotalus-viridis`
- *Anilioides minuatus* (current PBDB combination of a SnakeList card) -> `anilioides-minuatos`
- *Anilioides minuatos* (misspelling) -> `anilioides-minuatos`
- *Rieppelophis ermannorum* (current PBDB combination of a SnakeList card) -> `messelophis-ermannorum`
- *Coluber planicarinatus* (current PBDB combination of a SnakeList card) -> `nanus-planicarinatus`
- *Elaphe kansensis* (current PBDB combination of a SnakeList card) -> `palaeoelaphe-kansensis`
- *Elaphe kormosi* (current PBDB combination of a SnakeList card) -> `coluber-kormosi`
- *Ogmophis arenarum* (current PBDB combination of a SnakeList card) -> `ogmophus-arenarum`
- *Coluber suevicus* (current PBDB combination of a SnakeList card) -> `naja-suevica`
- *Palaeonatrix lehmani* (current PBDB combination of a SnakeList card) -> `dolniceophis-lehmani`
- *Rottophis atavus* (current PBDB combination of a SnakeList card) -> `tropidonotus-atavus`
- *Nerodia hillmani* (current PBDB combination of a SnakeList card) -> `natrix-hillmani`
- *Calamagras talpivorus* (current PBDB combination of a SnakeList card) -> `aphelophis-talpivorus`
- *Coluber hungaricus* (current PBDB combination of a SnakeList card) -> `zamenis-hungaricus`

**Listed only - nomina dubia / nuda / vana and synonyms whose accepted taxon has no card (34)**

- *Botrophis gaudryi* - nomen dubium, species not entered (PBDB: Serpentes)
- *Coluber beggiatoi* - nomen dubium, species not entered (PBDB: Coluber)
- *Coluber etruriae* - nomen vanum, species not entered (PBDB: Colubrinae)
- *Coluber fossilis* - nomen dubium, species not entered (PBDB: Coluber)
- *Coluber gervaisii* - nomen dubium, species not entered (PBDB: Coluber)
- *Coluber kargii* - nomen dubium, species not entered (PBDB: Vipera)
- *Coluber lafonti* - nomen dubium, species not entered (PBDB: Coluber)
- *Coluber ombonii* - nomen dubium, species not entered (PBDB: Coluber)
- *Coluber owenii* - nomen dubium, species not entered (PBDB: Colubridae)
- *Coluber podolicus* - nomen dubium, species not entered (PBDB: Natrix)
- *Coluber steinheimensis* - nomen dubium, species not entered (PBDB: Serpentes)
- *Coniophis cosgriffi* - nomen dubium, species not entered (PBDB: Serpentes)
- *Coniophis dabiebus* - nomen dubium, species not entered (PBDB: Serpentes)
- *Coniophis platycarinatus* - nomen dubium, species not entered (PBDB: Borealilysia)
- *Elaphis boulei* - nomen dubium, species not entered (PBDB: Elaphe)
- *Hoffstetterella brasiliensis* - nomen dubium, species not entered (PBDB: Serpentes)
- *Naja sauvagei* - nomen dubium, species not entered (PBDB: Colubridae)
- *Ophidion antiquus* - nomen dubium, species not entered (PBDB: Serpentes)
- *Ophidioniscus antiquus* - nomen dubium, species not entered (PBDB: Serpentes)
- *Ophidium incertum* - nomen dubium, species not entered (PBDB: Serpentes)
- *Palaelaphis antiquus* - nomen dubium, species not entered (PBDB: Colubridae)
- *Palaelaphis robustus* - nomen dubium, species not entered (PBDB: Colubridae)
- *Palaeophis giganteus* - nomen nudum, species not entered (PBDB: Palaeophis)
- *Palaeophis halidanus* - nomen dubium, species not entered (PBDB: Palaeophis)
- *Palaeopython sardus* - nomen dubium, species not entered (PBDB: Palaeopython)
- *Protropidonotus neglectus* - nomen dubium, species not entered (PBDB: Elapidae)
- *Provipera boettgeri* - nomen dubium, species not entered (PBDB: Viperidae)
- *Pterosphenus muruntau* - nomen dubium, species not entered (PBDB: Pterosphenus)
- *Pylmophis gracilis* - nomen dubium, species not entered (PBDB: Colubridae)
- *Rageophis lafonti* - nomen dubium, species not entered (PBDB: Boidae)
- *Scaptophis miocenicus* - nomen dubium, species not entered (PBDB: Colubridae)
- *Tachyophis nitidus* - nomen dubium, species not entered (PBDB: Colubridae)
- *Tropidonotus elongatus* - nomen nudum, species not entered (PBDB: Tropidonotus)
- *Vipera sansaniensis* - nomen nudum, species not entered (PBDB: Vipera)

### 4. PBDB names not added, with the reason (36)

- *Agkistrodon piscivorous*  - no authority/year in PBDB
- *Anilioides minuatus*  - no authority/year in PBDB; possibly the same species as anilioides-minuatos (same or nearly the same name and year)
- *Carphophis amoenus*  - a living species card has this name (PBDB extant status: not recorded); PBDB does not record whether it is extinct; no authority/year in PBDB
- *Coluber freybergi* Brunner, 1954 - no dated fossil occurrence in PBDB
- *Coluber lobsingensis* (Heller, 1960) - no dated fossil occurrence in PBDB
- *Coluber merkurensis* Ivanov, 2002 - PBDB does not record whether it is extinct; no dated fossil occurrence in PBDB; possibly the same species as natrix-merkurensis (same or nearly the same name and year)
- *Coluber viridiflavus* Lacépède, 1789 - a living species card has this name (PBDB extant status: not recorded); PBDB does not record whether it is extinct
- *Diadophis punctatus*  - a living species card has this name (PBDB extant status: not recorded); PBDB does not record whether it is extinct; no authority/year in PBDB
- *Elaphe longissima* Laurenti, 1768 - PBDB does not record whether it is extinct
- *Elaphe parreyssii* Fitzinger, 1833 - no dated fossil occurrence in PBDB
- *Eryx turcica* (Olivier, 1801) - no dated fossil occurrence in PBDB
- *Farancia abacura* (Holbrook, 1836) - a living species card has this name (PBDB extant status: 0)
- *Geringophis yatkolae* Holman, 1977 - possibly the same species as geringophis-yatkolai (same or nearly the same name and year)
- *Macrovipera gedulyi* (Bolkay, 1913) - possibly the same species as vipera-gedulyi (same or nearly the same name and year)
- *Malpolon laurenti* (Depéret, 1897) - no dated fossil occurrence in PBDB
- *Mionatrix datomeus* Sun Ailin, 1861 - no dated fossil occurrence in PBDB
- *Natrix natrix* Linnaeus, 1758 - a living species card has this name (PBDB extant status: not recorded); PBDB does not record whether it is extinct
- *Natrix rusticus* Brunner, 1957 - no dated fossil occurrence in PBDB
- *Natrix vulgaris* Laurenti, 1768 - no dated fossil occurrence in PBDB
- *Nerodia hibbardi* Holman, 1962 - no dated fossil occurrence in PBDB
- *Ogmophis parvus* Rogers, 1976 - no dated fossil occurrence in PBDB
- *Ophidium appendiculatus* Bassoli, 1906 - PBDB homonym check: genus name also used for a fish (Ophidiidae).; PBDB does not place it in a snake group
- *Ophidium biarritzense* Sulc, 1932 - PBDB homonym check: genus name also used for a fish (Ophidiidae).; PBDB does not place it in a snake group
- *Ophidium biscaicum* Sulc, 1932 - PBDB homonym check: genus name also used for a fish (Ophidiidae).; PBDB does not place it in a snake group
- *Ophidium magnus* Bassoli, 1906 - PBDB homonym check: genus name also used for a fish (Ophidiidae).; PBDB does not place it in a snake group
- *Ophidium parvulus* Bassoli, 1906 - PBDB homonym check: genus name also used for a fish (Ophidiidae).; PBDB does not place it in a snake group
- *Ophidium pulcher* Bassoli, 1906 - PBDB homonym check: genus name also used for a fish (Ophidiidae).; PBDB does not place it in a snake group
- *Pachyophis wardi* Nopcsa, 1923 - no dated fossil occurrence in PBDB
- *Palaeomalpolon borealis* Szyndlar, 1981 - no dated fossil occurrence in PBDB
- *Palaeonaja crassa* Hoffstetter, 1939 - no dated fossil occurrence in PBDB
- *Palaeonaja romani* Hoffstetter, 1939 - no dated fossil occurrence in PBDB; possibly the same species as naja-romani (same or nearly the same name and year)
- *Paleofarancia brevispinosus* Auffenberg, 1963 - no dated fossil occurrence in PBDB
- *Paleonatrix silesiaca* Szyndlar, 1982 - no dated fossil occurrence in PBDB
- *Paleophis virginianus* Lynn, 1934 - Duplicate spelling: PBDB has both 'Paleophis virginianus' and 'Palaeophis virginianus' Lynn, 1934; only Palaeophis virginianus is added.; possibly the same species as palaeophis-virginianus (same or nearly the same name and year)
- *Python cadurcensis* Filhol, 1877 - no dated fossil occurrence in PBDB
- *Thamnophis sirtalis*  - a living species card has this name (PBDB extant status: not recorded); PBDB does not record whether it is extinct; no authority/year in PBDB

### 5. Modern species that died out in historical times (living taxonomy, 6)

- `madatyphlops-cariei` *Madatyphlops cariei*: "Extinct since the 1600s - known only from bones on Mauritius"
- `bolyeria-multocarinata` *Bolyeria multocarinata*: "Extinct since 1975 - last seen on Round Island, Mauritius"
- `erythrolamprus-cursor` *Erythrolamprus cursor*: "Extinct since 1962 - last seen on Martinique"
- `clelia-errabunda` *Clelia errabunda*: "Extinct since the 1880s - last seen on Saint Lucia"
- `borikenophis-sanctaecrucis` *Borikenophis sanctaecrucis*: "Extinct since the early 1900s - last seen on Saint Croix"
- `erythrolamprus-perfuscus` *Erythrolamprus perfuscus*: "Possibly extinct - not seen on Barbados since 1963"
