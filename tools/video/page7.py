#!/usr/bin/env python3
"""The private preview page for the v7 combined preview: copies the MP4, poster, contact sheet and comparison sheets from OUT into
PAGE and writes PAGE/index.html (no scripts; only the site's own Google Fonts).   python3 tools/video/page7.py OUT PAGE"""
import html, json, os, shutil, sys

out, page = sys.argv[1], sys.argv[2]
os.makedirs(page, exist_ok=True)
FILES = ['snakelist-preview-v7.mp4', 'snakelist-preview-v7-poster.jpg', 'sheet-v7.jpg', 'b-vs-v7.jpg', 'colour-v7.jpg']
for f in FILES:
    if os.path.exists(os.path.join(out, f)): shutil.copy2(os.path.join(out, f), os.path.join(page, f))
m = json.load(open(os.path.join(out, 'measure.json')))
L = m['loudness']
size = os.path.getsize(os.path.join(out, FILES[0])) / 1e6
import subprocess
DUR = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(out, FILES[0])], capture_output=True, text=True).stdout)
CHANGES = [
    ('Opening', 'Two of the site\'s own credited photographs (Common Bamboo Viper, Eyelash Viper) as a documentary opening: a fade up from the dark, slow sub-pixel push-ins, one dissolve on the music\'s bar line, and the species name and photo credit as a lower third in the site\'s fonts.'),
    ('Into the product', 'One deliberate move instead of blended screens: the Eyelash Viper photo shrinks into the same photo on its species page, and the page appears around it, timed to the moment the music lifts.'),
    ('Product', 'Three real screens recorded fresh from the current build (v7.05): the species page, its range map (Show states & provinces clicked), and the checklist (Mark Seen clicked; the count goes from 12 to 13). One action per shot, framed so the words are whole and large, hard cuts on the bar lines, never two screens blended.'),
    ('Ending', 'The site\'s own logo animation, rendered from its own markup at 2x and shown at %.0f %% of the frame width (Preview B: 38 %%, measured the same way), with the tagline and address larger, starting on the music\'s final chord, then &ldquo;Explore &bull; Identify &bull; Discover&rdquo; and snakelist.com.' % m['logo_width_pct']),
    ('Sound', 'The edit follows the music: every cut and click sits on a measured beat. Mixed to %.1f LUFS, true peak %.1f dBTP.' % (L['I'], L['Peak'])),
]
lis = ''.join('<li><b>%s.</b> %s</li>' % (html.escape(a), b) for a, b in CHANGES)
doc = '''<title>SnakeList video preview</title>
<meta name="claude:search" content="A private page with one new 17-second SnakeList video preview to approve: a wildlife documentary opening that turns into a showcase of the real SnakeList species page, range map and checklist, ending on the large SnakeList logo. With notes, what changed since Preview B, a contact sheet and comparison sheets.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* VOICE everyday: a private review page in SnakeList's own look
   IDEA the film first, large, then what changed and the evidence
   COLOUR SnakeList dark: page #1c5839-#154a2f, cards #226543, text #eef6ee, accent #9be07c; light: #eef1e2, #f6faf1, #24321f, #3f7d43
   TYPE Fraunces 600 headings + Inter (the site's own) */
:root{color-scheme:light dark;--bg:light-dark(#eef1e2,#1c5839);--bg2:light-dark(#dcead0,#154a2f);--card:light-dark(#f6faf1,#226543);--line:light-dark(#c8d6bc,#3f9168);--ink:light-dark(#24321f,#eef6ee);--muted:light-dark(#55614f,#a8c9b4);--acc:light-dark(#3f7d43,#9be07c)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:linear-gradient(180deg,var(--bg),var(--bg2));background-color:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip;min-height:100vh}
.band{padding-block:clamp(20px,4vw,44px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px));max-width:1240px;margin:0 auto}
h1{font:600 clamp(28px,4vw,42px)/1.1 Fraunces,Georgia,serif;margin:0 0 8px;letter-spacing:-.01em}
h2{font:600 24px/1.2 Fraunces,Georgia,serif;margin:0 0 10px}
.lede{color:var(--muted);max-width:70ch;margin:0 0 18px}
.film{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}
.film video{width:100%;aspect-ratio:16/9;border-radius:8px;background:#06140b;display:block}
.meta{color:var(--muted);font-size:14px;margin:10px 2px 0}
ul{padding-left:20px;margin:0}li{margin:0 0 10px;max-width:80ch}
figure{margin:18px 0 0}figure img{width:100%;height:auto;border-radius:10px;border:1px solid var(--line);display:block}
figcaption{color:var(--muted);font-size:14px;margin-top:6px}
.note{color:var(--muted);font-size:14px;max-width:80ch}
</style>
<div class="band">
  <h1>SnakeList video: the combined preview</h1>
  <p class="lede">Preview B&rsquo;s real SnakeList footage with Preview A&rsquo;s wildlife opening, rebuilt: a documentary opening that turns into the real app, and a much larger logo at the end. @DUR@ seconds. This is only the preview to approve, not the full film.</p>
  <div class="film">
    <video controls preload="metadata" playsinline poster="snakelist-preview-v7-poster.jpg"><source src="snakelist-preview-v7.mp4" type="video/mp4"></video>
    <p class="meta">1920&times;1080, 30 fps, H.264 + AAC, @SIZE@ MB. Music: &ldquo;Rites of Passage&rdquo; by Scott Buckley &ndash; released under CC-BY 4.0. www.scottbuckley.com.au. Photos: Common Bamboo Viper by Tejas M (iNaturalist, CC BY 4.0); Eyelash Viper by Daniel Mesa (iNaturalist, CC BY 4.0).</p>
  </div>
</div>
<div class="band">
  <h2>What changed since Preview B</h2>
  <ul>@LIS@</ul>
</div>
<div class="band">
  <h2>Frame by frame</h2>
  <figure><a href="b-vs-v7.jpg"><img src="b-vs-v7.jpg" alt="Previous Preview B next to the new preview at the same moments" loading="lazy"></a><figcaption>Previous Preview B (left) and the new preview (right) at the same moments of the story.</figcaption></figure>
  <figure><a href="sheet-v7.jpg"><img src="sheet-v7.jpg" alt="Contact sheet of the new preview, one frame every half second" loading="lazy"></a><figcaption>The new preview, one frame every half second.</figcaption></figure>
  <figure><a href="colour-v7.jpg"><img src="colour-v7.jpg" alt="Colour check of video frames against the website" loading="lazy"></a><figcaption>Colour check: frames of the video (as the browser decodes them) next to the website screens they were filmed from, with colour differences (CIEDE2000; under 1 cannot be seen).</figcaption></figure>
  <p class="note">Private preview, not published. The music was edited and levelled by measurement (beat detection, loudness meter), not by listening.</p>
</div>
'''.replace('@DUR@', '%.0f' % DUR).replace('@SIZE@', '%.1f' % size).replace('@LIS@', lis)
open(os.path.join(page, 'index.html'), 'w').write(doc)
print('wrote', os.path.join(page, 'index.html'), sorted(os.listdir(page)))
