import { test, expect, chromium, type APIRequestContext, type Page, type Browser } from "@playwright/test";

import { ADMIN_STATE, LEARNER_STATE, TUTOR_STATE } from "./paths";
import {
  getPaymentAmount,
  getPaymentLifecycle,
  countActiveSlotSessions,
  findStrandedGatewayPayments,
  getProgrammeFlowOutcome,
  getLatestProgrammeSession,
  getSessionStatus,
  getUserIdByEmail,
} from "./db-cleanup";
import { recordFlowArtifact } from "./flow-artifacts";
import { createAdminCategory, selectCourseCategory } from "./admin-ui";
import {
  createTestCharge,
  deliverCheckoutCompleted,
  deliverCheckoutExpired,
  deliverPaymentFailed,
} from "./stripe-webhook";
import { assertCheckoutIsStripe } from "./checkout-assertions";

// Shared steps for the PAYMENT_PENDING slot-hold flows (booking-slot-hold-consultation +
// booking-slot-hold-programme). Split into two specs so each runs only TWO cycles in a
// worker — a long --headed run of all four in one browser lets the render process stall.
//
// Every learner booking is driven through the REAL UI; the rival block, remaining-hours
// guard, payment failure and the final payment go over real HTTP. No core business logic
// is mocked — only Stripe's hosted page + event emission are bridged (the checkout
// endpoint + webhook handler + amount-tamper guard are real).

const SYSTEM_TZ =
  process.env.NEXT_PUBLIC_SYSTEM_TIMEZONE ?? process.env.SYSTEM_TIMEZONE ?? "Europe/London";

export const pad = (n: number) => String(n).padStart(2, "0");
export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const toHHMM = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const longDate = (dateStr: string) =>
  new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: SYSTEM_TZ,
  });
const monthLabel = (dateStr: string) =>
  new Date(dateStr + "T12:00:00Z").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: SYSTEM_TZ,
  });

/** How the in-flight payment fails: Stripe checkout expiry, or a declined card. */
export type FailVia = "expire" | "decline";

interface Slot {
  date: string;
  startTime: string;
  endTime: string;
}
interface FreeWindow {
  date: string;
  start: string;
  end: string;
}

