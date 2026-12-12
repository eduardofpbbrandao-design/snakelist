# SnakeList independent audit (area `audit`, v7.05 round)

Base: v7.04 (71080a0f3), the build that is LIVE on snakelist.com - checked on 12 Dec 2026: `https://snakelist.com/` is byte-identical
to this branch's base `index.html` (7,561,787 bytes, `.sl-ver` v7.04, `version.json` 7.04, served gzipped at 1.64 MB, `max-age=600`).

Method: a product-designer / QA walk of every route of the built page (`index.html`, served from this worktree on :9226, gzip copy on
:19226) with Playwright/Chromium, at desktop 1366x900, tablet 768x1024, phone 390x844 (touch) and 320x700, light and dark.
For every state the script took a screenshot and measured: console errors / failed requests, horizontal overflow, controls that
overlap (bounding boxes), WCAG text contrast, tap targets under 40 px, button labels off-centre by 2.5 px or more, and click-to-paint
time for the main controls. The opening was recorded frame by frame (Chrome screencast) on desktop and on a throttled phone
(4x CPU, slow 4G 1.6 Mbit/s 150 ms), with and without scrolling, with long tasks, layout shifts and every fixed pop-up logged; one
desktop opening was traced (Chrome performance trace) to find which code runs during it. Scripts: scratchpad `audit705/`
(walk.js, inter.js, opening.js, trace.js, tracean.py, res.js).

**Honest limits.** (1) The machine was shared with other helpers and ran at a load average of 25-36 on 4 cores the whole time, so
absolute timings (load, TBT, click-to-paint) are inflated 2-5x compared with a real device - use them for *proportions* and for
*which code* is slow, not as real-device numbers; the v7.02 perf doc has calmer baselines. (2) No real phones/iPads, no GPU (3D frame
rate is meaningless here). (3) Signed-in Firebase flows (accounts, sync, community sharing, Advent sync) and payments were not tested -
outside sites were blocked or unreachable from this sandbox, so species-page Wikipedia/Wikidata calls fail here (CORS / proxy), which is
not a site bug. (4) Screenshots of a few states in the first desktop/phone pass came from one long-lived page and some follow-on states
did not open (marked "re-done" below; they were re-shot on a fresh page in `inter.js`). A green focus ring seen in two of those shots
came from my test pressing Escape (real keyboard focus) - with mouse/touch only there is no extra ring, so it is NOT reported.

Evidence: `docs/evidence/audit-v705/` (p = problem, o = opening, k = keep, fix = before/after of a fix I made).

---------------------------------------------------------------------------------------------------------------------------------

## (a) The 20 most important problems, ranked by impact

