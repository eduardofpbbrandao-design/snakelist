#!/usr/bin/env python3
"""Music for the SnakeList full film draft v8: ONE continuous, unedited stretch of the track (no joins at all).

    python3 tools/video/music8.py WORK TRACK.mp3 [START_BAR=96] [TAIL=3.95]

Track: "Rites of Passage" by Scott Buckley, CC BY 4.0 (https://www.scottbuckley.com.au/library/rites-of-passage/), not in the repo.
Credit: 'Rites of Passage' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au

Why one stretch: the v7 preview joined the quiet opening (bars 0-1) to the last build (bar 117) with a 60 ms crossfade and a
~6 dB lift. A join can only be checked by measurement here (nobody on this side can listen), so the full film uses the last
24 bars of the piece exactly as the composer wrote them, from the start of an 8-bar phrase to the final chord and its decay.
The only processing: a fade-in from silence over the first bar (it starts 0.6 s before the phrase's first downbeat), one gain
to -14 LUFS integrated, a look-ahead true-peak limiter (ceiling -1.6 dBFS before AAC), and a cosine fade over the last 1.5 s
(after the chord has decayed by ~20 dB).

1. Beat grid measured here (as music7.py): spectral-flux onsets, best tempo/phase 86-90 BPM; the downbeat = strongest beat phase.
   Then, for this stretch only, the measured onset peak next to every bar line and every beat (+-60 ms) is reported, so the
   grid's error in this stretch is a number, not an assumption.
2. Phrase choice: chord-change strength (chroma, 60-2000 Hz) at every bar 84-120; the harmony changes every 2 bars and an
   8-bar progression (G - E - F - Am) restarts at bars 88, 96, 104, 112 (the largest chroma changes). Bar 96 gives
   24 bars = 65.5 s to the final chord.
Writes WORK/audio/mix.wav (48 kHz stereo 24-bit) and WORK/audio/beats.json (grid in VIDEO seconds).
"""
import json, os, re, subprocess, sys
import numpy as np

SR = 48000
LEAD = 0.6            # video seconds before the first downbeat (the fade-in starts from silence at video 0)
FADE_IN = 2.0         # sin^2 fade from video 0 (full level 1.4 s after the first downbeat)
FADE_OUT = 1.5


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


