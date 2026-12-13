import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Mock the data layer and Stripe client ---
vi.mock("@/lib/prisma", () => ({
  prisma: {
    payment: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    refund: { create: vi.fn(), update: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn() },
    session: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const stripeRefundsCreate = vi.fn();
vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({ refunds: { create: stripeRefundsCreate } }),
}));

import { prisma } from "@/lib/prisma";
import {
  createRefund,
  processGatewayRefund,
  syncExternalStripeRefund,
  markGatewayRefundFailed,
} from "@/services/refund.service";

const db = prisma as unknown as {
  payment: { findUnique: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  refund: { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
  session: { updateMany: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
  // Support both $transaction forms:
  //  - callback:  prisma.$transaction(async (tx) => {...})
  //  - array:     prisma.$transaction([p1, p2, ...])
  db.$transaction.mockImplementation((arg: unknown) => {
    if (typeof arg === "function") {
      return (arg as (tx: typeof prisma) => unknown)(prisma);
    }
    return Promise.all(arg as Promise<unknown>[]);
  });
});

const approvedPayment = {
  id: "pay-1",
  userId: "user-1",
  programmeId: "prog-1",
  status: "APPROVED",
  currency: "GBP",
  gatewayPaymentIntentId: "pi_123",
  gatewayTransactionId: "pi_123",
  user: { id: "user-1", fullName: "Jo", email: "jo@example.com" },
  programme: { id: "prog-1", title: "IELTS" },
  sessions: [],
};

describe("createRefund — manual vs gateway split", () => {
  it("manual refund with proof: completes and marks payment REFUNDED in one transaction", async () => {
    db.payment.findUnique.mockResolvedValueOnce(approvedPayment);
    db.refund.create.mockResolvedValueOnce({ id: "ref-1", status: "COMPLETED" });
    db.payment.update.mockResolvedValueOnce({ ...approvedPayment, status: "REFUNDED" });

    const { refund } = await createRefund({
      paymentId: "pay-1",
      amount: 200,
      currency: "GBP",
      reason: "Course cancelled by provider",
      method: "MANUAL",
      cancelSessions: true,
      proofUrl: "gs://bucket/proof.png",
    });

    expect(refund.status).toBe("COMPLETED");
    // Manual flow sets the payment to REFUNDED immediately
    expect(db.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "pay-1" }, data: { status: "REFUNDED" } })
    );
    // Sessions cancelled because cancelSessions=true
    expect(db.session.updateMany).toHaveBeenCalled();
  });

  it("gateway refund: only creates a PENDING refund, leaves payment APPROVED", async () => {
    db.payment.findUnique.mockResolvedValueOnce(approvedPayment);
    db.refund.create.mockResolvedValueOnce({ id: "ref-2", status: "PENDING" });

    const { refund } = await createRefund({
      paymentId: "pay-1",
      amount: 200,
      currency: "GBP",
      reason: "Customer requested refund",
      method: "PAYMENT_GATEWAY",
      cancelSessions: true,
    });

    expect(refund.status).toBe("PENDING");
    // Payment is NOT touched yet — that waits for Stripe success
    expect(db.payment.update).not.toHaveBeenCalled();
    expect(db.session.updateMany).not.toHaveBeenCalled();
  });

  it("rejects refunds for non-approved payments", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ ...approvedPayment, status: "SUBMITTED" });

    await expect(
      createRefund({
        paymentId: "pay-1",
        amount: 200,
        currency: "GBP",
        reason: "too early",
        method: "MANUAL",
        cancelSessions: false,
        proofUrl: "gs://x",
      })
    ).rejects.toThrow("Only approved payments can be refunded");
  });
});

