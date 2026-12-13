#!/usr/bin/env python3
"""SnakeList combined preview v7 (Eduardo's pick: B's real product footage + A's cinematic wildlife opening), ~17.4 s.

    python3 tools/video/edit7.py W OUT [--still T ...] [--nomux]
W = work dir: frames/{page,map,seen,logo} (tools/video/capture/film7.js), cards/ (tools/video/cards7.js),
    audio/mix.wav + audio/beats.json (tools/video/music7.py). EV = the Eyelash Viper original (env EV, see docs).
Every cut sits on the music's measured grid (audio/beats.json, video seconds):
  0.00  fade in from the opening's darkest ground; Common Bamboo Viper, slow push-in (sub-pixel), lower third
  2.90  bar 1: dissolve (0.7 s, the site's crossfade curve) to the Eyelash Viper, slow push-in, lower third
  5.63  bar 2 = the music's join into the build: the photo shrinks into the SAME photo on its species page (match move), the page
        appears around it; then a slow 3 % push (every word stays whole). No label: the page speaks for itself.
  8.36  bar 117->: hard cut: the range map; Show states & provinces clicked ON beat 2; camera eases in on the provinces.
 11.08  hard cut: the checklist; Mark Seen clicked ON beat 2 (count 12 -> 13); label "Species checklist".
 13.81  the final chord: the UI dips into the opening's ground in 0.25 s before it, and the site's own logo animation (LARGE,
        54 % of the frame width) starts on the hit; then "Explore • Identify • Discover" and snakelist.com.
No grade, no vignette; BT.709 matrix + tags (as v6, measured ΔE00 < 1 vs the site).
"""
import json, os, subprocess, sys
from functools import lru_cache
import numpy as np
from PIL import Image, ImageFilter

FPS, W, H = 30, 1920, 1080
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
work, out = sys.argv[1], sys.argv[2]
args = sys.argv[3:]
STILLS = [float(a) for a in args if a.replace('.', '', 1).isdigit()]
NOMUX = '--nomux' in args
BEATS = json.load(open(os.path.join(work, 'audio', 'beats.json')))
DUR = BEATS['dur']
BAR = BEATS['bars_video']                 # [0.175, 2.902, 5.63, 8.357, 11.084, 13.811, 16.539]
BEAT = BEATS['bar_s'] / 4
HIT = BEATS['final_hit_video']
EV = os.environ.get('EV', '/tmp/claude-0/s/567477170536/scratchpad/video/v7/dl/ev-original.jpg')
P = os.path.join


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


@lru_cache(maxsize=48)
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
    X0, Y0 = int(np.ceil(x)), int(np.ceil(y)); X1, Y1 = int(np.floor(x + w)), int(np.floor(y + h))   # inside the transparent pad
    k = layer.size[0] / w
    box = ((X0 - x) * k, (Y0 - y) * k, (X1 - x) * k, (Y1 - y) * k)
    lay = layer.resize((X1 - X0, Y1 - Y0), Image.BICUBIC, box=box)
    return over(base, lay, (X0, Y0), a)


def kb(im, z, cx, cy):
    """Ken Burns: the image cover-fitted to the frame, zoomed by z about the point (cx, cy) (fractions), float box = sub-pixel"""
    iw, ih = im.size
    k = max(W / iw, H / ih) * z
    bw, bh = W / k, H / k
    x0 = clamp(cx * iw - bw / 2, 0, iw - bw); y0 = clamp(cy * ih - bh / 2, 0, ih - bh)
    return im.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + bw, y0 + bh), reducing_gap=2.0), (x0, y0, bw, bh)


def cam(im, box, dsf=3):
    """a virtual camera on a browser capture: box = (x, y, w) in CSS px (16:9), frames captured at dsf device px per CSS px"""
    x, y, w = box; h = w * 9 / 16
    return im.resize((W, H), Image.BICUBIC, box=(x * dsf, y * dsf, (x + w) * dsf, (y + h) * dsf), reducing_gap=2.0)


