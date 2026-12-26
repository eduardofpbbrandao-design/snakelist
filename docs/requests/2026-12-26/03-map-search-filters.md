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
