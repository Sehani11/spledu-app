import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  createUser,
  getUserByAuthId,
  getAllUsers,
  formatUserResponse,
} from "@/services/user.service";

const db = prisma as unknown as {
  user: {
    create: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => vi.clearAllMocks());

describe("createUser", () => {
  it("defaults the role to LEARNER", async () => {
    db.user.create.mockImplementationOnce(async (args: any) => args.data);
    await createUser({ authId: "auth-1", email: "a@x.com", fullName: "A" });
    expect(db.user.create.mock.calls[0][0].data.role).toBe("LEARNER");
  });

  it("honours an explicit role", async () => {
    db.user.create.mockImplementationOnce(async (args: any) => args.data);
    await createUser({ authId: "auth-1", email: "t@x.com", fullName: "T", role: "TUTOR" });
    expect(db.user.create.mock.calls[0][0].data.role).toBe("TUTOR");
  });
});

describe("getUserByAuthId", () => {
  it("only matches active, non-deleted users", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: "u1" });
    await getUserByAuthId("auth-1");
    expect(db.user.findUnique.mock.calls[0][0].where).toMatchObject({
      authId: "auth-1", isActive: true, deletedAt: null,
    });
  });
});

describe("getAllUsers — filters & pagination", () => {
  it("maps the UI role to the DB role and applies a case-insensitive search", async () => {
    db.user.findMany.mockResolvedValueOnce([]);
    db.user.count.mockResolvedValueOnce(0);

    await getAllUsers({ role: "tutor", search: "ana", page: 1, pageSize: 10 });

    const where = db.user.findMany.mock.calls[0][0].where;
    expect(where.role).toBe("TUTOR");
    expect(where.OR).toEqual([
      { fullName: { contains: "ana", mode: "insensitive" } },
      { email: { contains: "ana", mode: "insensitive" } },
    ]);
  });

  it("excludes deactivated users by default but includes them on request", async () => {
    db.user.findMany.mockResolvedValue([]);
    db.user.count.mockResolvedValue(0);

    await getAllUsers({});
    expect(db.user.findMany.mock.calls[0][0].where).toMatchObject({ isActive: true, deletedAt: null });

    await getAllUsers({ includeDeactivated: true });
    const where = db.user.findMany.mock.calls[1][0].where;
    expect(where.isActive).toBeUndefined();
    expect(where.deletedAt).toBeNull();
  });

  it("ignores role 'all' and clamps pageSize", async () => {
    db.user.findMany.mockResolvedValueOnce([]);
    db.user.count.mockResolvedValueOnce(0);
    const { pagination } = await getAllUsers({ role: "all", pageSize: 9999 });
    expect(db.user.findMany.mock.calls[0][0].where.role).toBeUndefined();
    expect(pagination.pageSize).toBe(100);
  });
});

describe("formatUserResponse", () => {
  it("projects only the public-safe fields", () => {
    const out = formatUserResponse({
      id: "u1", email: "a@x.com", fullName: "A", phone: "123",
      profilePhotoUrl: null, role: "LEARNER", createdAt: new Date("2026-01-01"),
      authId: "secret-auth", isActive: true, countryCode: "GB",
      updatedAt: new Date(), deletedAt: null,
    } as any);

    expect(out).toEqual({
      id: "u1", email: "a@x.com", fullName: "A", phone: "123",
      profilePhotoUrl: null, role: "LEARNER", createdAt: new Date("2026-01-01"),
    });
    // sensitive/internal fields are not leaked
    expect("authId" in out).toBe(false);
    expect("isActive" in out).toBe(false);
  });
});
