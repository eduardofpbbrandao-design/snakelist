# Google indexing audit of the live site (19 Dec 2026, round p19)

**What this audit could and could not check.** There is no Google Search Console access from here, so nothing below is
Google's own data: no indexed-page counts, impressions, clicks, positions or crawl errors. Everything was measured
directly: the live site https://snakelist.com fetched with curl / Python / Playwright (Chromium) on 19 Dec 2026, with
`main` at v7.12 (commit 394b9b475), plus a scan of all 12,137 HTML files that GitHub Pages serves from the repo.
Speed numbers are **lab** numbers from one machine (throttled phone profile), not Google's field data (CrUX).

## Classification

| Area | Verdict | One line |
|---|---|---|
| robots.txt | POLISH | Allowed everything incl. the 14.9 MB app source file and developer folders; now keeps those out and names the sitemap index |
| Meta robots / X-Robots-Tag | KEEP (decision flagged) | No stray noindex; 2,302 thin species pages are noindex on purpose (AdSense review) - the biggest limit on coverage, see 3 |
| Canonicals | KEEP | 400/400 live sitemap URLs canonical to themselves; 0 canonicals to redirects or 404s |
| Duplicate species URLs (8,108 files) | KEEP | Explained below; all 3,810 duplicates are noindex stubs with canonical + refresh to the real page, no chains |
| HTTPS / www | BLOCKED (settings) | www -> apex 301 is right; **http://snakelist.com/ answers 200 over plain HTTP** (no redirect to HTTPS) |
| Broken internal links | FIXED | 292 broken links on 147 species pages (`#ecology`) -> 0 (2 remaining are script-handled `#cookie-choices`) |
| JavaScript rendering | KEEP | Species, family, country pages have their full content in the initial HTML |
| Titles / descriptions | POLISH | All unique; species descriptions spent their first ~80 characters on the same opening - now the facts come first |
| Structured data | POLISH | Valid; breadcrumb did not match the visible one, logo used as a snake's picture on 2,302 pages, no WebSite/Organization on home |
| Images | POLISH | Alt, width/height, lazy loading all fine; licence metadata incomplete (no contentUrl / creator / acquireLicensePage) |
| Sitemap | REBUILT | One 4,996-URL file -> sitemap index with 5 typed sitemaps, built from the catalog |
| Mobile | KEEP | Viewport set, no horizontal scroll at 390 px, body text >= 12.5 px; some small text links (breadcrumb, footer) |
| Speed (species pages) | KEEP | Lab LCP 1.1-3.7 s, CLS < 0.01 on throttled phone |
| Speed (home page) | NOT MINE (D19-SEO-SPEED) | 1.7 MB compressed HTML, ~13 s total blocking time on the throttled phone |

## 1. robots.txt, meta robots, X-Robots-Tag

* Live `robots.txt` (439 bytes): `Allow: /` for every crawler, `Sitemap: https://snakelist.com/sitemap.xml`. Nothing blocked.
* No `X-Robots-Tag` header on any of 400 sampled sitemap URLs (GitHub Pages sends none).
* Pages that **should** be noindex and are: `logo-lab.html`, `snake-sizer.html`, `tick-sizer.html` (noindex,nofollow),
  `404.html`, `christmas/index.html` (preview, noindex + refresh), `donate/` (noindex stub to /support/), `support/thanks/`.
* Pages that were **open to indexing but should not be**:
  * `snakelist-synced.html` - served 200, 14,865,071 bytes, no canonical, no noindex: a second, larger copy of the home page.
  * `tools/christmas/hat-render.html`, `tools/christmas/hat-sheet.html` (test renders, no title/description),
    `tools/about-snakes/page.src.html` (the page source), `design/logo-proposal-2/logo-choice.html` (logo draft).
  * None of these is linked from a public page (checked: no `href`/`src` to `tools/` or `design/` in any page or script),
    so Google could only find them by chance. **Fix:** `robots.txt` now has `Disallow: /snakelist-synced.html`, `/tools/`,
    `/design/` (for every user agent). No page or script of the site loads anything from those paths, so rendering is not
    affected. (A noindex tag in `snakelist-synced.html` itself was not used: `build-site.py` turns that file into `index.html`.)

