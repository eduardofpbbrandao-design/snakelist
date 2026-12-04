#!/usr/bin/env python3
"""Write the growth-stage sizes for the 3D viewer's "Size by age" buttons (Hatchling or Newborn / Juvenile / Adult).

  data/growth-sizes.json  - the full record: every species account checked, each stage's length with its exact quote,
                            source and URL, how the reproduction mode was decided, and coverage counts
  species/3d/growth.json  - the small copy the viewer reads (sizes + reproduction mode per species, mode per genus)

Rules (G31, Eduardo: "use SOURCED sizes, don't guess"):
  * Hatchling / Newborn: TOTAL length at hatching or birth, stated by a reliable source (SnakeList's own reviewed species
    account, the Animal Diversity Web (University of Michigan), museums, state / national wildlife agencies, zoos,
    herpetological societies, peer-reviewed papers). Snout-vent lengths (SVL) are not used (the tail is missing), nor
    Wikipedia, pop-science or pet sites, nor one-sided figures ("up to 30 cm"), nor figures that are clearly typos.
  * Juvenile: the total length a source gives for a young snake of a stated age (about 6 months to 1 year). Rarely
    published, so most species have none.
  * Adult: the viewer uses the species' own sourced typical adult length (the same as Size vs person and the Information
    tab: data/adult-length.json / the species account); a length estimated from the genus is never shown as "Adult".
  * Every quote below must still be found in its source (the species account, or the downloaded page when --cache is
    given), or the build stops.
  * Reproduction mode (Hatchling vs Newborn): the species account's own statement; else the Reptile Database / ADW
    statement for that species (read from the cache); else a genus or family rule (below) where every species of that
    genus / family is known to reproduce the same way; else unknown, and the button says "Baby".

Run:  python3 tools/build_growth_sizes.py [--cache DIR]   (DIR filled by tools/growth_sources_fetch.py --fetch)
"""
import argparse, glob, hashlib, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INFO = os.path.join(ROOT, "data", "species-info")
OUT_FULL = os.path.join(ROOT, "data", "growth-sizes.json")
OUT_VIEW = os.path.join(ROOT, "species", "3d", "growth.json")

