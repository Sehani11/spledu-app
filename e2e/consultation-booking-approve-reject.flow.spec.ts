import { test, expect, type APIRequestContext, type Page, type BrowserContext } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, LEARNER_STATE, TUTOR_STATE } from "./helpers/paths";
import {
  getPaymentAmount,
  getConsultationSession,
} from "./helpers/db-cleanup";
import { recordFlowArtifact } from "./helpers/flow-artifacts";
import {
  cancelApprovedSession,
  adminRejectPendingSession,
} from "./helpers/booking-actions";
import {
  stripeTestReady,
  createTestCharge,
  deliverCheckoutCompleted,
} from "./helpers/stripe-webhook";
import { assertCheckoutIsStripe, assertPaymentSuccessPage } from "./helpers/checkout-assertions";

// Consultation (GENERAL) 1-on-1 journey — FULL UI across THREE actors, end to end,
// against the REAL running app + dev DB + Stripe test mode. One of the visible
// `*.flow.spec.ts` flows (run by the `slot-flow` project / `pnpm test:e2e:flow`).
//
//   1. TUTOR adds a one-off availability window (Specific Date) wide enough to
//      cover both consultation slots, so the admin's availability check passes.
//   2. ADMIN creates a 1-hour one-time admin slot (1-on-1) through the slot form.
//   3. LEARNER books a CONSULTATION (GENERAL, 1-on-1) on that admin slot and pays.
//      Stripe Checkout is a hosted page with no app UI to drive, so that single
//      hop is bridged by a real test-mode charge + a signature-valid
//      `checkout.session.completed` webhook. Fulfillment creates a PENDING
//      consultation session (no tutor yet) with the payment APPROVED.
//   4. ADMIN opens the session, picks the tutor — the availability check goes
//      green for the tutor's window — and assigns it → TUTOR_REVIEW.
//   5. TUTOR accepts that session (adds a meeting link) → APPROVED.
//   6. The whole thing repeats for a SECOND 1-hour slot / consultation, which the
//      TUTOR rejects (with a reason) → REJECTED.
//
// Consultations differ from the programme flow in two ways: bookings go on
// ADMIN-created slots (not tutor availability), and the tutor is assigned by the
// admin AFTER payment — so this flow exercises the admin assignment step that the
// programme flow doesn't.
//
// The flow leaves its data IN PLACE so you can inspect it in the browser. Teardown
// is a SEPARATE step: the run records the admin slot ids + payment ids + the
// tutor's availability id to e2e/.pending-cleanup.json; remove them afterwards
// with `pnpm test:e2e:flow:cleanup`.
//
// Auto-skips cleanly when the Stripe test keys (or the E2E_* credentials) are absent.
//
// Run it visibly with:  pnpm test:e2e:flow:consultation   (headed, single worker)

const SYSTEM_TZ =
  process.env.NEXT_PUBLIC_SYSTEM_TIMEZONE ?? process.env.SYSTEM_TIMEZONE ?? "Europe/London";

// Skip cleanly if the auth setup didn't run (no E2E_* credentials provided).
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
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface FreeWindow {
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string; // HH:MM
}

const longDate = (dateStr: string) =>
  new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: SYSTEM_TZ,
  });
const shortDate = (dateStr: string) =>
  new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: SYSTEM_TZ,
  });
const monthLabel = (dateStr: string) =>
  new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: SYSTEM_TZ,
  });

/**
 * Pick a Specific-Date window (inside the booking horizon) that the tutor doesn't
 * already cover AND where no existing one-on-one admin slot sits — so the tutor's
 * availability Add succeeds, both 1h slot creates succeed, and the slot is
 * unambiguous to pick in the learner's calendar. 4h leaves room for two separate
 * 1h consultation slots on the same date with a gap between them.
 */
