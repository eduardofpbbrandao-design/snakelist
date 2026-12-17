# SnakeList class presentation film for 6KH (presentation round, 16 Dec 2026, area `classvideo`)

| Item | Status | Evidence |
|---|---|---|
| Film "WELCOME, 6KH!", 1920x1080 30 fps H.264 + AAC, about 2:48 | TESTED - NOT DEPLOYED (private draft in the lead's scratch folder; not published, not enabled anywhere) | contact sheet in the scratch folder |
| Music: one licensed track, one measured join, loudness and peaks in range | TESTED - NOT DEPLOYED (measured only: nobody on this side can listen) | section 4 |
| Pom-pom button / player on the site | NOT STARTED (not in this brief: Eduardo must first watch and approve the film with sound) | - |

Nothing here changes the website and no version number was bumped. **No video or audio file is in the repository.**
Only the scripts (`tools/video/capture/filmcv.js`, `tools/video/titlescv.js`, `tools/video/chipscv.js`,
`tools/video/musiccv.py`, `tools/video/editcv.py`) and this file are committed.

## 1. Scenes (film seconds; cuts on the music's phrase accents from `audio/cues.json`)

| Time | Scene | Source |
|---|---|---|
| 0.0-18.0 | Dark fade-up; Common Bamboo Viper, slow settle; "SNAKELIST · CLASS PRESENTATION" / **WELCOME, 6KH!** tracks in letter by letter on the first accent (2.0 s), the site's snake S mark after it, a green rule draws; dissolve on the accent at 10.0 s to the Asian Vine Snake with *"Welcome to the world of snakes."* word by word; the picture sinks into the opening's dark ground | photos `species-photos/hero/` (credits below), type by Chromium in Fraunces/Inter (`titlescv.js`) |
| 18.0-26.0 | The REAL logo: the site's own opening logo animation (the `#intro` markup and its CSS keyframes, captured as transparent frames at 2x, year-round logo), on the opening's ground; "Discover. Explore. Remember." rises under it | `filmcv.js logo`, `titlescv.js logo` |
| 26.0-34.0 | Species checklist: slow scroll over the photo cards (Christmas look, as the site is today; light snow over the page) | site capture |
| 34.0-42.0 | Filters: "Venom & poison" opened, "Venomous" clicked | site capture |
| 42.0-50.0 | Search "eyelash viper", **Mark Seen** clicked, pointer to "See more info" | site capture |
| 50.0-58.0 | Eyelash Viper species page: photo, names, facts, slow scroll to Key facts | site capture |
| 58.0-74.0 | Map tab: Brazil clicked on the world map, it lights up, its species panel (442 species) | site capture |
| 74.0-90.5 | Corn Snake 3D model ("Scientifically reviewed model", Woodland scene): a slow drag-orbit (8.6 s of recording shown at about half speed). The wheel zoom towards the head was recorded but cut: it ended on an over-close, soft view of body scales, not the head. See Bite not used. | site capture |
| 90.5-106.2 | Snake ID Challenge: Colombian Boa photo (Sebastián de Jesús Herrera Buenfil, iNaturalist, CC BY 4.0, credited on screen), the right name clicked, "Right! Colombian Boa" feedback | site capture (seeded question; the right answer read from the photo on screen) |
| 106.2-115.5 | Sightings: My field journal (made-up demo entries, country names only), "Add sighting" opens the form | site capture |
| 115.5-125.5 | Christmas Cabin (the simple cabin this GPU-less machine gets): today's present (door 16) tapped, the reward card (Plus bonus rows hidden: Plus is not on sale) | site capture |
| 125.5-131.6 | Achievements panel | site capture |
| 131.6-147.5 | "How SnakeList grew": the first version of the app saved in Git (v6.39, 26 Nov 2026, re-rendered from its own file) next to today (v7.08, 15 Dec 2026); then 431 / 244 / 4,098 count up | repo facts (section 3) |
| 147.5-155.5 | The real homepage photo screen with the Christmas logo, snow in slow motion | site capture (2.7 s recorded, shown slowed with blended frames) |
| 155.5-168.5 | Finale on the final chord: the site's logo animation again, "Discover. Explore. Remember.", snakelist.com, music and photo credits; 1.5 s fade to black | as above |

Feature labels (eyebrow + one short line, Inter / Fraunces, 46 px titles) appear for about 4 s at the start of each website shot.

## 2. Photos and licences

- Common Bamboo Viper (*Craspedocephalus gramineus*): Tejas M, iNaturalist photo 403947456, CC BY 4.0
- Asian Vine Snake (*Ahaetulla prasina*): Eric Lopes, iNaturalist observation 155876942, CC BY-SA 4.0
- (in the website footage) every photo is shown with the site's own credit line: Amazon Tree Boa by Geoff Gallice (CC BY 2.0), Eyelash Viper by Daniel Mesa (CC BY 4.0), Corn Snake by evangrimes (CC BY 4.0) and the checklist's iNaturalist photos as credited on SnakeList.

All from `species-photos/hero/CREDITS.txt` / the site's credits. No AI images.

## 3. Development journey: facts and how they were measured

- First commit of `snakelist-synced.html` in Git: `f04323ed5`, 26 Nov 2026, version `v6.39` (`git log --reverse -- snakelist-synced.html`).
- Commits touching the app: 244 (`git log --oneline -- snakelist-synced.html | wc -l` at `3487a2e4b`).
- Release notes: 431 entries in `NEWS` in `snakelist-synced.html`, oldest `v2.77` dated 2026-10-21, newest `v7.08`, 15 Dec 2026.
- 4,098 living species: the site's own count ("All 4,098 living snake species A-Z").
- The "then" picture is `git show f04323ed5:snakelist-synced.html` written to a temporary file in the worktree (so its relative
  assets resolve), rendered at 1280x720, then deleted. It uses today's asset files (photos), so it is a faithful re-render of
  that version's page, not a screenshot taken on 26 Nov.

## 4. Music

- **Track:** "Path Through The Mountains" by Scott Buckley, 5:21, https://www.scottbuckley.com.au/library/path-through-the-mountains/
  (licence checked on that page 16 Dec 2026: Creative Commons Attribution 4.0 International). Credit, in the composer's format,
  on the end card: `'Path Through The Mountains' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au`
- **Why this track:** the composer describes it as "a mysterious, slow and sweeping track for orchestra ... an expedition makes an
  arduous journey through a beautiful but dangerous mountain pass". Its level curve matches the film (quiet atmospheric opening
  about -29 LUFS short-term, a build to about -19, the composer's final build to about -17 and a clean final chord). Its
  percussiveness measure (99th-percentile onset flux / median, per 10 s) stays at 1-2 throughout: no drum loops.
  Candidates also measured: Age of Wonder, Echoes Of Home, Hymn to the Dawn, Wildflowers, Reawakening, Memories Of Stone, Last and First Light.
- **Edit:** track 0-91.0 s, then track 243.5 s-end, one 1.6 s equal-power crossfade. The join was chosen by measurement: harmony
  (chroma) cosine 0.95 / 0.94 for the 2 s before / after, level difference 0.2 dB. The join falls inside the quiz shot (90.5-106.2 s),
  not on a cut.
- **Mix:** +5 dB level ride under the very quiet opening, eased to 0 dB from 30 s to 70 s; gain to -15 LUFS; true-peak limiter
  ceiling -2 dBFS (it reduced by at most 0.1 dB); 2.5 s fade at the end.
- **Accents used as cuts:** 1.99, 10.00, 18.03, 26.00, 33.99, 42.03, 49.99, 58.03, 73.98, 90.45, 106.17, 115.54, 131.59, 147.53, 155.48 s
  (strongest onset within 0.6 s of each phrase start).

## 5. Measurements of the final MP4

| Measure | Result |
|---|---|
| Container | H.264 High, 1920x1080, 30 fps, yuv420p, BT.709 tagged; AAC LC 48 kHz stereo 192 kb/s; faststart |
| Length / size | 168.5 s (2:48) / about 51 MB (about 2.4 Mb/s) |
| Loudness | -15.0 LUFS integrated, LRA 11.9 LU, true peak -1.7 dBTP (ffmpeg ebur128 on the MP4); no clipping (limiter at most 0.1 dB) |
| Black frames (blackdetect 0.3 s) | none |
| Private preview | 960x540, about 9 MB |

Review: frames every 2 s (contact sheet) and every cut were read as images; fixed after review: achievement pop-ups
covering the map and quiz (recaptured), the home hero that could not be recorded in time (moved to the end, slowed),
the 3D wheel zoom (cut), the 3D viewer's white modal edge (framed out), the quiz feedback cut off at the bottom (reframed),
tagline punctuation (Discover. Explore. Remember.), the emoji (see below).

**Snake emoji:** "WELCOME, 6KH! 🐍" was rendered with Noto Color Emoji and looked like a cartoon next to the Fraunces
capitals, so the film uses the site's own snake S mark (`brand/snakelist-icon.svg`, without its background) after the title.

## 6. Site version filmed

Worktree at commit `3487a2e4b` (v7.08 + New Year design, the LIVE site on 16 Dec), served locally, built `index.html`.

## 7. Honest limits

- **I cannot listen.** The music choice rests on the composer's description and on measurements. The join is measured, not heard.
  Eduardo must listen to it with sound before anything else happens.
- I reviewed pictures as still frames (contact sheets), not as moving video.
- The machine was heavily loaded, so the website was recorded at 15 distinct pictures per second (every 2nd frame of a 30 fps
  virtual clock; each picture shown twice). Pointer moves and scrolls are a little less smooth than 30 fps footage.
- The homepage hero (photo screen with the Christmas logo and snow) took far too long to record; only 2.7 s were recorded and
  that is shown in slow motion near the end, so the tour starts on the checklist, not on the photo screen.
- The Christmas Cabin is the "simple" 2D cabin this GPU-less machine gets (its "this device is slow" note is hidden); a normal
  PC shows the 3D cabin.
- The Cabin header text "Today's present is waiting · 0 of 24 opened" wraps into a narrow column at 1280 px: a real layout issue
  on the site, kept out of frame.
- Sightings shows "0+ Snakes" for entries without a count (real UI).
- The demo profile's seeded Advent history earns achievements on load; their "Achievement unlocked" card was dismissed with its
  own "Nice!" button during recording.

## 8. Version 2 (17 Dec 2026): shorter, logo tick fixed

Eduardo watched v1: "make the video less long and fix the snakelist logo check". v1 files are kept; v2 files are new
(`-v2` names, scratch folder only, never committed).

**Logo tick (the cause).** The logo in the film is the site's own opening logo (`#intro .intro-content`), cloned by
`filmcv.js logo`. Its tick is clipped by `<clipPath id="tick-clip-intro">`. The clone carried the same id as the hidden
original, so `url(#tick-clip-intro)` resolved to the hidden copy. The tick's 9-unit stroke was then drawn unclipped: too
thick, with a flat end instead of the rounded snake head. v2 renames the clone's ids, so the clip works. The tick then has
the same shape as the live header's tick (same SVG paths and colours `--sl-check` #5fb246 / `--sl-tpat` #1e3a24).

- **Checked against** `https://snakelist.com/?christmas=off&logo=normal`, a screenshot of the header at 2x.
  `filmcv.js hlogo` renders the header `h1.sl-title` itself as a reference.
- **Frames checked:** every 0.5 s of the logo reveal (14–22 s) and the finale (87.5–100 s), at full size.
- **Comparison image:** `logo-tick-compare-6KH-v2.jpg` puts the v1 tick, the v2 tick at 0:20, the live year-round header
  tick and the live December header side by side.
- **Plain logo used.** In December the live header shows a Santa hat on the S, and a Christmas stocking in place of the
  tick. The film keeps the plain year-round logo.

**Music.** It is the same track, edited once: track 0–52 s joined to track 273 s–end with the same 1.6 s equal-power
crossfade. The harmony on each side of the join matches with chroma cosine 0.91 before and 0.95 after, and the levels are
within 0.3 dB. It ends on the composer's own final chord and reverb, with no cut.

- Opening lift: +5 dB, eased back to 0 between 20 and 48 s.
- Mix target: -15 LUFS, with a -2 dBFS limiter ceiling.
- Command:

      RIDE=20,28 CUES=2,14,22,27,33,39,46,55,61.5,68.5,74.5,79.5,87.5 python3 tools/video/musiccv.py w2 PathThroughTheMountains.mp3 52.0 273.0

**Edit.** Run with `V2=1 python3 tools/video/editcv.py w2 classvideo-6KH-v2.mp4`. Cuts fall on the onsets snapped to the
CUES above.

| Film time | Shot |
|---|---|
| 0–14.0 | Opening (`opening2`, retimed): WELCOME, 6KH! at 2.0 s, the vine snake at 6.3 s |
| 14.0–22.0 | Logo reveal with "Discover. Explore. Remember." |
| 22.0–27.1 | Checklist (1.0 s dissolve in) |
| 27.1–33.1 | Filters |
| 33.1–39.1 | Search and Mark Seen |
| 39.1–46.2 | Eyelash Viper species page |
| 46.2–54.9 | Map: Brazil clicked |
| 54.9–61.4 | 3D Corn Snake turning: 7 s of recording over 6.5 s, no zoom; the label now reads "Spin and explore a 3D snake model" |
| 61.4–68.9 | Quiz: answer at about 64.5 s, about 4 s hold |
| 68.9–74.1 | Christmas Cabin: door 16 and its reward |
| 74.1–79.0 | Sightings: "Add sighting" form |
| 79.0–87.0 | How SnakeList grew (`journey2`): v6.39 → v7.08 cards, then 431 / 244 / 4,098 |
| 87.0–100.0 | Finale: logo, words, snakelist.com, credits, 1.5 s fade |

Cut from v1: the slowed homepage clip, Achievements, the long 3D turn, the long quiz hold, and most of the journey.

**Measured (ffprobe and ffmpeg ebur128):**

| File | Video | Size | Loudness | True peak | LRA |
|---|---|---|---|---|---|
| `classvideo-6KH-v2.mp4` | 99.97 s, H.264 High 1920x1080 30 fps yuv420p BT.709, AAC LC 48 kHz stereo 192k | 30.4 MB | -15.1 LUFS | -2.2 dBTP | 14.0 LU |
| `classvideo-6KH-v2-web.mp4` | 1920x1080 H.264 High, 2-pass ~1.75 Mb/s, AAC 128k, faststart (moov before mdat) | 23.6 MB | -15.2 LUFS | -1.7 dBTP | — |
| `poster-6KH-v2.jpg` | 1280x720, the WELCOME frame at 4.5 s | 53 KB | — | — | — |
| `classvideo-6KH-v2-preview.mp4` | 960x540 | 5.5 MB | — | — | — |

- blackdetect (0.3 s): no black frames.
- **Frames reviewed:** the contact sheet at 0.5 fps (every 2 s), plus frames 0.1–0.3 s either side of every cut.

**Limits (v2).**
- Still nobody here can listen; the music edit was chosen by measurement only.
- Footage is still 15 distinct pictures a second.
- The first 0.4 s of the logo shot (14.0–14.4) is the empty ground before the site's logo animation starts drawing.
- Sightings still shows "0+" in its Snakes box (the site's real display).
