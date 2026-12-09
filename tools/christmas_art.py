"""Artwork for the Christmas preview, drawn as SVG by code (no outside images, so nothing to license).

  corner(side)   pine branches for an upper corner of the opening cover, with a string of
                 warm-white fairy lights and a few red and gold baubles
  sprig()        the small pine sprig with two berries that sits at the end of the wordmark
  HAT, hat_at()  the Santa hat (logo snake, the cover photo's snake, the species icons)
  STOCKING       the logo's tick dressed as a Christmas stocking (still the tick's own shape)
  logo_snow()    the snow lying on top of the logo's S (the letters' snow is measured on the page by xmas.js)
  icon()         the Christmas app icon: SnakeList's own icon with the hat and a little snow

Everything is deterministic (fixed random seeds), so rebuilding gives byte-identical files.
"""
import math, random, re

PINE = ["#0d3322", "#123d2a", "#174d33", "#1d5c3c", "#216b45", "#2a7a4e"]
TIP = ["#3d8a5c", "#4f9a68", "#5fa874"]

def _bez(p0, p1, p2, p3, t):
    u = 1 - t
    return (u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0],
            u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1])

def _f(v): return str(int(round(v)))
def _f1(v): return ("%.1f" % v).rstrip("0").rstrip(".")

class Pine:
    """needles collected per colour, so a whole corner is a handful of <path> elements"""
    def __init__(self, seed, density=1.0, thick=1.0):
        self.r = random.Random(seed)
        self.density, self.thick = density, thick
        self.layers = {}            # (depth, colour, width) -> [subpaths]
        self.stems = []
        self.pts = []               # (x, y, depth, size) along every stem, for hanging things on
        self.stem = "#3a2a1c"
    def needle(self, depth, x, y, ang, ln, col, w):
        r = self.r
        bend = r.uniform(-0.12, 0.12)
        mx, my = x + math.cos(ang + bend) * ln * 0.55, y + math.sin(ang + bend) * ln * 0.55
        ex, ey = x + math.cos(ang) * ln, y + math.sin(ang) * ln
        self.layers.setdefault((depth, col, w), []).append("M%s %sQ%s %s %s %s" % (_f(x), _f(y), _f(mx), _f(my), _f(ex), _f(ey)))
    def branch(self, p0, p1, p2, p3, depth=0, size=1.0, twigs=True, frost=0.0):
        r = self.r
        n = max(8, int(52 * size * self.density))
        self.stems.append((depth, "M%s %sC%s %s %s %s %s %s" % tuple(_f(v) for v in (*p0, *p1, *p2, *p3)), 2.6 * size + 0.6))
        prev = p0
        for i in range(1, n + 1):
            t = i / n
            x, y = _bez(p0, p1, p2, p3, t)
            dx, dy = x - prev[0], y - prev[1]; prev = (x, y)
            self.pts.append((x, y, depth, size))
            a = math.atan2(dy, dx)
            taper = (1 - t * 0.55)
            for side in (-1, 1):
                for k in range(2 + (r.random() < 0.5)):
                    ang = a + side * r.uniform(0.75, 1.25) + r.uniform(-0.1, 0.1)
                    ln = r.uniform(16, 26) * size * taper
                    shade = PINE[min(len(PINE) - 1, max(0, int(r.gauss(2.3 + depth * 0.7 + side * 0.35, 1.0))))]
                    self.needle(depth, x, y, ang, ln, shade, round(r.uniform(2.0, 2.9) * (0.75 + 0.25 * size) * self.thick, 1))
            # needles lying over the stem (the side facing us), lighter
            if r.random() < 0.7:
                ang = a + r.uniform(-0.5, 0.5) + (r.choice((-1, 1)) * 0.55)
                self.needle(depth + 0.5, x, y, ang, r.uniform(12, 19) * size * taper, r.choice(PINE[3:]), round(2.2 * self.thick, 1))
            if r.random() < 0.10 * (1 - t):
                self.needle(depth + 0.6, x, y, a + r.uniform(-0.3, 0.3), r.uniform(6, 9) * size, r.choice(TIP), 1.5)
            if frost and r.random() < frost:
                # a little frost on the upper needles
                ang = a - math.pi / 2 * r.choice((1, 0.8)) + r.uniform(-0.3, 0.3)
                self.needle(depth + 0.8, x, y, ang, r.uniform(5, 9) * size, "#eef3ee", 1.4)
            if twigs and i % max(2, int(6 / size)) == 0 and 0.08 < t < 0.9:
                side = r.choice((-1, 1))
                ta = a + side * r.uniform(0.55, 0.85)
                tl = r.uniform(60, 110) * size * (1 - t * 0.5)
                q0 = (x, y)
                q3 = (x + math.cos(ta) * tl, y + math.sin(ta) * tl)
                q1 = (x + math.cos(ta - side * 0.15) * tl * 0.35, y + math.sin(ta - side * 0.15) * tl * 0.35)
                q2 = (x + math.cos(ta + side * 0.1) * tl * 0.7, y + math.sin(ta + side * 0.1) * tl * 0.7)
                self.branch(q0, q1, q2, q3, depth - 0.3, size * 0.7, twigs=False, frost=frost)
    def svg_paths(self):
        out = []
        for d, path, w in sorted(self.stems):
            out.append('<path d="%s" stroke="%s" stroke-width="%s" fill="none" stroke-linecap="round"/>' % (path, self.stem, _f1(w)))
        for (d, col, w) in sorted(self.layers):
            out.append('<path d="%s" stroke="%s" stroke-width="%s" fill="none" stroke-linecap="round"/>' % ("".join(self.layers[(d, col, w)]), col, _f1(w)))
        return out

def _bauble(x, y, r, kind, hang, uid, ax=None, ay=None):
    """a bauble whose cap hangs on a fine gold wire from a hook bent over the twig at (ax, ay)"""
    g = "xm-b-red" if kind == "red" else "xm-b-gold"
    s = []
    top = y - r * 1.12
    if ax is None: ax, ay = x, top - hang
    # the hook: a small curl over the twig, then the wire down to the cap (slightly curved: it carries weight)
    s.append('<path d="M%s %sq%s %s %s %s" stroke="#c9a54a" stroke-width="1.7" fill="none" stroke-linecap="round"/>' % (_f1(ax - 3.4), _f1(ay + 2.6), _f1(1.6), _f1(-6.6), _f1(5.4), _f1(-3)))
    s.append('<path d="M%s %sQ%s %s %s %s" stroke="#e2c77e" stroke-width="1.05" fill="none" stroke-linecap="round"/>' % (_f1(ax + 1.8), _f1(ay - .2), _f1((ax + x) / 2 + 1.5), _f1((ay + top) / 2), _f1(x), _f1(top + .5)))
    s.append('<circle cx="%s" cy="%s" r="%s" fill="url(#%s)"/>' % (_f1(x), _f1(y), _f1(r), g))
    if kind == "red":
        s.append('<path d="M%s %sQ%s %s %s %s" stroke="#d8b76a" stroke-width="%s" fill="none" opacity=".75"/>' % (_f1(x - r * .92), _f1(y + r * .1), _f1(x), _f1(y + r * .45), _f1(x + r * .92), _f1(y + r * .1), _f1(r * .12)))
    else:
        s.append('<path d="M%s %sQ%s %s %s %s" stroke="#fff4cf" stroke-width="%s" fill="none" opacity=".5"/>' % (_f1(x - r * .95), _f1(y), _f1(x), _f1(y + r * .3), _f1(x + r * .95), _f1(y), _f1(r * .06)))
    s.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#fff" opacity=".28" transform="rotate(-35 %s %s)"/>' % (_f1(x - r * .38), _f1(y - r * .42), _f1(r * .28), _f1(r * .16), _f1(x - r * .38), _f1(y - r * .42)))
    s.append('<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="url(#xm-cap)"/>' % (_f1(x - r * .28), _f1(top), _f1(r * .56), _f1(r * .3), _f1(r * .08)))
    s.append('<circle cx="%s" cy="%s" r="%s" fill="none" stroke="#b8963f" stroke-width=".9"/>' % (_f1(x), _f1(top - .6), _f1(1.3)))
    return "".join(s)

def _snap(p, x, y, min_depth=-1.5):
    """the point on a stem nearest to (x, y) - so a bauble or a light really hangs on the branch"""
    best = None
    for (px, py, d, sz) in p.pts:
        if d < min_depth or px < 8 or py < 8: continue
        dd = (px - x) ** 2 + (py - y) ** 2
        if best is None or dd < best[0]: best = (dd, px, py)
    return (best[1], best[2]) if best else (x, y)

def _lights(points, cls_base="xm-l"):
    """a thin dark wire through the points (sagging between them) and a warm-white bulb on each"""
    d = "M%s %s" % (_f1(points[0][0]), _f1(points[0][1]))
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        mx, my = (x0 + x1) / 2, max(y0, y1) + abs(x1 - x0) * 0.18
        d += "Q%s %s %s %s" % (_f1(mx), _f1(my), _f1(x1), _f1(y1))
    s = ['<path d="%s" stroke="#1a2a20" stroke-width="1.1" fill="none" opacity=".8"/>' % d]
    bulbs = []
    for i, ((x0, y0), (x1, y1)) in enumerate(zip(points, points[1:])):
        mx, my = (x0 + x1) / 2, max(y0, y1) + abs(x1 - x0) * 0.18
        for t in (0.5,):
            bx = (1 - t)**2 * x0 + 2 * (1 - t) * t * mx + t * t * x1
            by = (1 - t)**2 * y0 + 2 * (1 - t) * t * my + t * t * y1
            bulbs.append((bx, by + 2.5, i % 3))
    for (x, y) in points[1:-1]:
        bulbs.append((x, y + 2.5, (len(bulbs)) % 3))
    return "".join(s), [(round(x, 1), round(y + 0.0, 1)) for x, y, k in bulbs]

DEFS = ('<defs>'
        '<radialGradient id="xm-b-red" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="#c94656"/><stop offset=".5" stop-color="#a3253a"/><stop offset="1" stop-color="#5f1020"/></radialGradient>'
        '<radialGradient id="xm-b-gold" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="#f1dca4"/><stop offset=".5" stop-color="#c9a55a"/><stop offset="1" stop-color="#7a5a22"/></radialGradient>'
        '<linearGradient id="xm-cap" x1="0" x2="1"><stop offset="0" stop-color="#8a6a2a"/><stop offset=".5" stop-color="#f0d897"/><stop offset="1" stop-color="#8a6a2a"/></linearGradient>'
        '<radialGradient id="xm-glow"><stop offset="0" stop-color="#fff3d0" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd98a" stop-opacity=".45"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient>'
        '<filter id="xm-soft" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity=".35"/></filter>'
        '</defs>')

def corner(side="l"):
    """an upper-left corner (side 'l'); 'r' is drawn separately (a different tree, not a mirror),
    then flipped so it hangs from the upper-right corner"""
    W, H = 520, 380
    # (v6.99) less photo-real: fewer needles, each a little thicker, no white frost flecks - a soft
    # painted pine in the evergreen tones (and half the bytes: the two corners were 525 KB)
    p = Pine(11 if side == "l" else 23, density=.72, thick=1.3)
    rnd = random.Random(7 if side == "l" else 9)
    # a fan of branches from just outside the corner: along the top, across, and down the side,
    # the ones behind darker and shorter; horizontal ones sag a little under their own weight
    fan = ([(4, 470, 1.05, -2), (16, 430, 1.1, 1), (30, 360, 1.0, 0), (46, 300, .95, -1), (62, 250, .9, 0), (80, 230, .85, -1)]
           if side == "l" else
           [(2, 450, 1.0, -2), (13, 440, 1.1, 1), (27, 370, 1.0, 0), (43, 290, .95, -1), (60, 240, .9, 0), (78, 220, .8, -1)])
    for ang, ln, size, depth in fan:
        a0 = math.radians(ang + rnd.uniform(-3, 3))
        x0, y0 = -40 + rnd.uniform(-10, 10), -40 + rnd.uniform(-10, 10)
        x3, y3 = x0 + math.cos(a0) * ln, y0 + math.sin(a0) * ln
        sag = math.cos(a0) * ln * 0.16
        p1 = (x0 + math.cos(a0) * ln * .33, y0 + math.sin(a0) * ln * .33 + sag * .4)
        p2 = (x0 + math.cos(a0) * ln * .66, y0 + math.sin(a0) * ln * .66 + sag)
        p.branch((x0, y0), p1, p2, (x3, y3 + sag * .8), depth=depth, size=size, frost=0)
    if side == "l":
        lights = [(6, 92), (66, 124), (130, 140), (196, 134), (262, 112), (326, 84), (384, 52)]
        ball = [(170, 196, 19, "red", 34), (92, 250, 14, "gold", 26)]
    else:
        lights = [(4, 84), (62, 118), (128, 138), (198, 138), (266, 118), (332, 88), (390, 56)]
        ball = [(150, 206, 18, "gold", 38), (244, 160, 14, "red", 24)]
    # the light string is draped from twig to twig; every bauble hangs from a twig above it
    lights = [_snap(p, x, y) for (x, y) in lights]
    hung = []
    for (x, y, r, k, h) in ball:
        ax, ay = _snap(p, x, y - r - h)
        hung.append((ax, ay + h + r * 1.12, r, k, h, ax, ay))
    body = p.svg_paths()
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" class="xm-corner-art" aria-hidden="true" focusable="false">' % (W, H), DEFS]
    svg.append('<g filter="url(#xm-soft)">' + "".join(body) + "</g>")
    wire, bulbs = _lights(lights)
    svg.append(wire)
    svg.append("".join(_bauble(x, y, r, k, h, i, ax, ay) for i, (x, y, r, k, h, ax, ay) in enumerate(hung)))
    svg.append("</svg>")
    # bulbs as fractions of the picture, for the page to place its own glowing lights on the wire
    return "".join(svg), [(round(x / W, 4), round(y / H, 4)) for x, y in bulbs]

