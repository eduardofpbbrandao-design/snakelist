#!/usr/bin/env python3
"""The private preview page for the three v6 style previews: copies the MP4s, posters and comparison images into PAGE and
writes PAGE/index.html (no external files except the site's own Google Fonts).   python3 tools/video/page6.py OUT PAGE"""
import html, json, os, shutil, sys

out, page = sys.argv[1], sys.argv[2]
os.makedirs(page, exist_ok=True)
PREV = [
    ('A', 'Cinematic wildlife', 'Photography first. The opening photo screen, then three of the opening\'s own snake photographs with their credits and two lines of SnakeList\'s own words in its type (Fraunces headings, Inter capital labels as on the site), ending on the opening logo as the site draws it.'),
    ('B', 'Product showcase', 'The real app, recorded in the browser in the light theme people see by default: search for a snake, Mark Seen (its tick), then that snake\'s species page. Framed close so the words can be read, with the site\'s own crossfades.'),
    ('C', 'Balanced brand film', 'One photograph, then the same snake\'s species page, then the checklist in the dark theme: wildlife and interface in one piece, each joined by the site\'s own crossfade.'),
]
cmp_imgs = [f for f in sorted(os.listdir(out)) if f.startswith('compare-') and f.endswith('.jpg')]
for k, _, _ in PREV:
    for f in ('snakelist-preview-v6-%s.mp4' % k, 'snakelist-preview-v6-%s-poster.jpg' % k):
        shutil.copy2(os.path.join(out, f), os.path.join(page, f))
for f in cmp_imgs + ['logo-check.jpg']:
    if os.path.exists(os.path.join(out, f)): shutil.copy2(os.path.join(out, f), os.path.join(page, f))
info = json.load(open(os.path.join(out, 'measure.json'))) if os.path.exists(os.path.join(out, 'measure.json')) else {}
cards = ''.join('''
  <article class="pv">
    <video controls preload="metadata" playsinline poster="snakelist-preview-v6-{k}-poster.jpg"><source src="snakelist-preview-v6-{k}.mp4" type="video/mp4"></video>
    <div class="pv-t"><span class="lbl">Preview {k}</span><h2>{t}</h2></div>
    <p>{d}</p>
    <p class="meta">{m}</p>
  </article>'''.format(k=k, t=html.escape(t), d=html.escape(d), m=html.escape(info.get(k, ''))) for k, t, d in PREV)
caps = {'compare-A.jpg': 'Preview A next to the website', 'compare-B.jpg': 'Preview B next to the website', 'compare-C.jpg': 'Preview C next to the website',
        'compare-v5.jpg': 'The rejected v5 film next to the website (why it did not feel like SnakeList)'}
figs = ''.join('<figure><a href="{f}"><img src="{f}" alt="{c}" loading="lazy"></a><figcaption>{c}</figcaption></figure>'.format(f=f, c=html.escape(caps.get(f, f))) for f in cmp_imgs)
if os.path.exists(os.path.join(page, 'logo-check.jpg')):
    figs = '<figure><a href="logo-check.jpg"><img src="logo-check.jpg" alt="Logo check" loading="lazy"></a><figcaption>The wordmark used in the video (the site\'s own markup, rendered at 4x) against the site\'s own rendering, with a difference map</figcaption></figure>' + figs
doc = '''<title>SnakeList video styles</title>
<meta name="claude:search" content="A private preview page with three short SnakeList video style previews (cinematic wildlife, product showcase, balanced brand film) to compare before a full film is made. Each plays in the page, with notes, and side-by-side colour comparisons against the real SnakeList website.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<style>
/* VOICE everyday: a private review page in SnakeList's own dark look
   IDEA the SnakeList dark theme itself (its forest greens, its cards) holding three films side by side
   PICTURE the three previews, large, playable, first screen
   COLOUR SnakeList dark: page #154a2f-#2b7752, cards #2a7552, text #eef6ee, accent #9be07c; light: #eef1e2, #f6faf1, #24321f, #3f7d43
   TYPE Fraunces 600 headings + Inter (the site's own)
   LAYOUT three columns on a laptop, one under another on a phone; comparisons below, full width */
:root{color-scheme:light dark;--bg:light-dark(#eef1e2,#1c5839);--bg2:light-dark(#dcead0,#154a2f);--card:light-dark(#f6faf1,#226543);--line:light-dark(#c8d6bc,#3f9168);--ink:light-dark(#24321f,#eef6ee);--muted:light-dark(#55614f,#a8c9b4);--acc:light-dark(#3f7d43,#9be07c)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:linear-gradient(180deg,var(--bg),var(--bg2));background-color:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip;min-height:100vh}
.band{padding-block:clamp(24px,4vw,48px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px));max-width:1500px;margin:0 auto}
h1{font:600 clamp(30px,4vw,44px)/1.08 Fraunces,Georgia,serif;margin:0 0 8px;letter-spacing:-.01em}
.lede{color:var(--muted);max-width:70ch;margin:0}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:24px}
@media(max-width:980px){.grid{grid-template-columns:minmax(0,1fr)}}
.pv{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px}
.pv video{width:100%;aspect-ratio:16/9;border-radius:8px;background:#06140b;display:block}
.pv-t{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.lbl{font:600 13px/1 Inter,sans-serif;color:var(--acc);border:1px solid var(--line);border-radius:999px;padding:5px 10px}
h2{font:600 21px/1.2 Fraunces,Georgia,serif;margin:0}
.pv p{margin:0;font-size:15px}
.pv .meta{color:var(--muted);font-size:13.5px}
h3{font:600 24px/1.2 Fraunces,Georgia,serif;margin:0 0 6px}
figure{margin:18px 0 0}
figure img{width:100%;height:auto;border-radius:10px;border:1px solid var(--line);display:block}
figcaption{color:var(--muted);font-size:14px;margin-top:6px}
.note{color:var(--muted);font-size:14px}
</style>
<div class="band">
  <h1>SnakeList video: three style previews</h1>
  <p class="lede">Three short previews (about 11 seconds each) made only from the real SnakeList website: its opening photo, its own logo and logo animation, its fonts and colours, and the real app. Pick the direction before a full film is made. Music: &ldquo;Rites of Passage&rdquo; by Scott Buckley, released under CC-BY 4.0, www.scottbuckley.com.au.</p>
  <div class="grid">''' + cards + '''
  </div>
</div>
<div class="band">
  <h3>Checked against the real website</h3>
  <p class="note">Each row: a frame of the preview as the browser decodes it (left) next to a browser screenshot of the same thing on SnakeList (right), with colour samples and their difference (CIEDE2000; under 1 is invisible, under 3 hard to see side by side).</p>
  ''' + figs + '''
  <p class="note">Private preview, not published. I cannot hear: the music was chosen and levelled by measurement (-14 LUFS), not by listening.</p>
</div>
'''
open(os.path.join(page, 'index.html'), 'w').write(doc)
print('wrote', os.path.join(page, 'index.html'), 'files:', sorted(os.listdir(page)))
