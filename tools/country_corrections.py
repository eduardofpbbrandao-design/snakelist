#!/usr/bin/env python3
"""Sourced per-species country corrections (country audit p20, 20 Dec 2026): data/country-corrections.json.

The file holds one decision per questioned country of a species card, each with a reason and sources:
  keep       native, supported by a source (includes spelling / territory differences) - nothing changes
  uncertain  evidence insufficient either way (taxo-p21, 21 Dec 2026; replaces the old "unsure") - kept on the card (so the
             Location filter still finds it) but listed in the card's data-cunc attribute, shown on the species page as "not
             confirmed" with the entry's "public" text, and left out of the quiz answers
  remove     shown wrong by a reliable source (parse error, mis-assigned record, split species...) - taken off the card
  add        a verified native country the card was missing - put on the card (as "published range", data-cadd)
  introduced / historical   reserved (none needed so far): such a country would be taken off the native list here and
             must also be entered in the app's INVASIVE table + data/introduced-status.json (introduced) by hand.

Readers (so a re-run of the generating tools never puts a removed country back):
  tools/apply_range_additions.py  applies the decisions to the cards after the range additions (this module's apply_tag)
  tools/range_gaps.py             never proposes a removed / introduced / historical country as an addition
  tools/taxonomy_sync.py apply    filters the countries of newly added cards

Run on its own (idempotent):  python3 tools/country_corrections.py [--check]
Normal re-run:                python3 tools/apply_range_additions.py && python3 build-site.py
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "data", "country-corrections.json")
APP = os.path.join(ROOT, "snakelist-synced.html")
OFF = {"remove", "introduced", "historical"}   # statuses that keep a country off the native list
CONT_ORDER = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"]
TRANSCONTINENTAL = {"Russia", "Turkey", "Egypt", "Kazakhstan", "Georgia", "Azerbaijan", "Indonesia"}


def load(path=PATH):
    """id -> {"off": set of countries kept off the card, "add": [countries], "cont_off": set of continents}"""
    if not os.path.exists(path):
        return {}
    out = {}
    for cid, v in json.load(open(path, encoding="utf-8")).get("species", {}).items():
        e = {"off": set(), "add": [], "unc": set(), "cont_off": set((v.get("continents") or {}).get("remove") or [])}
        for c in v.get("countries", []):
            if c["status"] in OFF: e["off"].add(c["country"])
            elif c["status"] == "add": e["add"].append(c["country"])
            elif c["status"] == "uncertain": e["unc"].add(c["country"])  # taxo-p21
        out[cid] = e
    return out


def off_pairs(path=PATH):
    """{(id, country): reason} for every country that must stay off a card (read by range_gaps.py)"""
    if not os.path.exists(path):
        return {}
    res = {}
    for cid, v in json.load(open(path, encoding="utf-8")).get("species", {}).items():
        for c in v.get("countries", []):
            if c["status"] in OFF:
                res[(cid, c["country"])] = "%s (data/country-corrections.json): %s" % (c["status"], c["reason"])
    return res


def continent_votes(s):
    """each country's continent: the one the single-continent cards that list it give it most often"""
    import collections
    vote = collections.defaultdict(collections.Counter)
    for m in re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>', s):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        co = [x for x in a.get("continents", "").split("|") if x]
        if len(co) == 1:
            for n in a.get("countries", "").split("|"):
                if n: vote[n][co[0]] += 1
    return {n: v.most_common(1)[0][0] for n, v in vote.items()}


def _set(tag, name, val):
    if re.search(r' data-%s="[^"]*"' % name, tag):
        if val: return re.sub(r' data-%s="[^"]*"' % name, ' data-%s="%s"' % (name, val), tag, count=1)
        return re.sub(r' data-%s="[^"]*"' % name, "", tag, count=1)
    if not val: return tag
    return tag.replace(' data-countries="', ' data-%s="%s" data-countries="' % (name, val), 1)


