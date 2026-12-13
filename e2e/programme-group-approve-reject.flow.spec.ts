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

// Programme / course GROUP journey — the group-delivery twin of the 1-on-1 flow
// (programme-booking-approve-reject.flow.spec.ts). FULL UI across THREE actors,
// end to end, against the REAL running app + dev DB + Stripe test mode. One of the
// visible `*.flow.spec.ts` flows (run by the `slot-flow` project).
//
//   1. TUTOR adds a one-off availability window (Specific Date) through the UI.
//   2. ADMIN creates a Group-Live course (group hourly rate + 2h session) via the form.
//   3. ADMIN assigns the tutor to that course.
//   4. LEARNER books a 1h GROUP session for the course (via /sessions/request),
//      adds a participant email and pays. Stripe Checkout is a hosted page with no
//      app UI to drive, so that single hop is bridged by a real test-mode charge +
//      a signature-valid `checkout.session.completed` webhook — exactly what Stripe
//      would POST. Fulfillment creates the GROUP enrollment (full 2h, pricing
//      PROGRAMME_GROUP) and a TUTOR_REVIEW session.
//   5. TUTOR approves that session (adds a meeting link) → APPROVED.
//   6. LEARNER books a second 1h for the remaining enrolment time. They are already
//      enrolled, so it's payment-free (Confirm → POST /sessions), the tutor is
//      locked in, and they re-enter the participant email → a second TUTOR_REVIEW.
//   7. TUTOR rejects the second session (with a reason) → REJECTED.
//
// The flow leaves its data IN PLACE so you can inspect it in the browser. Teardown
// is a SEPARATE step: the run records the course + availability ids to
// e2e/.pending-cleanup.json; remove them afterwards with `pnpm test:e2e:flow:cleanup`.
//
// Auto-skips cleanly when the Stripe test keys (or the E2E_* credentials) are absent.
//
// Run it visibly with:  pnpm test:e2e:flow:programme-group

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
 * Pick a Specific-Date availability window the tutor doesn't already cover. Reads
 * the tutor's existing slots and scans upcoming dates for the first 4-hour block
 * that collides with nothing — 4h leaves room for two separate 1h bookings on the
 * same day with the approved one blocked out.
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

    for (let start = 8 * 60; start + WINDOW <= 18 * 60; start += 60) {
      const end = start + WINDOW;
      const clash = occupied.some(([os, oe]) => start < oe && os < end);
      if (!clash) return { date: dateStr, start: toHHMM(start), end: toHHMM(end) };
    }
  }
  throw new Error("Could not find a free 4h tutor window in the next ~3 weeks.");
}

/**
 * Pick a `hours`-long slot in the TutorAvailabilityCalendar used by /sessions/request.
 * The calendar opens on today's month, so navigate forward until the window's date
 * row appears, expand it, pick the first free start time, then the duration. The
 * date-header button's accessible name CONTAINS the long date label (e.g.
 * "Friday, 27 June 2026"); start-time buttons are exactly "8:00 AM"; durations "1h".
 */
async function bookGroupSlot(learner: Page, win: FreeWindow, hours: number) {
  const label = new Date(win.date + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  }); // e.g. "Saturday, 27 June 2026"
  const monthLabel = new Date(win.date + "T12:00:00Z").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  }); // e.g. "June 2026"

  const dateRow = learner.getByRole("button", { name: new RegExp(label) }).first();
  // The month header is exactly "June 2026" (exact match avoids the date rows, which
  // contain the same "<Month> <Year>" substring).
  const monthHeader = learner.getByText(monthLabel, { exact: true });

  // Month nav only renders once the availability query resolves (the loading state
  // shows a bare spinner) — wait for it so we don't step forward before load.
  await expect(learner.getByRole("button", { name: "Next month" })).toBeVisible({ timeout: 15_000 });

  // The calendar opens on the current month; step forward to the target month. The
  // window is never in the past, so forward-only navigation always reaches it.
  for (let i = 0; i < 14; i++) {
    if (await monthHeader.isVisible().catch(() => false)) break;
    await learner.getByRole("button", { name: "Next month" }).click();
    await learner.waitForTimeout(250);
  }
  await expect(monthHeader).toBeVisible({ timeout: 10_000 });
  await expect(dateRow).toBeVisible({ timeout: 10_000 });
  await dateRow.click();

  // Pick the first start time (exact name "8:00 AM" — the date header also contains
  // a time, so anchor the whole accessible name), then the duration.
  await expect(learner.getByText(/select start time/i).first()).toBeVisible({ timeout: 10_000 });
  await learner.getByRole("button", { name: /^\d{1,2}:\d{2}\s(AM|PM)$/ }).first().click();
  await learner.getByRole("button", { name: new RegExp(`^${hours}h$`) }).first().click();

  // Selecting a duration fires onSelect and collapses the picker → summary appears.
  await expect(learner.getByText(/\dh selected/i).first()).toBeVisible({ timeout: 10_000 });
}