// ── Shared Stripe-bridge capture ───────────────────────────────────────────────
// Block the outbound Stripe redirect and grab the checkout response (with React
// strict-mode double-fire replay) so we can stop at PAYMENT_PENDING without paying.
async function armCheckoutCapture(page: Page) {
  await page.route(/checkout\.stripe\.com/, (route) => route.abort().catch(() => {}));
  const state: { body?: { data?: { paymentId?: string; checkoutUrl?: string } }; status: number } = {
    status: 0,
  };
  let captured = false;
  let firstResponse: { status: number; body: string } | null = null;
  await page.route(/\/api\/v1\/payments\/checkout/, async (route) => {
    if (captured) {
      for (let i = 0; i < 100 && !firstResponse; i++) await new Promise((r) => setTimeout(r, 50));
      if (firstResponse) {
        await route
          .fulfill({ status: firstResponse.status, contentType: "application/json", body: firstResponse.body })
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
      state.status = resp.status();
      try {
        state.body = JSON.parse(body);
      } catch {
        state.body = {};
      }
      await route.fulfill({ status: resp.status(), contentType: "application/json", body });
    } catch {
      // navigation cancelled the route after the body was captured — fine.
    }
  });
  return state;
}

async function finishCheckoutCapture(
  page: Page,
  state: { body?: { data?: { paymentId?: string; checkoutUrl?: string } }; status: number }
): Promise<string> {
  await expect.poll(() => state.body, { timeout: 30_000 }).toBeTruthy();
  expect(state.status, `checkout should succeed (status ${state.status})`).toBeLessThan(400);
  const paymentId = state.body?.data?.paymentId as string;
  expect(paymentId, "pending payment id captured").toBeTruthy();
  assertCheckoutIsStripe(state.body?.data?.checkoutUrl, state.body);
  await page.unroute(/\/api\/v1\/payments\/checkout/);
  await page.unroute(/checkout\.stripe\.com/);
  return paymentId;
}

/**
 * Close contexts WITHOUT letting a stuck teardown hang the test. A headed page left on
 * the aborted "redirecting to secure checkout" surface can occasionally make
 * `context.close()` hang (no Playwright call log) — bound each close.
 */
async function safeClose(...ctxs: Array<{ close: () => Promise<void> }>): Promise<void> {
  for (const ctx of ctxs) {
    await Promise.race([ctx.close().catch(() => {}), new Promise<void>((r) => setTimeout(r, 15_000))]);
  }
}

/**
 * Launch a FRESH, isolated browser for one cycle, matching the project's headed +
 * slowMo settings. Each cycle gets its own browser PROCESS so the heavy headed
 * rendering of a prior cycle can't degrade/freeze this one (the root cause of the
 * full-timeout hangs on the 2nd cycle). `--disable-gpu` avoids the GPU-compositor
 * stall that freezes headed Chrome mid-render.
 */
async function launchCycleBrowser(): Promise<Browser> {
  const use = test.info().project.use as {
    headless?: boolean;
    launchOptions?: { slowMo?: number };
  };
  return chromium.launch({
    headless: use.headless ?? true, // --headed sets project.use.headless = false
    slowMo: use.launchOptions?.slowMo ?? Number(process.env.E2E_SLOWMO ?? 400),
    args: ["--disable-gpu", "--disable-dev-shm-usage"],
  });
}

/** Deliver the configured payment-failure webhook and return the reason it surfaces. */
async function deliverFailure(
  request: APIRequestContext,
  paymentId: string,
  failVia: FailVia
): Promise<RegExp> {
  if (failVia === "decline") {
    const r = await deliverPaymentFailed(request, { paymentId, reason: "Your card was declined." });
    expect(r.ok(), `decline webhook should be accepted: ${await r.text()}`).toBeTruthy();
    return /card was declined/i;
  }
  const r = await deliverCheckoutExpired(request, { paymentId });
  expect(r.ok(), `expiry webhook should be accepted: ${await r.text()}`).toBeTruthy();
  return /checkout session expired/i;
}

// ════════════════════════════════════════════════════════════════════════════════
// CONSULTATION cycle (GENERAL — booked on an admin-created slot)
// ════════════════════════════════════════════════════════════════════════════════

/** Pick a free, non-overlapping consultation window (the create form rejects overlaps). */
async function pickFreeSlot(request: APIRequestContext): Promise<Slot> {
  const res = await request.get("/api/v1/admin/session-slots");
  const items: Array<{ date: string; startTime: string; endTime: string }> = res.ok()
    ? (await res.json())?.data?.items ?? []
    : [];
  const byDate = new Map<string, Array<[number, number]>>();
  for (const s of items) {
    const day = String(s.date).slice(0, 10);
    const arr = byDate.get(day) ?? [];
    arr.push([toMin(s.startTime), toMin(s.endTime)]);
    byDate.set(day, arr);
  }
  // Stay in the NEAR future (≈2–6 weeks) so the SlotCalendar needs at most 0–2 "Next
  // month" clicks to reach the slot. Far-future windows (months out) force a long click
  // sequence that, rendered repeatedly under --headed + slowMo, degrades the shared
  // Chrome render process across cycles. We still scan for a genuinely free window.
  const WINDOW = 60;
  for (let dayOffset = 12; dayOffset <= 45; dayOffset++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const occupied = byDate.get(dateStr) ?? [];
    for (let start = 0; start + WINDOW <= 24 * 60; start += 15) {
      const end = start + WINDOW;
      if (!occupied.some(([os, oe]) => start < oe && os < end))
        return { date: dateStr, startTime: toHHMM(start), endTime: toHHMM(end) };
    }
  }
  throw new Error("Could not find a free slot window in the next ~6 weeks.");
}

async function findSlotId(request: APIRequestContext, slot: Slot): Promise<string | undefined> {
  const res = await request.get("/api/v1/admin/session-slots");
  if (!res.ok()) return undefined;
  const items: Array<{ id: string; date: string; startTime: string; endTime: string }> =
    (await res.json())?.data?.items ?? [];
  return items.find(
    (s) => s.startTime === slot.startTime && s.endTime === slot.endTime && String(s.date).startsWith(slot.date)
  )?.id;
}

/** Admin: create a one-time consultation slot (1-on-1 or Group) through the UI. */
async function createAdminSlot(admin: Page, slot: Slot, group: boolean): Promise<void> {
  await admin.goto("/admin/sessions");
  await admin.getByRole("tab", { name: /available slots/i }).click();
  await admin.getByRole("button", { name: /add slot/i }).first().click();
  const dialog = admin.getByRole("dialog");
  await expect(dialog.getByText(/create available slot/i)).toBeVisible();
  if (group) {
    await dialog.getByRole("combobox").first().click();
    await admin.getByRole("option", { name: "Group" }).click();
  }
  await dialog.locator("#slot-date").fill(slot.date);
  await dialog.locator("#slot-start").fill(slot.startTime);
  await dialog.locator("#slot-end").fill(slot.endTime);
  await expect(dialog.getByText(/this time overlaps with an existing slot/i)).toHaveCount(0);
  const createBtn = dialog.getByRole("button", { name: /^create slot$/i });
  for (let attempt = 1; attempt <= 3; attempt++) {
    await createBtn.click();
    const closed = await dialog.waitFor({ state: "hidden", timeout: 15_000 }).then(() => true).catch(() => false);
    if (closed) break;
    if (attempt === 3) throw new Error("Create Slot dialog did not close after 3 attempts.");
    await admin.waitForTimeout(2_000);
  }
}

/** POST the consultation checkout directly — the RIVAL whose attempt must be blocked. */
function postConsultCheckout(request: APIRequestContext, slot: Slot, slotId: string, group: boolean) {
  const sessionType = group ? "GROUP" : "ONE_ON_ONE";
  return request.post("/api/v1/payments/checkout", {
    data: {
      pricing: { kind: "GENERAL", sessionType, hours: 1 },
      booking: {
        kind: "SESSION_REQUEST",
        payload: {
          preferredDate: slot.date,
          preferredTime: slot.startTime,
          sessionType,
          sessionCategory: "GENERAL",
          slotId,
          hoursBooked: 1,
          participantEmails: group ? ["e2e-rival-participant@example.com"] : [],
        },
      },
    },
  });
}

/** Learner: book a consultation through the REAL UI up to the payment step (PAYMENT_PENDING). */
async function bookConsultViaUI(learner: Page, slot: Slot, group: boolean, participantEmail?: string): Promise<string> {
  await learner.goto("/sessions/request");
  await learner.locator('label[for="cat-general"]').click();
  await learner.locator(group ? 'label[for="type-group"]' : 'label[for="type-one-on-one"]').click();
  await learner.getByRole("button", { name: /continue to slot selection/i }).click();

  await expect(learner.getByRole("button", { name: "Next month" })).toBeVisible({ timeout: 15_000 });
  const header = learner.getByText(monthLabel(slot.date), { exact: true });
  for (let i = 0; i < 14 && !(await header.isVisible()); i++) {
    await learner.getByRole("button", { name: "Next month" }).click();
    await learner.waitForTimeout(150);
  }
  await expect(header).toBeVisible({ timeout: 10_000 });

  const dateHeading = learner.getByRole("heading", {
    level: 4,
    name: new RegExp(escapeRegex(longDate(slot.date))),
  });
  await expect(dateHeading).toBeVisible({ timeout: 10_000 });
  await dateHeading
    .locator("xpath=following-sibling::div//button")
    .filter({ hasText: new RegExp(escapeRegex(slot.startTime) + "\\s*[–-]") })
    .first()
    .click();
  await expect(learner.getByText(/duration:/i)).toBeVisible({ timeout: 10_000 });

  if (group) {
    await learner.getByRole("button", { name: /hold this slot & continue/i }).click();
    const participantInput = learner.getByPlaceholder("participant@email.com").first();
    await expect(participantInput).toBeVisible({ timeout: 15_000 });
    await participantInput.fill(participantEmail ?? "e2e-group-participant@example.com");
    const cap = await armCheckoutCapture(learner);
    await learner.getByRole("button", { name: /proceed to secure payment/i }).click();
    return finishCheckoutCapture(learner, cap);
  }
  const cap = await armCheckoutCapture(learner);
  await learner.getByRole("button", { name: /hold this slot & continue/i }).click();
  return finishCheckoutCapture(learner, cap);
}

/**
 * Consultation slot-hold cycle (1-on-1 / group): admin makes a slot, learner books it
 * (visible) → held; a rival is blocked at checkout (409) AND the held slot disappears
 * from other learners' available-slots feed; the payment fails (expiry or decline) →
 * freed + REJECTED, no refund (shown on /payments); learner re-books (visible) + pays.
 */
export async function runConsultationCycle(
  opts: { group: boolean; failVia: FailVia; label: string }
): Promise<void> {
  const browser = await launchCycleBrowser();
  const adminCtx = await browser.newContext({ storageState: ADMIN_STATE });
  const learnerCtx = await browser.newContext({ storageState: LEARNER_STATE });
  const admin = await adminCtx.newPage();
  const learner = await learnerCtx.newPage();
  const sessionType = opts.group ? "GROUP" : "ONE_ON_ONE";

  const slot = await pickFreeSlot(adminCtx.request);
  let slotId: string | undefined;
  const paymentIds: string[] = [];
  const runLabel = `${opts.label} ${Date.now()}`;

  try {
    await createAdminSlot(admin, slot, opts.group);
    slotId = await findSlotId(adminCtx.request, slot);
    expect(slotId, "newly created slot should be findable via the admin API").toBeTruthy();

    // Learner books it (UI) → held BEFORE any payment.
    const learnerPaymentId = await bookConsultViaUI(learner, slot, opts.group);
    paymentIds.push(learnerPaymentId);
    const held = await getPaymentLifecycle(learnerPaymentId);
    expect(held.sessionStatuses, "checkout created a PAYMENT_PENDING session").toContain("PAYMENT_PENDING");
    expect(held.activeSessions, "the pending session holds the slot").toBe(1);
    expect(await countActiveSlotSessions(slotId!), "exactly one active session on the slot").toBe(1);

    // G3: a rival is blocked two ways — (a) the held slot is no longer offered in the
    // available-slots feed the booking calendar reads (so a rival's UI can't show it),
    // and (b) a direct checkout for the slot is rejected at checkout (409) before any
    // charge (the server-side race protection).
    const availRes = await learnerCtx.request.get(`/api/v1/session-slots?sessionType=${sessionType}`);
    const available: Array<{ id: string }> = (await availRes.json())?.data ?? [];
    expect(
      available.some((s) => s.id === slotId),
      "the held slot is hidden from other learners' booking calendar"
    ).toBe(false);

    const learnerAmount = await getPaymentAmount(learnerPaymentId);
    const rivalRes = await postConsultCheckout(adminCtx.request, slot, slotId!, opts.group);
    expect(
      rivalRes.status(),
      `rival checkout must be blocked with 409 (slot held), got ${rivalRes.status()}: ${await rivalRes.text()}`
    ).toBe(409);
    expect(await countActiveSlotSessions(slotId!), "rival did not get a session on the slot").toBe(1);

    paymentIds.push(
      ...(await findStrandedGatewayPayments({
        amount: learnerAmount?.amount ?? 0,
        currency: learnerAmount?.currency ?? "gbp",
        excludeIds: paymentIds,
      }))
    );

    // Payment fails (expiry OR declined card) → released, REJECTED, no refund.
    const failReasonRe = await deliverFailure(learnerCtx.request, learnerPaymentId, opts.failVia);
    await expect
      .poll(async () => (await getPaymentLifecycle(learnerPaymentId)).status, { timeout: 15_000 })
      .toBe("REJECTED");
    const afterFail = await getPaymentLifecycle(learnerPaymentId);
    expect(afterFail.refundCount, "a failed payment is NOT refunded (no auto-refund)").toBe(0);
    expect(afterFail.activeSessions, "the held session was released").toBe(0);
    expect(afterFail.sessionStatuses, "the released session is cancelled").toContain("CANCELLED");
    expect(await countActiveSlotSessions(slotId!), "the slot is free again").toBe(0);

    // Visible: the failed attempt surfaces in the learner's payment history.
    await learner.goto("/payments");
    await expect(learner.getByText(failReasonRe).first()).toBeVisible({ timeout: 15_000 });

    // Learner starts over on the freed slot (UI) and pays.
    const rebookPaymentId = await bookConsultViaUI(learner, slot, opts.group);
    paymentIds.push(rebookPaymentId);
    expect(await countActiveSlotSessions(slotId!), "the re-booking holds the slot again").toBe(1);

    const rebookAmount = await getPaymentAmount(rebookPaymentId);
    const minor = Math.round((rebookAmount?.amount ?? 0) * 100);
    const realIntentId = await createTestCharge(minor, rebookAmount?.currency ?? "gbp");
    const paidWebhook = await deliverCheckoutCompleted(learnerCtx.request, {
      paymentId: rebookPaymentId,
      paymentIntentId: realIntentId,
      amountMinor: minor,
      currency: rebookAmount?.currency ?? "gbp",
    });
    expect(paidWebhook.ok(), `paid webhook should be accepted: ${await paidWebhook.text()}`).toBeTruthy();

    await expect
      .poll(async () => (await getPaymentLifecycle(rebookPaymentId)).status, { timeout: 15_000 })
      .toBe("APPROVED");
    const recovered = await getPaymentLifecycle(rebookPaymentId);
    expect(recovered.sessionStatuses, "the paid re-booking is a live consultation request").toContain("PENDING");
    expect(recovered.activeSessions, "the re-booked session holds the slot").toBe(1);
    expect(recovered.refundCount, "the successful re-booking is never refunded").toBe(0);
    expect(await countActiveSlotSessions(slotId!), "exactly one active session holds the slot").toBe(1);
  } finally {
    let sid = slotId;
    if (!sid) {
      try {
        sid = await findSlotId(adminCtx.request, slot);
      } catch {
        // best-effort
      }
    }
    recordFlowArtifact({ kind: "refund", slotIds: sid ? [sid] : [], paymentIds, title: runLabel });
    console.log(`\n[kept] Slot-hold flow data left in the dev DB — "${runLabel}".\n       Remove it with: pnpm test:e2e:flow:cleanup\n`);
    await safeClose(adminCtx, learnerCtx);
    await safeClose(browser);
  }
}

// ════════════════════════════════════════════════════════════════════════════════
// PROGRAMME cycle (PROGRAM — booked on a tutor's availability, paid upfront)
// ════════════════════════════════════════════════════════════════════════════════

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
  const WINDOW = 240;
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
      if (!occupied.some(([os, oe]) => start < oe && os < end))
        return { date: dateStr, start: toHHMM(start), end: toHHMM(end) };
    }
  }
  throw new Error("Could not find a free 4h tutor window in the next ~3 weeks.");
}

