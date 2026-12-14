#!/usr/bin/env python3
"""The private preview page for the v8 full film draft: copies the MP4, poster, contact sheet and evidence sheets from OUT into
PAGE and writes PAGE/index.html. Everything local, no scripts, no web fonts (system fonts with the site's font names first).
    python3 tools/video/page8.py OUT PAGE"""
import html, json, os, shutil, sys

out, page = sys.argv[1], sys.argv[2]
os.makedirs(page, exist_ok=True)
FILM = 'snakelist-film-v8.mp4'
FILES = [FILM, 'snakelist-film-v8-poster.jpg', 'sheet-v8.jpg', 'v7-vs-v8.jpg', 'colour-v8.jpg']
for f in FILES:
    if os.path.exists(os.path.join(out, f)): shutil.copy2(os.path.join(out, f), os.path.join(page, f))
m = json.load(open(os.path.join(out, 'measure-v8.json')))
L, C = m['loudness'], m['container']
mus = m['music']
e = lambda s: html.escape(s, quote=False)

CHANGES = [
    ('Length and story', 'The full draft: %.0f seconds. Four wildlife photographs, then the real SnakeList website (species page, Danger to humans, range map, filters, Mark Seen, Snake ID Challenge, Sightings, Install), then the logo on the music\'s final chord.' % C['duration_s']),
    ('Music', 'No joins any more. The 17 s preview joined two parts of the track; the full film uses the last %d bars of &ldquo;Rites of Passage&rdquo; exactly as the composer wrote them, from the start of a musical phrase to the final chord. Only a fade-in at the start and a fade at the very end. %.1f LUFS, true peak %.1f dBTP.' % (24, L['I'], L['Peak'])),
    ('Colours', 'Same verified pipeline as the preview: browser captures, no colour grade, BT.709. Largest measured colour difference between the video and the pixels it was made from: %.2f (CIEDE2000; under 2 is what was asked, under 1 cannot be seen).' % m.get('colour_max_dE00', float('nan'))),
    ('Website footage', 'The checklist is no longer the whole wide window: the filter shot is filmed in a narrower 1024 px window and the Mark Seen shot is framed on the result cards, so the text is about 1.3&ndash;1.6 times larger than in the preview. Banners, back-to-top, cookie bar and toasts are hidden; every shot holds at least 2 seconds after its click.'),
    ('Wildlife opening', 'Four of the site\'s own credited photos (Common Bamboo Viper, Emerald Tree Boa, Asian Vine Snake, Eyelash Viper), each drawn from the photographer\'s original file, with slow, smooth push-ins and one dissolve per bar line.'),
    ('Logo', 'The site\'s own logo animation, rendered from its markup, %.0f %% of the frame width, starting on the final chord. The end card now has the music and photo credits under the address, and it keeps moving slowly (no frozen frame).' % m['logo_width_pct']),
]
FLAWS = [
    'Nobody on this side can listen. The music has no edits (that was the reason for using one continuous stretch), and loudness, peaks and the beat grid are measured, but whether it sounds right needs a human ear.',
    '3D is not in the film: in the capture browser the 3D model did not finish loading in 45 seconds, and the models are being reworked.',
    'Species pages are filmed with Fraunces loaded (the fix for the live site is in progress); if that fix does not ship, the real page currently shows a different heading font.',
    'The Danger to humans text for the Eyelash Viper names WHO countries (Mexico, Belize, Costa Rica, ...) while the same page says it is found in Colombia and Ecuador. That is the site\'s data, shown as it is; worth checking before the film is used.',
    'The Sightings shot uses made-up demo entries (four species, country names only). The &ldquo;0+ Snakes&rdquo; number is real UI for entries without a count.',
    'The Mark Seen shot shows only the two search results (the page background is extended a little to the left so they sit centred); the &ldquo;Snakes seen&rdquo; counter is not in that frame.',
    'Labels are used only where they cover nothing (range map); the other screens explain themselves with their own headings.',
    'A small layout move is visible in the filter shot when the Venom & poison panel opens (the chip row reflows, as on the site).',
    'The Sightings tilt is the fastest camera move in the film (up to about 7.6 px per frame at its middle, eased in and out). It is smooth, not jittery, but it may feel quick next to the slow push-ins.',
    'On the Install page the left edge of the text sits close to the frame edge (about 19 px at 1080p).',
    'The quiz always shows the same question in this film (Triangle Keelback, photo by Paul Prior, CC BY 4.0) because the shuffle was fixed so the right answer could be clicked on a beat.',
    'There are short holds of 1&ndash;1.4 s with no visible change (start and end of Sightings, start of Install); none reaches 2 s.',
]
lis = ''.join('<li><b>%s.</b> %s</li>' % (e(a), b) for a, b in CHANGES)
fl = ''.join('<li>%s</li>' % b for b in FLAWS)
doc = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SnakeList film draft</title>
<style>
:root{color-scheme:light dark;--bg:#eef1e2;--bg2:#dcead0;--card:#f6faf1;--line:#c8d6bc;--ink:#24321f;--muted:#55614f;--acc:#3f7d43}
@media (prefers-color-scheme:dark){:root{--bg:#1c5839;--bg2:#154a2f;--card:#226543;--line:#3f9168;--ink:#eef6ee;--muted:#a8c9b4;--acc:#9be07c}}
*{box-sizing:border-box}
body{margin:0;background:linear-gradient(180deg,var(--bg),var(--bg2));background-color:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;min-height:100vh}
.band{padding:clamp(18px,4vw,40px) max(5vw,16px);max-width:1240px;margin:0 auto}
h1{font:600 clamp(28px,4vw,42px)/1.1 Fraunces,Georgia,serif;margin:0 0 8px}
h2{font:600 24px/1.2 Fraunces,Georgia,serif;margin:0 0 10px}
.lede{color:var(--muted);max-width:72ch;margin:0 0 18px}
.film{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}
.film video{width:100%;aspect-ratio:16/9;border-radius:8px;background:#06140b;display:block}
.meta{color:var(--muted);font-size:14px;margin:10px 2px 0}
ul{padding-left:20px;margin:0}li{margin:0 0 10px;max-width:84ch}
figure{margin:18px 0 0}figure img{width:100%;height:auto;border-radius:10px;border:1px solid var(--line);display:block}
figcaption{color:var(--muted);font-size:14px;margin-top:6px}
table{border-collapse:collapse;font-size:14px}td,th{border-bottom:1px solid var(--line);padding:6px 10px;text-align:left;vertical-align:top}
</style></head><body>
<div class="band">
  <h1>SnakeList film: full draft</h1>
  <p class="lede">Private draft for Eduardo, not published. Beautiful wildlife photography, then the real SnakeList website, then the logo, as approved in the 17-second preview, now at full length (@DUR@ s).</p>
  <div class="film">
    <video controls preload="metadata" playsinline poster="snakelist-film-v8-poster.jpg"><source src="@FILM@" type="video/mp4"></video>
    <p class="meta">1920&times;1080, 30 fps, H.264 High + AAC, @SIZE@ MB. Music: &ldquo;Rites of Passage&rdquo; by Scott Buckley &ndash; released under CC-BY 4.0. www.scottbuckley.com.au. Photos: Common Bamboo Viper by Tejas M (iNaturalist, CC BY 4.0); Emerald Tree Boa by eloise kerroux (iNaturalist, CC BY 4.0); Asian Vine Snake by Eric Lopes (iNaturalist, CC BY-SA 4.0); Eyelash Viper by Daniel Mesa (iNaturalist, CC BY 4.0). Quiz photo in the footage: Paul Prior (iNaturalist, CC BY 4.0), credited on screen.</p>
  </div>
</div>
<div class="band"><h2>What changed since the 17-second preview</h2><ul>@LIS@</ul></div>
<div class="band"><h2>Honest list of what is still not right</h2><ul>@FL@</ul></div>
<div class="band"><h2>Measurements</h2>
<table><tr><th>Loudness</th><td>@I@ LUFS integrated, true peak @TP@ dBTP, LRA @LRA@ LU (target -14 / &le; -1)</td></tr>
<tr><th>Music edits</th><td>@JOINS@ joins; bars @SB@&ndash;120 played straight through; beat grid error in that stretch: bar lines max @GE@ ms</td></tr>
<tr><th>Cuts and clicks</th><td>every cut on a bar line and every click on a beat; largest offset @OFF@ ms</td></tr>
<tr><th>Camera</th><td>largest frame-to-frame change of camera motion: @JIT@ px (at 1080p)</td></tr>
<tr><th>Black frames</th><td>@BLACK@</td></tr>
<tr><th>Logo</th><td>@LOGO@ % of the frame width</td></tr>
<tr><th>Colour</th><td>largest difference video vs source pixels: @DE@ (CIEDE2000)</td></tr></table></div>
<div class="band"><h2>Frame by frame</h2>
  <figure><a href="sheet-v8.jpg"><img src="sheet-v8.jpg" alt="Contact sheet, one frame every second" loading="lazy"></a><figcaption>The film, one frame every second.</figcaption></figure>
  <figure><a href="v7-vs-v8.jpg"><img src="v7-vs-v8.jpg" alt="The 17-second preview next to the full draft" loading="lazy"></a><figcaption>The 17-second preview (left) and the full draft (right).</figcaption></figure>
  <figure><a href="colour-v8.jpg"><img src="colour-v8.jpg" alt="Colour check" loading="lazy"></a><figcaption>Colour check: the pixels the video was made from (left) and the video as the browser decodes it (right).</figcaption></figure>
</div></body></html>
'''
rep = {'@DUR@': '%.0f' % C['duration_s'], '@FILM@': FILM, '@SIZE@': '%.1f' % C['size_mb'], '@LIS@': lis, '@FL@': fl, '@I@': '%.1f' % L['I'], '@TP@': '%.1f' % L['Peak'],
       '@LRA@': '%.1f' % L['LRA'], '@JOINS@': str(mus.get('joins', 0)), '@SB@': str(mus.get('start_bar')), '@GE@': '%.0f' % mus['grid_error_ms']['bar_max_abs'],
       '@OFF@': str(m['edits_max_abs_off_ms']), '@JIT@': '%.2f' % m['max_camera_jitter_px'], '@BLACK@': 'none (the film starts by fading up from the dark ground)' if not m['black_frames'] else e(str(m['black_frames'])),
       '@LOGO@': '%.1f' % m['logo_width_pct'], '@DE@': '%.2f' % m.get('colour_max_dE00', float('nan'))}
for k, v in rep.items(): doc = doc.replace(k, v)
open(os.path.join(page, 'index.html'), 'w').write(doc)
print('wrote', os.path.join(page, 'index.html'), sorted(os.listdir(page)))
