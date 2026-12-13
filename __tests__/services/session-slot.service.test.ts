import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    sessionSlot: { findMany: vi.fn(), count: vi.fn() },
    session: { findFirst: vi.fn() },
    slotTemporaryBooking: {
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const scheduleDelayedEvent = vi.fn();
vi.mock("@/services/queue.service", () => ({
  scheduleDelayedEvent: (...a: unknown[]) => scheduleDelayedEvent(...a),
  cancelScheduledEvent: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import {
  isSlotAvailable,
  createTemporaryBooking,
  getPaginatedSlots,
} from "@/services/session-slot.service";

const db = prisma as unknown as {
  sessionSlot: { findMany: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn> };
  session: { findFirst: ReturnType<typeof vi.fn> };
  slotTemporaryBooking: {
    deleteMany: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
  // callback-form $transaction: run the callback with the mock client as tx
  db.$transaction.mockImplementation((fn: any) => fn(prisma));
  scheduleDelayedEvent.mockResolvedValue("msg_1");
  db.slotTemporaryBooking.update.mockResolvedValue({});
});

describe("isSlotAvailable", () => {
  it("is available when no active session occupies the slot", async () => {
    db.session.findFirst.mockResolvedValueOnce(null);
    expect(await isSlotAvailable("slot-1")).toBe(true);
  });

  it("is unavailable when a PENDING/TUTOR_REVIEW/APPROVED session holds the slot", async () => {
    db.session.findFirst.mockResolvedValueOnce({ id: "s1", status: "APPROVED" });
    expect(await isSlotAvailable("slot-1")).toBe(false);
    // the occupancy query only counts non-terminal statuses
    expect(db.session.findFirst.mock.calls[0][0].where.status).toEqual({
      in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"],
    });
  });
});

describe("createTemporaryBooking", () => {
  it("creates a hold when the slot is free", async () => {
    db.slotTemporaryBooking.deleteMany.mockResolvedValueOnce({});
    db.slotTemporaryBooking.findFirst.mockResolvedValueOnce(null); // no other hold
    db.session.findFirst.mockResolvedValueOnce(null); // no confirmed session
    db.slotTemporaryBooking.create.mockResolvedValueOnce({ id: "hold-1", slotId: "slot-1" });

    const booking = await createTemporaryBooking("slot-1", "user-1");

    expect(booking).toMatchObject({ id: "hold-1" });
    expect(db.slotTemporaryBooking.create).toHaveBeenCalled();
  });

  it("rejects with SLOT_TEMP_BOOKED when another user already holds the slot", async () => {
    db.slotTemporaryBooking.deleteMany.mockResolvedValueOnce({});
    db.slotTemporaryBooking.findFirst.mockResolvedValueOnce({ id: "other-hold" });

    await expect(createTemporaryBooking("slot-1", "user-1")).rejects.toMatchObject({
      code: "SLOT_TEMP_BOOKED",
    });
    expect(db.slotTemporaryBooking.create).not.toHaveBeenCalled();
  });

  it("rejects with SLOT_TAKEN when a confirmed session already booked the slot", async () => {
    db.slotTemporaryBooking.deleteMany.mockResolvedValueOnce({});
    db.slotTemporaryBooking.findFirst.mockResolvedValueOnce(null);
    db.session.findFirst.mockResolvedValueOnce({ id: "s1", status: "APPROVED" });

    await expect(createTemporaryBooking("slot-1", "user-1")).rejects.toMatchObject({
      code: "SLOT_TAKEN",
    });
    expect(db.slotTemporaryBooking.create).not.toHaveBeenCalled();
  });
});

describe("getPaginatedSlots", () => {
  it("returns items + pagination and only queries non-deleted slots", async () => {
    db.sessionSlot.findMany.mockResolvedValueOnce([{ id: "a" }, { id: "b" }]);
    db.sessionSlot.count.mockResolvedValueOnce(25);

    const { items, pagination } = await getPaginatedSlots({ page: 2, pageSize: 10 });

    expect(items).toHaveLength(2);
    expect(pagination).toEqual({ total: 25, page: 2, pageSize: 10, pageCount: 3 });
    const findArgs = db.sessionSlot.findMany.mock.calls[0][0];
    expect(findArgs.where).toMatchObject({ deletedAt: null });
    expect(findArgs.skip).toBe(10); // (page-2 - 1) * 10
    expect(findArgs.take).toBe(10);
  });

  it("clamps page/pageSize to safe bounds", async () => {
    db.sessionSlot.findMany.mockResolvedValueOnce([]);
    db.sessionSlot.count.mockResolvedValueOnce(0);
    const { pagination } = await getPaginatedSlots({ page: 0, pageSize: 9999 });
    expect(pagination.page).toBe(1); // page floored to 1
    expect(pagination.pageSize).toBe(100); // pageSize capped at 100
  });
});
