import { test, expect, type Browser } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE } from "./helpers/paths";
import { getConsultationSession } from "./helpers/db-cleanup";
import { recordFlowArtifact } from "./helpers/flow-artifacts";
import { stripeTestReady } from "./helpers/stripe-webhook";
import {
  assertPriceAndFulfill,
  bookConsultationAndCapture,
  createAdminSlot,
  expectedConsultationPrice,
  fetchConsultationRates,
  pickFreeConsultationWindow,
} from "./helpers/consultation-pricing";
import { devCountry } from "./helpers/region-pricing";

// Region-based CONSULTATION pricing — 1-on-1 (Flow 1). FULL UI (admin + learner)
// against the REAL running app + dev DB + Stripe test mode, asserting the price the
// server resolved for the learner's geo matches the rates configured in Session
// Management. One of the visible `*.flow.spec.ts` flows (run by the `slot-flow` project).
//
//   1. ADMIN creates a 1-hour one-time 1-on-1 admin slot.
//   2. LEARNER books the consultation: the slot step shows the region Fee, then the
//      gateway checkout sends only a pricing context and the server resolves the amount
//      + currency from NEXT_PUBLIC_DEV_COUNTRY. The hosted Stripe page is bridged by a
//      real test charge + a signed webhook whose amount-tamper guard rejects any mismatch
//      — so a successful fulfillment proves the displayed Fee, the checkout and the stored
//      payment ALL agree on the resolved region amount.
//
// The test does NOT change the Session Management rates — configure them manually first
// (Admin → Session Management → Settings) and the spec reads the live values and asserts
// the booking resolves them correctly for the current geo:
//   • Scenario A (LKR + GBP configured): LK → LKR, UK (or any non-LK) → GBP.
//   • Scenario B (GBP only / LKR cleared): always GBP — LK falls back to GBP.
//
// The geo is also NOT touched — set NEXT_PUBLIC_DEV_COUNTRY=LK or UK (and restart the dev
// server) before the run. Booked slots/payments are recorded for
// `pnpm test:e2e:flow:cleanup` (as the other consultation flows do). Auto-skips when the
// Stripe test keys / E2E_* creds are absent.
//
// Run visibly with:  pnpm test:e2e:flow:consultation-region-pricing

function authReady() {
  return fs.existsSync(ADMIN_STATE) && fs.existsSync(LEARNER_STATE);
}

/** Admin + learner contexts on distinct IPs (separate rate-limit budgets). */
async function openActors(browser: Browser, ipPrefix: string) {
  const adminCtx = await browser.newContext({
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { "x-forwarded-for": `${ipPrefix}.1` },
  });
  // No country override — the server resolves currency from NEXT_PUBLIC_DEV_COUNTRY.
  const learnerCtx = await browser.newContext({
    storageState: LEARNER_STATE,
    extraHTTPHeaders: { "x-forwarded-for": `${ipPrefix}.3` },
  });
  return { adminCtx, learnerCtx };
}

test("consultation 1-on-1 resolves the configured region price (LKR for LK, else GBP fallback)", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid consultation can't run.");

  const { adminCtx, learnerCtx } = await openActors(browser, "10.35.0");
  const admin = await adminCtx.newPage();
  const learner = await learnerCtx.newPage();

  const slotIds: string[] = [];
  const paymentIds: string[] = [];

  try {
    // Read the rates the admin configured + derive what THIS geo should resolve.
    const rates = await fetchConsultationRates(adminCtx.request);
    const expected = expectedConsultationPrice("ONE_ON_ONE", rates);

    // 1. Admin creates a 1h 1-on-1 slot.
    const win = await pickFreeConsultationWindow(adminCtx.request, "ONE_ON_ONE");
    const slotId = await createAdminSlot(admin, win, "ONE_ON_ONE");
    slotIds.push(slotId);

    // 2. Learner sees the Fee, books, pays — server-resolved amount/currency.
    const paymentId = await bookConsultationAndCapture(learner, win, expected);
    paymentIds.push(paymentId);
    await assertPriceAndFulfill(learner, paymentId, expected);

    // Fulfillment created the PENDING consultation with the payment APPROVED.
    await expect
      .poll(async () => (await getConsultationSession(slotId))?.status, { timeout: 20_000 })
      .toBe("PENDING");
    expect((await getConsultationSession(slotId))?.paymentStatus, "payment approved").toBe("APPROVED");

    console.log(
      `\n[kept] consultation 1-on-1 — geo ${devCountry() || "(unset)"} → ` +
        `${expected.currency} ${expected.amount}. slot ${slotId}.\n` +
        `       Remove it with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    recordFlowArtifact({
      kind: "consultation",
      slotIds,
      paymentIds,
      title: `E2E Consultation Region 1-on-1 ${Date.now()}`,
    });
    await adminCtx.close();
    await learnerCtx.close();
  }
});
