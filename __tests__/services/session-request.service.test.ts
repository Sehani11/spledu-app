import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    session: { findFirst: vi.fn(), create: vi.fn() },
    programme: { findUnique: vi.fn() },
    slotTemporaryBooking: { findMany: vi.fn(), deleteMany: vi.fn() },
  },
}));

const getOrCreateEnrollment = vi.fn();
const addBookedHours = vi.fn();
vi.mock("@/services/enrollment.service", () => ({
  getOrCreateEnrollment: (...a: unknown[]) => getOrCreateEnrollment(...a),
  addBookedHours: (...a: unknown[]) => addBookedHours(...a),
}));

vi.mock("@/services/queue.service", () => ({
  cancelScheduledEvent: vi.fn(),
  scheduleDelayedEvent: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { createSessionRequest } from "@/services/session.service";

const db = prisma as unknown as {
  session: { findFirst: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> };
  programme: { findUnique: ReturnType<typeof vi.fn> };
  slotTemporaryBooking: { findMany: ReturnType<typeof vi.fn>; deleteMany: ReturnType<typeof vi.fn> };
};

beforeEach(() => {
  vi.clearAllMocks();
  db.session.create.mockImplementation(async (args: any) => ({ id: "sess-new", ...args.data }));
  db.slotTemporaryBooking.findMany.mockResolvedValue([]);
  db.slotTemporaryBooking.deleteMany.mockResolvedValue({});
});

const base = {
  sessionType: "ONE_ON_ONE" as const,
  preferredDate: new Date("2026-07-01T00:00:00Z"),
  preferredTime: "10:00",
};

describe("createSessionRequest — slot deduplication", () => {
  it("throws SLOT_TAKEN when the slot already has an active session", async () => {
    db.session.findFirst.mockResolvedValueOnce({ id: "existing", status: "APPROVED" });
    await expect(
      createSessionRequest("u1", { ...base, slotId: "slot-1" })
    ).rejects.toMatchObject({ code: "SLOT_TAKEN" });
    expect(db.session.create).not.toHaveBeenCalled();
  });

  it("creates the session when the slot is free", async () => {
    db.session.findFirst.mockResolvedValueOnce(null);
    const s = await createSessionRequest("u1", { ...base, slotId: "slot-1" });
    expect(s).toMatchObject({ id: "sess-new", slotId: "slot-1", status: "PENDING" });
  });
});

describe("createSessionRequest — free-form (no slot) dedup", () => {
  it("returns the existing PENDING request instead of creating a duplicate", async () => {
    const existing = { id: "dup", status: "PENDING" };
    db.session.findFirst.mockResolvedValueOnce(existing);
    const result = await createSessionRequest("u1", base);
    expect(result).toBe(existing);
    expect(db.session.create).not.toHaveBeenCalled();
  });

  it("creates a GENERAL session with no enrollment when none exists", async () => {
    db.session.findFirst.mockResolvedValueOnce(null);
    const s = await createSessionRequest("u1", { ...base, sessionCategory: "GENERAL" });
    expect(getOrCreateEnrollment).not.toHaveBeenCalled();
    expect(s).toMatchObject({ sessionCategory: "GENERAL", liveSessionEnrollmentId: null });
  });
});

describe("createSessionRequest — programme enrollment & hours", () => {
  it("creates/loads enrollment and books hours for a 1-on-1 PROGRAM session", async () => {
    db.session.findFirst.mockResolvedValueOnce(null);
    db.programme.findUnique.mockResolvedValueOnce({
      liveSessionDurationHours: 10, sessionTimePeriod: 8, deliveryPricing: {},
    });
    getOrCreateEnrollment.mockResolvedValueOnce({ id: "enr-1" });
    addBookedHours.mockResolvedValueOnce({ id: "enr-1" });

    const s = await createSessionRequest("u1", {
      ...base,
      slotId: "slot-1",
      sessionCategory: "PROGRAM",
      programmeId: "prog-1",
      preferredTutorId: "tutor-1",
      hoursBooked: 2,
    });

    // totalHours derived from liveSessionDurationHours (10), not sessionTimePeriod
    expect(getOrCreateEnrollment).toHaveBeenCalledWith("u1", "prog-1", 10, "tutor-1", "ONE_ON_ONE");
    expect(addBookedHours).toHaveBeenCalledWith("enr-1", 2);
    expect(s).toMatchObject({ liveSessionEnrollmentId: "enr-1" });
  });

  it("uses group-live-hours from deliveryPricing for a GROUP PROGRAM session", async () => {
    db.session.findFirst.mockResolvedValueOnce(null);
    db.programme.findUnique.mockResolvedValueOnce({
      liveSessionDurationHours: 10, sessionTimePeriod: 8,
      deliveryPricing: { "group-live-hours": 6 },
    });
    getOrCreateEnrollment.mockResolvedValueOnce({ id: "enr-g" });
    addBookedHours.mockResolvedValueOnce({ id: "enr-g" });

    await createSessionRequest("u1", {
      ...base,
      sessionType: "GROUP",
      slotId: "slot-2",
      sessionCategory: "PROGRAM",
      programmeId: "prog-1",
      hoursBooked: 2,
    });

    expect(getOrCreateEnrollment).toHaveBeenCalledWith("u1", "prog-1", 6, null, "GROUP");
  });
});

describe("createSessionRequest — status & tutor assignment", () => {
  it("assigns the preferred tutor directly when initialStatus is TUTOR_REVIEW", async () => {
    db.session.findFirst.mockResolvedValueOnce(null);
    const s = await createSessionRequest("u1", {
      ...base,
      slotId: "slot-1",
      sessionCategory: "GENERAL",
      preferredTutorId: "tutor-9",
      initialStatus: "TUTOR_REVIEW",
    });
    expect(s).toMatchObject({ status: "TUTOR_REVIEW", tutorId: "tutor-9" });
  });

  it("defaults participantEmails to an empty array and status to PENDING", async () => {
    db.session.findFirst.mockResolvedValueOnce(null);
    const s = await createSessionRequest("u1", { ...base, slotId: "slot-1" });
    expect(s.participantEmails).toEqual([]);
    expect(s.status).toBe("PENDING");
  });
});
