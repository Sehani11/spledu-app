import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    liveSessionEnrollment: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  getOrCreateEnrollment,
  addBookedHours,
  refundBookedHours,
} from "@/services/enrollment.service";

const db = prisma as unknown as {
  liveSessionEnrollment: {
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => vi.clearAllMocks());

describe("getOrCreateEnrollment", () => {
  it("creates a new enrollment with full hours remaining when none exists", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce(null);
    db.liveSessionEnrollment.create.mockImplementationOnce(async (args: any) => args.data);

    const result = await getOrCreateEnrollment("learner-1", "prog-1", 10, "tutor-1");

    expect(db.liveSessionEnrollment.create).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      learnerId: "learner-1",
      programmeId: "prog-1",
      sessionType: "ONE_ON_ONE",
      bookedTutorId: "tutor-1",
      totalHours: 10,
      hoursBooked: 0,
      hoursRemaining: 10,
    });
  });

  it("returns the existing enrollment without creating a duplicate", async () => {
    const existing = {
      id: "enr-1",
      totalHours: 10,
      hoursBooked: 4,
      hoursRemaining: 6,
      bookedTutorId: "tutor-1",
    };
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce(existing);

    const result = await getOrCreateEnrollment("learner-1", "prog-1", 10, "tutor-1");

    expect(result).toBe(existing);
    expect(db.liveSessionEnrollment.create).not.toHaveBeenCalled();
    expect(db.liveSessionEnrollment.update).not.toHaveBeenCalled();
  });

  it("self-heals a legacy enrollment that was created with totalHours = 0", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce({
      id: "enr-1",
      totalHours: 0,
      hoursBooked: 3,
      hoursRemaining: 0,
      bookedTutorId: "tutor-1",
    });
    db.liveSessionEnrollment.update.mockImplementationOnce(async (args: any) => args.data);

    await getOrCreateEnrollment("learner-1", "prog-1", 10, "tutor-1");

    expect(db.liveSessionEnrollment.update).toHaveBeenCalledOnce();
    const data = db.liveSessionEnrollment.update.mock.calls[0][0].data;
    expect(data.totalHours).toBe(10);
    // hoursRemaining recomputed from corrected totalHours minus already-booked hours
    expect(data.hoursRemaining).toBe(7);
  });

  it("back-fills a missing booked tutor on an existing enrollment", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce({
      id: "enr-1",
      totalHours: 10,
      hoursBooked: 0,
      hoursRemaining: 10,
      bookedTutorId: null,
    });
    db.liveSessionEnrollment.update.mockImplementationOnce(async (args: any) => args.data);

    await getOrCreateEnrollment("learner-1", "prog-1", 10, "tutor-9");

    const data = db.liveSessionEnrollment.update.mock.calls[0][0].data;
    expect(data.bookedTutorId).toBe("tutor-9");
    // totalHours was already correct → not touched
    expect(data.totalHours).toBeUndefined();
  });
});

describe("addBookedHours", () => {
  it("increments hoursBooked and decrements hoursRemaining", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce({
      id: "enr-1",
      totalHours: 10,
      hoursBooked: 2,
    });
    db.liveSessionEnrollment.update.mockImplementationOnce(async (args: any) => args.data);

    await addBookedHours("enr-1", 3);

    const data = db.liveSessionEnrollment.update.mock.calls[0][0].data;
    expect(data.hoursBooked).toBe(5);
    expect(data.hoursRemaining).toBe(5);
  });

  it("never lets hoursRemaining go negative (over-booking is clamped to 0)", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce({
      id: "enr-1",
      totalHours: 10,
      hoursBooked: 8,
    });
    db.liveSessionEnrollment.update.mockImplementationOnce(async (args: any) => args.data);

    await addBookedHours("enr-1", 5); // 8 + 5 = 13 booked vs 10 total

    const data = db.liveSessionEnrollment.update.mock.calls[0][0].data;
    expect(data.hoursBooked).toBe(13);
    expect(data.hoursRemaining).toBe(0);
  });

  it("throws P2025 when the enrollment does not exist", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce(null);
    await expect(addBookedHours("missing", 1)).rejects.toMatchObject({ code: "P2025" });
  });
});

describe("refundBookedHours", () => {
  it("returns hours and recomputes remaining", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce({
      id: "enr-1",
      totalHours: 10,
      hoursBooked: 6,
    });
    db.liveSessionEnrollment.update.mockImplementationOnce(async (args: any) => args.data);

    await refundBookedHours("enr-1", 2);

    const data = db.liveSessionEnrollment.update.mock.calls[0][0].data;
    expect(data.hoursBooked).toBe(4);
    expect(data.hoursRemaining).toBe(6);
  });

  it("clamps hoursBooked at 0 when refunding more than was booked", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce({
      id: "enr-1",
      totalHours: 10,
      hoursBooked: 1,
    });
    db.liveSessionEnrollment.update.mockImplementationOnce(async (args: any) => args.data);

    await refundBookedHours("enr-1", 5);

    const data = db.liveSessionEnrollment.update.mock.calls[0][0].data;
    expect(data.hoursBooked).toBe(0);
    expect(data.hoursRemaining).toBe(10);
  });

  it("silently skips when the enrollment no longer exists", async () => {
    db.liveSessionEnrollment.findUnique.mockResolvedValueOnce(null);
    const result = await refundBookedHours("missing", 2);
    expect(result).toBeUndefined();
    expect(db.liveSessionEnrollment.update).not.toHaveBeenCalled();
  });
});
