# Place photos: storage and delivery plan (p25, row D25-PLACEPHOTOS)

Written **before** any bulk download, as the owner asked on 25 Dec: *"Before adding 200–350 MB of images, verify licenses, species
identification, actual image needs, storage and bandwidth costs, and whether optimized images or a CDN would be more efficient."*
(For place photos "species identification" means: is it really a photo of that place.)

## 1. What the page header actually shows

`build_regions.place_hero` puts one photo above the header card of every country, region and city page (`.pl-hero`, in
`species/country.css`). The box is the full width of the page column, 5:2 in shape, at most 340 px tall, and the photo is cropped to fit
it (`object-fit: cover`).

| Screen | CSS pixels shown | Pixels needed at 1x | at 2x | at 3x |
|---|---|---|---|---|
| Desktop, column 1120 px (1088 px inside the padding) | 1088 x 340 | 1088 | 2176 | - |
| Laptop 1366 px | 1088 x 340 | 1088 | 2176 | - |
| Phone 390 px | 358 x 143 | 358 | 716 | 1074 |
| Phone 360 px | 328 x 131 | 328 | 656 | 984 |

So the widths really needed are about **500** (small phones at 1x), **960** (phones at 2x, desktops at 1x up to ~960 px) and **1280**
(desktops at 1x, phones at 3x). A desktop at 2x would want ~2200 px; for a 340 px tall banner the 1280 px photo is good enough there
(slightly soft) and costs half the bytes, so no larger size is used.

## 2. Measured sizes

Measured on real files from the chosen set (downloaded with the project's User-Agent, see 6):

| Version | Median size per photo | x 2,221 different photos |
|---|---|---|
| Wikimedia's own JPEG thumbnail, 500 px | ~55 KB (14 files) | (hot-linked, not stored) |
| Wikimedia's own JPEG thumbnail, 960 px | ~200 KB (7 files: 106-252 KB) | (hot-linked, not stored) |
| Wikimedia's own JPEG thumbnail, 1280 px | ~260 KB (1 file) | (hot-linked, not stored) |
| Self-hosted WebP q70, 480 x 192 (phone only) | 16.5 KB | 37 MB |
| Self-hosted AVIF q55, 480 x 192 | 12.2 KB | 27 MB |
| Self-hosted WebP q70, 960 x 384 | ~46-56 KB (1 measured, 4x the pixels of the phone size) | 102-124 MB |
| Self-hosted AVIF q55, 960 x 384 | ~35-43 KB | 78-95 MB |
| p24 plan: WebP 1200 x 480 (<=115 KB) + 640 x 256 (<=40 KB) | ~95 KB together | ~210 MB (up to 350 MB) |

Even the smallest sensible self-hosted set - **one** 960 x 384 picture per place, AVIF, no 2x, no fallback format - is about
**80-95 MB**. A set under 60 MB means only the phone size (480 px), which would be blown up 2.3x on desktops (4.5x on 2x screens) and
look blurred. A 640 px compromise (~25 KB WebP, ~57 MB) is still a 1.7x / 3.4x upscale on desktop.

## 3. GitHub Pages limits

- Published site: GitHub recommends at most **1 GB** per Pages site; repositories should ideally stay under 1 GB (5 GB is a hard
  warning). The working tree is already **~1.5 GB** (337 MB of it `species-photos/`) and `.git` is **6.6 GB**.
- Bandwidth: a **soft limit of 100 GB per month**. At ~60 KB per page view of a self-hosted 960 px photo that is spent by
  ~1.7 million place-page views; it is not the binding limit today, but every byte counts against it.
- Every image added stays in Git history for ever, even after it is replaced, and every clone, build and deploy carries it.

Adding 80-350 MB of place photos would push the site further over the recommended size with no way back.

## 4. Hot-linking Wikimedia's own thumbnails

Wikimedia permits embedding ("hot-linking") Commons files from its servers; the licence terms (author, licence, link) apply the same
way. The Commons API (`prop=imageinfo&iiurlwidth=960`) returns the thumbnail URL on **thumb.wikimedia.org**; only the standard widths
20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840 are served to hot-linkers (others answer HTTP 400, https://w.wiki/GHai).

| | Self-hosted (one 960 px AVIF) | Hot-linked Wikimedia thumbnails |
|---|---|---|
| Repository size | +80-95 MB for ever (history) | **+0 MB** of images (the data file grows from 1.3 to 2.1 MB) |
| GitHub bandwidth | ~40 KB per place-page view | **0** |
| Visitor download | ~40 KB (phone and desktop alike) | 500 px JPEG ~55 KB on small phones, 960 px ~200 KB on 2x phones, 1280 px ~260 KB on desktops |
| Sharpness | one size: soft on desktops at 2x | right size for each screen (500/960/1280) |
| Reliability | as reliable as the site itself | Wikimedia's global CDN (very high); a file deleted or renamed on Commons, or an outage, means no photo |
| Fallback | - | the figure removes itself if the image fails (`onerror`), the page looks as before; box size is reserved, so no layout shift |
| Privacy | no third party | the visitor's browser asks Wikimedia for the picture, so Wikimedia sees the IP address and the page (Referer, origin only by default) - the same as the map's habitat photos already do; the privacy page now says so |
| Credit / licence | must be shown | must be shown (it is: author, licence linked to its deed, file page) |
| Updates | photos frozen at download | crops/fixes made on Commons appear automatically; licences re-checked with `tools/place_photos.py verify` |

## 5. Recommendation and decision

**Hot-link Wikimedia's thumbnails.** The optimised self-hosted set does not fit under ~60 MB at a quality fit for desktops (80-95 MB
for the leanest single-size AVIF set, ~210 MB for the p24 two-size plan). Hot-linking adds nothing to the repository or GitHub's
bandwidth, serves the right size to each screen from Wikimedia's CDN, and keeps credits and licences next to the photo. Its costs are
heavier JPEGs for visitors (55-260 KB, lazy-loaded) and the privacy point, which the privacy page now discloses. A later option, if
bandwidth for visitors matters more: self-host only the ~210 country photos (one 960 px AVIF each, ~8 MB) and hot-link the rest.

Implemented this way: `data/place-photos.json` keeps the original's URL and size and the API's own 960 px thumbnail URL; the page
builds a `srcset` of 500/960/1280 (never wider than the original), `sizes` matching the column, `width`/`height` 1200x480 plus CSS
`aspect-ratio: 5/2` (space reserved - no layout shift), `loading="lazy"`, `decoding="async"`, alt text, and an `onerror` that removes the
figure. No image file is committed; `species-photos/place/` does not exist.

## 6. How Wikimedia was asked (User-Agent policy and API etiquette)

- User-Agent `SnakeList/1.0 (https://snakelist.com)` - the site's name and address only, as allowed by the owner; no personal name or
  email.
- One request at a time; API calls carry `maxlag=5`; on HTTP 429/503 the tool waits the `Retry-After` time Wikimedia gives before the next
  request; 50 titles per API call; only standard thumbnail widths.
- The API (`imageinfo` + `extmetadata`, `iiurlwidth=960`) was used for every file's licence, author, size and thumbnail URL (verify:
  2,222 files, none deleted, no licence changed since 24 Dec). No HTML scraping.
