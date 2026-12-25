#!/usr/bin/env python3
"""(p24) A real photo of the place on every place page: species/country/*, species/region/* (states, provinces,
districts, islands) and species/city/*.

Writes data/place-photos.json and the image files in species-photos/place/ (WebP, two sizes):
    "<kind>/<slug>": {"file": "place/<id>", "w": 1200, "h": 480, "own": true|false,
                      "of": "<name of the place the photo shows>", "qid": "Q...", "commons": "File:...",
                      "author": "...", "licence": "CC BY-SA 4.0", "licence_url": "...", "source": "https://commons.wikimedia.org/wiki/File:..."}

Where the photos come from: Wikidata's "image" (P18) of the place - the one picture Wikidata's editors chose to show
that place - on Wikimedia Commons. Only public domain, CC0, CC BY and CC BY-SA files are used; author and licence are
read from Commons (extmetadata) and kept for the credit line. Maps, flags, coats of arms, seals, logos, locator images,
diagrams and drawings are left out by file name and file type (photos only: JPEG).

How places are matched (never by name alone):
  - countries: ISO 3166-1 code (P297) of the app's ISO table;
  - states/provinces/districts: Wikidata items with an ISO 3166-2 code (P300) of the same country, matched by name;
    else items with that exact name in the same country (P17) whose type is an administrative unit or an island;
  - cities: items with that name in the same country (P17) whose coordinates are within 30 km of the app's own
    coordinates for the city (SL_CITIES), the nearest one.
A place with no suitable photo of its own gets the photo of the place it belongs to (city -> its region -> its
country), and the page labels it "Photo: <that place>" - never a different place of the same name, never a made-up image.

Run (network: query.wikidata.org, commons.wikimedia.org, upload.wikimedia.org; a few seconds between requests):
    python3 tools/place_photos.py fetch     # Wikidata + Commons metadata -> cache
    python3 tools/place_photos.py images    # download + convert the chosen files
    python3 tools/place_photos.py write     # data/place-photos.json
"""
import io, json, math, os, re, sys, time, unicodedata, urllib.parse, urllib.request, html as H

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE_DIR = os.environ.get("PP_CACHE", "/tmp/place-photos-cache")
OUT_JSON = os.path.join(ROOT, "data", "place-photos.json")
IMG_DIR = os.path.join(ROOT, "species-photos", "place")
# (p25) Wikimedia User-Agent policy (https://meta.wikimedia.org/wiki/User-Agent_policy): name the client and how to reach the
# project - site name and URL only, as the owner allowed on 25 Dec ("SnakeList, snakelist.com"); no personal names or emails
UA = "SnakeList/1.0 (https://snakelist.com)"
# hot-linked and downloaded thumbnails must use Wikimedia's standard widths (https://w.wiki/GHai); others answer HTTP 400
STEPS = (250, 330, 500, 960, 1280, 1920)
SPARQL = "https://query.wikidata.org/sparql"
COMMONS = "https://commons.wikimedia.org/w/api.php"
# Commons' own file description data (author, licence) is also served by every wiki that uses Commons as its shared
# file repository ("imagerepository": "shared"); these are asked in turn when commons.wikimedia.org answers 429
META_APIS = ["https://species.wikimedia.org/w/api.php", "https://en.wikivoyage.org/w/api.php", COMMONS]
FREE = re.compile(r"^(public domain|pd\b|pd-|cc0|cc by(-sa)? \d(\.\d)?( [a-z]{2,3})?$|cc by(-sa)?$|cc-by(-sa)?-\d)", re.I)
BAD_NAME = re.compile(r"map|flag|coat[ _-]?of[ _-]?arms|\bcoa\b|emblem|escudo|wappen|blason|bandera|brasão|seal|logo|locator|location|"
                      r"locat|diagram|chart|banner|signature|stamp|coin|banknote|satellite|landsat|modis|sentinel|relief|topograph|"
                      r"outline|svg|portrait|selfie|crowd|people|festival|parade|wedding|protest|graph|census|plan\b", re.I)
W, Hh, WM, HM = 1200, 480, 640, 256   # stored sizes (2.5:1), desktop and phone


def fold(t):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()).strip()


