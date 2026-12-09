# SnakeList launch film v3 (v6.99 remake, area `video`)

Eduardo found the v2 preview "terrible": the music, the editing, the pacing and the type all looked like
"a sequence of ordinary browser screen recordings". This is a remake from scratch, not an edit of v2: new story,
new edit engine, new typography, new music. Nothing was published; no video file is in the repo.

## Keep / re-edit / replace (v2 -> v3)

| v2 scene (time) | Verdict | Why |
|---|---|---|
| Opening photos (0-10.5 s) | **Re-edit** | Good wildlife photos and a good idea, but 6 hard-ish dissolves in 10 s with bold white text sitting on the animals, a tiny unreadable credit line top-left, and one photo (Asian Vine Snake, CC BY-SA) no longer allowed by `data/photo-licences.json`. v3 keeps the idea: 5 CC BY 4.0 photos, slower pushes, 2 lines of light type, cut to the music. |
| Logo card "DISCOVER. EXPLORE. REMEMBER." (10.5-15 s) | **Replace** | Dark logo on dark green, low contrast; arrived after a black frame; the tagline belongs at the end. v3: a title card with the real logo brightened, "Every snake on Earth, in one place." |
| Christmas hero (15-18 s) | **Replace** | Shown at the start, before the viewer knows what SnakeList is. Moved to the Christmas section. |
| Checklist + search (18-23 s) | **Re-edit** | Right content, but a full-screen recording at 1:1, cursor tiny, nothing readable on a phone. v3: real search "ball python" and Mark Seen, recorded at 3x pixel density, framed with a camera that pushes into the search box and the Seen button. |
| Species page Green Mamba (23.5-27 s) | **Re-edit** | Good page, scrolled too fast. v3 uses the same species all the way through (Ball Python) so the film tells one story: find it, see where it lives, read about it, record it, meet it in 3D. |
| Interactive map + globe (27.5-33.5 s) | **Re-edit** | The heat map is the right feature but the filter panel covered it and the globe barely moved. v3: the Ball Python range map, then the 3D globe flying from South America to West Africa, full frame. |
| My Sightings + journal (34-38 s) | **Re-edit** | A static grid. v3 records a real sighting with the real form (Alive, Today, "Mole National Park, Ghana", Save) and then shows it in the Journal. |
| Rattlesnake 3D (38.5-44 s) | **Replace** | The Western Diamond-backed model shows white bands and a pink open mouth that look wrong. v3 uses the Ball Python model (the most accurate and attractive in the app; the Gaboon Viper pattern is wrong and the head-on Ball Python view looks bulb-like, so both are avoided), full frame, slow orbit plus a close-up of the coils. |
| Quiz (44-48 s) | **Keep (re-shot)** | A good moment. Re-captured so all four answers and the correct click are visible. |
| Achievements (48-51 s) | **Cut** | A dense modal that cannot be read on a phone; not needed for the story. |
| Christmas Cabin + present (51.5-58 s) | **Keep (re-shot)** | The best seasonal moment. Re-captured with the new v6.99 3D Cabin: exterior, path, door, room, settle, then today's present opened (see "Christmas Cabin" below). |
| "What's next" (58.5-64 s) | **Re-edit** | Honest and useful, but on a flat dark card with orange "UPCOMING" pills. v3: three real planned items labelled "Coming soon", same type and motion as the rest. |
| End card (64-69 s) | **Keep (rebuilt)** | The words were right. Rebuilt with the brand mark and the required ending. |
| Credits roll (69-74 s) | **Replace** | Credits *after* the end card meant the film did not end on SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com. v3 puts the credits as a quiet billing block *under* the end card, so the last frame is the brand. |
| Music | **Replace** | See the audio review. |

## Review of v2 (what was measured)

* Frames every 0.5 s: `scratchpad/video/film3/review/sheet00..03.jpg` (evidence copy:
  `docs/evidence/video-v699/v2-review-sheet.jpg`).
* **Picture:** every app scene was the whole browser window at 100 %, with a green lower-third box on top. UI text
  was ~9 px tall at 1080p, unreadable at phone size. Three different type treatments (bold white captions, the
  spaced-out uppercase tagline, the lower-thirds). Black gaps at 10.6-10.9, 58.4-58.7 and 63.9-64.2 s.
