#!/usr/bin/env python3
"""range-p26 (26 Dec 2026, D26-STATE-DATA): audit the states / provinces SnakeList shows for each species against the
published distribution, and fix what the sources clearly agree on.

Eduardo: "Data for states or whatever of species aRe wrong like mainland tiger snake and lots of mors".

WHAT THE APP SHOWS
  Each species card in snakelist-synced.html carries its first-level places: data-states (US state codes, "TX|OK") and
  data-provinces ("AU:Victoria|BR:Bahia", the map's own shape names, data/geo.js wp / cp). The map's "See states", the
  region panel's per-state species lists and the species pages all read these two attributes.

SOURCES (nothing is guessed, nothing is invented)
  RDB   The Reptile Database species accounts, Distribution row (data/rdb-distribution.json, fetched by
        tools/rdb_distribution_fetch.py): which states/provinces of each country it names for the species.
  GARD  GARD 1.7 expert range maps (Roll et al. 2017; Caetano et al. 2022; CC0), data/ranges/<id>.json with "s": "g"
        (tools/build_ranges.py): how much of each state the expert range covers.

HOW THE RDB TEXT IS READ
  - the "Type locality ..." part of a line is dropped (a type locality is one place, not the range);
  - a piece that says "introduced", "extinct", "extirpated", "historic", "erroneous", "in error", "doubtful", "?",
    "possibly", "probably", "not", "absent"... is read as NOT a native-presence statement (it still counts as "named",
    so it never causes a removal);
  - the text is split into country segments (a country name starts a segment that runs to the next country name);
    state names are looked for in their own country's segment, plus in lines that name no country at all (subspecies
    lines such as "occidentalis: SW Western Australia");
  - a country's list is "closed" when the country name is followed by a bracketed list of places that does not say
    "incl.", "e.g.", "throughout", "most of", "widespread", "etc." - only then can a state be missing from it on purpose.

WHAT IS CHANGED (--apply), per species and country
  add     a state the RDB names for the species (native, certain) that the card lacks - only when the GARD range also
          reaches that state (at least 0.5% of it or 100 km2), or the species has no GARD range at all (then the RDB
          text alone, the reference for presence). A named state the GARD range does not touch is reported, not added.
          (A place under 2,500 km2 - the ACT, Puducherry's enclaves, small islands - is judged by the RDB text alone: the
          map's coarse outlines of such places can lie partly off the coast, so the range map cannot be laid over them.)
  remove  (never for sea snakes or snakes the RDB places on coasts / in mangroves / at sea, whose land range map says nothing
          about coastal states)
          a state on the card that a CLOSED RDB list does not name anywhere AND the GARD range does not reach (under
          0.5% of the state and under 100 km2): both sources agree it is not there (such states come from stray or
          mislabelled sighting records). A state the GARD range does reach is kept and reported.
  The decisions are written to data/state-corrections.json (merged with earlier runs, so the file stays the record of
  every change) and applied to the cards' data-states / data-provinces. Running it again changes nothing.

ALSO WRITTEN
  data/state-range-share.json  for every species with a GARD range and states: how much of each of its states the
                               expert range covers (percent). The map's "See states" for one species reads it to say
                               "most of it" / "parts of it" / "a small part".
  docs/quality/range-p26-audit.json  the full audit (before/after counts, every remaining mismatch).

Run from the repo root:  python3 tools/state_range_audit.py [--apply] [--share] [--species id ...]
Needs: shapely, pycountry
"""
import json, os, re, sys, unicodedata, collections, datetime, math

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, os.path.join(ROOT, "tools"))
import shapely
from shapely.geometry import Polygon
import pycountry

APP = "snakelist-synced.html"
CORR = "data/state-corrections.json"
SHARE = "data/state-range-share.json"
AUDIT = "docs/quality/range-p26-audit.json"
MIN_PCT, MIN_KM2 = 0.5, 100.0          # "the GARD range reaches the state"
SMALL_KM2 = 2500.0                     # a state this small (Puducherry's enclaves, the ACT, islands) is not judged by the range map:
                                       # the map's coarse outlines of such places can sit partly off the coast (Puducherry's do)


