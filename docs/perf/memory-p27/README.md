# P0 memory (27 Dec 2026): what SnakeList really uses, why, and what changed

Brief: `docs/requests/2026-12-27/02-p0-memory-remove-3d-map.md` (points 1-4 and 6-12; point 5, removing the 3D map, was done by
a separate helper). Checklist rows: `SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md`, section "27 Dec P0 memory".

## How it was measured

`tools/perf/memory-bench.js` (Playwright + Chrome DevTools Protocol). The same scenarios run before and after, and each scenario
gets a fresh browser:

- **Phone**: 390x844 @3x, touch. **Desktop**: 1366x900.
- **Returning visitor**: the intro and tour keys are set; `firstvisit` runs without them.
- **Outside sites allowed (`EXT=1`)**: iNaturalist, map tiles, fonts and Google's tags all load. This is how a real visit behaves,
  so outside content may differ slightly between runs.
- **Each reading** records:
  - Pss of the renderer, GPU, browser and utility processes (`/proc/<pid>/smaps_rollup`). **total** is the sum.
  - Chromium's own accounting per allocator (memory-infra: malloc, partition_alloc, blink_gc, v8, cc image cache, canvas…).
  - JS heap, DOM nodes, event listeners.
  - Decoded size of the photos shown, live WebGL contexts, requestAnimationFrame callbacks per second, active intervals.
  - Network bytes by type.
  - A heap snapshot summary at key points.
- **"after GC"** means two forced garbage collections first, so the reading is memory that is really retained. **"no GC"** is
  what the tab holds when nobody cleans up.
- **Environment**: headless Chromium 1243 on a Linux container (4 cores, 15 GB). WebGL runs on SwiftShader, a software renderer,
  so GPU memory shows up as GPU-process RAM.
  - These are **not phone measurements**. No physical phone or tablet was tested.
  - A real Chrome with a GPU, or Safari on an iPhone, will show different absolute numbers. The before/after differences and the
    leaks (memory that keeps growing) are what matter.
- **Before**: the live site https://snakelist.com, v7.19, measured 27 Dec. It was identical byte-for-byte to `index.html` at
  `4ffe6ecbb`. **After**: the same machine, serving this branch's build locally (`tools/perf/ghserve.js`, GitHub-Pages-like headers).
- Raw data:
  - `before-live.json` (phone, plus desktop load) and `before-live-desktop.json` (desktop subset).
  - `after-local.json` and `after-local-desktop.json`.
  - The logs next to them.
- To print the tables: `node tools/perf/memory-report.js before.json after.json`.

Run it yourself: `BASE=https://snakelist.com/ EXT=1 node --max-old-space-size=8000 tools/perf/memory-bench.js out.json`
(`SCEN=load,idle,...`, `PROFILES=phone|desktop`, `QUICK=1`).

## Where ~1 GB came from (before, live site, real measurements)

Opening SnakeList does **not** start at 1 GB in this environment. Startup after GC on a phone was 446-473 MB total; the renderer
alone was 319-339 MB. Several situations took the tab to 1 GB or more:

| situation (phone unless noted) | total Pss | evidence |
|---|---|---|
| s12 loop (photo viewer, checklist, map open/close, quiz, home, 3D snake open/close) x10, after GC each time | 446 → 863 (loop 1) → 1008 (loop 5) → 1116 MB (loop 9); desktop 690 → 1393 MB | listeners +13 per loop, never released (root cause 2) |
| Christmas Cabin opened a second time (it switches to the 2D Cabin on a slow or software renderer) | 1063 MB phone, 1109-1180 MB desktop | root causes 3 and 6 |
| 5 minutes idle on the home page, no GC | 471 → 902 MB | root cause 5 |
| every tab once (Sightings, Map, Quiz, …), after GC | 454 → 991 MB | root cause 1 (Sightings alone +240 MB) |

The JS heap itself is small (15-56 MB). Almost all of the memory is native: Blink strings and buffers, malloc, the decoded-image
cache, canvases and the GPU process.

### Cost of the 3D map (before; it is being removed by the other helper)

