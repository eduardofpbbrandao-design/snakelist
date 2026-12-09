#!/usr/bin/env python3
"""A small orchestral sampler for the SnakeList film score (tools/video/score.py).

It plays recorded instrument samples from the Versilian Studios Chamber Orchestra 2, Community Edition (VSCO 2 CE,
https://github.com/sgossner/VSCO-2-CE, released under CC0 1.0 - public domain; credited as a courtesy). The samples are
NOT in this repository (about 1 GB): fetch them once into a scratch folder and point VSCO_DIR at it, e.g.

    git clone --depth 1 --filter=blob:none --sparse https://github.com/sgossner/VSCO-2-CE "$VSCO_DIR"
    git -C "$VSCO_DIR" sparse-checkout set --no-cone '/Strings/' '/Keys/Upright Piano/' '/Brass/F Horn/' \
        '/Percussion/' '/Woodwinds/Flute/'

Sample pitches come from the file names (VSCO's octave numbering, checked against measured pitches: see OCT_OFFSET). Notes are pitch-shifted from the nearest sample, given an attack / release
envelope, looped with a crossfade when a note outlasts its sample, and placed on a stereo bus at 48 kHz.
"""
import json, os, re, glob
import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

SR = 48000
VSCO = os.environ.get('VSCO_DIR', '/tmp/claude-0/s/567477170536/scratchpad/dl/vsco')
NOTE = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
rng = np.random.default_rng(7)

# instrument -> (glob, velocity regex, kind) ; kind 'pitched' (measure f0) or 'perc'
INSTR = {
    'violins':  ('Strings/Violin Section/susVib/*.wav', r'_v(\d)', 'pitched'),
    'violas':   ('Strings/Viola Section/susvib/*.wav', r'_v(\d)', 'pitched'),
    'cellos':   ('Strings/Cello Section/susvib/*.wav', r'_v(\d)', 'pitched'),
    'basses':   ('Strings/Solo Contrabass/SusVib/*.wav', r'_v(\d)', 'pitched'),
    'vla_spic': ('Strings/Viola Section/spic/*.wav', r'_v(\d)', 'pitched'),
    'vln_spic': ('Strings/Violin Section/Spic/*.wav', r'_v(\d)', 'pitched'),
    'vc_spic':  ('Strings/Cello Section/spic/*.wav', r'_v(\d)', 'pitched'),
    'vln_pizz': ('Strings/Violin Section/Pizz/*.wav', r'_v(\d)', 'pitched'),
    'vc_pizz':  ('Strings/Cello Section/pizzT/*.wav', r'_v(\d)', 'pitched'),
    'harp':     ('Strings/Harp/*.wav', r'_(mf|f|p)\.', 'pitched'),
    'piano':    ('Keys/Upright Piano/*.wav', r'_dyn(\d)', 'pitched'),
    'horn':     ('Brass/F Horn/sus/*.wav', r'_v(\d)', 'pitched'),
    'flute':    ('Woodwinds/Flute/susvib/*.wav', r'_v(\d)', 'pitched'),
    'glock':    ('Percussion/Glock/*.wav', None, 'pitched'),
    'timp':     ('Percussion/Timpani/Timpani*_Hit_*.wav', r'_v(\d)', 'pitched'),
}
PERC = {
    'bdrum': 'Percussion/BDrumNewhit_v{v}_rr{r}_Sum.wav',        # v 1-7
    'crash': 'Percussion/cymbal-crash1_{v}_rr{r}.wav',           # pp mp mf ff
    'swell': 'Percussion/susCymb1-cresc-{v}_v1.wav',             # Short Median Long
    'sleigh': 'Percussion/Sleighbells_Hit_v1_rr{r}_Mid.wav',
    'tri': 'Percussion/Triangle3-Hit_v{v}_rr{r}_Sum.wav',          # v 1-2
    'tamb': 'Percussion/Tamb1-Shake_v1_rr{r}_Sum.wav',
    'snare': 'Percussion/Snare2-taps_v{v}_rr{r}_Sum.wav',          # v 1-4
    'timproll': 'Percussion/Timpani/Rolls/Timpani{v}_Roll_v{r}_rr1_Sum.wav',
    'gong': 'Percussion/gongHit_{v}.wav',
}

_cache = {}


def load(path):
    if path in _cache: return _cache[path]
    x, sr = sf.read(path, always_2d=True, dtype='float32')
    x = x.T
    if x.shape[0] == 1: x = np.vstack([x, x])
    x = x[:2].astype(np.float64)
    # trim leading silence (keep 2 ms before the onset)
    env = np.abs(x).max(axis=0); th = env.max() * 0.02
    on = int(np.argmax(env > th)); on = max(0, on - int(0.002 * sr))
    x = x[:, on:]
    _cache[path] = (x, sr)
    return _cache[path]


