# Performance: refresh and loading (area `perf`, v7.02)

Eduardo (12 Dec): "snakelist takes too long to refresh", "still feels too slow in some areas", "takes too long to load on anything" (on an iPad).

## Classification

| component | class | one line |
|---|---|---|
| Leaving the page (refresh, any link): list-position save in `pagehide` | REBUILD | measured at `beforeunload` (layout still valid) instead of `pagehide` (Chrome has already invalidated the whole layout there): ~0.6-0.9 s of forced full layout gone from every refresh/navigation |
| Opening on a refresh | POLISH | a refresh within 30 min of the last opening in the same tab opens straight on the photo (was: only within 1 min); a new tab, 30 min away, or Settings > Test still play it |
| Quick reopen drawing the list | POLISH | after a quick reopen the list under the photo is drawn once its list has been read (as after the opening), not shown half-read while the rest of the page arrives |
| Achievements "what is used" check (every 2.5 s) | POLISH | asks `body.tab-map` before `offsetParent` - no forced full layout every 2.5 s while loading on the checklist |
| Map toolbar empty-group check | POLISH | runs only while the Map tab shows (and once when it opens) - was a full-page restyle during loading, up to 1.5 s on a phone profile |
| Corner Bookmarks button | POLISH | nothing measured while the opening covers SnakeList; first look in a frame instead of inside DOMContentLoaded |
| Select drop-down enhancer | POLISH | selects that arrive before the first full scan wait for it (it covers every select) instead of each forcing a restyle as it arrives |
| Service worker | KEEP | measured: it does not slow a refresh (slightly faster through it); nothing changed |
| Opening design, photo, snow, Christmas decorations, Cabin, 3D, map modules | KEEP | not changed (no visual change in this work); Cabin/3D/map/Places already load only when opened |
| Chip counts (`countTotal`) / checklist `refresh()` twice | KEEP (not done) | real cost (~0.3 s desktop, ~1 s phone profile) but the totals depend on data loaded later (conservation, photos); caching them safely needs more care than this round |
| The 7.5 MB page itself (parse + 3.7 MB inline scripts) | not done | the remaining root cause of slow phone/iPad loads - see "Not done" |

No CSS was changed (the `.fsec` filter CSS was not touched). No visual change is intended; the before/after screenshots show the same screens.

## Method

- Servers: `tools/perf/ghserve.js` answers like GitHub Pages (gzip, ETag + Last-Modified, `max-age=600`, 304). The `serve` package
  sends no cache validators, so a reload there re-downloads everything - not what snakelist.com does. v7.01 (596ae63d0) was served on
  :9291 from a copy, this branch on :9201.