async function pickFreeConsultationWindow(
  tutorReq: APIRequestContext,
  adminReq: APIRequestContext
): Promise<FreeWindow> {
  const tRes = await tutorReq.get("/api/v1/tutor/availability");
  const tslots: Array<{
    type: string;
    specificDate: string | null;
    daysOfWeek: number[];
    startTime: string;
    endTime: string;
    isActive: boolean;
    repeatUntil: string | null;
    excludedDates: string[];
  }> = tRes.ok() ? (await tRes.json())?.data?.availabilities ?? [] : [];

  const aRes = await adminReq.get("/api/v1/admin/session-slots");
  const aslots: Array<{ date: string; startTime: string; endTime: string; sessionType: string }> =
    aRes.ok() ? (await aRes.json())?.data?.items ?? [] : [];

  const WINDOW = 240; // minutes (4h)
  for (let dayOffset = 8; dayOffset <= 21; dayOffset++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const dow = d.getDay();

    const occupied: Array<[number, number]> = [];
    for (const s of tslots) {
      if (!s.isActive) continue;
      const covers =
        s.type === "SPECIFIC_DATE"
          ? String(s.specificDate ?? "").slice(0, 10) === dateStr
          : s.daysOfWeek?.includes(dow) &&
            (!s.repeatUntil || dateStr <= String(s.repeatUntil).slice(0, 10)) &&
            !(s.excludedDates ?? []).some((e) => String(e).slice(0, 10) === dateStr);
      if (covers) occupied.push([toMin(s.startTime), toMin(s.endTime)]);
    }
    // Existing one-on-one admin slots on this date are off-limits too.
    for (const s of aslots) {
      if (s.sessionType !== "ONE_ON_ONE") continue;
      if (String(s.date ?? "").slice(0, 10) !== dateStr) continue;
      occupied.push([toMin(s.startTime), toMin(s.endTime)]);
    }

    for (let start = 8 * 60; start + WINDOW <= 18 * 60; start += 60) {
      const end = start + WINDOW;
      const clash = occupied.some(([os, oe]) => start < oe && os < end);
      if (!clash) return { date: dateStr, start: toHHMM(start), end: toHHMM(end) };
    }
  }
  throw new Error("Could not find a free 4h consultation window in the next ~3 weeks.");
}

/** Admin: create a one-time 1-on-1 admin slot through the UI. Returns its id. */
async function createAdminSlot(
  admin: Page,
  date: string,
  start: string,
  end: string
): Promise<string> {
  await admin.goto("/admin/sessions");
  await admin.getByRole("tab", { name: /available slots/i }).click();
  await admin.getByRole("button", { name: /add slot/i }).first().click();

  const dlg = admin.getByRole("dialog");
  await expect(dlg.getByText("Create Available Slot")).toBeVisible({ timeout: 10_000 });
  // "One-time" tab + Session Type "1-on-1" are the defaults.
  await dlg.locator("#slot-date").fill(date);
  await dlg.locator("#slot-start").fill(start);
  await dlg.locator("#slot-end").fill(end);

  const respP = admin.waitForResponse(
    (r) =>
      r.url().includes("/admin/session-slots") &&
      !r.url().includes("recurring") &&
      r.request().method() === "POST",
    { timeout: 15_000 }
  );
  await dlg.getByRole("button", { name: /^create slot$/i }).click();
  const resp = await respP;
  expect(resp.ok(), `slot create should succeed: ${await resp.text()}`).toBeTruthy();
  const id = (await resp.json())?.data?.id as string;
  expect(id, "admin slot id captured").toBeTruthy();
  await expect(dlg).toBeHidden({ timeout: 10_000 });
  return id;
}

/**
 * Learner: book a consultation on the given admin slot and pay via the Stripe
 * webhook bridge. Returns the captured pending payment id. The webhook delivered
 * here makes the payment APPROVED and runs fulfillment, which creates the PENDING
 * consultation session server-side.
 */
