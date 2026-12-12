/* SnakeList Sightings: "Music from its home" (v7.04, Eduardo 12 Dec 2026: "make a button in snakelist in sightings where if you
 * click it it puts music of where the snake is from or one of the places where it is from (if theres lots of places of sound for it
 * then make there be a panel to choose when you click it)").
 *
 * Loaded by sightings/sj.js the first time the button is pressed (nothing is fetched before that). The music list is
 * sightings/music/music.json: world regions, the countries in each, and one short recording per region with its title, performer,
 * licence and source (every one checked: public domain, CC0, CC BY or CC BY-SA - the attribution is shown in the player).
 * v7.05 (Eduardo: "add music for all regions no matter what"): every region now has music. Where no checked recording could be
 * fetched, it is an ORIGINAL piece made for SnakeList (track.original = true, tools/compose_music.py), shown as
 * "Original music for <region>" + "Made by SnakeList" and titled "Original SnakeList music inspired by ... traditions".
 * The region comes from the countries SnakeList lists for the species, leaving out the ones where it was only introduced
 * (window.SL_INVASIVE). It is labelled honestly: "Music from <region>" - music of a place where the snake lives, not "its" music.
 *
 * One sound at a time: a single <audio> element. It stops when its panel closes, when the sheet closes (sj.js sends
 * "sl-sj-sheet-close"), when Christmas music is turned on, or when another region is picked. If SnakeList's Sounds setting
 * is off (Settings > Sounds, window.SL_SOUNDS_ON) nothing plays and the panel says so. Christmas music is paused while it plays.
 * window.SL_SJ_MUSIC = { regions(countries), toggle(box, { name, countries }), stop(), data() }
 */
