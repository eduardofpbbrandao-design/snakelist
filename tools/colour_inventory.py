#!/usr/bin/env python3
"""Colour inventory of snakelist-synced.html (p18 buttons/colours round).
Counts every hex / rgb() colour, groups near-identical ones, and flags "neon" (very saturated + bright, e.g. bright
yellow-green fills), "harsh pure" (#ff0000, #00ff00, #0000ff...) and off-brand hues. Prints a table; --json writes it.
Usage: python3 tools/colour_inventory.py [file] [--json out.json] [--top N]"""
import re, sys, json, colorsys, collections

def parse(c):
    c = c.strip().lower()
    if c.startswith('#'):
        h = c[1:]
        if len(h) in (3, 4): h = ''.join(x * 2 for x in h[:3])
        elif len(h) in (6, 8): h = h[:6]
        else: return None
        try: return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
        except ValueError: return None
    m = re.match(r'rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)', c)
    return tuple(int(x) for x in m.groups()) if m else None

def classify(rgb):
    r, g, b = (x / 255 for x in rgb)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    hue = h * 360
    tags = []
    if s > 0.85 and 0.42 < l < 0.72: tags.append('neon')
    if rgb in [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 0), (0, 255, 255), (255, 0, 255)]: tags.append('pure')
    if s > 0.7 and 0.45 < l < 0.75 and 70 <= hue <= 100: tags.append('yellow-green')
    if s > 0.6 and l > 0.4 and (190 <= hue <= 300): tags.append('off-brand blue/purple')
    if s > 0.75 and l > 0.5 and (300 < hue <= 340): tags.append('off-brand pink')
    return hue, l, s, tags

def main():
    a = sys.argv[1:]
    f = next((x for x in a if not x.startswith('--') and not (a.index(x) and a[a.index(x) - 1] in ('--json', '--top'))), 'snakelist-synced.html')
    top = int(a[a.index('--top') + 1]) if '--top' in a else 40
    src = open(f, encoding='utf-8').read()
    # only CSS-looking places: style blocks, style="" attributes and JS strings that set colours all count
    found = re.findall(r'(?<![&\w])(?:#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b(?![0-9a-zA-Z_-]))|rgba?\(\s*\d+[ ,]+\d+[ ,]+\d+[^)]*\)', src)
    cnt = collections.Counter()
    for c in found:
        rgb = parse(c)
        if rgb: cnt['#%02x%02x%02x' % rgb] += 1
    rows = []
    for hx, n in cnt.most_common():
        rgb = parse(hx); hue, l, s, tags = classify(rgb)
        rows.append({'hex': hx, 'n': n, 'hue': round(hue), 'l': round(l, 2), 's': round(s, 2), 'flags': tags})
    print('%d colour mentions, %d distinct colours' % (sum(cnt.values()), len(cnt)))
    print('\nmost used:')
    for r in rows[:top]: print('  %-8s %5d  h%3d l%.2f s%.2f %s' % (r['hex'], r['n'], r['hue'], r['l'], r['s'], ','.join(r['flags'])))
    fl = [r for r in rows if r['flags']]
    print('\nflagged (%d):' % len(fl))
    for r in fl[:top * 2]: print('  %-8s %5d  %s' % (r['hex'], r['n'], ','.join(r['flags'])))
    if '--json' in a: json.dump({'mentions': sum(cnt.values()), 'distinct': len(cnt), 'rows': rows}, open(a[a.index('--json') + 1], 'w'), indent=1)

if __name__ == '__main__': main()