/** Open the tutor's session-list review dialog for the row matching `courseTitle`. */
async function openTutorReview(tutor: Page, courseTitle: string) {
  await tutor.goto("/tutor/sessions");
  await tutor.getByRole("tab", { name: "Session List" }).click();

  await tutor.getByRole("combobox").first().click();
  await tutor.getByRole("option", { name: "Needs Review" }).click();

  const row = tutor.getByRole("row").filter({ hasText: courseTitle });
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button").last().click(); // the Eye action

  await expect(tutor.getByRole("dialog")).toBeVisible({ timeout: 10_000 });
}

/**
 * Drive CategoryStep on /sessions/request for a GROUP course booking. A group-only
 * course has no live rate, so it is filtered OUT of the course combobox until the
 * Meeting Format is switched to Group — set the format FIRST, then pick the course.
 */
async function selectGroupCourse(learner: Page, courseTitle: string) {
  await learner.locator('label[for="cat-program"]').click(); // Course Session
  await learner.locator('label[for="type-group"]').click(); // Meeting Format → Group

  await learner.getByRole("combobox").filter({ hasText: /choose a course/i }).click();
  await learner.getByPlaceholder("Search courses...").fill(courseTitle);
  await learner.getByRole("option").filter({ hasText: courseTitle }).first().click();
}

