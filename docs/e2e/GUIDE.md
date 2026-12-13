# E2E Guide — structure, conventions & how to write a new flow

This is the reference for our Playwright end-to-end suite. Read it before adding a new
`*.flow.spec.ts`. The companion file [FLOWS.md](./FLOWS.md) is the live catalogue of the
flows we already have — extend it whenever you add one.

> **North star:** an E2E flow is a *complete mirror of the production journey*. We do **not**
> mock core business logic. The only thing bridged is Stripe's hosted checkout page and its
> event delivery (see [Stripe bridge](#stripe-bridge)). The checkout endpoint, the webhook
> handler, the amount‑tamper guard, the refund service, the session lifecycle — all real.

---

## 1. Layout

```
e2e/
  auth.setup.ts              # logs in admin/learner/tutor → saves storage state
  *.smoke.spec.ts            # boots the app, checks it serves & gates auth (no login)
  *.flow.spec.ts             # the visible, authenticated journeys (the real suite)
  cleanup-flows.ts           # removes data the flows intentionally leave behind
  helpers/                   # everything shared — specs MUST NOT import other specs
docs/e2e/
  GUIDE.md                   # this file
  FLOWS.md                   # catalogue of current flows
playwright.config.ts         # projects, web server, slowMo
```

### Playwright projects (`playwright.config.ts`)

| Project     | Matches                 | Notes |
|-------------|-------------------------|-------|
| `setup`     | `auth.setup.ts`         | Logs the three roles in, writes `e2e/.auth/*.json`. |
| `smoke`     | `*.smoke.spec.ts`       | No auth; just proves the server runs and redirects unauthenticated users. |
| `slot-flow` | `*.flow.spec.ts`        | The real suite. `dependencies: ["setup"]`, `timeout: 150_000`, `slowMo: E2E_SLOWMO`. |

The web server is started by Playwright (`pnpm dev`) and **reused if already running**
locally. New `*.flow.spec.ts` files are picked up automatically — no config change needed.

---

## 2. Authentication & roles

`auth.setup.ts` signs in three real accounts and saves their storage state to
`e2e/.auth/{admin,learner,tutor}.json` (paths exported from
[`helpers/paths.ts`](../../e2e/helpers/paths.ts)). Flows open contexts from those state files:

```ts
const adminCtx   = await browser.newContext({ storageState: ADMIN_STATE });
const learnerCtx = await browser.newContext({ storageState: LEARNER_STATE });
```

Credentials come from env (see [§7](#7-environment)). If a state file is missing, the flow
**skips itself** — never hard‑fails for a missing credential.

---

## 3. The base `test` — import it, not `@playwright/test`

Always import `test`/`expect` from the shared base:

```ts
import { test, expect } from "./helpers/e2e-test";
```

[`helpers/e2e-test.ts`](../../e2e/helpers/e2e-test.ts) extends Playwright's `test` so that
during a `--headed` run the **active actor's browser window jumps to the front** as the flow
moves admin → tutor → learner. It does this by patching `Page.prototype.goto` to call
`bringToFront()` first (an actor switch always begins with a navigation). It's a no‑op when
headless. It also re‑exports `expect`, `chromium`, `devices` and the Playwright types, so the
helpers import everything from this one module.

> Playwright forbids a spec from importing another spec. **All shared code lives in
> `helpers/`.**

---

## 4. Fidelity rules — what's real vs bridged

**Drive through the real UI** wherever it's the user's actual path:

- Learner books via the real calendar / booking dialog.
- Admin refunds via the real `RefundDialog` (`/admin/payments`).
- Admin cancels a refund's sessions via the real **Cancel Sessions** button
  (`/admin/payments` → Refunds tab), not the API.

**Use the API only for** (a) the Stripe bridge, (b) genuine setup shortcuts that aren't the
behaviour under test (e.g. a remaining‑hours follow‑up booking via `POST /api/v1/bookings`),
and (c) **assertions read straight from the DB** via `helpers/db-cleanup.ts`.

If you find yourself calling an endpoint that the user would normally reach by clicking, stop
— drive the click instead. That's the whole point of the suite.

### Stripe bridge

Stripe's hosted page can't be scripted, so two pieces are bridged in
[`helpers/stripe-webhook.ts`](../../e2e/helpers/stripe-webhook.ts):

- `createTestCharge(amountMinor, currency)` — a **real, refundable** PaymentIntent via
  `pm_card_visa` (so real Stripe refunds actually succeed in tests).
- `deliverCheckoutCompleted` / `deliverCheckoutExpired` / `deliverPaymentFailed` — deliver a
  **properly signed** webhook to our real `/api/v1/webhooks/stripe` handler.

`stripeTestReady()` gates any paid flow; without Stripe test keys the flow skips.

---

## 5. Headed runs: watchability & stability

- **Window to front per actor** — handled by the base `test` (see [§3](#3-the-base-test--import-it-not-playwrighttest)).
- **slowMo is env‑driven, never hardcoded.** The config reads `E2E_SLOWMO` (default `400`).
  Set `E2E_SLOWMO=0` for a fast run, `E2E_SLOWMO=100` for a gentle one. Do **not** put a
  per‑file `slowMo` literal in a spec.
- **Fresh browser per cycle.** Headed Chrome can freeze its render process across long,
  multi‑cycle runs. Flows that loop launch a **new** browser per cycle via
  `launchCycleBrowser()` (in `helpers/slot-hold.ts`) with `--disable-gpu` and
  `--disable-dev-shm-usage`. Refund setups do the same — each `setupPaid*` owns its browser.
- **Run single‑worker.** The flows share one learner account, so parallel workers pollute
  each other's assertions. All `test:e2e:flow:*` scripts use `--headed --workers=1`.

---

## 6. Data hygiene — flows leave real data behind

Flows create real rows (slots, courses, payments, refunds). At the end each one records what
it made via `recordFlowArtifact(...)` ([`helpers/flow-artifacts.ts`](../../e2e/helpers/flow-artifacts.ts))
and prints:

```
[kept] Refund flow data — "…".  Remove it with: pnpm test:e2e:flow:cleanup
```

`pnpm test:e2e:flow:cleanup` runs [`cleanup-flows.ts`](../../e2e/cleanup-flows.ts) and removes
all recorded artifacts.

> **Run cleanup before the programme flows.** Programme bookings need a free tutor window
> inside the `/sessions/book` horizon (~28 days). Accumulated test data congests that range
> and causes "no free tutor window" failures — clear it first.

---

## 7. Environment

| Var | Purpose |
|-----|---------|
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD`     | Admin login for `auth.setup.ts`. |
| `E2E_LEARNER_EMAIL` / `E2E_LEARNER_PASSWORD` | Learner login (also used to locate the learner's rows in admin lists). |
| `E2E_TUTOR_EMAIL` / `E2E_TUTOR_PASSWORD`     | Tutor login (programme flows). |
| `E2E_SLOWMO`                                 | Per‑action delay in ms (default `400`). User‑controlled. |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | The Stripe bridge; paid flows skip without them. |

Notes that affect flows:

- **Rate limiter is bypassed in `development`** so repeated booking attempts don't 429.
- **Booking horizons.** The consultation slot calendar has *no* horizon (far‑future is
  bookable); the programme `/sessions/book` calendar has a `weeksAhead` (~28‑day) horizon, so
  `pickFreeTutorWindow` searches day offsets 8–21 and `pickFreeSlot` uses 12–45.
- Tests **must not** change admin/session config or env vars — those are set manually and the
  dev server restarted by hand.

---

## 8. Anatomy of a flow

The shape every flow follows:

```ts
import { test, expect } from "./helpers/e2e-test";
import fs from "node:fs";
import { ADMIN_STATE, LEARNER_STATE } from "./helpers/paths";
import { stripeTestReady } from "./helpers/stripe-webhook";
import { getRefundForPayment } from "./helpers/db-cleanup";
import { setupPaidConsultation, refundViaUI } from "./helpers/refunds";

test.use({ actionTimeout: 45_000, navigationTimeout: 60_000 });

function skipUnready() {
  test.skip(!(fs.existsSync(ADMIN_STATE) && fs.existsSync(LEARNER_STATE)), "Provide E2E_* creds.");
  test.skip(!stripeTestReady(), "Stripe test keys absent.");
}

test("consultation: full gateway refund — session kept", async () => {
  skipUnready();
  test.slow();                                   // these journeys are long
  const b = await setupPaidConsultation();       // owns its browser; builds real paid booking
  try {
    await refundViaUI(b.admin, { rowFilter: b.rowFilter, amount: b.amount, cancelSessions: false });
    const r = await getRefundForPayment(b.paymentId);   // assert from the DB
    expect(r.refundStatus).toBe("COMPLETED");
    expect(r.paymentStatus).toBe("REFUNDED");
  } finally {
    await b.finish();                            // record artifact + close browser
  }
});
```

Key points: **skip guards** first; `test.slow()` for the long journeys; a `setup*` helper that
owns its browser and returns the handles + `finish()`; act through the **UI**; **assert from
the DB**; clean up in `finally`.

---

## 9. Adding a new flow — checklist

1. **Create** `e2e/<domain>-<scenario>.flow.spec.ts` (the `.flow.spec.ts` suffix makes the
   `slot-flow` project pick it up automatically).
2. **Import** `test`/`expect` from `./helpers/e2e-test` — never from `@playwright/test`, never
   from another spec.
3. **Reuse helpers**; put any new shared logic in `helpers/`, not in the spec.
4. **Guard** with auth + (if paid) `stripeTestReady()` skips.
5. **Drive through the real UI**; bridge only Stripe + true setup shortcuts; assert from the DB.
6. **Own the browser** (use `launchCycleBrowser()` / a `setup*` helper) and **record + close**
   in a `finally` via `recordFlowArtifact` / `finish()`.
7. **Add an npm script**: `"test:e2e:flow:<name>": "playwright test <name> --project=slot-flow --headed --workers=1"`.
8. **Run** it: `pnpm test:e2e:flow:<name>` (run `pnpm test:e2e:flow:cleanup` first if it's a
   programme flow).
9. **Document** it in [FLOWS.md](./FLOWS.md).

---

## 10. Helper reference

| Helper | What it gives you |
|--------|-------------------|
| `e2e-test.ts`            | The base `test`/`expect` with active‑window‑to‑front. **Import everything from here.** |
| `paths.ts`              | `ADMIN_STATE` / `LEARNER_STATE` / `TUTOR_STATE` storage‑state paths. |
| `supabase-auth.ts`      | Session‑cookie injection used by `auth.setup.ts`. |
| `slot-hold.ts`          | `launchCycleBrowser`, `safeClose`, slot/window pickers, `createAdminSlot`, `bookConsultViaUI`, `bookProgrammeViaUI`, `createCourse`, `assignTutor`, the slot‑hold cycles, `toMin`/`toHHMM`. |
| `stripe-webhook.ts`     | `stripeTestReady`, `createTestCharge`, signed‑webhook delivery (completed/expired/failed). |
| `refunds.ts`            | `setupPaidConsultation`, `setupPaidProgramme`, `refundViaUI`, `cancelRefundSessionsViaUI`. |
| `booking-actions.ts`    | Admin reject / cancel / refund UI helpers (`adminRejectPendingSession`, `cancelApprovedSession`, `adminRefundPayment`). |
| `admin-ui.ts`           | Admin category/course UI helpers. |
| `region-pricing.ts`     | Region/currency pricing constants + tutor‑window/group‑booking helpers. |
| `consultation-pricing.ts` | Consultation rate fetch/expectation + slot/booking helpers. |
| `checkout-assertions.ts`  | `assertCheckoutIsStripe`, `assertPaymentSuccessPage`. |
| `db-cleanup.ts`         | Direct‑DB reads for assertions (`getPaymentLifecycle`, `getConsultationSession`, `getProgrammeFlowOutcome`, `getRefundForPayment`, …) + the cleanup queries. |
| `flow-artifacts.ts`     | `recordFlowArtifact` / `loadFlowArtifacts` / `clearFlowArtifacts` — the keep‑and‑clean ledger. |
