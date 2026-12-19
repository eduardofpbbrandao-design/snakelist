#!/usr/bin/env python3
"""D19-THIN: sourced species accounts for SnakeList species pages that are still "thin" (noindex).

A species page with no reviewed account and no photo is kept out of search (build_species.py, "thin"). This tool writes a
data/species-info/<id>.json account for such a species from what The Reptile Database (RDB) and, where it has an article
with cited statements, English Wikipedia say about THAT species - nothing from its genus or family, nothing estimated.

Every statement is built from one fact the source states (its distribution, elevation, type locality, egg-laying or live
birth, the size of its type specimen, the meaning of its name, the species it is compared with, its maximum length in a
cited Wikipedia description, ...) and is written by this tool in its own words, with the key of its source. When a source
says nothing on a topic, the account says nothing on it.

"Ready" (the account may make the page indexable; written to the account as "ready": true / false + "not_ready"):
    at least one overview / identification / size statement AND at least two more sections among
    distribution detail, habitat (elevation), reproduction, taxonomy (type locality / type specimen), naming
    (etymology), similar species - each with a reliable source. build_species.py (D19-THIN) only counts an account
    that is not ready as "no account" for the noindex rule.

Accounts written by this tool carry "generator": "tools/species_accounts.py"; it never touches a hand-reviewed account
(no "generator" key) and rewrites its own ones on every run, so it can be re-run after the catalogue changes.

Steps (each resumes from its cache; the raw pages are cached OUTSIDE the repo):
    python3 tools/species_accounts.py ids     [--build]    # list the thin species (runs build_species with SL_THIN_OUT)
    python3 tools/species_accounts.py fetch   [--limit N]  # RDB pages, ~1 request/second, retries; then Wikipedia
    python3 tools/species_accounts.py write                # write / refresh the accounts + the report
    python3 tools/species_accounts.py all                  # ids --build, fetch, write
Cache dir: $SL_ACCOUNTS_CACHE or /tmp/snakelist-accounts-cache (rdb/<id>.html, wp/<id>.json).
Report:    data/species-accounts-report.json  (ready / not ready per id, with the reason)
"""
import html, json, os, pathlib, re, subprocess, sys, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = pathlib.Path(os.environ.get("SL_ACCOUNTS_CACHE", "/tmp/snakelist-accounts-cache"))
IDS_FILE = CACHE / "thin-ids.json"
INFO_DIR = ROOT / "data" / "species-info"
RDB_INDEX = ROOT / "data" / "sci-status-rdb.json"
REPORT = ROOT / "data" / "species-accounts-report.json"
UA = "SnakeList-data-check/1.0 (species checklist; about one request per second)"
GEN = "tools/species_accounts.py"
TODAY = time.strftime("%Y-%m-%d")


# ------------------------------------------------------------------------------------------------ fetching
def get(url, tries=4):
    for a in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as r:
                return r.read().decode("utf8", "replace")
        except Exception as e:  # network hiccup / rate limit: wait longer each time
            err = e
            time.sleep(6 * (a + 1))
    raise RuntimeError("fetch failed: %s (%s)" % (url, err))


def thin_ids():
    return json.loads(IDS_FILE.read_text()) if IDS_FILE.exists() else []


def cmd_ids(build=False):
    """the species whose pages build_species.py marks thin (it writes them when SL_THIN_OUT is set)"""
    CACHE.mkdir(parents=True, exist_ok=True)
    if build or not IDS_FILE.exists():
        env = dict(os.environ, SL_THIN_OUT=str(IDS_FILE), SL_THIN_IGNORE_GEN="1")
        subprocess.run([sys.executable, "build-site.py"], cwd=ROOT, env=env, check=True, stdout=subprocess.DEVNULL)  # builds the pages too
    ids = thin_ids()
    print(len(ids), "thin species ->", IDS_FILE)
    return ids


def rdb_url(cid, idx):
    v = idx.get(cid) or {}
    if v.get("url"): return v["url"]
    g, _, s = cid.partition("-")
    return "https://reptile-database.reptarium.cz/species?genus=%s&species=%s" % (g.capitalize(), s)


