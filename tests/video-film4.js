// Checks the v4 launch film project (tools/video/film4.json + cards4.js + mix4.py) and, when the rendered files exist,
// measures them (ffprobe / ffmpeg ebur128 / blackdetect) and plays them in Chromium: the <video> must load, report the
// film's size and length, play forward, and decode audio.
//   node tests/video-film4.js        (DIR=<folder with the v4 renders>, default the scratch v4 folder)
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), V = path.join(ROOT, 'tools', 'video');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };

const F = JSON.parse(fs.readFileSync(path.join(V, 'film4.json'), 'utf8'));
ok(F.dur >= 45 && F.dur <= 70, 'film length ' + F.dur + ' s is within 45-70 s');
// photographs: only CC BY / CC0, allowed for commercial use in data/photo-licences.json, credited
const LIC = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'photo-licences.json'), 'utf8')).photos;
const lic = (id) => LIC.find((p) => p.species === id && p.kind === 'opening') || LIC.find((p) => p.species === id);
const credits = F.credits.join(' ');
const used = F.shots.filter((s) => s.kind === 'photo').map((s) => s.id);
for (const id of used) {
  const p = F.photos.find((x) => x.id === id), L = lic(id);
  ok(p && L && L.status === 'allowed' && /^(CC BY \d\.\d|CC0.*)$/.test(L.licenceLabel) && L.commercialOK && L.licenceLabel === p.licence, id + ' is allowed, ' + (L && L.licenceLabel));
  ok(p && L && L.author.toLowerCase() === p.author.toLowerCase(), id + ' author matches (' + (p && p.author) + ')');
  ok(p && credits.toLowerCase().includes(p.author.toLowerCase()), id + ' photographer is in the end credits');
  ok(fs.existsSync(path.join(ROOT, 'species-photos/hero', id + '-1920.webp')), id + ' hero photo exists');
  ok(F.shots.find((s) => s.id === id).credit === true, id + ' carries its on-screen credit');
}
// music: the licensed track and its CC BY 4.0 attribution, as incompetech asks for it
const M = F.music;
ok(M.author === 'Kevin MacLeod' && M.licence === 'CC BY 4.0' && /creativecommons\.org\/licenses\/by\/4\.0/.test(M.licence_url), 'music: Kevin MacLeod, CC BY 4.0');
ok(credits.includes('Our Story Begins') && credits.includes('Kevin MacLeod (incompetech.com)') && credits.includes('Licensed under Creative Commons: By Attribution 4.0') && credits.includes('creativecommons.org/licenses/by/4.0'), 'music attribution text is in the end credits');
ok(M.b_in > M.a_out && M.xfade > 0 && M.xfade < 0.2, 'one music edit with a short crossfade');
ok(/Esri/.test(credits) && /OpenStreetMap/.test(credits), 'map / globe credits');
// story: the required ending, no Cabin as a selling point
const shots = F.shots.map((s) => s.id);
for (const want of ['find', 'page', 'range', 'globe', 'log', 'quiz', 'td-wide', 'td-close', 'end']) ok(shots.includes(want), 'shot ' + want + ' is in the film');
ok(!F.shots.some((s) => /cabin|xmas/.test(s.id + (s.src || ''))), 'no Christmas Cabin footage');
const last = F.shots[F.shots.length - 1];
ok(last.id === 'end' && Math.abs(last.t1 - F.dur) < 1e-6 && F.dur - last.t0 <= 7, 'the film ends on a short end card (' + (F.dur - last.t0).toFixed(1) + ' s)');
const cards = fs.readFileSync(path.join(V, 'cards4.js'), 'utf8');
ok(/SNAKELIST/.test(cards) && /DISCOVER\./.test(cards) && /EXPLORE\./.test(cards) && /REMEMBER\./.test(cards) && /snakelist\.com/.test(cards), 'end card: SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com');
// timeline sanity: shots cover the film with no gap, captions reference existing captions
const nf = Math.round(F.dur * 30); let cover = 0; for (let i = 0; i < nf; i++) { const t = i / 30; if (F.shots.some((s) => s.t0 - 1e-6 <= t && t < s.t1)) cover++; }
ok(cover === nf, 'every frame belongs to a shot (' + cover + '/' + nf + ')');
const capKeys = new Set(Object.keys(F.captions).flatMap((k) => ['side-' + k, 'low-' + k]).concat(Object.keys(F.lines).map((k) => 'line-' + k)));
ok(F.captions_on.every((c) => capKeys.has(c.card) && c.t1 > c.t0), 'captions refer to defined cards');
ok(F.sfx.length <= 4 && F.sfx_db <= -24, 'at most a few quiet sound effects (' + F.sfx.length + ' at ' + F.sfx_db + ' dBFS)');
const text = JSON.stringify([F.lines, F.title_sub, F.captions, F.credits]);
ok(!/Eduardo|Brand[aã]o|@/.test(text), 'no personal name or address in the film text');
ok(!fs.readdirSync(V).some((f) => /\.(mp4|webm|mov|wav|mp3)$/.test(f)), 'no rendered media or music file inside tools/video');