def fold(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


# ------------------------------------------------------------------ the map's shapes
def _geom(rings):
    polys = []
    for r in rings:
        if len(r) >= 3:
            p = Polygon(r)
            if not p.is_valid: p = shapely.make_valid(p)
            polys.append(p)
    if not polys: return None
    g = polys[0]
    for p in polys[1:]:
        try: g = g.symmetric_difference(p)  # even-odd: a ring inside another is a hole
        except Exception: g = shapely.make_valid(g).symmetric_difference(shapely.make_valid(p))
    return g


def load_geo():
    from fix_state_borders import load
    _, G = load()
    shapes = {}  # cc -> [(key, display name, geometry)]  key = what the card uses ("TX" / "Victoria")
    for e in G["us"]:
        shapes.setdefault("us", []).append((e["code"], e["name"], _geom(e["rings"])))
    for cc, lst in G["cp"].items():
        shapes[cc] = [(e["name"], e["name"], _geom(e["rings"])) for e in lst]
    for cc, v in G["wp"].items():
        if cc in shapes or not (isinstance(v, list) and len(v) == 2): continue
        k, items = v
        out = []
        for name, rings in items:
            rr = []
            for f in rings:
                x = y = 0; pts = []
                for i in range(0, len(f) - 1, 2):
                    x += f[i]; y += f[i + 1]; pts.append((x / k, y / k))
                rr.append(pts)
            out.append((name, name, _geom(rr)))
        shapes[cc] = out
    return shapes


# ------------------------------------------------------------------ the cards
CARD_RE = re.compile(r'<div class="card" data-id="([^"]+)"([^>]*)>')


def read_cards(s):
    out = {}
    for m in CARD_RE.finditer(s):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(2)))
        out[m.group(1)] = {
            "name": a.get("name", ""), "type": a.get("type", ""),
            "countries": [x for x in a.get("countries", "").split("|") if x],
            "states": [x for x in a.get("states", "").split("|") if x],
            "provinces": [x for x in a.get("provinces", "").split("|") if x]}
    return out


def card_places(c):
    """cc -> [keys] (US: state codes; elsewhere shape names)"""
    out = collections.OrderedDict()
    if c["states"]: out["us"] = list(c["states"])
    for p in c["provinces"]:
        cc, n = p.split(":", 1)
        out.setdefault(cc.lower(), []).append(n)
    return out


# ------------------------------------------------------------------ country names in the RDB text
EXTRA_COUNTRY = {
    "us": ["USA", "U.S.A.", "United States", "United States of America"], "gb": ["UK", "Great Britain", "England"],
    "za": ["Republic of South Africa", "South Africa", "RSA"], "cd": ["Democratic Republic of Congo", "Democratic Republic of the Congo", "DRC", "Zaire"],
    "cg": ["Republic of the Congo", "Republic of Congo", "Congo"], "ci": ["Ivory Coast", "Cote d'Ivoire"], "mm": ["Myanmar", "Burma"],
    "ss": ["Republic of South Sudan", "South Sudan"], "la": ["Laos"], "vn": ["Vietnam", "Viet Nam"], "kr": ["South Korea", "Korea"],
    "kp": ["North Korea"], "ir": ["Iran"], "sy": ["Syria"], "ru": ["Russia", "Soviet Union"], "tz": ["Tanzania"], "bo": ["Bolivia"],
    "ve": ["Venezuela"], "tw": ["Taiwan"], "sz": ["Eswatini", "Swaziland"], "tl": ["East Timor", "Timor-Leste"], "cz": ["Czech Republic", "Czechia"],
    "mk": ["North Macedonia", "Macedonia"], "md": ["Moldova"], "ps": ["Palestine"], "va": ["Vatican"], "fm": ["Micronesia"],
    "cv": ["Cape Verde", "Cabo Verde"], "tr": ["Turkey", "Turkiye"], "bn": ["Brunei"], "pg": ["Papua New Guinea", "PNG"],
    "cn": ["China", "PR China", "P.R. China"], "gf": ["French Guiana"], "mx": ["Mexico"], "br": ["Brazil", "Brasil"],
    "my": ["Malaysia", "West Malaysia", "East Malaysia", "Peninsular Malaysia"],
}
# not countries, but places that end a country's part of the text (islands shared by countries, seas, lakes)
NON_COUNTRY = ["New Guinea", "Borneo", "Hispaniola", "Indian Ocean", "Pacific Ocean", "Atlantic Ocean", "South Chinese Sea",
               "South China Sea", "Caribbean", "Lesser Antilles", "Greater Antilles", "West Indies", "Arabia", "Sahara", "Sinai",
               "Bass Strait", "Torres Strait", "Lake Victoria", "Lake Tanganyika", "Lake Malawi", "Amazon"]


