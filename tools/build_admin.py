"""Build SnakeList's worldwide administrative divisions (geo/admin/): every country's own states, provinces,
districts, counties, municipalities, parishes... with their outlines, parents, codes, sources and which snakes
their ranges and records support - loaded by the Places browser (geo/explorer.js) one piece at a time.

SOURCE
  geoBoundaries gbOpen (William & Mary geoLab, https://www.geoboundaries.org; Runfola et al. 2020, PLoS ONE
  15(4): e0231866). Each country/level carries its own licence (CC0, CC BY, ODbL...) and source, kept per level
  in the output and shown in the app. Only "gbOpen" is used (open licences, attribution only).
  The simplified outlines geoBoundaries publishes are simplified again here and quantised.

WHAT EACH COUNTRY CALLS ITS PARTS
  geoBoundaries' own "boundaryCanonical" text is often blank or wrong (Japan's municipalities are labelled
  "Subprefectures", Portugal's municipalities "gbOpen"), so TERMS below names the levels of every country it
  can, from each country's own system; anything not in TERMS falls back to a cleaned canonical name, else
  "First-level division" etc. A few units differ from the rest of their level (a territory among states):
  UNIT_TYPE.

HIERARCHY
  geoBoundaries does not give parents. Each unit's parent is the unit of the level above that holds most of
  its area (STRtree + intersection). Levels that do not nest (Uganda's counties/districts listed upside down,
  Italy's NUTS macro-regions, duplicated levels) are reordered or skipped (ORDER, SKIP, and an automatic
  duplicate check). Each level records how well it nests ("nest": share of units at least 90% inside their
  parent), so the app can say so.

SPECIES (what the data can support - never "every species of the state in every county")
  For every unit, from SnakeList's own data only:
   4  recorded in this state/province in SnakeList's checklist (first level only; the cards' data-states /
      data-provinces, matched to the unit by area overlap with the app's own state shapes)
   3  on the species' expert range map (GARD 1.7, CC0, data/ranges/*.json with s="g") over this unit AND
      recorded in its first-level division (or, where SnakeList has no state records, in its country)
   2  on the expert range map only (not recorded in the state/country by the checklist)
   1  "possible": recorded in its first-level division, but the species has no detailed range map
      (its SnakeList range is just whole states), so nothing narrower can be said
  A unit is "on the range map" when the range covers at least 3% of it or 20 km2 of it. Children are only
  tested against the species their parent passed (fast, and consistent).
  Observation records (GBIF) are NOT computed here: the app asks GBIF live for the unit's outline.

OUTPUT  geo/admin/
  index.json            the countries, their levels (terms, sources, licences, years), the species id list
  <ISO3>/root.json      the country outline and its first-level units
  <ISO3>/<h>.json       the children of one unit (h = fnv1a32 hex of the unit's id) - lazy-loaded
  s/<xx>.json           the search index, by the first two letters of the folded name
  A unit: {"i": id ("PRT/lisboa/cascais"), "n": name, "l": level, "t": type index, "s": geoBoundaries shapeID,
           "c": ISO 3166-2 code or "", "b": [w,e,s,n], "k": quantisation, "g": rings, "h": children count,
           "a": area km2, "x": [[species index, status]...] flattened}
  Ring: flat integers, the first point then deltas, at k units per degree.

Run:  python3 -I tools/build_admin.py <cache dir for downloads> [ISO3 ...]
Needs: pip install shapely pycountry
"""
import json, math, os, re, sys, time, unicodedata, urllib.request
from multiprocessing import Pool

ROOT = os.getcwd()
sys.path.insert(0, ROOT)
import shapely
from shapely.geometry import shape, Polygon, MultiPolygon, box
from shapely import STRtree
import pycountry

OUT = os.path.join(ROOT, "geo", "admin")
API = "https://www.geoboundaries.org/api/current/gbOpen/ALL/ALL/"

# ---- levels used, per country -------------------------------------------------------------------
SKIP = {"ITA": {1}, "GBR": {3}, "IRL": {3}, "LUX": {3}, "DZA": {2}, "SYC": {2, 3}, "XKX": {2}, "CHN": {3}, "JAM": {3},
        "TUV": {3}, "AZE": {1}, "SVN": {1}, "UGA": set(), "BIH": set(), "VUT": {3}, "EST": {3}, "UKR": {3}, "CYP": {2}, "CZE": {3}}  # CZE 3: two thirds of the names garbled in the source ("Kri63nky")
ORDER = {"UGA": [1, 3, 2], "FRA": [1, 2, 3, 5]}  # Uganda: Region > District > County; France: ... > Commune
EXTRA = {"FRA": [5]}  # levels beyond ADM3 that are used

