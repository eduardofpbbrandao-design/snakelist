# Species pages v7.04 (area `pages`): professional layout, list buttons that save, real videos, See more info, Compare

Date: 12 Dec 2026. Branch `worktree-agent-a36de8578be1e3c8f` from 4377957ba (v7.03). No version bump, nothing pushed.
Tested on the built site (`index.html`, `species/*.html` from `python3 build-site.py`), served on port 9211, Chromium/Playwright,
phones 320/390/430 (isMobile, touch), tablet 768, desktop 1366. Evidence: `docs/evidence/pages-v704/`.

Eduardo's requests (12 Dec):
1. "in the pages it should let you do the same stuff for the species like want to see, favourite, etc that you could do in the checklist homepage"
2. "make there be in pages to see a video of that snake (a real video)"
3. "SNAKELIST — PROFESSIONAL SPECIES PAGES" (premium field-guide pages, honest "not yet documented" states, no invented facts)
4. "ADD A SEE MORE INFO BUTTON WHEN CLICKING A SNAKE PHOTOGRAPH. PLACE IT ALONGSIDE EXPLORE IN 3D WHERE APPROPRIATE."
5. (lead) a compact "Compare" action linking to `../?vs=<id>` for the Snake vs Snake helper.

## Classification (every part of a species page, and the app's photo viewer)

