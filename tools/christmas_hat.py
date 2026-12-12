"""The SnakeList Santa hat (v7.02, 12 Dec 2026) - painted, not drawn with flat vector shapes.

Eduardo (12 Dec): "COMPLETELY REBUILD THE SANTA HATS ... they look like strange red plastic shapes ... proper red fabric, a
soft naturally drooping tip, realistic fabric folds, a fluffy white brim, a correctly connected pom-pom, natural
proportions, appropriate shading, beautiful materials". Standing rules: every hat looks like the S's hat (a bit different
on each snake), never cel shaded, never over a snake's face.

So the hat is no longer a few gradient-filled curves (which is what read as plastic). It is painted pixel by pixel:
  - the cloth is two soft pieces - the crown, and the top that has folded over and hangs down the back - each shaded as a
    soft rounded tube (its normal from the distance to its own edge), lit from the upper left with a velvet response: matte,
    no glossy highlight, its edges catching a pale sheen where the pile turns away (velvet brightens at its edges; plastic
    and clay darken). Folds are real creases in a height field (a lit side and a shaded side), and the felt has a fine
    texture. The folded-over top throws a soft shadow on the crown.
  - the fur brim and the pompom are thousands of short hairs, lit on top and shaded underneath, grouped into soft tufts, so
    their outline is fluffy, not a bumpy shape.
Its own frame is the one every placement already uses: the fur brim is 100 units wide, centred on (0, 0), and the middle
of its underside - where it sits on the head - is santa_hat_foot(brim) = (0, -4 + 19 * brim). The tip falls to the LEFT
(behind a head that looks right) and its pompom stays beside the crown, above the brim's underside, so nothing ever hangs
over a face.

  paint(variant, ppu)   -> an RGBA image (PIL) of BOX at ppu pixels per unit (supersampled, then reduced)
  BOX                   the hat's frame in its own units, with room for every variant
Deterministic: fixed random seeds, so a rebuild gives the same pixels.
"""
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

BOX = (-80.0, -106.0, 62.0, 30.0)        # x0, y0, x1, y1 (units)
PIVOT = (-26.0, -84.0)                  # the folded-over top turns about here for more or less droop

# the cloth, in pieces of cubic Bezier chains: [p0, c1, c2, p1, c1, c2, p2, ...]
CROWN = [(41.5, 8.0), (41.5, 0.0), (41.8, -4.0), (41.0, -10.0),                 # (hidden under the fur)
         (38.5, -32.0), (31.0, -54.0), (20.0, -69.0),                            # the far side, up: a soft cone
         (13.0, -79.0), (7.5, -84.5), (2.0, -87.0),                              # round the top
         (-9.0, -81.0), (-19.0, -72.0), (-27.5, -63.0),                          # (the fold line - under the top piece)
         (-35.0, -48.0), (-40.5, -27.0), (-40.5, -6.0),                          # the lit side, down into the fur
         (-40.5, 0.0), (-40.0, 4.0), (-40.0, 8.0)]
TOP = [(7.0, -85.5), (1.0, -92.0), (-18.0, -94.5), (-30.0, -89.0),              # over the soft, round bend
       (-42.0, -83.0), (-51.0, -72.0), (-53.5, -59.0),                           # the hanging tip's outer edge, limp
       (-55.0, -49.0), (-55.5, -40.0), (-56.5, -31.0),                           # falling on down into the pompom
       (-55.0, -26.5), (-50.0, -27.0), (-49.5, -31.0),                           # its end (inside the pompom)
       (-48.5, -39.0), (-46.0, -49.0), (-40.0, -57.0),                           # its inner edge, back up
       (-36.5, -61.0), (-31.0, -63.5), (-27.5, -64.0),                           # the inner corner of the fold
       (-17.0, -70.5), (-5.0, -78.5), (7.0, -85.5)]                              # the fold line (over the crown)
TOP_FIXED = {0, 1, 19, 20, 21}          # points of TOP that stay with the crown when the tip droops more or less
POM = (-53.5, -27.0)


def _bz(p0, p1, p2, p3, t):
    u = 1 - t
    return (u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1])


