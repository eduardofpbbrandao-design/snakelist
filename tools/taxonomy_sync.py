#!/usr/bin/env python3
"""Keep SnakeList's living species in step with The Reptile Database (RDB) - a reviewed, repeatable workflow (D19-CAT-WORKFLOW).

Three steps; nothing reaches the app without a person approving it:

  1. snapshot  python3 tools/taxonomy_sync.py snapshot RDB_SEARCH.html --date 2026-12-19
               RDB_SEARCH.html = the page of https://reptile-database.reptarium.cz/advanced_search?taxon=snake&submit=Search
               saved on that date ("Species found: N"). Writes data/taxonomy/rdb-snakes-<date>.json: one row per species with
               the accepted name, the authority, the year and the RDB url - names and authorities only (facts), never RDB's text.

  2. compare   python3 tools/taxonomy_sync.py compare data/taxonomy/rdb-snakes-<date>.json [--cache DIR] [--fetch]
               Compares every living SnakeList card (not the fossil / extinct ones) with the snapshot by exact scientific name,
               then resolves each card whose name RDB does not use and each RDB species with no card through the "Synonym"
               lists of the RDB species pages (fetched politely, one request a second, cached in DIR; --fetch allows fetching).
               Classes: renamed (genus move / spelling / gender ending), lumped (several cards -> one RDB species), duplicate
               (the card's name is a synonym of a species that already has a card), missing (an accepted RDB species with no
               card), not in RDB (kept, flagged), extinct in RDB (recently extinct species RDB counts and SnakeList lists as extinct).
               Writes data/taxonomy/review-<date>.json and docs/quality/taxonomy-<date>.md (the review report).

  3. apply     python3 tools/taxonomy_sync.py apply data/taxonomy/approved-<date>.json [--dry-run] [--cache DIR]
               Applies ONLY what the approved file lists (copy the review's sections you agree with into it):
                 "rename": [{"id", "to", "authority"?, "family"?}]  the card keeps its id (Seen, Want to see, Following, notes,
                           photos, sightings and cloud saves are keyed by it - nothing moves); its shown scientific name becomes
                           the accepted one, the old name becomes a searchable synonym, its page keeps its URL.
                 "merge":  [{"id", "into"}]  a true duplicate: the card goes, SL_ALIAS sends everything a person marked on it to
                           "into" (tools/remove_cards.py), and its old page becomes a redirect.
                 "add":    ["Genus species", ...]  a new card at the END of the list (the habitat bitsets stay valid) built like
                           every other card (tools/new_species.py card_html), with the facts RDB gives: authority, family,
                           countries (SnakeList's own country names; provinces are never guessed), an English common name
                           only when RDB lists one, the original description when RDB's reference list has it.
               Then writes data/taxonomy/names.json (the synonym index + taxonomy facts the species pages and the app read),
               the app's #taxo-data block, data/authorities.json entries and the #nf-data block (tools/new_species.py).
               Run python3 build-site.py afterwards (species pages, counts, sitemap).
Photos for added species: tools/taxonomy_photos.py (openly licensed, research-grade iNaturalist photos; see its notes).
"""
import argparse, datetime, html, json, os, re, subprocess, sys, time, unicodedata, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
APP = os.path.join(ROOT, "snakelist-synced.html")
TAXDIR = os.path.join(ROOT, "data", "taxonomy")
NAMES = os.path.join(TAXDIR, "names.json")
UA = "SnakeList-data-check/1.0 (species checklist; one request per second)"
RDB = "https://reptile-database.reptarium.cz"
TAXO_TAG = '<script type="application/json" id="taxo-data">'
TAXO_BEFORE = '<script type="application/json" id="habitat-data">'
# a synonym line that is not the species' own name (a misidentification, part of another species, a mistake)
NOT_OWN = re.compile(r"\bpart\b|partim|in error|\bnon\b|sensu|not of|misidentif|\bnec\b|\bauct", re.I)


# ---------------------------------------------------------------- reading
def plain(h):
    h = re.sub(r"<br\s*/?>", "\n", h)
    t = html.unescape(re.sub(r"<[^>]+>", " ", h)).replace("\xa0", " ")
    return "\n".join(re.sub(r"[ \t\r\f\v]+", " ", x).strip() for x in t.split("\n")).strip()