* **Audio (ffmpeg ebur128 / astats / spectrogram):** integrated -16.0 LUFS, LRA 6 LU, peak -1.5 dBFS - the
  *levels* were fine. The *sound* was the problem: the spectrogram (`review/spec-old.png`) shows ~60 identical
  full-band clicks reaching 22 kHz between 14 and 60 s (a metronomic synth drum), white-noise risers at 10.5 and
  63 s, and pure-sine additive "instruments" with no attack or room. Short-term loudness by section (LUFS):
  0 s -120 (silence), 5 s -13.8, 10 s -13.9, 15 s -17.7, 20 s -17.8, 25 s -20.5, 30 s -16.7, 35 s -16.8,
  40 s -15.1, 45 s -16.8, 50 s -15.4, 55 s -17.1, 60 s -18.4, 65 s -13.1, 70 s -14.8 - loud from the first
  second, a sag in the middle, and no arc. Cuts were not placed on the beat.

## The new film (v3)

1920x1080, 30 fps, 76.4 s (the brief asked for about 60-75 s; the new Cabin entrance added one bar, 2.4 s). One font (Outfit, SIL OFL, `tools/video/fonts/`), weights 300-600, one accent
colour (SnakeList emerald `#6fd896`), one motion system (smootherstep camera, 0.55 s caption rise, dissolves of
0.5-0.6 s or straight cuts, every shot change centred on a bar line of the music), one grade (slight contrast + vignette) over everything.

App footage is the **real app** (this branch; v6.98 build, with the Christmas scenes re-recorded on v6.99 after the merge) recorded with Playwright on a virtual clock at
1280x720 CSS px x3 (3840x2160) - x2 for WebGL scenes - so the camera can crop into a button and still be sharp.
It sits on a dark forest backdrop as a floating rounded panel, or full frame for the globe, 3D and Christmas. No UI
was drawn or faked: every pixel of the app comes from the capture. Captions are type only beside a panel, and sit on one small dark plate over full-frame footage (3D, Cabin).

| Film time | Music (bar @100 BPM) | Scene | What is shown |
|---|---|---|---|
| 0-12.2 | 1-5, piano + harp, strings enter | Photos | 5 CC BY 4.0 photos, slow push, dissolves on the bar. "4,273 kinds of snake." / "Each one worth knowing." |
| 11.8-17.3 | 5 (first full hit) | Title | SnakeList logo, "Every snake on Earth, in one place." |
| 16.8-26.7 | 7-11, ostinato | Discover | Search "ball python" typed; Mark Seen clicked (chime). "Find any snake. Mark it seen." |
| 26.4-33.6 | 11-14, cellos | Explore | Ball Python range map, then the 3D globe flies to West Africa. "See where it lives." |
| 33.6-38.4 | 14-16 | Explore | Ball Python page: photo, key facts. "Learn its story." |
| 38.4-45.6 | 16-19, piano melody | Remember | The real sighting form: Alive, Today, Mole National Park, Ghana, Save -> the card shows the sighting; then the Journal. |
| 45.6-48.0 | 19-20 | Learn | Quiz: the right answer clicked (chime). |
| 48.0-55.5 | 20-23, theme on horn + violins | In 3D | Ball Python model: slow orbit, then a close-up of the coils. "Every scale, up close." |
| 55.2-62.9 | 23-25, glockenspiel, sleigh bells | Christmas | December homepage (Christmas logo, hats), then the 3D Christmas Cabin: snowy exterior, the path to the door, into the room, then today's present tapped three times and opened ("Mistletoe Milk Snake Wreath"). |
| 62.4-67.3 | 26-27 | Coming soon | New Year celebration (31 December to 7 January), more seasonal events, SnakeList Plus ("SnakeList stays free"). Labelled "Coming soon". |
| 67.2-76.4 | 28-30, hit, then D major resolution | Finale | SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com, with a small billing block for credits. |

## Music

* **Original composition** for this film (`tools/video/score.py`), written as notes in code: D major / B minor,
  100 BPM (one bar = 2.4 s; every shot change is centred on a bar line, and the two big hits land on the title, bar 5 = 12.0 s, and the end card, bar 28 = 67.2 s), progression Bm G D A ..., theme stated by violins and horn,
  answered by cellos and piano, Christmas colour from glockenspiel, flute and sleigh bells, final cadence 5-3-1
  with a harp run and the low D held.
* **Instruments:** real recorded orchestral samples from **VSCO 2 Community Edition** by Versilian Studios
  (https://github.com/sgossner/VSCO-2-CE), released under **CC0 1.0** (public domain dedication; credit given as a
  courtesy). Played by a small sampler written for this (`tools/video/orch.py`: pitch mapping, looped sustains, a
  synthetic hall reverb, bus compression). The samples are not in the repo (about 2 GB); `VSCO_DIR` points to them.
