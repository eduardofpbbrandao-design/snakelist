// A static server that answers like GitHub Pages does (for loading/refresh measurements):
// gzip for text types, ETag + Last-Modified, "Cache-Control: max-age=600", 304 on If-None-Match / If-Modified-Since.
// (The `serve` package sends no Last-Modified/Cache-Control and ignores If-None-Match, so a reload re-downloads every photo there,
// which a reload of snakelist.com does not.)
//   node tools/perf/ghserve.js <port> [root=.]
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const PORT = +(process.argv[2] || 9201), ROOT = path.resolve(process.argv[3] || '.');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.wasm': 'application/wasm' };
const ZIP = /^(text\/|application\/(javascript|json|xml|manifest)|image\/svg)/;
const gzCache = new Map();
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.stat(f, (err, st) => {
    if (!err && st.isDirectory()) { f = path.join(f, 'index.html'); try { st = fs.statSync(f); } catch (e) { err = e; } }
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('not found'); }
    const type = TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream';
    const etag = '"' + st.size.toString(16) + '-' + Math.floor(st.mtimeMs).toString(16) + '"';
    const lm = st.mtime.toUTCString();
    const h = { 'Content-Type': type, 'ETag': etag, 'Last-Modified': lm, 'Cache-Control': 'max-age=600', 'Vary': 'Accept-Encoding', 'Access-Control-Allow-Origin': '*' };
    if (req.headers['if-none-match'] === etag || (!req.headers['if-none-match'] && req.headers['if-modified-since'] === lm)) { res.writeHead(304, h); return res.end(); }
    const gz = ZIP.test(type) && /gzip/.test(req.headers['accept-encoding'] || '');
    if (!gz) { h['Content-Length'] = st.size; res.writeHead(200, h); if (req.method === 'HEAD') return res.end(); return fs.createReadStream(f).pipe(res); }
    let buf = gzCache.get(f + etag);
    if (!buf) { buf = zlib.gzipSync(fs.readFileSync(f), { level: 6 }); gzCache.set(f + etag, buf); }
    h['Content-Encoding'] = 'gzip'; h['Content-Length'] = buf.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : buf);
  });
}).listen(PORT, '127.0.0.1', () => console.log('ghserve on', PORT, ROOT));