def country_names():
    names = collections.defaultdict(set)
    for c in pycountry.countries:
        cc = c.alpha_2.lower()
        for n in [c.name, getattr(c, "common_name", None), getattr(c, "official_name", None)]:
            if n: names[cc].add(n.split(",")[0])
    for cc, l in EXTRA_COUNTRY.items(): names[cc].update(l)
    return names


# ------------------------------------------------------------------ reading one RDB text
NOT_NATIVE = re.compile(r"introduc|extinct|extirpat|historic|erroneous|in error|doubtful|\?|possibl|probabl|"
                        r"\bnot\b|absent|questionable|unconfirmed|confirmation|uncertain|\bexpected\b|\bmay occur|"
                        r"\bshould be\b|unverified|\bescape|captiv|\bpet\b|\bfossil|\bformerly\b|\bseen as\b", re.I)
OPEN_LIST = re.compile(r"incl\b|including|e\.\s?g\.|throughout|most of|widespread|etc\b|and other|all states|whole country|"
                       r"many|several|various|\bparts? of\b|entire|probably|possibly|\?|\b(north|south|east|west)(ward)? (to|of)\b|\bfrom\b|\bvicinity\b", re.I)
GENERIC = re.compile(r"\b(district|province|state|region|regional|county|department|departamento|governorate|prefecture|"
                     r"oblast|krai|republic|of|the|emirate|autonomous|community|municipality|division|parish|canton|"
                     r"voivodeship|federal|special|administrative|metropolitan|zone|islands?|archipelago)\b")
WEAK_CORE = {"northern", "southern", "eastern", "western", "central", "north", "south", "east", "west", "capital", "coast",
             "island", "islands", "new", "san", "santa", "rio", "mountain", "upper", "lower", "greater", "lake", "river",
             "national", "territory", "distrito", "far"}
# names RDB writes differently from the map (each one a plain spelling or abbreviation of the same place)
ALIAS = {
    ("au", "Australian Capital Territory"): ["ACT", "A.C.T."], ("au", "New South Wales"): ["NSW", "N.S.W."],
    ("au", "Queensland"): ["Qld"],
    ("mx", "Ciudad de México"): ["Distrito Federal", "Mexico City", "Ciudad de Mexico", "Mexico D.F.", "D.F."],
    ("mx", "México"): ["Estado de Mexico", "Mexico State", "State of Mexico", "Edo. Mexico", "Edo. de Mexico"],
    ("br", "Distrito Federal"): ["Brasilia", "Brasília"],
    ("in", "Uttarakhand"): ["Uttaranchal"], ("in", "Odisha"): ["Orissa"], ("in", "Puducherry"): ["Pondicherry"],
    ("in", "Jammu and Kashmir"): ["Jammu & Kashmir", "Kashmir"], ("in", "Andaman and Nicobar Islands"): ["Andaman", "Andamans", "Nicobar", "Nicobars"],
    ("cn", "Xizang"): ["Tibet"], ("cn", "Nei Mongol"): ["Inner Mongolia"], ("cn", "Sichuan"): ["Szechwan", "Szechuan"],
    ("us", "DC"): ["District of Columbia"],
}
# map names that are also ordinary words or other places: only matched when written with a capital letter, in full
CAPITAL_ONLY = True


def subdiv_patterns(cc, shapes, cnames):
    """[(key, display, regex over the folded text, [raw forms])] for one country's places"""
    cn = {fold(n) for n in cnames.get(cc, ())}
    out = []
    for key, disp, _ in shapes.get(cc, []):
        forms = set()
        full = fold(disp)
        if full and full not in cn: forms.add(full)
        core = re.sub(r"\s+", " ", GENERIC.sub(" ", full)).strip()
        if core and core != full and len(core) >= 4 and core not in WEAK_CORE and core not in cn: forms.add(core)
        raw = []
        for a in ALIAS.get((cc, disp), []) + ALIAS.get((cc, key), []):
            if a.replace(".", "").isupper(): raw.append(a)
            else: forms.add(fold(a))
        forms = {f for f in forms if f}
        if not forms and not raw: continue
        rx = re.compile(r"(?<![a-z0-9])(" + "|".join(sorted(map(re.escape, forms), key=len, reverse=True)) + r")(?![a-z0-9])") if forms else None
        out.append((key, disp, rx, raw))
    return out


