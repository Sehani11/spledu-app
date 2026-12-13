import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    session: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

const scheduleDelayedEvent = vi.fn();
const cancelScheduledEvent = vi.fn();
vi.mock("@/services/queue.service", () => ({
  scheduleDelayedEvent: (...a: unknown[]) => scheduleDelayedEvent(...a),
  cancelScheduledEvent: (...a: unknown[]) => cancelScheduledEvent(...a),
}));

const refundBookedHours = vi.fn();
vi.mock("@/services/enrollment.service", () => ({
  refundBookedHours: (...a: unknown[]) => refundBookedHours(...a),
}));

import { prisma } from "@/lib/prisma";
import {
  approveSession,
  tutorApproveSession,
  tutorRejectSession,
  completeSession,
  rejectSession,
  cancelSession,
  cancelSessionReminders,
  scheduleSessionReminders,
  getSessionDateTimeUTC,
} from "@/services/session.service";

const db = prisma as unknown as {
  session: {
    findUnique: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
};

// Most update() calls return the merged row; default to echoing the data
beforeEach(() => {
  vi.clearAllMocks();
  db.session.update.mockImplementation(async (args: any) => ({ id: args.where.id, ...args.data }));
  scheduleDelayedEvent.mockResolvedValue("msg_x");
  cancelScheduledEvent.mockResolvedValue(undefined);
  refundBookedHours.mockResolvedValue(undefined);
});

// ───────────────────────── timezone conversion ─────────────────────────

describe("getSessionDateTimeUTC", () => {
  const prevTz = process.env.SYSTEM_TIMEZONE;
  beforeEach(() => { process.env.SYSTEM_TIMEZONE = "Asia/Colombo"; }); // UTC+5:30, no DST
  afterEach(() => {
    if (prevTz === undefined) delete process.env.SYSTEM_TIMEZONE;
    else process.env.SYSTEM_TIMEZONE = prevTz;
  });

  it("interprets preferredTime as local time in SYSTEM_TIMEZONE and returns UTC", () => {
    const utc = getSessionDateTimeUTC(new Date("2026-07-01T00:00:00Z"), "10:00");
    // 10:00 in Colombo (UTC+5:30) == 04:30 UTC
    expect(utc.toISOString()).toBe("2026-07-01T04:30:00.000Z");
  });

  it("throws on an invalid time string", () => {
    expect(() => getSessionDateTimeUTC(new Date("2026-07-01T00:00:00Z"), "99:99")).toThrow();
  });
});

// ───────────────────────── admin approve (→ TUTOR_REVIEW) ─────────────────────────

describe("approveSession", () => {
  it("assigns the tutor and moves PENDING → TUTOR_REVIEW", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      id: "s1",
      status: "PENDING",
      preferredTutorId: "tutor-1",
      payment: { status: "APPROVED" },
    });

    await approveSession("s1", "https://meet/x", null);

    const data = db.session.update.mock.calls[0][0].data;
    expect(data.status).toBe("TUTOR_REVIEW");
    expect(data.tutorId).toBe("tutor-1");
    expect(data.videoLink).toBe("https://meet/x");
  });

  it("prefers an explicit assigned tutor over the learner's preferred tutor", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      id: "s1", status: "PENDING", preferredTutorId: "tutor-1", payment: null,
    });
    await approveSession("s1", undefined, "tutor-override");
    expect(db.session.update.mock.calls[0][0].data.tutorId).toBe("tutor-override");
  });

  it("blocks approval until the linked payment is APPROVED", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      id: "s1", status: "PENDING", preferredTutorId: "tutor-1", payment: { status: "SUBMITTED" },
    });
    await expect(approveSession("s1", null)).rejects.toThrow(/Payment must be approved/);
    expect(db.session.update).not.toHaveBeenCalled();
  });

  it("requires a tutor to be assignable", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      id: "s1", status: "PENDING", preferredTutorId: null, payment: null,
    });
    await expect(approveSession("s1", null)).rejects.toThrow(/tutor must be assigned/);
  });

  it("rejects non-PENDING sessions and missing sessions", async () => {
    db.session.findUnique.mockResolvedValueOnce({ id: "s1", status: "APPROVED", payment: null });
    await expect(approveSession("s1", null, "t")).rejects.toThrow(/Only pending/);

    db.session.findUnique.mockResolvedValueOnce(null);
    await expect(approveSession("missing", null, "t")).rejects.toMatchObject({ code: "P2025" });
  });
});

