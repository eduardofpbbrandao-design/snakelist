"""The Christmas decorations' go-live window, read from events/config.js for tools/xmas_loader.js (__XMLIVE__).

    import xmas_live; xmas_live.window_js(root)   ->  '[1796083200000,1798761600000]'  or  'null'

config.js is the one place for the dates: when its xmasPublic is "auto" (or true) the loader gets the xmas2026
event's [start, end] in ms and switches the decorations on by itself inside that window (see tools/xmas_loader.js);
when xmasPublic is false it gets null and only the ?christmas preview switch turns them on. Used by build-site.py,
build_species.py and tools/build_artifact.py.
"""
import os, re
from datetime import datetime, timezone


def _ms(iso):
    return int(datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp() * 1000)


def window(root=None):
    root = root or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    src = open(os.path.join(root, "events", "config.js"), encoding="utf-8").read()
    m = re.search(r'^\s*xmasPublic:\s*(true|false|"auto")', src, re.M)
    if not m or m.group(1) == "false":
        return None
    ev = re.search(r'id:\s*"xmas2026".*?\bstart:\s*"([^"]+)",\s*end:\s*"([^"]+)"', src, re.S)
    if not ev:
        raise SystemExit("tools/xmas_live.py: no xmas2026 start/end in events/config.js")
    s, e = _ms(ev.group(1)), _ms(ev.group(2))
    # season-p24: decorUntil (the Christmas decorations and the Cabin, shown to the end of Three Kings Day) - only what is
    # shown; the event's end and the Advent dates (what can be claimed) are unchanged
    du = re.search(r'id:\s*"xmas2026".*?\bdecorUntil:\s*"([^"]+)"', src, re.S)
    if du:
        e = max(e, _ms(du.group(1)))
    # true = on for everyone now: from the dawn of time to the event's end
    return (0 if m.group(1) == "true" else s, e)


def window_js(root=None):
    w = window(root)
    return "null" if w is None else "[%d,%d]" % w


if __name__ == "__main__":
    print(window_js())
