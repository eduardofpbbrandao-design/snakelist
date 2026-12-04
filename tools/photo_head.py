#!/usr/bin/env python3
"""Where the snake's head is in each SnakeList photo, so the card's photo strip shows the head (F60).

Eduardo (3 Dec 2026): "photos should always be centred to the eyes or head."

The checklist card shows a 2.2:1 strip of each photo tile (species-photos/t/<sheet>-<n>.webp, 540x360, so the strip is
68% of the photo's height, at full width); the share picture of your sightings uses the same strip. Where that strip sits
is the 4th field of each species in the #photo-index of snakelist-synced.html (it[3], the strip's top for the old 2.5:1
band - 0.2 = the middle). Most photos had never been placed (0.2), and the strip often sat on a coil with the head cut off.

data/photo-head.json holds, for every photo tile, how far down the photo the snake's head (its eye) is: 0 = top edge,
1 = bottom edge. It was read by eye, photo by photo, from contact sheets with 25/50/75% guide lines (an automatic
detector was right only about 1 time in 3, so it is not used). A photo with no head in view (only coils) has the
middle of the snake instead. Horizontal position is not stored: every crop of these photos keeps the full width.

    python3 tools/photo_head.py           report: how many strips miss the head / would change
    python3 tools/photo_head.py --apply   centre the strip on the head in snakelist-synced.html (then build-site.py)
    python3 tools/photo_head.py --auto    also list card photos with NO head position and an automatic guess for each

--auto (4 Dec 2026, Eduardo: "automatically centre the snake"): a photo added later without a hand-read head position
gets a guess from a simple saliency measure (sharp edges + colour that differs from the photo's border, weighted to the
middle), blended half-and-half with 0.45. Measured on 1,013 hand-read photos it puts the head inside the strip about as
often as a fixed 0.45 does (both ~90-95%), so it is a fallback only: --auto prints the guesses and adds them to
data/photo-head.json, so LOOK at each new photo and correct its value by eye. (The 13 new-species
card photos of v6.64 were read by eye on 4 Dec 2026; the guess was wrong for 6 of them.)

A strip placed by hand earlier (any value but the default 0.2) is kept when the head already sits well inside it
(at least 20% of the photo's height from the strip's top and bottom, so near its middle); otherwise it is moved so the head is in the
middle of the strip (or as near as the photo's edges allow). Running it again changes nothing.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "snakelist-synced.html")
DATA = os.path.join(ROOT, "data", "photo-head.json")

TILE_H = 360 / 540                  # photo tile height / width
BAND = (1 / 2.2) / TILE_H           # the card strip's height as a share of the photo's height (0.682)
OLD = (1 / 2.5) / TILE_H            # the old 2.5:1 band it[3] was picked for (0.6)
SHIFT = (OLD - BAND) / 2            # it[3] -> the strip's top today (see the photo-index script in the app)
MARGIN = 0.2


def strip_top(it3):
    return max(0.0, min(1 - BAND, (0.2 if it3 is None else it3) + SHIFT))


def offset_for(head):
    """it[3] that puts the strip's middle on the head (the app clamps it to the photo)"""
    return round(max(0.0, min(0.4, head - BAND / 2 - SHIFT)), 3)


def estimate(path):
    """automatic guess of the head's height in a photo (0 top .. 1 bottom); needs Pillow + numpy"""
    import numpy as np
    from PIL import Image, ImageFilter
    im = Image.open(path).convert("RGB").resize((180, 120))
    a = np.asarray(im, dtype=np.float32) / 255
    blur = lambda x: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), dtype=np.float32) / 255
    e = blur(np.asarray(im.convert("L").filter(ImageFilter.FIND_EDGES), dtype=np.float32) / 255)
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    c = blur(np.sqrt(((a - border.mean(0)) ** 2).sum(2)))
    s = ((e / (e.max() + 1e-6)) * 0.6 + (c / (c.max() + 1e-6)) * 0.4) ** 2
    yy = np.linspace(0, 1, s.shape[0])
    prof = s.sum(1) * (1 - 0.6 * (yy - 0.5) ** 2)
    y = float((prof * yy).sum() / prof.sum())
    return round(0.5 * min(0.85, max(0.15, y)) + 0.5 * 0.45, 3)


def plan(D, heads):
    changes, missed_before, missed_after = {}, 0, 0
    for sid, it in D["items"].items():
        if "Illustration" in it[2]: continue
        key = "%d-%d" % (it[0], it[1])
        if key not in heads: continue
        hy = heads[key]
        cur = it[3] if len(it) > 3 else None
        top = strip_top(cur)
        if not (top <= hy <= top + BAND): missed_before += 1
        default = cur is None or abs(cur - 0.2) < 1e-9
        good = top + MARGIN <= hy <= top + BAND - MARGIN
        new = cur if (good and not default) else offset_for(hy)
        nt = strip_top(new)
        if not (nt <= hy <= nt + BAND): missed_after += 1
        if new != cur: changes[sid] = (cur, new, hy)
    return changes, missed_before, missed_after


def main():
    app = open(APP, encoding="utf-8").read()
    m = re.search(r'(<script type="application/json" id="photo-index">)(.*?)(</script>)', app, re.S)
    D = json.loads(m.group(2))
    heads = json.load(open(DATA, encoding="utf-8"))
    if "--auto" in sys.argv:
        added = {}
        for sid, it in D["items"].items():
            key = "%d-%d" % (it[0], it[1])
            tile = os.path.join(ROOT, "species-photos", "t", key + ".webp")
            if "Illustration" in it[2] or key in heads or key in added or not os.path.exists(tile): continue
            added[key] = estimate(tile)
            print("  %s (%s): automatic guess %.2f - check it by eye" % (key, sid, added[key]))
        if added:
            heads.update(added)
            open(DATA, "w", encoding="utf-8").write(json.dumps(heads, separators=(",", ":")))
    changes, before, after = plan(D, heads)
    default = sum(1 for c in changes.values() if c[0] is None or abs(c[0] - 0.2) < 1e-9)
    print("%d photos with a head position; %d strips missed the head before, %d after" % (len(heads), before, after))
    print("%d strips to move (%d never placed, %d placed earlier but off the head)" % (len(changes), default, len(changes) - default))
    if "--apply" in sys.argv and changes:
        for sid, (cur, new, hy) in changes.items():
            it = D["items"][sid]
            while len(it) < 4: it.append(None)
            it[3] = new
        js = json.dumps(D, ensure_ascii=False, separators=(",", ":"))
        app = app[: m.start(2)] + js + app[m.end(2):]
        open(APP, "w", encoding="utf-8").write(app)
        print("written to snakelist-synced.html")


if __name__ == "__main__":
    main()
