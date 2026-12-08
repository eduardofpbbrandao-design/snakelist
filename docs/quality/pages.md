# Other pages - quality pass (v6.98 overhaul, area `pages`)

Scope: every page/route except the ones other helpers own (home grid, filters, map toolbar, navigation shell, loading/opening, Cabin, sightings, species pages).
Tested on the worktree served locally (UTF-8 server, port 9009), `index.html` (built from `snakelist-synced.html` by `build-site.py`), Chromium via Playwright,
phone 390x844 and 320x844 (isMobile, touch) and desktop 1366x900. Evidence: `docs/evidence/pages-v698/<page>-before|after-<phone|desk|w320>.jpg`.

Date checked: 8 Dec 2026 (the app is in its live Christmas 2026 state, Door 8 open).

## Summary table

| Page | Problems found | Root cause | Fix | Tests | Remaining issues |
|---|---|---|---|---|---|
| Camera / identify (tab) | On phones the first-visit offer "How the camera works - and staying safe - in a 30-second guide. [Show me] [x]" stood one word per line in a 50 px column, 208 px tall, covering the step cards (same offer shows on Map and Cabin) | `.sl-tour-tip` is `position: fixed; left: 50%` with only a `max-width`, so its shrink-to-fit width was limited to the right half of the screen (195 px) | `width: max-content` (still capped by the existing `max-width: calc(100vw - 32px)`) + `flex: 1 1 auto; min-width: 0` on the text | interact.js `cam@390`: span 50x208 px -> 197x57 px (3 lines), FAIL -> PASS; desktop unchanged (438x19); no console errors | none |
| Tutorial / tour (welcome) | On phones the photo credit ("Asian Vine Snake - Photo: Eric Lopes, CC BY-SA 4.0 (iNaturalist)") was printed over the SnakeList wordmark in the welcome photo | both the credit (`.tour-photo small`, bottom-right) and the wordmark (`.tour-logo`, bottom-left) are pinned to the bottom of a 358 px wide photo | at <= 640 px the credit moves to the top-right of the photo (`top: 6px`, right-aligned, wraps inside the photo); desktop unchanged | screenshots tour-before/after-phone; interact.js: welcome appears on a first visit after the level chooser, "Skip for now" works, does not come back after reload (PASS before and after); tests/tutorial.js | none |
| 3D viewer page UI (phone) | The toolbar chips stood in 5 rows (Compare photo / See countries; See more; Open mouth, See it eat, Slither; Reset, Night; Show more) and covered 284 of the 740 px view (38%). When "Show more" was open its "Show less" button was see-through over the scene | v6.79 phone rule forced a line break element (`.sp3d-br { display: block }`) between every group, and 44 px chips; the `[aria-expanded="true"]` rule (transparent) outranked the phone card background | phone only: line breaks off, 6 px gap, 38 px chips (13 px text); expanded "Show less" gets the card background like its neighbours. Same buttons, same order, same dropdown | measured bar height 284 px -> 142 px of 740 (38% -> 19%); "See more" menu still opens at the left edge, fully on screen (dom check); interact.js 3d@390/1366: opens from a card, has back, back closes, no console errors (PASS before and after) | a `display: contents` variant (3 rows) was tried and rejected: it revealed the hidden Normal/Anatomy/Size segment and pushed the "See more" menu off-screen |
| Account / sign-in screen | At 320 px "Forgot password?" was cut off at the right edge of the screen | `.signin-links` row is `nowrap` with two `white-space: nowrap` links that need ~330 px | `#signin-page .signin-links` may wrap (`flex-wrap: wrap; row-gap: 8px`); at 390 px and desktop it is unchanged (one row) | signin-before/after-w320; interact.js: sign-in opens while offline with no script errors (PASS); tests/add-account.js | none |
| Christmas event panel ("Events") | While the event is live the panel said "Starts Tuesday, December 1, 2026 ..." (a past date) | `events/countdown.js heroHtml()` used "Starts" for every public state | "Started" when `st.open`, "Starts" before | xmas-hub-before/after-phone; tests/christmas-r4.js, tests/events.js | none |
| All About Snakes (about-snakes/) | Its site menu had no Install and no Support link, unlike every other standalone page (About creator, About SnakeList, Install, Privacy, Terms, Support) | `tools/about-snakes/page.src.html` header predates the Support page | Install + Support added to the source header; `build-site.py` regenerates `about-snakes/index.html` | about-snakes-after-phone/w320 (menu wraps to 2 lines, as on the other pages); link crawl 0 dead; tests/about-snakes.js | none |
| Quiz (tab) | none found: level cards, map/typed questions, answers, Leave/Redo/Change difficulty all fit at 320/390/1366; no console errors | - | - | tests/feat-journal-quiz-cam.js; interact.js quiz (see note) | my own quick check of "answer buttons" is not reliable: Easy can open a typed-country question with no buttons (FAIL on those runs is the test, not the app). The USA tint on the desktop quiz map is the mouse hover left by the test click |
| Achievements / trophies | none: opens, trophy cards open into their detail page with Back, category chips scroll sideways | - | - | tests/achievements-v680.js; interact.js | - |
| Settings | none: all 6 tabs open, Dark theme persists after reload (`snakelist.theme`), no console errors | - | - | interact.js; tests/text-size.js, settings-share-idea.js | - |
| SnakeList Plus | none: "Coming soon" everywhere, no checkout; Back button | - | - | tests/plus-account.js, plus-checkout.js | - |
| Support (support/, donate/ -> support/, support/thanks/) | none: Coming soon, no payment; no overflow at 320 | - | - | tests/support-page.js | - |
| About SnakeList, About the Creator, Install page, Privacy, Terms | none (the only wide elements are the intended sideways-scrolling section menu and photo strip) | - | - | about-snakelist.js; overflow check at 320/390/1366 | - |
| News / updates popup | none: never visible during the opening (checked every 0.5 s on a fresh first visit) | - | - | interact.js; tests/update-check.js, prompt-gate.js | - |
| Install prompt (app) | none | - | - | screenshots | - |
| Advent calendar / Christmas page (christmas/) | none found in the door panel / hub | - | - | christmas-r4.js | - |
| New Year page | not visible until the event (fake-clock tests only) | - | - | newyear.js, newyear-g32.js, newyear-observatory.js | not screenshotted live (only reachable with the test clock) |
| Dev pages: snake-sizer.html, tick-sizer.html, logo-lab.html, design/logo-proposal-2/logo-choice.html | no viewport meta, no way back (980 px layout on phones) | internal design tools | left as they are | - | not linked from the site; the lead may want `noindex` on them |