def sprig():
    """a small pine sprig with two red berries, for the end of the wordmark (40 x 28)"""
    p = Pine(5)
    p.branch((2, 24), (12, 18), (24, 10), (38, 4), depth=0, size=.36, twigs=False)
    p.branch((10, 20), (14, 12), (20, 7), (24, 2), depth=-1, size=.28, twigs=False)
    body = "".join(p.svg_paths())
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 28" aria-hidden="true" focusable="false">' + body +
            '<circle cx="9" cy="22.5" r="2.7" fill="#b63848"/><circle cx="13.2" cy="24.6" r="2.4" fill="#a92e3e"/>'
            '<circle cx="8.2" cy="21.6" r=".8" fill="#fff" opacity=".7"/><circle cx="12.5" cy="23.8" r=".7" fill="#fff" opacity=".6"/></svg>')

def mini_sprig():
    """a tiny, simple pine sprig for heading accents (reads at 14-20 px): a stem, a few needle pairs, two berries"""
    needles = []
    for i in range(7):
        t = i / 6
        x, y = 4 + t * 18, 13 - t * 9
        ln = 5.2 - t * 1.6
        needles.append("M%s %sl%s %s" % (_f1(x), _f1(y), _f1(-ln * .35), _f1(-ln * .9)))
        needles.append("M%s %sl%s %s" % (_f1(x), _f1(y), _f1(ln * .75), _f1(ln * .55)))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 18"><path d="M2 14Q12 10 23 3" stroke="#5b3d24" stroke-width="1.3" fill="none" stroke-linecap="round"/>'
            '<path d="%s" stroke="#2B7A50" stroke-width="1.7" stroke-linecap="round" fill="none"/>'
            '<circle cx="5.5" cy="15" r="2.3" fill="#B63848"/><circle cx="9.2" cy="15.6" r="2" fill="#A92E3E"/><circle cx="4.9" cy="14.3" r=".7" fill="#fff" opacity=".7"/></svg>') % "".join(needles)

# ---------------------------------------------------------------------------------------------------------------
# The Santa hat, drawn once in its own coordinates: the fur brim is 100 wide, centred on (0, 0), and the tip
# flops over to the LEFT (behind a head that looks right). hat_at() puts it anywhere: the logo's snake (head
# looking right, so the tip falls back over its neck), the photo's snake (looking left: flipped) and the icons.
# It is drawn as it would be WORN: only the front half of the fur brim shows, curving down round the front of the
# head (the back half is hidden behind the head and the hat's own body), the red body sits down inside the brim,
# and a soft shadow lies on the head just under the brim. Red velvet: a lit side, a shadow side, a sheen and the
# folds where the tip droops over; white fur: fluffy edges and a soft texture (SVG filters), shaded underneath.
# ---------------------------------------------------------------------------------------------------------------
# The Santa hat (v6.98, 8 Dec 2026, Eduardo: "redesign the logo hat ... so it looks like a real soft Santa hat: soft
# fabric with natural folds and a gentle droop, a fluffy white fur brim, a pompom that is attached to the tip, no
# plastic/clay look, no floating, no intersections"). ONE drawing for every Santa hat on SnakeList - the logo's S, the
# app icon and favicon, the pages' logo, the events preview, the photo hats and the little hats by the species names -
# each snake's a little different (sy, droop, pom, brim: SANTA_HATS). Never cel shaded: soft gradients and blurred folds.
# Its own coordinates: the fur brim is 100 wide, centred on (0, 0) (its top edge near y -9, its underside's middle at
# y 15 = where it sits on the head); the crown rises out of the brim and its tip flops over to the LEFT (towards the
# neck of a snake looking right) and droops down to a pompom that hangs clear of the crown, beside it, never below the
# brim (so it never comes over the face).
#   - one continuous fabric silhouette (crown + tip, no separate pieces that could cross each other)
#   - velvet cues, not plastic: matte base colour lit from the upper left, a soft sheen along the silhouette's edges
#     (velvet brightens where it turns away), a faint woven texture, and folds = a soft dark crease with a soft light
#     ridge beside it (the compression folds where the tip bends over, a long fold down the crown, the shade under the
#     overhang); no glossy blob highlight
#   - the fur: a thick rounded band, fluffy edges (displacement), a soft pile, lit on top, shaded underneath, a few tufts
#   - the pompom is drawn over the end of the tip (the tip runs into it), fluffy, a little shade where it joins

_SH_PIVOT = (-20.0, -76.0)       # the tip turns about here for more or less droop
# (v6.99, 9 Dec 2026, Eduardo: the photo hats look like "red plastic lumps") the crown is no longer a wide dome: it
# rises out of the fur narrower than the brim, leans back as a soft cone and its top third folds over and hangs down
# the back to the pompom - a slouchy fabric hat. Same frame as before (brim 100 wide, centred on 0, 0, its underside's
# middle at y 15), so every placement, the logo and the icons keep their fit.
# (point, is it part of the tip?)
_SH_SEGS = [
    ("M", [((-39.0, -3.0), 0)]),
    ("C", [((-38.0, -24.0), 0), ((-32.0, -44.0), 0), ((-22.0, -60.0), 0)]),       # the crown's back, up to the fold
    ("C", [((-30.0, -57.5), 1), ((-42.0, -51.0), 1), ((-51.0, -41.0), 1)]),       # the tip's underside, hanging down
    ("C", [((-55.0, -40.5), 1), ((-60.0, -42.5), 1), ((-63.0, -46.5), 1)]),       # the tip's end (inside the pompom)
    ("C", [((-62.0, -64.0), 1), ((-47.0, -83.0), 1), ((-27.0, -91.0), 1)]),       # the tip's top, up to the bend
    ("C", [((-12.0, -96.5), 0), ((6.0, -93.5), 0), ((14.5, -83.0), 0)]),          # over the top of the bend
    ("C", [((27.0, -66.0), 0), ((38.5, -34.0), 0), ((41.0, -3.0), 0)]),           # the crown's front, down into the fur
]
_SH_POM = (-59.0, -42.0)


def _blob(cx, cy, rx, ry, n, amp, seed, flat_bottom=None):
    """a soft, lumpy closed outline (the fur's tufts): n bumps round an ellipse, smooth quadratic joins"""
    import random
    rnd = random.Random(seed)
    pts = []
    for i in range(n * 2):
        a = math.pi * 2 * i / (n * 2)
        r = 1 + (amp * (0.6 + 0.8 * rnd.random()) if i % 2 == 0 else -amp * 0.35)
        pts.append((cx + math.cos(a) * rx * r, cy + math.sin(a) * ry * r))
    mid = lambda p, q: ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
    m0 = mid(pts[-1], pts[0])
    d = "M%s %s" % (_f1(m0[0]), _f1(m0[1]))
    for i, p in enumerate(pts):
        m = mid(p, pts[(i + 1) % len(pts)])
        d += "Q%s %s %s %s" % (_f1(p[0]), _f1(p[1]), _f1(m[0]), _f1(m[1]))
    return d + "Z"


