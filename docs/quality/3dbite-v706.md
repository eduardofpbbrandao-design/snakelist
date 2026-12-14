# 3D teeth, fangs and bite (v7.06 helper "3d-bite")

Status: **TESTED - NOT DEPLOYED** (worktree branch, not merged, not live, no version bump).

Eduardo's request (14 Dec 2026): "every snake must have the correct teeth and fang anatomy ... DO NOT GIVE EVERY
SNAKE THE SAME FANGS OR TEETH. DO NOT GIVE PYTHONS VIPER FANGS. DO NOT GIVE REAR-FANGED SPECIES FRONT FANGS ...
Do not use the same mouth model or biting animation for every snake ... These differences must actually be visible
in the 3D models and See Bite animations."

## What changed

| Before (v7.05) | After |
|---|---|
| One mouth for everyone: the same rows of identical small teeth on both jaws; front fangs added from a yes/no "venomous" flag; a rear-fang flag that added one pair of fangs; blind snakes had no mouth at all | 19 dentition forms (below), chosen per species from `data/dentition.json` (species, then genus, then family rule) with the level and sources stored |
| "Open mouth" only | New **See bite** button: 8 different bites (viper, stiletto snake, elapid, rear-fanged, python/boa, colubrid, egg-eater, blind snake), back to rest, then a still **dental view** with **Show teeth**, **Show fangs** (only where there are fangs), **Labels**, **Play bite again**, a short explanation, how sure we are, and a **Danger to humans** link to the species page `#danger`. "Open mouth" still works as before |
| Fangs never moved | Viper and stiletto snake fangs rotate on the maxilla: folded back along the roof of the mouth when shut, erect when it opens; 2 replacement fangs behind each; a fang sheath that bunches up as the fang erects |
| Palate shown as a dark cavity with teeth on it | Two inner rows on each side of the roof (palatine at the front, pterygoid behind), a dentary row on each lower jaw, glottis, tongue sheath, quadrate (jaw joint) labelled |

## The dentition forms

Data: `data/dentition.json` (types, forms, 23 references, 30 family rules, 44 genus rules, 17 species rules).
`tools/auto_models.py` (block `v7.06 BITE`) writes `"dent": "form|level"` into every living model in
`species/3d/models.json` (4,104 snakes: 17 named at species level, 491 at genus level, 3,596 at family level; the
169 fossils have none and keep the old mouth).

