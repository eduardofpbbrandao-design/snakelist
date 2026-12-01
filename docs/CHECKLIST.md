# SnakeList — open requests checklist (keep this up to date every session)

Started 1 Dec 2026, from Eduardo's requests of 30 Nov – 1 Dec 2026. Older batches are in `docs/REQUESTS.md`.
Rules: **Verified** = the result itself was checked (screenshot, test against the real page, or Eduardo saw it).
Code changed but not checked = **In progress**. Eduardo's "this is wrong" always wins over a test.

Status: ⬜ Not started · 🟡 In progress · ✅ Verified complete · ⛔ Can't be done (reason given)

## A. Christmas — biggest problems first
| # | Request | Status | How it was checked / what's left |
|---|---|---|---|
| 1 | Advent says "Sign in" while Eduardo is signed in | 🟡 | v6.51: no Sign in button when signed in (test 16/16 + screenshot). Full syncing to the account needs Google sign-in enabled in Firebase (Authentication → Sign-in method → Google) |
| 2 | Delete hover effects where buttons move or colours slide (Christmas + all buttons) | ✅ | Live in v6.51 (1 Dec). Eduardo saw the wash on v6.50 before it went live. test hovers every button on the page, Christmas tab, Cabin, Advent and welcome panel (10/10) + before/after screenshot |
| 3 | Stocking tick: only add Christmas stripes, keep the same shape | 🟡 | v6.51: v6.48 shape restored, stripes on the leg only (side-by-side picture checked). Waiting for Eduardo's OK |
| 4 | SnakeList flashes in the last 10 seconds of a countdown | ✅ | v6.51: test at 24 Dec 23:59:50 in Lisbon and New York (18/18) + screenshot |
| 5 | "View a snake in 3D / Tap your present" hint box covers the 3D view | ✅ | v6.51: before/after screenshots |
| 6 | More (realistic) snow on the SnakeList letters | 🟡 | Changed in v6.49; Eduardo hasn't approved the look yet |
| 7 | Countdown shows straight away (no 20 s wait) | ✅ | Test: box in the page before load finishes (v6.48) |
| 8 | Christmas at midnight in your own time zone (New Zealand earlier) + time zone setting | ✅ | Tests with simulated dates: Lisbon, Auckland, Los Angeles (v6.48) |
| 9 | At zero, reopen into the Christmas opening; then count to Christmas Day | ✅ | Tests at 00:00:05 Dec 1, Dec 24/25/26 |
| 10 | No "−" button on the countdown | ✅ | Test + screenshot |
| 11 | Countdown in light mode uses the light green page background, not white | ✅ | Screenshot v6.50 |
| 12 | Countdown smaller/tidy on narrow screens, numbers further left | ✅ | Screenshots 320–1280 px (v6.48) |
| 13 | Merry Christmas panel without empty space | 🟡 | Measured by test (569 px tall); Eduardo hasn't confirmed |
| 14 | Christmas logo + tab icon switch at midnight | ✅ | Test (v6.48) |
| 15 | Christmas music: famous songs like "All I Want for Christmas Is You" | ⛔ | Copyrighted recordings can't be used. 3 public-domain carols added (8 songs total) |
| 16 | Installed app icon turns Christmas without reinstalling | 🟡 | Works on Chrome/Android when the browser rechecks; ⛔ not possible on iPhone/iPad |
| 17 | Big Christmas polish brief (Advent doors, rewards, Cabin, Serpent, mobile) | ⬜ | Not started in this round |

