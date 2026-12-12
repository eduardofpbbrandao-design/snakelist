/* SnakeList events preview - artwork, drawn as SVG (no image files). The SnakeList S on the rewards is the page's
   own logo symbol (#mark-snake), so every reward carries the real mark. */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV) return;
  var uid = 0;
  function id(p) { return p + "-" + (++uid); }
  var M = EV.mark;
  /* the Santa hat on the S's head (written by tools/build-christmas.py from tools/christmas_art.py - edit it there) */
  var XHAT = /*XM-HAT*/"<g transform=\"translate(-5.5 -15.4) rotate(-14) scale(0.3800 0.3800)\"><g class=\"xm-hat\"><image href=\"data:image/webp;base64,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\" x=\"-80\" y=\"-106\" width=\"142\" height=\"136\" preserveAspectRatio=\"none\"/></g></g>"/*/XM-HAT*/;

  /* ---------------- event artwork (banner + countdown panel) ---------------- */
  function eventArt(theme) {
    var g = id("g");
    // Christmas: just SnakeList's own S (logo B's snake, in its real colours) wearing the Santa hat - the hat is the
    // same drawing as the Christmas preview's (tools/christmas_art.py, put in below by tools/build-christmas.py)
    if (theme === "xmas") return '<svg class="sl-ev-xmark" viewBox="-26 -24 162 172" aria-hidden="true"><use href="#mark-snake"></use>' +
      '<g class="sl-ev-xhat" transform="translate(88 34) rotate(6) translate(-24 0) scale(1.07) translate(24 0)">' + XHAT + "</g></svg>";
    // New Year: SnakeList's own S in a gold-and-silver party hat, two small gold / silver bursts and 2027
    if (theme === "newyear") return '<svg class="sl-ev-nymark" viewBox="-30 -46 170 196" aria-hidden="true"><defs><linearGradient id="' + g + '" x1="0" x2="1"><stop offset="0" stop-color="#E9CD87"/><stop offset="1" stop-color="#B08A3A"/></linearGradient></defs>' +
      [[-6, -14, "#D8B76A"], [124, -22, "#C9D3DE"]].map(function (f) {
        var s = ""; for (var a = 0; a < 10; a++) { var r = a * Math.PI / 5; s += '<line x1="' + (f[0] + Math.cos(r) * 6).toFixed(1) + '" y1="' + (f[1] + Math.sin(r) * 6).toFixed(1) + '" x2="' + (f[0] + Math.cos(r) * 17).toFixed(1) + '" y2="' + (f[1] + Math.sin(r) * 17).toFixed(1) + '" stroke="' + f[2] + '" stroke-width="4" stroke-linecap="round"/>'; }
        return s;
      }).join("") + '<use href="#mark-snake"></use>' +
      '<g transform="translate(84 26) rotate(14)"><path d="M-17 0L0-44 17 0Z" fill="url(#' + g + ')"/><path d="M-11.5-14.5L8-30M-6-29.5L4.5-38M-15.5-4.5L14.5-21" stroke="#FFF8ED" stroke-width="3.2" stroke-linecap="round" opacity=".85"/>' +
      '<ellipse cx="0" cy="0" rx="18.5" ry="4.6" fill="#C9D3DE"/><circle cx="0" cy="-45" r="6" fill="#FFF8ED"/></g>' +
      '<text x="56" y="146" font-family="Inter,sans-serif" font-weight="900" font-size="30" fill="#F3DC9C" text-anchor="middle">2027</text></svg>';
    if (theme === "halloween") return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="70" cy="28" r="18" fill="#f6e7b0"/><circle cx="62" cy="24" r="16" fill="#22123a"/>' +
      '<ellipse cx="44" cy="70" rx="30" ry="24" fill="#ff8a3c"/><path d="M44 46v-8q4-4 8-2" stroke="#3b7a2a" stroke-width="4" fill="none"/>' +
      '<path d="M30 64l7-6 7 6zM50 64l7-6 7 6z" fill="#3a1500"/><path d="M28 78q16 10 32 0l-4 4-4-3-4 4-4-4-4 4-4-3z" fill="#3a1500"/>' + M(66, 62, 28, ' opacity=".9"') + '</svg>';
    if (theme === "anniversary") return '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="18" y="52" width="64" height="34" rx="6" fill="#ff8fa3"/><rect x="18" y="52" width="64" height="10" rx="5" fill="#fff"/>' +
      '<rect x="47" y="32" width="6" height="20" rx="2" fill="#ffd56b"/><path d="M50 20q5 6 0 11q-5-5 0-11z" fill="#ff9a3c"/>' + M(30, 60, 40) + '<text x="50" y="98" font-family="Inter,sans-serif" font-weight="900" font-size="10" fill="#ffd56b" text-anchor="middle">21 AUG</text></svg>';
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="34" fill="#1d7a5a" stroke="#b9f27a" stroke-width="3"/>' +
      '<path d="M26 40q10-8 20 0t20 0M24 60q12 8 24 0t26 0" stroke="#b9f27a" stroke-width="3" fill="none" opacity=".6"/>' + M(28, 30, 44) + '<path d="M70 20q10 2 12 12q-10 0-12-12z" fill="#ffd166"/></svg>';
  }


  /* v6.99 (9 Dec 2026, one Christmas art style - docs/quality/xmas-v699.md): the wreath, the garland and the candy cane
     were a dashed ring, a thick green line with dots and a garland standing in for a cane. Now drawn the way the rest of
     the Christmas art is: soft rounded shapes, light from the upper left, matte colours, no outlines - a leafy wreath, a
     fluffy pine swag, a striped cane (a milk-snake wreath still has its banded snake, a python garland its little head). */
  function leafRing(cx, cy, r, c1, n) {
    var s = "", k, a, x, y, cols = [shade(c1, -.32), c1, shade(c1, .18)];
    for (k = 0; k < n; k++) {
      a = k / n * Math.PI * 2;
      [[r + 5.5, -34, 0], [r - 4.5, 34, 1], [r + .5, 8, 2]].forEach(function (L, i) {
        x = cx + Math.cos(a + i * .11) * L[0]; y = cy + Math.sin(a + i * .11) * L[0];
        s += '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="8.6" ry="4" transform="rotate(' + (a * 180 / Math.PI + 90 + L[1]).toFixed(0) + " " + x.toFixed(1) + " " + y.toFixed(1) + ')" fill="' + cols[(k + L[2]) % 3] + '"/>';
      });
    }
    return s;
  }
  function wreathArt(def, c1, c2) {
    var white = /^#?f{3,6}$/i.test(c2), berry = white ? "#B8303F" : c2, s = "", k, a;
    s += '<circle cx="50" cy="50" r="31" fill="none" stroke="' + shade(c1, -.55) + '" stroke-width="18" opacity=".55"/>';
    s += leafRing(50, 50, 30, c1, 22);
    // light from the upper left over the whole ring, shade lower right
    s += '<circle cx="50" cy="50" r="30" fill="none" stroke="url(#' + def._lg + ')" stroke-width="20"/>';
    if (/milk/.test(def.id || "")) {
      // the milk snake woven round it: cream, red and black bands, its head resting on the top
      s += '<path d="M76 34A30 30 0 1 1 52 20" stroke="#F1E6CC" stroke-width="7" fill="none" stroke-linecap="round"/>' +
        '<path d="M76 34A30 30 0 1 1 52 20" stroke="#C0303A" stroke-width="7" fill="none" stroke-dasharray="9 8"/>' +
        '<path d="M76 34A30 30 0 1 1 52 20" stroke="#1C1A18" stroke-width="7" fill="none" stroke-dasharray="1.6 6.7" stroke-dashoffset="-9"/>' +
        '<path d="M76 34A30 30 0 1 1 52 20" stroke="#fff" stroke-width="1.6" fill="none" opacity=".25" transform="translate(-1 -1.6)"/>' +
        '<path d="M50 21c2-6 9-9 15-7 5 2 6 7 2 9-5 2-11 1-17-2z" fill="#C0303A"/><path d="M56 15.6c3-1.2 6-1 8 .4" stroke="#1C1A18" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
        '<circle cx="62" cy="17.6" r="1.4" fill="#111"/><path d="M68 19l5 1" stroke="#B8303F" stroke-width="1"/>';
    }
    if (white) [[30, 24, 12], [50, 17, 14], [70, 24, 12], [20, 42, 8], [80, 42, 8]].forEach(function (q) {
      s += '<ellipse cx="' + q[0] + '" cy="' + q[1] + '" rx="' + q[2] / 2 + '" ry="2.6" fill="#F7FAF7" opacity=".9"/>'; });
    for (k = 0; k < 6; k++) {
      a = (k / 6 + .08) * Math.PI * 2;
      var bx = 50 + Math.cos(a) * 33, by = 50 + Math.sin(a) * 33;
      s += '<circle cx="' + (bx - 2.2).toFixed(1) + '" cy="' + by.toFixed(1) + '" r="2.7" fill="' + berry + '"/><circle cx="' + (bx + 1.6).toFixed(1) + '" cy="' + (by + 1.6).toFixed(1) + '" r="2.5" fill="' + shade(berry, -.2) + '"/>';
    }
    // the bow, cranberry velvet with a gold knot
    s += '<path d="M50 80c-6-7-17-9-18-3s9 8 18 3zM50 80c6-7 17-9 18-3s-9 8-18 3z" fill="#A3253A"/><path d="M50 80c-5-4-12-5-13-2" stroke="#D5606D" stroke-width="1.6" fill="none" opacity=".7"/>' +
      '<path d="M48 81l-7 15 6-2 3 5zM52 81l7 15-6-2-3 5z" fill="#86172B"/><circle cx="50" cy="80" r="4" fill="#C9A55A"/><circle cx="49" cy="79" r="1.4" fill="#F3E0A8"/>';
    return s;
  }
  function garlandArt(def, c1, c2) {
    var id = def.id || "", s = "", k, t;
    if (/cane/.test(id)) {   // a candy cane, striped in its two colours, a little snake's head on the hook
      var cane = "M38 92V40c0-16 10-26 22-26s20 9 20 22";
      return '<path d="' + cane + '" stroke="' + shade(c2, -.18) + '" stroke-width="13" fill="none" stroke-linecap="round"/>' +
        '<path d="' + cane + '" stroke="' + c2 + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
        '<path d="' + cane + '" stroke="' + c1 + '" stroke-width="11" fill="none" stroke-dasharray="6 7"/>' +
        '<path d="M35 90V41c0-14 9-23 20-24" stroke="#fff" stroke-width="2.4" fill="none" opacity=".45" stroke-linecap="round"/>' +
        '<ellipse cx="80" cy="40" rx="6.6" ry="5.4" fill="' + c1 + '"/><circle cx="82" cy="38.6" r="1.3" fill="#111"/>';
    }
    // a fluffy swag of pine, sagging from two hooks, with lights (or baubles) hanging along it
    var P = function (u) { var a = 1 - u; return [a * a * 6 + 2 * a * u * 50 + u * u * 94, a * a * 26 + 2 * a * u * 74 + u * u * 26]; };
    var pine = /python|tinsel/.test(id) ? c1 : "#2A6A47", tones = [shade(pine, -.35), pine, shade(pine, .2)];
    for (k = 0; k <= 26; k++) {
      t = k / 26; var q = P(t), q2 = P(Math.min(1, t + .02)), ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]) * 180 / Math.PI;
      [-48, 48, 0].forEach(function (o, i) {
        s += '<ellipse cx="' + q[0].toFixed(1) + '" cy="' + (q[1] + (i === 2 ? -1.5 : 0)).toFixed(1) + '" rx="7.5" ry="3.2" transform="rotate(' + (ang + o).toFixed(0) + " " + q[0].toFixed(1) + " " + q[1].toFixed(1) + ')" fill="' + tones[(k + i) % 3] + '"/>';
      });
    }
    [.18, .36, .5, .64, .82].forEach(function (u, i) {
      var q = P(u), col = i % 2 ? c2 : (/ice|tinsel/.test(id) ? c1 : "#C8364A");
      s += '<circle cx="' + q[0].toFixed(1) + '" cy="' + (q[1] + 8).toFixed(1) + '" r="7" fill="' + col + '" opacity=".22"/>' +
        '<circle cx="' + q[0].toFixed(1) + '" cy="' + (q[1] + 8).toFixed(1) + '" r="3.6" fill="' + col + '"/><circle cx="' + (q[0] - 1.1).toFixed(1) + '" cy="' + (q[1] + 6.8).toFixed(1) + '" r="1.1" fill="#fff" opacity=".6"/>';
    });
    if (/python/.test(id)) s += '<path d="M90 24c4-6 11-6 12-1s-5 7-11 5z" fill="' + c1 + '"/><circle cx="98" cy="22.6" r="1.3" fill="#111"/>';
    return s;
  }

  /* v6.99: the snake plushes were three stacked brown ovals with a dot for an eye ("a worm with eyes"). Now a soft toy
     snake that reads as a snake: two plump coils, the neck rising out of them to a proper head (a broad crown, a rounded
     snout, a friendly eye with a catchlight), its knitted scarf in the second colour wrapped round the neck. */
  function plushArt(c1, c2) {
    var dk = shade(c1, -.32), lt = shade(c1, .22), s = "";
    s += '<ellipse cx="50" cy="88" rx="34" ry="5" fill="#000" opacity=".2"/>';
    // the lower coil, then the upper coil (each a thick soft ring: shade, body, light along its top)
    [[50, 74, 31, 11, 15], [48, 60, 21, 8, 13]].forEach(function (r) {
      var e = '<ellipse cx="' + r[0] + '" cy="' + r[1] + '" rx="' + r[2] + '" ry="' + r[3] + '" fill="none" stroke-width="';
      s += e + r[4] + '" stroke="' + dk + '"/>' + e + (r[4] - 3) + '" stroke="' + c1 + '" transform="translate(0 -1.2)"/>' +
        '<path d="M' + (r[0] - r[2] * .85) + " " + (r[1] - r[3] * .9) + "Q" + r[0] + " " + (r[1] - r[3] * 1.9) + " " + (r[0] + r[2] * .85) + " " + (r[1] - r[3] * .9) + '" stroke="' + lt + '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>';
    });
    // the neck and head
    s += '<path d="M58 58C64 50 62 40 64 32" stroke="' + dk + '" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M57.5 57C63 49 61 40 63 32" stroke="' + c1 + '" stroke-width="10" fill="none" stroke-linecap="round"/>' +
      '<path d="M52 30c0-9 8-14 17-13 9 1 15 6 14 12-1 6-8 8-16 8-9 0-15-2-15-7z" fill="' + c1 + '"/>' +
      '<path d="M55 24c3-4 9-6 15-5" stroke="' + lt + '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>' +
      '<circle cx="72" cy="27" r="3.4" fill="#1a1410"/><circle cx="71" cy="25.8" r="1.2" fill="#fff"/>' +
      '<path d="M76 33.5c2 .6 4 .4 5.5-.8" stroke="' + dk + '" stroke-width="1.4" fill="none" stroke-linecap="round"/>';
    // the knitted scarf round the neck, its end hanging down
    s += '<path d="M54 44c5 3 12 3 16-1l1 6c-5 4-12 4-17 1z" fill="' + c2 + '"/><path d="M62 47l-3 14 6 1 2-14z" fill="' + shade(c2, -.18) + '"/>' +
      '<path d="M56 45.5l1 4M60 46.5l.6 4M64 46.6l.2 4M68 45.4l-.4 4" stroke="' + shade(c2, -.3) + '" stroke-width="1" opacity=".55"/>' +
      '<path d="M59.4 61l1 2.6M62.4 61.6l.6 2.6M65 61.8l.2 2.4" stroke="' + c2 + '" stroke-width="1.4" stroke-linecap="round"/>';
    return s;
  }
  /* ---------------- reward artwork ---------------- */
  function item(def, big) {
    var a = def.art || ["ornament", "#3f7d43", "#fff"], s = a[0], c1 = a[1], c2 = a[2], g = id("r"), h = id("h");
    var defs = '<defs><radialGradient id="' + g + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="' + c2 + '"/><stop offset=".35" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + shade(c1, -.35) + '"/></radialGradient>' +
      '<linearGradient id="' + h + '" x1="0" x2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + shade(c1, -.3) + '"/></linearGradient></defs>';
    var body = "";
    switch (s) {
      case "ornament": body = '<path d="M50 6v10" stroke="#a88a3a" stroke-width="2"/><rect x="42" y="14" width="16" height="9" rx="2" fill="#d8b24a"/><circle cx="50" cy="58" r="34" fill="url(#' + g + ')"/>' +
          '<path d="M18 52q32 14 64 0" stroke="' + c2 + '" stroke-width="4" fill="none" opacity=".75"/>' + M(32, 42, 36) + '<ellipse cx="38" cy="40" rx="7" ry="4" fill="#fff" opacity=".45" transform="rotate(-30 38 40)"/>'; break;
      case "sticker": body = '<circle cx="50" cy="52" r="40" fill="' + c2 + '" stroke="' + c1 + '" stroke-width="5"/>' + M(26, 34, 48) + '<path d="M44 26l14-14 12 18z" fill="' + c1 + '"/><circle cx="70" cy="30" r="5" fill="#fff"/><path d="M40 27q16-6 32 3" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>'; break;
      case "badge": body = '<path d="M50 6l36 14v26c0 24-16 38-36 48C30 84 14 70 14 46V20z" fill="url(#' + h + ')" stroke="' + c2 + '" stroke-width="3"/>' +
          '<path d="M30 40l10 6 10-6 10 6 10-6M30 56l10 6 10-6 10 6 10-6" stroke="' + c2 + '" stroke-width="2.5" fill="none" opacity=".7"/>' + M(34, 30, 32); break;
      case "garland": body = garlandArt(def, c1, c2); break;
      case "egg": body = '<path d="M50 8C30 8 18 40 18 60a32 30 0 0 0 64 0C82 40 70 8 50 8z" fill="url(#' + g + ')"/><path d="M28 56l8-6 8 6 8-6 8 6 8-6 8 6" stroke="' + c2 + '" stroke-width="2.5" fill="none" opacity=".7"/>' +
          '<ellipse cx="40" cy="30" rx="6" ry="10" fill="#fff" opacity=".4" transform="rotate(20 40 30)"/>'; break;
      case "bell": body = '<path d="M50 10c-4 0-6 3-6 6-14 4-20 16-20 32 0 14-6 20-10 26h72c-4-6-10-12-10-26 0-16-6-28-20-32 0-3-2-6-6-6z" fill="url(#' + g + ')"/>' +
          '<rect x="12" y="72" width="76" height="8" rx="4" fill="' + shade(c1, -.25) + '"/><circle cx="50" cy="86" r="7" fill="' + shade(c1, -.2) + '"/><path d="M28 30q-6 10-4 24" stroke="#fff" stroke-width="3" opacity=".5" fill="none"/>' +
          '<path d="M30 10q8 4 6 10M70 10q-8 4-6 10" stroke="' + c2 + '" stroke-width="3" fill="none"/>' + M(38, 38, 24, ' opacity=".9"'); break;
      case "notebook": body = '<rect x="18" y="8" width="64" height="84" rx="5" fill="url(#' + h + ')"/><rect x="18" y="8" width="10" height="84" fill="rgba(0,0,0,.25)"/>' +
          '<rect x="34" y="20" width="40" height="26" rx="3" fill="' + c2 + '"/>' + M(40, 22, 28) + '<path d="M18 86q20-8 32 0t32 0v6H18z" fill="#fff"/><circle cx="40" cy="64" r="2" fill="#fff"/><circle cx="60" cy="72" r="2" fill="#fff"/><circle cx="70" cy="58" r="2" fill="#fff"/>'; break;
      case "cookie": body = '<path d="M20 70q-8-30 20-44q20-10 34 4q14 14 2 30q8 20-14 22q-30 4-42-12z" fill="url(#' + g + ')"/>' +
          '<path d="M26 66q-4-22 16-34q16-8 28 4" stroke="#fff" stroke-width="3.5" stroke-dasharray="5 5" fill="none" stroke-linecap="round"/><path d="M70 30l10-8 4 6-8 6" fill="' + c1 + '"/>' +
          '<circle cx="74" cy="34" r="2.5" fill="#3a1d0a"/><path d="M42 50l6 6M56 46l-4 8" stroke="#c8323f" stroke-width="3" stroke-linecap="round"/>'; break;
      case "wreath": def = Object.assign({}, def, { _lg: id("wl") }); defs = defs.replace("</defs>", '<linearGradient id="' + def._lg + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>'); body = wreathArt(def, c1, c2); break;
      case "lantern": body = '<path d="M40 10h20l-2 8H42z" fill="' + c1 + '"/><path d="M50 2v8" stroke="' + c1 + '" stroke-width="3"/><rect x="30" y="18" width="40" height="58" rx="8" fill="' + c1 + '"/>' +
          '<rect x="36" y="24" width="28" height="46" rx="5" fill="' + c2 + '" opacity=".95"/><circle cx="50" cy="50" r="22" fill="' + c2 + '" opacity=".25"/>' + M(38, 36, 24) + '<rect x="26" y="76" width="48" height="8" rx="3" fill="' + c1 + '"/>'; break;
      case "gem": body = '<path d="M30 14h40l18 22-38 56L12 36z" fill="url(#' + g + ')"/><path d="M12 36h76M30 14l10 22 10-22 10 22 10-22M40 36l10 56 10-56" stroke="' + c2 + '" stroke-width="1.6" fill="none" opacity=".8"/>' +
          (def.glow ? '<circle cx="50" cy="48" r="40" fill="' + c2 + '" opacity=".18"/>' : "") + '<path d="M36 22l-8 12" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>'; break;
      case "stocking": body = '<path d="M34 8h32v50q0 6 6 10l8 6q6 6 0 14-6 8-16 4L36 76q-6-4-4-12z" fill="url(#' + h + ')"/><rect x="30" y="6" width="40" height="16" rx="5" fill="' + c2 + '"/>' +
          '<path d="M42 30q6 8 0 16t0 16" stroke="' + c2 + '" stroke-width="4" fill="none" opacity=".85" stroke-linecap="round"/><path d="M48 4q10-8 12 4" stroke="#c9b28a" stroke-width="3" fill="none"/>'; break;
      case "globe": body = '<rect x="26" y="78" width="48" height="14" rx="4" fill="#6e4628"/><circle cx="50" cy="48" r="34" fill="' + c1 + '" opacity=".55"/><circle cx="50" cy="48" r="34" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/>' +
          '<path d="M20 64q30-12 60 0v10H20z" fill="#fff"/>' + M(36, 46, 28) + '<path d="M30 30l2 2M60 24l2 2M70 44l2 2M40 22l2 2" stroke="#fff" stroke-width="3" stroke-linecap="round"/><ellipse cx="36" cy="30" rx="6" ry="10" fill="#fff" opacity=".3" transform="rotate(30 36 30)"/>'; break;
      case "frame": body = '<rect x="10" y="10" width="80" height="80" rx="16" fill="url(#' + h + ')"/><rect x="22" y="22" width="56" height="56" rx="10" fill="' + c2 + '" opacity=".9"/>' + M(30, 30, 40) +
          '<path d="M14 26l6-6M80 14l6 6M14 80l6 6M80 86l6-6" stroke="' + c2 + '" stroke-width="3" stroke-linecap="round"/>'; break;
      case "bow": body = '<path d="M50 50C30 26 12 28 14 44s20 18 36 6zM50 50C70 26 88 28 86 44s-20 18-36 6z" fill="url(#' + h + ')"/><path d="M50 50l-18 40 10-4 6 8zM50 50l18 40-10-4-6 8z" fill="' + c1 + '"/>' +
          '<path d="M20 40q14 6 28 10M80 40q-14 6-28 10" stroke="' + c2 + '" stroke-width="3" fill="none" opacity=".8"/><circle cx="50" cy="50" r="8" fill="' + shade(c1, -.25) + '"/>'; break;
      case "plush": body = plushArt(c1, c2); break;
      case "star": body = '<path d="M50 6l12 28 30 3-23 20 7 30-26-16-26 16 7-30L8 37l30-3z" fill="url(#' + h + ')" stroke="' + c2 + '" stroke-width="2"/>' + M(36, 38, 28) +
          '<path d="M50 6l12 28 30 3" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/>'; break;
      case "moon": body = '<circle cx="50" cy="50" r="40" fill="' + c2 + '"/><circle cx="50" cy="50" r="26" fill="' + c1 + '"/><circle cx="42" cy="44" r="4" fill="' + shade(c1, -.12) + '"/><circle cx="58" cy="58" r="6" fill="' + shade(c1, -.12) + '"/>' +
          '<circle cx="50" cy="50" r="34" fill="none" stroke="#3f9b4a" stroke-width="6" stroke-dasharray="190 24"/><path d="M76 30q8-2 6 6" stroke="#3f9b4a" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="80" cy="30" r="1.6" fill="#111"/>'; break;
      case "tree": body = '<path d="M50 8 76 46H64l18 24H18l18-24H24z" fill="url(#' + h + ')"/><rect x="44" y="70" width="12" height="14" fill="#6e4628"/><path d="M50 2l2.5 5 5.5.5-4 3.5 1 5.5-5-3-5 3 1-5.5-4-3.5 5.5-.5z" fill="#fff6c8"/>' +
          '<circle cx="40" cy="54" r="3" fill="#fff6c8"/><circle cx="60" cy="60" r="3" fill="#fff6c8"/><circle cx="52" cy="38" r="2.6" fill="#fff6c8"/>'; break;
      case "aurora": body = '<rect x="6" y="10" width="88" height="80" rx="10" fill="#0b1630"/><path d="M6 50q22-30 44-10t44-20v30q-22 20-44 0T6 70z" fill="' + c1 + '" opacity=".6"/><path d="M6 40q30-26 60-6t28-10v14q-20 16-44 4T6 56z" fill="' + c2 + '" opacity=".5"/>' +
          '<path d="M6 80l20-14 14 10 20-16 34 20v10H6z" fill="#e8f3ff"/>'; break;
      case "fire": body = '<rect x="10" y="22" width="80" height="70" rx="4" fill="' + c2 + '"/><rect x="22" y="38" width="56" height="54" rx="3" fill="#1b0d06"/><path d="M50 50q12 12 8 26q-4 10-8 10t-8-10q-4-14 8-26z" fill="' + c1 + '"/>' +
          '<path d="M50 62q6 6 4 14q-2 6-4 6t-4-6q-2-8 4-14z" fill="#ffd56b"/><rect x="6" y="16" width="88" height="10" rx="3" fill="#a0603a"/>'; break;
      case "snow": body = '<rect x="6" y="6" width="88" height="88" rx="12" fill="' + c2 + '" opacity=".35"/>' + [[30, 30], [66, 24], [48, 52], [24, 70], [74, 66]].map(function (p) {
          return '<g stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M' + p[0] + ' ' + (p[1] - 8) + 'v16M' + (p[0] - 7) + ' ' + (p[1] - 4) + 'l14 8M' + (p[0] - 7) + ' ' + (p[1] + 4) + 'l14-8"/></g>'; }).join(""); break;
      default: body = '<circle cx="50" cy="50" r="38" fill="url(#' + g + ')"/>' + M(30, 32, 40);
    }
    return '<svg viewBox="0 0 100 100" role="img" aria-label="' + EV.esc(def.name || "") + '"' + (big ? ' class="big"' : "") + ">" + defs + body + "</svg>";
  }
  function shade(hex, f) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
    var n = parseInt(m[1], 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    var t = f < 0 ? 0 : 255, p = Math.abs(f);
    return "#" + [r, g, b].map(function (c) { return ("0" + Math.round((t - c) * p + c).toString(16)).slice(-2); }).join("");
  }

  /* ---------------- The Legendary Christmas Serpent ----------------
     A real 3D model, rendered once per size and kept as an image: a python-shaped snake (built on the anatomy of the
     green tree python / emerald tree boa - the classic resting coil over itself) in emerald with metallic gold.
       geometry  a spine in 3D: a two-turn coil resting on the ground (each turn stacked a little higher and further
                 in, never passing through another), a neck rising out of the middle in a natural S-curve, the head
                 raised and turned to face the viewer; the tail tip visible on the outside of the coil.
                 The body is a tube of elliptical rings along that spine (rotation-minimising frames), thickness
                 tapering from the neck to a fine tail tip; the head is its own shape on the same rings: broad
                 temples over the jaw muscles, narrowing to a rounded, slightly flattened snout.
       scales    every quad of the mesh is one scale: staggered rows on the back and flanks (overlapping, each with
                 its own lit edge and shaded rim, so they read as keeled scales and not paint), wide ventral scutes
                 underneath, large plates on the crown of the head, lip (labial) scales with the python's heat pits.
       face      eyes with an iris, a vertical slit pupil, a corneal highlight and the brow ridge above, nostrils at
                 the snout tip, the mouth line from the snout to the angle of the jaw.
       lighting  soft key light from the upper left, a cool fill, a golden rim light from behind and per-scale
                 specular gloss (metallic on the gold), all depth-sorted - so it looks right with every effect off.
       LOD       "s" (icons), "m" (panels, the Cabin) and "l" (the reveal); each is rendered once and cached.
     The tongue flick, slow breathing and a restrained glint are tiny CSS effects on top (none with reduce-motion). */
  var SERP = {};
  function serpentModel(lod) {
    if (SERP[lod]) return SERP[lod];
    var px = lod === "s" ? 200 : lod === "l" ? 760 : 420, M = lod === "s" ? 150 : lod === "l" ? 460 : 300, K = lod === "s" ? 12 : lod === "l" ? 24 : 18;
    var cv = document.createElement("canvas"); cv.width = cv.height = px;
    var x = cv.getContext && cv.getContext("2d"); if (!x) return (SERP[lod] = { url: "", tip: [100, 60] });
    function v(a, b, c) { return [a, b, c]; }
    function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
    function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function nrm(a) { var l = Math.sqrt(dot(a, a)) || 1; return mul(a, 1 / l); }
    // 1. the spine: the coil (tail on the outside, spiralling in and up), then the neck and head
    var pts = [], i, BR = .125, HW = .195;   // v6.99: a bolder head and a fuller neck - it read as "a worm with eyes"
    var turns = 2.3, R0 = 1, R1 = .5, th0 = 2.85;
    for (i = 0; i <= 400; i++) {
      var u = i / 400, th = th0 + u * turns * Math.PI * 2, r = R0 + (R1 - R0) * u;
      var y = BR * .92 + Math.max(0, u * turns - .55) * .15 + (u < .08 ? -.07 * (1 - u / .08) : 0);
      pts.push(v(Math.cos(th) * r, y, Math.sin(th) * r));
    }
    var e0 = pts[pts.length - 1], e1 = pts[pts.length - 2], t0 = nrm(sub(e0, e1));
    // the neck rises out of the coil and bends forward, so the head is held level and turned three-quarters to the
    // viewer; the curve arrives at the head ALONG the head's own direction (no kink, nothing sticking out behind it)
    var hd = nrm(v(-.74, -.14, .66)), HL = .64, hStart = v(e0[0] + hd[0] * .26, 1, e0[2] + hd[2] * .26);
    var c1 = add(e0, add(mul(t0, .18), v(0, .45, 0))), c2 = add(sub(hStart, mul(hd, .3)), v(0, -.06, 0));
    for (i = 1; i <= 140; i++) {
      var s = i / 140, a = 1 - s;
      pts.push(add(add(mul(e0, a * a * a), mul(c1, 3 * a * a * s)), add(mul(c2, 3 * a * s * s), mul(hStart, s * s * s))));
    }
    for (i = 1; i <= 40; i++) pts.push(add(hStart, mul(hd, HL * i / 40)));
    // resample by arc length
    var acc = [0]; for (i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.sqrt(dot(sub(pts[i], pts[i - 1]), sub(pts[i], pts[i - 1]))));
    var LEN = acc[acc.length - 1], headFrom = 1 - HL / LEN, sp = [], j = 0;
    // more rings on the head (where the detail is)
    function tAt(k) { var q = k / (M - 1), h = .84; return q < h ? q / h * headFrom : headFrom + (q - h) / (1 - h) * (1 - headFrom); }
    for (var k = 0; k < M; k++) {
      var want = tAt(k) * LEN; while (j < acc.length - 2 && acc[j + 1] < want) j++;
      var f = (want - acc[j]) / ((acc[j + 1] - acc[j]) || 1); sp.push({ p: add(pts[j], mul(sub(pts[j + 1], pts[j]), f)), t: tAt(k) });
    }
    // 2. frames (rotation-minimising, starting with the back facing up)
    for (k = 0; k < M; k++) { var pa = sp[Math.max(0, k - 1)].p, pb = sp[Math.min(M - 1, k + 1)].p; sp[k].T = nrm(sub(pb, pa)); }
    var Nn = nrm(cross(cross(sp[0].T, v(0, 1, 0)), sp[0].T));
    for (k = 0; k < M; k++) { var T = sp[k].T; Nn = nrm(sub(Nn, mul(T, dot(Nn, T)))); sp[k].N = Nn; sp[k].B = cross(T, Nn); }
    // the neck and head: the head is held level with its crown up. The twist that needs is spread smoothly along the
    // whole neck (the smallest turn that gets there), so the back stays the back - no belly showing on the neck
    var kH = M - 1; while (kH > 0 && sp[kH - 1].t >= headFrom) kH--;
    var Th = sp[kH].T, upH = nrm(sub(v(0, 1, 0), mul(Th, Th[1]))), twist = Math.atan2(dot(cross(sp[kH].N, upH), Th), dot(sp[kH].N, upH));
    var nkFrom = headFrom - (1 - headFrom) * 2.6;
    function rot(a, T, ang) { return add(mul(a, Math.cos(ang)), add(mul(cross(T, a), Math.sin(ang)), mul(T, dot(T, a) * (1 - Math.cos(ang))))); }
    for (k = 0; k < M; k++) {
      var w = Math.min(1, Math.max(0, (sp[k].t - nkFrom) / (headFrom - nkFrom)));
      w = w * w * (3 - 2 * w);
      if (w > 0) { sp[k].N = nrm(rot(sp[k].N, sp[k].T, twist * w)); sp[k].B = nrm(cross(sp[k].T, sp[k].N)); }
    }
    // 3. the profile: half-width (sideways), and half-height above and below the spine, of each ring
    function sm(e0, e1, x0) { var q = Math.min(1, Math.max(0, (x0 - e0) / (e1 - e0))); return q * q * (3 - 2 * q); }
    var NECK = .84;
    function prof(t) {
      var hw;
      // a long, fine tail; the heavy middle of the body; a slim neck - the head is clearly wider than the neck
      if (t < .32) hw = BR * (.03 + .97 * Math.pow(t / .32, .8));
      else hw = BR * (1 + .06 * Math.sin((t - .32) / (headFrom - .32) * Math.PI));
      hw *= 1 - (1 - NECK) * sm(headFrom - .1, headFrom - .015, t);
      var top = hw * .9, bot = hw * .9;
      if (t >= headFrom - .015) {
        var q = Math.max(0, (t - headFrom) / (1 - headFrom));    // 0 at the back of the head .. 1 at the snout
        // the python's head: broad temples over the jaw muscles, then a long, straight-sided taper to a rounded snout
        var n0 = NECK * BR / HW, wid = q < .3 ? n0 + (1 - n0) * Math.sin(q / .3 * Math.PI / 2) : 1 - .55 * Math.pow((q - .3) / .62, 1.15);
        if (q > .92) wid = .45 * Math.sqrt(Math.max(0, 1 - Math.pow((q - .92) / .08, 2)));
        var hwH = HW * Math.max(.02, wid), blend = sm(headFrom - .015, headFrom + .03, t);
        hw = hw * (1 - blend) + hwH * blend;
        // a flat crown, a deep jaw at the back of the head that thins towards the chin
        top = hw * (.6 - .1 * q); bot = hw * (.78 - .28 * q);
        top = hw * .9 * (1 - blend) + top * blend; bot = hw * .9 * (1 - blend) + bot * blend;
      }
      return [Math.max(hw, .004), Math.max(top, .003), Math.max(bot, .003)];
    }
    // 4. the camera: three-quarter view, a little from above
    var az = -.32, el = .34, ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    function cam(p) { var x1 = p[0] * ca - p[2] * sa, z1 = p[0] * sa + p[2] * ca; return [x1, p[1] * ce - z1 * se, p[1] * se + z1 * ce]; }
    var VIEW = v(0, 0, 1);
    function ringPt(k, ph, lift) {
      var pr = prof(sp[k].t), cs = Math.cos(ph), sn = Math.sin(ph), hh = cs >= 0 ? pr[1] : pr[2], l = lift || 1;
      return { P: add(sp[k].p, add(mul(sp[k].N, cs * hh * l), mul(sp[k].B, sn * pr[0] * l))), n: nrm(add(mul(sp[k].N, cs / hh), mul(sp[k].B, sn / pr[0]))), w: pr[0] };
    }
    // rings of vertices (staggered every other ring: overlapping scale rows)
    var rings = [];
    for (k = 0; k < M; k++) {
      var ring = [], off = (k % 2) * .5;
      for (var m = 0; m <= K; m++) {
        var ph = (m + off) / K * Math.PI * 2, rp = ringPt(k, ph);
        ring.push({ c: cam(rp.P), n: cam(rp.n), ph: ph });
      }
      rings.push(ring);
    }
    // 5. fit to the canvas
    var mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
    rings.forEach(function (rg) { rg.forEach(function (q) { mnx = Math.min(mnx, q.c[0]); mxx = Math.max(mxx, q.c[0]); mny = Math.min(mny, -q.c[1]); mxy = Math.max(mxy, -q.c[1]); }); });
    var sc = px * .86 / Math.max(mxx - mnx, mxy - mny), ox = px / 2 - (mnx + mxx) / 2 * sc, oy = px * .54 - (mny + mxy) / 2 * sc;
    function scr(c) { return [ox + c[0] * sc, oy - c[1] * sc]; }
    // 6. lights
    var Lk = nrm(v(-.55, .7, .55)), Lf = nrm(v(.7, .2, .4)), Lr = nrm(v(.2, .5, -.9)), H = nrm(add(Lk, VIEW));
    function mix(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    var EM = [12, 128, 78], EMD = [5, 64, 40], EML = [40, 170, 104], GOLD = [228, 182, 62], GOLDL = [255, 226, 140], BELLY = [240, 206, 120], LIP = [246, 230, 176];
    function hash(a, b) { var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
    // the rings of each gold crossband (a band every BAND rings, edged by darker emerald), from the neck to near the tail tip
    var kHead = 0; while (kHead < M - 1 && sp[kHead].t < headFrom) kHead++;
    var BAND = Math.round(M / 24), BW = Math.max(2, Math.round(BAND * .16));
    function band(k) { if (k < BAND * 1.5 || k > kHead - BAND * .9) return -1; var r = (kHead - k) % BAND; return r < BW ? 1 : r === BW || r === BAND - 1 ? 0 : -1; }
    // base colour of the scale at ring k, around-angle ph (0 = top of the back, pi = belly)
    function base(k, mi, ph) {
      var t = sp[k].t, d = Math.abs(((ph + Math.PI) % (Math.PI * 2)) - Math.PI), q = (t - headFrom) / (1 - headFrom);
      if (t >= headFrom - .004) {
        if (d > 2.05) return { c: LIP, metal: .2, belly: 1 };                                    // pale chin and throat
        if (d > 1.72) return { c: mix(LIP, GOLD, .25), metal: .3, lip: 1 };                       // the labial (lip) scales
        // the crown: large plates, emerald with gold edges; the snout darker, a gold mask through the eye
        if (d > 1.15 && d < 1.45 && q > .18 && q < .7) return { c: mix(EMD, EM, .25), metal: .1 };
        return { c: mix(EMD, EML, .25 + q * .45), metal: .2, plate: 1 };
      }
      if (d > 2.42) return { c: mix(BELLY, [206, 160, 70], .25 + .3 * Math.max(0, 1 - (d - 2.42) / .7)), metal: .45, belly: 1 };  // the wide ventral scutes
      var bd = band(k);
      if (bd === 1 && d < 2.2) return { c: mix(GOLD, GOLDL, Math.max(0, 1 - d) * .35), metal: 1 };      // gold crossbands
      if (bd === 0 && d < 2.2) return { c: EMD, metal: .1 };                                          // their dark edges
      // a fine gold line along the spine (gold-tipped vertebral scales) between the bands
      if (d < .14 && k > BAND && k < kHead - 4 && k % 3 === 0) return { c: mix(GOLD, EM, .35), metal: .8 };
      var dark = d > 1.9 ? .3 : 0, lite = d < .9 ? .12 : 0;
      return { c: mix(mix(mix(EM, EML, lite + hash(mi, k) * .2), EMD, dark), [12, 120, 70], 0), metal: .15 };
    }
    function shade(b, n) {
      var nd = Math.max(0, dot(n, Lk)), fd = Math.max(0, dot(n, Lf)) * .35, rim = Math.pow(1 - Math.max(0, n[2]), 2.6) * Math.max(0, dot(n, Lr) + .35);
      var spec = Math.pow(Math.max(0, dot(n, H)), b.metal > .5 ? 16 : 36) * (b.metal > .5 ? 1.15 : .5);
      var amb = .3 + .12 * n[1];
      var c = [0, 1, 2].map(function (i) {
        var lit = b.c[i] * (amb + nd * .82 + fd) + (b.metal > .5 ? b.c[i] : 255) * spec * (b.metal > .5 ? .9 : .5) + 230 * rim * .5 * (i === 2 ? .5 : i === 1 ? .85 : 1);
        return Math.max(0, Math.min(255, Math.round(lit)));
      });
      return c;
    }
    // 7. the quads (one per scale), back-face culled and painted far to near
    var quads = [];
    for (k = 0; k < M - 1; k++) for (m = 0; m < K; m++) {
      var a0 = rings[k][m], a1 = rings[k][m + 1], b0 = rings[k + 1][m], b1 = rings[k + 1][m + 1];
      var nn = nrm(add(add(a0.n, a1.n), add(b0.n, b1.n)));
      if (nn[2] < -.2) continue;
      quads.push({ z: (a0.c[2] + a1.c[2] + b0.c[2] + b1.c[2]) / 4, p: [scr(a0.c), scr(a1.c), scr(b1.c), scr(b0.c)], n: nn, k: k, m: m, ph: (a0.ph + a1.ph) / 2 });
    }
    quads.sort(function (p, q) { return p.z - q.z; });
    // the shadow on the ground
    var g0 = scr(cam(v(-.05, 0, .05))), gr = x.createRadialGradient(g0[0], g0[1], 0, g0[0], g0[1], sc * 1.4);
    gr.addColorStop(0, "rgba(0,0,0,.45)"); gr.addColorStop(.7, "rgba(0,0,0,.18)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    x.save(); x.translate(g0[0], g0[1]); x.scale(1, .42); x.translate(-g0[0], -g0[1]); x.fillStyle = gr; x.beginPath(); x.arc(g0[0], g0[1], sc * 1.4, 0, 7); x.fill(); x.restore();
    var lw = Math.max(.35, px / 900);
    x.lineJoin = "round";
    function rgb(c, a) { return a == null ? "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")" : "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
    quads.forEach(function (q) {
      var b = base(q.k, q.m, q.ph), c = shade(b, q.n), p = q.p;
      x.beginPath(); x.moveTo(p[0][0], p[0][1]); x.lineTo(p[1][0], p[1][1]); x.lineTo(p[2][0], p[2][1]); x.lineTo(p[3][0], p[3][1]); x.closePath();
      // each scale is lighter at its free (tail-side) edge and shaded where it tucks under the next: real overlap
      if (px > 300 && !b.belly) {
        var m0 = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], m1 = [(p[2][0] + p[3][0]) / 2, (p[2][1] + p[3][1]) / 2];
        var lg = x.createLinearGradient(m1[0], m1[1], m0[0], m0[1]);
        lg.addColorStop(0, rgb(c.map(function (v0) { return Math.round(v0 * .62); })));
        lg.addColorStop(.55, rgb(c)); lg.addColorStop(1, rgb(c.map(function (v0) { return Math.min(255, Math.round(v0 * 1.12 + 8)); })));
        x.fillStyle = lg;
      } else x.fillStyle = rgb(c);
      x.fill();
      // the scale's own rim: dark where it overlaps; on the emerald body the edges catch a little gold
      var edge = b.metal > .5 && !b.belly ? [70, 48, 8] : b.belly ? c.map(function (v0) { return Math.round(v0 * .5); }) : [8, 40, 24];
      if (b.belly) { x.beginPath(); x.moveTo(p[0][0], p[0][1]); x.lineTo(p[1][0], p[1][1]); x.strokeStyle = rgb(edge, .7); x.lineWidth = lw * 1.4; x.stroke(); }   // scutes: only the edges across the body
      else { x.strokeStyle = rgb(edge, b.plate || b.lip ? .3 : .75); x.lineWidth = lw * (b.plate ? .7 : 1); x.stroke(); }
      if (px > 300 && !b.belly && !b.lip && q.n[2] > .3 && b.metal < .5) {
        // a thin gold glint along the free edge of the lit scales
        x.beginPath(); x.moveTo(p[0][0] * .8 + p[3][0] * .2, p[0][1] * .8 + p[3][1] * .2); x.lineTo(p[1][0] * .8 + p[2][0] * .2, p[1][1] * .8 + p[2][1] * .2);
        x.strokeStyle = "rgba(240,206,110," + (.08 + .3 * Math.pow(Math.max(0, dot(q.n, H)), 3)) + ")"; x.lineWidth = lw * 1.1; x.stroke();
      }
    });
    // 8. the face, on the head's surface (only the parts that face the viewer)
    function surf(t, ph, lift) {
      var kk = 0; while (kk < M - 1 && sp[kk].t < t) kk++;
      var rp = ringPt(kk, ph, lift);
      return { s: scr(cam(rp.P)), n: cam(rp.n), w: rp.w * sc };
    }
    function hT(q) { return headFrom + q * (1 - headFrom); }
    function path(list, close) { x.beginPath(); list.forEach(function (s0, ii) { if (ii) x.lineTo(s0.s[0], s0.s[1]); else x.moveTo(s0.s[0], s0.s[1]); }); if (close) x.closePath(); }
    // the crown plates: a pair of internasals and prefrontals on the snout, the frontal between the eyes, parietals behind
    (function () {
      var plates = [[.8, .93, 0, .42], [.66, .8, 0, .52], [.4, .64, -.22, .22], [.2, .4, 0, .5]];
      plates.forEach(function (pl) {
        [pl[2] === 0 ? [-1, 1] : [0]].forEach(function (sides) {
          sides.forEach(function (sd) {
            var a = sd === 0 ? pl[2] : sd < 0 ? -pl[3] : 0, bph = sd === 0 ? pl[3] : sd < 0 ? 0 : pl[3];
            var poly = [surf(hT(pl[0]), a, 1.01), surf(hT(pl[0]), bph, 1.01), surf(hT(pl[1]), bph * .85, 1.01), surf(hT(pl[1]), a * .85, 1.01)];
            if ((poly[0].n[2] + poly[2].n[2]) < 0) return;
            path(poly, true); x.strokeStyle = "rgba(4,40,22,.7)"; x.lineWidth = lw * 2; x.stroke();
            x.strokeStyle = "rgba(240,200,90,.7)"; x.lineWidth = lw * .9; x.stroke();
          });
        });
      });
    })();
    // the lip scales (labials): a row of plates along the upper jaw, with the python's heat pits; the mouth line below
    [-1, 1].forEach(function (side) {
      var top = [], line = [], A = Math.PI / 2 * side;
      for (var q = .1; q <= .97; q += .02) { line.push(surf(hT(q), A + side * 1.2)); top.push(surf(hT(q), A + side * .78)); }
      if (line[Math.floor(line.length / 2)].n[2] < 0) return;
      path(line); x.strokeStyle = "rgba(18,26,14,.9)"; x.lineWidth = lw * 2.4; x.lineCap = "round"; x.stroke();
      path(top); x.strokeStyle = "rgba(60,44,10,.55)"; x.lineWidth = lw * 1.2; x.stroke();
      for (var n0 = 0; n0 < line.length; n0 += 3) {
        var a0 = line[n0], b0 = top[n0]; if (a0.n[2] < .05) continue;
        x.beginPath(); x.moveTo(a0.s[0], a0.s[1]); x.lineTo(b0.s[0], b0.s[1]); x.strokeStyle = "rgba(60,44,10,.6)"; x.lineWidth = lw; x.stroke();
        if (n0 > line.length * .45 && n0 < line.length * .9) {
          var cx0 = (a0.s[0] * .55 + b0.s[0] * .45), cy0 = (a0.s[1] * .55 + b0.s[1] * .45);
          x.fillStyle = "rgba(30,24,10,.75)"; x.beginPath(); x.ellipse(cx0 + (line[Math.min(line.length - 1, n0 + 1)].s[0] - a0.s[0]) * .5, cy0, a0.w * .05, a0.w * .03, 0, 0, 7); x.fill();
        }
      }
    });
    // nostrils, on the sides of the snout tip
    [-1, 1].forEach(function (side) { var s0 = surf(hT(.94), side * .95); if (s0.n[2] < .05) return; x.fillStyle = "#0b1a10"; x.beginPath(); x.ellipse(s0.s[0], s0.s[1], s0.w * .2, s0.w * .12, -.3 * side, 0, 7); x.fill(); });
    // the eyes: socket, gold iris, vertical slit pupil, corneal highlight - and the supraocular scale above, like a brow
    [-1, 1].forEach(function (side) {
      var s0 = surf(hT(.56), side * 1.08, 1.03); if (s0.n[2] < .02) return;
      var ex = s0.s[0], ey = s0.s[1], er = Math.max(1.2, BR * sc * .2), sq = Math.max(.45, Math.min(1, s0.n[2] * 1.2));
      var fw = surf(hT(.66), side * 1.08, 1.03), ang = Math.atan2(fw.s[1] - ey, fw.s[0] - ex);
      x.save(); x.translate(ex, ey); x.rotate(ang); x.scale(1, 1); x.rotate(-ang); x.scale(sq, 1);
      x.fillStyle = "#06120a"; x.beginPath(); x.arc(0, 0, er * 1.22, 0, 7); x.fill();
      var ig = x.createRadialGradient(-er * .25, -er * .3, er * .1, 0, 0, er);
      ig.addColorStop(0, "#fff3b8"); ig.addColorStop(.45, "#e8b23a"); ig.addColorStop(.85, "#9a6512"); ig.addColorStop(1, "#5a3a08");
      x.fillStyle = ig; x.beginPath(); x.arc(0, 0, er, 0, 7); x.fill();
      x.strokeStyle = "rgba(90,55,10,.5)"; x.lineWidth = lw * .6; for (var r0 = 0; r0 < 12; r0++) { var aa = r0 / 12 * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(aa) * er * .3, Math.sin(aa) * er * .3); x.lineTo(Math.cos(aa) * er * .9, Math.sin(aa) * er * .9); x.stroke(); }
      x.fillStyle = "#040604"; x.beginPath(); x.ellipse(0, 0, er * .2, er * .88, 0, 0, 7); x.fill();
      x.fillStyle = "rgba(255,255,255,.92)"; x.beginPath(); x.ellipse(-er * .38, -er * .44, er * .24, er * .15, -.5, 0, 7); x.fill();
      x.fillStyle = "rgba(255,255,255,.35)"; x.beginPath(); x.arc(er * .4, er * .42, er * .1, 0, 7); x.fill();
      x.restore();
      // the supraocular: a big shield-shaped scale over the eye, emerald with a gold edge, casting a little shade
      var b0 = surf(hT(.47), side * .74, 1.03), b1 = surf(hT(.56), side * .66, 1.05), b2 = surf(hT(.66), side * .76, 1.03), b3 = surf(hT(.57), side * .92, 1.03);
      x.beginPath(); x.moveTo(b0.s[0], b0.s[1]); x.quadraticCurveTo(b1.s[0], b1.s[1] - er * .3, b2.s[0], b2.s[1]); x.quadraticCurveTo(b3.s[0], b3.s[1] + er * .1, b0.s[0], b0.s[1]); x.closePath();
      var sg = x.createLinearGradient(b1.s[0], b1.s[1] - er, b3.s[0], b3.s[1] + er * .3);
      sg.addColorStop(0, "#3fbf7f"); sg.addColorStop(1, "#0b5a36"); x.fillStyle = sg; x.fill();
      x.strokeStyle = "rgba(232,190,80,.95)"; x.lineWidth = lw * 1.5; x.stroke();
      x.strokeStyle = "rgba(0,20,10,.45)"; x.lineWidth = lw * 2; x.beginPath(); x.arc(ex, ey, er * 1.3, ang - 2.4, ang - .6); x.stroke();
    });
    // where the tongue comes out (for the overlay): the snout tip, in the 200 x 200 picture's units
    var tipS = scr(cam(add(sp[M - 1].p, mul(sp[M - 1].T, .01)))), dirS = scr(cam(add(sp[M - 1].p, mul(sp[M - 1].T, .3))));
    var ang = Math.atan2(dirS[1] - tipS[1], dirS[0] - tipS[0]) * 180 / Math.PI;
    var url = ""; try { url = cv.toDataURL(lod === "s" ? "image/png" : "image/webp", .92); if (url.indexOf("data:image/webp") !== 0 && lod !== "s") url = cv.toDataURL("image/png"); } catch (e) {}
    return (SERP[lod] = { url: url, tip: [tipS[0] / px * 200, tipS[1] / px * 200], ang: ang });
  }
  function serpent(cls, size) {
    var lod = size === "big" ? "l" : size === "small" ? "s" : "m", md = serpentModel(lod), s = id("ss");
    var tx = md.tip[0].toFixed(1), ty = md.tip[1].toFixed(1);
    return '<svg class="sl-ev-serpent ' + (cls || "") + '" viewBox="0 0 200 200" role="img" aria-label="The Legendary Christmas Serpent: a golden-emerald python coiled with its head raised"><defs>' +
      '<linearGradient id="' + s + '" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff6d8" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<mask id="' + s + 'm" style="mask-type:alpha"><image href="' + md.url + '" x="0" y="0" width="200" height="200"/></mask></defs>' +
      '<g class="breath"><image class="snake" href="' + md.url + '" x="0" y="0" width="200" height="200"/>' +
      // the tongue: a quick double flick now and then, from the snout tip
      '<g transform="translate(' + tx + " " + ty + ") rotate(" + md.ang.toFixed(0) + ')"><path class="tongue" d="M0 0h9l4-2.4M9 0l4 2.4" stroke="#b3263a" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>' +
      // a restrained glint passing over the scales (only on the snake itself)
      '<g mask="url(#' + s + 'm)" opacity=".7"><g transform="skewX(-20)"><rect class="shimmer" x="0" y="0" width="40" height="200" fill="url(#' + s + ')"/></g></g></g>' +
      '<path class="sparkle" d="M168 74l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff3c4"/><path class="sparkle" d="M30 66l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z" fill="#fff3c4"/></svg>';
  }

  /* ---------------- small line icons ---------------- */
  var I = {
    door: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18M14 12h.01"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    // v6.79: the Christmas Cabin's own logo (the same tree as its tab), for the Cabin button below the countdown
    cabintree: '<path d="M12 2.5l3.6 5.2h-2.1l3.9 5.3h-2.3l4.4 5.8H4.5l4.4-5.8H6.6l3.9-5.3H8.4z" fill="currentColor" stroke="none"/><rect x="10.7" y="18.8" width="2.6" height="3" rx=".6" fill="currentColor" stroke="none"/><circle cx="12" cy="2.4" r="1.3" fill="#D8B76A" stroke="none"/>',
    flame: '<path d="M12 3c2 3 6 5.5 6 10a6 6 0 0 1-12 0c0-2.5 1.2-4 2.5-5 0 2 1 3 2.2 3.2C10 8.5 11 5.5 12 3z"/>',
    gift: '<rect x="3" y="8" width="18" height="13" rx="1.5"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S12 8 12 8zm0 0c2-4 6-4 6-1.5S12 8 12 8z"/>',
    gem: '<path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M12 20 8 9l4-5 4 5z"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    serpent: '<path d="M5 19c-2-3 1-6 5-5s7-1 6-4-5-3-6-1"/><path d="M10 9c-1-2 1-4 3-4s3 2 2 3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sprout: '<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zm0 0c0-3 2-5 6-5 0 3-2 5-6 5z"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    cake: '<path d="M4 21h16v-8H4zM4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0M12 13V9M12 6.5l.01 0"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    cursor: '<path d="M5 3l14 7-6 2-2 6z"/>',
    crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
    snow: '<path d="M12 2v20M4 7l16 10M4 17 20 7"/>',
    skip: '<path d="M5 5v14l9-7zM16 5v14"/>'
  };
  function icon(n, size) { return '<svg viewBox="0 0 24 24" width="' + (size || 16) + '" height="' + (size || 16) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[n] || I.star) + "</svg>"; }

  EV.art = { event: eventArt, item: item, serpent: serpent, icon: icon, shade: shade };
})();