# ---- what each country calls its levels (singular, plural) ----------------------------------------
T = lambda s, p=None: (s, p or (s[:-1] + "ies" if s.endswith("y") and s[-2:-1] not in "aeiou" else s + "s"))
TERMS = {
    "AFG": [T("Province"), T("District")], "AGO": [T("Province"), T("Municipality"), T("Commune")],
    "ALB": [T("County"), T("District"), T("Municipal unit")], "AND": [T("Parish", "Parishes")], "ARE": [T("Emirate")],
    "ARG": [T("Province"), T("Department")], "ARM": [T("Province"), T("Community", "Communities")], "ATG": [T("Parish", "Parishes")],
    "AUS": [T("State or territory", "States and territories"), T("Local government area")],
    "AUT": [T("State"), T("District"), T("Municipality")], "BDI": [T("Province"), T("Commune"), T("Colline")],
    "BEL": [T("Region"), T("Province"), T("Arrondissement")], "BEN": [T("Department"), T("Commune"), T("Arrondissement")],
    "BFA": [T("Region"), T("Province"), T("Department")], "BGD": [T("Division"), T("District"), T("Upazila")],
    "BGR": [T("Province"), T("Municipality")], "BHR": [T("Governorate")], "BHS": [T("District")],
    "BIH": [T("Entity", "Entities"), T("Canton or region", "Cantons and regions"), T("Municipality")],
    "BLR": [T("Region"), T("District")], "BLZ": [T("District"), T("Constituency", "Constituencies")],
    "BOL": [T("Department"), T("Province"), T("Municipality")], "BRA": [T("State"), T("Municipality")], "BRB": [T("Parish", "Parishes")],
    "BRN": [T("District"), T("Mukim")], "BTN": [T("District"), T("Gewog")], "BWA": [T("District"), T("Sub-district")],
    "CAF": [T("Prefecture"), T("Sub-prefecture"), T("Commune")],
    "CAN": [T("Province or territory", "Provinces and territories"), T("Census division"), T("Municipality (census subdivision)", "Municipalities (census subdivisions)")],
    "CHE": [T("Canton"), T("District"), T("Municipality")], "CHL": [T("Region"), T("Province"), T("Commune")],
    "CHN": [T("Province-level division"), T("County-level division")], "CIV": [T("District"), T("Region"), T("Department")],
    "CMR": [T("Region"), T("Department"), T("Arrondissement")], "COD": [T("Province"), T("Territory or city", "Territories and cities")],
    "COG": [T("Department"), T("District")], "COL": [T("Department"), T("Municipality")], "COM": [T("Island"), T("Prefecture"), T("Commune")],
    "CPV": [T("Municipality"), T("Parish", "Parishes")], "CRI": [T("Province"), T("Canton"), T("District")], "CUB": [T("Province"), T("Municipality")],
    "CYP": [T("District")], "CZE": [T("Region"), T("District"), T("Municipality")],
    "DEU": [T("State"), T("Government region"), T("District")], "DJI": [T("Region"), T("District")], "DNK": [T("Region"), T("Municipality")],
    "DMA": [T("Parish", "Parishes")], "DOM": [T("Province"), T("Municipality")], "DZA": [T("Province"), None, T("Commune")],
    "ECU": [T("Province"), T("Canton")], "EGY": [T("Governorate"), T("District")], "ERI": [T("Region"), T("District")],
    "ESP": [T("Autonomous community", "Autonomous communities"), T("Province"), T("Municipality")],
    "EST": [T("County", "Counties"), T("Municipality")], "ETH": [T("Region"), T("Zone"), T("Woreda")],
    "FIN": [T("Region"), T("Sub-region"), T("Municipality")], "FJI": [T("Division"), T("Province"), T("District")],
    "FRA": [T("Region"), T("Department"), T("Arrondissement"), None, T("Commune")], "FSM": [T("State"), T("Municipality")],
    "GAB": [T("Province"), T("Department")], "GBR": [T("Country", "Countries"), T("County or unitary authority", "Counties and unitary authorities")],
    "GEO": [T("Region"), T("Municipality")], "GHA": [T("Region"), T("District")], "GIN": [T("Region"), T("Prefecture"), T("Sub-prefecture")],
    "GMB": [T("Local government area"), T("District"), T("Ward")], "GNB": [T("Region"), T("Sector")], "GNQ": [T("Province"), T("District")],
    "GRC": [T("Decentralized administration"), T("Region"), T("Municipality")], "GRD": [T("Parish", "Parishes")], "GRL": [T("Municipality")],
    "GTM": [T("Department"), T("Municipality")], "GUY": [T("Region"), T("Neighbourhood council")], "HND": [T("Department"), T("Municipality")],
    "HRV": [T("County", "Counties"), T("Municipality or town", "Municipalities and towns")], "HTI": [T("Department"), T("Arrondissement"), T("Commune")],
    "HUN": [T("County", "Counties"), T("District"), T("Municipality")], "IDN": [T("Province"), T("Regency or city", "Regencies and cities")],
    "IND": [T("State or union territory", "States and union territories"), T("District"), T("Sub-district")],
    "IRL": [T("County", "Counties"), T("Municipal district")], "IRN": [T("Province"), T("County", "Counties"), T("District")],
    "IRQ": [T("Governorate"), T("District")], "ISL": [T("Region"), T("Municipality")], "ISR": [T("District"), T("Subdistrict")],
    "ITA": [None, T("Region"), T("Province")], "JAM": [T("Parish", "Parishes"), T("Community", "Communities")], "JOR": [T("Governorate"), T("District")],
    "JPN": [T("Prefecture"), T("Municipality")], "KAZ": [T("Region"), T("District")], "KEN": [T("County", "Counties"), T("Sub-county", "Sub-counties"), T("Ward")],
    "KGZ": [T("Region"), T("District")], "KHM": [T("Province"), T("District"), T("Commune")],
    "KOR": [T("Province or metropolitan city", "Provinces and metropolitan cities"), T("City, county or district", "Cities, counties and districts"), T("Town, township or neighbourhood", "Towns, townships and neighbourhoods")],
    "KWT": [T("Governorate"), T("Area")], "LAO": [T("Province"), T("District")], "LBN": [T("Governorate"), T("District")],
    "LBR": [T("County", "Counties"), T("District")], "LBY": [T("District")], "LCA": [T("District"), T("Community", "Communities")],
    "LKA": [T("Province"), T("District"), T("Divisional secretariat")], "LSO": [T("District"), T("Constituency", "Constituencies")],
    "LTU": [T("County", "Counties"), T("Municipality"), T("Eldership")], "LUX": [T("Canton"), T("Commune")],
    "LVA": [T("Municipality"), T("Parish or town", "Parishes and towns")], "MAR": [T("Region"), T("Province or prefecture", "Provinces and prefectures")],
    "MDA": [T("District")], "MDG": [T("Region"), T("District"), T("Commune")], "MEX": [T("State"), T("Municipality")],
    "MKD": [T("Statistical region"), T("Municipality")], "MLI": [T("Region"), T("Cercle"), T("Commune")],
    "MMR": [T("State or region", "States and regions"), T("District"), T("Township")], "MNG": [T("Province"), T("Soum")],
    "MOZ": [T("Province"), T("District"), T("Administrative post")], "MRT": [T("Region"), T("Department")],
    "MWI": [T("Region"), T("District"), T("Traditional authority", "Traditional authorities")], "MYS": [T("State"), T("District"), T("Mukim")],
    "NAM": [T("Region"), T("Constituency", "Constituencies")], "NER": [T("Region"), T("Department"), T("Commune")],
    "NGA": [T("State"), T("Local government area")], "NIC": [T("Department"), T("Municipality")], "NLD": [T("Province"), T("Municipality")],
    "NOR": [T("County", "Counties"), T("Municipality")], "NPL": [T("Province"), T("District"), T("Local unit")],
    "NZL": [T("Region"), T("Territorial authority", "Territorial authorities")], "OMN": [T("Governorate"), T("Province (wilayat)", "Provinces (wilayats)")],
    "PAK": [T("Province or territory", "Provinces and territories"), T("District"), T("Tehsil")], "PAN": [T("Province"), T("District"), T("Corregimiento")],
    "PER": [T("Region"), T("Province")], "PHL": [T("Region"), T("Province"), T("Municipality or city", "Municipalities and cities")],
    "PNG": [T("Province"), T("District"), T("Local-level government")], "POL": [T("Voivodeship"), T("County (powiat)", "Counties (powiats)"), T("Gmina")],
    "PRI": [None, T("Municipality"), T("Barrio")], "PRK": [T("Province"), T("County or city", "Counties and cities")],
    "PRT": [T("District or autonomous region", "Districts and autonomous regions"), T("Municipality"), T("Parish", "Parishes")],
    "PRY": [T("Department"), T("District")], "PSE": [T("Territory", "Territories"), T("Governorate")], "QAT": [T("Municipality")],
    "ROU": [T("County", "Counties"), T("Commune or town", "Communes and towns")], "RUS": [T("Federal subject"), T("District")],
    "RWA": [T("Province"), T("District"), T("Sector")], "SAU": [T("Region"), T("Governorate")], "SDN": [T("State"), T("Locality", "Localities")],
    "SEN": [T("Region"), T("Department"), T("Arrondissement")], "SLE": [T("Province"), T("District"), T("Chiefdom")],
    "SLV": [T("Department"), T("Municipality")], "SOM": [T("Region"), T("District")], "SRB": [T("District"), T("Municipality")],
    "SSD": [T("State"), T("County", "Counties")], "SVK": [T("Region"), T("District"), T("Municipality")], "SVN": [None, T("Municipality")],
    "SWE": [T("County", "Counties"), T("Municipality"), T("District")], "SYR": [T("Governorate"), T("District"), T("Subdistrict")],
    "TCD": [T("Province"), T("Department")], "TGO": [T("Region"), T("Prefecture")], "THA": [T("Province"), T("District")],
    "TUN": [T("Governorate"), T("Delegation"), T("Sector")], "TUR": [T("Province"), T("District")],
    "TWN": [T("City or county", "Cities and counties"), T("Township or district", "Townships and districts")],
    "TZA": [T("Region"), T("District"), T("Ward")], "UGA": [T("Region"), T("County", "Counties"), T("District")],
    "UKR": [T("Region"), T("District")], "URY": [T("Department"), T("Municipality")],
    "USA": [T("State or territory", "States and territories"), T("County", "Counties")], "UZB": [T("Region"), T("District")],
    "VEN": [T("State"), T("Municipality")], "VNM": [T("Province or city", "Provinces and cities"), T("District")],
    "YEM": [T("Governorate"), T("District")], "ZAF": [T("Province"), T("District or metropolitan municipality", "Districts and metropolitan municipalities"), T("Local municipality", "Local municipalities")],
    "ZMB": [T("Province"), T("District")], "ZWE": [T("Province"), T("District"), T("Ward")],
    "COM": [T("Island"), T("Prefecture"), T("Commune")], "MUS": [T("District")], "MLT": [T("Local council")], "NRU": [T("District")],
    "SGP": [T("Region"), T("Planning area")], "SMR": [T("Municipality")], "LIE": [T("Municipality")], "KNA": [T("Parish", "Parishes")],
    "VCT": [T("Parish", "Parishes")], "TTO": [T("Municipal corporation")], "WSM": [T("District"), T("District")], "TON": [T("Division"), T("District")],
    "MDV": [T("Province"), T("Atoll")], "SLB": [T("Province"), T("Constituency", "Constituencies"), T("Ward")], "TLS": [T("Municipality"), T("Administrative post")],
    "PLW": [T("State"), T("Hamlet")], "MHL": [T("Atoll or island", "Atolls and islands")], "KIR": [T("Island group"), T("Island council")],
    "STP": [T("Province"), T("District")], "SUR": [T("District"), T("Resort")], "SWZ": [T("Region"), T("Tinkhundla")], "TJK": [T("Region"), T("District")],
    "TKM": [T("Region"), T("District")], "UKR2": None, "BHS2": None, "MCO": [T("Area"), T("Quarter")], "NIU": [T("Village")],
}
# units of a level that are something else (a territory among states). Keys: (ISO3, level, folded name)
UNIT_TYPE = {
    ("USA", 1, "district of columbia"): "Federal district", ("USA", 1, "puerto rico"): "Territory", ("USA", 1, "guam"): "Territory",
    ("USA", 1, "american samoa"): "Territory", ("USA", 1, "commonwealth of the northern mariana islands"): "Territory",
    ("USA", 1, "northern mariana islands"): "Territory", ("USA", 1, "united states virgin islands"): "Territory",
    ("USA", 1, "virgin islands"): "Territory",
    ("CAN", 1, "yukon"): "Territory", ("CAN", 1, "northwest territories"): "Territory", ("CAN", 1, "nunavut"): "Territory",
    ("AUS", 1, "australian capital territory"): "Territory", ("AUS", 1, "northern territory"): "Territory", ("AUS", 1, "jervis bay territory"): "Territory",
    ("AUS", 1, "other territories"): "Territories",
    ("PRT", 1, "acores"): "Autonomous region", ("PRT", 1, "azores"): "Autonomous region", ("PRT", 1, "regiao autonoma dos acores"): "Autonomous region",
    ("PRT", 1, "madeira"): "Autonomous region", ("PRT", 1, "regiao autonoma da madeira"): "Autonomous region",
    ("ESP", 1, "ceuta"): "Autonomous city", ("ESP", 1, "melilla"): "Autonomous city",
    ("IND", 1, "delhi"): "Union territory", ("IND", 1, "nct of delhi"): "Union territory", ("IND", 1, "puducherry"): "Union territory", ("IND", 1, "chandigarh"): "Union territory",
    ("IND", 1, "jammu and kashmir"): "Union territory", ("IND", 1, "jammu kashmir"): "Union territory", ("IND", 1, "ladakh"): "Union territory",
    ("IND", 1, "lakshadweep"): "Union territory", ("IND", 1, "andaman and nicobar islands"): "Union territory", ("IND", 1, "andaman and nicobar"): "Union territory",
    ("IND", 1, "dadra and nagar haveli and daman and diu"): "Union territory", ("IND", 1, "dadra and nagar haveli"): "Union territory", ("IND", 1, "daman and diu"): "Union territory",
    ("PAK", 1, "islamabad"): "Territory", ("PAK", 1, "islamabad capital territory"): "Territory", ("PAK", 1, "gilgit baltistan"): "Territory", ("PAK", 1, "azad kashmir"): "Territory",
    ("MYS", 1, "kuala lumpur"): "Federal territory", ("MYS", 1, "putrajaya"): "Federal territory", ("MYS", 1, "labuan"): "Federal territory",
    ("BRA", 1, "distrito federal"): "Federal district", ("MEX", 1, "ciudad de mexico"): "Federal entity (capital)", ("ARG", 1, "ciudad de buenos aires"): "Autonomous city",
    ("ARG", 1, "ciudad autonoma de buenos aires"): "Autonomous city", ("VEN", 1, "distrito capital"): "Capital district", ("COL", 1, "bogota d c"): "Capital district",
    ("RUS", 1, "moscow"): "Federal city", ("RUS", 1, "saint petersburg"): "Federal city", ("RUS", 1, "sevastopol"): "Federal city",
    ("GBR", 1, "england"): "Country", ("GBR", 1, "scotland"): "Country", ("GBR", 1, "wales"): "Country", ("GBR", 1, "northern ireland"): "Province",
    ("JPN", 1, "tokyo"): "Metropolis (prefecture)", ("JPN", 1, "hokkaido"): "Circuit (prefecture)", ("JPN", 1, "osaka"): "Urban prefecture", ("JPN", 1, "kyoto"): "Urban prefecture",
    ("ZAF", 2, "city of cape town"): "Metropolitan municipality", ("ZAF", 2, "city of johannesburg"): "Metropolitan municipality", ("ZAF", 2, "city of tshwane"): "Metropolitan municipality",
    ("ZAF", 2, "ethekwini"): "Metropolitan municipality", ("ZAF", 2, "ekurhuleni"): "Metropolitan municipality", ("ZAF", 2, "nelson mandela bay"): "Metropolitan municipality",
    ("ZAF", 2, "buffalo city"): "Metropolitan municipality", ("ZAF", 2, "mangaung"): "Metropolitan municipality",
}
US_COUNTY_WORD = {"Louisiana": "Parish", "Alaska": "Borough or census area"}