// ───────────────────────── tutor approve / reject ─────────────────────────

describe("tutorApproveSession", () => {
  it("moves TUTOR_REVIEW → APPROVED for the assigned tutor", async () => {
    db.session.findUnique.mockResolvedValueOnce({ id: "s1", status: "TUTOR_REVIEW", tutorId: "t1" });
    await tutorApproveSession("s1", "t1", "https://meet/y");
    const data = db.session.update.mock.calls[0][0].data;
    expect(data.status).toBe("APPROVED");
    expect(data.videoLink).toBe("https://meet/y");
  });

  it("forbids a tutor who is not assigned to the session", async () => {
    db.session.findUnique.mockResolvedValueOnce({ id: "s1", status: "TUTOR_REVIEW", tutorId: "t1" });
    await expect(tutorApproveSession("s1", "other-tutor")).rejects.toThrow(/not assigned/);
  });

  it("rejects sessions not in TUTOR_REVIEW", async () => {
    db.session.findUnique.mockResolvedValueOnce({ id: "s1", status: "PENDING", tutorId: "t1" });
    await expect(tutorApproveSession("s1", "t1")).rejects.toThrow(/tutor review/);
  });
});

describe("tutorRejectSession", () => {
  it("moves TUTOR_REVIEW → REJECTED and refunds enrollment hours", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      status: "TUTOR_REVIEW", tutorId: "t1", liveSessionEnrollmentId: "enr-1", hoursBooked: 2,
    });
    await tutorRejectSession("s1", "t1", "Not available");
    expect(db.session.update.mock.calls[0][0].data).toMatchObject({
      status: "REJECTED", rejectionReason: "Not available",
    });
    expect(refundBookedHours).toHaveBeenCalledWith("enr-1", 2);
  });

  it("does not refund when the session has no enrollment/hours", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      status: "TUTOR_REVIEW", tutorId: "t1", liveSessionEnrollmentId: null, hoursBooked: null,
    });
    await tutorRejectSession("s1", "t1", "reason");
    expect(refundBookedHours).not.toHaveBeenCalled();
  });

  it("forbids an unassigned tutor", async () => {
    db.session.findUnique.mockResolvedValueOnce({ status: "TUTOR_REVIEW", tutorId: "t1" });
    await expect(tutorRejectSession("s1", "other", "x")).rejects.toThrow(/not assigned/);
  });
});

// ───────────────────────── complete ─────────────────────────

describe("completeSession", () => {
  it("moves APPROVED → COMPLETED for the assigned tutor", async () => {
    db.session.findUnique.mockResolvedValueOnce({ id: "s1", status: "APPROVED", tutorId: "t1" });
    await completeSession("s1", "t1");
    expect(db.session.update.mock.calls[0][0].data.status).toBe("COMPLETED");
  });

  it("only allows completing APPROVED sessions", async () => {
    db.session.findUnique.mockResolvedValueOnce({ id: "s1", status: "TUTOR_REVIEW", tutorId: "t1" });
    await expect(completeSession("s1", "t1")).rejects.toThrow(/Only approved/);
  });

  it("forbids a tutor who is not assigned", async () => {
    db.session.findUnique.mockResolvedValueOnce({ id: "s1", status: "APPROVED", tutorId: "t1" });
    await expect(completeSession("s1", "other")).rejects.toThrow(/not assigned/);
  });
});

// ───────────────────────── admin reject (PENDING) ─────────────────────────

describe("rejectSession", () => {
  it("moves PENDING → REJECTED and refunds hours", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      status: "PENDING", liveSessionEnrollmentId: "enr-1", hoursBooked: 3,
    });
    await rejectSession("s1", "Slot conflict");
    expect(db.session.update.mock.calls[0][0].data).toMatchObject({
      status: "REJECTED", rejectionReason: "Slot conflict",
    });
    expect(refundBookedHours).toHaveBeenCalledWith("enr-1", 3);
  });

  it("only allows rejecting PENDING sessions", async () => {
    db.session.findUnique.mockResolvedValueOnce({ status: "APPROVED" });
    await expect(rejectSession("s1", "x")).rejects.toThrow(/Only pending/);
  });
});

