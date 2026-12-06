#!/usr/bin/env python3
"""3D tracking (v6.68): for every species with a 3D profile, which of five stages it has really reached, with evidence.

Stages (each one needs evidence in the repo; nothing is assumed):
  inspected               its model has been looked at beside its own SnakeList photo (at least on a bulk contact sheet)
  compared                its model has been compared one by one with reference photos (side and/or head views beside
                          the SnakeList photo or several research-grade iNaturalist photos)
  redesigned              it has species-specific modelling (a hand-made profile, a hand-set head, a curated or audited
                          look, a SPECIES_LOOK / AUTO_FIX entry) - shared group/genus rules alone do not count
  tested                  its model was built and rendered headless without errors in a recorded run
  visually_verified       an AFTER render was looked at beside its reference photo and judged recognisable

Sources: data/3d-inventory.json (tools/3d_inventory.py), data/snake-model-audit.json (v6.13 photo sweep),
tools/3d-colour-check-log.csv (F49), tools/3d-audit-log.md (v6.45 and pass 2 tables), tools/3d-coverage-checked.json,
species/3d/viewer.js (SPECIES_LOOK, AUTO_FIX, HEAD_SET), tools/3d-v668-checks.json (this pass).
Writes tools/3d-tracking.json and tools/3d-tracking.md. Run: python3 tools/3d_tracking.py
"""
import csv, json, os, re, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda p: json.load(open(os.path.join(ROOT, p), encoding="utf-8"))
models = J("species/3d/models.json")["species"]
inv = {s["id"]: s for s in J("data/3d-inventory.json")["species"]}
audit = set(J("data/snake-model-audit.json")["species"].keys())
VJS = open(os.path.join(ROOT, "species/3d/viewer.js"), encoding="utf-8").read()
blk = lambda a, b: VJS[VJS.index(a):VJS.index(b)]
look = set(re.findall(r"^  '([a-z]+-[a-z-]+)': \{", blk("const SPECIES_LOOK", "const AUTO_FIX"), re.M))
autofix = set(re.findall(r"^  '([a-z]+-[a-z-]+)': \{", blk("const AUTO_FIX", "function fixAuto"), re.M))
headset = set(re.findall(r"^([a-z]+-[a-z-]+) ", blk("const HEAD_SET_SRC", "const HEAD_SET = {}"), re.M))
f49 = {r["species"]: r for r in csv.DictReader(open(os.path.join(ROOT, "tools/3d-colour-check-log.csv"), encoding="utf-8"))}
cov = {s["id"] for s in J("tools/3d-coverage-checked.json")["species"]}
log = open(os.path.join(ROOT, "tools/3d-audit-log.md"), encoding="utf-8").read()
inat = set()
for sec in re.split(r"\n## ", log):
    if sec.startswith("v6.45") or sec.startswith("Pass 2"):
        for row in re.findall(r"^\| ([a-z][a-z, -]+?)(?: \(|\s*\|)", sec, re.M):
            for sid in re.split(r",\s*", row):
                if re.fullmatch(r"[a-z]+-[a-z-]+", sid.strip()): inat.add(sid.strip())
v668p = os.path.join(ROOT, "tools/3d-v668-checks.json")
v668 = J("tools/3d-v668-checks.json")["species"] if os.path.exists(v668p) else {}

out, cnt = {}, collections.Counter()
for sid, m in sorted(models.items()):
    iv = inv.get(sid, {})
    fossil = "f" in str((m.get("auto") or {}).get("x", ""))
    ev = collections.defaultdict(list)
    st = iv.get("status", "")
    if st in ("photo-checked on contact sheets only", "individually checked"): ev["inspected"].append("beside its SnakeList photo on a v6.13 audit contact sheet" if st.startswith("photo") else "individually checked (3d inventory)")
    if sid in audit: ev["redesigned"].append("v6.13 photo-sweep fix (data/snake-model-audit.json)")
    if "auto" not in m: ev["redesigned"].append("hand-made profile with cited references (models.json)")
    if sid in look: ev["redesigned"].append("SPECIES_LOOK (viewer.js)")
    if sid in autofix: ev["redesigned"].append("AUTO_FIX (viewer.js)")
    if sid in headset: ev["redesigned"].append("hand-set head (viewer.js HEAD_SET)")
    if sid in inat: ev["compared"].append("v6.45 / pass 2: 6-8 research-grade iNaturalist photos (tools/3d-audit-log.md)")
    if sid in cov: ev["compared"].append("H11: 4 research-grade iNaturalist photos (tools/3d-coverage-checked.json)")
    if sid in f49:
        how = f49[sid]["how checked (F49, 3 Dec 2026)"]
        ev["compared"].append("F49: " + how)
        if f49[sid]["result"] == "changed": ev["redesigned"].append("F49: " + f49[sid]["what changed"][:120])
        if "before/after" in how: ev["visually_verified"].append("F49: after render looked at beside its photo")
    if sid in inat: ev["visually_verified"].append("v6.45 / pass 2: after renders compared with the photos")
    if sid in v668:
        c = v668[sid]
        for k in ("inspected", "compared", "redesigned", "tested", "visually_verified"):
            if c.get(k): ev[k].append("v6.68: " + c[k])
    if ev["compared"] or ev["visually_verified"]: ev["inspected"] = ev["inspected"] or ["compared one by one (see compared)"]
    stages = [k for k in ("inspected", "compared", "redesigned", "tested", "visually_verified") if ev[k]]
    for k in stages: cnt[k] += 1
    if not stages: cnt["none"] += 1
    if fossil: cnt["fossil"] += 1
    out[sid] = {"name": m.get("name"), "fossil": fossil, "stages": stages, "evidence": dict(ev),
                "gaps": [g for g in iv.get("needsCustomWork", [])][:4]}

total = len(out)
json.dump({"about": __doc__.strip().split("\n\n")[0], "total": total, "counts": dict(cnt), "species": out},
          open(os.path.join(ROOT, "tools/3d-tracking.json"), "w", encoding="utf-8"), indent=0, ensure_ascii=False)
all5 = [s for s, v in out.items() if len(v["stages"]) == 5]
md = ["# 3D tracking (v6.68)", "",
      "Generated by `python3 tools/3d_tracking.py` from the evidence files listed in that script; per-species detail in "
      "`tools/3d-tracking.json`. A stage counts only where a file in the repo records it. **Honest summary: most of the "
      "%d species have only been inspected on bulk photo contact sheets; their shape comes from shared family/genus "
      "templates and their colours from their photo. They are not individually accurate.**" % total, "",
      "| stage | species | share |", "|---|---:|---:|"]
for k in ("inspected", "compared", "redesigned", "tested", "visually_verified"):
    md.append("| %s | %d | %.1f%% |" % (k.replace("_", " "), cnt[k], 100 * cnt[k] / total))
md += ["| no stage reached (mostly species with no usable photo) | %d | %.1f%% |" % (cnt["none"], 100 * cnt["none"] / total),
       "| of which fossils (no reconstruction shown) | %d | |" % cnt["fossil"], "",
       "All five stages: %d species: %s" % (len(all5), ", ".join(sorted(all5))), "",
       "Where references are missing: %d species have no usable SnakeList photo (colours guessed from their group); "
       "no species has been checked against a measured specimen for girth, and scale counts come from genus tables." % sum(1 for v in out.values() if not v["stages"] and not v["fossil"]), ""]
open(os.path.join(ROOT, "tools/3d-tracking.md"), "w", encoding="utf-8").write("\n".join(md))
print(json.dumps(dict(cnt)))
