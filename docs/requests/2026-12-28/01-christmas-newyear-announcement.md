# Eduardo 28 Dec 2026 (1/4): replace the Merry Christmas panel with a Christmas + New Year announcement

1. Replace the current (repetitive) Merry Christmas panel with:
   Title: "🎄 Christmas Isn't Over Yet! ✨"
   Text: "SnakeList has decided to keep the Christmas celebration going! From now until Three Kings Day on January 6, we're combining the
   magic of Christmas with the excitement of New Year 2027. Enjoy Christmas decorations, festive activities, and the upcoming New Year
   celebration, featuring a special fireworks animation and the transformation from 2026 to 2027!"
   Button: "Explore the Celebrations". Polished, friendly, translated into every supported language.
2. SHOW ONLY ONCE PER VISITOR (IMPORTANT): after seen/dismissed never automatic again on refresh, returning home, tab change, language
   change, reopening, next day. Stable announcement ID; localStorage for guests, account-level preference for signed-in users. No re-show
   on remount/refresh. Revisit through the Events section.
3. Appear promptly: already loaded when the visitor reaches the homepage section; no delayed mounting, no unnecessary image requests,
   animation init must not block it. If a popup: after the opening finishes, never interrupting an active activity.
4. Design: natural SnakeList green, warm Christmas lights, elegant evergreen, beautiful snowflakes, deep midnight-blue New Year accents,
   subtle gold + silver, a few decorative fireworks in the background, refined typography, rounded corners. NOT overly dark, no neon,
   no excessive particles or giant decorations. Professional, consistent with SnakeList.
5. Keep Christmas available through end of 6 Jan 2027 Europe/Lisbon: Cabin, decorations, Christmas achievements, earned rewards,
   remaining activities. Do not reopen expired Advent rewards unless existing rules allow.
6. 26-31 Dec: main seasonal countdown = New Year 2027. At midnight 1 Jan the special New Year animation becomes available (night sky,
   professional fireworks, large illuminated 2026, cinematic 2026 -> 2027, more fireworks, HAPPY NEW YEAR 2027! reveal, SnakeList New Year
   logo). EVERY VISITOR WHO OPENS SNAKELIST ON JANUARY 1 SHOULD HAVE THE OPPORTUNITY TO SEE IT: auto-present once per visitor on 1 Jan,
   Skip + Replay. The announcement must not prevent it. Separate saved states. Reduced motion; no automatic loud audio.
7. From 2 Jan: primary countdown = Three Kings Day; Christmas decorations/content continue until 6 Jan; on 6 Jan show the Three Kings
   Day celebration; after 6 Jan end the active Christmas event, preserving earned rewards and achievements.
8. No popup overload: never the announcement and the New Year animation at the same time; if both eligible, New Year wins; announcement
   stays available in Events; no seasonal announcements over the map, quiz, species pages or 3D experiences.
9. Test: first-time, returning, refresh, close/reopen, switching tabs, changing languages, signed-in, guest, 1 Jan animation, 2 Jan Three
   Kings countdown, 6 Jan ending, mobile + desktop. Never repeats after seen/dismissed for the same visitor identity. Cleared storage /
   other device while signed out = new visitor; don't pretend otherwise.
FINAL: test everything on the LIVE website and update the master checklist.
