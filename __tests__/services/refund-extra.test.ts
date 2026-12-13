import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    refund: { findUnique: vi.fn(), update: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    session: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import {
  completeManualRefund,
  cancelRefundSessions,
  getAllRefunds,
} from "@/services/refund.service";

const db = prisma as unknown as {
  refund: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn> };
  session: { updateMany: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation((arg: any) =>
    typeof arg === "function" ? arg(prisma) : Promise.all(arg)
  );
});

describe("completeManualRefund", () => {
  it("completes a PENDING refund with proof and a processed timestamp", async () => {
    db.refund.findUnique.mockResolvedValueOnce({ id: "r1", status: "PENDING" });
    db.refund.update.mockImplementationOnce(async (args: any) => args.data);
    await completeManualRefund("r1", "gs://proof.png");
    const data = db.refund.update.mock.calls[0][0].data;
    expect(data).toMatchObject({ status: "COMPLETED", proofUrl: "gs://proof.png" });
    expect(data.processedAt).toBeInstanceOf(Date);
  });

  it("only completes PENDING refunds", async () => {
    db.refund.findUnique.mockResolvedValueOnce({ id: "r1", status: "COMPLETED" });
    await expect(completeManualRefund("r1", "x")).rejects.toThrow(/Only pending/);
  });

  it("throws P2025 when missing", async () => {
    db.refund.findUnique.mockResolvedValueOnce(null);
    await expect(completeManualRefund("x", "p")).rejects.toMatchObject({ code: "P2025" });
  });
});

describe("cancelRefundSessions", () => {
  it("cancels sessions and marks the refund's sessionsCancelled flag", async () => {
    db.refund.findUnique.mockResolvedValueOnce({
      id: "r1", paymentId: "p1", reason: "x", sessionsCancelled: false,
      payment: { id: "p1", userId: "u1", programmeId: "prog-1" },
    });
    db.session.updateMany.mockResolvedValueOnce({ count: 2 });
    db.refund.update.mockResolvedValueOnce({ id: "r1", sessionsCancelled: true });

    await cancelRefundSessions("r1");

    expect(db.session.updateMany).toHaveBeenCalled();
    expect(db.refund.update.mock.calls[0][0].data).toEqual({ sessionsCancelled: true });
  });

  it("refuses to double-cancel sessions", async () => {
    db.refund.findUnique.mockResolvedValueOnce({
      id: "r1", sessionsCancelled: true, payment: { id: "p1", userId: "u1", programmeId: null },
    });
    await expect(cancelRefundSessions("r1")).rejects.toThrow(/already been cancelled/);
    expect(db.session.updateMany).not.toHaveBeenCalled();
  });

  it("throws P2025 when the refund is missing", async () => {
    db.refund.findUnique.mockResolvedValueOnce(null);
    await expect(cancelRefundSessions("x")).rejects.toMatchObject({ code: "P2025" });
  });
});

describe("getAllRefunds", () => {
  it("returns refunds with pagination and applies a status filter", async () => {
    db.refund.findMany.mockResolvedValueOnce([{ id: "r1" }]);
    db.refund.count.mockResolvedValueOnce(1);
    const { refunds, pagination } = await getAllRefunds({ status: "PENDING" }, { page: 1, pageSize: 10 });
    expect(refunds).toHaveLength(1);
    expect(pagination).toMatchObject({ total: 1, page: 1, pageSize: 10, pageCount: 1 });
    expect(db.refund.findMany.mock.calls[0][0].where).toMatchObject({ status: "PENDING" });
  });
});
