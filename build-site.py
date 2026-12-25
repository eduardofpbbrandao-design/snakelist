"""Build the public website (index.html) from the app (snakelist-synced.html).

The app file is written for the claude.ai viewer, which supplies the page skeleton itself; a
real website needs its own doctype, charset, mobile viewport and the tags search engines and
link previews read. Run after every change:  python3 build-site.py
"""
import re
SITE = "https://snakelist.com/"
app = open("snakelist-synced.html", encoding="utf-8").read()
import sys as _sys; _sys.path.insert(0, "tools"); from hoist_styles import style_spans as _style_spans  # (v7.03, used below)
# how many snakes SnakeList lists: the one source for every "N species" on the static pages
N_SPECIES = len(re.findall(r'<div class="card" data-id=', app))
N_TXT = "{:,}".format(N_SPECIES)
# v7.06 ux-fixes (#5): the living species and the extinct / fossil ones apart - the same list as the app (SL_COUNTS), the Map tab,
# About SnakeList and All About Snakes (tools/build_about_stats.gone_ids)
from build_about_stats import gone_ids as _gone_ids
_GONE = _gone_ids(app); N_GONE = sum(1 for _i in re.findall(r'<div class="card" data-id="([^"]*)"', app) if _i in _GONE)
L_TXT, G_TXT = "{:,}".format(N_SPECIES - N_GONE), "{:,}".format(N_GONE)
# how many of them have a real photo (not a fossil illustration): "about N of the 4,247" on the static pages
_pi = re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', app, re.S)
P_TXT = "{:,}".format(sum(1 for v in __import__("json").loads(_pi.group(1))["items"].values() if "Illustration" not in v[2])) if _pi else "0"
def _fix_totals(path):
    try: t = open(path, encoding="utf-8").read()
    except OSError: return
    t2 = re.sub(r"\b\d,\d{3}(?=(?:</[a-z]+>)? (?:snake )?species\b)", N_TXT, t)
    # D23-COUNTS (catalog-p23): "all 4,098 living snake species in the world (and 175 extinct ones)" in About SnakeList's
    # description was never matched by the line above (the word "living" sits between), so it kept the 18 Dec totals
    t2 = re.sub(r"\b\d,\d{3}(?= living snake species\b)", L_TXT, t2)
    t2 = re.sub(r"(\(and )\d[\d,]*(?= extinct ones\))", r"\g<1>" + G_TXT, t2)
    t2 = re.sub(r'(<span data-sl-total>)[\d,]+(</span>)', r"\g<1>" + N_TXT + r"\2", t2)
    t2 = re.sub(r'(<span data-sl-living>)[\d,]+(</span>)', r"\g<1>" + L_TXT + r"\2", t2)
    t2 = re.sub(r'(<span data-sl-gone>)[\d,]+(</span>)', r"\g<1>" + G_TXT + r"\2", t2)
    t2 = re.sub(r'(<span data-sl-photos>)[\d,]+(</span>)', r"\g<1>" + P_TXT + r"\2", t2)
    if t2 != t: open(path, "w", encoding="utf-8").write(t2)
for _p in ("about.html", "about-snakelist.html", "install.html", "privacy.html", "terms.html"): _fix_totals(_p)
# the About SnakeList page's real numbers (species, families, countries, photos, versions...): about/stats.json, read by
# about/about.js, and the same numbers as the page's own fallback text - all counted from the app (tools/build_about_stats.py)
import runpy as _rp; _rp.run_path("tools/build_about_stats.py", run_name="__main__")
# the design preview's head line (tools/ds_scope.py) on these hand-made pages too, right after sl-fx.css: only with
# Settings > Previews > New design on in this browser does it do anything (the sl-ds styles in sl-fx.css then apply)
import sys as _sys_ds; _sys_ds.path.insert(0, "tools"); from ds_scope import DS_HEAD as _DSH
for _p in ("about.html", "about-snakelist.html", "install.html", "privacy.html", "terms.html"):
    try: _t = open(_p, encoding="utf-8").read()
    except OSError: continue
    _t2 = re.sub(r'(<link rel="stylesheet" href="species/sl-fx\.css">)(?:<script>if\(window\.localStorage&&localStorage\.getItem\("sl-art-preview-design"\).*?</script>)?', lambda m: m.group(1) + _DSH, _t, count=1)
    if _t2 != _t: open(_p, "w", encoding="utf-8").write(_t2)
title = "SnakeList - the snake life list, map and quiz"
desc = ("Track every snake species you've seen. A checklist of the world's " + L_TXT + " living snake species (and " + G_TXT + " extinct ones) with photos, "
        "range maps down to states and provinces, a wishlist and a where-does-it-live quiz.")
head = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style id="sl-first-frame">html{{background:#06140b}}</style>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="{desc}">
<meta name="theme-color" content="#1F5A3A">
<meta name="author" content="Eduardo Brandao">
<meta name="copyright" content="SnakeList by Eduardo Brandao">
<meta property="og:site_name" content="SnakeList by Eduardo Brandao">
<script type="application/ld+json">{{"@context":"https://schema.org","@type":"WebApplication","name":"SnakeList","url":"{SITE}","applicationCategory":"EducationalApplication","operatingSystem":"Any","description":"{desc}","author":{{"@type":"Person","name":"Eduardo Brandao"}},"creator":{{"@type":"Person","name":"Eduardo Brandao"}},"publisher":{{"@type":"Person","name":"Eduardo Brandao"}},"offers":{{"@type":"Offer","price":"0","priceCurrency":"USD"}}}}</script>
<script type="application/ld+json">[{{"@context":"https://schema.org","@type":"WebSite","@id":"{SITE}#website","name":"SnakeList","url":"{SITE}","inLanguage":"en","publisher":{{"@id":"{SITE}#organization"}}}},{{"@context":"https://schema.org","@type":"Organization","@id":"{SITE}#organization","name":"SnakeList","url":"{SITE}","logo":"{SITE}snakelist-logo.png","founder":{{"@type":"Person","name":"Eduardo Brandao","url":"{SITE}about.html"}}}}]</script>
<link rel="canonical" href="{SITE}">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="favicon.svg">
<link rel="icon" type="image/png" sizes="96x96" href="app/favicon-96-b.png">
<link rel="icon" type="image/png" sizes="48x48" href="app/favicon-48-b.png">
<link rel="icon" type="image/png" sizes="32x32" href="app/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="app/favicon-16.png">
<link rel="apple-touch-icon" href="app/apple-touch-icon-b.png">
<link rel="manifest" href="app/snakelist.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="SnakeList">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{SITE}">
<meta property="og:image" content="{SITE}snakelist-logo.png">
<meta name="twitter:card" content="summary_large_image">
<style>html,body{{margin:0;padding:0}}</style>
<script>
  // installable app: the offline helper, and the browser's install prompt kept for the Install button
  window.addEventListener('beforeinstallprompt', function (e) {{ e.preventDefault(); window.SL_INSTALL_EVT = e; }});
  // v4.81: SnakeList opens from the copy saved on this device and the offline helper fetches the newest
  // one in the background; when it is different, this bar offers Refresh. The page never reloads by
  // itself (on poor wifi a reload meant downloading everything again, and offline nothing came).
  if ('serviceWorker' in navigator) {{
    window.SL_SHOW_NEW = function (now) {{ /* v6.11: never over the opening or the photo - it waits its turn with the other pop-ups */ if (now !== true) {{ if (document.readyState === 'loading') {{ document.addEventListener('DOMContentLoaded', function () {{ window.SL_SHOW_NEW(); }}); return; }} if (window.SL_whenPrompt) {{ if (!window.__slNewQ) {{ window.__slNewQ = 1; window.SL_whenPrompt(function () {{ window.SL_SHOW_NEW(true); }}, {{ urgent: true }}); }} return; }} }} if (document.getElementById('sl-newver') || !document.body) return; var b = document.createElement('div'); b.id = 'sl-newver'; b.setAttribute('role', 'status'); b.style.cssText = 'position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top, 0px));transform:translateX(-50%);z-index:9300;display:flex;gap:12px;align-items:center;max-width:calc(100vw - 32px);padding:10px 12px 10px 16px;border-radius:14px;background:#256846;color:#fff;font:500 14px/1.35 Inter,system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.28)'; b.innerHTML = '<span>A new version of SnakeList is ready. Your list is already saved.</span><button type="button" style="font:600 14px Inter,sans-serif;color:#256846;background:#fff;border:0;border-radius:9px;padding:7px 14px;cursor:pointer">Refresh</button><button type="button" aria-label="Later" style="background:none;border:0;color:#fff;font-size:20px;cursor:pointer">&times;</button>'; var bs = b.querySelectorAll('button'); bs[0].onclick = function () {{ var busy = window.SL_BUSY ? window.SL_BUSY() : (document.querySelector('.note-sheet.open') ? 'You have a sighting open that is not saved yet. Refresh anyway?' : ''); if (busy && !confirm(busy)) return; var c = navigator.serviceWorker.controller; if (c) c.postMessage({{ type: 'sl-fresh' }}); setTimeout(function () {{ location.reload(); }}, c ? 60 : 0); }}; bs[1].onclick = function () {{ b.remove(); }}; document.body.appendChild(b); }};
    navigator.serviceWorker.addEventListener('message', function (e) {{ if (e.data && e.data.type === 'sl-update') {{ window.SL_SHOW_NEW(); }} }});
    if (location.protocol === 'https:') window.addEventListener('load', function () {{ navigator.serviceWorker.register('sw.js', {{ updateViaCache: 'none' }}).then(function (r) {{ if (navigator.onLine !== false) r.update().catch(function () {{}}); }}).catch(function () {{}}); }});
  }}
</script>
<script>__SL_UPDATE_CHECK__</script>
<!-- Cookie and ad consent (sl-consent.js, put here whole): Google Consent Mode v2 defaults ("denied") before any Google tag,
     the visitor's stored choice, Google's certified consent message in Europe, and the ad placement guard. See docs/ADS-CONSENT-SETUP.md -->
<script>window.SLC_APP = true;</script>
<script>/*SLC*/</script>
<!-- Google tag (gtag.js) - visitor statistics for snakelist.com (v6.11: its script is loaded by SL_3P below, after the opening) -->
<script>
  gtag('js', new Date());
  gtag('config', 'G-PY2LJV389K');
</script>
<!-- Google AdSense (site verification + ads), publisher ca-pub-6843547279108765 (12 Dec 2026: Eduardo's account, the only
     one used anywhere). tools/add_adsense.py adds sl-consent.js to every other page, which
     loads this same script there. On the app (this page) the script is placed here, once, exactly as AdSense gives it, after
     the consent defaults above so Google's Consent Mode applies to it; SLC.loadAds() sees it and never adds a second copy. -->
<meta name="google-adsense-account" content="ca-pub-6843547279108765">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6843547279108765"
     crossorigin="anonymous"></script>
<script>
  // v6.11 (Eduardo: the opening "stops", then "jumps"): Google's statistics and ads scripts took over a second and a half of the
  // page's own time just as the opening played and handed over to the photo, so it froze and then cut. They now load only
  // once the opening is over and you are in SnakeList (or have looked at the photo for a while), at a moment the page is still.
  (function () {{
    var done = false, lastMove = 0;
    function add(src, more) {{ var sc = document.createElement('script'); sc.async = true; sc.src = src; if (more) sc.crossOrigin = 'anonymous'; document.head.appendChild(sc); }}
    window.SL_3P = function () {{
      if (done) return; done = true;
      add('https://www.googletagmanager.com/gtag/js?id=G-PY2LJV389K');
      setTimeout(function () {{ if (window.SLC) window.SLC.loadAds(); }}, 2500); // only after the consent defaults; outside Europe only after an answer
    }};
    ['scroll', 'wheel', 'touchmove', 'pointerdown', 'keydown'].forEach(function (n) {{ window.addEventListener(n, function () {{ lastMove = Date.now(); }}, {{ passive: true, capture: true }}); }});
    function whenStill(ms) {{ setTimeout(function again() {{ if (Date.now() - lastMove < 1500) {{ setTimeout(again, 700); return; }} window.SL_3P(); }}, ms); }}
    document.addEventListener('sl-intro-done', function () {{
      var h = document.getElementById('sl-hero');
      if (window.__heroEntered || !h || h.hidden) {{ whenStill(3000); return; }}
      document.addEventListener('sl-hero-entered', function () {{ whenStill(2500); }}, {{ once: true }});
      setTimeout(function () {{ if (!done) whenStill(0); }}, 15000); // staying on the photo: after a while
    }}, {{ once: true }});
    setTimeout(function () {{ if (!done) whenStill(0); }}, 45000); // whatever happens
  }})();
</script>
"""
# v6.28 (Eduardo's iPad stayed on v6.21 while the site was on v6.27): an installed app on an iPad is rarely opened afresh -
# it is woken up from the background, so no new page load ever asked for the newer SnakeList. The page now asks a tiny
# version.json (never from any cache) when it starts, whenever it comes back to the screen (at most once a minute) and every
# 30 minutes while it is open; a different version wakes the offline helper (it takes the newer page at once) and shows the
# "new version" bar, which still waits its turn behind the opening and the other pop-ups.
_vm = re.search(r'<span class="sl-ver">v?([^<]+)</span>', app)
SL_VER = _vm.group(1).strip() if _vm else ""
open("version.json", "w").write('{"v": "%s"}\n' % SL_VER)
UPDATE_CHECK = r"""
  (function () {
    var BUILD = '__VER__', last = 0, shown = false;
    window.SL_BUILD = BUILD;
    function check(force) {
      if (shown || !window.fetch || navigator.onLine === false || location.protocol === 'file:') return;
      var now = Date.now(); if (!force && now - last < 60000) return; last = now;
      fetch('version.json?t=' + now, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.v || j.v === BUILD) return;
        shown = true;
        if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(function (reg) { if (reg) reg.update().catch(function () {}); }).catch(function () {});
        if (window.SL_SHOW_NEW) window.SL_SHOW_NEW();
      }).catch(function () {});
    }
    window.SL_CHECK_UPDATE = check;
    window.addEventListener('load', function () { setTimeout(function () { check(true); }, 4000); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) check(true); });
    window.addEventListener('online', function () { check(true); });
    setInterval(function () { if (document.visibilityState === 'visible') check(); }, 30 * 60000);
  })();
