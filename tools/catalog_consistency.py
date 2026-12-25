#!/usr/bin/env python3
"""SnakeList's catalogue in one place, and a check that every list on the site agrees with it (D23-CENTRAL, D23-SELFDIFF,
D23-TESTS; 23 Dec 2026, Eduardo: "EVEN SOME SPECIES THAT APPEAR ON THE 'ALL SPECIES IN SNAKELIST' PAGE ARE MISSING FROM
OTHER PARTS OF SNAKELIST").

The authoritative catalogue is the checklist's species cards in snakelist-synced.html (one card = one accepted species; the
card id is the stable id every saved list, sighting and page uses). Everything else is generated from those cards by
build-site.py / build_species.py. This script:

  1. writes data/catalog/catalog.json - one row per species read from the cards plus the taxonomy files
     (id, accepted name, common name, family, genus, living/extinct/fossil, authority, older names, references,
     page, photo, verification status), so tools and people can read the catalogue without parsing the app;
  2. compares every other list and number the site has with it - the A-Z "All species" page, the built index.html cards,
     the species pages, family / genus / country pages, sitemaps, search synonyms, merged-name aliases, Camera ID classes,
     the 3D profiles, About stats, llms.txt and the page texts that print totals - and writes
     docs/quality/catalog-p23-diff.md (+ data/catalog/consistency.json);
  3. exits with status 1 when an accepted species would disappear somewhere (missing card, page, A-Z entry, family page,
     search name, synonym pointing nowhere, wrong family / status, a wrong total). build-site.py runs it last and stops.

Usage:  python3 tools/catalog_consistency.py [--http http://127.0.0.1:PORT/] [--no-write]
        --http also requests every species page from a running local server and expects HTTP 200.
Reads only public data (never prints card markup).
"""
import argparse, collections, html as H, json, os, re, sys, unicodedata, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda *p: os.path.join(ROOT, *p)


