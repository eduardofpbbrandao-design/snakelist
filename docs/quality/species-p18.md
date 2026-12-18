# Species pages, round of 18 Dec (helper "species", D18-SPECIES)

Eduardo (18 Dec): "Species pages should look like premium wildlife encyclopedias... Improve the actual content, not just the
colors... Use reliable scientific references. Do not invent records or biological facts."

All changes are in `build_species.py` (the generator); `species/*.html`, `species/sv.css` are its output. The 5 "pro" pages
(`tools/species_pro.py`) and the country / family / genus pages are unchanged (every new rule is under `body.p18`, which only
the normal species template has). No new JavaScript; no new data; no new facts.

## Classification

| Component | Verdict | Reason |
|---|---|---|
| Hero (photo + title card) | REDESIGN | The photo floated, vertically centred, beside a taller card, leaving empty space above and below it; the card overlapped it. Now one panel: the photo fills its half. |
| Hero photo, small copies (540 px Wikimedia/own tiles, 192 pages) | REBUILD | On these pages the title half is a little wider (1.05fr : 1fr), which keeps the panel short, and the photo fills its half (`cover`, centred or at its head position) whenever that enlarges it at most ~1.6x (a CSS container query on the photo: panel <= 870x580). Only a taller panel would show the whole photo over a blurred copy of itself. Measured on all 192 pages at 1024 / 1366 / 1920: all fill the panel, largest enlargement 1.53x (Green Mamba, 517x551). Lead review: the first version showed blurred bands above and below the photo; replaced. iNaturalist photos use their 1024 px size with `cover`. |
| Hero badges | POLISH | Added the Danger to humans category as a badge ("Danger: Medically significant venom", red/amber/green/grey like the Danger section). |
| Family / genus line | POLISH | Loose text "Family Viperidae (vipers...) · Genus Crotalus" became labelled chips (FAMILY / GENUS), the same style as RANGE / STATUS under them. |
| Key facts | REDESIGN | Uneven grid (a full-width "Danger to humans" row, an orphan "Venom and safety" tile, full-width "no source" rows, checklist tags above the facts). Now "Quick facts": Family first, then size, venom, danger, range, habitat, activity, diet, reproduction, conservation; every tile the same size; a "Source: Wikipedia · Animal Diversity Web" line under each sourced fact; tiles with no checked source are removed and named once in a quiet line; the checklist tags + See more moved to the foot ("In the SnakeList checklist"). |
| Section order | REDESIGN | Taxonomy used to sit between Size and Diet; Venom & safety was a separate section right after Danger to humans and repeated its red warning. New order: Identification · Range & habitat · Size & records · Behaviour & diet · Reproduction & life cycle · Conservation · Danger to humans (with Venom and poison inside it) · Did you know? · Family & taxonomy · Similar species · Video & 3D · My sightings · Not yet documented · References. |
| "Not yet documented" lines inside sections, "No species-specific source yet" Habitat block | REMOVE | Empty/negative lines in the middle of sections (brief: "empty sections hidden rather than shown empty"). Every gap is now named once in the dashed "Not yet documented" card near the end (honesty kept). The range-based habitat estimate is still in the checklist details (labelled as inferred). |
| Section typography | POLISH | Body text was all brand green (#1d6b33) - tiring to read in long passages. Reading text is now a deep green-black ink (#1d2a22; dark mode #e9f2eb), headings stay forest green; bigger section titles with a hairline; more space between sub-topics. |
| Sources | REDESIGN | Before: only numbers [1,2]. Now each cited section ends with a "SOURCES" chip row naming the publishers it cites (each chip jumps to its reference) - 12,721 sections on 4,224 pages. |
| References list | POLISH + FIX | Each reference starts with a publisher label. **Fix:** the same source cited under two keys got two numbers (e.g. the rattlesnake listed the same Wikipedia article as [1] and [16]); 2,697 pages had 3,023 duplicate entries - now 0 (`Refs.cite` maps a repeat to the first number by URL, or title+year when there is no URL). |
| Map, size ruler, compare, related species, 3D, My sightings, danger section, contents list (sticky on desktop, scrolling row on phones) | KEEP | Already good (v6.98 / v7.04 / v7.06 / v7.07); restyled only through the shared heading/text rules. |

## Details

- **Root causes**: the hero used `align-items:center` with a fixed 3:2 photo beside a card of any height; Key facts used
  `data-k=unk` (full width) for anything without an icon key (Danger to humans, the combined "no source" row); `sx_layout()`
  put a "Not yet documented" paragraph in every group with a missing topic; `Refs.cite()` numbered by key, not by source.
- **Code** (`build_species.py`): `Refs._sig/cite/label/list_html`; `p18_sources()` (adds the Source labels after the page is
  rendered, from the page's own reference list); `p18_dg_badge()`; Quick facts block before `keyfacts`; `SX_GROUPS` order;
  `sx_layout()` gap handling; Habitat card only with a sourced text; Venom card drops its warning box when the page has a
  Danger section (the badge above says it), and does not repeat an account sentence calling the snake "harmless" inside
  Danger to humans (the sentence is still in its Behaviour text); `famline` markup; `PAGE` (body class `p18`, "Quick facts"
  section); `P18_CSS` appended to `species/sv.css`.
- **Content**: nothing new is claimed. Source labels are the publisher (or website / authors) of a reference already on the
  page. The danger badge is the existing `data/danger.json` category.
- **Performance**: no new JS; sv.css +~9 KB (uncompressed). The blurred backdrop is a CSS background of the same local tile
  (one small extra request only on the 192 pages with a 540 px photo; none on phones, where it is hidden). Layout shift
  measured < 0.05 on all 8 pages at 320 / 390 / 1366 (tests/species-p18.js).

## Evidence (`docs/evidence/species-p18/`)

8 pages: viper `western-diamond-backed-rattlesnake-crotalus-atrox`, elapid `indian-cobra-naja-naja`, python
`burmese-python-python-bivittatus`, colubrid `grass-snake-natrix-natrix`, blind snake `brahminy-blindsnake-indotyphlops-braminus`,
sea snake `yellow-bellied-sea-snake-hydrophis-platurus`, fossil `titanoboa-titanoboa-cerrejonensis`, no photo
`barkly-tableland-death-adder-acanthophis-hawkei`.
- `cmp-desk-<page>.jpg` / `cmp-phone-<page>.jpg`: before | after side by side (top of page, 1366x768 / 390x844, light).
- `before-…` / `after-…`: single shots, desktop + phone, light + dark (top), and `…-full.jpg` long pages (light; cut).
- `after-tablet768-viper-top.jpg`, `after-ipad1024-elapid-top.jpg`: below 900 px the hero stacks (photo on top, full width); from 900 px photo and title sit side by side. No sideways scroll at 768, 844x390 and 1024.
- Before = commit caefa2b79 (the round's base).

## Tests

| Test | Result |
|---|---|
| `tests/species-p18.js` (new): 8 pages x 320 / 390 / 1366 - sections present when the data has them, field-guide order, Venom inside Danger, no separate Venom section, no empty headings, no inline "Not yet documented", no "no source" tiles, Quick facts heading + tiles, references present and not duplicated, every source link and contents link lands, no title tooltips, sticky contents on desktop, no sideways scroll, no page errors, layout shift < 0.05 | 572 passed, 0 failed |
| `tests/species-v704.js` | 241/25 before the test update: all 25 failures were its own section-order assertion (the order changed on purpose). Updated to the new order: 266 passed, 0 failed |
| `tests/danger-v706.js` | 90/1 at first (Venom inside Danger repeated account sentences saying "harmless"); fixed in the generator: 91 passed, 0 failed |
| `tests/danger-filter-v706.js` | 77 passed, 0 failed |
| `tests/data-seo.js` | first run 3 failed: (a) "every image has alt text" - the blurred hero backdrop was an `<img alt="">`; now a CSS background (fixed); (b) its static check looked for the words "Key facts Mildly venomous" - updated to the new "In the SnakeList checklist" row (the rendered-tag check passed unchanged); (c) app card "no common name" - app page, unchanged here (index.html identical to the base), already noted as flaky in docs/quality/species.md. Final: all pass except (c) |
| `tests/ranges-v707.js` | 43/4: its regex expected `<li id="src-N"><a href=`; references now start with a publisher label. Regex updated (comment in the test): 47 passed, 0 failed |
| `tests/mobile.js` | has no species-page parts (app only); run anyway: 1 failed - "an hour later: the opening plays as usual" (app opening timing; index.html is byte-identical to the base, so not caused here) |

## Unfinished / honest notes

- Content depth is unchanged: most species (about 3,900 of 4,099 living) still have no reviewed account, so their pages show
  Names/Classification/Range/Danger/Family and the "Not yet documented" card. More content needs more reviewed accounts in
  `data/species-info` (none written here - no invented facts).
- Photo choice/cropping (e.g. the sea snake's hero shows mostly its tail) depends on the photo in the checklist; not changed.
- The 5 pro pages keep their own design.
- Dark mode keeps the site's green dark theme.