## 2. Canonicals, duplicates, redirects, HTTPS

**Live sample.** 400 random URLs from the live sitemap (153 species, 111 region, 66 city, 46 genus, 20 country, 4 family):
399 x 200 and 1 x 503 that answered 200 on three retries (a GitHub hiccup); 0 redirects; 0 canonical mismatches;
0 noindex; 0 meta refresh; 0 `http://` references.

**Why `species/` holds 8,108 entries for 4,273 species.** 8,085 are HTML files:
4,273 real species pages + 3,810 redirect stubs + `index.html` + `photo-credits.html` (the rest are folders, CSS/JS/JSON).
A species with a common name lives at `species/<common-name>-<scientific-name>` (e.g. `coastal-taipan-oxyuranus-scutellatus`);
its scientific-name-only address (`species/oxyuranus-scutellatus`, used by the app's `?sp=` ids and older links), corrected
common names and old synonyms (the app's ALIAS list) are small stubs: `<meta name="robots" content="noindex">`, canonical to
the real page, `<meta http-equiv="refresh" content="0">` and `location.replace` (GitHub Pages cannot send server redirects).
Checked on every stub: all 3,810 are noindex, point (canonical and refresh) at a page that exists and is not itself a stub
(no chains), and none is in the sitemap. This is the correct pattern - **kept as is**.

**`.html` variants.** `species/x` and `species/x.html` both answer 200 with the same file (GitHub Pages behaviour); the page's
canonical names the extension-less URL, which is the one in the sitemap. Trailing-slash forms (`species/x/`) answer 404.

**HTTPS / www.**
* `https://www.snakelist.com/` -> 301 -> `https://snakelist.com/` (correct).
* `http://www.snakelist.com/` -> 301 -> `http://snakelist.com/`.
* **`http://snakelist.com/` and `http://snakelist.com/robots.txt` answer 200 over plain HTTP (`server: GitHub.com`)** - no
  redirect to HTTPS. On GitHub Pages this means **"Enforce HTTPS" is off** in the repository's Settings > Pages (the API
  that would confirm the setting is not reachable from here). Canonical tags all name `https://`, so Google will usually pick
  the HTTPS URLs, but the setting should be turned on: see the plan, step A1. This needs the repository owner.

## 3. The thin species pages (decision for Eduardo)

2,302 of 4,273 species pages (53.9 %) carry `noindex,follow`. This was a deliberate AdSense-review decision
(build_species.py: a living species with **no photo and no reviewed account**, or a fossil with no account and no
fossil-record source, is "only checklist data in a template"). They stay out of the sitemap and show no ads, and each becomes
indexable by itself when it gets a photo or a reviewed account. Their pages have ~1,900 words, but most of that is the shared
template (filters, compare, map labels), not text about the snake.

So **Google can currently find only 1,971 of the 4,273 species** (1,815 living + 156 extinct). I did **not** change this:
it protects the AdSense review and site quality, and undoing it is Eduardo's call. The fastest honest way to raise coverage is
the one already built in: every photo or reviewed account added turns one more page indexable automatically (plan, B1).

## 4. Broken internal links (tools/check_links.py, 12,128 pages, 1,103,815 internal links)

Before: **292 broken on 147 pages**, 290 of them `#ecology` - the field-guide layout moved habitat into the
"Range & habitat" section (`#where`), but the Quick facts "More" link and the checklist facts "See Habitat below" link still
pointed at `#ecology`, which no longer exists on those pages. **Fixed in build_species.py** (they point at `#where` when the
page has no `#ecology`); checked in a phone browser: tapping "More" on the Aesculapian Snake page now lands on "Range & habitat".
After: 2 "broken" - `#cookie-choices` on `index.html` and `privacy.html`, which `sl-consent.js` handles in script (not broken).
`tools/adsense_audit.py`: 0 broken internal link targets, 0 indexable pages missing from the sitemap.

## 5. JavaScript rendering - what Google sees

Raw HTML vs rendered page (Chromium, 390 px):

| Page | Words in raw HTML | Words after JS | What JS adds |
|---|---|---|---|
| Coastal Taipan (species, photo) | 2,538 | 2,253 | section labels in capitals, citation marks - no content |
| Werner's Green Tree Snake (thin) | 2,033 | 1,847 | same |
| All species A-Z | 21,024 | 20,273 | nothing new (4,616 plain `<a href>` links in the HTML) |
| Family Elapidae | 4,078 | 1,190 visible | the list is clipped behind "See all" after load; all 396 names + links are in the HTML |
| Snakes of Australia | 2,844 | 1,392 visible | same |

The name, scientific name, intro, facts, photo (`<img>` with alt, width, height), range, sources, family/genus links and
related-species links are all in the initial HTML of every species page. **Home page:** `index.html` is the full app, 8.0 MB
(1.7 MB compressed); `<title>`, description, canonical and JSON-LD are in the head (title at byte 47,615); the head itself is
922 KB. The species grid is built from `<div class="card">` elements (not links), but the home page has plain links to
`species/` (A-Z, which links every species), 8 country pages, All About Snakes and About - so every species page is two plain
links from the home page and one from the A-Z page.

## 6. Titles and meta descriptions (all indexable pages)

* 0 duplicate titles and 0 duplicate descriptions among species pages (all 4,273, indexable or not); the only duplicates
  site-wide were `tools/about-snakes/page.src.html` (a copy of About Snakes - now disallowed) and the no-title dev files.
* 1,838 titles are over 65 characters (Google trims them; they name the snake first, so nothing important is cut). Not changed.
* **Species descriptions** all began "Explore the <Name> (<Scientific name>) in 3D, with photos, a range map and facts." -
  about 80-100 characters of the ~150 a result shows, identical in form on every page. Changed so the page's own sourced
  sentence comes first and names the snake both ways, and the offer follows:
  *"The Coastal Taipan (Oxyuranus scutellatus) is an extremely venomous snake of northern and eastern Australia and New Guinea.
  It is the second-longest venomous snake in Australia, after the King Brown Snake. With photos, a range map, facts and an
  interactive 3D model."* No keywords added; the words come from the same data as before. Still 4,273 unique descriptions.
  Page dates did not change (data/page-dates.json fingerprints what a page says, not its template).
* og/twitter: species pages have full og + twitter tags with image alt; country/family/genus pages have og + `twitter:card`;
  the A-Z page had only og:title/url/type - now has og:description, og:image, og:site_name and twitter:card.

## 7. Structured data

Found (all JSON-LD, all parse): home `WebApplication`; species pages `Taxon` + `BreadcrumbList` + `3DModel` (living species
with a model; its description says it is a SnakeList reconstruction, not a scan) + `WebPage` with `primaryImageOfPage`;
family/genus/country pages `CollectionPage` + `ItemList` + `BreadcrumbList`; All About Snakes `Article`. No ratings, reviews
or FAQ markup anywhere (checked). Google shows rich results only for some of these (BreadcrumbList, image metadata,
Article); Taxon / 3DModel / CollectionPage are valid schema.org that Google may simply ignore - nothing misleading, kept.

Fixed:
* **BreadcrumbList** on species pages said SnakeList > All species > species, while the visible breadcrumb is
  SnakeList > All species > Family > Genus > species. Now identical (genus left out for fossils, as on screen); tested on all 4,273.
* **Logo as the snake's picture:** 2,302 pages without a photo gave `Taxon.image` (and `3DModel.image`) = `snakelist-logo.png`.
  Removed there (og:image for link previews keeps the logo - that is fine for previews).
* **Home:** added `WebSite` (name, url, publisher) and `Organization` (SnakeList, logo, founder Eduardo Brandao) next to the
  existing `WebApplication`. A-Z page: added its `BreadcrumbList`.

## 8. Images

* Species hero photo: descriptive alt ("Photo of Coastal Taipan (Oxyuranus scutellatus)"), width/height set,
  `fetchpriority="high"`, a visible credit line (photographer, source link, licence deed link, "Cropped"). Related-species
  tiles: alt, width/height, `loading="lazy"`. 0 images without alt on the sampled pages.
* Hero photos are served from iNaturalist's open-data bucket (`inaturalist-open-data.s3.amazonaws.com/photos/<id>/...`, stable
  URLs) or SnakeList's own `species-photos/t/<n>-<m>.webp`. File names are ids, not words; renaming thousands of files would
  break the app's photo index and caches for little gain - not done.
