"""PROPOSAL (22 Dec, D22-LOGO) - a corrected SnakeList S icon set. Writes only into design/icon-p22/.

    python3 design/icon-p22/make_icons_p22.py          SVGs + PNGs + favicon.ico (needs node + Playwright for PNGs)
    python3 design/icon-p22/make_icons_p22.py --svg    SVGs only

Nothing here is used by the live site. It reuses the live master's pieces (tools/make_favicons.py: tile, rim, the S
outline, the markings, the head shape, the colours) and changes only what Eduardo asked about:

  - the eye: smaller and naturally placed (in the live small drawing it is ~48 % of the head's width; here ~22-27 %)
  - the head: no longer blown up for small sizes (x1.26 -> x1.10), slightly slimmer, so it stops looking like a balloon
  - the S at small sizes: a smooth outline rebuilt from the logo's own centre line (same S, cleaner curve) instead of
    the logo's outline with a thick stroke round it (which made it lumpy)
  - per-size drawings instead of one shrunk picture:
        16 px          hand-tuned pixel drawing (every pixel placed; 1-pixel eye, no markings, no tongue)
        17-40 px (32)  smooth S, no markings, eye snapped to a 2 x 2 pixel block at 32 px, no tongue
        41-100 px (48, 96)  the logo S with fewer, softer markings, a smaller eye, a stronger tongue
        > 100 px (180, 192, 512)  the full logo S (all markings, tongue), smaller eye
"""
import json, math, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import make_favicons as mf  # noqa: E402  (the live generator: read only)
import christmas_art as art  # noqa: E402

GREEN = "#66c75c"      # the S (unchanged)
DARK = "#123320"       # eye / neck line (unchanged)
OUT = HERE

# ---------------------------------------------------------------- geometry of the logo's S (snake units)
BIG_SRC = os.path.join(ROOT, "brand", "snakelist-icon.svg")
_src = open(BIG_SRC, encoding="utf-8").read()
BODY_D = re.search(r'class="snake-body"[^>]*\bd="([^"]+)"', _src).group(1)
HEAD_D = re.search(r'<g class="snake-head"[^>]*><path d="([^"]+)"', _src).group(1)
HEAD_T = "translate(88.0 34.0) rotate(6) translate(-24 0) scale(%s) translate(24 0)"


def _pts(t):
    return [tuple(map(float, p)) for p in re.findall(r"(-?[\d.]+)[ ,](-?[\d.]+)", t)]


def _resample(pts, n):
    L = [0.0]
    for i in range(1, len(pts)):
        L.append(L[-1] + math.dist(pts[i - 1], pts[i]))
    out, j = [], 0
    for k in range(n):
        t = L[-1] * k / (n - 1)
        while j < len(L) - 2 and L[j + 1] < t:
            j += 1
        f = min(max((t - L[j]) / max(1e-9, L[j + 1] - L[j]), 0), 1)
        out.append((pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f))
    return out


def centre_line(n=48):
    """the S's centre line and width, measured from the logo's own outline (outer edge -> tail tip -> inner edge)"""
    import numpy as np
    a = BODY_D.find("A")
    outer = _pts(BODY_D[:a])
    rest = BODY_D[a:]
    inner = _pts(rest[rest.find("L"):])[::-1]
    O, I = np.array(_resample(outer, 400)), np.array(_resample(inner, 400))
    pts, wid = [], []
    for A, B in ((O, I), (I, O)):
        for p in A:
            dd = np.linalg.norm(B - p, axis=1); k = dd.argmin()
            pts.append((p + B[k]) / 2); wid.append(dd[k])
    pts, wid = np.array(pts), np.array(wid)
    M = pts[:400]
    order = np.argsort([np.linalg.norm(M - p, axis=1).argmin() for p in pts], kind="stable")
    pts, wid = pts[order], wid[order]

    def sm(a, k=25):
        return np.array([a[max(0, i - k):i + k + 1].mean(axis=0) for i in range(len(a))])
    S, SW = sm(pts), sm(wid)
    C = _resample([tuple(p) for p in S], n)
    W = [float(SW[np.linalg.norm(S - np.array(p), axis=1).argmin()]) for p in C]
    return C, W


# the logo's placement of the S on the 512 tile (tools/make_favicons.big_mark)
BX, BY, BS = 36.24, 39.46, 446.0 / 147.5