Total Pss, after GC, flat map open vs 3D map on:
- **Phone**: 626 → 769-786 MB (+140-160 MB).
- **Desktop**: 625 → 841-871 MB (+215-245 MB): GPU process +90-100 MB, renderer +70 MB.

It used one WebGL context, which was released when the 3D map was switched off (0 live contexts afterwards).

## Root causes found (with the measurement that shows each)

1. **Sightings tab: models.json downloaded about 25 times at once.**
   - Each sighting card asked `getModels()` whether its snake has a 3D model. The answer was only cached once the first download
     had finished, so every card started its own fetch of the 1.3 MB file.
   - Measured: 25 requests for `species/3d/models.json`, and renderer `partition_alloc/buffer` 52 → 173 MB, kept after GC.
   - The tabs scenario: 600 → 840 MB total on the Sightings tab.
2. **The app's 3D snake panel kept every closed window alive.**
   - "Mark Seen" inside the panel watched the species card with a `MutationObserver` that was never disconnected. The observer's
     callback held the window's button, so the card kept each closed panel and its listeners.
   - Heap snapshot retainer path: `card → MutationObserver → paint → seen button → sl3d-hd → sl3d-ov`.
   - Measured: event listeners +13 and DOM nodes +50-200 per open, after GC. This is the steady growth of the s12 loop.
3. **The Christmas Cabin's 3D room was never let go.**
   - Closing the Cabin only paused it. Its WebGL context, scene and textures stayed for the life of the page: 1 live WebGL context
     after closing; renderer 336 → 431 MB and GPU 52 → 70 MB after GC.
   - On a slow or software renderer the room switches itself to the 2D Cabin. That called `renderer.dispose()` without losing the
     context, so the context stayed alive there too.
4. **The 3D viewer's ground-detail loader kept the first viewer alive.**
   - The cached ground photo kept an `error` listener after it had loaded. The listener's scope held that viewer's context →
     renderer → canvas, and with it the whole closed viewer and its toolbar (about 160 DOM nodes).
   - Retainer path: `nature.js detailImg → <img> → error listener → ctx → renderer → canvas`.
5. **Idle growth comes from the Christmas snow effects.**
   - With no GC, the renderer grew by about 180 MB a minute on the home page while nobody touched it.
   - With reduced motion (no animation) or `?christmas=off` it stayed flat: 252 → 254 MB and 231 → 250 MB. So it is the effects.
   - Switching parts off one at a time, the snow lying on the logo (the "snow piles" simulation) produced most of it. About
     +25-37 MB of malloc a minute remained even after GC.
   - That simulation drew two new `Path2D` objects 20 times a second per pile (168 in 5 s). That was fixed, but **the growth
     stayed the same**, so Path2D was not the main source.
   - The remaining growth comes from redrawing the small snow canvases every frame. It may come from the way headless Chromium
     composites in software, but this is not proven, and it is not fixed (see "Not fixed").
6. **The 2D Christmas Cabin** (what slow devices see) took the renderer from about 520 MB to 750-850 MB while open. About
   +70-85 MB of malloc and +4-6 MB of canvas memory stayed after closing it, each time. Not fixed (see below).
7. **The map layer picker's "Satellite" swatch** was the 4096x2048 Blue Marble photo shrunk to 34x26 px. Opening the layers menu
   decoded 32 MB for one swatch.
8. **Checked and found fine.** These need no fix:
   - Startup fetches no 3D code, three.js, Cabin room, camera recogniser (16 MB), map geometry (`data/geo.js`, 7.4 MB) or place
     names (`data/places.js`, 4.7 MB). All of them load on demand.
   - Photos shown at startup decode to 4.4-6 MB (the hero photo and its hat).
   - The 3D snake viewer on species pages already disposes its WebGL context (0 alive after closing).
   - The 2D map frees its canvases. The growth over repeated map open/close cycles (+20 MB per cycle on phone) is the same per
     minute as the idle growth (cause 5), not a separate map leak: JS heap, nodes and listeners stay flat.

## What was changed

