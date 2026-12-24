# lang-cards-p23c: cards that a search, filter or "Show more" brought out stayed in English (24 Dec 2026)

Status: **TESTED - NOT DEPLOYED**. The version is not bumped.

## The bug

This was measured live on snakelist.com with the real Google Translate widget, in Portuguese, at 1366 px and 412 px.

- After typing "Bothrops", the new cards kept their English names, for example "Brazil's Lancehead (oligobalius)".
- Sometimes their "Want to see" stayed English too.
- The result line and the tabs were translated.

## Root cause (Google's element.js, confirmed in the live page)

I read Google's widget code (`el_main.js`, prettified; legacy mode, class `Sy`, walker `hy.prototype.j`, chunk class `Gv`, batch class `Ny`). Then I checked each step in the running page.

1. **All 4,591 cards are always in the page.** A search does not insert new cards. It shows cards that were `display:none`.
   - On the website most of those cards are "light" (`SL_LIGHT`): only `.card-name`, `.card-sci`, `.note-btn` and `.photo-btn` are left in them.
   - `full()` makes a card whole as it is shown. It builds new tags and buttons from stored English markup, and moves the **same** name element and text node into the new card.
2. **Google walks the hidden parts too, and marks every text node it reads.**
   - Visible nodes are walked first. Hidden ones are put off (`gy(...,!0)`, queue `G`) and walked afterwards.
   - Each text node read goes into a chunk. The chunk constructor (`Gv`) calls `Fv(node)`, which sets an expando `_gt_<random> = 1` on the node.
3. **A batch is only sent once it is on screen.** Each batch (`Ny.trackVisibility`) waits on an IntersectionObserver before it is sent for translation. A batch made of hidden text never comes on screen, so it is never sent.
   - It can also be dropped. `Sy.Rd` → `sy.clear()` stops the batches still waiting when a pass ends.
4. **A marked node is never read again.** In the walker, `oy()` makes any node with the mark (`Jv(node)`) untranslatable.
   - So a card name that was read while its card was hidden stays English for good once its batch is lost, however quiet the page is.
   - The card's tags and buttons are new nodes, so Google translates those. That is why the name was English while "Quer ver" or the tags next to it were Portuguese.

What I measured in the live page:

- **At load, 1,892 to 2,736 hidden card names already carried the mark** (3 runs). Google had translated 123 to 248 hidden cards whose batch happened to include visible text.
- **After a search, every name left in English carried the mark:** 17 of 17 in one run, 8 of 8 in another.
- **Swapping such a text node for a new one with the same text got it translated within about 8 s.** A cloned card was translated too. Changing the text of the same node, or scrolling, did not help.
- **The old build is not stuck every time.** Some marked names are translated once they come on screen (their batch was still waiting), and some never are.
  - 3 of my 7 real-widget runs of the old build left names on screen in English for 30 to 60+ s.
  - The other runs translated them, but late: 10.7 to 26.7 s after the action.
- **The same mechanism hit the card's "★ Want to see" label.** It is `display:none` until you tap the button. After a tap it stayed English in 3 of 4 old-build runs.
- **Google also sent the hidden names in its requests.** After one search it made 34 to 61 translation requests, with batches of 100+ hidden names ("Desert Kingsnake", "Milk Snake", ...).

## The fix

All changes are in `snakelist-synced.html`. `index.html` was rebuilt from it.

1. **Light cards, `gtSync()` / `gtMask()`** (new, after the `sl-card-parts` block):
   - In a Google-translated language, every card that is not shown carries `translate="no"`. That means light cards, and whole cards that a filter hid.
   - The shown whole cards do not carry it.
   - Inside `translate="no"`, Google reads nothing and marks nothing. When a card is shown, `show()` and `full()` remove the attribute. Google's observer reacts to that change (it ignores only batches on elements whose class contains "translate"). The card is then fresh to Google and is translated with the next pass.
   - `show(ids)` calls `gtSync(ids)`. `full(c)` closes again a card made whole while it is off the list, for example by `wake()`.
   - A language picked later is handled: on `sl-lang-changed`, and when `translated-ltr` appears on `<html>`, the hidden cards are closed.
   - Back in English, everything is opened again. In English no card ever gets the attribute.
   - Only attributes set by this code are removed (a WeakSet).
   - After the first full pass, each refresh changes only the cards that leave or join the list.
2. **`.wish-btn .wish-on` / `.wish-off` CSS:**
   - The label not in use is no longer `display:none`. It is kept laid out but out of sight: 1 px, `position:absolute`, `clip-path: inset(50%)`.
   - So Google reads it with the rest of the card, and after a tap on "Want to see" the label is "★ Quer ver".
   - In English the button is the same size (107.88 x 28 px), and its label has the same width (84 px), at 1366 and 390 px.
   - Compared pixel by pixel with the old build: identical on the phone. On desktop there is a subpixel text antialiasing difference (max 92/255 on 357 pixels of the text), and the two look identical when viewed.

I did not re-trigger a whole-page translation, and I did not change the language. Nothing flashes back to English.

## Numbers (real Google widget, Portuguese, local build; seconds from the last letter typed / the click)

