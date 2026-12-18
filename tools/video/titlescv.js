// SnakeList class presentation film (6KH) - the designed scenes, drawn by Chromium with SnakeList's own fonts (Fraunces,
// Inter, EB Garamond via the site's Google Fonts request), colours (docs/quality/video-v705.md section 2) and photos
// (species-photos/hero/, credited on screen). Every CSS animation is paused and set to the frame's time, so each frame
// is exact. The logo is NOT drawn here: edit-cv.py places the site's own logo capture (filmcv.js `logo`) on top.
//   PORT=9302 node tools/video/titlescv.js OUTDIR [opening|logo|journey|finale ...]   (env MARK=emoji to try the emoji)
// Facts in `journey` come from the repo (see docs/quality/classvideo-p17.md): passed in as JSON by env FACTS.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2];
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 9302) + '/';
const FR = process.env.FRAMES || '/tmp/claude-0/s/567477170536/scratchpad/classvideo/w/frames';
const FACTS = JSON.parse(process.env.FACTS || '{}');
const FONTS = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400;1,9..144,500&family=Inter:wght@400;500;600;700&display=swap';
const ICON = fs.readFileSync(path.join(__dirname, '../../brand/snakelist-icon.svg'), 'utf8').replace(/<rect[^>]*\/>/, '').replace(/<radialGradient[\s\S]*?<\/radialGradient>/, '');
const FPS = 30;

const CSS = `
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #06140b; }
  .st { position: absolute; inset: 0; overflow: hidden; }
  /* the opening's ground (.intro::after) and its soft green light (.intro::before), as the site paints them */
  .ground { position: absolute; inset: 0; background: radial-gradient(85% 70% at 50% 46%, #1d5234 0%, #12371f 42%, #0a2013 75%, #06140b 100%); }
  .ground::before { content: ""; position: absolute; inset: -10%; background: radial-gradient(38% 34% at 50% 47%, rgba(150,220,120,0.20) 0%, rgba(110,190,95,0.08) 45%, rgba(110,190,95,0) 72%); }
  .ph { position: absolute; inset: 0; background-size: cover; background-position: center; will-change: transform, opacity; }
  .shade { position: absolute; inset: 0; pointer-events: none; }
  .t { position: absolute; color: #eef6ee; }
  .eb { font: 600 26px/1 'Inter', sans-serif; letter-spacing: 0.22em; text-transform: uppercase; color: #9be07c; }
  .cred { position: absolute; left: 72px; bottom: 58px; font: 500 22px/1.35 'Inter', sans-serif; color: #e9f6e2; opacity: 0.9;
    text-shadow: 0 1px 2px rgba(0,0,0,.9), 0 0 12px rgba(3,14,7,.8); }
  .cred b { font: 600 25px/1.3 'Fraunces', Georgia, serif; color: #eef6ee; letter-spacing: 0; }
  .cred i { font-family: 'Fraunces', Georgia, serif; font-style: italic; color: #cfe3d5; }
  .rule { height: 4px; border-radius: 2px; background: linear-gradient(90deg, #5fbf56, #3c862d); transform-origin: left center; }
  .mark svg { width: 100%; height: 100%; display: block; }
  .words { font: 600 44px/1.3 'Inter', sans-serif; letter-spacing: 0.16em; white-space: nowrap; text-transform: uppercase;
    background-image: linear-gradient(180deg, #7fd063 0%, #5fb84b 55%, #4a9a3a 100%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
  .url { font: 500 34px/1.3 'Inter', sans-serif; letter-spacing: 0.06em; color: #b7d6c0; }
  @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
  @keyframes fadeOut { from { opacity: 1 } to { opacity: 0 } }
  @keyframes settle { from { transform: scale(1.085) } to { transform: scale(1.0) } }
  @keyframes push { from { transform: scale(1.0) translateX(0) } to { transform: scale(1.07) translateX(-1.2%) } }
  @keyframes letterIn { 0% { opacity: 0; filter: blur(14px); transform: translateY(26px) } 100% { opacity: 1; filter: blur(0); transform: none } }
  @keyframes trackIn { from { letter-spacing: 0.34em } to { letter-spacing: 0.075em } }
  @keyframes wordIn { 0% { opacity: 0; filter: blur(10px); transform: translateY(22px) } 100% { opacity: 1; filter: blur(0); transform: none } }
  @keyframes outUp { from { opacity: 1; filter: blur(0); transform: none } to { opacity: 0; filter: blur(10px); transform: translateY(-18px) } }
  @keyframes draw { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  @keyframes rise { from { opacity: 0; transform: translateY(40px) } to { opacity: 1; transform: none } }
  @keyframes cardIn { from { opacity: 0; transform: translateY(60px) scale(.96) } to { opacity: 1; transform: none } }
  @keyframes drift { from { transform: scale(1.0) } to { transform: scale(1.04) } }
`;
const E = 'cubic-bezier(.16,.6,.2,1)', XF = 'cubic-bezier(.4,0,.2,1)', SOFT = 'cubic-bezier(.25,.1,.25,1)';
const anim = (name, dur, delay, ease = E, fill = 'both') => `animation: ${name} ${dur}s ${ease} ${delay}s 1 normal ${fill};`;
const letters = (s, t0, step, extra = '') => [...s].map((c, i) => c === ' ' ? '<span style="display:inline-block;width:.32em"></span>' : `<span style="display:inline-block;${anim('letterIn', 1.1, t0 + i * step, E)}${extra}">${c}</span>`).join('');
const words = (s, t0, step) => s.split(' ').map((w, i) => `<span style="display:inline-block;margin-right:.26em;${anim('wordIn', 1.2, t0 + i * step, E)}">${w}</span>`).join('');

