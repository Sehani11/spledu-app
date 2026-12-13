import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    programme: { findUnique: vi.fn() },
    tutorProgrammeAssignment: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  assignTutorToProgramme,
  unassignTutorFromProgramme,
  toggleAssignmentStatus,
  deleteAssignment,
  getActiveTutorsForProgramme,
} from "@/services/tutor-assignment.service";

const db = prisma as unknown as {
  user: { findUnique: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
  programme: { findUnique: ReturnType<typeof vi.fn> };
  tutorProgrammeAssignment: {
    upsert: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => vi.clearAllMocks());

describe("assignTutorToProgramme", () => {
  it("upserts an assignment for a valid tutor + programme (reactivating if it existed)", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: "t1", role: "TUTOR" });
    db.programme.findUnique.mockResolvedValueOnce({ id: "p1" });
    db.tutorProgrammeAssignment.upsert.mockResolvedValueOnce({ id: "a1", isActive: true });

    const result = await assignTutorToProgramme("t1", "p1", "admin-1");

    expect(result).toMatchObject({ id: "a1", isActive: true });
    const args = db.tutorProgrammeAssignment.upsert.mock.calls[0][0];
    expect(args.where.tutorId_programmeId).toEqual({ tutorId: "t1", programmeId: "p1" });
    expect(args.update).toMatchObject({ isActive: true, assignedBy: "admin-1" });
  });

  it("rejects assigning a non-tutor user", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: "u1", role: "LEARNER" });
    await expect(assignTutorToProgramme("u1", "p1", "admin-1")).rejects.toThrow(/not a tutor/);
    expect(db.tutorProgrammeAssignment.upsert).not.toHaveBeenCalled();
  });

  it("throws P2025 when the tutor does not exist", async () => {
    db.user.findUnique.mockResolvedValueOnce(null);
    await expect(assignTutorToProgramme("missing", "p1", "admin-1")).rejects.toMatchObject({ code: "P2025" });
  });

  it("throws P2025 when the programme does not exist", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: "t1", role: "TUTOR" });
    db.programme.findUnique.mockResolvedValueOnce(null);
    await expect(assignTutorToProgramme("t1", "missing", "admin-1")).rejects.toMatchObject({ code: "P2025" });
  });
});

describe("unassign / toggle / delete", () => {
  it("unassign deactivates the assignment", async () => {
    db.tutorProgrammeAssignment.findUnique.mockResolvedValueOnce({ id: "a1", isActive: true });
    db.tutorProgrammeAssignment.update.mockResolvedValueOnce({ id: "a1", isActive: false });
    await unassignTutorFromProgramme("a1");
    expect(db.tutorProgrammeAssignment.update.mock.calls[0][0].data).toEqual({ isActive: false });
  });

  it("toggle flips isActive", async () => {
    db.tutorProgrammeAssignment.findUnique.mockResolvedValueOnce({ id: "a1", isActive: false });
    db.tutorProgrammeAssignment.update.mockResolvedValueOnce({ id: "a1", isActive: true });
    await toggleAssignmentStatus("a1");
    expect(db.tutorProgrammeAssignment.update.mock.calls[0][0].data).toEqual({ isActive: true });
  });

  it("delete hard-removes the assignment", async () => {
    db.tutorProgrammeAssignment.findUnique.mockResolvedValueOnce({ id: "a1" });
    db.tutorProgrammeAssignment.delete.mockResolvedValueOnce({ id: "a1" });
    await deleteAssignment("a1");
    expect(db.tutorProgrammeAssignment.delete).toHaveBeenCalledWith({ where: { id: "a1" } });
  });

  it("all three throw P2025 when the assignment is missing", async () => {
    db.tutorProgrammeAssignment.findUnique.mockResolvedValue(null);
    await expect(unassignTutorFromProgramme("x")).rejects.toMatchObject({ code: "P2025" });
    await expect(toggleAssignmentStatus("x")).rejects.toMatchObject({ code: "P2025" });
    await expect(deleteAssignment("x")).rejects.toMatchObject({ code: "P2025" });
  });
});

describe("getActiveTutorsForProgramme", () => {
  it("returns only the tutor objects from active assignments", async () => {
    db.tutorProgrammeAssignment.findMany.mockResolvedValueOnce([
      { tutor: { id: "t1", fullName: "Ana" } },
      { tutor: { id: "t2", fullName: "Ben" } },
    ]);
    const tutors = await getActiveTutorsForProgramme("p1");
    expect(tutors).toEqual([
      { id: "t1", fullName: "Ana" },
      { id: "t2", fullName: "Ben" },
    ]);
    // query is scoped to active assignments + non-deleted tutors
    expect(db.tutorProgrammeAssignment.findMany.mock.calls[0][0].where).toMatchObject({
      programmeId: "p1",
      isActive: true,
    });
  });
});
