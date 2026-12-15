# Tidy helper (v7.09 round) - invisible fixes

Status of everything below: **TESTED - NOT DEPLOYED** (worktree branch, not pushed, no version bump).
Rule followed: "DO NOT CHANGE THINGS THAT ARE ALREADY GOOD" - nothing on screen changes except the one sentence in item 1b.

| # | Item | Class | Visible change? | Result |
|---|---|---|---|---|
| 1a | Species-page images without alt text (`tests/data-seo.js`) | POLISH (real cause fixed) | No (pixel-identical) | 43 video stills get a real alt; brand icon marked decorative |
| 1b | "1,780 species have a real photo" read as a species total (`tests/data-seo.js`) | POLISH (clearer wording) | Yes, one sentence on About SnakeList | "So far, 1,780 of the 4,098 living species have a real photo." |
| 1c | Boa constrictor "no photo entry" in structured data (`tests/feat-journal-quiz-cam.js`) | Check was wrong - check fixed | No | Boa's only photo is hidden by the licence policy; the check now tests a species that has a photo |
| 2 | Unused filter designs A and C + the `?filterstyle` switch | REMOVE | No (86/88 shots pixel-identical, the other 2 are snow animation) | -30,107 bytes in index.html (-2,324 gzipped), 364 -> 181 CSS rules |
| 3 | Other dead code in the same blocks | REMOVE (trivial only) | No | 1 always-overridden dark-mode rule, 1 redundant `if`, the legacy `sl-filterstyle` clean-up |

## 1a. Every image on the species pages has alt text

* **Problem:** `data-seo.js` failed on 43 species pages (ball-python, banded-krait, ...): the Wikimedia Commons video still
  (`<img>` inside the `.sx-vplay` Play button) had `alt=""`.
