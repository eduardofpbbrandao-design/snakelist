#!/usr/bin/env python3
"""Original score + sound effects for the official SnakeList video - composed here, in code (numpy only).

Nothing is sampled or borrowed: every sound is synthesised below (additive sine/saw voices, filtered noise, a synthetic
convolution reverb), so the music is original and free to use with the video.

    python3 video/music.py OUTDIR [TIMELINE] -> OUTDIR/music.wav, OUTDIR/sfx.wav (48 kHz stereo, not yet loudness-normalised)

The arrangement follows video/timeline.json: a dark, rising opening under the wildlife photos, a swell into the logo
reveal (a soft low boom + bell bloom on the logo), a warm groove (pads, piano-like plucks, gentle percussion) under the
features, sleigh-bell shimmer for Christmas, and a resolve on the end card. Whooshes land on every cut.
"""
import json, os, sys
import numpy as np

SR = 48000
rng = np.random.default_rng(2026)
HERE = os.path.dirname(os.path.abspath(__file__))


TL_PATH = os.path.join(HERE, 'timeline.json')


def timeline():
    t = json.load(open(TL_PATH))
    x, at, out = t['xfade'], 0.0, {}
    starts = []
    for i, s in enumerate(t['scenes']):
        starts.append((s['id'], at))
        out[s['id']] = at
        if s.get('as'): out[s['as']] = at        # e.g. the short's first feature is where the groove starts
        at += s['dur'] - (x if i < len(t['scenes']) - 1 else 0)
    return out, starts, at


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def env_adsr(n, a, d, s, r, sr=SR):
    a, d, r = int(a * sr), int(d * sr), int(r * sr)
    e = np.full(n, s, dtype=np.float64)
    a = min(a, n); e[:a] = np.linspace(0, 1, a, endpoint=False)
    d = min(d, n - a); e[a:a + d] = np.linspace(1, s, d, endpoint=False)
    if r > 0 and n > r: e[n - r:] *= np.linspace(1, 0, r)
    return e


def place(buf, sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= buf.shape[1]: return
    sig = sig[: buf.shape[1] - i].copy()
    fo = min(len(sig), int(0.04 * SR)); sig[len(sig) - fo:] *= np.linspace(1, 0, fo) ** 2   # no clicks at note ends
    fi = min(len(sig), int(0.0015 * SR)); sig[:fi] *= np.linspace(0, 1, fi)
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[0, i:i + len(sig)] += sig * gain * l * 1.414
    buf[1, i:i + len(sig)] += sig * gain * r * 1.414


def fft_filter(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); m = np.ones_like(f)
    if lo: m *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi: m *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X * m, len(x))


def stft_sweep(x, centers, q=1.2, win=2048, hop=512):
    """band-pass x with a centre frequency that moves (centers: array per hop) - for whooshes and risers"""
    w = np.hanning(win); out = np.zeros(len(x) + win); norm = np.zeros(len(x) + win)
    f = np.fft.rfftfreq(win, 1 / SR)
    for k, i in enumerate(range(0, len(x) - win, hop)):
        c = centers[min(k, len(centers) - 1)]
        m = np.exp(-0.5 * (np.log2(np.maximum(f, 1) / c) / q) ** 2)
        seg = np.fft.irfft(np.fft.rfft(x[i:i + win] * w) * m, win)
        out[i:i + win] += seg * w; norm[i:i + win] += w * w
    return out[:len(x)] / np.maximum(norm[:len(x)], 1e-3)


def reverb_ir(sec=2.8, decay=2.6, bright=6000):
    n = int(sec * SR); t = np.arange(n) / SR
    ir = np.zeros((2, n))
    for c in range(2):
        noise = rng.standard_normal(n)
        noise = fft_filter(noise, lo=200, hi=bright)
        ir[c] = noise * np.exp(-t * decay * 2.3 / sec * 2)
        ir[c, : int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))


def convolve(x, ir):
    n = len(x) + ir.shape[1]; N = 1 << (n - 1).bit_length()
    X = np.fft.rfft(x, N)
    return np.stack([np.fft.irfft(X * np.fft.rfft(ir[c], N), N)[:len(x)] for c in range(2)])


# ---------------------------------------------------------------- instruments
def pad_voice(freqs, dur, bright=0.35):
    """warm pad: detuned saw-ish additive partials, slow attack"""
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f0 in freqs:
        for det in (-0.07, 0.0, 0.06):
            f = f0 * 2 ** (det / 12)
            ph = rng.uniform(0, 2 * np.pi)
            for h in range(1, 9):
                if f * h > 9000: break
                s += np.sin(2 * np.pi * f * h * t + ph * h) * (bright ** (h - 1)) / h
    lfo = 1 + 0.08 * np.sin(2 * np.pi * 0.23 * t + rng.uniform(0, 6))
    return s * lfo * env_adsr(n, min(1.6, dur * 0.4), 0.5, 0.85, min(1.8, dur * 0.4)) / (len(freqs) * 3)


