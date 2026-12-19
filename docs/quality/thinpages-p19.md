# Thin (noindex) species pages - sourced accounts (round 19, area `thinpages-p19`)

Eduardo's request: "improve the 2,302 pages currently marked noindex with useful, species-specific information and reliable sources. Remove noindex from pages once they are ready, and include those pages in the sitemap. Avoid generic filler or invented facts."

| Item | Class | Why |
|---|---|---|
| Thin-page rule (`build_species.py`, `thin = ...`) | POLISH | A generated account counts only when it is "ready" (below); hand-reviewed accounts unchanged |
| Species page template / design | KEEP | The existing renderer already shows every account section; nothing in the page design changed |
| Ad rules (`tools/add_adsense.py`) | KEEP | Untouched: ready pages get ads automatically because they are no longer noindex |
| New: `tools/species_accounts.py` | NEW | Re-runnable tool that writes sourced accounts from The Reptile Database (+ cited Wikipedia descriptions) |

## Result (IMPLEMENTED + TESTED - NOT DEPLOYED)

* Starting point (base fea78f33e, `python3 build-site.py`): **2,302** noindex species pages (excluding the 3,813 redirect stubs). List saved during the work.
* Accounts written: **2,079** (`data/species-info/<id>.json` with `"generator": "tools/species_accounts.py"`); the 223 others have no Reptile Database account (fossils / names RDB does not list).
* **433 pages made indexable** (ids: `data/species-accounts-report.json` -> `ready`). They are now `index,follow`, in `sitemap-species.xml` (1,815 -> 2,248 URLs) and get ads by the existing rule.
* **1,869 still noindex**, with the reason per id in `data/species-accounts-report.json` -> `not_ready`:
  * 1,600 - no size or identification statement: RDB has temporarily withheld its descriptions/diagnoses for older species, and no cited Wikipedia description was available (see "Wikipedia" below);
  * 223 - no species account in The Reptile Database (fossil species or names not listed there);
  * 46 - a size/identification statement exists but fewer than two further sourced sections.
  * The 1,646 not-ready generated accounts still add their sourced statements (published range, type locality, name meaning...) to the pages, but the pages stay noindex.

Sections found on the 433 ready accounts: distribution with regions 395, type locality/specimen 369, identification (scale counts) 301, name meaning 255, size 197, habitat 88, similar species 27, abundance 20, diet 18.

## "Ready" - the rule (written into the tool and the test)

