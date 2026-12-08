# SnakeList Anniversary 2027 - plan (not built yet)

Status: **Planned** (concept + configuration only). Eduardo, 8 Dec 2026: "create the initial concept, event configuration,
and planning documents now. Do NOT spend the majority of current development time building its complete experience."

## 1. The date - TO CONFIRM

| What | Value | Evidence |
|---|---|---|
| Founding date used now | **21 August 2026** | `about-snakelist.html` timeline: "21 August 2026 - the first SnakeList: a checklist of the world's snakes to tick off." |
| Other evidence | none | The git history in this repository only starts on 26 Nov 2026, so it can't confirm the date. |
| First anniversary | 21 August 2027 (if the date above is confirmed) | `events/config.js` `anniversary2027`, `events/festival-dates.js` `anniv` (21-27 Aug) |

Eduardo, please confirm the date. If it is different, change: `events/config.js` (anniversary2027 start/end and the
`founding` note), `events/festival-dates.js` (`anniv`), `firebase/firestore.rules` (eventStart/eventEnd and the
`anniv2027-free` promotion dates).

## 2. What already exists in the configuration

- `events/config.js` `anniversary2027`: 21-27 August 2027 (Lisbon), the free 30-day subscription promotion (once per
  account, no card, never turns into a paid subscription), `founding: { status: "to confirm" }`.
- Four anniversary achievements (`a-birthday`, `a-explorer`, `a-collector`, `a-legend`) in their own category
  "SnakeList Anniversaries"; they can't be earned before the dates.
- The anniversary logo (`events/festival-logos.js` `anniv`: party hat, rosette with the number of years).
- Firestore rules: the dates and the `a-` achievement prefix.
- The events calendar (`events/festivals.js`) lists it as **PLANNED**, with "founding date to be confirmed".

## 3. Concept - "One year of SnakeList"

More important than a normal festival, but still one place, not a new 3D world:

1. **Anniversary page** (one panel, like the 2027 festivals, but bigger): emerald and gold, the anniversary logo.
2. **Development timeline**: the real milestones from `about-snakelist.html` and the NEWS list (first checklist,
   photos, the map, 3D snakes, Christmas 2026, New Year, the 2027 festivals...). Only real dates, nothing invented.
3. **Before and after**: a slider comparing a real early screenshot with the current site (only if a real early
   screenshot exists - otherwise leave it out).
4. **Anniversary quiz**: questions about SnakeList's own history and snakes (10 questions).
5. **Community**: total snakes marked as seen by everyone, sightings posted (only numbers we really have).
6. **What's next**: clearly labelled as plans, not promises.
7. **Collectible**: "The First Anniversary Serpent" (emerald and gold, limited edition, only 21-27 Aug 2027).
8. **Short celebration animation** when the page opens (skippable, respects reduce motion / Calm), and an
   anniversary video (from the video project, only after Eduardo approves it).

## 4. Rules (the same as every event)

- Rewards only inside the dates, by the trusted server time; the Firestore rules repeat the dates.
- Earned rewards are kept for good; expired ones can never be claimed later.
- SnakeList Plus never unlocks limited rewards that were not earned.
- No pop-ups by themselves, no sound by itself, the normal site stays usable.

## 5. When to build it

Start the full experience in **July 2027** (about 6 weeks before), after Easter 2027 and World Snake Day.
Preview first (`?preview=festivals` style), then live on its dates.
