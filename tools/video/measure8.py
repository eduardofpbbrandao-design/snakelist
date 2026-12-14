#!/usr/bin/env python3
"""Measurements for the v8 film (written to one JSON):
  1. container: ffprobe streams, colour tags, size, duration, faststart (moov before mdat)
  2. loudness: ebur128 integrated / true peak / LRA of the final file (and the music's grid error, from beats.json)
  3. cut / beat alignment: every edit point of edit8.py against the measured beat grid
  4. black frames (blackdetect 0.1 s) and still stretches (freezedetect 1 s)
  5. camera smoothness: sub-pixel phase correlation between consecutive decoded frames inside every moving shot; a smooth
     camera gives a steady per-frame shift; jitter = the largest frame-to-frame change of that shift (1080p px)
  6. logo size on the end card (bounding box of the logo's green pixels / frame width) and its colour vs the browser's render
    python3 tools/video/measure8.py FILM.mp4 W OUT.json [COLOUR.json]"""
import json, os, re, subprocess, sys
import numpy as np

film, work, outp = sys.argv[1], sys.argv[2], sys.argv[3]
colourj = sys.argv[4] if len(sys.argv) > 4 else None
B = json.load(open(os.path.join(work, 'audio', 'beats.json')))
EV = json.load(open(os.path.join(work, 'audio', 'edits.json')))
R, HIT = B['bars_video'], B['final_hit_video']
W2, H2 = 960, 540
res = {}

pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_format', '-show_streams', '-of', 'json', film], capture_output=True, text=True).stdout)
v = [s for s in pr['streams'] if s['codec_type'] == 'video'][0]; a = [s for s in pr['streams'] if s['codec_type'] == 'audio'][0]
head = open(film, 'rb').read(200000)
res['container'] = {'size_mb': round(int(pr['format']['size']) / 1e6, 2), 'duration_s': round(float(pr['format']['duration']), 3),
                    'video': '%s %s %dx%d %s %s, %s/%s/%s %s' % (v['codec_name'], v.get('profile'), v['width'], v['height'], v['r_frame_rate'], v['pix_fmt'], v.get('color_primaries'), v.get('color_transfer'), v.get('color_space'), v.get('color_range')),
                    'audio': '%s %s %s Hz %s ch %s kb/s' % (a['codec_name'], a.get('profile'), a['sample_rate'], a['channels'], int(a.get('bit_rate', 0)) // 1000),
                    'faststart': head.find(b'moov') != -1 and (head.find(b'mdat') == -1 or head.find(b'moov') < head.find(b'mdat'))}
print(res['container'])

r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', film, '-vf', 'blackdetect=d=0.1:pix_th=0.06,freezedetect=n=0.002:d=1.0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
s = r[r.rindex('Summary:'):]
res['loudness'] = {k: float(re.search(k + r':\s*([-\d.]+)', s).group(1)) for k in ('I', 'LRA', 'Peak')}
res['music'] = {k: B[k] for k in ('track', 'bpm', 'start_bar', 'track_start_s', 'joins', 'grid_error_ms', 'phase_correction_ms', 'grid_tests') if k in B}
res['black_frames'] = re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', r)
res['still_stretches'] = list(zip(re.findall(r'freeze_start: ([\d.]+)', r), re.findall(r'freeze_end: ([\d.]+)', r) + ['end']))
print('loudness', res['loudness'], 'black', res['black_frames'], 'freeze', res['still_stretches'])

beats = np.array(B['beats_video']); bars = np.array(B['bars_video'])
rows = []
for k, t in EV.items():
    nb = beats[np.argmin(np.abs(beats - t))]
    rows.append({'edit': k, 't': round(t, 3), 'nearest': 'bar' if np.min(np.abs(bars - nb)) < 1e-3 else 'beat', 'grid_t': round(float(nb), 3), 'off_ms': round((t - nb) * 1000)})
res['edits'] = rows
res['edits_max_abs_off_ms'] = max(abs(x['off_ms']) for x in rows if 'match' not in x['edit'] and 'fade in' not in x['edit'])
for x in rows: print('%-42s %7.3f  %s %7.3f  %+d ms' % (x['edit'], x['t'], x['nearest'], x['grid_t'], x['off_ms']))


def frames(t0, t1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '%.3f' % t0, '-i', film, '-t', '%.3f' % (t1 - t0), '-vf', 'scale=%d:%d,format=gray' % (W2, H2), '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H2, W2).astype(np.float64)


def shift(a, b):
    win = np.outer(np.hanning(a.shape[0]), np.hanning(a.shape[1]))
    F = np.fft.fft2(a * win) * np.conj(np.fft.fft2(b * win)); F /= np.abs(F) + 1e-9
    rr = np.fft.ifft2(F).real; y, x = np.unravel_index(np.argmax(rr), rr.shape)
    def sub(l, c, r_): return (l - r_) / (2 * (l - 2 * c + r_) + 1e-12)
    dy = y + sub(rr[(y - 1) % rr.shape[0], x], rr[y, x], rr[(y + 1) % rr.shape[0], x]); dx = x + sub(rr[y, (x - 1) % rr.shape[1]], rr[y, x], rr[y, (x + 1) % rr.shape[1]])
    if dy > a.shape[0] / 2: dy -= a.shape[0]
    if dx > a.shape[1] / 2: dx -= a.shape[1]
    return dx * 2, dy * 2


# moving stretches without cuts, clicks or overlays changing (region = fractions of the frame, textured content)
SHOTS = {'Bamboo Viper push-in': (1.5, 5.3, (0.45, 0.1, 0.85, 0.55)), 'Emerald Tree Boa push-in': (7.4, 10.6, (0.4, 0.1, 0.75, 0.6)),
         'Vine Snake push-in': (12.8, 15.8, (0.5, 0.2, 0.9, 0.6)), 'Eyelash Viper push-in': (18.3, 21.0, (0.4, 0.15, 0.8, 0.55)),
         'species page push': (R[8] + 1.2, R[10] - 0.1, (0.05, 0.1, 0.45, 0.6)), 'Danger section push': (R[10] + 0.2, R[12] - 0.2, (0.05, 0.1, 0.6, 0.6)),
         'map zoom': (R[12] + 1.2, R[14] - 0.2, (0.3, 0.15, 0.8, 0.7)), 'filters push': (R[15] + B['bar_s'] / 4 + 0.6, R[16] - 0.1, (0.0, 0.0, 0.5, 0.35)),
         'Mark Seen push': (R[17] + 0.3, R[18] - 0.1, (0.1, 0.05, 0.5, 0.45)), 'Sightings tilt': (R[20] + 1.0, R[22] - 0.2, (0.05, 0.1, 0.95, 0.9)),
         'install push': (R[22] + 0.2, HIT - 0.4, (0.05, 0.1, 0.5, 0.5)), 'end card settle': (HIT + 0.9, HIT + 1.8, (0.3, 0.3, 0.7, 0.5))}
res['motion'] = {}
for name, (t0, t1, (x0, y0, x1, y1)) in SHOTS.items():
    fr = frames(t0, t1)
    c = fr[:, int(y0 * H2):int(y1 * H2), int(x0 * W2):int(x1 * W2)]
    sh = np.array([shift(c[i + 1], c[i]) for i in range(len(c) - 1)])
    d2 = np.abs(np.diff(sh, axis=0))
    from scipy.signal import savgol_filter          # jitter = deviation of the per-frame shift from a smooth curve (eased moves
    sm = savgol_filter(sh, 9 if len(sh) >= 9 else len(sh) // 2 * 2 - 1, 2, axis=0)   # accelerate on purpose; that is not jitter)
    res_j = float(np.abs(sh - sm).max())
    res['motion'][name] = {'jitter_px': round(res_j, 3), 'span_s': [round(t0, 2), round(t1, 2)], 'mean_shift_px_per_frame': [round(float(q), 3) for q in sh.mean(0)],
                           'max_change_px': round(float(d2.max()), 3), 'median_change_px': round(float(np.median(d2)), 3)}
    print('%-26s shift/frame %s, change median %.3f max %.3f px, jitter %.3f px' % (name, res['motion'][name]['mean_shift_px_per_frame'], res['motion'][name]['median_change_px'], res['motion'][name]['max_change_px'], res_j))
res['max_camera_jitter_px'] = max(m['jitter_px'] for m in res['motion'].values())
res['max_frame_to_frame_change_px'] = max(m['max_change_px'] for m in res['motion'].values())

raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '%.3f' % (HIT + 2.6), '-i', film, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
im = np.frombuffer(raw, np.uint8).reshape(1080, 1920, 3).astype(int)
band = im[250:560]
mask = (band[:, :, 1] > 140) & (band[:, :, 1] > band[:, :, 0] + 40)
xs = np.where(mask.sum(0) > 1)[0]; ys = np.where(mask.sum(1) > 1)[0] + 250
res['logo_bbox_px'] = [int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]
res['logo_width_pct'] = round(100 * (xs.max() - xs.min() + 1) / 1920, 1)
print('logo', res['logo_bbox_px'], res['logo_width_pct'], '%')
if colourj and os.path.exists(colourj):
    c = json.load(open(colourj)); res['colour_dE00'] = {k: v['max_dE00'] for k, v in c.items() if isinstance(v, dict)}; res['colour_max_dE00'] = c['overall_max_dE00']
json.dump(res, open(outp, 'w'), indent=1)
print('wrote', outp)