# the capital in brackets that tells two countries apart ("Guinea (Conakry)", "Congo (Brazzaville)") is not a province
DISAMBIG = re.compile(r"(Guinea|Congo|Zaire)\s*(\(\s*(Conakry|Brazzaville|Kinshasa|Zaire)\s*\)|-\s*(Conakry|Brazzaville|Kinshasa))")


def clean_lines(text):
    lines = []
    text = DISAMBIG.sub(lambda m: m.group(1), text)
    for ln in text.split("\n"):
        ln = re.split(r"[Tt]ype[ -]locality|Holotype|Neotype|Lectotype|Syntype|Paratype", ln)[0]
        if re.match(r"\s*Synonyms?:?\s*$", ln): continue
        if ln.strip(): lines.append(ln)
    return lines


def split_pieces(seg):
    """a segment split into statement pieces: commas / semicolons / "and" at any depth (each item of a bracketed list
    is its own statement), but a bracket's qualifier stays with what it qualifies ("Chihuahua (?)")"""
    out, cur, depth = [], "", 0
    for i, ch in enumerate(seg):
        if ch in "([": depth += 1
        elif ch in ")]": depth = max(0, depth - 1)
        if ch in ",;":
            out.append(cur); cur = ""; continue
        if ch == "(" :
            # "(?)" "(introduced)" belong to the piece before; a list "(Sonora, Chihuahua)" starts new pieces
            close = seg.find(")", i)
            inner = seg[i + 1:close] if close > 0 else ""
            if inner and not NOT_NATIVE.search(inner):
                out.append(cur); cur = ""; continue
        cur += ch
    out.append(cur)
    return [p for p in out if p.strip()]


class Reader:
    def __init__(self, shapes, cnames):
        self.shapes, self.cnames, self.pat = shapes, cnames, {}
        alln = [(n, cc) for cc, ns in cnames.items() for n in ns] + [(n, None) for n in NON_COUNTRY]
        alln.sort(key=lambda x: -len(x[0]))
        self.cindex = alln
        self.crx = {}

    def pats(self, cc):
        if cc not in self.pat: self.pat[cc] = subdiv_patterns(cc, self.shapes, self.cnames)
        return self.pat[cc]

    def countries_in(self, line, cc_now):
        """[(start, end, cc)] country mentions, longest first, not inside each other; a name that is also one of
        cc_now's own places (Georgia in the USA...) or part of one ("Western Australia") is not a country here"""
        own = [d for _, d, _, _ in self.pats(cc_now)]
        own_f = {fold(d) for d in own}
        taken, hits = [], []
        for d in sorted(own, key=len, reverse=True):     # the country's own place names are not country names
            for m in re.finditer(r"(?<![A-Za-z])" + re.escape(d) + r"(?![A-Za-z])", line):
                taken.append(m.span())
        for n, cc in self.cindex:
            if fold(n) in own_f and cc != cc_now: continue
            rx = self.crx.get(n) or self.crx.setdefault(n, re.compile(r"(?<![A-Za-z])" + re.escape(n) + r"(?![A-Za-z])"))
            for m in rx.finditer(line):
                a, b = m.span()
                if any(a < y and x < b for x, y in taken): continue
                taken.append((a, b)); hits.append((a, b, cc))
        hits.sort()
        return hits

    def read(self, text, cc):
        """for one country: ({key: 'native'|'other'}, closed list?)"""
        named, closed = {}, False
        for ln in clean_lines(text):
            hits = self.countries_in(ln, cc)
            segs = []
            if not hits:
                segs.append(ln)   # a line naming no country: a subspecies line, "occidentalis: SW Western Australia"
            for i, (a, b, c2) in enumerate(hits):
                if c2 != cc: continue
                end = hits[i + 1][0] if i + 1 < len(hits) else len(ln)
                segs.append(ln[a:end])
                m = re.match(r"\s*[\(\[]([^\)\]]*)[\)\]]", ln[b:end])
                if m and not OPEN_LIST.search(m.group(1)) and not NOT_NATIVE.search(m.group(1)):
                    # a list of places, not a description: most of its items are places of this country
                    items = [x for x in re.split(r"[,;]| and ", m.group(1)) if x.strip()]
                    known = sum(1 for x in items if any((rx and rx.search(" " + fold(x) + " ")) or any(r_ in x for r_ in raw)
                                                        for _, _, rx, raw in self.pats(cc)))
                    if items and known >= 0.6 * len(items): closed = True
            # text before the first country of the line, when that line starts with a subspecies name ("ater: ...")
            for seg in segs:
                for piece in split_pieces(seg):
                    bad = bool(NOT_NATIVE.search(piece))
                    if re.search(r"\bborder|\bnear\b|bordering|adjacent|close to|opposite|\bfrom\b.*\bto\b", piece, re.I): bad = True
                    f = " " + fold(piece) + " "
                    for key, disp, rx, raw in self.pats(cc):
                        hit = False
                        mm = rx.search(f) if rx else None
                        if mm:
                            # written with a capital in the text (so "victoria" in "Lake Victoria"... still needs the
                            # country segment, and "georgia" the word is never lower case)
                            first = mm.group(1).split()[0]
                            hit = bool(re.search(r"(?<![A-Za-z])" + first[0].upper(), unicodedata.normalize("NFD", piece).encode("ascii", "ignore").decode()))
                            if re.search(r"\bLake\s+" + re.escape(disp), piece): hit = False
                        for r_ in raw:
                            if re.search(r"(?<![A-Za-z])" + re.escape(r_) + r"(?![A-Za-z])", piece): hit = True
                        if not hit: continue
                        if bad: named.setdefault(key, "other")
                        else: named[key] = "native"
        return named, closed


