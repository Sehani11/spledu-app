import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    programme: { findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn() },
    programmeCategory: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import { getAllAdmin, getFeatured, getById as getProgrammeById } from "@/services/programme.service";
import { update as updateCategory, getAdminTree, getAllFlat } from "@/services/category.service";

const db = prisma as unknown as {
  programme: { findMany: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn> };
  programmeCategory: { findMany: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
};

const UUID = "11111111-1111-1111-1111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  db.programme.findMany.mockResolvedValue([]);
  db.programme.count.mockResolvedValue(0);
});

describe("programme admin reads", () => {
  it("getAllAdmin filters by active/inactive status and includes deleted-excluded scope", async () => {
    await getAllAdmin({ status: "inactive" });
    const where = db.programme.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ isActive: false, deletedAt: null });
  });

  it("getAllAdmin applies search across title + description and clamps pageSize", async () => {
    const { pagination } = await getAllAdmin({ search: "ielts" }, { pageSize: 9999 });
    const where = db.programme.findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual([
      { title: { contains: "ielts", mode: "insensitive" } },
      { description: { contains: "ielts", mode: "insensitive" } },
    ]);
    expect(pagination.pageSize).toBe(100);
  });

  it("getFeatured returns only featured, active, non-deleted programmes", async () => {
    await getFeatured();
    expect(db.programme.findMany.mock.calls[0][0].where).toMatchObject({
      featured: true, isActive: true, deletedAt: null,
    });
  });

  it("getById rejects malformed ids and queries valid ones", async () => {
    await expect(getProgrammeById("bad")).rejects.toThrow(/Invalid programme ID/);
    db.programme.findUnique.mockResolvedValueOnce({ id: UUID });
    await getProgrammeById(UUID);
    expect(db.programme.findUnique.mock.calls[0][0].where).toMatchObject({ id: UUID, deletedAt: null });
  });
});

describe("category admin", () => {
  it("update regenerates the slug when the title changes (excluding self)", async () => {
    db.programmeCategory.findMany.mockResolvedValueOnce([]); // no slug clash
    db.programmeCategory.update.mockResolvedValueOnce({ id: "c1" });

    await updateCategory("c1", { title: "Exam Prep!" });

    const slugQuery = db.programmeCategory.findMany.mock.calls[0][0].where;
    expect(slugQuery.id).toEqual({ not: "c1" }); // excludes self when checking slug uniqueness
    expect(db.programmeCategory.update.mock.calls[0][0].data).toMatchObject({ title: "Exam Prep!", slug: "exam-prep" });
  });

  it("update applies partial fields without forcing a slug change", async () => {
    db.programmeCategory.update.mockResolvedValueOnce({ id: "c1" });
    await updateCategory("c1", { isActive: false, order: 3 });
    expect(db.programmeCategory.findMany).not.toHaveBeenCalled(); // no title → no slug regen
    expect(db.programmeCategory.update.mock.calls[0][0].data).toMatchObject({ isActive: false, order: 3 });
  });

  it("getAdminTree includes inactive categories (no isActive filter)", async () => {
    db.programmeCategory.findMany.mockResolvedValueOnce([]);
    await getAdminTree();
    const where = db.programmeCategory.findMany.mock.calls[0][0].where;
    expect(where.isActive).toBeUndefined();
    expect(where).toMatchObject({ deletedAt: null });
  });

  it("getAllFlat returns an ordered flat list", async () => {
    db.programmeCategory.findMany.mockResolvedValueOnce([]);
    await getAllFlat();
    expect(db.programmeCategory.findMany.mock.calls[0][0].orderBy).toEqual([{ order: "asc" }, { title: "asc" }]);
  });
});