def cmd_fetch(limit=None, wiki=True):
    idx = json.loads(RDB_INDEX.read_text())
    (CACHE / "rdb").mkdir(parents=True, exist_ok=True)
    (CACHE / "wp").mkdir(parents=True, exist_ok=True)
    ids = [i for i in thin_ids() if (idx.get(i) or {}).get("found", True)]  # RDB has no account of the others (fossils, ...)
    todo = [i for i in ids if not (CACHE / "rdb" / (i + ".html")).exists()]
    if limit: todo = todo[:limit]
    print("RDB:", len(todo), "pages to fetch", flush=True)
    def one(cid):  # 3 workers, each waiting a second after its request (the page itself takes 2-3 s to come back)
        try:
            page = get(rdb_url(cid, idx))
        except RuntimeError as e:
            print(e, flush=True); return
        (CACHE / "rdb" / (cid + ".html")).write_text(page)
        time.sleep(1.0)
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(3) as ex:
        for n, _ in enumerate(ex.map(one, todo), 1):
            if n % 100 == 0: print("  rdb", n, "/", len(todo), flush=True)
    if not wiki: return
    # Wikipedia: 50 titles per request (the API's batch), the current wikitext of each article
    todo = [i for i in ids if not (CACHE / "wp" / (i + ".json")).exists()]
    if limit: todo = todo[:limit]
    print("Wikipedia:", len(todo), "titles to look up", flush=True)
    for k in range(0, len(todo), 50):
        part = todo[k:k + 50]
        names = {sci_of(c): c for c in part}
        q = urllib.parse.urlencode({"action": "query", "prop": "revisions", "rvprop": "content|ids", "rvslots": "main",
                                    "titles": "|".join(names), "redirects": 1, "format": "json", "formatversion": 2})
        try:
            d = json.loads(get("https://en.wikipedia.org/w/api.php?" + q, tries=2))
        except (RuntimeError, ValueError) as e:
            # Wikipedia answers "too many requests" when the shared network is rate-limited: stop and try another day
            # (the accounts are written without it; nothing is cached for the titles not looked up)
            print("wikipedia batch failed, stopping the Wikipedia step:", e, flush=True); break
        redir = {r["to"]: r["from"] for r in d.get("query", {}).get("redirects", [])}
        norm = {r["to"]: r["from"] for r in d.get("query", {}).get("normalized", [])}
        got = {}
        for p in d.get("query", {}).get("pages", []):
            t = p.get("title"); src = redir.get(t, t); src = norm.get(src, src)
            cid = names.get(src)
            if not cid: continue
            if p.get("missing") or not p.get("revisions"):
                got[cid] = {"missing": True}
            else:
                rv = p["revisions"][0]
                got[cid] = {"title": t, "revid": rv.get("revid"), "redirected_from": src if t != src else None,
                            "wikitext": rv["slots"]["main"]["content"]}
        for c in part:
            (CACHE / "wp" / (c + ".json")).write_text(json.dumps(got.get(c, {"missing": True}), ensure_ascii=False))
        time.sleep(2.0)


# ------------------------------------------------------------------------------------------------ parsing RDB
def txt(h):
    h = re.sub(r"<br\s*/?>", "\n", h)
    t = html.unescape(re.sub(r"<[^>]+>", " ", h))
    return "\n".join(re.sub(r"[ \t\r\f\v]+", " ", x).strip() for x in t.split("\n")).strip()


def rdb_rows(page):
    rows = {}
    for a, b in re.findall(r"<tr[^>]*>\s*<td[^>]*>(.*?)</td>\s*<td[^>]*>(.*?)</td>\s*</tr>", page, re.S):
        k = txt(a)
        if k and k not in rows: rows[k] = b
    return rows


def sci_of(cid):
    g, _, s = cid.partition("-")
    return g.capitalize() + " " + s.replace("-", " ")



def clean(t):
    """a source's text without its bracketed literature pointers ([HR 31: 188]), figure notes and doubled spaces"""
    t = re.sub(r"\[[^\]]{0,60}\]", "", t)
    t = re.sub(r"\((?:Fig|Figs|fig)\.?[^)]*\)", "", t)
    t = re.sub(r"\s+([,.;:])", r"\1", re.sub(r"[ \t]+", " ", t))
    return t.strip(" ,;\n")


PARTICLES = {"de", "da", "do", "dos", "das", "del", "della", "van", "von", "der", "den", "du"}


def name_case(w):
    if w.lower() in PARTICLES: return w.lower()
    out = "-".join(x[:1].upper() + x[1:].lower() for x in w.split("-"))
    out = re.sub(r"^(Mc)([a-z])", lambda m: m.group(1) + m.group(2).upper(), out)
    return re.sub(r"(['’])([a-z])", lambda m: m.group(1) + m.group(2).upper(), out)