## B. Main site
| # | Request | Status | How it was checked / what's left |
|---|---|---|---|
| 18 | Opening: three words, no paragraph, no Explore button | ✅ | Screenshot (live v6.49) |
| 19 | Opening: SnakeList words always in the middle | ✅ | Measured on all 11 photos: 0 px off (phone/iPad), 5 px desktop (scrollbar) |
| 20 | Logo doesn't shrink then jump big | 🟡 | Measured stable on desktop; needs Eduardo's device check |
| 21 | Filter buttons "in the sky" when SnakeList opens | 🟡 | One cause fixed (countdown sizing, test passes); a rare jump not reproduced reliably — needs Eduardo's check |
| 22 | Opening starts right away, smooth on iPad | 🟡 | No floating words; "Loading" only after 2.4 s; iPad smoothness not proven |
| 23 | Settings: opening photos as pictures + Test button that returns to your place | ✅ | Test: same card at same position after Test |
| 24 | Quiz: smaller buttons, no numbers, no "SnakeList lists it as" | ✅ | Before/after screenshots |
| 25 | "See snakes from your country" box stays until X | ✅ | Test after 12 s, scroll, tab change |
| 26 | "Have an idea?" tip stays while scrolling | ✅ | Test: same gap while scrolling |
| 27 | Photo viewer X centred, one border | ✅ | Zoomed screenshot |
| 28 | Wi-Fi mark top-left | ✅ | Test incl. offline |
| 29 | Map 3D button bottom-right corner | ✅ | Test: corner, no overlaps |
| 30 | Map borders better | ✅ | 44 before/after screenshots |
| 31 | Map reset button normal size | 🟡 | Same size in Chromium already; icon redrawn — needs Eduardo's device check |
| 32 | Card tags flying when moving across cards | ✅ | Diagonal sweep test: tags move ≤3 px with the card |
| 33 | Pop-up effect in more places | 🟡 | Added to achievements cards (CSS only, not hover-checked) |
| 34 | No dead / eating snakes in photos | 🟡 | 98 flagged, 41 replaced, 56 removed, 5 eating replaced; ~160 non-iNaturalist photos only partly checked |
| 35 | Opening photo = the species' card photo | ✅ | 9 species switched, 11 already matched |
| 36 | Pampas Lancehead big photo ≠ card photo | 🟡 | Cause: old saved photos on the device; v6.49 clears them when photos change — needs Eduardo's check |
| 37 | iPad bugs | 🟡 | No errors found in iPad emulation; real iPad not checked |
| 38 | Memory: Eduardo measured 700 MB (1 Dec); target ~100 MB | 🟡 | v6.49 trims weren't enough. Now: only the cards on screen kept in the page, big data moved out of the page, map/images freed when hidden. Before/after numbers will be reported honestly |
| 39 | Install page redesign, better colours site-wide | 🟡 | Install page done with screenshots; colour audit only partly done |
| 40 | App looks like a real app | 🟡 | Installed-app look done; Google Play is Eduardo's |
| 41 | Huge QA/mobile briefs (bottom navigation, click-every-button audit) | ⬜ | Not started |

| 41b | "Add another account" opens sign-in straight away, no reload | 🟡 | v6.53 live: sign-in opens in ~10 ms with no reload (test 34/34). One quick reopen remains AFTER the new account signs in, so the list loads for that account. Waiting for Eduardo to try it |

## C. 3D
| # | Request | Status | How it was checked / what's left |
|---|---|---|---|
| 42 | Slither smoothly, no stop-and-reset | 🟡 | Head spin fixed (147° bend → 5°); a small blip remains |
| 43 | Correct head shapes, colours, patterns, eye colours for every species (check online) | 🟡 | Eduardo (1 Dec): still wrong, e.g. corn snake. Round 2 running: corn snake + 40 famous species. Before that: 30 of ~4,243 checked against 6 photos each, 19 fixed (incl. Sanzinia). Copperhead hourglass, puff adder chevrons, rattlesnake diamonds still wrong |
| 44 | Smooth Green Snake: white belly, smaller eyes | 🟡 | Rendered side by side with photo; not seen on a real graphics card |
| 45 | 3D too laggy; slow to respond to every button (open, mouth, slither, habitats, quality…) | 🟡 | Eduardo (1 Dec): less laggy but buttons slow. Being measured + fixed per action |
| 45b | 3D glitches: card labels show through the 3D view; title text highlighted blue | 🟡 | Being fixed (Smooth Green Snake screenshot, 1 Dec) |

## D. Plus, ads, photos
| # | Request | Status | How it was checked / what's left |
|---|---|---|---|
| 46 | SnakeList Plus €4.99/year, no €0.21 | ✅ | Page test |
| 47 | Move off Firebase Extensions to supported functions | ✅ | 23 function tests; Eduardo deployed them (1 Dec) |
| 48 | Stripe webhook + signing secret | 🟡 | Eduardo is doing it (steps given) |
| 48b | Test checkout button for an admin test account | 🟡 | v6.52: opens for accounts in Firestore admins (test 2/2 + full checkout test passes); Eduardo to retry |
| 48c | Google sign-in reaches Firebase (shows errors instead of failing silently) | 🟡 | v6.52 shows the Firebase error; likely cause: Google client ID belongs to another Google Cloud project — must be allow-listed in Firebase's Google provider |
| 49 | Test a sandbox payment, renewal, cancellation for the right account | ⬜ | After 48b |
| 50 | Live payments | ⬜ | Only after 49, Stripe account in a parent's name |
| 51 | Cookie choice (Accept/Reject/Manage), no ads before consent | 🟡 | Tests with a fake Google pass; Google's EU message must be published in AdSense (Eduardo's dad) |
| 52 | Photos that can't be used with ads | 🟡 | 21 replaced; 1,028 waiting for permission (their pages ad-free); messages ready; decision A/B for the main page pending |

## Test notes
- `tests/data-safety.js` and `tests/previews.js` fail since 1 Dec on the live site too: they were written for before Christmas started (they expect no Christmas files). They need their clock pinned to November; not a SnakeList bug.