""".replace("__VER__", SL_VER)
head = head.replace("__SL_UPDATE_CHECK__", UPDATE_CHECK, 1)
head = head.replace("<script>/*SLC*/</script>", "<script>" + open("sl-consent.js", encoding="utf-8").read().replace("</script", "<\\/script") + "</script>", 1)
# the Christmas preview switch (tools/xmas_loader.js): does nothing unless the visitor opens ?christmas
_xm = open("tools/xmas_loader.js", encoding="utf-8").read().split("*/", 1)[1].strip()
# ... and, with events/config.js xmasPublic "auto", on by itself during the event (tools/xmas_live.py reads its dates)
import sys as _sys; _sys.path.insert(0, "tools"); import xmas_live as _xl
_xm = _xm.replace("__XMLIVE__", _xl.window_js())
# the events preview switch (tools/events_loader.js): does nothing unless the visitor opens ?preview=events
import hashlib as _hl, glob as _gl
# the previews registry (tools/previews.js): which previews are on here / in the account - before the events switch
_pv = open("tools/previews.js", encoding="utf-8").read().split("*/", 1)[1].strip()
_ev = open("tools/events_loader.js", encoding="utf-8").read().split("*/", 1)[1].strip()
_evv = _hl.sha1(b"".join(open(f, "rb").read() for f in sorted(_gl.glob("events/*.js") + _gl.glob("events/*.css")))).hexdigest()[:10]
head = head.replace("<style>html,body{margin:0;padding:0}</style>", "<style>html,body{margin:0;padding:0}</style>\n<script>"
                    + _xm.replace("__ROOT__", 'new URL("./",L.href).href').replace("__KIND__", '"xm-app"') + "</script>\n<script>" + _pv + "</script>\n<script>"
                    + _ev.replace("__ROOT__", 'new URL("./",L.href).href').replace("__EVV__", '"%s"' % _evv) + "</script>", 1)
app = re.sub(r"^<title>[^<]*</title>", f"<title>{title}</title>", app, count=1)
# for search engines and AI browsers that only read the first megabytes of a page: the pictures
# built into the app's styles become small separate files (same look, the page's text comes much
# sooner), and the page gets its explicit </head><body> where the browser would start the body anyway
import hashlib, base64, os
os.makedirs("data/ui", exist_ok=True)
def _pic_file(mime, b64):
    raw = base64.b64decode(b64)
    ext = {"jpeg": "jpg", "svg+xml": "svg"}.get(mime, mime)
    name = "data/ui/%s.%s" % (hashlib.sha1(raw).hexdigest()[:14], ext)
    if not os.path.exists(name): open(name, "wb").write(raw)
    return name
def _pic(m):
    q = m.group(1)
    return "url(%s%s%s)" % (q, _pic_file(m.group(2), m.group(3)), q)
site_app = re.sub(r"url\((['\"]?)data:image/([a-z+]+);base64,([A-Za-z0-9+/=]+)\1\)", _pic, app)
# v6.98 (perf): the families row's 25 photos (#family-photos, ~230 KB of pictures written out as text, which doesn't
# compress - 160 KB of every first download, on the page's critical path) become data/ui/ files like the pictures above.
# The row is hidden until "See all families" is pressed, so they are only downloaded then.
def _family_photos(html):
    m = re.search(r'(<script type="application/json" id="family-photos">)(.*?)(</script>)', html, re.S)
    if not m: return html
    import json as _jf
    try: d = _jf.loads(m.group(2))
    except ValueError: return html
    for v in d.values():
        mm = re.match(r"data:image/([a-z+]+);base64,([A-Za-z0-9+/=]+)$", v.get("url", "")) if isinstance(v, dict) else None
        if mm: v["url"] = _pic_file(mm.group(1), mm.group(2))
    return html[:m.start(2)] + _jf.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + html[m.end(2):]
site_app = _family_photos(site_app)
# the big data files get a version tag from their contents, so a device that saved an older copy
# (the offline helper keeps data/ files) fetches the new one the moment it changes
for _f in ("data/geo.js", "data/places.js", "data/islands.js", "data/cities-more.js"):
    if os.path.exists(_f):
        _v = hashlib.sha1(open(_f, "rb").read()).hexdigest()[:10]
        site_app = site_app.replace('sc.src = "%s"' % _f, 'sc.src = "%s?v=%s"' % (_f, _v))
# v6.52 (memory): the map's outlines also as plain data (data/geo.json), which the page reads with JSON.parse - a 7 MB script
# stays in memory as its own text for as long as the page is open. Made again whenever data/geo.js changes.
def _geo_json():
    src, dst = "data/geo.js", "data/geo.json"
    if not os.path.exists(src): return None
    t = open(src, encoding="utf-8").read()
    body = t[t.index("window.SL_GEO=") + len("window.SL_GEO="):].strip().rstrip(";")
    body = re.sub(r'([{,])(prebuilt|us|cp|wp|isle):', r'\1"\2":', body)
    body = re.sub(r"[^\x00-\x7f]", lambda m: "\\u%04x" % ord(m.group(0)), body)
    import json as _j
    if not isinstance(_j.loads(body), dict): return None  # (anything unexpected: the page keeps using the script)
    if not os.path.exists(dst) or open(dst, encoding="ascii").read() != body: open(dst, "w", encoding="ascii").write(body)
    return hashlib.sha1(body.encode("ascii")).hexdigest()[:10]
_gj = _geo_json()
if _gj: site_app = site_app.replace('window.SL_GEO_JSON = "data/geo.json";', 'window.SL_GEO_JSON = "data/geo.json?v=%s";' % _gj)
else: site_app = site_app.replace('window.SL_GEO_JSON = "data/geo.json";', 'window.SL_GEO_JSON = "";')
# "light cards" (see that script in snakelist-synced.html). On the website every card arrives
# light: just the card, its names, its sighting button and its photo button - the elements that hold
# what people save. The rest of each card (top row, tags, Want to see, bottom row) is listed once in
# #sl-card-parts and only built for the cards on screen. Half the page to download and parse, and an
# iPad or phone never has to hold ~125,000 card elements. A card that doesn't look exactly as expected
# is left whole. snakelist-synced.html (the claude.ai app) keeps its whole cards.
def _light_cards(html):
    import json as _json
    shapes, tags, cards = {}, {}, {}
    KEEP = [r'<div class="card-name[^"<>]*">[^<]*</div>', r'<div class="card-sci[^"<>]*">[^<]*</div>',
            r'<button class="note-btn"[^<>]*></button>', r'<span class="photo-btn"[^<>]*><button[^<>]*class="photo-btn-clear"[^<>]*>[^<]*</button></span>']
    def one(m):
        open_, inner = m.group(1), m.group(2)
        cid = re.search(r' data-id="([^"]+)"', open_)
        if not cid or cid.group(1) in cards: return m.group(0)
        p = re.fullmatch(r'(<div class="card-top">.*?)<div class="card-tags">([^<]*(?:<(?!/?div\b)[^<]*)*)</div>(<div class="wish-row">(?:[^<]|<(?!/?div\b))*</div>)(<div class="card-bottom">(?:[^<]|<(?!/?div\b))*</div>)', inner, re.S)
        if not p: return m.group(0)
        top, tg, wish, bottom = p.group(1), p.group(2), p.group(3), p.group(4)
        if "\x01" in inner or any(inner.count(c) != 1 for c in ('class="card-name', 'class="card-sci', 'class="note-btn"', 'class="photo-btn"', 'class="photo-btn-clear"')): return m.group(0)
        kept = []
        for i, rx in enumerate(KEEP):
            part = top if i < 2 else bottom
            f = re.findall(rx, part)
            if len(f) != 1: return m.group(0)
            kept.append(f[0])
            part = part.replace(f[0], '<i data-sl-keep="%d"></i>' % i)
            if i < 2: top = part
            else: bottom = part
        shape = top + '<div class="card-tags">\x01</div>' + wish + bottom
        s = shapes.setdefault(shape, len(shapes)); t = tags.setdefault(tg, len(tags))
        cards[cid.group(1)] = [s, t]
        return open_ + "".join(kept) + "</div>"
    out = re.sub(r'(<div class="card" [^>]*>)(<div class="card-top">.*?)</div>(?=\n)', one, html)
    if not cards: return html
    data = _json.dumps({"shapes": sorted(shapes, key=shapes.get), "tags": sorted(tags, key=tags.get), "cards": cards}, separators=(",", ":"), ensure_ascii=False).replace("</", "<\\/")
    mark = "<script>\n// ---- light cards"
    if out.count(mark) != 1: return html  # the script that builds them again isn't there: keep every card whole
    return out.replace(mark, '<script type="application/json" id="sl-card-parts">' + data + "</script>\n" + mark)
site_app = _light_cards(site_app)
# v6.52 (memory): the "where it lives" world map (1.5 MB of outlines, inline in the app) becomes data/world-map.svg, read only
# when that map is opened (and let go of again a while after it is closed). The page keeps the empty <svg> with its own
# attributes; data-sl-lazy says where its insides are. A page that finds no data-sl-lazy (the claude.ai copy) keeps it inline.
def _lazy_world(html):
    m = re.search(r'(<div class="map-wrap" id="map-wrap">)(<svg[^>]*>)(.*?)(</svg>)(</div>)', html, re.S)
    if not m or "<svg" in m.group(3) or len(m.group(3)) < 100000: return html
    doc = m.group(2) + m.group(3) + m.group(4) + "\n"
    if not os.path.exists("data/world-map.svg") or open("data/world-map.svg", encoding="utf-8").read() != doc:
        open("data/world-map.svg", "w", encoding="utf-8").write(doc)
    v = hashlib.sha1(doc.encode("utf-8")).hexdigest()[:10]
    return html[:m.start()] + m.group(1) + m.group(2)[:-1] + ' data-sl-lazy="data/world-map.svg?v=%s"></svg>' % v + m.group(5) + html[m.end():]
site_app = _lazy_world(site_app)
# v6.52 (memory): the habitat buttons' photos, one small file each (species-photos/hab/<n>.jpg, cut from the 3840 x 1440 sheet
# species-photos/habitats.jpg): a button decodes its own 240 x 80 picture, not the whole sheet (~21 MB once decoded). Cut again
# whenever the sheet changes (needs Pillow; without it the files already there are kept).
def _hab_tiles():
    src, out = "species-photos/habitats.jpg", "species-photos/hab"
    try:
        from PIL import Image
    except ImportError:
        return
    if not os.path.exists(src): return
    tag = hashlib.sha1(open(src, "rb").read()).hexdigest()[:12]
    stamp = os.path.join(out, "sheet.txt")
    if os.path.exists(stamp) and open(stamp).read().strip() == tag: return
    os.makedirs(out, exist_ok=True)
    im = Image.open(src).convert("RGB")
    W, H, C = 240, 80, 16
    for t in range((im.width // W) * (im.height // H)):
        x, y = (t % C) * W, (t // C) * H
        im.crop((x, y, x + W, y + H)).save(os.path.join(out, "%d.jpg" % t), quality=90, optimize=True, progressive=False)
    open(stamp, "w").write(tag + "\n")
_hab_tiles()
body_at = re.search(r"<(?!/?(?:title|style|script|link|meta|!--)\b)[a-zA-Z]", site_app).start()
# every stylesheet goes up into the head, in the same order: the page is megabytes long, and a
# style block near its end used to arrive seconds after the parts it styles - the Install
# button and the tab bar showed unstyled (an old-looking grey button) while SnakeList opened
# v7.03: every top-level style block, the ones with an id or media too (they were left in place and the Checklist filter
# buttons restyled themselves several times while an iPad read the page), found by tools/hoist_styles.py, which skips scripts
_late = [(a - body_at, b - body_at) for a, b in _style_spans(site_app) if a >= body_at]
if _late:
    _rest = site_app[body_at:]
    _css = "\n".join(_rest[a:b] for a, b in _late)
    for a, b in reversed(_late): _rest = _rest[:a] + _rest[b:]
    site_app = site_app[:body_at] + _css + "\n</head>\n<body>\n" + _rest
else:
    site_app = site_app[:body_at] + "</head>\n<body>\n" + site_app[body_at:]
site_app = re.sub(r'(<span data-sl-total>)[\d,]+(</span>)', r"\g<1>" + N_TXT + r"\2", site_app)
site_app = re.sub(r'(<span data-sl-living>)[\d,]+(</span>)', r"\g<1>" + L_TXT + r"\2", site_app)  # (v7.06: living species)  # the right count from the very first frame
open("index.html", "w", encoding="utf-8").write(head + site_app + "\n</body>\n</html>\n")
# every crawler is welcome on the public pages; the AI ones named too, so it's never in doubt
# seo-p19: the app's source file (snakelist-synced.html, a 14 MB copy of the home page with no canonical) and the developer folders
# (tools/, design/: test renders, logo drafts, page sources) are public files on GitHub Pages but not pages for search
# D21-NOINTERNAL: SnakeList's own working notes (checklist, project notes, quality write-ups, test scripts, server code, raw review
# data) are files in the repository, so GitHub Pages serves them too - they are not pages for visitors or search results.
# The licence/attribution notes under docs/ that the site links to stay open.
_DIS = "".join("Disallow: %s\n" % d for d in ("/snakelist-synced.html", "/tools/", "/design/", "/tests/", "/firebase/",
    "/docs/", "/data/taxonomy/", "/data/fossil-catalog/", "/CLAUDE.md", "/SNAKELIST_IMPROVEMENT_MASTER_CHECKLIST.md", "/SETUP.md",
    "/VIDEO_CHECKLIST.md")) + "Allow: /docs/attribution.md\nAllow: /docs/licence/\n"
open("robots.txt", "w").write("User-agent: *\nAllow: /\n" + _DIS + "\n" + "".join("User-agent: %s\nAllow: /\n" % b + _DIS + "\n" for b in (
    "Googlebot", "Bingbot", "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User", "Applebot")) +
    f"Sitemap: {SITE}sitemap.xml\n")
# a plain-text guide for AI tools (llmstxt.org): what SnakeList is and where everything is
open("llms.txt", "w", encoding="utf-8").write(f"""# SnakeList

