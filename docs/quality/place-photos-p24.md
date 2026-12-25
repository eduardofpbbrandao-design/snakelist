# Place photos on country, region and city pages (p24, row D24-PLACEPHOTO)

Eduardo, 24 Dec: "snakes pages of states countries whatver should always have a photo of the place."

> **Superseded on 25 Dec (p25):** the photos are now hot-linked from Wikimedia's own thumbnail servers instead of being stored here;
> see `docs/quality/place-photos-plan-p25.md` (storage plan, licences re-checked, automatic and visual checks). The size budgets and
> the `species-photos/place/` files described below are no longer used.

## Status (p24): NOT FINISHED. The photo files could not be downloaded

Everything up to the photo files is done: matching, licences, credit data, page markup, CSS and tests. The files themselves are missing.
**upload.wikimedia.org** refused the downloads with HTTP 429 *"Your request does not comply with our robot policy"* (Wikimedia's
User-Agent / robot policy, https://w.wiki/4wJS). It refused both 1280 px and 960 px thumbnails and the originals. This happened after
several hours of metadata requests from this shared address. The API hosts (commons.wikimedia.org, www.wikidata.org, en/fr/pt.wikipedia,
meta, mediawiki.org) were also answering 429 most of the time. query.wikidata.org kept working, and species.wikimedia.org and
en.wikivoyage.org worked some of the time. Commons' own file data was read through those two wikis, which serve it as "shared repository"
data. I did not try to get around the robot-policy block: no other User-Agent and no other mirror. No photo is shown yet: the generator
only adds the photo header to a page once both of its files exist in `species-photos/place/` (`build_regions.place_hero`), so no page
gets a broken image. The pages built from this branch look the same as now; only `species/country.css` gains the (unused) `.pl-hero` rules.

To finish, from a network that Wikimedia accepts: `PP_CACHE=<dir> python3 tools/place_photos.py fetch && ... more && ... images &&
... write` (it can resume; with the caches already built only `images` and `write` are needed). Then `python3 build-site.py`,
`node tests/place-photos-p24.js`, and the visual check below.

## What is ready

- `tools/place_photos.py`: builds `data/place-photos.json` and (once allowed) `species-photos/place/<id>.webp` (1200x480, budget 115 KB)
  and `<id>-m.webp` (640x256, budget 40 KB), centre-cropped to 2.5:1.
- `data/place-photos.json`: 3,362 entries, one for every place page (212 country, 2,137 region, 1,013 city). This includes the
  region and city pages that are kept out of the sitemap. Each entry has the Commons file, author, licence, licence URL, source URL,
  Wikidata ID, the place's name, and whether the photo is the place's own or a broader place's. When the photo shows a park, a
  mountain or the capital of the place, `shows` names it.
- `build_species.py` (country pages) and `build_regions.py` (region and city pages) put a `<figure class="pl-hero">` above the header
  card. It has `<picture>` (the phone file at ≤700 px), width and height, alt text, `fetchpriority="high"` (it is the first thing on the
  page, so it is not lazy), and a caption: *Photo of X* or *Photo: Y*, then author, licence (linked to the licence) and a link to the
  file's Wikimedia Commons page.
- `tests/place-photos-p24.js`: checks every page in the sitemap and every page file. Each needs a photo whose two files exist and fit
  the size budget, plus alt text, width and height, author, licence and a Commons link. A broader-place photo must be labelled. The
  data needs a free licence, a Wikidata ID and no map, flag or emblem file names. In a browser, at 360, 390 and 1366 px, the photo must
  load (the phone size on phones), the page must not scroll sideways and nothing may overlap a button.

## Sources and licences

- Source: the Wikidata "image" (P18) of the place, on Wikimedia Commons. Only JPEG photos are used, at least 1000 px wide and in
  landscape shape. Free licences only: CC BY-SA 2,360 entries, CC BY 620, public domain 271, CC0 111. FAL, GFDL-only, GPL, KOGL,
  "Attribution" and "Copyrighted free use" files were left out.
- These were left out by file name or Commons category: maps, locator and relief images, flags, coats of arms, emblems, seals, logos,
  satellite images, diagrams, portraits and crowds. 74 of the countries' own P18 images were maps, flags or satellite images and were
  rejected.
- How places were matched, never by name alone:
  - Countries: by ISO 3166-1 code (P297).
  - Regions: by ISO 3166-2 items (P300) of the same country, then by exact name in the same country (P17), but only items of an
    administrative or island type.
  - Cities: by the same name in the same country, within 30 km of the app's own coordinates. Otherwise by a settlement with a similar
    name within 8 km.
  - Georgia (the country) and Georgia (the US state) are kept apart by ISO code, and each San José by country and coordinates.
- When the place's own image was unusable:
  - Countries: the most-linked national park with a photo, then the highest point, then the capital.
  - Regions: the capital (P36).
  - The credit line then names what the photo shows, e.g. *Photo: Borjomi-Kharagauli National Park, Georgia* or
    *Photo: Atlanta, capital of Georgia*.
  - 6 places were picked by hand in `MANUAL`, each a Wikidata item located in that place: Cyprus, Djibouti, Solomon Islands, Somalia,
    Northern Mariana Islands and the Southern Kuril Islands.
- "Always": a place with no usable photo of its own gets its region's photo, or else its country's, labelled
  *Photo: <that place>*. The alt text says "no photo of X itself was found". Sint Maarten gets the Saint Martin (French side) photo of
  the same island, labelled as such.

## Counts (photos the pages would show once downloaded)

| Pages in sitemap-places.xml (2,348) | Own photo of the place | Own: park / mountain / capital, named | Broader place (labelled) |
|---|---|---|---|
| Country (210) | 79 | 130 | 1 (Sint Maarten) |
| Region (1,363) | 706 | 333 | 324 |
| City (775) | 520 | 0 | 255 |

All pages (3,362): 2,472 with their own or a named in-place photo, 890 with a broader place's photo. That is 2,299 different photo files.

## Repository size

- Added now: `data/place-photos.json` 1.3 MB and the evidence screenshots 2.3 MB. No photos.
- Expected once downloaded: about 2,299 × (≤115 KB + ≤40 KB). That is at most about 350 MB, or roughly 200 to 250 MB at typical WebP
  sizes. This is about as big as `species-photos/` (337 MB) and needs a decision. Options: drop the 1200 px size and use 960x384
  (about 60 KB each), or show only one file per country/region and use the fallback for cities (about 1,600 files).

## Visual check: NOT DONE

The photos could not be downloaded, so none of them has been looked at. The matching is done by Wikidata IDs, codes and coordinates,
and maps, flags and emblems are filtered out. Even so, a photo can still be a poor choice: a building close-up, a night skyline, or an
old photo. The planned check: contact sheets of all 2,299 photos (a script is ready), plus screenshots of about 20 pages at 1366 and
390 px, including Georgia/US-Georgia, the San Josés, Porto (district and city) and the hand-picked ones. Rejected files go in
`data/place-photos-rejected.json` (`{"files": [...]}`, read by the tool).

## Layout check with a grey placeholder (not a photo)

The real generated markup (`place_hero`) was injected into 6 pages, with plain grey placeholder files that were deleted afterwards and
never committed. At 360, 390 and 1366 px the pages had no sideways scroll and no overlap with buttons or links, and the phone file was
used at ≤700 px. The image box is 340 px tall on desktop and 146 px at 390 px. Screenshots:
`docs/evidence/place-photos-p24/layout-check-placeholder-*.png`. Before: `before-*.png`.

## Tests run (one at a time, own server on port 9701)

- country-card: ALL PASSED (38).
- catalog-p23: 56 passed, 0 failed.
- shell-v698:
  - 162 PASS and 1 FAIL ("index.html@390: bottom nav shown=false"), then the browser closed at 1366 px. Re-run at 390 and 1366:
    27 PASS, and the same 1 FAIL.
  - `index.html` and `snakelist-synced.html` are byte-identical to the base commit, so this FAIL was already there before this change.
- home-p23: aborted by `page.reload` / `page.goBack` 30 s navigation timeouts, at different points on each run. There were no FAIL
  checks: 13 and then 51 PASS. Again, `index.html` is unchanged.
- place-photos-p24: FAILS as expected. There are no photo files, so no page has a photo yet. The data check passes: all 3,362 entries
  have author, free licence, Commons source and Wikidata ID.

## Weak points

- No photo has been seen yet (see above).
- City photos are often skylines or landmarks, not nature. Country photos lean on national parks, which suits the site.
- 324 sitemap region pages and 255 city pages show a broader place's photo.
- Some hand-picked files are small (700 to 1024 px) and will look soft at 1200 px.
- `tools/place_photos.py`'s User-Agent contains the site's address. Wikimedia's policy asks for contact details, but this project's
  privacy rule says not to send project details to outside services. Decide which applies before running it again.