def chain(pts, n=28):
    out = []
    for i in range(0, len(pts) - 1, 3):
        for j in range(n):
            out.append(_bz(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], j / n))
    out.append(pts[-1])
    return out


def _rot(pt, a, c=PIVOT):
    s, k = math.sin(math.radians(a)), math.cos(math.radians(a))
    x, y = pt[0] - c[0], pt[1] - c[1]
    return (c[0] + x * k - y * s, c[1] + x * s + y * k)


def santa_hat_foot(brim=1.0):
    return (0.0, -4 + 19.0 * brim)


class Canvas:
    def __init__(self, ppu, ss):
        self.k = ppu * ss
        x0, y0, x1, y1 = BOX
        self.W, self.H = int(round((x1 - x0) * self.k)), int(round((y1 - y0) * self.k))
        self.x0, self.y0 = x0, y0
        ys, xs = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
        self.X = xs / self.k + x0
        self.Y = ys / self.k + y0

    def px(self, p):
        return ((p[0] - self.x0) * self.k, (p[1] - self.y0) * self.k)

    def mask(self, poly):
        im = Image.new("L", (self.W, self.H), 0)
        ImageDraw.Draw(im).polygon([self.px(p) for p in poly], fill=255)
        return np.asarray(im, np.float32) / 255.0

    def lines(self, polys, width_u, value=1.0):
        im = Image.new("F", (self.W, self.H), 0.0)
        d = ImageDraw.Draw(im)
        for poly, w in polys:
            d.line([self.px(p) for p in poly], fill=value, width=max(1, int(round(w * width_u * self.k))), joint="curve")
        return np.asarray(im, np.float32)

    def blur(self, a, sigma_u):
        return ndi.gaussian_filter(a, sigma_u * self.k)


def _noise(shape, sigma, seed):
    r = np.random.default_rng(seed).standard_normal(shape).astype(np.float32)
    r = ndi.gaussian_filter(r, sigma)
    return r / (r.std() + 1e-6)


def _tube_normals(C, m, width_u, ex=1.6):
    """a soft rounded piece of cloth: its normal from the distance to its own edge (s: 0 in the middle, 1 at the edge)"""
    d = ndi.distance_transform_edt(m > 0.5).astype(np.float32)
    R = ndi.maximum_filter(d, size=max(3, int(width_u * C.k)))
    R = ndi.gaussian_filter(R, width_u * C.k * .25)
    s = np.clip(1 - d / np.maximum(R, 1e-3), 0, 1)
    s = s ** ex                                 # flat-ish across the middle, turning away near the edge (cloth, not a balloon)
    gy, gx = np.gradient(ndi.gaussian_filter(d, 1.5 * C.k))
    gl = np.sqrt(gx * gx + gy * gy) + 1e-6
    nxy = np.sin(s * math.pi / 2 * .92)
    nx, ny = -gx / gl * nxy, -gy / gl * nxy
    nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1))
    return nx, ny, nz


def _fold_field(C, folds):
    """creases: a height field of soft valleys (negative) and ridges (positive) along given curves"""
    H = np.zeros((C.H, C.W), np.float32)
    for pts, w, depth, sig in folds:
        line = chain(pts, 24)
        n = len(line)
        im = Image.new("F", (C.W, C.H), 0.0)
        dr = ImageDraw.Draw(im)
        for i in range(n - 1):
            t = i / (n - 1)
            a = math.sin(math.pi * min(1, t * 1.15)) ** .7        # fades out at both ends
            dr.line([C.px(line[i]), C.px(line[i + 1])], fill=a, width=max(1, int(w * C.k)))
        g = ndi.gaussian_filter(np.asarray(im, np.float32), sig * C.k)
        H += depth * g / (g.max() + 1e-6)
    return H


