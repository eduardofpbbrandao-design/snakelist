#!/usr/bin/env python3
"""v7.05 Sightings "Music from its home": ORIGINAL short pieces for the music regions that have no checked, freely licensed
recording yet (Eduardo, 12 Dec 2026: "add music for all regions no matter what").

These are NOT traditional recordings and are never labelled as such. Each one is a new piece written for SnakeList by this
script (synthesised instruments, no samples, no AI model), using a scale, rhythm and instrument sounds that are *inspired by*
a well-known tradition of that region. In the player they say "Original SnakeList music inspired by <region>'s traditions",
and tools/build_music.py stores what each piece is inspired by. Free to use: SnakeList releases them under CC0.

Run:  python3 tools/compose_music.py [region-id ...]     (needs numpy, scipy and ffmpeg; writes sightings/music/<id>-original.mp3)
The same seed always gives the same piece, so the files can be rebuilt exactly.
"""
import os, subprocess, sys, tempfile, wave
import numpy as np
from scipy.signal import lfilter, butter, fftconvolve

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 32000
DUR = 60.0


# ----------------------------------------------------------------------------------------------- instruments
def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def env_ad(n, att, dec):
    t = np.arange(n) / SR
    a = np.clip(t / max(att, 1e-4), 0, 1)
    return a * np.exp(-t / dec)


def pluck(f, dur, bright=0.5, rng=None, decay=0.996):
    """Karplus-Strong string (kora, oud, valiha, charango, dombra, guzheng, krar)."""
    rng = rng or np.random.default_rng(1)
    n = int(dur * SR); p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    buf = lfilter([bright, 1 - bright], [1], buf)  # softer pick
    # y[k] = x[k] + decay/2 * (y[k-p] + y[k-p-1]): the delay-line loop as one recursive filter
    x = np.zeros(n); x[:p] = buf[: min(p, n)]
    a = np.zeros(p + 2); a[0] = 1; a[p] = a[p + 1] = -decay * 0.5
    out = lfilter([1.0], a, x)
    fade = min(n, int(0.03 * SR)); out[-fade:] *= np.linspace(1, 0, fade)
    return out


def mallet(f, dur, partials=((1, 1.0), (3.9, 0.35), (9.8, 0.12)), dec=0.6, buzz=0.0, rng=None):
    """Struck bar (balafon, marimba, mbira, steel pan with other partials)."""
    n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    for r, a in partials:
        if f * r > SR / 2.2: continue
        out += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (dec / (1 + 0.6 * (r - 1))))
    out *= np.clip(t / 0.002, 0, 1)
    if buzz:  # the balafon's gourd membrane / mbira's bottle-caps: a little rattling noise that follows the note
        rng = rng or np.random.default_rng(2)
        nz = lfilter(*butter(2, [1500 / (SR / 2), 5000 / (SR / 2)], "band"), rng.standard_normal(n))
        out += buzz * nz * np.exp(-t / (dec * 0.5)) * (0.5 + 0.5 * np.sin(2 * np.pi * f * t))
    return out


def flute(f, dur, breath=0.08, vib=5.0, depth=0.004, rng=None, att=0.06, h2=0.25):
    """Breathy flute (quena, panpipes, bansuri)."""
    rng = rng or np.random.default_rng(3)
    n = int(dur * SR); t = np.arange(n) / SR
    vibr = 1 + depth * np.sin(2 * np.pi * vib * t) * np.clip((t - 0.15) / 0.3, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vibr) / SR
    tone = np.sin(ph) + h2 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)
    nz = lfilter(*butter(2, [min(0.95, f * 0.8 / (SR / 2)), min(0.98, f * 3 / (SR / 2))], "band"), rng.standard_normal(n))
    e = np.clip(t / att, 0, 1) * np.clip((dur - t) / 0.08, 0, 1)
    return (tone + breath * 6 * nz) * e