| # | Problem | Route / viewport | Evidence | Class | Root cause (where known) | Proposed fix | Effort |
|---|---|---|---|---|---|---|---|
| 1 | **On a phone every tab is buried.** Open Sightings, Map, Quiz or Camera and the first ~800 px are the same header: Install/Sign in, 6 icon buttons, logo, intro text, country links, Plus card, Christmas banner with countdown, 3 Christmas chips and then an 8-button tab grid - the content of the tab starts below the first screen (Sightings, Map: nothing of the tab visible at 390x844). The phone also has a bottom bar (Checklist/Map/Sightings/Quiz/More), so there are **two navigations** for the same tabs. | app, every tab, 390 + 320 | p02-phone-tabs-header-duplicate-nav.jpg | REDESIGN (simplify) | the desktop header + tab row is reused on phone and the bottom bar was added on top of it | on phone: show the full header only on the Checklist home; on other tabs show a slim title bar; drop the top tab grid when the bottom bar is present (bottom bar + More is enough) | M |
| 2 | **Desktop first screen has no snakes.** On `?tab=guide` the first card starts at y=757 of 900: header, Plus promo card, Christmas banner, 3 Christmas chips, tab row, achievements row, search, 7 filter buttons. A new visitor sees promotions before the product. | checklist, 1366 | p01-desktop-first-screen-no-content.jpg | SIMPLIFY | everything is stacked above the grid; Plus card and event banner both take full rows | merge the Christmas banner + 3 chips into one slim event strip; move the Plus card into the header chip it already has (SnakeList Plus SOON) or show it once; target: first row of cards above the fold at 900 px | M |
| 3 | **The opening freezes because the whole app is parsed and run during it.** Desktop trace (loaded machine): during the opening the main thread runs the hero script 1.8 s, the "light cards" pass 2.3 s (in the middle of the logo glide), the checklist script 4.1 s, and at the end `__introUnhide` 1.26 s (822 ms style + 430 ms layout = the "whole page refresh" when the opening ends). Throttled phone: long tasks of 8.2 s during and 13.2-13.6 s right after the opening; the first scroll from the photo into the list answered after ~16 s (heroAt 45.7 s). Screencast frames drop to ~1 per second while these run, the snow stops, the glide stretches from ~1.5 s to 4.5-5.4 s. | opening, all | o01-desktop-opening-strip.jpg, o02-phone-opening-strip-before.jpg, o03-phone-opening-with-scroll.jpg | REBUILD (loading architecture) | index.html: script L14920 ("light cards", 25 KB, 2.3 s), L16172-21112 (checklist, 467 KB, 4.1 s), L9561 (hero, 37 KB, 1.8 s incl. 0.7 s layout), `window.__introUnhide` in L9063-9523 (un-hides `.sl-root` in one go); plus 2.9 MB of card markup parsed in 0.25-0.55 s slices between them | see section (d): defer the light-card pass and checklist wiring until `sl-intro-done` + idle, in chunks (`requestIdleCallback` / `scheduler.yield`); un-hide the app root while the opening still covers it (in slices) instead of at the end | L-M |
| 4 | **"Poor connection" pill on top of the opening** (wall of photos and the photo screen) on slow phones - one of the pop-ups Eduardo said must never interrupt the opening. | opening, phone slow 4G | fix1-slowconn-opening-before-after.jpg | POLISH -> **FIXED** (see f) | `#sl-slowconn-js` (top of snakelist-synced.html) was timed only by load state, not by the opening | waits until the opening has finished; CSS keeps it hidden from the very frame the wall starts | done |
| 5 | **Species numbers disagree and fossils are counted as "species in the world".** App: "All 4,273 snake species", "Snakes seen 0 of 4,273", about-snakelist: "4,273 snake species in the world"; About Snakes: "4,252 living snake species (Reptile Database, Oct 2026)"; Map: "4,098 living species"; build log of About Snakes: 4,106 living; Install mock-up phone: 4,243; Colubrid filter chip 2,070 vs Colubridae page "2,115 living species ... plus 44 fossil". The 4,273 includes ~170 fossil/extinct species (174 fossil illustrations per photo-credits) that nobody can "see", so the life-list denominator is wrong. | app header, checklist, about pages, family pages | p14-species-counts-inconsistent.jpg, p05 | REDESIGN (data honesty) | each page computes its own count from different subsets (all cards / living / RDB headline / old screenshot) | one source of truth (living species count + separate fossil count, with the taxonomy date); "Snakes seen 0 of 4,098 living species"; fossils as an opt-in filter "Include fossils" | S-M |
| 6 | **Unfinished placeholders are released.** Sightings > Community Sightings and Sightings > Species Discovered are whole tabs that only say "Community sharing opens soon" (and Community first shows a spinner "Loading community sightings..."). | sightings, all | p04-sightings-species-discovered-placeholder.jpg, p04b-community-sightings-placeholder.jpg | REMOVE (hide until the server is on) | sharing server not switched on | hide the two sub-tabs (keep the code) until real data exists - Eduardo: "DO NOT RELEASE UNFINISHED PLACEHOLDERS" | S |
| 7 | **The filter button you click disappears and the others slide under the cursor.** Clicking "Snake family" removes that button from the row (it becomes the panel title below) and "Location" moves under the mouse; clicking "Characteristics" puts "Other filters" under the mouse. A second click opens the wrong filter. | checklist filters, desktop | p03-filter-chip-vanishes-and-family-chips-unreadable.jpg, p03c-characteristics-chip-moves.jpg | POLISH (filters helper owns this) | open filter's button is removed from the flex row | keep the clicked button in place, shown as selected (fill/border, no checkmark) | S |
| 8 | **Family "Type" chips are unreadable and heavy.** White text and counts over busy snake photos ("Colubrid 2,070", "Elapid 526", "Other 1,296" barely legible); each 30 px chip downloads a 600x666 JPEG of up to 171 KB (`data/ui/*.jpg`, the opening's wall tiles). | filters > Snake family | p03b-family-chips-zoom.jpg | REDESIGN (filters helper) | `--tp-*` CSS variables point the chips at the wall photos | solid colour chips (the filters helper's colour system) or a 32 px round photo beside dark text; never text on photo | S |
| 9 | **Too many overlapping collections and per-card actions.** Each card has Want to see (star badge), Favourite (heart), Follow (bell), Mark Seen, See more info and 3D - six actions; Sightings also has "Favourites" and "Seen list" sub-tabs besides the Want to see and Following tabs. Want-to-see vs Favourite vs Following is hard to explain to a new user. | checklist cards, sightings | p05-fossil-illustrations-and-floating-buttons-over-cards.jpg, s1 (scratch) | SIMPLIFY | features added one by one | 3 lists: Seen, Want to see (with an optional "favourite" star inside it), Following (news); move 3D into the photo viewer/species page; one "My lists" hub | M |
| 10 | **Fossils lead the default list with a repeated generic drawing.** The first card of "Default (Picked for you)" on desktop was a fossil (same skeleton illustration also used for Zilantophis, Michauxophis, Messelophis, Python europaeus... in the same screen). For a life-list app this is a weak first impression. | checklist, desktop + phone | p05-..., photo-viewer.jpg (scratch) | POLISH | "Picked for you" does not exclude fossils | exclude fossils from "Picked for you" unless the user chose them; give fossils a distinct small card style | S |
| 11 | **Search suggestions float away from the search box.** After typing, the suggestion panel stays fixed while the page scrolls, covering cards; on phone it is only ~250 px wide over the cards. | checklist search, desktop + phone | p06-search-suggestions-detached.jpg, p06b-phone-search-suggestions-half-width.jpg | POLISH | panel positioned independently of the input | close the panel on scroll (or anchor it under the input), full input width on phone | S |
| 12 | **Floating buttons cover card controls.** The corner "Bookmarks" pill sits on the top-right card's heart / Want to see, the back-to-top button on a middle card's heart (desktop), and over "Sort by" on phone. | checklist scroll, all | p05-..., p06b | POLISH | fixed buttons with no reserved space | give the grid a right/bottom safe area or move Bookmarks into the toolbar; back-to-top bottom-right | S |
| 13 | **Unasked pop-ups while using SnakeList.** "Have an idea? Send it to the developer" tip appears over the Plus card while on Quiz/Camera; the install nudge "Enjoying SnakeList?" appeared at the same time as the idea tip (two at once); "New to the map? A 1-minute guide" and "How the camera works" toasts on first visit to those tabs; achievement toasts ("Seasonal achievement unlocked: Welcome Home") cover the phone bottom bar; two achievement toasts stack after the first Mark Seen. | app, all | p07-have-an-idea-tip-over-plus-card.jpg, p08-two-prompts-at-once.jpg, p17-phone-achievement-toast-over-bottom-nav.jpg | SIMPLIFY | each module has its own nudge; the shared gate lets the "soft" ones (idea tip, install nudge) through together | one nudge per visit at most; the idea tip only from the Report button; toasts above the bottom bar on phone | S |
| 14 | **Key facts mislabel what they measure (scientific wording).** "Exotic: Yes (not native to North America)" on every non-American snake; "Rare (no confirmed records on iNaturalist)" / "Common - recorded in 213 places on iNaturalist" calls observation counts rarity; "Popular: No (Uncommon)" means "less well known". King Cobra = "Exotic", Aceh Wolf Snake = "Rare" only because few iNat photos exist. | species pages (all 4,273) + card tags | p15-sparse-species-page.jpg, k02 | REDESIGN (wording) | build_species.py FLAG "x" (`"North America" not in continents`) and rarity_txt() | rename to what it is: "Outside North America", "iNaturalist records: 213 places", "Well known: yes/no"; never "Rare/Common" without an IUCN/abundance source | S |
| 15 | **Range detail can mislead for small-range species.** Aceh Wolf Snake (Lycodon sidiki, Aceh) lists "Cities in its range": Banda Aceh ... Bandar Lampung, Batam (Batam is not on Sumatra) and "5 of 11 habitat kinds" from the whole island; Grass Snake (Natrix natrix) shows "Status: Not evaluated in our data" although it has an IUCN assessment (to verify against the IUCN Red List before changing). Country shading paints all of Russia green for the Grass Snake. | species pages | p15-sparse-species-page.jpg, sp-grass-snake (scratch) | POLISH (data) | city list is province/island-level; IUCN data gaps after the 2017 Natrix split | hide "cities in range" when the range is 1 province or island; show "range known only from ..." text; re-run the IUCN join for split taxa | S-M |
| 16 | **Tutorial welcome: the logo runs into the photo credit**, and the credit is cut off ("... iNaturalist · CC"). | Tutorials & help (?) > Welcome, desktop | p09-welcome-logo-overlaps-photo-credit.jpg, fix2-tour-credit-before-after.jpg | POLISH -> **FIXED** (see f, 244f8f530) | logo and credit both bottom-left of the photo | credit moved to the photo's top-right corner | done |
| 17 | **Settings repeat themselves.** "Tutorials & help / Feature guides / What's new" is printed at the bottom of every tab (Language, Account, Accessibility, Notifications, About); the Notifications tab has no notification setting (an info card squeezed to a 1-word-per-line column); the tab bar is cut off on phone ("Acces...") with no hint it scrolls. Display tab carries a large Plus cursor promotion. | Settings, all tabs | p10-settings-notifications-cramped.jpg, p11-settings-tutorials-repeated-in-every-tab.jpg, p18-phone-settings-tabs-cut-off.jpg | SIMPLIFY | shared footer appended to each panel | Tutorials only in About & Help; merge Notifications into Display ("Sound & updates"); scroll hint / 2-row tabs on phone | S |
| 18 | **Missing / duplicate standalone pages.** No custom 404: a mistyped link on snakelist.com shows GitHub's grey "Page not found" (checked live). `support/` and `donate/` are the same page. Developer pages `logo-lab.html`, `tick-sizer.html`, `snake-sizer.html` are public (noindex, but reachable). `support/thanks/` says "No payment to show" (fine while Stripe is off). | site | p16-standalone-pages.jpg, 404 (scratch) | REBUILD (404) / REMOVE (dups) | no 404.html at the root | add `404.html` in the site style with search + "Open SnakeList"; redirect donate/ to support/; move dev pages under tools/ | S |
| 19 | **Advent calendar discourages new visitors:** a first-time visitor on 12 Dec sees 10 doors stamped "Missed" and "11 missed days". | Christmas > Advent | p12-advent-missed-doors-new-visitor.jpg | POLISH | missed = every past day without a claim, even before the first visit | count missed days only from the first visit; show past doors as "Closed" without the red stamp | S |
| 20 | **Heavy page = slow everything.** 7.56 MB HTML (1.6 MB gzip): 2.96 MB of markup for 4,273 cards (only 60 shown), 2.71 MB inline JS + 1.05 MB inline JSON (photo-index 346 KB, habitat 213 KB, card-parts 165 KB, fame 112 KB, traits 109 KB, rarity 74 KB) all parsed at start; a returning desktop visit downloads 98 images / 3.96 MB (incl. opening wall tiles it never shows) and 106 requests / 5.8 MB; search input-to-paint 3.4 s and back-to-checklist 2.6 s (loaded machine); JS heap 13.5 MB -> 40.8 MB after Map -> 80.8 MB after one 3D model; 10 documents and 978 JS listeners alive after load. Species pages query Wikidata SPARQL + Wikipedia live on every view. | all | section (d) | REBUILD (loading) | single-file app | section (d) top 5 | M-L |

