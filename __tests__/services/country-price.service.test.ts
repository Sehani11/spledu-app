import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    programmeCountryPrice: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  upsertCountryPrice,
  deleteCountryPrice,
  getCountryPriceMap,
} from "@/services/country-price.service";

const db = prisma as unknown as {
  programmeCountryPrice: {
    findMany: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => vi.clearAllMocks());

describe("upsertCountryPrice", () => {
  it("defaults the currency to LKR when not provided", async () => {
    db.programmeCountryPrice.upsert.mockImplementationOnce(async (args: any) => args.create);
    await upsertCountryPrice({
      programmeId: "p1", country: "LK", deliveryType: "live", price: 5000,
    });
    const args = db.programmeCountryPrice.upsert.mock.calls[0][0];
    expect(args.create.currency).toBe("LKR");
    expect(args.update.currency).toBe("LKR");
    expect(args.where.programmeId_country_deliveryType).toEqual({
      programmeId: "p1", country: "LK", deliveryType: "live",
    });
  });

  it("honours an explicit currency", async () => {
    db.programmeCountryPrice.upsert.mockImplementationOnce(async (args: any) => args.create);
    await upsertCountryPrice({
      programmeId: "p1", country: "LK", deliveryType: "live", price: 5000, currency: "USD",
    });
    expect(db.programmeCountryPrice.upsert.mock.calls[0][0].create.currency).toBe("USD");
  });
});

describe("getCountryPriceMap", () => {
  it("returns null when no prices are configured for the country", async () => {
    db.programmeCountryPrice.findMany.mockResolvedValueOnce([]);
    expect(await getCountryPriceMap("p1", "LK")).toBeNull();
  });

  it("maps deliveryType → { price, currency }", async () => {
    db.programmeCountryPrice.findMany.mockResolvedValueOnce([
      { deliveryType: "live", price: 5000, currency: "LKR" },
      { deliveryType: "group-live", price: 3000, currency: "LKR" },
    ]);
    const map = await getCountryPriceMap("p1", "LK");
    expect(map).toEqual({
      live: { price: 5000, currency: "LKR" },
      "group-live": { price: 3000, currency: "LKR" },
    });
  });
});

describe("deleteCountryPrice", () => {
  it("deletes by the programme/country/deliveryType triple", async () => {
    db.programmeCountryPrice.deleteMany.mockResolvedValueOnce({ count: 1 });
    await deleteCountryPrice("p1", "LK", "live");
    expect(db.programmeCountryPrice.deleteMany).toHaveBeenCalledWith({
      where: { programmeId: "p1", country: "LK", deliveryType: "live" },
    });
  });
});
