"""Build the "All About Snakes" page (about-snakes/index.html) from its source, tools/about-snakes/page.src.html.

Run by build-site.py (or by hand: python3 tools/build_about_snakes.py). The source is plain HTML with a few
[[macros]] that are filled in from SnakeList's own data, so every species link, photo credit and count on the page
is checked against the checklist at build time (a species or photo that is missing stops the build):

  [[sp:<id>]]          link to the species page, with its common name           e.g. [[sp:crotalus-cerastes]]
  [[spi:<id>]]         the same, followed by the scientific name in italics
  [[fig:<id>|<cls>]]   a photo from species-photos/t/ with its photographer and licence (commercial-use photos only)
  [[fam:<Family>]]     link to the family page                                    e.g. [[fam:Viperidae]]
  [[n:<Family>]]       living species in that family in SnakeList (fossils not counted)
  [[total]]            living species in SnakeList
  [[ref:<key>]]        a numbered citation pointing into the Sources list (numbered in order of first use)
  [[refs]]             the Sources list itself
  [[countries:<n>]]    the n countries with the most species in SnakeList, as bars linking to the country pages
  [[continents]]       species per continent in SnakeList, as bars
  [[credits]]          every photo used on the page, with its photographer, licence and original
"""
import glob, html, json, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "about-snakes", "page.src.html")
OUT = os.path.join(ROOT, "about-snakes", "index.html")