ADW = "Animal Diversity Web (University of Michigan)"
# id: {stage: (lo_cm, hi_cm, source, url, exact quote, when)}; source "account" = the species' SnakeList account
# (data/species-info/<id>.json, whose own cited sources are listed with it); "when" is shown after the length
G = {
    "agkistrodon-contortrix": {"h": (20, 20, "The Orianne Society", "https://www.oriannesociety.org/priority-species/eastern-copperhead/", "neonates measure about 20 cm (8 in.) in total length", "")},
    "arizona-elegans": {"h": (25, 25, "account", "", "hatchlings are about 25 cm long", "")},
    "bitis-arietans": {"h": (12, 20, "South African National Biodiversity Institute (SANBI)", "https://www.sanbi.org/animal-of-the-week/puff-adder/", "hatchlings are typically 12–20 cm at birth", "")},
    "boa-constrictor": {"h": (50, 50, "Smithsonian's National Zoo", "https://nationalzoo.si.edu/animals/boa-constrictor", "20 inches (50 centimeters) as newborns", "")},
    "charina-bottae": {"h": (19, 23, "account", "", "newborns are 19 to 23 cm", "")},
    "contia-tenuis": {"h": (7.6, 10.2, "account", "", "hatchlings are only 3 to 4 in long", "")},
    "corallus-caninus": {"h": (40, 50, ADW, "https://animaldiversity.org/accounts/Corallus_caninus/", "At birth, emerald tree boas can be from 40 to 50cm long", "")},
    "crotalus-adamanteus": {"h": (30, 30, ADW, "https://animaldiversity.org/accounts/Crotalus_adamanteus/", "At birth, neonate diamondbacks are about 30 cm long", "")},
    "crotalus-atrox": {"h": (30, 30, "account", "", "Babies are about 30 cm long at birth", "")},
    "crotalus-horridus": {"h": (30.5, 35.6, "Virginia Herpetological Society", "https://virginiaherpetologicalsociety.com/reptiles/snakes/timber-rattlesnake/index.php", "Juveniles are 305-356 mm total length at birth", "")},
    "crotalus-ruber": {"h": (30, 34, "account", "", "each 30 to 34 cm long", "")},
    "diadophis-punctatus": {"j": (20, 20, ADW, "https://animaldiversity.org/accounts/Diadophis_punctatus/", "Female ringneck snakes reach an average of 20 cm in the first year", "at 1 year old (females)")},
    "dispholidus-typus": {"h": (29, 38, ADW, "https://animaldiversity.org/accounts/Dispholidus_typus/", "At birth, the length of the baby snake ranges from 29 to 38 cm", "")},
    "eryx-colubrinus": {"h": (20, 20, "Bowling Green State University Herpetarium", "https://www.bgsu.edu/arts-and-sciences/biological-sciences/facilities-and-resources/bgsu-herpetarium/animals/reptiles/kenyan-sand-boa", "The young are fairly large, about 8 inches long", "")},
    "eunectes-notaeus": {"h": (60, 60, ADW, "https://animaldiversity.org/accounts/Eunectes_notaeus/", "young at a size of about 60 cm", "")},
    "fowlea-piscator": {"h": (11, 11, "account", "", "hatchlings are about 11 cm long", "")},
    "heterodon-platirhinos": {"h": (13, 30, "Florida Museum of Natural History", "https://www.floridamuseum.ufl.edu/florida-snake-id/snake/eastern-hog-nosed-snake/", "Hatchlings are about 5-12 inches (13-30 cm) in total length", "")},
    "lachesis-muta": {"h": (38, 38, "Los Angeles Zoo", "https://lazoo.org/explore-your-zoo/our-animals/reptiles/south-american-bushmaster/", "Newborns are about 15 inches long", "")},
    "lampropeltis-californiae": {"h": (30.5, 30.5, "CaliforniaHerps (Nafis)", "https://californiaherps.com/snakes/pages/l.californiae.html", "Hatchlings are about 12 inches long (30.5 cm)", "")},
    "lampropeltis-getula": {"h": (20, 28, ADW, "https://animaldiversity.org/accounts/Lampropeltis_getula/", "20 to 28 cm at hatching", "")},
    "masticophis-taeniatus": {"h": (36, 36, ADW, "https://animaldiversity.org/accounts/Masticophis_taeniatus/", "the slender young are about 14 inches long", "")},
    "morelia-viridis": {"h": (30.5, 30.5, ADW, "https://animaldiversity.org/accounts/Morelia_viridis/", "At hatching, green tree pythons are approximately 30.5 cm in length", ""),
                        "j": (53, 59, ADW, "https://animaldiversity.org/accounts/Morelia_viridis/", "the juvenile python will be between 53 and 59 cm in length", "at 6 months to 1 year old")},
    "nerodia-fasciata": {"h": (24, 24, ADW, "https://animaldiversity.org/accounts/Nerodia_fasciata/", "neonates tend to be about 24 cm long", "")},
    "nerodia-rhombifer": {"h": (20, 25, "account", "", "the babies are about 20 to 25 cm long", "")},
    "nerodia-sipedon": {"h": (19, 23, "account", "", "The babies are 19 to 23 cm long", "")},
    "notechis-scutatus": {"h": (21.5, 27, "Tasmanian Government (NRE Tasmania)", "https://nre.tas.gov.au/wildlife-management/fauna-of-tasmania/reptiles-and-frogs/tasmanian-snakes/tiger-snake", "Baby Tiger snakes when born are 215 - 270 mm in length", "")},
    "opheodrys-vernalis": {"h": (8, 16, ADW, "https://animaldiversity.org/accounts/Opheodrys_vernalis/", "Hatchlings are 8 to 16 cm long", "")},
    "oxyuranus-microlepidotus": {"h": (47, 47, "Australian Museum", "https://australian.museum/learn/animals/reptiles/inland-taipan/", "Newly-hatched young have a total length of around 47cm", "")},
    "oxyuranus-scutellatus": {"h": (30, 34, "account", "", "The babies are 30 to 34 cm long", ""),
                              "j": (100, 100, "account", "", "about 1 m in their first year", "at 1 year old")},
    "pantherophis-alleghaniensis": {"h": (25, 30, "account", "", "The hatchlings, about 25-30 cm long", "")},
    "pantherophis-emoryi": {"h": (25.4, 30.5, ADW, "https://animaldiversity.org/accounts/Pantherophis_emoryi/", "Hatchlings range from 25.4 to 30.48 cm in length", "")},
    "pantherophis-guttatus": {"h": (25, 30, "account", "", "Babies are about 25 to 30 cm long when they hatch", "")},
    "philothamnus-semivariegatus": {"h": (25, 25, "account", "", "hatchlings are about 25 cm long", "")},
    "pituophis-catenifer": {"h": (30, 35, ADW, "https://animaldiversity.org/accounts/Pituophis_catenifer/", "When hatched the young measure 30 to 35 cm in length", "")},
    "python-bivittatus": {"h": (65, 65, "Florida Museum of Natural History", "https://www.floridamuseum.ufl.edu/florida-snake-id/snake/burmese-python/", "Hatchlings average 26 inches (65 cm) in total length", "")},
    "lampropeltis-elapsoides": {"h": (13, 20, "Virginia Herpetological Society", "https://www.virginiaherpetologicalsociety.com/reptiles/snakes/scarlet-kingsnake/", "Young are 5-8 inches (13-20 cm) long at hatching", "")},
    "lampropeltis-triangulum": {"h": (10, 20, "Virginia Herpetological Society", "https://www.virginiaherpetologicalsociety.com/reptiles/snakes/eastern-milksnake/", "newborn individuals ranging from 4-8 inches in length", "")},
    "rhinocheilus-lecontei": {"h": (18, 28, "CaliforniaHerps (Nafis)", "https://californiaherps.com/snakes/pages/r.lecontei.html", "Hatchlings from 7 - 11 inches (18 - 28 cm)", "")},
    "thamnophis-hammondii": {"h": (19, 23, "CaliforniaHerps (Nafis)", "https://californiaherps.com/snakes/pages/t.hammondii.html", "Neonates are 7.5 - 9 inches (19 - 23 cm)", "")},
    "python-regius": {"h": (25, 43, ADW, "https://animaldiversity.org/accounts/Python_regius/", "At birth, ball pythons range from 25 to 43 centimeters in length", "")},
    "regina-grahamii": {"h": (20, 20, "account", "", "each about 20 cm long", "")},
    "sistrurus-catenatus": {"h": (18, 25.6, ADW, "https://animaldiversity.org/accounts/Sistrurus_catenatus/", "Newborn eastern massasauga rattlesnakes are born at 18 to 25.6 cm in length", "")},
    "storeria-dekayi": {"h": (7.7, 7.7, "account", "", "Newborns are only about 7.7 cm long", "")},
    "storeria-occipitomaculata": {"h": (7, 11, ADW, "https://animaldiversity.org/accounts/Storeria_occipitomaculata/", "Red-bellied snakes are just 7-11 cm at birth", "")},
    "thamnophis-cyrtopsis": {"h": (20, 20, ADW, "https://animaldiversity.org/accounts/Thamnophis_cyrtopsis/", "measure about 20 cm at birth", "")},
    "thamnophis-ordinoides": {"h": (12.7, 12.7, ADW, "https://animaldiversity.org/accounts/Thamnophis_ordinoides/", "length of newborns at 12.7 cm", "")},
    "thamnophis-proximus": {"h": (20, 20, ADW, "https://animaldiversity.org/accounts/Thamnophis_proximus/", "relatively small compared to adults (around 20 cm)", "")},
    "thamnophis-radix": {"h": (11.9, 24.1, ADW, "https://animaldiversity.org/accounts/Thamnophis_radix/", "Young are born at sizes from 11.9 to 24.1 cm", "")},
    "thamnophis-sirtalis": {"h": (15, 20, "account", "", "Newborns are about 15 to 20 cm long", "")},
    "tropidoclonion-lineatum": {"h": (10, 12, "account", "", "each 10 to 12 cm long", "")},
    "vipera-berus": {"h": (17, 17, "Woodland Trust", "https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/animals/reptiles-and-amphibians/adder/", "measure around 17cm in length at birth", "")},
    "virginia-valeriae": {"h": (6, 6, "account", "", "Newborns are only about 6 cm long", "")},
    "zamenis-longissimus": {"h": (20, 20, "GB Non-native Species Secretariat", "https://www.nonnativespecies.org/non-native-species/information-portal/view/3773", "Juveniles are already about 20 cm long on hatching", "")},
}
EXTRA = {}  # (filled below from tools/growth_sources_fetch.py review rounds)

