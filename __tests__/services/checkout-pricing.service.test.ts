import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    programme: { findUnique: vi.fn() },
    programmeCountryPrice: { findMany: vi.fn() },
    systemConfig: { findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  resolveCheckoutPrice,
  CheckoutPricingError,
} from "@/services/checkout-pricing.service";

const db = prisma as unknown as {
  programme: { findUnique: ReturnType<typeof vi.fn> };
  programmeCountryPrice: { findMany: ReturnType<typeof vi.fn> };
  systemConfig: { findMany: ReturnType<typeof vi.fn> };
};

beforeEach(() => {
  vi.clearAllMocks();
  db.programmeCountryPrice.findMany.mockResolvedValue([]);
  db.systemConfig.findMany.mockResolvedValue([]);
});

describe("resolveCheckoutPrice — programme (full, 1-on-1)", () => {
  it("uses hourly rate × session hours in GBP for a non-LK user", async () => {
    db.programme.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      title: "IELTS",
      liveHourlyRate: 25,
      sessionTimePeriod: 8,
      price: 500,
      deliveryPricing: {},
    });

    const price = await resolveCheckoutPrice({
      kind: "PROGRAMME_FULL",
      programmeId: "prog-1",
      country: "GB",
    });

    expect(price).toEqual({ amount: 200, currency: "GBP", title: "IELTS" });
  });

  it("falls back to the fixed programme price when no hourly rate is set", async () => {
    db.programme.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      title: "IELTS",
      liveHourlyRate: null,
      sessionTimePeriod: 8,
      price: 450,
      deliveryPricing: {},
    });

    const price = await resolveCheckoutPrice({
      kind: "PROGRAMME_FULL",
      programmeId: "prog-1",
      country: "GB",
    });

    expect(price.amount).toBe(450);
    expect(price.currency).toBe("GBP");
  });

  it("uses the LKR country price (hourly × hours) for an LK user", async () => {
    db.programme.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      title: "IELTS",
      liveHourlyRate: 25,
      sessionTimePeriod: 8,
      price: 500,
      deliveryPricing: {},
    });
    db.programmeCountryPrice.findMany.mockResolvedValueOnce([
      { deliveryType: "live", price: 5000, currency: "LKR" },
    ]);

    const price = await resolveCheckoutPrice({
      kind: "PROGRAMME_FULL",
      programmeId: "prog-1",
      country: "LK",
    });

    expect(price).toEqual({ amount: 40000, currency: "LKR", title: "IELTS" });
  });

  it("charges LKR rate × liveSessionDurationHours (real shape: sessionTimePeriod null)", async () => {
    // Programmes created via the admin form set liveSessionDurationHours, NOT the
    // legacy sessionTimePeriod (null). The LKR amount must still be rate × duration —
    // matching the GBP path and every price display — not rate × 1.
    db.programme.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      title: "IELTS",
      liveHourlyRate: 20,
      liveSessionDurationHours: 2,
      sessionTimePeriod: null,
      price: 40,
      deliveryPricing: {},
    });
    db.programmeCountryPrice.findMany.mockResolvedValueOnce([
      { deliveryType: "live", price: 15000, currency: "LKR" },
    ]);

    const price = await resolveCheckoutPrice({
      kind: "PROGRAMME_FULL",
      programmeId: "prog-1",
      country: "LK",
    });

    expect(price).toEqual({ amount: 30000, currency: "LKR", title: "IELTS" });
  });

  it("charges GBP rate × liveSessionDurationHours (real shape: sessionTimePeriod null)", async () => {
    db.programme.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      title: "IELTS",
      liveHourlyRate: 20,
      liveSessionDurationHours: 2,
      sessionTimePeriod: null,
      // A multi-delivery programme's `price` is the MIN across types, so it can't be
      // trusted as the live price — the rate × duration must win.
      price: 10,
      deliveryPricing: {},
    });

    const price = await resolveCheckoutPrice({
      kind: "PROGRAMME_FULL",
      programmeId: "prog-1",
      country: "GB",
    });

    expect(price).toEqual({ amount: 40, currency: "GBP", title: "IELTS" });
  });

  it("falls back to GBP for an LK user when no LKR price is configured", async () => {
    db.programme.findUnique.mockResolvedValueOnce({
      id: "prog-1",
      title: "IELTS",
      liveHourlyRate: 25,
      sessionTimePeriod: 8,
      price: 500,
      deliveryPricing: {},
    });
    db.programmeCountryPrice.findMany.mockResolvedValueOnce([]); // no LK price

    const price = await resolveCheckoutPrice({
      kind: "PROGRAMME_FULL",
      programmeId: "prog-1",
      country: "LK",
    });

    expect(price.currency).toBe("GBP");
    expect(price.amount).toBe(200);
  });

  it("throws a CheckoutPricingError when the programme does not exist", async () => {
    db.programme.findUnique.mockResolvedValueOnce(null);

    await expect(
      resolveCheckoutPrice({ kind: "PROGRAMME_FULL", programmeId: "missing", country: "GB" })
    ).rejects.toBeInstanceOf(CheckoutPricingError);
  });
});

