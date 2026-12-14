#!/usr/bin/env python3
"""SnakeList full film draft v8 (~70 s): wildlife opening -> the real SnakeList website -> the logo on the music's final chord.

    python3 tools/video/edit8.py W OUT [--still T ...] [--nomux]
W = work dir: frames/{page,danger,map,filter,seen,quiz,sight,install,logo} (tools/video/capture/film8.js), cards/
    (tools/video/cards8.js), audio/mix.wav + audio/beats.json (tools/video/music8.py), photos in PH (env, default scratch dl/).
The music is ONE continuous stretch (bars 96-120 of the track, no joins); R[k] = bar k of that stretch in video seconds,
the final chord is R[24]. Every cut sits on a bar line, every click on a beat:
  R0-R2   Common Bamboo Viper (fade up from the opening's darkest ground), slow push-in, lower third
  R2-R4   Emerald Tree Boa      (0.7 s dissolve centred on R2, the site's crossfade curve)
  R4-R6   Asian Vine Snake      (dissolve on R4)
  R6-R8   Eyelash Viper         (dissolve on R6) -> match move into its species page, fastest on R8
  R8-R10  species page head (Fraunces), slow push
  R10     cut: Danger to humans section, slow push
  R12     cut: range map, "Show states & provinces" on beat 2, the camera eases in
  R14     cut: checklist, "Venom & poison" opened on beat 2, "Venomous" on beat 2 of the next bar (the camera follows the
          page when the active-filter row pushes it down, so the panel never jumps)
  R16     cut: Mark Seen on beat 2, framed on the card
  R18     cut: Snake ID Challenge: the photo, then the right name clicked on R19, the answer appears
  R20     cut: Sightings > My field journal (made-up demo entries)
  R22     cut: install page (dark hero) ... 0.3 s dip into the opening's ground
  R24     final chord: the site's own logo animation (53 % of the frame width), tagline, address, credits; slow settle and push
          (never a frozen frame), 1.5 s fade-out of the picture and sound together.
No grade, no vignette; BT.709 matrix + tags (as v6/v7, measured dE00 < 2 vs the browser).
"""
import json, os, subprocess, sys
from functools import lru_cache
import numpy as np
from PIL import Image, ImageFilter

FPS, W, H = 30, 1920, 1080
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).rsplit('/tools', 1)[0]
work, out = sys.argv[1], sys.argv[2]
args = sys.argv[3:]
STILLS = [float(a) for a in args if a.replace('.', '', 1).isdigit()]
NOMUX = '--nomux' in args
BEATS = json.load(open(os.path.join(work, 'audio', 'beats.json')))
DUR = BEATS['dur']
R = BEATS['bars_video']
BEAT = BEATS['bar_s'] / 4
HIT = BEATS['final_hit_video']
PHD = os.environ.get('PH', '/tmp/claude-0/s/567477170536/scratchpad/video/v8/dl')
P = os.path.join
FR = P(work, 'frames')


def bezier(x1, y1, x2, y2):
    def f(x):
        if x <= 0: return 0.0
        if x >= 1: return 1.0
        lo, hi = 0.0, 1.0
        for _ in range(40):
            t = (lo + hi) / 2
            bx = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3
            if bx < x: lo = t
            else: hi = t
        t = (lo + hi) / 2
        return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3
    return f


SETTLE = bezier(.16, .6, .2, 1)     # the site's photo settle
XF = bezier(.4, 0, .2, 1)           # the site's crossfades
EASE = bezier(.25, .1, .25, 1)      # CSS ease (words)
INOUT = bezier(.65, 0, .35, 1)      # the site's glide camera curve
clamp = lambda v, a=0.0, b=1.0: max(a, min(b, v))
lerp = lambda a, b, u: a + (b - a) * u


@lru_cache(maxsize=64)
def img(path, mode='RGB'):
    return Image.open(path).convert(mode)


def mix(a, b, t):
    return a if t <= 0 else b if t >= 1 else Image.blend(a, b, t)


