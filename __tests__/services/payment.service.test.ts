import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Mock the data layer so no real DB connection is made ---
vi.mock("@/lib/prisma", () => ({
  prisma: {
    payment: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
  },
}));

import { prisma } from "../.././lib/prisma";
import {
  createPayment,
  handleStripePaymentSuccess,
  getAllPayments,
} from "../.././services/payment.service";

// Typed handle to the mocked prisma client
const db = prisma as unknown as {
  payment: {
    findMany: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createPayment — dedup", () => {
  it("creates a new MANUAL payment when none exists", async () => {
    // First findMany (existing check) → none; second (race check) → only the new one
    const created = {
      id: "pay-1",
      method: "MANUAL",
      currency: "GBP",
      amount: 200,
      status: "PENDING",
    };
    db.payment.findMany.mockResolvedValueOnce([]); // existing check
    db.payment.create.mockResolvedValueOnce(created);
    db.payment.findMany.mockResolvedValueOnce([created]); // post-create race check

    const result = await createPayment({
      userId: "user-1",
      programmeId: "prog-1",
      amount: 200,
    });

    expect(db.payment.create).toHaveBeenCalledOnce();
    // Defaults: MANUAL method, GBP currency
    expect(db.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ method: "MANUAL", currency: "GBP", status: "PENDING" }),
      })
    );
    expect(result).toEqual(created);
  });

  it("reuses an existing pending MANUAL payment instead of creating a duplicate", async () => {
    const existing = {
      id: "pay-existing",
      method: "MANUAL",
      currency: "GBP",
      amount: 200,
      status: "PENDING",
    };
    db.payment.findMany.mockResolvedValueOnce([existing]);

    const result = await createPayment({
      userId: "user-1",
      programmeId: "prog-1",
      amount: 200,
    });

    expect(result).toEqual(existing);
    expect(db.payment.create).not.toHaveBeenCalled();
  });

  it("scopes the dedup query by method and currency (manual cannot match a gateway record)", async () => {
    db.payment.findMany.mockResolvedValueOnce([]);
    db.payment.create.mockResolvedValueOnce({ id: "pay-2" });
    db.payment.findMany.mockResolvedValueOnce([{ id: "pay-2" }]);

    await createPayment({
      userId: "user-1",
      programmeId: "prog-1",
      amount: 200,
      method: "PAYMENT_GATEWAY",
      currency: "LKR",
    });

    expect(db.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          method: "PAYMENT_GATEWAY",
          currency: "LKR",
          amount: 200,
        }),
      })
    );
  });

  it("auto-approves zero-amount payments", async () => {
    db.payment.findMany.mockResolvedValueOnce([]);
    db.payment.create.mockResolvedValueOnce({ id: "pay-free", status: "APPROVED" });
    db.payment.findMany.mockResolvedValueOnce([{ id: "pay-free" }]);

    await createPayment({ userId: "user-1", programmeId: "prog-1", amount: 0 });

    expect(db.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "APPROVED", paidAt: expect.any(Date) }),
      })
    );
  });
});

describe("handleStripePaymentSuccess — amount verification", () => {
  const basePayment = {
    id: "pay-1",
    amount: 200,
    currency: "GBP",
    status: "SUBMITTED",
  };

  it("approves and stores the payment intent id when the amount matches", async () => {
    db.payment.findUnique.mockResolvedValueOnce(basePayment);
    db.payment.update.mockResolvedValueOnce({ ...basePayment, status: "APPROVED" });

    const result = await handleStripePaymentSuccess({
      paymentId: "pay-1",
      stripePaymentIntentId: "pi_123",
      stripeSessionId: "cs_123",
      amountTotal: 20000, // £200.00 in minor units
      currency: "gbp",
    });

    expect(db.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pay-1" },
        data: expect.objectContaining({
          status: "APPROVED",
          gatewayPaymentIntentId: "pi_123",
          gatewayTransactionId: "pi_123",
          paidAt: expect.any(Date),
        }),
      })
    );
    expect(result).not.toBeNull();
  });

  it("does NOT approve when the captured amount mismatches, and returns null", async () => {
    db.payment.findUnique.mockResolvedValueOnce(basePayment);
    db.payment.update.mockResolvedValueOnce({ ...basePayment });

    const result = await handleStripePaymentSuccess({
      paymentId: "pay-1",
      stripePaymentIntentId: "pi_123",
      stripeSessionId: "cs_123",
      amountTotal: 100, // £1.00 — tampered/incorrect
      currency: "gbp",
    });

    expect(result).toBeNull();
    // It records gateway IDs for investigation but never sets APPROVED
    const updateArg = db.payment.update.mock.calls[0][0];
    expect(updateArg.data.status).toBeUndefined();
    expect(updateArg.data.gatewayPaymentIntentId).toBe("pi_123");
  });

  it("does NOT approve when the currency mismatches", async () => {
    db.payment.findUnique.mockResolvedValueOnce(basePayment);
    db.payment.update.mockResolvedValueOnce({ ...basePayment });

    const result = await handleStripePaymentSuccess({
      paymentId: "pay-1",
      stripePaymentIntentId: "pi_123",
      stripeSessionId: "cs_123",
      amountTotal: 20000,
      currency: "usd", // payment is GBP
    });

    expect(result).toBeNull();
  });

  it("is idempotent — an already-approved payment is returned untouched", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ ...basePayment, status: "APPROVED" });

    const result = await handleStripePaymentSuccess({
      paymentId: "pay-1",
      stripePaymentIntentId: "pi_123",
      stripeSessionId: "cs_123",
      amountTotal: 20000,
      currency: "gbp",
    });

    expect(db.payment.update).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: "APPROVED" });
  });
});

describe("getAllPayments — refundedAmount", () => {
  it("sums completed refunds and strips the raw refunds relation", async () => {
    db.payment.findMany.mockResolvedValueOnce([
      {
        id: "p1",
        amount: 200,
        currency: "GBP",
        status: "REFUNDED",
        refunds: [{ amount: 30 }, { amount: 20 }], // partial refunds totalling 50
        sessions: [{ sessionType: "ONE_ON_ONE" }],
      },
      {
        id: "p2",
        amount: 100,
        currency: "GBP",
        status: "APPROVED",
        refunds: [],
        sessions: [{ sessionType: "GROUP" }],
      },
    ]);
    db.payment.count.mockResolvedValueOnce(2);

    const { payments } = await getAllPayments();

    expect(payments[0]).toMatchObject({
      id: "p1",
      refundedAmount: 50,
      sessionType: "ONE_ON_ONE",
    });
    // The raw relations are removed so only the computed fields are exposed
    expect(payments[0]).not.toHaveProperty("refunds");
    expect(payments[0]).not.toHaveProperty("sessions");
    expect(payments[1]).toMatchObject({
      id: "p2",
      refundedAmount: 0,
      sessionType: "GROUP",
    });
  });

  it("exposes sessionType as null when the payment has no linked session", async () => {
    db.payment.findMany.mockResolvedValueOnce([
      { id: "p3", amount: 50, currency: "GBP", status: "PENDING", refunds: [], sessions: [] },
    ]);
    db.payment.count.mockResolvedValueOnce(1);

    const { payments } = await getAllPayments();

    expect(payments[0]).toMatchObject({ id: "p3", sessionType: null });
  });

  it("only includes COMPLETED refunds in the query", async () => {
    db.payment.findMany.mockResolvedValueOnce([]);
    db.payment.count.mockResolvedValueOnce(0);

    await getAllPayments();

    expect(db.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          refunds: expect.objectContaining({
            where: { status: "COMPLETED" },
          }),
        }),
      })
    );
  });
});
