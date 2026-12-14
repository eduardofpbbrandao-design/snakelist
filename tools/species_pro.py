"""The new species page design (8 Dec 2026, Eduardo: "COMPLETELY REDESIGN EVERY SPECIES PAGE").

One reusable template for a species page, written so it can serve the whole catalog later, but switched on only
for the species listed in data/species-pro/enabled.json (the five examples Eduardo asked to see first). Every other
species keeps the page build_species.py makes.

The words come only from structured, sourced data - nothing is written here:
  data/species-pro/<id>.json          the species account (each paragraph carries its source keys)
  data/species-pro/families/<F>.json  the family account, with its species count, source and date
Anything missing shows an honest "not documented" state. Record values carry an evidence label
(Verified individual record / Published maximum / Typical range / Estimated / Unverified claim).

build_species.pages() calls render(ctx) for an enabled species; ctx holds what that function already worked out
(the photo, the map data, the structured data, the 3D model note...), so the map, 3D viewer, Seen / Want to see and
the Report form keep working through the same species/sp.js.
"""
import html as H
import json
import os
import re

DIR = "data/species-pro"
KINDS = {  # evidence labels for size and records
    "verified": ("Verified individual record", "A specific, measured individual with a source."),
    "published_max": ("Published maximum", "The largest figure given by the source; not necessarily one verified individual."),
    "typical": ("Typical range", "What most individuals measure, not a record."),
    "estimated": ("Estimated", "Worked out or approximate, not measured."),
    "unverified": ("Unverified claim", "Often repeated, but not backed by a reliable measurement - not counted as a record."),
}
IUCN = {"LC": "Least Concern", "NT": "Near Threatened", "VU": "Vulnerable", "EN": "Endangered", "CR": "Critically Endangered",
        "EW": "Extinct in the Wild", "EX": "Extinct", "DD": "Data Deficient"}
ND = "Not documented in SnakeList&rsquo;s sources yet"


def esc(t): return H.escape(str(t), quote=True)


def load_json(p):
    try:
        with open(p, encoding="utf-8") as fh: return json.load(fh)
    except (OSError, ValueError): return None


def enabled():
    d = load_json(os.path.join(DIR, "enabled.json")) or {}
    return [i for i in d.get("enabled", []) if os.path.exists(os.path.join(DIR, i + ".json"))]


def coverage(ids_all):
    """data coverage across the catalog: which species have a new-design account (for tools / the checklist)"""
    have = sorted(f[:-5] for f in os.listdir(DIR) if f.endswith(".json") and f != "enabled.json") if os.path.isdir(DIR) else []
    return {"accounts": len(have), "enabled": len(enabled()), "catalog": len(ids_all), "ids": have}


class Refs:
    """numbered references across the page: the species' own sources first, then the family's"""
    def __init__(self, sp_src, fam_src):
        self.src = {}
        for k, v in (sp_src or {}).items(): self.src["s:" + k] = v
        for k, v in (fam_src or {}).items(): self.src["f:" + k] = v
        self.order = []

    def num(self, key):
        if key not in self.src: return None
        if key not in self.order: self.order.append(key)
        return self.order.index(key) + 1

    def cite(self, keys, pre="s:"):
        ns = sorted(set(n for n in (self.num(pre + k) for k in (keys or [])) if n))
        if not ns: return ""
        return '<sup class="sp-ref">[%s]</sup>' % ",".join('<a href="#src-%d" aria-label="source %d">%d</a>' % (n, n, n) for n in ns)

    def html(self):
        out = []
        for i, k in enumerate(self.order, 1):
            s = self.src[k]
            ret = s.get("retrieved")
            # v7.06 danger helper: a source without a web address (a book, a journal article) is listed without a link
            t = ('<a href="%s" rel="noopener">%s</a>' % (esc(s["url"]), esc(s["title"]))) if s.get("url") else esc(s["title"])
            out.append('<li id="src-%d">%s. %s.%s</li>' % (
                i, t, esc(s.get("publisher", "")), (' <span class="pro-ret">Retrieved %s.</span>' % esc(ret)) if ret else ""))
        return "".join(out)