* **SFX:** three kinds, all original and generated in code (`score.py sfx()`): a soft tick for a click, a very soft
  key tick while typing, a two-note glockenspiel chime when a species is marked seen / a sighting saved / a quiz
  answered right. 25 cues in total, each placed on the frame of the click it belongs to (`film3.json` "sfx").
* No commercial or copyrighted music. The music credit is in the film's billing block.

## Measured (final master)

| | Master | Web copy |
|---|---|---|
| File | `snakelist-preview-v3-master-1080p.mp4`, 73.6 MB | `snakelist-preview-v3-web.mp4`, 13.04 MiB / 13.7 MB (limit 14 MB) |
| Video | H.264 High, 1920x1080, 30 fps, CRF 16 (~7.4 Mb/s) | H.264 High two-pass ~1.29 Mb/s, 1920x1080, 30 fps |
| Audio | AAC LC 48 kHz stereo 256 kb/s | AAC LC 48 kHz stereo 128 kb/s |
| Length | 76.40 s | 76.42 s |
| Faststart | yes (moov before mdat) | yes |
| Integrated loudness (ebur128) | **-16.0 LUFS** | -16.0 LUFS |
| True peak (ebur128 peak=true) | **-3.1 dBTP** (target <= -1) | -2.8 dBTP |
| Loudness range | 4.2 LU | 4.2 LU |
| Clipping | none (astats peak -3.1 dBFS) | none |

Short-term loudness of the final mix every 4 s (LUFS): 4 s -27.9 (piano + harp, quiet opening), 8 s -16.9,
12 s -17.0 (title hit), 16 s -15.9, 20 s -16.8, 24 s -16.5, 28 s -15.8, 32 s -15.2, 36 s -16.1, 40 s -20.7 (the
quiet "Remember" piano passage), 44 s -15.9, 48 s -16.4, 52 s -14.7 (3D theme), 56 s -14.2 (Christmas), 60 s -16.7, 64 s -16.4
(Coming soon, the breath before the final hit), 68 s -15.8, 72 s -15.2, 76 s -16.6, then a 1.4 s fade on the last chord.

## Verification

* **Contact sheet, 1 frame per second:** `scratchpad/video/v3/snakelist-preview-v3-contact-sheet.jpg`
  (evidence copy `docs/evidence/video-v699/v3-contact-sheet.jpg`). Every second checked. Old against new, scene by
  scene: `docs/evidence/video-v699/v3-vs-v2.jpg`.
* **Every transition:** a frame just before, in the middle of and just after each of the 20 shot changes
  (`docs/evidence/video-v699/v3-transitions.jpg`). No flash frames, no empty backdrop between shots, no UI
  half-loaded. Found and fixed on the way: the find push covering its caption, the Seen button cut off, the search
  text cut ("all python"), the sighting shot zooming out onto the bare checklist after Save (now it lands on the card
  showing "9 Dec 2026 - Mole National Park, Ghana"), the 3D close-up starting on a bulb-like view of the back of the
  head (now starts after the camera has swung past it), and (old 2D Cabin) the caption covering today's present. With the new 3D Cabin the reward card's real "PLUS BONUS" row
  is visible for about 0.3 s while the camera pushes in to the reward name; it is the app's own UI and is accepted.
* **blackdetect** (d >= 0.1 s, pixel threshold 0.06): only 0-0.47 s (the fade in) and 76.23-76.37 s (the last
  frames of the fade out). **freezedetect** (1.5 s): 14.1-16.2 s (the title card holding, intended). Nothing else
  (the end card now has the billing block fading in, so it is no longer flagged).
* **Phone size:** the film scaled to 390 px wide, as a phone in portrait shows it
  (`docs/evidence/video-v699/v3-phone-390.jpg`): every caption, the title, the "Coming soon" rows and the end card
  read clearly; the app shots are pushed in far enough that the search text, the Seen button, the key facts, the
  sighting form, the journal counts, the quiz answers and the reward name read at that size. The small billing
  block under the end card does not read at 390 px (it reads full screen, and every credit is also in this doc).
  The wide "establishing" frame at the start of each app shot is deliberately small (the caption is the thing to
  read there).
* **Spelling and facts:** all on-screen text is in `tools/video/film3.json` and was read through. "4,273" is the
  species count the app shows ("Snakes seen 11 of 4,273"); "31 December to 7 January" is the New Year event window
  in `snakelist-synced.html` ("31 December 2026 - 7 January 2027, Lisbon time"); "24 Advent doors" matches the
  Cabin ("your 24 presents ... are the Advent doors"); Three Kings Day, Lunar New Year and Carnival are the listed
  upcoming events; SnakeList Plus is shown only as "Coming soon" with "SnakeList stays free".