# ------------------------------------------------------------------ GARD cover of each state
def range_geom(id_):
    f = os.path.join("data/ranges", id_ + ".json")
    if not os.path.exists(f): return None, None
    D = json.load(open(f))
    k = D.get("k", 100); polys = []
    for poly in D.get("p", []):
        rings = []
        for r in poly:
            x = y = 0; pts = []
            for i in range(0, len(r) - 1, 2):
                x += r[i]; y += r[i + 1]; pts.append((x / k, y / k))
            if len(pts) >= 3: rings.append(pts)
        if not rings: continue
        p = Polygon(rings[0], rings[1:])
        if not p.is_valid: p = shapely.make_valid(p)
        polys.append(p)
    if not polys: return D.get("s"), None
    return D.get("s"), shapely.union_all(polys)


def cover(g, rg):
    """(percent of the state inside the range, km2)"""
    if g is None or rg is None or g.is_empty or not g.intersects(rg): return 0.0, 0.0
    try: inter = g.intersection(rg)
    except Exception: inter = shapely.make_valid(g).intersection(shapely.make_valid(rg))
    if inter.is_empty: return 0.0, 0.0
    lat = g.centroid.y
    return 100.0 * inter.area / g.area, inter.area * 111.32 ** 2 * max(0.05, math.cos(math.radians(lat)))


