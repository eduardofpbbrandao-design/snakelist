# Deploying SnakeList's Firebase rules and payment functions (for Eduardo's dad)

`firebase/firestore.rules` protects everything people save in SnakeList's Firebase project (`snakelist-7f5b4`):
saved lists, trail cameras, and - new - the Advent Calendar, seasonal achievements, the cursor setting and
(later) subscriptions. The events preview's anti-cheat only works once these rules are deployed: the server
stamps every Advent door with its own clock and refuses future doors, second claims and invented skips.

## 1. Check what is live now (2 minutes)

Firebase console -> Firestore Database -> **Rules**. Deploying REPLACES that whole text.
`firebase/firestore.rules` already covers `lists/`, `users/` and `cams/` (trail cameras). If the console has
rules for any other collection, copy those blocks into `firebase/firestore.rules` before deploying.

## 2. Deploy

```bash
npm install -g firebase-tools     # once
firebase login                     # once, with the Google account that owns the Firebase project
cd firebase                        # this folder (it has firebase.json and .firebaserc -> snakelist-7f5b4)
firebase deploy --only firestore:rules
```

## 3. Camera approvals: add Eduardo as admin (once)

The rules no longer contain anyone's email address. Approving trail cameras now needs a document:
Firestore -> **Start collection** `admins` -> Document ID = Eduardo's **User UID** (Authentication -> Users ->
copy the UID of his account) -> one field, e.g. `role` = `creator`. Nobody can create or change `admins`
from the app.

## 3b. Send to creator + posted sightings (v6.63) - deploy the rules again

`firestore.rules` now also has `photoSubmissions` (Send to creator: signed-in, create-only, "I took this photo"
ticked, JPEG under ~900 KB, nobody but admins reads them), `sightings` (Post sighting - the sightings preview:
public read of visible posts, nickname only, owner edits/deletes, places rounded) and `sightingReports`.
Until these rules are deployed, Send to creator and Post sighting answer "permission denied". Same command as in 2:
`cd firebase && firebase deploy --only firestore:rules`. The queries need no extra indexes.
To see whether anyone sent a photo: `python3 tools/check_photo_submissions.py` (after `gcloud auth login` with the
project owner's account), or Firebase console -> Firestore Database -> Data -> `photoSubmissions`.

## 3c. Event rewards only during their event (v6.65) - deploy the rules again

SnakeList Plus members can revisit past (archived) events, but a limited-time reward that wasn't earned while its
event was on must never be claimable afterwards. The app already refuses it (events/achievements.js, and the Advent
doors close with the calendar); `firestore.rules` now refuses it on the server too: a seasonal achievement
(`eventProgress/{uid}/achievements/{id}`) can only be saved between its event's start and end (the dates of
`events/config.js`, with the same time-zone margins as the Advent doors), and only under its own event
(`x-`/`c-`/`f-` Christmas 2026, `n-` New Year, `a-` Anniversary, `h-` Halloween, `s-` World Snake Day).
New Year rewards stay free - the rule doesn't look at subscriptions at all.
**Until this is deployed, only the app enforces it.** Same command as in 2:
`cd firebase && firebase deploy --only firestore:rules`. When a new event is added to `events/config.js`, add its
dates to `eventStart` / `eventEnd` in `firestore.rules` too (otherwise its achievements are refused).

## 3d. Community sharing (v6.94) - deploy the rules AND two functions

The Sightings tab now has **Community Sightings** and **Species Discovered**. They stay on an honest "Community
sharing opens soon" screen (nothing uploaded, no made-up members) until this is deployed - the app detects the
refused reads by itself, so nothing in the app needs changing afterwards.

1. Rules (adds `communitySettings`, `publicProfiles`, `publicCollections`, `publicSightings`, `speciesCounts`,
   `reviewers`; every older rule is unchanged): `cd firebase && firebase deploy --only firestore:rules`.