def para(items, refs, pre="s:"):
    """a list of {label, text, src} as paragraphs; '' when empty"""
    out = []
    for it in items or []:
        lab = ('<b class="pro-lab">%s</b> ' % esc(it["label"])) if it.get("label") else ""
        out.append("<p>%s%s%s</p>" % (lab, esc(it["text"]), refs.cite(it.get("src"), pre)))
    return "".join(out)


def nd(what=""):
    return '<p class="pro-nd">%s%s.</p>' % ((esc(what) + ": ") if what else "", ND)


def render(ctx):
    c, kw, D = ctx["c"], ctx["kw"], ctx["data"]
    fam_name = c.get("family") or ""
    F = load_json(os.path.join(DIR, "families", fam_name + ".json")) if fam_name else None
    refs = Refs(D.get("sources"), (F or {}).get("sources"))
    slug, page_name, tile_of = ctx["slugify"], ctx["page_name"], ctx["tile_of"]
    by_id, by_family = ctx["by_id"], ctx["by_family"]
    sid, name, sci = c["id"], c["name"], c["sci"]
    S = D.get("sections", {})
    Q = D.get("quick", {})
    cite = refs.cite

    def card_of(x, text_html=""):
        t = tile_of(x)
        im = ('<img src="%s" alt="Photo of %s" width="270" height="180" loading="lazy" decoding="async">' % (esc(t), esc(x["name"]))) if t else '<span class="pro-noimg">No photo yet</span>'
        return ('<li><a class="pro-sc" href="%s">%s<span class="pro-sct"><b>%s</b>%s</span></a>%s</li>' % (
            page_name(x), im, esc(x["name"]), ("<i>%s</i>" % esc(x["sci"])) if not x["is_sci"] else "", text_html))

    # ---------- hero ----------
    iu = D.get("iucn") or {}
    if iu.get("code") in IUCN:
        st_txt = "%s (IUCN%s)" % (IUCN[iu["code"]], (", " + str(iu["year"])) if iu.get("year") else "")
        st_html = '<span class="pro-iucn pro-iucn-%s">%s</span> %s%s' % (esc(iu["code"]), esc(iu["code"]), esc(IUCN[iu["code"]]), cite(iu.get("src")))
    else:
        st_txt = "Not assessed by the IUCN (or not checked by SnakeList)"
        st_html = '<span class="pro-iucn pro-iucn-NE">?</span> Not assessed / not checked'
    hf = D.get("hero_fact")
    rng = Q.get("distribution")
    venom = Q.get("venom")
    fam_common = (F or {}).get("common", "")
    meta = []
    if fam_name:
        meta.append('<div><dt>Family</dt><dd><a href="family/%s">%s</a></dd></div>' % (slug(fam_name), esc(fam_name)))
    meta.append('<div><dt>Status</dt><dd>%s</dd></div>' % st_html)
    if rng: meta.append('<div><dt>Range</dt><dd>%s%s</dd></div>' % (esc(rng["text"]), cite(rng.get("src"))))
    if venom: meta.append('<div><dt>Venom</dt><dd>%s%s</dd></div>' % (esc(venom["text"].split(" - ")[0].split(";")[0]), cite(venom.get("src"))))
    mapq = ctx["map_q"]
    acts = ('<div class="pro-acts" role="group" aria-label="Your SnakeList">'
            '<div class="pro-acts-main">'
            '<a class="sl-cb sl-cb-seen pro-seen" data-sp="%(id)s" href="../?sp=%(id)s&amp;do=seen"><span class="lbl-mark">Mark Seen</span><span class="lbl-seen"><span aria-hidden="true">&#10003;</span> Seen</span></a>'
            '%(map)s'
            '<button type="button" class="sl-cb sl-cb-3d sp-realbtn" aria-haspopup="dialog" aria-label="See it in 3D">3D</button>'
            '<button type="button" class="sl-cb sl-cb-3d sp-anatbtn" aria-haspopup="dialog" aria-description="See its fangs, teeth, tongue, scales and more, labelled on the 3D model">Anatomy</button>'
            '</div><div class="pro-acts-sub">'
            '<a class="pro-link" href="../?sp=%(id)s&amp;do=follow">Follow</a>'
            '<a class="pro-link" href="../?sp=%(id)s&amp;do=sighting">Add sighting</a>'
            '<a class="pro-link" href="#yours">Your sightings</a>'
            '</div></div>') % {"id": sid, "map": ('<a class="sl-cb pro-mapbtn" href="../?map=%s">View on map</a>' % mapq) if mapq else ""}
    if ctx.get("actions_html"):  # v7.04 pages: the same list buttons as every species page (they save here)
        acts = '<div class="pro-acts">%s</div>' % ctx["actions_html"].replace('class="sx-acts-main"', 'class="sx-acts-main pro-acts-main"', 1)
    hero = ('<header class="pro-hero">%s<div class="pro-id">'
            '<p class="pro-eyebrow">%s%s</p><h1>%s</h1><p class="pro-sci"><i>%s</i> <span class="sp-auth">%s</span></p>'
            '%s<dl class="pro-meta">%s</dl>%s</div></header>') % (
        ctx["photo_html"],
        ('<a href="family/%s">%s</a>' % (slug(fam_name), esc(fam_name))) if fam_name else "",
        (' &middot; ' + esc(fam_common.split(":")[0])) if fam_common else "",
        esc(name), esc(sci), esc(ctx["auth_short"]) if ctx["auth_short"] else "",
        ('<p class="pro-fact">%s%s</p>' % (esc(hf["text"]), cite(hf.get("src")))) if hf else "",
        "".join(meta), acts)

    # ---------- quick facts ----------
    QF = [("typical_length", "Typical adult length"), ("max_length", "Maximum documented length"), ("mass", "Body mass"), ("lifespan", "Lifespan"),
          ("diet", "Diet"), ("habitat", "Habitat"), ("activity", "Active"), ("reproduction", "Reproduction"), ("venom", "Venom"),
          ("conservation", "Conservation"), ("distribution", "Distribution")]
    qrows = []
    for k, lab in QF:
        if k == "conservation":
            qrows.append('<div><dt>%s</dt><dd>%s</dd></div>' % (lab, esc(st_txt) + cite(iu.get("src"))))
            continue
        v = Q.get(k)
        qrows.append('<div%s><dt>%s</dt><dd>%s</dd></div>' % ("" if v else ' class="pro-q-nd"', lab, (esc(v["text"]) + cite(v.get("src"))) if v else "Not documented"))
    quick = '<section id="facts" class="pro-sec pro-quick" aria-labelledby="h-facts"><h2 id="h-facts">Quick facts</h2><dl class="pro-qf">%s</dl></section>' % "".join(qrows)

    secs = []  # (id, toc label, html)

    def sec(i, label, h2, body, extra_cls=""):
        secs.append((i, label, '<section id="%s" class="pro-sec%s" aria-labelledby="h-%s"><h2 id="h-%s">%s</h2>%s</section>' % (i, extra_cls, i, i, h2, body)))

    sec("overview", "Overview", "Overview", para(D.get("overview"), refs) or nd())

    # ---------- family ----------
    if F:
        cnt = F.get("count") or {}
        rows = [("What makes it distinctive", "distinctive"), ("Body", "body"), ("Habitats", "habitats"), ("Where they live", "distribution"),
                ("How they feed", "feeding"), ("Reproduction", "reproduction")]
        fr = "".join('<div><dt>%s</dt><dd>%s%s</dd></div>' % (lab, esc(F[k]["text"]), cite(F[k].get("src"), "f:")) for lab, k in rows if F.get(k))
        evo = F.get("evolution")
        others = [x for x in by_family.get(fam_name, []) if x["id"] != sid and tile_of(x) and not x.get("fossil") and not x.get("extinct")]
        others.sort(key=lambda x: (x["genus"] == c["genus"], -(len(x.get("countries") or []))), reverse=False)
        # a spread of genera: one per genus first
        seen_g, pick = set(), []
        for x in sorted(others, key=lambda x: -len(x.get("countries") or [])):
            if x["genus"] in seen_g: continue
            seen_g.add(x["genus"]); pick.append(x)
            if len(pick) >= 6: break
        n_in = len([x for x in by_family.get(fam_name, []) if not x.get("fossil")])
        fam_html = ('<div class="pro-fam-top"><div class="pro-fam-name"><h3><a href="family/%s">%s</a></h3><p>%s</p></div>'
                    '<div class="pro-stat"><b>%s</b><span>recognized species%s</span><small>%s, as of %s</small></div></div>'
                    '<p class="pro-note">These are traits of the family as a whole. Not every member shares all of them &ndash; the rest of this page is about the %s itself.</p>'
                    '<dl class="pro-dl">%s</dl>%s'
                    '<h3 class="pro-h3">Other members of the family</h3><ul class="pro-cards">%s</ul>'
                    '<p><a class="pro-more" href="family/%s">Explore all %s %s species in SnakeList &rarr;</a></p>') % (
            slug(fam_name), esc(fam_name), esc(F.get("common", "")),
            esc("{:,}".format(cnt["n"])) if cnt.get("n") else "?", cite(cnt.get("src"), "f:"),
            "The Reptile Database", esc(cnt.get("date", "")), esc(name),
            fr,
            ('<details class="pro-det"><summary>Evolution and fossil history</summary><p>%s%s</p></details>' % (esc(evo["text"]), cite(evo.get("src"), "f:"))) if evo else "",
            "".join(card_of(x) for x in pick), slug(fam_name), "{:,}".format(n_in), esc(fam_name))
        if cnt.get("note"): fam_html += '<p class="pro-note">%s</p>' % esc(cnt["note"])
        sec("family", "Family", "The family it belongs to", fam_html, " pro-fam")
    else:
        sec("family", "Family", "Family", nd("Family account"))

    # ---------- size and records ----------
    R = D.get("records") or {}

    def plate(title, r, stage_lab=False):
        if not r:
            return ('<div class="pro-plate pro-plate-nd"><p class="pro-kicker">%s</p><p class="pro-big">No record</p><p class="pro-nd">No reliably documented %s individual '
                    'in SnakeList&rsquo;s sources.</p></div>') % (title, "largest" if "Largest" in title else "smallest")
        k = KINDS.get(r.get("kind"), KINDS["typical"])
        facts = []
        if r.get("weight"): facts.append(("Weight", r["weight"]))
        if stage_lab and r.get("stage"): facts.append(("Life stage", r["stage"]))
        facts.append(("Location", r.get("location") or "Not published"))
        facts.append(("Year", str(r["year"]) if r.get("year") else "Not published"))
        return ('<div class="pro-plate"><p class="pro-kicker">%s</p><p class="pro-big">%s</p><p class="pro-ev pro-ev-%s" aria-label="Evidence: %s">%s</p>'
                '<dl class="pro-mini">%s</dl><p class="pro-small">%s%s</p></div>') % (
            title, esc(r["length"]), esc(r.get("kind", "typical")), esc(k[0]), esc(k[0]),
            "".join('<div><dt>%s</dt><dd>%s</dd></div>' % (esc(a), esc(b)) for a, b in facts),
            esc(r.get("circumstances") or r.get("note") or ""), cite(r.get("src")))
    other = "".join('<li><span class="pro-ev pro-ev-%s">%s</span> <b>%s:</b> %s%s</li>' % (
        esc(o["kind"]), esc(KINDS[o["kind"]][0]), esc(o["label"]), esc(o["text"]), cite(o.get("src"))) for o in R.get("other", []))
    sx = R.get("sexual")
    legend = "".join('<li><span class="pro-ev pro-ev-%s">%s</span> %s</li>' % (k, v[0], esc(v[1])) for k, v in KINDS.items())
    size_html = ('%s<div class="pro-plates">%s%s</div>'
                 '<dl class="pro-dl"><div><dt>Typical adult size</dt><dd>%s</dd></div><div><dt>Size at hatching or birth</dt><dd>%s</dd></div>'
                 '<div><dt>Males and females</dt><dd>%s</dd></div></dl>%s'
                 '<details class="pro-det"><summary>What the evidence labels mean</summary><ul class="pro-legend">%s</ul></details>') % (
        ctx.get("size_ruler", ""),
        plate("Largest documented", R.get("largest")), plate("Smallest documented" if R.get("smallest") else "Smallest documented", R.get("smallest"), True),
        (esc(Q["typical_length"]["text"]) + cite(Q["typical_length"].get("src"))) if Q.get("typical_length") else "Not documented",
        (esc(R["smallest"]["length"]) + " (" + esc(R["smallest"].get("stage", "")) + ")" + cite(R["smallest"].get("src"))) if R.get("smallest") else "Not documented",
        (esc(sx["text"]) + cite(sx.get("src"))) if sx else "Not documented",
        ('<h3 class="pro-h3">Other documented figures</h3><ul class="pro-list">%s</ul>' % other) if other else "", legend)
    sec("size", "Size & records", "Size and records", size_html)

    sec("appearance", "Appearance", "Appearance", para(S.get("appearance"), refs) or nd())

    # ---------- distribution (with the SnakeList map) ----------
    el = D.get("elevation")
    dist = (para(S.get("distribution"), refs) or nd()) + (
        '<dl class="pro-dl"><div><dt>Native or introduced</dt><dd>%s</dd></div><div><dt>Elevation</dt><dd>%s</dd></div></dl>' % (
            esc(D.get("native") or "Not documented"), (esc(el["text"]) + cite(el.get("src"))) if el else "Not documented")) + ctx["map_html"]
    sec("range", "Distribution", "Where it lives", dist)

    sec("habitat", "Habitat", "Habitat and ecology", para(S.get("habitat"), refs) or nd())
    sec("diet", "Diet", "Diet and hunting", para(S.get("diet"), refs) or nd())
    if ctx.get("danger_fn"):  # v7.06 danger helper: "Danger to humans" (#danger, build_species.danger_section)
        sec("danger", "Danger to humans", "Danger to humans", ctx["danger_fn"](refs))
    sec("venom", "Venom & defence", "Venom and defence", para(S.get("venom"), refs) + (
        '<p class="pro-note">Venomous snakes inject venom with a bite; non-venomous snakes have none or none that matters to people. SnakeList gives no '
        '&ldquo;most venomous&rdquo; rankings: venom strength measured in the laboratory is not the same as danger to people. '
        'Never handle a wild snake, and get medical help at once after any bite.</p>'))
    sec("reproduction", "Reproduction", "Reproduction and life cycle", (para(S.get("reproduction"), refs) or nd()) + (
        '<dl class="pro-dl"><div><dt>Lifespan</dt><dd>%s</dd></div></dl>' % ((esc(Q["lifespan"]["text"]) + cite(Q["lifespan"].get("src"))) if Q.get("lifespan") else "Not documented")))

    # ---------- conservation ----------
    if iu.get("code") in IUCN:
        cons_top = ('<div class="pro-cons"><span class="pro-iucn pro-iucn-%s pro-iucn-big">%s</span><div><b>%s</b><p>Global IUCN Red List category%s.%s</p></div></div>') % (
            esc(iu["code"]), esc(iu["code"]), esc(IUCN[iu["code"]]), (", assessed " + str(iu["year"])) if iu.get("year") else "", cite(iu.get("src")))
    else:
        cons_top = ('<div class="pro-cons"><span class="pro-iucn pro-iucn-NE pro-iucn-big">?</span><div><b>Not assessed, or not checked</b><p>SnakeList has no checked IUCN '
                    'Red List category for it. That does not mean it is safe &ndash; it is not listed as Least Concern here.</p></div></div>')
    sec("conservation", "Conservation", "Conservation", cons_top + (para(S.get("conservation"), refs) or nd("Threats and protection")))
    sec("behaviour", "Behaviour", "Behaviour", para(S.get("behaviour"), refs) or nd())
    facts = S.get("facts") or []
    sec("facts-list", "Facts", "Interesting facts", ('<ol class="pro-facts">%s</ol>' % "".join("<li>%s%s</li>" % (esc(f["text"]), cite(f.get("src"))) for f in facts)) if facts else nd())

    # ---------- taxonomy + naming ----------
    T, N = D.get("taxonomy") or {}, D.get("naming") or {}
    cls = [("Kingdom", "Animalia"), ("Phylum", "Chordata"), ("Class", "Reptilia"), ("Order", "Squamata (suborder Serpentes)"),
           ("Family", '<a href="family/%s">%s</a>' % (slug(fam_name), esc(fam_name)) if fam_name else "Not documented"),
           ("Genus", '<a href="genus/%s"><i>%s</i></a>' % (slug(c["genus"]), esc(c["genus"])) if c.get("genus") else "Not documented"),
           ("Species", "<i>%s</i>" % esc(sci))]
    syn = "".join("<tr><td><i>%s</i></td><td>%s</td></tr>" % (esc(a), esc(b)) for a, b in T.get("synonyms", []))
    tax = ('<dl class="pro-tax">%s</dl><p class="pro-cur"><b>Current name:</b> <i>%s</i> %s%s</p>%s'
           '<details class="pro-det"><summary>Historical names (synonyms)</summary><p><b>Original name:</b> %s%s</p><table class="pro-syn"><thead><tr><th>Name</th><th>Used by</th></tr></thead><tbody>%s</tbody></table></details>') % (
        "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (a, b) for a, b in cls), esc(sci), esc(ctx["auth_short"] or ""), cite(T.get("src")),
        para(T.get("changes"), refs), esc(T.get("original", "Not documented")), cite(T.get("src")), syn)
    sec("taxonomy", "Taxonomy", "Taxonomy and evolutionary history", tax)
    naming = ('<dl class="pro-dl"><div><dt>Described by</dt><dd>%s</dd></div><div><dt>Year</dt><dd>%s</dd></div><div><dt>Type locality</dt><dd>%s</dd></div>'
              '<div><dt>Where the name comes from</dt><dd>%s</dd></div><div><dt>Common names</dt><dd>%s</dd></div></dl>%s') % (
        esc(N.get("described_by", "Not documented")), esc(N.get("year", "Not documented")), esc(N.get("type_locality", "Not documented")),
        esc(N.get("etymology", "Not documented")), esc(N.get("common_names", name)), ('<p class="pro-small">Source:%s</p>' % cite(N.get("src"))) if N.get("src") else "")
    sec("naming", "Naming", "Discovery and naming", naming)
    cul = S.get("culture") or []
    sec("people", "People", "People and this snake", para(cul, refs) if cul else
        '<p class="pro-nd">No reliable cultural or historical account is in SnakeList&rsquo;s sources yet, so none is given &ndash; SnakeList does not invent one.</p>')

    # ---------- similar species ----------
    sim = []
    for s in D.get("similar", []):
        x = by_id.get(s["id"])
        if not x: continue
        sim.append(card_of(x, '<p class="pro-simt">%s%s</p>' % (esc(s["text"]) if s.get("text") else "How to tell them apart: not documented in SnakeList&rsquo;s sources yet.", cite(s.get("src")))))
    sec("similar", "Similar species", "Similar species", ('<ul class="pro-cards pro-sim">%s</ul>' % "".join(sim)) if sim else nd())

    # ---------- 3D ----------
    m3 = ctx.get("m3") or ""
    verified = ctx.get("m3_reviewed")
    sec("model", "3D", "3D model", ('<div class="pro-3d"><div><p>%s</p><p class="pro-note">%s</p></div><div class="pro-3d-acts">'
        '<button type="button" class="sl-cb sl-cb-3d sp-realbtn pro-3dbig" aria-haspopup="dialog" aria-label="See it in 3D">Open 3D</button></div></div>') % (
        esc(m3) if m3 else "An interactive 3D model made by SnakeList.",
        "Built by SnakeList from published descriptions and photos; it has been reviewed for this species, but it is a reconstruction, not a scan of a real snake."
        if verified else "Not yet scientifically verified: the shape and colours come from SnakeList&rsquo;s general model for its group, so details may be wrong."))

    # ---------- video (v7.04 pages: a real, openly licensed video from Wikimedia Commons, data/species-videos.json) ----------
    if ctx.get("video_html"): sec("video", "Video", "Video", ctx["video_html"])

    # ---------- yours ----------
    if ctx.get("yours_html"): sec("yours", "My sightings & lists", "My sightings &amp; lists", ctx["yours_html"])
    else: sec("yours", "Your sightings", "Your SnakeList", (
        '<div class="pro-yours" data-sp="%s"><p class="pro-ystate" aria-live="polite">Open SnakeList on this device to see whether you have seen it.</p>'
        '<div class="pro-acts-main"><a class="sl-cb sl-cb-seen" data-sp="%s" href="../?sp=%s&amp;do=seen"><span class="lbl-mark">Mark Seen</span><span class="lbl-seen"><span aria-hidden="true">&#10003;</span> Seen</span></a>'
        '<a class="sl-cb sl-cb-want pro-wantrow" data-sp="%s" href="../?sp=%s&amp;do=want"><span class="wish-off"><span aria-hidden="true">&#9734;</span> Want to see</span><span class="wish-on"><span aria-hidden="true">&#9733;</span> Want to see</span></a>'
        '<a class="sl-cb" href="../?sp=%s&amp;do=follow">Follow</a><a class="sl-cb" href="../?sp=%s&amp;do=sighting">Add sighting</a></div>'
        '<p class="pro-note">Your lists, sightings and achievements are kept in SnakeList on this device (or in your account when you are signed in); these buttons open this snake&rsquo;s card there.</p></div>') % ((sid,) * 7))

    # ---------- sources ----------
    src_html = ('<p class="pro-small">%s</p><ol class="pro-src">%s</ol><p class="pro-small">Photo: %s</p>'
                '<details class="pro-det"><summary>How this page is made</summary><p>Every sentence on this page comes from the structured, sourced account in '
                'SnakeList&rsquo;s data (data/species-pro/%s.json and the family file). Numbers link to the sources; missing information is shown as &ldquo;not documented&rdquo; '
                'instead of being guessed. Distribution shading on the map shows countries with SnakeList records, which is not the same as the confirmed range.</p>'
                '<p>Review status: %s</p></details>') % (
        "Information last reviewed %s." % esc(D.get("reviewed", "")), "", ctx["photo_credit"], esc(sid), esc(D.get("review_status", "")))
    # (the list is filled last, once every citation has been numbered)
    sec("sources", "Sources", "Sources", src_html)

    toc = '<nav class="pro-toc" aria-label="On this page"><p class="pro-toc-h">On this page</p><ol><li><a href="#facts">Quick facts</a></li>%s</ol></nav>' % "".join(
        '<li><a href="#%s">%s</a></li>' % (i, esc(l)) for i, l, _ in secs)
    body = "".join(h for _, _, h in secs).replace('<ol class="pro-src"></ol>', '<ol class="pro-src">%s</ol>' % refs.html())

    main = ('<main class="sp-main pro-main" data-id="%s" data-sci="%s"%s>%s<nav class="sp-crumbs" aria-label="Breadcrumb"><a href="../">SnakeList</a> &rsaquo; '
            '<a href="./">All species</a>%s &rsaquo; <span aria-current="page">%s</span></nav><article class="pro">%s<div class="pro-body">%s<div class="pro-col sl-noclamp">%s%s</div></div>'
            '<p class="sp-safe"><b>Stay safe:</b> a photo or a web page can never tell you for certain that a snake is harmless. Keep your distance, never handle a wild snake, '
            'and get medical help straight away after any bite.</p></article></main>') % (
        sid, esc(sci), kw["lenattr"], kw["info_json"], kw["crumb_tax"], esc(name), hero, toc, quick, body)
    return main


def ld_extra(ld, D, url, SITE):
    """richer structured data for the new design: the synonyms, the parent family and the sources the page cites"""
    try:
        tax = ld[0]
        syn = [a for a, b in (D.get("taxonomy") or {}).get("synonyms", [])]
        if syn: tax["alternateName"] = list(dict.fromkeys((tax.get("alternateName") or []) + syn))
        tax["sameAs"] = [s["url"] for k, s in (D.get("sources") or {}).items() if "reptile-database" in s["url"]][:1] or tax.get("sameAs")
        if not tax.get("sameAs"): tax.pop("sameAs", None)
        for x in ld:
            if x.get("@type") == "WebPage":
                x["citation"] = [{"@type": "CreativeWork", "name": s["title"], "url": s["url"], "publisher": s.get("publisher")} for s in (D.get("sources") or {}).values()]
    except Exception:
        pass
    return ld
