#!/usr/bin/env python3
"""Original score for the SnakeList launch film v3 ("SnakeList - Discover. Explore. Remember.").

Composed for this film and rendered here from recorded orchestral samples (VSCO 2 CE, CC0 - see orch.py): string
section, solo double bass, harp, upright piano, French horn, flute, glockenspiel, timpani, bass drum, cymbals, sleigh
bells. No synthesised instruments, no third-party music.

    VSCO_DIR=... python3 tools/video/score.py OUTDIR [--tl tools/video/film3.json]
        -> OUTDIR/score.wav (48 kHz stereo float, not yet loudness-normalised) and OUTDIR/sfx.wav

100 BPM, 4/4: one bar = 2.4 s; the edit (film3.json) cuts on bar lines. B minor opening, D major ending.
  bars 0-4   nature photos      strings pp, harp, a piano motif; a timpani roll and cymbal swell into the title
  bars 5-6   title              the hit (G major, horns + timpani); the main theme on violins
  bars 7-10  discover           the pulse starts: viola spiccato ostinato, pizzicato bass, soft tambourine
  bars 11-15 explore            cellos take the theme, horns, timpani on the downbeats
  bars 16-19 remember           piano melody, warmer, lighter percussion
  bars 20-22 3D                 the climax: full strings + horns theme, snare taps, bass drum; a roll into bar 23
  bars 23-25 Christmas          sleigh bells and glockenspiel over pizzicato (homepage, Cabin entrance, a present)
  bars 26-27 coming soon        pulled back to harp and strings; a long cymbal swell and timpani roll
  bars 28-30 finale             D major hit, plagal cadence (D - G/D - D), the theme resolves 5-3-1, ring-out
"""
import json, os, sys
import numpy as np
import soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import orch as O
from orch import note, perc, Bus, SR

BPM = 100; BEAT = 60 / BPM; BAR = 4 * BEAT
TOTAL = 76.4
N = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}


def m(s):
    """'F#4' -> 66"""
    return 12 * (int(s[-1]) + 1) + N[s[:-1]]


def T(bar, beat=0.0):
    return bar * BAR + beat * BEAT


# chord per bar: (bass root, close voicing for the pads)
CH = {
    'Bm': ('B1', ['D4', 'F#4', 'B4']), 'G': ('G1', ['D4', 'G4', 'B4']), 'D': ('D2', ['D4', 'F#4', 'A4']),
    'A': ('A1', ['C#4', 'E4', 'A4']), 'Em': ('E2', ['E4', 'G4', 'B4']), 'F#': ('F#1', ['C#4', 'F#4', 'A#4']),
    'F#sus': ('F#1', ['C#4', 'F#4', 'B4']), 'D/F#': ('F#1', ['D4', 'F#4', 'A4']), 'Bm9': ('B1', ['C#4', 'D4', 'F#4']),
    'Gmaj7': ('G1', ['D4', 'F#4', 'B4']), 'G/D': ('D2', ['D4', 'G4', 'B4']), 'Em7': ('E2', ['D4', 'G4', 'B4']),
}
PROG = ['Bm', 'G', 'D', 'A', 'Em',        # 0-4 photos
        'G', 'D/F#',                       # 5-6 title
        'Bm', 'G', 'D', 'A',               # 7-10 discover
        'G', 'D', 'Em', 'A', 'Bm',         # 11-15 explore
        'D', 'A', 'Bm', 'G',               # 16-19 remember
        'Em7', 'G', 'A',                   # 20-22 3D
        'D', 'G', 'A',                     # 23-25 Christmas
        'Bm9', 'Gmaj7',                    # 26-27 coming soon
        'D', 'G/D', 'D']                   # 28-30 finale


