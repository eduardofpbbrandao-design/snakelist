#!/usr/bin/env python3
"""New species and the checklist's newer filters: one command after editing data/new-species.json.

  python3 tools/new_species.py [--photos [--refresh-photos] [--only id,id]] [--json data/new-species.json] [--app snakelist-synced.html] [--dry-run]
  python3 build-site.py            (then, as always: index.html, the species pages, sitemap)

What it does, idempotently (running it twice changes nothing the second time):
  1. checks every entry of data/new-species.json (id, sci, a real YYYY-MM-DD "described" date, DOI shape);
  2. adds a checklist card for every entry whose id is not a card yet - built exactly like the app's other
     cards (tools/add_fossils.py), appended at the END of the card list so the habitat bitsets, which are
     indexed by card order, stay valid (the new cards belong to no habitat). Such an entry must give
     family and countries (the app's own country names); type, venomous and continents may be left out - they
     are then taken from SnakeList's own cards of the same genus (else family) and countries; provinces
     ('CC:Name') SnakeList does not know are dropped, never guessed. "name" null -> the card shows the
     scientific name (the "commonName" field is not used on cards).
     The species page for it is then made by build-site.py (build_species.py reads the cards);
  3. rebuilds data/adult-length.json (tools/build_adult_length.py) and writes the app's #nf-data block:
       newsp  {id: {"d": described, "a": authority}}   - the app decides "new" (< 12 months) at run time
       year   {id: year}  description year from the reviewed accounts' authority (data/species-info) and
                          data/authorities.json, for the "Recently described" sort - never guessed
       len    {id: [min_cm, max_cm]}  sourced typical adult length (data/adult-length.json)
"""
import argparse, base64, datetime, glob, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_adult_length  # noqa: E402

CARDS_END = "\n      </div>\n    </artifact-sync>"
CARD_INDENT = "\n        "
TYPES = {"Boa", "Colubrid", "Elapid", "Viper", "Pit Viper", "Python", "Cobra", "Sea Snake", "Watersnake", "Other"}
CONTINENTS = {"Africa", "Asia", "Europe", "North America", "South America", "Oceania"}
VENOM_TAG = '<span class="tag venom">Venomous</span>'
NF_TAG = '<script type="application/json" id="nf-data">'
NF_BEFORE = '<script type="application/json" id="habitat-data">'


def esc(s): return html.escape(s, quote=True)


def valid_date(d):
    if not isinstance(d, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d): return False
    try: datetime.date.fromisoformat(d); return True
    except ValueError: return False


def card_html(sp):
    """one card, the same markup as the app's other cards"""
    sci = sp["sci"]; name = sp.get("name") or sci; common = name != sci
    conts = sp.get("continents") or []
    attrs = 'data-id="%s"' % esc(sp["id"])
    if sp.get("provinces"): attrs += ' data-provinces="%s"' % esc("|".join(sp["provinces"]))
    attrs += ' data-type="%s" data-continents="%s" data-countries="%s" data-venomous="%d" data-name="%s" data-family="%s"' % (
        esc(sp["type"]), esc("|".join(conts)), esc("|".join(sp.get("countries") or [])), 1 if sp.get("venomous") else 0, esc(name), esc(sp.get("family") or ""))
    names = ('<div class="card-name">%s</div><div class="card-sci">%s</div>' % (esc(name), esc(sci)) if common else
             '<div class="card-name is-sci">%s</div><div class="card-sci no-common">No common name</div>' % esc(sci))
    tags = '<span class="tag"><svg class="ic" width="10" height="10"><use href="#i-pin"></use></svg>%s</span>' % (" &middot; ".join(esc(c) for c in conts) or "Range not recorded")
    tags += '<span class="tag">%s</span>' % esc(sp["type"])
    if sp.get("family"): tags += '<span class="tag">%s</span>' % esc(sp["family"])
    if sp.get("venomous"): tags += VENOM_TAG  # (as on every venomous card - tools/venom_status.py checks it)
    return ('<div class="card" ' + attrs + '><div class="card-top"><div>' + names + '</div>'
            '<button class="follow-btn" type="button" aria-label="Follow this snake"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><use href="#i-bell"></use></svg></button></div>'
            '<div class="card-tags">' + tags + '</div>'
            '<div class="wish-row"><button class="wish-btn" type="button" aria-label="Want to see this snake"><span class="wish-off">&#9734; Want to see</span><span class="wish-on">&#9733; Want to see</span></button></div>'
            '<div class="card-bottom"><button class="note-btn" type="button" aria-label="Description: log the date and place you saw this"></button>'
            '<span class="photo-btn" role="button" tabindex="0" aria-label="Add your own photo"><button type="button" class="photo-btn-clear" aria-label="Remove photo">&times;</button></span>'
            '<button class="map-btn" type="button">See more info</button>'
            '<button class="seen-btn" type="button"><span class="lbl-mark">Mark Seen</span><span class="lbl-seen"><svg class="ic" width="13" height="13"><use href="#i-check"></use></svg> Seen</span></button></div></div>')