def over(base, layer, xy=(0, 0), a=1.0):
    if a <= 0: return base
    if a < 1:
        layer = layer.copy(); layer.putalpha(layer.getchannel('A').point(lambda v: int(v * a + 0.5)))
    b = base.convert('RGBA'); b.alpha_composite(layer, (int(round(xy[0])), int(round(xy[1])))); return b.convert('RGB')


def place(base, layer, x, y, scale=1.0, a=1.0):
    """an RGBA layer at a sub-pixel position and scale (resampled onto an integer-aligned canvas: no jitter)"""
    if a <= 0: return base
    pad = max(8, int(np.ceil(4 / scale))); L2 = Image.new('RGBA', (layer.size[0] + 2 * pad, layer.size[1] + 2 * pad)); L2.paste(layer, (pad, pad))
    layer, x, y = L2, x - pad * scale, y - pad * scale
    w, h = layer.size[0] * scale, layer.size[1] * scale
    X0, Y0 = int(np.ceil(x)), int(np.ceil(y)); X1, Y1 = int(np.floor(x + w)), int(np.floor(y + h))
    k = layer.size[0] / w
    box = ((X0 - x) * k, (Y0 - y) * k, (X1 - x) * k, (Y1 - y) * k)
    lay = layer.resize((X1 - X0, Y1 - Y0), Image.BICUBIC, box=box)
    return over(base, lay, (X0, Y0), a)


def kb(im, z, cx, cy):
    """Ken Burns: the image cover-fitted to the frame, zoomed by z about (cx, cy) (fractions), float box = sub-pixel"""
    iw, ih = im.size
    k = max(W / iw, H / ih) * z
    bw, bh = W / k, H / k
    x0 = clamp(cx * iw - bw / 2, 0, iw - bw); y0 = clamp(cy * ih - bh / 2, 0, ih - bh)
    return im.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + bw, y0 + bh), reducing_gap=2.0), (x0, y0, bw, bh)


def cam(im, box, dsf=3):
    """a virtual camera on a browser capture: box = (x, y, w) in CSS px (16:9), captured at dsf device px per CSS px"""
    x, y, w = box; h = w * 9 / 16
    return im.resize((W, H), Image.BICUBIC, box=(x * dsf, y * dsf, (x + w) * dsf, (y + h) * dsf), reducing_gap=2.0)


def zoombox(a, b, u):
    """camera box interpolation: zoom in log space, centre linear (constant perceived speed)"""
    ca = (a[0] + a[2] / 2, a[1] + a[2] * 9 / 32); cb = (b[0] + b[2] / 2, b[1] + b[2] * 9 / 32)
    w = a[2] * (b[2] / a[2]) ** u; c = (lerp(ca[0], cb[0], u), lerp(ca[1], cb[1], u))
    return (c[0] - w / 2, c[1] - w * 9 / 32, w)


def rrect_mask(x, y, w, h, r, X0, Y0, X1, Y1):
    xs = np.arange(X0, X1) + 0.5; ys = np.arange(Y0, Y1) + 0.5
    qx = np.abs(xs[None, :] - (x + w / 2)) - (w / 2 - r); qy = np.abs(ys[:, None] - (y + h / 2)) - (h / 2 - r)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    return Image.fromarray((np.clip(0.5 - d, 0, 1) * 255).astype(np.uint8), 'L')


def card(name): return img(P(work, 'cards', name + '.png'), 'RGBA')


@lru_cache(maxsize=1)
def scrim(): return card('scrim').resize((W, H), Image.LANCZOS)


def fadeup(base, name, t, t0, x, y, scale=0.5, d=0.42, rise=12, out_at=None, out_d=0.35):
    """a type layer coming in like the opening's letters (fade-up 0.42 s ease, small rise); cards are 2x: scale 0.5 = 1:1"""
    if t < t0: return base
    u = EASE((t - t0) / d); a = u
    if out_at is not None and t > out_at: a *= 1 - EASE((t - out_at) / out_d)
    if a <= 0: return base
    return place(base, card(name), x, y + rise * (1 - u), scale, a)