* **Licence metadata:** `primaryImageOfPage` had url/caption/creditText/license, but its `url` was SnakeList's own tile, not
  the photo actually shown, so Google could not tie it to the visible image. Now: `contentUrl` = the hero `<img src>`,
  `license` = exactly the deed the caption links to (incl. the public-domain mark, which 8 pages lacked), `creator`, `creditText`,
  `acquireLicensePage` = the photo's source page (iNaturalist photo / Wikimedia Commons file, which states its licence) and
  `copyrightNotice` only where the work is not CC0 / public domain. Present on all 1,780 pages with a licensed photo.

## 9. Mobile (Chromium, 390 x 844, touch)

Viewport `width=device-width,initial-scale=1`, page width = 390 (no horizontal scroll), smallest body text 12.5 px, no console
errors. Small text links: the breadcrumb (16 px tall), the red/green danger chips (18 px) and footer links (22 px) are under
24 px tall; they are text links in a line, not crowded buttons. Left as they are (design unchanged); noted in the plan.

## 10. Speed - lab measurements (not Google field data)

Live site, Chromium phone 390 x 844, 4x CPU slowdown, 1.6 Mbps / 150 ms network, cache off, ads/analytics blocked, 2 runs each:

| Page | FCP | LCP | CLS | TBT | Transferred |
|---|---|---|---|---|---|
| Coastal Taipan | 1.17-1.19 s | 3.46-3.70 s | 0.006 | 263-276 ms | 687 KB |
| Werner's Green Tree Snake | 1.10-1.19 s | 1.10-1.19 s | 0.007 | 316-364 ms | 447 KB |
| Green Python | 1.06-1.17 s | 2.64-2.66 s | 0.006 | 164-243 ms | 598 KB |
| Home | 2.72-2.92 s | 5.46-8.36 s | 0.005-0.006 | 12.6-13.1 s | 6.6 MB |

