# lang-fix-p23b: English left over in Portuguese, and the Latest panel on phones (23 Dec 2026)

Status: **TESTED - NOT DEPLOYED** (branch `worktree-agent-a177ff56beebc125f`, not pushed, version not bumped).

Eduardo's report on v7.18 (Portuguese):

1. The map's "Latest snake sightings" panel stayed in English.
2. The active filter chips said "Search:" and "Family:" / "Place:", and sometimes "Viper".
3. The tabs ("Species Checklist", "Sightings", "Want to see", "Following") and the cards' "Want to see" stayed in English.
4. After a search the result line ("69 species match ...") stayed in English until a refresh.
5. On a 412 px phone the Latest time row ran into "By" ("CustoBy").
6. The Latest title got a big green box when the panel opened.

## Root cause of 1-4 (one cause, many sources)

SnakeList uses Google's own page widget (`translate_a/element.js`, `slGTInit`), which runs in "legacy" mode. I read its source (`el_main.js`, class `Sy`) and found how it reacts to changes:

- **It starts over on every change.** Its MutationObserver handler (`Od`) restarts the whole-page pass (`dg`: `H.stop(); H = Vy(this)`) after any change to the page.
- **One exception.** A batch of changes is ignored only if a changed element's `className` contains "translate" or starts with "goog-".
- **The pass is throttled.** It is limited to 50% of the CPU, and down to 1% when passes keep restarting within 900 ms.

SnakeList's page holds about 38,000 elements. While the page kept changing every 100-250 ms, the pass never reached the end, so anything new or changed waited in English. I measured 64 s for a newly added paragraph to be translated on the live build. On an empty page it took under a second.

Sources of that constant change, measured with a MutationObserver over 10 s with nothing touched, and fixed:

| Where (file, function) | What it did | Fix |
|---|---|---|
| `events/countdown.js` `banner()` and `pubWrap()` | Wrote the same `className` on `#sl-ev-banner` / `#sl-ev-pub` 4 times a second. | `setCls()` writes only when the class changes. |
| `events/countdown.js` `clockHtml()` / `setDigits()` | The ticking digits changed every second. | Digit cells are `notranslate` (numbers), so Google ignores those changes. |
| `snakelist-synced.html`, Christmas logo pom-pom, `place(svg)` | Wrote the same `cx` / `cy` / `r` / `display` on the hit circle about 1.4 times a second. | Written only when they change. |
| `snakelist-synced.html`, keyboard key buttons, `sync()` | Wrote the same `hidden` on `.sl-cv-key` again and again. | Written only when it changes. |
| `christmas/xmas.js` `acctEntry()` | Rewrote the account row's `innerHTML` every 1.2 s. | Compared with the last markup written (`_slH`). |
| `snakelist-synced.html`, SnakeList Plus `paintChip` / `paintCard` / `paintAcct` / `paintSettings` | Rewrote the chip, card and account rows every 5 s. | Compared with the last markup written. The chip's `aria-label` and the card's `hidden` are written only when they change. |
| `snakelist-synced.html`, Near me `paint()` | Wrote the same `hidden` on the account row. | Written only when it changes. |
| `snakelist-synced.html`, the card hearts / tags layer (`#fav-layer`) `keep()` | Compared live `innerHTML` and `aria-label` with English. Once translated they never matched, so every badge and heart on the cards was replaced by an English copy on each repaint, and Google re-translated them. This kept Google busy for 10-30 s after every search. | Each element is compared with the markup it was made from (`_slSrc`), and Google's attributes with the last value written (`_slTA`). |

**Self-defeating guards.** Many writes were guarded by `if (el.textContent !== text)` or `if (el.innerHTML !== h)`. Once Google has translated an element, its text never equals the English again, so the guard writes English back on every tick. That both undoes the translation and restarts Google's pass. The fixed places now compare with the last string written, stored on the element (`_slT` / `_slH`):

