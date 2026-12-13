import { test, expect } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE, TUTOR_STATE } from "./helpers/paths";
import { stripeTestReady } from "./helpers/stripe-webhook";
import { getRefundForPayment, getProgrammeFlowOutcome } from "./helpers/db-cleanup";
import {
  setupPaidProgramme,
  refundViaUI,
  cancelRefundSessionsViaUI,
} from "./helpers/refunds";

// Dedicated PROGRAMME refund flows (gateway / Stripe test refunds). Each test sets up a
// paid 1-on-1 course booking through the real UI (its OWN browser process), then drives
// the admin's real RefundDialog and asserts the outcome from the DB. The programme-only
// behaviour proven here: a refund-cancel cascades to FOLLOW-UP sessions booked from the
// remaining hours WITHOUT a paymentId — both the paid session and the follow-up cancel.
//   • full refund — payment REFUNDED, real Stripe refund, the session is KEPT
//   • refund + cancel immediately — paid + follow-up sessions both CANCELLED
//   • refund THEN cancel afterwards — both cancelled via the AdminRefunds cancel path
//
// Refunds were moved here out of the programme approve-reject flows. Needs the Stripe
// test keys + tutor credentials; without them the paid setup can't run, so it skips.

test.use({ actionTimeout: 45_000, navigationTimeout: 60_000 });

function authReady() {
  return fs.existsSync(ADMIN_STATE) && fs.existsSync(LEARNER_STATE) && fs.existsSync(TUTOR_STATE);
}
function skipUnready() {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid refund flow can't run.");
}

test("programme: full gateway refund — payment REFUNDED, real Stripe refund, session kept", async () => {
  skipUnready();
  test.slow();
  const b = await setupPaidProgramme();
  try {
    await refundViaUI(b.admin, { rowFilter: b.rowFilter, amount: b.amount, cancelSessions: false });
    const r = await getRefundForPayment(b.paymentId);
    expect(r.refundStatus, "gateway refund completed").toBe("COMPLETED");
    expect(r.refundAmount, "full amount refunded").toBeCloseTo(b.amount, 2);
    expect(r.refundGatewayId, "real Stripe refund id recorded").toBeTruthy();
    expect(r.paymentStatus, "payment refunded").toBe("REFUNDED");
    const outcome = await getProgrammeFlowOutcome(b.programmeId!);
    expect(outcome.cancelledSessions, "sessions NOT cancelled").toBe(0);
    expect(outcome.tutorReviewSessions, "the session is kept").toBe(1);
  } finally {
    await b.finish();
  }
});

test("programme: refund + cancel immediately — paid AND follow-up sessions both CANCELLED", async () => {
  skipUnready();
  test.slow();
  const b = await setupPaidProgramme({ withFollowUp: true });
  try {
    // Two non-terminal sessions before the refund: the paid one + the remaining-hours follow-up.
    const before = await getProgrammeFlowOutcome(b.programmeId!);
    expect(before.tutorReviewSessions, "paid + follow-up session").toBe(2);

    await refundViaUI(b.admin, { rowFilter: b.rowFilter, amount: b.amount, cancelSessions: true });
    const r = await getRefundForPayment(b.paymentId);
    expect(r.refundStatus, "gateway refund completed").toBe("COMPLETED");
    expect(r.sessionsCancelled, "sessions cancelled with the refund").toBe(true);
    await expect
      .poll(async () => (await getProgrammeFlowOutcome(b.programmeId!)).cancelledSessions, { timeout: 10_000 })
      .toBe(2); // the refund cascades to the no-paymentId follow-up session too
  } finally {
    await b.finish();
  }
});

test("programme: refund then cancel afterwards — both sessions cancelled via the cancel-sessions path", async () => {
  skipUnready();
  test.slow();
  const b = await setupPaidProgramme({ withFollowUp: true });
  try {
    await refundViaUI(b.admin, { rowFilter: b.rowFilter, amount: b.amount, cancelSessions: false });
    let r = await getRefundForPayment(b.paymentId);
    expect(r.paymentStatus, "payment refunded").toBe("REFUNDED");
    expect(r.sessionsCancelled, "not cancelled yet").toBe(false);
    expect((await getProgrammeFlowOutcome(b.programmeId!)).cancelledSessions, "sessions still active").toBe(0);

    await cancelRefundSessionsViaUI(b.admin);
    r = await getRefundForPayment(b.paymentId);
    expect(r.sessionsCancelled, "sessions cancelled after the refund").toBe(true);
    await expect
      .poll(async () => (await getProgrammeFlowOutcome(b.programmeId!)).cancelledSessions, { timeout: 10_000 })
      .toBe(2);
  } finally {
    await b.finish();
  }
});
