#!/usr/bin/env python3
"""Music edit + mix for the SnakeList launch film v5 (film5.json "music").

    python3 tools/video/mix5.py WORKDIR TRACK.mp3

The track ("Rites of Passage", Scott Buckley, CC BY 4.0) is grid-locked at 88 BPM: beat 1 of bar 0 at 0.536 s, one bar =
2.7273 s (measured from the onsets over the whole track - see docs/quality/video-v704.md). The film uses three
passages, cut on bar lines where the harmony/texture of the bars either side match best (chroma + band-energy
similarity, tools/video/audio_review.py style analysis):
   A  bars 0-8     the quiet opening (photos, title)
   B  bars 59-68   the rebuild after the mid-track breakdown (checklist, species page, map, Sightings)
   C  bars 108-end the final build, the last chord (bar 120) and its natural decay (3D, quiz, Cabin, finale, credits)
Joins are 60 ms equal-power crossfades ending 15 ms before the downbeat, so the new bar's attack is untouched.
A gentle level automation (music.gain_env: +5 dB on the quiet opening, eased off just before the title hit so the limiter does not squash it, 0 dB by the first join), then a few very quiet UI ticks (film5.json sfx), loudness to -14 LUFS integrated with a sample-peak ceiling of film5.json tp_ceiling (-3 dB, so the AAC copies stay under -1 dBTP)
(gain + a transparent look-ahead limiter at -1.5 dBFS on 4x oversampled audio, then checked with ebur128).
Output: WORKDIR/audio/mix.wav (48 kHz stereo 24-bit) and WORKDIR/audio/music.wav (before the ticks).
"""
import json, os, re, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)


def write(path, a, fmt='pcm_s24le'):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', fmt, path], stdin=subprocess.PIPE)
    p.stdin.write(a.astype(np.float64).tobytes()); p.stdin.close(); p.wait()


def ebur(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = r[r.rindex('Summary:'):]
    g = lambda k: float(re.search(k + r':\s*([-\d.]+)', s).group(1))
    return g('I'), g('Peak'), g('LRA')


def tick(dur=0.05, f=2400.0):
    """a soft, short 'tock': a damped sine with a little noise, -30 dBFS-ish before the final gain"""
    t = np.arange(int(dur * SR)) / SR
    env = np.exp(-t / 0.009) * (1 - np.exp(-t / 0.0006))
    rng = np.random.default_rng(7)
    s = 0.7 * np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 1.5 * t) + 0.08 * rng.standard_normal(len(t))
    return s * env


def main():
    work, track = os.path.abspath(sys.argv[1]), sys.argv[2]
    FILM = json.load(open(os.path.join(HERE, 'film5.json')))
    M = FILM['music']
    os.makedirs(os.path.join(work, 'audio'), exist_ok=True)
    x = decode(track)
    b0, bar = M['bar0'], M['bar']
    T = lambda k: b0 + k * bar
    xf = int(M['xfade'] * SR); pre = int(0.015 * SR)
    parts = []
    for i, (ka, kb) in enumerate(M['passages']):
        a = int(round(T(ka) * SR)) - (pre + xf if i else 0)
        b = int(round(T(kb) * SR)) - pre if kb is not None else len(x)
        if i == 0: a = int(round(M['start'] * SR))
        parts.append(x[a:b].copy())
    out = parts[0]
    w = np.linspace(0, np.pi / 2, xf)[:, None]
    for p in parts[1:]:
        out = np.concatenate([out[:-xf], out[-xf:] * np.cos(w) + p[:xf] * np.sin(w), p[xf:]])
    # film length, with a gentle fade at the very end
    n = int(FILM['dur'] * SR)
    out = out[:n] if len(out) >= n else np.concatenate([out, np.zeros((n - len(out), 2))])
    # level automation (a mix move, not an effect): e.g. lift the quiet opening a little so it is not lost on laptops
    env = M.get('gain_env')
    if env:
        tt = np.arange(len(out)) / SR
        out *= (10 ** (np.interp(tt, [e[0] for e in env], [e[1] for e in env]) / 20))[:, None]
    fo = int(FILM.get('audio_fade_out', 1.2) * SR); out[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
    write(os.path.join(work, 'audio', 'music.wav'), out)
    # UI ticks, centred, very quiet
    sfx = np.zeros_like(out); k = tick()
    for t, kind in FILM.get('sfx', []):
        i = int(t * SR); seg = sfx[i:i + len(k)]; seg += (k[:len(seg)] * 10 ** (FILM.get('sfx_db', -30) / 20))[:, None]
    pre_mix = os.path.join(work, 'audio', 'premix.wav'); write(pre_mix, out + sfx, 'pcm_f32le')
    I, TP, LRA = ebur(pre_mix)
    print('premix: %.1f LUFS, %.1f dBTP, LRA %.1f' % (I, TP, LRA))
    target, gain = FILM.get('lufs', -14.0), 0.0
    mix = os.path.join(work, 'audio', 'mix.wav')
    for it in range(4):
        gain += target - I
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', pre_mix, '-af',
                        'volume=%.3fdB,aresample=192000,alimiter=limit=%.4f:attack=4:release=60:level=disabled,aresample=%d' % (gain, 10 ** (FILM.get('tp_ceiling', -1.6) / 20), SR),
                        '-c:a', 'pcm_s24le', mix], check=True)
        I, TP, LRA = ebur(mix)
        print('  pass %d: gain %+.2f dB -> %.2f LUFS, %.2f dBTP, LRA %.1f' % (it + 1, gain, I, TP, LRA))
        if abs(I - target) < 0.15: break
    json.dump({'I': I, 'TP': TP, 'LRA': LRA, 'gain_db': gain}, open(os.path.join(work, 'audio', 'mix.json'), 'w'))


if __name__ == '__main__':
    main()