- `snakelist-synced.html` `refresh()` writes the 4 tabs (`setTab`) and the result line (`#result-count`). This is item 4: the line was rewritten in English after each search and then waited behind the endless pass.
- `refreshCounts()`: the tab counts and `#sl-seen-n`.
- The filter sections' "N selected" (`.fsec-n`, in the fbar `paint()` loop).
- The filter sheet's `count()`.
- The footer count (`syncFoot` / `count`).

Item-specific causes:

- **1, the Latest panel: `sightings/latest.js` `paint()`.** It rebuilt the whole panel body (controls, status line, list) with `innerHTML` on every state change (Loading, then the list, a time change, details). Each rebuild put the panel back in English and restarted Google's pass. It is now drawn in parts:
  - The controls are drawn once per place / custom-range change; otherwise only `aria-pressed`, the select value, the checkbox and the dates are set (`ctlState`).
  - The status line (`.lt-count`) and the list (`.lt-dyn`) are written only when their markup changes (`put`).
  - Details go into their own box (`.lt-detv`).
  - A row or details title with no common name is the scientific name. It now sits in `translate="no"` like the line under it (`nameHtml`).

  The new `latest.js` / `latest.css` load with cache key `p23b` (`V` in the map loader), so returning visitors get them. The placeholder "Or search a place…" is a Google-translated attribute and translates with the rest. Scientific names keep `translate="no"`.
