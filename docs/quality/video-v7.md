# SnakeList video, round v7: one combined preview (B's product footage + A's wildlife opening)

| Item | Status | Evidence |
|---|---|---|
| Combined preview, 17.4 s, 1920x1080 30 fps, H.264 High + AAC, 11.6 MB, faststart, BT.709 tagged | TESTED - NOT DEPLOYED (not seen by Eduardo yet) | `docs/evidence/video-v7/sheet-v7.jpg` |
| Side-by-side "previous B vs new" | TESTED - NOT DEPLOYED | `docs/evidence/video-v7/b-vs-v7.jpg`, `endcard-b-vs-v7.jpg` |
| Photo -> species page match move | TESTED - NOT DEPLOYED | `docs/evidence/video-v7/match-move.jpg` |
| Colour check vs the browser captures | TESTED - NOT DEPLOYED (max ΔE00 1.75) | `docs/evidence/video-v7/colour-v7.jpg` |
| Private preview page (video, poster, notes, music credit, what changed) | TESTED - NOT DEPLOYED (the lead publishes it) | scratch `video/v7/page/index.html` |
| Full-length film | NOT STARTED (on purpose: Eduardo asked for this preview first) | - |

Nothing on the website changes. No video or audio file is in the repository (the MP4, the music and the photo original live in
the scratch folder only).

## The film, second by second (every edit point on the music's measured grid)

