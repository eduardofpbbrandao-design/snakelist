#!/usr/bin/env python3
"""Builds the SnakeList preview film from the captured frames, the title cards and the score (adapted from video/edit.py).

    python3 tools/video/edit.py WORKDIR [--only SCENE,SCENE] [--join]

WORKDIR (a scratchpad folder, never the repo) holds frames/<clip>/00000.jpg..., cards/*.png, audio/music.wav + sfx.wav.
Every scene of tools/video/timeline.json is rendered to WORKDIR/scenes/<id>.mp4 (exactly its length, 1920x1080, 30 fps) with a
slow, sub-pixel-smooth camera move (Ken Burns) done here in Python, its lower third faded in, then all scenes are joined
with cross-dissolves (ffmpeg xfade), lightly graded (eq + vignette), and mixed with the music (loudness from the timeline, -16 LUFS).
"""
import json, os, subprocess, sys, math
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
W, H, FPS = 1920, 1080, 30
TL_PATH = os.path.join(HERE, 'timeline.json')
if '--tl' in sys.argv: TL_PATH = os.path.abspath(sys.argv[sys.argv.index('--tl') + 1])
TL = json.load(open(TL_PATH))
WILD = json.load(open(os.path.join(HERE, 'wild.json')))
LUFS = TL.get('lufs', -16)


def ease(t):
    t = min(1, max(0, t)); return t * t * (3 - 2 * t)


def ease_io(t):
    t = min(1, max(0, t)); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2


def kb(img, z, cx, cy, out=(W, H)):
    """crop-zoom: show the source around (cx, cy) (fractions) at zoom z (1 = the whole frame width), sub-pixel smooth"""
    sw, sh = img.size
    ow, oh = out
    base = max(ow / sw, oh / sh)            # cover
    s = 1 / (base * z)                      # source px per output px
    vw, vh = ow * s, oh * s
    x0 = min(max(cx * sw - vw / 2, 0), sw - vw); y0 = min(max(cy * sh - vh / 2, 0), sh - vh)
    if s > 1.02:   # downscaling (v2: frames captured larger than the output) - filtered, no aliasing, still sub-pixel exact
        return img.resize(out, Image.LANCZOS, box=(x0, y0, x0 + vw, y0 + vh))
    return img.transform(out, Image.AFFINE, (s, 0, x0, 0, s, y0), resample=Image.BICUBIC)


def alpha_over(base, ov, a=1.0, dy=0):
    if a <= 0: return base
    o = ov
    if a < 1:
        o = ov.copy(); al = o.getchannel('A').point(lambda v: int(v * a)); o.putalpha(al)
    base.alpha_composite(o, (0, int(dy)))
    return base


class Enc:
    def __init__(self, path, size=(W, H)):
        self.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % size, '-r', str(FPS), '-i', '-',
                                   '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-threads', '2', path], stdin=subprocess.PIPE)
        self.n = 0

    def put(self, im):
        self.p.stdin.write(im.convert('RGB').tobytes()); self.n += 1

    def close(self):
        self.p.stdin.close(); self.p.wait()


def frames_of(work, src):
    d = os.path.join(work, 'frames', src)
    return [os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith('.jpg')]


def load_card(work, name):
    p = os.path.join(work, 'cards', name + '.png')
    return Image.open(p).convert('RGBA') if os.path.exists(p) else None


# ---------------------------------------------------------------- scene renderers
def render_wild(work, sc, out):
    n = int(round(sc['dur'] * FPS)); k = len(WILD); seg = n / k; xf = int(0.45 * FPS)
    photos = [Image.open(os.path.join(ROOT, 'species-photos/hero', w['id'] + '-1920.webp')).convert('RGB') for w in WILD]
    credits = [load_card(work, 'credit-%d' % i) for i in range(k)]
    lines = [(load_card(work, c), a, b) for c, a, b in sc.get('lines', [])]
    e = Enc(out)
    def shot(i, f):  # photo i at local frame f (may run past its segment for the dissolve)
        w = WILD[i]; u = f / (seg + xf)
        fx, fy = w['focal']
        z = 1.0 + 0.14 * ease_io(u)
        cx = 0.5 + (fx - 0.5) * (0.35 + 0.55 * u); cy = 0.5 + (fy - 0.5) * (0.35 + 0.55 * u)
        im = kb(photos[i], z, cx, cy).convert('RGBA')
        if credits[i]: alpha_over(im, credits[i], min(1, f / 12, max(0, (seg + xf - f) / 10)))
        return im
    for f in range(n):
        i = min(k - 1, int(f / seg)); lf = f - i * seg
        im = shot(i, lf)
        if i + 1 < k and lf > seg - xf:      # dissolve into the next photo
            nxt = shot(i + 1, lf - seg + xf)
            im = Image.blend(im, nxt, ease((lf - (seg - xf)) / xf))
        if i == 0 and f < 20: im = Image.blend(Image.new('RGBA', (W, H), (0, 0, 0, 255)), im, ease(f / 20))
        # the lines of text: [card, in, out] seconds
        t = f / FPS
        for card, tin, tout in lines:
            a = ease((t - tin) / 0.7) * (1 - ease((t - tout) / 0.6))
            if a > 0: alpha_over(im, card, a, dy=(1 - a) * 18)
        e.put(im)
    e.close()