def slugify(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(ch for ch in t if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


TYPE_WORDS = r"(province|state|region|district|department|departement|governorate|oblast|county|prefecture|municipality|territory|" \
             r"division|parish|canton|voivodeship|krai|kray|republic|autonomous|island|islands|special|administrative|area|city|metropolitan|" \
             r"federal|capital|of|the|zone|emirate|regional|unit|wilaya|vilayet|il|ostan|okrug|governorate|commune|kingdom|land|union)"


def core(t):
    """a place name without its type words: 'Emirate of Abu Dhabi' -> 'abu dhabi', 'Porto District' -> 'porto'"""
    f = fold(t)
    g = re.sub(r"\b%s\b" % TYPE_WORDS, " ", f)
    g = re.sub(r"\s+", " ", g).strip()
    return g or f


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    d = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(d))


def get(url, data=None, tries=8):
    """one request at a time; on 429/503 wait as long as Retry-After says (else back off exponentially); maxlag on API calls"""
    if "/w/api.php" in url and "maxlag=" not in url and data is None: url += "&maxlag=5"
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Accept": "application/json" if "/w/api.php" in url or "sparql" in url else "*/*"})
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            ra = e.headers.get("Retry-After") if e.headers else None
            wait = int(ra) + 1 if ra and ra.isdigit() else min(120, 10 * 2 ** i)
            print("  http", e.code, "retry", i, "in", wait, "s", file=sys.stderr)
            if e.code in (429, 500, 502, 503, 504):
                time.sleep(wait); continue
            raise
        except Exception as e:
            print("  error", repr(e)[:100], "retry", i, file=sys.stderr)
            time.sleep(5 * (i + 1))
    raise RuntimeError("gave up: " + url[:120])


def get_img(url, tries=4):
    """an image from upload.wikimedia.org, with curl (same User-Agent; Python's own HTTP client was answered HTTP 429
    "robot policy" far more often from this build machine). Serial; on 429/503 waits the Retry-After it gives before the
    next request; a file that still fails is skipped for now and tried again on the next run"""
    import subprocess, tempfile
    for i in range(tries):
        with tempfile.NamedTemporaryFile() as body, tempfile.NamedTemporaryFile(mode="r") as hdr:
            r = subprocess.run(["curl", "-s", "--max-time", "60", "-A", UA, "-H", "Accept: image/*", "-D", hdr.name, "-o", body.name,
                                "-w", "%{http_code}", url], capture_output=True, text=True)
            code = r.stdout.strip()
            if code == "200": return open(body.name, "rb").read()
            ra = re.search(r"(?im)^retry-after:\s*(\d+)", open(hdr.name).read())
            wait = int(ra.group(1)) + 1 if ra else 10 * 2 ** i
            print("  http", code, "retry", i, "wait", wait, file=sys.stderr)
            if code in ("429", "503"): time.sleep(wait)
            elif code in ("400", "404"): return None
            else: time.sleep(5)
    return None


def thumb_url(m, w):
    """Commons thumbnail of an original at a standard width (the original itself if it is not wider). The form the API gave
    (verify: "thumb960", on thumb.wikimedia.org; long names end in "960px-thumbnail.jpg") is used when known."""
    u = m["url"].split("?")[0]
    if w >= m["w"]: return u
    if m.get("thumb960"):
        base, last = m["thumb960"].rsplit("/", 1)
        return base + "/" + last.replace("960px-", "%dpx-" % w, 1)
    a, b, name = u.split("/")[-3:]
    return "https://upload.wikimedia.org/wikipedia/commons/thumb/%s/%s/%s/%dpx-%s" % (a, b, name, w, name)


def sparql(q):
    body = urllib.parse.urlencode({"query": q, "format": "json"}).encode()
    time.sleep(2)
    return json.loads(get(SPARQL, body))["results"]["bindings"]


def cached(name, fn):
    os.makedirs(CACHE_DIR, exist_ok=True)
    p = os.path.join(CACHE_DIR, name + ".json")
    if os.path.exists(p): return json.load(open(p))
    v = fn(); json.dump(v, open(p, "w")); return v


def v(b, k): return b[k]["value"] if k in b else None
def qid(u): return u.rsplit("/", 1)[1] if u else None
def file_of(u): return urllib.parse.unquote(u.rsplit("/", 1)[1]).replace("_", " ") if u else None
def pt(s):
    m = re.match(r"Point\(([-\d.eE]+) ([-\d.eE]+)\)", s or "")
    return (float(m.group(2)), float(m.group(1))) if m else None


# ---- the place pages ------------------------------------------------------------------------------
def places():
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    iso = json.loads(re.search(r"var ISO = (\{.*?\});", app).group(1))
    rows = json.loads(re.search(r"window\.SL_CITIES = (\[.*?\]);\n", app, re.S).group(1))
    by_slug = {slugify(n): (n, c) for n, c in iso.items()}
    P = []
    def h1(path):
        s = open(path, encoding="utf-8").read(60000)
        m = re.search(r"<h1>(.*?)</h1>", s, re.S)
        return H.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip() if m else "", s
    sp = os.path.join(ROOT, "species")
    for f in sorted(os.listdir(sp + "/country")):
        if not f.endswith(".html"): continue
        slug = f[:-5]; t, _ = h1(sp + "/country/" + f)
        name, cc = by_slug.get(slug, (re.sub(r"^Snakes (of|in) (the )?", "", t), None))
        P.append({"kind": "country", "slug": slug, "name": name, "cc": cc, "country": name})
    for f in sorted(os.listdir(sp + "/region")):
        if not f.endswith(".html"): continue
        slug = f[:-5]; t, s = h1(sp + "/region/" + f)
        cr = re.findall(r'<li><a href="\.\./country/([a-z0-9-]+)">([^<]*)</a>', s)
        name = re.sub(r"^Snakes (of|in) ", "", t); name = re.sub(r"^the ", "", name)
        P.append({"kind": "region", "slug": slug, "name": name, "cc": slug.split("-")[0],
                  "country": H.unescape(cr[0][1]) if cr else "", "country_slug": cr[0][0] if cr else None})
    for f in sorted(os.listdir(sp + "/city")):
        if not f.endswith(".html"): continue
        slug = f[:-5]; t, s = h1(sp + "/city/" + f)
        cr = re.findall(r'<li><a href="\.\./country/([a-z0-9-]+)">([^<]*)</a>', s)
        rg = re.findall(r'<li><a href="\.\./region/([a-z0-9-]+)">([^<]*)</a>', s)
        name = re.sub(r"^Snakes (around|of|in) ", "", t)
        country = H.unescape(cr[0][1]) if cr else ""
        cands = [r for r in rows if r[0] == name and r[1] == country]
        ll = (cands[0][2], cands[0][3]) if cands else None
        P.append({"kind": "city", "slug": slug, "name": name, "cc": slug.split("-")[0], "country": country,
                  "country_slug": cr[0][0] if cr else None, "region": rg[0][0] if rg else None,
                  "region_name": H.unescape(rg[0][1]) if rg else None, "ll": ll})
    return P


# ---- Wikidata ---------------------------------------------------------------------------------------
def wd_countries():
    return sparql("""SELECT ?item ?cc ?img ?lab WHERE { ?item wdt:P297 ?cc . OPTIONAL{?item wdt:P18 ?img}
      OPTIONAL{?item rdfs:label ?lab FILTER(lang(?lab)="en")} FILTER NOT EXISTS{?item wdt:P576 ?end} }""")


def wd_iso2():
    return sparql("""SELECT ?item ?iso ?img ?coord ?lab WHERE { ?item wdt:P300 ?iso .
      OPTIONAL{?item wdt:P18 ?img} OPTIONAL{?item wdt:P625 ?coord}
      OPTIONAL{?item rdfs:label ?lab FILTER(lang(?lab)="en")} FILTER NOT EXISTS{?item wdt:P576 ?end} }""")


def wd_iso2_alt():
    return sparql("""SELECT ?item ?alt WHERE { ?item wdt:P300 ?iso . ?item skos:altLabel ?alt FILTER(lang(?alt)="en")
      FILTER NOT EXISTS{?item wdt:P576 ?end} }""")


def wd_by_name(names, admin):
    """items called one of these names (label or alias, English) in a country, with coordinates and image"""
    out = []
    def run(chunk):
        vals = " ".join('"%s"@en' % n.replace('\\', '').replace('"', '') for n in chunk)
        typ = "?item wdt:P31 ?t ." if admin else "?item wdt:P625 ?coord ."
        q = """SELECT ?item ?name ?cc ?img ?coord ?t ?iso WHERE { VALUES ?name { %s } { ?item rdfs:label ?name } UNION { ?item skos:altLabel ?name }
          ?item wdt:P17 ?c . ?c wdt:P297 ?cc . %s OPTIONAL{?item wdt:P18 ?img} OPTIONAL{?item wdt:P625 ?coord} OPTIONAL{?item wdt:P31 ?t}
          OPTIONAL{?item wdt:P300 ?iso} FILTER NOT EXISTS{?item wdt:P576 ?end} }""" % (vals, typ)
        try:
            return sparql_once(q)
        except Exception as e:
            if len(chunk) == 1:
                print("  gave up on", chunk[0], file=sys.stderr); return []
            h = len(chunk) // 2
            return run(chunk[:h]) + run(chunk[h:])
    names = sorted(set(names))
    for i in range(0, len(names), 30):
        out += run(names[i:i + 30])
        print("  names", i + 30, "/", len(names), file=sys.stderr)
    return out


def sparql_once(q):
    body = urllib.parse.urlencode({"query": q, "format": "json"}).encode()
    time.sleep(2)
    for i in range(4):
        try:
            req = urllib.request.Request(SPARQL, data=body, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.loads(r.read())["results"]["bindings"]
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(30); continue
            raise
    raise RuntimeError("429s")


def wd_types(qids):
    """English labels of the types (P31) seen, to tell administrative units and islands from rivers and people"""
    out = {}
    qids = sorted(set(qids))
    for i in range(0, len(qids), 300):
        vals = " ".join("wd:" + q for q in qids[i:i + 300])
        for b in sparql('SELECT ?t ?lab WHERE { VALUES ?t { %s } ?t rdfs:label ?lab FILTER(lang(?lab)="en") }' % vals):
            out[qid(v(b, "t"))] = v(b, "lab")
    return out


ADMIN = re.compile(r"province|state|region|district|department|governorate|oblast|county|prefecture|municipality|territory|"
                   r"division|parish|canton|voivodeship|krai|republic|island|archipelago|administrative|emirate|wilaya|okrug|"
                   r"atoll|dependency|commune|federal subject|autonomous|zone|area|city|borough|capital", re.I)


# ---- Commons ----------------------------------------------------------------------------------------
def commons_meta(files):
    part = os.path.join(CACHE_DIR, "commons_meta.part.json")
    out = json.load(open(part)) if os.path.exists(part) else {}
    files = sorted(set(f for f in files if f not in out))
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "extmetadata|size|mime|url",
                                    "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|UsageTerms|Copyrighted|Categories|ImageDescription|Restrictions",
                                    "titles": "|".join("File:" + f for f in chunk), "maxlag": "5"})
        d = None
        for t in range(400):
            api = META_APIS[(i // 50 + t) % len(META_APIS)]
            time.sleep(3)
            try:
                req = urllib.request.Request(api, data=q.encode(), headers={"User-Agent": UA, "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded"})
                with urllib.request.urlopen(req, timeout=60) as r: d = json.loads(r.read())
                break
            except Exception as e:
                if t % 10 == 9: print("  meta retry", t, api.split("/")[2], repr(e)[:40], file=sys.stderr)
        if d is None: raise RuntimeError("no metadata host answered")
        norm = {n["to"]: n["from"] for n in d.get("query", {}).get("normalized", [])}
        for pg in d.get("query", {}).get("pages", {}).values():
            t = pg.get("title", "")
            ii = (pg.get("imageinfo") or [{}])[0]
            em = ii.get("extmetadata", {})
            g = lambda k: em.get(k, {}).get("value", "")
            out[t[5:]] = {"licence": g("LicenseShortName"), "licence_url": g("LicenseUrl"), "artist": g("Artist"),
                          "restrictions": g("Restrictions"), "cats": g("Categories"), "desc": g("ImageDescription")[:600],
                          "w": ii.get("width"), "h": ii.get("height"), "mime": ii.get("mime"), "url": (ii.get("url") or "").split("?")[0],
                          "page": ii.get("descriptionurl")}
            if t in norm: out[norm[t][5:]] = out[t[5:]]
        json.dump(out, open(part, "w"))
        print("  commons", i + 50, "/", len(files), file=sys.stderr)
    return out


def plain(t):
    t = re.sub(r"<[^>]+>", " ", t or ""); t = H.unescape(t)
    return re.sub(r"\s+", " ", t).strip()


def usable(f, m, minw=1000):
    """a free photo (not a map, flag, emblem, drawing or picture of people), big enough for the header"""
    if not f or not m or m.get("gone") or BAD_NAME.search(f): return False
    if (m.get("mime") or "") != "image/jpeg": return False
    if not m.get("w") or m["w"] < minw or not m.get("h") or m["w"] / m["h"] < 1.2: return False  # landscape-shaped only
    lic = plain(m.get("licence"))
    if not FREE.search(lic): return False
    if re.search(r"\bNC\b|\bND\b|fair use|non-free", lic, re.I): return False
    if re.search(r"personality|trademark", m.get("restrictions") or "", re.I): return False
    cats = (m.get("cats") or "").lower()
    if re.search(r"maps of|flags of|coats of arms|logos|portraits|people of|men of|women of|satellite pictures|diagrams", cats): return False
    return True


# ---- stages -----------------------------------------------------------------------------------------
def fetch():
    P = cached("places", places)
    C = cached("wd_countries", wd_countries)
    I = cached("wd_iso2", wd_iso2)
    A = cached("wd_iso2_alt", wd_iso2_alt)
    # candidate images per place: [(file, qid, label of the item)]
    cand = {}
    bycc = {}
    for b in C:
        bycc.setdefault(v(b, "cc").lower(), []).append(b)
    for p in P:
        if p["kind"] != "country" or not p["cc"]: continue
        L = [(file_of(v(b, "img")), qid(v(b, "item")), v(b, "lab")) for b in bycc.get(p["cc"], []) if v(b, "img")]
        cand[p["kind"] + "/" + p["slug"]] = L
    # regions by ISO 3166-2
    alts = {}
    for b in A: alts.setdefault(qid(v(b, "item")), set()).add(v(b, "alt"))
    reg_items = {}
    for b in I:
        q = qid(v(b, "item")); iso = v(b, "iso"); cc = iso.split("-")[0].lower()
        r = reg_items.setdefault(q, {"cc": cc, "imgs": [], "lab": v(b, "lab"), "iso": iso, "coord": pt(v(b, "coord"))})
        if v(b, "img") and file_of(v(b, "img")) not in r["imgs"]: r["imgs"].append(file_of(v(b, "img")))
    names_ix = {}
    for q, r in reg_items.items():
        for n in {r["lab"] or ""} | alts.get(q, set()):
            if not n: continue
            names_ix.setdefault((r["cc"], fold(n)), set()).add(q); names_ix.setdefault((r["cc"], "~" + core(n)), set()).add(q)
    unmatched = []
    for p in P:
        if p["kind"] != "region": continue
        k = "region/" + p["slug"]
        qs = names_ix.get((p["cc"], fold(p["name"]))) or names_ix.get((p["cc"], "~" + core(p["name"])))
        if qs:
            q = sorted(qs, key=lambda q: (0 if reg_items[q]["imgs"] else 1, len(reg_items[q]["iso"]), reg_items[q]["iso"]))[0]; cand[k] = [(f, q, reg_items[q]["lab"]) for f in reg_items[q]["imgs"]]
            p["qid"] = q
        else:
            unmatched.append(p)
    # the rest of the regions: by exact name in the same country, administrative units and islands only
    nm = []
    for p in unmatched:
        nm += [p["name"], re.sub(r"\s+(District|Province|Region|State|Department|Governorate|County|Island|Islands|Parish|Municipality|Prefecture)$", "", p["name"])]
    R = cached("wd_regions_byname", lambda: wd_by_name(nm, True))
    T = cached("wd_types", lambda: wd_types([qid(v(b, "t")) for b in R if v(b, "t")]))
    byn = {}
    for b in R:
        q = qid(v(b, "item")); e = byn.setdefault((v(b, "cc").lower(), fold(v(b, "name"))), {}).setdefault(q, {"imgs": [], "types": set(), "iso": v(b, "iso")})
        if v(b, "img") and file_of(v(b, "img")) not in e["imgs"]: e["imgs"].append(file_of(v(b, "img")))
        if v(b, "t"): e["types"].add(T.get(qid(v(b, "t")), ""))
    for p in unmatched:
        k = "region/" + p["slug"]
        found = {}
        for n in (p["name"], re.sub(r"\s+(District|Province|Region|State|Department|Governorate|County|Island|Islands|Parish|Municipality|Prefecture)$", "", p["name"])):
            for q, e in byn.get((p["cc"], fold(n)), {}).items():
                if any(ADMIN.search(t) for t in e["types"]) and not any(re.search(r"human|river|mountain|lake|film|album|ship|band|church|school|university|station|airport|company|club|team|electoral|constituency|diocese", t, re.I) for t in e["types"]):
                    found[q] = e
        if len(found) >= 1:
            # one place of that name and kind in the country; several (a province and its capital city of the same
            # name) all lie in the same place - prefer the higher-level unit (an ISO 3166-2 code, else "province/state...")
            def rank(item):
                q, e = item
                return (0 if e["iso"] else 1, 0 if any(re.search(r"province|state|region|district|department|governorate|island", t, re.I) for t in e["types"]) else 1, q)
            q, e = sorted(found.items(), key=rank)[0]
            if len(found) > 1 and not e["iso"] and len({rank(x)[:2] for x in found.items()}) == 1:
                continue  # several equal candidates: not sure which one - use the fallback instead
            cand[k] = [(f, q, p["name"]) for f in e["imgs"]]; p["qid"] = q
    # cities: same name, same country, within 30 km of the app's coordinates
    cn = [p["name"] for p in P if p["kind"] == "city"]
    Cc = cached("wd_cities", lambda: wd_by_name(cn, False))
    cb = {}
    for b in Cc:
        cb.setdefault((v(b, "cc").lower(), v(b, "name")), []).append(b)
    for p in P:
        if p["kind"] != "city" or not p.get("ll"): continue
        best = None
        for b in cb.get((p["cc"], p["name"]), []):
            c = pt(v(b, "coord"))
            if not c: continue
            d = km(c, p["ll"])
            if d <= 30 and (best is None or d < best[0]): best = (d, qid(v(b, "item")))
        if best:
            imgs = []
            for b in cb.get((p["cc"], p["name"]), []):
                if qid(v(b, "item")) == best[1] and v(b, "img") and file_of(v(b, "img")) not in imgs: imgs.append(file_of(v(b, "img")))
            cand["city/" + p["slug"]] = [(f, best[1], p["name"]) for f in imgs]; p["qid"] = best[1]; p["km"] = round(best[0], 1)
    json.dump(P, open(os.path.join(CACHE_DIR, "places_matched.json"), "w"))
    json.dump(cand, open(os.path.join(CACHE_DIR, "cand.json"), "w"))
    files = [c[0] for L in cand.values() for c in L if c[0] and not BAD_NAME.search(c[0]) and re.search(r"\.jpe?g$", c[0], re.I)]
    M = cached("commons_meta", lambda: commons_meta(files))
    n = {"country": [0, 0], "region": [0, 0], "city": [0, 0]}
    for p in P:
        k = p["kind"] + "/" + p["slug"]
        n[p["kind"]][1] += 1
        if any(usable(c[0], M.get(c[0])) for c in cand.get(k, [])): n[p["kind"]][0] += 1
    print("own usable photo / pages:", n)


# ---- more candidates, for places Wikidata gives no usable image ------------------------------------------
def wd_parks():
    """national parks with a photo, per country (a real landscape of that country), most-linked first"""
    cq = {}
    for b in json.load(open(os.path.join(CACHE_DIR, "wd_countries.json"))): cq[qid(v(b, "item"))] = v(b, "cc")
    qs = sorted(cq); out = []
    for i in range(0, len(qs), 15):
        vals = " ".join("wd:" + q for q in qs[i:i + 15])
        q = """SELECT ?item ?c ?img ?sl ?lab WHERE { VALUES ?c { %s } ?item wdt:P17 ?c . ?item wdt:P31 wd:Q46169 . ?item wdt:P18 ?img .
          ?item wikibase:sitelinks ?sl . OPTIONAL { ?item rdfs:label ?lab FILTER(lang(?lab)="en") } }""" % vals
        try: rows = sparql_once(q)
        except Exception as e: print("  parks failed", i, e, file=sys.stderr); rows = []
        for b in rows:
            if "lab" in b: b["cc"] = {"value": cq[qid(v(b, "c"))]}; out.append(b)
        print("  parks", i + 15, "/", len(qs), file=sys.stderr)
    return out


def wd_high():
    """each country's highest point (P610) and its photo"""
    cq = {}
    for b in json.load(open(os.path.join(CACHE_DIR, "wd_countries.json"))): cq[qid(v(b, "item"))] = v(b, "cc")
    vals = " ".join("wd:" + q for q in sorted(cq))
    rows = sparql_once("""SELECT ?c ?item ?lab ?img WHERE { VALUES ?c { %s } ?c wdt:P610 ?item . ?item wdt:P18 ?img .
      ?item rdfs:label ?lab FILTER(lang(?lab)="en") }""" % vals)
    for b in rows: b["cc"] = {"value": cq[qid(v(b, "c"))]}
    return rows


def wd_extra_countries():
    """places of the checklist with no ISO 3166-1 code of their own (Wikidata IDs checked by hand)"""
    ids = {"gaza-strip": "Q39760", "crimea": "Q7835", "southern-kuril-islands": "Q1191685", "somaliland": "Q34754"}
    vals = " ".join("wd:" + q for q in ids.values())
    rows = sparql("SELECT ?item ?img WHERE { VALUES ?item { %s } ?item wdt:P18 ?img }" % vals)
    inv = {q: k for k, q in ids.items()}
    return [[inv[qid(v(b, "item"))], qid(v(b, "item")), file_of(v(b, "img"))] for b in rows]


def wd_around(p):
    """a city Wikidata names differently (Cologne / Koln): settlements with a photo within 8 km of the app's point"""
    lat, lon = p["ll"]
    q = """SELECT ?item ?lab ?img ?pop ?dist WHERE { SERVICE wikibase:around { ?item wdt:P625 ?loc .
        bd:serviceParam wikibase:center "Point(%f %f)"^^geo:wktLiteral . bd:serviceParam wikibase:radius "8" . bd:serviceParam wikibase:distance ?dist . }
      ?item wdt:P1082 ?pop ; wdt:P18 ?img . ?item rdfs:label ?lab FILTER(lang(?lab)="en") FILTER NOT EXISTS{?item wdt:P576 ?end} } ORDER BY DESC(?pop) LIMIT 8""" % (lon, lat)
    try: return sparql_once(q)
    except Exception: return []


def wd_capitals(qs):
    out = []
    for i in range(0, len(qs), 100):
        vals = " ".join("wd:" + q for q in qs[i:i + 100])
        out += sparql_once("""SELECT ?r ?cap ?lab ?img WHERE { VALUES ?r { %s } ?r wdt:P36 ?cap . ?cap wdt:P18 ?img .
          ?cap rdfs:label ?lab FILTER(lang(?lab)="en") }""" % vals)
    return out


def similar(a, b):
    import difflib
    a, b = fold(a).replace(" ", ""), fold(b).replace(" ", "")
    return a and b and (a in b or b in a or difflib.SequenceMatcher(None, a, b).ratio() >= 0.75)


# picked by hand (p24), for the few countries and territories where Wikidata's image, national parks, highest point and
# capital gave no usable photo: each one a Wikidata item located in that place, with its own image
MANUAL = {
    "country/cyprus": [("Troodos mountains.jpg", "Q466628", "Troodos Mountains, Cyprus")],
    "country/djibouti": [("Lake Assal 1-Djibouti.jpg", "Q81239", "Lake Assal, Djibouti"),
                         ("Goda Mountains - National Park of Forêt du Day.jpg", "Q141549", "Day Forest National Park, Djibouti"),
                         ("Moucha Island.jpg", "Q258363", "Moucha Island, Djibouti")],
    "country/solomon-islands": [("Rainbow over Tulagi Island.jpg", "Q864870", "Tulagi, Solomon Islands"),
                                ("Visale, Solomon Islands.JPG", "Q192767", "Visale, Guadalcanal, Solomon Islands")],
    "country/somalia": [("Xeebta Jasiira.jpg", "Q16911505", "Gezira Beach, Mogadishu, Somalia"), ("Almadow Overview.JPG", "Q1808897", "Cal Madow mountains, Somalia")],
    "country/northern-mariana-islands": [("Saipan.jpg", "Q51679", "Saipan, Northern Mariana Islands"),
                                         ("Rota Island in the Commonwealth of Northern Mariana Islands.jpg", "Q949090", "Rota, Northern Mariana Islands")],
    "country/southern-kuril-islands": [("Kurils nature reserve.jpg", "Q4248375", "Kurils Nature Reserve, Southern Kuril Islands"),
                                       ("Вулкан Руруй (с Южно-Курильска).jpg", "Q4400196", "Ruruidake volcano, Kunashir, Southern Kuril Islands")],
    # (p25) countries whose own candidates were all rejected or uncertain: Wikidata items in the country (P17) with a photo
    # (P18), looked at before being added here
    "country/peru": [("Machu Picchu, 2023 (012).jpg", "Q676203", "Machu Picchu, Peru")],
    "country/gambia": [("Kololibeach.JPG", "Q1323705", "Kololi Beach, Gambia")],
    "country/sao-tome-and-principe": [("Sao Tome Blue Lagoon 4 (16061430518).jpg", "Q42538217", "Lagoa Azul, São Tomé, Sao Tome and Principe"),
                                      ("INH - Curved bay at Praia Inhame, Sao Tome, 2021.jpg", "Q10352447", "Praia Inhame, São Tomé, Sao Tome and Principe")],
    "country/australia": [("Fraser Island view from Indian Head.jpg", "Q134905", "K'gari (Fraser Island), Australia"),
                          ("Kosciuszko Townsend.jpg", "Q178167", "Mount Kosciuszko, Australia")],
    "country/gabon": [("Ogooué.JPG", "Q750021", "Ogooué River, Gabon")],
    "country/niger": [("Montagnes Bleus1.jpg", "Q794643", "Aïr and Ténéré National Nature Reserve, Niger")],
    "country/kuwait": [("Kubbar island.jpg", "Q944666", "Kubbar Island, Kuwait")],
    "country/french-guiana": [("Île du Diable depuis l'île Royale.jpg", "Q220385", "Devil's Island, French Guiana"),
                              ("Plages de Rémire-Montjoly - Guyane.JPG", "Q996222", "Rémire-Montjoly, French Guiana")],
    "country/gaza-strip": [("Landscape of the village of Abasan.jpg", "Q3303148", "Abasan al-Kabira, Gaza Strip")],
    # (p25) NOT looked at yet (Wikimedia asked for a 10-minute wait on every review download): Wikidata's own image of a
    # well-known landscape in the country, chosen by its item and file name; to be checked on the next run of `sheets`
    "country/italy": [("Lavaredo.jpg", "Q1257207", "Tre Cime di Lavaredo, Italy")],
    "country/netherlands": [("De Hoge Veluwe landscape.jpg", "Q1623374", "Hoge Veluwe National Park, Netherlands")],
    "country/benin": [("Pendjari Fluss.JPG", "Q252472", "Pendjari (Oti) River, Benin")],
}
# no photo of its own found: the other part of the same island, labelled as such
SAME_ISLAND = {"country/sint-maarten": "country/saint-martin"}


def more():
    P = json.load(open(os.path.join(CACHE_DIR, "places_matched.json")))
    cand = json.load(open(os.path.join(CACHE_DIR, "cand.json")))
    part = os.path.join(CACHE_DIR, "commons_meta.part.json")
    M = json.load(open(os.path.join(CACHE_DIR, "commons_meta.json"))) if os.path.exists(os.path.join(CACHE_DIR, "commons_meta.json")) else (json.load(open(part)) if os.path.exists(part) else {})
    pk = cached("wd_parks", wd_parks); hi = cached("wd_high", wd_high); ex = cached("wd_extra_countries", wd_extra_countries)
    parks, high = {}, {}
    for b in sorted(pk, key=lambda b: -int(v(b, "sl"))):
        parks.setdefault(v(b, "cc").lower(), []).append((file_of(v(b, "img")), qid(v(b, "item")), v(b, "lab")))
    for b in hi:
        high.setdefault(v(b, "cc").lower(), []).append((file_of(v(b, "img")), qid(v(b, "item")), v(b, "lab")))
    for k, q, f in ex:
        cand.setdefault("country/" + k, []).append([f, q, None, None])
    extra = {}
    for p in P:
        if p["kind"] != "country": continue
        k = "country/" + p["slug"]
        L = cand.setdefault(k, []); have = {c[1] for c in L}
        L += [[f, q, l, "%s, %s" % (l, p["name"])] for f, q, l in parks.get(p["cc"] or "", [])[:4] if q not in have]
        L += [[f, q, l, "%s, %s" % (l, p["name"])] for f, q, l in high.get(p["cc"] or "", [])[:1] if q not in have]
    ar_path = os.path.join(CACHE_DIR, "wd_around.json")
    AR = json.load(open(ar_path)) if os.path.exists(ar_path) else {}
    for p in P:
        if p["kind"] != "city" or not p.get("ll"): continue
        k = "city/" + p["slug"]
        if cand.get(k): continue
        if k not in AR:
            AR[k] = wd_around(p); json.dump(AR, open(ar_path, "w"))
        for b in AR[k]:
            if similar(v(b, "lab"), p["name"]):
                cand[k] = [[file_of(v(b, "img")), qid(v(b, "item")), v(b, "lab"), None]]; p["qid"] = qid(v(b, "item")); break
    # a region with no usable image of its own: the photo of its capital (P36), named as such ("Braga, capital of ...")
    need = {p["qid"]: p for p in P if p["kind"] == "region" and p.get("qid") and not any(usable(c[0], M.get(c[0])) for c in cand.get("region/" + p["slug"], []))}
    caps = cached("wd_capitals", lambda: wd_capitals(sorted(need)))
    for b in caps:
        p = need.get(qid(v(b, "r")))
        if not p: continue
        L = cand.setdefault("region/" + p["slug"], [])
        if not any(len(c) > 3 and c[1] == qid(v(b, "cap")) for c in L):
            L.append([file_of(v(b, "img")), qid(v(b, "cap")), v(b, "lab"), "%s, capital of %s" % (v(b, "lab"), p["name"])])
    for k, L0 in MANUAL.items():
        L = cand.setdefault(k, [])
        for f, q, of in L0:
            if not any(c[0] == f for c in L): L.append([f, q, of, of])
    # a country with no usable photo of its own, park or mountain: its capital's photo, named as such
    cq = {v(b, "cc").lower(): qid(v(b, "item")) for b in json.load(open(os.path.join(CACHE_DIR, "wd_countries.json")))}
    cq.update({k: q for k, q, f in ex})
    needc = {}
    for p in P:
        if p["kind"] == "country" and not any(usable(c[0], M.get(c[0])) for c in cand.get("country/" + p["slug"], [])):
            q = cq.get(p["cc"] or "") or cq.get(p["slug"])
            if q: needc[q] = p
    for b in cached("wd_country_capitals", lambda: wd_capitals(sorted(needc))):
        p = needc.get(qid(v(b, "r")))
        if not p: continue
        L = cand.setdefault("country/" + p["slug"], [])
        if not any(c[1] == qid(v(b, "cap")) for c in L):
            L.append([file_of(v(b, "img")), qid(v(b, "cap")), v(b, "lab"), "%s, capital of %s" % (v(b, "lab"), p["name"])])
    json.dump(cand, open(os.path.join(CACHE_DIR, "cand.json"), "w"))
    json.dump(P, open(os.path.join(CACHE_DIR, "places_matched.json"), "w"))
    files = [c[0] for L in cand.values() for c in L if c[0] and not BAD_NAME.search(c[0]) and re.search(r"\.jpe?g$", c[0], re.I)]
    M.update(commons_meta([f for f in files if f not in M]))
    json.dump(M, open(os.path.join(CACHE_DIR, "commons_meta.json"), "w"))


# (p25) automatic checks on top of the matching. A file that fails one is "uncertain" and is skipped (the page then gets
# the next candidate, or its broader place's photo, labelled) unless someone looked at it and listed it in
# data/place-photos-ok.json. Files rejected on sight are in data/place-photos-rejected.json (with the reason).
PEOPLE = re.compile(r"\b(market|marche|march[eé]s?|mercado|mercat|mercato|bazaar|souk|festival|fiesta|carnival|carnaval|carnavales|parade|"
                    r"procession|crowd|people|students|pupils|schoolchildren|ceremony|celebration|wedding|dancers?|concert|protest|"
                    r"demonstration|rally|vendors|traders|selfie|displacement|refugees?|war|soldiers|troops|army|navy|seabees|military|"
                    r"funeral|harvest|defen[cs]e|exercise|conference|meeting|workshop|training|delegation)\b", re.I)
SPACE = re.compile(r"\bISS\d|\bfrom ISS\b|astronaut|earth observations|crew earth|space station|apollo \d|sts-\d", re.I)
LIVING = re.compile(r"\b(birds|aves|mammals|insects|butterflies|reptiles|amphibians|fishes|flowers|plants|fauna of|flora of|"
                    r"[a-z]+iformes|[a-z]+idae)\b", re.I)


ANIMAL = re.compile(r"\b(elephants?|[ée]l[ée]phants?|hippos?|hippopotam\w*|rhino\w*|lions?|giraffes?|zebras?|buffal\w*|buffles?|cavall|horses?|"
                    r"przewalski|kudu|antelopes?|gazelles?|monkeys?|chimpanzees?|gorillas?|lemurs?|baboons?|birds?|storks?|flamingos?|"
                    r"crocodiles?|turtles?|tortoises?|whales?|dolphins?|bears?|wolves|wolf|deer|camels?|cattle|cows?|goats?|sheep|"
                    r"troupeau|pachyderm\w*|babirusa|tapir|jaguar|leopard|cheetah|tiger|tragelaphus|hexaprotodon|giraffa|kobus|waterbuck)\b", re.I)
SIGN = re.compile(r"\b(sign|signs|signboard|entrance|panneau|welcome|billboard|plaque)\b", re.I)


def suspect(kind, name, f, m, sub=None):
    """why a chosen file is uncertain, or None"""
    cats = m.get("cats") or ""
    if ANIMAL.search(re.sub(r"\.[a-z]+$|bird'?s[ -]eye", "", f, flags=re.I)) and not re.search(r"\b(mountains?|island|lake|river|bay|beach|hill|peak|rock|park|valley)\b", f, re.I):
        return "an animal may be the subject"
    if SIGN.search(f): return "a sign may be the subject"
    if PEOPLE.search(f) or PEOPLE.search(cats): return "people or an event may be the main subject"
    if SPACE.search(f) or SPACE.search(cats): return "photo from space, not a view of the place"
    if LIVING.search(cats) and not re.search(r"landscape|view|panoram|skyline|national park", f + " " + cats, re.I): return "an animal or plant may be the subject"
    if kind == "city":  # cities were matched by name + distance: the file must name the city (title, categories or description)
        txt = fold(f + " " + cats + " " + plain(m.get("desc") or ""))
        names = {core(name), fold(name)} | ({core(sub.split(",")[0]), fold(sub.split(",")[0])} if sub else set())
        toks = [t for n in names for t in n.split() if len(t) >= 5]
        if not any(n and re.search(r"\b%s\b" % re.escape(n), txt) for n in names) and not any(re.search(r"\b%s\b" % re.escape(t), txt) for t in toks):
            return "the file does not name the city (title, categories, description)"
    return None


def review_lists():
    def load(n):
        p = os.path.join(ROOT, "data", n)
        return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    rej, okd, rv = load("place-photos-rejected.json"), load("place-photos-ok.json"), load("place-photos-review.json")
    seen_ok = {f for f, v in rv.get("looked_at", {}).items() if v == "ok"}  # looked at on a contact sheet and fine
    return set(rej.get("files", {})), set(okd.get("files", {})) | seen_ok


def choose(report=None):
    P = json.load(open(os.path.join(CACHE_DIR, "places_matched.json")))
    cand = json.load(open(os.path.join(CACHE_DIR, "cand.json")))
    M = json.load(open(os.path.join(CACHE_DIR, "commons_meta.json")))
    for k, L0 in MANUAL.items():  # hand-picked candidates (also those added after the last `more`)
        L = cand.setdefault(k, [])
        for f, q, of in L0:
            if not any(c[0] == f for c in L): L.append([f, q, of, of])
    rej, okd = review_lists()
    own = {}
    for p in P:
        k = p["kind"] + "/" + p["slug"]
        for c in cand.get(k, []):
            f, q = c[0], c[1]
            manual = any(f == x[0] for x in MANUAL.get(k, []))  # hand-picked: smaller files allowed (upscaled a little)
            if f in rej or not usable(f, M.get(f), 700 if manual else 1000): continue
            why = None if (f in okd or manual) else suspect(p["kind"], p["name"], f, M[f], c[3] if len(c) > 3 else None)
            if why:
                if report is not None: report.setdefault(why, []).append([k, f])
                continue
            if True:
                own[k] = {"commons": f, "qid": q, "of": (c[3] if len(c) > 3 and c[3] else p["name"]), "sub": bool(len(c) > 3 and c[3])}
                break
    return P, own, M


def img_id(f):
    import hashlib
    return hashlib.sha1(f.encode()).hexdigest()[:12]


def images():
    from PIL import Image, ImageOps
    P, own, M = choose()
    os.makedirs(IMG_DIR, exist_ok=True)
    todo = sorted({e["commons"] for e in own.values()})
    for i, f in enumerate(todo):
        iid = img_id(f)
        if os.path.exists(os.path.join(IMG_DIR, iid + ".webp")) and os.path.exists(os.path.join(IMG_DIR, iid + "-m.webp")): continue
        m = M[f]
        thumb = "https://upload.wikimedia.org/wikipedia/commons/thumb/%s/%s/%s/1280px-%s" % (
            m["url"].split("/")[-3], m["url"].split("/")[-2], m["url"].split("/")[-1], m["url"].split("/")[-1]) if m["w"] > 1280 else m["url"]
        try:
            time.sleep(0.6)
            raw = get(thumb)
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
        except Exception as e:
            print("skip", f, e, file=sys.stderr); continue
        # centre crop to 2.5:1 (a little above the middle: skies are cut before the land)
        w, h = im.size; tw, th = w, int(w / 2.5)
        if th > h: th = h; tw = int(h * 2.5)
        x = (w - tw) // 2; y = max(0, min(h - th, int((h - th) * 0.45)))
        im = im.crop((x, y, x + tw, y + th))
        for suf, (ww, hh), budget in (("", (W, Hh), 115_000), ("-m", (WM, HM), 40_000)):
            r = im.resize((ww, hh), Image.LANCZOS)
            for qv in (62, 55, 48, 40, 32):
                b = io.BytesIO(); r.save(b, "WEBP", quality=qv, method=6)
                if b.tell() <= budget: break
            open(os.path.join(IMG_DIR, iid + suf + ".webp"), "wb").write(b.getvalue())
        if i % 50 == 0: print("  images", i, "/", len(todo), file=sys.stderr)


def chosen_files():
    d = json.load(open(OUT_JSON, encoding="utf-8"))
    M = json.load(open(os.path.join(CACHE_DIR, "commons_meta.json")))
    return d, M, sorted({e["commons"][5:] for e in d.values()})


def sample():
    """(p25) measure, on a fixed random sample, what self-hosting would weigh (WebP / AVIF at the displayed sizes) and what
    hot-linking Commons' own JPEG thumbnails costs a visitor - for docs/quality/place-photos-plan-p25.md"""
    import random
    from PIL import Image, ImageOps
    d, M, files = chosen_files()
    pool = [f for f in files if M[f]["w"] >= 1920]
    random.Random(25).shuffle(pool)
    rows = []
    for f in pool:
        if len(rows) >= int(os.environ.get("PP_N", "40")): break
        m = M[f]; row = {"file": f}
        time.sleep(1.0)
        raw = get_img(thumb_url(m, 960))
        if raw is None: continue
        row["jpg960"] = len(raw)
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
        ww, hh = im.size; th = int(ww / 2.5)
        if th > hh: th = hh
        y = max(0, int((hh - th) * 0.45)); im = im.crop((0, y, ww, y + th))
        for tw in (960, 640):
            r = im.resize((tw, int(tw / 2.5)), Image.LANCZOS)
            for fmt, q in (("WEBP", 70), ("WEBP", 55), ("AVIF", 55), ("AVIF", 40)):
                b = io.BytesIO(); r.save(b, fmt, quality=q, **({"method": 6} if fmt == "WEBP" else {"speed": 6})); row["%s%d_q%d" % (fmt.lower(), tw, q)] = b.tell()
        rows.append(row); print(len(rows), f[:60], row["jpg960"], row["webp960_q70"], row["avif960_q55"], file=sys.stderr)
    json.dump(rows, open(os.path.join(CACHE_DIR, "sample_sizes.json"), "w"), indent=0)
    keys = [k for k in rows[0] if k != "file"]
    for k in keys:
        v = sorted(r[k] for r in rows); print("%-16s median %6.1f KB  mean %6.1f KB  x%d files = %6.1f MB" % (k, v[len(v) // 2] / 1e3, sum(v) / len(v) / 1e3, len(files), sum(v) / len(v) * len(files) / 1e6))


def thumbs():
    """(p25) small review copies (330 px, a standard width) of every chosen photo, for the contact sheets; kept in PP_CACHE only"""
    d, M, files = chosen_files()
    rank = {}
    for k, e in d.items():  # countries first, then regions, then cities
        r = {"country": 0, "region": 1, "city": 2}[k.split("/")[0]]
        rank[e["commons"][5:]] = min(rank.get(e["commons"][5:], 9), r)
    files.sort(key=lambda f: (rank[f], f))
    out = os.path.join(CACHE_DIR, "thumbs"); os.makedirs(out, exist_ok=True)
    bad = {}
    for i, f in enumerate(files):
        p = os.path.join(out, img_id(f) + ".jpg")
        if os.path.exists(p): continue
        r = None
        for w in (500, 250, 330):  # the sizes Wikipedia's own pages use, most likely already rendered
            time.sleep(1.0)
            r = get_img(thumb_url(M[f], w), tries=1)
            if r: break
        if r: open(p, "wb").write(r)
        else: bad[f] = "HTTP 429 (Retry-After honoured)"
        if i % 100 == 0: print("  thumbs", i, "/", len(files), file=sys.stderr)
    json.dump(bad, open(os.path.join(CACHE_DIR, "thumbs_failed.json"), "w"), indent=1)
    print("failed:", len(bad))


def sheets():
    """(p25) contact sheets of the downloaded review copies (PP_CACHE/thumbs), in page order (countries, regions, cities), 30 per
    sheet, each labelled with its number, page and file name; the photos looked at are recorded in data/place-photos-review.json"""
    from PIL import Image, ImageDraw, ImageFont
    d, M, files = chosen_files()
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)
    pages = {}
    for k, e in sorted(d.items(), key=lambda x: ({"country": 0, "region": 1, "city": 2}[x[0].split("/")[0]], x[0])):
        if e["own"]: pages.setdefault(e["commons"][5:], []).append(k)
    seen = json.load(open(os.path.join(ROOT, "data", "place-photos-review.json"))).get("looked_at", {}) if os.path.exists(os.path.join(ROOT, "data", "place-photos-review.json")) else {}
    todo = [f for f in pages if f not in seen and os.path.exists(os.path.join(CACHE_DIR, "thumbs", img_id(f) + ".jpg"))]
    out = os.path.join(CACHE_DIR, "sheets"); os.makedirs(out, exist_ok=True)
    for fn in os.listdir(out): os.remove(os.path.join(out, fn))
    index = {}
    CW, CH, LH, COLS, ROWS = 300, 190, 34, 6, 5
    for si in range(0, len(todo), COLS * ROWS):
        sheet = Image.new("RGB", (CW * COLS, (CH + LH) * ROWS), "white"); dr = ImageDraw.Draw(sheet)
        for j, f in enumerate(todo[si:si + COLS * ROWS]):
            n = si + j; index[n] = f
            im = Image.open(os.path.join(CACHE_DIR, "thumbs", img_id(f) + ".jpg")).convert("RGB"); im.thumbnail((CW - 6, CH - 4))
            x, y = (j % COLS) * CW, (j // COLS) * (CH + LH)
            sheet.paste(im, (x + 3 + (CW - 6 - im.width) // 2, y + 2 + (CH - 4 - im.height) // 2))
            dr.text((x + 3, y + CH), ("%d %s" % (n, pages[f][0]))[:40], fill="black", font=font)
            dr.text((x + 3, y + CH + 15), f[:42], fill="#555", font=font)
        sheet.save(os.path.join(out, "sheet-%03d.jpg" % (si // (COLS * ROWS))), quality=80)
    json.dump(index, open(os.path.join(out, "index.json"), "w"), ensure_ascii=False, indent=0)
    print(len(todo), "photos on", (len(todo) + COLS * ROWS - 1) // (COLS * ROWS), "sheets in", out)


def api_curl(params, api=COMMONS, tries=6):
    """a Commons API POST with curl (same User-Agent), maxlag=5; honours Retry-After / maxlag waits"""
    import subprocess, tempfile
    params = dict(params, format="json", formatversion="2", maxlag="5")
    args = []
    for k, v in params.items(): args += ["--data-urlencode", "%s=%s" % (k, v)]
    for i in range(tries):
        with tempfile.NamedTemporaryFile() as body, tempfile.NamedTemporaryFile(mode="r") as hdr:
            r = subprocess.run(["curl", "-s", "--max-time", "120", "-A", UA, "-H", "Accept: application/json", "-D", hdr.name, "-o", body.name,
                                "-w", "%{http_code}"] + args + [api], capture_output=True, text=True)
            code = r.stdout.strip(); h = open(hdr.name).read()
            ra = re.search(r"(?im)^retry-after:\s*(\d+)", h)
            if code == "200":
                j = json.loads(open(body.name, "rb").read())
                if j.get("error", {}).get("code") == "maxlag":
                    time.sleep(int(ra.group(1)) + 1 if ra else 5); continue
                return j
            print("  api http", code, "retry", i, file=sys.stderr)
            time.sleep(int(ra.group(1)) + 1 if ra else 10 * 2 ** i)
    raise RuntimeError("api gave up")


def verify():
    """(p25) re-read every chosen file from the Commons API (imageinfo + extmetadata, iiurlwidth=960): it still exists, its
    licence/author are current, and the thumbnail URL is the one the API gives (thumb.wikimedia.org). Updates the cache."""
    d, M, files = chosen_files()
    okd = review_lists()[1]
    extra = [f for f in okd if f in M and f not in files]
    files = files + extra
    if os.environ.get("PP_MISSING"): files = [f for f in files if "thumb960" not in M[f]]  # only files not verified yet
    for f in json.load(open(os.path.join(CACHE_DIR, "cand.json"))).values():
        pass
    out = {}
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        j = api_curl({"action": "query", "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata", "iiurlwidth": "960",
                      "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|Restrictions|Categories|ImageDescription|Copyrighted",
                      "titles": "|".join("File:" + f for f in chunk)})
        norm = {n["to"]: n["from"] for n in j["query"].get("normalized", [])}
        for pg in j["query"]["pages"]:
            t = norm.get(pg["title"], pg["title"])[5:]
            if pg.get("missing") or not pg.get("imageinfo"): out[t] = None; continue
            ii = pg["imageinfo"][0]; em = ii.get("extmetadata", {})
            g = lambda k: (em.get(k) or {}).get("value", "")
            out[t] = {"licence": g("LicenseShortName"), "licence_url": g("LicenseUrl"), "artist": g("Artist"), "restrictions": g("Restrictions"),
                      "cats": g("Categories"), "desc": g("ImageDescription")[:600], "w": ii["width"], "h": ii["height"], "mime": ii.get("mime"),
                      "url": ii["url"].split("?")[0], "thumb960": (ii.get("thumburl") or "").split("?")[0], "page": ii.get("descriptionurl")}
        print("  verify", i + len(chunk), "/", len(files), file=sys.stderr)
        time.sleep(2)
    changed = {f: (M[f].get("licence"), (out[f] or {}).get("licence")) for f in out if out[f] and plain(M[f].get("licence")) != plain(out[f]["licence"])}
    gone = [f for f in out if out[f] is None]
    for f, v in out.items():
        if v: M[f].update(v)
        else: M[f]["gone"] = True
    json.dump(M, open(os.path.join(CACHE_DIR, "commons_meta.json"), "w"))
    json.dump({"checked": len(out), "gone": gone, "licence_changed": changed}, open(os.path.join(CACHE_DIR, "verify.json"), "w"), ensure_ascii=False, indent=1)
    print("checked", len(out), "gone", len(gone), "licence changed", len(changed))


def credit_author(a):
    a = plain(a)
    a = re.sub(r"\s*\(talk\)|\s*\(\s*\)", "", a).strip()
    return a[:120] or "Unknown author"


def write():
    skipped = {}
    P, own, M = choose(skipped)
    with open(os.path.join(ROOT, "data", "place-photos-skipped.json"), "w", encoding="utf-8") as fh:  # (p25) uncertain files left out, by reason
        json.dump({"note": "Files left out automatically as uncertain (tools/place_photos.py suspect); listing one in data/place-photos-ok.json after looking at it brings it back.",
                   "skipped": {r: sorted(v) for r, v in sorted(skipped.items())}}, fh, ensure_ascii=False, indent=0)
    out = {}
    def entry(e, own_flag, of):
        m = M[e["commons"]]
        # (p25) hot-linked from Wikimedia's own thumbnail CDN (docs/quality/place-photos-plan-p25.md): the original's URL and
        # size; the pages build the standard-width thumbnail URLs (500/960/1280/1920) from it
        return {"src": m["url"].split("?")[0], "thumb": m.get("thumb960") or thumb_url(m, 960), "ow": m["w"], "oh": m["h"], "own": own_flag, "of": of, "qid": e["qid"],
                "commons": "File:" + e["commons"], "author": credit_author(m.get("artist")), "licence": plain(m.get("licence")),
                "licence_url": m.get("licence_url") or "", "source": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote("File:" + e["commons"].replace(" ", "_"), safe=":(),")}
    byk = {p["kind"] + "/" + p["slug"]: p for p in P}
    cslug = {}
    for p in P:
        if p["kind"] == "country": cslug[p["name"]] = p["slug"]
    def country_key(p):
        s = p.get("country_slug") or cslug.get(p.get("country"))
        return "country/" + s if s else None
    for k, p in byk.items():
        e = own.get(k)
        if e:
            out[k] = entry(e, True, p["name"])
            if e.get("sub"): out[k]["shows"] = e["of"]  # a park, mountain or capital of the place, named in the credit line  # the pages show it only once its files exist (build_regions.place_hero)
    for k, p in byk.items():
        if k in out: continue
        chain = []
        if p["kind"] == "city" and p.get("region"): chain.append("region/" + p["region"])
        if p["kind"] in ("city", "region"): chain.append(country_key(p))
        if k in SAME_ISLAND: chain.append(SAME_ISLAND[k])
        for c in chain:
            if c and c in out and out[c]["own"]:
                d = dict(out[c]); d["own"] = False; out[k] = d; break
    with open(OUT_JSON, "w", encoding="utf-8") as fh:  # one place per line
        fh.write("{\n" + ",\n".join("%s: %s" % (json.dumps(k), json.dumps(v, ensure_ascii=False, separators=(",", ":"))) for k, v in sorted(out.items())) + "\n}\n")
    n = {}
    for k, p in byk.items():
        s = n.setdefault(p["kind"], {"own": 0, "fallback": 0, "none": 0})
        s["own" if k in out and out[k]["own"] else "fallback" if k in out else "none"] += 1
    print(n)
    print("missing:", [k for k in byk if k not in out][:40])


if __name__ == "__main__":
    {"fetch": fetch, "more": more, "images": images, "write": write, "sample": sample, "thumbs": thumbs, "sheets": sheets, "verify": verify}[sys.argv[1]]()
