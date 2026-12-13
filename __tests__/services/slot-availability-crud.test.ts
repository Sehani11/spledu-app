import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    sessionSlot: { create: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
    tutorAvailability: { create: vi.fn(), update: vi.fn(), delete: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
    session: { findMany: vi.fn() },
  },
}));

vi.mock("@/services/queue.service", () => ({
  scheduleDelayedEvent: vi.fn(),
  cancelScheduledEvent: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { createSlot, updateSlot, deleteSlot, getSlotById } from "@/services/session-slot.service";
import {
  createTutorAvailability,
  updateTutorAvailability,
  deleteTutorAvailability,
  getActiveTutorAvailabilities,
  getTutorBookedSlots,
} from "@/services/tutor-availability.service";

const db = prisma as unknown as {
  sessionSlot: { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn> };
  tutorAvailability: { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
  session: { findMany: ReturnType<typeof vi.fn> };
};

beforeEach(() => vi.clearAllMocks());

describe("session slot CRUD", () => {
  it("createSlot creates an active slot", async () => {
    db.sessionSlot.create.mockImplementationOnce(async (args: any) => args.data);
    const slot = await createSlot({ date: new Date("2026-07-01"), startTime: "09:00", endTime: "10:00", sessionType: "GROUP" });
    expect(slot).toMatchObject({ startTime: "09:00", endTime: "10:00", sessionType: "GROUP", isActive: true });
  });

  it("updateSlot scopes to a non-deleted slot", async () => {
    db.sessionSlot.update.mockResolvedValueOnce({ id: "s1" });
    await updateSlot("s1", { isActive: false });
    expect(db.sessionSlot.update.mock.calls[0][0].where).toMatchObject({ id: "s1", deletedAt: null });
  });

  it("deleteSlot is a soft delete (sets deletedAt)", async () => {
    db.sessionSlot.update.mockResolvedValueOnce({ id: "s1" });
    await deleteSlot("s1");
    expect(db.sessionSlot.update.mock.calls[0][0].data.deletedAt).toBeInstanceOf(Date);
  });

  it("getSlotById includes only active sessions on the slot", async () => {
    db.sessionSlot.findUnique.mockResolvedValueOnce({ id: "s1", sessions: [] });
    await getSlotById("s1");
    const include = db.sessionSlot.findUnique.mock.calls[0][0].include;
    expect(include.sessions.where.status).toEqual({ in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] });
  });
});

describe("tutor availability CRUD", () => {
  it("createTutorAvailability stores a SPECIFIC_DATE window with empty daysOfWeek", async () => {
    db.tutorAvailability.create.mockImplementationOnce(async (args: any) => args.data);
    const a = await createTutorAvailability("t1", { type: "SPECIFIC_DATE", specificDate: "2026-07-01", startTime: "09:00", endTime: "10:00" });
    expect(a).toMatchObject({ type: "SPECIFIC_DATE", specificDate: "2026-07-01", daysOfWeek: [] });
  });

  it("createTutorAvailability stores a RECURRING window with days + excludedDates", async () => {
    db.tutorAvailability.create.mockImplementationOnce(async (args: any) => args.data);
    const a = await createTutorAvailability("t1", { type: "RECURRING", daysOfWeek: [1, 3], startTime: "09:00", endTime: "10:00", repeatUntil: "2026-12-31", excludedDates: ["2026-07-04"] });
    expect(a).toMatchObject({ type: "RECURRING", daysOfWeek: [1, 3], repeatUntil: "2026-12-31", excludedDates: ["2026-07-04"] });
  });

  it("updateTutorAvailability enforces ownership", async () => {
    db.tutorAvailability.findUnique.mockResolvedValueOnce({ id: "a1", tutorId: "t1" });
    db.tutorAvailability.update.mockResolvedValueOnce({ id: "a1" });
    await updateTutorAvailability("a1", "t1", { isActive: false }); // owner — ok

    db.tutorAvailability.findUnique.mockResolvedValueOnce({ id: "a1", tutorId: "t1" });
    await expect(updateTutorAvailability("a1", "intruder", {})).rejects.toThrow(/only update your own/);
  });

  it("deleteTutorAvailability throws P2025 when missing and blocks non-owners", async () => {
    db.tutorAvailability.findUnique.mockResolvedValueOnce(null);
    await expect(deleteTutorAvailability("a1", "t1")).rejects.toMatchObject({ code: "P2025" });

    db.tutorAvailability.findUnique.mockResolvedValueOnce({ id: "a1", tutorId: "t1" });
    await expect(deleteTutorAvailability("a1", "intruder")).rejects.toThrow(/only delete your own/);
  });

  it("getActiveTutorAvailabilities filters to active windows", async () => {
    db.tutorAvailability.findMany.mockResolvedValueOnce([]);
    await getActiveTutorAvailabilities("t1");
    expect(db.tutorAvailability.findMany.mock.calls[0][0].where).toMatchObject({ tutorId: "t1", isActive: true });
  });

  it("getTutorBookedSlots returns active sessions in an optional date range", async () => {
    db.session.findMany.mockResolvedValueOnce([]);
    await getTutorBookedSlots("t1", "2026-07-01", "2026-07-31");
    const where = db.session.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ tutorId: "t1", status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] }, deletedAt: null });
    expect(where.preferredDate.gte).toBeInstanceOf(Date);
    expect(where.preferredDate.lte).toBeInstanceOf(Date);
  });
});