Also noticed (lower impact, not in the 20): Plus page "Available now ... will be part of Plus from the day it opens" reads as if free
features will become paid (p20); "Following" empty state is one line of small text while "Want to see" has an illustrated empty state
(p19, p19b); 3D viewer shows "Loading the 3D model..." over an already visible model for a few seconds (p13); the About Creator page
shows the full name, age (11), country, a herping road and a photo of a child - a privacy/safety decision for Eduardo and his parents,
not a design bug; the page uses Google Analytics/AdSense (privacy page explains it) - with a child creator and many child visitors,
worth a parental/legal look. Card titles that wrap to 2 lines make tag rows misalign across a row (cosmetic).

No horizontal overflow was found on any route at 1366, 768 and 390 (light, full walk) or at 320 (light) and 1366/390 (dark) on the
18-route subset (hero, checklist, header, family filter, sightings, map, quiz, achievements, settings, Plus, Advent door, camera,
King Cobra, Aceh wolf snake, Mexico, About Snakes, Install, About SnakeList). No JavaScript page errors on any route; the only
console errors are blocked outside requests (Wikidata/Wikipedia/Google) from this sandbox and the local 404 probe.

Extra viewport notes (not in the top 20): at 768 the floating Bookmarks pill sits on top of "Sort by" and the Christmas banner
title is cut to "SnakeList Christma..."; on the King Cobra page at 768 the photo and the info card do not line up (empty space
beside the photo). At 320 the Bookmarks pill covers "showing 60" next to the species count and the Sort select text is cut
("Default (Picked for you)"), and the back-to-top arrow sits on the next card's photo. Dark theme: same layout as light, no new
overlaps; the country page's jump box (`#cy-jq`, "Go to another country or territory") shows as an empty unlabeled box in
both themes - it has an aria-label but no visible placeholder (fix in `build_species.py`: add a placeholder).

