/* Support SnakeList - the ONE switch for the Support page (support/index.html) and its thank-you page (support/thanks/).

   SUPPORT_LIVE
     false (now): the page shows "Support SnakeList - Coming soon". Amounts can be picked to preview, but the pay button
                  stays disabled and nothing ever goes to a checkout.
     true:        ONLY the adult Stripe account holder sets this, and only after every step in firebase/SUPPORT-PAYMENTS.md
                  is done (Stripe live verification, business description, refund policy, tax, webhook secret) and the
                  functions are deployed with SUPPORT_PAYMENTS_OPEN=true. Even then the button only works when
                  functionsBase below is filled in.

   functionsBase  where the Cloud Functions createSupportCheckout / getSupportSession answer, ending in "/", e.g.
                  "https://europe-west1-<firebase-project-id>.cloudfunctions.net/" (firebase/functions/index.js REGION).
                  Empty = the page can neither start a payment nor confirm one.

   Nothing secret ever goes in this file (it is public): no Stripe keys of any kind. */
window.SL_SUPPORT_CONFIG = {
  SUPPORT_LIVE: false,
  functionsBase: ""
};
