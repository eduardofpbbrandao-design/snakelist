// Checks the SnakeList preview film project (tools/video/): the timeline fits the brief (60-90 s, the 10 scenes),
// every wildlife photo has a reuse-friendly licence (CC BY / BY-SA / CC0, never NC/ND) and exists in the repo, unreleased
// things are labelled, and - when the rendered film exists (VIDEO=path, default the scratchpad render) - that it is a
// 1920x1080 H.264 + AAC file of the timeline's length. No server needed.
//   node tests/video-preview.js
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), V = path.join(ROOT, 'tools', 'video');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };

const TL = JSON.parse(fs.readFileSync(path.join(V, 'timeline.json'), 'utf8'));
const WILD = JSON.parse(fs.readFileSync(path.join(V, 'wild.json'), 'utf8'));
const total = TL.scenes.reduce((a, s) => a + s.dur, 0) - TL.xfade * (TL.scenes.length - 1);
ok(total >= 60 && total <= 90, 'timeline length ' + total.toFixed(1) + ' s is 60-90 s');
const ids = TL.scenes.map((s) => s.id);
for (const want of ['wild', 'reveal', 'home', 'checklist', 'species', 'map', 'sightings', 'viewer3d', 'quiz', 'achievements', 'cabin', 'next', 'end', 'credits'])
  ok(ids.includes(want), 'scene ' + want + ' is in the timeline');
ok(TL.out === 'snakelist-preview-v1.mp4', 'output name snakelist-preview-v1.mp4');
ok(TL.lufs === -16, 'loudness target -16 LUFS');

for (const w of WILD) {
  ok(/^(CC BY( |-SA |$)|CC0)/.test(w.licence) && !/NC|ND/.test(w.licence), w.id + ' licence ' + w.licence + ' allows reuse with attribution');
  ok(w.author && w.url, w.id + ' has an author and a source link');
  ok(fs.existsSync(path.join(ROOT, 'species-photos/hero', w.id + '-1920.webp')), w.id + ' photo is in species-photos/hero');
  const cr = fs.readFileSync(path.join(ROOT, 'species-photos/hero/CREDITS.txt'), 'utf8');
  ok(cr.includes(w.author), w.id + ' author matches species-photos/hero/CREDITS.txt');
}

const cards = fs.readFileSync(path.join(V, 'cards.js'), 'utf8');
ok(/DISCOVER\./.test(cards) && /EXPLORE\./.test(cards) && /REMEMBER\./.test(cards), 'DISCOVER. EXPLORE. REMEMBER. card');
ok(/SNAKELIST<\/div>/.test(cards) && /snakelist\.com/.test(cards), 'finale: SNAKELIST + snakelist.com');
ok((cards.match(/UPCOMING/g) || []).length >= 1 && /not released yet/.test(cards), "What's next items are labelled UPCOMING / not released yet");
ok(/not scans/.test(JSON.stringify(TL)), '3D scene says the models are artistic, not scans');
ok(!/Eduardo|Brand[aã]o/i.test(cards + JSON.stringify(TL)), 'no personal name in the film text');
ok(!/\.mp4|\.webm/.test(fs.readdirSync(V).join(' ')), 'no rendered video inside tools/video (renders stay out of the repo)');

const film = process.env.VIDEO || '/tmp/claude-0/s/567477170536/scratchpad/video/v3/snakelist-preview-v1.mp4';
if (fs.existsSync(film)) {
  let pr = { streams: [], format: {} };
  try { pr = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height', '-of', 'json', film], { stdio: ['ignore', 'pipe', 'ignore'] }).toString()); }
  catch (e) { ok(false, 'ffprobe can read the film'); }
  const v = pr.streams.find((s) => s.codec_type === 'video'), a = pr.streams.find((s) => s.codec_type === 'audio');
  ok(v && v.codec_name === 'h264' && v.width === 1920 && v.height === 1080, 'film video stream is H.264 1920x1080');
  ok(a && a.codec_name === 'aac', 'film audio stream is AAC');
  ok(Math.abs(+pr.format.duration - total) < 0.3, 'film duration ' + (+pr.format.duration).toFixed(2) + ' s matches the timeline');
} else console.log('SKIP rendered film checks (no file at ' + film + ')');
console.log(pass + ' PASS ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
