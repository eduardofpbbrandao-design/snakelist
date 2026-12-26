# 26 Dec 2026 — SNAKELIST — FIX THE MOBILE MAP REGION PANEL LAYOUT (Eduardo, pasted brief; he mentions an Australia screenshot that did not reach this session)

Problem: on mobile the Australia region panel has "Australia" on the far left and the grid / Clear / Close buttons on the right, with an ugly empty gap between them. "FIX THE WHOLE HEADER COMPOSITION, NOT JUST THE TEXT SIZE."

1. Redesign the header: the region name is the clear focus; optional subtle location icon; administrative type; well-organized controls; don't force all buttons onto the title row when it's awkward (e.g. the name on its own heading row, actions grouped beneath or in a compact secondary toolbar); works for short and long names.
2. Remove awkward gaps (space-between, fixed widths, big spacers); intentional alignment; don't just centre the word.
3. Buttons: consistent hierarchy; the most important action recognizable; compact accessible controls instead of oversized text buttons where it fits; still easy to tap.
4. Region info: organize name, species count, extinct species info, selected region, Your Location status, See More Info; easy to scan; name and count connected. Location stays accurate and privacy-respecting: a general status, no coordinates.
5. Species cards in the panel: horizontal galleries scroll correctly, consistent widths, photos aligned, no text overflow, buttons fit, no unexpected clipping, smooth scrolling; a partly visible next card only as a deliberate, consistent hint.
6. Test names: Australia, Brazil, United States, United Kingdom, Papua New Guinea, Saint Vincent and the Grenadines; translated names too; long names must not break.
7. Test portrait, landscape, small and large Android, iPhone sizes, tablets: header spacing, controls, wrapping, photo cards.
FINAL: balanced, professional header; fix the gap around the country name; reorganize grid / Clear / Close; beautiful readable names; fix card alignment and overflow; keep the SnakeList identity; no neon, no needless dark panels; test on mobile. "Do not make a tiny CSS adjustment and claim the entire layout is fixed." "Don't forget anything in telling you"
