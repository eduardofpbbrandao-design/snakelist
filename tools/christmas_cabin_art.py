"""The Christmas Cabin, painted at build time (H13, 5 Dec 2026 - "the current Cabin is not what I wanted").

Original SnakeList artwork, drawn as SVG by code (no outside images, nothing to license), rendered by
tools/christmas-icons.js to WebP pictures that the page only fetches when the Cabin is opened:

  cabin_svg()          the room as a wide panorama (x -300 .. 1300, y 0 .. 600): the old 1000 x 600 view is its
                       middle, so every place the page draws on (tree, fire, stockings, basket, window) keeps its
                       coordinates. The wings hold a reading corner with the collectibles cabinet (left) and the
                       front door with coat hooks and a bench (right).
  cabin_fg_svg()       the things standing nearest to you (armchair, side table and lamp; boots by the door), on a
                       transparent picture of their own - they slide a little faster than the room when you look
                       around (parallax), which is what makes the room feel deep.
  exterior_svg(day)    the cabin from outside in the snow, by night or by day (the entrance): log walls, a deep
                       snowy roof with icicles, a stone chimney, warm windows, lanterns, a snowy path and pines.
                       The door itself is drawn by the page (it swings open), so the doorway here shows the warm
                       room behind it.
  cabin_data()         where the page puts the living parts (tree spots, fire, stockings, cabinet shelves...).

Everything is deterministic (fixed random seeds), so rebuilding gives byte-identical pictures.
"""
import math, random
from christmas_art import Pine, _bez, _f, _f1

# ---------------------------------------------------------------------------------------------------------------
# the room
X0, X1, CH = -300.0, 1300.0, 600.0
RW = X1 - X0
VP = (500.0, 250.0)                    # the vanishing point
BACK = (-236.0, 34.0, 1236.0, 446.0)   # the back wall: left, top, right, bottom
WIN = (112.0, 96.0, 322.0, 306.0)      # the window's glass
MANTEL_Y = 300.0
FIRE = (780.0, 446.0)                  # the fire's base (middle of the firebox floor)
TREE_X, TREE_TOP, TREE_BASE = 452.0, 66.0, 498.0
CAB = (-226.0, 84.0, -90.0, 446.0)     # the collectibles cabinet (left, top, right, bottom)
CAB_SHELVES = (170.0, 236.0, 302.0)    # the tops of its three glass shelves
DOOR = (1046.0, 150.0, 1166.0, 446.0)  # the front door (inside)
DOORWIN = (1076.0, 186.0, 1136.0, 262.0)

def _persp(x, y, tx):
    k = (tx - VP[0]) / (x - VP[0])
    return VP[1] + (y - VP[1]) * k

def _lerp(a, b, t): return a + (b - a) * t
def _hx(h): h = h.lstrip("#"); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def _mix(a, b, t):
    x, y = _hx(a), _hx(b)
    return "#" + "".join("%02x" % max(0, min(255, int(round(_lerp(x[i], y[i], t))))) for i in range(3))

DEFS = '''<defs>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.16" numOctaves="4" seed="4" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.12  0 0 0 0 0.06  0 0 0 0 0.02  0 0 0 1.3 -0.45" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gi"/>
 <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gi"/></feMerge></filter>
<filter id="vgrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.16 0.006" numOctaves="4" seed="7" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.05  0 0 0 0 0.02  0 0 0 1.2 -0.42" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gi"/>
 <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gi"/></feMerge></filter>
<filter id="bump" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="4" seed="9" result="n"/>
 <feDiffuseLighting in="n" surfaceScale="4.5" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>
 <feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="1.05" k2="0" k3="0" k4="0" result="m"/><feComposite in="m" in2="SourceGraphic" operator="in"/></filter>
<filter id="fabric" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .5 -.12" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gi"/>
 <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gi"/></feMerge></filter>
<filter id="soft"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="soft1"><feGaussianBlur stdDeviation="2.5"/></filter>
<filter id="soft2"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="soft3"><feGaussianBlur stdDeviation="28"/></filter>
<filter id="tshadow" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="-8" dy="6" stdDeviation="7" flood-color="#120802" flood-opacity=".55"/></filter>
<filter id="cshadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="3" dy="5" stdDeviation="5" flood-color="#0b0502" flood-opacity=".6"/></filter>
<linearGradient id="log" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4e2d14"/><stop offset=".14" stop-color="#8f5b30"/><stop offset=".32" stop-color="#b07644"/><stop offset=".6" stop-color="#875629"/><stop offset=".88" stop-color="#4a2a12"/><stop offset="1" stop-color="#2a1709"/></linearGradient>
<linearGradient id="logv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1709"/><stop offset=".18" stop-color="#6e4422"/><stop offset=".42" stop-color="#a26c3c"/><stop offset=".7" stop-color="#7a4a24"/><stop offset="1" stop-color="#2a1709"/></linearGradient>
<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a170a"/><stop offset=".5" stop-color="#5a381c"/><stop offset="1" stop-color="#21130a"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3e2411"/><stop offset=".4" stop-color="#5e3a1d"/><stop offset="1" stop-color="#7c4c27"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#081430"/><stop offset=".55" stop-color="#1a335e"/><stop offset="1" stop-color="#3d5d85"/></linearGradient>
<radialGradient id="moon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe8"/><stop offset=".35" stop-color="#fff4cf" stop-opacity=".9"/><stop offset=".42" stop-color="#cfe0ff" stop-opacity=".35"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></radialGradient>
<linearGradient id="snowhill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f8ff"/><stop offset="1" stop-color="#a9bdd6"/></linearGradient>
<linearGradient id="farhill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9cbe6"/><stop offset="1" stop-color="#6e86ad"/></linearGradient>
<radialGradient id="firebox" cx=".5" cy=".92" r=".95"><stop offset="0" stop-color="#5a260c"/><stop offset=".3" stop-color="#2a1207"/><stop offset=".7" stop-color="#120805"/><stop offset="1" stop-color="#0a0604"/></radialGradient>
<linearGradient id="soot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050302" stop-opacity=".95"/><stop offset=".55" stop-color="#0b0604" stop-opacity=".55"/><stop offset="1" stop-color="#0b0604" stop-opacity="0"/></linearGradient>
<linearGradient id="curt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4e0c16"/><stop offset=".22" stop-color="#951e2d"/><stop offset=".45" stop-color="#63101d"/><stop offset=".72" stop-color="#a6273a"/><stop offset="1" stop-color="#520d17"/></linearGradient>
<linearGradient id="mantel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b47a44"/><stop offset=".18" stop-color="#8a5a2e"/><stop offset=".7" stop-color="#5a3519"/><stop offset="1" stop-color="#2e1a0b"/></linearGradient>
<linearGradient id="stoneshade" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
<linearGradient id="hearthtop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e564c"/><stop offset="1" stop-color="#8a7e6e"/></linearGradient>
<linearGradient id="iron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4440"/><stop offset=".4" stop-color="#25211f"/><stop offset="1" stop-color="#0e0c0b"/></linearGradient>
<linearGradient id="brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6e4f1a"/><stop offset=".35" stop-color="#f1d38a"/><stop offset=".6" stop-color="#b98c38"/><stop offset="1" stop-color="#5a3f12"/></linearGradient>
<linearGradient id="velvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c33446"/><stop offset=".55" stop-color="#8f1828"/><stop offset="1" stop-color="#560a16"/></linearGradient>
<linearGradient id="skirt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a0b17"/><stop offset=".3" stop-color="#9b1d2e"/><stop offset=".62" stop-color="#b62a3c"/><stop offset="1" stop-color="#6a0f1c"/></linearGradient>
<linearGradient id="fur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf2"/><stop offset=".6" stop-color="#efe6d6"/><stop offset="1" stop-color="#bfb3a0"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7b8" stop-opacity=".2"/><stop offset=".5" stop-color="#ffd896" stop-opacity=".08"/><stop offset="1" stop-color="#3a2210" stop-opacity=".25"/></linearGradient>
<linearGradient id="wood2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3b2010"/><stop offset=".2" stop-color="#6e4122"/><stop offset=".55" stop-color="#8a552b"/><stop offset=".85" stop-color="#5e371a"/><stop offset="1" stop-color="#2e190b"/></linearGradient>
<linearGradient id="door" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4c2a13"/><stop offset=".5" stop-color="#7a4a24"/><stop offset="1" stop-color="#4a2912"/></linearGradient>
<radialGradient id="tcore" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#03100a" stop-opacity=".95"/><stop offset=".7" stop-color="#061a10" stop-opacity=".55"/><stop offset="1" stop-color="#061a10" stop-opacity="0"/></radialGradient>
<radialGradient id="lfade" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity="1"/><stop offset=".55" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="warmglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb862" stop-opacity=".55"/><stop offset=".4" stop-color="#ff9a3c" stop-opacity=".2"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
<radialGradient id="lampglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd590" stop-opacity=".55"/><stop offset=".45" stop-color="#ffc06a" stop-opacity=".16"/><stop offset="1" stop-color="#ffc06a" stop-opacity="0"/></radialGradient>
<radialGradient id="coolglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9fc0ff" stop-opacity=".3"/><stop offset="1" stop-color="#9fc0ff" stop-opacity="0"/></radialGradient>
<radialGradient id="cabglow" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".5"/><stop offset=".6" stop-color="#ffcf80" stop-opacity=".14"/><stop offset="1" stop-color="#ffcf80" stop-opacity="0"/></radialGradient>
<linearGradient id="bookA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".3" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
<linearGradient id="ceilfall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080402" stop-opacity=".6"/><stop offset="1" stop-color="#080402" stop-opacity="0"/></linearGradient>
<clipPath id="wclip"><rect x="112" y="96" width="210" height="210"/></clipPath>
</defs>'''

# ---------------------------------------------------------------------------------------------------------------
# the Christmas tree (redesigned): tiers of drooping, layered branches round a hidden trunk. Each needle takes its
# shade from where it is: lit warm from the fire on the right, cool and darker on the window side, darker deep inside
# and under each tier (the tier above shades it), brighter at the branch tips - so the tree has real volume.
TPAL = ["#06180f", "#0a2216", "#0e2c1d", "#133824", "#18452c", "#1e5234", "#25603d", "#2e6f46", "#3a7f50", "#4b905b", "#5f9f66"]
WARM = "#8c9a46"     # the fire's light on the needles
COOL = "#3f7a78"     # the window's cold light

class TreePine(Pine):
    """Pine whose needles are shaded by their place on the tree (lit from the fire, shaded inside and under tiers)"""
    def __init__(self, seed, half):
        Pine.__init__(self, seed); self.half = half; self.stem = "#1b120a"
    def shade(self, x, y, depth, t, over=False):
        hw = max(12.0, self.half(y)); u = (x - TREE_X) / hw            # -1 window side .. 1 fire side
        tier_pos = self.tierpos(y)                                       # 0 top of a tier .. 1 its drooping edge
        L = 1.0 + depth * 1.5 + u * 1.5 + t * 1.9 + (0.9 if over else 0) + (1 - (y - TREE_TOP) / (TREE_BASE - TREE_TOP)) * 0.6
        L += self.r.gauss(0, 1.1)
        i = max(0, min(len(TPAL) - 1, int(round(L))))
        c = TPAL[i]
        if u > 0.25 and i >= 5 and self.r.random() < 0.55 * u: c = _mix(c, WARM, 0.22 + 0.25 * u)
        elif u < -0.45 and i >= 5 and self.r.random() < 0.4: c = _mix(c, COOL, 0.25)
        return c
    def tierpos(self, y):
        k = (y - TREE_TOP) / (TREE_BASE - TREE_TOP) * self.ntiers
        return k - math.floor(k)
    def branch(self, p0, p1, p2, p3, depth=0, size=1.0, twigs=True, frost=0.0):
        r = self.r
        n = max(8, int(56 * size))
        self.stems.append((depth, "M%s %sC%s %s %s %s %s %s" % tuple(_f(v) for v in (*p0, *p1, *p2, *p3)), 2.4 * size + 0.5))
        prev = p0
        for i in range(1, n + 1):
            t = i / n
            x, y = _bez(p0, p1, p2, p3, t)
            dx, dy = x - prev[0], y - prev[1]; prev = (x, y)
            self.pts.append((x, y, depth, size))
            a = math.atan2(dy, dx)
            taper = (1 - t * 0.5)
            for side in (-1, 1):
                for k in range(2 + (r.random() < 0.6)):
                    ang = a + side * r.uniform(0.7, 1.2) + r.uniform(-0.1, 0.1) + 0.25   # needles hang a little
                    ln = r.uniform(15, 25) * size * taper
                    self.needle(depth, x, y, ang, ln, self.shade(x, y, depth, t), round(r.uniform(1.9, 2.7) * (0.75 + 0.25 * size), 1))
            if r.random() < 0.75:
                ang = a + r.uniform(-0.45, 0.45) + r.choice((-1, 1)) * 0.5
                self.needle(depth + 0.5, x, y, ang, r.uniform(11, 18) * size * taper, self.shade(x, y, depth + .5, t, True), 2.1)
            if r.random() < 0.16 * t:
                self.needle(depth + 0.6, x, y, a + r.uniform(-0.3, 0.3), r.uniform(6, 10) * size, _mix(self.shade(x, y, depth + 1, 1, True), "#9cc47a", .25), 1.5)
            if twigs and i % max(2, int(5 / size)) == 0 and 0.1 < t < 0.92:
                side = r.choice((-1, 1)); ta = a + side * r.uniform(0.5, 0.85)
                tl = r.uniform(50, 95) * size * (1 - t * 0.5)
                q3 = (x + math.cos(ta) * tl, y + math.sin(ta) * tl + tl * .12)
                q1 = (x + math.cos(ta - side * 0.15) * tl * 0.35, y + math.sin(ta - side * 0.15) * tl * 0.35)
                q2 = (x + math.cos(ta + side * 0.1) * tl * 0.7, y + math.sin(ta + side * 0.1) * tl * 0.7 + tl * .06)
                self.branch((x, y), q1, q2, q3, depth - 0.3, size * 0.68, twigs=False)

def tree_half(y):
    """the tree's outline (the page spaces the decorations inside it with the same numbers)"""
    return 10 + (y - TREE_TOP) / (TREE_BASE - TREE_TOP) * 196