2. Functions: `cd firebase && firebase deploy --only functions:speciesCounts,functions:communityCleanup`
   (`speciesCounts` keeps the number of DIFFERENT members per species; `communityCleanup` deletes an account's public
   sightings when it switches sharing off). They run in `europe-west1`, like the payment functions; if Firebase says the
   Firestore database is in another region, deploy them to that region instead. Until they are deployed, Species
   Discovered counts members from the public collections in the browser (one collection per member, so it can't double
   count either).
3. Indexes: none needed (the app only uses `public == true` and `uid == X` filters and sorts in the browser).
4. Reviewers (later): a member who may verify shared sightings gets a document `reviewers/{their uid}` created by hand
   in the console (like `admins/`). Nobody can verify their own sighting, and the app can never write "verified".

What the server enforces: sharing is off until the account turns it on; public documents can't hold coordinates,
notes, times, towns, e-mails or photos of people (fixed field lists); place = country (+ region only if the account
turned Extra-safe off); date = a month at most; hidden species can't be public; species counts are written only by
the function. Tests: `node ../tests/firestore-community-rules.test.js` in the emulator (see 4) - 56 checks passed on
2026-12-08 - and `cd functions && node --test test/community.test.js` (8 tests, no emulator needed).

## 3e. Watch a device, chat, call and contacts (30 Dec 2026) - deploy the rules again

Eduardo asked for: the same account on several devices showing each other's changes live, "watch another device",
sharing a view-only link of what you see (only after confirming), a chat and a voice call inside that panel, and
saving the person you talk with as a contact (only if both agree).

- **Live sync between your own devices** needs nothing here: it uses the existing `lists/{uid}` rule.
- **Watch / share / chat / call / contacts** are a PREVIEW (only with `?devicespreview=1`) until these rules are
  deployed and Eduardo says OK. Deploy (same command as in 2; every older rule is unchanged):
  `cd firebase && firebase deploy --only firestore:rules`
- New collections: `liveShares/{id}` (+ `watchers`, `chat`, `call/{c}/ice` inside it), `liveCodes/{code}`,
  `devices/{uid}/open/{device}` (+ `requests`), `contactRequests/{id}`, `contacts/{uid}/people/{other}`,
  `blocks/{uid}/people/{other}`, `liveInvites/{id}`. No indexes, no functions, no keys, no paid services.
- What the server enforces: a share lives at most 3 hours and only its owner writes or deletes it; anyone with its long
  random id can GET it but nobody can LIST shares (no directory, no search for people); the share holds only the view
  (tab, species, search text, scroll, theme, screen size - fixed field list, never e-mails, names of the account, places,
  notes or the list); chat (max 500 characters) and call signalling only for the owner and signed-in people who joined
  that share; a contact can only be saved from a request the other person accepted; a blocked person can't join that
  owner's shares or ask again; invites only between two people who saved each other.
- Not stored after a share ends: Stop deletes the chat, the call documents, the watchers, the code and the share.
  (If a browser is closed without Stop, the share simply expires after 2 hours and its chat can no longer be read;
  the leftover documents are small - a scheduled clean-up function could delete expired ones later.)
- Voice calls use WebRTC with Google's free public STUN server only (no TURN relay, no costs). On strict networks (some
  schools, some mobile networks) a call can't connect; SnakeList then says so after 15 s and the chat keeps working.
- Tests: `node ../tests/firestore-devices-rules.test.js` in the emulator (see 4) - 73 checks passed on 2026-12-30;
  `tests/devices-p30.js` (the app with the Firestore + Auth emulators, two to three browsers).

## 4. Optional: run the rules tests first (needs Java 11+)

```bash
mkdir -p /tmp/fbtest && cd /tmp/fbtest && npm i firebase-tools @firebase/rules-unit-testing firebase@10
cd <repo>/firebase
NODE_PATH=/tmp/fbtest/node_modules npx firebase emulators:exec --only firestore --project demo-snakelist "node ../tests/firestore-rules.test.js"
NODE_PATH=/tmp/fbtest/node_modules npx firebase emulators:exec --only firestore --project demo-snakelist "node ../tests/firestore-community-rules.test.js"
NODE_PATH=/tmp/fbtest/node_modules npx firebase emulators:exec --only firestore --project demo-snakelist "node ../tests/firestore-devices-rules.test.js"
```
79 checks; all passed on 2026-11-30 (Firestore emulator, firebase-tools 13).


