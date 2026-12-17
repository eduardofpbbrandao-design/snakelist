# Videos audit + version button (presentation round, 16 Dec 2026, area `videos`)

Eduardo (16 Dec): "YOU ADDED A VIDEO TO SNAKELIST WITHOUT MY APPROVAL. It was a video I had already said I disliked... I also
discovered that clicking the version button plays a video that doesn't properly explain that version."
Standing rule (VID-NEVER): no video is published or enabled without his explicit approval (silence or a preview link is not approval).

## Classification

| Component | Class | Reason |
|---|---|---|
| Opening clip (`video/web/opening-clip*`) playing by itself on first visits | REMOVE (trigger only, files kept) | never approved; the opening's own photo opening works without it |
| Update film in the version / "What's new" panel (`video/web/update-film-v2-720p.mp4`) | REMOVE (trigger only, file kept) | never approved; outdated footage; Eduardo: it does not explain the version |
| Version pill panel ("What's new in v7.08" + film + 3D promo box) | REBUILD as Version history | must explain the version, no video, no promo |
| Settings > All SnakeList updates (plain list of 550 versions + film) | REBUILD (same panel as the pill) | one consistent history; film removed |
| Achievement pop-up for clicking the version label | POLISH | it opened on top of the panel and took its focus (two panels at once); now waits until the panel is closed |
| Wildlife videos on 43 species pages (Wikimedia Commons) | KEEP | real wildlife footage with author + licence, play only when pressed |
| Christmas music `.webm` files | KEEP (not video) | audio only, listed so nobody mistakes them for videos |
| Sighting "Add a video link" | KEEP | the visitor's own link, nothing embedded or played |

## 1. Video inventory

Searched: `git ls-files` for .mp4/.webm/.mov/.m4v; `<video`, `createElement("video")`, `.mp4`, `.webm`, YouTube, Vimeo, `<iframe`
in `snakelist-synced.html`, `index.html`, `sw.js`, `install.html`, `about-snakes/`, `events/`, `christmas/`, `tools/christmas/`,
`build_species.py` (species pages), `data/*.json`, `tools/build_artifact.py`. No iframes, YouTube or Vimeo embeds anywhere.
Approval evidence searched in `git log`, `SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md`, `VIDEO_CHECKLIST.md`, `video/PROGRESS.md`,
`docs/quality/video*.md` (words: approve, approved, Eduardo, dislike).