## Not changed on purpose (needs a decision by the lead / Eduardo)
- The bright fill green `--gold-fill: #58b351` (Start Quick Tour, Show me, "Now on v6.97", the settings sliders, the Install button) is the app-wide brand fill, used by the home/shell too. The sign-in page uses the darker `--gold` green. Making them one green is a global change outside this area.

## Links
- Static crawl (`<a>/<link>/<script>/<img>` in index.html, about, about-snakelist, about-snakes, install, privacy, terms, support, support/thanks, donate, christmas, species/index): 4,895 unique internal links, 0 dead (the 32 "misses" are JavaScript string templates).
- Rendered crawl (app + Settings tabs + news popup + the 8 standalone pages): 274 unique links, 0 dead internal links.

## Changes (all small, grouped by place)
`snakelist-synced.html` (every changed line carries a `v6.98 pages` comment):
1. CSS `.sl-tour-tip` (+ new `.sl-tour-tip > span`) - tutorial block, just after `.tour-callout.tour-sheet .tour-arrow`.
2. CSS `.tour-media .tour-photo small` phone media query - after `.tour-media .tour-logo .sl-title`.
3. CSS `#signin-page .signin-links` - sign-in page block.
4. CSS 3D viewer phone block `@media (max-width: 640px)` after "phones: no solid panel over the small view": `.sp3d-br` none, bar gap, chip size, expanded `.sp3d-morebtn`.

