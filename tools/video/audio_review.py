#!/usr/bin/env python3
"""Audio review by ANALYSIS (not by ear): loudness, peaks, spectrum, onsets and section changes of a film's sound.

    python3 tools/video/audio_review.py FILM.mp4 [--json out.json] [--png out.png]

Prints: integrated loudness / LRA / true peak (ffmpeg ebur128), short-term loudness every second, clipping count,
the spectral balance (energy share in bass / low-mid / mid / high bands), onset density per second (spectral flux),
the tempo estimate (onset autocorrelation) and the "music changes" - peaks of a spectral novelty curve (where the
timbre/harmony of the track changes, e.g. a new section, an edit or a splice). numpy + scipy + ffmpeg only.
"""
import json, re, subprocess, sys
import numpy as np

SR = 22050


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def ebur(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-v', 'verbose', '-i', path, '-vn', '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'], capture_output=True, text=True).stderr
    st = []
    for m in re.finditer(r't:\s*([\d.]+)\s+TARGET.*?S:\s*([-\d.]+)', r):
        st.append((float(m.group(1)), float(m.group(2))))
    summ = r[r.rindex('Summary:'):]
    g = lambda k: float(re.search(k + r':\s*([-\d.]+)', summ).group(1))
    return {'I': g('I'), 'LRA': g('LRA'), 'TP': g('Peak')}, st


def stft(x, n=2048, hop=512):
    w = np.hanning(n)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(x, (n // 2, n // 2)), n)[::hop]
    return np.abs(np.fft.rfft(frames * w, axis=1)), hop / SR


def main():
    path = sys.argv[1]
    x = decode(path); dur = len(x) / SR
    loud, st = ebur(path)
    # counted on the file's own channels at their own rate (a mono downmix can sum two in-phase channels above 1.0)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    clip = int(np.sum(np.abs(np.frombuffer(raw, dtype=np.float32)) > 0.999))
    S, dt = stft(x)
    f = np.fft.rfftfreq(2048, 1 / SR)
    P = S ** 2
    bands = {'bass <150 Hz': (0, 150), 'low-mid 150-600': (150, 600), 'mid 600-2.5k': (600, 2500), 'presence 2.5-6k': (2500, 6000), 'air >6k': (6000, SR / 2)}
    tot = P.sum() + 1e-12
    share = {k: round(float(P[:, (f >= a) & (f < b)].sum() / tot * 100), 1) for k, (a, b) in bands.items()}
    cent = (P * f).sum(1) / (P.sum(1) + 1e-12)
    # onsets: half-wave rectified spectral flux on log magnitude
    L = np.log1p(S * 10)
    flux = np.maximum(0, np.diff(L, axis=0)).sum(1); flux = np.concatenate([[0], flux])
    fl = (flux - np.median(flux)) / (np.std(flux) + 1e-9)
    thr = np.convolve(fl, np.ones(9) / 9, 'same') + 1.0
    on = [i for i in range(1, len(fl) - 1) if fl[i] > thr[i] and fl[i] >= fl[i - 1] and fl[i] >= fl[i + 1]]
    on_t = np.array(on) * dt
    dens = [int(np.sum((on_t >= s) & (on_t < s + 1))) for s in range(int(dur))]
    # tempo: autocorrelation of the flux between 60 and 180 BPM
    ac = np.correlate(fl - fl.mean(), fl - fl.mean(), 'full')[len(fl) - 1:]
    lags = np.arange(len(ac)) * dt
    ok = (lags > 60 / 180) & (lags < 60 / 60)
    bpm = 60 / lags[ok][np.argmax(ac[ok])] if ok.any() else None
    # novelty: cosine distance between the mean log-spectra (in 24 bands) of the 2 s before and after each point
    edges = np.geomspace(60, 10000, 25)
    B = np.stack([L[:, (f >= edges[i]) & (f < edges[i + 1])].mean(1) for i in range(24)], 1)
    win = int(2.0 / dt); nov = np.zeros(len(B))
    for i in range(win, len(B) - win):
        a, b = B[i - win:i].mean(0), B[i:i + win].mean(0)
        nov[i] = 1 - a.dot(b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9)
    nov_s = np.convolve(nov, np.ones(5) / 5, 'same')
    peaks = []
    for i in np.argsort(-nov_s):
        if nov_s[i] < np.percentile(nov_s, 90): break
        if all(abs(i - j) * dt > 3 for j in peaks): peaks.append(i)
        if len(peaks) >= 10: break
    changes = sorted(round(float(i * dt), 2) for i in peaks)
    per_s = []
    for s in range(int(dur)):
        sl = slice(int(s / dt), int((s + 1) / dt))
        stl = [v for t, v in st if s <= t < s + 1]
        per_s.append({'t': s, 'short_term_LUFS': round(max(stl), 1) if stl else None, 'centroid_Hz': int(np.mean(cent[sl])), 'onsets': dens[s]})
    rep = {'file': path, 'duration_s': round(dur, 2), 'loudness': loud, 'samples_clipped': clip, 'spectral_share_pct': share,
           'tempo_bpm_est': round(float(bpm), 1) if bpm else None, 'onsets_total': len(on), 'section_changes_s': changes, 'per_second': per_s}
    if '--json' in sys.argv: json.dump(rep, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
    print('%s  %.1f s' % (path, dur))
    print('integrated %.1f LUFS  LRA %.1f LU  true peak %.1f dBTP  clipped samples %d' % (loud['I'], loud['LRA'], loud['TP'], clip))
    print('spectral share %', share, ' tempo ~', rep['tempo_bpm_est'], 'BPM  onsets', len(on))
    print('section changes (s):', changes)
    print(' t  LUFS-S  centroid  onsets')
    for r in per_s: print('%3d  %6s  %6d  %3d' % (r['t'], r['short_term_LUFS'], r['centroid_Hz'], r['onsets']))
    if '--png' in sys.argv:
        from PIL import Image, ImageDraw
        Wd, Ht = 1600, 420
        im = Image.new('RGB', (Wd, Ht), (14, 22, 18)); d = ImageDraw.Draw(im)
        Ls = 20 * np.log10(S[:, :700].T + 1e-6); Ls = np.clip((Ls + 60) / 70, 0, 1)
        spec = Image.fromarray((Ls[::-1] * 255).astype(np.uint8)).resize((Wd, 260))
        im.paste(Image.merge('RGB', (spec, spec.point(lambda v: int(v * .9)), spec.point(lambda v: int(v * .6)))), (0, 0))
        xs = np.linspace(0, Wd, len(nov_s)); nv = nov_s / (nov_s.max() + 1e-9)
        d.line([(xs[i], 410 - nv[i] * 130) for i in range(0, len(nv), 4)], fill=(90, 200, 120), width=2)
        for c in changes: d.line([(c / dur * Wd, 0), (c / dur * Wd, Ht)], fill=(240, 200, 60), width=1)
        for s in range(0, int(dur), 5): d.text((s / dur * Wd + 2, 262), '%ds' % s, fill=(220, 220, 220))
        im.save(sys.argv[sys.argv.index('--png') + 1], quality=85)


if __name__ == '__main__':
    main()
