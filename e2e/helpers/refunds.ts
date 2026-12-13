import { expect, type APIRequestContext, type Browser, type Page } from "./e2e-test";

import { ADMIN_STATE, LEARNER_STATE, TUTOR_STATE } from "./paths";
import { createTestCharge, deliverCheckoutCompleted } from "./stripe-webhook";
import {
  getPaymentAmount,
  getConsultationSession,
  getProgrammeFlowOutcome,
  getUserIdByEmail,
} from "./db-cleanup";
import { recordFlowArtifact } from "./flow-artifacts";
import {
  launchCycleBrowser,
  safeClose,
  pickFreeSlot,
  findSlotId,
  createAdminSlot,
  bookConsultViaUI,
  pickFreeTutorWindow,
  addTutorAvailability,
  createCourse,
  assignTutor,
  bookProgrammeViaUI,
  toMin,
  toHHMM,
} from "./slot-hold";

// Shared setup + refund-UI steps for the dedicated refund flows (consultation-refunds +
// programme-refunds). The PAID BOOKING is built through the real UI (reusing the same
// booking helpers as the slot-hold flows), and the REFUND is driven through the admin's
// real RefundDialog — gateway (Stripe test) refunds only. Each setup launches its OWN
// browser process (so a prior test's headed rendering can't freeze this one).

export interface PaidBooking {
  browser: Browser;
  admin: Page;
  adminRequest: APIRequestContext;
  learnerRequest: APIRequestContext;
  paymentId: string;
  amount: number;
  currency: string;
  /** Identifies the payment's row in /admin/payments (course title, or /Consultation/). */
  rowFilter: string | RegExp;
  slotId?: string;
  programmeId?: string;
  /** Record the run's data for `pnpm test:e2e:flow:cleanup`, then close the browser. */
  finish: () => Promise<void>;
}

/** Pay a PAYMENT_PENDING gateway payment with a real test charge + signed webhook. */
async function payViaWebhook(request: APIRequestContext, paymentId: string): Promise<void> {
  const amt = await getPaymentAmount(paymentId);
  const minor = Math.round((amt?.amount ?? 0) * 100);
  const intentId = await createTestCharge(minor, amt?.currency ?? "gbp");
  const webhook = await deliverCheckoutCompleted(request, {
    paymentId,
    paymentIntentId: intentId,
    amountMinor: minor,
    currency: amt?.currency ?? "gbp",
  });
  expect(webhook.ok(), `paid webhook should be accepted: ${await webhook.text()}`).toBeTruthy();
}

/**
 * Set up a PAID 1-on-1 consultation (admin slot + learner books through the UI + Stripe
 * webhook) → APPROVED payment + a PENDING consultation session, ready to refund.
 */
export async function setupPaidConsultation(): Promise<PaidBooking> {
  const browser = await launchCycleBrowser();
  const adminCtx = await browser.newContext({ storageState: ADMIN_STATE });
  const learnerCtx = await browser.newContext({ storageState: LEARNER_STATE });
  const admin = await adminCtx.newPage();
  const learner = await learnerCtx.newPage();
  const title = `E2E Refund Consultation ${Date.now()}`;
  let slotId: string | undefined;

  try {
    const slot = await pickFreeSlot(adminCtx.request);
    await createAdminSlot(admin, slot, false);
    slotId = await findSlotId(adminCtx.request, slot);
    expect(slotId, "slot created + findable").toBeTruthy();

    const paymentId = await bookConsultViaUI(learner, slot, false);
    await payViaWebhook(learnerCtx.request, paymentId);
    await expect
      .poll(async () => (await getConsultationSession(slotId!))?.paymentStatus, { timeout: 20_000 })
      .toBe("APPROVED");

    const amt = await getPaymentAmount(paymentId);
    const sid = slotId;
    return {
      browser,
      admin,
      adminRequest: adminCtx.request,
      learnerRequest: learnerCtx.request,
      paymentId,
      amount: amt!.amount,
      currency: amt!.currency,
      rowFilter: /Consultation/,
      slotId: sid,
      finish: async () => {
        recordFlowArtifact({ kind: "refund", slotIds: sid ? [sid] : [], paymentIds: [paymentId], title });
        console.log(`\n[kept] Refund flow data — "${title}".\n       Remove it with: pnpm test:e2e:flow:cleanup\n`);
        await safeClose(browser);
      },
    };
  } catch (err) {
    recordFlowArtifact({ kind: "refund", slotIds: slotId ? [slotId] : [], paymentIds: [], title });
    await safeClose(browser);
    throw err;
  }
}

/**
 * Set up a PAID 1-on-1 programme (course + tutor + learner books through the UI + Stripe
 * webhook) → APPROVED payment + a TUTOR_REVIEW session + enrolment. With `withFollowUp`,
 * also books a second session from the remaining hours (POST /bookings) — used to prove a
 * refund-cancel cascades to follow-up sessions created without a paymentId.
 */
