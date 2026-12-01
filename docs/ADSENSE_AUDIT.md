# AdSense "Low value content": content audit of the public pages (December 2026)

Google AdSense turned snakelist.com down for "Low value content", and a new review has been requested. This file
covers what was measured, what changed and what is still weak. **Whether the site is approved is Google's decision.**
These changes remove thin template pages and add sources. They do not guarantee approval.

How to measure: `python3 tools/adsense_audit.py` (add `--json out.json` to save the numbers). It reads every page in
`sitemap.xml` as served, without JavaScript, the same way an ad crawler does.

"Own words" are words in text that appears on no more than 1% of the pages of the same type. This leaves out menus,
footers, template sentences and the related-species list that every page in a genus shares. It is a rough measure:
a country name shared by many pages does not count as the page's own text.

## Numbers before and after

| | Before | After |
|---|---|---|
| Pages in the sitemap | 7,258 | 6,215 |
| Species pages in the sitemap | 4,243 | 3,200 (1,043 thin pages now `noindex`) |
| Species pages under 50 own words | 579 | 277 |
| Species pages under 100 own words | 1,737 | 1,246 |
| Species pages showing "Author details not available" | 4,024 | 0 (replaced with a link to The Reptile Database) |
| "No verified source" type phrases on species pages in the sitemap | 17,003 | 10,787 |
| Country pages with a Sources section | 0 of 210 | 210 |
| Country pages linking to an outside database | 0 | 166 |
| Country pages under 100 own words | 29 | 0 |
| Genus pages with a Sources section and outside links | 0 and 17 of 626 | 539 and 539 (the rest have only fossil species) |
| Family pages with a Sources section | 0 of 37 | 30 (the rest have only fossil species) |
| Broken internal links (real `href`s) | 0 | 0 |
| Missing or duplicate titles or descriptions | 0 | 0 |
| Indexable pages missing from the sitemap | 0 | 0 |
| `noindex` pages that show ads | all | none (1,976 pages now have `data-noads`) |

Other checks: the home page (`index.html`) has about 26,000 words of crawlable text in its HTML, not only text added by
JavaScript. The static pages (install, about, about the creator, privacy, terms) are not thin.

## What changed (all in the generators, then rebuilt with `python3 build-site.py`)

1. **Thin species pages are left out of search** (`build_species.py`, `thin`). These are living species with no
   reviewed account and no photo, and fossils with no account and no fossil-record source. Each one only showed
   checklist data in the template. They are still pages, because the app and the lists link to them. They now have
   `noindex,follow`, are left out of `sitemap.xml`, and show no ads. A page goes back into the index automatically on the
   next build once it gets a photo or a reviewed account. `data/content-audit.json` → `noindex_thin_pages` gives the
   count.
2. **No ads on noindex pages** (`tools/add_adsense.py`). Every page with `noindex` now gets `data-noads`. That covers
   thin species pages and the region and city pages with fewer than 3 species, which were already noindex under
   `MIN_INDEX`.
3. **Less placeholder text on species pages.**
   - "Who described it: Author details not available." is replaced with a link to the species on The Reptile Database,
     which lists its authority. `wd.js` no longer overwrites that link with "not available".
   - The "Constrictor: no verified source" row is left out when nothing is known.
   - On fossil pages, three separate "no verified source" rows are combined into one line, as living species pages
     already did.
4. **Sources sections on the country, genus and family pages** (`sources_section()`). Each one says where the list
   comes from (SnakeList's checklist of recorded countries, states and provinces, and that it is not a field survey).
   It counts how many of the species have a reviewed, referenced account, all taken from data already in the repo.
   It then links to outside databases:
   - Country pages link to The Reptile Database's list of snakes for that country. This link is used only where that
     search was checked and gave a sensible list (`tools/rdb_country_search.py` → `data/rdb-country-search.json`,
     166 of 210 countries). The other 44 are not linked, because the search matched the wrong place, as with Niger
     and Nigeria, or found nothing.
   - Genus and family pages link to The Reptile Database, GBIF and iNaturalist.
   - Every page links to "How SnakeList is made" (`about-snakelist.html#how`).
5. **Genus name meaning.** Genus pages without a reviewed meaning now show the plain Greek and Latin roots from
   `tools/etymology.py`. They are labelled "worked out from the roots, not from a source", the same as on species pages.
6. **Install page wording.** The old answer said "There are no purchases inside it." It now says that SnakeList is
   free to install and use, and that the optional SnakeList Plus costs €4.99 a year. It also says payments for Plus are
   not open yet (coming soon), because `events/config.js` has `stripe.mode: "test"`.
7. **"Ad-free" as a Plus benefit:** this is not mentioned anywhere on this branch. It is not in the `config.js`
   benefits, the app, the static pages or the generators, so nothing needed changing. If a Plus page adds it later, it
   must say it is planned.

Tests updated: `tests/data-seo.js` now checks that every indexable species page is in the sitemap and that no noindex
page is. `tests/wd-authority.js` now expects the Reptile Database link instead of "Author details not available".
Both pass, apart from one failure in `data-seo.js` that was already there before these changes: "a card with no common
name shows its scientific name". It is about the app, and `index.html` is unchanged.

## What is still weak

- **Most indexed species pages still have no reviewed account.** About 2,800 of the 3,200 indexed species pages
  have a photo but no reviewed account. Their text is mostly checklist data in a template. The only real fix is more reviewed,
  sourced accounts (`data/species-info/`; 218 exist now). Writing sentences without a source would be filler, so none
  were added.
- Habitat on pages without an account is still labelled "no species-specific source yet", because it is an estimate.
  This is deliberate honesty, not a placeholder.
- **Region and city pages** (2,134 in the sitemap) are made from one template, and their own text is mostly place
  names and species lists. They have no Sources heading yet. Raising `MIN_INDEX` in `build_regions.py` from 3 would
  take more of them out of search. That is a trade-off for Eduardo to decide.
- **Some country lists look incomplete compared with The Reptile Database.** For example, Slovakia has 2 species in
  SnakeList while The Reptile Database search finds 5, and South Korea has 6 against 13. Those countries were not
  linked. The data needs checking; it was not changed here.
- 192 indexed species pages still show "Not recorded" in a key fact (a missing family, type or continent).
