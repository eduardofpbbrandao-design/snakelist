# Install button + Install page - v7.05 (install helper)

Status: **TESTED - NOT DEPLOYED** (worktree branch only; the lead merges, bumps the version and deploys).

| Component | Class | Reason (one line) |
|---|---|---|
| App header Install button (desktop / tablet) | REDESIGN | A bright filled green pill, the loudest thing in the header, louder than Sign in and Plus - looked like a promotion |
| App header Install button (phones) | REDESIGN | Half the first row, filled bright green, as big as Sign in |
| Header row in the installed app (phones) | REBUILD (bug) | With Install hidden, Sign in took half a row and the round buttons broke into 3 + 2 orphans on a second line |
| Header round buttons at 320 px | POLISH (bug) | In December (music button) the Settings button fell onto a third row on its own |
| Install button click (no native install window) | REDESIGN | Opened a generic "open your browser's menu" pop-up; now opens the Install page at this browser's steps |
| Install button click (native window offered) | KEEP | Already called the browser's own prompt() |
| Install page: header nav + footer | KEEP | Shared site header/footer, unchanged |
| Install page hero | REBUILD | Opening-screen photo of the app with an old species count (4,243); separate "device check" strip under it; three repeated install buttons |
| Install page device tabs | REDESIGN | 4 OS tabs (Android/iPhone/Windows/Mac) mixed OS and browser; Safari-on-Mac, Firefox and Chrome-on-Mac/Linux/ChromeOS had no section; no deep link |
| Install page step illustrations | REPLACE | Hand-drawn imitations of browser menus (labelled "illustration"); replaced with real screenshots of the installed app (the result) |
| Install page "not in an app store" line | REBUILD | One grey sentence under the tabs; now a plain table separating browser install / website / Google Play / App Store / Microsoft Store |
| "What's inside" (vine snake photo + feature list) | SIMPLIFY | Replaced by a 4-screen gallery of the real app and an accurate "what installing gives you" list |
| FAQ | POLISH | Kept; merged three "can I install on X" answers (now in the tabs), added "I don't see an install option", store question made exact |
| Final "Ready to head into the wild?" band | REMOVE | Repeated the hero's buttons a third time |
| Install page colours / type (forest, emerald, ivory, Fraunces + Inter) | KEEP | Already SnakeList's palette and fonts |
| Manifest + service worker | KEEP | Unchanged (checked, see Tests) |
| Species / about pages' "Install" nav link | KEEP | Plain text nav link in the shared site header - correct, unchanged |

## 1. Header Install button

- **Problem.** Desktop: a filled `#58b351` pill "Install the app" left of Plus and Sign in - the strongest element of the header. Phones: a half-width filled green "Install" button. Before/after: `docs/evidence/install-v705/header-{desk,tab,phone}-{light,dark}-before-after.jpg` (left = before).
- **Root cause.** The v6.68 "one filled-button list" (`html.sl-web .install-btn { background-color: var(--ds-primary) !important }`) overrode the later v7 rule that meant it to be an outlined pill.
- **Change** (new block `<style id="sl-install-entry-v705">`, right after the SL design system v7 style block in `snakelist-synced.html`):
  - the header's own quiet pill: `var(--surface)` fill, `var(--border)` hairline, `var(--sl-primary)` label + icon, 36 px (44 px on touch), same height/fill as Sign in; hover = `--surface-hover` + green border; active = 1 px press; no outline after a mouse click (`:focus:not(:focus-visible)`), green ring for keyboard.
  - new icon: arrow into a tray (download/install), label "Install app" (desktop) / "Install" (≤1000 px); `aria-label="Install the SnakeList app"` (no hover title).
  - phones (≤600 px): row 1 = Sign in (flexible) + Install (112 px, at the right); round buttons on row 2. Installed app / app already on this device / claude.ai artifact: Sign in takes the whole row 1.
  - ≤340 px: the round buttons' column gap 4 px so all six fit one row (`header-phone320-after.jpg`).
