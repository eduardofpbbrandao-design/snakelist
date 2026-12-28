"""One page per snake species (species/<id>.html), an A-Z index (species/index.html), the shared
world map they colour in (species/world.svg) and their style/script - all generated from the app
file, so the pages always match the checklist. Called by build-site.py.
"""
import json, re, html as H, os, base64, unicodedata, datetime
import sys as _sys_e; _sys_e.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "tools")); import etymology as ETY  # where the names come from
_sys_e.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "tools", "licence"))  # policy.py (photo licences)

SITE = "https://snakelist.com/"
FX_CSS = FX_JS = ""  # v5.78: filled in by build() from the app (the site-wide button hover)
OUT = "species"
# gallery-p24: each species' extra photos (tools/gallery_photos.py), {id: [[pid, ext, w, h, by, lic, obs, tags, ssp(, host)], ...]}
try:
    G24 = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "species-photos", "gallery.json"), encoding="utf-8"))["s"]
except (OSError, ValueError, KeyError):
    G24 = {}
AUTHOR = "Eduardo Brandao"


def slugify(t):
    """the same as the app's SL_SLUG: plain letters and digits joined by dashes"""
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(ch for ch in t if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def page_name(c):
    """species/<common-name>-<scientific-name>, or just the scientific name when there is no common one"""
    n = slugify(c["name"]) if not c["is_sci"] else ""
    return (n + "-" + c["id"]) if n and n != c["id"] else c["id"]


REDIRECT = """<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{name}</title><meta name="robots" content="noindex">
<link rel="canonical" href="{url}"><meta http-equiv="refresh" content="0; url={page}">
<script>location.replace("{page}" + location.search + location.hash)</script></head><body><a href="{page}">{name}</a></body></html>
"""


# the header and footer every SnakeList page shares (the static pages use the same markup):
# the app icon and the SnakeList wordmark going home, then the app, the species directory,
# the install guide and the About page. rel = the way back to the site root ("../", "../../")
# v5.93: every See more / See all / Show less button on the pages looks exactly like "See all families" on the app's home page: a
# small plain pill (Inter 500 12px, 4px 11px, the app's border, surface and muted-text colours); pointed at, its border turns
# green and its words darker, like See all families (no dark hover any more - Eduardo wanted the hover as it was before).
# "html" in front: wd.js adds its own .sl-more-btn style later in the page.
SEEMORE_CSS = (
    "html .sp-fmore,html .sp-all,html .sl-more-btn,details>summary::after{display:inline-flex;align-items:center;gap:0;min-height:0;margin:8px 0 0;"
    "font:500 12px/1.35 Inter,system-ui,-apple-system,Segoe UI,sans-serif;padding:4px 11px;border-radius:999px;border:1px solid #c8d6bc;"
    "background:#f6faf1;color:#55614f;box-shadow:none;cursor:pointer;transition:border-color .15s ease,color .15s ease}\n"
    "html .sp-fmore,details>summary::after{margin:0}html .sp-fmore::after{display:none}html:not(.js) .sp-all{display:none}html .sp-all[hidden],html .sl-more-btn[hidden],html .sp-fmore[hidden]{display:none}\n"
    "html .sp-fmore:hover,html .sp-all:hover,html .sl-more-btn:hover,details>summary:hover::after{border-color:#8fbf8f;color:#24321f}\n"
    "@media (prefers-color-scheme:dark){:root{--sl-sb:rgba(155,224,124,.72);--sl-sb-hover:#b8f09f}}\n"
    "@media (prefers-color-scheme:dark){html .sp-fmore,html .sp-all,html .sl-more-btn,details>summary::after{border-color:#37855f;background:#24684a;color:#a8c9b4}"
    "html .sp-fmore:hover,html .sp-all:hover,html .sl-more-btn:hover,details>summary:hover::after{border-color:#6fbf8a;color:#dff5d6}}\n")
# ---- PREVIEW "design" (Settings > Previews > New design; localStorage sl-art-preview-design = "1") ----
# The pages look exactly as before for everyone else. With the preview on, DS_HEAD (in every page's <head>, right after
# its stylesheet) puts the class sl-pv-design on <html> before anything is drawn and loads Inter and Fraunces; the CSS
# below and the app's "sl-ds shared" block (both scoped under html.sl-pv-design by tools/ds_scope.py) then apply.
# DS_OVR_*: only the rules the overhaul changed in CSS / REAL_CSS / SEEMORE_CSS / COUNTRY_CSS, made by tools/ds_scope.diff.
# (No braces and no percent signs in DS_HEAD: the page templates are filled with .format() and with %.)
from ds_scope import DS_HEAD  # (in tools/ds_scope.py: build_regions.py uses it too)
# D24-DARKPAGES: the species / country / family / genus / region / city pages follow the theme picked in the app (Settings >
# Appearance), not only the device: its saved choice on <html data-theme> before the first paint, and every night-only CSS
# rule answering to it (tools/theme_css.py)
from theme_css import theme_css, THEME_HEAD
DS_HEAD = DS_HEAD + THEME_HEAD
# the words that change with the preview: both are in the page, one is shown (.ds-o = today's, .ds-n = the new one)
DS_WORDS_CSS = ".ds-n{display:none}html.sl-pv-design .ds-n{display:inline}html.sl-pv-design .ds-o{display:none}\n"

# ==== v7.06 pages2: Fraunces really loads on the generated pages ======================================================
# The pages' CSS asked for "Fraunces, Georgia" but nothing loaded Fraunces (only the design preview did), so visitors saw
# Georgia (Liberation Serif / Noto Serif on Linux / Android). Now it is self-hosted next to sp.css (species/fonts/, SIL Open
# Font License 1.1 - species/fonts/OFL.txt; Google Fonts' latin and latin-ext subsets, the roman instanced to weights
# 500-700 with fontTools, optical size axis kept), requested by the CSS (preloads: see FONT_PRELOAD) and swapped in with
# font-display:swap. The italic (only the 16px "fact" line under a species' name) is font-display:optional: a late swap
# there re-wrapped a 3-line paragraph to 2 lines and moved the whole page (CLS 0.13 on a throttled desktop load). "Fraunces Fallback" / "Fraunces Fallback T" are Georgia and Times New Roman (Liberation Serif) scaled
# to Fraunces' width and line metrics (size-adjust from measured text widths and capsize's Georgia / Times metrics;
# ascent 0.978 em, descent 0.255 em), so the swap does not move the text. fr_stack() puts them into every font stack.
_FR_LATIN = ("U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,"
             "U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD")
_FR_EXT = ("U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,"
           "U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF")


def _fr_fallback(fam, local, style, weight, size):
    return ('@font-face{font-family:"%s";src:%s;font-style:%s;font-weight:%s;size-adjust:%.1f%%;ascent-override:%.1f%%;'
            'descent-override:%.1f%%;line-gap-override:0%%}\n' % (fam, ",".join('local("%s")' % x for x in local), style, weight,
                                                                 size * 100, 97.8 / size, 25.5 / size))


FONT_CSS = ("/* v7.06 pages2: Fraunces, self-hosted (SIL OFL 1.1, fonts/OFL.txt), with metric-matched fallbacks */\n"
            '@font-face{font-family:Fraunces;font-style:normal;font-weight:500 700;font-display:swap;src:url(fonts/fraunces-latin.woff2) format("woff2");unicode-range:%s}\n'
            '@font-face{font-family:Fraunces;font-style:normal;font-weight:500 700;font-display:swap;src:url(fonts/fraunces-latin-ext.woff2) format("woff2");unicode-range:%s}\n'
            '@font-face{font-family:Fraunces;font-style:italic;font-weight:400;font-display:optional;src:url(fonts/fraunces-italic-latin.woff2) format("woff2");unicode-range:%s}\n'
            '@font-face{font-family:Fraunces;font-style:italic;font-weight:400;font-display:optional;src:url(fonts/fraunces-italic-latin-ext.woff2) format("woff2");unicode-range:%s}\n'
            % (_FR_LATIN, _FR_EXT, _FR_LATIN, _FR_EXT)
            + _fr_fallback("Fraunces Fallback", ["Georgia Bold", "Georgia-Bold"], "normal", "600 900", 0.951)
            + _fr_fallback("Fraunces Fallback", ["Georgia", "Georgia-Regular"], "normal", "100 599", 1.073)
            + _fr_fallback("Fraunces Fallback", ["Georgia Italic", "Georgia-Italic"], "italic", "100 900", 0.988)
            + _fr_fallback("Fraunces Fallback T", ["Times New Roman Bold", "TimesNewRomanPS-BoldMT", "Liberation Serif Bold", "LiberationSerif-Bold"], "normal", "600 900", 1.14)
            + _fr_fallback("Fraunces Fallback T", ["Times New Roman", "TimesNewRomanPSMT", "Liberation Serif", "LiberationSerif"], "normal", "100 599", 1.178)
            + _fr_fallback("Fraunces Fallback T", ["Times New Roman Italic", "TimesNewRomanPS-ItalicMT", "Liberation Serif Italic", "LiberationSerif-Italic"], "italic", "100 900", 1.10))


def fr_stack(css):
    """every heading font stack becomes Fraunces + the metric-matched fallbacks + Georgia: 'Fraunces,Georgia' stacks, and
    the older 'Georgia,serif' ones (sp.css's generic h1/h2 and the country, family, genus and region pages used Georgia
    outside the design preview because Fraunces was never loaded - now it is, so they use the same heading face)"""
    css = css.replace("Fraunces,Georgia", "\0FR\0")
    css = re.sub(r"(font(?:-family)?:[^;{}]*?)\bGeorgia\b", "\\1\0FR\0", css)
    return css.replace("\0FR\0", 'Fraunces,"Fraunces Fallback","Fraunces Fallback T",Georgia')


# Font preloads. Measured on a throttled phone / desktop (150 ms, 1.6 Mbps, 4x CPU; docs/quality/pages2-v706.md):
# preloading the roman (60 KB) + italic made first paint 400-500 ms later than before, because the fonts took the
# bandwidth the HTML and CSS needed. The roman therefore is NOT preloaded: it is requested with the CSS and swapped in
# over the metric-matched fallback (FCP back to the old value, CLS 0.001-0.008 on country pages). Species pages preload
# only the small italic (42 KB, the "fact" line under the name): without it that paragraph sometimes re-wrapped
# (CLS 0.027 on 2 of 5 boomslang phone loads); with it CLS 0.006 on every load, for about +180 ms first paint.
FONT_PRELOAD = ''
FONT_PRELOAD_UP = ''
FONT_PRELOAD_SP = '<link rel="preload" href="fonts/fraunces-italic-latin.woff2" as="font" type="font/woff2" crossorigin>'
# ==== v7.06 pages2 end ================================================================================================
# country pages: "Harmless" in the Venom & danger menu, and the Go to another country box (the preview's wording and look)
DS_PAGE_JS = (r"""(function(){if(!document.documentElement.classList.contains('sl-pv-design'))return;"""
              r"""[].forEach.call(document.querySelectorAll('#cy-v option[value=hl]'),function(o){o.textContent=o.textContent.replace(/^Harmless/,'Low risk')});"""
              r"""var q=document.getElementById('cy-jq');if(q){q.type='search';q.placeholder='Go to another country\u2026'}})();""" + "\n")
DS_OVR_SEEMORE = "html.sl-pv-design .sp-fmore,html.sl-pv-design .sp-all,html.sl-pv-design .sl-more-btn,html.sl-pv-design details>summary::after{display:inline-flex;align-items:center;gap:0;min-height:0;margin:8px 0 0;font:600 13.5px/1.35 Inter,system-ui,-apple-system,Segoe UI,sans-serif;padding:7px 14px;border-radius:999px;border:1px solid #c8d6bc;background:#f6faf1;color:#55614f;box-shadow:none;cursor:pointer;transition:border-color .15s ease,color .15s ease}\n@media (prefers-color-scheme:dark){html.sl-pv-design .sp-fmore,html.sl-pv-design .sp-all,html.sl-pv-design .sl-more-btn,html.sl-pv-design details>summary::after{border-color:#2f6d50;background:#1a4d37;color:#d2e6d8}}\n"
DS_OVR_SP = "html.sl-pv-design .sp-cities h3{font:700 16px Fraunces,Georgia,serif;margin:0 0 4px}\nhtml.sl-pv-design .sp-states h3{font:700 16px Fraunces,Georgia,serif;margin:0 0 4px}\nhtml.sl-pv-design{--bg:#f1f6ee;--card:#fbfdf9;--text:#1d6b33;--muted:#3e6b48;--line:#d5e4cf;--g:#58b351;--land:#d7dccb;--on:#58b351;--in:#e07a1f;--sea:#e3ecef;--tag:#e3f0dc;--tagline:#a9cf9c;--link:#2a7a2f;--link-hover:#24321f}\n@media (prefers-color-scheme:dark){html.sl-pv-design{--bg:#123526;--card:#1a4d37;--text:#dff5d6;--muted:#c6dfcf;--line:#2f6d50;--g:#58b351;--land:#3a7c5a;--on:#58b351;--in:#f0a04b;--sea:#1b5034;--tag:#215c42;--tagline:#4a9a6c;--link:#dcf7d0;--link-hover:#9be07c}}\nhtml.sl-pv-design .sp-logo{font:700 26px Fraunces,Georgia,serif;color:var(--g);text-decoration:none}\nhtml.sl-pv-design h1{font:700 clamp(30px,5vw,44px)/1.1 Fraunces,Georgia,serif;margin:0}\nhtml.sl-pv-design h2{font:700 22px Fraunces,Georgia,serif;margin:0 0 8px}\nhtml.sl-pv-design .sp-relh{font:700 16px Fraunces,Georgia,serif;margin:10px 0 4px}\nhtml.sl-pv-design .sp-sec h3{font:700 17px Fraunces,Georgia,serif;margin:16px 0 4px}\nhtml.sl-pv-design .sp-fossilfig b{font:700 18px Fraunces,Georgia,serif}\nhtml.sl-pv-design .sp-rl-hd h2{margin:0;font:700 21px/1.2 Fraunces,Georgia,serif}\nhtml.sl-pv-design .sp-rl-sci{font:italic 400 16px Fraunces,Georgia,serif;color:#2e7d4f;white-space:nowrap}\nhtml.sl-pv-design .sp-rl-rec h3{margin:0 0 2px;font:700 19px Fraunces,Georgia,serif;color:#1f7a3a}\nhtml.sl-pv-design .sp-rl-mb{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:10px 2px;border:0;background:none;color:var(--text);font:700 17px Fraunces,Georgia,serif;text-align:left;cursor:pointer}\n"
DS_OVR_COUNTRY = "html.sl-pv-design .cy-crumbs li+li:before{content:\"\u203a\";margin:0 8px;color:var(--tagline)}\nhtml.sl-pv-design .cy-jump input{width:210px;max-width:60vw;font:inherit;font-size:14.5px;padding:8px 10px 8px 34px;min-height:40px;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%234b7a55' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E\")!important;background-repeat:no-repeat!important;background-position:10px 50%!important;background-size:16px!important;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--text)}\nhtml.sl-pv-design .cy-head h1{font:700 clamp(28px,4.4vw,40px)/1.12 Fraunces,Georgia,serif;margin:0;overflow-wrap:anywhere}\nhtml.sl-pv-design .cy-fg h2{font:700 19px Fraunces,Georgia,serif;margin:0 0 4px}\nhtml.sl-pv-design .cy-tools label{display:flex;flex-direction:column;gap:3px;min-width:0;max-width:100%}\nhtml.sl-pv-design .cy-name{font:700 16.5px/1.25 Fraunces,Georgia,serif;overflow-wrap:anywhere}\nhtml.sl-pv-design .cy-sec h2{font:700 21px Fraunces,Georgia,serif;margin:0 0 6px}\nhtml.sl-pv-design .cy-flogo{font:700 17px Fraunces,Georgia,serif;color:var(--g);text-decoration:none}\n"
# v5.93: the app's Report button (a bug or an idea for the creator) on every page too, at the end of the header, top right
PAGE_REPORT_CSS = (
    ".sl-report{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;margin-left:6px;flex:none;align-self:center;"
    "border-radius:10px;border:1px solid var(--line,#d5e4cf);background:var(--card,#fbfdf9);color:var(--text,#1d6b33);cursor:pointer;padding:0}"
    ".sl-report svg{width:16px;height:16px}.sl-report:focus-visible{outline:2px solid #58b351;outline-offset:2px}\n"
    # layout-p28 (28 Dec 2026): the button is in the header's own flex row (after the nav), not position:absolute over it - at 600 px
    # and on landscape phones the absolute button sat on top of the nav's last link ("About" / "Support")
    "header.sl-top>nav,header.site-top .site-wrap>nav{margin-left:auto}.sl-report{order:3}\n"
    "@media (max-width:640px){.sl-report{order:1;margin-left:auto}header.sl-top>nav,header.site-top .site-wrap>nav{order:2;flex:1 1 100%;margin-left:0}}\n"
    ".sl-rep-sheet{position:fixed;inset:0;z-index:9000;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(8,20,12,.55)}"
    ".sl-rep-sheet.open{display:flex}.sl-rep-card{width:min(460px,100%);max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;border-radius:16px;padding:20px 20px 18px;"
    "background:var(--card,#fbfdf9);color:var(--text,#1d6b33);border:1px solid var(--line,#d5e4cf);box-shadow:0 18px 50px rgba(0,0,0,.35);font:400 14px/1.5 Inter,system-ui,sans-serif;text-align:left}"
    ".sl-rep-card h2{margin:0 0 6px;font-size:20px;line-height:1.25}.sl-rep-card p{margin:0 0 12px;color:var(--muted,#4b7a55)}"
    ".sl-rep-kinds{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.sl-rep-kinds button,.sl-rep-acts button{font:600 13px Inter,system-ui,sans-serif;"
    "padding:7px 12px;border-radius:999px;border:1px solid var(--line,#d5e4cf);background:transparent;color:var(--text,#1d6b33);cursor:pointer}"
    ".sl-rep-kinds button.on{background:#3f8f3a;border-color:#3f8f3a;color:#fff}"
    ".sl-rep-card textarea{box-sizing:border-box;width:100%;min-height:110px;padding:10px 12px;border-radius:10px;border:1px solid var(--line,#d5e4cf);background:var(--bg,#f1f6ee);color:var(--text,#1d6b33);font:inherit;resize:vertical}"
    ".sl-rep-acts{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}.sl-rep-acts button{border-radius:10px}.sl-rep-acts .go{background:#3f8f3a;border-color:#3f8f3a;color:#fff}"
    ".sl-rep-note{min-height:1em;margin:8px 0 0!important;font-size:13px}.sl-rep-note a{color:var(--link,#2a7a2f)}\n")
# the Christmas preview switch, shared with build-site.py (the source, with its notes, is tools/xmas_loader.js)
XMAS_LOADER_JS = (open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tools", "xmas_loader.js"), encoding="utf-8").read().split("*/", 1)[1].strip()
                  .replace("__ROOT__", 'new URL("../",document.currentScript&&document.currentScript.src||L.href).href')
                  .replace("__KIND__", '(L.href.indexOf(root+"species/")===0?"xm-sp":"xm-site")')
                  .replace("__XMLIVE__", __import__("importlib").import_module("tools.xmas_live").window_js()) + "\n")
# v6.79: the Want to see pill on a species page's photo (the same dark pill as on the checklist card's photo)
WANT_PILL = ('<a class="sl-cb sl-cb-want fg-want" data-sp="%s" href="../?sp=%s&amp;do=want"><span class="wish-off"><span aria-hidden="true">&#9734;</span> Want to see</span>'
             '<span class="wish-on"><span aria-hidden="true">&#9733;</span> Want to see</span></a>')
CB_CSS = ""  # filled in by main() from the app's "sl-cardbtn shared" block
# F6: Mark Seen / Want to see on a page show the same state as the snake's card in the app (the lists are kept on this device,
# localStorage "sl-web-state" {done: [...], wish: [...]}, the same site) - Seen in green, Want to see in amber
CB_STATE_JS = r"""
(function(){function paint(){var st=null;try{st=JSON.parse(localStorage.getItem('sl-web-state')||'null')}catch(e){}st=st||{};
var D={},W={};(st.done||[]).forEach(function(i){D[i]=1});(st.wish||[]).forEach(function(i){W[i]=1});
[].forEach.call(document.querySelectorAll('.sl-cb-seen[data-sp]'),function(b){var on=!!D[b.getAttribute('data-sp')];b.classList.toggle('is-on',on);b.setAttribute('aria-label',on?'Seen - open it in SnakeList':'Mark Seen in SnakeList')});
[].forEach.call(document.querySelectorAll('.sl-cb-want[data-sp]'),function(b){var on=!!W[b.getAttribute('data-sp')];b.classList.toggle('is-on',on)})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint);else paint();
window.addEventListener('storage',function(e){if(e.key==='sl-web-state')paint()});window.addEventListener('pageshow',paint)})();
"""
# v7.04 pages: the species page's Mark Seen / Want to see / Favourite / Follow really save, into the SAME lists the app keeps on
# this device: localStorage "sl-web-state" {done, wish, follow, notes} (the checklist's Seen / Want to see / Following - the app reads
# it when it opens, and its account sync merges it three-way, so a change here is kept and synced like one made on a card),
# "sl-favs" (an array of ids) and "sl-follow-meta" ({id: {since, last}} - the Following tab's dates). Every write reads the
# lists again first and changes only that one snake's entry, keeping everything else (and any key it does not know) as it was.
# Unmarking Seen when sightings are logged for it is left to the app, which asks what to do with them (nothing is deleted here).
# With no storage (private mode, blocked) the buttons stay links that open the snake in the app.
SX_ACT_JS = r"""
(function(){var K='sl-web-state',FK='sl-favs',MK='sl-follow-meta';
function rd(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
function wr(k,v){localStorage.setItem(k,JSON.stringify(v))}
var CAN=false;try{localStorage.setItem('sl-sx-t','1');localStorage.removeItem('sl-sx-t');CAN=true}catch(e){}
function S(){var st=rd(K);if(!st||typeof st!=='object'||Array.isArray(st))st={};['done','wish','follow'].forEach(function(k){if(!Array.isArray(st[k]))st[k]=[]});if(!st.notes||typeof st.notes!=='object')st.notes={};return st}
function favs(){var f=rd(FK);return Array.isArray(f)?f:[]}
function has(a,id){return a.indexOf(id)>=0}
function state(id){var st=S(),m=rd(MK)||{};return{seen:has(st.done,id),want:has(st.wish,id),follow:has(st.follow,id),fav:has(favs(),id)||!!(m[id]&&m[id].fav),note:!!st.notes[id]}}
function setList(id,key,on){var st=S(),a=st[key].filter(function(x){return x!==id});if(on)a.push(id);st[key]=a;wr(K,st)}
function setFav(id,on){var f=favs().filter(function(x){return x!==id});if(on)f.push(id);wr(FK,f);
if(!on){var m=rd(MK);if(m&&m[id]&&m[id].fav){delete m[id].fav;wr(MK,m)}}}
function setFollow(id,on){setList(id,'follow',on);if(on){var m=rd(MK);if(!m||typeof m!=='object')m={};if(!m[id]||!m[id].since){var t=new Date().toISOString();m[id]=Object.assign(m[id]||{},{since:t,last:t})}wr(MK,m)}}
var LAB={seen:['Mark Seen','Seen'],want:['Want to see','On your Want to see list'],fav:['Favourite','Favourite'],follow:['Follow','Following']};
function paint(){[].forEach.call(document.querySelectorAll('.sx-act[data-sp],.sl-cb-want[data-sp],.sl-cb-seen[data-sp]'),function(b){var id=b.getAttribute('data-sp'),k=b.getAttribute('data-act')||(b.classList.contains('sl-cb-want')?'want':'seen'),on=!!state(id)[k];
b.classList.toggle('is-on',on);if(CAN){b.setAttribute('role','button');b.setAttribute('aria-pressed',String(on))}});
[].forEach.call(document.querySelectorAll('.sx-yours[data-sp]'),function(y){var s=state(y.getAttribute('data-sp')),p=y.querySelector('.sx-ystate'),L=[];if(!p)return;
if(s.seen)L.push('✓ Seen'+(s.note?' (with your sightings)':''));if(s.want)L.push('★ Want to see');if(s.fav)L.push('♥ Favourite');if(s.follow)L.push('Following');
p.textContent=L.length?'On your SnakeList on this device: '+L.join(' · ')+'.':'Not on any of your lists on this device yet.'})}
var say=null,undoT=0;
function tell(box,msg,undo){var p=box&&box.querySelector('.sx-say');if(!p){p=document.querySelector('.sx-acts .sx-say')}if(!p)return;clearTimeout(undoT);p.textContent=msg+' ';
if(undo){var u=document.createElement('button');u.type='button';u.className='sx-undo';u.textContent='Undo';u.addEventListener('click',function(){undo();p.textContent='Undone.';paint()});p.appendChild(u)}
p.classList.add('on');undoT=setTimeout(function(){p.textContent='';p.classList.remove('on')},7000)}
function nm(){var h=document.querySelector('h1');return h?h.textContent.replace(/^\s+|\s+$/g,''):'This snake'}
function act(b){var id=b.getAttribute('data-sp'),k=b.getAttribute('data-act')||(b.classList.contains('sl-cb-want')?'want':'seen'),s=state(id),box=b.closest('.sx-acts')||document.querySelector('.sx-acts');
try{
if(k==='seen'){if(s.seen&&s.note){tell(box,'You have logged sightings of it, so it is unmarked in SnakeList itself, which asks what to keep.');var a=document.createElement('a');a.href='../?sp='+encodeURIComponent(id);a.textContent='Open it in SnakeList';box&&box.querySelector('.sx-say')&&box.querySelector('.sx-say').appendChild(a);return}
setList(id,'done',!s.seen);tell(box,s.seen?nm()+' is no longer marked as seen.':nm()+' is marked as seen. Add where and when with Add sighting.',function(){setList(id,'done',s.seen)})}
else if(k==='want'){setList(id,'wish',!s.want);tell(box,s.want?'Taken off your Want to see list.':'Added to your Want to see list.',function(){setList(id,'wish',s.want)})}
else if(k==='fav'){setFav(id,!s.fav);tell(box,s.fav?'Taken out of your favourites.':nm()+' is one of your favourites.',function(){setFav(id,s.fav)})}
else if(k==='follow'){setFollow(id,!s.follow);tell(box,s.follow?'You no longer follow it.':'You follow '+nm()+'. Its news shows in SnakeList’s Following tab.',function(){setFollow(id,s.follow)})}
}catch(e){location.href=b.href;return}paint()}
document.addEventListener('click',function(e){if(!CAN||e.ctrlKey||e.metaKey||e.shiftKey||e.button>0)return;var b=e.target.closest&&e.target.closest('.sx-act[data-sp],.fg-want[data-sp]');if(!b)return;e.preventDefault();act(b)});
document.addEventListener('keydown',function(e){if(!CAN||e.key!==' ')return;var b=e.target.closest&&e.target.closest('.sx-act[data-sp],.fg-want[data-sp]');if(!b)return;e.preventDefault();act(b)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint);else paint();
window.addEventListener('storage',function(e){if(!e.key||e.key===K||e.key===FK||e.key===MK)paint()});window.addEventListener('pageshow',paint);
// the video: fetched only when Play is pressed (never plays by itself), sound off at first, with the browser's own controls
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.sx-vplay');if(!b)return;var L=[];try{L=JSON.parse(b.getAttribute('data-src')||'[]')}catch(x){}
var v=document.createElement('video');v.controls=true;v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';var im=b.querySelector('img');if(im)v.poster=im.currentSrc||im.src;
L.forEach(function(x){var s=document.createElement('source');s.src=x[0];s.type=x[1];v.appendChild(s)});v.setAttribute('aria-label',b.getAttribute('aria-label').replace(/^Play the video/,'Video'));
var pg=b.getAttribute('data-page');function fail(){if(!v.parentNode)return;var q=document.createElement('p');q.className='sx-vfail';q.innerHTML='This video could not be played here. ';var a=document.createElement('a');a.href=pg;a.rel='noopener';a.textContent='Watch it on Wikimedia Commons';q.appendChild(a);v.replaceWith(q)}
var ss=v.querySelectorAll('source');if(ss.length)ss[ss.length-1].addEventListener('error',fail);v.addEventListener('error',fail);
b.replaceWith(v);var p=v.play();if(p&&p.catch)p.catch(function(){});try{v.focus()}catch(x){}});
document.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='IMG'&&t.closest&&t.closest('.sx-vplay'))t.remove()},true);[].forEach.call(document.querySelectorAll('.sx-vplay img'),function(i){if(i.complete&&!i.naturalWidth)i.remove()});
})();
"""
PAGE_REPORT_JS = r"""
// v5.93: the Report button (the same as the app's): a short form that opens a pre-filled email to the creator
(function(){if(!document.querySelector||document.querySelector('.sl-report,#report-btn'))return;
var nav=document.querySelector('header.sl-top nav, header.site-top nav');if(!nav)return;
var INBOX='__INBOX__',kind='Bug';
var b=document.createElement('button');b.type='button';b.className='sl-report';b.setAttribute('aria-label','Report a bug or suggest an idea');b.title='Report a bug or suggest an idea';
b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4"/><path d="M12 14h.01"/></svg>';
nav.parentNode.insertBefore(b,nav.nextSibling); // layout-p28: next to the nav in the header row (was inside the nav, then placed over it)
var s=document.createElement('div');s.className='sl-rep-sheet';s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-label','Report a bug or suggest an idea');
s.innerHTML='<div class="sl-rep-card"><h2>Help make SnakeList better</h2><p>Found a bug, have an idea, or anything else? It goes straight to the SnakeList creator.</p>'+
'<div class="sl-rep-kinds"><button type="button" class="on" data-kind="Bug">&#128027; Something’s broken</button><button type="button" data-kind="Idea">&#128161; An idea to make it better</button><button type="button" data-kind="Other">&#128172; Other</button></div>'+
'<textarea rows="5" placeholder="What happened, or what would you change?" aria-label="Your message"></textarea><p class="sl-rep-note" aria-live="polite"></p>'+
'<div class="sl-rep-acts"><button type="button" class="no">Cancel</button><button type="button" class="go">Send</button></div></div>';
document.body.appendChild(s);var t=s.querySelector('textarea'),n=s.querySelector('.sl-rep-note');
var h2=s.querySelector('h2'),p1=s.querySelector('.sl-rep-card>p'),H0=h2.textContent,P0=p1.textContent,K=s.querySelector('.sl-rep-kinds');
function open(){s.classList.add('open');n.textContent='';setTimeout(function(){t.focus()},30)}function close(){s.classList.remove('open');h2.textContent=H0;p1.textContent=P0;K.hidden=false;if(kind==='Photo')kind='Bug';try{b.focus()}catch(e){}}
// v6.79 (Eduardo, 8 Dec): a species with no photo has "Have a photo? Send it to SnakeList" - the same form, filled in for that snake
window.SL_PAGE_REPORT=function(k,txt,title,sub){kind=k||'Other';K.hidden=kind==='Photo';[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(y){y.classList.toggle('on',y.getAttribute('data-kind')===kind)});
if(title)h2.textContent=title;if(sub)p1.textContent=sub;open();t.value=txt||''};
document.addEventListener('click',function(e){var x=e.target.closest&&e.target.closest('.fg-sendph');if(!x)return;var nm=x.getAttribute('data-name')||'this snake';
window.SL_PAGE_REPORT('Photo','I have a photo of '+nm+' that SnakeList could use.\n\nWhere and when I took it: \nI took this photo myself, or I have the right to share it (yes / no): \nName to credit with the photo: \n\n(Attach the photo to the email that opens.)',
'Send a photo to SnakeList','SnakeList has no photo of '+nm+' yet. Write a few words, press Send, then attach your photo to the email - it goes to the SnakeList creator, who checks every photo before using it.')});
b.addEventListener('click',open);s.querySelector('.no').addEventListener('click',close);s.addEventListener('click',function(e){if(e.target===s)close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&s.classList.contains('open'))close()});
[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(x){x.addEventListener('click',function(){kind=x.getAttribute('data-kind');[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(y){y.classList.toggle('on',y===x)})})});
s.querySelector('.go').addEventListener('click',function(){var m=t.value.trim();if(!m){n.textContent='Write a few words first.';t.focus();return}
var subj='SnakeList '+(kind==='Bug'?'bug report':kind==='Idea'?'idea':kind==='Photo'?'photo':'message')+': '+m.split('\n')[0].slice(0,60);
var body=m+'\n\n---\nType: '+kind+'\nPage: '+location.href+'\nScreen: '+innerWidth+'x'+innerHeight+'\nBrowser: '+navigator.userAgent;
var mail='mailto:'+INBOX+'?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(body);try{window.open(mail,'_blank')}catch(e){}
n.innerHTML='Your email app should open with it ready to send. If it didn’t, <a href="'+mail+'" target="_blank" rel="noopener">tap here to send it</a>.'})})();
"""
def logo_imgs(rel):
    """D24-LOGO (24 Dec 2026, Eduardo: "the logo is wrong for snakelist in lots of pages with letters instead of the logo fix this"):
    every page header shows the real SnakeList wordmark - the snake S, "nake", "List" and the tick, exactly as the app's -
    from two small shared files (species/logo-light.svg / logo-dark.svg, the brand logo without its background), not the
    square icon and the word typed in a font. Only the one for the page's theme is shown, and (lazy + display:none) only that
    one is downloaded. In the Christmas season christmas/xmas.js swaps both for the seasonal ones (xmas-logo-*.svg)."""
    return ('<img class="sl-wm sl-wm-l" src="%sspecies/logo-light.svg" width="553" height="136" alt="SnakeList" loading="lazy" decoding="async">'
            '<img class="sl-wm sl-wm-d" src="%sspecies/logo-dark.svg" width="553" height="136" alt="SnakeList" loading="lazy" decoding="async">') % (rel, rel)
def site_header(rel, here=""):
    def a(href, label, key):
        return '<a href="%s"%s>%s</a>' % (href, ' aria-current="page"' if key == here else "", label)
    return ('<header class="sl-top"><a class="sl-brand" href="%s">%s</a>'
            '<nav aria-label="Site">%s%s%s%s</nav></header>') % (rel, logo_imgs(rel), a(rel, "Open SnakeList", "app"), a(rel + "species/", "Species", "species"),
                                                                 a(rel + "install.html", "Install", "install"), a(rel + "about-snakelist.html", "About", "about"))
def site_footer(rel, note=""):
    return ('<footer class="sl-foot"><p><a class="sl-flogo" href="%s">SnakeList</a> &middot; made by <a href="%sabout.html">Eduardo Brandao</a></p>'
            '<p class="sl-flinks"><a href="%s">Open SnakeList</a><a href="%sspecies/">All species</a><a href="%sinstall.html">Install app</a>'
            '<a href="%sabout-snakelist.html">About SnakeList</a><a href="%sabout.html">About creator</a><a href="%sprivacy.html">Privacy</a><a href="%sterms.html">Terms</a><a href="%sspecies/photo-credits.html">Photo credits</a></p>%s</footer>') % (
        rel, rel, rel, rel, rel, rel, rel, rel, rel, rel, ('<p class="sl-fnote">%s</p>' % note) if note else "")
# Creative Commons licences, each linked to its official deed (the attribution the licences ask for)
HIDDEN_PHOTOS = {}
def lic_url(lic):
    l = (lic or "").upper().replace("CC-", "CC ").strip()
    if l == "CC0": return "https://creativecommons.org/publicdomain/zero/1.0/"
    m = re.match(r"CC ((?:BY)(?:-(?:NC|SA|ND))*)(?: (\d\.\d))?$", l)  # a version ("CC BY-SA 2.0") links to that version's deed
    return "https://creativecommons.org/licenses/%s/%s/" % (m.group(1).lower(), m.group(2) or "4.0") if m else ""
def lic_link(lic):
    l = (lic or "").replace("CC-", "CC ").strip(); u = lic_url(l)
    return ('<a href="%s" rel="license noopener">%s</a>' % (u, H.escape(l))) if u else H.escape(l)
# photo licence rule (tools/licence/policy.py): the compact credit every shown photo carries -
# Photo: <creator> · <source, linked> · <licence + version, linked to its deed> · <what SnakeList changed>
import policy as LICP  # (tools/licence is on the path: see the import just below the module docstring)
def photo_credit(p, mods="Cropped"):
    who, _, lic = p[2].rpartition(", ")
    if not who: who, lic = p[2], ""
    pid = p[4].split(".")[0] if len(p) >= 5 and p[4] else ""
    url = "https://www.inaturalist.org/photos/%s" % pid if pid.isdigit() else (p[5] if len(p) >= 6 and p[5] else "")
    src = LICP.source_of(url) if url else "source not recorded"
    code, ver = LICP.norm(lic)
    if src == "iNaturalist": ver = LICP.inat_version(code, ver)[0]
    lab, d = LICP.label(code, ver), LICP.deed(code, ver)
    parts = ["Photo: " + H.escape(who), ('<a href="%s" rel="noopener">%s</a>' % (H.escape(url), H.escape(src))) if url else H.escape(src),
             ('<a href="%s" rel="license noopener">%s</a>' % (d, H.escape(lab))) if d else H.escape(lab)]
    if mods: parts.append(mods)
    return " &middot; ".join(parts)
def src_link(p, word):
    """the link to where a photo came from: its iNaturalist photo, or the source stored with it"""
    pid = p[4].split(".")[0] if len(p) >= 5 and p[4] else ""
    if pid.isdigit(): return '<a href="https://www.inaturalist.org/photos/%s" rel="noopener">%s</a>' % (H.escape(pid), word)
    if len(p) >= 6 and p[5]: return '<a href="%s" rel="noopener">%s</a>' % (H.escape(p[5]), word)
    return ""
def an(word):
    """'a' or 'an' before a word (an Inland Taipan, a Boa, an elapid)"""
    w = (word or "").strip().lower()
    return "an" if w[:1] in "aeiou" and not w.startswith(("uni", "use", "eu", "one")) else "a"
def nplural(k, one, many=None):
    return "{:,} {}".format(k, one if k == 1 else (many or one + "s"))
# ---- habitats ----
# SnakeList's habitat data (#habitat-data in the app) was generated earlier from WHERE each snake is
# recorded (every habitat of its countries, states and provinces) plus WHAT KIND of snake it is -
# never from a study of the species. So it gives a sea snake rainforests and deserts, and the
# Inland Taipan the Queensland rainforests, because those habitats exist in its countries.
# Here those estimates are (1) cut back where they contradict the kind of snake (a sea snake is
# kept to the sea and coasts; a land snake never gets the open ocean or coral reefs) and (2) shown
# as what they are: habitat types found where the snake is recorded, not habitats proven for it.
HAB_SEC = {}
import collections as _co
HAB_STATS = _co.Counter()  # v6.20 content audit: what the build did, counted (written to data/content-audit.json)
HAB_BROAD = 4  # v6.20: a range-based estimate with more kinds of habitat than this lists almost everything - not shown as the snake's habitat
MARINE = re.compile(r"ocean|pelagic|coral|reef|sea\b|seagrass|coastal waters|open water", re.I)
COASTAL = re.compile(r"mangrove|estuar|lagoon|shore|beach|coast|brackish|tidal|salt marsh|island", re.I)
def habitat_estimate(hs, typ):
    if typ == "Sea Snake":
        return [h for h in hs if HAB_SEC.get(h) == "Coasts & sea" or MARINE.search(h) or COASTAL.search(h)]
    return [h for h in hs if not MARINE.search(h)]
# the broad kinds of habitat, in order (the place-named sections - Borneo, Madagascar... - are
# the same habitats again under a regional name, so they count toward their kind instead)
HAB_KIND_ORDER = ["Rainforests", "Forests & woodlands", "Savannas & grasslands", "Shrublands & heath", "Deserts & dunes", "Mountains & rocks",
                  "Underground & forest floor", "Wetlands & swamps", "Rivers & lakes", "Coasts & sea", "Around people"]
def hab_kind(h):
    sec = HAB_SEC.get(h, "")
    if sec in HAB_KIND_ORDER: return sec
    t = h.lower()
    for k, rx in (("Coasts & sea", "mangrove|coast|reef|sea|estuar|lagoon|island"), ("Rivers & lakes", "river|lake|stream|flooded|várzea|igapó|delta"),
                  ("Wetlands & swamps", "swamp|marsh|wetland|peat|everglades|pantanal|sundarbans"), ("Deserts & dunes", "desert|dune|sahara|kalahari|namib|outback|arabian|gobi"),
                  ("Savannas & grasslands", "savanna|grassland|steppe|prairie|plains|llanos|cerrado|pampas|spinifex|veld"), ("Shrublands & heath", "scrub|shrub|heath|fynbos|chaparral|matorral|mallee|caatinga|maquis"),
                  ("Mountains & rocks", "montane|mountain|alpine|highland|rock|limestone|karst|andes|himalaya|plateau"), ("Rainforests", "rainforest|cloud forest|moist forest|wet tropics|humid forest"),
                  ("Forests & woodlands", "forest|woodland|mulga|brigalow|miombo|mopane|taiga|pine|oak")):
        if re.search(rx, t): return k
    return "Forests & woodlands"
APP = [""]
MODELS = {}       # "Explore in 3D": each species' model profile (species/3d/models.json), for its JSON-LD
THIN_PAGES = set()  # species pages kept out of search (see "thin" in pages())
LIMITED_PAGES = set()  # seo-species-p24: indexable pages with a not-yet-"ready" generated account (kept ad-free, see pages())
# seo-species-p24: the sourced sections of a generated account (tools/species_accounts.py "sections_found") that say something
# about this one species the page template cannot: "reproduction" is not one (the checklist data shows it already)
LIMITED_COUNTS = {"size", "identification", "distribution", "habitat", "diet", "conservation", "type", "naming", "similar"}
THIN_IDS = []  # D19-THIN: their card ids (written to $SL_THIN_OUT for tools/species_accounts.py)
PAGE_LASTMOD = {} # species page URL -> the day its content last changed (data/page-dates.json), for sitemap.xml
PAGE_GONE = set()  # seo-p19: the species pages of extinct / fossil snakes (build-site.py lists them in sitemap-extinct.xml)
CITIES = {}
NONSOV = set()


_APPJ = {}
def app_json(i):
    if i not in _APPJ: _APPJ[i] = json.loads(re.search(r'<script type="application/json" id="%s">(.*?)</script>' % i, APP[0], re.S).group(1))
    return _APPJ[i]


def dg_cat(c):
    """v7.06 pages2: ONE source of truth for danger to people - the species' data/danger.json category ('medical', 'injury',
    'low', 'unknown'; fossils 'extinct'), the same data the app's Danger to humans filter reads (#danger-data)"""
    d = danger_of_id(c["id"])
    return (d or {}).get("cat") or ("extinct" if c.get("fossil") else "unknown")


DG_LABEL = {"medical": "Medically significant venom", "injury": "Can cause injury", "low": "Generally low risk",
            "unknown": "Insufficient information", "extinct": "Extinct"}
DG_CHIP = {"medical": "chip-dg-medical", "injury": "chip-dg-injury", "low": "chip-dg-low", "unknown": "chip-dg-unknown"}


def harm_of(c):
    """older callers' three-way split, now derived from data/danger.json (v7.06 pages2): 'harmful' = Medically significant
    venom or Can cause injury, 'harmless' = Generally low risk, '' = Insufficient information (or a fossil)"""
    k = dg_cat(c)
    return "harmful" if k in ("medical", "injury") else "harmless" if k == "low" else ""


def constriction_of(c):
    """the app's constrictionOf() over #constrictor-data: 'yes', 'no' or 'unknown' (not documented)"""
    C_ = app_json("constrictor-data")
    if c["genus"] in C_["constrictor"]["genera"] or c["family"] in C_["constrictor"]["families"] or c["type"] in ("Boa", "Python"): return "yes"
    if c["genus"] in C_["nonconstrictor"]["genera"] or c["family"] in C_["nonconstrictor"]["families"]: return "no"
    return "unknown"


def venom_label(c):
    """the one wording for a snake's venom status: 'Venomous', 'Mildly venomous' (rear-fanged, not medically significant)
    or 'Non-venomous' - tools/build_danger.py venom_word() over data/danger.json, the same function behind the app's
    species boxes (#danger-data 'mild'), so a page and the app say the same (v7.06 pages2)"""
    import build_danger
    return build_danger.venom_word(danger_of_id(c["id"]), c["venom"])


def danger_of(c):
    """v7.06 pages2: the species' Danger to humans category (data/danger.json) - medical / injury / low / unknown"""
    return dg_cat(c)


# the app's checklist filters (its passes()), one test per chip, so a country's counts and a species
# page's list say exactly what the app's filter panel would
HAB_SECS = []  # the Habitats chips: the app's #habitat-data sections, in order
GEO_HAB_SECS = {"South America", "South & Southeast Asia", "Central America & Caribbean", "Africa", "East & Central Asia", "New Guinea & Australia",
                "North America", "Borneo", "Middle East", "Europe & Mediterranean", "Madagascar"}  # sections named after places
TYPE_GROUPS = {"Cobra": "Elapid", "Pit Viper": "Viper", "Sea Snake": "Other", "Watersnake": "Other"}  # its MAIN_TYPE_GROUPS
TYPE_ORDER = ["Boa", "Colubrid", "Elapid", "Python", "Viper", "Other"]
COMMON_AT, RARE_UPTO = 75, 2
def type_group(c): return TYPE_GROUPS.get(c["type"], c["type"])
def hab_secs(c): return c.get("hab_secs", [])
APP_FLAGS = [  # (key letter, the app's chip id, its label, test)
    ("V", "chip-venom", "Venomous", lambda c: c["venom"]),
    ("N", "chip-nonvenom", "Non-venomous", lambda c: not c["venom"]),
    ("c", "chip-constrictor", "Constrictor", lambda c: constriction_of(c) == "yes"),
    ("n", "chip-nonconstrictor", "Non-constrictor", lambda c: constriction_of(c) == "no"),
    ("d", "", "Constriction not documented", lambda c: constriction_of(c) == "unknown"),
    ("e", "chip-snakeeater", "Snake eater", lambda c: c["eater"]),
    ("p", "chip-popular", "Well known", lambda c: c["popular"]),
    ("u", "chip-uncommon", "Less well known", lambda c: not c["popular"]),
    ("x", "chip-exotic", "Not from North America", lambda c: "North America" not in c["continents"]),
    ("i", "chip-invasive", "Invasive", lambda c: bool(c["invasive"])),
    ("m", "chip-common", "Often recorded", lambda c: c["spots"] >= COMMON_AT),
    ("r", "chip-rare", "Rarely recorded", lambda c: c["spots"] <= RARE_UPTO),
    ("o", "chip-nophoto", "No photos", lambda c: not c["photo"]),
    ("z", "chip-extinct", "Extinct", lambda c: bool(c["extinct"] or c["fossil"])),
    # v7.06 pages2: the app's Danger to humans chips (data/danger.json, as the species pages' #danger sections)
    ("M", "chip-dg-medical", "Medically significant venom", lambda c: dg_cat(c) == "medical"),
    ("J", "chip-dg-injury", "Can cause injury", lambda c: dg_cat(c) == "injury"),
    ("L", "chip-dg-low", "Generally low risk", lambda c: dg_cat(c) == "low"),
    ("U", "chip-dg-unknown", "Insufficient information", lambda c: dg_cat(c) == "unknown")]
FLAG = {k: (cid, lab, f) for k, cid, lab, f in APP_FLAGS}
def flags_of(c): return "".join(k for k, cid, lab, f in APP_FLAGS if f(c))


def checklist_facts(c, rel="../", has_hab=False):
    """v5.57: a species page's value for each of the app's checklist filters (the same tests as passes()),
    each a link to that filter in the app; nothing is guessed - a value the data lacks says so"""
    from urllib.parse import quote
    e = lambda t: H.escape(str(t), quote=True)
    def a(txt, q): return '<a href="%s?%s">%s</a>' % (rel, e(q), txt)
    def yn(k, yes, no):
        return a(yes, "f=" + FLAG[k][0]) if FLAG[k][2](c) else no
    NR = '<span class="sp-unk">Not recorded</span>'
    tg = type_group(c)
    # v5.68 (Eduardo): no "In SnakeList's checklist filters" heading - the key ones (venomous or not, harmful or harmless)
    # are tags at the top of the key facts, and a small See more shows the rest of the checklist's values (never the tags again)
    tags = []
    if not c["fossil"]:
        k0 = dg_cat(c)
        # v6.20: the same words as the "Venom and safety" key fact (venom_text); v7.06 pages2: the danger tag is the page's own
        # Danger to humans category (data/danger.json), linked to the same chip in the app
        tags.append(a(venom_label(c), "f=chip-venom" if c["venom"] else "f=chip-nonvenom"))
        if k0 in DG_CHIP: tags.append(a(DG_LABEL[k0], "f=" + DG_CHIP[k0]))
    elif FLAG["z"][2](c): tags.append(a("Extinct", "f=chip-extinct") + " <small>(fossil)</small>")
    rows = [("Type", a(e(tg), "type=" + quote(tg)) if tg else NR),
            ("Family", a(e(c["family"]), "fam=" + quote(c["family"])) if c["family"] else NR),
            ("Continent", e(", ".join(c["continents"])) if c["continents"] else NR)]
    # v5.78: only kinds of habitat - the app's habitat filter also has groups named after regions ("New Guinea & Australia",
    # "Borneo"...), which are places, not habitats, and read wrongly in a list of habitats
    hs = [HAB_SECS[h] for h in hab_secs(c) if HAB_SECS[h] not in GEO_HAB_SECS]
    if not c["fossil"]:  # nothing about living snakes applies to a fossil (the same rule as its filter tags)
        cons = constriction_of(c)
        rows += (
                 # (AdSense review: an unknown answer is left out instead of a "no verified source" row)
                 [("Constrictor", a("Yes", "f=chip-constrictor") if cons == "yes" else a("No", "f=chip-nonconstrictor"))] if cons in ("yes", "no") else []) + [
                 ("Snake eater", yn("e", "Yes", "No")),
                 ("Well known", a("Yes", "f=chip-popular") if c["popular"] else a("No", "f=chip-uncommon")),
                 ("Native to North America", "Yes" if not FLAG["x"][2](c) else a("No", "f=chip-exotic")),
                 ("Invasive", yn("i", "Yes", "No")),
                 ("iNaturalist records", (a("Many", "f=chip-common") if FLAG["m"][2](c) else a("Few", "f=chip-rare") if FLAG["r"][2](c) else "Some") +
                  " <small>(%s)</small>" % ("none confirmed" if not c["spots"] else "in %s place%s" % ("{:,}".format(c["spots"]), "" if c["spots"] == 1 else "s")))]
    rows.append(("Photos", "No verified image available" if c["fossil"] else "Yes" if c["photo"] else a("No photos yet", "f=chip-nophoto")))  # D19-CAT-EXTINCT: a fossil's card shows a placeholder
    if not (c["fossil"] and FLAG["z"][2](c)): rows.append(("Extinct", a("Yes", "f=chip-extinct") if FLAG["z"][2](c) else "No"))  # (a fossil says it in its tag)
    # v6.20: this is the app's habitat filter, worked out from the habitats of the places where the snake is recorded - not a
    # species-specific source. It is labelled so, and a list covering most kinds of habitat is not shown as the snake's habitat.
    if has_hab:
        hv = '<a href="#ecology">See Habitat below</a> <small>(from its sourced account; the app&rsquo;s range-based filter is an estimate)</small>'
    elif len(hs) > HAB_BROAD:
        hv = '<span class="sp-unk">No species-specific source yet</span> <small>(its range covers %d kinds of habitat, so a range-based estimate says little)</small>' % len(hs)
    elif hs:
        hv = e(", ".join(hs)) + ' <small>(inferred from the places where it is recorded &ndash; not checked for this species)</small>'
    else:
        hv = NR
    rows.append(("Habitats", hv))  # long: last, full width
    return ('<div class="sp-ftop">%s<button type="button" class="sp-fmore" aria-expanded="false" aria-controls="sp-fmore-list">See more</button></div>'
            '<dl class="sp-key sp-fkey" id="sp-fmore-list">%s</dl>' %
            ("".join('<span class="sp-ftag">%s</span>' % t for t in tags),
             "".join('<div%s><dt>%s</dt><dd>%s</dd></div>' % (' class="sp-fwide"' if k == "Habitats" else "", k, v) for k, v in rows))) + p24_category_links(c, rel)


# ==== D24-SEOPAGES (brief 07): links from a species page to its category pages (build_categories.py) ====
def p24_category_links(c, rel="../"):
    """the "Categories:" line under the key-fact tags: crawlable links to species/category/<slug> (rel: from the page to the site root)"""
    import build_categories
    return build_categories.species_links_html(c, rel[3:] if rel.startswith("../") else rel)
# ==== D24-SEOPAGES end ====


# data-seo: the countries a species' sourced "Published distribution" names, so a page can say which of them SnakeList has
# no records from (its map and "N countries" come from observation records, which can miss parts of the published range)
COUNTRY_ALIASES = {"Burma": "Myanmar", "USA": "United States", "U.S.": "United States", "the US": "United States", "Ivory Coast": "Ivory Coast",
                   "Côte d'Ivoire": "Ivory Coast", "Czechia": "Czech Republic", "Türkiye": "Turkey", "DR Congo": "Democratic Republic of the Congo",
                   "Democratic Republic of Congo": "Democratic Republic of the Congo", "Republic of the Congo": "Republic of the Congo",
                   "East Timor": "Timor-Leste", "Swaziland": "Eswatini", "Macedonia": "North Macedonia", "Persia": "Iran"}
_NOT_COUNTRY_BEFORE = re.compile(r"(?:New|Papua New|Equatorial|French|American|Western|South|Northern|Gulf of|Bay of|Sea of)\s+$")
_PUB_SKIP_LABEL = re.compile(r"broad sense|before|introduced|about the map", re.I)   # not the species' own present native range
_PUB_SKIP_SENT = re.compile(r"separate species|no longer|now (?:a|considered|treated)|except|not (?:found|in)\b|absent|extinct in|introduced", re.I)
THE_COUNTRIES = {"Philippines", "Netherlands", "United States", "United Kingdom", "United Arab Emirates", "Bahamas", "Gambia", "Maldives",
                 "Comoros", "Solomon Islands", "Seychelles", "Marshall Islands", "Democratic Republic of the Congo", "Republic of the Congo",
                 "Central African Republic", "Dominican Republic", "Czech Republic", "Cayman Islands", "British Virgin Islands",
                 "United States Virgin Islands", "Turks and Caicos Islands", "Cook Islands", "Falkland Islands", "Northern Mariana Islands"}
def the_country(n): return ("the " + n) if n in THE_COUNTRIES else n
def published_native_texts(paras):
    """the sentences of a species' "Published distribution" that describe its present native range"""
    out = []
    for x in paras or []:
        if _PUB_SKIP_LABEL.search(x.get("label") or ""): continue
        out += [t for t in re.split(r"(?<=[.;])\s+", plain(x.get("text", ""))) if not _PUB_SKIP_SENT.search(t)]
    return out
def published_countries(texts, names):
    """country names (as SnakeList's cards spell them) that the published distribution texts mention, in the order they
    are named; ambiguous ones ('Georgia' in an American range, 'Guinea' in 'New Guinea', 'Mexico' in 'New Mexico',
    'Sudan' in 'South Sudan', 'Congo' alone) are skipped rather than guessed"""
    t = " ".join(texts)
    at = {}
    alias = dict(COUNTRY_ALIASES); alias.update({n: n for n in names})
    for k, v in alias.items():
        if v not in names or k in ("Congo", "Jersey"): continue
        for m in re.finditer(r"(?<![\w-])%s(?![\w-])" % re.escape(k), t):
            if _NOT_COUNTRY_BEFORE.search(t[max(0, m.start() - 14):m.start()]): continue
            if k == "Georgia" and re.search(r"United States|USA|Florida|Alabama|Carolina|Tennessee|\bUS\b|America", t): continue
            if k == "Guinea" and t[m.end():m.end() + 7] == "-Bissau": continue
            at[v] = min(at.get(v, m.start()), m.start()); break
    return sorted(at, key=at.get)


def places_txt(names, link=None):
    """'5 countries and 1 territory': countries and territories (NON_SOVEREIGN) counted apart"""
    t = sum(1 for n in names if n in NONSOV); c = len(names) - t
    bits = ([nplural(c, "country", "countries")] if c else []) + ([nplural(t, "territory", "territories")] if t else [])
    return " and ".join(bits) or "no recorded countries"


def build(app):
    APP[0] = app
    # venom status has one source, data/venom-status.json (written into the cards by tools/venom_status.py): say so loudly
    # if a card disagrees, rather than build pages that contradict their own accounts
    try:
        import venom_status as _VS
        _bad = _VS.mismatches(app, _VS.load())
        if _bad: print("WARNING: %d card(s) disagree with data/venom-status.json - run python3 tools/venom_status.py (%s)" % (len(_bad), ", ".join(b[0] for b in _bad[:5])))
    except (ImportError, OSError, ValueError) as _e:
        print("venom-status check skipped:", _e)
    # the app's big-city list; only cities that name their state can be placed in a snake's range
    CITIES.clear()
    for ct in json.loads(re.search(r"window\.SL_CITIES = (\[.*?\]);\n", app, re.S).group(1)):
        if len(ct) > 4 and ":" in ct[4]:
            cc, _, st = ct[4].partition(":"); CITIES.setdefault(cc.lower(), []).append((ct[0], ct[1], st, ct[2], ct[3]))
    os.makedirs(OUT, exist_ok=True)
    jget = lambda i: json.loads(re.search(r'<script type="application/json" id="%s">(.*?)</script>' % i, app, re.S).group(1))
    photos = jget("photo-index")
    HIDDEN_PHOTOS.clear(); HIDDEN_PHOTOS.update(photos.get("hidden", {}))  # (photos whose licence SnakeList may not use: never shown)
    rarity = jget("rarity-data")
    hab = jget("habitat-data")
    iso = json.loads(re.search(r"var ISO = (\{.*?\});", app).group(1))
    extinct = dict(re.findall(r'"([a-z0-9-]+)": "((?:Extinct|Possibly extinct)[^"]*)"', app.split("const EXTINCT = ", 1)[1].split("};", 1)[0]))
    fossil_age = json.loads(app.split("const FOSSIL_AGE = ", 1)[1].split(";\n", 1)[0])
    FOSSIL_AGE_RAW.clear(); FOSSIL_AGE_RAW.update(fossil_age)
    # old names that are now part of another species (the app's ALIAS): their old pages send you on (pages())
    ALIAS_MAP.clear(); ALIAS_MAP.update(json.loads(app.split("var ALIAS = window.SL_ALIAS = ", 1)[1].split("};", 1)[0] + "}"))
    def ago(m):
        return "about %s million years ago" % (round(m) if m >= 10 else (round(m * 10) / 10 if m % 1 else int(m))) if m >= 1 else "about {:,} years ago".format(int(round(m * 1000000, -3)))
    fossils = set(re.findall(r'"([a-z0-9-]+)"', app.split("// prehistoric snakes known only from fossil bones", 1)[1].split("]", 1)[0]))
    eaters = set(re.findall(r'"([A-Z][a-z]+)"', app.split("const SNAKE_EATERS = new Set([", 1)[1].split("]", 1)[0]))
    # places that are not countries of their own (Gibraltar, Puerto Rico...): the app's NON_SOVEREIGN
    NONSOV.clear(); NONSOV.update(re.findall(r'"([^"]+)":1', app.split("var NON_SOVEREIGN = {", 1)[1].split("};", 1)[0]))
    intro = {}
    for m in re.finditer(r'"([a-z0-9-]+)":\s*\[(\{ area: [^\]]*)\]', app.split("var INTRODUCED = {", 1)[1].split("};", 1)[0]):
        intro[m.group(1)] = re.findall(r'area: "([^"]*)"', m.group(2))
    # habitats: one bit per card, in card order
    hab_names, hab_bits, hab_sec_i = [], [], []
    HAB_SEC.clear(); del HAB_SECS[:]; _APPJ.clear()
    for sec in hab["sections"]:
        for h in sec[1]:
            hab_names.append(h[0]); hab_bits.append(base64.b64decode(h[1])); HAB_SEC[h[0]] = sec[0]; hab_sec_i.append(len(HAB_SECS))
        HAB_SECS.append(sec[0])

    cards = []
    for k, m in enumerate(re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>(.*?)<div class="card-bottom">', app, re.S)):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        body = m.group(2)
        nm = re.search(r'<div class="card-name( is-sci)?">(.*?)</div>', body)
        sci = re.search(r'<div class="card-sci">(.*?)</div>', body)
        tags = [re.sub(r"<[^>]+>", "", t).strip() for t in re.findall(r'<span class="tag[^"]*">(.*?)</span>', body)]
        fam = next((t for t in tags if t.endswith("idae")), "")
        c = {
            "id": a["id"], "k": k, "name": H.unescape(nm.group(2)), "is_sci": bool(nm.group(1)),
            "sci": H.unescape(sci.group(1)) if sci else "", "type": a.get("type", ""), "family": fam,
            "continents": [x for x in a.get("continents", "").split("|") if x],
            "countries": [x for x in a.get("countries", "").split("|") if x],
            # v7.07 ranges: countries added from its published native range (data/range-additions.json, written into
            # data-cadd by tools/apply_range_additions.py) - they are in "countries" too; "cadd" says which ones they are
            "cadd": [x for x in a.get("cadd", "").split("|") if x],
            "provinces": [x for x in H.unescape(a.get("provinces", "")).split("|") if x],
            "states": [x for x in a.get("states", "").split("|") if x],
            "venom": a.get("venomous") == "1", "popular": a.get("popular") == "1", "invasive": H.unescape(a.get("invasive", "")),
            "introduced": H.unescape(a.get("introduced", "")),  # v7.03: every place it was brought to (data-invasive: only where invasive)
        }
        if c["is_sci"]: c["sci"] = c["name"]
        c["genus"] = c["sci"].split(" ")[0] if c["sci"] else ""
        c["habitats_raw"] = [hab_names[n] for n, b in enumerate(hab_bits) if k < hab["n"] and b[k >> 3] & (1 << (k & 7))]
        c["hab_secs"] = sorted({hab_sec_i[n] for n, b in enumerate(hab_bits) if k < hab["n"] and b[k >> 3] & (1 << (k & 7))})  # the app's Habitats chips
        c["habitats"] = habitat_estimate(c["habitats_raw"], a.get("type", ""))
        c["spots"] = rarity.get(c["id"], 0)
        c["extinct"] = extinct.get(c["id"], "")
        c["fossil"] = c["id"] in fossils
        fa = fossil_age.get(c["id"])
        c["died"] = (fa[0], ago(fa[1])) if c["fossil"] and fa else None  # (epoch, "about 6 million years ago")
        c["eater"] = c["genus"] in eaters or bool(re.search(r"snake[- ]?eater", a.get("name", ""), re.I))
        c["intro"] = intro.get(c["id"], [])
        c["photo"] = photos["items"].get(c["id"])
        cards.append(c)
    by_genus, by_family = {}, {}
    for c in cards:
        by_genus.setdefault(c["genus"], []).append(c); by_family.setdefault(c["family"], []).append(c)

    # introduced / invasive populations: the app's INVASIVE table (with the world map's code for
    # each place), plus the INTRODUCED points (lon/lat) for places too small to have a shape
    invasive = {}
    for m in re.finditer(r'"([a-z0-9-]+)":\s*\[(\{[^\]]*?(?:\[[^\]]*\][^\]]*?)*)\]', app.split("var INVASIVE = {", 1)[1].split("};", 1)[0]):
        for o in re.findall(r"\{([^{}]*)\}", m.group(2)):
            g = lambda k: (re.search(k + r':\s*"([^"]*)"', o) or [None, ""])[1]
            st = re.search(r"states:\s*\[([^\]]*)\]", o)  # US state codes, or province names elsewhere
            ar = re.search(r"areas:\s*\[([^\]]*)\]", o)  # the provinces/islands it was brought to (shown by "See precise area")
            invasive.setdefault(m.group(1), []).append({"name": g("name"), "code": g("code"), "note": g("note"), "est": g("est"), "inv": g("inv"),
                                                        "states": re.findall(r'"([^"]*)"', st.group(1)) if st else [],
                                                        "areas": re.findall(r'"([^"]*)"', ar.group(1)) if ar else []})
    intro_ll = {}
    for m in re.finditer(r'area: "([^"]*)", lon: (-?[\d.]+), lat: (-?[\d.]+)', app.split("var INTRODUCED = {", 1)[1].split("};", 1)[0]):
        intro_ll[m.group(1)] = (float(m.group(2)), float(m.group(3)))

    paths, boxes, region = world_map(OUT + "/world.svg")

    import build_regions
    # v5.78: the site-wide button hover (3D viewer colours + the travelling mint line) and "nothing underlined", copied from the
    # app's sl-fx blocks so every page behaves the same; sl-fx.css/js on their own for the pages that load nothing else
    global FX_CSS, FX_JS
    _fx = re.findall(r"/\* ---- sl-fx shared start ----.*?\*/(.*?)/\* ---- sl-fx shared end ---- \*/", app, re.S)
    FX_CSS, FX_JS = (_fx[0].strip() + "\n", _fx[1].strip() + "\n") if len(_fx) >= 2 else ("", "")
    # v5.93: the Report button on every page (sp.js, country.js and sl-fx.js all carry FX_JS), sending to the app's own inbox
    _inbox = re.search(r'var INBOX = "([^"]+)";', app)
    FX_CSS += SEEMORE_CSS + PAGE_REPORT_CSS
    # D24-LOGO: the header's real SnakeList wordmark (logo_imgs above): the light or the dark drawing for the page's theme (the app's
    # saved choice on <html data-theme>, else the device), the same size as the Christmas wordmark so nothing moves when it is dressed
    FX_CSS += ("/* D24-LOGO: the header wordmark */\n"
               "img.sl-wm{display:block;height:44px;width:auto;max-width:min(190px,46vw);object-fit:contain;object-position:left center;border-radius:0;margin:-6px 0 -4px -4px}"
               "img.sl-wm-d{display:none}:root[data-theme=dark] img.sl-wm-l{display:none}:root[data-theme=dark] img.sl-wm-d{display:block}"
               "@media (prefers-color-scheme:dark){:root:not([data-theme=light]) img.sl-wm-l{display:none}:root:not([data-theme=light]) img.sl-wm-d{display:block}}"
               "@media (max-width:560px){img.sl-wm{height:38px}}\n")
    FX_JS += PAGE_REPORT_JS.replace("__INBOX__", _inbox.group(1) if _inbox else "")
    # the Christmas preview switch (tools/xmas_loader.js), on every page that loads sp.js, country.js or sl-fx.js
    # (all of them live in species/, so the site root is one folder up from the script)
    FX_JS += XMAS_LOADER_JS
    # D23B-LANG (lang-p23): the language picked in the app (localStorage sl-lang) on every page that loads sp.js, country.js or
    # sl-fx.js, and on its own as species/sl-lang.js for the few pages that load none of them (404, About snakes, Christmas, Donate)
    _lang_js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tools", "sl_lang_pages.js"), encoding="utf-8").read()
    # D23B-LONGLBL: + the app's long-label fit (its "sl-lang-fit shared" part and #sl-lang-p23-css), so the pages' buttons fade the same way
    _fit = re.search(r"/\* ---- sl-lang-fit shared start ---- .*?\*/(.*?)/\* ---- sl-lang-fit shared end ---- \*/", app, re.S)
    _fitcss = re.search(r'<style id="sl-lang-p23-css">(.*?)</style>', app, re.S)
    if _fit and _fitcss:
        _lang_js += ("\n(function () { if (document.getElementById('sl-lang-p23-css')) return; var s = document.createElement('style'); s.id = 'sl-lang-p23-css'; s.textContent = " +
                     json.dumps(re.sub(r"/\*.*?\*/", "", _fitcss.group(1), flags=re.S).strip()) + "; (document.head || document.documentElement).appendChild(s); })();\n" + _fit.group(1).strip() + "\n")
    # D25-QA-04 (qa-p25): the phone's top strip (meta theme-color) follows the page's theme - the app's "sl-strip shared" part
    _strip = re.search(r"/\* ---- sl-strip shared start ---- \*/(.*?)/\* ---- sl-strip shared end ---- \*/", app, re.S)
    if _strip: _lang_js += "\n" + _strip.group(1).strip() + "\n"
    # D25-QA-07: the current page's header link scrolled into view in the one-row phone header
    _lang_js += ("(function(){function go(){var n=document.querySelector('header.site-top nav, header.as-top nav'),a=n&&n.querySelector('a[aria-current]');"
                 "if(a&&n.scrollWidth>n.clientWidth+1){var x=a.offsetLeft-n.offsetLeft+a.offsetWidth-n.clientWidth+26;if(x>0)n.scrollLeft=x;}}"
                 "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();\n")
    # D25-QA-07 (qa-p25): the site pages' header links (Open SnakeList, Species, Install, About, Support) wrapped on phones up to 412px,
    # leaving "Support" alone on a second row. On a phone they stay one row that scrolls sideways, like the app's tabs (no fade:
    # the Report button lives inside this nav, drawn at the header's top right, and a mask would hide it).
    FX_CSS += ("/* D25-QA-07: the site header's links one row on phones */\n"
               "@media (max-width:600px){header.site-top nav{flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;max-width:100%;gap:0 2px;"
               "padding-right:12px;margin-left:-7px}"
               "header.site-top nav::-webkit-scrollbar{display:none}header.site-top nav a{flex:none;white-space:nowrap;padding:6px 6px}}"
               "@media (max-width:440px){header.site-top nav{font-size:14px;margin-left:-6px}header.site-top nav a{padding:6px 5px}}\n")
    FX_JS += "\n" + _lang_js
    open(OUT + "/sl-lang.js", "w", encoding="utf-8").write(_lang_js)
    FX_JS += CB_STATE_JS
    # PREVIEW "design": the app's design system (its "sl-ds shared" part: buttons, focus ring, links, filled-green contrast),
    # scoped under html.sl-pv-design, plus the night version of the filled green (the pages follow the device's night mode)
    import ds_scope
    _ds = re.search(r"/\* ---- sl-ds shared start ---- \*/(.*?)/\* ---- sl-ds shared end ---- \*/", app, re.S)
    DS_CSS = ("/* sl-ds (copied from the app by build_species.py) - only with the design preview */\n" + ds_scope.scope(_ds.group(1)) +
              ds_scope.scope("@media (prefers-color-scheme:dark){:root{--ds-primary:#8fd46c;--ds-primary-hover:#a5e486;--ds-primary-press:#7cc35a;--ds-on-primary:#0e2f1e;--ds-focus:#b8f09f}}")) if _ds else ""
    FX_CSS += DS_WORDS_CSS + DS_OVR_SEEMORE + DS_CSS
    FX_JS = DS_PAGE_JS + FX_JS
    # R61: the app's Text size (Settings > Display) on every page that loads sp.js, country.js or sl-fx.js - the same code (its
    # "sl-ts shared" part), reading the same saved choice (localStorage sl-text-size); Medium changes nothing
    _ts = re.search(r"/\* ---- sl-ts shared start ---- \*/(.*?)/\* ---- sl-ts shared end ---- \*/", app, re.S)
    if _ts:
        FX_JS = "// Text size (copied from the app by build_species.py)\n" + _ts.group(1).strip() + "\n" + FX_JS
    # v7.04 ui (Eduardo: "no button should ever have another border on top of the button after clicking it"): the app's
    # "sl-ui704 shared" parts - no tap box, no focus outline after a click (the keyboard ring stays), and on touch screens no
    # hover look stuck on the button you tapped - on every page that loads sp.js, country.js or sl-fx.js
    _ui = re.findall(r"/\* ---- sl-ui704 shared start ---- \*/(.*?)/\* ---- sl-ui704 shared end ---- \*/", app, re.S)
    if len(_ui) >= 2:
        FX_CSS += "/* v7.04 ui (copied from the app by build_species.py) */\n" + _ui[0].strip() + "\n"
        FX_JS += "// v7.04 ui (copied from the app by build_species.py)\n" + _ui[1].strip() + "\n"
    open(OUT + "/sl-fx.css", "w", encoding="utf-8").write(theme_css(FX_CSS))
    open(OUT + "/sl-fx.js", "w", encoding="utf-8").write(FX_JS)
    # every plain text link (in a sentence, a list, a table, the breadcrumbs, the footer) changes colour when pointed at
    LINK_HOVER = (":where(p,li,dd,td,th,nav,small,figcaption,h2,h3,.sl-flinks,.sp-crumbs,.cy-crumbs) a:not([class]):not(.sp-tags *):not(.sp-pills *):not(.sx-chips *):hover"
                  "{color:var(--link-hover)}\n")
    # F6: the checklist card's own buttons (Mark Seen / Seen, Want to see, See more info, 3D) from the app's "sl-cardbtn shared"
    # block, last in sp.css and country.css so they look exactly like the cards; night = the device's dark mode
    global CB_CSS
    _cb = re.search(r"/\* ---- sl-cardbtn shared start ---- .*?\*/(.*?)/\* ---- sl-cardbtn shared end ---- \*/", app, re.S)
    if _cb:
        _cbt = _cb.group(1).strip()
        _dk = re.search(r'\[data-sl-theme="dark"\] \{([^}]*)\}', _cbt)
        CB_CSS = ("/* the checklist cards' buttons (copied from the app's sl-cardbtn block by build_species.py) */\n" +
                  _cbt.replace(_dk.group(0), "@media (prefers-color-scheme:dark){:root{" + _dk.group(1).strip() + "}}") + "\n")
    # R61: Large / Extra Large text (html.sl-ts-up, set by the Text size code above): the photo credit over the big photo stays
    # in the space to the right of the name card instead of sliding under it
    TS_CSS = ("/* Text size Large / Extra Large (R61) */\n"
              "@media (min-width:900px){html.sl-ts-up body.sp-fg .fg-hero .sp-photo figcaption{max-width:min(340px,calc(100% - 24px))}}\n")
    # v7.01 (12 Dec 2026, Eduardo: "when clicking See states ... it should keep those buttons in the same place instead of
    # putting them underneath the lighter explanation") Show states / See cities stay put: on wide screens the legend can grow
    # (the "Lighter: fewer ... darker: more" key) only inside its own column; on phones the buttons come first, right under
    # the map, so nothing added to the legend can push them down. Last in sp.css.
    MAPBAR_CSS = ("\n.sp-mapbar{flex-wrap:nowrap;align-items:flex-start}.sp-mapbar .sp-legend{flex:1 1 auto;min-width:0}"
                  ".sp-mapbar .sp-all{flex:none}@media (max-width:640px){.sp-mapbar{flex-wrap:wrap}"
                  ".sp-mapbar .sp-legend{order:2;flex-basis:100%}.sp-mapbar .sp-all{order:1}}\n")
    # v7.03: the "Native and introduced range" status block - one row per place, calm colours (the map's own orange for
    # invasive, the muted ink for introduced), wraps on a 320px phone
    IST_CSS = ("\n.sp-istat{list-style:none;margin:6px 0 8px;padding:0;display:grid;gap:8px}"
               ".sp-istat li{border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--card);overflow-wrap:anywhere}"
               ".sp-istat .sp-ip{font-weight:700}.sp-istat .sp-iw{display:flex;flex-wrap:wrap;gap:4px 6px;margin:4px 0 2px}"
               ".sp-istat .sp-ib{font-size:12px;font-weight:600;line-height:1.5;padding:0 8px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}"
               ".sp-istat .sp-ib.inv{border-color:var(--in);color:var(--in)}.sp-istat .sp-it{display:block;font-size:14px}\n")
    G24_CSS = "\n" + open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tools", "gallery_p24_page.css"), encoding="utf-8").read()  # gallery-p24
    # ==== layout-p28 (28 Dec 2026, docs/quality/layout-p28.md): tap targets on the species pages - a fact that is a single link
    # (family, "Recorded in 2 countries", "Non-poisonous") was a 19 px line; it is a 25 px target now (inline-block + padding,
    # nothing moves sideways). A photo that could not load in the thumbnail strip keeps its "Photo unavailable" name for screen
    # readers (role=img aria-label) instead of printing the words outside its 56 px square.
    G24_CSS += ("\n/* ==== layout-p28 ==== */\n.sp-key dd>a,.sv-dl dd>a,.sp-tax dd>a,.sx-meta dd>a{display:inline-block;padding:3px 0}.sp-ftag>a{padding:4px 0;margin:-4px 0}"
                ".g24-th .sl-nophoto{display:block;width:100%;height:100%;min-height:0;font-size:0;line-height:0}\n")
    open(OUT + "/sp.css", "w").write(theme_css(FONT_CSS + fr_stack(CSS + build_regions.REAL_CSS + "\n" + LINK_HOVER + DS_OVR_SP + FX_CSS + CB_CSS + FG_CSS + TASKA_CSS + TS_CSS + MAPBAR_CSS + IST_CSS + SX_CSS) + G24_CSS + "\n" + open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sightings", "recent.css"), encoding="utf-8").read()))  # sightings-p25; v7.06 pages2: + Fraunces; gallery-p24; logo-theme-p24
    # P17 (17 Dec 2026, rehearsal): in the app's Presentation mode (localStorage "sl-present", Settings > Presentation mode)
    # the cookie bar stays away on species pages too, so it never covers buttons in front of a class. No answer is stored:
    # without one, sl-consent.js keeps everything at its "denied" default.
    PRESENT_SP_JS = ('\n(function () { try { if (localStorage.getItem("sl-present") === "1") { var s = document.createElement("style");'
                     ' s.textContent = "#slc-bar{display:none!important}"; (document.head || document.documentElement).appendChild(s); } } catch (e) {} })();\n')
    # gallery-p24: the species photo gallery (tools/gallery_p24_page.js / .css)
    _g24d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tools")
    G24_JS = "\n" + open(os.path.join(_g24d, "gallery_p24_page.js"), encoding="utf-8").read()
    # photos-p24-watermark (25 Dec 2026): the photos rejected when looked at (data/photos-p24-watermark-review.json) join NOSHOW,
    # so a no-photo page's live iNaturalist look-up never brings one back (e.g. the watermarked Gloyd's Moccasin photo)
    _nos = ["686444096", "361861740", "469163756", "413023143", "446866738", "59701035", "393889698"]
    try: _nos += sorted(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "photos-p24-watermark-review.json"), encoding="utf-8"))["reject"], key=int)
    except (OSError, ValueError, KeyError): pass
    _js = JS.replace("__NOSHOW__", json.dumps({k: 1 for k in _nos}))
    P25_JS = "\n" + open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sightings", "recent.js"), encoding="utf-8").read()  # sightings-p25
    open(OUT + "/sp.js", "w").write(APP_BACK_JS + _js + build_regions.REAL_JS + "\n" + FX_JS + SX_ACT_JS + PRESENT_SP_JS + G24_JS + P25_JS)  # v7.04 pages: the list buttons + video
    open(OUT + "/sv.css", "w").write(theme_css(fr_stack(SV_CSS + SX_SV_CSS + DANGER_CSS + P18_CSS)))  # v6.98 species page layout (cards + contents list) + v7.04 grouped sections
    if os.path.isfile(OUT + "/pro.css"):  # (the hand-made new-design species pages' styles: the same theme rules, rewritten in place once)
        _pc = open(OUT + "/pro.css", encoding="utf-8").read(); _pc2 = theme_css(_pc)
        if _pc2 != _pc: open(OUT + "/pro.css", "w", encoding="utf-8").write(_pc2)
    open(OUT + "/sv.js", "w").write(SV_JS + SX_SV_JS)
    # "Explore in 3D": the reviewed model profiles, next to the viewer (species/3d/viewer.js)
    os.makedirs(OUT + "/3d", exist_ok=True)
    # v4.63: every other species (living, extinct and fossil) gets a generated profile (tools/auto_models.py)
    import sys as _sys; _sys.path.insert(0, "tools"); import auto_models
    M = json.load(open("data/snake-models.json", encoding="utf-8"))
    by_id = {c["id"]: c for c in cards}
    lens = {}
    for i, inf in load_info(by_id).items():
        lm = build_regions.length_m(inf)
        if lm: lens[i] = lm
    gen = auto_models.build(cards, lens, hab_kind, M["species"], HAB_SEC.get)
    M["species"].update(gen)
    MODELS.clear(); MODELS.update(M["species"])
    with open(OUT + "/3d/models.json", "w", encoding="utf-8") as fh:
        json.dump(M, fh, ensure_ascii=False, separators=(",", ":"))
    return pages(cards, by_genus, by_family, photos, iso, hab_names, invasive, intro_ll, paths, boxes, region)


def world_map(out):
    """species/world.svg: one path per country (id c-<iso code>) from the app's Natural Earth
    1:10m outlines, equirectangular x = (lon+180)*4, y = (90-lat)*4 in a 1440x720 box (the app's
    camera place-picker loads the same file, so keep the ids and projection). The full-detail
    rings are simplified (Douglas-Peucker, 0.1 map units = 0.025 degrees, well under a pixel at
    12x zoom) and written as relative moves in tenths of a unit. Returns the path codes and, per
    country, the box of its largest piece (for fitting a species' range)."""
    src = open("data/geo.js", encoding="utf-8").read().split("window.SL_GEO=", 1)[1]
    js = re.sub(r'([{,])(prebuilt|wp|cp|us|isle):', r'\1"\2":', src.rstrip().rstrip(';'), count=5)
    G = json.loads(js); P = G["prebuilt"]; SC = P["scale"]
    TOL = 0.1

    def ring_xy(lons, lats):
        return [((lo + 180) * 4, (90 - la) * 4) for lo, la in zip(lons, lats)]

    def simplify(pts):
        """Douglas-Peucker on a closed ring (split in two halves so the ends stay put)."""
        def dp(p):
            n = len(p)
            if n < 3: return p
            keep = [False] * n; keep[0] = keep[-1] = True; st = [(0, n - 1)]; t2 = TOL * TOL
            while st:
                a, b = st.pop(); ax, ay = p[a]; bx, by = p[b]; dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
                best, bi = -1, -1
                for i in range(a + 1, b):
                    px, py = p[i]
                    if L == 0: d = (px - ax) ** 2 + (py - ay) ** 2
                    else:
                        t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
                        d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
                    if d > best: best, bi = d, i
                if best > t2: keep[bi] = True; st.append((a, bi)); st.append((bi, b))
            return [q for q, k in zip(p, keep) if k]
        m = len(pts) // 2
        return dp(pts[:m + 1])[:-1] + dp(pts[m:])

    def num(n):  # n in tenths of a unit -> shortest SVG number
        s = "-" if n < 0 else ""; n = abs(n)
        return s + (str(n // 10) if n % 10 == 0 else (str(n // 10) if n >= 10 else "") + "." + str(n % 10))

    def path_d(pts):
        q = []
        for x, y in pts:
            p = (round(x * 10), round(y * 10))
            if not q or p != q[-1]: q.append(p)
        if len(q) > 1 and q[-1] == q[0]: q.pop()
        if len(q) < 3: return ""
        toks = [num(q[0][0]), num(q[0][1])]
        out = "M" + join(toks) + "l"
        rel = []
        for a, b in zip(q, q[1:]): rel += [num(b[0] - a[0]), num(b[1] - a[1])]
        return out + join(rel) + "z"

    def join(toks):
        s, prev = "", ""
        for t in toks:
            if prev and not (t[0] == "-" or (t[0] == "." and "." in prev)): s += " "
            s += t; prev = t
        return s

    paths, boxes = {}, {}
    def add(code, pts, track=True):
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        bw, bh = max(xs) - min(xs), max(ys) - min(ys)
        # sub-pixel specks (even at full zoom) next to a bigger piece of the same country
        if bw < 0.3 and bh < 0.3 and code in paths: return
        d = path_d(simplify(pts)) or (path_d(pts) if code not in paths else "")
        if not d and code not in paths:  # smaller than the grid: a tiny diamond where it is
            cx, cy = round(sum(xs) / len(xs), 1), round(sum(ys) / len(ys), 1)
            d = path_d([(cx, cy - .1), (cx + .1, cy), (cx, cy + .1), (cx - .1, cy)])
        if not d: return
        paths.setdefault(code, []).append(d)
        if track:
            area = bw * bh / 16  # in square degrees
            if area > boxes.get(code, (-1,))[0]:
                boxes[code] = (area, min(xs) / 4 - 180, max(xs) / 4 - 180, 90 - max(ys) / 4, 90 - min(ys) / 4)

    kuril = []
    for r in P["poly"]:
        if r[1] or not isinstance(r[2], list) or len(r[2]) < 3: continue
        lons, lats, x, y = [], [], 0, 0
        for dx, dy in zip(r[2], r[3]):
            x += dx; y += dy; lons.append(x / SC); lats.append(y / SC)
        pts = ring_xy(lons, lats)
        add(r[0], pts)
        # the Southern Kuril Islands (a "country" in the app's list) are Russian islands here
        if r[0] == "ru" and 145.3 <= min(lons) and max(lons) <= 149.2 and 43.2 <= min(lats) and max(lats) <= 45.7: kuril.append(pts)
    # Crimea is drawn inside Russia's outline in this Natural Earth edition: its own shape comes
    # from the province outlines (Crimea + Sevastopol), drawn on top, so it can be coloured alone
    wsc, crimea = G["wp"]["ru"][0], []
    for nm, rings in G["wp"]["ru"][1]:
        if nm in ("Autonomous Republic of Crimea", "Sevastopol"):
            for rg in rings:
                x, y, lons, lats = rg[0], rg[1], [rg[0] / wsc], [rg[1] / wsc]
                for i in range(2, len(rg) - 1, 2):
                    x += rg[i]; y += rg[i + 1]; lons.append(x / wsc); lats.append(y / wsc)
                crimea.append(ring_xy(lons, lats))
    for code, rings in (("xq", crimea), ("xr", kuril)):
        for pts in rings: add(code, pts)
    overlay = {"xq", "xr"}
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 720">']
    for code, ps in sorted(paths.items(), key=lambda kv: kv[0] in overlay):
        # the overlays sit on top of Russia; taps on the app's picker go through to Russia itself
        svg.append('<path id="c-%s"%s d="%s"/>' % (code, ' pointer-events="none"' if code in overlay else "", "".join(ps)))
    svg.append("</svg>")
    open(out, "w").write("".join(svg))

    def region(cc, names):
        """The outline of some states/provinces of one country - only the few introduced areas
        need these, so they go inline in their species' pages, not in world.svg. US states come
        from SL_GEO.us (by code or name), elsewhere from the app's admin-1 data SL_GEO.wp/cp.
        Returns (path data, (w, e, s, n) in degrees) or None."""
        want = {n.lower() for n in names}; rings = []
        if cc == "us":
            for st in G["us"]:
                if st["code"].lower() in want or st["name"].lower() in want: rings += st["rings"]
        else:
            src = G["wp"].get(cc) or G["cp"].get(cc)
            if src and isinstance(src, list) and len(src) == 2:
                k = src[0]
                for nm, rr in src[1]:
                    if re.sub(r" \(\d+\)$", "", nm).lower() in want:
                        for flat in rr:
                            x = y = 0; ring = []
                            for i in range(0, len(flat) - 1, 2):
                                x += flat[i]; y += flat[i + 1]; ring.append([x / k, y / k])
                            rings.append(ring)
        ds, lons, lats = [], [], []
        for ring in rings:
            if len(ring) < 3: continue
            d = path_d(simplify(ring_xy([p[0] for p in ring], [p[1] for p in ring])))
            if d: ds.append(d)
            # the fit uses only pieces of some size (not every key off Florida)
            xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
            if (max(xs) - min(xs)) * (max(ys) - min(ys)) > 0.05 or not lons: lons += xs; lats += ys
        return ("".join(ds), (min(lons), max(lons), min(lats), max(lats))) if ds else None

    prov_cache = {}
    def provinces(cc):
        """Every state/province (or, for Indonesia, island) of one country, for the "See states"
        button: {name: {"d": path data, "also": group names it also answers to (ID:Nusa Tenggara),
        "box": (w, e, s, n) of its sizeable pieces}}. US states are keyed by code, like the cards'
        data-states; elsewhere by the names the cards' data-provinces use (the app's SL_GEO.cp
        first, then the Natural Earth admin-1 shapes in SL_GEO.wp), simplified like world.svg."""
        if cc in prov_cache: return prov_cache[cc]
        items = []
        if cc == "us":
            items = [(st["code"], st["rings"], []) for st in G["us"]]
        elif isinstance(G["cp"].get(cc), list):
            items = [(st["name"], st["rings"], st.get("also") or []) for st in G["cp"][cc]]
        elif isinstance(G["wp"].get(cc), list) and len(G["wp"][cc]) == 2:
            k = G["wp"][cc][0]
            for nm, rr in G["wp"][cc][1]:
                rings = []
                for flat in rr:
                    x = y = 0; ring = []
                    for i in range(0, len(flat) - 1, 2):
                        x += flat[i]; y += flat[i + 1]; ring.append([x / k, y / k])
                    rings.append(ring)
                items.append((nm, rings, []))  # "Toamasina (3)": its own shape, named so in data-provinces too
        out = {}
        for nm, rings, also in items:
            e = out.setdefault(nm, {"d": "", "also": set(), "box": None, "ll": [], "rings": []})
            e["also"].update(also)
            for ring in rings:
                if len(ring) < 3: continue
                e["rings"].append(ring)  # [lon, lat] points, for the region and city pages (build_regions.py)
                pts = ring_xy([p[0] for p in ring], [p[1] for p in ring])
                d = path_d(simplify(pts)) or path_d(pts)
                if d: e["d"] += d
                xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
                if (max(xs) - min(xs)) * (max(ys) - min(ys)) > 0.05 or not e["ll"]: e["ll"].append((min(xs), max(xs), min(ys), max(ys)))
        for nm in list(out):
            e = out[nm]
            if not e["d"]: del out[nm]; continue
            L = e.pop("ll"); e["box"] = (min(b[0] for b in L), max(b[1] for b in L), min(b[2] for b in L), max(b[3] for b in L))
        prov_cache[cc] = out
        return out
    region.provinces = provinces
    region.us_names = {st["code"]: st["name"] for st in G["us"]}

    return set(paths), boxes, region


# ---- reviewed information (data/) -------------------------------------------------------------
# data/species-info/<id>.json: one species account, written for SnakeList from the sources it
# lists - every paragraph and fact carries the keys of its own sources, and "reviewed" is the day
# it was last checked against them. Sections that no source supports are simply left out.
#   {"id", "reviewed": "YYYY-MM-DD", "status": "rich" | "limited", "authority": "(Kuhl, 1820)",
#    "facts": {"length"|"reproduction"|"activity"|"diet"|"iucn": {"text", "src": [keys]}},   (iucn also "code", "long")
#    "sections": {"overview"|"identification"|"size"|"variation"|"distribution"|"habitat"|"behaviour"|
#                 "diet"|"reproduction"|"conservation"|"taxonomy": [{"text", "src": [keys], "label"?}]},
#    "similar": [{"id", "text", "src"}], "synonyms": {"names": [...], "src": [keys]},
#    "funfacts": [{"text", "src"}], "sources": {key: {"title", "publisher", "url", "year"?}},
#    "recognise": [{"text", "src", "label"?}]}   (short, checkable "How to recognise it" points)
# "sections" may also have "teeth" (what its teeth and fangs are like).
# In any text, *Genus species* is set in italics and [[genus-species]] or [[genus-species|label]]
# links to that species' page.
# data/genus-info.json: {Genus: {"meaning", "short"?, "source": {"title"?, "publisher", "url"}, "reviewed"}}
# data/family-info.json: {Family: {"common", "text": [{"text", "src"}], "sources": {...}, "reviewed"}}
INFO_DIR = "data/species-info"
GENUS_FILE = "data/genus-info.json"
FAMILY_FILE = "data/family-info.json"
GENUS_INFO, FAMILY_INFO = {}, {}
GEN_MARK = "@@PAGE-GENERATED@@"
GEN_ISO = "@@PAGE-DATE-ISO@@"  # (H23: the same day as an ISO date, for the page's structured data)
FOSSIL_AGE_RAW = {}  # the app's FOSSIL_AGE, as read by the build
ALIAS_MAP = {}  # the app's ALIAS: old name id -> the species it is now part of
REMOVED_NO_TARGET = ["dinodon-horridus"]  # cards taken off the list that are no snake at all (Dinodon horridus Leidy 1856 is a dinosaur tooth)
INTRO_FILE = "data/introduced-status.json"   # introduced vs invasive, with sources
FOSSIL_FILE = "data/fossil-additions.json"   # fossil snakes: age, find site, size estimate, debate, sources
AUTH_FILE = "data/authorities.json"          # verified "Author, year" for species without an account
TAXO_FILE = "data/taxonomy/names.json"       # D19-CAT: accepted names, older names, additions (tools/taxonomy_sync.py)
FOSSIL_PBDB_FILE = "data/fossil-pbdb.json"   # fossil ages and find places from the Paleobiology Database (tools/fossil_pbdb.py)
IUCN_FILE = "data/iucn-status.json"          # iucn-p26: global IUCN Red List categories as recorded on iNaturalist (tools/iucn_status.py)
IUCN_NAME = {"LC": "Least Concern", "NT": "Near Threatened", "VU": "Vulnerable", "EN": "Endangered", "CR": "Critically Endangered",
             "EW": "Extinct in the Wild", "EX": "Extinct", "DD": "Data Deficient"}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def load_json(path):
    try:
        with open(path, encoding="utf-8") as fh: return json.load(fh)
    except FileNotFoundError: return {}


def fmt_date(d):
    y, m, dd = d.split("-")
    return "%d %s %s" % (int(dd), MONTHS[int(m) - 1], y)


def load_info(by_id):
    out = {}
    if not os.path.isdir(INFO_DIR): return out
    for f in sorted(os.listdir(INFO_DIR)):
        if not f.endswith(".json"): continue
        d = load_json(os.path.join(INFO_DIR, f))
        if d.get("id") not in by_id: print("species-info: %s is not a SnakeList species id" % f); continue
        out[d["id"]] = d
    return out


def plain(t):
    """a data text without its markup (for meta descriptions)"""
    t = re.sub(r"\[\[[^|\]]+\|([^\]]+)\]\]", r"\1", t)
    t = re.sub(r"\[\[([a-z]+)-([a-z-]+)\]\]", lambda m: m.group(1).capitalize() + " " + m.group(2), t)
    return t.replace("*", "")


def fossil_name_status(st):
    """a catalogue name status in plain words"""
    if st.startswith("demoted card"): return "was a separate SnakeList card; now treated as this species"
    return {"subjective synonym of": "junior synonym", "objective synonym of": "objective synonym", "replaced by": "replaced name",
            "misspelling": "misspelling", "recombined as": "earlier combination", "valid": "other combination listed by PBDB",
            "current PBDB combination of a SnakeList card": "current combination in PBDB"}.get(st, st)


def fossil_catalog_html(c, e, other_names, R, esc):
    """D19-CAT-EXTINCT: what the extinct-snake catalogue (data/fossil-catalog.json, tools/fossil_catalog.py) knows about a
    fossil species - its name's status and group, the age range of its recorded fossils, the reference for its name and its
    other names. Only what the catalogue records; nothing is estimated here."""
    if not e and not other_names: return ""
    out = ""
    e = e or {}
    pb = []
    if e.get("pbdb_url"):
        R.add("fcat-pbdb", {"title": "%s" % (e.get("sci") or c["sci"]), "publisher": "Paleobiology Database", "url": e["pbdb_url"]}); pb = ["fcat-pbdb"]
    rk = []
    if e.get("ref"):
        R.add("fcat-ref", {"title": e["ref"]["text"], "url": ("https://doi.org/" + e["ref"]["doi"]) if e["ref"].get("doi") else (e.get("pbdb_url") or "")}); rk = ["fcat-ref"]
    cls = []
    grp = e.get("group") or ""
    if grp and grp != c["family"]:
        cls.append("Group: %s." % esc(grp).replace(" &gt; ", " &rsaquo; "))
    st = e.get("pbdb") or ""
    if e.get("manual"):
        cls.append("Described in %s; not yet in the Paleobiology Database.%s" % (esc(re.search(r"\b(\d{4})\b", e["ref"]["text"]).group(1)) if e.get("ref") else "recent years", R.cite(rk)))
    elif st == "valid" or e.get("status") == "added" or (not st and e.get("pbdb_url")):
        cls.append("Listed as a valid species by the Paleobiology Database.%s" % R.cite(pb))
    elif st == "not in PBDB":
        cls.append("Not listed by the Paleobiology Database; SnakeList follows the published description cited on this page.")
    elif e.get("current_name"):
        cls.append("The Paleobiology Database now %s <i>%s</i>. SnakeList keeps the name it has always used, so links and saved lists keep working.%s" % (
            "places this species in another genus, as" if "recombined" in st else "lists it as", esc(e["current_name"]), R.cite(pb)))
    elif st:
        cls.append("Status of this name in the Paleobiology Database: %s.%s" % (esc(st), R.cite(pb)))
    if e.get("sci_fix"):
        cls.append("Its name was misspelt &ldquo;%s&rdquo; in earlier versions of SnakeList." % esc(c["id"].replace("-", " ").capitalize()))
    if e.get("disputed"):
        cls.append("<b>Disputed:</b> %s" % esc(e["disputed"]))
    if e.get("authority"):
        # (for a name PBDB lists under another combination, its brackets belong to that combination, so they are not explained here)
        cur = (e.get("status") or "").startswith("kept - other")
        cls.append("Named by %s%s.%s" % (esc(e["authority"].strip("()")), " (first described in another genus; the brackets mean that)" if e["authority"].startswith("(") and not cur else "",
                                         R.cite(rk)))
    if e.get("authority_note"):
        cls.append('<span class="sp-note">%s</span>' % esc(e["authority_note"]))
    other_names = [x for x in (other_names or []) if x[0] != e.get("current_name")]
    if other_names:
        cls.append("Other names that refer to it: %s." % "; ".join("<i>%s</i> (%s)" % (esc(n), esc(fossil_name_status(s2)))
                                                               for n, s2 in other_names))
    if cls: out += '<h3>Name and classification</h3>' + "".join("<p>%s</p>" % x for x in cls)
    rng = e.get("range_ma")
    if rng and e.get("occurrences"):
        f = lambda x: ("%d" % x) if float(x) >= 10 and float(x).is_integer() else ("%g" % round(float(x), 2))
        out += ('<h3>Age range of its fossils</h3><p>%s %s in the Paleobiology Database %s dated between about %s and %s million years ago, from the age of '
                'the rock layers they were found in. These are approximate ranges, not exact dates.%s</p>') % (
            "Its" if e["occurrences"] > 1 else "Its one", ("%d recorded fossil occurrences" % e["occurrences"]) if e["occurrences"] > 1 else "recorded fossil occurrence",
            "are" if e["occurrences"] > 1 else "is", f(rng[0]), f(rng[1]), R.cite(pb))
        if e["occurrences"] == 1: out = out.replace("rock layers they were found in", "rock layer it was found in")
        if e.get("age_outlier"):
            out += ('<p class="sp-note">One record, %s, is more than 10 million years younger than all the others. It may extend the species&rsquo; time range, or it may be '
                    'misidentified or misdated, so SnakeList does not use it for the age shown on this page until it is checked.</p>') % esc(e["age_outlier"])
    elif rng:
        out += '<h3>Age</h3><p>About %s to %s million years ago (approximate, as reported for its rock layer).%s</p>' % (rng[0], rng[1], R.cite(rk))
    return out


class Refs:
    """one page's numbered sources: cite() gives the little [1,2] links, numbered in the order
    they first appear on the page; list_html() the reference list they point to"""
    def __init__(self, info, by_id, page_name, rel=""):
        self.src = dict((info or {}).get("sources", {})); self.order = []; self.by_id = by_id; self.pn = page_name; self.rel = rel
        self.who = (info or {}).get("id", "?")

    def add(self, key, s): self.src[key] = s

    @staticmethod
    def _sig(s):  # p18 species: the same source cited under two keys (same link, or same title without a link) gets one number
        u = re.sub(r"^https?://(www\.)?", "", (s.get("url") or "").strip().lower()).rstrip("/")
        return ("u", u) if u else ("t", re.sub(r"\W+", " ", (s.get("title") or "").lower()).strip(), str(s.get("year") or ""))

    def cite(self, keys):
        out = []
        for k in keys or []:
            if k not in self.src: print("species-info %s: unknown source %s" % (self.who, k)); continue
            if k not in self.order:
                sg = self._sig(self.src[k])
                same = [o for o in self.order if self._sig(self.src[o]) == sg] if sg[1] else []
                if same: k = same[0]
                else: self.order.append(k)
            out.append(self.order.index(k) + 1)
        out = ['<a href="#src-%d" aria-label="source %d">%d</a>' % (n, n, n) for n in sorted(set(out))]
        return '<sup class="sp-ref">[%s]</sup>' % ",".join(out) if out else ""

    def rich(self, t):
        s = H.escape(t, quote=False)
        s = re.sub(r"\*([^*]+)\*", r"<i>\1</i>", s)
        def lk(m):
            i, _, lab = m.group(1).partition("|")
            x = self.by_id.get(i)
            if not x: print("species-info %s: unknown species link %s" % (self.who, i)); return lab or i
            return '<a href="%s%s">%s</a>' % (self.rel, self.pn(x), lab or H.escape(x["name"]))
        return re.sub(r"\[\[([^\]]+)\]\]", lk, s)

    def para(self, p, cls=""):
        return '<p%s>%s%s%s</p>' % (' class="%s"' % cls if cls else "", ("<b>%s:</b> " % H.escape(p["label"])) if p.get("label") else "",
                                    self.rich(p["text"]), self.cite(p.get("src")))

    def list_html(self):
        if not self.order: return ""
        def one(k):
            s = self.src[k]
            t = H.escape(s.get("title", ""))
            if s.get("url"): t = '<a href="%s" rel="noopener">%s</a>' % (H.escape(s["url"]), t or H.escape(s["url"]))
            bits = [t] + [H.escape(str(s[x])) for x in ("authors", "publisher", "year") if s.get(x)]
            txt = ". ".join(b.rstrip(".") if not b.endswith("</a>") else b for b in bits if b) + "."
            lab = self.label(k)  # p18 species: who published it, as a small label (the full citation text is unchanged)
            return ('<span class="p18-rl">%s</span>' % H.escape(lab) if lab else "") + '<span class="p18-rx">%s</span>' % txt
        return '<ol class="sp-refs p18-refs">%s</ol>' % "".join('<li id="src-%d">%s</li>' % (i + 1, one(k)) for i, k in enumerate(self.order))

    SITE_NAMES = {"en.wikipedia.org": "Wikipedia", "wikidata.org": "Wikidata", "reptile-database.reptarium.cz": "The Reptile Database",
                  "iucnredlist.org": "IUCN Red List", "animaldiversity.org": "Animal Diversity Web", "who.int": "WHO", "cdn.who.int": "WHO",
                  "doi.org": "Journal article", "inaturalist.org": "iNaturalist", "gbif.org": "GBIF", "paleobiodb.org": "Paleobiology Database"}

    def label(self, k):
        """p18 species: a short name for a source, for the inline "Sources:" labels - its publisher, else its website's name
        (only from the reference's own data; nothing is guessed)"""
        s = self.src.get(k) or {}
        pub = (s.get("publisher") or "").strip()
        if pub:
            pub = re.sub(r",.*$", "", pub).strip()  # "Animal Diversity Web, University of Michigan" -> "Animal Diversity Web"
            pub = re.sub(r"\s+\(?\d[\d:()\-\u2013 ]*$", "", pub).strip() or pub  # "Ecology and Evolution 8: 10219-10232" -> the journal
            return {"World Health Organization": "WHO"}.get(pub, pub)[:48]
        host = re.sub(r"^https?://(www\.)?", "", (s.get("url") or "")).split("/")[0].lower()
        if host: return self.SITE_NAMES.get(host, host)
        a = (s.get("authors") or "").strip()
        if a: return (re.split(r",|&| and ", a)[0].strip() + (" et al." if re.search(r",.*,|&| and ", a) else "") + (", %s" % s["year"] if s.get("year") else ""))[:48]
        return ""


class PageDates:
    """"Page generated": the day a page's content last changed (kept in data/page-dates.json, so
    rebuilding an unchanged page keeps its date and the file stays the same)"""
    FILE = "data/page-dates.json"

    def __init__(self):
        import datetime
        self.old = load_json(self.FILE); self.new = {}; self.today = datetime.date.today().isoformat()

    def get(self, key, content, data=None):
        """data: (field-guide redesign) a fingerprint of what the page SAYS - the species' card, its account and the
        other data it is built from. With it, a page's date changes only when that changes, not when the page template
        (its look) does. An entry saved before fingerprints existed keeps its date the first time (the build that added
        them changed only the template) and gets its fingerprint."""
        import hashlib
        h = hashlib.sha1(content.encode("utf-8")).hexdigest()[:12]
        o = self.old.get(key)
        if data is None:
            self.new[key] = [h, o[1] if o and o[0] == h else self.today]
        else:
            ch = hashlib.sha1(data.encode("utf-8")).hexdigest()[:12]
            same = o and (o[2] == ch if len(o) > 2 else True)
            self.new[key] = [h, o[1] if same else self.today, ch]
        return self.new[key][1]

    def save(self):
        # seo-species-p24: the other pages' dates ("@" + their address, written by build-site.py's sitemap step) are kept
        out = {k: v for k, v in self.old.items() if k.startswith("@")}; out.update(self.new)
        with open(self.FILE, "w", encoding="utf-8") as fh: json.dump(out, fh, separators=(",", ":"), sort_keys=True)


def content_fingerprint(page):
    """seo-species-p24: what a (non-species) page SAYS, for its sitemap lastmod: the text, links and pictures inside its <main>
    (or <body>), without scripts, styles and comments. The shared header / footer, the <head> and the ad and consent scripts
    are left out, so a template or script change does not re-date every page; a changed sentence, link or photo does."""
    import hashlib
    m = re.search(r"<main\b.*?</main>", page, re.S) or re.search(r"<body\b.*</body>", page, re.S)
    t = m.group(0) if m else page
    t = re.sub(r"<script\b.*?</script>|<style\b.*?</style>|<!--.*?-->", " ", t, flags=re.S)
    keep = re.findall(r'\b(?:href|src)="([^"]*)"', t)
    t = re.sub(r"<[^>]+>", " ", t)
    t = re.sub(r"\s+", " ", H.unescape(t)).strip()
    return hashlib.sha1((t + "\n" + "\n".join(keep)).encode("utf-8")).hexdigest()[:16]


def pages(cards, by_genus, by_family, photos, iso, hab_names, invasive, intro_ll, paths, boxes, region):
    from urllib.parse import quote
    BY_ID.clear(); BY_ID.update({x["id"]: x for x in cards})

    def esc(t): return H.escape(str(t), quote=True)
    def plist(L, n=6):
        L = list(L)
        if len(L) <= 1: return "".join(L)
        return (", ".join(L[:-1]) + " and " + L[-1]) if len(L) <= n + 1 else ", ".join(L[:n]) + " and %d more" % (len(L) - n)
    # photos that came with the photographer's name printed on them: SnakeList keeps a cleaned
    # copy (the name cropped off; the credit is shown under the photo), used instead of the original
    CLEANED = set(['0-9', '1-0', '1-17', '10-19', '100-1', '100-24', '100-3', '102-12', '103-2', '107-16', '109-0', '11-19', '110-22', '114-4', '121-21', '121-22', '122-10', '122-11', '123-10', '123-11', '123-12', '123-13', '123-2', '123-3', '123-4', '123-5', '123-6', '123-7', '123-8', '123-9', '124-13', '124-14', '124-15', '13-22', '16-2', '18-14', '18-17', '18-6', '19-14', '19-19', '19-2', '19-7', '2-13', '23-12', '23-5', '24-10', '25-7', '28-13', '3-10', '3-2', '31-10', '31-15', '31-9', '32-3', '32-6', '33-4', '34-11', '38-11', '4-6', '40-7', '43-1', '43-24', '5-3', '50-13', '51-16', '52-15', '52-23', '53-19', '54-15', '54-16', '59-4', '6-14', '60-18', '61-10', '61-2', '65-5', '68-7', '69-4', '7-15', '7-21', '7-9', '71-9', '72-1', '75-9', '76-13', '80-16', '80-3', '81-7', '82-23', '87-15', '87-17', '89-20', '89-22', '9-2', '9-5', '93-9', '97-2', '97-7', '98-5'])
    def img_of(c, size="medium"):
        p = c["photo"]
        if not p or len(p) < 5 or "Illustration" in p[2]: return None
        if "%d-%d" % (p[0], p[1]) in CLEANED or not p[4]:  # cleaned copy, or not an iNaturalist photo: SnakeList's own tile
            return SITE + "species-photos/t/%d-%d.webp" % (p[0], p[1])
        pid, ext = p[4].split(".")
        return "https://inaturalist-open-data.s3.amazonaws.com/photos/%s/%s.%s" % (pid, size, ext)
    def sprite(c):
        p = c["photo"]
        if not p: return ""
        col, row = p[1] % photos["cols"], p[1] // photos["cols"]
        return "background-image:url(../%s);background-size:%d%% %d%%;background-position:%.4g%% %.4g%%" % (
            photos["path"].replace("%d", str(p[0])), photos["cols"] * 100, photos["rows"] * 100,
            col / (photos["cols"] - 1) * 100, row / (photos["rows"] - 1) * 100)
    def kind(c):
        t = {"Other": "snake", "Colubrid": "snake", "Elapid": "snake", "Pit Viper": "pit viper", "Sea Snake": "sea snake", "Watersnake": "water snake"}.get(c["type"], c["type"].lower())
        return t if t.endswith("snake") or t in ("pit viper",) else t
    def rarity_txt(c):
        if c["extinct"] or c["fossil"]: return ""
        n = c["spots"]
        if n >= 75: return "Common - recorded in %d places on iNaturalist" % n  # (rt.startswith: the tags below say "Often / Rarely recorded")
        if n <= 2: return "Rare - " + ("recorded in only %d place%s on iNaturalist" % (n, "s" if n > 1 else "") if n else "no confirmed iNaturalist sightings")
        return "Recorded in %d places on iNaturalist" % n

    def view_of(bx):
        """the map's starting view (an SVG viewBox) around some (_, w, e, s, n) boxes in degrees"""
        if not bx: return None
        w, e = min(b[1] for b in bx), max(b[2] for b in bx); s, nn = min(b[3] for b in bx), max(b[4] for b in bx)
        padx, pady = max(8, (e - w) * 0.25), max(6, (nn - s) * 0.25)
        w, e, s, nn = max(-180, w - padx), min(180, e + padx), max(-60, s - pady), min(85, nn + pady)
        if (e - w) < (nn - s) * 1.6: mid = (w + e) / 2; half = (nn - s) * 0.8; w, e = max(-180, mid - half), min(180, mid + half)
        return "%.0f %.0f %.0f %.0f" % ((w + 180) * 4, (90 - nn) * 4, (e - w) * 4, (nn - s) * 4)
    CLIP = 10  # long lists show this many, then a "See all" button (the rest stay in the HTML)
    def clipped(n): return n > CLIP + 2  # never hide just one or two
    def xcls(i, n): return ' class="sp-x"' if i >= CLIP and clipped(n) else ""
    def see_all(what, n):
        return ('<button type="button" class="sp-all" aria-expanded="false" data-all="See all %s (%d)">See all %s (%d)</button>' % (what, n, what, n)) if clipped(n) else ""
    code_name = {v: k for k, v in iso.items()}
    ISO_NAMES = set(iso)
    prov_used = set()
    harm = harm_of  # the app's #harm-data and #constrictor-data, shared with the country pages (module level)
    constriction = constriction_of
    # how many species live in each state/province (by the cards' own names), for "See precise area"
    def st_row(cc, cname, names, what):
        items = []
        for n in sorted(dict.fromkeys(names), key=lambda t: slugify(region.us_names.get(t, t) if cc == "us" else t)):
            shown = region.us_names.get(n, n) if cc == "us" else re.sub(r" \(\d+\)$", "", n)
            rk = build_regions.key_of(cc, n)  # its own page (species/region/...), else the app's map on it
            k = len(build_regions.REG[rk]["ids"]) if rk else prov_count(cc, [n])
            items.append('<a href="%s">%s</a>%s' % (("region/" + rk) if rk else "../?map=" + esc(quote(shown)), esc(shown), (' <small class="sp-n" aria-description="All snake species SnakeList records in %s - not records of this snake">(%s in all)</small>' % (esc(shown), nplural(k, "species", "species"))) if k else ""))
        return "<li><b>%s%s:</b> %s</li>" % (esc(cname), what, ", ".join(items))
    PROV_N = {}
    for c in cards:
        for pkey in c["provinces"]:
            cc, _, pn = pkey.partition(":"); PROV_N.setdefault(cc.lower(), {}).setdefault(pn, set()).add(c["id"])
        for stc in c["states"] or []: PROV_N.setdefault("us", {}).setdefault(stc, set()).add(c["id"])
    import build_regions
    build_regions.index(cards, region, iso, APP[0])  # the state/province and city pages, so the species pages can link them
    def prov_count(cc, names):
        ids = set()
        for n in names: ids |= PROV_N.get(cc, {}).get(n, set())
        return len(ids)
    def hab_html(c, gone):
        if c["fossil"]: return '<p class="sp-muted">Unknown - this snake is known only from fossils.</p>'
        hs = c["habitats"]
        if not hs: return '<p class="sp-muted">%s.</p>' % NO_SRC
        kinds = {}
        for h in hs: kinds.setdefault(hab_kind(h), []).append(h)
        order = [k for k in HAB_KIND_ORDER if k in kinds]
        if len(order) > HAB_BROAD:
            # v6.20: its range covers most kinds of habitat, so the range-based estimate would list almost every environment
            # (a forest snake "in" deserts and grasslands because its countries have them) - it is not shown as its habitat
            HAB_STATS["broad"] += 1
            return ('<p>%s for this species&rsquo; habitat.</p><details class="sp-habd"><summary>Kinds of habitat found across the places where it %s recorded</summary>'
                    '<p class="sp-note">Its recorded range covers %d of SnakeList&rsquo;s %d broad kinds of habitat. This only describes those places; it has not been '
                    'checked for this snake, which probably lives in just some of them.</p><p>%s.</p></details>') % (
                NO_SRC.replace(" for this yet", " yet"), "was" if gone else "is", len(order), len(HAB_KIND_ORDER), esc(", ".join(order)))
        HAB_STATS["narrow"] += 1
        note = ('<p class="sp-note"><b>Inferred, not sourced:</b> kinds of habitat found in the countries, states and provinces where it %s recorded, narrowed by what kind of snake it is. '
                'They have not been checked for this species, so some may not apply.</p>') % ("was" if gone else "is")
        pills = '<ul class="sp-pills" aria-label="Kinds of habitat in its range">%s</ul>' % "".join(
            '<li><a href="../?hab=%s">%s</a></li>' % (esc(quote(kinds[k][0])), esc(k)) for k in order)
        full = ('<details class="sp-habd"><summary>The %s habitat types in the estimate</summary><ul class="sp-pills">%s</ul></details>') % (
            "{:,}".format(len(hs)), "".join('<li><a href="../?hab=%s">%s</a></li>' % (esc(quote(h)), esc(h)) for h in hs))
        return note + pills + full
    def ext_lab(x):
        return ' <small class="sp-ext">fossil</small>' if x["fossil"] else ' <small class="sp-ext">extinct</small>' if x["extinct"] else ""
    def rel_html(c, rg, rf):
        out = ""
        if rg:
            out += '<h3 class="sp-relh">Same genus: <a href="genus/%s"><i>%s</i></a> <small>%s</small></h3><ul class="sp-rel fg-rel sp-clip">%s</ul>%s' % (
                slugify(c["genus"]), esc(c["genus"]), "closest relatives" if len(rg) > 1 else "its closest relative",
                rel_cards(rg),
                see_all("of the genus", len(rg)))
        if rf:
            out += '<h3 class="sp-relh">Same family: <a href="family/%s">%s</a> <small>other genera</small></h3><ul class="sp-rel fg-rel">%s</ul>' % (
                slugify(c["family"]), esc(c["family"]),
                rel_cards(rf, False))
        return out or '<p class="sp-muted">No other species of its genus or family in SnakeList.</p>'
    by_id = {c["id"]: c for c in cards}
    INFO = load_info(by_id)
    GENUS_INFO.clear(); GENUS_INFO.update(load_json(GENUS_FILE)); FAMILY_INFO.clear(); FAMILY_INFO.update(load_json(FAMILY_FILE))
    # v6.98 species pages: names in other languages (Wikidata; The Reptile Database), venom status sources, the families' fossil history
    WIKIDATA = {k: v for k, v in (load_json("data/wikidata-species.json") or {}).items() if isinstance(v, dict)}
    CHINESE = {k: v for k, v in (load_json("data/chinese-names.json") or {}).items() if isinstance(v, dict)}
    VENOM_ST = load_json("data/venom-status.json") or {}
    import sys as _sys2; _sys2.path.insert(0, "tools"); import sci_page  # v7.06: reproduction + poison facts (data/sci-status.json)
    PRO_FAM = {}
    if os.path.isdir("data/species-pro/families"):
        for _f in os.listdir("data/species-pro/families"):
            if _f.endswith(".json"): PRO_FAM[_f[:-5]] = load_json("data/species-pro/families/" + _f) or {}
    dates = PageDates()
    links = []
    ISTAT = load_json(INTRO_FILE); FOSSIL = {x["id"]: x for x in (load_json(FOSSIL_FILE) or [])}
    FPB = {k: v for k, v in load_json(FOSSIL_PBDB_FILE).items() if not k.startswith("_")}
    # D19-CAT-EXTINCT: the extinct-snake catalogue (tools/fossil_catalog.py): name status, group, age range, reference, other names
    _FC = load_json("data/fossil-catalog.json") or {}
    FCAT = dict((_FC.get("existing") or {}), **(_FC.get("added") or {}))
    FNAMES = {}
    for _n, _v in (_FC.get("names") or {}).items():
        if _v.get("card"): FNAMES.setdefault(_v["card"], []).append((_n, _v.get("status", "")))
    AUTH = {k: v for k, v in load_json(AUTH_FILE).items() if not k.startswith("_")}
    TAXN = load_json(TAXO_FILE) or {}; TAXS = TAXN.get("species") or {}  # D19-CAT: The Reptile Database names (tools/taxonomy_sync.py)
    TAX_SNAP = set(r["name"] for r in (load_json(TAXN.get("snapshot_file") or "") or {}).get("species") or []) if TAXN.get("snapshot_file") else set()
    # ---- v6.6x field-guide redesign (H23): hero photo, quick facts, size ruler, related cards, Compare with... ----
    HEADY = load_json("data/photo-head.json")                      # how far down each photo tile the snake's head is (0-1)
    ADULT_LEN = (load_json("data/adult-length.json") or {}).get("species", {})   # sourced typical adult length (cm)
    GROWTH = (load_json("data/growth-sizes.json") or {}).get("species", {})      # sourced hatchling / newborn length (cm)
    VIDEOS = (load_json("data/species-videos.json") or {}).get("videos", {}) if os.path.exists("data/species-videos.json") else {}  # v7.04 pages: real videos (tools/species_videos.py)
    def tile_of(x):
        """SnakeList's own 540 x 360 copy of a species' photo (species-photos/t), else iNaturalist's small size, else None"""
        p = x["photo"]
        if not p or len(p) < 5 or "Illustration" in p[2]: return None
        t = "species-photos/t/%d-%d.webp" % (p[0], p[1])
        if os.path.exists(t): return "../" + t
        return img_of(x, "small")
    def short(t, n=110):
        t = plain(t).strip()
        s = re.split(r"(?<=[.!?])\s+(?=[A-Z])", t)[0]
        if len(s) > n: s = s[:n].rsplit(" ", 1)[0].rstrip(",;:") + "…"
        return s.rstrip(".")
    def cm_txt(lo, hi):
        f = lambda v: ("%.1f m" % (v / 100)).replace(".0 m", " m") if v >= 100 else "%g cm" % v
        return f(lo) if lo == hi else (f(lo) + " – " + f(hi) if (lo >= 100) == (hi >= 100) else f(lo) + " – " + f(hi))
    def venom_short(x):
        v, k = venom_label(x), dg_cat(x)  # v7.06 pages2: + its Danger to humans category (data/danger.json)
        return v + (" · " + DG_LABEL[k].lower() if k in DG_CHIP else "")
    try: IUCN_T = {k: v for k, v in json.load(open(IUCN_FILE, encoding="utf-8")).items() if not k.startswith("_")}
    except (OSError, ValueError): IUCN_T = {}
    def iucn_of(info, sid=None):
        """iucn-p26: the hand-checked species-info facts.iucn first, else the IUCN Red List category recorded on iNaturalist
        (data/iucn-status.json, cited as source "iucn-inat"), else None"""
        f = ((info or {}).get("facts") or {}).get("iucn")
        if f and f.get("code"): return f
        t = IUCN_T.get(sid or (info or {}).get("id"))
        if not t or t.get("code") not in IUCN_NAME: return None
        y, m, d = (t.get("checked") or "").split("-") if t.get("checked") else ("", "", "")
        when = (" (checked %d %s %s)" % (int(d), MONTHS[int(m) - 1][:3], y)) if y else ""
        return {"code": t["code"], "text": IUCN_NAME[t["code"]], "src": ["iucn-inat"], "inat": t,
                "long": "Status as recorded on iNaturalist from the IUCN Red List%s." % when}
    def size_ruler(x):
        """a to-scale bar of the sourced typical adult length (and hatchling / newborn size), or ''"""
        a = ADULT_LEN.get(x["id"])
        if not a or not a.get("max_cm"): return ""
        g = GROWTH.get(x["id"]) or {}
        h = g.get("h") if (g.get("h") or {}).get("max_cm") else None
        top = max(a["max_cm"], 100); step = 50 if top <= 300 else 100
        scale = (int(top * 1.12) // step + 1) * step
        pct = lambda v: "%.2f" % (100.0 * v / scale)
        rows = []
        if h:
            rows.append(("Newborn" if g.get("mode") == "l" else "Hatchling" if g.get("mode") == "e" else "Newborn or hatchling", h["min_cm"], h["max_cm"], "fg-young"))
        rows.append(("Typical adult", a["min_cm"], a["max_cm"], "fg-adult"))
        bars = "".join('<div class="fg-srow %s"><span class="fg-sl">%s</span><span class="fg-strack"><span class="fg-sbar" style="left:0;width:%s%%"><span class="fg-srange" style="left:%s%%"></span></span></span><b>%s</b></div>' % (
            k, lab, pct(hi), "%.2f" % (100.0 * lo / hi) if hi else "0", esc(cm_txt(lo, hi))) for lab, lo, hi, k in rows)
        ticks = "".join('<span style="left:%s%%">%s</span>' % (pct(v), ("%g m" % (v / 100)) if v % 100 == 0 else "") for v in range(0, scale + 1, step if scale <= 400 else 100))
        lab = "; ".join("%s %s" % (r[0].lower(), cm_txt(r[1], r[2])) for r in rows)
        return ('<figure class="fg-size" aria-label="Length to scale: %s"><figcaption>Length to scale</figcaption>%s<div class="fg-srow fg-tickrow" aria-hidden="true"><span class="fg-sticks">%s</span></div>'
                '<p class="sp-note">From its sourced account; total length, snout to tail tip.</p></figure>') % (esc(lab), bars, ticks)
    def cmp_data(x):
        """one column of the Compare table: only checklist data and sourced facts, 'Not in our data' otherwise"""
        xi = INFO.get(x["id"]); XF = (xi or {}).get("facts") or {}
        a = ADULT_LEN.get(x["id"])
        ln = ("Typical adults " + cm_txt(a["min_cm"], a["max_cm"])) if a and a.get("max_cm") else (short(XF["length"]["text"], 90) if XF.get("length") else "")
        rg = (("Native to " if x.get("cadd") else "Recorded in ") + places_txt(x["countries"])) if x["countries"] else ""
        if rg and x["continents"]: rg += " · " + ", ".join(x["continents"])
        iu = iucn_of(xi, x["id"])
        return {"n": x["name"], "s": "" if x["is_sci"] else x["sci"], "u": page_name(x), "i": tile_of(x) or "",
                "v": "Fossil snake" if x["fossil"] else venom_short(x), "l": ln, "r": rg,
                "a": short(XF["activity"]["text"], 90) if XF.get("activity") else "",
                "d": short(XF["diet"]["text"], 90) if XF.get("diet") else "",
                "e": short(XF["reproduction"]["text"], 90) if XF.get("reproduction") else "",
                "c": ("%s (%s)" % (iu["text"], iu["code"])) if iu else ""}
    CMP_ROWS = [("v", "Venom"), ("l", "Length"), ("r", "Range"), ("a", "Active"), ("d", "Diet"), ("e", "Young"), ("c", "IUCN Red List")]
    def compare_html(c, cands):
        if not cands: return ""
        me, cols = cmp_data(c), [cmp_data(x) for x in cands]
        def head(d, k):
            im = ('<img src="%s" alt="Photo of %s" width="270" height="180" loading="lazy" decoding="async">' % (esc(d["i"]), esc(d["n"]))) if d["i"] else '<span class="fg-cnoph" aria-hidden="true"></span>'
            nm = esc(d["n"]) if k == 0 else '<a href="%s">%s</a>' % (esc(d["u"]), esc(d["n"]))
            return '<th scope="col" class="fg-cc%d">%s<span class="fg-cn">%s</span>%s</th>' % (k, im, nm, ('<i>%s</i>' % esc(d["s"])) if d["s"] else "")
        def cell(d, key, k):
            return '<td class="fg-cc%d" data-k="%s">%s</td>' % (k, key, esc(d[key]) if d[key] else '<span class="sp-unk">Not in our data</span>')
        rows = "".join('<tr><th scope="row">%s</th>%s%s</tr>' % (lab, cell(me, key, 0), cell(cols[0], key, 1)) for key, lab in CMP_ROWS
                       if me[key] or any(d[key] for d in cols))  # (a row none of them has a source for is left out)
        pick = ""
        if len(cols) > 1:
            pick = ('<label class="fg-cpick">Choose a snake <select>%s</select></label><script type="application/json" class="fg-cmp-data">%s</script>') % (
                "".join('<option value="%d">%s</option>' % (i, esc(d["n"])) for i, d in enumerate(cols)),
                json.dumps(cols, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))
        return ('<div class="fg-cmp" id="compare"><h3>Compare with&hellip;</h3>%s<div class="fg-ctw"><table class="fg-ct"><thead><tr><td></td>%s%s</tr></thead><tbody>%s</tbody></table></div>'
                '<p class="sp-note">Venom and range from SnakeList&rsquo;s checklist; the other rows only from sourced species accounts. &ldquo;Not in our data&rdquo; means SnakeList has no checked source yet.</p></div>') % (
            pick, head(me, 0), head(cols[0], 1), rows)
    def rel_cards(L, clip=True):
        out = []
        for i, x in enumerate(L):
            t = tile_of(x)
            im = ('<img src="%s" alt="Photo of %s" width="270" height="180" loading="lazy" decoding="async">' % (esc(t), esc(x["name"]))) if t else '<span class="fg-rnoph" aria-hidden="true"></span>'
            out.append('<li%s><a class="fg-rc" href="%s">%s<span class="fg-rt"><span class="fg-rn">%s</span>%s%s</span></a></li>' % (
                xcls(i, len(L)) if clip else "", page_name(x), im, esc(x["name"]), (' <i>%s</i>' % esc(x["sci"])) if not x["is_sci"] else "", ext_lab(x)))
        return "".join(out)
    def intro_status(c):
        """its introduced populations: [{area, place, status, origin, establishment, invasive, evidence, when, text, src, note,
        more_sources}], from data/introduced-status.json - invasive "yes" only where a cited source documents harm there"""
        st = ISTAT.get(c["id"])
        if st: return st
        src = c["introduced"] or c["invasive"]
        return [{"area": a.strip(), "status": "introduced", "invasive": "unknown", "establishment": "unknown", "text": "", "src": None}
                for a in (src.split(",") if src else c["intro"])]
    def iw(x):  # v7.03: "invasive" or "introduced" - never the first just because people brought it
        return "invasive" if x.get("invasive", "yes" if x.get("status") == "invasive" else "unknown") == "yes" else "introduced"
    for c in cards:
        nm, sci = c["name"], c["sci"]
        info = INFO.get(c["id"])
        label = nm if c["is_sci"] else "%s (%s)" % (nm, sci)
        where = plist(c["countries"], 5) if c["countries"] else ""
        venom = venom_label(c).lower()  # "venomous", "mildly venomous" or "non-venomous": the same words as its tags
        if c["fossil"]:
            fa = c["died"]
            lead = "%s is a prehistoric snake%s, known only from fossils.%s" % (label, " of the family %s" % c["family"] if c["family"] else "",
                (" It died out in the %s, %s." % fa) if fa else "")
        elif c["extinct"]:  # died out: everything about it in the past tense
            lead = "%s was %s %s %s%s%s." % (label, an(venom), venom, kind(c), " of the family %s" % c["family"] if c["family"] else "",
                                            (" that lived in " + where) if where else "")
        else:
            lead = "%s is %s %s %s%s%s." % (label, an(venom), venom, kind(c), " of the family %s" % c["family"] if c["family"] else "",
                                           (", found in " + where) if where else "")
        gone = bool(c["extinct"] or c["fossil"])
        extra = []
        if c["extinct"]: extra.append(c["extinct"].replace(" - ", ": ", 1) + ".")
        if c["eater"]: extra.append("It was known to eat other snakes." if gone else "It is known to eat other snakes.")
        IST = intro_status(c) if (c["introduced"] or c["invasive"] or c["intro"]) else []
        for x in IST:
            if iw(x) == "invasive":
                extra.append(("It is invasive in %s" + ((", brought there " + x["when"]) if x.get("when") else "") + ".") % x["area"])
            else:
                extra.append(("It was introduced by people to %s" + ((" " + x["when"]) if x.get("when") else "") + ", but is not classed as invasive there.") % x["area"])
        rt = rarity_txt(c)
        about = lead + " " + " ".join(extra)
        # the title names the snake both ways and the 3D viewer, kept short enough for search results
        # v6.20 (SEO hygiene): a common name that ends in its own epithet in brackets ("Middle American Burrowing Snake
        # (visoninum)") doesn't repeat it before the scientific name, and a long name falls back to shorter forms instead of
        # a title over 70 characters (1,743 were)
        nm_t = nm
        mq = re.search(r" \(([a-z-]+)\)$", nm)
        label_t = nm if (c["is_sci"] or (mq and mq.group(1) in sci.split(" "))) else label  # (the full name stays: it is the page's h1)
        # seo-species-p24: every title names the full binomial. "Cerrado Lancehead (pauloensis)" (a common name SnakeList
        # tells apart by its epithet) becomes "Cerrado Lancehead (Bothrops pauloensis)" - the same name, with the genus the
        # epithet belongs to; nothing translated or made up. Long titles drop the "Photos, Range & Facts" words, never the name.
        # (also when the bracket keeps an older gender ending: "Boulenger's Keelback (asperrimus)" -> "(Fowlea asperrima)")
        if not c["is_sci"] and mq and mq.group(1)[:4] == sci.split(" ")[-1][:4]: label_t = nm[:mq.start()] + " (" + sci + ")"
        nm_t = label_t
        # data-seo: "Common (Scientific) \u2013 Photos, Range & Facts | SnakeList", naming only what the page really has (no
        # "Photos" without a photo, no "Range" without a recorded country; a fossil is a fossil snake)
        _ph, _rg = bool(img_of(c)), bool(c["countries"])
        whats = ["Fossil Snake Facts", "Fossil Snake"] if c["fossil"] else (
            (["Photos, Range & Facts"] if _ph and _rg else []) + (["Photos & Facts"] if _ph else []) + (["Range & Facts"] if _rg else []) + ["Facts"])
        for title in [label_t + " \u2013 " + w + " | SnakeList" for w in whats]:
            if len(title) <= 70: break
        else: title = label_t + " | SnakeList"  # seo-species-p24: a long name keeps both names and "SnakeList" (it may run past 70)
        ov = (info or {}).get("sections", {}).get("overview") or []
        desc = (plain(ov[0]["text"]) if ov else (lead + (" " + extra[0] if extra else "")))
        desc = desc if len(desc) <= 300 else desc[:297].rsplit(" ", 1)[0] + "..."
        # the meta description: the 3D viewer first (so it survives truncation), then what the page says
        cut = desc.startswith(label + " ")
        has = (["photos"] if img_of(c) else []) + (["facts", "where its fossils were found"] if c["fossil"] else (["a range map"] if c["countries"] else []) + ["facts"])
        # seo-p19: what the page says about this snake comes first (a search result shows only the first ~150 characters, and
        # every description used to spend them on the same "Explore ... in 3D, with photos..." opening), naming it both ways;
        # what the page offers follows. Every description stays unique: it names the scientific name.
        _has = has + (["an interactive 3D model"] if MODELS.get(c["id"]) and not c["fossil"] else [])
        _what = ", ".join(_has[:-1]) + " and " + _has[-1] if len(_has) > 1 else _has[0]
        _the = "" if c["is_sci"] or re.search(r"\w's? ", nm) else "The "  # "Werner's Green Tree Snake", not "The Werner's..."
        if cut: _body = _the + desc
        elif not c["is_sci"] and desc.startswith("The " + nm + " "): _body = _the + label + desc[len("The " + nm):]
        elif not c["is_sci"] and desc.startswith(nm + " "): _body = _the + label + desc[len(nm):]
        else: _body = label + ": " + desc
        _tail = " With " + _what + "."
        mdesc = _body if len(_body) + len(_tail) > 300 else _body + _tail
        mdesc = mdesc if len(mdesc) <= 300 else mdesc[:297].rsplit(" ", 1)[0] + "..."
        url = SITE + "species/" + page_name(c)
        # link previews: SnakeList's own copy of the photo on snakelist.com where it has one
        p0 = c["photo"]
        own = ("species-photos/t/%d-%d.webp" % (p0[0], p0[1])) if p0 and len(p0) >= 5 and "Illustration" not in p0[2] else None
        own = SITE + own if own and os.path.exists(own) else None
        img = own or img_of(c, "large") or (SITE + "snakelist-logo.png")
        img_alt = ("Photo of " + label) if (own or img_of(c)) else "SnakeList logo"
        R = Refs(info, by_id, page_name)
        # v7.07 ranges: the sources of the added countries, numbered now (the reference list is written before the map note)
        rg_cite = range_add_cite(R, c["id"]) if c["cadd"] and not (c["extinct"] or c["fossil"]) else ""
        # where it lives, country by country, with its states/provinces
        provs = {}
        for pkey in c["provinces"]:
            cc, _, pn = pkey.partition(":"); provs.setdefault(cc.lower(), []).append(pn)
        if c["states"]: provs.setdefault("us", []).extend(c["states"])
        # a province it was only brought to (the Balearics for the Viperine Snake) is not native range
        for x in invasive.get(c["id"]) or []:
            if x.get("code") and x.get("areas") and x["code"] in provs:
                provs[x["code"]] = [n for n in provs[x["code"]] if n not in x["areas"]]
                if not provs[x["code"]]: del provs[x["code"]]
        def place(n):  # a country name, linking to the app's map on that country
            return '<a href="../?map=%s">%s</a>' % (esc(quote(n)), esc(n)) if n in iso else esc(n)
        rows = []
        # v7.07 ranges: the countries with records first, then those added from its published native range (marked)
        _unc = country_corr_unc(c["id"])  # taxo-p21: kept on the list, but the record is not confirmed (listed last)
        _corder = [n for n in c["countries"] if n not in c["cadd"] and n not in _unc] + [n for n in c["countries"] if n in c["cadd"] and n not in _unc] + [n for n in c["countries"] if n in _unc]
        for i, n in enumerate(_corder):  # countries only - the states are on the map
            rows.append("<li%s><b>%s</b>%s%s%s</li>" % (xcls(i, len(c["countries"])), place(n), ' <small class="sp-terr">territory</small>' if n in NONSOV else "",
                                                     ' <small class="sp-terr sp-pubr">published range</small>' if n in c["cadd"] else "",
                                                     ' <small class="sp-terr sp-unc">not confirmed</small>' if n in _unc else ""))
        codes = [iso[n] for n in c["countries"] if n in iso and n not in _unc]
        ucodes = [iso[n] for n in c["countries"] if n in iso and n in _unc]  # taxo-p21: a paler shade on the map
        # introduced / invasive places: their own colour on the map (unless also native there)
        inv = invasive.get(c["id"]) or [{"name": a, "code": "", "note": ""} for a in c["intro"]]
        icodes, dots, ishapes, iboxes = [], [], [], []
        for x in inv:
            cc = x["code"] or iso.get(x["name"], "")
            # the same word as the summary and key facts: "Invasive" only where a cited source says so
            lab = "Invasive" if x.get("inv") == "yes" or any(iw(y) == "invasive" and (y.get("place") or y["area"]) == (x.get("note") or x["name"]) for y in IST) else "Introduced"
            rows.append("<li><b>" + lab + ":</b> %s%s</li>" % (esc(x["note"]) + " (" + place(x["name"]) + ")" if x.get("note") else place(x["name"]),
                        "" if x.get("note") or not x["name"] in NONSOV else ' <small class="sp-terr">territory</small>'))
            rg = region(cc, x.get("states") or []) if cc and x.get("states") else None
            if rg:  # only the states/provinces it was brought to, not the whole country
                ishapes.append(rg[0]); iboxes.append((0,) + rg[1])
            elif cc in paths:
                if cc not in codes and cc not in icodes: icodes.append(cc)
            else:  # too small for a shape (Christmas Island): a dot where it is
                ll = intro_ll.get(x["name"]) or next((v for k, v in intro_ll.items() if k.startswith(x["name"])), None)
                if ll: dots.append((ll[0], ll[1], "in", 0))
        # tiny countries (Gibraltar, Monaco...) get a dot too, or they'd be invisible zoomed out
        for cc, cls in [(cc, "on") for cc in codes] + [(cc, "in") for cc in icodes]:
            b = boxes.get(cc)
            if b and max(b[2] - b[1], b[4] - b[3]) < 1.2: dots.append(((b[1] + b[2]) / 2, (b[3] + b[4]) / 2, cls, max(b[2] - b[1], b[4] - b[3]) * 4))
        bx = [boxes[cc] for cc in codes + icodes + ucodes if cc in boxes] + iboxes + [(0, d[0], d[0], d[1], d[1]) for d in dots]
        view = view_of(bx)
        # "See states": its native states/provinces/islands, drawn from species/prov/<cc>.json when
        # the button is pressed (green; orange where the country is only an invasive one for it),
        # and listed by country under the map
        st_data, st_rows, st_boxes, st_whole = [], [], [], set()
        st_ccs = [iso[n] for n in c["countries"] if n in iso and provs.get(iso[n])] + [cc for cc in provs if cc not in codes]
        for cc in dict.fromkeys(st_ccs):
            names = list(dict.fromkeys(provs[cc])); shapes = region.provinces(cc)
            want = set(names); hit = [nm for nm, e in shapes.items() if nm in want or e["also"] & want]
            cls = "in" if cc in icodes and cc not in codes else "on"
            if hit:
                hit = sorted(hit)
                st_data.append([cc, cls, hit, [prov_count(cc, {nm} | shapes[nm]["also"]) for nm in hit]] + ([[region.us_names.get(nm, nm) for nm in hit]] if cc == "us" else [])); prov_used.add(cc); st_whole.add(cc)
                st_boxes += [(0,) + shapes[nm]["box"] for nm in hit]
            cname = next((n for n in c["countries"] if iso.get(n) == cc), None) or code_name.get(cc, cc.upper())
            st_rows.append(st_row(cc, cname, names, " (islands)" if cc == "id" else (" (invasive)" if any(y.get("inv") == "yes" for y in inv if (y["code"] or iso.get(y["name"], "")) == cc) else " (introduced)") if cls == "in" else ""))
        # invasive provinces/islands outside the US (the Canary Islands, the Balearics): orange, only
        # with "See precise area" on - the whole country stays orange otherwise
        for x in inv:
            cc = x["code"] or iso.get(x["name"], "")
            if not (cc and x.get("areas")) or cc == "us": continue
            shapes = region.provinces(cc); want = set(x["areas"])
            hit = sorted(nm for nm, e in shapes.items() if nm in want or e["also"] & want)
            if not hit: continue
            st_data.append([cc, "in", hit, [prov_count(cc, {nm} | shapes[nm]["also"]) for nm in hit]]); prov_used.add(cc); st_whole.add(cc)
            st_boxes += [(0,) + shapes[nm]["box"] for nm in hit]
            st_rows.append(st_row(cc, x["name"], x["areas"], " (invasive)" if x.get("inv") == "yes" else " (introduced)"))
        for x in inv:  # the states it was brought to (already drawn in orange, see ishapes)
            cc = x["code"] or iso.get(x["name"], "")
            if x.get("states") and cc not in provs:
                st_rows.append("<li><b>%s (%s):</b> %s</li>" % (esc(x["name"]), "invasive" if x.get("inv") == "yes" else "introduced", esc(", ".join(region.us_names.get(n, n) if cc == "us" else n for n in x["states"]))))
        ns = []
        for cc in codes:
            if cc in st_whole or cc in provs or cc not in boxes: continue
            P = region.provinces(cc)
            if not P: continue
            B = [e["box"] for e in P.values()]  # every state's own box, so islands far off count too
            w, e_, s_, n_ = min(x[0] for x in B), max(x[1] for x in B), min(x[2] for x in B), max(x[3] for x in B)
            if e_ - w > 180: w, e_, s_, n_ = boxes[cc][1:]  # across the date line: the main piece only
            ns.append([cc, round(w, 2), round(e_, 2), round(s_, 2), round(n_, 2), next((n for n in c["countries"] if iso.get(n) == cc), cc.upper())]); prov_used.add(cc)
        cities = []
        for cc, names in provs.items():
            want = set(names)
            for ct in CITIES.get(cc, []):
                if ct[2] in want: cities.append(ct)
        cities.sort(key=lambda t: t[0])
        sview = view
        if st_data:
            sview = view_of([boxes[cc] for cc in codes + icodes if cc in boxes and cc not in st_whole] + st_boxes + iboxes + [(0, d[0], d[0], d[1], d[1]) for d in dots]) or view
        # what the app's filter chips say about it, each a link to that filter
        tags = []
        # each label says what it measures: how well known it is (SnakeList's Popular / Uncommon),
        # how often it's recorded on iNaturalist (Common / Rare) - two different things - and where
        # it's exotic (SnakeList's "Exotic" means not native to North America)
        tags.append(("Well known", "f=chip-popular") if c["popular"] else ("Less well known", "f=chip-uncommon"))  # (v7.06 ux-fixes #14)
        if "North America" not in c["continents"] and c["continents"]: tags.append(("Not from North America", "f=chip-exotic"))
        if rt.startswith("Common"): tags.append(("Often recorded on iNaturalist", "f=chip-common"))
        if rt.startswith("Rare"): tags.append(("Rarely recorded on iNaturalist", "f=chip-rare"))
        hm = harm(c)
        tags.append((venom_label(c), "f=chip-venom" if c["venom"] else "f=chip-nonvenom"))
        _k = dg_cat(c)  # v7.06 pages2: the Danger to humans category (data/danger.json), as the app's chip
        if _k in DG_CHIP: tags.append((DG_LABEL[_k], "f=" + DG_CHIP[_k]))
        cons = constriction(c)  # documented for its family or genus, same list as the app (#constrictor-data)
        if cons == "yes": tags.append(("Constrictor", "f=chip-constrictor"))
        elif cons == "no": tags.append(("Non-constrictor", "f=chip-nonconstrictor"))
        inv_areas = [x["area"] for x in IST if iw(x) == "invasive"]
        if c["invasive"] and inv_areas:  # v7.03: the app's Invasive filter holds only the places a source calls invasive
            tags.append(("Invasive in " + plist(inv_areas, 2), "f=chip-invasive"))
        if c["eater"]: tags.append(("Snake eater", "f=chip-snakeeater"))
        if c["extinct"] or c["fossil"]: tags.append(("Fossil" if c["fossil"] else c["extinct"].split(" - ")[0].split(" since")[0], "f=chip-extinct"))
        if c["type"] and c["type"] != "Other": tags.append((c["type"], "type=" + quote(c["type"])))
        if c["family"]: tags.append((c["family"], "fam=" + quote(c["family"])))
        if c["fossil"]:  # nothing about living snakes (venom, danger, iNaturalist, where it is exotic) applies to a fossil
            tags = [t for t in tags if t[1] in ("f=chip-extinct",) or t[1].startswith(("type=", "fam="))]
        # related: its own genus first (its closest relatives), then - when the genus is small - a
        # few more of its family, each group labelled with how it's related
        def relkey(x): return (bool(x["fossil"] or x["extinct"]), not x["popular"], x["name"].lower())
        rel_g = sorted([x for x in by_genus.get(c["genus"], []) if x is not c], key=relkey)
        rel_f = sorted([x for x in by_family.get(c["family"], []) if x is not c and x["genus"] != c["genus"]], key=relkey)[:max(0, 8 - len(rel_g))] if c["family"] else []
        S = (info or {}).get("sections", {})
        F = (info or {}).get("facts", {})
        # data-seo: countries its sourced published distribution names where SnakeList has no records of it (its map and its
        # "recorded in N countries" come from observation records) - named, so a missing country never reads as outside its range
        pub_missing = [] if gone else [x for x in published_countries(published_native_texts(S.get("distribution")), ISO_NAMES) if x not in c["countries"] and x not in country_corr_off(c["id"])]  # p20: not a country the check removed
        if pub_missing: HAB_STATS["published_range_wider"] += 1
        FI = FOSSIL.get(c["id"], {}) if c["fossil"] else {}
        PB = FPB.get(c["id"]) if c["fossil"] else None
        if PB: R.add("pbdb", PB["src"])
        G = GENUS_INFO.get(c["genus"]) if c["genus"] else None
        if G: R.add("genus", {"title": "Meaning of the name %s" % c["genus"], **G["source"]})
        for x in IST:
            if x.get("src"): R.add("intro-%s" % slugify(x["area"]), x["src"])
            for j, ms in enumerate(x.get("more_sources") or []): R.add("intro-%s-%d" % (slugify(x["area"]), j), ms)
        if ov:
            intro_html = R.para(ov[0], "sp-intro") + "".join(R.para(x, "sp-intro2") for x in ov[1:])
        else:
            intro_html = '<p class="sp-intro">%s</p>' % esc(" ".join([lead] + extra)).replace("(%s)" % esc(sci), "(<i>%s</i>)" % esc(sci), 1)
        if info and info.get("status") == "limited":
            intro_html += ('<p class="sp-limited"><b>Little is known about this species.</b> Only a few published studies describe it, so this page gives just '
                           'what they record; anything they don&rsquo;t cover is marked &ldquo;SnakeList doesn&rsquo;t have a verified source for this yet&rdquo;.</p>')
        if not info and not c["fossil"]: intro_html += '<div id="sp-wiki"></div>'
        intro_html += new_species_html(c["id"], esc)

        # ---- key facts: the same six labels on every living species' page (fossils get their own) ----
        # v6.20: "Not known" read as if science doesn't know; what it means is that SnakeList has no checked source yet
        UNK = '<span class="sp-unk">%s</span>' % NO_SRC
        def fact(k):
            f = F.get(k)
            return (R.rich(f["text"]) + R.cite(f.get("src"))) if f and f.get("text") else None
        am = build_regions.authority(INFO, c)
        kf = []
        if c["fossil"]:
            fa = c["died"]
            kf.append(("Status", "Extinct &ndash; known only from fossils" + (" (validity or classification disputed)" if (FCAT.get(c["id"]) or {}).get("disputed") else "")))
            kf.append(("Geological age", esc("%s, %s" % (fa[0][0].upper() + fa[0][1:], fa[1])) if fa else UNK))
            kf.append(("Fossils found in", '<a href="#range">%s</a>' % esc(plist(c["countries"], 3)) if c["countries"] else UNK))
            kf.append(("Estimated length", fact("length") or UNK))
            kf.append(("Diet", fact("diet") or UNK))
            kf.append(("Known fossil material", fact("material") or UNK))
            kf.append(("First described", esc(("%s et al., %d" % (re.split(r",|&| and ", am[1])[0].strip(), am[2])) if am[1].count(",") >= 2 else "%s, %d" % (am[1], am[2])) if am else UNK))
            miss = [k for k, v in kf if v == UNK]
            if len(miss) >= 2:  # the same one line as a living species' page, instead of the same sentence three times
                kf = [x for x in kf if x[1] != UNK]
                nm_m = [m.lower() if i else m for i, m in enumerate(miss)]
                kf.append((", ".join(nm_m[:-1]) + " and " + nm_m[-1], '<span class="sp-unk">%s</span>' % NO_SRC.replace("for this yet", "for these yet")))
        else:
            if F.get("venom"): vt = fact("venom")
            else: vt = venom_text(c, hm)
            if gone and not F.get("venom"): vt = "Venomous" if c["venom"] else "Not venomous"  # an extinct snake bites nobody now
            kf.append(("Venom and safety", vt))
            _dgk = danger_kf(c["id"])  # v7.06 danger helper: the category, linked to #danger
            if _dgk: kf.append(_dgk)
            sz = size_class(c, info)
            # v6.20 (content audit): one length statement in the key facts, labelled with what it measures (typical adults,
            # an average or a maximum - length_label). The old extra "Size: Large-sized (adults about 2.1 m)" row was a
            # midpoint SnakeList worked out itself, and read as a third, different length; it is gone. Without a sourced
            # length, a rough size class is shown only as an estimate, with what it is based on and no made-up number.
            if F.get("length"):
                kf.append((length_label(F["length"]["text"]), fact("length")))
            else:
                kf.append(("Adult length", UNK))
                if sz:
                    kf.append(("Rough size class", '%s <small>(%s &ndash; not a measurement of this species)</small>' % (
                        {"Small": "Probably small", "Medium": "Probably medium-sized", "Large": "Probably large"}[sz[0]],
                        "SnakeList&rsquo;s estimate for its genus" if sz[2] == "genus" else "SnakeList&rsquo;s estimate from its 3D model profile")))
            if c["extinct"]:
                kf.append(("Status", esc(c["extinct"].split(" - ")[0])))
            if c["countries"]:
                dist = '<a href="#range">%s</a>' % (("Formerly recorded in " if gone else "Native to " if c["cadd"] else "Recorded in ") + places_txt(c["countries"]))
                if c["continents"]: dist += " <small>&middot; %s</small>" % esc(", ".join(c["continents"]))
            else:
                dist = UNK
            if pub_missing:
                dist += '<small class="sp-kintro">Its published range also includes %s, where SnakeList has no records of it yet</small>' % esc(plist([the_country(x) for x in pub_missing], 4))
            if IST:
                dist += "<small class=\"sp-kintro\">%s</small>" % "; ".join(
                    esc("%s in %s" % (iw(x).capitalize(), x["area"])) for x in IST)
            kf.append(("Distribution", dist))
            kf.append(("Diet", fact("diet") or UNK))
            # v7.06: the mode (Lays eggs / Gives birth to live young) from data/sci-status.json, linked to its checklist filter
            _rf = sci_page.repro_fact(c, R, (F.get("reproduction") or {}).get("text"), (F.get("reproduction") or {}).get("src"))
            kf.append(("Reproduction", _rf or fact("reproduction") or UNK))
            _pf = sci_page.poison_fact(c, R)  # v7.06: only when the data says either way
            if _pf: kf.append(("Poison", _pf))
            # several facts without a source: one line that names them, instead of the same sentence three times
            miss = [k for k, v in kf if v == UNK]
            if len(miss) >= 2:
                kf = [x for x in kf if x[1] != UNK]
                nm_m = [m.lower() if i else m for i, m in enumerate(miss)]
                kf.append((", ".join(nm_m[:-1]) + " and " + nm_m[-1], '<span class="sp-unk">%s</span>' % NO_SRC.replace("for this yet", "for these yet")))
            HAB_STATS["living_pages"] += 1
            for _k in ("length", "diet", "reproduction"):
                if not F.get(_k): HAB_STATS["no_verified_" + _k] += 1
            if F.get("length"): HAB_STATS["length_label: " + length_label(F["length"]["text"])] += 1
            elif sz: HAB_STATS["size_class_estimate_" + (sz[2] or "model")] += 1
            HAB_STATS["venom: " + re.sub(r"&ndash;.*", "", vt).strip()] += 1
            HAB_STATS["with_account" if info else "without_account"] += 1
        # field guide: activity, habitat and conservation in the quick facts too - each only from the sourced account
        IU = iucn_of(info, c["id"])
        if IU and IU.get("inat"):  # iucn-p26: the iNaturalist record it came from, in the page's numbered sources
            R.add("iucn-inat", {"title": "%s: conservation status (IUCN Red List)" % c["sci"], "publisher": "iNaturalist",
                                "url": "https://www.inaturalist.org/taxa/%d" % IU["inat"]["inat_taxon"]})
        if not c["fossil"]:
            if F.get("activity"): kf.append(("Activity", fact("activity")))
            if S.get("habitat"):
                kf.append(("Habitat", '%s <a class="fg-more" href="#ecology">More</a>' % esc(short(S["habitat"][0]["text"]))))
            if not c["extinct"]:
                kf.append(("Conservation", ('<span class="sp-cat cat-%s">%s</span> %s%s' % (esc(IU["code"]), esc(IU["code"]), esc(IU["text"]), R.cite(IU.get("src")))) if IU else
                           '<a class="sp-unk" href="#conservation">Not evaluated in our data</a>'))
        def kf_key(lab, val):
            l = lab.lower()
            if "for these yet" in val: return "unk"
            if "venom" in l or l == "poison": return "venom"
            if "length" in l or "size" in l: return "size"
            if l in ("distribution", "fossils found in"): return "range"
            if l.startswith(("diet", "reproduction", "activity", "habitat", "conservation", "status", "geological", "first described")) and "," not in l and " and " not in l:
                return l.split()[0]
            return "unk"
        # ---- p18 species (18 Dec): "Quick facts" - the family first, one tile per fact in a fixed reading order, every tile the
        # same size; a fact with no checked source gets no tile (they are named once, in a quiet line under the tiles) ----
        _kf0 = kf_key
        def kf_key(lab, val):
            l = lab.lower()
            if l == "family": return "family"
            if l.startswith("danger"): return "danger"
            return _kf0(lab, val)
        if not c["fossil"] and c["family"]:
            _fi = FAMILY_INFO.get(c["family"], {})
            kf.insert(0, ("Family", '<a href="family/%s">%s</a>%s' % (slugify(c["family"]), esc(c["family"]),
                          (' <small>%s</small>' % esc(_fi["common"])) if _fi.get("common") else "")))
        QF_ORDER = ["family", "size", "venom", "danger", "range", "habitat", "activity", "diet", "reproduction", "conservation",
                    "status", "geological", "first"]
        qf_nd = []
        for _l, _v in kf:
            if _v == UNK: qf_nd.append(_l)
            elif "for these yet" in _v: qf_nd += [x.strip() for x in re.split(r",| and ", _l) if x.strip()]
        kf = [f for f in kf if f[1] != UNK and "for these yet" not in f[1]]
        kf.sort(key=lambda f: QF_ORDER.index(kf_key(*f)) if kf_key(*f) in QF_ORDER else len(QF_ORDER))
        keyfacts = "".join('<div data-k="%s"><dt>%s</dt><dd>%s</dd></div>' % (kf_key(f[0], f[1]), esc(f[0]), f[1]) for f in kf)
        qf_note = ('<p class="p18-qf-nd">Not yet documented here: %s. SnakeList has no checked source for %s yet.</p>' % (
            esc(", ".join(x[0].upper() + x[1:] if i == 0 else x.lower() for i, x in enumerate(qf_nd))), "it" if len(qf_nd) == 1 else "them")) if qf_nd else ""

        # ---- photo, with a readable credit linking to the original record ----
        photo = img_of(c); p = c["photo"]
        if c["fossil"]:  # no photo can exist, and its colours are unknown: no painted life reconstruction
            # (design preview: the new wording says what its 3D model is, since the page offers Explore in 3D)
            # D19-CAT-EXTINCT: the same "No verified image available" placeholder as its card (species-photos/t/121-5.webp)
            ph = ('<figure class="sp-photo sp-nophoto sp-fossilfig"><div><b>No verified image available</b><span><span class="ds-o">Known only from fossils. No licensed fossil photograph or scientific reconstruction has been checked yet, '
                  'and its colours are unknown, so SnakeList does not invent a picture.</span><span class="ds-n">Known only from fossils. No licensed fossil photograph or '
                  'scientific reconstruction has been checked yet, and its colours are unknown, so SnakeList does not invent a picture.</span></span></div></figure>')
        elif photo:
            who, _, lic = p[2].rpartition(", ")
            if not who: who, lic = p[2], ""
            lk = src_link(p, "original photo")
            # field-guide hero: iNaturalist's large size where there is one (a wide crop on big screens, centred on the head -
            # data/photo-head.json), SnakeList's own 540 px copy otherwise (shown beside the title, not stretched)
            big = img_of(c, "large")
            wide = big != photo
            hy = HEADY.get("%d-%d" % (p[0], p[1]))
            hero_cls = "fg-wide" if wide else "fg-split"
            ph = ('<figure class="sp-photo fg-ph"><img src="%s"%s data-fb="../species-photos/t/%d-%d.webp" alt="%s" width="%d" height="%d" fetchpriority="high" decoding="async"%s>'
                  '<figcaption>%s</figcaption></figure>') % (
                esc(photo), (' srcset="%s 500w, %s 1024w" sizes="(min-width:1140px) 1088px, 100vw"' % (esc(photo), esc(big))) if wide else "",
                p[0], p[1], esc("Photo of %s" % ((nm + " (" + sci + ")") if not c["is_sci"] else sci)),
                1024 if wide else 540, 683 if wide else 360,
                (' style="object-position:50%% %d%%"' % round(min(max(hy, 0.12), 0.88) * 100)) if hy is not None else "",
                photo_credit(p))
            if not wide:  # p18 species: SnakeList's own 540 px copy is not blown up to fill the hero - it is shown whole, over a soft blurred copy of itself
                ph = ph.replace("<figcaption>", '<span class="p18-bg" aria-hidden="true" style="background-image:url(../species-photos/t/%d-%d.webp)"></span><figcaption>' % (p[0], p[1]), 1)
                ph = ph.replace('<figure class="sp-photo fg-ph">', '<figure class="sp-photo fg-ph p18-lo">', 1)
        elif p:
            hero_cls = "fg-split"
            ph = '<figure class="sp-photo"><div class="sp-sprite" role="img" aria-label="%s" style="%s"></div><figcaption>%s</figcaption></figure>' % (esc("Illustration of " + label), sprite(c), esc(p[2]))
        else:
            hero_cls = "fg-none"
            ph = ('<figure class="sp-photo sp-nophoto fg-noph"><div><svg viewBox="0 0 120 40" width="120" height="40" aria-hidden="true"><path d="M4 28c14 0 14-16 28-16s14 16 28 16 14-16 28-16 14 10 24 10" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><circle cx="113" cy="20" r="1.6" fill="currentColor"/></svg>'
                  '<b>No openly licensed photo yet</b><span>SnakeList only shows photos it can credit to the photographer under an open licence (on iNaturalist: CC0 or CC BY).</span>'
                  # v6.79 (Eduardo, 8 Dec): a button to send a photo to the creator (the page's Report form, filled in for this snake)
                  '<button type="button" class="fg-sendph" data-name="%s">Have a photo? Send it to SnakeList</button></div></figure>') % esc(label)
        if c["fossil"]: hero_cls = "fg-fossil"
        # ---- gallery-p24 (24 Dec 2026, Eduardo: "Snakelist should let you see more than one photo."): the species' other real
        # photos (species-photos/gallery.json, tools/gallery_photos.py: iNaturalist, research grade, CC0 / CC BY, annotated Alive,
        # matched by taxon id). The page carries them as data (#g24-data) and an empty thumbnail row whose height is kept, and
        # tools/gallery_p24_page.js (in sp.js) turns the hero photo into a gallery. A species with no built-in photo but verified
        # gallery photos now leads with the first of them instead of "No openly licensed photo yet".
        gx = G24.get(c["id"]) if not c["fossil"] and not c["extinct"] else None
        g_lead, gstrip, g_io, g_credit = 0, "", None, ""
        if gx and not photo and not p:
            r0 = gx[0]
            _h = ("https://%s/photos/" % r0[9]) if len(r0) > 9 else "https://inaturalist-open-data.s3.amazonaws.com/photos/"
            _u = lambda sz: "%s%d/%s.%s" % (_h, r0[0], sz, r0[1])
            _lic = ('<a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>' if r0[5] else
                    '<a href="https://creativecommons.org/publicdomain/zero/1.0/" rel="license noopener">CC0 1.0</a>')
            hero_cls, g_lead = "fg-wide", 1
            # photos-p24: the page's photo credit line (Sources) names this photo too, instead of "No openly licensed photo yet."
            g_credit = 'Photo: %s &middot; <a href="https://www.inaturalist.org/photos/%d" rel="noopener">iNaturalist</a> &middot; %s &middot; cropped and resized. <a href="photo-credits.html#%s">All photo credits</a>.' % (
                esc(r0[4] or "iNaturalist user"), r0[0], _lic, esc(c["id"]))
            ph = ('<figure class="sp-photo fg-ph g24-lead"><img src="%s" srcset="%s 500w, %s 1024w" sizes="(min-width:1140px) 1088px, 100vw" alt="%s" width="%d" height="%d" fetchpriority="high" decoding="async">'
                  '<figcaption>Photo: %s &middot; <a href="https://www.inaturalist.org/photos/%d" rel="noopener">iNaturalist</a> &middot; %s &middot; Cropped</figcaption></figure>') % (
                esc(_u("medium")), esc(_u("medium")), esc(_u("large")), esc("Photo of %s" % ((nm + " (" + sci + ")") if not c["is_sci"] else sci)),
                r0[2], r0[3], esc(r0[4] or "iNaturalist user"), r0[0], _lic)
            # seo-species-p24: that photo is the page's picture for link previews and structured data too (it was the logo)
            img, img_alt = _u("large"), "Photo of %s" % ((nm + " (" + sci + ")") if not c["is_sci"] else sci)
            g_io = {"@type": "ImageObject", "url": _u("medium"), "contentUrl": _u("medium"), "caption": img_alt, "creditText": r0[4] or "iNaturalist user",
                    "creator": {"@type": "Person", "name": r0[4] or "iNaturalist user"},
                    "license": "https://creativecommons.org/licenses/by/4.0/" if r0[5] else "https://creativecommons.org/publicdomain/zero/1.0/",
                    "acquireLicensePage": "https://www.inaturalist.org/photos/%d" % r0[0]}
            if r0[5]: g_io["copyrightNotice"] = r0[4] or "iNaturalist user"
        if gx and (photo or g_lead) and len(gx) + (0 if g_lead else 1) >= 2:
            gstrip = ('<script type="application/json" id="g24-data">%s</script><div class="g24-strip" aria-hidden="true"></div>' %
                      json.dumps({"name": nm if not c["is_sci"] else sci, "sci": sci, "lead": g_lead, "x": gx}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))

        # ---- the sections, in reading order ----
        def paras(key, h3=None):
            ps = S.get(key) or []
            if not ps: return ""
            return ('<h3>%s</h3>' % h3 if h3 else "") + "".join(R.para(x) for x in ps)
        secs = []
        if c["fossil"]:
            # what the fossils are, where and when - and how sure anyone can be
            fos = paras("fossils", "What has been found") + paras("geology", "Geological age and setting")
            if not S.get("geology") and c["died"]:
                af = (PB or {}).get("age_from") if PB and PB.get("age") == list(FOSSIL_AGE_RAW.get(c["id"], [])) else None
                if af:  # the age came from the Paleobiology Database: say what it is based on
                    rng = ("%s million years ago" % af["max"]) if af["max"] == af["min"] else ("%s to %s million years ago" % (af["max"], af["min"]))
                    fos += ('<h3>Geological age</h3><p>Its youngest well-dated fossils come from rocks of the %s, %s (%s), so it lived until at least '
                            'then. Fossils can only show when a snake was alive &ndash; not exactly when the last one died.%s</p>') % (
                        esc(c["died"][0]), esc(rng), esc(af["interval"]), R.cite(["pbdb"]))
                else:
                    fos += '<h3>Geological age</h3><p>It lived in the %s, %s%s.</p>' % (esc(c["died"][0]), esc(c["died"][1]),
                            (" (dated from the rocks its fossils were found in)") if FI else "")
            if not S.get("fossils") and FI.get("discovered"):
                fos += '<h3>Where it was found</h3><p>%s.</p>' % esc(FI["discovered"])
            elif not S.get("fossils") and PB and PB.get("sites"):
                fos += '<h3>Where its fossils were found</h3><ul>%s</ul><p class="sp-note">Rock layer (formation), region and country, with the age of the rocks.%s</p>' % (
                    "".join("<li>%s</li>" % esc(x) for x in PB["sites"]), R.cite(["pbdb"]))
            fos += paras("size", "Size estimate")
            if not S.get("size") and FI.get("length_note"):
                fos += '<h3>Size estimate</h3><p>%s</p>' % esc(FI["length_note"])
            fos += paras("uncertainty", "What is uncertain")
            if not S.get("uncertainty") and FI.get("dispute"):
                fos += '<h3>What is uncertain</h3><p>%s</p>' % esc(FI["dispute"])
            fos += paras("palaeoenvironment", "Its world") + paras("diet", "Diet")
            fos += fossil_catalog_html(c, FCAT.get(c["id"]), FNAMES.get(c["id"]), R, esc)
            if not S and FI.get("sources"):
                fos += '<p class="sp-note">From: %s</p>' % ", ".join('<a href="%s" rel="noopener">%s</a>' % (esc(u), esc(re.sub(r"^https?://(www\.)?", "", u).split("/")[0])) for u in FI["sources"])
            secs.append(("fossil", "Fossils and geological context", fos or '<p class="sp-muted">%s.</p>' % NO_SRC))
        else:
            rcg = (info or {}).get("recognise") or []
            # v6.20: a "How to recognise it" line that the Appearance text right below says again is left out on the page
            # (the 3D panel, which has no Appearance text, keeps it)
            _app = [x["text"] for k in ("identification", "juvenile", "variation") for x in S.get(k) or []]
            _n = len(rcg); rcg = [x for x in rcg if not said_before(x["text"], _app)]
            if len(rcg) < _n: HAB_STATS["recognise_dupes_dropped"] += _n - len(rcg); HAB_STATS["species_recognise_dupes"] += 1
            ident = ('<h3>How to recognise it</h3><ul class="sp-rcg">%s</ul>' % "".join(
                "<li>%s%s%s</li>" % (("<b>%s:</b> " % H.escape(x["label"])) if x.get("label") else "", R.rich(x["text"]), R.cite(x.get("src"))) for x in rcg)) if rcg else ""
            ident += paras("identification", "Appearance") + paras("juvenile", "Adults and young") + paras("variation", "Variation") + paras("size", "Size")
            ident = size_ruler(c) + ident
            if ident: secs.append(("identification", "Identification", ident))
        # range: the published account, then SnakeList's country-level map and regions, then observations
        obs = ""  # (v4.63: no iNaturalist records section)
        secs.append(("range", "Where its fossils were found" if c["fossil"] else "Distribution", None))  # filled in by the template (the map)
        pub_html = paras("distribution", "Published distribution")
        if IST:  # v7.03: where it is native, where people brought it, and - separately - established? invasive? with sources
            EST = {"established": "Established (breeds in the wild)", "non-established": "Not established", "uncertain": "Establishment not confirmed"}
            def ist_row(x):
                keys = (["intro-%s" % slugify(x["area"])] if x.get("src") else []) + ["intro-%s-%d" % (slugify(x["area"]), j) for j, _ in enumerate(x.get("more_sources") or [])]
                badges = ['<span class="sp-ib">Introduced%s</span>' % ((" " + esc(x["when"])) if x.get("when") else "")]
                if x.get("establishment") in EST: badges.append('<span class="sp-ib">%s</span>' % EST[x["establishment"]])
                badges.append('<span class="sp-ib inv">Invasive</span>' if iw(x) == "invasive" else '<span class="sp-ib">Not classed as invasive</span>')
                return '<li><span class="sp-ip">%s</span><span class="sp-iw">%s</span><span class="sp-it">%s%s</span></li>' % (
                    esc(x["area"]), "".join(badges), esc(x.get("note") or x.get("text", "")), R.cite(keys))
            pub_html += ("<h3>Native and introduced range</h3><ul class=\"sp-istat\"><li><span class=\"sp-ip\">Native range</span><span class=\"sp-it\">%s</span></li>%s</ul>"
                         "<p class=\"sp-note\">Introduced: brought by people, outside its native range. Established: breeding in the wild on its own. "
                         "Invasive: introduced <b>and</b> documented as harming native wildlife there &ndash; introduced alone is not invasive.</p>") % (
                esc(plist(c["countries"], 6)) + " <small>(the countries where SnakeList records it; the introduced places below are not part of it)</small>" if c["countries"] else "Not recorded",
                "".join(ist_row(x) for x in IST))
        if not c["fossil"]:
            eco = paras("habitat", "Habitat") or ('<h3>Habitat <small>no species-specific source yet</small></h3>' + hab_html(c, gone))
            # the one-line activity fact only where no fuller behaviour text says it again
            eco += paras("activity", "Activity") or (("<h3>Activity</h3><p>%s</p>" % fact("activity")) if F.get("activity") and not S.get("behaviour") else "")
            eco += paras("behaviour", "Behaviour")
            # field guide: Diet and Reproduction get their own sections; what no source covers yet is said once, plainly
            diet_h = paras("diet") + paras("teeth", "Teeth")
            if not S.get("diet") and F.get("diet"): diet_h = "<p>%s.</p>" % fact("diet") + diet_h
            repro_h = paras("reproduction") + paras("longevity", "Lifespan")
            if not S.get("reproduction") and F.get("reproduction"): repro_h = "<p>%s.</p>" % fact("reproduction") + repro_h
            gaps = [w for w, h in (("diet", diet_h), ("reproduction", repro_h)) if not h]
            if gaps:
                eco += ('<div class="fg-gap"><b>Not yet in our data: %s.</b> SnakeList only shows facts it can source, and no checked account covers %s yet. '
                        'Scientists may well know &ndash; <a href="https://reptile-database.reptarium.cz/species?genus=%s&amp;species=%s" rel="noopener">The Reptile Database</a> lists the published literature.</div>') % (
                    " and ".join(gaps), "them" if len(gaps) > 1 else "it", quote(sci.partition(" ")[0]), quote(sci.partition(" ")[2].split(" ")[0]))
            # v6.20: a "Did you know?" that only repeats a section of the page (or the intro) is left out
            _secs = [x["text"] for k in S for x in S[k]] + [x["text"] for x in (info or {}).get("recognise") or []]
            _fun = [x for x in (info or {}).get("funfacts") or [] if not said_before(x["text"], _secs, 0.6)]
            if info and len(_fun) < len(info.get("funfacts") or []):
                HAB_STATS["funfacts_dupes_dropped"] += len(info["funfacts"]) - len(_fun); HAB_STATS["species_funfact_dupes"] += 1
            fun_h = ('<div class="sp-fun"><h3>Did you know?</h3><ul>%s</ul></div>' % "".join(
                    "<li>%s%s</li>" % (R.rich(x["text"]), R.cite(x.get("src"))) for x in _fun)) if _fun else ""
            secs.append(("ecology", "Habitat and behaviour", eco + ("" if (diet_h or repro_h) else fun_h)))
            if diet_h: secs.append(("diet", "Diet", diet_h + ("" if repro_h else fun_h)))
            if repro_h: secs.append(("reproduction", "Reproduction and life cycle", repro_h + fun_h))
            # conservation: only a sourced IUCN Red List assessment; otherwise it says plainly that SnakeList has none
            g1, _, s1 = sci.partition(" ")
            if IU:
                con = ('<div class="sp-iucn"><span class="sp-cat cat-%s" aria-hidden="true">%s</span><div><p><b>IUCN Red List: %s</b>%s</p>%s</div></div>') % (
                    esc(IU["code"]), esc(IU["code"]), esc(IU["text"]), R.cite(IU.get("src")), ('<p class="sp-note">%s</p>' % R.rich(IU["long"])) if IU.get("long") else "")
                if IU.get("inat"):  # iucn-p26: a category taken from iNaturalist's record keeps the link to check it at the source
                    con = con.replace('</p></div></div>', ' <a href="https://www.iucnredlist.org/search?query=%s&amp;searchType=species" rel="noopener">Search the IUCN Red List</a> '
                                      'for its current assessment.</p></div></div>' % quote(sci), 1)
                if c["extinct"] and IU["code"] != "EX":  # iucn-p26: SnakeList lists it as extinct; the IUCN category is shown below that
                    con = '<p><b>%s.</b></p>' % esc(c["extinct"].split(" - ")[0]) + con
            elif c["extinct"]:
                con = '<p><b>%s.</b></p>' % esc(c["extinct"].split(" - ")[0])
            else:
                con = ('<div class="sp-iucn sl-noclamp"><span class="sp-cat cat-NE" aria-hidden="true">?</span><div><p><b>Not evaluated in our data.</b> SnakeList has no checked IUCN Red List '
                       'assessment for this species yet. That does not mean it is safe: many snakes have never been assessed, or are listed as Data Deficient.</p>'
                       '<p class="sp-note"><a href="https://www.iucnredlist.org/search?query=%s&amp;searchType=species" rel="noopener">Search the IUCN Red List</a> for its current status.</p></div></div>') % quote(sci)
            con += paras("conservation")
            secs.append(("conservation", "Conservation", con))
        else:
            eco = paras("behaviour", "Behaviour") + paras("habitat", "Habitat")
            if eco: secs.append(("ecology", "What it may have been like", '<p class="sp-note">Inferred from the fossils and the rocks around them, not observed.</p>' + eco))
        # similar species (how to tell them apart), its relatives, and the app's filters for snakes like it
        relx = ""
        if info and info.get("similar"):
            items = []
            for x in info["similar"]:
                o = by_id.get(x["id"])
                if not o: print("species-info %s: unknown similar species %s" % (c["id"], x["id"])); continue
                items.append('<li><a href="%s">%s</a>%s &ndash; %s%s</li>' % (page_name(o), esc(o["name"]), (" <i>%s</i>" % esc(o["sci"])) if not o["is_sci"] else "",
                                                                         R.rich(x["text"]), R.cite(x.get("src"))))
            relx += '<h3>Similar species and how to tell them apart</h3><ul class="sp-sim">%s</ul>' % "".join(items)
        relx += rel_html(c, rel_g, rel_f)
        if not c["fossil"]:  # Compare with...: its lookalikes first, then its closest relatives (living ones), up to five
            _cand, _seen = [], {c["id"]}
            for x in [by_id.get(y["id"]) for y in (info or {}).get("similar") or []] + rel_g + rel_f:
                if x and x["id"] not in _seen and not x["fossil"] and not x["extinct"]: _seen.add(x["id"]); _cand.append(x)
            relx += compare_html(c, _cand[:5])
        relx += '<h3>Find snakes like it in SnakeList</h3><ul class="sp-tags" aria-label="SnakeList filters">%s</ul>' % "".join(
            '<li><a href="../?%s">%s</a></li>' % (esc(q), esc(t)) for t, q in tags)
        secs.append(("related", "Similar and related snakes", relx))
        # taxonomy: the classification, who described it, what the genus name means, names it has had
        auth = am[0] if am else ""
        # a long list of authors: "Head et al., 2009" where space is short, the full authority in Taxonomy
        auth_short = ("%s et al., %d" % (re.split(r",|&| and ", am[1])[0].strip(), am[2])) if am and am[1].count(",") >= 2 else auth
        tx = '<dl class="sp-tax">'
        if c["family"]:
            fi = FAMILY_INFO.get(c["family"], {})
            tx += '<div><dt>Family</dt><dd><a href="family/%s">%s</a>%s</dd></div>' % (slugify(c["family"]), esc(c["family"]), (" (%s)" % esc(fi["common"])) if fi.get("common") else "")
        if c["genus"]:
            tx += '<div><dt>Genus</dt><dd><a href="genus/%s"><i>%s</i></a></dd></div>' % (slugify(c["genus"]), esc(c["genus"]))
        tx += '<div><dt>Species</dt><dd><i>%s</i>%s</dd></div></dl>' % (esc(sci), (" " + esc(auth)) if auth else "")
        if am:
            who = '<p class="sp-who-s">First described by <b>%s</b> in <b>%d</b><span class="sp-ago" data-y="%d"></span>.%s</p>' % (
                esc(am[1]), am[2], am[2], (" The brackets around the authority, %s, mean it was first described in a different genus." % esc(am[0])) if am[3] else "")
        else:
            # (AdSense review: a pointer to where the authority is listed, not a bare "not available"; wd.js may still fill it in)
            g9, _, s9 = sci.partition(" ")
            who = ('<p class="sp-who-s sp-muted">SnakeList hasn&rsquo;t checked who first described it yet.%s</p>' % (
                "" if c["fossil"] else ' <a href="https://reptile-database.reptarium.cz/species?genus=%s&amp;species=%s" rel="noopener">The Reptile Database</a> '
                'gives its scientific authority (the author and year of its name).' % (quote(g9), quote(s9.split(" ")[0]))))
        tx += '<div class="sp-who" id="sp-who" data-sci="%s" data-auth="%s"%s><h3>Who described it</h3>%s<div class="sp-who-p"></div></div>' % (
            esc(sci), esc(auth), (' data-y="%d"' % am[2]) if am else "", who)
        # where the names come from: the genus (sourced, or its plain Greek/Latin roots), the second
        # word of the scientific name, and the parts of the common name (tools/etymology.py)
        ety, epi = [], sci.split(" ")[1] if " " in sci else ""
        cname = "" if c["is_sci"] else c["name"]
        if G:
            ety.append('<p class="sp-ety"><i>%s</i>: %s%s</p>' % (esc(c["genus"]), R.rich(G["meaning"]), R.cite(["genus"])))
        elif ETY.genus(c["genus"]):
            ety.append('<p class="sp-ety"><i>%s</i>: %s</p>' % (esc(c["genus"]), ETY.genus(c["genus"])))
        ei = ETY.epithet(epi, c["countries"] + c["provinces"] + c["continents"], cname) if epi else None
        if ei: ety.append('<p class="sp-ety"><i>%s</i>: %s</p>' % (esc(epi), ei[1]))
        cn = ETY.common_name(cname, epi, ei, c["countries"] + c["provinces"] + c["continents"]) if cname else None
        if cn:
            ety.append('<p class="sp-ety"><b>%s</b>: %s.</p>' % (esc(cname), "; ".join(
                "&lsquo;%s&rsquo; &ndash; %s" % (esc(w), t) for w, t in cn)))
        if ety:
            tx += ('<h3>Where the name comes from</h3>%s<p class="sp-note">Worked out from the Latin and Greek roots and the words in the name; '
                   'parts SnakeList can&rsquo;t explain are left out.</p>') % "".join(ety)
        tx += paras("taxonomy", "Classification notes")
        syn = (info or {}).get("synonyms")
        TX = TAXS.get(c["id"]) or {}  # D19-CAT
        if not (syn and syn.get("names")) and not c["fossil"] and TX.get("synonyms") and TX.get("url"):
            R.add("rdb-syn", {"title": "%s: synonyms" % sci, "publisher": "The Reptile Database", "url": TX["url"]})
            syn = {"names": ["*%s*" % x for x in TX["synonyms"]], "src": ["rdb-syn"]}
        if syn and syn.get("names"):
            tx += '<details class="sp-det"><summary>Other scientific names it has had (%d)</summary><ul>%s</ul>%s</details>' % (
                len(syn["names"]), "".join("<li>%s</li>" % R.rich(s) for s in syn["names"]), ('<p class="sp-note">Source%s</p>' % R.cite(syn.get("src"))) if syn.get("src") else "")
        if not c["fossil"]:  # the Reptile Database keeps the older names (synonyms) with who used them and when: point there
            g1, _, s1 = sci.partition(" ")
            tx += ('<p class="sp-note">%s <a href="https://reptile-database.reptarium.cz/species?genus=%s&amp;species=%s" rel="noopener">The Reptile Database</a> '
                   'keeps a list of its older scientific names, with who used them and when.</p>') % (
                "For more," if syn and syn.get("names") else "SnakeList doesn&rsquo;t list its older scientific names.", quote(g1), quote(s1.split(" ")[0]))
        secs.append(("taxonomy", "Taxonomy", tx))
        # ---- v6.98 species page redesign (docs/quality/species.md): one card per topic, in reading order, with a contents
        # list (sticky beside the cards on a computer, a compact jump menu on a phone). Only local, sourced data; a topic with
        # no checked source is not padded out - it is named once in the "Not yet documented" card.
        NS, GAPS = [], []  # NS: (id, contents label, heading, html); GAPS: (contents label, what is missing)
        hero_fact = ""
        def svs(i, toc, h2, body): NS.append((i, toc, h2, body))
        def sv_dl(rows):
            rows = [(a, b) for a, b in rows if b]
            return ('<dl class="sv-dl">%s</dl>' % "".join('<div><dt>%s</dt><dd>%s</dd></div>' % (a, b) for a, b in rows)) if rows else ""
        SV_ND = '<span class="sv-nd">Not yet documented</span>'
        def src_dicts(key, L):  # sources given as {"title", "publisher", "url"} dicts (adult-length / growth-sizes): numbered keys
            ks = []
            for j, s in enumerate(L or []):
                if isinstance(s, dict) and (s.get("url") or s.get("title")):
                    k = "%s-%d" % (key, j); R.add(k, {"title": s.get("title") or s.get("publisher") or s.get("url"), "publisher": s.get("publisher", ""), "url": s.get("url", "")}); ks.append(k)
            return ks
        def sents_matching(rx, keys=None):  # whole sourced sentences from the account that match rx, each with its paragraph's sources
            out, seen = [], set()
            for k in (keys or sorted(S)):
                for x in S.get(k) or []:
                    for t in re.split(r"(?<=[.!?])\s+(?=[A-Z])", x["text"]):
                        if re.search(rx, t, re.I) and t not in seen: seen.add(t); out.append((t, x.get("src")))
            for x in (info or {}).get("funfacts") or []:
                if re.search(rx, x["text"], re.I) and x["text"] not in seen: seen.add(x["text"]); out.append((x["text"], x.get("src")))
            return out
        if not c["fossil"]:
            g0, _, s0 = sci.partition(" ")
            rdb_url = "https://reptile-database.reptarium.cz/species?genus=%s&amp;species=%s" % (quote(g0), quote(s0.split(" ")[0]))
            # Names: common and scientific names, other languages (Wikidata / The Reptile Database), older names, what they mean
            WDx, CNx = WIKIDATA.get(c["id"]) or {}, CHINESE.get(c["id"]) or {}
            if WDx.get("q"): R.add("wikidata", {"title": "%s (%s)" % (sci, WDx["q"]), "publisher": "Wikidata", "url": "https://www.wikidata.org/wiki/" + WDx["q"]})
            if CNx.get("zh"): R.add("rdb-zh", {"title": sci, "publisher": "The Reptile Database", "url": H.unescape(rdb_url)})
            nrows = [("Common name", esc(nm) if not c["is_sci"] else '<span class="sv-nd">No English common name in SnakeList&rsquo;s data</span>'),
                     ("Scientific name", "<i>%s</i>%s" % (esc(sci), (" " + esc(auth)) if auth else ""))]
            ew = (WDx.get("enwiki") or "").strip()
            if ew and ew.lower() not in (nm.lower(), sci.lower()):
                nrows.append(("English Wikipedia title", esc(ew) + R.cite(["wikidata"])))
            if CNx.get("zh"): nrows.append(("Chinese", '<span lang="zh">%s</span>%s' % (esc(CNx["zh"]), R.cite(["rdb-zh"]))))
            elif WDx.get("zh"): nrows.append(("Chinese", '<span lang="zh">%s</span>%s' % (esc(WDx["zh"]), R.cite(["wikidata"]))))
            if syn and syn.get("names"): nrows.append(("Older scientific names", '%d listed &ndash; see <a href="#classification">Classification</a>' % len(syn["names"])))
            names_h = sv_dl(nrows)
            if ety:
                names_h += ('<h3>Where the name comes from</h3>%s<p class="sp-note">Worked out from the Latin and Greek roots and the words in the name; '
                            'parts SnakeList can&rsquo;t explain are left out.</p>') % "".join(ety)
            svs("names", "Names", "Names", names_h)
            # Classification
            fi1 = FAMILY_INFO.get(c["family"], {}) if c["family"] else {}
            n_gen = len([x for x in by_genus.get(c["genus"], []) if not x["fossil"]])
            crows = [("Order", "Squamata (snakes: suborder Serpentes)"),
                     ("Family", ('<a href="family/%s">%s</a>%s' % (slugify(c["family"]), esc(c["family"]), (" (%s)" % esc(fi1["common"])) if fi1.get("common") else "")) if c["family"] else SV_ND),
                     ("Subfamily", SV_ND),
                     ("Genus", ('<a href="genus/%s"><i>%s</i></a> <small class="sv-small">%s living species in SnakeList</small>' % (slugify(c["genus"]), esc(c["genus"]), "{:,}".format(n_gen))) if c["genus"] else SV_ND),
                     ("Species", "<i>%s</i>%s" % (esc(sci), (" " + esc(auth)) if auth else ""))]
            if TX.get("original"):  # D19-CAT: RDB's reference for the original description (bibliographic facts)
                o = TX["original"]
                crows.append(("Original description", esc(o["text"]) + ((' <a href="%s" rel="noopener">(paper)</a>' % esc(o["url"])) if o.get("url") else "")))
            cls_h = sv_dl(crows) + paras("taxonomy", "Classification notes") + taxo_note(c, sci, TX, TAXN, TAX_SNAP, esc)
            if syn and syn.get("names"):
                cls_h += '<details class="sp-det"><summary>Other scientific names it has had (%d)</summary><ul>%s</ul>%s</details>' % (
                    len(syn["names"]), "".join("<li>%s</li>" % R.rich(s) for s in syn["names"]), ('<p class="sp-note">Source%s</p>' % R.cite(syn.get("src"))) if syn.get("src") else "")
            cls_h += ('<p class="sp-note">%s <a href="%s" rel="noopener">The Reptile Database</a> keeps the full list of its older scientific names, with who used them and when.</p>') % (
                "For more," if syn and syn.get("names") else "SnakeList doesn&rsquo;t list its older scientific names.", rdb_url)
            svs("classification", "Classification", "Classification", cls_h)
            # Identification and similar species
            sim_h = ""
            if info and info.get("similar"):
                items = []
                for x in info["similar"]:
                    o = by_id.get(x["id"])
                    if not o: continue
                    items.append('<li><a href="%s">%s</a>%s &ndash; %s%s</li>' % (page_name(o), esc(o["name"]), (" <i>%s</i>" % esc(o["sci"])) if not o["is_sci"] else "",
                                                                             R.rich(x["text"]), R.cite(x.get("src"))))
                if items: sim_h = '<h3>Similar species and how to tell them apart</h3><ul class="sp-sim">%s</ul>' % "".join(items)
            id_core = ident.replace(size_ruler(c), "", 1) if ident else ""
            id_core = re.sub(r"<h3>Size</h3>.*$", "", id_core, flags=re.S) if S.get("size") else id_core  # (size has its own card)
            if id_core or sim_h:
                svs("identification", "Identification", "Identification", id_core + (sim_h or '<p class="sp-note">Similar species: not yet documented in SnakeList&rsquo;s sources.</p>'))
            else: GAPS.append(("Identification", "what it looks like and how to tell it from similar snakes"))
            # Distribution (the map is filled in once the page's map data is ready)
            svs("range", "Distribution", "Distribution", None)
            # Habitat (a sourced account, or the labelled estimate from where it is recorded)
            hab_h = paras("habitat")
            # p18 species: without a sourced habitat text there is no Habitat heading with "no source" under it - it is named once in
            # "Not yet documented" (the app's range-based habitat estimate stays in the Quick facts' checklist details, labelled)
            if hab_h: svs("habitat", "Habitat", "Habitat", hab_h)
            else: GAPS.append(("Habitat", "the kinds of places it lives in, from a checked source"))
            # Behaviour
            beh_h = paras("activity", "Activity") or (("<h3>Activity</h3><p>%s.</p>" % fact("activity")) if F.get("activity") else "")
            beh_h += paras("behaviour", "Behaviour" if beh_h else None)
            if beh_h: svs("behaviour", "Behaviour", "Behaviour", beh_h)
            else: GAPS.append(("Behaviour", "when it is active and how it behaves"))
            # Diet (teeth and fangs are in the Venom card)
            dh = paras("diet")
            if not dh and F.get("diet"): dh = "<p>%s.</p>" % fact("diet")
            if dh: svs("diet", "Diet", "Diet", dh)
            else: GAPS.append(("Diet", "what it eats"))
            # Reproduction
            rep_h = paras("reproduction")
            if not rep_h and F.get("reproduction"): rep_h = "<p>%s.</p>" % fact("reproduction")
            rep_h = sci_page.repro_html(c, R, (F.get("reproduction") or {}).get("src")) + (rep_h or "")  # v7.06: oviparous / viviparous, with its source
            if rep_h: svs("reproduction", "Reproduction", "Reproduction", rep_h)
            else: GAPS.append(("Reproduction", "eggs or live young, and how many"))
            # Size: typical adult size vs the documented maximum, and the size at hatching or birth - each labelled
            AL, GR = ADULT_LEN.get(c["id"]), (GROWTH.get(c["id"]) or {})
            srows = []
            if AL and AL.get("max_cm"):
                srows.append(("Typical adult length", '<b>%s</b> <span class="sv-ev sv-ev-typ">Typical range</span><br><small class="sv-small">&ldquo;%s&rdquo;</small>%s' % (
                    esc(cm_txt(AL["min_cm"], AL["max_cm"])), esc(AL.get("text", "")), R.cite(src_dicts("al", AL.get("src"))))))
            if F.get("length"):
                lk = length_kind(F["length"]["text"])
                lab = length_label(F["length"]["text"])
                ev = ('<span class="sv-ev sv-ev-max">Documented maximum</span>' if lk == {"max"} else
                      '<span class="sv-ev sv-ev-typ">Typical range</span>' if lk <= {"typ", "avg"} and lk else
                      '<span class="sv-ev">Typical and maximum</span>' if "max" in lk else "")
                srows.append((esc(lab) + " <small>(as its account gives it)</small>", fact("length") + " " + ev))
            hh = GR.get("h") if (GR.get("h") or {}).get("max_cm") else None
            if hh:
                stage = "Newborn" if GR.get("mode") == "l" else "Hatchling" if GR.get("mode") == "e" else "Newborn or hatchling"
                srows.append(("%s length" % stage, '<b>%s</b><br><small class="sv-small">&ldquo;%s&rdquo;</small>%s' % (
                    esc(cm_txt(hh["min_cm"], hh["max_cm"])), esc(hh.get("quote", "")), R.cite(src_dicts("gr", hh.get("src"))))))
            size_h = size_ruler(c) + sv_dl(srows) + paras("size")
            if size_h:
                size_h += ('<p class="sp-note">A <b>typical range</b> is what most adults measure; a <b>documented maximum</b> is the largest figure its source gives, '
                           'not a typical size. Lengths are total length, snout to tail tip.</p>')
                svs("size", "Size", "Size", size_h)
            else: GAPS.append(("Size", "typical adult length and maximum records"))
            # Lifespan
            life = sents_matching(r"lifespan|life span|longevity|\blive[sd]?\b[^.]*\b\d+\s*years|\bage of \d+|\byears in captivity")
            life_h = paras("longevity") + "".join("<p>%s%s</p>" % (R.rich(t), R.cite(k)) for t, k in life if not S.get("longevity"))
            if life_h: svs("lifespan", "Lifespan", "Lifespan", life_h)
            else: GAPS.append(("Lifespan", "how long it lives"))
            # Conservation (the sourced IUCN Red List category, or a plain "not evaluated in our data")
            svs("conservation", "Conservation", "Conservation", con)
            # Family facts: the family's sourced account, its size in SnakeList and (where checked) The Reptile Database's count
            PF = PRO_FAM.get(c["family"]) or {}
            if fi1.get("text"):
                for k, s in (fi1.get("sources") or {}).items(): R.src.setdefault("fam-" + k, s)
                for k, s in (PF.get("sources") or {}).items(): R.src.setdefault("pfam-" + k, s)
                n_fam = len([x for x in by_family.get(c["family"], []) if not x["fossil"]])
                fam_h = "".join("<p>%s%s</p>" % (R.rich(x["text"]), R.cite(["fam-" + k for k in x.get("src") or []])) for x in fi1["text"])
                cnt = PF.get("count") or {}
                frow = [("In SnakeList", '<a href="family/%s">%s living species of the family</a>' % (slugify(c["family"]), "{:,}".format(n_fam)))]
                if cnt.get("n"): frow.append(("Recognized species", "{:,}".format(cnt["n"]) + (" (The Reptile Database, %s)" % esc(cnt["date"]) if cnt.get("date") else "") + R.cite(["pfam-" + k for k in cnt.get("src") or []])))
                fam_h = '<p class="sp-note">Traits of the family %s as a whole &ndash; not every member shares all of them.</p>' % esc(c["family"]) + fam_h + sv_dl(frow)
                svs("family", "Family", "Family facts: %s" % esc(c["family"]), fam_h)
            # Venom: the checklist's venom status, with the source for its group where SnakeList has one
            vg = (VENOM_ST.get("genera") or {}).get(c["genus"]) or (VENOM_ST.get("families") or {}).get(c["family"])
            vsrc = []
            if vg:
                for k in vg.get("src") or []:
                    t = (VENOM_ST.get("_sources") or {}).get(k)
                    if t: R.add("vs-" + k, {"title": t}); vsrc.append("vs-" + k)
            _k = dg_cat(c)  # v7.06 pages2: the same category as this page's Danger to humans section (data/danger.json)
            if c["venom"] and _k == "medical":
                vhead = ('<div class="sv-venom sv-venom-hi"><b>Venomous &ndash; medically significant venom</b><p>Its bites can cause serious envenoming '
                         '(see <a href="#danger">Danger to humans</a> for why). Keep your distance, and treat any bite as a medical emergency: get to hospital straight away.</p></div>')
            elif c["venom"] and venom_label(c) == "Venomous":
                vhead = ('<div class="sv-venom sv-venom-hi"><b>Venomous &ndash; not rated</b><p>There is not enough clinical information to say how dangerous its bite is '
                         '(see <a href="#danger">Danger to humans</a>). Keep your distance, and treat any bite as potentially serious: get medical help straight away.</p></div>')
            elif c["venom"]:
                vhead = ('<div class="sv-venom sv-venom-mid"><b>Mildly venomous</b><p>SnakeList has no record of serious bites to people from it. '
                         'That is not proof that a bite is harmless &ndash; don&rsquo;t handle it.</p></div>')
            else:
                vhead = ('<div class="sv-venom sv-venom-lo"><b>Not venomous</b><p>%s</p></div>' % (
                    "Not venomous, but it can injure people (see <a href=\"#danger\">Danger to humans</a>)." if _k == "injury" else
                    "Not venomous. There is not enough information to say how dangerous it is to people (see <a href=\"#danger\">Danger to humans</a>)." if _k == "unknown" else
                    "It has no venom that matters to people, though it can still bite."))
            ven_h = "" if danger_of_id(c["id"]) else vhead  # p18 species: Venom sits inside Danger to humans now, whose badge says this already
            if vg and vg.get("why"): ven_h += "<p>%s.%s</p>" % (esc(vg["why"][0].upper() + vg["why"][1:]), R.cite(vsrc))
            elif c["family"] in ("Viperidae", "Elapidae", "Atractaspididae") and fi1.get("text"):
                fang = [(t, x) for x in fi1["text"] for t in re.split(r"(?<=[.!?])\s+(?=[A-Z])", x["text"]) if re.search(r"venomous|\bfangs?\b", t, re.I)]
                if fang: ven_h += "<p>%s%s</p>" % (R.rich(fang[0][0]), R.cite(["fam-" + k for k in fang[0][1].get("src") or []]))
            ven_h += paras("teeth", "Teeth and fangs")
            vs = [(t, k) for t, k in sents_matching(r"\bvenom|antivenom|\bbites?\b", ["behaviour", "overview", "conservation"]) if not re.search(r"\bprey\b.*\bbite", t, re.I)
                  # p18 species: Venom now sits inside Danger to humans, which never calls a snake "harmless" on its own; these
                  # sentences are repeats from its Behaviour/Overview text (still shown there), so such a sentence is not repeated here
                  and not re.search(r"(?<!not )(?<!never )\bharmless", t, re.I)][:3]
            if vs: ven_h += "<h3>From its account</h3>" + "".join("<p>%s%s</p>" % (R.rich(t), R.cite(k)) for t, k in vs)
            ven_h += ('<p class="sp-note">Venom status comes from SnakeList&rsquo;s checklist (by family and genus%s). SnakeList gives no &ldquo;most venomous&rdquo; '
                      'rankings: venom strength in the laboratory is not the same as danger to people.</p>') % (", with the source above" if vsrc else "")
            ven_h += sci_page.poison_html(c, R)  # v7.06: poisonous / non-poisonous / unknown, with sources
            svs("venom", "Venom", "Venom and safety", ven_h)
            # ---- v7.06 DANGER TO HUMANS (danger helper): the #danger section from data/danger.json ----
            _dg = danger_of_id(c["id"])
            if _dg: svs("danger", "Danger to humans", "Danger to humans", danger_section(c, _dg, danger_cite_fn(R, info)))
            # ---- v7.06 DANGER TO HUMANS end ----
            # Predators: only sentences of its sourced account that name them
            pr = sents_matching(r"\bpredator|\bpreyed (?:up)?on\b|\beaten by\b|\bfalls? prey\b")
            if pr: svs("predators", "Predators", "Predators", "".join("<p>%s%s</p>" % (R.rich(t), R.cite(k)) for t, k in pr))
            else: GAPS.append(("Predators", "which animals hunt it"))
            # Evolution: the family's sourced fossil history, and the fossil species of its family in SnakeList
            evo_h = ""
            if PF.get("evolution"):
                for k, s in (PF.get("sources") or {}).items(): R.src.setdefault("pfam-" + k, s)
                evo_h += "<p>%s%s</p>" % (R.rich(PF["evolution"]["text"]), R.cite(["pfam-" + k for k in PF["evolution"].get("src") or []]))
            fos_rel = sorted([x for x in by_family.get(c["family"], []) if x["fossil"]], key=lambda x: x["name"].lower()) if c["family"] else []
            if fos_rel:
                evo_h += '<h3>Fossil %s in SnakeList</h3><ul class="sv-inline">%s</ul>' % (esc(c["family"]), "".join(
                    '<li><a href="%s">%s</a>%s</li>' % (page_name(x), ("<i>%s</i>" % esc(x["name"])) if x["is_sci"] else esc(x["name"]), (" <small>(%s)</small>" % esc(x["died"][0])) if x.get("died") else "") for x in fos_rel[:12]))
            if evo_h: svs("evolution", "Evolution", "Evolution", evo_h)
            # Discovery: who described it and when (the scientific name's authority); wd.js may add a checked Wikidata name
            svs("discovery", "Discovery", "Discovery", '<div class="sp-who" id="sp-who" data-sci="%s" data-auth="%s"%s>%s<div class="sp-who-p"></div></div>' % (
                esc(sci), esc(auth), (' data-y="%d"' % am[2]) if am else "", who))
            # 3D model and sightings (the person's own sightings stay private; iNaturalist has the public records)
            mp1 = MODELS.get(c["id"])
            if mp1:
                x3 = ('<div class="sv-3d"><div><p>%s</p><p class="sp-note">%s</p></div><button type="button" class="sl-cb sl-cb-3d sv-open3d" aria-haspopup="dialog">Open the 3D model</button></div>') % (
                    "@@SV-M3@@",
                    "Made by SnakeList from published descriptions and photos &ndash; a reconstruction, not a scan of a real snake." if not mp1.get("auto") else
                    "Not checked against this species by an expert, so details may be wrong.")
            else:
                x3 = '<p class="sp-note">No 3D model of this species yet.</p>'
            # v7.04 pages: the 3D model goes with the video (Photos, video & 3D); the person's own lists and sightings get their
            # own block (My sightings & lists) with the same buttons as the hero, which really save here (sp.js, SX_ACT_JS)
            svs("explore", "3D model", "3D model", x3)
            vid = VIDEOS.get(c["id"])
            if vid: svs("video", "Video", "Video", video_html(vid, label))
            svs("sightings", "My sightings & lists", "My sightings & lists", yours_html(c["id"], sci, bool(c["extinct"])))
            if not c["extinct"] and not c["fossil"]:  # sightings-p25: real recent iNaturalist observations (sightings/recent.js)
                import build_regions
                _rh, _rb = build_regions.recent_obs(None, tid=inat_taxa().get(c["id"]), sci=sci, label=None if c["is_sci"] else "%s (<i>%s</i>)" % (esc(nm), esc(sci)))
                svs("recent", "Recent sightings", _rh, _rb)
            # Did you know?
            # v7.04 pages: the first sourced fact is the hero's "intro fact"; the rest are the Interesting facts
            hero_fact = ('<p class="sx-fact">%s%s</p>' % (R.rich(_fun[0]["text"]), R.cite(_fun[0].get("src")))) if _fun else ""
            if _fun[1:]: svs("facts", "Interesting facts", "Interesting facts", '<ul class="sv-fun">%s</ul>' % "".join("<li>%s%s</li>" % (R.rich(x["text"]), R.cite(x.get("src"))) for x in _fun[1:]))
            # Related snakes, Compare with... and the app's filters
            rel2 = rel_html(c, rel_g, rel_f)
            _cand, _seen = [], {c["id"]}
            for x in [by_id.get(y["id"]) for y in (info or {}).get("similar") or []] + rel_g + rel_f:
                if x and x["id"] not in _seen and not x["fossil"] and not x["extinct"]: _seen.add(x["id"]); _cand.append(x)
            rel2 += compare_html(c, _cand[:5])
            rel2 += '<h3>Find snakes like it in SnakeList</h3><ul class="sp-tags" aria-label="SnakeList filters">%s</ul>' % "".join(
                '<li><a href="../?%s">%s</a></li>' % (esc(q), esc(t)) for t, q in tags)
            svs("related", "Related snakes", "Similar and related snakes", rel2)
            if GAPS:
                svs("gaps", "Not yet documented", "Not yet documented", (
                    '<p>SnakeList has no checked source yet for these topics, so it says nothing about them rather than guess:</p><ul class="sv-gaps">%s</ul>'
                    '<p class="sp-note">Information unavailable here is not necessarily unknown to science &ndash; <a href="%s" rel="noopener">The Reptile Database</a> '
                    'lists the published literature on it.</p>') % ("".join("<li><b>%s</b> &ndash; %s</li>" % (a, b) for a, b in GAPS), rdb_url))
        else:
            fos_toc = {"fossil": "Fossils", "range": "Where found", "ecology": "Way of life", "related": "Related", "taxonomy": "Taxonomy"}
            for k, h, b in secs:
                svs(k, fos_toc.get(k, h), h, b)
            _dg = danger_of_id(c["id"])  # v7.06 danger helper: fossils say they are no danger today
            if _dg: svs("danger", "Danger to humans", "Danger to humans", danger_section(c, _dg, danger_cite_fn(R, info)))
        # sources: the numbered references, the photo, where to look further, provenance and the dates
        src = ""
        if FI.get("sources") and not info:
            for k, u in enumerate(FI["sources"]):
                R.add("fos%d" % k, {"title": re.sub(r"^https?://(www\.)?", "", u).split("/")[0], "url": u}); R.cite(["fos%d" % k])
        refs = R.list_html()
        if refs:
            # v6.20: the reference list is always open, so a fact's [n] always lands on a visible source
            src += ('<h3 class="sp-refh">References (%d)</h3><p class="sp-note">Each fact&rsquo;s small number links to its reference here; '
                    'the titles open the original source.</p>%s') % (len(R.order), refs)
        else:
            src += ('<p>SnakeList has no reviewed species account for this snake yet. The facts on this page come from SnakeList&rsquo;s own checklist '
                    'data (names, family, venom, and the countries, states and provinces where it is recorded).</p>')
        if photo and not c["fossil"]:
            w3, _, l3 = p[2].rpartition(", ")
            src += '<p>%s and resized. <a href="photo-credits.html#%s">All photo credits</a>.</p>' % (photo_credit(p), esc(c["id"]))
        if not c["fossil"]:
            g0, _, s0 = sci.partition(" ")
            src += ('<h3>Look it up</h3><p class="sp-links"><a href="https://reptile-database.reptarium.cz/species?genus=%s&amp;species=%s" rel="noopener">The Reptile Database</a>'
                    '<a href="https://www.inaturalist.org/taxa/search?q=%s" rel="noopener">iNaturalist</a>'
                    '<a href="https://www.gbif.org/species/search?q=%s" rel="noopener">GBIF</a></p>') % (quote(g0), quote(s0.split(" ")[0]), quote(sci), quote(sci))
        src += ('<details class="sp-det sp-prov"><summary>How this page is made</summary><ul>'
                '<li>Countries, states and provinces, venom and family come from SnakeList&rsquo;s checklist; the map shades whole countries and regions, not exact range.</li>'
                '%s<li id="sp-wdprov">%s</li></ul></details>') % (
            "<li>Facts with numbered references come from the reviewed species account; anything they do not cover says &ldquo;SnakeList doesn&rsquo;t have a verified source for this yet&rdquo; (it may well be known to science).</li>" if info else "",
            ("Who described it: from the authority %s%s." % (esc(am[0]), " in the reviewed account" if (info and info.get("authority")) else " (checked by SnakeList)")) if am else
            "Who described it: SnakeList has no checked record yet, so a name from Wikidata is shown only if it passes basic checks.")
        src += '<p class="sp-dates">%s<span>Page generated %s</span></p>' % (
            ('<span>Information last reviewed %s</span>' % fmt_date(info["reviewed"])) if info and info.get("reviewed") else "", GEN_MARK)
        secs.append(("sources", "Sources", src))
        NS.append(("sources", "Sources", "Sources", src))
        toc_names = {"fossil": "Fossils", "identification": "Identification", "range": "Where found" if c["fossil"] else "Distribution",
                     "ecology": "Habitat" if not c["fossil"] else "Way of life", "diet": "Diet", "reproduction": "Young", "conservation": "Conservation", "related": "Related", "taxonomy": "Taxonomy", "sources": "Sources"}
        toc = "".join('<a href="#%s">%s</a>' % (k, toc_names[k]) for k, _, _ in secs if k in toc_names)
        def sec_html(k, h, body):
            return '<section id="%s" class="sp-sec"><h2>%s</h2>%s</section>' % (k, h, body)
        ri = [s[0] for s in secs].index("range")
        before = "".join(sec_html(*s) for s in secs[:ri])
        after = "".join(sec_html(*s) for s in secs[ri + 1:])
        # ---- "Explore in 3D" > Information: what this page says, as data for the dialog (sp.js) ----
        def txt(h):  # a key fact's HTML as plain text, without its little source numbers
            h = re.sub(r'<sup class="sp-ref">.*?</sup>', "", h)
            h = re.sub(r'<small class="sp-kintro">', "; ", h)
            h = re.sub(r"<small[^>]*>", " ", h)
            return re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", "", h))).strip()
        def sentences(t): return [x.strip() for x in re.split(r"(?<=[.!?])\s+(?=[A-Z])", plain(t)) if x.strip()]
        funp = list((info or {}).get("funfacts") or [])
        allp = [x for k in sorted(S) for x in S[k]] + funp
        fang_s, life_s = [], []
        for x in allp:
            if x in funp and fang_s and re.search(r"\bfang", x["text"], re.I): continue  # a fun fact saying it again
            lab = (x.get("label") or "").lower()
            if lab in ("lifespan", "longevity", "life span"):
                life_s.append(plain(x["text"])); continue
            for t in sentences(x["text"]):
                if re.search(r"\bfang", t, re.I) and t not in fang_s: fang_s.append(t)
                if re.search(r"lifespan|life span|longevity|\blive[sd]?\b[^.]*\b\d+\s*years|\bage of \d+", t, re.I) and t not in life_s: life_s.append(t)
        measured = [t for t in fang_s if re.search(r"\d\s*(?:mm|cm)\b", t)]
        if measured: fang_s = measured  # the sentences with the fang sizes
        for x in S.get("longevity") or []:
            if plain(x["text"]) not in life_s: life_s.append(plain(x["text"]))
        # the Information tab ("Explore in 3D"): a short description and a few quick facts, then "How to recognise it"
        # and fold-out Habitat / Behaviour / Life cycle / Teeth - each fact once, and nothing that only says "Not
        # known" (the rough habitat estimate is left out: only an account's own habitat text is shown)
        def srcs(keys):  # [[publisher or title, url]] for the panel's small "Sources" lines
            out = []
            for k in keys or []:
                x = R.src.get(k)
                if not x: continue
                v = [x.get("publisher") or x.get("title") or "", x.get("url", "")]
                if v[0] and v not in out: out.append(v)
            return out
        def block(ps0):  # paragraphs as [{"t", "l"?}], and their source keys
            ps, ks = [], []
            for x in ps0:
                if not x or not x.get("text"): continue
                ps.append(dict({"t": plain(x["text"])}, **({"l": x["label"]} if x.get("label") else {})))
                ks += x.get("src") or []
            return ps, ks
        def words(t): return set(re.findall(r"[a-z]{4,}", t.lower()))
        shown = []  # what the panel already says, so that no fact is said twice
        def fresh(t, k=0.7):
            w = words(t)
            return not any(len(w & words(u)) >= k * max(1, len(w)) for u in shown)
        if ov:
            desc = " ".join(sentences(ov[0]["text"])[:3])
        elif c["fossil"]:
            desc = lead
        else:  # no account: what kind of snake it is (its venom and where it lives are quick facts below)
            desc = "%s %s %s %s%s." % (nm, "was" if c["extinct"] else "is", an(kind(c)), kind(c), (" of the family %s" % c["family"]) if c["family"] else "")
            desc += "".join(" " + x for x in extra if not x.startswith(("People introduced", "It is invasive", "It was introduced")))
        shown += sentences(desc)
        quick = []  # [key, label, text]
        if c["fossil"]:
            fa = c["died"]
            if fa: quick.append(["age", "Lived", "%s, %s" % (fa[0][0].upper() + fa[0][1:], fa[1])])
            if c["countries"]: quick.append(["where", "Fossils found in", plist(c["countries"], 4)])
            if F.get("length"): quick.append(["len", "Estimated length", txt(fact("length")), srcs(F["length"].get("src"))])
        else:
            quick.append(["venom", "Venom and safety", txt(vt)])
            _dgq = danger_of_id(c["id"])  # v7.06 danger helper
            if _dgq and _dgq.get("cat") != "extinct": quick.append(["danger", "Danger to humans", ((danger_load().get("_categories") or {}).get(_dgq["cat"]) or {}).get("label", "")])
            # v6.20: the same labelled length as the page (typical / average / maximum), with its source; without one, only
            # the rough size class, said to be an estimate
            if F.get("length"): quick.append(["len", length_label(F["length"]["text"]), txt(fact("length")), srcs(F["length"].get("src"))])
            elif sz: quick.append(["size", "Rough size class", "%s (%s, not a measurement of this species)" % (
                {"Small": "Probably small", "Medium": "Probably medium-sized", "Large": "Probably large"}[sz[0]],
                "SnakeList's estimate for its genus" if sz[2] == "genus" else "SnakeList's estimate from its 3D model profile")])
            dn = [x for x in S.get("distribution") or [] if (x.get("label") or "Native") == "Native"]
            wsrc = srcs(dn[0].get("src")) if dn else []
            if dn: wh = plain(dn[0]["text"]).rstrip(".")
            elif c["countries"]: wh = plist(c["countries"], 4) + (" (%s)" % ", ".join(c["continents"]) if c["continents"] and len(c["countries"]) <= 5 else "")
            else: wh = ""
            for x in IST: wh += ("; " if wh else "") + "%s in %s" % (iw(x), x["area"])
            if wh: quick.append(["where", "Where it lived" if gone else "Where it lives", wh[0].upper() + wh[1:]] + ([wsrc] if wsrc else []))
        diet_ps = list(S.get("diet") or [])
        if F.get("diet"):
            dt = plain(F["diet"]["text"]); d0 = sentences(diet_ps[0]["text"]) if diet_ps else []
            if d0 and d0[0].lower().startswith(dt.lower()[:20]) and len(d0[0]) <= 170:  # the diet text's fuller first sentence
                dt = d0[0].rstrip("."); diet_ps[0] = dict(diet_ps[0], text=" ".join(d0[1:]))
            quick.append(["eats", "Ate" if gone else "Eats", dt, srcs((F["diet"].get("src") or []) + ((S.get("diet") or [{}])[0].get("src") or []) if dt != plain(F["diet"]["text"]) else F["diet"].get("src"))])
        shown += [q[2] for q in quick]
        rec, rec_k = block((info or {}).get("recognise") or [])
        shown += [x["t"] for x in rec]
        fun = [plain(x["text"]) for x in funp if fresh(plain(x["text"]), 0.4)][:1]  # a "did you know" must be new
        shown += fun
        more = []
        def add(key, h, ps, ks):
            ps = [x for x in ps if x["t"]]
            if ps: more.append({"id": key, "h": h, "p": ps, "src": srcs(ks)}); shown.extend(x["t"] for x in ps)
        add("habitat", "Habitat", *block(S.get("habitat") or []))
        # Behaviour: when it is active, how it behaves, what it eats and how it hunts
        bp, bk = block((S.get("activity") or []) + (S.get("behaviour") or []))
        if F.get("activity") and not any(re.search(r"\b(day|night|nocturnal|diurnal|dusk|dawn|crepuscular)", x["t"], re.I) for x in bp):
            bp.insert(0, {"t": plain(F["activity"]["text"]) + ".", "l": "Active"}); bk += F["activity"].get("src") or []
        dp, dk = block([x for x in diet_ps if x.get("text")])
        for x in dp: x.setdefault("l", "Food and hunting")
        add("behaviour", "Behaviour", [x for x in bp + dp if fresh(x["t"])], bk + dk)
        # Life cycle: eggs or live young, how many, and how long it lives
        lp, lk = block(S.get("reproduction") or [])
        if not lp and F.get("reproduction"):
            lp, lk = [{"t": plain(F["reproduction"]["text"]) + ".", "l": "Eggs or live young"}], list(F["reproduction"].get("src") or [])
        lp += [{"t": t, "l": "Lifespan"} for t in life_s if fresh(t)]
        lk += [k for x in (S.get("longevity") or []) for k in x.get("src") or []]
        add("life", "Life cycle", lp, lk)
        # Teeth: the account's own words, its family's fangs (the family's sourced text) and what Open mouth shows
        tp, tk = block(S.get("teeth") or [])
        tp += [{"t": t} for t in fang_s if fresh(t) and all(t not in x["t"] for x in tp)]
        tk += [k for x in allp for k in (x.get("src") or []) if any(t["t"] in plain(x["text"]) for t in tp)]
        mp0 = MODELS.get(c["id"]) or {}; plan = mp0.get("plan") or (mp0.get("auto") or {}).get("p", "")
        FIi = FAMILY_INFO.get(c["family"]) or {}
        fam_t = [(t, x) for x in FIi.get("text") or [] for t in sentences(x["text"]) if re.search(r"\bfangs?\b", t, re.I)] if c["family"] in ("Viperidae", "Elapidae") else []
        if fam_t and not c["fossil"]:
            tp.append({"t": fam_t[0][0], "l": {"Viperidae": "All vipers", "Elapidae": "All elapids"}[c["family"]]})
            for k in fam_t[0][1].get("src") or []:
                fs = (FIi.get("sources") or {}).get(k)
                if fs: R.src.setdefault("fam-" + k, fs); tk.append("fam-" + k)
        if tp and not c["fossil"] and mp0:
            if plan in ("viper", "pitviper") and c["family"] == "Viperidae":
                tp.append({"t": "Press Open mouth: its two long fangs at the front of the upper jaw swing forward as the mouth opens. Behind them are rows of small teeth that point backwards, to hold prey.", "l": "On the 3D model"})
            elif plan in ("elapid", "sea") and c["family"] == "Elapidae":
                tp.append({"t": "Press Open mouth to see its two short, fixed fangs at the very front of the upper jaw, ahead of rows of small teeth that point backwards.", "l": "On the 3D model"})
            elif plan in ("colubrid", "python", "blind"):
                rear = any(re.search(r"rear|back of the (mouth|jaw)", x["t"], re.I) for x in tp)
                tp.append({"t": "Press Open mouth to see the rows of small teeth on both jaws, which point backwards to hold prey%s." % (
                    " (its fangs, far back in the mouth, are not drawn on the model)" if rear else ""), "l": "On the 3D model"})
        add("teeth", "Teeth", tp, tk)
        sp_info = {"sci": "" if c["is_sci"] else sci, "desc": desc, "limited": bool(info and info.get("status") == "limited"),
                   "quick": quick, "fun": fun, "rec": rec, "recsrc": srcs(rec_k), "more": more,
                   "fossil": c["fossil"], "gone": gone, "acct": bool(info)}
        info_json = '<script type="application/json" class="sp-info-data">%s</script>' % json.dumps(sp_info, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
        mp = MODELS.get(c["id"])
        ax = ((mp or {}).get("auto") or {}).get("x", "") if mp else ""
        if not mp: m3 = None
        elif not (mp or {}).get("auto"):
            m3 = "An interactive 3D reconstruction of %s, built by SnakeList from published descriptions and photos: the body proportions, head shape, scales, colours and markings of a typical adult." % label
        elif "f" in ax:
            m3 = "An interactive 3D reconstruction of how %s may have looked, from the body shape of its family and the size estimated from its fossil bones. Its colours are a guess, because fossils keep no colour." % label
        else:
            m3 = "An interactive 3D model of %s generated by SnakeList from the body shape of its family, %s and %s." % (
                label, "a typical size for its group" if "l" in ax else "its recorded size",
                "colours that are a guess for its group" if "g" in ax else "colours and markings taken from its SnakeList photo")
        the = label if c["is_sci"] else "the " + label
        m3 = m3.replace(" of " + label, " of " + the, 1).replace(" how " + label, " how " + the, 1) if m3 else m3
        tax_id = url + "#taxon"
        ld = [{"@context": "https://schema.org", "@type": "Taxon", "@id": tax_id, "name": sci, "alternateName": [nm] if not c["is_sci"] else [],
               "taxonRank": "species", "url": url, "image": img, "description": desc,
               "parentTaxon": {"@type": "Taxon", "name": c["genus"], "taxonRank": "genus",
                               "parentTaxon": {"@type": "Taxon", "name": c["family"], "taxonRank": "family"} if c["family"] else None} if c["genus"] else None},
              {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": i + 1, "name": n_, "item": u_} for i, (n_, u_) in enumerate(
                      [("SnakeList", SITE), ("All species", SITE + "species/")] +
                      # seo-p19: the same trail as the visible breadcrumb (sp-crumbs / crumb_tax): its family and genus pages
                      ([(c["family"], SITE + "species/family/" + slugify(c["family"]))] if c["family"] else []) +
                      ([(c["genus"], SITE + "species/genus/" + slugify(c["genus"]))] if c["genus"] and not c["fossil"] else []) +
                      [(nm, url)])]}]
        if not ld[0]["alternateName"]: del ld[0]["alternateName"]
        if img == SITE + "snakelist-logo.png": del ld[0]["image"]  # seo-p19: no photo - the logo is not a picture of this snake
        if not ld[0]["parentTaxon"]: del ld[0]["parentTaxon"]
        elif not ld[0]["parentTaxon"]["parentTaxon"]: del ld[0]["parentTaxon"]["parentTaxon"]
        if m3 and not c["fossil"]:  # fossils: no 3D reconstruction is shown (the viewer says so), so no 3DModel either
            ld[0]["subjectOf"] = {"@id": url + "#real"}
            ld.append({"@context": "https://schema.org", "@type": "3DModel", "@id": url + "#real", "name": "%s 3D model" % (nm if not c["is_sci"] else sci),
                       "url": url + "#real", "description": m3 + " It opens in an interactive WebGL viewer on this page (the \u201c3D\u201d button); it is not a scan of a real snake.",
                       "about": {"@id": tax_id}, "isPartOf": {"@type": "WebPage", "@id": url, "url": url, "name": title},
                       **({"image": img} if img != SITE + "snakelist-logo.png" else {}), "isAccessibleForFree": True, "inLanguage": "en",
                       "creator": {"@type": "Organization", "name": "SnakeList", "url": SITE}})
        # H23 (SEO): the page itself - a WebPage whose main subject is the Taxon above, with its photo (credit and licence)
        # and the day its content last changed (data/page-dates.json, filled in where "Page generated" is)
        wp = {"@context": "https://schema.org", "@type": "WebPage", "@id": url, "url": url, "name": title, "description": mdesc, "inLanguage": "en",
              "isPartOf": {"@type": "WebSite", "@id": SITE + "#website", "name": "SnakeList", "url": SITE},
              "about": {"@id": tax_id}, "mainEntity": {"@id": tax_id},
              "author": {"@type": "Person", "name": AUTHOR, "url": SITE + "about.html"}, "dateModified": GEN_ISO}
        if img_of(c) and not c["fossil"] and c["photo"] and "Illustration" not in c["photo"][2]:
            _who, _, _lic = c["photo"][2].rpartition(", ")
            if not _who: _who, _lic = c["photo"][2], ""
            wp["primaryImageOfPage"] = {"@type": "ImageObject", "url": img, "caption": img_alt, "creditText": _who}
            if lic_url(_lic): wp["primaryImageOfPage"]["license"] = lic_url(_lic)
            # seo-p19 (Google image licence metadata): the photo shown at the top of the page (contentUrl = its src), who took
            # it, and the page it came from, which states its licence (acquireLicensePage) - only what the photo record holds
            _io = wp["primaryImageOfPage"]; _io["contentUrl"] = img_of(c); _io["url"] = img_of(c)
            _dd = re.search(r'href="([^"]+)" rel="license', photo_credit(c["photo"]))  # the very deed the caption links to
            if _dd: _io["license"] = H.unescape(_dd.group(1))
            _io["creator"] = {"@type": "Person", "name": _who}; _io["copyrightNotice"] = _who if "publicdomain" not in (_io.get("license") or "") else None
            if not _io["copyrightNotice"]: del _io["copyrightNotice"]  # CC0 / public domain: no copyright to state
            _src = re.search(r'href="([^"]+)"', src_link(c["photo"], "x") or "")
            if _src and _io.get("license"): _io["acquireLicensePage"] = H.unescape(_src.group(1))
        if g_io and "primaryImageOfPage" not in wp: wp["primaryImageOfPage"] = g_io  # seo-species-p24: a gallery photo leads the page
        ld.append(wp)
        nterr = sum(1 for n in c["countries"] if n in NONSOV)
        if c["fossil"]:
            actions = '<a class="sl-cb sl-cb-more" href="../?sp=%s">Open in the SnakeList app</a>' % c["id"]
            actnote = "Fossil snakes are in SnakeList&rsquo;s checklist too, but there is nothing alive to see."
        else:
            # v7.04 pages (Eduardo: "in the pages it should let you do the same stuff for the species like want to see, favourite,
            # etc that you could do in the checklist homepage"): Mark Seen, Want to see (the pill on the photo), Favourite, Follow
            # and Add sighting, saved straight into the same lists the app keeps on this device (sp.js SX_ACT_JS: sl-web-state,
            # sl-favs, sl-follow-meta); each is also a link into the app, which is what happens when the page cannot save
            ph = ph.replace("</figure>", WANT_PILL % (c["id"], c["id"]) + "</figure>", 1)
            actions = sx_actions(c["id"], esc(quote(sci)) if c["countries"] else "", gone=bool(c["extinct"]))
            actnote = ""
        # AdSense review (Dec 2026): a living species page with no reviewed account AND no photo (or a fossil with no account and
        # no fossil-record source) is only SnakeList's checklist data in a template. It stays a page (the app and the lists link
        # to it) but is kept out of search results and the sitemap ("noindex,follow"), and tools/add_adsense.py shows no ads on it.
        # It becomes indexable by itself once it gets a photo or a reviewed account.
        # D19-THIN: an account written by tools/species_accounts.py counts only when it is "ready" (enough sourced,
        # species-specific sections - see docs/quality/thinpages-p19.md); hand-reviewed accounts (no "generator") always count.
        # SL_THIN_IGNORE_GEN=1 (used by that tool) ignores generated accounts, so it can list every candidate again.
        info_ok = bool(info) and (not info.get("generator") or (info.get("ready") and not os.environ.get("SL_THIN_IGNORE_GEN")))
        thin = not info_ok and (not (photo or g_lead) if not c["fossil"] else not (PB or FI.get("sources")))  # (seo-species-p24: a gallery lead photo counts)
        if thin: THIN_IDS.append(c["id"])  # D19-THIN: the list tools/species_accounts.py works through (unchanged by the rule below)
        # seo-species-p24 (Eduardo, 24 Dec: "make every SnakeList species page appear in Google search"): a page whose generated
        # account is not "ready" still shows sourced, species-specific statements (published range with its regions, type
        # locality, what the name means, habitat, diet, scale counts...). With at least two such sections it is a real page
        # about this one species, so it is indexable and in the sitemap. It stays ad-free (sl-ads off, tools/add_adsense.py),
        # exactly as before, so the AdSense rule above is unchanged. Only a page with fewer than two (in practice: the
        # checklist data in the template, maybe a bare country list) stays noindex. Rule: docs/quality/seo-species-p24.md.
        limited = thin and not c["fossil"] and len(set((info or {}).get("sections_found") or []) & LIMITED_COUNTS) >= 2 and not os.environ.get("SL_THIN_IGNORE_GEN")
        if limited: thin = False; LIMITED_PAGES.add(page_name(c)); HAB_STATS["indexable_limited_pages"] += 1
        if thin: THIN_PAGES.add(page_name(c)); HAB_STATS["noindex_thin_pages"] += 1
        # the hero card: what kind of snake it is at a glance, and its family and genus
        hero_badges = ""
        if not c["fossil"]:
            vl = venom_label(c)
            hero_badges = '<p class="fg-badges"><span class="fg-b fg-b-%s">%s</span>%s%s</p>' % (
                "danger" if vl == "Venomous" else "mild" if c["venom"] else "safe", esc(vl),
                ('<span class="fg-b">%s</span>' % esc(c["type"])) if c["type"] and c["type"] != "Other" else "",
                p18_dg_badge(c["id"]))  # p18 species: the Danger to humans category as a badge; the IUCN status is in the hero's facts (sx-meta)
        fi0 = FAMILY_INFO.get(c["family"], {}) if c["family"] else {}
        # p18 species: family and genus as labelled rows of chips, in the same style as Range / Status below them
        famline = ('<p class="fg-fam p18-fam">%s%s</p>' % (
            ('<span class="p18-tx"><span class="p18-txl">Family</span> <a href="family/%s">%s</a>%s</span>' % (slugify(c["family"]), esc(c["family"]), (' <small>(%s)</small>' % esc(fi0["common"])) if fi0.get("common") else "")) if c["family"] else "",
            (' <span class="p18-tx"><span class="p18-txl">Genus</span> <a href="genus/%s"><i>%s</i></a></span>' % (slugify(c["genus"]), esc(c["genus"]))) if c["genus"] else "")) if c["family"] or c["genus"] else ""
        if not c["fossil"]:
            # v7.04 pages: the hero says where it lives (recorded countries), its conservation status and one sourced intro fact
            _rng = ('<a href="#range">%s</a>%s' % (("Formerly recorded in " if gone else "Native to " if c["cadd"] else "Recorded in ") + places_txt(c["countries"]),
                    (' <small>&middot; %s</small>' % esc(", ".join(c["continents"]))) if c["continents"] else "")) if c["countries"] else '<span class="sv-nd">Not yet documented</span>'
            _st = ('<span class="sp-cat cat-%s">%s</span> %s%s' % (esc(IU["code"]), esc(IU["code"]), esc(IU["text"]), R.cite(IU.get("src")))) if IU else (
                esc(c["extinct"].split(" - ")[0]) if c["extinct"] else '<a href="#conservation">Not evaluated in our data</a>')
            if IU and c["extinct"] and IU["code"] != "EX":  # iucn-p26: SnakeList's "Extinct since ..." first, then the IUCN category
                _st = '%s <small>&middot; IUCN Red List:</small> %s' % (esc(c["extinct"].split(" - ")[0]), _st)
            famline += '<dl class="sx-meta"><div><dt>Range</dt><dd>%s</dd></div><div><dt>Status</dt><dd>%s</dd></div></dl>%s' % (_rng, _st, hero_fact)
        kw = dict(
            robots="noindex,follow" if thin else "index,follow,max-image-preview:large,max-snippet:-1",
            title=esc(title), desc=esc(mdesc), url=url, img=esc(img), img_alt=esc(img_alt), info_json=info_json, ld=json.dumps(ld, ensure_ascii=False).replace("</", "<\\/"),
            h1=esc(nm), sub=('<i>%s</i>%s' % (esc(sci), (' <span class="sp-auth">%s</span>' % esc(auth_short)) if auth else "")) if not c["is_sci"] else (esc(auth_short) if auth else ""),
            fossil_flag=('<p class="sp-fossil-flag">Extinct &middot; fossil snake%s</p>' % (" &middot; " + esc(c["died"][0]) if c["died"] else "")) if c["fossil"] else
                        ('<p class="sp-fossil-flag">%s</p>' % esc(c["extinct"].split(" - ")[0])) if c["extinct"] else "",
            photo=ph, gstrip=gstrip, intro=intro_html, hero_cls=hero_cls, badges=hero_badges, famline=famline, keyfacts=keyfacts, qf_note=qf_note, filtfacts=checklist_facts(c, has_hab=bool(S.get("habitat"))), toc=toc, before=before, after=after,
            actions=actions, actnote=actnote, range_h=dict((k, h) for k, h, _ in secs)["range"],
            pub=pub_html, obs=obs,
            where_h=("Country where the fossils were found" if len(c["countries"]) == 1 else "Countries where the fossils were found") if c["fossil"] else
                    ("%s where it lives <small>(%s: %d with records of it in SnakeList, %d more from its published range)</small>" % ("Countries and territories" if nterr else "Countries",
                     places_txt(c["countries"]), len(c["countries"]) - len(c["cadd"]), len(c["cadd"])) if c["cadd"] and not gone and len(c["countries"]) > len(c["cadd"]) else  # v7.07 ranges
                    ("%s where it lives <small>(%s, all from its published range)</small>" % ("Countries and territories" if nterr else "Countries", places_txt(c["countries"]))) if c["cadd"] and not gone else  # taxo-p21
                    "%s with records of it in SnakeList <small>(%s)</small>" % ("Countries and territories" if nterr else "Countries", places_txt(c["countries"]))) if c["countries"] else "Countries",
            where="".join(rows) or "<li>No range recorded yet.</li>", where_all=see_all("places", len(c["countries"])),
            st=esc(json.dumps(st_data, ensure_ascii=False, separators=(",", ":"))) if st_data else "", sview=esc(sview or "0 0 1440 720"),
            ns=esc(json.dumps(ns, separators=(",", ":"))) if ns else "",
            stbtn="" if c["fossil"] else ('<button type="button" class="sp-all sp-stbtn" aria-pressed="false">Show states &amp; provinces</button>' if st_rows or ns else "") +
                  ('<button type="button" class="sp-all sp-ctbtn" aria-pressed="false">See cities</button>' if cities else ""),
            cities_json=esc(json.dumps([[round(t[3], 2), round(t[4], 2), t[0]] for t in cities], ensure_ascii=False)),
            cities_list=('<div class="sp-cities"><h3>Cities in its range</h3><p class="sp-note">Big cities inside the states and provinces where it is recorded - not individual sightings.</p><ul class="sp-where">%s</ul></div>' % "".join(
                "<li>%s <small>%s</small></li>" % (esc(t[0]), esc(t[1])) for t in cities)) if cities and not c["fossil"] else "",
            states=('<details class="sp-states sp-det"><summary>States, provinces and islands where it %s recorded</summary><p class="sp-note">More detail than the countries, but still approximate. The number after each place is how many snake species SnakeList records there <b>in all</b>, not how many records there are of this snake.</p><ul class="sp-where">%s</ul></details>' % ("was" if gone else "is", "".join(st_rows))) if (st_rows or ns) and not c["fossil"] else "",
            codes=esc(" ".join(codes)), intro_codes=esc(" ".join(icodes)), unc_attr=(' data-unc="%s"' % esc(" ".join(ucodes))) if ucodes else "",
            ishapes="".join('<path class="in" d="%s"/>' % d for d in ishapes),
            dots=esc(" ".join("%.1f,%.1f,%s,%.2g" % ((lo + 180) * 4, (90 - la) * 4, k, sz) for lo, la, k, sz in dots)),
            legend=('<p class="sp-legend"><span><i class="on"></i>%s</span>%s%s</p>' % ("Fossil find (by country)" if c["fossil"] else "Former range (countries with records)" if gone else "Native (countries with records or in its published range)" if c["cadd"] else "Native (countries with records)",
                ('<span><i class="in"></i>%s</span>' % ("Invasive" if inv and all(y.get("inv") == "yes" for y in inv) else "Introduced (by people)")) if icodes or ishapes or any(d[2] == "in" for d in dots) else "",
                '<span><i class="un"></i>Record not confirmed</span>' if ucodes else "")) if codes or icodes or ishapes or dots or ucodes else "", view=esc(view or "0 0 1440 720"), sci_attr=esc(sci), id=c["id"],
            sci_q=esc(quote(sci)),
            nplaces_txt=places_txt(c["countries"]) if c["countries"] else "the places", lives="lived" if gone else "lives", safe_hidden=" hidden" if gone else "",
            site_head=site_header("../", "species"), site_foot=site_footer("../"),
            crumb_tax=((' &rsaquo; <a href="family/%s">%s</a>' % (slugify(c["family"]), esc(c["family"]))) if c["family"] else "") + ((' &rsaquo; <a href="genus/%s"><i>%s</i></a>' % (slugify(c["genus"]), esc(c["genus"]))) if c["genus"] and not c["fossil"] else ""),
            author=AUTHOR, venom_cls="v" if c["venom"] else "nv",
            realbtn='<button type="button" class="sl-cb sl-cb-3d sp-realbtn" aria-haspopup="dialog" aria-label="See it in 3D">3D</button><button type="button" class="sl-cb sl-cb-3d sp-anatbtn" aria-haspopup="dialog" aria-description="See its fangs, teeth, glottis, tongue, scales and more, labelled on the 3D model">Anatomy</button>',
            lenattr=len_attr(info),
            mapnote=('<p class="sp-note sp-mapnote">%s</p>' % ("The shaded country is where its fossils were found &ndash; not a living range." if c["fossil"] else
                     ("Shaded countries are those where it was recorded &ndash; it did not live everywhere inside them." if gone else
                      ("Shaded countries are those where SnakeList has records of it (%s) and those its published native range also includes, "
                       "according to The Reptile Database (%s)%s &ndash; it does not live everywhere inside them." % (
                       esc(plist([n for n in c["countries"] if n not in c["cadd"]], 4)), esc(plist([the_country(x) for x in c["cadd"]], 6)), rg_cite) if c["cadd"] and set(c["countries"]) - set(c["cadd"]) else  # v7.07 ranges
                      ("Shaded countries are those its published native range includes, according to The Reptile Database (%s)%s &ndash; it does not live everywhere "
                       "inside them." % (esc(plist([the_country(x) for x in c["cadd"]], 6)), rg_cite)) if c["cadd"] else  # taxo-p21: all from the published range
                      "Shaded countries are those where SnakeList has records of it &ndash; it does not live everywhere inside them, and a country "
                      "with no records is not necessarily outside its range.") + (" Its published distribution also names %s." % esc(plist([the_country(x) for x in pub_missing], 6)) if pub_missing else ""))))
                    if codes or icodes or ishapes or dots or ucodes else '<p class="sp-muted">No range data for this snake yet.</p>')
        if not c["fossil"]:  # p20 country corrections: the removed countries and why, under the map note
            kw["mapnote"] += country_corr_note(R, c["id"], rdb_url) + country_corr_unc_note(c["id"])  # + taxo-p21: not confirmed
        # v6.98: the cards and their contents list (sticky beside them on a computer, a jump menu on a phone - sv.js)
        _cards, _toc = [], []
        # ==== v7.04 pages: STATUS SLOT ====
        # "Where it lives" = the published distribution (pub_html, with its invasive/introduced block from intro_status()/IST)
        # + the map (RANGE_TPL). The status helper is rebuilding that wording/logic: these two calls are kept exactly as they
        # were, only wrapped, so the merge is easy.
        _range_body = '<!-- status-slot:start -->' + pub_html + RANGE_TPL.format(**kw) + '<!-- status-slot:end -->'
        # ==== v7.04 pages: STATUS SLOT end ====
        if not c["fossil"]:
            NS = [(_k, _tl, _h2, (_b if _b is not None else _range_body).replace("@@SV-M3@@", esc(m3 or ""))) for _k, _tl, _h2, _b in NS]
            kw["layout"] = sx_layout(NS, GAPS, rdb_url)
        for _k, _tl, _h2, _b in ([] if not c["fossil"] else NS):
            if _b is None: _b = _range_body
            _b = _b.replace("@@SV-M3@@", esc(m3 or ""))
            _cards.append('<section id="%s" class="sp-sec sv-sec sv-s-%s" aria-labelledby="h-%s"><h2 id="h-%s">%s</h2>%s</section>' % (_k, _k, _k, _k, _h2, _b))
            _toc.append('<li><a href="#%s">%s</a></li>' % (_k, _tl))
        if c["fossil"]: kw["layout"] = ('<div class="sv-layout sx-layout"><nav class="sv-toc sx-toc" aria-label="On this page"><button type="button" class="sv-tocbtn" aria-expanded="false" aria-controls="sv-toclist">'
                        '<span class="sv-toch">On this page</span><span class="sv-tocnow"></span></button><ol class="sv-toclist" id="sv-toclist">%s</ol></nav>'
                        '<div class="sv-secs">%s</div></div>') % ("".join(_toc), "".join(_cards))
        if "@@REAL@@" in kw["actions"]: kw["actions"], kw["realbtn"] = kw["actions"].replace("@@REAL@@", kw["realbtn"]), ""
        page = p18_sources(PAGE.format(**kw), R)  # p18 species: source labels (the pro pages below are built separately)
        # v6.79 (8 Dec 2026): the new species page design (tools/species_pro.py) - only for the species in
        # data/species-pro/enabled.json for now (Eduardo: show five examples before it goes to every species)
        if c["id"] in PRO_ON:
            PD = species_pro.load_json("data/species-pro/%s.json" % c["id"])
            if PD:
                species_pro.ld_extra(ld, PD, url, SITE)
                kw["ld"] = json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")
                head = PAGE[:PAGE.index("{site_head}")].format(**kw).replace('<link rel="stylesheet" href="sp.css">', '<link rel="stylesheet" href="sp.css"><link rel="stylesheet" href="pro.css">', 1).replace('<body class="sp-fg p18">', '<body class="sp-fg sp-pro">', 1)
                _p = c["photo"]
                pro_ctx = {"c": c, "kw": kw, "data": PD, "slugify": slugify, "page_name": page_name, "tile_of": tile_of, "by_id": BY_ID, "by_family": by_family,
                           "photo_html": ph, "auth_short": auth_short if auth else "", "map_q": esc(quote(sci)) if c["countries"] else "",
                           "map_html": MAP_TPL.format(**kw), "size_ruler": size_ruler(c), "m3": m3, "m3_reviewed": bool(mp and not mp.get("auto")),
                           # v7.04 pages: the shared list buttons (with Compare), the video and My sightings & lists
                           "actions_html": sx_actions(c["id"], esc(quote(sci)) if c["countries"] else "", gone=bool(c["extinct"]), real=(
                               '<button type="button" class="sl-cb sl-cb-3d sp-realbtn" aria-haspopup="dialog" aria-label="See it in 3D">3D</button>'
                               '<button type="button" class="sl-cb sl-cb-3d sp-anatbtn" aria-haspopup="dialog" aria-description="See its fangs, teeth, tongue, scales and more, labelled on the 3D model">Anatomy</button>')),
                           "video_html": video_html(VIDEOS[c["id"]], label) if VIDEOS.get(c["id"]) else "",
                           "yours_html": yours_html(c["id"], sci, bool(c["extinct"])),
                           "danger_fn": danger_pro_fn(c, info),  # v7.06 danger helper: the #danger section (tools/species_pro.py)
                           "photo_credit": ('%s and resized. <a href="photo-credits.html#%s">All photo credits</a>.' % (photo_credit(_p), c["id"])) if photo and _p else g_credit or "No openly licensed photo yet."}
                page = (head + kw["site_head"] + "\n" + species_pro.render(pro_ctx) + "\n" + kw["site_foot"] +
                        '\n<script src="sp.js" defer></script><script src="wd.js" defer></script><script src="pro.js" defer></script>\n</body></html>\n')
        if page_name(c) in LIMITED_PAGES:  # seo-species-p24: indexable, but no ads (tools/add_adsense.py reads this)
            page = page.replace('<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">',
                                '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1"><meta name="sl-ads" content="off">', 1)
        pd = dates.get(page_name(c), page, json.dumps([{k: v for k, v in c.items() if not (k == "introduced" and not v)}, info, IST, FI, PB, G, AUTH.get(c["id"]), MODELS.get(c["id"]), [x["id"] for x in rel_g + rel_f], pub_missing, st_rows, cities],
                                                      sort_keys=True, default=lambda o: sorted(map(str, o)) if isinstance(o, (set, frozenset)) else str(o), ensure_ascii=False))
        PAGE_LASTMOD[url] = pd
        if c["fossil"] or c["extinct"]: PAGE_GONE.add(url)
        # seo-p19: the field-guide layout has no #ecology section (habitat is in "Range & habitat", #where): the Quick facts
        # "More" / "See Habitat below" links pointed at nothing on 145 pages
        if 'id="ecology"' not in page and 'id="where"' in page: page = page.replace('href="#ecology"', 'href="#where"')
        page = page.replace(GEN_MARK, fmt_date(pd)).replace(GEN_ISO, pd)
        open("%s/%s.html" % (OUT, page_name(c)), "w", encoding="utf-8").write(page)
        if page_name(c) != c["id"]:  # the old address (and the app's ?sp ids) still lead here
            open("%s/%s.html" % (OUT, c["id"]), "w", encoding="utf-8").write(REDIRECT.format(name=esc(c["name"]), url=url, page=page_name(c)))
        links.append(c)
    # v5.78: a page whose snake's name was corrected ("Mangrove Snak" -> "Mangrove Snake") keeps working at its old address:
    # it becomes a small page that sends you on to the new one (and is never listed in the sitemap)
    _by_id = {c["id"]: c for c in links}
    for _f in os.listdir(OUT):
        if not _f.endswith(".html"): continue
        _stem = _f[:-5]
        for _cid in (_stem[_i + 1:] for _i in range(len(_stem)) if _stem[_i] == "-"):
            _c = _by_id.get(_cid)
            if not _c: continue
            if page_name(_c) != _stem:
                open("%s/%s" % (OUT, _f), "w", encoding="utf-8").write(REDIRECT.format(name=esc(_c["name"]), url=SITE + "species/" + page_name(_c), page=page_name(_c)))
            break
    # an old name taken off the list (tools/remove_cards.py): its page becomes a redirect to the species it is a name of,
    # and a page for a card that is gone with nothing to send you to is removed
    _all_f = [f for f in os.listdir(OUT) if f.endswith(".html")]
    for _old, _to in ALIAS_MAP.items():
        _c = _by_id.get(_to)
        if _c and _old not in _by_id and os.path.exists("%s/%s.html" % (OUT, _old)):
            open("%s/%s.html" % (OUT, _old), "w", encoding="utf-8").write(REDIRECT.format(name=esc(_c["name"]), url=SITE + "species/" + page_name(_c), page=page_name(_c)))
        # D19-CAT: ...and its page under its common name ("horseshoe-pitviper-trimeresurus-strigatus"), which would otherwise stay
        # behind as a stale full page
        if _c and _old not in _by_id:
            for _f in _all_f:
                if _f.endswith("-%s.html" % _old) and _f[:-5] != page_name(_c) and os.path.getsize("%s/%s" % (OUT, _f)) > 3000:
                    open("%s/%s" % (OUT, _f), "w", encoding="utf-8").write(REDIRECT.format(name=esc(_c["name"]), url=SITE + "species/" + page_name(_c), page=page_name(_c)))
    # v6.20 (SEO hygiene): the old names with no species to send you to (tools/remove_cards.py) pointed their canonical at
    # "species/./" - the All species page's real address is "species/"
    for _f in os.listdir(OUT):
        _p = "%s/%s" % (OUT, _f)
        if not _f.endswith(".html") or os.path.getsize(_p) > 3000: continue
        _t = open(_p, encoding="utf-8").read()
        if 'href="%sspecies/./"' % SITE in _t:
            open(_p, "w", encoding="utf-8").write(_t.replace('href="%sspecies/./"' % SITE, 'href="%sspecies/"' % SITE)); HAB_STATS["old_name_canonical_fixed"] += 1
    for _gone in REMOVED_NO_TARGET:
        if _gone not in _by_id and os.path.exists("%s/%s.html" % (OUT, _gone)): os.remove("%s/%s.html" % (OUT, _gone))
        # v5.93: ...and its genus page, when no snake of that genus is left (genus/dinodon.html linked to the removed page)
        _g = _gone.split("-")[0]
        if _gone not in _by_id and not any(k.split("-")[0] == _g for k in _by_id) and os.path.exists("%s/genus/%s.html" % (OUT, _g)): os.remove("%s/genus/%s.html" % (OUT, _g))
    dates.save()
    # the "See states" shapes: one small file per country, fetched only when the button is pressed
    os.makedirs(OUT + "/prov", exist_ok=True)
    for cc in sorted(prov_used):
        with open("%s/prov/%s.json" % (OUT, cc), "w", encoding="utf-8") as fh:
            json.dump({nm: e["d"] for nm, e in region.provinces(cc).items()}, fh, ensure_ascii=False, separators=(",", ":"))
    # the A-Z of every species, by family - one crawlable page linking them all
    fams = sorted(by_family.items(), key=lambda kv: (kv[0] == "", kv[0]))
    cnt = {}
    for c in cards:
        for n in c["countries"]: cnt[n] = cnt.get(n, 0) + (0 if c["fossil"] or c["extinct"] else 1)  # living species, as the country pages count them
    countries = [(n, k) for n, k in sorted(cnt.items()) if slugify(n)]
    fid = lambda f: "f-" + (slugify(f) or "other")
    tools = ('<div class="sx-tools">'
             '<form class="sx-box" role="search" onsubmit="return false"><label for="sx-q">Find a snake</label>'
             '<input id="sx-q" type="search" placeholder="Common or scientific name..." autocomplete="off"><p id="sx-n" class="sp-note" aria-live="polite"></p></form>'
             '<form class="sx-box" id="sx-cf" role="search" action="#by-country" onsubmit="return false"><label for="sx-c">Snakes of a country</label><span class="sx-row">'
             '<input id="sx-c" list="sx-cl" enterkeyhint="go" autocomplete="off"></span>'
             '<datalist id="sx-cl">%s</datalist></form></div>') % "".join('<option value="%s">' % esc(n) for n, k in countries)
    jump = ('<nav class="sx-jump" aria-label="Jump to"><a href="#by-country">By country</a><a href="#by-family">Families</a><a href="#az">A-Z by family</a><a href="recently-described">Recently described</a><a href="category/">Categories</a></nav>'
            '<nav class="sx-chips" aria-label="Families">%s</nav>') % "".join(
        '<a href="#%s">%s <small>%s</small></a>' % (fid(f), esc(f or "Other"), "{:,}".format(len(L))) for f, L in fams)
    hub_lists = ('<section id="by-country"><h2>Snakes by country</h2><ul class="sp-hubs">%s</ul></section>' % "".join(
        '<li><a href="country/%s">%s</a> <small>%s</small></li>' % (slugify(n), esc(n), "{:,}".format(k)) for n, k in countries) +
        '<section id="by-family"><h2>Snake families</h2><ul class="sp-hubs">%s</ul></section>' % "".join(
        '<li><a href="family/%s">%s</a> <small>%s</small></li>' % (slugify(f), esc(f), "{:,}".format(len(L))) for f, L in fams if f))
    import build_categories  # D24-SEOPAGES: the category pages, one link each from the A-Z page
    hub_lists += '<section id="by-category"><h2>Snake categories</h2><ul class="sp-hubs">%s</ul></section>' % "".join(
        '<li><a href="category/%s">%s</a></li>' % (s0, esc(n0)) for s0, n0, d0 in build_categories.CATS)
    # D23-SEEMORE (23 Dec 2026, Eduardo: "each family should have a see more instead of showing hundreds of species or
    # thousands"): a family shows its first AZ_CLIP species (A-Z), then "See more (N)" opens the rest in place ("See less"
    # closes it). Every link stays in the HTML - only html.js hides the rest (.sp-clip/.sp-x, as the species pages' "See all"),
    # so search engines and visitors without JavaScript still get every species; the page's search looks through all of them.
    AZ_CLIP = 15
    def az_family(f, L):
        L = sorted(L, key=lambda x: x["name"].lower()); clip = len(L) > AZ_CLIP + 2  # never hide just one or two
        lis = "".join('<li%s><a href="%s">%s</a>%s</li>' % (' class="sp-x"' if clip and i >= AZ_CLIP else "", page_name(x), esc(x["name"]),
                      (" <i>%s</i>" % esc(x["sci"])) if not x["is_sci"] else "") for i, x in enumerate(L))
        fam_name = esc(f) if f else "other"
        more = ('<button type="button" class="sp-all sx-more" aria-expanded="false" aria-controls="%s-l" aria-label="See %s more %s species" data-all="See more (%s)">See more (%s)</button>'
                % (fid(f), "{:,}".format(len(L) - AZ_CLIP), fam_name, "{:,}".format(len(L) - AZ_CLIP), "{:,}".format(len(L) - AZ_CLIP))) if clip else ""
        return '<section class="sx-fam" id="%s"><h2>%s <small>%s</small></h2><ul class="sp-az%s" id="%s-l">%s</ul>%s</section>' % (
            fid(f), ('<a href="family/%s">%s</a>' % (slugify(f), esc(f))) if f else "Other snakes", "{:,}".format(len(L)),
            " sp-clip" if clip else "", fid(f), lis, more)
    body = '<div id="az">' + "".join(az_family(f, L) for f, L in fams) + \
        '</div><p id="sx-none" class="sp-muted" hidden>No snake matches that name. Try part of the name, or the scientific name.</p>'
    body = tools + jump + hub_lists + body
    cslugs = json.dumps({n: slugify(n) for n, k in countries}, ensure_ascii=False).replace("</", "<\\/")
    open(OUT + "/index.html", "w", encoding="utf-8").write(INDEX.format(taxo=index_taxo_note(cards), n="{:,}".format(len(cards)), nliving="{:,}".format(sum(1 for c in cards if not (c["extinct"] or c["fossil"]))), ngone="{:,}".format(sum(1 for c in cards if c["extinct"] or c["fossil"])), body=body, author=AUTHOR, url=SITE + "species/",
        nfam=len([f for f, L in fams if f]), ncountry="{:,}".format(len(countries)), cslugs=cslugs, appback=APP_BACK_JS + SUGG_JS,
        site_head=site_header("../", "species"), site_foot=site_footer("../", "Every photo belongs to its photographer and is used under the Creative Commons licence they chose, credited with it.")))
    credits_page(cards, esc)
    recent_page(cards, esc, INFO)  # D24-NEWSPECIES
    reg_urls = build_regions.build(cards, by_id, INFO, invasive, iso, harm)
    if os.environ.get("SL_THIN_OUT"):  # D19-THIN
        with open(os.environ["SL_THIN_OUT"], "w") as fh: json.dump(sorted(set(THIN_IDS)), fh)
    out = [SITE + "species/"] + [SITE + "species/" + page_name(c) for c in links if page_name(c) not in THIN_PAGES] + hubs(cards, esc, img_of, invasive) + reg_urls + [SITE + "species/photo-credits.html", SITE + "species/recently-described"]
    # v6.20 content audit: what this build changed or found, for tools/species-content-audit.md
    with open("data/content-audit.json", "w", encoding="utf-8") as fh: json.dump(dict(sorted(HAB_STATS.items())), fh, indent=1)
    return out


def recent_page(cards, esc, INFO=None):
    """species/recently-described.html (D24-NEWSPECIES, 24 Dec 2026, Eduardo: a "Recently Described Snakes" section with the
    description year, a filter by year, and "newly described" kept apart from "newly added to SnakeList" - a species SnakeList
    only added now, or a name change, is not a new discovery). Built only from data SnakeList already keeps: the description
    year (#nf-data "year": the reviewed account's or data/authorities.json authority), data/new-species.json (exact dates,
    publications, the description's own words) and data/taxonomy/names.json ("added": the day a card was added)."""
    nf = json.loads(re.search(r'<script type="application/json" id="nf-data">(.*?)</script>', APP[0], re.S).group(1))
    years = nf.get("year") or {}
    NS = new_species()
    try: TXN = json.load(open(TAXO_FILE, encoding="utf-8")).get("species") or {}
    except (OSError, ValueError): TXN = {}
    INFO = INFO or INFO_ALL[0] or {}
    this_year = datetime.date.today().year
    first = this_year - 2  # "recently described": the last three description years (2024-2026 in 2026)

    def added_of(cid):
        x = NS.get(cid) or {}
        return x.get("addedToSnakeList") or (TXN.get(cid) or {}).get("added") or ""

    def first_sentence(t):
        t = re.sub(r"\*([^*]+)\*", r"\1", re.sub(r"\[\[([^|\]]+\|)?([^\]]+)\]\]", r"\2", t or "")).strip()
        m = re.match(r"(.+?[.!?])(\s|$)", t)
        return (m.group(1) if m else t)[:260]

    rows = []
    for c in cards:
        if c["extinct"] or c["fossil"]: continue
        cid = c["id"]; y = years.get(cid); x = NS.get(cid) or {}
        if x.get("described"): y = int(x["described"][:4])
        add = added_of(cid)
        new_desc = bool(y and y >= first)
        if not new_desc and not add: continue
        info = INFO.get(cid) or {}
        secs = info.get("sections") or {}
        expl = x.get("identification") or (first_sentence((secs.get("overview") or [{}])[0].get("text")) if secs.get("overview") else "") or (
            first_sentence((secs.get("distribution") or [{}])[0].get("text")) if secs.get("distribution") else "")
        pub = x.get("publication") or {}
        if pub.get("journal"):
            pub_t = "%s %s" % (pub["journal"], pub.get("volumePages") or "")
            pub_u = ("https://doi.org/" + pub["doi"]) if pub.get("doi") else pub.get("url") or ""
        else:
            o = (TXN.get(cid) or {}).get("original") or {}
            pub_t, pub_u = (o.get("text") or "").replace("\ufeff", "")[:220], o.get("url") or ""
        # the authority, unless the reference already names the authors (The Reptile Database's original-description text)
        auth = x.get("authority") or ("" if pub_t else (TXN.get(cid) or {}).get("authority") or info.get("authority") or "")
        rows.append({"c": c, "y": y or 0, "date": x.get("described") or "", "add": add, "new": new_desc, "expl": expl, "pub": pub_t.strip(),
                     "pub_u": pub_u, "auth": auth, "rdb": (x.get("taxonomy") or {}).get("inReptileDatabase") is not False, "abstract": x.get("factsFrom") == "abstract"})
    rows.sort(key=lambda r: (0 if r["new"] else 1, -(r["y"] or 0), r["date"] and -int(r["date"].replace("-", "")) or 0, (r["c"]["sci"] if r["c"]["is_sci"] else r["c"]["name"]).lower()))
    n_new = sum(1 for r in rows if r["new"]); n_add = sum(1 for r in rows if r["add"] and not r["new"])
    by_year = {}
    for r in rows:
        if r["new"]: by_year[r["y"]] = by_year.get(r["y"], 0) + 1

    def item(r):
        x = r["c"]; p = x["photo"]
        has = bool(p and len(p) >= 5 and "Illustration" not in p[2])
        nm = x["sci"] if x["is_sci"] else x["name"]
        img = ('<img src="../species-photos/t/%d-%d.webp" alt="Photo of %s" width="540" height="360" loading="lazy" decoding="async">' % (p[0], p[1], esc(nm))
               if has else '<span class="cy-noimg">No photo yet</span>')
        title = ('<strong class="cy-name"><i>%s</i></strong>' % esc(nm)) if x["is_sci"] else ('<strong class="cy-name">%s</strong><i class="cy-sci">%s</i>' % (esc(x["name"]), esc(x["sci"])))
        badges = ('<span class="cy-b rd-new">Described %s</span>' % (esc(fmt_date(r["date"])) if r["date"] else r["y"])) if r["new"] else (
            '<span class="cy-b x">Described %s</span>' % r["y"] if r["y"] else '<span class="cy-b x">Description year not recorded</span>')
        if r["add"]: badges += '<span class="cy-b rd-add">Added to SnakeList %s</span>' % esc(fmt_date(r["add"]))
        if not r["rdb"]: badges += '<span class="cy-b x">Not yet in The Reptile Database</span>'
        where = ", ".join(x["countries"]) or "Range not recorded"
        bits = '<span class="rd-where">%s</span>' % esc(where)
        if r["expl"]: bits += '<span class="rd-expl">%s%s</span>' % (esc(r["expl"]), " (from the abstract)" if r["abstract"] else "")
        if r["auth"] or r["pub"]:
            bits += '<span class="rd-pub">%s%s</span>' % (esc(r["auth"]), (" &middot; " if r["auth"] and r["pub"] else "") + esc(r["pub"]))
        kind = "new" if r["new"] else "added"
        yk = str(r["y"]) if r["y"] and r["y"] >= first else "older"
        return ('<li class="cy-card rd-card" data-kind="%s" data-added="%d" data-y="%s"><a href="%s"><span class="cy-img">%s</span>'
                '<span class="cy-body">%s<span class="cy-meta">%s</span>%s<span class="rd-more">See more info</span></span></a></li>') % (
            kind, 1 if r["add"] else 0, yk, page_name(x), img, title, badges, bits)

    ybtn = "".join('<button type="button" class="rd-f" data-y="%d" aria-pressed="false">%d <small>%d</small></button>' % (y, y, by_year.get(y, 0))
                   for y in range(this_year, first - 1, -1))
    body = """<h1>Recently described snakes</h1>
<p class="rd-lead">Snake species first described by scientists in %(first)d&ndash;%(last)d, and the species SnakeList added recently. A species is <b>newly described</b> when its original scientific description was published in that year. <b>Newly added to SnakeList</b> only means SnakeList did not list it before: many of these were described long ago, and a new name or a move to another genus is not a new discovery.</p>
<ul class="cy-stats" aria-label="At a glance"><li><b>%(n_new)s</b><span>described %(first)d&ndash;%(last)d</span></li><li><b>%(n_add)s</b><span>older species newly added</span></li></ul>
<div class="rd-filters" role="group" aria-label="Show"><button type="button" class="rd-k" data-k="new" aria-pressed="true">Newly described</button><button type="button" class="rd-k" data-k="added" aria-pressed="false">Newly added to SnakeList</button><button type="button" class="rd-k" data-k="all" aria-pressed="false">Both</button></div>
<div class="rd-filters" role="group" aria-label="Description year"><button type="button" class="rd-f" data-y="" aria-pressed="true">Any year</button>%(ybtn)s<button type="button" class="rd-f" data-y="older" aria-pressed="false">Before %(first)d</button></div>
<p class="rd-count" id="rd-count" aria-live="polite"></p>
<ul class="cy-grid" id="rd-grid">%(items)s</ul>
<p class="cy-empty" id="rd-none" hidden>No snake matches these choices.</p>
<p class="sp-note">Description years come from each species&rsquo; authority (the scientists and year that named it) as SnakeList records it; exact dates and publications for the newest species are from their original descriptions. Species marked &ldquo;Not yet in The Reptile Database&rdquo; were added from their peer-reviewed original description before that checklist listed them.</p>""" % {
        "first": first, "last": this_year, "n_new": "{:,}".format(n_new), "n_add": "{:,}".format(n_add), "ybtn": ybtn, "items": "".join(item(r) for r in rows)}
    ld = json.dumps([{"@context": "https://schema.org", "@type": "CollectionPage", "name": "Recently described snakes", "url": SITE + "species/recently-described",
                     "mainEntity": {"@type": "ItemList", "numberOfItems": n_new, "itemListElement": [
                         {"@type": "ListItem", "position": k + 1, "url": SITE + "species/" + page_name(r["c"]), "name": r["c"]["sci"]} for k, r in enumerate([r for r in rows if r["new"]])]}},
                     # seo-species-p24: the visible breadcrumb (SnakeList > All species > Recently described) as structured data
                     {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                         {"@type": "ListItem", "position": 1, "name": "SnakeList", "item": SITE},
                         {"@type": "ListItem", "position": 2, "name": "All species", "item": SITE + "species/"},
                         {"@type": "ListItem", "position": 3, "name": "Recently described", "item": SITE + "species/recently-described"}]}],
                    ensure_ascii=False).replace("</", "<\\/")
    desc = "%s snake species described in %d-%d, with where they live, who described them and when - kept apart from older species SnakeList only added recently." % ("{:,}".format(n_new), first, this_year)
    js = """<script>(function(){var g=document.getElementById('rd-grid'),it=[].slice.call(g.children),K='new',Y='',cnt=document.getElementById('rd-count'),none=document.getElementById('rd-none');
function run(){var n=0;it.forEach(function(e){var k=e.getAttribute('data-kind'),ok=(K==='all'||(K==='new'?k==='new':e.getAttribute('data-added')==='1'))&&(!Y||e.getAttribute('data-y')===Y);e.hidden=!ok;if(ok)n++});cnt.textContent=n+(n===1?' species':' species');none.hidden=n>0}
function wire(sel,set){[].forEach.call(document.querySelectorAll(sel),function(b){b.addEventListener('click',function(){[].forEach.call(document.querySelectorAll(sel),function(o){o.setAttribute('aria-pressed',o===b?'true':'false')});set(b);run()})})}
wire('.rd-k',function(b){K=b.getAttribute('data-k')});wire('.rd-f',function(b){Y=b.getAttribute('data-y')});run()})();</script>"""
    css = ("<style>.rd-lead{max-width:760px}.rd-filters{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}"
           ".rd-k,.rd-f{font:500 14px/1.2 Inter,system-ui,sans-serif;padding:7px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--text);cursor:pointer}"
           ".rd-k[aria-pressed=true],.rd-f[aria-pressed=true]{background:var(--tag);border-color:var(--tagline,var(--line));font-weight:600}"
           ".rd-f small{color:var(--muted);font-weight:400;margin-left:2px}.rd-count{color:var(--muted);font-size:14px;margin:4px 0 10px}"
           ".rd-card .cy-body{gap:4px}.rd-where,.rd-expl,.rd-pub{display:block;font-size:13px;line-height:1.4}.rd-where{font-weight:600}"
           ".rd-pub{color:var(--muted)}.rd-more{display:inline-block;margin-top:6px;font-size:13px;font-weight:600;text-decoration:underline}"
           ".cy-b.rd-new{background:var(--tag);color:var(--text)}.cy-b.rd-add{background:transparent;border:1px solid var(--line);color:var(--muted)}</style>")
    html = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Recently described snakes (%(first)d-%(last)d) | SnakeList</title><meta name="description" content="%(desc)s">
<link rel="canonical" href="%(site)sspecies/recently-described"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="icon" href="../favicon.ico" sizes="any"><link rel="stylesheet" href="sp.css"><link rel="stylesheet" href="country.css"><script src="sl-fx.js" defer></script>
%(css)s<script type="application/ld+json">%(ld)s</script>
</head><body>
%(head)s
<main class="sp-main"><nav class="sp-crumbs" aria-label="Breadcrumb"><a href="../">SnakeList</a> &rsaquo; <a href="./">All species</a> &rsaquo; <span aria-current="page">Recently described</span></nav>
%(body)s
</main>
%(foot)s
%(js)s
</body></html>
""" % {"first": first, "last": this_year, "desc": esc(desc), "site": SITE, "css": css, "ld": ld, "head": site_header("../", "species"), "body": body, "foot": site_footer("../"), "js": js}
    html = html.replace('<link rel="stylesheet" href="sp.css">', FONT_PRELOAD + '<link rel="stylesheet" href="sp.css">' + DS_HEAD, 1)
    open(OUT + "/recently-described.html", "w", encoding="utf-8").write(html)
    return n_new, n_add


def credits_page(cards, esc):
    """species/photo-credits.html: every photo SnakeList shows, with its photographer, its licence
    (linked to the official Creative Commons deed), a link to the original and what SnakeList changed"""
    rows = []
    for c in sorted(cards, key=lambda x: x["name"].lower()):
        p = c.get("photo")
        if not p or "Illustration" in p[2]: continue
        who, _, lic = p[2].rpartition(", ")
        if not who: who, lic = p[2], ""
        orig = src_link(p, "original") or "&ndash;"
        code, ver = LICP.norm(lic)
        if p[4:5] and p[4]: ver = LICP.inat_version(code, ver)[0]
        lab, d = LICP.label(code, ver), LICP.deed(code, ver)
        rows.append('<tr id="%s"><td><a href="%s">%s</a></td><td>%s</td><td>%s</td><td>%s &middot; cropped</td></tr>' % (
            esc(c["id"]), page_name(c), esc(c["name"]), esc(who), ('<a href="%s" rel="license noopener">%s</a>' % (d, esc(lab))) if d else esc(lab), orig))
    # photos-p24 (25 Dec 2026): the species' gallery photos (species-photos/gallery.json, tools/gallery_photos.py and
    # tools/photos_p24_wide.py - iNaturalist, research grade, CC0 / CC BY) are credited here too, one row per photo. A species
    # with no built-in photo leads with its first gallery photo (page hero and app card), so that row carries the species' id
    # (the "all photo credits" links point at #<id>).
    have_row = {c["id"] for c in cards if c.get("photo") and "Illustration" not in c["photo"][2]}
    grows, gsp = [], 0
    for c in sorted(cards, key=lambda x: x["name"].lower()):
        gx = G24.get(c["id"]) if not c.get("fossil") and not c.get("extinct") else None
        if not gx: continue
        gsp += 1
        for k, r in enumerate(gx):
            lead = k == 0 and c["id"] not in have_row
            lab, d = ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/") if r[5] else ("CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/")
            grows.append('<tr id="%s"><td><a href="%s">%s</a>%s</td><td>%s</td><td><a href="%s" rel="license noopener">%s</a></td><td><a href="https://www.inaturalist.org/photos/%d" rel="noopener">iNaturalist photo</a> &middot; %s</td></tr>' % (
                esc(c["id"]) if lead else "g%d" % r[0], page_name(c), esc(c["name"]), " &middot; %d of %d" % (k + 1, len(gx)) if len(gx) > 1 else "",
                esc(r[4] or "iNaturalist user"), d, lab, r[0], "cropped on the card and page, resized in the gallery" if lead else "resized"))
    fam = json.loads(re.search(r'<script type="application/json" id="family-photos">(.*?)</script>', APP[0], re.S).group(1))
    frows = []
    for f, v in sorted(fam.items()):
        b = re.sub(r"^\(c\)\s*", "", v.get("by", "")).replace(", via iNaturalist", "")
        who, _, lic = b.rpartition(", ")
        frows.append('<tr><td>%s</td><td>%s</td><td>%s</td></tr>' % (esc(f), esc(who or b), lic_link(lic)))
    ill = sum(1 for c in cards if c.get("photo") and "Illustration" in c["photo"][2])
    # (p25) the place photos at the top of country, region and city pages (data/place-photos.json, tools/place_photos.py):
    # Wikimedia Commons files shown straight from Wikimedia's own servers; one row per file, with the pages that show it
    prows, ppages = [], 0
    try: PPH = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "place-photos.json"), encoding="utf-8"))
    except Exception: PPH = {}
    byf = {}
    for k, e in sorted(PPH.items()):
        ppages += 1; byf.setdefault(e["commons"], [e, []])[1].append(k)
    for f, (e, ks) in sorted(byf.items(), key=lambda x: x[1][1][0]):
        own = [k for k in ks if PPH[k]["own"]]
        first = (own or ks)[0]
        what = e.get("shows") or PPH[first]["of"]
        more = len(ks) - 1
        lic = ('<a href="%s" rel="license noopener">%s</a>' % (esc(e["licence_url"]), esc(e["licence"]))) if e.get("licence_url") else esc(e["licence"])
        prows.append('<tr id="pl-%s"><td><a href="%s">%s</a>%s</td><td>%s</td><td>%s</td><td><a href="%s" rel="noopener">%s</a> &middot; cropped to fit</td></tr>' % (
            esc(first.replace("/", "-")), esc(first), esc(what), (" <small>+ %d more page%s</small>" % (more, "" if more == 1 else "s")) if more else "",
            esc(e["author"]), lic, esc(e["source"]), esc(f[5:] if len(f) < 70 else f[5:62] + "...")))
    html = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Photo credits | SnakeList</title><meta name="description" content="Who took every snake photo on SnakeList, and the Creative Commons licence each one is used under.">
<link rel="canonical" href="%sspecies/photo-credits.html"><meta name="robots" content="index,follow"><link rel="icon" href="../favicon.ico" sizes="any"><link rel="stylesheet" href="sp.css"><script src="sl-fx.js" defer></script>
<style>.pc-wrap{overflow-x:auto}.pc{border-collapse:collapse;width:100%%;font-size:14px}.pc th,.pc td{text-align:left;padding:6px 10px;border-bottom:1px solid var(--line);vertical-align:top}
.pc th{font-weight:600;position:sticky;top:0;background:var(--bg)}.pc tr:target{background:var(--tag)}.pc-q{width:100%%;max-width:420px;font:inherit;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--text)}</style>
</head><body>
%s
<main class="sp-main"><nav class="sp-crumbs" aria-label="Breadcrumb"><a href="../">SnakeList</a> &rsaquo; <a href="./">All species</a> &rsaquo; <span aria-current="page">Photo credits</span></nav>
<h1>Photo credits</h1>
<p>Every snake photo on SnakeList was taken by the person named below and is used under the Creative Commons licence <em>they</em> chose for it. SnakeList does not own these photos and is not endorsed by their photographers.</p>
<p>Photos from iNaturalist are shown only when their photographer chose <b>CC0</b> or <b>CC BY</b> (iNaturalist links these to the CC0 1.0 and CC BY 4.0 deeds). %s other photos SnakeList had are not shown, because their licence does not allow it (for example &ldquo;non-commercial&rdquo; or &ldquo;share-alike&rdquo;); those species show &ldquo;No openly licensed photo yet&rdquo; until an openly licensed photo or the photographer&rsquo;s permission is found.</p>
<p>To fit SnakeList, each photo is <b>cropped and resized</b>; nothing else about it is changed. The &ldquo;original&rdquo; link opens the photo as the photographer shared it (on iNaturalist, where each of these photos has its own page and licence).</p>
<p>Photos marked &ldquo;No Derivatives&rdquo; (ND) are not used, because cropping counts as changing a photo. The %s fossil snakes are shown with SnakeList&rsquo;s own illustrations, as no photo of them can exist.</p>
<p class="sp-note">If you took one of these photos and want the credit changed or the photo removed, contact SnakeList through the <a href="../about.html">About creator</a> page and it will be done.</p>
<h2>Snake photos (%s)</h2>
<p><label for="pc-q">Find a snake or photographer</label><br><input id="pc-q" class="pc-q" type="search" autocomplete="off"></p>
<div class="pc-wrap"><table class="pc" id="pc-t"><thead><tr><th>Snake</th><th>Photographer</th><th>Licence</th><th>Photo</th></tr></thead><tbody>%s</tbody></table></div>
<h2 id="gallery">Gallery photos (%s photos of %s snakes)</h2>
<p>The extra photos in each snake&rsquo;s gallery (its species page and the app&rsquo;s photo viewer): research-grade iNaturalist observations whose photographer chose <b>CC0</b> or <b>CC BY</b> for that photo, matched to the species by iNaturalist taxon. They are shown from iNaturalist&rsquo;s own open-data copies, resized. A snake with no other photo leads with the first of them, on its card and its page.</p>
<div class="pc-wrap"><table class="pc" id="pc-g"><thead><tr><th>Snake</th><th>Photographer</th><th>Licence</th><th>Photo</th></tr></thead><tbody>%s</tbody></table></div>
<h2>Family pictures (%s)</h2>
<div class="pc-wrap"><table class="pc"><thead><tr><th>Family</th><th>Photographer</th><th>Licence</th></tr></thead><tbody>%s</tbody></table></div>
<h2 id="places">Place photos (%s photos on %s country, region and city pages)</h2>
<p>The photo at the top of each country, region and city page is a file on <b>Wikimedia Commons</b>: the image Wikidata gives for that place (or, where that was unusable, for a national park, mountain or capital in it, or for the broader place it belongs to &ndash; the page says which). Only public domain, CC0, CC BY and CC BY-SA files are used, each credited with its author and licence as Commons gives them. The photos are shown straight from Wikimedia&rsquo;s own servers (thumb.wikimedia.org / upload.wikimedia.org), cropped to fit the page; nothing else is changed. A CC BY-SA photo stays under its own licence.</p>
<div class="pc-wrap"><table class="pc" id="pc-p"><thead><tr><th>Place page</th><th>Author</th><th>Licence</th><th>File on Wikimedia Commons</th></tr></thead><tbody>%s</tbody></table></div>
</main>
%s
<script>(function(){var q=document.getElementById('pc-q'),r=[].slice.call(document.querySelectorAll('#pc-t tbody tr, #pc-g tbody tr, #pc-p tbody tr')),t;r.forEach(function(e){e._t=e.textContent.toLowerCase()});
q.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){var v=q.value.trim().toLowerCase();r.forEach(function(e){e.hidden=v&&e._t.indexOf(v)<0})},120)})})();</script>
</body></html>
""" % (SITE, site_header("../", "species"), "{:,}".format(len(HIDDEN_PHOTOS)), ill, "{:,}".format(len(rows)), "".join(rows), "{:,}".format(len(grows)), "{:,}".format(gsp), "".join(grows), len(frows), "".join(frows), "{:,}".format(len(prows)), "{:,}".format(ppages), "".join(prows), site_footer("../"))
    html = html.replace('<link rel="stylesheet" href="sp.css">', FONT_PRELOAD + '<link rel="stylesheet" href="sp.css">' + DS_HEAD, 1)  # (the design preview; v7.06 pages2: + font preload)
    open(OUT + "/photo-credits.html", "w", encoding="utf-8").write(html)


# ---- recently described species (data/new-species.json, see tools/new_species.py) -----------------------------------
NEWSP_FILE = "data/new-species.json"
_NEWSP = []
NEWSP_LIC = {"CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/", "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
             "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-NC 4.0": "https://creativecommons.org/licenses/by-nc/4.0/"}


def new_species():
    """{id: entry} from data/new-species.json (only entries with a real YYYY-MM-DD "described" date)"""
    if not _NEWSP:
        try: d = json.load(open(NEWSP_FILE, encoding="utf-8"))
        except (OSError, ValueError): d = {}
        ok = {}
        for x in d.get("species") or []:
            dd = x.get("described")
            if isinstance(dd, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", dd):
                try: datetime.date.fromisoformat(dd); ok[x.get("id")] = x
                except ValueError: pass
        _NEWSP.append(ok)
    return _NEWSP[0]


def new_species_html(sid, esc):
    """a species page's "Scientifically described in <year>" box: the year and a link to the original publication, the
    distribution and identification the description gives, and its photo with credit and licence - each only when
    data/new-species.json has it (nothing is filled in). The "New species" tag hides itself 12 months after the date."""
    x = new_species().get(sid)
    if not x: return ""
    d = datetime.date.fromisoformat(x["described"])
    try: until = d.replace(year=d.year + 1)
    except ValueError: until = d.replace(year=d.year + 1, day=28)  # (29 February)
    pub = x.get("publication") or {}
    doi = (pub.get("doi") or "").strip()
    link = ("https://doi.org/" + doi) if doi else (pub.get("url") or "")
    who = (" by %s" % esc(re.sub(r",?\s*\d{4}\s*\)?$", "", x["authority"]).strip("( "))) if x.get("authority") else ""
    cite = ", ".join(esc(t) for t in [pub.get("title"), pub.get("journal")] if t)
    h = ('<section class="sp-newsp" aria-labelledby="sp-newsp-h" data-until="%s"><p class="sp-newsp-tag">New species</p>'
         '<h2 id="sp-newsp-h">Scientifically described in %d</h2><p>First described%s on %s%s.</p>') % (
        until.isoformat(), d.year, who, esc(fmt_date(x["described"])), (" in <cite>%s</cite>" % cite) if cite else "")
    if link:
        h += '<p><a class="sp-newsp-link" href="%s" rel="noopener">Read the original description%s</a></p>' % (esc(link), (" (doi:%s)" % esc(doi)) if doi else "")
    tx = x.get("taxonomy") or {}
    if tx.get("inReptileDatabase") is False:  # D24-NEWSPECIES: added from its checked original description alone
        h += ('<p class="sp-newsp-rdb"><b>Described %d &mdash; not yet in The Reptile Database.</b> SnakeList lists it from its peer-reviewed '
              'original description (%s%s%s)%s.</p>') % (d.year, esc(re.sub(r",?\s*\d{4}\s*\)?$", "", x.get("authority") or "").strip("( ")),
              (" %d" % d.year), (", <cite>%s</cite> %s" % (esc(pub["journal"]), esc(pub.get("volumePages") or ""))) if pub.get("journal") else "",
              ("; checked against The Reptile Database on %s" % esc(fmt_date(tx["reptileDatabaseChecked"]))) if tx.get("reptileDatabaseChecked") else "")
    elif tx.get("source"):
        h += '<p class="sp-newsp-src">Taxonomy checked with %s.</p>' % (('<a href="%s" rel="noopener">%s</a>' % (esc(tx["url"]), esc(tx["source"]))) if tx.get("url") else esc(tx["source"]))
    if x.get("commonName") and x.get("commonNameSource"):
        h += '<p>English name %s: <b>%s</b>.</p>' % (esc(x["commonNameSource"]), esc(x["commonName"]))
    if x.get("factsFrom") == "abstract":
        h += '<p class="sp-newsp-src">The full article could not be read, so the facts below come only from the publisher&rsquo;s abstract.</p>'
    al = x.get("alsoListedAs") or {}
    if al.get("name"):
        h += '<p>Also listed as <i>%s</i>%s.</p>' % (esc(al["name"]), (" by " + esc(al["source"])) if al.get("source") else "")
    for k, lab in (("distribution", "Where it lives"), ("habitat", "Habitat"), ("typeLocality", "Where it was first found"),
                   ("identification", "How to recognise it")):
        if x.get(k): h += '<h3>%s</h3><p>%s</p>' % (lab, esc(x[k]))
    ph = x.get("photo") or {}
    src = ph.get("file") or ph.get("url")  # SnakeList's own copy of the figure (species-photos/new-species/)
    if src and ph.get("credit") and ph.get("licence"):
        if ph.get("file"): src = "../" + ph["file"]
        lu = ph.get("licence_url") or NEWSP_LIC.get(ph["licence"])
        lic = ('<a href="%s" rel="noopener license">%s</a>' % (esc(lu), esc(ph["licence"]))) if lu else esc(ph["licence"])
        what = ph.get("label") or ("Type specimen (preserved)" if ph.get("typeSpecimen") else ("In life" if ph.get("alive") is True else "Photo"))
        page = ph.get("pageUrl") or ph.get("source")
        h += ('<figure class="sp-newsp-fig"><img src="%s" alt="%s: %s, from the original description" loading="lazy" decoding="async">'
              '<figcaption><b>%s</b>, from the original description. Credit: %s &middot; %s%s</figcaption></figure>' % (
            esc(src), esc(x.get("sci") or ""), esc(what.lower()), esc(what), esc(ph["credit"]), lic,
            (' &middot; <a href="%s" rel="noopener">source</a>' % esc(page)) if page else ""))
    elif ph.get("status") == "none" and ph.get("why"):
        h += '<p class="sp-newsp-src">No openly licensed photo yet: %s</p>' % esc(ph["why"])
    h += '<p><a class="sp-newsp-link" href="recently-described">All recently described snakes</a></p>'
    h += ("<script>(function(){var s=document.currentScript.parentNode,u=s.getAttribute('data-until');"
          "if(u&&new Date().toISOString().slice(0,10)>=u)s.querySelector('.sp-newsp-tag').hidden=true})()</script></section>")
    return h


def index_taxo_note(cards):
    """D19-CAT: the A-Z page says which checklist the living species follow, with its date and total, counted from the cards"""
    T = load_json(TAXO_FILE) or {}
    snap = load_json(T.get("snapshot_file") or "") if T.get("snapshot_file") else {}
    if not snap.get("species"): return ""
    names = set(r["name"] for r in snap["species"])
    liv = [c for c in cards if not (c["extinct"] or c["fossil"])]
    on = sum(1 for c in liv if c["sci"] in names)
    return ('<p class="sp-muted sp-taxo">Living species follow <a href="https://reptile-database.reptarium.cz/" rel="noopener">The Reptile Database</a> '
            '(checklist of %s, which lists %s snakes; October 2026 statistics). %s of SnakeList&rsquo;s %s living species are names on that list%s.</p>') % (
        fmt_date(snap["date"]), "{:,}".format(snap["total"]), "{:,}".format(on), "{:,}".format(len(liv)),
        "" if on == len(liv) else "; the other %s are kept while their names are reviewed" % "{:,}".format(len(liv) - on))


def taxo_note(c, sci, TX, TAXN, snap, esc):
    """D19-CAT: where SnakeList's name for a living species comes from - The Reptile Database's dated checklist - and the
    name SnakeList showed before, or the names merged into it (data/taxonomy/names.json, tools/taxonomy_sync.py)"""
    if c["fossil"] or c["extinct"] or not TAXN.get("date"): return ""
    d = fmt_date(TAXN["date"]); tot = "{:,}".format(TAXN["rdb_total"]) if TAXN.get("rdb_total") else ""
    url = TX.get("url") or "https://reptile-database.reptarium.cz/"
    if not snap or sci in snap:
        t = 'Taxonomy: <a href="%s" rel="noopener">The Reptile Database</a>, checklist of %s%s.' % (esc(url), d, (" (%s snake species, October 2026 statistics)" % tot) if tot else "")
    else:
        t = ('Taxonomy: <a href="https://reptile-database.reptarium.cz/" rel="noopener">The Reptile Database</a>&rsquo;s checklist of %s does not list '
             '<i>%s</i> as a species; SnakeList keeps it while that is reviewed.') % (d, esc(sci))
    if TX.get("formerly"): t += " Listed in SnakeList before as %s." % ", ".join("<i>%s</i>" % esc(x) for x in TX["formerly"])
    if TX.get("merged"): t += " SnakeList&rsquo;s former card%s for %s %s merged into this one." % ("s" if len(TX["merged"]) > 1 else "", ", ".join("<i>%s</i>" % esc(x) for x in TX["merged"]), "were" if len(TX["merged"]) > 1 else "was")
    if TX.get("added"): t += " Added to SnakeList on %s." % fmt_date(TX["added"])
    return '<p class="sp-note sp-taxo">%s</p>' % t


def size_class(c, info):
    """v4.81: Small / Medium / Large-sized, from a typical adult length (under 50 cm, up to 1.5 m, over 1.5 m):
    the reviewed account's adult length, a hand-made 3D model's length, a fossil's estimate, or else the
    typical adult length of its genus (tools/auto_models.py). None when SnakeList has no length for it."""
    import build_regions
    L, how = None, ""
    lm = build_regions.length_m(info) if info else None
    if lm:
        L = (lm[0] + lm[1]) / 2
    else:
        p = MODELS.get(c["id"]) or {}
        a = p.get("auto")
        if a is None and p.get("length"):
            L = p["length"]
        elif a and "l" not in (a.get("x") or ""):
            L = a.get("L")
        else:
            try:
                import auto_models
                L = auto_models.GENUS_LEN.get((c.get("genus") or "").lower())
                how = "genus"
            except Exception:
                L = None
    if not L: return None
    return ("Small" if L < 0.5 else "Medium" if L <= 1.5 else "Large"), L, how


def fmt_len(L):
    return ("%d cm" % round(L * 100)) if L < 1 else ("%s m" % ("%.1f" % L).rstrip("0").rstrip("."))


# v6.20 (content audit): what a sourced length statement measures. The accounts' length facts mix typical adults
# ("Usually 60-90 cm"), averages ("About 1.2 m on average") and maxima ("Up to about 2 m", "record 1.9 m"), so the
# key fact's label now says which of them it gives, instead of one "Adult length" label for all of them.
_LEN_MAX = re.compile(r"^(?:up to|record|maximum|verified maximum|rarely|large ones|the longest|longest|occasionally|sometimes|can grow|"
                      r"large males|the largest|largest)\b|\brecord\b|\bmaximum\b|\blongest\b|\brarely\b|\bup to\b", re.I)
def _words(t): return set(re.findall(r"[a-z]{4,}", plain(t).lower()))
def said_before(t, others, k=0.75):
    """True when most of t's words are already in one of the other texts (a summary saying a paragraph again)"""
    w = _words(t)
    return bool(w) and any(len(w & _words(o)) >= k * len(w) for o in others)
def length_kind(text):
    """the set of things a length fact gives: 'typ' (typical adults), 'avg' (an average), 'max' (a maximum or record),
    'est' (an estimate from fossils) and 'claim' (a popular claim the account itself doubts)"""
    t = re.sub(r"^\s*(small|tiny|slender|long and slender|small and slender)\s*[:;,]\s*", "", text or "", flags=re.I)
    kinds = set()
    if re.search(r"estimated|estimate", t, re.I): kinds.add("est")
    if re.search(r"popular sources|such sizes are rare", t, re.I): kinds.add("claim")
    for cl in re.split(r";|,\s*(?=(?:rarely|up to|record|maximum|sometimes|occasionally)\b)", t):
        cl = cl.strip()
        if not re.search(r"\d", cl): continue
        if re.match(r"(?:adults\s+)?(?:usually|most|commonly|typically|often)\b", cl, re.I): kinds.add("typ")
        elif _LEN_MAX.search(cl): kinds.add("max")
        elif re.search(r"average", cl, re.I): kinds.add("avg")
        else: kinds.add("typ")
    return kinds
def length_label(text, fossil=False):
    k = length_kind(text)
    if fossil or "est" in k: return "Estimated length"
    if "claim" in k: return "Reported length"
    if k == {"max"}: return "Maximum length"
    if k == {"avg"}: return "Average adult length"
    if k == {"avg", "max"}: return "Average and maximum length"
    if k == {"typ", "max"} or k == {"typ", "avg", "max"}: return "Typical and maximum length"
    if k == {"typ", "avg"}: return "Typical adult length"
    return "Typical adult length" if k == {"typ"} else "Adult length"
NO_SRC = "SnakeList doesn&rsquo;t have a verified source for this yet"
NO_SRC_TXT = "SnakeList doesn't have a verified source for this yet"
def venom_text(c, hm):
    """one wording for venom and safety, used by the key facts, the tags and the 3D panel (v6.20 content audit):
    'harmful' in SnakeList's data is a whole group (elapids, vipers...) or a listed genus/species - so a venomous one
    'can be' dangerous rather than 'is'; a mildly venomous one has no serious bites in SnakeList's records (it is not
    a proven absence)"""
    # v7.06 pages2: from the species' Danger to humans category (data/danger.json), so it never contradicts the #danger section
    k, vl = dg_cat(c), venom_label(c)
    if c["venom"]:
        if k == "medical": return "Venomous &ndash; medically significant venom"
        if vl == "Mildly venomous":
            return ("Mildly venomous &ndash; can cause injury" if k == "injury" else
                    "Mildly venomous &ndash; SnakeList has no record of serious bites to people")
        return "Venomous &ndash; not enough clinical information to say how dangerous; treat any bite as potentially serious"
    if k == "injury": return "Not venomous &ndash; but it can injure people"
    if k == "low": return "Not venomous &ndash; low risk to people, though it can still bite"
    return "Not venomous &ndash; not enough information to say how dangerous it is to people"


def len_attr(info):
    """a species page's sourced adult length, for the size picture in "Explore in 3D" (photos tab):
    data-lenlo/-hi in metres, the account's own words and its first source (none without an account)"""
    import build_regions
    lm = build_regions.length_m(info)
    if not lm: return ""
    f = info["facts"]["length"]; s = (info.get("sources") or {}).get((f.get("src") or [""])[0], {})
    e = lambda t: H.escape(str(t), quote=True)
    return ' data-lenlo="%g" data-lenhi="%g" data-lentxt="%s"%s' % (lm[0], lm[1], e(plain(f["text"])),
                                                              (' data-lensrc="%s"' % e("%s|%s" % (s.get("publisher") or s.get("title", ""), s.get("url", "")))) if s else "")


INFO_ALL = [{}]  # the reviewed species accounts, for the genus pages' comparison table


def genus_compare(L, info, esc):
    """a genus page's species side by side: venom, where recorded, and the reviewed adult length"""
    import build_regions
    rows = []
    for x in L:
        f = ((info.get(x["id"]) or {}).get("facts") or {}).get("length")
        conts = sorted(set(x["continents"]))
        rows.append('<tr><td><a href="../%s">%s</a>%s</td><td>%s</td><td>%s%s</td><td>%s</td></tr>' % (
            page_name(x), esc(x["sci"] if x["is_sci"] else x["name"]), "" if x["is_sci"] else " <small><i>%s</i></small>" % esc(x["sci"]),
            venom_label(x), esc(build_regions.count_places(set(x["countries"])) or "No country recorded"),
            (" <small>(%s)</small>" % esc(", ".join(conts))) if conts else "", esc(plain(f["text"])) if f else '<small>No reviewed account yet</small>'))
    tbl = ('<div class="cy-cmp-wrap"><table class="cy-cmp"><thead><tr><th scope="col">Species</th><th scope="col">Venom</th><th scope="col">Recorded in</th>'
           '<th scope="col">Adult length (reviewed accounts)</th></tr></thead><tbody>%s</tbody></table></div>') % "".join(rows)
    if len(L) > 25: tbl = '<details><summary>Show the table of all %d species</summary>%s</details>' % (len(L), tbl)
    return ('<section class="cy-sec" id="compare" aria-labelledby="cy-cmp-h"><h2 id="cy-cmp-h">Compare its species</h2>'
            '<p class="cy-note">Its living species side by side. Lengths come only from SnakeList&rsquo;s reviewed, sourced accounts; the others are left blank rather than guessed.</p>%s</section>') % tbl


def hubs(cards, esc, img_of, invasive=None):
    """crawlable landing pages - snakes of each country, each family, each genus - linking to the species pages"""
    import build_regions
    INFO_ALL[0] = load_info({c["id"]: c for c in cards})
    groups = {"country": {}, "family": {}, "genus": {}}
    for c in cards:
        for n in c["countries"]: groups["country"].setdefault(n, []).append(c)
        if c["family"]: groups["family"].setdefault(c["family"], []).append(c)
        if c["genus"]: groups["genus"].setdefault(c["genus"], []).append(c)
    urls = []
    for kind, G in groups.items():
        os.makedirs(OUT + "/" + kind, exist_ok=True)
        if kind == "country":  # the redesigned country pages (country_page below) and the country picker's list
            open(OUT + "/country.css", "w", encoding="utf-8").write(theme_css(fr_stack(COUNTRY_CSS + build_regions.REGION_CSS + DS_OVR_COUNTRY + CB_CSS)))
            open(OUT + "/country.js", "w", encoding="utf-8").write(DS_PAGE_JS + APP_BACK_JS + COUNTRY_JS + build_regions.PLIST_JS + "\n" + build_regions.DD_JS + "\n" + SUGG_JS + "\n" + FX_JS + "\n" + open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sightings", "recent.js"), encoding="utf-8").read())  # sightings-p25
            with open(OUT + "/countries.json", "w", encoding="utf-8") as fh:
                json.dump({n: slugify(n) for n in sorted(G) if slugify(n)}, fh, ensure_ascii=False, separators=(",", ":"))
            for name, L in G.items():
                slug = slugify(name)
                if not slug: continue
                open("%s/country/%s.html" % (OUT, slug), "w", encoding="utf-8").write(
                    country_page(name, L, {"_cards": cards}, invasive or {}, esc, slug))
                urls.append(SITE + "species/country/%s" % slug)
            # a country page from an earlier build whose country no longer has a species: still a
            # working page (it may be linked or bookmarked), now saying plainly that none are listed
            done = {slugify(n) for n in G}
            for f in os.listdir(OUT + "/country"):
                if not f.endswith(".html") or f[:-5] in done: continue
                old = open("%s/country/%s" % (OUT, f), encoding="utf-8").read()
                m = re.search(r"<title>Snakes of ([^:<|]+?)(?::| \|)", old)
                if m: open("%s/country/%s" % (OUT, f), "w", encoding="utf-8").write(
                    country_page(H.unescape(m.group(1).strip()), [], {"_cards": cards}, invasive or {}, esc, f[:-5]))
            continue
        open(OUT + "/country.css", "w", encoding="utf-8").write(theme_css(fr_stack(COUNTRY_CSS + build_regions.REGION_CSS + DS_OVR_COUNTRY + CB_CSS)))
        open(OUT + "/country.js", "w", encoding="utf-8").write(DS_PAGE_JS + APP_BACK_JS + COUNTRY_JS + build_regions.PLIST_JS + "\n" + build_regions.DD_JS + "\n" + SUGG_JS + "\n" + FX_JS + "\n" + open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sightings", "recent.js"), encoding="utf-8").read())  # sightings-p25
        for name, L in G.items():
            slug = slugify(name)
            if not slug: continue
            open("%s/%s/%s.html" % (OUT, kind, slug), "w", encoding="utf-8").write(country_page(name, L, {"_cards": cards}, invasive or {}, esc, slug, kind))
            urls.append(SITE + "species/%s/%s" % (kind, slug))
        # v6.20 (SEO hygiene): a genus or family page from an earlier build whose name SnakeList no longer uses (Alecto,
        # Hurria, Trigonocephalus...) stayed indexable, out of the sitemap, listing species pages that are now redirects.
        # It becomes a small no-index page that sends you to All species, as the old species names do.
        done = {slugify(n) for n in G}
        for f in sorted(os.listdir(OUT + "/" + kind)):
            if not f.endswith(".html") or f[:-5] in done: continue
            old = open("%s/%s/%s" % (OUT, kind, f), encoding="utf-8").read()
            if 'name="robots" content="noindex' in old: continue
            m = re.search(r"<title>(.*?)(?: snakes)?(?::| \|)", old)
            nm0 = H.unescape(m.group(1)).strip() if m else f[:-5].capitalize()
            open("%s/%s/%s" % (OUT, kind, f), "w", encoding="utf-8").write(
                '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>%s</title><meta name="robots" content="noindex">\n'
                '<link rel="canonical" href="%sspecies/"><meta http-equiv="refresh" content="0; url=../">\n'
                '<script>location.replace("../")</script></head><body><p>%s is a %s name SnakeList no longer uses. <a href="../">See all snakes</a></p></body></html>\n' % (
                    esc(nm0), SITE, esc(nm0), kind))
            HAB_STATS["stale_%s_pages_redirected" % kind] += 1
    # the lists of every country and family, so each hub is one link from the A-Z page
    return urls


import species_pro  # (tools/species_pro.py: the new species page design, v6.79)
# ==== v7.04 pages: species page actions, video, "My sightings & lists" and the grouped layout ====
# (12 Dec 2026, Eduardo: "in the pages it should let you do the same stuff for the species like want to see, favourite, etc",
# "make there be in pages to see a video of that snake (a real video)", professional species pages). Used by pages() for every
# living species and by tools/species_pro.py for the "pro" examples. The buttons are links into the app (what happens when the
# page cannot save) that sp.js (SX_ACT_JS) turns into real toggles of the app's own lists on this device.
from urllib.parse import quote as _sx_quote
SX_ICON = {
    "fav": '<svg class="sx-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.6 13A4.7 4.7 0 0 1 11.3 6.4l.7.7.7-.7A4.7 4.7 0 0 1 19.4 13Z"/></svg>',
    "follow": '<svg class="sx-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 1.8H4.4ZM10 20.5a2.2 2.2 0 0 0 4 0"/></svg>',
    "sight": '<svg class="sx-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></svg>',
    "cmp": '<svg class="sx-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16M16 4v16M4 8h4M16 16h4"/></svg>',
}


def sx_actions(sid, map_q, gone=False, real="@@REAL@@"):
    """the hero's buttons: what you do with this snake (main row) and where you can go with it (second row)"""
    e = H.escape(sid, quote=True)
    main = ""
    if not gone:
        main += ('<a class="sl-cb sl-cb-seen sx-act" data-act="seen" data-sp="%s" href="../?sp=%s&amp;do=seen" role="button" aria-pressed="false">'
                 '<span class="lbl-mark">Mark Seen</span><span class="lbl-seen"><span aria-hidden="true">&#10003;</span> Seen</span></a>') % (e, e)
    main += ('<a class="sx-tog sx-act" data-act="fav" data-sp="%s" href="../?sp=%s" role="button" aria-pressed="false">%s<span class="sx-off">Favourite</span><span class="sx-on">Favourite</span></a>'
             '<a class="sx-tog sx-act" data-act="follow" data-sp="%s" href="../?sp=%s&amp;do=follow" role="button" aria-pressed="false">%s<span class="sx-off">Follow</span><span class="sx-on">Following</span></a>') % (
        e, e, SX_ICON["fav"], e, e, SX_ICON["follow"])
    if not gone:
        main += '<a class="sx-tog sx-sight" href="../?sp=%s&amp;do=sighting">%s<span>Add sighting</span></a>' % (e, SX_ICON["sight"])
    sub = ('<a class="sl-cb sl-cb-more" href="../?map=%s">View on map</a>' % map_q) if map_q else ""
    sub += real
    sub += '<a class="sx-cmp" href="../?vs=%s">%s<span>Compare</span></a>' % (e, SX_ICON["cmp"])
    return ('<div class="sx-acts" data-sp="%s"><div class="sx-acts-main" role="group" aria-label="Your lists">%s</div>'
            '<div class="sx-acts-sub">%s</div><p class="sx-say" role="status" aria-live="polite"></p></div>') % (e, main, sub)


def yours_html(sid, sci, gone=False):
    """My sightings & lists: what this device's SnakeList has for it (filled in by sp.js), the same toggles, and the private sightings"""
    e = H.escape(sid, quote=True)
    want = ('<a class="sl-cb sl-cb-want sx-act" data-act="want" data-sp="%s" href="../?sp=%s&amp;do=want" role="button" aria-pressed="false">'
            '<span class="wish-off"><span aria-hidden="true">&#9734;</span> Want to see</span><span class="wish-on"><span aria-hidden="true">&#9733;</span> Want to see</span></a>') % (e, e)
    return ('<div class="sx-yours" data-sp="%s"><p class="sx-ystate" aria-live="polite">Open this page in the browser where you use SnakeList to see your lists here.</p>'
            '<div class="sx-acts-main sx-yacts">%s%s%s</div>'
            '<p class="sv-acts">%s<a class="sl-cb" href="../?sp=%s">Your sightings in SnakeList</a>'
            '<a class="sl-cb" href="https://www.inaturalist.org/taxa/search?q=%s" rel="noopener">Public records on iNaturalist</a></p>'
            '<p class="sp-note">Your lists and sightings are private: they are kept in SnakeList on this device (or in your account when you are signed in), '
            'and this page only reads them on your screen &ndash; they are never shown to anyone else.</p></div>') % (
        e, "" if gone else ('<a class="sl-cb sl-cb-seen sx-act" data-act="seen" data-sp="%s" href="../?sp=%s&amp;do=seen" role="button" aria-pressed="false">'
                            '<span class="lbl-mark">Mark Seen</span><span class="lbl-seen"><span aria-hidden="true">&#10003;</span> Seen</span></a>') % (e, e),
        "" if gone else want,
        ('<a class="sx-tog sx-act" data-act="fav" data-sp="%s" href="../?sp=%s" role="button" aria-pressed="false">%s<span class="sx-off">Favourite</span><span class="sx-on">Favourite</span></a>'
         '<a class="sx-tog sx-act" data-act="follow" data-sp="%s" href="../?sp=%s&amp;do=follow" role="button" aria-pressed="false">%s<span class="sx-off">Follow</span><span class="sx-on">Following</span></a>') % (
            e, e, SX_ICON["fav"], e, e, SX_ICON["follow"]),
        "" if gone else '<a class="sl-cb" href="../?sp=%s&amp;do=sighting">Add a sighting</a>' % e, e, _sx_quote(sci))


def video_html(v, label):
    """a real video from Wikimedia Commons (data/species-videos.json): a still with a Play button; the video itself is only
    fetched when it is played, never plays by itself, and starts with the sound off"""
    esc = lambda t: H.escape(str(t), quote=True)
    src = [x for x in v.get("sources") or [] if x.get("src", "").startswith("https://upload.wikimedia.org/")]
    if not src or not v.get("page", "").startswith("https://commons.wikimedia.org/"): return ""
    d = int(round(v.get("duration") or 0))
    dur = "%d:%02d" % (d // 60, d % 60) if d else ""
    w, h = v.get("w") or 16, v.get("h") or 9
    author = v.get("author") or "Unknown"
    author = author if len(author) <= 80 else author[:77].rsplit(" ", 1)[0] + "..."
    lic = esc(v.get("licence", ""))
    lic_h = ('<a href="%s" rel="noopener license">%s</a>' % (esc(v["licence_url"]), lic)) if v.get("licence_url", "").startswith("http") else lic
    poster = v.get("poster", "")
    return ('<figure class="sx-video" style="--ar:%d/%d"><button type="button" class="sx-vplay" data-src="%s" data-page="%s" aria-label="Play the video of %s (%s)">'
            '%s<span class="sx-vbtn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5Z"/></svg>Play video%s</span></button>'
            '<noscript><p><a href="%s" rel="noopener">Watch it on Wikimedia Commons</a></p></noscript>'
            '<figcaption><span class="sx-vt">%s</span> Video: %s &middot; <a href="%s" rel="noopener">Wikimedia Commons</a> &middot; %s. '
            'Plays only when you press Play, with the sound off.</figcaption></figure>') % (
        w, h, esc(json.dumps([[x["src"], x["type"]] for x in src], separators=(",", ":"))), esc(v["page"]), esc(label), dur or "video",
        ('<img src="%s" alt="Still from a video of %s" loading="lazy" decoding="async" data-nf="1" width="%d" height="%d">' % (esc(poster), esc(label), 640, round(640 * h / w))) if poster.startswith("https://") else "",
        (" &middot; " + dur) if dur else "", esc(v["page"]), esc(v.get("title", "")), esc(author), esc(v["page"]), lic_h)


# ==== v7.06 DANGER TO HUMANS (danger helper) ==========================================================================
# Every species page gets a "Danger to humans" section (anchor #danger) from data/danger.json (tools/build_danger.py):
# one of four categories - Medically significant venom / Can cause injury / Generally low risk / Insufficient information
# (fossils: Extinct) - with the species' own explanation of WHY, its venom status, medical significance, defensive
# behaviour, bite and teeth (dentition), the rule that put it in its category, precautions and, for venomous snakes,
# WHO's first-aid guidance. Eduardo: "DO NOT CONFUSE VENOMOUS WITH DANGEROUS. DO NOT CONFUSE NON-VENOMOUS WITH COMPLETELY
# HARMLESS." Used by the field-guide pages (svs "danger" + SX_GROUPS) and by tools/species_pro.py (ctx["danger_fn"]).
# cite(keys) turns data/danger.json source keys ("who2017", "acct:<key>" = the species' own account) into [n] links.
DANGER_DATA = {}


def danger_load():
    if not DANGER_DATA:
        DANGER_DATA.update(load_json("data/danger.json") or {})
    return DANGER_DATA


# ==== v7.07 ranges: countries added from the published native range (data/range-additions.json, tools/range_gaps.py) ====
RANGE_ADD = {}


def range_add_load():
    if not RANGE_ADD:
        RANGE_ADD.update(load_json("data/range-additions.json") or {"species": {}, "who_outside": {}, "_sources": {}})
    return RANGE_ADD


# ==== p20 country corrections ====
# data/country-corrections.json (tools/country_corrections.py): countries a sourced check took off a species card. The
# page names them with the reason, so a visitor who saw the old list (or another site's) knows it was checked, not lost.
COUNTRY_CORR = {}


def country_corr(cid):
    if not COUNTRY_CORR:
        COUNTRY_CORR.update((load_json("data/country-corrections.json") or {}).get("species") or {"_": {}})
    return COUNTRY_CORR.get(cid) or {}


def country_corr_off(cid):
    return {e["country"] for e in country_corr(cid).get("countries", []) if e["status"] in ("remove", "introduced", "historical")}


def country_corr_unc(cid):
    """taxo-p21: countries kept on the card whose record is not confirmed (status "uncertain")"""
    return {e["country"] for e in country_corr(cid).get("countries", []) if e["status"] == "uncertain"}


def country_corr_unc_note(cid):
    """taxo-p21: the countries whose record is not confirmed, each with its plain-language explanation (the entry's "public")"""
    rows = [e for e in country_corr(cid).get("countries", []) if e["status"] == "uncertain" and e.get("public")]
    if not rows: return ""
    groups = {}
    for e in rows: groups.setdefault(e["public"], []).append(e["country"])
    def _and(L): return L[0] if len(L) == 1 else ", ".join(L[:-1]) + " and " + L[-1]
    parts = ["<li><b>%s</b> &ndash; %s</li>" % (H.escape(_and([the_country(x) for x in sorted(cs)])), H.escape(why, quote=False)) for why, cs in groups.items()]
    return ('<div class="sp-note sp-cnote sp-uncnote"><p>Kept on its country list, but not confirmed by a published source '
            '(paler on the map, marked &ldquo;not confirmed&rdquo; in the list):</p><ul>%s</ul></div>' % "".join(parts))


def country_corr_note(R, cid, rdb_url):
    """<p> naming the removed countries, grouped by reason, citing the species' Reptile Database account"""
    groups = {}
    for e in country_corr(cid).get("countries", []):
        if e["status"] == "remove":  # the audit's shorthand spelled out for visitors
            why = re.sub(r"\bRDB\b", "The Reptile Database", e["reason"])
            why = re.sub(r"\b(?:the )?GARD( 2017)?(?: range(?: map)?)?", lambda m: "the GARD expert range map" + (" of 2017" if m.group(1) else ""), why)
            groups.setdefault(why, []).append(e["country"])
    if not groups: return ""
    cite = ""
    if rdb_url:
        R.add("cc-rdb", {"title": "The Reptile Database: species account (distribution and comments)", "url": H.unescape(rdb_url), "publisher": "The Reptile Database"})
        cite = R.cite(["cc-rdb"])
    def _and(L): return L[0] if len(L) == 1 else ", ".join(L[:-1]) + " and " + L[-1]
    parts = ["<li><b>%s</b> &ndash; %s</li>" % (H.escape(_and([the_country(x) for x in sorted(cs)])), H.escape(why, quote=False)) for why, cs in groups.items()]
    return ('<div class="sp-note sp-cnote"><p>Checked against published sources in December 2026 and taken off its country list, because they show '
            'it does not live there or have no record of it there%s:</p><ul>%s</ul></div>' % (cite, "".join(parts)))
# ==== end p20 country corrections ====


def range_add_cite(R, cid, keys=("rdb", "gard", "who2017")):
    """[n] links for the sources of a species' added countries (only those its additions use)"""
    D = range_add_load(); S = D.get("_sources") or {}
    used = {"rdb"} | {k for e in (D.get("species") or {}).get(cid, []) for k in e.get("also", [])}
    ks = []
    for k in keys:
        if k in used and k in S:
            src = dict(S[k])
            if k == "rdb":  # the species' own account
                if "_rdb" not in RANGE_ADD: RANGE_ADD["_rdb"] = load_json("data/rdb-distribution.json") or {}
                src["url"] = RANGE_ADD["_rdb"].get(cid, {}).get("url") or src.get("url")
            R.add("rg-" + k, src); ks.append("rg-" + k)
    return R.cite(ks)
# ==== end v7.07 ranges ====


def danger_of_id(cid):
    return (danger_load().get("species") or {}).get(cid)


def _dg_text(t):
    t = H.escape(t, quote=False).replace("&lt;i&gt;", "<i>").replace("&lt;/i&gt;", "</i>")
    t = re.sub(r"(\d)-(\d)", "\\1&ndash;\\2", t)  # number ranges: 3-4 m -> 3–4 m
    t = re.sub(r"(\d) (m|cm)\b", "\\1&nbsp;\\2", t)  # keep a number with its unit
    return t.replace(" - ", " &ndash; ")


def _dg_places(L, n=6):
    L = list(L)
    if len(L) <= n: return ", ".join(L[:-1]) + (" and " if len(L) > 1 else "") + L[-1]
    return ", ".join(L[:n]) + " and %d more" % (len(L) - n)


DG_FIRSTAID = ("Call your local emergency number and get to a hospital as fast as possible. Move away from the snake, keep the person still and calm, "
               "keep the bitten arm or leg still (a splint helps), and take off rings, watches and anything tight near the bite. "
               "Do <b>not</b> cut or suck the wound, do <b>not</b> use a tight tourniquet, and avoid traditional remedies.")


def danger_section(c, d, cite):
    """the #danger section's HTML for one species (d = its data/danger.json entry)"""
    D = danger_load()
    cats = D.get("_categories") or {}
    cat = d.get("cat") or "unknown"
    lab = (cats.get(cat) or {}).get("label", cat)
    short = (cats.get(cat) or {}).get("short", "")
    head = ('<div class="dg-head"><span class="dg-badge dg-b-%s">%s</span><span class="dg-short">%s</span></div>' % (cat, lab, _dg_text(short)))
    why = '<p class="dg-why">%s%s</p>' % (_dg_text(d.get("why", "")), cite(d.get("src")))
    if cat == "extinct":
        return '<div class="dg dg-%s">%s%s</div>' % (cat, head, why)
    venom = c.get("venom")
    rows = []
    vtxt = d.get("venom") or ("Venomous" if venom else "Non-venomous")
    rows.append(("Venom", _dg_text(vtxt)))
    who, whog = d.get("who"), d.get("who_genus")
    if who:
        c1 = who.get("cat1") or []
        c2 = [a for a in who.get("areas") or [] if a not in c1]
        parts = []
        if c1: parts.append("Category 1 (highest medical importance) in %s" % _dg_places(c1))
        if c2: parts.append("Category 2 (secondary medical importance) in %s" % _dg_places(c2))
        med = "Yes. WHO lists it in %s.%s" % ("; ".join(parts), cite(["who2017"]))
        # v7.07 ranges: WHO 2017 places that today's distribution of this species does not include (older, broader names)
        wo = (range_add_load().get("who_outside") or {}).get(c.get("id") or "")
        if wo:
            r_url = H.escape(wo.get("url") or "")
            med += (' <span class="dg-whonote">WHO&rsquo;s list dates from 2017, and names and ranges have been revised since: this species&rsquo; current distribution in '
                    '<a href="%s" rel="noopener">The Reptile Database</a> does not include %s.%s</span>' % (
                        r_url, _dg_places(wo["areas"], 20), (" " + _dg_text(wo["why"])) if wo.get("why") else ""))
    elif whog:
        med = ("Yes, as part of its genus: WHO lists &ldquo;%s spp.&rdquo; in Category %d for %s.%s" % (H.escape(c.get("genus", "")), whog["cat"], _dg_places(whog["areas"]), cite(["who2017"])))
    elif cat == "medical":
        med = "Yes &ndash; serious envenoming is documented (see the sources above)."
    elif cat == "injury":
        med = ("Its venom is not known to cause serious envenoming; the documented effects are local or, rarely, short-lived." if venom or d.get("rule") == "hand" and "rear" in (d.get("dent") or "")
               else "No venom that matters to people; the risk is physical injury.")
        if not venom and "toxic" in vtxt: med = "Its saliva can cause local effects; it is not on WHO&rsquo;s lists of medically important snakes."
    elif cat == "low":
        med = "None known: it has no venom."
    elif venom:
        med = "Unknown. It is not on WHO&rsquo;s 2017 lists of medically important snakes, and SnakeList has no clinical reports of its bites."
    else:
        med = "No venom; whether it grows big enough to injure people is not documented in SnakeList&rsquo;s sources."
    rows.append(("Medical significance", med))
    dfn = d.get("defence") or []
    rows.append(("Defensive behaviour", " ".join("%s%s" % (_dg_text(x["t"]), cite(x.get("src"))) for x in dfn) if dfn else
                 '<span class="sv-nd">Not described in SnakeList&rsquo;s sources yet</span>'))
    dent = d.get("dent") or ""
    dd = (D.get("_dentition") or {}).get(dent, "")
    rows.append(("Bite and teeth", ("%s%s" % (_dg_text(dd), cite(["vitt2014"] if dent not in ("not recorded",) else []))) if dd else '<span class="sv-nd">Not recorded</span>'))
    rule = d.get("rule", "")
    RU = D.get("_rules") or {}
    wt = RU.get(d.get("basis") or rule, "")
    if d.get("basis") and not d["basis"].startswith("hand-"): wt += " The explanation above was written by hand for this species from the sources it cites."
    rows.append(("Why this category", _dg_text(wt)))
    if cat == "medical":
        pre = "Keep well away and let it move off. Never try to catch, kill or handle it. Watch where you put your hands and feet where it lives."
    elif cat == "injury" and not venom and rule != "hand" or c.get("id") in ("python-bivittatus", "malayopython-reticulatus", "eunectes-murinus", "boa-constrictor"):
        pre = "Keep your distance from large individuals and keep children and pets well away. USGS advises avoiding any interaction with a large constrictor. Never handle a wild snake."
    elif cat == "injury":
        pre = "Do not pick it up or handle it. If it bites, get medical advice &ndash; especially for a child."
    elif cat == "low":
        pre = "Watch it from a distance and leave it alone &ndash; do not pick it up. If you are not sure which snake bit you, get medical advice."
    elif venom:
        pre = "Do not handle it. Treat any bite as potentially serious and get medical help promptly."
    else:
        pre = "Do not handle it, and keep children away from large individuals."
    rows.append(("Precautions", pre + (cite(["usgs-constrictors"]) if "USGS" in pre else "")))
    dl = '<dl class="sv-dl dg-dl">%s</dl>' % "".join('<div><dt>%s</dt><dd>%s</dd></div>' % (a, b) for a, b in rows)
    em = ""
    if cat == "medical" or (venom and cat == "unknown"):
        em = '<div class="dg-em%s"><b>%s</b><p>%s%s</p><p class="dg-em-note">General first aid from the World Health Organization &ndash; not medical advice for a particular bite.</p></div>' % (
            "" if cat == "medical" else " dg-em-soft", "In an emergency" if cat == "medical" else "If it bites someone", DG_FIRSTAID, cite(["who-firstaid", "who-qa"]))
    note = ('<p class="sp-note dg-note">SnakeList&rsquo;s four categories: <b>Medically significant venom</b>, <b>Can cause injury</b>, <b>Generally low risk</b> and '
            '<b>Insufficient information</b>. Venomous does not always mean dangerous, and non-venomous does not mean completely harmless. '
            'No wild snake is safe to handle.</p>')
    return '<div class="dg dg-%s">%s%s%s%s%s</div>' % (cat, head, why, dl, em, note)


def danger_cite_fn(R, info):
    """cite() for the field-guide pages: data/danger.json keys -> the page's numbered references (R)"""
    S = danger_load().get("_sources") or {}
    def cite(keys):
        ks = []
        for k in keys or []:
            if k.startswith("acct:"):
                k2 = k[5:]
                if k2 in ((info or {}).get("sources") or {}): ks.append(k2)
            elif k in S:
                R.add("dg-" + k, S[k]); ks.append("dg-" + k)
        return R.cite(ks)
    return cite


def danger_pro_fn(c, info):
    """for tools/species_pro.py: refs -> the #danger section, its sources numbered in the pro page's own list"""
    d = danger_of_id(c["id"])
    if not d: return None
    S = danger_load().get("_sources") or {}
    AS = (info or {}).get("sources") or {}
    def fn(refs):
        def cite(keys):
            ks = []
            for k in keys or []:
                src = AS.get(k[5:]) if k.startswith("acct:") else S.get(k)
                if src: refs.src["d:" + k] = src; ks.append(k)
            return refs.cite(ks, pre="d:")
        return danger_section(c, d, cite)
    return fn


def p18_sources(page, R):
    """p18 species (Eduardo, 18 Dec: "Use reliable scientific references"): every fact already links to its numbered reference;
    this adds who published them, as labels - under each quick fact ("Source: Wikipedia") and at the foot of each section
    ("Sources: Animal Diversity Web · The Reptile Database"), each linking to the full reference. Only the page's own references."""
    lab = {i + 1: R.label(k) for i, k in enumerate(R.order)}
    def labels(html, most=None):
        seen, out = set(), []
        for n in re.findall(r'href="#src-(\d+)"', html):
            l = lab.get(int(n))
            if not l or l in seen: continue
            seen.add(l); out.append('<a href="#src-%s">%s</a>' % (n, H.escape(l)))
        return out[:most] if most else out
    def qf(m):
        out = labels(m.group(2), 2)
        return m.group(1) + m.group(2) + (('<span class="p18-qs">Source: %s</span>' % " &middot; ".join(out)) if out else "") + m.group(3)
    i0 = page.find('<dl class="sp-key fg-qf">'); i1 = page.find("</dl>", i0)
    if i0 > 0 and i1 > 0:
        page = page[:i0] + re.sub(r'(<div data-k="[^"]+"><dt>.*?</dt><dd>)(.*?)(</dd></div>)', qf, page[i0:i1], flags=re.S) + page[i1:]
    def sec(m):
        b = m.group(0)
        if b.startswith(('<section id="sources"', '<section id="gaps"', '<section id="similar"')): return b
        out = labels(b)
        if not out: return b
        return b[:-len("</section>")] + '<p class="p18-src"><span>Sources</span> %s</p></section>' % " ".join(out)
    return re.sub(r'<section id="[^"]+" class="sp-sec[^"]*".*?</section>', sec, page, flags=re.S)


def p18_dg_badge(cid):
    """p18 species: the hero badge for the Danger to humans category (data/danger.json), linked to the section"""
    d = danger_of_id(cid)
    if not d or d.get("cat") in (None, "extinct"): return ""
    lab = ((danger_load().get("_categories") or {}).get(d["cat"]) or {}).get("label", "")
    return ('<a class="fg-b p18-dgb dg-kf-%s" href="#danger"><span class="p18-dgk">Danger:</span> %s</a>' % (d["cat"], H.escape(lab))) if lab else ""


def danger_kf(cid):
    """the key-facts row: the category, linked to the section"""
    d = danger_of_id(cid)
    if not d or d.get("cat") == "extinct": return None
    lab = ((danger_load().get("_categories") or {}).get(d["cat"]) or {}).get("label", "")
    return ("Danger to humans", '<a class="dg-kf dg-kf-%s" href="#danger">%s</a>' % (d["cat"], lab))


DANGER_CSS = """/* ---- v7.06 Danger to humans (#danger): a calm category badge, the species' reason, then the facts ---- */
body{--dg-low:#e5efe7;--dg-low-ink:#2c5a40;--dg-low-line:#bcd6c3;--dg-inj:#fff0d2;--dg-inj-ink:#704600;--dg-inj-line:#e8c97f;
--dg-med:#fbe2d9;--dg-med-ink:#8a2a14;--dg-med-line:#eab09d;--dg-unk:#eceeec;--dg-unk-ink:#4a534d;--dg-unk-line:#cdd4cf}
@media (prefers-color-scheme:dark){body{--dg-low:rgba(127,217,173,.14);--dg-low-ink:#c4f0d4;--dg-low-line:rgba(127,217,173,.4);--dg-inj:#45340f;--dg-inj-ink:#ffe2a6;--dg-inj-line:#7a6128;
--dg-med:#4d2118;--dg-med-ink:#ffd5c8;--dg-med-line:#8a3a28;--dg-unk:rgba(255,255,255,.08);--dg-unk-ink:#dfe8e1;--dg-unk-line:rgba(255,255,255,.25)}}
.dg-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:0 0 12px}
.dg-badge{display:inline-flex;align-items:center;gap:8px;padding:7px 14px 7px 12px;border:1px solid;border-radius:999px;font:700 15px/1.2 Inter,system-ui,sans-serif;white-space:nowrap}
.dg-badge::before{content:"";flex:none;width:10px;height:10px;border-radius:50%;background:currentColor}
.dg-b-low{background:var(--dg-low);color:var(--dg-low-ink);border-color:var(--dg-low-line)}
.dg-b-injury{background:var(--dg-inj);color:var(--dg-inj-ink);border-color:var(--dg-inj-line)}
.dg-b-medical{background:var(--dg-med);color:var(--dg-med-ink);border-color:var(--dg-med-line)}
.dg-b-unknown,.dg-b-extinct{background:var(--dg-unk);color:var(--dg-unk-ink);border-color:var(--dg-unk-line)}
.dg-short{font:500 14.5px/1.45 Inter,system-ui,sans-serif;color:var(--muted)}
.dg .dg-why{margin:0 0 16px;padding:0 0 0 14px;border-left:4px solid var(--dg-unk-line);font-size:16.5px;line-height:1.6;max-width:72ch}
.dg-low .dg-why{border-left-color:var(--dg-low-line)}.dg-injury .dg-why{border-left-color:var(--dg-inj-line)}.dg-medical .dg-why{border-left-color:var(--dg-med-line)}
.dg-em{margin:4px 0 14px;padding:14px 16px;border:1px solid var(--dg-med-line);border-radius:14px;background:var(--dg-med);color:var(--dg-med-ink)}
.dg-em.dg-em-soft{border-color:var(--dg-unk-line);background:var(--dg-unk);color:var(--text)}
.dg-em b{display:block;margin:0 0 4px;font-size:16px}.dg-em p b{display:inline;font-size:inherit;margin:0}
body .dg .dg-em p{margin:0;max-width:none}body .dg .dg-em p.dg-em-note{margin-top:6px;font-size:13px;line-height:1.45;opacity:.85}
.dg-note{margin-top:4px}
a.dg-kf{display:inline-block;padding:2px 10px;border:1px solid;border-radius:999px;font-weight:600;text-decoration:none}
a.dg-kf:hover{text-decoration:underline}
.dg-kf-low{background:var(--dg-low);color:var(--dg-low-ink);border-color:var(--dg-low-line)}
.dg-kf-injury{background:var(--dg-inj);color:var(--dg-inj-ink);border-color:var(--dg-inj-line)}
.dg-kf-medical{background:var(--dg-med);color:var(--dg-med-ink);border-color:var(--dg-med-line)}
.dg-kf-unknown{background:var(--dg-unk);color:var(--dg-unk-ink);border-color:var(--dg-unk-line)}
@media (max-width:560px){.dg-badge{font-size:14.5px;white-space:normal}.dg .dg-why{font-size:16px;padding-left:12px}.dg-dl{grid-template-columns:1fr}.dg-dl dt{padding-bottom:0;border-bottom:0}.dg-dl dd{padding-top:4px}}
"""
# ==== v7.06 DANGER TO HUMANS end ======================================================================================


SX_GROUPS = [  # (id, contents label, heading, the v6.98 topic cards it holds; the first one is its main topic, shown untitled)
    # p18 species (18 Dec): field-guide reading order - what it looks like, where it lives, how it lives, how it breeds, its
    # status and danger, then the extras; Venom is part of Danger to humans (one section instead of two that repeated each other)
    ("overview", "Identification", "Identification", ["identification"]),
    ("where", "Range &amp; habitat", "Range &amp; habitat", ["range", "habitat"]),
    ("size", "Size", "Size &amp; records", ["size"]),
    ("diet-behaviour", "Behaviour &amp; diet", "Behaviour &amp; diet", ["@", "behaviour", "diet", "predators"]),
    ("life-cycle", "Reproduction", "Reproduction &amp; life cycle", ["@", "reproduction", "lifespan"]),
    ("conservation", "Conservation", "Conservation", ["conservation"]),
    ("danger", "Danger &amp; venom", "Danger to humans", ["danger", "venom"]),  # v7.06 danger helper
    ("facts", "Did you know?", "Did you know?", ["facts"]),
    ("taxonomy", "Family &amp; taxonomy", "Family &amp; taxonomy", ["@", "names", "classification", "family", "evolution", "discovery"]),
    ("similar", "Similar species", "Similar species", ["related"]),
    ("media", "Video &amp; 3D", "Video &amp; 3D model", ["@", "video", "explore"]),
    ("recent", "Recent sightings", "Recent sightings on iNaturalist", ["recent"]),  # sightings-p25
    ("yours", "My sightings", "My sightings &amp; lists", ["sightings"]),
    ("sources", "References", "References &amp; sources", ["sources"]),
]
SX_SUBH = {"habitat": "Habitat", "names": "Names", "family": "Family", "classification": "Classification", "evolution": "Evolution", "discovery": "Discovery",
           "diet": "Diet", "behaviour": "Behaviour", "predators": "Predators", "reproduction": "Reproduction", "lifespan": "Lifespan",
           "video": "Video", "explore": "3D model", "venom": "Venom and poison"}


def sx_layout(NS, GAPS, rdb_url):
    """v7.04 pages: the topic cards (NS) grouped into the sections of a field guide, in reading order, with the contents list
    (sticky beside them on a computer, a scrolling row on a phone). A topic with no checked source gets one plain line in its
    section; a section with nothing at all is left out and named in "Not yet documented" (nothing is guessed)."""
    by = {k: (tl, h2, b) for k, tl, h2, b in NS}
    gap_of = {g[0].lower(): g[1] for g in GAPS}
    toc, out, missing = [], [], []
    for gid, tl, h2, subs in SX_GROUPS:
        titled = subs[0] == "@"
        subs = subs[1:] if titled else subs
        have = [k for k in subs if by.get(k) and by[k][2]]
        gaps = [gap_of[k] for k in subs if k in gap_of and k not in have]
        if not have:
            missing += [(SX_SUBH.get(k, by.get(k, (k.title(),))[0]), gap_of[k]) for k in subs if k in gap_of]
            continue
        if gid == "media":
            tl, h2 = ("Video &amp; 3D", "Video &amp; 3D model") if "video" in have else ("3D model", "3D model")
            titled = len(have) > 1
        body = ""
        for i, k in enumerate(have):
            b = by[k][2]
            show_h = (titled or i > 0) and k in SX_SUBH
            if show_h and k != "range": b = re.sub(r"<h3(\b[^>]*)>", r"<h4\1>", b).replace("</h3>", "</h4>")
            hd = ('<h3 class="sx-h3">%s</h3>' % (by[k][1] if k == "family" else SX_SUBH[k])) if show_h else ""
            body += ('<div class="sx-sub sx-sub-%s" id="%s">%s%s</div>' % (k, k, hd, b)) if k != gid else (hd + b)
        if gaps:  # p18 species: no "Not yet documented" line inside a section - every gap is named once, in the card at the end
            missing += [(SX_SUBH.get(k, by.get(k, (k.title(),))[0]), gap_of[k]) for k in subs if k in gap_of and k not in have]
        if gid == "sources" and missing:
            out.append('<section id="gaps" class="sp-sec sv-sec sv-s-gaps" aria-labelledby="h-gaps"><h2 id="h-gaps">Not yet documented</h2>'
                       '<p>SnakeList has no checked source yet for these topics, so it says nothing about them rather than guess:</p><ul class="sv-gaps">%s</ul>'
                       '<p class="sp-note">Information unavailable here is not necessarily unknown to science &ndash; <a href="%s" rel="noopener">The Reptile Database</a> '
                       'lists the published literature on it.</p></section>' % ("".join("<li><b>%s</b> &ndash; %s</li>" % (a, b) for a, b in missing), rdb_url))
            toc.append('<li><a href="#gaps">Not yet documented</a></li>')
        out.append('<section id="%s" class="sp-sec sv-sec sx-g sv-s-%s" aria-labelledby="h-%s"><h2 id="h-%s">%s</h2>%s</section>' % (gid, gid, gid, gid, h2, body))
        toc.append('<li><a href="#%s">%s</a></li>' % (gid, tl))
    return ('<div class="sv-layout sx-layout"><nav class="sv-toc sx-toc" aria-label="On this page"><button type="button" class="sv-tocbtn" aria-expanded="false" aria-controls="sv-toclist">'
            '<span class="sv-toch">On this page</span><span class="sv-tocnow"></span></button><ol class="sv-toclist" id="sv-toclist">%s</ol></nav>'
            '<div class="sv-secs">%s</div></div>') % ("".join(toc), "".join(out))
# ==== v7.04 pages (end of the shared helpers) ====


PRO_ON = set(species_pro.enabled())
BY_ID = {}  # every card by id (filled in by pages())
PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta name="author" content="{author}">
<meta name="robots" content="{robots}">
<meta property="og:type" content="article"><meta property="og:site_name" content="SnakeList by {author}">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{img}"><meta property="og:image:alt" content="{img_alt}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{title}"><meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{img}"><meta name="twitter:image:alt" content="{img_alt}">
<meta name="theme-color" content="#1F5A3A">
<link rel="icon" href="../favicon.ico" sizes="any"><link rel="manifest" href="../app/snakelist.webmanifest">
""" + FONT_PRELOAD_SP + """<link rel="stylesheet" href="sp.css"><link rel="stylesheet" href="sv.css">""" + DS_HEAD + """<script>document.documentElement.className+=" js"</script>
<script type="application/ld+json">{ld}</script>
</head><body class="sp-fg p18">
{site_head}
<main class="sp-main" data-id="{id}" data-sci="{sci_attr}"{lenattr}>{info_json}
<nav class="sp-crumbs" aria-label="Breadcrumb"><a href="../">SnakeList</a> &rsaquo; <a href="./">All species</a>{crumb_tax} &rsaquo; <span aria-current="page">{h1}</span></nav>
<article>
<header class="sp-head fg-hero {hero_cls}">{photo}
<div class="sp-title fg-card">{fossil_flag}{badges}<h1>{h1}</h1><p class="sp-sci">{sub}</p>{famline}
<div class="sp-actions">{actions}{realbtn}</div>
<p class="sp-actnote">{actnote}</p>
</div></header>{gstrip}
<div class="fg-lead">{intro}</div>
<section class="sp-keybox p18-qf" aria-labelledby="h-qf"><h2 class="fg-kh" id="h-qf">Quick facts</h2><dl class="sp-key fg-qf">{keyfacts}</dl>{qf_note}<div class="p18-filt"><span class="p18-filt-h">In the SnakeList checklist</span>{filtfacts}</div></section>
{layout}
<p class="sp-safe"{safe_hidden}><b>Stay safe:</b> a photo or a web page can never tell you for certain that a snake is harmless. Keep your distance, never handle a wild snake, and get medical help straight away after any bite.</p>
</article></main>
{site_foot}
<script src="sp.js" defer></script><script src="wd.js" defer></script><script src="sv.js" defer></script>
</body></html>
"""

# the range map and its lists, as the normal page has them - the new design (species_pro) puts the same map in its Distribution section
RANGE_TPL = """<h3>Map</h3>
<div class="sp-map" data-codes="{codes}"{unc_attr} data-intro="{intro_codes}" data-dots="{dots}" data-view="{view}" data-st="{st}" data-ns="{ns}" data-sview="{sview}" data-cities="{cities_json}" aria-label="Map of {nplaces_txt} where {h1} {lives}"></div><template class="sp-ishapes">{ishapes}</template><div class="sp-mapbar">{legend}{stbtn}</div>{mapnote}{states}{cities_list}
<h3 class="sp-whereh">{where_h}</h3><ul class="sp-where sp-clip">{where}</ul>{where_all}{obs}"""
MAP_TPL = RANGE_TPL.replace('<h3>Map</h3>', '<h3 class="pro-h3">Map: countries where SnakeList has records</h3>', 1)
INDEX = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>All {n} snake species A-Z, by family and country | SnakeList</title>
<meta name="description" content="Every one of the {n} snake species in SnakeList, by family and by country - each with its photo, range map and facts.">
<link rel="canonical" href="{url}"><meta name="author" content="{author}"><meta name="robots" content="index,follow">
<meta property="og:title" content="All {n} snake species | SnakeList"><meta property="og:url" content="{url}"><meta property="og:type" content="website">
<meta property="og:site_name" content="SnakeList"><meta property="og:description" content="Every one of the {n} snake species in SnakeList, by family and by country - each with its photo, range map and facts.">
<meta property="og:image" content="https://snakelist.com/snakelist-logo.png"><meta name="twitter:card" content="summary">
<script type="application/ld+json">{{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{{"@type":"ListItem","position":1,"name":"SnakeList","item":"https://snakelist.com/"}},{{"@type":"ListItem","position":2,"name":"All species","item":"{url}"}}]}}</script>
<link rel="icon" href="../favicon.ico" sizes="any">""" + FONT_PRELOAD + """<link rel="stylesheet" href="sp.css">""" + DS_HEAD + """<script>document.documentElement.className+=" js"</script><script src="sl-fx.js" defer></script>
</head><body>
{site_head}
<main class="sp-main"><nav class="sp-crumbs" aria-label="Breadcrumb"><a href="../">SnakeList</a> &rsaquo; <span aria-current="page">All species</span></nav>
<h1>All {n} snake species</h1><p class="sp-muted">{nliving} living species and {ngone} extinct ones (most known only from fossils), in {nfam} families, recorded in {ncountry} countries. Search by name, open a country, or browse by family A-Z.</p>{taxo}{body}</main>
{site_foot}
<script>(function(){{var C={cslugs};
var q=document.getElementById('sx-q'),n=document.getElementById('sx-n'),none=document.getElementById('sx-none'),secs=[].slice.call(document.querySelectorAll('.sx-fam')),t0;
secs.forEach(function(s){{s._li=[].slice.call(s.querySelectorAll('li')).map(function(li){{return [li,li.textContent.toLowerCase()]}})}});
function run(){{var t=q.value.trim().toLowerCase(),hit=0;secs.forEach(function(s){{var k=0;s._li.forEach(function(e){{var m=!t||e[1].indexOf(t)>=0;e[0].hidden=!m;if(m)k++}});s.hidden=!k;hit+=k}});
document.body.classList.toggle('sx-searching',!!t);none.hidden=hit>0;n.textContent=t?(hit===1?'1 match':hit.toLocaleString('en')+' matches'):''}}
[].forEach.call(document.querySelectorAll('.sx-more[data-all]'),function(b){{b.addEventListener('click',function(){{var l=document.getElementById(b.getAttribute('aria-controls')),o=!l.classList.contains('sp-open');
l.classList.toggle('sp-open',o);b.textContent=o?'See less':b.dataset.all;b.setAttribute('aria-expanded',o?'true':'false');
if(!o){{var h=b.parentNode.querySelector('h2'),r=h.getBoundingClientRect();if(r.top<0)h.scrollIntoView({{block:'start'}})}}}})}});
q.addEventListener('input',function(){{clearTimeout(t0);t0=setTimeout(run,120)}});
document.getElementById('sx-c').addEventListener('change',function(){{var v=this.value.trim().toLowerCase();for(var k in C)if(k.toLowerCase()===v){{location.href='country/'+C[k];return}}}});
document.getElementById('sx-cf').addEventListener('submit',function(e){{e.preventDefault();var v=document.getElementById('sx-c').value.trim().toLowerCase();
for(var k in C)if(k.toLowerCase()===v){{e.preventDefault();location.href='country/'+C[k];return}}
for(var k in C)if(k.toLowerCase().indexOf(v)===0&&v){{e.preventDefault();location.href='country/'+C[k];return}}
e.preventDefault();var bc=document.getElementById('by-country');if(bc)bc.scrollIntoView({{behavior:'smooth'}})}});
document.getElementById('sx-c').addEventListener('change',function(){{var v=this.value.trim().toLowerCase();for(var k in C)if(k.toLowerCase()===v){{location.href='country/'+C[k];return}}}});
}})();</script>
<script>{appback}</script>
</body></html>
"""

CSS = """.sl-nophoto{display:flex;align-items:center;justify-content:center;width:100%;min-height:120px;height:100%;background:var(--tag,#e3f0dc);color:var(--muted,#55705b);font-size:13px;border-radius:inherit}
.sp-note{font-size:13px;color:var(--muted);margin:-4px 0 10px}.sp-more{font-size:14px;margin:10px 0 0}.sp-lead{font-size:18px;margin:10px 0 14px}
.sp-safe{margin:24px 0 0;padding:18px 22px;border-radius:16px;border:2px solid var(--tagline);background:var(--tag);font-size:16.5px;line-height:1.55}
.sp-all{font:500 12px Inter,system-ui,-apple-system,Segoe UI,sans-serif;padding:4px 11px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--muted);cursor:pointer;margin:8px 0 0;display:none}
.js .sp-all{display:inline-block}.js .sp-clip:not(.sp-open)>.sp-x{display:none}
.sp-mapbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}.sp-mapbar .sp-legend{margin-right:auto}.sp-mapbar .sp-legend,.sp-mapbar .sp-all{margin-top:8px}
.sp-states{margin-top:12px}.sp-n{color:var(--muted);font-size:.85em}.sp-shade{display:inline-flex;align-items:center;gap:6px}.sp-ramp{display:inline-block;width:46px!important;height:12px;border-radius:4px;background:linear-gradient(90deg,#b8e2aa,#1f5c28)}.sp-cities{margin-top:12px}.js .sp-cities:not(.sp-open){display:none}.sp-cities h3{font:700 16px Georgia,serif;margin:0 0 4px}.sp-cities .sp-where{margin:0}.sp-cities small{color:var(--muted)}
.sp-map circle.ct{fill:#1b5e30;stroke:#fff;stroke-width:1.2px;vector-effect:non-scaling-stroke;cursor:pointer}.sp-map circle.ct.on{fill:#0f3d1e}.sp-map text.ctl{font-family:Inter,system-ui,sans-serif;font-weight:700;fill:#0f2a17;paint-order:stroke;stroke:#fff;stroke-linejoin:round;pointer-events:none}.sp-states h3{font:700 16px Georgia,serif;margin:0 0 4px}.sp-states .sp-where{margin:0;columns:1}
.sp-az .v{font-size:11px;font-weight:700;color:#b5452a;margin-left:4px}@media (prefers-color-scheme:dark){.sp-az .v{color:#f0a04b}}
.sx-tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin:14px 0}.sx-box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}
.sx-box label{display:block;font-weight:600;font-size:14px;margin:0 0 6px}.sx-box input{width:100%;min-width:0;font:inherit;padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--text)}
.sx-row{display:flex;gap:8px}.sx-box button{font:600 14px Inter,system-ui,sans-serif;padding:8px 14px;border-radius:10px;border:0;background:var(--g);color:#102A20;cursor:pointer}.sx-box .sp-note{margin:6px 0 0;min-height:1em}
.sx-jump{display:flex;flex-wrap:wrap;gap:6px 16px;font-weight:600;margin:6px 0}.sx-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 18px}
.sx-chips a{display:inline-block;padding:4px 11px;border-radius:999px;border:1px solid var(--tagline);background:var(--tag);color:var(--text);text-decoration:none;font-size:13px}.sx-chips small{color:var(--muted)}
.sx-searching #by-country,.sx-searching #by-family,.sx-searching .sx-chips{display:none}.sx-searching .sp-clip>.sp-x:not([hidden]){display:list-item}.sx-searching .sx-more{display:none!important}.sx-fam .sx-more{margin:2px 0 0}.sx-fam{scroll-margin-top:12px}.sx-fam h2 a{color:inherit}
.sp-hubs{columns:3 200px;column-gap:24px;padding:0;list-style:none}.sp-hubs li{break-inside:avoid;margin:2px 0}
:root{--bg:#f1f6ee;--card:#fbfdf9;--text:#1d6b33;--muted:#4b7a55;--line:#d5e4cf;--g:#58b351;--land:#d7dccb;--on:#58b351;--in:#e07a1f;--sea:#e3ecef;--tag:#e3f0dc;--tagline:#a9cf9c;--link:#2a7a2f;--link-hover:#24321f}
@media (prefers-color-scheme:dark){:root{--bg:#22623f;--card:#256846;--text:#dff5d6;--muted:#bfe3c6;--line:#37855f;--g:#58b351;--land:#3a7c5a;--on:#58b351;--in:#f0a04b;--sea:#1b5034;--tag:#2c7a57;--tagline:#4a9a6c;--link:#dcf7d0;--link-hover:#9be07c}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.6 Inter,system-ui,-apple-system,Segoe UI,sans-serif}
a{color:var(--link)}a:where(:hover){color:var(--link-hover)}
/* v5.78: nothing is ever underlined, on hover or not - a link changes colour instead (like About creator in the app);
   links inside running text are a little bolder so they still stand out from the words around them */
*,*::before,*::after{text-decoration-line:none!important}:where(p,figcaption,.sp-crumbs,.cy-crumbs,dd,td,small,.sp-note) a:where(:not([class])){font-weight:600}
.sp-top{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:980px;margin:0 auto;padding:14px 16px}
.sp-logo{font:700 26px Georgia,'Times New Roman',serif;color:var(--g);text-decoration:none}.sp-top nav{display:flex;gap:16px;font-size:14px}
.sp-main{max-width:980px;margin:0 auto;padding:0 16px 30px}.sp-crumbs{font-size:13px;color:var(--muted);margin:4px 0 14px}
.sp-head{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px;align-items:start}
@media (max-width:720px){.sp-head{grid-template-columns:1fr}}
.sp-photo{margin:0}.sp-photo img,.sp-sprite{width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:18px;display:block;background:var(--line)}
.sp-photo figcaption{font-size:12px;color:var(--muted);margin-top:6px}.sp-nophoto div{aspect-ratio:3/2;border-radius:18px;display:grid;place-items:center;background:var(--line);color:var(--muted)}@media (max-width:640px){.sp-nophoto:not(.sp-fossilfig) div{aspect-ratio:auto;min-height:72px;padding:12px}}
h1{font:700 clamp(30px,5vw,44px)/1.1 Georgia,serif;margin:0}.sp-sci{font-style:italic;color:var(--muted);margin:4px 0 10px;font-size:18px}
/* every page's main heading in the species pages' green, and the line under it in the lighter green */
h1,.sp-title h1,.cy-head h1{color:#1f7a3a}.sp-title .sp-sci,.cy-htext .cy-lead,.cy-htext .rg-sub,h1+.sp-muted,h1+p{color:#2e7d4f}
@media (prefers-color-scheme:dark){h1,.sp-title h1,.cy-head h1{color:#a8ef94}.sp-title .sp-sci,.cy-htext .cy-lead,.cy-htext .rg-sub,h1+.sp-muted,h1+p{color:#8fd98a}}
.sp-badge{display:none}.sp-facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(140px,100%),1fr));gap:8px;margin:18px 0 12px}.sp-facts dd{overflow-wrap:anywhere}
.sp-facts div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 12px}.sp-facts dt{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}.sp-facts dd{margin:0;font-weight:600}
.sp-btn{display:inline-block;background:var(--g);color:#102A20;text-decoration:none;font-weight:600;padding:11px 18px;border-radius:12px}
section{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px 20px;margin-top:18px}h2{font:700 22px Georgia,serif;margin:0 0 8px}h2 small{font:500 13px Inter,sans-serif;color:var(--muted)}
.sp-map{position:relative;border-radius:12px;overflow:hidden;background:var(--sea);aspect-ratio:2/1;max-height:460px;width:100%}
.sp-map svg{width:100%;height:100%;display:block;user-select:none;-webkit-user-select:none}
.sp-map path{fill:var(--land);stroke:var(--sea);stroke-width:.6;vector-effect:non-scaling-stroke;stroke-linejoin:round}.sp-map path.on{fill:var(--on)}.sp-map path.in{fill:var(--in)}.sp-map path.un{fill:var(--on);fill-opacity:.38}
.sp-map circle{stroke:var(--card);stroke-width:1.2;vector-effect:non-scaling-stroke}.sp-map circle.on{fill:var(--on)}.sp-map circle.in{fill:var(--in)}
.sp-zoom{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:6px}
.sp-zoom button{width:34px;height:34px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--link);font:600 20px/1 Inter,system-ui,sans-serif;cursor:pointer;padding:0;touch-action:manipulation}
.sp-zoom button:disabled{opacity:.45;cursor:default}
.sp-legend{display:flex;flex-wrap:wrap;gap:6px 16px;margin:8px 0 0;font-size:13px;color:var(--muted)}.sp-legend span{display:inline-flex;align-items:center;gap:6px}
.sp-legend i{width:14px;height:14px;border-radius:4px;display:inline-block}.sp-legend i.on{background:var(--on)}.sp-legend i.in{background:var(--in)}.sp-legend i.un{background:var(--on);opacity:.38}.sp-unc{color:var(--muted);font-style:italic}
.sp-tags{list-style:none;padding:0;margin:4px 0 10px;display:flex;flex-wrap:wrap;gap:6px}
.sp-tags a{display:inline-block;background:var(--tag);border:1px solid var(--tagline);color:var(--link);text-decoration:none;font-size:13px;font-weight:600;padding:3px 12px;border-radius:999px}
.sp-tags a:hover,.sp-pills a:hover{background:var(--g);border-color:var(--g);color:#102A20}
.sp-where a{color:var(--link)}.sp-where a:hover{color:var(--link-hover)}
.sp-where{columns:2 260px;padding-left:18px;font-size:14px}.sp-where li{break-inside:avoid;margin-bottom:4px}
.sp-pills{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:6px}.sp-pills li{border:1px solid var(--line);border-radius:999px;padding:3px 11px;font-size:13.5px}.sp-pills li:has(a){border:0;padding:0}
.sp-pills a{display:inline-block;border:1px solid var(--tagline);background:var(--tag);color:var(--link);text-decoration:none;border-radius:999px;padding:3px 11px;font-size:13.5px}
.sp-rel,.sp-az{columns:3 220px;padding-left:18px}.sp-rel i,.sp-az i{color:var(--muted);font-size:13px}.sp-muted{color:var(--muted)}
.sp-lb{position:fixed;inset:0;z-index:50;background:rgba(5,15,9,.92);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out}
.sp-lb{flex-direction:column;gap:10px}.sp-lb-f{position:relative;overflow:hidden;border-radius:14px;touch-action:none;cursor:zoom-in;width:min(100%,calc((100vh - 130px) * var(--ar,1.5)));aspect-ratio:var(--ar,1.5);flex:none}.sp-lb-f.zoomed{cursor:grab}.sp-lb-f img{width:100%;height:100%;object-fit:cover;display:block;transform-origin:50% 50%;will-change:transform;user-select:none;-webkit-user-select:none;-webkit-user-drag:none}.sp-lb-z{display:flex;gap:8px}.sp-lb-z button{width:38px;height:34px;border-radius:9px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;font:600 18px/1 Inter,system-ui,sans-serif;cursor:pointer}.sp-lb-h{margin:0;color:#b9c9b0;font:13px Inter,system-ui,sans-serif;text-align:center}.sp-lb-x{position:fixed;top:12px;right:14px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.15);color:#fff;font-size:26px;cursor:pointer}
#sp-wiki p{margin:10px 0 0}#sp-wiki .src{font-size:12px;color:var(--muted)}.sp-foot{text-align:center;color:var(--muted);font-size:13px;padding:20px 16px 34px;border-top:1px solid var(--line)}
.sl-top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;max-width:1120px;margin:0 auto;padding:14px 16px}
.sl-brand{display:inline-flex;align-items:center;gap:9px;font:700 24px/1 Fraunces,Georgia,'Times New Roman',serif;color:#58b351;text-decoration:none}

.sl-top nav{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:14.5px}.sl-top nav a{color:var(--muted);text-decoration:none;padding:6px 0}
.sl-top nav a:hover,.sl-top nav a[aria-current]{color:var(--link)}.sl-top nav a[aria-current]{font-weight:600}
.sl-foot{margin-top:30px;border-top:1px solid var(--line);text-align:center;color:var(--muted);font-size:13.5px;padding:20px 16px 30px}
.sl-foot p{margin:4px 0}.sl-flogo{font:700 18px Fraunces,Georgia,serif;color:#58b351!important;text-decoration:none}
.sl-flinks{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 16px}.sl-foot a{color:var(--muted)}.sl-fnote{font-size:12px}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid var(--g);outline-offset:2px;border-radius:4px}
.sp-relh{font:700 16px Georgia,serif;margin:10px 0 4px}.sp-relh small{font:500 12.5px Inter,sans-serif;color:var(--muted)}
.sp-habd{margin-top:10px}.sp-habd summary{cursor:pointer;color:var(--link);font-size:14px}.sp-habd .sp-pills{margin-top:8px}
@media (max-width:560px){.sl-top{padding:12px}.sl-top nav{gap:2px 14px;font-size:14px}.sl-brand{font-size:21px}}
.sp-head{margin-bottom:6px;grid-template-areas:'photo title' 'key title';grid-template-rows:auto 1fr;row-gap:16px}.sp-head>.sp-photo{grid-area:photo}.sp-head>.sp-title{grid-area:title}.sp-head>.sp-key{grid-area:key;align-self:start;margin:0}@media (max-width:720px){.sp-head{grid-template-areas:'photo' 'title' 'key';row-gap:14px}}.sp-title{min-width:0}.sp-sci{margin:6px 0 12px}.sp-sci i{font-style:italic}.sp-auth{font-style:normal;font-size:14px;color:var(--muted)}
.sp-intro{font-size:17px;line-height:1.6;margin:0 0 14px}
.sp-key{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px;margin:0 0 16px;border-top:1px solid var(--line)}
.sp-key div{padding:7px 0;border-bottom:1px solid var(--line);min-width:0}.sp-key dt{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.sp-key dd{margin:0;font-weight:600;font-size:14.5px;line-height:1.4;overflow-wrap:anywhere}.sp-key dd small{font-weight:400;color:var(--muted)}.sp-key a{color:var(--link)}
@media (max-width:380px){.sp-key{grid-template-columns:1fr}}
.sp-actions{display:flex;flex-wrap:wrap;gap:8px}.sp-actions .sp-btn{padding:10px 16px;font-size:15px}.sp-btn2{background:var(--card);color:var(--link);border:1px solid var(--tagline)}.sp-btn2:hover{background:var(--tag)}
.sp-actnote{font-size:12.5px;color:var(--muted);margin:6px 0 0}
.sp-photo figcaption{font-size:13px;color:var(--text);opacity:.8}.sp-photo figcaption a{color:inherit}
.sp-toc{position:sticky;top:0;z-index:5;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;margin:18px -16px 0;padding:8px 16px;background:var(--bg);border-bottom:1px solid var(--line)}
.sp-toc::-webkit-scrollbar{display:none}.sp-toc a{flex:none;padding:5px 12px;border-radius:999px;font-size:14px;font-weight:600;text-decoration:none;color:var(--muted)}
.sp-toc a:hover,.sp-toc a:focus-visible{background:var(--tag);color:var(--link)}
.sp-sec{scroll-margin-top:60px}.sp-sec h3{font:700 17px Georgia,serif;margin:16px 0 4px}.sp-sec h2+h3{margin-top:4px}.sp-sec h3 small{font:500 12.5px Inter,sans-serif;color:var(--muted)}
.sp-sec p{margin:0 0 10px}.sp-ref{font-size:11px;line-height:0;margin-left:2px;white-space:nowrap}.sp-ref a{text-decoration:none}
.sp-limited{background:var(--tag);border:1px solid var(--tagline);border-radius:12px;padding:10px 14px}
.sp-newsp{background:var(--tag);border:1px solid var(--tagline);border-radius:12px;padding:12px 16px;margin:12px 0}.sp-newsp h2{margin:2px 0 6px;font-size:18px}.sp-newsp h3{margin:10px 0 4px;font-size:15px}.sp-newsp p{margin:4px 0}
.sp-newsp-tag{display:inline-block;margin:0!important;font:800 10.5px/1.2 Inter,system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#fff;background:linear-gradient(135deg,#2563eb,#4f46e5);padding:3px 8px;border-radius:999px}.sp-newsp-tag[hidden]{display:none}
.sp-newsp-src{font-size:13px;color:var(--muted)}.sp-newsp-fig{margin:10px 0 0}.sp-newsp-fig img{max-width:100%;height:auto;border-radius:10px;display:block}.sp-newsp-fig figcaption{font-size:12px;color:var(--muted);margin-top:4px}
.sp-fun{margin-top:14px;padding:12px 16px;border-radius:14px;background:var(--tag);border:1px solid var(--tagline)}.sp-fun h3{margin:0 0 4px}.sp-fun ul{margin:0;padding-left:20px}.sp-fun li{margin:4px 0}
.sp-tagh{font-size:13px;color:var(--muted);margin:14px 0 4px!important}.sp-sec .sp-tags{margin:0}
.sp-sim{padding-left:18px;margin:0}.sp-sim li{margin:0 0 8px}.sp-sim i{color:var(--muted)}
.sp-links{display:flex;flex-wrap:wrap;gap:6px 18px}.sp-links a{font-weight:600}
.sp-iucn{display:flex;gap:12px;align-items:center}.sp-cat{flex:none;display:inline-grid;place-items:center;width:44px;height:44px;border-radius:50%;font:700 15px Inter,sans-serif;color:#fff;background:#6b7d72}
.sp-cat.cat-LC{background:#3d8b55}.sp-cat.cat-NT{background:#7d9a2e}.sp-cat.cat-VU{background:#c9a400;color:#1c1c1c}.sp-cat.cat-EN{background:#d9741a}.sp-cat.cat-CR{background:#c4302b}.sp-cat.cat-DD{background:#8a8f8c}.sp-cat.cat-NE{background:#a3aaa6;color:#1c1c1c}.sp-cat.cat-EW{background:#6d3b6a}.sp-cat.cat-EX{background:#2f2f2f}
.sp-tax{display:grid;gap:4px;margin:0 0 10px}.sp-tax div{display:flex;gap:10px;flex-wrap:wrap}.sp-tax dt{min-width:70px;color:var(--muted);font-size:14px}.sp-tax dd{margin:0;flex:1 1 220px;min-width:0}.sp-ety{color:var(--muted)}
.sp-det{margin:10px 0 0}.sp-det summary{cursor:pointer;color:var(--link);font-size:14.5px;font-weight:600}.sp-det ul{margin:8px 0;padding-left:20px;font-size:14.5px}
.sp-refs{padding-left:22px;font-size:14px;margin:0 0 10px}.sp-refs li{margin:0 0 6px;overflow-wrap:anywhere}.sp-refs li:target{background:var(--tag);border-radius:6px}
.sp-dates{display:flex;flex-wrap:wrap;gap:4px 20px;font-size:13px;color:var(--muted);margin-top:14px!important;padding-top:10px;border-top:1px solid var(--line)}
.sp-mapnote{margin:8px 0 0}.sp-cnote{margin:10px 0 0}.sp-cnote p,body.p18 .sv-secs .sp-sec .sp-cnote p{margin:0 0 4px;font-size:14px;line-height:1.5;color:inherit}.sp-cnote li{font-size:14px;line-height:1.5}.sp-cnote ul{margin:0;padding-left:18px}.sp-cnote li{margin:3px 0}.sp-intro-box p{margin:0 0 10px}
.cy-about{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 18px;margin:14px 0 0;max-width:820px}.cy-about p{margin:0 0 8px;line-height:1.6}
.cy-about .sp-ref{font-size:11px}.cy-about .sp-refs{font-size:13px;margin:6px 0 0}.cy-about details summary{cursor:pointer;color:var(--link);font-size:13.5px;font-weight:600}.cy-about .sp-note{margin:4px 0 0}
.sp-head{grid-template-areas:'photo title';grid-template-rows:auto;margin-bottom:0}@media (max-width:720px){.sp-head{grid-template-areas:'photo' 'title'}}
.sp-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sp-fossil-flag{display:inline-block;margin:0 0 8px;padding:3px 12px;border-radius:999px;font-size:13px;font-weight:600;background:#5b4a3a;color:#fff}
.sp-intro2{margin:0 0 12px}
.sp-keybox{margin-top:18px;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:6px 20px 16px}
.sp-keybox .sp-key{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:0 24px;margin:0 0 14px;border-top:0}
.sp-keybox .sp-key div{padding:10px 0;border-bottom:1px solid var(--line)}
.sp-keybox .sp-key dt{font-size:12px;font-weight:600;text-transform:none;letter-spacing:0;color:var(--muted);margin-bottom:2px}
.sp-keybox .sp-key dd{font-weight:500;font-size:15px;line-height:1.45}.sp-keybox .sp-key dd small{display:inline;font-size:13px}
.sp-keybox .sp-key dd .sp-kintro{display:block;margin-top:2px}
.sp-filt{margin:0 0 14px}.sp-filt summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--muted);padding:4px 0;min-height:32px;display:flex;align-items:center;gap:6px}
.sp-filt summary::marker{color:var(--g)}.sp-keybox .sp-fkey{grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:0 20px;margin:0}
.sp-keybox .sp-fkey div{padding:7px 0}.sp-keybox .sp-fkey .sp-fwide{grid-column:1/-1}.sp-keybox .sp-fkey dd{font-size:14.5px}
.sp-unk{color:var(--muted);font-weight:400}
.sp-ftop{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:12px 0 4px}
.sp-ftag{display:inline-flex;align-items:center;gap:4px;padding:4px 11px;border-radius:999px;background:var(--tag,#e3f0dc);border:1px solid var(--line);font-size:13.5px;font-weight:600;line-height:1.3}
.sp-keybox .sp-ftag a{color:var(--text,inherit);text-decoration:none}.sp-keybox .sp-ftag a:hover{color:var(--link-hover)}.sp-ftag small{font-weight:400;color:var(--muted)}
.sp-fmore{display:inline-flex;align-items:center;gap:6px;min-height:0;padding:3px 10px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--muted);font:500 11.5px/1.35 Inter,system-ui,sans-serif;cursor:pointer}
.sp-fmore:hover{border-color:var(--g);color:var(--text,inherit)}
.sp-fmore::after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:translateY(-2px) rotate(45deg);transition:transform .15s ease}
.sp-fmore[aria-expanded=true]::after{transform:translateY(1px) rotate(-135deg)}
.js .sp-keybox .sp-fkey:not(.open){display:none}.sp-keybox .sp-fkey{margin:4px 0 6px;padding-bottom:4px}
.sp-keybox .sp-actions{gap:8px}.sp-keybox .sp-actnote{margin:8px 0 0}
.sp-actions .sp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;border:1px solid transparent;cursor:pointer;font:600 15px Inter,system-ui,sans-serif}
.sp-actions .sp-btn2{border-color:var(--tagline)}.sp-actions .sp-btn span{margin-right:6px}.sp-keybox a.sp-btn{color:#102A20;text-decoration:none}.sp-keybox a.sp-btn2{color:var(--link)}
.sp-keybox a.sp-btn:hover{filter:brightness(1.06)}
@media (max-width:560px){.sp-actions{display:grid;grid-template-columns:1fr 1fr}.sp-actions .sp-btn:only-child{grid-column:1/-1}.sp-keybox{padding:4px 14px 14px}}
.sp-sec a,.sp-keybox a,.sp-intro a{color:var(--link)}
.sp-sec a:not(.sp-btn):hover,.sp-keybox a:not(.sp-btn):hover,.sp-intro a:hover{color:var(--link-hover)}.sp-sec .sp-tags a,.sp-sec .sp-pills a,.sp-ref a{text-decoration:none}
.sp-ext{display:inline-block;margin-left:4px;padding:0 7px;border-radius:999px;font-size:11.5px;font-weight:600;background:#5b4a3a;color:#fff;line-height:1.6}
.sp-terr{color:var(--muted);font-weight:400}.sp-pubr{font-size:.82em}.dg-whonote{display:block;margin-top:6px;color:var(--muted);font-size:.94em}
.sp-fossilfig div{display:flex!important;flex-direction:column;gap:6px;padding:20px;text-align:center;background:repeating-linear-gradient(135deg,var(--line) 0 12px,var(--tag) 12px 24px)!important;color:var(--text)!important}
.sp-fossilfig div{justify-content:center;align-items:center}@media (max-width:720px){.sp-fossilfig div{aspect-ratio:auto!important;min-height:130px}}.sp-fossilfig b{font:700 18px Georgia,serif}.sp-fossilfig span{font-size:14px;max-width:34ch}
.sp-iucn{display:flex;gap:14px;align-items:center;margin:0 0 12px}.sp-iucn p{margin:0!important}.sp-iucn .sp-note{margin:2px 0 0!important}
.sp-ety{color:var(--text)}
.sp-whereh{margin-top:16px!important}
.sp-states{margin-top:12px}.sp-states>summary,.sp-det>summary{cursor:pointer;color:var(--link);font-size:14.5px;font-weight:600;padding:4px 0}
.sp-states .sp-note{margin:6px 0 8px}.sp-refd{margin:0 0 10px}.sp-refd .sp-refs{margin-top:8px}
.sp-prov ul{font-size:14px;color:var(--muted)}
.sp-who{margin:14px 0 0}.sp-who h3{margin:0 0 4px}.sp-person{display:flex;gap:12px;align-items:flex-start;margin:10px 0 0;padding:10px 12px;border:1px solid var(--line);border-radius:14px;background:var(--bg)}
.sp-person img{flex:none;width:64px;height:80px;object-fit:cover;border-radius:10px;background:var(--line)}.sp-person-t{min-width:0}.sp-person p{margin:0 0 2px}
.sp-person-n{font-weight:700}.sp-person-d{font-size:14px}.sp-person-m{font-size:13.5px;color:var(--muted)}
.sp-rel li{break-inside:avoid}
@media (prefers-color-scheme:dark){.sp-fossil-flag,.sp-ext{background:#d8c3a5;color:#2b2016}}
/* v4.81: the snake pills pop out a little under a real mouse, like the app's cards */
@media (hover:hover) and (pointer:fine){.sp-tags a{transition:background .15s,border-color .15s,color .15s,transform .18s ease-out,box-shadow .18s ease-out}.sp-tags a:hover{transform:translateY(-1px) scale(1.04);box-shadow:0 4px 10px rgba(20,60,30,.16)}}
@media (prefers-reduced-motion:reduce){.sp-tags a:hover{transform:none}}
"""

# the field-guide look of the species pages (H23), last in sp.css; every rule is under body.sp-fg, so the country,
# family, genus and region pages that share sp.css are unchanged
FG_CSS = """/* ---- field-guide species pages (H23): everything below only applies to a species page (body.sp-fg) ---- */
body.sp-fg{--fg-deep:#1f5a3a;--fg-ink:#183020;--fg-shadow:0 22px 46px -24px rgba(16,42,32,.42);--fg-ic:#2e7d4f}
@media (prefers-color-scheme:dark){body.sp-fg{--fg-ink:#e3eedf;--fg-shadow:0 22px 46px -24px rgba(0,0,0,.6);--fg-ic:#a8ef94}}
body.sp-fg .sp-main{max-width:1120px}
body.sp-fg .sp-crumbs{margin:2px 0 12px}
/* hero */
body.sp-fg .fg-hero{display:block;position:relative;margin:0;gap:0}
body.sp-fg .fg-hero .sp-photo{margin:0;position:relative;border-radius:24px;overflow:hidden;background:#173f2a;box-shadow:var(--fg-shadow)}
body.sp-fg .fg-hero .sp-photo img,body.sp-fg .fg-hero .sp-sprite{border-radius:0;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;display:block;background:#173f2a}
body.sp-fg .fg-wide .sp-photo img{aspect-ratio:16/7}
body.sp-fg .fg-hero .sp-photo figcaption{position:absolute;right:12px;bottom:12px;margin:0;max-width:min(400px,calc(100% - 24px));padding:5px 11px;border-radius:12px;background:rgba(8,24,15,.66);color:#eef6ea;font-size:12px;line-height:1.35;opacity:1;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
body.sp-fg .fg-hero .sp-photo figcaption a{color:#fff}
body.sp-fg .fg-card{position:relative;z-index:2;margin:-128px 0 0 28px;max-width:660px;min-width:0;background:var(--card);border:1px solid var(--line);border-radius:22px;padding:22px 26px 18px;box-shadow:var(--fg-shadow)}
body.sp-fg .fg-split,body.sp-fg .fg-none,body.sp-fg .fg-fossil{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);grid-template-areas:'photo title';gap:0;align-items:center}
body.sp-fg .fg-split>.sp-photo,body.sp-fg .fg-none>.sp-photo,body.sp-fg .fg-fossil>.sp-photo{grid-area:photo}
body.sp-fg .fg-split>.fg-card,body.sp-fg .fg-none>.fg-card,body.sp-fg .fg-fossil>.fg-card{grid-area:title;margin:0 0 0 -36px;max-width:none}
body.sp-fg .fg-noph div,body.sp-fg .fg-fossil .sp-fossilfig div{aspect-ratio:3/2;min-height:0;border-radius:0;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:28px 56px 28px 28px;text-align:center}
body.sp-fg .fg-noph div{background:radial-gradient(circle at 20% 15%,rgba(124,197,118,.35),transparent 55%),radial-gradient(circle at 85% 90%,rgba(88,179,81,.28),transparent 50%),linear-gradient(135deg,#1f5a3a,#123526);color:#dff5d6}
body.sp-fg .fg-noph svg{color:#9be07c;opacity:.9}body.sp-fg .fg-noph b{font:700 19px Fraunces,Georgia,serif;color:#fff}body.sp-fg .fg-noph span{font-size:13.5px;max-width:34ch;color:#c6dfcf}
body.sp-fg .fg-fossil .sp-fossilfig div{background:radial-gradient(circle at 25% 20%,rgba(255,236,200,.18),transparent 55%),repeating-linear-gradient(160deg,#6b5843 0 18px,#5e4d3a 18px 36px)!important;color:#f3e9da!important}
body.sp-fg .fg-fossil .sp-fossilfig b{color:#fff}
/* the title card */
body.sp-fg .fg-card .sp-fossil-flag{margin:0 0 10px}
body.sp-fg .fg-badges{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
body.sp-fg .fg-b{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font:700 12px/1.4 Inter,system-ui,sans-serif;letter-spacing:.02em;background:var(--tag);color:var(--fg-ink);border:1px solid var(--tagline)}
body.sp-fg .fg-b-danger{background:#fde4dc;color:#8f2a12;border-color:#f0b4a2}body.sp-fg .fg-b-mild{background:#fff0d2;color:#7a4f00;border-color:#efcf8e}body.sp-fg .fg-b-safe{background:#e1f3da;color:#1d5e2c;border-color:#a9cf9c}
body.sp-fg .fg-b-iucn{background:var(--card)}
@media (prefers-color-scheme:dark){body.sp-fg .fg-b-danger{background:#5a2318;color:#ffd5c8;border-color:#8a3a28}body.sp-fg .fg-b-mild{background:#4d3a12;color:#ffe2a6;border-color:#80642a}body.sp-fg .fg-b-safe{background:#1f4d30;color:#c9f2bb;border-color:#3f7f52}}
body.sp-fg .fg-card h1{font:700 clamp(32px,4.6vw,54px)/1.04 Fraunces,Georgia,'Times New Roman',serif;letter-spacing:-.015em;margin:0;overflow-wrap:break-word}
body.sp-fg .fg-card .sp-sci{font-size:19px;margin:8px 0 6px}body.sp-fg .fg-card .sp-sci i{font-family:Fraunces,Georgia,serif}
body.sp-fg .fg-fam{margin:0 0 14px;font-size:14px;color:var(--muted)}body.sp-fg .fg-fam a{color:var(--link);font-weight:600}body.sp-fg .fg-fam small{font-size:13px}
body.sp-fg .fg-card .sp-actions{margin:0;padding-top:14px;border-top:1px solid var(--line)}
body.sp-fg .fg-card .sp-actions>*{min-width:0;white-space:normal;text-align:center}body.sp-fg .fg-card .sp-actnote{font-size:12px;line-height:1.45;margin:10px 0 0}
/* the lead paragraph(s) */
body.sp-fg .fg-lead{max-width:72ch;margin:26px 0 0}
body.sp-fg .fg-lead .sp-intro{font-size:18.5px;line-height:1.65;color:var(--fg-ink);margin:0 0 12px}
body.sp-fg .fg-lead .sp-intro2,body.sp-fg .fg-lead p{font-size:17px;line-height:1.7;max-width:72ch}
/* quick facts */
body.sp-fg .sp-keybox{margin-top:22px;border-radius:22px;padding:8px 22px 20px;box-shadow:0 1px 0 rgba(16,42,32,.04)}
body.sp-fg .fg-kh{font:700 12.5px/1.2 Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.09em;color:var(--muted);margin:14px 0 0}
body.sp-fg .sp-keybox .fg-qf{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,232px),1fr));gap:10px;margin:8px 0 0;border:0}
body.sp-fg .sp-keybox .fg-qf>div{position:relative;padding:12px 14px 12px 56px;border:1px solid var(--line);border-radius:16px;background:var(--bg);min-width:0}
body.sp-fg .fg-qf>div::before{content:"";position:absolute;left:12px;top:12px;width:32px;height:32px;border-radius:10px;background:var(--tag)}
body.sp-fg .fg-qf>div::after{content:"";position:absolute;left:19px;top:19px;width:18px;height:18px;background:var(--fg-ic);-webkit-mask:center/contain no-repeat;mask:center/contain no-repeat}
body.sp-fg .sp-keybox .fg-qf dt{font:700 11.5px/1.3 Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);margin:0 0 3px}
body.sp-fg .sp-keybox .fg-qf dd{font-size:15px;font-weight:600;line-height:1.45;color:var(--fg-ink)}
body.sp-fg .sp-keybox .fg-qf div[data-k=unk]{grid-column:1/-1}
body.sp-fg .fg-qf .sp-cat{width:30px;height:22px;border-radius:6px;font-size:11.5px;margin-right:4px;vertical-align:1px;display:inline-grid}
body.sp-fg .fg-more{font-size:13px;font-weight:600;white-space:nowrap}
/* contents bar and sections */
body.sp-fg .sp-toc{margin:22px 0 0;padding:8px 6px;border:1px solid var(--line);border-radius:999px;background:var(--card);top:8px;box-shadow:0 8px 20px -16px rgba(16,42,32,.5)}
body.sp-fg .sp-toc a{padding:6px 13px}
body.sp-fg .sp-sec{border-radius:22px;padding:22px 28px 24px;margin-top:20px;scroll-margin-top:72px}
body.sp-fg .sp-sec>h2{font:700 27px/1.2 Fraunces,Georgia,serif;margin:0 0 12px;letter-spacing:-.01em}
body.sp-fg .sp-sec p,body.sp-fg .sp-sec .sp-rcg,body.sp-fg .sp-sec .sp-sim,body.sp-fg .sp-fun,body.sp-fg .fg-gap{max-width:72ch}
body.sp-fg .sp-sec p,body.sp-fg .sp-sec li{line-height:1.68}body.sp-fg .sp-sec>p,body.sp-fg .sp-sec>.sp-rcg{font-size:16.5px}
body.sp-fg .sp-sec h3{margin-top:20px}
body.sp-fg .fg-gap{margin:16px 0 0;padding:12px 16px;border:1.5px dashed var(--tagline);border-radius:14px;font-size:14.5px;line-height:1.55;color:var(--muted)}body.sp-fg .fg-gap b{color:var(--fg-ink)}
body.sp-fg #conservation .sp-iucn{align-items:flex-start}body.sp-fg #conservation .sp-cat{width:52px;height:52px;font-size:17px}
/* size to scale */
body.sp-fg .fg-size{margin:2px 0 18px;padding:14px 18px 10px;border:1px solid var(--line);border-radius:16px;background:var(--bg);max-width:720px}
body.sp-fg .fg-size figcaption{font:700 12px/1.2 Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:0 0 8px}
body.sp-fg .fg-srow{display:grid;grid-template-columns:112px minmax(0,1fr) 132px;grid-template-areas:'l t v';align-items:center;gap:6px 12px;margin:8px 0}
body.sp-fg .fg-sl{grid-area:l;font-size:13.5px;color:var(--muted)}body.sp-fg .fg-srow b{grid-area:v;font-size:14.5px;white-space:nowrap}
body.sp-fg .fg-strack{grid-area:t;position:relative;height:14px;border-radius:999px;background:var(--tag)}
body.sp-fg .fg-sbar{position:absolute;top:0;bottom:0;left:0;border-radius:999px;background:#a9d99e}
body.sp-fg .fg-srange{position:absolute;top:0;bottom:0;right:0;border-radius:999px;background:#2f8a3a;min-width:6px}
body.sp-fg .fg-young .fg-srange{background:#7cc576}
body.sp-fg .fg-tickrow{margin:0}body.sp-fg .fg-sticks{grid-area:t;position:relative;height:18px;border-top:1px solid var(--line)}
body.sp-fg .fg-sticks span{position:absolute;top:0;height:5px;border-left:1px solid var(--muted);font-size:11px;color:var(--muted);padding:5px 0 0;transform:translateX(-50%);text-indent:0;white-space:nowrap;line-height:1}
body.sp-fg .fg-sticks span:first-child{transform:none}body.sp-fg .fg-sticks span:last-child{transform:translateX(-100%)}
body.sp-fg .fg-size .sp-note{margin:8px 0 0}
/* related species: photo cards */
body.sp-fg .sp-rel.fg-rel{columns:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:12px;padding:0;margin:8px 0 6px;list-style:none}
body.sp-fg .fg-rel li{margin:0;min-width:0}
body.sp-fg .fg-rc{display:flex;flex-direction:column;height:100%;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--bg);color:var(--fg-ink);text-decoration:none;transition:transform .18s ease-out,box-shadow .18s ease-out,border-color .15s}
body.sp-fg .fg-rc img,body.sp-fg .fg-rnoph{width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;display:block;background:var(--tag)}
body.sp-fg .fg-rnoph,body.sp-fg .fg-cnoph{background:repeating-linear-gradient(135deg,var(--tag) 0 10px,var(--bg) 10px 20px)}
body.sp-fg .fg-rt{padding:8px 10px 10px;font-size:13px;line-height:1.35;overflow-wrap:anywhere}body.sp-fg .fg-rn{display:block;font-weight:700;font-size:14px;color:var(--link)}
body.sp-fg .fg-rt i{color:var(--muted);font-size:12.5px}
@media (hover:hover) and (pointer:fine){body.sp-fg .fg-rc:hover{transform:translateY(-2px);box-shadow:0 10px 22px -14px rgba(16,42,32,.55);border-color:var(--tagline)}}
@media (prefers-reduced-motion:reduce){body.sp-fg .fg-rc{transition:none}body.sp-fg .fg-rc:hover{transform:none}}
/* Compare with... */
body.sp-fg .fg-cmp{margin:22px 0 4px;padding:16px 18px;border:1px solid var(--line);border-radius:18px;background:var(--bg)}
body.sp-fg .fg-cmp h3{margin:0 0 8px}body.sp-fg .fg-cpick{display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:600;margin:0 0 10px;flex-wrap:wrap}
body.sp-fg .fg-cpick select{font:inherit;font-weight:500;max-width:100%;padding:6px 10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--text)}
body.sp-fg .fg-ctw{overflow-x:auto;max-width:100%}
body.sp-fg .fg-ct{width:100%;max-width:880px;border-collapse:collapse;table-layout:fixed;font-size:14px;line-height:1.45}
body.sp-fg .fg-ct thead th{vertical-align:top;text-align:left;padding:0 8px 10px;font-weight:400}
body.sp-fg .fg-ct thead td{width:118px}
body.sp-fg .fg-ct thead img,body.sp-fg .fg-cnoph{display:block;width:100%;max-width:220px;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:10px;margin:0 0 6px}
body.sp-fg .fg-cn{display:block;font-weight:700;color:var(--fg-ink)}body.sp-fg .fg-ct thead i{font-size:12.5px;color:var(--muted)}
body.sp-fg .fg-ct tbody th{text-align:left;font:700 11.5px/1.3 Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);padding:9px 8px 9px 0;vertical-align:top}
body.sp-fg .fg-ct tbody td{padding:9px 8px;border-top:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}body.sp-fg .fg-ct tbody th{border-top:1px solid var(--line)}
/* phones */
@media (max-width:760px){
body.sp-fg .fg-hero .sp-photo{border-radius:18px}
body.sp-fg .fg-wide .sp-photo img{aspect-ratio:3/2}
body.sp-fg .fg-card{margin:-34px 10px 0;padding:18px 18px 14px;border-radius:18px}
body.sp-fg .fg-split,body.sp-fg .fg-none,body.sp-fg .fg-fossil{display:block}
body.sp-fg .fg-split>.fg-card,body.sp-fg .fg-none>.fg-card,body.sp-fg .fg-fossil>.fg-card{margin:-34px 10px 0}
body.sp-fg .fg-noph div,body.sp-fg .fg-fossil .sp-fossilfig div{aspect-ratio:auto!important;min-height:170px;padding:22px 18px 50px}
body.sp-fg .fg-hero .sp-photo figcaption{right:8px;bottom:8px;font-size:11px;padding:4px 9px}
body.sp-fg .fg-wide .sp-photo figcaption,body.sp-fg .fg-split .sp-photo figcaption{position:static;max-width:none;border-radius:0;background:#173f2a;-webkit-backdrop-filter:none;backdrop-filter:none;padding:7px 12px 40px}
body.sp-fg .fg-lead{margin-top:20px}body.sp-fg .fg-lead .sp-intro{font-size:17.5px}
body.sp-fg .sp-keybox{padding:6px 14px 16px;border-radius:18px}
body.sp-fg .sp-sec{padding:18px 16px 20px;border-radius:18px}body.sp-fg .sp-sec>h2{font-size:23px}
body.sp-fg .sp-toc{border-radius:14px}
body.sp-fg .fg-srow{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:'l v' 't t';gap:4px 10px;margin:10px 0}
body.sp-fg .sp-rel.fg-rel{grid-template-columns:repeat(auto-fill,minmax(min(124px,calc(50% - 5px)),1fr));gap:10px}
body.sp-fg .fg-cmp{padding:14px 12px}body.sp-fg .fg-ct{font-size:13px}body.sp-fg .fg-ct thead td{width:64px}
body.sp-fg .fg-ct tbody th{font-size:10.5px;letter-spacing:.03em}
}
@media (max-width:380px){body.sp-fg .fg-card{margin:-28px 6px 0;padding:16px 14px 12px}body.sp-fg .fg-card h1{font-size:30px}body.sp-fg .sp-keybox .fg-qf>div{padding-left:52px}}
body.sp-fg .fg-qf div[data-k=venom]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=size]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='2.5' y='8' width='19' height='8' rx='1.5'/%3E%3Cpath d='M6.5 8v3M10.5 8v4M14.5 8v3M18.5 8v2'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='2.5' y='8' width='19' height='8' rx='1.5'/%3E%3Cpath d='M6.5 8v3M10.5 8v4M14.5 8v3M18.5 8v2'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=range]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 21s-6.5-5.8-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.2 12 21 12 21z'/%3E%3Ccircle cx='12' cy='9.8' r='2.3'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 21s-6.5-5.8-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.2 12 21 12 21z'/%3E%3Ccircle cx='12' cy='9.8' r='2.3'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=diet]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 3v7a2 2 0 0 0 4 0V3M9 12v9M16.5 3c-2.2 2-2.2 7.5 0 9.5V21'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 3v7a2 2 0 0 0 4 0V3M9 12v9M16.5 3c-2.2 2-2.2 7.5 0 9.5V21'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=reproduction]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3c3.6 0 6.2 6 6.2 10.3a6.2 6.2 0 0 1-12.4 0C5.8 9 8.4 3 12 3z'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3c3.6 0 6.2 6 6.2 10.3a6.2 6.2 0 0 1-12.4 0C5.8 9 8.4 3 12 3z'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=activity]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='4'/%3E%3Cpath d='M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='4'/%3E%3Cpath d='M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=habitat]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 19.5C5 11 11 5 19.5 5 19.5 13.5 13.5 19.5 5 19.5zM5 19.5l7.5-7.5'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 19.5C5 11 11 5 19.5 5 19.5 13.5 13.5 19.5 5 19.5zM5 19.5l7.5-7.5'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=conservation]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3l7 3v5.2c0 4.4-3 8.3-7 9.8-4-1.5-7-5.4-7-9.8V6z'/%3E%3Cpath d='M9 12l2 2 4-4'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3l7 3v5.2c0 4.4-3 8.3-7 9.8-4-1.5-7-5.4-7-9.8V6z'/%3E%3Cpath d='M9 12l2 2 4-4'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=status]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 8l9-4 9 4-9 4zM3 12.5l9 4 9-4M3 17l9 4 9-4'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 8l9-4 9 4-9 4zM3 12.5l9 4 9-4M3 17l9 4 9-4'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=geological]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 8l9-4 9 4-9 4zM3 12.5l9 4 9-4M3 17l9 4 9-4'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 8l9-4 9 4-9 4zM3 12.5l9 4 9-4M3 17l9 4 9-4'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=first]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5zM5 20.5V5.5'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5zM5 20.5V5.5'/%3E%3C/svg%3E")}
body.sp-fg .fg-qf div[data-k=unk]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .9-1 1.6M12 17h.01'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .9-1 1.6M12 17h.01'/%3E%3C/svg%3E")}
"""

# v5.57: shared by the species pages (sp.js), the country / family / genus / region / city pages (country.js)
# and the A-Z directory (inline): no SnakeList page ever reloads SnakeList when it can go Back to it,
# and Enter in a search box puts a phone's keyboard away instead of doing anything else
# v6.79 (Eduardo, 8 Dec 2026) - every species page: the panel with the name and buttons sits NEXT TO the photo on a computer
# (not on top of it), the sentences are in the middle of the page, Want to see is the card's star pill on the photo, the
# buttons are less tall, and a snake with no photo has a "Have a photo?" button. Last in sp.css, so it wins over FG_CSS.
TASKA_CSS = """/* ---- v6.79 species pages: photo beside the title panel, centred text, Want to see on the photo ---- */
body.sp-fg .fg-hero .sp-photo .fg-want{position:absolute;top:12px;right:12px;z-index:3;box-shadow:0 2px 10px rgba(0,0,0,.25)}
body.sp-fg .fg-card .sp-actions .sl-cb{padding:5px 11px;min-height:30px;font-size:12.5px;line-height:1.2}
body.sp-fg .fg-card .sp-actions .sl-cb.sl-cb-3d{min-width:46px}
body.sp-fg .fg-noph .fg-sendph{margin-top:6px;padding:6px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.12);color:#fff;font:600 13px/1.3 Inter,system-ui,sans-serif;cursor:pointer}
body.sp-fg .fg-noph .fg-sendph:hover{background:rgba(255,255,255,.22);border-color:#fff}
body.sp-fg .fg-noph .fg-sendph:focus-visible{outline:3px solid #9be07c;outline-offset:2px}
@media (min-width:761px){
body.sp-fg .fg-hero.fg-wide,body.sp-fg .fg-hero.fg-split,body.sp-fg .fg-hero.fg-none,body.sp-fg .fg-hero.fg-fossil{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);grid-template-areas:'photo title';gap:26px;align-items:center}
body.sp-fg .fg-hero>.sp-photo{grid-area:photo;align-self:center}
body.sp-fg .fg-hero>.fg-card,body.sp-fg .fg-split>.fg-card,body.sp-fg .fg-none>.fg-card,body.sp-fg .fg-fossil>.fg-card{grid-area:title;margin:0;max-width:none}
body.sp-fg .fg-wide .sp-photo img{aspect-ratio:3/2}
body.sp-fg .fg-card h1{font-size:clamp(30px,3.4vw,46px)}
body.sp-fg .fg-lead{margin-left:auto;margin-right:auto}
}
@media (max-width:760px){
body.sp-fg .fg-hero>.fg-card,body.sp-fg .fg-split>.fg-card,body.sp-fg .fg-none>.fg-card,body.sp-fg .fg-fossil>.fg-card{margin:12px 0 0;box-shadow:none}
body.sp-fg .fg-wide .sp-photo figcaption,body.sp-fg .fg-split .sp-photo figcaption{padding-bottom:7px}
body.sp-fg .fg-noph div,body.sp-fg .fg-fossil .sp-fossilfig div{padding-bottom:22px}
}
@media (min-width:900px){
body.sp-fg .sp-sec{padding-left:max(28px,calc((100% - 760px) / 2));padding-right:max(28px,calc((100% - 760px) / 2))}
body.sp-fg .sp-sec p,body.sp-fg .sp-sec .sp-rcg,body.sp-fg .sp-sec .sp-sim,body.sp-fg .sp-fun,body.sp-fg .fg-gap,body.sp-fg .fg-size{max-width:none}
}
"""
# v7.04 pages: the hero's list buttons (Favourite / Follow / Add sighting / Compare), its range + status + intro fact, the
# "My sightings & lists" block and the video. Last in sp.css, so the generic pages and the pro examples look the same.
SX_CSS = """/* ---- v7.04 pages: species actions, hero facts, video ---- */
body.sp-fg{--sx-amber:#9a6408;--sx-amber-bg:rgba(242,179,61,.16);--sx-amber-line:rgba(201,138,18,.55)}
@media (prefers-color-scheme:dark){body.sp-fg{--sx-amber:#ffcf6e;--sx-amber-bg:rgba(242,179,61,.18);--sx-amber-line:rgba(242,179,61,.55)}}
.sx-acts{margin:0}
.sx-acts-main,.sx-acts-sub{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.sx-acts-sub{margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}
body.sp-fg .fg-card .sp-actions{display:block}
body.sp-fg .sx-acts .sl-cb{padding:6px 11px;min-height:32px;font-size:13px;line-height:1.2}
.sx-tog,.sx-cmp{display:inline-flex;align-items:center;gap:5px;box-sizing:border-box;min-height:32px;padding:6px 11px 6px 9px;border-radius:999px;border:1px solid var(--cb-line);background:transparent;color:var(--cb-text);
font:600 13px/1.2 Inter,system-ui,sans-serif;text-decoration:none;white-space:nowrap;cursor:pointer;transition:border-color .15s ease,background-color .15s ease,color .15s ease}
.sx-tog:hover,.sx-cmp:hover{border-color:var(--cb-line-hover);color:var(--cb-text)}
.sx-tog:focus-visible,.sx-cmp:focus-visible,.sx-act:focus-visible,.sx-vplay:focus-visible,.sx-undo:focus-visible{outline:3px solid #58b351;outline-offset:2px}
.sx-ic{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.sx-tog .sx-on,.sx-tog.is-on .sx-off{display:none}.sx-tog.is-on .sx-on{display:inline}
.sx-tog.is-on{background:var(--sx-amber-bg);border-color:var(--sx-amber-line);color:var(--sx-amber)}
.sx-tog.is-on .sx-ic{fill:currentColor}
.sx-cmp{border-style:dashed;font-weight:500;color:var(--muted)}
body.sp-fg .sx-acts a.sl-cb.sl-cb-more,body.sp-fg .sx-acts a.sl-cb.sl-cb-more:hover{color:#fff}
body.sp-fg :is(.sx-acts,.sx-yours) a.sx-tog{color:var(--cb-text)}
body.sp-fg :is(.sx-acts,.sx-yours) a.sx-tog.is-on{color:var(--sx-amber)}
body.sp-fg .sx-acts a.sx-cmp{color:var(--muted)}
.sx-say{min-height:0;margin:8px 0 0;font:500 13px/1.45 Inter,system-ui,sans-serif;color:var(--muted)}
.sx-say:empty{display:none}
.sx-say a{margin-left:4px;font-weight:600}
.sx-undo{margin-left:4px;padding:2px 10px;border:1px solid var(--cb-line);border-radius:999px;background:transparent;color:var(--cb-text);font:600 12.5px/1.5 Inter,system-ui,sans-serif;cursor:pointer}
.sx-meta{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 14px;margin:12px 0 0;padding:10px 0 0;border-top:1px solid var(--line);font-size:14.5px;line-height:1.45}
.sx-meta>div{display:contents}
.sx-meta dt{margin:0;padding-top:2px;font:700 11px/1.5 Inter,system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}
.sx-meta dd{margin:0;min-width:0;overflow-wrap:anywhere}
.sx-meta .sp-cat{display:inline-block;width:auto;height:auto;padding:1px 6px;border-radius:6px;font-size:11px;line-height:1.5;vertical-align:1px}
body.sp-fg .sx-fact{margin:12px 0 2px;padding:2px 0 2px 12px;border-left:3px solid #58b351;font:italic 400 16px/1.5 Fraunces,Georgia,serif;color:var(--text)}
body.sp-fg .fg-card .sx-meta+.sx-fact{margin-top:12px}
.sx-yours .sx-ystate{font-weight:600}
.sx-yacts{margin:4px 0 4px}
body.sp-fg .sx-yours .sl-cb-want{background:transparent;color:var(--cb-text);border-color:var(--cb-line);border-radius:8px;padding:6px 12px;font-size:13px}
body.sp-fg .sx-yours .sl-cb-want.is-on{background:var(--cb-wish-on);border-color:var(--cb-wish-on);color:var(--cb-wish-on-text)}
.sx-video{margin:4px 0 6px}
.sx-vplay{position:relative;display:block;width:100%;max-width:720px;aspect-ratio:var(--ar,16/9);padding:0;border:0;border-radius:14px;overflow:hidden;background:#123526;cursor:pointer}
.sx-vplay img{display:block;width:100%;height:100%;object-fit:cover}
.sx-vbtn{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:inline-flex;align-items:center;gap:8px;padding:9px 16px 9px 12px;border-radius:999px;background:rgba(10,22,14,.78);color:#fff;font:600 14px/1.2 Inter,system-ui,sans-serif;white-space:nowrap;transition:background-color .15s ease}
.sx-vbtn svg{width:20px;height:20px;fill:#fff}
.sx-vplay:hover .sx-vbtn{background:#256846}
.sx-video video{display:block;width:100%;max-width:720px;aspect-ratio:var(--ar,16/9);border-radius:14px;background:#000}
.sx-video figcaption{max-width:720px;margin:8px 0 0;font-size:13px;line-height:1.5;color:var(--muted)}
.sx-vt{display:block;color:var(--text);font-weight:600}
.sx-vfail{margin:0;padding:14px 16px;border:1px dashed var(--line);border-radius:14px;color:var(--muted)}
.sp-actnote:empty{display:none}
@media (max-width:760px){.sx-acts-main{gap:7px}.sx-tog,.sx-cmp,body.sp-fg .sx-acts .sl-cb{min-height:36px}}
@media (max-width:560px){.sx-acts-main{display:grid;grid-template-columns:1fr 1fr}.sx-acts-main>*{justify-content:center;width:100%;min-width:0}body.sp-fg .sx-acts-main .sl-cb{min-height:36px}}
"""
# v7.04 pages: the topic cards grouped into field-guide sections (sx_layout), and the contents list as a compact scrolling row of
# chips on phones and tablets (it was a jump menu) - appended to sv.css
P18_CSS = """/* ---- p18 species pages (18 Dec): premium field-guide layout. Only body.p18 (the living + fossil species pages built by
   PAGE; the pro pages and the country/family/genus pages are unchanged). Fonts and palette are SnakeList's own. ---- */
body.p18{--p18-ink:#1d2a22;--p18-soft:#46584c;--p18-h:#1b5434;--p18-chip:#e8f2e3;--p18-chip-line:#cfe2c7}
@media (prefers-color-scheme:dark){body.p18{--p18-ink:#e9f2eb;--p18-soft:#c3d8c9;--p18-h:#e3f6dc;--p18-chip:rgba(255,255,255,.08);--p18-chip-line:rgba(255,255,255,.2)}}
/* hero: photo and title are one panel; the photo fills its half (no floating picture with empty space above and below) */
@media (min-width:900px){
body.p18 .fg-split,body.p18 .fg-none,body.p18 .fg-fossil,body.p18 .fg-wide{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);grid-template-areas:'photo title';align-items:stretch;
  background:var(--card);border:1px solid var(--line);border-radius:26px;box-shadow:var(--fg-shadow)}
body.p18 .fg-hero>.sp-photo{grid-area:photo;height:100%;border-radius:25px 0 0 25px;box-shadow:none}
body.p18 .fg-hero .sp-photo img,body.p18 .fg-hero .sp-sprite{height:100%;min-height:440px;aspect-ratio:auto!important}
body.p18 .fg-hero .fg-noph,body.p18 .fg-hero .sp-fossilfig{display:flex}
body.p18 .fg-hero .p18-lo img{position:relative;z-index:1;object-fit:contain;background:none}
body.p18 .fg-card h1{font-size:clamp(30px,3.3vw,44px)}
body.p18 .fg-hero .fg-noph>div,body.p18 .fg-hero .sp-fossilfig>div{flex:1;aspect-ratio:auto!important;min-height:400px;padding:28px}
body.p18 .fg-hero>.fg-card{grid-area:title;margin:0!important;max-width:none;border:0;border-radius:0 25px 25px 0;box-shadow:none;background:none;padding:32px 36px 26px;
  display:flex;flex-direction:column;justify-content:center}
}
@media (max-width:899px){
body.p18 .fg-hero{display:block!important;background:var(--card);border:1px solid var(--line);border-radius:22px;box-shadow:var(--fg-shadow)}
body.p18 .fg-hero>.sp-photo{border-radius:21px 21px 0 0;box-shadow:none}
body.p18 .fg-hero .sp-photo img{aspect-ratio:4/3!important}
body.p18 .fg-hero .p18-lo img{aspect-ratio:3/2!important;object-fit:cover}
body.p18 .fg-hero .sp-photo figcaption{position:static!important;max-width:none!important;border-radius:0!important;padding:7px 14px!important;background:#163a28!important;font-size:11.5px}
body.p18 .fg-hero>.fg-card{margin:0!important;border:0;border-radius:0 0 22px 22px;box-shadow:none;background:none;padding:18px 18px 16px}
body.p18 .fg-hero .fg-noph>div,body.p18 .fg-hero .sp-fossilfig>div{padding:26px 18px!important}
}
body.p18 .fg-card h1{color:var(--p18-h)}
body.p18 .fg-card>.sp-fossil-flag{align-self:flex-start;max-width:100%}
body.p18 .p18-bg{display:none}
body.p18 .p18-lo .p18-bg{display:block;position:absolute;inset:-24px;background:center/cover no-repeat;filter:blur(22px) saturate(.9) brightness(.62);z-index:0;pointer-events:none}
body.p18 .p18-lo{overflow:hidden;isolation:isolate}
body.p18 .p18-lo figcaption,body.p18 .p18-lo .sp-want,body.p18 .p18-lo>a,body.p18 .p18-lo>button{z-index:2}
body.p18 .fg-card .sp-sci{color:var(--p18-soft)}
body.p18 .fg-badges{gap:6px}
body.p18 .fg-b{font-size:12px;padding:4px 11px}
body.p18 .p18-dgb{text-decoration:none;gap:6px}
body.p18 .p18-dgb.dg-kf-medical{background:var(--dg-med);color:var(--dg-med-ink);border-color:var(--dg-med-line)}
body.p18 .p18-dgb.dg-kf-injury{background:var(--dg-inj);color:var(--dg-inj-ink);border-color:var(--dg-inj-line)}
body.p18 .p18-dgb.dg-kf-low{background:var(--dg-low);color:var(--dg-low-ink);border-color:var(--dg-low-line)}
body.p18 .p18-dgb.dg-kf-unknown{background:var(--dg-unk);color:var(--dg-unk-ink);border-color:var(--dg-unk-line)}
body.p18 .p18-dgb::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
body.p18 .p18-dgk{font-weight:500;opacity:.85}
body.p18 .fg-fam{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;color:var(--p18-soft)}
body.p18 .fg-fam a{display:inline-flex;align-items:center;padding:3px 11px;border:1px solid var(--p18-chip-line);border-radius:999px;background:var(--p18-chip);text-decoration:none}
body.p18 .fg-fam a:hover{border-color:var(--link)}
body.p18 .p18-fam{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;margin:6px 0 14px}
body.p18 .p18-tx{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0}
body.p18 .p18-tx small{font-size:13px;color:var(--p18-soft)}
body.p18 .p18-txl,body.p18 .sx-meta dt{font:700 11.5px/1.3 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
body.p18 .sx-meta{grid-template-columns:62px minmax(0,1fr);column-gap:0}
body.p18 .sx-meta{grid-template-columns:minmax(62px,max-content) minmax(0,1fr)}body.p18 .sx-meta dt{padding-inline-end:8px}
body.p18 .fg-hero .p18-lo .p18-bg{filter:blur(22px) saturate(.85) brightness(.82)}
@media (max-width:899px){body.p18 .fg-hero .p18-lo .p18-bg{display:none!important}}
/* p18 (lead review): a small photo fills its half (cover) whenever that enlarges it at most ~1.6x (panel <= 870x580 for a
   540x360 photo); only a taller panel keeps the whole photo over its blurred copy. The title half gets more room on these
   pages, so the panel is shorter and the photo fills it on almost all of them. */
@media (min-width:900px){
body.p18 .fg-hero:has(.p18-lo){grid-template-columns:minmax(0,1fr) minmax(0,1.05fr)}
body.p18 .fg-hero:has(.p18-lo)>.fg-card{padding:28px 30px 22px}
body.p18 .fg-hero .p18-lo{container:p18ph/size;min-height:400px}
}
@container p18ph (max-height:580px) and (max-width:870px){
body.p18 .fg-hero .p18-lo img{object-fit:cover}
body.p18 .fg-hero .p18-lo .p18-bg{display:none}
}
body.p18 .fg-qf a.dg-kf{border-radius:10px;padding:3px 10px;line-height:1.35}
/* the lead */
body.p18 .fg-lead{margin:30px auto 0;max-width:760px}
body.p18 .fg-lead .sp-intro{color:var(--p18-ink);font-size:19px}
/* quick facts: one size of tile, a source label under each fact */
body.p18 .p18-qf{margin-top:28px;padding:22px 24px 18px}
body.p18 .p18-qf .fg-kh{margin:0 0 14px;font:700 24px/1.2 Fraunces,Georgia,serif;text-transform:none;letter-spacing:-.01em;color:var(--p18-h)}
body.p18 .p18-qf .fg-qf{grid-template-columns:repeat(auto-fill,minmax(min(100%,236px),1fr));gap:12px;margin:0}
body.p18 .p18-qf .fg-qf>div{display:flex;flex-direction:column;min-height:96px;padding:14px 16px 12px 58px;border-radius:16px;background:var(--bg)}
body.p18 .p18-qf .fg-qf>div[data-k]{grid-column:auto}
body.p18 .p18-qf .fg-qf dd{color:var(--p18-ink);flex:1}
body.p18 .p18-qf .fg-qf dd small{color:var(--p18-soft);font-weight:500}
body.p18 .p18-qs{display:block;margin-top:8px;padding-top:6px;border-top:1px solid var(--line);font:500 11.5px/1.35 Inter,system-ui,sans-serif;color:var(--muted)}
body.p18 .p18-qs a{color:var(--muted);text-decoration:none;font-weight:600}body.p18 .p18-qs a:hover{color:var(--link);text-decoration:underline}
body.p18 .p18-qf-nd{margin:12px 0 0;font-size:13.5px;line-height:1.5;color:var(--muted);max-width:none}
body.p18 .p18-filt{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:14px 0 0;padding-top:12px;border-top:1px solid var(--line)}
body.p18 .p18-filt-h{font:700 11px/1.3 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
body.p18 .p18-filt .sp-ftop{padding:0}
body.p18 .p18-filt .sp-fkey{flex-basis:100%}
body.p18 .fg-qf div[data-k=family]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='5' r='2.5'/%3E%3Ccircle cx='5' cy='19' r='2.5'/%3E%3Ccircle cx='19' cy='19' r='2.5'/%3E%3Cpath d='M12 7.5V12M12 12l-6 4.6M12 12l6 4.6'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='5' r='2.5'/%3E%3Ccircle cx='5' cy='19' r='2.5'/%3E%3Ccircle cx='19' cy='19' r='2.5'/%3E%3Cpath d='M12 7.5V12M12 12l-6 4.6M12 12l6 4.6'/%3E%3C/svg%3E")}
body.p18 .fg-qf div[data-k=danger]::after{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3.5 2.8 19.5h18.4z'/%3E%3Cpath d='M12 10v4.5M12 17.2v.1'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3.5 2.8 19.5h18.4z'/%3E%3Cpath d='M12 10v4.5M12 17.2v.1'/%3E%3C/svg%3E")}
/* sections: encyclopedia headings, readable body text, sources at the foot */
body.p18 .sv-layout{margin-top:30px;gap:30px}
body.p18 .sv-secs .sp-sec{padding:26px 34px 26px;margin-bottom:20px}
body.p18 .sv-secs .sp-sec>h2{font-size:28px;color:var(--p18-h);margin:0 0 18px;padding-bottom:14px;border-bottom:1px solid var(--line)}
body.p18 .sv-secs .sp-sec>h2::before{width:6px;height:24px}
body.p18 .sv-secs .sp-sec p,body.p18 .sv-secs .sp-sec li,body.p18 .sv-secs .sv-dl dd{color:var(--p18-ink)}
body.p18 .sv-secs .sp-sec p{font-size:16.5px;line-height:1.7}
body.p18 .sv-secs .sp-sec .sp-note,body.p18 .sv-secs .sp-sec p.sp-note{color:var(--p18-soft);font-size:14px;line-height:1.55}
body.p18 .sv-secs .sp-sec h3,body.p18 .sx-h3{color:var(--p18-h)}
body.p18 .sx-sub+.sx-sub{margin-top:24px;padding-top:20px}
body.p18 .p18-src{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:20px 0 0!important;padding-top:14px;border-top:1px dashed var(--line);font-size:12.5px!important;line-height:1.4!important;max-width:none!important}
body.p18 .p18-src span{margin-right:4px;font:700 11px/1.3 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
body.p18 .p18-src a{display:inline-flex;padding:3px 10px;border:1px solid var(--p18-chip-line);border-radius:999px;background:var(--p18-chip);color:var(--p18-soft)!important;font-weight:600;text-decoration:none}
body.p18 .p18-src a:hover{border-color:var(--link);color:var(--link)!important}
/* references: numbered, the publisher as a label, then the full citation */
body.p18 .p18-refs{padding-left:2.2em}
body.p18 .p18-refs li{margin:0 0 9px;padding-left:2px;font-size:14.5px;line-height:1.5}
body.p18 .p18-refs li::marker{color:var(--muted);font-weight:700}
body.p18 .p18-rl{display:inline-block;margin:0 8px 2px 0;padding:1px 8px;border-radius:6px;background:var(--p18-chip);border:1px solid var(--p18-chip-line);font:700 11px/1.6 Inter,system-ui,sans-serif;color:var(--p18-soft);vertical-align:1px}
body.p18 .p18-refs li:target{background:var(--sv-em-soft);border-radius:8px;outline:6px solid var(--sv-em-soft)}
@media (max-width:760px){
body.p18 .fg-lead{margin-top:22px}body.p18 .fg-lead .sp-intro{font-size:17.5px}
body.p18 .p18-qf{padding:16px 14px 14px}body.p18 .p18-qf .fg-kh{font-size:22px}
body.p18 .p18-qf .fg-qf{grid-template-columns:1fr 1fr;gap:8px}
body.p18 .p18-qf .fg-qf>div{min-height:0;padding:12px 12px 10px}
body.p18 .fg-qf>div::before,body.p18 .fg-qf>div::after{display:none}
body.p18 .sv-secs .sp-sec{padding:20px 16px 20px}
body.p18 .sv-secs .sp-sec>h2{font-size:23px;margin-bottom:14px;padding-bottom:10px}
body.p18 .sv-secs .sp-sec p{font-size:16px}
}
@media (max-width:359px){body.p18 .p18-qf .fg-qf{grid-template-columns:1fr}}
"""
SX_SV_CSS = """/* ---- v7.04 pages: grouped sections; on phones the contents list is one scrolling row ---- */
body.sp-fg .sv-secs .sx-g{padding-bottom:20px}
body.sp-fg .sx-sub+.sx-sub,body.sp-fg .sx-g>h2+.sx-sub+.sx-sub{margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}
body.sp-fg .sx-h3{margin:0 0 8px;font:700 19px/1.25 Fraunces,Georgia,serif;color:var(--text)}
body.sp-fg .sx-sub h4{margin:14px 0 4px;font:700 14.5px/1.35 Inter,system-ui,sans-serif;color:var(--text)}
body.sp-fg .sx-sub .sx-h3+h4{margin-top:4px}
body.sp-fg .sx-nd{margin:16px 0 0;padding:10px 14px;border:1px dashed var(--line);border-radius:12px;color:var(--muted);font-size:14px;line-height:1.5;max-width:none}
body.sp-fg .sx-nd b{color:var(--text)}
body.sp-fg .sx-sub-explore .sv-3d{margin-top:4px}
body.sp-fg .sv-3d .sl-cb.sv-open3d{color:#fff;border-color:rgba(255,255,255,.6);background:rgba(255,255,255,.06)}
body.sp-fg .sv-3d .sl-cb.sv-open3d:hover{color:#fff;border-color:#fff;background:rgba(255,255,255,.16)}
body.sp-fg .sv-3d .sl-cb.sv-open3d:focus-visible{outline:3px solid #9be07c;outline-offset:2px}
@media (max-width:999px){
.sx-toc.sv-toc{position:sticky;top:0;z-index:30;margin:0 -16px 14px;padding:6px 0;border:0;border-bottom:1px solid var(--line);border-radius:0;background:var(--bg);box-shadow:none}
html.js .sx-toc .sv-tocbtn{display:none}
html.js .sx-toc .sv-toclist,html:not(.js) .sx-toc .sv-toclist{position:static;display:flex;flex-wrap:nowrap;gap:6px;max-height:none;overflow-x:auto;overflow-y:hidden;padding:2px 16px;border:0;border-radius:0;background:none;box-shadow:none;scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-padding:0 16px}
.sx-toc .sv-toclist::-webkit-scrollbar{display:none}
.sx-toc .sv-toclist li{flex:none}
.sx-toc .sv-toclist a{padding:7px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);font:600 13px/1.2 Inter,system-ui,sans-serif;white-space:nowrap}
.sx-toc .sv-toclist a[aria-current]{background:var(--sv-em);border-color:var(--sv-em);color:#fff}
body.sp-fg .sx-layout .sv-secs .sp-sec{scroll-margin-top:58px}
}
@media (max-width:999px) and (prefers-color-scheme:dark){.sx-toc .sv-toclist a[aria-current]{color:#0e2f1e}}
@media (min-width:640px) and (max-width:999px){.sx-toc.sv-toc{margin:0 0 14px}}
"""
# v6.98 (species page redesign, docs/quality/species.md): every species page's topics are cards in reading order, with a
# contents list - sticky beside the cards on a computer, a compact "On this page" jump menu at the top of the screen on a phone.
# Written to species/sv.css and species/sv.js; loaded after sp.css / sp.js, so the hero, key facts, map and buttons are unchanged.
SV_CSS = """/* SnakeList species pages (v6.98): cards with a contents list. Colours: sp.css's own tokens plus one emerald accent. */
body.sp-fg{--sv-em:#11734f;--sv-em-soft:#e2f2e8;--sv-warm:#fff1d6;--sv-warm-ink:#6b4500;--sv-warm-line:#ecd08f}
@media (prefers-color-scheme:dark){body.sp-fg{--sv-em:#7fd9ad;--sv-em-soft:rgba(127,217,173,.13);--sv-warm:#45340f;--sv-warm-ink:#ffe2a6;--sv-warm-line:#7a6128}}
.sv-layout{display:grid;grid-template-columns:214px minmax(0,1fr);gap:26px;align-items:start;margin-top:26px}
.sv-toc{position:sticky;top:14px;max-height:calc(100vh - 28px);overflow:auto;padding:14px 8px 12px;border:1px solid var(--line);border-radius:18px;background:var(--card);scrollbar-width:thin}
.sv-toc::before{content:"On this page";display:block;padding:0 12px 8px;font:700 11.5px/1.3 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.sv-tocbtn{display:none}
.sv-toclist{list-style:none;margin:0;padding:0}
.sv-toclist li{margin:0}
.sv-toclist a{display:block;padding:6px 10px 6px 9px;border-left:3px solid transparent;border-radius:0 10px 10px 0;font:500 14px/1.3 Inter,system-ui,sans-serif;color:var(--muted);text-decoration:none}
.sv-toclist a:focus-visible{outline:2px solid var(--sv-em);outline-offset:1px}
.sv-toclist a[aria-current]{color:var(--sv-em);font-weight:700;background:var(--sv-em-soft);border-left-color:var(--sv-em)}
.sv-secs{min-width:0}
body.sp-fg .sv-secs .sp-sec{margin:0 0 18px;padding:22px 28px 24px;border:1px solid var(--line);border-radius:20px;background:var(--card);scroll-margin-top:16px}
body.sp-fg .sv-secs .sp-sec>h2{display:flex;align-items:center;gap:10px;margin:0 0 14px;font:700 24px/1.2 Fraunces,Georgia,serif;letter-spacing:-.01em}
body.sp-fg .sv-secs .sp-sec>h2::before{content:"";flex:none;width:5px;height:22px;border-radius:3px;background:var(--sv-em)}
body.sp-fg .sv-secs .sp-sec p,body.sp-fg .sv-secs .sp-sec li{max-width:72ch}
body.sp-fg .sv-secs .sp-sec>h3:first-of-type{margin-top:6px}
.sv-dl{display:grid;grid-template-columns:minmax(118px,180px) minmax(0,1fr);margin:0 0 14px;border-top:1px solid var(--line)}
.sv-dl>div{display:contents}
.sv-dl dt,.sv-dl dd{margin:0;padding:10px 0;border-bottom:1px solid var(--line)}
.sv-dl dt{padding:12px 14px 10px 0;font:700 11.5px/1.4 Inter,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.sv-dl dd{font-size:15.5px;line-height:1.55;overflow-wrap:anywhere}
.sv-dl dt small{text-transform:none;letter-spacing:0;font-weight:500}
.sv-nd{color:var(--muted);font-style:italic}
.sv-small{color:var(--muted);font-size:13px;line-height:1.45}
.sv-ev{display:inline-block;padding:1px 9px;border:1px solid var(--line);border-radius:999px;font:700 11px/1.6 Inter,system-ui,sans-serif;letter-spacing:.02em;color:var(--muted);vertical-align:2px;white-space:nowrap}
.sv-ev-typ{background:var(--sv-em-soft);border-color:transparent;color:var(--sv-em)}
.sv-ev-max{background:var(--sv-warm);border-color:var(--sv-warm-line);color:var(--sv-warm-ink)}
.sv-venom{margin:0 0 14px;padding:14px 16px;border:1px solid transparent;border-radius:14px}
.sv-venom b{display:block;margin:0 0 4px;font-size:16.5px}
body.sp-fg .sv-venom p{margin:0;max-width:none}
.sv-venom-hi{background:#fde6de;border-color:#efb7a5;color:#6b1f0c}
.sv-venom-mid{background:var(--sv-warm);border-color:var(--sv-warm-line);color:var(--sv-warm-ink)}
.sv-venom-lo{background:var(--sv-em-soft);color:var(--text)}
@media (prefers-color-scheme:dark){.sv-venom-hi{background:#4a1f16;border-color:#8a3a28;color:#ffd8cc}}
.sv-3d{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:0 0 8px;padding:16px 18px;border-radius:16px;background:linear-gradient(135deg,#1f5a3a,#133b28);color:#e6f4ea}
body.sp-fg .sv-3d p{margin:0 0 6px;color:#e6f4ea}body.sp-fg .sv-3d .sp-note{margin:0;color:#bfdccb}
.sv-3d .sv-open3d{flex:none}
.sv-acts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}
.sv-ystate b{color:var(--sv-em)}
.sv-gaps{margin:8px 0 12px;padding-left:20px}.sv-gaps li{margin:5px 0}
body.sp-fg .sv-secs .sv-s-gaps{border-style:dashed;border-width:1.5px;background:transparent}
.sv-fun{padding-left:20px}.sv-fun li{margin:7px 0}
.sv-inline{display:flex;flex-wrap:wrap;gap:6px 16px;margin:6px 0 0;padding:0;list-style:none}
@media (max-width:999px){
.sv-layout{display:block;margin-top:22px}
.sv-toc{top:0;z-index:30;max-height:none;overflow:visible;margin:0 0 14px;padding:0;border-radius:14px;box-shadow:0 10px 20px -16px rgba(16,42,32,.55)}
.sv-toc::before{display:none}
html.js .sv-tocbtn{display:flex;align-items:center;gap:8px;width:100%;min-height:46px;padding:10px 14px;border:0;background:none;color:var(--text);font:600 14.5px/1.3 Inter,system-ui,sans-serif;text-align:left;cursor:pointer}
.sv-tocbtn::after{content:"";flex:none;width:8px;height:8px;margin:0 2px 4px auto;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg)}
.sv-tocbtn[aria-expanded=true]::after{transform:rotate(-135deg);margin-bottom:-2px}
.sv-toch{flex:none;color:var(--muted);font-weight:500}
.sv-tocnow{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--sv-em);font-weight:700}
html.js .sv-toclist{display:none;position:absolute;left:0;right:0;top:calc(100% + 6px);max-height:min(62vh,520px);overflow:auto;padding:6px;border:1px solid var(--line);border-radius:14px;background:var(--card);box-shadow:0 18px 34px -18px rgba(16,42,32,.6)}
html.js .sv-toc.is-open .sv-toclist{display:block}
html:not(.js) .sv-toclist{display:flex;flex-wrap:wrap;gap:2px;padding:8px}
.sv-toclist a{padding:11px 12px;border-radius:10px;border-left:0;font-size:15px}
.sv-toclist a[aria-current]{border-left:0}
body.sp-fg .sv-secs .sp-sec{padding:18px 16px 20px;border-radius:18px;scroll-margin-top:62px}
body.sp-fg .sv-secs .sp-sec>h2{font-size:21px}
.sv-dl{grid-template-columns:minmax(0,1fr)}
.sv-dl dt{padding:10px 0 0;border-bottom:0}
.sv-dl dd{padding:2px 0 10px}
.sv-3d{flex-direction:column;align-items:flex-start}
}
@media (prefers-reduced-motion:no-preference){html:focus-within{scroll-behavior:smooth}}
"""
SV_JS = r"""// SnakeList species pages (v6.98): the contents list marks the card you are reading; on a phone it is a jump menu.
// "Open the 3D model" presses the page's own 3D button; Sightings says whether this snake is on your lists (read from this
// device's SnakeList data, never changed here - your sightings are private).
(function(){var toc=document.querySelector('.sv-toc');if(!toc)return;
var btn=toc.querySelector('.sv-tocbtn'),now=toc.querySelector('.sv-tocnow'),links=[].slice.call(toc.querySelectorAll('.sv-toclist a'));
var secs=links.map(function(a){return document.getElementById(a.getAttribute('href').slice(1))});
function close(){toc.classList.remove('is-open');if(btn)btn.setAttribute('aria-expanded','false')}
if(btn)btn.addEventListener('click',function(e){e.stopPropagation();var o=!toc.classList.contains('is-open');toc.classList.toggle('is-open',o);btn.setAttribute('aria-expanded',String(o))});
links.forEach(function(a){a.addEventListener('click',close)});
document.addEventListener('click',function(e){if(!toc.contains(e.target))close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&toc.classList.contains('is-open')){close();if(btn)btn.focus()}});
var cur=-2,tick=0;
function mark(){tick=0;var y=Math.min(140,innerHeight*.3),c=-1;
for(var i=0;i<secs.length;i++){if(secs[i]&&secs[i].getBoundingClientRect().top<=y)c=i}
if(innerHeight+scrollY>=document.documentElement.scrollHeight-4&&secs.length)c=secs.length-1;
if(c===cur)return;cur=c;
links.forEach(function(a,k){if(k===c)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
if(now)now.textContent=c>=0?links[c].textContent:'';
var a=links[c];if(a&&toc.scrollHeight>toc.clientHeight+4&&getComputedStyle(toc).overflowY!=='visible'){var r=a.getBoundingClientRect(),t=toc.getBoundingClientRect();if(r.top<t.top+30||r.bottom>t.bottom-10)toc.scrollTop+=r.top-t.top-60}}
addEventListener('scroll',function(){if(!tick)tick=requestAnimationFrame(mark)},{passive:true});addEventListener('resize',mark);mark();
var o3=document.querySelector('.sv-open3d');if(o3)o3.addEventListener('click',function(){var b=document.querySelector('.sp-realbtn');if(b)b.click()});
var y=document.querySelector('.sv-yours'),st=null;if(y){try{st=JSON.parse(localStorage.getItem('sl-web-state')||'null')}catch(e){}
if(st){var id=y.getAttribute('data-sp'),p=y.querySelector('.sv-ystate'),t=(st.done||[]).indexOf(id)>=0?'You have marked it Seen. ':(st.wish||[]).indexOf(id)>=0?'It is on your Want to see list. ':'';
if(p&&t){var b=document.createElement('b');b.textContent=t;p.insertBefore(b,p.firstChild)}}}
})();
"""
# v7.04 pages: on a phone the contents list is a row of chips; the chip of the section you are reading scrolls into view
SX_SV_JS = r"""
(function(){var L=document.querySelector('.sx-toc .sv-toclist');if(!L||!window.MutationObserver)return;
var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
new MutationObserver(function(){var a=L.querySelector('a[aria-current]');if(!a||L.scrollWidth<=L.clientWidth+2)return;
var r=a.getBoundingClientRect(),t=L.getBoundingClientRect();if(r.left<t.left+12||r.right>t.right-12){var x=L.scrollLeft+r.left-t.left-(t.width-r.width)/2;try{L.scrollTo({left:x,behavior:rm?'auto':'smooth'})}catch(e){L.scrollLeft=x}}})
.observe(L,{subtree:true,attributes:true,attributeFilter:['aria-current']})})();
"""
APP_BACK_JS = r"""// v5.68 (Eduardo): no text pops up when you rest the mouse on a button or link, on any SnakeList page. A title on a
// button, link or other control (in the page or added later, e.g. by the 3D viewer) is taken off; when the control has
// no words of its own, its text becomes its name for screen readers. The map's own place names (inside the map drawing) stay.
(function(){if(window.__slNoTips)return;window.__slNoTips=1;var H='http://www.w3.org/1999/xhtml';
function fix(el){if(!el||el.nodeType!==1||el.namespaceURI!==H||el.tagName==='IFRAME'||!el.hasAttribute('title'))return;var t=el.getAttribute('title');el.removeAttribute('title');
if(t&&!el.hasAttribute('aria-label')&&!el.hasAttribute('aria-labelledby')&&!(el.textContent||'').trim())el.setAttribute('aria-label',t);}
function sweep(r){if(!r||r.nodeType!==1)return;fix(r);var l=r.querySelectorAll('[title]');for(var i=0;i<l.length;i++)fix(l[i]);}
sweep(document.documentElement);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){sweep(document.documentElement);});
new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var m=ms[i];if(m.type==='attributes')fix(m.target);else for(var j=0;j<m.addedNodes.length;j++)sweep(m.addedNodes[j]);}})
.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['title']});})();
// links back to SnakeList go Back instead of loading it again when SnakeList is the page just before
// this one, so the app comes back instantly, as it was (no reload on iPads/phones). A link that asks
// SnakeList for something (?q= ?fam= ?map= ...) is left in sessionStorage for the app to open once it's back.
(function(){var s=document.currentScript,root,moved=false;try{root=new URL('../',s&&s.src||location.href)}catch(e){return}
function isRoot(u){return u.origin===root.origin&&(u.pathname===root.pathname||u.pathname===root.pathname+'index.html')}
addEventListener('hashchange',function(){moved=true});
document.addEventListener('click',function(e){if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||moved)return;
var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.target&&a.target!=='_self'||a.hasAttribute('download'))return;
var u;try{u=new URL(a.href)}catch(x){return}if(!isRoot(u)||u.hash||u.search&&!/^\?([^#]*&)?(map|f|hab|type|fam|q|tab)=/.test(u.search))return;
var r;try{r=new URL(document.referrer)}catch(x){return}if(!isRoot(r)||history.length<2)return;
e.preventDefault();try{if(u.search)sessionStorage.setItem('sl-open-link',JSON.stringify({s:u.search,t:Date.now()}));else sessionStorage.removeItem('sl-open-link')}catch(x){}
var left=false;addEventListener('pagehide',function(){left=true},{once:true});history.back();
setTimeout(function(){if(!left){try{sessionStorage.removeItem('sl-open-link')}catch(x){}location.href=a.href}},700)},true);
document.addEventListener('keydown',function(e){var t=e.target;if(e.key!=='Enter'||e.isComposing||!t||t.tagName!=='INPUT'||t.type!=='search')return;
if(window.matchMedia&&matchMedia('(pointer: coarse)').matches)setTimeout(function(){t.blur()},60)})})();
"""

SUGG_JS = r"""// v5.57: a text box with suggestions (<input list="...">) shows them in a SnakeList panel - the green one the
// Language button opens - not the browser's plain white list. The <datalist> stays as the list of options.
(function(){
if(!document.querySelector||window.__slSug)return;window.__slSug=1;
var st=document.createElement('style');st.textContent=
'.sl-sug-host{position:relative}'+
'.sl-sug{position:absolute;z-index:3000;left:0;top:calc(100% + 6px);min-width:100%;width:max-content;max-width:min(360px,calc(100vw - 24px));max-height:min(320px,55vh);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;margin:0;padding:6px;list-style:none;box-sizing:border-box;'+
'background:linear-gradient(160deg,#256846,#22623f);border:1px solid #37855f;border-radius:14px;box-shadow:0 14px 34px rgba(0,0,0,.3);color:#eef6ee;font:500 14.5px/1.35 Inter,system-ui,sans-serif;text-align:left;scrollbar-width:thin}'+
'.sl-sug[hidden]{display:none}.sl-sug-up>.sl-sug{top:auto;bottom:calc(100% + 6px)}'+
'.sl-sug li{display:block;margin:0;padding:9px 11px;border-radius:8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#eef6ee}'+
'.sl-sug li b{font-weight:700;color:#fff}.sl-sug li:hover,.sl-sug li.act{background:#2c7a57}'+
'@media (pointer:coarse){.sl-sug li{padding:11px 12px;font-size:16px}}';
document.head.appendChild(st);
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function fold(t){return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}
var n=0;
function enhance(inp){
  var lid=inp.getAttribute('list');if(!lid||inp.dataset.slSug)return;
  inp.dataset.slSug=lid;inp.removeAttribute('list');inp.setAttribute('autocomplete','off');
  var id='sl-sug-'+(++n),host=inp.parentNode;host.classList.add('sl-sug-host');
  var ul=document.createElement('ul');ul.className='sl-sug';ul.id=id;ul.setAttribute('role','listbox');ul.hidden=true;host.appendChild(ul);
  inp.setAttribute('role','combobox');inp.setAttribute('aria-autocomplete','list');inp.setAttribute('aria-expanded','false');inp.setAttribute('aria-controls',id);
  var items=[],act=-1;
  function opts(){var dl=document.getElementById(lid);return dl?[].map.call(dl.getElementsByTagName('option'),function(o){return o.value}).filter(Boolean):[]}
  function show(on){ul.hidden=!on;inp.setAttribute('aria-expanded',on?'true':'false');if(!on){act=-1;inp.removeAttribute('aria-activedescendant');return}
    var r=inp.getBoundingClientRect();host.classList.toggle('sl-sug-up',r.bottom+Math.min(320,ul.scrollHeight)+12>innerHeight&&r.top>innerHeight/2)}
  function render(){
    var q=fold(inp.value.trim()),all=opts(),a=[],b=[];
    for(var i=0;i<all.length&&a.length<300;i++){var f=fold(all[i]);if(!q||f.indexOf(q)===0)a.push(all[i]);else if(f.indexOf(q)>0&&b.length<100)b.push(all[i])}
    items=a.concat(b).slice(0,300);
    if(items.length===1&&fold(items[0])===q)items=[]; // exactly what's typed: nothing left to suggest
    ul.innerHTML=items.map(function(v,i){var f=fold(v),k=q?f.indexOf(q):-1;
      return '<li role="option" id="'+id+'-'+i+'" data-i="'+i+'">'+(k>=0&&v.length===f.length?esc(v.slice(0,k))+'<b>'+esc(v.slice(k,k+q.length))+'</b>'+esc(v.slice(k+q.length)):esc(v))+'</li>'}).join('');
    ul.scrollTop=0;act=-1;show(items.length>0&&document.activeElement===inp)}
  function hi(i){var ls=ul.children;if(ls[act])ls[act].classList.remove('act');act=i;if(ls[act]){ls[act].classList.add('act');inp.setAttribute('aria-activedescendant',ls[act].id);
    var r=ls[act];if(r.offsetTop<ul.scrollTop)ul.scrollTop=r.offsetTop-6;else if(r.offsetTop+r.offsetHeight>ul.scrollTop+ul.clientHeight)ul.scrollTop=r.offsetTop+r.offsetHeight-ul.clientHeight+6}}
  function pick(i){var v=items[i];if(v==null)return;inp.value=v;show(false);inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}))}
  inp.addEventListener('input',function(e){if(e.isTrusted)render()});
  inp.addEventListener('focus',render);
  inp.addEventListener('click',function(){if(ul.hidden)render()});
  inp.addEventListener('blur',function(){setTimeout(function(){if(document.activeElement!==inp)show(false)},150)});
  inp.addEventListener('keydown',function(e){var k=e.key;if(e.isComposing)return;
    if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();if(ul.hidden)render();if(items.length)hi(act<0?(k==='ArrowDown'?0:items.length-1):(act+(k==='ArrowDown'?1:-1)+items.length)%items.length)}
    else if(k==='Enter'&&!ul.hidden&&act>=0){e.preventDefault();e.stopPropagation();pick(act)}
    else if(k==='Enter')show(false);
    else if(k==='Escape'&&!ul.hidden){e.preventDefault();e.stopPropagation();show(false)}
    else if(k==='Tab')show(false)});
  ul.addEventListener('mousedown',function(e){e.preventDefault()});
  ul.addEventListener('click',function(e){var li=e.target.closest('li');if(li)pick(+li.dataset.i)});
  ul.addEventListener('mousemove',function(e){var li=e.target.closest('li');if(li&&+li.dataset.i!==act)hi(+li.dataset.i)});
  // options that arrive later (a list loaded the first time the box is used): shown as soon as they're there
  var dl=document.getElementById(lid);if(dl&&window.MutationObserver)new MutationObserver(function(){if(document.activeElement===inp)render()}).observe(dl,{childList:true});
}
function scan(root){var ins=(root||document).getElementsByTagName('input');for(var i=0;i<ins.length;i++)if(ins[i].hasAttribute('list'))enhance(ins[i])}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){scan()});else scan();
if(window.MutationObserver)new MutationObserver(function(ms){for(var j=0;j<ms.length;j++){var a=ms[j].addedNodes;for(var i=0;i<a.length;i++){var nd=a[i];if(nd.nodeType!==1)continue;if(nd.tagName==='INPUT'){if(nd.hasAttribute('list'))enhance(nd)}else if(nd.getElementsByTagName&&nd.firstElementChild)scan(nd)}}}).observe(document.documentElement,{childList:true,subtree:true});
})();
"""

JS = """// field guide: "Compare with..." swaps the second column for another related species (data in the page)
(function(){var w=document.querySelector('.fg-cmp');if(!w)return;var sel=w.querySelector('select'),dj=w.querySelector('.fg-cmp-data');if(!sel||!dj)return;var D;try{D=JSON.parse(dj.textContent)}catch(e){return}
function esc(t){var d=document.createElement('div');d.textContent=t;return d.innerHTML}
sel.addEventListener('change',function(){var d=D[+sel.value];if(!d)return;var th=w.querySelector('th.fg-cc1');
th.innerHTML=(d.i?'<img src="'+esc(d.i)+'" alt="Photo of '+esc(d.n)+'" width="270" height="180" decoding="async">':'<span class="fg-cnoph" aria-hidden="true"></span>')+'<span class="fg-cn"><a href="'+esc(d.u)+'">'+esc(d.n)+'</a></span>'+(d.s?'<i>'+esc(d.s)+'</i>':'');
[].forEach.call(w.querySelectorAll('td.fg-cc1'),function(td){var v=d[td.dataset.k];td.innerHTML=v?esc(v):'<span class="sp-unk">Not in our data</span>'})})})();
// v5.68: the small See more under the key tags shows the rest of the checklist's values (and Show less hides them)
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.sp-fmore');if(!b)return;var l=document.getElementById(b.getAttribute('aria-controls'));if(!l)return;
var o=!l.classList.contains('open');l.classList.toggle('open',o);b.setAttribute('aria-expanded',String(o));b.textContent=o?'Show less':'See more';});
// v4.81: ?embed=map shows only the range map (with See states / See cities and the list of countries), for the 3D viewer's "See countries" panel
(function(){if(!/[?&]embed=map(&|$)/.test(location.search))return;var r=document.getElementById('range');if(!r)return;var de=document.documentElement;de.classList.add('sp-embed');
for(var n=r;n&&n!==document.body;n=n.parentNode)[].forEach.call(n.parentNode.children,function(c){if(c!==n&&c.tagName!=='SCRIPT'&&c.tagName!=='TEMPLATE')c.style.display='none'});
var mh=[].filter.call(r.querySelectorAll(':scope>h3'),function(h){return /^Map/.test(h.textContent)})[0];if(mh)for(var k=r.firstElementChild;k&&k!==mh.nextElementSibling;k=k.nextElementSibling)k.style.display='none';
var b=document.createElement('base');b.target='_blank';document.head.appendChild(b);var st=document.createElement('style');
st.textContent='html.sp-embed body>*:not(main){display:none!important}html.sp-embed body{margin:0;padding:8px 10px 12px;min-width:0}html.sp-embed main,html.sp-embed article{margin:0;padding:0;max-width:none;width:auto}html.sp-embed #range{margin:0;padding:0;border:0;box-shadow:none;background:none}html.sp-embed #range>h2{font-size:17px;margin:0 0 6px}html.sp-embed #range h3{margin:10px 0 4px}html.sp-embed .sp-map{max-height:none}';
document.head.appendChild(st)})();
(function(){function nf(t){if(!t||t.tagName!=='IMG'||t.dataset.nf)return;if(t.dataset.fb){var fb=t.dataset.fb;t.removeAttribute('data-fb');t.removeAttribute('srcset');t.src=fb;return}t.dataset.nf=1;var d=document.createElement('span');d.className='sl-nophoto';d.setAttribute('role','img');d.setAttribute('aria-label',t.alt||'Photo unavailable');d.textContent='Photo unavailable';if(t.width&&t.height)d.style.aspectRatio=t.width+'/'+t.height;t.replaceWith(d)}
window.addEventListener('error',function(e){nf(e.target)},true);[].forEach.call(document.images,function(i){if(i.complete&&!i.naturalWidth&&i.getAttribute('src'))nf(i)})})();
(function(){
var m=document.querySelector('.sp-map');
if(m){(function(run){if(!('IntersectionObserver' in window)||/[?&]embed=map/.test(location.search)||location.hash)return run();var io=new IntersectionObserver(function(es){if(es.some(function(e){return e.isIntersecting})){io.disconnect();run()}},{rootMargin:'900px 0px'});io.observe(m)})(function(){fetch('world.svg').then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(t){m.innerHTML=t;var s=m.querySelector('svg'),NS='http://www.w3.org/2000/svg';
s.removeAttribute('width');s.removeAttribute('height');s.setAttribute('preserveAspectRatio','xMidYMid meet');s.setAttribute('aria-hidden','true');
[['intro','in'],['codes','on'],['unc','un']].forEach(function(a){(m.dataset[a[0]]||'').split(' ').forEach(function(c){var p=c&&s.getElementById('c-'+c);if(p){p.setAttribute('class',a[1]);s.appendChild(p)}})});var mk=document.createComment('states');s.appendChild(mk);
var tp=document.querySelector('template.sp-ishapes');if(tp&&tp.innerHTML.trim()){var g=new DOMParser().parseFromString('<svg xmlns="'+NS+'">'+tp.innerHTML+'</svg>','image/svg+xml').documentElement;[].slice.call(g.childNodes).forEach(function(n){s.appendChild(document.importNode(n,true))})}
var dots=[];(m.dataset.dots||'').split(' ').forEach(function(d){var q=d.split(',');if(q.length<3)return;var c=document.createElementNS(NS,'circle');c.setAttribute('cx',q[0]);c.setAttribute('cy',q[1]);c.setAttribute('class',q[2]);c._s=+q[3]||0;s.appendChild(c);dots.push(c)});
var W=1440,HH=720,V=function(a){return(a||'0 0 1440 720').split(' ').map(Number)},f=V(m.dataset.view),v={x:0,y:0,w:W,h:HH},minW=Math.max(80,f[2]),maxW=W,A=.5;
function asp(){var w=m.clientWidth,h=m.clientHeight;A=w&&h?h/w:.5}
function draw(){asp();v.w=Math.min(maxW,Math.max(minW,v.w));v.h=v.w*A;
if(v.h>HH&&v.w>=maxW){v.x=0;v.y=(HH-v.h)/2}else{v.x=Math.min(W-v.w,Math.max(0,v.x));v.y=v.h>=HH?(HH-v.h)/2:Math.min(HH-v.h,Math.max(0,v.y))}
s.setAttribute('viewBox',v.x+' '+v.y+' '+v.w+' '+v.h);var k=v.w/Math.max(1,m.clientWidth);dots.forEach(function(c){c.setAttribute('r',(4*k).toFixed(3));c.style.display=c._s/k>12?'none':''})}
function fit(){asp();var w=f[2],h=f[3],cx=f[0]+w/2,cy=f[1]+h/2;if(h>w*A)w=h/A;w=Math.min(maxW,Math.max(minW,w));v.w=w;v.h=w*A;v.x=cx-w/2;v.y=cy-v.h/2;draw()}
var rw=m.clientWidth;window.addEventListener('resize',function(){if(m.clientWidth!==rw){rw=m.clientWidth;fit()}});fit();
var sb=document.querySelector('.sp-stbtn'),sl=document.querySelector('.sp-states'),sg=null,off=[],busy=0,st=[];try{st=JSON.parse(m.dataset.st||'[]')}catch(e){}
if(sb)sb.addEventListener('click',function(){if(busy)return;var on=!sg;
if(!on){sg.remove();sg=null;[].forEach.call(document.querySelectorAll('.sp-inat'),function(e){e.remove()});var sh=document.querySelector('.sp-shade');if(sh)sh.remove();off.forEach(function(p){p[0].setAttribute('class',p[1])});off=[];f=V(m.dataset.view);fit();done(0);return}
busy=1;Promise.all(st.map(function(x){return fetch('prov/'+x[0]+'.json').then(function(r){return r.ok?r.json():{}}).catch(function(){return{}})})).then(function(J){busy=0;
sg=document.createElementNS(NS,'g');var mx=1,mn=1e9;st.forEach(function(x){if(x[1]==='on')(x[3]||[]).forEach(function(k){if(k>mx)mx=k;if(k<mn)mn=k})});if(mn>mx)mn=mx;
st.forEach(function(x,i){var n=0;x[2].forEach(function(nm,j){var d=J[i][nm];if(!d)return;var p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('class',x[1]);
var k=(x[3]||[])[j]||0;if(x[1]==='on'&&mx>mn){var t=Math.sqrt((k-mn)/(mx-mn)),a=[184,226,170],b=[31,92,40];p.style.fill='rgb('+a.map(function(v,q){return Math.round(v+(b[q]-v)*t)}).join(',')+')'}
var tt=document.createElementNS(NS,'title');tt.textContent=((x[4]||[])[j]||nm).replace(/ \\(\\d+\\)$/,'')+(k?': '+k+' snake species live here':'');p.appendChild(tt);sg.appendChild(p);n++});
var c=n&&s.getElementById('c-'+x[0]);if(c&&c.getAttribute('class')){off.push([c,c.getAttribute('class')]);c.removeAttribute('class')}});
s.insertBefore(sg,mk.nextSibling);f=V(m.dataset.sview);fit();done(1);
inat();var lg=document.querySelector('.sp-legend');if(lg&&mx>mn&&!document.querySelector('.sp-shade')){var e=document.createElement('span');e.className='sp-shade';e.innerHTML='<i class="sp-ramp"></i>Lighter: fewer snake species live there · darker: more';lg.appendChild(e)}})});
// countries with no state data on record: their states come from where it has actually been
// seen - iNaturalist's verified wild sightings, each one placed in the state it falls in
var ns=[];try{ns=JSON.parse(m.dataset.ns||'[]')}catch(e){}
function inat(){if(!ns.length||!sg)return;var sci=(document.querySelector('.sp-main')||{dataset:{}}).dataset.sci,my=sg,q=ns.slice(0,40),i=0,live=0,got=[];
var ul=sl&&sl.querySelector('.sp-where'),note=document.createElement('p');note.className='sp-note sp-inat';note.textContent='Looking up where it has been seen on iNaturalist...';if(sl)sl.appendChild(note);
function fin(){if(live||i<q.length)return;if(!got.length)note.textContent='No iNaturalist sightings to place in the other countries yet - they stay shaded whole.';else note.textContent='States and provinces marked from verified wild sightings on iNaturalist.'}
function one(){if(sg!==my)return;if(i>=q.length){fin();return}var x=q[i++];live++;
Promise.all([fetch('prov/'+x[0]+'.json').then(function(r){return r.ok?r.json():{}}),fetch('https://api.inaturalist.org/v1/observations?taxon_name='+encodeURIComponent(sci)+'&verifiable=true&captive=false&per_page=200&swlng='+x[1]+'&nelng='+x[2]+'&swlat='+x[3]+'&nelat='+x[4]).then(function(r){return r.ok?r.json():{}})]).then(function(R){live--;if(sg!==my)return;
var P=R[0]||{},pts=((R[1]||{}).results||[]).map(function(o){return o.geojson&&o.geojson.coordinates}).filter(Boolean),g=document.createElementNS(NS,'g'),names=[];
if(pts.length){sg.appendChild(g);Object.keys(P).forEach(function(nm){var p=document.createElementNS(NS,'path');p.setAttribute('d',P[nm]);p.setAttribute('class','on');g.appendChild(p);var k=0;
pts.forEach(function(c){var pt=s.createSVGPoint();pt.x=(c[0]+180)*4;pt.y=(90-c[1])*4;if(p.isPointInFill(pt))k++});
if(!k){p.remove();return}var nm2=nm.replace(/ \\(\\d+\\)$/,''),t=document.createElementNS(NS,'title');t.textContent=nm2+': seen '+k+(k===1?' time':' times')+' on iNaturalist';p.appendChild(t);names.push(nm2)});
if(names.length){var c=s.getElementById('c-'+x[0]);if(c&&c.getAttribute('class')){off.push([c,c.getAttribute('class')]);c.removeAttribute('class')}got.push(x[5]);
if(ul){var li=document.createElement('li');li.className='sp-inat';li.innerHTML='<b></b> <span></span> <small class="sp-n">from iNaturalist sightings</small>';li.firstChild.textContent=x[5]+':';li.children[1].textContent=names.sort().join(', ');ul.appendChild(li)}}else g.remove()}
one();fin()},function(){live--;one();fin()})}
one();one();one()}
function done(o){sb.textContent=o?'Hide states & provinces':'Show states & provinces';sb.setAttribute('aria-pressed',o?'true':'false')}
var cz=null,cb=document.querySelector('.sp-ctbtn'),cl=document.querySelector('.sp-cities'),cg=null,cs=[];try{cs=JSON.parse(m.dataset.cities||'[]')}catch(e){}
if(cb)cb.addEventListener('click',function(){var on=!cg;
if(!on){cg.remove();cg=null;if(cz){f=cz[0];minW=cz[1];cz=null;fit()}}else{
if(cs.length){var X=cs.map(function(c){return(c[1]+180)*4}),Y=cs.map(function(c){return(90-c[0])*4}),x0=Math.min.apply(0,X),x1=Math.max.apply(0,X),y0=Math.min.apply(0,Y),y1=Math.max.apply(0,Y),
bw=Math.max((x1-x0)*1.5,110),bh=Math.max((y1-y0)*1.5,55);cz=[f,minW];f=[(x0+x1)/2-bw/2,(y0+y1)/2-bh/2,bw,bh];minW=Math.min(minW,110);fit()}
cg=document.createElementNS(NS,'g');var k=v.w/Math.max(1,m.clientWidth);cs.forEach(function(c){var d=document.createElementNS(NS,'circle');d.setAttribute('cx',((c[1]+180)*4).toFixed(1));d.setAttribute('cy',((90-c[0])*4).toFixed(1));d.setAttribute('r',(4.5*k).toFixed(2));d.setAttribute('class','ct');var t=document.createElementNS(NS,'title');t.textContent=c[2];d.appendChild(t);
// v4.80: click a city to see its name on the map
d.addEventListener('click',function(ev){ev.stopPropagation();var old=cg.querySelector('text.ctl');if(old)old.remove();[].forEach.call(cg.querySelectorAll('circle.on'),function(x){x.classList.remove('on')});d.classList.add('on');
var lb=document.createElementNS(NS,'text');lb.setAttribute('class','ctl');lb.setAttribute('x',(+d.getAttribute('cx')+7*k).toFixed(1));lb.setAttribute('y',(+d.getAttribute('cy')+4*k).toFixed(1));lb.setAttribute('font-size',(13*k).toFixed(2));lb.setAttribute('stroke-width',(3.5*k).toFixed(2));lb.textContent=c[2];cg.appendChild(lb)});cg.appendChild(d)});s.appendChild(cg)}
cb.textContent=on?'Hide cities':'See cities';cb.setAttribute('aria-pressed',on?'true':'false');if(cl)cl.classList.toggle('sp-open',on)});
}).catch(function(){})})}
[].forEach.call(document.querySelectorAll('.sp-all[data-all]'),function(b){b.addEventListener('click',function(){var l=b.previousElementSibling,o=!l.classList.contains('sp-open');l.classList.toggle('sp-open',o);b.textContent=o?'Show less':b.dataset.all;b.setAttribute('aria-expanded',o?'true':'false')})});
var im=document.querySelector('.sp-photo img');
// v6.79 (Eduardo, 8 Dec: "the species photos when you click them should open right away" / "you should be able to look around
// when you click a species photo"): it opens at once on the page's own copy (no animation), and the photo can be zoomed
// (pinch, scroll wheel, double-tap, + / -) and dragged to look around - the same controls as the photo viewer in the app
if(im){im.style.cursor='zoom-in';im.addEventListener('click',function(){var o=document.createElement('div');o.className='sp-lb';o.setAttribute('role','dialog');
o.setAttribute('aria-modal','true');o.setAttribute('aria-label','Photo of this snake: pinch, scroll or double-tap to zoom, drag to look around');
var fr=document.createElement('div');fr.className='sp-lb-f';var ar=(im.naturalWidth&&im.naturalHeight)?im.naturalWidth/im.naturalHeight:1.5;fr.style.setProperty('--ar',ar.toFixed(4));
var big=new Image();big.alt=im.alt;big.draggable=false;var s0=im.currentSrc||im.src;big.src=s0;fr.appendChild(big);
// F4: the page's own copy shows at once, then the large one, then the largest there is (the original, up to 2048 px)
if(/\\/medium\\./.test(s0)){var L=new Image();L.onload=function(){if(document.contains(big))big.src=L.src;var O=new Image();O.onload=function(){if(document.contains(big))big.src=O.src};O.src=s0.replace('/medium.','/original.')};L.src=s0.replace('/medium.','/large.')}
var zb=document.createElement('div');zb.className='sp-lb-z';zb.innerHTML='<button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="0" aria-label="Fit the photo">&#8635;</button>';
var hint=document.createElement('p');hint.className='sp-lb-h';hint.textContent='Pinch, scroll or double-tap to zoom · drag to look around';
var x=document.createElement('button');x.type='button';x.className='sp-lb-x';x.textContent='×';x.setAttribute('aria-label','Close');
o.appendChild(fr);o.appendChild(zb);o.appendChild(hint);o.appendChild(x);document.body.appendChild(o);try{x.focus({preventScroll:true})}catch(e){}
var Z={k:1,x:0,y:0},P={},last=null,pin=null,moved=false,tap=0;
function ap(an){var w=fr.clientWidth,h=fr.clientHeight,mx=(Z.k-1)*w/2,my=(Z.k-1)*h/2;Z.x=Math.max(-mx,Math.min(mx,Z.x));Z.y=Math.max(-my,Math.min(my,Z.y));
big.style.transition=an?'transform .18s ease-out':'none';big.style.transform='translate('+Z.x+'px,'+Z.y+'px) scale('+Z.k+')';fr.classList.toggle('zoomed',Z.k>1.01)}
function zt(k,cx,cy,an){k=Math.max(1,Math.min(6,k));var w=fr.clientWidth,h=fr.clientHeight,ox=cx-w/2,oy=cy-h/2;Z.x=ox-(ox-Z.x)*k/Z.k;Z.y=oy-(oy-Z.y)*k/Z.k;Z.k=k;ap(an)}
fr.addEventListener('pointerdown',function(e){try{fr.setPointerCapture(e.pointerId)}catch(_){}P[e.pointerId]=[e.clientX,e.clientY];moved=false;var ids=Object.keys(P);
if(ids.length===2){var a=P[ids[0]],b=P[ids[1]];pin={d:Math.hypot(a[0]-b[0],a[1]-b[1]),k:Z.k}}last=[e.clientX,e.clientY]});
fr.addEventListener('pointermove',function(e){if(!P[e.pointerId])return;P[e.pointerId]=[e.clientX,e.clientY];var ids=Object.keys(P),r=fr.getBoundingClientRect();
if(ids.length===2&&pin){var a=P[ids[0]],b=P[ids[1]];zt(pin.k*Math.hypot(a[0]-b[0],a[1]-b[1])/pin.d,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top,false);moved=true}
else if(ids.length===1&&last&&Z.k>1){Z.x+=e.clientX-last[0];Z.y+=e.clientY-last[1];ap(false);if(Math.abs(e.clientX-last[0])+Math.abs(e.clientY-last[1])>1)moved=true}last=[e.clientX,e.clientY]});
function up(e){delete P[e.pointerId];if(Object.keys(P).length<2)pin=null;if(!moved&&e.type==='pointerup'){var n=Date.now(),r=fr.getBoundingClientRect();
if(n-tap<320){if(Z.k>1.01){Z.k=1;Z.x=0;Z.y=0;ap(true)}else zt(2.5,e.clientX-r.left,e.clientY-r.top,true);tap=0}else tap=n}}
fr.addEventListener('pointerup',up);fr.addEventListener('pointercancel',up);
fr.addEventListener('wheel',function(e){e.preventDefault();var r=fr.getBoundingClientRect();zt(Z.k*(e.deltaY<0?1.18:1/1.18),e.clientX-r.left,e.clientY-r.top,false)},{passive:false});
zb.addEventListener('click',function(e){var b=e.target.closest('[data-z]');if(!b)return;var z=b.getAttribute('data-z');if(z==='0'){Z.k=1;Z.x=0;Z.y=0;ap(true)}else zt(Z.k*(z==='in'?1.6:1/1.6),fr.clientWidth/2,fr.clientHeight/2,true)});
function close(){o.remove();document.removeEventListener('keydown',k);try{im.focus({preventScroll:true})}catch(e){}}function k(e){if(e.key==='Escape'){close();return}if(e.altKey||e.ctrlKey||e.metaKey)return;var zz=function(v){var q=zb.querySelector('[data-z="'+v+'"]');if(q)q.click()};if(e.key==='+'||e.key==='='){e.preventDefault();zz('in')}else if(e.key==='-'||e.key==='_'){e.preventDefault();zz('out')}else if(e.key==='0'){e.preventDefault();zz('0')}else if(e.key==='Tab'){var f=[].slice.call(o.querySelectorAll('button'));var i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&(i<0||i===f.length-1)){e.preventDefault();f[0].focus()}}}
o.addEventListener('click',function(e){if(e.target===o||e.target===x||e.target===hint)close()});document.addEventListener('keydown',k)})}
// no photo built in: find one now - only its best sighting marked Alive (never a dead snake; never a map,
// range map or drawing)
var nf=document.querySelector('.sp-nophoto:not(.sp-fossilfig)'),sm=document.querySelector('.sp-main[data-sci]');
if(nf&&sm){var sci=sm.dataset.sci,API='https://api.inaturalist.org/v1/';
function bad(u){var f='';try{f=decodeURIComponent(String(u).split('?')[0].split('/').pop())}catch(e){f=String(u)}return !u||/map|range|distrib|locat|verbreit|carte|mapa|karte|areal|zone|world|globe/i.test(f)||(/wiki(pedia|media)/.test(u)&&/\\.(svg|png|gif)\\b/i.test(f))}
function J(u){return fetch(u).then(function(r){return r.ok?r.json():null})}
// photo licence rule (tools/licence/policy.py): only iNaturalist photos licensed CC0 or CC BY - never NC, SA, ND,
// 'all rights reserved' or no licence
var LIC='cc0,cc-by';
function okLic(c){c=String(c||'').toLowerCase();return c==='cc0'||c==='cc-by'}
// the credit: Photo: <creator> · iNaturalist (the observation) · CC BY 4.0 (its deed) - iNaturalist's codes are its 4.0 deeds (CC0 1.0)
function cred(ph,who,obs){var c=String(ph.license_code||'').toLowerCase(),f=document.createDocumentFragment(),a=function(h,t,r){var e=document.createElement('a');e.href=h;e.textContent=t;e.rel=r||'noopener';return e},T=function(t){f.appendChild(document.createTextNode(t))};
T('Photo: '+(ph.attribution_name||who||'iNaturalist user')+' · ');f.appendChild(a(obs,'iNaturalist'));T(' · ');
f.appendChild(c==='cc0'?a('https://creativecommons.org/publicdomain/zero/1.0/','CC0 1.0','license noopener'):a('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0','license noopener'));T(' · Resized');return f}
function show(url,credit,via){if(!url||bad(url))return false;var f=document.createElement('figure');f.className='sp-photo';
var i=new Image();i.src=url;i.alt='Photo of '+sci;i.width=500;i.height=333;var c=document.createElement('figcaption');c.appendChild(credit);
f.appendChild(i);f.appendChild(c);nf.replaceWith(f);return true}
J(API+'taxa?per_page=10&is_active=true&q='+encodeURIComponent(sci)).then(function(d){
var t=d&&(d.results||[]).filter(function(x){return (x.name||'').toLowerCase()===sci.toLowerCase()})[0];
return (t?J(API+'observations?photos=true&quality_grade=research&term_id=17&term_value_id=18&order_by=votes&per_page=5&photo_license='+LIC+'&taxon_id='+t.id):Promise.resolve(null)).then(function(o){
// (photos SnakeList took out on purpose - eating, dead or hurt - are never found again: NOSHOW, tools/photo-audit.md)
var NOSHOW=__NOSHOW__;var r=o&&(o.results||[]).filter(function(x){return x.photos&&x.photos[0]&&okLic(x.photos[0].license_code)&&!NOSHOW[x.photos[0].id]})[0];
if(r&&show(r.photos[0].url.replace('/square.','/medium.'),cred(r.photos[0],r.user&&(r.user.name||r.user.login),r.uri||'https://www.inaturalist.org/observations/'+r.id),'iNaturalist'))return true;
// photo pass (Nov 2026): no fallback to iNaturalist's species photo or Wikipedia's picture - for rare species those were
// often a dead or preserved (museum) snake; an honest "no photo" is better than a dead snake
return false})}).catch(function(){})}
var main=document.querySelector('.sp-main[data-sci]'),w=document.getElementById('sp-wiki');
if(main&&w){fetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(main.dataset.sci.replace(/ /g,'_'))).then(function(r){return r.ok?r.json():null}).then(function(d){
if(!d||!d.extract||d.type==='disambiguation')return;
// a redirect can lead to another species' article (an old name now part of it): only show text that names this species
var ep=main.dataset.sci.split(' ')[1];if(ep&&d.extract.toLowerCase().indexOf(ep.toLowerCase())<0)return;var p=document.createElement('p');p.textContent=d.extract;w.appendChild(p);
var s=document.createElement('p');s.className='src';s.innerHTML='From <a href="'+d.content_urls.desktop.page+'" rel="noopener" target="_blank">Wikipedia</a> (CC BY-SA)';w.appendChild(s)}).catch(function(){})}
})();// a numbered citation, or a link to a place inside closed details (references, states): open it first
function opn(h){var t=h&&h.charAt(0)==='#'&&document.getElementById(h.slice(1));if(!t)return;for(var e=t.parentNode;e&&e!==document;e=e.parentNode)if(e.tagName==='DETAILS')e.open=true}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="#"]');if(a)opn(a.getAttribute('href'))});opn(location.hash);
"""


# ---- country pages: "Snakes of <country>" ----------------------------------------------------
# one reusable template for every country: a header with its real numbers, photo cards for each
# species (each card's own built-in photo tile, never another species'), and - for lists long
# enough to need them - search, venom/family filters and sorting, all over that country's own
# species only. Everything is in the HTML (crawlable); country.js only filters, sorts and pages.
# the names as the countries themselves write them (the app's SL_DISPLAY_NAME); page addresses stay the same
COUNTRY_DISPLAY = {"Sao Tome and Principe": "São Tomé and Príncipe", "Ivory Coast": "Côte d'Ivoire", "Turkey": "Türkiye",
                   "Cape Verde": "Cabo Verde", "Reunion": "Réunion", "Curacao": "Curaçao"}
def country_page(name, L, all_countries, invasive, esc, slug, kind="country"):
    """one template for the country, family and genus pages (kind): photo cards, search, filters
    and sorting over that group's own species only"""
    url = SITE + "species/%s/%s" % (kind, slug)
    intro_here = []  # species SnakeList records as introduced here, not native (invasive or not: inv_here)
    inv_here = set()
    if kind == "country":
        for c in all_countries["_cards"]:
            if name in c["countries"]: continue
            if any(e.get("name") == name for e in invasive.get(c["id"], [])): intro_here.append(c)
            if any(e.get("name") == name and e.get("inv") == "yes" for e in invasive.get(c["id"], [])): inv_here.add(c["id"])
    # the second filter: a family page filters by genus, the others by family
    grp = (lambda x: x["genus"]) if kind == "family" else (lambda x: x["family"])
    def key(c): return ((1 if c["is_sci"] else 0), (c["sci"] if c["is_sci"] else c["name"]).lower(), c["sci"].lower())
    # living species only in the counts and the grid; fossil and extinct taxa get their own labelled sections
    G = sorted([x for x in L if x["extinct"] or x["fossil"]], key=key)
    L = sorted([x for x in L if not (x["extinct"] or x["fossil"])], key=key); intro_here = sorted(intro_here, key=key)
    import build_regions
    land = build_regions.land_word(name) if kind == "country" else "country"
    nfos = sum(1 for x in G if x["fossil"])
    n = len(L); nv = sum(1 for x in L if x["venom"]); fams = {}
    for x in L: fams[grp(x) or ""] = fams.get(grp(x) or "", 0) + 1
    nfam = len([f for f in fams if f])
    fam_word = ("genus", "genera") if kind == "family" else ("family", "families")
    family = next((x["family"] for x in L if x["family"]), "")
    ncountry = len({k for x in L for k in x["countries"]})
    places_txt = build_regions.count_places({k for x in (L or G) for k in x["countries"]})
    only = [x for x in L if x["countries"] == [name]]
    def plural(k, one, many=None): return "{:,} {}".format(k, one if k == 1 else (many or one + "s"))
    def vsplit():
        if nv == n: return "all venomous" if n > 1 else "venomous"
        if nv == 0: return "none venomous" if n > 1 else "non-venomous"
        return "%s venomous and %s non-venomous" % ("{:,}".format(nv), "{:,}".format(n - nv))
    # fossil and extinct members, said apart from the living ones
    gone_txt = ""
    if G:
        bits = ([plural(nfos, "fossil species", "fossil species")] if nfos else []) + ([plural(len(G) - nfos, "recently extinct species", "recently extinct species")] if len(G) > nfos else [])
        gone_txt = " and ".join(bits)
    dn = COUNTRY_DISPLAY.get(name, name) if kind == "country" else name
    common = (" (%s)" % FAMILY_INFO[name]["common"]) if kind == "family" and FAMILY_INFO.get(name, {}).get("common") else ""
    if kind in ("family", "genus") and not n:  # a group known only from fossils (Titanoboa, Madtsoiidae)
        h1 = name
        lead = "The %s %s%s is known only from fossils: SnakeList has %s and no living species%s." % (
            kind, name, common or (" (family %s)" % family if kind == "genus" and family else ""), gone_txt,
            (", found in %s" % (" and ".join(sorted({k for x in G for k in x["countries"]})) if len({k for x in G for k in x["countries"]}) <= 3 else places_txt)) if places_txt else "")
        title = "%s: %s | SnakeList" % (name, gone_txt)
    elif kind == "family":
        h1 = name
        lead = "The family %s%s has %s in SnakeList (%s), in %s%s." % (name, common, plural(n, "living species", "living species"), vsplit(), plural(nfam, "genus", "genera"),
                                                                   (", plus %s listed separately" % gone_txt) if gone_txt else "")
        title = ("%s: all %s, with photos | SnakeList" if n > 1 else "%s: %s | SnakeList") % (name, plural(n, "living snake species", "living snake species"))
        if len(title) > 70: title = ("%s: all %s with photos | SnakeList" if n > 1 else "%s: %s | SnakeList") % (name, plural(n, "living species", "living species"))
    elif kind == "genus":
        h1 = name
        lead = "The genus %s%s has %s in SnakeList (%s), recorded in %s%s." % (
            name, " (family %s)" % family if family else "", plural(n, "living species", "living species"), vsplit(), places_txt,
            ("; %s %s listed separately" % (gone_txt, "is" if len(G) == 1 else "are")) if gone_txt else "")
        title = ("%s snakes: all %s, with photos | SnakeList" if n > 1 else "%s snakes: %s | SnakeList") % (name, plural(n, "species", "species"))
        if len(title) > 70: title = "%s snakes: %s | SnakeList" % (name, plural(n, "species", "species"))
    elif n:
        h1 = "Snakes of %s" % dn
        lead = "%s %s recorded in %s in SnakeList: %s venomous and %s non-venomous%s." % (
            plural(n, "living snake species", "living snake species"), "is" if n == 1 else "are", the_place(dn), "{:,}".format(nv), "{:,}".format(n - nv),
            ", from %s" % plural(nfam, "family", "families") if nfam else "")
        if gone_txt: lead += " %s found here %s listed separately and not counted." % (gone_txt[0].upper() + gone_txt[1:], "is" if len(G) == 1 else "are")
        title = "Snakes of %s: %s with photos, venom status & map | SnakeList" % (dn, plural(n, "species", "species"))
        if len(title) > 70: title = "Snakes of %s: %s with photos & map | SnakeList" % (dn, plural(n, "species", "species"))  # v6.20: under 70 characters
        if len(title) > 70: title = "Snakes of %s: %s | SnakeList" % (dn, plural(n, "species", "species"))
    else:
        h1 = "Snakes of %s" % dn
        lead = "No living snake species are currently listed for %s in SnakeList." % the_place(dn)
        if gone_txt: lead += " %s found here %s listed below." % (gone_txt[0].upper() + gone_txt[1:], "is" if len(G) == 1 else "are")
        title = "Snakes of %s | SnakeList" % dn
    desc = lead + (" Photos, scientific names and families for each%s." % (", plus a map" if kind == "country" else "") if n else "")

    def card(x, intro=False):
        p = x["photo"]
        has = bool(p and len(p) >= 5 and "Illustration" not in p[2])
        nm = x["sci"] if x["is_sci"] else x["name"]
        alt = "Photo of %s" % (nm if x["is_sci"] else "%s (%s)" % (x["name"], x["sci"]))
        img = ('<img src="../../species-photos/t/%d-%d.webp" alt="%s" width="540" height="360" loading="lazy" decoding="async">' % (p[0], p[1], esc(alt))
               if has else '<span class="cy-noimg">%s</span>' % ("Known from fossils" if x["fossil"] else "No photo yet"))
        badges = '<span class="cy-b %s">%s</span>' % (("v", "Venomous") if x["venom"] else ("nv", "Non-venomous"))
        if x["fossil"]: badges += '<span class="cy-b x">Fossil</span>'
        elif x["extinct"]: badges += '<span class="cy-b x">Extinct</span>'
        if intro: badges += '<span class="cy-b i">%s</span>' % ("Invasive" if x["id"] in inv_here else "Introduced")
        elif kind == "country" and name in country_corr_unc(x["id"]): badges += '<span class="cy-b x">Not confirmed here</span>'  # taxo-p21
        title_html = ('<strong class="cy-name"><i>%s</i></strong>' % esc(nm)) if x["is_sci"] else (
            '<strong class="cy-name">%s</strong><i class="cy-sci">%s</i>' % (esc(x["name"]), esc(x["sci"])))
        xa = (' data-h="%s" data-t="%s" data-k="%s" data-hb="%s"' % (danger_of(x), esc(type_group(x)), flags_of(x), " ".join(map(str, hab_secs(x))))) if kind == "country" and not intro else ""
        return ('<li class="cy-card" data-n="%s" data-s="%s" data-f="%s" data-v="%d"%s%s><a href="../%s">'
                '<span class="cy-img">%s</span><span class="cy-body">%s<span class="cy-meta">%s%s</span></span></a></li>') % (
            esc(("~" + nm) if x["is_sci"] else nm.lower()), esc(x["sci"].lower()), esc(grp(x) or ""), 1 if x["venom"] else 0, xa,
            ' data-i="1"' if intro else "", page_name(x), img, title_html, badges,
            ('<span class="cy-fam">%s</span>' % esc(grp(x))) if grp(x) and kind != "genus" else "")

    stats = ""
    if n or G:
        nland = len({k for x in L for k in x["countries"] if not build_regions.is_territory(k)})
        srows = [("{:,}".format(n), "living species"), ("{:,}".format(nv), "venomous"), ("{:,}".format(n - nv), "non-venomous"),
                 (("{:,}".format(nland), "countries" if nland != 1 else "country") if kind == "genus" else ("{:,}".format(nfam), fam_word[1] if nfam != 1 else fam_word[0]))]
        srows = [r0 for r0 in srows if not (r0[0] == "0" and r0[1] != "living species")]
        if nfos: srows.append(("{:,}".format(nfos), "fossil, not counted" if kind == "country" else "fossil"))
        if len(G) > nfos: srows.append(("{:,}".format(len(G) - nfos), "recently extinct"))
        stats = '<ul class="cy-stats" aria-label="At a glance: unique living species">%s</ul>' % "".join('<li><b>%s</b><span>%s</span></li>' % (v, k) for v, k in srows)
    big = n > 6
    # v5.57: a country's species by venom and by danger to people - the app's own #harm-data split, so the four
    # kinds (dv + mv + gc + hl) always add up to the living total - and below the header, how many of them
    # each of the app's checklist filters picks out. A tap filters the list (when the page has one).
    dk = {k: sum(1 for x in L if danger_of(x) == k) for k in ("medical", "injury", "low", "unknown")}  # v7.06 pages2: data/danger.json
    vfilter = big and (kind == "country" and len([k for k in dk if dk[k]]) > 1 or 0 < nv < n)
    fgroups = ""
    def dchip(cls, how, val, k, lab, tip, xl=""):
        """one count; how = 'fv' (the Venom & danger menu), 'ff' (the Family menu), 'xf' (the extra filter) or '#' (a link)"""
        inner = '<b>%s</b><span>%s</span>' % ("{:,}".format(k), lab)
        can = k and (how == "#" or (how == "fv" and vfilter) or (how == "ff" and big and nfam > 1) or (how == "xf" and big))
        if can and how == "#":
            return '<li class="%s"><a class="cy-dbtn" href="%s" aria-description="%s">%s</a></li>' % (cls, val, esc(tip), inner)
        if can:
            return '<li class="%s"><button type="button" class="cy-dbtn" data-%s="%s"%s aria-pressed="false" aria-description="%s - tap to show only these">%s</button></li>' % (
                cls, how, esc(val), (' data-xl="%s"' % esc(xl or lab)) if how == "xf" else "", esc(tip), inner)
        return '<li class="%s%s" aria-description="%s">%s</li>' % (cls, " cy-d0" if not k else "", esc(tip), inner)
    if kind == "country" and n:
        # v7.06 pages2: the four Danger to humans categories of the species pages and the app's filter (data/danger.json)
        DROWS = [("cy-d-v", "fv", "1", nv, "venomous", "Venomous: makes venom delivered by a bite"),
                 ("cy-d-nv", "fv", "0", n - nv, "non-venomous", "Not venomous - which does not mean completely harmless"),
                 ("cy-d-dm", "fv", "medical", dk["medical"], "medically significant venom", "Its bites can cause serious envenoming that needs urgent hospital treatment (WHO 2017 lists or the literature)"),
                 ("cy-d-dj", "fv", "injury", dk["injury"], "can cause injury", "Not a serious venom risk, but it can injure people - by its bite, its size or constriction"),
                 ("cy-d-dl", "fv", "low", dk["low"], "generally low risk", "Little danger to people when it is left alone - but it can still bite"),
                 ("cy-d-du", "fv", "unknown", dk["unknown"], "insufficient information", "Not enough clinical information to say how dangerous it is to people")]
        # the header's own venomous / non-venomous counts become taps too (no second copy of them)
        for r0 in DROWS[:2]:
            stats = stats.replace('<li><b>%s</b><span>%s</span></li>' % ("{:,}".format(r0[3]), r0[4]), dchip(*r0), 1)
        stats += ('<div class="cy-danger"><p class="cy-dhead">Danger to humans%s</p>'
                  '<ul class="cy-stats" aria-label="By danger to humans">%s</ul>'
                  '<p class="cy-dnote">%s</p></div>') % (
            ' <span>&middot; tap a number to show only those snakes</span>' if vfilter else "",
            "".join(dchip(*r0) for r0 in DROWS[2:]),
            "The same categories as each species page&rsquo;s Danger to humans section, which explains why. Venomous does not always mean dangerous, "
            "and non-venomous does not mean completely harmless. No wild snake is safe to handle.")
        # the app's checklist filter panel, group by group, counted over this page's living species
        tcount = {}
        for x in L: tcount[type_group(x)] = tcount.get(type_group(x), 0) + 1
        hcount = {}
        for x in L:
            for h in hab_secs(x): hcount[h] = hcount.get(h, 0) + 1
        fl = {k: sum(1 for x in L if FLAG[k][2](x)) for k in FLAG}
        famrows = sorted([(k, f) for f, k in fams.items() if f], key=lambda t: (-t[0], t[1]))
        gone_href = "#extinct" if any(x["extinct"] and not x["fossil"] for x in G) else "#fossils"
        def flag_chip(k, tip, lab=None):
            return dchip("", "xf", "k:" + k, fl[k], (lab or FLAG[k][1]).lower() if lab is None else lab, tip, FLAG[k][1])
        grp_html = [
            ("Snake family", "%s, %s" % (nplural(len(tcount), "type", "types"), nplural(nfam, "family", "families")),
             '<p class="cy-dhead">Type</p><ul class="cy-stats">%s</ul><p class="cy-dhead">Family</p><ul class="cy-stats">%s</ul>' % (
                 "".join(dchip("", "xf", "t:" + t, tcount[t], t, "The app's %s type" % t) for t in TYPE_ORDER + sorted(set(tcount) - set(TYPE_ORDER)) if tcount.get(t)),
                 "".join(dchip("", "ff", f, k, f, "Family %s" % f) for k, f in famrows) + (dchip("", "ff", "-", fams[""], "family not recorded", "No family recorded") if fams.get("") else ""))),
            ("Habitats", nplural(len(hcount), "habitat group", "habitat groups"),
             '<ul class="cy-stats">%s</ul><p class="cy-dnote">Habitats are estimated from where each snake is recorded and what kind of snake it is, '
             'as in SnakeList; a snake can count in several.</p>' % "".join(
                 dchip("", "xf", "hb:%d" % h, hcount[h], HAB_SECS[h], "The app's %s habitat filter" % HAB_SECS[h]) for h in range(len(HAB_SECS)) if hcount.get(h))),
            ("Characteristics", "%s venomous, %s constrictors" % ("{:,}".format(fl["V"]), "{:,}".format(fl["c"])),
             '<ul class="cy-stats">%s</ul><p class="cy-dnote">Constrictor and Non-constrictor count only snakes whose family or genus is documented '
             'as constricting or not; the rest are not documented.</p>' % "".join([
                 dchip("", "fv", "1", fl["V"], "venomous", "The app's Venomous filter"), dchip("", "fv", "0", fl["N"], "non-venomous", "The app's Non-venomous filter"),
                 flag_chip("c", "The app's Constrictor filter", "constrictors"), flag_chip("n", "The app's Non-constrictor filter", "non-constrictors"),
                 flag_chip("d", "Constriction not documented for its family or genus", "constriction not documented"),
                 flag_chip("e", "The app's Snake eater filter: snakes that eat other snakes", "snake eaters")])),
            ("Other filters", "%s well known, %s rarely recorded" % ("{:,}".format(fl["p"]), "{:,}".format(fl["r"])),
             '<ul class="cy-stats">%s</ul>' % "".join([
                 flag_chip("p", "The app's Well known filter: well-known snakes", "well known"), flag_chip("u", "The app's Less well known filter: less well-known snakes", "less well known"),
                 flag_chip("x", "The app's Not from North America filter: not native to North America", "not from North America"),
                 flag_chip("i", "The app's Invasive filter: brought by people somewhere and documented as harming native wildlife there (not necessarily here)", "invasive"),
                 flag_chip("m", "The app's Often recorded filter: recorded in %d+ places on iNaturalist" % COMMON_AT, "often recorded"),
                 flag_chip("r", "The app's Rarely recorded filter: recorded in %d places or fewer on iNaturalist" % RARE_UPTO, "rarely recorded"),
                 flag_chip("o", "The app's No photos filter: nobody has a photo of it on SnakeList yet", "no photos"),
                 dchip("", "#", gone_href, len(G), "extinct", "The app's Extinct filter: extinct and fossil snakes recorded here - listed separately below, not in the %s living species" % "{:,}".format(n)),
                 # v7.06 pages2: the app's Danger to humans filter (four categories, data/danger.json)
                 dchip("", "fv", "medical", fl["M"], "medically significant venom", "The app's Danger to humans filter: Medically significant venom"),
                 dchip("", "fv", "injury", fl["J"], "can cause injury", "The app's Danger to humans filter: Can cause injury"),
                 dchip("", "fv", "low", fl["L"], "generally low risk", "The app's Danger to humans filter: Generally low risk"),
                 dchip("", "fv", "unknown", fl["U"], "insufficient information", "The app's Danger to humans filter: Insufficient information")])),
        ]
        fgroups = ('<section class="cy-fg" aria-labelledby="cy-fg-h"><h2 id="cy-fg-h">In SnakeList&rsquo;s checklist filters</h2>'
                   '<p class="cy-note">How many of the %s living species here each filter in the SnakeList app picks out%s.%s</p><div class="cy-fgrid">%s</div></section>') % (
            "{:,}".format(n), " &ndash; tap a number to show only those snakes" if big else "",
            (" The app&rsquo;s own counts for %s also include the %s listed separately below." % (esc(the_place(name)), gone_txt)) if G else "",
            "".join('<details class="cy-fgrp"><summary><span class="cy-fgt">%s</span><small>%s</small></summary><div class="cy-fgb">%s</div></details>' % g0 for g0 in grp_html))
    controls = ""
    if big:
        fam_opts = "".join('<option value="%s">%s (%d)</option>' % (esc(f), esc(f), k) for f, k in sorted(fams.items()) if f)
        if "" in fams: fam_opts += '<option value="-">%s not recorded (%d)</option>' % (fam_word[0].capitalize(), fams[""])
        controls = ('<div class="cy-tools" role="search">'
                    '<label class="cy-q"><span class="cy-sr">Search snakes in %s</span><input id="cy-q" type="search" placeholder="Search snakes in %s..." autocomplete="off"></label>'
                    '%s%s'
                    '<label><span class="cy-lab">Sort</span><select id="cy-s"><option value="n">Common name A-Z</option><option value="nr">Common name Z-A</option><option value="s">Scientific name A-Z</option>%s</select></label>'
                    '<button type="button" id="cy-xfp" class="cy-reset cy-xfp" hidden></button><button type="button" id="cy-reset" class="cy-reset" hidden>Reset</button></div>') % (
            esc(name), esc(name),
            (('<label><span class="cy-lab">Venom &amp; danger to humans</span><select id="cy-v"><option value="">All species</option>%s</select></label>' % "".join(
                '<option value="%s">%s (%s)</option>' % (val, lab, "{:,}".format(k)) for val, lab, k in (
                    ("1", "Venomous", nv), ("0", "Non-venomous", n - nv), ("medical", "Medically significant venom", dk["medical"]), ("injury", "Can cause injury", dk["injury"]),
                    ("low", "Generally low risk", dk["low"]), ("unknown", "Insufficient information", dk["unknown"])) if k))
             if kind == "country" else
             '<label><span class="cy-lab">Venom</span><select id="cy-v"><option value="">All species</option><option value="1">Venomous (%s)</option><option value="0">Non-venomous (%s)</option></select></label>' % ("{:,}".format(nv), "{:,}".format(n - nv))) if vfilter else "",
            ('<label><span class="cy-lab">%s</span><select id="cy-f"><option value="">All %s</option>%s</select></label>' % (fam_word[0].capitalize(), fam_word[1], fam_opts)) if nfam > 1 else "",
            "" if kind == "genus" else '<option value="f">%s</option>' % ("Genus" if kind == "family" else "Family"))
    count = '<p class="cy-count" id="cy-count" aria-live="polite">Showing %s</p>' % plural(n, "species", "species") if n else ""
    grid = ('<ul class="cy-grid" id="cy-grid">%s</ul><p class="cy-empty" id="cy-empty" hidden>No snakes in %s match. <button type="button" class="cy-link" id="cy-clear">Clear the search and filters</button></p>'
            '<p class="cy-more-wrap"><button type="button" class="cy-more" id="cy-more" hidden>Show more</button></p>' % ("".join(card(x) for x in L), esc(name))) if n else (
            "" if G else
            '<div class="cy-none"><p><b>No snake species are currently listed for %s in SnakeList.</b></p><p>That only means none are in SnakeList yet - not that no snakes live there.</p>'
            '<p><a href="../#by-country">All countries</a> &middot; <a href="../">All species</a></p></div>' % esc(the_place(name)))
    intro_sec = ""
    if intro_here:
        intro_sec = ('<section class="cy-sec" aria-labelledby="cy-intro-h"><h2 id="cy-intro-h">%s in %s</h2><p class="cy-note">Not native here: people brought %s to %s. '
                     'Invasive means introduced and documented as harming native wildlife; introduced alone is not invasive.</p>'
                     '<ul class="cy-grid cy-grid-intro">%s</ul></section>') % ("Invasive" if len(inv_here) == len(intro_here) else "Introduced", esc(name), "this snake" if len(intro_here) == 1 else "these snakes", esc(name), "".join(card(x, True) for x in intro_here))
    # fossil and extinct taxa: their own labelled sections (with geological age), never in the living counts
    GS = build_regions.gone_sections(G, the_place(dn), "../", local=(kind == "country"))
    intro_sec += "".join('<section class="cy-sec rg-sec" id="%s" aria-labelledby="h-%s"><h2 id="h-%s">%s</h2>%s</section>' % (k, k, k, GS[k][0], GS[k][1]) for k in ("fossils", "extinct") if k in GS)
    # the overview: only facts that come straight from the data
    facts = []
    if kind in ("family", "genus") and (L or G):
        conts = sorted({k for x in (L or G) for k in x["continents"]})
        facts.append("<li><b>Distribution:</b> %s recorded in %s%s.</li>" % (
            "living species" if L else "fossils", places_txt or "no country yet", (", on %s: %s" % ("one continent" if len(conts) == 1 else "%d continents" % len(conts), ", ".join(conts))) if conts else ""))
    if kind == "family" and n >= 2:
        top = sorted([(k, f) for f, k in fams.items() if f], key=lambda t: (-t[0], t[1]))
        facts.append("<li><b>Genera:</b> %s.</li>" % ", ".join('<a href="../genus/%s"><i>%s</i></a> %d' % (slugify(f), esc(f), k) for k, f in top))
    elif kind == "genus" and n:
        if family: facts.append('<li><b>Family:</b> <a href="../family/%s">%s</a>.</li>' % (slugify(family), esc(family)))
        cc = {}
        for x in L:
            for k in x["countries"]: cc[k] = cc.get(k, 0) + 1
        if cc: facts.append("<li><b>Countries and territories:</b> %s%s.</li>" % (", ".join('<a href="../country/%s">%s</a>' % (slugify(k), esc(k)) for k in sorted(cc)[:40]), (" and %d more" % (len(cc) - 40)) if len(cc) > 40 else ""))
    if kind == "country" and n >= 2:
        top = sorted([(k, f) for f, k in fams.items() if f], key=lambda t: (-t[0], t[1]))
        if top:
            facts.append("<li><b>Families:</b> %s.</li>" % ", ".join('<a href="../family/%s">%s</a> %d' % (slugify(f), esc(f), k) for k, f in top))
        if only:
            facts.append("<li><b>%s</b> %s recorded in no other country or territory in SnakeList: %s.</li>" % (
                len(only), "is" if len(only) == 1 else "are", ", ".join('<a href="../%s">%s</a>' % (page_name(x), esc(x["sci"] if x["is_sci"] else x["name"])) for x in only[:12]) + (" and %d more" % (len(only) - 12) if len(only) > 12 else "")))
    if kind == "country" and len(facts) == 1 and nfam < 3: facts = []  # just the family split the header already gives
    ov_h = ("%s&rsquo;s snakes in numbers" % esc(name)) if kind == "country" else ("About the %s %s" % ("family" if kind == "family" else "genus", esc(name)))
    if kind == "country":  # its states/provinces and cities, each with its own page (build_regions.py)
        facts_extra = build_regions.country_sections(name, n)
    elif kind == "genus" and n >= 2:
        facts_extra = genus_compare(L, INFO_ALL[0], esc)
    else: facts_extra = ""
    overview = ('<section class="cy-sec" aria-labelledby="cy-ov-h"><h2 id="cy-ov-h">%s</h2><ul class="cy-facts">%s</ul></section>' % (ov_h, "".join(facts))) if facts else ""
    overview += facts_extra
    overview += sources_section(kind, name, L, esc)
    if kind == "country": crumbs = [("Countries", SITE + "species/#by-country", "../#by-country")]
    elif kind == "family": crumbs = [("Families", SITE + "species/#by-family", "../#by-family")]
    else: crumbs = [("Families", SITE + "species/#by-family", "../#by-family")] + ([(family, SITE + "species/family/" + slugify(family), "../family/" + slugify(family))] if family else [])
    ld = json.dumps([{"@context": "https://schema.org", "@type": "CollectionPage", "name": h1, "url": url, "description": lead,
                      "mainEntity": {"@type": "ItemList", "numberOfItems": n, "itemListElement": [
                          {"@type": "ListItem", "position": i + 1, "url": SITE + "species/" + page_name(x), "name": x["sci"] if x["is_sci"] else x["name"]} for i, x in enumerate(L[:100])]}},
                     {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                         {"@type": "ListItem", "position": 1, "name": "SnakeList", "item": SITE},
                         ] + [{"@type": "ListItem", "position": i + 2, "name": c0[0], "item": c0[1]} for i, c0 in enumerate(crumbs)] + [
                         {"@type": "ListItem", "position": len(crumbs) + 2, "name": h1, "item": url}]}], ensure_ascii=False).replace("</", "<\\/")
    first = next((x for x in L if x["photo"] and len(x["photo"]) >= 5 and "Illustration" not in x["photo"][2]), None)
    img = SITE + "species-photos/t/%d-%d.webp" % (first["photo"][0], first["photo"][1]) if first else SITE + "snakelist-logo.png"
    cta = ("../../?map=%s" % quote_param(name), "View snakes on map") if kind == "country" else (
        ("../../?fam=%s" % quote_param(name), "Open the family in SnakeList") if kind == "family" else ("../../?q=%s" % quote_param(name), "Open the genus in SnakeList"))
    crumbs_html = "".join('<li><a href="%s">%s</a></li>' % (c0[2], esc(c0[0])) for c0 in crumbs)
    jump = ('<form class="cy-jump" id="cy-jump" role="search" action="../#by-country" onsubmit="return false"><label for="cy-jq" class="cy-sr">Go to another country or territory</label><input id="cy-jq" list="cy-clist" placeholder="Go to another country\u2026" aria-label="Go to another country or territory" enterkeyhint="go" autocomplete="off"><datalist id="cy-clist"></datalist></form>'
            if kind == "country" else "")
    # the introduction: what this family is (its reviewed text), what the genus name means, or
    # for a country, what its totals count
    about = ""
    if kind == "family" and FAMILY_INFO.get(name):
        fi = FAMILY_INFO[name]; R = Refs(fi, {}, page_name, "../")
        R.who = name
        paras = "".join(R.para(p) for p in fi["text"])
        about = ('<section class="cy-about" aria-labelledby="cy-ab-h"><h2 id="cy-ab-h" class="cy-sr">About the family</h2>%s'
                 '<details><summary>Sources for this introduction</summary>%s<p class="sp-note">Information last reviewed %s.</p></details></section>') % (
            paras, R.list_html(), fmt_date(fi["reviewed"]))
    elif kind == "genus":
        GI = GENUS_INFO.get(name); bits = []
        if GI:
            R = Refs({"sources": {"g": {"title": "Meaning of the name %s" % name, **GI["source"]}}}, {}, page_name, "../"); R.who = name
            bits.append('<p><b>What the name means:</b> <i>%s</i> &ndash; %s.%s</p>' % (esc(name), R.rich(GI["meaning"]), R.cite(["g"])))
            bits.append('<details><summary>Source</summary>%s<p class="sp-note">Information last reviewed %s.</p></details>' % (R.list_html(), fmt_date(GI["reviewed"])))
        elif ETY.genus(name):  # (AdSense review) no reviewed meaning: its plain Greek / Latin roots, labelled as worked out
            bits.append('<p><b>What the name means:</b> <i>%s</i> &ndash; %s. <small>(worked out from the Greek and Latin roots, not from a source)</small></p>' % (esc(name), ETY.genus(name)))
        fi = FAMILY_INFO.get(family)
        if fi and fi.get("common"):
            bits.insert(0, '<p>A genus of the family <a href="../family/%s">%s</a> (%s).</p>' % (slugify(family), esc(family), esc(fi["common"])))
        if bits: about = '<section class="cy-about" aria-labelledby="cy-ab-h"><h2 id="cy-ab-h" class="cy-sr">About the genus</h2>%s</section>' % "".join(bits)
    elif kind == "country" and (n or G):
        bits = []
        if land == "territory": bits.append("%s is a territory, not a sovereign country; SnakeList lists it as a place of its own." % esc(the_place(dn)[:1].upper() + the_place(dn)[1:]))
        bits.append("These totals count the unique living snake species SnakeList records in %s%s." % (esc(the_place(dn)), (
            "; the %s found here %s listed separately and not counted" % (esc(gone_txt), "is" if len(G) == 1 else "are")) if G else ""))
        if intro_here: bits.append("The %s introduced here (not native) %s listed separately below and %s not in the total." % (
            nplural(len(intro_here), "species", "species"), "is" if len(intro_here) == 1 else "are", "is" if len(intro_here) == 1 else "are"))
        TERR = {"United States": ["Puerto Rico", "Guam", "American Samoa", "US Virgin Islands", "Northern Mariana Islands"],
                "France": ["French Guiana", "New Caledonia", "Martinique", "Guadeloupe", "Mayotte", "Réunion", "Saint Barthélemy", "Saint Martin"],
                "United Kingdom": ["British Virgin Islands", "Cayman Islands", "Montserrat", "Anguilla", "Turks and Caicos Islands", "Jersey"],
                "Netherlands": ["Aruba", "Curaçao", "Sint Maarten"]}
        listed = {k for x in all_countries["_cards"] for k in x["countries"]}
        terr = [t for t in TERR.get(name, []) if t in listed]
        if terr: bits.append("Territories that SnakeList lists as places of their own (%s) have their own pages and are not counted here." % ", ".join(
            '<a href="%s">%s</a>' % (slugify(t), esc(t)) for t in terr))
        bits.append("A species counts if it is recorded anywhere in the %s, so not every snake lives in every part of it." % land)
        about = '<section class="cy-about cy-about-note" aria-label="What the totals count"><p>%s</p></section>' % " ".join(bits)
    return COUNTRY.format(hero=build_regions.place_hero("country", slug, name) if kind == "country" else "", about=about, title=esc(title), desc=esc(desc), url=url, img=img, ld=ld, name=esc(name), lead=esc(lead), stats=stats,
                          h1=("<i>%s</i>" % esc(h1)) if kind == "genus" else esc(h1), crumbs=crumbs_html, jump=jump,
                          cta_href=esc(cta[0]), cta_label=cta[1], controls=controls, fgroups=fgroups, count=count, grid=grid, intro=intro_sec, overview=country_recent(kind, slug, name) + overview,
                          author=AUTHOR, big=" cy-big" if big else "", total=n,
                          site_head=site_header("../../", "species"), site_foot=site_footer("../../", "Every photo belongs to its photographer and is used under the Creative Commons licence they chose, credited with it."),
                          robots="index,follow,max-image-preview:large" if n or G else "noindex,follow")


RDB_COUNTRY = load_json("data/rdb-country-search.json") if os.path.exists("data/rdb-country-search.json") else {}


def sources_section(kind, name, L, esc):
    """(AdSense review, Dec 2026) a Sources section for the country, family and genus pages: where the list comes from,
    how many of its species have a reviewed, referenced account, and outside databases to check it against.
    Only links that were checked: a country search on The Reptile Database is linked only when it gave a sensible
    list (tools/rdb_country_search.py -> data/rdb-country-search.json)."""
    from urllib.parse import quote
    if not L: return ""
    acc = sum(1 for x in L if x["id"] in INFO_ALL[0])
    n = len(L)
    if kind == "country":
        what = ("Each species is listed because SnakeList&rsquo;s checklist records it in %s. The checklist records the countries "
                "(and for many species the states, provinces and islands) where each snake is known; it is not a field survey, so a species "
                "may live in only part of the country." % esc(the_place(name)))
    else:
        what = ("The species and their countries come from SnakeList&rsquo;s checklist (names, family, venom and the countries, states and "
                "provinces where each snake is recorded).")
    accs = ("%s of the %s living species here %s a reviewed account on its own page, with numbered references to published sources." % (
        "{:,}".format(acc), "{:,}".format(n), "has" if acc == 1 else "have") if acc else
            "None of the species here has a reviewed account on SnakeList yet; their pages say which facts come from the checklist.")
    links = []
    if kind == "country" and RDB_COUNTRY.get(name):
        links.append('<a href="%s" rel="noopener">The Reptile Database: snakes recorded from %s</a>' % (esc(RDB_COUNTRY[name]["url"]), esc(name)))
    elif kind == "genus":
        links.append('<a href="https://reptile-database.reptarium.cz/advanced_search?genus=%s&amp;submit=Search" rel="noopener">The Reptile Database: the genus <i>%s</i></a>' % (quote(name), esc(name)))
    elif kind == "family":
        links.append('<a href="https://reptile-database.reptarium.cz/advanced_search?taxon=%s&amp;submit=Search" rel="noopener">The Reptile Database: the family %s</a>' % (quote(name), esc(name)))
    if kind != "country":
        links.append('<a href="https://www.gbif.org/species/search?q=%s" rel="noopener">GBIF</a>' % quote(name))
        links.append('<a href="https://www.inaturalist.org/taxa/search?q=%s" rel="noopener">iNaturalist</a>' % quote(name))
    links.append('<a href="../../about-snakelist.html#how">How SnakeList is made: all its data sources</a>')
    return ('<section class="cy-sec" aria-labelledby="cy-src-h"><h2 id="cy-src-h">Sources</h2><p class="cy-note">%s %s</p>'
            '<ul class="cy-facts">%s</ul></section>') % (what, accs, "".join("<li>%s</li>" % x for x in links))


_ITX = [None]
def inat_taxa():
    """sightings-p25: SnakeList species id -> iNaturalist taxon id (data/inat-taxa.json, exact accepted name; tools/inat_taxa.py)"""
    if _ITX[0] is None:
        try: _ITX[0] = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "inat-taxa.json"), encoding="utf-8"))["species"]
        except (OSError, ValueError, KeyError): _ITX[0] = {}
    return _ITX[0]


def country_recent(kind, slug, name):
    """sightings-p25: a country page's "Recent snake sightings on iNaturalist" (by its iNaturalist place; none without one)"""
    if kind != "country": return ""
    import build_regions
    ip = (build_regions.inat_places().get("country") or {}).get(slug)
    if not ip: return ""
    h, b = build_regions.recent_obs(the_place(name), place=ip["id"])
    return '<section class="cy-sec" id="recent" aria-labelledby="h-recent"><h2 id="h-recent">%s</h2>%s</section>' % (h, b)


def the_place(name):
    """'the United States', 'the Philippines' - but 'Portugal'"""
    if re.match(r"(United |Republic |Democratic Republic |Central African |Dominican |Czech Republic)", name) or re.search(r"(Islands|lands|Philippines|Bahamas|Gambia|Maldives|Seychelles|Comoros|Emirates)$", name):
        return "the " + name
    return name


def quote_param(s):
    from urllib.parse import quote
    return quote(s)


COUNTRY = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}"><meta name="author" content="{author}"><meta name="robots" content="{robots}">
<meta property="og:type" content="website"><meta property="og:site_name" content="SnakeList"><meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{img}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1F5A3A">
<link rel="icon" href="../../favicon.ico" sizes="any">""" + FONT_PRELOAD_UP + """<link rel="stylesheet" href="../sp.css"><link rel="stylesheet" href="../country.css">""" + DS_HEAD + """
<script type="application/ld+json">{ld}</script>
</head><body class="cy-page">
{site_head}
<main class="cy-main" id="main">
<nav class="cy-crumbs" aria-label="Breadcrumb"><ol><li><a href="../../">SnakeList</a></li><li><a href="../">Species</a></li>{crumbs}<li aria-current="page">{h1}</li></ol>
{jump}</nav>
{hero}<header class="cy-head">
<div class="cy-htext"><h1>{h1}</h1><p class="cy-lead">{lead}</p></div>
{stats}
<p class="cy-cta"><a class="cy-btn sl-cb sl-cb-more" href="{cta_href}">{cta_label}</a></p>
</header>{about}{fgroups}
<section class="cy-list{big}" aria-labelledby="cy-list-h" data-total="{total}"><h2 id="cy-list-h" class="cy-sr">Species</h2>
{controls}{count}{grid}
</section>
{intro}{overview}
</main>
{site_foot}
<script src="../country.js" defer></script>
</body></html>
"""

COUNTRY_CSS = """.sl-nophoto{display:flex;align-items:center;justify-content:center;width:100%;min-height:120px;height:100%;background:var(--tag,#e3f0dc);color:var(--muted,#55705b);font-size:13px;border-radius:inherit}
.cy-page{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column}
.cy-main{flex:1 0 auto;width:100%;max-width:1120px;margin:0 auto;padding:0 16px 40px}
.cy-top{max-width:1120px}.cy-top nav{flex-wrap:wrap;justify-content:flex-end;gap:6px 16px}
.cy-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.cy-page a:focus-visible,.cy-page button:focus-visible,.cy-page input:focus-visible,.cy-page select:focus-visible{outline:3px solid var(--g);outline-offset:2px}
.cy-crumbs{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;margin:2px 0 14px;font-size:13.5px;color:var(--muted)}
.cy-crumbs ol{list-style:none;display:flex;flex-wrap:wrap;margin:0;padding:0}.cy-crumbs li+li:before{content:"/";margin:0 8px;color:var(--tagline)}
.cy-crumbs a{color:var(--muted)}.cy-crumbs a:hover{color:var(--g)}.cy-crumbs [aria-current]{color:var(--text);font-weight:600}
.cy-jump{display:flex;gap:6px}.cy-jump input{width:190px;max-width:52vw;font:inherit;font-size:14px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--text)}
.cy-jump button,.cy-reset{font:600 13px Inter,system-ui,sans-serif;padding:6px 12px;border-radius:10px;border:1px solid var(--tagline);background:var(--tag);color:var(--text);cursor:pointer}
.cy-head{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:22px 24px;display:grid;grid-template-columns:1fr auto;gap:14px 24px;align-items:center;box-shadow:0 1px 2px rgba(20,60,30,.06)}
.cy-head h1{font:700 clamp(28px,4.4vw,40px)/1.12 Georgia,serif;margin:0;overflow-wrap:anywhere}
.cy-lead{margin:8px 0 0;color:var(--muted);font-size:16px;max-width:62ch}
.cy-stats{grid-column:1;list-style:none;margin:2px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.cy-stats li{display:flex;align-items:baseline;gap:6px;background:var(--tag);border:1px solid var(--tagline);border-radius:12px;padding:5px 12px;font-size:13.5px;color:var(--muted)}
.cy-stats b{font-size:18px;color:var(--text)}
@media (prefers-color-scheme:dark){.cy-stats li{color:var(--text)}}
.cy-danger{grid-column:1;display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:12px;margin-top:2px}
.cy-dhead{margin:0;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600}.cy-dhead span{text-transform:none;letter-spacing:0;font-weight:400}
.cy-danger .cy-stats{margin:0}.cy-dnote{margin:0;font-size:12.5px;color:var(--muted);max-width:70ch}
.cy-stats li:has(.cy-dbtn){padding:0;border:0;background:none}.cy-stats li.cy-d0{opacity:.6}
.cy-fg{margin-top:16px}.cy-fg h2{font:700 19px Georgia,serif;margin:0 0 4px}.cy-fg .cy-note{margin:0 0 10px}
.cy-fgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
.cy-fgrp{background:var(--card);border:1px solid var(--line);border-radius:14px}
.cy-fgrp summary{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;cursor:pointer;padding:11px 14px;min-height:44px;box-sizing:border-box;list-style:none}
.cy-fgrp summary::-webkit-details-marker{display:none}.cy-fgrp summary:after{content:"+";margin-left:auto;font:600 18px/1 Inter,system-ui,sans-serif;color:var(--g)}
.cy-fgrp[open] summary:after{content:"\\2212"}.cy-fgt{font-weight:700;color:var(--text)}.cy-fgrp summary small{color:var(--muted);font-size:13px}
.cy-fgb{padding:0 14px 14px;display:flex;flex-direction:column;gap:8px}.cy-fgb .cy-stats{margin:0}
a.cy-dbtn{text-decoration:none}
.cy-dbtn{display:flex;align-items:baseline;gap:6px;font:inherit;font-size:13.5px;color:var(--muted);background:var(--tag);border:1px solid var(--tagline);border-radius:12px;padding:5px 12px;cursor:pointer;min-height:36px}
.cy-dbtn b{font-size:18px;color:var(--text)}.cy-dbtn:hover{border-color:var(--g)}
.cy-dbtn[aria-pressed=true]{background:var(--g);border-color:var(--g);color:#102A20}.cy-dbtn[aria-pressed=true] b{color:#fff}
.cy-d-v b,.cy-d-dm b{color:#9c2f22}.cy-d-v>b,.cy-d-dm>b{color:#9c2f22}.cy-d-dj b{color:#704600}
@media (prefers-color-scheme:dark){.cy-dbtn{color:var(--text)}.cy-d-v b,.cy-d-dm b{color:#ff9f86}.cy-d-dj b{color:#ffe2a6}}
.cy-cta{grid-column:2;grid-row:1/span 2;margin:0}
.cy-btn{display:inline-flex;align-items:center;min-height:44px;background:var(--g);color:#102A20;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:12px;white-space:nowrap}
.cy-btn:hover{filter:brightness(.95)}
.cy-list{margin-top:22px;background:none;border:0;padding:0;border-radius:0}
.cy-tools{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:flex-end;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}
.cy-tools label{display:flex;flex-direction:column;gap:3px;min-width:0}.cy-lab{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.cy-q{flex:1 1 240px}/* v7.04 ui: the search box in SnakeList's search-bar look - its magnifier on the left, the hint in the muted colour */.cy-tools .cy-q input{padding-left:36px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2355614f' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'/%3E%3Cpath d='m21 21-4.3-4.3'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:12px 50%;background-size:16px 16px;-webkit-appearance:none;appearance:none}.cy-q input::placeholder{color:var(--muted,#5b6b55);opacity:1}.cy-q input::-webkit-search-decoration{-webkit-appearance:none}@media (prefers-color-scheme:dark){.cy-tools .cy-q input{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a8c9b4' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'/%3E%3Cpath d='m21 21-4.3-4.3'/%3E%3C/svg%3E")}}html[data-sl-theme=dark] .cy-tools .cy-q input{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a8c9b4' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'/%3E%3Cpath d='m21 21-4.3-4.3'/%3E%3C/svg%3E")}.cy-tools input,.cy-tools select{font:inherit;font-size:15px;min-height:40px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--text);max-width:100%}
.cy-tools input{width:100%}.cy-reset{min-height:40px}
.cy-count{margin:12px 2px 10px;font-size:14px;color:var(--muted)}
.cy-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
.cy-list:not(.cy-big) .cy-grid,.cy-grid-intro{grid-template-columns:repeat(auto-fill,minmax(230px,256px))}
.cy-card a{display:flex;flex-direction:column;height:100%;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;color:inherit;text-decoration:none;transition:border-color .15s,box-shadow .15s}
.cy-card a:hover{border-color:var(--tagline);box-shadow:0 3px 10px rgba(20,60,30,.10)}
.cy-img{display:block;aspect-ratio:3/2;background:var(--line);overflow:hidden}.cy-img img{width:100%;height:100%;object-fit:cover;display:block}
.cy-noimg{display:grid;place-items:center;height:100%;color:var(--muted);font-size:13px}
.cy-body{display:flex;flex-direction:column;gap:2px;padding:10px 12px 12px;flex:1}
.cy-name{font:700 16.5px/1.25 Georgia,serif;overflow-wrap:anywhere}.cy-sci{color:var(--muted);font-size:13.5px;overflow-wrap:anywhere}
.cy-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:auto;padding-top:8px}
.cy-b{font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:999px;border:1px solid var(--line);line-height:1.4}
.cy-b.v{background:#fbe9e3;border-color:#e8b9a8;color:#8a2f17}.cy-b.nv{background:var(--tag);border-color:var(--tagline);color:var(--text)}
.cy-b.x{color:var(--muted)}.cy-b.i{background:#fdf1df;border-color:#ecc995;color:#7a4a0c}
.cy-fam{font-size:12.5px;color:var(--muted)}
.cy-empty,.cy-none{background:var(--card);border:1px dashed var(--tagline);border-radius:14px;padding:18px 20px;margin:4px 0 0}
.cy-none p{margin:4px 0}.cy-link{font:inherit;font-weight:600;background:none;border:0;color:var(--link);cursor:pointer;padding:0}.cy-link:hover{color:var(--link-hover)}
.cy-more-wrap{text-align:center;margin:16px 0 0}.cy-more{font:600 14px Inter,system-ui,sans-serif;min-height:42px;padding:8px 22px;border-radius:12px;border:1px solid var(--tagline);background:var(--card);color:var(--text);cursor:pointer}
.cy-sec{margin-top:26px}.cy-sec h2{font:700 21px Georgia,serif;margin:0 0 6px}.cy-note{margin:0 0 12px;color:var(--muted);font-size:14px}
.cy-facts{margin:0;padding-left:18px}.cy-facts li{margin:4px 0}
.cy-foot{border-top:1px solid var(--line);text-align:center;color:var(--muted);font-size:13px;padding:18px 16px 26px}
.cy-foot p{margin:4px 0}.cy-flogo{font:700 17px Georgia,serif;color:var(--g);text-decoration:none}
.cy-flinks{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 16px}.cy-foot a{color:var(--muted)}.cy-foot .cy-flogo{color:var(--g)}.cy-fnote{font-size:12px}
@media (prefers-color-scheme:dark){.cy-b.v{background:#5a2a1c;border-color:#a5553a;color:#ffd9cc}.cy-b.i{background:#5a4318;border-color:#a8833d;color:#ffe3b0}
.cy-head,.cy-card a:hover{box-shadow:none}.cy-tools input,.cy-tools select{background:var(--bg)}}
@media (max-width:760px){.cy-head{grid-template-columns:1fr;padding:18px}.cy-cta{grid-column:1;grid-row:auto}.cy-btn{width:100%;justify-content:center}}
@media (max-width:560px){.cy-main{padding:0 12px 32px}.cy-crumbs{flex-direction:column;align-items:stretch}.cy-jump input{flex:1;width:auto;max-width:none}
.cy-tools{padding:10px}.cy-tools label:not(.cy-q){flex:1 1 calc(50% - 6px)}.cy-tools select{width:100%}
.cy-grid,.cy-list:not(.cy-big) .cy-grid,.cy-grid-intro{grid-template-columns:1fr;gap:10px}
.cy-card a{flex-direction:row;min-height:96px}.cy-img{flex:0 0 112px;width:112px;aspect-ratio:auto;align-self:stretch}.cy-body{padding:9px 12px}
.cy-name{font-size:15.5px}.cy-stats b,.cy-dbtn b{font-size:16px}.cy-fgrid{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.cy-card a{transition:none}}
/* v4.81: snake cards pop out a little under a real mouse, like the app's checklist cards (no layout shift: a transform) */
@media (hover:hover) and (pointer:fine){.cy-card a{transition:border-color .15s,box-shadow .18s ease-out,transform .18s ease-out}
.cy-card a:hover{position:relative;z-index:1;transform:translateY(-3px) scale(1.03);box-shadow:0 10px 24px rgba(20,50,25,.18),0 3px 8px rgba(20,50,25,.10)}}
@media (hover:hover) and (pointer:fine) and (prefers-reduced-motion:reduce){.cy-card a:hover{transform:none}}
"""

COUNTRY_JS = r"""(function(){function nf(t){if(!t||t.tagName!=='IMG'||t.dataset.nf)return;var h=t.closest&&t.closest('.pl-hero');if(h){h.remove();return}t.dataset.nf=1;var d=document.createElement('span');d.className='sl-nophoto';d.setAttribute('role','img');d.setAttribute('aria-label',t.alt||'Photo unavailable');d.textContent='Photo unavailable';if(t.width&&t.height)d.style.aspectRatio=t.width+'/'+t.height;t.replaceWith(d)}
window.addEventListener('error',function(e){nf(e.target)},true);[].forEach.call(document.images,function(i){if(i.complete&&!i.naturalWidth&&i.getAttribute('src'))nf(i)})})();
(function(){
var grid=document.getElementById('cy-grid'),PAGE=60,shown=PAGE;
// the country picker: every country page, typed to search
var jump=document.getElementById('cy-jump'),jq=document.getElementById('cy-jq'),dl=document.getElementById('cy-clist'),C=null;
function loadC(){if(C)return;C={};fetch('../countries.json').then(function(r){return r.ok?r.json():{}}).then(function(o){C=o;dl.innerHTML=Object.keys(o).map(function(n){return '<option value="'+n.replace(/"/g,'&quot;')+'">'}).join('')}).catch(function(){})}
if(jq){jq.addEventListener('focus',loadC);jq.addEventListener('change',function(){go(false)})}
function go(sub){var v=(jq.value||'').trim().toLowerCase(),hit=null;for(var k in C)if(k.toLowerCase()===v){hit=k;break}
if(!hit&&sub){for(var k2 in C)if(k2.toLowerCase().indexOf(v)===0){hit=k2;break}}if(hit){location.href=C[hit];return true}return false}
if(jump)jump.addEventListener('submit',function(e){e.preventDefault();loadC();if(!go(true)&&C&&Object.keys(C).length)jq.setCustomValidity('No country called that in SnakeList'),jq.reportValidity(),setTimeout(function(){jq.setCustomValidity('')},1500)});
if(!grid)return;
var items=[].slice.call(grid.children),total=items.length,count=document.getElementById('cy-count'),empty=document.getElementById('cy-empty'),more=document.getElementById('cy-more');
var q=document.getElementById('cy-q'),fv=document.getElementById('cy-v'),ff=document.getElementById('cy-f'),fs=document.getElementById('cy-s'),reset=document.getElementById('cy-reset');
items.forEach(function(li,i){li._t=(li.textContent+' '+li.dataset.f).toLowerCase();li._i=i});
function cmp(a,b){var s=fs?fs.value:'n',x,y;
if(s==='s'){x=a.dataset.s;y=b.dataset.s}else if(s==='f'){x=(a.dataset.f||'~')+' '+a.dataset.n;y=(b.dataset.f||'~')+' '+b.dataset.n}else{x=a.dataset.n;y=b.dataset.n}
var r=x<y?-1:x>y?1:(a.dataset.s<b.dataset.s?-1:a.dataset.s>b.dataset.s?1:0);if(s==='nr'){r=-r;if(a.dataset.n.charAt(0)==='~'!==(b.dataset.n.charAt(0)==='~'))r=-r}return r}
function vok(li,v){var h=li.dataset.h;return v==='1'||v==='0'?li.dataset.v===v:h===v}
// the app's other checklist filters (type, habitat, constrictor, popular, rare...): one at a time, from the counts above
var xf='',xl='',xfp=document.getElementById('cy-xfp');
function xok(li){var p=xf.split(':');if(p[0]==='k')return (li.dataset.k||'').indexOf(p[1])>=0;if(p[0]==='t')return li.dataset.t===p[1];if(p[0]==='hb')return (' '+(li.dataset.hb||'')+' ').indexOf(' '+p[1]+' ')>=0;return true}
var dbtn=[].slice.call(document.querySelectorAll('button.cy-dbtn'));
dbtn.forEach(function(b){b.addEventListener('click',function(){var d=b.dataset;
if(d.fv!=null){if(!fv)return;fv.value=fv.value===d.fv?'':d.fv}else if(d.ff!=null){if(!ff)return;ff.value=ff.value===d.ff?'':d.ff}else if(d.xf!=null){if(xf===d.xf){xf='';xl=''}else{xf=d.xf;xl=d.xl}}
apply();var l=document.getElementById('cy-list-h');if(l&&b.getAttribute('aria-pressed')==='true'){var sec=l.parentNode,r=sec.getBoundingClientRect();if(r.top>innerHeight*.6||r.top<0)sec.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})}})});
if(xfp)xfp.addEventListener('click',function(){xf='';xl='';apply()});
function apply(keep){
var t=q?q.value.trim().toLowerCase():'',v=fv?fv.value:'',f=ff?ff.value:'';
var hit=items.filter(function(li){return (!t||li._t.indexOf(t)>=0)&&(!v||vok(li,v))&&(!f||(f==='-'?!li.dataset.f:li.dataset.f===f))&&(!xf||xok(li))});
hit.sort(cmp);if(!keep)shown=PAGE;
var frag=document.createDocumentFragment();hit.forEach(function(li){frag.appendChild(li)});
items.forEach(function(li){li.hidden=true});grid.appendChild(frag);
hit.forEach(function(li,i){li.hidden=i>=shown});
var vis=Math.min(hit.length,shown);
if(count)count.textContent=hit.length===total?(vis===total?'Showing '+total+' species':'Showing '+vis+' of '+total+' species'):
(vis<hit.length?'Showing '+vis+' of '+hit.length+' matching species ('+total+' in all)':'Showing '+hit.length+' of '+total+' species');
empty.hidden=hit.length>0;more.hidden=hit.length<=shown;if(!more.hidden)more.textContent='Show more ('+(hit.length-shown)+' left)';
if(reset)reset.hidden=!(t||v||f||xf||(fs&&fs.value!=='n'));
if(xfp){xfp.hidden=!xf;xfp.textContent=xl+' ✕';xfp.setAttribute('aria-label','Remove the filter: '+xl)}
dbtn.forEach(function(b){var d=b.dataset;b.setAttribute('aria-pressed',String(d.fv!=null?d.fv===v:d.ff!=null?d.ff===f:d.xf===xf))})}
var qT=0;[q,fv,ff,fs].forEach(function(el){if(el)el.addEventListener(el===q?'input':'change',function(){clearTimeout(qT);if(el===q)qT=setTimeout(apply,150);else apply()})});
function clear(){xf='';xl='';if(q)q.value='';if(fv)fv.value='';if(ff)ff.value='';if(fs)fs.value='n';apply();(q||grid).focus&&q&&q.focus()}
if(reset)reset.addEventListener('click',clear);var cl=document.getElementById('cy-clear');if(cl)cl.addEventListener('click',clear);
more.addEventListener('click',function(){var first=shown;shown+=PAGE;apply(true);var li=grid.children[first];if(li){var a=li.querySelector('a');if(a)a.focus({preventScroll:true})}});
apply(true);
})();
"""