async function addTutorAvailability(tutor: Page, win: FreeWindow): Promise<string> {
  await tutor.goto("/tutor/availability");
  await tutor.getByRole("button", { name: /add availability/i }).click();
  const dlg = tutor.getByRole("dialog");
  await expect(dlg.getByRole("heading", { name: "Add Availability" })).toBeVisible();
  await dlg.getByRole("button", { name: /specific date/i }).click();
  await dlg.locator('input[type="date"]').fill(win.date);
  await dlg.locator('input[type="time"]').first().fill(win.start);
  await dlg.locator('input[type="time"]').nth(1).fill(win.end);
  const respP = tutor.waitForResponse(
    (r) => r.url().includes("/api/v1/tutor/availability") && r.request().method() === "POST",
    { timeout: 15_000 }
  );
  await dlg.getByRole("button", { name: /^add availability$/i }).click();
  const resp = await respP;
  expect(resp.ok(), `availability create should succeed: ${await resp.text()}`).toBeTruthy();
  const id = (await resp.json())?.data?.availability?.id as string;
  expect(id, "availability id captured").toBeTruthy();
  return id;
}

async function createCourse(
  admin: Page,
  courseTitle: string,
  group: boolean
): Promise<{ programmeId: string; categoryId: string }> {
  const category = await createAdminCategory(admin);
  await admin.goto("/admin/programmes");
  await admin.getByRole("button", { name: /^add course$/i }).click();
  const dlg = admin.getByRole("dialog");
  await expect(dlg.getByText("Create Course")).toBeVisible();
  await dlg.locator("#title").fill(courseTitle);
  await dlg.locator("#description").fill("End-to-end automated course for the slot-hold flow.");
  await selectCourseCategory(admin, category.title);
  if (group) {
    await dlg.locator("label").filter({ hasText: /^Group Live$/ }).click();
    await dlg.locator("#groupLiveHourlyRate").fill("20");
    await dlg.locator('input[name="groupLiveSessionDuration"]').fill("2");
    await dlg.locator("#maxGroupParticipants").fill("5");
  } else {
    await dlg.locator("label").filter({ hasText: /^Live$/ }).click();
    await dlg.locator("#liveHourlyRate").fill("20");
    await dlg.locator('input[name="liveSessionDuration"]').fill("2");
  }
  const respP = admin.waitForResponse(
    (r) => r.url().includes("/api/v1/programmes") && r.request().method() === "POST",
    { timeout: 15_000 }
  );
  await dlg.getByRole("button", { name: /^create programme$/i }).click();
  const resp = await respP;
  expect(resp.ok(), `course create should succeed: ${await resp.text()}`).toBeTruthy();
  const programmeId = (await resp.json())?.data?.id as string;
  expect(programmeId, "programme id captured").toBeTruthy();
  await expect(dlg).toBeHidden({ timeout: 10_000 });
  return { programmeId, categoryId: category.id };
}

