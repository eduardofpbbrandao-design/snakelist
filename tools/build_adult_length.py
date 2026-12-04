#!/usr/bin/env python3
"""Write data/adult-length.json: the TYPICAL adult total length of each species, for the checklist's
"Adult length" filter - only where SnakeList's own sourced species account (data/species-info/<id>.json)
states it. Record or maximum sizes are never used, and nothing is estimated.

Each entry below was read by hand from the account's "size" section (or its key fact "length") and
quotes the exact words it comes from; the script refuses to run if a quote is no longer in that account,
so a changed account can't silently keep an old number. Accounts that only give a maximum ("Up to about
2 m"), a record, a body length without the tail, or a one-sided figure ("usually under 1 m") are left out
on purpose - those species count as "unknown length" in the filter.

Output: {"_about": ..., "species": {id: {"min_cm", "max_cm", "text", "src": [{"title", "publisher", "url"}]}}}
Run: python3 tools/build_adult_length.py   (tools/new_species.py runs it too and embeds the result in the app)
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INFO = os.path.join(ROOT, "data", "species-info")
OUT = os.path.join(ROOT, "data", "adult-length.json")

# id: (min_cm, max_cm, exact words from the account). A single typical figure ("average about 1.4 m") is min = max.
TYPICAL = {
    "agkistrodon-contortrix": (61, 91, "Usually about 61 to 91 cm (24 to 36 in) long"),
    "agkistrodon-piscivorus": (60, 120, "Most adults are roughly 60 cm to 1.2 m (2-4 ft) long."),
    "amphiesma-stolatum": (50, 80, "Usually 50 to 80 cm"),
    "antaresia-childreni": (100, 150, "About 1 to 1.5 m long."),
    "aspidites-melanocephalus": (150, 200, "Usually 1.5 to 2 m long"),
    "austrelaps-superbus": (100, 150, "Usually 1 to 1.5 m long."),
    "bitis-arietans": (100, 100, "Usually about 1 m in total length."),
    "bitis-gabonica": (125, 155, "Adults usually measure 125 to 155 cm in total length."),
    "boa-constrictor": (200, 300, "Most adults are 2-3 m long"),
    "boa-imperator": (130, 250, "Usually about 1.3 to 2.5 m long"),
    "bothrops-alternatus": (80, 120, "usually 0.8 to 1.2 m"),
    "bothrops-asper": (120, 180, "Adults are commonly about 1.2-1.8 m long."),
    "bothrops-atrox": (75, 125, "Usually 75 to 125 cm long"),
    "bungarus-caeruleus": (90, 90, "Average length is about 0.9 m"),
    "bungarus-multicinctus": (100, 150, "About 1 to 1.5 m long"),
    "cemophora-coccinea": (36, 66, "About 36 to 66 cm long."),
    "charina-bottae": (38, 84, "38 to 84 cm long"),
    "coluber-constrictor": (50, 152, "Usually 50 to 152 cm depending on the subspecies"),
    "contia-tenuis": (30, 46, "About 12 to 18 in (30 to 46 cm) long."),
    "corallus-hortulana": (150, 200, "Usually about 1.5 to 2 m long."),
    "coronella-austriaca": (60, 75, "Both sexes average about 60 to 75 cm."),
    "crotalus-adamanteus": (110, 180, "Most adults measure about 110-180 cm in total length"),
    "crotalus-atrox": (120, 120, "Adults commonly reach about 120 cm"),
    "crotalus-cerastes": (43, 80, "About 43 to 80 cm long, depending on the source."),
    "crotalus-durissus": (150, 150, "About 1.5 m long, rarely up to 1.9 m."),
    "crotalus-horridus": (76, 152, "Roughly 76 to 152 cm (2.5 to 5 ft)"),
    "crotalus-molossus": (76, 107, "Usually 76 to 107 cm"),
    "crotalus-pyrrhus": (90, 90, "About 3 ft (90 cm) on average"),
    "crotaphopeltis-hotamboeia": (70, 70, "About 70 cm long on average"),
    "daboia-russelii": (120, 120, "Mainland adults average about 120 cm"),
    "demansia-psammophis": (80, 80, "About 80 cm on average"),
    "dendroaspis-angusticeps": (180, 200, "Males average about 1.8 m and females about 2 m in total length"),
    "dendroaspis-polylepis": (200, 250, "Adults usually measure 2.0-2.5 m."),
    "dendroaspis-viridis": (140, 210, "Most adults are between about 1.4 and 2.1 m long"),
    "dolichophis-caspius": (140, 160, "Usually 140 to 160 cm long"),
    "drymarchon-melanurus": (180, 240, "From about 1.8 m to over 2.4 m long."),
    "drymobius-margaritiferus": (76, 102, "About 76 to 102 cm (30 to 40 in) long."),
    "echis-carinatus": (38, 80, "Between about 38 and 80 cm in total length"),
    "elaphe-climacophora": (100, 200, "About 1 to 2 m long."),
    "elaphe-quadrivirgata": (100, 150, "About 1 to 1.5 m long."),
    "elaphe-taeniura": (120, 180, "About 4 to 6 ft (1.2 to 1.8 m) long"),
    "epicrates-cenchria": (150, 200, "Adults are commonly reported at about 1.5-2 m"),
    "eryx-colubrinus": (30, 60, "most adults are about 30-60 cm"),
    "gloydius-ussuriensis": (41, 65, "About 41 to 65 cm long."),
    "heterodon-platirhinos": (71, 71, "Adults average about 71 cm (28 in) in total length"),
    "hypsiglena-chlorophaea": (30, 66, "About 30 to 66 cm long"),
    "hypsiglena-jani": (25, 40, "About 10 to 16 in (25 to 40 cm)"),
    "imantodes-cenchoa": (80, 80, "About 80 cm long on average"),
    "indotyphlops-braminus": (5, 10, "Usually about 5 to 10 cm (2 to 4 in) long"),
    "lampropeltis-californiae": (76, 122, "Mean adult length is about 76-122 cm"),
    "lampropeltis-calligaster": (76, 110, "About 76 to 110 cm"),
    "lampropeltis-getula": (90, 122, "About 90-122 cm (36-48 in) in total length."),
    "lampropeltis-nigra": (90, 122, "Usually about 90 to 122 cm long"),
    "lampropeltis-splendida": (90, 120, "Usually 3 to 4 ft (0.9 to 1.2 m)"),
    "lampropeltis-triangulum": (60, 90, "about 60-90 cm (24-36 in)"),
    "lycodon-rufozonatus": (70, 70, "Usually about 70 cm long"),
    "malayopython-reticulatus": (300, 600, "with 3 to 6 m common"),
    "micrurus-tener": (60, 60, "Most are around 60 cm (24 in)"),
    "morelia-spilota": (200, 200, "Usually about 2 m long"),
    "morelia-viridis": (150, 150, "Averages about 1.5 m in length"),
    "naja-atra": (120, 150, "Usually 1.2 to 1.5 m"),
    "naja-haje": (140, 140, "About 1.4 m long on average"),
    "naja-nigricollis": (120, 220, "Usually about 1.2 to 2.2 m long."),
    "naja-nivea": (120, 140, "Usually about 1.2 to 1.4 m"),
    "natrix-astreptophora": (55, 120, "about 90-120 cm, against about 55-85 cm for males"),
    "natrix-tessellata": (100, 130, "Usually about 1.0 to 1.3 m long."),
    "nerodia-fasciata": (56, 107, "Usually 56 to 107 cm long"),
    "nerodia-floridana": (76, 140, "Usually 76 to 140 cm long"),
    "nerodia-sipedon": (70, 81, "In one study females averaged 81.4 cm and males 69.6 cm"),
    "notechis-scutatus": (120, 120, "Mainland tiger snakes average about 1.2 m"),
    "opheodrys-aestivus": (35, 82, "Most adults are about 35-82 cm (14-33 in) in total length"),
    "ophiophagus-hannah": (300, 400, "Adults typically measure 3-4 m"),
    "oxyuranus-microlepidotus": (180, 250, "Sources give lengths of around 1.8 to 2.5 m"),
    "oxyuranus-scutellatus": (200, 200, "Averages about 2 m"),
    "pantherophis-alleghaniensis": (99, 183, "Usually about 99-183 cm"),
    "pantherophis-guttatus": (61, 182, "Adults are usually about 61 to 182 cm (2 to 6 ft) long."),
    "pantherophis-obsoletus": (107, 183, "107-183 cm (3½-6 ft) for adults"),
    "pantherophis-vulpinus": (90, 180, "About 3 to 6 ft (0.9 to 1.8 m) long."),
    "philodryas-chamissonis": (140, 140, "Usually about 1.4 m long"),
    "pituophis-catenifer": (91, 213, "Usually about 91 to 213 cm (3 to 7 ft) long."),
    "pseudechis-porphyriacus": (125, 125, "About 1.25 m long on average."),
    "ptyas-major": (75, 90, "About 75 to 90 cm"),
    "ptyas-mucosa": (150, 195, "Usually about 1.5 to 1.95 m"),
    "python-bivittatus": (370, 370, "Wild Burmese Pythons average about 3.7 m (12 ft) long."),
    "python-brongersmai": (90, 180, "Males are usually about 0.9 to 1.5 m long and females about 1.2 to 1.8 m"),
    "python-natalensis": (280, 400, "Usually 2.8 to 4 m"),
    "python-regius": (90, 150, "Adults are usually about 0.9 to 1.5 m long"),
    "regina-grahamii": (46, 71, "Usually 18 to 28 in (46 to 71 cm)"),
    "salvadora-hexalepis": (51, 117, "Usually 51 to 117 cm (20 to 46 in)"),
    "sistrurus-catenatus": (60, 75, "About 60 to 75 cm long."),
    "sistrurus-tergeminus": (46, 66, "Usually 46 to 66 cm"),
    "sonora-semiannulata": (20, 48, "About 8 to 19 in (20 to 48 cm) long."),
    "spilotes-pullatus": (150, 200, "Usually 1.5 to 2 m long"),
    "storeria-occipitomaculata": (10, 25, "Usually only 10 to 25 cm long."),
    "tantilla-gracilis": (18, 20, "Only about 18 to 20 cm long."),
    "thamnophis-hammondii": (46, 76, "About 18 to 30 in (46 to 76 cm) long."),
    "thamnophis-marcianus": (46, 61, "Usually 46 to 61 cm (18 to 24 in)"),
    "thamnophis-saurita": (40, 90, "About 40 to 90 cm (16 to 35 in) long"),
    "thamnophis-sirtalis": (46, 76, "adults measure about 46 to 76 cm (18 to 30 in)"),
    "vipera-aspis": (60, 65, "About 60 to 65 cm on average"),
    "xenopeltis-unicolor": (100, 100, "About 1 m long on average."),
}


def account_texts(d):
    """(text, source keys) for every length statement in an account: its size section and its length fact"""
    out = [(x.get("text", ""), x.get("src") or []) for x in (d.get("sections") or {}).get("size", [])]
    f = (d.get("facts") or {}).get("length")
    if f: out.append((f.get("text", ""), f.get("src") or []))
    return out


def build():
    species, errs = {}, []
    for sid, (lo, hi, quote) in sorted(TYPICAL.items()):
        path = os.path.join(INFO, sid + ".json")
        if not os.path.exists(path): errs.append("%s: no species account" % sid); continue
        d = json.load(open(path, encoding="utf-8"))
        hit = [(t, k) for t, k in account_texts(d) if quote in t]
        if not hit: errs.append("%s: quote not found in its account: %r" % (sid, quote)); continue
        if not (0 < lo <= hi): errs.append("%s: bad range %r-%r" % (sid, lo, hi)); continue
        srcs = d.get("sources") or {}
        species[sid] = {"min_cm": lo, "max_cm": hi, "text": hit[0][0],
                        "src": [{k2: srcs[k][k2] for k2 in ("title", "publisher", "url") if srcs.get(k, {}).get(k2)} for k in hit[0][1] if k in srcs]}
    if errs: sys.exit("adult-length: " + "; ".join(errs))
    return {"_about": "Typical adult total length (not record size) for the checklist's Adult length filter, read by hand from "
                      "SnakeList's sourced species accounts (data/species-info) by tools/build_adult_length.py. min_cm/max_cm: the "
                      "usual adult range the account gives (equal when it gives one average); text: the account's own words; "
                      "src: its sources. Species not listed have no sourced typical length and count as unknown.",
            "species": species}


def main():
    data = build()
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1); f.write("\n")
    print("adult-length: %d species with a sourced typical adult length -> %s" % (len(data["species"]), os.path.relpath(OUT, ROOT)))


if __name__ == "__main__":
    main()
