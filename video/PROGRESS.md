# SnakeList official video v1 - progress log

## Tools selected (4 Dec 2026)
- Capture: Node 22 + Playwright Chromium (software GPU / SwiftShader). Recording with `recordVideo` was rejected (low quality,
  variable frame rate). Instead **deterministic virtual-time capture** (`capture/lib.js`): Playwright's fake clock drives the
  page's timers / requestAnimationFrame / Date, every Web Animation, CSS animation and transition is paused and stepped by
  hand 1/30 s per frame, then the frame is grabbed (CDP screenshot, JPEG q94). So motion is perfectly even at 30 fps however
  slow the software GPU is (the hero with blur + snow costs ~3-4 s per frame; ordinary pages ~0.2-0.5 s).
- Viewport 1440 x 810 CSS px at device scale 4/3 = sharp 1920 x 1080 frames with SnakeList's layout filling the screen.
- Ads, analytics and the IP-country guess (`api.country.is`) are blocked during capture (no ads / no "See snakes from <country>").
- A demo profile is seeded in localStorage (`DEMO_STATE` in capture/lib.js: 13 snakes seen, 4 wanted, notes at "Demo place").
  No real account, no sign-in.
- A drawn mouse pointer (headless shows none) glides to what is clicked, with a click ripple.
- Post: Python + PIL (sub-pixel Ken Burns per frame, lower thirds, dissolves inside scenes) piped to ffmpeg libx264;
  ffmpeg xfade between scenes, eq + vignette grade, two-pass loudnorm to -14 LUFS. Typography: Outfit (OFL, events/fonts)
  rendered by Playwright (`cards.js`).
- Music: `music.py` - original, synthesised in numpy (no samples). Whooshes/riser/boom also synthesised.

## Scenes (timeline.json, 0.5 s dissolves, ~84 s)
| # | Scene | Capture script | Status |
|---|---|---|---|
| 1 | Wildlife intro (5 hero photos, CC BY family, credited) | edit.py (photos) | done |
| 2 | Real cinematic opening (first visit, no onboarding seeds) | capture/s01-opening.js | done (300 frames) |
| 3 | Tagline card | cards.js | done |
| 4 | Checklist: search "python", Other filters > New species | capture/s02-checklist.js | done |
| 5 | Species page (Green Mamba) | capture/s03-species.js | done |
| 6 | Map: heatmap, then the 3D globe flying over South America | capture/s04-map.js | done |
| 7 | Near me (Costa Rica evening, "Fer-de-lance Active now") | capture/s05-nearme.js | done |
| 8 | Personal sightings (demo note, "Demo place") | capture/s06-sightings.js | done |
| 9 | Quiz (Easy, Cottonmouth -> United States, Correct) | capture/s07-quiz.js | done |
| 10 | Camera ID (adder photo in the New Forest -> European Adder 64 %) | capture/s08-camera.js | done |
| 11 | Realistic 3D rattlesnake: orbit + Open mouth | capture/s09-3d.js | done |
| - | See the spot | capture/s10-spot.js | **skipped** (see below) |
| 12 | Achievements (trophy room) | capture/s11-achievements.js | done |
| 13 | Christmas 2026: banner, Cabin, Advent door 4 | capture/s12-christmas.js | done |
| 14 | SnakeList Plus page (EUR 4.99/year + listed benefits) | capture/s13-plus.js | done |
| 15 | End card, credits | cards.js | done |

## Notes / findings
- First CDP screenshots came out 1440 px wide (device scale ignored) - fixed with a scaled clip (x/y = scroll offset).
- The page has a ~12 px gutter at the right edge; every clip is zoomed >= 1.02 in post, which crops it.
- `clock.pauseAt` can fail ("Cannot fast-forward to the past") when the machine is slow; `L.freeze()` retries with a wider margin.
- See the spot: the Everglades sightings were almost all CC BY-NC (or obscured); one CC BY sighting was found (Florida
  Cottonmouth, Court Harding), but the recreated place never finished loading - the OpenStreetMap (Overpass) requests failed
  through this sandbox's proxy and the scene was still busy after 4 minutes. The map card also changed side between frames.
  So the scene was left out rather than faked.
- App finding: at 1440 px the Corn Snake card in the "seen" state had overlapping "Description" buttons (seen in Near me,
  Florida), so the corn snake was removed from the demo profile.
- The Plus page itself says "Subscriptions are coming soon. Payments aren't switched on yet" - shown as is.
- The Christmas Advent reveal keeps the drawn pointer resting on the reward title for ~2 s (minor).
