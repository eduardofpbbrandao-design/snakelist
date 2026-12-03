# SnakeList — Improvement Master Checklist

**The one list of everything Eduardo asked for. Every session reads it first and keeps it up to date.**
(Replaces `docs/CHECKLIST.md`. Older history: `docs/REQUESTS.md`.)

Status labels: NOT STARTED · INVESTIGATING · IMPLEMENTING · IMPLEMENTED · VISUALLY VERIFIED · FUNCTIONALLY TESTED · BLOCKED · DEFERRED
Only "VISUALLY VERIFIED" / "FUNCTIONALLY TESTED" count as done, and only with evidence (screenshot, measured number or test run against the real page). Eduardo saying "this is wrong" always beats a test.
Evidence (screenshots, metrics) lives in `docs/evidence/` when committed, or is linked from the row.
Visual changes go live only after Eduardo says "approved".

Last updated: 2 Dec 2026, v6.59 live.

## 0. Now running / next (keep short)
| Work | Priority | Status |
|---|---|---|
| Opening: scroll lag while it plays + looks like a reload at the end | P0 | INVESTIGATING (helper) |
| AdSense "Low value content": audit public pages, fix thin/duplicate pages, sources, navigation; ad-free = planned Plus benefit; Install page "no purchases" wording | P1 | IMPLEMENTED v6.57 — see docs/ADSENSE_AUDIT.md (numbers before/after). Left: ~2,800 species pages with photo but no write-up; 2,134 region/city pages without Sources; some country lists look incomplete (e.g. Slovakia 2 vs 5) |
| Christmas logo: professional art-directed holiday logo (lettering, festive snake + hat, holly/snow, colours, entrance, responsive) — normal logo unchanged | P1 | IMPLEMENTING (helper) → needs Eduardo's approval |
| 3D colours/heads round 2: corn snake + ~40 famous species | P1 | IMPLEMENTING (helper) |
| Memory toward ~100 MB (Eduardo measured 700 MB) | P0 | IMPLEMENTING (helper) |
| Plus sandbox test with Eduardo: checkout → webhook → unlock → reload → cancel → renewal | P0 | waiting for Eduardo's retry |