def build(out):
    S = TOTAL + 1.0
    bus = {
        'vln': Bus(S, pan=-0.35, width=0.8, send=0.30), 'vla': Bus(S, pan=0.15, width=0.7, send=0.28),
        'vc': Bus(S, pan=0.35, width=0.7, send=0.26), 'cb': Bus(S, pan=0.2, width=0.4, send=0.18, hp=28),
        'spic': Bus(S, pan=0.1, width=0.8, send=0.22), 'pizz': Bus(S, pan=0.3, width=0.6, send=0.2, hp=35),
        'harp': Bus(S, pan=-0.45, width=0.9, send=0.35), 'pno': Bus(S, pan=-0.1, width=0.9, send=0.30),
        'hn': Bus(S, pan=-0.2, width=0.6, send=0.38), 'fl': Bus(S, pan=-0.3, width=0.5, send=0.35),
        'glk': Bus(S, pan=0.25, width=0.8, send=0.4), 'timp': Bus(S, pan=0.0, width=0.6, send=0.28, hp=30),
        'perc': Bus(S, pan=0.0, width=0.8, send=0.25), 'cym': Bus(S, pan=0.0, width=1.0, send=0.3, hp=200),
    }
    vel_curve = lambda b: float(np.interp(b, [0, 4, 5, 7, 11, 16, 20, 22, 23, 26, 27.9, 28, 31],
                                             [0.45, 0.6, 0.72, 0.55, 0.62, 0.48, 0.8, 0.9, 0.6, 0.5, 0.6, 0.85, 0.6]))

    # ------------------------------------------------------------ string pads (whole film, density by section)
    for b, ch in enumerate(PROG):
        root, voic = CH[ch]
        v = vel_curve(b)
        t0 = T(b); d = BAR + 0.15
        last = b == len(PROG) - 1
        if last: d = TOTAL - t0 - 0.2
        att = 0.45 if b < 5 else 0.18
        rel = 1.4 if last else 0.6
        if b == 4:   # Em for two beats, then F#sus -> F# (the turn into the title)
            for x in ['E4', 'G4', 'B4']: bus['vla'].add(note('violas', m(x), 2 * BEAT, v, att, 0.4), t0, 0.5)
            for x in ['C#4', 'F#4', 'B4']: bus['vla'].add(note('violas', m(x), BEAT, v, 0.08, 0.3), T(b, 2), 0.5)
            for x in ['C#4', 'F#4', 'A#4']: bus['vla'].add(note('violas', m(x), BEAT + 0.1, v + 0.1, 0.05, 0.3), T(b, 3), 0.5)
            bus['vc'].add(note('cellos', m('E3'), 2 * BEAT, v, att, 0.4), t0, 0.55)
            bus['vc'].add(note('cellos', m('F#3'), 2 * BEAT + 0.1, v + 0.1, 0.06, 0.3), T(b, 2), 0.55)
            bus['cb'].add(note('basses', m('E2'), 2 * BEAT, v, att, 0.4), t0, 0.6)
            bus['cb'].add(note('basses', m('F#1') + 12, 2 * BEAT + 0.1, v, 0.06, 0.3), T(b, 2), 0.6)
            continue
        for x in voic: bus['vla'].add(note('violas', m(x), d, v, att, rel), t0, 0.5)
        lo = m(root) + 12
        while lo < 43: lo += 12
        bus['vc'].add(note('cellos', lo, d, v, att, rel), t0, 0.55)
        bus['vc'].add(note('cellos', lo + 7 if CH[ch][0] not in ('F#1',) else lo + 8, d, v * 0.8, att, rel), t0, 0.3)
        if b >= 2:   # double bass from bar 2
            bb = m(root)
            while bb < 30: bb += 12
            bus['cb'].add(note('basses', bb, d, v, att, rel), t0, 0.55)
        if b >= 2 and not 23 <= b <= 25:   # violins high, an octave above the voicing's top
            top = m(voic[-1]) + 12
            bus['vln'].add(note('violins', top, d, v * 0.9, att * 1.4, rel), t0, 0.32 if b < 5 else 0.38)
            if b >= 20 or b >= 28:
                bus['vln'].add(note('violins', m(voic[-2]) + 12, d, v * 0.85, att, rel), t0, 0.3)

    # ------------------------------------------------------------ harp: flowing arpeggios (photos, remember, coming soon, finale)
    def harp_bar(b, pattern=(0, 1, 2, 3, 2, 1, 2, 3), gain=0.55, eighth=True):
        root, voic = CH[PROG[b]]
        r = m(root) + 12
        while r < 45: r += 12
        tones = [r, r + 7, m(voic[0]) + 12, m(voic[1]) + 12, m(voic[2]) + 12]
        tones = sorted(set(tones))
        for i, k in enumerate(pattern):
            t = T(b, i * (0.5 if eighth else 1))
            bus['harp'].add(note('harp', tones[min(k, len(tones) - 1)], 1.6, 0.45 + 0.1 * (i == 0), 0.002, 1.2), t, gain)
    for b in range(0, 5): harp_bar(b, gain=0.7 + 0.05 * b)
    for b in range(16, 20): harp_bar(b, pattern=(0, 2, 3, 4, 3, 2, 3, 4), gain=0.38)
    for b in (26, 27): harp_bar(b, pattern=(0, 2, 3, 4, 5, 4, 3, 2), gain=0.5)
    # finale: a rising D major glissando-like run into the last chord
    run = [m(x) for x in ['D4', 'E4', 'F#4', 'A4', 'B4', 'D5', 'E5', 'F#5', 'A5', 'D6']]
    for i, x in enumerate(run): bus['harp'].add(note('harp', x, 2.5, 0.5, 0.002, 2.0), T(30) - 0.62 + i * 0.062, 0.5)

    # ------------------------------------------------------------ piano motif (photos) and melody (remember)
    motif = [(0, 'F#5', 1.5), (1.5, 'E5', 0.5), (2, 'D5', 2.0)]
    motif2 = [(0, 'D5', 1.5), (1.5, 'C#5', 0.5), (2, 'B4', 2.0)]
    for b, mo in ((1, motif), (3, motif2)):
        for be, x, du in mo: bus['pno'].add(note('piano', m(x), du * BEAT + 0.6, 0.5, 0.002, 1.2), T(b, be), 0.8)
    rem = {16: [(0, 'F#5', 1), (1, 'A5', 1), (2, 'F#5', 1), (3, 'E5', 1)], 17: [(0, 'E5', 1.5), (1.5, 'C#5', 0.5), (2, 'A4', 2)],
           18: [(0, 'D5', 1), (1, 'F#5', 1), (2, 'B5', 1.5), (3.5, 'A5', 0.5)], 19: [(0, 'G5', 1.5), (1.5, 'F#5', 0.5), (2, 'D5', 2)]}
    for b, notes in rem.items():
        for be, x, du in notes: bus['pno'].add(note('piano', m(x), du * BEAT + 0.4, 0.5, 0.002, 1.0), T(b, be), 0.6)
    # piano chords softly under remember
    for b in range(16, 20):
        for x in CH[PROG[b]][1]: bus['pno'].add(note('piano', m(x), BAR, 0.3, 0.002, 0.8), T(b), 0.22)

    # ------------------------------------------------------------ the main theme
    theme = [  # (bar offset, beat, note, beats)
        (0, 0, 'B4', 1.5), (0, 1.5, 'A4', 0.5), (0, 2, 'G4', 1), (0, 3, 'B4', 1),
        (1, 0, 'A4', 2.5), (1, 2.5, 'F#4', 0.5), (1, 3, 'A4', 1)]
    def play_theme(start_bar, ins, busn, oct_=0, gain=0.5, vel=0.7, notes=theme):
        for ob, be, x, du in notes:
            bus[busn].add(note(ins, m(x) + 12 * oct_, du * BEAT + 0.12, vel, 0.06, 0.5), T(start_bar + ob, be), gain)
    play_theme(5, 'violins', 'vln', oct_=1, gain=0.42, vel=0.75)                   # title: violins (G - D/F#)
    play_theme(5, 'horn', 'hn', oct_=-1, gain=0.5, vel=0.6)                        # doubled by horn an octave+ below
    explore = [(0, 0, 'B3', 1.5), (0, 1.5, 'A3', 0.5), (0, 2, 'G3', 2), (1, 0, 'A3', 1.5), (1, 1.5, 'F#3', 0.5), (1, 2, 'D3', 2),
               (2, 0, 'E3', 1.5), (2, 1.5, 'F#3', 0.5), (2, 2, 'G3', 2), (3, 0, 'A3', 3), (3, 3, 'C#4', 1)]
    play_theme(11, 'cellos', 'vc', gain=0.5, vel=0.7, notes=explore)               # explore: cellos (G D Em A)
    climax = [(0, 0, 'B4', 1.5), (0, 1.5, 'A4', 0.5), (0, 2, 'G4', 1), (0, 3, 'B4', 1),
              (1, 0, 'D5', 2.5), (1, 2.5, 'B4', 0.5), (1, 3, 'D5', 1), (2, 0, 'E5', 3), (2, 3, 'C#5', 1)]
    play_theme(20, 'violins', 'vln', oct_=1, gain=0.42, vel=0.9, notes=climax)     # 3D: violins (Em7 G A)
    play_theme(20, 'horn', 'hn', oct_=-1, gain=0.55, vel=0.85, notes=climax)
    # finale: 5 - 3 - 1 resolution
    fin = [(0, 0, 'A4', 2), (0, 2, 'F#4', 2), (1, 0, 'G4', 1.5), (1, 1.5, 'F#4', 0.5), (1, 2, 'E4', 2), (2, 0, 'D4', 7.5)]
    play_theme(28, 'violins', 'vln', oct_=1, gain=0.36, vel=0.75, notes=fin)
    play_theme(28, 'horn', 'hn', oct_=0, gain=0.45, vel=0.7, notes=[(o, b_, x, d) for o, b_, x, d in fin])
    # horns sustain the harmony at the title and the finale
    for b, chs in ((5, ['G3', 'B3', 'D4']), (28, ['D3', 'F#3', 'A3']), (29, ['D3', 'G3', 'B3'])):
        for x in chs: bus['hn'].add(note('horn', m(x), BAR + 0.2, 0.65, 0.12, 0.8), T(b), 0.32)
    for x in ['D3', 'F#3', 'A3']: bus['hn'].add(note('horn', m(x), TOTAL - T(30) - 0.4, 0.55, 0.15, 1.6), T(30), 0.32)

    # ------------------------------------------------------------ pulse: spiccato ostinato + pizzicato (discover .. 3D)
    for b in range(7, 23):
        if 16 <= b <= 19: continue   # remember: the piano carries it
        root, voic = CH[PROG[b]]
        r = m(root) + 24
        while r < 50: r += 12
        pat = [r, r + 7, r + 12, r + 7, r, r + 7, r + 12, r + 14 if PROG[b] in ('D', 'G', 'A') else r + 15]
        accent = vel_curve(b)
        for i, x in enumerate(pat):
            bus['spic'].add(note('vla_spic', x, 0.22, accent * (1.0 if i % 2 == 0 else 0.75), 0.003, 0.15), T(b, i * 0.5), 0.5)
        if b >= 11:   # violins spiccato an octave up joins from explore
            for i, x in enumerate(pat[::2]):
                bus['spic'].add(note('vln_spic', x + 12, 0.2, accent * 0.8, 0.003, 0.15), T(b, i), 0.26)
        bb = m(root)
        while bb < 36: bb += 12
        for be in (0, 2, 2.5) if b >= 11 else (0, 2):
            bus['pizz'].add(note('vc_pizz', bb, 0.5, 0.75, 0.002, 0.4), T(b, be), 0.65)
    # Christmas: light pizzicato on the off-beats + violins pizz
    for b in (23, 24, 25):
        root, voic = CH[PROG[b]]
        for i in range(8):
            x = m(voic[i % 3]) + 12
            bus['pizz'].add(note('vln_pizz', x, 0.3, 0.6, 0.002, 0.3), T(b, i * 0.5), 0.35)
        bus['pizz'].add(note('vc_pizz', m(root) + 12, 0.5, 0.7, 0.002, 0.4), T(b, 0), 0.6)
        bus['pizz'].add(note('vc_pizz', m(root) + 12, 0.5, 0.6, 0.002, 0.4), T(b, 2), 0.5)

    # ------------------------------------------------------------ glockenspiel + flute (Christmas, finale sparkle)
    glk = [(23, 0, 'A5'), (23, 1, 'F#5'), (23, 2, 'D6'), (23, 3, 'A5'), (24, 0, 'B5'), (24, 1, 'G5'), (24, 2, 'D6'), (24, 2.5, 'E6'), (24, 3, 'F#6'),
           (25, 0, 'C#6'), (25, 1, 'A5'), (25, 2, 'E6'), (25, 3, 'A6')]
    for b, be, x in glk: bus['glk'].add(note('glock', m(x), 0.8, 0.6, 0.001, 1.5), T(b, be), 0.32)
    for b, be, x in [(28, 0, 'A6'), (28, 0.5, 'D7'), (30, 0, 'F#6'), (30, 0.5, 'A6'), (30, 1.0, 'D7')]:
        bus['glk'].add(note('glock', m(x), 1.0, 0.5, 0.001, 2.5), T(b, be), 0.22)
    for b in (23, 24, 25):
        fl = {23: [('F#5', 0, 1.5), ('E5', 1.5, 0.5), ('D5', 2, 2)], 24: [('B5', 0, 1.5), ('A5', 1.5, 0.5), ('A5', 2, 2)],
              25: [('C#6', 0, 1.5), ('B5', 1.5, 0.5), ('A5', 2, 2)]}[b]
        for x, be, du in fl: bus['fl'].add(note('flute', m(x), du * BEAT + 0.1, 0.55, 0.05, 0.5), T(b, be), 0.4)

    # ------------------------------------------------------------ percussion
    def timp(t, midi, v=3, gain=0.7, r=1):
        bus['timp'].add(note('timp', midi, 2.5, {1: 0.3, 3: 0.65, 4: 0.95}[v], 0.001, 1.5), t, gain)
    def roll(t_end, dur, gain=0.5, drum=1):
        x = perc('timproll', v=drum, r=5)
        a = int(0.3 * SR); seg = x[:, a:a + int(dur * SR)]
        env = np.linspace(0.15, 1.0, seg.shape[1]) ** 2
        bus['timp'].add(seg * env, t_end - dur, gain)
    def swell(t_end, kind='Median', gain=0.45):
        x = perc('swell', v=kind)
        pk = int(np.argmax(np.abs(x).max(axis=0)))
        bus['cym'].add(x[:, :pk], t_end - pk / SR, gain)
    def hit(t, big=True, gain=1.0):
        bus['perc'].add(perc('bdrum', v=7 if big else 5, r=1), t, 0.8 * gain)
        bus['cym'].add(perc('crash', v='ff' if big else 'mf', r=1), t, 0.33 * gain)
    # into the title
    roll(T(5), 2.2, 0.45); swell(T(5), 'Median', 0.42)
    hit(T(5)); timp(T(5), m('G2'), 4, 0.8)
    timp(T(0), m('B1') + 12, 1, 0.35)            # a soft first heartbeat under the first photo
    # discover / explore: timpani on bar downbeats, tambourine off-beats
    for b in range(7, 16):
        if b >= 11: timp(T(b), m(CH[PROG[b]][0]) + 12 if m(CH[PROG[b]][0]) + 12 < 50 else m(CH[PROG[b]][0]), 3, 0.5)
        for i in range(4):
            bus['perc'].add(perc('tamb', r=1 + i % 2), T(b, i + 0.5), 0.12 if b < 11 else 0.16)
    for b in range(16, 20):
        bus['perc'].add(perc('tri', v=1, r=1 + b % 2), T(b), 0.12)
    # 3D climax
    bus['cym'].add(perc('crash', v='mf', r=2), T(20), 0.28)
    for b in range(20, 23):
        bus['perc'].add(perc('bdrum', v=5, r=1 + b % 2), T(b), 0.6)
        bus['perc'].add(perc('bdrum', v=3, r=2), T(b, 2), 0.45)
        for i in range(16):
            if b == 22 and i >= 8: break
            bus['perc'].add(perc('snare', v=1 + (i % 4 == 0) * 2, r=1 + i % 2), T(b, i * 0.25), 0.22 if i % 4 else 0.3)
        for be in (0, 1.5, 3):
            timp(T(b, be), m(CH[PROG[b]][0]) + 12 if m(CH[PROG[b]][0]) + 12 < 50 else m(CH[PROG[b]][0]), 3, 0.5)
    roll(T(23), 1.2, 0.4, drum=2)
    swell(T(23), 'Short', 0.3)
    bus['cym'].add(perc('crash', v='mp', r=1), T(23), 0.22)
    # Christmas: sleigh bells
    for b in (23, 24, 25):
        for i in range(8): bus['perc'].add(perc('sleigh', r=1 + i % 2), T(b, i * 0.5), 0.25 if i % 2 == 0 else 0.16)
    # into the finale
    roll(T(28), 3.6, 0.55); swell(T(28), 'Long', 0.45)
    hit(T(28), True, 1.1); timp(T(28), m('D2'), 4, 0.9)
    bus['perc'].add(perc('gong', v='mf'), T(28), 0.25)
    timp(T(29), m('D2'), 3, 0.45); timp(T(30), m('D2'), 3, 0.55)
    bus['cym'].add(perc('crash', v='pp', r=2), T(30), 0.2)

    # ------------------------------------------------------------ mix
    ir = O.hall_ir()
    dry = np.zeros((2, int(S * SR))); send = np.zeros_like(dry)
    stems = {}
    for k, bu in bus.items():
        y = bu.render(); stems[k] = y
        dry += y; send += y * bu.send
    wet = O.reverb(send, ir)
    mix = dry * 0.82 + wet * 0.55
    # master: high-pass rumble, gentle glue compression
    from scipy.signal import butter, sosfilt
    mix = sosfilt(butter(2, 25, 'highpass', fs=SR, output='sos'), mix, axis=1)
    mix /= np.abs(mix).max() + 1e-9
    mix = O.glue(mix, thresh_db=-16, ratio=1.8)
    # final fade (the last 1.4 s), trim to the film length
    n = int(TOTAL * SR); mix = mix[:, :n]
    f = int(1.4 * SR); mix[:, -f:] *= np.linspace(1, 0, f) ** 1.5
    mix /= np.abs(mix).max() + 1e-9; mix *= 0.7
    os.makedirs(out, exist_ok=True)
    sf.write(os.path.join(out, 'score.wav'), mix.T.astype(np.float32), SR, subtype='FLOAT')
    if '--stems' in sys.argv:
        for k, y in stems.items(): sf.write(os.path.join(out, 'stem-' + k + '.wav'), (y[:, :n].T / (np.abs(y).max() + 1e-9) * 0.7).astype(np.float32), SR, subtype='FLOAT')
    return mix