def lerpbox(a, b, u): return tuple(lerp(p, q, u) for p, q in zip(a, b))


def zoombox(a, b, u):
    """camera box interpolation with the zoom in log space and the centre linear: constant perceived speed"""
    ca = (a[0] + a[2] / 2, a[1] + a[2] * 9 / 32); cb = (b[0] + b[2] / 2, b[1] + b[2] * 9 / 32)
    w = a[2] * (b[2] / a[2]) ** u; c = (lerp(ca[0], cb[0], u), lerp(ca[1], cb[1], u))
    return (c[0] - w / 2, c[1] - w * 9 / 32, w)


def rrect_mask(x, y, w, h, r, X0, Y0, X1, Y1):
    """anti-aliased rounded rectangle (float geometry) on the integer region X0..X1, Y0..Y1"""
    xs = np.arange(X0, X1) + 0.5; ys = np.arange(Y0, Y1) + 0.5
    qx = np.abs(xs[None, :] - (x + w / 2)) - (w / 2 - r); qy = np.abs(ys[:, None] - (y + h / 2)) - (h / 2 - r)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    return Image.fromarray((np.clip(0.5 - d, 0, 1) * 255).astype(np.uint8), 'L')


def card(name): return img(P(work, 'cards', name + '.png'), 'RGBA')


@lru_cache(maxsize=1)
def scrim(): return card('scrim').resize((W, H), Image.LANCZOS)


def fadeup(base, name, t, t0, x, y, scale=0.5, d=0.42, rise=12, out_at=None, out_d=0.35):
    """a type layer coming in like the opening's letters (fade-up: 0.42 s ease, a small rise); cards are 2x, so scale 0.5 = 1:1"""
    if t < t0: return base
    u = EASE((t - t0) / d); a = u
    if out_at is not None and t > out_at: a *= 1 - EASE((t - out_at) / out_d)
    return place(base, card(name), x, y + rise * (1 - u), scale, a)


GROUND = None


def ground():
    global GROUND
    if GROUND is None: GROUND = img(P(work, 'cards', 'ground.png')).resize((W, H), Image.LANCZOS)
    return GROUND


DARK = Image.new('RGB', (W, H), (6, 20, 11))     # the opening ground's darkest colour (#06140b)

# ---------------- shots ----------------
B1, B2, B3, B4, B5 = BAR[1], BAR[2], BAR[3], BAR[4], BAR[5]
XF1 = (B1 - 0.35, B1 + 0.35)                 # photo -> photo dissolve, centred on bar 1
MOVE = (B2 - 0.5, B2 + 0.55)                 # the match move: its fastest moment on the join downbeat (the music's lift)
PAGE0 = (80, -37, 1120)                      # species page framing at the end of the move (CSS px): photo + card + summary,
                                             # bottom edge just above the Key facts box (the blank page top is extended, see uipage)
PAGE1 = (90, -27, 1100)                      # ... a slow 3 % push by the cut: every word stays whole (a tighter push on the name card
                                             # cut the breadcrumb, the summary or the photo credit at the frame edge - tried and dropped)
PADT = 60                                    # CSS px of blank page background added above the page still (its header is hidden)
PH = json.load(open(P(work, 'frames', 'page', 'geo.json')))['.sp-photo img']   # x, y, w, h (CSS px)
EVKB = ((1.0, 0.50, 0.30), (1.075, 0.62, 0.30))   # z, cx, cy at the shot's start and at the start of the move


def bamboo(t):
    u = t / (XF1[1])
    f, _ = kb(img(P(ROOT, 'species-photos/hero/craspedocephalus-gramineus-1920.webp')), 1.0 + 0.085 * u, lerp(0.5, 0.55, u), lerp(0.30, 0.30, u))
    f = over(f, scrim(), a=clamp((t - 0.5) / 0.6) * (1 - clamp((t - XF1[0] + 0.3) / 0.4)))
    f = fadeup(f, 'lt-bamboo', t, 0.7, 84, 760, out_at=XF1[0] - 0.3)
    return mix(DARK, f, XF(t / 0.9))