def card_index(s):
    """the app's own cards: {id: {attr: value}}"""
    out = {}
    for a in re.findall(r'<div class="card" ([^>]*)>', s):
        d = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', a)); out[d.get("id")] = d
    return out


def derive(sp, cards):
    """fill what a new card needs and the entry leaves out, ONLY from SnakeList's own cards (never guessed):
       name       the entry's "name" (a common name SnakeList uses) - else the card shows the scientific name
       type       genus majority among the app's cards, else family majority
       venomous   the entry's true/false, else genus majority, else family majority
       continents the continents the app's cards give for the entry's countries
       provinces  only 'CC:Name' places SnakeList already knows (the rest are dropped and reported)
    Returns (filled copy, [notes])."""
    sp = dict(sp); notes = []
    genus = sp["id"].split("-")[0]
    pool = [c for c in cards.values() if c.get("type") and "Fossil" not in c.get("type", "")]
    gen = [c for c in pool if c["id"].split("-")[0] == genus]
    fam = [c for c in pool if c.get("family") == sp.get("family")]
    def major(rows, key):
        cnt = {}
        for c in rows: cnt[c.get(key)] = cnt.get(c.get(key), 0) + 1
        return max(cnt, key=lambda k: (cnt[k], k)) if cnt else None
    if sp.get("type") not in TYPES:
        t = major(gen, "type") or major(fam, "type")
        if t: sp["type"] = t; notes.append("type %s from the %s" % (t, "genus" if gen else "family"))
    if not isinstance(sp.get("venomous"), bool):
        v = major(gen, "venomous") or major(fam, "venomous")
        if v is not None: sp["venomous"] = v == "1"; notes.append("venomous=%s from the %s" % (sp["venomous"], "genus" if gen else "family"))
    if not sp.get("continents") and sp.get("countries"):
        conts = []
        for country in sp["countries"]:
            cnt = {}
            for c in pool:
                cs = (c.get("countries") or "").split("|"); ks = [k for k in (c.get("continents") or "").split("|") if k]
                if cs == [country] and len(ks) == 1: cnt[ks[0]] = cnt.get(ks[0], 0) + 1
            if not cnt:  # no card lives only there: the continent most cards that include the country give
                for c in pool:
                    if country in (c.get("countries") or "").split("|"):
                        for k in (c.get("continents") or "").split("|"):
                            if k: cnt[k] = cnt.get(k, 0) + 1
            if cnt:
                k = max(cnt, key=cnt.get)
                if k not in conts: conts.append(k)
        if conts: sp["continents"] = conts
    if sp.get("provinces"):
        known = set()
        for c in pool: known.update(p for p in (c.get("provinces") or "").split("|") if p)
        keep = [p for p in sp["provinces"] if p in known]
        drop = [p for p in sp["provinces"] if p not in known]
        if drop: notes.append("dropped unknown place(s): " + ", ".join(drop))
        sp["provinces"] = keep
    return sp, notes


