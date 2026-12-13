import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    programme: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  isUUID,
  getById,
  create,
  update,
  getPublicPaginated,
} from "@/services/programme.service";

const db = prisma as unknown as {
  programme: {
    findMany: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
};

const UUID = "11111111-1111-1111-1111-111111111111";

beforeEach(() => vi.clearAllMocks());

describe("isUUID / getById", () => {
  it("validates UUID format", () => {
    expect(isUUID(UUID)).toBe(true);
    expect(isUUID("not-a-uuid")).toBe(false);
  });

  it("getById rejects malformed ids before querying", async () => {
    await expect(getById("nope")).rejects.toThrow(/Invalid programme ID/);
    expect(db.programme.findUnique).not.toHaveBeenCalled();
  });
});

describe("create", () => {
  beforeEach(() => {
    db.programme.findMany.mockResolvedValue([]); // slug generation: no existing slugs
    db.programme.create.mockImplementation(async (args: any) => args.data);
  });

  it("generates a slug from the title and sets price to the cheapest delivery type", async () => {
    const result = await create({
      title: "IELTS General Training!",
      description: "desc",
      deliveryTypes: ["live", "group-live"],
      deliveryPricing: { live: 200, "group-live": 120 },
    });
    expect(result.slug).toBe("ielts-general-training");
    expect(result.price).toBe(120); // min of the delivery prices
  });

  it("appends a numeric suffix when the slug already exists", async () => {
    db.programme.findMany.mockResolvedValueOnce([{ slug: "ielts" }, { slug: "ielts-2" }]);
    const result = await create({
      title: "IELTS",
      description: "d",
      deliveryTypes: ["live"],
      deliveryPricing: { live: 100 },
    });
    expect(result.slug).toBe("ielts-3");
  });

  it("rejects an unknown delivery type", async () => {
    await expect(
      create({ title: "X", description: "d", deliveryTypes: ["telepathy"], deliveryPricing: { telepathy: 10 } })
    ).rejects.toThrow(/Delivery type must be one of/);
  });

  it("rejects a missing/negative price for a delivery type", async () => {
    await expect(
      create({ title: "X", description: "d", deliveryTypes: ["live"], deliveryPricing: {} })
    ).rejects.toThrow(/must be zero or greater/);
  });

  it("requires at least one delivery type", async () => {
    await expect(
      create({ title: "X", description: "d", deliveryTypes: [], deliveryPricing: {} })
    ).rejects.toThrow(/At least one delivery type/);
  });
});

describe("update", () => {
  it("rejects a non-uuid id", async () => {
    await expect(update("bad-id", { title: "x" })).rejects.toThrow(/Invalid programme ID/);
  });

  it("recomputes price from delivery pricing and strips immutable fields", async () => {
    db.programme.update.mockImplementationOnce(async (args: any) => args.data);
    await update(UUID, {
      slug: "hacked-slug",          // should be stripped
      deliveryTypes: ["live", "group-live"],
      deliveryPricing: { live: 300, "group-live": 250 },
    } as any);

    const data = db.programme.update.mock.calls[0][0].data;
    expect(data.slug).toBeUndefined(); // immutable field stripped
    expect(data.price).toBe(250);      // recomputed minimum
  });
});

describe("getPublicPaginated", () => {
  it("only lists active, priced programmes with an active tutor, and clamps pageSize", async () => {
    db.programme.findMany.mockResolvedValueOnce([]);
    db.programme.count.mockResolvedValueOnce(0);

    const { pagination } = await getPublicPaginated({}, { pageSize: 999 });

    const where = db.programme.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ isActive: true, price: { gt: 0 }, deletedAt: null });
    expect(where.tutorAssignments).toBeDefined(); // requires an assigned, active tutor
    expect(pagination.pageSize).toBe(50); // capped at 50 for the public list
  });
});