def read_snapshot_html(path):
    s = open(path, encoding="utf-8", errors="replace").read()
    m = re.search(r"Species found:\s*([\d,]+)", s)
    rows = []
    for href, name, auth in re.findall(r"<li><a href='/([^'?]+)\?search_param=[^']*'><em>([^<]+)</em>\s*([^<]*)</a></li>", s):
        name, auth = html.unescape(name).strip(), html.unescape(auth).strip()
        y = re.search(r"(\d{4})\)?\s*$", auth)
        rows.append({"name": name, "authority": auth, "year": int(y.group(1)) if y else None, "url": RDB + "/" + href})
    return (int(m.group(1).replace(",", "")) if m else None), rows


def cards(app_text):
    """every card: id, shown scientific name, common name or None, family, countries, extinct/fossil"""
    sys.path.insert(0, os.path.join(ROOT, "tools"))
    from build_about_stats import gone_ids
    gone = gone_ids(app_text)
    out = []
    for m in re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>(.{0,700}?)<div class="card-tags">', app_text, re.S):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        nm = re.search(r'<div class="card-name( is-sci)?">([^<]*)</div>', m.group(2))
        sc = re.search(r'<div class="card-sci">([^<]*)</div>', m.group(2))
        is_sci = bool(nm and nm.group(1))
        sci = html.unescape((nm.group(2) if is_sci else sc.group(1)) if (nm or sc) else "").strip()
        out.append({"id": a["id"], "sci": sci, "name": None if is_sci else html.unescape(nm.group(2)) if nm else None,
                    "family": html.unescape(a.get("family", "")), "countries": [x for x in html.unescape(a.get("countries", "")).split("|") if x],
                    "gone": a["id"] in gone})
    return out


def rdb_page(name, cache, fetch):
    """the parsed RDB species page of an accepted name (cached); None if not cached and fetching is off"""
    g, sp = name.split(" ", 1)
    f = os.path.join(cache, "sp_%s_%s.html" % (g, sp.replace(" ", "_")))
    if not (os.path.exists(f) and os.path.getsize(f) > 1000):
        if not fetch: return None
        url = RDB + "/species?" + urllib.parse.urlencode({"genus": g, "species": sp})
        for k in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                    open(f, "wb").write(r.read())
                break
            except Exception:
                time.sleep(5 * (k + 1))
        time.sleep(1.05)
        if not os.path.exists(f): return None
    return parse_page(open(f, encoding="utf-8", errors="replace").read())


def parse_page(page):
    rows = {}
    for a, b in re.findall(r"<tr[^>]*>\s*<td[^>]*>(.*?)</td>\s*<td[^>]*>(.*?)</td>\s*</tr>", page, re.S):
        k = plain(a)
        if k and k not in rows: rows[k] = b
    if "Higher Taxa" not in rows: return {"found": False}
    out = {"found": True, "family": re.sub(r"\s*\(.*?\)", "", plain(rows["Higher Taxa"]).split(",")[0]).strip()}  # "Pareidae (Xylophiinae)" -> Pareidae
    eng = []
    for line in plain(rows.get("Common Names", "")).split("\n"):
        m = re.match(r"E:\s*(.+)", line.strip())
        if m: eng += [x.strip() for x in m.group(1).split(",") if x.strip()]
    out["common_en"] = eng
    syn = []
    for line in plain(rows.get("Synonym", "")).split("\n"):
        m = re.match(r"([A-Z][a-z]+(?:\s+\([A-Z][a-z]+\))?\s+[a-z][a-z\-]+(?:\s+[a-z][a-z\-]+)?)", line.strip())
        if m: syn.append((re.sub(r"\s+\([A-Z][a-z]+\)", "", m.group(1)), line.strip()))
    out["synonyms"] = syn
    out["dist"] = plain(rows.get("Distribution", ""))
    refs = []
    for li in re.findall(r"<li>(.*?)</li>", rows.get("References", ""), re.S):
        link = re.search(r"href='([^']+)'[^>]*>get paper here", li)
        t = plain(re.sub(r"\s*-\s*<a[^>]*>get paper here</a>", "", li)).replace("\n", " ").strip()
        refs.append([t, link.group(1) if link else None])
    out["refs"] = refs
    return out


def fold(s):
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def original_reference(authority, refs):
    """RDB's reference for the original description: the one entry whose first author and year match the authority"""
    a = re.sub(r"[()]", "", authority or "")
    y = re.search(r"(\d{4})\s*$", a)
    if not y: return None
    first = re.split(r",|&| in | and ", a[:y.start()])[0].strip()
    first = re.sub(r"\bet al\.?", "", first).strip()
    if not first: return None
    sur = fold(first.split()[-1])
    hits = [r for r in refs if fold(r[0]).startswith(sur) and re.search(r"\b%s[a-z]?\." % y.group(1), r[0])]
    if len(hits) != 1: return None
    return {"text": hits[0][0][:400], "url": hits[0][1]}


