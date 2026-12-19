# D19-OPENING: a smooth opening (19 Dec 2026)

Eduardo: "the opening of snakelist is very bad. it stop suddenly and then reloads and then refreshes the snow AND DOES
WHATVER. fix the opening to be smooth and professional".

The design is unchanged: the same photo wall, logo, opening photo with its credit, Christmas corners, snow and "Scroll to
continue". Only the way the pieces arrive and hand over was changed. Evidence: `docs/evidence/opening-p19/`. The BEFORE/AFTER
contact sheets are 10 frames a second over about 7 s. `notes.txt` has notes for each stage.

## What was wrong (root causes) and what changed

| Problem seen | Root cause | Change |
|---|---|---|
| White flash before the opening | Until the page's own styles arrive, the tab is white (on a slow network it stays white until the first bytes come). | `build-site.py` puts `<style id="sl-first-frame">html{background:#06140b}</style>` right after `<meta charset>`, so the very first paint is the opening's dark green. The head script removes it once the page decides whether the opening plays. |
| Decorations "pop" | The two pine corners are separate SVG images (~160 KB each). The lights and the snow showed first and each corner appeared when it was ready. | `xmas.js decorate()`: the corners are decoded first, then the whole `.xm-deco` (corners, lights, snow) fades in once, in 0.38 s (`xmas.css`, `.xm-in`). There is a 2.5 s cap. |
| Partial wall (only some photos for a moment) | Each tile had its own staggered `ph-in` animation. The photos were CSS backgrounds, decoded again while the wall was drawn, so they appeared one by one. | Each decoded photo goes into its tile as an `<img decoding=sync>`. The wall fades in whole (`wall-fade` on the new `.photo-in` layer). A tile whose photo is late fades in on its own (`.ph-wait`). |
| Frozen wall ("it stop suddenly") | The hand-over is put on the clock early, at the start of the look, and it removed the wall's CSS zoom-in (`zoom.style.animation = "none"`) before it had started. The wall appeared at full strength and stood still. Its drift only started after 1.6 s. | There are now three layers with one move each: `.photo-in` has the zoom-in and fade-in, `.photo-wall` has a constant creep (scale 1 to 0.94 over 10 s, linear, from the first frame), and `.photo-zoom` has the hand-over push and fade. Nothing takes another layer's animation away. These use transform and opacity only, so they run on the compositor. |
| Hard cut wall to photo, and photo to page | The fades ran at only a few frames a second: the photo screen's 46 px CSS blur behind the photo was recomputed on every frame. | `fillAround()` draws the blur, saturate and brightness into the small fill canvas once (`fill-baked`). The new and old screenshots of the photo screen differ by a mean of 0.4 levels, so it looks the same. In software rendering, idle frame rate went from 6 to 9.5 fps. The hero image was already decoded before switching (`heroWait`). |
| Snow "refreshes" | Two snow canvases fell at once: the opening's and the photo screen's underneath. At the end the opening's canvas went away and the photo screen's (with different flakes) remained. The snow lying on the logo letters also jumped to another shape. | There is one snow canvas. The opening makes it, the photo screen makes none while the opening plays, and on `sl-intro-done` the same canvas element is moved into the photo screen's decorations (`XM.moveSnow`). The corners stay put (`intro-keepdeco`: only the rest of the opening fades). While the opening is on screen, `simTwin()` keeps the snow on the photo screen's logo letters identical to the opening's. |
| Main-thread pauses | Long script tasks while the page is read in (the app script, about 420 ms on desktop; `__introUnhide`, about 240 ms). | The wall, the fades and the glide run on the compositor, so they no longer depend on the main thread. The snow is still drawn on the main thread and still pauses briefly during those tasks (see "Not perfect"). |

Reduced motion and calm mode: `.photo-in` has no animation, so there is no zoom and no creep. The opening simply fades (`intro-calmout`) while the corners and snow stay.

An OffscreenCanvas worker for the snow was built and measured, then removed. On the 4x-throttled phone the worker and its
surface took about 2.5 s before any snow showed, and on desktop it held the decorations back until about 2 s. The main-thread snow shows from the first
frames, so it was kept.

## Test: `tests/opening-smooth-p19.js`

Run with `PORT=<port> node tests/opening-smooth-p19.js [frames-dir]` against `node tools/perf/ghserve.js <port> .`. There are
four cases: desktop 1366 returning, first visit, dark theme, and phone 390 at 4x CPU. The checks are:

- the first painted frame is dark green;
- on the phone, no frame-to-frame change over 8 mean levels per 33 ms;
- exactly one snow canvas on screen at all times, and the same element after the opening;
- the wall is never partly shown (tile opacities never differ by more than 0.25);
- no page errors.

| | old build 8b714db94 | this branch |
|---|---|---|
| one snow canvas | FAIL in all 4 cases (2 on screen, swapped at the end) | PASS 4/4 |
| wall never partial | FAIL desktop-return, desktop-first, dark, phone (phone: 1 of 3 runs) | PASS 4/4 |
| phone hard cut (limit 8 / 33 ms) | FAIL in 2 of 3 runs (13.9, 15.7 within one 17 ms frame) | PASS 3/3 runs (5.1 to 7.1) |
| first frame green | PASS (locally the network is instant) | PASS |
| total | 9 FAILED (latest full run) | all passed |

Honest limits of the measure:

- The desktop cut and main-thread gap figures are only reported (INFO). This machine's headless Chrome draws a 1366 px screen in software at about 4–10 frames a second, so even a smooth 0.75 s fade moves about 25 levels between two frames. The longest main-thread gap during the opening is still 283–467 ms on desktop (old: 433–517 ms) and 1.1–1.5 s on the 4x phone (old: 1.3–2.0 s).
- The "first frame" check cannot show the network white flash locally. The fix is in the first bytes of `index.html`.

## Other tests (run one at a time, on this branch)

Passing:

- opening-final: 68 pass
- xmas-v699: 20 pass
- cabin-3d: 72 pass
- perf-p18 (gzip server): 17 pass
- mobile-p18: 221 pass
- home-p17: 17 pass
- plus-refresh-p18: all pass
- buttons-p18: 264 pass
- filters-classic-p18: 47 pass
- shell-v698: all pass

Some tests fail in the same way on the old build (all were run on both):

- opening-cinematic: long tasks over 100 ms, plus "preview off: the opening photos are the live rotation". The old build had 7 fails, this branch 6. "assembly to hand-over" and "the short version" are timing checks that fail on either build depending on the run.
- opening-continuous: long tasks over 400 ms during the glide. The old build had 6 fails, this branch 4. The software-rendering "jump" check on desktop returning is 26.5 here against 18.3 on the old build. The 1366 px screen is drawn at about 6 fps here, so this is not a measure of the real screen.
- opening-video: the three "opening clip" checks fail identically on the old build.

Scenarios checked with no page errors:

- reduced motion;
- Skip (desktop and phone);
- scroll to continue;
- `?tab=map`;
- `#plus`;
- Settings > Replay opening;
- Settings > opening photo Test (`sl-hero-test`);
- `?opening=cinematic` (SL_CINE_ON);
- `?christmas=off` (no snow, so the old whole-opening fade);
- light first visit.

All the Christmas cases showed one snow canvas, and it ends up in the photo screen.

## Not perfect

- The snow is still drawn on the main thread, so it can pause for a moment during the page's long start-up tasks. This is mostly on slow phones, as before.
- The wall's creep is deliberately slow (about 1% a second), so on a still frame it can look static. It is never stopped, though.
- The desktop smoothness numbers in this environment are limited by software rendering. A real-GPU recording would be the true check.