def pluck(f, dur=1.6, bright=1.0):
    """soft piano-like pluck: inharmonic-ish partials with faster decay up high, hammer thump"""
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for h in range(1, 10):
        fh = f * h * (1 + 0.0004 * h * h)
        if fh > 12000: break
        s += np.sin(2 * np.pi * fh * t) * np.exp(-t * (1.6 + 1.1 * h * bright)) / (h ** 1.15)
    s *= 1 - np.exp(-t * 600)
    return s * 0.5


def bell(f, dur=3.0):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * r * t) * a * np.exp(-t * d) for r, a, d in ((1, 1, 1.2), (2.76, .45, 2.2), (5.4, .25, 3.5), (8.93, .12, 5), (0.5, .3, .9)))
    return s * (1 - np.exp(-t * 900)) * 0.35


def kick(dur=0.45):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 46 + 70 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5) * 0.9


def boom(dur=3.5):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 34 + 60 * np.exp(-t * 5)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.3)
    nz = fft_filter(rng.standard_normal(n), hi=900) * np.exp(-t * 4) * 0.25
    return (s + nz) * (1 - np.exp(-t * 300))


def hat(dur=0.09, open_=False):
    n = int((0.35 if open_ else dur) * SR); t = np.arange(n) / SR
    s = fft_filter(rng.standard_normal(n), lo=7000, hi=13000) * np.exp(-t * (14 if open_ else 55))
    return s * 0.35


def shaker(dur=0.16):
    n = int(dur * SR); t = np.arange(n) / SR
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return fft_filter(rng.standard_normal(n), lo=4500, hi=12000) * e * 0.22


def sleigh(dur=0.25):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for _ in range(6):
        f = rng.uniform(5200, 8800); s += np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t * rng.uniform(18, 30))
    return s * 0.08 + hat(dur) * 0.4


