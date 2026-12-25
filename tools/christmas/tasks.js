/* SnakeList - Christmas Tasks (H15, 5 Dec 2026). Built into christmas/xmas.js after cabin.js (tools/build-christmas.py).
   Eduardo wanted the Christmas tasks to be "genuinely enjoyable and varied" instead of counting quiz answers and logs:
   short little games made from SnakeList's own snakes and real photos, each one a present under the Cabin's tree.

   WHERE TASKS LIVE (never as pop-ups somewhere else): the "Christmas Tasks" panel, opened only by the person - from the
   Cabin's Tasks button, the Christmas box on the home page ("Tasks"), the Advent Calendar and the account page. A finished
   game says so inside the panel; outside the event places nothing pops up (the Cabin's "Congrats" toast now only shows
   while the Cabin itself is on screen - tools/christmas/cabin.js congrats()).

   THE GAMES (each finishes once - no grinding; every Advent door from now on brings two new ones with new photos/questions):
     snakeid  Who's in the photo?   a real photo, pick its name from three (3 right answers; a miss just shows the answer)
     mystery  Mystery species       clues one at a time, then pick the right photo out of four
     quiz     Wildlife quiz         3 true-or-surprising snake questions, each explained after the answer
     habitat  Habitat explorer      put 3 snakes in the place they live
     photo    Photo safari          move the camera's frame onto the snake's head and take the picture (2 photos)
     hunt     Cabin treasure hunt   3 things hidden in the Christmas Cabin - find and tap them
     hidden   Hidden snake          a tiny snake in a Santa hat hides somewhere in the Advent Calendar
   Progress is kept in the Cabin's own state (XM.cabin.cnt / XM.cabin.mark: counters that only go up, joined with the
   account like the rest of the Cabin - tools/christmas/cabin.js and the app's mergeCabin), and a finished game is an
   ordinary Cabin task: its present waits under the tree and is opened once (never twice, on any device).

   HOOK FOR THE CABIN (for whoever draws the Cabin room):
     SL_XMAS_TASKS.hunt()        -> the treasure-hunt items still to find: [{ id, task, name, x, y, svg }], x/y in the
                                    room's own 1000 x 600 picture units (the default hiding places)
     SL_XMAS_TASKS.found(id)     -> call when the person taps a hidden item (id from hunt()); returns true when it counted
     SL_XMAS_TASKS.open(opt)     -> open the Tasks panel ({ task: id } highlights one)
     SL_XMAS_TASKS.summary()     -> { play, ready, done, total } for badges
     window.SL_XMAS_CABIN_HUNT = function (items) { ... }   if the Cabin defines this, it draws the hidden items itself
                                    (it is called with hunt() whenever the list changes) and the default overlay below
                                    (.xt-hunt, put into the room's camera layer .xc-cam) is not drawn. */
