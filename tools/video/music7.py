#!/usr/bin/env python3
"""Music for the SnakeList combined preview v7: analysis (beat grid, join choice) + edit + mix.

    python3 tools/video/music7.py WORK TRACK.mp3 [DUR]

Track: "Rites of Passage" by Scott Buckley, CC BY 4.0 (https://www.scottbuckley.com.au/library/rites-of-passage/), not in the repo.
Credit: 'Rites of Passage' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au

1. Beat grid, measured here (not assumed): spectral-flux onset strength (2048/256 STFT, log magnitude), then the tempo and phase
   that maximise the mean onset strength at the predicted beats, searched 86-90 BPM in 0.05 steps and 5 ms phase steps on three
   stretches of the track (0-60 s, 100-200 s, 280-330 s); the downbeat is the beat phase with the strongest onsets.
2. Edit: the quiet opening (bars 0-1, the "documentary" part) joined to the last build (bars 117-119) and the final chord (bar 120)
   with its natural decay. The join bar pair is the one whose harmony (chroma 60-2000 Hz, cosine) best matches on both sides of the
   join, among opening bars 1-4 and build bars 113-118 (printed). Join = 60 ms equal-power crossfade ending 15 ms before the downbeat.
3. Mix: opening lifted (+GAIN_OPEN dB, it is ~10 dB quieter than the build), the build enters 2 dB down and rises to 0 dB over one
   bar (a swell, not a jump), 0.25 s fade-in, cosine fade-out over the last FADE_OUT s; then a single gain to -14 LUFS integrated
   and a look-ahead peak limiter so the true peak (ebur128, 4x oversampled) is <= -1.5 dBTP before AAC (checked again after).
Writes WORK/audio/mix.wav (48 kHz stereo 24-bit) and WORK/audio/beats.json (the grid in VIDEO seconds: bars, beats, join, final hit).
"""
import json, os, re, subprocess, sys
import numpy as np

SR = 48000
GAIN_OPEN, FADE_OUT = 6.0, 1.3
START = 0.40            # track second shown at video 0 (bar 0's downbeat then falls at video ~0.18)


