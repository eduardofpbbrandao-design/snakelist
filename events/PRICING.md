# SnakeList Plus - pricing

**SnakeList Plus costs EUR 4.99 per year** (one Stripe yearly price, set up by Eduardo in Stripe).

- `events/config.js` -> `subscription`: price 4.99, interval "year", and `stripe.priceId` = the Stripe Price ID
  (`price_...`) of that yearly price. Checkout charges exactly that Stripe price; the page only displays the numbers.
- Checkout stays switched off (the page says "coming soon") until `stripe.priceId` is filled in, and says
  "Payments aren't switched on yet" until the payment functions (`firebase/functions`, `STRIPE_PRICE_ID`) are deployed.
  The server only ever sells its own `STRIPE_PRICE_ID` (in `firebase/functions/.env`), so keep both ids the same.
- `stripe.mode` "test" shows a Test mode note (sandbox card 4242 4242 4242 4242); switch to "live" with the live
  Price ID only after the live checklist in `firebase/DEPLOY.md` is done.
- There are no December/New Year discounts in checkout: a discount would need a Stripe coupon, and the page must
  never show a price Stripe doesn't charge.
- Stripe's minimum charge in EUR is 0.50, so EUR 4.99 / year is fine.

## Where Plus shows in the app (v6.65)

- The Plus page, the header "SnakeList Plus" button, the home card and the account switcher's Plus badge are
  `window.SL_PLUS` in `snakelist-synced.html` (the `sl-plus-js` block) - they work all year, not only while the
  seasonal events are loaded. `SL_EVENTS.subscribe.open()` (events/subscribe.js) just opens that page.
- The page reads the price, Stripe ids, renewal/cancellation/refund wording and legal consents from
  `events/config.js` `subscription` (fetched if the events aren't loaded); nothing about the price lives in the page.
- `SL_PLUS.active()` / `SL_PLUS.info()` / `SL_PLUS.on(fn)` are for other features (the Cabin, the cursor): Plus is
  read only from `customers/{uid}/subscriptions` of the account in use, and cleared the moment the account changes.
- Link straight to the page: `https://snakelist.com/#plus`.
