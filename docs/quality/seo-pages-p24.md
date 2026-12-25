# D24-SEOPAGES - dedicated category pages (brief 07, 24 Dec 2026)

Brief: `docs/requests/2026-12-24/07-seo-dedicated-pages.md`. Status: **TESTED - NOT DEPLOYED** (built and tested on a worktree branch, not pushed to `main`, no version bump, artifact not republished).

## 1. Inventory: what already existed (kept, not duplicated)

| Kind of page | Where | Count before | Built by |
|---|---|---|---|
| Species pages | `species/<common-name>-<scientific-name>` | 4,601 cards (2,416 indexable living + 288 extinct/fossil in the sitemaps; thin pages noindex) | `build_species.py` |
| Family pages | `species/family/<family>` | 40 (+1 stale redirect) | `build_species.hubs()` |
| Genus pages | `species/genus/<genus>` | 700 indexable | `build_species.hubs()` |
| Country pages | `species/country/<country>` | 212 | `build_species.country_page()` |
| State / province / city pages | `species/region/`, `species/city/` | ~2,100 regions, ~1,000 cities | `build_regions.py` |
| Recently described snakes | `species/recently-described` | 1 | `build_species.recent_page()` |
| All species A-Z | `species/` | 1 | `build_species.build()` |
| Education guide | `about-snakes/` (anatomy, venom, constriction, reproduction, habitats, evolution, conservation...) | 1 long guide with anchors | `tools/build_about_snakes.py` |

Families, genera, countries, regions, cities, the recently described list and the education guide were already real, sourced, linked pages with breadcrumbs and JSON-LD, so they were **not** rebuilt or copied. What had no page at all were the app's main **checklist categories** (Venomous, Non-venomous, Danger to humans, Constrictor, Reproduction, Poisonous, Invasive, Extinct).

## 2. Pages added and improved

New module `build_categories.py` (called by `build-site.py` right after `build_species.build()`); pages use the existing family/country template (`COUNTRY`), `sp.css`, `country.css` and `country.js`, so the design, colours, cards, search, filters and "Show more" are the same as the family and country pages.