def to_tile(u, v, ox=BX, oy=BY, s=BS):
    return ox + (u + 14.5) * s, oy + (v - 1.0) * s


def smooth_body(scale_w=1.0, min_w=0.0, tail_min=0.0, ox=BX, oy=BY, s=BS, n=48):
    """a smooth outline of the S in tile units: offset the centre line by +-width/2 (thicker for small sizes)"""
    C, W = centre_line(n)
    P = [to_tile(u, v, ox, oy, s) for u, v in C]
    W = [max(w * scale_w, min_w) * s for w in W]
    # the tail: taper to a rounded point no thinner than tail_min (tile units)
    m = len(P)
    for i in range(m - 8, m):
        f = (m - 1 - i) / 8.0
        W[i] = max(W[i] * (0.45 + 0.55 * f), tail_min)
    L, R = [], []
    for i, (x, y) in enumerate(P):
        x0, y0 = P[max(0, i - 1)]; x1, y1 = P[min(m - 1, i + 1)]
        dx, dy = x1 - x0, y1 - y0; d = math.hypot(dx, dy) or 1
        nx, ny = -dy / d, dx / d
        L.append((x + nx * W[i] / 2, y + ny * W[i] / 2)); R.append((x - nx * W[i] / 2, y - ny * W[i] / 2))
    tip = P[-1]; dx, dy = P[-1][0] - P[-2][0], P[-1][1] - P[-2][1]; d = math.hypot(dx, dy)
    tip = (tip[0] + dx / d * W[-1] * 0.9, tip[1] + dy / d * W[-1] * 0.9)
    ring = L + [tip] + R[::-1]
    # Catmull-Rom -> cubic Bezier through the ring (closed) for a clean curve
    out = "M%.1f %.1f" % ring[0]
    N = len(ring)
    for i in range(N):
        p0, p1, p2, p3 = ring[i - 1], ring[i], ring[(i + 1) % N], ring[(i + 2) % N]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out += "C%.1f %.1f %.1f %.1f %.1f %.1f" % (c1 + c2 + p2)
    return out + "Z"


# ---------------------------------------------------------------- the head (shared by every size)
def head_group(k, eye_r, eye=(10.4, -5.9), hl=True, tongue=True, ysq=0.94, tongue_w=1.0, eye_fill=DARK):
    """the logo's head (same shape; slightly slimmer: ysq), a smaller eye placed in the upper front third"""
    t = HEAD_T % ("%.3f %.3f" % (k, k * ysq))
    g = '<g class="snake-head" transform="%s"><path d="%s" fill="%s"/>' % (t, HEAD_D, GREEN)
    if eye_r:
        # (the eye is drawn round in head units: undo the vertical squash for it)
        g += '<ellipse cx="%.2f" cy="%.2f" rx="%.2f" ry="%.2f" fill="%s"/>' % (eye[0], eye[1], eye_r, eye_r / ysq, eye_fill)
        if hl:
            g += '<circle cx="%.2f" cy="%.2f" r="%.2f" fill="#fff" fill-opacity=".85"/>' % (
                eye[0] + eye_r * .36, eye[1] - eye_r * .42 / ysq, eye_r * .27)
    if tongue:
        tw = tongue_w
        g += ('<path d="M24.6 1.8 L32.6 3.4 M32.6 3.4 L37.4 1.0 M32.6 3.4 L37.4 6.4" fill="none" stroke="%s" '
              'stroke-width="%.2f" stroke-linecap="round" stroke-linejoin="round"/>' % (GREEN, 2.0 * tw))
    return g + "</g>"


def neck_line(k, w=4.11, op=0.7, ysq=0.94):
    t = HEAD_T % ("%.3f %.3f" % (k, k * ysq))
    return ('<g clip-path="url(#iB-clip)"><g transform="%s"><path d="%s" fill="none" stroke="%s" stroke-opacity="%s" '
            'stroke-width="%.2f"/></g></g>' % (t, HEAD_D, DARK, op, w))