> SnakeList ({SITE}) is a free snake life list, map and quiz made by Eduardo Brandao. It covers {L_TXT} living snake species (plus {G_TXT} extinct ones, most known only from fossils) with photos, range maps down to states and provinces, habitats, venom and constrictor classification, and a checklist people can tick off.

The app itself is one large interactive page. Every species also has its own small static page with its facts, range and links - those are the best pages to read.

## Species
- [All snake species A-Z]({SITE}species/): every species, by family, with links to each species page
- [Sitemap]({SITE}sitemap.xml): a sitemap index - living species, extinct species, families, genera, snake categories, places (countries, states and provinces, cities) and the other pages
- Species pages look like {SITE}species/coastal-taipan-oxyuranus-scutellatus (common name, then scientific name)

## Browse
- Snakes by country: {SITE}species/country/<country> - e.g. [Snakes of Australia]({SITE}species/country/australia)
- Snakes by family: {SITE}species/family/<family> - e.g. [Elapidae]({SITE}species/family/elapidae)
- Snakes by genus: {SITE}species/genus/<genus> - e.g. [Oxyuranus]({SITE}species/genus/oxyuranus)
- Snake categories: [{SITE}species/category/]({SITE}species/category/) - venomous, non-venomous, medically significant venom, constrictors, invasive and introduced, extinct and fossil snakes

