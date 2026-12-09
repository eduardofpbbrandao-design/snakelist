// Checks the v3 launch film project (tools/video/film3.json + cards3.js) and, when the rendered files exist, plays
// them in Chromium: the <video> must load, report 1920x1080 and the film's length, play forward, and decode audio.
//   node tests/video-film3.js                     (VIDEO=master.mp4 WEB=web.mp4 to point at other renders)
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), V = path.join(ROOT, 'tools', 'video');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };

const F = JSON.parse(fs.readFileSync(path.join(V, 'film3.json'), 'utf8'));
ok(F.dur >= 60 && F.dur <= 77, 'film length ' + F.dur + ' s is about 60-75 s (brief: ~60-75 s)');
const LIC = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'photo-licences.json'), 'utf8')).photos;
const lic = (id) => LIC.find((p) => p.species === id && p.kind === 'opening') || LIC.find((p) => p.species === id);
for (const p of F.photos) {
  const L = lic(p.id);
  ok(L && L.status === 'allowed' && /^(CC BY \d\.\d|CC0.*)$/.test(L.licenceLabel) && L.commercialOK && L.licenceLabel === p.licence, p.id + ' is allowed, ' + (L && L.licenceLabel) + ' in photo-licences.json');
  ok(L && L.author.toLowerCase() === p.author.toLowerCase(), p.id + ' author matches (' + p.author + ')');
  ok(F.billing[0].includes(p.author), p.id + ' photographer is in the credits');
  ok(fs.existsSync(path.join(ROOT, 'species-photos/hero', p.id + '-1920.webp')), p.id + ' hero photo exists');
}
const shots = F.shots.map((s) => s.id);
for (const want of ['find', 'seen', 'range', 'globe', 'page', 'log', 'journal', 'quiz', 'td-wide', 'td-close', 'xmas', 'cabin-in', 'cabin', 'soon', 'end'])
  ok(shots.includes(want), 'shot ' + want + ' is in the film');
const BAR = 2.4, onBar = (t) => Math.abs(t / BAR - Math.round(t / BAR)) < 0.01;
for (const s of F.shots) if (s.in && s.in.type === 'cut') ok(onBar(s.t0), 'cut into ' + s.id + ' at ' + s.t0 + ' s is on a bar line');
const last = F.shots[F.shots.length - 1];
ok(last.id === 'end' && Math.abs(last.t1 - F.dur) < 1e-6, 'the film ends on the end card');
const cards = fs.readFileSync(path.join(V, 'cards3.js'), 'utf8');
ok(/SNAKELIST/.test(cards) && /DISCOVER\./.test(cards) && /EXPLORE\./.test(cards) && /REMEMBER\./.test(cards) && /snakelist\.com/.test(cards), 'end card: SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com');
ok(/Coming soon/.test(cards), 'upcoming items are labelled Coming soon');
ok(/SnakeList stays free/.test(JSON.stringify(F.soon)), 'Plus is described as optional, SnakeList stays free');
ok(/VSCO 2 Community Edition/.test(F.billing.join(' ')) && /CC0/.test(F.billing.join(' ')), 'music credit: VSCO 2 CE (CC0)');
ok(/Esri/.test(F.billing.join(' ')) && /OpenStreetMap/.test(F.billing.join(' ')), 'map credits');
const text = JSON.stringify([F.lines, F.title_sub, F.captions, F.soon, F.billing]);
ok(!/Eduardo|Brand[aã]o|@/.test(text), 'no personal name or address in the film text');
ok(!fs.readdirSync(V).some((f) => /\.(mp4|webm|mov|wav)$/.test(f)), 'no rendered media inside tools/video');

const SCR = '/tmp/claude-0/s/567477170536/scratchpad/video/v3/';
const films = [['master', process.env.VIDEO || SCR + 'snakelist-preview-v3-master-1080p.mp4'], ['web', process.env.WEB || SCR + 'snakelist-preview-v3-web.mp4']]
  .filter(([, f]) => fs.existsSync(f));
(async () => {
  for (const [name, f] of films) {
    const pr = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height', '-of', 'json', f]).toString());
    const v = pr.streams.find((s) => s.codec_type === 'video'), a = pr.streams.find((s) => s.codec_type === 'audio');
    ok(v && v.codec_name === 'h264' && v.width === 1920 && v.height === 1080, name + ': H.264 1920x1080');
    ok(a && a.codec_name === 'aac', name + ': AAC audio');
    ok(Math.abs(+pr.format.duration - F.dur) < 0.2, name + ': duration ' + (+pr.format.duration).toFixed(2) + ' s');
    if (name === 'web') ok(fs.statSync(f).size <= 14 * 1048576, 'web: ' + (fs.statSync(f).size / 1048576).toFixed(2) + ' MB <= 14 MB');
    const head = fs.readFileSync(f).subarray(0, 64 * 1024).toString('latin1');
    ok(head.indexOf('moov') >= 0 && (head.indexOf('mdat') < 0 || head.indexOf('moov') < head.indexOf('mdat')), name + ': faststart (moov before mdat)');
    // Chromium playback, served over HTTP with range requests
    const srv = http.createServer((req, res) => {
      if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<video id=v src="/f.mp4" muted playsinline></video>'); }
      const st = fs.statSync(f), m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
      const s = m ? +m[1] : 0, e = m && m[2] ? +m[2] : st.size - 1;
      res.writeHead(m ? 206 : 200, { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'content-length': e - s + 1, ...(m ? { 'content-range': `bytes ${s}-${e}/${st.size}` } : {}) });
      fs.createReadStream(f, { start: s, end: e }).pipe(res);
    }).listen(0);
    const port = srv.address().port;
    const { chromium } = require('/opt/node22/lib/node_modules/playwright');
    const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const p = await b.newPage();
    await p.goto('http://127.0.0.1:' + port + '/');
    const r = await p.evaluate(async () => {
      const v = document.getElementById('v');
      await new Promise((res) => { if (v.readyState >= 1) res(); v.onloadedmetadata = res; v.onerror = res; setTimeout(res, 15000); });
      const meta = { w: v.videoWidth, h: v.videoHeight, d: v.duration, err: v.error && v.error.code };
      v.currentTime = 30; await new Promise((res) => { v.onseeked = res; setTimeout(res, 8000); });
      try { await v.play(); } catch (e) { meta.playErr = String(e); }
      const t0 = v.currentTime; await new Promise((res) => setTimeout(res, 2500)); meta.advanced = v.currentTime - t0;
      meta.audio = v.webkitAudioDecodedByteCount || 0; meta.frames = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().totalVideoFrames : -1;
      v.pause(); return meta;
    });
    await b.close(); srv.close();
    ok(!r.err && r.w === 1920 && r.h === 1080, name + ': Chromium <video> loads 1920x1080 (error ' + r.err + ')');
    ok(Math.abs(r.d - F.dur) < 0.2, name + ': Chromium reports ' + (r.d || 0).toFixed(2) + ' s');
    ok(r.advanced > 1.5, name + ': plays forward (' + r.advanced.toFixed(2) + ' s in 2.5 s)');
    ok(r.audio > 0, name + ': audio track decoded in Chromium (' + r.audio + ' bytes)');
  }
  if (!films.length) console.log('(no rendered film found - playback checks skipped)');
  console.log(pass + ' PASS ' + fail + ' FAIL'); process.exit(fail ? 1 : 0);
})();
