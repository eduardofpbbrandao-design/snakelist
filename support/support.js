/* Support SnakeList - the page's behaviour (support/index.html) and the thank-you page (support/thanks/index.html).
   The switch is support/config.js (window.SL_SUPPORT_CONFIG). While SUPPORT_LIVE is false - or there is no functions
   address, or this copy is offline / not on the website - the page is "Coming soon": amounts can be picked to preview,
   the pay button stays disabled and nothing is ever sent anywhere. When it is live, the button asks our Cloud Function
   createSupportCheckout for a Stripe Checkout session and goes to Stripe's hosted page (card details never touch
   SnakeList). The thank-you page shows its thanks only after getSupportSession says the session is paid. */
(function () {
  "use strict";
  var C = window.SL_SUPPORT_CONFIG || {};
  var BASE = typeof C.functionsBase === "string" && /^https:\/\/[^\s]+\/$/.test(C.functionsBase) ? C.functionsBase : "";
  // only on the real website (or a local test server), online, with the switch on AND an address for the functions
  var onWeb = /^https?:$/.test(location.protocol);
  function live() { return C.SUPPORT_LIVE === true && !!BASE && onWeb && navigator.onLine !== false && !window.SL_SUPPORT_FORCE_SOON; }
  window.SL_SUPPORT = { live: live };

  // a Firebase callable, called with plain fetch: POST {data} -> {result} or {error}
  function callFn(name, data) {
    return fetch(BASE + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: data }), credentials: "omit" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || j.error) throw new Error((j.error && j.error.message) || "The request failed.");
        return j.result;
      }); });
  }

  // the same rule as firebase/functions/support.js validateAmount: euros, EUR 1-500, at most 2 decimals -> cents
  function validateAmount(raw) {
    var s = String(raw == null ? "" : raw).trim().replace(/^€\s*|\s*€$/g, "").replace(/\s*(eur|euro|euros)$/i, "").trim().replace(",", ".");
    if (!s) return { ok: false, empty: true, error: "Please enter an amount." };
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return { ok: false, error: "Please enter an amount in euros, like 5 or 7.50." };
    var p = s.split("."), cents = Number(p[0]) * 100 + (p[1] ? Number((p[1] + "0").slice(0, 2)) : 0);
    if (cents < 100) return { ok: false, error: "The smallest amount is €1." };
    if (cents > 50000) return { ok: false, error: "The largest amount is €500." };
    return { ok: true, cents: cents };
  }
  window.SL_SUPPORT.validateAmount = validateAmount;
  function euros(c) { return "€" + (c % 100 ? (c / 100).toFixed(2) : String(c / 100)); }

  function initGive() {
    var form = document.getElementById("sp-form");
    if (!form) return;
    var pay = document.getElementById("sp-pay"), amtOut = document.getElementById("sp-pay-amt"), other = document.getElementById("sp-other"),
      input = document.getElementById("sp-custom-in"), box = document.getElementById("sp-custom"), err = document.getElementById("sp-custom-err"),
      payErr = document.getElementById("sp-pay-err"), note = document.getElementById("sp-pay-note"), liveNote = document.getElementById("sp-pay-live");
    var isLive = live(), busy = false, touched = false;
    document.documentElement.classList.toggle("sp-is-live", isLive);
    note.hidden = isLive; liveNote.hidden = !isLive;
    if (/[?&]status=cancelled\b/.test(location.search)) document.getElementById("sp-cancelled").hidden = false;

    function chosen() {
      var r = form.querySelector('input[name="amount"]:checked');
      if (!r) return { ok: false, error: "Please choose an amount." };
      return r.value === "custom" ? validateAmount(input.value) : validateAmount(r.value);
    }
    function paint() {
      var c = chosen(), custom = other.checked;
      var showErr = custom && !c.ok && (touched || !c.empty);
      err.textContent = showErr ? c.error : "";
      box.classList.toggle("is-bad", showErr);
      input.setAttribute("aria-invalid", showErr ? "true" : "false");
      amtOut.textContent = c.ok ? euros(c.cents) : "an amount";
      pay.disabled = !isLive || !c.ok || busy;
    }
    form.addEventListener("change", function (e) {
      payErr.textContent = ""; paint();
    });
    // typing an amount picks "Other" by itself
    input.addEventListener("input", function () { if (!other.checked) other.checked = true; paint(); });
    input.addEventListener("focus", function () { if (!other.checked) { other.checked = true; paint(); } });
    input.addEventListener("blur", function () { touched = true; paint(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      touched = true; paint();
      var c = chosen();
      // COMING SOON: never a checkout, never a request
      if (!live() || !c.ok || busy) return;
      busy = true; paint(); payErr.textContent = "";
      var rid = "sup_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      callFn("createSupportCheckout", { amount: c.cents / 100, requestId: rid, returnBase: new URL("../", location.href).href })
        .then(function (res) {
          var u = res && res.url;
          if (typeof u === "string" && /^https:\/\/checkout\.stripe\.com\//.test(u)) { location.assign(u); return; }
          throw new Error("Checkout couldn't start - please try again. Nothing was charged.");
        })
        .catch(function (x) { busy = false; payErr.textContent = (x && x.message) || "Checkout couldn't start - please try again. Nothing was charged."; paint(); });
    });
    paint();
  }

  function initThanks() {
    var root = document.getElementById("sp-ty");
    if (!root) return;
    function show(state) {
      [].forEach.call(root.querySelectorAll("[data-state]"), function (el) { el.hidden = el.getAttribute("data-state") !== state; });
      root.setAttribute("data-shown", state);
      var snake = document.getElementById("sp-snake");
      if (snake) { snake.classList.toggle("is-happy", state === "paid"); snake.classList.toggle("is-quiet", state !== "paid" && state !== "checking"); }
      var h = root.querySelector('[data-state="' + state + '"] h1');
      if (h && state !== "checking") { h.setAttribute("tabindex", "-1"); try { h.focus({ preventScroll: true }); } catch (e) {} }
    }
    var m = /[?&]session_id=([^&#]*)/.exec(location.search), id = "";
    try { id = m ? decodeURIComponent(m[1]) : ""; } catch (e) { id = ""; }
    if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(id)) { show(m ? "unknown" : "missing"); return; }
    if (!BASE || !onWeb || navigator.onLine === false) { show("unknown"); return; }
    show("checking");
    var done = false;
    var timer = setTimeout(function () { if (!done) { done = true; show("unknown"); } }, 15000);
    callFn("getSupportSession", { sessionId: id }).then(function (r) {
      if (done) return; done = true; clearTimeout(timer);
      // the thanks only for a session the backend confirms as paid
      show(r && r.paid === true && r.status === "paid" ? "paid" : r && r.status === "cancelled" ? "cancelled" : r && r.status === "unpaid" ? "unpaid" : "unknown");
    }).catch(function () { if (done) return; done = true; clearTimeout(timer); show("unknown"); });
  }

  function start() { initGive(); initThanks(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