## Learn
- [All About Snakes]({SITE}about-snakes/) - an illustrated guide to snakes in general: evolution, anatomy, movement, senses, venom, snakebite first aid, feeding, reproduction, habitats, families, records, myths and conservation, with sources

## About
- [About SnakeList]({SITE}about-snakelist.html) - what it is, why and when it was made, and who made it
- [Install SnakeList]({SITE}install.html) - how to install SnakeList on Android, iPhone, iPad, Windows and Mac
- [About the creator]({SITE}about.html)
- [Support SnakeList]({SITE}support/) - voluntary contributions towards SnakeList's costs (coming soon; SnakeList stays free)
- [Privacy]({SITE}privacy.html) - lists are kept on the visitor's own device or their own Google Drive; there is no user database
- Each photo belongs to its photographer and is used under the Creative Commons licence they chose; full list: {SITE}species/photo-credits.html
""")
import build_species, datetime, json
TODAY = datetime.date.today().isoformat()
# seo-species-p24: the other pages' sitemap dates live in data/page-dates.json too ("@" + address -> [fingerprint, day]); read
# them before build_species rewrites that file
try: _PD_OLD = {k: v for k, v in json.load(open(build_species.PageDates.FILE)).items() if k.startswith("@")}
except Exception: _PD_OLD = {}
SPECIES_URLS = build_species.build(app)
import build_categories  # D24-SEOPAGES: species/category/ (venomous, constrictors, fossil...), from the same cards
SPECIES_URLS += build_categories.build(build_species)
# the All About Snakes page (about-snakes/index.html) - built from tools/about-snakes/page.src.html after the species pages,
# because it checks every species link and photo it uses
import subprocess as _sp, sys as _sys
_sp.run([_sys.executable, "tools/build_about_snakes.py"], check=True)
import json
# lastmod only moves when a page's content really changed, so search engines can trust it.
# seo-species-p24: every date comes from data/page-dates.json, which changes only when a page's content does (so rebuilding
# without a change leaves it - and the sitemaps - byte-for-byte the same, and there is nothing to "restore" after a build):
# - a species page: the day its content last changed, from build_species (a fingerprint of the data the page is built from) -
#   the same date the page shows as "Page generated";
# - any other page: "@" + its address -> [build_species.content_fingerprint of the built file (the text, links and pictures
#   of its <main>, not the shared header/footer or scripts), the day that fingerprint last changed].
# (data/sitemap-dates.json, a hash of the whole file, re-dated every place page whenever the template changed and was being
# restored by hand after builds, which froze the sitemaps at 19 Dec; tools/seed_page_dates.py moved its pages over once,
# dating each from the Git history of its content.)
_PD_SITE = {}
def lastmod(u):
    if u in build_species.PAGE_LASTMOD:
        return build_species.PAGE_LASTMOD[u]
    rel = u[len(SITE):] or "index.html"
    if rel.endswith("/"): rel += "index.html"
    elif not rel.endswith(".html"): rel += ".html"
    try: fp = build_species.content_fingerprint(open(rel, encoding="utf-8").read())
    except OSError: return TODAY
    key = "@" + u[len(SITE):]
    old = _PD_OLD.get(key)
    _PD_SITE[key] = [fp, old[1] if old and old[0] == fp else TODAY]
    return _PD_SITE[key][1]
# seo-p19: sitemap.xml is a sitemap index; each child lists one kind of page, all built from the catalog by this script (a species
# added to the app lands in sitemap-species.xml or sitemap-extinct.xml on the next build). Only canonical, indexable pages: the
# species/hub/region builders return exactly those (no redirect stubs, no noindex thin pages).
PAGE_URLS = [SITE, SITE + "install.html", SITE + "about-snakelist.html", SITE + "about.html", SITE + "privacy.html", SITE + "terms.html", SITE + "about-snakes/", SITE + "support/"]
def _kind(u):
    r = u[len(SITE):]
    if re.match(r"species/family/", r): return "families"
    if re.match(r"species/genus/", r): return "genera"  # D24-SEOPAGES: genera in their own sitemap
    if r.startswith("species/category/"): return "categories"  # D24-SEOPAGES
    if re.match(r"species/(country|region|city|prov)/", r): return "places"
    if r.startswith("species/") and "/" not in r[8:] and r not in ("species/", "species/photo-credits.html", "species/recently-described"):
        return "extinct" if u in build_species.PAGE_GONE else "species"
    return "pages"
SITEMAPS = {k: [] for k in ("pages", "species", "extinct", "families", "genera", "categories", "places")}
for u in dict.fromkeys(PAGE_URLS + SPECIES_URLS): SITEMAPS[_kind(u)].append(u)
_lm = {}
for _k, _L in SITEMAPS.items():
    assert len(_L) < 50000, "a sitemap holds at most 50,000 URLs - split %s" % _k
    _rows = [(u, lastmod(u)) for u in _L]
    _lm[_k] = max((d for _, d in _rows), default=TODAY)
    open("sitemap-%s.xml" % _k, "w").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        "".join("  <url><loc>%s</loc><lastmod>%s</lastmod></url>\n" % r for r in _rows) + "</urlset>\n")
open("sitemap.xml", "w").write('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    "".join("  <sitemap><loc>%ssitemap-%s.xml</loc><lastmod>%s</lastmod></sitemap>\n" % (SITE, k, _lm[k]) for k in SITEMAPS if SITEMAPS[k]) + "</sitemapindex>\n")
print("sitemaps: " + ", ".join("%s %d" % (k, len(v)) for k, v in SITEMAPS.items()))
_pd = {k: v for k, v in json.load(open(build_species.PageDates.FILE)).items() if not k.startswith("@")}; _pd.update(_PD_SITE)
with open(build_species.PageDates.FILE, "w", encoding="utf-8") as _fh: json.dump(_pd, _fh, separators=(",", ":"), sort_keys=True)
import json
# the icons' addresses carry their own content hash (?v=): a changed picture is a new address, so the browsers that
# refresh an installed app's icon (Chrome / Edge on Android, Windows, Mac, ChromeOS) see that it changed
def _icons(files):
    out = []
    for f, sz, pur in files:
        try: v = hashlib.sha1(open("app/" + f, "rb").read()).hexdigest()[:8]
        except OSError: v = ""
        out.append({"src": f + ("?v=" + v if v else ""), "sizes": sz, "type": "image/png", "purpose": pur})
    return out
ICONS = _icons([("icon-192-b.png", "192x192", "any"), ("icon-512-b.png", "512x512", "any"), ("icon-maskable-512-b.png", "512x512", "maskable")])
# December: the Christmas icons (tools/app-icons-xmas.js). The manifest file itself stays the normal one; inside the
# Christmas window (events/config.js xmas2026 start..end, tools/xmas_live.py) the offline helper (sw.js) answers the
# manifest's address with these icons instead, and from the end the normal ones again - nothing has to be deployed.
XMAS_ICONS = _icons([("icon-192-xmas.png", "192x192", "any"), ("icon-512-xmas.png", "512x512", "any"), ("icon-maskable-512-xmas.png", "512x512", "maskable")]) \
    if os.path.isfile("app/icon-512-xmas.png") else None
XMAS_WIN = _xl.window()
MANIFEST = json.dumps({
    "name": "SnakeList", "short_name": "SnakeList", "description": desc + " Made by Eduardo Brandao.",
    "id": "/",  # same as the old default (the start URL) so installed apps keep their identity
    # an app window of its own (no address bar); "minimal-ui" where a browser can't do standalone
    "start_url": "./../", "scope": "./../", "display": "standalone", "display_override": ["window-controls-overlay", "standalone", "minimal-ui"], "orientation": "any",
    # lets the website ask the browser "is the SnakeList app installed on this device?"
    "related_applications": [{"platform": "webapp", "url": "https://snakelist.com/app/snakelist.webmanifest"}],
    "background_color": "#1F5A3A", "theme_color": "#1F5A3A", "lang": "en", "dir": "ltr", "categories": ["education", "reference"],
    "icons": ICONS,
    # real screenshots for the install sheet (wide = desktop / landscape), in this order
    "screenshots": [{"src": "screenshots/" + f, "sizes": "2048x960", "type": "image/jpeg", "form_factor": "wide", "label": l} for f, l in (
        ("1-homepage.jpg", "SnakeList homepage: the snake life list with every snake species in the world"),
        ("2-snake-species.jpg", "Snake species cards with photos, range, venom and size"),
        ("3-world-map.jpg", "World map showing where each snake species lives, down to states and provinces"),
        ("4-snake-identifier.jpg", "Snake identifier: take a photo and the camera suggests which snake it is"))]}, indent=1)
# the older name too, for phones that saved the page before the rename
for f in ("app/snakelist.webmanifest", "app/manifest.webmanifest"):
    open(f, "w").write(MANIFEST)
# the offline helper (v4.81: made for poor wifi and no wifi). SnakeList itself opens straight from
# the copy saved on this device - no waiting for a slow connection - and the newest version is
# fetched quietly in the background; when it differs, the page is told and offers Refresh (it is
# never reloaded by itself). Other pages wait at most a few seconds for the network before their
# saved copy is used. Photos, map data, icons and the UI pictures are kept after their first load.
# The cache keeps its name, so the photos and map data saved by earlier versions stay.
import hashlib as _hl, re as _re
_pi = _re.search(r'<script type="application/json" id="photo-index">(.*?)</script>', open("snakelist-synced.html", encoding="utf-8").read(), _re.S)
PHOTO_STAMP = _hl.sha1((_pi.group(1) if _pi else "").encode("utf-8")).hexdigest()[:10]
open("sw.js", "w").write((r"""const CACHE = 'snakelist-v8';
const PHOTO_STAMP = '""" + PHOTO_STAMP + r"""';
// December: the installed app's Christmas icon (build-site.py XMAS_ICONS; [start, end] ms = events/config.js xmas2026).
// Inside the window the app manifest's address is answered with the Christmas icons, outside it with the normal ones,
// so Chrome / Edge refresh the installed app's icon when they next check the manifest - nothing is deployed for it.
const XMAS = __SW_XMAS__;""").replace("__SW_XMAS__", json.dumps({"win": list(XMAS_WIN), "icons": XMAS_ICONS}) if XMAS_WIN and XMAS_ICONS else "null") + r"""
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.match('./').then((hit) => hit || c.add('./')))); });
// photos that were changed in place (v4.79: white borders cropped) - their saved copies are thrown away once
const REFRESHED = ['/species-photos/p2.jpg', '/species-photos/p44.jpg', '/species-photos/p65.jpg', '/species-photos/t/2-13.webp', '/species-photos/t/44-10.webp', '/species-photos/t/65-18.webp', '/species-photos/p1.jpg', '/species-photos/p3.jpg', '/species-photos/t/1-1.webp', '/species-photos/t/1-11.webp', '/species-photos/t/1-17.webp', '/species-photos/t/2-22.webp', '/species-photos/t/3-4.webp', '/species-photos/t/3-17.webp', '/species-photos/p4.jpg', '/species-photos/p5.jpg', '/species-photos/p7.jpg', '/species-photos/t/4-14.webp', '/species-photos/t/5-6.webp', '/species-photos/t/5-12.webp', '/species-photos/t/5-22.webp', '/species-photos/t/7-15.webp', '/species-photos/t/7-21.webp', '/species-photos/p8.jpg', '/species-photos/p9.jpg', '/species-photos/p10.jpg', '/species-photos/p11.jpg', '/species-photos/t/8-12.webp', '/species-photos/t/8-21.webp', '/species-photos/t/8-22.webp', '/species-photos/t/9-2.webp', '/species-photos/t/10-5.webp', '/species-photos/t/11-9.webp', '/species-photos/t/11-19.webp', '/species-photos/p89.jpg', '/species-photos/t/89-20.webp', '/species-photos/p13.jpg', '/species-photos/p14.jpg', '/species-photos/p15.jpg', '/species-photos/t/13-0.webp', '/species-photos/t/14-0.webp', '/species-photos/t/14-11.webp', '/species-photos/t/15-9.webp', '/species-photos/t/15-23.webp', '/species-photos/t/13-9.webp', '/species-photos/t/14-18.webp', '/species-photos/p16.jpg', '/species-photos/p17.jpg', '/species-photos/p18.jpg', '/species-photos/p19.jpg', '/species-photos/t/16-0.webp', '/species-photos/t/17-11.webp', '/species-photos/t/18-23.webp', '/species-photos/t/19-17.webp', '/species-photos/t/17-3.webp']; // photo batches 1-6: replaced photos are fetched again
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  .then(() => caches.open(CACHE)).then((c) => c.keys().then((ks) => Promise.all(ks.filter((k) => REFRESHED.some((p) => new URL(k.url).pathname.endsWith(p))).map((k) => c.delete(k)))))
  // the photo set changed (a photo replaced in place keeps its file name): every saved photo is thrown away once,
  // so a card never shows an old saved picture while the photo viewer shows the new one (Pampas Lancehead, v6.49)
  .then(() => caches.open(CACHE)).then((c) => c.match('/__photo-stamp').then((r) => r ? r.text() : '').then((v) => v === PHOTO_STAMP ? 0
    : c.keys().then((ks) => Promise.all(ks.filter((k) => /\/species-photos\//.test(new URL(k.url).pathname)).map((k) => c.delete(k))))
      .then(() => c.put('/__photo-stamp', new Response(PHOTO_STAMP)))))
  .then(() => self.clients.claim())); });