async function assignTutor(admin: Page, courseTitle: string, tutorEmail: string): Promise<void> {
  await admin.goto("/admin/tutor-assignments");
  await admin.getByRole("button", { name: /assign tutor/i }).first().click();
  const dlg = admin.getByRole("dialog");
  await expect(dlg.getByText("Assign Tutors to Course")).toBeVisible();
  await dlg.getByRole("combobox").filter({ hasText: /select tutors/i }).click();
  const tutorSearch = admin.getByPlaceholder("Search tutors...");
  await expect(tutorSearch).toBeVisible({ timeout: 10_000 });
  await tutorSearch.fill(tutorEmail);
  await admin.getByRole("option").filter({ hasText: tutorEmail }).first().click();
  await admin.keyboard.press("Escape");
  await dlg.getByRole("combobox").filter({ hasText: /select a course/i }).click();
  const courseSearch = admin.getByPlaceholder("Search courses...");
  await expect(courseSearch).toBeVisible({ timeout: 10_000 });
  await courseSearch.fill(courseTitle);
  await admin.getByRole("option").filter({ hasText: courseTitle }).first().click();
  const respP = admin.waitForResponse(
    (r) => r.url().includes("/api/v1/admin/tutor-assignments") && r.request().method() === "POST",
    { timeout: 15_000 }
  );
  await dlg.getByRole("button", { name: /^assign tutor$/i }).click();
  const resp = await respP;
  expect(resp.ok(), `assignment should succeed: ${await resp.text()}`).toBeTruthy();
}

