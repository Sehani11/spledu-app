import { test, expect, type APIRequestContext, type Page } from "./helpers/e2e-test";
import fs from "node:fs";

import { ADMIN_STATE, TUTOR_STATE } from "./helpers/paths";
import { recordFlowArtifact } from "./helpers/flow-artifacts";

// Consultation (GENERAL) SEED flow — a deliberately PARTIAL journey that sets up
// the prerequisites for a consultation booking and then STOPS, so the rest
// (learner books, pays, admin assigns the tutor, tutor approves/rejects, …) can be
// driven by hand in the browser.
//
//   1. TUTOR adds a one-off availability window (Specific Date), wide enough to
//      cover both slots — so the admin's later availability check passes.
//   2. ADMIN creates a one-time 1-on-1 admin slot inside that window.
//   3. ADMIN creates a one-time GROUP admin slot inside that window.
//
// That's it — no learner, no payment. Two actors only (admin + tutor), so it does
// NOT need the Stripe test keys. You get one slot of each meeting format ready to
// book manually as a GENERAL consultation.
//
// The seeded data is left IN PLACE for you to continue manually. Teardown is a
// SEPARATE step that also removes whatever you booked by hand against these slots:
// the run records the admin slot ids + the tutor's availability id to
// e2e/.pending-cleanup.json, and `pnpm test:e2e:flow:cleanup` deletes the slots AND
// everything linked to them (the consultation sessions, payments — including your
// manual ones, resolved from the slot ids) plus the availability window and any
// leftover temp holds.
//
// Auto-skips cleanly when the E2E_* credentials are absent.
//
// Run it visibly with:  pnpm test:e2e:flow:consultation-setup   (headed, single worker)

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
 * Pick a Specific-Date window (inside the booking horizon) the tutor doesn't
 * already cover AND where no existing admin slot of EITHER format sits — so the
 * tutor availability Add succeeds, both slot creates succeed, and the slots are
 * unambiguous to pick later. 4h leaves room for a 1-on-1 and a group slot on the
 * same date with a gap between them.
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
    // Any existing admin slot (1-on-1 OR group) on this date is off-limits too.
    for (const s of aslots) {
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

/** Admin: create a one-time admin slot (1-on-1 or GROUP) through the UI. Returns its id. */
async function createAdminSlot(
  admin: Page,
  date: string,
  start: string,
  end: string,
  sessionType: "ONE_ON_ONE" | "GROUP"
): Promise<string> {
  await admin.goto("/admin/sessions");
  await admin.getByRole("tab", { name: /available slots/i }).click();
  await admin.getByRole("button", { name: /add slot/i }).first().click();

  const dlg = admin.getByRole("dialog");
  await expect(dlg.getByText("Create Available Slot")).toBeVisible({ timeout: 10_000 });

  // The Session Type select defaults to 1-on-1 — only switch it for GROUP.
  if (sessionType === "GROUP") {
    await dlg.getByRole("combobox").first().click();
    await admin.getByRole("option", { name: "Group" }).click();
  }

  // "One-time" tab is the default.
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

test("tutor + admin: seed availability + 1-on-1 and group consultation slots — left for manual booking", async ({
  browser,
}) => {
  test.skip(!authReady(), "Provide E2E_* credentials (admin + tutor) to run this flow.");

  // Distinct x-forwarded-for per actor so the shared rate-limit bucket (60/min,
  // keyed by IP) isn't exhausted across the two actors.
  const adminCtx = await browser.newContext({
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.60.0.1" },
  });
  const tutorCtx = await browser.newContext({
    storageState: TUTOR_STATE,
    extraHTTPHeaders: { "x-forwarded-for": "10.60.0.2" },
  });

  const admin = await adminCtx.newPage();
  const tutor = await tutorCtx.newPage();

  const tutorEmail = process.env.E2E_TUTOR_EMAIL!;
  const runLabel = `E2E Consultation Setup ${Date.now()}`;

  let availabilityId: string | undefined;
  const slotIds: string[] = [];
  let win: FreeWindow | undefined;

  try {
    // ── 1. Tutor adds a one-off availability window covering both slots ───────
    win = await pickFreeConsultationWindow(tutorCtx.request, adminCtx.request);
    const oneStart = win.start;
    const oneEnd = toHHMM(toMin(win.start) + 60);
    const groupStart = toHHMM(toMin(win.start) + 120);
    const groupEnd = toHHMM(toMin(win.start) + 180);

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

    // ── 2. Admin creates a 1-on-1 consultation slot ──────────────────────────
    const oneOnOneSlotId = await createAdminSlot(admin, win.date, oneStart, oneEnd, "ONE_ON_ONE");
    slotIds.push(oneOnOneSlotId);

    // ── 3. Admin creates a GROUP consultation slot ───────────────────────────
    const groupSlotId = await createAdminSlot(admin, win.date, groupStart, groupEnd, "GROUP");
    slotIds.push(groupSlotId);

    console.log(
      `\n[seeded] Consultation slots ready for MANUAL booking — "${runLabel}".\n` +
        `         tutor:        ${tutorEmail}\n` +
        `         availability: ${win.date} ${win.start}–${win.end} (id ${availabilityId})\n` +
        `         1-on-1 slot:  ${win.date} ${oneStart}–${oneEnd} (id ${oneOnOneSlotId})\n` +
        `         group slot:   ${win.date} ${groupStart}–${groupEnd} (id ${groupSlotId})\n` +
        `         Book a GENERAL consultation on either by hand, pay, assign the\n` +
        `         tutor, approve/reject — then remove EVERYTHING (incl. your manual\n` +
        `         sessions & payments) with: pnpm test:e2e:flow:cleanup\n`
    );
  } finally {
    // Record what this run created (even on a mid-flow failure) so
    // `pnpm test:e2e:flow:cleanup` can remove it — plus anything booked by hand
    // against these slots, which cleanup resolves from the slot ids.
    recordFlowArtifact({ kind: "consultation", slotIds, paymentIds: [], availabilityId, title: runLabel });
    await adminCtx.close();
    await tutorCtx.close();
  }
});
