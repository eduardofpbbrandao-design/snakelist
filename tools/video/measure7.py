#!/usr/bin/env python3
"""Checks for the v7 preview, by measurement:
  1. motion smoothness: sub-pixel phase correlation between consecutive decoded frames inside each moving shot; a smooth camera
     gives a steady per-frame shift, jitter shows up as large frame-to-frame changes of that shift (reported in px at 1080p)
  2. cut / beat alignment: every edit point in edit7.py against the music's measured beat grid (audio/beats.json)
  3. logo size: the end card's logo bounding box (non-ground pixels) as a share of the frame width
  4. loudness: ebur128 integrated / true peak / LRA of the final file
    python3 tools/video/measure7.py FILM.mp4 BEATS.json OUT.json"""
import json, re, subprocess, sys
import numpy as np

film, beatsf, outp = sys.argv[1], sys.argv[2], sys.argv[3]
B = json.load(open(beatsf))
W2, H2 = 960, 540


def frames(t0, t1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t0), '-i', film, '-t', str(t1 - t0), '-vf', 'scale=%d:%d,format=gray' % (W2, H2), '-f', 'rawvideo', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H2, W2).astype(np.float64)


def shift(a, b):
    win = np.outer(np.hanning(a.shape[0]), np.hanning(a.shape[1]))
    F = np.fft.fft2(a * win) * np.conj(np.fft.fft2(b * win)); F /= np.abs(F) + 1e-9
    r = np.fft.ifft2(F).real; y, x = np.unravel_index(np.argmax(r), r.shape)
    def sub(c, m, n):   # parabolic sub-pixel peak
        l, rr = r[(m - 1) % r.shape[0], n] if c == 'y' else r[m, (n - 1) % r.shape[1]], r[(m + 1) % r.shape[0], n] if c == 'y' else r[m, (n + 1) % r.shape[1]]
        d = (l - rr) / (2 * (l - 2 * r[m, n] + rr) + 1e-12); return d
    dy, dx = y + sub('y', y, x), x + sub('x', y, x)
    if dy > a.shape[0] / 2: dy -= a.shape[0]
    if dx > a.shape[1] / 2: dx -= a.shape[1]
    return dx * 2, dy * 2   # to 1080p pixels


res = {}
SHOTS = {'bamboo push-in': (1.0, 2.4, (0.15, 0.55, 0.35, 0.75)), 'eyelash push-in': (3.4, 5.0, (0.4, 0.15, 0.8, 0.55)),
         'species page drift': (6.6, 8.3, (0.3, 0.2, 0.7, 0.6)), 'map zoom': (9.4, 11.0, (0.4, 0.2, 0.8, 0.6)), 'checklist push': (12.6, 13.5, (0.05, 0.05, 0.45, 0.4))}
for name, (t0, t1, (x0, y0, x1, y1)) in SHOTS.items():
    fr = frames(t0, t1)
    c = fr[:, int(y0 * H2):int(y1 * H2), int(x0 * W2):int(x1 * W2)]
    s = np.array([shift(c[i + 1], c[i]) for i in range(len(c) - 1)])
    d2 = np.abs(np.diff(s, axis=0))
    res[name] = {'mean_shift_px_per_frame': [round(float(v), 3) for v in s.mean(0)], 'max_change_px': round(float(d2.max()), 3), 'median_change_px': round(float(np.median(d2)), 3)}
    print('%-20s shift/frame %s px, frame-to-frame change: median %.3f, max %.3f px' % (name, res[name]['mean_shift_px_per_frame'], res[name]['median_change_px'], res[name]['max_change_px']))
# cuts vs beats
beats = np.array(B['beats_video']); bars = np.array(B['bars_video'])
ev = json.load(open(beatsf.replace('beats.json', 'edits.json')))   # written by edit7.py
rows = []
for k, t in ev.items():
    nb = beats[np.argmin(np.abs(beats - t))]
    rows.append((k, t, float(nb), round((t - nb) * 1000), 'bar' if np.min(np.abs(bars - nb)) < 1e-3 else 'beat'))