| Page (URL under https://snakelist.com/) | Status | Species | Content from SnakeList's own data |
|---|---|---|---|
| `species/category/` (hub) | **added** | 9 categories | one tile per category (photo of a different well-recorded species, count, one-line description), links to families, countries, recently described, All About Snakes |
| `species/category/venomous-snakes` | **added** | 1,489 | venomous vs mildly venomous (939 / 550), venomous vs poisonous vs dangerous explained, fang types from the dentition data (data/danger.json), Danger to humans split, by family with largest genera, top 15 countries, sources (venom status, Weinstein et al. 2011, Vitt & Caldwell 2014, WHO 2017) |
| `species/category/medically-significant-venomous-snakes` | **added** | 388 | WHO 2017 Category 1 (107) / 2 (119), why each species is here (rule counts), full WHO Category 1 list with the areas WHO names, by family, top countries, WHO first-aid link, sources |
| `species/category/non-venomous-snakes` | **added** | 2,805 | "not venomous does not mean harmless" with the real counts (17 can cause injury, 83 insufficient information), blind/thread snakes count, constrictor count, by family, countries, sources |
| `species/category/poisonous-snakes` | **added** | 15 | poisonous vs venomous, every species with what is documented and its primary-literature source (data/sci-status.json), 204 documented non-poisonous, the rest unknown |
| `species/category/constrictors` | **added** | 264 | which families and genera SnakeList records as constrictors, how many are not documented either way (2,709, not listed), injury risk (USGS), by family, countries |
| `species/category/egg-laying-snakes` | **added** | 2,658 | reproduction from species accounts + The Reptile Database; 70 estimated from relatives (Zimin et al. 2022) said so; the one species that does both; 933 unknown on neither page |
| `species/category/live-bearing-snakes` | **added** | 704 | same, plus 622 described as "ovoviviparous" in their source |
| `species/category/invasive-and-introduced-snakes` | **added** | 12 (14 areas) | introduced vs invasive defined; every area with status, establishment, evidence and its own cited source (data/introduced-status.json) |
| `species/category/extinct-and-fossil-snakes` | **added** | 307 (301 fossil + 6 historical) | grouped by geological period (Jurassic to Quaternary, ICS boundaries) with age and find country per species, historical extinctions with when/where, by family, countries |
| `species/` (All species A-Z) | improved | - | "Categories" jump link + a "Snake categories" list linking all 9 |
| 4,596 species pages | improved | - | a "Categories:" line under the key-fact tags linking the category pages the species is on (one isolated call, `p24_category_links()` in `build_species.py`, marked D24-SEOPAGES) |
| App (`snakelist-synced.html` / `index.html`) | improved | - | browse line links "venomous snakes" and "snake categories"; when one family (or Boa/Colubrid/Elapid/Python/Viper type) or the Venomous / Non-venomous / Medically significant / Constrictor / Invasive / Extinct filter is on, a plain "Explore Viperidae →" style link appears beside the result count. Filtering itself is unchanged; nothing opens by itself |
| Sitemaps | improved | - | new `sitemap-categories.xml` (10 URLs); genera moved out of `sitemap-families.xml` into their own `sitemap-genera.xml` (700); `sitemap.xml` index now: pages, species, extinct, families (40), genera, categories, places |
| `llms.txt` | improved | - | lists the category pages |

Counts: **10 new indexable pages**, 4,596 species pages + the A-Z page + the app linking to them, 2 new sitemaps. Every new page: unique title (<= 70 characters), meta description, one H1, canonical = its own URL, `index,follow`, CollectionPage (with ItemList) + BreadcrumbList JSON-LD matching the visible breadcrumb (SnakeList / Species / Categories / page), server-rendered HTML (every species link in the HTML, works without JavaScript).

## 3. Deliberately not done (quality over count)

- **Habitat category pages** (arboreal, aquatic, desert...): the app's habitat filter is *estimated from the range*, not checked per species; a page presenting it as fact would mislead. Not built.
- **Snake eaters**: recorded only by genus, without sources. Not built.
- **Year pages "described in 2026/2025/2024"**: `species/recently-described` already covers 2024-2026 with the sourced list; separate year pages would be near-duplicates of it.
- **Combination pages** (venomous snakes of Australia etc.): country pages already filter by venom and danger; no infinite combinations were generated.
- New country/region guides, education guide split-up, hreflang, Search Console: out of this change (existing pages kept); Search Console needs the owner's login.

## 4. Tests

| Test | Result |
|---|---|
| `tests/seo-pages-p24.js` (new: files/head/JSON-LD/breadcrumbs, content = data, sitemaps, links in, browser desktop + phone x light + dark, app Explore link) | **203 passed, 0 failed** |
| `tests/catalog-p23.js` | 56 passed, 0 failed |
| `tests/home-p17.js` | 17 passed, 0 failed |
| `tests/seo-p19.js` (updated for the genera / categories sitemaps) | sitemap checks pass; 5 failures that are not about this change and exist without it (species/recently-described's sitemap kind and breadcrumb, image licence metadata 1851/2008, noindex on some thin pages with photos, robots.txt disallow list) |

Run: `python3 build-site.py`, `node tools/perf/ghserve.js 9801 . &`, `PORT=9801 node tests/seo-pages-p24.js`.

## 5. Evidence (docs/evidence/seo-pages-p24/)

- Hub: `index-desktop-light.png`, `index-desktop-dark.png`, `index-phone-light.png`, `index-phone-dark.png`
- Venomous snakes: `venomous-snakes-desktop-light.png`, `-desktop-dark.png`, `-phone-light.png`, `-phone-dark.png`
- Desktop light: `medically-significant-venomous-snakes-`, `poisonous-snakes-`, `constrictors-`, `egg-laying-snakes-`, `invasive-and-introduced-snakes-`, `extinct-and-fossil-snakes-desktop-light.png`
- Species page "Categories:" line (King Cobra, phone): `species-page-categories-line-phone-light.png`
- App "Explore Viperidae →" beside the count: `app-explore-viperidae-desktop-light.png`