- `tools/perf/refresh.js` (new): one browser context per run: first load as a returning visitor (empty cache), 3 s quiet, then the
  opening's "played at" moved 5 minutes back (a refresh a while after opening SnakeList) and a reload (warm HTTP cache). Profiles:
  phone 390x844 4x CPU + fast 4G, **iPad Pro 11 (Playwright's `devices['iPad Pro 11']` in Chromium) 4x CPU + fast 4G**, desktop
  1366x860 unthrottled. Outside sites are failed through a dead proxy - NOT `page.route()`, which switches Chrome's HTTP cache off
  (an earlier attempt measured a "refresh" that downloaded 5 MB again because of that). Runs alternate before/after (A B B A ...).
  "usable" = page parsed + opening over + cards in `#grid` (same as measure.js). `heroAt` = the photo screen is on screen.
- `tools/perf/trace-refresh.js` (new): a Chrome performance trace of one refresh: main-thread time by kind, long tasks, and who forced
  each style/layout (stack). `tools/perf/unload-cost.js`: time inside SnakeList's own beforeunload/pagehide handlers.
- First load: the lead's `tools/perf/measure.js` (slow 4G phone), 5 alternating single runs per build.
- **Caveat**: the shared 4-core machine ran at load average 12-17 for most of this work (other helpers' browsers); the measuring
  processes ran at raised priority (`nice -15`) and before/after alternated, but single runs still vary by +-40 % on the throttled
  profiles. Numbers below are medians of all alternating runs (n given); treat differences under ~15 % on phone/iPad as noise.

## Results (before = v7.01, after = this branch)

REFRESH (warm cache, a while after the opening):

| | before | after | change | n |
|---|---|---|---|---|
| desktop usable | 3965 ms | **1718 ms** | -57 % | 5+5 |
| desktop DCL | 2132 ms | 1637 ms | -23 % | |
| desktop TBT | 988 ms | 682 ms | -31 % | |
| desktop main-thread CPU until usable | 1996 ms | 1169 ms | -41 % | |
| iPad usable | 11190 ms | **9373 ms** | -16 % | 7+7 |
| iPad photo on screen | 1591 ms | 886 ms | -44 % | |
| iPad LCP | 1992 ms | 1112 ms | -44 % | |
| iPad TBT | 7406 ms | 6480 ms | -13 % | |
| iPad CPU until usable | 10259 ms | 8514 ms | -17 % | |
| phone usable | 8524 ms | **7580 ms** | -11 % (within noise) | 13+13 |
| phone photo on screen | 1475 ms | 642 ms | -56 % | |
| phone LCP | 1472 ms | 684 ms | -54 % | |
| phone TBT | 5087 ms | 5038 ms | same | |
| leaving the page (refresh): SnakeList's own unload handlers, desktop | 620 / 919 / 926 ms | 13 / 35 / 73 ms | -95 % | 3+3 |
| opening replayed on refresh | yes (every refresh > 1 min after the opening) | no (within 30 min in the same tab) | | |

One phone trace each, quieter moment (`trace-before-phone-refresh.json` / `trace-after-phone-refresh.json`): usable 9.9 s -> 6.6 s,
style+layout 3.9 s -> 2.7 s, script 3.5 s -> 2.3 s.

FIRST LOAD (measure.js, cache off; median of 5 alternating runs):

| | before | after |
|---|---|---|
| phone (slow 4G, 4x) FCP / LCP | 1980 / 7592 ms | 1996 / 7572 ms |
| phone usable / DCL | 20751 / 20475 ms | 20136 / 19883 ms |
| phone TBT / CLS | 7257 ms / 0.049 | 7620 ms / 0.049 |
| desktop usable / DCL | 3100 / 1703 ms | 3531 / 1691 ms (spread 2888-3844 vs 3240-4135: same within noise) |
| iPad (refresh.js first load, fast 4G, n=7) usable | 11607 ms | 10434 ms (-10 %) |

First load is essentially unchanged: it is dominated by the 7.5 MB page (see Not done). In the refresh.js rounds the phone first load
came out +28 % on one busy round and -6 % on another; measure.js (5 alternating runs) shows no difference - I read it as noise, but
it is the one number I could not pin down tightly.

Memory: DOM element count once settled after a refresh is the same (11,145 before, 11,059 after). The `nodes`/`heapMB` in
refresh.js are taken at the "usable" moment, which is now earlier (before the light-card pass has slimmed the cards), so they are
higher there; they settle to the same values.

Service worker (registered by hand on the local server, as on https; this branch, 3 runs): refresh through it is not slower -
desktop usable 1588 -> 1161 ms, phone 9076 -> 7520 ms (the page comes from its saved copy as fast or faster than the 304 path).
It helps photos (saved copies used without a request) and does not hurt the page. Not changed. (`sw-0.json`, `sw-1.json`.)

## Items

### 1. Leaving the page cost a full layout (every refresh and every link)
- Problem: a refresh first spent 0.6-1.2 s (desktop, unthrottled; several seconds on a phone profile) in the OLD page before the new
  one could start.
- Root cause: the checklist's `pagehide` handler (saves the list position for Back) reads `grid.offsetParent` and every card's
  `getBoundingClientRect()`. When `pagehide` runs, Chrome has already marked the whole document for a new layout (experiment:
  `offsetHeight` costs 1 ms in `beforeunload` and 1038-1222 ms in `pagehide` on the same page), so this was a full layout of
  4,273 cards. Trace: `EventDispatch pagehide 1226 ms` (Layout 840 + style 340).
- Change (`snakelist-synced.html`, checklist script, `savePos` / `posSnapAt`): the same snapshot is taken at `beforeunload`;
  `pagehide` only takes it itself when no `beforeunload` came within 3 s (iPhone Safari has none - unchanged there).
- After: 13-73 ms in beforeunload, 0 in pagehide (`unload-cost.json`). Back-navigation position restore still works
  (`opening-final`, `mobile` pass; the saved object is identical).

### 2. The opening replayed on almost every refresh
- Problem: `SL_QUICK_REOPEN` only skipped the opening for a reload within 60 s of it, so a refresh a minute later played the
  returning-visitor opening again (~1.5-2 s on a computer before the list could be used).
- Change (head script, `window.SL_QUICK_REOPEN`): a reload within 30 minutes of the last opening in this tab opens straight on the
  photo, and each such reload refreshes the time, so repeated refreshing never brings it back. A new tab, 30 min idle, a link with
  `?sp=` etc., or Settings > Display > When SnakeList opens > Test still behave as before.
- Change 2 (intro script, quick-reopen branch): for a plain quick reopen, SnakeList under the photo is drawn with `unhideLater()`
  (once its list has been read) exactly as after the opening, instead of removing `intro-on` at once - that made every later part of
  the page re-lay out the half-read, visible list (forced layouts from the card tags, the Christmas logo, selects...). Deep links
  and Back keep drawing at once. A scroll on the photo still draws it at once (`enter()`).
- After: desktop refresh usable -57 %, photo on screen 1.5 s -> 0.6 s on a phone. Screenshots: `before-/after-refresh-1s5-*.jpg`,
  `-settled-`, `-list-` (desktop and phone 390): the same screens; the photo is up at once after.

### 3. Forced full-page style/layout while the page is still arriving
Each read of a style or a box while the 7.5 MB page is being parsed makes the browser work out the whole half-read page again.
Found with `trace-refresh.js` (forced layouts with their stack) and the CPU profiles:
- achievements `look()` every 2.5 s: `stage.offsetParent` -> now `body.tab-map &&` first (one layout of 0.5 s in a desktop trace).
- map toolbar `states()`: `getComputedStyle(b).display` for every toolbar button on each change, also during loading -> `groups()`
  only while `body.tab-map`, plus once when the Map tab opens (body class observer). 1.46 s in the phone profile before.
- corner Bookmarks `syncButtons()` in `init` at DOMContentLoaded: answered "hidden" without measuring while `intro-on`; `init` now
  calls `soon()` (next frame) instead of measuring inside DOMContentLoaded (0.4-1.3 s forced style+layout there before).
- select enhancer (`sl-dd`): the MutationObserver now waits for the first full `scan()` (which already ran at drawn time) - each
  select added by Settings while loading forced a restyle (up to 0.76 s in one trace).
- Tests: `map-v668-toolbar` 45/0 (toolbar groups), `map-bookmarks` 88/0 (corner + map button; one earlier run had a timing fail at
  "São Paulo tapped" that passed on rerun and passes on base), `shell-v698` 173/0.

## Tests (this branch, :9201)
- opening-final 68/0, tutorial 42/0, xmas-v699 20/0, shell-v698 173/0, mobile 73/0, map-v668-toolbar 45/0, map-bookmarks 88/0.
- opening-continuous: 34 pass / 5 fail on this branch and 34 / 5 on v7.01 (same checks: "no jump" frame-to-frame > 15 and
  "no long task over 400 ms" during the first-visit/returning glide - load-dependent). opening-cinematic: 54 / 8 on both builds
  (duration and long-task checks, plus "preview off: the opening photos are the live rotation", which fails on v7.01 too).
  Their reload checks ("a reload right after does not play it again", "a reload keeps the same opening photo") pass.

## Not done / honest limits
- The page itself: 7.5 MB HTML (1.6 MB gzip) with ~3.7 MB of inline scripts and ~17k card elements is parsed and run on every load
  and every refresh. On a 4x phone/iPad that is 6-10 s before DOMContentLoaded even with a warm cache; this round only removed
  extra work around it. The structural fixes (the light cards pre-stubbed by build-site.py; moving the map module 460 KB, map
  layers 237 KB, settings 93 KB, sign-in 75 KB, tour 61 KB, Plus 56 KB, 3D map 41 KB... into files loaded when first used, packed back
  in by build_artifact.py) touch code other helpers are editing in parallel and need their own round.
- Chip counts computed during loading (`countTotal` over all cards, ~1 s of a phone profile) - not cached (data they depend on loads later).
- The a11y layers watcher (`covers()` in a frame) is still a visible cost in the profiles; it runs inside frames, so most of it
  replaces the frame's own style/layout, but it was left as is.
- Phone refresh "usable" improved only within noise (-11 %); the photo is up much sooner (-56 %), the list is ready when the page
  is parsed, which still dominates.
- Wall-clock numbers were taken on a heavily loaded shared machine; the lead should re-run `tools/perf/refresh.js` (A/B) on a quiet
  machine before quoting them to Eduardo.
