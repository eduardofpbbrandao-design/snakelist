# Species pages in search (D24-SEO, area `seo-species-p24`)

Brief: `docs/requests/2026-12-24/03-species-seo.md` ("make every SnakeList species page appear in Google search").
Status: **TESTED - NOT DEPLOYED** (worktree branch, 25 Dec 2026). No Search Console access in this environment, so nothing
here says anything about Google's index or rankings; it only describes what the site now serves.

## Before / after (local build, `python3 build-site.py`)

| | Before (base 6785b39bd) | After |
|---|---|---|
| Species pages (catalogue) | 4,601 | 4,601 |
| Species pages with `noindex` | **1,897** | **332** |
| Species URLs in sitemap-species + sitemap-extinct | 2,704 (2,416 + 288) | 4,269 (3,976 + 293) |
| Titles without the full binomial | **209** (161 "Common (epithet)", 48 long names cut to the common name) | **0** |
| Photo pages without image licence metadata (seo-p19) | 157 of 2,008 | 0 |
| Pages that show a photo but were noindex | 104 (their lead photo is a gallery photo) | 0 |
| Sitemap lastmod | frozen: index all 19 Dec, 2,008 of 2,416 species URLs 19 Dec | real content dates, 26 Nov - 25 Dec; two builds in a row give byte-identical sitemaps |
| tests/seo-p19.js | 5 failing | ALL PASSED |

## 1. Why 1,897 pages were noindex, and the new rule

Cause: the AdSense-review rule (Dec 2026) made a living species page noindex when it had no photo and no reviewed
account; D19-THIN then let a *generated* account (tools/species_accounts.py) count only when "ready" (a size or scale-count
statement plus two more sections). The Reptile Database has temporarily withheld most diagnoses, so 1,734 pages kept a
not-ready account although they show sourced, species-specific statements (published range with regions, type locality,
what the name means, habitat, diet...). 104 pages show a verified gallery photo as their lead photo (gallery-p24) but the
rule only looked at the card photo.

**Rule now (build_species.py, `LIMITED_COUNTS`):** a species page is indexable if it has
1. a photo of the species (the card photo, or a gallery lead photo), or
2. a hand-reviewed account, or a generated account marked ready, or
3. (living / recently extinct) a generated account with **at least two distinct sourced, species-specific sections** among:
   size, identification, distribution naming regions, habitat, diet, abundance, type locality/specimen, name meaning,
   similar species named by the source; or
4. (fossils) a PBDB or fossil-catalogue source (unchanged).

Otherwise it stays `noindex,follow` and out of the sitemaps. "Reproduction" and a bare country list don't count: the
template already shows them from the checklist data. The 332 noindex pages: 142 living species with no account at all,
12 with an account but no counting section, 164 with exactly one, 13 fossils and 1 extinct species with no source.

Pages indexable only through rule 3 (1,461) carry `<meta name="sl-ads" content="off">`; tools/add_adsense.py keeps them
ad-free, exactly as they were while noindex, so the AdSense decision is unchanged. They become ordinary pages (with ads)
once their account is ready or they get a photo.

## 2. Titles

Every species title now contains the accepted binomial exactly as the catalogue has it (never translated):
* "Cerrado Lancehead (pauloensis)" (a common name told apart by its epithet) -> **"Cerrado Lancehead (Bothrops pauloensis) – Photos & Facts | SnakeList"**;
  the same when the bracket keeps an older gender ending ("Boulenger's Keelback (asperrimus)" -> "(Fowlea asperrima)").
* Long names drop the "Photos, Range & Facts" words, never the scientific name or "SnakeList" (a few titles now run past 70
  characters; search engines shorten them, the names come first).
* No common names were invented: species without one keep the scientific name as title. The H1 is unchanged.

## 3. "Bothrops paulensis"

Checked on 25 Dec: The Reptile Database's page for *Bothrops pauloensis* lists its synonyms (B. neuwiedi pauloensis,
Bothropoides pauloensis, ...) and **does not list "paulensis"**; RDB's synonym search for "paulensis" finds only the lizard
*Kentropyx paulensis*; GBIF has no name "Bothrops paulensis" (its matcher returns *Bothrops pauloensis* as a FUZZY match).
So it is a misspelling, not a sourced synonym, and it was **not** added to the page. The page's title, H1 and description
name *Bothrops pauloensis*; search engines usually correct a one-letter misspelling themselves, but that can't be promised.

