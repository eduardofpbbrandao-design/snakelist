# Sightings + main map (v7.02, area `sightmap`)

Base: v7.01 (596ae63d0). Test server port 9202 (this branch) and a copy of the unchanged v7.01 files (`index.html`,
`sightings/*`) for the before-shots. Evidence: `docs/evidence/sightmap-v702/` - `before-*` (v7.01) and `after-*` (this
branch), same script (`evid.js`, kept in the scratchpad), same seeded data, phone 390x844 (touch) and desktop 1366x900.
iNaturalist is answered with an empty list in every run (no network), which is how the "No sightings here" contradiction
below was found.

Scope note: during this round the lead moved the Sightings data model, the Add Sighting form, the My Sightings journal,
personal statistics and Trips to a new `sessions` helper. So this branch does NOT change the form or journal. My sj.js
edits are two small marked ones (listed under "Code").

## 1. Classification

| Component | Verdict | Reason |
|---|---|---|
| Sightings tab, 3 sections + chips (v6.98/v6.99) | KEEP | Works, private by default, `?sj=` URLs + Back work (sightings-v698 100/0). |
| Add sighting (species, date, place required; rest under "More details (optional)") | KEEP (sessions helper's area now) | Already what Eduardo asked: 3 required fields, everything else folded, drafts kept. |
| My Sightings journal (cards/list, Edit + Delete with Undo, statuses) | KEEP (sessions helper's area now) | Works; status chips never say Verified on a device. |
| The triangle | KEEP (already fixed in v6.98) - re-verified | See section 3. No triangle anywhere in Sightings now. |
| Sightings map (My Sightings > Map) = the Map tab's own map, lent | KEEP | Same canvas, same zoom buttons, same camera; no second map system. |
| Main map's Sightings button + in-map bar ("N of your sightings in view · Add a sighting here · Open in My Sightings") | KEEP | It leads into the same Sightings map at the same place (test: same centre). |
| Main map Sightings note "No sightings here. Move or zoom out the map." while your own pins are on the map | POLISH (words) | Contradiction: the bar said "4 of your sightings in view" and the note said "No sightings here". The note is about iNaturalist only - now it says so. |
| Community Sightings "opens soon" screen | POLISH (adds a local preview) | Honest but empty. Now shows "Your public preview": what others would see of YOU, built on the device with the same privacy rules as the upload. No other members, nothing made up, nothing uploaded. |
| Species Discovered "opens soon" | KEEP | Nothing can be counted without the server. |
| Main map: buttons above the map (Undo / See all N countries / See species / See states / See cities / See islands) | REDESIGN (order only) | They sat AFTER the grey "what the map shows" line, so every new search moved them (sideways on a computer, down on a phone). Now they come first, right under the search, and the line follows them. |
| Main map, full screen: the same buttons | REDESIGN (order only) | The white "Brazil · 429 species…" bar appeared ABOVE them after a search, pushing them down (on a phone, under the species panel - Playwright could not click See states). Now the bar is under the buttons. This is the "buttons underneath the lighter explanation thing" Eduardo described. |
| See states / Hide states, See cities / Hide cities | POLISH | The label change made the button 5 px wider and moved every button after it. One width now. |
| Full screen colour key (legend) with the species panel open | POLISH | Desktop: the key was lifted onto the zoom / Reset buttons (they showed through it). It now sits left of them. Phone: there is no room between the buttons and the panel, and the key peeked out from under the buttons; it now waits until the panel is made smaller or closed (the panel's list has the same numbers). |
| Toolbar (Plain / Species Heatmap / Habitats / Sightings, Filters, Places, Near me, Bookmarks, layers, 3D, Full screen) | KEEP | Clear, one row on desktop, two compact rows on phones (v6.68/v6.98 work). No new controls added. |
| See species (filled green) vs the others (outlined) | KEEP | Correct hierarchy: the main action stands out. |
| Country selection, states/provinces, cities, islands | KEEP | Worked in every run (USA, Brazil, Crotalus atrox); counts say "range records, not sightings". |
| Heatmap / Habitats / Sightings layer combinations | KEEP | See section 5 (combination sweep). |
| Hidden older prototype "sightings2" (Settings > Previews) | KEEP for now - recommend retiring | It is a separate v6.63 feed that would post to a different Firestore collection. Hidden behind a preview switch; its tests (sightings2.js) still use it. Not removed without Eduardo's OK. |

## 2. Sightings: honest status (what is in the app at v7.01 / this branch)

| Part | Status | Detail |
|---|---|---|
| Sightings tab (bottom bar on phones, tab on desktop), My Sightings / Community / Species Discovered | DEPLOYED (in the app) | `sightings/sj.js` + `sj.css`, loaded the first time the tab opens. |
| Add sighting (species / date / place required, More details folded, photos, drafts, offline save) | DEPLOYED | Saved in `sl-sj-records` on the device; with an account it syncs through the existing account sync (`KV` list: `sl-sj-records`, `sl-sj-favs`, `sl-sj-fav-meta`). |
| Journal: cards / list, Edit, Delete + Undo, filters, search, statuses (Needs ID / Photo-supported / Unverified) | DEPLOYED | "Verified" can never be set on a device (`norm()` drops it). |
| Seen-list migration (old Mark seen encounters copied into the journal) | DEPLOYED | Copies, never moves; deleted copies are tombstoned. |
| Favourite sightings, Seen list chip | DEPLOYED | |
| Sightings map (the shared map) + iNaturalist observations next to yours, labelled separately | DEPLOYED | iNaturalist is never needed to save; iNaturalist observations are a separate kind with their own grade filter and licence-checked photos. |
| Main map Sightings layer (iNaturalist tiles) + your own pins + bridge bar | DEPLOYED | |
| Community Sightings, public profiles, members search, family / country / year / status filters, Species Discovered | UNFINISHED (built, waiting for the server) | The page code is complete and tested against a mock backend (sightings-community 88/0). The Firestore rules and 2 functions are written and emulator-tested but **not deployed**, so every read is refused and the page says "Community sharing opens soon". |
| Sharing settings (Share my collection, Extra-safe, Share photos, hide species, avatar) | DEPLOYED, but device-only | Saved in `sl-sj-share` on this device; nothing is uploaded until the server is live. |
| Your public preview (this branch) | NEW | Shows on the "opens soon" screen. |
| `SL_SJ.COMMUNITY_LIVE` flag | HIDDEN / unused | Always `false`; nothing reads it (community.js detects the server by itself). Harmless. |
| Old home-screen Sightings button `#sl-sightings-btn` | HIDDEN on purpose | Replaced by the tab; CSS hides it. |
| "sightings2" preview (v6.63: Post sighting to Firestore `sightings`, its own feed and filters) | HIDDEN (Settings > Previews) | A disconnected older prototype. Recommend retiring it; not done (Eduardo's call; tests use it). |
| Reviewer verification, reporting a public sighting, ID suggestions from others | UNFINISHED (not built) | Needs the server + a reviewer standard. `reviewers/{uid}` exists in the rules only. |
| Sightings filtered by area on the Places explorer (GX11) | UNFINISHED | Needs the community backend. |
| BROKEN | none found that blocks use | The only wrong thing found was the "No sightings here" note (fixed). Every Sightings suite passes. |

**What would be needed to switch Community on** (from `firebase/DEPLOY.md` section 3d - I did not and cannot deploy):
1. `cd firebase && firebase deploy --only firestore:rules` (adds communitySettings, publicProfiles, publicCollections,
   publicSightings, speciesCounts, reviewers; older rules unchanged).
2. `cd firebase && firebase deploy --only functions:speciesCounts,functions:communityCleanup` (europe-west1, or the
   database's region).
3. Optional first: the rules tests in the emulator (`node tests/firestore-community-rules.test.js`, needs Java 11+ and
   firebase-tools) and `cd firebase/functions && node --test test/community.test.js`.
4. Later: a reviewer standard and `reviewers/{uid}` documents for people allowed to verify.
No app change is needed afterwards: the page detects that reads work and shows the live feed.
One more thing to decide before opening it: sharing settings are per device (`sl-sj-share`), not per account, so a
second device starts with sharing off (safe default, but surprising).

## 3. The triangle
- Searched: the checklist (T12 / OV6) and `docs/quality/sightings.md` section 1: the triangle was the browser's own
  `<summary>` disclosure marker ("▶ How sightings work", "▼ More details", Identification history, community panels),
  removed in v6.98 and replaced by a quiet chevron.
- Re-verified in the real page (`triprobe.js`): every visible element in Journal, Map, Favourites, Seen list,
  Community, Species Discovered, Add sighting (all `<details>` opened), a sighting's detail, and the main map with
  Sightings on, at 390 and 1366 - looking for summary markers, CSS border triangles, `clip-path` polygons and ▲▼▶◀
  glyphs in text or `::before/::after`. **Result: none found** (18 view x width combinations, all empty). No change made.

## 4. Changes

### 4a. Main map buttons stay in place (the jumping buttons)
- Problem: `#heat-caption` (the grey line "All 4,098 living species…" / "Brazil · 429 species…") came before
  `#globe-btns`. Measured with `mapjump.js` (button left/top before -> after):
  - desktop 1366: the first button started at x=480 (open), 553 (Brazil), 474 (Crotalus atrox) - it moved with the
    length of the line. After: x=38 every time.
  - phone 390: buttons below a 2-line caption; after: right under the search (y fixed), the line follows them.
  - full screen: the caption was the first child of the button row (`btnRow.insertBefore(cap, btnRow.firstChild)`),
    so a search pushed the buttons ~39 px down (on a phone onto the species panel). After: desktop buttons at top=130
    in all 4 steps (Brazil, See states, See cities, Hide states); phone buttons at 308 and clickable.
  - See states -> Hide states widened the button by 5 px and shifted the later buttons: fixed with one min-width.
- Change: the order in `#heat-panel` is search, buttons, caption (static HTML and the full-screen enter/leave code);
  in full screen the caption is appended after the buttons. `#mf-chips` (active filter chips) still follow the caption.
  Same idea as the lead's species-page fix (buttons first, explanation after).
- Before/after: `before|after-{phone,desk}-map-{a-open,b-brazil,c-atrox,d-atrox-states}.jpg`,
  `before|after-{phone,desk}-map-e-full-brazil-states.jpg`.

### 4b. Full-screen colour key
- Desktop: key moved left of the zoom column when it would cover it. Phone: hidden only while it would sit under the
  button row with the panel open. (`liftOverPanel`, a block after its loop.) Shots: `*-map-e-full-brazil-states.jpg`.

### 4c. Sightings layer note
- "No sightings here" / "No sightings of these snakes here" -> "No iNaturalist sightings here…" (3 strings in the
  main map's Sightings layer). Shots: `before|after-{phone,desk}-mainmap-sightings.jpg`.

### 4d. Community: Your public preview (community.js `myPreviewHTML`, used by `soonHTML`)
- Built from your own Public sightings with the upload's own function `sightingDoc` (species, country, region only
  without Extra-safe, month, status - never coordinates, town, notes, time), your nickname and avatar, and your public
  collection count. Cards are labelled "Preview · not shared yet" and the section says "Only you can see this preview -
  nothing has been uploaded." With no Public sightings it says so and how to make one Public.
- Checked in the shots: "Big Bend, Texas, United States" shows only "United States", "Sintra, Lisbon, Portugal" only
  "Portugal" (Extra-safe on), Jun 2025 / Sep 2024, "Unverified".
- Shots: `before|after-{phone,desk}-sj-community.jpg`, `…-sj-community-full.jpg`.

### 4e. Main map: the bar covered the "Drag to explore" hint
- With Sightings on (desktop), the "N of your sightings in view · Add a sighting here · Open in My Sightings" bar sat
  on top of the hint in the corner (found by the overlap check in the combination sweep). While the bar shows, the hint
  steps aside (`sj.css`, one `:has()` rule). Before: `before-desk-mainmap-sightings.jpg`; after:
  `after-desk-mainmap-sightings-hint.jpg`.

### 4f. Reusable shared-map helper (for the sessions / trips helper)
- `SL_SJ.mapShow(box, pts, onOpen)` (= the existing `worldMap`): lends the Map tab's map into `box`; `pts()` returns
  `[{ key, lat, lng, kind: "sl" | "inat" | "pick", name, status }]`, drawn as grouped pins; a tap calls `onOpen(list)`.
  Resolves to `{ release(), redraw(), centre(lat, lng, zoom), zoomTo(points) }` - call `release()` when the view closes.
- `SL_SJ.mapPopList(box, list)`: the Sightings map's small list popup (rows need `rec` for kind "sl" or `obs` for
  "inat"; for other kinds use your own `onOpen`).

## 5. Map review (combinations)
See the "Map combination sweep" lines in the test section. Items reviewed and left as they are (KEEP): toolbar
layout and colours, Filters sheet, Places, Near me, Bookmarks, layer menu (SnakeList map / satellite), 3D, Show
colours (area key with Close), markers and popups of the Sightings layer, country panel, states / cities / islands,
species distribution colours and their honest wording ("range records, not sightings", "not the same as absent").

## 6. Tests
Run one at a time on this branch (port 9202); machine load average 13-17 from other helpers. Failures were re-run on
an unchanged copy of v7.01 (`index.html` + `sightings/*` from 596ae63d0, everything else the same).

| test | this branch | v7.01 (unchanged) |
|---|---|---|
| sightings-v698 | 100 / 0 | 100 / 0 (v6.99 docs) |
| sightings-v679 | 91 / 0 | 91 / 0 (docs) |
| sightings-community | 88 / 0 | 88 / 0 (docs) |
| map-sightings | 65 / 0 | 65 / 0 (docs) |
| map-v668-toolbar | 45 / 0 | 45 / 0 (docs) |
| map-bookmarks | 88 / 0 | 88 / 0 (docs) |
| new-filters (PAGE=index.html) | 87 / 0 | 87 / 0 (docs) |
| ui-v699 | 45 / 0 | 45 / 0 (docs) |
| map-borders | 27 / 0 | - |
| map-g19-g21 | 70 / 0 | - |
| map-place-species | 11 / 0 | - |
| map-see-area | 76 / 0 | - |
| map-v678 | 52 / 0 | - |
| map-clusters | 35 / 4, re-run 37 / 2 | 35 / 4 - the same checks: "preview: the panel is docked at the side" and "1 / 2 photo counter" (both runs), "tiles that fail say so, with Retry" + "Retry loads them" (timing; passed on the re-run here) |
| map-h5-redesign | 47 / 1 | 47 / 1 - same: "four groups in order" (the test's list predates the Places button `gx-toggle`) |
| map-v679 | 47 / 3 | 47 / 3 - same: "the sighting card is wide and big", "phone sheet as before", "See the spot button" |
| map-3d-mode | crashed after 18 (timeout on `.sl3d-back`), re-run 63 / 1 ("phone: the map's + button zooms the 3D map") | 18 / 2 then crashed: "3D viewer couldn't be loaded", "click on a coloured place opens What it looks like" - software WebGL under load; flaky both ways |

After the last change (4e, the hint rule) sightings-v698 100/0, map-sightings 65/0 and ui-v699 45/0 were run again.

New probes (scratchpad, not committed as tests): `mapjump.js` (button positions while searching, at 1366/390/320),
`mapfull.js` (full screen), `triprobe.js` (triangle sweep), `combo.js` (layer combinations: Heatmap -> +Sightings ->
Habitats -> Brazil -> states -> Heatmap -> Sightings at 390 and 1366: no page errors, no sideways scroll, no overlap
between visible map controls after 4e).

## 7. Unfinished / honest notes
- Community Sightings stays "opens soon" until the rules + functions are deployed (section 2).
- The Map tab's Sightings layer (iNaturalist tiles, grade filters, "Most favourited sighting") and the My Sightings map
  (`sj.js` `inatLoad`, its own source/status/grade filters) are the same map but two separate iNaturalist fetches and
  filter sets. Merging them is a bigger change in two helpers' code; recommended, not done.
- No real-phone or real-GPU check (Playwright Chromium only, software rendering, a busy shared machine).
