#!/usr/bin/env python3
"""The soundtrack of the SnakeList launch film v4: a professionally produced, licensed track, edited to the film.

    python3 tools/video/mix4.py WORKDIR MUSIC.mp3

MUSIC.mp3 = "Our Story Begins" by Kevin MacLeod (incompetech.com), CC BY 4.0 (film4.json "music" has the exact
source URL and the licence text; the file is not in the repo). One edit, at two phrase starts of the score: the
opening (0 - music.a_out) runs into the build and the finale (music.b_in - end), joined with a short equal-power
crossfade just before the downbeat, so the film is ~56 s instead of 84.6 s and the last chord lands on the end card.
Three very quiet UI ticks (film4.json "sfx") sit under the music. The mix is normalised (two-pass loudnorm, linear)
to -16 LUFS integrated, true peak <= -1.5 dBTP. Output: WORKDIR/audio/mix.wav (48 kHz, 24-bit) + music-cut.wav.
"""
import json, os, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(HERE, 'film4.json')))
SR = 48000


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).T.copy()


def write(path, y, fmt='pcm_f32le'):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', fmt, path], stdin=subprocess.PIPE)
    p.stdin.write(np.ascontiguousarray(y.T, dtype=np.float32).tobytes()); p.stdin.close(); p.wait()


def edit_music(x):
    m = TL['music']
    a_out, b_in, xf = m['a_out'], m['b_in'], m['xfade']
    A = x[:, :int(round(a_out * SR))]
    B = x[:, int(round(b_in * SR)):]
    n = int(round(xf * SR)); t = np.linspace(0, 1, n)
    fo, fi = np.cos(t * np.pi / 2), np.sin(t * np.pi / 2)            # equal power
    mid = A[:, -n:] * fo + B[:, :n] * fi
    y = np.concatenate([A[:, :-n], mid, B[:, n:]], axis=1)
    total = int(round(TL['dur'] * SR))
    if y.shape[1] < total: y = np.concatenate([y, np.zeros((2, total - y.shape[1]))], axis=1)
    y = y[:, :total]
    f = int(0.02 * SR); y[:, :f] *= np.linspace(0, 1, f)              # no click at the very start
    return y


def ticks(n):
    """a soft, short, slightly woody tick (original, generated): band-limited noise + a 1.2 kHz body, 40 ms"""
    y = np.zeros((2, n)); g = np.random.default_rng(4)
    from scipy.signal import butter, sosfilt
    for t, kind in TL.get('sfx', []):
        L = int(0.045 * SR); tt = np.arange(L) / SR
        s = np.sin(2 * np.pi * 1200 * tt) * np.exp(-tt * 120) * 0.6 + sosfilt(butter(2, [900, 4500], 'bandpass', fs=SR, output='sos'), g.standard_normal(L)) * np.exp(-tt * 200) * 0.5
        s *= 10 ** (TL.get('sfx_db', -30) / 20) / np.max(np.abs(s))
        a = int(t * SR); b = min(n, a + L); y[:, a:b] += s[:b - a]
    return y


def loudnorm(src, dst, I=-16.0, TP=-1.5):
    r = subprocess.run(['ffmpeg', '-v', 'info', '-i', src, '-af', 'loudnorm=I=%s:TP=%s:LRA=20:print_format=json' % (I, TP), '-f', 'null', '-'], capture_output=True, text=True)
    m = json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af',
                    'loudnorm=I=%s:TP=%s:LRA=20:measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s:linear=true,aresample=%d' %
                    (I, TP, m['input_i'], m['input_tp'], m['input_lra'], m['input_thresh'], m['target_offset'], SR), '-c:a', 'pcm_s24le', dst], check=True)
    return m


if __name__ == '__main__':
    work, music = sys.argv[1], sys.argv[2]
    a = os.path.join(work, 'audio'); os.makedirs(a, exist_ok=True)
    y = edit_music(decode(music))
    write(os.path.join(a, 'music-cut.wav'), y)
    y = y + ticks(y.shape[1])
    pk = np.max(np.abs(y))
    if pk > 0.98: y *= 0.98 / pk
    write(os.path.join(a, 'premix.wav'), y)
    m = loudnorm(os.path.join(a, 'premix.wav'), os.path.join(a, 'mix.wav'))
    print('premix I %s LUFS, TP %s -> mix.wav' % (m['input_i'], m['input_tp']))
