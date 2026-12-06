// Renders the Santa hat for every photo in tools/christmas/photo-hats.json (6 Dec 2026, v2: real 3D hats - see
// tools/christmas/hat-render.html) into tools/christmas/hats/<key>.webp and writes tools/christmas/hats/hats.json (each image's size
// and where its anchor - the middle of the brim's underside - lies in it). Needs the site served on 127.0.0.1:8990
// (python3 -m http.server 8990 --bind 127.0.0.1 in the repo) and Playwright's Chromium.
//   node tools/render_hats.mjs [key ...]      (no keys: all of them)
import fs from "fs"; import path from "path"; import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || "/opt/node22/lib/node_modules/playwright");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const P = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/christmas/photo-hats.json"), "utf8"));
const OUT = path.join(ROOT, "tools/christmas/hats"); fs.mkdirSync(OUT, { recursive: true });   // (copied to christmas/hats/ by tools/build-christmas.py)
const MAN = path.join(OUT, "hats.json"); const man = fs.existsSync(MAN) ? JSON.parse(fs.readFileSync(MAN, "utf8")) : {};
const only = process.argv.slice(2);
const D = 2.5; // the brim's width with its fur, in hat units
function photo(k) {
  if (k.startsWith("ui/")) return "/data/ui/" + k.slice(3) + ".jpg";
  const fs2 = fs.readdirSync(path.join(ROOT, "species-photos/hero")).filter(f => f.startsWith(k + "-") && /^\d+\.webp$/.test(f.slice(k.length + 1)));
  const w = fs2.map(f => +f.slice(k.length + 1).split(".")[0]).filter(n => n >= 1400).sort((a, b) => a - b)[0];
  return "/species-photos/hero/" + k + "-" + w + ".webp";
}
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pg = await b.newPage(); pg.on("pageerror", e => console.log("page error:", e.message));
await pg.goto("http://127.0.0.1:8990/tools/christmas/hat-render.html"); await pg.waitForFunction(() => window.ready, null, { timeout: 30000 });
for (const [k, e] of Object.entries(P)) {
  if (k.startsWith("_") || (only.length && !only.includes(k))) continue;
  const h = hash(k), env = await pg.evaluate(([u, x, y, w]) => samplePhoto(u, x, y, w), [photo(k), e.x, e.y, e.w]);
  const lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  const mix = (a, c, t) => a.map((v, i) => v * (1 - t) + c[i] * t);
  const hex = c => "#" + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("");
  // tint: the place's colour cast, gently (a hat in green leaf-light is a little green; in warm sun a little warm)
  const wl = lum(env.wide) || .3, cast = env.wide.map(v => Math.pow((v + .02) / (wl + .02), .15));
  // the brim's width on the page at its biggest (the cover photo is up to about 1920 px wide; a wall tile about 330 px)
  const big = (k.startsWith("ui/") ? 330 : 1920) * e.w * 1.6 * 1.4, ppu = Math.max(40, Math.min(240, Math.round(big / D)));
  const o = Object.assign({
    seed: h % 1000 + 1, yaw: e.yaw || 0, pitch: e.pitch == null ? 18 : e.pitch, roll: e.a || 0, flip: !!e.flip,
    height: 1.62 + (h % 7) * .035, droop: 1.15 + ((h >> 3) % 5) * .05, tipZ: -.15 - ((h >> 6) % 4) * .08,
    light: e.light || [-.45, .85, .6], tint: cast, sky: hex(mix([.85, .88, .92], env.above, .5)), ground: hex(mix([.35, .3, .26], env.head, .6)),
    exposure: e.exposure || (.85 + .3 * Math.min(1, wl * 2.2)), ppu, grain: e.grain == null ? 3 : e.grain, blur: e.blur || 0, shadow: e.shadow == null ? .5 : e.shadow
  }, e.render || {});
  const t = Date.now();
  const r = await pg.evaluate(o => renderHat(o), o);
  // webp keeps the soft fur edge (alpha) at a fraction of a png's size
  const webp = await pg.evaluate(async (png) => { const im = new Image(); im.src = png; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); return c.toDataURL("image/webp", .9); }, r.png);
  const file = k.replace("/", "-") + ".webp";
  fs.writeFileSync(path.join(OUT, file), Buffer.from(webp.split(",")[1], "base64"));
  // iw: the image's width as a multiple of the brim's width; ax, ay: the anchor, as parts of the image's width and height
  man[k] = { f: file, iw: +(r.w / (D * r.ppu)).toFixed(4), ar: +(r.h / r.w).toFixed(4), ax: +r.ax.toFixed(4), ay: +r.ay.toFixed(4) };
  console.log(k, r.w + "x" + r.h, Date.now() - t + " ms");
}
// the little hats on the species icons by the names (each species always wears the same one of these, picked from its id)
const MINIS = [{ yaw: 10, pitch: 16, height: 1.6, droop: 1.15 }, { yaw: 25, pitch: 22, height: 1.75, droop: 1.25 }, { yaw: 5, pitch: 12, height: 1.5, droop: 1.05 }, { yaw: 35, pitch: 18, height: 1.68, droop: 1.2, tipZ: -.4 }];
if (!only.length || only.includes("minis")) for (let i = 0; i < MINIS.length; i++) {
  const o = Object.assign({ seed: 100 + i, ppu: 36, roll: -6, grain: 0, shadow: 0, light: [-.45, .85, .6], exposure: 1.05 }, MINIS[i]);
  const r = await pg.evaluate(o => renderHat(o), o);
  const webp = await pg.evaluate(async (png) => { const im = new Image(); im.src = png; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); return c.toDataURL("image/webp", .92); }, r.png);
  const file = "mini-" + i + ".webp"; fs.writeFileSync(path.join(OUT, file), Buffer.from(webp.split(",")[1], "base64"));
  man["mini/" + i] = { f: file, iw: +(r.w / (D * r.ppu)).toFixed(4), ar: +(r.h / r.w).toFixed(4), ax: +r.ax.toFixed(4), ay: +r.ay.toFixed(4) };
  console.log("mini", i, r.w + "x" + r.h);
}
for (const k of Object.keys(man)) if (!k.startsWith("mini/") && !P[k]) delete man[k];   // (photos that no longer have a hat)
fs.writeFileSync(MAN, JSON.stringify(man, null, 1) + "\n");
await b.close();
