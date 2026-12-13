import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    session: { findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  getSessionsByUserId,
  getSessionsByTutorId,
  getAllSessions,
  getSessionsForTutorReview,
  getSessionDetailById,
} from "@/services/session.service";

const db = prisma as unknown as {
  session: { findMany: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
};

beforeEach(() => {
  vi.clearAllMocks();
  db.session.findMany.mockResolvedValue([]);
  db.session.count.mockResolvedValue(0);
});

describe("getSessionsByUserId", () => {
  it("scopes to the user, excludes deleted, and supports a status-in filter", async () => {
    await getSessionsByUserId("u1", { statusIn: ["PENDING", "TUTOR_REVIEW", "APPROVED"], page: 2, limit: 5 });
    const args = db.session.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({ userId: "u1", deletedAt: null, status: { in: ["PENDING", "TUTOR_REVIEW", "APPROVED"] } });
    expect(args.skip).toBe(5); // (page 2 - 1) * limit 5
    expect(args.take).toBe(5);
  });

  it("orders upcoming sessions ascending and past (COMPLETED) descending", async () => {
    await getSessionsByUserId("u1", { statusIn: ["PENDING", "APPROVED"] });
    expect(db.session.findMany.mock.calls[0][0].orderBy).toEqual({ preferredDate: "asc" });

    await getSessionsByUserId("u1", { statusIn: ["COMPLETED", "REJECTED", "CANCELLED"] });
    expect(db.session.findMany.mock.calls[1][0].orderBy).toEqual({ preferredDate: "desc" });
  });
});

describe("getSessionsByTutorId / getSessionsForTutorReview", () => {
  it("includes assigned sessions (minus PAYMENT_PENDING) AND pending preferred-tutor sessions", async () => {
    await getSessionsByTutorId("t1");
    const where = db.session.findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual([
      { tutorId: "t1", status: { not: "PAYMENT_PENDING" } },
      { preferredTutorId: "t1", status: "PENDING" },
    ]);
  });

  it("drops the preferred-tutor branch when filtering by a non-PENDING status", async () => {
    await getSessionsByTutorId("t1", { status: "APPROVED" });
    const where = db.session.findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual([{ tutorId: "t1", status: "APPROVED" }]);
  });

  it("getSessionsForTutorReview returns a paginated envelope", async () => {
    db.session.findMany.mockResolvedValueOnce([{ id: "s1" }]);
    db.session.count.mockResolvedValueOnce(1);
    const { sessions, pagination } = await getSessionsForTutorReview("t1");
    expect(sessions).toHaveLength(1);
    expect(pagination).toMatchObject({ total: 1, pageCount: 1 });
  });
});

describe("getAllSessions — admin filters", () => {
  it("adminOnly restricts to consultation OR unassigned programme sessions", async () => {
    await getAllSessions({ adminOnly: true });
    const where = db.session.findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual([
      { sessionCategory: "GENERAL" },
      { sessionCategory: "PROGRAM", preferredTutorId: null },
    ]);
  });

  it("applies a status filter and caps pageSize at 100", async () => {
    db.session.count.mockResolvedValueOnce(5);
    const { pagination } = await getAllSessions({ status: "APPROVED" }, { pageSize: 9999 });
    expect(db.session.findMany.mock.calls[0][0].where).toMatchObject({ status: "APPROVED" });
    expect(pagination.pageSize).toBe(100);
  });
});

describe("getSessionDetailById — enrichment", () => {
  it("returns null when the session is not found", async () => {
    db.session.findFirst.mockResolvedValueOnce(null);
    expect(await getSessionDetailById("missing")).toBeNull();
  });

  it("enriches with the learner's completed-session count", async () => {
    db.session.findFirst.mockResolvedValueOnce({ id: "s1", userId: "u1" });
    db.session.count.mockResolvedValueOnce(4); // completed sessions
    const result = await getSessionDetailById("s1");
    expect(result).toMatchObject({ id: "s1", learnerCompletedSessions: 4, learnerAssessment: null });
  });
});