describe("resolveCheckoutPrice — general consultation", () => {
  it("uses the GBP consultation rate × hours", async () => {
    db.systemConfig.findMany.mockResolvedValueOnce([
      { key: "general_session_hourly_rate", value: "30" },
    ]);

    const price = await resolveCheckoutPrice({
      kind: "GENERAL",
      sessionType: "ONE_ON_ONE",
      hours: 2,
      country: "GB",
    });

    expect(price).toEqual({ amount: 60, currency: "GBP", title: "Consultation Session" });
  });

  it("uses the LKR consultation rate for an LK user", async () => {
    db.systemConfig.findMany.mockResolvedValueOnce([
      { key: "general_session_hourly_rate", value: "30" },
      { key: "general_session_lk_hourly_rate", value: "4000" },
    ]);

    const price = await resolveCheckoutPrice({
      kind: "GENERAL",
      sessionType: "ONE_ON_ONE",
      hours: 1,
      country: "LK",
    });

    expect(price).toEqual({ amount: 4000, currency: "LKR", title: "Consultation Session" });
  });

  it("resolves a FREE (zero) consultation when no rate is configured", async () => {
    db.systemConfig.findMany.mockResolvedValueOnce([]);
    // Ensure env fallbacks don't accidentally provide a rate
    const prevGbp = process.env.NEXT_PUBLIC_GENERAL_SESSION_HOURLY_RATE;
    delete process.env.NEXT_PUBLIC_GENERAL_SESSION_HOURLY_RATE;

    const price = await resolveCheckoutPrice({
      kind: "GENERAL",
      sessionType: "ONE_ON_ONE",
      hours: 1,
      country: "GB",
    });
    expect(price).toEqual({ amount: 0, currency: "GBP", title: "Consultation Session" });

    if (prevGbp !== undefined) process.env.NEXT_PUBLIC_GENERAL_SESSION_HOURLY_RATE = prevGbp;
  });

  it("LK with a configured 0 LKR rate is FREE (LKR) — it does NOT fall back to GBP", async () => {
    // Mirrors the reported config: LKR 0, GBP £2, geo LK → free, not £2.
    db.systemConfig.findMany.mockResolvedValueOnce([
      { key: "general_session_lk_hourly_rate", value: "0" },
      { key: "general_session_hourly_rate", value: "2" },
    ]);
    const prevLk = process.env.NEXT_PUBLIC_GENERAL_SESSION_LK_HOURLY_RATE;
    delete process.env.NEXT_PUBLIC_GENERAL_SESSION_LK_HOURLY_RATE;

    const price = await resolveCheckoutPrice({
      kind: "GENERAL",
      sessionType: "ONE_ON_ONE",
      hours: 2,
      country: "LK",
    });
    expect(price).toEqual({ amount: 0, currency: "LKR", title: "Consultation Session" });

    if (prevLk !== undefined) process.env.NEXT_PUBLIC_GENERAL_SESSION_LK_HOURLY_RATE = prevLk;
  });

  it("LK with NO LKR rate configured falls back to the GBP rate", async () => {
    db.systemConfig.findMany.mockResolvedValueOnce([
      { key: "general_session_hourly_rate", value: "2" },
    ]);
    const prevLk = process.env.NEXT_PUBLIC_GENERAL_SESSION_LK_HOURLY_RATE;
    delete process.env.NEXT_PUBLIC_GENERAL_SESSION_LK_HOURLY_RATE; // no env LKR fallback either

    const price = await resolveCheckoutPrice({
      kind: "GENERAL",
      sessionType: "ONE_ON_ONE",
      hours: 1,
      country: "LK",
    });
    expect(price).toEqual({ amount: 2, currency: "GBP", title: "Consultation Session" });

    if (prevLk !== undefined) process.env.NEXT_PUBLIC_GENERAL_SESSION_LK_HOURLY_RATE = prevLk;
  });
});