def authority(page):
    """'(Boie, 1827)' / 'Ziegler et al., 2019' from the RDB page heading"""
    m = re.search(r"<h1>\s*<em>[^<]*</em>\s*([^<]*)</h1>", page)
    if not m: return None
    a = html.unescape(m.group(1)).strip()
    br = a.startswith("(")
    a = a.strip("() ")
    m = re.match(r"^(.*?),?\s*(\d{4})$", a)
    if not m: return None
    names, year = m.group(1).strip(" ,"), m.group(2)
    people = [x.strip() for x in re.split(r",\s*|\s+&\s+|\s+and\s+", names) if x.strip()]
    if not people or not all(re.match(r"^[A-ZÀ-Ý'’ .-]+$", x) for x in people): return None
    cased = [" ".join(name_case(w) for w in x.split()) for x in people]
    who = cased[0] if len(cased) == 1 else ("%s & %s" % tuple(cased) if len(cased) == 2 else cased[0] + " et al.")
    a = "%s, %s" % (who, year)
    return {"text": "(%s)" % a if br else a, "first": people[0], "year": year, "who": who, "bracketed": br}


def references(rows):
    out = []
    for li in re.findall(r"<li>(.*?)</li>", rows.get("References", ""), re.S):
        url = re.search(r"href='([^']+)'[^>]*>get paper here", li)
        t = clean(txt(re.sub(r"\s*-\s*<a[^>]*>get paper here</a>", "", li)))
        out.append({"text": t, "url": url.group(1) if url else ""})
    return out


def comment_parts(rows):
    """the 'Habitat: ...', 'Diet: ...' notes of RDB's Comment row, as {key: text}"""
    cm = txt(rows.get("Comment", "")).replace("\n", " ")
    parts = {}
    for m in re.finditer(r"(?:^|(?<=[.)\]]\s)|(?<=\s\s))([A-Z][a-z]+(?: [a-z]+)?):\s*(.*?)(?=\s+[A-Z][a-z]+(?: [a-z]+)?:\s|$)", cm):
        parts.setdefault(m.group(1), m.group(2).strip())
    return parts


NUM = r"(\d{1,4}(?:[.,]\d+)?)"
RANGE = r"(\d{2,3}(?:\s*(?:[–-]|to)\s*\d{2,3})?)"
SEXQ = r"(\s*(?:\(|in\s+)?(?:males?|females?)\)?)?"


def _sex(t, start, at=None):
    """'in males' / 'in females' when the text gives the count for one sex: 'males with 139-147 ventrals' (just before it)
    or '... ventrals in two known females' (in the rest of its clause, up to ';', a numbered item or a comparison)"""
    if at is not None:
        seg = re.split(r"[;,)]", t[max(0, at - 80):at])[-1]
        b = re.match(r"\s*(?:and\s+)?(?:in\s+)?(males?|females?)\b", seg)
        if b: return " in " + b.group(1)
    cl = re.split(r";|\(\d+\)|\.\s|\(?\bversus\b|\(?\bvs\.?", t[start:start + 90])[0]
    m = re.search(r"\b(?:in|of)\s+(?:the\s+)?(?:[\w-]+\s+){0,3}?(males?|females?)\b", cl)
    return (" in " + m.group(1)) if m else ""