def countries_of(dist, names):
    import range_gaps
    sure, _unsure = range_gaps.rdb_countries(dist or "", names)
    return sorted(sure)


# ---------------------------------------------------------------- compare
def stem(e):
    for suf in ("ae", "us", "um", "a", "is", "e", "i", "o"):
        if e.endswith(suf) and len(e) - len(suf) >= 4: return e[:-len(suf)]
    return e


def lev(a, b):
    p = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        c = [i]
        for j, cb in enumerate(b, 1): c.append(min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (ca != cb)))
        p = c
    return p[-1]


def synonym_lines(page, g, e, sub=True):
    """the page's synonym lines that are the name Genus epithet (or, with sub, a subspecies with that epithet), and not a
    misidentification. The exact binomial wins: subspecies lines count only when no line has the binomial itself."""
    exact, subs = [], []
    for nm, line in page.get("synonyms", []):
        if NOT_OWN.search(line): continue
        w = nm.split()
        if w[0] == g and w[1] == e and len(w) == 2: exact.append(line)
        elif len(w) > 2 and w[0] == g and e in (w[1], w[2]): exact.append(line)   # "Genus other epithet" / the nominate form
        elif len(w) > 2 and w[2] == e and w[0] == g: subs.append(line)   # a subspecies of this genus (never another genus' homonym)
    return exact or (subs if sub else [])