# reproduction: species whose account is mixed or silent, read by hand (account words / Reptile Database)
MODE_FIX = {
    "coronella-austriaca": "l", "crotalus-atrox": "l", "dendroaspis-angusticeps": "e", "diadophis-punctatus": "e",
    "eryx-colubrinus": "l", "hydrophis-platurus": "l", "lachesis-muta": "e", "psammophylax-rhombeatus": "e",
    "thamnophis-sirtalis": "l",
    # sources disagree or it varies by population: no single word - the button says "Baby"
    "echis-carinatus": "?", "elaphe-dione": "?", "helicops-angulatus": "?",
}
# genus / family rules - only groups in which every species is known to reproduce the same way (general herpetology:
# Reptile Database family and genus accounts; Shine 1985, "The evolution of viviparity in reptiles"). Genera with known
# exceptions (Daboia, Echis, Cerastes, Macrovipera, Trimeresurus, Coronella, Ahaetulla, Eryx (E. jayakari lays eggs),
# Typhlopidae...) are left out on purpose.
GENUS_LIVE = """Crotalus Sistrurus Agkistrodon Bothrops Bothriechis Bothrocophias Porthidium Atropoides Metlapilcoatlus Cerrophidion
Ophryacus Mixcoatlus Gloydius Vipera Montivipera Bitis Atheris Proatheris Thamnophis Nerodia Storeria Regina Virginia
Tropidoclonion Clonophis Liodytes Seminatrix Haldea Adelophis Acanthophis Notechis Austrelaps Hoplocephalus Denisonia
Drysdalia Suta Parasuta Echiopsis Hemiaspis Tropidechis Hemachatus Hydrophis Aipysurus Emydocephalus Hydrelaps Ephalophis
Parahydrophis Cylindrophis Anilius Charina Lichanura Exiliboa Ungaliophis Tropidophis Trachyboa Acrochordus""".split()
GENUS_EGG = """Naja Ophiophagus Dendroaspis Bungarus Micrurus Micruroides Oxyuranus Pseudonaja Demansia Calliophis Sinomicrurus Laticauda
Pantherophis Lampropeltis Pituophis Coluber Masticophis Drymarchon Opheodrys Heterodon Elaphe Zamenis Ptyas Dendrelaphis
Boiga Dispholidus Thelotornis Oligodon Lycodon Chrysopelea Hierophis Dolichophis Natrix Arizona Cemophora Rhinocheilus
Salvadora Chironius Spilotes Drymobius Philothamnus Malpolon Psammophis Causus Lachesis Calloselasma Deinagkistrodon
Xenopeltis Loxocemus Python Malayopython Morelia Simalia Antaresia Liasis Aspidites Apodora Bothrochilus Leiopython Nyctophilopython""".split()
FAMILY_LIVE = {"Boidae", "Homalopsidae", "Acrochordidae", "Tropidophiidae", "Charinidae", "Uropeltidae", "Aniliidae", "Cylindrophiidae", "Anomochilidae"}
FAMILY_EGG = {"Pythonidae", "Xenopeltidae", "Loxocemidae"}