def check(sp, known_countries, needs_card):
    errs = []
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)+", sp.get("id") or ""): errs.append("bad id")
    if not sp.get("sci"): errs.append("no sci")
    elif sp.get("id") and sp["id"] != re.sub(r"[^a-z0-9]+", "-", sp["sci"].lower()).strip("-"): errs.append("id does not match sci")
    if sp.get("described") is not None and not valid_date(sp["described"]): errs.append("described %r is not a YYYY-MM-DD date (it will never count as new)" % sp["described"])
    doi = (sp.get("publication") or {}).get("doi")
    if doi and not re.fullmatch(r"10\.\d{4,9}/\S+", doi): errs.append("doi %r does not look like a DOI" % doi)
    if needs_card:
        if sp.get("type") not in TYPES: errs.append("needs a type, one of %s" % sorted(TYPES))
        if not sp.get("family"): errs.append("needs a family")
        if not isinstance(sp.get("venomous"), bool): errs.append("needs venomous true/false")
        if not sp.get("continents") or any(c not in CONTINENTS for c in sp["continents"]): errs.append("needs continents from %s" % sorted(CONTINENTS))
        if not sp.get("countries"): errs.append("needs countries")
        for c in sp.get("countries") or []:
            if c not in known_countries: errs.append("country %r is not one of the app's country names" % c)
        for p in sp.get("provinces") or []:
            if not re.fullmatch(r"[A-Z]{2}:.+", p): errs.append("province %r should look like 'CC:Name'" % p)
    return errs


def add_cards(s, new):
    if s.count(CARDS_END) != 1: sys.exit("could not find the end of the card list")
    old_n = s.count('<div class="card" ')
    s = s.replace(CARDS_END, "".join(CARD_INDENT + card_html(sp) for sp in new) + CARDS_END)
    total = s.count('<div class="card" ')
    # habitat bitsets: bit k = card k; the new cards get 0 bits and "n" becomes the card count
    tag = '<script type="application/json" id="habitat-data">'
    i = s.index(tag) + len(tag); j = s.index("</script>", i)
    t = s[i:j]; hab = json.loads(t); hn = hab["n"]
    if hn > old_n: sys.exit("habitat n (%d) is bigger than the card count (%d) - refusing to guess" % (hn, old_n))
    nbytes = (total + 7) // 8; repl = {}
    for sec in hab["sections"]:
        for h in sec[1]:
            b = bytearray(base64.b64decode(h[1]))
            for k in range(hn, len(b) * 8): b[k >> 3] &= ~(1 << (k & 7)) & 0xFF
            if len(b) < nbytes: b.extend(b"\0" * (nbytes - len(b)))
            repl[h[1]] = base64.b64encode(bytes(b)).decode()
    t2 = t.replace('{"n":%d,' % hn, '{"n":%d,' % total, 1)
    if t2 == t: sys.exit('could not find "n" in #habitat-data')
    for o, n in repl.items(): t2 = t2.replace('"%s"' % o, '"%s"' % n)
    assert json.loads(t2)["n"] == total
    return s[:i] + t2 + s[j:], old_n, total


def description_years(card_ids):
    """{id: year} from a reviewed account's authority, else data/authorities.json (the year in "(Author, 1804)")"""
    out = {}
    try: auth = json.load(open(os.path.join(ROOT, "data", "authorities.json"), encoding="utf-8"))
    except (OSError, ValueError): auth = {}
    for k, v in auth.items():
        if k.startswith("_") or k not in card_ids: continue
        m = re.search(r"(\d{4})\)?\s*$", str(v))
        if m: out[k] = int(m.group(1))
    for f in glob.glob(os.path.join(ROOT, "data", "species-info", "*.json")):
        d = json.load(open(f, encoding="utf-8"))
        m = re.search(r"(\d{4})\)?\s*$", str(d.get("authority") or ""))
        if m and d.get("id") in card_ids: out[d["id"]] = int(m.group(1))  # (the reviewed account wins)
    this_year = datetime.date.today().year
    return {k: y for k, y in sorted(out.items()) if 1700 <= y <= this_year}