@lru_cache(maxsize=1)
def ground(): return img(P(work, 'cards', 'ground.png')).resize((W, H), Image.LANCZOS)


DARK = Image.new('RGB', (W, H), (6, 20, 11))     # the opening ground's darkest colour (#06140b)
XFD = 0.7                                        # photo dissolve length (the site's opening crossfade)

# ---------------- 1. wildlife ----------------
# (file, lower third, (z0, cx0, cy0), (z1, cx1, cy1)); each photo's push runs over its whole visible time, dissolves included
PHOTOS = [('bamboo-403947456.jpg', 'lt-bamboo', (1.00, 0.55, 0.40), (1.085, 0.58, 0.36)),
          ('etb.jpg', 'lt-etb', (1.00, 0.50, 0.42), (1.08, 0.52, 0.36)),
          ('ahaetulla.jpg', 'lt-vine', (1.00, 0.60, 0.50), (1.08, 0.66, 0.53)),
          ('ev-84758579.jpg', 'lt-eyelash', (1.00, 0.50, 0.30), (1.075, 0.62, 0.30))]
EV = P(PHD, 'ev-84758579.jpg')
MOVE = (R[8] - 0.5, R[8] + 0.55)              # the match move, fastest on R8


def ph_span(i):
    a = 0.0 if i == 0 else R[2 * i] - XFD / 2
    b = MOVE[0] if i == 3 else R[2 * i + 2] + XFD / 2
    return a, b


def ph_state(i, t):
    a, b = ph_span(i); u = clamp((t - a) / (b - a))
    p0, p1 = PHOTOS[i][2], PHOTOS[i][3]
    return tuple(lerp(x, y, u) for x, y in zip(p0, p1))


def photo(i, t):
    f, _ = kb(img(P(PHD, PHOTOS[i][0])), *ph_state(i, t))
    a, b = ph_span(i)
    vis0 = a + (0.9 if i == 0 else XFD)
    end = (MOVE[0] if i == 3 else R[2 * i + 2] - XFD / 2)
    f = over(f, scrim(), a=clamp((t - vis0 + 0.4) / 0.6) * (1 - clamp((t - end + 0.45) / 0.4)))
    f = fadeup(f, PHOTOS[i][1], t, vis0, 84, 760, out_at=end - 0.45)
    if i == 0: f = mix(DARK, f, XF(t / 1.4))
    return f


def wildlife(t):
    for k in (1, 2, 3):
        c = R[2 * k]
        if c - XFD / 2 <= t < c + XFD / 2: return mix(photo(k - 1, t), photo(k, t), XF((t - (c - XFD / 2)) / XFD))
    k = 0 if t < R[2] else 1 if t < R[4] else 2 if t < R[6] else 3
    return photo(k, t)


# ---------------- 2. species page + match move (as v7) ----------------
PAGE0 = (80, -37, 1120)
PAGE1 = (90, -27, 1100)
PADT = 60
PH = json.load(open(P(FR, 'page', 'geo.json')))['.sp-photo img']


def page_box(t):
    return zoombox(PAGE0, PAGE1, INOUT(clamp((t - MOVE[1]) / (R[10] - MOVE[1]))) * 0.999999)


def photo_rect(box):
    s = W / box[2]
    return ((PH[0] - box[0]) * s, (PH[1] - box[1]) * s, PH[2] * s, PH[3] * s, 18 * s)