def fold(t):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", str(t)).encode("ascii", "ignore").decode().lower()).strip()

def slug(t):
    return fold(t).replace(" ", "-") or "x"

def fnv(s):
    h = 0x811c9dc5
    for b in s.encode("utf-8"):
        h ^= b; h = (h * 0x01000193) & 0xffffffff
    return "%08x" % h

def generic(n):
    return ("%s-level division" % ["First", "Second", "Third", "Fourth", "Fifth"][n - 1], "%s-level divisions" % ["First", "Second", "Third", "Fourth", "Fifth"][n - 1])

def clean_canonical(c):
    c = (c or "").strip()
    if not c or c.lower() in ("gbopen", "country") or len(c) > 30 or not re.match(r"^[A-Za-zÀ-ÿ' ,()/-]+$", c): return None
    c = c[0].upper() + c[1:]
    if c.endswith("ies"): s = c[:-3] + "y"
    elif c.endswith("ses") or c.endswith("shes"): s = c[:-2]
    elif c.endswith("s") and not c.endswith("ss"): s = c[:-1]
    else: s = c
    return T(s)

# ---- geometry helpers ------------------------------------------------------------------------------
def gfix(g):
    if g is None or g.is_empty: return None
    if not g.is_valid: g = shapely.make_valid(g)
    if g.geom_type == "GeometryCollection":
        ps = [x for x in g.geoms if x.geom_type in ("Polygon", "MultiPolygon")]
        g = shapely.unary_union(ps) if ps else None
    return g if g is not None and not g.is_empty else None

