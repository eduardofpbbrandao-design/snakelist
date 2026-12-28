# Eduardo 28 Dec 2026 (3/4): fix overlapping buttons on every screen size + change "How Well Do You Know Snakes?" in Settings

1. Settings -> "Quiz & Learning" -> "Snake Knowledge Level": shows the current choice; choose another of the ORIGINAL onboarding options
   (don't invent new ones). Saved reliably, restored after refresh, consistent across SnakeList, account sync where appropriate, updates
   quiz difficulty/recommendations if the original choice influences them, changeable any time, no onboarding again, never resets quiz
   achievements / completed quizzes / progress, respects language and theme.
2. HIGHEST PRIORITY: buttons overlap when resizing, rotating or on other screens. Fix THROUGHOUT: header, tabs, homepage panels, search,
   filters, cards, species pages, maps, Sightings, quiz, Settings, Achievements, Install App, Plus, Christmas/New Year/Three Kings,
   3D species viewers, popups/dialogs, footers. Fix shared components/patterns, not one screenshot.
3. Root causes: fixed widths/heights, absolute positioning, flex wrapping, narrow grid columns, missing min widths, gaps, breakpoints,
   conflicting media queries, long translations, browser zoom, font size, safe areas, floating buttons, z-index, resizing, orientation.
   Robust Grid/Flexbox with wrapping; no fixed positioning for ordinary content; never overflow:hidden to hide overlaps.
4. Narrower: wrap neatly, secondary actions may go into a compact menu, related actions grouped, important visible, icons never over
   labels, readable text, controls not too small, never outside containers. Mobile-specific layouts; landscape phones less toolbar
   height; tablets balanced.
5. Floating/nav: bottom nav, settings, audio, bookmarks, back to top, map controls, fullscreen, seasonal actions, achievement toasts -
   never cover each other or important content; safe-area padding; never obstruct photos, maps, form controls.
6. Long translations (en, pt, de, fr, es, others) + larger fonts: sensible wrapping; a compact single-line button may fade its edge but
   the full label must stay accessible; never overlap neighbours.
7. Test while resizing continuously; widths 320, 360, 375, 390, 430, 600, 768, 1024, 1280, 1440, larger; landscape; zoom 125/150/200 %;
   larger fonts; long species/country names; many active filters; open menus/dialogs. Find breakpoints where it breaks; fix transitions.
8. Automated Playwright layout regression tests (overlapping interactive elements, beyond viewport, horizontal overflow, unreachable
   controls, panels covering nav, wrapping, hidden essential actions, rotation/resizing); bounding boxes + screenshots; intentional
   layering is not a failure, real obstruction is. Run before future deployments.
9. Keep SnakeList's look (natural colours, balanced spacing, consistent sizes, hierarchy, simple icons, rounded corners, contrast). No neon,
   no almost-black green panels, no giant ovals, no random floating buttons, no tiny controls, no decorative outlines; don't make
   controls ugly or remove features.
10. Verify on the deployed site (sizes, gradual resizing, rotation, major pages, language, font size, filter panels, map + Sightings) and
    the quiz preference flow (select, change in Settings, refresh, saved, progress preserved). Screenshots + results.
11. Add to SNAKELIST_MASTER_CHECKLIST.md; overlaps = CRITICAL UNRESOLVED until verified; record shared fixes and pages.
    "DO NOT CLAIM COMPLETION WHILE OVERLAPPING BUTTONS STILL EXIST."
