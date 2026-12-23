"""P23 (23 Dec 2026) - remove the neon accent colours at their SOURCE in snakelist-synced.html (docs/quality/design-p23-neon-root.md).

Why neon kept coming back: the night-mode accent green is defined in several layers of tokens (the oldest :root block, sl-ds-css,
sl-ds7-css, sl-shell698-css `--sl-emerald`, sl-ui699-css `--slb-link`) and copied as ~100 hard-coded literals (#9be07c, #8fd46c,
rgba(155,224,124,..), #34d399 ...). Each earlier fix was one more override block on top; any rule that was more specific, came later, or
sat on an element that re-declared the tokens (panels with their own data-sl-theme) showed the old neon again. This script changes the
values themselves, everywhere, to the calm sage-emerald family, so there is nothing left underneath to come back.
Left alone on purpose: the wordmark/logo (#9fe08a etc.), the Sightings styles (another helper owns them), festive gold/red art.
Idempotent: running it again changes nothing.   python3 tools/design/neon_root_fix.py
"""
import pathlib, re

MAP = [  # neon literal -> natural replacement (same role, same lightness, saturation about halved)
    ("#9be07c", "#a3d4b0"), ("#8fd46c", "#93cfa5"), ("#b8f09f", "#b9e0c5"), ("#a5e486", "#a7d9b6"), ("#7cc35a", "#80bf94"),
    ("rgba(155,224,124", "rgba(163,212,176"), ("rgba(155, 224, 124", "rgba(163, 212, 176"), ("rgba(143,212,108", "rgba(147,207,165"),
    ("#34d399", "#7fbf98"), ("#6ee7b7", "#94cdaa"), ("rgba(52,211,153", "rgba(127,191,152"),
]
SKIP_BLOCK = re.compile(r"sight", re.I)   # Sightings styles: not ours


def block_id(s, i):
    j, jc = s.rfind("<style", 0, i), s.rfind("</style>", 0, i)
    if j > jc:
        m = re.search(r'id="([^"]+)"', s[j:j + 120])
        return m.group(1) if m else ""
    return ""


def selector(s, i):
    ob = s.rfind("{", 0, i)
    return s[max(s.rfind("}", 0, ob), s.rfind("*/", 0, ob)) + 1:ob]


def main():
    p = pathlib.Path(__file__).resolve().parents[2] / "snakelist-synced.html"
    s = p.read_text(encoding="utf8")
    n = 0
    for old, new in MAP:
        out, last = [], 0
        for m in re.finditer(re.escape(old), s, re.I):
            i = m.start()
            if SKIP_BLOCK.search(block_id(s, i)) or SKIP_BLOCK.search(selector(s, i)[-200:]):
                continue
            out.append(s[last:i]); out.append(new); last = m.end(); n += 1
        out.append(s[last:]); s = "".join(out)
    p.write_text(s, encoding="utf8")
    print(f"replaced {n} neon colour values")


if __name__ == "__main__":
    main()
