# Support SnakeList: voluntary contributions (for the adult Stripe account holder)

The page `https://snakelist.com/support/` (`support/index.html`) lets visitors make a **one-off, voluntary
contribution** of EUR 1 to EUR 500 towards SnakeList's costs. `/donate/` redirects to it.

**It is "Coming soon" now.** Nothing can be paid: the pay button is disabled and the page never contacts Stripe.
It stays that way until **you** (the adult who holds the Stripe account) have done everything on the checklist
below and flipped the two switches at the end.

What it is, and what it is not:

- It is **voluntary support / a tip for a free personal website** (SnakeList's content: the checklist, maps and
  species pages people already use for free).
- It is **not a charitable donation**. SnakeList is not a registered charity or non-profit, so the page never says
  "donation to charity" and never says "tax-deductible".
- It is **not SnakeList Plus**. Supporting unlocks nothing. The code that records a contribution never touches
  `customers/`, subscriptions or the `stripeRole` claim (a unit test checks this).
- Card details are only ever entered on **Stripe's hosted Checkout page**. They never reach SnakeList.

## What Stripe's policies say (read on 8 Dec 2026)

These pages were read for this document:

1. **Requirements for accepting tips or donations**
   https://support.stripe.com/questions/requirements-for-accepting-tips-or-donations
   - "a tip must be given for a good or service that has been provided (e.g., content)".
   - "a donation must be tied to a specific charitable purpose that you're committing to accomplish". You may not
     accept donations on behalf of someone else, and "donations must be used for the charitable purpose described to
     the donor".
   - "Stripe does not support payment processing for personal or peer-to-peer money transmission (e.g., sending money
     between friends)".
   - Country rules, for example: Hong Kong and Thailand, no donations; India, no charities or donations to them;
     Japan, no donations to individuals; Australia, no donations not linked to a specific good or service;
     Singapore, only government-registered charities or registered religious organisations.
