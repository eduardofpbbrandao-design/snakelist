# Danger to humans on every species page (v7.06 helper "danger")

Status: **TESTED - NOT DEPLOYED** (worktree branch, not merged, not live, no version bump).

| Component | Class | Reason |
|---|---|---|
| New "Danger to humans" section (`#danger`) on every species page | REBUILD (new) | Eduardo: "Every species page must explain whether the snake poses a danger to humans and WHY." The pages only had "Venom & safety", which rated whole groups ("treat as medically significant" for every elapid and viper) and said "It has no venom that matters to people" for every non-venomous snake. |
| Key facts: "Danger to humans" pill linking to `#danger` | POLISH | One look tells the category; the pill jumps to the reasons. |
| "Venom & safety" section | KEEP | Left exactly as it was (the sci-filters helper is changing venom facts at the same time). The new section sits just above it. |
| App species box (map): "Danger to humans: Read why on its page" | POLISH (minimal) | The obvious place in the app; one row, a link to the page's `#danger`. The box's existing "Harm" row is unchanged. |
| 3D viewer "Information" quick facts | POLISH | One more row, "Danger to humans: <category>"; `data/danger.json` is there for the 3D helpers to read. |

## What a reader sees
Each section has: a calm category badge (green-grey / amber / deep coral / grey), a one-line meaning, the species' own explanation of **why** (with numbered sources), then rows for **Venom**, **Medical significance** (WHO category and countries where it applies), **Defensive behaviour** (sourced sentences from the species account, or "Not described in SnakeList's sources yet"), **Bite and teeth** (aglyphous / opisthoglyphous / proteroglyphous / solenoglyphous, explained in plain words), **Why this category** (the rule that produced it) and **Precautions**. Medically significant species get an **In an emergency** box (WHO first aid: call the emergency number, keep still, splint, remove tight items; no cutting, sucking or tight tourniquet; avoid traditional remedies); other venomous snakes get a quieter "If it bites someone" box. Every section ends: "Venomous does not always mean dangerous, and non-venomous does not mean completely harmless. No wild snake is safe to handle."

## Categories and rules (`tools/build_danger.py` -> `data/danger.json`)
Every entry records `cat`, `rule` (and `basis` for hand-written ones), `src`, `why`, `venom`, `dent`, `who` / `who_genus`, `len`, `defence`.