def km2(g):
    if g is None or g.is_empty: return 0.0
    c = g.representative_point()
    return g.area * 111.32 * 111.32 * math.cos(math.radians(c.y))

def enc_ring(coords, k):
    out, px, py = [], 0, 0
    pts = []
    for x, y in coords:
        q = (int(round(x * k)), int(round(y * k)))
        if pts and q == pts[-1]: continue
        pts.append(q)
    if len(pts) > 1 and pts[0] == pts[-1]: pts.pop()
    if len(pts) < 3: return None
    for i, (x, y) in enumerate(pts):
        if i == 0: out += [x, y]
        else: out += [x - px, y - py]
        px, py = x, y
    return out

def enc_geom(g, k, tol, min_km2=0.0):
    g = g.simplify(tol, preserve_topology=True)
    polys = [g] if g.geom_type == "Polygon" else list(getattr(g, "geoms", []))
    rings = []
    big = max((p.area for p in polys), default=0)
    for p in polys:
        if p.geom_type != "Polygon" or p.is_empty: continue
        if p.area < big * 1e-4 and km2(p) < max(min_km2, 0.05): continue  # crumbs
        r = enc_ring(p.exterior.coords, k)
        if not r: continue
        rings.append(r)
        for h in p.interiors:
            hr = enc_ring(h.coords, k)
            if hr and Polygon(h).area > tol * tol * 4: rings.append(["h"] + hr)  # a hole: led by "h"
    return rings