# ---- the Sources list (numbered on the page in order of first use) ----
SOURCES = {
    "rdb": ("Uetz, P., Freed, P., Aguilar, R. et al. (eds.) The Reptile Database &mdash; species statistics (October 2026).", "https://www.reptile-database.com/db-info/SpeciesStat.html"),
    "who": ("World Health Organization. Snakebite envenoming &mdash; fact sheet.", "https://www.who.int/news-room/fact-sheets/detail/snakebite-envenoming"),
    "whotreat": ("World Health Organization. Snakebite envenoming: treatment (first aid for snakebites).", "https://www.who.int/teams/control-of-neglected-tropical-diseases/snakebite-envenoming/treatment"),
    "whoguide": ("World Health Organization, Regional Office for South-East Asia (2016). Guidelines for the management of snakebites, 2nd edition.", "https://www.who.int/publications/i/item/9789290225300"),
    "greene": ("Greene, H.W. (1997). Snakes: The Evolution of Mystery in Nature. University of California Press.", ""),
    "lillywhite": ("Lillywhite, H.B. (2014). How Snakes Work: Structure, Function and Behavior of the World's Snakes. Oxford University Press.", ""),
    "vitt": ("Vitt, L.J. &amp; Caldwell, J.P. (2014). Herpetology: An Introductory Biology of Amphibians and Reptiles, 4th edition. Academic Press.", ""),
    "burbrink": ("Burbrink, F.T. et al. (2020). Interrogating genomic-scale data for Squamata (lizards, snakes, and amphisbaenians) shows no support for key traditional morphological relationships. Systematic Biology 69: 502&ndash;520.", "https://doi.org/10.1093/sysbio/syz062"),
    "caldwell2015": ("Caldwell, M.W., Nydam, R.L., Palci, A. &amp; Apestegu&iacute;a, S. (2015). The oldest known snakes from the Middle Jurassic&ndash;Lower Cretaceous provide insights on snake evolution. Nature Communications 6: 5996.", "https://doi.org/10.1038/ncomms6996"),
    "apesteguia2006": ("Apestegu&iacute;a, S. &amp; Zaher, H. (2006). A Cretaceous terrestrial snake with robust hindlimbs and a sacrum. Nature 440: 1037&ndash;1040.", "https://doi.org/10.1038/nature04413"),
    "garberoglio2019": ("Garberoglio, F.F. et al. (2019). New skulls and skeletons of the Cretaceous legged snake Najash, and the evolution of the modern snake body plan. Science Advances 5: eaax5833.", "https://doi.org/10.1126/sciadv.aax5833"),
    "wilson2010": ("Wilson, J.A. et al. (2010). Predation upon hatchling dinosaurs by a new snake from the Late Cretaceous of India. PLoS Biology 8: e1000322.", "https://doi.org/10.1371/journal.pbio.1000322"),
    "caldwell2021": ("Caldwell, M.W. et al. (2021). Tetrapodophis amplectus is not a snake: re-assessment of the osteology, phylogeny and functional morphology of an Early Cretaceous dolichosaurid lizard. Journal of Systematic Palaeontology 19: 893&ndash;952.", ""),
    "klein2021": ("Klein, C.G. et al. (2021). Evolution and dispersal of snakes across the Cretaceous-Paleogene mass extinction. Nature Communications 12: 5335.", "https://doi.org/10.1038/s41467-021-25136-y"),
    "head2009": ("Head, J.J. et al. (2009). Giant boid snake from the Palaeocene neotropics reveals hotter past equatorial temperatures. Nature 457: 715&ndash;717.", "https://doi.org/10.1038/nature07671"),
    "datta2024": ("Datta, D. &amp; Bajpai, S. (2024). Largest known madtsoiid snake from warm Eocene period of India suggests intercontinental Gondwana dispersal. Scientific Reports 14: 8054.", "https://doi.org/10.1038/s41598-024-58377-0"),
    "kvon2016": ("Kvon, E.Z. et al. (2016). Progressive loss of function in a limb enhancer during snake evolution. Cell 167: 633&ndash;642.", "https://doi.org/10.1016/j.cell.2016.09.028"),
    "jayne2020": ("Jayne, B.C. (2020). What defines different modes of snake locomotion? Integrative and Comparative Biology 60: 156&ndash;170.", "https://doi.org/10.1093/icb/icaa017"),
    "savidge2021": ("Savidge, J.A. et al. (2021). Lasso locomotion expands the climbing repertoire of snakes. Current Biology 31: R7&ndash;R8.", "https://doi.org/10.1016/j.cub.2020.11.050"),
    "socha2002": ("Socha, J.J. (2002). Gliding flight in the paradise tree snake. Nature 418: 603&ndash;604.", "https://doi.org/10.1038/418603a"),
    "schwenk1994": ("Schwenk, K. (1994). Why snakes have forked tongues. Science 263: 1573&ndash;1577.", "https://doi.org/10.1126/science.263.5153.1573"),
    "gracheva2010": ("Gracheva, E.O. et al. (2010). Molecular basis of infrared detection by snakes. Nature 464: 1006&ndash;1011.", "https://doi.org/10.1038/nature08943"),
    "zimmerman1990": ("Zimmerman, K. &amp; Heatwole, H. (1990). Cutaneous photoreception: a new sensory mechanism for reptiles. Copeia 1990: 860&ndash;862.", ""),
    "fry2006": ("Fry, B.G. et al. (2006). Early evolution of the venom system in lizards and snakes. Nature 439: 584&ndash;588.", "https://doi.org/10.1038/nature04328"),
    "kazandjian2021": ("Kazandjian, T.D. et al. (2021). Convergent evolution of pain-inducing defensive venom components in spitting cobras. Science 371: 386&ndash;390.", "https://doi.org/10.1126/science.abb9303"),
    "glanville2025": ("Glanville, J. et al. (2025). Snake venom protection by a cocktail of varespladib and broadly neutralizing human antibodies. Cell 188.", ""),
    "boback2015": ("Boback, S.M. et al. (2015). Snake constriction rapidly induces circulatory arrest in rats. Journal of Experimental Biology 218: 2279&ndash;2288.", "https://doi.org/10.1242/jeb.121384"),
    "boback2012": ("Boback, S.M. et al. (2012). Snakes modulate constriction in response to prey's heartbeat. Biology Letters 8: 473&ndash;476.", "https://doi.org/10.1098/rsbl.2011.1105"),
    "secor1998": ("Secor, S.M. &amp; Diamond, J. (1998). A vertebrate model of extreme physiological regulation. Nature 395: 659&ndash;662.", "https://doi.org/10.1038/27131"),
    "riquelme2011": ("Riquelme, C.A. et al. (2011). Fatty acids identified in the Burmese python promote beneficial cardiac growth. Science 334: 528&ndash;531.", "https://doi.org/10.1126/science.1210558"),
    "hoso2007": ("Hoso, M., Asami, T. &amp; Hori, M. (2007). Right-handed snakes: convergent evolution of asymmetry for functional specialization. Biology Letters 3: 169&ndash;172.", "https://doi.org/10.1098/rsbl.2006.0600"),
    "catania2009": ("Catania, K.C. (2009). Tentacled snakes turn C-starts to their advantage and predict future prey behavior. PNAS 106: 11183&ndash;11187.", "https://doi.org/10.1073/pnas.0905183106"),
    "shine2003": ("Shine, R. (2003). Reproductive strategies in snakes. Proceedings of the Royal Society B 270: 995&ndash;1004.", "https://doi.org/10.1098/rspb.2002.2307"),
    "booth2012": ("Booth, W. et al. (2012). Facultative parthenogenesis discovered in wild vertebrates. Biology Letters 8: 983&ndash;985.", "https://doi.org/10.1098/rsbl.2012.0666"),
    "pfennig2001": ("Pfennig, D.W., Harcombe, W.R. &amp; Pfennig, K.S. (2001). Frequency-dependent Batesian mimicry. Nature 410: 323.", "https://doi.org/10.1038/35066628"),
    "gwr2026": ("Guinness World Records (4 February 2026). Indonesian python makes GWR history as the longest measured wild snake.", "https://www.guinnessworldrecords.com/news/2026/2/indonesian-python-makes-gwr-hissstory-as-the-longest-measured-wild-snake"),
    "fredriksson2005": ("Fredriksson, G.M. (2005). Predation on sun bears by reticulated python in East Kalimantan, Indonesian Borneo. Raffles Bulletin of Zoology 53: 165&ndash;168.", ""),
    "rivas2000": ("Rivas, J.A. (2000). The life history of the green anaconda (Eunectes murinus), with emphasis on its reproductive biology. PhD thesis, University of Tennessee.", ""),
    "nhm": ("Natural History Museum, London. What is the biggest snake in the world?", "https://www.nhm.ac.uk/discover/what-is-the-biggest-snake-in-the-world.html"),
    "hedges2008": ("Hedges, S.B. (2008). At the lower size limit in snakes: two new species of threadsnakes (Squamata: Leptotyphlopidae: Leptotyphlops) from the Lesser Antilles. Zootaxa 1841: 1&ndash;30.", ""),
    "whitaker2004": ("Whitaker, R. &amp; Captain, A. (2004). Snakes of India: The Field Guide. Draco Books.", ""),
    "crowe2019": ("Crowe-Riddell, J.M. et al. (2019). First records of sea snakes (Elapidae: Hydrophiinae) diving to the mesopelagic zone (&gt;200 m). Austral Ecology 44: 752&ndash;754.", "https://doi.org/10.1111/aec.12717"),
    "stlzoo": ("CBS News (2020). A 62-year-old python at the St. Louis Zoo laid 7 eggs (Saint Louis Zoo records).", "https://www.cbsnews.com/news/python-st-louis-zoo-laid-7-eggs-without-male"),
    "rivas2024": ("Rivas, J.A. et al. (2024). Description of the Northern Green Anaconda (Eunectes akayima sp. nov.): what is in a name? Diversity 16: 418.", "https://www.mdpi.com/1424-2818/16/7/418"),
    "cox2022": ("Cox, N. et al. (2022). A global reptile assessment highlights shared conservation needs of tetrapods. Nature 605: 285&ndash;290.", "https://doi.org/10.1038/s41586-022-04664-7"),
    "iucn": ("IUCN (2026). The IUCN Red List of Threatened Species.", "https://www.iucnredlist.org"),
    "lorch2016": ("Lorch, J.M. et al. (2016). Snake fungal disease: an emerging threat to wild snakes. Philosophical Transactions of the Royal Society B 371: 20150457.", "https://doi.org/10.1098/rstb.2015.0457"),
    "wiles2003": ("Wiles, G.J. et al. (2003). Impacts of the brown tree snake: patterns of decline and species persistence in Guam's avifauna. Conservation Biology 17: 1350&ndash;1360.", "https://doi.org/10.1046/j.1523-1739.2003.01526.x"),
    "dorcas2012": ("Dorcas, M.E. et al. (2012). Severe mammal declines coincide with proliferation of invasive Burmese pythons in Everglades National Park. PNAS 109: 2418&ndash;2422.", "https://doi.org/10.1073/pnas.1115226109"),
    "ffi": ("Fauna &amp; Flora. Antiguan racer: no longer the world's rarest snake.", "https://www.fauna-flora.org/antiguan-racer"),
    # v7.04 Habitat Explorer + Anatomy Explorer (about-snakes/habitat-explorer.*, about-snakes/anatomy.*)
    "roll2017": ("Roll, U. et al. (2017). The global distribution of tetrapods reveals a need for targeted reptile conservation. Nature Ecology &amp; Evolution 1: 1677&ndash;1682.", "https://doi.org/10.1038/s41559-017-0332-2"),
    "peterson1993": ("Peterson, C.R., Gibson, A.R. &amp; Dorcas, M.E. (1993). Snake thermal ecology: the causes and consequences of body-temperature variation. In: Seigel, R.A. &amp; Collins, J.T. (eds.) Snakes: Ecology and Behavior. McGraw-Hill.", ""),
    "marvi2014": ("Marvi, H. et al. (2014). Sidewinding with minimal slip: snake and robot ascent of sandy slopes. Science 346: 224&ndash;229.", "https://doi.org/10.1126/science.1255718"),
    "astley2007": ("Astley, H.C. &amp; Jayne, B.C. (2007). Effects of perch diameter and incline on the kinematics, performance and modes of arboreal locomotion of corn snakes (Elaphe guttata). Journal of Experimental Biology 210: 3862&ndash;3872.", "https://doi.org/10.1242/jeb.009050"),
    "gartner2010": ("Gartner, G.E.A. et al. (2010). Phylogeny, ecology, and heart position in snakes. Physiological and Biochemical Zoology 83: 43&ndash;54.", "https://doi.org/10.1086/648509"),
    "lillywhite2012": ("Lillywhite, H.B. et al. (2012). Gravity and the evolution of cardiopulmonary morphology in snakes. Comparative Biochemistry and Physiology A 161: 230&ndash;242.", "https://doi.org/10.1016/j.cbpa.2011.10.029"),
    "heatwole1999": ("Heatwole, H. (1999). Sea Snakes, 2nd edition. University of New South Wales Press.", ""),
    "lillywhite2019": ("Lillywhite, H.B. et al. (2019). Drinking by sea snakes from oceanic freshwater lenses at first rainfall ending seasonal drought. PLoS ONE 14: e0212099.", "https://doi.org/10.1371/journal.pone.0212099"),
    "savitzky1983": ("Savitzky, A.H. (1983). Coadapted character complexes among snakes: fossoriality, piscivory, and durophagy. American Zoologist 23: 397&ndash;409.", "https://doi.org/10.1093/icb/23.2.397"),
    "allen2013": ("Allen, W.L., Baddeley, R., Scott-Samuel, N.E. &amp; Cuthill, I.C. (2013). The evolution and function of pattern diversity in snakes. Behavioral Ecology 24: 1237&ndash;1250.", "https://doi.org/10.1093/beheco/art058"),
    "fathinia2015": ("Fathinia, B. et al. (2015). Avian deception using an elaborate caudal lure in Pseudocerastes urarachnoides (Serpentes: Viperidae). Amphibia-Reptilia 36: 223&ndash;231.", "https://doi.org/10.1163/15685381-00002997"),
    "wallach1998": ("Wallach, V. (1998). The lungs of snakes. In: Gans, C. &amp; Gaunt, A.S. (eds.) Biology of the Reptilia, Vol. 19 (Morphology G: Visceral Organs). Society for the Study of Amphibians and Reptiles.", ""),
    "cundall2000": ("Cundall, D. &amp; Greene, H.W. (2000). Feeding in snakes. In: Schwenk, K. (ed.) Feeding: Form, Function, and Evolution in Tetrapod Vertebrates. Academic Press, pp. 293&ndash;333.", "https://doi.org/10.1016/B978-012632590-4/50010-1"),
    "jayne1988": ("Jayne, B.C. (1988). Muscular mechanisms of snake locomotion: an electromyographic study of lateral undulation of the Florida banded water snake (Nerodia fasciata) and the yellow rat snake (Elaphe obsoleta). Journal of Morphology 197: 159&ndash;181.", "https://doi.org/10.1002/jmor.1051970204"),
    "lissmann1950": ("Lissmann, H.W. (1950). Rectilinear locomotion in a snake (Boa occidentalis). Journal of Experimental Biology 26: 368&ndash;379.", "https://doi.org/10.1242/jeb.26.4.368"),
    "newman2018": ("Newman, S.J. &amp; Jayne, B.C. (2018). Crawling without wiggling: muscular mechanisms and kinematics of rectilinear locomotion in boa constrictors. Journal of Experimental Biology 221: jeb166199.", "https://doi.org/10.1242/jeb.166199"),
    "jackson2003": ("Jackson, K. (2003). The evolution of venom-delivery systems in snakes. Zoological Journal of the Linnean Society 137: 337&ndash;354.", "https://doi.org/10.1046/j.1096-3642.2003.00052.x"),
    "vonk2008": ("Vonk, F.J. et al. (2008). Evolutionary origin and development of snake fangs. Nature 454: 630&ndash;633.", "https://doi.org/10.1038/nature07178"),
    "goris2011": ("Goris, R.C. (2011). Infrared organs of snakes: an integral part of vision. Journal of Herpetology 45: 2&ndash;14.", "https://doi.org/10.1670/10-238.1"),
    "christensen2012": ("Christensen, C.B. et al. (2012). Hearing with an atympanic ear: good vibration and poor sound-pressure detection in the royal python, Python regius. Journal of Experimental Biology 215: 331&ndash;342.", "https://doi.org/10.1242/jeb.062539"),
}