def _shade_cloth(C, m, nx, ny, nz, H, tex):
    # fold relief bends the normals
    gy, gx = np.gradient(H)
    kk = C.k
    nx = nx - gx * kk * 2.6
    ny = ny - gy * kk * 2.6
    nz = nz + 0 * nx
    l = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    nx, ny, nz = nx / l, ny / l, nz / l
    L = np.array([-0.52, -0.62, 0.59]); L = L / np.linalg.norm(L)
    ndl = nx * L[0] + ny * L[1] + nz * L[2]
    dif = np.clip((ndl + 0.35) / 1.35, 0, 1)                           # wrapped diffuse: soft, matte
    sheen = np.clip(1 - nz, 0, 1) ** 2.2 * np.clip(ndl + .55, 0, 1.2)  # velvet: the turning-away edges catch light
    ao = np.clip(1 + H * 0.9, 0.35, 1.0)                                # the bottoms of the creases in shade
    # cranberry velvet (the Christmas palette): deep shade -> body -> lit
    shade = np.array([0.22, 0.025, 0.06]); body = np.array([0.55, 0.10, 0.16]); lit = np.array([0.74, 0.20, 0.25])
    pale = np.array([0.90, 0.52, 0.55])
    t = dif[..., None]
    col = np.where(t < .6, shade + (body - shade) * (t / .6), body + (lit - body) * ((t - .6) / .4))
    col = col * ao[..., None]
    col = col + (pale - col) * np.clip(sheen * .42, 0, .6)[..., None]
    col = col * (1 + tex[..., None] * .03)                             # felt
    return np.clip(col, 0, 1)


def _hairs(C, draw_list, rnd, n, base_fn, dir_fn, len_fn, col_fn, width_u):
    for _ in range(n):
        b = base_fn(rnd)
        if b is None:
            continue
        x, y, u = b
        a = dir_fn(x, y, u, rnd)
        ln = len_fn(x, y, u, rnd)
        bend = (rnd.random() - .5) * .5
        pts = []
        for j in range(4):
            t = j / 3
            aa = a + bend * t
            pts.append((x + math.cos(aa) * ln * t, y + math.sin(aa) * ln * t))
        draw_list.append((col_fn(x, y, u, a, rnd), pts, width_u * (0.8 + 0.4 * rnd.random())))