def draw_photo(base, rect_img, win, r, shadow=0.0):
    ev = img(EV); iw, ih = ev.size
    x, y, w, h = rect_img; wx, wy, ww, wh = win
    X0, Y0 = max(int(np.floor(wx)), int(np.ceil(x - 1e-6)), 0), max(int(np.floor(wy)), int(np.ceil(y - 1e-6)), 0)
    X1, Y1 = min(int(np.ceil(wx + ww)), int(np.floor(x + w + 1e-6)), W), min(int(np.ceil(wy + wh)), int(np.floor(y + h + 1e-6)), H)
    sx, sy = iw / w, ih / h
    box = (max((X0 - x) * sx, 0), max((Y0 - y) * sy, 0), min((X1 - x) * sx, iw), min((Y1 - y) * sy, ih))
    tile = ev.resize((X1 - X0, Y1 - Y0), Image.BICUBIC, box=box, reducing_gap=2.0)
    m = rrect_mask(wx, wy, ww, wh, r, X0, Y0, X1, Y1)
    if shadow > 0:
        q = 4; sh = Image.new('L', (W // q, H // q), 0)
        sm = rrect_mask(wx / q, (wy + 18) / q, ww / q, wh / q, r / q, 0, 0, W // q, H // q)
        sh.paste(sm, (0, 0)); sh = sh.filter(ImageFilter.GaussianBlur(40 / q / 2)).resize((W, H), Image.BILINEAR)
        base = Image.composite(DARK, base, sh.point(lambda v: int(v * 0.35 * shadow)))
    base = base.copy(); base.paste(tile, (X0, Y0), m)
    return base


@lru_cache(maxsize=1)
def uipage():
    ui = img(P(FR, 'page', 'ui.png'))
    top = ui.crop((0, 0, ui.size[0], 30)).resize((ui.size[0], PADT * 3), Image.BILINEAR)
    o = Image.new('RGB', (ui.size[0], ui.size[1] + PADT * 3)); o.paste(top, (0, 0)); o.paste(ui, (0, PADT * 3))
    return o


def species(t):
    box = page_box(t)
    f = cam(uipage(), (box[0], box[1] + PADT, box[2]))
    if t < MOVE[1] + 0.3:
        R1 = photo_rect(box)
        if t < MOVE[1]:
            u = INOUT((t - MOVE[0]) / (MOVE[1] - MOVE[0]))
            z, cx, cy = ph_state(3, MOVE[0])
            _, (x0, y0, bw, bh) = kb(img(EV), z, cx, cy)
            iw, ih = img(EV).size
            k = W / bw
            img0 = (-x0 * k, -y0 * k, iw * k, ih * k); img1 = R1[:4]
            c0 = (img0[0] + img0[2] / 2, img0[1] + img0[3] / 2); c1 = (img1[0] + img1[2] / 2, img1[1] + img1[3] / 2)
            ws = img0[2] * (img1[2] / img0[2]) ** u; hs = ws * ih / iw
            c = (lerp(c0[0], c1[0], u), lerp(c0[1], c1[1], u))
            rimg = (c[0] - ws / 2, c[1] - hs / 2, ws, hs)
            fr0 = (x0 / iw, y0 / ih, (x0 + bw) / iw, (y0 + bh) / ih); fr = [lerp(a, b, u) for a, b in zip(fr0, (0, 0, 1, 1))]
            win = (rimg[0] + fr[0] * ws, rimg[1] + fr[1] * hs, (fr[2] - fr[0]) * ws, (fr[3] - fr[1]) * hs)
            f = mix(DARK, f, 0.35 + 0.65 * u)
            f = draw_photo(f, rimg, win, R1[4] * u, shadow=u)
        else:
            a = 1 - XF((t - MOVE[1]) / 0.3)
            f = mix(f, draw_photo(f, R1[:4], R1[:4], R1[4]), a)
    return f


# ---------------- 3. the other website shots ----------------
def still(scene): return img(P(FR, scene, 'ui.png'))


@lru_cache(maxsize=16)
def nframes(scene): return len([x for x in os.listdir(P(FR, scene)) if x.endswith('.jpg')])


@lru_cache(maxsize=6)
def _frame(scene, i, padl):
    im = Image.open(P(FR, scene, '%05d.jpg' % i)).convert('RGB')
    if not padl: return im
    # extend the page to the left with its own background (the column at the left edge, which is plain page background), so
    # the camera can centre a layout that sits left in the window; padl in device px
    o = Image.new('RGB', (im.size[0] + padl, im.size[1])); o.paste(im.crop((0, 0, 6, im.size[1])).resize((padl, im.size[1]), Image.BILINEAR), (0, 0)); o.paste(im, (padl, 0))
    return o


def footage(scene, rt, padl=0):
    return _frame(scene, int(clamp(round(rt * FPS), 0, nframes(scene) - 1)), padl)


DANGER0, DANGER1 = (318, 30, 884), (336, 36, 850)


def danger(t):
    u = INOUT(clamp((t - R[10]) / (R[12] - R[10])))
    return cam(still('danger'), zoombox(DANGER0, DANGER1, u))


MAP0, MAP1 = (316, 28, 843), (470, 92, 610)


def rangemap(t):
    click = R[12] + BEAT
    rt = t - click + 1.1
    u = INOUT(clamp((t - (click + 0.25)) / (R[14] - click - 0.25)))
    f = cam(footage('map', rt), zoombox(MAP0, MAP1, u))
    cw = card('chip-map').size[0] / 2
    return fadeup(f, 'chip-map', t, R[12] + 0.25, W - 56 - cw + 24, 56 - 24, out_at=click + 0.55)


# filter: recorded clicks at 1.1 s (open the panel) and 2.8 s (Venomous); a still hold is inserted at 2.0 s (panel open, pointer
# resting) so the second click lands on beat 2 of the next bar.
F_C1, F_C2, F_HOLDAT = 1.1, 2.8, 2.0
F_HOLD = 4 * BEAT - (F_C2 - F_C1)
FILT0, FILT1 = (12, 72, 1000), (15, 78, 994)        # the chips and the result line span 20-1004: only a small push


def filter_rt(t):
    rt = t - (R[14] + BEAT) + F_C1
    return rt if rt <= F_HOLDAT else max(F_HOLDAT, rt - F_HOLD)


@lru_cache(maxsize=1)
def filter_shift():
    """per-frame vertical page shift in CSS px (the active-filter row pushes the page down after "Venomous"), measured from the
    frames (phase correlation of a strip below the new row), accumulated; cached in frames/filter/shift.json"""
    f = P(FR, 'filter', 'shift.json')
    if os.path.exists(f): return json.load(open(f))
    d = P(FR, 'filter'); n = len([x for x in os.listdir(d) if x.endswith('.jpg')])
    def strip(i):   # CSS x 40..1000, y 140..560 at 1 px per CSS px, grey
        im = Image.open(P(d, '%05d.jpg' % i)).convert('L').resize((1024, 860), Image.BILINEAR)
        return np.asarray(im, float)[140:560, 40:1000]
    acc, out_, prev = 0.0, [0.0], strip(0)
    for i in range(1, n):
        cur = strip(i)
        a, b = prev - prev.mean(), cur - cur.mean()
        best, bs = 0, None
        for s in range(-4, 70):   # integer search, then exact enough (the page moves in whole CSS px)
            if s >= 0: e = np.mean((a[:a.shape[0] - s] - b[s:]) ** 2)
            else: e = np.mean((a[-s:] - b[:b.shape[0] + s]) ** 2)
            if bs is None or e < bs: bs, best = e, s
        e0 = np.mean((a - b) ** 2)
        if best != 0 and bs < 0.5 * e0: acc += best
        out_.append(acc); prev = cur
    json.dump(out_, open(f, 'w'))
    return out_


def vfilter(t):
    rt = filter_rt(t)
    i = int(clamp(round(rt * FPS), 0, len(filter_shift()) - 1))
    u = INOUT(clamp((t - R[14]) / (R[16] - R[14])))
    x, y, w = zoombox(FILT0, FILT1, u)
    return cam(footage('filter', rt), (x, y + filter_shift()[i], w))


SEEN_PAD = 100                                # CSS px of page background added on the left: the two result cards sit centred
SEEN0, SEEN1 = (-85, 264, 860), (-68, 266, 830)


def vseen(t):
    rt = t - (R[16] + BEAT) + 1.1
    u = INOUT(clamp((t - R[16]) / (R[18] - R[16])))
    x, y, w = zoombox(SEEN0, SEEN1, u)
    return cam(footage('seen', rt, SEEN_PAD * 3), (x + SEEN_PAD, y, w))


QUIZA, QUIZB = (190, 156, 900), (290, 531, 700)


def vquiz(t):
    click = R[19]
    rt = t - click + 1.1
    u = INOUT(clamp((t - (click - 1.15)) / 1.0))
    if u <= 0: box = zoombox(QUIZA, (196, 160, 888), INOUT(clamp((t - R[18]) / (click - 1.15 - R[18]))))
    elif u < 1: box = zoombox((196, 160, 888), QUIZB, u)
    else:                                          # keep a slow push on the answer so the end of the shot is never a frozen frame
        v = clamp((t - (click - 0.15)) / (R[20] - (click - 0.15)))
        box = zoombox(QUIZB, (299, 537, 682), v * v * (2 - v))
    return cam(footage('quiz', rt), box)


SIGHT0, SIGHT1 = (17, 154, 990), (17, 650, 990)   # the journal's heading + private note + numbers, then a tilt down to the cards


def vsight(t):
    u = INOUT(clamp((t - (R[20] + 1.3)) / 2.8))
    return cam(still('sight'), zoombox(SIGHT0, SIGHT1, u))


INST0, INST1 = (14, 65, 994), (20, 70, 982)
DIP = 0.3
FADE_END = 1.0                                   # picture fade at the very end (the music's own fade is 1.5 s)


def vinstall(t):
    return cam(still('install'), zoombox(INST0, INST1, INOUT(clamp((t - R[22]) / (HIT - R[22])))))


# ---------------- 4. end card ----------------
LOGO = None


def endcard(t):
    """the site's own logo animation (frames/logo: the opening's markup + CSS keyframes, zoom 1.4, 2x) on the opening's ground;
    never still: the ground and logo keep a slow push (the site's settle curve, then a linear drift)"""
    global LOGO
    if LOGO is None: LOGO = json.load(open(P(FR, 'logo', 'clip.json')))
    lt = t - HIT + 7 / FPS                    # logo frame 7 = the letters' first visible frame -> on the hit
    lay = img(P(FR, 'logo', '%05d.png' % int(clamp(np.floor(lt * FPS), 0, 71))), 'RGBA')
    e = t - HIT
    gz = 1.0 + 0.06 * e / (DUR - HIT)                                     # the ground: a slow linear push
    g = ground().resize((W, H), Image.BICUBIC, box=((W - W / gz) / 2, (H - H / gz) / 2, (W + W / gz) / 2, (H + H / gz) / 2))
    cl = LOGO['clip']
    s = 1.03 - 0.03 * SETTLE(clamp(e / 3.2)) + 0.03 * clamp(e / (DUR - HIT))    # settle in, then keep drifting forward
    cx, cy = W / 2, cl['y'] + cl['height'] / 2 - 92
    w, h = cl['width'] * s, cl['height'] * s
    g = place(g, lay, cx - w / 2, cy - h / 2, 0.5 * s)
    wd, ur, cr = card('words'), card('url'), card('credits')
    g = fadeup(g, 'words', t, HIT + 2 * BEAT, W / 2 - wd.size[0] / 4, 596 - 24)        # beat 3 of the final bar
    g = fadeup(g, 'url', t, HIT + 2 * BEAT + 0.3, W / 2 - ur.size[0] / 4, 662 - 24)
    g = fadeup(g, 'credits', t, HIT + 2 * BEAT + 0.6, W / 2 - cr.size[0] / 4, 980 - 24, rise=0)
    return g


# ---------------- timeline ----------------
def frame(t):
    if t < MOVE[0]: return wildlife(t)
    if t < R[10]: return species(t)
    if t < R[12]: return danger(t)
    if t < R[14]: return rangemap(t)
    if t < R[16]: return vfilter(t)
    if t < R[18]: return vseen(t)
    if t < R[20]: return vquiz(t)
    if t < R[22]: return vsight(t)
    if t < HIT - DIP: return vinstall(t)
    if t < HIT: return mix(vinstall(t), ground(), XF((t - (HIT - DIP)) / DIP))
    f = endcard(t)
    fo = clamp((DUR - t) / FADE_END)
    return f if fo >= 1 else Image.blend(DARK, f, np.sin(fo * np.pi / 2) ** 2)


EDITS = {'fade in starts (video start)': 0.0, 'dissolve Bamboo -> Emerald Tree Boa': R[2], 'dissolve -> Asian Vine Snake': R[4],
         'dissolve -> Eyelash Viper': R[6], 'match move, fastest moment': (MOVE[0] + MOVE[1]) / 2, 'cut: species page -> Danger to humans': R[10],
         'cut: -> range map': R[12], 'click: Show states & provinces': R[12] + BEAT, 'cut: -> checklist filters': R[14],
         'click: Venom & poison': R[14] + BEAT, 'click: Venomous': R[15] + BEAT, 'cut: -> Mark Seen': R[16], 'click: Mark Seen': R[16] + BEAT,
         'cut: -> Snake ID Challenge': R[18], 'click: right answer': R[19], 'cut: -> Sightings': R[20], 'cut: -> Install page': R[22],
         'logo letters start (final chord)': HIT, 'tagline in': HIT + 2 * BEAT}


def main():
    os.makedirs(out, exist_ok=True)
    json.dump(EDITS, open(P(work, 'audio', 'edits.json'), 'w'), indent=1)
    if STILLS:
        for s in STILLS: frame(s).save(P(out, 'still-%05.2f.jpg' % s), quality=88); print('still', s)
        return
    name = 'snakelist-film-v8'
    tmp = P(work, 'tmp-v8.mp4')
    n = int(round(DUR * FPS))
    # FROM=<seconds>: re-render only from that frame on and join it to the previous intermediate (for end-card fixes)
    f0 = int(round(float(os.environ.get('FROM', '0')) * FPS))
    if f0: whole, tmp = tmp, P(work, 'tmp-v8-tail.mp4')
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
                            '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p',
                            '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', tmp], stdin=subprocess.PIPE)
    POSTER_T = float(os.environ.get('POSTER', str(R[7])))
    for f in range(f0, n):
        t = f / FPS
        fr = frame(t)
        enc.stdin.write(fr.tobytes())
        if f == int(round(POSTER_T * FPS)): fr.save(P(out, name + '-poster.jpg'), quality=88)
        if f % 150 == 0: print(f, '/', n, flush=True)
    enc.stdin.close(); enc.wait()
    if f0:
        joined = P(work, 'tmp-v8-joined.mp4')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', whole, '-i', tmp, '-filter_complex', '[0:v]trim=end_frame=%d,setpts=PTS-STARTPTS[a];[1:v]setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1[v]' % f0,
                        '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '10', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', joined], check=True)
        os.replace(joined, whole); tmp = whole
    if NOMUX: return
    vb = os.environ.get('VB', '3900k')
    common = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-b:v', vb, '-maxrate', '7000k', '-bufsize', '9000k', '-pix_fmt', 'yuv420p',
              '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-g', '60']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp] + common + ['-pass', '1', '-passlogfile', P(work, 'pass-v8'), '-an', '-f', 'mp4', '/dev/null'], check=True)
    dst = P(out, name + '.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-i', P(work, 'audio', 'mix.wav')] + common + ['-pass', '2', '-passlogfile', P(work, 'pass-v8'),
                    '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', dst], check=True)
    print('wrote', dst, os.path.getsize(dst))


if __name__ == '__main__':
    main()
