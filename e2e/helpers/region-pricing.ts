import { expect, type APIRequestContext, type Page } from "@playwright/test";

// Shared steps for the region-based programme pricing flows
// (programme-region-pricing.flow.spec.ts + programme-group-region-pricing.flow.spec.ts).
//
// Pricing is configured per programme and resolved server-side from the learner's
// country, which in local dev comes from NEXT_PUBLIC_DEV_COUNTRY (LK | UK | …). The
// specs DON'T touch env vars — they read the current NEXT_PUBLIC_DEV_COUNTRY and
// assert the server resolved the matching currency/amount. Flip the env between
// runs to exercise LK vs UK.
//
// These helpers mirror the inline steps already proven in
// programme-booking-approve-reject / programme-group-approve-reject; they live in a
// plain module (not a spec) so both region specs can import them — Playwright
// forbids a test file importing another test file.

export const GBP = "GBP";
export const LKR = "LKR";

// Pricing inputs the specs configure. GBP is the default (set at programme create);
// LKR is a per-country override (ProgrammeCountryPrice, country "LK"). Distinct LKR
// rates from the GBP rate so a currency/amount mix-up can't accidentally pass.
export const GBP_HOURLY_RATE = 20; // £/hour
export const DURATION_HOURS = 2; // live + group-live session length
export const LKR_LIVE_RATE = 15000; // LKR/hour, 1-on-1
export const LKR_GROUP_RATE = 12000; // LKR/hour, group

// What the server SHOULD charge, derived from the same formulas in
// services/checkout-pricing.service.ts — rate × the live/group session duration in
// BOTH currencies (the charged amount matches what the price displays show):
//   • 1-on-1 (PROGRAMME_FULL): rate × liveSessionDurationHours.
//   • group (PROGRAMME_GROUP): rate × group-live-hours.
export const EXPECTED_GBP_1ON1 = GBP_HOURLY_RATE * DURATION_HOURS; // 40
export const EXPECTED_LKR_1ON1 = LKR_LIVE_RATE * DURATION_HOURS; // 30000
export const EXPECTED_GBP_GROUP = GBP_HOURLY_RATE * DURATION_HOURS; // 40
export const EXPECTED_LKR_GROUP = LKR_GROUP_RATE * DURATION_HOURS; // 24000

/** The current dev geo the server resolves currency from (LK, UK, …). */
export function devCountry(): string {
  return process.env.NEXT_PUBLIC_DEV_COUNTRY ?? "";
}

/**
 * The currency the server should resolve for THIS run. LKR only when the dev geo is
 * Sri Lanka AND the programme actually has an LKR price; otherwise it falls back to
 * the default GBP (the Scenario-B fallback, and every non-LK geo).
 */
export function expectedCurrency(hasLkrPrice: boolean): "LKR" | "GBP" {
  return devCountry() === "LK" && hasLkrPrice ? LKR : GBP;
}

export const pad = (n: number) => String(n).padStart(2, "0");
export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const toHHMM = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

export interface FreeWindow {
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string; // HH:MM
}

/**
 * Pick a Specific-Date availability window the tutor doesn't already cover. Reads
 * the tutor's existing slots and scans upcoming dates for the first 4-hour block
 * that collides with nothing — 4h is plenty for the single booking each region
 * flow makes.
 */
export async function pickFreeTutorWindow(request: APIRequestContext): Promise<FreeWindow> {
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

/** Tutor: add a one-off Specific-Date availability window through the UI; returns its id. */
export async function addTutorAvailability(tutor: Page, win: FreeWindow): Promise<string> {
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
  const availabilityId = (await availResp.json())?.data?.availability?.id;
  expect(availabilityId, "availability id captured").toBeTruthy();
  return availabilityId;
}

/**
 * Admin: configure an LKR country price for a programme — exactly what the Edit
 * Course dialog's "🇱🇰 Sri Lanka Pricing (LKR)" section POSTs. Driven over the API
 * (the admin is authorised for PROGRAMME_UPDATE) so the spec doesn't have to re-open
 * and drive the edit dialog. deliveryType is "live" (1-on-1) or "group-live".
 */
export async function setLkrPrice(
  adminRequest: APIRequestContext,
  programmeId: string,
  deliveryType: "live" | "group-live",
  price: number
): Promise<void> {
  const res = await adminRequest.post(`/api/v1/programmes/${programmeId}/country-prices`, {
    data: { country: "LK", deliveryType, price, currency: LKR },
  });
  expect(res.ok(), `LKR price upsert should succeed: ${await res.text()}`).toBeTruthy();
}

/**
 * Admin: assign the tutor to a course through the UI (combobox searches by email /
 * title; popovers render in page-level portals).
 */
export async function assignTutor(admin: Page, tutorEmail: string, courseTitle: string): Promise<void> {
  await admin.goto("/admin/tutor-assignments");
  await admin.getByRole("button", { name: /assign tutor/i }).first().click();
  const assignDialog = admin.getByRole("dialog");
  await expect(assignDialog.getByText("Assign Tutors to Course")).toBeVisible();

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
      r.url().includes("/api/v1/admin/tutor-assignments") && r.request().method() === "POST",
    { timeout: 15_000 }
  );
  await assignDialog.getByRole("button", { name: /^assign tutor$/i }).click();
  const assignResp = await assignRespP;
  expect(assignResp.ok(), `assignment should succeed: ${await assignResp.text()}`).toBeTruthy();
}

