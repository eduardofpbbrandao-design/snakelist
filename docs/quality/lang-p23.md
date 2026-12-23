# lang-p23 - language, translated links and the 404 (23 Dec 2026, evening brief)

Rows: D23B-404, D23B-LANG, D23B-LANGKEEP, D23B-LONGLBL, D23B-LANGROUTES. Tests: `tests/lang-p23.js`. Evidence: `docs/evidence/lang-p23/`.

| Item | Class | One line |
|---|---|---|
| Species links built from visible names | REBUILD (bug) | 4 link builders slugged the on-screen (Google-translated) name; now the untranslated `data-name` |
| Scientific names | POLISH | `translate="no"` + `notranslate` everywhere they are drawn, app and every generated page |
| 404 page | POLISH | stays a genuine 404; new resolver + "Did you mean" from a small `species/slug-index.json` |
| Language persistence | REBUILD | one source of truth (`localStorage sl-lang` + `sl-lang-at`), loaded on every page; account sync |
| Long labels | POLISH | card buttons keep one line; overflowing words clip inside the button with an end fade (RTL aware) |
| Language menu, design, colours | KEEP | unchanged (only the redundant "Make default" row is hidden) |

## 1. D23B-404 - Eduardo's 404 (reproduced in a real browser with the real Google Translate widget)

**Reproduction** (`/tmp` script, Chromium through the proxy, real `translate.google.com/translate_a/element.js`): open the app, pick
Portuguese in SnakeList's own language menu, search "pauloensis", click the card's name -> the browser went to
`/species/jararaca-do-cerrado-pauloensis-bothrops-pauloensis.html` -> **404 "This page isn't on SnakeList"**.
Screenshot of the translated card before the click: `docs/evidence/lang-p23/before-pt-card-real-gt-1366.jpg`.

**Root cause** (`snakelist-synced.html`): four copies of the species-address builder did
`slug(card.querySelector(".card-name").textContent) + "-" + id` - i.e. the visible common name, which Google Translate rewrites
("Cerrado Lancehead (pauloensis)" -> "Jararaca-do-cerrado (paulensis)"):
1. the checklist card's click handler (the script after the photo sprites: "the page's address carries the common name too");
2. `spPageUrl()` in the map species box script - also behind `window.SL_SP_PAGE_URL(id)`, used by the map box's *See more info*,
   the photo viewer's *See more info* / *Explore in 3D*, Compare / Similar snakes, the 3D window, the danger link, Sightings;
3. `pageUrl()` of the quick preview (`#qp-sheet`);
4. `pageUrl()` = `window.SL_PAGE_URL` of the design preview (card name links, countries list).
The id part in Eduardo's address ("bothrops-paulensis") was also rewritten, so a scientific name in the visible text had been
translated too (the no-common-name cards' big scientific name and the map box's name were not marked `translate="no"`; a browser's
own translator also ignores it sometimes) - so the fix must not rely on names on screen at all.

**Fix**
- All four now slug `card.getAttribute("data-name")` (an attribute - translators never touch it). Checked offline for all 4,591 cards:
  `slug(data-name)-id` equals the catalogue's `page` for every species (0 mismatches). Other routes audited: the hero photo link (a
  prebuilt slug), country/region/city "Read all about" links (data keys), search, Similar snakes, map popups (ids) - none read text.
- Scientific names marked `translate="no"` + `notranslate`: the app's `keep()` (language menu script) now covers `.card-sci`
  (not "No common name", which is meant to be translated), a no-common-name card's `.card-name.is-sci`, the map box name/sci, search
  suggestion / quiz / quick preview / compare / photo-viewer classes and `<i>` inside species links; a MutationObserver keeps doing it
  for content drawn later; light cards (`SL_LIGHT` stubs) get it as they are rebuilt. In English it runs once when idle (so a
  browser's own translator keeps them too). On every generated page (species, family, genus, country, region, city, About, All
  about snakes, 404) `tools/sl_lang_pages.js` marks `<i>`/`<em>` holding a genus/binomial/trinomial and the pages' sci classes.
