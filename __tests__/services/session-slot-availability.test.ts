import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    sessionSlot: { findMany: vi.fn() },
    session: { findMany: vi.fn() },
    slotTemporaryBooking: { deleteMany: vi.fn(), findMany: vi.fn() },
  },
}));

const cancelScheduledEvent = vi.fn();
vi.mock("@/services/queue.service", () => ({
  scheduleDelayedEvent: vi.fn(),
  cancelScheduledEvent: (...a: unknown[]) => cancelScheduledEvent(...a),
}));

import { prisma } from "@/lib/prisma";
import { getAvailableSlots, releaseTemporaryBooking } from "@/services/session-slot.service";

const db = prisma as unknown as {
  sessionSlot: { findMany: ReturnType<typeof vi.fn> };
  session: { findMany: ReturnType<typeof vi.fn> };
  slotTemporaryBooking: { deleteMany: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
};

beforeEach(() => {
  vi.clearAllMocks();
  db.slotTemporaryBooking.deleteMany.mockResolvedValue({ count: 0 });
  cancelScheduledEvent.mockResolvedValue(undefined);
});

describe("getAvailableSlots", () => {
  it("excludes booked and temporarily-held slots and cleans up expired holds", async () => {
    db.session.findMany.mockResolvedValueOnce([{ slotId: "slot-booked" }]);
    db.slotTemporaryBooking.findMany.mockResolvedValueOnce([{ slotId: "slot-held" }]);
    db.sessionSlot.findMany.mockResolvedValueOnce([{ id: "slot-free" }]);

    const result = await getAvailableSlots();

    // expired temp bookings are purged first
    expect(db.slotTemporaryBooking.deleteMany).toHaveBeenCalled();
    // the final query excludes both the booked and held ids
    const where = db.sessionSlot.findMany.mock.calls[0][0].where;
    expect(where.id.notIn).toEqual(expect.arrayContaining(["slot-booked", "slot-held"]));
    expect(where).toMatchObject({ isActive: true, deletedAt: null });
    expect(result).toEqual([{ id: "slot-free" }]);
  });

  it("applies no id filter when nothing is excluded", async () => {
    db.session.findMany.mockResolvedValueOnce([]);
    db.slotTemporaryBooking.findMany.mockResolvedValueOnce([]);
    db.sessionSlot.findMany.mockResolvedValueOnce([]);
    await getAvailableSlots();
    expect(db.sessionSlot.findMany.mock.calls[0][0].where.id).toBeUndefined();
  });
});

describe("releaseTemporaryBooking", () => {
  it("cancels scheduled QStash jobs for held slots and deletes the holds", async () => {
    db.slotTemporaryBooking.findMany.mockResolvedValueOnce([
      { id: "h1", qstashMessageId: "msg-1" },
      { id: "h2", qstashMessageId: null },
    ]);
    db.slotTemporaryBooking.deleteMany.mockResolvedValueOnce({ count: 2 });

    await releaseTemporaryBooking("slot-1", "user-1");

    // only the hold with a message id triggers a cancellation
    expect(cancelScheduledEvent).toHaveBeenCalledTimes(1);
    expect(cancelScheduledEvent).toHaveBeenCalledWith("msg-1");
    expect(db.slotTemporaryBooking.deleteMany).toHaveBeenCalledWith({
      where: { slotId: "slot-1", userId: "user-1" },
    });
  });
});
