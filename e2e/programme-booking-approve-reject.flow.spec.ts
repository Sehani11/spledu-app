import { test, expect, type APIRequestContext, type Page } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE, TUTOR_STATE } from "./helpers/paths";
import {
  getPaymentAmount,
  getProgrammeFlowOutcome,
  getLatestProgrammeSession,
  getSessionStatus,
} from "./helpers/db-cleanup";
import { recordFlowArtifact } from "./helpers/flow-artifacts";
import { createAdminCategory, selectCourseCategory } from "./helpers/admin-ui";
import { cancelApprovedSession } from "./helpers/booking-actions";
import {
  stripeTestReady,
  createTestCharge,
  deliverCheckoutCompleted,
} from "./helpers/stripe-webhook";
import { assertCheckoutIsStripe, assertPaymentSuccessPage } from "./helpers/checkout-assertions";

// Programme / course 1-on-1 journey — FULL UI across THREE actors, end to end,
// against the REAL running app + dev DB + Stripe test mode. One of the visible
// `*.flow.spec.ts` flows (run by the `slot-flow` project / `pnpm test:e2e:flow`).
//
//   1. TUTOR adds a one-off availability window (Specific Date) through the UI.
//   2. ADMIN creates a Live course (hourly rate + 2h session) through the form.
//   3. ADMIN assigns the tutor to that course.
//   4. LEARNER books a 1h 1-on-1 for the course and pays. Stripe Checkout is a
//      hosted page with no app UI to drive, so that single hop is bridged by a
//      real test-mode charge + a signature-valid `checkout.session.completed`
//      webhook — exactly what Stripe would POST. Fulfillment creates the
//      enrollment (full 2h, pricing PROGRAMME_FULL) and a TUTOR_REVIEW session.
//   5. TUTOR approves that session (adds a meeting link) → APPROVED.
//   6. LEARNER books a second 1h for the remaining enrolment time. They are
//      already enrolled, so it's payment-free (DirectConfirm → POST /bookings),
//      and the tutor is locked in → a second TUTOR_REVIEW session.
//   7. TUTOR rejects the second session (with a reason) → REJECTED.
//
// The flow leaves its data IN PLACE so you can inspect it in the browser. Teardown
// is a SEPARATE step: the run records the course + availability ids to
// e2e/.pending-cleanup.json; remove them afterwards with `pnpm test:e2e:flow:cleanup`.
//
// The whole flow depends on the paid first booking, so it auto-skips cleanly
// when the Stripe test keys (or the E2E_* credentials) are absent.
//
// Run it visibly with:  pnpm test:e2e:flow   (headed, slowed down, single worker)