def render_card(work, sc, out):
    n = int(round(sc['dur'] * FPS)); card = load_card(work, sc['id'])
    e = Enc(out)
    bg = card
    for f in range(n):
        u = f / n
        im = kb(bg, 1.0 + 0.035 * u, 0.5, 0.5)
        e.put(im)
    e.close()


def render_layers(work, sc, out):
    """v2 typography: a background card with a slow push, and PNG layers that fade / rise / un-blur in (and out)"""
    n = int(round(sc['dur'] * FPS)); bg = load_card(work, sc.get('bg', 'bg')).convert('RGB')
    layers = [(L, load_card(work, L['card'])) for L in sc.get('layers', [])]
    push = sc.get('push', 0.03)
    e = Enc(out)
    for f in range(n):
        t = f / FPS; u = f / max(1, n - 1)
        im = kb(bg, 1.0 + push * ease_io(u), 0.5, 0.5).convert('RGBA')
        for L, card in layers:
            a = ease((t - L['t']) / L.get('d', 0.8))
            if 'out' in L: a *= 1 - ease((t - L['out']) / L.get('d_out', 0.5))
            if a <= 0: continue
            c = card
            z0, z1 = L.get('z', [1.0, 1.0]); z = z0 + (z1 - z0) * ease_io(min(1, (t - L['t']) / (L.get('d', 0.8) * 2.2)))
            if abs(z - 1) > 1e-4: c = kb(c, z, 0.5, 0.5)
            if L.get('blur') and a < 1: c = c.filter(ImageFilter.GaussianBlur(L['blur'] * (1 - a) ** 1.5))
            alpha_over(im, c, a, dy=(1 - a) * L.get('dy', 0))
        e.put(im)
    e.close()


def render_clip(work, sc, out):
    """sc['parts']: [{src, start (s), dur (s), zoom [z0, z1], focus [[x0, y0], [x1, y1]]}], dissolved into each other"""
    n = int(round(sc['dur'] * FPS))
    parts = sc.get('parts') or [{'src': sc['src']}]
    xf = int(0.4 * FPS)
    lt = load_card(work, 'lt-' + sc['id'])
    # lay the parts out on the scene's frame line
    lay, at = [], 0
    for j, pt in enumerate(parts):
        fr = frames_of(work, pt['src'])
        st = int(round(pt.get('start', 0) * FPS))
        d = int(round(pt['dur'] * FPS)) if 'dur' in pt else n - at
        if st + d > len(fr): print('  ! %s: wants %d frames from %d, has %d (last frame held)' % (pt['src'], d, st, len(fr)))
        lay.append((at, d, fr, st, pt))
        at += d - (xf if j < len(parts) - 1 else 0)
    def part_frame(j, f):
        a, d, fr, st, pt = lay[j]
        lf = f - a; u = lf / max(1, d - 1)
        z0, z1 = pt.get('zoom', [1.02, 1.07])
        (fx0, fy0), (fx1, fy1) = pt.get('focus', [[0.5, 0.5], [0.5, 0.5]])
        im = Image.open(fr[min(len(fr) - 1, st + lf)]).convert('RGB')
        # the page's right-edge gutter (a few px) is always cropped by the minimum zoom 1.02
        uu = ease_io(u)
        return kb(im, z0 + (z1 - z0) * uu, fx0 + (fx1 - fx0) * uu, fy0 + (fy1 - fy0) * uu).convert('RGBA')
    e = Enc(out)
    for f in range(n):
        js = [j for j, (a, d, *_r) in enumerate(lay) if a <= f < a + d]
        j = js[-1] if js else len(lay) - 1
        im = part_frame(j, f)
        if len(js) > 1: im = Image.blend(part_frame(js[0], f), im, ease((f - lay[j][0]) / xf))
        if lt:
            t = f / FPS; a = ease((t - 0.35) / 0.45) * (1 - ease((t - sc.get('lt_out', sc['dur'] - 0.75)) / 0.4))   # lt_out: leave earlier
            if a > 0: alpha_over(im, lt, a, dy=(1 - a) * 26)
        e.put(im)
    e.close()


