# Owner request, 25 Dec 2026 (afternoon)

**Message:** "On mobile snakelist when clicking a country in map it doesn't let you see more species by scrolling fix this."

**Pasted brief (summary of all 20 sections, kept complete in the session transcript):**
URGENT COMPLETE MOBILE, TABLET AND DESKTOP BUG FIXING & UI/UX OVERHAUL.

1. Prioritize mobile: overlapping buttons/cards, panels outside the screen, content behind navigation, horizontal scrolling, text escaping buttons, inconsistent margins, overcrowded headers, poorly positioned icons, unusable popups, layout jumping, strange spacing, empty areas, wrong image sizes, broken touch, slow animations, broken scrolling. Not a compressed desktop site; keep SnakeList's design.
2. Test small/medium/large Android, iPhone, portrait, landscape, tablets, large tablets, desktop; text sizes and zoom; touch and mouse; real-device testing where available.
3. Mobile header and navigation: sharp logo, seasonal decorations fit, search accessible, settings/audio fit, clear navigation, no ugly wrapping rows, important actions visible, compact navigation, no giant oval selected states, no floating controls over content.
4. All mobile panels (homepage, seasonal, map bottom sheets, species info, country suggestions, search results, filters, settings, galleries, quiz): consistent widths/heights/positions/scrolling, tasteful rounded corners, never over the bottom navigation, safe areas.
5. Sightings: only two main tabs, Explore (real iNaturalist + SnakeList community, with a Feed/Map switch) and My Sightings. Improve cards, photo alignment, vertical feed, map controls, bottom sheets, species info, profiles, Add Sighting, touch navigation. No maze of tabs. Make real iNaturalist observations load.
6. Species pages on mobile: main photo, galleries, View All Photos, counter, arrows, scientific info, distribution maps, taxonomy, similar species, 3D viewer, See More Info; no giant images, overlapping text, horizontal overflow; long scientific names fit.
7. Search and filters on mobile: easy access, filters easy to open, chips fit, search + filters together, long translations don't overflow, no giant hover panels, dropdowns inside viewport, state preserved across navigation.
8. Mobile maps: professional bottom sheet (rounded top, natural colours, draggable, clear collapsed/expanded states, doesn't hide map controls, content scrollable, respects bottom nav and safe areas); fix location labels; distinguish Your Location / Selected Region / Map View; never guess the exact district.
9. Seasonal on mobile: opening decorations, lights, tree, snow, Cabin controls, presents, countdowns, fireworks, year transition, panels, logos; smooth, light on weak devices, reduced motion respected, never covering navigation.
10. Install App page: consistent light/dark backgrounds, instructions fit phones, buttons work, no overlaps, looks like SnakeList; same theme consistency on all routes.
11. Languages: changing language must not break layouts (long labels, nav, filters, species names, seasonal text, settings, popups, error pages); preference preserved; no species page 404s after a language change.
12. Audit the whole site: homepage, checklist, A–Z, species pages, families, regions, habitat guides, recently described, maps, sightings, quiz, achievements, Plus, Install, settings, about, 3D, seasonal, other routes.
13. Buttons and interactions: clickable, correct action, not hidden, hover on desktop, tap on mobile, disabled/loading/selected states, text fits; remove decorative buttons with no behaviour.
14. Performance: initial load, images, JS size, re-renders, repeated API calls, map rendering, 3D, particles, animation loops, memory; fix real causes without removing useful features.
15. Design system: natural SnakeList green, sage and cream accents, neutral surfaces, consistent type/spacing/icons/buttons, accessible contrast. NOT neon green, fluorescent yellow, almost-black panels everywhere, giant pills, random gradients, unrelated page designs. Light/dark consistent.
16. Desktop, tablet and mobile all native; adapt by space and input, not device detection hiding features.
17. Independently find other bugs with realistic actions (language, theme, search+filters, species pages, swipe photos, maps, select region, sightings, add sighting, quiz, settings, home, refresh, rotate); add them to the master checklist.
18. Automated Playwright regression tests: overflow, overlapping controls, navigation, language/theme persistence, search/filter state, valid species URLs, gallery, map sheets, observation loading, seasonal transitions, forms, accessibility basics; visual regression screenshots.
19. Verify the deployed website (mobile, tablet, desktop, real interactions, screenshots, errors); report if deployment is blocked; never call work complete while live still shows the problem.
20. Update the master checklist (SNAKELIST_MASTER_CHECKLIST.md): issue, device, cause, files, fix, tests, deployment status, remaining problems; verified only after testing.

Final: keep the original SnakeList identity, no neon, no ugly redesigns, no removing useful features, fix root causes, test realistic sizes, verify live, show real evidence.
