import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    recurringSlotTemplate: { findMany: vi.fn() },
    sessionSlot: { groupBy: vi.fn() },
    session: { findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  getAllRecurringTemplates,
  getAffectedSessionsForTemplate,
} from "@/services/recurring-slot.service";

const db = prisma as unknown as {
  recurringSlotTemplate: { findMany: ReturnType<typeof vi.fn> };
  sessionSlot: { groupBy: ReturnType<typeof vi.fn> };
  session: { findMany: ReturnType<typeof vi.fn> };
};

beforeEach(() => vi.clearAllMocks());

describe("getAllRecurringTemplates", () => {
  it("annotates each template with its upcoming-slot count", async () => {
    db.recurringSlotTemplate.findMany.mockResolvedValueOnce([
      { id: "t1", dayOfWeek: 1 },
      { id: "t2", dayOfWeek: 3 },
    ]);
    db.sessionSlot.groupBy.mockResolvedValueOnce([
      { recurringTemplateId: "t1", _count: { id: 5 } },
    ]);

    const result = await getAllRecurringTemplates();

    expect(result.find((t) => t.id === "t1")!.upcomingSlotsCount).toBe(5);
    expect(result.find((t) => t.id === "t2")!.upcomingSlotsCount).toBe(0); // no slots → 0
    // counts only future, non-deleted slots
    expect(db.sessionSlot.groupBy.mock.calls[0][0].where).toMatchObject({ deletedAt: null });
    expect(db.sessionSlot.groupBy.mock.calls[0][0].where.date.gte).toBeInstanceOf(Date);
  });
});

describe("getAffectedSessionsForTemplate", () => {
  it("returns active future sessions booked into the template's slots", async () => {
    db.session.findMany.mockResolvedValueOnce([{ id: "s1" }]);
    const result = await getAffectedSessionsForTemplate("t1");
    expect(result).toHaveLength(1);
    const where = db.session.findMany.mock.calls[0][0].where;
    expect(where.slot).toEqual({ recurringTemplateId: "t1" });
    expect(where.status).toEqual({ in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] });
    expect(where.preferredDate.gte).toBeInstanceOf(Date);
  });
});