res['edits'] = rows
for r in rows: print('%-44s %.3f s  nearest %s %.3f s  off %+d ms' % (r[0], r[1], r[4], r[2], r[3]))
# logo size (end card, last frame)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-sseof', '-0.2', '-i', film, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
im = np.frombuffer(raw, np.uint8).reshape(1080, 1920, 3).astype(int)
g = im[:, :, 1] - (im[:, :, 0] + im[:, :, 2]) / 2   # the logo is much greener / brighter than the ground
band = im[300:560]
mask = (band[:, :, 1] > 140)
xs = np.where(mask.any(0))[0]; ys = np.where(mask.any(1))[0] + 300
res['logo_bbox_px'] = [int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]
res['logo_width_pct'] = round(100 * (xs.max() - xs.min() + 1) / 1920, 1)
# logo colour: the video's end card vs the browser's own render of the logo (frames/logo, last frame, fully opaque pixels only,
# eroded so anti-aliased edges are not counted), mean colour + CIEDE2000; and the ground vs the browser-rendered ground
try:
    sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
    from compare6 import srgb_to_lab, de2000
    from PIL import Image, ImageFilter
    work = __import__('os').path.dirname(__import__('os').path.dirname(beatsf))
    lay = Image.open(work + '/frames/logo/00071.png').convert('RGBA'); clip = json.load(open(work + '/frames/logo/clip.json'))['clip']
    a = lay.getchannel('A').filter(ImageFilter.MinFilter(9)); A = np.asarray(a) == 255; L = np.asarray(lay.convert('RGB')).astype(float)
    # where the 2x layer lands in the video (edit7.endcard: centre of the clip, 78 px up, scale 0.5 x settle 1.0 at the end)
    x0 = clip['x'] + clip['width'] / 2 - clip['width'] / 2; y0 = clip['y'] + clip['height'] / 2 - 78 - clip['height'] / 2
    ys, xs = np.nonzero(A); sel = (ys % 6 == 0) & (xs % 6 == 0); ys, xs = ys[sel], xs[sel]
    vx = np.clip(np.round(x0 + xs / 2).astype(int), 0, 1919); vy = np.clip(np.round(y0 + ys / 2).astype(int), 0, 1079)
    site_c = L[ys, xs].mean(0); vid_c = im[vy, vx].mean(0)
    res['logo_colour'] = {'video': '#%02x%02x%02x' % tuple(int(round(v)) for v in vid_c), 'browser': '#%02x%02x%02x' % tuple(int(round(v)) for v in site_c),
                          'dE00': round(de2000(srgb_to_lab(vid_c), srgb_to_lab(site_c)), 2), 'samples': int(len(xs))}
    gr = np.asarray(Image.open(work + '/cards/ground.png').convert('RGB').resize((1920, 1080))).astype(float)
    for nm, (gx, gy) in {'ground centre-top': (960, 120), 'ground edge': (60, 1020)}.items():
        vc, sc = im[gy - 4:gy + 5, gx - 4:gx + 5].reshape(-1, 3).mean(0), gr[gy - 4:gy + 5, gx - 4:gx + 5].reshape(-1, 3).mean(0)
        res[nm] = {'video': '#%02x%02x%02x' % tuple(int(round(v)) for v in vc), 'browser': '#%02x%02x%02x' % tuple(int(round(v)) for v in sc), 'dE00': round(de2000(srgb_to_lab(vc), srgb_to_lab(sc)), 2)}
    print('logo colour', res['logo_colour'], '| ground', res['ground centre-top'], res['ground edge'])
except Exception as e:
    print('logo colour check skipped:', e)
print('logo bbox', res['logo_bbox_px'], '=', res['logo_width_pct'], '% of the frame width')
r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', film, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
s = r[r.rindex('Summary:'):]
res['loudness'] = {k: float(re.search(k + r':\s*([-\d.]+)', s).group(1)) for k in ('I', 'LRA', 'Peak')}
print('loudness', res['loudness'])
json.dump(res, open(outp, 'w'), indent=1)
