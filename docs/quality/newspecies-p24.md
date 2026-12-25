# D24-NEWSPECIES: newly described species (25 Dec 2026)

Briefs: docs/requests/2026-12-24/04-new-species.md, 05-full-integration-and-photos.md (sections 1-4, 12-15).
Status: implemented on the worktree branch. NOT deployed and NOT verified on the live site.

## Decision (recorded in data/new-species.json `_pipeline` and `_decision_2026_12_25`)

Until 24 Dec a species was only added when both its original description and The Reptile Database (RDB) listed it.
Eduardo asked to add genuinely missing species after verifying them. A peer-reviewed original description is a primary
taxonomic source, so a species whose description has been read and checked (journal, authors, date, type locality,
diagnosis, distribution) is now added before RDB lists it. Its page says "Described 2026 — not yet in The Reptile
Database" with the citation and the date RDB was checked (24 Dec 2026: none of the 10 was listed there).
Entries whose full text could not be read are marked `factsFrom: "abstract"` and their pages say so.

## Species

| Species | Described | Source read | Notes |
|---|---|---|---|
| Lycodon penrissenensis Fukuyama & Nishikawa, 2026 | 30 Oct 2026 | SALAMANDRA 62(4): 275-286, full PDF | Gunung Penrissen, Sarawak only. Split from L. tristrigatus (that card keeps Brunei, Indonesia, Malaysia: the paper does not remove a country). No photo: figures (c) DGHT. |
| Gloydius shambhala Yong et al., 2026 | 3 Dec 2026 | Animals 16(23): 3870, full text (CC BY 4.0) | One road-killed male, Xiangcheng, Sichuan, 4,150 m. Page photo = Fig. 6 C-E (labelled as the road-killed holotype); no card photo (not a live animal). |
| Dendrelaphis beddomei Ganesh et al., 2026 | 12 Nov 2026 | Taprobanica 15(2): 388-399, full PDF (CC BY 4.0) | Western Ghats, Karnataka + Kerala. Card + page photo = Plate 52 Fig. 5B (live adult; panel A is (c) M. Hebbar and not used). D. grandoculis unchanged; the paper calls its Goa record unverified - noted for review, not changed. |
| Gloydius alticola Tan et al., 2026 | 3 Dec 2026 | Zoosyst. Evol. 102(6): 1405-1423, JATS XML (CC BY 4.0) | Daocheng, Sichuan, 4,300 m. Card + page photo = Fig. 4 (holotype in life). Described the same day as G. shambhala from the neighbouring county; neither paper compares the two (stated on both entries). |
| Trimeresurus anantambanii Vogel et al., 2026 | 25 Nov 2026 | ZooKeys 1298: 207-231, JATS XML (CC BY 4.0) | West Kalimantan; exact site withheld by the authors, SnakeList shows province level only. Card + page photo = Fig. 3 (A.R. Flagle). |
| Achalinus fani Chen et al., 2026 | 2 Dec 2026 | Zootaxa 5911(2): 214-224, abstract | Yangshuo, Guangxi. |
| Dinodon orlovi Nguyen et al., 2026 | 25 Sep 2026 | Zootaxa 5884(1): 119-139, abstract | Langbian Plateau (Lam Dong), Vietnam. |
| Calamaria flavicollaris Aksornneam et al., 2026 | 22 Sep 2026 | Contrib. Zool. 95(4): 366-410, abstract (publisher returned HTTP 403) | Ratchaburi, Thailand. |
| Ovophis orlovi Idiiatullina et al., 2026 | 5 Oct 2026 | Russ. J. Herpetol. 33(3): 178-196, abstract | Vietnam + Laos (country level only). O. monticola card unchanged (abstract does not remove a country) - noted for review. |
| Indotyphlops orlovi Vu et al., 2026 | 5 Oct 2026 | Russ. J. Herpetol. 33(3): 239-248, abstract | Central Highlands, Vietnam (country level). Authority "Vu et al." because one co-author's name order could not be checked. |

Trimeresurus hongheensis (last "pending" entry) was already a card (added 19 Dec); nothing to add.
Common names: only the names the authors proposed are shown, labelled as proposed/suggested in the description; cards keep
the scientific name, as for the earlier 30 new species.

## Integration (one canonical path)

`data/new-species.json` -> `python3 tools/new_species.py` (cards appended, habitat bitsets extended, #nf-data) ->
`--photos --only <ids>` (species-page copies in species-photos/new-species/, live-animal card tiles via
tools/import_photo_batch.py, licence policy check, data/photo-licences.json) -> reviewed accounts
`data/species-info/<id>.json` (only from the description; unknowns left out and shown as "Not yet documented") ->
`python3 tools/build_danger.py` (danger class: non-venomous = low; pit vipers = unknown, no clinical data) ->
`python3 build-site.py` (species pages, A-Z, family/genus/country/region pages, sitemaps, catalogue check, slug index).
Search, filters, quiz pools, map (province/country shading; no range polygons were drawn), lists, sightings and
achievements all read the cards by id, so no separate arrays were edited.

Tool changes: tools/new_species.py takes a figure from an article PDF page (`photo.pdf` + `photo.pdfPage`) and
`--only`; build_species.py shows the RDB label, the proposed name, the abstract note, a photo label and the no-photo
reason; tools/catalog_consistency.py labels these rows "original description (...; not yet in The Reptile Database)".

## Recently described page

New `species/recently-described` (linked from the All species page and every new-species box; in sitemap-pages.xml):
152 species described 2024-2026 and 155 older species SnakeList added in December, kept apart. Filters: Newly
described / Newly added to SnakeList / Both, and description year (2026, 2025, 2024, before 2024). Uses the existing
hub-page card grid and colours (no new colours). Screenshots: docs/evidence/newspecies-p24/.

## Tests

tests/new-species-p24.js: 185 passed, 0 failed (per species: card, family/venom/countries, no duplicate, catalogue row,
A-Z, family + genus + country pages, sitemap, Recently described, page HTTP 200 + indexable + label + citation, photo
or no-photo note, quiz/photo eligibility, danger class; app search by scientific name; New species filter; saved
marks survive reload; Recently described filters on desktop and phone).
tests/catalog-p23.js: 56/0 (Colubridae counts updated, +4). tests/shell-v698.js: 173/0 (a first run had 2 failures at 320 px - filter sheet/bottom nav - which did not repeat). tests/home-p17.js: 17/0. tools/catalog_consistency.py: 4,601 species = 4,294 living + 6 extinct + 301 fossil, 0 problems.

## Not done / limitations

- Not deployed; nothing verified on https://snakelist.com yet.
- Five species from abstracts only (no habitat/diet/size where the abstract is silent).
- Wikimedia Commons search was rate-limited on 24-25 Dec; re-check photos for 8 species.
- No range polygons (data/ranges) for the new species: the map shades their recorded provinces/countries only.
- Not searched: descriptions published after 3 Dec 2026, and a full 2024-2025 re-sweep (the 19 Dec RDB reconciliation
  covered RDB-listed names).
