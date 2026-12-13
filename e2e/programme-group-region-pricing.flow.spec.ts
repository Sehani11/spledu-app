import { test, expect, type Browser, type Page } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE, TUTOR_STATE } from "./helpers/paths";
import { getPaymentAmount, getProgrammeFlowOutcome } from "./helpers/db-cleanup";
import { recordFlowArtifact } from "./helpers/flow-artifacts";
import { createAdminCategory, selectCourseCategory } from "./helpers/admin-ui";
import {
  stripeTestReady,
  createTestCharge,
  deliverCheckoutCompleted,
} from "./helpers/stripe-webhook";
import {
  addTutorAvailability,
  assignTutor,
  assertCheckoutIsStripe,
  assertLearnerSeesCurrency,
  assertPaymentSuccessPage,
  bookGroupSlot,
  devCountry,
  expectedCurrency,
  pickFreeTutorWindow,
  selectGroupCourse,
  setLkrPrice,
  type FreeWindow,
  DURATION_HOURS,
  EXPECTED_GBP_GROUP,
  EXPECTED_LKR_GROUP,
  GBP_HOURLY_RATE,
  LKR_GROUP_RATE,
} from "./helpers/region-pricing";

// Region-based programme pricing — GROUP (Flows 3 & 4). The group-delivery twin of
// programme-region-pricing.flow.spec.ts: FULL UI across THREE actors against the REAL
// app + dev DB + Stripe test mode, asserting the price the server resolved for the
// learner's geo. One of the visible `*.flow.spec.ts` flows (run by `slot-flow`).
//
//   1. ADMIN creates a Group-Live course (GBP rate). Scenario A also adds a group LKR rate.
//   2. TUTOR adds a one-off availability window.
//   3. ADMIN assigns the tutor to the course.
//   4. LEARNER sees the region price on the public course page, then books a 1h GROUP
//      session, adds a participant and pays. In gateway mode the group checkout sends
//      only a pricing *context* (PROGRAMME_GROUP); the server resolves amount + currency
//      from NEXT_PUBLIC_DEV_COUNTRY and prices the group at rate × group-live-hours. The
//      hosted Stripe page is bridged by a real test charge + a signed webhook, whose
//      amount-tamper guard rejects any mismatch — so a successful fulfillment proves
//      booking, checkout and the stored payment ALL agree on the resolved region amount.
//
// The geo is NOT touched by the test — set NEXT_PUBLIC_DEV_COUNTRY=LK or UK before the
// run and each test asserts the currency that geo should yield:
//   • Scenario A (LKR + GBP): LK → LKR, UK (or any non-LK) → GBP.
//   • Scenario B (GBP only):  always GBP — LK falls back to GBP since no LKR rate exists.
//
// Data is left IN PLACE for inspection; remove it with `pnpm test:e2e:flow:cleanup`.
// Auto-skips cleanly when the Stripe test keys (or the E2E_* credentials) are absent.
//
// Run visibly with:  pnpm test:e2e:flow:programme-group-region-pricing

function authReady() {
  return (
    fs.existsSync(ADMIN_STATE) &&
    fs.existsSync(LEARNER_STATE) &&
    fs.existsSync(TUTOR_STATE)
  );
}

/** Admin: create a Group-Live course with the GBP hourly rate; returns its id + slug. */
async function createGroupCourse(
  admin: Page,
  courseTitle: string,
  categoryTitle: string
): Promise<{ id: string; slug: string }> {
  await admin.goto("/admin/programmes");
  await admin.getByRole("button", { name: /^add course$/i }).click();
  const courseDialog = admin.getByRole("dialog");
  await expect(courseDialog.getByText("Create Course")).toBeVisible();

  await courseDialog.locator("#title").fill(courseTitle);
  await courseDialog
    .locator("#description")
    .fill("End-to-end automated GROUP course for the region-based pricing flow.");
  await selectCourseCategory(admin, categoryTitle);
  await courseDialog.locator("label").filter({ hasText: /^Group Live$/ }).click();
  await courseDialog.locator("#groupLiveHourlyRate").fill(String(GBP_HOURLY_RATE));
  await courseDialog.locator('input[name="groupLiveSessionDuration"]').fill(String(DURATION_HOURS));
  await courseDialog.locator("#maxGroupParticipants").fill("5");

  const courseRespP = admin.waitForResponse(
    (r) => r.url().includes("/api/v1/programmes") && r.request().method() === "POST",
    { timeout: 15_000 }
  );
  await courseDialog.getByRole("button", { name: /^create programme$/i }).click();
  const courseResp = await courseRespP;
  expect(courseResp.ok(), `course create should succeed: ${await courseResp.text()}`).toBeTruthy();
  const data = (await courseResp.json())?.data;
  expect(data?.id, "programme id captured").toBeTruthy();
  expect(data?.slug, "programme slug captured").toBeTruthy();
  await expect(courseDialog).toBeHidden({ timeout: 10_000 });
  return { id: data.id, slug: data.slug };
}