---------------------------------------------------------------------------------------------------------------------------------

## (b) Component classification per route

KEEP = good, leave it. POLISH = small fixes. REDESIGN = rethink the look/flow. SIMPLIFY = fewer things. REMOVE = take out/hide.
REBUILD = new implementation.

### App - header and shell
| Component | Class | One line |
|---|---|---|
| Logo + Christmas hat/stocking | KEEP | distinctive, well drawn; (logo swaps from tick to stocking after load - tiny pop, o04) |
| Header actions row (Install, Plus SOON, Sign in, 6 icons) | SIMPLIFY | 9 controls; Report/Share/Full screen/Music could live in Settings or a "More" menu; 36 px icons below 40 px on touch |
| Intro text + country link row | POLISH | useful SEO/browse links, but a wall of small links; on phone it scrolls sideways with a fade |
| Plus promo card | SIMPLIFY | duplicate of the Plus SOON chip; takes a whole column/row (problem 2) |
| Christmas banner + countdown + 3 chips + Cabin tab | SIMPLIFY | 5 entry points to one event (banner arrow, Door chip, Tasks chip, Cabin chip, Cabin tab) |
| Tab row (desktop) | KEEP | clear icons + counts, centred labels (checked at 3x zoom) |
| Tab grid (phone) | REMOVE | duplicates the bottom bar (problem 1) |
| Bottom bar (phone) | KEEP | right pattern; make it the only phone navigation |
| Floating Bookmarks / back-to-top | POLISH | overlap cards (problem 12) |
| What's new sheet (version label) | KEEP | good: no automatic pop-up any more, film + list |

### Species Checklist
| Component | Class | One line |
|---|---|---|
| Search box | KEEP | fast suggestions with common + scientific names |
| Search suggestion panel | POLISH | detaches on scroll, half width on phone (11) |
| Empty search result | KEEP | clear "0 species" + illustration |
| Filter buttons row | POLISH | clicked button vanishes / chips move (7) - filters helper |
| Snake family "Type" photo chips | REDESIGN | unreadable, heavy (8) - filters helper |
| Location / Habitats / Characteristics / Conservation panels | KEEP (content) | rich and searchable; colours by filters helper |
| Sort menu | KEEP | |
| Card | POLISH | good photos and hierarchy; too many actions (9), fossil cards first (10), uneven title wrap |
| Mark Seen -> Description/photo fields | KEEP | nice progressive disclosure (card grows) |
| Photo viewer | KEEP | big photo, zoom, credit, See more info / Explore in 3D / Compare - k01 |
| "See more info" -> species page | KEEP | full page with history back works |
| Show 60 more / infinite list | POLISH | the footer is never reachable on the checklist |

### Sightings
| Component | Class | One line |
|---|---|---|
| My Sightings > Journal + empty state + Add sighting | KEEP | clear, private by default |
| Journal / Map / Favourites / Seen list sub-tabs | SIMPLIFY | Favourites and Seen list duplicate the Want to see tab and the checklist's Seen filter |
| Community Sightings | REMOVE (hide) | placeholder (6) |
| Species Discovered | REMOVE (hide) | placeholder (6) |

### Want to see / Following
| Component | Class | One line |
|---|---|---|
| Want to see tab + illustrated empty state | KEEP | |
| Following tab empty state | POLISH | plain one-liner, inconsistent with Want to see (p19) |
| Favourite heart vs Want to see star vs Follow bell | SIMPLIFY | (9) |

### Map
| Component | Class | One line |
|---|---|---|
| Map toolbar above the map | KEEP | v7.04 work, clear |
| Map in first screen | POLISH | desktop: map starts ~y 600; phone: below the fold (1, 2) |
| "New to the map?" guide toast | SIMPLIFY | one of several first-visit toasts (13) |
| Memory after opening the map | POLISH | heap 13.5 -> 40.8 MB (20) |

### Quiz
| Component | Class | One line |
|---|---|---|
| Difficulty cards (Easy/Medium/Hard/Impossible) | KEEP | handsome, clear |
| Photo modes (Snake ID Challenge, Venomous or harmless) | POLISH | the most engaging modes are below the fold under "More ways to play" - give them equal billing |
| Question screen with map | KEEP | |