- From this build machine (a shared address) Wikimedia answered many requests with HTTP 429 even so, including uncached thumbnails.
  Python's own HTTP client was refused much more often than curl with the identical User-Agent, so the tool sends its requests with
  curl; the identification is the same and every Retry-After was honoured. This limited how many review copies could be downloaded
  (see the p25 report): visitors' browsers are not affected.

## 7. Result (p25, worktree branch, not deployed)

Numbers below are from `data/place-photos.json` after `tools/place_photos.py write` (see the D25-PLACEPHOTOS checklist row for the
final figures and tests).

- **Delivery:** hot-linked. **0 MB of images added** to the repository; `species-photos/place/` does not exist. Each place page gains
  ~1-2 KB of markup (the `srcset`). `data/place-photos.json` grows from 1.3 to 2.1 MB (it now keeps the API's thumbnail URL).
- **Licences:** every file re-read from the Commons API on 25 Dec (`verify`): none deleted, no licence changed. Free licences only
  (CC BY-SA, CC BY, public domain, CC0); NC/ND/GFDL-only/FAL and others were already excluded. Each photo shows author, licence (linked
  to its Creative Commons deed where there is one) and a link to its Commons file page; `species/photo-credits.html` has a new
  "Place photos" table with one row per file (author, licence, file page, the page(s) that show it). The licence of each file is in
  `data/place-photos.json` (`licence`, `licence_url`) for every page that uses it.
- **Is it really the place?** Matching is unchanged from p24 (ISO codes, Wikidata items, coordinates). New in p25:
  - automatic checks (`suspect`): people or an event as the subject (market, festival, rally, war, military, refugees...), photos
    from space (ISS), animals or plants as the subject (file name/categories), signs; and for cities, the file's title,
    categories or description must name the city. A file that fails is left out (`data/place-photos-skipped.json`, with the reason)
    and the page falls back to its next candidate or to its broader place's photo, labelled. 33 city files that failed only on
    spelling or a landmark name were confirmed from their Commons categories and listed in `data/place-photos-ok.json`.
  - looked at on contact sheets: every **country** photo that could be downloaded (Wikimedia refused many review downloads, see 6).
    Rejected on sight (`data/place-photos-rejected.json`, reason per file): flags, park signs and logos, animals as the subject
    (elephants, buffalo, rhinoceros, babirusa, storks, wild sheep), people as the subject (monks, tourists on elephants, workers in a
    stream), a vintage car, a hotel pool, a sculpture close-up, Heard Island for Australia, Saba for the Netherlands, Mont Blanc's
    French side for Italy, the separation wall for Palestine. Replacements for countries left without a usable photo were picked
    from Wikidata items in the country and looked at before use (`MANUAL` in the tool): Peru (Machu Picchu), Gambia (Kololi Beach),
    Sao Tome and Principe (Lagoa Azul), Australia (K'gari), Gabon (Ogooue River), Niger (Air Mountains), Kuwait (Kubbar Island),
    French Guiana (Devil's Island), Gaza Strip (Abasan al-Kabira landscape).
- **Counts:** 3,362 place pages, all with a photo: country 212 (211 own or in-country, 1 labelled broader place), region 2,137
  (1,537 / 600), city 1,013 (638 / 375). In sitemap-places.xml (2,348): country 209 / 1, region 1,000 / 363, city 502 / 273.
  2,218 different files: CC BY-SA 1,545, CC BY 446, public domain 168, CC0 59. Left out automatically: 105 files (people/event 41,
  from space 26, city not named 14, animal 12, animal or plant 7, sign 5). Looked at: 207 files, 24 rejected; 176 of the 211 country
  photos in use were looked at (852 pages show a photo that was looked at). Not yet looked at: 35 country photos (Benin, Italy and
  the Netherlands replacements among them) and almost all region/city photos.
- **Not looked at:** most region and city photos (their review copies could not be downloaded: HTTP 429 with Retry-After of up to 10
  minutes). They rely on the matching plus the automatic checks above.