/**
 * Navigate the public programme page (the country-aware "learner sees the price"
 * surface, gated by NEXT_PUBLIC_REGIONAL_PRICING) and assert the pricing card shows
 * the expected currency: LKR for an LK learner with a configured LKR rate, otherwise
 * the default £. The detail page reads the geo from the same headers/env the server
 * uses, so it tracks NEXT_PUBLIC_DEV_COUNTRY.
 */
export async function assertLearnerSeesCurrency(
  page: Page,
  slug: string,
  expected: "LKR" | "GBP"
): Promise<void> {
  await page.goto(`/programmes/${slug}`);
  await expect(page.getByText("Pricing").first()).toBeVisible({ timeout: 15_000 });

  if (expected === LKR) {
    await expect(page.getByText(/LKR\s[\d,]/).first()).toBeVisible({ timeout: 10_000 });
  } else {
    await expect(page.getByText(/£\d/).first()).toBeVisible({ timeout: 10_000 });
    // The fallback (and every non-LK geo) shows no LKR anywhere in the pricing card.
    await expect(page.getByText(/LKR\s[\d,]/)).toHaveCount(0);
  }
}

// Generic checkout/payment-return assertions live in a neutral module so every paid flow
// (not just region pricing) can reuse them; re-exported here for the region specs.
export { assertCheckoutIsStripe, assertPaymentSuccessPage } from "./checkout-assertions";

/** Expand a date row in the 1-on-1 ScheduleStep and book the first free `hours` slot. */
export async function bookFirstFreeSlot(learner: Page, dateStr: string, hours: number): Promise<void> {
  const dateRow = learner.getByRole("button", { name: new RegExp(dateStr) }).first();
  await expect(dateRow).toBeVisible({ timeout: 15_000 });
  await dateRow.click();

  await expect(learner.getByText(/start time/i).first()).toBeVisible({ timeout: 10_000 });
  await learner.getByRole("button", { name: /(AM|PM)\s*$/ }).first().click();
  await learner.getByRole("button", { name: new RegExp(`^${hours}h$`) }).first().click();
  await learner.getByRole("button", { name: new RegExp(`^Add ${hours}h from`) }).click();

  await expect(learner.getByText(/selected sessions/i)).toBeVisible({ timeout: 10_000 });
}

/**
 * Pick a `hours`-long slot in the TutorAvailabilityCalendar used by /sessions/request
 * (group flow). The calendar opens on the current month; navigate forward to the
 * window's month, expand its date row, pick the first start time, then the duration.
 */
export async function bookGroupSlot(learner: Page, win: FreeWindow, hours: number): Promise<void> {
  const label = new Date(win.date + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  });
  const monthLabel = new Date(win.date + "T12:00:00Z").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  });

  const dateRow = learner.getByRole("button", { name: new RegExp(label) }).first();
  const monthHeader = learner.getByText(monthLabel, { exact: true });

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

/**
 * Drive CategoryStep on /sessions/request for a GROUP course booking. A group-only
 * course is filtered OUT of the course combobox until the Meeting Format is switched
 * to Group — set the format FIRST, then pick the course.
 */
export async function selectGroupCourse(learner: Page, courseTitle: string): Promise<void> {
  await learner.locator('label[for="cat-program"]').click(); // Course Session
  await learner.locator('label[for="type-group"]').click(); // Meeting Format → Group

  await learner.getByRole("combobox").filter({ hasText: /choose a course/i }).click();
  await learner.getByPlaceholder("Search courses...").fill(courseTitle);
  await learner.getByRole("option").filter({ hasText: courseTitle }).first().click();
}
