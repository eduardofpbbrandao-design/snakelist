#!/usr/bin/env python3
"""Render SNAKELIST_MASTER_CHECKLIST.md from data/master-checklist.json (the source of truth).

Edit the JSON (status, evidence, checked, new items), then run:   python3 tools/build_master_checklist.py
The progress summary, the Top 10 table and "Recently verified" are computed from the entries, never typed by hand.
Rules (Eduardo, 24 Dec, brief docs/requests/2026-12-24/08-master-checklist.md):
  - VERIFIED COMPLETE only with real evidence: a test in tests/ that was actually run, or a live check against
    https://snakelist.com, written in "evidence" with the date in "checked".
  - Never delete an unfinished item; never reset the checklist; newer corrections from Eduardo win.
"""
import json, os, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "master-checklist.json")
OUT = os.path.join(ROOT, "SNAKELIST_MASTER_CHECKLIST.md")
ORDER = ["NOT STARTED", "IN PROGRESS", "BLOCKED", "IMPLEMENTED, NOT VERIFIED", "VERIFIED COMPLETE"]


def cell(s):
    return (s or "").replace("|", "/").replace("\n", " ").strip()


def main():
    d = json.load(open(SRC, encoding="utf-8"))
    items = [(k, it) for k, p in d["parts"].items() for it in p["items"]]
    byid = {it["id"]: it for _, it in items}
    bad = [it["id"] for _, it in items if it["status"] not in ORDER]
    if bad:
        sys.exit("unknown status in: " + ", ".join(bad))
    noev = [it["id"] for _, it in items if it["status"] == "VERIFIED COMPLETE" and not (it.get("evidence") and it.get("checked"))]
    if noev:
        sys.exit("VERIFIED COMPLETE without evidence + checked date: " + ", ".join(noev))
    c = collections.Counter(it["status"] for _, it in items)
    pc = collections.Counter(it["priority"] for _, it in items)
    unresolved = [it for _, it in items if it["status"] != "VERIFIED COMPLETE"]
    crit = [it for it in unresolved if it["priority"] == "P0"]
    L = []
    w = L.append
    w("# SnakeList - MASTER DEVELOPMENT CHECKLIST (Parts A-U, + V accessibility, W testing)")
    w("")
    w("**The central reference for SnakeList development** (Eduardo, 24 Dec 2026: \"I DO NOT WANT YOU TO FORGET A SINGLE IMPORTANT REQUEST\"). "
      "Brief: `docs/requests/2026-12-24/08-master-checklist.md`. Generated from `data/master-checklist.json` by "
      "`python3 tools/build_master_checklist.py` - edit the JSON, not this file.")
    w("")
    w("The detailed history (every request since 30 Nov with its row id, e.g. D24-SEO, F12, R45) stays in "
      "`SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md`; each item below links to those row ids. Requests: `docs/requests/`; quality write-ups: `docs/quality/`; evidence: `docs/evidence/`.")
    w("")
    w("Last updated: " + d["updated"])
    w("")
    w("## How to use (every session)")
    w("- Before: read this file, review the P0/P1 items and the Top 10, pick items, check dependencies.")
    w("- After: update each touched item (status, files, tests run, deployed?, verified live?, remaining problems), regenerate, commit.")
    w("- Never mark VERIFIED COMPLETE because code was written or a fix was claimed: only with a test you ran or a live check on https://snakelist.com, written as evidence with the date.")
    w("- Never silently delete unfinished items or reset the checklist. Newer corrections from Eduardo win (hover = short description only; natural-colour filters, not neon and not near-black; adding a species = full integration; a selected map region is never \"your location\"; New Year celebration for every 1 Jan visitor).")
    w("- Never claim \"everything is fixed\", \"all snakes have 3D models\", \"all species have photographs\", \"Google indexing is complete\", \"every page works\" or \"every feature is finished\" unless demonstrably true.")
    w("- Statuses: " + " / ".join(ORDER) + ". Priorities: P0 critical broken (routes, lost data, language resets, broken filters/search, false location claims, navigation failures); "
      "P1 important incomplete; P2 big UX; P3 refinement. Real deadlines (Christmas, New Year, Three Kings) raise an item; decoration never permanently displaces major bugs.")
    w("")
    w("## PROGRESS SUMMARY (computed from the %d entries below)" % len(items))
    w("")
    w("| Status | Items |")
    w("|---|---|")
    for s in ORDER:
        w("| %s | %d |" % (s, c[s]))
    w("| **Total** | **%d** |" % len(items))
    w("")
    w("- Critical unresolved (P0, not VERIFIED COMPLETE): **%d** - %s" % (len(crit), ", ".join(it["id"] for it in crit)))
    w("- By priority: " + ", ".join("%s %d" % (k, pc[k]) for k in ("P0", "P1", "P2", "P3")))
    w("- Per part (verified / total): " + "; ".join("%s %d/%d" % (k, sum(1 for it in p["items"] if it["status"] == "VERIFIED COMPLETE"), len(p["items"])) for k, p in d["parts"].items()))
    leg0 = d.get("legacy_open_rows", [])
    w("- Legacy rows still open in the old tracker (appendix, not counted above): %d (%d of them in helper sections whose work a later release shipped)" % (len(leg0), sum(1 for r in leg0 if r.get("hint"))))
    w("")
    w("## TOP 10 UNRESOLVED SNAKELIST PROBLEMS (ranked by impact and urgency)")
    w("")
    w("| # | Item | Priority | Status | Why now | Related |")
    w("|---|---|---|---|---|---|")
    for i, (iid, why, rel) in enumerate(d["top10"], 1):
        it = byid[iid]
        w("| %d | %s %s | %s | %s | %s | %s |" % (i, iid, cell(it["title"]), it["priority"], it["status"], cell(why), rel))
    w("")
    w("## RECENTLY VERIFIED IMPROVEMENTS (tested only)")
    w("")
    ver = sorted([it for _, it in items if it["status"] == "VERIFIED COMPLETE"], key=lambda it: it["id"])
    for it in ver:
        w("- **%s** %s - %s _(%s)_" % (it["id"], it["title"], cell(it["evidence"]), it["checked"]))
    w("")
    w("## REPO vs LIVE DISCREPANCIES AND NEW FINDINGS")
    w("")
    for x in d["discrepancies"]:
        w("- " + x)
    w("")
    w("## STANDING RULES (apply to every item; not counted as tasks)")
    w("")
    for x in d.get("rules", []):
        w("- " + x)
    w("")
    w("## OPEN DECISIONS / UNCERTAINTY (documented, not invented)")
    w("")
    for x in d["uncertainties"]:
        w("- " + x)
    w("")
    w("## Acceptance evidence for major items")
    w("- Language: pick a language -> species page -> refresh -> another page -> return later: still that language; scientific names untranslated; no 404 (G02, G04).")
    w("- Species integration: brief 05.14 checklist for each added species on the live site (A-Z, checklist, search, page, family, geo, filters, quiz, photo, credits, gallery, sitemap, languages, user data) (B02, B06).")
    w("- Photos: coverage report with real numbers + exact names; licence + credit per image (C01, C03).")
    w("- SEO: live titles/descriptions/canonicals/sitemap entries for named species; Search Console numbers only with access (F01-F16).")
    w("- Christmas / New Year / Three Kings: simulated-time runs at the 8 transition instants (Europe/Lisbon), incl. a later 1 Jan visitor, desktop + phone screenshots (J05, J06, K06, L05).")
    w("- Map labels: Your location vs Selected region vs Map view with screenshots (M05).")
    w("- UI: screenshots at 320/390/768/1366/1920, light + dark, before/after (H09, Q04).")
    w("")
    for k, p in d["parts"].items():
        w("## Part %s - %s" % (k, p["title"]))
        w("")
        w("| ID | Item | Pri | Status | Completion requirement | Files | Evidence | Old rows |")
        w("|---|---|---|---|---|---|---|---|")
        for it in p["items"]:
            ev = cell(it["evidence"]) + ((" _(checked " + it["checked"] + ")_") if it.get("checked") else "")
            w("| %s | %s | %s | %s | %s | %s | %s | %s |" % (it["id"], cell(it["title"]), it["priority"], it["status"], cell(it["requirement"]),
                                                       cell(it["files"]), ev, ", ".join(it["rows"])))
        w("")
    leg = d.get("legacy_open_rows", [])
    w("## Appendix - rows the old tracker still shows as not done (%d)" % len(leg))
    w("")
    w("Taken from `SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md` on 24 Dec (status words such as NOT STARTED, IMPLEMENTING, PARTLY, TESTED - NOT DEPLOYED, "
      "WAITING, PROPOSAL, BUILT, TO DO). Many were later shipped by a release row or replaced by a newer request; they stay listed here until someone "
      "re-checks each one and records the result (in the old row, and in the master item named by its part). Part = keyword guess.")
    w("")
    w("| Line | Old id | Part | Request | Old status (verbatim, shortened) | Hint |")
    w("|---|---|---|---|---|---|")
    for r in leg:
        w("| %d | %s | %s | %s | %s | %s |" % (r["line"], cell(r["id"])[:16], r["part"], cell(r["request"]), cell(r["old_status"]), cell(r.get("hint", ""))))
    w("")
    open(OUT, "w", encoding="utf-8").write("\n".join(L))
    print("wrote %s: %d items (%s), %d legacy rows" % (os.path.relpath(OUT, ROOT), len(items), ", ".join("%s %d" % (s, c[s]) for s in ORDER), len(leg)))


if __name__ == "__main__":
    main()