/**
 * Learner: book a 1h GROUP session, add a participant, and bridge the Stripe hop;
 * returns the pending paymentId (carrying its region-resolved amount + currency).
 */
async function bookGroupAndCapturePayment(
  learner: Page,
  courseTitle: string,
  participantEmail: string,
  win: FreeWindow
): Promise<string> {
  await learner.goto("/sessions/request");

  // Step 1 — Course Session + Group format + course (tutor auto-locks to the assigned one).
  await selectGroupCourse(learner, courseTitle);
  await learner.getByRole("button", { name: /continue to slot selection/i }).click();

  // Step 2 — Pick a 1h slot from the tutor's availability calendar.
  await bookGroupSlot(learner, win, 1);
  await learner.getByRole("button", { name: /continue to payment/i }).click();

  // Step 3 — Group gateway payment: add a participant, then proceed. The group step
  // does NOT auto-fire; it waits for the participant + button click. Arm the Stripe
  // bridge first: block the outbound redirect and capture the checkout body inside
  // the route handler (the redirect tears the response down right after).
  await learner.getByPlaceholder("participant@email.com").first().fill(participantEmail);

  await learner.route(/checkout\.stripe\.com/, (route) => route.abort());
  let checkoutBody: { data?: { paymentId?: string; checkoutUrl?: string } } | undefined;
  let checkoutStatus = 0;
  await learner.route(/\/api\/v1\/payments\/checkout/, async (route) => {
    const resp = await route.fetch();
    checkoutStatus = resp.status();
    try {
      checkoutBody = await resp.json();
    } catch {
      checkoutBody = {};
    }
    await route.fulfill({ response: resp });
  });

  await learner.getByRole("button", { name: /proceed to secure payment/i }).click();
  await expect.poll(() => checkoutBody, { timeout: 30_000 }).toBeTruthy();
  expect(
    checkoutStatus,
    `checkout should succeed (status ${checkoutStatus}): ${JSON.stringify(checkoutBody)}`
  ).toBeLessThan(400);
  const paymentId = checkoutBody?.data?.paymentId as string;
  expect(paymentId, "pending payment id captured").toBeTruthy();
  // #1: a paid checkout must return a real Stripe-hosted Checkout URL.
  assertCheckoutIsStripe(checkoutBody?.data?.checkoutUrl, checkoutBody);
  return paymentId;
}

/**
 * Back the pending payment with a real test charge, deliver the signed webhook, and
 * confirm fulfillment created the GROUP enrollment — proving the resolved
 * amount/currency flowed cleanly through checkout → charge → webhook.
 */
async function completePaymentAndFulfill(
  learner: Page,
  programmeId: string,
  paymentId: string,
  expected: { amount: number; currency: string }
) {
  const amt = await getPaymentAmount(paymentId);
  expect(amt, "payment row exists").not.toBeNull();
  expect(amt!.currency, `payment currency should be ${expected.currency}`).toBe(expected.currency);
  expect(amt!.amount, `payment amount should be ${expected.amount} ${expected.currency}`).toBe(
    expected.amount
  );

  const minor = Math.round(amt!.amount * 100);
  const intentId = await createTestCharge(minor, amt!.currency);
  const webhook = await deliverCheckoutCompleted(learner.context().request, {
    paymentId,
    paymentIntentId: intentId,
    amountMinor: minor,
    currency: amt!.currency,
  });
  expect(webhook.ok(), `webhook should be accepted: ${await webhook.text()}`).toBeTruthy();

  await expect
    .poll(async () => (await getProgrammeFlowOutcome(programmeId)).tutorReviewSessions, {
      timeout: 15_000,
    })
    .toBe(1);

  // #2: the real return-from-Stripe leg — the success page renders the completed state.
  await assertPaymentSuccessPage(learner, paymentId);
}