/** /sessions/book ScheduleStep: expand the date row and add the first free `hours` slot. */
async function bookFirstFreeSlot(learner: Page, dateStr: string, hours: number) {
  const dateRow = learner.getByRole("button", { name: new RegExp(dateStr) }).first();
  await expect(dateRow).toBeVisible({ timeout: 15_000 });
  await dateRow.click();
  await expect(learner.getByText(/start time/i).first()).toBeVisible({ timeout: 10_000 });
  await learner.getByRole("button", { name: /(AM|PM)\s*$/ }).first().click();
  await learner.getByRole("button", { name: new RegExp(`^${hours}h$`) }).first().click();
  await learner.getByRole("button", { name: new RegExp(`^Add ${hours}h from`) }).click();
  await expect(learner.getByText(/selected sessions/i)).toBeVisible({ timeout: 10_000 });
}

/** /sessions/request TutorAvailabilityCalendar: pick a `hours`-long group slot. */
async function bookGroupSlot(learner: Page, win: FreeWindow, hours: number) {
  const dateRow = learner.getByRole("button", { name: new RegExp(escapeRegex(longDate(win.date))) }).first();
  const monthHeader = learner.getByText(monthLabel(win.date), { exact: true });
  await expect(learner.getByRole("button", { name: "Next month" })).toBeVisible({ timeout: 15_000 });
  for (let i = 0; i < 14; i++) {
    if (await monthHeader.isVisible().catch(() => false)) break;
    await learner.getByRole("button", { name: "Next month" }).click();
    await learner.waitForTimeout(250);
  }
  await expect(monthHeader).toBeVisible({ timeout: 10_000 });
  await expect(dateRow).toBeVisible({ timeout: 10_000 });
  await dateRow.click();
  await expect(learner.getByText(/select start time/i).first()).toBeVisible({ timeout: 10_000 });
  await learner.getByRole("button", { name: /^\d{1,2}:\d{2}\s(AM|PM)$/ }).first().click();
  await learner.getByRole("button", { name: new RegExp(`^${hours}h$`) }).first().click();
  await expect(learner.getByText(/\dh selected/i).first()).toBeVisible({ timeout: 10_000 });
}

