"""SnakeList's icon set, from one vector master (v6.98).

    python3 tools/make_favicons.py            favicon.svg + every PNG / ICO size (needs node + Playwright for the PNGs)
    python3 tools/make_favicons.py --svg      only favicon.svg

The master, favicon.svg, holds four drawings of the same S and picks one by the size it is drawn at (an SVG used as an
image is its own viewport, so a media query inside it sees the icon's own size). Since 25 Dec 2026 (D22-LOGO, approved
by Eduardo) they are drawn by tools/icon_s.py: a hand-placed 16 px drawing (brand/snakelist-icon-16.txt), a smooth 32 px
S with a 2 x 2 pixel eye, the logo S with softer markings at 48 / 96, and the full logo S from 100 px up - all with a
smaller, natural eye (the v6.98 small drawing made it about half the head's width). The wordmark logo is not touched.
In dark mode (prefers-color-scheme) a lighter rim keeps the dark-green tile from melting into a dark tab strip.

Outputs (the names the pages already use are kept, so no page has to change):
  favicon.svg                      the master (browsers that take SVG icons)
  favicon.ico                      16 + 32 + 48
  app/favicon-16.png, -32.png;  app/favicon-48-b.png, -96-b.png
  app/icon-light-s.svg             the S on the light tile (the species pages' header)
  app/apple-touch-icon-b.png       180, full square (iOS rounds it itself)
  app/icon-192-b.png, -512-b.png   PWA "any";  app/icon-maskable-512-b.png   PWA "maskable" (mark inside the 80 % safe circle)
Christmas (the same drawings + the Santa hat, tools/christmas_art; 16 px: brand/snakelist-icon-16-xmas.txt): xmas_master(), which tools/build-christmas.py
writes to christmas/xmas-icon.svg; the Christmas PNGs are drawn by tools/christmas-icons.js and
tools/app-icons-xmas.js from christmas/xmas-icon.svg (run after build-christmas.py).
"""
import json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import christmas_art as art

BIG_SRC = os.path.join(ROOT, "brand", "snakelist-icon.svg")
GREEN = "#66c75c"


def _balanced(s, start, tag="g"):
    """the end of the element that starts at s[start] (counting nested <tag> / </tag>)"""
    depth = 0
    for m in re.finditer(r"<%s[\s>]|</%s>" % (tag, tag), s[start:]):
        depth += -1 if m.group(0).startswith("</") else 1
        if depth == 0:
            return start + m.end()
    raise ValueError("unbalanced")


DEFS = ('<defs><radialGradient id="gB" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#2a7049"/>'
        '<stop offset="1" stop-color="#164229"/></radialGradient></defs>')
TILE = '<rect width="512" height="512" rx="96" fill="url(#gB)"/>'
RIM = '<rect class="rim" x="5" y="5" width="502" height="502" rx="91" fill="none" stroke="#a9e3a0" stroke-width="10" stroke-opacity=".16"/>'


def master():
    """favicon.svg: the tile, the rim and the four size drawings of the S (tools/icon_s.py)"""
    import icon_s
    return icon_s.master()


def _with_hat(mark, hat, k, down):
    """the S a little smaller and lower on the tile so the hat has room, the hat in its head's own coordinates"""
    def shrink(m):
        x, y, w, h = (float(v) for v in m.groups())
        return '<svg x="%.2f" y="%.2f" width="%.2f" height="%.2f"' % (x + w * (1 - k) / 2, y + h * (1 - k) + down, w * k, h * k)
    mark = re.sub(r'^<svg x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"', shrink, mark, 1)
    i = mark.find('<g class="snake-head"'); j = _balanced(mark, i) - 4
    return mark[:j] + hat + mark[j:]


def xmas_master():
    """christmas/xmas-icon.svg (written by tools/build-christmas.py): the same drawings with the Santa hat"""
    import icon_s
    return icon_s.master(xmas=True)


def write_svgs():
    import icon_s
    open(os.path.join(ROOT, "favicon.svg"), "w", encoding="utf-8").write(master())
    light = icon_s.light_s()   # (reads the light tile from the file it replaces: made before the file is opened)
    open(os.path.join(ROOT, "app", "icon-light-s.svg"), "w", encoding="utf-8").write(light)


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