def _markings(keep=None, opacity=0.68):
    """the logo's markings (blotches) group; keep = indexes to keep (None = all)"""
    i = _src.find('<g clip-path="url(#iB-clip)"><g fill="#173d27"')
    j = mf._balanced(_src, i)
    g = _src[i:j]
    if keep is not None:
        inner_i = g.find(">", g.find('<g fill="#173d27"')) + 1
        parts = re.findall(r'<g transform="[^"]+"><path d="[^"]+"/></g>', g)
        # the last part is the head-shaped cut-out of the markings: always keep it
        sel = [p for n, p in enumerate(parts[:-1]) if n in keep] + parts[-1:]
        g = g[:inner_i] + "".join(sel) + "</g></g>"
    return g.replace('opacity="0.68"', 'opacity="%s"' % opacity)


def large_mark(eye_r=3.55, markings=None, mark_op=0.68, tongue_w=1.0, k=1.07):
    """>= 100 px: the logo S exactly (outline, markings), head x1.07 slightly slimmer, smaller eye"""
    clip = re.search(r'<defs><clipPath id="iB-clip">.*?</clipPath></defs>', _src).group(0)
    body = '<path class="snake-body" fill="%s" d="%s"/>' % (GREEN, BODY_D)
    inner = (clip + body + _markings(markings, mark_op) + neck_line(k) + head_group(k, eye_r, tongue_w=tongue_w))
    return ('<svg x="36.24" y="39.46" width="447.51" height="446.00" viewBox="-14.5 1.0 148.0 147.5" overflow="visible">'
            + inner + "</svg>")


def medium_mark():
    """41-100 px (48, 96): the logo S, all its markings but softer (at 48 px full-strength they turn to mud), eye a touch larger relative to the
    head than at 512 (so it is still a clear dot at 48 px), tongue a little thicker"""
    return large_mark(eye_r=4.0, mark_op=0.45, tongue_w=1.35)


# small (17-40 px): drawn directly in tile units so the eye can be put on the pixel grid
SX, SY, SS = 31.0, 22.0, 470.0 / 147.5   # the S a bit bigger on the tile than the logo (it was 84 %; now ~92 %)


def small_mark(scale_w=1.12, k=1.12, eye_px=30, eye_col="#0f2a1a"):
    body = smooth_body(scale_w=scale_w, min_w=27, tail_min=26, ox=SX, oy=SY, s=SS)
    # head in snake units, placed with the same transform inside a nested svg
    head = head_group(k, 0, tongue=False)
    neck = ('<g transform="%s"><path d="%s" fill="none" stroke="#0f2c1b" stroke-opacity=".9" stroke-width="7"/></g>'
            % (HEAD_T % ("%.3f %.3f" % (k, k * .94)), HEAD_D))
    nested = ('<svg x="%.2f" y="%.2f" width="%.2f" height="%.2f" viewBox="-14.5 1.0 148.0 147.5" overflow="visible">'
              % (SX, SY, 148.0 * SS, 147.5 * SS))
    # clip the neck line to the body (as in the logo)
    s = ('<defs><clipPath id="sB-clip"><path d="%s"/></clipPath></defs>' % body
         + '<path class="snake-body" fill="%s" d="%s"/>' % (GREEN, body)
         + '<g clip-path="url(#sB-clip)">' + nested + neck + "</svg></g>"
         + nested + head + "</svg>")
    # the eye: a 2 x 2 pixel block at 32 px (32 x 32 tile units), on the grid, upper front of the head
    ex, ey = eye_tile(k)
    gx, gy = round(ex / 16) * 16, round(ey / 16) * 16
    if eye_px:
        s += '<rect x="%.1f" y="%.1f" width="%d" height="%d" rx="%.1f" fill="%s"/>' % (gx - eye_px / 2, gy - eye_px / 2, eye_px, eye_px, eye_px * .3, eye_col)
    return s


def eye_tile(k, eye=(10.4, -5.9), ox=SX, oy=SY, s=SS, ysq=0.94):
    """where the eye centre lands on the 512 tile"""
    x, y = eye[0], eye[1]
    x, y = (x + 24) * k - 24, y * k * ysq           # translate(24) scale translate(-24)
    a = math.radians(6)
    x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
    return to_tile(x + 88.0, y + 34.0, ox, oy, s)


# ---------------------------------------------------------------- 16 px: every pixel placed by hand
# legend:  . tile   g body   h body edge (half)   e eye   n neck shade
PIX16 = None  # filled from pix16.txt
PAL16 = {"g": GREEN, "h": "#3f8f4a", "e": "#0f2a1a", "n": "#4fa04f"}


