const CACHE = 'snakelist-v8';
const PHOTO_STAMP = '0a92e42c56';
// December: the installed app's Christmas icon (build-site.py XMAS_ICONS; [start, end] ms = events/config.js xmas2026).
// Inside the window the app manifest's address is answered with the Christmas icons, outside it with the normal ones,
// so Chrome / Edge refresh the installed app's icon when they next check the manifest - nothing is deployed for it.
const XMAS = {"win": [1796083200000, 1798761600000], "icons": [{"src": "icon-192-xmas.png?v=808dc8cd", "sizes": "192x192", "type": "image/png", "purpose": "any"}, {"src": "icon-512-xmas.png?v=245b10f9", "sizes": "512x512", "type": "image/png", "purpose": "any"}, {"src": "icon-maskable-512-xmas.png?v=d8405d12", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]};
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