2. **Prohibited and restricted businesses**
   https://stripe.com/legal/restricted-businesses
   - Under *Crowdfunding and fundraising*, "Fundraising conducted by nonprofits, charities, political organizations"
     and "Crowdfunding platforms" are **restricted** (they need Stripe's approval). "Organizations fundraising for a
     charitable purpose" are supported only in Australia, Canada, the UK and the US.
   - Under *Content creation platforms*, platforms where creators "receive content-related tips and other payments
     in exchange for their content" are restricted.
   - Prohibited everywhere: processing where "there is no bona fide good or service sold, or donation accepted".
3. **Prohibited and Restricted Businesses List - FAQs**
   https://support.stripe.com/questions/prohibited-and-restricted-businesses-list-faqs
   - "most registered charities may use Stripe to fundraise". Stripe "might be able to support businesses on its
     Prohibited and Restricted Businesses list with explicit prior approval"; the review at account activation decides.
4. **How to accept donations through Stripe**
   https://support.stripe.com/questions/how-to-accept-donations-through-stripe
   - Points to the requirements page above and says "If you are a new Stripe user, additional reviews to ensure
     compliance may be required."

**What this means for SnakeList.** A non-charity can't take "donations" for a charitable purpose (and outside
AU/CA/UK/US charitable fundraising isn't supported at all). So the page is framed as **voluntary support / tips for
a free website whose content people already use**. That is the closest fit to Stripe's "tip for content that has
been provided" rule. But this is not a lawyer's reading, and Stripe decides. **Before switching it on, the account
holder should describe it to Stripe support exactly as it is** ("optional tips from visitors of my family's free
snake-information website, snakelist.com, one-off EUR 1-500, no goods delivered, not a charity") **and get their
confirmation in writing** that the account may accept it.

Other things that follow from the code (not from Stripe's pages):
- Checkout uses `submit_type: "pay"`, not `"donate"`. The `"donate"` button text would suggest a charity.
- The product name on the receipt is "Support for SnakeList (voluntary contribution)".

## Checklist before switching it on

Do these in order. Tick each one off.

- [ ] **Stripe live verification complete.** The account is activated for live payments and shows no
      outstanding requirements (Dashboard -> Settings -> Business -> Account status). The same verification also
      gates SnakeList Plus (DEPLOY.md / STRIPE-MIGRATION.md).
- [ ] **Business description is accurate.** In Settings -> Business -> Public details / Business details,
      describe snakelist.com as a free educational website about snakes, which offers an optional paid
      subscription (SnakeList Plus) and accepts optional voluntary tips. Do not call it a charity.
- [ ] **Stripe has confirmed tips are allowed** for this account (see above). Keep the email.
- [ ] **Refund policy decided and published.** The page currently says: a mistake (wrong amount, double payment)
      reported within 14 days through Report a problem is refunded in full. Change the FAQ in
      `support/index.html` if you want a different policy. Refund from Dashboard -> Payments -> the payment ->
      Refund. Also add the policy to `terms.html`.
- [ ] **Tax checked.** Voluntary tips received are normally income for the account holder. Ask an accountant or
      the local tax office how to declare them, and whether VAT applies to tips for a free website. Stripe Tax
      (`STRIPE_AUTOMATIC_TAX`) is shared with Plus. Only turn it on if you have set Stripe Tax up.
- [ ] **Statement descriptor** (Settings -> Business -> Public details) reads something people recognise,
      e.g. `SNAKELIST.COM`.
- [ ] **Webhook.** The webhook endpoint already used for Plus (`stripeWebhook`, see DEPLOY.md) must also send these
      events: `checkout.session.completed`, `checkout.session.async_payment_succeeded` and
      `checkout.session.async_payment_failed`. Add the two async events to the endpoint in Dashboard -> Developers
      -> Webhooks. The signing secret is a Functions secret, never a file:
      ```bash
      firebase functions:secrets:set STRIPE_WEBHOOK_SECRET      # paste the endpoint's signing secret (whsec_...) when asked
      firebase functions:secrets:set STRIPE_SECRET_KEY          # the live secret key (sk_live_... or a restricted rk_live_...) when going live
      ```
      Never paste a key into this repo, a chat, `config.js` or any `.env` file.
- [ ] **Sandbox test first.** With the **test** keys:
      1. Deploy with `SUPPORT_PAYMENTS_OPEN=true` (step 2 below).
      2. In a local copy, set `support/config.js` `SUPPORT_LIVE: true` and the functions address.
      3. Pay EUR 1 with Stripe's test card.
      4. Check that the thank-you page shows the thanks and that Firestore has `supportPayments/<cs_test_...>` with
         `status: "paid"`.
      5. Cancel a second checkout and check that the page says it was cancelled.
- [ ] **Live.** Only after all of the above.

## Switching it on (two switches, both needed)

1. **Server (Cloud Functions):** set `SUPPORT_PAYMENTS_OPEN=true` in `firebase/functions/.env.snakelist-7f5b4`.
   For live keys, `ALLOW_LIVE_MODE=true` must also be set (it is shared with Plus). Then deploy:
   ```bash
   cd firebase && firebase deploy --only functions
   ```
   While it is `false` (the default), `createSupportCheckout` refuses everyone, even if the page is changed.
2. **Website:** in `support/config.js` set `SUPPORT_LIVE: true` and
   `functionsBase: "https://europe-west1-snakelist-7f5b4.cloudfunctions.net/"` (the region is in
   `functions/index.js`). Then rebuild and publish the site. Without `functionsBase` the button stays disabled
   and the thank-you page can't confirm anything.

To close it again, set `SUPPORT_LIVE: false` (the page goes back to "Coming soon" straight away) and/or
`SUPPORT_PAYMENTS_OPEN=false`.

The claude.ai artifact copy (`tools/build_artifact.py`) always writes its own `support/config.js` with
`SUPPORT_LIVE: false`, so the testing copy can never take money.

## How it works (code)

| Part | File | What it does |
|---|---|---|
| Page | `support/index.html`, `support.css`, `support.js`, `config.js` | Amounts EUR 1/3/5/10/20 + custom (EUR 1-500, 2 decimals). Coming soon unless the switch is on, there is a functions address and the browser is online. When live: calls `createSupportCheckout` and follows ONLY a `https://checkout.stripe.com/` address. |
| Thank-you | `support/thanks/index.html` | Reads `session_id`, asks `getSupportSession`, and shows "Thank you for supporting SnakeList!..." only for `status: "paid"`. Otherwise it says not complete / cancelled / can't confirm. No names or amounts are shown. |
| `createSupportCheckout` | `functions/support.js` | Callable, no sign-in. Validates the amount, a request id and the return address. Rate limit: 10 checkouts an hour per IP (only a hash is stored, `supportLimits/`). Creates a Checkout Session with `mode: "payment"`, EUR `price_data`, `metadata.kind = "support"`, success URL `.../support/thanks/?session_id={CHECKOUT_SESSION_ID}`, cancel URL `.../support/?status=cancelled` and idempotency key `snakelist-support-<requestId>-<cents>`. |
| `getSupportSession` | `functions/support.js` | Returns only `{ status: "paid" \| "unpaid" \| "cancelled" \| "unknown", paid }` for a `cs_...` id that is a support session. |
| Webhook | `functions/payments.js` -> `support.js` | Same signature check as Plus. Support events are recorded once per event id (`stripeEvents/`) in `supportPayments/{sessionId}`: `{ kind, status: pending/paid/failed, amount, currency, livemode, lastEvent, updated }`. No name, email, address or card data. A later "pending" never overwrites "paid". It never grants Plus. |
| Rules | `firestore.rules` | `supportPayments` and `supportLimits`: nobody in the app can read or write them. Deploy the rules again (DEPLOY.md step 2). |

Tests: `cd firebase/functions && npm test` (Stripe is mocked: amount validation, session parameters,
paid/unpaid/cancelled, duplicate event, never Plus). Page: `tests/support-page.js` (Playwright).