LEVEL_Q = {1: (200, 0.004), 2: (500, 0.0015), 3: (1000, 0.0007), 5: (2000, 0.0004)}

# ---- SnakeList data -----------------------------------------------------------------------------
def load_app():
    import html as H
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    cards = []
    for m in re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>', app):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        cards.append({"id": a["id"], "countries": [x for x in a.get("countries", "").split("|") if x],
                      "provinces": [x for x in H.unescape(a.get("provinces", "")).split("|") if x],
                      "states": [x for x in a.get("states", "").split("|") if x]})
    iso = json.loads(re.search(r"var ISO = (\{.*?\});", app).group(1))
    return cards, iso

def decode_range(d):
    k = d["k"]; polys = []
    for poly in d["p"]:
        rings = []
        for flat in poly:
            x = y = 0; ring = []
            for i in range(0, len(flat) - 1, 2):
                x += flat[i]; y += flat[i + 1]; ring.append((x / k, y / k))
            if len(ring) >= 3: rings.append(ring)
        if rings:
            try: polys.append(Polygon(rings[0], rings[1:]))
            except Exception: pass
    return gfix(MultiPolygon(polys) if len(polys) > 1 else (polys[0] if polys else None))

# globals for the worker processes
G = {}

def init_worker(state):
    G.update(state)
    # GARD ranges, as shapely geometries
    rg, ids = [], []
    for sid in G["gard_ids"]:
        try:
            g = decode_range(json.load(open(os.path.join(ROOT, "data", "ranges", sid + ".json"))))
        except Exception:
            g = None
        if g is not None:
            rg.append(g); ids.append(G["sidx"][sid])
    G["rg"] = rg; G["rg_idx"] = ids
    G["rg_tree"] = STRtree(rg)
    G["rg_prep"] = {}

def range_hits(g, cand=None):
    """{species index: covered share} for the GARD ranges over geometry g (only species in cand, if given)"""
    a = g.area
    if a <= 0: return {}
    out = {}
    ak = km2(g)
    for j in G["rg_tree"].query(g):
        si = G["rg_idx"][j]
        if cand is not None and si not in cand: continue
        r = G["rg"][j]
        if not r.intersects(g): continue
        try: inter = r.intersection(g).area
        except Exception: inter = 0
        if inter <= 0: continue
        share = inter / a
        if share >= 0.03 or share * ak >= 20: out[si] = share
    return out

# ---- one country -------------------------------------------------------------------------------
def fix_name(n):
    """geoBoundaries names read twice as Latin-1 ("RegiÃ£o AutÃ³noma") put back; ALL-CAPS names in title case"""
    if re.search("[ÃÂÅÄ]", n):
        for enc in ("latin-1", "cp1252"):
            try: n = n.encode(enc).decode("utf-8"); break
            except Exception: pass
    if len(n) > 3 and n.upper() == n and re.search("[A-Z]", n):
        small = {"de", "do", "da", "dos", "das", "e", "del", "la", "le", "les", "of", "and", "y", "di", "du", "des", "van", "von", "el"}
        n = " ".join(w.lower() if i and w.lower() in small else w.capitalize() for i, w in enumerate(n.lower().split(" ")))
        n = re.sub(r"-([a-z])", lambda m: "-" + m.group(1).upper(), n)
    return n

def load_level(cache, iso3, lv):
    p = os.path.join(G.get("over", ""), "%s-ADM%d.geojson" % (iso3, lv))
    if not os.path.exists(p): p = os.path.join(cache, "%s-ADM%d.geojson" % (iso3, lv))
    if not os.path.exists(p) or os.path.getsize(p) < 50: return None
    try: d = json.load(open(p, encoding="utf-8"))
    except Exception: return None
    units = []
    for f in d.get("features", []):
        g = gfix(shape(f["geometry"])) if f.get("geometry") else None
        if g is None: continue
        pr = f.get("properties") or {}
        units.append({"name": fix_name((pr.get("shapeName") or "").strip() or "?"), "sid": pr.get("shapeID") or "", "iso": pr.get("shapeISO") or "", "g": g,
                      "off": pr.get("officialName") or ""})
    return units