def pixel_mark():
    rows = [r for r in open(os.path.join(ROOT, "brand", "snakelist-icon-16.txt")).read().split("\n") if r and not r.startswith("#")]
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), "brand/snakelist-icon-16.txt must be 16 x 16"
    out = []
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c in PAL16:
                out.append('<rect x="%d" y="%d" width="32" height="32" fill="%s"/>' % (x * 32, y * 32, PAL16[c]))
    return '<g shape-rendering="crispEdges">' + "".join(out) + "</g>"


STYLE = ('<style>.t-m,.t-s,.t-x{display:none}'
         '@media (max-width:100px){.t-b{display:none}.t-m{display:inline}}'
         '@media (max-width:40px){.t-m{display:none}.t-s{display:inline}}'
         '@media (max-width:20px){.t-s{display:none}.t-x{display:inline}}'
         '@media (prefers-color-scheme:dark){.rim{stroke-opacity:.34}}</style>')


def master(xmas=False):
    b, m, s, x = large_mark(), medium_mark(), small_mark(eye_px=0 if xmas else 30), pixel_mark()
    if xmas:
        b, m, s, x = xmas_parts(b, m, s, x)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' + STYLE + mf.DEFS + mf.TILE + mf.RIM
            + '<g class="t-b">' + b + '</g><g class="t-m">' + m + '</g><g class="t-s">' + s
            + '</g><g class="t-x">' + x + "</g></svg>")


def single(tier):
    """one tier on its own (the per-size files)"""
    part = {"l": large_mark, "m": medium_mark, "s": small_mark, "x": pixel_mark}[tier]()
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' + mf.DEFS + mf.TILE + mf.RIM + part + "</svg>")


def light_s():
    """app/icon-light-s.svg (the S on a light tile, the species pages' header at 32 css px): the same tiers, no
    pixel drawing (its soft edges are mixed for the dark tile)"""
    src = open(os.path.join(ROOT, "app", "icon-light-s.svg"), encoding="utf-8").read()
    tile = re.search(r'<rect x="8"[^>]*/>', src).group(0)
    style = ('<style>.t-m,.t-s{display:none}@media (max-width:100px){.t-b{display:none}.t-m{display:inline}}'
             '@media (max-width:40px){.t-m{display:none}.t-s{display:inline}}</style>')
    k = 373.26 / 447.51   # that file's own (smaller) placement of the S
    g = '<g transform="translate(%.2f %.2f) scale(%.4f)">' % (65.65 - 36.24 * k, 75.72 - 39.46 * k, k)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' + style + mf.DEFS + tile + g
            + '<g class="t-b">' + large_mark() + '</g><g class="t-m">' + medium_mark() + '</g><g class="t-s">'
            + small_mark() + "</g></g></svg>")


# ---------------------------------------------------------------- Christmas: the same hats as the live icon
def xmas_parts(b, m, s, x):
    h = art.LOGO_HAT2
    hat_big = art.logo_hat_at(h["cx"], h["cy"], h["width"], h["angle"], prefix="xfb")
    hat_med = art.logo_hat_at(h["cx"], h["cy"], h["width"], h["angle"], prefix="xfm")
    b = mf._with_hat(b, hat_big, .88, -6)
    snow = art.logo_snow(BODY_D)   # (the live icon's little snow on the S, large sizes only)
    if snow:
        k = b.rfind("</svg>"); b = b[:k] + '<path d="%s" fill="#fff" opacity=".96"/>' % snow + b[k:]
    m = mf._with_hat(m, hat_med, .88, -6)
    # small: the S a little lower/smaller, the live small hat (no fur texture) on the head, a little higher (smaller head)
    small_hat = ('<g transform="translate(-10 -21.5) rotate(-14) scale(.42)"><defs>%s</defs>%s</g>'
                 % (art.soft_hat_defs("xfs", 0, "soft"), art.soft_hat("xfs", 1.0, 0, 1.15, 1.15, detail="soft")))
    k = .86
    hx = HEAD_T % ("1.120 1.053")
    s = ('<g transform="translate(%.1f %.1f) scale(%s)">' % (256 * (1 - k), 512 * (1 - k) - 2, k) + s
         + '<svg x="%.2f" y="%.2f" width="%.2f" height="%.2f" viewBox="-14.5 1.0 148.0 147.5" overflow="visible">'
         % (SX, SY, 148.0 * SS, 147.5 * SS) + '<g transform="%s">' % hx + small_hat + "</g></svg></g>")
    # the eye, put back on the 32 px pixel grid after the S was made smaller for the hat
    ex, ey = eye_tile(1.12)
    ex, ey = 256 * (1 - k) + k * ex, 512 * (1 - k) - 2 + k * ey
    gx, gy = round(ex / 16) * 16, math.ceil(ey / 16) * 16   # (down: clear of the hat's brim)
    s += '<rect x="%d" y="%d" width="28" height="28" rx="8" fill="#0f2a1a"/>' % (gx - 14, gy - 14)
    x = pixel_mark_xmas()
    return b, m, s, x


