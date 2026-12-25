"""D24-DARKPAGES (24 Dec 2026, Eduardo: "Light Mode -> every page/component light; Dark -> all dark; default -> consistently
follows default"). The species, country, family, genus, region and city pages were styled for night only through
@media (prefers-color-scheme:dark): they followed the DEVICE, never the theme picked in SnakeList (Settings > Appearance,
saved as snakelist.theme / sl-open-theme). With the app on Dark and the phone on Light they stayed light (and the other way
round), while the website pages around them (Install, About...) followed the app: dark and light mixed from page to page.

theme_css(css) rewrites every such block so the page follows the same choice as the app:
  @media (prefers-color-scheme:dark){ A{x} }
becomes
  @media (prefers-color-scheme:dark){ :where(:root:not([data-theme=light])) A{x} }   - "device" (no choice saved): as before
  :where(:root[data-theme=dark]) A{x}                                               - Dark picked in the app
The page's <head> sets data-theme on <html> from the saved choice before anything is drawn (THEME_HEAD below), so there is
no flash of the wrong theme. :where() adds no specificity, so every rule wins and loses exactly where it did before.
Rules already written for the app's own attribute ([data-sl-theme=dark]) also answer to data-theme. Running it twice
changes nothing.
"""
import re

LIGHT_OFF = ":not([data-theme=light])"
DARK_ON = "[data-theme=dark]"
# the page's theme, before the first paint (no braces and no percent signs: the page templates are filled with .format() and %)
THEME_HEAD = ('<script>var slT=localStorage.getItem("sl-open-theme");slT=slT==="light"||slT==="dark"?slT:slT==="device"?null:'
              '(localStorage.getItem("snakelist.theme")||localStorage.getItem("sl-theme"));'
              'if(slT==="dark"||slT==="light")document.documentElement.setAttribute("data-theme",slT)</script>')


def _block_end(s, i):
    """s[i] == '{' : the index just after its matching '}' (strings and comments skipped)"""
    depth, n = 0, len(s)
    while i < n:
        c = s[i]
        if c in "\"'":
            j = i + 1
            while j < n and s[j] != c:
                j += 2 if s[j] == "\\" else 1
            i = j + 1; continue
        if s.startswith("/*", i):
            j = s.find("*/", i + 2); i = n if j < 0 else j + 2; continue
        if c == "{": depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0: return i + 1
        i += 1
    return n


def _split_sel(sel):
    out, depth, cur, q = [], 0, "", None
    for c in sel:
        if q:
            cur += c
            if c == q: q = None
            continue
        if c in "\"'": q = c
        elif c in "([": depth += 1
        elif c in ")]": depth -= 1
        elif c == "," and depth == 0:
            out.append(cur); cur = ""; continue
        cur += c
    out.append(cur)
    return [x.strip() for x in out if x.strip()]


def _prefix_one(sel, cond):
    m = re.match(r"(:root|html)(?![\w-])", sel)
    if m: return m.group(1) + ":where(" + cond + ")" + sel[m.end():]
    return ":where(:root" + cond + ") " + sel


def _prefix_rules(body, cond):
    """every rule in a block's body with its selectors limited to `cond` on <html> (nested at-rules followed into)"""
    out, i, n = [], 0, len(body)
    while i < n:
        j = body.find("{", i)
        if j < 0: out.append(body[i:]); break
        pre = body[i:j]; k = _block_end(body, j)
        inner = body[j + 1:k - 1]
        lead = pre[:len(pre) - len(pre.lstrip())]; sel = pre.strip()
        if sel.startswith("@"):
            if re.match(r"@(media|supports|container|layer)\b", sel):
                out.append(lead + sel + "{" + _prefix_rules(inner, cond) + "}")
            else:
                out.append(pre + "{" + inner + "}")
        else:
            out.append(lead + ",".join(_prefix_one(x, cond) for x in _split_sel(sel)) + "{" + inner + "}")
        i = k
    return "".join(out)


_MQ = re.compile(r"@media\s*([^{;]*?)\(\s*prefers-color-scheme\s*:\s*dark\s*\)([^{;]*)\{")


def theme_css(css):
    if "/*sl-theme-css*/" in css: return css
    out, i = [], 0
    while True:
        m = _MQ.search(css, i)
        if not m: out.append(css[i:]); break
        out.append(css[i:m.start()])
        j = m.end() - 1; k = _block_end(css, j); body = css[j + 1:k - 1]
        rest = (m.group(1) + m.group(2)).strip()
        rest = re.sub(r"^and\s+|\s+and$", "", re.sub(r"\band\s+and\b", "and", rest)).strip()
        out.append(css[m.start():m.end()] + _prefix_rules(body, LIGHT_OFF) + "}")
        dark = _prefix_rules(body, DARK_ON)
        out.append(("@media " + rest + "{" + dark + "}") if rest else dark)
        i = k
    res = "".join(out)
    # the rules written for the app's own attribute answer to the pages' attribute too
    res = re.sub(r'\[data-sl-theme=(?:"dark"|dark)\]', ':is([data-sl-theme=dark],[data-theme=dark])', res)
    return "/*sl-theme-css*/" + res


if __name__ == "__main__":
    t = ("a{color:red}@media (prefers-color-scheme:dark){:root{--bg:#000}html.x .y,body.sp-fg p{color:#fff}}"
         "@media (max-width:999px) and (prefers-color-scheme:dark){.q{color:blue}}[data-sl-theme=\"dark\"] *{--z:1}")
    print(theme_css(t))
    assert theme_css(theme_css(t)) == theme_css(t)