| Video time | What you see | Music |
|---|---|---|
| 0.00-2.90 | Fade up from the opening's darkest ground (#06140b) onto the **Common Bamboo Viper** (the photo the site's own opening clip starts with), slow push-in 1.00 -> 1.085, lower third "Common Bamboo Viper / *Craspedocephalus gramineus* / Photo: Tejas M · iNaturalist · CC BY 4.0 · Cropped" | bars 0-1 of the track: the quiet opening |
| 2.90 | 0.7 s dissolve (the site's crossfade curve), centred exactly on bar 1 | bar 1 downbeat |
| 2.90-5.13 | **Eyelash Viper**, push-in 1.00 -> 1.075 towards the head, lower third with its credit (Daniel Mesa, CC BY 4.0) | |
| 5.13-6.18 | **Match move**: the photo shrinks into the same photo on the Eyelash Viper's species page; the page comes up around it; fastest moment on the join downbeat (5.655 s vs 5.630 s); the drawn photo then dissolves into the page's own photo (credit + "Want to see" appear) | the edit joins into the last build (bar 117) |
| 6.18-8.36 | Species page (real v7.05 build), slow 1.8 % push; every word whole | |
| 8.36 | **Hard cut** to the range map | bar 118 downbeat |
| 9.04 | "Show states & provinces" clicked -> the map changes to states/provinces; camera eases in on them; label "Range maps / Down to states and provinces" (site's meta description words) | beat 2 |
| 11.08 | **Hard cut** to the checklist ("eyelash viper" searched) | bar 119 downbeat |
| 11.77 | **Mark Seen** clicked: the site's own tick animation, button -> "Seen", "Snakes seen 12 of 4,273" -> 13; label "Species checklist / Track every snake species you've seen" | beat 2 |
| 13.56-13.81 | 0.25 s dip from the UI into the opening's ground (plain ground, never UI over UI) | drum fill |
| 13.81 | The site's own **logo animation** starts (letters fade-up, box, tick wipe, tick markings) at 53 % of the frame width | **final chord** (bar 120) |
| 15.18 | "Explore • Identify • Discover" (Inter 600, the photo screen's green gradient, 40 px), then snakelist.com | beat 3 of the last bar |
| 16.1-17.4 | logo held, the chord decays, 1.3 s fade-out | decay |

## What changed, per point of Eduardo's message

1. **Wildlife opening.** Two of the site's own credited photographs (licences already recorded in `species-photos/hero/CREDITS.txt`
   and `data/hero-pool.json`; no new downloads from Wikimedia). The Eyelash Viper is drawn from the photographer's 2048 px original on
   iNaturalist (photo 84758579, CC BY 4.0, the same photo and licence the site uses; kept in scratch, not committed), so the full-frame
   shot is sharp and matches the species page pixel for pixel. Push-ins are rendered with float crop boxes (sub-pixel), measured:
   per-frame shift changes by at most 0.21 px (Bamboo Viper) / 0.13 px (Eyelash Viper) from one frame to the next, i.e. no jitter.
   One dissolve, on the bar line. Lower thirds in the site's fonts (Fraunces 600 name, Fraunces italic scientific name, Inter credit)
   with the photo screen's own shade colour under them.
2. **Product footage, better framed.** Recorded fresh from this worktree's v7.05 build (`python3 build-site.py`, served locally) at
   3x device pixels (3840x2160 frames), so the virtual camera can frame tightly and still downscale (text is crisp; see the
   `match-move.jpg` and detail frames). One action per shot (open the page / click Show states & provinces / click Mark Seen), each
   click on beat 2 of its bar so the result has 1.7-2.0 s on screen. Framing rules applied and checked frame by frame: no header
   slivers, no half words at the frame edges in the held frames (the species page push was reduced to 1.8 % after a tighter push cut
   the breadcrumb, the summary and the photo credit; the map frame's bottom edge sits in the gap above the next line before and after
   the click; the checklist is scrolled so the tab bar is just above the frame). Hidden: cookie bar / nudges, back-to-top, the
   Bookmarks corner button, toasts, slow-connection notice. Demo profile only (made-up local data, no account, no real sightings).
3. **Transitions.** Photo -> photo: one dissolve. Photo -> product: the match move. UI -> UI: hard cuts on bar downbeats (B blended
   the checklist and the species page for 0.7 s; see `b-vs-v7.jpg` row "Between UI shots"). UI -> end card: 0.25 s dip into a plain
   ground. No two busy screens are ever blended.
4. **Ending.** The site's own opening logo animation (its `.intro-content` markup and CSS keyframes, played on the virtual clock),
   enlarged with CSS `zoom: 1.4` before rendering at 2x, so it is vector-sharp: logo bounding box 1023 x 165 px = **53.3 % of the frame
   width** (Preview B's end card measured the same way: 38 %). It is placed slightly above centre with the tagline and address under it
   (group centred), on the opening's own ground and green light; a very small settle (1.03 -> 1.00, the site's photo-settle curve).
   Letters start on the final chord (13.811 s); tagline on the next strong beat.
5. **Real brand only.** Colours, fonts and logo come from the site (tokens in `docs/quality/video-v705.md` §2). Words are the site's
   own (meta descriptions, the photo screen's words, names and credits). No grade, no vignette, BT.709 matrix + tags.
6. **Music.** "Rites of Passage" by Scott Buckley, CC BY 4.0 (https://www.scottbuckley.com.au/library/rites-of-passage/), credit:
   `'Rites of Passage' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au` (on the preview page). Edit and mix by
   `tools/video/music7.py`:
   * beat grid measured from the audio (spectral-flux onsets; best tempo/phase over 86-90 BPM): **88.00 BPM** on all three test
     stretches (0-60 s, 100-200 s, 280-330 s), beat phase 0.575/0.580/0.575 s, downbeat = strongest beat phase; bar = 2.7273 s;
     final chord (bar 120) at 327.848 s of the track;
   * edit: bars 0-1 (quiet opening) joined to bars 117-120 (last build + final chord + decay); the join pair was chosen by harmony
     (chroma cosine): next-bar match 0.937, previous half-bar match 0.959; 60 ms equal-power crossfade ending 15 ms before the downbeat;
   * mix: opening +6 dB, the build enters 2 dB down and rises over one bar, 0.25 s fade-in, 1.3 s fade-out. Momentary loudness:
     about -19 LUFS under the photos, -15 to -11 under the product, -11 on the final chord, then the decay.
   * **Measured on the final MP4: -14.1 LUFS integrated, true peak -1.2 dBTP, LRA 7.3 LU** (target -14 / ≤ -1 dBTP). The limiter
     never had to act (true peak before AAC -1.6 dBTP).
7. **Feature choice.** Species page + range map + checklist Mark Seen. The 3D viewer was looked at (`.sp-realbtn` on the same page):
   it works, but the model sits in a game-like scene labelled "Approximate model"; for a 17 s quality-first preview the map was the
   stronger, cleaner screen. Sightings, ID quiz and 3D are left for the full film.
8. **Documentary intro -> product showcase**: photos (dark, slow) -> match move on the music's lift -> three product beats -> logo on
   the last chord.
9. **One playable preview** with the opening, transition and ending: 17.4 s.

## Measurements

| Check | Result |
|---|---|
| Container | 1920x1080, 30 fps, H.264 High yuv420p, BT.709 primaries/transfer/matrix, tv range; AAC LC 48 kHz stereo 160 kb/s; 17.40 s; 11.58 MB; faststart |
| Loudness | -14.1 LUFS integrated, -1.2 dBTP true peak, LRA 7.3 LU |
| Black frames (blackdetect 0.1 s) | none |
| Still stretches (freezedetect 1 s) | 14.13-15.23 s (logo complete, before the tagline) and from 15.23 s (end card hold) - intended |
| Logo size | 1023 px = 53.3 % of the frame width (B: 38 %) |
| Logo colour vs the browser's render | video #53a245 vs browser #54a346, ΔE00 0.24 (3439 opaque pixels) |
| UI colours vs the browser captures (Chromium-decoded frames) | species page 0.02-1.30, map 0.33-0.77, checklist 0.63-1.32 ΔE00; end ground 0.59 / 1.75 (darkest edge) - all < 2 |
| Motion smoothness (frame-to-frame change of the per-frame shift) | Bamboo 0.21 px max, Eyelash 0.13, page 0.04, map zoom 0.54 (zoom, not translation), checklist 0.002 |

Cut / beat alignment (`tools/video/measure7.py`, edit points vs the beat grid in video seconds):

| Edit point | Time | Nearest grid point | Offset |
|---|---|---|---|
| dissolve Bamboo -> Eyelash (midpoint) | 2.902 | bar 2.902 | 0 ms |
| match move, fastest moment | 5.655 | bar (join) 5.630 | +25 ms |
| cut species page -> map | 8.357 | bar 8.357 | 0 ms |
| click Show states & provinces | 9.039 | beat 9.039 | 0 ms |
| cut map -> checklist | 11.084 | bar 11.084 | 0 ms |
| click Mark Seen | 11.766 | beat 11.766 | 0 ms |
| logo letters start | 13.811 | final chord 13.811 | 0 ms |
| tagline in | 15.175 | beat 15.175 | 0 ms |

(The click times are when the click lands in the recording; the visible change follows within one or two frames.)

## Honest list of what is still not right

* **I cannot hear.** The cuts sit on the measured grid and the levels are measured, but whether the join (quiet opening -> last
  build, a ~6 dB lift by design) sounds natural, and whether the music "feels" right, needs a human ear. If the join sounds abrupt,
  the next step is a longer swell or starting the opening one bar earlier (`music7.py`, one constant).
* **Species page heading font.** Public species pages ask for Fraunces in their CSS but only load it in the design preview, so most
  visitors see Georgia. The film loads Fraunces (the brand heading font, as the checklist already shows) for that page; `FRAUNCES=0
  node tools/video/capture/film7.js page map` films it exactly as served. Eduardo/lead should decide which is "the real UI".
* **The page's header is hidden** in the species-page and map footage (the hide list in film7.js also matches its header class),
  which is why the top of that page is plain background; it reads cleanly but is not literally what a visitor sees.
* **The match move** shows a slightly dimmed page while the photo shrinks (mixed 65 % -> 0 % with the dark ground), so the page "rises"
  rather than pops; judged on stills and the contact sheet, not on a big screen at full speed.
* **Labels (chips)** are new overlays in the site's dark-card style, not screens of the site. The species page has none (every
  placement covered words). The map label briefly covers the map's top-right corner (sea only).
* **Map zoom**: while the camera eases in, the legend row leaves through the bottom edge (in motion, about 0.5 s).
* **End card**: still from about 15.2 s to the end (logo + words held while the chord decays, 2.2 s). Intended, but it could be cut
  shorter.
* **Checklist framing** is the whole 1280 px window (text at 1.5x CSS size, ~20 px for small tags in 1080p). Tighter framing would cut
  the "Sort by" control or the count; a narrower window makes the cards taller than the frame (tried 1024 and 1152 px: the Mark Seen
  row fell outside).
* Year-round look only; no Christmas variant.

## Tools (all new, nothing earlier changed)

`tools/video/capture/film7.js` (captures: page still, map + checklist recordings, large logo animation), `tools/video/cards7.js`
(type layers), `tools/video/music7.py` (beat grid, join choice, mix), `tools/video/edit7.py` (compositor + encoder; `--still T`),
`tools/video/sheet7.py` (contact sheet + stream/loudness/black/freeze checks), `tools/video/measure7.py` (smoothness, cut/beat table,
logo size and colour, loudness), `tools/video/compare7.py` (B-vs-new sheet; colour spec for `compare6.py`), `tools/video/page7.py`
(private preview page).

Rebuild: build the site, serve it on a free port, then
`PORT=<p> FRAMES=<W>/frames node tools/video/capture/film7.js page map seen logo`, `node tools/video/cards7.js <W>/cards`,
`python3 tools/video/music7.py <W> RitesOfPassage.mp3 17.4`, `EV=<ev-original.jpg> python3 tools/video/edit7.py <W> <OUT>`,
then `sheet7.py`, `measure7.py`, `compare7.py`, `page7.py`.