def sfx(out, cues):
    """a few quiet, original UI sounds: a soft wooden tick for each click and a small bright chime when a species is
    marked seen. cues = [[time s, kind], ...] from film3.json"""
    n = int(TOTAL * SR); y = np.zeros((2, n)); g = np.random.default_rng(11)
    for t, kind in cues:
        if kind == 'click':
            L = int(0.05 * SR); tt = np.arange(L) / SR
            s = (np.sin(2 * np.pi * 1700 * tt) * 0.5 + g.standard_normal(L) * 0.25) * np.exp(-tt * 140)
            sig = np.vstack([s, s]) * 0.35
        elif kind == 'type':
            L = int(0.03 * SR); tt = np.arange(L) / SR
            s = g.standard_normal(L) * np.exp(-tt * 260)
            from scipy.signal import butter, sosfilt
            s = sosfilt(butter(2, [1500, 6000], 'bandpass', fs=SR, output='sos'), s)
            sig = np.vstack([s, s]) * 0.18
        elif kind == 'chime':
            sig = note('glock', m('D7'), 0.6, 0.5, 0.001, 1.2) * 0.25 + note('glock', m('A6'), 0.6, 0.5, 0.001, 1.2) * 0.18
        else:
            continue
        a = int(t * SR); b = min(n, a + sig.shape[1]); y[:, a:b] += sig[:, :b - a]
    sf.write(os.path.join(out, 'sfx.wav'), y.T.astype(np.float32), SR, subtype='FLOAT')


if __name__ == '__main__':
    out = sys.argv[1]
    tl = os.path.join(HERE, 'film3.json')
    if '--tl' in sys.argv: tl = sys.argv[sys.argv.index('--tl') + 1]
    build(out)
    cues = json.load(open(tl)).get('sfx', []) if os.path.exists(tl) else []
    sfx(out, cues)
    print('score.wav + sfx.wav ->', out)