* **Audio:** ebur128 / astats above; cuts checked against the score's bar grid (`tests/video-film3.js` checks
  every straight cut is on a bar); the click and chime cues were placed from the capture logs (frame of each click)
  and checked against the picture.
* **Chromium playback:** `node tests/video-film3.js` -> 66 PASS 0 FAIL. It serves both files over HTTP with range
  requests and plays them in Playwright's Chromium in a `<video>` element: 1920x1080, 76.40 s (web 76.42 s), playback advances
  2.46 s in 2.5 s, and the audio track is decoded (`webkitAudioDecodedByteCount` > 0) for both master and web copy.
  It also checks the photo licences against `data/photo-licences.json`, the credits, the end card text, and that no
  rendered media is inside `tools/video/`.

## Christmas Cabin

After the first render, the new Cabin (v6.99) and the site-wide Christmas restyle (hats, Christmas logo, Advent)
were merged from `claude/bold-ramanujan-io9p7a` into this branch (`git merge`, no conflicts). Both Christmas scenes
were then re-captured:

* `xmas`: the December homepage with the merged hats and logo.
* `cabin-in` + `cabin`: the **3D Cabin**, captured at night (19:30 Lisbon) in the full-window view. The capture
  browser has software WebGL only, where the app itself would choose the 2D "Simple Cabin", so the capture forces the
  3D scene (`XM_CABIN_3D=1`), fixes the quality level at 4 and steps the renderer at 1/60 s per frame (two drawn
  frames per video frame, the speed of a real device). The skip button and the drag hint are hidden; nothing is
  drawn over the scene. The film shows the exterior, the path, the door, the room settling, then three taps on
  today's present (door 9) with the lid opening and the reward "Mistletoe Milk Snake Wreath". The entrance is
  played at 1.65x and the present at 1.6x (the reward card shows the app's own "Skip animation" button and, for about 0.3 s, its "PLUS BONUS" row), with frame blending (new in `edit3.py`) so the sped-up and slowed shots
  stay smooth.

To re-capture (about 20 minutes for the Cabin on this machine):

```
PORT=9101 FRAMES=<work>/frames node tools/video/capture/film3.js cabin xmas
python3 tools/video/edit3.py <work> --jobs 4
python3 tools/video/finish3.py <work> <out dir> --old <v2 master>
```

If the Cabin layout changes, adjust only the `cabin-in` / `cabin` shots' `src_t`, `rate` and `cam` keys in
`tools/video/film3.json` (the present is found by `#xm-cabin .xc-pr.is-hero` in `capture/film3.js`).

## Photos and other credits

| Photo | Photographer | Licence | Source |
|---|---|---|---|
| Common Bamboo Viper *Craspedocephalus gramineus* | Tejas M | CC BY 4.0 | https://www.inaturalist.org/photos/403947456 |
| Eyelash Viper *Bothriechis schlegelii* | Daniel Mesa | CC BY 4.0 | https://www.inaturalist.org/photos/84758579 |
| Rainbow Snake *Farancia erytrogramma* | Joshua Liverman | CC BY 4.0 | https://www.inaturalist.org/observations/19555285 |
| Red-tailed Racer *Gonyosoma oxycephalum* | Bernard Dupont | CC BY 4.0 | https://www.inaturalist.org/photos/140167081 |
| White-lipped Island Pitviper *Trimeresurus insularis* | James Hunt | CC BY 4.0 | https://www.inaturalist.org/observations/167155675 |

All five are in `data/photo-licences.json` as `status: "allowed"`, `licenceLabel: "CC BY 4.0"`, `commercialOK: true` (both their `species` and `opening` entries). The v2 Asian Vine Snake (CC BY-SA 4.0) is `disallowed` there, so it is gone. Photos visible inside app screens are credited on
their own SnakeList pages (said in the billing block). Globe imagery: Esri, Maxar, Earthstar Geographics; map data
OpenMapTiles / OpenStreetMap contributors. Type: Outfit (SIL OFL 1.1, `tools/video/fonts/OFL.txt`).

## How to rebuild

```
W=<scratch work dir>
PORT=9101 FRAMES=$W/frames node tools/video/capture/film3.js            # all scenes (or: find globe td cabin ...)
node tools/video/cards3.js $W/cards                                      # captions, title, end card, thumbnail
VSCO_DIR=<VSCO-2-CE checkout> python3 tools/video/score.py $W/audio      # score.wav + sfx.wav
python3 tools/video/edit3.py $W --jobs 3                                 # -> $W/snakelist-preview-v3-master-1080p.mp4
```

The old v1/v2 pipeline (`make.sh`, `edit.py`, `music.py`, `timeline.json`) is untouched.
