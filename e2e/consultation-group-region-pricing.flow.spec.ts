import { test, expect, type Browser } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE } from "./helpers/paths";
import { getConsultationSession } from "./helpers/db-cleanup";
import { recordFlowArtifact } from "./helpers/flow-artifacts";
import { stripeTestReady } from "./helpers/stripe-webhook";
import {
  assertPriceAndFulfill,
  bookGroupConsultationAndCapture,
  createAdminSlot,
  expectedConsultationPrice,
  fetchConsultationRates,
  pickFreeConsultationWindow,
} from "./helpers/consultation-pricing";
import { devCountry } from "./helpers/region-pricing";

// Region-based CONSULTATION pricing — GROUP (Flow 2). The group-delivery twin of
// consultation-region-pricing.flow.spec.ts: FULL UI (admin + learner) against the REAL
// app + dev DB + Stripe test mode, asserting the price the server resolved for the
// learner's geo matches the configured Session Management rates, plus the group
// participant cap. One of the visible `*.flow.spec.ts` flows (run by `slot-flow`).
//
//   1. ADMIN creates a 1-hour one-time GROUP admin slot.
//   2. LEARNER books the group consultation: the slot step shows the region Fee, the
//      participant step enforces the configured cap, and the gateway checkout sends only
//      a pricing context so the server resolves amount + currency from
//      NEXT_PUBLIC_DEV_COUNTRY. The hosted Stripe page is bridged by a real test charge +
//      a signed webhook whose amount-tamper guard rejects any mismatch — so a successful
//      fulfillment proves the Fee, the checkout and the stored payment ALL agree.
//
// The test does NOT change the Session Management rates — configure them manually first
// (Admin → Session Management → Settings) and the spec reads the live values and asserts
// the booking resolves them correctly for the current geo:
//   • Scenario A (group LKR + GBP configured): LK → LKR, UK (or any non-LK) → GBP.
//   • Scenario B (GBP only / group LKR cleared): always GBP — LK falls back to GBP.
//
// The cap is read from the configured Max Participants: when set (and small enough to
// drive), the spec adds that many participants and asserts the limit is enforced.
//
// The geo is also NOT touched — set NEXT_PUBLIC_DEV_COUNTRY=LK or UK (and restart the dev
// server) before the run. Booked slots/payments are recorded for
// `pnpm test:e2e:flow:cleanup`. Auto-skips when the Stripe test keys / E2E_* creds are absent.
//
// Run visibly with:  pnpm test:e2e:flow:consultation-group-region-pricing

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

const participant = (n: number) => `e2e-consult-group-${n}@example.com`;

test("consultation group resolves the configured region price and enforces the participant cap", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid consultation can't run.");

  const { adminCtx, learnerCtx } = await openActors(browser, "10.37.0");
  const admin = await adminCtx.newPage();
  const learner = await learnerCtx.newPage();

  const slotIds: string[] = [];
  const paymentIds: string[] = [];

  try {
    // Read the rates the admin configured + derive what THIS geo should resolve.
    const rates = await fetchConsultationRates(adminCtx.request);
    const expected = expectedConsultationPrice("GROUP", rates);

    // 1. Admin creates a 1h GROUP slot.
    const win = await pickFreeConsultationWindow(adminCtx.request, "GROUP");
    const slotId = await createAdminSlot(admin, win, "GROUP");
    slotIds.push(slotId);

    // Drive the participant cap when a configured Max Participants is small enough to
    // reach; otherwise just book with one participant.
    const max = rates.generalGroupMaxParticipants;
    const capN = max != null && max >= 1 && max <= 10 ? max : null;
    const participants = capN
      ? Array.from({ length: capN }, (_, i) => participant(i + 1))
      : [participant(1)];

    // 2. Learner sees the Fee, (hits the cap), books, pays.
    const paymentId = await bookGroupConsultationAndCapture(
      learner,
      win,
      expected,
      participants,
      capN ?? undefined
    );
    paymentIds.push(paymentId);
    await assertPriceAndFulfill(learner, paymentId, expected);

    await expect
      .poll(async () => (await getConsultationSession(slotId))?.status, { timeout: 20_000 })
      .toBe("PENDING");
    expect((await getConsultationSession(slotId))?.paymentStatus, "payment approved").toBe("APPROVED");

    console.log(
      `\n[kept] consultation group — geo ${devCountry() || "(unset)"} → ` +
        `${expected.currency} ${expected.amount}` +
        `${capN ? `, cap ${capN}` : ""}. slot ${slotId}.\n` +
        `       Remove it with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    recordFlowArtifact({
      kind: "consultation",
      slotIds,
      paymentIds,
      title: `E2E Consultation Region Group ${Date.now()}`,
    });
    await adminCtx.close();
    await learnerCtx.close();
  }
});
