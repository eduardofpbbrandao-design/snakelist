#!/usr/bin/env python3
"""Score for the SnakeList preview film. Original music, synthesised here in numpy with the instruments, reverb and sound
design of video/music.py (additive pads, plucks, bells, synthesised drums, whooshes). No samples, no third-party music.

    python3 tools/video/music.py OUTDIR      -> OUTDIR/music.wav + OUTDIR/sfx.wav (48 kHz stereo)

Shape (cue points come from tools/video/timeline.json):
  wild     - calm: a low string pad that opens (D minor colour), a slow plucked motif on each photo, soft toms; riser
  reveal   - boom + bell bloom as the logo lands; DISCOVER. EXPLORE. REMEMBER. = three low hits with bells
  features - one progression (Dm Bb F C), the build: species = pad + piano arpeggio + shaker; map/sightings/3D = kick,
             bass and strings; quiz/achievements = full, with a bell counter-melody; Christmas = sleigh bells and a celesta
  next     - pulled back: pad and a high glittering arpeggio (anticipation)
  end      - the resolve on D major: boom, wide chord, bells; credits: a quiet piano coda
"""
import os, sys, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'video'))
import music as M
from music import SR, midi, place, pad_voice, pluck, bell, kick, boom, hat, shaker, sleigh, whoosh, riser, reverb_ir, convolve, fft_filter

TLP = os.path.join(HERE, 'timeline.json')


def cues(path):
    t = json.load(open(path)); x = t['xfade']; at = 0.0; T = {}; order = []
    for i, s in enumerate(t['scenes']):
        T[s['id']] = at; order.append((s['id'], at))
        at += s['dur'] - (x if i < len(t['scenes']) - 1 else 0)
    return T, order, at


def tom(f=70, dur=1.2):
    n = int(dur * SR); t = np.arange(n) / SR
    fr = f * (1 + 0.6 * np.exp(-t * 18))
    s = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 3.2)
    nz = fft_filter(M.rng.standard_normal(n), lo=60, hi=900) * np.exp(-t * 22) * 0.35
    return (s + nz) * (1 - np.exp(-t * 500)) * 0.8