## Payments: SnakeList Plus with Stripe (test mode first)

The code is ready (`firebase/functions/`, our own Cloud Functions - the Stripe *extension* is no longer used,
because Firebase Extensions shut down on 31 March 2027; why: `firebase/STRIPE-MIGRATION.md`). These are the
things only you can do, in your own accounts. Tick them off one by one.

**The golden rule:** secret keys (they start with `sk_`, `rk_` or `whsec_`) are typed ONLY into your own
terminal when it asks for them. Never paste them in a chat, an email, a file or this repo. Not even to Claude.

### A. Test mode (Stripe sandbox - no real money)

- [ ] **1. Blaze plan.** Firebase console -> project `snakelist-7f5b4` -> Upgrade -> **Blaze** (pay as you go;
      needed for Cloud Functions; a few test payments cost nothing). Tip: set a budget alert of e.g. EUR 5
      (Google Cloud console -> Billing -> Budgets & alerts).
- [ ] **2. A key for the functions, in the Stripe sandbox.** Stripe Dashboard -> make sure the **sandbox** is
      selected -> Developers -> API keys -> **Create restricted key** -> "Building your own integration".
      Give it exactly these permissions (everything else: None):
      - Customers: **Write**
      - Checkout Sessions: **Write**
      - Subscriptions: **Read**
      - Customer portal: **Write**
      - Prices: **Read**, Webhook Endpoints: **Read** (only so the testers' "Check Stripe setup" button can check
        the price and webhook - without them it says "not checked")
      (Easier but less safe: use the sandbox's secret key `sk_test_...` instead.) Keep the tab open.
- [ ] **3. Update the Firebase tools** (once): `npm install -g firebase-tools` (version 14 or newer), then
      `firebase login`.
- [ ] **4. Put the key in Google's safe (Secret Manager).** In a terminal, in the repo's `firebase` folder:
      ```bash
      cd firebase
      firebase functions:secrets:set STRIPE_SECRET_KEY
      ```
      It asks for the value: paste the restricted key (`rk_test_...`) and press Enter. Then the webhook secret -
      you don't have it yet, so for now type `placeholder`:
      ```bash
      firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
      ```
      Since 19 Dec 2026 the functions also know a separate **live** configuration. Until you have live keys,
      give both live secrets the word `unset` (the deploy asks for every secret; `unset` means "not set up yet"):
      ```bash
      firebase functions:secrets:set STRIPE_LIVE_SECRET_KEY        # type: unset
      firebase functions:secrets:set STRIPE_LIVE_WEBHOOK_SECRET    # type: unset
      ```
- [ ] **5. Install and deploy.**
      ```bash
      cd functions && npm install && npm test && cd ..
      firebase deploy --only functions,firestore:rules
      ```
      `npm test` should say `fail 0` (51 tests on 19 Dec 2026). The deploy prints the functions; write down the address of
      **stripeWebhook** - it looks like `https://europe-west1-snakelist-7f5b4.cloudfunctions.net/stripeWebhook`
      (or `https://stripewebhook-....run.app`). The settings in `functions/.env` (price, "admins only", live mode
      off) are not secret and are already filled in.
- [ ] **6. Tell Stripe where to send payment news (webhook).** Stripe sandbox -> Developers -> **Webhooks** ->
      Add endpoint (or "Add destination" -> "Your account" -> Webhook endpoint) -> the stripeWebhook address from
      step 5 -> select exactly these 6 events:
      - `checkout.session.completed`
      - `customer.subscription.created`
      - `customer.subscription.updated`
      - `customer.subscription.deleted`
      - `invoice.paid`
      - `invoice.payment_failed`

      Save, then click **Reveal** next to "Signing secret" (`whsec_...`). Put it in the safe and redeploy:
      ```bash
      firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
      firebase deploy --only functions
      ```
- [ ] **7. The customer portal** (where people cancel). Stripe sandbox -> Settings -> Billing -> **Customer
      portal**: turn on "Cancel subscriptions" -> **At the end of the billing period**; turn **off** "Switch
      plans" / "Update quantities"; turn on "Update payment methods" and "Invoice history". Save.
- [ ] **8. Who may test.** While `PLUS_LAUNCH` is `closed` (the default, in `functions/.env`) only accounts that
      have a document in Firestore `admins/{uid}` can open checkout, and only in test mode - Eduardo's account
      already has one (section 3). Everyone else gets "SnakeList Plus isn't on sale yet" from the server.
      **Check Stripe setup:** in tester mode the Plus page has a button that asks the server to check the keys,
      the price (EUR 4.99, yearly), the webhook endpoint and its 6 events, and the customer portal settings, for
      test and live separately. It shows only ✔ / ✘ - never a key or secret.
- [ ] **9. Try it** (signed in as Eduardo, on snakelist.com). Since v6.66 the Plus page shows **Coming soon** to
      everyone - the owner included - until going live (B). To see the sandbox checkout, open
      **https://snakelist.com/?plus-test=1** once (this browser remembers it; `?plus-test=0` turns it off). With an
      account in `admins/{uid}` the Plus page then shows a **TEST MODE - tester only** box, the 4242 test card and
      a **TEST: Subscribe** button. Nobody else sees any of it.
      - TEST: Subscribe -> tick both boxes -> Stripe's page -> card `4242 4242 4242 4242`, any future date, any CVC
        -> back on SnakeList, after a few seconds Plus is on. Firestore now has
        `customers/<uid>/subscriptions/sub_...` with `status: active`.
      - **Manage subscription** -> Stripe's portal -> **Cancel** -> back on SnakeList you still have Plus (it says
        `cancel_at_period_end: true` in Firestore) until the end of the year you paid for.
      - Renewal, without waiting a year - **test clocks**: Stripe sandbox -> Billing -> Subscriptions -> "Test
        clocks" (or Developers -> Test clocks) -> New simulation -> add a customer with Metadata
        `firebaseUID` = Eduardo's User UID -> add a subscription with the SnakeList Plus price and card 4242 ->
        **Advance time** by 1 year and 1 day. Firestore's `current_period_end` moves a year on. Advance past
        the end after cancelling: the status becomes `canceled` and Plus switches off.
      - A failed renewal: in the same simulation, once the subscription is active, give the customer the card
        `4000 0000 0000 0341` as default (it attaches fine but fails when charged), then advance 1 year ->
        status `past_due`, Plus off.
      - In Stripe -> Webhooks -> your endpoint, every event should show **200**. If one shows 400, the signing
        secret in step 6 is wrong.

