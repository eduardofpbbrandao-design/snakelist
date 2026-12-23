"""D23B-404 (lang-p23, 23 Dec 2026): species/slug-index.json - the small list 404.html uses to send a mistyped, old or translated
species address to the right page (Eduardo's /species/jararaca-do-cerrado-paulensis-bothrops-paulensis, made by Google Translate
rewriting the names a link was built from, must land on Bothrops pauloensis).

Read from data/catalog/catalog.json (written by tools/catalog_consistency.py from the checklist cards) and the app's SL_ALIAS
(old card ids -> the card they became). Run by build-site.py after the catalogue check.

  {"v": 1, "s": [[id, common name or "", [other ids: synonyms + merged ids]], ...], "a": {old id: id},
   "n": {id: scientific name where the id doesn't spell it}, "p": {id: page where it isn't slug(common)-id}}

The page address is worked out the same way as build_species.page_name: slug(common) + "-" + id, or the id alone without a
common name; this script checks that for every species and stores the page itself ("p") where it differs.
"""
import json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def slugify(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(ch for ch in t if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def main():
    cat = json.load(open(os.path.join(ROOT, "data/catalog/catalog.json"), encoding="utf-8"))["species"]
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    m = re.search(r"window\.SL_ALIAS = (\{.*?\});", app)
    alias = json.loads(m.group(1)) if m else {}
    rows, extra, sci = [], {}, {}
    ids = {c["id"] for c in cat}
    for c in cat:
        common = c.get("common") or ""
        n = slugify(common)
        page = "species/" + ((n + "-" + c["id"]) if n and n != c["id"] else c["id"])
        other = sorted({slugify(s) for s in c.get("synonyms") or [] if s and len(s.split()) >= 2} | set(c.get("merged_ids") or []))
        other = [o for o in other if o and o != c["id"] and o not in ids]
        row = [c["id"], common, other]
        if page != c["page"]:
            extra[c["id"]] = c["page"][len("species/"):]
        rows.append(row)
        if c["name"] != c["id"][:1].upper() + c["id"][1:].replace("-", " "):
            sci[c["id"]] = c["name"]  # the scientific name, where the id doesn't spell it (renamed species)
    out = {"v": 1, "s": rows, "a": {k: v for k, v in alias.items() if v in ids}}
    if extra:
        out["p"] = extra
    if sci:
        out["n"] = sci
    path = os.path.join(ROOT, "species", "slug-index.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    print("species/slug-index.json: %d species, %d aliases, %d explicit pages, %d bytes" % (len(rows), len(out["a"]), len(extra), os.path.getsize(path)))


if __name__ == "__main__":
    sys.exit(main())