LIC_URL = {"CC BY": "https://creativecommons.org/licenses/by/4.0/", "CC BY-SA": "https://creativecommons.org/licenses/by-sa/4.0/",
           "CC0": "https://creativecommons.org/publicdomain/zero/1.0/"}


def load():
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    # v7.06 ux-fixes (#5): the same extinct + fossil list as the app and the About page (it used FOSSIL_AGE alone, so it said
    # 4,106 living species while the app's map and About SnakeList said 4,098)
    sys.path.insert(0, os.path.join(ROOT, "tools")); from build_about_stats import gone_ids
    fossils = gone_ids(app)
    cards = {}
    for attrs in re.findall(r'<div class="card" (data-id="[^"]+"[^>]*)>', app):
        d = {k: html.unescape(v) for k, v in re.findall(r'data-([a-z]+)="([^"]*)"', attrs)}
        cards[d["id"]] = d
    # species page for each id: the real page (not a short redirect), named <common>-<id> or just <id>
    pages = {}
    for f in glob.glob(os.path.join(ROOT, "species", "*.html")):
        b = os.path.basename(f)[:-5]
        with open(f, encoding="utf-8") as fh:
            head = fh.read(700)
        if 'http-equiv="refresh"' in head:
            continue
        pages[b] = 1
    photos = collections.defaultdict(list)
    for p in json.load(open(os.path.join(ROOT, "data", "photo-licences.json"), encoding="utf-8"))["photos"]:
        photos[p["species"]].append(p)
    return cards, fossils, pages, photos


