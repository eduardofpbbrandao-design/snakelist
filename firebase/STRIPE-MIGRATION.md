# SnakeList Plus: from the Stripe extension to our own Cloud Functions

Researched 30 November 2026. In short: **Firebase Extensions are being shut down on 31 March 2027**, the
"Run Payments with Stripe" extension's repository is archived, and there is no official replacement for it, so
SnakeList now has its own small Cloud Functions (`firebase/functions/`) that do the same job.

## What the official sources say

### Firebase Extensions are deprecated (confirmed)

- Firebase's Extensions FAQ: *"The Firebase Extensions service is deprecated and will shut down on March 31,
  2027."* Extensions that are already installed keep running (they're ordinary Cloud Functions, Eventarc, Cloud
  Tasks...), but after that date you can no longer update, reconfigure or uninstall them from the console or CLI,
  nor download their configuration - their Google Cloud resources then have to be deleted by hand.
  https://firebase.google.com/docs/extensions/faq-and-troubleshooting
- The official migration guide, "Migrate Firebase Extensions to function kits": move each extension to a
  *function kit* (an npm package you install and deploy in your own Cloud Functions for Firebase **2nd gen**
  codebase). `firebase ext:list` shows which installed extensions have an official replacement; `firebase
  ext:migrate` deploys the replacement before uninstalling the extension. If there is no official kit, all
  extensions are open source, so you can fork one and make your own kit.
  https://firebase.google.com/docs/extensions/users/migrate
  https://firebase.google.com/docs/extensions/users/migrate-self-created
- Timeline in Firebase's docs: phase one started 20 June 2026 (prepare), phase two from September 2026 (finish
  the migration with a shareable function kit). Firebase strongly recommends moving migrated functions to the
  **v2 SDK** straight away, to avoid a second migration later.
  https://firebase.google.com/docs/extensions/faq-and-troubleshooting
  https://firebase.google.com/docs/extensions/migration-best-practices
  https://firebase.google.com/docs/extensions/publishers/migrate

Note: firebase.google.com could not be opened directly from the session that wrote this (network allow-list);
the quotes above come from search results of those official pages. Please open the links once to double-check.

### The Stripe extension itself

- `github.com/invertase/stripe-firebase-extensions` (the repository of "Run Payments with Stripe",
  `invertase/firestore-stripe-payments`): *"This repository is not actively maintained."* ... *"no further
  updates, bug fixes, or support will be provided."* - archived by its owner on **18 June 2026**, read-only.
  https://github.com/invertase/stripe-firebase-extensions
- Before that, Stripe had already handed it over to Invertase (2023):
  https://github.com/stripe/stripe-firebase-extensions
- No official function kit for it was found. So the supported path for SnakeList is the same one Firebase's
  guide gives when no kit exists: our own code in Cloud Functions 2nd gen - kept deliberately small.
- Firebase's own Stripe tutorial also builds payments from Cloud Functions + the Stripe Node library rather than
  the extension: https://firebase.google.com/docs/tutorials/payments-stripe

### Stripe (what our functions follow)

- Checkout in subscription mode; provision on `checkout.session.completed`, keep provisioning on `invoice.paid`,
  or check the subscription is `active`:
  https://docs.stripe.com/billing/subscriptions/build-subscriptions ,
  https://docs.stripe.com/payments/checkout/build-subscriptions
- Webhooks: verify every event with `stripe.webhooks.constructEvent(rawBody, Stripe-Signature header, endpoint
  secret)`; any change to the raw body breaks verification. Stripe may send the same event more than once, so
  record handled event ids and skip repeats:
  https://docs.stripe.com/webhooks , https://docs.stripe.com/webhooks/signature ,
  https://stripe.dev/blog/building-solid-stripe-integrations-developers-guide-success
- Customer portal: `billingPortal.sessions.create({ customer, return_url })` gives a short-lived link; whether
  cancelling happens at once or at the end of the period is set in the portal configuration:
  https://docs.stripe.com/customer-management/integrate-customer-portal ,
  https://docs.stripe.com/api/customer_portal/sessions/create
- Since API version 2025-03-31 ("basil") `current_period_end` lives on the subscription **items**, not on the
  subscription (our code reads both): https://docs.stripe.com/changelog/basil/2025-03-31/deprecate-subscription-current-period-start-and-end
  The installed `stripe` npm package (23.2.0) uses API version `2026-11-18.endive`, where an invoice's
  subscription is under `invoice.parent.subscription_details.subscription` (also handled).

## What changed in SnakeList

| Before (extension) | Now (our functions, `firebase/functions/`) |
| --- | --- |
| The app wrote `customers/{uid}/checkout_sessions`; the extension filled in a Checkout url | The app calls `createCheckoutSession` (signed in only) and gets the url back. The server sells **only** `STRIPE_PRICE_ID`, only back to snakelist.com (or localhost), with `client_reference_id` = uid and an idempotency key per click |
| Portal link pasted in config | `createPortalSession` opens Stripe's portal for that account's own customer |
| Extension webhook wrote `customers/{uid}/subscriptions` and the `stripeRole` claim | `stripeWebhook` checks Stripe's signature, re-reads the subscription from Stripe, writes `customers/{uid}/subscriptions/{id}` (status, price, `current_period_end` as a Timestamp, `cancel_at_period_end`, `canceled_at`...), sets `stripeRole = "subscriber"` while a subscription is active/trialing and removes it otherwise. Repeated events are ignored (`stripeEvents/{id}`) |
| Secret key + webhook secret inside the extension | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` in Google Secret Manager (`defineSecret`) |

Extra safety: while testing, only accounts in Firestore `admins/{uid}` can open checkout (`CHECKOUT_OPEN_TO`);
a live key is refused and live events are ignored until `ALLOW_LIVE_MODE=true`; someone who already has Plus
can't start a second checkout. The app, `firestore.rules` and the `stripeRole` claim keep working unchanged
for everything else; the app no longer has permission to write anything under `customers/`.

Deploy steps: `firebase/DEPLOY.md`, section "Payments".