def bowed(f, dur, vib=5.5, rng=None):
    """A soft bowed / sung line (morin khuur-ish, fiddle) - saw wave through a gentle low-pass."""
    n = int(dur * SR); t = np.arange(n) / SR
    ph = np.cumsum(f * (1 + 0.006 * np.sin(2 * np.pi * vib * t) * np.clip((t - 0.2) / 0.3, 0, 1))) / SR
    saw = 2 * (ph % 1) - 1
    b, a = butter(2, min(0.9, f * 5 / (SR / 2)))
    e = np.clip(t / 0.12, 0, 1) * np.clip((dur - t) / 0.12, 0, 1)
    return lfilter(b, a, saw) * e


def drum(kind, rng=None):
    rng = rng or np.random.default_rng(4)
    if kind == "bass":   # djembe bass / doum / surdo
        n = int(0.5 * SR); t = np.arange(n) / SR
        f = 70 + 60 * np.exp(-t / 0.03)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18)
    if kind == "tone":   # open hand tone
        n = int(0.3 * SR); t = np.arange(n) / SR
        f = 220 + 80 * np.exp(-t / 0.01)
        nz = lfilter(*butter(2, [400 / (SR / 2), 2500 / (SR / 2)], "band"), rng.standard_normal(n))
        return (0.8 * np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * nz) * np.exp(-t / 0.07)
    if kind == "slap":   # slap / tek
        n = int(0.15 * SR); t = np.arange(n) / SR
        nz = lfilter(*butter(2, [1200 / (SR / 2), 7000 / (SR / 2)], "band"), rng.standard_normal(n))
        return nz * np.exp(-t / 0.03)
    if kind == "shaker":  # hosho, maracas, ganza
        n = int(0.12 * SR); t = np.arange(n) / SR
        nz = lfilter(*butter(2, 5000 / (SR / 2), "high"), rng.standard_normal(n))
        return 0.5 * nz * np.clip(t / 0.015, 0, 1) * np.exp(-t / 0.035)
    if kind == "click":  # clapsticks, claves, bell
        n = int(0.12 * SR); t = np.arange(n) / SR
        return (np.sin(2 * np.pi * 2300 * t) + 0.5 * np.sin(2 * np.pi * 3400 * t)) * np.exp(-t / 0.02)
    if kind == "log":    # slit / log drum
        n = int(0.5 * SR); t = np.arange(n) / SR
        return (np.sin(2 * np.pi * 180 * t) + 0.4 * np.sin(2 * np.pi * 410 * t)) * np.exp(-t / 0.12)
    if kind == "gong":
        n = int(3.0 * SR); t = np.arange(n) / SR
        return sum(a * np.sin(2 * np.pi * 98 * r * t) for r, a in ((1, 1), (2.01, .4), (2.76, .3), (4.1, .15))) * np.exp(-t / 1.2) * np.clip(t / 0.01, 0, 1)
    raise ValueError(kind)


def drone(fs, dur, kind="tanpura", rng=None):
    n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    if kind == "didge":  # a low drone whose mouth-shape (formant) moves, with breath pulses
        f0 = fs[0]
        ph = np.cumsum(f0 * (1 + 0.003 * np.sin(2 * np.pi * 0.3 * t))) / SR
        saw = 2 * (ph % 1) - 1
        res = np.zeros(n)
        for c in (1, 2):
            lfo = 0.5 + 0.5 * np.sin(2 * np.pi * (0.9 + 0.4 * c) * t + c)
            fc = 250 + 900 * lfo
            # time-varying band-pass, processed in blocks
            blk = 512
            for s in range(0, n, blk):
                b, a = butter(2, [max(60, fc[s] * 0.8) / (SR / 2), min(0.95, fc[s] * 1.25 / (SR / 2))], "band")
                res[s:s + blk] += lfilter(b, a, saw[s:s + blk])
        out = 0.6 * saw * 0.25 + res
        return out
    for i, f in enumerate(fs):  # tanpura-like: each string plucked again and again, long and buzzy
        per = 2.4; k = 0
        while k * per < dur:
            st = int((k * per + i * per / len(fs)) * SR)
            if st >= n: break
            s = mallet(f, min(per * 1.6, dur - st / SR), partials=((1, 1), (2, .6), (3, .45), (4, .3), (5, .2), (6, .12)), dec=1.6)
            out[st:st + len(s)] += s[: n - st]
            k += 1
    return out