def strings(freqs, dur, swell=True):
    """a slow string-like pad: detuned partials, gentle vibrato"""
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
    T, order, total = cues(path)
    total += 0.4
    N = int(total * SR)
    dry = np.zeros((2, N)); wet = np.zeros((2, N)); sfx = np.zeros((2, N))
    bpm = 84; beat = 60 / bpm; bar = 4 * beat
    t_wild, t_rev, t_home, t_map, t_quiz, t_cab, t_next, t_end, t_cred = (T[k] for k in ('wild', 'reveal', 'home', 'map', 'quiz', 'cabin', 'next', 'end', 'credits'))

    # ---------- wild: opening strings, a plucked motif per photo, soft toms, riser into the logo
    n = int((t_rev + 1.0) * SR); tt = np.arange(n) / SR
    place(dry, np.sin(2 * np.pi * midi(38) * tt) * np.minimum(1, tt / 2.5) * np.minimum(1, (t_rev + 1.0 - tt) / 1.0) * 0.28, 0)
    place(wet, strings([midi(50), midi(57), midi(60), midi(65)], t_rev + 0.8), 0.0, .55)
    place(wet, strings([midi(62), midi(69)], t_rev - 3.0), 3.0, .25)
    motif = [69, 72, 74, 77, 76, 81]
    seg = (t_rev - t_wild) / 6
    for i in range(6): place(wet, pluck(midi(motif[i]), 3.0, .7), t_wild + 0.2 + i * seg, .3, pan=-.4 + .16 * i)
    tk = t_wild + 0.4
    while tk < t_rev - 1.0:
        place(dry, tom(46, 1.2) * .45, tk); tk += beat * 2
    place(sfx, riser(3.0), t_rev - 2.6, .3)
    # ---------- reveal
    t_logo = t_rev + 0.3
    place(dry, boom(4.0), t_logo, .9); place(dry, tom(50, 2.0), t_logo, .4)
    for i, n_ in enumerate([74, 77, 81, 86, 89]): place(wet, bell(midi(n_), 4.5), t_logo + i * 0.07, .22, pan=-.5 + .25 * i)
    place(wet, strings([midi(50), midi(57), midi(62), midi(65)], t_home - t_logo + 0.8, swell=False), t_logo, .5)
    for i, (dt, n_) in enumerate(((1.25, 74), (1.75, 76), (2.25, 77))):
        place(dry, tom(62 - i * 4, 1.4), t_rev + dt, .5); place(wet, bell(midi(n_), 3.0), t_rev + dt + 0.01, .15, pan=-.3 + .3 * i)

    # ---------- the features: Dm Bb F C, built up in stages; Christmas; then What's next
    prog = [(50, [62, 65, 69, 74]), (46, [62, 65, 70, 74]), (41, [60, 65, 69, 72]), (48, [60, 64, 67, 72])]
    arp = [0, 1, 2, 3, 2, 1, 3, 2]
    t = t_home - beat; ci = 0
    while t < t_end - 0.3:
        root, ch = prog[ci % 4]; L = bar
        stage = 0 if t < t_map - 0.3 else 1 if t < t_quiz - 0.3 else 2 if t < t_cab - 0.3 else 3 if t < t_next - 0.3 else 4
        place(wet, pad_voice([midi(n_) for n_ in ch[:3]] + [midi(root + 12)], L + 0.9, bright=.28 + .04 * min(stage, 2)), t, .38)
        if stage in (1, 2): place(wet, strings([midi(n_) for n_ in ch[1:3]] + [midi(root + 24)], L + 0.6, swell=False), t, .2 + .05 * (stage == 2))
        if stage != 4:
            for b_ in range(4):
                if stage in (0, 3) and b_ % 2: continue
                place(dry, pluck(midi(root - 12), 1.1, 1.8) * 1.2, t + b_ * beat, .38 + .08 * (stage in (1, 2)))
        for q in range(8):
            if stage in (3, 4) and q % 2: continue
            note = ch[arp[q]] + (12 if (stage == 2 and q in (3, 6)) else 0)
            place(wet, pluck(midi(note), 1.3), t + q * beat / 2, .13 + (.04 if q % 4 == 0 else 0), pan=.3 * np.sin(q + ci))
        for b_ in range(4):
            tb = t + b_ * beat
            if stage in (1, 2):
                if b_ in (0, 2): place(dry, kick(), tb, .45)
                place(dry, shaker(), tb + beat / 2, .42, pan=.25)
                if stage == 2 and b_ in (1, 3): place(wet, hat(open_=True), tb, .16, pan=-.2)
                if stage == 2: place(dry, hat(), tb + beat / 4 * 3, .2, pan=.35)
            elif stage == 0:
                place(dry, shaker(), tb + beat / 2, .25, pan=.25)
            elif stage == 3 and b_ == 0:
                place(dry, kick(), tb, .35)
        if stage == 2:
            for q, n_ in enumerate([ch[3] + 12, ch[2] + 12]): place(wet, bell(midi(n_), 2.0), t + q * beat * 2, .07, pan=-.35)
        if stage == 3:
            for q in range(8): place(wet, sleigh(), t + q * beat / 2 + .01, .75 if q % 2 == 0 else .45, pan=.4)
            mel = [[86, 84, 81, 77], [82, 81, 77, 74], [81, 84, 86, 89], [88, 84, 81, 79]][ci % 4]
            for q, m_ in enumerate(mel): place(wet, bell(midi(m_), 2.2), t + q * beat, .11, pan=-.3)
        if stage == 4:
            for q in range(16): place(wet, pluck(midi(ch[q % 4] + 24), 0.8, 1.4), t + q * beat / 4, .045, pan=.5 * np.sin(q * 1.7))
        t += L; ci += 1

    place(sfx, riser(2.0) * .7, t_cab - 2.0, .22)
    place(sfx, riser(3.0), t_end - 3.0, .3)
    # ---------- the resolve (D major) and the coda
    place(dry, boom(3.5), t_end + 0.3, .8); place(dry, tom(50, 2.0), t_end + 0.3, .4)
    place(wet, strings([midi(38), midi(50), midi(57), midi(62), midi(66), midi(69)], total - t_end + 0.3, swell=False), t_end, .65)
    place(wet, pad_voice([midi(50), midi(57), midi(62), midi(66), midi(69), midi(74)], total - t_end + 0.3, bright=.3), t_end, .5)
    for i, n_ in enumerate([62, 66, 69, 74, 78]): place(wet, bell(midi(n_), 5.0), t_end + 0.35 + i * 0.12, .18, pan=-.4 + .2 * i)
    for i, n_ in enumerate([74, 69, 66, 62, 57]): place(wet, pluck(midi(n_), 3.0), t_cred + 0.3 + i * 0.6, .2)

    # soft whooshes on the feature cuts (none inside the typography)
    for i, (sid, ts) in enumerate(order):
        if sid in ('wild', 'reveal', 'end', 'credits'): continue
        place(sfx, whoosh(0.7, up=(i % 2 == 0), gain=0.7), ts - 0.2, .3, pan=(.3 if i % 2 else -.3))

    ir = reverb_ir(3.2, 2.4)
    rv = convolve(wet.mean(axis=0), ir)
    mix = dry + wet * 0.6 + rv * 0.6
    for c in range(2): mix[c] = fft_filter(mix[c], lo=28)
    mix = np.tanh(mix * 0.9) / 0.9
    fi = int(0.4 * SR); mix[:, :fi] *= np.linspace(0, 1, fi)
    tail = int(2.6 * SR); mix[:, -tail:] *= np.linspace(1, 0, tail) ** 1.5
    sx = sfx.copy(); sx[:, -tail:] *= np.linspace(1, 0, tail)
    return mix, sx, total


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    mix, sx, total = compose(TLP)
    M.write_wav(os.path.join(out, 'music.wav'), mix); M.write_wav(os.path.join(out, 'sfx.wav'), sx)
    print('score %.1fs -> %s' % (total, out))