def slugify(t):  # the same as build_species.slugify / the app's SL_SLUG
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(ch for ch in t if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def page_name(c):  # the same as build_species.page_name
    n = slugify(c["name"]) if not c["is_sci"] else ""
    return (n + "-" + c["id"]) if n and n != c["id"] else c["id"]


def jblock(app, i):
    m = re.search(r'<script type="application/json" id="%s">(.*?)</script>' % i, app, re.S)
    return json.loads(m.group(1)) if m else {}


def load_cards(app):
    """the cards, read exactly the way build_species.build() reads them"""
    extinct = dict(re.findall(r'"([a-z0-9-]+)": "((?:Extinct|Possibly extinct)[^"]*)"', app.split("const EXTINCT = ", 1)[1].split("};", 1)[0]))
    fossils = set(re.findall(r'"([a-z0-9-]+)"', app.split("// prehistoric snakes known only from fossil bones", 1)[1].split("]", 1)[0]))
    cards = []
    for k, m in enumerate(re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>(.*?)<div class="card-bottom">', app, re.S)):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        body = m.group(2)
        nm = re.search(r'<div class="card-name( is-sci)?">(.*?)</div>', body)
        sci = re.search(r'<div class="card-sci">(.*?)</div>', body)
        tags = [re.sub(r"<[^>]+>", "", t).strip() for t in re.findall(r'<span class="tag[^"]*">(.*?)</span>', body)]
        c = {"id": a["id"], "k": k, "name": H.unescape(nm.group(2)).strip() if nm else "", "is_sci": bool(nm and nm.group(1)),
             "sci": H.unescape(sci.group(1)).strip() if sci else "", "type": a.get("type", ""),
             "family": next((t for t in tags if t.endswith("idae")), ""), "data_family": H.unescape(a.get("family", "")),
             "countries": [x for x in H.unescape(a.get("countries", "")).split("|") if x],
             "continents": [x for x in a.get("continents", "").split("|") if x]}
        if c["is_sci"]: c["sci"] = c["name"]
        c["genus"] = c["sci"].split(" ")[0] if c["sci"] else ""
        c["status"] = "fossil" if c["id"] in fossils else ("extinct" if c["id"] in extinct else "living")
        c["extinct_note"] = extinct.get(c["id"], "")
        cards.append(c)
    return cards, extinct, fossils


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--http", default="")
    ap.add_argument("--no-write", action="store_true")
    args = ap.parse_args()
    app = open(J("snakelist-synced.html"), encoding="utf-8").read()
    cards, extinct, fossils = load_cards(app)
    by_id = {c["id"]: c for c in cards}
    fails, notes = [], []          # fails stop the build; notes are reported
    F = lambda kind, msg, names=None: fails.append({"check": kind, "msg": msg, "species": names or []})
    N = lambda kind, msg, names=None: notes.append({"check": kind, "msg": msg, "species": names or []})
    R = collections.OrderedDict()  # per-check numbers for the report

    # ---------------------------------------------------------------- the catalogue's own sanity
    ids = [c["id"] for c in cards]
    dup = [i for i, n in collections.Counter(ids).items() if n > 1]
    if dup: F("cards", "duplicate card ids", dup)
    sci_dup = [n for n, k in collections.Counter(c["sci"].lower() for c in cards).items() if k > 1]
    if sci_dup: F("cards", "two cards with the same scientific name", sci_dup)
    nofam = [c["id"] for c in cards if not c["family"]]
    nofam_living = [i for i in nofam if by_id[i]["status"] == "living"]
    if nofam_living: F("cards", "living species with no family", nofam_living)
    if nofam: N("cards", "fossil snakes outside every family (stem snakes and others; listed as \"Other snakes\" on the All species page)", nofam)
    famx = [c["id"] for c in cards if c["data_family"] and c["data_family"] != c["family"]]
    if famx: F("cards", "data-family differs from the family tag", famx)
    if fossils & set(extinct): F("cards", "a card is both fossil and historically extinct", sorted(fossils & set(extinct)))
    gone_unknown = sorted((fossils | set(extinct)) - set(ids))
    if gone_unknown: F("cards", "fossil/extinct lists name ids that have no card", gone_unknown)
    n_all, n_living = len(cards), sum(1 for c in cards if c["status"] == "living")
    n_gone = n_all - n_living
    R["cards"] = {"species": n_all, "living": n_living, "extinct": sum(1 for c in cards if c["status"] == "extinct"),
                  "fossil": sum(1 for c in cards if c["status"] == "fossil"), "families": len({c["family"] for c in cards} - {""})}

    # ---------------------------------------------------------------- taxonomy files -> catalogue rows
    TX = jblock(app, "taxo-data"); syn = {k: v.split("|") for k, v in TX.get("syn", {}).items()}
    FN = jblock(app, "fossil-names")
    alias = json.loads(app.split("var ALIAS = window.SL_ALIAS = ", 1)[1].split("};", 1)[0] + "}")
    names = json.load(open(J("data/taxonomy/names.json"), encoding="utf-8"))
    rdb_snap = json.load(open(J(names["snapshot_file"]), encoding="utf-8"))
    rdb = {x["name"]: x for x in rdb_snap["species"]}
    auth = json.load(open(J("data/authorities.json"), encoding="utf-8"))
    fcat = json.load(open(J("data/fossil-catalog.json"), encoding="utf-8"))
    fossil_rows = dict(fcat.get("existing", {})); fossil_rows.update(fcat.get("added", {}))
    photos = jblock(app, "photo-index"); P = photos.get("items", {})
    NEWSP = {x.get("id"): x for x in (json.load(open(J("data/new-species.json"), encoding="utf-8")).get("species") or [])}
    acc_rep = json.load(open(J("data/species-accounts-report.json"), encoding="utf-8"))
    not_ready = acc_rep.get("not_ready", {})

    def indexable(pn):
        """seo-species-p24: what the built page itself says (robots meta), not the account report: a page with a limited
        account can be indexable (build_species.py, LIMITED_COUNTS)"""
        try: head = open(J("species/%s.html" % pn), encoding="utf-8").read(8000)
        except OSError: return False
        return '<meta name="robots" content="noindex' not in head

    def photo_of(i):
        p = P.get(i)
        if not p: return "none"
        if "Illustration" in str(p[2]): return "illustration"
        return "photo" if os.path.exists(J(photos["path"] % p[0])) else "photo-file-missing"

    catalog = []
    for c in cards:
        i, nm = c["id"], names["species"].get(c["id"], {})
        r = rdb.get(c["sci"])
        older = sorted(set(syn.get(i, []) + list(FN.get(i, []))))
        if c["status"] == "living":
            ver = "rdb" if r else "rdb-not-listed (kept, flagged for review)"
            refs = [r["url"]] if r else ([nm["url"]] if nm.get("url") else [])
            ns = NEWSP.get(i) or {}
            if not r and (ns.get("taxonomy") or {}).get("inReptileDatabase") is False:  # D24-NEWSPECIES: added from its original description
                ver = "original description (%s; not yet in The Reptile Database)" % ("abstract read" if ns.get("factsFrom") == "abstract" else "full text read")
                refs = [x for x in [(ns.get("publication") or {}).get("doi") and "https://doi.org/" + ns["publication"]["doi"], (ns.get("publication") or {}).get("url")] if x][:1]
        else:
            fr = fossil_rows.get(i, {})
            ver = ("pbdb:%s" % fr.get("pbdb")) if fr.get("pbdb") else "pbdb:valid (added 19 Dec)" if fr.get("pbdb_url") else "fossil (published description, not in PBDB)" if fr else ("rdb (%s)" % c["extinct_note"] if r else "extinct (%s)" % c["extinct_note"] if c["status"] == "extinct" else "fossil (not in the PBDB comparison)")
            refs = [x for x in [fr.get("pbdb_url"), (r or {}).get("url")] if x]
        catalog.append({"id": i, "name": c["sci"], "common": "" if c["is_sci"] else c["name"], "family": c["family"], "genus": c["genus"],
                        "status": c["status"], "authority": (r or {}).get("authority") or nm.get("authority") or auth.get(i) or (fossil_rows.get(i) or {}).get("authority") or "",
                        "synonyms": older, "merged_ids": sorted(o for o, to in alias.items() if to == i),
                        "references": refs, "page": "species/" + page_name(c), "photo": photo_of(i), "verification": ver,
                        "indexable": indexable(page_name(c))})
    R["catalog"] = {"rows": len(catalog), "living_on_rdb": sum(1 for x in catalog if x["status"] == "living" and x["verification"] == "rdb"),
                    "living_flagged": sum(1 for x in catalog if x["status"] == "living" and not x["verification"] == "rdb")}

    # The Reptile Database: every accepted RDB name is a card (or one of the recently extinct species SnakeList lists as extinct)
    card_sci = {c["sci"]: c for c in cards}
    rdb_missing = [n for n in rdb if n not in card_sci]
    if rdb_missing: F("rdb", "Reptile Database species with no card (add them, or record why)", rdb_missing)
    rdb_wrong = [n for n in rdb if n in card_sci and card_sci[n]["status"] == "fossil"]
    if rdb_wrong: F("rdb", "a Reptile Database species is a fossil card", rdb_wrong)
    R["rdb"] = {"date": names["date"], "rdb_species": len(rdb), "with_card": len(rdb) - len(rdb_missing),
                "of_them_listed_extinct": sorted(n for n in rdb if n in card_sci and card_sci[n]["status"] == "extinct")}

    # ---------------------------------------------------------------- synonyms, merged names, fossil names
    bad_syn = [i for i in syn if i not in by_id]
    if bad_syn: F("synonyms", "#taxo-data synonyms for ids with no card", bad_syn)
    bad_acc = [i for i in TX.get("acc", {}) if i not in by_id or TX["acc"][i] != by_id[i]["sci"]]
    if bad_acc: F("synonyms", "#taxo-data accepted name differs from the card", bad_acc)
    bad_fn = [i for i in FN if i not in by_id]
    if bad_fn: F("synonyms", "#fossil-names for ids with no card", bad_fn)
    bad_alias = sorted(o for o, to in alias.items() if to not in by_id)
    if bad_alias: F("alias", "SL_ALIAS old ids that point to no card (saved lists would lose them)", bad_alias)
    alias_live = sorted(o for o in alias if o in by_id)
    if alias_live: F("alias", "SL_ALIAS old ids that are still cards", alias_live)
    syn_is_card = sorted("%s (synonym of %s)" % (n, i) for i, L in syn.items() for n in L if n in card_sci and card_sci[n]["id"] != i)
    if syn_is_card: N("synonyms", "an older name of one card is the accepted name of another card", syn_is_card)
    R["synonyms"] = {"cards_with_older_names": len(syn), "older_names": sum(len(v) for v in syn.values()),
                     "fossil_cards_with_other_names": len(FN), "merged_old_ids": len(alias)}

    # ---------------------------------------------------------------- search: the app's search text, per card
    hay = {}
    for c in cards:
        hay[c["id"]] = " ".join([c["name"], c["sci"], c["type"], c["data_family"], " ".join(c["continents"]), " ".join(c["countries"]),
                                 " ".join(syn.get(c["id"], [])), " ".join(FN.get(c["id"], [])),
                                 " ".join(o.replace("-", " ") for o, to in alias.items() if to == c["id"])]).lower()
    miss_sci = [c["id"] for c in cards if c["sci"].lower() not in hay[c["id"]]]
    miss_fam = [c["id"] for c in cards if c["family"].lower() not in hay[c["id"]]]
    miss_syn = ["%s -> %s" % (n, i) for i, L in syn.items() for n in L if i in hay and n.lower() not in hay[i]]
    if miss_sci: F("search", "scientific name not in the card's search text", miss_sci)
    if miss_fam: F("search", "family not in the card's search text", miss_fam)
    if miss_syn: F("search", "older name not in the card's search text", miss_syn)
    # merged ids: the old scientific name finds the species it is now part of (when the old name is a binomial we know)
    alias_unsearch = []
    for o, to in alias.items():
        if to not in hay: continue
        old = o.replace("-", " ")
        if len(old.split()) == 2 and old not in hay[to] and not any(old == s.lower() for L in syn.values() for s in L):
            alias_unsearch.append("%s -> %s" % (old, to))
    if alias_unsearch: F("search", "merged old names (from SL_ALIAS ids) that no search text holds - an old link still works (redirect), typing it finds nothing", alias_unsearch)
    R["search"] = {"checked": len(cards), "older_names_checked": sum(len(v) for v in syn.values())}

    # ---------------------------------------------------------------- the built app (index.html)
    if os.path.exists(J("index.html")):
        idx_ids = re.findall(r'<div class="card" data-id="([^"]*)"', open(J("index.html"), encoding="utf-8").read())
        if idx_ids != ids: F("index.html", "the built index.html cards differ from snakelist-synced.html (run build-site.py)",
                             sorted(set(ids) ^ set(idx_ids))[:50] or ["(same ids, different order or count)"])
        R["index.html"] = {"cards": len(idx_ids)}

    # ---------------------------------------------------------------- All species A-Z page
    sx = open(J("species/index.html"), encoding="utf-8").read()
    az = sx.split('<div id="az">', 1)[1].split('id="sx-none"', 1)[0]
    az_fam, az_href = {}, []
    for m in re.finditer(r'<section class="sx-fam" id="([^"]+)">(.*?)</section>', az, re.S):
        L = re.findall(r'<li[^>]*><a href="([^"]+)"', m.group(2)); az_fam[m.group(1)] = L; az_href += L
    want = {page_name(c): c for c in cards}
    az_missing = sorted(want[h]["id"] for h in set(want) - set(az_href))
    az_extra = sorted(set(az_href) - set(want))
    az_dups = sorted(h for h, n in collections.Counter(az_href).items() if n > 1)
    if az_missing: F("all-species page", "species not on the All species page", az_missing)
    if az_extra: F("all-species page", "All species page links that are no card", az_extra)
    if az_dups: F("all-species page", "listed twice on the All species page", az_dups)
    wrongfam = [want[h]["id"] for f, L in az_fam.items() for h in L if h in want and f != "f-" + (slugify(want[h]["family"]) or "other")]
    if wrongfam: F("all-species page", "listed under the wrong family", wrongfam)
    t = re.search(r"<title>All ([\d,]+) snake species", sx)
    if not t or t.group(1) != "{:,}".format(n_all): F("counts", "All species page title says %s, the catalogue has %s" % (t and t.group(1), n_all))
    m = re.search(r'<p class="sp-muted">([\d,]+) living species and ([\d,]+) extinct', sx)
    if not m or (m.group(1), m.group(2)) != ("{:,}".format(n_living), "{:,}".format(n_gone)):
        F("counts", "All species page living/extinct line differs: %s" % (m and m.groups(),))
    R["all-species page"] = {"entries": len(az_href), "families": len(az_fam),
                             "families_with_see_more": len(re.findall(r'class="sp-all sx-more"', az))}

    # ---------------------------------------------------------------- species pages
    gone_pages, small, wrong_title, http_bad, page_status_bad, page_fam_bad = [], [], [], [], [], []
    for c in cards:
        pn = page_name(c); f = J("species", pn + ".html")
        if not os.path.exists(f): gone_pages.append(c["id"]); continue
        if os.path.getsize(f) < 3000: small.append(c["id"]); continue
        head = open(f, encoding="utf-8").read()
        if c["sci"] not in H.unescape(head): wrong_title.append(c["id"])
        if c["family"] and ("family/%s" % slugify(c["family"])) not in head: page_fam_bad.append(c["id"])
        gone_word = re.search(r"\b(Extinct|extinct|fossil|Fossil)\b", head) is not None
        if c["status"] != "living" and not gone_word: page_status_bad.append(c["id"])
        if args.http:
            try:
                with urllib.request.urlopen(args.http.rstrip("/") + "/species/" + pn + ".html", timeout=20) as r:
                    if r.status != 200: http_bad.append(c["id"])
            except Exception:
                http_bad.append(c["id"])
    if gone_pages: F("pages", "species with no page", gone_pages)
    if small: F("pages", "species whose page is only a redirect", small)
    if wrong_title: F("pages", "page never names the species' scientific name", wrong_title)
    if page_fam_bad: F("pages", "page does not link its family page", page_fam_bad)
    if page_status_bad: F("pages", "extinct/fossil species whose page never says extinct or fossil", page_status_bad)
    if http_bad: F("pages", "page did not answer HTTP 200 from %s" % args.http, http_bad)
    R["pages"] = {"checked": len(cards), "http": bool(args.http)}

    # ---------------------------------------------------------------- family, genus and country pages
    fam_bad, gen_bad, cty_bad = [], [], []
    fam_pages = {}
    for c in cards:
        if not c["family"]: continue
        fs = slugify(c["family"])
        if fs not in fam_pages:
            p = J("species/family/%s.html" % fs)
            fam_pages[fs] = set(re.findall(r'href="\.\./([a-z0-9-]+)"', open(p, encoding="utf-8").read())) if os.path.exists(p) else None
        if fam_pages[fs] is None or page_name(c) not in fam_pages[fs]: fam_bad.append(c["id"])
    if fam_bad: F("family pages", "species missing from their family page", fam_bad)
    gen_pages = {}
    for c in cards:
        g = slugify(c["genus"]); p = J("species/genus/%s.html" % g)
        if g not in gen_pages: gen_pages[g] = set(re.findall(r'href="\.\./([a-z0-9-]+)"', open(p, encoding="utf-8").read())) if os.path.exists(p) else None
        if gen_pages[g] is not None and page_name(c) not in gen_pages[g]: gen_bad.append(c["id"])
    no_genus_page = sorted({c["genus"] for c in cards if gen_pages[slugify(c["genus"])] is None})
    if gen_bad: F("genus pages", "species missing from their genus page", gen_bad)
    if no_genus_page: N("genus pages", "genera with no genus page (single-species genera are listed on the family page instead)", no_genus_page)
    cty_pages = {}
    for c in cards:
        if c["status"] != "living": continue
        for n in c["countries"]:
            s = slugify(n); p = J("species/country/%s.html" % s)
            if s not in cty_pages: cty_pages[s] = set(re.findall(r'href="\.\./([a-z0-9-]+)"', open(p, encoding="utf-8").read())) if os.path.exists(p) else None
            if cty_pages[s] is not None and page_name(c) not in cty_pages[s]: cty_bad.append("%s (%s)" % (c["id"], n))
    if cty_bad: F("country pages", "living species missing from a country page of a country on its card", cty_bad)
    nocty = [c["id"] for c in cards if c["status"] == "living" and not c["countries"]]
    if nocty: N("country pages", "living species with no country on their card (The Reptile Database gives no known locality) - on no country page, map or quiz", nocty)
    R["family/genus/country pages"] = {"family_pages": len(fam_pages), "genus_pages": sum(1 for v in gen_pages.values() if v is not None),
                                       "country_pages_checked": sum(1 for v in cty_pages.values() if v is not None)}

    # ---------------------------------------------------------------- the map's place counts (species/place-counts.js)
    if os.path.exists(J("species/place-counts.js")):
        t = open(J("species/place-counts.js"), encoding="utf-8").read(); pc = json.loads(t[t.index("{"):t.rindex("}") + 1]).get("country", {})
        lc, fc = collections.Counter(), collections.Counter()
        for c in cards:
            for n in c["countries"]: (lc if c["status"] == "living" else fc if c["status"] == "fossil" else collections.Counter())[n] += 1
        pc_bad = ["%s: map %s living / %s fossil, cards %s / %s" % (n, v[0], v[1], lc[n], fc[n]) for n, v in pc.items() if v[0] != lc[n] or v[1] != fc[n]]
        pc_bad += ["%s: on cards, not on the map" % n for n in set(lc) | set(fc) if n not in pc]
        if pc_bad: F("map", "the map's country counts differ from the cards", pc_bad)
        R["map"] = {"countries": len(pc)}

    # ---------------------------------------------------------------- sitemaps: indexable pages
    sm = {}
    for f in ("sitemap-species.xml", "sitemap-extinct.xml"):
        sm[f] = set(re.findall(r"<loc>https://snakelist\.com/species/([^<]+)</loc>", open(J(f), encoding="utf-8").read())) if os.path.exists(J(f)) else set()
    in_sm = sm["sitemap-species.xml"] | sm["sitemap-extinct.xml"]
    living_in_ext = [c["id"] for c in cards if c["status"] == "living" and page_name(c) in sm["sitemap-extinct.xml"]]
    gone_in_liv = [c["id"] for c in cards if c["status"] != "living" and page_name(c) in sm["sitemap-species.xml"]]
    if living_in_ext: F("sitemaps", "living species in sitemap-extinct.xml", living_in_ext)
    if gone_in_liv: F("sitemaps", "extinct species in sitemap-species.xml", gone_in_liv)
    noidx = [c for c in cards if page_name(c) not in in_sm]
    sm_extra = sorted(h for h in in_sm if h not in want)
    if sm_extra: F("sitemaps", "sitemap species URLs that are no card", sm_extra)
    N("sitemaps", "species pages kept out of search engines (noindex, not in a sitemap): fewer than two sourced, species-specific "
      "sections and no photo - the page itself works and the species is in every list (docs/quality/seo-species-p24.md)",
      ["%d living, %d extinct/fossil" % (sum(1 for c in noidx if c["status"] == "living"), sum(1 for c in noidx if c["status"] != "living"))])
    R["sitemaps"] = {"indexable": len(in_sm), "noindex": len(noidx)}

    # ---------------------------------------------------------------- 3D profiles, Camera ID classes
    m3 = json.load(open(J("species/3d/models.json"), encoding="utf-8")).get("species", {}) if os.path.exists(J("species/3d/models.json")) else {}
    if m3:
        miss3 = sorted(set(ids) - set(m3)); extra3 = sorted(set(m3) - set(ids))
        if miss3: F("3d", "species with no 3D profile", miss3)
        if extra3: N("3d", "3D profiles for ids that are no card", extra3)
        R["3d"] = {"profiles": len(m3)}
    cls = json.load(open(J("data/camid2/classes.json"), encoding="utf-8"))
    cls_alias = sorted("%s -> %s" % (x, alias[x]) for x in cls if x not in by_id and alias.get(x) in by_id)
    cls_lost = sorted(x for x in cls if x not in by_id and alias.get(x) not in by_id)
    if cls_lost: F("camera id", "Camera ID classes that are no card and no merged name", cls_lost)
    if cls_alias: N("camera id", "Camera ID classes under a merged species' old id - counted for the species they are part of (SL_ALIAS)", cls_alias)
    R["camera id"] = {"classes": len(cls), "species_it_can_name": len({x if x in by_id else alias.get(x) for x in cls} - {None}),
                      "note": "the recogniser was trained on the species with enough photos; the rest are never offered as a guess"}

    # ---------------------------------------------------------------- totals printed elsewhere
    st = json.load(open(J("about/stats.json"), encoding="utf-8"))
    for k, v in (("species", n_all), ("living", n_living), ("fossilExtinct", n_gone)):
        if st.get(k) != v: F("counts", "about/stats.json %s = %s, the catalogue has %s" % (k, st.get(k), v))
    want_txt = {"{:,}".format(n_all): "species", "{:,}".format(n_living): "living", "{:,}".format(n_gone): "extinct"}
    for f, pats in (("llms.txt", [(r"covers ([\d,]+) living snake species \(plus ([\d,]+) extinct", (n_living, n_gone))]),
                    ("about-snakelist.html", [(r"for all ([\d,]+) living snake species in the world \(and ([\d,]+) extinct", (n_living, n_gone))]),
                    ("index.html", [(r"checklist of the world's ([\d,]+) living snake species \(and ([\d,]+) extinct", (n_living, n_gone))])):
        if not os.path.exists(J(f)): continue
        txt = open(J(f), encoding="utf-8").read()
        for pat, exp in pats:
            for m in re.finditer(pat, txt):
                got = tuple(int(x.replace(",", "")) for x in m.groups())
                if got != exp: F("counts", "%s says %s, the catalogue has %s" % (f, got, exp))
    R["counts"] = {"checked": ["about/stats.json", "species/index.html", "llms.txt", "about-snakelist.html", "index.html meta"]}

    # ---------------------------------------------------------------- photos (report only: a missing photo never hides a species)
    ph = collections.Counter((c["status"] == "living", photo_of(c["id"])) for c in cards)
    R["photos"] = {"living_with_photo": ph[(True, "photo")], "living_without_photo": n_living - ph[(True, "photo")],
                   "extinct_fossil_with_photo": ph[(False, "photo")], "extinct_fossil_illustration_or_none": n_gone - ph[(False, "photo")],
                   "photo_file_missing": ph[(True, "photo-file-missing")] + ph[(False, "photo-file-missing")]}
    if R["photos"]["photo_file_missing"]: F("photos", "photo index points at a sheet file that is not in species-photos/",
                                            [c["id"] for c in cards if photo_of(c["id"]) == "photo-file-missing"])

    # ---------------------------------------------------------------- write
    out = {"about": "tools/catalog_consistency.py - every list and total on SnakeList compared with the catalogue (the checklist cards)",
           "numbers": R, "fails": fails, "notes": notes}
    if not args.no_write:
        os.makedirs(J("data/catalog"), exist_ok=True)
        with open(J("data/catalog/catalog.json"), "w", encoding="utf-8") as fh:
            json.dump({"about": "SnakeList's species catalogue, one row per accepted species, read from the checklist cards in snakelist-synced.html "
                                "(the source every page, list and total is built from) by tools/catalog_consistency.py. status: living / extinct "
                                "(historically) / fossil. verification: rdb = an accepted name on The Reptile Database checklist of source_date, rdb-not-listed = kept and flagged, original description = added from its checked peer-reviewed original description before The Reptile Database lists it, pbdb:<status> = the Paleobiology Database's status for a fossil name. "
                                "synonyms: older names that find the species in search (never counted as species). merged_ids: ids of former "
                                "duplicates whose saved data moves to this species. photo: photo / illustration / none.",
                       "source_date": names["date"], "counts": R["cards"], "species": catalog}, fh, ensure_ascii=False, separators=(",", ":"))
        with open(J("data/catalog/consistency.json"), "w", encoding="utf-8") as fh: json.dump(out, fh, ensure_ascii=False, indent=1)
        with open(J("docs/quality/catalog-p23-diff.md"), "w", encoding="utf-8") as fh: fh.write(report(R, fails, notes, by_id))
    for f in fails: print("CATALOG FAIL [%s] %s: %d %s" % (f["check"], f["msg"], len(f["species"]), ", ".join(map(str, f["species"][:8]))))
    print("catalog: %(species)d species = %(living)d living + %(extinct)d extinct + %(fossil)d fossil, %(families)d families" % R["cards"],
          "- %d problem(s), %d note(s)" % (len(fails), len(notes)))
    return 1 if fails else 0


def report(R, fails, notes, by_id):
    nm = lambda i: ("%s (%s)" % (by_id[i]["sci"], i)) if i in by_id else str(i)
    L = ["# Catalogue consistency report (D23-SELFDIFF)", "",
         "Written by `python3 tools/catalog_consistency.py` (run by build-site.py on every build; the build stops when a check fails).",
         "The catalogue = the checklist's species cards in `snakelist-synced.html`; `data/catalog/catalog.json` is the same catalogue as data.", "",
         "## Result", "", "**%s**" % ("PASS - every list and total agrees with the catalogue" if not fails else "%d problem(s) found" % len(fails)), "",
         "## Numbers", ""]
    for k, v in R.items(): L.append("- **%s**: %s" % (k, json.dumps(v, ensure_ascii=False)))
    L += ["", "## Problems (these stop the build)", ""]
    if not fails: L.append("None.")
    for f in fails: L.append("- [%s] %s (%d): %s" % (f["check"], f["msg"], len(f["species"]), ", ".join(nm(x) for x in f["species"][:60])))
    L += ["", "## Notes (known, explained; they do not stop the build)", ""]
    for f in notes: L.append("- [%s] %s (%d): %s" % (f["check"], f["msg"], len(f["species"]), ", ".join(nm(x) for x in f["species"][:80])))
    return "\n".join(L) + "\n"


if __name__ == "__main__":
    sys.exit(main())
