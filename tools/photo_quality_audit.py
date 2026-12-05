#!/usr/bin/env python3
"""H10 (5 Dec 2026): flag species photos that may be weak, for a person to LOOK at (nothing is changed here).

    python3 tools/photo_quality_audit.py [--sheets OUT_DIR] [--json OUT.json]

Reads every photo SnakeList shows on cards, species pages and in the quiz (data/photo-licences.json -> the 540x360 tile
species-photos/t/<sheet>-<n>.webp, the same picture as in the sheet species-photos/p<sheet>.jpg) and the opening photos
(species-photos/hero/). For each it measures:
  * missing / unreadable file, wrong tile size
  * sharpness: variance of the Laplacian on the grey image (low = blurry or out of focus); also on the sharpest 3x3 cell,
    so a sharp snake on a soft background is not flagged
  * exposure: very dark or very pale, and very low contrast (a flat, washed-out photo)
  * the source photo itself was tiny (the tile was enlarged): from the licence data when known
  * near-duplicates: the same picture used for two species (64-bit difference hash, Hamming distance <= 4)
  * licence: no commercial-use licence (NC) - not a quality problem, counted separately
Writes a JSON list of flags and, with --sheets, labelled contact sheets of the flagged photos (worst first) so they
can be looked at. Thresholds were set by looking at the photos either side of them.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAP_BLUR = 60.0       # whole-tile Laplacian variance under this ...
LAP_CELL = 160.0      # ... AND no 3x3 cell over this = blurry
DARK, PALE, FLAT = 38, 215, 22


def lap_var(g):
    a = g.astype(np.float32)
    l = -4 * a[1:-1, 1:-1] + a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]
    return float(l.var())


def dhash(g):
    im = Image.fromarray(g).resize((9, 8), Image.BILINEAR)
    a = np.asarray(im, dtype=np.int16)
    bits = (a[:, 1:] > a[:, :-1]).flatten()
    return int(''.join('1' if b else '0' for b in bits), 2)


def measure(path):
    im = Image.open(path).convert('RGB')
    g = np.asarray(im.convert('L'))
    h, w = g.shape
    cells = [lap_var(g[y * h // 3:(y + 1) * h // 3, x * w // 3:(x + 1) * w // 3]) for y in range(3) for x in range(3)]
    return {'size': [w, h], 'lap': round(lap_var(g), 1), 'lapMax': round(max(cells), 1), 'mean': round(float(g.mean()), 1),
            'std': round(float(g.std()), 1), 'hash': dhash(g)}


def main():
    args = sys.argv[1:]
    sheets = args[args.index('--sheets') + 1] if '--sheets' in args else None
    out = args[args.index('--json') + 1] if '--json' in args else None
    lic = json.load(open(os.path.join(ROOT, 'data/photo-licences.json'), encoding='utf-8'))['photos']
    rows = []
    for p in lic:
        if p.get('kind') not in (None, 'species'):
            continue
        t = p.get('tile')
        if not t:
            continue
        rows.append({'species': p['species'], 'tile': t, 'licence': p.get('licence', ''), 'commercialOK': p.get('commercialOK'), 'url': p.get('url', '')})
    hero = os.path.join(ROOT, 'species-photos/hero')
    for f in sorted(os.listdir(hero)):
        if f.endswith('-900.webp'):
            rows.append({'species': f[:-9], 'tile': 'species-photos/hero/' + f, 'licence': '', 'commercialOK': True, 'url': '', 'hero': True})
    flags, hashes = [], {}
    n = 0
    for r in rows:
        path = os.path.join(ROOT, r['tile'])
        n += 1
        if not os.path.exists(path):
            flags.append(dict(r, why=['missing file'], score=0)); continue
        try:
            m = measure(path)
        except Exception as e:
            flags.append(dict(r, why=['unreadable: %s' % e], score=0)); continue
        r.update(m)
        why = []
        if not r.get('hero') and m['size'] != [540, 360]:
            why.append('tile size %dx%d' % tuple(m['size']))
        if m['lap'] < LAP_BLUR and m['lapMax'] < LAP_CELL:
            why.append('blurry (Laplacian %.0f, best cell %.0f)' % (m['lap'], m['lapMax']))
        if m['mean'] < DARK:
            why.append('very dark (mean %.0f)' % m['mean'])
        if m['mean'] > PALE:
            why.append('very pale (mean %.0f)' % m['mean'])
        if m['std'] < FLAT:
            why.append('flat / low contrast (sd %.0f)' % m['std'])
        hashes.setdefault(m['hash'], []).append(r)
        if why:
            flags.append(dict(r, why=why, score=m['lapMax']))
    # near-duplicates (Hamming <= 4) across different species
    keys = list(hashes.keys())
    dup = 0
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if bin(keys[i] ^ keys[j]).count('1') <= 4:
                a, b = hashes[keys[i]][0], hashes[keys[j]][0]
                if a['species'] != b['species'] and not (a.get('hero') or b.get('hero')):
                    dup += 1
                    flags.append(dict(a, why=['looks like the photo of %s (%s)' % (b['species'], b['tile'])], score=1))
        for x in hashes[keys[i]][1:]:
            if x['species'] != hashes[keys[i]][0]['species'] and not x.get('hero'):
                dup += 1
                flags.append(dict(x, why=['same picture as %s (%s)' % (hashes[keys[i]][0]['species'], hashes[keys[i]][0]['tile'])], score=1))
    nc = sum(1 for r in rows if r.get('commercialOK') is False)
    tiles = set(os.listdir(os.path.join(ROOT, 'species-photos/t')))
    used = set(os.path.basename(r['tile']) for r in rows if '/t/' in r['tile'])
    flags.sort(key=lambda f: f['score'])
    summary = {'checked': n, 'flagged': len(flags), 'nearDuplicates': dup, 'nonCommercialLicence': nc,
               'tilesOnDisk': len(tiles), 'tilesInLicenceData': len(used), 'tilesNotInLicenceData': len(tiles - used)}
    print(json.dumps(summary))
    for f in flags:
        print('%-40s %-28s %s' % (f['species'], f['tile'].replace('species-photos/', ''), '; '.join(f['why'])))
    if out:
        json.dump({'summary': summary, 'flags': [{k: v for k, v in f.items() if k != 'hash'} for f in flags]}, open(out, 'w'), indent=1)
    if sheets:
        os.makedirs(sheets, exist_ok=True)
        per, W, H = 24, 270, 180
        for s in range(0, len(flags), per):
            part = flags[s:s + per]
            S = Image.new('RGB', (6 * W, ((len(part) + 5) // 6) * (H + 30)), 'white'); D = ImageDraw.Draw(S)
            for k, f in enumerate(part):
                x, y = (k % 6) * W, (k // 6) * (H + 30)
                try:
                    S.paste(Image.open(os.path.join(ROOT, f['tile'])).convert('RGB').resize((W, H)), (x, y + 30))
                except Exception:
                    pass
                D.text((x + 2, y + 1), '%d %s' % (s + k, f['species'][:34]), fill='black')
                D.text((x + 2, y + 14), '; '.join(f['why'])[:44], fill='red')
            S.save(os.path.join(sheets, 'flagged-%02d.jpg' % (s // per)), quality=82)


if __name__ == '__main__':
    main()