def onset_env(mono, sr):
    n, hop = 2048, 256
    fr = np.lib.stride_tricks.sliding_window_view(np.pad(mono, (n // 2, n // 2)), n)[::hop]
    L = np.log1p(100 * np.abs(np.fft.rfft(fr * np.hanning(n), axis=1)))
    return np.r_[0, np.maximum(np.diff(L, axis=0), 0).sum(1)], hop / sr


def grid(mono, sr):
    flux, dt = onset_env(mono, sr)
    fl = lambda t: flux[max(int(t / dt) - 2, 0):int(t / dt) + 3].max()
    res = []
    for (t0, t1) in [(0, 60), (100, 200), (250, 327.5)]:   # (the last stretch stops before the final chord's decay)
        cand = max((np.mean([fl(t) for t in np.arange(ph, t1, 60 / bpm) if t >= t0]), bpm, ph)
                   for bpm in np.arange(86, 90.01, 0.05) for ph in np.arange(0, 60 / bpm, 0.005))
        print('  grid %3d-%3d s: %.2f BPM, beat phase %.3f s' % (t0, t1, cand[1], cand[2])); res.append(cand)
    bpm, ph = res[0][1], res[0][2]; B = 60 / bpm          # as music7.py; the other two stretches are the cross-check
    down = max(range(4), key=lambda k: np.mean([fl(t) for t in np.arange(ph + k * B, len(mono) / sr - 1, 4 * B)]))
    return bpm, ph + down * B, flux, dt, [(round(r[1], 2), round(r[2], 3)) for r in res]


def chroma(mono, sr, t0, t1):
    s = mono[int(t0 * sr):int(t1 * sr)]; n = 4096
    F = np.abs(np.fft.rfft(s[:len(s) // n * n].reshape(-1, n) * np.hanning(n), axis=1)).mean(0)
    f = np.fft.rfftfreq(n, 1 / sr); m = (f > 60) & (f < 2000)
    pc = np.round(12 * np.log2(f[m] / 440)) % 12
    c = np.array([F[m][pc == i].sum() for i in range(12)]); return c / np.linalg.norm(c)


def main():
    work, track = sys.argv[1], sys.argv[2]
    SB = int(sys.argv[3]) if len(sys.argv) > 3 else 96
    TAIL = float(sys.argv[4]) if len(sys.argv) > 4 else 3.95
    os.makedirs(os.path.join(work, 'audio'), exist_ok=True)
    mono = decode(track, 22050, 1)
    bpm, b0, flux, dt, tests = grid(mono, 22050)
    B = 60 / bpm; BAR = 4 * B; bar = lambda k: b0 + k * BAR
    print('  tempo %.2f BPM, bar %.4f s, bar 0 downbeat %.3f s, final chord (bar 120) %.3f s' % (bpm, BAR, b0, bar(120)))
    chg = {k: round(float(1 - chroma(mono, 22050, bar(k), bar(k + 1)) @ chroma(mono, 22050, bar(k - 1), bar(k))), 3) for k in range(84, 121)}
    top = sorted(chg, key=lambda k: -chg[k])[:6]
    print('  largest chord changes (bar: 1 - chroma cosine):', ', '.join('%d: %.3f' % (k, chg[k]) for k in sorted(top)))
    # grid error in the chosen stretch: the strongest onset within +-60 ms of each bar line / beat
    def peak_off(t):
        i0, i1 = int((t - 0.06) / dt), int((t + 0.06) / dt) + 1
        j = i0 + int(np.argmax(flux[i0:i1])); return (j * dt - t) * 1000
    beat_offs = [peak_off(bar(k) + i * B) for k in range(SB, 120) for i in range(4)]
    corr = float(np.median(beat_offs)) / 1000      # the onsets in this stretch sit a little early: move the grid onto them
    print('  phase correction for this stretch: %+.0f ms' % (corr * 1000))
    b0 += corr
    bar_offs = [peak_off(bar(k)) for k in range(SB, 121)]
    beat_offs = [peak_off(bar(k) + i * B) for k in range(SB, 120) for i in range(4)]
    print('  onset peak vs grid in bars %d-120: bar lines median %+.0f ms, max |%.0f| ms; all beats median %+.0f ms' % (SB, np.median(bar_offs), np.max(np.abs(bar_offs)), np.median(beat_offs)))
    START = bar(SB) - LEAD
    HIT = bar(120) - START
    DUR = round(HIT + TAIL, 3)
    x = decode(track)
    out = x[int(round(START * SR)):int(round(START * SR)) + int(round(DUR * SR))].copy()
    t = np.arange(len(out)) / SR
    env = np.sin(np.clip(t / FADE_IN, 0, 1) * np.pi / 2) ** 2
    env *= np.sin(np.clip((DUR - t) / FADE_OUT, 0, 1) * np.pi / 2) ** 2
    out *= env[:, None]
    tmp = os.path.join(work, 'audio', 'pre.wav'); write(tmp, out)
    I, P, _ = ebur(tmp)
    out *= 10 ** ((-14 - I) / 20)
    from scipy.signal import resample_poly
    ceil = 10 ** (-1.6 / 20)
    up = np.abs(resample_poly(out, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)
    g = np.minimum(1, ceil / np.maximum(up, 1e-9))
    la = int(0.005 * SR)
    if np.any(g < 1):
        from scipy.ndimage import minimum_filter1d
        g = minimum_filter1d(g, 2 * la + 1)
    rel = np.exp(-1 / (0.08 * SR)); sm = np.empty_like(g); cur = 1.0
    for i, v in enumerate(g): cur = v if v < cur else v + (cur - v) * rel; sm[i] = cur
    out *= sm[:, None]
    dst = os.path.join(work, 'audio', 'mix.wav'); write(dst, out)
    I, P, LRA = ebur(dst)
    red = -20 * np.log10(sm.min())
    print('  mix: %.1f LUFS integrated, true peak %.1f dBTP, LRA %.1f LU, limiter max reduction %.2f dB, %.1f s' % (I, P, LRA, red, DUR))
    v = lambda tt: round(tt - START, 3)
    beats = {'track': 'Rites of Passage - Scott Buckley (CC BY 4.0)', 'bpm': round(bpm, 2), 'bar_s': round(BAR, 4), 'grid_tests': tests,
             'track_bar0': round(b0, 3), 'start_bar': SB, 'track_start_s': round(START, 3), 'joins': 0,
             'final_hit_video': v(bar(120)), 'bars_video': [v(bar(k)) for k in range(SB, 122)],
             'beats_video': [v(bar(k) + i * B) for k in range(SB, 121) for i in range(4)],
             'phase_correction_ms': round(corr * 1000, 1), 'grid_error_ms': {'bar_median': round(float(np.median(bar_offs)), 1), 'bar_max_abs': round(float(np.max(np.abs(bar_offs))), 1),
                               'beat_median': round(float(np.median(beat_offs)), 1)},
             'chord_change': chg, 'loudness_wav': {'I': I, 'TP': P, 'LRA': LRA, 'limiter_max_reduction_db': round(float(red), 2)}, 'dur': DUR}
    json.dump(beats, open(os.path.join(work, 'audio', 'beats.json'), 'w'), indent=1)
    print(json.dumps({k: beats[k] for k in ('final_hit_video', 'dur', 'grid_error_ms')}))


main()