async function bookConsultationAndPay(
  learner: Page,
  learnerCtx: BrowserContext,
  win: FreeWindow,
  slotStart: string
): Promise<string> {
  await learner.goto("/sessions/request");
  await learner.locator('label[for="cat-general"]').click(); // Consultation
  await learner.locator('label[for="type-one-on-one"]').click(); // 1-on-1
  await learner.getByRole("button", { name: /continue to slot selection/i }).click();

  // SlotCalendar renders its month nav only once the slots query resolves.
  await expect(learner.getByRole("button", { name: "Next month" })).toBeVisible({ timeout: 15_000 });
  const header = learner.getByText(monthLabel(win.date), { exact: true });
  for (let i = 0; i < 6 && !(await header.isVisible()); i++) {
    await learner.getByRole("button", { name: "Next month" }).click();
  }
  await expect(header).toBeVisible({ timeout: 10_000 });

  // Scope to the slot's date section, then pick the slot by its START time. Slot
  // buttons read "HH:MM – HH:MM", and adjacent slots share a boundary time, so match
  // the start specifically (the time immediately before the dash) — a plain hasText
  // would also match the slot whose END is this time (e.g. a freed, rejected slot).
  const dateHeading = learner.getByRole("heading", {
    level: 4,
    name: new RegExp(escapeRegex(longDate(win.date))),
  });
  await expect(dateHeading).toBeVisible({ timeout: 10_000 });
  await dateHeading
    .locator("xpath=following-sibling::div//button")
    .filter({ hasText: new RegExp(escapeRegex(slotStart) + "\\s*[–-]") })
    .first()
    .click();

  await expect(learner.getByText(/duration:/i)).toBeVisible({ timeout: 10_000 });

  // Arm the Stripe bridge BEFORE holding the slot: the payment step auto-fires the
  // checkout call on mount and immediately redirects to Stripe. Block the outbound
  // nav and capture the checkout body INSIDE a route handler (the response is torn
  // down once the page navigates away).
  await learner.route(/checkout\.stripe\.com/, (route) => route.abort().catch(() => {}));
  let checkoutBody: { data?: { paymentId?: string; checkoutUrl?: string } } | undefined;
  let checkoutStatus = 0;
  // `next dev` runs React strict mode, so the gateway step's checkout effect fires
  // twice. Only the FIRST hits the server (one payment); the duplicate is REPLAYED
  // from the first response — not aborted — so the app doesn't surface a transient
  // "Failed to fetch" toast for a discarded request.
  let captured = false;
  let firstResponse: { status: number; body: string } | null = null;
  await learner.route(/\/api\/v1\/payments\/checkout/, async (route) => {
    if (captured) {
      // Wait for the first response, then replay it to the strict-mode duplicate.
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

  await learner.getByRole("button", { name: /hold this slot & continue/i }).click();
  await expect.poll(() => checkoutBody, { timeout: 30_000 }).toBeTruthy();
  expect(checkoutStatus, `checkout should succeed (status ${checkoutStatus})`).toBeLessThan(400);
  const paymentId = checkoutBody?.data?.paymentId as string;
  expect(paymentId, "pending payment id captured").toBeTruthy();
  // A paid checkout must return a real Stripe-hosted Checkout URL.
  assertCheckoutIsStripe(checkoutBody?.data?.checkoutUrl, checkoutBody);

  await learner.unroute(/\/api\/v1\/payments\/checkout/);
  await learner.unroute(/checkout\.stripe\.com/);

  // Back it with a real test-mode charge and deliver the signed webhook.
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

  return paymentId;
}

/** Admin: open the PENDING consultation for this slot, pick the tutor, and assign. */
async function adminAssignTutor(admin: Page, win: FreeWindow, slotStart: string, tutorEmail: string) {
  await admin.goto("/admin/sessions");
  await admin.getByRole("tab", { name: /session requests/i }).click();

  // Narrow to PENDING so only awaiting-assignment consultations show.
  await admin.getByRole("combobox").first().click();
  await admin.getByRole("option", { name: "Pending" }).click();

  const row = admin
    .getByRole("row")
    .filter({ hasText: shortDate(win.date) })
    .filter({ hasText: slotStart })
    .first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button").last().click(); // the Eye action

  const dlg = admin.getByRole("dialog");
  await expect(dlg.getByText("Session Details")).toBeVisible({ timeout: 10_000 });

  // The assign button is gated on the payment being APPROVED; if the dialog
  // snapshot is briefly stale, the warning shows — reload so the list refetches.
  if (await dlg.getByText(/payment must be approved before assigning/i).isVisible().catch(() => false)) {
    await admin.reload();
    await admin.getByRole("combobox").first().click();
    await admin.getByRole("option", { name: "Pending" }).click();
    await expect(row).toBeVisible({ timeout: 15_000 });
    await row.getByRole("button").last().click();
    await expect(dlg.getByText("Session Details")).toBeVisible({ timeout: 10_000 });
  }

  // Pick the tutor (Radix Select; options render in a page-level portal) and wait
  // for the availability check to confirm the tutor is free at this slot.
  await dlg.getByRole("combobox").click();
  await admin.getByRole("option", { name: new RegExp(escapeRegex(tutorEmail)) }).click();
  await expect(dlg.getByText("Available at this time", { exact: true })).toBeVisible({ timeout: 15_000 });

  // Must be enabled (tutor picked + available + payment approved) before it fires
  // the approve POST. A clear failure here pinpoints the gate, vs. a silent no-op.
  const assignBtn = dlg.getByRole("button", { name: /assign & send to tutor/i });
  await expect(assignBtn).toBeEnabled({ timeout: 15_000 });

  const respP = admin.waitForResponse(
    (r) => /\/api\/v1\/sessions\/[^/]+\/approve/.test(r.url()) && r.request().method() === "PATCH",
    { timeout: 15_000 }
  );
  await assignBtn.click();
  const resp = await respP;
  expect(resp.ok(), `assign should succeed: ${await resp.text()}`).toBeTruthy();
  await expect(dlg).toBeHidden({ timeout: 10_000 });
}

/** Tutor: open the TUTOR_REVIEW consultation row for this slot. */
async function openTutorReview(tutor: Page, win: FreeWindow, slotStart: string) {
  await tutor.goto("/tutor/sessions");
  await tutor.getByRole("tab", { name: "Session List" }).click();

  await tutor.getByRole("combobox").first().click();
  await tutor.getByRole("option", { name: "Needs Review" }).click();

  const row = tutor
    .getByRole("row")
    .filter({ hasText: shortDate(win.date) })
    .filter({ hasText: slotStart })
    .first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button").last().click(); // the Eye action
  await expect(tutor.getByRole("dialog")).toBeVisible({ timeout: 10_000 });
}

test("tutor + admin + learner: consultation 1-on-1 — approve, tutor-reject, admin-reject, cancel", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + learner + tutor) to run this flow.");
  test.skip(!stripeTestReady(), "Stripe test keys absent — the paid consultation booking can't run.");
  // Four full book→pay→resolve cycles run well past the 150s project default.
  test.setTimeout(420_000);

  // Distinct x-forwarded-for per actor so the shared rate-limit bucket (60/min,
  // keyed by IP) isn't exhausted by a three-actor flow.
  const adminCtx = await browser.newContext({
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.30.0.1" },
  });
  const tutorCtx = await browser.newContext({
    storageState: TUTOR_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.30.0.2" },
  });
  // No country override — the server resolves currency from NEXT_PUBLIC_DEV_COUNTRY
  // (the dev geo), so E2E payments match a normal local booking (e.g. LKR for LK).
  const learnerCtx = await browser.newContext({
    storageState: LEARNER_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.30.0.3" },
  });

  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const runLabel = `E2E Consultation ${Date.now()}`;

  let availabilityId: string | undefined;
  const slotIds: string[] = [];
  const paymentIds: string[] = [];

  try {
    // ── 1. Tutor adds a one-off availability window covering both slots ────────
    const win = await pickFreeConsultationWindow(tutorCtx.request, adminCtx.request);
    // Four back-to-back 1-hour slots fill the 4h window (one per session).
    const slotStart = (i: number) => toHHMM(toMin(win.start) + i * 60);
    const slotEnd = (i: number) => toHHMM(toMin(win.start) + (i + 1) * 60);

    await tutor.goto("/tutor/availability");
    await tutor.getByRole("button", { name: /add availability/i }).click();
    const availDialog = tutor.getByRole("dialog");
    await expect(availDialog.getByRole("heading", { name: "Add Availability" })).toBeVisible();

    await availDialog.getByRole("button", { name: /specific date/i }).click();
    await availDialog.locator('input[type="date"]').fill(win.date);
    await availDialog.locator('input[type="time"]').first().fill(win.start);
    await availDialog.locator('input[type="time"]').nth(1).fill(win.end);

    const availRespP = tutor.waitForResponse(
      (r) => r.url().includes("/api/v1/tutor/availability") && r.request().method() === "POST",
      { timeout: 15_000 }
    );
    await availDialog.getByRole("button", { name: /^add availability$/i }).click();
    const availResp = await availRespP;
    expect(availResp.ok(), `availability create should succeed: ${await availResp.text()}`).toBeTruthy();
    availabilityId = (await availResp.json())?.data?.availability?.id;
    expect(availabilityId, "availability id captured").toBeTruthy();

    // Book + pay a consultation on a fresh slot; returns its slot + payment ids.
    // Give each session its own per-actor IP so the 60-req/min rate-limit bucket
    // (keyed by x-forwarded-for) is fresh each session — four full cycles of
    // admin/tutor/learner calls otherwise blow a single shared bucket.
    const bookSession = async (i: number) => {
      await admin.setExtraHTTPHeaders({ "x-forwarded-for": `10.31.${i}.1` });
      await tutor.setExtraHTTPHeaders({ "x-forwarded-for": `10.31.${i}.2` });
      await learner.setExtraHTTPHeaders({ "x-forwarded-for": `10.31.${i}.3` });
      const slotId = await createAdminSlot(admin, win.date, slotStart(i), slotEnd(i));
      slotIds.push(slotId);
      const payId = await bookConsultationAndPay(learner, learnerCtx, win, slotStart(i));
      paymentIds.push(payId);
      await expect
        .poll(async () => (await getConsultationSession(slotId))?.status, { timeout: 20_000 })
        .toBe("PENDING");
      expect((await getConsultationSession(slotId))?.paymentStatus, "payment approved by webhook").toBe("APPROVED");
      return { slotId, payId };
    };

    // ══ SESSION 1 — assigned → tutor-APPROVED → refunded ═══════════════════════
    const s1 = await bookSession(0);
    // The real return-from-Stripe leg: the success page renders the completed state.
    await assertPaymentSuccessPage(learner, s1.payId);
    await adminAssignTutor(admin, win, slotStart(0), tutorEmail);
    await expect.poll(async () => (await getConsultationSession(s1.slotId))?.status, { timeout: 15_000 }).toBe("TUTOR_REVIEW");
    await openTutorReview(tutor, win, slotStart(0));
    await tutor.getByRole("button", { name: /accept session/i }).click();
    await tutor.locator("#videoLink").fill("https://meet.google.com/e2e-consult-approve");
    await tutor.getByRole("button", { name: /^approve session$/i }).click();
    await expect.poll(async () => (await getConsultationSession(s1.slotId))?.status, { timeout: 15_000 }).toBe("APPROVED");

    // ══ SESSION 2 — assigned → TUTOR-rejected → refunded ═══════════════════════
    const s2 = await bookSession(1);
    await adminAssignTutor(admin, win, slotStart(1), tutorEmail);
    await expect.poll(async () => (await getConsultationSession(s2.slotId))?.status, { timeout: 15_000 }).toBe("TUTOR_REVIEW");
    await openTutorReview(tutor, win, slotStart(1));
    await tutor.getByRole("button", { name: /reject session/i }).click();
    await tutor.locator("#rejectionReason").fill("Tutor not available for this consultation slot.");
    await tutor.getByRole("button", { name: /^confirm reject$/i }).click();
    await expect.poll(async () => (await getConsultationSession(s2.slotId))?.status, { timeout: 15_000 }).toBe("REJECTED");

    // ══ SESSION 3 — ADMIN-rejected (declined at review) → refunded ═════════════
    const s3 = await bookSession(2);
    await adminRejectPendingSession(admin, shortDate(win.date), slotStart(2));
    await expect.poll(async () => (await getConsultationSession(s3.slotId))?.status, { timeout: 15_000 }).toBe("REJECTED");

    // ══ SESSION 4 — approved → LEARNER-cancelled → refunded ════════════════════
    const s4 = await bookSession(3);
    await adminAssignTutor(admin, win, slotStart(3), tutorEmail);
    await expect.poll(async () => (await getConsultationSession(s4.slotId))?.status, { timeout: 15_000 }).toBe("TUTOR_REVIEW");
    await openTutorReview(tutor, win, slotStart(3));
    await tutor.getByRole("button", { name: /accept session/i }).click();
    await tutor.locator("#videoLink").fill("https://meet.google.com/e2e-consult-cancel");
    await tutor.getByRole("button", { name: /^approve session$/i }).click();
    await expect.poll(async () => (await getConsultationSession(s4.slotId))?.status, { timeout: 15_000 }).toBe("APPROVED");
    await cancelApprovedSession(learner, shortDate(win.date), slotStart(3));
    await expect.poll(async () => (await getConsultationSession(s4.slotId))?.status, { timeout: 15_000 }).toBe("CANCELLED");

    // ── Final outcome: 1 approved, 2 rejected, 1 cancelled ─────────────────────
    // (Refunds are exercised separately in the dedicated consultation-refunds flow.)
    expect((await getConsultationSession(s1.slotId))?.status, "session 1 approved").toBe("APPROVED");
    expect((await getConsultationSession(s2.slotId))?.status, "session 2 tutor-rejected").toBe("REJECTED");
    expect((await getConsultationSession(s3.slotId))?.status, "session 3 admin-rejected").toBe("REJECTED");
    expect((await getConsultationSession(s4.slotId))?.status, "session 4 cancelled").toBe("CANCELLED");

    console.log(
      `\n[kept] Consultation 1-on-1 flow data left in the dev DB for inspection — "${runLabel}".\n` +
        `       slots: ${slotIds.join(", ")}\n` +
        `       Remove it with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    // Teardown is intentionally separate: record what this run created (even on a
    // mid-flow failure) so `pnpm test:e2e:flow:cleanup` can remove it later.
    recordFlowArtifact({
      kind: "consultation",
      slotIds,
      paymentIds,
      availabilityId,
      title: runLabel,
    });
    await adminCtx.close();
    await tutorCtx.close();
    await learnerCtx.close();
  }
});