def decode(path, sr=SR, ch=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return a.reshape(-1, ch) if ch > 1 else a


def write(path, a):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', path], stdin=subprocess.PIPE)
    p.stdin.write(a.astype(np.float64).tobytes()); p.stdin.close(); p.wait()


def ebur(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = r[r.rindex('Summary:'):]
    g = lambda k: float(re.search(k + r':\s*([-\d.]+)', s).group(1))
    return g('I'), g('Peak'), g('LRA')


def grid(mono, sr):
    n, hop = 2048, 256
    fr = np.lib.stride_tricks.sliding_window_view(np.pad(mono, (n // 2, n // 2)), n)[::hop]
    L = np.log1p(100 * np.abs(np.fft.rfft(fr * np.hanning(n), axis=1)))
    flux = np.r_[0, np.maximum(np.diff(L, axis=0), 0).sum(1)]; dt = hop / sr
    fl = lambda t: flux[max(int(t / dt) - 2, 0):int(t / dt) + 3].max()
    best = None
    for (t0, t1) in [(0, 60), (100, 200), (280, 330)]:
        cand = max((np.mean([fl(t) for t in np.arange(ph, t1, 60 / bpm) if t >= t0]), bpm, ph)
                   for bpm in np.arange(86, 90.01, 0.05) for ph in np.arange(0, 60 / bpm, 0.005))
        print('  grid %3d-%3d s: %.2f BPM, beat phase %.3f s' % (t0, t1, cand[1], cand[2]))
        best = best or cand
    bpm, ph = best[1], best[2]; B = 60 / bpm
    down = max(range(4), key=lambda k: np.mean([fl(t) for t in np.arange(ph + k * B, len(mono) / sr - 1, 4 * B)]))
    return bpm, ph + down * B, flux, dt


def chroma(mono, sr, t0, t1):
    s = mono[int(t0 * sr):int(t1 * sr)]; n = 8192
    F = np.abs(np.fft.rfft(s[:len(s) // n * n].reshape(-1, n) * np.hanning(n), axis=1)).mean(0)
    f = np.fft.rfftfreq(n, 1 / sr); m = (f > 60) & (f < 2000)
    pc = np.round(12 * np.log2(f[m] / 440)) % 12
    c = np.array([F[m][pc == i].sum() for i in range(12)]); return c / np.linalg.norm(c)


def main():
    work, track = sys.argv[1], sys.argv[2]
    DUR = float(sys.argv[3]) if len(sys.argv) > 3 else 17.4
    os.makedirs(os.path.join(work, 'audio'), exist_ok=True)
    mono = decode(track, 22050, 1)
    bpm, b0, flux, dt = grid(mono, 22050)
    B = 60 / bpm; BAR = 4 * B; bar = lambda k: b0 + k * BAR
    print('  tempo %.2f BPM, bar %.4f s, bar 0 downbeat at %.3f s, bar 120 at %.3f s' % (bpm, BAR, b0, bar(120)))
    res = []
    for k in range(1, 5):
        for j in range(113, 119):
            s1 = chroma(mono, 22050, bar(k), bar(k + 1)) @ chroma(mono, 22050, bar(j), bar(j + 1))
            s2 = chroma(mono, 22050, bar(k) - 2 * B, bar(k)) @ chroma(mono, 22050, bar(j) - 2 * B, bar(j))
            res.append((s1 + s2, k, j, s1, s2))
    res.sort(reverse=True)
    for r in res[:5]: print('  join candidate: opening bars 0-%d -> bar %d: next-bar match %.3f, previous half-bar match %.3f' % (r[1] - 1, r[2], r[3], r[4]))
    # prefer a 2-bar opening (about 5.6 s) - the best-matching pair with k=2
    K, J = 2, max((r for r in res if r[1] == 2), key=lambda r: r[0])[2]
    print('  chosen: opening bars 0-%d, then bar %d' % (K - 1, J))
    x = decode(track)
    vjoin = bar(K) - START                       # video second of the join downbeat
    xf, pre = int(0.06 * SR), int(0.015 * SR)
    a = x[int(START * SR):int(bar(K) * SR) - pre].copy()
    bstart = bar(J) - (pre + xf) / SR
    nb = int(DUR * SR) - (len(a) - xf)
    bpart = x[int(bstart * SR):int(bstart * SR) + nb].copy()
    # gains
    a *= 10 ** (GAIN_OPEN / 20)
    tb = np.arange(len(bpart)) / SR
    swell = -2 + 2 * np.clip(tb / BAR, 0, 1) ** 1.0
    bpart *= (10 ** (swell / 20))[:, None]
    w = np.linspace(0, np.pi / 2, xf)
    out = np.concatenate([a[:-xf], a[-xf:] * np.cos(w)[:, None] + bpart[:xf] * np.sin(w)[:, None], bpart[xf:]])[:int(DUR * SR)]
    t = np.arange(len(out)) / SR
    env = np.clip(t / 0.25, 0, 1)
    fo = np.clip((DUR - t) / FADE_OUT, 0, 1); env *= np.sin(fo * np.pi / 2) ** 2
    out *= env[:, None]
    tmp = os.path.join(work, 'audio', 'pre.wav'); write(tmp, out)
    I, P, _ = ebur(tmp)
    out *= 10 ** ((-14 - I) / 20)
    # look-ahead limiter (5 ms attack, 80 ms release) on the 4x-oversampled peak envelope, ceiling -1.6 dBFS
    from scipy.signal import resample_poly
    ceil = 10 ** (-1.6 / 20)
    up = np.abs(resample_poly(out, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)
    g = np.minimum(1, ceil / np.maximum(up, 1e-9))
    la = int(0.005 * SR); g = np.minimum.accumulate(g[::-1])[::-1] if False else g
    gmin = np.array([g[max(0, i - la):i + la + 1].min() for i in range(0, len(g))]) if np.any(g < 1) else g
    rel = np.exp(-1 / (0.08 * SR)); sm = np.empty_like(gmin); cur = 1.0
    for i, v in enumerate(gmin): cur = v if v < cur else v + (cur - v) * rel; sm[i] = cur
    out *= sm[:, None]
    dst = os.path.join(work, 'audio', 'mix.wav'); write(dst, out)
    I, P, LRA = ebur(dst)
    print('  mix: %.1f LUFS integrated, true peak %.1f dBTP, LRA %.1f LU, limiter max reduction %.2f dB' % (I, P, LRA, -20 * np.log10(sm.min())))
    v = lambda tt: tt - START if tt < bar(K) else vjoin + (tt - bar(J))
    beats = {'bpm': round(bpm, 2), 'bar_s': round(BAR, 4), 'track_bar0': round(b0, 3), 'start': START, 'join_video': round(vjoin, 3),
             'opening_bars': [0, K - 1], 'build_bars': [J, 120], 'final_hit_video': round(vjoin + bar(120) - bar(J), 3),
             'bars_video': [round(v(bar(k)), 3) for k in range(K)] + [round(vjoin + bar(j) - bar(J), 3) for j in range(J, 122)],
             'beats_video': sorted([round(v(bar(k) + i * B), 3) for k in range(K) for i in range(4)] + [round(vjoin + bar(j) + i * B - bar(J), 3) for j in range(J, 121) for i in range(4)]),
             'loudness': {'I': I, 'TP': P, 'LRA': LRA}, 'dur': DUR}
    json.dump(beats, open(os.path.join(work, 'audio', 'beats.json'), 'w'), indent=1)
    print(json.dumps({k: beats[k] for k in ('join_video', 'final_hit_video', 'bars_video')}))


main()
