"""SnakeList's icon set, from one vector master (v6.98).

    python3 tools/make_favicons.py            favicon.svg + every PNG / ICO size (needs node + Playwright for the PNGs)
    python3 tools/make_favicons.py --svg      only favicon.svg

The master, favicon.svg, holds two drawings of the same mark and picks one by the size it is drawn at (an SVG used as an
image is its own viewport, so a media query inside it sees the icon's own size):
  - 48 px and up: the SnakeList S as in the logo (brand/snakelist-icon.svg - the snake, its markings, eye, tongue)
  - up to 40 px (browser tabs, bookmarks, 16 / 32 px): a hand-tuned small mark (brand/snakelist-icon-small.svg): a
    thicker body without the markings (at 16 px they only turned the S into a blur), a bigger head and eye, the S
    filling more of the tile, so the snake still reads as an S with a head at 16 px
In dark mode (prefers-color-scheme) a lighter rim keeps the dark-green tile from melting into a dark tab strip.

Outputs (the names the pages already use are kept, so no page has to change):
  favicon.svg                      the master (browsers that take SVG icons)
  favicon.ico                      16 + 32 (small mark) + 48 (logo mark)
  app/favicon-16.png, -32.png      small mark;  app/favicon-48-b.png, -96-b.png   logo mark
  app/apple-touch-icon-b.png       180, full square (iOS rounds it itself)
  app/icon-192-b.png, -512-b.png   PWA "any";  app/icon-maskable-512-b.png   PWA "maskable" (mark inside the 80 % safe circle)
Christmas (the same master + the Santa hat, tools/christmas_art.soft_hat): xmas_master(), which tools/build-christmas.py
writes to christmas/xmas-icon.svg; the Christmas PNGs are drawn by tools/christmas-icons.js and
tools/app-icons-xmas.js from christmas/xmas-icon.svg (run after build-christmas.py).
"""
import json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import christmas_art as art

BIG_SRC = os.path.join(ROOT, "brand", "snakelist-icon.svg")
SMALL_SRC = os.path.join(ROOT, "brand", "snakelist-icon-small.svg")
GREEN = "#66c75c"


def _balanced(s, start, tag="g"):
    """the end of the element that starts at s[start] (counting nested <tag> / </tag>)"""
    depth = 0
    for m in re.finditer(r"<%s[\s>]|</%s>" % (tag, tag), s[start:]):
        depth += -1 if m.group(0).startswith("</") else 1
        if depth == 0:
            return start + m.end()
    raise ValueError("unbalanced")


def _mark(src):
    """the nested <svg> that draws the snake (everything inside the tile)"""
    s = open(src, encoding="utf-8").read()
    a = s.find("<svg", 5)
    return s[a:_balanced(s, a, "svg")]


def big_mark():
    # the logo's S (with its tongue: the wider viewBox), at the favicon's size on the tile
    m = _mark(BIG_SRC)
    w, h = 427.86 * 148.0 / 141.5, 446.0
    return re.sub(r'^<svg x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+"',
                  '<svg x="%.2f" y="39.46" width="%.2f" height="%.2f"' % ((512 - w) / 2 + 4, w, h), m)


def small_mark():
    m = _mark(SMALL_SRC)
    # no markings: find the clip group that holds the blotches and drop it
    i = m.find('<g clip-path="url(#yB-clip)"><g fill="#173d27"')
    if i >= 0:
        m = m[:i] + m[_balanced(m, i):]
    # a thicker body (the same green round its edge), a fuller head, a bigger eye
    m = m.replace('<path class="snake-body" fill="%s"' % GREEN,
                  '<path class="snake-body" fill="%s" stroke="%s" stroke-width="9" stroke-linejoin="round"' % (GREEN, GREEN), 1)
    m = re.sub(r'(<g class="snake-head"[^>]*><path d="[^"]+" fill="%s")' % GREEN, r'\1 stroke="%s" stroke-width="2.6"' % GREEN, m, count=1)
    m = m.replace('r="7.14" fill="#123320"', 'r="7.9" fill="#0d2818"')
    # the line where the head meets the neck, darker and wider: at 16 px it is what keeps the head apart from the S
    m = m.replace('stroke="#123320" stroke-opacity="0.8" stroke-width="5.40"', 'stroke="#0f2c1b" stroke-opacity="1" stroke-width="10"')
    # the S bigger on the tile (it was 84 % of it)
    h = 476.0; w = h * 141.5 / 147.5
    return re.sub(r'^<svg x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+"',
                  '<svg x="%.2f" y="%.2f" width="%.2f" height="%.2f"' % ((512 - w) / 2 - 2, (512 - h) / 2 + 2, w, h), m)


STYLE = ('<style>.t-s{display:none}@media (max-width:40px){.t-b{display:none}.t-s{display:inline}}'
         # (24-40 px: a little less extra weight on the body than at 16 px)
         '@media (min-width:24px){.t-s .snake-body{stroke-width:5px}}'
         '@media (prefers-color-scheme:dark){.rim{stroke-opacity:.34}}</style>')
DEFS = ('<defs><radialGradient id="gB" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#2a7049"/>'
        '<stop offset="1" stop-color="#164229"/></radialGradient></defs>')
TILE = '<rect width="512" height="512" rx="96" fill="url(#gB)"/>'
RIM = '<rect class="rim" x="5" y="5" width="502" height="502" rx="91" fill="none" stroke="#a9e3a0" stroke-width="10" stroke-opacity=".16"/>'