def compare(snap_path, cache, fetch):
    snap = json.load(open(snap_path, encoding="utf-8"))
    rdb = {r["name"]: r for r in snap["species"]}
    app = open(APP, encoding="utf-8").read()
    C = cards(app)
    living = [c for c in C if not c["gone"]]
    by_sci = {c["sci"]: c for c in living}
    gone_in_rdb = [c for c in C if c["gone"] and c["sci"] in rdb]
    exact = [c for c in living if c["sci"] in rdb]
    unmatched = [c for c in living if c["sci"] not in rdb]
    missing = [n for n in rdb if n not in by_sci and n not in {c["sci"] for c in gone_in_rdb}]
    pages = {}
    for n in missing:
        p = rdb_page(n, cache, fetch)
        if p: pages[n] = p
    res = {}
    # pass 1: the card's name in the synonym list of an RDB species that has no card
    for c in unmatched:
        g, e = c["sci"].split(" ", 1)
        hits = {n: synonym_lines(p, g, e, sub=False) for n, p in pages.items()}
        hits = {n: l for n, l in hits.items() if l}
        if not hits:
            hits = {n: synonym_lines(p, g, e) for n, p in pages.items()}
            hits = {n: l for n, l in hits.items() if l and (n.split(" ")[0] == g or any(x.split()[0] == g for x in l))}
        if not hits:  # "Genus epitheton - AUTHOR year (in error)": an incorrect spelling of the same name -> a spelling correction
            for n, p in pages.items():
                g2, e2 = n.split(" ", 1)
                if g2 == g and lev(e, e2) <= 2:
                    l = [x for nm, x in p.get("synonyms", []) if nm == c["sci"] and re.search(r"in error", x)]
                    if l: hits[n] = l
        if len(hits) > 1:
            st = [n for n in hits if stem(n.split(" ")[1]) == stem(e)]
            if len(st) > 1: st = [n for n in st if n.split(" ")[0] == g] or st  # (the same genus first)
            hits = {n: hits[n] for n in st} if len(st) == 1 else hits
        if len(hits) == 1:
            n = list(hits)[0]; res[c["id"]] = {"to": n, "evidence": hits[n][0], "has_card": False}
        elif hits:
            res[c["id"]] = {"ambiguous": sorted(hits)}  # (pass 2 may still find the one species that has a card)
    known = set(json.loads(re.search(r"var ISO = (\{.*?\});", app).group(1)))
    # pass 2: the card's name in the synonym list of an RDB species that HAS a card (a duplicate or a lumped name):
    # candidates = similar epithets in any genus, then the genus' species that share a country with the card
    names = list(rdb)
    for c in unmatched:
        if c["id"] in res and "to" in res[c["id"]]: continue
        g, e = c["sci"].split(" ", 1); cc = set(c["countries"]); cands = []
        for n in names:
            g2, e2 = n.split(" ", 1)
            if stem(e2) == stem(e) or (g2 == g and lev(e, e2) <= 2) or (len(e) > 5 and lev(e, e2) <= 1): cands.append(n)
            elif cc & set((by_sci.get(n) or {}).get("countries", [])) and lev(e[:-2], e2[:-2]) <= 3: cands.append(n)
        same = sorted((-len(cc & set((by_sci.get(n) or {}).get("countries", []))), n) for n in names if n.split(" ")[0] == g)
        # the order: the same genus (by shared countries) first, then the same epithet in other genera, then the rest
        cands = [n for n in cands if n.split(" ")[0] == g] + [n for k, n in same if k < 0][:12] + \
            [n for n in cands if n.split(" ")[0] != g and n.split(" ")[1] == e] + [n for n in cands if n.split(" ")[0] != g]
        for n in dict.fromkeys(cands):
            p = pages.get(n) or rdb_page(n, cache, fetch)
            if not p: continue
            pages[n] = p
            l = synonym_lines(p, g, e)
            # a name in another genus counts only where that species lives in one of the card's countries (old homonyms such
            # as "Ahaetulla oxyrhyncha GUNTHER 1858" for a Caribbean Uromacer, or a subspecies epithet reused in another genus)
            if l and n.split(" ")[0] != g:
                oc = set((by_sci.get(n) or {}).get("countries") or countries_of(p.get("dist"), known))
                if cc and oc and not (cc & oc): continue
            if l: res[c["id"]] = {"to": n, "evidence": l[0], "has_card": n in by_sci}; break
        else:
            if c["id"] in res and "ambiguous" in res[c["id"]]:  # still ambiguous: keep the one in the same genus, if only one is
                sg = [n for n in res[c["id"]]["ambiguous"] if n.split(" ")[0] == g]
                if len(sg) == 1:
                    l = synonym_lines(pages[sg[0]], g, e) or ["(same genus)"]
                    res[c["id"]] = {"to": sg[0], "evidence": l[0], "has_card": sg[0] in by_sci}
    # pass 3: a card whose name is a misspelling of a species that has a card (RDB does not list misspellings as synonyms):
    # same genus and an epithet one or two letters apart (or a gender ending), or the same epithet and a genus one letter apart,
    # and the two share a country
    for c in unmatched:
        if c["id"] in res and "to" in res[c["id"]]: continue
        g, e = c["sci"].split(" ", 1); cc = set(c["countries"])
        near = [n for n in rdb if n not in {x["sci"] for x in gone_in_rdb} and ((n.split(" ")[0] == g and (lev(e, n.split(" ")[1]) <= 2 or stem(e) == stem(n.split(" ")[1])))
                or (n.split(" ")[1] == e and lev(g, n.split(" ")[0]) <= 1))
                and (not cc or cc & set((by_sci.get(n) or {}).get("countries") or countries_of((pages.get(n) or rdb_page(n, cache, fetch) or {}).get("dist"), known)))]
        if len(near) == 1: res[c["id"]] = {"to": near[0], "evidence": "spelling: %s vs %s (no RDB synonym line; one or two letters apart, same range)" % (c["sci"], near[0]), "has_card": near[0] in by_sci, "spelling": True}
    renamed, duplicates, lumped, not_in = [], [], [], []
    target_cards = {}
    for c in unmatched:
        r = res.get(c["id"])
        if not r or "to" not in r: not_in.append({"id": c["id"], "sci": c["sci"], "note": "ambiguous: " + ", ".join(r["ambiguous"]) if r else "no RDB species lists this name"}); continue
        if r["has_card"]:
            duplicates.append({"id": c["id"], "sci": c["sci"], "into": by_sci[r["to"]]["id"], "into_sci": r["to"], "evidence": r["evidence"]})
        else:
            target_cards.setdefault(r["to"], []).append((c, r))
    for to, L in sorted(target_cards.items()):
        for c, r in L:
            g, e = c["sci"].split(" ", 1); g2, e2 = to.split(" ", 1)
            close = stem(e) == stem(e2) or lev(e, e2) <= 2
            kind = ("spelling" if close else "now part of another species") if g == g2 else ("genus move" if close else "genus move + now part of another species")
            row = {"id": c["id"], "sci": c["sci"], "to": to, "kind": kind, "evidence": r["evidence"], "authority": rdb[to]["authority"]}
            (lumped if len(L) > 1 else renamed).append(row)
    claimed = set(target_cards)
    miss = []
    for n in missing:
        if n in claimed: continue
        p = pages.get(n) or {}
        miss.append({"name": n, "authority": rdb[n]["authority"], "year": rdb[n]["year"], "url": rdb[n]["url"], "family": p.get("family"),
                     "common_en": p.get("common_en") or [], "countries": countries_of(p.get("dist"), known),
                     "original": original_reference(rdb[n]["authority"], p.get("refs") or []),
                     "synonyms": sorted({s for s, _ in p.get("synonyms", []) if len(s.split()) == 2 and s != n})})
    return {"snapshot": os.path.relpath(snap_path, ROOT), "date": snap["date"], "rdb_total": snap["total"],
            "app": {"cards": len(C), "living": len(living), "extinct_or_fossil": len(C) - len(living)},
            "exact": len(exact), "renamed": renamed, "lumped": lumped, "duplicates": duplicates, "missing": miss,
            "not_in_rdb": not_in, "extinct_in_rdb": [{"id": c["id"], "sci": c["sci"]} for c in gone_in_rdb]}