### Camera
| Component | Class | One line |
|---|---|---|
| Camera ID steps | KEEP | honest privacy text |
| "How the camera works" toast | SIMPLIFY | (13) |

### Christmas Cabin / Advent / Tasks
| Component | Class | One line |
|---|---|---|
| Cabin scene | KEEP | charming; owned by the cabin helper |
| Advent calendar | POLISH | "Missed" stamps for new visitors (19) |
| Christmas tasks | KEEP | (opened via banner in fresh page) |

### Achievements
| Component | Class | One line |
|---|---|---|
| Trophy header, showcase, filters | KEEP | polished |
| Achievement toasts | POLISH | stack / cover the phone bottom bar (13) |

### Settings
| Component | Class | One line |
|---|---|---|
| Display (theme, brightness, full screen) | KEEP | |
| Cursor studio inside Display | SIMPLIFY | big Plus promotion inside settings |
| Language & Region | KEEP | |
| Account | KEEP (not tested signed in) | |
| Accessibility (text size, reduce motion) | KEEP | |
| Notifications | SIMPLIFY | no notification settings; cramped card (17) |
| About & Help | KEEP | |
| Tutorials block repeated in every tab | REMOVE | (17) |

### Sheets and dialogs
| Component | Class | One line |
|---|---|---|
| Sign in | not tested signed in | Google sign-in needs outside sites |
| Report / idea | KEEP | clear, with categories |
| Share | POLISH | TikTok/Instagram tiles cannot share a link from the web (they open the app / copy) - label them "Copy for TikTok" or drop |
| Install sheet | KEEP | |
| Bookmarks sheet | KEEP | |
| Tutorials welcome | POLISH | logo vs credit (16) |
| SnakeList Plus page | POLISH | "Available now" wording (p20) |
| 3D viewer | KEEP (content) / POLISH | many controls in one row; loading text lingers (p13) |

### Standalone pages
| Page | Class | One line |
|---|---|---|
| Species pages, rich (Grass Snake, Adder, Smooth Snake, King Cobra, Black Mamba, Ball Python, Green Anaconda) | KEEP | best part of the site: sourced facts, references, on-this-page menu, actions |
| Species pages, sparse (Aceh Wolf Snake, Abor Hills Kukri) | POLISH | honest "not documented yet", but key-fact labels (14) and city list (15) |
| Fossil pages (Najash) | KEEP | clear "known only from fossils" |
| All species index | KEEP | family chips + country list; small 10.8 px counts at 4.22:1 contrast |
| Country page (Mexico) | KEEP | good counts with definitions; many "No photo yet" tiles; an unlabeled empty box top right (country search) |
| Family page (Colubridae) | KEEP | |
| About Snakes | KEEP | strong editorial design |
| About SnakeList | KEEP | |
| About creator | KEEP (design) | privacy note above |
| Install page | POLISH | phone mock-up says "4,243 species" (old screenshot) |
| Support / Donate | SIMPLIFY | identical pages |
| Thanks | KEEP | |
| Christmas page | KEEP | |
| Privacy / Photo credits | KEEP | |
| 404 | REBUILD | GitHub default (18) |

---------------------------------------------------------------------------------------------------------------------------------

## (c) The opening ("glitchy cinematic opening")

Recordings (first visit, empty storage): `o01` desktop 1366 no scroll, `o02` phone 390 4x CPU + slow 4G no scroll, `o03` the same phone
with wheel scrolls at 2.5/3.5/4.5/6 s, `o04` desktop the moment after the opening (scroll into the list). Raw frames + metadata in
scratchpad `audit705/op-*`.

What happens (phone, no scroll, before the fix): 0-20 s dark green "Loading SnakeList..." with snow and Skip; at ~11.7 s the
"Poor connection" pill appears at the top and stays; 20.4 s the wall of photos starts, 22.9 s hand-over, 25.8 s the logo lands,
27.8 s done; the pill is still on the photo at 40 s.

| Symptom asked about | Found? | Evidence / numbers | Root cause |
|---|---|---|---|
| White flashes | No | per-frame luminance: no frame brighter than the one before by more than noise after the first paint (only the pre-navigation blank frame) | - |
| Layout shifts | Negligible during the opening | CLS 0.006 desktop, 0.000-0.003 phone; after the opening `hdr-actions` and `guide-controls/grid/banner/tabs` shift (0.001-0.003) as header buttons and the Bookmarks chip pop in (o04) | header buttons inserted by later scripts after the list shows |
| Long tasks / animation interruption | **Yes - the main problem** | desktop (loaded machine): 1.8 s, 2.3 s, 4.1 s, 1.26 s tasks during/at the end of the opening; frames every 0.7-1.4 s between 6.6 and 13 s (frozen snow); glide stretched to 3-5.4 s (handover->landed). Phone: 8.2 s task in the loading phase, 13.2-13.6 s task right after the opening | see problem 3: inline scripts L9561, L14920, L16172 and `__introUnhide` run while the opening plays; card markup parsed in 250-550 ms slices |
| Sudden refresh at the end | Yes (cost, not a visible flash) | `__introUnhide` 1,258 ms: 822 ms style recalc + 430 ms layout of the whole app at once | the whole `.sl-root` is hidden during the opening and revealed in one step |
| Scroll-related lag | Yes | phone: wheel scrolls during the opening correctly speed it up and never pass the photo (by design), but the next scroll from the photo into the list waited ~16 s behind the 13.6 s task | as above |
| Loading delays / image-loading delays | Yes | with scroll on phone the logo sits alone on empty green for ~4-5 s (wall skipped, opening photo not decoded yet), then the photo fades in through a blurred stage; desktop: an empty green frame between the film clip and the wall (10.6 s) and the wall is on screen for under 1 s | the hand-over waits for the photo decode; the wall/clip are ~1.3 MB of `data/ui` tiles + clip |
| Component remounting / lost state | Not seen | the hero photo, logo and Skip stay one element through the opening; header buttons appear late (above) | - |
| Pop-ups during the opening | **Yes - 1** (Poor connection pill); none of achievements, Christmas welcome, What's new, video preview, toasts appeared | MutationObserver log of every fixed element + frames | `#sl-slowconn-js` - **fixed** |
| Unnecessary rendering | Yes | the snow canvas (`christmas/xmas.js:1021 frame`) and countdown tick (`events/countdown.js:667`) run during the opening (small: 6-86 ms per task); the opening wall tiles are downloaded even for visitors who get no wall | |

