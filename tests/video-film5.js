// Checks the v5 launch film project (tools/video/film5.json + cards5.js + mix5.py + capture/film5.js) and, when the
// rendered files exist, measures them (ffprobe / ffmpeg ebur128 / blackdetect / freezedetect) and plays them in
// Chromium: the <video> must load, report the film's size and length, play forward, and decode audio.
//   node tests/video-film5.js        (DIR=<folder with the v5 renders>, default the scratch v5 folder)
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), V = path.join(ROOT, 'tools', 'video');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };

const F = JSON.parse(fs.readFileSync(path.join(V, 'film5.json'), 'utf8'));
ok(F.dur >= 60 && F.dur <= 95, 'film length ' + F.dur + ' s is within 60-95 s');
const LIC = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'photo-licences.json'), 'utf8')).photos;
const lic = (id) => LIC.find((p) => p.species === id && p.kind === 'opening') || LIC.find((p) => p.species === id);
const credits = F.credits.map((c) => (Array.isArray(c) ? c.join(' ') : typeof c === 'object' ? Object.values(c).join(' ') : c)).join(' ');
for (const p of F.photos) {
  const L = lic(p.id);
  ok(L && L.status === 'allowed' && L.commercialOK && L.licenceLabel === p.licence, p.id + ' photo is allowed, ' + (L && L.licenceLabel));
  ok(L && L.author.toLowerCase() === p.author.toLowerCase(), p.id + ' author matches (' + p.author + ')');
  ok(credits.toLowerCase().includes(p.author.toLowerCase()), p.id + ' photographer is in the end credits');
}
for (const s of F.shots.filter((s) => s.kind === 'photo')) ok(s.credit === true && F.photos.some((p) => p.id === s.id), s.id + ' opening photo carries its on-screen credit');
// music: a new licensed track (not the v4 one), credited exactly as the composer asks
const M = F.music;
ok(M.title === 'Rites of Passage' && M.author === 'Scott Buckley' && M.licence === 'CC BY 4.0', 'music: Rites of Passage by Scott Buckley, CC BY 4.0');
ok(!/Our Story Begins/.test(JSON.stringify(F)), 'the old track is gone');
ok(['Rites of Passage', 'Scott Buckley', 'CC-BY 4.0', 'www.scottbuckley.com.au'].every((w) => credits.includes(w)), 'music attribution (as the composer words it) is in the end credits');
ok(Math.abs(F.lufs + 14) < 0.01, 'loudness target -14 LUFS');
ok(/Esri/.test(credits) && /Natural Earth/.test(credits), 'map / globe credits');
// story
const shots = F.shots.map((s) => s.id);
for (const want of ['title', 'find', 'page', 'heat', 'globe', 'sj-place', 'sj-map', 'quiz', 'td', 'next', 'end', 'credits']) ok(shots.includes(want), 'shot ' + want + ' is in the film');
ok(!F.shots.some((s) => /rattlesnake|crotalus/i.test(s.id + (s.src || ''))), 'no inaccurate Western Diamond-backed Rattlesnake model');
const nx = JSON.stringify(F.next);
ok(/Coming soon[^\]]*SnakeList Plus/.test(nx) && /In development[^\]]*Community sharing/.test(nx) && !/Available now[^\]]*Community/.test(nx), 'honest labels: Plus coming soon, Community sharing in development');
const cards = fs.readFileSync(path.join(V, 'cards5.js'), 'utf8');
ok(/SNAKELIST/.test(cards) && /DISCOVER\./.test(cards) && /EXPLORE\./.test(cards) && /REMEMBER\./.test(cards) && /snakelist\.com/.test(cards), 'end card: SNAKELIST / DISCOVER. EXPLORE. REMEMBER. / snakelist.com');
const nf = Math.round(F.dur * 30); let cover = 0; for (let i = 0; i < nf; i++) { const t = i / 30; if (F.shots.some((s) => s.t0 - 1e-6 <= t && t < s.t1)) cover++; }
ok(cover === nf, 'every frame belongs to a shot (' + cover + '/' + nf + ')');
const capKeys = new Set(Object.keys(F.captions).flatMap((k) => ['side-' + k, 'sider-' + k, 'low-' + k, 'top-' + k]).concat(Object.keys(F.lines).map((k) => 'line-' + k)).concat(F.chips.map((c) => 'chip-' + c.id)));
ok(F.captions_on.every((c) => capKeys.has(c.card) && c.t1 > c.t0), 'captions refer to defined cards');
ok(F.sfx.length <= 4 && F.sfx_db <= -24, 'at most a few quiet sound effects (' + F.sfx.length + ' at ' + F.sfx_db + ' dBFS)');
const text = JSON.stringify([F.lines, F.title_sub, F.captions, F.credits, F.next, F.chips]);
ok(!/Eduardo|Brand[aã]o|@/.test(text), 'no personal name or address in the film text');
ok(!fs.readdirSync(V).some((f) => /\.(mp4|webm|mov|wav|mp3)$/.test(f)), 'no rendered media or music file inside tools/video');

const DIR = process.env.DIR || '/tmp/claude-0/s/567477170536/scratchpad/video/v5/out/';
const films = [['master', 'snakelist-preview-v5-master-1080p.mp4', 1080], ['web', 'snakelist-preview-v5-web.mp4', 1080], ['app720', 'snakelist-preview-v5-app720.mp4', 720]]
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
    if (name === 'app720') ok(mb <= 11, 'app720: ' + mb.toFixed(2) + ' MB <= 11 MB');
    const head = fs.readFileSync(f).subarray(0, 64 * 1024).toString('latin1');
    ok(head.indexOf('moov') >= 0 && (head.indexOf('mdat') < 0 || head.indexOf('moov') < head.indexOf('mdat')), name + ': faststart (moov before mdat)');
    let I, TP;
    const ff = require('child_process').spawnSync('ffmpeg', ['-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const sum = ff.slice(ff.lastIndexOf('Summary:'));
    I = +(/I:\s*(-?[\d.]+) LUFS/.exec(sum) || [])[1]; TP = +(/Peak:\s*(-?[\d.]+) dBFS/.exec(sum) || [])[1];
    ok(Math.abs(I + 14) <= 1, name + ': integrated loudness ' + I + ' LUFS (target -14)');
    ok(TP <= -1, name + ': true peak ' + TP + ' dBTP (<= -1)');
    // black frames only at the fade in / fade out
    const bd = require('child_process').spawnSync('ffmpeg', ['-nostats', '-i', f, '-vf', 'blackdetect=d=0.1:pix_th=0.06', '-an', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const blacks = [...bd.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
    ok(blacks.every(([s, e]) => e <= F.fade_in + 0.2 || s >= F.dur - F.fade_out - 0.3), name + ': black only in the fade in/out ' + JSON.stringify(blacks));
    const fz = require('child_process').spawnSync('ffmpeg', ['-nostats', '-i', f, '-vf', 'freezedetect=n=0.002:d=1.5', '-an', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const freezes = [...fz.matchAll(/freeze_start: ([\d.]+)[\s\S]*?freeze_end: ([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
    ok(freezes.every(([s, e]) => s >= F.dur - 9 || e <= F.fade_in + 0.2), name + ': no frozen picture >= 1.5 s before the end cards ' + JSON.stringify(freezes));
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