def nf_block(species, card_ids):
    lens = build_adult_length.build()["species"]
    data = {"newsp": {sp["id"]: {"d": sp.get("described"), "a": sp.get("authority")} for sp in species if sp.get("id") in card_ids},
            "year": description_years(card_ids),
            "len": {k: [v["min_cm"], v["max_cm"]] for k, v in sorted(lens.items()) if k in card_ids}}
    return NF_TAG + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "</script>\n", data


def photos(species, refresh=False):
    """--photos: each entry's photo {imageUrl, credit, licence, pageUrl, file, cardCrop?, pageCrop?, typeSpecimen?}
       * downloads imageUrl once and keeps SnakeList's own copy at photo.file (WebP, at most 900 px wide; pageCrop
         [x0,y0,x1,y1] cuts out the panel that shows this species) - the species page shows it with credit + licence
       * a photo with cardCrop (a LIVE animal; never a preserved specimen) also becomes the card photo, through
         tools/import_photo_batch.py (540x360 tile + #photo-index credit "<credit>, <licence>")"""
    import csv, subprocess, tempfile
    from PIL import Image
    tmp = tempfile.mkdtemp(prefix="newsp-photos-"); rows, crops = [], {}
    for sp in species:
        ph = sp.get("photo") or {}
        if not ((ph.get("imageUrl") or (ph.get("pdf") and ph.get("pdfPage"))) and ph.get("file") and ph.get("credit") and ph.get("licence")): continue
        raw = os.path.join(tmp, sp["id"] + ".img"); out = os.path.join(ROOT, ph["file"])
        if ph.get("cardCrop") or refresh or not os.path.exists(out):
            if ph.get("imageUrl"):
                r = subprocess.run(["curl", "-sSfL", "--max-time", "60", "-o", raw, ph["imageUrl"]])
            else:  # a figure printed in the article PDF (e.g. Taprobanica): the largest image on page pdfPage
                pdf = os.path.join(tmp, sp["id"] + ".pdf")
                r = subprocess.run(["curl", "-sSfL", "--max-time", "120", "-o", pdf, ph["pdf"]])
                if not r.returncode:
                    r = subprocess.run(["pdfimages", "-j", "-f", str(ph["pdfPage"]), "-l", str(ph["pdfPage"]), pdf, os.path.join(tmp, sp["id"] + "-pg")])
                    imgs = sorted(glob.glob(os.path.join(tmp, sp["id"] + "-pg*")), key=os.path.getsize)
                    if r.returncode or not imgs: r = subprocess.CompletedProcess([], 1)
                    else: os.replace(imgs[-1], raw)
                    for f in glob.glob(os.path.join(tmp, sp["id"] + "-pg*")) + [pdf]:
                        if os.path.exists(f): os.remove(f)
            if r.returncode: print("  photo of %s: download failed - skipped" % sp["id"]); continue
        if refresh or not os.path.exists(out):
            im = Image.open(raw).convert("RGB")
            if ph.get("pageCrop"):
                x0, y0, x1, y1 = ph["pageCrop"]; w, h = im.size
                im = im.crop((round(x0 * w), round(y0 * h), round(x1 * w), round(y1 * h)))
            if im.width > 900: im = im.resize((900, round(im.height * 900 / im.width)), Image.LANCZOS)
            os.makedirs(os.path.dirname(out), exist_ok=True); im.save(out, "WEBP", quality=80, method=6)
            print("  saved " + ph["file"])
        if ph.get("cardCrop") and not ph.get("typeSpecimen"):
            rows.append({"scientific_name": sp["sci"], "action": "add", "file": raw, "width": "", "height": "", "credit": ph["credit"],
                         "license": ph["licence"], "license_url": "", "source": ph.get("pageUrl") or ph.get("imageUrl") or ph.get("pdf"), "reason": "new species"})
            crops[sp["sci"]] = ph["cardCrop"]
    if rows:
        with open(os.path.join(tmp, "photo_changes.csv"), "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
        json.dump(crops, open(os.path.join(tmp, "crops.json"), "w"))
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "import_photo_batch.py"), tmp, "--crops", os.path.join(tmp, "crops.json")], check=True)
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "photo_licences.py")], check=True)
    for f in glob.glob(os.path.join(tmp, "*")): os.remove(f)
    os.rmdir(tmp)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--app", default=os.path.join(ROOT, "snakelist-synced.html"))
    ap.add_argument("--json", default=os.path.join(ROOT, "data", "new-species.json"))
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--photos", action="store_true", help="also download the entries' photos (species page copy + live-animal card photo)")
    ap.add_argument("--refresh-photos", action="store_true", help="with --photos: remake the species-page copies too")
    ap.add_argument("--only", default="", help="with --photos: only these ids (comma-separated), so other species' photos are not re-imported")
    a = ap.parse_args()
    s = open(a.app, encoding="utf-8").read()
    doc = json.load(open(a.json, encoding="utf-8"))
    species = doc.get("species") or []
    existing = set(re.findall(r'<div class="card" data-id="([^"]+)"', s))
    cards = card_index(s); derived = []
    known = set(json.loads(re.search(r"var ISO = (\{.*?\});", s).group(1)))
    errs, new, ids = [], [], set()
    for sp in species:
        if sp.get("id") in ids: errs.append("%s: listed twice" % sp.get("id")); continue
        ids.add(sp.get("id"))
        if sp.get("id") not in existing and sp.get("id") and sp.get("sci"):
            sp, notes = derive(sp, cards)
            if notes: derived.append("%s: %s" % (sp["id"], "; ".join(notes)))
        e = check(sp, known, sp.get("id") not in existing)
        if e: errs.append("%s: %s" % (sp.get("id"), "; ".join(e)))
        elif sp["id"] not in existing: new.append(sp)
    if errs: sys.exit("data/new-species.json has problems - nothing written:\n  " + "\n  ".join(errs))
    old_n = total = s.count('<div class="card" ')
    if new: s, old_n, total = add_cards(s, new)
    # cards this tool made earlier without the red Venomous tag get it (data-venomous="1" and the tag must agree)
    for sp in species:
        m = re.search(r'<div class="card" data-id="%s"[^\n]*' % re.escape(sp.get("id") or "-"), s)
        if m and ' data-venomous="1"' in m.group(0) and VENOM_TAG not in m.group(0):
            line = re.sub(r'(<div class="card-tags">(?:(?!</div>).)*)</div>', lambda t: t.group(1) + VENOM_TAG + "</div>", m.group(0), count=1)
            s = s[:m.start()] + line + s[m.end():]
    card_ids = set(re.findall(r'<div class="card" data-id="([^"]+)"', s))
    block, data = nf_block(species, card_ids)
    i = s.find(NF_TAG)
    if i >= 0: s = s[:i] + block + s[s.index("</script>\n", i) + len("</script>\n"):]
    else:
        if s.count(NF_BEFORE) != 1: sys.exit("could not find #habitat-data")
        s = s.replace(NF_BEFORE, block + NF_BEFORE)
    print("new species: %d listed, %d new card(s)%s; years for %d species; sourced length for %d species" % (
        len(species), len(new), (" (cards %d -> %d: %s)" % (old_n, total, ", ".join(x["id"] for x in new))) if new else "",
        len(data["year"]), len(data["len"])))
    for d in derived: print("  " + d)
    if a.dry_run: print("dry run - nothing written"); return
    with open(os.path.join(ROOT, "data", "adult-length.json"), "w", encoding="utf-8") as f:
        json.dump(build_adult_length.build(), f, ensure_ascii=False, indent=1); f.write("\n")
    with open(a.app, "w", encoding="utf-8") as f: f.write(s)
    if a.photos:
        only = {x.strip() for x in a.only.split(",") if x.strip()}
        photos([sp for sp in species if not only or sp.get("id") in only], a.refresh_photos)
    print("wrote " + os.path.relpath(a.app, ROOT) + " - now run: python3 build-site.py")


if __name__ == "__main__":
    main()