## Requests of 1 Dec 2026 (night) — specific list
| # | Area | Request | Pri | Status | Evidence |
|---|---|---|---|---|---|
| F1 | Map | Location → city search panel: cities in alphabetical order | P1 | NOT STARTED | |
| F2 | Search bars | All search bars (location etc.) look like the homepage search bar: white placeholder words, solid box (no lines/gaps), same shape | P1 | IMPLEMENTED (not deployed, needs Eduardo OK - visual) | One shared style (`#sl-qbar-css`, end of the app) for the 12 panel searches (Location country/state/city, Characteristics, quiz map, map heatmap/habitats/filters, Edit, language/time zone, near-me town, country chooser, achievements): same fill, 1px solid border, 10px corners, 41px height, magnifier and placeholder colour as the homepage bar. Measured in light + dark: all 10 present in the page SAME as `.search-box` (the other 3 only exist while their panel is open, same rule) |
| F3 | Photos | Milk snake photo still shows it eating a snake — replace; re-scan ALL photos for eating/hurt/inappropriate | P0 | FUNCTIONALLY TESTED | Milk snake (iNat field Eating) replaced with Matt Felperin CC BY. Whole set re-scanned: 2,872 iNat photos matched against ~130k eating/prey/dead/hurt/held observations (45 hits, all viewed) + all 3,043 photos viewed on contact sheets. 19 replaced, 6 removed (eating, no open alternative); runtime finder blocklist (NOSHOW). Details: tools/photo-audit.md (2026-12-01 pass). ~80 hand-held kept (no open alternative) |
| F4 | Photo viewer | Clicking a photo: no name/text on the image; open in high quality | P1 | IMPLEMENTED | Viewer: zoom buttons moved under the photo, backdrop opaque, nothing drawn on the image (measured: 0 text elements over the photo frame; was 3); the card tile shows at once, then iNat large, then the original (up to 2048 px) loaded straight away (also Wikimedia Commons photos at 2000 px). Species-page viewer: large then original |
| F5 | Opening | Can't scroll before the photo; scrolling during the photo works and is smooth (not laggy); no reload look at end | P0 | NOT STARTED | |
| F6 | Species pages | Mark Seen button (and all buttons/colours) on species & other pages identical to the app's checklist cards | P1 | IMPLEMENTED (not deployed, needs Eduardo OK - visual) | App `sl-cardbtn shared` block copied by build_species.py into sp.css + country.css: Mark Seen/Seen, Want to see, View on map / See more info, Explore in 3D / Anatomy and the country/family/genus/region CTA now use the card buttons (measured identical colours, border, radius, font, light + dark); pages show Seen / Want-to-see state from this device (sl-web-state) |
| F1 | Map | Location → city search panel: cities in alphabetical order | P1 | FUNCTIONALLY TESTED (map-fix branch, not on main yet) | Location filter → City list was biggest-city-first; now A–Z (accents/punctuation ignored, same-name cities keep the bigger first). Real page: empty list starts Aachen, Aalborg…; "san" list A–Z (was Santiago, Busan…). docs/evidence/map-1dec/F1-*.jpg |
| F2 | Search bars | All search bars (location etc.) look like the homepage search bar: white placeholder words, solid box (no lines/gaps), same shape | P1 | NOT STARTED | |
| F3 | Photos | Milk snake photo still shows it eating a snake — replace; re-scan ALL photos for eating/hurt/inappropriate | P0 | NOT STARTED | |
| F4 | Photo viewer | Clicking a photo: no name/text on the image; open in high quality | P1 | NOT STARTED | |
| F5 | Opening | Can't scroll before the photo; scrolling during the photo works and is smooth (not laggy); no reload look at end | P0 | FUNCTIONALLY TESTED (branch, not on main, not yet seen by Eduardo) | Helper branch (1 Dec): a scroll during the opening does nothing (not kept; a scroll still coasting when the photo comes is held until it stops); on the photo a scroll glides in once the list itself is read (not the whole page). Glide = browser smooth scroll on the graphics chip (page background moved from background-attachment:fixed to a fixed layer - pixel-identical, checked). Probe (CPU 4x): scroll during opening ignored on desktop + iPhone; glide frames max 41-91 ms (before up to 300 ms gaps / 1 s main-thread frames), CLS 0 on iPhone, 1 page load. Slow 4G with gzip: in the list 1.2-1.8 s after the scroll; without compression ~19 s (list not read yet). Tests: opening-final 64/64, scroll-order 16/16 |
| F6 | Species pages | Mark Seen button (and all buttons/colours) on species & other pages identical to the app's checklist cards | P1 | NOT STARTED | |
| F7 | Map | See regions/states etc.: don't grey out everything else; show regions only; when picking a region inside a country, other areas keep their normal colour (not grey) | P1 | NOT STARTED | |
| F8 | Map | Hover tooltip after See regions: some spots show only the country — always show region + country | P1 | NOT STARTED | |
| F9 | Map | See cities: many more cities, with the city name next to each dot | P1 | NOT STARTED | |
| F10 | Map | See states → See cities → Hide states → See states: cities must be hidden (each button resets the other layers) | P1 | NOT STARTED | |
| F11 | Map | Holding down (press/drag) on the map must not hide islands | P1 | NOT STARTED | |
| F12 | Countdown | Christmas countdown box left edge aligned with the left edge of 'About creator' | P1 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | events.css: the box has the header's width (900px / 1280px from 960px). Measured left edge box = About creator = 20px at 1280, 820 and 390 wide (was 36 / 36 / 32) |
| F13 | Map | Satellite: whole map at the sharp zoomed-in quality without zooming; no blocky 'cubes' while tiles load | P1 | NOT STARTED | |
| F14 | Map | Clicking a country with an enclave inside: the enclave must not be coloured | P1 | NOT STARTED | |
| F7 | Map | See regions/states etc.: don't grey out everything else; show regions only; when picking a region inside a country, other areas keep their normal colour (not grey) | P1 | VISUALLY VERIFIED (map-fix branch; visual change → needs Eduardo's OK) | Tapping a region made every other region plain grey land (grey sea wash with the heatmap). Now the others keep their shades, the tapped one is the picked green with its outline; the colour key stays. Same for a search's "See states" (Italy tapped among France/Spain). Grey "no species" regions = F15, untouched. Desktop + phone: docs/evidence/map-1dec/F7-*.jpg |
| F8 | Map | Hover tooltip after See regions: some spots show only the country — always show region + country | P1 | FUNCTIONALLY TESTED (map-fix branch) | Cause: points on the country (its coast/border pixels the picked outline covers, small islands) that are in none of the fitted region shapes → only "France"; a tap there even switched the regions off. Fix: such points go to the nearest region (all countries). Hover grid over the real page: France 27→0, India 28→0, USA 28→0, Italy 27→0, Greece 39→0 tips without a region; tapping such a spot keeps the regions on |
| F9 | Map | See cities: many more cities, with the city name next to each dot | P1 | VISUALLY VERIFIED (map-fix branch; visual change → needs Eduardo's OK) | Map shows up to 150 cities (40 for one species - each is looked up on iNaturalist), list still 20 + Show more. Every dot named in smaller type beside it where there is room (right/left/above/below), never on another name, dot or the map's buttons. USA 147 dots, Brazil 133 (were 20). docs/evidence/map-1dec/F9-*.jpg |
| F10 | Map | See states → See cities → Hide states → See states: cities must be hidden (each button resets the other layers) | P1 | FUNCTIONALLY TESTED (map-fix branch) | Rules now: See/Hide states (country or search) → cities and islands go; See cities → islands go (states stay: cities can be kept to a picked state); See islands → cities go; Hide islands → back to the states / country panel (it used to close the panel and take See states/See cities away). Checked every pair on the real page (layer counts before/after each click) |
| F11 | Map | Holding down (press/drag) on the map must not hide islands | P1 | FUNCTIONALLY TESTED (map-fix branch) | Cause: while dragging the map drew one detail level coarser, which has no small islands. Now the same level held or not: land pixels held vs let go at the same spot - world 265,760 vs 267,378 before → identical now; Aegean and Indonesia identical too |
| F12 | Countdown | Christmas countdown box left edge aligned with the left edge of 'About creator' | P1 | NOT STARTED | |
| F13 | Map | Satellite: whole map at the sharp zoomed-in quality without zooming; no blocky 'cubes' while tiles load | P1 | VISUALLY VERIFIED (map-fix branch; visual change → needs Eduardo's OK) | The world view used only the bundled Blue Marble photo; the Esri imagery tiles (same free source) are now used at every zoom at ≥1 tile pixel per device pixel (world view: level 3 on desktop and phone). While loading, the tiles already there stand in (sharper level after zooming out, else the nearest coarser tile drawn whole and cut to shape - the old piece-by-piece drawing showed hard block edges) and new tiles fade in. Real tiles, also with 0.7 s slow tiles: docs/evidence/map-1dec/F13-*.jpg |
| F14 | Map | Clicking a country with an enclave inside: the enclave must not be coloured | P1 | FUNCTIONALLY TESTED (map-fix branch) | South Africa picked: Lesotho pixel was the picked green (116,179,102), now plain land (201,204,187); Italy → San Marino the same. The shared border keeps the picked outline. (The Vatican is not a separate shape on this map - nothing to colour.) docs/evidence/map-1dec/F14-*.jpg |
| F15 | Map | Regions with no recorded species get a different colour — Eduardo will choose the colour | BLOCKED | BLOCKED | |
| F16 | Updates | Never show recent updates again after 'stop showing' (remembered on the device, signed in or not); brief: remove the automatic Updates popup completely, keep All Updates in Settings | P0 | NOT STARTED | |
| F17 | Christmas | Countdown panel: presents along the bottom | P2 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | countdown.js gifts(): a small row along the bottom of the big countdown panel (narrower row on phones) + a little cluster in the homepage box's bottom-right corner; aria-hidden, no clicks, clear of numbers and buttons (screenshots desktop/tablet/phone) |
| F18 | Cabin | Stockings red; clicking a stocking gives presents | P1 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | All stocking kinds red. Each stocking is a button: it holds the present of a finished task (a gift peeks out of the cuff) and opens that same present (once); an empty one says how to fill it. No new/free rewards. Playwright: 2 finished tasks -> 2 full stockings, open -> exactly that task opened, empty -> message |
| F19 | Cabin | Mistletoe on/above the Christmas tree | P2 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | cabin.js mistletoe(): hangs from the garland just above/right of the tree top (beside the topper), very slow sway, off with reduce motion |
| F20 | Christmas | After finishing a task and clicking Open present, the task is hidden | P1 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | Task list: finished ones first with "Open present"; opened ones leave the list for a closed "Done" section. Playwright desktop + phone |
| F21 | Christmas | Pop-up effect better and used on more Christmas things | P1 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | One calm pop-in (short rise, ease-out, soft shadow, no overshoot/spin): Christmas panels, Events panel, door reward card, legendary card, toasts, present reveal + reward items, celebration. --xr-spring no longer overshoots |
| F16 | Updates | Never show recent updates again after 'stop showing' (remembered on the device, signed in or not); brief: remove the automatic Updates popup completely, keep All Updates in Settings | P0 | FUNCTIONALLY TESTED | The updates pop-up never opens by itself (any version; tested with seen v5.00 / v6.40 / none, 3 reloads: never - before: opened every time). Settings > About & Help > "All SnakeList updates" (all 500 versions, history kept) + Notifications row button. The old "stop showing" switch is gone (nothing left to stop); other "don't show again" choices are localStorage already |
| F17 | Christmas | Countdown panel: presents along the bottom | P2 | NOT STARTED | |
| F18 | Cabin | Stockings red; clicking a stocking gives presents | P1 | NOT STARTED | |
| F19 | Cabin | Mistletoe on/above the Christmas tree | P2 | NOT STARTED | |
| F20 | Christmas | After finishing a task and clicking Open present, the task is hidden | P1 | NOT STARTED | |
| F21 | Christmas | Pop-up effect better and used on more Christmas things | P1 | NOT STARTED | |
| F22 | Map | Colour legend after See regions smaller when the map panel is small (don't block the map) | P1 | NOT STARTED | |
| F23 | Map | See districts etc.: buttons only say 'Most species' / 'Fewest species', side by side | P1 | NOT STARTED | |
| F24 | Christmas | A finished task stays 'finished — open your present' after leaving and coming back | P0 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | Row says "Finished - open your present" (kept in sl-xmas-cabin-state). Signed in: the state now follows the account (app sync, join-merge: finished/opened/rewards never lost or doubled). Playwright: finish -> reload -> still finished; merge unit check 8/8 |
| F25 | Cabin | Opening a present: never by itself — click the button, present shakes, then opens | P1 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | The present waits wrapped with "Open present"; nothing is opened until that press (was: opened on its own after 1.7 s); then shake 0.7 s -> lid off -> rewards. Playwright: 2.6 s wait = still wrapped, click -> xc-shake -> opened |
| F26 | Cabin | Presents in different colours, always on the cabin floor (never floating), locked until their task is done | P1 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) | One present per unopened task, 8 colours, bottom edge on the floor line with a contact shadow, no bobbing; locked ones dimmer with a padlock and only explain the task. Playwright: all bottoms 545-570 of 600, animation none, locked click opens nothing |
| F22 | Map | Colour legend after See regions smaller when the map panel is small (don't block the map) | P1 | VISUALLY VERIFIED (map-fix branch; visual change → needs Eduardo's OK) | Map under 620×380: one-line key with short words ("Fewer (6) · More (8) · None recorded"), smaller type. Phone: 373×64 px (wider than the 348 px map) → 241×21 px. Also fixed: a key row meant to be hidden still showed. docs/evidence/map-1dec/F22-*.jpg |
| F23 | Map | See districts etc.: buttons only say 'Most species' / 'Fewest species', side by side | P1 | VISUALLY VERIFIED (map-fix branch; visual change → needs Eduardo's OK) | Buttons say just "Most species" / "Fewest species" (the place and ties in the tooltip and spoken label); side by side on desktop, phone and the full-screen panel (were stacked on a phone). docs/evidence/map-1dec/F23-*.jpg |
| F24 | Christmas | A finished task stays 'finished — open your present' after leaving and coming back | P0 | NOT STARTED | |
| F25 | Cabin | Opening a present: never by itself — click the button, present shakes, then opens | P1 | NOT STARTED | |
| F26 | Cabin | Presents in different colours, always on the cabin floor (never floating), locked until their task is done | P1 | NOT STARTED | |

## "Complete premium experience rebuild" brief (1 Dec night) — big items
| # | Area | Request | Pri | Status |
|---|---|---|---|---|
| G1 | Map | Full map redesign: grouped toolbar (Explore/Layers/Filters/My wildlife/Tools), clean panels, markers + clustering + compact popups, range legend native/introduced/sightings, country chooser + "Explore snakes in <country>" suggestion, Near me with manual location, phone drawers, performance, keep state | P1 | NOT STARTED |
| G2 | Map | Independent deep audit of EVERY map feature and combinations; feature inventory in this file | P1 | INVESTIGATING — found while fixing F1–F23 (map-fix branch): fixed - a tap on a country's coast/border with its states shown switched them off; hidden colour-key rows still showed; Hide islands closed the panel and took See states/See cities away; the picked country's name could sit on Lesotho. Not fixed - the Vatican is no separate shape; the map tests time out on the Christmas welcome box (tests don't skip it); a search's states tapped: that country is shaded on its own scale, not the search's. Full inventory still to do |
| G3 | Cabin | Rebuild: entrance sequence (snowy forest → cabin → door opens → inside, skippable), beautiful exterior, interior (tree, fireplace, stockings, presents, furniture, windows), look-around camera, subtle hover, ambience with volume, performance; fallback if 3D too slow | P1 | NOT STARTED |
| G4 | Christmas | Hover effects + popups replaced with refined ones (no big scaling/glow/jumps) | P1 | FUNCTIONALLY TESTED (helper branch, not on main - visual, waits for Eduardo's OK) - Cabin tree/fire/basket: soft warm light instead of dashed outline, quiet name label (fire's now under the fire); presents/stockings brighten only; door hover halo removed; tap equivalents kept; tests/no-hover-motion.js 10/10 |
| G5 | Christmas | Tasks redesigned: varied, fun, short (snake ID, map clue, cabin find, photo challenge, quiz, decoration) — no grinding, persistent progress | P1 | NOT STARTED |
| G6 | Advent | Clear states (today/claimed/missed-recoverable/future/skip/Plus bonus), skips & streak rules explained, server validation, multi-tab/account safe | P1 | NOT STARTED |
| G7 | Plus | Permanent Plus page + nav/account link, Free vs Plus, €4.99/yr auto-renew wording, status + Manage subscription; ad-free = planned | P1 | NOT STARTED |
| G8 | Plus | Event archive for Plus (revisit past events) — expired limited rewards NEVER claimable, enforced on the server | P1 | NOT STARTED |
| G9 | Plus | Lifecycle verification: purchase, webhook, persistence, renewal, cancel, failed payment, expiry (needs Eduardo for sandbox actions) | P0 | waiting for Eduardo |
| G10 | Updates | Remove automatic Updates popup forever; keep All Updates in Settings; Update Videos library in Settings; newest video offered once (per account/device), never during opening/checkout/3D/tasks | P1 | PART DONE: automatic Updates popup removed, All Updates in Settings (see F16); Update Videos library not started |
| G11 | Video | First official SnakeList update film (real footage, captions, licensed music, MP4 1080p + thumbnail) | P2 | NOT STARTED |
| G12 | Design | Coherent visual system (buttons, inputs, cards, tabs, dialogs, focus) — keep original colours | P1 | NOT STARTED |
| G13 | Opening | Cinematic intro identity (snake imagery, S + tick, letters), Skip, quick for returning users | P2 | NOT STARTED |
| G14 | 3D | System-wide 3D realism + performance (shared architecture, all species, coverage report) | P2 | ongoing |
| G15 | Mobile | Installed app + phone/tablet audit (safe areas, back button, overflow, gestures) | P1 | NOT STARTED |
| G16 | Features | New features only if useful: compare, habitat explorer, species of the day, sighting stats, collections | P3 | NOT STARTED |
| F27 | Share card | Share picture logo must be IDENTICAL to the opening logo (letters + snake S + tick; Christmas version during Christmas) — Eduardo: "wrong letters, wrong S" | P1 | IMPLEMENTING |
| F28 | Share | Share my sightings: more places to share (TikTok, Instagram, WhatsApp, etc.) | P1 | IMPLEMENTING |
| F29 | Christmas logo | Better physics for the snow on the SnakeList letters (sits, piles and drapes naturally on each letter's top) | P1 | BUILT — waiting for Eduardo's OK (2 Dec: snow computed from the font's own glyph outlines - only on sky-facing tops, thins to nothing by 45°, angle-of-repose limit, small overhangs/drips at sharp edges, deterministic; same rule on the S; header, opening and share picture checked desktop/phone, light/dark; christmas-r4 78/78, final-ten 18/18, launch-dec1 105/105) |
| F30 | Countdown | Presents on the countdown look better | P1 | BUILT — waiting for Eduardo's OK (2 Dec: 3D boxes with lid/side shading, ribbons crossing on the lid, bows; small piles in cranberry/evergreen/gold/snow white; box pile left of the arrow (corner on phones); no overlap with numbers/arrow/text checked at 360-1280px) |
| F31 | Christmas logo | Stocking tick: back to how it looked before the 1 Dec logo redesign, only adding the white lines (stripes) | P1 | BUILT — waiting for Eduardo's OK (2 Dec: the v6.58 and v6.59 stockings were the same SVG; new = that stocking with only the white lines - the two thin green lines under them removed; SVG diff = just those two rects) |
| F32 | Christmas | Snow in the "Merry Christmas from SnakeList" panel white (snowflakes were gold) | P2 | IMPLEMENTED (work branch) — screenshot sent |
| F33 | Map | Under the map: countries with the most species; hidden when typing/clicking in the map | P1 | IMPLEMENTING (helper) |
| F34 | Christmas | "Merry Christmas from SnakeList" appears faster on entering (right after the opening, not after scrolling) | P1 | IMPLEMENTED (work branch): before = never appeared without scrolling into the list; after = 1.2–1.8 s after the opening ends |
| F35 | Map | Top-countries list: rank numbers (1, 2, 3…) centred vertically on the left, not top-left | P2 | IMPLEMENTING |
| F40 | Christmas logo | Improve the snow on the logo: soft domed pillows with rolling lumps instead of flat slabs, rounder edges, fewer drips, lighter body shade, small twinkling glints (still under reduced motion); same on the snake S | P1 | DONE (preview v6.61) - before/after screenshots at 1400px light+dark, checked by eye |
| F41 | Level chooser | "How much do you know about snakes": don't cut the Santa hat off the "I know a bit" snake; better, different pictures | P1 | DONE v6.62 - svg overflow visible (hat fully shown); new full-colour pictures: hatching snake, S, magnifier over banded snake, question-mark snake; screenshot checked |
| F42 | App | "Synced to your account" and other panels only after the opening, right away after scrolling down | P1 | DONE v6.62 - sync message and Christmas welcome wait for entering SnakeList; scan of fixed overlays during the opening/photo: none (first visit + returning); welcome shows 570 ms after entering |
| F43 | Photos | Clicking photos opens them right away | P1 | DONE v6.62 - click->open 3-8 ms; the card's already-loaded photo shows at once under the big sheet (screenshot 60 ms after click on a slow 1.5 Mbit connection shows the photo); sheet preloads on hover/touch |
| F44 | Process | Publish without waiting for approval | - | DONE - CLAUDE.md design rule updated (3 Dec) |
| F45 | Advent | Delete the 'door opened' message/panel shown when a door is opened | P1 | DONE (work branch, 3 Dec) - opening an Advent door no longer shows a big door swinging open over the reward: the reward reveal comes in at once (rays, sparkle, the reward; Skip animation kept); an opened door in the grid shows only its reward, no door leaf left ajar; before/after frames at 100/600 ms on the comparison sheet |
| F46 | Sign-in | Continue with Google doesn't work - fix | P0 | NOT A BUG - Eduardo was testing a preview copy; sign-in works on snakelist.com (no sign-in code changed) |
| F47 | Location | Clicking Allow location makes SnakeList hide the location - fix | P1 | DONE (work branch, 3 Dec) - cause: the camera's Use my location looked the place up before the map's country outlines had loaded, so every spot read "at sea" and the location was dropped; now it loads the outlines first and waits for them (after: "Near Lisbon, Portugal"); a guest's See near me location is kept for the session; map See near me checked guest + signed-in, phone + desktop |
| F48 | Accounts | Switching accounts: take you back to the home screen instead of reloading SnakeList | P1 | DONE (work branch, 3 Dec) - switching (and adding) an account happens in place: no reload, the other account's list/wishes/notes/photos load, the header shows the new name, the page goes to the top of Discover; tested with two local accounts (0 reloads both ways, scrollY 0); falls back to the old reload only if something fails |
| F49 | 3D | Colours and patterns still wrong - recheck EVERY snake against many photos | P1 | IN PROGRESS |
| F50 | 3D | Movement very glitchy/laggy - fix | P0 | DONE (work branch c479ca13, 3 Dec) - steep belly-line ramp under the snout was tipping the neck; trail heights smoothed, wider direction sampling, no snap to rest frame unless resting, no per-frame allocations, fewer shadow updates. Max body jump: ball python slither 139->13.7 mm, rattlesnake 126.7->5.8, water snake 54->5.6. OPEN: green tree python 1-frame head flip at set-off/return (unchanged) |
| F51 | 3D | Scales really 3D; nostrils and every detail accurately carved | P1 | IN PROGRESS |
| F52 | Speed | Switching habitats (and anything else) opens fast, never ~20 s | P0 | PART DONE (work branch, 3 Dec) - habitat switching: the habitat list is no longer rebuilt on every pick, the map's per-colour island dots no longer scan every ring for every colour, the countries-with-data table is worked out once; the snakes' ranges are read while the panel is open instead of on the first tap: first habitat tap 141-455 ms of blocking work -> 27-36 ms, later taps 10-25 ms (timings in the report); the ~20 s Eduardo saw was not reproduced here (headless desktop) - needs his device to confirm |
| F53 | Wording | 'Introduced by people' -> 'Invasive' | P2 | DONE (work branch, 3 Dec) - every user-visible "introduced (by people)" now says "invasive": app (map key, country list, near me, quiz, card tags), species pages (Invasive: paragraphs, Invasive populations), country/region pages; code identifiers and old update notes unchanged; pages rebuilt |
| F54 | 3D | Stop slithering: snake slithers well and fast into a good viewing position | P1 | DONE (work branch) - Stop slithers into a relaxed curve in ~1.1 s (max 1.5), head ~40 deg to camera, camera glides once to frame it; max jump 9.1 mm |
| F55 | 3D | See it eat absolutely accurate (based on real feeding videos) | P1 | DONE (work branch) - by species: constrictors strike+coil; vipers (and mambas on rodents/birds) strike-release-track; elapids bite and hold; head-first swallow with jaw walking; sources in tools/eating-behaviour.md s5 |
| F56 | 3D | After coiling, show the snake moving back into place the way a snake would (no snapping) | P1 | DONE (work branch) - crawls out of its coils along the head path and back to rest (no morph) |
| F57 | 3D | Mouth invisible during See it eat - fix (+ any other problems) | P0 | DONE (work branch) - camera looks at the mouth from front/side, choosing a view no body part blocks, during hold/find-head/swallow. Follow-up asked: near-camera grass blades in the approach shots |
| F58 | 3D | Caption words stay long enough to read | P2 | DONE (work branch) - each caption >= 2.5 s + 60 ms/letter; too-short captions 10/10 -> 0/9 in all four eat runs |
| F59 | 3D | 3D takes too long to load - faster everywhere | P0 | IN PROGRESS |
| F60 | Photos | Photos always centred on the eyes/head everywhere | P1 | NOT DONE - 2,174 photos never had their strip placed (they sit in the middle); an automatic head finder (sharpness + eye spots, no ML model available here) was right on only about 1 in 3 of 24 test photos, so it was NOT applied (it would make crops worse); needs a hand pass or a head-detection model - see the report |
| F61 | Seen | Choose photo button inside your images of the snake; choosing closes the panel and shows it as the snake's photo | P1 | FUNCTIONALLY TESTED (helper branch, public, not deployed yet) - Your photos: a Choose photo button under each photo; choosing puts it first (nothing lost), closes the panel, scrolls to the card, lights it up, and the card's big top photo + photo tile show it (per device, sl-photo-chosen); Undo offered; tests/sightings2.js desktop+phone, reload keeps photos/choice/sighting |
| F62 | Seen | Send to creator button under the chosen photo (Claude reports any submissions) | P2 | FUNCTIONALLY TESTED with a fake Firestore (needs the new firestore.rules DEPLOYED before it can work live) - Send to creator under the chosen photo: tick "I took this photo and SnakeList may use it", signed-in only (else Sign in), photo shrunk to a JPEG < 900 KB -> Firestore photoSubmissions (create-only, admins read); `python3 tools/check_photo_submissions.py` (gcloud login) lists/saves them; rules tested in the emulator (9 checks) |
| F63 | Seen | 'Date and place' -> 'Description' in Mark seen | P2 | FUNCTIONALLY TESTED (public, not deployed yet) - card button "+ date & place" -> "+ Description"; Mark seen panel has a Description heading over alive/dead, date and place (fields unchanged); screen-reader names say Description too; before/after screenshots |
| F64 | Sightings | See other photos (everyone's posts); Post sighting button (description required, date/place may be 'I don't know'); shows your posted sighting; iNaturalist + SnakeList sightings labelled by source - PREVIEW FIRST | P1 | BUILT AS PREVIEW "sightings2" (?preview=sightings2) - waiting for Eduardo's OK + rules deploy: Mark seen gets See other photos and Post sighting (enabled only when alive/dead, date or Don't know, place or I don't know where are filled); nickname only (no @, never email), places rounded ~1 km (venomous ~10 km); posts -> Firestore sightings, then shown first labelled SnakeList; Report hides a post until checked; tests/sightings2.js + emulator rules tests |
| F65 | Christmas | Santa hats all real Santa hats - vary size/shape/type only, no striped or other-colour hats | P1 | DONE (work branch, 3 Dec) - all 12 hat variants are classic red Santa hats (red or scarlet, white trim and pompom); only size, tilt, tip, pompom and trim thickness vary; no stripes, other colours, bells, holly or snowflakes; sheet hats-before/after |
| F66 | Christmas logo | Stocking less thin on the right side going up; remove the jingle bell from the S's Santa hat | P1 | DONE (work branch, 3 Dec) - the stocking's leg is wider (about +35%) with a fuller heel and cuff; the logo S's hat lost its holly sprig, whose red berries read as a jingle bell; rebuilt header, opening, share pictures, xmas-logo SVGs and app icons |
| F67 | Sightings | Filters in the iNaturalist feature; also a home-screen button showing sightings as cards like the normal ones - PREVIEW FIRST | P1 | BUILT AS PREVIEW "sightings2" - waiting for Eduardo's OK: filters All/iNaturalist/SnakeList, species, place/country (iNaturalist place id, else name match), from/to date, Research grade only, Has photo; Sightings button next to Share my sightings opens a feed of cards (photo, name, who/when/where, licence, Posted on iNaturalist/SnakeList); live API cached 30 min; offline message; in the claude.ai copy the bundled snapshot answers (checked) |
| F68 | Christmas logo | "Improve the snow physics. 20th time I tell you." - real physics: falling flakes land on and build up on the letters, slide off slopes, drift with wind, pushed by the pointer | P0 | DONE (work branch, 3 Dec) - real snowfall on the header and cover logos: flakes at different depths drift on the gusting wind, land and build the cap from a light dusting to full in about 15 s (cap fill about 0.05-0.14 -> 0.2 -> 0.5-0.6 -> 0.9-1.0 at 0/3/8/15 s), slump past the angle of repose and slide off edges as crumbs, settle softly (no popping); the pointer pushes flakes aside and brushing a letter knocks a puff off that rebuilds (0.91 -> 0.86 with 113 crumbs -> 0.99 after 7 s); one pair of canvases per logo, rAF only while on screen and the tab is visible, paused while scrolling, a light flurry once full; reduce motion/calm mode shows the finished still cap; light/dark, phone/desktop checked |
| F36 | Christmas logo | "Delete the mouth on the snake in the logo" (3 Dec) | P1 | BUILT — waiting for Eduardo's OK (3 Dec: the closed-mouth line and its corner stroke removed from snake_face() in tools/christmas_art.py; brow, eye and nostril kept; header/opening/share logo all use it; other pages' saved logos never had a face. Before/after zoom in the 3 Dec sheet) |
| F37 | Christmas logo | "Make the stocking like it was way before Christmas was launched" (3 Dec) | P1 | BUILT — waiting for Eduardo's OK (3 Dec: git shows the stocking art of 26 Nov v6.42 (206e6089) and 30 Nov v6.47 (b859dfcb) is byte-identical - plain red velvet, no stripes; the stripes came in the 30 Nov evening ui-pass and F31. New STOCKING = the 26 Nov one exactly (same SVG string); rest of the logo unchanged) |
| F38 | Christmas | "Don't make all the santa hats on the snakes the same" (3 Dec) | P1 | BUILT — waiting for Eduardo's OK (3 Dec: 12 hat variants - tilt (back only, so the brim never drops on the eye), tip long/short/curled/forward, red/cranberry/burgundy/scarlet + one evergreen + one deep blue, plain/fluffy/striped fur, pompom size, sometimes holly/bell/snowflake; picked per species / photo id (FNV hash); icons reuse 12 hat symbols (one <use> per icon); photo-hats.json positions unchanged ("v" can force a variant); opening wall, cover photo and photo collage all use them) |
| F39 | Opening photo | "Don't make the snake's name in the opening photo be on top of scroll to continue" (3 Dec) | P1 | FUNCTIONALLY TESTED (3 Dec: placeCredit moved the name only when it passed the MIDDLE of the cue; now whenever the boxes would touch (10 px / 6 px gap), re-checked after placing, compared as with the photo at the top, and a name wider than the screen wraps. Measured all 15 opening photos x 30 sizes (320-1920 wide, phones portrait/landscape, iPads, short windows) x Christmas on/off: overlaps 24 -> 0, off-screen 4 -> 0; fresh loads 3 photos x 30 sizes x 2: 4 -> 0) |
| G17 | Christmas logo | New art-directed Christmas logo + real logo on share card | P1 | BUILT — waiting for Eduardo's OK (screenshots sent) |

## Requests of 3 Dec 2026
| # | Area | Request | Pri | Status | Evidence |
|---|---|---|---|---|---|
| G1 | Map | Under the map: "Countries with the most snake species" (top 10, like it used to say); hidden as soon as you type or click something on the map, back on the plain world map | P1 | FUNCTIONALLY TESTED (not deployed - visual, needs Eduardo's OK) | Playwright 60+ checks: each of the 10 counts = the number the country's own panel says (Mexico 437, Brazil 427, India 365...); typing, a country tap, Heatmap/Sightings/Habitats/Filters/Map style/See islands/3D, full screen hide it; Clear, Close, Undo, emptying the search, turning the layer off bring it back; dragging/zooming/Reset view leave it; desktop 2 columns, phone 1 column, light + dark. map-see-area / map-place-species / map-borders pass before and after |

## Small requests of 1 Dec 2026 (evening)
| # | Area | Request | Pri | Status | Evidence |
|---|---|---|---|---|---|
| E1 | Countdown | Delete the red dot on the top-left of the countdown box | — | FUNCTIONALLY TESTED | v6.55: badge gone (checked on the page + screenshot) |
| E2 | Header | Delete the Wi-Fi mark | — | FUNCTIONALLY TESTED | v6.55: element gone (checked on the page + screenshot) |
| E3 | Share card | "My snake sightings" share picture shows plain text "SnakeList": must show the Christmas logo during Christmas and the normal logo (S snake + tick) the rest of the year. Follow-up (Eduardo): "wrong letters, wrong S - it has to be the same as the opening logo" | P1 | FUNCTIONALLY TESTED - waiting for Eduardo's OK | The picture now copies the opening logo itself (laid out off screen, written out as one SVG: snake S, snow and stocking/tick with the page's own computed styles; letters as outlines of the logo's own font from tools/share_logo_glyphs.py). Pixel check vs the opening logo at 100px on the same background: mean difference 0.77/255 (Christmas) and 0.63/255 (normal); only anti-aliasing edges differ |
| E5 | Share panel | "Add more websites to share like TikTok and stuff" | P2 | FUNCTIONALLY TESTED - waiting for Eduardo's OK | Share panel: Share... (phone share sheet with the picture), Save picture, Copy text, Copy link, then "Share to": TikTok, Instagram (share sheet with the picture on phones, else picture saved + note), WhatsApp, Telegram, X, Facebook, Reddit, Pinterest, Email. Checked at 1280 px and 390 px (no sideways overflow); TikTok on a phone without file sharing saves the picture and shows the note |
| E4 | Fossils | EVERY fossil must be in the Fossil filter and have the button underneath saying when it died | P1 | FUNCTIONALLY TESTED (v6.56) | All 169 fossils were already in the Extinct filter; 2 (Paleryx cayluxi, Plesiotortrix edwardsi) had no tag because no dated fossil exists → now "Fossil · age not known". Page check: 175/175 cards in the filter have the tag |

## Big brief of 1 Dec 2026 ("Complete product-wide quality transformation") — backlog
Ordered by the brief's priorities. Each row gets evidence before it is marked done.
| # | Area | Problem / request | Pri | Status | Evidence / notes |
|---|---|---|---|---|---|
| T1 | Opening | Scroll lag during opening; apparent refresh at end; keep scroll/auth/filters/data; no flash; strong homepage photos | P0 | IMPLEMENTED (branch) | merged opening fixes (no mid-glide photo cut) + F5 behaviour; 1 document load in every probe run; still: on a 4x slower CPU a scroll right after the photo appears can wait 1.5-2.5 s for the page's own parsing (input needs the main thread) |
| T2 | Accounts/data | Never lose lists, sightings, rewards, Plus, settings across UI changes | P0 | ongoing | data-safety + add-account tests run on each merge |
| T3 | Mobile | Phone/tablet layout audit at 320–1920 px, portrait + landscape; compact navigation; no overflow/clipping | P0 | NOT STARTED | will produce `SNAKELIST_UI_AUDIT.md` with screenshots first |
| T4 | Christmas | Critical Christmas bugs (Advent 24 days, claims, streaks, skips, countdown Lisbon dates, no negative times) | P0 | partly (see A) | full 24-day door test still to do |
| T5 | Plus security | Entitlement only from server (webhook) — never trust the browser | P0 | IMPLEMENTED | functions + Firestore rules deployed; lifecycle test pending (D) |
| T6 | Design system | One colour palette, type scale, spacing, button system; less glow/gradients/nesting | P1 | NOT STARTED | needs Eduardo's approval before going live |
| T7 | Buttons/popups | Every button states; modal sizes, close, focus, scrolling | P1 | NOT STARTED | |
| T8 | Settings | Organised settings | P1 | NOT STARTED | |
| T9 | Species cards/pages | Field-guide quality pages, sections, missing-data states, SEO, consistent counts | P1 | partly (AdSense helper covers content/SEO) | |
| T10 | Map | Control grouping, phone drawers, markers, native/introduced, smooth transitions | P1 | NOT STARTED | |
| T11 | Near me | Button not disappearing when a country is chosen; manual location; honest "near" wording | P1 | NOT STARTED | |
| T12 | Sightings | Panel layout, form, My Sightings journal, privacy | P1 | NOT STARTED | |
| T13 | Quiz | All difficulties: correctness, design, feedback, results | P1 | NOT STARTED | |
| T14 | Camera ID | Flow, uncertainty wording, retry, orientation | P1 | NOT STARTED | |
| T15 | Christmas look | Palette (evergreen/cranberry/gold), Advent doors, Cabin, Serpent, snow performance | P1 | NOT STARTED (logo in progress) | |
| T16 | Photos | Quality/crop/licence audit, responsive sizes, lazy loading | P1 | partly (see 34, 52) | |
| T17 | 3D performance | Load time, memory, quality presets (Performance/Balanced/High) | P1 | partly (45) | |
| T18 | 3D realism (all species) | Morphology templates per group, heads, scales, eyes, movement, coverage report | P2 | IMPLEMENTING (round 2) | coverage report to be added |
| T19 | Habitats + See the spot | Realistic habitats per region, snakes touch surfaces, honest "approximate" labels | P2 | NOT STARTED | |
| T20 | Install page | Balanced colours, real screenshots, accurate Plus wording | P2 | partly (39); wording in AdSense helper | |
| T21 | Achievements + cursors | Verify progress/unlocks/persistence; cursor options | P2 | NOT STARTED | |
| T22 | Tutorial | Short steps covering every feature, Back/Skip/Restart | P2 | NOT STARTED | |
| T23 | Plus page | Permanent Plus page (all year) from menu + account: price, auto-renew, Available now vs Coming soon (ad-free = planned) | P2 | NOT STARTED | |
| T24 | New Year | Midnight Observatory-style preview, New Year snake; stays separate until its date | P2 | partly (preview exists) | |
| T25 | Updates panel | Routine updates at most once per day; major ones once each; manual What's New | P2 | NOT STARTED | |
| T26 | Accessibility | Keyboard, focus, contrast, reduced motion, labels | P2 | NOT STARTED | |
| T27 | Final matrix | Test all 10 user journeys on phone/tablet/desktop | — | NOT STARTED | |

## Earlier requests (30 Nov – 1 Dec)

## A. Christmas — biggest problems first
| # | Request | Status | How it was checked / what's left |
|---|---|---|---|
| 1 | Advent says "Sign in" while Eduardo is signed in | IMPLEMENTING | v6.51: no Sign in button when signed in (test 16/16 + screenshot). Full syncing to the account needs Google sign-in enabled in Firebase (Authentication → Sign-in method → Google) |
| 2 | Delete hover effects where buttons move or colours slide (Christmas + all buttons) | FUNCTIONALLY TESTED | Live in v6.51 (1 Dec). Eduardo saw the wash on v6.50 before it went live. test hovers every button on the page, Christmas tab, Cabin, Advent and welcome panel (10/10) + before/after screenshot |
| 3 | Stocking tick: only add Christmas stripes, keep the same shape | IMPLEMENTING | v6.51: v6.48 shape restored, stripes on the leg only (side-by-side picture checked). Waiting for Eduardo's OK |
| 4 | SnakeList flashes in the last 10 seconds of a countdown | FUNCTIONALLY TESTED | v6.51: test at 24 Dec 23:59:50 in Lisbon and New York (18/18) + screenshot |
| 5 | "View a snake in 3D / Tap your present" hint box covers the 3D view | FUNCTIONALLY TESTED | v6.51: before/after screenshots |
| 6 | More (realistic) snow on the SnakeList letters | IMPLEMENTING | Changed in v6.49; Eduardo hasn't approved the look yet |
| 7 | Countdown shows straight away (no 20 s wait) | FUNCTIONALLY TESTED | Test: box in the page before load finishes (v6.48) |
| 8 | Christmas at midnight in your own time zone (New Zealand earlier) + time zone setting | FUNCTIONALLY TESTED | Tests with simulated dates: Lisbon, Auckland, Los Angeles (v6.48) |
| 9 | At zero, reopen into the Christmas opening; then count to Christmas Day | FUNCTIONALLY TESTED | Tests at 00:00:05 Dec 1, Dec 24/25/26 |
| 10 | No "−" button on the countdown | FUNCTIONALLY TESTED | Test + screenshot |
| 11 | Countdown in light mode uses the light green page background, not white | FUNCTIONALLY TESTED | Screenshot v6.50 |
| 12 | Countdown smaller/tidy on narrow screens, numbers further left | FUNCTIONALLY TESTED | Screenshots 320–1280 px (v6.48) |
| 13 | Merry Christmas panel without empty space | IMPLEMENTING | Measured by test (569 px tall); Eduardo hasn't confirmed |
| 14 | Christmas logo + tab icon switch at midnight | FUNCTIONALLY TESTED | Test (v6.48) |
| 15 | Christmas music: famous songs like "All I Want for Christmas Is You" | BLOCKED | Copyrighted recordings can't be used. 3 public-domain carols added (8 songs total) |
| 16 | Installed app icon turns Christmas without reinstalling | IMPLEMENTING | Works on Chrome/Android when the browser rechecks; ⛔ not possible on iPhone/iPad |
| 17 | Big Christmas polish brief (Advent doors, rewards, Cabin, Serpent, mobile) | NOT STARTED | Not started in this round |

## B. Main site
| # | Request | Status | How it was checked / what's left |
|---|---|---|---|
| 18 | Opening: three words, no paragraph, no Explore button | FUNCTIONALLY TESTED | Screenshot (live v6.49) |
| 19 | Opening: SnakeList words always in the middle | FUNCTIONALLY TESTED | Measured on all 11 photos: 0 px off (phone/iPad), 5 px desktop (scrollbar) |
| 20 | Logo doesn't shrink then jump big | IMPLEMENTING | Measured stable on desktop; needs Eduardo's device check |
| 21 | Filter buttons "in the sky" when SnakeList opens | IMPLEMENTING | One cause fixed (countdown sizing, test passes); a rare jump not reproduced reliably — needs Eduardo's check |
| 22 | Opening starts right away, smooth on iPad | IMPLEMENTING | No floating words; "Loading" only after 2.4 s; iPad smoothness not proven |
| 23 | Settings: opening photos as pictures + Test button that returns to your place | FUNCTIONALLY TESTED | Test: same card at same position after Test |
| 24 | Quiz: smaller buttons, no numbers, no "SnakeList lists it as" | FUNCTIONALLY TESTED | Before/after screenshots |
| 25 | "See snakes from your country" box stays until X | FUNCTIONALLY TESTED | Test after 12 s, scroll, tab change |
| 26 | "Have an idea?" tip stays while scrolling | FUNCTIONALLY TESTED | Test: same gap while scrolling |
| 27 | Photo viewer X centred, one border | FUNCTIONALLY TESTED | Zoomed screenshot |
| 28 | Wi-Fi mark top-left | FUNCTIONALLY TESTED | Test incl. offline |
| 29 | Map 3D button bottom-right corner | FUNCTIONALLY TESTED | Test: corner, no overlaps |
| 30 | Map borders better | FUNCTIONALLY TESTED | 44 before/after screenshots |
| 31 | Map reset button normal size | IMPLEMENTING | Same size in Chromium already; icon redrawn — needs Eduardo's device check |
| 32 | Card tags flying when moving across cards | FUNCTIONALLY TESTED | Diagonal sweep test: tags move ≤3 px with the card |
| 33 | Pop-up effect in more places | IMPLEMENTING | Added to achievements cards (CSS only, not hover-checked) |
| 34 | No dead / eating snakes in photos | IMPLEMENTING | 98 flagged, 41 replaced, 56 removed, 5 eating replaced; ~160 non-iNaturalist photos only partly checked |
| 35 | Opening photo = the species' card photo | FUNCTIONALLY TESTED | 9 species switched, 11 already matched |
| 36 | Pampas Lancehead big photo ≠ card photo | IMPLEMENTING | Cause: old saved photos on the device; v6.49 clears them when photos change — needs Eduardo's check |
| 37 | iPad bugs | IMPLEMENTING | No errors found in iPad emulation; real iPad not checked |
| 38 | Memory: Eduardo measured 700 MB (1 Dec); target ~100 MB | IMPLEMENTING | v6.49 trims weren't enough. Now: only the cards on screen kept in the page, big data moved out of the page, map/images freed when hidden. Merged with F5 (1 Dec): renderer private memory after load + 300 cards + map open/close: desktop 336 -> 279 MB, iPad 345 -> 268 MB (Chromium probe, median of 2). Still far from 100 MB |
| 39 | Install page redesign, better colours site-wide | IMPLEMENTING | Install page done with screenshots; colour audit only partly done |
| 40 | App looks like a real app | IMPLEMENTING | Installed-app look done; Google Play is Eduardo's |
| 41 | Huge QA/mobile briefs (bottom navigation, click-every-button audit) | NOT STARTED | Not started |

| 41b | "Add another account" opens sign-in straight away, no reload | FUNCTIONALLY TESTED (waiting for Eduardo) | v6.53 live: sign-in opens in ~10 ms with no reload (test 34/34). One quick reopen remains AFTER the new account signs in, so the list loads for that account. Waiting for Eduardo to try it |

## C. 3D
| # | Request | Status | How it was checked / what's left |
|---|---|---|---|
| 42 | Slither smoothly, no stop-and-reset | IMPLEMENTING | Head spin fixed (147° bend → 5°); a small blip remains |
| 43 | Correct head shapes, colours, patterns, eye colours for every species (check online) | IMPLEMENTING | Eduardo (1 Dec): still wrong, e.g. corn snake. Round 2 running: corn snake + 40 famous species. Before that: 30 of ~4,243 checked against 6 photos each, 19 fixed (incl. Sanzinia). Copperhead hourglass, puff adder chevrons, rattlesnake diamonds still wrong |
| 44 | Smooth Green Snake: white belly, smaller eyes | IMPLEMENTING | Rendered side by side with photo; not seen on a real graphics card |
| 45 | 3D too laggy; slow to respond to every button (open, mouth, slither, habitats, quality…) | FUNCTIONALLY TESTED (partly) | v6.54: Night/Habitats/Quality click 12–20 s → 1 ms, Reset picture 5.1 → 0.7 s, See it eat 16 → 6 s (measured, software graphics). Still slow: building the scene on open (3–17 s) — next step: split the build into chunks |
| 45b | 3D glitches: card labels show through the 3D view; title text highlighted blue | IMPLEMENTED (v6.54) | Blue selection gone (64/467 selected chars → 0). See-through: canvas now fully opaque (0 of 482,220 pixels transparent) and floating tag layer hidden while 3D is open — couldn't reproduce the see-through here, Eduardo must confirm on his computer |

## D. Plus, ads, photos
| # | Request | Status | How it was checked / what's left |
|---|---|---|---|
| 46 | SnakeList Plus €4.99/year, no €0.21 | FUNCTIONALLY TESTED | Page test |
| 47 | Move off Firebase Extensions to supported functions | FUNCTIONALLY TESTED | 23 function tests; Eduardo deployed them (1 Dec) |
| 48 | Stripe webhook + signing secret | IMPLEMENTING | Eduardo is doing it (steps given) |
| 48b | Test checkout button for an admin test account | IMPLEMENTING | v6.52: opens for accounts in Firestore admins (test 2/2 + full checkout test passes); Eduardo to retry |
| 48c | Google sign-in reaches Firebase (shows errors instead of failing silently) | IMPLEMENTING | v6.52 shows the Firebase error; likely cause: Google client ID belongs to another Google Cloud project — must be allow-listed in Firebase's Google provider |
| 49 | Test a sandbox payment, renewal, cancellation for the right account | NOT STARTED | After 48b |
| 50 | Live payments | NOT STARTED | Only after 49, Stripe account in a parent's name |
| 51 | Cookie choice (Accept/Reject/Manage), no ads before consent | IMPLEMENTING | Tests with a fake Google pass; Google's EU message must be published in AdSense (Eduardo's dad) |
| 52 | Photos that can't be used with ads | IMPLEMENTING | 21 replaced; 1,028 waiting for permission (their pages ad-free); messages ready; decision A/B for the main page pending |

## Test notes
- `tests/data-safety.js` and `tests/previews.js` fail since 1 Dec on the live site too: they were written for before Christmas started (they expect no Christmas files). They need their clock pinned to November; not a SnakeList bug.
