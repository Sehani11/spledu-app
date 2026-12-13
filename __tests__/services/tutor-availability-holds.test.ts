import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    tutorAvailabilityHold: {
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    session: { findFirst: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const scheduleDelayedEvent = vi.fn();
const cancelScheduledEvent = vi.fn();
vi.mock("@/services/queue.service", () => ({
  scheduleDelayedEvent: (...a: unknown[]) => scheduleDelayedEvent(...a),
  cancelScheduledEvent: (...a: unknown[]) => cancelScheduledEvent(...a),
}));

import { prisma } from "@/lib/prisma";
import {
  createTutorAvailabilityHold,
  getActiveTutorAvailabilityHolds,
  releaseTutorAvailabilityHold,
} from "@/services/tutor-availability.service";

const db = prisma as unknown as {
  tutorAvailabilityHold: {
    deleteMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>;
  };
  session: { findFirst: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation((fn: any) => fn(prisma));
  scheduleDelayedEvent.mockResolvedValue("msg_1");
  cancelScheduledEvent.mockResolvedValue(undefined);
  db.tutorAvailabilityHold.deleteMany.mockResolvedValue({ count: 0 });
  db.tutorAvailabilityHold.update.mockResolvedValue({});
});

describe("createTutorAvailabilityHold", () => {
  it("creates a hold when the slot is free", async () => {
    db.tutorAvailabilityHold.findFirst.mockResolvedValueOnce(null); // no other hold
    db.session.findFirst.mockResolvedValueOnce(null); // no booked session
    db.tutorAvailabilityHold.create.mockResolvedValueOnce({ id: "hold-1" });

    const hold = await createTutorAvailabilityHold("t1", "u1", "2026-07-01", "10:00", "11:00");
    expect(hold).toMatchObject({ id: "hold-1" });
  });

  it("rejects with SLOT_TEMP_BOOKED when another learner holds the slot", async () => {
    db.tutorAvailabilityHold.findFirst.mockResolvedValueOnce({ id: "other" });
    await expect(
      createTutorAvailabilityHold("t1", "u1", "2026-07-01", "10:00", "11:00")
    ).rejects.toMatchObject({ code: "SLOT_TEMP_BOOKED" });
    expect(db.tutorAvailabilityHold.create).not.toHaveBeenCalled();
  });

  it("rejects with SLOT_TAKEN when a session is already booked for the tutor/date", async () => {
    db.tutorAvailabilityHold.findFirst.mockResolvedValueOnce(null);
    db.session.findFirst.mockResolvedValueOnce({ id: "s1", status: "APPROVED" });
    await expect(
      createTutorAvailabilityHold("t1", "u1", "2026-07-01", "10:00", "11:00")
    ).rejects.toMatchObject({ code: "SLOT_TAKEN" });
  });
});

describe("getActiveTutorAvailabilityHolds", () => {
  it("purges expired holds then returns the active ones", async () => {
    db.tutorAvailabilityHold.findMany.mockResolvedValueOnce([
      { date: "2026-07-01", startTime: "10:00", endTime: "11:00" },
    ]);
    const result = await getActiveTutorAvailabilityHolds("t1");
    expect(db.tutorAvailabilityHold.deleteMany).toHaveBeenCalled();
    expect(result).toHaveLength(1);
    // only future (non-expired) holds are returned
    expect(db.tutorAvailabilityHold.findMany.mock.calls[0][0].where.expiresAt.gt).toBeInstanceOf(Date);
  });
});

describe("releaseTutorAvailabilityHold", () => {
  it("cancels scheduled jobs and deletes the matching holds", async () => {
    db.tutorAvailabilityHold.findMany.mockResolvedValueOnce([
      { id: "h1", qstashMessageId: "m1" },
      { id: "h2", qstashMessageId: null },
    ]);
    db.tutorAvailabilityHold.deleteMany.mockResolvedValueOnce({ count: 2 });

    await releaseTutorAvailabilityHold("t1", "u1", "2026-07-01", "10:00");

    expect(cancelScheduledEvent).toHaveBeenCalledTimes(1);
    expect(cancelScheduledEvent).toHaveBeenCalledWith("m1");
    expect(db.tutorAvailabilityHold.deleteMany).toHaveBeenCalledWith({
      where: { tutorId: "t1", userId: "u1", date: "2026-07-01", startTime: "10:00" },
    });
  });
});