def _fur_band(seed=5):
    """the fur brim: a thick band that curves down round the front of the head (we see it a little from above), its
    top and bottom edges made of soft tufts, rounded ends"""
    import random
    rnd = random.Random(seed)
    top = lambda t: (-50 + 100 * t, -9 + 28 * t * (1 - t))           # the top edge, lowest in the middle
    bot = lambda t: (52 - 104 * t, 8 + 30 * t * (1 - t))              # the underside, back the other way
    d, n = "", 14
    def edge(fn, out, start):
        s = ""
        prev = fn(0)
        if start: s += "M%s %s" % (_f1(prev[0]), _f1(prev[1]))
        for i in range(1, n + 1):
            p = fn(i / n)
            mx, my = (prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2
            h = 2.2 + 1.6 * rnd.random()
            s += "Q%s %s %s %s" % (_f1(mx), _f1(my + out * h), _f1(p[0]), _f1(p[1]))
            prev = p
        return s
    d += edge(top, -1, True)
    d += "C57.5 -10.5 60 1 52 8"                                       # the right end, round
    d += edge(bot, 1, False)
    d += "C-60 1 -57.5 -10.5 -50 -9Z"                                  # the left end
    return d

SOFT_BRIM = _fur_band()


def _rot(pt, a, c=_SH_PIVOT):
    s, k = math.sin(math.radians(a)), math.cos(math.radians(a))
    x, y = pt[0] - c[0], pt[1] - c[1]
    return (c[0] + x * k - y * s, c[1] + x * s + y * k)


def soft_hat_silhouette(droop=0.0):
    """the fabric's outline (crown + tip) with the tip turned down by `droop` degrees (negative: lifted)"""
    out = []
    for cmd, pts in _SH_SEGS:
        q = [_rot(p, -droop) if t else p for p, t in pts]
        out.append(cmd + " ".join("%s %s" % (_f1(x), _f1(y)) for x, y in q))
    return "".join(out) + "Z"


def soft_hat_defs(p, droop=0.0, detail=True):
    """the hat's gradients, its fabric clip (for this droop) and - with detail - its fur, cloth and blur filters"""
    d = ('<clipPath id="%(p)s-c"><path d="' + soft_hat_silhouette(droop) + '"/></clipPath>'
         # cranberry felt, lit from the upper left: a lit front-left plane, the far side in shade
         '<linearGradient id="%(p)s-r" x1="0" y1=".1" x2="1" y2=".5"><stop offset="0" stop-color="#c8384a"/><stop offset=".38" stop-color="#ad2a3d"/><stop offset=".72" stop-color="#871b2e"/><stop offset="1" stop-color="#5f1020"/></linearGradient>'
         '<linearGradient id="%(p)s-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".72" stop-color="#3a0510" stop-opacity="0"/><stop offset="1" stop-color="#3a0510" stop-opacity=".4"/></linearGradient>'
         '<radialGradient id="%(p)s-s" cx=".3" cy=".32" r=".55"><stop offset="0" stop-color="#ffb0b8" stop-opacity=".2"/><stop offset="1" stop-color="#ffb0b8" stop-opacity="0"/></radialGradient>'
         # fur: lit on top, warm grey underneath; its ends a little in shade (it curves away round the head)
         '<linearGradient id="%(p)s-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#f7f2e8"/><stop offset=".8" stop-color="#ddd2bf"/><stop offset="1" stop-color="#c4b69f"/></linearGradient>'
         '<linearGradient id="%(p)s-e" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6e604d" stop-opacity=".45"/><stop offset=".2" stop-color="#6e604d" stop-opacity="0"/><stop offset=".78" stop-color="#6e604d" stop-opacity="0"/><stop offset="1" stop-color="#5c4f40" stop-opacity=".5"/></linearGradient>'
         '<radialGradient id="%(p)s-p" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f3eee5"/><stop offset="1" stop-color="#bfb19b"/></radialGradient>') % {"p": p}
    if detail:
        d += ('<filter id="%(p)s-z" x="-14%%" y="-40%%" width="128%%" height="180%%" color-interpolation-filters="sRGB">'
              '<feTurbulence type="fractalNoise" baseFrequency=".42" numOctaves="2" seed="7" result="n"/>'
              '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="g"/>'
              '<feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="3"/><feGaussianBlur stdDeviation=".5" result="t"/>'
              '<feColorMatrix in="t" type="matrix" values="0 0 0 0 .5  0 0 0 0 .46  0 0 0 0 .4  1.35 0 0 0 -.64" result="k"/>'
              '<feComposite in="k" in2="g" operator="in" result="k2"/>'
              '<feMerge><feMergeNode in="g"/><feMergeNode in="k2"/></feMerge></filter>'
              # the cloth's faint texture (a fine, soft noise - matte felt, not shiny)
              '<filter id="%(p)s-n" x="0" y="0" width="100%%" height="100%%" color-interpolation-filters="sRGB">'
              '<feTurbulence type="fractalNoise" baseFrequency=".9 .55" numOctaves="2" seed="11"/>'
              '<feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .02  0 0 0 0 .05  0 0 0 -1.4 1.05"/></filter>'
              '<filter id="%(p)s-o" x="-30%%" y="-60%%" width="160%%" height="220%%"><feGaussianBlur stdDeviation="1.6"/></filter>'
              '<filter id="%(p)s-v" x="-30%%" y="-30%%" width="160%%" height="160%%"><feGaussianBlur stdDeviation="1.4"/></filter>'
              '<filter id="%(p)s-w" x="-30%%" y="-30%%" width="160%%" height="160%%"><feGaussianBlur stdDeviation="2.8"/></filter>') % {"p": p}
    return d


def soft_hat(p, sy=1.0, droop=0.0, pom=1.0, brim=1.0, detail=True, shadow=False):
    """the Santa hat (its defs from soft_hat_defs(p, droop)). sy: the crown taller / lower; droop: the tip lower (+) or
    higher (-), in degrees; pom: the pompom's size; brim: the fur's thickness; shadow: a soft, tight contact shadow on
    the head just under the brim (the logo; never on the photos)"""
    # detail: True = everything; "soft" = the soft blurs only (no fur displacement or cloth noise - the little hats by
    # the names, where those would only be noise); False = no filters at all (and no folds, which would be hard lines)
    f = lambda k: (' filter="url(#%s-%s)"' % (p, k)) if detail and not (detail == "soft" and k in "zn") else ""
    folds = bool(detail)
    sil = soft_hat_silhouette(droop)
    R = lambda pt: _rot(pt, -droop)
    def stroke(d, col, w, op, k="v"):
        return '<path d="%s" stroke="%s" stroke-width="%s" fill="none" stroke-linecap="round" opacity="%s"%s/>' % (d, col, _f1(w), op, f(k))
    def tipd(pts):   # a path through points of the tip, turned with it
        q = [R(x) for x in pts]
        return "M%s %sC%s" % (_f1(q[0][0]), _f1(q[0][1]), " ".join("%s %s" % (_f1(x), _f1(y)) for x, y in q[1:]))
    s = ['<g class="xm-hat">']
    if shadow:
        s.append('<path d="M-46 9C-28 19 28 19 46 9L45 14C28 24-28 24-45 14Z" fill="#06140c" opacity="%s"%s/>' % (".32" if detail else ".18", f("o")))
    s.append('<g transform="translate(0 0) scale(1 %.3f)">' % sy)
    s.append('<path d="%s" fill="url(#%s-r)"/>' % (sil, p))
    s.append('<g clip-path="url(#%s-c)">' % p)
    s.append('<path d="%s" fill="url(#%s-s)"/>' % (sil, p))
    if detail is True:
        s.append('<rect x="-75" y="-100" width="125" height="105" filter="url(#%s-n)" opacity=".14"/>' % p)
    if folds: s += [
        # the far side (away from the light), wide and soft
        stroke("M20-74C32-56 40-30 41.5-4", "#3e0610", 11, ".3", "w"),
        # the lit plane of the cone facing the light
        stroke("M-24-8C-22-28-16-46-8-60", "#ff9aa6", 9, ".13", "w"),
        # drape folds running down the cone from the bend: each a soft crease with a light ridge beside it
        stroke("M17-6C18-26 14-46 4-64", "#4a0712", 6, ".42", "w"),
        stroke("M8-7C9.5-26 6-44-3-60", "#ffb4bc", 4, ".2", "w"),
        stroke("M-8-6C-8-22-6-36-1-50", "#4a0712", 4, ".3", "w"),
        stroke("M28-8C29-22 26-36 20-50", "#4a0712", 3.4, ".3", "w"),
        # the shade on the crown under the tip's overhang, and the creases where the cloth bends over
        stroke(tipd([(-24, -56), (-12, -64), (0, -72), (10, -80)]), "#3a0510", 7, ".48", "w"),
        stroke(tipd([(-26, -66), (-14, -73), (-3, -80), (7, -86)]), "#ff9fab", 2.6, ".34"),
        stroke("M-14-84C-5-87 5-87 12-82", "#4a0712", 2.4, ".3"),
        stroke("M-12-89C-3-92 6-91 12-87", "#ff9fab", 1.8, ".22"),
        # the hanging tip is a soft tube: light along its top, its underside in shade, a crease at the bend
        stroke(tipd([(-24, -88), (-40, -82), (-53, -70), (-59, -54)]), "#ff96a2", 3.4, ".42"),
        stroke(tipd([(-25, -58), (-35, -54), (-43, -48), (-50, -41)]), "#3a0510", 3.6, ".42"),
        stroke(tipd([(-36, -72), (-40, -66), (-43, -60), (-45, -55)]), "#4a0712", 2.2, ".26"),
    ]
    s += [
        # felt: a soft sheen all along the silhouette's edge
        ('<path d="%s" stroke="#ff8d9a" stroke-width="4" fill="none" opacity=".18"%s/>' % (sil, f("v"))) if folds else "",
        # where the cloth goes down into the fur
        '<path d="M-40-5C-20-1 20-1 42-5L42-14C20-8-20-8-40-14Z" fill="#3a0510" opacity=".36"%s/>' % f("v"),
        '<path d="%s" fill="url(#%s-d)"/>' % (sil, p),
    ]
    s.append('</g></g>')
    # the pompom, over the end of the tip (the tip runs into it): fluffy tufts, shaded underneath
    px, py = R(_SH_POM); py *= sy
    pr = 10.5 * pom
    ex, ey = R((-54, -42)); ey *= sy
    s += ['<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#3a0510" opacity=".35"%s/>' % (_f1(ex + 1.5), _f1(ey + 1), _f1(pr * .62), _f1(pr * .5), f("v")),
          '<g%s><path d="%s" fill="url(#%s-p)"/></g>' % (f("z"), _blob(px, py, pr, pr, 9, .09 if detail else .04, 3), p),
          '<circle cx="%s" cy="%s" r="%s" fill="#fff" opacity=".65"%s/>' % (_f1(px - pr * .3), _f1(py - pr * .34), _f1(pr * .38), f("v")),
          '<path d="M%s %sA%s %s 0 0 0 %s %s" stroke="#8f816c" stroke-width="%s" fill="none" opacity=".38" stroke-linecap="round"%s/>'
          % (_f1(px - pr * .8), _f1(py + pr * .35), _f1(pr * .85), _f1(pr * .85), _f1(px + pr * .55), _f1(py + pr * .62), _f1(pr * .22), f("v"))]
    # the fur brim (fuller or slimmer about its top edge), lit on top, shaded underneath, a few tufts
    s.append('<g transform="translate(0 -4) scale(1 %.3f) translate(0 4)">' % brim)
    s.append('<g%s><path d="%s" fill="url(#%s-f)"/><path d="%s" fill="url(#%s-e)"/></g>' % (f("z"), SOFT_BRIM, p, SOFT_BRIM, p))
    if folds:
        # the pile: soft lit tufts along the top, shaded hollows between them along the bottom
        s.append(stroke("M-44-3C-26 5 26 5 45-3", "#fff", 3, ".8"))
        s.append(stroke("M-36 7C-34 4-31 4-29 7M-14 11C-12 8-9 8-7 11M8 11C10 8 13 8 15 11M28 8C30 5 33 5 35 8", "#9a8b78", 1.6, ".35"))
    else:
        s.append(stroke("M-46-3.5C-26 4.5 26 4.5 46-3.5", "#fff", 2.6, ".85"))
    s.append(stroke("M-48 9C-28 17 28 17 48 9", "#8c7f70", 3, ".42"))
    s.append('</g></g>')
    return "".join(s)


def santa_hat_foot(brim=1.0):
    """the brim's underside, middle (where the hat touches the head), for santa_hat(..., brim=b)"""
    return (0.0, -4 + 19.0 * brim)


# the old names, all drawing this one hat now
def logo_hat_defs(p, droop=0.0, detail=True):
    return soft_hat_defs(p, droop, detail)

def _hat_defs(p, detail=True):
    return soft_hat_defs(p, 0.0, detail)

def _hat(p, detail=True, shadow=True):
    return soft_hat(p, detail=detail, shadow=shadow)

def _logo_hat(p, detail=True):
    return soft_hat(p, detail=detail, shadow=True)

def santa_hat(p, sy=1.0, droop=0.0, pom=1.0, brim=1.0, detail=True):
    return soft_hat(p, sy, droop, pom, brim, detail, shadow=False)

HAT = _hat("xmh")
HAT_DEFS = _hat_defs("xmh")

def hat_at(cx, cy, width, angle=0.0, flip=False, defs=True, prefix="xmh", detail=True, shadow=True):
    """the hat with its brim centred on (cx, cy), `width` wide, turned by `angle` degrees; flip: the tip falls right.
    detail=False leaves out the fur and velvet filters (for very small copies)."""
    k = width / 100.0
    return ('<g transform="translate(%s %s) rotate(%s) scale(%s %s)">%s%s</g>'
            % (_f1(cx), _f1(cy), _f1(angle), "%.4f" % (-k if flip else k), "%.4f" % k,
               ("<defs>" + _hat_defs(prefix, detail) + "</defs>") if defs else "", _hat(prefix, detail, shadow)))

# on the logo snake: its head group's own coordinates (head looking right, eye at (9.8, -6.4) r 5, top of the
# head at y -16.5): the brim sits on the crown behind the eye, tipped back along the head, the eye left clear
LOGO_HAT = dict(cx=-6.5, cy=-16.0, width=37, angle=-15)

# ---------------------------------------------------------------------------------------------------------------
# The Christmas logo, art-directed (2026-12, Eduardo: "a beautifully art-directed holiday branding design, not a
# generic Christmas text effect"). Only the Christmas dressing changes - the S, the letters and the normal logo are
# SnakeList's own and stay as they are. Palette: evergreen, cranberry, snow white and a restrained champagne gold.
#   - the hat (logo_hat): a classic velvet Santa hat that fits the head - a soft crown, its tip folding back over the
#     neck to a round pompom that hangs clear of the body, a plush fur brim (nothing pinned on it - F66)
#   - the snake (snake_dress): the flat S gets a rounded body (light along its back, shade along its belly edge), a
#     faint scale texture, and a face - a brow scale over the eye, an iris with a champagne ring and two catchlights,
#     a nostril (no mouth - F36). All in transparent light/shade, so it follows the S's own colours.
XPAL = dict(pine="#1d5a3b", pine2="#2c7a50", cran="#a3253a", cran2="#c8364a", snow="#fbfaf6", gold="#cdb37a")
LOGO_HAT2 = dict(cx=-5.5, cy=-15.4, width=38, angle=-14)

# holly: one leaf (pointing right from its stem at 0,0, 18 long) and the sprig (two leaves, three berries)
HOLLY_LEAF = ("M0 0C2.2-2.6 4.6-2.2 6-4.4C6.9-2.6 8.9-2.4 10.8-3.8C11.4-1.9 13.4-1.2 15.8-1.9C15.1-.4 15.6 1 17.6 1.6"
              "C15.4 2.4 13.6 2.8 12.6 4.6C11 3 9 3.3 7.6 5C6.6 3.2 4.6 3 3.6 3.6C3.2 2 1.6 1.2 0 0Z")
def holly_sprig(s=1.0):
    def leaf(a, fill, vein):
        return ('<g transform="rotate(%s) scale(%s)"><path d="%s" fill="%s"/><path d="M1 .3C6 .2 11 .3 16.4 .9" stroke="%s" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".75"/>'
                '<path d="M2 -.4C6-2 10-2.2 14.6-1.6" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".14"/></g>') % (_f1(a), _f1(s), HOLLY_LEAF, fill, vein)
    berry = lambda x, y, r: ('<circle cx="%s" cy="%s" r="%s" fill="url(#BERRY)"/><circle cx="%s" cy="%s" r="%s" fill="#fff" opacity=".7"/>'
                             % (_f1(x * s), _f1(y * s), _f1(r * s), _f1((x - r * .35) * s), _f1((y - r * .4) * s), _f1(r * .28 * s)))
    return (leaf(-158, XPAL["pine"], "#0f3a25") + leaf(-24, XPAL["pine2"], "#174d33")
            + berry(-1.6, -.6, 3.1) + berry(2.4, -1.4, 2.9) + berry(.6, 2.2, 2.7))

SANTA_HATS = [
    (1.00,  0, 1.00, 1.00, 1.00),
    (1.10,  6, 0.92, 1.00, 0.96),
    (0.92, -4, 1.12, 1.10, 1.04),
    (1.05, -7, 1.00, 0.92, 1.00),
    (0.96,  4, 1.18, 1.05, 0.98),
    (1.12, -2, 0.90, 1.12, 1.02),
    (0.94,  8, 1.05, 0.95, 1.06),
    (1.04,  2, 1.10, 1.08, 0.94),
]

def logo_hat_at(cx, cy, width, angle=0.0, defs=True, prefix="xmh", detail=True):
    k = width / 100.0
    return ('<g transform="translate(%s %s) rotate(%s) scale(%.4f %.4f)">%s%s</g>'
            % (_f1(cx), _f1(cy), _f1(angle), k, k, ("<defs>" + logo_hat_defs(prefix) + "</defs>") if defs else "", _logo_hat(prefix, detail)))

def logo_hat(prefix="xmh", defs=False):
    h = LOGO_HAT2
    return logo_hat_at(h["cx"], h["cy"], h["width"], h["angle"], defs=defs, prefix=prefix)

def snake_defs(p="xmk"):
    """the snake's dressing: a rounded body (soft light along the upper edges, soft shade along the lower ones - a
    filter that draws only the light and shade, never the shape itself) and a faint scale texture"""
    return ('<filter id="%(p)s-t" x="-5%%" y="-5%%" width="110%%" height="110%%" color-interpolation-filters="sRGB">'
            '<feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="b"/>'
            '<feOffset in="b" dx="-1" dy="2.6" result="o1"/><feComposite in="SourceAlpha" in2="o1" operator="out" result="top"/>'
            '<feFlood flood-color="#f4ffe6" flood-opacity=".42"/><feComposite in2="top" operator="in" result="hi"/>'
            '<feOffset in="b" dx="1.2" dy="-3" result="o2"/><feComposite in="SourceAlpha" in2="o2" operator="out" result="bot"/>'
            '<feFlood flood-color="#06200f" flood-opacity=".42"/><feComposite in2="bot" operator="in" result="sh"/>'
            '<feMerge><feMergeNode in="sh"/><feMergeNode in="hi"/></feMerge></filter>'
            '<pattern id="%(p)s-sc" width="4.4" height="3.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">'
            '<path d="M0 3.6A2.2 2.2 0 0 1 4.4 3.6M-2.2 1.8A2.2 2.2 0 0 1 2.2 1.8M2.2 1.8A2.2 2.2 0 0 1 6.6 1.8" fill="none" stroke="#062a14" stroke-width=".42"/>'
            '</pattern>') % {"p": p}

HEAD_D = ("M-30 -8.0 C-24 -14.2, -14 -16.6, -4 -16.5 C4.5 -16.3, 12.6 -12.6, 18.2 -8.6 C21.4 -6.4, 23.6 -4.5, 24.6 -3.0 "
          "C25.6 -1.5, 25.6 1.5, 24.6 3.0 C23.6 4.5, 21.4 6.4, 18.2 8.6 C12.6 12.6, 4.5 16.3, -4 16.5 C-14 16.6, -24 14.2, -30 8.0 "
          "C-33.5 5.4, -33.5 -5.4, -30 -8.0 Z")

def snake_body_dress(body_d, p="xmk"):
    """over the S's body and markings (inside the body's own clip): the rounded light and shade, the scale texture"""
    return ('<path d="%s" fill="url(#%s-sc)" opacity=".2"/><path d="%s" fill="#000" filter="url(#%s-t)"/>' % (body_d, p, body_d, p))

def snake_head_shade(p="xmk"):
    """the head's rounded light and shade (drawn under the eye)"""
    return '<path d="%s" fill="#000" filter="url(#%s-t)"/>' % (HEAD_D, p)

def snake_face():
    """the face, over the eye (in the head group's coordinates: eye at 9.8,-6.4 r 5.05, snout at x 25.6)"""
    return (
        # the brow scale over the eye: a soft ridge that gives the face its calm, friendly look
        '<path d="M11.4-12.2C13.6-12.1 15.3-11 16.2-9.4" stroke="#062a14" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".28"/>'
        # the iris: a thin champagne ring, a darker pupil, two catchlights
        '<circle cx="9.8" cy="-6.4" r="4.4" fill="none" stroke="%s" stroke-width=".6" opacity=".42"/>' % XPAL["gold"] +
        '<circle cx="9.8" cy="-6.4" r="3" fill="#03130a" opacity=".55"/>'
        '<circle cx="11.6" cy="-8.2" r="1.35" fill="#fff" opacity=".95"/>'
        '<circle cx="8" cy="-4.5" r=".55" fill="#fff" opacity=".6"/>'
        # the nostril (F36, 3 Dec 2026, Eduardo: "delete the mouth on the snake in the logo" - the closed-mouth line along
        # the jaw and its little corner stroke are gone; the brow, eye and nostril stay)
        '<ellipse cx="20.6" cy="-3.1" rx=".85" ry=".6" fill="#062a14" opacity=".5" transform="rotate(-20 20.6 -3.1)"/>')

# ---------------------------------------------------------------------------------------------------------------
# The tick, dressed as a Christmas stocking - the classic red one hung by the fireplace. Based on the traditional
# stocking (e.g. the red velveteen stockings with a plush white faux-fur cuff sold by Macy's / Christmas Central /
# Northlight): a soft red velvet boot - a straight leg, a rounded heel that bulges out at the back, a foot that
# widens a little towards a round, slightly turned-up toe - topped by a deep, fluffy white fur cuff that is wider than
# the leg (about a quarter of the height), hung from a little loop at the back corner of the cuff, with a candy cane
# and a small present peeking out of the top and a sprig of holly on the cuff. (F37: no stripes - the 26 Nov stocking.)
# Round 4 (Eduardo, 2026-11-26): "The stocking should be the check" - back to the stocking that IS the tick
# (the round-3 stocking hanging beside the green tick is gone); the tick's own drawing is hidden while it is there.
# It still sits where the tick goes and keeps the tick's silhouette: the long arm is the leg (cuff at its top end), the
# tick's corner is the heel and the short arm is the foot (toe at its end). It is drawn in its own upright frame (leg
# up, foot to the left, heel at the origin) and turned onto the tick's arms in the tick's viewBox (5.6 0.3 36.9 36.0):
# the arms meet near (20.6, 33) and the long arm runs at 32 degrees from upright.
TICK_OUTLINE = ("M6.1 26.0L10.6 30.5L13.2 32.8L15.6 34.4L17.4 35.3L18.7 35.7L20.2 35.7L21.7 35.4L23.0 34.8L24.0 34.1L24.8 33.3"
                "L25.5 32.5L26.5 30.9L27.4 29.5L28.1 28.0L28.8 26.6L29.6 25.2L30.3 23.8L31.0 22.4L31.8 21.0L32.5 19.6L33.2 18.1"
                "L33.9 16.7A2.4 2.4 0 0 0 29.7 14.5L28.9 15.8L28.1 17.2L27.3 18.6L26.6 19.9L25.8 21.3L25.0 22.7L24.2 24.0L23.4 25.4"
                "L22.6 26.7L21.8 28.0L21.0 29.0L20.3 29.7L19.9 30.0L19.5 29.8L18.6 29.3L17.6 28.6L16.5 27.7L15.5 26.7L14.4 25.6"
                "L13.4 24.5L12.3 23.4L11.2 22.2L10.7 21.6A3.1 3.1 0 0 0 6.1 26.0Z")

# the boot, in its own frame: leg x -2.8..2.8 from the cuff (y -22) down; heel bulging out at the back (right) below
# the ankle; the foot running left to a round toe that turns up a little
# (F66, 3 Dec 2026, Eduardo: "make the stocking less thin at the right part going up": the leg is a third wider - 7.6
# instead of 5.6 - widening a little towards the cuff, with a fuller heel; the cuff grew with it)
STK_BOOT = ("M-3.6-22.5L-3.7-5.6C-4-3.9-5.3-3.4-7.3-3.5C-10-3.8-12.4-4.6-14.5-4.3C-17.4-3.9-18.5-.4-17 1.6"
            "C-15.7 3.4-12.4 3.6-8.4 3.4L-1.6 3.7C2.8 4.1 6.1 2.4 6-1.3C5.9-4.1 4.2-5.4 3.9-8.4L4-22.5Z")

def _js_num(v):
    # a number written the way JavaScript's string concatenation writes it (so the copy below matches cabin.js's output)
    return str(int(v)) if float(v).is_integer() else repr(float(v))

def cabin_stocking_g(kind="stock-plain", body=None):
    """The Christmas Cabin's stocking - a character-for-character copy of stockingG() in tools/christmas/cabin.js
    (the classic red one hung over the fire; keep the two the same). Its own
    frame: the cuff at the top (y 0), the leg down from it, the heel bulging out on the left, the foot running right
    to a round toe (sole at y 69)."""
    c = "#A3202F" if kind == "stock-knit" else "#C2303F" if kind == "stock-flake" else "#B8293B"
    dk = "#5C0A16"
    deco = ('<path d="M-10 26h24M-10 34h24" stroke="#E4C57A" stroke-width="2" stroke-dasharray="3 3"/>' if kind == "stock-knit" else
            '<g stroke="#FFF8ED" stroke-width="1.6" stroke-linecap="round"><path d="M2 24v14M-5 31h14M-3 26l10 10M7 26l-10 10"/></g>' if kind == "stock-flake" else "")
    body = body or "M-10 8H14V40C14 45 17 47 23 48C31 49 36 55 34 61C32 67 27 69 21 69H-1C-11 69-17 63-16 55C-15 49-10 46-10 40Z"
    fur = "".join('<circle cx="%s" cy="%s" r="3.4"/>' % (_js_num(x), _js_num(y)) for x, y in (
        (-13, 0), (-8, -1.6), (-2, -2), (4, -2), (10, -1.6), (15, 0), (-13, 11), (-7, 12.4), (-1, 12.8), (5, 12.8), (11, 12.4), (16, 11), (-15, 5.5), (18, 5.5)))
    return ('<path d="M14 2C16-6 24-5 22 2" fill="none" stroke="' + dk + '" stroke-width="2" stroke-linecap="round"/>'
            '<path d="' + body + '" fill="' + c + '" stroke="' + dk + '" stroke-width="1.6" stroke-linejoin="round"/>' + deco +
            '<path d="M-5 16V40M-11 58C-9 64-4 66 2 66" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".22"/>'
            '<path d="M9 18V40C9 46 13 50 22 51" stroke="' + dk + '" stroke-width="2.4" fill="none" opacity=".35"/>'
            '<g fill="#FFF8ED"><rect x="-15" y="-1" width="33" height="14" rx="6"/>' + fur + '</g>'
            '<path d="M-13 9.5Q2 12.5 17 9.5" stroke="#d9cdb8" stroke-width="1.4" fill="none" stroke-linecap="round"/>')

def cabin_present_peek(p):
    """the present that peeks out of a full stocking in the Cabin (cabin.js renderStockings: present(0, 0, 16, 13) in
    the classic wrap, at translate(6 -8) rotate(-9)), with its own clip and shade names"""
    x, y, w, h, c0, c1 = 0, 0, 16, 13, "#A92E3E", "#E4C57A"
    pat = "".join('<circle cx="%s" cy="%s" r="1.6" fill="#E4C57A" opacity=".8"/>' % (_js_num(x - w / 2 + 6 + (j * 13) % (w - 8)), _js_num(y - h / 2 + 7 + (j * 9) % (h - 8))) for j in range(5))
    R = 'x="%s" y="%s" width="%s" height="%s" rx="3"' % (_js_num(x - w / 2), _js_num(y - h / 2), w, h)
    top = _js_num(y - h / 2 - 8)
    return ('<g transform="translate(6 -8) rotate(-9)">'
            '<clipPath id="' + p + '-pc"><rect ' + R + '/></clipPath>'
            '<rect ' + R + ' fill="' + c0 + '"/><g clip-path="url(#' + p + '-pc)">' + pat + '</g>'
            '<rect ' + R + ' fill="url(#' + p + '-sh)"/>'
            '<rect x="%s" y="%s" width="%s" height="10" rx="2" fill="%s" stroke="rgba(0,0,0,.25)"/>' % (_js_num(x - w / 2 - 3), top, w + 6, c0) +
            '<rect x="%s" y="%s" width="6" height="%s" fill="%s"/>' % (_js_num(x - 3), top, _js_num(h + 8), c1) +
            '<path d="M%s %sc-10-12-20-2-6 2zM%s %sc10-12 20-2 6 2z" fill="none" stroke="%s" stroke-width="3"/>' % (x, top, x, top, c1) +
            '</g>')

def stocking_tick(outline=None, p="xms", tick=None):
    # (outline, tick: kept for callers that pass them; the stocking IS the tick now, so the tick itself is not drawn)
    # 6 Dec 2026 (Eduardo: "the stocking should have no presents on it, and should be how it was before"): back to the
    # stocking of 4 Dec - the Cabin's own drawing (cabin_stocking_g, a copy of cabin.js stockingG: the classic red velvet
    # boot with the fluffy white fur cuff and its little loop) laid along the tick - and now with nothing in it (no
    # present peeking out). Its leg runs up the tick's long arm and its foot along the short one, so it is shown mirrored
    # (the Cabin's toe points right; the tick's short arm goes left) and turned onto the tick in the tick's viewBox
    # (5.6 0.3 36.9 36.0): the arms meet near (20.6, 33), the long arm 32 degrees from upright. The Cabin's frame (cuff top
    # y -5.4 .. sole y 69, leg centre x 2) is scaled by K so the sole sits on the tick's corner and the cuff where the
    # long arm ends. (The 5 Dec tick-shaped stocking with a present is in git history: 815a2df7d.)
    k = STK_K
    return ('<g class="xm-stk">'
            '<g transform="translate(20.6 33) rotate(32)">'
            '<g transform="translate(%s %s) scale(-%s %s)">' % (_f1(2 * k * STK_W), "%.2f" % (3.9 - 69 * k), "%.4f" % (k * STK_W), k) +
            cabin_stocking_g("stock-plain", STK_LOGO_BODY) +
            '</g></g></g>')
STK_K = 0.51
# (v6.68, Eduardo: "make the stocking less thick") the stocking's width as a part of its height scale: slimmer, same length
STK_W = 0.74
# (v6.72, Eduardo: "make the curve of the stocking in the logo when the thing curves be less fat, make the end of it
# longer") the logo's own boot: a slimmer heel and foot where it bends (heel bulge -13 instead of -16, the foot 17 tall
# instead of 21) and the toe running on 10 units further (x 44 instead of 34). The Cabin keeps its own stocking.
STK_LOGO_BODY = "M-10 8H14V42C14 47 17 50 23 51C33 52 44 54 44 60.5C44 67 38 69 31 69H-1C-9 69-13 64-13 57.5C-13 51.5-10 47-10 42Z"

STOCKING = stocking_tick()

# ---------------------------------------------------------------------------------------------------------------
# F38 (3 Dec 2026, Eduardo: "don't make all the santa hats on the snakes the same"): a small family of Santa hats, so
# the little snakes by the names and the snakes on the opening photos do not all wear one identical hat. Each one is
# the same well-fitting hat (brim 100 wide centred on (0, 0), the tip falling away from the face) with its own: tilt,
# the way the tip droops or folds (long, short, curled up, flopped forward over the top), crown colour (reds, cranberry,
# burgundy, and the odd evergreen or deep blue), fur trim (plain, fluffy, striped), pompom size and, sometimes, a holly
# sprig, a bell or a snowflake. The tip and the pompom never come down in front of the brim, so the eyes stay clear.
# xmas.js picks one per species / photo from its id (always the same one for the same snake).
HAT_PALS = {
    #           crown: light,   mid,      dark,     deepest   tip: light, mid,     dark      sheen      shade
    "red":       ("#e24a5a", "#c62c40", "#8f1627", "#6c0e1c", "#d23a4c", "#a51d31", "#6a0d1b", "#ff9aa4", "#3e0610"),
    "cranberry": ("#cf4a64", "#a3253a", "#741528", "#520c1b", "#bd3a52", "#8c1c31", "#540c1c", "#ff9fb2", "#33050f"),
    "burgundy":  ("#a8405a", "#80203a", "#5a1126", "#3d0a19", "#9a3550", "#6c1830", "#3f0a1a", "#e79ab0", "#24040c"),
    "scarlet":   ("#f2604f", "#d83630", "#9e1c1e", "#721216", "#e64a40", "#b72624", "#781414", "#ffb0a0", "#430808"),
    "evergreen": ("#4aa472", "#24724b", "#155033", "#0c3521", "#3a925f", "#1d5f3e", "#0e3a25", "#a8e6c2", "#06200f"),
    "blue":      ("#5579c0", "#2d4c92", "#1c3368", "#11214a", "#46699f", "#273f7a", "#14244e", "#b3c8ff", "#0a1430"),
}
# the tip: its middle line from inside the crown (S) through C1, C2 to the pompom (E)
HAT_TIPS = {
    "classic": ((22, -58), (8, -82), (-40, -68), (-57, -28)),
    "long":    ((22, -58), (4, -86), (-54, -64), (-62, -6)),
    "short":   ((22, -58), (16, -84), (-14, -90), (-38, -68)),
    "curl":    ((16, -60), (26, -92), (-2, -108), (-20, -86)),
    "forward": ((2, -58), (18, -94), (50, -84), (50, -48)),
}
# F65 (3 Dec 2026, Eduardo: "the santa hats on the snakes should all be santa hats not stripes hats ... I just wanted to
# change the type of santa hat sometimes, make them bigger or smaller"): every variant is a classic Santa hat - red crown,
# white fur trim, white pompom - and only its size, tilt, the way the tip falls (long, short, curled, flopped forward),
# the pompom's size and the trim's thickness change. No stripes, no other colours, no bells, holly or snowflakes.
#            palette   tip        trim      pompom  accessory  tilt   size
HAT_VARIANTS = [
    # (tilt: only ever back - the front of the brim lifts and the back drops onto the neck - so the brim never comes down
    # over the eye, which sits just under its front)
    ("red",     "classic", "plain",  10.2, None,  0,    1.00),
    ("red",     "long",    "fluffy", 11.5, None, -6,    1.10),
    ("scarlet", "short",   "thick",   8.6, None, -2,    0.90),
    ("red",     "forward", "plain",   9.0, None, -3,    1.04),
    ("scarlet", "classic", "slim",   10.0, None, -1,    0.94),
    ("red",     "curl",    "fluffy",  8.2, None, -4,    0.88),
    ("red",     "classic", "thick",  12.5, None, -8,    1.14),
    ("scarlet", "long",    "plain",   9.6, None, -5,    0.97),
    ("red",     "forward", "fluffy", 11.0, None, -2.5,  1.08),
    ("scarlet", "short",   "plain",  12.0, None, -7,    0.92),
    ("red",     "long",    "slim",    8.0, None, -1.5,  1.02),
    ("red",     "curl",    "thick",  10.6, None, -3.5,  1.12),
]

def _bz(p0, p1, p2, p3, t):
    u = 1 - t
    return (u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0], u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1])