def master(hat_big="", hat_small="", snow_big=""):
    """favicon.svg (and, with a hat, the Christmas icon): the tile, the rim, both drawings of the S"""
    b, s = big_mark(), small_mark()
    if hat_big:
        b = _with_hat(b, hat_big, .88, -6)
        if snow_big:
            k = b.rfind("</svg>"); b = b[:k] + '<path d="%s" fill="#fff" opacity=".96"/>' % snow_big + b[k:]
    if hat_small:
        s = _with_hat(s, hat_small, .84, 6)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' + STYLE + DEFS + TILE + RIM
            + '<g class="t-b">' + b + '</g><g class="t-s">' + s + '</g></svg>')


def _with_hat(mark, hat, k, down):
    """the S a little smaller and lower on the tile so the hat has room, the hat in its head's own coordinates"""
    def shrink(m):
        x, y, w, h = (float(v) for v in m.groups())
        return '<svg x="%.2f" y="%.2f" width="%.2f" height="%.2f"' % (x + w * (1 - k) / 2, y + h * (1 - k) + down, w * k, h * k)
    mark = re.sub(r'^<svg x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"', shrink, mark, 1)
    i = mark.find('<g class="snake-head"'); j = _balanced(mark, i) - 4
    return mark[:j] + hat + mark[j:]


def xmas_master():
    h = art.LOGO_HAT2
    big = art.logo_hat_at(h["cx"], h["cy"], h["width"], h["angle"], prefix="xfb")
    # small sizes: a bigger hat, no fur / cloth texture (they would be noise at 16 px), soft shading kept
    small = ('<g transform="translate(-12 -17.5) rotate(-14) scale(.44)"><defs>%s</defs>%s</g>'
             % (art.soft_hat_defs("xfs", 0, "soft"), art.soft_hat("xfs", 1.0, 0, 1.15, 1.15, detail="soft")))
    body = re.search(r'class="snake-body"[^>]*\bd="([^"]+)"', open(BIG_SRC, encoding="utf-8").read())
    snow = art.logo_snow(body.group(1)) if body else ""
    return master(big, small, snow)


def write_svgs():
    open(os.path.join(ROOT, "favicon.svg"), "w", encoding="utf-8").write(master())


def full_bleed(svg):
    """the square versions (apple-touch, PWA "any" / "maskable"): no rounded corners, no rim"""
    return svg.replace(TILE, '<rect width="512" height="512" fill="url(#gB)"/>').replace(RIM, "")


def app_tile(svg):
    """the home-screen / installed-app square: full bleed, the S at 90 % so it keeps the room it had round it"""
    return full_bleed(svg).replace('<g class="t-b">', '<g class="t-b" transform="translate(25.6 25.6) scale(.9)">', 1)


def maskable(svg):
    sq = full_bleed(svg)
    a = sq.find('<g class="t-b">')
    return sq[:a] + '<g transform="translate(51.2 51.2) scale(.8)">' + sq[a:-6] + "</g></svg>"


def render(jobs):
    """[(svg text, out png, size, opaque?)] with Chromium, each SVG drawn as an <img> (so its media queries see its size)"""
    with tempfile.TemporaryDirectory() as td:
        spec = []
        for n, (svg, out, size, opaque) in enumerate(jobs):
            p = os.path.join(td, "%d.svg" % n); open(p, "w", encoding="utf-8").write(svg)
            spec.append([p, out, size, opaque])
        js = os.path.join(td, "jobs.json"); json.dump(spec, open(js, "w"))
        subprocess.run(["node", os.path.join(ROOT, "tools", "render-icons.js"), js], check=True, timeout=300)


def main():
    write_svgs()
    if "--svg" in sys.argv:
        return
    fav = open(os.path.join(ROOT, "favicon.svg"), encoding="utf-8").read()
    A = lambda f: os.path.join(ROOT, "app", f)
    render([(fav, A("favicon-16.png"), 16, False), (fav, A("favicon-32.png"), 32, False),
            (fav, A("favicon-48-b.png"), 48, False), (fav, A("favicon-96-b.png"), 96, False),
            (app_tile(fav), A("apple-touch-icon-b.png"), 180, True),
            (app_tile(fav), A("icon-192-b.png"), 192, True), (app_tile(fav), A("icon-512-b.png"), 512, True),
            (maskable(fav), A("icon-maskable-512-b.png"), 512, True)])
    from PIL import Image
    # (Chromium's screenshots are not packed tightly: the same pictures, saved again, are about half the size; the
    # Christmas app icons too, when tools/app-icons-xmas.js has drawn them)
    for f in os.listdir(os.path.join(ROOT, "app")):
        if f.endswith(("-b.png", "-xmas.png")) or f in ("favicon-16.png", "favicon-32.png"):
            Image.open(A(f)).save(A(f), optimize=True)
    ims = [Image.open(A("favicon-%d.png" % n)).convert("RGBA") for n in (16, 32)] + [Image.open(A("favicon-48-b.png")).convert("RGBA")]
    ims[2].save(os.path.join(ROOT, "favicon.ico"), format="ICO", sizes=[(16, 16), (32, 32), (48, 48)], append_images=ims[:2])
    print("favicon.svg, favicon.ico, app/favicon-16/32/48/96, apple-touch-icon, icon-192/512, maskable-512")


if __name__ == "__main__":
    main()