def apply_tag(tag, corr, cont, iso):
    """one card's opening tag with its corrections applied (idempotent)"""
    a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', tag))
    e = corr.get(a.get("id"))
    if not e: return tag
    countries = [x for x in a.get("countries", "").split("|") if x]
    cadd = [x for x in a.get("cadd", "").split("|") if x]
    removed = [x for x in countries if x in e["off"]]
    keep = [x for x in countries if x not in e["off"]]
    new = [x for x in e["add"] if x not in keep]
    t = tag
    if removed or new:
        allc = sorted(set(keep) | set(new))
        t = re.sub(r'data-countries="[^"]*"', 'data-countries="%s"' % "|".join(allc), t, count=1)
        t = _set(t, "cadd", "|".join(sorted((set(cadd) - e["off"]) | set(new))))
    # provinces of a removed country go too ("CC:Name", CC = the country's ISO code)
    if removed and a.get("provinces"):
        codes = {iso[n].upper() for n in removed if n in iso}
        pr = [p for p in a["provinces"].split("|") if p and p.split(":", 1)[0] not in codes]
        t = _set(t, "provinces", "|".join(pr))
    co = [x for x in a.get("continents", "").split("|") if x]
    co2 = list(co)
    final = [x for x in re.search(r'data-countries="([^"]*)"', t).group(1).split("|") if x]
    # a continent only a removed country gave it (none of the remaining countries is on it, none is transcontinental)
    if removed and not any(n in TRANSCONTINENTAL or n not in cont for n in final):
        have = {cont[n] for n in final}
        for n in removed:
            c = cont.get(n)
            if c and n not in TRANSCONTINENTAL and c in co2 and c not in have: co2.remove(c)
    co2 = [c for c in co2 if c not in e["cont_off"]]
    for n in new:
        c = cont.get(n)
        if c and n not in TRANSCONTINENTAL and c not in co2: co2.append(c)
    if set(co2) != set(co) and set(co2) - set(co):   # a continent was added: the usual order
        co2 = sorted(co2, key=lambda x: CONT_ORDER.index(x) if x in CONT_ORDER else 99)
    if co2 != co:
        t = re.sub(r'data-continents="[^"]*"', 'data-continents="%s"' % "|".join(co2), t, count=1)
    # taxo-p21: the countries kept on the card whose records are not confirmed (data-cunc, read by the quiz and species pages)
    t = _set(t, "cunc", "|".join(sorted(e.get("unc", set()) & set(final))))
    return t


def apply_text(s, corr=None):
    corr = load() if corr is None else corr
    if not corr: return s, 0
    cont = continent_votes(s)
    iso = json.loads(re.search(r"var ISO = (\{.*?\});", s).group(1))
    n = [0]

    def fix(m):
        t = apply_tag(m.group(0), corr, cont, iso)
        if t != m.group(0): n[0] += 1
        return t
    return re.sub(r'<div class="card" data-id="[^"]*"[^>]*>', fix, s), n[0]


def check(s, corr=None):
    """problems: a removed country still on a card, an added one missing"""
    corr = load() if corr is None else corr
    bad = []
    for m in re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>', s):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        e = corr.get(a["id"])
        if not e: continue
        cs = set(a.get("countries", "").split("|"))
        bad += ["%s still lists %s" % (a["id"], c) for c in e["off"] if c in cs]
        bad += ["%s misses %s" % (a["id"], c) for c in e["add"] if c not in cs]
        unc = set(x for x in a.get("cunc", "").split("|") if x)
        bad += ["%s: uncertain %s not marked (data-cunc)" % (a["id"], c) for c in e.get("unc", set()) if c in cs and c not in unc]
    return bad


if __name__ == "__main__":
    s = open(APP, encoding="utf-8").read()
    if "--check" in sys.argv:
        b = check(s)
        print("\n".join(b) or "country corrections: all applied")
        sys.exit(1 if b else 0)
    s2, n = apply_text(s)
    if s2 != s: open(APP, "w", encoding="utf-8").write(s2)
    print("country corrections: cards changed:", n)
