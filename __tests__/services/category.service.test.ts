import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    programmeCategory: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    programme: { count: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import { getPublicTree, create, remove } from "@/services/category.service";

const db = prisma as unknown as {
  programmeCategory: {
    findMany: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  programme: { count: ReturnType<typeof vi.fn> };
};

beforeEach(() => vi.clearAllMocks());

describe("getPublicTree — nesting", () => {
  it("builds a nested tree by parentId, ordered by `order`", async () => {
    db.programmeCategory.findMany.mockResolvedValueOnce([
      { id: "child", parentId: "root", title: "Child", slug: "child", order: 0, isActive: true, heading: null, description: null, programmes: [] },
      { id: "root", parentId: null, title: "Root", slug: "root", order: 1, isActive: true, heading: null, description: null, programmes: [] },
      { id: "root2", parentId: null, title: "Root2", slug: "root2", order: 0, isActive: true, heading: null, description: null, programmes: [] },
    ]);

    const tree = await getPublicTree();

    // top level ordered by `order`: root2 (0) before root (1)
    expect(tree.map((n) => n.id)).toEqual(["root2", "root"]);
    const root = tree.find((n) => n.id === "root")!;
    expect(root.children.map((c) => c.id)).toEqual(["child"]);
    expect(tree.find((n) => n.id === "root2")!.children).toEqual([]);
  });
});

describe("create", () => {
  it("generates a unique slug from the title", async () => {
    db.programmeCategory.findMany.mockResolvedValueOnce([]); // no slug clash
    db.programmeCategory.create.mockImplementationOnce(async (args: any) => args.data);
    const result = await create({ title: "Business English!" });
    expect(result.slug).toBe("business-english");
  });
});

describe("remove — referential guards", () => {
  it("refuses to delete a category that has subcategories", async () => {
    db.programmeCategory.count.mockResolvedValueOnce(1); // childCount
    db.programme.count.mockResolvedValueOnce(0);
    await expect(remove("cat-1")).rejects.toThrow(/subcategories/);
    expect(db.programmeCategory.update).not.toHaveBeenCalled();
  });

  it("refuses to delete a category that still has programmes", async () => {
    db.programmeCategory.count.mockResolvedValueOnce(0);
    db.programme.count.mockResolvedValueOnce(3);
    await expect(remove("cat-1")).rejects.toThrow(/programmes/);
  });

  it("soft-deletes an empty category", async () => {
    db.programmeCategory.count.mockResolvedValueOnce(0);
    db.programme.count.mockResolvedValueOnce(0);
    db.programmeCategory.update.mockResolvedValueOnce({ id: "cat-1" });
    await remove("cat-1");
    expect(db.programmeCategory.update.mock.calls[0][0].data.deletedAt).toBeInstanceOf(Date);
  });
});
