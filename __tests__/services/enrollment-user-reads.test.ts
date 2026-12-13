import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    liveSessionEnrollment: { findMany: vi.fn(), findUnique: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  getEnrollmentsForLearner,
  getEnrollmentByLearnerAndProgramme,
} from "@/services/enrollment.service";
import { getUserProfile, updateUser, getUserByEmail, updateUserByAdmin } from "@/services/user.service";

const db = prisma as unknown as {
  liveSessionEnrollment: { findMany: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn> };
  user: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
};

beforeEach(() => vi.clearAllMocks());

describe("enrollment reads", () => {
  it("getEnrollmentsForLearner queries by learner, most-recently-updated first", async () => {
    db.liveSessionEnrollment.findMany.mockResolvedValueOnce([{ id: "e1" }]);
    await getEnrollmentsForLearner("u1");
    const args = db.liveSessionEnrollment.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ learnerId: "u1" });
    expect(args.orderBy).toEqual({ updatedAt: "desc" });
  });

  it("getEnrollmentByLearnerAndProgramme uses the composite unique key incl. sessionType", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce({ id: "e1" });
    await getEnrollmentByLearnerAndProgramme("u1", "p1", "GROUP");
    expect(db.liveSessionEnrollment.findUnique.mock.calls[0][0].where).toEqual({
      learnerId_programmeId_sessionType: { learnerId: "u1", programmeId: "p1", sessionType: "GROUP" },
    });
  });

  it("defaults sessionType to ONE_ON_ONE", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce(null);
    await getEnrollmentByLearnerAndProgramme("u1", "p1");
    expect(
      db.liveSessionEnrollment.findUnique.mock.calls[0][0].where.learnerId_programmeId_sessionType.sessionType
    ).toBe("ONE_ON_ONE");
  });
});

describe("user reads & updates", () => {
  it("getUserProfile selects only profile-safe fields for a non-deleted user", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: "u1" });
    await getUserProfile("u1");
    const args = db.user.findUnique.mock.calls[0][0];
    expect(args.where).toMatchObject({ id: "u1", deletedAt: null });
    expect(args.select).toMatchObject({ email: true, fullName: true, role: true });
    expect(args.select.authId).toBeUndefined(); // never selects sensitive fields
  });

  it("updateUser only touches the owner's non-deleted record", async () => {
    db.user.update.mockResolvedValueOnce({ id: "u1" });
    await updateUser("u1", { fullName: "New Name", phone: null });
    expect(db.user.update.mock.calls[0][0].where).toMatchObject({ id: "u1", deletedAt: null });
    expect(db.user.update.mock.calls[0][0].data).toMatchObject({ fullName: "New Name", phone: null });
  });

  it("getUserByEmail excludes soft-deleted users", async () => {
    db.user.findUnique.mockResolvedValueOnce(null);
    await getUserByEmail("a@x.com");
    expect(db.user.findUnique.mock.calls[0][0].where).toMatchObject({ email: "a@x.com", deletedAt: null });
  });

  it("updateUserByAdmin can change role (admin-only field)", async () => {
    db.user.update.mockResolvedValueOnce({ id: "u1", role: "TUTOR" });
    await updateUserByAdmin("u1", { role: "TUTOR" });
    expect(db.user.update.mock.calls[0][0].data).toMatchObject({ role: "TUTOR" });
    expect(db.user.update.mock.calls[0][0].where).toMatchObject({ id: "u1", deletedAt: null });
  });
});