- **2, the chips: `snakelist-synced.html` fbar `paint()`.**
  - **"Search:".** The search chip was recreated with `innerHTML` on every keystroke and every refresh, so it was always new English. It is now made once. When the search changes, only its `aria-label` and the search words are set (`.fbar-qv`, `notranslate`: the visitor's own words).
  - **"Family:" / "Place:".** These words are drawn by CSS (`.fbar-pill[data-k]::before`, PILLK), which Google cannot see. They were added to the invisible translation pool in `<script id="sl-lang-p23">` (PSEUDO): Family, Place, Habitat, Looks, Venom, Danger, Young, Other, Status, My lists.
  - **The chip value ("Viper").** It is the filter button's on-screen text: already translated if Google has done that button, otherwise Google translates the chip. The chips are written only when they change, so Google's translation stays. The count-stripping regex now accepts "4.591" / "4 591".
- **3, tabs and cards' "Want to see".** The tabs were the self-defeating guard in `refresh()` / `refreshCounts()` described above. The cards' "Want to see" is static markup. It stayed English only because Google's pass never finished on such a busy page, and it translates now that the page is quiet.

## Root cause of 5 and 6

- **5: `sightings/latest.css` `.lt-time` / `.lt-seg-t` / `.lt-by`.**
  - The time buttons were fixed-width flex items that could not shrink below their text. The "By" label was squeezed into the same row with no room, so "Custom" ran under "By".
  - Now `.lt-time` may shrink (`min-width: 0`) and the time buttons may wrap (`flex-wrap: wrap`, 4px 6px padding, 12.5px text).
  - "By" keeps its own size and moves to the next line when there is no room (`flex: none`).
  - At 1366 px nothing moves: the test compares the controls' positions with the old build, pixel for pixel.
- **6: the global `:is(..., [tabindex]):focus-visible` ring (about line 33640 of `snakelist-synced.html`) and `sightings/latest.js` `open()` / `openObs()`.**
  - The panel focuses its title (`tabindex=-1`) so screen readers start there. The ring rule then drew a 2px green box round it, after a mouse click too, because Chrome treats programmatic focus as focus-visible.
  - `focusHead()` now notes whether the panel was opened from the keyboard. It uses key versus pointer events; on the very first open, before `latest.js` has loaded, it uses the opening button's `:focus-visible`.
  - `latest.css` removes the outline on `.lt-h[tabindex="-1"]` / `.lt-name[tabindex="-1"]` and draws the usual ring only with `data-kb`.

## Tests

`tests/lang-fix-p23b.js` uses a stand-in for Google that rewrites words in text and in the attributes Google translates, like the stand-in in lang-p23. Part R uses the real widget. The test has these parts:

- **A. English is unchanged:** words, chips, the "Family:" label, and the 1366 px Latest controls in the same positions as the old build (`OLD_PORT`).
- **B. The page stays quiet in Portuguese:** at most 4 changes in 8 s that Google would restart on, and the result line, tabs and chips are not rewritten after a search.
- **C. Everything listed is translated, and scientific names are untouched.**
- **D. No overlap or clipping** at 360, 390 and 412 px in en, pt and de.
- **E. Focus:** after a tap or click there is no box; after Enter there is a ring.
- **R. The real Google widget.**

Results (23-24 Dec, local build on port 9651):

- **New build, A-E:** `OLD_PORT=9652 PORT=9651 node tests/lang-fix-p23b.js` gave 49 passed, 0 failed.
- **New build, R (real Google):** `PART=R` gave 6 passed, 0 failed.
  - The result line was translated 8.7 s after the search without a refresh ("69 espécies correspondentes · 4.591 na SnakeList · mostrando as primeiras 60").
  - Also translated: the tabs, the chips ("Pesquisar: Bothrops ×", "Víbora ×"), the cards ("☆ Quer ver"), and the whole Latest panel, 7.2 s after opening.
  - Earlier real runs:
    - The result line took 5.9 s, 16.8 s, 21.8 s and 29.2 s.
    - In one run the first cards still said "Want to see" 45 s after the result line was translated.
    - In one run Google's widget did not load at all; the test now reports that separately.
- **Old v7.18 build** (port 9652, `PART=BCDE`): 33 passed, 5 failed. The test catches each bug:
  - 94 changes in 8 s, from the banner class, the hit circle, and so on.
  - "Family:" was not translated, and there was no "Place:" rule.
  - "Custom / By" overlapped at 412 px.
  - The box showed after a mouse click.
- **Regression suite,** run one test at a time against the new build:

  | Test | Result |
  |---|---|
  | lang-p23 | 56/0 |
  | home-p23 | 94/0 |
  | map-p23 | 60/0 |
  | photo-p23 | 28/0 |
  | neon-p23 | 63/0 |
  | filters-hover-p22 | 97/0 |
  | sightings-p22 | 61/0 |
  | mobile-p18 | 221/0 |
  | buttons-p18 | 264/0 |
  | shell-v698 | 173/0 |

  - map-p23 failed 5 in the first run: Worldwide returned 0 observations from iNaturalist, and the 24-hour checks that depend on it failed too. It passed 60/0 in both reruns.
  - sightings-p22 failed 3 in the first run: "content shown" on 2 phone views of live data. It passed 61/0 on the rerun.
  - Both tests use live iNaturalist data.

Evidence: `docs/evidence/lang-fix-p23b/` holds before (v7.18) and after screenshots, desktop 1366 and phone 412, Portuguese, all with the **real** Google widget. Each pair shows the search "Bothrops" + Viper chips, then the map's Latest panel.

## What is not fixed (honest list)

- **Translation is still not instant.** Google's widget translates page by page in the background. With the real widget, after a search the result line took between 0.4 s and 18 s across runs (5.9 s in the final test run), and the Latest panel 3-12 s after opening. Before the fix it was never translated in 20+ s and often stayed English for over a minute. The time depends on how much the page is doing, such as cards and photos loading.
- **Some changes are still real changes.** The card hearts and tags layer follows cards when photos load or the layout moves; the map draws; the "Snakes seen" number animates. Each of these still restarts Google's pass while it happens. They settle a few seconds after a search.
- **Other self-defeating guards may remain.** Other `textContent !== ...` guards still exist in less-used parts of the app (popups, quiz, achievements) and may rewrite English after translation. Only the ones on the reported screens, and the ones found running while the page was idle, were changed.
- **Photo alt text.** The `alt` text of the Latest photo (the title, which can be a scientific name) is still translatable. It is not visible.
- **Google's own wording.** For example, the cards' "Want to see" became "Quer ver" in one real run and "Quero ver" in another. Google's choice, not ours.
- **From lang-p23, still open:** canvas / image text, the filter phone sub-lines drawn from `attr(data-sub)`, and German leaving "Mark Seen".