def _tip_edges(tip, w0=12.5, w1=4.6, n=14):
    pts = [_bz(*tip, t=i / n) for i in range(n + 1)]
    A, B = [], []
    for i, p in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(n, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1
        nx, ny = -dy / l, dx / l; w = w0 + (w1 - w0) * (i / n)
        A.append((p[0] + nx * w, p[1] + ny * w)); B.append((p[0] - nx * w, p[1] - ny * w))
    # the upper edge (the lit crest) is the one that is higher on average
    if sum(q[1] for q in A) > sum(q[1] for q in B): A, B = B, A
    return pts, A, B

def _pl(pts): return "M" + "L".join("%s %s" % (_f1(x), _f1(y)) for x, y in pts)

def _hat_v_defs(p, pal, detail):
    d = _hat_defs(p, detail)
    for a, b in zip(("#e24a5a", "#c62c40", "#8f1627", "#6c0e1c", "#d23a4c", "#a51d31", "#6a0d1b", "#ff9aa4"), pal[:8]):
        d = d.replace('stop-color="%s"' % a, 'stop-color="%s"' % b)
    return d + '<clipPath id="%s-bc"><path d="%s"/></clipPath>' % (p, BRIM)

def _hat_v(p, var, detail=True, shadow=True):
    palname, tipname, trim, pr, acc, tilt = var[:6]
    pal = HAT_PALS[palname]; tip = HAT_TIPS[tipname]
    z = ' filter="url(#%s-z)"' % p if detail else ""
    b = ' filter="url(#%s-b)"' % p if detail else ""
    v = ' filter="url(#%s-v)"' % p if detail else ""
    shade = pal[8]
    mid, A, B = _tip_edges(tip)
    E = tip[3]
    s = ['<g class="xm-hat">']
    if shadow:
        s.append('<path d="M-47 5C-30 18 30 18 47 5L46 13C30 27-30 27-46 13Z" fill="#06140c" opacity="%s"%s/>' % (".45" if detail else ".22", b))
    crown = "M-41-2C-39-26-26-50-6-64C6-72 22-70 30-56C37-44 42-24 43-2Z"
    s += ['<path d="%s" fill="url(#%s-r)"/>' % (crown, p), '<path d="%s" fill="url(#%s-s)"/>' % (crown, p),
          '<path d="M31-50C37-36 40-20 41-3" stroke="%s" stroke-width="7" fill="none" stroke-linecap="round" opacity=".42"%s/>' % (shade, v),
          '<path d="M-27-9C-24-24-16-36-5-44" stroke="%s" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".3"%s/>' % (pal[7], v)]
    if tipname in ("classic", "long"):
        # where the tip folds over the back, the body is in its shade
        s.append('<path d="M-34-40C-22-54-4-61 14-58" stroke="%s" stroke-width="6" fill="none" stroke-linecap="round" opacity=".45"%s/>' % (shade, v))
    # the tip: a soft tube that narrows to the pompom, lit along its crest, shaded underneath
    # (its root is rounded off where it leaves the crown, so the fold reads as soft cloth, not a cut end)
    s += ['<circle cx="%s" cy="%s" r="%s" fill="url(#%s-d)"/>' % (_f1(tip[0][0]), _f1(tip[0][1]), _f1(12.3), p),
          '<path d="%sL%sZ" fill="url(#%s-d)" stroke="%s" stroke-width=".6" stroke-opacity=".35" stroke-linejoin="round"/>'
          % (_pl(A), "L".join("%s %s" % (_f1(x), _f1(y)) for x, y in reversed(B)), p, shade),
          '<path d="%s" stroke="%s" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".5"%s/>'
          % (_pl([(x * .72 + m[0] * .28, y * .72 + m[1] * .28) for (x, y), m in zip(A[1:-3], mid[1:-3])]), pal[7], v),
          '<path d="%s" stroke="%s" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".5"%s/>'
          % (_pl([(x * .8 + m[0] * .2, y * .8 + m[1] * .2) for (x, y), m in zip(B[2:-2], mid[2:-2])]), shade, v)]
    s.append('<path d="M-41-4C-20 0 20 0 43-4L43-12C20-7-20-7-41-12Z" fill="%s" opacity=".38"%s/>' % (shade, v))
    # a little snowflake on the crown (drawn before the pompom and the brim)
    if acc == "snowflake":
        fx, fy = (-12, -30) if tipname != "forward" else (-10, -34)
        s.append('<g transform="translate(%s %s)" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".92">%s</g>'
                 % (fx, fy, "".join('<path d="M0 0V-10M0-6L-3-9M0-6L3-9" transform="rotate(%d)"/>' % a for a in range(0, 360, 60))))
    # the pompom (and, sometimes, a little gold bell hanging from it)
    if acc == "bell":
        bx, by = E[0], E[1] + pr * .75
        s.append('<g transform="translate(%s %s)"><path d="M0 0V3" stroke="#8a6a1e" stroke-width="1.4"/>'
                 '<path d="M-6.2 13C-5.6 6.5-4 3 0 3S5.6 6.5 6.2 13Z" fill="#e2b84a" stroke="#8a6a1e" stroke-width="1"/>'
                 '<path d="M-3.2 11C-3 7.4-2 5.4-.4 4.6" stroke="#fff3c4" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".8"/>'
                 '<circle cx="0" cy="13.6" r="2" fill="#8a6a1e"/></g>' % (_f1(bx), _f1(by)))
    if not detail:
        # (small copies: the pompom's fluffy edge as a few bumps, since there is no fur filter)
        s.append('<g fill="url(#%s-p)">%s</g>' % (p, "".join('<circle cx="%s" cy="%s" r="%s"/>' % (_f1(E[0] + math.cos(a) * pr * .8), _f1(E[1] + math.sin(a) * pr * .8), _f1(pr * .32))
                                                         for a in [k * math.pi / 4 for k in range(8)])))
    s.append('<g%s><circle cx="%s" cy="%s" r="%s" fill="url(#%s-p)"/></g>' % (z, _f1(E[0]), _f1(E[1]), _f1(pr), p))
    s.append('<circle cx="%s" cy="%s" r="%s" fill="#fff" opacity=".8"%s/>' % (_f1(E[0] - pr * .25), _f1(E[1] - pr * .34), _f1(pr * .35), v))
    # the fur brim: plain, fluffy (a scalloped, fuller edge), thick or slim (always plain white fur)
    brim = '<path d="%s" fill="url(#%s-f)"/><path d="%s" fill="url(#%s-e)"/>' % (BRIM, p, BRIM, p)
    if trim in ("thick", "slim"):
        k = 1.32 if trim == "thick" else .78
        brim = '<g transform="translate(0 2) scale(1 %s) translate(0 -2)">%s</g>' % (k, brim)
    if trim == "fluffy":
        bumps = []
        for i in range(9):
            t = i / 8.0
            x1, y1 = _bz((-50, -8), (-31, 1), (31, 1), (50, -8), t)
            x2, y2 = _bz((-50, 6), (-31, 16), (31, 16), (50, 6), t)
            bumps.append('<circle cx="%s" cy="%s" r="5.2"/><circle cx="%s" cy="%s" r="4.4"/>' % (_f1(x1), _f1(y1 - .5), _f1(x2), _f1(y2 - 2.2)))
        brim = '<g fill="url(#%s-f)">%s</g>' % (p, "".join(bumps)) + brim
    s.append('<g%s>%s</g>' % (z, brim))
    s += ['<path d="M-44-3C-25 5 25 5 44-3" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"%s/>' % v,
          '<path d="M-46 7C-26 15 26 15 46 7" stroke="#9d907c" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".5"%s/>' % v]
    if acc == "holly":
        # a sprig of holly on the brim, on the side away from the face
        s.append('<g transform="translate(-26 1)">'
                 '<path d="%s" fill="%s" transform="rotate(-160) scale(1.25)"/><path d="%s" fill="%s" transform="rotate(-25) scale(1.25)"/>'
                 '<circle cx="-2" cy="-1" r="3.6" fill="#c0283b"/><circle cx="3" cy="-2" r="3.3" fill="#a91f31"/><circle cx=".6" cy="2.6" r="3.1" fill="#b8263a"/>'
                 '<circle cx="-3" cy="-2.2" r="1" fill="#fff" opacity=".75"/></g>' % (HOLLY_LEAF, XPAL["pine"], HOLLY_LEAF, XPAL["pine2"]))
    s.append('</g>')
    return "".join(s)

def hat_variant(i, prefix, detail=True, shadow=True):
    """variant i of the hat family (brim centred on (0, 0), 100 wide, as hat_at(0, 0, 100)), with its own ids - since
    v6.98 the one soft Santa hat (soft_hat) with SANTA_HATS' small differences"""
    sy, droop, pom, brim, size = SANTA_HATS[i % len(SANTA_HATS)]
    return ('<g transform="scale(%s)"><defs>%s</defs>%s</g>' % (size, soft_hat_defs(prefix, droop, detail), soft_hat(prefix, sy, droop, pom, brim, detail, shadow=False)))

# ---------------------------------------------------------------------------------------------------------------
# Snow lying on top of a shape: wherever the shape's top edge is flat enough to hold it, a soft white cap,
# thicker on flat parts, gone on steep ones. The same rule (top edge per column, then the cap) is used by
# xmas.js for the letters of the wordmark, measured from the font on the page.
def _parse_poly(d):
    """M/L/A/Z path (the logo's S body) -> points; an arc is taken as a straight line to its end"""
    toks = re.findall(r"[MLAZ]|-?\d*\.?\d+(?:e-?\d+)?", d)
    pts, i, cmd = [], 0, None
    while i < len(toks):
        t = toks[i]
        if t in "MLAZ": cmd = t; i += 1; continue
        if cmd in ("M", "L"): pts.append((float(toks[i]), float(toks[i + 1]))); i += 2
        elif cmd == "A": pts.append((float(toks[i + 5]), float(toks[i + 6]))); i += 7
        else: i += 1
    return pts

def _n(v): return ("%.2f" % v).rstrip("0").rstrip(".")

def snow_cap(tops, x0, step, T, seed=1):
    """tops: the top edge's y for each column (None where empty), columns `step` apart from x0;
    T: the deepest snow. Snow holds only where the edge faces up and is nearly level (none past about 30 degrees):
    thickest in the middle of a flat top, thinning to its ends, now and then a small drip over the edge.
    Returns an SVG path (to fill white). xmas.js has the same rule for the letters (snowCap)."""
    r = random.Random(seed); ph = [r.uniform(0, 6.28) for _ in range(3)]
    n = len(tops); th = [0.0] * n
    for c in range(n):
        if tops[c] is None: continue
        a, b = max(0, c - 3), min(n - 1, c + 3)
        while tops[a] is None: a += 1
        while tops[b] is None: b -= 1
        slope = (tops[b] - tops[a]) / max(1e-6, (b - a) * step)
        f = max(0.0, 1 - abs(slope) / 0.85) ** 1.5
        x = x0 + c * step
        lump = 0.86 + 0.14 * math.sin(x / (T * 2.3) + ph[0]) + 0.08 * math.sin(x / (T * 0.9) + ph[1])
        th[c] = T * f * lump
    sm = [0.0] * n
    for c in range(n):
        if tops[c] is None: continue
        vals = [th[k] for k in range(max(0, c - 2), min(n, c + 3)) if tops[k] is not None]
        sm[c] = sum(vals) / len(vals)
    paths, c = [], 0
    while c < n:
        if tops[c] is None or sm[c] < T * 0.3: c += 1; continue
        e = c
        while e + 1 < n and tops[e + 1] is not None and sm[e + 1] >= T * 0.3 and abs(tops[e + 1] - tops[e]) < T * 0.6: e += 1
        L = e - c + 1; ln = L * step
        if ln >= T * 1.5:
            full = min(1.0, ln / (T * 7))
            drip = (r.choice((0.2, 0.25, 0.75, 0.8)) if ln > T * 5 and r.random() < 0.55 else -1)
            up, dn = [], []
            for j in range(L):
                k = c + j; u = (j + 0.5) / L
                taper = math.sin(math.pi * u) ** 0.7
                dr = 0 if drip < 0 else T * 0.95 * math.exp(-((u - drip) * ln / (T * 0.45)) ** 2)
                x = x0 + k * step; y = tops[k]
                up.append((x, y - sm[k] * taper * (0.7 + 0.3 * full))); dn.append((x, y + T * 0.16 * taper + dr))
            if L > 24: up, dn = up[::2], dn[::2]
            pts = up + dn[::-1]
            paths.append("M" + "L".join("%s %s" % (_n(px), _n(py)) for px, py in pts) + "Z")
        c = e + 1
    return "".join(paths)

def snow_on_polygon(pts, T=3.2, res=8, skip=None):
    """the snow on the top of a filled polygon (in its own units); skip(x, y) leaves a column out"""
    from PIL import Image, ImageDraw
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    x0, y0 = min(xs) - 2, min(ys) - 2
    W, H = int((max(xs) - x0 + 4) * res), int((max(ys) - y0 + 4) * res)
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).polygon([((x - x0) * res, (y - y0) * res) for x, y in pts], fill=255)
    px = im.load(); tops = []
    for cx in range(0, W, 2):
        t = None
        for cy in range(H):
            if px[cx, cy] > 128: t = cy / res + y0; break
        if t is not None and skip and skip(cx / res + x0, t): t = None
        tops.append(t)
    return snow_cap(tops, x0, 2 / res, T)

