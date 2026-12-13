import { expect, type APIRequestContext, type Page } from "@playwright/test";

import { getPaymentAmount } from "./db-cleanup";
import { createTestCharge, deliverCheckoutCompleted } from "./stripe-webhook";
import {
  GBP,
  LKR,
  assertCheckoutIsStripe,
  assertPaymentSuccessPage,
  devCountry,
  pad,
  toHHMM,
  toMin,
  type FreeWindow,
} from "./region-pricing";

// Shared steps for the region-based CONSULTATION pricing flows
// (consultation-region-pricing.flow.spec.ts + consultation-group-region-pricing.flow.spec.ts).
//
// Unlike programmes, consultation pricing is GLOBAL — configured in Admin → Session
// Management (Settings) and stored in SystemConfig. The server resolves the currency
// from the learner's geo (NEXT_PUBLIC_DEV_COUNTRY) exactly like programme pricing:
// LK → LKR when an LKR rate is configured, otherwise the default GBP. The specs DON'T
// touch env vars — flip NEXT_PUBLIC_DEV_COUNTRY (and restart the dev server) between
// LK and UK runs.
//
// Consultations book onto ADMIN-created slots (no tutor needed for the pricing check),
// so these flows need only the admin + learner actors.

export { FreeWindow };

const SYSTEM_TZ =
  process.env.NEXT_PUBLIC_SYSTEM_TIMEZONE ?? process.env.SYSTEM_TIMEZONE ?? "Europe/London";

// Slots are 1 hour, and a consultation always costs rate × the full slot window, so the
// configured hourly rate IS the per-booking amount. The admin configures the rates in
// Session Management manually (the specs only READ them) — flip a rate / geo between runs
// to exercise Scenario A (LKR + GBP) vs Scenario B (GBP only / fallback).
export const SLOT_HOURS = 1;

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

export interface ConsultationRates {
  gbpRate: number | null;
  lkrRate: number | null;
  groupGbpRate: number | null;
  groupLkrRate: number | null;
  generalGroupMaxParticipants: number | null;
}

/**
 * Read the CURRENT Session Management rates the admin configured (the same values the
 * Settings tab shows). The specs derive their expectations from these rather than
 * setting them, so flipping a rate manually switches Scenario A ↔ B without a code change.
 */
export async function fetchConsultationRates(
  adminRequest: APIRequestContext
): Promise<ConsultationRates> {
  const res = await adminRequest.get("/api/v1/admin/session-rates");
  expect(res.ok(), `session-rates fetch should succeed: ${await res.text()}`).toBeTruthy();
  return (await res.json()).data as ConsultationRates;
}

/**
 * The currency + amount the server should resolve for a consultation THIS run, derived
 * from the configured rates + the current geo — mirroring resolveGeneralPrice in
 * services/checkout-pricing.service.ts. Group rates fall back to the 1-on-1 rates when
 * unset. For an LK learner a CONFIGURED LKR rate is authoritative — including 0, which
 * means a FREE session; only an UNCONFIGURED LKR rate (null) falls back to the GBP
 * default. A 0 GBP rate is likewise free.
 */
export function expectedConsultationPrice(
  sessionType: "ONE_ON_ONE" | "GROUP",
  rates: ConsultationRates
): { currency: "LKR" | "GBP"; amount: number } {
  const isGroup = sessionType === "GROUP";
  const effLkr = isGroup ? (rates.groupLkrRate ?? rates.lkrRate) : rates.lkrRate; // number | null
  const effGbp = (isGroup ? (rates.groupGbpRate ?? rates.gbpRate) : rates.gbpRate) ?? 0;

  if (devCountry() === "LK" && effLkr != null) {
    return { currency: LKR, amount: Math.max(0, effLkr) * SLOT_HOURS };
  }
  return { currency: GBP, amount: Math.max(0, effGbp) * SLOT_HOURS };
}

/**
 * Pick a Specific-Date window inside the booking horizon where no existing admin slot
 * of `sessionType` sits, so the 1h slot create succeeds and the slot is unambiguous to
 * pick in the learner's calendar. No tutor availability is needed — consultations book
 * straight onto admin slots.
 */
export async function pickFreeConsultationWindow(
  adminReq: APIRequestContext,
  sessionType: "ONE_ON_ONE" | "GROUP"
): Promise<FreeWindow> {
  const aRes = await adminReq.get("/api/v1/admin/session-slots");
  const aslots: Array<{ date: string; startTime: string; endTime: string; sessionType: string }> =
    aRes.ok() ? (await aRes.json())?.data?.items ?? [] : [];

  const WINDOW = 120; // minutes — a 1h slot with a 1h cushion
  for (let dayOffset = 8; dayOffset <= 21; dayOffset++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const occupied: Array<[number, number]> = [];
    for (const s of aslots) {
      if (s.sessionType !== sessionType) continue;
      if (String(s.date ?? "").slice(0, 10) !== dateStr) continue;
      occupied.push([toMin(s.startTime), toMin(s.endTime)]);
    }

    for (let start = 8 * 60; start + WINDOW <= 18 * 60; start += 60) {
      const end = start + WINDOW;
      const clash = occupied.some(([os, oe]) => start < oe && os < end);
      if (!clash) return { date: dateStr, start: toHHMM(start), end: toHHMM(end) };
    }
  }
  throw new Error("Could not find a free consultation window in the next ~3 weeks.");
}