// Skip cleanly if the auth setup didn't run (no E2E_* credentials provided).
// Checked at RUNTIME — the state files don't exist yet at collection time.
function authReady() {
  return (
    fs.existsSync(ADMIN_STATE) &&
    fs.existsSync(LEARNER_STATE) &&
    fs.existsSync(TUTOR_STATE)
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const toHHMM = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

interface FreeWindow {
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string; // HH:MM
}

/**
 * Pick a Specific-Date availability window the tutor doesn't already cover. The
 * dev DB may hold recurring + one-off availability, and the Add form rejects any
 * date/time it already covers, so we read the tutor's existing slots first and
 * scan upcoming dates (inside the booking flow's 28-day horizon) for the first
 * 4-hour block that collides with nothing. 4h leaves room for two separate 1h
 * bookings on the same day with the approved one blocked out.
 */
async function pickFreeTutorWindow(request: APIRequestContext): Promise<FreeWindow> {
  const res = await request.get("/api/v1/tutor/availability");
  const slots: Array<{
    type: string;
    specificDate: string | null;
    daysOfWeek: number[];
    startTime: string;
    endTime: string;
    isActive: boolean;
    repeatUntil: string | null;
    excludedDates: string[];
  }> = res.ok() ? (await res.json())?.data?.availabilities ?? [] : [];

  const WINDOW = 240; // minutes (4h)
  for (let dayOffset = 8; dayOffset <= 21; dayOffset++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const dow = d.getDay();

    // Occupied [start,end] minute ranges already on this date.
    const occupied: Array<[number, number]> = [];
    for (const s of slots) {
      if (!s.isActive) continue;
      const covers =
        s.type === "SPECIFIC_DATE"
          ? String(s.specificDate ?? "").slice(0, 10) === dateStr
          : s.daysOfWeek?.includes(dow) &&
            (!s.repeatUntil || dateStr <= String(s.repeatUntil).slice(0, 10)) &&
            !(s.excludedDates ?? []).some((e) => String(e).slice(0, 10) === dateStr);
      if (covers) occupied.push([toMin(s.startTime), toMin(s.endTime)]);
    }

    // Scan 08:00–18:00 for the first 4h block that overlaps nothing.
    for (let start = 8 * 60; start + WINDOW <= 18 * 60; start += 60) {
      const end = start + WINDOW;
      const clash = occupied.some(([os, oe]) => start < oe && os < end);
      if (!clash) return { date: dateStr, start: toHHMM(start), end: toHHMM(end) };
    }
  }
  throw new Error("Could not find a free 4h tutor window in the next ~3 weeks.");
}

/** Expand a date row in the learner ScheduleStep and book the first free `hours` slot. */
async function bookFirstFreeSlot(learner: Page, dateStr: string, hours: number) {
  const dateRow = learner.getByRole("button", { name: new RegExp(dateStr) }).first();
  await expect(dateRow).toBeVisible({ timeout: 15_000 });
  await dateRow.click();

  // Picker expands: pick the first start time (labelled 12h, e.g. "6:00 PM"),
  // then the duration, then add it.
  await expect(learner.getByText(/start time/i).first()).toBeVisible({ timeout: 10_000 });
  await learner.getByRole("button", { name: /(AM|PM)\s*$/ }).first().click();
  await learner.getByRole("button", { name: new RegExp(`^${hours}h$`) }).first().click();
  await learner.getByRole("button", { name: new RegExp(`^Add ${hours}h from`) }).click();

  await expect(learner.getByText(/selected sessions/i)).toBeVisible({ timeout: 10_000 });
}

/** Open the tutor's session-list review dialog for the row matching `courseTitle`. */
async function openTutorReview(tutor: Page, courseTitle: string) {
  await tutor.goto("/tutor/sessions");
  await tutor.getByRole("tab", { name: "Session List" }).click();

  // Filter to "Needs Review" so only TUTOR_REVIEW sessions show.
  await tutor.getByRole("combobox").first().click();
  await tutor.getByRole("option", { name: "Needs Review" }).click();

  const row = tutor.getByRole("row").filter({ hasText: courseTitle });
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button").last().click(); // the Eye action

  await expect(tutor.getByRole("dialog")).toBeVisible({ timeout: 10_000 });
}

test("tutor + admin + learner: course 1-on-1, pay, approve, then book remaining time and reject", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid course booking can't run.");

  // The API rate limiter is keyed by x-forwarded-for and shares one global
  // bucket across every route (60 req/min). A three-actor flow blows through a
  // single shared bucket, so give each actor a distinct IP for its own budget.
  const adminCtx = await browser.newContext({
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.10.0.1" },
  });
  const tutorCtx = await browser.newContext({
    storageState: TUTOR_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.10.0.2" },
  });
  // No country override — the server resolves currency from NEXT_PUBLIC_DEV_COUNTRY
  // (the dev geo), so E2E payments match a normal local booking (e.g. LKR for LK).
  const learnerCtx = await browser.newContext({
    storageState: LEARNER_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.10.0.3" },
  });

  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const courseTitle = `E2E Course ${Date.now()}`;

  let programmeId: string | undefined;
  let categoryId: string | undefined;
  let availabilityId: string | undefined;

  try {
    // ── 1. Tutor adds a one-off availability window (Specific Date) ───────────
    const win = await pickFreeTutorWindow(tutorCtx.request);

    await tutor.goto("/tutor/availability");
    await tutor.getByRole("button", { name: /add availability/i }).click();
    const availDialog = tutor.getByRole("dialog");
    await expect(availDialog.getByRole("heading", { name: "Add Availability" })).toBeVisible();

    await availDialog.getByRole("button", { name: /specific date/i }).click();
    await availDialog.locator('input[type="date"]').fill(win.date);
    await availDialog.locator('input[type="time"]').first().fill(win.start);
    await availDialog.locator('input[type="time"]').nth(1).fill(win.end);

    const availRespP = tutor.waitForResponse(
      (r) =>
        r.url().includes("/api/v1/tutor/availability") && r.request().method() === "POST",
      { timeout: 15_000 }
    );
    await availDialog.getByRole("button", { name: /^add availability$/i }).click();
    const availResp = await availRespP;
    expect(availResp.ok(), `availability create should succeed: ${await availResp.text()}`).toBeTruthy();
    availabilityId = (await availResp.json())?.data?.availability?.id;
    expect(availabilityId, "availability id captured").toBeTruthy();

    // ── 2. Admin creates a category, then a Live course under it ──────────────
    // The admin Courses tree only shows categorised courses, so seed a category
    // first and assign the course to it (otherwise it's invisible in the panel).
    const category = await createAdminCategory(admin);
    categoryId = category.id;

    await admin.goto("/admin/programmes");
    await admin.getByRole("button", { name: /^add course$/i }).click();
    const courseDialog = admin.getByRole("dialog");
    await expect(courseDialog.getByText("Create Course")).toBeVisible();

    await courseDialog.locator("#title").fill(courseTitle);
    await courseDialog
      .locator("#description")
      .fill("End-to-end automated course for the programme booking flow.");
    await selectCourseCategory(admin, category.title);
    // "Live" delivery (not "Group Live") — anchored so it doesn't match the latter.
    await courseDialog.locator("label").filter({ hasText: /^Live$/ }).click();
    await courseDialog.locator("#liveHourlyRate").fill("20");
    await courseDialog.locator('input[name="liveSessionDuration"]').fill("2"); // 2h session (unit defaults to hours)

    const courseRespP = admin.waitForResponse(
      (r) => r.url().includes("/api/v1/programmes") && r.request().method() === "POST",
      { timeout: 15_000 }
    );
    await courseDialog.getByRole("button", { name: /^create programme$/i }).click();
    const courseResp = await courseRespP;
    expect(courseResp.ok(), `course create should succeed: ${await courseResp.text()}`).toBeTruthy();
    programmeId = (await courseResp.json())?.data?.id;
    expect(programmeId, "programme id captured").toBeTruthy();
    await expect(courseDialog).toBeHidden({ timeout: 10_000 });

    // ── 3. Admin assigns the tutor to the course ─────────────────────────────
    await admin.goto("/admin/tutor-assignments");
    await admin.getByRole("button", { name: /assign tutor/i }).first().click();
    const assignDialog = admin.getByRole("dialog");
    await expect(assignDialog.getByText("Assign Tutors to Course")).toBeVisible();

    // Pick the tutor (combobox + search by email). The trigger is a
    // `role="combobox"` button — that's a form-control role, so its visible text
    // is NOT its accessible name; locate it by child text within the dialog.
    // The popover content (search + options) renders in a portal at page level.
    await assignDialog.getByRole("combobox").filter({ hasText: /select tutors/i }).click();
    const tutorSearch = admin.getByPlaceholder("Search tutors...");
    await expect(tutorSearch).toBeVisible({ timeout: 10_000 });
    await tutorSearch.fill(tutorEmail);
    await admin.getByRole("option").filter({ hasText: tutorEmail }).first().click();
    await admin.keyboard.press("Escape"); // close the tutor popover

    // Pick the course (combobox + search by title).
    await assignDialog.getByRole("combobox").filter({ hasText: /select a course/i }).click();
    const courseSearch = admin.getByPlaceholder("Search courses...");
    await expect(courseSearch).toBeVisible({ timeout: 10_000 });
    await courseSearch.fill(courseTitle);
    await admin.getByRole("option").filter({ hasText: courseTitle }).first().click();

    const assignRespP = admin.waitForResponse(
      (r) =>
        r.url().includes("/api/v1/admin/tutor-assignments") &&
        r.request().method() === "POST",
      { timeout: 15_000 }
    );
    await assignDialog.getByRole("button", { name: /^assign tutor$/i }).click();
    const assignResp = await assignRespP;
    expect(assignResp.ok(), `assignment should succeed: ${await assignResp.text()}`).toBeTruthy();

    // ── 4. Learner books a 1h 1-on-1 and pays (Stripe webhook bridge) ─────────
    await learner.goto("/sessions/book");

    // Step 1 — Programme. (Combobox trigger has no accessible name — its text is
    // a child node — so match by hasText, not by role name.)
    await learner.getByRole("combobox").filter({ hasText: /choose a programme/i }).click();
    await learner.getByPlaceholder("Search courses...").fill(courseTitle);
    await learner.getByRole("option").filter({ hasText: courseTitle }).first().click();
    await learner.getByRole("button", { name: /continue to tutor selection/i }).click();

    // Step 2 — Tutor (not locked on the first booking; pick by email).
    await learner.locator("label").filter({ hasText: tutorEmail }).click();
    await learner.getByRole("button", { name: /continue to schedule/i }).click();

    // Step 3 — Schedule 1h.
    await bookFirstFreeSlot(learner, win.date, 1);

    // Arm the Stripe bridge BEFORE leaving the schedule step: PaymentStep
    // auto-fires the checkout call on mount and immediately redirects to Stripe.
    // Block the outbound nav, and capture the checkout body INSIDE a route
    // handler — once the page navigates to Stripe the response resource is torn
    // down, so reading the body afterwards fails ("No resource with given id").
    await learner.route(/checkout\.stripe\.com/, (route) => route.abort());

    let checkoutBody: { data?: { paymentId?: string; checkoutUrl?: string } } | undefined;
    let checkoutStatus = 0;
    // `next dev` runs React strict mode, so PaymentStep's checkout effect fires
    // twice. Only the FIRST hits the server (one payment); the duplicate is
    // REPLAYED from the first response — not aborted/re-fetched — so the app
    // neither double-charges nor shows a "Failed to fetch" toast.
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
    expect(checkoutStatus, `checkout should succeed (status ${checkoutStatus})`).toBeLessThan(400);
    const paymentId = checkoutBody?.data?.paymentId as string;
    expect(paymentId, "pending payment id captured").toBeTruthy();
    // A paid checkout must return a real Stripe-hosted Checkout URL.
    assertCheckoutIsStripe(checkoutBody?.data?.checkoutUrl, checkoutBody);

    // Back the payment with a real test-mode charge and deliver the signed
    // `checkout.session.completed` webhook — fulfillment runs for real.
    const amt = await getPaymentAmount(paymentId);
    const minor = Math.round((amt?.amount ?? 0) * 100);
    const intentId = await createTestCharge(minor, amt?.currency ?? "gbp");
    const webhook = await deliverCheckoutCompleted(learnerCtx.request, {
      paymentId,
      paymentIntentId: intentId,
      amountMinor: minor,
      currency: amt?.currency ?? "gbp",
    });
    expect(webhook.ok(), `webhook should be accepted: ${await webhook.text()}`).toBeTruthy();

    // Fulfillment created the enrollment (full 2h paid) + a TUTOR_REVIEW session.
    await expect
      .poll(async () => (await getProgrammeFlowOutcome(programmeId!)).tutorReviewSessions, {
        timeout: 15_000,
      })
      .toBe(1);
    const afterPay = await getProgrammeFlowOutcome(programmeId!);
    expect(afterPay.enrollmentHoursBooked, "1h of the 2h enrolment booked").toBe(1);
    expect(afterPay.enrollmentHoursRemaining, "1h remaining").toBe(1);

    // The real return-from-Stripe leg: the success page renders the completed state.
    await assertPaymentSuccessPage(learner, paymentId);

    // ── 5. Tutor approves the first session ──────────────────────────────────
    await openTutorReview(tutor, courseTitle);
    await tutor.getByRole("button", { name: /accept session/i }).click();
    await tutor.locator("#videoLink").fill("https://meet.google.com/e2e-prog-flow");
    await tutor.getByRole("button", { name: /^approve session$/i }).click();
    await expect
      .poll(async () => (await getProgrammeFlowOutcome(programmeId!)).approvedSessions, {
        timeout: 15_000,
      })
      .toBe(1);

    // ── 6. Learner books the remaining 1h — payment-free, tutor locked ────────
    await learner.goto("/sessions/book");
    await learner.getByRole("combobox").filter({ hasText: /choose a programme/i }).click();
    await learner.getByPlaceholder("Search courses...").fill(courseTitle);
    await learner.getByRole("option").filter({ hasText: courseTitle }).first().click();
    await learner.getByRole("button", { name: /continue to tutor selection/i }).click();

    // Tutor auto-locks (enrolment.bookedTutorId) → TutorStep auto-advances to
    // the schedule step; no tutor pick needed. The approved hour is blocked, so
    // the first free slot is a different hour.
    await bookFirstFreeSlot(learner, win.date, 1);

    const bookingRespP = learner.waitForResponse(
      (r) => r.url().includes("/api/v1/bookings") && r.request().method() === "POST",
      { timeout: 20_000 }
    );
    await learner.getByRole("button", { name: /no payment needed/i }).click();
    await learner.getByRole("button", { name: /^confirm sessions$/i }).click();
    const bookingResp = await bookingRespP;
    expect(bookingResp.ok(), `second booking should succeed: ${await bookingResp.text()}`).toBeTruthy();

    await expect
      .poll(async () => (await getProgrammeFlowOutcome(programmeId!)).tutorReviewSessions, {
        timeout: 15_000,
      })
      .toBe(1); // the second session is now awaiting review

    // ── 7. Tutor rejects the second session ──────────────────────────────────
    await openTutorReview(tutor, courseTitle);
    await tutor.getByRole("button", { name: /reject session/i }).click();
    await tutor.locator("#rejectionReason").fill("Not available at this time, please rebook.");
    await tutor.getByRole("button", { name: /^confirm reject$/i }).click();
    await expect
      .poll(async () => (await getProgrammeFlowOutcome(programmeId!)).rejectedSessions, {
        timeout: 15_000,
      })
      .toBe(1);

    // ── 8. Learner books a THIRD session on the freed time; tutor approves it ──
    // The rejected hour (step 7) was returned to the enrolment, so there's time.
    await learner.goto("/sessions/book");
    await learner.getByRole("combobox").filter({ hasText: /choose a programme/i }).click();
    await learner.getByPlaceholder("Search courses...").fill(courseTitle);
    await learner.getByRole("option").filter({ hasText: courseTitle }).first().click();
    await learner.getByRole("button", { name: /continue to tutor selection/i }).click();
    await bookFirstFreeSlot(learner, win.date, 1);

    const booking2RespP = learner.waitForResponse(
      (r) => r.url().includes("/api/v1/bookings") && r.request().method() === "POST",
      { timeout: 20_000 }
    );
    await learner.getByRole("button", { name: /no payment needed/i }).click();
    await learner.getByRole("button", { name: /^confirm sessions$/i }).click();
    const booking2Resp = await booking2RespP;
    expect(booking2Resp.ok(), `third booking should succeed: ${await booking2Resp.text()}`).toBeTruthy();

    // Capture the just-booked (newest) session — used to target its card + poll it.
    await expect
      .poll(async () => (await getLatestProgrammeSession(programmeId!))?.status, { timeout: 15_000 })
      .toBe("TUTOR_REVIEW");
    const session3 = await getLatestProgrammeSession(programmeId!);
    expect(session3?.preferredTime, "third session has a start time").toBeTruthy();

    await openTutorReview(tutor, courseTitle);
    await tutor.getByRole("button", { name: /accept session/i }).click();
    await tutor.locator("#videoLink").fill("https://meet.google.com/e2e-prog-cancel");
    await tutor.getByRole("button", { name: /^approve session$/i }).click();
    await expect
      .poll(async () => await getSessionStatus(session3!.id), { timeout: 15_000 })
      .toBe("APPROVED");

    // ── 9. Learner cancels that approved session from My Sessions (UI) ────────
    await cancelApprovedSession(learner, courseTitle, session3!.preferredTime!);
    await expect
      .poll(async () => await getSessionStatus(session3!.id), { timeout: 15_000 })
      .toBe("CANCELLED");

    // ── 10. Final outcome: approved + rejected + cancelled ────────────────────
    // (Refunds are exercised separately in the dedicated programme-refunds flow.)
    const outcome = await getProgrammeFlowOutcome(programmeId!);
    expect(outcome.approvedSessions, "the first session stays approved").toBe(1);
    expect(outcome.rejectedSessions, "one rejected session").toBe(1);
    expect(outcome.cancelledSessions, "one cancelled session").toBe(1);
    expect(outcome.totalSessions, "three course sessions total").toBe(3);
    expect(outcome.tutorReviewSessions, "nothing left in review").toBe(0);

    console.log(
      `\n[kept] 1-on-1 flow data left in the dev DB for inspection — course "${courseTitle}".\n` +
        `       Remove it with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    // Teardown is intentionally separate: record what this run created (even on a
    // mid-flow failure) so `pnpm test:e2e:flow:cleanup` can remove it later. (The
    // Stripe test charge lives only in Stripe's test data.)
    recordFlowArtifact({ programmeId, categoryId, availabilityId, title: courseTitle });
    await adminCtx.close();
    await tutorCtx.close();
    await learnerCtx.close();
  }
});