| # | Title | Purpose | File(s) | Where it appears | Trigger (before) | On snakelist.com now (origin/main, before this change)? | Approved by Eduardo? | Reflects current site? | Logo / music correct? | Now |
|---|---|---|---|---|---|---|---|---|---|---|
| V1 | Opening clip (7 s, no sound) | start of the homepage opening: 3 snake photos with credits, then the logo on dark green | `video/web/opening-clip.webm/.mp4` (1280x720), `opening-clip-portrait.webm/.mp4` (720x1280), posters `opening-poster*.jpg`; built by `video/opening_clip.py` | homepage `#intro` (`.intro-clip`) | **plays by itself**: every first visit, and a visitor back after 14+ days (at most once a month); `?opening=clip` | YES (added 5 Dec, commit ccb356061; requested `video/web/opening-clip.webm` in my first-visit test) | **No evidence of approval.** I3/H7 (5 Dec) asked to "build and connect the actual opening", which is a request, not approval of this clip; no "approved" for it anywhere | Partly: photos fine, but its end logo is the plain logo with the tick while the live opening at Christmas has the stocking, so the hand-over swaps logos (visible in `before-opening-1366-sheet.jpg`) | logo: the 5 Dec plain logo; no music | **DISABLED** for every visitor; only the private check `?opening=clip` (as before) still shows it. Files kept |
| V2 | "SnakeList - The first official update film" v2 (88.7 s, music) | promo/update film | `video/web/update-film-v2-720p.mp4` (13 MB), `update-film-v2-poster.jpg`; built by `video/` pipeline | inside the `#wn-sheet` panel: **the version pill (`.sl-ver`)** and Settings > All SnakeList updates | the pill (or Settings) opens the panel with the film at the top; the film plays when its play button is pressed | YES (since 5 Dec, commit ccb356061) | **No evidence of approval.** Never marked approved; 12 Dec Eduardo: "I am STILL unhappy with the SnakeList video. I don't like the music, editing, presentation or overall appearance" (video-v704.md); 16 Dec: it "doesn't properly explain that version" | **No**: filmed 5 Dec (v6.65): old Christmas Cabin (rebuilt in v6.99/v7.02), homepage with the Plus card and Christmas chips, the Plus page from its Stripe-sandbox test mode, New Year *preview*; nothing about v7.08 | logo: 5 Dec plain logo with "Discover More. Explore Further."; music: original synthesised score (`music2.py`) - the kind of music he said he dislikes | **DISABLED** (`FILM_ON = false`, the panel no longer has a film). File kept |
| V3 | Private opening-video preview pill "Opening video preview (private)" | let Eduardo watch a preview | none in the repo; an mp4 passed with `--video-preview` | claude.ai test copy only (`tools/build_artifact.py`) | a labelled pill, only when the build is run with `--video-preview` | No (never on snakelist.com; the CLAUDE.md build command does not pass `--video-preview`) | n/a (a preview for approval) | depends on the mp4 given | n/a | unchanged (not public). Whether the currently published claude.ai artifact still carries it was not checked |
| V4 | Film previews v1-v8, class video drafts | candidate films | not in the repo (scratch renders); private pages e.g. claude.ai artifact M4FjU7yvDP8B8vqCYcXUtL | private preview pages only | open the private page | No | No - v1/v4/v5 rejected or "STILL unhappy" (checklist rows 1177, 1210, 1274 say waiting/rejected) | - | v5: wrong logo/colours (rejected) | unchanged, private |
| V5 | Species wildlife videos (43 species) | a real video of the snake | Wikimedia Commons files listed in `data/species-videos.json` (CC0 / PD / CC BY / CC BY-SA, author + licence + Commons link stored) | `species/*.html` Video block (generated by `build_species.py`) | Play button on a still; nothing loads before | YES | Requested by Eduardo ("make there be in pages to see a video of that snake (a real video)", v7.04) - not SnakeList-made | n/a (wildlife) | credits shown | **KEPT** |
| - | Christmas music | audio, not video | `christmas/music/*.webm` (audio-only webm) | Christmas sound | music button | yes | (Christmas round) | - | - | not a video, untouched |
| - | Evidence recordings | QA screen recordings | `docs/evidence/cabin-v679/06-entering-sequence.webm`, `docs/evidence/newyear-v679/entrance.webm` | not linked from any page | none | only as files in the repo folder, not shown | n/a | - | - | untouched |
| - | Sighting video links | a visitor's own link on their sighting | none | Sightings sheet ("+ Add a video link") | the visitor adds a URL | link only, nothing embedded | n/a | - | - | untouched |

## 2. What changed (all in `snakelist-synced.html`, blocks marked `P17`)

* **Opening clip off.** In the opening's clip block, `want` is now only `?opening=clip`; first and returning visits no longer
  start the clip, so the opening is its photo opening (wall of photos, then the logo glides onto the photo, Christmas decorations
  as before). Nothing in `video/web/` is requested. Files kept.
* **Update film off.** `filmHTML()` returns nothing while `FILM_ON = false`; the film box never appears in any panel. File kept.
* **Version pill -> Version history** (`openVer`, rewritten; the same `#wn-sheet`, so the one-panel coordinator, scroll lock,
  Escape, Tab trap and focus return all still apply):
  * "Now on v7.08" chip, heading **Version history**, "550 versions since 21 Aug 2026, newest first."
  * Current version card (green edge): CURRENT VERSION, "Released 15 Dec 2026", **SnakeList v7.08**, "What changed" + its notes.
  * OLDER VERSIONS: one collapsible group per month (December 2026 open; November, October, September, August closed), each
    with "N versions · newest - oldest"; inside, a timeline (dot + line) with version, date and its notes. Groups are filled
    when first opened, so the panel opens at once.
  * Data: the existing `NEWS` array + `#wn-history` list only (same merge as the old "Every SnakeList update" list). Nothing
    written new; dates "2026-10-21" are only re-formatted "21 Oct 2026".
  * Settings > All SnakeList updates opens the same history (it was the plain list with the film).
  * The 3D promo box ("Every snake in 3D") that sat in the version panel is not in the history (it is not about this version).
  * Before/after images per version: **skipped** - `docs/evidence` folders are named by helper round, not reliably by release,
    so matching them to versions would be guesswork.