/** Admin: create a one-time 1h admin slot (1-on-1 or GROUP) through the UI; returns its id. */
export async function createAdminSlot(
  admin: Page,
  win: FreeWindow,
  sessionType: "ONE_ON_ONE" | "GROUP"
): Promise<string> {
  const start = win.start;
  const end = toHHMM(toMin(win.start) + SLOT_HOURS * 60);

  await admin.goto("/admin/sessions");
  await admin.getByRole("tab", { name: /available slots/i }).click();
  await admin.getByRole("button", { name: /add slot/i }).first().click();

  const dlg = admin.getByRole("dialog");
  await expect(dlg.getByText("Create Available Slot")).toBeVisible({ timeout: 10_000 });

  if (sessionType === "GROUP") {
    // Switch the Session Type select (defaults to 1-on-1) to Group.
    await dlg.getByRole("combobox").first().click();
    await admin.getByRole("option", { name: "Group" }).click();
  }

  // "One-time" tab is the default.
  await dlg.locator("#slot-date").fill(win.date);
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

/** Navigate the learner's slot calendar to the window's month and pick the slot by start time. */
async function selectSlot(learner: Page, win: FreeWindow): Promise<void> {
  await expect(learner.getByRole("button", { name: "Next month" })).toBeVisible({ timeout: 15_000 });
  const header = learner.getByText(monthLabel(win.date), { exact: true });
  for (let i = 0; i < 6 && !(await header.isVisible()); i++) {
    await learner.getByRole("button", { name: "Next month" }).click();
  }
  await expect(header).toBeVisible({ timeout: 10_000 });

  const dateHeading = learner.getByRole("heading", {
    level: 4,
    name: new RegExp(escapeRegex(longDate(win.date))),
  });
  await expect(dateHeading).toBeVisible({ timeout: 10_000 });
  // Match the slot by its START time (the time before the dash) — adjacent slots share
  // a boundary time, so a plain hasText could match the wrong one.
  await dateHeading
    .locator("xpath=following-sibling::div//button")
    .filter({ hasText: new RegExp(escapeRegex(win.start) + "\\s*[–-]") })
    .first()
    .click();

  await expect(learner.getByText(/duration:/i)).toBeVisible({ timeout: 10_000 });
}

/**
 * Assert the slot step's Fee line shows the expected region currency + amount — the
 * "learner sees the price" surface. LK with a configured LKR rate shows "LKR 200.00";
 * otherwise the default "£2.00".
 */
export async function assertConsultationFee(
  learner: Page,
  expected: { currency: "LKR" | "GBP"; amount: number }
): Promise<void> {
  // Anchor on the "Fee:" line so a generic "Free" (e.g. the "Free Assessment" nav link)
  // can't satisfy it. A £0 / LKR 0 session renders as "Free" rather than a zero amount.
  const value = expected.amount.toFixed(2);
  const re =
    expected.amount <= 0
      ? /Fee:\s*Free/
      : expected.currency === LKR
        ? new RegExp(`Fee:\\s*LKR\\s*${escapeRegex(value)}`)
        : new RegExp(`Fee:\\s*£${escapeRegex(value)}`);
  await expect(learner.getByText(re).first()).toBeVisible({ timeout: 10_000 });
}

/**
 * Arm the Stripe bridge BEFORE the action that triggers checkout, then return a waiter
 * that resolves the captured paymentId. Arming up front (awaited) avoids a race where
 * the checkout fires before the routes are registered. The 1-on-1 gateway step auto-fires
 * checkout on mount (and React strict mode fires it twice — replay the first response to
 * the duplicate); the group step fires once on the "proceed" click. For a FREE (£0)
 * booking the server returns a non-Stripe success URL, but the checkout call + paymentId
 * are captured the same way.
 */
async function armCheckoutCapture(learner: Page): Promise<() => Promise<string>> {
  await learner.route(/checkout\.stripe\.com/, (route) => route.abort().catch(() => {}));
  let checkoutBody: { data?: { paymentId?: string; checkoutUrl?: string } } | undefined;
  let checkoutStatus = 0;
  let captured = false;
  let firstResponse: { status: number; body: string } | null = null;
  await learner.route(/\/api\/v1\/payments\/checkout/, async (route) => {
    if (captured) {
      for (let i = 0; i < 100 && !firstResponse; i++) await new Promise((r) => setTimeout(r, 50));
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

  return async function waitForPaymentId(): Promise<string> {
    await expect.poll(() => checkoutBody, { timeout: 30_000 }).toBeTruthy();
    expect(
      checkoutStatus,
      `checkout should succeed (status ${checkoutStatus}): ${JSON.stringify(checkoutBody)}`
    ).toBeLessThan(400);
    const paymentId = checkoutBody?.data?.paymentId as string;
    expect(paymentId, "pending payment id captured").toBeTruthy();
    // #1: a paid checkout must hand back a real Stripe-hosted Checkout URL.
    assertCheckoutIsStripe(checkoutBody?.data?.checkoutUrl, checkoutBody);

    await learner.unroute(/\/api\/v1\/payments\/checkout/);
    await learner.unroute(/checkout\.stripe\.com/);
    return paymentId;
  };
}

/** Fill the group participant inputs and (optionally) assert the configured cap. */
async function fillParticipants(learner: Page, participants: string[], assertMaxAt?: number) {
  const firstInput = learner.getByPlaceholder("participant@email.com").first();
  await expect(firstInput).toBeVisible({ timeout: 15_000 });
  await firstInput.fill(participants[0]);
  for (let i = 1; i < participants.length; i++) {
    await learner.getByRole("button", { name: /add another participant/i }).click();
    await learner.getByPlaceholder("participant@email.com").nth(i).fill(participants[i]);
  }
  if (assertMaxAt != null) {
    // With the cap reached, the app hides "Add another participant" and shows the notice.
    await expect(
      learner.getByText(new RegExp(`Maximum of ${assertMaxAt} participant`, "i"))
    ).toBeVisible({ timeout: 10_000 });
    await expect(learner.getByRole("button", { name: /add another participant/i })).toHaveCount(0);
  }
}

/** Wait for the POST response to an exact API pathname (ignoring query string). */
function waitForPostResponse(learner: Page, pathname: string, timeout = 25_000) {
  return learner.waitForResponse(
    (r) => new URL(r.url()).pathname === pathname && r.request().method() === "POST",
    { timeout }
  );
}

/**
 * Hold the slot and then follow whichever path the APP itself takes — exactly as a real
 * learner would — rather than assuming one. The path is read from the app's own UI/network
 * and asserted against `expectFree`, so a divergence (e.g. a free booking that wrongly
 * routes to payment) fails loudly here instead of silently passing:
 *   • FREE  → the ConfirmStep (no payment step): the app auto-creates a £0 payment and the
 *             session request is submitted (real POST /api/v1/sessions).
 *   • PAID  → the gateway payment step: the real POST /api/v1/payments/checkout fires and is
 *             bridged past Stripe's hosted page with a test charge + signed webhook.
 * No core business logic is mocked: every booking decision and API call is the production one.
 */
async function completeBooking(
  learner: Page,
  opts: { isGroup: boolean; participants?: string[]; assertMaxAt?: number; expectFree: boolean }
): Promise<string> {
  const { isGroup, participants = [], assertMaxAt, expectFree } = opts;

  // Arm the paid checkout bridge BEFORE acting (harmless if the app takes the free path).
  const waitForCheckoutPaymentId = await armCheckoutCapture(learner);
  const submitBtn = learner.getByRole("button", { name: /submit session request/i });

  let isFree: boolean;
  if (isGroup) {
    // Both free and paid land on a step with participant inputs; the action button differs:
    // free → ConfirmStep "Submit Session Request"; paid → "Proceed to secure payment".
    const proceedBtn = learner.getByRole("button", { name: /proceed to secure payment/i });
    await learner.getByRole("button", { name: /hold this slot & continue/i }).click();
    await expect(submitBtn.or(proceedBtn)).toBeVisible({ timeout: 20_000 });
    isFree = await submitBtn.isVisible();
  } else {
    // 1-on-1: free → the ConfirmStep submit button appears; paid → checkout auto-fires.
    const checkoutFiredP = learner
      .waitForRequest(
        (r) => /\/api\/v1\/payments\/checkout/.test(r.url()) && r.method() === "POST",
        { timeout: 20_000 }
      )
      .then(() => false)
      .catch(() => null);
    const submitShownP = submitBtn
      .waitFor({ state: "visible", timeout: 20_000 })
      .then(() => true)
      .catch(() => null);
    await learner.getByRole("button", { name: /hold this slot & continue/i }).click();
    const which = await Promise.race([checkoutFiredP, submitShownP]);
    expect(which, "neither the free ConfirmStep nor the paid checkout appeared").not.toBeNull();
    isFree = which === true;
  }

  expect(
    isFree,
    `app took the ${isFree ? "FREE" : "PAID"} path but the configured rate expects ${expectFree ? "FREE" : "PAID"}`
  ).toBe(expectFree);

  if (isFree) {
    // Free path is checkout-free; drop the bridge so it can't interfere.
    await learner.unroute(/\/api\/v1\/payments\/checkout/);
    await learner.unroute(/checkout\.stripe\.com/);
    if (isGroup) await fillParticipants(learner, participants, assertMaxAt);

    const sessionRespP = waitForPostResponse(learner, "/api/v1/sessions");
    await submitBtn.click();
    const sessionResp = await sessionRespP;
    expect(sessionResp.ok(), `free session submit should succeed: ${await sessionResp.text()}`).toBeTruthy();
    const paymentId = (await sessionResp.json())?.data?.paymentId as string;
    expect(paymentId, "free session's payment id").toBeTruthy();
    return paymentId;
  }

  // Paid path: a group enters participants then clicks proceed; 1-on-1 already auto-fired.
  if (isGroup) {
    await fillParticipants(learner, participants, assertMaxAt);
    await learner.getByRole("button", { name: /proceed to secure payment/i }).click();
  }
  return waitForCheckoutPaymentId();
}

/**
 * Learner: book a 1-on-1 consultation on the slot, asserting the Fee shows `expected`,
 * then complete it down whichever path the app actually takes. Returns the resolved
 * payment id (the £0 free payment, or the gateway payment).
 */
export async function bookConsultationAndCapture(
  learner: Page,
  win: FreeWindow,
  expected: { currency: "LKR" | "GBP"; amount: number }
): Promise<string> {
  await learner.goto("/sessions/request");
  await learner.locator('label[for="cat-general"]').click(); // Consultation
  await learner.locator('label[for="type-one-on-one"]').click(); // 1-on-1
  await learner.getByRole("button", { name: /continue to slot selection/i }).click();

  await selectSlot(learner, win);
  await assertConsultationFee(learner, expected);

  return completeBooking(learner, { isGroup: false, expectFree: expected.amount <= 0 });
}

/**
 * Learner: book a GROUP consultation. Selects the slot, asserts the Fee, then completes it
 * down whichever path the app takes — entering participants on whichever step collects them
 * and (if `assertMaxAt` is set) verifying the participant cap. Returns the resolved payment id.
 */
export async function bookGroupConsultationAndCapture(
  learner: Page,
  win: FreeWindow,
  expected: { currency: "LKR" | "GBP"; amount: number },
  participants: string[],
  assertMaxAt?: number
): Promise<string> {
  await learner.goto("/sessions/request");
  await learner.locator('label[for="cat-general"]').click(); // Consultation
  await learner.locator('label[for="type-group"]').click(); // Group
  await learner.getByRole("button", { name: /continue to slot selection/i }).click();

  await selectSlot(learner, win);
  await assertConsultationFee(learner, expected);

  return completeBooking(learner, {
    isGroup: true,
    participants,
    assertMaxAt,
    expectFree: expected.amount <= 0,
  });
}

/**
 * Verify the server resolved the expected region price, then back it with a real test
 * charge and deliver the signed webhook so fulfillment runs. The webhook's amount-tamper
 * guard rejects any mismatch, so acceptance proves booking → checkout → payment all agree
 * on the resolved currency + amount. For a paid booking it then visits the payment-success
 * page the learner returns to from Stripe and asserts the completed state (#2 — the
 * return-from-gateway leg the webhook bridge otherwise skips). Takes the learner `Page` so
 * it can both POST the webhook (via its context) and drive that page.
 */
export async function assertPriceAndFulfill(
  learner: Page,
  paymentId: string,
  expected: { currency: "LKR" | "GBP"; amount: number }
): Promise<void> {
  const amt = await getPaymentAmount(paymentId);
  expect(amt, "payment row exists").not.toBeNull();
  expect(amt!.amount, `payment amount should be ${expected.amount}`).toBe(expected.amount);

  // Free consultation (£0): the auto-approved payment carries no real currency (and no
  // charge/webhook/success page is involved — it lands on My Sessions), so only the amount
  // matters. The caller still asserts the PENDING session was created.
  if (expected.amount <= 0) return;

  expect(amt!.currency, `payment currency should be ${expected.currency}`).toBe(expected.currency);
  const minor = Math.round(amt!.amount * 100);
  const intentId = await createTestCharge(minor, amt!.currency);
  const webhook = await deliverCheckoutCompleted(learner.context().request, {
    paymentId,
    paymentIntentId: intentId,
    amountMinor: minor,
    currency: amt!.currency,
  });
  expect(webhook.ok(), `webhook should be accepted: ${await webhook.text()}`).toBeTruthy();

  // #2: the real return-from-Stripe leg — the success page polls the payment and renders
  // the completed state once the webhook has approved it.
  await assertPaymentSuccessPage(learner, paymentId);
}