def report_md(rv):
    L = ["# Taxonomy review %s: SnakeList's living species vs The Reptile Database" % rv["date"], "",
         "Snapshot: `%s` (%s species). Generated by `tools/taxonomy_sync.py compare` - a review list, nothing applied." % (rv["snapshot"], "{:,}".format(rv["rdb_total"])), "",
         "| | count |", "|---|---|",
         "| SnakeList cards / living / extinct+fossil | %d / %d / %d |" % (rv["app"]["cards"], rv["app"]["living"], rv["app"]["extinct_or_fossil"]),
         "| living cards whose name RDB uses | %d |" % rv["exact"],
         "| renamed (one card -> one RDB species with no card) | %d |" % len(rv["renamed"]),
         "| lumped (several cards -> one RDB species) | %d |" % len(rv["lumped"]),
         "| duplicates (synonym of a species that has a card) | %d |" % len(rv["duplicates"]),
         "| RDB species with no card (missing) | %d |" % len(rv["missing"]),
         "| cards RDB does not list (flagged) | %d |" % len(rv["not_in_rdb"]),
         "| recently extinct species RDB counts (SnakeList: extinct) | %d |" % len(rv["extinct_in_rdb"]), ""]
    def tab(title, rows, cols):
        L.extend(["## %s (%d)" % (title, len(rows)), "", "| " + " | ".join(c for c, _ in cols) + " |", "|" + "---|" * len(cols)])
        for r in rows: L.append("| " + " | ".join(str(f(r)).replace("|", "/") for _, f in cols) + " |")
        L.append("")
    tab("Renamed", rv["renamed"], [("card id", lambda r: r["id"]), ("SnakeList name", lambda r: "*%s*" % r["sci"]), ("RDB accepted", lambda r: "*%s* %s" % (r["to"], r["authority"])), ("kind", lambda r: r["kind"]), ("RDB synonym line", lambda r: r["evidence"])])
    tab("Lumped", rv["lumped"], [("card id", lambda r: r["id"]), ("SnakeList name", lambda r: "*%s*" % r["sci"]), ("RDB accepted", lambda r: "*%s*" % r["to"]), ("RDB synonym line", lambda r: r["evidence"])])
    tab("Duplicates", rv["duplicates"], [("card id", lambda r: r["id"]), ("SnakeList name", lambda r: "*%s*" % r["sci"]), ("same species as card", lambda r: "%s (*%s*)" % (r["into"], r["into_sci"])), ("RDB synonym line", lambda r: r["evidence"])])
    tab("Missing", rv["missing"], [("RDB accepted", lambda r: "*%s* %s" % (r["name"], r["authority"])), ("family", lambda r: r["family"]), ("countries", lambda r: ", ".join(r["countries"])), ("English name (RDB)", lambda r: ", ".join(r["common_en"]))])
    tab("Not in RDB (kept, flagged)", rv["not_in_rdb"], [("card id", lambda r: r["id"]), ("name", lambda r: "*%s*" % r["sci"]), ("note", lambda r: r["note"])])
    tab("Extinct species RDB counts", rv["extinct_in_rdb"], [("card id", lambda r: r["id"]), ("name", lambda r: "*%s*" % r["sci"])])
    return "\n".join(L) + "\n"