- **Click.** Native `beforeinstallprompt` captured → `prompt()` (unchanged). Otherwise → `install.html#ios | #android | #computer | #safari | #firefox` for this browser (replaces the generic `#ins-sheet` pop-up text; the sheet markup and its close handlers are left in place, unused, so nothing else that names it breaks).
- **Hidden** in the installed app (`display-mode: standalone/window-controls-overlay/minimal-ui`, `navigator.standalone`) and when the app was seen on this device (`sl-has-app`) - as before. An "Open app" button is not offered: a web page cannot open an installed web app (only the browser's own "Open in app" can), so it would be a false promise.

## 2. Install page (`install.html`, hand-made page; not generated)

- **Hero:** app identity (icon, "Free · installs from your browser"), h1 "Install SnakeList", one sentence, then a **state block** that says what this browser can do, with one primary action:
  - native window available → "Ready to install on this device" + **Install SnakeList** (calls `prompt()`; accepted → "SnakeList is installed" + Open SnakeList; dismissed → back to the steps with a calm note)
  - running installed → "You're using the installed app" + Open SnakeList (no install offer)
  - `getInstalledRelatedApps` says installed → "Already installed on this device"
  - iPhone/iPad Safari → "Install from the Share menu"; other iOS browsers → "Install from Safari's Share menu"
  - Firefox on Mac/Linux → warning "Firefox can't install web apps on this computer" + the alternative (Safari/Chrome/Edge, or bookmark) + **Copy the link**
  - in-app browsers (Instagram, Facebook, TikTok, WebView) → "Open this page in your browser to install" + Copy the link
  - Mac Safari → "Add it to your Dock"; Samsung Internet / Chrome / Edge without a prompt → menu wording
  - devices: real screenshots of the installed app - a computer window (desktop 1280×800) with a phone (390×844) in front; phones show only the phone.
- **Tabs:** iPhone & iPad · Android · Chrome & Edge (Windows, Mac, Linux, Chromebook) · Safari on Mac · Firefox. Auto-selected from the browser (green dot + screen-reader "(this browser)"); `#hash` deep links (used by the app's button); arrow keys / Home / End; 2-column grid on phones.
- **Steps** use the browsers' current wording with small inline icons (Share, ⋯, ⋮, add-to-home, install icon). Sources:
  - MDN, Installing PWAs: install icon in the Chrome/Edge address bar; Chrome Android menu; iOS/iPadOS 16.4+ any browser; macOS 14+ Safari; Firefox desktop needs an extension (outdated for Windows, below) - https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing
  - Google, Use web apps: Android "More → Install and create shortcut → Install"; computer "More → Cast, save, and share → Install page as app…" - https://support.google.com/chrome/answer/9658361
  - Mozilla, Use web apps in Firefox for Windows (Firefox 143+): "web apps icon in the address bar → Add to taskbar"; not every Microsoft Store build - https://support.mozilla.org/kb/web-apps-firefox-windows ; Firefox 143 release notes - https://www.firefox.com/en-US/firefox/143.0/releasenotes/
  - Mozilla, Use Web Apps with Firefox for Android: menu → "Add app to Home screen" - https://support.mozilla.org/kb/use-web-apps-firefox-android
  - iOS 26 Safari: Share moved into the ⋯ menu with the compact tab bar; "Open as Web App" switch on by default - MacRumors https://www.macrumors.com/guide/ios-26-safari-features/ , heise https://heise.de/-10749652
  - Safari on macOS Sonoma: File → Add to Dock (kept from the previous page; MDN above confirms macOS 14+).
- **Availability table:** browser install = Yes; website = Yes; Google Play = Not yet (a version is being worked on - existing statement); Apple App Store = No; Microsoft Store = No. `PLAY_URL` switch kept: once set, the Google Play row links the listing. No store badges.
- **A look inside:** 4 real phone screenshots (home list, checklist, Emerald Tree Boa range map, species page) - horizontal swipe on phones.
- **What installing gives you** - only claims checked in the code: own icon/window (manifest `display: standalone`), opens offline after one visit (`sw.js` caches the page and viewed photos), updates itself (`sw.js` + version check), private by default (no permissions/account needed), Christmas icon in December on Chrome/Edge only (`sw.js` XMAS window answers the manifest with the Christmas icons; iPhone/iPad keep theirs - checklist row 16), same features.
- The seasonal heading ornament from `species/sl-fx.js` stays on the section headings; it is switched off only on the hero's status line (`.state-h.xm-acc::before`).

### Screenshots (new files, 214 KB total)
`app/screenshots/install/{phone-home,phone-list,phone-map,phone-species}.webp` (540×1169) and `desktop-home.webp` (1100×688). Taken with Playwright from this worktree's build, installed-app mode (display-mode faked to standalone, so no Install button), seasonal scripts blocked so the pictures stay valid after December. Script: scratchpad `install705/capture.js` (not committed). The old `install-phone*.webp` are no longer referenced by install.html (left in place; check nothing else uses them before deleting).

## Tests (all run against the built `index.html` + `install.html`, Chromium, port 9223)

- `tests/install-v705.js` (new) - **ALL PASSED** (≈75 checks): desktop pill = Sign in's fill and height; synthetic `beforeinstallprompt` with a `prompt()` stub → click calls prompt, accepted hides the button; keyboard focus ring; no prompt → navigates to `install.html#computer` / `#ios` (iPhone UA) / `#android` (Android UA) and the page opens that tab; phones 320/360/390/430 website and installed (matchMedia override): header buttons in exactly 2 rows, Install hidden + Sign in full width when installed, no sideways scroll; install page: tab + state for iPhone Safari, Android Chrome, Windows Edge, Mac Safari, Mac Firefox (warn + copy link), Windows Firefox, Instagram in-app (warn + copy link); `#firefox` hash; ready → install → dismissed/accepted states; installed state inside the app; ArrowRight between tabs; no sideways scroll and every screenshot loads at 320/360/390/768/1366 light + dark; no console errors.
- `tests/shell-v698.js` (PAGE=index.html, 320-1366): exit 0, 173 PASS, 0 FAIL.
- `tests/mobile.js`: 72 PASS, 1 FAIL "an hour later: the opening plays as usual" - the same single failure on the base build (71080a0f3 index.html served the same way), so not caused by this work. (A first run on a busy machine also failed 2 "search is near the top" checks and crashed on a screenshot timeout; the rerun passed both, and the base build passes them - load flakiness.)
- `tests/newyear.js`: its install checks pass ("website: ... Install app are shown", "installed app: no ... Install button"); 47 PASS, 0 FAIL before the run was stopped by the session's background time limit (it did not finish).
- `tests/support-page.js`: exit 0, 68 PASS (install.html keeps Support in the menu and footer).
- `tests/data-seo.js`: 36 PASS, 3 FAIL, none in files this work touched: species-page image alt text, `about-snakelist.html: 1,780` total, an app card without a common name. install.html's totals pass.
- **Manifest / service worker:** unchanged by this work. Checked manually: `name`, `short_name`, `id`, `start_url`, `scope`, `display: standalone`, icons 192 + 512 + maskable 512, screenshots - all present; install.html still links `app/snakelist.webmanifest` and registers `sw.js` on https. Lighthouse not run (not installed; no network install attempted).
- **Real installation flow:** the native install window cannot be opened in headless Chromium, so the click flow is tested with a synthetic event (as briefed). Not tested on a real iPhone/Android/Mac device.

## Unfinished / uncertain
- Screenshots are light-mode only; in dark mode the page shows light app screenshots (looks fine, but dark versions with `<picture>` would match better).
- Browser menu wording changes often (Chrome Android: "Install app" / "Add to Home screen" / "Install and create shortcut" all exist across versions) - the page names the variants instead of promising one.
- `#ins-sheet` pop-up is no longer opened by anything (kept to avoid touching shared code); can be removed in a clean-up.