Fix made: problem 4 (see f). Not fixed here (too large for an audit helper, needs the opening owner): moving the app's start-up work
out of the opening (proposal P15 and section d).

---------------------------------------------------------------------------------------------------------------------------------

## (d) Performance

Numbers measured on the shared machine at load average 25-36 (see limits). `tools/perf/measure.js` (3 runs, gzip server):

| profile | FCP | LCP | usable | TBT | bytes | requests |
|---|---|---|---|---|---|---|
| phone, slow 4G, 4x CPU, returning visitor | 4.8 s | 11.7 s | not reached in 240 s (machine overloaded) | 229 s (!) | 4.53 MB | 76 |
| desktop, returning visitor | 1.6 s | 5.6 s | 32.5 s | 25.9 s | 5.81 MB | 106 |

For calmer reference, v7.02's doc measured desktop usable 1.7 s, phone 7.6 s, iPad 9.4 s on the same code paths. The proportions
below come from the trace (CPU time), which load does not reorder.

Page composition (index.html, 7,561,787 bytes; 1.60 MB gzip -9 / 1.64 MB as served):

| part | bytes | note |
|---|---|---|
| `#grid` card markup (4,273 cards, 60 shown) | 2,964,472 | parsed into DOM at start, then thinned by the "light cards" pass |
| inline JS (127 script blocks) | 2,705,037 | largest: checklist core 479 KB, world map / ISO + borders 472 KB, map layers + heatmap 239 KB, What's new + consent + picked-for-you 175 KB, settings/share 93 KB, sign-in 76 KB, near-me 69 KB, tour 61 KB, Plus 56 KB, 3D map 41+25 KB, camera 31 KB |
| inline JSON | 1,051,060 | photo-index 346 KB, habitat-data 213 KB, sl-card-parts 165 KB, fame 112 KB, traits 109 KB, rarity 74 KB |
| CSS (80 style blocks) | 732,431 | |

Runtime (desktop, returning visitor, gzip server): 98 images / 3.96 MB, 13 scripts / 348 KB, 3 fonts; JS heap 13.5 MB after load,
40.8 MB after opening the Map, 80.8 MB after one 3D model; 24,438 DOM nodes, 10 documents, 978 JS listeners. Click-to-paint (loaded
machine): Map tab 680 ms, back to Checklist 2,577 ms, Sightings 383 ms, Quiz 590 ms, Settings 806 ms, search input 3,353 ms.

Top 5 bottlenecks and concrete fixes:

1. **Start-up script work while the opening plays** (problem 3). In the trace the long tasks before "usable" are 13.1 s ParseHTML,
   10.5 s script evaluation, 3.1 s function calls, 2.9 s style, 1.5 s layout. Fix: wrap L14920 (light cards) and the non-essential
   parts of L16172 (counts, chip totals, picked-for-you) in a chunked idle queue started at `sl-intro-done`; reveal `.sl-root` in
   slices while the opening still covers it. Expected: the 2.3 s + 4.1 s + 1.3 s tasks become many < 50 ms tasks; opening at 60 fps.
2. **4,273 cards of markup in the HTML** (3.0 MB). Fix: ship the cards as compact JSON (the data is already partly in
   `sl-card-parts`) and render 60 at a time; keep a `<noscript>`/static species index for SEO (species pages already exist).
   Expected: HTML -40 %, DOM nodes at load -80 %, the checklist's DOM-mutation sync (`artifact-sync`) only touches rendered cards.
3. **Map, 3D map, Camera, Plus, tour, sign-in code inline** (~1.1 MB JS + 472 KB world map). Fix: move each to its own `.js` file
   (like `christmas/xmas.js`, `features/vs.js` already are) loaded on first use; the service worker caches them. Expected: -1.1 MB
   parse on every load, -40 % script evaluation.
4. **Inline JSON parsed at start** (1.05 MB: photo-index, habitat, fame, traits, rarity). Fix: separate cached `.json` files fetched
   after first paint; only the 60 visible cards need photo data. Expected: ~0.3-0.6 s less main-thread on a phone.
5. **Images**: 3.96 MB on a returning desktop load including the opening wall tiles (`data/ui/*.jpg`, 600x666, up to 171 KB) that
   are not shown when there is no wall, and as backgrounds of 30 px filter chips; card thumbnails 540x360 WebP median 41 KB (p90 73 KB,
   max 116 KB). Fix: load wall tiles only when the wall will play; 64 px thumbnails for chips; re-encode card thumbs at q~60-70
   (~20-25 KB) with `srcset` for 1x screens. Expected: -1.5 to -2 MB per visit.

Also: species pages call Wikidata SPARQL and the Wikipedia API from the visitor's browser on every view (`species/wd.js`, describer
biographies; Wikipedia summaries on sparse pages) - slow, fails offline/with blockers, and sends every visit to third parties. Fix:
fetch at build time into `data/` (tools/wikidata_fame.py already does this kind of job).