### B. Going live (real money) - only after Stripe's live verification is complete and a grown-up has said yes

**Until this is done, SnakeList Plus is "Coming soon" for everyone.** Since 19 Dec 2026 (D19-PLUSLIVE) test and
live are two separate configurations, and ONE launch setting - on the server and on the website - decides who can buy:

| Setting | Where | Now | Owner's real test purchase | On sale |
|---|---|---|---|---|
| Mode | server `functions/.env` `PLUS_MODE`; website `events/config.js` `subscription.stripe.mode` | `test` | `live` | `live` |
| Launch | server `PLUS_LAUNCH`; website `subscription.stripe.launch` | `closed` | `testers` | `public` |

- `closed`: nobody can pay real money; the sandbox checkout only for `admins/{uid}` accounts with `?plus-test=1`.
- `testers`: only `admins/{uid}` accounts, in the selected mode - with `live` that is a REAL payment (the page says so).
- `public`: everyone signed in. The server refuses `public` unless the mode is `live` and the key is a live key.
- Whatever the setting, the webhook keeps handling payments from people who already subscribed (renewals,
  cancellations, failed payments), and Manage subscription keeps working.
- Prices: test `price_1Uhap3Rrk4Su0TFbGHLi2gyQ` (sandbox), live `price_1Uf5QmRp3maaJph4gsOnrtnQ` - both already filled in
  on the server (`STRIPE_PRICE_ID`, `STRIPE_LIVE_PRICE_ID`) and on the website (`stripe.priceIds`).