- **404 resolver** (`404.html`; GitHub Pages still answers **404**, the page never redirects unknown addresses home): for
  `/species/<anything>` it loads `species/slug-index.json` (258 KB, 69 KB gzipped, built by `tools/build_slug_index.py` from
  `data/catalog/catalog.json` + the app's `SL_ALIAS`, run at the end of `build-site.py`) and redirects (`location.replace`) only when
  exactly one species fits: (1) the last two words are a species id, or one older name of it (synonym / merged card / SL_ALIAS);
  (2) the genus is right and the epithet is within edit distance 2 of exactly one species (or older name) of that genus;
  (3) the genus is 1 letter off and the epithet exact; (4) the words before are exactly one page's common-name part. Otherwise:
  "Did you mean..." with the 3 closest species (genus, epithet distance, common-name words) + the search box, still a 404.
  Proven: `/species/jararaca-do-cerrado-paulensis-bothrops-paulensis` -> `/species/cerrado-lancehead-pauloensis-bothrops-pauloensis`
  (status 404 first, then the redirect; tests C). Screenshots `404-did-you-mean-1366.jpg`, `404-did-you-mean-390.jpg`.

**After (real Google Translate)**: translated nav `after-pt-nav-real-gt-1366.jpg`, map toolbar `after-pt-map-toolbar-real-gt-1366.jpg`; the same click opens `/species/cerrado-lancehead-pauloensis-bothrops-pauloensis.html`, in
Portuguese, and it is still Portuguese after a refresh: `after-pt-card-real-gt-1366.jpg`, `after-pt-species-after-refresh-real-gt-1366.jpg`.

## 2. D23B-LANGKEEP - the language is kept (one source of truth)

**Root causes**
- The v6.28 menu kept a picked language only for the visit (`sessionStorage sl-lang-now`) and opened every new visit / new tab in
  `sl-lang-default` (English unless "Make default" was pressed) - so "return later" reset it.
- The species, family, genus, country, region, city, About, Install, Privacy, All about snakes and 404 pages had **no** translation
  loader at all (only `lang()` reading `sl-lang` for Wikipedia text in `sp.js`/`country.js`/`sl-fx.js`), so opening a species page
  from a Portuguese app showed English (unless the browser's own translator happened to be on).

**Fix**
- `localStorage "sl-lang"` (no key = English) is the one source of truth; picking a language in the menu saves it together with
  `sl-lang-at` (when) - a pick is always remembered, so the "Make default" row is hidden (`sl-lang-default` is kept equal for older
  readers; `sl-lang-now` is only read once to carry an old choice over). Nothing changes the language without a pick in the menu.
- `tools/sl_lang_pages.js` (copied by `build_species.py` into `species/sl-fx.js`, `sp.js`, `country.js` and written as
  `species/sl-lang.js`, loaded by `404.html` and `about-snakes/` via `tools/about-snakes/page.src.html`) reads `sl-lang` on load,
  sets the `googtrans` cookie and runs the same Google Translate element as the app; English: does nothing (removes a stale cookie).
  It runs deferred, so a page shows English for a moment before Google's translation arrives (same as the app on load).
- Signed in: `events/cursor.js` already saves small settings in `prefs/{uid}.cursor.p` (a JSON string - no Firestore rule change);
  `lang` + `langAt` ride along. On sign-in the **most recent explicit choice wins**: the account's if its `langAt` is newer than this
  device's `sl-lang-at`, otherwise this device's choice is saved up. Signed out, the device's choice is used.
  (Not tested against real Firestore here - no credentials in this environment; the code path is the same as Text size's.)

## 3. D23B-LANG - "applies to everything"

- Google Translate translates every text node it can see, including dynamically added panels, popups and toasts (it observes the DOM),
  placeholders (seen translated in the screenshots) and the `embed=map` iframe (a species page: now carries the loader).
- Words drawn with CSS `content:` were invisible to it. The map toolbar (Bookmarks, Full screen / Exit, Layers, My lists, Near me),
  "Active filters:", Compare's "This snake" and "No photo" now get their translation: the English words sit as real invisible text
  (`#sl-tx-pool`, only created once a translation is on), and a generated style shows Google's translation in the `::after`/`::before`.
- Still not translatable (honest list): words inside images and canvas (the map's country names drawn on canvas, the 3D viewer's
  labels, photos), the filter section sub-lines on phones (`.fsec-t[data-sub]::after content: attr(data-sub)` - home-p23's filters
  code, left to them), the note button's `attr(data-when/where)` (user data, fine), `aria-label`/`aria-description` attributes
  (Google's widget does not translate them; screen-reader users hear English there), and what Google's machine translation chooses to
  leave (German kept "Mark Seen" and "Often recorded" in English in the real run - a translation-quality limit, not a missed node).
  Also seen once with the real widget: the SnakeList Plus card in the header (`#slp-card`, rebuilt with innerHTML by its own script)
  stayed English while the page around it was Portuguese - not marked notranslate (checked); probably Google missing content that is
  replaced after its pass. Not fixed here (evidence: `after-pt-map-toolbar-real-gt-1366.jpg`, top right).

## 4. D23B-LONGLBL - long labels

Measured with the real widget in Portuguese, German, French, Spanish and Arabic at 1366 / 768 / 390 / 360 (`/tmp` script
`longlbl.js`): the main real problem was the card's **See more info** ("Weitere Informationen anzeigen", "Veja mais informações",
Arabic) running out of its button and over the **3D** button, and **Mark seen** clipped on both sides (centred). Fix
(`<style id="sl-lang-p23-css">` + `<script id="sl-lang-p23">` "sl-lang-fit shared", also copied to the pages):
the buttons stay one compact line (design kept); words clip inside their button; only when they really don't fit the words (never
the button's border/background - they are wrapped in `span.sl-ll-t`) get a subtle mask-image fade at the logical end; with
`html.translated-rtl` the words run right-to-left and fade on the left. English: no fade anywhere (test D3). The full label stays in
the DOM, so screen readers read all of it; no `title` tooltips were added. Species pages: the "RANGE/STATUS" label column was a
fixed 62px and "INTERVALO" ran into its value - now `minmax(62px, max-content)` (`build_species.py`, p18 CSS).
Before/after: `longlabel-de-1366-before-top-after-bottom.jpg`, `longlabel-360-pt-ar-before-left-after-right.jpg` (top before: label over the 3D button; bottom after: faded inside).
Left alone: the "?" help buttons report 6px of scroll overflow in every language including English (invisible); a German
"Weihnachtshütte" tab at 768 is 8px over (not on screen in the shots - not changed).

## 5. D23B-LANGROUTES

`tests/lang-p23.js` E: with Portuguese saved, `?tab=map`, `?tab=sightings&sj=...`, `?tab=updates`, `?fam=Viperidae`, `?q=Bothrops`,
`?sp=<id>`, `?vs=<id>`, `#plus` open translated and stay translated after a reload; A4: family, genus, country, About SnakeList,
All about snakes, Install, Privacy and a 404 page are translated; A5: a new tab; A6: switching back to English is kept too.

## Tests

`PORT=9613 node tests/lang-p23.js` (starts its own GitHub-Pages-like server, `tests/fixtures/ghpages-serve.py`, so unknown addresses
get `404.html` with status 404; Google Translate is replaced by a stand-in that rewrites words, so no network is needed):
see `docs/evidence/lang-p23/test-lang-p23.txt` for the last run. The real widget was used separately for the reproduction, the
after-shots and the long-label measurements.

## What remains

- The translation itself is Google's: quality, the moment of English before it arrives on each page load, and any word it leaves.
- `aria-*` attributes and canvas/image text (above).
- Account sync not exercised against a real Firebase project in this environment.

## Regression run (built page, one at a time, after the last change)

lang-p23 56/0 · shell-v698 173/0 · home-p17 17/0 · species-p18 572/0 · catalog-p23 56/0 · filters-hover-p22 97/0 · neon-p23 63/0 ·
mobile-p18 221/0 · buttons-p18 264/0 · sightings-p22 61/0 (passed/failed).

## Shared code touched (merge notes)

- `snakelist-synced.html`: the language menu IIFE (persistence block, `keep()`/`keepIn` + observer, `setNow`, `translateTo`,
  `SL_LANG_PREF`, `SL_LANG.code`, "Make default" hidden); the `nameText`-light-card rebuild line (`SL_SCI_NOTRANSLATE` also for a
  no-common-name big name); `spRender()` (map box: sci `translate="no"`, "No common name" gets class `no-common`); one line in each
  of the 4 `pageUrl`/`spPageUrl`/card-click builders (`data-name`); new blocks at the end: `<style id="sl-lang-p23-css">`,
  `<script id="sl-lang-p23">` (long-label fit "sl-lang-fit shared" + CSS-drawn words pool).
- `events/cursor.js` `saveAccount()` + the `auth` handler (lang/langAt in `prefs/{uid}.cursor.p`).
- `build_species.py` (loader + fit copied into FX_JS / `species/sl-lang.js`; `.sx-meta` label column), `build-site.py` (runs
  `tools/build_slug_index.py`), `404.html`, `tools/about-snakes/page.src.html` (loads `../species/sl-lang.js`).
- New: `tools/sl_lang_pages.js`, `tools/build_slug_index.py`, `species/sl-lang.js`, `species/slug-index.json`, `tests/lang-p23.js`,
  `tests/fixtures/ghpages-serve.py`.
