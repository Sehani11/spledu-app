import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { update: vi.fn(), findUnique: vi.fn(), delete: vi.fn() },
    programme: { update: vi.fn(), findUnique: vi.fn(), delete: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  softDeleteUser,
  softDeleteProgramme,
  restoreUser,
  hardDeleteUser,
} from "@/lib/soft-delete";

const db = prisma as unknown as {
  user: { update: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
  programme: { update: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
};

beforeEach(() => vi.clearAllMocks());

describe("soft delete", () => {
  it("softDeleteUser sets deletedAt only on an active record", async () => {
    db.user.update.mockResolvedValueOnce({ id: "u1" });
    await softDeleteUser("u1");
    const args = db.user.update.mock.calls[0][0];
    expect(args.where).toMatchObject({ id: "u1", deletedAt: null }); // guard: only active
    expect(args.data.deletedAt).toBeInstanceOf(Date);
  });

  it("softDeleteProgramme sets deletedAt", async () => {
    db.programme.update.mockResolvedValueOnce({ id: "p1" });
    await softDeleteProgramme("p1");
    expect(db.programme.update.mock.calls[0][0].data.deletedAt).toBeInstanceOf(Date);
  });

  it("restoreUser clears deletedAt only on an already-deleted record", async () => {
    db.user.update.mockResolvedValueOnce({ id: "u1" });
    await restoreUser("u1");
    const args = db.user.update.mock.calls[0][0];
    expect(args.where).toMatchObject({ id: "u1", deletedAt: { not: null } }); // guard: only deleted
    expect(args.data.deletedAt).toBeNull();
  });
});

describe("hard delete — guards", () => {
  it("refuses to hard-delete an active (non-soft-deleted) record", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: "u1", deletedAt: null });
    await expect(hardDeleteUser("u1")).rejects.toThrow(/Cannot hard-delete an active record/);
    expect(db.user.delete).not.toHaveBeenCalled();
  });

  it("throws P2025 when the record does not exist", async () => {
    db.user.findUnique.mockResolvedValueOnce(null);
    await expect(hardDeleteUser("missing")).rejects.toMatchObject({ code: "P2025" });
  });

  it("permanently deletes an already soft-deleted record", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: "u1", deletedAt: new Date() });
    db.user.delete.mockResolvedValueOnce({ id: "u1" });
    await hardDeleteUser("u1");
    expect(db.user.delete).toHaveBeenCalledWith({ where: { id: "u1" } });
  });
});