(function () {
  "use strict";
  var D = document, W = window;
  if (W.SL_SJ_MUSIC) return;
  var VOL = 0.45, BASE = "sightings/music/";
  var DATA = null, dataP = null, au = null, cur = null; // cur = { box, region }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (!dataP) dataP = fetch(BASE + "music.json?v=705a", { cache: "force-cache" }).then(function (r) { if (!r.ok) throw new Error("music list " + r.status); return r.json(); })
      .then(function (d) { DATA = d; return d; }, function (e) { dataP = null; throw e; });
    return dataP;
  }
  // the regions of a list of country names, most countries first (ties: the list's own order)
  function regions(countries) {
    if (!DATA) return [];
    var n = {};
    (countries || []).forEach(function (c) { DATA.regions.forEach(function (r) { if (r.countries.indexOf(c) >= 0) n[r.id] = (n[r.id] || 0) + 1; }); });
    return DATA.regions.filter(function (r) { return n[r.id]; }).sort(function (a, b) { return n[b.id] - n[a.id]; });
  }
  function soundsOn() { try { return !W.SL_SOUNDS_ON || W.SL_SOUNDS_ON(); } catch (e) { return true; } }
  function xmas() { return W.SL_XMAS_AUDIO || null; }
  var xmHooked = false;
  function hookXmas() {
    var X = xmas(); if (!X || xmHooked || !X.on) return; xmHooked = true;
    X.on(function () { try { if (X.state().music && au && !au.paused) stop(true); } catch (e) {} }); // Christmas music turned on: this one stops
  }
  // keep: the Stop button - the player stays (with Play) so the same music can be started again
  function stop(keep) {
    if (au) { try { au.pause(); } catch (e) {} au.removeAttribute("src"); try { au.load(); } catch (e) {} }
    if (cur && cur.box) { if (keep === true) { paintPlayer(cur.box, cur.region, "stopped"); cur.box._last = cur.region; } else paintPlayer(cur.box, null); }
    cur = null;
  }
  function play(box, r) {
    if (!soundsOn()) { paintPlayer(box, r, "off"); return; }
    stop();
    var X = xmas(); try { if (X && X.state().music) X.setMusic(false); } catch (e) {} // never two musics at once
    hookXmas();
    if (!au) {
      au = new Audio(); au.preload = "none"; au.volume = VOL;
      au.addEventListener("ended", function () { if (cur) paintPlayer(cur.box, cur.region, "ended"); });
      au.addEventListener("error", function () { if (cur && au.getAttribute("src")) paintPlayer(cur.box, cur.region, "error"); });
      au.addEventListener("playing", function () { if (cur) paintPlayer(cur.box, cur.region, "playing"); });
    }
    cur = { box: box, region: r };
    au.src = r.track.data || BASE + r.track.file; au.volume = VOL; // (the claude.ai copy carries the music inside music.json)
    paintPlayer(box, r, "loading");
    var pr = au.play(); if (pr && pr.catch) pr.catch(function (e) { if (cur && cur.region === r) paintPlayer(box, r, e && e.name === "NotAllowedError" ? "paused" : "error"); });
  }
  function paintPlayer(box, r, st) {
    var p = box.querySelector(".sj-mus-pl"); if (!p) return;
    [].forEach.call(box.querySelectorAll("[data-mreg]"), function (b) { b.setAttribute("aria-pressed", String(!!r && b.getAttribute("data-mreg") === r.id)); });
    if (!r) { p.hidden = true; p.innerHTML = ""; return; }
    var t = r.track, msg = st === "off" ? "Sounds are turned off in Settings (Settings &gt; Sounds), so SnakeList won't play music. Turn Sounds on to listen."
      : st === "error" ? "This recording couldn't be played here (no connection?)." : st === "loading" ? "Loading…" : st === "ended" ? "Finished." : "";
    p.hidden = false;
    // v7.05: a region without a checked recording has an original SnakeList piece - said plainly, never called traditional
    p.innerHTML = '<p class="sj-mus-h"><b>' + (t.original ? "Original music for " : "Music from ") + esc(r.name) + "</b>" + (t.original ? ' <span class="sj-mus-tag">Made by SnakeList</span>' : "") + "</p>" +
      '<p class="sj-mus-t">' + esc(t.title) + (t.performer ? ' <span class="sj-muted">· ' + esc(t.performer) + "</span>" : "") + "</p>" +
      (t.about ? '<p class="sj-muted sj-small">' + esc(t.about) + "</p>" : "") +
      (msg ? '<p class="sj-mus-st' + (st === "off" || st === "error" ? " sj-mus-warn" : "") + '" role="status">' + msg + "</p>" : "") +
      (st === "off" ? "" : '<div class="sj-mus-ctl">' + (st === "playing" || st === "loading"
        ? '<button type="button" class="sj-btn" data-mctl="pause">' + ICON.pause + " Pause</button>"
        : '<button type="button" class="sj-btn" data-mctl="play">' + ICON.play + (st === "ended" ? " Play again" : " Play") + "</button>") +
        '<button type="button" class="sj-btn" data-mctl="stop">' + ICON.stop + " Stop</button></div>") +
      '<p class="sj-mus-cr sj-small">' + esc(t.credit) + ' · <a href="' + esc(t.licenceUrl) + '" target="_blank" rel="noopener">' + esc(t.licence) + '</a>' + (t.source ? ' · <a href="' + esc(t.source) + '" target="_blank" rel="noopener">Source</a>' : "") + (t.edit ? " · " + esc(t.edit) : "") + "</p>";
  }
  var ICON = {
    play: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/></svg>'
  };
  // the panel under the button: with one region it plays at once; with several it asks which
  function toggle(box, o) {
    var pan = box.querySelector(".sj-mus-p"), btn = box.querySelector("[data-mus]");
    if (!pan.hidden) { close(box); return; }
    pan.hidden = false; btn.setAttribute("aria-expanded", "true");
    pan.innerHTML = '<p class="sj-muted">Loading the music list…</p>';
    load().then(function (d) {
      var R = regions(o.countries);
      if (!R.length) { pan.innerHTML = '<p class="sj-muted">SnakeList doesn\'t have music for where this snake lives yet.</p>'; return; }
      pan.innerHTML = (R.length > 1 ? '<p class="sj-mus-q">' + esc(o.name || "This snake") + " lives in " + R.length + " of SnakeList's music regions. Choose one:</p>" +
        '<div class="sj-mus-regs" role="group" aria-label="Choose a region">' + R.map(function (r) { return '<button type="button" class="sj-mus-reg" data-mreg="' + esc(r.id) + '" aria-pressed="false">' + esc(r.name) + "</button>"; }).join("") + "</div>" : "") +
        '<div class="sj-mus-pl" hidden></div><p class="sj-muted sj-small sj-mus-note">' + esc(d.note || "") + "</p>";
      pan._R = R;
      if (R.length === 1) play(box, R[0]);
    }, function () { pan.innerHTML = '<p class="sj-mus-st sj-mus-warn">The music list couldn\'t be loaded (no connection?).</p>'; });
  }
  function close(box) {
    if (cur && cur.box === box) stop();
    var pan = box.querySelector(".sj-mus-p"), btn = box.querySelector("[data-mus]");
    if (pan) { pan.hidden = true; pan.innerHTML = ""; } if (btn) btn.setAttribute("aria-expanded", "false");
  }
  // clicks inside a music box (the region buttons, play / pause / stop)
  D.addEventListener("click", function (e) {
    var box = e.target.closest && e.target.closest(".sj-mus"); if (!box) return;
    var rb = e.target.closest("[data-mreg]"), cb = e.target.closest("[data-mctl]"), pan = box.querySelector(".sj-mus-p");
    if (rb && pan && pan._R) { var r = pan._R.filter(function (x) { return x.id === rb.getAttribute("data-mreg"); })[0]; if (r) play(box, r); return; }
    if (cb) {
      var k = cb.getAttribute("data-mctl");
      if (k === "stop") { stop(true); return; }
      if (k === "pause" && au) { au.pause(); if (cur) paintPlayer(box, cur.region, "paused"); return; }
      if (k === "play" && cur && cur.box === box && au && au.getAttribute("src")) {
        if (!soundsOn()) { paintPlayer(box, cur.region, "off"); return; }
        var X = xmas(); try { if (X && X.state().music) X.setMusic(false); } catch (er) {}
        var pr = au.play(); if (pr && pr.catch) pr.catch(function () {}); paintPlayer(box, cur.region, "playing"); return;
      }
      if (k === "play") { var rr = box._last || (pan && pan._R && (pan._R.length === 1 ? pan._R[0] : null)); var pr2 = box.querySelector('[data-mreg][aria-pressed="true"]');
        if (!rr && pr2) rr = pan._R.filter(function (x) { return x.id === pr2.getAttribute("data-mreg"); })[0];
        if (!rr && pan && pan._R) rr = pan._R[0]; if (rr) play(box, rr); }
    }
  });
  // the sheet it is in was closed (or the page hidden): the music stops
  W.addEventListener("sl-sj-sheet-close", function () { if (cur && cur.box && !cur.box.isConnected) stop(); });
  D.addEventListener("visibilitychange", function () { if (D.hidden && au && !au.paused) { au.pause(); if (cur) paintPlayer(cur.box, cur.region, "paused"); } });
  W.SL_SJ_MUSIC = { regions: regions, toggle: toggle, close: close, stop: stop, load: load, data: function () { return DATA; }, playing: function () { return !!(au && !au.paused && cur); }, now: function () { return cur ? cur.region.id : ""; }, _audio: function () { return au; } };
})();
