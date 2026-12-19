# SnakeList Plus - lifecycle checklist before going live

Status on 5 Dec 2026 (v6.66 work, H17/H18): **SnakeList Plus is NOT ready for live payments.** It is shown as
**Coming soon** to everyone. Stripe stays in sandbox (test) mode. Nothing on this list has been tried with real money.

Who can do what:

- **Claude / the code** - can only change and test code offline (fake Firebase, fake Stripe, the Firestore emulator).
  It never deploys, never sees or stores keys (`sk_`, `rk_`, `whsec_`), and cannot tick a "live" row.
- **The account holder (Eduardo's dad)** - deploys `firestore.rules` and the Cloud Functions, finishes Stripe's live
  verification, and runs the real sandbox and live checks below (`firebase/DEPLOY.md` has the steps).

Legend: **Code** = written and passing offline tests in the repo. **Sandbox** = tried for real against Stripe's
sandbox with the deployed functions. **Live** = tried with a real card after going live.

| # | Lifecycle step | What must happen | Code (offline tests) | Sandbox (real Stripe test mode) | Live |
|---|---|---|---|---|---|
| 1 | Checkout | Signed-in tester -> TEST: Subscribe -> both EU consent boxes -> Stripe Checkout for the one allowed price (EUR 4.99 / year) | Yes: `firebase/functions/test/payments.test.js` (price allow-list, consents, return URLs, idempotency, admins-only, sales closed by default); `tests/plus-checkout.js` (button, consents, request sent, redirect) | **Not yet verified** - needs the functions deployed and Eduardo signed in with `?plus-test=1` (DEPLOY.md A.9) | Not started |
| 2 | Webhooks | `stripeWebhook` checks the signature, writes `customers/{uid}/subscriptions/{id}` and the `stripeRole` claim for the right account only; repeats ignored | Yes: payments.test.js (bad signature, right account, faked metadata, duplicate events, live events ignored while live is off) | **Not yet verified** - every event in Stripe -> Webhooks must show 200 | Not started |
| 3 | Entitlement persistence | Plus switches on from the server-written subscription only (never from the browser), per account, survives reloads and account switches | Yes: `tests/plus-account.js` (A has Plus, B doesn't, no leak while switching), `tests/firestore-rules.test.js` (users can't write subscriptions) | **Not yet verified** | Not started |
| 4 | Renewal | `invoice.paid` / `customer.subscription.updated` move `current_period_end` a year on | Yes: payments.test.js "renewal" | **Not yet verified** - Stripe test clock, advance 1 year (DEPLOY.md A.9) | Not started |
| 5 | Cancellation | Manage subscription -> portal -> cancel at period end: Plus stays until the end date ("Cancelled - Plus stays on until ..."), then switches off | Yes: payments.test.js "cancel at period end"; plus-checkout.js membership state "cancelling" | **Not yet verified** | Not started |
| 6 | Failed payments | Failed renewal -> `past_due`: Plus off, page says "Payment problem" with Manage subscription | Yes: payments.test.js "payment failed"; plus-checkout.js state "pastdue" | **Not yet verified** - test clock + card 4000 0000 0000 0341 | Not started |
| 7 | Expiration | Period over / subscription deleted -> `canceled`: Plus off, page says "Your Plus has ended", everything earned is kept | Yes: payments.test.js "deletion removes it"; plus-checkout.js state "expired" | **Not yet verified** | Not started |
| 8 | Account sync | Plus belongs to one account; switching accounts drops it at once; badge in the account switcher | Yes: plus-account.js | **Not yet verified** with two real accounts | Not started |
| 9 | Billing management | Manage subscription opens Stripe's customer portal for that account only (cancel, card, invoices); still works while sales are closed | Yes: payments.test.js "portal", "existing members can still manage..." | **Not yet verified** - portal must be configured in Stripe (DEPLOY.md A.7) | Not started |
| 10 | Archived events (H18) | Plus members may revisit a past event; expired limited rewards can never be claimed | Yes: app (`events/achievements.js`, Advent closes), `tests/plus-account.js` (5 Jan 2027: revisit opens, doors refused), `tests/firestore-rules.test.js` (subscriber door + achievement after the end refused) | **Rules not deployed yet** - until `firebase deploy --only firestore:rules`, only the app enforces it | Not started |
| 11 | Sales closed by default | No public checkout until the account holder opens it on purpose | Yes: app shows Coming soon unless `stripe.mode: "live"` AND `stripe.launch: "public"` (plus-checkout.js); server refuses unless `PLUS_LAUNCH=public` with `PLUS_MODE=live` and a live key (payments.test.js) | **Not yet verified** - needs the new functions deployed | Not started |
| 12 | Refunds / withdrawal | EU 14-day withdrawal consent at checkout; refunds done in the Stripe dashboard | Consent text + boxes in the app; server requires both | **Not yet verified** | Not started |

## Still needed from the account holder

1. Deploy `firebase/firestore.rules` (archived-event protection, H18) - `cd firebase && firebase deploy --only firestore:rules`.
2. Deploy the Cloud Functions (19 Dec 2026: separate test/live configurations + the `PLUS_LAUNCH` setting, default `closed`; set the two live secrets to `unset` first - DEPLOY.md A.4) - `firebase deploy --only functions`.
3. Run DEPLOY.md section A (sandbox) end to end and fill in the Sandbox column above.
4. Finish Stripe's live verification, then follow DEPLOY.md section B "Going live". The app's Coming soon switches
   off by itself when `events/config.js` gets `mode: "live"` and the live price id.

Live readiness is **not** claimed anywhere in this repo until every Sandbox cell above says verified.

## Live preparation (19 Dec 2026, D19-PLUSLIVE)

- Live price `price_1Uf5QmRp3maaJph4gsOnrtnQ` is configured as the LIVE price on the server (`STRIPE_LIVE_PRICE_ID`)
  and the website (`events/config.js` `stripe.priceIds.live`). The sandbox price stays the TEST price.
- Test and live are separate: own key, own webhook signing secret, own price, own Stripe customer per account
  (`stripeCustomerId` test / `stripeLiveCustomerId` live), and each subscription records `livemode`.
- The old locks (`PLUS_SALES_OPEN`, `CHECKOUT_OPEN_TO`, `ALLOW_LIVE_MODE` for Plus) are replaced by one launch setting
  `PLUS_LAUNCH` = closed / testers / public (+ `PLUS_MODE` = test / live), mirrored on the website. Default: closed.
- "Check Stripe setup" (testers only) checks keys, prices, webhook endpoints + events and the portal on the server.
- Code: Yes (51 unit tests, emulator 10, plus-checkout 85, plus-account 53). Sandbox / Live: not verified - needs the
  account holder to deploy the functions and run DEPLOY.md A.9 and B.
