# 30 Dec 2026 - Eduardo: same account on several devices + live view of another device

Verbatim:
"Whenboyu are using more than 1 device for one account anything that happens like marking seennon on device should appear on the other and there should be a button to link to a device near you to see whats happening on a devjce logged in with the same account. You should be able to do this by instaed of having to sign in with same account and tell someone you should be able to share your account but you havr to confirm you want to share the link to someone to see what youre seeing and its like a panel inside snakelsut which you could full-screen and you could leave and it stays on your screen and you could move jt around but if you close it while having it as a small panel on the screen it stays on the tab of the thing to see in snakelist as the small screen and you could fillscreen"

Understood as:
A. Live sync: signed in with one account on 2+ devices -> marking Seen (Want to see, favourites, notes, any list change) on one shows up on the others within seconds, while both are open (not only after a refresh / coming back). Today SnakeList pushes 3 s after a change and pulls only on sign-in or when the tab comes back into view.
B. "Watch a device": a button that links to a device near you (same account) so you can see what is happening on it.
C. Share without sharing your password: instead of telling someone your account, you can share a view-only link of what you are seeing - only after you confirm ("Yes, share what I'm seeing"). You can stop sharing any time.
D. The watcher sees it in a panel inside SnakeList: full screen button, can be made small, moved around (drag), stays on screen while you keep using SnakeList; closing the full view keeps the small panel; it lives in its own place in SnakeList ("the tab of the thing to see") where you can open it full screen again.
Limits to state honestly: a website cannot copy another device's real screen; it shows the same SnakeList view (tab, species page, search, scroll) live. Nearby = scan a QR code / type a short code (browsers can't discover nearby devices by themselves). New Firestore rules must be deployed by Eduardo's dad before B/C work on the live site.

## Added 30 Dec (verbatim)
"Actually add it so you could be calling them and talking with them and texting on a chat panel so a part of the screen is the chat and you could close it and see the watching or see what they are watching from you."
-> E. Text chat as part of the watch panel (closable to see only the watching), on both sides; F. voice calls (WebRTC audio, free STUN only - some strict networks can't connect without a paid relay, chat still works). Only between people connected through a confirmed share or the same account; Stop ends watching, chat and call; no chat kept after the share ends.

## Added 30 Dec (verbatim)
"And you should be able to save someone youre talking woth them to keep them"
-> G. Save contact: mutual (the other person must Allow), signed-in accounts only, only people already connected by a confirmed share; Contacts list to start a new watch/chat/call later (they must accept); Remove (both sides) and Block.