| # | fix | files |
|---|---|---|
| F1 | `getModels()` is single-flight: one download of models.json, however many cards ask at once | `snakelist-synced.html` (SL_3D) |
| F2 | the 3D snake panel's "Mark Seen" watcher is disconnected when the panel closes or opens again | `snakelist-synced.html` (SL_3D `actsMO`) |
| F3 | the Cabin's 3D room is let go 20 s after the Cabin closes (`XM_CABIN_FREE_MS` for tests); reopening builds it again without the entrance. Its dispose now frees every geometry, material, texture, the environment map and the WebGL context, and unhooks the materials (three.js keeps the last InstancedMesh it hit-tested, which kept the whole room alive through a shader hook). The logo picture's late `onload` no longer touches a room that is gone | `tools/christmas/cabin.js`, `tools/christmas/cabin3d.js` → `christmas/` |
| F4 | the 3D viewer's ground-detail photo is loaded once per kind through a promise; no listener is left holding a closed viewer | `species/3d/nature.js` (+ cache-busting `?r=631` in `viewer.js`) |
| F5 | the logo snowfall lets go of a logo that has left the page (the header is drawn again when views change): its 4 canvases are emptied and its IntersectionObserver stopped; the fill level is remembered so the new logo does not start bare. The temporary measuring canvas is emptied as soon as it has been read | `tools/christmas/xmas.js` → `christmas/xmas.js` |
| F6 | the snow lying on buttons draws on the context's own path instead of two new `Path2D` per redraw (168 objects in 5 s → 0) | `tools/christmas/xmas.js` |
| F7 | the map layer picker's Satellite swatch uses a 512x256 copy (`vendor/earth/blue-marble-thumb.jpg`, 31 KB) instead of the 4096x2048 photo (32 MB decoded) | `snakelist-synced.html`, `tools/build_artifact.py` |

Nothing was removed and nothing looks different: the snow, the Cabin (3D and 2D), the 3D snakes, the map, the Sightings feed and
the photo viewer all work as before. Reduced motion behaves as before: the snow simulation does not run, and fewer than 3
animation frames a second run once the page has settled.

The 3D map was not touched here. The other helper removes it.

## After (this branch, served locally) - real measurements

**Read this first.** "Before" is the live site over the internet; "after" is this branch on a local server. To separate my fixes
from that difference, I also measured the **unchanged build on the same local server** (`before-local-head.json`, plus `load`
runs side by side):

- **Startup memory is NOT meaningfully changed by these fixes.**
  - Phone load, after GC: unchanged build 347-354 MB vs this branch 334-340 MB. Desktop: 398-404 vs 395-398 MB.
  - Most of the drop from the live 473 MB comes from live vs local serving, not from code.
  - The fixes are about memory that **kept growing**, and that is where the big differences are.
- **Speed: no measurable change.** The unchanged build and this branch were loaded alternately on the same local server once the
  machine was quiet (load average 3-5):

  | | unchanged build | this branch |
  |---|---|---|
  | phone app ready, 3 runs | 2.9-3.3 s | 2.9-3.3 s |
  | phone LCP, 3 runs | 344-512 ms | 364-476 ms |
  | desktop app ready, 7 runs | 3.3-4.1 s | 3.2-3.7 s |
  | desktop LCP, 7 runs | 548-1408 ms (median 744) | 548-1192 ms (median 840) |

  - The difference is within run-to-run noise. The hero photo, the quiz photo and the homepage panels load the same files as
    before; none of the fixes touch their path.
  - Earlier `after` runs (app ready 28 s on desktop) were taken while other sessions loaded the machine heavily (load average
    20-30). The unchanged build measured 29-41 s in that period too.

Totals are Pss after GC unless the label says "no GC". All numbers are in MB.