# ---------------------------------------------------------------- apply
def set_card_sci(s, cid, new_sci):
    """the card's shown scientific name (its id stays): .card-sci, or the big name and data-name of a card with no common name"""
    m = re.search(r'<div class="card" data-id="%s"[^>]*>.*?<div class="card-tags">' % re.escape(cid), s, re.S)
    if not m: raise SystemExit("no card " + cid)
    blk = m.group(0); e = html.escape(new_sci, quote=True)
    if 'class="card-name is-sci"' in blk:
        blk2 = re.sub(r'(<div class="card-name is-sci">)[^<]*(</div>)', lambda t: t.group(1) + e + t.group(2), blk, count=1)
        blk2 = re.sub(r'( data-name=")[^"]*(")', lambda t: t.group(1) + e + t.group(2), blk2, count=1)
    else:
        blk2 = re.sub(r'(<div class="card-sci">)[^<]*(</div>)', lambda t: t.group(1) + e + t.group(2), blk, count=1)
    return s[:m.start()] + blk2 + s[m.end():]


def set_card_family(s, cid, fam):
    m = re.search(r'<div class="card" data-id="%s"[^>]*>.*?</div></div>\s*\n' % re.escape(cid), s, re.S)
    line_end = s.index("\n", m.start()); line = s[m.start():line_end]
    old = re.search(r'data-family="([^"]*)"', line).group(1)
    if old == fam: return s
    line2 = line.replace('data-family="%s"' % old, 'data-family="%s"' % fam, 1).replace('<span class="tag">%s</span>' % old, '<span class="tag">%s</span>' % fam, 1)
    return s[:m.start()] + line2 + s[line_end:]


def write_taxo_block(s, names):
    """#taxo-data: {"v": date, "syn": {id: "older name|..."}, "acc": {id: accepted name}} - search + genus of renamed cards"""
    data = {"v": names["date"], "src": names["source"],
            # older names, plus the names of cards merged into this one (searching "Vipera walser" finds the Adder)
            "syn": {k: "|".join(dict.fromkeys((v.get("synonyms") or []) + (v.get("merged") or []))) for k, v in sorted(names["species"].items())
                    if v.get("synonyms") or v.get("merged")},
            "acc": {k: v["accepted"] for k, v in sorted(names["species"].items()) if v.get("formerly")}}
    block = TAXO_TAG + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "</script>\n"
    i = s.find(TAXO_TAG)
    if i >= 0: return s[:i] + block + s[s.index("</script>\n", i) + len("</script>\n"):]
    if s.count(TAXO_BEFORE) != 1: raise SystemExit("could not find #habitat-data")
    return s.replace(TAXO_BEFORE, block + TAXO_BEFORE)