def build_country(args):
    iso3, meta = args
    t0 = time.time()
    cache = G["cache"]
    cc = meta["cc"]
    lv_avail = sorted(set(meta["levels"]) | {l for l in (1, 2, 3) if os.path.exists(os.path.join(G.get("over", ""), "%s-ADM%d.geojson" % (iso3, l)))})
    order = ORDER.get(iso3) or [l for l in (1, 2, 3) if l in lv_avail] + [l for l in EXTRA.get(iso3, []) if l in lv_avail]
    order = [l for l in order if l in lv_avail and l not in SKIP.get(iso3, set())]
    L = {}
    for lv in order:
        u = load_level(cache, iso3, lv)
        if u: L[lv] = u
    order = [l for l in order if l in L]
    # automatic duplicate check: a level that repeats the one before (same names, about the same count)
    keep = []
    for lv in order:
        if keep:
            pv = L[keep[-1]]
            if abs(len(L[lv]) - len(pv)) <= max(1, 0.02 * len(pv)):
                same = len({fold(x["name"]) for x in L[lv]} & {fold(x["name"]) for x in pv}) / max(1, len(L[lv]))
                if same > 0.8: continue
            if len(L[lv]) < len(pv) * 0.9 and iso3 not in ORDER: continue  # fewer units than its parents: not a finer level
        keep.append(lv)
    order = keep
    adm0 = load_level(cache, iso3, 0)
    g0 = shapely.unary_union([x["g"] for x in adm0]) if adm0 else (shapely.unary_union([x["g"] for x in L[order[0]]]) if order else None)
    if g0 is None: return iso3, None
    om = os.path.join(G.get("over", ""), iso3 + ".meta.json")
    if os.path.exists(om):
        for lv, m in json.load(open(om)).items():
            for k in ("src", "lic", "year", "upd", "url"): meta[k][int(lv)] = m[k]
    terms = TERMS.get(iso3) or []
    levels = []
    for depth, lv in enumerate(order, 1):
        tm = terms[lv - 1] if lv - 1 < len(terms) and terms[lv - 1] else None
        if not tm: tm = clean_canonical(meta["canon"].get(lv)) or generic(depth)
        levels.append({"d": depth, "adm": lv, "t": tm[0], "tp": tm[1], "src": meta["src"].get(lv, ""), "lic": meta["lic"].get(lv, ""),
                       "year": meta["year"].get(lv, ""), "upd": meta["upd"].get(lv, ""), "n": len(L[lv]), "url": meta["url"].get(lv, "")})
    # parents (largest overlap), ids (slug paths)
    root_id = iso3
    prev = None
    nest = {}
    for depth, lv in enumerate(order, 1):
        units = L[lv]
        units.sort(key=lambda x: (x["sid"], x["name"]))
        if prev is None:
            for u in units: u["parent"] = None
        else:
            pg = [p["g"] for p in prev]; tree = STRtree(pg)
            good = 0
            for u in units:
                best, ba = None, 0.0
                rp = u["g"].representative_point()
                for j in tree.query(u["g"]):
                    p = prev[j]
                    if p["g"].contains(rp):
                        inter = p["g"].intersection(u["g"]).area
                        if inter > ba: best, ba = p, inter
                        if inter >= 0.9 * u["g"].area: break
                if best is None or ba < 0.5 * u["g"].area:
                    for j in tree.query(u["g"]):
                        p = prev[j]
                        try: inter = p["g"].intersection(u["g"]).area
                        except Exception: inter = 0
                        if inter > ba: best, ba = p, inter
                if best is None:  # outside every parent (a coastal sliver): the nearest
                    j = tree.query_nearest(u["g"])[0] if len(prev) else None
                    best = prev[int(j)] if j is not None else None
                u["parent"] = best
                if best is not None and ba >= 0.9 * u["g"].area: good += 1
            nest[depth] = round(good / max(1, len(units)), 3)
        # ids, unique among siblings
        seen = {}
        for u in units:
            pid = u["parent"]["id"] if u["parent"] else root_id
            nm = u["name"]
            if iso3 == "USA" and lv == 2:
                stn = u["parent"]["name"] if u["parent"] else ""
                w = US_COUNTY_WORD.get(stn, "County")
                if not re.search(r"\b(county|parish|borough|city|census area|municipality)\b", nm, re.I):
                    nm = nm + " " + ("Parish" if w == "Parish" else "County" if w == "County" else "")
                    nm = nm.strip()
                u["name"] = nm
            s = slug(nm); key = (pid, s); seen[key] = seen.get(key, 0) + 1
            u["id"] = pid + "/" + s + ("" if seen[key] == 1 else "-%d" % seen[key])
            u["depth"] = depth
            ut = UNIT_TYPE.get((iso3, depth, fold(u["name"])))
            if iso3 == "USA" and lv == 2:
                stn = u["parent"]["name"] if u["parent"] else ""
                if stn in US_COUNTY_WORD: ut = US_COUNTY_WORD[stn]
                if re.search(r"\bcity\b", u["name"], re.I): ut = "Independent city"
            u["type"] = ut
        prev = units
    for d, v in nest.items(): levels[d - 1]["nest"] = v
    # ---- species --------------------------------------------------------------------------------
    rec_c = G["rec_country"].get(cc, set())       # species recorded in the country
    app_shapes = G["app_prov"].get(cc) or {}       # app state shape name -> (geometry, species set)
    has_state_records = bool(app_shapes) and any(v[1] for v in app_shapes.values())
    ctry_hits = range_hits(g0)
    cand0 = set(ctry_hits) | rec_c
    by_id = {}
    for depth, lv in enumerate(order, 1):
        for u in L[lv]:
            g = u["g"]; u["km2"] = km2(g)
            par = u["parent"]
            cand = par["cand"] if par is not None else cand0
            hits = range_hits(g, cand) if cand else {}
            if depth == 1:
                rec = set()
                for nm, (sg, sps) in app_shapes.items():
                    if not sg.intersects(g): continue
                    inter = sg.intersection(g).area
                    if inter >= 0.6 * sg.area or inter >= 0.6 * g.area: rec |= sps
                u["rec1"] = rec
            else:
                u["rec1"] = par["rec1"]
            rec1 = u["rec1"] if has_state_records else rec_c
            st = {}
            for si in hits:
                st[si] = 4 if (depth == 1 and si in u["rec1"]) else (3 if si in rec1 else 2)
            if depth == 1:
                for si in u["rec1"]:
                    st.setdefault(si, 4)
            else:
                for si in rec1:
                    if si not in st and si not in G["gard_set"]: st[si] = 1  # no detailed range map: possible
            u["st"] = st
            u["cand"] = set(hits) | (u["rec1"] if depth == 1 else set())
            by_id[u["id"]] = u
    # ---- write ----------------------------------------------------------------------------------
    d_out = os.path.join(OUT, iso3); os.makedirs(d_out, exist_ok=True)
    kids = {}
    for depth, lv in enumerate(order, 1):
        for u in L[lv]:
            kids.setdefault(u["parent"]["id"] if u["parent"] else root_id, []).append(u)
    def unit_json(u, lv):
        # detail in proportion to the place's own size (it is seen at a zoom that fits it, or its parent):
        # about 1/600 of its diagonal, never finer than ~8 m, and enough integer units per degree to hold it
        b = u["g"].bounds
        diag = math.hypot((b[2] - b[0]) * math.cos(math.radians((b[1] + b[3]) / 2)), b[3] - b[1])
        tol = max(diag / 600, 0.00008); k = min(50000, max(100, int(round(2.5 / tol, -1))))
        x = []
        for si, s in sorted(u["st"].items()): x += [si, s]
        o = {"i": u["id"], "n": u["name"], "l": u["depth"], "s": u["sid"], "b": [round(b[0], 3), round(b[2], 3), round(b[1], 3), round(b[3], 3)],
             "k": k, "g": enc_geom(u["g"], k, tol), "h": len(kids.get(u["id"], [])), "a": round(u["km2"], 1), "x": x}
        if u["iso"]: o["c"] = u["iso"]
        if u.get("off"): o["o"] = u["off"]
        if u["type"]: o["t"] = u["type"]
        return o
    search = []
    n_files = 0
    lv_of = {d: lv for d, lv in enumerate(order, 1)}
    for pid, us in kids.items():
        us.sort(key=lambda u: fold(u["name"]))
        arr = [unit_json(u, lv_of[u["depth"]]) for u in us]
        if pid == root_id:
            b0 = g0.bounds
            diag0 = math.hypot(b0[2] - b0[0], b0[3] - b0[1]); t0q = max(min(diag0, 60) / 600, 0.002); k0 = max(100, int(round(2.5 / t0q, -1)))
            doc = {"iso3": iso3, "cc": cc, "name": meta["name"], "levels": levels, "b": [round(b0[0], 3), round(b0[2], 3), round(b0[1], 3), round(b0[3], 3)],
                   "k": k0, "g": enc_geom(g0, k0, t0q, 5), "a": round(km2(g0)),
                   "x": sum(([si, 4 if si in rec_c else 2] for si in sorted(cand0)), []), "kids": arr}
            fn = os.path.join(d_out, "root.json")
        else:
            doc = {"p": pid, "kids": arr}
            fn = os.path.join(d_out, fnv(pid) + ".json")
        with open(fn, "w", encoding="utf-8") as f: json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        n_files += 1
        for u in us:
            chain = []; p = u["parent"]
            while p is not None: chain.append(p["name"]); p = p["parent"]
            search.append([u["name"], iso3, u["id"], u["depth"], ", ".join(chain)])
    no_kids = not kids
    if no_kids:
        b0 = g0.bounds
        doc = {"iso3": iso3, "cc": cc, "name": meta["name"], "levels": [], "b": [round(b0[0], 3), round(b0[2], 3), round(b0[1], 3), round(b0[3], 3)],
               "k": 200, "g": enc_geom(g0, 200, 0.008, 5), "a": round(km2(g0)), "x": sum(([si, 4 if si in rec_c else 2] for si in sorted(cand0)), []), "kids": []}
        with open(os.path.join(d_out, "root.json"), "w", encoding="utf-8") as f: json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    summary = {"cc": cc, "name": meta["name"], "levels": [{k: v for k, v in l.items() if k in ("d", "t", "tp", "n", "nest", "lic", "src", "year", "upd", "url", "adm")} for l in levels],
               "files": n_files, "secs": round(time.time() - t0, 1)}
    return iso3, (summary, search)