describe("processGatewayRefund — Stripe-first", () => {
  it("calls Stripe first, then marks refund COMPLETED and payment REFUNDED", async () => {
    db.refund.findUnique.mockResolvedValueOnce({
      id: "ref-1",
      status: "PENDING",
      amount: 200,
      reason: "Customer requested refund",
      paymentId: "pay-1",
      payment: approvedPayment,
    });
    stripeRefundsCreate.mockResolvedValueOnce({ id: "re_123" });
    db.refund.update.mockResolvedValueOnce({ id: "ref-1", status: "COMPLETED" });
    db.payment.update.mockResolvedValueOnce({ id: "pay-1", status: "REFUNDED" });

    const result = await processGatewayRefund("ref-1", { cancelSessions: true });

    expect(stripeRefundsCreate).toHaveBeenCalledWith(
      expect.objectContaining({ payment_intent: "pi_123", amount: 20000 }),
      expect.objectContaining({ idempotencyKey: "refund-ref-1" })
    );
    expect(db.refund.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "COMPLETED", gatewayRefundId: "re_123" }) })
    );
    expect(db.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "pay-1" }, data: { status: "REFUNDED" } })
    );
    expect(result.status).toBe("COMPLETED");
  });

  it("on Stripe failure: marks refund FAILED and leaves the payment APPROVED", async () => {
    db.refund.findUnique.mockResolvedValueOnce({
      id: "ref-1",
      status: "PENDING",
      amount: 200,
      reason: "x",
      paymentId: "pay-1",
      payment: approvedPayment,
    });
    stripeRefundsCreate.mockRejectedValueOnce(new Error("card_declined"));
    db.refund.update.mockResolvedValueOnce({ id: "ref-1", status: "FAILED" });

    await expect(processGatewayRefund("ref-1")).rejects.toThrow("card_declined");

    expect(db.refund.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "FAILED" } })
    );
    // Critically: payment was never set to REFUNDED
    expect(db.payment.update).not.toHaveBeenCalled();
  });

  it("fails cleanly when no Stripe payment intent is on the payment", async () => {
    db.refund.findUnique.mockResolvedValueOnce({
      id: "ref-1",
      status: "PENDING",
      amount: 200,
      reason: "x",
      paymentId: "pay-1",
      payment: { ...approvedPayment, gatewayPaymentIntentId: null, gatewayTransactionId: null },
    });
    db.refund.update.mockResolvedValueOnce({ id: "ref-1", status: "FAILED" });

    await expect(processGatewayRefund("ref-1")).rejects.toThrow("No Stripe payment intent");
    expect(stripeRefundsCreate).not.toHaveBeenCalled();
    expect(db.payment.update).not.toHaveBeenCalled();
  });
});

describe("webhook refund sync", () => {
  it("syncExternalStripeRefund creates a refund + marks payment REFUNDED for a Dashboard refund", async () => {
    db.refund.findFirst.mockResolvedValueOnce(null); // not already synced
    db.payment.findFirst.mockResolvedValueOnce(approvedPayment);
    db.refund.create.mockResolvedValueOnce({ id: "ref-ext", status: "COMPLETED" });
    db.payment.update.mockResolvedValueOnce({ id: "pay-1", status: "REFUNDED" });

    const result = await syncExternalStripeRefund({
      paymentIntentId: "pi_123",
      stripeRefundId: "re_ext",
      amountMinor: 20000,
      currency: "gbp",
    });

    expect(result).toMatchObject({ status: "COMPLETED" });
    expect(db.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "REFUNDED" } })
    );
  });

  it("syncExternalStripeRefund is idempotent for an already-synced refund", async () => {
    db.refund.findFirst.mockResolvedValueOnce({ id: "ref-existing", gatewayRefundId: "re_ext" });

    const result = await syncExternalStripeRefund({
      paymentIntentId: "pi_123",
      stripeRefundId: "re_ext",
      amountMinor: 20000,
      currency: "gbp",
    });

    expect(result).toMatchObject({ id: "ref-existing" });
    expect(db.refund.create).not.toHaveBeenCalled();
    expect(db.payment.update).not.toHaveBeenCalled();
  });

  it("markGatewayRefundFailed marks the refund FAILED and restores the payment to APPROVED", async () => {
    db.refund.findFirst.mockResolvedValueOnce({
      id: "ref-1",
      status: "COMPLETED",
      paymentId: "pay-1",
      gatewayRefundId: "re_123",
      payment: approvedPayment,
    });
    db.refund.update.mockResolvedValueOnce({ id: "ref-1", status: "FAILED" });
    db.payment.update.mockResolvedValueOnce({ id: "pay-1", status: "APPROVED" });

    const result = await markGatewayRefundFailed("re_123");

    expect(db.refund.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "FAILED" } })
    );
    expect(db.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "APPROVED" } })
    );
    expect(result).toMatchObject({ status: "FAILED" });
  });
});