def logo_snow(body_d):
    """the snow on the logo's S (its body path, in the mark's coordinates); the head end, under the hat, left out"""
    return snow_on_polygon(_parse_poly(body_d), T=4.2, skip=lambda x, y: x > 80)

def logo_snow2(body_d):
    """the S's snow for the art-directed logo: it stops short of the neck, so the hat's pompom hangs clear of it"""
    return snow_on_polygon(_parse_poly(body_d), T=3.8, skip=lambda x, y: x > 50)

# F29 (2 Dec 2026, Eduardo: "better physics for the snow"): settled snow - the same rule as xmas.js settle() for the
# letters. In each thin column the shape's topmost edge (the only part the falling snow can reach) and its slope:
# as deep as the surface is level, thinning to nothing past ~45 degrees; the top smoothed (fills dips, thins over
# bumps); never steeper than its angle of repose; a narrow top holds only a low cap; a level top ending at a sharp
# edge rounds over it into a small overhang (now and then a drip). Deterministic: the same snow on every build.
def top_edge(polys, dx):
    segs, x0, x1 = [], 1e9, -1e9
    for p in polys:
        for (ax, ay), (bx, by) in zip(p, p[1:] + p[:1]):
            if ax == bx: continue
            segs.append((ax, ay, bx, by)); x0 = min(x0, ax, bx); x1 = max(x1, ax, bx)
    n = max(0, int(math.ceil((x1 - x0) / dx))); ys, sl = [], []
    for c in range(n):
        x = x0 + (c + 0.5) * dx; best = None; bs = 0.0
        for ax, ay, bx, by in segs:
            if not (min(ax, bx) <= x < max(ax, bx)): continue
            m = (by - ay) / (bx - ax); y = ay + (x - ax) * m
            if best is None or y < best: best, bs = y, m
        ys.append(best); sl.append(bs)
    return x0 + 0.5 * dx, ys, sl