NTIERS = 17
def _tree():
    """the branch layout: 17 rows of drooping branches (sides, half-turned and towards us), short sprays down the middle"""
    p = TreePine(41, tree_half); p.ntiers = NTIERS; r = random.Random(17)
    H = TREE_BASE - TREE_TOP
    p.branch((TREE_X, TREE_TOP + 70), (TREE_X - 1, TREE_TOP + 46), (TREE_X + 1, TREE_TOP + 22), (TREE_X, TREE_TOP), depth=.5, size=.3, twigs=False)
    rows = []
    for k in range(NTIERS):
        y = TREE_TOP + 18 + k * (H - 42) / (NTIERS - 1)
        w = tree_half(y) * r.uniform(.94, 1.05)
        rows.append((y, w))
        for side in (-1, 1):
            for j, (reach, depth, droop) in enumerate(((1.0, 0, .22), (.8, -1, .14), (.6, 1, .3))):
                if k < 2 and j: continue
                ln = w * reach * r.uniform(.9, 1.05)
                sz = .3 + .55 * (ln / 200)
                x0 = TREE_X + side * r.uniform(0, 4)
                x3 = TREE_X + side * ln; y3 = y + ln * droop + r.uniform(4, 12)
                p.branch((x0, y - 4), (x0 + side * ln * .35, y - 6), (x0 + side * ln * .7, y + ln * droop * .5), (x3, y3), depth=depth + k * .01, size=sz)
        for dx in (-7, 0, 7):
            ln = (H - 40) / (NTIERS - 1) * 1.6
            p.branch((TREE_X + dx, y - 6), (TREE_X + dx + r.uniform(-3, 3), y + ln * .33), (TREE_X + dx + r.uniform(-3, 3), y + ln * .66), (TREE_X + dx * 1.6, y + ln), depth=1.1, size=.3 + .3 * k / NTIERS, twigs=False)
        if k > 0:
            for _ in range(3 if k > 3 else 2):
                s2 = r.choice((-1, 1)); ln = tree_half(y) * r.uniform(.22, .55); x0 = TREE_X + r.uniform(-6, 6)
                p.branch((x0, y - 2), (x0 + s2 * ln * .3, y + 4), (x0 + s2 * ln * .7, y + 12), (x0 + s2 * ln, y + 18 + ln * .15), depth=1.2 + r.uniform(0, .5), size=.28 + ln / 420)
    return p, rows

def tree_svg():
    p, rows = _tree()
    o = []
    # the tree's body: a dark cone behind the branches (nothing shows through), its edge in soft drooping scallops
    pts = [(TREE_X, TREE_TOP + 24)]
    for (y, w) in rows[2:]:
        pts.append((TREE_X + w * .86, y + w * .2))
    right = pts[:]; left = [(2 * TREE_X - x, y) for (x, y) in reversed(pts[1:])]
    bot = TREE_BASE + 4
    d = "M" + "L".join("%s %s" % (_f1(x), _f1(y)) for x, y in right) + "Q%s %s %s %s" % (_f1(TREE_X), _f1(bot + 22), _f1(left[0][0]), _f1(left[0][1])) + "L" + "L".join("%s %s" % (_f1(x), _f1(y)) for x, y in left) + "Z"
    o.append('<path d="%s" fill="#07190f"/>' % d)
    o.append('<ellipse cx="%s" cy="%s" rx="80" ry="200" fill="url(#tcore)"/>' % (_f(TREE_X + 4), _f((TREE_TOP + TREE_BASE) / 2 + 30)))
    o.append('<g filter="url(#tshadow)">' + "".join(p.svg_paths()) + '</g>')
    # the inside of the tree, in shadow between the rows of branches
    for (y, w) in rows[1:-1:2]:
        o.append('<ellipse cx="%s" cy="%s" rx="%s" ry="5" fill="#020a05" opacity=".22" filter="url(#soft1)"/>' % (_f(TREE_X + 4), _f1(y + 2), _f1(w * .42)))
    # the fire's warm light on its right side, a cool rim from the window on the left, darker towards the bottom
    o.append('<path d="M%s %sL%s %sL%s %sZ" fill="#ffb35c" opacity=".16" filter="url(#soft2)" style="mix-blend-mode:screen"/>' % (_f(TREE_X + 20), _f(TREE_TOP + 60), _f(TREE_X + 210), _f(TREE_BASE), _f(TREE_X + 70), _f(TREE_BASE)))
    o.append('<path d="M%s %sL%s %sL%s %sZ" fill="#8fb4ff" opacity=".08" filter="url(#soft2)" style="mix-blend-mode:screen"/>' % (_f(TREE_X - 12), _f(TREE_TOP + 50), _f(TREE_X - 205), _f(TREE_BASE), _f(TREE_X - 160), _f(TREE_BASE)))
    return "".join(o), p

# ---------------------------------------------------------------------------------------------------------------
def _logs_wall(x0, x1, y0, y1, seed, vert=False):
    """horizontal logs with chinking, knots, checks and a little colour variation from log to log"""
    r = random.Random(seed); out = []; y = y0
    while y < y1:
        h = r.uniform(42, 48)
        out.append('<rect x="%s" y="%s" width="%s" height="%s" fill="url(#log)"/>' % (_f(x0), _f1(y), _f(x1 - x0), _f1(h)))
        tone = r.choice(("#3a1e0a", "#5a3412", "#2a1406", "#6a4220"))
        out.append('<rect x="%s" y="%s" width="%s" height="%s" fill="%s" opacity="%s"/>' % (_f(x0), _f1(y), _f(x1 - x0), _f1(h), tone, _f1(r.uniform(.05, .18))))
        out.append('<rect x="%s" y="%s" width="%s" height="3" fill="#e0a86a" opacity=".26"/>' % (_f(x0), _f1(y + h * .22), _f(x1 - x0)))
        for _ in range(int((x1 - x0) / 300) + r.randint(1, 3)):
            kx = r.uniform(x0 + 20, x1 - 20); ky = y + h * r.uniform(.35, .65)
            out.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#3d220e" opacity=".55"/><ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="none" stroke="#2a1507" stroke-width="1" opacity=".5"/>'
                       % (_f1(kx), _f1(ky), _f1(r.uniform(3, 6)), _f1(r.uniform(2, 3.4)), _f1(kx), _f1(ky), _f1(r.uniform(7, 11)), _f1(r.uniform(3.6, 5))))
        for _ in range(int((x1 - x0) / 180) + r.randint(2, 4)):
            cx = r.uniform(x0, x1); cy = y + h * r.uniform(.3, .7); ln = r.uniform(40, 160)
            out.append('<path d="M%s %sq%s %s %s %s" stroke="#2c1608" stroke-width="%s" fill="none" opacity=".45"/>' % (_f1(cx), _f1(cy), _f1(ln / 2), _f1(r.uniform(-2, 2)), _f1(ln), _f1(r.uniform(-1.5, 1.5)), _f1(r.uniform(.8, 1.6))))
        out.append('<rect x="%s" y="%s" width="%s" height="5" fill="#c4ad86"/><rect x="%s" y="%s" width="%s" height="2.4" fill="#2a1709" opacity=".7"/>' % (_f(x0), _f1(y + h - 1), _f(x1 - x0), _f(x0), _f1(y + h - 1), _f(x1 - x0)))
        y += h + 3
    return '<g filter="url(#grain)">' + "".join(out) + '</g>'

def _post(x, w, y0, y1):
    """an upright corner log with its rounded face lit from the fire"""
    return ('<g filter="url(#vgrain)"><rect x="%s" y="%s" width="%s" height="%s" fill="url(#logv)"/></g>'
            '<rect x="%s" y="%s" width="%s" height="%s" fill="#000" opacity=".25" filter="url(#soft)"/>' % (_f(x - w / 2), _f(y0), _f(w), _f(y1 - y0), _f(x + w / 2), _f(y0), _f(8), _f(y1 - y0)))

def _stone(r, x, y, w, h, cols):
    """one river stone: an irregular rounded shape, lit from above, in shadow underneath, set in dark mortar"""
    c = r.choice(cols); cx, cy = x + w / 2, y + h / 2; rx, ry = w / 2 - 1.2, h / 2 - 1.2
    n = 12; pts = []; ph = r.uniform(0, 1)
    for i in range(n):
        a = (i + ph) / n * math.tau; k = r.uniform(.9, 1.03); ca, sa = math.cos(a), math.sin(a)
        # a rounded-square stone (superellipse), a little uneven
        px = math.copysign(abs(ca) ** .55, ca); py = math.copysign(abs(sa) ** .55, sa)
        pts.append((cx + px * rx * k, cy + py * ry * k))
    d = "M%s %s" % (_f1((pts[-1][0] + pts[0][0]) / 2), _f1((pts[-1][1] + pts[0][1]) / 2))
    for i in range(n):
        q, nx = pts[i], pts[(i + 1) % n]
        d += "Q%s %s %s %s" % (_f1(q[0]), _f1(q[1]), _f1((q[0] + nx[0]) / 2), _f1((q[1] + nx[1]) / 2))
    d += "Z"
    return ('<path d="%s" fill="%s"/><path d="%s" fill="url(#stoneshade)"/>' % (d, c, d) +
            '<path d="M%s %sQ%s %s %s %s" stroke="#fff" stroke-opacity=".16" stroke-width="1.6" fill="none" stroke-linecap="round"/>' % (_f1(cx - rx * .6), _f1(cy - ry * .55), _f1(cx), _f1(cy - ry * 1.02), _f1(cx + rx * .55), _f1(cy - ry * .6)))

STONES = ["#867a6a", "#73685b", "#8f8270", "#62594e", "#7d7060", "#9a8b76", "#6c6256", "#a69580", "#7a6a58", "#8b7d6b"]
def _stones(x0, x1, y0, y1, seed, skip=None):
    r = random.Random(seed); out = []; y = y0; row = 0
    while y < y1:
        h = r.uniform(28, 38); x = x0 - (r.uniform(0, 30) if row % 2 else 0)
        while x < x1:
            w = r.uniform(36, 62)
            if not (skip and skip(x + w / 2, y + h / 2)): out.append(_stone(r, x, y, w, h, STONES))
            x += w
        y += h; row += 1
    # clipped to its own rectangle: no stone pokes out past the chimney's edge
    cid = "stc%d" % seed
    return '<g><clipPath id="%s"><rect x="%s" y="%s" width="%s" height="%s"/></clipPath><g clip-path="url(#%s)"><rect x="%s" y="%s" width="%s" height="%s" fill="#17120d"/><g filter="url(#bump)">%s</g></g></g>' % (
        cid, _f(x0), _f(y0), _f(x1 - x0), _f(y1 - y0), cid, _f(x0), _f(y0), _f(x1 - x0), _f(y1 - y0), "".join(out))

def _window_view():
    r = random.Random(12); s = ['<g clip-path="url(#wclip)"><rect x="112" y="96" width="210" height="210" fill="url(#sky)"/>']
    for _ in range(60):
        s.append('<circle cx="%s" cy="%s" r="%s" fill="#fff" opacity="%s"/>' % (_f1(r.uniform(112, 322)), _f1(r.uniform(96, 220)), _f1(r.uniform(.35, 1.1)), _f1(r.uniform(.4, .95))))
    s.append('<circle cx="272" cy="134" r="40" fill="url(#moon)"/><circle cx="272" cy="134" r="12" fill="#fffaf0"/>')
    s.append('<path d="M100 236L140 206L176 222L214 192L250 214L284 198L330 226V320H100Z" fill="url(#farhill)" opacity=".9"/>')
    s.append('<path d="M140 206L150 214L158 210L166 216L176 222M214 192L222 200L230 197L240 207L250 214" stroke="#eef4ff" stroke-width="3" fill="none" opacity=".8"/>')
    def pine(x, base, h, col):
        w = h * .42; t = ['<rect x="%s" y="%s" width="%s" height="%s" fill="#2b1d14"/>' % (_f1(x - h * .035), _f1(base - h * .12), _f1(h * .07), _f1(h * .14))]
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
        s.append(pine(x + r.uniform(-4, 4), 252 + 6 * math.sin(x / 38 + 1.0) + 2, r.uniform(26, 38), "#1d3b33"))
    near = hill(range(100, 340, 4), 284, 4, 2.2)
    s.append('<path d="M100 330V%sL%sV330Z" fill="#f6f9ff"/>' % (_f1(near[0][1]), "L".join("%s %s" % (_f(x), _f1(y)) for x, y in near) + " 336 " + _f1(near[-1][1])))
    for x in (138, 212, 292):
        s.append(pine(x + r.uniform(-5, 5), 284 + 4 * math.sin(x / 38 + 2.2) + 2, r.uniform(48, 62), "#163028"))
    s.append('<path d="M112 300Q160 288 220 296T322 292V306H112Z" fill="#fff"/>')
    for (cx, cy) in ((112, 306), (322, 306), (217, 201)):
        s.append('<circle cx="%s" cy="%s" r="40" fill="#e8f1ff" opacity=".22" filter="url(#soft)"/>' % (cx, cy))
    s.append('<path d="M130 96L190 96L130 200Z" fill="#fff" opacity=".06"/><path d="M228 96L262 96L228 160Z" fill="#fff" opacity=".05"/></g>')
    return "".join(s)

def _garland(pts, seed, size=.34, berries=True, cones=True):
    """a thick pine bough garland along a list of points, with pine cones and holly berries"""
    gp = Pine(seed); r = random.Random(seed + 1); out = []
    for (a, b) in zip(pts, pts[1:]):
        gp.branch(a, (_lerp(a[0], b[0], .33), _lerp(a[1], b[1], .33) + 4), (_lerp(a[0], b[0], .66), _lerp(a[1], b[1], .66) + 4), b, depth=r.uniform(-1, 1), size=size, twigs=False)
        gp.branch(b, (_lerp(b[0], a[0], .3), _lerp(b[1], a[1], .3) + 7), (_lerp(b[0], a[0], .7), _lerp(b[1], a[1], .7) + 6), a, depth=r.uniform(-1, 1), size=size * .85, twigs=False)
    out.append('<g filter="url(#tshadow)">' + "".join(gp.svg_paths()) + '</g>')
    for i, (x, y) in enumerate(pts[1:-1]):
        if cones and i % 2 == 0: out.append(_cone(x + r.uniform(-6, 6), y + 6, .8))
        if berries:
            for _ in range(3):
                bx, by = x + r.uniform(-9, 9), y + r.uniform(-2, 8)
                out.append('<circle cx="%s" cy="%s" r="2.8" fill="#b3182b"/><circle cx="%s" cy="%s" r=".9" fill="#ffb3bb"/>' % (_f1(bx), _f1(by), _f1(bx - .9), _f1(by - .9)))
    return "".join(out)