---------------------------------------------------------------------------------------------------------------------------------

## (e) 20 improvement proposals (after inspecting the real site)

Format: problem it solves · where · does it exist already · how it improves · complexity · clutter risk. **Top 5 low-risk: P1, P2, P3,
P4, P5.**

**P1 (top 5) One honest species count.** Solves: 4,273 vs 4,252 vs 4,098 vs 4,106 vs 4,243 (problem 5). Where: build step writes
`data/counts.json` (living, fossil, recently extinct, taxonomy source + date); app header, about pages, family/country pages, install
mock-up read it. Exists: each page counts by itself. Improves: trust; the life-list denominator becomes "of 4,098 living species".
Complexity: low. Clutter: none (replaces text).

**P2 (top 5) "Taxonomy last reviewed" line on species pages.** Solves: users cannot tell how current a page is (e.g. King Cobra
split 2024 is mentioned, other splits may not be). Where: under References on every species page: "Taxonomy checked against the
Reptile Database, <release date>; page facts last reviewed <date>". Exists: no (sitemap dates exist in data/sitemap-dates.json).
Improves: scientific credibility, makes stale pages findable. Complexity: low (build_species.py). Clutter: one small line.

**P3 (top 5) Recently viewed species.** Solves: after "See more info" and back, or after a search, there is no way to return to
the snakes you just looked at. Where: a slim row above the checklist results ("Recently viewed: 6 snakes") and on species pages under
the actions. Exists: no (Bookmarks save searches, not species). Improves: browsing flow, esp. on phone. Complexity: low
(localStorage list of ids, cards already exist). Clutter: low if hidden when empty and capped at one row.

**P4 (top 5) Custom 404 page.** Solves: mistyped/old links land on GitHub's grey page. Where: `404.html` at the root, in the site
style: search box, "Open SnakeList", popular species, link to all species. Exists: no. Improves: no dead ends, keeps visitors.
Complexity: low (static page, build-site.py copies it). Clutter: none.

**P5 (top 5) Clear key-fact labels.** Solves: "Exotic", "Rare", "Uncommon" mean something else than a biologist reads (problem 14).
Where: build_species.py key facts + card tags. Exists: the data exists; only the words are wrong. Improves: correctness.
Complexity: low. Clutter: none.

**P6 Phone shell: one navigation.** Solves: problem 1. Where: phone layout - bottom bar only; full header only on Checklist home;
other tabs get a 56 px title bar. Exists: bottom bar exists. Improves: content on the first screen of every tab. Complexity: medium
(CSS + tab switching). Clutter: removes clutter.

**P7 One event strip.** Solves: 5 entry points to Christmas (problem 2). Where: replace banner + 3 chips with one slim strip
"Christmas 2026 · Door 12 ready · 12 tasks · Cabin" that expands on tap; drop the Cabin tab outside the event page. Exists: banner
already collapses to a slim bar on the Map tab - reuse that look everywhere. Complexity: low-medium. Clutter: removes.

**P8 Simplified collections: Seen / Want to see / Following.** Solves: problem 9. Where: cards (3 actions: Seen, Want to see,
Follow), Sightings sub-tabs (Journal, Map), "My lists" filter. Favourite becomes a star inside Want to see. Exists: all pieces exist,
overlapping. Improves: explainable in one sentence. Complexity: medium (data migration: keep the old keys, never lose favourites).
Clutter: removes.

**P9 Field ID notes ("How to tell it apart").** Solves: species pages say "Similar species: not yet documented" for most snakes,
and the quiz/camera can't explain mistakes. Where: species page "Similar species" section + quiz answer screen: 2-4 sourced
distinguishing marks vs the most common look-alikes (the look-alike data already used by Snake vs Snake). Exists: partly (look-alikes
in compare, 7 mentions). Improves: real identification value. Complexity: medium (needs sourced text per pair, start with top 200
species). Clutter: low.

**P10 Regional field guides.** Solves: country pages are lists; a visitor planning a trip wants a printable guide. Where: country
page button "Field guide (PDF/print)": venomous first, photo, ID marks, size, habitat, emergency note. Exists: country pages + print
CSS do not exist. Improves: useful offline in the field; shareable. Complexity: medium (print stylesheet first, PDF later). Clutter:
one button.

**P11 Reference photo gallery per species.** Solves: one photo cannot show juvenile vs adult, colour morphs, regional forms (King
Cobra text describes 4 colour forms with one photo). Where: species page photo -> swipe gallery of up to 6 licensed photos with
captions "juvenile", "Western Ghats form". Exists: photo viewer for one photo; `SL_EXTRA_PHOTOS` exists for some. Improves: ID and
"weak photographs" problem. Complexity: medium (licence pipeline exists). Clutter: low.

**P12 Snake safety card for your country.** Solves: visitors' most common real question: "which snakes here are dangerous, and what do
I do if bitten?". Where: country pages + Near me: dangerously venomous species of that country (already counted on country pages:
"90 dangerously venomous" for Mexico) + first-aid basics from a cited source (WHO snakebite fact sheet) + local emergency number.
Exists: counts exist; first-aid text does not. Improves: genuine safety value. Complexity: medium (must be sourced and reviewed - do
not invent). Clutter: one section.

**P13 Hide placeholders until they work.** Solves: problem 6. Where: Sightings sub-tabs. Exists: the code. Improves: no empty promises.
Complexity: low. Clutter: removes. (Not done here: a product decision on a feature another helper may own.)

