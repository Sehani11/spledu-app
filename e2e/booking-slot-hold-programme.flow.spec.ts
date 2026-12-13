import { test } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE, TUTOR_STATE } from "./helpers/paths";
import { stripeTestReady } from "./helpers/stripe-webhook";
import { runProgrammeCycle } from "./helpers/slot-hold";

// PAYMENT_PENDING slot-hold — PROGRAMME cycles (1-on-1 + group). Split from the
// consultation cycles so a --headed run only drives TWO cycles per browser. Programmes
// book on a tutor's availability, so each cycle sets up a course + tutor first. Each
// proves: (A) the held tutor slot is reported booked while the payment is pending, and
// (B) a remaining-hours booking on the REAL endpoint (1-on-1 → /bookings, group →
// /sessions) is rejected until payment succeeds, then allowed — plus the shared failure
// guarantee (1-on-1: checkout expiry, group: declined card → released, REJECTED, no refund).
//
// These cycles are multi-step and heavy; at the project's slowMo of 400ms the shared
// --headed Chrome render process freezes mid-cycle (a full-timeout hang, no call log).
// Run them fast by default so the browser never gets overwhelmed — still watchable, and
// E2E_SLOWMO overrides it (e.g. E2E_SLOWMO=300 for a slower watch). Bound actions too.
test.use({
  actionTimeout: 45_000,
  navigationTimeout: 60_000,
});

function authReady() {
  return (
    fs.existsSync(ADMIN_STATE) && fs.existsSync(LEARNER_STATE) && fs.existsSync(TUTOR_STATE)
  );
}

// Each cycle launches its OWN browser process (see slot-hold.ts), so they don't share a
// degrading headed Chrome — no fixture `browser` needed here.
test("programme 1-on-1: held tutor slot blocks others + no remaining-hours until paid; an EXPIRED checkout frees it and the learner re-books", async () => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid PAYMENT_PENDING flow can't run.");
  test.slow();
  await runProgrammeCycle({ group: false, failVia: "expire", label: "E2E Slot Hold Course" });
});

test("programme group: held tutor slot blocks others + no remaining-hours until paid; a DECLINED card frees it and the learner re-books", async () => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid PAYMENT_PENDING flow can't run.");
  test.slow();
  await runProgrammeCycle({ group: true, failVia: "decline", label: "E2E Slot Hold Group Course" });
});