def _cone(x, y, s=1.0):
    o = ['<g transform="translate(%s %s) scale(%s)">' % (_f1(x), _f1(y), _f1(s)), '<ellipse cx="0" cy="8" rx="6" ry="10" fill="#3a2010"/>']
    for row in range(5):
        yy = row * 3.6
        for k in (-1, 0, 1):
            o.append('<path d="M%s %sq%s %s %s 0" fill="#8a5a2e" stroke="#2a1709" stroke-width=".5"/>' % (_f1(k * 3.4 - 2.8), _f1(yy + 1), _f1(2.8), _f1(3.4), _f1(5.6)))
    o.append('<path d="M-3 1q3 -2 6 0" stroke="#e8dcc8" stroke-width="1" fill="none" opacity=".6"/></g>')
    return "".join(o)

def _fireplace():
    o = []
    fx0, fx1, bb = 640.0, 922.0, BACK[3]
    # the chimney breast casts a soft shadow on the wall and shows its left side (it stands out from the wall)
    o.append('<rect x="%s" y="0" width="%s" height="%s" fill="#000" opacity=".35" filter="url(#soft2)"/>' % (_f(fx0 - 16), _f(fx1 - fx0 + 30), _f(bb + 6)))
    o.append('<path d="M%s 38L%s 38L%s %sL%s %sZ" fill="#2b241c"/>' % (_f(fx0 - 14), _f(fx0), _f(fx0), _f(bb), _f(fx0 - 14), _f(bb + 4)))
    o.append(_stones(fx0 - 14, fx0, 38, bb, 31))
    o.append('<rect x="%s" y="38" width="14" height="%s" fill="#0d0905" opacity=".5"/>' % (_f(fx0 - 14), _f(bb - 38)))   # the side face, in shadow
    # river stones; the opening is left out (the brick firebox goes there)
    skip = lambda x, y: 690 < x < 870 and y > 326
    o.append(_stones(fx0, fx1, 38, bb, 21, skip))
    # the arch of the opening: wedge stones round it, a keystone at the top
    cx, ay, rw = 780.0, 392.0, 92.0
    r = random.Random(9); n = 11
    for i in range(n):
        a0 = math.pi + i * math.pi / n; a1 = a0 + math.pi / n
        ri, ro = rw, rw + 26 + (8 if i == n // 2 else 0)
        pts = [(cx + ri * math.cos(a0), ay + ri * math.sin(a0) * .62), (cx + ro * math.cos(a0), ay + ro * math.sin(a0) * .62 - (6 if i == n // 2 else 0)),
               (cx + ro * math.cos(a1), ay + ro * math.sin(a1) * .62 - (6 if i == n // 2 else 0)), (cx + ri * math.cos(a1), ay + ri * math.sin(a1) * .62)]
        c = r.choice(STONES[2:])
        o.append('<path d="M%sZ" fill="%s" stroke="#1a1510" stroke-width="2.4" stroke-linejoin="round"/>' % ("L".join("%s %s" % (_f1(x), _f1(y)) for x, y in pts), c))
        o.append('<path d="M%sZ" fill="url(#stoneshade)"/>' % "L".join("%s %s" % (_f1(x), _f1(y)) for x, y in pts))
    # the jambs (upright stones each side of the opening)
    for (x0, x1) in ((664.0, 688.0), (872.0, 896.0)):
        y = 392.0
        while y < bb - 4:
            h = r.uniform(24, 30); o.append(_stone(r, x0, y, x1 - x0, min(h, bb - y), STONES)); y += h
    # the firebox: brick back wall in herringbone-ish courses, angled sides, soot above, glowing floor
    o.append('<path d="M688 %sV392A92 57 0 0 1 872 392V%sZ" fill="#1a0e08"/>' % (_f(bb), _f(bb)))
    bricks = []
    for row in range(9):
        y = 352 + row * 10.5
        off = 0 if row % 2 else 13
        for k in range(-1, 9):
            x = 724 + off + k * 26
            bricks.append('<rect x="%s" y="%s" width="24" height="9" rx="1.5" fill="%s"/>' % (_f1(x), _f1(y), r.choice(("#4a2214", "#57291a", "#3e1c10", "#5e3020"))))
    o.append('<g clip-path="url(#fbclip)"><g filter="url(#grain)">' + "".join(bricks) + '</g>'
             '<path d="M688 %sL730 %sL730 360L688 340Z" fill="#2a140a" opacity=".85"/><path d="M872 %sL830 %sL830 360L872 340Z" fill="#2a140a" opacity=".7"/>' % (_f(bb), _f(bb - 18), _f(bb), _f(bb - 18)) +
             '<rect x="688" y="330" width="184" height="86" fill="url(#soot)"/>'
             '<ellipse cx="780" cy="%s" rx="90" ry="34" fill="url(#firebox)" style="mix-blend-mode:screen"/></g>' % _f(bb - 2))
    # the iron grate and andirons with split logs on them (the page draws the flames and embers over these)
    o.append('<g><path d="M716 %sH844" stroke="#151110" stroke-width="5" stroke-linecap="round"/>' % _f(bb - 10) +
             ''.join('<path d="M%s %sv12" stroke="#1d1816" stroke-width="3"/>' % (_f(x), _f(bb - 18)) for x in range(724, 842, 14)) +
             '<path d="M712 %sv-26q0-8 8-8" stroke="url(#iron)" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="720" cy="%s" r="5" fill="url(#brass)"/>' % (_f(bb), _f(bb - 36)) +
             '<path d="M848 %sv-26q0-8-8-8" stroke="url(#iron)" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="840" cy="%s" r="5" fill="url(#brass)"/></g>' % (_f(bb), _f(bb - 36)))
    o.append('<g filter="url(#grain)"><rect x="726" y="%s" width="108" height="17" rx="8.5" fill="#3a2211"/><rect x="738" y="%s" width="86" height="15" rx="7.5" fill="#4b2c15" transform="rotate(-8 781 %s)"/>'
             '<rect x="752" y="%s" width="64" height="13" rx="6.5" fill="#2e1a0c" transform="rotate(10 784 %s)"/></g>' % (_f(bb - 26), _f(bb - 40), _f(bb - 33), _f(bb - 50), _f(bb - 44)))
    o.append('<path d="M730 %sh100" stroke="#ff8a2a" stroke-width="2.6" opacity=".75" stroke-linecap="round"/><path d="M742 %sh74" stroke="#ffb347" stroke-width="1.6" opacity=".6"/>' % (_f(bb - 10), _f(bb - 24)))
    o.append('<ellipse cx="729" cy="%s" rx="4" ry="8" fill="#a5774a"/><ellipse cx="833" cy="%s" rx="4" ry="8" fill="#a5774a"/><circle cx="833" cy="%s" r="2" fill="none" stroke="#6a4424"/>' % (_f(bb - 17), _f(bb - 17), _f(bb - 17)))
    # the raised stone hearth, its top face catching the firelight
    o.append('<path d="M%s %sL%s %sL%s %sL%s %sZ" fill="url(#hearthtop)"/>' % (_f(fx0 - 26), _f(bb - 2), _f(fx1 + 26), _f(bb - 2), _f(fx1 + 38), _f(bb + 14), _f(fx0 - 38), _f(bb + 14)))
    o.append("".join('<path d="M%s %sL%s %s" stroke="#2a241d" stroke-width="1.6"/>' % (_f1(x), _f(bb - 2), _f1(x + (x - 780) * .06), _f(bb + 14)) for x in range(int(fx0 + 20), int(fx1), 58)))
    o.append('<g filter="url(#bump)">' + "".join('<rect x="%s" y="%s" width="%s" height="22" rx="4" fill="%s"/>' % (_f1(x), _f(bb + 14), _f1(w - 3), c)
             for x, w, c in ((fx0 - 38, 70, "#7d7468"), (fx0 + 32, 84, "#8a8174"), (fx0 + 116, 76, "#746a5e"), (fx0 + 192, 92, "#857a6b"), (fx0 + 284, 74.0, "#7a7064"))) + '</g>')
    o.append('<rect x="%s" y="%s" width="%s" height="6" fill="#0d0704" opacity=".5" filter="url(#soft1)"/>' % (_f(fx0 - 38), _f(bb + 34), _f(fx1 - fx0 + 76)))
    o.append('<path d="M%s %sH%s" stroke="#ffd7a0" stroke-width="1.6" opacity=".35"/>' % (_f(fx0 - 26), _f(bb - 1), _f(fx1 + 26)))
    # the mantel: a rough-hewn timber beam on two stone corbels, its left end showing
    mx0, mx1 = fx0 - 36, fx1 + 36
    for cxx in (fx0 + 6, fx1 - 6):
        o.append('<path d="M%s %sh28v18q-4 18-28 24z" fill="#5d5348" stroke="#1a1510" stroke-width="2" stroke-linejoin="round"/><path d="M%s %sh28v18q-4 18-28 24z" fill="url(#stoneshade)"/>' % (_f(cxx - 14), _f(MANTEL_Y + 30), _f(cxx - 14), _f(MANTEL_Y + 30)))
    o.append('<g filter="url(#grain)"><rect x="%s" y="%s" width="%s" height="32" rx="3" fill="url(#mantel)"/></g>' % (_f(mx0), _f(MANTEL_Y - 2), _f(mx1 - mx0)))
    o.append('<path d="M%s %sl-10 6v28l10-4z" fill="#5a3418"/><ellipse cx="%s" cy="%s" rx="3" ry="11" fill="none" stroke="#3a2010" stroke-width="1" opacity=".7"/>' % (_f(mx0), _f(MANTEL_Y - 2), _f(mx0 - 5), _f(MANTEL_Y + 15)))
    rr = random.Random(33)
    for _ in range(9):
        x = rr.uniform(mx0 + 10, mx1 - 40); o.append('<path d="M%s %sq%s %s %s %s" stroke="#2c1608" stroke-width="1" fill="none" opacity=".5"/>' % (_f1(x), _f1(MANTEL_Y + rr.uniform(6, 26)), _f1(rr.uniform(15, 30)), _f1(rr.uniform(-1.5, 1.5)), _f1(rr.uniform(30, 60)), _f1(rr.uniform(-1, 1))))
    o.append('<rect x="%s" y="%s" width="%s" height="3" fill="#e4b47a" opacity=".45"/>' % (_f(mx0), _f(MANTEL_Y - 2), _f(mx1 - mx0)))
    o.append('<rect x="%s" y="%s" width="%s" height="12" fill="#0e0703" opacity=".55" filter="url(#soft)"/>' % (_f(mx0 + 4), _f(MANTEL_Y + 30), _f(mx1 - mx0 - 8)))
    # a pine garland along the front of the mantel (below its top, so the rewards standing there stay in view)
    gy = MANTEL_Y + 8
    pts = [(mx0 - 6, gy + 18)] + [(x, gy + 3 + 6 * math.sin((x - mx0) / 46)) for x in range(int(mx0 + 30), int(mx1 - 10), 44)] + [(mx1 + 6, gy + 20)]
    o.append(_garland(pts, 61, .3))
    # the wreath on the chimney: dense pine, pine cones, berries and a velvet bow
    wp = Pine(77)
    for k in range(26):
        a0 = k / 26 * math.tau; a1 = a0 + .55
        rad = 40 + (k % 3) * 2
        wp.branch((780 + rad * math.cos(a0), 206 + rad * math.sin(a0)), (780 + (rad + 5) * math.cos(a0 + .18), 206 + (rad + 5) * math.sin(a0 + .18)),
                  (780 + (rad + 5) * math.cos(a0 + .36), 206 + (rad + 5) * math.sin(a0 + .36)), (780 + rad * math.cos(a1), 206 + rad * math.sin(a1)), depth=k % 3 - 1, size=.4, twigs=False)
    o.append('<circle cx="780" cy="206" r="44" fill="none" stroke="#0b2216" stroke-width="20"/>')
    o.append('<g filter="url(#tshadow)">' + "".join(wp.svg_paths()) + '</g>')
    rr = random.Random(4)
    for k in range(6):
        a = k / 6 * math.tau + .3; o.append(_cone(780 + 40 * math.cos(a), 202 + 40 * math.sin(a), .75))
    for k in range(14):
        a = rr.uniform(0, math.tau); x, y = 780 + rr.uniform(34, 48) * math.cos(a), 206 + rr.uniform(34, 48) * math.sin(a)
        o.append('<circle cx="%s" cy="%s" r="3.2" fill="#b0202f"/><circle cx="%s" cy="%s" r="1" fill="#ffb7bf"/>' % (_f1(x), _f1(y), _f1(x - 1), _f1(y - 1)))
    o.append('<path d="M780 250c-18-15-34-4-20 7zM780 250c18-15 34-4 20 7z" fill="url(#velvet)" stroke="#5c0a16" stroke-width="1"/>'
             '<path d="M776 254l-10 26 6-2 4 5 3-27zM784 254l10 26-6-2-4 5-3-27z" fill="url(#velvet)"/><circle cx="780" cy="251" r="5.5" fill="#7c1424"/>')
    # fire tools on a little stand by the hearth
    o.append('<g filter="url(#cshadow)"><path d="M612 %sV330" stroke="url(#brass)" stroke-width="4"/><circle cx="612" cy="326" r="5" fill="url(#brass)"/>' % _f(bb + 8) +
             '<path d="M603 %sl6-70M621 %sl-6-70" stroke="#2a2420" stroke-width="2.4"/><path d="M598 %sh28" stroke="url(#brass)" stroke-width="5" stroke-linecap="round"/>' % (_f(bb + 4), _f(bb + 4), _f(bb + 8)) +
             '<path d="M598 %sl5 12h4l-2-12z" fill="#2a2420"/><path d="M617 %sq8 8 10 0" stroke="#2a2420" stroke-width="2.4" fill="none"/></g>' % (_f(bb - 8), _f(bb - 6)))
    return "".join(o)

def _cabinet():
    """the collectibles cabinet: a tall wooden hutch with lit glass shelves (the page puts the rewards you have earned
    on them) and a cupboard underneath, a little garland and two candles on top"""
    x0, y0, x1, y1 = CAB
    o = []
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#000" opacity=".45" filter="url(#soft2)"/>' % (_f(x0 - 6), _f(y0 + 4), _f(x1 - x0 + 18), _f(y1 - y0)))
    o.append('<g filter="url(#vgrain)"><rect x="%s" y="%s" width="%s" height="%s" rx="2" fill="url(#wood2)"/></g>' % (_f(x0), _f(y0), _f(x1 - x0), _f(y1 - y0)))
    # crown moulding
    o.append('<path d="M%s %sh%sl-6 12h-%sz" fill="#9a6436"/><rect x="%s" y="%s" width="%s" height="4" fill="#d79a5c" opacity=".5"/>' % (_f(x0 - 8), _f(y0 - 6), _f(x1 - x0 + 16), _f(x1 - x0 + 4), _f(x0 - 8), _f(y0 - 6), _f(x1 - x0 + 16)))
    # the glass section: a warm-lit inside, back panel, shelves
    gx0, gx1, gy0, gy1 = x0 + 10, x1 - 10, y0 + 14, CAB_SHELVES[-1] + 6
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#2a170b"/>' % (_f(gx0), _f(gy0), _f(gx1 - gx0), _f(gy1 - gy0)))
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="url(#cabglow)"/>' % (_f(gx0), _f(gy0), _f(gx1 - gx0), _f(gy1 - gy0)))
    for sy in CAB_SHELVES:
        o.append('<rect x="%s" y="%s" width="%s" height="5" fill="#b07a46"/><rect x="%s" y="%s" width="%s" height="6" fill="#000" opacity=".35" filter="url(#soft1)"/>' % (_f(gx0), _f(sy), _f(gx1 - gx0), _f(gx0), _f(sy + 5), _f(gx1 - gx0)))
        o.append('<ellipse cx="%s" cy="%s" rx="%s" ry="10" fill="#ffd590" opacity=".18" filter="url(#soft1)"/>' % (_f((gx0 + gx1) / 2), _f(sy - 3), _f((gx1 - gx0) * .4)))
    # the frame and the glass doors' muntins
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="none" stroke="#5a3418" stroke-width="5"/>' % (_f(gx0), _f(gy0), _f(gx1 - gx0), _f(gy1 - gy0)))
    o.append('<path d="M%s %sV%s" stroke="#5a3418" stroke-width="5"/>' % (_f((gx0 + gx1) / 2), _f(gy0), _f(gy1)))
    o.append('<circle cx="%s" cy="%s" r="2.6" fill="url(#brass)"/><circle cx="%s" cy="%s" r="2.6" fill="url(#brass)"/>' % (_f((gx0 + gx1) / 2 - 6), _f((gy0 + gy1) / 2), _f((gx0 + gx1) / 2 + 6), _f((gy0 + gy1) / 2)))
    # the cupboard under it: two panelled doors, brass knobs, a plinth
    cy0 = gy1 + 12
    o.append('<rect x="%s" y="%s" width="%s" height="8" fill="#9a6436"/>' % (_f(x0 - 4), _f(gy1 + 4), _f(x1 - x0 + 8)))
    for dx0, dx1 in ((x0 + 8, (x0 + x1) / 2 - 3), ((x0 + x1) / 2 + 3, x1 - 8)):
        o.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2" fill="#4a2a12" stroke="#2a1608" stroke-width="2"/>' % (_f1(dx0), _f(cy0 + 4), _f1(dx1 - dx0), _f(y1 - cy0 - 26)))
        o.append('<rect x="%s" y="%s" width="%s" height="%s" rx="2" fill="none" stroke="#a06a3a" stroke-opacity=".45" stroke-width="1.5"/>' % (_f1(dx0 + 7), _f(cy0 + 12), _f1(dx1 - dx0 - 14), _f(y1 - cy0 - 42)))
    o.append('<circle cx="%s" cy="%s" r="3" fill="url(#brass)"/><circle cx="%s" cy="%s" r="3" fill="url(#brass)"/>' % (_f((x0 + x1) / 2 - 9), _f(cy0 + 50), _f((x0 + x1) / 2 + 9), _f(cy0 + 50)))
    o.append('<rect x="%s" y="%s" width="%s" height="14" fill="#2e190b"/>' % (_f(x0 - 2), _f(y1 - 14), _f(x1 - x0 + 4)))
    # on top: a little garland and two brass candlesticks (their flames glow)
    o.append(_garland([(x0 - 4, y0 - 4), (x0 + 30, y0 - 9), (x0 + 70, y0 - 6), (x1 - 20, y0 - 10), (x1 + 6, y0 - 3)], 91, .22, cones=True))
    for cxx in (x0 + 22, x1 - 22):
        o.append('<rect x="%s" y="%s" width="7" height="26" rx="2" fill="#f4ead6"/><path d="M%s %sq-4 -6 0-12q4 6 0 12z" fill="#ffcf6a"/><circle cx="%s" cy="%s" r="16" fill="url(#lampglow)"/>'
                 '<path d="M%s %sh15l-3 5h-9z" fill="url(#brass)"/>' % (_f(cxx - 3.5), _f(y0 - 36), _f(cxx), _f(y0 - 38), _f(cxx), _f(y0 - 46), _f(cxx - 7.5), _f(y0 - 10)))
    return "".join(o)

def _painting():
    """a framed painting over the reading corner: an emerald tree snake coiled on a branch, by night (original)"""
    x0, y0, w, h = -70.0, 118.0, 104.0, 128.0
    o = ['<rect x="%s" y="%s" width="%s" height="%s" fill="#000" opacity=".45" filter="url(#soft)"/>' % (_f(x0 - 2), _f(y0 + 6), _f(w + 10), _f(h + 6)),
         '<rect x="%s" y="%s" width="%s" height="%s" fill="url(#brass)"/>' % (_f(x0 - 8), _f(y0 - 8), _f(w + 16), _f(h + 16)),
         '<rect x="%s" y="%s" width="%s" height="%s" fill="#13251d"/>' % (_f(x0), _f(y0), _f(w), _f(h))]
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#0f2a1f"/><circle cx="%s" cy="%s" r="20" fill="#e9e4c4" opacity=".75"/><circle cx="%s" cy="%s" r="34" fill="#e9e4c4" opacity=".08"/>' % (_f(x0), _f(y0), _f(w), _f(h), _f(x0 + 74), _f(y0 + 30), _f(x0 + 74), _f(y0 + 30)))
    o.append('<path d="M%s %sQ%s %s %s %s" stroke="#4a2e18" stroke-width="7" fill="none" stroke-linecap="round"/>' % (_f(x0 - 2), _f(y0 + 78), _f(x0 + 50), _f(y0 + 66), _f(x0 + w + 2), _f(y0 + 84)))
    # the snake: loops draped over the branch, head resting on its coils
    cx, cy = x0 + 52, y0 + 76
    o.append('<g fill="none" stroke-linecap="round"><path d="M%s %sc-26 0-30 22-8 24c22 2 30-20 52-18c20 2 18 22-2 22c-18 0-20-12-6-14" stroke="#1d7a3f" stroke-width="9"/>'
             '<path d="M%s %sc-26 0-30 22-8 24c22 2 30-20 52-18c20 2 18 22-2 22c-18 0-20-12-6-14" stroke="#62c46c" stroke-width="3" opacity=".6"/>' % (_f(cx - 20), _f(cy - 8), _f(cx - 21), _f(cy - 9)) +
             '<path d="M%s %sl3 1" stroke="#f4f0d8" stroke-width="1.5"/></g>' % (_f(cx - 6), _f(cy + 8)))
    o.append('<ellipse cx="%s" cy="%s" rx="10" ry="7" fill="#1d7a3f"/><circle cx="%s" cy="%s" r="1.6" fill="#f3d26a"/>' % (_f(cx + 33), _f(cy + 1), _f(cx + 37), _f(cy - 1)))
    for i in range(14):
        rr = random.Random(i); o.append('<circle cx="%s" cy="%s" r=".7" fill="#fff" opacity=".7"/>' % (_f1(x0 + rr.uniform(4, w - 4)), _f1(y0 + rr.uniform(4, 60))))
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="url(#glass)"/>' % (_f(x0), _f(y0), _f(w), _f(h)))
    return "".join(o)

def _door_inside():
    """the front door seen from inside: planks, a Z brace, a little arched window, an iron latch; coat hooks with a
    striped scarf and a Santa hat, a wall lantern, and a bench"""
    x0, y0, x1, y1 = DOOR
    o = []
    # the frame (deep, set into the log wall) and the door
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#1a0e06"/>' % (_f(x0 - 16), _f(y0 - 14), _f(x1 - x0 + 32), _f(y1 - y0 + 14)))
    o.append('<g filter="url(#vgrain)"><rect x="%s" y="%s" width="%s" height="%s" fill="url(#door)"/></g>' % (_f(x0), _f(y0), _f(x1 - x0), _f(y1 - y0)))
    for k in range(1, 5):
        x = x0 + k * (x1 - x0) / 5; o.append('<path d="M%s %sV%s" stroke="#2a1608" stroke-width="2" opacity=".75"/>' % (_f1(x), _f(y0), _f(y1)))
    o.append('<path d="M%s %sH%sM%s %sH%sM%s %sL%s %s" stroke="#5e3518" stroke-width="12" stroke-linecap="square"/>' % (_f(x0 + 4), _f(y0 + 140), _f(x1 - 4), _f(x0 + 4), _f(y1 - 22), _f(x1 - 4), _f(x0 + 8), _f(y1 - 26), _f(x1 - 8), _f(y0 + 144)))
    o.append('<path d="M%s %sH%s" stroke="#8a5a30" stroke-width="2" opacity=".6"/>' % (_f(x0 + 4), _f(y0 + 135), _f(x1 - 4)))
    # the little window (arched), showing the snowy night
    wx0, wy0, wx1, wy1 = DOORWIN
    arch = "M%s %sV%sA%s %s 0 0 1 %s %sV%sZ" % (_f(wx0), _f(wy1), _f(wy0 + 22), _f((wx1 - wx0) / 2), _f(22), _f(wx1), _f(wy0 + 22), _f(wy1))
    o.append('<path d="%s" fill="#0f1f3a"/><clipPath id="dwclip"><path d="%s"/></clipPath>' % (arch, arch))
    o.append('<g clip-path="url(#dwclip)"><rect x="%s" y="%s" width="%s" height="%s" fill="url(#sky)"/><path d="M%s %sQ%s %s %s %sV%sH%sZ" fill="#dfe9f7"/>' % (_f(wx0), _f(wy0), _f(wx1 - wx0), _f(wy1 - wy0), _f(wx0), _f(wy1 - 18), _f((wx0 + wx1) / 2), _f(wy1 - 28), _f(wx1), _f(wy1 - 16), _f(wy1), _f(wx0)) +
             '<path d="M%s %sl8 -24 8 24z" fill="#173329"/><path d="M%s %sl6 -18 6 18z" fill="#1c3a2f"/></g>' % (_f(wx0 + 10), _f(wy1 - 18), _f(wx1 - 22), _f(wy1 - 20)))
    o.append('<path d="%s" fill="none" stroke="#3b2210" stroke-width="5"/><path d="M%s %sV%sM%s %sH%s" stroke="#3b2210" stroke-width="3"/>' % (arch, _f((wx0 + wx1) / 2), _f(wy0), _f(wy1), _f(wx0), _f(wy0 + 40), _f(wx1)))
    # iron strap hinges and the latch
    for yy in (y0 + 40, y1 - 60):
        o.append('<path d="M%s %sh62" stroke="#1d1a18" stroke-width="6" stroke-linecap="round"/><circle cx="%s" cy="%s" r="2" fill="#5c5650"/><circle cx="%s" cy="%s" r="2" fill="#5c5650"/>' % (_f(x0 + 2), _f(yy), _f(x0 + 20), _f(yy), _f(x0 + 44), _f(yy)))
    o.append('<path d="M%s %sv22M%s %sh18" stroke="#1d1a18" stroke-width="4" stroke-linecap="round"/><circle cx="%s" cy="%s" r="4" fill="#3a3430"/>' % (_f(x1 - 16), _f(y0 + 150), _f(x1 - 30), _f(y0 + 162), _f(x1 - 16), _f(y0 + 162)))
    o.append('<rect x="%s" y="%s" width="%s" height="4" fill="#fff" opacity=".22"/>' % (_f(x0 - 16), _f(y0 - 14), _f(x1 - x0 + 32)))
    # a small pine sprig with a bow over the door
    o.append(_garland([(x0 - 6, y0 - 18), ((x0 + x1) / 2, y0 - 12), (x1 + 6, y0 - 18)], 47, .26, cones=False))
    o.append('<path d="M%s %sc-9-8-17-1-9 3zM%s %sc9-8 17-1 9 3z" fill="url(#velvet)"/><circle cx="%s" cy="%s" r="3" fill="#7c1424"/>' % (_f((x0 + x1) / 2), _f(y0 - 12), _f((x0 + x1) / 2), _f(y0 - 12), _f((x0 + x1) / 2), _f(y0 - 11)))
    # a wall lantern beside the door
    lx, ly = x0 - 34, y0 + 86
    o.append('<circle cx="%s" cy="%s" r="46" fill="url(#lampglow)"/>' % (_f(lx), _f(ly + 10)))
    o.append('<path d="M%s %sh12" stroke="#1d1a18" stroke-width="3"/><path d="M%s %sl-9 8h22l-9-8z" fill="#1d1a18"/><rect x="%s" y="%s" width="18" height="26" rx="2" fill="#ffd590" stroke="#1d1a18" stroke-width="2.4"/>'
             '<path d="M%s %sv26" stroke="#1d1a18" stroke-width="1.6"/><path d="M%s %sq-3-5 0-10q3 5 0 10z" fill="#fff4c8"/><rect x="%s" y="%s" width="22" height="4" rx="1" fill="#1d1a18"/>'
             % (_f(lx), _f(ly - 10), _f(lx + 2), _f(ly - 2), _f(lx - 7), _f(ly + 6), _f(lx + 2), _f(ly + 6), _f(lx + 2), _f(ly + 26), _f(lx - 9), _f(ly + 31)))
    # coat hooks with a long striped scarf and a Santa hat
    hx0 = x1 + 34
    o.append('<g filter="url(#vgrain)"><rect x="%s" y="196" width="80" height="12" rx="2" fill="#6e4122"/></g>' % _f(hx0))
    for k in range(3): o.append('<path d="M%s 202v8q0 6 6 6" stroke="#1d1a18" stroke-width="3" fill="none" stroke-linecap="round"/>' % _f(hx0 + 12 + k * 26))
    sc = 'M%s 214q-8 40-4 110l14 0q-4-60 4-108z' % _f(hx0 + 14)
    o.append('<g filter="url(#cshadow)"><path d="%s" fill="#1f6b45"/>' % sc +
             "".join('<path d="M%s %sh16" stroke="#c9303f" stroke-width="5" transform="skewY(-4)"/>' % (_f(hx0 + 6), _f(232 + k * 22 + 4)) for k in range(5)) +
             '<path d="M%s 324l-2 10M%s 324l0 11M%s 324l2 10" stroke="#1f6b45" stroke-width="2"/></g>' % (_f(hx0 + 12), _f(hx0 + 18), _f(hx0 + 24)))
    o.append('<g filter="url(#cshadow)" transform="translate(%s 214) rotate(8)"><path d="M-14 26C-12 10-4 0 8 -2c8-1 14 6 12 16l-2 12z" fill="url(#velvet)"/><circle cx="-14" cy="28" r="6" fill="#fffaf2"/>'
             '<rect x="-16" y="22" width="38" height="10" rx="5" fill="url(#fur)"/></g>' % _f(hx0 + 50))
    # the bench under the hooks, a pair of skates hanging
    o.append('<g filter="url(#cshadow)"><rect x="%s" y="392" width="96" height="10" rx="2" fill="#7a4a24"/><rect x="%s" y="402" width="8" height="44" fill="#4a2a12"/><rect x="%s" y="402" width="8" height="44" fill="#4a2a12"/>' % (_f(hx0 - 6), _f(hx0), _f(hx0 + 76)) +
             '<rect x="%s" y="392" width="96" height="3" fill="#c48a52" opacity=".5"/></g>' % _f(hx0 - 6))
    # a folded tartan blanket and a basket of pine cones on the bench
    o.append('<rect x="%s" y="372" width="40" height="20" rx="4" fill="#2a5a3d"/><path d="M%s 372v20M%s 372v20M%s 382h40" stroke="#c9303f" stroke-width="2.4"/><path d="M%s 376h40" stroke="#e4c57a" stroke-width="1"/>' % (_f(hx0), _f(hx0 + 12), _f(hx0 + 28), _f(hx0), _f(hx0)))
    o.append('<path d="M%s 392l4-22h34l4 22z" fill="#9a6b3a" stroke="#5b3a1c" stroke-width="1.6"/>' % _f(hx0 + 46))
    for k in range(4): o.append(_cone(hx0 + 54 + k * 8, 362 + (k % 2) * 3, .7))
    return "".join(o)

def _floor(bl, br, bb):
    fl = ['<path d="M%s 600L%s %sH%sL%s 600Z" fill="url(#floor)"/>' % (_f(X0), _f(bl), _f(bb), _f(br), _f(X1))]
    for i in range(-12, 44):
        xb = bl + i * 36
        xf = VP[0] + (xb - VP[0]) * (600 - VP[1]) / (bb - VP[1])
        fl.append('<path d="M%s %sL%s 600" stroke="#24130a" stroke-width="1.6" opacity=".7"/>' % (_f1(xb), _f(bb), _f1(xf)))
    rr = random.Random(8)
    for j in range(8):
        yy = bb + (600 - bb) * ((j + .5) / 8) ** 1.3
        for _ in range(12):
            xx = rr.uniform(X0, X1)
            fl.append('<path d="M%s %sh%s" stroke="#24130a" stroke-width="1.2" opacity=".5"/>' % (_f1(xx), _f1(yy), _f1(rr.uniform(-1.5, 1.5))))
    return '<g filter="url(#grain)">' + "".join(fl) + '</g>'

def _rug(cx, cy, rx, ry, cols, dash="#3c0c12"):
    o = []
    for k, c in enumerate(cols):
        o.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s"/>' % (_f(cx), _f(cy), _f1(rx - k * rx / len(cols) * .92), _f1(ry - k * ry / len(cols) * .92), c))
        o.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="1.2" stroke-dasharray="2 3"/>' % (_f(cx), _f(cy), _f1(rx - k * rx / len(cols) * .92 - 2), _f1(ry - k * ry / len(cols) * .92 - 1)))
    return '<g filter="url(#fabric)">' + "".join(o) + '</g>'

def _tree_skirt():
    """a velvet tree skirt with a white fur trim and a gold snake chasing round it (where the presents stand)"""
    cx, cy = TREE_X, TREE_BASE + 24
    o = ['<ellipse cx="%s" cy="%s" rx="176" ry="34" fill="#0a0502" opacity=".55" filter="url(#soft)"/>' % (_f(cx), _f(cy + 8)),
         '<path d="M%s %sQ%s %s %s %sQ%s %s %s %sZ" fill="url(#skirt)" filter="url(#fabric)"/>' % (_f(cx - 168), _f(cy + 6), _f(cx - 160), _f(cy - 30), _f(cx), _f(cy - 30), _f(cx + 160), _f(cy - 30), _f(cx + 168), _f(cy + 6))]
    o.append('<path d="M%s %sQ%s %s %s %s" fill="none" stroke="url(#fur)" stroke-width="11" stroke-linecap="round"/>' % (_f(cx - 168), _f(cy + 4), _f(cx), _f(cy + 34), _f(cx + 168), _f(cy + 4)))
    o.append('<path d="M%s %sQ%s %s %s %s" fill="none" stroke="#d9b45c" stroke-width="2.2" stroke-dasharray="10 4 3 4" opacity=".85"/>' % (_f(cx - 140), _f(cy - 6), _f(cx), _f(cy + 18), _f(cx + 140), _f(cy - 6)))
    return "".join(o)

def cabin_svg():
    bl, bt, br, bb = BACK
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s 0 %s 600" width="%s" height="600">' % (_f(X0), _f(RW), _f(RW)), DEFS.replace("</defs>", '<clipPath id="fbclip"><path d="M688 %sV392A92 57 0 0 1 872 392V%sZ"/></clipPath></defs>' % (_f(bb), _f(bb)))]
    o.append('<rect x="%s" y="0" width="%s" height="600" fill="#2a170b"/>' % (_f(X0), _f(RW)))
    o.append(_logs_wall(bl, br, bt, bb + 10, 3))
    # side walls in perspective
    for side in (-1, 1):
        ex = X0 if side < 0 else X1; wx = bl if side < 0 else br
        poly = "%s 0 %s %s %s %s %s 600" % (_f(ex), _f(wx), _f(bt), _f(wx), _f(bb), _f(ex))
        o.append('<polygon points="%s" fill="#2a170a"/><polygon points="%s" fill="url(#log)" opacity=".45"/>' % (poly, poly))
    o.append(_post(bl, 22, bt, bb + 4)); o.append(_post(br, 22, bt, bb + 4))
    o.append(_floor(bl, br, bb))
    o.append('<rect x="%s" y="%s" width="%s" height="18" fill="#100803" opacity=".45" filter="url(#soft)"/>' % (_f(X0), _f(bb - 4), _f(RW)))
    # ceiling, the big beam and rafter ends
    o.append('<rect x="%s" y="0" width="%s" height="%s" fill="#1e1108"/>' % (_f(X0), _f(RW), _f(bt)))
    o.append('<g filter="url(#grain)"><rect x="%s" y="0" width="%s" height="38" fill="url(#beam)"/></g><rect x="%s" y="36" width="%s" height="7" fill="#120a04" opacity=".55" filter="url(#soft)"/>' % (_f(X0), _f(RW), _f(X0), _f(RW)))
    # the window: deep frame, sill (with a candle lantern), curtains
    wx0, wy0, wx1, wy1 = WIN
    o.append('<rect x="%s" y="%s" width="%s" height="%s" rx="4" fill="#3b220f"/>' % (_f(wx0 - 18), _f(wy0 - 18), _f(wx1 - wx0 + 36), _f(wy1 - wy0 + 36)))
    o.append(_window_view())
    o.append('<path d="M%s %sL%s %sL%s %sL%s %sZ" fill="#2a1709" opacity=".85"/>' % (_f(wx0 - 8), _f(wy0 - 8), _f(wx0 + 4), _f(wy0 + 4), _f(wx0 + 4), _f(wy1 - 4), _f(wx0 - 8), _f(wy1 + 8)))
    o.append('<path d="M%s %sH%s" stroke="#4a2c15" stroke-width="9"/><path d="M%s %sV%s" stroke="#4a2c15" stroke-width="9"/>' % (_f(wx0), _f((wy0 + wy1) / 2), _f(wx1), _f((wx0 + wx1) / 2), _f(wy0), _f(wy1)))
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="none" stroke="#5a3519" stroke-width="12"/>' % (_f(wx0 - 6), _f(wy0 - 6), _f(wx1 - wx0 + 12), _f(wy1 - wy0 + 12)))
    o.append('<g filter="url(#grain)"><rect x="%s" y="%s" width="%s" height="16" rx="3" fill="#6b4220"/><rect x="%s" y="%s" width="%s" height="4" fill="#8a5a30"/></g>' % (_f(wx0 - 30), _f(wy1 + 10), _f(wx1 - wx0 + 60), _f(wx0 - 30), _f(wy1 + 10), _f(wx1 - wx0 + 60)))
    o.append('<rect x="%s" y="%s" width="%s" height="10" fill="#140a04" opacity=".5" filter="url(#soft)"/>' % (_f(wx0 - 28), _f(wy1 + 26), _f(wx1 - wx0 + 56)))
    # on the sill: a candle lantern and a little sprig
    lx = wx0 + 26
    o.append('<circle cx="%s" cy="%s" r="30" fill="url(#lampglow)"/><rect x="%s" y="%s" width="20" height="28" rx="2" fill="#ffe0a0" fill-opacity=".35" stroke="#2a1a10" stroke-width="2.2"/>'
             '<rect x="%s" y="%s" width="6" height="12" fill="#f4ead6"/><path d="M%s %sq-3-5 0-9q3 4 0 9z" fill="#ffcf6a"/><path d="M%s %sl10-8 10 8z" fill="#2a1a10"/>'
             % (_f(lx), _f(wy1 - 6), _f(lx - 10), _f(wy1 - 18), _f(lx - 3), _f(wy1 - 2), _f(lx), _f(wy1 - 3), _f(lx - 10), _f(wy1 - 18)))
    o.append(_garland([(wx1 - 70, wy1 + 6), (wx1 - 40, wy1 + 2), (wx1 - 10, wy1 + 6)], 23, .2))
    for side in (-1, 1):
        x = wx0 - 30 if side < 0 else wx1 + 30
        d = ('M%s 70Q%s 70 %s 70Q%s 190 %s 230Q%s 280 %s 330L%s 330Q%s 250 %s 70Z'
             % (_f(x), _f(x - side * 30), _f(x - side * 58), _f(x - side * 40), _f(x - side * 14), _f(x - side * 8), _f(x - side * 30), _f(x + side * 6), _f(x + side * 8), _f(x + side * 4)))
        o.append('<path d="%s" fill="url(#curt)" filter="url(#tshadow)"/>' % d)
        for k in range(3):
            o.append('<path d="M%s 74Q%s 190 %s 320" stroke="#3a0810" stroke-width="2" fill="none" opacity=".35"/>' % (_f(x - side * (12 + k * 14)), _f(x - side * (8 + k * 9)), _f(x - side * (18 + k * 4))))
        o.append('<path d="M%s 226q%s 8 %s 0" stroke="#d8b76a" stroke-width="5" fill="none" stroke-linecap="round"/>' % (_f(x - side * 26), _f(-side * 10), _f(side * 30)))
    o.append('<rect x="%s" y="62" width="%s" height="9" rx="4.5" fill="#2b1708"/><circle cx="%s" cy="66.5" r="7" fill="url(#brass)"/><circle cx="%s" cy="66.5" r="7" fill="url(#brass)"/>' % (_f(wx0 - 52), _f(wx1 - wx0 + 104), _f(wx0 - 54), _f(wx1 + 54)))
    # the left wing: the collectibles cabinet and the painting; the right wing: the front door
    o.append(_cabinet())
    o.append(_painting())
    o.append(_door_inside())
    o.append(_fireplace())
    # the log basket by the hearth (its logs are drawn by the page)
    o.append('<g transform="translate(902 470)" filter="url(#tshadow)"><path d="M-6 30H96L88 84H2z" fill="#9a6b3a"/><path d="M-6 30H96L88 84H2z" fill="none" stroke="#5b3a1c" stroke-width="3"/>'
             '<path d="M0 42H92M2 54H90M3 66H89M4 77H88" stroke="#5b3a1c" stroke-width="2" opacity=".7"/><path d="M14 30V84M34 30V84M54 30V84M74 30V84" stroke="#5b3a1c" stroke-width="1.5" opacity=".5"/>'
             '<path d="M-4 30q50-34 98 0" stroke="#6e4628" stroke-width="5" fill="none"/></g>')
    # rugs: the braided one in the middle, a deep green one in the reading corner
    o.append(_rug(500, 556, 330, 48, ("#6e1622", "#d2bf98", "#28553a", "#8f2231", "#d2bf98", "#6e1622")))
    o.append(_rug(-120, 540, 190, 40, ("#1d4a33", "#c9a86a", "#173d2a", "#2a6044", "#173d2a")))
    # the tree: its shadow on the wall and the floor, the skirt, the trunk, the branches
    o.append('<path d="M%s %sL%s %sL%s %sZ" fill="#0b0602" opacity=".3" filter="url(#soft2)" transform="translate(-70 0)"/>' % (_f(TREE_X), _f(TREE_TOP + 20), _f(TREE_X - 230), _f(bb), _f(TREE_X + 110), _f(bb)))
    o.append(_tree_skirt())
    o.append('<rect x="%s" y="%s" width="18" height="44" fill="#3a2210"/><rect x="%s" y="%s" width="6" height="44" fill="#5a3818" opacity=".7"/>' % (_f(TREE_X - 9), _f(TREE_BASE - 34), _f(TREE_X - 5), _f(TREE_BASE - 34)))
    ts, _ = tree_svg()
    o.append(ts)
    # light: darkness everywhere but near the lights (the fire, the tree, the lamp, the window, the cabinet, the lantern)
    o.append('<mask id="lit"><rect x="%s" y="0" width="%s" height="600" fill="#fff"/>' % (_f(X0), _f(RW)) +
             '<ellipse cx="780" cy="440" rx="480" ry="360" fill="url(#lfade)"/><ellipse cx="452" cy="340" rx="300" ry="300" fill="url(#lfade)" opacity=".7"/>'
             '<ellipse cx="60" cy="420" rx="260" ry="240" fill="url(#lfade)" opacity=".75"/><ellipse cx="-158" cy="200" rx="170" ry="210" fill="url(#lfade)" opacity=".6"/>'
             '<ellipse cx="217" cy="220" rx="200" ry="200" fill="url(#lfade)" opacity=".5"/><ellipse cx="1012" cy="250" rx="150" ry="190" fill="url(#lfade)" opacity=".55"/></mask>')
    o.append('<rect x="%s" y="0" width="%s" height="600" fill="#0d0603" opacity=".78" mask="url(#lit)"/>' % (_f(X0), _f(RW)))
    o.append('<rect x="%s" y="0" width="%s" height="230" fill="url(#ceilfall)"/>' % (_f(X0), _f(RW)))
    o.append('<ellipse cx="780" cy="430" rx="420" ry="250" fill="url(#warmglow)" style="mix-blend-mode:screen"/>')
    o.append('<ellipse cx="60" cy="400" rx="200" ry="170" fill="url(#lampglow)" style="mix-blend-mode:screen"/>')
    o.append('<path d="M%s %sL%s %sL%s 600L%s 600Z" fill="#9fc0ff" opacity=".07" filter="url(#soft2)"/>' % (_f(WIN[0]), _f(bb), _f(WIN[2]), _f(bb), _f(WIN[2] + 120), _f(WIN[0] - 30)))
    o.append('</svg>')
    return "".join(o)

# ---------------------------------------------------------------------------------------------------------------
# the nearest things (a picture of their own, transparent around them): the armchair, the side table and its lamp,
# a plush SnakeList snake in a Santa hat on the armchair; by the door a pair of snowy boots on a mat
def _armchair(x, y):
    """a wingback armchair in deep green velvet, turned towards the fire; (x, y) is the middle of its front on the floor"""
    o = ['<g transform="translate(%s %s)">' % (_f(x), _f(y))]
    # legs
    for lx in (-78, -30, 52, 86): o.append('<path d="M%s -4l3 12h6l3-12z" fill="#2a1608"/>' % _f(lx))
    # the back and its wings
    o.append('<path d="M-70 -200C-72 -232-40 -246 4 -246C48 -246 78 -232 76 -200L74 -96H-68Z" fill="#1d4a33"/>')
    o.append('<path d="M-70 -200C-72 -232-40 -246 4 -246C48 -246 78 -232 76 -200L74 -96H-68Z" fill="url(#chairshade)"/>')
    for k in range(-2, 3): o.append('<circle cx="%s" cy="-178" r="2.4" fill="#0e2a1b"/><circle cx="%s" cy="-140" r="2.4" fill="#0e2a1b"/>' % (_f(k * 24 + 3), _f(k * 24 + 15)))
    o.append('<path d="M-96 -170C-104 -196-90 -214-70 -210L-62 -98H-96Z" fill="#183f2b"/><path d="M100 -170C108 -196 94 -214 74 -210L66 -98H100Z" fill="#245a3e"/>')
    # seat cushion and front
    o.append('<path d="M-82 -100C-60 -112 70 -112 90 -100L92 -70H-84Z" fill="#2a6044"/><path d="M-82 -100C-60 -112 70 -112 90 -100" stroke="#3f7a58" stroke-width="3" fill="none"/>')
    o.append('<path d="M-86 -72H94L90 -4H-82Z" fill="#1a432e"/><path d="M-86 -72H94" stroke="#0e2a1b" stroke-width="3"/>')
    # rolled arms
    o.append('<path d="M-110 -116C-118 -136-92 -144-80 -128L-78 -4H-104Z" fill="#205238"/><ellipse cx="-96" cy="-124" rx="17" ry="12" fill="#2d6a49"/><ellipse cx="-96" cy="-124" rx="8" ry="6" fill="none" stroke="#163d29" stroke-width="2"/>')
    o.append('<path d="M112 -116C120 -136 94 -144 82 -128L80 -4H106Z" fill="#2a6044"/><ellipse cx="98" cy="-124" rx="17" ry="12" fill="#3a7d58"/><ellipse cx="98" cy="-124" rx="8" ry="6" fill="none" stroke="#1d4a33" stroke-width="2"/>')
    # the warm light of the fire on its right, a knitted cream throw over the back
    o.append('<path d="M40 -244C70 -236 80 -220 76 -196L74 -96H44Z" fill="#ffb35c" opacity=".12"/>')
    o.append('<path d="M-60 -236C-30 -246 20 -248 40 -240L34 -150C18 -160-30 -170-56 -150Z" fill="#efe2c8"/>')
    for k in range(6): o.append('<path d="M%s -240q-4 40 2 84" stroke="#cdbb98" stroke-width="3" fill="none" stroke-dasharray="3 3"/>' % _f(-50 + k * 16))
    o.append('<path d="M-56 -150C-30 -170 18 -160 34 -150" stroke="#cdbb98" stroke-width="2" fill="none"/>')
    for k in range(7): o.append('<path d="M%s -152v10" stroke="#e8dcc0" stroke-width="2.4" stroke-linecap="round"/>' % _f(-52 + k * 13))
    o.append(_plush(36, -112))
    o.append('</g>')
    return "".join(o)

def _plush(x, y):
    """a little plush SnakeList snake in a Santa hat, curled on the cushion"""
    return ('<g transform="translate(%s %s)"><path d="M-30 6c0-14 20-18 34-14c16 4 26 0 26-8" stroke="#3f9a4f" stroke-width="13" fill="none" stroke-linecap="round"/>'
            '<path d="M-30 6c0-14 20-18 34-14c16 4 26 0 26-8" stroke="#7fd07f" stroke-width="4" fill="none" stroke-linecap="round" opacity=".55" transform="translate(-1 -3)"/>'
            '<ellipse cx="34" cy="-14" rx="11" ry="9" fill="#3f9a4f"/><circle cx="38" cy="-17" r="2.2" fill="#10241a"/><circle cx="38.6" cy="-17.6" r=".7" fill="#fff"/>'
            '<path d="M24 -20c2-12 12-18 22-12c4 3 4 8 2 10z" fill="url(#velvet)"/><circle cx="47" cy="-31" r="3.6" fill="#fffaf2"/><rect x="22" y="-24" width="26" height="6" rx="3" fill="url(#fur)"/></g>' % (_f(x), _f(y)))

def _side_table(x, y):
    o = ['<g transform="translate(%s %s)">' % (_f(x), _f(y))]
    o.append('<ellipse cx="0" cy="2" rx="44" ry="8" fill="#0a0502" opacity=".55" filter="url(#soft)"/>')
    o.append('<path d="M-4 -78h8l6 74h-20z" fill="#4a2a12"/><path d="M-24 0q24-10 48 0" stroke="#4a2a12" stroke-width="6" fill="none"/>')
    o.append('<ellipse cx="0" cy="-80" rx="40" ry="9" fill="#7a4a24"/><ellipse cx="0" cy="-82" rx="40" ry="8" fill="#9a6436"/>')
    # the lamp: brass stem, a pleated warm shade, its glow
    o.append('<circle cx="-8" cy="-150" r="80" fill="url(#lampglow)"/>')
    o.append('<ellipse cx="-8" cy="-86" rx="12" ry="4" fill="url(#brass)"/><path d="M-10 -88V-136h4V-88z" fill="url(#brass)"/>')
    o.append('<path d="M-34 -132L-24 -178H8L18 -132Z" fill="#f3d9a4"/><path d="M-34 -132L-24 -178H8L18 -132Z" fill="#ffcf80" opacity=".5"/>')
    for k in range(6): o.append('<path d="M%s -176L%s -133" stroke="#d9b47a" stroke-width="1" opacity=".7"/>' % (_f1(-22 + k * 6), _f1(-30 + k * 9)))
    o.append('<path d="M-34 -132H18" stroke="#c99a52" stroke-width="2"/>')
    # a mug of cocoa and a book about snakes
    o.append('<rect x="10" y="-100" width="16" height="16" rx="3" fill="#a92e3e"/><path d="M26 -96q7 0 7 5t-7 5" stroke="#a92e3e" stroke-width="3" fill="none"/><ellipse cx="18" cy="-100" rx="8" ry="2.4" fill="#5a2a14"/>')
    o.append('<path d="M14 -110q4-6 0-12M20 -110q4-6 0-12" stroke="#fff" stroke-width="1.4" fill="none" opacity=".35"/>')
    o.append('<path d="M-34 -88l30 -6 2 6-30 6z" fill="#1d4a33"/><path d="M-34 -88l30 -6" stroke="#e4c57a" stroke-width="1"/>')
    o.append('</g>')
    return "".join(o)

def _boots(x, y):
    o = ['<g transform="translate(%s %s)">' % (_f(x), _f(y)), '<path d="M-44 2h92l-6 -10h-80z" fill="#6b2a1e"/><path d="M-44 2h92" stroke="#3a140c" stroke-width="2"/>']
    for dx in (-18, 18):
        o.append('<path d="M%s -8v-46h24v30q16 2 16 16z" fill="#3a2412"/><path d="M%s -54h24" stroke="#efe6d6" stroke-width="7" stroke-linecap="round"/>' % (_f(dx - 12), _f(dx - 12)))
        o.append('<path d="M%s -12q14-6 38 0" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/><circle cx="%s" cy="-4" r="2" fill="#eaf2ff" opacity=".8"/>' % (_f(dx - 12), _f(dx + 14)))
    o.append('</g>')
    return "".join(o)

def cabin_fg_svg():
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s 0 %s 600" width="%s" height="600">' % (_f(X0), _f(RW), _f(RW)),
         DEFS.replace("</defs>", '<linearGradient id="chairshade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>')]
    # (the corner is in the room's shadow: everything a little darker and warmer, lit from the lamp and the fire)
    o.append('<filter id="dim" x="-5%" y="-5%" width="110%" height="110%"><feColorMatrix type="matrix" values=".7 0 0 0 .02  0 .6 0 0 .01  0 0 .55 0 0  0 0 0 1 0"/></filter>')
    o.append('<ellipse cx="-108" cy="592" rx="124" ry="16" fill="#0a0502" opacity=".6" filter="url(#soft)"/>')
    o.append('<g filter="url(#dim)"><g filter="url(#fabric)">' + _armchair(-118, 588) + '</g>' + _side_table(60, 590) + _boots(1206, 590) + '</g>')
    o.append('<ellipse cx="40" cy="470" rx="60" ry="120" fill="#ffc06a" opacity=".12" filter="url(#soft2)" style="mix-blend-mode:screen"/>')
    o.append('</svg>')
    return "".join(o)

# ---------------------------------------------------------------------------------------------------------------
# the cabin from outside (the entrance): 1600 x 1000, the door at the middle
EW, EH = 1600.0, 1000.0
EDOOR = (742.0, 600.0, 858.0, 812.0)        # the doorway (the page puts the door that swings open here)
EWINS = ((472.0, 586.0, 612.0, 712.0), (988.0, 586.0, 1128.0, 712.0))

def _snowy_pine(x, base, h, seed, dark="#14302a", mid="#1e4337", light="#2c5a49", snow="#f3f7fd", shade="#b9c9df"):
    """a big pine heavy with snow: tiers of branches, each topped with a snow shelf"""
    r = random.Random(seed); o = []
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#2b1d14"/>' % (_f1(x - h * .03), _f1(base - h * .1), _f1(h * .06), _f1(h * .12)))
    tiers = 7
    for k in range(tiers):
        t = k / (tiers - 1)
        yy = base - h * .08 - t * h * .82; w = h * .34 * (1 - t * .82) + 6; th = h * .22 * (1 - t * .3)
        pts = []
        n = 7
        for i in range(n + 1):
            u = i / n; px = x - w + 2 * w * u; py = yy + math.sin(u * math.pi) * -4 + r.uniform(-3, 3) + (4 if i % 2 else 0)
            pts.append((px, py))
        d = "M%s %s" % (_f1(x), _f1(yy - th)) + "L%s %s" % (_f1(pts[0][0]), _f1(pts[0][1])) + "".join("L%s %s" % (_f1(a), _f1(b)) for a, b in pts[1:]) + "Z"
        o.append('<path d="%s" fill="%s"/>' % (d, dark))
        o.append('<path d="M%s %sL%s %sL%s %sZ" fill="%s" opacity=".85"/>' % (_f1(x), _f1(yy - th), _f1(x + w * .9), _f1(yy - 2), _f1(x + w * .1), _f1(yy - 2), mid))
        o.append('<path d="M%s %sL%s %sL%s %sZ" fill="%s" opacity=".5"/>' % (_f1(x), _f1(yy - th), _f1(x - w * .7), _f1(yy - 4), _f1(x - w * .2), _f1(yy - 4), light))
        # the snow shelf on the tier: a soft lumpy band along its upper slope
        sd = "M%s %sQ%s %s %s %sQ%s %s %s %sQ%s %s %s %sZ" % (_f1(x - w * .92), _f1(yy - 2), _f1(x - w * .45), _f1(yy - th * .62), _f1(x), _f1(yy - th * .98),
                                                            _f1(x + w * .45), _f1(yy - th * .62), _f1(x + w * .95), _f1(yy - 1), _f1(x), _f1(yy - th * .45), _f1(x - w * .92), _f1(yy - 2))
        o.append('<path d="%s" fill="%s"/><path d="%s" fill="%s" opacity=".55" transform="translate(%s 3)"/>' % (sd, snow, sd, shade, _f1(w * .06)))
    return "".join(o)

def exterior_svg(day=False):
    W, H = EW, EH
    r = random.Random(3)
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s" width="%s" height="%s">' % (_f(W), _f(H), _f(W), _f(H))]
    sky = ('<linearGradient id="esky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f86c6"/><stop offset=".55" stop-color="#9cc4ea"/><stop offset="1" stop-color="#dcebf8"/></linearGradient>' if day else
           '<linearGradient id="esky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b1f"/><stop offset=".45" stop-color="#11244a"/><stop offset=".8" stop-color="#2b4673"/><stop offset="1" stop-color="#3f5f8a"/></linearGradient>')
    snowc = ("#ffffff", "#d6e4f4", "#b3c8e2") if day else ("#e6eefb", "#a9bcd8", "#7d93b8")
    o.append(DEFS.replace("</defs>", sky +
             '<linearGradient id="esnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (snowc[0], snowc[1]) +
             '<linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset=".85" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (snowc[0], snowc[0], snowc[2]) +
             '<radialGradient id="winglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffc36a" stop-opacity=".75"/><stop offset=".4" stop-color="#ff9e3c" stop-opacity=".25"/><stop offset="1" stop-color="#ff9e3c" stop-opacity="0"/></radialGradient>'
             '<linearGradient id="wininside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd58a"/><stop offset="1" stop-color="#ff9a3c"/></linearGradient>'
             '<radialGradient id="aur" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#5fe3b8" stop-opacity=".32"/><stop offset=".6" stop-color="#3cc7a8" stop-opacity=".1"/><stop offset="1" stop-color="#3cc7a8" stop-opacity="0"/></radialGradient>'
             '</defs>'))
    o.append('<rect width="%s" height="%s" fill="url(#esky)"/>' % (_f(W), _f(H)))
    if not day:
        for _ in range(170):
            o.append('<circle cx="%s" cy="%s" r="%s" fill="#fff" opacity="%s"/>' % (_f1(r.uniform(0, W)), _f1(r.uniform(0, 520)), _f1(r.uniform(.5, 1.7)), _f1(r.uniform(.3, .95))))
        o.append('<ellipse cx="420" cy="210" rx="520" ry="80" fill="url(#aur)" transform="rotate(-8 420 210)"/><ellipse cx="1150" cy="170" rx="420" ry="60" fill="url(#aur)" transform="rotate(6 1150 170)" opacity=".7"/>')
        o.append('<circle cx="1330" cy="150" r="90" fill="url(#moon)"/><circle cx="1330" cy="150" r="30" fill="#fffaf0"/>')
    else:
        o.append('<circle cx="1330" cy="150" r="120" fill="#fff6d0" opacity=".35" filter="url(#soft3)"/><circle cx="1330" cy="150" r="34" fill="#fffbea"/>')
        for (cx, cy, s) in ((300, 170, 1.2), (980, 120, .9), (560, 260, .7)):
            o.append('<g fill="#fff" opacity=".85" transform="translate(%s %s) scale(%s)"><ellipse cx="0" cy="0" rx="70" ry="18"/><ellipse cx="30" cy="-12" rx="38" ry="18"/><ellipse cx="-26" cy="-6" rx="30" ry="14"/></g>' % (cx, cy, s))
    # distant mountains and forest
    far = "#8ea6c8" if day else "#2c4166"
    o.append('<path d="M0 560L120 420L220 480L360 360L470 450L600 380L700 460L820 350L930 430L1060 370L1180 450L1300 380L1440 460L1600 400V700H0Z" fill="%s"/>' % far)
    o.append('<path d="M360 360L392 392L410 384L428 404M820 350L850 382L868 374L890 396M1300 380L1330 408L1346 400L1362 418" stroke="%s" stroke-width="5" fill="none" opacity=".8"/>' % snowc[0])
    forest = "#3e5a6e" if day else "#16263a"
    for i in range(70):
        x = i * 24 + r.uniform(-8, 8); h = r.uniform(60, 110); base = 600 + r.uniform(-10, 10)
        o.append('<path d="M%s %sL%s %sL%s %sZ" fill="%s"/>' % (_f1(x - h * .22), _f1(base), _f1(x), _f1(base - h), _f1(x + h * .22), _f1(base), forest))
    o.append('<path d="M0 610Q400 580 800 600T1600 596V1000H0Z" fill="url(#esnow)"/>')
    # pines behind the cabin
    for (x, h, s) in ((150, 420, 1), (300, 340, 2), (1290, 380, 3), (1450, 440, 4), (1080, 300, 5)):
        o.append(_snowy_pine(x, 640, h, s, snow=snowc[0], shade=snowc[2]))
    # ---- the cabin
    cx = W / 2
    wl, wr, wt, wb = 380.0, 1220.0, 470.0, 820.0
    o.append('<ellipse cx="%s" cy="%s" rx="520" ry="40" fill="#0a1424" opacity=".45" filter="url(#soft2)"/>' % (_f(cx), _f(wb + 6)))
    # log walls: horizontal logs with round ends sticking out at the corners
    logs = []; y = wt
    k = 0
    while y < wb:
        h = 34
        logs.append('<rect x="%s" y="%s" width="%s" height="%s" rx="14" fill="url(#log)"/>' % (_f(wl - 14), _f1(y), _f(wr - wl + 28), _f(h)))
        logs.append('<rect x="%s" y="%s" width="%s" height="3" fill="#e0a86a" opacity=".22"/>' % (_f(wl), _f1(y + 8), _f(wr - wl)))
        for ex in (wl - 14, wr + 14):
            logs.append('<circle cx="%s" cy="%s" r="16" fill="#b98652"/><circle cx="%s" cy="%s" r="11" fill="none" stroke="#8a5a30" stroke-width="1.4"/><circle cx="%s" cy="%s" r="5" fill="none" stroke="#8a5a30" stroke-width="1.2"/>'
                        % (_f(ex), _f1(y + h / 2), _f(ex), _f1(y + h / 2), _f(ex), _f1(y + h / 2)))
        logs.append('<rect x="%s" y="%s" width="%s" height="4" fill="#cdb894" opacity=".8"/>' % (_f(wl), _f1(y + h - 2), _f(wr - wl)))
        y += h + 2; k += 1
    o.append('<g filter="url(#grain)">' + "".join(logs) + '</g>')
    # snow along the wall's foot
    o.append('<path d="M%s %sQ%s %s %s %sQ%s %s %s %sV%sH%sZ" fill="url(#esnow)"/>' % (_f(wl - 60), _f(wb + 6), _f(wl + 120), _f(wb - 26), _f(cx - 120), _f(wb - 8), _f(wr - 120), _f(wb - 30), _f(wr + 60), _f(wb + 6), _f(wb + 60), _f(wl - 60)))
    # the windows: warm light, mullions, green shutters, snow on the sills, a tree's silhouette in one
    for i, (x0, y0, x1, y1) in enumerate(EWINS):
        o.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="url(#winglow)"/>' % (_f((x0 + x1) / 2), _f((y0 + y1) / 2 + 10), _f((x1 - x0) * 1.1), _f((y1 - y0) * 1.1)))
        o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#2a1608"/>' % (_f(x0 - 12), _f(y0 - 12), _f(x1 - x0 + 24), _f(y1 - y0 + 24)))
        o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="url(#wininside)"/>' % (_f(x0), _f(y0), _f(x1 - x0), _f(y1 - y0)))
        if i == 0:
            tx = x0 + (x1 - x0) * .62
            o.append('<path d="M%s %sL%s %sL%s %sZ" fill="#2d4a22" opacity=".9"/><path d="M%s %sL%s %sL%s %sZ" fill="#2d4a22" opacity=".9"/>' % (_f(tx - 40), _f(y1), _f(tx), _f(y0 + 16), _f(tx + 40), _f(y1), _f(tx - 30), _f(y0 + 70), _f(tx), _f(y0 + 6), _f(tx + 30), _f(y0 + 70)))
            for j in range(9): o.append('<circle cx="%s" cy="%s" r="2.6" fill="%s"/>' % (_f1(tx + r.uniform(-30, 30) * (j / 9 + .2)), _f1(y0 + 30 + j * 10), r.choice(("#fff3c4", "#ff6b6b", "#ffd34d"))))
        else:
            o.append('<path d="M%s %sh%sv%sh-%sz" fill="#6a2a14" opacity=".35"/>' % (_f(x0 + 20), _f(y1 - 40), _f(50), _f(40), _f(50)))
            o.append('<circle cx="%s" cy="%s" r="14" fill="#fff6d8" opacity=".6"/>' % (_f(x1 - 30), _f(y0 + 40)))
        o.append('<path d="M%s %sV%sM%s %sH%s" stroke="#3b2210" stroke-width="8"/>' % (_f((x0 + x1) / 2), _f(y0), _f(y1), _f(x0), _f((y0 + y1) / 2), _f(x1)))
        o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="none" stroke="#5a3519" stroke-width="8"/>' % (_f(x0 - 4), _f(y0 - 4), _f(x1 - x0 + 8), _f(y1 - y0 + 8)))
        for sx in (x0 - 52, x1 + 12):
            o.append('<g filter="url(#vgrain)"><rect x="%s" y="%s" width="40" height="%s" fill="#1f5a3c"/></g>' % (_f(sx), _f(y0 - 8), _f(y1 - y0 + 16)))
            o.append('<path d="M%s %sh28M%s %sh28" stroke="#123d28" stroke-width="3"/><path d="M%s %sh40" stroke="%s" stroke-width="7" stroke-linecap="round"/>' % (_f(sx + 6), _f(y0 + 30), _f(sx + 6), _f(y1 - 30), _f(sx), _f(y0 - 10), snowc[0]))
        o.append('<path d="M%s %sh%s" stroke="#6b4220" stroke-width="12"/><path d="M%s %sq%s -14 %s 0z" fill="%s"/>' % (_f(x0 - 18), _f(y1 + 16), _f(x1 - x0 + 36), _f(x0 - 16), _f(y1 + 10), _f((x1 - x0 + 32) / 2), _f(x1 - x0 + 32), snowc[0]))
        # a little wreath under each window? a garland swag over it
        o.append(_garland([(x0 - 6, y0 - 16), ((x0 + x1) / 2, y0 - 4), (x1 + 6, y0 - 16)], 70 + i, .3, cones=False))
    # the doorway: the warm room behind it (the page puts the door here); its deep frame, a porch roof on posts
    dx0, dy0, dx1, dy1 = EDOOR
    o.append('<ellipse cx="%s" cy="%s" rx="180" ry="150" fill="url(#winglow)" opacity=".7"/>' % (_f(cx), _f(dy0 + 110)))
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="#2a1608"/>' % (_f(dx0 - 16), _f(dy0 - 16), _f(dx1 - dx0 + 32), _f(dy1 - dy0 + 16)))
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="url(#wininside)"/>' % (_f(dx0), _f(dy0), _f(dx1 - dx0), _f(dy1 - dy0)))
    # a glimpse of the room: the tree and the fire's glow
    o.append('<path d="M%s %sL%s %sL%s %sZ" fill="#1f4a2c"/><path d="M%s %sL%s %sL%s %sZ" fill="#2a5e38"/><path d="M%s %sl6 -10 6 10z" fill="#ffd34d"/>' % (_f(dx0 + 22), _f(dy1 - 20), _f(dx0 + 52), _f(dy0 + 40), _f(dx0 + 82), _f(dy1 - 20), _f(dx0 + 30), _f(dy0 + 110), _f(dx0 + 52), _f(dy0 + 30), _f(dx0 + 74), _f(dy0 + 110), _f(dx0 + 46), _f(dy0 + 32)))
    for j in range(8): o.append('<circle cx="%s" cy="%s" r="2.2" fill="%s"/>' % (_f1(dx0 + 52 + r.uniform(-22, 22) * (j / 8 + .2)), _f1(dy0 + 54 + j * 16), r.choice(("#fff3c4", "#ff6b6b", "#5dd0ff"))))
    o.append('<path d="M%s %sH%sV%sH%sZ" fill="#7a3a1a" opacity=".55"/>' % (_f(dx0), _f(dy1 - 20), _f(dx1), _f(dy1), _f(dx0)))
    o.append('<rect x="%s" y="%s" width="%s" height="%s" fill="none" stroke="#4a2a12" stroke-width="10"/>' % (_f(dx0 - 6), _f(dy0 - 6), _f(dx1 - dx0 + 12), _f(dy1 - dy0 + 6)))
    # porch roof over the door, on two posts, snow on it, two lanterns
    pr0, pr1, py = dx0 - 92, dx1 + 92, dy0 - 46
    for px in (pr0 + 14, pr1 - 14):
        o.append('<g filter="url(#vgrain)"><rect x="%s" y="%s" width="20" height="%s" fill="url(#logv)"/></g>' % (_f(px - 10), _f(py), _f(dy1 + 8 - py)))
    o.append('<path d="M%s %sL%s %sL%s %sL%s %sZ" fill="#5a3418"/>' % (_f(pr0 - 20), _f(py + 14), _f(cx), _f(py - 46), _f(pr1 + 20), _f(py + 14), _f(cx), _f(py - 30)))
    o.append('<path d="M%s %sL%s %sL%s %sQ%s %s %s %sQ%s %s %s %sZ" fill="url(#roof)"/>' % (_f(pr0 - 28), _f(py + 12), _f(cx), _f(py - 60), _f(pr1 + 28), _f(py + 12),
             _f(pr1 + 10), _f(py + 26), _f(cx + 60), _f(py - 20), _f(cx - 60), _f(py - 20), _f(pr0 - 10), _f(py + 26)))
    for k in range(10):
        ix = pr0 - 10 + k * (pr1 - pr0 + 20) / 9; il = r.uniform(10, 30)
        o.append('<path d="M%s %sl4 %s 4 -%s" fill="#eaf4ff" opacity=".85"/>' % (_f1(ix - 4), _f1(py + 16 - abs(ix - cx) * .0), _f1(il), _f1(il)))
    # the lanterns either side of the door
    for lx in (dx0 - 46, dx1 + 46):
        ly = dy0 + 30
        o.append('<circle cx="%s" cy="%s" r="90" fill="url(#winglow)"/>' % (_f(lx), _f(ly + 18)))
        o.append('<path d="M%s %sh-10" stroke="#1a1410" stroke-width="4"/>' % (_f(lx), _f(ly - 10)))
        o.append('<path d="M%s %sl-12 10h24z" fill="#1a1410"/><rect x="%s" y="%s" width="24" height="34" rx="3" fill="#ffd58a" stroke="#1a1410" stroke-width="3"/><path d="M%s %sv34" stroke="#1a1410" stroke-width="2"/><rect x="%s" y="%s" width="28" height="5" rx="1" fill="#1a1410"/><path d="M%s %sq-4 -7 0 -14q4 7 0 14z" fill="#fff4c8"/>'
                 % (_f(lx), _f(ly - 6), _f(lx - 12), _f(ly + 4), _f(lx), _f(ly + 4), _f(lx - 14), _f(ly + 38), _f(lx), _f(ly + 32)))
        o.append('<path d="M%s %sq12 -8 24 0" stroke="%s" stroke-width="6" fill="none" stroke-linecap="round"/>' % (_f(lx - 12), _f(ly + 2), snowc[0]))
    # steps with snow
    for k, (w, y) in enumerate(((dx1 - dx0 + 70, dy1 + 4), (dx1 - dx0 + 120, dy1 + 26))):
        o.append('<g filter="url(#grain)"><rect x="%s" y="%s" width="%s" height="22" rx="3" fill="#6b4220"/></g><path d="M%s %sq%s -10 %s 0z" fill="%s"/>' % (_f(cx - w / 2), _f(y), _f(w), _f(cx - w / 2), _f(y + 2), _f(w / 2), _f(w), snowc[0]))
    # the roof: dark gable boards, then a deep layer of snow with a rounded overhang and icicles
    rl, rr_, rtop, reave = wl - 90, wr + 90, 150.0, wt + 10
    o.append('<path d="M%s %sL%s %sL%s %sZ" fill="#3a2210"/>' % (_f(wl + 10), _f(wt + 6), _f(cx), _f(rtop + 70), _f(wr - 10), _f(wt + 6)))
    boards = "".join('<path d="M%s %sV%s" stroke="#24140a" stroke-width="3"/>' % (_f(x), _f(rtop + 70 + abs(x - cx) * (wt - rtop - 64) / (wr - cx - 10)), _f(wt + 6)) for x in range(int(wl + 30), int(wr - 10), 26))
    o.append('<g filter="url(#vgrain)">' + boards + '</g>')
    # the round attic window, glowing
    o.append('<circle cx="%s" cy="%s" r="46" fill="url(#winglow)"/><circle cx="%s" cy="%s" r="30" fill="#2a1608"/><circle cx="%s" cy="%s" r="22" fill="url(#wininside)"/><path d="M%s %sh44M%s %sv44" stroke="#3b2210" stroke-width="5"/>' %
             (_f(cx), _f(rtop + 230), _f(cx), _f(rtop + 230), _f(cx), _f(rtop + 230), _f(cx - 22), _f(rtop + 230), _f(cx), _f(rtop + 208)))
    # the chimney (stone, rising through the roof's right slope) with a cap of snow
    chx = 1010
    o.append('<clipPath id="chclip"><rect x="%s" y="90" width="96" height="260"/></clipPath><g clip-path="url(#chclip)">%s</g>' % (_f(chx), _stones(chx - 20, chx + 116, 96, 340, 55)))
    o.append('<rect x="%s" y="86" width="%s" height="14" fill="#4f483f"/><path d="M%s 88q%s -30 %s 0z" fill="%s"/>' % (_f(chx - 6), _f(108), _f(chx - 8), _f(56), _f(112), snowc[0]))
    o.append('<rect x="%s" y="100" width="12" height="240" fill="#000" opacity=".25"/>' % _f(chx + 84))
    # the roof: dark rafters along both slopes, then a thick band of snow on them, lumpy underneath, icicles hanging
    def slope(t, side, off=0.0):
        """a point on the roof's edge, t from the peak (0) to the eave (1); off moves it down/out"""
        ex = rr_ + 28 if side > 0 else rl - 28
        return (cx + (ex - cx) * t + side * off * .45, rtop - 30 + (reave + 10 - rtop + 30) * t + off)
    o.append('<path d="M%s %sL%s %sL%s %sL%s %sL%s %sL%s %sZ" fill="#2e1b0d"/>' % (
        _f1(slope(1, -1)[0]), _f1(slope(1, -1)[1] + 30), _f1(cx), _f1(rtop + 20), _f1(slope(1, 1)[0]), _f1(slope(1, 1)[1] + 30),
        _f1(slope(1, 1)[0]), _f1(slope(1, 1)[1] + 46), _f1(cx), _f1(rtop + 40), _f1(slope(1, -1)[0]), _f1(slope(1, -1)[1] + 46)))
    top = [slope(t, -1) for t in (1, .5, 0)] + [slope(t, 1) for t in (.5, 1)]
    und = []
    for side in (1, -1):
        for i in range(15, -1, -1) if side > 0 else range(0, 16):
            t = i / 15; q = slope(t, side, 54 + 10 * math.sin(i * 1.7 + side) + (8 if i in (0,) else 0))
            und.append(q)
    sn = "M%s %s" % (_f1(top[0][0] - 10), _f1(top[0][1] + 24))
    sn += "Q%s %s %s %s" % (_f1(top[0][0] - 14), _f1(top[0][1] - 4), _f1(top[0][0] + 10), _f1(top[0][1] - 6))
    sn += "L%s %sQ%s %s %s %sL%s %s" % (_f1(cx - 20), _f1(rtop - 34), _f1(cx), _f1(rtop - 44), _f1(cx + 20), _f1(rtop - 34), _f1(top[-1][0] - 10), _f1(top[-1][1] - 6))
    sn += "Q%s %s %s %s" % (_f1(top[-1][0] + 14), _f1(top[-1][1] - 4), _f1(top[-1][0] + 10), _f1(top[-1][1] + 24))
    # the lumpy underside, from the right eave back up to the peak and down to the left eave
    prev = und[0]
    sn += "L%s %s" % (_f1(prev[0]), _f1(prev[1]))
    for q in und[1:]:
        sn += "Q%s %s %s %s" % (_f1((prev[0] + q[0]) / 2), _f1(max(prev[1], q[1]) + 8), _f1(q[0]), _f1(q[1])); prev = q
    sn += "Z"
    o.append('<path d="%s" fill="#0a1424" opacity=".35" transform="translate(6 10)" filter="url(#soft1)"/>' % sn)
    o.append('<path d="%s" fill="url(#roof)"/>' % sn)
    # the snow's shading: blue along its underside, a bright crest along the top
    o.append('<path d="M%s %sL%s %sL%s %s" stroke="%s" stroke-width="16" fill="none" opacity=".5" stroke-linejoin="round"/>' % (_f1(slope(1, -1, 40)[0]), _f1(slope(1, -1, 40)[1]), _f1(cx), _f1(rtop + 14), _f1(slope(1, 1, 40)[0]), _f1(slope(1, 1, 40)[1]), snowc[2]))
    o.append('<path d="M%s %sL%s %sL%s %s" stroke="#fff" stroke-width="4" fill="none" opacity=".7" stroke-linejoin="round"/>' % (_f1(slope(.98, -1, -2)[0]), _f1(slope(.98, -1, -2)[1]), _f1(cx), _f1(rtop - 40), _f1(slope(.98, 1, -2)[0]), _f1(slope(.98, 1, -2)[1])))
    for q in und[2:-2:2]:
        il = r.uniform(12, 40)
        o.append('<path d="M%s %sl4.5 %s 4.5 -%s" fill="#e8f3ff" opacity=".9"/><path d="M%s %sl1.2 %s" stroke="#fff" stroke-width="1.2" opacity=".8"/>' % (_f1(q[0] - 4.5), _f1(q[1] + 4), _f1(il), _f1(il), _f1(q[0] - 1.5), _f1(q[1] + 6), _f1(il * .7)))
    # warm light from the windows and the doorway on the snow
    for (x0, y0, x1, y1) in EWINS:
        o.append('<ellipse cx="%s" cy="%s" rx="%s" ry="40" fill="#ffb35c" opacity=".22" filter="url(#soft2)"/>' % (_f((x0 + x1) / 2), _f(wb + 34), _f((x1 - x0) * .7)))
    o.append('<path d="M%s %sL%s %sL%s %sL%s %sZ" fill="#ffb35c" opacity=".2" filter="url(#soft2)"/>' % (_f(dx0 - 10), _f(dy1 + 40), _f(dx1 + 10), _f(dy1 + 40), _f(dx1 + 120), _f(H - 60), _f(dx0 - 120), _f(H - 60)))
    # the snowy path from the door towards us, footprints in it
    o.append('<path d="M%s %sL%s %sL%s %sL%s %sZ" fill="%s" opacity=".9"/>' % (_f(cx - 70), _f(wb + 50), _f(cx + 70), _f(wb + 50), _f(cx + 260), _f(H), _f(cx - 260), _f(H), snowc[1]))
    o.append('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="12" fill="none" opacity=".3"/>' % (_f(cx - 90), _f(wb + 50), _f(cx - 200), _f(900), _f(cx - 300), _f(H), snowc[0]))
    o.append('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="12" fill="none" opacity=".3"/>' % (_f(cx + 90), _f(wb + 50), _f(cx + 200), _f(900), _f(cx + 300), _f(H), snowc[0]))
    for k in range(9):
        t = k / 9; y = wb + 60 + t * (H - wb - 60); s = .6 + t * .9
        for sx in (-1, 1):
            o.append('<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" opacity=".7"/>' % (_f1(cx + sx * 16 * s + (k % 2) * 8 - 4), _f1(y + sx * 6), _f1(6 * s), _f1(3 * s), snowc[2]))
    # snowy pines in front, framing the view, and soft snow banks
    for (x, h, s) in ((60, 700, 11), (240, 520, 12), (1360, 560, 13), (1540, 720, 14)):
        o.append(_snowy_pine(x, H + 30, h, s, snow=snowc[0], shade=snowc[2]))
    o.append('<path d="M0 %sQ200 %s 420 %sT700 %sV%sH0Z" fill="url(#esnow)"/>' % (_f(H - 70), _f(H - 120), _f(H - 60), _f(H), _f(H)))
    o.append('<path d="M1600 %sQ1400 %s 1180 %sT900 %sV%sH1600Z" fill="url(#esnow)"/>' % (_f(H - 80), _f(H - 130), _f(H - 64), _f(H), _f(H)))
    # a little snowman by the path, with a green scarf and a twig snake on his hat... a SnakeList snowman
    sx, sy = 1170, 900
    o.append('<g filter="url(#cshadow)"><circle cx="%s" cy="%s" r="46" fill="%s"/><circle cx="%s" cy="%s" r="32" fill="%s"/><circle cx="%s" cy="%s" r="22" fill="%s"/>' % (_f(sx), _f(sy), snowc[0], _f(sx), _f(sy - 66), snowc[0], _f(sx), _f(sy - 112), snowc[0]) +
             '<path d="M%s %sq6 -4 14 0" stroke="#1f6b45" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M%s %sv26" stroke="#1f6b45" stroke-width="8" stroke-linecap="round"/>' % (_f(sx - 18), _f(sy - 92), _f(sx + 8), _f(sy - 90)) +
             '<circle cx="%s" cy="%s" r="2.6" fill="#1a1410"/><circle cx="%s" cy="%s" r="2.6" fill="#1a1410"/><path d="M%s %sl16 4-16 3z" fill="#e8822e"/>' % (_f(sx - 8), _f(sy - 118), _f(sx + 8), _f(sy - 118), _f(sx), _f(sy - 110)) +
             '<circle cx="%s" cy="%s" r="3" fill="#1a1410"/><circle cx="%s" cy="%s" r="3" fill="#1a1410"/>' % (_f(sx), _f(sy - 70), _f(sx), _f(sy - 54)) +
             '<path d="M%s %sl-40 -30M%s %sl40 -34" stroke="#4a2c15" stroke-width="4" stroke-linecap="round"/>' % (_f(sx - 28), _f(sy - 70), _f(sx + 28), _f(sy - 70)) +
             '<path d="M%s %sC%s %s %s %s %s %s" stroke="#3f9a4f" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="%s" cy="%s" r="5" fill="#3f9a4f"/></g>' % (_f(sx - 24), _f(sy - 132), _f(sx - 10), _f(sy - 150), _f(sx + 8), _f(sy - 124), _f(sx + 24), _f(sy - 140), _f(sx + 26), _f(sy - 141)))
    for _ in range(140):
        x, y = r.uniform(0, W), r.uniform(830, H)
        o.append('<circle cx="%s" cy="%s" r="%s" fill="#fff" opacity="%s"/>' % (_f1(x), _f1(y), _f1(r.uniform(.6, 1.6)), _f1(r.uniform(.4, .9))))
    if not day:
        o.append('<rect width="%s" height="%s" fill="#0a1430" opacity=".18"/>' % (_f(W), _f(H)))
    o.append('<radialGradient id="evig" cx=".5" cy=".55" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#030712" stop-opacity="%s"/></radialGradient><rect width="%s" height="%s" fill="url(#evig)"/>' % (".25" if day else ".6", _f(W), _f(H)))
    o.append('</svg>')
    return "".join(o)

# ---------------------------------------------------------------------------------------------------------------
def _pick(pts, n, gap, keep, seed):
    r = random.Random(seed); pts = [q for q in pts if keep(q)]; r.shuffle(pts); out = []
    for q in pts:
        if all((q[0] - o[0]) ** 2 + (q[1] - o[1]) ** 2 >= gap * gap for o in out): out.append(q)
        if len(out) >= n: break
    return sorted(out, key=lambda q: (q[1], q[0]))

def cabin_data():
    """where the page puts the living parts (all in the room's coordinates: x -300 .. 1300, y 0 .. 600)"""
    _, p = tree_svg()
    front = lambda q: q[2] >= -0.2
    inside = lambda f0, f1: (lambda q: front(q) and f0 <= abs(q[0] - TREE_X) / max(1, tree_half(q[1])) <= f1 and TREE_TOP + 30 < q[1] < TREE_BASE - 8)
    lights = _pick(p.pts, 50, 23, inside(.08, .96), 3)
    baubles = _pick(p.pts, 16, 44, inside(.25, .9), 5)
    orns = _pick([q for q in p.pts if all((q[0] - b[0]) ** 2 + (q[1] - b[1]) ** 2 > 900 for b in baubles)], 14, 50, inside(.15, .86), 7)
    garl = []
    for y in (150, 238, 326, 414):
        w0, w1 = tree_half(y) * .9, tree_half(y + 46) * .9
        garl.append("M%s %sQ%s %s %s %s" % (_f(TREE_X - w0), _f(y), _f(TREE_X), _f(y + 58), _f(TREE_X + w1), _f(y + 28)))
    rd = lambda L: [[round(q[0], 1), round(q[1], 1)] for q in L]
    return {"lights": rd(lights), "baubles": rd(baubles), "orns": rd(orns), "garland": garl,
            "top": [TREE_X, TREE_TOP - 4], "win": [WIN[0], WIN[1], WIN[2], WIN[3]], "fire": list(FIRE), "mantel": MANTEL_Y,
            "stockings": [684, 742, 818, 876], "basket": [902, 470],
            "room": [X0, 0, RW, CH], "cab": list(CAB), "shelves": list(CAB_SHELVES), "door": list(DOOR), "doorwin": list(DOORWIN),
            "ext": [EW, EH], "edoor": list(EDOOR)}