def scale_counts(t):
    """dorsal scale rows, ventrals and subcaudals as the text gives them for this species (with 'in males' / 'in females'
    when the text gives the count for one sex only)"""
    out = []
    D = r"(?i:dorsal scales?|dorsals|scale rows|dorsal scale rows)|DSR"
    m = re.search(r"(?:%s)[^.;:\d]{0,40}?(?<![\d–-])(\d{2}\s*[–-]\s*\d{2}\s*[–-]\s*\d{2})(?![\d–-])" % D, t) or \
        re.search(r"(?<![\d–-])(\d{2}\s*[–-]\s*\d{2}\s*[–-]\s*\d{2})\s*(?i:dorsal|scale)\s*(?:scale\s*)?rows", t)
    if m: out.append("dorsal scales in %s rows" % re.sub(r"\s*[–-]\s*", "–", m.group(1)))
    else:
        R2 = r"(?<![\d–-])(\d{2}(?:\s*(?:or|[–-])\s*\d{2})?)"
        m = re.search(r"(?i:midbody|mid-body|dorsal scales?)[^.;:\d]{0,25}?(?:in\s+)?" + R2 + r"\s+rows", t) or \
            re.search(R2 + r"\s+(?:dorsal\s+)?(?:scale\s+)?rows\s+(?:at|around)\s+mid-?body", t)
        if m and 10 <= int(m.group(1)[:2]) <= 99:
            n = re.sub(r"\s*[–-]\s*", "–", m.group(1))
            out.append(("%s scale rows at midbody" if re.search(r"mid-?body", t[m.start():m.end() + 15], re.I) else "dorsal scales in %s rows") % n)
    for key, label in (("(?i:ventrals?|ventral scales)|VEN|VS", "ventrals"), ("(?i:subcaudals?|subcaudal scales)|SC|SBC", "subcaudals")):
        m = re.search(r"\b(?:%s)\b\s*(?:\(\w+\)\s*)?(?:number(?:ing)?\s*)?(in (?:males|females)\s*)?" % key + RANGE, t)
        if m and not re.match(r"\s*(?:mm|cm|%)", t[m.end(2):m.end(2) + 4]):
            sx = (" " + m.group(1).strip()) if m.group(1) else _sex(t, m.end(2), m.start())
            out.append("%s %s%s" % (re.sub(r"\s*(?:[–-]|to)\s*", "–", m.group(2)), label, sx))
        else:
            m = re.search(RANGE + r"\s+(?:%s)\b" % key, t)
            if m and int(re.match(r"\d+", m.group(1)).group()) >= 20:
                out.append("%s %s%s" % (re.sub(r"\s*(?:[–-]|to)\s*", "–", m.group(1)), label, _sex(t, m.end(), m.start())))
    return out


def size_of(t):
    """('total length', 'at least', '519.5 mm') when the text gives this species' size"""
    pats = [
        (r"(maximum|largest|max\.)[^.;]{0,30}?(total length|snout[- –]vent length|SVL|TL)\b[^.;\d]{0,20}?" + NUM + r"\s*(mm|cm|m)\b", (2, 1, 3, 4)),
        (r"(total length|snout[- –]vent length|SVL|TL)\s*(?:\(\w+\)\s*)?(?:of\s+)?(at least|up to|to|reaching|reaches|of|max(?:imum)?\.?)\s*" + NUM + r"\s*(mm|cm|m)\b", (1, 2, 3, 4)),
        (r"(at least|up to|to|reaching)\s+" + NUM + r"\s*(mm|cm|m)\s+(?:in\s+)?(total length|snout[- –]vent length|SVL|TL)\b", (4, 1, 2, 3)),
    ]
    for p, (a, b, c, d) in pats:
        m = re.search(p, t, re.I)
        if not m: continue
        before = t[max(0, m.start() - 40):m.start() + 25].lower()
        kind = m.group(a).lower()
        kind = "snout–vent length" if kind in ("svl",) or kind.startswith("snout") else "total length"
        q = m.group(b).lower().rstrip(".")
        q = {"max": "a maximum of", "maximum": "a maximum of", "largest": "a maximum of", "reaching": "up to", "reaches": "up to",
             "to": "up to", "of": "", "at least": "at least", "up to": "up to"}.get(q, "")
        if not q and re.search(r"\b(?:attain|reach|reaches|grows? to|up to)\b", before): q = "up to"
        if not q and re.search(r"\b(?:holotype|type specimen|specimen|juvenile)\b", before): continue  # one specimen, not the species' size
        v = float(m.group(c).replace(",", "."))
        u = m.group(d)
        mm = v * {"mm": 1, "cm": 10, "m": 1000}[u]
        if not (60 <= mm <= 9000): continue  # not a snake's size (a scale, a tail, a head)
        return kind, q, "%s %s" % (m.group(c), u)
    return None


def size_words(sz):
    kind, q, v = sz
    if q == "a maximum of": return "a maximum %s of %s" % (kind, v)
    return "a %s of %s%s" % (kind, (q + " ") if q else "", v)