def reverb(x, wet=0.25, size=1.6, rng=None):
    rng = rng or np.random.default_rng(9)
    n = int(size * SR); t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t / (size / 5))
    ir = lfilter(*butter(1, 4500 / (SR / 2)), ir)
    ir /= np.sqrt(np.sum(ir ** 2))
    y = fftconvolve(x, ir)[: len(x)]
    return (1 - wet) * x + wet * y


# ----------------------------------------------------------------------------------------------- composition helpers
class Track:
    def __init__(self, dur=DUR):
        self.n = int(dur * SR); self.buf = np.zeros(self.n + SR * 4)

    def add(self, t, s, g=1.0):
        st = int(t * SR)
        if st >= self.n: return
        e = min(len(self.buf), st + len(s)); self.buf[st:e] += g * s[: e - st]


def melody(rng, scale, bars, notes_per_bar, lo=0, hi=None, rest=0.15, start=None):
    """A phrase: a gentle random walk on the scale (mostly steps, some leaps), ending on the home note."""
    hi = len(scale) - 1 if hi is None else hi
    idx = start if start is not None else (lo + hi) // 2
    out = []
    total = bars * notes_per_bar
    for k in range(total):
        if k == total - 1:
            idx = min(range(lo, hi + 1), key=lambda j: (scale[j] % 12 != scale[0] % 12, abs(j - idx)))
        else:
            step = rng.choice([-2, -1, -1, 0, 1, 1, 2, 3, -3], p=[.08, .25, .1, .08, .25, .1, .08, .03, .03])
            idx = int(np.clip(idx + step, lo, hi))
        out.append(None if (rng.random() < rest and k % notes_per_bar and k != total - 1) else scale[idx])
    return out


def norm_and_write(x, path, fade_in=1.5, fade_out=4.0):
    n = int(DUR * SR); x = x[:n].copy()
    x -= np.mean(x)
    fi = int(fade_in * SR); fo = int(fade_out * SR)
    x[:fi] *= np.linspace(0, 1, fi) ** 2; x[-fo:] *= np.linspace(1, 0, fo) ** 1.5
    pk = np.max(np.abs(x)) or 1
    x = np.tanh(1.2 * x / pk) / np.tanh(1.2) * 0.89  # soft limit
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, "a.wav")
        with wave.open(w, "wb") as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
            f.writeframes((x * 32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", w, "-af", "loudnorm=I=-18:TP=-2:LRA=11", "-ar", "44100", "-ac", "1",
                        "-codec:a", "libmp3lame", "-b:a", "64k", "-metadata", "title=" + os.path.basename(path),
                        "-metadata", "artist=SnakeList (original music)", "-metadata", "copyright=CC0 1.0", path], check=True)