def settle_snow(x0, dx, ys, sl, T, seed=1):
    """-> {"b": snow bodies, "h": sunlit tops, "s": shadows on the shape}, each a list of polygons [(x, y)...]"""
    n = len(ys); cap = []; out = {"b": [], "h": [], "s": []}
    for i in range(n):
        if ys[i] is None: cap.append(0.0); continue
        a = q = 0.0
        for k in range(max(0, i - 2), min(n - 1, i + 2) + 1):
            if ys[k] is not None and abs(ys[k] - ys[i]) < T * 0.5: a += sl[k]; q += 1
        deg = math.degrees(math.atan(abs(a / q))); x = x0 + i * dx
        g = 1.0 if deg <= 10 else 0.0 if deg >= 45 else 0.5 + 0.5 * math.cos(math.pi * (deg - 10) / 35)
        cap.append(T * g * (1 + 0.09 * math.sin(x / (T * 1.7) + seed * 1.37) + 0.05 * math.sin(x / (T * 0.61) + seed * 2.71)))
    X = lambda k: x0 + k * dx

    def run(r0, r1, a, b, c):
        W = (r1 - r0 + 1) * dx; f = min(1.0, (W / (T * 2.6)) ** 0.6)
        for i in range(r0, r1 + 1): c[i] *= f
        if W < T * 0.7 or max(c[i] for i in range(r0, r1 + 1)) < T * 0.2: return
        w = max(1, int(round(T * 0.35 / dx))); yt = {}
        for i in range(r0, r1 + 1):
            vals = [ys[j] - c[j] for j in range(max(r0, i - w), min(r1, i + w) + 1)]
            yt[i] = min(sum(vals) / len(vals), ys[i] - c[i] * 0.35)
        # (3 Dec 2026, "improve the snow on the logo") soft and pillowy: a gently domed top with rolling lumps
        for i in range(r0, r1 + 1):
            tt = (i - r0 + 0.5) / (r1 - r0 + 1); xx = X(i); dep = ys[i] - yt[i]
            lump = 0.17 * math.sin(xx / (T * 1.05) + seed * 3.1) + 0.08 * math.sin(xx / (T * 0.47) + seed * 5.3)
            yt[i] = ys[i] - dep * (0.84 + 0.2 * math.sin(math.pi * tt)) * (1 + lump)
        eL = r0 == a and c[r0] > T * 0.15 and cap[r0] > T * 0.4
        eR = r1 == b and c[r1] > T * 0.15 and cap[r1] > T * 0.4

        def corner(k, d):
            xe = X(k) + d * dx * 0.5; ye = ys[k]; ce = c[k]; nb = k + d; rr = min(ce * 0.8, W * 0.34)
            ov = ce * 0.16 + T * 0.03; dr = ce * 0.16
            if 0 <= nb < n and ys[nb] is not None: dr = min(dr, max(0.0, ys[nb] - ye) * 0.5)
            kk = k
            while kk != (r0 if d > 0 else r1) and abs(X(kk) - xe) < rr: kk -= d
            top = yt[kk]; xs = X(kk); yc = top + (ye + dr - top) * 0.55; N = 7
            up = [(xs + d * abs(xe + d * ov - xs) * math.sin(math.pi / 2 * m / N), yc - (yc - top) * math.cos(math.pi / 2 * m / N)) for m in range(N + 1)]
            h = abs(math.sin(seed * 12.9898 + xe * 78.233) * 43758.5453) % 1; drip = ce > T * 0.45 and h < 0.25
            lo = []
            for m in range(1, N + 1):
                p2 = math.pi / 2 * m / N; lx = xe + d * ov * math.cos(p2); ly = yc + (ye + dr - yc) * math.sin(p2)
                if drip: ly += ce * 0.42 * math.exp(-((lx - (xe + d * ov * 0.45)) / (ov * 0.3)) ** 2)
                lo.append((lx, ly))
            lo.append((xe, ye))
            return kk, up, lo

        cl = corner(r0, -1) if eL else None; cr = corner(r1, 1) if eR else None
        k0 = cl[0] if cl else r0; k1 = cr[0] if cr else r1
        U = [(X(i), yt[i]) for i in range(k0, k1 + 1)]
        B = [(X(i), ys[i] + min(T * 0.05, c[i] * 0.5)) for i in range(r0, r1 + 1)]
        Lup = cl[1][::-1] if cl else [(X(r0) - dx * 0.5, ys[r0])]; Llo = cl[2][::-1] if cl else []
        Rup = cr[1] if cr else [(X(r1) + dx * 0.5, ys[r1])]; Rlo = cr[2] if cr else []
        out["b"].append(Llo + Lup + U + Rup + Rlo + B[::-1])
        top = Lup + U + Rup
        def sy(px):
            k = int(round((px - x0) / dx)); return ys[r0] if k < r0 else ys[r1] if k > r1 else ys[k]
        out["h"].append(top + [(px, py + max(0.0, sy(px) - py) * 0.45) for px, py in top][::-1])
        out["s"].append(B + [(px, ys[r0 + ii] - c[r0 + ii] * 0.22) for ii, (px, py) in enumerate(B)][::-1])

    s0 = 0
    while s0 < n:
        if ys[s0] is None: s0 += 1; continue
        s1 = s0
        while s1 + 1 < n and ys[s1 + 1] is not None and abs(ys[s1 + 1] - ys[s1]) < T * 0.5: s1 += 1
        a, b = s0, s1; c = {}; w = max(1, int(round(T * 0.45 / dx))); K = math.tan(math.radians(35)) * dx; eps = T * 0.04
        for i in range(a, b + 1):
            vals = [cap[j] for j in range(max(a, i - w), min(b, i + w) + 1)]; c[i] = sum(vals) / len(vals)
        L = float("inf")
        for i in range(a, b + 1): L = 0.0 if c[i] <= eps else L + K; c[i] = min(c[i], L)
        L = float("inf")
        for i in range(b, a - 1, -1): L = 0.0 if c[i] <= eps else L + K; c[i] = min(c[i], L)
        i = a
        while i <= b:
            if c[i] <= eps: i += 1; continue
            r0 = i
            while i + 1 <= b and c[i + 1] > eps: i += 1
            run(r0, i, a, b, c); i += 1
        s0 = s1 + 1
    return out

def logo_snow3(body_d, skip_x=50.0, T=4.6):
    """the S's settled snow (F29): (body, sunlit top, shadow) path data in the mark's own coordinates; it stops short
    of the neck (x > skip_x), so the hat's pompom hangs clear of it"""
    dx = T / 12
    x0, ys, sl = top_edge([_parse_poly(body_d)], dx)
    ys = [None if (y is not None and x0 + i * dx > skip_x) else y for i, y in enumerate(ys)]
    out = settle_snow(x0, dx, ys, sl, T, seed=19)
    d = lambda polys: "".join("M" + "L".join("%s %s" % (_n(px), _n(py)) for px, py in p) + "Z" for p in polys)
    return d(out["b"]), d(out["h"]), d(out["s"])

# ---------------------------------------------------------------------------------------------------------------
def icon(favicon_svg, hat, snow):
    """the Christmas app icon: SnakeList's own icon (favicon.svg - its tile and its snake S, same colours) with the
    Santa hat on the snake's head and a little snow on top of the S"""
    # the S a little smaller and lower on the tile, so the hat has room
    s = re.sub(r'<svg x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)"',
               lambda m: '<svg x="%.2f" y="%.2f" width="%.2f" height="%.2f"' % (256 - float(m.group(1)) * .43 - 6, 512 - float(m.group(2)) * .86 - 30, float(m.group(1)) * .86, float(m.group(2)) * .86), favicon_svg, 1)
    i = s.find('<g class="snake-head"'); j = s.find("</g>", i)
    if i > 0: s = s[:j] + hat + s[j:]
    k = s.rfind("</svg>", 0, s.rfind("</svg>"))
    s = s[:k] + '<path d="%s" fill="#fff" opacity=".96"/>' % snow + s[k:]
    return s

# ---------------------------------------------------------------------------------------------------------------
# The Christmas Cabin's room, painted once at build time (tools/christmas-icons.js renders this SVG, with its
# textures and lighting filters, to xmas-cabin.webp). The page draws the living parts over it in the same
# 1000 x 600 coordinates - fire, lights, snowfall, the tree's decorations, stockings, presents, logs - at the
# places listed by cabin_data().
CW, CH = 1000, 600
VP = (500.0, 250.0)                 # the vanishing point of the room
BACK = (64.0, 34.0, 936.0, 446.0)   # the back wall: left, top, right, bottom
WIN = (112.0, 96.0, 322.0, 306.0)   # the window's glass
MANTEL_Y = 300.0
FIRE = (780.0, 446.0)               # the fire's base (middle of the firebox floor)
TREE_X, TREE_TOP, TREE_BASE = 452.0, 66.0, 498.0

def _persp(x, y, tx):
    """the point where the line from the vanishing point through (x, y) reaches x = tx"""
    k = (tx - VP[0]) / (x - VP[0])
    return VP[1] + (y - VP[1]) * k

def _tree():
    """the Christmas tree: tiers of drooping pine branches round a trunk, the ones at the back darker"""
    p = Pine(41); r = random.Random(17); p.stem = "#16301f"
    H = TREE_BASE - TREE_TOP
    def half(y): return 10 + (y - TREE_TOP) / H * 196
    tiers = 17
    # the leader at the very top
    p.branch((TREE_X, TREE_TOP + 70), (TREE_X - 1, TREE_TOP + 46), (TREE_X + 1, TREE_TOP + 22), (TREE_X, TREE_TOP), depth=.5, size=.3, twigs=False)
    for k in range(tiers):
        y = TREE_TOP + 18 + k * (H - 42) / (tiers - 1)
        w = half(y) * r.uniform(.92, 1.06)
        for side in (-1, 1):
            for j, (reach, depth, droop) in enumerate(((1.0, 0, .2), (.78, -1, .12), (.58, 1, .28))):
                if k < 2 and j: continue
                ln = w * reach * r.uniform(.9, 1.05)
                sz = .3 + .55 * (ln / 200)
                x0 = TREE_X + side * r.uniform(0, 4)
                x3 = TREE_X + side * ln; y3 = y + ln * droop + r.uniform(4, 12)
                p.branch((x0, y - 4), (x0 + side * ln * .35, y - 6), (x0 + side * ln * .7, y + ln * droop * .5), (x3, y3),
                         depth=depth + k * .01, size=sz)
        # the middle of the tree: short sprays straight down the centre, which hide the trunk
        for dx in (-7, 0, 7):
            ln = (H - 40) / (tiers - 1) * 1.6
            p.branch((TREE_X + dx, y - 6), (TREE_X + dx + r.uniform(-3, 3), y + ln * .33), (TREE_X + dx + r.uniform(-3, 3), y + ln * .66), (TREE_X + dx * 1.6, y + ln), depth=1.1, size=.3 + .3 * k / tiers, twigs=False)
        # branches coming toward us, which fill the middle and hide the trunk
        if k > 0:
            for _ in range(3 if k > 3 else 2):
                s2 = r.choice((-1, 1)); ln = half(y) * r.uniform(.22, .5); x0 = TREE_X + r.uniform(-6, 6)
                p.branch((x0, y - 2), (x0 + s2 * ln * .3, y + 4), (x0 + s2 * ln * .7, y + 12), (x0 + s2 * ln, y + 18 + ln * .15), depth=1.2 + r.uniform(0, .5), size=.28 + ln / 420)
    return p, half

