// Scene: See the spot - real iNaturalist sightings on the map (Everglades), a sighting's card, then "See the spot":
// the place recreated in 3D from satellite imagery, land height and OpenStreetMap. Loading happens in real time off
// camera; the clips are recorded on the paused clock. Only a sighting whose photo is CC BY or CC0 is used (checked
// with the iNaturalist API), and never an obscured one. Clips: s10-spot (map + card) and s10b-spot (the 3D place).
const L = require('./lib');
const LAT = +(process.env.LAT || 25.39), LON = +(process.env.LON || -80.6);
(async () => {
  const b = await L.launch();
  const p = await L.openPage(b, { demo: true, clock: false });
  // v2: overpass-api.de does not answer through this sandbox's proxy (it hangs until the app's 16 s timeout); the app's own
  // second Overpass server (overpass.kumi.systems) does - so the first is refused at once and the app falls back to it.
  await p.ctx.route(/overpass-api\.de/, (r) => r.abort());
  p.on('requestfailed', (r) => { if (!/googlesyndication|doubleclick|google-analytics|googletagmanager|country\.is|overpass-api\.de/.test(r.url())) console.log('  [failed]', r.url().slice(0, 120)); });
  await L.go(p, 'index.html?tab=map', 'load');
  await p.waitForFunction(() => window.SL_MAP_GEO_DONE && window.__introDone, null, { timeout: 120000 });
  await p.evaluate(() => document.getElementById('globe-stage').scrollIntoView({ block: 'center' }));
  const box = () => p.evaluate(([la, lo]) => window.SL_FLY_BOX(lo - 0.3, lo + 0.3, la - 0.2, la + 0.2), [LAT, LON]);
  await box(); await p.waitForTimeout(800);
  await p.click('#sg-toggle'); await p.waitForTimeout(6000);
  await box(); await p.waitForTimeout(7000);
  const dots = (await p.evaluate(() => window.SL_SG_DEBUG())).dots.filter((d) => d.n === 1 || d.n == null);
  const vp = await p.evaluate(() => { const c = document.getElementById('globe').getBoundingClientRect(); return [c.width, c.height]; });
  const mid = dots.filter((d) => d.x > vp[0] * 0.15 && d.x < vp[0] * 0.85 && d.y > vp[1] * 0.25 && d.y < vp[1] * 0.85);
  const ids = mid.map((d) => d.id).filter((x) => /^\d+$/.test(String(x)));
  const info = await p.evaluate(async (ids) => {
    const out = [];
    for (let i = 0; i < ids.length; i += 100) {
      const r = await fetch('https://api.inaturalist.org/v1/observations?per_page=100&id=' + ids.slice(i, i + 100).join(','));
      out.push(...(await r.json()).results);
    }
    return out.map((o) => ({ id: o.id, obscured: !!(o.obscured || /obscured|private/.test((o.geoprivacy || '') + (o.taxon_geoprivacy || ''))), lic: o.photos && o.photos[0] && o.photos[0].license_code,
      name: o.taxon && o.taxon.preferred_common_name, faves: o.faves_count || 0, q: o.quality_grade }));
  }, ids);
  const good = info.filter((o) => !o.obscured && /^(cc-by|cc-by-sa|cc0)$/.test(o.lic || '')).sort((a, c) => c.faves - a.faves);
  console.log('dots', dots.length, 'mid', mid.length, 'api', info.length);
  console.log('candidates', JSON.stringify(good.slice(0, 6)));
  if (!good.length) { console.log('NO LICENSED SIGHTING - skip'); await b.close(); return; }
  const pick = mid.find((d) => String(d.id) === String((process.env.OBS || good[0].id)));
  console.log('PICK', JSON.stringify(info.find((o) => String(o.id) === String(pick.id))));
  // record on the paused clock: the map with the dots, the pointer goes to the dot, the card opens
  await p.clock.install({ time: await p.evaluate(() => Date.now()) });
  await L.freeze(p);
  await L.cursorInit(p);
  const g = await p.evaluate(() => { const c = document.getElementById('globe').getBoundingClientRect(); return [c.left, c.top]; });
  const rec = new L.Recorder('s10-spot');
  await L.cursorAt(p, g[0] + vp[0] * 0.8, g[1] + vp[1] * 0.85);
  await rec.hold(p, 0.5);
  const tx = g[0] + pick.x, ty = g[1] + pick.y;
  const n = Math.round(1.0 * L.FPS), s = await p.evaluate(() => window.__cur ? [window.__cur.x, window.__cur.y] : null) || [g[0] + vp[0] * 0.8, g[1] + vp[1] * 0.85];
  await rec.frames(p, n, async (i) => { const u = L.ease((i + 1) / n); await L.cursorAt(p, s[0] + (tx - s[0]) * u, s[1] + (ty - s[1]) * u); });
  await L.ripple(p); await L.hideCursor(p);
  await p.mouse.click(tx, ty);
  await p.clock.resume(); await p.waitForTimeout(4000);   // the sighting's photo loads (real time)
  await L.freeze(p);
  await rec.hold(p, 2.2);
  const sb = await p.locator('.sgv-spot').first().boundingBox();
  await L.cursorAt(p, sb.x + sb.width / 2 + 80, sb.y + sb.height / 2 + 90);
  await L.moveTo(p, rec, '.sgv-spot', 0.7); await L.ripple(p);
  await rec.hold(p, 0.3);
  console.log('s10 frames', rec.n);
  await L.hideCursor(p);
  await p.evaluate(() => document.querySelector('.sgv-spot').click());
  await p.clock.resume();
  await p.waitForFunction(() => window.__slSpot && document.querySelector('.sp3d-busy') && document.querySelector('.sp3d-busy').hidden, null, { timeout: 240000 }).catch(() => console.log('spot wait timed out'));
  await p.waitForTimeout(8000);
  console.log('spot', JSON.stringify(await p.evaluate(() => window.__slSpot)));
  await L.freeze(p);
  const rec2 = new L.Recorder('s10b-spot');
  const cv = await p.locator('.sl3d-ov canvas').first().boundingBox();
  const cx = cv.x + cv.width * 0.5, cy = cv.y + cv.height * 0.55;
  await rec2.hold(p, 0.6);
  await p.mouse.move(cx + 220, cy); await p.mouse.down();
  const m = Math.round(4.0 * L.FPS);
  await rec2.frames(p, m, async (i) => { await p.mouse.move(cx + 220 - 480 * L.ease((i + 1) / m), cy - 20 * L.ease((i + 1) / m)); });
  await p.mouse.up();
  await rec2.hold(p, 0.8);
  console.log('s10b frames', rec2.n);
  await b.close();
})();