def etymology_text(t, sci):
    """RDB's 'Named after ...' line, re-said as 'The name ... honours / refers to ...'"""
    t = clean(re.sub(r"\s*\[[^\]]*\]", "", re.split(r"\n\s*\n", t)[0])).replace("\n", " ")
    t = re.sub(r"\s*\((?:[^()]*pers\. comm\.[^()]*)\)", "", t)
    t = re.sub(r"\s*\(\s*[\"“][^()]*\)", "", t)  # a quotation from the description in brackets
    t = re.split(r"(?<=[a-z\)”\"]{3})\.\s+(?=[A-Z])", t)[0].rstrip(".") + "."  # its first sentence
    if not t or len(t) > 260 or "genus" in t.lower()[:40]: return None
    if re.search(r"[“\"]\s*[\w'’-]+(?:[ ,]+[\w'’-]+){3,}", t): return None  # a quotation from the paper: not ours to copy
    ep = sci.split(" ")[-1]
    m = re.match(r"^(?:Named|named)\s+(?:after|for|in honou?r of)\s+(the\s+type\s+locality\.?|.+)$", t)
    if m:
        rest = m.group(1).rstrip(".")
        if rest.lower().startswith("the type locality"): return "The name *%s* refers to the place where the first specimen was found (its type locality)." % ep
        if re.match(r"^(?:New |Neo-?)?(?:[Ll]atin|[Gg]reek)|^(?:[Tt]he|[Ii]ts|an?)\b|^[a-z]", rest) and not re.match(r"^the (?:late|herpetologist|collector|zoologist|naturalist)", rest):
            rest = rest[0].lower() + rest[1:]
            rest = re.sub(r"\b(latin|greek)\b", lambda m: m.group(1).capitalize(), rest)
            return "The name *%s* comes from %s." % (ep, rest)
        return "The name *%s* honours %s." % (ep, rest)
    m = re.match(r"^Named in (?:recognition|honou?r) of\s+(.+)$", t, re.I)
    if m: return "The name *%s* honours %s." % (ep, m.group(1).rstrip("."))
    return None


def type_bits(rows, page_rows_dist):
    """type locality (from the Distribution row) and what the name-bearing specimen is"""
    out = []
    tl = re.findall(r"Type locality:\s*(.+)", page_rows_dist)
    if tl:
        loc = re.sub(r"\s*\[[^\]]*\]", "", tl[0])
        loc = re.split(r"\.\s+(?=(?:The|This|It|According|Specimens?)\b)", loc)[0]
        loc = clean(loc).rstrip(".").strip("“”\"").rstrip(".").replace(".,", ",")
        if (len(loc) > 25 or "," in loc or re.search(r"\d", loc)) and len(loc) < 320 and not re.search(r"in error|\bfide\b|unknown|restricted|\(see|[“”]", loc, re.I):
            out.append(("Type locality", "The first specimens described came from %s." % loc))
    ty = txt(rows.get("Types", "")).replace("\n", " ")
    m = re.match(r"^(Holotype|Lectotype|Neotype)[.:]?\s+.{0,120}?\b(?:an?\s+((?:adult\s+|juvenile\s+|subadult\s+|sub-adult\s+)?(?:male|female))\b|(\d{2,4}(?:\.\d)?)\s*mm\s+((?:adult\s+|juvenile\s+|subadult\s+)?(?:male|female)))", ty)
    if m:
        kind = m.group(1).lower()
        if m.group(3):  # its length is given: a measured specimen of this species
            out.append(("Type specimen size", "The %s (the specimen the name is based on) is %s %s measuring %s mm." % (
                kind, "an" if m.group(4)[0] in "aeiou" else "a", m.group(4), m.group(3))))
        else:
            out.append(("Type specimen", "The %s, the specimen the name is based on, is %s %s." % (kind, "an" if m.group(2)[0] in "aeiou" else "a", m.group(2))))
    return out


def similar_ids(parts, genus, known, self_id=""):
    t = parts.get("Similar species") or ""
    out = []
    for g, sp in re.findall(r"\b([A-Z][a-z]*\.?)\s+([a-z]{3,})\b", t):
        G = genus if g.rstrip(".") == genus[0] else g
        cid = (G + "-" + sp).lower()
        if cid in known and cid not in out and cid != self_id: out.append(cid)
    return out[:8]


WP_HEAD = re.compile(r"^==\s*([^=]+?)\s*==\s*$", re.M)


def wp_sections(wt):
    secs, last, name = {}, 0, "lead"
    for m in WP_HEAD.finditer(wt):
        secs[name] = wt[last:m.start()]; name = m.group(1).strip().lower(); last = m.end()
    secs[name] = wt[last:]
    return secs


def wp_plain(t):
    t = re.sub(r"<ref[^>]*/>", "", t)
    t = re.sub(r"<ref[^>]*>.*?</ref>", "", t, flags=re.S)
    t = re.sub(r"\{\{(?:convert|cvt)\|([\d.,]+)\|(\w+)[^}]*\}\}", r"\1 \2", t)
    for _ in range(3): t = re.sub(r"\{\{[^{}]*\}\}", "", t)
    t = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", t)
    t = re.sub(r"'{2,}", "", t)
    return html.unescape(re.sub(r"<[^>]+>", "", t))


