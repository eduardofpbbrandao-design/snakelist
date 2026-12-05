/* SnakeList Plus - the events' way into the Plus page.
   Since v6.65 the Plus page itself (price, benefits, status, renewal, Manage subscription, checkout, event archive, FAQ)
   lives in the app as window.SL_PLUS (snakelist-synced.html, "sl-plus-js"), so it works all year and not only while the
   seasonal events are loaded. Every "See subscription" button in events/ (Advent, countdown, cursor) calls
   SL_EVENTS.subscribe.open(), which opens that page.
   H17: while config.js subscription.stripe.mode is "test" the page shows Plus as COMING SOON to everyone (no checkout).
   Checkout: Subscribe calls our Cloud Function createCheckoutSession (firebase/functions - it holds the Stripe secret
   key and only sells the one allowed price); Manage subscription calls createPortalSession. Plus is unlocked ONLY by
   customers/{uid}/subscriptions, which only the stripeWebhook function writes (firebase/firestore.rules). */
(function () {
  "use strict";
  var EV = window.SL_EVENTS; if (!EV) return;
  var SC = EV.cfg.subscription;
  // the price shown is exactly the Stripe price (no discounts the checkout wouldn't charge)
  EV.priceOn = function () { return { price: Math.round(SC.price * 100) / 100, note: "" }; };
  function open() {
    if (window.SL_PLUS) return window.SL_PLUS.open();
    EV.toast("The SnakeList Plus page couldn't open - please reload SnakeList.");
    return null;
  }
  // the preview's TEST switch changed: the Plus page, header button and badges follow at once
  EV.on("mode", function () { if (window.SL_PLUS) window.SL_PLUS.refresh(); });
  EV.subscribe = { open: open, priceOn: EV.priceOn };
})();
