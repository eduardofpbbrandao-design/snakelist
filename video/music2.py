#!/usr/bin/env python3
"""v2 score - "SNAKELIST - THE FIRST OFFICIAL UPDATE FILM". Original, synthesised here in numpy (the instruments,
reverb and sound design come from music.py); no samples, no third-party music.

    python3 video/music2.py OUTDIR [TIMELINE]   -> OUTDIR/music.wav + OUTDIR/sfx.wav (48 kHz stereo)

Shape (follows timeline-v2.json, cue points come from its scene starts):
  title    - sub drone, one deep hit as SNAKELIST appears, a high shimmer on the subtitle
  wild     - a low pulse (Bm), slow plucked motif on each photo, a string-like pad that opens; riser into the logo
  opening  - boom + bell bloom when the app's logo lands; DISCOVER. EXPLORE. REMEMBER. = three low hits with bells
  features - the build: A (home - species) pad + piano arpeggio, light shaker; B (map - 3D) kick and bass come in;
             C (spot - achievements) full: open hats, octave counter-melody
  christmas- half-time: sleigh bells and a celesta-like bell melody over the same harmony
  new year - sparkling high arpeggio and a long riser
  end      - the resolve: boom, wide D major chord with bells; credits: a quiet piano coda.
"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import music as M
from music import SR, midi, place, pad_voice, pluck, bell, kick, boom, hat, shaker, sleigh, whoosh, riser, reverb_ir, convolve, fft_filter

HERE = os.path.dirname(os.path.abspath(__file__))
TLP = os.path.join(HERE, 'timeline-v2.json')


def cues(path):
    t = json.load(open(path)); x = t['xfade']; at = 0.0; T = {}; order = []
    for i, s in enumerate(t['scenes']):
        T[s['id']] = at; order.append((s['id'], at))
        if s.get('as'): T[s['as']] = at          # the short: where the build / Christmas start
        at += s['dur'] - (x if i < len(t['scenes']) - 1 else 0)
    return T, order, at, t


def tom(f=70, dur=1.2):
    n = int(dur * SR); t = np.arange(n) / SR
    fr = f * (1 + 0.6 * np.exp(-t * 18))
    s = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 3.2)
    nz = fft_filter(M.rng.standard_normal(n), lo=60, hi=900) * np.exp(-t * 22) * 0.35
    return (s + nz) * (1 - np.exp(-t * 500)) * 0.8


def strings(freqs, dur, swell=True):
    """a slow string-like pad: many detuned partials, gentle vibrato, swelling"""
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f0 in freqs:
        for det in (-0.11, -0.04, 0.03, 0.1):
            f = f0 * 2 ** (det / 12); ph = M.rng.uniform(0, 6.28)
            vib = 1 + 0.0025 * np.sin(2 * np.pi * (4.6 + M.rng.uniform(-.4, .4)) * t)
            for h in range(1, 12):
                if f * h > 8000: break
                s += np.sin(2 * np.pi * f * h * np.cumsum(vib) / SR + ph * h) * (0.55 ** (h - 1)) / h
    env = (t / dur) ** 1.4 if swell else np.ones(n)
    env = env * np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 0.9)
    return s * env / (len(freqs) * 4)


def compose(path):
    T, order, total, tl = cues(path)
    total += 0.4
    N = int(total * SR)
    dry = np.zeros((2, N)); wet = np.zeros((2, N)); sfx = np.zeros((2, N))
    bpm = 90; beat = 60 / bpm; bar = 4 * beat
    g = lambda k, d=None: T.get(k, d)

    # ---------- title: drone, a deep hit, shimmer
    t_wild = g('wild', 0.0); t_open = g('opening'); t_disc = g('discover'); t_home = g('home')
    n = int((t_wild + 1.5) * SR); tt = np.arange(n) / SR
    place(dry, np.sin(2 * np.pi * midi(26) * tt) * np.minimum(1, tt / 1.5) * 0.35, 0)
    place(dry, boom(4.0), 0.35, .55); place(dry, tom(55, 2.0), 0.35, .5)
    for i, n_ in enumerate([62, 69, 74]): place(wet, bell(midi(n_), 4.0), 0.4 + i * 0.05, .14, pan=-.3 + .3 * i)
    place(sfx, riser(1.2) * 0.6, 0.6, .25)
    for i, n_ in enumerate([81, 86, 90]): place(wet, bell(midi(n_), 3.0), 1.6 + i * 0.09, .07, pan=.4 - .4 * i)

    # ---------- wild: pulse, motif, opening strings, riser to the logo landing
    t_logo = t_open + 2.1   # the app's logo lands ~2.1 s into the opening clip (start 0.9 s of s01-opening)
    place(wet, strings([midi(47), midi(54), midi(59), midi(62)], t_logo - t_wild + 0.8), t_wild, .55)
    k = 0; tk = t_wild + 0.2
    while tk < t_logo - 0.6:
        place(dry, tom(48, 1.0) * .55, tk); place(dry, kick(.4) * .22, tk + beat * 0.5)
        tk += beat * 2; k += 1
    motif = [71, 74, 78, 76, 83]
    seg = (t_open - t_wild) / 5
    for i in range(5): place(wet, pluck(midi(motif[i]), 2.8, .7), t_wild + 0.15 + i * seg, .3, pan=-.4 + .2 * i)
    place(sfx, riser(3.0), t_logo - 3.0, .34)
    place(dry, boom(4.0), t_logo, .95)
    for i, n_ in enumerate([74, 78, 81, 86, 90]): place(wet, bell(midi(n_), 4.5), t_logo + i * 0.06, .26, pan=-.5 + .25 * i)
    place(wet, strings([midi(50), midi(57), midi(62), midi(66)], t_home - t_logo + 0.8, swell=False), t_logo, .55)
    # DISCOVER. EXPLORE. REMEMBER.
    for i, (dt, n_) in enumerate(((1.0, 74), (1.45, 76), (1.9, 78)) if t_disc is not None else ()):
        place(dry, tom(62 - i * 4, 1.4), t_disc + dt, .55); place(wet, bell(midi(n_), 3.0), t_disc + dt + 0.01, .16, pan=-.3 + .3 * i)

    # ---------- the features: one progression, the build in three stages, then Christmas and New Year
    t_map, t_spot, t_x, t_ny, t_plus, t_end, t_cred = g('map'), g('spot'), g('christmas'), g('newyear'), g('plus'), g('end'), g('credits')
    if t_cred is None: t_cred = t_end + 2.0
    if t_spot is None: t_spot = t_map
    prog = [(47, [62, 66, 71, 74]), (43, [62, 67, 71, 74]), (50, [62, 66, 69, 74]), (45, [61, 64, 69, 73])]   # Bm G D A
    arp = [0, 1, 2, 3, 2, 1, 3, 2]
    t = t_home - beat; ci = 0
    while t < t_end - 0.2:
        root, ch = prog[ci % 4]; L = bar   # one chord per bar
        stage = 0 if t < t_map - 0.3 else 1 if t < t_spot - 0.3 else 2 if t < t_x - 0.3 else 3 if t < t_ny - 0.3 else 4
        place(wet, pad_voice([midi(n_) for n_ in ch[:3]] + [midi(root + 12)], L + 0.9, bright=.3 + .05 * min(stage, 2)), t, .40)
        if stage >= 1: place(wet, strings([midi(n_) for n_ in ch[1:3]] + [midi(root + 24)], L + 0.6, swell=False), t, .22 + .06 * (stage == 2))
        # bass
        for b_ in range(4):
            if stage == 0 and b_ % 2: continue
            if stage == 3 and b_ % 2: continue
            place(dry, pluck(midi(root - 12), 1.1, 1.8) * 1.2, t + b_ * beat, .42 + .08 * (stage in (1, 2)))
        # piano arpeggio in 8ths
        for q in range(8):
            if stage == 3 and q % 2: continue
            note = ch[arp[q]] + (12 if (stage == 2 and q in (3, 6)) else 0)
            place(wet, pluck(midi(note), 1.3), t + q * beat / 2, .14 + (.04 if q % 4 == 0 else 0), pan=.3 * np.sin(q + ci))
        # drums
        for b_ in range(4):
            tb = t + b_ * beat
            if stage in (1, 2):
                if b_ in (0, 2): place(dry, kick(), tb, .5)
                place(dry, shaker(), tb + beat / 2, .5, pan=.25)
                if stage == 2 and b_ in (1, 3): place(wet, hat(open_=True), tb, .2, pan=-.2)
                if stage == 2: place(dry, hat(), tb + beat / 4 * 3, .25, pan=.35)
            elif stage == 0:
                place(dry, shaker(), tb + beat / 2, .28, pan=.25)
            elif stage == 3:
                if b_ == 0: place(dry, kick(), tb, .4)
            elif stage == 4:
                if b_ in (0, 2): place(dry, kick(), tb, .42)
                place(dry, shaker(), tb + beat / 2, .35, pan=.25)
        # counter-melody (stage 2)
        if stage == 2:
            for q, n_ in enumerate([ch[3] + 12, ch[2] + 12]):
                place(wet, bell(midi(n_), 2.0), t + q * beat * 2, .07, pan=-.35)
        # Christmas: sleigh bells and a celesta melody
        if stage == 3:
            for q in range(8): place(wet, sleigh(), t + q * beat / 2 + .01, .85 if q % 2 == 0 else .5, pan=.4)
            mel = [[86, 85, 83, 81], [83, 81, 79, 78], [81, 83, 85, 86], [85, 83, 81, 76]][ci % 4]
            for q, m_ in enumerate(mel): place(wet, bell(midi(m_), 2.2), t + q * beat, .12, pan=-.3)
        # New Year: glittering arpeggio two octaves up
        if stage == 4:
            for q in range(16): place(wet, pluck(midi(ch[q % 4] + 24), 0.8, 1.4), t + q * beat / 4, .05, pan=.5 * np.sin(q * 1.7))
        t += L; ci += 1

    # risers into Christmas and into the end card; door-reveal shimmer
    place(sfx, riser(2.0) * .8, t_x - 2.0, .25)
    place(sfx, riser(3.2), t_end - 3.2, .32)
    # ---------- the resolve
    place(dry, boom(3.5), t_end + 0.25, .8); place(dry, tom(50, 2.0), t_end + 0.25, .45)
    place(wet, strings([midi(38), midi(50), midi(57), midi(62), midi(66), midi(69)], total - t_end + 0.3, swell=False), t_end, .7)
    place(wet, pad_voice([midi(50), midi(57), midi(62), midi(66), midi(69), midi(74)], total - t_end + 0.3, bright=.3), t_end, .55)
    for i, n_ in enumerate([62, 66, 69, 74, 78]): place(wet, bell(midi(n_), 5.0), t_end + 0.3 + i * 0.12, .2, pan=-.4 + .2 * i)
    for i, n_ in enumerate([74, 69, 66, 62, 57]): place(wet, pluck(midi(n_), 3.0), t_cred + 0.2 + i * 0.55, .22)

    # whooshes on the feature cuts (quiet), none inside the typography
    for i, (sid, ts) in enumerate(order):
        if sid in ('title', 'wild', 'opening', 'discover', 'credits'): continue
        place(sfx, whoosh(0.7, up=(i % 2 == 0), gain=0.7), ts - 0.4 + 0.2, .38, pan=(.3 if i % 2 else -.3))

    ir = reverb_ir(3.2, 2.4)
    rv = convolve(wet.mean(axis=0), ir)
    mix = dry + wet * 0.6 + rv * 0.6
    for c in range(2): mix[c] = fft_filter(mix[c], lo=28)
    mix = np.tanh(mix * 0.9) / 0.9
    fi = int(0.3 * SR); mix[:, :fi] *= np.linspace(0, 1, fi)
    tail = int(2.6 * SR); mix[:, -tail:] *= np.linspace(1, 0, tail) ** 1.5
    sx = sfx.copy(); sx[:, -tail:] *= np.linspace(1, 0, tail)
    return mix, sx, total


if __name__ == '__main__':
    out = sys.argv[1]; path = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else TLP
    os.makedirs(out, exist_ok=True)
    mix, sx, total = compose(path)
    M.write_wav(os.path.join(out, 'music.wav'), mix); M.write_wav(os.path.join(out, 'sfx.wav'), sx)
    print('music v2 %.1fs -> %s' % (total, out))
