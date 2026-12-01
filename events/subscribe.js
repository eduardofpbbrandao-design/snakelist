/* SnakeList Plus - the subscription page (a panel): benefits, price (EUR 4.99 a year, config.js), billing period,
   renewal, cancellation, refund + EU/Portuguese withdrawal-right statement with the two express consents, the premium
   decorations (labelled, locked), the Anniversary promotion and - in the preview only - a TEST switch.
   Checkout: Subscribe calls our Cloud Function createCheckoutSession (firebase/functions - it holds the Stripe
   secret key and only sells the one allowed price), which answers with the Stripe Checkout url, and the page goes
   there. Manage subscription calls createPortalSession (Stripe's customer portal). Plus is unlocked ONLY by
   customers/{uid}/subscriptions, which only the stripeWebhook function writes after Stripe confirms the payment
   (firebase/firestore.rules) - never by this page. Until the functions are deployed, the page says payments
   aren't switched on yet. */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV) return;
  var D = document, CFG = EV.cfg, SC = CFG.subscription, esc = EV.esc, ic = EV.art.icon;

  function money(v) { try { return new Intl.NumberFormat(undefined, { style: "currency", currency: SC.currency }).format(v); } catch (e) { return "€" + v.toFixed(2); } }
  // the price shown is exactly the Stripe price (no discounts the checkout wouldn't charge)
  EV.priceOn = function () { return { price: Math.round(SC.price * 100) / 100, note: "" }; };
  var ICONS = { early: "crown", deco: "gift", extra: "door", skips: "skip", cursor: "cursor", cosmetic: "spark" };
  // a price is only shown once it is real: announced in config.js AND backed by a Stripe price
  function priced() { return !!SC.priceAnnounced; }
  // checkout can only open once a real Stripe price id is configured
  // in test mode (Stripe sandbox) only the owner's account can open checkout, so nobody gets Plus with a test card
  // (v6.52) a test account counts when it is in Firestore admins/{uid} - the same list the createCheckoutSession function
  // checks (CHECKOUT_OPEN_TO=admins) - not only the owner's own email address
  var ADM = { uid: null, ok: false, asked: null };
  function isTester() {
    var u = EV.user(); if (!u) return false;
    if (ADM.uid !== u.uid) { ADM.uid = u.uid; ADM.ok = false; ADM.asked = null; }
    if (!ADM.asked) ADM.asked = EV.db().then(function (db) { return db.collection("admins").doc(u.uid).get(); })
      .then(function (d) { if (ADM.uid === u.uid && d && d.exists && !ADM.ok) { ADM.ok = true; render(); } }, function () {});
    return ADM.ok || !!(window.SL_FB && SL_FB.isCreator && SL_FB.isCreator());
  }
  function canBuy() { return !!(SC.stripe && SC.stripe.backend === "functions" && /^price_\w+$/.test(SC.stripe.priceId || "")) && (SC.stripe.mode === "live" || !EV.pub || isTester()); }
  function testMode() { return !SC.stripe || SC.stripe.mode !== "live"; }
  function per() { return (SC.intervalCount > 1 ? SC.intervalCount + " " : "") + SC.interval + (SC.intervalCount > 1 ? "s" : ""); }
  function html() {
    var sub = EV.subscription(), now = EV.time.now(), pr = EV.priceOn(now == null ? EV.time.display() : now);
    var status = sub.real ? '<div class="sl-ev-note">' + ic("check", 14) + " <b>Your subscription is active.</b>" + (sub.periodEnd ? " Current period ends " + esc(EV.localTime(sub.periodEnd, { day: "numeric", month: "long", year: "numeric" })) + "." : "") + "</div>"
      : sub.test ? EV.testBadge() : "";
    var h = status +
      '<p class="sl-ev-kick">' + esc(SC.name) + "</p>" +
      (priced()
        ? '<div class="sl-ev-price"><b>' + esc(money(pr.price)) + '</b><span class="sl-ev-muted">/ ' + esc(per()) + "</span>" + "</div>" +
          '<p class="sl-ev-muted">Billed once a ' + esc(per()) + ". " + esc(SC.renewal) + " Any VAT is shown at checkout before you pay.</p>"
        : '<div class="sl-ev-price sl-ev-tba"><b>' + esc(SC.priceTba || "Price to be announced") + "</b></div>" +
          '<p class="sl-ev-muted">The price, billing period, renewal and cancellation terms will be shown here before anyone can subscribe.</p>') +
      (!canBuy() ? '<div class="sl-ev-note warn"><b>Subscriptions are coming soon.</b> Payments aren’t switched on yet, so nothing can be bought and nothing is charged.</div>'
        : testMode() ? '<div class="sl-ev-note warn"><b>Test mode.</b> Payments use Stripe’s sandbox: no real money is charged.</div>' : "") +
      '<h3 class="sl-ev-h3">What you get</h3><ul class="sl-ev-ben">' + SC.benefits.map(function (b) {
        return "<li><span>" + ic(ICONS[b[0]] || "star") + "</span><span><b>" + esc(b[1]) + "</b><small>" + esc(b[2]) + "</small></span></li>";
      }).join("") + "</ul>" +
      '<p class="sl-ev-muted" style="margin-top:8px">' + ic("check", 13) + " " + esc(SC.alwaysFree) + "</p>" +
      '<h3 class="sl-ev-h3"><span>Premium decorations <span class="sl-ev-prem">Subscribers</span></span></h3><div class="sl-ev-inv">' + CFG.premium.map(function (p) {
        return '<div class="sl-ev-item prem' + (sub.active ? "" : " locked") + '">' + EV.art.item(p) + "<b>" + esc(p.name) + "</b><small>" + (sub.active ? "Unlocked" : ic("lock", 10) + " Subscribers") + "</small></div>";
      }).join("") + "</div>" +
      '<p class="sl-ev-muted" style="margin-top:8px">' + esc(SC.afterExpiry) + "</p>" +
      (priced() ? '<h3 class="sl-ev-h3">Cancelling</h3><p>' + esc(SC.cancellation) + "</p>" : "") +
      '<h3 class="sl-ev-h3">' + esc(SC.refund.heading) + '</h3><div class="sl-ev-legal"><ul>' + SC.refund.lines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>" +
      '<label class="sl-ev-check"><input type="checkbox" data-consent="start"> <span>' + esc(SC.refund.consentStart) + "</span></label>" +
      '<label class="sl-ev-check"><input type="checkbox" data-consent="lose"> <span>' + esc(SC.refund.consentLose) + "</span></label></div>" +
      buyHtml(sub) +
      promoHtml() +
      (EV.pub ? "" : '<h3 class="sl-ev-h3">Preview test switch</h3><div class="sl-ev-note"><div class="sl-ev-switch"><span><b>Pretend to be a subscriber</b><br><span class="sl-ev-muted">Test mode &mdash; not a real subscription. Only in this preview, only in this browser; it never changes your account, and test progress is kept apart.</span></span>' +
      '<button type="button" class="sl-ev-btn" data-act="test" aria-pressed="' + sub.test + '">' + (sub.test ? "On" : "Off") + "</button></div></div>");
    return h;
  }
  function buyHtml(sub) {
    var full = 'style="width:100%;margin-top:6px"';
    if (sub.real) return SC.stripe && SC.stripe.backend === "functions" ? '<button type="button" class="sl-ev-btn" data-act="portal" ' + full + ">Manage subscription</button>"
      : SC.stripe && SC.stripe.portalUrl ? '<a class="sl-ev-btn" ' + full + ' href="' + esc(SC.stripe.portalUrl) + '" target="_blank" rel="noopener">Manage subscription</a>' : "";
    if (!canBuy()) return '<button type="button" class="sl-ev-btn pri" data-act="buy" aria-disabled="true" ' + full + ">" + ic("lock") + "Subscriptions are coming soon</button>";
    if (!EV.user()) return '<button type="button" class="sl-ev-btn pri" data-act="signin" ' + full + ">Sign in to subscribe</button>" +
      '<p class="sl-ev-muted" style="margin-top:6px">Plus is linked to your SnakeList account, so you need to be signed in.</p>';
    return '<button type="button" class="sl-ev-btn pri" data-act="buy" ' + full + ">" + ic("crown") + "Subscribe for " + esc(money(SC.price)) + " / " + esc(per()) + "</button>" +
      '<p class="sl-ev-muted" style="margin-top:6px">You pay on Stripe’s secure page. You’ll see the final price and any tax before paying and get a confirmation email.</p>';
  }
  function promoHtml() {
    var ev = EV.event("anniversary2027"); if (!ev || !ev.promo) return "";
    var pm = ev.promo, now = EV.time.now(), inWin = now != null && now >= EV.ms(ev.start) && now < EV.ms(ev.end), before = now == null || now < EV.ms(ev.start);
    var claimed = EV.ls.get("sl-ev-promo:" + pm.id + ":" + ((EV.user() || {}).uid || "-"), 0);
    var btn = !EV.user() ? '<button type="button" class="sl-ev-btn" aria-disabled="true">Sign in to claim (once per account)</button>'
      : claimed ? '<button type="button" class="sl-ev-btn" aria-disabled="true">' + ic("check") + "Claimed</button>"
      : inWin ? '<button type="button" class="sl-ev-btn pri" data-act="promo">Claim ' + esc(pm.label) + "</button>"
      : '<button type="button" class="sl-ev-btn" aria-disabled="true">' + (before ? "Opens " + esc(EV.localTime(ev.start, { day: "numeric", month: "long", year: "numeric" })) : "This promotion has ended") + "</button>";
    return '<h3 class="sl-ev-h3">' + esc(ev.name) + '</h3><div class="sl-ev-note sl-ev-t-anniversary"><b>' + esc(pm.label) + "</b><br>" + esc(pm.disclosure) +
      (before && now != null ? '<br><span class="sl-ev-muted">Starts in <b data-promo-cd>' + left(EV.ms(ev.start) - now) + "</b></span>" : "") + '<div class="sl-ev-row">' + btn + "</div></div>";
  }
  function left(ms) { var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d + "d " + h + "h " + m + "m"; }
  var P = null;
  function open() {
    P = EV.panel("sl-ev-sub", ic("crown", 18) + " Subscription", html(), { onClose: function () { P = null; } });
    P.addEventListener("click", function (e) {
      var a = e.target.closest("[data-act]"); if (!a) return;
      var w = a.getAttribute("data-act");
      if (w === "buy") {
        // never a fake activation: Plus only comes from the server-written subscription
        var c = P.querySelectorAll("[data-consent]:checked").length;
        if (!canBuy()) EV.toast(c < 2 ? "Before subscribing you would need to tick both boxes above. Subscriptions are coming soon - nothing was charged." : "Subscriptions are coming soon - nothing was charged and nothing was activated.");
        else if (c < 2) EV.toast("Please tick both boxes above first.");
        else checkout(a);
      }
      if (w === "signin") { try { var gb = D.getElementById("g-btn"); if (gb) { EV.closePanels && EV.closePanels(); gb.click(); } } catch (er) {} }
      if (w === "test") { EV.setTestMode(!EV.testMode()); render(); }
      if (w === "promo") claimPromo();
      if (w === "portal") portal(a);
    });
    return P;
  }
  var busy = false, OFF = "Payments aren’t switched on yet - nothing was charged.";
  // the Cloud Functions client (firebase-functions-compat from gstatic, the same version as the app's Firebase)
  var fnP = null;
  function fns() {
    if (fnP) return fnP;
    fnP = EV.db().then(function () {
      if (firebase.functions) return;
      return new Promise(function (res, rej) {
        var sc = D.createElement("script");
        sc.src = "https://www.gstatic.com/firebasejs/" + (firebase.SDK_VERSION || "10.12.5") + "/firebase-functions-compat.js";
        sc.onload = res; sc.onerror = function () { rej({ code: "functions/unavailable" }); }; D.head.appendChild(sc);
      });
    }).then(function () { return firebase.app().functions(SC.stripe.region || "europe-west1"); });
    fnP.catch(function () { fnP = null; });
    return fnP;
  }
  function callFn(name, data) {
    return fns().then(function (f) { return f.httpsCallable(name, { timeout: 30000 })(data); }).then(function (r) { return (r && r.data) || {}; });
  }
  // what to tell the person when a call fails: a function that isn't deployed yet shows up as not-found, or (no
  // CORS headers on Google's 404) as a bare "internal" error - both mean payments aren't switched on yet
  function why(e, what) {
    var c = String((e && e.code) || "").replace(/^functions\//, ""), m = (e && e.message) || "";
    if (!c || c === "not-found" || c === "unavailable" || c === "unimplemented" || (c === "internal" && /^internal$/i.test(m))) return OFF;
    if (c === "already-exists") return "You already have SnakeList Plus on this account - nothing was charged.";
    if (c === "unauthenticated") return "Please sign in again, then try once more. Nothing was charged.";
    if (c === "deadline-exceeded") return what + " didn't open - please try again. Nothing was charged.";
    if (c === "permission-denied" || c === "failed-precondition") return (m || OFF).replace(/\.?$/, ".").replace(/ - nothing was charged\.$/, ".") + " Nothing was charged.";
    return what + " couldn't start" + (m && !/^internal$/i.test(m) ? ": " + m.replace(/\.$/, "") : "") + ". Nothing was charged.";
  }
  function rid() {
    var a = new Uint8Array(12), s = "";
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < a.length; i++) a[i] = Math.random() * 256; }
    for (var j = 0; j < a.length; j++) s += ("0" + a[j].toString(16)).slice(-2);
    return "req_" + s;
  }
  function checkout(btn) {
    var u = EV.user(); if (!u || busy) return;
    busy = true; btn.setAttribute("aria-disabled", "true"); btn.textContent = "Opening secure checkout…";
    var back = location.href.split("#")[0].split("?")[0], done = function (msg) { busy = false; render(); if (msg) EV.toast(msg); };
    callFn("createCheckoutSession", {
      priceId: SC.stripe.priceId, successUrl: back + "?plus=success", cancelUrl: back + "?plus=cancel",
      requestId: rid(), consents: { start: true, lose: true }
    }).then(function (d) {
      if (d.url && /^https:\/\/checkout\.stripe\.com\//.test(d.url)) location.assign(d.url);
      else done("Checkout couldn't start - please try again. Nothing was charged.");
    }, function (e) { done(why(e, "Checkout")); });
  }
  function portal(btn) {
    if (!EV.user() || busy) return;
    busy = true; btn.setAttribute("aria-disabled", "true"); btn.textContent = "Opening…";
    var done = function (msg) { busy = false; render(); if (msg) EV.toast(msg); };
    callFn("createPortalSession", { returnUrl: location.href.split("#")[0].split("?")[0] }).then(function (d) {
      if (d.url && /^https:\/\/billing\.stripe\.com\//.test(d.url)) location.assign(d.url);
      else done("Couldn't open your subscription settings - please try again.");
    }, function (e) { done(why(e, "Subscription settings").replace(/ Nothing was charged\.$/, "").replace(/ - nothing was charged\.$/, ".")); });
  }
  // back from Stripe: refresh the account's token (stripeRole) and say what happened; Plus itself switches on when
  // the stripeWebhook function writes the subscription (core.js watches it)
  (function back() {
    var m = /[?&]plus=(success|cancel)/.exec(location.search); if (!m) return;
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
    if (m[1] === "cancel") { setTimeout(function () { EV.toast("Checkout cancelled - nothing was charged."); }, 1200); return; }
    var tries = 0, tick = function () {
      var fu = window.firebase && firebase.auth && firebase.auth().currentUser;
      if (fu) { fu.getIdToken(true).catch(function () {}); }
      if (EV.isSubscriber()) { clearInterval(t); EV.toast("Welcome to SnakeList Plus! Your benefits are unlocked."); }
      else if (++tries > 40) { clearInterval(t); EV.toast("Payment received - Plus can take a minute to switch on. Reload if it hasn't."); }
    }, t = setInterval(function () { tick(); }, 1500);
    setTimeout(tick, 300);
  })();
  function render() { if (P && P.isConnected) { var b = P.querySelector(".sl-ev-body"), y = b.scrollTop; b.innerHTML = html(); b.scrollTop = y; } }
  function claimPromo() {
    var ev = EV.event("anniversary2027"), pm = ev.promo, u = EV.user(); if (!u) return;
    EV.db().then(function (db) {
      return db.collection("promoClaims").doc(u.uid).collection("promos").doc(pm.id).set({ promo: pm.id, at: EV.serverTimestamp(), paidAfter: false });
    }).then(function () {
      EV.ls.set("sl-ev-promo:" + pm.id + ":" + u.uid, 1); render();
      EV.toast("Claimed! (The free period itself is applied by the payment system, which isn't set up yet.)");
    }, function (e) { EV.toast(e && e.code === "permission-denied" ? "This promotion can only be claimed once per account, during the anniversary week." : "Couldn't claim it - please try again."); });
  }
  EV.on("sub", render); EV.on("auth", render);
  setInterval(function () { if (P && P.isConnected) { var el = P.querySelector("[data-promo-cd]"), ev = EV.event("anniversary2027"), now = EV.time.now(); if (el && now != null) el.textContent = left(EV.ms(ev.start) - now); } }, 30000);
  EV.subscribe = { open: open, priceOn: EV.priceOn };
})();