# ------------------------------------------------------------------ the audit
def audit(cards, rdb, shapes, only=None, want_share=False):
    cnames = country_names()
    R = Reader(shapes, cnames)
    shp = {cc: {k: g for k, _, g in lst} for cc, lst in shapes.items()}
    name2cc = {}
    for cc, ns in cnames.items():
        for n in ns: name2cc.setdefault(n, cc)
    rows, share, checked = [], {}, 0
    for sid, c in cards.items():
        if only and sid not in only: continue
        places = card_places(c)
        if not places: continue
        text = (rdb.get(sid) or {}).get("dist", "")
        if not text: continue
        checked += 1
        ccs = list(places)
        for cn in c["countries"]:
            cc = name2cc.get(cn)
            if cc and cc in shapes and cc not in ccs: ccs.append(cc)
        gsrc, rg = range_geom(sid)
        if gsrc != "g": rg = None
        # a sea snake, or a snake of coasts and mangroves: a land range map says nothing about which coastal states it reaches
        marine = c["type"] == "Sea Snake" or bool(re.search(r"\b(coast|coastal|mangrove|estuar|Ocean|Sea|Gulf|marine)", text))
        sh = {}
        for cc in ccs:
            named, closed = R.read(text, cc)
            have = places.get(cc, [])
            if rg is not None:
                for k in set(have) | set(named):
                    g = shp.get(cc, {}).get(k)
                    if g is not None: sh[(cc, k)] = cover(g, rg)
            if not named: continue  # the RDB names no state of this country: nothing to compare with
            nat = [k for k, v in named.items() if v == "native"]
            missing = [k for k in nat if k not in have]
            extra = [k for k in have if k not in named]
            if not missing and not extra:
                rows.append({"id": sid, "cc": cc, "ok": True}); continue
            row = {"id": sid, "name": c["name"], "cc": cc, "closed": closed, "have": have, "rdb": sorted(nat),
                   "rdb_other": sorted(k for k, v in named.items() if v != "native"), "missing": [], "extra": [], "gard": rg is not None}
            def small(k):
                g = shp.get(cc, {}).get(k)
                return g is None or (g.area * 111.32 ** 2 * max(0.05, math.cos(math.radians(g.centroid.y)))) < SMALL_KM2
            for k in missing:
                pc, ak = sh.get((cc, k), (None, None))
                ok_g = rg is None or small(k) or (pc is not None and (pc >= MIN_PCT or ak >= MIN_KM2))
                row["missing"].append({"k": k, "pct": None if pc is None else round(pc, 1), "km2": None if ak is None else round(ak),
                                       "act": "add" if ok_g else "report: named by the RDB, not on the GARD range map"})
            for k in extra:
                pc, ak = sh.get((cc, k), (None, None))
                on_g = rg is not None and pc is not None and (pc >= MIN_PCT or ak >= MIN_KM2)
                if closed and rg is not None and not on_g and marine: act = "keep: a sea or coastal snake (no land range check)"
                elif closed and rg is not None and not on_g and small(k): act = "keep: too small a place for the range map check"
                elif closed and rg is not None and not on_g: act = "remove"
                elif on_g: act = "keep: on the GARD range map"
                elif not closed: act = "keep: the RDB list is not a closed list"
                else: act = "keep: no GARD range to confirm"
                row["extra"].append({"k": k, "pct": None if pc is None else round(pc, 1), "km2": None if ak is None else round(ak), "act": act})
            rows.append(row)
        if want_share and rg is not None:
            for cc, have in places.items():
                for k in have:
                    g = shp.get(cc, {}).get(k)
                    if g is None: continue
                    pc, ak = sh.get((cc, k)) or cover(g, rg)
                    share.setdefault(sid, {})[cc.upper() + ":" + k] = round(pc) if pc >= 1 else round(pc, 1)
    return checked, rows, share


def summarise(checked, rows):
    pairs = [r for r in rows if not r.get("ok")]
    st = collections.Counter()
    for r in pairs:
        for m in r["missing"]: st["missing state - " + m["act"].split(":")[0]] += 1
        for e in r["extra"]: st["extra state - " + e["act"]] += 1
    fixable = [r for r in pairs if any(m["act"] == "add" for m in r["missing"]) or any(e["act"] == "remove" for e in r["extra"])]
    return {"species_checked": checked, "species_country_pairs_compared": len(rows), "pairs_matching": sum(1 for r in rows if r.get("ok")),
            "pairs_with_mismatch": len(pairs), "species_with_mismatch": len({r["id"] for r in pairs}),
            "pairs_where_sources_agree_on_a_fix": len(fixable), "species_where_sources_agree_on_a_fix": len({r["id"] for r in fixable}),
            "states": dict(sorted(st.items()))}


def apply(s, corr):
    """the corrections (sid -> {"add": ["US:TX", "AU:Victoria"], "remove": [...]}) into the cards"""
    n = [0]

    def fix(m):
        sid = m.group(1)
        e = corr.get(sid)
        if not e: return m.group(0)
        tag = m.group(0)
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', tag))
        states = [x for x in a.get("states", "").split("|") if x]
        provs = [x for x in a.get("provinces", "").split("|") if x]
        for k in e.get("remove", []):
            if k.startswith("US:"): states = [x for x in states if x != k[3:]]
            else: provs = [x for x in provs if x != k]
        for k in e.get("add", []):
            if k.startswith("US:"):
                if k[3:] not in states: states.append(k[3:])
            elif k not in provs: provs.append(k)

        def put(tag, name, vals):
            v = "|".join(vals)
            if re.search(r' data-%s="[^"]*"' % name, tag):
                return re.sub(r' data-%s="[^"]*"' % name, (' data-%s="%s"' % (name, v)) if v else "", tag)
            if not v: return tag
            return tag.replace(' data-id="%s"' % sid, ' data-id="%s" data-%s="%s"' % (sid, name, v), 1)
        new = put(put(tag, "provinces", provs), "states", states)
        if new != tag: n[0] += 1
        return new
    return CARD_RE.sub(fix, s), n[0]


