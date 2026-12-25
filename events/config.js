/* SnakeList events - the one place to change dates, rewards, achievements, benefits and prices.
   Everything in events/ only runs with the "events" preview switched on (tools/events_loader.js) - except the
   PUBLIC countdown (publicCountdown below), which every visitor sees: it loads only config.js, core.js, art.js,
   countdown.js and events.css (+ the Outfit fonts), after the opening has finished.

   Times are single official instants in UTC (ISO strings ending in Z). Every viewer sees them in their own
   local time, but a door, an event or a promotion opens at the same moment for everybody - EXCEPT an event marked
   local: true (Christmas 2026), whose dates are wall-clock times in each visitor's own time zone (events/core.js EV.wallMs).
   The Firestore rules (firebase/firestore.rules) repeat the Advent dates - change both together. */
(function (root) {
  "use strict";
  var C = {
    version: 1,

    /* ------------------------------------------------------------------ public release switches ------- */
    // the countdown banner/panel for everyone (no ?preview=events needed). Only the events listed in publicEvents
    // are counted down, and nothing about subscriptions, early access, Advent, Cabin or cursor is shown in it.
    publicCountdown: true,
    publicEvents: ["xmas2026"],
    // v7.03 (Eduardo, 12 Dec 2026: "snakelist should have the countdown on the left side forever until I say to show nothing"):
    // when no listed event is running or counting down, the box counts down to the next Christmas Day instead of disappearing.
    // Set to false to show nothing between events.
    countdownAlways: true,
    // is the Christmas event itself (Advent Calendar, Cabin, decorations...) switched on for everyone?
    //   "auto" - it switches itself on at the event's start (xmas2026 start below, 1 December 00:00 in the visitor's own time zone), judged
    //            by the trusted server time (events/core.js EV.time), so nothing has to be deployed at midnight and
    //            nothing shows early. Before the start every visitor gets only the public countdown, as before.
    //            From the start the full event loads for everyone (Advent Calendar, seasonal achievements, cursor,
    //            subscriber page) and, from start to end, the Christmas decorations (tools/xmas_loader.js); after the
    //            end, what people earned stays theirs (the event modules keep loading for anyone with progress).
    //   false  - never for the public (the countdown says the event is coming today / soon at zero instead).
    //   true   - on for everyone now, whatever the date (a manual override).
    // The "Explore the Christmas event" button shows only if something can open the event: SL_EVENTS.advent, or
    // window.SL_XMAS_OPEN(). The website's builds read this value and the xmas2026 dates (build-site.py,
    // build_species.py, tools/build_artifact.py via tools/xmas_live.py) - rebuild after changing them.
    xmasPublic: "auto",
    // the 2027 small festivals (events/festivals.js: Three Kings Day, Lunar New Year, Carnival, St Patrick's Day, Easter) for
    // everyone: "auto" - each one switches itself on for its own dates (Lisbon calendar days, events/festival-dates.js) judged by the
    // TRUSTED server time; a slim banner shows from 3 days before (COMING SOON) and on the days (LIVE), and the page loader only
    // fetches events/festivals.js from 7 days before a festival to 1 day after it. false - never for the public (the "festivals"
    // preview still shows everything, labelled PREVIEW, and never awards anything).
    festivalsPublic: "auto",
    // where the trusted clock comes from: a HEAD request to this page; the server's Date header is the time
    timeProbe: "",              // "" = this page's own address
    timeResync: 10 * 60 * 1000, // ms between re-checks while the page stays open

    /* ------------------------------------------------------------------ subscription ------------------ */
    subscription: {
      name: "SnakeList Plus",
      // the real Stripe price (Product "SnakeList Plus", EUR 4.99 once a year). Checkout charges exactly the Stripe
      // price behind stripe.priceId; these numbers are only what the page shows and must match it.
      currency: "EUR",
      price: 4.99,                 // per interval
      interval: "year",            // "month" | "year"
      intervalCount: 1,
      priceStatus: "final",
      // true shows the price + billing terms; the Subscribe button works only once stripe.priceId is filled in
      priceAnnounced: true,
      priceTba: "Price to be announced",
      // Stripe (public values only - the secret key lives in Google Secret Manager for our Cloud Functions, never here):
      //   priceIds  - the yearly EUR 4.99 price in each Stripe mode: test = sandbox, live = real money. The server
      //               (firebase/functions STRIPE_PRICE_ID / STRIPE_LIVE_PRICE_ID) only ever sells its own price for its mode
      //   mode      - "test" (sandbox, card 4242 4242 4242 4242, nothing really charged) or "live" (real money).
      //               Must match the server's PLUS_MODE.
      //   launch    - THE launch setting (D19-PLUSLIVE). Anything but "public" = SnakeList Plus shows as COMING SOON to
      //               everyone; only the owner's tester mode (?plus-test=1 + admins/{uid}) gets a checkout (in the selected
      //               mode). "public" (only together with mode "live") = on sale for everyone. The server has the same
      //               setting (PLUS_LAUNCH) - see firebase/DEPLOY.md "Going live" and docs/PLUS-LIVE-CHECKLIST.md
      //   backend   - "functions" = Subscribe / Manage subscription call our Cloud Functions (firebase/functions);
      //               anything else = nothing is called and the page says subscriptions are coming soon.
      //               Until the functions are deployed, Subscribe says "Payments aren't switched on yet".
      //   region    - where the functions run (firebase/functions/index.js REGION)
      //   portalUrl - optional Stripe customer-portal login link, only used when backend isn't "functions"
      stripe: { priceIds: { test: "price_1Uhap3Rrk4Su0TFbGHLi2gyQ", live: "price_1Uf5QmRp3maaJph4gsOnrtnQ" }, mode: "test", launch: "closed", backend: "functions", region: "europe-west1", portalUrl: "" },
      // Firestore path our stripeWebhook Cloud Function writes (clients can only read it)
      customersCollection: "customers",
      activeStatuses: ["active", "trialing"],
      benefits: [
        ["early", "Early access to events", "Seasonal events open for you before everyone else (the Advent doors still follow the calendar)."],
        ["deco", "Exclusive seasonal decorations", "Premium Cabin decorations, like the Diamond Snake Ornament and the Aurora Borealis background."],
        ["extra", "Extra Advent rewards", "A bonus reward behind every Advent door - and three on special days."],
        ["skips", "Up to 10 Advent skips", "Recover days you missed or reserve days ahead - kept separate from the skips everyone earns with streaks."],
        ["cursor", "Cursor customization", "Colours and effects for your mouse pointer (computers with a mouse or trackpad)."]
        // only benefits that exist in the app - add profile frames/badges here once SnakeList has a profile to show them
      ],
      alwaysFree: "Every snake, photo, map, sighting, quiz and achievement in SnakeList stays free. A subscription only adds extras.",
      // what happens to subscriber items when a subscription ends (disclosed on the subscription page)
      afterExpiry: "If your subscription ends, every Advent door you opened and every reward behind it stays yours for good - including the subscriber bonus rewards of doors you covered while subscribed. Other subscriber extras - premium decorations and cursor effects - are shown only while a subscription is active, and come back if you subscribe again. Your choices are remembered; nothing is deleted.",
      refund: {
        heading: "Refunds and your right of withdrawal",
        lines: [
          "Payments are non-refundable where legally permitted.",
          "As a consumer in the EU (including Portugal) you normally have the right to withdraw from an online contract within 14 days without giving a reason (Directive 2011/83/EU, Decreto-Lei n.º 24/2014).",
          "Because a subscription gives you digital content and services straight away, you will be asked to agree that it starts immediately and to confirm you understand that you lose the 14-day right of withdrawal once it has started. Without that agreement you cannot subscribe.",
          "This does not affect your other legal rights, such as the right to a fix or a refund if something you paid for doesn't work as described."
        ],
        consentStart: "I want my subscription to start immediately, before the 14-day withdrawal period ends.",
        consentLose: "I understand that, because it starts immediately, I lose my right of withdrawal once the digital content has been supplied."
      },
      renewal: "Renews automatically at the end of each billing period, at the price shown when you subscribed, until you cancel. We will remind you before any price change.",
      cancellation: "Cancel any time from Manage subscription. You keep your benefits until the end of the period you already paid for; nothing more is charged."
    },

    /* ------------------------------------------------------------------ events ------------------------ */
    // phase order: upcoming -> early (subscribers only, from earlyAccess) -> live (start..end) -> ended
    events: [
      {
        id: "xmas2026", name: "SnakeList Christmas 2026", short: "Christmas 2026", theme: "xmas", firstEver: true,
        // local: true - every date of this event (start, end, Advent doors, Christmas Day) is a WALL-CLOCK time: midnight in
        // the visitor's own time zone (Settings > Time zone, else the device's), not one instant for everybody (Eduardo, 30 Nov 2026)
        local: true,
        // the public countdown says only this (what the event holds is announced when it is switched on: xmasPublic)
        publicDescription: "SnakeList's very first event: Christmas with SnakeList, this December.",
        description: "The first ever SnakeList event: a 24-door Advent Calendar in the Christmas Cabin, festive decorations, streak skips and the Legendary Christmas Serpent for everyone who opens all 24 doors.",
        start: "2026-12-01T00:00:00Z", end: "2027-01-01T00:00:00Z", earlyAccess: "2026-11-29T00:00:00Z",
        // season-p24 (Eduardo, 24 Dec 2026: "CHRISTMAS AVAILABLE UNTIL THREE KINGS DAY"): the Christmas decorations and the
        // Cabin stay on to the end of 6 January (midnight in the visitor's time zone, like the start). Only what is SHOWN:
        // end, the Advent doors (recoverUntil) and the Firestore rules keep their dates - nothing more can be claimed after
        // 1 January. tools/xmas_live.py reads this for the decorations' window.
        decorUntil: "2027-01-07T00:00:00Z",
        countdownFrom: "2026-11-01T00:00:00Z",
        // the countdown's wording and what it counts to once the event is open (each counts to its "at", in turn)
        countdown: {
          comes: "Comes December 1",                   // shown above the numbers before the event opens
          openButton: "Explore the Christmas event",   // takes the timer's place once the event is open for this viewer
          // public countdown only, while the Christmas event isn't switched on for everyone (xmasPublic: false)
          publicTag: "Our first ever event",               // the small label before it opens
          publicToday: "The Christmas event is coming to SnakeList today",
          publicSoon: "The Christmas event is coming to SnakeList soon",
          publicZero: "December is here!",                 // the words in the burst at zero
          after: [
            // done: the words in the burst at zero; dayOf: the countdown's greeting for the 24 hours from that moment
            // (Christmas Day: from 25 December 00:00 in the visitor's time zone), while the clock counts on to New Year
            { at: "2026-12-25T00:00:00Z", local: true, label: "Time until Christmas", done: "Merry Christmas!", dayOf: "Merry Christmas from SnakeList!" },
            // local: true - midnight in each viewer's own time zone (not one instant for everybody)
            { at: "2027-01-01T00:00:00Z", local: true, label: "Time until New Year", done: "Happy New Year!" }
          ]
        },
        advent: {
          days: 24, firstDoor: "2026-12-01T00:00:00Z",   // door N opens at firstDoor + (N-1) days and is "on time" for 24 hours
          recoverUntil: "2027-01-01T00:00:00Z",          // skips can recover missed doors until the event ends
          // every 3 covered doors in a row - opened on their day OR covered by a skip - earn 1 free skip (worked out
          // exactly once per door, so no door can earn twice: see events/advent-logic.js). firestore.rules repeats the 3.
          streakForSkip: 3,
          // A skip covers ONE eligible door the person chooses: a MISSED day (recovered, its reward given at once) or,
          // while this is true, an UPCOMING day (RESERVED: it counts at once, but its reward stays hidden until its own
          // day; only once the calendar has started). Eduardo, 2026-11-24. false brings back "skips never touch future
          // days". firebase/firestore.rules repeats it (skipFuture()) - change both together.
          skipCanClaimFuture: true,
          subscriberSkips: 10,                           // per event, tracked apart from earned skips
          grandPrize: "legendary-serpent"
        },
        // Subscriber early access (from earlyAccess above) - the note subscribers see in the event while it is early.
        earlyNote: {
          title: "Welcome to early access",
          text: "Sorry this early access came so late! The Christmas update was started later than we wanted, so early access didn't exist yet while it was being made - and it's still being finished now. Thank you for supporting SnakeList: have a look around the Christmas event before everyone else. The Advent doors still open on their own days, starting 1 December."
        },
        free: ["24 Advent doors, one a day", "A free skip for every 3 doors in a row", "The Legendary Christmas Serpent for covering all 24", "All seasonal achievements"],
        subscriber: ["Early access from 29 November", "Bonus subscriber rewards behind every door (3 on special days)", "Up to 10 extra skips", "Premium Cabin decorations"]
      },
      {
        id: "newyear2027", name: "New Year 2026–2027", short: "New Year", theme: "newyear",
        description: "Ring in 2027 with SnakeList: a countdown to midnight in Lisbon and the Midnight Observatory - a moonlit 3D terrace above a valley, with its great clock, fireworks over the lake, the telescope quiz, the snake ID challenge, the featured species and six golden snakes to find - plus ten free New Year achievements.",
        start: "2026-12-31T00:00:00Z", end: "2027-01-08T00:00:00Z", earlyAccess: null, midnight: "2027-01-01T00:00:00Z",
        countdownFrom: "2026-12-26T00:00:00Z",
        promo: { kind: "price", label: "New Year promotion", note: "Proposed: first month free (see pricing note)" },
        free: ["Ten New Year achievements, each with its own medal", "The Midnight Observatory to explore", "The telescope quiz: snakes in the stars", "The snake ID challenge", "Six golden snakes to find", "The featured species: the Gold-ringed Cat Snake", "Your year in review"], subscriber: []
      },
      /* ---- the 2027 small festivals (Eduardo, 8 Dec 2026: "make the small festivals like st patrick, three kings, lunar new year,
         carnival and easter SMALLER than christmas"): one compact panel each (events/festivals.js) - artwork, a short learning
         section, one or two small activities, a collectible and three achievements. No 3D world, nothing that pops up by itself.
         DATES: events/festival-dates.js (window.SL_FESTIVALS, Europe/Lisbon calendar days) is the ONE source - festivals.js works
         start/end out from it at run time and replaces these. The instants written here are the same ones, spelled out for the
         page loader, the Firestore rules and Node; tests/festivals-2027.js fails if they ever disagree.
         festival: the SL_FESTIVALS id; collect: what the collectible needs (activity -> how many).
         Nothing is awarded outside start..end by the trusted time (events/festivals.js, events/achievements.js, firestore.rules). */
      {
        id: "kings2027", festival: "kings", year: 2027, name: "Three Kings Day 2027", short: "Three Kings Day 2027", theme: "kings",
        description: "Dia de Reis, 6 January: stars, gold and three gifts to open - with a short quiz and the Star-Gold Ball Python to collect.",
        start: "2027-01-06T00:00:00Z", end: "2027-01-07T00:00:00Z", earlyAccess: null,
        collect: { gifts: 3, quiz: 1 },
        collectible: { id: "fc-kings-python", name: "Star-Gold Ball Python", kind: "Collectible", desc: "A ball python curled up like a Bolo-Rei, with a gold star on top. Only on Three Kings Day 2027." },
        free: ["Three gifts to open", "The Three Kings quiz", "The Star-Gold Ball Python collectible", "Three achievements"], subscriber: []
      },
      {
        id: "lunar2027", festival: "lunar", year: 2027, name: "Lunar New Year 2027", short: "Lunar New Year 2027", theme: "lunar", animal: "Goat",
        description: "The Year of the Goat begins on 6 February 2027: light six lanterns, learn the zodiac and collect the Golden Lantern Serpent.",
        start: "2027-02-06T00:00:00Z", end: "2027-02-09T00:00:00Z", earlyAccess: null,
        collect: { lanterns: 6, quiz: 1 },
        collectible: { id: "fc-lunar-lantern", name: "Golden Lantern Serpent", kind: "Collectible", desc: "A red-and-gold lantern with a little snake curled round its top. Only during Lunar New Year 2027 (Year of the Goat)." },
        free: ["Six lanterns to light", "The zodiac quiz", "The Golden Lantern Serpent collectible", "Three achievements"], subscriber: []
      },
      {
        id: "carnival2027", festival: "carnival", year: 2027, name: "SnakeList Carnival 2027", short: "Carnival 2027", theme: "carnival",
        description: "Carnival, Saturday 6 to Carnival Tuesday 9 February 2027: four snake masks, a hidden snake and a costume quiz.",
        start: "2027-02-06T00:00:00Z", end: "2027-02-10T00:00:00Z", earlyAccess: null,
        collect: { masks: 4, hidden: 1, quiz: 1 },
        collectible: { id: "fc-carnival-mask", name: "Carnival Serpent Mask", kind: "Collectible", desc: "A feathered mask with a coral-banded snake curling round its edge. Only during Carnival 2027." },
        free: ["Four masks to collect", "Find the hidden snake", "The costume quiz", "The Carnival Serpent Mask collectible", "Three achievements"], subscriber: []
      },
      {
        id: "stpatrick2027", festival: "stpatrick", year: 2027, name: "St Patrick's Day 2027", short: "St Patrick's Day 2027", theme: "stpatrick",
        description: "17 March: the legend of St Patrick and the snakes - and the science of why Ireland has no native snakes.",
        start: "2027-03-17T00:00:00Z", end: "2027-03-18T00:00:00Z", earlyAccess: null,
        collect: { quiz: 1, regions: 5 },
        collectible: { id: "fc-stpat-badge", name: "Emerald-and-Gold Snake Badge", kind: "Badge", desc: "A green-and-gold snake badge with a shamrock. Only on St Patrick's Day 2027." },
        free: ["Legend or science? quiz", "Five snake-free places to explore", "The Emerald-and-Gold Snake Badge", "Three achievements"], subscriber: []
      },
      {
        id: "easter2027", festival: "easter", year: 2027, name: "Easter 2027", short: "Easter 2027", theme: "easter",
        description: "Good Friday 26 March to Easter Monday 29 March 2027: snake eggs and hatchlings, five hidden eggs and the Spring Serpent.",
        // (Portugal moves to summer time on 28 March, so Easter Monday ends at 23:00 UTC)
        start: "2027-03-26T00:00:00Z", end: "2027-03-29T23:00:00Z", earlyAccess: null,
        collect: { eggs: 5, quiz: 1 },
        collectible: { id: "fc-easter-serpent", name: "Spring Serpent", kind: "Collectible", desc: "A hatchling snake peeking out of a painted egg among spring flowers. Only at Easter 2027." },
        free: ["Five hidden eggs", "Eggs or live young? hatchling challenge", "The Spring Serpent collectible", "Three achievements"], subscriber: []
      },
      {
        id: "firstever", name: "First Ever SnakeList Event", short: "First Ever Event", theme: "xmas", meta: true, inside: "xmas2026", local: true,
        description: "A badge for everyone who took part in SnakeList's very first event, Christmas 2026. It can never be earned again.",
        start: "2026-12-01T00:00:00Z", end: "2027-01-01T00:00:00Z"
      },
      {
        id: "snakeday2027", name: "World Snake Day 2027", short: "World Snake Day", theme: "snakeday",
        description: "16 July is World Snake Day - a day to celebrate snakes and learn why they matter.",
        start: "2027-07-16T00:00:00Z", end: "2027-07-17T00:00:00Z", earlyAccess: "2027-07-15T00:00:00Z", countdownFrom: "2027-07-01T00:00:00Z",
        free: ["World Snake Day achievement"], subscriber: ["Early access from 15 July"]
      },
      {
        id: "anniversary2027", name: "SnakeList Anniversary 2027", short: "Anniversary", theme: "anniversary",
        description: "SnakeList's birthday, 21 August. Every account can claim one free subscription period - no card needed and no automatic charge afterwards.",
        start: "2027-08-21T00:00:00Z", end: "2027-08-28T00:00:00Z", earlyAccess: null, countdownFrom: "2027-08-01T00:00:00Z",
        promo: {
          id: "anniv2027-free", kind: "free-period", days: 30, oncePerAccount: true,
          label: "Free 30-day subscription",
          disclosure: "Claim once per account between 21 and 27 August 2027. Gives 30 days of subscriber benefits for free. It ends by itself - it never turns into a paid subscription unless you choose to subscribe yourself."
        },
        free: ["A free 30-day subscription (once per account)", "Anniversary achievement"], subscriber: [],
        // PLAN ONLY for now (Eduardo, 8 Dec 2026: "create the initial concept, event configuration, and planning documents now"):
        // events/ANNIVERSARY-2027-PLAN.md. The founding date is TO CONFIRM: the project's own history page (about-snakelist.html,
        // "21 August 2026 - the first SnakeList") says 21 August 2026, but the git history kept here only starts on 26 Nov 2026,
        // so nothing else backs it up yet. Change start/end (and firestore.rules) if Eduardo gives another date.
        founding: { date: "2026-08-21", status: "to confirm", evidence: "about-snakelist.html timeline: '21 August 2026 - the first SnakeList'" },
        plan: "events/ANNIVERSARY-2027-PLAN.md"
      },
      {
        id: "halloween2027", name: "SnakeList Halloween 2027", short: "Halloween", theme: "halloween",
        description: "Spooky snakes, glowing eyes in the dark and a Halloween achievement.",
        start: "2027-10-24T00:00:00Z", end: "2027-11-01T00:00:00Z", earlyAccess: "2027-10-22T00:00:00Z", countdownFrom: "2027-10-01T00:00:00Z",
        free: ["Halloween achievement"], subscriber: ["Early access from 22 October"]
      }
    ],

    /* ------------------------------------------------------------------ advent rewards ---------------- */
    // art: shape + colours (events/advent.js draws them). Each is a permanent reward, claimable once.
    advent: [
      { day: 1,  id: "santa-sticker",   name: "Santa-Hat Snake Sticker",      kind: "Sticker",     art: ["sticker", "#C8323F", "#FFF3E0"], desc: "The SnakeList S in its very own Santa hat." },
      { day: 2,  id: "candycane-orn",   name: "Candy-Cane Corn Snake Ornament", kind: "Ornament",  art: ["ornament", "#E2553F", "#FFE9DF"], desc: "Striped like a corn snake, sweet like a candy cane." },
      { day: 3,  id: "frost-badge",     name: "Frosted Scale Badge",          kind: "Badge",       art: ["badge", "#5DA9D6", "#EAF6FF"], desc: "A scale-pattern badge with a coat of frost." },
      { day: 4,  id: "python-garland",  name: "Green Tree Python Garland",    kind: "Decoration",  art: ["garland", "#2E9E4F", "#F2C94C"], desc: "A garland that drapes like a green tree python on a branch." },
      { day: 5,  id: "golden-egg",      name: "Golden Snake Egg",             kind: "Collectible", art: ["egg", "#E0B13B", "#FFF5CF"], desc: "Most snakes hatch from eggs. This one is solid gold." },
      { day: 6,  id: "rattle-bell",     name: "Snowy Rattle Bell",            kind: "Decoration",  art: ["bell", "#C99A2E", "#FFFFFF"], desc: "Rings like a rattlesnake's tail - but much friendlier." },
      { day: 7,  id: "aurora-colour",   name: "Northern Lights Bauble Colour", kind: "Decoration", art: ["ornament", "#5FD3B3", "#B794F6"], cabin: "col-aurora", desc: "Shimmering green-to-violet glass for your Cabin's baubles - like the northern lights over the snow." },
      { day: 8,  id: "ginger-hognose",  name: "Gingerbread Hognose",          kind: "Collectible", art: ["cookie", "#B9733A", "#FFF1DD"], desc: "Upturned snout, iced with care." },
      { day: 9,  id: "milk-wreath",     name: "Mistletoe Milk Snake Wreath",  kind: "Decoration",  art: ["wreath", "#2F7D45", "#D23B3B"], desc: "Red, black and cream bands woven into a wreath." },
      { day: 10, id: "viper-ice-orn",   name: "Ice Crystal Viper Ornament",   kind: "Ornament",    art: ["ornament", "#4C8FC9", "#E6F4FF"], desc: "Clear as ice, with a viper's diamond pattern." },
      { day: 11, id: "scarf-python",    name: "Cozy Scarf Ball Python",       kind: "Collectible", art: ["plush", "#8C6A3F", "#C8323F"], desc: "A ball python curled up in a knitted scarf." },
      { day: 12, id: "adder-lantern",   name: "Night Adder Lantern",          kind: "Decoration",  art: ["lantern", "#3D5A47", "#FFC861"], desc: "A warm lantern for long winter nights." },
      { day: 13, id: "glow-scale",      name: "Glowing Emerald Scale",        kind: "Collectible", art: ["gem", "#1FBF6A", "#B8FFD8"], glow: true, desc: "A scale that glows in the dark - a rare discovery." },
      { day: 14, id: "shed-stocking",   name: "Shed-Skin Stocking",           kind: "Decoration",  art: ["stocking", "#B8323F", "#F4EBDD"], desc: "A stocking stuffed with a perfect, unbroken shed." },
      { day: 15, id: "herp-globe",      name: "Herpetologist's Snow Globe",   kind: "Collectible", art: ["globe", "#7FB6D9", "#2E9E4F"], desc: "Shake it and a tiny snake glides through the snow." },
      { day: 16, id: "holly-king-orn",  name: "Holly Kingsnake Ornament",     kind: "Ornament",    art: ["ornament", "#1E5E3A", "#D8B24A"], desc: "Holly-green with the golden bands of a kingsnake." },
      { day: 17, id: "silver-serpent",  name: "Silver Serpent Tree Ornament", kind: "Ornament",    art: ["ornament", "#9AA6B2", "#F4F7FA"], cabin: "orn-silver", desc: "The SnakeList snake in polished silver, to hang on your Cabin's tree." },
      { day: 18, id: "garter-bow",      name: "Garter Snake Ribbon Bow",      kind: "Decoration",  art: ["bow", "#E2B63B", "#244E33"], desc: "Striped yellow and green, like a garter snake." },
      { day: 19, id: "coral-orn",       name: "Peppermint Coral Ornament",    kind: "Ornament",    art: ["ornament", "#D8413A", "#FFE36E"], desc: "Red, yellow and black rings - admire, don't touch." },
      { day: 20, id: "ice-lights",      name: "Icicle-Blue Fairy Lights",     kind: "Decoration",  art: ["garland", "#7CC8F2", "#E6F4FF"], cabin: "lights-ice", desc: "Twinkling ice-blue lights for your Cabin's tree, like frost in the moonlight." },
      { day: 21, id: "fireside-boa",    name: "Fireside Boa Plush",           kind: "Collectible", art: ["plush", "#7C5A3A", "#E8C38A"], desc: "A boa constrictor plush warming up by the fire." },
      { day: 22, id: "aurora-star",     name: "Aurora Tree-Topper Star",      kind: "Decoration",  art: ["star", "#5FD3B3", "#B794F6"], cabin: "top-aurora", desc: "A star that shimmers with northern lights." },
      { day: 23, id: "eve-moon",        name: "Christmas Eve Ouroboros Moon", kind: "Collectible", art: ["moon", "#F1E3A8", "#2A3B6B"], desc: "A snake circling the moon on the night before Christmas." },
      { day: 24, id: "fang-bell",       name: "Golden Fang Bell",             kind: "Decoration",  art: ["bell", "#E9C04A", "#C8323F"], desc: "The last door's bell - ring it for the grand prize." }
    ],
    // Subscriber bonus rewards: at least one behind EVERY door, and three on the special days (6, 12, 18, 24 and 13).
    // Shown to everyone (locked for free accounts) next to the door's regular reward, which everybody gets. A door's
    // bonus rewards are kept for good when a subscription was active as the door was covered (the door's "bonus"
    // flag, checked by the Firestore rules against the account's subscription). Each one can sit in the Cabin.
    adventBonus: [
      { day: 1,  id: "b-frost-sticker",  name: "Frost Edition: Icicle Santa Sticker",     kind: "Sticker",     art: ["sticker", "#5DA9D6", "#EAF6FF"] },
      { day: 2,  id: "b-mint-cane",      name: "Peppermint Milk Snake Cane",              kind: "Decoration",  art: ["garland", "#D8413A", "#FFFFFF"] },
      { day: 3,  id: "b-frost-pinecone", name: "Frosted Pine-Cone Ornament",              kind: "Ornament",    art: ["ornament", "#7A5A3A", "#EAF6FF"] },
      { day: 4,  id: "b-silver-charm",   name: "Frost Edition: Silver Bell Charm",        kind: "Decoration",  art: ["bell", "#B9C6D6", "#FFFFFF"] },
      { day: 5,  id: "b-rose-egg",       name: "Rose-Gold Snake Egg",                     kind: "Collectible", art: ["egg", "#E3A08A", "#FFF1EA"] },
      { day: 6,  id: "b-north-lantern",  name: "Northern Lights Lantern",                 kind: "Decoration",  art: ["lantern", "#2A3B6B", "#9FF0D6"] },
      { day: 6,  id: "b-snow-wreath",    name: "Snow-Dusted Wreath",                      kind: "Decoration",  art: ["wreath", "#3C8A5A", "#FFFFFF"] },
      { day: 6,  id: "b-gold-pin",       name: "Gold Explorer Pin",                       kind: "Badge",       art: ["badge", "#E0B13B", "#FFF5CF"] },
      { day: 7,  id: "b-aurora-notebook",name: "Aurora Field-Notebook Cover",             kind: "Cosmetic",    art: ["notebook", "#2E5E7A", "#BFF5E6"] },
      { day: 8,  id: "b-ice-badge",      name: "Frost Edition: Ice-Blue Scale Badge",     kind: "Badge",       art: ["badge", "#8FD3F5", "#FFFFFF"] },
      { day: 9,  id: "b-sugar-cookie",   name: "Sugar-Frosted Kingsnake Cookie",          kind: "Collectible", art: ["cookie", "#C98A4A", "#FFFFFF"] },
      { day: 10, id: "b-sapphire-orn",   name: "Sapphire Viper Ornament",                 kind: "Ornament",    art: ["ornament", "#2F56B0", "#DDE8FF"] },
      { day: 11, id: "b-tartan-plush",   name: "Tartan Scarf Corn Snake Plush",           kind: "Collectible", art: ["plush", "#D06A3A", "#2E7D4F"] },
      { day: 12, id: "b-starlit-frame",  name: "Frost Edition: Starlit Card Frame",       kind: "Cosmetic",    art: ["frame", "#3A4C7A", "#F1E3A8"] },
      { day: 12, id: "b-ember-lantern",  name: "Ember Glow Lantern",                      kind: "Decoration",  art: ["lantern", "#5A2A1A", "#FFB45C"] },
      { day: 12, id: "b-holly-bow",      name: "Holly-Green Ribbon Bow",                  kind: "Decoration",  art: ["bow", "#1E6B3E", "#D8B24A"] },
      { day: 13, id: "b-glow-shard",     name: "Glowing Jade Scale",                      kind: "Collectible", art: ["gem", "#2FD38A", "#D2FFE9"], glow: true },
      { day: 13, id: "b-glow-badge",     name: "Glow-in-the-Dark Badge",                  kind: "Badge",       art: ["badge", "#1FBF6A", "#B8FFD8"] },
      { day: 13, id: "b-glow-orn",       name: "Moonlit Emerald Ornament",                kind: "Ornament",    art: ["ornament", "#127A4A", "#B8FFD8"] },
      { day: 14, id: "b-velvet-stocking",name: "Velvet Gold-Cuff Stocking",               kind: "Decoration",  art: ["stocking", "#7A1C2C", "#E9C04A"] },
      { day: 15, id: "b-aurora-globe",   name: "Aurora Snow Globe",                       kind: "Collectible", art: ["globe", "#5FD3B3", "#2E9E4F"] },
      { day: 16, id: "b-crystal-egg",    name: "Frost Edition: Crystal Egg",              kind: "Collectible", art: ["egg", "#A9E4F5", "#FFFFFF"] },
      { day: 17, id: "b-gilded-frame",   name: "Gilded Profile Frame",                    kind: "Cosmetic",    art: ["frame", "#8A6414", "#FFF1B8"] },
      { day: 18, id: "b-silver-garland", name: "Silver Tinsel Python Garland",            kind: "Decoration",  art: ["garland", "#9FB0C4", "#FFFFFF"] },
      { day: 18, id: "b-frost-star",     name: "Frost Tree-Topper Star",                  kind: "Decoration",  art: ["star", "#BFE6FF", "#FFFFFF"] },
      { day: 18, id: "b-cocoa-boa",      name: "Hot-Cocoa Boa Plush",                     kind: "Collectible", art: ["plush", "#6B4A30", "#F4EBDD"] },
      { day: 19, id: "b-candy-orn",      name: "Candy-Stripe Coral Ornament",             kind: "Ornament",    art: ["ornament", "#E8E8EE", "#D8413A"] },
      { day: 20, id: "b-velvet-ribbon",  name: "Frost Edition: Midnight Velvet Bow",      kind: "Decoration",  art: ["bow", "#3A2E6B", "#C9B6FF"] },
      { day: 21, id: "b-hearth-bell",    name: "Hearthside Copper Bell",                  kind: "Decoration",  art: ["bell", "#B8733A", "#FFE1C2"] },
      { day: 22, id: "b-comet-star",     name: "Comet-Tail Star",                         kind: "Decoration",  art: ["star", "#F1D27A", "#FFFFFF"] },
      { day: 23, id: "b-silver-moon",    name: "Silver Ouroboros Moon",                   kind: "Collectible", art: ["moon", "#DDE6F0", "#1B2A4A"] },
      { day: 24, id: "b-diamond-shed",   name: "Frost Edition: Diamond-Dust Shed",        kind: "Collectible", art: ["gem", "#DDEBFF", "#FFFFFF"] },
      { day: 24, id: "b-gold-tree",      name: "Golden Christmas Eve Tree",               kind: "Decoration",  art: ["tree", "#2E7D4F", "#FFE38A"] },
      { day: 24, id: "b-eve-globe",      name: "Christmas Eve Snow Globe",                kind: "Collectible", art: ["globe", "#2A3B6B", "#E9C04A"] }
    ],
    grandPrize: {
      id: "legendary-serpent", name: "The Legendary Christmas Serpent",
      desc: "An emerald-and-gold serpent for your Cabin, plus the Legendary Serpent badge - for covering all 24 doors (days recovered or reserved with a skip count). Once in a lifetime: only during Christmas 2026."
    },
    // §9 subscriber-only decorations (premium inventory; shown labelled and locked to everyone else)
    premium: [
      { id: "p-diamond-orn",  name: "Diamond Snake Ornament",            art: ["gem", "#E8F4FF", "#9FD3FF"] },
      { id: "p-gold-tree",    name: "Animated Golden Christmas Tree",    art: ["tree", "#E0B13B", "#FFF1B8"], anim: true },
      { id: "p-aurora-bg",    name: "Aurora Borealis Cabin Background",  art: ["aurora", "#5FD3B3", "#7A5CF0"], anim: true },
      { id: "p-emerald-deco", name: "Glowing Emerald Snake Decoration",  art: ["gem", "#1FBF6A", "#B8FFD8"], glow: true },
      { id: "p-fireplace",    name: "Premium Christmas Fireplace",       art: ["fire", "#FF8A3C", "#7A3B22"], anim: true },
      { id: "p-snowfall",     name: "Animated Snowfall Effect",          art: ["snow", "#FFFFFF", "#8FB8D9"], anim: true }
    ],

    /* ------------------------------------------------------------------ seasonal achievements ---------- */
    // rule: worked out by events/achievements.js from verified data only (Advent claims, trusted time,
    // the app's own achievement dates). Doors recovered with SUBSCRIBER skips never count towards an
    // achievement, so every achievement is exactly as reachable for free accounts; days covered by the free
    // (streak) skips do count (Eduardo, 2026-11-24).
    // They show in the app's Achievements panel: cat "seasonal" (one sub-group per event and year), "cabin" or "anniv";
    // once an event has ended its achievements move to "Legacy & Limited Edition" (earned ones are kept for good,
    // unearned ones say "No longer obtainable"). rar = rarity (common, uncommon, rare, epic, legendary, mythic).
    // cursor = a cursor reward (events/cursor.js unlocks it: "style:x", "trail:x", "click:x" or "colour:x").
    // Ids of the earlier list are kept (x-first, x-explorer, x-streak3, x-collector, x-glow, x-perfect, x-legend,
    // n-explorer, n-midnight, n-begin, f-pioneer, s-day, a-birthday, h-spooky) so nothing earned is ever lost.
    achievements: [
      // Christmas 2026
      { id: "f-pioneer",   event: "xmas2026", icon: "flag",    rar: "rare",      name: "Christmas Pioneer",   desc: "Take part in SnakeList's very first event by opening an Advent door during Christmas 2026.", goal: 1,  stat: "doors",   reward: "Pioneer badge (can never be earned again)", cursor: "style:xstar" },
      { id: "x-first",     event: "xmas2026", icon: "door",    rar: "common",    name: "First Advent Door",   desc: "Open your first Advent Calendar door.",                     goal: 1,  stat: "doors",   reward: "Holly badge" },
      { id: "x-streak3",   event: "xmas2026", icon: "flame",   rar: "uncommon",  name: "Christmas Streak",    desc: "Open doors on 3 days in a row.",                            goal: 3,  stat: "bestRun", reward: "1 free skip (from the streak itself)", cursor: "trail:lights" },
      { id: "x-collector", event: "xmas2026", icon: "gift",    rar: "common",    name: "Holiday Collector",   desc: "Open 5 Advent doors (days covered by free skips count).",  goal: 5,  stat: "doors",   reward: "Holiday Collector badge" },
      { id: "x-explorer",  event: "xmas2026", icon: "compass", rar: "uncommon",  name: "December Explorer",   desc: "Open 10 Advent doors (days covered by free skips count).", goal: 10, stat: "doors",   reward: "Explorer's lantern pin", cursor: "click:snowburst" },
      { id: "x-enth15",    event: "xmas2026", icon: "star",    rar: "rare",      name: "Christmas Enthusiast", desc: "Open 15 Advent doors (days covered by free skips count).", goal: 15, stat: "doors",  reward: "Enthusiast's star", cursor: "style:candycane" },
      { id: "x-almost20",  event: "xmas2026", icon: "bell",    rar: "epic",      name: "Almost Christmas",    desc: "Open 20 Advent doors (days covered by free skips count).", goal: 20, stat: "doors",   reward: "Silver bell badge", cursor: "trail:snowfall" },
      { id: "x-perfect",   event: "xmas2026", icon: "star",    rar: "epic",      name: "Perfect Advent",      desc: "Open all 24 Advent doors - days covered by your free skips count.", goal: 24, stat: "doors", reward: "Legendary Christmas Serpent cursor", cursor: "style:xserpent" },
      { id: "x-glow",      event: "xmas2026", icon: "gem",     rar: "rare",      name: "Glowing Ornament",    desc: "Find the Glowing Emerald Scale behind door 13.",           goal: 1,  stat: "door13",  reward: "Glowing scale badge" },
      { id: "x-legend",    event: "xmas2026", icon: "serpent", rar: "legendary", name: "Legendary Christmas Serpent", desc: "Earn the grand prize: cover all 24 doors (days recovered or reserved with free skips count) and the Legendary Christmas Serpent is yours.", goal: 24, stat: "fairDoors", reward: "The Legendary Serpent badge and Cabin decoration",
                           limited: true, legendary: true },   // once in a lifetime: LIMITED label + the gold Legendary reward box
      { id: "x-deco",      event: "xmas2026", icon: "ornament", rar: "uncommon", name: "Christmas Decorator", desc: "Show 3 Christmas rewards in your Cabin.",                  goal: 3,  stat: "shown",   reward: "Decorator's ribbon", cursor: "click:ornament" },
      { id: "x-complete",  event: "xmas2026", icon: "crown",   rar: "mythic",    name: "Christmas Completionist", desc: "Earn every other Christmas 2026 achievement.",       goal: 11, stat: "xmasAll", reward: "Completionist crown" },
      // Christmas Cabin (shown under Cabin & Decorations)
      { id: "c-home",      event: "xmas2026", cat: "cabin", icon: "house",   rar: "common",    name: "Welcome Home",        desc: "Visit your Christmas Cabin.",                      goal: 1,  stat: "cabinVisit", reward: "Cabin key badge" },
      { id: "c-first",     event: "xmas2026", cat: "cabin", icon: "ornament", rar: "common",   name: "First Decoration",    desc: "Show your first reward in the Cabin.",             goal: 1,  stat: "shown",   reward: "Hook badge" },
      { id: "c-five",      event: "xmas2026", cat: "cabin", icon: "ornament", rar: "uncommon", name: "Five on the Mantel",  desc: "Show 5 rewards in the Cabin at once.",             goal: 5,  stat: "shown",   reward: "Mantel badge" },
      { id: "c-10",        event: "xmas2026", cat: "cabin", icon: "gift",    rar: "uncommon",  name: "Ten Treasures",       desc: "Unlock 10 Cabin rewards.",                         goal: 10, stat: "owned",   reward: "Treasure badge" },
      { id: "c-25",        event: "xmas2026", cat: "cabin", icon: "gift",    rar: "epic",      name: "Full Collection",     desc: "Unlock all 25 free Cabin rewards (24 doors and the grand prize).", goal: 25, stat: "owned", reward: "Collector's cabinet" },
      { id: "c-glow",      event: "xmas2026", cat: "cabin", icon: "gem",     rar: "rare",      name: "Glowing Discovery",   desc: "Show the Glowing Emerald Scale in your Cabin.",    goal: 1,  stat: "glowShown", reward: "Glowing frame" },
      { id: "c-gold",      event: "xmas2026", cat: "cabin", icon: "egg",     rar: "rare",      name: "Golden Collector",    desc: "Unlock the three golden rewards: the Golden Snake Egg, the Holly Kingsnake Ornament and the Golden Fang Bell.", goal: 3, stat: "golden", reward: "Golden shelf" },
      { id: "c-festive",   event: "xmas2026", cat: "cabin", icon: "star",    rar: "epic",      name: "Festive Decorator",   desc: "Fill the mantel: show 8 rewards in the Cabin at once.", goal: 8, stat: "shown", reward: "Festive garland" },
      { id: "c-legend",    event: "xmas2026", cat: "cabin", icon: "serpent", rar: "legendary", name: "Legendary Collector", desc: "Show the Legendary Christmas Serpent in your Cabin.", goal: 1, stat: "grandShown", reward: "Golden mantel light" },
      // New Year 2026-2027 - their own category, "New Year 2026–2027" (cat "newyear", G32). No need to be online at midnight.
      // Counted only from the trusted (server) time inside the event's dates; a preview or a replayed celebration never counts.
      // NY-rows (8 Dec 2026, the Midnight Observatory redesign): nine achievements + the completionist, each with its own
      // badge (badge: the art in events/newyear.js, EV.nyBadge(badge)). Four come from the Observatory's activities (the
      // snake ID boards, the golden snake hunt, the telescope quiz, the featured species), the rest from simply visiting.
      // The old "Window Decorator" and "Firework Maker" were dropped with the old room (nobody could have earned them:
      // the event had not started). Earned ones stay in sl-ev-ach (+ the account) for good.
      { id: "n-explorer",  event: "newyear2027", cat: "newyear", icon: "flag",    rar: "common",   badge: "pioneer",   name: "New Year Pioneer",     desc: "Attend SnakeList's first New Year event: visit SnakeList during New Year 2026–2027.", goal: 1, stat: "nyVisit",  reward: "Pioneer medal", cursor: "trail:fireworks" },
      { id: "n-celebrate", event: "newyear2027", cat: "newyear", icon: "star",    rar: "common",   badge: "observatory", name: "Midnight Celebration", desc: "Visit the Midnight Observatory during the event. (If your page is open at midnight in Lisbon, the live celebration counts too.)", goal: 1, stat: "nyLounge", reward: "Observatory medal" },
      { id: "n-spotter",   event: "newyear2027", cat: "newyear", icon: "eye",     rar: "uncommon", badge: "spotter",   name: "Snake Spotter",        desc: "Finish the New Year snake ID challenge: name the 5 snakes on the photo boards by the Snake Pavilion (any score finishes it).", goal: 1, stat: "nyId", reward: "Snake Spotter medal" },
      { id: "n-quiz",      event: "newyear2027", cat: "newyear", icon: "quiz",    rar: "uncommon", badge: "stars",     name: "Star Serpents",        desc: "Complete the telescope quiz: look through the Observatory's brass telescope and name all 5 snake constellations (any score finishes it).", goal: 1, stat: "nyQuiz", reward: "Star chart medal" },
      { id: "n-species",   event: "newyear2027", cat: "newyear", icon: "eye",     rar: "uncommon", badge: "goldring",  name: "Gold-ringed Discovery", desc: "Discover the featured New Year species, the Gold-ringed Cat Snake: open its bell jar in the Snake Pavilion.", goal: 1, stat: "nySpecies", reward: "Gold ring medal" },
      { id: "n-charms",    event: "newyear2027", cat: "newyear", icon: "gem",     rar: "rare",     badge: "hunter",    name: "Golden Snake Hunter",  desc: "Find all 6 little golden snakes hidden around the Observatory's terrace (look high, low and behind things; each one found during the event is kept).", goal: 6, stat: "nyCharms", reward: "Golden snake trophy" },
      { id: "n-midnight",  event: "newyear2027", cat: "newyear", icon: "moon",    rar: "uncommon", badge: "midnight",  name: "Midnight Explorer",    desc: "Visit SnakeList on New Year's Eve or New Year's Day (any time - you don't have to stay up until midnight).", goal: 1, stat: "nyEve", reward: "Midnight medallion", cursor: "style:midstar" },
      { id: "n-begin",     event: "newyear2027", cat: "newyear", icon: "sprout",  rar: "uncommon", badge: "fresh",     name: "Fresh Start",          desc: "Earn any SnakeList achievement during the New Year event.", goal: 1, stat: "nyAch", reward: "New leaf medal", cursor: "click:firework" },
      { id: "n-collector", event: "newyear2027", cat: "newyear", icon: "calendar", rar: "rare",    badge: "collector", name: "New Year Collector",   desc: "Visit SnakeList on 3 different days of the New Year event.", goal: 3, stat: "nyDays", reward: "Golden 2027 medal", cursor: "style:ny2027" },
      { id: "n-complete",  event: "newyear2027", cat: "newyear", icon: "crown",   rar: "epic",     badge: "crown",     name: "New Year Completionist", desc: "Earn every other New Year achievement (9 of them).", goal: 9, stat: "nyAll", reward: "Celebration crown", cursor: "colour:silver" },
      // 2027 small festivals (events/festivals.js) - stat "fest:<activity>": counted by festivals.js (EV.festStat), noted only with
      // the trusted time inside the festival's own dates; a preview or practice run never counts. The id prefixes k- l- cv- sp- e-
      // are tied to their event in firebase/firestore.rules (achievementEvent).
      { id: "k-gifts",     event: "kings2027", icon: "gift",  rar: "uncommon", name: "Three Gifts",        desc: "Open all three gift boxes in the Three Kings Day panel on 6 January 2027.", goal: 3, stat: "fest:gifts", reward: "Gold ribbon badge" },
      { id: "k-quiz",      event: "kings2027", icon: "star",  rar: "common",   name: "Follow the Star",    desc: "Finish the Three Kings quiz on 6 January 2027 (any score).", goal: 1, stat: "fest:quiz", reward: "Guiding star badge" },
      { id: "k-collect",   event: "kings2027", icon: "crown", rar: "rare",     name: "Kings' Collector",   desc: "Collect the Star-Gold Ball Python: open the three gifts and finish the quiz on Three Kings Day.", goal: 1, stat: "fest:coll", reward: "Star-Gold Ball Python collectible" },
      { id: "l-lanterns",  event: "lunar2027", icon: "spark", rar: "uncommon", name: "Lantern Lighter",    desc: "Light all six lanterns during Lunar New Year 2027 (6-8 February).", goal: 6, stat: "fest:lanterns", reward: "Red lantern badge" },
      { id: "l-zodiac",    event: "lunar2027", icon: "compass", rar: "common", name: "Zodiac Scholar",     desc: "Finish the zodiac quiz during Lunar New Year 2027 (any score).", goal: 1, stat: "fest:quiz", reward: "Zodiac wheel badge" },
      { id: "l-collect",   event: "lunar2027", icon: "crown", rar: "rare",     name: "Year of the Goat",   desc: "Collect the Golden Lantern Serpent: light the six lanterns and finish the quiz during Lunar New Year 2027.", goal: 1, stat: "fest:coll", reward: "Golden Lantern Serpent collectible" },
      { id: "cv-masks",    event: "carnival2027", icon: "gem", rar: "uncommon", name: "Mask Collector",    desc: "Collect all four snake masks during Carnival 2027 (6-9 February).", goal: 4, stat: "fest:masks", reward: "Feathered mask badge" },
      { id: "cv-hidden",   event: "carnival2027", icon: "eye", rar: "common",   name: "Hidden Snake Spotter", desc: "Find the snake hiding in the Carnival confetti during Carnival 2027.", goal: 1, stat: "fest:hidden", reward: "Confetti badge" },
      { id: "cv-collect",  event: "carnival2027", icon: "crown", rar: "rare",   name: "Carnival Star",     desc: "Collect the Carnival Serpent Mask: the four masks, the hidden snake and the costume quiz during Carnival 2027.", goal: 1, stat: "fest:coll", reward: "Carnival Serpent Mask collectible" },
      { id: "sp-quiz",     event: "stpatrick2027", icon: "quiz", rar: "uncommon", name: "Legend or Science?", desc: "Finish the legend-or-science quiz on St Patrick's Day 2027 (any score).", goal: 1, stat: "fest:quiz", reward: "Shamrock badge" },
      { id: "sp-regions",  event: "stpatrick2027", icon: "globe", rar: "common", name: "Snake-Free Explorer", desc: "Explore the five snake-free places on St Patrick's Day 2027.", goal: 5, stat: "fest:regions", reward: "Explorer's map badge" },
      { id: "sp-collect",  event: "stpatrick2027", icon: "crown", rar: "rare",  name: "Emerald and Gold",   desc: "Unlock the Emerald-and-Gold Snake Badge: finish the quiz and explore the five places on St Patrick's Day 2027.", goal: 1, stat: "fest:coll", reward: "Emerald-and-Gold Snake Badge" },
      { id: "e-eggs",      event: "easter2027", icon: "egg",   rar: "uncommon", name: "Egg Hunter",         desc: "Find the five eggs hidden in the Easter meadow (26-29 March 2027).", goal: 5, stat: "fest:eggs", reward: "Painted egg badge" },
      { id: "e-sort",      event: "easter2027", icon: "sprout", rar: "common",  name: "Eggs or Live Young?", desc: "Finish the hatchling challenge at Easter 2027: does each snake lay eggs or give birth? (any score)", goal: 1, stat: "fest:quiz", reward: "Hatchling badge" },
      { id: "e-collect",   event: "easter2027", icon: "crown", rar: "rare",     name: "Spring Serpent",     desc: "Collect the Spring Serpent: find the five eggs and finish the hatchling challenge at Easter 2027.", goal: 1, stat: "fest:coll", reward: "Spring Serpent collectible" },
      // later events
      { id: "s-day",       event: "snakeday2027",   icon: "globe", rar: "uncommon", name: "Snake Day Champion", desc: "Visit SnakeList on World Snake Day (16 July 2027).", goal: 1, stat: "visit", reward: "World Snake Day badge" },
      { id: "h-spooky",    event: "halloween2027",  icon: "moon",  rar: "uncommon", name: "Spooky Spotter",     desc: "Visit SnakeList during Halloween 2027.", goal: 1, stat: "visit", reward: "Glowing-eyes badge", cursor: "trail:ember" },
      // SnakeList's first anniversary (21 August 2027) - can't be earned before its dates
      { id: "a-birthday",  event: "anniversary2027", cat: "anniv", icon: "cake",  rar: "rare",      name: "One Year of SnakeList", desc: "Visit SnakeList during its first anniversary week.", goal: 1, stat: "visit", reward: "Anniversary Gold cursor colour", cursor: "colour:anniv" },
      { id: "a-explorer",  event: "anniversary2027", cat: "anniv", icon: "compass", rar: "rare",    name: "Anniversary Explorer",  desc: "Visit SnakeList on 3 different days of anniversary week.", goal: 3, stat: "annDays", reward: "Party hat badge" },
      { id: "a-collector", event: "anniversary2027", cat: "anniv", icon: "gift",  rar: "epic",      name: "Anniversary Collector", desc: "Earn 3 SnakeList achievements during anniversary week.", goal: 3, stat: "annAch", reward: "Anniversary ribbon" },
      { id: "a-legend",    event: "anniversary2027", cat: "anniv", icon: "crown", rar: "legendary", name: "First Anniversary Legend", desc: "Earn the other three anniversary achievements.", goal: 3, stat: "annAll", reward: "First Anniversary crown" }
    ],

    /* ------------------------------------------------------------------ cursor ----------------------- */
    // the cursor catalogue (styles, colours, trails, click and hover effects, seasonal sets, which ones are
    // earned with achievements or Advent doors) lives in events/cursor.js, next to the code that draws them.
    cursor: { maxPresets: 12 }
  };
  root.SL_EVENTS_CONFIG = C;
  if (typeof module === "object" && module.exports) module.exports = C;
})(typeof window !== "undefined" ? window : globalThis);