test("tutor + admin + learner: course GROUP, pay, approve, then book remaining time and reject", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid course booking can't run.");

  // Distinct x-forwarded-for per actor so each gets its own rate-limit budget (the
  // limiter shares one global 60 req/min bucket keyed by IP across every route).
  const adminCtx = await browser.newContext({
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.20.0.1" },
  });
  const tutorCtx = await browser.newContext({
    storageState: TUTOR_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.20.0.2" },
  });
  // No country override — the server resolves currency from NEXT_PUBLIC_DEV_COUNTRY
  // (the dev geo), so E2E payments match a normal local booking (e.g. LKR for LK).
  const learnerCtx = await browser.newContext({
    storageState: LEARNER_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.20.0.3" },
  });

  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const courseTitle = `E2E Group Course ${Date.now()}`;
  const participantEmail = "e2e-group-participant@example.com";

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

    // ── 2. Admin creates a category, then a Group-Live course under it ─────────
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
      .fill("End-to-end automated GROUP course for the programme booking flow.");
    await selectCourseCategory(admin, category.title);
    // "Group Live" delivery (anchored so it doesn't also toggle the "Live" one).
    await courseDialog.locator("label").filter({ hasText: /^Group Live$/ }).click();
    await courseDialog.locator("#groupLiveHourlyRate").fill("20");
    await courseDialog.locator('input[name="groupLiveSessionDuration"]').fill("2"); // 2h (unit defaults to hours)
    await courseDialog.locator("#maxGroupParticipants").fill("5");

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

    // `role="combobox"` triggers carry no accessible name from child text — locate
    // by child text within the dialog; the popover content renders in a page portal.
    await assignDialog.getByRole("combobox").filter({ hasText: /select tutors/i }).click();
    const tutorSearch = admin.getByPlaceholder("Search tutors...");
    await expect(tutorSearch).toBeVisible({ timeout: 10_000 });
    await tutorSearch.fill(tutorEmail);
    await admin.getByRole("option").filter({ hasText: tutorEmail }).first().click();
    await admin.keyboard.press("Escape");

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

    // ── 4. Learner books a 1h GROUP session and pays (Stripe webhook bridge) ──
    await learner.goto("/sessions/request");

    // Step 1 — Course Session + Group format + course (tutor auto-locks to the one
    // assigned tutor via TutorPicker, so no tutor pick is needed).
    await selectGroupCourse(learner, courseTitle);
    await learner.getByRole("button", { name: /continue to slot selection/i }).click();

    // Step 2 — Pick a 1h slot from the tutor's availability calendar.
    await bookGroupSlot(learner, win, 1);
    await learner.getByRole("button", { name: /continue to payment/i }).click();

    // Step 3 — Group payment: add a participant, then proceed. The group gateway
    // step does NOT auto-fire; it waits for the participant + button click. Arm the
    // Stripe bridge first: block the outbound redirect and capture the checkout body
    // INSIDE the route handler (the redirect tears the response down right after).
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
    expect(checkoutStatus, `checkout should succeed (status ${checkoutStatus})`).toBeLessThan(400);
    const paymentId = checkoutBody?.data?.paymentId as string;
    expect(paymentId, "pending payment id captured").toBeTruthy();
    // A paid checkout must return a real Stripe-hosted Checkout URL.
    assertCheckoutIsStripe(checkoutBody?.data?.checkoutUrl, checkoutBody);

    // Back the payment with a real test-mode charge and deliver the signed
    // `checkout.session.completed` webhook — fulfillment runs for real. The server
    // priced the group enrolment (rate × group-live-hours), so we mirror its amount.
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

    // Fulfillment created the GROUP enrollment (full 2h paid) + a TUTOR_REVIEW session.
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
    await tutor.locator("#videoLink").fill("https://meet.google.com/e2e-group-flow");
    await tutor.getByRole("button", { name: /^approve session$/i }).click();
    await expect
      .poll(async () => (await getProgrammeFlowOutcome(programmeId!)).approvedSessions, {
        timeout: 15_000,
      })
      .toBe(1);

    // ── 6. Learner books the remaining 1h — payment-free, tutor locked ────────
    await learner.goto("/sessions/request");
    await selectGroupCourse(learner, courseTitle);
    // Already enrolled → the CTA becomes "Book Remaining Hours" and the tutor is locked.
    await learner.getByRole("button", { name: /book remaining hours/i }).click();

    // The approved hour is blocked, so the first free slot is a different hour.
    await bookGroupSlot(learner, win, 1);
    await learner.getByRole("button", { name: /continue to request/i }).click();

    // Confirm step (already-enrolled GROUP) re-collects participant emails here.
    await learner.getByPlaceholder("participant@email.com").first().fill(participantEmail);

    const bookingRespP = learner.waitForResponse(
      (r) =>
        r.url().includes("/api/v1/sessions") &&
        !r.url().includes("/sessions/") &&
        r.request().method() === "POST",
      { timeout: 20_000 }
    );
    await learner.getByRole("button", { name: /submit session request/i }).click();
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

    // ── 8. Learner books a THIRD group session on the freed time; tutor approves ─
    // The rejected hour (step 7) was returned to the enrolment, so there's time.
    await learner.goto("/sessions/request");
    await selectGroupCourse(learner, courseTitle);
    await learner.getByRole("button", { name: /book remaining hours/i }).click();
    await bookGroupSlot(learner, win, 1);
    await learner.getByRole("button", { name: /continue to request/i }).click();
    await learner.getByPlaceholder("participant@email.com").first().fill(participantEmail);

    const booking2RespP = learner.waitForResponse(
      (r) =>
        r.url().includes("/api/v1/sessions") &&
        !r.url().includes("/sessions/") &&
        r.request().method() === "POST",
      { timeout: 20_000 }
    );
    await learner.getByRole("button", { name: /submit session request/i }).click();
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
    await tutor.locator("#videoLink").fill("https://meet.google.com/e2e-group-cancel");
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
      `\n[kept] GROUP flow data left in the dev DB for inspection — course "${courseTitle}".\n` +
        `       Remove it with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    // Teardown is intentionally separate: record what this run created (even on a
    // mid-flow failure) so `pnpm test:e2e:flow:cleanup` can remove it later.
    recordFlowArtifact({ programmeId, categoryId, availabilityId, title: courseTitle });
    await adminCtx.close();
    await tutorCtx.close();
    await learnerCtx.close();
  }
});