Other files: `events/countdown.js` (`heroHtml` whenLab), `tools/about-snakes/page.src.html` (header nav) -> `about-snakes/index.html`, `index.html` (generated).

## Tests (before -> after)
Existing `tests/` for these areas, run against the worktree (PORT=9009). "Before" = base commit (note: the runs from newyear-g32 on overlapped my first CSS edits; none of those tests touch the changed rules).

| Test | Before (pass/fail) | After (pass/fail) | Note |
|---|---|---|---|
| tutorial | 42/0 | 42/0 | |
| achievements-v680 | 82/0 | 82/0 | |
| feat-journal-quiz-cam | 67/0 | 67/0 | |
| add-account | 30/4 | 32/2 | pre-existing: "framenavigated" and "A's things are stashed exactly (sl-photo-chosen, sl-sj-records)"; not in this area |
| plus-account | 53/0 | 53/0 | |
| plus-checkout | 80/0 | 80/0 | |
| support-page | 68/0 | 68/0 | (rewrites docs/evidence/support-v694 PNGs when run - reverted) |
| about-snakelist | 72/0 | 72/0 | |
| about-snakes | 90/0 | 90/0 | |
| newyear | 64/0 | 64/0 | |
| newyear-g32 | 50/0 | 50/0 | |
| newyear-observatory | 54/1 (my 900 s timeout killed it) | 59/0 (1800 s) | |
| christmas-r4 | 77/0 | 77/0 | |
| signin-advent | 16/0 | 16/0 | |
| settings-share-idea | 43/2 | 53/1 | pre-existing: the exact tab-text check fails (tabs are the right six, checked by my own test); "Have an idea?" tip is timing-flaky |
| text-size | 400/0 | 400/0 | |
| prompt-gate | 9/0 | 9/0 | |
| update-check | 10/0 | 10/0 | |
| events | 159/0 | 159/0 | |
| consent | 62/0 then crash at line 206 (`#ss-ck` not visible) | 62/0, same crash | pre-existing crash. Two after-runs stopped earlier at line 100 (cookie bar not visible within 5 s on the phone); an instrumented run and a 4th run passed that step - timing-flaky, it also does not involve any rule I changed |
| viewer3d-v679 | not run: hard-coded port 8987 + species pages (species helper's area) | - | |

My own checks (`interact.js`, scratchpad): camera offer readable FAIL -> PASS; everything else PASS before and after (3D open/back/close at 390 and 1366, settings 6 tabs + Dark persists after reload, a trophy opens, sign-in opens offline without script errors, news never during the opening, tutorial skip sticks after reload).

## Features inspected
Quiz (level cards, Easy typed-country + map question, Submit/Submit markers, Leave/Redo/Change difficulty, answer feedback), Camera / identify (intro, location step, photo step, safety note, first-visit guide offer), 3D viewer UI (open from a card, header with Mark Seen / See more info / close, toolbar, See more menu, Show more/less, hint, full-screen button, back closes), Achievements (summary, showcase, Event trophies, category chips, filters, rarity, search, trophy detail with Back), Settings (Display, Language & Region, Account, Accessibility, Notifications, About & Help; theme persistence), Account / sign-in (Google, email, password, create account, forgot password, remember me, Plus row, offline), SnakeList Plus page (Coming soon, no checkout), Support page + donate redirect + thank-you page (Coming soon, no payment), All About Snakes, About SnakeList, About the Creator, Install page and the in-app install prompt, Privacy, Terms, Christmas page (christmas/), Events panel (Christmas hub), Advent calendar door panel, New Year (via its tests), tutorial welcome / quick tour / skip, Level chooser (first visit), news / every-update popup (incl. never during the opening), site menus and footers, dead links (static + rendered crawl), dev pages (snake-sizer, tick-sizer, logo-lab, logo-choice).