def pixel_mark_xmas():
    rows = [r for r in open(os.path.join(ROOT, "brand", "snakelist-icon-16-xmas.txt")).read().split("\n") if r and not r.startswith("#")]
    assert len(rows) == 16 and all(len(r) == 16 for r in rows)
    pal = dict(PAL16, r="#c8323a", R="#9e2430", w="#f4f1ea")
    out = []
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c in pal:
                out.append('<rect x="%d" y="%d" width="32" height="32" fill="%s"/>' % (x * 32, y * 32, pal[c]))
    return '<g shape-rendering="crispEdges">' + "".join(out) + "</g>"


# ---------------------------------------------------------------- outputs
def write_svgs():
    files = {"snakelist-icon-p22.svg": master(), "xmas-icon-p22.svg": master(xmas=True),
             "icon-16.svg": single("x"), "icon-32.svg": single("s"), "icon-48.svg": single("m"),
             "icon-large.svg": single("l"), "icon-light-s.svg": light_s()}
    for f, t in files.items():
        open(os.path.join(OUT, f), "w", encoding="utf-8").write(t)
    return files


def render(jobs):
    with tempfile.TemporaryDirectory() as td:
        spec = []
        for n, (svg, out, size, opaque) in enumerate(jobs):
            p = os.path.join(td, "%d.svg" % n); open(p, "w", encoding="utf-8").write(svg)
            spec.append([p, out, size, opaque])
        js = os.path.join(td, "jobs.json"); json.dump(spec, open(js, "w"))
        subprocess.run(["node", os.path.join(ROOT, "tools", "render-icons.js"), js], check=True, timeout=300,
                       stdout=subprocess.DEVNULL)


def main():
    files = write_svgs()
    if "--svg" in sys.argv:
        return
    fav, xm = files["snakelist-icon-p22.svg"], files["xmas-icon-p22.svg"]
    P = lambda f: os.path.join(OUT, "png", f)
    os.makedirs(os.path.join(OUT, "png"), exist_ok=True)
    jobs = [(fav, P("favicon-16.png"), 16, False), (fav, P("favicon-32.png"), 32, False),
            (fav, P("favicon-48.png"), 48, False), (fav, P("favicon-96.png"), 96, False),
            (mf.app_tile(fav), P("apple-touch-icon-180.png"), 180, True),
            (mf.app_tile(fav), P("icon-192.png"), 192, True), (mf.app_tile(fav), P("icon-512.png"), 512, True),
            (mf.maskable(fav), P("icon-maskable-512.png"), 512, True),
            (xm, P("xmas-icon-16.png"), 16, False), (xm, P("xmas-icon-32.png"), 32, False),
            (xm, P("xmas-icon-48.png"), 48, False),
            (mf.app_tile(xm), P("xmas-icon-180.png"), 180, True), (mf.app_tile(xm), P("xmas-icon-192.png"), 192, True),
            (mf.app_tile(xm), P("icon-512-xmas.png"), 512, True),
            (mf.maskable(xm), P("icon-maskable-512-xmas.png"), 512, True)]
    render(jobs)
    from PIL import Image
    for f in os.listdir(os.path.join(OUT, "png")):
        Image.open(P(f)).save(P(f), optimize=True)
    for pre, out in (("favicon", "favicon.ico"), ("xmas-icon", "xmas-favicon.ico")):
        ims = [Image.open(P("%s-%d.png" % (pre, n))).convert("RGBA") for n in (16, 32, 48)]
        ims[2].save(os.path.join(OUT, out), format="ICO", sizes=[(16, 16), (32, 32), (48, 48)], append_images=ims[:2])
    print("design/icon-p22: SVGs, png/*, favicon.ico, xmas-favicon.ico")


if __name__ == "__main__":
    main()
