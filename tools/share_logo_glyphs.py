#!/usr/bin/env python3
"""The opening logo's letters as outlines, for the "Share my sightings" picture.

The picture draws SnakeList's logo as one SVG image onto a canvas. Inside an SVG used as an image the page's web
fonts are not available (or arrive too late), so the letters would fall back to another typeface. This script reads
the logo's own built-in font ('SL Mark' - EB Garamond, only the letters of "SnakeList", embedded in
snakelist-synced.html as a base64 woff2), makes the weights the logo uses (600 for "nake", 500 for "List") from its
weight axis, and writes each letter's outline (SVG path data, font units, y up) and advance into the page between
the markers /*SL_GLYPHS*/ ... /*/SL_GLYPHS*/ as window.SL_MARK_GLYPHS = {upm, w: {600: {ch: [adv, d]}, ...}}.

The font's built-in subset has no lower-case "s" (U+73), so on the page that one letter comes from EB Garamond itself
(Google Fonts, the next font in the logo's list); the script takes it from there too (downloaded when it runs).

Run it after changing the font:  python3 tools/share_logo_glyphs.py   (then python3 build-site.py)
"""
import base64, io, json, re, sys, urllib.request
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.varLib import instancer

PAGE = "snakelist-synced.html"
WEIGHTS = (500, 600)  # "List" and "nake"


WORD = "SnakeList"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"


def eb_garamond():
    """EB Garamond's latin woff2 from Google Fonts (the font the page falls back to for letters SL Mark lacks)."""
    css = urllib.request.urlopen(urllib.request.Request(
        "https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400..800&display=swap", headers={"User-Agent": UA}), timeout=30).read().decode()
    m = re.search(r"/\* latin \*/\s*@font-face\s*{[^}]*?src:\s*url\((https://[^)]+\.woff2)\)", css)
    if not m:
        raise RuntimeError("no latin EB Garamond in the Google Fonts CSS")
    return urllib.request.urlopen(urllib.request.Request(m.group(1), headers={"User-Agent": UA}), timeout=30).read()


def glyphs(raw, wt, chars):
    f = TTFont(io.BytesIO(raw))
    if "fvar" in f:
        axes = {a.axisTag: a for a in f["fvar"].axes}
        if "wght" in axes:
            f = instancer.instantiateVariableFont(f, {"wght": max(axes["wght"].minValue, min(axes["wght"].maxValue, wt))})
    gs, cmap, hmtx, upm = f.getGlyphSet(), f.getBestCmap(), f["hmtx"], f["head"].unitsPerEm
    d = {}
    for ch in chars:
        name = cmap.get(ord(ch))
        if not name:
            continue
        pen = SVGPathPen(gs, lambda v: ("%.1f" % v).rstrip("0").rstrip("."))
        gs[name].draw(pen)
        d[ch] = [hmtx[name][0], pen.getCommands(), upm]
    return d


def main():
    page = open(PAGE, encoding="utf-8").read()
    m = re.search(r"font-family: 'SL Mark';[^}]*?url\(data:font/woff2;base64,([A-Za-z0-9+/=]+)\)", page)
    if not m:
        sys.exit("SL Mark font not found in " + PAGE)
    raw = base64.b64decode(m.group(1))
    chars = sorted(set(WORD))
    out = {"upm": 1000, "w": {}}
    eb = None
    for wt in WEIGHTS:
        d = glyphs(raw, wt, chars)
        missing = [c for c in chars if c not in d]
        if missing:
            if eb is None:
                eb = eb_garamond()
            d.update(glyphs(eb, wt, missing))
        # every letter in units of 1000 per em (each [advance, path, unitsPerEm] scaled to 1000)
        for ch, (adv, path, upm) in d.items():
            if upm != 1000:
                k = 1000.0 / upm
                path = re.sub(r"-?\d+(?:\.\d+)?", lambda n: ("%.1f" % (float(n.group()) * k)).rstrip("0").rstrip("."), path)
                adv = round(adv * k, 1)
            d[ch] = [adv, path]
        out["w"][str(wt)] = d
    js = "window.SL_MARK_GLYPHS=" + json.dumps(out, separators=(",", ":")) + ";"
    block = "/*SL_GLYPHS*/" + js + "/*/SL_GLYPHS*/"
    if "/*SL_GLYPHS*/" in page:
        page2 = re.sub(r"/\*SL_GLYPHS\*/.*?/\*/SL_GLYPHS\*/", lambda _: block, page, flags=re.S)
    else:
        sys.exit("marker /*SL_GLYPHS*/ ... /*/SL_GLYPHS*/ not found in " + PAGE)
    if page2 != page:
        open(PAGE, "w", encoding="utf-8").write(page2)
    print("SL_MARK_GLYPHS: %d weights, letters %s, %d bytes" % (len(WEIGHTS), "".join(sorted(out["w"][str(WEIGHTS[0])])), len(js)))


if __name__ == "__main__":
    main()