| Category | Rule | Species | Source |
|---|---|---:|---|
| Medically significant venom | `who-species`: named on WHO's 2017 lists (Cat 1 or 2) | 202 | WHO TRS 1004 Annex 5, Appendix 1 (extracted to `data/danger-sources/who2017-appendix1.json`, 288 country lines, 234 species names; 13 renamed/misspelt names mapped, 1 with no SnakeList card: *Pseudechis rossignolii*) |
| | `who-genus`: WHO lists "Genus spp." for a country the species lives in | 156 | same; checked against the card's countries (e.g. *Micrurus* spp., *Vipera* spp., *Bothrops* spp.) |
| | `hand` (WHO-listed or literature) | 29 | WHO + literature + the species' own account |
| Can cause injury | `giant-constrictor` (SnakeList's #harm-data list) | 8 | #harm-data, USGS FAQ |
| | `large-constrictor`: python/boa with sourced length >= 2.5 m | 3 | data/adult-length.json or the account's length; **2.5 m is SnakeList's own threshold**, stated on the page |
| | `hand` | 9 | Burmese and Reticulated Python, Green Anaconda, Boa Constrictor (USGS FAQ; Headland & Greene 2011), Green Tree Python (Cleveland Metroparks Zoo fact sheet, BGSU Herpetarium, ADW), Brown Tree Snake (Fritts et al. 1990), Montpellier Snake (Pommier & de Haro 2007), Lichtenstein's Green Racer (Ribeiro et al. 1999), Western Hognose (Weinstein & Keyler 2009) |
| Generally low risk | `nonvenomous`: non-venomous, not a python or boa | 2,575 | SnakeList checklist |
| | `constrictor-small`: python/boa with sourced length < 2.5 m | 6 | adult length data |
| | `hand` | 12 | species accounts |
| Insufficient information | `rearfang-unrated`: rear-fanged venomous, no clinical data for the species | 576 | data/venom-status.json (Weinstein et al. 2011) |
| | `frontfang-unrated`: elapid/viper/stiletto snake not on WHO's lists | 367 | WHO lists (absence) |
| | `sea-unrated`: sea snakes (WHO 2017 section 7.4 does not rate them) | 75 | WHO 7.4 |
| | `constrictor-nolength`: python/boa with no sourced length | 86 | - |
| Extinct | `fossil` | 169 | known only from fossils |

Totals: 4,273 pages = 387 medically significant, 20 can cause injury, 2,593 generally low risk, 1,104 insufficient information, 169 fossil (extinct).

Not "venomous = dangerous": 1,018 venomous species are "Insufficient information" and 3 venomous species are "Can cause injury"; not "non-venomous = harmless": 17 non-venomous species are "Can cause injury" and 86 are "Insufficient information".

## Honest limits
- **Per-species sourced: 408** (202 WHO species + 50 hand-written + 156 WHO genus listings checked against the species' countries, which are genus-level, not species-level). **Rule-based: 3,696** (non-venomous rule 2,575; rear-fanged 576; front-fanged 367; sea snakes 75; constrictors by length 9 / no length 86; SnakeList's giant list 8). Fossils 169.
- WHO's lists are from 2017 and are about antivenom priorities, not a full clinical review. Species described or renamed since then, and front-fanged species WHO does not list, are "Insufficient information" with "treat any bite as potentially serious" - even where a toxinologist might rate them low risk (for example small Australian burrowing elapids) or high risk. Sea snakes are all "Insufficient information" except the Common (Beaked) Seasnake.
- The "Generally low risk" text for most non-venomous species is templated (name, kind of snake, sourced length where there is one); it does not check every non-venomous species against the literature. Large non-constricting snakes (e.g. indigo snakes) are low risk by this rule.
- 86 pythons and boas have no sourced length (Olive Python, Oenpelli Python, most *Liasis*, *Corallus*, *Eryx*...), so they are "Insufficient information" rather than guessed. Adding lengths to data/adult-length.json moves them automatically.
- The Green Tree Python's sources say "greatly elongated foreteeth" and "nippy", not "backward-curving teeth": the text says what the sources say. Eduardo's other three examples match their sources.
- Defensive behaviour comes only from sentences in SnakeList's own species accounts; most species (and several famous ones, e.g. Burmese Python) show "Not described in SnakeList's sources yet".
- The app's existing "Dangerous to people" filter and "Harm" row still use the older #harm-data rules (by family); they can disagree with the page (e.g. the Green Tree Python is "Low risk" in the app box, "Can cause injury" on its page). Not changed here: changing the filter is a separate decision.
- Weinstein et al. (2011), Vitt & Caldwell (2014, used for the dentition definitions) and Ribeiro et al. (1999) are cited without a web link; their details were checked through citing papers and abstracts, not the full texts.
- The 5 "pro design" pages (Inland Taipan, Green Tree Python, Gaboon Viper, California Kingsnake, Smooth Green Snake) show the section too, but have no key-facts pill (their Quick facts box is a different design).

## Tests
- `tests/danger-v706.js` (new): **91 passed, 0 failed** - all 4,273 cards in data/danger.json with known category/rule/source keys; every one of 4,273 pages has `#danger` with a badge and an explanation; no "harmless" alone, no "aggressive", no "safe to handle"; key facts link on every living page; the six examples (category + named reasons + emergency box where medically significant + all six rows); 21 more well-known species have the expected category; 1366 / 390 / 320 x light / dark: no sideways scrolling, badge on screen, the key-facts link lands on the section, text contrast >= 4.5 (5.8-13.1); no page errors; the app's species box links to `species/...#danger`.
- Regressions: `species-v704` 266/0, `species-v698` ALL PASS, `shell-v698` ALL PASSED.

## Evidence (`docs/evidence/danger-v706/`)
Before (v7.05: the same place on the page showed only "Venom & safety") and after, side by side: `burmese-*`, `taipan-*`, `gtp-*`, `boomslang-*`, `corn-*`, `blind-*` x `desktop` / `phone`; plus `taipan-dark-after.jpg`, `burmese-dark-390-after.jpg`, `blind-snake-320-after.jpg`, `app-species-box-after.jpg`.

## Files
`tools/build_danger.py` (new), `data/danger.json` (new, 1.9 MB, one species per line), `data/danger-sources/who2017-appendix1.json` (new), `build_species.py` (one marked block `v7.06 DANGER TO HUMANS` before `SX_GROUPS`, plus 6 small marked hooks), `tools/species_pro.py` (danger section hook; sources without a URL listed without a link), `snakelist-synced.html` (species box row + one CSS rule), generated `species/*.html`, `species/sv.css`, `index.html`, `data/page-dates.json`, `tests/danger-v706.js`.