def apply(approved_path, cache, dry, fetch):
    import new_species as NS
    ap = json.load(open(approved_path, encoding="utf-8"))
    snap = json.load(open(os.path.join(ROOT, ap["snapshot"]), encoding="utf-8"))
    rdb = {r["name"]: r for r in snap["species"]}
    s = open(APP, encoding="utf-8").read()
    C = {c["id"]: c for c in cards(s)}
    known = set(json.loads(re.search(r"var ISO = (\{.*?\});", s).group(1)))
    names = json.load(open(NAMES, encoding="utf-8")) if os.path.exists(NAMES) else {}
    names.update({"_about": "SnakeList's taxonomy facts from The Reptile Database, written by tools/taxonomy_sync.py apply (approved changes only). "
                            "species[id]: accepted name, authority, RDB url, synonyms (older names - searchable), formerly (the name SnakeList showed before), "
                            "added (a species SnakeList did not have), original (RDB's reference for the original description), common_en (RDB's English name).",
                  "source": "The Reptile Database (reptile-database.reptarium.cz)", "snapshot_file": ap["snapshot"], "date": snap["date"], "rdb_total": snap["total"],
                  "rdb_stats": snap.get("stats")})
    sp = names.setdefault("species", {})
    auth = json.load(open(os.path.join(ROOT, "data", "authorities.json"), encoding="utf-8"))
    log = []
    FAMS = {c["family"] for c in C.values() if c["family"]}
    # renames: the id stays
    for r in ap.get("rename", []):
        c = C[r["id"]]; to = r["to"]
        p = rdb_page(to, cache, fetch) or {}
        fam = r.get("family") or (p.get("family") if p.get("family") in FAMS else None)
        if c["sci"] != to:
            s = set_card_sci(s, r["id"], to)
            log.append("rename %s: %s -> %s" % (r["id"], c["sci"], to))
        if fam and fam != c["family"]:
            s = set_card_family(s, r["id"], fam); log.append("  family of %s: %s -> %s (The Reptile Database)" % (r["id"], c["family"], fam))
        e = sp.setdefault(r["id"], {})
        old = e.get("formerly") or []
        if c["sci"] != to and c["sci"] not in old: old.append(c["sci"])
        syn = [x for x in dict.fromkeys(old + [x for x, _ in p.get("synonyms", []) if len(x.split()) == 2 and x != to]) if x != to]
        e.update({"accepted": to, "authority": rdb[to]["authority"], "url": rdb[to]["url"], "formerly": old, "synonyms": syn[:12],
                  "kind": r.get("kind", "renamed")})
        if rdb[to]["authority"]: auth[r["id"]] = nice_authority(rdb[to]["authority"])
    cards_sci = {c["id"]: c["sci"] for c in cards(s)}
    # merges (true duplicates)
    merges = ["%s=%s" % (m["id"], m["into"]) for m in ap.get("merge", []) if m["id"] in C]
    pm = re.search(r'(<script type="application/json" id="photo-index">)(.*?)(</script>)', s, re.S)
    PI = json.loads(pm.group(2)); moved = 0
    for m in ap.get("merge", []):
        if m["id"] in PI["items"] and m["into"] not in PI["items"]:
            PI["items"][m["into"]] = PI["items"][m["id"]]; moved += 1; log.append("photo of %s -> %s (the same species)" % (m["id"], m["into"]))
    if moved: s = s[:pm.start(2)] + json.dumps(PI, ensure_ascii=False, separators=(",", ":")) + s[pm.end(2):]
    for m in ap.get("merge", []):
        if m["id"] not in C: continue
        tgt = sp.setdefault(m["into"], {})
        f = tgt.setdefault("merged", [])
        if C[m["id"]]["sci"] not in f: f.append(C[m["id"]]["sci"])
        log.append("merge %s (%s) into %s" % (m["id"], C[m["id"]]["sci"], m["into"]))
    # additions: type / venomous from SnakeList's cards of the same genus - read from each card's shown (accepted) name, so the
    # renamed cards count for their new genus - else the family (tools/new_species.py derive; every case is in the log)
    by_genus_index = {}
    for k, d in NS.card_index(s).items():
        cs = cards_sci.get(k)
        by_genus_index[k] = dict(d, id=NS_id(cs) if cs else k)
    new = []
    renamed_to = {r["to"] for r in ap.get("rename", [])}
    for n in ap.get("add", []):
        cid = NS_id(n)
        if cid in C or n in renamed_to: continue  # (a species a renamed card now is, is not added twice)
        p = rdb_page(n, cache, fetch)
        if not p or not p.get("found"): log.append("SKIP add %s: no RDB page" % n); continue
        ov = (ap.get("add_overrides") or {}).get(n) or {}   # reviewed by hand: countries RDB names in words the parser misses, etc.
        countries = ov.get("countries") or countries_of(p.get("dist"), known)
        # p20: sourced country corrections (data/country-corrections.json) - never put a removed country on a new card
        import country_corrections
        _cc = country_corrections.load().get(cid) or {"off": set(), "add": []}
        countries = [x for x in countries if x not in _cc["off"]] + [x for x in _cc["add"] if x not in countries]
        en = p.get("common_en") or []
        gf = sorted((-sum(1 for x in C.values() if not x["gone"] and x["sci"].split(" ")[0] == n.split(" ")[0] and x["family"] == f), f)
                    for f in {x["family"] for x in C.values() if x["sci"].split(" ")[0] == n.split(" ")[0] and x["family"]})
        # the family SnakeList already uses for the genus (one family scheme on the site), else RDB's
        entry = {"id": cid, "sci": n, "name": en[0] if en else None, "family": gf[0][1] if gf else p["family"], "countries": countries}
        entry.update({k: v for k, v in ov.items() if k in ("type", "venomous", "continents")})
        e2, notes = NS.derive(entry, by_genus_index)
        if not e2.get("countries") or not e2.get("continents"):
            log.append("SKIP add %s: RDB's distribution names no country SnakeList knows" % n); continue
        errs = NS.check(e2, known, True)
        if errs: log.append("SKIP add %s: %s" % (n, "; ".join(errs))); continue
        new.append(e2)
        syn = sorted({x for x, _ in p.get("synonyms", []) if len(x.split()) == 2 and x != n})
        sp[cid] = {"accepted": n, "authority": rdb[n]["authority"], "url": rdb[n]["url"], "added": snap["date"], "synonyms": syn[:12],
                   "common_en": en, "original": original_reference(rdb[n]["authority"], p.get("refs") or []),
                   "derived": notes + (["by hand: " + ov["note"]] if ov.get("note") else [])}
        auth[cid] = nice_authority(rdb[n]["authority"])
        log.append("add %s (%s; %s)" % (cid, p["family"], ", ".join(countries)))
    if new: s, old_n, total = NS.add_cards(s, new); log.append("cards %d -> %d" % (old_n, total))
    s = write_taxo_block(s, names)
    names["species"] = dict(sorted(sp.items()))
    print("\n".join(log))
    if dry: print("dry run - nothing written"); return
    open(APP, "w", encoding="utf-8").write(s)
    json.dump(names, open(NAMES, "w", encoding="utf-8"), ensure_ascii=False, indent=1); open(NAMES, "a").write("\n")
    with open(os.path.join(ROOT, "data", "authorities.json"), "w", encoding="utf-8") as fh:  # (the file's order and layout stay; new ones at the end)
        json.dump(auth, fh, ensure_ascii=False, indent=2); fh.write("\n")
    if merges: subprocess.run([sys.executable, os.path.join(ROOT, "tools", "remove_cards.py")] + merges, check=True)
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "new_species.py")], check=True)  # the #nf-data block (years from authorities)
    s = open(APP, encoding="utf-8").read()
    s = write_taxo_block(s, json.load(open(NAMES, encoding="utf-8")))
    open(APP, "w", encoding="utf-8").write(s)
    print("now run: python3 build-site.py")


