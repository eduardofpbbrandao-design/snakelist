# 26 Dec 2026 — SNAKELIST — FIX MAP COUNTRY SELECTION TO RESPECT ACTIVE SPECIES SEARCHES AND FILTERS (Eduardo, pasted brief)

"WHEN I SEARCH FOR SOMETHING AND THEN CLICK A COUNTRY, ONLY THE SPECIES FROM THAT COUNTRY MATCHING MY SEARCH SHOULD APPEAR." Right now the map sometimes ignores the search and shows every species of the country.

1. Combine search + country (e.g. "Python" + Australia gives only matching Australian species, not all 214; "Naja" + India gives only Indian Naja).
2. Respect every active filter (search, country/region, family, habitat, venom, conservation status, others) with the SAME logic as the main checklist; filters combine, never reset each other.
3. Selecting a country never erases the search, clears filters, swaps in unfiltered species or resets the search bar; you can change country and keep the search.
4. Show the real count of matching species, e.g. "8 matching species · 214 total species": real calculated values only, nothing hardcoded.
5. Show the active search/filters in the map panel (Search / Country / Family...), each removable on its own; compact on mobile.
6. Zero matches: "No matching species found in this region." with Clear search / Clear region / Adjust filters; never show unrelated snakes.
7. Map and checklist give consistent sets with the same search + geography (shared filter logic, canonical species ids; explain any geographic-data difference).
8. Mobile: keep the search, open the region bottom sheet, only matching cards, correct count, aligned cards, no overlapping buttons, filters still changeable.
9. Test: search then country; country then search; change country while searching; scientific names; common names; family; search + other filters; remove one filter; clear all; zero matches; long translated searches.
FINAL: only matching species from that country; preserve search and filters; correct count; consistent logic; zero-result handling; mobile, tablet and desktop; implement, test and verify on the LIVE site.

## Follow-up (Eduardo, 26 Dec, verbatim)
"In snakelist you should also be able to click a country and search of thay country but in backround of the search when you click a country it says searching from whatever country you clicked"
→ After clicking a country you can search inside that country; the search box's placeholder (grey background text) names the country, e.g. "Search snakes in Australia…".

## Follow-up 2 (Eduardo, 26 Dec, verbatim)
"When you click a cont I sent of a apecies card and it sends you to the map it dhould say see precise and it shows you exactly where so what countries and then you b could see the countries' states or whatver"
→ Tapping the continent/region chip on a species card (e.g. "Africa") opens the map; there a "See precise" option shows exactly which countries the species lives in, and from a country you can go down to its states/provinces (only where real data exists, never invented).

## Follow-up 3 (Eduardo, 26 Dec, verbatim)
"When clicking see sttes or whatver it should show the stayes or whatever of wherever something lives and in the panel it should so the same"
→ With a species shown on the map, "See states" (or provinces/regions) highlights the states where that species actually lives, and the region panel lists the same states (real data only).