def main():
    args = sys.argv[1:]
    only = set(args[args.index("--species") + 1:]) if "--species" in args else None
    s = open(APP, encoding="utf-8").read()
    cards = read_cards(s)
    rdb = json.load(open("data/rdb-distribution.json", encoding="utf-8"))
    shapes = load_geo()
    checked, rows, share = audit(cards, rdb, shapes, only, want_share="--share" in args)
    first = summarise(checked, rows)
    print("NOW", json.dumps(first, indent=1))
    if only:
        for r in rows: print(json.dumps(r, ensure_ascii=False))
        return
    prev = json.load(open(AUDIT, encoding="utf-8")) if os.path.exists(AUDIT) else {}
    result = {"before": prev.get("before") or first, "before_rows": prev.get("before_rows") or [r for r in rows if not r.get("ok")]}
    if "--apply" in args:
        old = json.load(open(CORR, encoding="utf-8")) if os.path.exists(CORR) else {"species": {}}
        corr = old.get("species", {})
        for r in rows:
            if r.get("ok"): continue
            pre = r["cc"].upper() + ":"
            e = corr.setdefault(r["id"], {"add": [], "remove": [], "why": {}})
            for m in r["missing"]:
                if m["act"] == "add" and pre + m["k"] not in e["add"]:
                    e["add"].append(pre + m["k"])
                    e["why"][pre + m["k"]] = "named in the Reptile Database distribution" + (
                        "; the GARD range map covers %s%% of it" % m["pct"] if m["pct"] is not None else " (no GARD range map)")
            for x in r["extra"]:
                if x["act"] == "remove" and pre + x["k"] not in e["remove"]:
                    e["remove"].append(pre + x["k"])
                    e["why"][pre + x["k"]] = "not in the Reptile Database's list of places in this country, and outside the GARD range map (%s%% of it)" % (
                        x["pct"] if x["pct"] is not None else 0)
            if not e["add"] and not e["remove"]: corr.pop(r["id"], None)
        out = {"_about": "range-p26 (D26-STATE-DATA): states/provinces added to or removed from SnakeList species cards because the sources agree "
                         "(tools/state_range_audit.py - its header has the rules). Keys: 'US:<state code>' or '<COUNTRY>:<map shape name>'. "
                         "Generated - do not edit by hand.",
               "_generated": datetime.date.today().isoformat(),
               "_sources": {"rdb": "The Reptile Database, species accounts, Distribution (reptile-database.reptarium.cz)",
                            "gard": "GARD 1.7 expert range maps (Roll et al. 2017, Nature Ecology & Evolution 1:1677; Caetano et al. 2022, PLoS Biology; CC0)"},
               "species": dict(sorted(corr.items()))}
        json.dump(out, open(CORR, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        s2, n = apply(s, corr)
        if s2 != s: open(APP, "w", encoding="utf-8").write(s2)
        print("cards changed:", n, "| species in", CORR, ":", len(corr))
        cards = read_cards(s2)
        checked, rows, share = audit(cards, rdb, shapes, None, want_share="--share" in args)
        print("AFTER", json.dumps(summarise(checked, rows), indent=1))
    result["after"] = summarise(checked, rows)
    result["after_rows"] = [r for r in rows if not r.get("ok")]
    if "--share" in args:
        json.dump({"_about": "range-p26: for each species with a GARD 1.7 expert range map, the percent of each of its states/provinces "
                             "(as on its SnakeList card) that the range covers. Generated by tools/state_range_audit.py --share.",
                   "s": share}, open(SHARE, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("share:", len(share), "species")
    os.makedirs(os.path.dirname(AUDIT), exist_ok=True)
    json.dump(result, open(AUDIT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