def _render_hairs(C, items, rgba, soften=.1):
    """the hairs on their own layer, softened a touch (fur, not wire), then laid over the picture"""
    lay = Image.new("RGBA", (C.W, C.H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    items.sort(key=lambda it: sum(it[0]))
    for col, pts, w in items:
        d.line([C.px(p) for p in pts], fill=tuple(int(c * 255) for c in col) + (255,), width=max(1, int(round(w * C.k))), joint="curve")
    L = np.asarray(lay, np.float32) / 255.0
    pm = np.concatenate([L[..., :3] * L[..., 3:4], L[..., 3:4]], -1)
    pm = ndi.gaussian_filter(pm, (soften * C.k, soften * C.k, 0))
    out = rgba.copy()
    a, b = pm[..., 3:4], rgba[..., 3:4]
    oa = a + b * (1 - a)
    out[..., :3] = np.where(oa > 1e-4, (pm[..., :3] + rgba[..., :3] * b * (1 - a)) / np.maximum(oa, 1e-4), 0)
    out[..., 3] = oa[..., 0]
    return out


def paint(variant=(1.0, 0.0, 1.0, 1.0), ppu=4.0, ss=2, shadow=False, small=False):
    """the hat as an RGBA PIL image of BOX at ppu pixels per unit. variant: (sy, droop, pom, brim) - the crown taller or
    lower, the tip lower (+) or higher (-) in degrees, the pompom's size, the fur's thickness. small: bolder, simpler
    hairs (for icons under ~40 px). shadow: a soft contact shadow under the brim (the logo's S; never on photos)"""
    sy, droop, pom, brim = variant[:4]
    C = Canvas(ppu, ss)
    rnd = random.Random(702)
    sc = lambda p: (p[0], p[1] * sy if p[1] < 0 else p[1])
    crown_pts = [sc(p) for p in chain(CROWN)]
    top_ctrl = [sc(p if i in TOP_FIXED else _rot(p, -droop)) for i, p in enumerate(TOP)]
    top_pts = chain(top_ctrl)
    pc = sc(_rot(POM, -droop)); pr = 12.5 * pom

    m_crown = C.mask(crown_pts)
    m_top = C.mask(top_pts)
    rgba = np.zeros((C.H, C.W, 4), np.float32)
    tex = _noise((C.H, C.W), .22 * C.k, 7) * .5 + _noise((C.H, C.W), .08 * C.k, 8) * .5

    # --- contact shadow (logo only)
    if shadow:
        sh = C.mask([(-46 + 92 * t, 10 + 10 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 30)] + [(46 - 92 * t, 14 + 12 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 30)])
        sh = C.blur(sh, 2.0) * .35
        rgba[..., 3] = sh

    # --- the crown
    # (its normals from a crown that runs on down under the fur, so the hidden bottom edge makes no false ridge)
    ext = [sc(p) for p in chain([(41.5, 40.0)] + CROWN[1:-1] + [(-40.0, 40.0)])]
    nx, ny, nz = _tube_normals(C, C.mask(ext), 70, 1.0)
    crown_folds = [
        ([(-6, -74), (-12, -52), (-14, -30), (-17, -6)], .9, -.55, 2.2),     # pull folds from the bend down to the fur
        ([(7, -80), (11, -56), (13, -32), (12, -6)], 1.0, -.6, 2.4),
        ([(18, -66), (26, -46), (30, -26), (33, -6)], .8, -.4, 2.0),
        ([(-22, -64), (-28, -46), (-30, -30), (-32, -8)], .7, -.3, 1.8),
        ([(-36, -2), (-30, -6), (-24, -6), (-18, -2)], .8, -.35, 1.2),        # gathers where the cloth goes into the fur
        ([(-10, -2), (-4, -6), (4, -6), (10, -2)], .8, -.35, 1.2),
        ([(16, -2), (22, -6), (28, -6), (34, -2)], .8, -.35, 1.2),
    ]
    H = _fold_field(C, [([sc(p) for p in f[0]],) + f[1:] for f in crown_folds])
    col = _shade_cloth(C, m_crown, nx, ny, nz, H, tex)
    # the folded-over top throws a soft shadow down and to the right on the crown, and the fur's top is in its own shade
    cast = np.roll(np.roll(C.blur(m_top, 2.6), int(2.2 * C.k), 0), int(1.6 * C.k), 1)
    col = col * (1 - .55 * np.clip(cast, 0, 1))[..., None]
    fur_y = -10 + 8.5 * np.sin(np.pi * np.clip((C.X + 50) / 100, 0, 1))
    col = col * (1 - .42 * np.clip(1 - (fur_y - C.Y) / 9, 0, 1) ** 2)[..., None]
    a = m_crown
    rgba[..., :3] = col * a[..., None] + rgba[..., :3] * (1 - a[..., None])
    rgba[..., 3] = a + rgba[..., 3] * (1 - a)

    # --- the folded-over top, hanging down the back
    nx, ny, nz = _tube_normals(C, m_top, 26)
    top_folds = [
        ([(-1, -88), (-11, -86), (-21, -82), (-29, -76)], .7, -.45, 1.3),    # compression wrinkles where it turns over
        ([(-5, -83), (-14, -80), (-22, -75), (-29, -69)], .6, -.35, 1.1),
        ([(-40, -79), (-46, -71), (-49, -62), (-50, -52)], .7, -.35, 1.4),    # a twist as it turns down
        ([(-51, -46), (-52, -42), (-52.5, -38), (-53, -34)], .8, -.3, 1.2),
    ]
    H = _fold_field(C, [([sc(p if True else p) for p in (_rot(q, -droop) for q in f[0])],) + f[1:] for f in top_folds])
    col = _shade_cloth(C, m_top, nx, ny, nz, H, tex)
    # the pompom shades the tip's end
    dpo = np.sqrt((C.X - pc[0]) ** 2 + (C.Y - pc[1]) ** 2)
    col = col * (1 - .45 * np.clip(1 - (dpo - pr) / 7, 0, 1))[..., None]
    a = m_top
    rgba[..., :3] = col * a[..., None] + rgba[..., :3] * (1 - a[..., None])
    rgba[..., 3] = a + rgba[..., 3] * (1 - a)

    # --- the fur brim: a soft base, then hairs
    top = lambda t: (-50 + 100 * t, -10 + 8.5 * math.sin(math.pi * t))
    bt = lambda t: -4 + (7 + 8 * math.sin(math.pi * t) + 4) * brim     # its underside (brim scales about the top)
    def band_poly(inset):
        up = [(top(t)[0] + (inset if t < .5 else -inset) * 0, top(t)[1] + inset) for t in np.linspace(0, 1, 40)]
        dn = [(-50 + 100 * t, bt(t) - inset) for t in np.linspace(1, 0, 40)]
        return up + [(52 - inset, 0)] + dn + [(-52 + inset, 0)]
    m_band = C.blur(C.mask(band_poly(1.6)), .5)
    clump = _noise((C.H, C.W), 1.6 * C.k, 21)
    v = np.clip((C.Y - (-10 + 8.5 * np.sin(np.pi * np.clip((C.X + 50) / 100, 0, 1)))) / (19 * brim), 0, 1)   # 0 top .. 1 underside
    ends = np.clip(np.abs(C.X) / 52, 0, 1) ** 4
    lum = (0.96 - .40 * v ** 1.3 - .22 * ends + .05 * clump)
    base = np.stack([lum * 1.0, lum * .965, lum * .9], -1)
    a = m_band
    rgba[..., :3] = base * a[..., None] + rgba[..., :3] * (1 - a[..., None])
    rgba[..., 3] = a + rgba[..., 3] * (1 - a)

    # tufts: each hair belongs to a tuft and leans away from its middle, so the fur clumps softly instead of bristling
    items = []
    def fur_col(vv, e, ang, r, tl):
        up = -math.sin(ang) * .5 + .5 - math.cos(ang) * .12       # hairs leaning up and left catch the light
        l = .99 - .42 * vv ** 1.2 - .2 * e + .08 * up + tl + (r.random() - .5) * .07
        l = min(1.0, max(.42, l))
        return (l, l * .963, l * .9)
    tufts = []
    for row, (u0, n) in enumerate(((.12, 17), (.5, 15), (.88, 17), (.3, 12), (.7, 12))):
        for i in range(n):
            t = (i + .5 + (rnd.random() - .5) * .6) / n
            tufts.append((t, u0 + (rnd.random() - .5) * .14, 3.2 + 1.6 * rnd.random(), (rnd.random() - .5) * .12))
    n_hairs = int(9000 * (.5 if small else 1))
    for _ in range(n_hairs):
        t, u, rt, tl = tufts[rnd.randrange(len(tufts))]
        x0 = -50 + 100 * t; y0 = top(t)[1]; y1 = bt(t)
        cy = y0 + (y1 - y0) * u
        a0 = rnd.random() * math.pi * 2; rr = rt * math.sqrt(rnd.random())
        x, y = x0 + math.cos(a0) * rr * 1.3, cy + math.sin(a0) * rr * .75
        uu = min(1, max(0, (y - y0) / (y1 - y0)))
        out = (t - .5) * 1.2
        edge = (-math.pi / 2 + out) if uu < .5 else (math.pi / 2 - out)
        ang = math.atan2(math.sin(a0) * .75, math.cos(a0) * 1.3)
        w_edge = abs(uu - .5) * 2
        ang = ang + (edge - ang) * .0 if False else math.atan2(math.sin(ang) * (1 - w_edge * .6) + math.sin(edge) * w_edge * .6, math.cos(ang) * (1 - w_edge * .6) + math.cos(edge) * w_edge * .6)
        ang += (rnd.random() - .5) * .7
        ln = (1.0 + 1.4 * rnd.random()) * (.75 + .45 * rr / rt) * (1.2 if small else 1)
        bend = (rnd.random() - .5) * 2.0
        pts = [(x + math.cos(ang + bend * j / 3) * ln * j / 3, y + math.sin(ang + bend * j / 3) * ln * j / 3) for j in range(4)]
        e = min(1, abs(x) / 52) ** 4
        items.append((fur_col(uu, e, ang, rnd, tl), pts, (.5 if small else .34) * (.8 + .4 * rnd.random())))

    # --- the pompom: a soft ball of tufts over the tip's end
    def pom_col(x, y, ang, r):
        dx, dy = (x - pc[0]) / pr, (y - pc[1]) / pr
        lit = .5 - .55 * (dx * .6 + dy * .8) - .12 * (math.cos(ang) * .6 + math.sin(ang) * .8)
        l = .80 + .2 * lit - .05 * (dx * dx + dy * dy) + (r.random() - .5) * .07
        l = min(1.0, max(.48, l))
        return (l, l * .963, l * .9)
    pball = C.mask([(pc[0] + math.cos(a) * pr * .82, pc[1] + math.sin(a) * pr * .82) for a in np.linspace(0, 2 * math.pi, 60)])
    pball = C.blur(pball, .5)
    dx, dy = (C.X - pc[0]) / pr, (C.Y - pc[1]) / pr
    pl = np.clip(.84 - .25 * (dx * .6 + dy * .8) - .1 * (dx * dx + dy * dy), .45, 1)
    pbase = np.stack([pl, pl * .963, pl * .9], -1)
    pr2 = random.Random(703)
    ptufts = [(0, 0, .45)] + [(math.cos(i * 2.4) * .55 * math.sqrt((i + .5) / 11), math.sin(i * 2.4) * .55 * math.sqrt((i + .5) / 11), .32 + .1 * pr2.random()) for i in range(11)]
    ptufts += [(math.cos(i / 10 * 2 * math.pi + .3) * .72, math.sin(i / 10 * 2 * math.pi + .3) * .72, .3) for i in range(10)]
    pitems = []
    for _ in range(int(3200 * (.5 if small else 1))):
        tx, ty, trr = ptufts[pr2.randrange(len(ptufts))]
        cx, cy = pc[0] + tx * pr, pc[1] + ty * pr
        a0 = pr2.random() * math.pi * 2; rr = trr * pr * math.sqrt(pr2.random())
        x, y = cx + math.cos(a0) * rr, cy + math.sin(a0) * rr
        radial = math.atan2(y - pc[1], x - pc[0])
        k = min(1, math.hypot(x - pc[0], y - pc[1]) / pr)
        ang = math.atan2(math.sin(a0) * (1 - k) + math.sin(radial) * k * 1.4, math.cos(a0) * (1 - k) + math.cos(radial) * k * 1.4) + (pr2.random() - .5) * .8
        ln = pr * (.09 + .11 * pr2.random()) * (1.2 if small else 1)
        bend = (pr2.random() - .5) * 2.0
        pts = [(x + math.cos(ang + bend * j / 3) * ln * j / 3, y + math.sin(ang + bend * j / 3) * ln * j / 3) for j in range(4)]
        pitems.append((pom_col(x, y, ang, pr2), pts, (.5 if small else .34) * (.8 + .4 * pr2.random())))

    # the fur and its shade on the cloth above it are drawn; then the pompom over everything (it hangs in front)
    rgba = _render_hairs(C, items, rgba)
    a = pball
    rgba[..., :3] = pbase * a[..., None] + rgba[..., :3] * (1 - a[..., None])
    rgba[..., 3] = a + rgba[..., 3] * (1 - a)
    rgba = _render_hairs(C, pitems, rgba)

    # premultiplied reduce (no dark fringes), then back
    out = Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), "RGBA")
    if ss > 1:
        out = out.resize((C.W // ss, C.H // ss), Image.LANCZOS, reducing_gap=None) if False else _reduce(out, ss)
    return out


def _reduce(im, ss):
    a = np.asarray(im, np.float32) / 255.0
    rgb, al = a[..., :3] * a[..., 3:4], a[..., 3:4]
    pm = np.concatenate([rgb, al], -1)
    H, W = pm.shape[0] // ss * ss, pm.shape[1] // ss * ss
    pm = pm[:H, :W].reshape(H // ss, ss, W // ss, ss, 4).mean((1, 3))
    al = pm[..., 3:4]
    rgb = np.where(al > 1e-4, pm[..., :3] / np.maximum(al, 1e-4), 0)
    return Image.fromarray((np.clip(np.concatenate([rgb, al], -1), 0, 1) * 255 + .5).astype(np.uint8), "RGBA")


if __name__ == "__main__":
    import sys
    im = paint(ppu=float(sys.argv[2]) if len(sys.argv) > 2 else 6)
    im.save(sys.argv[1])