| Form | Count | Type | What you see in 3D | Bite animation | Main sources |
|---|---|---|---|---|---|
| viper | 405 | solenoglyphous | long hollow front fangs on a short maxilla, folded back when shut and erect when open (measured 60+ degrees of rotation), 2 replacement fangs each side, sheath, no other maxillary teeth, palatine + pterygoid + dentary rows | S-coil, strike with the fangs swinging forward, stab, let go at once (fangs fold back) | Jackson 2003; Kardong & Bels 1998; Young & Kardong 2007; Cundall 2002; Vonk et al. 2008 |
| atractaspis | 22 | solenoglyphous (special) | very long fangs, no other maxillary teeth; one fang swings out sideways and back from the side of the nearly shut mouth | the side stab: mouth almost shut, one fang swings out, the head sweeps back to stab | Deufel & Cundall 2003; Portillo et al. 2019 |
| elapid | 379 | proteroglyphous | short fixed hollow fangs at the front of the maxilla (they never rotate), a few small maxillary teeth behind | rise, bite with a smaller gape than a viper, hold on and chew | Jackson 2003; Bogert 1943; Fry et al. 2008 |
| elapid-spit | 14 | proteroglyphous | as elapid, but the venom opening near the fang tip is small, round and faces forward | as elapid | Young et al. 2004; Wuster & Thorpe 1992 |
| elapid-tiny | 5 | proteroglyphous | fangs reduced to under half size (egg-eating sea snakes) | as elapid | Li et al. 2005 |
| rear-grooved | 480 | opisthoglyphous | small solid teeth along the maxilla, then enlarged grooved fangs at the back, behind the eye; no front fangs | grab with a wide gape, then work the jaws along to bring the rear fangs in | Jackson 2003; Weinstein et al. 2011; Vonk et al. 2008 |
| rear-grooved-eye | 5 | opisthoglyphous | as rear-grooved but the fangs sit under the eye (boomslang, twig snakes): measured 0.34 head lengths from the snout in the boomslang | as rear-grooved | Jackson 2003; Weinstein et al. 2011 |
| rear-plain | 49 | opisthoglyphous (ungrooved) | enlarged rear teeth with no groove (hognose snakes, Rhabdophis) | as rear-grooved | Weinstein et al. 2011 |
| python | 40 | aglyphous | many long, backward-curved teeth on every row, and teeth on the premaxilla (the bone at the snout tip) | strike with a very wide gape, backward-curved teeth hold on | Frazzetta 1966; Kluge 1993 |
| python-long | 2 | aglyphous | as python, front teeth up to 2.3 times longer (green tree pythons, which catch birds) | as python | Frazzetta 1966 |
| boa | 99 | aglyphous | as python but **no** premaxillary teeth | as python | Frazzetta 1966; Cundall & Greene 2000 |
| boa-long | 9 | aglyphous | as boa, long front teeth (tree boas, Corallus) | as python | Cundall & Greene 2000 |
| colubrid | 1,971 | aglyphous | small solid teeth on all rows, no fangs | quick bite and hold | Jackson 2003; Cundall & Greene 2000 |
| basal | 86 | aglyphous | few, small teeth; small gape (pipe snakes, shield-tails) | the colubrid bite, with a smaller gape | Cundall & Greene 2000 |
| pareid | 42 | aglyphous, asymmetric | more teeth on the right lower jaw (22) than the left (13), for pulling snails out of right-handed shells | the colubrid bite (the asymmetry is in the teeth, not the movement) | Hoso et al. 2007 |
| egg | 18 | almost toothless | only a few tiny teeth (Dasypeltis) | no strike: a very wide gape, as for taking a whole egg | Gans 1952 |
| typhlopid | 311 | special | teeth on the upper jaw only, small mouth under the snout | no strike: quick small openings, as when raking in larvae | Kley 2001 |
| leptotyphlopid | 145 | special | teeth on the lower jaw only | as typhlopid | Kley & Brainerd 1999; Kley 2001 |
| anomalepidid | 22 | special | few teeth on both jaws (approximate) | as blind snakes | Kley 2001 |

The 13 specified checks (Crotalus atrox, Bitis gabonica, Naja naja, Ophiophagus hannah, Dendroaspis polylepis,
Dispholidus typus, Python bivittatus, Morelia viridis, Boa constrictor, Pantherophis guttatus, Hydrophis platurus,
Indotyphlops braminus, Atractaspis bibronii, Uropeltis macrolepis, Dasypeltis scabra), plus Naja nigricollis and
Boiga irregularis, are in the evidence sheets.

## How sure is each snake?

The dental view says which level the form comes from:
- "Named for this species in the cited literature." (17 species)
- "Typical of its genus (cited literature)." (491)
- "Typical of its family - not checked for this species one by one." (3,596)

So a family-level snake shows its family's usual teeth, not a checked description of that species.

## Evidence

`docs/evidence/3dbite-v706/` (JPEG, each under 400 KB):
- `cmp-<species>.jpg`: one sheet per species. Columns: BEFORE (what a visitor saw after "Open mouth" in v7.05, plus close-ups), AFTER (the See bite dental view with the panel and labels, plus the same close-ups) and a REFERENCE column.
- `strip-<species>.jpg`: the bite animation frames.
- `phone-390.jpg` (rattlesnake), `phone-320.jpg` (boomslang, labels off in a short view), `phone-390-dark.jpg` (Indian cobra, dark mode), `phone-tablet.jpg` (Burmese python, 820 px).
- A 27-second MP4 of four bites (rattlesnake, Indian cobra, boomslang, Burmese python) was made for review outside the repo (videos are never committed). In the python clip the head rises out of the frame in the last second (the camera is fixed).