# ----------------------------------------------------------------------------------------------- the pieces
def piece(rid):
    rng = np.random.default_rng(abs(hash(rid)) % 2 ** 32 if False else sum(map(ord, rid)) * 7919)
    T = Track()
    R = lambda: np.random.default_rng(int(rng.integers(1 << 30)))

    def play_line(line, t0, step, inst, g=1.0, oct_=0, length=None):
        for k, m in enumerate(line):
            if m is None: continue
            T.add(t0 + k * step, inst(hz(m + oct_), length or step * 2.2), g)

    def groove(pattern, beat, t0, t1, kit, g=1.0):
        # pattern: list of (position-in-beats, kind, gain) repeating every len-beats
        L = pattern[0]; t = t0
        while t < t1:
            for pos, kind, gg in pattern[1:]:
                tt = t + pos * beat
                if tt < t1: T.add(tt + rng.normal(0, 0.004), kit[kind], g * gg * (0.85 + 0.3 * rng.random()))
            t += L * beat

    kit = {k: drum(k, R()) for k in ("bass", "tone", "slap", "shaker", "click", "log", "gong")}
    END = 53.0  # the last phrase starts by here, so the tune runs through to the fade-out
    cache = {}

    def phrase(ph, make):
        # a little song form - A B A C A B ... - so the tune comes back instead of wandering
        k = [0, 1, 0, 2][ph % 4]
        if k not in cache: cache[k] = make()
        return cache[k]

    if rid == "west-africa":
        # balafon and kora-like strings over a 12/8 djembe groove; a 5-note scale
        sc = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81]
        beat = 60 / 108 / 3  # eighth notes of 12/8
        groove([12, (0, "bass", 1), (3, "tone", .6), (5, "tone", .5), (6, "slap", .5), (8, "tone", .6), (9, "slap", .55), (11, "tone", .5)], beat, 1.5, 58, kit, .5)
        groove([12, (0, "click", .35), (2, "click", .3), (4, "click", .35), (5, "click", .3), (7, "click", .35), (9, "click", .3), (11, "click", .3)], beat, 6, 58, kit, .25)
        bal = lambda f, d: mallet(f, d, partials=((1, 1), (4, .3), (10, .08)), dec=0.35, buzz=0.25, rng=R())
        kora = lambda f, d: pluck(f, 1.6, bright=0.4, rng=R(), decay=0.997)
        ost = [sc[0], sc[2], sc[4], sc[2], sc[3], sc[2], sc[0], sc[2], sc[4], sc[5], sc[4], sc[2]]
        t = 1.5
        while t < 58:
            play_line(ost, t, beat, kora, .45, -12, 1.4); t += 12 * beat
        t = 7.0
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 12, lo=2, hi=10, rest=.35))
            play_line(line, t, beat, bal, .55); t += 24 * beat + (2 * beat if ph % 2 else 0)
        return reverb(T.buf, .18, 1.2)

    if rid == "central-africa":
        # interlocking likembe (thumb piano) parts and a log drum, like the forest music of the Congo basin
        sc = [60, 62, 65, 67, 69, 72, 74, 77, 79]
        beat = 60 / 120 / 2
        lik = lambda f, d: mallet(f, d, partials=((1, 1), (5.4, .2)), dec=0.5, buzz=0.35, rng=R())
        a = [sc[0], None, sc[2], sc[4], None, sc[2], sc[3], None]
        b = [None, sc[5], None, sc[6], sc[5], None, sc[7], sc[6]]
        t = 1.0
        while t < 58:
            play_line(a, t, beat, lik, .55); play_line(b, t, beat, lik, .45)
            t += 8 * beat
        groove([8, (0, "log", 1), (3, "log", .7), (6, "log", .8)], beat, 9, 57, kit, .5)
        groove([4, (0, "shaker", .8), (1, "shaker", .4), (2, "shaker", .7), (3, "shaker", .4)], beat, 17, 57, kit, .35)
        t = 25
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 8, lo=3, hi=8, rest=.4))
            play_line(line, t, beat * 2, lambda f, d: flute(f, d, breath=.1, rng=R(), h2=.1), .25); t += 32 * beat * 2 / 2
        return reverb(T.buf, .25, 1.6)

    if rid == "east-africa":
        # a krar-like lyre in the Ethiopian tizita mood (5 notes), with a kebero-like hand drum
        sc = [57, 59, 60, 64, 65, 69, 71, 72, 76, 77]
        beat = 60 / 84 / 2
        krar = lambda f, d: pluck(f, 1.8, bright=0.3, rng=R(), decay=0.998)
        groove([8, (0, "bass", 1), (3, "tone", .6), (4, "bass", .7), (6, "tone", .6), (7, "slap", .4)], beat, 2, 58, kit, .45)
        t = 2
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 8, lo=0, hi=9, rest=.25))
            play_line(line, t, beat, krar, .6)
            play_line([line[0]] + [None] * 7 + [line[8]], t, beat, krar, .35, -12)
            t += 16 * beat
        return reverb(T.buf, .22, 1.4)

    if rid == "southern-africa":
        # an mbira-like thumb piano with interlocking left and right hands, and a hosho-like shaker (Zimbabwe)
        sc = [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72]
        beat = 60 / 132 / 3
        mb = lambda f, d: mallet(f, d, partials=((1, 1), (3.1, .12), (6.2, .05)), dec=0.9, buzz=0.3, rng=R())
        cyc = [[0, 4, 2], [0, 4, 2], [1, 5, 3], [1, 5, 3], [2, 6, 4], [2, 6, 4], [0, 4, 7], [0, 5, 7]]
        t = 1.0; k = 0
        while t < 58:
            ch = cyc[k % 8]
            T.add(t, mb(hz(sc[ch[0]]), 1.5), .5); T.add(t + beat, mb(hz(sc[ch[1]] + 12), 1.2), .35); T.add(t + 2 * beat, mb(hz(sc[ch[2]] + 12), 1.2), .4)
            t += 3 * beat; k += 1
        groove([3, (0, "shaker", .9), (1, "shaker", .5), (2, "shaker", .6)], beat, 9, 58, kit, .35)
        return reverb(T.buf, .22, 1.5)

    if rid == "madagascar":
        # a valiha-like tube zither in a lively 6/8 with a rattle
        sc = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79]
        beat = 60 / 138 / 3
        val = lambda f, d: pluck(f, 1.2, bright=0.6, rng=R(), decay=0.995)
        groove([6, (0, "bass", .8), (3, "tone", .6), (5, "slap", .3)], beat, 3, 58, kit, .4)
        groove([3, (0, "shaker", .8), (1, "shaker", .4), (2, "shaker", .5)], beat, 3, 58, kit, .3)
        t = 3
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 6, lo=2, hi=11, rest=.2))
            play_line(line, t, beat, val, .5)
            play_line([(m - 3 if m else None) for m in line], t, beat, val, .3)  # parallel thirds-ish
            play_line([sc[0] - 12, None, None, sc[4] - 12, None, None, sc[3] - 12, None, None, sc[4] - 12, None, None], t, beat, val, .4)
            t += 12 * beat
        return reverb(T.buf, .2, 1.2)

    if rid == "north-africa-middle-east":
        # an oud-like lute in maqam Hijaz over a drone, with a darbuka-like drum (doum-tek rhythm, maqsum)
        sc = [62, 63, 66, 67, 69, 70, 72, 74, 75, 78]
        beat = 60 / 96 / 2
        oud = lambda f, d: pluck(f, 1.5, bright=0.45, rng=R(), decay=0.996)
        T.add(0.5, drone([hz(50), hz(57)], 59, rng=R()) * 0.18)
        groove([8, (0, "bass", 1), (1, "slap", .5), (3, "slap", .55), (4, "bass", .8), (6, "slap", .55)], beat, 12, 58, kit, .45)
        t = 1.0
        for ph in range(2):  # a free, slow opening (taqsim)
            line = melody(rng, sc, 1, 7, lo=0, hi=6, rest=.1, start=0)
            for k, m in enumerate(line):
                if m: T.add(t + k * 0.6 + rng.random() * .1, oud(hz(m), 1), .6)
            t += 5
        t = 12
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 8, lo=0, hi=9, rest=.2))
            play_line(line, t, beat, oud, .6)
            if ph % 2: play_line(line, t + 0.003, beat, oud, .25, -12)
            t += 16 * beat
        return reverb(T.buf, .28, 1.8)

    if rid == "east-asia":
        # a guzheng-like zither in a five-note scale, with soft bamboo flute and a temple bell
        sc = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83]
        beat = 60 / 72 / 2
        zh = lambda f, d: pluck(f, 2.2, bright=0.55, rng=R(), decay=0.998)
        T.add(0.3, kit["gong"], .5); T.add(29.8, kit["gong"], .4)
        t = 1.5
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 8, lo=1, hi=9, rest=.25))
            play_line(line, t, beat, zh, .55)
            T.add(t, zh(hz(sc[0] - 12), 2), .4); T.add(t + 8 * beat, zh(hz(sc[3] - 12), 2), .35)
            if ph in (2, 3, 5):
                fl = melody(rng, sc, 1, 4, lo=4, hi=9, rest=.1)
                play_line(fl, t + beat, beat * 4, lambda f, d: flute(f, d, breath=.12, rng=R()), .22, 0, beat * 3.8)
            # a falling glissando at the end of some phrases (a zither gesture)
            if ph % 3 == 2:
                for k, j in enumerate(range(9, 2, -1)): T.add(t + 16 * beat - 0.5 + k * 0.05, zh(hz(sc[j]), 1), .25)
            t += 16 * beat
        return reverb(T.buf, .3, 2.0)

    if rid == "australia":
        # a didgeridoo-like drone with clapsticks (in respect of the yidaki of Arnhem Land; not a traditional song)
        T.add(0.0, drone([hz(38)], 59.5, "didge", rng=R()), .55)
        beat = 60 / 116
        groove([4, (0, "click", 1), (1, "click", .8), (2, "click", .9), (3, "click", .8)], beat, 8, 50, kit, .45)
        groove([4, (0, "click", 1), (0.5, "click", .6), (1, "click", .9), (2, "click", .9), (2.5, "click", .6), (3, "click", .8)], beat, 50, 58, kit, .45)
        # breath "toots" (an overblown higher note) every so often
        for t in np.arange(12, 56, 7.5):
            T.add(t, bowed(hz(50), .35), .25)
        return reverb(T.buf, .15, 1.0)

    if rid == "pacific":
        # bamboo panpipes playing in pairs (as Solomon Islands panpipe bands do) over slit drums
        sc = [62, 64, 66, 69, 71, 74, 76, 78, 81]
        beat = 60 / 104 / 2
        pp = lambda f, d: flute(f, d, breath=.14, vib=0, depth=0, rng=R(), att=.03, h2=.15)
        groove([8, (0, "log", 1), (2, "log", .6), (3, "log", .7), (5, "log", .8), (6, "log", .6)], beat, 1, 58, kit, .5)
        t = 5
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 8, lo=2, hi=8, rest=.2))
            play_line(line, t, beat, pp, .4, 0, beat * 1.3)
            play_line([(sc[max(0, sc.index(m) - 2)] if m else None) for m in line], t, beat, pp, .3, 0, beat * 1.3)
            t += 16 * beat + beat * 2
        return reverb(T.buf, .22, 1.4)

    if rid == "mexico-central-america":
        # a marimba band (Guatemala and Chiapas) in a swinging 3/4, bass, melody and chords on the bars
        sc = [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74, 76, 79]
        beat = 60 / 168
        mar = lambda f, d: mallet(f, d, partials=((1, 1), (4, .25), (10, .06)), dec=0.5, rng=R())
        roll = lambda f, d: sum(mallet(f, d, dec=.25) * 0.5 for _ in range(1)) if False else mallet(f, d, dec=.35)
        chords = [(55, 59, 62), (62, 66, 69), (62, 66, 69), (55, 59, 62), (60, 64, 67), (55, 59, 62), (62, 66, 69), (55, 59, 62)]
        t = 1.0; k = 0
        while t < 57.5:
            c = chords[k % 8]
            T.add(t, mar(hz(c[0] - 12), 1.2), .55)
            for j in (1, 2): T.add(t + j * beat, mar(hz(c[1]), .6), .3); T.add(t + j * beat, mar(hz(c[2]), .6), .3)
            t += 3 * beat; k += 1
        t = 1.0 + 12 * beat
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 4, 6, lo=5, hi=13, rest=.12))
            for k2, m in enumerate(line):
                if m:  # the marimba's roll on longer notes, tremolo
                    st = t + k2 * beat / 2
                    T.add(st, mar(hz(m), .5), .45); T.add(st, mar(hz(m - 3 if m - 3 in sc else m - 4), .5), .25)
            t += 12 * beat
        return reverb(T.buf, .18, 1.2)

    if rid == "caribbean":
        # steel pans (Trinidad and Tobago) in a calypso groove
        sc = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79]
        beat = 60 / 112 / 2
        pan = lambda f, d: mallet(f, d, partials=((1, 1), (2, .5), (3, .18), (4.02, .1)), dec=0.55, rng=R())
        groove([8, (0, "bass", 1), (3, "bass", .7), (4, "bass", .9), (6, "tone", .5)], beat, 1, 58, kit, .45)
        groove([8, (0, "click", .5), (3, "click", .5), (6, "click", .5), (10, "click", .5), (12, "click", .5)][:4] + [], beat, 5, 58, kit, .25)
        groove([2, (0, "shaker", .7), (1, "shaker", .4)], beat, 5, 58, kit, .3)
        prog = [(60, 64, 67), (65, 69, 72), (67, 71, 74), (60, 64, 67)]
        t = 1.0; k = 0
        while t < 57.5:
            c = prog[(k // 2) % 4]
            for j in (1, 3, 5, 7): [T.add(t + j * beat, pan(hz(m - 12), .5), .18) for m in c]
            t += 8 * beat; k += 1
        t = 5.0
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 8, lo=2, hi=11, rest=.2))
            for k2, m in enumerate(line):
                if m: T.add(t + k2 * beat, pan(hz(m), .9), .5); T.add(t + k2 * beat + beat / 2, pan(hz(m), .5), .15)
            t += 16 * beat
        return reverb(T.buf, .2, 1.3)

    if rid == "andes":
        # quena and panpipes (siku) with a strummed charango in a huayno rhythm, in a minor five-note scale
        sc = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79]
        beat = 60 / 100 / 2
        qn = lambda f, d: flute(f, d, breath=.1, vib=5.5, depth=.006, rng=R())
        ch = lambda f, d: pluck(f, .9, bright=.7, rng=R(), decay=.993)
        groove([4, (0, "bass", 1), (1.5, "bass", .6), (2, "bass", .9)], beat * 2, 1, 58, kit, .45)
        chords = [(57, 64, 69), (57, 64, 69), (55, 62, 67), (60, 64, 67), (57, 64, 69), (52, 59, 64), (57, 64, 69), (57, 64, 69)]
        t = 1.0; k = 0
        while t < 57.5:
            c = chords[k % 8]
            for j, g in ((0, .45), (1.5, .3), (2, .4), (3, .3)):
                for q, m in enumerate(c): T.add(t + j * beat + q * 0.012, ch(hz(m), .9), g * .4)
            t += 4 * beat; k += 1
        t = 5.0
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 8, lo=3, hi=9, rest=.15))
            play_line(line, t, beat, qn, .3, 0, beat * 1.05)
            t += 16 * beat
        return reverb(T.buf, .25, 1.6)

    if rid == "south-america":
        # a berimbau-like bow with a pandeiro-like tambourine and agogo bell (Brazil, capoeira and forro moods), plus a cavaquinho-like strum
        sc = [62, 64, 66, 67, 69, 71, 72, 74, 76, 78, 79]
        beat = 60 / 104 / 4
        def berim(f, d):
            s = pluck(f, .8, bright=.2, rng=R(), decay=.994)
            return s + 0.3 * mallet(f * 2, .8, partials=((1, 1), (2.3, .3)), dec=.15)
        pat = [(0, 45), (2, 45), (4, 47), (8, 45), (10, 45), (12, 47)]
        t = 0.8
        while t < 58:
            for pos, m in pat: T.add(t + pos * beat, berim(hz(m), .6), .55)
            t += 16 * beat
        groove([16, (0, "slap", .6), (2, "shaker", .5), (4, "tone", .5), (6, "shaker", .5), (8, "slap", .6), (10, "shaker", .5), (12, "tone", .6), (14, "shaker", .5)], beat, 8, 58, kit, .35)
        groove([16, (0, "click", .6), (3, "click", .4), (6, "click", .5), (8, "click", .4), (12, "click", .5)], beat, 16, 58, kit, .22)
        cav = lambda f, d: pluck(f, .7, bright=.75, rng=R(), decay=.992)
        t = 16.0
        for ph in range(999):
            if t > END: break
            line = phrase(ph, lambda: melody(rng, sc, 2, 8, lo=3, hi=10, rest=.2))
            play_line(line, t, beat * 2, cav, .45)
            play_line([(m - 4 if m else None) for m in line], t, beat * 2, cav, .25)
            t += 32 * beat
        return reverb(T.buf, .18, 1.2)

    raise SystemExit("no original piece written for " + rid)


ALL = ["west-africa", "central-africa", "east-africa", "southern-africa", "madagascar", "north-africa-middle-east", "east-asia",
       "australia", "pacific", "mexico-central-america", "caribbean", "andes", "south-america"]

if __name__ == "__main__":
    ids = sys.argv[1:] or ALL
    for rid in ids:
        x = piece(rid)
        out = os.path.join(ROOT, "sightings", "music", rid + "-original.mp3")
        norm_and_write(x, out)
        print(rid, os.path.getsize(out), "bytes")
