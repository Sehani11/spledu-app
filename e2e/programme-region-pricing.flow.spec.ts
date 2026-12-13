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
  bookFirstFreeSlot,
  devCountry,
  expectedCurrency,
  pickFreeTutorWindow,
  setLkrPrice,
  DURATION_HOURS,
  EXPECTED_GBP_1ON1,
  EXPECTED_LKR_1ON1,
  GBP_HOURLY_RATE,
  LKR_LIVE_RATE,
} from "./helpers/region-pricing";

// Region-based programme pricing — 1-on-1 (Flows 1 & 2). FULL UI across THREE actors
// against the REAL running app + dev DB + Stripe test mode, then asserts the price the
// server resolved for the learner's geo. One of the visible `*.flow.spec.ts` flows
// (run by the `slot-flow` project).
//
//   1. ADMIN creates a Live course (GBP hourly rate). Scenario A also adds an LKR rate.
//   2. TUTOR adds a one-off availability window.
//   3. ADMIN assigns the tutor to the course.
//   4. LEARNER sees the region price on the public course page, then books & pays. In
//      gateway mode the checkout sends only a pricing *context*; the server resolves
//      amount + currency from NEXT_PUBLIC_DEV_COUNTRY. Stripe Checkout is a hosted page
//      with no app UI, so that hop is bridged by a real test-mode charge + a signed
//      `checkout.session.completed` webhook — and because the webhook's amount-tamper
//      guard rejects any mismatch, a successful fulfillment proves booking, checkout
//      and the stored payment ALL agree on the resolved region amount.
//
// The geo is NOT touched by the test — set NEXT_PUBLIC_DEV_COUNTRY=LK or UK before the
// run and each test asserts the currency that geo should yield:
//   • Scenario A (LKR + GBP): LK → LKR, UK (or any non-LK) → GBP.
//   • Scenario B (GBP only):  always GBP — LK falls back to GBP since no LKR rate exists.
//
// Data is left IN PLACE for inspection; remove it with `pnpm test:e2e:flow:cleanup`.
// Auto-skips cleanly when the Stripe test keys (or the E2E_* credentials) are absent.
//
// Run visibly with:  pnpm test:e2e:flow:programme-region-pricing

function authReady() {
  return (
    fs.existsSync(ADMIN_STATE) &&
    fs.existsSync(LEARNER_STATE) &&
    fs.existsSync(TUTOR_STATE)
  );
}