export async function setupPaidProgramme(opts?: { withFollowUp?: boolean }): Promise<PaidBooking> {
  const browser = await launchCycleBrowser();
  const adminCtx = await browser.newContext({ storageState: ADMIN_STATE });
  const tutorCtx = await browser.newContext({ storageState: TUTOR_STATE });
  const learnerCtx = await browser.newContext({ storageState: LEARNER_STATE });
  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();
  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const courseTitle = `E2E Refund Course ${Date.now()}`;
  let programmeId: string | undefined;
  let categoryId: string | undefined;
  let availabilityId: string | undefined;

  const record = () =>
    recordFlowArtifact({ kind: "programme", programmeId, categoryId, availabilityId, title: courseTitle });

  try {
    const win = await pickFreeTutorWindow(tutorCtx.request);
    availabilityId = await addTutorAvailability(tutor, win);
    ({ programmeId, categoryId } = await createCourse(admin, courseTitle, false));
    await assignTutor(admin, courseTitle, tutorEmail);
    const tutorId = (await getUserIdByEmail(tutorEmail))!;

    const paymentId = await bookProgrammeViaUI(learner, {
      group: false,
      courseTitle,
      tutorEmail,
      win,
      participantEmail: "e2e-refund@example.com",
    });
    await payViaWebhook(learnerCtx.request, paymentId);
    await expect
      .poll(async () => (await getProgrammeFlowOutcome(programmeId!)).tutorReviewSessions, { timeout: 20_000 })
      .toBe(1);

    // Optional follow-up booking from the remaining hours (no paymentId) — created via
    // the same real endpoint the UI uses for remaining hours.
    if (opts?.withFollowUp) {
      const r = await learnerCtx.request.post("/api/v1/bookings", {
        data: {
          programmeId,
          tutorId,
          sessions: [
            {
              date: win.date,
              startTime: toHHMM(toMin(win.start) + 120),
              endTime: toHHMM(toMin(win.start) + 180),
              hours: 1,
            },
          ],
          bookingType: "SINGLE_SESSION",
        },
      });
      expect(r.ok(), `follow-up booking should succeed: ${await r.text()}`).toBeTruthy();
    }

    const amt = await getPaymentAmount(paymentId);
    const pid = programmeId;
    return {
      browser,
      admin,
      adminRequest: adminCtx.request,
      learnerRequest: learnerCtx.request,
      paymentId,
      amount: amt!.amount,
      currency: amt!.currency,
      rowFilter: courseTitle,
      programmeId: pid,
      finish: async () => {
        record();
        console.log(`\n[kept] Refund flow data — course "${courseTitle}".\n       Remove it with: pnpm test:e2e:flow:cleanup\n`);
        await safeClose(browser);
      },
    };
  } catch (err) {
    record();
    await safeClose(browser);
    throw err;
  }
}

/**
 * Admin: refund a payment through the real RefundDialog — /admin/payments → Approved →
 * the payment's row → Review Payment → Process Refund → amount + reason (+ optionally
 * tick "cancel sessions") → Continue → Confirm Refund → "Refund Completed". Gateway only.
 */
export async function refundViaUI(
  admin: Page,
  opts: { rowFilter: string | RegExp; amount: number; cancelSessions: boolean; reason?: string }
): Promise<void> {
  await admin.bringToFront().catch(() => {});
  await admin.goto("/admin/payments");
  await admin.getByRole("combobox").first().click();
  await admin.getByRole("option", { name: "Approved" }).click();

  const row = admin.getByRole("row").filter({ hasText: opts.rowFilter }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button").last().click(); // the Eye action → Review Payment

  const reviewDlg = admin.getByRole("dialog").filter({ hasText: "Review Payment" });
  await expect(reviewDlg.getByText("Review Payment")).toBeVisible({ timeout: 10_000 });
  await reviewDlg.getByRole("button", { name: /process refund/i }).click();

  const refundDlg = admin
    .getByRole("dialog")
    .filter({ has: admin.getByRole("heading", { name: "Process Refund" }) });
  await expect(refundDlg.locator("#refundAmount")).toBeVisible({ timeout: 10_000 });
  await refundDlg.locator("#refundAmount").fill(String(opts.amount));
  await refundDlg
    .locator("#reason")
    .fill(opts.reason ?? "E2E automated refund issued by admin for the refund flow.");
  if (opts.cancelSessions) {
    // The label is associated with the checkbox via htmlFor — clicking it ticks the box.
    await refundDlg.locator('label[for="cancelSessions"]').click();
  }
  await refundDlg.getByRole("button", { name: /^continue$/i }).click();

  const respP = admin.waitForResponse(
    (r) => /\/api\/v1\/payments\/[^/]+\/refund/.test(r.url()) && r.request().method() === "POST",
    { timeout: 25_000 }
  );
  await refundDlg.getByRole("button", { name: /confirm refund/i }).click();
  const resp = await respP;
  expect(resp.ok(), `refund should succeed: ${await resp.text()}`).toBeTruthy();
  await expect(refundDlg.getByText(/refund completed/i)).toBeVisible({ timeout: 20_000 });
}

/**
 * Admin: cancel a refund's sessions AFTER the refund, through the real AdminRefunds UI —
 * /admin/payments → Refunds tab → the refund's row → the "Cancel Sessions" button. The
 * row is the newest refund for the E2E learner (this run's), since the list is newest-
 * first. (Clicking "Cancel Sessions" cancels directly — there's no confirm step.)
 */
export async function cancelRefundSessionsViaUI(admin: Page): Promise<void> {
  await admin.bringToFront().catch(() => {});
  await admin.goto("/admin/payments");
  await admin.getByRole("tab", { name: "Refunds" }).click();

  const row = admin.getByRole("row").filter({ hasText: process.env.E2E_LEARNER_EMAIL! }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.click(); // open the refund detail dialog

  const dlg = admin.getByRole("dialog");
  const cancelBtn = dlg.getByRole("button", { name: /cancel sessions/i });
  await expect(cancelBtn).toBeVisible({ timeout: 10_000 });

  const respP = admin.waitForResponse(
    (r) => /\/api\/v1\/admin\/refunds\/[^/]+\/cancel-sessions/.test(r.url()) && r.request().method() === "POST",
    { timeout: 25_000 }
  );
  await cancelBtn.click();
  const resp = await respP;
  expect(resp.ok(), `cancel-sessions should succeed: ${await resp.text()}`).toBeTruthy();
}