const DIR = process.env.DIR || '/tmp/claude-0/s/567477170536/scratchpad/video/v4/';
const films = [['master', 'snakelist-preview-v4-master-1080p.mp4', 1080], ['web', 'snakelist-preview-v4-web.mp4', 1080], ['app720', 'snakelist-preview-v4-app720.mp4', 720]]
  .map(([n, f, h]) => [n, path.join(DIR, f), h]).filter(([, f]) => fs.existsSync(f));
(async () => {
  for (const [name, f, hh] of films) {
    const pr = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height', '-of', 'json', f]).toString());
    const v = pr.streams.find((s) => s.codec_type === 'video'), a = pr.streams.find((s) => s.codec_type === 'audio');
    ok(v && v.codec_name === 'h264' && v.height === hh, name + ': H.264 ' + (v && v.width + 'x' + v.height));
    ok(a && a.codec_name === 'aac', name + ': AAC audio');
    ok(Math.abs(+pr.format.duration - F.dur) < 0.2, name + ': duration ' + (+pr.format.duration).toFixed(2) + ' s');
    const mb = fs.statSync(f).size / 1e6;
    if (name === 'web') ok(mb <= 14, 'web: ' + mb.toFixed(2) + ' MB <= 14 MB');
    if (name === 'app720') ok(mb <= 11.5, 'app720: ' + mb.toFixed(2) + ' MB <= 11.5 MB');
    const head = fs.readFileSync(f).subarray(0, 64 * 1024).toString('latin1');
    ok(head.indexOf('moov') >= 0 && (head.indexOf('mdat') < 0 || head.indexOf('moov') < head.indexOf('mdat')), name + ': faststart (moov before mdat)');
    let I, TP;
    const ff = require('child_process').spawnSync('ffmpeg', ['-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const sum = ff.slice(ff.lastIndexOf('Summary:'));
    I = +(/I:\s*(-?[\d.]+) LUFS/.exec(sum) || [])[1]; TP = +(/Peak:\s*(-?[\d.]+) dBFS/.exec(sum) || [])[1];
    ok(Math.abs(I + 16) <= 1, name + ': integrated loudness ' + I + ' LUFS (target -16)');
    ok(TP <= -1, name + ': true peak ' + TP + ' dBTP (<= -1)');
    // black frames only at the fade in / fade out
    const bd = require('child_process').spawnSync('ffmpeg', ['-nostats', '-i', f, '-vf', 'blackdetect=d=0.1:pix_th=0.06', '-an', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const blacks = [...bd.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
    ok(blacks.every(([s, e]) => e <= F.fade_in + 0.2 || s >= F.dur - F.fade_out - 0.3), name + ': black only in the fade in/out ' + JSON.stringify(blacks));
    const srv = http.createServer((req, res) => {
      if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<video id=v src="/f.mp4" playsinline></video>'); }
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
      v.currentTime = 20; await new Promise((res) => { v.onseeked = res; setTimeout(res, 8000); });
      try { await v.play(); } catch (e) { meta.playErr = String(e); }
      const t0 = v.currentTime; await new Promise((res) => setTimeout(res, 2500)); meta.advanced = v.currentTime - t0;
      meta.audio = v.webkitAudioDecodedByteCount || 0; meta.muted = v.muted;
      v.pause(); return meta;
    });
    await b.close(); srv.close();
    ok(!r.err && r.h === hh, name + ': Chromium <video> loads ' + r.w + 'x' + r.h + ' (error ' + r.err + ')');
    ok(Math.abs(r.d - F.dur) < 0.2, name + ': Chromium reports ' + (r.d || 0).toFixed(2) + ' s');
    ok(r.advanced > 1.5 && !r.playErr, name + ': plays forward, unmuted (' + r.advanced.toFixed(2) + ' s in 2.5 s)');
    ok(r.audio > 0, name + ': audio track decoded in Chromium (' + r.audio + ' bytes)');
  }
  if (!films.length) console.log('(no rendered film found - measurement and playback checks skipped)');
  console.log(pass + ' PASS ' + fail + ' FAIL'); process.exit(fail ? 1 : 0);
})();
