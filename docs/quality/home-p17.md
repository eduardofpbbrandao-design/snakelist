# Homepage, presentation round P17 (16 Dec 2026), "home" helper

| Component | Class | Reason (one line) |
|---|---|---|
| Opening (clip / photo wall -> one photo) | KEEP + POLISH | No reload or restart found in frame-by-frame recordings; the one real gap to the brief (the first visit always ended on the same photo) is fixed |
| "Show all" beside "Show 60 more" | REBUILD (internals) | It froze the page for ~23 s on the whole list, and silently drew only ~2,730 cards of a longer list |
| Results count line | POLISH | Now says what the numbers are: in SnakeList / matching / on screen |
| Tour welcome count | POLISH | Said "all 4,273 snake species of the world" (that total includes 175 extinct and fossil species) |
| Snow (whole-screen layer behind the page) | POLISH | Wide snowless patches around the top; froze in mid-air and lagged in steps while scrolling |
| Page brightness while scrolling (light theme) | KEEP | Not reproduced: the page colour is the same at every depth (see P17-DARK) |
| Panels in the first minute | KEEP | Only one major panel at a time already (level chooser, then the tour welcome) |

## P17-OPEN - opening "refreshes ~20 times"
- **Method:** Playwright video (fresh profile, 16 Dec so Christmas is on) at 1366x768, 1920x1080 (scrolling), 390x844 phone, plus 4x CPU slow-down; a MutationObserver from the first byte logged every class/src/hidden change on html/body/intro/hero, every grid redraw and every scroll jump; frame-to-frame pixel difference at 10 fps to count visible jumps.
- **Findings (honest):**
  - No reload of the page, no second start of the opening, no scroll jump, the list is drawn once (one grid redraw at ~0.75 s, under the opening). `location.reload()` exists only behind account switch / backup restore / explicit buttons.
  - First visit (with the v2 opening clip, owned by the "videos" helper): dark green + snow -> clip (3 photos) -> clip fades to its dark-green logo, which then **stands still ~3.5 s** before the logo glides onto the photo. That still logo screen after the photos looks like a second opening/loading screen - the most likely "it starts again" moment. Not changed by me (the clip may be removed by the videos helper; without it the photo-wall path below runs).
  - Returning / no-clip path: dark green (~1 s) -> wall of 8 photos with the logo -> crossfade -> one photo. Matches the brief ("several photos, smooth transition, one photo"). Small pop-ins seen: the pine corners appear when their SVG arrives (~1 s), the Santa hat on the logo a frame after the logo. Left as is (Christmas files, low value, risk the day before).
  - On a fresh tab the browser shows white until the 14 MB page's first paint (0.3-0.6 s) - a browser blank, not a page flash.
- **Change:** the very first visit now opens on a **random** photo of the licensed hero set (`SL_HERO_PHOTOS`, 14 photos) - it was always the Amazon Tree Boa. Block `P17-OPEN` in `snakelist-synced.html`. Nothing depends on the opening clip. `tests/opening-final.js` updated (it asserted the old fixed first photo).
- **Evidence (before):** `docs/evidence/home-p17/open-before-firstvisit-clip-1366-strip.jpg` (4 fps), `open-before-wall-1366-strip.jpg` (10 fps), `open-before-wall-390-strip.jpg`.
- **Unfinished:** no "after" strip of the opening (only the photo choice changed; the frames are otherwise identical). The clip's 3.5 s still logo is for the videos helper / lead to decide.

## P17-DARK - "homepage turns too dark when scrolling down" (light theme)
- **Checked:** wheel-scrolled the whole list at 1366, 1920 and 390 (video + mean luminance per frame), screenshots every 800 px to the footer, light theme with a light device and with a dark device + light theme chosen. Page background stays `#d6e7c9` (the v6.68 fix `sl-bg668-css` is intact); no fixed overlay or gradient darkens; luminance only drops where photos fill the screen.
- **Only dark moment found:** the opening photo's own dark green (`.sl-hero` background `#0f2a17`) during the 0.5 s glide from the photo into the list, and `html.sl-on-hero` (dark green under the photo screen) which stays set if the list is reached by dragging the scroll bar instead of the glide. Not changed: intentional, and I could not show a darker page.
- **Status:** NOT REPRODUCED - please ask Eduardo where exactly (device, which part of the page, photo of it).