The species pages - the ones that matter most for search - are in good shape (the Coastal Taipan LCP is its 1024 px hero
photo from iNaturalist). The home page is heavy (D19-SEO-SPEED, another helper's area).

## Tests (all run on the rebuilt site, local server)

* `tests/seo-p19.js` (new): sitemap index + children valid XML, < 50,000 URLs, no duplicates, lastmods, right kind per URL;
  410 URLs fetched (all 10 info pages + 400 random): 200, canonical = own URL, indexable; all 4,273 species pages: unique
  titles/descriptions, canonical, JSON-LD parses, breadcrumb = visible breadcrumb, no logo as image, licence metadata,
  noindex only on thin pages (none with a photo) and those out of the sitemap; all 3,810 stubs correct, no chains;
  no `#ecology` dead links; home WebSite/Organization; robots.txt. **ALL PASSED.**
* `tests/data-seo.js` 39/39, `tests/about-snakes.js` 90/90, `tests/support-page.js` 68/68 (sitemap checks updated to read the
  index's children), `tests/shell-v698.js` ALL PASSED, `tests/home-p17.js` 17/17, `tests/mobile-p18.js` 221/221,
  `tools/check_links.py` 2 (false positives, see 4), `tools/adsense_audit.py` 0 broken, 0 indexable pages missing.

## Not done / uncertain

* Search Console: no access. Nothing here is Google's own indexing data.
* "Enforce HTTPS" could not be read or changed from here.
* The 2,302 thin noindex pages: left as decided for AdSense; needs Eduardo's decision if it should change.
* The home page weight, and small text-link tap targets - left to the speed / design helpers.
