# SnakeList - surface inventory and design audit (5 Dec 2026, H1-H4, H25, H26)

Made by opening and clicking everything in a real browser (Chromium via Playwright, the built website page,
light and dark, Christmas on and off, 1280x800, 390x844, 320 wide, 820x1180 tablet, 1920 wide).
Screenshots: `scratchpad/design/` (before/after side-by-sides `sbs-*.png`) - the paths are listed in the final report.

Owner column: DESIGN = this pass (global design system, homepage, checklist, shared panels); other helpers own the
inside of their features (MAP, OPEN = opening/photos, 3D, XMAS, NY, PLUS, FEAT = sightings/quiz/camera/achievements/
species pages, VID). DESIGN still gives their panels the shared tokens (scrim, card, title, close button, buttons).

## 1. Every surface

| Surface | How you get there | Controls checked | Owner |
|---|---|---|---|
| Opening (photo, wordmark, Scroll to continue) | first visit / reload at top | scroll, cue button, photo credit | OPEN |
| Header | top of the app | Install the app, SnakeList Plus, Sign in / account chip, Report (bug/idea), Share, Tutorials & help, Full screen, Christmas music (Christmas only), Settings, version pill (What's new), About creator, Bookmarks, species A-Z / country / family links | DESIGN (Plus chip: PLUS, Bookmarks: MAP, music: XMAS) |
| Plus note on the home page | under the header | See Plus, Not now | PLUS (placement: DESIGN) |
| Event banner (Christmas countdown) | above the tabs in December | arrow -> Christmas event | XMAS |
| Nav tabs | under the header | Species Checklist, Christmas Cabin (Dec), My Sightings, Want to see, Following, Map, Quiz, Camera (+ More menu when they don't fit) | DESIGN (Cabin: XMAS, Map: MAP, Quiz/Camera: FEAT) |
| Seen counter row | above the search | Snakes seen N of 4,273, Achievements, Share my sightings | DESIGN (Achievements panel: FEAT) |
| Search | checklist | type, clear, suggestions | DESIGN |
| Filters | checklist | Snake family (type chips with photos, See all families), Location (continents, country / state / city pickers, native/introduced), Habitats (photo chips, sub-habitats, Show all), Characteristics (trait search, colour/pattern chips, Venomous, Non-venomous, Constrictor, Non-constrictor, Snake eater, adult length min/max + units + unknown), Other filters (Popular ... Low risk, New species help), Conservation status (IUCN chips, loads on open), My lists (Following, Want to see, My sightings, Not seen, Picked for you, Edit, Refresh); active-filter pills + Reset all filters | DESIGN |
| Results header | checklist | N species - showing 60, Sort by menu (keyboard too), View filtered species on map | DESIGN |
| Species cards | checklist + list tabs | photo (opens viewer), name / scientific name (species page), bell (Follow), Want to see, tags (filter by tag), Mark Seen / Seen, See more info, 3D, Description + photo (seen cards), status tags | DESIGN (viewer: OPEN, 3D: 3D, See more info panel / species page: FEAT) |
| Empty states | search with no match, empty Following / Want to see / My Sightings | Show me buttons (G18) | DESIGN |
| Back to top | after scrolling | round green button, middle bottom (Eduardo, v6.28) | DESIGN |
| Footer | bottom of the list | made by, links, Install app, About, Privacy, Terms, Cookie choices | DESIGN |
| Settings | gear | tabs Display, Language & Region, Account, Accessibility, Notifications, About & Help; theme, open-in, brightness, full screen, cursor studio (Plus), previews | DESIGN (cursor studio: PLUS) |
| Sign in / create account | Sign in | Google, email + password, create account, forgot password, remember me, back to the list | DESIGN |
| Account switcher | account chip when signed in | switch / add account, Plus badge | PLUS + DESIGN |
| Tutorial / help | ? button | Quick tour, Full tutorial, short guides, Skip | DESIGN |
| What's new | version pill | list of versions | DESIGN |
| Install | Install the app | steps, Got it, step-by-step guide link | DESIGN |
| Report a bug / idea | speech-bubble button | type chips, text, Cancel, Send | DESIGN |
| Share | share button | copy link, copy text, TikTok ... Email | DESIGN |
| Toasts / nudges | after actions | undo bar, follow toast, sync toast, "See snakes from <country>" nudge, offline pill, cookie bar | DESIGN (shape), nudge content: MAP |
| Map, Near me, bookmarks | Map tab | - | MAP |
| Sightings journal, quiz, camera ID, achievements, species pages | their tabs / buttons | - | FEAT |
| 3D viewer | 3D on a card | - | 3D |
| Christmas cabin, Advent, logo, snow | Christmas Cabin tab, event banner | - | XMAS |
| New Year lounge | New Year preview | - | NY |
| Plus page | SnakeList Plus | - | PLUS |

## 2. Problems found (by me, not from the request list) and what happened to each

| # | Where | Problem (before) | Status |
|---|---|---|---|
| P1 | Palette | Night mode was the v6.58 "fresher" green; the original forest green (#256846 > #1F5A3A > #17472d > #0e2f1e) is in git history (pre-v6.58) and is what Eduardo preferred | FIXED - original night palette restored as tokens |
| P2 | Contrast | Filled green buttons/pills (See more info, Seen, Got it, Send, Sign in, counts) were white on #58b351 = 2.6:1 (WCAG AA needs 4.5:1) | FIXED - one primary green #3f7d43 (the original v1 forest ink) = 5.1:1; night: #8fd46c with dark words |
| P3 | Header | Nine controls in one row and "Install the app" was the loudest thing on the page (big filled green) | FIXED - Install is an outlined secondary pill; Sign in is the one primary; icon buttons one size |
| P4 | Header, phones | The settings gear wrapped alone onto a second line under the other buttons | FIXED - designed two rows: Install + Sign in, then the round icon buttons spread evenly (full screen left out on phones) |
| P5 | Nav, phones | Tabs were a sideways strip: 2.5 of 7-8 tabs visible, the rest hidden off the edge with no hint | FIXED - every tab visible in a 4-column grid with icon + label, active tab tinted |
| P6 | Filters | Seven big accordion boxes in two columns (about 200 px on desktop, 350 px on phones) before the first snake | FIXED - one row of filter buttons; the open one becomes a full-width panel with its own header; counts on the buttons |
| P7 | Cards | The photo was a thin 2.2:1 strip cut from a 3:2 photo (heads and tails cut off) | FIXED - the whole 3:2 photo; badges and tap areas follow (SL_PHOTO_AR 1.5) |
| P8 | Cards | Scientific names and tags in a typewriter (monospace) font | FIXED - scientific names in serif italic, tags in Inter |
| P9 | Cards | "See more info" (filled) competed with "Seen" (filled): a seen snake didn't stand out; the row left a gap on the left and the 3D button floated | FIXED - Mark Seen / See more info (tinted) / 3D in one even row; only Seen is filled |
| P10 | Cards | Status tags were two-colour sweeps (rust into green, purple into green); white on peach in night mode was unreadable | FIXED - one solid colour each, white words AA in both themes |
| P11 | Cards | A type tag "Other" on hundreds of cards said nothing | FIXED - left off the card (still in the Type filter) |
| P12 | Dialogs | Three different scrims (35 %, 45 %, 72 % black), Install and Report had no close button, close buttons 34 px (under the 44 px touch size), title fonts/sizes differed | FIXED - one scrim token, one card (radius 16, shadow 3), one serif title, one 40 px (44 px touch) close button added to Install and Report |
| P13 | Dialogs | The X in Share / Settings / Achievements was an empty circle once the close button was re-styled (svg without size) | FIXED (found while testing this pass) |
| P14 | Toasts | Nudges were dark green gradient boxes, undo/follow toasts another shape, close 28 px | FIXED - one shape/shadow, solid surface, 36/44 px close |
| P15 | 320 px | The search box pushed the page 8 px wider than the screen | FIXED |
| P16 | Wide screens | Header stacked the Plus note under the words: the list started ~110 px lower than needed | FIXED - two columns at >= 1024 px |
| P17 | Opening | "Scroll to continue" stays drawn over the app when the page is moved to the app without the opening's glide (e.g. a script/deep jump) | NOT MINE - noted for OPEN |
| P18 | Nudge | "See snakes from <country>" sits over the bottom-left card's buttons until closed | NOTED for MAP (dismissible, restyled only) |
| P19 | Back to top | On phones the centred button covers the middle of the card under it (Eduardo chose the middle, v6.28) | KEPT (Eduardo's choice) |
| P20 | Bookmarks | The round bookmark button in the top-right corner covers the top-right card's Want to see while scrolling | NOTED for MAP (G22 owner) |
| P21 | Conservation filter | Offline: "Couldn't load the Red List statuses (no connection?)" - honest, but the chips stay visible greyed | OK |
| P22 | Empty states | The "Show me the ... button" (empty My Sightings / Want to see) and "Clear search" (no results) used `.sl-btn`, whose styles only exist in the switched-off design preview - they showed as bare grey browser buttons | FIXED - `.sl-btn` is an alias of the system button |
| P23 | Keyboard | The Sort button had its focus ring removed (`outline: none !important`) | FIXED - 3 px focus ring |
| P24 | Photos | A card photo that fails to load (offline/blocked) left an empty grey box | FIXED - a quiet picture icon shows under the photo |
| P25 | What's new | Opening it can also pop an achievement celebration that takes the focus; the first Esc closes the celebration, the second the panel | NOTED for FEAT (achievements) |
| P26 | Big monitors | At 1920 px the list stayed 1280 px wide (300 px of empty page each side) | FIXED - 1560 px, five photos a row, from 1680 px |
| P27 | Status tags | A stray "Fossil - NNM years ago" tag was drawn in the top-left corner of the page (over the header): when a card's last tag was hidden, its empty 0,0 box was used to place the extra tags | FIXED - placement uses the last tag that is actually drawn |
| P28 | Header, phones | The browse links (A-Z, countries, families) wrapped over three lines and the wordmark touched the icon row | FIXED - one line that scrolls sideways, 10 px under the buttons |

## 3. Seasonal isolation (H2)
Checked every rule in `christmas/xmas.css`, `events/events.css`, `events/newyear.css` and the app file: all seasonal rules are
under `html.xm`, `html.sl-ny`, `body.xm-*`, `body.sl-lounge-on` or their own class names, and their colour variables are
namespaced (`--xm-*`, `--xr-*`, `--xp-*`, `--x5-*`, `--slp-*`). With `?christmas=off` the html has no `xm` class and none of
those rules match. The design system's tokens (`--sl-*`) never mention a season.
