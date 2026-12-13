import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    recurringSlotTemplate: { create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
    sessionSlot: { createMany: vi.fn(), updateMany: vi.fn(), groupBy: vi.fn() },
    session: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import {
  createRecurringTemplate,
  deleteRecurringTemplate,
} from "@/services/recurring-slot.service";

const db = prisma as unknown as {
  recurringSlotTemplate: { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
  sessionSlot: { createMany: ReturnType<typeof vi.fn>; updateMany: ReturnType<typeof vi.fn>; groupBy: ReturnType<typeof vi.fn> };
  session: { findMany: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation((arg: any) =>
    typeof arg === "function" ? arg(prisma) : Promise.all(arg)
  );
  db.recurringSlotTemplate.create.mockResolvedValue({ id: "tmpl-1" });
  db.recurringSlotTemplate.update.mockResolvedValue({ id: "tmpl-1" });
  db.sessionSlot.createMany.mockResolvedValue({ count: 0 });
  db.sessionSlot.updateMany.mockResolvedValue({ count: 0 });
});

describe("createRecurringTemplate — date generation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-01T08:00:00Z")); // fixed "today"
  });
  afterEach(() => vi.useRealTimers());

  it("generates one slot per matching weekday from tomorrow to repeatUntil", async () => {
    const dayOfWeek = 3; // Wednesday
    const result = await createRecurringTemplate({
      dayOfWeek,
      startTime: "09:00",
      endTime: "10:00",
      sessionType: "ONE_ON_ONE",
      repeatUntil: new Date("2026-07-29T00:00:00Z"),
    });

    expect(db.recurringSlotTemplate.create).toHaveBeenCalledOnce();
    expect(db.sessionSlot.createMany).toHaveBeenCalledOnce();

    const rows = db.sessionSlot.createMany.mock.calls[0][0].data as Array<{ date: Date }>;
    expect(rows.length).toBe(result.slotsCreated);
    expect(rows.length).toBeGreaterThan(0);
    // Every generated slot is on the requested weekday and carries the template id
    for (const row of rows) {
      expect(new Date(row.date).getDay()).toBe(dayOfWeek);
    }
    expect((db.sessionSlot.createMany.mock.calls[0][0].data[0] as any).recurringTemplateId).toBe("tmpl-1");
  });

  it("creates the template but no slots when no weekday falls in range", async () => {
    const result = await createRecurringTemplate({
      dayOfWeek: 3,
      startTime: "09:00",
      endTime: "10:00",
      sessionType: "ONE_ON_ONE",
      repeatUntil: new Date("2026-07-02T00:00:00Z"), // only tomorrow (Thu) — no Wednesday
    });

    expect(db.recurringSlotTemplate.create).toHaveBeenCalledOnce();
    expect(db.sessionSlot.createMany).not.toHaveBeenCalled();
    expect(result.slotsCreated).toBe(0);
  });
});

describe("deleteRecurringTemplate — preserves booked slots", () => {
  it("soft-deletes future unbooked slots and excludes slots with active sessions", async () => {
    db.session.findMany.mockResolvedValueOnce([{ slotId: "slot-booked-1" }, { slotId: "slot-booked-2" }]);

    const result = await deleteRecurringTemplate("tmpl-1");

    expect(result.bookedSlotsPreserved).toBe(2);
    // updateMany excludes the booked slot ids
    const updateArgs = db.sessionSlot.updateMany.mock.calls[0][0];
    expect(updateArgs.where.id).toEqual({ notIn: ["slot-booked-1", "slot-booked-2"] });
    expect(updateArgs.data.deletedAt).toBeInstanceOf(Date);
    // template itself soft-deleted
    expect(db.recurringSlotTemplate.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "tmpl-1" }, data: expect.objectContaining({ deletedAt: expect.any(Date) }) })
    );
  });

  it("deletes all future slots when none are booked", async () => {
    db.session.findMany.mockResolvedValueOnce([]);
    const result = await deleteRecurringTemplate("tmpl-1");
    expect(result.bookedSlotsPreserved).toBe(0);
    // no notIn filter when nothing to exclude
    expect(db.sessionSlot.updateMany.mock.calls[0][0].where.id).toBeUndefined();
  });
});
