// SnakeList - the new species page design (v6.79, tools/species_pro.py): the contents list follows where you are,
// and "Your SnakeList" says whether this snake is on your lists (read from this device's SnakeList data, never changed here).
(function () {
  var toc = document.querySelector('.pro-toc'); if (!toc) return;
  var links = [].slice.call(toc.querySelectorAll('a[href^="#"]')), secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  function mark(i) {
    links.forEach(function (a, k) { if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    var a = links[i]; if (!a || toc.scrollWidth <= toc.clientWidth + 4) return;
    var r = a.getBoundingClientRect(), t = toc.getBoundingClientRect(); // (phone: keep the current one in view in the scrolling row)
    if (r.left < t.left || r.right > t.right) toc.scrollLeft += r.left - t.left - 16;
  }
  var tick = 0;
  function onScroll() {
    if (tick) return; tick = requestAnimationFrame(function () {
      tick = 0; var y = 90, cur = -1;
      secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= y) cur = i; });
      mark(Math.max(0, cur));
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  // Your SnakeList
  var y = document.querySelector('.pro-yours'), st = null;
  if (y) {
    try { st = JSON.parse(localStorage.getItem('sl-web-state') || 'null'); } catch (e) {}
    var id = y.getAttribute('data-sp'), p = y.querySelector('.pro-ystate');
    if (st && p) {
      var seen = (st.done || []).indexOf(id) >= 0, want = (st.wish || []).indexOf(id) >= 0, fol = (st.follow || []).indexOf(id) >= 0;
      var notes = st.notes && st.notes[id];
      p.textContent = seen ? 'You have seen it' + (notes ? ' - your sighting notes are on its card in SnakeList.' : '.') :
        want ? 'It is on your Want to see list.' : 'Not on your lists yet.';
      if (fol) p.textContent += ' You follow it.';
    }
  }
})();