(function () {
  "use strict";
  var XM = window.XM; if (!XM || XM.kind !== "xm-app") return;
  var D = document, RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var esc = XM.esc || function (s) { return String(s); };
  var SITE = (XM.root || "christmas/") + "../";
  function calm() { return RM.matches || D.documentElement.classList.contains("sl-calm"); }
  function C() { return XM.cabin || null; }
  function cnt(k) { var c = C(); return c && c.cnt ? c.cnt(k) : 0; }
  function mark(k, v) { var c = C(); return c && c.mark ? c.mark(k, v == null ? 1 : v) : false; }

  /* ================= the snakes with real photos (species-photos/hero/<id>-900.webp) =================
     [id, name, where, kind, habitat, head x, head y] - head = the middle of the head as parts of the photo (the photos'
     own focus points, the same ones the Santa hats use) */
  var SN = [
    ["agkistrodon-contortrix", "Copperhead", "North America", "pit viper", "wood", .66, .40],
    ["ahaetulla-prasina", "Asian Vine Snake", "Southeast Asia", "colubrid", "rain", .655, .537],
    ["bothriechis-schlegelii", "Eyelash Viper", "Central & South America", "pit viper", "rain", .72, .18],
    ["bungarus-fasciatus", "Banded Krait", "South & Southeast Asia", "elapid", "wet", .66, .36],
    ["corallus-caninus", "Emerald Tree Boa", "South America", "boa", "rain", .418, .428],
    ["corallus-hortulana", "Amazon Tree Boa", "South America", "boa", "rain", .33, .16],
    ["craspedocephalus-gramineus", "Common Bamboo Viper", "India", "pit viper", "wood", .55, .27],
    ["dendroaspis-angusticeps", "Green Mamba", "East Africa", "elapid", "wood", .355, .335],
    ["dispholidus-typus", "Boomslang", "Africa", "colubrid", "open", .39, .39],
    ["echis-omanensis", "Oman Saw-scaled Viper", "Arabia", "viper", "dry", .40, .462],
    ["elaphe-quatuorlineata", "Four-lined Snake", "Southern Europe", "colubrid", "dry", .76, .31],
    ["farancia-erytrogramma", "Rainbow Snake", "North America", "colubrid", "wet", .74, .41],
    ["gonyosoma-oxycephalum", "Red-Tailed Racer", "Southeast Asia", "colubrid", "rain", .71, .42],
    ["lampropeltis-gentilis", "Central Plains Milksnake", "North America", "colubrid", "open", .86, .562],
    ["micrurus-tener", "Texas Coral Snake", "North America", "elapid", "wood", .862, .648],
    ["morelia-viridis", "Green Tree Python", "New Guinea & Australia", "python", "rain", .465, .385],
    ["naja-kaouthia", "Monocled Cobra", "South & Southeast Asia", "cobra", "wet", .39, .38],
    ["natrix-natrix", "Grass Snake", "Europe", "colubrid", "wet", .335, .465],
    ["oxybelis-aeneus", "Brown Vinesnake", "Central & South America", "colubrid", "wood", .42, .33],
    ["pseudechis-porphyriacus", "Red-bellied Black Snake", "Australia", "elapid", "wet", .56, .43],
    ["trimeresurus-insularis", "White-lipped Island Pitviper", "Indonesia", "pit viper", "rain", .505, .25],
    ["tropidolaemus-wagleri", "Wagler's Pit Viper", "Southeast Asia", "pit viper", "rain", .52, .47],
    ["vipera-berus", "European Adder", "Europe & Asia", "viper", "open", .33, .37],
    ["zamenis-scalaris", "Ladder Snake", "Southwest Europe", "colubrid", "dry", .345, .39]
  ];
  var HAB = { rain: "Rainforest", wet: "Rivers & wetlands", dry: "Dry, rocky scrub", open: "Grassland & heath", wood: "Woods & forest" };
  var HABTIP = { rain: "warm, wet jungle with lots of trees", wet: "near rivers, ponds, marshes or rice fields", dry: "hot, dry and stony places", open: "open land with grass, heather or scattered trees", wood: "woodland and forest edges" };
  // the habitat game only uses snakes whose home is clear-cut
  var HABPICK = ["bothriechis-schlegelii", "corallus-caninus", "morelia-viridis", "gonyosoma-oxycephalum", "farancia-erytrogramma", "natrix-natrix", "pseudechis-porphyriacus", "naja-kaouthia",
                 "echis-omanensis", "zamenis-scalaris", "lampropeltis-gentilis", "vipera-berus", "agkistrodon-contortrix", "craspedocephalus-gramineus"];
  function sn(id) { for (var i = 0; i < SN.length; i++) if (SN[i][0] === id) return SN[i]; return null; }
  function photo(id) { return SITE + "species-photos/hero/" + id + "-900.webp"; }

  // the mystery snakes: three clues each, the last one the giveaway
  var MYST = [
    ["bothriechis-schlegelii", ["I live in the rainforests of Central and South America.", "I'm a pit viper - I can sense the warmth of my prey.", "I have little spiky scales over my eyes that look like eyelashes."]],
    ["morelia-viridis", ["I live in New Guinea and the very tip of Australia.", "My babies are bright yellow or red - they turn green as they grow.", "I'm a python that rests coiled over a branch, bright green."]],
    ["farancia-erytrogramma", ["I live in the south-east of the United States.", "I love water and eat mostly eels.", "I'm glossy dark blue-black with red and yellow stripes - like my name."]],
    ["naja-kaouthia", ["I live in South and Southeast Asia, often near rice fields.", "When I'm worried I lift up and spread a hood.", "The back of my hood has one ring on it, like a monocle."]],
    ["natrix-natrix", ["I live in Europe and I'm a good swimmer.", "When I'm in danger I sometimes play dead.", "I'm harmless and often have a yellow collar behind my head."]],
    ["dendroaspis-angusticeps", ["I live in the forests of East Africa.", "I spend most of my life high up in the trees.", "I'm a long, slim, bright green mamba."]],
    ["micrurus-tener", ["I live in Texas and northern Mexico.", "I'm small, shy and spend a lot of time hidden under leaves.", "I'm banded in red, yellow and black - a coral snake."]],
    ["vipera-berus", ["I live further north than almost any other snake - even inside the Arctic Circle.", "I sleep through the cold winter underground.", "I'm a viper with a dark zig-zag down my back."]],
    ["corallus-caninus", ["I live in the Amazon rainforest.", "I'm a boa and I hang in loops over branches.", "I'm emerald green with white marks along my back."]],
    ["echis-omanensis", ["I live in the mountains and wadis of Oman and the UAE.", "When I'm angry I rub my scales together to make a sizzling sound.", "I'm a small, sandy-coloured saw-scaled viper."]]
  ];
  // the wildlife quiz: [question, [answers], right one, why]
  var QUIZ = [
    ["How does a snake smell the air?", ["With its tongue", "With its ears", "With its tail"], 0, "Its forked tongue picks up scent and carries it to a special organ in the roof of its mouth."],
    ["Which continent has no snakes at all?", ["Australia", "Antarctica", "Europe"], 1, "It is far too cold for snakes in Antarctica."],
    ["Why can't a snake blink?", ["It has no eyelids", "Its eyes are too small", "It is always asleep"], 0, "A clear scale covers each eye instead of eyelids."],
    ["How does a snake grow bigger?", ["It sheds its old skin", "It grows a shell", "It changes colour"], 0, "Snakes slide out of their old skin, often in one piece."],
    ["What does a Grass Snake sometimes do when it is in danger?", ["It plays dead", "It climbs a tree", "It sings"], 0, "It flops over with its mouth open and its tongue hanging out."],
    ["Which of these islands has no native snakes?", ["Ireland", "Borneo", "Madagascar"], 0, "Ireland has no snakes of its own."],
    ["Which is the longest snake in the world?", ["Reticulated Python", "Green Anaconda", "King Cobra"], 0, "Reticulated Pythons can grow longer than any other snake (the anaconda is the heaviest)."],
    ["Most of the world's snakes are...", ["not venomous", "venomous", "able to fly"], 0, "Only a small part of all snakes have venom that is dangerous to people."],
    ["What does a young Copperhead wiggle to lure frogs?", ["Its yellow tail tip", "Its tongue", "A leaf"], 0, "Baby Copperheads have a bright tail tip that looks like a little worm."],
    ["Why do snakes lie in the sun?", ["To warm up", "To get a tan", "To dry their scales"], 0, "Snakes are cold-blooded: they need the sun's warmth to get going."],
    ["Where are a snake's ears?", ["It has no outer ears", "On top of its head", "Near its tail"], 0, "Snakes have no ear openings - they feel vibrations through the ground and their jaw."],
    ["What does 'boomslang' mean in Afrikaans?", ["Tree snake", "Loud snake", "Green snake"], 0, "Boom = tree, slang = snake: Boomslangs live in trees."],
    ["What do many snakes do in a cold winter?", ["Rest underground until spring", "Fly south", "Grow fur"], 0, "Snakes in cold places brumate - a winter rest a bit like hibernation."],
    ["Which snake builds a nest for its eggs?", ["King Cobra", "Garter Snake", "Corn Snake"], 0, "The King Cobra mother piles up leaves into a nest and guards it."],
    ["What colours are on a Texas Coral Snake?", ["Red, yellow and black", "Blue and white", "Green and brown"], 0, "Its bright bands warn other animals to keep away."],
    ["How do pit vipers find warm prey in the dark?", ["Heat-sensing pits on their face", "Night-vision goggles", "By listening"], 0, "Two small pits between the eye and nostril sense warmth."]
  ];
  // the things hidden in the Cabin, and the places they can hide (room picture units, 1000 x 600)
  var ITEMS = {
    bell: ["a little golden bell", '<path d="M12 4c-4 0-6 3-6 7v4l-2 3h16l-2-3v-4c0-4-2-7-6-7z" fill="#E1B653" stroke="#8a6420" stroke-width="1.2"/><circle cx="12" cy="20" r="2" fill="#8a6420"/><path d="M9 9c.5-1.6 1.6-2.4 3-2.6" stroke="#fff6cf" stroke-width="1.3" fill="none" stroke-linecap="round"/>'],
    cane: ["a candy cane", '<path d="M15 21V9a4 4 0 1 0-8 0" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round"/><path d="M15 21V9a4 4 0 1 0-8 0" fill="none" stroke="#C42638" stroke-width="4.2" stroke-linecap="round" stroke-dasharray="2.2 2.4"/>'],
    mitten: ["a lost red mitten", '<path d="M7 21V11c0-4 2-7 5-7s4 2 4 5v2l2-1c2 0 2 3 0 4l-2 1v6z" fill="#B8293B" stroke="#5C0A16" stroke-width="1.1"/><rect x="6.2" y="18.5" width="10.6" height="3.6" rx="1.4" fill="#FFF8ED"/>'],
    cookie: ["a gingerbread snake cookie", '<path d="M4 16c2-6 6 2 9-4s7-2 7 1" fill="none" stroke="#9a5a2c" stroke-width="4.4" stroke-linecap="round"/><path d="M4 16c2-6 6 2 9-4s7-2 7 1" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" stroke-dasharray="1.2 2.2"/><circle cx="19.6" cy="12.2" r=".8" fill="#fff"/>'],
    cone: ["a frosted pine cone", '<ellipse cx="12" cy="13" rx="5" ry="7.5" fill="#7a4b26" stroke="#4b2e18"/><path d="M8 10h8M7.5 13.5h9M8.5 17h7" stroke="#b9875a" stroke-width="1.3"/><path d="M9 6.6c1.6-1.4 4.4-1.4 6 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>'],
    star: ["a golden star", '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.1 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.1 6.1-.7z" fill="#F0CC7A" stroke="#9c7426" stroke-width="1.1" stroke-linejoin="round"/>'],
    globe: ["a tiny snow globe", '<circle cx="12" cy="10.5" r="6.5" fill="#cfe6f5" stroke="#6f8fae" stroke-width="1.1"/><path d="M8.5 12.8c1.4-1.6 2.6.4 3.8-1.2s2.4 0 3.2 1.1" stroke="#2f7a4b" stroke-width="1.6" fill="none" stroke-linecap="round"/><rect x="6.5" y="16.6" width="11" height="4" rx="1.2" fill="#8a5a33"/>'],
    key: ["an old brass key", '<circle cx="7.5" cy="12" r="3.6" fill="none" stroke="#C9A24A" stroke-width="2.2"/><path d="M11 12h10M17.5 12v3M20 12v2.4" stroke="#C9A24A" stroke-width="2.2" stroke-linecap="round"/>'],
    holly: ["a sprig of holly", '<path d="M12 12C9 9 5 10 4 7c3 0 4-2 6-1 0 2 1 3 2 6zM12 12c3-3 7-2 8-5-3 0-4-2-6-1 0 2-1 3-2 6z" fill="#2f7a4b" stroke="#174d33" stroke-width=".9"/><circle cx="11" cy="14" r="1.8" fill="#C42638"/><circle cx="13.6" cy="14.6" r="1.8" fill="#C42638"/>']
  };
  var SPOTS = [[300, 318], [692, 290], [950, 528], [318, 548], [40, 250], [646, 572], [612, 468], [82, 392], [935, 400], [560, 108], [232, 520], [868, 290]]; // (clear of the room's own buttons: hint top left, zoom top right)

  /* ================= the games: what each one is ================= */
  var TYPES = {
    snakeid: { name: "Who's in the photo?", blurb: "Name the snake in 3 real photos.", goal: 3, ic: "camera" },
    mystery: { name: "Mystery species", blurb: "Read the clues and pick the right snake.", goal: 1, ic: "search" },
    quiz:    { name: "Wildlife quiz", blurb: "3 quick questions about snakes.", goal: 3, ic: "quiz" },
    habitat: { name: "Habitat explorer", blurb: "Put 3 snakes where they really live.", goal: 3, ic: "leaf" },
    photo:   { name: "Photo safari", blurb: "Frame the snake's head and take 2 photos.", goal: 2, ic: "frame" },
    hunt:    { name: "Cabin treasure hunt", blurb: "Find 3 things hidden in your Cabin.", goal: 3, ic: "key" },
    hidden:  { name: "Hidden snake", blurb: "A tiny snake in a Santa hat is hiding in the Advent Calendar.", goal: 1, ic: "snake" }
  };
  var ROT = ["snakeid", "mystery", "quiz", "habitat", "photo", "hunt", "hidden"];
  var STARTERS = ["snakeid", "mystery", "photo", "hunt"];
  // a little seeded random generator, so a game always has the same photos / questions / hiding places
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed) || 1; return function () { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }
  function pick(arr, n, r, not) { var p = arr.filter(function (x) { return !not || not.indexOf(x) < 0; }).slice(), out = []; while (out.length < n && p.length) out.push(p.splice(Math.floor(r() * p.length), 1)[0]); return out; }
  function shuffle(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // the games Advent door d brings (two different kinds, different each day)
  function doorTypes(d) { return [ROT[(d - 1) % ROT.length], ROT[(d + 2) % ROT.length]]; }
  // one game's content, the same every time for the same task
  var CONTENT = {};
  function content(id, type) {
    if (CONTENT[id]) return CONTENT[id];
    var r = rng("xt:" + id), c = {};
    if (type === "snakeid") c.rounds = pick(SN.map(function (s) { return s[0]; }), 5, r).map(function (a) { return { id: a, opts: shuffle([a].concat(pick(SN.map(function (s) { return s[0]; }), 2, r, [a])), r) }; });
    if (type === "mystery") { var m = MYST[Math.floor(r() * MYST.length)]; c.id = m[0]; c.clues = m[1]; c.opts = shuffle([m[0]].concat(pick(SN.map(function (s) { return s[0]; }), 3, r, [m[0]])), r); }
    if (type === "quiz") c.qs = pick(QUIZ.map(function (q, i) { return i; }), 3, r).map(function (i) { var q = QUIZ[i], ord = shuffle([0, 1, 2], r); return { q: q[0], a: ord.map(function (k) { return q[1][k]; }), c: ord.indexOf(q[2]), why: q[3] }; });
    if (type === "habitat") { var three = []; pick(HABPICK, 14, r).forEach(function (id) { if (three.length < 3 && !three.some(function (x) { return sn(x)[4] === sn(id)[4]; })) three.push(id); }); c.snakes = three; c.habs = shuffle(three.map(function (x) { return sn(x)[4]; }).concat(pick(Object.keys(HAB), 1, r, three.map(function (x) { return sn(x)[4]; }))), r); }
    if (type === "photo") c.shots = pick(SN.map(function (s) { return s[0]; }), 2, r);
    if (type === "hunt") { var its = pick(Object.keys(ITEMS), 3, r), sp = pick(SPOTS, 3, r); c.items = its.map(function (k, i) { return { k: k, x: sp[i][0], y: sp[i][1] }; }); }
    if (type === "hidden") c.at = [.06 + r() * .86, .08 + r() * .84];
    return (CONTENT[id] = c);
  }

  /* ================= the tasks themselves (the Cabin turns these into presents) ================= */
  function key(id) { return "g:" + id; }
  function progress(id, type) {
    if (type === "hunt") return content(id, type).items.filter(function (it) { return cnt("h:" + id + ":" + it.k) > 0; }).length;
    return Math.min(TYPES[type].goal, cnt(key(id)));
  }
  function mk(id, type, day) {
    var T = TYPES[type];
    return { id: id, play: type, day: day || 0, name: T.name, goal: T.goal, how: "play", note: T.blurb, gifts: [], now: function () { return progress(id, type); } };
  }
  // the four games everybody has from the start of the event
  function starters() { return STARTERS.map(function (t) { return mk("c-" + t, t); }); }
  // the two games Advent door d brings (doors covered from 5 December 2026 on: cabin.js marks those S.daily[d].v = 2)
  function door(d) { return doorTypes(d).map(function (t) { return mk("d" + d + "-g-" + t, t, d); }); }

  /* ================= art ================= */
  var ICS = {
    camera: '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.5" r="3.6"/><path d="M8.5 7l1.6-2.6h3.8L15.5 7"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/><path d="M10.5 8v3.5M10.5 13.6v.1"/>',
    quiz: '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 9.2a2 2 0 1 1 2.6 1.9c-.5.2-.6.6-.6 1.1M12 14v.1"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19l8-8"/>',
    frame: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3"/><circle cx="12" cy="12" r="2.6"/>',
    key: '<circle cx="8" cy="12" r="3.6"/><path d="M11.6 12H21M18 12v3M21 12v2.4"/>',
    snake: '<path d="M4 17c3 2 6 1 7-2s4-5 7-3c2 1.4 1.6 4-.4 4.4"/><circle cx="18.6" cy="8.6" r="2.2"/><path d="M17 6.4l3.8-2.6 1 2.6"/>',
    gift: '<rect x="4" y="10" width="16" height="10" rx="1.6"/><path d="M3 7h18v3H3zM12 7v13M12 7C9 3 5.6 5 8 7M12 7c3-4 6.4-2 4 0"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    back: '<path d="M14.5 6l-6 6 6 6"/>'
  };
  function ic(n, s) { return '<svg class="xt-ic" viewBox="0 0 24 24" width="' + (s || 18) + '" height="' + (s || 18) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICS[n] + "</svg>"; }
  function itemSvg(k, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 24) + '" height="' + (s || 24) + '" aria-hidden="true">' + ITEMS[k][1] + "</svg>"; }
  var SNAKE_HAT = '<svg viewBox="0 0 40 30" width="34" height="26" aria-hidden="true"><path d="M3 24c5 4 10 1 12-3s6-7 11-4c3 2 3 6 0 7" fill="none" stroke="#2f7a4b" stroke-width="5" stroke-linecap="round"/><path d="M3 24c5 4 10 1 12-3s6-7 11-4c3 2 3 6 0 7" fill="none" stroke="#5fb246" stroke-width="2.6" stroke-linecap="round"/><circle cx="27.6" cy="14.6" r="4.6" fill="#5fb246" stroke="#2f7a4b" stroke-width="1.2"/><circle cx="29" cy="13.8" r="1" fill="#10261a"/><path d="M23 11.6c2-6 9-8 13-3l-3 3z" fill="#C42638"/><rect x="22" y="10.4" width="11" height="3" rx="1.5" fill="#FFF8ED" transform="rotate(-14 27 12)"/><circle cx="36.6" cy="8.4" r="1.9" fill="#FFF8ED"/></svg>';

  /* ================= the panel ================= */
  var P = null, VIEW = null;
  function EVs() { return window.SL_EVENTS || null; }
  function all() { var c = C(); return c && c.allTasks ? c.allTasks() : []; }
  function st() { var c = C(); return c && c.state ? c.state() : { done: {}, opened: {} }; }
  function summary() {
    var S = st(), ts = all(), play = 0, ready = 0, done = 0;
    ts.forEach(function (t) { if (S.opened[t.id]) done++; else if (S.done[t.id]) ready++; else play++; });
    return { play: play, ready: ready, done: done, total: ts.length, games: ts.filter(function (t) { return t.play && !S.done[t.id]; }).length };
  }
  function status(t) { var S = st(); return S.opened[t.id] ? "opened" : S.done[t.id] ? "ready" : "todo"; }
  function card(t, hi) {
    var s = status(t), n = s === "todo" ? t.now() : t.goal, T = TYPES[t.play];
    var stTxt = s === "opened" ? ic("check", 14) + "Done" : s === "ready" ? ic("gift", 14) + "Present ready" : n ? n + " / " + t.goal : "New";
    return '<li class="xt-card xt-' + s + (hi === t.id ? " xt-hi" : "") + '" data-tid="' + t.id + '">' +
      '<button type="button" class="xt-cbtn" data-play="' + t.id + '"' + (s === "opened" ? ' data-replay="1"' : "") + ' aria-label="' + esc(T.name + ": " + T.blurb + " " + (s === "opened" ? "Done." : s === "ready" ? "Finished - its present is ready." : n + " of " + t.goal + ".")) + '">' +
      '<span class="xt-cic">' + ic(T.ic, 22) + "</span>" +
      '<span class="xt-ct"><b>' + esc(T.name) + "</b><small>" + esc(T.blurb) + "</small></span>" +
      '<span class="xt-cst">' + stTxt + "</span>" +
      (s === "todo" ? '<span class="xt-cbar" aria-hidden="true"><i style="width:' + Math.round(n / t.goal * 100) + '%"></i></span>' : "") + "</button>" +
      (s === "ready" ? '<button type="button" class="xt-open" data-open-present="' + t.id + '">' + ic("gift", 16) + "Open present</button>" : "") + "</li>";
  }
  var FEW = 4;
  function listHtml(hi) {
    var c = C(), S = st(), ts = all(), sm = summary();
    var games = ts.filter(function (t) { return t.play; }), other = ts.filter(function (t) { return !t.play; });
    var live = function (t) { return !S.opened[t.id]; };
    var gNow = games.filter(live), gDone = games.filter(function (t) { return !live(t); });
    gNow.sort(function (a, b) { return (S.done[b.id] ? 1 : 0) - (S.done[a.id] ? 1 : 0) || (b.day || 0) - (a.day || 0); });
    var oNow = other.filter(live);
    oNow.sort(function (a, b) { return (S.done[b.id] ? 1 : 0) - (S.done[a.id] ? 1 : 0); });
    var head = '<div class="xt-sum" role="status"><span class="xt-sum-art" aria-hidden="true">' + ic("gift", 26) + "</span><span class=\"xt-sum-t\"><b>" +
      (sm.ready ? sm.ready + " present" + (sm.ready > 1 ? "s are" : " is") + " ready to open" : sm.games ? sm.games + " game" + (sm.games > 1 ? "s" : "") + " to play" : "Everything is done for now") +
      "</b><small>Each task you finish gives you a present to open - a new decoration for your Cabin's tree. " + sm.done + " of " + sm.total + " opened.</small></span>" +
      '<span class="xt-sum-bar" aria-hidden="true"><i style="width:' + Math.round(sm.done / Math.max(1, sm.total) * 100) + '%"></i></span></div>';
    var adv = advLine();
    var h = (hi && hi.html ? '<p class="xt-hint">' + hi.html + "</p>" : "") + head + adv +
      '<h3 class="xt-h">' + ic("snake", 16) + "Christmas games</h3>" +
      // (v6.99, Eduardo: "a few fun tasks, simple instructions") the first few games are shown; the rest - often the same kinds of
      // game again from earlier doors - wait folded under "More games", so the panel is not a long wall of cards
      (gNow.length ? '<ul class="xt-cards">' + gNow.filter(function (t, i) { return i < FEW || (hi && hi.task === t.id); }).map(function (t) { return card(t, hi && hi.task); }).join("") + "</ul>" +
        (gNow.length > FEW ? (function () { var more = gNow.filter(function (t, i) { return i >= FEW && !(hi && hi.task === t.id); }); return more.length ? '<details class="xt-more"><summary>More games <span>' + more.length + "</span></summary><ul class=\"xt-cards\">" + more.map(function (t) { return card(t); }).join("") + "</ul></details>" : ""; })() : "") : '<p class="xt-muted">Every game is finished - open tomorrow\'s Advent door for two new ones.</p>') +
      (oNow.length ? '<h3 class="xt-h">' + ic("search", 16) + "Explore SnakeList</h3><p class=\"xt-muted xt-sub\">These count by themselves while you use SnakeList.</p>" +
        '<ol class="xc-tlist xt-tlist">' + oNow.map(function (t) { return c.taskRow ? c.taskRow(t, hi) : ""; }).join("") + "</ol>" : "") +
      (gDone.length || other.length - oNow.length ? '<details class="xt-done"><summary>Done <span>' + (gDone.length + other.length - oNow.length) + " presents opened</span></summary>" +
        (gDone.length ? '<ul class="xt-cards xt-cards-done">' + gDone.map(function (t) { return card(t); }).join("") + "</ul>" : "") +
        '<ol class="xc-tlist xt-tlist">' + other.filter(function (t) { return !live(t); }).map(function (t) { return c.taskRow ? c.taskRow(t) : ""; }).join("") + "</ol></details>" : "");
    return h;
  }
  // today's Advent door, said once at the top: it brings two new games
  function advLine() {
    var EV = EVs(), A = EV && EV.advent, sm = null; try { sm = A && A.summary ? A.summary() : null; } catch (e) {}
    if (!sm || !sm.trusted || sm.today < 1 || sm.today > sm.total || (A.state().doors || {})[sm.today]) return "";
    return '<div class="xt-adv">' + ic("gift", 18) + "<span><b>Door " + sm.today + " of the Advent Calendar is ready.</b> Open it for two new games.</span>" +
      '<button type="button" class="xt-btn" data-go="advent">Open door ' + sm.today + "</button></div>";
  }
  function open(hi) {
    var EV = EVs(); if (!EV || !EV.panel || !C()) return null;
    if (C().evaluate) try { C().evaluate(true); } catch (e) {}
    P = EV.panel("xt-panel", ic("gift", 20) + " Christmas Tasks", '<div class="xt-root">' + listHtml(hi) + "</div>", { cls: "sl-ev-t-xmas sl-ev-xpanel xt-dlg", onClose: function () { P = null; VIEW = null; huntPaint(); } });
    P.addEventListener("click", onClick);
    P.addEventListener("keydown", onKey);
    VIEW = null;
    if (hi && hi.task) setTimeout(function () { var el = P && P.querySelector('[data-tid="' + hi.task + '"]'); if (el) try { el.scrollIntoView({ block: "center" }); } catch (e) {} }, 60);
    return P;
  }
  function root() { return P && P.isConnected ? P.querySelector(".xt-root") : null; }
  function repaint() { var r = root(); if (!r || VIEW) return; var y = P.querySelector(".sl-ev-body").scrollTop; r.innerHTML = listHtml(); P.querySelector(".sl-ev-body").scrollTop = y; }
  function onClick(e) {
    var a;
    if ((a = e.target.closest("[data-open-present]"))) { e.preventDefault(); present(a.getAttribute("data-open-present")); return; }
    if ((a = e.target.closest("[data-play]"))) { play(a.getAttribute("data-play")); return; }
    if ((a = e.target.closest("[data-how]"))) { var tid = a.getAttribute("data-task"), k = a.getAttribute("data-how"); if (P) P.close(); if (C() && C().how) { if (C().open && /^(fire|look|rec|decos|colour|present)$/.test(k)) C().open(true); setTimeout(function () { C().how(k, tid); }, 300); } return; }
    if ((a = e.target.closest('[data-go="advent"]'))) { var EV = EVs(); if (P) P.close(); if (EV && EV.advent) EV.advent.open(); return; }
    if ((a = e.target.closest('[data-go="cabin"]'))) { if (P) P.close(); if (C() && C().open) C().open(true); return; }
    if ((a = e.target.closest("[data-back]"))) { VIEW = null; var r = root(); if (r) { r.innerHTML = listHtml(); var f = r.querySelector('[data-tid="' + a.getAttribute("data-back") + '"] .xt-cbtn'); try { (f || r).focus({ preventScroll: false }); } catch (x) {} } return; }
    if (VIEW && VIEW.click) VIEW.click(e);
  }
  function onKey(e) { if (VIEW && VIEW.key) VIEW.key(e); }
  // the present is opened in the Cabin, under the tree (where it was waiting) - the Cabin's own one-press opening
  function present(id) { if (P) P.close(); var c = C(); if (c && c.openPresent) c.openPresent(id); else if (c && c.seePresent) c.seePresent(id); }
  function findTask(id) { return all().filter(function (t) { return t.id === id; })[0]; }

  /* ================= playing a game (inside the panel) ================= */
  function gameShell(t, body) {
    return '<div class="xt-game xt-g-' + t.play + '"><div class="xt-gh"><button type="button" class="xt-back" data-back="' + t.id + '">' + ic("back", 16) + 'All tasks</button>' +
      '<span class="xt-gk">' + ic(TYPES[t.play].ic, 16) + esc(TYPES[t.play].name) + (t.day ? " · Advent door " + t.day : "") + '</span></div><div class="xt-gb">' + body + "</div></div>";
  }
  function setView(t, html, v) { var r = root(); if (!r) return; VIEW = v || {}; VIEW.t = t; r.innerHTML = gameShell(t, html); var f = r.querySelector("[data-first]") || r.querySelector(".xt-gb button"); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} P.querySelector(".sl-ev-body").scrollTop = 0; }
  function bodyEl() { var r = root(); return r && r.querySelector(".xt-gb"); }
  function done(t, extra) {
    var c = C(); if (c && c.evaluate) try { c.evaluate(true); } catch (e) {}
    var S = st(), ready = S.done[t.id] && !S.opened[t.id];
    var b = bodyEl(); if (!b) return;
    b.innerHTML = '<div class="xt-win" role="status"><div class="xt-win-art" aria-hidden="true">' + giftArt() + "</div><h3>" + (extra || "Well done!") + "</h3>" +
      "<p>" + (ready ? "You finished <b>" + esc(TYPES[t.play].name) + "</b>. Its present is waiting under your Christmas tree." : S.opened[t.id] ? "You already opened this one's present." : "") + "</p>" +
      '<div class="xt-row">' + (ready ? '<button type="button" class="xt-btn pri" data-open-present="' + t.id + '" data-first>' + ic("gift", 16) + "Open present</button>" : "") +
      '<button type="button" class="xt-btn" data-back="' + t.id + '">Back to tasks</button></div></div>';
    var f = b.querySelector("[data-first]") || b.querySelector("button"); try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function giftArt() { return '<svg viewBox="0 0 80 70" width="92" height="80"><rect x="12" y="28" width="56" height="38" rx="4" fill="#B8293B" stroke="#5C0A16" stroke-width="1.5"/><rect x="8" y="20" width="64" height="12" rx="3" fill="#C42638" stroke="#5C0A16" stroke-width="1.5"/><rect x="36" y="20" width="8" height="46" fill="#E4C57A"/><path d="M40 20C30 6 18 10 24 18c3 4 11 3 16 2zM40 20C50 6 62 10 56 18c-3 4-11 3-16 2z" fill="#F0CC7A" stroke="#9c7426" stroke-width="1.2"/></svg>'; }
  function play(id) {
    var t = findTask(id); if (!t) return;
    var f = GAMES[t.play]; if (f) f(t, content(t.id, t.play));
  }
  function fb(ok, html) { return '<p class="xt-fb ' + (ok ? "ok" : "no") + '" role="status">' + (ok ? ic("check", 16) : "") + html + "</p>"; }
  function img(id, cls) { return '<img class="' + (cls || "xt-ph") + '" src="' + photo(id) + '" alt="" decoding="async" draggable="false">'; }

  var GAMES = {
    /* Who's in the photo? - 3 right answers; a wrong one shows the right name and moves on to the next photo */
    snakeid: function (t, c) {
      var i = 0, right = progress(t.id, "snakeid");
      function round() {
        if (right >= t.goal) return done(t, "Sharp eyes!");
        var R = c.rounds[i % c.rounds.length], s = sn(R.id);
        setView(t, '<p class="xt-q">Photo ' + (i + 1) + " &middot; " + right + " of " + t.goal + " right so far</p>" +
          '<div class="xt-phwrap">' + img(R.id) + '</div><p class="xt-ask">Which snake is this?</p><div class="xt-opts">' +
          R.opts.map(function (o, k) { return '<button type="button" class="xt-opt" data-o="' + o + '"' + (k ? "" : " data-first") + ">" + esc(sn(o)[1]) + "</button>"; }).join("") + '</div><div class="xt-after"></div>',
          { click: function (e) {
            var b = e.target.closest("[data-o]"); if (!b || VIEW.lock) return; VIEW.lock = 1;
            var ok = b.getAttribute("data-o") === R.id;
            [].forEach.call(bodyEl().querySelectorAll("[data-o]"), function (x) { x.disabled = true; if (x.getAttribute("data-o") === R.id) x.classList.add("is-right"); else if (x === b) x.classList.add("is-wrong"); });
            if (ok) { right++; mark(key(t.id), right); }
            bodyEl().querySelector(".xt-after").innerHTML = fb(ok, ok ? "Yes - a <b>" + esc(s[1]) + "</b> (" + esc(s[3]) + ", " + esc(s[2]) + ")." : "This one is a <b>" + esc(s[1]) + "</b> - from " + esc(s[2]) + ".") +
              '<button type="button" class="xt-btn pri" data-next data-first>' + (right >= t.goal ? "Finish" : "Next photo") + "</button>";
            try { bodyEl().querySelector("[data-next]").focus({ preventScroll: true }); } catch (x) {}
            bodyEl().querySelector("[data-next]").onclick = function () { i++; round(); };
          } });
      }
      round();
    },
    /* Mystery species - one clue at a time, then pick the photo; a wrong photo is just greyed out */
    mystery: function (t, c) {
      var shown = 1;
      function draw(msg) {
        var s = sn(c.id);
        setView(t, '<ol class="xt-clues">' + c.clues.slice(0, shown).map(function (q, k) { return '<li><span class="xt-cn">Clue ' + (k + 1) + "</span>" + esc(q) + "</li>"; }).join("") + "</ol>" +
          (shown < c.clues.length ? '<button type="button" class="xt-btn xt-more" data-clue>Show clue ' + (shown + 1) + " of " + c.clues.length + "</button>" : "") +
          '<p class="xt-ask">Which snake am I?</p><div class="xt-pgrid">' + c.opts.map(function (o) {
            return '<button type="button" class="xt-pick" data-o="' + o + '"' + (VIEW && VIEW.no && VIEW.no.indexOf(o) >= 0 ? " disabled" : "") + '>' + img(o) + "<span>" + esc(sn(o)[1]) + "</span></button>";
          }).join("") + "</div>" + (msg || ""), { no: (VIEW && VIEW.no) || [], click: function (e) {
            if (e.target.closest("[data-clue]")) { shown = Math.min(c.clues.length, shown + 1); var keep = VIEW.no; draw(); VIEW.no = keep; return; }
            var b = e.target.closest("[data-o]"); if (!b) return;
            var o = b.getAttribute("data-o");
            if (o === c.id) { mark(key(t.id), 1); done(t, "It's the " + esc(s[1]) + "!"); return; }
            VIEW.no.push(o); var keep2 = VIEW.no; if (shown < c.clues.length) shown++; draw(fb(false, "Not the " + esc(sn(o)[1]) + " - here's another clue.")); VIEW.no = keep2;
          } });
      }
      VIEW = null; draw();
    },
    /* Wildlife quiz - 3 questions; every answer is explained; finishing all three finishes the task */
    quiz: function (t, c) {
      var i = Math.min(progress(t.id, "quiz"), c.qs.length), score = 0;
      function q() {
        if (i >= c.qs.length) return done(t, score === c.qs.length ? "3 out of 3!" : "Quiz finished!");
        var Q = c.qs[i];
        setView(t, '<p class="xt-q">Question ' + (i + 1) + " of " + c.qs.length + '</p><p class="xt-ask xt-ask-big">' + esc(Q.q) + '</p><div class="xt-opts xt-opts-col">' +
          Q.a.map(function (a, k) { return '<button type="button" class="xt-opt" data-k="' + k + '"' + (k ? "" : " data-first") + ">" + esc(a) + "</button>"; }).join("") + '</div><div class="xt-after"></div>',
          { click: function (e) {
            var b = e.target.closest("[data-k]"); if (!b || VIEW.lock) return; VIEW.lock = 1;
            var ok = +b.getAttribute("data-k") === Q.c; if (ok) score++;
            [].forEach.call(bodyEl().querySelectorAll("[data-k]"), function (x) { x.disabled = true; if (+x.getAttribute("data-k") === Q.c) x.classList.add("is-right"); else if (x === b) x.classList.add("is-wrong"); });
            i++; mark(key(t.id), i);
            bodyEl().querySelector(".xt-after").innerHTML = fb(ok, (ok ? "Right! " : "Not quite. ") + esc(Q.why)) + '<button type="button" class="xt-btn pri" data-next>' + (i >= c.qs.length ? "Finish" : "Next question") + "</button>";
            var n = bodyEl().querySelector("[data-next]"); n.onclick = q; try { n.focus({ preventScroll: true }); } catch (x) {}
          } });
      }
      q();
    },
    /* Habitat explorer - pick a home for each snake; a wrong pick gives a hint and can be tried again */
    habitat: function (t, c) {
      var placed = {}; c.snakes.forEach(function (id, k) { if (k < progress(t.id, "habitat")) placed[id] = 1; });
      function draw(msg) {
        var n = Object.keys(placed).length; if (n >= c.snakes.length) return done(t, "Every snake is home!");
        setView(t, '<p class="xt-q">' + n + " of " + c.snakes.length + ' placed</p><ul class="xt-hab">' + c.snakes.map(function (id, k) {
          var s = sn(id), ok = placed[id];
          return '<li class="' + (ok ? "is-home" : "") + '">' + img(id, "xt-hph") + '<div><b>' + esc(s[1]) + "</b><small>" + esc(s[2]) + "</small>" +
            (ok ? '<span class="xt-home">' + ic("check", 14) + esc(HAB[s[4]]) + "</span>" :
            '<div class="xt-habopts" role="group" aria-label="Where does the ' + esc(s[1]) + ' live?">' + c.habs.map(function (h, j) { return '<button type="button" class="xt-chip" data-s="' + id + '" data-h="' + h + '"' + (!k && !j ? " data-first" : "") + ">" + esc(HAB[h]) + "</button>"; }).join("") + "</div>") +
            "</div></li>";
        }).join("") + "</ul>" + (msg || ""), { click: function (e) {
          var b = e.target.closest("[data-h]"); if (!b) return;
          var id = b.getAttribute("data-s"), h = b.getAttribute("data-h"), s = sn(id);
          if (s[4] === h) { placed[id] = 1; var k = 0; c.snakes.forEach(function (x, j) { if (placed[x] && j === k) k++; }); mark(key(t.id), Object.keys(placed).length); draw(fb(true, "Yes - the " + esc(s[1]) + " lives in " + esc(HABTIP[h]) + ".")); }
          else draw(fb(false, "Not there. Hint: the " + esc(s[1]) + " likes " + esc(HABTIP[s[4]]) + "."));
        } });
      }
      draw();
    },
    /* Photo safari - drag the frame (or use the arrow keys) onto the snake's head, then take the photo */
    photo: function (t, c) {
      var k = Math.min(progress(t.id, "photo"), c.shots.length);
      function shot(msg) {
        if (k >= c.shots.length) return done(t, "Great photos!");
        var id = c.shots[k], s = sn(id), pos = { x: s[5] > .5 ? .22 : .78, y: s[6] > .5 ? .25 : .72 };
        setView(t, '<p class="xt-q">Photo ' + (k + 1) + " of " + c.shots.length + " &middot; a " + esc(s[1]) + '</p>' +
          '<div class="xt-safari" tabindex="0" data-first aria-label="Photo of a ' + esc(s[1]) + '. Move the camera frame with the arrow keys or by dragging, then press Take photo.">' + img(id) +
          '<span class="xt-vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="xt-flash" aria-hidden="true"></span></div>' +
          '<p class="xt-muted">Drag the frame onto the snake\'s <b>head</b> (or use the arrow keys), then take the photo.</p>' +
          '<div class="xt-row"><button type="button" class="xt-btn pri" data-snap>' + ic("camera", 16) + "Take photo</button></div>" + (msg || ""), {
          key: function (e) {
            var m = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.04], ArrowDown: [0, .04] }[e.key];
            if (m && e.target.closest(".xt-safari")) { e.preventDefault(); pos.x = Math.max(0, Math.min(1, pos.x + m[0])); pos.y = Math.max(0, Math.min(1, pos.y + m[1])); place(); }
            if ((e.key === "Enter" || e.key === " ") && e.target.closest(".xt-safari")) { e.preventDefault(); snap(); }
          },
          click: function (e) { if (e.target.closest("[data-snap]")) snap(); }
        });
        var box = bodyEl().querySelector(".xt-safari"), vf = box.querySelector(".xt-vf"), im = box.querySelector("img");
        function place() { vf.style.left = (pos.x * 100) + "%"; vf.style.top = (pos.y * 100) + "%"; }
        place();
        var drag = null;
        box.addEventListener("pointerdown", function (e) { var r = box.getBoundingClientRect(); drag = 1; box.setPointerCapture(e.pointerId); pos.x = (e.clientX - r.left) / r.width; pos.y = (e.clientY - r.top) / r.height; place(); e.preventDefault(); });
        box.addEventListener("pointermove", function (e) { if (!drag) return; var r = box.getBoundingClientRect(); pos.x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); pos.y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); place(); });
        box.addEventListener("pointerup", function () { drag = null; });
        function snap() {
          var r = box.getBoundingClientRect(), dx = (pos.x - s[5]) * r.width, dy = (pos.y - s[6]) * r.height, half = Math.max(34, r.width * .11);
          var fl = box.querySelector(".xt-flash"); fl.classList.remove("on"); void fl.offsetWidth; if (!calm()) fl.classList.add("on");
          if (Math.abs(dx) <= half && Math.abs(dy) <= half) { k++; mark(key(t.id), k); setTimeout(function () { shot(fb(true, "Click! A sharp shot of the " + esc(s[1]) + "'s head.")); }, calm() ? 0 : 380); }
          else { var where = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "further left" : "further right") : (dy > 0 ? "higher up" : "lower down"); var a = bodyEl().querySelector(".xt-fbw"); if (!a) { a = D.createElement("div"); a.className = "xt-fbw"; bodyEl().appendChild(a); } a.innerHTML = fb(false, "Almost - the head is " + where + "."); }
        }
      }
      shot();
    },
    /* Cabin treasure hunt - the things are found in the Cabin itself; here: what to look for, and a button there */
    hunt: function (t, c) {
      setView(t, '<p class="xt-ask">Somewhere in your Christmas Cabin these are hidden. Find them and tap each one:</p><ul class="xt-finds">' + c.items.map(function (it) {
        var got = cnt("h:" + t.id + ":" + it.k) > 0;
        return '<li class="' + (got ? "is-got" : "") + '">' + itemSvg(it.k, 28) + "<span>" + esc(ITEMS[it.k][0]) + "</span><b>" + (got ? ic("check", 14) + "Found" : "Not yet") + "</b></li>";
      }).join("") + '</ul><p class="xt-muted">Tip: look around the whole room - near the window, the fire, the tree and the floor. Drag the room to see its edges.</p>' +
        '<div class="xt-row"><button type="button" class="xt-btn pri" data-go="cabin" data-first>' + ic("key", 16) + "Go to the Cabin</button></div>");
    },
    /* Hidden snake - it hides in the Advent Calendar (the panel draws it there while the task is open) */
    hidden: function (t) {
      setView(t, '<div class="xt-hidden-art" aria-hidden="true">' + SNAKE_HAT + '</div><p class="xt-ask">A tiny snake in a Santa hat - just like this one - is hiding somewhere in the Advent Calendar. Open the calendar, look closely between the doors and tap it when you spot it.</p>' +
        '<div class="xt-row"><button type="button" class="xt-btn pri" data-go="advent" data-first>Open the Advent Calendar</button></div>');
    }
  };

  /* ================= the Cabin treasure hunt: the hidden things in the room ================= */
  function huntList() {
    var out = [], S = st();
    all().forEach(function (t) {
      if (t.play !== "hunt" || S.done[t.id]) return;
      content(t.id, "hunt").items.forEach(function (it) { if (!cnt("h:" + t.id + ":" + it.k)) out.push({ id: t.id + ":" + it.k, task: t.id, name: ITEMS[it.k][0], x: it.x, y: it.y, svg: itemSvg(it.k, 24) }); });
    });
    // two hunts never hide two things on the same spot: the later one moves a little
    var seen = {}; out.forEach(function (o) { var k = o.x + "," + o.y; while (seen[k]) { o.x += 26; o.y -= 8; k = o.x + "," + o.y; } seen[k] = 1; });
    return out;
  }
  function found(id) {
    var parts = String(id || "").split(":"), item = parts.pop(), tid = parts.join(":"), t = findTask(tid);
    if (!t || t.play !== "hunt" || !ITEMS[item] || content(tid, "hunt").items.every(function (x) { return x.k !== item; })) return false;
    var first = mark("h:" + tid + ":" + item, 1);
    if (first) {
      var left = TYPES.hunt.goal - progress(tid, "hunt");
      // said right there, in the Cabin (where the person is looking) - never elsewhere
      if (XM.toast) XM.toast('<span aria-hidden="true">' + itemSvg(item, 22) + "</span><span>You found <b>" + esc(ITEMS[item][0]) + "</b>! " + (left > 0 ? left + " more to find." : "That's all of them - your present is ready to open.") + "</span>", left > 0 ? "" : "Open present", left > 0 ? null : function () { present(tid); }, 6000);
      if (C() && C().evaluate) try { C().evaluate(true); } catch (e) {}
    }
    huntPaint(); repaint();
    return first;
  }
  var lastHunt = "";
  function huntPaint() {
    var list = huntList(), k = JSON.stringify(list.map(function (o) { return o.id; }));
    if (typeof window.SL_XMAS_CABIN_HUNT === "function") { if (k !== lastHunt) { lastHunt = k; try { window.SL_XMAS_CABIN_HUNT(list); } catch (e) {} } return; }
    var cam = D.querySelector("#xm-cabin .xc-cam"); if (!cam) return;
    var lay = cam.querySelector(".xt-hunt");
    if (!lay) { lay = D.createElement("div"); lay.className = "xt-hunt"; cam.appendChild(lay); lastHunt = ""; }
    if (k === lastHunt && lay.childNodes.length === list.length) return; lastHunt = k;
    lay.innerHTML = list.map(function (o) { return '<button type="button" class="xt-hid" data-hid="' + esc(o.id) + '" style="left:' + (o.x / 10) + "%;top:" + (o.y / 6) + '%" aria-label="Something hidden: ' + esc(o.name) + '">' + o.svg + "</button>"; }).join("");
  }
  D.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".xt-hid[data-hid]"); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    b.classList.add("is-found"); var id = b.getAttribute("data-hid");
    setTimeout(function () { found(id); }, calm() ? 0 : 420);
  }, true);
  // a tap on a hidden thing must not start the room's drag-to-look-around
  D.addEventListener("pointerdown", function (e) { if (e.target.closest && e.target.closest(".xt-hid")) e.stopPropagation(); }, true);

  /* ================= the hidden snake in the Advent Calendar ================= */
  function hiddenTask() { var S = st(); return all().filter(function (t) { return t.play === "hidden" && !S.done[t.id]; })[0] || null; }
  function hidePaint() {
    var cal = D.querySelector("#sl-ev-adv .sl-ev-cal"); if (!cal) return;
    var t = hiddenTask(), old = cal.querySelector(".xt-hs");
    if (!t) { if (old) old.remove(); return; }
    if (old && old.getAttribute("data-t") === t.id) return;
    if (old) old.remove();
    var at = content(t.id, "hidden").at, b = D.createElement("button");
    b.type = "button"; b.className = "xt-hs"; b.setAttribute("data-t", t.id); b.setAttribute("aria-label", "A tiny snake in a Santa hat is hiding here");
    b.style.left = (at[0] * 100) + "%"; b.style.top = (at[1] * 100) + "%"; b.innerHTML = SNAKE_HAT;
    cal.appendChild(b);
  }
  D.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".xt-hs"); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    var id = b.getAttribute("data-t"); b.classList.add("is-found");
    if (mark(key(id), 1)) { if (C() && C().evaluate) try { C().evaluate(true); } catch (x) {} var EV = EVs(); if (EV && EV.toast) EV.toast(ic("snake", 16) + " <b>You found the hidden snake!</b> Its present is ready to open in your Christmas Tasks.", 5200); }
    setTimeout(function () { if (b.isConnected) b.remove(); hidePaint(); }, calm() ? 0 : 600);
  }, true);

  /* ================= entry points: a Tasks button where people look for it (with a small count) ================= */
  // the account page: under the account list, one quiet row "Christmas tasks" with its count
  function acctEntry() {
    var card = D.querySelector("#signin-page .signin-card"); if (!card) return;
    var b = card.querySelector(".xt-acct"), sm = summary();
    if (!b) { b = D.createElement("button"); b.type = "button"; b.className = "xt-acct"; b.addEventListener("click", function () { var pg = D.getElementById("signin-page"), bk = pg && pg.querySelector(".signin-back, #signin-back"); if (bk) bk.click(); setTimeout(function () { open(); }, 120); }); card.appendChild(b); }
    var h = ic("gift", 18) + "<span><b>Christmas tasks</b><small>" + (sm.ready ? sm.ready + " present" + (sm.ready > 1 ? "s" : "") + " to open" : sm.games ? sm.games + " game" + (sm.games > 1 ? "s" : "") + " to play" : "All done for now") + "</small></span>" + (sm.ready + sm.games ? '<i class="xt-count">' + (sm.ready + sm.games) + "</i>" : "");
    // (lang-fix-p23b: compared with what was written - after Google Translate had translated the row, innerHTML never matched, so it was
    // written again in English every 1.2 s, and each rewrite restarted Google's whole-page pass)
    if (b._slH !== h) { b._slH = h; b.innerHTML = h; }
  }
  var API = window.SL_XMAS_TASKS = {
    open: open, summary: summary, hunt: huntList, found: found, refresh: function () { repaint(); huntPaint(); hidePaint(); acctEntry(); },
    starters: starters, door: door, types: TYPES, content: content, isOpen: function () { return !!(P && P.isConnected); }
  };
  setInterval(function () { if (D.hidden) return; huntPaint(); hidePaint(); acctEntry(); if (P && P.isConnected && !VIEW) { var k = JSON.stringify(summary()); if (k !== API._k) { API._k = k; repaint(); } } }, 1200);
  new MutationObserver(function () { hidePaint(); }).observe(D.body || D.documentElement, { childList: true });
})();