// the network, but never longer than ms: then null (the saved copy is used and the download still finishes into the cache)
const within = (p, ms) => new Promise((res) => { const t = setTimeout(() => res(null), ms); p.then((r) => { clearTimeout(t); res(r); }, () => { clearTimeout(t); res(null); }); });
const keep = (key) => (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); } return r; };
// batch110 (mobile): no connection and nothing saved for this page (not even SnakeList itself): a plain page that says so,
// instead of the browser's error (what is kept for offline: SnakeList and your list once it has opened, photos you have seen)
const offline = () => new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#1F5A3A"><title>SnakeList - offline</title>' +
  '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#1F5A3A;color:#f4f8ee;font:16px/1.5 system-ui,sans-serif;padding:24px calc(24px + env(safe-area-inset-right)) 24px calc(24px + env(safe-area-inset-left));box-sizing:border-box}main{max-width:30em}h1{font-size:22px;margin:0 0 10px}button{margin-top:16px;font:600 15px system-ui,sans-serif;color:#1F5A3A;background:#fff;border:0;border-radius:10px;padding:10px 18px}</style></head>' +
  '<body><main><h1>You are offline</h1><p>This page has not been saved on this device yet, so it needs a connection.</p><p>Once SnakeList has opened with a connection it works offline: your list and the checklist, and the photos you have already looked at. Photos and maps you have not opened yet need a connection.</p><button type="button" onclick="location.reload()">Try again</button></main></body></html>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