| Part | Class | Why (one line) |
|---|---|---|
| Hero photo (crop, head-centred position, credit, Want to see pill) | KEEP | Already the main attraction, natural colours, correct licence credit. Want pill now really saves. |
| Hero name card (badges, name, scientific name + authority, family/genus) | POLISH | The IUCN badge moved into a new "Range / Status" pair below the family line, plus one sourced intro fact (the account's first "Did you know?"). |
| Hero buttons (Mark Seen, View on map, 3D, Anatomy + a 3-line explanation) | REBUILD | Mark Seen / Want to see only opened the app; now Mark Seen, Favourite, Follow, Add sighting (main row) and View on map, 3D, Anatomy, Compare (quieter second row) - they save on the page, so the explanation paragraph is gone. |
| Lead paragraph, Key facts | KEEP | Good, sourced, already tested (text size, clamps). |
| Contents list on a computer (sticky, current section highlighted) | KEEP | Works; now lists 9-13 sections instead of 18-21 topics. |
| Contents list on a phone (an "On this page" jump menu) | REDESIGN | Brief asks for a compact scrollable row: one sticky row of chips, the current one filled emerald and scrolled into view. Fossil pages too. |
| 18-21 identical topic cards (Names, Classification, Identification, Distribution, Habitat, Behaviour, Diet, ...) | REDESIGN | "Avoid endless identical cards": grouped into the field-guide sections of the brief, in its order, with small sub-headings. All old anchors (#identification, #range, #habitat, #names, #venom ...) still exist. |
| Names, Classification, Family facts, Evolution, Discovery (first on the page before) | SIMPLIFY | One "Family & taxonomy" section after Size - dry taxonomy no longer comes before what the snake looks like. |
| Identification + similar species, Size (ruler, evidence labels), Conservation, Venom & safety, Similar species + Compare with... | KEEP | Content unchanged, now inside the matching section. |
| Distribution text + map + introduced/invasive block | KEEP (untouched) | The status helper owns this wording; it renders inside a marked STATUS SLOT (see merge notes). |
| "Did you know?" | POLISH | Renamed "Interesting facts"; its first fact is the hero's intro fact (not repeated). |
| "3D model and sightings" card | REBUILD | Split: the 3D model goes into "Video & 3D model" (with the new video), the person's lists into "My sightings & lists" (live state + the same buttons). |
| "Open the 3D model" button | POLISH (bug) | Was dark text on the dark green panel (rgb(36,50,31) on #1f5a3a - unreadable); now white outline. |
| "Not yet documented" card | SIMPLIFY | A section with some data now says what is missing in one dashed line inside it ("Not yet documented: which animals hunt it"); only sections with nothing at all are named in the final card. Nothing is guessed. |
| Sources | KEEP | Renamed "References & sources"; dates ("Information last reviewed", "Page generated") kept. |
| Stay safe note, footer, structured data, robots/noindex, sitemap dates, ads/consent | KEEP | Unchanged. |
| The 5 "pro" example pages (tools/species_pro.py) | KEEP + POLISH | Their design stays; they get the same list buttons (with Compare), the video section and "My sightings & lists". |
| App photo viewer (every species photo in the app opens here) | POLISH | "See more info" added beside "Explore in 3D"; the viewer's keyboard trap now includes its links (they were unreachable with Tab). |

## 1. List buttons that save (request 1)

- Problem: the page's Mark Seen / Want to see were links that opened the app; no Favourite / Follow on pages.
- Root cause: pages only read `sl-web-state` (sp.js `CB_STATE_JS`, read-only).
- Change: `build_species.py` `sx_actions()` + `SX_ACT_JS` (appended to species/sp.js, used by every species page incl. pro). Same data as the app:
  `localStorage["sl-web-state"]` = `{done, wish, follow, notes}` (Seen / Want to see / Following), `sl-favs` (favourites array),
  `sl-follow-meta` (`{id: {since, last}}` for the Following tab). Every write re-reads the key and changes only that snake's entry,
  keeping every other entry and unknown keys. Favourite off also clears the old `sl-follow-meta[id].fav` flag (as the app does).
  A snake with logged sightings (`notes[id]`) is never unmarked on the page - it points to the app, which asks what to keep.
  Each button stays a link into the app (`../?sp=<id>&do=seen` ...), used when storage is unavailable. Short confirmation + Undo.
- Account sync: the app's sync is a three-way merge against `sl-sync-base` and reads the list from the cards, which the app fills
  from `sl-web-state` on load, so a page change is a normal local change and is pushed/merged like one made on a card.
- An app tab already open: new `storage` listener in `snakelist-synced.html` puts the change on its cards (only the
  done/wish/follow classes; never notes or photos) and re-reads favourites (`sl-kv-synced`), so its next save cannot write an
  older copy back over the page's change (tested).
- Tests (tests/species-v704.js, all PASS): seeded lists kept; Seen/Want/Fav/Follow saved; Undo; state after reload; app card shows
  the page's change; page shows an app change; open app tab takes Unfollow at once and keeps it after its own save; sighting kept.

## 2. Real videos (request 2)

- **43 species** have a real video section (list: `data/species-videos.json`). Licences: CC BY 3.0 10, CC BY 2.0 10, CC BY-SA 4.0 9,
  CC BY 4.0 3, CC BY-SA 3.0 3, CC BY-SA 2.0 3, CC0 2, Public domain 2, CC BY-SA 2.5 1. Showcase species with a video: Burmese Python, Grass Snake.
  None was found that passes the rules for Western Diamond-backed Rattlesnake, Green Tree Python, Emerald Tree Boa or Guinea Blind Snake, so
  those pages have no video section (no placeholder).
- Source: Wikimedia Commons only. `tools/species_videos.py` searches Commons for video files naming each species (the 4,000+ species list,
  most-viewed first), then reads every candidate's own file page (`?action=raw`): licence template (CC0 / PD / CC BY / CC BY-SA only; NC, ND
  and unknown rejected), author, description and categories. A file is used only when it names exactly one SnakeList species (old
  three-part names count as the current species) and nothing about dead, injured or feeding animals. 129 candidates: 43 used; rejected
  licence 7, more than one species 5, no species match 24, content 27, review 3.
- Manual review: I read the description and categories of every used file and turned down 5 that the rules passed (a mixed desert clip where
  the rattlesnake is one short shot; a rattlesnake the uploader only guessed; a 3D scan; a python eating another snake; a water snake with a
  fish it caught). These are now rules in the tool (`REVIEWED_OUT`, an "Unidentified" category check, and more content words), so a re-run
  gives the same list.
- Each entry stores title, Commons file, page URL, author, licence + licence URL, description, categories, poster, sources, how it was matched
  and the check date. The page shows "title · Video: author · Wikimedia Commons · licence" under the player.
- Player: a poster image (lazy-loaded) with a Play button. Nothing from the video is downloaded until Play is pressed. It then builds
  `<video controls muted playsinline>` (no autoplay attribute, sound off; the viewer can turn the sound on). The sources are the WebM (VP9) files
  that Commons makes from every upload. If it can't play, it shows "This video could not be played here. Watch it on Wikimedia Commons" (tested,
  `video-play-blocked-desk.jpg`). No video file is in the repo.
- Limitation: upload.wikimedia.org refused this machine (HTTP 429) for the whole session, so the transcode and poster addresses are the standard
  Commons paths, built from each file's name, not fetched. `media_checked: false` is recorded on every entry. If a poster is missing the block
  shows a plain dark panel (fixed: the site-wide broken-image fallback had been writing "Photo unavailable" over it). Please run
  `python3 tools/species_videos.py` again from a network that reaches upload.wikimedia.org: it checks each file with HEAD, adds the 480p and
  QuickTime versions where they exist and drops any that do not.
- Evidence: `video-after-desk.jpg`, `video-after-phone.jpg` (taken with the poster blocked by this machine's network).

## 3. Professional page layout (request 3)

- Sections (living species), in the brief's order, each shown only with real data: Overview & identification · Distribution & habitat ·
  Size & records · Family & taxonomy · Diet & behaviour · Reproduction & life cycle · Conservation · Venom & safety · Interesting facts ·
  Similar species · Video & 3D model · My sightings & lists · (Not yet documented) · References & sources. `build_species.sx_layout()`
  builds them from the existing v6.98 topic cards (no data logic changed, no new facts).
- Showcase species (before/after, desktop 1366 + phone 390): `bivittatus`, `atrox`, `caninus`, `natrix` (generic pages with sourced
  accounts), `viridis` (pro page), `liberiensis` (Guinea Blind Snake, Typhlopidae, no account: shows Distribution, Family & taxonomy,
  Conservation "Not evaluated in our data", Venom, Similar species, 3D, and a "Not yet documented" list - nothing invented).
- No new species facts were added: the showcase species already have sourced accounts (data/species-info, data/species-pro); I spent
  the time on the template and plumbing for all 4,273 pages as asked.

## 4. See more info in the app's photo viewer (request 4)

- Every species photo in the app (checklist cards, search results, country/map lists, map previews, quick preview, quiz) opens
  `openPhoto()` - the one viewer that already had "Explore in 3D". It now has "See more info" (filled forest green: going to the page)
  beside "Explore in 3D" (outlined: exploring), same address as the card's See more info button (`SL_SP_PAGE_URL`), new tab inside
  claude.ai. Enlarging/zoom unchanged, no new layer. Tested desktop + phone: one line, 33 px tall, click opens the page.
- Evidence: `seemore-before|after-desk|phone.jpg`.

## 5. Compare

`<a class="sx-cmp" href="../?vs=<id>">Compare</a>` - dashed, quiet pill at the end of the hero's second row (all living pages + pro pages).

## Tests

Run one at a time on the built site, port 9211:
- `tests/species-v704.js` (new): **266 passed, 0 failed**. Covers the list buttons (save, Undo, other entries kept, favourites, follow-meta,
  sightings guard, reload, page and app in both directions, open app tab); See more info on desktop + phone (screenshots + click opens the
  page); the layout at 320/390/430/768/1366 on the 6 showcase pages (contents links resolve, desktop sticky, phone chip row, section order,
  no sideways scroll, no overlapping buttons, no `title=` tooltips, the Guinea Blind Snake's "Not yet documented" list); the video (lazy, no
  autoplay, muted).
- `tests/species-v698.js`: **ALL PASS (178)**. I updated it for the intended changes: the phone contents list is now a chip row, not a jump
  menu, and the section order now starts with Overview. Old anchors are still checked.
- `tests/species-v679.js`: **247 PASS, 0 FAIL**. Two earlier runs timed out at the app's "No photos found" step (line 174): the test clicks the
  first `.sl-askph` and the grid order is random, so sometimes that first match is a hidden card. The v7.03 base build does the same, so the
  test is flaky and my change is not the cause. Worth fixing separately.
- `tests/wd-authority.js`: 23 PASS. `tests/licence-photos`: 38/0. `tests/data-seo`: 38 pass, 1 FAIL ("every N species total", about page says
  1,780). That failure already happens on v7.03: `about-snakelist.html` is unchanged by me and is restored after every build.
- By hand: XL text size at 320 px (no sideways scroll, buttons wrap); reduced motion (chip row scrolls without animation); no console errors on
  the showcase pages.

## Unfinished / limitations

- The video poster and file addresses were not fetched from this machine (see section 2). Re-run the harvester on an open network before
  release.
- Only 43 of about 4,100 living species have a usable Commons video; Commons has few snake videos. Getting more needs another licensed source
  (iNaturalist has no videos; Flickr CC videos would need the same per-file checks).
- The showcase species already had sourced accounts, so no new facts were written. The Guinea Blind Snake page is honest but short; it needs a
  sourced account (Wallach et al. 2014, Reptile Database) before it is a real "showcase".
- Green Tree Python is a pro page (tools/species_pro.py). It keeps its own design and gets the new buttons, video slot and lists section, but not
  the grouped section layout.
- Cross-tab: an app tab that is already open takes page changes through the `storage` event. If someone changes the same snake in two places in
  the same second, the last save wins, as in the app today. Notes and photos are never touched by the page.
- A page change reaches the account (Firestore) when the app next runs its sync (on load or the next change). The page itself does not talk
  to Firestore.

## Merge notes

- `snakelist-synced.html` (shared): (1) in `openPhoto()`, a block marked `==== v7.04 pages: See more info beside Explore in 3D` that wraps the
  existing Explore in 3D link in `div.pl-acts` with a new `a.pl-more`; (2) the lightbox Tab trap selector is now `button, a[href]`; (3) CSS after
  `.photo-lightbox .pl-compare` for `.pl-acts` / `.pl-more`; (4) a new small `<script>` before the species-page "Open in SnakeList" script: a
  `storage` listener for `sl-web-state`, `sl-favs` and `sl-follow-meta`. No version bump.
- `build_species.py`: `<!-- status-slot:start/end -->` around the distribution/introduced block (comment `==== v7.04 pages: STATUS SLOT ====`).
  The status helper's function calls (`pub_html`, `RANGE_TPL`) are untouched, so replace inside the slot freely. Other changes: the new helper
  block `==== v7.04 pages` before `PRO_ON` (sx_actions, yours_html, video_html, sx_layout, SX_GROUPS); the constants SX_ACT_JS (sp.js), SX_CSS
  (sp.css), SX_SV_CSS / SX_SV_JS (sv.css / sv.js); the hero actions / famline / badges; the layout assembly; the pro ctx.
- `tools/species_pro.py`: three hooks (`actions_html`, `video_html`, `yours_html`).
- New: `tools/species_videos.py`, `data/species-videos.json`, `tests/species-v704.js`. `.gitignore` adds `tools/.cache/`.
- Rebuild after merging (all `species/*.html`, sp.css/sp.js/sv.css/sv.js and `index.html` are generated).

## Evidence (docs/evidence/pages-v704/)

`<k>-before|after-desk|phone.jpg` for k = bivittatus, atrox, viridis, caninus, natrix, liberiensis (1366 x 900 and 390 x 844, top of page);
`seemore-before|after-desk|phone.jpg` (app photo viewer); `video-after-desk|phone.jpg`; `video-play-blocked-desk.jpg`.