def render(work, only=None):
    os.makedirs(os.path.join(work, 'scenes'), exist_ok=True)
    for sc in TL['scenes']:
        if only and sc['id'] not in only: continue
        out = os.path.join(work, 'scenes', sc['id'] + '.mp4')
        print('scene', sc['id'], sc['dur'], 's', flush=True)
        {'photos': render_wild, 'card': render_card, 'clip': render_clip, 'layers': render_layers}[sc['kind']](work, sc, out)


def join(work, out_path):
    sc = TL['scenes']; xf = TL['xfade']
    inputs, fl = [], []
    for s in sc: inputs += ['-i', os.path.join(work, 'scenes', s['id'] + '.mp4')]
    prev, off = '[0:v]', 0.0
    for i in range(1, len(sc)):
        off += sc[i - 1]['dur'] - xf
        trans = sc[i].get('trans', 'fade')
        lab = '[v%d]' % i
        fl.append('%s[%d:v]xfade=transition=%s:duration=%.3f:offset=%.3f%s' % (prev, i, trans, xf, off, lab))
        prev = lab
    total = off + sc[-1]['dur']
    # grade: a touch of contrast and saturation, soft vignette; fade in/out
    fl.append('%seq=contrast=1.035:saturation=1.06:gamma=0.99,colorbalance=rs=-0.015:bs=0.02:rh=0.015:bh=-0.01,vignette=angle=0.35:mode=forward,fade=t=in:st=0:d=0.4,fade=t=out:st=%.3f:d=0.9,format=yuv420p[vout]' % (prev, total - 0.9))
    audio = os.path.join(work, 'audio', 'mix.wav')
    cmd = ['ffmpeg', '-v', 'error', '-y'] + inputs + ['-i', audio, '-filter_complex', ';'.join(fl), '-map', '[vout]', '-map', '%d:a' % len(sc),
           '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high', '-r', str(FPS), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
           '-movflags', '+faststart', '-threads', '2', '-t', '%.3f' % total, out_path]
    subprocess.run(cmd, check=True)
    return total


def mix_audio(work):
    a = os.path.join(work, 'audio')
    # music + sound effects, then two-pass loudness normalisation to LUFS (true peak -1.5 dB)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(a, 'music.wav'), '-i', os.path.join(a, 'sfx.wav'), '-filter_complex',
                    '[0]volume=1.0[m];[1]volume=0.55[s];[m][s]amix=inputs=2:normalize=0,alimiter=limit=0.95[o]', '-map', '[o]', os.path.join(a, 'premix.wav')], check=True)
    r = subprocess.run(['ffmpeg', '-v', 'info', '-i', os.path.join(a, 'premix.wav'), '-af', 'loudnorm=I=%d:TP=-1.5:LRA=11:print_format=json' % LUFS, '-f', 'null', '-'], capture_output=True, text=True)
    js = r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1]; m = json.loads(js)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(a, 'premix.wav'), '-af',
                    'loudnorm=I=' + str(LUFS) + ':TP=-1.5:LRA=11:measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s:linear=true,aresample=48000' %
                    (m['input_i'], m['input_tp'], m['input_lra'], m['input_thresh'], m['target_offset']), os.path.join(a, 'mix.wav')], check=True)


if __name__ == '__main__':
    work = sys.argv[1]
    only = None
    if '--only' in sys.argv: only = sys.argv[sys.argv.index('--only') + 1].split(',')
    if only or '--join' not in sys.argv: render(work, only)   # --join alone = just mix and join
    if not only or '--join' in sys.argv:
        mix_audio(work)
        t = join(work, os.path.join(work, TL['out']))
        print('video: %.2f s' % t)
