import { test, expect } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE } from "./helpers/paths";
import { stripeTestReady } from "./helpers/stripe-webhook";
import { getRefundForPayment, getConsultationSession } from "./helpers/db-cleanup";
import {
  setupPaidConsultation,
  refundViaUI,
  cancelRefundSessionsViaUI,
} from "./helpers/refunds";

// Dedicated CONSULTATION refund flows (gateway / Stripe test refunds). Each test sets up
// a paid 1-on-1 consultation through the real UI (its OWN browser process), then drives
// the admin's real RefundDialog and asserts the persisted outcome straight from the DB:
//   • full refund — payment REFUNDED, real Stripe refund recorded, the session is KEPT
//   • partial refund — only part of the amount is refunded
//   • refund + cancel sessions immediately (the dialog's "cancel sessions" tick)
//   • refund THEN cancel the sessions afterwards (the AdminRefunds "Cancel Sessions" path)
//
// Refunds were moved here out of the consultation approve-reject flows. Needs the Stripe
// test keys; without them the paid setup can't run, so it skips.

test.use({ actionTimeout: 45_000, navigationTimeout: 60_000 });

function authReady() {
  return fs.existsSync(ADMIN_STATE) && fs.existsSync(LEARNER_STATE);
}
function skipUnready() {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid refund flow can't run.");
}

test("consultation: full gateway refund — payment REFUNDED, real Stripe refund, session kept", async () => {
  skipUnready();
  test.slow();
  const b = await setupPaidConsultation();
  try {
    await refundViaUI(b.admin, { rowFilter: b.rowFilter, amount: b.amount, cancelSessions: false });
    const r = await getRefundForPayment(b.paymentId);
    expect(r.refundStatus, "gateway refund completed").toBe("COMPLETED");
    expect(r.refundAmount, "full amount refunded").toBeCloseTo(b.amount, 2);
    expect(r.refundGatewayId, "real Stripe refund id recorded").toBeTruthy();
    expect(r.paymentStatus, "payment refunded").toBe("REFUNDED");
    expect(r.sessionsCancelled, "sessions NOT cancelled").toBe(false);
    expect((await getConsultationSession(b.slotId!))?.status, "the session is kept").toBe("PENDING");
  } finally {
    await b.finish();
  }
});

test("consultation: partial gateway refund — refunds only part of the amount", async () => {
  skipUnready();
  test.slow();
  const b = await setupPaidConsultation();
  try {
    const partial = Math.round((b.amount / 2) * 100) / 100;
    await refundViaUI(b.admin, { rowFilter: b.rowFilter, amount: partial, cancelSessions: false });
    const r = await getRefundForPayment(b.paymentId);
    expect(r.refundStatus, "gateway refund completed").toBe("COMPLETED");
    expect(r.refundAmount, "only the partial amount is refunded").toBeCloseTo(partial, 2);
    expect(r.refundGatewayId, "real Stripe refund id recorded").toBeTruthy();
    expect(r.paymentStatus, "payment refunded").toBe("REFUNDED");
  } finally {
    await b.finish();
  }
});

test("consultation: refund + cancel sessions immediately — session CANCELLED with the refund", async () => {
  skipUnready();
  test.slow();
  const b = await setupPaidConsultation();
  try {
    await refundViaUI(b.admin, { rowFilter: b.rowFilter, amount: b.amount, cancelSessions: true });
    const r = await getRefundForPayment(b.paymentId);
    expect(r.refundStatus, "gateway refund completed").toBe("COMPLETED");
    expect(r.paymentStatus, "payment refunded").toBe("REFUNDED");
    expect(r.sessionsCancelled, "sessions cancelled with the refund").toBe(true);
    await expect
      .poll(async () => (await getConsultationSession(b.slotId!))?.status, { timeout: 10_000 })
      .toBe("CANCELLED");
  } finally {
    await b.finish();
  }
});

test("consultation: refund then cancel sessions afterwards — session stays until cancelled separately", async () => {
  skipUnready();
  test.slow();
  const b = await setupPaidConsultation();
  try {
    await refundViaUI(b.admin, { rowFilter: b.rowFilter, amount: b.amount, cancelSessions: false });
    let r = await getRefundForPayment(b.paymentId);
    expect(r.paymentStatus, "payment refunded").toBe("REFUNDED");
    expect(r.sessionsCancelled, "not cancelled yet").toBe(false);
    expect((await getConsultationSession(b.slotId!))?.status, "session still active").toBe("PENDING");

    await cancelRefundSessionsViaUI(b.admin);
    r = await getRefundForPayment(b.paymentId);
    expect(r.sessionsCancelled, "sessions cancelled after the refund").toBe(true);
    await expect
      .poll(async () => (await getConsultationSession(b.slotId!))?.status, { timeout: 10_000 })
      .toBe("CANCELLED");
  } finally {
    await b.finish();
  }
});