const SCENES = {
  // 0-18.6 s of the film. Photo 1 (Common Bamboo Viper) fades up; "WELCOME, 6KH!" tracks in letter by letter on the music's
  // first accent (2.0 s); photo 2 (Asian Vine Snake) on the accent at 10.0 s with "Welcome to the world of snakes.";
  // from 16.4 s the picture sinks into the opening's dark ground, where the logo appears at 18.0 s.
  opening: { dur: 18.6, html: () => {
    const emoji = process.env.MARK === 'emoji';
    const mark = emoji ? '<span style="font-family:\'Noto Color Emoji\';font-size:.8em;margin-left:.25em;vertical-align:.04em">&#x1F40D;</span>'
      : '<span class="mark" style="display:inline-block;width:.86em;height:.86em;margin-left:.28em;vertical-align:-.1em;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))">' + ICON + '</span>';
    return `
    <div class="st">
      <div class="ground"></div>
      <div class="ph" style="background-image:url(${BASE}species-photos/hero/craspedocephalus-gramineus-1920.webp);background-position:30% 45%;${anim('settle', 10.5, 0, E)}"><div style="position:absolute;inset:0;background:#06140b;${anim('fadeOut', 2.2, 0.3, XF)}"></div></div>
      <div class="ph" style="opacity:0;background-image:url(${BASE}species-photos/hero/ahaetulla-prasina-1920.webp);background-position:62% 50%;${anim('fadeIn', 1.3, 8.9, XF)}"><div class="ph" style="background:inherit;${anim('push', 9.6, 8.9, 'linear')}"></div></div>
      <div class="shade" style="background:linear-gradient(90deg, rgba(6,20,11,0) 34%, rgba(6,20,11,.55) 62%, rgba(6,20,11,.78) 100%);${anim('fadeOut', 1.4, 8.9, XF)}"></div>
      <div class="shade" style="opacity:0;background:radial-gradient(70% 80% at 18% 62%, rgba(6,20,11,.72) 0%, rgba(6,20,11,.35) 55%, rgba(6,20,11,0) 100%);${anim('fadeIn', 1.3, 9.2, XF)}"></div>
      <div class="ground" style="opacity:0;${anim('fadeIn', 1.6, 16.6, XF)}"></div>

      <div class="t" style="right:130px;top:610px;text-align:right;${anim('outUp', 1.0, 7.7, 'cubic-bezier(.4,0,1,1)', 'forwards')}">
        <div class="eb" style="${anim('fadeIn', 1.0, 1.4, SOFT)}">SnakeList &nbsp;&middot;&nbsp; Class presentation</div>
        <div style="font: 600 150px/1.02 'Fraunces', Georgia, serif; margin-top: 34px; white-space: nowrap; color:#f3faf0; text-shadow: 0 2px 4px rgba(0,0,0,.5), 0 0 40px rgba(3,14,7,.55); ${anim('trackIn', 3.2, 2.0, E)}">${letters('WELCOME, 6KH!', 2.0, 0.075)}<span style="display:inline-block;${anim('letterIn', 1.3, 3.1, E)}">${mark}</span></div>
        <div class="rule" style="width:520px;margin:38px 0 0 auto;transform-origin:right center;${anim('draw', 1.6, 3.0, E)}"></div>
      </div>

      <div class="t" style="left:150px;top:150px;${anim('outUp', 1.0, 15.5, 'cubic-bezier(.4,0,1,1)', 'forwards')}">
        <div style="font: italic 400 96px/1.1 'Fraunces', Georgia, serif; color:#f3faf0; white-space: nowrap; text-shadow: 0 2px 4px rgba(0,0,0,.55), 0 0 36px rgba(3,14,7,.6);">${words('Welcome to the world of snakes.', 10.4, 0.2)}</div>
        <div class="rule" style="width:360px;margin-top:34px;${anim('draw', 1.6, 11.6, E)}"></div>
      </div>

      <div class="cred" style="${anim('fadeIn', 1.0, 3.6, SOFT)}"><div style="${anim('fadeOut', 0.8, 8.4, SOFT, 'forwards')}"><b>Common Bamboo Viper</b> &nbsp;<i>Craspedocephalus gramineus</i><br>Photo: Tejas M &middot; iNaturalist &middot; CC BY 4.0</div></div>
      <div class="cred" style="left:auto;right:72px;text-align:right;opacity:0;${anim('fadeIn', 1.0, 11.0, SOFT)}"><div style="${anim('fadeOut', 0.8, 15.6, SOFT, 'forwards')}"><b>Asian Vine Snake</b> &nbsp;<i>Ahaetulla prasina</i><br>Photo: Eric Lopes &middot; iNaturalist &middot; CC BY-SA 4.0</div></div>
    </div>`; } },
  // v2 (shorter, 0-14 s): the same scene, retimed: WELCOME on 2.0 s, the vine snake at 6.3 s, the ground at 12.5 s
  opening2: { dur: 14.6, html: () => {
    const emoji = process.env.MARK === 'emoji';
    const mark = emoji ? '<span style="font-family:\'Noto Color Emoji\';font-size:.8em;margin-left:.25em;vertical-align:.04em">&#x1F40D;</span>'
      : '<span class="mark" style="display:inline-block;width:.86em;height:.86em;margin-left:.28em;vertical-align:-.1em;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))">' + ICON + '</span>';
    return `
    <div class="st">
      <div class="ground"></div>
      <div class="ph" style="background-image:url(${BASE}species-photos/hero/craspedocephalus-gramineus-1920.webp);background-position:30% 45%;${anim('settle', 7.8, 0, E)}"><div style="position:absolute;inset:0;background:#06140b;${anim('fadeOut', 2.0, 0.3, XF)}"></div></div>
      <div class="ph" style="opacity:0;background-image:url(${BASE}species-photos/hero/ahaetulla-prasina-1920.webp);background-position:62% 50%;${anim('fadeIn', 1.2, 6.3, XF)}"><div class="ph" style="background:inherit;${anim('push', 8.0, 6.3, 'linear')}"></div></div>
      <div class="shade" style="background:linear-gradient(90deg, rgba(6,20,11,0) 34%, rgba(6,20,11,.55) 62%, rgba(6,20,11,.78) 100%);${anim('fadeOut', 1.2, 6.3, XF)}"></div>
      <div class="shade" style="opacity:0;background:radial-gradient(70% 80% at 18% 62%, rgba(6,20,11,.72) 0%, rgba(6,20,11,.35) 55%, rgba(6,20,11,0) 100%);${anim('fadeIn', 1.2, 6.6, XF)}"></div>
      <div class="ground" style="opacity:0;${anim('fadeIn', 1.3, 12.5, XF)}"></div>

      <div class="t" style="right:130px;top:610px;text-align:right;${anim('outUp', 0.9, 6.0, 'cubic-bezier(.4,0,1,1)', 'forwards')}">
        <div class="eb" style="${anim('fadeIn', 1.0, 1.2, SOFT)}">SnakeList &nbsp;&middot;&nbsp; Class presentation</div>
        <div style="font: 600 150px/1.02 'Fraunces', Georgia, serif; margin-top: 34px; white-space: nowrap; color:#f3faf0; text-shadow: 0 2px 4px rgba(0,0,0,.5), 0 0 40px rgba(3,14,7,.55); ${anim('trackIn', 2.8, 2.0, E)}">${letters('WELCOME, 6KH!', 2.0, 0.075)}<span style="display:inline-block;${anim('letterIn', 1.2, 2.9, E)}">${mark}</span></div>
        <div class="rule" style="width:520px;margin:38px 0 0 auto;transform-origin:right center;${anim('draw', 1.4, 2.8, E)}"></div>
      </div>

      <div class="t" style="left:150px;top:150px;${anim('outUp', 0.9, 11.7, 'cubic-bezier(.4,0,1,1)', 'forwards')}">
        <div style="font: italic 400 96px/1.1 'Fraunces', Georgia, serif; color:#f3faf0; white-space: nowrap; text-shadow: 0 2px 4px rgba(0,0,0,.55), 0 0 36px rgba(3,14,7,.6);">${words('Welcome to the world of snakes.', 7.1, 0.17)}</div>
        <div class="rule" style="width:360px;margin-top:34px;${anim('draw', 1.4, 8.3, E)}"></div>
      </div>

      <div class="cred" style="${anim('fadeIn', 0.9, 3.0, SOFT)}"><div style="${anim('fadeOut', 0.7, 5.9, SOFT, 'forwards')}"><b>Common Bamboo Viper</b> &nbsp;<i>Craspedocephalus gramineus</i><br>Photo: Tejas M &middot; iNaturalist &middot; CC BY 4.0</div></div>
      <div class="cred" style="left:auto;right:72px;text-align:right;opacity:0;${anim('fadeIn', 0.9, 7.8, SOFT)}"><div style="${anim('fadeOut', 0.7, 11.6, SOFT, 'forwards')}"><b>Asian Vine Snake</b> &nbsp;<i>Ahaetulla prasina</i><br>Photo: Eric Lopes &middot; iNaturalist &middot; CC BY-SA 4.0</div></div>
    </div>`; } },
  // 18.0-26.6: the logo (placed by the edit at the centre, ~55% of the frame width) on the opening's ground; the words come
  // up under it; the ground keeps a slow drift so no frame is frozen.
  logo: { dur: 8.6, html: () => `
    <div class="st">
      <div class="ground" style="${anim('drift', 8.6, 0, 'linear')}"></div>
      <div class="t" style="left:0;right:0;top:742px;text-align:center;">
        <div class="words" style="${anim('rise', 1.4, 2.3, E)}">Discover.<span style="display:inline-block;width:.9em"></span>Explore.<span style="display:inline-block;width:.9em"></span>Remember.</div>
      </div>
    </div>` },
  // 132-148.6: the development journey, from the repo's own history
  journey: { dur: 16.6, html: () => {
    const f = FACTS;
    const card = (img, ver, date, label, t0, left) => `
      <div style="position:absolute;left:${left}px;top:300px;width:760px;${anim('cardIn', 1.6, t0, E)}">
        <div style="border-radius:22px;overflow:hidden;border:2px solid #37855f;box-shadow:0 30px 60px rgba(0,0,0,.45);background:#0f2a17;aspect-ratio:16/9;">
          <img src="file://${img}" style="width:100%;height:100%;object-fit:cover;display:block;${anim('drift', 16.6 - t0, t0, 'linear')}">
        </div>
        <div style="margin-top:28px;display:flex;align-items:baseline;gap:22px;">
          <span style="font:700 46px/1 'Fraunces',Georgia,serif;color:#eef6ee">${ver}</span>
          <span style="font:500 30px/1 'Inter',sans-serif;color:#cfe3d5">${date}</span>
        </div>
        <div style="margin-top:12px;font:500 28px/1.3 'Inter',sans-serif;color:#9be07c">${label}</div>
      </div>`;
    const stat = (n, label, t0, x) => `
      <div style="position:absolute;left:${x}px;top:250px;width:520px;text-align:center;${anim('rise', 1.2, t0, E)}">
        <div class="cnt" data-n="${n}" data-t0="${t0}" style="font:600 150px/1 'Fraunces',Georgia,serif;color:#eef6ee;font-variant-numeric:lining-nums tabular-nums">0</div>
        <div style="margin-top:22px;font:500 32px/1.35 'Inter',sans-serif;color:#cfe3d5">${label}</div>
      </div>`;
    return `
    <div class="st">
      <div class="ground" style="${anim('drift', 16.6, 0, 'linear')}"></div>
      <div class="t" style="left:0;right:0;top:92px;text-align:center;">
        <div class="eb" style="${anim('fadeIn', 1.0, 0.4, SOFT)}">The story so far</div>
        <div style="font:600 80px/1.1 'Fraunces',Georgia,serif;margin-top:22px;${anim('rise', 1.3, 0.6, E)}">How SnakeList grew</div>
      </div>
      <div style="${anim('fadeOut', 0.9, 8.6, XF, 'forwards')}">
        ${card(f.oldImg, f.oldVer, f.oldDate, 'First version saved in Git', 1.3, 160)}
        <div style="position:absolute;left:944px;top:480px;font:300 64px/1 'Inter',sans-serif;color:#5fbf56;${anim('fadeIn', 1.0, 4.1, SOFT)}">&rarr;</div>
        ${card(f.nowImg, f.nowVer, f.nowDate, 'Today', 4.4, 1000)}
      </div>
      <div style="position:absolute;left:0;right:0;top:250px;opacity:0;${anim('fadeIn', 0.6, 9.2, XF)}">
        ${stat(f.releases, 'versions in the release notes<br>' + f.firstVer + ' (' + f.firstDate + ') to ' + f.nowVer, 9.5, 120)}
        ${stat(f.commits, 'changes to the app saved in Git<br>since ' + f.oldDate, 10.1, 700)}
        ${stat(f.species, 'living snake species<br>in the checklist', 10.7, 1280)}
      </div>
    </div>`; } },
  // v2 (brief, 8 s): the same journey, retimed
  journey2: { dur: 8.6, html: () => {
    const f = FACTS;
    const card = (img, ver, date, label, t0, left) => `
      <div style="position:absolute;left:${left}px;top:300px;width:760px;${anim('cardIn', 1.2, t0, E)}">
        <div style="border-radius:22px;overflow:hidden;border:2px solid #37855f;box-shadow:0 30px 60px rgba(0,0,0,.45);background:#0f2a17;aspect-ratio:16/9;">
          <img src="file://${img}" style="width:100%;height:100%;object-fit:cover;display:block;${anim('drift', 8.6 - t0, t0, 'linear')}">
        </div>
        <div style="margin-top:28px;display:flex;align-items:baseline;gap:22px;">
          <span style="font:700 46px/1 'Fraunces',Georgia,serif;color:#eef6ee">${ver}</span>
          <span style="font:500 30px/1 'Inter',sans-serif;color:#cfe3d5">${date}</span>
        </div>
        <div style="margin-top:12px;font:500 28px/1.3 'Inter',sans-serif;color:#9be07c">${label}</div>
      </div>`;
    const stat = (n, label, t0, x) => `
      <div style="position:absolute;left:${x}px;top:250px;width:520px;text-align:center;${anim('rise', 1.0, t0, E)}">
        <div class="cnt" data-ms="1600" data-n="${n}" data-t0="${t0}" style="font:600 150px/1 'Fraunces',Georgia,serif;color:#eef6ee;font-variant-numeric:lining-nums tabular-nums">0</div>
        <div style="margin-top:22px;font:500 32px/1.35 'Inter',sans-serif;color:#cfe3d5">${label}</div>
      </div>`;
    return `
    <div class="st">
      <div class="ground" style="${anim('drift', 8.6, 0, 'linear')}"></div>
      <div class="t" style="left:0;right:0;top:92px;text-align:center;">
        <div class="eb" style="${anim('fadeIn', 0.8, 0.2, SOFT)}">The story so far</div>
        <div style="font:600 80px/1.1 'Fraunces',Georgia,serif;margin-top:22px;${anim('rise', 1.1, 0.3, E)}">How SnakeList grew</div>
      </div>
      <div style="${anim('fadeOut', 0.7, 4.3, XF, 'forwards')}">
        ${card(f.oldImg, f.oldVer, f.oldDate, 'First version saved in Git', 0.6, 160)}
        <div style="position:absolute;left:944px;top:480px;font:300 64px/1 'Inter',sans-serif;color:#5fbf56;${anim('fadeIn', 0.7, 1.9, SOFT)}">&rarr;</div>
        ${card(f.nowImg, f.nowVer, f.nowDate, 'Today', 1.9, 1000)}
      </div>
      <div style="position:absolute;left:0;right:0;top:250px;opacity:0;${anim('fadeIn', 0.5, 4.7, XF)}">
        ${stat(f.releases, 'versions in the release notes<br>' + f.firstVer + ' (' + f.firstDate + ') to ' + f.nowVer, 4.8, 120)}
        ${stat(f.commits, 'changes to the app saved in Git<br>since ' + f.oldDate, 5.1, 700)}
        ${stat(f.species, 'living snake species<br>in the checklist', 5.4, 1280)}
      </div>
    </div>`; } },
  // 156-168.6: the logo again (placed by the edit), the words, the address, the credits; 1.5 s fade to black at the end
  finale: { dur: 13.6, html: () => `
    <div class="st">
      <div class="ground" style="${anim('drift', 13.6, 0, 'linear')}"></div>
      <div class="t" style="left:0;right:0;top:690px;text-align:center;">
        <div class="words" style="font-size:50px;${anim('rise', 1.4, 1.6, E)}">Discover.<span style="display:inline-block;width:.9em"></span>Explore.<span style="display:inline-block;width:.9em"></span>Remember.</div>
        <div class="url" style="margin-top:30px;${anim('rise', 1.4, 2.4, E)}">snakelist.com</div>
      </div>
      <div class="t" style="left:0;right:0;bottom:46px;text-align:center;font:500 22px/1.5 'Inter',sans-serif;color:#8fb39c;${anim('fadeIn', 1.2, 4.0, SOFT)}">
        Music: &lsquo;Path Through The Mountains&rsquo; by Scott Buckley &middot; CC BY 4.0 &middot; scottbuckley.com.au<br>
        Photos: Tejas M, Eric Lopes (iNaturalist, CC BY 4.0 / CC BY-SA 4.0) and the photographers credited on SnakeList
      </div>
    </div>` },
};