def f0_of(path):
    x, sr = load(path)
    m = x.mean(axis=0)
    n = len(m); a = int(0.25 * n) if n > sr else 0
    seg = m[a:a + min(n - a, int(0.5 * sr))]
    seg = seg - seg.mean()
    if len(seg) < 2048 or np.abs(seg).max() < 1e-4: return None
    seg = seg * np.hanning(len(seg))
    # normalised autocorrelation via FFT, search 25 Hz .. 4.2 kHz
    N = 1 << (2 * len(seg) - 1).bit_length()
    F = np.fft.rfft(seg, N); ac = np.fft.irfft(F * np.conj(F), N)[:len(seg)]
    ac /= ac[0] + 1e-12
    lo, hi = int(sr / 4200), int(sr / 25)
    seg_ac = ac[lo:hi]
    # first peak above 0.85 of the max (avoids octave errors from picking a multiple)
    mx = seg_ac.max(); cand = np.where(seg_ac > 0.85 * mx)[0]
    if not len(cand): return None
    i = cand[0]
    while i + 1 < len(seg_ac) and seg_ac[i + 1] > seg_ac[i]: i += 1
    i += lo
    if 0 < i < len(ac) - 1:   # parabolic refine
        y0, y1, y2 = ac[i - 1], ac[i], ac[i + 1]; d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-12); i = i + d
    f = sr / i
    return f if np.isfinite(f) and 20 < f < 5000 else None


def name_pc(path):
    m = re.search(r'_([A-G]#?)(-?\d)(?=[_.])', os.path.basename(path))
    return (NOTE[m.group(1)], int(m.group(2))) if m else None


# VSCO names notes one octave below scientific pitch (its "C3" is middle C); the harp is named in scientific pitch.
# Checked against the measured pitch of every sample (autocorrelation): violins/violas/flute/horn 100 % at +12.
OCT_OFFSET = {'harp': 0}
# the five timpani hits carry no note names: their pitch, measured from the spectrum (drum 1 = lowest)
TIMP_MIDI = {1: 41.5, 2: 41.6, 3: 44.3, 4: 46.9, 5: 49.3}
_map = None


def mapping():
    """{instr: [(midi, vel_layer, path), ...]}"""
    global _map
    if _map is not None: return _map
    out = {}
    for ins, (pat, vre, kind) in INSTR.items():
        rows = []
        for p in sorted(glob.glob(os.path.join(VSCO, pat))):
            b = os.path.basename(p)
            if ins == 'piano':
                m = re.search(r'_(\d{3})\.wav$', b); midi = 21 + 2 * int(m.group(1))
            elif ins == 'timp':
                midi = TIMP_MIDI[int(re.match(r'Timpani(\d)', b).group(1))]
            else:
                nm = name_pc(p)
                if nm is None: continue
                midi = 12 * (nm[1] + 1) + nm[0] + OCT_OFFSET.get(ins, 12)
            v = 1
            if vre:
                m = re.search(vre, b)
                if m: v = {'p': 1, 'mf': 2, 'f': 3}.get(m.group(1)) or int(m.group(1))
            rows.append((midi, v, p))
        out[ins] = rows
    _map = out
    return out


def pick(ins, midi, vel):
    rows = mapping()[ins]
    if not rows: raise ValueError('no samples for ' + ins)
    best = min(abs(r[0] - midi) for r in rows)
    near = [r for r in rows if abs(r[0] - midi) == best]
    # prefer the sample below/at the note when tied (shifting up a little sounds more natural than down)
    below = [r for r in near if r[0] <= midi]
    near = below or near
    layers = sorted(set(r[1] for r in near))
    want = layers[min(len(layers) - 1, int(vel * len(layers)))]
    cand = [r for r in near if r[1] == want]
    return cand[rng.integers(len(cand))]


def shift(x, sr, semis, out_len=None):
    """resample x (2, n) at sr to 48 kHz, raised by `semis` semitones (linear interpolation, band-limited enough for
    the small shifts used here because the nearest sample is always taken)"""
    step = (sr / SR) * 2 ** (semis / 12)
    n = int((x.shape[1] - 1) / step)
    if out_len is not None: n = min(n, out_len)
    pos = np.arange(n) * step
    i = pos.astype(np.int64); f = pos - i
    return x[:, i] * (1 - f) + x[:, np.minimum(i + 1, x.shape[1] - 1)] * f


def looped(x, need, xf=0.35):
    """extend x (2, n) to `need` samples by crossfading a loop of its steady middle part"""
    if x.shape[1] >= need: return x[:, :need]
    n = x.shape[1]; a, b = int(0.35 * n), int(0.85 * n); L = b - a; X = int(min(xf * SR, L * 0.4))
    out = x[:, :b].copy()
    w = np.linspace(0, 1, X)
    while out.shape[1] < need:
        seg = x[:, a:b].copy()
        tail = out[:, -X:]
        out = np.concatenate([out[:, :-X], tail * (1 - w) + seg[:, :X] * w, seg[:, X:]], axis=1)
    return out[:, :need]