## 4. Sitemap lastmod

Cause: non-species pages were dated by data/sitemap-dates.json, a hash of the whole file. Any template change re-dated
thousands of pages, so helpers restored that file (and the sitemaps) after builds ("restore the date-only files"); the
committed hashes then never matched, and the sitemaps stayed at 19 Dec while the species pages' own dates moved on
(405 species URLs disagreed with the page's dateModified).

Now:
* species pages: unchanged mechanism - data/page-dates.json, a fingerprint of the data the page is built from; sitemap
  lastmod = the page's dateModified = "Page generated";
* every other page: also in data/page-dates.json as `"@" + address -> [fingerprint, day]`, the fingerprint being
  `build_species.content_fingerprint` (text, links and pictures inside `<main>`; not the shared header/footer, `<head>` or
  scripts), so a template change no longer re-dates every page;
* data/sitemap-dates.json is removed. `tools/seed_page_dates.py` filled the "@" entries once from Git history (the date of
  the oldest commit in the unbroken run of versions whose content equals today's file);
* rebuilding with no change leaves data/page-dates.json and all sitemaps byte-for-byte the same (checked twice), so there
  is nothing to restore - **please don't restore data/page-dates.json or sitemap*.xml after a build any more.**

Known limit: a title-only change (the 209 retitled pages) does not move a page's lastmod, because the date follows what the
page says, not its metadata.

## 5. Canonical URLs - decision: keep them

Canonical stays `https://snakelist.com/species/<common-name>-<genus>-<epithet>` (or `<genus>-<epithet>` without a common
name). Reasons: these are the URLs in the sitemaps and in Google today, and changing 4,600 canonicals would make search
engines re-evaluate every page for no gain; both names in the URL are fine for search. The short scientific address
(`/species/pantherophis-guttatus`) already works for every species: it is a noindex redirect stub (canonical + refresh to
the page), and so is every older address after a rename (v5.78). Tests check that every URL in origin/main's sitemaps
still has a page or a redirect and that all 4,064 stubs lead to an existing page. If a common name ever changes, the old
address keeps working the same way. Species pages are English only, so there are no language URLs or hreflang to break.

## 6. Other seo-p19 fixes (pre-existing failures)

* `species/recently-described` is a list page: it stays in sitemap-pages.xml (the test treated it as a species page) and now
  has a BreadcrumbList matching its visible breadcrumb.
* Gallery lead photos: the page's og:image, Taxon image and `primaryImageOfPage` (contentUrl = the hero `src`, CC0 / CC BY
  licence, creator, iNaturalist photo page as acquireLicensePage) now use that photo instead of the logo.
* robots.txt: it also disallows the project notes (CLAUDE.md, SETUP.md, the checklists), docs/, tests/, firebase/ and raw
  taxonomy data. Those files are still public on GitHub Pages (robots.txt doesn't hide them); whether to take them off the
  site is Eduardo's decision, so nothing was deleted. The test now checks that only developer files are disallowed and no
  public page is.

## Tests (built site served with `node tools/perf/ghserve.js 9791 .`)

* tests/seo-species-p24.js (new): **39 passed, 0 failed** - pages/titles/canonicals/H1/descriptions for all 4,601, the noindex
  rule, ad-free limited pages, sitemaps = exactly the indexable pages, lastmod = page-dates, old URLs and stubs, A-Z links,
  HTTP 200 for Corn Snake, King Cobra, Green Anaconda, Inland Taipan, Ball Python, Bothrops pauloensis + 4 limited pages, 404 for a missing page.
* tests/seo-p19.js: ALL PASSED (5 failures before). tests/thinpages-p19.js: ALL PASS (its one pre-existing failure was the
  Recently described page counted as a species page; fixed in the test, and its not-ready check follows the new rule).
* tests/catalog-p23.js 56/0, tests/new-species-p24.js 185/0, tests/home-p17.js 17/0.
* tests/data-seo.js 37 pass / 2 fail - both fail identically on the base commit (a "3,000" total in index.html and an app card
  label), not in this area.

Not done: Search Console (no access), real Google searches, live verification (not deployed). `ghserve.js` doesn't serve
extension-less URLs the way GitHub Pages does, so the HTTP checks fetch `<page>.html`; the extension-less form is checked
statically (file exists).