def NS_id(n):
    return re.sub(r"[^a-z0-9]+", "-", fold(n)).strip("-")


def nice_authority(a):
    """RDB writes authors in capitals ("(SHAW, 1802)"); SnakeList's authorities use normal case ("(Shaw, 1802)")"""
    def word(w):
        if w.lower() in ("in", "and", "et", "al.", "de", "du", "van", "von", "der", "den", "la", "le", "del"): return w.lower()
        return "-".join(x[:1].upper() + x[1:].lower() if x.isupper() else x for x in w.split("-"))
    return re.sub(r"[^\s,&()]+", lambda m: word(m.group(0)), a or "")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("snapshot"); a.add_argument("html"); a.add_argument("--date", required=True); a.add_argument("--stats", default=None, help='e.g. "Serpentes 4,252 (RDB SpeciesStat, October 2026)"')
    b = sub.add_parser("compare"); b.add_argument("snapshot"); b.add_argument("--cache", default="/tmp/snakelist-rdb-cache"); b.add_argument("--fetch", action="store_true")
    c = sub.add_parser("apply"); c.add_argument("approved"); c.add_argument("--cache", default="/tmp/snakelist-rdb-cache"); c.add_argument("--fetch", action="store_true"); c.add_argument("--dry-run", action="store_true")
    x = ap.parse_args()
    os.makedirs(TAXDIR, exist_ok=True)
    if x.cmd == "snapshot":
        total, rows = read_snapshot_html(x.html)
        if total != len(rows): sys.exit("the page says %s species but lists %d" % (total, len(rows)))
        out = os.path.join(TAXDIR, "rdb-snakes-%s.json" % x.date)
        json.dump({"_about": "The Reptile Database's list of snake species (advanced search, higher taxon 'snake'), saved on %s. Names, "
                             "authorities and links only (facts); no text of the database is copied. Made by tools/taxonomy_sync.py snapshot." % x.date,
                   "source": RDB + "/advanced_search?taxon=snake&submit=Search", "date": x.date, "total": total, "stats": x.stats,
                   "species": []}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        t = open(out, encoding="utf-8").read().rstrip()  # one species per line (a small, readable diff between two snapshots)
        t = t.replace('"species": []', '"species": [\n' + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n ]")
        open(out, "w", encoding="utf-8").write(t + "\n")
        print("wrote %s (%d species)" % (os.path.relpath(out, ROOT), total))
    elif x.cmd == "compare":
        os.makedirs(x.cache, exist_ok=True)
        rv = compare(x.snapshot, x.cache, x.fetch)
        d = rv["date"]
        json.dump(rv, open(os.path.join(TAXDIR, "review-%s.json" % d), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        open(os.path.join(ROOT, "docs", "quality", "taxonomy-%s.md" % d), "w", encoding="utf-8").write(report_md(rv))
        print("exact %d, renamed %d, lumped %d, duplicates %d, missing %d, not in RDB %d, extinct in RDB %d" % (
            rv["exact"], len(rv["renamed"]), len(rv["lumped"]), len(rv["duplicates"]), len(rv["missing"]), len(rv["not_in_rdb"]), len(rv["extinct_in_rdb"])))
    else:
        apply(x.approved, x.cache, x.dry_run, x.fetch)


if __name__ == "__main__":
    main()