/** Admin: create a Live (1-on-1) course with the GBP hourly rate; returns its id + slug. */
async function createLiveCourse(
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
    .fill("End-to-end automated course for the region-based pricing flow.");
  await selectCourseCategory(admin, categoryTitle);
  await courseDialog.locator("label").filter({ hasText: /^Live$/ }).click();
  await courseDialog.locator("#liveHourlyRate").fill(String(GBP_HOURLY_RATE));
  await courseDialog.locator('input[name="liveSessionDuration"]').fill(String(DURATION_HOURS));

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
 * Learner: book a 1h 1-on-1 and bridge the Stripe hop; returns the pending paymentId
 * the server created (carrying its region-resolved amount + currency).
 */
async function bookAndCapturePayment(
  learner: Page,
  courseTitle: string,
  tutorEmail: string,
  win: { date: string }
): Promise<string> {
  await learner.goto("/sessions/book");

  // Step 1 — Programme.
  await learner.getByRole("combobox").filter({ hasText: /choose a programme/i }).click();
  await learner.getByPlaceholder("Search courses...").fill(courseTitle);
  await learner.getByRole("option").filter({ hasText: courseTitle }).first().click();
  await learner.getByRole("button", { name: /continue to tutor selection/i }).click();

  // Step 2 — Tutor (not locked on the first booking; pick by email).
  await learner.locator("label").filter({ hasText: tutorEmail }).click();
  await learner.getByRole("button", { name: /continue to schedule/i }).click();

  // Step 3 — Schedule 1h.
  await bookFirstFreeSlot(learner, win.date, 1);

  // Arm the Stripe bridge BEFORE leaving the schedule step: PaymentStep auto-fires
  // the checkout call on mount and immediately redirects to Stripe. Block the
  // outbound nav and capture the checkout body INSIDE the route handler.
  await learner.route(/checkout\.stripe\.com/, (route) => route.abort());

  let checkoutBody: { data?: { paymentId?: string; checkoutUrl?: string } } | undefined;
  let checkoutStatus = 0;
  // `next dev` runs React strict mode, so the checkout effect fires twice. Only the
  // FIRST hits the server; the duplicate is REPLAYED from the first response.
  let captured = false;
  let firstResponse: { status: number; body: string } | null = null;
  await learner.route(/\/api\/v1\/payments\/checkout/, async (route) => {
    if (captured) {
      for (let i = 0; i < 100 && !firstResponse; i++)
        await new Promise((r) => setTimeout(r, 50));
      if (firstResponse) {
        await route
          .fulfill({
            status: firstResponse.status,
            contentType: "application/json",
            body: firstResponse.body,
          })
          .catch(() => {});
      } else {
        await route.abort().catch(() => {});
      }
      return;
    }
    captured = true;
    try {
      const resp = await route.fetch();
      const body = await resp.text();
      firstResponse = { status: resp.status(), body };
      checkoutStatus = resp.status();
      try {
        checkoutBody = JSON.parse(body);
      } catch {
        checkoutBody = {};
      }
      await route.fulfill({ status: resp.status(), contentType: "application/json", body });
    } catch {
      // navigation cancelled the route after the body was captured — fine.
    }
  });

  await learner.getByRole("button", { name: /continue to payment/i }).click();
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
 * confirm fulfillment created the enrollment — proving the resolved amount/currency
 * flowed cleanly through checkout → charge → webhook (the tamper guard would reject
 * a mismatch).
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

  // Fulfillment created the enrollment + a TUTOR_REVIEW session — the booking went
  // through at the resolved price.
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

// ── Flow 1 — Scenario A: programme has BOTH LKR and GBP pricing ────────────────
test("region pricing · 1-on-1 · LKR + GBP course resolves the learner's geo currency", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid course booking can't run.");

  const { adminCtx, tutorCtx, learnerCtx } = await openActors(browser, "10.31.0");
  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const courseTitle = `E2E Region 1-1 LKR+GBP ${Date.now()}`;

  let programmeId: string | undefined;
  let categoryId: string | undefined;
  let availabilityId: string | undefined;

  try {
    // 1. Admin creates the course (GBP) + an LKR rate → the course has BOTH currencies.
    const category = await createAdminCategory(admin);
    categoryId = category.id;
    const course = await createLiveCourse(admin, courseTitle, category.title);
    programmeId = course.id;
    await setLkrPrice(adminCtx.request, programmeId, "live", LKR_LIVE_RATE);

    // 2. Tutor availability + 3. assignment.
    const win = await pickFreeTutorWindow(tutorCtx.request);
    availabilityId = await addTutorAvailability(tutor, win);
    await assignTutor(admin, tutorEmail, courseTitle);

    // The course HAS an LKR rate, so LK → LKR, every other geo → GBP.
    const currency = expectedCurrency(true);
    const amount = currency === "LKR" ? EXPECTED_LKR_1ON1 : EXPECTED_GBP_1ON1;

    // 4. Learner sees the region price, books, pays — server-resolved amount/currency.
    await assertLearnerSeesCurrency(learner, course.slug, currency);
    const paymentId = await bookAndCapturePayment(learner, courseTitle, tutorEmail, win);
    await completePaymentAndFulfill(learner, programmeId, paymentId, { amount, currency });

    console.log(
      `\n[kept] region 1-on-1 (LKR+GBP) — geo ${devCountry() || "(unset)"} → ` +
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

// ── Flow 2 — Scenario B: programme has ONLY GBP pricing (LK falls back to GBP) ──
test("region pricing · 1-on-1 · GBP-only course always resolves GBP (LK falls back)", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid course booking can't run.");

  const { adminCtx, tutorCtx, learnerCtx } = await openActors(browser, "10.32.0");
  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const courseTitle = `E2E Region 1-1 GBP-only ${Date.now()}`;

  let programmeId: string | undefined;
  let categoryId: string | undefined;
  let availabilityId: string | undefined;

  try {
    // 1. Admin creates a GBP-only course — NO LKR rate configured.
    const category = await createAdminCategory(admin);
    categoryId = category.id;
    const course = await createLiveCourse(admin, courseTitle, category.title);
    programmeId = course.id;

    // 2. Tutor availability + 3. assignment.
    const win = await pickFreeTutorWindow(tutorCtx.request);
    availabilityId = await addTutorAvailability(tutor, win);
    await assignTutor(admin, tutorEmail, courseTitle);

    // No LKR rate exists → GBP for every geo, including LK (the fallback).
    const currency = expectedCurrency(false);
    expect(currency, "GBP-only course is always GBP").toBe("GBP");
    const amount = EXPECTED_GBP_1ON1;

    // 4. Learner sees the GBP price, books, pays.
    await assertLearnerSeesCurrency(learner, course.slug, "GBP");
    const paymentId = await bookAndCapturePayment(learner, courseTitle, tutorEmail, win);
    await completePaymentAndFulfill(learner, programmeId, paymentId, { amount, currency });

    console.log(
      `\n[kept] region 1-on-1 (GBP only) — geo ${devCountry() || "(unset)"} → ` +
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