def note(ins, midi, dur, vel=0.7, attack=0.01, release=0.4, gain=1.0):
    """one note: (2, n) array at 48 kHz, `dur` s long (sounding) plus the release tail"""
    m, v, p = pick(ins, midi, vel)
    x, sr = load(p)
    total = int((dur + release) * SR)
    y = shift(x, sr, midi - m)
    y = looped(y, total)
    n = y.shape[1]
    env = np.ones(n)
    A = int(attack * SR)
    if A > 1: env[:A] = np.sin(np.linspace(0, np.pi / 2, A)) ** 2
    D = int(dur * SR)
    if D < n:
        R = n - D; env[D:] *= np.exp(-np.linspace(0, 6, R)) * np.linspace(1, 0, R) ** 0.5
    return y * env * gain * (0.35 + 0.65 * vel)


def perc(name, v=1, r=1, gain=1.0, semis=0.0):
    p = os.path.join(VSCO, PERC[name].format(v=v, r=r))
    x, sr = load(p)
    return shift(x, sr, semis) * gain


class Bus:
    """a stereo track; sends feed the shared reverb"""
    def __init__(self, seconds, pan=0.0, width=1.0, send=0.25, hp=None, lp=None, gain=1.0):
        self.x = np.zeros((2, int(seconds * SR))); self.pan = pan; self.width = width; self.send = send
        self.hp, self.lp, self.gain = hp, lp, gain

    def add(self, sig, t, gain=1.0):
        a = int(round(t * SR)); b = min(self.x.shape[1], a + sig.shape[1])
        if b > a: self.x[:, a:b] += sig[:, :b - a] * gain

    def render(self):
        y = self.x
        if self.hp or self.lp:
            if self.hp and self.lp: sos = butter(2, [self.hp, self.lp], 'bandpass', fs=SR, output='sos')
            elif self.hp: sos = butter(2, self.hp, 'highpass', fs=SR, output='sos')
            else: sos = butter(2, self.lp, 'lowpass', fs=SR, output='sos')
            y = sosfilt(sos, y, axis=1)
        mid = (y[0] + y[1]) / 2; side = (y[0] - y[1]) / 2 * self.width
        l, r = mid + side, mid - side
        # constant-power pan
        th = (self.pan + 1) * np.pi / 4
        return np.vstack([l * np.cos(th) * np.sqrt(2), r * np.sin(th) * np.sqrt(2)]) * self.gain


def hall_ir(sec=3.2, rt60=2.6, pre=0.022, bright=7000, seed=3):
    """a concert-hall-like impulse response: sparse early reflections, then decorrelated decaying noise that gets
    darker as it decays"""
    g = np.random.default_rng(seed)
    n = int(sec * SR); t = np.arange(n) / SR
    ir = np.zeros((2, n))
    for c in range(2):
        noise = g.standard_normal(n)
        lo = sosfilt(butter(2, 1800, 'lowpass', fs=SR, output='sos'), noise)
        hi = sosfilt(butter(2, [200, bright], 'bandpass', fs=SR, output='sos'), noise)
        mix = np.exp(-t * 2.2)  # bright early, darker late
        tail = (hi * mix + lo * (1 - mix)) * np.exp(-6.91 * t / rt60)
        tail[: int(pre * SR)] = 0
        ramp = int(0.04 * SR); tail[int(pre * SR):int(pre * SR) + ramp] *= np.linspace(0, 1, ramp)
        for k in range(14):  # early reflections
            d = pre + g.uniform(0.004, 0.09); a = g.uniform(0.15, 0.5) * np.exp(-d * 18)
            ir[c, int(d * SR)] += a * (1 if g.random() > 0.5 else -1)
        ir[c] += tail * 0.9
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))


def reverb(x, ir):
    return np.vstack([fftconvolve(x[0], ir[0])[:x.shape[1]], fftconvolve(x[1], ir[1])[:x.shape[1]]])


def glue(x, thresh_db=-18, ratio=2.0, att=0.02, rel=0.25):
    """a gentle bus compressor (RMS detector, soft knee-ish), returns the compressed signal"""
    det = np.sqrt(np.convolve((x ** 2).mean(axis=0), np.ones(int(0.01 * SR)) / int(0.01 * SR), 'same')) + 1e-9
    lvl = 20 * np.log10(det)
    over = np.maximum(0, lvl - thresh_db)
    gr = -over * (1 - 1 / ratio)
    # smooth the gain (attack / release)
    a_a = np.exp(-1 / (att * SR)); a_r = np.exp(-1 / (rel * SR))
    out = np.empty_like(gr); g = 0.0
    for i in range(0, len(gr), 64):   # block-wise smoothing is plenty at these time constants
        tgt = gr[i]
        k = a_a if tgt < g else a_r
        g = tgt + (g - tgt) * k ** 64
        out[i:i + 64] = g
    return x * 10 ** (out / 20)