* **Achievement pop-up**: `achCelebrate` now also waits while `.wn-sheet.open` (the "clicked the version" achievement used to
  open over the panel and take its focus, at 1920x1080 it then swallowed Escape). It shows after the panel is closed.

## 3. Evidence (`docs/evidence/videos-p17/`)

* Version pill, before | after (same state): `before-verpill-1366.jpg` | `after-verpill-1366.jpg`, `-1920`, `-390`,
  `-1366-dark`, `-390-dark`; side by side: `cmp-verpill-1366.jpg`, `cmp-verpill-390.jpg`, `cmp-verpill-1366-dark.jpg`.
  Older month open: `after-history-1366-older.jpg`, `after-history-390-older.jpg`.
* Opening, first visit at 1366x768, frames 0.7-9 s + end: `before-opening-1366-sheet.jpg` (clip: photos with credits, the tick
  logo, then the Christmas logo) | `after-opening-1366-sheet.jpg` (photo opening only); end states `*-opening-1366-end.jpg`.
* Contact sheets of the two disabled videos (what they show): `film-v2-contact-sheet.jpg`, `opening-clip-contact-sheet.jpg`.

## 4. Tests (run one at a time on the built `index.html`, port 9301, 16-17 Dec)

| Test | Result | Notes |
|---|---|---|
| `tests/videos-p17.js` PART=A | **18 / 18 pass** | first visit 1366 + 390, back after 3 weeks: opening ends, checklist there, no `video/web` request, no `<video>` during/after, no near-white frame (21-50 screencast frames each), one page load, no page errors |
| `tests/videos-p17.js` PART=B | **80 / 80 pass** | 1366x768, 1920x1080, 390 phone, 1366 dark, 390 dark: opens, current version = `.sl-ver`, date + notes from NEWS, 5 month groups, older month opens, all 549 older versions listed once, focus, fits screen, one panel, Escape + close button + focus return, Enter opens, Settings route, no errors |
| `tests/shell-v698.js` | ALL PASSED | |
| `tests/xmas-v699.js` | ALL PASSED | |
| `tests/opening-final.js` | all passed (68) | the photo opening itself, incl. reduced motion |
| `tests/ux-v706.js` | 54 pass, 2 fail | both Advent "Earlier" counts (expects 15 doors; the clock had moved to 17 Dec during the run) - date-dependent, not this area |
| `tests/mobile.js` | 72 pass, 1 fail | "an hour later: the opening plays as usual" - fails the same way on the untouched base commit 3487a2e4b (checked with the same steps on both pages), so not caused by this change |
| `tests/opening-video.js` | fails by design | it asserts that a first visit plays the clip; that trigger is now off. Header note added |
| private check `index.html?opening=clip` | clip still requested | so the clip can still be looked at privately; nobody gets it otherwise |

Not done / uncertain:
* The claude.ai artifact was not rebuilt here (the lead publishes). `tools/build_artifact.py`'s `CLAUDE_CHECKS` strings are
  unchanged and still present, and no new `window.claude` check was added.
* Whether the currently published claude.ai artifact still carries the private "Opening video preview" pill was not checked.
* `video/web/*` files are still in the repo and therefore reachable by their direct address on snakelist.com (kept as asked;
  nothing on the site links to or loads them any more).
* Per-version before/after images were not added (no reliable mapping from evidence folders to releases).