| | Old build (v7.18 + p23b) | New build |
|---|---|---|
| Desktop 1366, search "Bothrops", cards on screen translated | 13.9 s, 14.8 s, not after 30 s, not after 60 s | 4.3, 2.1, 5.3, 3.2, 3.5, 4.7 s |
| Phone 412, search, cards on screen | 1.8 s, 6.4 s | 1.5, 1.1, 4.4 s. The very first run timed from before the search had finished, so its 0.0 s is not counted. |
| Viper chip (desktop) | 0.8 s, 10.7 s, 26.7 s | 0.1 to 1.6 s |
| Show more + scroll (desktop) | 12.8 s, 14.0 s, 14.3 s, not after 30 s | 0.5 to 3.6 s |
| "★ Want to see" after a tap | English after 30 s in 3 of 4 runs | Portuguese within 0.2 to 3.3 s; failed in 1 run before the CSS change, 0 after |
| Result names Google never touched 30 s after the search | desktop 8, 9, 11, 17, 18, 19, 23 of 60; phone 27, 48 of 60 | desktop 0 of 60; phone 7 of 60, all far below the screen, translated by the time they came on screen |
| Hidden card names marked at load | 1,892 to 2,736 | 0 |

The cost of the new code: see "Cost" below.

## Tests

New file: `tests/lang-cards-p23c.js`.

**A. English.** No card gets `translate="no"`, and the names and "Want to see" stay English after a search.

**S. Stand-in Google.** This modelled widget follows what the real one does:

- It marks every text node it reads.
- It translates only nodes that are laid out.
- A hidden node goes into a batch that is never sent.
- It never reads a marked node again.
- It ignores batches on `translate` / `goog-` classes.

Checks:

- S1: at load, no hidden card can be read.
- S2: after the search, all 60 cards are translated, scientific names are untouched, and "★ Want to see" is translated after a tap.
- S3: Viper chip.
- S4: Show more and scrolling.
- S5: sort Z-A.
- S6: Portuguese picked from the menu after loading in English.

**R. Real widget** (REAL=1), desktop 1366 and phone 412:

- search, then scroll down the results;
- tap "Want to see";
- Viper chip;
- Show more and scroll.

Each must be translated on screen within 30 s, and scientific names must be unchanged.

Results:

- **New build:**
  - A + S: 20 passed, 0 failed.
  - Final run with the real widget (`REAL=1`): 34 passed, 0 failed.
  - An earlier R run passed 14 of 14.
  - An R run before the `.wish-on` CSS change failed once, on "★ Want to see".
- **Old build:**
  - S: 7 or 8 passed, 8 or 9 failed. Hidden card text marked: 4,880. Names stayed English after the search, Show more, the sort, and a language picked later.
  - R: 10 passed, 4 failed in one run (names on screen English after 30 s; "★ Want to see" English) and 13 passed, 1 failed in another. As said above, the old failure in the real widget is intermittent.

Regression suite, run one test at a time against the new build:

| Test | Result |
|---|---|
| lang-fix-p23b | 47/0, and 47/0 again after the last change |
| lang-p23 (own server, port 9664) | 56/0 |
| home-p23 | 94/0 |
| map-p23 | 60/0 |
| photo-p23 | 28/0 |
| mobile-p18 | 221/0 |
| buttons-p18 | 264/0 |
| filters-hover-p22 | 97/0 |
| neon-p23 | 63/0 |

Nothing flaked.

## Evidence

All in `docs/evidence/lang-cards-p23c/`, real widget, Portuguese:

- `before-*` / `after-*`, desktop 1366 and phone 412: 10 s after typing "Bothrops".
  - Before, phone: "São Paulo Lancehead" is still English and has no "Quer ver".
  - Before, desktop: most names had come through by 10 s in that run, but "Lancehead de Jabre" is the last card and has no "Quer ver".
  - After: every card name and "Quer ver" is Portuguese.
- Honest note: in this environment the old build's English names were often translated late, once they came on screen, rather than never. I could not reliably capture an old-build picture of a name still English minutes later, though the test runs above show it happening.

## Cost

Measured with the real widget on a 412 px phone profile with 4x CPU slowdown. Load, wait 20 s, search "Bothrops", then measure for 20 s.

| | Old | New |
|---|---|---|
| Translation requests at load (count / bytes sent) | 5 / 16,948 | 4 / 13,588 |
| Translation requests after the search | 15 / 50,460 | 7-9 / 23,706-30,223 |
| Long tasks in the 20 s after the search (total) | 18.5 s | 17.0-17.6 s (most are the app's own work and photos, not this fix) |
| Cost of `gtSync` per refresh (each letter typed) | - | 6-10 ms in a first version that went through all 4,591 cards; ~0.0-0.1 ms now (it only changes the cards that leave or join the list) |

There is no page re-translation and no flash: Google's normal pass picks up the new cards.

## What is still weak

- Google's widget still decides when to translate. Cards on screen took 1 to 5 s in my runs. It depends on Google's servers and on how busy the page is.
- Text shown later inside a shown card that is still `display:none` when Google reads it is still exposed to the same loss. "★ Want to see" is fixed; I found no other such text in the cards. The hidden tags (`.sl7-quiet`) and the "No common name" line are never shown. Panels elsewhere on the page that open from `display:none` may have it too. I did not audit them in this round.
- Scrolling far down a long list: the cards come out as they are made whole (`nearFull`, a few screens ahead). In my runs they were translated by the time they were on screen.
- `nameText()` and other code that reads a card's name from the page get the translated name once a card is translated. This was already so for shown cards before this fix.
