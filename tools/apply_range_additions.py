#!/usr/bin/env python3
"""Write data/range-additions.json (tools/range_gaps.py) into the species cards of snakelist-synced.html (v7.07).

For each species with sourced additions:
  data-countries = the countries with records of it + the added native countries (alphabetical), so the app's
                   Location filter, map counts, country pages and everything else that reads data-countries see the
                   whole native range;
  data-cadd      = the added countries alone, so the species page and the app can say which ones come from the
                   published distribution rather than from records;
  data-continents gains the continent of an added country when it is new for the species (listed in data-ccont, so
                   a later run can take it away again).
It is idempotent: the record countries are data-countries minus the old data-cadd, so running it again (after the
additions file changes) gives the same cards. A species no longer in the file gets its records back exactly.

Then (p20) applies data/country-corrections.json (tools/country_corrections.py): sourced removals / additions win.

Run: python3 tools/apply_range_additions.py  (then python3 build-site.py)
"""
import collections, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, os.path.join(ROOT, "tools"))
APP = "snakelist-synced.html"
CONT_ORDER = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"]
# countries on two continents: which one a species lives on there is not known from the country alone - no continent added
TRANSCONTINENTAL = {"Russia", "Turkey", "Egypt", "Kazakhstan", "Georgia", "Azerbaijan", "Indonesia"}


def main():
    s = open(APP, encoding="utf-8").read()
    adds = json.load(open("data/range-additions.json", encoding="utf-8"))["species"]
    # each country's continent: the one the single-continent cards that list it give it most often
    vote = collections.defaultdict(collections.Counter)
    for m in re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>', s):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        co = [x for x in a.get("continents", "").split("|") if x]
        if len(co) == 1:
            for n in a.get("countries", "").split("|"):
                if n: vote[n][co[0]] += 1
    cont = {n: v.most_common(1)[0][0] for n, v in vote.items()}
    changed = [0]

    def fix(m):
        tag = m.group(0)
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', tag))
        cid = a["id"]
        old_add = [x for x in a.get("cadd", "").split("|") if x]
        rec = [x for x in a.get("countries", "").split("|") if x and x not in old_add]
        new_add = [e["country"] for e in adds.get(cid, []) if e["country"] not in rec]
        if not old_add and not new_add:
            return tag
        allc = sorted(set(rec) | set(new_add)) if new_add else rec
        t = re.sub(r' data-c(?:add|cont)="[^"]*"', "", tag)
        t = re.sub(r'data-countries="[^"]*"', 'data-countries="%s"' % "|".join(allc), t, count=1)
        if new_add:
            t = t.replace('data-countries="', 'data-cadd="%s" data-countries="' % "|".join(sorted(new_add)), 1)
        # continents: an added country on a continent the species had none on
        old_co = [x for x in a.get("ccont", "").split("|") if x]
        co = [x for x in a.get("continents", "").split("|") if x and x not in old_co]
        co2 = co
        if new_add:
            extra = [cont[n] for n in new_add if n in cont and n not in TRANSCONTINENTAL and cont[n] not in co]
            if extra:
                co2 = sorted(set(co) | set(extra), key=lambda x: CONT_ORDER.index(x) if x in CONT_ORDER else 99)
                t = t.replace('data-countries="', 'data-ccont="%s" data-countries="' % "|".join(sorted(set(extra))), 1)
        if co2 != [x for x in a.get("continents", "").split("|") if x]:
            t = re.sub(r'data-continents="[^"]*"', 'data-continents="%s"' % "|".join(co2), t, count=1)
        if t != tag: changed[0] += 1
        return t

    s2 = re.sub(r'<div class="card" data-id="[^"]*"[^>]*>', fix, s)
    # p20: the sourced country corrections (data/country-corrections.json) win over records and additions
    import country_corrections
    s2, ncorr = country_corrections.apply_text(s2)
    print("country corrections applied to cards:", ncorr)
    if s2 != s:
        open(APP, "w", encoding="utf-8").write(s2)
    print("cards changed:", changed[0])


if __name__ == "__main__":
    main()