/** Learner: book the programme's first session through the REAL UI → PAYMENT_PENDING (no pay). */
async function bookProgrammeViaUI(
  learner: Page,
  opts: { group: boolean; courseTitle: string; tutorEmail: string; win: FreeWindow; participantEmail: string }
): Promise<string> {
  if (opts.group) {
    await learner.goto("/sessions/request");
    await learner.locator('label[for="cat-program"]').click();
    await learner.locator('label[for="type-group"]').click();
    await learner.getByRole("combobox").filter({ hasText: /choose a course/i }).click();
    await learner.getByPlaceholder("Search courses...").fill(opts.courseTitle);
    await learner.getByRole("option").filter({ hasText: opts.courseTitle }).first().click();
    await learner.getByRole("button", { name: /continue to slot selection/i }).click();
    await bookGroupSlot(learner, opts.win, 1);
    await learner.getByRole("button", { name: /continue to payment/i }).click();
    await learner.getByPlaceholder("participant@email.com").first().fill(opts.participantEmail);
    const cap = await armCheckoutCapture(learner);
    await learner.getByRole("button", { name: /proceed to secure payment/i }).click();
    return finishCheckoutCapture(learner, cap);
  }
  await learner.goto("/sessions/book");
  await learner.getByRole("combobox").filter({ hasText: /choose a programme/i }).click();
  await learner.getByPlaceholder("Search courses...").fill(opts.courseTitle);
  await learner.getByRole("option").filter({ hasText: opts.courseTitle }).first().click();
  await learner.getByRole("button", { name: /continue to tutor selection/i }).click();
  await learner.locator("label").filter({ hasText: opts.tutorEmail }).click();
  await learner.getByRole("button", { name: /continue to schedule/i }).click();
  await bookFirstFreeSlot(learner, opts.win.date, 1);
  const cap = await armCheckoutCapture(learner);
  await learner.getByRole("button", { name: /continue to payment/i }).click();
  return finishCheckoutCapture(learner, cap);
}