def _pick(pts, n, gap, keep, seed):
    r = random.Random(seed); pts = [q for q in pts if keep(q)]; r.shuffle(pts); out = []
    for q in pts:
        if all((q[0] - o[0]) ** 2 + (q[1] - o[1]) ** 2 >= gap * gap for o in out): out.append(q)
        if len(out) >= n: break
    return sorted(out, key=lambda q: (q[1], q[0]))

def cabin_data():
    """where the page puts the living parts (all in the 1000 x 600 scene)"""
    p, half = _tree()
    front = lambda q: q[2] >= -0.2
    inside = lambda f0, f1: (lambda q: front(q) and f0 <= abs(q[0] - TREE_X) / max(1, half(q[1])) <= f1 and TREE_TOP + 30 < q[1] < TREE_BASE - 8)
    lights = _pick(p.pts, 46, 24, inside(.1, .98), 3)
    baubles = _pick(p.pts, 15, 46, inside(.3, .9), 5)
    orns = _pick([q for q in p.pts if all((q[0] - b[0]) ** 2 + (q[1] - b[1]) ** 2 > 900 for b in baubles)], 12, 52, inside(.2, .85), 7)
    garl = []
    for y in (150, 238, 326, 414):
        w0, w1 = half(y) * .9, half(y + 46) * .9
        garl.append("M%s %sQ%s %s %s %s" % (_f(TREE_X - w0), _f(y), _f(TREE_X), _f(y + 58), _f(TREE_X + w1), _f(y + 28)))
    beam = []
    for i in range(15):
        x = 20 + i * 69
        beam.append((x, 40 + 14 * math.sin(math.pi * ((x - 20) % 138) / 138)))
    rd = lambda L: [[round(q[0], 1), round(q[1], 1)] for q in L]
    return {"lights": rd(lights), "baubles": rd(baubles), "orns": rd(orns), "garland": garl, "beam": rd(beam),
            "top": [TREE_X, TREE_TOP - 4], "win": [WIN[0], WIN[1], WIN[2], WIN[3]], "fire": list(FIRE), "mantel": MANTEL_Y,
            "stockings": [684, 742, 818, 876], "basket": [902, 470]}

CABIN_DEFS = '''<defs>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.16" numOctaves="4" seed="4" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.12  0 0 0 0 0.06  0 0 0 0 0.02  0 0 0 1.3 -0.45" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gi"/>
 <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gi"/></feMerge></filter>
<filter id="bump" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="4" seed="9" result="n"/>
 <feDiffuseLighting in="n" surfaceScale="4.5" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>
 <feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="1.05" k2="0" k3="0" k4="0" result="m"/><feComposite in="m" in2="SourceGraphic" operator="in"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="soft2"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="tshadow" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="-10" dy="6" stdDeviation="8" flood-color="#120802" flood-opacity=".55"/></filter>
<linearGradient id="log" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3519"/><stop offset=".16" stop-color="#9b6436"/><stop offset=".34" stop-color="#b57a45"/><stop offset=".62" stop-color="#8d5a30"/><stop offset=".9" stop-color="#4f2d14"/><stop offset="1" stop-color="#2e1a0b"/></linearGradient>
<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f1b0c"/><stop offset=".5" stop-color="#5e3a1d"/><stop offset="1" stop-color="#25150a"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2c16"/><stop offset="1" stop-color="#7a4a26"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#091530"/><stop offset=".55" stop-color="#1c3560"/><stop offset="1" stop-color="#3f5f86"/></linearGradient>
<radialGradient id="moon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe8"/><stop offset=".35" stop-color="#fff4cf" stop-opacity=".9"/><stop offset=".42" stop-color="#cfe0ff" stop-opacity=".35"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></radialGradient>
<linearGradient id="snowhill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f8ff"/><stop offset="1" stop-color="#a9bdd6"/></linearGradient>
<linearGradient id="farhill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9cbe6"/><stop offset="1" stop-color="#6e86ad"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a39a8c"/><stop offset="1" stop-color="#6d665c"/></linearGradient>
<radialGradient id="firebox" cx=".5" cy=".95" r=".9"><stop offset="0" stop-color="#3a1a0a"/><stop offset=".45" stop-color="#140b06"/><stop offset="1" stop-color="#0d0805"/></radialGradient>
<radialGradient id="warm" cx="780" cy="420" r="560" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffb35c" stop-opacity=".55"/><stop offset=".35" stop-color="#ff9a3c" stop-opacity=".22"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
<radialGradient id="dark" cx="760" cy="410" r="760" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#d9c8b4"/><stop offset=".8" stop-color="#6f5a49"/><stop offset="1" stop-color="#4a3a2e"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".46" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#080402" stop-opacity=".62"/></radialGradient>
<linearGradient id="curt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a0e18"/><stop offset=".25" stop-color="#9a1f2e"/><stop offset=".5" stop-color="#6e1220"/><stop offset=".75" stop-color="#a8283a"/><stop offset="1" stop-color="#5a0e18"/></linearGradient>
<linearGradient id="mantel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a36b3a"/><stop offset=".3" stop-color="#7d4d26"/><stop offset="1" stop-color="#3c220f"/></linearGradient>
<linearGradient id="stoneshade" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
<clipPath id="wclip"><rect x="112" y="96" width="210" height="210"/></clipPath>
<clipPath id="backc"><rect x="0" y="0" width="1000" height="446"/></clipPath>
</defs>'''

def _logs_wall(x0, x1, y0, y1, seed):
    """horizontal logs with chinking, knots and checks"""
    r = random.Random(seed); out = []; y = y0; i = 0
    while y < y1:
        h = r.uniform(42, 48)
        out.append('<rect x="%s" y="%s" width="%s" height="%s" fill="url(#log)"/>' % (_f(x0), _f1(y), _f(x1 - x0), _f1(h)))
        # the log's round top catching the light (a soft highlight along it, brighter in places)
        out.append('<rect x="%s" y="%s" width="%s" height="3" fill="#e0a86a" opacity=".28"/>' % (_f(x0), _f1(y + h * .22), _f(x1 - x0)))
        for _ in range(r.randint(2, 4)):
            kx = r.uniform(x0 + 20, x1 - 20); ky = y + h * r.uniform(.35, .65)
            out.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#3d220e" opacity=".55"/><ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="none" stroke="#2a1507" stroke-width="1" opacity=".5"/>'
                       % (_f1(kx), _f1(ky), _f1(r.uniform(3, 6)), _f1(r.uniform(2, 3.4)), _f1(kx), _f1(ky), _f1(r.uniform(7, 11)), _f1(r.uniform(3.6, 5))))
        for _ in range(r.randint(3, 6)):
            cx = r.uniform(x0, x1); cy = y + h * r.uniform(.3, .7); ln = r.uniform(40, 160)
            out.append('<path d="M%s %sq%s %s %s %s" stroke="#2c1608" stroke-width="%s" fill="none" opacity=".45"/>' % (_f1(cx), _f1(cy), _f1(ln / 2), _f1(r.uniform(-2, 2)), _f1(ln), _f1(r.uniform(-1.5, 1.5)), _f1(r.uniform(.8, 1.6))))
        # the chinking between this log and the next, in shadow under the log's belly
        out.append('<rect x="%s" y="%s" width="%s" height="5" fill="#c9b48f"/><rect x="%s" y="%s" width="%s" height="2.4" fill="#2a1709" opacity=".7"/>' % (_f(x0), _f1(y + h - 1), _f(x1 - x0), _f(x0), _f1(y + h - 1), _f(x1 - x0)))
        y += h + 3; i += 1
    return '<g filter="url(#grain)">' + "".join(out) + '</g>'

def _stones(x0, x1, y0, y1, seed):
    r = random.Random(seed); out = []; y = y0; row = 0
    while y < y1:
        h = r.uniform(30, 40); x = x0 - (r.uniform(0, 30) if row % 2 else 0)
        while x < x1:
            w = r.uniform(38, 64)
            c = r.choice(["#7d7468", "#6b645b", "#8a8174", "#5f584f", "#74695c", "#857a6b", "#6f675e"])
            rx = r.uniform(6, 12)
            out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/>' % (_f1(x + 2), _f1(y + 2), _f1(w - 4), _f1(h - 4), _f1(rx), c))
            out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.5"/>' % (_f1(x + 3), _f1(y + 3), _f1(w - 6), _f1(h - 7), _f1(rx)))
            # each stone rounded: lit from above, in shadow underneath, and set back into darker mortar
            out.append('<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="url(#stoneshade)"/>' % (_f1(x + 2), _f1(y + 2), _f1(w - 4), _f1(h - 4), _f1(rx)))
            out.append('<path d="M%s %sh%s" stroke="#15110c" stroke-width="2" stroke-opacity=".55" stroke-linecap="round"/>' % (_f1(x + 2 + rx * .6), _f1(y + h - 1.2), _f1(max(2, w - 4 - rx * 1.2))))
            x += w
        y += h; row += 1
    return ('<g><rect x="%s" y="%s" width="%s" height="%s" fill="#262119"/><g filter="url(#bump)">%s</g></g>' % (_f(x0), _f(y0), _f(x1 - x0), _f(y1 - y0), "".join(out)))

def _window_view():
    r = random.Random(12); s = ['<g clip-path="url(#wclip)"><rect x="112" y="96" width="210" height="210" fill="url(#sky)"/>']
    for _ in range(60):
        s.append('<circle cx="%s" cy="%s" r="%s" fill="#fff" opacity="%s"/>' % (_f1(r.uniform(112, 322)), _f1(r.uniform(96, 220)), _f1(r.uniform(.35, 1.1)), _f1(r.uniform(.4, .95))))
    s.append('<circle cx="272" cy="134" r="40" fill="url(#moon)"/><circle cx="272" cy="134" r="12" fill="#fffaf0"/>')
    s.append('<path d="M100 236L140 206L176 222L214 192L250 214L284 198L330 226V320H100Z" fill="url(#farhill)" opacity=".9"/>')
    s.append('<path d="M140 206L150 214L158 210L166 216L176 222M214 192L222 200L230 197L240 207L250 214" stroke="#eef4ff" stroke-width="3" fill="none" opacity=".8"/>')
    # rows of pines standing on the hills, each with its trunk on the snow and a little snow on its branches
    def pine(x, base, h, col):
        w = h * .42; t = []
        t.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#2b1d14"/>' % (_f1(x - h * .035), _f1(base - h * .12), _f1(h * .07), _f1(h * .14)))
        for k in range(4):
            yy = base - h * .1 - k * h * .21; ww = w * (1 - k * .2)
            t.append('<path d="M%s %sL%s %sL%s %sZ" fill="%s"/>' % (_f1(x - ww), _f1(yy), _f1(x), _f1(yy - h * .34), _f1(x + ww), _f1(yy), col))
            t.append('<path d="M%s %sQ%s %s %s %s" stroke="#f2f6ff" stroke-width="%s" fill="none" opacity=".85"/>' % (_f1(x - ww * .7), _f1(yy - h * .06), _f1(x - ww * .2), _f1(yy - h * .18), _f1(x), _f1(yy - h * .3), _f1(max(.8, h * .03))))
        t.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#e9f0fb"/>' % (_f1(x), _f1(base), _f1(h * .26), _f1(h * .05)))
        return "".join(t)
    def hill(xs, y0, amp, ph): return [(x, y0 + amp * math.sin(x / 38 + ph)) for x in xs]
    mid = hill(range(100, 340, 4), 252, 6, 1.0)
    s.append('<path d="M100 330V%sL%sV330Z" fill="url(#snowhill)" opacity=".92"/>' % (_f1(mid[0][1]), "L".join("%s %s" % (_f(x), _f1(y)) for x, y in mid) + " 336 " + _f1(mid[-1][1])))
    for x in (126, 158, 196, 232, 268, 300):
        base = 252 + 6 * math.sin(x / 38 + 1.0) + 2
        s.append(pine(x + r.uniform(-4, 4), base, r.uniform(26, 38), "#1d3b33"))
    near = hill(range(100, 340, 4), 284, 4, 2.2)
    s.append('<path d="M100 330V%sL%sV330Z" fill="#f6f9ff"/>' % (_f1(near[0][1]), "L".join("%s %s" % (_f(x), _f1(y)) for x, y in near) + " 336 " + _f1(near[-1][1])))
    for x in (138, 212, 292):
        base = 284 + 4 * math.sin(x / 38 + 2.2) + 2
        s.append(pine(x + r.uniform(-5, 5), base, r.uniform(48, 62), "#163028"))
    s.append('<path d="M112 300Q160 288 220 296T322 292V306H112Z" fill="#fff"/>')
    # frost in the corners of the panes and a cold reflection on the glass
    for (cx, cy) in ((112, 306), (322, 306), (217, 201)):
        s.append('<circle cx="%s" cy="%s" r="40" fill="#e8f1ff" opacity=".22" filter="url(#soft)"/>' % (cx, cy))
    s.append('<path d="M130 96L190 96L130 200Z" fill="#fff" opacity=".06"/><path d="M228 96L262 96L228 160Z" fill="#fff" opacity=".05"/>')
    s.append('</g>')
    return "".join(s)