LIVE = re.compile(r"\b(live young|live-bearing|gives? birth|giving birth|born alive|viviparous|ovoviviparous)\b", re.I)
EGG = re.compile(r"\b(lays?|laid|laying)\b[^.]{0,40}\beggs?\b|\boviparous\b|\bclutch(es)?\b|\begg-laying\b", re.I)
NEG_EGG = re.compile(r"instead of laying eggs|no eggs are laid|eggs hatch inside", re.I)


def norm(t):
    return re.sub(r"\s+", " ", html.unescape(t or "")).replace("–", "-").replace("—", "-").strip().lower()


def cache_text(cache, url):
    if not cache:
        return None
    p = os.path.join(cache, hashlib.sha1(url.encode()).hexdigest()[:20] + ".txt")
    return open(p, encoding="utf-8").read() if os.path.exists(p) else None


def mode_from_text(t):
    t2 = NEG_EGG.sub(" ", t)
    l, e = bool(LIVE.search(t)), bool(EGG.search(t2))
    return "l" if l and not e else "e" if e and not l else ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default="")
    a = ap.parse_args()
    accounts = {}
    for f in sorted(glob.glob(os.path.join(INFO, "*.json"))):
        d = json.load(open(f))
        accounts[d["id"]] = d
    adult = json.load(open(os.path.join(ROOT, "data", "adult-length.json")))["species"]
    # genus -> family from the app's own species cards (data-id / data-family attributes only)
    fam = {}
    src = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    for m in re.finditer(r'data-id="([a-z0-9-]+)"[^>]{0,600}?data-family="([A-Za-z]+)"', src):
        fam.setdefault(m.group(1).split("-")[0], m.group(2))
    all_ids = sorted({m.group(1) for m in re.finditer(r'class="card" data-id="([a-z0-9-]+)"', src)})
    fossils = {k for k, v in json.load(open(os.path.join(ROOT, "species", "3d", "models.json")))["species"].items() if "f" in ((v.get("auto") or {}).get("x") or "")}
    prev = {}
    if os.path.exists(OUT_FULL):
        prev = json.load(open(OUT_FULL)).get("species", {})

    errors, full, view_sp = [], {}, {}
    ids = sorted(set(accounts) | set(G) | set(adult))
    for sid in ids:
        acc = accounts.get(sid)
        acc_text = norm(json.dumps(acc, ensure_ascii=False)) if acc else ""
        rec = {"reviewed_account": bool(acc)}
        # reproduction mode
        mode, how = "", ""
        if sid in MODE_FIX:
            mode, how = MODE_FIX[sid], "species account / Reptile Database, read by hand"
        elif acc:
            t = " ".join([((acc.get("facts") or {}).get("reproduction") or {}).get("text", "")] + [x.get("text", "") for x in (acc.get("sections") or {}).get("reproduction", [])])
            mode = mode_from_text(t)
            if mode:
                how = "species account (data/species-info)"
        if not mode and a.cache:
            g, s = sid.split("-", 1)
            for url, who in (("https://reptile-database.reptarium.cz/species?genus=%s&species=%s" % (g.capitalize(), s.split("-")[0]), "Reptile Database"),
                             ("https://animaldiversity.org/accounts/%s_%s/" % (g.capitalize(), s.split("-")[0]), ADW)):
                t = cache_text(a.cache, url) or ""
                m = re.search(r"Reproduction\s*:?\s*([^\n]{0,120})", t) if who == "Reptile Database" else re.search(r"Key Reproductive Features([^\n]{0,400})", t)
                if m:
                    md = mode_from_text(m.group(1))
                    if md:
                        mode, how, rec["mode_url"] = md, who, url
                        break
        if not mode and prev.get(sid, {}).get("mode_how", "") in ("Reptile Database", ADW):
            mode, how = prev[sid]["mode"], prev[sid]["mode_how"]
            rec["mode_url"] = prev[sid].get("mode_url", "")
        if mode == "?":
            mode, how = "", "sources disagree / varies by population"
        if sid in fossils:
            mode, how = "", "fossil species: not known"
        rec["mode"], rec["mode_how"] = mode, how
        # stages
        for k, q in G.get(sid, {}).items():
            lo, hi, who, url, quote, when = q
            if who == "account":
                if not acc or norm(quote) not in acc_text:
                    errors.append("%s %s: quote not in the account: %s" % (sid, k, quote))
                srcs = [{"title": v.get("title", ""), "publisher": v.get("publisher", ""), "url": v.get("url", "")} for v in (acc.get("sources") or {}).values()] if acc else []
                # the account sentence's own cited sources
                cited = []
                for sec in list((acc.get("sections") or {}).values()) + [[(acc.get("facts") or {}).get("reproduction") or {}], acc.get("funfacts") or []]:
                    for it in sec if isinstance(sec, list) else []:
                        if isinstance(it, dict) and norm(quote) in norm(it.get("text", "")):
                            cited += [acc["sources"][c] for c in it.get("src", []) if c in (acc.get("sources") or {})]
                srcs = cited or srcs
                first = srcs[0] if srcs else {}
                rec[k] = {"min_cm": lo, "max_cm": hi, "when": when, "quote": quote, "via": "SnakeList species account (data/species-info/%s.json)" % sid,
                          "src": [{"title": s.get("title", ""), "publisher": s.get("publisher", ""), "url": s.get("url", "")} for s in srcs]}
                view_sp.setdefault(sid, {})[k] = [lo, hi, first.get("publisher") or first.get("title") or "SnakeList species account", first.get("url", ""), when]
            else:
                t = cache_text(a.cache, url)
                if t is not None and norm(quote) not in norm(t):
                    errors.append("%s %s: quote not found on %s: %s" % (sid, k, url, quote))
                rec[k] = {"min_cm": lo, "max_cm": hi, "when": when, "quote": quote, "src": [{"publisher": who, "url": url}], "checked_against_page": t is not None}
                view_sp.setdefault(sid, {})[k] = [lo, hi, who, url, when]
        if sid in adult:
            ad = adult[sid]
            rec["a"] = {"min_cm": ad["min_cm"], "max_cm": ad["max_cm"], "text": ad["text"], "src": ad["src"], "via": "data/adult-length.json"}
        if mode in ("l", "e") and (sid in G or how != ""):
            view_sp.setdefault(sid, {})["r"] = mode
        elif how:  # (known to be unknown: sources disagree, or a fossil - no genus rule for it in the viewer either)
            view_sp.setdefault(sid, {})["r"] = "?"
        full[sid] = rec
    # genus rules for every genus in the checklist
    genus_mode = {}
    for g in sorted({i.split("-")[0] for i in all_ids}):
        G2 = g.capitalize()
        if G2 in GENUS_LIVE:
            genus_mode[g] = "l"
        elif G2 in GENUS_EGG:
            genus_mode[g] = "e"
        elif fam.get(g) in FAMILY_LIVE:
            genus_mode[g] = "l"
        elif fam.get(g) in FAMILY_EGG:
            genus_mode[g] = "e"
    for sid, rec in full.items():
        if not rec["mode"] and not rec["mode_how"] and sid.split("-")[0] in genus_mode:
            rec["mode"], rec["mode_how"] = genus_mode[sid.split("-")[0]], "genus / family rule (not a species record)"
    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    rev = [i for i in full if full[i]["reviewed_account"]]
    cnt = {
        "reviewed_accounts": len(rev),
        "reviewed_with_hatchling_or_newborn_size": sum(1 for i in rev if "h" in full[i]),
        "reviewed_with_juvenile_size": sum(1 for i in rev if "j" in full[i]),
        "reviewed_with_adult_size": sum(1 for i in rev if "a" in full[i]),
        "species_with_hatchling_or_newborn_size": sum(1 for r in full.values() if "h" in r),
        "species_with_juvenile_size": sum(1 for r in full.values() if "j" in r),
        "species_with_adult_size_in_adult_length_json": sum(1 for r in full.values() if "a" in r),
        "reviewed_mode_by_species_record": sum(1 for i in rev if full[i]["mode"] and "rule" not in full[i]["mode_how"]),
        "reviewed_mode_by_rule": sum(1 for i in rev if "rule" in full[i]["mode_how"]),
        "reviewed_mode_unknown": sum(1 for i in rev if not full[i]["mode"]),
        "checklist_species": len(all_ids),
        "checklist_species_with_mode_by_genus_rule": sum(1 for i in all_ids if i.split("-")[0] in genus_mode),
    }
    about = ("Growth-stage lengths for the 3D viewer's Size by age buttons (tools/build_growth_sizes.py). min_cm/max_cm: TOTAL length "
             "(snout to tail tip) at hatching or birth (h) or as a young snake of the stated age (j), each with the exact words of "
             "its source; a: the typical adult length from data/adult-length.json. Species or stages not listed have no sourced "
             "size and their buttons say 'size not recorded'. mode: l = gives birth to live young (button: Newborn), e = lays eggs "
             "(Hatchling); mode_how says whether it is the species' own record or a genus / family rule.")
    json.dump({"_about": about, "counts": cnt, "species": full}, open(OUT_FULL, "w"), indent=1, ensure_ascii=False)
    view = {"about": "Size by age data for viewer.js - see data/growth-sizes.json for the quotes. sp[id]: h/j = [min_cm, max_cm, source, url, when], r = l (live young) / e (eggs); g[genus] = mode by genus or family rule.",
            "sp": view_sp, "g": genus_mode}
    json.dump(view, open(OUT_VIEW, "w"), separators=(",", ":"), ensure_ascii=False)
    print(json.dumps(cnt, indent=1))


if __name__ == "__main__":
    main()
