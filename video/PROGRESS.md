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

---
# v2 - "SNAKELIST - THE FIRST OFFICIAL UPDATE FILM" (5 Dec 2026)

## What changed in the pipeline
- `edit.py --tl video/timeline-v2.json` / `short.py --tl video/timeline-short-v2.json` (v1 timelines still build v1).
- New scene kind `layers` (typography built from PNG layers in `cards-v2.js`: fade, rise, un-blur, slow push).
- **Sharpness:** scenes the edit pushes into are captured at `DSF=2` (1440x810 CSS px -> 2880x1620 frames), so a 1.3-1.5x
  push is a downscale, not an upscale; `kb()` now resamples with a filtered (LANCZOS) box when downscaling. 1920-px
  captures are kept at <= 1.12x.
- Pointer: hidden straight after each click that reveals something (Advent reward, New Year moment, Plus page).
- No held frames: every part fits inside its capture (edit.py warns when a part runs short).
- `music2.py`: new original score (numpy synthesis via music.py's instruments) with a real build (see the file's header).
- `deliver.sh`: web copies (1080p ~10 MB/min two-pass, 720p fallback, poster), ffprobe, blackdetect, ebur128, contact sheets.
- ffmpeg runs with `-threads 2` (shared 4-core machine).

## Capture log (v2)
| Clip | Script | DSF | Notes |
|---|---|---|---|
| s00-home | capture/s00-home.js | 4/3 | homepage hero (Christmas logo, snow, garlands) -> glide into header/tabs |
| s01, s02, s03, s04-map, s05, s09/s09b | v1 frames (4 Dec), reused | 4/3 | unchanged features, within <= 1.12x |
| s04b-map3d, s06, s07, s08/s08b, s11 | v1 scripts re-run with DSF=2 | 2 | were softened by 1.3-1.6x zooms in v1 |
| s10-spot / s10b-spot | capture/s10-spot.js | 4/3 | **See the spot works now**: overpass-api.de is refused in the script (it hangs through this proxy) so the app's own second Overpass server (overpass.kumi.systems) answers. Florida Cottonmouth, iNaturalist obs 67633321, photo Court Harding CC BY (checked by the script with the iNaturalist API); the 3D place shows a "1 layer missing" chip (one data layer did not arrive) |
| s12-cabin | capture/s12-cabin.js | 2 | Christmas Cabin in its own full-screen view: window with snow, tree, mistletoe, wreath, stockings, fire, presents |
| s12b-advent | capture/s12b-advent.js | 2 | Advent Calendar, door 5 -> "Golden Snake Egg" reward reveal |
| s14-newyear / s14b-midnight | capture/s14-newyear.js | 2 | New Year PREVIEW (sl-art-preview-newyear=1): countdown card, "Preview the midnight moment" (fireworks window) |
| s13-plus | capture/s13-plus.js | 2 | the v6.65 Plus page (header button #slp-chip); it says "Test mode - Stripe sandbox"; the edit adds a COMING SOON badge + "EUR 4.99/year" in the lower third, the page is not altered |

Not possible (yet): the Cabin **exterior and door opening** do not exist in the app at this commit (the Cabin is being
rebuilt by another helper) - only the interior was recorded.

## v2 result (5 Dec 2026, 22:55)
Renders in /tmp/claude-0/s/567477170536/scratchpad/video2/ (not in git): snakelist-official-film-v2.mp4 (88.70 s, 1920x1080,
81.7 MB), snakelist-short-v2.mp4 (26.0 s, 1080x1920, 17.3 MB), thumbnail.jpg, web/ (1080p 15.4 MB = 10.4 MB/min, 720p
13.0 MB, poster), contact-sheet.jpg, contact-sheet-short.jpg. Loudness film -14.0 LUFS / TP -1.4 dBTP.
Committed web opening clip for the site: video/web/opening-clip.mp4 + .webm (1280x720, 7 s, no audio), opening-clip-portrait.mp4
(720x1280), opening-poster.jpg, opening-poster-portrait.jpg (built by video/opening_clip.py).

Scene timings (start s, length s): title 0.0/4.2 - wild photos 3.7/7.0 - app opening 10.2/4.6 - DISCOVER. EXPLORE.
REMEMBER. 14.3/4.0 - home 17.8/4.8 - checklist 22.1/4.8 - species 26.4/4.2 - map 30.1/5.4 - near me 35.0/4.2 - sightings
38.7/3.8 - quiz 42.0/4.2 - camera 45.7/4.4 - 3D 49.6/5.0 - See the spot 54.1/5.0 - achievements 58.6/3.6 - Christmas
61.7/9.4 - New Year 70.6/6.0 - Plus 76.1/4.0 - end card 79.6/5.0 - credits 84.1/4.6.

Known limits: the app-footage scenes are recorded in a software-GPU browser (3D models/terrain lack GPU-quality
anti-aliasing); s02/s03/s05/s09 and the app opening are v1 frames from 4 Dec (still the same features); the Spot shows the
app's own "1 layer missing" chip; the New Year fireworks are the app's restrained ones (small in frame); the quiz
autocomplete list shows while the answer is typed; Cabin exterior / door opening not filmed because they don't exist yet.