def wikipedia_facts(cid):
    """size and scale counts from the article's Description section - only when that section cites a source"""
    f = CACHE / "wp" / (cid + ".json")
    if not f.exists(): return None
    d = json.loads(f.read_text())
    if d.get("missing") or not d.get("wikitext"): return None
    wt = d["wikitext"]
    if re.search(r"\{\{\s*(?:taxobox|speciesbox|automatic taxobox)", wt, re.I) is None and "#REDIRECT" in wt.upper(): return None
    secs = wp_sections(wt)
    desc = next((v for k, v in secs.items() if k in ("description", "description and identification", "identification", "morphology", "appearance")), "")
    if not desc or not re.search(r"<ref|\{\{\s*(?:cite|harvnb|sfn|harv|citation)", desc, re.I): return None
    if d.get("redirected_from"):  # the article is about another (often larger) taxon: do not borrow its facts
        return None
    t = wp_plain(desc)
    return {"title": d["title"], "size": size_of(t), "scales": scale_counts(t)}


def build_account(cid, page, idx, known):
    rows = rdb_rows(page)
    if not rows.get("Distribution") and not rows.get("Higher Taxa"): return None, "RDB page not found"
    sci = sci_of(cid)
    url = rdb_url(cid, idx)
    if "species?genus=" not in url: url = "https://reptile-database.reptarium.cz/species?genus=%s&species=%s" % tuple(sci.split(" ", 1))
    src = {"rdb": {"title": sci, "publisher": "The Reptile Database", "url": url}}
    S, F, have = {}, {}, set()
    dist_raw = txt(rows.get("Distribution", ""))
    # distribution: the countries with the regions RDB names, without the subspecies' and type-locality lines
    lines = [clean(x) for x in dist_raw.split("\n")]
    main = [x for x in lines if x and not re.match(r"^(Type locality|[a-z]+\s*:|Terra typica)", x)]
    elev_lines = [x for x in main if re.match(r"^(?:Elevation|Altitude)", x, re.I)]
    main = [x.rstrip(" ,;") for x in main if x not in elev_lines]
    dtext = ", ".join(x for x in main if x).strip()
    dtext = re.sub(r",?\s*(?:elevations?|altitudes?)\b[^,;()]*?\d\s*m\b\.?", "", dtext)
    dtext = re.sub(r",\s*,", ",", dtext)
    DIRS = {"N": "northern", "S": "southern", "E": "eastern", "W": "western", "C": "central", "NE": "northeastern", "NW": "northwestern",
            "SE": "southeastern", "SW": "southwestern", "NC": "north-central", "SC": "south-central", "EC": "east-central", "WC": "west-central"}
    dtext = re.sub(r"\b(N|S|E|W|C|NE|NW|SE|SW|NC|SC|EC|WC)\s+(?=[A-Z][a-z])", lambda m: DIRS[m.group(1)] + " ", dtext)
    dtext = re.sub(r"\s+\?", " (uncertain)", dtext).replace("( ", "(").replace(" )", ")")
    if dtext and len(dtext) < 600 and not re.search(r"\b(?:see|fide|in error)\b", dtext, re.I):
        S["distribution"] = [{"label": "Native", "text": "%s." % (dtext[0].upper() + dtext[1:]).rstrip("."), "src": ["rdb"]}]
        if "(" in dtext or re.search(r"\b(?:northern|southern|eastern|western|central|north|south|east|west)", dtext):
            have.add("distribution")  # (counted only when it names regions - a bare country list is about what the map shows)
    elev = re.search(r"(?:elevations?|altitudes?)\s*(?:of|from|between|range|up to|:)?\s*(?:about|ca\.|c\.)?\s*(\d[\d,]*\s*(?:[–-]|to|and)\s*\d[\d,]*|\d[\d,]*)\s*m\b", " ".join(main + elev_lines), re.I)
    hab = []
    if elev: hab.append({"text": "It has been recorded at elevations of %s m." % re.sub(r"\s*(?:[–-]|to|and)\s*", "–", elev.group(1)), "src": ["rdb"]})
    parts = comment_parts(rows)
    for key, sec in (("Habitat", "habitat"), ("Diet", "diet"), ("Abundance", "conservation")):
        v = clean(parts.get(key, ""))
        v = re.sub(r"\s*\([^()]*\d{4}[^()]*\)", "", v).strip()  # its literature pointers (RDB lists them in its references)
        # only a short list-like note (a habitat type, prey, "only known from the holotype"): longer prose would be copied text
        if not v or len(v) > 140 or re.search(r"\b(?:see|fide|pers\. comm|cited|according)\b", v, re.I) or re.search(r"[.;]\s+\S", v): continue
        if key != "Abundance" and re.search(r"\b(?:was|were|is|are|has|have|had|found|observed|collected)\b", v, re.I): continue
        v = v[0].upper() + v[1:]
        lab = {"Habitat": "Recorded habitat", "Diet": "Recorded food", "Abundance": "How often it is found"}[key]
        (hab if sec == "habitat" else S.setdefault(sec, [])).append({"label": lab, "text": v.rstrip(".") + ".", "src": ["rdb"]})
        if key == "Diet" and len(v) <= 90:  # the page's quick facts then show it too (instead of "diet: not yet documented")
            F["diet"] = {"text": v.rstrip("."), "src": ["rdb"]}
        have.add(sec)
    if hab: S["habitat"] = hab; have.add("habitat")
    rep = (idx.get(cid) or {}).get("repro") or txt(rows.get("Reproduction", ""))
    rep_l = rep.lower()
    if rep_l and "imput" in rep_l and "not imputed" not in rep_l: rep_l = ""  # estimated from relatives: not this species' fact
    rw = None
    if rep_l.startswith("oviparous"): rw = "It lays eggs (oviparous)."
    elif rep_l.startswith(("viviparous", "ovoviviparous")): rw = "It gives birth to live young."
    if rw:
        S["reproduction"] = [{"text": rw, "src": ["rdb"]}]  # (already on the page from the checklist data: not counted for "ready")
    # taxonomy: who described it and where, the type specimen, the meaning of its name
    au = authority(page)
    refs = references(rows)
    tx = []
    if au:
        # its original description: same first author and year, and it names the species or says it describes a new one
        ep = sci.split(" ")[-1]
        cand = [r for r in refs if r["text"].lower().startswith(au["first"].split()[0].lower()) and re.search(r"\b%s[a-z]?\b" % au["year"], r["text"])]
        named = [r for r in cand if re.search(r"\b%s\b" % re.escape(ep), r["text"], re.I)]
        new_sp = [r for r in cand if re.search(r"\bnew (?:species|snake|genus|taxa)|\bsp\. ?nov|\bnov\.", r["text"], re.I)]
        desc = named[0] if len(named) == 1 else (new_sp[0] if not named and len(new_sp) == 1 else None)
        keys = ["rdb"]
        if desc:
            src["desc"] = {"title": desc["text"][:400], **({"url": desc["url"]} if desc["url"] else {})}
            keys.append("desc")
        # (who and when is already on the page, from "authority", as "Discovery"): name the paper itself when RDB lists it
        if desc:
            m = re.search(r"\b%s[a-z]?\.\s+(.+?[.?!])\s+(.+)$" % au["year"], desc["text"])
            if m and 15 < len(m.group(1)) < 260:
                tx.append({"label": "Original description", "text": "%s (%s): “%s” %s" % (au["who"], au["year"], m.group(1).rstrip("."), m.group(2).strip().rstrip(".") + "."), "src": keys})
        if au["bracketed"]:
            tx.append({"label": "Name history", "text": "It was first described in a different genus; the brackets around its authority (%s, %s) show this." % (au["who"], au["year"]), "src": ["rdb"]})
    for lab, t in type_bits(rows, dist_raw):
        if lab == "Type specimen size":
            S.setdefault("size", []).append({"label": "Type specimen", "text": t, "src": ["rdb"]}); have.add("size"); continue
        tx.append({"label": lab, "text": t, "src": ["rdb"]})
    et = etymology_text(txt(rows.get("Etymology", "")), sci)
    if et: tx.append({"label": "Name", "text": et, "src": ["rdb"]}); have.add("naming")
    if any(x["label"] in ("Type locality", "Type specimen") for x in tx): have.add("type")
    if tx: S["taxonomy"] = tx
    # identification and size: the published diagnosis RDB quotes, else a cited Wikipedia description
    dg = txt(rows.get("Diagnosis", "")).replace("\n", " ")
    dg = dg.split("Unfortunately we had to")[0]
    ident = []
    if dg and len(dg) > 60:
        sz, sc = size_of(dg), scale_counts(dg)
        if not sz: sz = size_of(clean(parts.get("Size", "")))
        if sz:
            S["size"] = [{"text": "Its published diagnosis gives %s." % size_words(sz), "src": ["rdb"]}] + S.get("size", [])
            have.add("size")
        if len(sc) >= 2:
            ident.append({"label": "Scales", "text": "The diagnosis in its description gives " + "; ".join(sc) + ".", "src": ["rdb"]})
    W = wikipedia_facts(cid)
    if W:
        src["wp"] = {"title": W["title"], "publisher": "Wikipedia", "url": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(W["title"].replace(" ", "_"))}
        if W["size"] and not any("diagnosis" in x["text"] for x in S.get("size", [])):
            sz = W["size"]
            S["size"] = [{"text": "Its Wikipedia article, citing published descriptions, gives %s." % size_words(sz), "src": ["wp"]}] + S.get("size", [])
            have.add("size")
        if len(W["scales"]) >= 2 and not ident:
            ident.append({"label": "Scales", "text": "Its scale counts, as given in its cited Wikipedia description: " + "; ".join(W["scales"]) + ".", "src": ["wp"]})
    if ident: S["identification"] = ident; have.add("identification")
    sim = [{"id": x, "text": "named as a similar species in The Reptile Database's notes on this snake.", "src": ["rdb"]} for x in similar_ids(parts, sci.split()[0], known, cid)]
    if sim: have.add("similar")
    # syn: RDB's list of the other scientific names (only names, each once, in their first spelling)
    syn = []
    for x in txt(rows.get("Synonym", "")).split("\n"):
        m = re.match(r"^([A-Z][a-z]+(?: \([A-Z][a-z]+\))? [a-z]+(?: [a-z]+)?)\b", x.strip())
        if m and m.group(1) != sci and m.group(1) not in syn: syn.append(m.group(1))
    acc = {"id": cid, "reviewed": TODAY, "status": "limited", "generator": GEN}
    if au: acc["authority"] = au["text"]
    if F: acc["facts"] = F
    acc["sections"] = S
    if sim: acc["similar"] = sim
    if syn: acc["synonyms"] = {"names": ["*%s*" % n for n in syn[:30]], "src": ["rdb"]}
    acc["sources"] = src
    core = have & {"size", "identification"}
    more = have & {"distribution", "habitat", "diet", "conservation", "type", "naming", "similar"}
    acc["ready"] = bool(core) and len(more) >= 2
    if not acc["ready"]:
        acc["not_ready"] = ("no size or identification statement in RDB (description withheld) or a cited Wikipedia description" if not core
                            else "only %d further sourced section(s)" % len(more))
    acc["sections_found"] = sorted(have)
    return acc, None