| scenario (phone unless noted) | live before | unchanged build, local | this branch, local |
|---|---|---|---|
| s12 loop: loop 1 → 5 → 10 | 863 → 1008 → 1105 | 664 → 741 → 840 | 722 → 710 → 728 |
| s12 loop: event listeners, loop 1 → 10 | 1261 → 1378 | 1255 → 1372 | 1239 → 1239 |
| every tab once: after Sightings → after all tabs | 840 → 991 | 649 → 777 | 444 → 589 |
| 5 min idle, no GC: 0 s → 60 s → 300 s | 471 → 724 → 902 | - | 417 → 651 → 592 |
| 5 min idle, after GC at 300 s | 613 | - | 509 |
| map open/close: closed #1 → #5 | 580 → 685 | - | 503 → 548 |
| Cabin: closed after the 3D room, #1 | 659 (WebGL still alive) | - | 454 (room freed) |
| Cabin 2D open #2 / #3 (no GC) | 1063 / 1106 | - | 693 / 760 |
| species-page 3D model closed #5 | 323 | - | 256 |
| desktop s12 loop: loop 1 → 5 → 10 | 1165 → 1306 → 1393 | - | 814 → 798 → 832 |
| desktop 5 min idle, no GC, 300 s | 829 | - | 532 |
| desktop every tab once (after all tabs) | 1290 | - | 653 |
| desktop Cabin 2D open #3 (no GC) | 1180 | - | 791 |

So in this environment, ordinary browsing no longer goes past 1 GB in any scenario tested. The worst reading after the fixes was
the desktop s12 loop at 832 MB, flat from loop 1, with the 3D map still in the build. Before, the phone reached 1116 MB and the
desktop 1393 MB.

### Device budgets (from these measurements; Chromium emulation, not real phones)

| | phone (390x844 @3x) | desktop (1366x900) |
|---|---|---|
| startup, after GC | ~340-440 MB total; JS heap ≤ 25 MB; shown photos ≤ 16 MB decoded (enforced by test) | ~400-450 MB |
| long session (s12 loop, all tabs) | ≤ ~750 MB and flat (no growth from loop 2 on; enforced by test: heap < +4 MB, nodes < +600, listeners < +20, canvases ≤ +2) | ≤ ~850 MB and flat |

These are this machine's numbers. Safari on an iPhone and Chrome on Android with a real GPU will report different absolute
amounts: a GPU keeps textures in video memory rather than the GPU process's RAM. No identical figure for every device is claimed.

## Not fixed / uncertain

1. **The 2D Christmas Cabin** (what a slow device or a software renderer gets) still takes the renderer to about 540-630 MB
   while it is open. About +40-60 MB of native memory (malloc) stays after each close. The JS heap and canvases are flat, and no
   JS cause was found.
2. **Christmas snow while idle.** The renderer holds about 150 MB more before a GC than with reduced motion. It is given back on
   GC and stays flat after the first minute, so it is not a leak, but it is a lot for a phone to hold.
3. **Map open/close** still keeps about +11 MB of native memory per cycle on a phone (it was +26). The JS heap, nodes and
   listeners are flat.
4. **The sections scenario** (all 7 tabs, 3 rounds) adds about 2000 DOM nodes per round, with the JS heap flat. Each tab repeated
   on its own is stable, so it comes from a combination of tabs. Not found.
5. **No physical device was tested.** All of this is Chromium on Linux with SwiftShader.
6. **The live site has not been measured after the change.** Nothing here is deployed.

## Full tables

`node tools/perf/memory-report.js docs/perf/memory-p27/before-live.json docs/perf/memory-p27/after-local.json` (phone) and the
same with `before-live-desktop.json` / `after-local-desktop.json` (desktop); `before-local-head.json` holds the unchanged build's
loop and tabs runs.

## After, LIVE (28 Dec 2026, deployed; same bench, same settings: headless Chromium, software WebGL, outside hosts blocked)

Files: `after-live.log/json` (phone 390x844), `after-live-desktop.log/json`. Totals after a forced garbage collection unless noted, MB.

| Scenario | Before (live 7.19) | After (live) |
|---|---|---|
| Phone loop x10 | 863 -> 1116, growing | 968 -> 996, flat from loop 4 |
| Phone, every tab once | 991 | 826 |
| Phone, 5 min idle, no clean-up | 471 -> 902 | 437 -> 811 |
| Phone 2D Cabin open | 1063-1106 | 712-934 |
| Desktop loop x10 | 690 -> 1393 | 622 -> 1333, still growing |
| Desktop, every tab once | 1290 | 979 |
| Desktop 2D Cabin open | 1109-1180 | max 919 |

Honest notes: the live results are better than before but worse than the local "after" run (phone loop 722 -> 728, desktop 814 -> 832).
The desktop browsing loop still grows on the live site; the reason for the live/local difference has not been found yet.