A page becomes indexable from a generated account only if the account has
1. at least one **size** statement (a total/snout-vent length from the published diagnosis RDB quotes, the measured holotype, or a cited Wikipedia description) **or identification** statement (at least two scale counts - dorsal rows, ventrals, subcaudals - from that diagnosis/description), AND
2. at least **two more** sourced sections among: distribution naming regions/provinces (a bare country list does not count - the map already shows countries), habitat (elevation or RDB's habitat note), diet, abundance, type locality/type specimen, name meaning, similar species named by RDB.

Reproduction (egg-laying / live birth) is written when RDB states it for the species (never when RDB marks it "imputed" from relatives) but never counts, because the page already shows it from the checklist data. "Original description" (the paper's title) and "Name history" are written but do not count.

`build_species.py` (D19-THIN comment): `info_ok = bool(info) and (not info.get("generator") or info.get("ready"))`; `thin = not info_ok and (...)` - unchanged otherwise. A not-ready account never un-noindexes a page.

## How statements are written (no copying, no invention)

Each statement is one fact pulled out of the species' RDB page (or its cited Wikipedia "Description" section) by a pattern, and written in a SnakeList sentence, with `src` keys (`rdb`, `desc` = the original description from RDB's reference list, `wp`):
* size: "Its published diagnosis gives a maximum total length of 246 mm." - the qualifier ("at least", "up to", "maximum") is kept; a single-specimen length is never presented as the species' size (except as "The holotype ... is a female measuring 660 mm" with that label);
* scales: "The diagnosis in its description gives 198-214 ventrals in females; 54-65 subcaudals in females." - "in males/females" is kept when the source gives one sex;
* distribution: RDB's list with regions, without its literature pointers; N/S/E/W expanded to words; "?" -> "(uncertain)";
* type locality, holotype sex/size, name meaning ("The name *x* honours ..."/"comes from ..."), habitat/diet/abundance notes only when short and list-like (longer prose and quotations are skipped - they would be copied text);
* nothing from the genus or family; nothing when the source is silent. RDB's "Unfortunately we had to temporarily remove..." notice is stripped (tested).
* Generated accounts get `"status": "limited"`, so the page shows its existing "Little is known about this species" note.

Wikipedia: only the article's Description section, only if it cites a source, and not when the title redirects to another taxon. **Wikipedia's API rate-limited this network (HTTP 429)** after 200 of 2,079 species; only 21 ready accounts use it. Bypassing the limit (other user agents / endpoints) was not attempted. Re-running `fetch` on another day picks up where it stopped and will likely make more pages ready.

## Spot-check (20 random ready accounts, each statement re-read against the cached RDB/Wikipedia source)

Sample (seed 2026): atractus-altagratiae, dipsas-pratti, lycophidion-hellmichi, lycophidion-namibianum, platyceps-elegantissimus, atractaspis-dahomeyensis, bothrops-sazimai, opisthotropis-hanseli, pareas-modestus, micrurus-spurrelli, hebius-weixiensis, thrasops-flavigularis, oligodon-booliati, metlapilcoatlus-borealis, siphlophis-worontzowi, telescopus-pulcher, tantilla-tecta, lycodon-truongi, tantilla-boipiranga, tantilla-vulcani.

First pass found **5 errors in 4 accounts, all fixed in the tool and re-checked**:
1. bothrops-sazimai, tantilla-boipiranga: ventral/subcaudal ranges given for one sex were written without "in females"/"in males" -> clause-level sex detection added.
2. tantilla-vulcani: "males with 139-147 ventrals ... females with ... 37-45 subcaudals" was written as two unqualified ranges (mixing sexes) -> look-back for "males with"/"females with" added; now "139-147 ventrals in males; 37-45 subcaudals in females".
3. thrasops-flavigularis: "13-15 rows at midbody" was read as "15" -> ranges before "rows" handled; now "13-15 scale rows at midbody".
4. opisthotropis-hanseli: the name meaning copied a long quotation from the paper -> quoted passages are now skipped.
Also fixed: tantilla-tecta "in female" (from a comparison clause) -> "in females" (the source: "158-159 ventrals in two known females"); a Wikipedia "15 rows" no longer labelled "at midbody" when the text doesn't say so; dorsal counts written "Dorsal scales" (capital) were missed; type localities with coordinates in straight quotes were dropped; "Elevation:" lines kept out of the range text.
After the fixes all statements in the 20 accounts match their source (numbers, sexes, places, names). Statements left out where the regex is unsure (e.g. "ventrals, excluding preventrals, 175-181 in males" in dipsas-pratti) are simply missing, not wrong.

## Rendering checks

* `tests/thinpages-p19.js`: 8 random ready pages at 390 px (mobile) and 1366 px - indexable, show the account, no console errors (CORS errors of the page's own Wikidata/Wikipedia lookups from localhost are filtered; they happen on every page locally), no sideways scroll.
* Looked at: achalinus-juliani (1366 light, 390 dark), bothrops-sazimai (1366 light + dark), tantilla-vulcani (1366 light, 390 light) plus the 8 test pages' results. Sections land in the existing cards: Identification > Appearance, Range & habitat > Published distribution + Habitat, Size & records, Behaviour & diet, Family & taxonomy > Classification notes, Other scientific names (RDB synonyms), Discovery (authority from RDB).
* Before/after (1366 px, light, same page state): `docs/evidence/thinpages-p19/side-by-side-{achalinus-juliani,bothrops-sazimai,tantilla-vulcani}.jpg` (single images `before-*`/`after-*`), phone `after-phone-390-dark-light.jpg`.
* Known minor: when the RDB diet note is longer than 90 characters, the Quick facts line still lists "diet" under "Not yet documented here" although the Diet section shows it (sazimai). The map in full-page screenshots is blank only because it lazy-loads on scroll (checked: renders when scrolled to).

## Tests (run on the built site, port 9521)
thinpages-p19 ALL PASS (2,536 indexable / 1,869 noindex; sitemaps = exactly the indexable pages) · data-seo 39 PASS · seo-p19 44 PASS · species-p18 572 passed, 0 failed · home-p17 17 passed · shell-v698 ALL PASSED.

## Re-run (after the living-species helper's cards are merged)

```
export SL_ACCOUNTS_CACHE=/path/outside/repo/accounts-cache   # default /tmp/snakelist-accounts-cache
python3 tools/species_accounts.py ids --build   # runs build-site.py with SL_THIN_OUT / SL_THIN_IGNORE_GEN: lists every candidate
python3 tools/species_accounts.py fetch         # only pages not in the cache (RDB ~3 workers x 1 req/s; Wikipedia stops on 429)
python3 tools/species_accounts.py write         # rewrites its own accounts + data/species-accounts-report.json
python3 build-site.py
```
(`python3 tools/species_accounts.py all` does the three steps.) New cards not in `data/sci-status-rdb.json` are fetched by `species?genus=&species=`. Hand-reviewed accounts (no `generator` key) are never touched. This round's cache: `/tmp/claude-0/s/567477170536/scratchpad/thinpages-p19/cache` (2,079 RDB pages, 200 Wikipedia entries).

## Unfinished
* 1,600 pages wait for a size/identification source: more Wikipedia descriptions (blocked by rate limit today) or RDB re-publishing its withheld descriptions.
* No IUCN additions (the status already in the data is unchanged).