**P14 Build-time Wikidata/Wikipedia.** Solves: live third-party calls on every species view (section d). Where: tools/ + data/.
Exists: tools/wikidata_fame.py pattern. Improves: speed, offline, privacy. Complexity: low-medium. Clutter: none.

**P15 Start-up after the opening.** Solves: problem 3. Where: snakelist-synced.html start-up scripts. Exists: `SL_WHEN_DRAWN`,
`sl-intro-done` hooks exist. Improves: smooth opening, responsive first scroll. Complexity: medium-high. Clutter: none.

**P16 Data completeness meter + "help improve this page".** Solves: sparse pages look unfinished without telling the user what is
missing. Where: species page header: "This page: photo ✓ size – diet – habitat –" with a "Send a source" link to Report. Exists:
honest "not documented" text in several places. Improves: turns gaps into contributions. Complexity: low. Clutter: one line.
(no checkmark glyph inside buttons - text only)

**P17 Learn hub in the navigation.** Solves: About Snakes, Habitat Explorer, Interactive Anatomy, Snake vs Snake, quizzes are spread
over links in the intro text, species pages and Settings guides; new visitors miss them. Where: one "Learn" entry (bottom bar More
on phone, a header link on desktop) opening a page of cards. Exists: the pages exist; no hub. Improves: educational navigation.
Complexity: low. Clutter: replaces several scattered links.

**P18 Offline country pack.** Solves: field use without signal (iPad/phone on trips). Where: country page "Save for offline" -> the
service worker caches that country's species pages + thumbnails. Exists: SW + offline notice exist. Improves: real field tool.
Complexity: high. Clutter: one button.

**P19 Fossils as their own collection.** Solves: problem 10 and the counting problem. Where: "Fossil snakes" filter + a Prehistoric
snakes page (fossil pages exist). Exists: fossil pages and illustrations. Improves: keeps the fun content without polluting the life
list. Complexity: low-medium. Clutter: removes fossils from the default list.

**P20 First-visit quiet mode.** Solves: problem 13 (idea tip, install nudge, map/camera guide toasts, achievement toasts). Where: the
shared prompt gate: at most one nudge per visit, none in the first 2 minutes, none while a tab was opened less than 10 s ago.
Exists: `SL_whenPrompt` gate. Improves: calmer app. Complexity: low. Clutter: removes.

---------------------------------------------------------------------------------------------------------------------------------

## (f) Bugs fixed in this branch

| commit | fix | evidence | tests |
|---|---|---|---|
| 8bd0345b7 | **"Poor connection" notice never covers the opening.** `#sl-slowconn-js` (top of snakelist-synced.html): new `playing()` (opening's film clip shown or wall started, not yet done); `show()` waits for `sl-intro-done` while the opening plays (then shows only if the page is still loading); one CSS rule `body:has(#intro:not(.intro-hold):not(.intro-gone):not([hidden])) #sl-slowconn{visibility:hidden}` hides it in the same frame the wall starts (a JS-only first attempt still showed it over the wall on a busy phone). It may still show during the plain "Loading SnakeList..." wait. | fix1-slowconn-opening-before-after.jpg (same phone profile, same frames: before = pill over wall and photo; after = wall and glide clean, pill only after the opening) | see "Tests" |
| 83fe88aea | Follow-up to 8bd0345b7: the extra 200 ms JS check removed a notice that was already showing *for good* when the opening started (so it never came back, and `tests/poor-connection.js` failed: "no button under it" null, close-button click timeout). Removed that check; the CSS rule alone keeps the notice invisible during the wall/glide and it shows again afterwards. Re-recorded phone opening (390x844, 4x CPU, 1.6 Mbps): Skip 12.6-15.2 s, opening done 16.9 s, notice first shown 17.2 s - never during the opening. | op re-run (scratch) | poor-connection ALL PASSED |
| 244f8f530 | **Tutorials welcome: the photo credit no longer covers the SnakeList wordmark on computers.** One CSS rule at the end of the tour style block: `.tour-media .tour-photo small { top: 6px; bottom: auto; right: 8px; max-width: calc(100% - 16px); box-sizing: border-box; }` (credit moved to the photo's top-right corner). Overlap credit/wordmark 1020 px2 -> 0 at 1366x900; phone was already 0 and stays 0; no page errors. | fix2-tour-credit-before-after.jpg | opening-final, prompt-gate |

## Tests

All on the rebuilt `index.html` of this branch (after 83fe88aea), one at a time, machine load average 16-25 (4 shared cores):

| test | result | notes |
|---|---|---|
| `tests/poor-connection.js` | **ALL PASSED** (26 checks) | earlier runs: one crashed in check 1b (`waitForLoadState` 30 s timeout - machine load); one had 2 FAILs: "went within ~4 s of the load" (4,563 ms - timing) and "offline: gone when the connection is back" - the **unchanged base v7.04 page fails the same offline check** on this machine, so it is environmental/pre-existing, not from this branch |
| `PORT=9226 PAGE=index.html tests/opening-final.js` | **all passed** (68 checks) | computer first visit look 2,100 / glide 1,100 ms; phone returning in->landed 2,346 ms |
| `PORT=9226 PAGE=index.html tests/prompt-gate.js` | **all passed** (2 of 3 runs) | 1 of 3 runs: FAIL "right after a click the user counts as busy" - passed on the next two runs and on base; a timing flake under load |
| route walk (walk.js) | no page errors, no horizontal overflow | see (a) |

Not tested: real phones/tablets, Safari/Firefox, signed-in (Firebase) sync, payments (Plus stays "Coming soon"), absolute
performance on an idle machine (all timings here were taken at load average 12-36 and are only good for relative comparisons).
