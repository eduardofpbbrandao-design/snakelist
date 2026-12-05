#!/usr/bin/env python3
"""The vertical social cut (1080 x 1920, ~25 s):  python3 video/short.py WORKDIR [--tl video/timeline-short-v2.json]
v2: windows can be 'wide' (16:9, for screens whose buttons span the width, e.g. the 3D viewer) or 'square'; music2.py.

Full-bleed snake photos, then the real app footage in a rounded square window over a blurred copy of itself, a title
above and the SnakeList logo below, ending on a vertical end card. Music: music.py with timeline-short.json."""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import edit
from edit import kb, ease, ease_io, alpha_over, frames_of, load_card, Enc, FPS, ROOT, WILD

VW, VH = 1080, 1920
HERE = os.path.dirname(os.path.abspath(__file__))
TS_PATH = os.path.join(HERE, 'timeline-short.json')
if '--tl' in sys.argv: TS_PATH = os.path.abspath(sys.argv[sys.argv.index('--tl') + 1])
TS = json.load(open(TS_PATH))
V2 = 'v2' in os.path.basename(TS_PATH)


def rounded_mask(w, h, r):
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=255); return m


def seg_photos(work, sc, enc):
    n = int(round(sc['dur'] * FPS)); ids = sc['photos']; k = len(ids); seg = n / k; xf = int(0.4 * FPS)
    W_ = {w['id']: (i, w) for i, w in enumerate(WILD)}
    ph = [Image.open(os.path.join(ROOT, 'species-photos/hero', i + '-1920.webp')).convert('RGB') for i in ids]
    txt = load_card(work, 'v-wild')
    def shot(j, f):
        i, w = W_[ids[j]]; u = f / (seg + xf)
        im = kb(ph[j], 1.0 + 0.10 * ease_io(u), w['focal'][0], w['focal'][1], out=(VW, VH)).convert('RGBA')
        cr = load_card(work, 'v-credit-%d' % i)
        if cr: alpha_over(im, cr, min(1, f / 10))
        return im
    for f in range(n):
        j = min(k - 1, int(f / seg)); lf = f - j * seg
        im = shot(j, lf)
        if j + 1 < k and lf > seg - xf: im = Image.blend(im, shot(j + 1, lf - seg + xf), ease((lf - (seg - xf)) / xf))
        t = f / FPS; a = ease((t - 0.4) / 0.5) * (1 - ease((t - (sc['dur'] - 0.6)) / 0.4))
        if a > 0: alpha_over(im, txt, a, dy=(1 - a) * 20)
        enc.put(im)


def seg_framed(work, sc, enc):
    n = int(round(sc['dur'] * FPS)); fr = frames_of(work, sc['src']); st = int(round(sc.get('start', 0) * FPS))
    top, bot = load_card(work, 'v-' + sc['id']), load_card(work, 'v-bottom')
    SW, SH = (1000, 1000) if sc.get('aspect', 'square') == 'square' else (1000, 563)
    mask = rounded_mask(SW, SH, 40)
    Y = 460 if SH == 1000 else 640        # a wide window sits lower, centred between the title and the logo
    z0, z1 = sc.get('zoom', [1.0, 1.06]); fx, fy = sc.get('focus', [0.5, 0.5])
    for f in range(n):
        u = f / max(1, n - 1)
        src = Image.open(fr[min(len(fr) - 1, st + f)]).convert('RGB')
        bg = kb(src, 1.0, fx, fy, out=(270, 480)).filter(ImageFilter.GaussianBlur(9)).resize((VW, VH), Image.BILINEAR)
        bg = Image.blend(bg, Image.new('RGB', (VW, VH), (6, 22, 14)), 0.55).convert('RGBA')
        win = kb(src, z0 + (z1 - z0) * ease_io(u), fx, fy, out=(SW, SH))
        sh = Image.new('RGBA', (VW, VH), (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((40, Y + 18, 40 + SW, Y + SH + 18), 40, fill=(0, 0, 0, 120))
        bg.alpha_composite(sh.filter(ImageFilter.GaussianBlur(16)))
        bg.paste(win, (40, Y), mask)
        a = ease(f / 10)
        if top: alpha_over(bg, top, a, dy=(1 - a) * 16)
        if bot: alpha_over(bg, bot, 1.0)
        enc.put(bg)


def seg_card(work, sc, enc):
    n = int(round(sc['dur'] * FPS)); card = load_card(work, 'v-end')
    for f in range(n): enc.put(kb(card, 1.0 + 0.03 * f / n, 0.5, 0.5, out=(VW, VH)))


def main(work):
    os.makedirs(os.path.join(work, 'short'), exist_ok=True)
    paths = []
    for sc in TS['scenes']:
        out = os.path.join(work, 'short', sc['id'] + '.mp4'); paths.append(out)
        print('short scene', sc['id'], flush=True)
        e = Enc(out, size=(VW, VH))
        {'photos': seg_photos, 'framed': seg_framed, 'card': seg_card}[sc['kind']](work, sc, e)
        e.close()
    xf = TS['xfade']; fl = []; prev = '[0:v]'; off = 0.0; inputs = []
    for p in paths: inputs += ['-i', p]
    for i in range(1, len(paths)):
        off += TS['scenes'][i - 1]['dur'] - xf
        fl.append('%s[%d:v]xfade=transition=fade:duration=%.3f:offset=%.3f[v%d]' % (prev, i, xf, off, i)); prev = '[v%d]' % i
    total = off + TS['scenes'][-1]['dur']
    fl.append('%seq=contrast=1.035:saturation=1.06,fade=t=in:st=0:d=0.3,fade=t=out:st=%.3f:d=0.7,format=yuv420p[vout]' % (prev, total - 0.7))
    a = os.path.join(work, 'audio-short')
    subprocess.run([sys.executable, os.path.join(HERE, 'music2.py' if V2 else 'music.py'), a, TS_PATH], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(a, 'music.wav'), '-i', os.path.join(a, 'sfx.wav'), '-filter_complex',
                    '[1]volume=0.55[s];[0][s]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]', '-map', '[o]', os.path.join(a, 'mix.wav')], check=True)
    out = os.path.join(work, TS.get('out', 'snakelist-short-v1.mp4'))
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-i', os.path.join(a, 'mix.wav'), '-filter_complex', ';'.join(fl), '-map', '[vout]', '-map', '%d:a' % len(paths),
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-r', str(FPS), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
                    '-movflags', '+faststart', '-threads', '2', '-t', '%.3f' % total, out], check=True)
    print('short: %.2f s -> %s' % (total, out))


if __name__ == '__main__':
    main(sys.argv[1])
