import { test, expect, type APIRequestContext, type Page } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, TUTOR_STATE } from "./helpers/paths";
import { recordFlowArtifact } from "./helpers/flow-artifacts";
import { createAdminCategory, selectCourseCategory } from "./helpers/admin-ui";

// Programme / course SEED flow — a deliberately PARTIAL journey that sets up the
// prerequisites for a course booking and then STOPS, so the rest (learner books,
// pays, tutor approves/rejects, …) can be driven by hand in the browser.
//
//   1. TUTOR adds a one-off availability window (Specific Date) through the UI.
//   2. ADMIN creates a Live course (hourly rate + 2h session) through the form.
//   3. ADMIN assigns the tutor to that course.
//
// That's it — no learner, no payment. Two actors only (admin + tutor), so it does
// NOT need the Stripe test keys.
//
// The seeded data is left IN PLACE for you to continue manually. Teardown is a
// SEPARATE step that also removes whatever you booked by hand against this course:
// the run records the course + availability ids to e2e/.pending-cleanup.json, and
// `pnpm test:e2e:flow:cleanup` deletes the course AND everything linked to it
// (sessions, enrolment, assignment, payments — including your manual ones, since
// they all carry this programme_id) plus the tutor's availability window and any
// leftover temp holds inside it.
//
// Auto-skips cleanly when the E2E_* credentials are absent.
//
// Run it visibly with:  pnpm test:e2e:flow:programme-setup   (headed, single worker)

// Skip cleanly if the auth setup didn't run (no E2E_* credentials provided).
function authReady() {
  return fs.existsSync(ADMIN_STATE) && fs.existsSync(TUTOR_STATE);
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
 * 4-hour block that collides with nothing — plenty of room to hand-book several
 * sessions against it afterwards.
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

test("tutor + admin: seed availability, course, and tutor assignment — left for manual booking", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + tutor) to run this flow.");

  // Distinct x-forwarded-for per actor so the shared rate-limit bucket (60/min,
  // keyed by IP) isn't exhausted across the two actors.
  const adminCtx = await browser.newContext({
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.50.0.1" },
  });
  const tutorCtx = await browser.newContext({
    storageState: TUTOR_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.50.0.2" },
  });

  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const courseTitle = `E2E Course Setup ${Date.now()}`;

  let programmeId: string | undefined;
  let categoryId: string | undefined;
  let availabilityId: string | undefined;
  let win: FreeWindow | undefined;

  try {
    // ── 1. Tutor adds a one-off availability window (Specific Date) ───────────
    win = await pickFreeTutorWindow(tutorCtx.request);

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
      .fill("End-to-end seed course — created automatically, booked manually.");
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
        r.url().includes("/api/v1/admin/tutor-assignments") && r.request().method() === "POST",
      { timeout: 15_000 }
    );
    await assignDialog.getByRole("button", { name: /^assign tutor$/i }).click();
    const assignResp = await assignRespP;
    expect(assignResp.ok(), `assignment should succeed: ${await assignResp.text()}`).toBeTruthy();

    console.log(
      `\n[seeded] Course ready for MANUAL booking — "${courseTitle}".\n` +
        `         programmeId:    ${programmeId}\n` +
        `         category:       ${category.title} (id ${categoryId})\n` +
        `         tutor:          ${tutorEmail}\n` +
        `         availability:   ${win.date} ${win.start}–${win.end} (id ${availabilityId})\n` +
        `         Book/pay/approve it by hand, then remove EVERYTHING (incl. your\n` +
        `         manual sessions & payments) with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    // Record what this run created (even on a mid-flow failure) so
    // `pnpm test:e2e:flow:cleanup` can remove it — plus anything booked by hand
    // against this programme, which cleanup resolves from the programme_id.
    recordFlowArtifact({ kind: "programme", programmeId, categoryId, availabilityId, title: courseTitle });
    await adminCtx.close();
    await tutorCtx.close();
  }
});