def cabin_svg():
    """the whole room as one SVG (rendered to a picture at build time)"""
    bl, bt, br, bb = BACK
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600" width="1000" height="600">', CABIN_DEFS]
    o.append('<rect width="1000" height="600" fill="#2a170b"/>')
    # back wall
    o.append(_logs_wall(bl, br, bt, bb + 10, 3))
    # side walls in perspective (the same logs, running toward us)
    for side in (-1, 1):
        ex = 0 if side < 0 else 1000; wx = bl if side < 0 else br
        poly = "%s 0 %s %s %s %s %s 600" % (ex, _f(wx), _f(bt), _f(wx), _f(bb), ex)
        rows = []; y = bt
        rr = random.Random(5 + side)
        while y < bb:
            h = rr.uniform(42, 48)
            ya, yb2 = _persp(wx, y, ex), _persp(wx, y + h, ex)
            rows.append('<path d="M%s %sL%s %sL%s %sL%s %sZ" fill="url(#log)"/>' % (_f(wx), _f1(y), ex, _f1(ya), ex, _f1(yb2), _f(wx), _f1(y + h)))
            rows.append('<path d="M%s %sL%s %s" stroke="#c9b48f" stroke-width="4"/>' % (_f(wx), _f1(y + h + 1), ex, _f1(_persp(wx, y + h + 1, ex))))
            y += h + 3
        o.append('<g filter="url(#grain)"><clipPath id="sw%d"><polygon points="%s"/></clipPath><g clip-path="url(#sw%d)">%s<polygon points="%s" fill="#140a03" opacity=".38"/></g></g>' % (side + 1, poly, side + 1, "".join(rows), poly))
    # floor: planks running away from us, with a warm sheen from the fire
    fl = ['<path d="M0 600L%s %sH%sL1000 600Z" fill="url(#floor)"/>' % (_f(bl), _f(bb), _f(br))]
    for i in range(-6, 30):
        xb = bl + i * 36
        if xb < -2000 or xb > 3000: continue
        xf = VP[0] + (xb - VP[0]) * (600 - VP[1]) / (bb - VP[1])
        fl.append('<path d="M%s %sL%s 600" stroke="#2b170a" stroke-width="1.6" opacity=".7"/>' % (_f1(xb), _f(bb), _f1(xf)))
    rr = random.Random(8)
    for j in range(7):
        yy = bb + (600 - bb) * ((j + .5) / 7) ** 1.3
        for _ in range(6):
            xx = rr.uniform(0, 1000)
            fl.append('<path d="M%s %sh%s" stroke="#2b170a" stroke-width="1.2" opacity=".5"/>' % (_f1(xx), _f1(yy), _f1(rr.uniform(-1.5, 1.5))))
    o.append('<g filter="url(#grain)">' + "".join(fl) + '</g>')
    o.append('<rect x="0" y="%s" width="1000" height="18" fill="#100803" opacity=".45" filter="url(#soft)"/>' % _f(bb - 4))
    # ceiling and the big beam
    o.append('<rect x="0" y="0" width="1000" height="%s" fill="#24140a"/>' % _f(bt))
    o.append('<g filter="url(#grain)"><rect x="0" y="0" width="1000" height="38" fill="url(#beam)"/></g><rect x="0" y="36" width="1000" height="6" fill="#120a04" opacity=".55" filter="url(#soft)"/>')
    # the window: deep frame, sill, curtains
    wx0, wy0, wx1, wy1 = WIN
    o.append('<rect x="%s" y="%s" width="%s" height="%s" rx="4" fill="#3b220f"/>' % (_f(wx0 - 18), _f(wy0 - 18), _f(wx1 - wx0 + 36), _f(wy1 - wy0 + 36)))
    o.append(_window_view())
    o.append('<path d="M%s %sL%s %sL%s %sL%s %sZ" fill="#2a1709" opacity=".85"/>' % (_f(wx0 - 8), _f(wy0 - 8), _f(wx0 + 4), _f(wy0 + 4), _f(wx0 + 4), _f(wy1 - 4), _f(wx0 - 8), _f(wy1 + 8)))
    o.append('<path d="M%s %sH%s" stroke="#4a2c15" stroke-width="9"/><path d="M%s %sV%s" stroke="#4a2c15" stroke-width="9"/>' % (_f(wx0), _f((wy0 + wy1) / 2), _f(wx1), _f((wx0 + wx1) / 2), _f(wy0), _f(wy1)))
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="none" stroke="#5a3519" stroke-width="12"/>' % (_f(wx0 - 6), _f(wy0 - 6), _f(wx1 - wx0 + 12), _f(wy1 - wy0 + 12)))
    o.append('<g filter="url(#grain)"><rect x="%s" y="%s" width="%s" height="16" rx="3" fill="#6b4220"/><rect x="%s" y="%s" width="%s" height="4" fill="#8a5a30"/></g>' % (_f(wx0 - 30), _f(wy1 + 10), _f(wx1 - wx0 + 60), _f(wx0 - 30), _f(wy1 + 10), _f(wx1 - wx0 + 60)))
    o.append('<rect x="%s" y="%s" width="%s" height="10" fill="#140a04" opacity=".5" filter="url(#soft)"/>' % (_f(wx0 - 28), _f(wy1 + 26), _f(wx1 - wx0 + 56)))
    # curtains, gathered and tied
    for side in (-1, 1):
        x = wx0 - 30 if side < 0 else wx1 + 30
        d = ('M%s 70Q%s 70 %s 70Q%s 190 %s 230Q%s 280 %s 330L%s 330Q%s 250 %s 70Z'
             % (_f(x), _f(x - side * 30), _f(x - side * 58), _f(x - side * 40), _f(x - side * 14), _f(x - side * 8), _f(x - side * 30), _f(x + side * 6), _f(x + side * 8), _f(x + side * 4)))
        o.append('<path d="%s" fill="url(#curt)" filter="url(#tshadow)"/>' % d)
        o.append('<path d="M%s 226q%s 8 %s 0" stroke="#d8b76a" stroke-width="5" fill="none" stroke-linecap="round"/>' % (_f(x - side * 26), _f(-side * 10), _f(side * 30)))
    o.append('<rect x="%s" y="62" width="%s" height="9" rx="4.5" fill="#2b1708"/><circle cx="%s" cy="66.5" r="7" fill="#b8913f"/><circle cx="%s" cy="66.5" r="7" fill="#b8913f"/>' % (_f(wx0 - 52), _f(wx1 - wx0 + 104), _f(wx0 - 54), _f(wx1 + 54)))
    # the fireplace: a stone chimney breast, firebox, hearth and a thick wooden mantel
    fx0, fx1 = 640.0, 922.0
    o.append('<rect x="%s" y="0" width="%s" height="%s" fill="#000" opacity=".35" filter="url(#soft2)"/>' % (_f(fx0 - 10), _f(fx1 - fx0 + 20), _f(bb + 6)))
    o.append(_stones(fx0, fx1, 38, bb, 21))
    o.append('<path d="M700 %sV392Q700 336 780 336Q860 336 860 392V%sZ" fill="#2a1d16"/>' % (_f(bb), _f(bb)))
    o.append('<path d="M708 %sV394Q708 344 780 344Q852 344 852 394V%sZ" fill="url(#firebox)"/>' % (_f(bb), _f(bb)))
    for k in range(4):
        o.append('<path d="M716 %sH844" stroke="#3a2015" stroke-width="1.2" opacity=".7"/>' % _f(372 + k * 18))
    # the charred logs in the fire (their glow is drawn by the page)
    o.append('<g filter="url(#grain)"><rect x="728" y="428" width="104" height="18" rx="9" fill="#3b2412"/><rect x="742" y="414" width="80" height="16" rx="8" fill="#4a2d16" transform="rotate(-9 782 422)"/></g>')
    o.append('<ellipse cx="732" cy="437" rx="4" ry="8" fill="#a5774a"/><ellipse cx="830" cy="437" rx="4" ry="8" fill="#a5774a"/>')
    o.append('<g filter="url(#bump)"><rect x="%s" y="%s" width="%s" height="28" rx="4" fill="#8f877a"/></g><rect x="%s" y="%s" width="%s" height="4" fill="#c7bfb2" opacity=".55"/>' % (_f(fx0 - 22), _f(bb - 2), _f(fx1 - fx0 + 44), _f(fx0 - 22), _f(bb - 2), _f(fx1 - fx0 + 44)))
    o.append('<g filter="url(#grain)"><rect x="%s" y="%s" width="%s" height="28" rx="3" fill="url(#mantel)"/></g>' % (_f(fx0 - 32), _f(MANTEL_Y), _f(fx1 - fx0 + 64)))
    o.append('<rect x="%s" y="%s" width="%s" height="12" fill="#0e0703" opacity=".55" filter="url(#soft)"/>' % (_f(fx0 - 28), _f(MANTEL_Y + 26), _f(fx1 - fx0 + 56)))
    # a pine wreath with a red bow on the chimney
    wp = Pine(77)
    for k in range(22):
        a0 = k / 22 * math.tau; a1 = a0 + .5
        wp.branch((780 + 40 * math.cos(a0), 210 + 40 * math.sin(a0)), (780 + 44 * math.cos(a0 + .17), 210 + 44 * math.sin(a0 + .17)),
                  (780 + 44 * math.cos(a0 + .34), 210 + 44 * math.sin(a0 + .34)), (780 + 40 * math.cos(a1), 210 + 40 * math.sin(a1)), depth=k % 3 - 1, size=.36, twigs=False)
    o.append('<g filter="url(#tshadow)">' + "".join(wp.svg_paths()) + '</g>')
    rr = random.Random(4)
    for k in range(9):
        a = rr.uniform(0, math.tau); o.append('<circle cx="%s" cy="%s" r="3.4" fill="#b0202f"/>' % (_f1(780 + 41 * math.cos(a)), _f1(210 + 41 * math.sin(a))))
    o.append('<path d="M780 252c-16-14-30-4-18 6zM780 252c16-14 30-4 18 6z" fill="#b0202f" stroke="#6e0f1b" stroke-width="1.2"/><path d="M776 256l-8 22M784 256l8 22" stroke="#b0202f" stroke-width="5" stroke-linecap="round"/><circle cx="780" cy="253" r="5" fill="#8a1522"/>')
    # the log basket by the hearth (its logs are drawn by the page)
    o.append('<g transform="translate(902 470)" filter="url(#tshadow)"><path d="M-6 30H96L88 84H2z" fill="#9a6b3a"/><path d="M-6 30H96L88 84H2z" fill="none" stroke="#5b3a1c" stroke-width="3"/>'
             '<path d="M0 42H92M2 54H90M3 66H89M4 77H88" stroke="#5b3a1c" stroke-width="2" opacity=".7"/><path d="M14 30V84M34 30V84M54 30V84M74 30V84" stroke="#5b3a1c" stroke-width="1.5" opacity=".5"/></g>')
    # a braided rug
    for k, c in enumerate(("#7a1b27", "#d9c7a0", "#2c5a3d", "#9a2534", "#d9c7a0", "#7a1b27")):
        o.append('<ellipse cx="500" cy="552" rx="%s" ry="%s" fill="%s"/>' % (_f(300 - k * 34), _f(46 - k * 5.4), c))
    o.append('<ellipse cx="500" cy="552" rx="300" ry="46" fill="none" stroke="#3c0c12" stroke-width="2" stroke-dasharray="3 4" opacity=".6"/>')
    # the tree: its shadow, the trunk, the branches, and a woven basket stand
    o.append('<ellipse cx="%s" cy="%s" rx="230" ry="34" fill="#0d0602" opacity=".55" filter="url(#soft2)"/>' % (_f(TREE_X - 20), _f(TREE_BASE + 16)))
    o.append('<path d="M%s %sL%s %sL%s %sZ" fill="#0b0602" opacity=".28" filter="url(#soft2)" transform="translate(-60 0)"/>' % (_f(TREE_X), _f(TREE_TOP + 20), _f(TREE_X - 210), _f(bb), _f(TREE_X + 120), _f(bb)))
    tp, half = _tree()
    o.append('<rect x="%s" y="%s" width="16" height="40" fill="#3a2210"/>' % (_f(TREE_X - 8), _f(TREE_BASE - 34)))
    o.append('<path d="M%s %sL%s %sQ%s %s %s %sZ" fill="#0e2618"/>' % (_f(TREE_X), _f(TREE_TOP + 24), _f(TREE_X + half(TREE_BASE) * .78), _f(TREE_BASE - 6),
             _f(TREE_X), _f(TREE_BASE + 12), _f(TREE_X - half(TREE_BASE) * .78), _f(TREE_BASE - 6)))
    o.append('<g filter="url(#tshadow)">' + "".join(tp.svg_paths()) + '</g>')
    o.append('<g filter="url(#grain)"><path d="M%s %sH%sL%s %sH%sZ" fill="#b5834a"/></g>' % (_f(TREE_X - 46), _f(TREE_BASE - 8), _f(TREE_X + 46), _f(TREE_X + 38), _f(TREE_BASE + 40), _f(TREE_X - 38)))
    o.append('<path d="M%s %sH%sM%s %sH%sM%s %sH%s" stroke="#7a522a" stroke-width="2.4"/>' % (_f(TREE_X - 44), _f(TREE_BASE + 4), _f(TREE_X + 44), _f(TREE_X - 42), _f(TREE_BASE + 16), _f(TREE_X + 42), _f(TREE_X - 40), _f(TREE_BASE + 28), _f(TREE_X + 40)))
    o.append('<rect x="%s" y="%s" width="96" height="7" rx="3" fill="#8c5f30"/>' % (_f(TREE_X - 48), _f(TREE_BASE - 10)))
    # light: the fire's warmth, the cold window light on the floor, a soft vignette
    o.append('<path d="M%s %sL%s %sL%s 600L%s 600Z" fill="#9fc0ff" opacity=".07" filter="url(#soft2)"/>' % (_f(WIN[0]), _f(bb), _f(WIN[2]), _f(bb), _f(WIN[2] + 120), _f(WIN[0] - 30)))
    o.append('<rect width="1000" height="600" fill="url(#dark)" style="mix-blend-mode:multiply"/>')
    o.append('<rect width="1000" height="600" fill="url(#warm)" style="mix-blend-mode:screen"/>')
    o.append('<rect width="1000" height="600" fill="url(#vig)"/>')
    o.append('</svg>')
    return "".join(o)