def ev_state(t):
    """the Eyelash Viper's Ken Burns state at video time t (shot 2 runs XF1[0] .. MOVE[0], then the move takes over)"""
    u = clamp((t - XF1[0]) / (MOVE[0] - XF1[0]))
    a, b = EVKB
    return lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)


def eyelash(t):
    z, cx, cy = ev_state(t)
    f, _ = kb(img(EV), z, cx, cy)
    f = over(f, scrim(), a=clamp((t - XF1[1]) / 0.6) * (1 - clamp((t - MOVE[0] + 0.35) / 0.4)))
    return fadeup(f, 'lt-eyelash', t, XF1[1] + 0.2, 84, 760, out_at=MOVE[0] - 0.35)


def page_box(t):
    u = INOUT(clamp((t - MOVE[1]) / (B3 - MOVE[1])))
    return zoombox(PAGE0, PAGE1, u * 0.999999)


def photo_rect(box):
    """where the species page's photo is in the output frame for a camera box"""
    s = W / box[2]
    return ((PH[0] - box[0]) * s, (PH[1] - box[1]) * s, PH[2] * s, PH[3] * s, 18 * s)


def draw_photo(base, rect_img, win, r, shadow=0.0):
    """the EV original drawn so that the whole image fills rect_img (x, y, w, h, output px), clipped to win with radius r"""
    ev = img(EV); iw, ih = ev.size
    x, y, w, h = rect_img; wx, wy, ww, wh = win
    X0, Y0 = max(int(np.floor(wx)), int(np.ceil(x - 1e-6)), 0), max(int(np.floor(wy)), int(np.ceil(y - 1e-6)), 0)
    X1, Y1 = min(int(np.ceil(wx + ww)), int(np.floor(x + w + 1e-6)), W), min(int(np.ceil(wy + wh)), int(np.floor(y + h + 1e-6)), H)
    sx, sy = iw / w, ih / h
    box = (max((X0 - x) * sx, 0), max((Y0 - y) * sy, 0), min((X1 - x) * sx, iw), min((Y1 - y) * sy, ih))
    tile = ev.resize((X1 - X0, Y1 - Y0), Image.BICUBIC, box=box, reducing_gap=2.0)
    m = rrect_mask(wx, wy, ww, wh, r, X0, Y0, X1, Y1)
    if shadow > 0:   # the site's card shadow (0 18px 40px rgba(6,20,11,.35)), drawn at a quarter size
        q = 4; sh = Image.new('L', (W // q, H // q), 0)
        sm = rrect_mask(wx / q, (wy + 18) / q, ww / q, wh / q, r / q, 0, 0, W // q, H // q)
        sh.paste(sm, (0, 0)); sh = sh.filter(ImageFilter.GaussianBlur(40 / q / 2)).resize((W, H), Image.BILINEAR)
        dark = Image.new('RGB', (W, H), (6, 20, 11))
        base = Image.composite(dark, base, sh.point(lambda v: int(v * 0.35 * shadow)))
    base = base.copy(); base.paste(tile, (X0, Y0), m)
    return base


@lru_cache(maxsize=1)
def uipage():
    ui = img(P(work, 'frames', 'page', 'ui.png'))
    top = ui.crop((0, 0, ui.size[0], 30)).resize((ui.size[0], PADT * 3), Image.BILINEAR)   # the page's blank top, extended
    out = Image.new('RGB', (ui.size[0], ui.size[1] + PADT * 3)); out.paste(top, (0, 0)); out.paste(ui, (0, PADT * 3))
    return out


def species(t):
    box = page_box(t)
    f = cam(uipage(), (box[0], box[1] + PADT, box[2]))
    if t < MOVE[1] + 0.3:
        R1 = photo_rect(box)
        if t < MOVE[1]:
            u = INOUT((t - MOVE[0]) / (MOVE[1] - MOVE[0]))
            z, cx, cy = ev_state(MOVE[0])
            _, (x0, y0, bw, bh) = kb(img(EV), z, cx, cy)
            iw, ih = img(EV).size
            k = W / bw                                     # output px per image px at the start
            img0 = (-x0 * k, -y0 * k, iw * k, ih * k)       # the whole image's rect at the start
            img1 = R1[:4]
            # image rect: centre linear, size in log space
            c0 = (img0[0] + img0[2] / 2, img0[1] + img0[3] / 2); c1 = (img1[0] + img1[2] / 2, img1[1] + img1[3] / 2)
            ws = img0[2] * (img1[2] / img0[2]) ** u; hs = ws * ih / iw
            c = (lerp(c0[0], c1[0], u), lerp(c0[1], c1[1], u))
            rimg = (c[0] - ws / 2, c[1] - hs / 2, ws, hs)
            # window as fractions of the image: from the visible crop to the whole image
            fr0 = (x0 / iw, y0 / ih, (x0 + bw) / iw, (y0 + bh) / ih); fr = [lerp(a, b, u) for a, b in zip(fr0, (0, 0, 1, 1))]
            win = (rimg[0] + fr[0] * ws, rimg[1] + fr[1] * hs, (fr[2] - fr[0]) * ws, (fr[3] - fr[1]) * hs)
            f = mix(DARK, f, 0.35 + 0.65 * u)            # the page comes up from the opening's dark as it is revealed
            f = draw_photo(f, rimg, win, R1[4] * u, shadow=u)
        else:                                             # hand-over: the drawn photo dissolves into the page's own photo
            a = 1 - XF((t - MOVE[1]) / 0.3)
            g = draw_photo(f, R1[:4], R1[:4], R1[4])
            f = mix(f, g, a)
    return f


def footage(scene, rt):
    d = P(work, 'frames', scene); n = len([x for x in os.listdir(d) if x.endswith('.jpg')])
    i = int(clamp(round(rt * FPS), 0, n - 1))
    return img(P(d, '%05d.jpg' % i))


MAP0, MAP1 = (316, 28, 843), (470, 92, 610)   # MAP0: the title, the map and the legend row with the button, whole;
                                               # the bottom edge sits in the gap above the next line (before and after the click)
SEEN0, SEEN1 = (0, 0, 1280), (6, 3, 1258)


def rangemap(t):
    click = B3 + BEAT                          # beat 2
    rt = t - click + 1.1
    u = INOUT(clamp((t - (click + 0.25)) / (B4 - click - 0.25)))
    f = cam(footage('map', rt), zoombox(MAP0, MAP1, u))
    c = card('chip-map'); cw, chh = c.size[0] / 2, c.size[1] / 2
    return fadeup(f, 'chip-map', t, B3 + 0.25, W - 56 - cw + 24, 56 - 24, out_at=click + 0.55)


def seen(t):
    click = B4 + BEAT
    rt = t - click + 1.1
    u = EASE(clamp((t - B4) / (HIT - B4)))
    f = cam(footage('seen', rt), zoombox(SEEN0, SEEN1, u))
    c = card('chip-seen'); cw, chh = c.size[0] / 2, c.size[1] / 2
    return fadeup(f, 'chip-seen', t, B4 + 0.3, W - 56 - cw + 24, H - 64 - chh + 24)


LOGO = None


def endcard(t):
    """the site's own logo animation (frames/logo: the opening's markup + CSS keyframes, zoom 1.4, 2x) on the opening's ground"""
    global LOGO
    if LOGO is None: LOGO = json.load(open(P(work, 'frames', 'logo', 'clip.json')))
    d = P(work, 'frames', 'logo')
    lt = t - HIT + 7 / FPS                    # logo frame 7 = the letters' first visible frame -> on the hit
    i = int(clamp(np.floor(lt * FPS), 0, 71))
    lay = img(P(d, '%05d.png' % i), 'RGBA')
    g = ground().copy()
    cl = LOGO['clip']
    s = 1.03 - 0.03 * SETTLE(clamp((t - HIT) / 3.2))  # the site's photo-settle motion, very small, on the whole logo
    cx, cy = cl['x'] + cl['width'] / 2, cl['y'] + cl['height'] / 2 - 78
    w, h = cl['width'] * s, cl['height'] * s
    g = place(g, lay, cx - w / 2, cy - h / 2, 0.5 * s)
    wd, ur = card('words'), card('url')
    g = fadeup(g, 'words', t, HIT + 2 * BEAT, W / 2 - wd.size[0] / 4, 606 - 24)       # on beat 3 of the final bar
    g = fadeup(g, 'url', t, HIT + 2 * BEAT + 0.3, W / 2 - ur.size[0] / 4, 672 - 24)
    return g


def frame(t):
    if t < XF1[0]: return bamboo(t)
    if t < XF1[1]: return mix(bamboo(t), eyelash(t), XF((t - XF1[0]) / (XF1[1] - XF1[0])))
    if t < MOVE[0]: return eyelash(t)
    if t < B3: return species(t)
    if t < B4: return rangemap(t)
    D0 = HIT - 0.25
    if t < D0: return seen(t)
    if t < HIT: return mix(seen(t), ground(), XF((t - D0) / 0.25))
    return endcard(t)


def main():
    os.makedirs(out, exist_ok=True)
    EDITS = {'fade in starts (video start)': 0.0, 'dissolve Bamboo -> Eyelash, midpoint': B1, 'match move starts': MOVE[0],
             'match move, fastest moment (join downbeat)': (MOVE[0] + MOVE[1]) / 2, 'cut: species page -> map': B3, 'click: Show states & provinces': B3 + BEAT,
             'cut: map -> checklist': B4, 'click: Mark Seen': B4 + BEAT, 'dip ends / logo letters start (final chord)': HIT, 'tagline in': HIT + 2 * BEAT}
    json.dump(EDITS, open(P(work, 'audio', 'edits.json'), 'w'), indent=1)   # for tools/video/measure7.py
    if STILLS:
        for s in STILLS: frame(s).save(P(out, 'still-%05.2f.jpg' % s), quality=90); print('still', s)
        return

    name = 'snakelist-preview-v7'
    tmp = P(work, 'tmp-v7.mp4')
    n = int(round(DUR * FPS))
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
                            '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', '10', '-pix_fmt', 'yuv420p',
                            '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', tmp], stdin=subprocess.PIPE)
    POSTER_T = float(os.environ.get('POSTER', '4.6'))
    for f in range(n):
        t = f / FPS
        fr = frame(t)
        enc.stdin.write(fr.tobytes())
        if f == int(round(POSTER_T * FPS)): fr.save(P(out, name + '-poster.jpg'), quality=88)
        if f % 60 == 0: print(f, '/', n, flush=True)
    enc.stdin.close(); enc.wait()
    if NOMUX: return
    vb = os.environ.get('VB', '5200k')
    common = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-b:v', vb, '-maxrate', '8000k', '-bufsize', '10000k', '-pix_fmt', 'yuv420p',
              '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-g', '60']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp] + common + ['-pass', '1', '-passlogfile', P(work, 'pass-v7'), '-an', '-f', 'mp4', '/dev/null'], check=True)
    dst = P(out, name + '.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-i', P(work, 'audio', 'mix.wav')] + common + ['-pass', '2', '-passlogfile', P(work, 'pass-v7'),
                    '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', dst], check=True)
    print('wrote', dst, os.path.getsize(dst))


if __name__ == '__main__':
    main()
