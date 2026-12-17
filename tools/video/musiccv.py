#!/usr/bin/env python3
"""Music for the SnakeList class presentation film (6KH): "Path Through The Mountains" by Scott Buckley (CC BY 4.0,
https://www.scottbuckley.com.au/library/path-through-the-mountains/), not in the repo.
Credit: 'Path Through The Mountains' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au

    python3 tools/video/musiccv.py WORK TRACK.mp3 [A=91.0] [B=243.5]
    v2 (about 1:40): RIDE=20,28 CUES=<film seconds> python3 tools/video/musiccv.py WORK2 TRACK.mp3 52.0 273.0
    (52.0 / 273.0: harmony match 0.91 / 0.95 before / after the join, level difference 0.3 dB)

The film uses the composer's opening (track 0 - A s: the quiet, mysterious start and the first build) and the composer's
final build and ending (track B s - end), joined ONCE with an equal-power crossfade. A and B were chosen by measurement
(nobody on this side can listen): the 2 s of harmony (chroma, 60-2000 Hz) before and after the join match (cosine 0.94-0.95)
and the short-term level on both sides is within 0.2 dB. The crossfade length is 1.6 s. A level ride lifts the very quiet opening by 5 dB, eased back to 0 dB by 70 s.
Processing: one gain to -15 LUFS integrated, a look-ahead true-peak limiter (ceiling -2.0 dBFS so the AAC copy stays under
-1 dBTP), a 2.5 s fade at the very end (after the final chord's cut-off). Writes WORK/audio/mix.wav and WORK/audio/cues.json
(accent times in FILM seconds: the track's phrase accents, used as cut points by edit-cv.py).
"""
import json, os, re, subprocess, sys
import numpy as np

SR = 48000
XF = 1.6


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


def onsets(mono, sr):
    n, hop = 2048, 256
    fr = np.lib.stride_tricks.sliding_window_view(np.pad(mono, (n // 2, n // 2)), n)[::hop]
    L = np.log1p(100 * np.abs(np.fft.rfft(fr * np.hanning(n), axis=1)))
    return np.r_[0, np.maximum(np.diff(L, axis=0), 0).sum(1)], hop / sr


def main():
    work, track = sys.argv[1], sys.argv[2]
    A = float(sys.argv[3]) if len(sys.argv) > 3 else 91.0
    B = float(sys.argv[4]) if len(sys.argv) > 4 else 243.5
    os.makedirs(os.path.join(work, 'audio'), exist_ok=True)
    x = decode(track)
    n = int(XF * SR); a0 = int((A - XF / 2) * SR); b0 = int((B - XF / 2) * SR)
    u = np.linspace(0, 1, n)[:, None]
    mid = x[a0:a0 + n] * np.cos(u * np.pi / 2) + x[b0:b0 + n] * np.sin(u * np.pi / 2)
    out = np.concatenate([x[:a0], mid, x[b0 + n:]])
    shift = B - A
    dur = len(out) / SR
    # the end: the track's last chord is cut off by the composer at ~316 s; keep its reverb and fade the last 2.5 s
    t = np.arange(len(out)) / SR
    out *= (np.sin(np.clip((dur - t) / 2.5, 0, 1) * np.pi / 2) ** 2)[:, None]
    # level ride: the composer's opening is very quiet (about -29 LUFS short-term); +5 dB under the welcome, eased back to
    # 0 dB between 30 s and 70 s (a smooth cosine), so the quiet start is audible in a classroom without flattening the build
    r0, r1 = (float(v) for v in os.environ.get('RIDE', '30,40').split(','))   # v2 (shorter film): RIDE=20,28
    ride = 5 * (0.5 + 0.5 * np.cos(np.clip((t - r0) / r1, 0, 1) * np.pi))
    out *= (10 ** (ride / 20))[:, None]
    tmp = os.path.join(work, 'audio', 'pre.wav'); write(tmp, out)
    I, P, _ = ebur(tmp)
    out *= 10 ** ((-15 - I) / 20)
    from scipy.signal import resample_poly
    from scipy.ndimage import minimum_filter1d
    ceil = 10 ** (-2.0 / 20)
    up = np.abs(resample_poly(out, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1)
    g = np.minimum(1, ceil / np.maximum(up, 1e-9))
    g = minimum_filter1d(g, 2 * int(0.005 * SR) + 1)
    rel = np.exp(-1 / (0.08 * SR)); sm = np.empty_like(g); cur = 1.0
    for i, v in enumerate(g): cur = v if v < cur else v + (cur - v) * rel; sm[i] = cur
    out *= sm[:, None]
    dst = os.path.join(work, 'audio', 'mix.wav'); write(dst, out)
    I, P, LRA = ebur(dst)
    # phrase accents: the strongest onset within +-0.6 s of each nominal accent (8 s phrases in the opening; chord changes later)
    mono = decode(dst, 22050, 1); fl, dt = onsets(mono, 22050)
    def snap(tt):
        i0, i1 = int((tt - 0.6) / dt), int((tt + 0.6) / dt)
        return round((i0 + int(np.argmax(fl[i0:i1]))) * dt, 3)
    nominal = [2, 10, 18, 26, 34, 42, 50, 58, 66, 74, 82, 90] + [t0 - shift for t0 in (250.5, 259.0, 268.5, 276.5, 284.5, 292.5, 300.5, 308.5, 315.0)]
    if os.environ.get('CUES'):   # v2: nominal cut times given directly in film seconds
        nominal = [float(v) for v in os.environ['CUES'].split(',')]
    cues = {'%.1f' % t0: snap(t0) for t0 in nominal}
    lv = [round(float(v), 1) for v in sm]
    info = {'track': "Path Through The Mountains - Scott Buckley (CC BY 4.0)", 'join_track_s': [A, B], 'join_film_s': A, 'crossfade_s': XF,
            'dur': round(dur, 3), 'cues': cues, 'loudness_wav': {'I': I, 'TP': P, 'LRA': LRA, 'limiter_max_reduction_db': round(float(-20 * np.log10(sm.min())), 2)}}
    json.dump(info, open(os.path.join(work, 'audio', 'cues.json'), 'w'), indent=1)
    print(json.dumps(info, indent=1))


main()
