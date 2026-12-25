"""D24-SEOPAGES (brief 07, 24 Dec 2026): dedicated category pages - species/category/<slug> and the hub species/category/.

Families, genera, countries, states/provinces, cities and the recently described snakes already have their own pages
(build_species.py hubs(), build_regions.py, recent_page()). What had no page of its own were the app's main checklist
categories. This builds one page for each category that SnakeList's own data can back with real, sourced content:

  venomous-snakes                      the app's Venomous filter (venom status, fang type: data/danger.json)
  non-venomous-snakes                  the app's Non-venomous filter
  medically-significant-venomous-snakes the Danger to humans category "Medically significant venom" (WHO 2017 lists, literature)
  poisonous-snakes                     the app's Poisonous filter (data/sci-status.json, primary literature for each species)
  constrictors                         the app's Constrictor filter (families and genera documented as constricting)
  egg-laying-snakes, live-bearing-snakes  the app's Reproduction filter (data/sci-status.json: species accounts, The Reptile Database)
  invasive-and-introduced-snakes       data/introduced-status.json (every area with its own source)
  extinct-and-fossil-snakes            the app's Extinct filter (fossil ages from the catalog / Paleobiology Database)

Nothing here is written by hand about a species: counts, lists, breakdowns and every per-species value come from the same
cards and data files as the app and the species pages, so a species added to the catalog lands on its category pages at
the next build. Category ideas the data cannot back properly (habitat types, which are only estimated from the range;
snake eaters, recorded only by genus without sources) get no page.

Run by build-site.py right after build_species.build(): build(build_species) writes the pages and returns their URLs
(all of them canonical and indexable) for sitemap-categories.xml.
"""
import html as H
import json
import os

SLUG_DIR = "category"
# (slug, short name for links, one-line description for the hub) - the order of the hub and of "Related categories"
CATS = [
    ("venomous-snakes", "Venomous snakes", "Snakes that make venom and deliver it by a bite, with their fang types and danger to people."),
    ("medically-significant-venomous-snakes", "Medically significant venom", "Snakes whose bites can cause serious envenoming that needs urgent hospital treatment."),
    ("non-venomous-snakes", "Non-venomous snakes", "Snakes without venom - which does not always mean completely harmless."),
    ("poisonous-snakes", "Poisonous snakes", "The few snakes documented as poisonous: toxins that harm an animal that eats or bites into them."),
    ("constrictors", "Constrictors", "Boas, pythons and other snakes whose family or genus is documented as constricting prey."),
    ("egg-laying-snakes", "Egg-laying snakes", "Snakes that lay eggs, from the reproduction recorded for each species."),
    ("live-bearing-snakes", "Live-bearing snakes", "Snakes that give birth to live young, from the reproduction recorded for each species."),
    ("invasive-and-introduced-snakes", "Invasive and introduced snakes", "Snakes that people brought outside their native range, area by area, with sources."),
    ("extinct-and-fossil-snakes", "Extinct and fossil snakes", "Fossil snake species by geological period, and snakes lost in historical times."),
]
CAT_NAME = {s: n for s, n, d in CATS}

# geological periods (International Chronostratigraphic Chart, ICS): (name, older bound in million years, younger bound)
PERIODS = [("Jurassic", 201.4, 145.0), ("Cretaceous", 145.0, 66.0), ("Paleogene", 66.0, 23.03), ("Neogene", 23.03, 2.58), ("Quaternary", 2.58, 0.0)]


def _sci_data():
    """data/sci-status.json (tools/sci_status.py): reproduction and poison status per species, with sources"""
    try:
        return json.load(open("data/sci-status.json", encoding="utf-8"))
    except (OSError, ValueError):
        return {"species": {}, "_sources": {}}


SCI = [_sci_data()]
def repro_of(cid): return ((SCI[0]["species"].get(cid) or {}).get("repro") or {}).get("value") or "unknown"
def poison_of(cid): return ((SCI[0]["species"].get(cid) or {}).get("poison") or {}).get("value") or "unknown"