// ───────────────────────── cancel ─────────────────────────

describe("cancelSession", () => {
  it("cancels a PENDING session, clears reminders field and refunds hours", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      status: "PENDING",
      liveSessionEnrollmentId: "enr-1",
      hoursBooked: 1,
      user: { id: "u1", email: "u@x.com", fullName: "U" },
    });
    await cancelSession("s1", "Changed mind");
    const data = db.session.update.mock.calls[0][0].data;
    expect(data.status).toBe("CANCELLED");
    expect(data.cancellationReason).toBe("Changed mind");
    expect(data.reminderMessageIds).toBeNull();
    expect(refundBookedHours).toHaveBeenCalledWith("enr-1", 1);
    // No reminders to cancel for a non-approved session
    expect(cancelScheduledEvent).not.toHaveBeenCalled();
  });

  it("cancels reminder jobs first when cancelling an APPROVED session", async () => {
    // 1st findUnique: the session being cancelled
    db.session.findUnique.mockResolvedValueOnce({
      status: "APPROVED",
      liveSessionEnrollmentId: null,
      hoursBooked: null,
      user: { id: "u1", email: "u@x.com", fullName: "U" },
    });
    // 2nd findUnique: cancelSessionReminders reads stored message ids
    db.session.findUnique.mockResolvedValueOnce({
      reminderMessageIds: { reminder24hId: "m24", reminder1hId: "m1" },
    });

    await cancelSession("s1");

    expect(cancelScheduledEvent).toHaveBeenCalledWith("m24");
    expect(cancelScheduledEvent).toHaveBeenCalledWith("m1");
    expect(db.session.update.mock.calls[0][0].data.status).toBe("CANCELLED");
  });

  it("refuses to cancel terminal sessions", async () => {
    db.session.findUnique.mockResolvedValueOnce({ status: "COMPLETED", user: {} });
    await expect(cancelSession("s1")).rejects.toThrow(/Only pending, tutor review, or approved/);
  });
});

describe("cancelSessionReminders", () => {
  it("cancels every stored QStash message id", async () => {
    db.session.findUnique.mockResolvedValueOnce({
      reminderMessageIds: { reminder24hId: "a", reminder1hId: "b" },
    });
    await cancelSessionReminders("s1");
    expect(cancelScheduledEvent).toHaveBeenCalledTimes(2);
  });

  it("is a no-op when no reminder ids are stored", async () => {
    db.session.findUnique.mockResolvedValueOnce({ reminderMessageIds: null });
    await cancelSessionReminders("s1");
    expect(cancelScheduledEvent).not.toHaveBeenCalled();
  });
});

// ───────────────────────── reminder scheduling ─────────────────────────

describe("scheduleSessionReminders", () => {
  const prevTz = process.env.SYSTEM_TIMEZONE;
  beforeEach(() => { process.env.SYSTEM_TIMEZONE = "Asia/Colombo"; });
  afterEach(() => {
    if (prevTz === undefined) delete process.env.SYSTEM_TIMEZONE;
    else process.env.SYSTEM_TIMEZONE = prevTz;
  });

  it("schedules 24h + 1h reminders for a future session and persists the ids", async () => {
    scheduleDelayedEvent
      .mockResolvedValueOnce("msg-24h")
      .mockResolvedValueOnce("msg-1h");

    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // +7 days
    await scheduleSessionReminders("s1", future, "10:00");

    expect(scheduleDelayedEvent).toHaveBeenCalledTimes(2);
    // ids persisted on the session
    const persisted = db.session.update.mock.calls.at(-1)![0].data.reminderMessageIds;
    expect(persisted).toMatchObject({ reminder24hId: "msg-24h", reminder1hId: "msg-1h" });
  });

  it("schedules nothing for a session already in the past", async () => {
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000); // yesterday
    await scheduleSessionReminders("s1", past, "10:00");
    expect(scheduleDelayedEvent).not.toHaveBeenCalled();
    expect(db.session.update).not.toHaveBeenCalled();
  });
});