# ---- main ---------------------------------------------------------------------------------------
def main():
    cache = sys.argv[1]; only = set(sys.argv[2:])
    over = os.path.join(cache, "official")  # official sources that replace geoBoundaries (tools/admin_sources/)
    os.makedirs(cache, exist_ok=True)
    allp = os.path.join(cache, "all.json")
    if not os.path.exists(allp):
        urllib.request.urlretrieve(API, allp)
    meta_all = json.load(open(allp))
    cards, iso = load_app()
    sids = [c["id"] for c in cards]; sidx = {s: i for i, s in enumerate(sids)}
    name_of = {}
    for n, code in iso.items(): name_of.setdefault(code, n)
    # species recorded per country code (the app's lower-case codes)
    rec_country = {}
    for c in cards:
        for n in c["countries"]:
            code = iso.get(n)
            if code: rec_country.setdefault(code, set()).add(sidx[c["id"]])
    # the app's own state/province shapes and the species recorded in each
    import build_species as B
    import tempfile
    _, _, region = B.world_map(os.path.join(tempfile.mkdtemp(), "w.svg"))
    prov_species = {}
    for c in cards:
        for p in c["provinces"]:
            k, _, nm = p.partition(":"); prov_species.setdefault((k.lower(), nm), set()).add(sidx[c["id"]])
        for s in c["states"]:
            prov_species.setdefault(("us", s), set()).add(sidx[c["id"]])
    gard_ids = []
    for s in sids:
        p = os.path.join(ROOT, "data", "ranges", s + ".json")
        if os.path.exists(p):
            with open(p) as f: head = f.read(20)
            if '"s":"g"' in head: gard_ids.append(s)
    countries = {}
    for x in meta_all:
        i3 = x["boundaryISO"]; lv = int(x["boundaryType"][3:])
        if lv > 5: continue
        e = countries.setdefault(i3, {"levels": set(), "canon": {}, "src": {}, "lic": {}, "year": {}, "upd": {}, "url": {}})
        e["levels"].add(lv); e["canon"][lv] = x.get("boundaryCanonical", ""); e["src"][lv] = x.get("boundarySource", "")
        e["lic"][lv] = x.get("boundaryLicense", ""); e["year"][lv] = x.get("boundaryYearRepresented", ""); e["upd"][lv] = x.get("sourceDataUpdateDate", "")
        e["url"][lv] = x.get("boundarySourceURL", "")
    jobs = []
    app_prov = {}
    for i3, e in sorted(countries.items()):
        if only and i3 not in only: continue
        pc = pycountry.countries.get(alpha_3=i3)
        cc = (pc.alpha_2.lower() if pc else {"XKX": "xk"}.get(i3, "")).lower()
        if not cc: continue
        e["cc"] = cc
        e["name"] = name_of.get(cc) or (pc.name if pc else i3)
        # the app's shapes for this country as shapely geometries + species
        shapes = region.provinces(cc) or {}
        ap = {}
        for nm, s in shapes.items():
            polys = []
            for ring in s["rings"]:
                if len(ring) >= 3:
                    try: polys.append(gfix(Polygon(ring)))
                    except Exception: pass
            polys = [p for p in polys if p is not None]
            if not polys: continue
            sps = set(prov_species.get((cc, nm), set()))
            for a in s["also"]: sps |= prov_species.get((cc, a), set())
            ap[nm] = (shapely.unary_union(polys), sps)
        app_prov[cc] = ap
        jobs.append((i3, e))
    state = {"cache": cache, "over": over, "gard_ids": gard_ids, "sidx": sidx, "gard_set": {sidx[s] for s in gard_ids}, "rec_country": rec_country, "app_prov": app_prov}
    os.makedirs(OUT, exist_ok=True)
    # big countries first, so the pool stays busy
    weight = lambda j: -sum(int(x["admUnitCount"]) for x in meta_all if x["boundaryISO"] == j[0] and x["boundaryType"] != "ADM0")
    jobs.sort(key=weight)
    idx = {}; search = []
    with Pool(int(os.environ.get("JOBS", "4")), initializer=init_worker, initargs=(state,)) as pool:
        for i3, res in pool.imap_unordered(build_country, jobs):
            if not res: print("skip", i3, flush=True); continue
            summ, srch = res
            idx[i3] = summ; search += srch
            print(i3, summ["files"], "files", [(l["t"], l["n"], l.get("nest")) for l in summ["levels"]], summ["secs"], "s", flush=True)
    # merge with an earlier partial build's index
    ip = os.path.join(OUT, "index.json")
    if only and os.path.exists(ip):
        old = json.load(open(ip))
        for k, v in old["countries"].items(): idx.setdefault(k, v)
    index = {"v": 1, "built": time.strftime("%Y-%m-%d"), "species": sids,
             "source": {"name": "geoBoundaries (gbOpen)", "url": "https://www.geoboundaries.org", "cite": "Runfola, D. et al. (2020) geoBoundaries: A global database of political administrative boundaries. PLoS ONE 15(4): e0231866",
                        "ranges": "GARD 1.7 expert range maps (Roll et al. 2017; Caetano et al. 2022), CC0"},
             "countries": dict(sorted(idx.items()))}
    with open(ip, "w", encoding="utf-8") as f: json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
    # search index by the first two letters of the folded name
    sd = os.path.join(OUT, "s"); os.makedirs(sd, exist_ok=True)
    buckets = {}
    if only:
        for fn in os.listdir(sd):
            for row in json.load(open(os.path.join(sd, fn))):
                if row[1] not in only: search.append(row)
    for row in search:
        f = fold(row[0]).replace(" ", "")
        key = (f[:2] if len(f) >= 2 else (f + "_")[:2]) or "__"
        buckets.setdefault(key, []).append(row)
    for fn in os.listdir(sd): os.remove(os.path.join(sd, fn))
    split = []
    for k in list(buckets):
        rows = buckets[k]
        if len(json.dumps(rows, ensure_ascii=False)) > 250000:
            split.append(k); del buckets[k]
            for row in rows:
                f = fold(row[0]).replace(" ", ""); k3 = (f + "__")[:3]
                buckets.setdefault(k3, []).append(row)
    index["split"] = sorted(split)
    with open(ip, "w", encoding="utf-8") as f: json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
    for k, rows in buckets.items():
        rows.sort(key=lambda r: (r[3], fold(r[0])))
        with open(os.path.join(sd, k + ".json"), "w", encoding="utf-8") as f: json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
    print("done", len(idx), "countries,", len(search), "units")

if __name__ == "__main__":
    main()