(async () => {
  const names = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(SCENES);
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--font-render-hinting=none', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const n of names) {
    const S = SCENES[n], dir = path.join(out, n);
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const file = path.join(out, n + '.html');
    fs.writeFileSync(file, `<!doctype html><html><head><meta charset="utf-8"><link href="${FONTS}" rel="stylesheet"><style>${CSS}</style></head><body>${S.html()}</body></html>`);
    await p.goto('file://' + file, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
    await p.waitForTimeout(800);
    const fam = await p.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))].join(', '));
    console.log(n, '| fonts loaded:', fam);
    const nf = Math.round(S.dur * FPS), only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
    for (let i = 0; i < nf; i++) {
      const t = i / FPS;
      if (only && !only.some((s) => Math.abs(s - t) < 0.5 / FPS)) continue;
      await p.evaluate((ms) => {
        for (const a of document.getAnimations()) { a.pause(); a.currentTime = ms; }
        for (const c of document.querySelectorAll('.cnt')) {
          const t0 = +c.dataset.t0 * 1000, n = +c.dataset.n, u = Math.max(0, Math.min(1, (ms - t0) / (+c.dataset.ms || 2200)));
          const e = 1 - Math.pow(1 - u, 3); c.textContent = Math.round(n * e).toLocaleString('en-GB');
        }
      }, t * 1000);
      await p.screenshot({ path: path.join(dir, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 95 });
    }
    console.log('  ', n, nf, 'frames');
  }
  await b.close();
})();