/**
 * Attempt a REMAINING-HOURS booking on the same endpoint the real UI uses for it:
 *   • 1-on-1 → POST /api/v1/bookings  (createProgrammeBooking)
 *   • group  → POST /api/v1/sessions  (createSessionRequest, no paymentId)
 * Both reject (4xx) until an APPROVED payment + enrolment exist, then succeed.
 */
function attemptRemainingHours(
  request: APIRequestContext,
  opts: { group: boolean; programmeId: string; tutorId: string; win: FreeWindow; time: string; participantEmail: string }
) {
  if (opts.group) {
    return request.post("/api/v1/sessions", {
      data: {
        sessionType: "GROUP",
        preferredDate: opts.win.date,
        preferredTime: opts.time,
        sessionCategory: "PROGRAM",
        programmeId: opts.programmeId,
        preferredTutorId: opts.tutorId,
        hoursBooked: 1,
        participantEmails: [opts.participantEmail],
      },
    });
  }
  return request.post("/api/v1/bookings", {
    data: {
      programmeId: opts.programmeId,
      tutorId: opts.tutorId,
      sessions: [
        { date: opts.win.date, startTime: opts.time, endTime: toHHMM(toMin(opts.time) + 60), hours: 1 },
      ],
      bookingType: "SINGLE_SESSION",
    },
  });
}

/**
 * Programme slot-hold cycle (1-on-1 / group). Course + tutor setup, learner books
 * (visible) → held; proves (A) the tutor slot is held [booked-slots feed] and (B) a
 * remaining-hours booking on the REAL endpoint is blocked while the payment is pending;
 * the payment fails (expiry/decline) → freed, REJECTED, no refund; re-book (visible) +
 * pay → enrolment created and the same remaining-hours booking now succeeds.
 */