def cmd_write():
    idx = json.loads(RDB_INDEX.read_text())
    known = set(json.loads(IDS_FILE.read_text())) | {k for k in idx}
    INFO_DIR.mkdir(parents=True, exist_ok=True)
    report = {"_about": "D19-THIN: species accounts written by tools/species_accounts.py for pages that were noindex ('thin'). "
                        "ready = the page becomes indexable; see docs/quality/thinpages-p19.md", "ready": [], "not_ready": {}}
    for cid in thin_ids():
        out = INFO_DIR / (cid + ".json")
        if out.exists() and not json.loads(out.read_text()).get("generator"):
            continue  # a hand-reviewed account: never touched
        f = CACHE / "rdb" / (cid + ".html")
        if (idx.get(cid) or {}).get("found") is False or not f.exists():
            report["not_ready"][cid] = "no species account in The Reptile Database (fossil or not listed)" if (idx.get(cid) or {}).get("found") is False or cid not in idx else "RDB page not fetched yet"
            if out.exists(): out.unlink()
            continue
        acc, why = build_account(cid, f.read_text(), idx, known)
        if not acc:
            report["not_ready"][cid] = why
            if out.exists(): out.unlink()
            continue
        if not acc["sections"]:
            report["not_ready"][cid] = "RDB gives nothing beyond what the page already shows"
            if out.exists(): out.unlink()
            continue
        out.write_text(json.dumps(acc, ensure_ascii=False, indent=2) + "\n")
        if acc["ready"]: report["ready"].append(cid)
        else: report["not_ready"][cid] = acc["not_ready"]
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n")
    print("accounts: ready %d, not ready %d" % (len(report["ready"]), len(report["not_ready"])))


if __name__ == "__main__":
    a = sys.argv[1:] or ["all"]
    lim = int(a[a.index("--limit") + 1]) if "--limit" in a else None
    if a[0] in ("ids", "all"): cmd_ids(build="--build" in a or a[0] == "all")
    if a[0] in ("fetch", "all"): cmd_fetch(lim, wiki="--no-wikipedia" not in a)
    if a[0] in ("write", "all"): cmd_write()
