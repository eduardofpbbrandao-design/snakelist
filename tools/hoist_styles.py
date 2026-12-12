"""Move every top-level <style> block of the app page up next to the first one, keeping their order.

Why: snakelist-synced.html is ~14 MB and many style blocks sit near its end. A browser paints the
page before it has read that far, so the Checklist filter buttons (and other parts) were drawn with
early styles, then re-styled several times while loading - they visibly jumped on iPad (v7.03).
Keeping the blocks in the same order keeps the cascade the same, so the finished page looks the same.

Used by build-site.py (website) and tools/build_artifact.py (claude.ai test copy).
The source file itself is left alone.
"""
import re

_OPEN = re.compile(r'<(script|style|template|noscript|textarea)\b[^>]*>', re.I)


def style_spans(html):
    """(start, end) of every top-level <style>...</style> (ones inside scripts, templates... are skipped)."""
    blocks = []
    i = 0
    while True:
        m = _OPEN.search(html, i)
        if not m:
            break
        tag = m.group(1).lower()
        close = _find_close(html, tag, m.end())
        if close < 0:
            break
        end = html.find('>', close) + 1
        if tag == 'style':
            blocks.append((m.start(), end))
        i = end
    return blocks


def hoist(html):
    blocks = style_spans(html)
    if len(blocks) < 2:
        return html
    first_end = blocks[0][1]
    moved = [html[a:b] for a, b in blocks[1:]]
    out = [html[:first_end], '\n', '\n'.join(moved)]
    pos = first_end
    for a, b in blocks[1:]:
        out.append(html[pos:a])
        pos = b
    out.append(html[pos:])
    return ''.join(out)


def _find_close(html, tag, start):
    m = re.compile(r'</' + tag + r'\s*>', re.I).search(html, start)
    return m.start() if m else -1


if __name__ == '__main__':
    import sys
    src, dst = sys.argv[1], sys.argv[2]
    s = open(src, encoding='utf-8').read()
    open(dst, 'w', encoding='utf-8').write(hoist(s))