export async function runProgrammeCycle(
  opts: { group: boolean; failVia: FailVia; label: string }
): Promise<void> {
  const browser = await launchCycleBrowser();
  const adminCtx = await browser.newContext({ storageState: ADMIN_STATE });
  const tutorCtx = await browser.newContext({ storageState: TUTOR_STATE });
  const learnerCtx = await browser.newContext({ storageState: LEARNER_STATE });
  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();
  const learner = await learnerCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const participantEmail = "e2e-prog-participant@example.com";
  const courseTitle = `${opts.label} ${Date.now()}`;

  let programmeId: string | undefined;
  let categoryId: string | undefined;
  let availabilityId: string | undefined;

  try {
    const win = await pickFreeTutorWindow(tutorCtx.request);
    availabilityId = await addTutorAvailability(tutor, win);
    ({ programmeId, categoryId } = await createCourse(admin, courseTitle, opts.group));
    await assignTutor(admin, courseTitle, tutorEmail);
    const tutorId = (await getUserIdByEmail(tutorEmail))!;
    expect(tutorId, "tutor id resolved").toBeTruthy();
    // A free time for the remaining-hours attempts (the booked slot takes win.start).
    const otherTime = toHHMM(toMin(win.start) + 120);

    // Learner books the first session (UI) → held BEFORE any payment.
    const learnerPaymentId = await bookProgrammeViaUI(learner, {
      group: opts.group,
      courseTitle,
      tutorEmail,
      win,
      participantEmail,
    });
    await expect
      .poll(async () => (await getLatestProgrammeSession(programmeId!))?.status, { timeout: 15_000 })
      .toBe("PAYMENT_PENDING");
    const heldSession = (await getLatestProgrammeSession(programmeId!))!;
    const heldTime = heldSession.preferredTime!;
    expect((await getPaymentLifecycle(learnerPaymentId)).activeSessions).toBe(1);

    // The tutor's booked-slots feed (read by a rival's schedule step to gray out taken
    // times) reports the held slot — only because the PAYMENT_PENDING session now carries
    // the tutor; it ignores the short-lived temp hold, so it flips back once released.
    const tutorBooksHeldSlot = async (): Promise<boolean> => {
      const res = await adminCtx.request.get(`/api/v1/tutors/${tutorId}/availability/booked-slots?startDate=${win.date}`);
      const slots: Array<{ preferredDate: string; preferredTime: string }> = (await res.json())?.data?.bookedSlots ?? [];
      return slots.some((s) => String(s.preferredDate).slice(0, 10) === win.date && s.preferredTime === heldTime);
    };

    // Guarantee A — the tutor slot is held while the payment is pending.
    expect(await tutorBooksHeldSlot(), "the held session occupies the tutor's slot").toBe(true);

    // Guarantee B — no enrolment yet, and a remaining-hours booking on the REAL endpoint
    // (1-on-1 → /bookings, group → /sessions) is rejected while the payment is pending.
    expect(
      (await getProgrammeFlowOutcome(programmeId!)).enrollmentHoursBooked,
      "no enrolment exists while payment is pending"
    ).toBeNull();
    const blocked = await attemptRemainingHours(learnerCtx.request, {
      group: opts.group,
      programmeId: programmeId!,
      tutorId,
      win,
      time: otherTime,
      participantEmail,
    });
    expect(
      blocked.status(),
      `booking remaining hours before payment must be blocked, got ${blocked.status()}: ${await blocked.text()}`
    ).toBe(400);

    // Payment fails (expiry/decline) → released, REJECTED, no refund.
    const failReasonRe = await deliverFailure(learnerCtx.request, learnerPaymentId, opts.failVia);
    await expect.poll(async () => await getSessionStatus(heldSession.id), { timeout: 15_000 }).toBe("CANCELLED");
    const afterFail = await getPaymentLifecycle(learnerPaymentId);
    expect(afterFail.status, "payment rejected").toBe("REJECTED");
    expect(afterFail.refundCount, "no auto-refund").toBe(0);
    expect(
      (await getProgrammeFlowOutcome(programmeId!)).enrollmentHoursBooked,
      "still no enrolment after a failed payment"
    ).toBeNull();
    expect(await tutorBooksHeldSlot(), "the tutor's slot is released after the failed payment").toBe(false);

    // Visible: the failed attempt surfaces in the learner's payment history.
    await learner.goto("/payments");
    await expect(learner.getByText(failReasonRe).first()).toBeVisible({ timeout: 15_000 });

    // Re-book the freed slot (UI) and pay.
    const rebookPaymentId = await bookProgrammeViaUI(learner, {
      group: opts.group,
      courseTitle,
      tutorEmail,
      win,
      participantEmail,
    });
    const rebookAmount = await getPaymentAmount(rebookPaymentId);
    const minor = Math.round((rebookAmount?.amount ?? 0) * 100);
    const realIntentId = await createTestCharge(minor, rebookAmount?.currency ?? "gbp");
    const paidWebhook = await deliverCheckoutCompleted(learnerCtx.request, {
      paymentId: rebookPaymentId,
      paymentIntentId: realIntentId,
      amountMinor: minor,
      currency: rebookAmount?.currency ?? "gbp",
    });
    expect(paidWebhook.ok(), `paid webhook should be accepted: ${await paidWebhook.text()}`).toBeTruthy();
    await expect
      .poll(async () => (await getPaymentLifecycle(rebookPaymentId)).status, { timeout: 15_000 })
      .toBe("APPROVED");
    await expect
      .poll(async () => (await getProgrammeFlowOutcome(programmeId!)).tutorReviewSessions, { timeout: 15_000 })
      .toBe(1);

    // Guarantee B unlocked — enrolment now exists, and the SAME remaining-hours booking
    // that was blocked before payment now succeeds.
    expect(
      (await getProgrammeFlowOutcome(programmeId!)).enrollmentHoursBooked,
      "enrolment created on payment success"
    ).toBeGreaterThan(0);
    const allowed = await attemptRemainingHours(learnerCtx.request, {
      group: opts.group,
      programmeId: programmeId!,
      tutorId,
      win,
      time: otherTime,
      participantEmail,
    });
    expect(
      allowed.ok(),
      `booking remaining hours after payment should succeed, got ${allowed.status()}: ${await allowed.text()}`
    ).toBeTruthy();
  } finally {
    recordFlowArtifact({ kind: "programme", programmeId, categoryId, availabilityId, title: courseTitle });
    console.log(`\n[kept] Programme slot-hold flow data left in the dev DB — course "${courseTitle}".\n       Remove it with: pnpm test:e2e:flow:cleanup\n`);
    await safeClose(adminCtx, tutorCtx, learnerCtx);
    await safeClose(browser);
  }
}

// ── Reusable booking-setup helpers for the refund flows (e2e/helpers/refunds.ts) ──
// These build a paid booking through the real UI so the refund specs exercise the same
// production booking path; the refund itself is then driven through the admin UI there.
export {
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
};
export type { Slot, FreeWindow };
