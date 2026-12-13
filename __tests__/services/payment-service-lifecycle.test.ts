import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    payment: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

const stripeSessionsCreate = vi.fn();
const stripeSessionsRetrieve = vi.fn();
vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    checkout: { sessions: { create: stripeSessionsCreate, retrieve: stripeSessionsRetrieve } },
  }),
}));

import { prisma } from "@/lib/prisma";
import {
  submitPaymentProof,
  approvePayment,
  rejectPayment,
  handleStripePaymentFailure,
  openStripeCheckout,
} from "@/services/payment.service";

const db = prisma as unknown as {
  payment: {
    findMany: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  db.payment.update.mockImplementation(async (args: any) => ({ id: args.where.id, ...args.data }));
});

// ───────────────────────── manual proof upload ─────────────────────────

describe("submitPaymentProof", () => {
  it("attaches proof and moves PENDING → SUBMITTED", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "PENDING" });
    await submitPaymentProof("p1", "gs://bucket/proof.png");
    const data = db.payment.update.mock.calls[0][0].data;
    expect(data).toMatchObject({ status: "SUBMITTED", proofUrl: "gs://bucket/proof.png" });
  });

  it("allows re-upload after a REJECTED payment", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "REJECTED" });
    await submitPaymentProof("p1", "gs://bucket/new.png");
    expect(db.payment.update.mock.calls[0][0].data.status).toBe("SUBMITTED");
  });

  it("blocks re-submitting an already SUBMITTED payment", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "SUBMITTED" });
    await expect(submitPaymentProof("p1", "x")).rejects.toThrow(/already been submitted/);
  });

  it("blocks uploading proof for an APPROVED payment", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "APPROVED" });
    await expect(submitPaymentProof("p1", "x")).rejects.toThrow(/already been approved/);
  });

  it("throws P2025 when the payment does not exist", async () => {
    db.payment.findUnique.mockResolvedValueOnce(null);
    await expect(submitPaymentProof("missing", "x")).rejects.toMatchObject({ code: "P2025" });
  });
});

// ───────────────────────── admin approve / reject ─────────────────────────

describe("approvePayment", () => {
  it("moves SUBMITTED → APPROVED", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "SUBMITTED" });
    await approvePayment("p1");
    expect(db.payment.update.mock.calls[0][0].data.status).toBe("APPROVED");
    // guarded update: only flips when still SUBMITTED
    expect(db.payment.update.mock.calls[0][0].where).toMatchObject({ id: "p1", status: "SUBMITTED" });
  });

  it("only approves SUBMITTED payments", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "PENDING" });
    await expect(approvePayment("p1")).rejects.toThrow(/Only submitted/);
  });

  it("throws P2025 when missing", async () => {
    db.payment.findUnique.mockResolvedValueOnce(null);
    await expect(approvePayment("x")).rejects.toMatchObject({ code: "P2025" });
  });
});

describe("rejectPayment", () => {
  it("moves SUBMITTED → REJECTED with a reason", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "SUBMITTED" });
    await rejectPayment("p1", "Blurry receipt");
    expect(db.payment.update.mock.calls[0][0].data).toMatchObject({
      status: "REJECTED", rejectionReason: "Blurry receipt",
    });
  });

  it("only rejects SUBMITTED payments", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "APPROVED" });
    await expect(rejectPayment("p1", "x")).rejects.toThrow(/Only submitted/);
  });
});

// ───────────────────────── gateway failure (webhook) ─────────────────────────

describe("handleStripePaymentFailure", () => {
  it("marks a non-approved payment REJECTED with the failure reason", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "SUBMITTED" });
    await handleStripePaymentFailure({ paymentId: "p1", reason: "card_declined" });
    expect(db.payment.update.mock.calls[0][0].data).toMatchObject({
      status: "REJECTED", rejectionReason: "card_declined",
    });
  });

  it("never reverts an already APPROVED payment (late/duplicate failure event)", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "p1", status: "APPROVED" });
    const result = await handleStripePaymentFailure({ paymentId: "p1" });
    expect(db.payment.update).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: "APPROVED" });
  });

  it("throws when the payment cannot be found", async () => {
    db.payment.findUnique.mockResolvedValueOnce(null);
    await expect(handleStripePaymentFailure({ paymentId: "missing" })).rejects.toThrow(/not found/);
  });
});

// ───────────────────────── Stripe checkout session ─────────────────────────

describe("openStripeCheckout", () => {
  // openStripeCheckout takes an already-created payment (the route creates it + the
  // PAYMENT_PENDING session first); it only opens the Stripe session and flips to SUBMITTED.
  it("creates a Stripe Checkout Session with an expiry and marks the payment SUBMITTED", async () => {
    stripeSessionsCreate.mockResolvedValueOnce({ id: "cs_123", url: "https://stripe/checkout" });

    const { checkoutUrl } = await openStripeCheckout(
      { id: "p1", userId: "u1", amount: 200, currency: "GBP", programmeId: "prog-1", gatewaySessionId: null },
      { userEmail: "u@x.com", programmeTitle: "IELTS" }
    );

    const arg = stripeSessionsCreate.mock.calls[0][0];
    expect(arg.line_items[0].price_data.currency).toBe("gbp");
    expect(arg.line_items[0].price_data.unit_amount).toBe(20000);
    expect(arg.metadata.paymentId).toBe("p1");
    expect(arg.payment_intent_data.metadata.paymentId).toBe("p1"); // propagated for failure webhook
    // The session expires so an abandoned checkout's webhook frees the slot (Stripe min 30m).
    expect(arg.expires_at).toBeGreaterThan(Math.floor(Date.now() / 1000) + 29 * 60);

    const update = db.payment.update.mock.calls.at(-1)![0].data;
    expect(update).toMatchObject({ gatewaySessionId: "cs_123", status: "SUBMITTED" });
    expect(checkoutUrl).toBe("https://stripe/checkout");
  });

  it("builds an LKR line item when currency is LKR", async () => {
    stripeSessionsCreate.mockResolvedValueOnce({ id: "cs_lkr", url: "https://stripe/lkr" });

    await openStripeCheckout(
      { id: "p2", userId: "u1", amount: 60000, currency: "LKR", programmeId: "prog-1", gatewaySessionId: null },
      { userEmail: "u@x.com", programmeTitle: "IELTS" }
    );

    const arg = stripeSessionsCreate.mock.calls[0][0];
    expect(arg.line_items[0].price_data.currency).toBe("lkr");
    expect(arg.line_items[0].price_data.unit_amount).toBe(6000000);
  });
});
