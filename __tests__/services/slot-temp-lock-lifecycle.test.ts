import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Deep coverage of the temporary lock mechanics (TEMP_HOLD_DURATION_MS) for BOTH slot systems:
//   • SessionSlot temp bookings (admin consultation slots)  → createTemporaryBooking
//   • TutorAvailabilityHold      (programme tutor windows)   → createTutorAvailabilityHold
// These assert the lock duration, the QStash expiry job that releases the lock,
// and that the returned message id is persisted so the job can later be cancelled.

vi.mock("@/lib/prisma", () => ({
  prisma: {
    session: { findFirst: vi.fn() },
    slotTemporaryBooking: {
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    tutorAvailabilityHold: {
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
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
import { TEMP_HOLD_DURATION_MS, TEMP_HOLD_DURATION_MINUTES } from "@/lib/constants/scheduling";
import { createTemporaryBooking } from "@/services/session-slot.service";
import { createTutorAvailabilityHold } from "@/services/tutor-availability.service";

const db = prisma as unknown as {
  session: { findFirst: ReturnType<typeof vi.fn> };
  slotTemporaryBooking: {
    deleteMany: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  tutorAvailabilityHold: {
    deleteMany: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

// The lock-tracking update happens in a fire-and-forget .then() chain after the
// function returns; flush real microtasks/macrotasks so we can assert on it.
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation((fn: any) => fn(prisma));
  scheduleDelayedEvent.mockResolvedValue("qstash-msg-1");
  cancelScheduledEvent.mockResolvedValue(undefined);
  db.slotTemporaryBooking.deleteMany.mockResolvedValue({ count: 0 });
  db.slotTemporaryBooking.update.mockResolvedValue({});
  db.tutorAvailabilityHold.deleteMany.mockResolvedValue({ count: 0 });
  db.tutorAvailabilityHold.update.mockResolvedValue({});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("SessionSlot temp lock (TEMP_HOLD_DURATION_MS) — createTemporaryBooking", () => {
  beforeEach(() => {
    db.slotTemporaryBooking.findFirst.mockResolvedValue(null); // no rival hold
    db.session.findFirst.mockResolvedValue(null); // no confirmed session
    db.slotTemporaryBooking.create.mockImplementation(async (args: any) => ({
      id: "hold-1",
      ...args.data,
    }));
  });

  it("locks the slot for exactly TEMP_HOLD_DURATION_MS", async () => {
    const before = Date.now();
    await createTemporaryBooking("slot-1", "user-1");
    const after = Date.now();

    const { expiresAt, slotId, userId } = db.slotTemporaryBooking.create.mock.calls[0][0].data;
    expect(slotId).toBe("slot-1");
    expect(userId).toBe("user-1");
    expect(expiresAt).toBeInstanceOf(Date);
    // TEMP_HOLD_DURATION_MS from "now", allowing for the few ms the call itself takes.
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + TEMP_HOLD_DURATION_MS);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + TEMP_HOLD_DURATION_MS);
    // The MS and MINUTES constants must stay consistent (no pin to a literal 20).
    expect(TEMP_HOLD_DURATION_MS).toBe(TEMP_HOLD_DURATION_MINUTES * 60 * 1000);
  });

  it("schedules a QStash release job fired at the lock's expiry", async () => {
    await createTemporaryBooking("slot-1", "user-1");

    const { expiresAt } = db.slotTemporaryBooking.create.mock.calls[0][0].data;
    expect(scheduleDelayedEvent).toHaveBeenCalledTimes(1);
    expect(scheduleDelayedEvent).toHaveBeenCalledWith(
      "slot.temporary-booking.expired",
      { temporaryBookingId: "hold-1", slotId: "slot-1" },
      Math.floor(expiresAt.getTime() / 1000) // notBefore = expiry, in seconds
    );
  });

  it("persists the QStash message id so the release job can be cancelled on early book/release", async () => {
    await createTemporaryBooking("slot-1", "user-1");
    await flush();

    expect(db.slotTemporaryBooking.update).toHaveBeenCalledWith({
      where: { id: "hold-1" },
      data: { qstashMessageId: "qstash-msg-1" },
    });
  });

  it("purges already-expired holds on the slot before claiming the lock", async () => {
    await createTemporaryBooking("slot-1", "user-1");
    const purge = db.slotTemporaryBooking.deleteMany.mock.calls[0][0];
    expect(purge.where.slotId).toBe("slot-1");
    expect(purge.where.expiresAt.lte).toBeInstanceOf(Date); // only expired ones
  });
});

describe("TutorAvailabilityHold temp lock (TEMP_HOLD_DURATION_MS) — createTutorAvailabilityHold", () => {
  beforeEach(() => {
    db.tutorAvailabilityHold.findFirst.mockResolvedValue(null);
    db.session.findFirst.mockResolvedValue(null);
    db.tutorAvailabilityHold.create.mockImplementation(async (args: any) => ({
      id: "tah-1",
      ...args.data,
    }));
  });

  it("locks the tutor window for exactly TEMP_HOLD_DURATION_MS", async () => {
    const before = Date.now();
    await createTutorAvailabilityHold("t1", "u1", "2026-07-01", "10:00", "11:00");
    const after = Date.now();

    const { expiresAt, tutorId, date, startTime, endTime } =
      db.tutorAvailabilityHold.create.mock.calls[0][0].data;
    expect({ tutorId, date, startTime, endTime }).toEqual({
      tutorId: "t1",
      date: "2026-07-01",
      startTime: "10:00",
      endTime: "11:00",
    });
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + TEMP_HOLD_DURATION_MS);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + TEMP_HOLD_DURATION_MS);
  });

  it("schedules a QStash release job keyed by hold id at the expiry time", async () => {
    await createTutorAvailabilityHold("t1", "u1", "2026-07-01", "10:00", "11:00");

    const { expiresAt } = db.tutorAvailabilityHold.create.mock.calls[0][0].data;
    expect(scheduleDelayedEvent).toHaveBeenCalledWith(
      "tutor-availability.hold.expired",
      { holdId: "tah-1" },
      Math.floor(expiresAt.getTime() / 1000)
    );
  });

  it("persists the QStash message id for later cancellation", async () => {
    await createTutorAvailabilityHold("t1", "u1", "2026-07-01", "10:00", "11:00");
    await flush();

    expect(db.tutorAvailabilityHold.update).toHaveBeenCalledWith({
      where: { id: "tah-1" },
      data: { qstashMessageId: "qstash-msg-1" },
    });
  });
});
