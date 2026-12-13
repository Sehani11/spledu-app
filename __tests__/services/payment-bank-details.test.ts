import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    bankDetails: { findFirst: vi.fn(), update: vi.fn(), create: vi.fn() },
    payment: { findMany: vi.fn(), count: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import {
  getActiveBankDetails,
  upsertBankDetails,
  getPaymentsByUserId,
} from "@/services/payment.service";

const db = prisma as unknown as {
  bankDetails: { findFirst: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> };
  payment: { findMany: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation((arg: any) =>
    typeof arg === "function" ? arg(prisma) : Promise.all(arg)
  );
});

describe("getActiveBankDetails", () => {
  it("returns country-specific details when they exist", async () => {
    db.bankDetails.findFirst.mockResolvedValueOnce({ id: "lk", country: "LK" });
    const result = await getActiveBankDetails("LK");
    expect(result).toMatchObject({ country: "LK" });
    // only one lookup needed when the country match is found
    expect(db.bankDetails.findFirst).toHaveBeenCalledTimes(1);
  });

  it("falls back to default (country=null) when no country match exists", async () => {
    db.bankDetails.findFirst
      .mockResolvedValueOnce(null) // no LK details
      .mockResolvedValueOnce({ id: "default", country: null }); // default
    const result = await getActiveBankDetails("LK");
    expect(result).toMatchObject({ id: "default" });
    expect(db.bankDetails.findFirst.mock.calls[1][0].where).toMatchObject({ isActive: true, country: null });
  });

  it("queries default directly when no country is given", async () => {
    db.bankDetails.findFirst.mockResolvedValueOnce({ id: "default" });
    await getActiveBankDetails();
    expect(db.bankDetails.findFirst.mock.calls[0][0].where).toMatchObject({ isActive: true, country: null });
  });
});

describe("upsertBankDetails", () => {
  it("updates the existing active record for the country", async () => {
    db.bankDetails.findFirst.mockResolvedValueOnce({ id: "existing" });
    db.bankDetails.update.mockResolvedValueOnce({ id: "existing" });
    await upsertBankDetails({
      bankName: "B", accountName: "A", accountNumber: "1", sortCode: "12-34-56", country: "LK",
    });
    expect(db.bankDetails.update).toHaveBeenCalled();
    expect(db.bankDetails.create).not.toHaveBeenCalled();
  });

  it("creates a new active record when none exists", async () => {
    db.bankDetails.findFirst.mockResolvedValueOnce(null);
    db.bankDetails.create.mockResolvedValueOnce({ id: "new" });
    await upsertBankDetails({
      bankName: "B", accountName: "A", accountNumber: "1", sortCode: "12-34-56",
    });
    expect(db.bankDetails.create.mock.calls[0][0].data).toMatchObject({ isActive: true, country: null });
  });
});

describe("getPaymentsByUserId", () => {
  it("scopes to the user, applies a status filter, and paginates", async () => {
    db.payment.findMany.mockResolvedValueOnce([{ id: "p1", sessions: [] }]);
    db.payment.count.mockResolvedValueOnce(1);
    const { payments, pagination } = await getPaymentsByUserId("u1", { status: "APPROVED" }, { page: 1, pageSize: 10 });
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ id: "p1", hasSession: false, bookingAttempt: null });
    expect(pagination).toMatchObject({ total: 1, page: 1, pageSize: 10 });
    expect(db.payment.findMany.mock.calls[0][0].where).toMatchObject({
      userId: "u1", status: "APPROVED", deletedAt: null,
    });
  });
});
