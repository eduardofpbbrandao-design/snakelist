"""v7.06: the Reproduction and Poison facts on the species pages (used by build_species.py).

Everything comes from data/sci-status.json (tools/sci_status.py): the value, whether it is known for the species itself
or only estimated from its relatives, and the sources - which are added to the page's numbered reference list.
Each value links to the checklist filtered by it (../?f=<chip id>, the same links as the venom tags).
Nothing is shown as known when the data says "unknown".
"""
import html as H
import json
import os
import re
import urllib.parse

_D = {}
CHIP = {"eggs": "chip-eggs", "live": "chip-live", "both": "chip-eggs", "unknown": "chip-repro-unk",
        "poisonous": "chip-poison", "non-poisonous": "chip-nonpoison"}
LABEL = {"eggs": "Lays eggs", "live": "Gives birth to live young", "both": "Lays eggs or gives birth to live young"}


def data():
    if not _D:
        try:
            with open("data/sci-status.json", encoding="utf8") as f: _D.update(json.load(f))
        except (OSError, ValueError):
            _D.update({"species": {}, "_sources": {}})
    return _D


def rec(cid):
    return data().get("species", {}).get(cid) or {}


def _sci(c):
    return c.get("sci") or (c["id"].split("-")[0].capitalize() + " " + "-".join(c["id"].split("-")[1:]))


def _keys(R, c, srcs):
    """this species' sources for a fact, added to the page's reference list; returns the keys for R.cite()"""
    out = []
    for s in srcs or []:
        if s == "acct": continue  # SnakeList's own account: cited through its own sources by the caller
        if s == "rdb":
            g, _, sp = _sci(c).partition(" ")
            R.add("sci-rdb", {"title": "%s - species account (Reproduction)" % _sci(c), "publisher": "The Reptile Database",
                              "url": "https://reptile-database.reptarium.cz/species?" + urllib.parse.urlencode({"genus": g, "species": sp})})
            out.append("sci-rdb")
        elif s in data().get("_sources", {}):
            R.add("sci-" + s, data()["_sources"][s]); out.append("sci-" + s)
    return out


def _a(rel, chip, text, cls=""):
    return '<a%s href="%s?f=%s">%s</a>' % (' class="%s"' % cls if cls else "", rel, chip, text)


def repro_fact(c, R, acct_fact=None, acct_src=None, rel="../"):
    """the 'Reproduction' key fact: the mode as a link to that filter + sources; None when unknown (the page's usual
    'no verified source' line then covers it). acct_fact: the species account's own reproduction words (e.g. clutch size)"""
    r = rec(c["id"]).get("repro") or {}
    v = r.get("value")
    if v not in LABEL: return None
    keys = list(acct_src or []) if "acct" in (r.get("src") or []) else []
    keys += _keys(R, c, r.get("src"))
    out = _a(rel, CHIP[v], LABEL[v]) + R.cite(keys)
    if acct_fact:
        rest = re.sub(r"^(?:lays eggs|gives birth to live young|live young)\s*[,;:]?\s*", "", acct_fact.strip(), flags=re.I)
        if rest and rest != acct_fact.strip(): out += " <small>&middot; %s</small>" % H.escape(rest)
        elif rest: out += " <small>&middot; %s</small>" % H.escape(rest[0].upper() + rest[1:])
    if r.get("level") == "genus":
        out += " <small>(estimated from its close relatives, not yet observed in this species)</small>"
    return out


def repro_html(c, R, acct_src=None, rel="../"):
    """a paragraph for the Reproduction section: the mode in plain words, the ovoviviparous note only where the source
    uses that word, and how sure it is"""
    r = rec(c["id"]).get("repro") or {}
    v = r.get("value")
    if v not in LABEL: return ""
    keys = (list(acct_src or []) if "acct" in (r.get("src") or []) else []) + _keys(R, c, r.get("src"))
    word = {"eggs": "It is <b>oviparous</b>: the mother lays eggs, and the young hatch outside her body.",
            "live": "It is <b>viviparous</b>: the young develop inside the mother and are born alive.",
            "both": "It is <b>reproductively bimodal</b>: some populations lay eggs and others give birth to live young."}[v]
    out = '<p class="sp-sci-r"><b>How it reproduces:</b> %s%s</p>' % (word, R.cite(keys) if keys else "")
    if r.get("ovo"):
        out += ('<p class="sp-note">%s <i>ovoviviparous</i>, an older word for snakes whose young develop inside thin '
                'egg membranes in the mother and are born alive. On SnakeList that counts as live young.</p>' % (
                    "The Reptile Database calls it" if r["ovo"] == "rdb" else "Its account says the eggs hatch inside the mother &mdash; what older books call"))
    if r.get("level") == "genus":
        out += ('<p class="sp-note">This is an estimate made from its close relatives in a global study of reproduction in lizards and snakes '
                '(Zimin et al. 2022), as listed by The Reptile Database &mdash; it has not yet been observed in this species.</p>')
    out += '<p class="sp-note">%s</p>' % _a(rel, CHIP[v], "See every snake that %s" % ("lays eggs" if v == "eggs" else "gives birth to live young" if v == "live" else "lays eggs"))
    return out


def poison_fact(c, R, rel="../"):
    """the 'Poison' key fact, only when SnakeList's data says either way"""
    p = rec(c["id"]).get("poison") or {}
    v = p.get("value")
    if v not in ("poisonous", "non-poisonous"): return None
    keys = _keys(R, c, p.get("src"))
    if v == "poisonous":
        return _a(rel, CHIP[v], "Poisonous") + R.cite(keys) + " <small>&middot; toxins in its body can harm an animal that eats it</small>"
    return _a(rel, CHIP[v], "Non-poisonous") + R.cite(keys) + " <small>&middot; no toxins reported in its body</small>"


def poison_html(c, R, rel="../"):
    """the Poison part of the Venom and safety section: what is known, its sources, and why venom and poison differ"""
    p = rec(c["id"]).get("poison") or {}
    v = p.get("value")
    keys = _keys(R, c, p.get("src"))
    note = H.escape(p.get("note") or "")
    venom = c.get("venom")
    if v == "poisonous":
        head = "<b>Poisonous.</b> %s%s" % (note, R.cite(keys))
        both = (" It is also venomous: its bite can deliver venom, while its body holds a separate, defensive poison."
                if venom else " It is not venomous: being poisonous is about what is in its body, not about its bite.")
        body = '<p>%s%s</p>' % (head, both)
    elif v == "non-poisonous":
        body = '<p><b>Non-poisonous.</b> %s%s</p>' % (note, R.cite(keys))
    else:
        body = ('<p><b>Poisonous or not: unknown.</b> %s%s</p>' % (note or "No source checked yet.", R.cite(keys) if keys else ""))
    return ('<h3>Poison</h3>' + body +
            '<p class="sp-note">Venomous means it makes venom and delivers it with a bite; poisonous means toxins in its body harm an animal that eats '
            'it or bites into it. They are not opposites &mdash; a snake can be both, one or neither. %s</p>' % _a(rel, CHIP.get(v, "chip-poison"),
            "See the poisonous snakes" if v != "non-poisonous" else "See the snakes checked as non-poisonous"))