// the same page? (validators when the server sends them, otherwise the text itself)
const samePage = (a, b) => {
  const ea = a.headers.get('etag'), eb = b.headers.get('etag');
  if (ea && eb) return Promise.resolve(ea === eb);
  const la = a.headers.get('last-modified'), lb = b.headers.get('last-modified');
  if (la && lb) return Promise.resolve(la === lb);
  return Promise.all([a.clone().text(), b.clone().text()]).then(([x, y]) => x === y);
};
// the same page by its validators alone (no reading of the text): unknown counts as changed
const sameTag = (a, b) => {
  const ea = a.headers.get('etag'), eb = b.headers.get('etag');
  if (ea && eb) return ea === eb;
  const la = a.headers.get('last-modified'), lb = b.headers.get('last-modified');
  return !!(la && lb && la === lb);
};
// v6.13: the photo limit is checked once things are quiet, not after every single photo (listing the whole saved
// collection for each of the dozens of photos on a screen kept the offline helper - which answers every request the page
// makes - busy on iPads, so the page's own requests waited)
let trimT = 0;
const trimSoon = () => { clearTimeout(trimT); trimT = setTimeout(() => { caches.open(CACHE).then((c) => c.keys().then((ks) => { const ph = ks.filter((k) => /\/species-photos\//.test(k.url)); return Promise.all(ph.slice(0, Math.max(0, ph.length - 600)).map((k) => c.delete(k))); })).catch(() => {}); }, 5000); };
// tell the newly opened page (once it exists) that a newer SnakeList is saved and ready
const tell = (id, tries) => self.clients.get(id || '').then((cl) => {
  if (cl) return cl.postMessage({ type: 'sl-update' });
  if (tries > 0) return new Promise((r) => setTimeout(r, 1000)).then(() => tell(id, tries - 1));
  return self.clients.matchAll({ type: 'window' }).then((cs) => cs.forEach((c) => c.postMessage({ type: 'sl-update' })));
});
// v6.28: the page says "Refresh was pressed" just before it reloads
let freshAt = 0;
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'sl-fresh') freshAt = Date.now(); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  // Google Fonts: the same files for ever, so a saved copy is used as it is (no waiting for them offline)
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // each page keeps its own last copy (the app itself under './'), so being offline on a species
    // page or the install page can never put that page in place of the app
    const home = url.pathname === '/' || url.pathname === '/index.html';
    const key = home ? './' : url.origin + url.pathname;
    const net = fetch(req, { cache: 'no-cache' });
    if (home) {
      e.respondWith(caches.match(key).then((hit) => {
        if (!hit) return net.then(keep(key)).catch(() => caches.match('./').then((h) => h || offline()));
        // v5.05: online, the newest SnakeList always opens (an unchanged page costs only a quick check);
        // only when the network is slow or missing does the saved copy open, and the newer one is saved for next time
        // v6.28: right after Refresh on the "new version" bar the newest page is waited for (the saved copy only if it fails)
        if (Date.now() - freshAt < 30000) { freshAt = 0; return net.then((r) => { if (r && r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); return r; } return hit; }, () => hit); }
        return within(net, 4000).then((r) => {
          // (v6.13: the saved copy is only written again when the page really changed - writing the whole 7 MB page on every
          // open kept an iPad busy each time SnakeList started)
          if (r && r.ok) { if (!sameTag(hit, r)) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); } return r; }
          e.waitUntil(net.then((r2) => {
            if (!r2 || !r2.ok) return;
            return samePage(hit, r2).then((same) => { if (same) return; return caches.open(CACHE).then((c) => c.put(key, r2.clone())).then(() => tell(e.resultingClientId, 15)); });
          }).catch(() => {}));
          return hit;
        });
      }));
      return;
    }
    e.respondWith(caches.match(key).then((hit) => {
      const fresh = net.then(keep(key));
      if (!hit) return fresh.catch(() => caches.match('./').then((h) => h || offline()));
      e.waitUntil(fresh.catch(() => {}));
      return within(fresh, 3500).then((r) => (r && r.ok ? r : hit));
    }));
    return;
  }
  if (/\/app\/(snakelist|manifest)\.webmanifest$/.test(url.pathname)) {
    // the app manifest: always the newest from the network (the saved copy offline), with the season's icons
    const season = (r) => {
      const now = Date.now();
      if (!r || !r.ok || !XMAS || !(now >= XMAS.win[0] && now < XMAS.win[1])) return r;
      return r.clone().json().then((m) => { m.icons = XMAS.icons; return new Response(JSON.stringify(m), { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' } }); }, () => r);
    };
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(keep(req)).catch(() => caches.match(req)).then(season).then((r) => r || Response.error()));
    return;
  }
  if (/\/(app|brand)\//.test(url.pathname)) {
    // icons and the app manifest: the saved copy at once, refreshed in the background
    e.respondWith(caches.match(req).then((hit) => { const fresh = fetch(req, { cache: 'no-cache' }).then(keep(req)); if (!hit) return fresh; e.waitUntil(fresh.catch(() => {})); return hit; }));
    return;
  }
  if (/\/data\/ui\//.test(url.pathname)) {
    // the app's own pictures, named after their contents: a saved one never changes
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(keep(req))));
    return;
  }
  if (/^\/species\/(3d\/|[^/]+\.(js|css|json)$)/.test(url.pathname)) {
    // the 3D viewer and the species pages' scripts: the network, but a saved copy after 4 s or offline
    e.respondWith(caches.match(req).then((hit) => {
      const fresh = fetch(req).then(keep(req));
      if (!hit) return fresh;
      e.waitUntil(fresh.catch(() => {}));
      return within(fresh, 4000).then((r) => (r && r.ok ? r : hit));
    }));
    return;
  }
  if (/\/(species-photos|data|vendor)\//.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => {
      // photos never change and versioned data files (?v=...) are new files when they change:
      // a saved copy is used as it is, with no download at all (works offline, saves data)
      if (hit && (/\/species-photos\//.test(url.pathname) || url.search)) return hit;
      const net = fetch(req).then((r) => {
        if (r.ok) {
          c.put(req, r.clone());
          // the offline copy keeps at most ~600 snake photos (about 20 MB): the oldest go first
          if (/\/species-photos\//.test(url.pathname)) trimSoon();
          // a new version of a data file: drop the older copies of the same file
          if (url.search) c.keys().then((ks) => ks.forEach((k) => { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); }));
        }
        return r;
      }).catch(() => hit);
      if (!hit) return net;
      // anything else saved: the network for at most 4 s, then the saved copy
      e.waitUntil(net.catch(() => {}));
      return within(net, 4000).then((r) => (r && r.ok ? r : hit));
    })));
  }
});
""")
print("built index.html")

# Google AdSense on every other public page too (species, country, about, install, privacy, terms...)
import subprocess, sys
subprocess.run([sys.executable, "tools/add_adsense.py"], check=True)

# D23-TESTS (catalog-p23, 23 Dec 2026): last, every list and total the build wrote is compared with the catalogue (the checklist
# cards) - the All species page, species/family/genus/country pages, sitemaps, search names, synonyms, merged ids, Camera ID
# classes, 3D profiles, About stats, llms.txt. If an accepted species would go missing anywhere, the build FAILS here
# (report: docs/quality/catalog-p23-diff.md). Set SL_CATALOG_CHECK=0 only to debug a half-finished change - never to publish.
if os.environ.get("SL_CATALOG_CHECK", "1") != "0":
    _cc = subprocess.run([sys.executable, "tools/catalog_consistency.py"])
    if _cc.returncode:
        print("\n" + "!" * 78 + "\nBUILD FAILED: the catalogue check found species missing or inconsistent (see the CATALOG FAIL lines above\n"
              "and docs/quality/catalog-p23-diff.md). Fix them before publishing.\n" + "!" * 78)
        sys.exit(1)

# D23B-404 (lang-p23): species/slug-index.json for 404.html - a mistyped, old or translated species address goes to its page
subprocess.run([sys.executable, "tools/build_slug_index.py"], check=True)