The reference column is a **schematic diagram drawn by SnakeList from the cited sources** (labelled "Schematic, not
to scale"). Licensed skull photos were not obtained: Wikimedia Commons refused automated downloads (rate limit).

## Performance

Measured in Chromium with software WebGL, quality "medium", 1100x800 window, scene on. "Rest" is the default view
(mouth shut); "open" is v7.05's Open mouth fully open versus v7.06's See bite dental view, both with the camera at the
head. Draw calls / triangles:

| Species | Rest before | Rest after | Open before | Open after |
|---|---|---|---|---|
| Crotalus atrox | 36 / 172,278 | 36 / 172,278 | 51 / 188,870 | 50 / 186,620 |
| Naja naja | 35 / 309,134 | 35 / 309,134 | 50 / 326,210 | 53 / 326,280 |
| Dispholidus typus | 41 / 414,258 | 41 / 414,258 | 55 / 433,890 | 62 / 434,944 |
| Python bivittatus | 34 / 277,168 | 34 / 277,168 | 50 / 300,504 | 52 / 301,030 |
| Indotyphlops braminus | 45 / 196,144 | 45 / 196,144 | 44 / 198,676 (no mouth) | 54 / 211,170 |
| Atractaspis bibronii | 52 / 310,710 | 52 / 310,710 | 62 / 329,506 | 72 / 327,880 |

The rest view is unchanged for all 17 species checked (the mouth is hidden while shut). With the mouth open, at most
+10 draw calls and +15,000 triangles (the blind snake, which had no mouth before). The open-mouth poses differ (the
dental view raises the head), so the open numbers are a guide, not an exact like-for-like.
`species/3d/models.json`: 1,150,319 -> 1,232,875 bytes (gzip 196,437 -> 201,457, +5 KB).

## Tests

All run one at a time against this worktree (local server, Chromium, software WebGL), 14 Dec 2026:

| Test | Result |
|---|---|
| `tests/viewer3d-bite-v706.mjs` (new; part A offline data checks + part B 12 snakes in the browser) | 48 passed, 0 failed |
| `tests/viewer3d.js` | 46 passed, 1 failed: "one-finger touch orbits" (the known failure that was already there before this work) |
| `tests/viewer3d-realism.js` | 46 passed |
| `tests/viewer3d-v705-snakes.mjs` | all passed |
| `tests/viewer3d-stages.js` | 13 passed |
| `tests/viewer3d-morph.mjs` | all passed |

What part B checks, per snake, in the real viewer: vipers' fangs turn more than 60 degrees (measured 73) between shut and
open, with 2 replacement fangs each side and no other maxillary teeth; elapid fangs turn 0 degrees and sit at the front
(in front of the eye), with 4 small maxillary teeth behind; no fang meshes at all in the python, boa and corn snake;
premaxillary teeth in the python, not the boa; the boomslang's grooved fangs sit at the eye (0.34 head lengths from the
snout, eye at 0.30) with no front fangs; the Atractaspis fang swings out 84 degrees sideways; the blind snake has 0
lower-jaw teeth; the egg-eater 3 maxillary teeth; 8 different animations among the 12; labels include the quadrate;
"Show teeth" hides the teeth; "Show fangs" appears only where there are fangs; the Danger link ends in `#danger`;
closing works; no page errors. (The fang and eye positions are read from the dentition builder, which places the
meshes from them; they are not measured from the rendered picture.)

Phones: at 390 px the panel is 126 px tall with "About these teeth" folded; at most 4 labels are shown (fangs first)
so they do not cover the mouth; in a very short view (under 400 px tall, e.g. 320 x 640) labels start off and the
Labels toggle turns them on. Toggles are 36 px tall, selected = #2c7a57, no tick marks, no horizontal page scroll.

## Honest limits

- Teeth counts and lengths are schematic: they follow each group's published pattern (where fangs are, whether
  they rotate, which rows exist), not counts from skulls of each species.
- 3,596 snakes use their family's pattern; individual exceptions inside a family (for example colubrids with
  enlarged rear teeth that are not in the genus list) may be shown as plain colubrids.
- Uropeltid, anomalepidid and other "basal" mouths are approximations: the sources describe them in less detail.
- The black mamba (Dendroaspis) is shown like other elapids with small teeth behind the fang; whether it has
  them was not checked in a primary source.
- In blind snakes both jaws still open a little; in real typhlopids the lower jaw moves much less than shown.
- The bites are illustrations, not slowed-down film: timings are shortened so a child can follow them.
- Everything was checked with software WebGL (SwiftShader) in Chromium, not on a real phone GPU.
- Not yet seen by Eduardo; not deployed.