def _intro_data():
    try:
        d = json.load(open("data/introduced-status.json", encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {k: v for k, v in d.items() if not k.startswith("_")}


def category_slugs_of(c, B=None):
    """the category pages a species belongs on (the same tests as the pages below), in CATS order"""
    import build_species as B
    out = []
    gone = c["extinct"] or c["fossil"]
    if gone:
        out.append("extinct-and-fossil-snakes")
    else:
        out.append("venomous-snakes" if c["venom"] else "non-venomous-snakes")
        if B.dg_cat(c) == "medical": out.append("medically-significant-venomous-snakes")
        if B.constriction_of(c) == "yes": out.append("constrictors")
        if poison_of(c["id"]) == "poisonous": out.append("poisonous-snakes")
        r = repro_of(c["id"])
        if r in ("eggs", "both"): out.append("egg-laying-snakes")
        if r in ("live", "both"): out.append("live-bearing-snakes")
    if c["id"] in INTRO_IDS[0]: out.append("invasive-and-introduced-snakes")
    order = [s for s, n, d in CATS]
    return sorted(out, key=order.index)


INTRO_IDS = [set(_intro_data())]


def species_links_html(c, rel=""):
    """D24-SEOPAGES: the short "Categories" line under a species page's key-fact tags (build_species.checklist_facts) -
    plain crawlable links to the category pages this species is listed on. rel: from the species page to species/."""
    sl = category_slugs_of(c)
    if not sl: return ""
    return ('<p class="sp-cats" style="margin:8px 0 0;font-size:13.5px">Categories: %s &middot; <a href="%s%s/">all categories</a></p>' % (
        " &middot; ".join('<a href="%s%s/%s">%s</a>' % (rel, SLUG_DIR, s, H.escape(CAT_NAME[s])) for s in sl), rel, SLUG_DIR))


def build(B):
    """write species/category/*.html and return their canonical URLs"""
    esc = lambda t: H.escape(str(t), quote=True)
    cards = list(B.BY_ID.values())
    by_id = B.BY_ID
    out_dir = os.path.join(B.OUT, SLUG_DIR)
    os.makedirs(out_dir, exist_ok=True)
    DG = json.load(open("data/danger.json", encoding="utf-8"))
    DSRC, DSP, DRULES = DG["_sources"], DG["species"], DG["_rules"]
    INTRO = _intro_data()
    INTRO_IDS[0] = set(INTRO)
    living = [c for c in cards if not (c["extinct"] or c["fossil"])]
    fam_pages = {f for f in os.listdir(os.path.join(B.OUT, "family"))}
    gen_pages = {f for f in os.listdir(os.path.join(B.OUT, "genus"))}
    cty_pages = {f for f in os.listdir(os.path.join(B.OUT, "country"))}

    def fmt(k): return "{:,}".format(k)
    def plural(k, one, many=None): return "%s %s" % (fmt(k), one if k == 1 else (many or one + "s"))
    def nm(x): return x["sci"] if x["is_sci"] else x["name"]
    def key(c): return ((1 if c["is_sci"] else 0), nm(c).lower(), c["sci"].lower())
    def sp_link(x):
        return '<a href="../%s">%s</a>' % (B.page_name(x), ("<i>%s</i>" % esc(x["sci"])) if x["is_sci"] else esc(x["name"]))
    def fam_link(f):
        return ('<a href="../family/%s">%s</a>' % (B.slugify(f), esc(f))) if B.slugify(f) + ".html" in fam_pages else esc(f)
    def gen_link(g):
        return ('<a href="../genus/%s"><i>%s</i></a>' % (B.slugify(g), esc(g))) if B.slugify(g) + ".html" in gen_pages else "<i>%s</i>" % esc(g)
    def cty_link(n):
        return ('<a href="../country/%s">%s</a>' % (B.slugify(n), esc(n))) if B.slugify(n) + ".html" in cty_pages else esc(n)
    def has_photo(x):
        p = x["photo"]; return bool(p and len(p) >= 5 and "Illustration" not in p[2])
    def count_by(L, f):
        d = {}
        for x in L:
            for k in f(x): d[k] = d.get(k, 0) + 1
        return sorted(d.items(), key=lambda t: (-t[1], t[0]))

    def card(x, extra_badge=""):
        p = x["photo"]
        alt = "Photo of %s" % (nm(x) if x["is_sci"] else "%s (%s)" % (x["name"], x["sci"]))
        img = ('<img src="../../species-photos/t/%d-%d.webp" alt="%s" width="540" height="360" loading="lazy" decoding="async">' % (p[0], p[1], esc(alt))
               if has_photo(x) else '<span class="cy-noimg">%s</span>' % ("Known from fossils" if x["fossil"] else "No photo yet"))
        if x["fossil"]: badges = '<span class="cy-b x">Fossil</span>'
        elif x["extinct"]: badges = '<span class="cy-b x">Extinct</span>'
        else:
            vl = B.venom_label(x)
            badges = '<span class="cy-b %s">%s</span>' % ("nv" if vl == "Non-venomous" else "v", vl)
        badges += extra_badge
        title_html = ('<strong class="cy-name"><i>%s</i></strong>' % esc(nm(x))) if x["is_sci"] else (
            '<strong class="cy-name">%s</strong><i class="cy-sci">%s</i>' % (esc(x["name"]), esc(x["sci"])))
        return ('<li class="cy-card" data-n="%s" data-s="%s" data-f="%s" data-v="%d" data-h="%s"><a href="../%s">'
                '<span class="cy-img">%s</span><span class="cy-body">%s<span class="cy-meta">%s%s</span></span></a></li>') % (
            esc(("~" + nm(x)) if x["is_sci"] else nm(x).lower()), esc(x["sci"].lower()), esc(x["family"] or ""), 1 if x["venom"] else 0,
            B.danger_of(x), B.page_name(x), img, title_html, badges, ('<span class="cy-fam">%s</span>' % esc(x["family"])) if x["family"] else "")

    def examples(L, k=8):
        """the most-recorded species of the category that have a real photo: real examples at the top of the page"""
        ex = sorted([x for x in L if has_photo(x)], key=lambda x: (-int(bool(x["popular"])), -x["spots"], nm(x).lower()))[:k]
        if len(ex) < 4: return ""
        return ('<section class="cy-sec" aria-labelledby="cg-ex-h"><h2 id="cg-ex-h">Examples</h2><p class="cy-note">Well-known and often recorded '
                'species from this category (by iNaturalist records in SnakeList); every species is in the full list below.</p>'
                '<ul class="cy-grid cy-grid-intro">%s</ul></section>') % "".join(card(x) for x in ex)

    def sec(hid, h2, body, note=""):
        return '<section class="cy-sec" aria-labelledby="%s"><h2 id="%s">%s</h2>%s%s</section>' % (hid, hid, h2, ('<p class="cy-note">%s</p>' % note) if note else "", body)

    def fam_breakdown(L, n_gen=True):
        fams = count_by(L, lambda x: [x["family"]] if x["family"] else ["(family not recorded)"])
        gens = {}
        for x in L:
            if x["genus"]: gens.setdefault(x["family"], {}).setdefault(x["genus"], 0); gens[x["family"]][x["genus"]] += 1
        rows = []
        for f, k in fams:
            top = sorted(gens.get(f, {}).items(), key=lambda t: (-t[1], t[0]))
            gtxt = (" &ndash; largest genera: " + ", ".join("%s %d" % (gen_link(g), kk) for g, kk in top[:4])) if n_gen and len(top) > 1 else (
                (" &ndash; genus %s" % gen_link(top[0][0])) if n_gen and top else "")
            rows.append("<li><b>%s</b> %s%s</li>" % (fam_link(f) if not f.startswith("(") else f, fmt(k), gtxt))
        return '<ul class="cy-facts">%s</ul>' % "".join(rows)

    def country_breakdown(L, k=15):
        cc = count_by(L, lambda x: x["countries"])
        if not cc: return ""
        return '<ol class="cy-facts">%s</ol>' % "".join("<li>%s <b>%s</b></li>" % (cty_link(n), fmt(v)) for n, v in cc[:k])

    def danger_breakdown(L):
        dk = {k: sum(1 for x in L if B.danger_of(x) == k) for k in ("medical", "injury", "low", "unknown")}
        rows = [(k, v) for k, v in dk.items() if v]
        if len(rows) < 2 and not dk["medical"]: return ""
        lab = B.DG_LABEL
        short = DG["_categories"]
        return '<ul class="cy-facts">%s</ul>' % "".join(
            "<li><b>%s</b> %s &ndash; %s</li>" % (fmt(v), esc(lab[k].lower()) if k != "medical" else
                                                ('<a href="medically-significant-venomous-snakes">medically significant venom</a>'),
                                                esc(short[k]["short"])) for k, v in rows)

    def sources_html(keys, extra=()):
        items = []
        for k in keys:
            s = DSRC.get(k)
            if not s: continue
            t = esc(s["title"]) + (" &ndash; %s" % esc(s["publisher"]) if s.get("publisher") and s["publisher"] not in s["title"] else "") + (
                " (%s)" % s["year"] if s.get("year") and str(s["year"]) not in s["title"] else "")
            items.append(('<li><a href="%s" rel="noopener">%s</a></li>' % (esc(s["url"]), t)) if s.get("url") else "<li>%s</li>" % t)
        items += ["<li>%s</li>" % x for x in extra]
        items.append('<li><a href="../../about-snakelist.html#how">How SnakeList is made: all its data sources</a></li>')
        return sec("cy-src-h", "Sources", '<ul class="cy-facts">%s</ul>' % "".join(items),
                   "The list and every count on this page come from SnakeList&rsquo;s checklist and the data behind each species page, rebuilt "
                   "with the site, so a species added to the catalog appears here on the next update.")

    def related(here):
        links = ['<li><a href="%s">%s</a></li>' % (s, esc(n)) for s, n, d in CATS if s != here]
        links += ['<li><a href="./">All snake categories</a></li>', '<li><a href="../#by-family">Snake families</a></li>',
                  '<li><a href="../#by-country">Snakes by country</a></li>', '<li><a href="../recently-described">Recently described snakes</a></li>',
                  '<li><a href="../../about-snakes/">All About Snakes</a> (guide)</li>']
        return sec("cg-rel-h", "Related pages", '<ul class="cy-facts cg-rel">%s</ul>' % "".join(links))

    def stats_html(rows):
        return '<ul class="cy-stats" aria-label="At a glance">%s</ul>' % "".join(
            ('<li><b>%s</b><span>%s</span></li>' % (v, k)) if not isinstance(v, tuple) else
            ('<li><button type="button" class="cy-dbtn" data-fv="%s" aria-pressed="false" aria-description="Tap to show only these"><b>%s</b><span>%s</span></button></li>' % (v[1], v[0], k))
            for v, k in rows)

    def controls(name, L):
        n = len(L); nv = sum(1 for x in L if x["venom"])
        dk = {k: sum(1 for x in L if B.danger_of(x) == k) for k in ("medical", "injury", "low", "unknown")}
        opts = [(v, lab, k) for v, lab, k in (("1", "Venomous", nv), ("0", "Non-venomous", n - nv), ("medical", "Medically significant venom", dk["medical"]),
                ("injury", "Can cause injury", dk["injury"]), ("low", "Generally low risk", dk["low"]), ("unknown", "Insufficient information", dk["unknown"])) if 0 < k < n]
        fams = count_by(L, lambda x: [x["family"]] if x["family"] else [])
        return ('<div class="cy-tools" role="search">'
                '<label class="cy-q"><span class="cy-sr">Search %s</span><input id="cy-q" type="search" placeholder="Search %s..." autocomplete="off"></label>%s%s'
                '<label><span class="cy-lab">Sort</span><select id="cy-s"><option value="n">Common name A-Z</option><option value="nr">Common name Z-A</option>'
                '<option value="s">Scientific name A-Z</option><option value="f">Family</option></select></label>'
                '<button type="button" id="cy-xfp" class="cy-reset cy-xfp" hidden></button><button type="button" id="cy-reset" class="cy-reset" hidden>Reset</button></div>') % (
            esc(name.lower()), esc(name.lower()),
            ('<label><span class="cy-lab">Venom &amp; danger to humans</span><select id="cy-v"><option value="">All species</option>%s</select></label>' % "".join(
                '<option value="%s">%s (%s)</option>' % (v, lab, fmt(k)) for v, lab, k in opts)) if opts else "",
            ('<label><span class="cy-lab">Family</span><select id="cy-f"><option value="">All families</option>%s</select></label>' % "".join(
                '<option value="%s">%s (%d)</option>' % (esc(f), esc(f), k) for f, k in sorted(fams))) if len(fams) > 1 else "")

    def grid(name, L):
        L = sorted(L, key=key)
        return ('<p class="cy-count" id="cy-count" aria-live="polite">Showing %s</p><ul class="cy-grid" id="cy-grid">%s</ul>'
                '<p class="cy-empty" id="cy-empty" hidden>No %s match. <button type="button" class="cy-link" id="cy-clear">Clear the search and filters</button></p>'
                '<p class="cy-more-wrap"><button type="button" class="cy-more" id="cy-more" hidden>Show more</button></p>') % (
            plural(len(L), "species", "species"), "".join(card(x) for x in L), esc(name.lower()))

    urls = []

    def write(slug, h1, title, lead, about, stats, body_list, sections, L, cta=None, list_ctrl=True, total=None):
        url = B.SITE + "species/%s/%s" % (SLUG_DIR, slug) if slug else B.SITE + "species/%s/" % SLUG_DIR
        assert len(title) <= 70, title
        crumbs = [("Categories", B.SITE + "species/%s/" % SLUG_DIR, "./")] if slug else []
        ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": h1, "url": url, "description": lead,
               "isPartOf": {"@type": "WebSite", "name": "SnakeList", "url": B.SITE}}]
        if L:
            ld[0]["mainEntity"] = {"@type": "ItemList", "numberOfItems": len(L), "itemListElement": [
                {"@type": "ListItem", "position": i + 1, "url": B.SITE + "species/" + B.page_name(x), "name": nm(x)} for i, x in enumerate(sorted(L, key=key)[:100])]}
        ld.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "SnakeList", "item": B.SITE},
            {"@type": "ListItem", "position": 2, "name": "Species", "item": B.SITE + "species/"}] + [
            {"@type": "ListItem", "position": 3 + i, "name": c0[0], "item": c0[1]} for i, c0 in enumerate(crumbs)] + [
            {"@type": "ListItem", "position": 3 + len(crumbs), "name": h1, "item": url}]})
        first = next((x for x in sorted(L or [], key=lambda x: (-int(bool(x["popular"])), -x["spots"])) if has_photo(x)), None)
        img = B.SITE + "species-photos/t/%d-%d.webp" % (first["photo"][0], first["photo"][1]) if first else B.SITE + "snakelist-logo.png"
        cta = cta or ("../../", "Open SnakeList")
        html = B.COUNTRY.format(
            hero="", about=about, title=esc(title), desc=esc(lead), url=url, img=img,
            ld=json.dumps(ld, ensure_ascii=False).replace("</", "<\\/"), name=esc(h1), lead=esc(lead), stats=stats, h1=esc(h1),
            crumbs="".join('<li><a href="%s">%s</a></li>' % (c0[2], esc(c0[0])) for c0 in crumbs), jump="",
            cta_href=esc(cta[0]), cta_label=esc(cta[1]), controls=controls(h1, L) if (L and list_ctrl and len(L) > 6) else "", fgroups="",
            count="", grid=body_list, intro="", overview="".join(sections), author=B.AUTHOR,
            big=" cy-big" if (L and len(L) > 6) else "", total=total if total is not None else len(L or []),
            site_head=B.site_header("../../", "species"),
            site_foot=B.site_footer("../../", "Every photo belongs to its photographer and is used under the Creative Commons licence they chose, credited with it."),
            robots="index,follow,max-image-preview:large")
        html = html.replace('<body class="cy-page">', '<body class="cy-page cg-page">', 1)
        fn = os.path.join(out_dir, (slug or "index") + ".html")
        open(fn, "w", encoding="utf-8").write(html)
        urls.append(url)

    def about_html(paras, label="About this category"):
        return '<section class="cy-about" aria-label="%s">%s</section>' % (esc(label), "".join("<p>%s</p>" % p for p in paras))

    def n_gen(L): return len({x["genus"] for x in L if x["genus"]})
    def n_fam(L): return len({x["family"] for x in L if x["family"]})
    def n_cty(L): return len({k for x in L for k in x["countries"]})

    # ---- venomous ----------------------------------------------------------------------------------------------------
    V = [c for c in living if c["venom"]]
    vfull = [c for c in V if B.venom_label(c) == "Venomous"]; vmild = [c for c in V if B.venom_label(c) == "Mildly venomous"]
    dent_of = lambda c: (DSP.get(c["id"]) or {}).get("dent") or "not recorded"
    FANGS = [("Fixed front fangs (proteroglyphous)", lambda d: d.startswith("proteroglyphous")),
             ("Hinged front fangs that fold back (solenoglyphous)", lambda d: d == "solenoglyphous"),
             ("Hinged front fangs used with a sideways stab (solenoglyphous, side-stabbing)", lambda d: d.startswith("solenoglyphous (side")),
             ("Grooved or enlarged rear fangs (opisthoglyphous, rear-fanged)", lambda d: d.startswith("opisthoglyphous") or d == "rear-fanged")]
    frows, done = [], set()
    for lab, t in FANGS:
        Lf = [c for c in V if t(dent_of(c))]
        done |= {c["id"] for c in Lf}
        if not Lf: continue
        top = count_by(Lf, lambda x: [x["family"]] if x["family"] else [])[:3]
        frows.append("<li><b>%s</b> %s &ndash; mostly %s</li>" % (esc(lab), fmt(len(Lf)), ", ".join("%s (%s)" % (fam_link(f), fmt(k)) for f, k in top)))
    rest = len(V) - len(done)
    if rest: frows.append("<li><b>Fang type not recorded separately</b> %s</li>" % fmt(rest))
    dkV = sum(1 for c in V if B.danger_of(c) == "medical")
    write("venomous-snakes", "Venomous snakes",
          "Venomous snakes: %s living species with photos | SnakeList" % fmt(len(V)),
          "SnakeList lists %s living snake species as venomous: %s venomous and %s mildly venomous (rear-fanged, not known to be medically significant), "
          "in %s and %s, recorded in %s countries and territories." % (fmt(len(V)), fmt(len(vfull)), fmt(len(vmild)), plural(n_fam(V), "family", "families"),
                                                                     plural(n_gen(V), "genus", "genera"), fmt(n_cty(V))),
          about_html([
              "<b>Venomous</b> means the snake makes venom and delivers it with a bite. It is not the same as <b>poisonous</b> (harmful when eaten or bitten into: see "
              "<a href=\"poisonous-snakes\">Poisonous snakes</a>), "
              "and it is not the same as <b>dangerous to people</b>: %s of these %s species have medically significant venom, while many others are small or "
              "rear-fanged and have no serious bites in SnakeList&rsquo;s sources. That is why each species page shows its venom status and its danger to "
              "humans separately." % (fmt(dkV), fmt(len(V))),
              "SnakeList takes a species&rsquo; venom status from its genus and family (after Weinstein et al. 2011 and The Reptile Database) and its danger "
              "to people from the World Health Organization&rsquo;s 2017 lists and published case reports, as cited on each species page. "
              "No wild snake is safe to handle. Read more in <a href=\"../../about-snakes/#venom\">All About Snakes: snake venom</a>."]),
          stats_html([(fmt(len(V)), "living species"), (fmt(len(vfull)), "venomous"), (fmt(len(vmild)), "mildly venomous"),
                      ((fmt(dkV), "medical"), "medically significant"), (fmt(n_fam(V)), "families"), (fmt(n_gen(V)), "genera")]),
          grid("Venomous snakes", V),
          [examples(V),
           sec("cg-fang-h", "Fang types", '<ul class="cy-facts">%s</ul>' % "".join(frows),
               "How the venom is delivered, from each species&rsquo; dentition record (after Vitt &amp; Caldwell 2014)."),
           sec("cg-dg-h", "Danger to humans", danger_breakdown(V), "The same categories as the Danger to humans section of each species page."),
           sec("cg-fam-h", "By family", fam_breakdown(V)),
           sec("cg-cty-h", "Countries with the most venomous species", country_breakdown(V),
               "Species recorded anywhere in the country or territory in SnakeList&rsquo;s checklist (a species counts in every place it is recorded)."),
           related("venomous-snakes"), sources_html(["venom-status", "weinstein2011", "vitt2014", "who2017"])],
          V, cta=("../../?f=chip-venom", "Venomous snakes in SnakeList"))

    # ---- medically significant ---------------------------------------------------------------------------------------
    M = [c for c in living if B.danger_of(c) == "medical"]
    who1 = sorted([c for c in M if ((DSP.get(c["id"]) or {}).get("who") or {}).get("cat") == 1], key=key)
    who2 = [c for c in M if ((DSP.get(c["id"]) or {}).get("who") or {}).get("cat") == 2]
    rules = count_by(M, lambda x: [(DSP.get(x["id"]) or {}).get("rule") or "?"])
    RULE_LAB = {"who-species": "Named on WHO&rsquo;s 2017 lists", "who-genus": "Genus listed by WHO for a country where it lives",
                "hand-documented-medical": "Serious envenoming documented in the literature", "hand": "Assessed by hand from the cited sources"}
    w1 = "".join("<li>%s <small>(%s)</small></li>" % (sp_link(c), esc(", ".join(((DSP.get(c["id"]) or {}).get("who") or {}).get("cat1") or
                                                                                ((DSP.get(c["id"]) or {}).get("who") or {}).get("areas") or [])))
                 for c in who1)
    write("medically-significant-venomous-snakes", "Snakes with medically significant venom",
          "Snakes with medically significant venom: %s species | SnakeList" % fmt(len(M)),
          "%s living snake species in SnakeList have medically significant venom: their bites can cause serious envenoming that needs urgent hospital "
          "treatment. %s of them are named on the World Health Organization's 2017 lists (%s in Category 1, the highest medical importance)." % (
              fmt(len(M)), fmt(len(who1) + len(who2)), fmt(len(who1))),
          about_html([
              "This is the first of SnakeList&rsquo;s four Danger to humans categories (medically significant venom, can cause injury, generally low risk, "
              "insufficient information). A species is placed here when WHO&rsquo;s 2017 lists of medically important venomous snakes name it or its genus "
              "for a country where it lives, or when serious envenoming by it is documented in the literature; each species page says which, with sources.",
              "Being on this list is about what a bite can do, not about how often bites happen or how a snake behaves. In case of a bite, follow "
              "<a href=\"https://www.who.int/teams/control-of-neglected-tropical-diseases/snakebite-envenoming/treatment\" rel=\"noopener\">WHO&rsquo;s first-aid "
              "guidance</a> and get to hospital care. Read more in <a href=\"../../about-snakes/#venom\">All About Snakes: snake venom</a>."]),
          stats_html([(fmt(len(M)), "living species"), (fmt(len(who1)), "WHO Category 1"), (fmt(len(who2)), "WHO Category 2"),
                      (fmt(n_fam(M)), "families"), (fmt(n_gen(M)), "genera"), (fmt(n_cty(M)), "countries")]),
          grid("Snakes with medically significant venom", M),
          [examples(M),
           sec("cg-why-h", "Why each species is here", '<ul class="cy-facts">%s</ul>' % "".join(
               "<li><b>%s</b> %s</li>" % (RULE_LAB.get(r, esc(DRULES.get(r, r))), fmt(k)) for r, k in rules),
               "The rule behind each species&rsquo; category, as its species page explains."),
           sec("cg-who1-h", "WHO Category 1 species", '<ul class="rg-cols">%s</ul>' % w1,
               "Snakes WHO (2017) lists as of the highest medical importance: common or widespread, causing many bites and serious illness or death. In brackets: "
               "where WHO lists them in Category 1.") if who1 else "",
           sec("cg-fam-h", "By family", fam_breakdown(M)),
           sec("cg-cty-h", "Countries with the most species", country_breakdown(M),
               "Species recorded anywhere in the country or territory in SnakeList&rsquo;s checklist."),
           related("medically-significant-venomous-snakes"), sources_html(["who2017", "who-firstaid", "who-qa"])],
          M, cta=("../../?f=chip-dg-medical", "These snakes in SnakeList"))

    # ---- non-venomous ------------------------------------------------------------------------------------------------
    N = [c for c in living if not c["venom"]]
    ncons = sum(1 for c in N if B.constriction_of(c) == "yes")
    ninj = sum(1 for c in N if B.danger_of(c) == "injury"); nunk = sum(1 for c in N if B.danger_of(c) == "unknown")
    ninj_c = sum(1 for c in N if B.danger_of(c) == "injury" and B.constriction_of(c) == "yes")
    BLIND = ("Typhlopidae", "Leptotyphlopidae", "Anomalepididae", "Gerrhopilidae", "Xenotyphlopidae")
    nblind = sum(1 for c in N if c["family"] in BLIND)
    topf = count_by(N, lambda x: [x["family"]] if x["family"] else [])[:4]
    write("non-venomous-snakes", "Non-venomous snakes",
          "Non-venomous snakes: %s living species with photos | SnakeList" % fmt(len(N)),
          "SnakeList lists %s living snake species as non-venomous, in %s and %s, recorded in %s countries and territories. "
          "The largest groups are %s." % (fmt(len(N)), plural(n_fam(N), "family", "families"), plural(n_gen(N), "genus", "genera"), fmt(n_cty(N)),
                                          ", ".join("%s (%s)" % (f, fmt(k)) for f, k in topf)),
          about_html([
              "<b>Non-venomous</b> means SnakeList&rsquo;s sources give the species no venom: its genus and family are not venomous (after Weinstein et al. 2011 "
              "and The Reptile Database). It does not mean completely harmless. Any snake can bite, %s of these species are rated as able to cause injury "
              "(%s of them constrictors, by their size and strength), and for %s there is not enough clinical information to say." % (fmt(ninj), fmt(ninj_c), fmt(nunk)),
              "%s of them are blind snakes and thread snakes (%s). %s of them belong to families or genera documented as constrictors (<a href=\"constrictors\">see Constrictors</a>). "
              "Read more in <a href=\"../../about-snakes/#constriction\">All About Snakes: nonvenomous snakes and constriction</a>." % (
                  fmt(nblind), ", ".join(fam_link(f) for f in BLIND if any(c["family"] == f for c in N)), fmt(ncons))]),
          stats_html([(fmt(len(N)), "living species"), (fmt(n_fam(N)), "families"), (fmt(n_gen(N)), "genera"),
                      ((fmt(ninj), "injury"), "can cause injury"), (fmt(ncons), "constrictors")]),
          grid("Non-venomous snakes", N),
          [examples(N),
           sec("cg-dg-h", "Danger to humans", danger_breakdown(N), "Not venomous does not always mean harmless: the same categories as each species page."),
           sec("cg-fam-h", "By family", fam_breakdown(N)),
           sec("cg-cty-h", "Countries with the most non-venomous species", country_breakdown(N),
               "Species recorded anywhere in the country or territory in SnakeList&rsquo;s checklist."),
           related("non-venomous-snakes"), sources_html(["venom-status", "weinstein2011", "usgs-constrictors"])],
          N, cta=("../../?f=chip-nonvenom", "Non-venomous snakes in SnakeList"))

    # ---- constrictors ------------------------------------------------------------------------------------------------
    C = [c for c in living if B.constriction_of(c) == "yes"]
    cdat = B.app_json("constrictor-data")["constrictor"]
    cunk = sum(1 for c in living if B.constriction_of(c) == "unknown")
    cinj = sum(1 for c in C if B.danger_of(c) == "injury"); cven = sum(1 for c in C if c["venom"])
    write("constrictors", "Constrictor snakes",
          "Constrictor snakes: %s species, boas, pythons & more | SnakeList" % fmt(len(C)),
          "%s living snake species in SnakeList belong to families or genera documented as constrictors, in %s and %s: %s." % (
              fmt(len(C)), plural(n_fam(C), "family", "families"), plural(n_gen(C), "genus", "genera"),
              ", ".join("%s (%s)" % (f, fmt(k)) for f, k in count_by(C, lambda x: [x["family"]] if x["family"] else [])[:5])),
          about_html([
              "A constrictor coils around its prey and squeezes it. SnakeList records constriction for whole families (%s) and for some genera of other "
              "families (%s), as its Constrictor filter does. For %s other living species constriction is not documented in SnakeList either way, so they "
              "are not listed here &ndash; that does not mean they never constrict." % (
                  ", ".join(fam_link(f) for f in cdat["families"] if any(c["family"] == f for c in C)),
                  ", ".join(gen_link(g) for g in cdat["genera"] if any(c["genus"] == g for c in C)), fmt(cunk)),
              "Most constrictors are not venomous%s. %s of them are big enough to be rated as able to cause injury to people (the U.S. Geological Survey "
              "explains the real risk from large constrictors such as Burmese pythons). Read more in "
              "<a href=\"../../about-snakes/#constriction\">All About Snakes: nonvenomous snakes and constriction</a>." % (
                  (" (%s are mildly venomous)" % fmt(cven)) if cven else "", fmt(cinj))]),
          stats_html([(fmt(len(C)), "living species"), (fmt(n_fam(C)), "families"), (fmt(n_gen(C)), "genera"),
                      ((fmt(cinj), "injury"), "can cause injury"), (fmt(n_cty(C)), "countries")]),
          grid("Constrictor snakes", C),
          [examples(C),
           sec("cg-dg-h", "Danger to humans", danger_breakdown(C)),
           sec("cg-fam-h", "By family", fam_breakdown(C)),
           sec("cg-cty-h", "Countries with the most constrictors", country_breakdown(C),
               "Species recorded anywhere in the country or territory in SnakeList&rsquo;s checklist."),
           related("constrictors"), sources_html(["usgs-constrictors", "harm-data"], [
               "SnakeList checklist: families and genera documented as constrictors or non-constrictors (the app&rsquo;s Constrictor filter)"])],
          C, cta=("../../?f=chip-constrictor", "Constrictors in SnakeList"))

    # ---- invasive and introduced -------------------------------------------------------------------------------------
    I = sorted([by_id[k] for k in INTRO if k in by_id], key=key)
    ninv = sum(1 for k in INTRO if k in by_id and any(e.get("invasive") == "yes" for e in INTRO[k]))
    EST = {"established": "established", "non-established": "not established", "uncertain": "establishment uncertain"}
    EVI = {"strong": "strong evidence", "moderate": "moderate evidence", "limited": "limited evidence"}
    blocks = []
    for x in I:
        rows = []
        for e in INTRO[x["id"]]:
            s = e.get("src") or {}
            st = "Invasive" if e.get("invasive") == "yes" else "Introduced"
            src = ""
            if s:
                stxt = esc(s.get("title", "Source")) + (" &ndash; %s" % esc(s["publisher"]) if s.get("publisher") else "") + (" (%s)" % s["year"] if s.get("year") else "")
                src = ' <small>Source: %s</small>' % (('<a href="%s" rel="noopener">%s</a>' % (esc(s["url"]), stxt)) if s.get("url") else stxt)
            rows.append('<li><b>%s</b> &ndash; %s <small>(%s; %s)</small>. %s%s</li>' % (
                esc(e.get("place") or e.get("area") or ""), st.lower(), EST.get(e.get("establishment"), esc(e.get("establishment") or "")),
                EVI.get(e.get("evidence"), esc(e.get("evidence") or "")), esc(e.get("text") or ""), src))
        blocks.append('<li class="cg-intro">%s<ul class="cy-facts">%s</ul></li>' % (
            '<h3 style="margin:14px 0 4px;font:700 17px Georgia,serif">%s%s</h3>' % (sp_link(x), (" <small><i>%s</i></small>" % esc(x["sci"])) if not x["is_sci"] else ""),
            "".join(rows)))
    write("invasive-and-introduced-snakes", "Invasive and introduced snakes",
          "Invasive and introduced snakes: %s species, with sources | SnakeList" % fmt(len(I)),
          "SnakeList documents %s snake species that people brought outside their native range and that now live there; %s of them are documented as "
          "invasive in at least one area (harming native wildlife or officially listed as invasive there)." % (fmt(len(I)), fmt(ninv)),
          about_html([
              "<b>Introduced</b> means people brought the snake to a place outside its native range. <b>Invasive</b> is stronger: it is used here only where "
              "a cited reliable source documents harm or a threat to native wildlife in that area, or where an official invasive-species listing covers it. "
              "Being introduced alone does not make a snake invasive, and a snake that is invasive in one place is a native part of the wildlife somewhere else.",
              "Each area below has its own status, how well established the snake is there, how strong the evidence is, and the source."]),
          stats_html([(fmt(len(I)), "species"), (fmt(ninv), "invasive somewhere"), (fmt(sum(len(v) for k, v in INTRO.items() if k in by_id)), "areas")]),
          '<ul class="cy-grid cy-grid-intro">%s</ul>' % "".join(card(x) for x in I),
          [sec("cg-areas-h", "Where they were introduced", '<ul style="list-style:none;padding:0;margin:0">%s</ul>' % "".join(blocks)),
           related("invasive-and-introduced-snakes"),
           sources_html([], ["Every area above cites its own source.", "SnakeList checklist: introduced and invasive status by area (the app&rsquo;s Invasive filter)"])],
          I, cta=("../../?f=chip-invasive", "Invasive snakes in SnakeList"), list_ctrl=False)

    # ---- extinct and fossil ------------------------------------------------------------------------------------------
    G = [c for c in cards if c["extinct"] or c["fossil"]]
    fos = [c for c in G if c["fossil"]]; ext = sorted([c for c in G if not c["fossil"]], key=key)
    import build_regions
    age = B.FOSSIL_AGE_RAW
    per = {p[0]: [] for p in PERIODS}; noage = []
    for c in fos:
        a = age.get(c["id"])
        ma = a[1] if a and len(a) > 1 and isinstance(a[1], (int, float)) else None
        if ma is None: noage.append(c); continue
        p = next((p for p in PERIODS if p[2] < ma <= p[1]) , None) or (PERIODS[0] if ma > PERIODS[0][2] else PERIODS[-1])
        per[p[0]].append(c)
    def fos_li(c):
        return "<li>%s <small>(%s%s)</small></li>" % (sp_link(c), esc(build_regions.age_text(c)), ("; " + esc(", ".join(c["countries"][:3]))) if c["countries"] else "")
    psecs = []
    for pname, old, young in PERIODS:
        L = sorted(per[pname], key=lambda c: (-(age.get(c["id"]) or [0, 0])[1], nm(c).lower()))
        if not L: continue
        psecs.append('<section class="cy-sec" id="%s" aria-labelledby="h-%s"><h2 id="h-%s">%s <small>(%s)</small> &middot; %s</h2>'
                     '<ul class="rg-cols rg-fos">%s</ul></section>' % (pname.lower(), pname.lower(), pname.lower(), pname,
                                                                     ("%g&ndash;%g million years ago" % (old, young)) if young else ("the last %g million years" % old),
                                                                     plural(len(L), "species", "species"), "".join(fos_li(c) for c in L)))
    if noage:
        psecs.append(sec("h-noage", "Age not recorded", '<ul class="rg-cols">%s</ul>' % "".join(fos_li(c) for c in sorted(noage, key=key))))
    if ext:
        psecs.append('<section class="cy-sec" id="extinct" aria-labelledby="h-extinct"><h2 id="h-extinct">Extinct in historical times &middot; %s</h2>'
                     '<p class="cy-note">Snakes extinct or possibly extinct since people started recording them.</p><ul class="cy-grid cy-grid-intro">%s</ul>'
                     '<ul class="cy-facts">%s</ul></section>' % (plural(len(ext), "species", "species"), "".join(card(x) for x in ext),
                                                                "".join("<li>%s: %s</li>" % (sp_link(c), esc(c["extinct"])) for c in ext)))
    pnav = '<nav class="sx-jump" aria-label="Jump to a period" style="margin:0 0 10px">%s</nav>' % "".join(
        '<a href="#%s">%s</a> ' % (p[0].lower(), p[0]) for p in PERIODS if per[p[0]]) + ('<a href="#extinct">Historical extinctions</a>' if ext else "")
    oldest = max(fos, key=lambda c: (age.get(c["id"]) or [0, 0])[1]) if fos else None
    write("extinct-and-fossil-snakes", "Extinct and fossil snakes",
          "Extinct and fossil snakes: %s species by period | SnakeList" % fmt(len(G)),
          "SnakeList lists %s fossil snake species and %s snakes extinct in historical times, in %s. They are never counted among the living species." % (
              fmt(len(fos)), fmt(len(ext)), plural(n_fam(G), "family", "families")),
          about_html([
              "Fossil snakes are known only from bones, often a few vertebrae or a skull, so their ages are approximate (they come from the rock layers the "
              "fossils were found in) and their classification is revised as new material is studied. Ages and find places come from SnakeList&rsquo;s fossil "
              "catalog and the Paleobiology Database, as each species page cites.%s" % (
                  (" The oldest in SnakeList is %s (%s)." % (sp_link(oldest), esc(build_regions.age_text(oldest)))) if oldest else ""),
              "Read more in <a href=\"../../about-snakes/#evolution\">All About Snakes: evolution and the history of snakes</a>."]),
          stats_html([(fmt(len(fos)), "fossil species"), (fmt(len(ext)), "extinct in historical times"), (fmt(n_fam(G)), "families"),
                      (fmt(n_cty(G)), "countries")]),
          pnav + "".join(psecs),
          [sec("cg-fam-h", "By family", fam_breakdown(G, n_gen=False)),
           sec("cg-cty-h", "Countries with the most fossil and extinct species", country_breakdown(G), "Where the fossils were found or the snake last lived."),
           related("extinct-and-fossil-snakes"),
           sources_html([], ['<a href="https://paleobiodb.org/" rel="noopener">The Paleobiology Database</a>: fossil ages and find places',
                             '<a href="https://stratigraphy.org/chart" rel="noopener">International Commission on Stratigraphy: International Chronostratigraphic Chart</a> (period boundaries)'])],
          G, cta=("../../?f=chip-extinct", "Extinct snakes in SnakeList"), list_ctrl=False)

    # ---- poisonous ---------------------------------------------------------------------------------------------------
    SCI[0] = _sci_data(); SS = SCI[0]["_sources"]
    def sci_src(keys):
        out = []
        for k in keys:
            if k == "acct": out.append("its SnakeList species account"); continue
            s0 = SS.get(k)
            if not s0: continue
            t = "%s (%s) %s" % (esc(s0.get("authors", "")), s0.get("year", ""), esc(s0.get("title", "")))
            out.append(('<a href="%s" rel="noopener">%s</a>' % (esc(s0["url"]), t)) if s0.get("url") else t)
        return "; ".join(out)
    def sci_sources(keys, extra=()):
        items = []
        for k in keys:
            s0 = SS.get(k)
            if not s0: continue
            t = " ".join(x for x in (esc(s0.get("authors", "")), ("(%s)" % s0["year"]) if s0.get("year") else "", esc(s0.get("title", "")), "&ndash; " + esc(s0["publisher"]) if s0.get("publisher") else "") if x)
            items.append(('<li><a href="%s" rel="noopener">%s</a></li>' % (esc(s0["url"]), t)) if s0.get("url") else "<li>%s</li>" % t)
        items += ["<li>%s</li>" % x for x in extra]
        items.append('<li><a href="../../about-snakelist.html#how">How SnakeList is made: all its data sources</a></li>')
        return sec("cy-src-h", "Sources", '<ul class="cy-facts">%s</ul>' % "".join(items),
                   "The list and every count on this page come from SnakeList&rsquo;s checklist and the data behind each species page, rebuilt "
                   "with the site, so a species added to the catalog appears here on the next update.")
    P = sorted([c for c in living if poison_of(c["id"]) == "poisonous"], key=key)
    npois = sum(1 for c in living if poison_of(c["id"]) == "non-poisonous")
    pkeys = sorted({k for c in P for k in (SCI[0]["species"][c["id"]]["poison"].get("src") or []) if k != "acct"})
    prow = "".join('<li><b>%s</b>%s. %s <small>Source: %s</small></li>' % (
        sp_link(c), (" <small><i>%s</i></small>" % esc(c["sci"])) if not c["is_sci"] else "", esc(SCI[0]["species"][c["id"]]["poison"].get("note") or ""),
        sci_src(SCI[0]["species"][c["id"]]["poison"].get("src") or [])) for c in P)
    write("poisonous-snakes", "Poisonous snakes",
          "Poisonous snakes: the %s species documented, with sources | SnakeList" % fmt(len(P)),
          "SnakeList lists %s snake species as poisonous: their bodies hold toxins that can harm an animal that eats or bites into them. "
          "Each one is documented in the scientific literature, cited below." % fmt(len(P)),
          about_html([
              "<b>Poisonous</b> is not the same as <b>venomous</b>. A venomous snake injects venom with a bite; a poisonous animal is harmful when it is "
              "eaten or bitten into. Almost all of these are Asian keelbacks (<i>Rhabdophis</i>) with nuchal or nucho-dorsal glands in the skin of the neck "
              "and back; in the species studied, the glands hold toxins taken from the toads or fireflies they eat. The common garter snake keeps tetrodotoxin from "
              "the toxic newts it eats (only in populations that eat these newts).",
              "For most snakes this has simply not been studied: SnakeList marks %s species as non-poisonous (no toxin glands or stored toxins reported) and "
              "the rest as unknown. Being non-venomous is never taken to mean non-poisonous. Read more about the difference in "
              "<a href=\"venomous-snakes\">Venomous snakes</a>." % fmt(npois)]),
          stats_html([(fmt(len(P)), "poisonous species"), (fmt(n_gen(P)), "genera" if n_gen(P) != 1 else "genus"), (fmt(npois), "documented non-poisonous")]),
          '<ul class="cy-grid cy-grid-intro">%s</ul>' % "".join(card(x) for x in P),
          [sec("cg-why-h", "What is documented for each species", '<ul class="cy-facts">%s</ul>' % prow),
           related("poisonous-snakes"), sci_sources(pkeys)],
          P, cta=("../../?f=chip-poison", "Poisonous snakes in SnakeList"), list_ctrl=False)

    # ---- egg-laying and live-bearing ---------------------------------------------------------------------------------
    def repro_page(slug, val, h1, title, lead_word, cta_chip, other_slug, other_name):
        L = [c for c in living if repro_of(c["id"]) in (val, "both")]
        RS = {c["id"]: SCI[0]["species"][c["id"]]["repro"] for c in L}
        ngen_lvl = sum(1 for c in L if RS[c["id"]].get("level") == "genus")
        nboth = sum(1 for c in L if RS[c["id"]].get("value") == "both")
        novo = sum(1 for c in L if RS[c["id"]].get("ovo")) if val == "live" else 0
        nunk = sum(1 for c in living if repro_of(c["id"]) == "unknown")
        both_c = [c for c in L if RS[c["id"]].get("value") == "both"]
        topf = count_by(L, lambda x: [x["family"]] if x["family"] else [])[:4]
        paras = [
            "SnakeList records how each species reproduces from its own sourced species accounts and The Reptile Database&rsquo;s species accounts "
            "(the Reproduction row). Nothing is assigned from the family alone. %s of these species are recorded at species level; for %s the "
            "database gives a mode estimated from relatives in a global study (Zimin et al. 2022), not observed." % (
                fmt(len(L) - ngen_lvl), fmt(ngen_lvl)),
            ("Live-bearing snakes give birth to live young. This includes what older texts call &ldquo;ovoviviparous&rdquo; (eggs that hatch inside the mother): "
             "%s of these species are described that way in their source. " % fmt(novo) if val == "live" else
             "Egg-laying (oviparous) snakes lay eggs that develop and hatch outside the mother. ") +
            ("%s documented to do both is listed on both pages (%s). " % ("The one species" if nboth == 1 else "The %d species" % nboth, ", ".join(sp_link(c) for c in both_c)) if nboth else "") +
            "For %s living species the reproduction is not recorded in SnakeList&rsquo;s sources, so they are on neither page. See also "
            "<a href=\"%s\">%s</a> and <a href=\"../../about-snakes/#reproduction\">All About Snakes: reproduction and life cycle</a>." % (fmt(nunk), other_slug, other_name)]
        write(slug, h1, title % fmt(len(L)),
              "SnakeList lists %s living snake species that %s, in %s and %s. The largest groups are %s." % (
                  fmt(len(L)), lead_word, plural(n_fam(L), "family", "families"), plural(n_gen(L), "genus", "genera"),
                  ", ".join("%s (%s)" % (f, fmt(k)) for f, k in topf)),
              about_html(paras),
              stats_html([(fmt(len(L)), "living species"), (fmt(n_fam(L)), "families"), (fmt(n_gen(L)), "genera"), (fmt(ngen_lvl), "estimated from relatives")]),
              grid(h1, L),
              [examples(L), sec("cg-fam-h", "By family", fam_breakdown(L)),
               sec("cg-cty-h", "Countries with the most species", country_breakdown(L),
                   "Species recorded anywhere in the country or territory in SnakeList&rsquo;s checklist."),
               related(slug), sci_sources(["rdb", "zimin2022"], ["SnakeList&rsquo;s own sourced species accounts (each species page cites its sources)"])],
              L, cta=("../../?f=" + cta_chip, h1 + " in SnakeList"))
        return L
    E_ = repro_page("egg-laying-snakes", "eggs", "Egg-laying snakes", "Egg-laying snakes: %s species with photos | SnakeList", "lay eggs",
                    "chip-eggs", "live-bearing-snakes", "Live-bearing snakes")
    LB = repro_page("live-bearing-snakes", "live", "Live-bearing snakes", "Live-bearing snakes: %s species that give birth | SnakeList",
                    "give birth to live young", "chip-live", "egg-laying-snakes", "Egg-laying snakes")

    # ---- the hub -----------------------------------------------------------------------------------------------------
    COUNTS = {"venomous-snakes": V, "medically-significant-venomous-snakes": M, "non-venomous-snakes": N, "constrictors": C,
              "invasive-and-introduced-snakes": I, "extinct-and-fossil-snakes": G, "poisonous-snakes": P, "egg-laying-snakes": E_, "live-bearing-snakes": LB}
    tiles, used = [], set()
    for s, n0, d in CATS:
        L = COUNTS[s]
        ph = next((x for x in sorted(L, key=lambda x: (-int(bool(x["popular"])), -x["spots"], nm(x).lower())) if has_photo(x) and x["id"] not in used), None)
        if ph: used.add(ph["id"])  # a different snake on each tile
        img = ('<img src="../../species-photos/t/%d-%d.webp" alt="%s" width="540" height="360" loading="lazy" decoding="async">' % (
            ph["photo"][0], ph["photo"][1], esc("Photo of %s" % nm(ph))) if ph else '<span class="cy-noimg">Known from fossils</span>')
        tiles.append('<li class="cy-card"><a href="%s"><span class="cy-img">%s</span><span class="cy-body"><strong class="cy-name">%s</strong>'
                     '<span class="cy-sci" style="font-style:normal">%s</span><span class="cy-meta"><span class="cy-b nv">%s</span></span></span></a></li>' % (
                         s, img, esc(n0), esc(d), plural(len(L), "species", "species")))
    write("", "Snake categories", "Snake categories: venomous, constrictors, fossil & more | SnakeList",
          "Browse SnakeList's snakes by category: venomous, non-venomous and poisonous snakes, medically significant venom, constrictors, egg-laying and "
          "live-bearing snakes, invasive and introduced snakes, and extinct and fossil snakes - each with its own list and sources.",
          about_html(["Each category page lists every species SnakeList puts in it, with photos, filters and the data behind it. Snakes are also "
                      "grouped by <a href=\"../#by-family\">family</a> and genus, by <a href=\"../#by-country\">country</a>, state and city, and there is a list of "
                      "<a href=\"../recently-described\">recently described snakes</a>. In the app, the same categories are filters you can combine."]),
          "", '<ul class="cy-grid cy-grid-intro" id="cg-tiles">%s</ul>' % "".join(tiles),
          [sec("cg-more-h", "More ways to explore", '<ul class="cy-facts">%s</ul>' % "".join([
              '<li><a href="../">All species A&ndash;Z</a></li>', '<li><a href="../#by-family">Snake families</a> and their genera</li>',
              '<li><a href="../#by-country">Snakes by country</a>, with states, provinces and cities</li>',
              '<li><a href="../recently-described">Recently described snakes</a></li>',
              '<li><a href="../../about-snakes/">All About Snakes</a>: anatomy, venom, behaviour, habitats, evolution and conservation</li>']))],
          [], cta=("../../", "Open SnakeList"), list_ctrl=False, total=0)
    return urls
