import { expect, type Page } from "@playwright/test";

// Shared learner-cancel + admin-reject + admin-refund UI steps for the flow specs.

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Learner: cancel the APPROVED session at `preferredTime` from My Sessions through
 * the UI. A learner can have several sessions, so we narrow the list with
 * `searchTerm` (a course title, or a date for consultations) and then target the
 * one card carrying that unique start time. The cancel endpoint is PATCH
 * /api/v1/sessions/{id}/cancel.
 */
export async function cancelApprovedSession(
  learner: Page,
  searchTerm: string,
  preferredTime: string
): Promise<void> {
  await learner.goto("/my-sessions");
  await learner.getByPlaceholder("Search sessions...").fill(searchTerm);

  // The card shows the time as "HH:MM <tz>" (formatSessionTime); each session sits
  // at a different start time, so the time uniquely identifies this card. Pick the
  // innermost div that both shows the time and contains the Cancel button.
  const card = learner
    .locator("div")
    .filter({ hasText: new RegExp(escapeRegex(preferredTime)) })
    .filter({ has: learner.getByRole("button", { name: /^cancel$/i }) })
    .last();
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.getByRole("button", { name: /^cancel$/i }).click();

  const dlg = learner.getByRole("alertdialog");
  await expect(dlg.getByText("Cancel Session")).toBeVisible({ timeout: 10_000 });

  const respP = learner.waitForResponse(
    (r) => /\/api\/v1\/sessions\/[^/]+\/cancel/.test(r.url()) && r.request().method() === "PATCH",
    { timeout: 15_000 }
  );
  await dlg.getByRole("button", { name: /yes,\s*cancel/i }).click();
  const resp = await respP;
  expect(resp.ok(), `cancel should succeed: ${await resp.text()}`).toBeTruthy();
}

/**
 * Admin: reject a PENDING session request through the UI — Sessions → Session
 * Requests → Pending → the row at `dateText`/`slotStart` → Eye → "Reject" → reason
 * → "Confirm Rejection". The reject endpoint is PATCH /api/v1/sessions/{id}/reject.
 */
export async function adminRejectPendingSession(
  admin: Page,
  dateText: string,
  slotStart: string
): Promise<void> {
  await admin.goto("/admin/sessions");
  await admin.getByRole("tab", { name: /session requests/i }).click();
  await admin.getByRole("combobox").first().click();
  await admin.getByRole("option", { name: "Pending" }).click();

  const row = admin
    .getByRole("row")
    .filter({ hasText: dateText })
    .filter({ hasText: slotStart })
    .first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button").last().click(); // the Eye action

  const dlg = admin.getByRole("dialog");
  await expect(dlg.getByText("Session Details")).toBeVisible({ timeout: 10_000 });
  await dlg.getByRole("button", { name: /^reject$/i }).click();
  await dlg.locator("textarea").fill("Admin declines this consultation request for the E2E flow.");

  const respP = admin.waitForResponse(
    (r) => /\/api\/v1\/sessions\/[^/]+\/reject/.test(r.url()) && r.request().method() === "PATCH",
    { timeout: 15_000 }
  );
  await dlg.getByRole("button", { name: /confirm rejection/i }).click();
  const resp = await respP;
  expect(resp.ok(), `admin reject should succeed: ${await resp.text()}`).toBeTruthy();
}

/** Drive the RefundDialog (already reachable via an open Review Payment dialog). */
async function processRefundDialog(admin: Page, amount: number): Promise<void> {
  const reviewDlg = admin.getByRole("dialog").filter({ hasText: "Review Payment" });
  await expect(reviewDlg.getByText("Review Payment")).toBeVisible({ timeout: 10_000 });
  await reviewDlg.getByRole("button", { name: /process refund/i }).click();

  // RefundDialog renders on top — scope by its heading, which persists across the
  // form → confirm → done steps (the amount field is only on the form step).
  const refundDlg = admin
    .getByRole("dialog")
    .filter({ has: admin.getByRole("heading", { name: "Process Refund" }) });
  await expect(refundDlg.locator("#refundAmount")).toBeVisible({ timeout: 10_000 });
  await refundDlg.locator("#refundAmount").fill(String(amount));
  await refundDlg
    .locator("#reason")
    .fill("E2E automated refund issued by admin for this session.");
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
 * Admin: refund the course's gateway payment via the payments list — filter
 * Approved → the course's row (unique title) → Eye → refund.
 */
export async function adminRefundPayment(
  admin: Page,
  courseTitle: string,
  amount: number
): Promise<void> {
  await admin.goto("/admin/payments");
  await admin.getByRole("combobox").first().click();
  await admin.getByRole("option", { name: "Approved" }).click();

  const row = admin.getByRole("row").filter({ hasText: courseTitle }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button").last().click(); // the Eye action
  await processRefundDialog(admin, amount);
}

/**
 * Admin: refund the most recent APPROVED consultation payment. Consultation
 * payments are indistinguishable in the list (same learner / "Consultation" /
 * amount), so this relies on the caller refunding each session SEQUENTIALLY (right
 * after it reaches its terminal state, before the next booking): every prior
 * payment is already REFUNDED, and the list is newest-first, so the top
 * "Consultation" row under the Approved filter is exactly this session's payment.
 */
export async function adminRefundNewestConsultation(admin: Page, amount: number): Promise<void> {
  await admin.goto("/admin/payments");
  await admin.getByRole("combobox").first().click();
  await admin.getByRole("option", { name: "Approved" }).click();

  const row = admin.getByRole("row").filter({ hasText: /Consultation/ }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button").last().click(); // the Eye action
  await processRefundDialog(admin, amount);
}
