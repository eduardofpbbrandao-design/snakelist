# 26 Dec 2026 — Eduardo's requests (verbatim)

## A. Tabs
"In snakelist wjen clicking tabs you should be in the same place so never should go down or up unless its not about tabs"

## B. Map full-screen exit
"In map when you exit full-screen it should never go up and down it should always just be in the place you were"

## C. Brief: URGENT — FIX SNAKELIST MAP IN MOBILE LANDSCAPE AND FULLSCREEN MODE
(Pasted brief. Eduardo mentions a screenshot; no image reached this session.)

1. Mobile landscape: the map gets as much space as possible; less padding; the toolbar is not several rows; no oversized search bar; no empty space; the map is centred and scaled, never cut off; no overlapping buttons. A real landscape design, not a shrunken portrait layout.
2. True full-screen map: hide the large search bar, the main map toolbar, headers, the bottom navigation and decorative panels; the map fills the usable screen; keep only essential controls. Use the browser Fullscreen API after a user action where supported, otherwise a viewport-filling layout. Respect safe areas.
3. A small Hide/Show Controls icon in a corner (not a giant button). With controls hidden, zoom, exit full screen and restore controls stay reachable. Never trap the user in full screen.
4. Full screen in landscape starts with an unobstructed map; the toolbar can be revealed as a subtle overlay (it doesn't push the map down); never auto-hide while the user is using the controls.
5. Toolbar (search; Plain / Heatmap / Habitats / Sightings; Filters; Places; Near Me; Bookmarks; Latest; Layers; 3D; Exit; Expand/collapse): organize logically; in landscape keep the essential actions visible, put secondary actions in one compact menu, make search expandable, use compact controls, no wrapping into big rows. Do not remove useful functionality.
6. The map itself: viewport sizing, initial zoom, aspect ratio, projection/world wrapping, camera fitting, container resize, orientation-change recalculation; no needlessly repeated worlds.
7. Portrait: the map fills the content area, compact toolbars, rounded bottom sheets, touch-friendly. Landscape: the map gets maximum space, minimal toolbar, optional side panels, hide/show, proper full screen. Desktop: keep the useful full-size toolbar and support distraction-free full screen.
8. The bottom nav, safe areas, Android nav bars, notches and browser toolbars never cover the map; proper viewport units, no fixed heights.
9. Test Android + iPhone landscape, rotation both ways, full-screen entry/exit, hide/show, search, filters, zoom, drag, marker selection, bottom sheets, 3D, browser back.
10. Show screenshots: current landscape, improved landscape, full screen with controls, full screen without controls, portrait, desktop, rotation verified. Test the deployed website.

FINAL: fix the mobile landscape map; stop the search bar and toolbar taking half the screen; let the map fill the display in full screen; add a simple hide/show controls button; full screen starts unobstructed; keep essential controls accessible; fix scaling, rotation and resizing; DO NOT REMOVE USEFUL FEATURES; professional, clean, consistent with SnakeList; actually implement, test and verify on mobile devices.