## P17-SNOW
- **Root causes:** (1) the whole-screen snow behind the page cut a snowless rectangle around *every* button, link, input and focusable element - including the 840 px logo heading, the event banner, the search box, inline text links and every card button: **49 %** of a 1366x768 screen at the top of the list had no snow. (2) While scrolling, the flakes were frozen in mid-air (`draw(S, 0)`) and redrawn only every other frame while being carried with the page, so they lagged behind the page in steps and "stopped snowing" during the scroll. (3) Measuring every button of every card (thousands after Show all) every 300 ms during a scroll.
- **Change** (`tools/christmas/xmas.js` -> `christmas/xmas.js` via `tools/build-christmas.py`): gaps only for button-sized boxes (<= 420x72, no headings, no inline links) outside the species cards (cards cover the snow anyway); while scrolling the flakes keep falling and are drawn every frame. Unchanged: behind the page (z-index -1), `pointer-events: none`, reduced motion (still flakes), the snow switch, the density.
- **Evidence:** `snow-gaps-before-after-1366.jpg` (red = no snow: 49 % -> 25 % of the screen), `snow-before-1366-snowlayer-only.jpg` / `snow-after-1366-snowlayer-only.jpg`.
- **Tests:** home-p17 D (pointer-events none, behind the page, rule present). Smoothness only judged in headless Chromium (software rendering) - needs a look on a real screen.

## P17-SHOWALL
- **Problem/causes:** "Show all" existed only for narrowed lists. On the whole list (forced) it took **22.8 s** with long tasks up to **1.25 s** (page frozen). Causes: (1) the shown cards were listed in `#page-style` as `#grid .card[data-id="..."]` - the browser tries every such rule on every card: one restyle with all cards shown measured **799 ms** (an id-based rule: 58 ms); (2) after each redraw a Christmas/tag script ran one `querySelectorAll` per card (4,000 searches); (3) 22 redraws of 200 cards; (4) **a hidden bug:** the browser accepts at most 8,192 selector parts in one rule, so one `{display:flex}` rule for 4,273 cards silently showed only ~2,730 of them (also for any narrowed list over ~2,730).
- **Change** (block `P17-SHOWALL` in `snakelist-synced.html`): on the website each card gets `id="slcard-<data-id>"` the first time it is shown and is named `#slcard-x.card[data-id]` (same weight as before, so every hiding rule still wins/loses the same); inside claude.ai nothing on the synced cards is touched (old selector); display rules in blocks of 1,000; chunks grow 200, 400, 800, 1600; the tag marker searches the grid once; the favourites/tag layer skips light (far-off) cards before measuring; the light-cards parser reads the new selectors. The button now shows beside every "Show 60 more".
- **Numbers (1366x768, built page, headless):** Show all 22.8 s -> **6.3-7.6 s**; longest task 1,253 ms -> **692-1,233 ms**; all **4,273/4,273** cards visible (before: ~2,730 would have shown). Scroll after Show all, 100 px wheel steps: median frame 66 ms (headless software rendering; default 60-card list: 33 ms in the same setup). Not as smooth as the short list - acceptable for a "show everything" action, not for daily use.
- **Evidence:** `showall-after-buttons-1366.jpg`, `showall-after-buttons-390.jpg`.

## P17-COUNT
- **Data:** 4,273 cards = 4,098 living + 175 extinct/fossil (`SL_COUNTS`, computed from the cards; matches `about/stats.json`). All 4,273 ids are unique and all are listed with no filter on (default list includes the extinct ones). Taxonomy: every species links to The Reptile Database (`data/sci-status-rdb.json`), new species were last checked on 4 Dec 2026 (`data/new-species.json`), but there is **no Reptile Database release/version date** in the data - so no date is shown.
- **Line now** (computed each redraw, leading number = species listed, so the existing tests still read it):
  - whole list: `4,273 species in SnakeList (4,098 living, 175 extinct) · showing the first 60` / `... · all shown`
  - narrowed: `49 species match · 4,273 in SnakeList` (+ `· showing the first 60` when longer)
- Tour welcome: "all 4,098 living snake species of the world" (from `SL_COUNTS.living`).
- **Evidence:** `count-after-1366.jpg`, `count-after-390.jpg` (before: "4,273 species (4,098 living, 175 extinct) · showing 60").

## Panels in the first minute (new visitor, 1366x768)
Recorded 90 s with fixed/dialog detection every 3 s: photo screen -> level chooser with the cookie choice inside it (one panel) -> after a choice, the tour welcome (one panel). The Christmas event banner is part of the page, not a popup. Never two major panels at once: no change.

## Tests (one at a time, PORT=9304, built page)
See the commit message / lead report for the final numbers of: home-p17 (new), shell-v698, ux-v706, mobile, xmas-v699, ui-v704 parts 1-4, new-filters, opening-final.