def whoosh(dur=0.9, up=True, gain=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    hops = n // 512 + 2
    k = np.linspace(0, 1, hops)
    c = (300 * (7000 / 300) ** k) if up else (5000 * (400 / 5000) ** k)
    s = stft_sweep(x, c, q=0.9)
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.6
    return s * e * 0.5 * gain


def riser(dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    k = np.linspace(0, 1, n // 512 + 2)
    s = stft_sweep(x, 200 * (6000 / 200) ** (k ** 1.6), q=1.4)
    e = (t / dur) ** 2.2
    tone = np.sin(2 * np.pi * np.cumsum(110 * 2 ** (2 * (t / dur) ** 2)) / SR) * e * 0.15
    return (s * e * 0.6 + tone) * np.minimum(1, (dur - t) / 0.02)


# ---------------------------------------------------------------- the score
def compose():
    T, starts, total = timeline()
    total += 0.6
    N = int(total * SR)
    dry = np.zeros((2, N)); wet = np.zeros((2, N)); sfx = np.zeros((2, N))
    bpm = 84; beat = 60 / bpm; bar = 4 * beat

    t_logo = T['opening'] + 2.6          # the logo lands about here in the real opening footage
    t_groove = T['tagline']
    t_end = T['end']
    t_xmas, t_plus, t_cred = T.get('christmas', t_end), T.get('plus', t_end), T.get('credits', t_end + 2.2)

    # 1. the wild: low drone + dark pad (B minor), heartbeat pulses, riser into the logo
    for f, g in ((midi(35), .55), (midi(47), .3)):
        n = int(t_logo * SR); tt = np.arange(n) / SR
        d = np.sin(2 * np.pi * f * tt) * g * np.minimum(1, tt / 3.0)
        place(dry, d * 0.35, 0)
    place(wet, pad_voice([midi(59), midi(62), midi(66), midi(73)], t_logo + 1.0, bright=.25), 0.0, .55)
    for k in range(int((t_logo - 1.5) / (beat * 2))):
        tk = 1.0 + k * beat * 2
        place(dry, kick(.5) * .45, tk); place(dry, kick(.4) * .25, tk + 0.28)
    for i, (sid, ts) in enumerate(starts[:2]):
        pass
    # photo changes in the wild section: a soft pluck motif each new photo
    motif = [71, 74, 76, 78, 81]
    for i in range(5):
        tk = 0.2 + i * (T['opening'] - 0.2) / 5
        place(wet, pluck(midi(motif[i]), 2.5, .8), tk, .32, pan=(-.4 + .2 * i))
    place(sfx, riser(3.2), t_logo - 3.2, .32)

    # 2. the logo: boom + bell bloom on D major, pad opens up
    place(dry, boom(4.0), t_logo, .9)
    for i, n_ in enumerate([74, 78, 81, 86, 90]):
        place(wet, bell(midi(n_), 4.5), t_logo + i * 0.06, .30, pan=(-.5 + .25 * i))
    place(wet, pad_voice([midi(50), midi(57), midi(62), midi(66), midi(69)], t_groove - t_logo + 1.5, bright=.35), t_logo, .7)

    # 3. the groove under the features: D - A - Bm - G, two bars each
    prog = [(50, [62, 66, 69, 74]), (45, [61, 64, 69, 73]), (47, [62, 66, 71, 74]), (43, [62, 67, 71, 74])]
    arp = [0, 1, 2, 3, 2, 1, 3, 2]
    t = t_groove - 0.3; ci = 0
    while t < t_end + 0.2:
        root, ch = prog[ci % 4]; seg = 2 * bar
        xmas = t_xmas - 0.2 <= t < t_plus + 2
        place(wet, pad_voice([midi(n) for n in ch[:3]] + [midi(root + 12)], seg + 0.8, bright=.3), t, .42)
        # bass
        for bt in range(8):
            tb = t + bt * beat
            if bt % 2 == 0:
                place(dry, pluck(midi(root - 12), 1.2, 1.8) * 1.2, tb, .55)
        # piano arpeggio in 8ths (sparser in the first two bars)
        for k in range(16):
            tk = t + k * beat / 2
            if t < t_groove + bar and k % 2: continue
            note = ch[arp[k % 8]] + (12 if k % 8 == 6 and ci % 2 else 0)
            place(wet, pluck(midi(note), 1.4), tk, .16 + (.05 if k % 4 == 0 else 0), pan=.3 * np.sin(k))
        # drums (from the second pass)
        if t > t_groove + 1.5:
            for bt in range(8):
                tb = t + bt * beat
                if bt % 4 in (0, 2) and not (bt == 6 and ci % 2): place(dry, kick(), tb, .5)
                place(dry, shaker(), tb + beat / 2, .55 if not xmas else .3, pan=.25)
                if bt % 4 == 2: place(wet, hat(open_=True), tb, .22, pan=-.2)
        if xmas:
            for k in range(16):
                place(wet, sleigh(), t + k * beat / 2 + 0.01, .9 if k % 2 == 0 else .55, pan=.4)
            mel = [86, 85, 83, 81, 83, 85, 86, 90]
            for k, m in enumerate(mel):
                place(wet, bell(midi(m), 2.0), t + k * beat, .12, pan=-.3)
        t += seg; ci += 1

    # 4. resolve: D major, bells, long tail
    place(wet, pad_voice([midi(50), midi(57), midi(62), midi(66), midi(69), midi(74)], total - t_end + 0.5, bright=.3), t_end - 0.1, .75)
    place(dry, boom(3.0), t_end, .45)
    for i, n_ in enumerate([62, 66, 69, 74, 78]):
        place(wet, bell(midi(n_), 5.0), t_end + i * 0.12, .22, pan=(-.4 + .2 * i))
    for i, n_ in enumerate([74, 69, 66, 62]):
        place(wet, pluck(midi(n_), 3), t_cred + 0.3 + i * 0.5, .25)

    # whooshes on the cuts (from the tagline on; the photos have their own pluck motif)
    for i, (sid, ts) in enumerate(starts):
        if i >= 2:
            place(sfx, whoosh(0.8, up=(i % 2 == 0), gain=0.8 if sid not in ('end', 'credits') else 0.5), ts - 0.4 + 0.25, .5, pan=(.3 if i % 2 else -.3))

    # mix: reverb on the wet bus, gentle bus glue, fades
    ir = reverb_ir()
    mono = wet.mean(axis=0)
    rv = convolve(mono, ir)
    mix = dry + wet * 0.65 + rv * 0.55
    # soft low cut + gentle saturation
    for c in range(2): mix[c] = fft_filter(mix[c], lo=28)
    mix = np.tanh(mix * 0.9) / 0.9
    fade_in = int(0.8 * SR); mix[:, :fade_in] *= np.linspace(0, 1, fade_in)
    tail = int(2.5 * SR); mix[:, -tail:] *= np.linspace(1, 0, tail) ** 1.5
    sx = sfx.copy(); sx[:, -tail:] *= np.linspace(1, 0, tail)
    return mix, sx, total


def write_wav(path, x):
    x = x / max(1e-9, np.abs(x).max()) * 0.89
    pcm = (np.clip(x.T, -1, 1) * 32767).astype('<i2')
    import wave
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    if len(sys.argv) > 2: TL_PATH = os.path.abspath(sys.argv[2])   # another timeline (e.g. timeline-short.json)
    os.makedirs(out, exist_ok=True)
    mix, sfx, total = compose()
    write_wav(os.path.join(out, 'music.wav'), mix)
    write_wav(os.path.join(out, 'sfx.wav'), sfx)
    print('music %.1fs written to %s' % (total, out))