/** Three isolated browser contexts (distinct IPs for separate rate-limit budgets). */
async function openActors(browser: Browser, ipPrefix: string) {
  const adminCtx = await browser.newContext({
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { "x-forwarded-for": `${ipPrefix}.1` },
  });
  const tutorCtx = await browser.newContext({
    storageState: TUTOR_STATE,
    extraHTTPHeaders: { "x-forwarded-for": `${ipPrefix}.2` },
  });
  // No country override — the server resolves currency from NEXT_PUBLIC_DEV_COUNTRY.
  const learnerCtx = await browser.newContext({
    storageState: LEARNER_STATE,
    extraHTTPHeaders: { "x-forwarded-for": `${ipPrefix}.3` },
  });
  return { adminCtx, tutorCtx, learnerCtx };
}

// ── Flow 3 — Scenario A: group programme has BOTH LKR and GBP pricing ──────────
test("region pricing · group · LKR + GBP course resolves the learner's geo currency", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid course booking can't run.");

  const { adminCtx, tutorCtx, learnerCtx } = await openActors(browser, "10.33.0");
  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const courseTitle = `E2E Region Group LKR+GBP ${Date.now()}`;
  const participantEmail = "e2e-region-group@example.com";

  let programmeId: string | undefined;
  let categoryId: string | undefined;
  let availabilityId: string | undefined;

  try {
    // 1. Admin creates the group course (GBP) + a group LKR rate → BOTH currencies.
    const category = await createAdminCategory(admin);
    categoryId = category.id;
    const course = await createGroupCourse(admin, courseTitle, category.title);
    programmeId = course.id;
    await setLkrPrice(adminCtx.request, programmeId, "group-live", LKR_GROUP_RATE);

    // 2. Tutor availability + 3. assignment.
    const win = await pickFreeTutorWindow(tutorCtx.request);
    availabilityId = await addTutorAvailability(tutor, win);
    await assignTutor(admin, tutorEmail, courseTitle);

    // The course HAS a group LKR rate, so LK → LKR, every other geo → GBP.
    const currency = expectedCurrency(true);
    const amount = currency === "LKR" ? EXPECTED_LKR_GROUP : EXPECTED_GBP_GROUP;

    // 4. Learner sees the region price, books the group session, pays.
    await assertLearnerSeesCurrency(learner, course.slug, currency);
    const paymentId = await bookGroupAndCapturePayment(learner, courseTitle, participantEmail, win);
    await completePaymentAndFulfill(learner, programmeId, paymentId, { amount, currency });

    console.log(
      `\n[kept] region group (LKR+GBP) — geo ${devCountry() || "(unset)"} → ` +
        `${currency} ${amount}. Course "${courseTitle}".\n` +
        `       Remove it with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    recordFlowArtifact({ programmeId, categoryId, availabilityId, title: courseTitle });
    await adminCtx.close();
    await tutorCtx.close();
    await learnerCtx.close();
  }
});

// ── Flow 4 — Scenario B: group programme has ONLY GBP pricing (LK falls back) ──
test("region pricing · group · GBP-only course always resolves GBP (LK falls back)", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid course booking can't run.");

  const { adminCtx, tutorCtx, learnerCtx } = await openActors(browser, "10.34.0");
  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const courseTitle = `E2E Region Group GBP-only ${Date.now()}`;
  const participantEmail = "e2e-region-group@example.com";

  let programmeId: string | undefined;
  let categoryId: string | undefined;
  let availabilityId: string | undefined;

  try {
    // 1. Admin creates a GBP-only group course — NO LKR rate configured.
    const category = await createAdminCategory(admin);
    categoryId = category.id;
    const course = await createGroupCourse(admin, courseTitle, category.title);
    programmeId = course.id;

    // 2. Tutor availability + 3. assignment.
    const win = await pickFreeTutorWindow(tutorCtx.request);
    availabilityId = await addTutorAvailability(tutor, win);
    await assignTutor(admin, tutorEmail, courseTitle);

    // No LKR rate exists → GBP for every geo, including LK (the fallback).
    const currency = expectedCurrency(false);
    expect(currency, "GBP-only course is always GBP").toBe("GBP");
    const amount = EXPECTED_GBP_GROUP;

    // 4. Learner sees the GBP price, books the group session, pays.
    await assertLearnerSeesCurrency(learner, course.slug, "GBP");
    const paymentId = await bookGroupAndCapturePayment(learner, courseTitle, participantEmail, win);
    await completePaymentAndFulfill(learner, programmeId, paymentId, { amount, currency });

    console.log(
      `\n[kept] region group (GBP only) — geo ${devCountry() || "(unset)"} → ` +
        `GBP ${amount} (fallback). Course "${courseTitle}".\n` +
        `       Remove it with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    recordFlowArtifact({ programmeId, categoryId, availabilityId, title: courseTitle });
    await adminCtx.close();
    await tutorCtx.close();
    await learnerCtx.close();
  }
});
