#!/usr/bin/env python3
"""Write docs/photo-permission-messages.md: one ready-to-send message per photographer, listing all of their photos that
still wait for permission (data/photo-permissions.json, "permission": "needed"), to send on iNaturalist (Message button
on the photographer's profile). The wording is the template in docs/PHOTO-PERMISSIONS.md.

    python3 tools/permission_messages.py

Run it again after any photo is replaced or a permission is granted; the file is rewritten from the data each time.
"""
import collections, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PERM = os.path.join(ROOT, "data", "photo-permissions.json")
APP = os.path.join(ROOT, "snakelist-synced.html")
OUT = os.path.join(ROOT, "docs", "photo-permission-messages.md")


def main():
    perm = json.load(open(PERM, encoding="utf-8"))
    app = open(APP, encoding="utf-8").read()
    names = {}
    for m in re.finditer(r'<div class="card[^"]*" data-id="([^"]+)"[^>]*?data-name="([^"]*)"', app):
        names[m.group(1)] = m.group(2).replace("&#39;", "'").replace("&amp;", "&")
    del app
    groups = collections.OrderedDict()
    for sid, p in sorted(perm.items()):
        if p.get("permission", "needed") != "needed" or ":" in sid: continue
        key = p.get("login") or ("~" + (p.get("author") or "unknown"))
        groups.setdefault(key, []).append((sid, p))
    order = sorted(groups, key=lambda k: (k.startswith("~"), -len(groups[k]), k.lower()))
    n_photos = sum(len(v) for v in groups.values())
    L = ["# Permission requests, ready to send", "",
         "One message per photographer, listing **all** of their photos that SnakeList would like to keep (written by "
         "`tools/permission_messages.py` from `data/photo-permissions.json`; run it again after any change).", "",
         "**%d photos from %d photographers.** Photographers with an iNaturalist account come first (most photos first); "
         "the ones without a known account are at the end." % (n_photos, len(groups)), "",
         "How to send one:", "",
         "1. Open the photographer's iNaturalist profile (the link under their name) while signed in to iNaturalist.",
         "2. Click **Message** (on the profile page), paste the subject and the message, put your name at the end, and send.",
         "3. When they answer **yes**, write `\"permission\": \"granted <date>\"` for each of their species in "
         "`data/photo-permissions.json`, then run `python3 tools/photo_licences.py`, `python3 tools/permission_messages.py` "
         "and `python3 build-site.py` (the species pages then get their ads back). If they say **no**, the photo has to come "
         "off (tell the person working on the code).", "",
         "iNaturalist limits how many messages a new account can send per day: a few per day is fine.", ""]
    for k in order:
        rows = groups[k]
        who = rows[0][1].get("author") or k.lstrip("~")
        login = rows[0][1].get("login")
        first = who.split()[0] if " " in who.strip() else who
        L.append("---"); L.append("")
        if login:
            L.append("## %s ([%s](https://www.inaturalist.org/people/%s)) - %d photo%s" % (who, login, login, len(rows), "" if len(rows) == 1 else "s"))
        else:
            L.append("## %s (no iNaturalist account recorded) - %d photo%s" % (who, len(rows), "" if len(rows) == 1 else "s"))
            L.append(""); L.append("*Find them through the photo link below (the photo page names the observer), or skip this one if the photo has no link.*")
        L.append("")
        lic = sorted({r[1].get("licence", "CC BY-NC") for r in rows})
        lst = []
        for sid, p in rows:
            sci = sid.replace("-", " ").capitalize()
            nm = names.get(sid, "")
            label = "%s (%s)" % (nm, sci) if nm and nm.lower() != sci.lower() else sci
            link = p.get("observation") or p.get("photo") or ""
            lst.append("- %s: %s" % (label, link or "(no link recorded)"))
        one = len(rows) == 1
        L.append("**Subject:** Permission to use your snake photo%s on SnakeList" % ("" if one else "s"))
        L.append("")
        L.append("```text")
        L.append("Hi %s," % first)
        L.append("")
        if one:
            L.append("I help my son run SnakeList (https://snakelist.com), a free website about all the world's snake species, made for snake fans and kids. We love your photo of the %s:" % lst[0][2:].split(": ")[0])
            L.append(lst[0].split(": ", 1)[1])
        else:
            L.append("I help my son run SnakeList (https://snakelist.com), a free website about all the world's snake species, made for snake fans and kids. We love these photos of yours:")
            L.append("")
            L.extend(lst)
        L.append("")
        L.append("We would like to show %s on %s page on SnakeList, with your name as the photographer and a link back to your observation. "
                 "The site carries some ads to pay for its costs, and the licence (%s) does not allow that without your OK. "
                 "Would you be happy for SnakeList to use %s, with credit? (If you prefer, changing the licence on iNaturalist to CC BY would also work.)"
                 % ("it" if one else "them", "that species'" if one else "each species'", " / ".join(lic), "it" if one else "them"))
        L.append("")
        L.append("If you would rather we did not use %s, that is completely fine. Just say so and we will take %s down." % ("it" if one else "some or all of them", "it" if one else "them"))
        L.append("")
        L.append("Thank you very much!")
        L.append("<your name>, for SnakeList")
        L.append("```")
        L.append("")
    open(OUT, "w", encoding="utf-8").write("\n".join(L))
    print("%d photos, %d photographers -> %s" % (n_photos, len(groups), os.path.relpath(OUT, ROOT)))


if __name__ == "__main__":
    main()