LIC_LINKS = {"CC BY-SA 2.5": "https://creativecommons.org/licenses/by-sa/2.5/"}


def range_summary(d):
    """'Africa · 13 countries' or 'Mexico, United States' - from the species' own SnakeList record (countries it is listed for)."""
    cs = [c for c in d.get("countries", "").split("|") if c]
    co = [c for c in d.get("continents", "").split("|") if c]
    if not cs:
        return " · ".join(co)
    if len(cs) <= 3:
        return ", ".join(cs)
    return "%s · %d countries" % (", ".join(co), len(cs))


def explorers(cards, fossils, photos, page_of, sci, fig_data, macro, errors):
    """Build about-snakes/habitat-explorer.json and about-snakes/anatomy.json from tools/about-snakes/*.src.json."""
    credits = []
    mac = lambda t: re.sub(r"\[\[([a-z]+(?::[^\]]*)?)\]\]", macro, t)

    def deep(x):
        if isinstance(x, str): return mac(x)
        if isinstance(x, list): return [deep(v) for v in x]
        if isinstance(x, dict): return {k: deep(v) for k, v in x.items() if not k.startswith("_")}
        return x
    three_d = set()
    try:
        three_d = {e["id"] for e in json.load(open(os.path.join(ROOT, "data", "3d-inventory.json"), encoding="utf-8"))["species"]}
    except (OSError, ValueError, KeyError):
        pass

    def species(i):
        d = cards.get(i)
        if not d: errors.append("explorer: species not in SnakeList: " + i); return None
        pg = page_of(i)
        if not pg: errors.append("explorer: no species page for: " + i); return None
        p = fig_data(i)
        o = {"id": i, "name": d.get("name") or sci(i), "sci": sci(i), "fam": d.get("family", ""), "page": "../species/" + pg,
             "range": range_summary(d), "threeD": i in three_d}
        if p:
            lic = p.get("licenceLabel") or p.get("licence", "")
            base = re.sub(r"\s*[\d.]+$", "", lic)
            o["img"] = "../" + p["tile"]
            o["credit"] = {"by": p.get("creator") or p.get("author") or "unknown", "lic": lic, "licUrl": p.get("licenceUrl") or LIC_URL.get(base, ""),
                           "url": p.get("url", ""), "src": "iNaturalist" if "inaturalist" in p.get("url", "") else ("Wikimedia Commons" if "wikimedia" in p.get("url", "") else "source")}
        else:
            errors.append("explorer: no openly licensed photo for " + i)
        return o

    def fam_ok(f):
        if not os.path.exists(os.path.join(ROOT, "species", "family", f.lower() + ".html")):
            errors.append("explorer: no family page: " + f)
        return {"name": f, "href": "../species/family/" + f.lower()}

    # ---- habitats
    src = os.path.join(ROOT, "tools", "about-snakes", "habitat-explorer.src.json")
    if os.path.exists(src):
        H = json.load(open(src, encoding="utf-8"))
        out = {"habitats": [], "adaptations": [], "species": {}}
        where = collections.defaultdict(list)
        for h in H["habitats"]:
            for i, _ in h["species"]:
                if h["key"] not in where[i]: where[i].append(h["key"])
        for h in H["habitats"]:
            ph = H["photos"].get(h["key"])
            img = os.path.join(ROOT, "about-snakes", "habitats", h["key"] + ".jpg")
            if not ph or not os.path.exists(img) or not os.path.exists(img[:-4] + "-s.jpg"):
                errors.append("explorer: habitat photo missing: " + h["key"]); continue
            for i, _ in h["species"]:
                if i not in out["species"]:
                    s = species(i)
                    if s: s["habs"] = where[i]; out["species"][i] = s
            hh = deep({k: v for k, v in h.items() if k not in ("species", "families")})
            hh["families"] = [fam_ok(f) for f in h["families"]]
            hh["species"] = [[i, mac(t)] for i, t in h["species"] if i in out["species"]]
            hh["photo"] = {"src": "habitats/%s.jpg" % h["key"], "small": "habitats/%s-s.jpg" % h["key"], "file": ph[0], "by": ph[1], "lic": ph[2], "licUrl": ph[3],
                           "page": "https://commons.wikimedia.org/wiki/File:" + ph[0].replace(" ", "_"), "where": ph[4]}
            out["habitats"].append(hh)
            credits.append('Habitat photo (%s): %s &mdash; %s, %s, <a href="%s" rel="noopener">original</a>' % (
                html.escape(h["name"]), html.escape(ph[4]), html.escape(ph[1]), html.escape(ph[2]), html.escape(hh["photo"]["page"])))
        for a in H["adaptations"]:
            aa = deep(a)
            if a.get("photo"):
                s = out["species"].get(a["photo"]) or species(a["photo"])
                if s:
                    s.setdefault("habs", where.get(a["photo"], [])); out["species"][a["photo"]] = s
            out["adaptations"].append(aa)
        json.dump(out, open(os.path.join(ROOT, "about-snakes", "habitat-explorer.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    # ---- anatomy
    src = os.path.join(ROOT, "tools", "about-snakes", "anatomy.src.json")
    if os.path.exists(src):
        A = deep(json.load(open(src, encoding="utf-8")))
        # short citations for the info panel, keyed by source; the numbers match the page's Sources list
        A["sources"] = {}
        for k, n in re.findall(r'href="#src-([a-z0-9]+)" aria-label="source (\d+)"', json.dumps(A, ensure_ascii=False).replace("\\\"", "\"")):
            t = re.sub(r"<[^>]+>", "", SOURCES[k][0])
            A["sources"][k] = {"n": int(n), "t": html.unescape(t), "u": SOURCES[k][1]}
        json.dump(A, open(os.path.join(ROOT, "about-snakes", "anatomy.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return credits


def main():
    cards, fossils, pages, photos = load()
    src = open(SRC, encoding="utf-8").read()
    errors, used_photos, ref_order = [], [], []
    living = {i: d for i, d in cards.items() if i not in fossils}
    fam_n = collections.Counter(d.get("family", "") for d in living.values())

    def page_of(i):
        for b in pages:
            if b == i or b.endswith("-" + i):
                return b
        return None

    def sci(i):
        parts = i.split("-")
        return " ".join([parts[0].capitalize()] + parts[1:])

    def sp_link(i, with_sci=False):
        if i not in cards:
            errors.append("species not in SnakeList: " + i); return i
        pg = page_of(i)
        if not pg:
            errors.append("no species page for: " + i); return i
        name = html.escape(cards[i].get("name") or sci(i))
        a = '<a class="as-sp" href="../species/%s">%s</a>' % (pg, name)
        if with_sci and name != sci(i):
            a += ' <i class="as-sci">%s</i>' % sci(i)
        return a

    def fig_data(i):
        ok = [p for p in photos.get(i, []) if p.get("kind", "species") == "species" and p.get("shown", p.get("commercialOK"))]
        if not ok or not os.path.exists(os.path.join(ROOT, ok[0]["tile"])):
            return None
        used_photos.append((i, html.escape(cards.get(i, {}).get("name") or sci(i)), ok[0]))
        return ok[0]

    def fig(i, cls):
        # photo licence rule (tools/licence/policy.py): only a photo that is shown on SnakeList (iNaturalist: CC0 / CC BY)
        ok = [p for p in photos.get(i, []) if p.get("kind", "species") == "species" and p.get("shown", p.get("commercialOK"))]
        if not ok:
            # (the figure is left out rather than showing a photo SnakeList may not use; see docs/licence/PHOTO-AUDIT.md)
            print("build_about_snakes: no openly licensed photo for %s - its figure is left out" % i); return ""
        p = ok[0]
        if not os.path.exists(os.path.join(ROOT, p["tile"])):
            errors.append("photo file missing: " + p["tile"]); return ""
        pg = page_of(i)
        name = html.escape(cards.get(i, {}).get("name") or sci(i))
        lic = p.get("licenceLabel") or p.get("licence", "")
        base = re.sub(r"\s*[\d.]+$", "", lic)
        lic_url = p.get("licenceUrl") or LIC_URL.get(base)
        lic_html = '<a href="%s" rel="license noopener">%s</a>' % (lic_url, html.escape(lic)) if lic_url else html.escape(lic)
        src_name = "iNaturalist" if "inaturalist" in p.get("url", "") else ("Wikimedia Commons" if "wikimedia" in p.get("url", "") else "source")
        used_photos.append((i, name, p))
        alt = "%s (%s)" % (cards.get(i, {}).get("name") or sci(i), sci(i))
        return ('<figure class="as-ph %s"><img src="../%s" alt="%s" width="540" height="360" loading="lazy" decoding="async">'
                '<figcaption><a class="as-ph-name" href="../species/%s"><b>%s</b> <i>%s</i></a>'
                '<span class="as-cr">Photo: %s · <a href="%s" rel="noopener">%s</a> · %s · Cropped</span></figcaption></figure>') % (
            cls, p["tile"], html.escape(alt), pg, name, sci(i), html.escape(p.get("creator") or p.get("author") or "unknown"), html.escape(p.get("url", "")), src_name, lic_html)

    def ref(key):
        if key not in SOURCES:
            errors.append("unknown source: " + key); return ""
        if key not in ref_order:
            ref_order.append(key)
        n = ref_order.index(key) + 1
        return '<sup class="as-ref"><a href="#src-%s" aria-label="source %d">%d</a></sup>' % (key, n, n)

    def bars(rows, link):
        mx = max(v for _, v in rows)
        out = ['<ol class="as-bars">']
        for k, v in rows:
            lab = html.escape(k)
            if link:
                slug = re.sub(r"[^a-z0-9]+", "-", k.lower()).strip("-")
                if os.path.exists(os.path.join(ROOT, "species", "country", slug + ".html")):
                    lab = '<a href="../species/country/%s">%s</a>' % (slug, lab)
            out.append('<li><span class="as-bar-l">%s</span><span class="as-bar-t"><span class="as-bar" style="width:%.1f%%"></span></span><span class="as-bar-v">%s</span></li>'
                       % (lab, 100.0 * v / mx, "{:,}".format(v)))
        out.append("</ol>")
        return "".join(out)

    cc, co = collections.Counter(), collections.Counter()
    for d in living.values():
        for x in filter(None, d.get("countries", "").split("|")): cc[x] += 1
        for x in filter(None, d.get("continents", "").split("|")): co[x] += 1

    def macro(m):
        kind, _, arg = m.group(1).partition(":")
        if kind == "sp": return sp_link(arg)
        if kind == "spi": return sp_link(arg, True)
        if kind == "fig":
            i, _, cls = arg.partition("|"); return fig(i, cls)
        if kind == "fam":
            slug = arg.lower()
            if not os.path.exists(os.path.join(ROOT, "species", "family", slug + ".html")):
                errors.append("no family page: " + arg)
            return '<a class="as-fam" href="../species/family/%s">%s</a>' % (slug, arg)
        if kind == "n":
            if arg not in fam_n: errors.append("no species in family: " + arg)
            return "{:,}".format(fam_n.get(arg, 0))
        if kind == "total": return "{:,}".format(len(living))
        if kind == "ref": return ref(arg)
        if kind == "countries": return bars(cc.most_common(int(arg)), True)
        if kind == "continents": return bars(co.most_common(), False)
        if kind in ("refs", "credits", "asset"): return m.group(0)  # filled in last
        errors.append("unknown macro: " + m.group(0)); return ""

    out = re.sub(r"\[\[([a-z]+(?::[^\]]*)?)\]\]", macro, src)
    # v7.04: the Habitat Explorer and the Anatomy Explorer - their data is checked here like the page itself (species,
    # families, photos, sources) and written next to the page as JSON that their scripts load when the chapter comes near
    # the screen. Their sources join the page's numbered Sources list.
    extra_credits = explorers(cards, fossils, photos, page_of, sci, fig_data, macro, errors)

    def asset(m):  # a file next to the page, with a version taken from its contents (so a new version is never stale)
        f = os.path.join(ROOT, "about-snakes", m.group(1))
        if not os.path.exists(f): errors.append("missing asset: " + m.group(1)); return m.group(1)
        import hashlib
        return "%s?v=%s" % (m.group(1), hashlib.sha1(open(f, "rb").read()).hexdigest()[:10])
    out = re.sub(r"\[\[asset:([a-z0-9.-]+)\]\]", asset, out)
    refs = ['<ol class="as-src">']
    for k in ref_order:
        t, u = SOURCES[k]
        refs.append('<li id="src-%s">%s%s</li>' % (k, t, (' <a href="%s" rel="noopener">%s</a>' % (u, html.escape(u.replace("https://", "")))) if u else ""))
    refs.append("</ol>")
    seen, cred = set(), ['<ul class="as-credits">']
    for i, name, p in used_photos:
        if i in seen: continue
        seen.add(i)
        cred.append('<li><i>%s</i> (%s) &mdash; %s, %s, <a href="%s" rel="noopener">original</a></li>' % (
            sci(i), name, html.escape(p.get("author") or "unknown"), html.escape(p.get("licence", "")), html.escape(p.get("url", ""))))
    for c in extra_credits:
        cred.append("<li>%s</li>" % c)
    cred.append("</ul>")
    out = out.replace("[[refs]]", "".join(refs)).replace("[[credits]]", "".join(cred))
    if errors:
        sys.exit("build_about_snakes: " + "; ".join(sorted(set(errors))))
    # the Christmas decorations switch (tools/xmas_loader.js, the same as every other page of the site): during the event
    # the page gets the Christmas icon and the snowy SnakeList logo (christmas/xmas.js), like the app
    sys.path.insert(0, os.path.join(ROOT, "tools")); import xmas_live
    xl = open(os.path.join(ROOT, "tools", "xmas_loader.js"), encoding="utf-8").read().split("*/", 1)[1].strip()
    xl = xl.replace("__XMLIVE__", xmas_live.window_js(ROOT)).replace("__ROOT__", 'new URL("../",L.href).href').replace("__KIND__", '"xm-site"')
    out = out.replace("</head>", "<script>" + xl + "</script>\n</head>", 1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    # keep the consent script tools/add_adsense.py put into the page last time, so a rebuild changes nothing else
    try:
        old = open(OUT, encoding="utf-8").read()
        m = re.search(r'<script src="[./]*sl-consent\.js[^>]*></script>\n?', old)
        if m and "sl-consent.js" not in out:
            out = out.replace("</head>", m.group(0) + "</head>", 1)
    except OSError:
        pass
    open(OUT, "w", encoding="utf-8").write(out)
    print("about-snakes/index.html: %d sources, %d photos, %d living species" % (len(ref_order), len(seen), len(living)))


if __name__ == "__main__":
    main()