* **Root cause:** `video_html()` in `build_species.py` wrote `alt=""` because the button already has an `aria-label`.
  For screen readers that was fine (the button's label wins), but the image itself said nothing to search engines / image
  search, and the test (correctly) requires a real alt on every snake photo.
* **Change (build_species.py only):**
  * video still: `alt="Still from a video of <Common name> (<Scientific name>)"` - the same label the page already uses
    (data already there, nothing invented). The Play button keeps its `aria-label`, so screen readers still hear
    "Play the video of ..." once (an `aria-label` replaces the content's names).
  * the SnakeList logo in every species/city/region page header: kept `alt=""` (it sits next to the word "SnakeList", so
    it is truly decorative) and added `aria-hidden="true"`.
  * Decision per image type: snake photos, video stills -> real alt (all already had one except the video stills);
    the header logo -> decorative (`alt=""` + `aria-hidden`). No other `alt=""` images exist on the species pages
    (checked: 4,275 header logos + 43 video stills were the only ones).
* **Visible?** No. Ball Python video block before/after at 390 px: pixel-identical (max diff 0) -
  `docs/evidence/tidy-v709/video-poster-390-before-after.jpg`. If the still fails to load, the page's existing script
  removes the `<img>` (so the alt text never shows as a broken-image label).
* **Files touched by the rebuild:** every species page (8,304 pages - only the header `aria-hidden` and the 43 alts
  differ), `data/page-dates.json` (content hashes only - no "Page generated" date changed: 0 of 4,273).

## 1b. "N species" totals on the static pages

* **Problem:** the About SnakeList intro said "**1,780** species have a real photo so far." The test (and a reader
  skimming numbers) reads "1,780 species" as a species total next to "All 4,273 species".
* **Change:** reworded in `about-snakelist.html` to "So far, **1,780** of the **4,098** living species have a real photo."
  Both numbers are `data-stat` spans, so `tools/build_about_stats.py` (on every build) and `about/about.js` (live) keep
  them counted from the app: `photos` (species with a real photo, not an illustration) and `living`. Checked that all
  1,780 photographed species are living (0 fossil/extinct), so "of the living species" is true.
* The test's check was left as it is (it is right: a bare "N species" should be the total).
* Evidence: `docs/evidence/tidy-v709/about-wording-1366-before-after.jpg`, `about-wording-390-before-after.jpg`.

## 1c. Boa constrictor structured-data photo

* **Problem:** `feat-journal-quiz-cam.js` failed "Boa constrictor: the photo with its credit and licence"
  (docs/quality/pages2-v706.md).
* **Root cause:** not a bug in the page. Boa constrictor's only photo (iNaturalist, CC BY-SA) is in photo-index
  `hidden` (licence policy: iNaturalist photos must be CC0 / CC BY), so the page shows no photo - and correctly does not
  claim a `primaryImageOfPage`. The check was written when the boa still had a photo.
* **Change (test only):** the check now asserts the Boa has *no* photo entry, and checks photo + `creditText` +
  CC licence URL on the Ball Python page (which has a CC BY photo). Result: 61 passed, 0 failed (was 1 failed).

## 2. Filter design B only

`tools/filter_style_options.py` generated three designs (A Premium Nature, B Modern Wildlife, C Elegant Colorful) behind
`?filterstyle=a|b|c`; since 13 Dec only B is used (the early script always set `data-sl-fstyle="b"`).

* **Removed:** palettes A and C, the A/C columns of every colour table (MAP, FAM, HAB, SEC_HUE now hold one colour), all
  A and C chip-mapping rules, the option A and option C CSS blocks, the C pill rule, the `?filterstyle=off` escape hatch and
  the `localStorage.removeItem("sl-filterstyle")` clean-up (nothing reads that key any more).
  `?filterstyle=off` - checked first: no test, tool or page code uses it; only the v7.05 docs mention it.
* **Kept:** the `data-sl-fstyle="b"` attribute (set by the 2-line early script) and every selector exactly as it was
  (`html[data-sl-fstyle]...`, `html[data-sl-fstyle="b"]...`), so every remaining rule has the same specificity and order
  as before - that is what keeps the look identical. Group-heading script (`sl-fstyle-js`) unchanged except the guard.
* **Generator check:** before editing, the three blocks in snakelist-synced.html were byte-identical to what the
  generator produced (no hand edits lost). After: `python3 tools/filter_style_options.py` then `python3 build-site.py`.

### Numbers

| | before | after | saved |
|---|---|---|---|
| index.html | 7,894,596 B | 7,864,489 B | **30,107 B** (2,324 B gzipped) |
| snakelist-synced.html | 14,743,311 B | 14,713,204 B | 30,107 B (2,420 B gzipped) |
| `#sl-fstyle-css` block | 61,986 chars, 364 rules | 32,265 chars, 181 rules | 29,721 chars, 183 rules |

### Pixel comparison (image diff)

Script: every filter section (Snake family, Location, Habitats, Characteristics, Venom & poison, Danger to humans,
Reproduction, Other filters, Conservation status, My lists) opened in turn and screenshotted, then 1-2 options picked in it
and screenshotted again (picks stay on, so later sections show changed counts), then the whole panel closed with all
picks and the full page - in **light and dark, at 1366x900 and 390 (phone, Filters sheet)**: 88 screenshots per run.
External requests blocked, `Math.random` seeded, floating nudges hidden, so runs are comparable.
Three BEFORE runs (v7.08 index.html) and two AFTER runs.

* **86 of 88 screenshots: pixel-identical (max pixel difference 0)** between a before run and an after run - every
  filter section, picked and unpicked, light and dark, desktop and phone.
* The other 2 (`light-390-99-page`, `dark-390-99-page`, full phone page behind the closed sheet) differ by up to 227
  between ANY two runs, including before vs before (225-229): the Christmas hero's falling snow is animated. Not the filters.
* Noise between before runs of the same build, for comparison: up to 33 in a few panel shots (a count arriving late); the
  after runs matched a before run exactly in all of those.

Evidence (BEFORE | AFTER | DIFF with changed pixels in white, each < 200 KB):
`docs/evidence/tidy-v709/filters-light-1366-before-after-diff.jpg` (Other filters, Characteristics, Conservation),
`filters-dark-1366-before-after-diff.jpg` (Family, Location, Danger), `filters-light-390-before-after-diff.jpg`
(Habitats, Venom), `filters-dark-390-before-after-diff.jpg` (Family, Reproduction, My lists) - all diffs black (max 0).

## 3. Other dead code in the same generated blocks

Checked every class / id the filter CSS names against the rest of the app (all still used: `nf-wait`, `trait-hint`,
`slx-g`/`slx-hg` (made by the group-heading script), `ml-tools`, `see-all-btn`, ...) and every palette colour (all
12 B colours are used). Removed only what is provably dead:

* `html[data-sl-theme="dark"][data-sl-fstyle] .fbar-pill { --fs-pill-*: ... }` - always overridden by the B dark rule
  right after it (same specificity, same three properties).
* `if (!row) return; if (!row || ...)` in `grp()` - the first `if` was a duplicate.
* the `data-sl-fstyle` guard at the top of the group-heading script (the attribute is always set now).

Left alone (KEEP): the shared rules scoped by `html[data-sl-fstyle]` (they are design B's anatomy), the `.fbar-pill` base
rule (B only overrides some of its properties).

## Tests (run one at a time, after the rebuild)

| Test | Result |
|---|---|
| data-seo | **all passed (40/40)** - both long-standing failures fixed. One earlier run, while a screenshot job was using the CPU, failed "a card with no common name..." once; two re-runs passed (timing, not this change) |
| feat-journal-quiz-cam (CAM=0) | species-page part: all pass incl. the fixed Boa / Ball Python checks. Then 3 FAIL + crash in the Journal part at 1280x800 ("Journal replaces the cards ... (0)", numbers, years; then `Cannot read properties of undefined (reading 'click')`). **Already failing on v7.08**: the same 3 failures and crash with HEAD's index.html and HEAD's test (which also shows the old Boa failure). Not investigated (outside this task) |
| new-filters (PAGE=index.html) | 87 passed, 0 failed (with the default snakelist-synced.html: 85/2, the 2 = "no horizontal overflow at phone width", because that file has no viewport meta - expected) |
| sci-filters-v706 | 82 passed, 0 failed |
| danger-filter-v706 | 77 passed, 0 failed |
| ux-v706 | 56 passed, 0 failed |
| shell-v698 | all passed (174) |
| ui-v704 part 1 / 2 / 3 / 4 | 292/0, 370/0, 10/0, 52/0 (a first part-1 run was cut off by my runner's time limit; re-run clean) |
| mobile | all passed |
| species-v704 | 266 passed, 0 failed |

## Not done / limits

* The diff covers the states listed above (each section, a few picks, light/dark, 1366/390); hover and keyboard-focus
  styles were not screenshotted (their rules are unchanged text in the CSS).
* The video stills' alt text only matters for search engines and for visitors without JavaScript whose image fails.
