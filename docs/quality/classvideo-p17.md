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
| 26.0-34.0 | Species checklist: slow scroll over the photo cards (Christmas look, as the site is today) | site capture |
| 34.0-42.0 | Filters: "Venom & poison" opened, "Venomous" clicked | site capture |
| 42.0-50.0 | Search "eyelash viper", **Mark Seen** clicked, pointer to "See more info" | site capture |
| 50.0-58.0 | Eyelash Viper species page: photo, names, facts, slow scroll to Key facts | site capture |
| 58.0-74.0 | Map tab: Brazil clicked on the world map, it lights up, its species panel (442 species) | site capture |
| 74.0-90.5 | Corn Snake 3D model (full screen): drag-orbit, then zoom towards the head | site capture |
| 90.5-106.2 | Snake ID Challenge: photo, the right name clicked, the feedback | site capture (seeded question) |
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

See the report table filled in at the end of the round (section 7).

## 6. Honest limits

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