Steps, in this order (only the account holder can do them; Claude never deploys functions or handles keys):

- [ ] Stripe account activated and **live verification complete** (business details, bank account; VAT / OSS as the accountant advises).
- [ ] Go through `docs/PLUS-LIVE-CHECKLIST.md` - every sandbox row ticked.
- [ ] In Stripe **live** mode: check that the price `price_1Uf5QmRp3maaJph4gsOnrtnQ` is SnakeList Plus, EUR 4.99,
      recurring every 1 year, active. Set up the customer portal again in live mode (step 7). Create a live restricted
      key with the same permissions as step 2.
- [ ] Add a **live** webhook endpoint: the same stripeWebhook address, the same 6 events (step 6, in live mode).
- [ ] Put the live key and the live endpoint's signing secret in the safe (typed in your terminal only):
      ```bash
      firebase functions:secrets:set STRIPE_LIVE_SECRET_KEY        # rk_live_...
      firebase functions:secrets:set STRIPE_LIVE_WEBHOOK_SECRET    # whsec_... of the LIVE endpoint
      firebase deploy --only functions
      ```
- [ ] On snakelist.com with `?plus-test=1`, signed in as Eduardo: **Check Stripe setup**. Every Live item must be ✔.
- [ ] One real purchase by the owner: `functions/.env` `PLUS_MODE=live`, `PLUS_LAUNCH=testers` and deploy the functions;
      `events/config.js` `mode: "live"`, `launch: "testers"` and publish the website. Subscribe (it says REAL PAYMENT),
      check Plus switches on, then cancel and refund it in Stripe.
- [ ] Open sales: `PLUS_LAUNCH=public` (`STRIPE_AUTOMATIC_TAX=true` if Stripe Tax is set up) and deploy the functions;
      `events/config.js` `launch: "public"` and publish. Coming soon disappears by itself.

**To close sales again** (something wrong): set `PLUS_LAUNCH=closed` and deploy the functions (checkout stops at once,
for everyone but admins), then put `launch: "closed"` back in `events/config.js` (Coming soon returns). Existing
subscribers keep their Plus and their renewals keep being recorded.

### C. If the old Stripe *extension* was ever installed

Our functions replace it completely, so remove it - **after** step 9 works:
1. Firebase console -> **Extensions** -> "Run Payments with Stripe" -> Manage -> **Uninstall** (or
   `firebase ext:list` then `firebase ext:uninstall <its instance id>`, e.g. `firestore-stripe-payments`).
   Do it before 31 March 2027 - after that, extensions can't be uninstalled from the console any more.
2. Stripe -> Developers -> Webhooks: delete the extension's old endpoint (its address contains
   `ext-firestore-stripe-payments`). Keep the new `stripeWebhook` one.
3. Google Cloud console -> Security -> Secret Manager: delete the extension's secrets (names starting with
   `ext-firestore-stripe-payments-`). Do NOT delete `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET`.
4. Nothing to move by hand: customers the extension made (`customers/{uid}.stripeId`) are found by the new
   functions, and their subscriptions are rewritten by the next Stripe event.

### Later: the Anniversary free 30 days (21-27 Aug 2027)

Still to build: a server function that starts a Stripe subscription with a 30-day trial and **no card**, set to
cancel (not charge) when the trial ends. The rules already allow each account to claim it once
(`promoClaims/{uid}/promos/anniv2027-free`, `paidAfter` must be `false`).

## Support SnakeList (voluntary contributions) - closed until you open it

The same deploy also adds `createSupportCheckout` and `getSupportSession` (firebase/functions/support.js). They stay
**closed** (`SUPPORT_PAYMENTS_OPEN=false`, and `support/config.js` `SUPPORT_LIVE: false` on the website) until the
checklist in **firebase/SUPPORT-PAYMENTS.md** is done: Stripe live verification, an accurate business description,
Stripe's OK for tips, a refund policy, tax, and the webhook's two extra events. A contribution never gives Plus.
Deploy the rules again too (`supportPayments` / `supportLimits` are server-only).
