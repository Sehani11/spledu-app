import { test } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE } from "./helpers/paths";
import { stripeTestReady } from "./helpers/stripe-webhook";
import { runConsultationCycle } from "./helpers/slot-hold";

// PAYMENT_PENDING slot-hold — CONSULTATION cycles (1-on-1 + group). Split from the
// programme cycles into its own file so a --headed run only drives TWO cycles per
// browser (four in one shared headed Chrome let the render process stall). Each cycle:
// learner books a slot (visible) → held; a rival is blocked (hidden from the calendar
// feed AND 409 at checkout); the payment fails (1-on-1: checkout expiry, group: declined
// card) → released, REJECTED, no refund (shown on /payments); learner re-books + pays.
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
  return fs.existsSync(ADMIN_STATE) && fs.existsSync(LEARNER_STATE);
}

// Each cycle launches its OWN browser process (see slot-hold.ts), so they don't share a
// degrading headed Chrome — no fixture `browser` needed here.
test("consultation 1-on-1: held slot blocks a rival; an EXPIRED checkout frees it (no refund) and the learner re-books", async () => {
  test.skip(!authReady(), "Provide E2E_* credentials (see auth.setup.ts) to run the visible slot flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid PAYMENT_PENDING flow can't run.");
  test.slow();
  await runConsultationCycle({ group: false, failVia: "expire", label: "E2E Slot Hold 1-on-1" });
});

test("consultation group: held slot blocks a rival; a DECLINED card frees it (no refund) and the learner re-books", async () => {
  test.skip(!authReady(), "Provide E2E_* credentials (see auth.setup.ts) to run the visible slot flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid PAYMENT_PENDING flow can't run.");
  test.slow();
  await runConsultationCycle({ group: true, failVia: "decline", label: "E2E Slot Hold Group" });
});
