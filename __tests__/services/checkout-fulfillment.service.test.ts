import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    payment: { findUnique: vi.fn() },
    session: { findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
    programme: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const createSessionRequest = vi.fn();
vi.mock("@/services/session.service", () => ({
  createSessionRequest: (...a: unknown[]) => createSessionRequest(...a),
}));

const getOrCreateEnrollment = vi.fn();
const addBookedHours = vi.fn();
vi.mock("@/services/enrollment.service", () => ({
  getOrCreateEnrollment: (...a: unknown[]) => getOrCreateEnrollment(...a),
  addBookedHours: (...a: unknown[]) => addBookedHours(...a),
}));

const createNotification = vi.fn();
const createAdminNotifications = vi.fn();
vi.mock("@/services/notification.service", () => ({
  createNotification: (...a: unknown[]) => createNotification(...a),
  createAdminNotifications: (...a: unknown[]) => createAdminNotifications(...a),
}));

const publishEvent = vi.fn();
vi.mock("@/services/queue.service", () => ({
  publishEvent: (...a: unknown[]) => publishEvent(...a),
}));

import { prisma } from "@/lib/prisma";
import {
  createPendingSessions,
  confirmPaidSession,
  cancelPendingSessions,
} from "@/services/checkout-fulfillment.service";

const db = prisma as unknown as {
  payment: { findUnique: ReturnType<typeof vi.fn> };
  session: {
    findMany: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
  programme: { findUnique: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
  createNotification.mockResolvedValue(undefined);
  createAdminNotifications.mockResolvedValue(undefined);
  publishEvent.mockResolvedValue(null);
  db.session.update.mockResolvedValue({});
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const intent = (i: any) => i;

describe("createPendingSessions", () => {
  it("is idempotent — returns existing PAYMENT_PENDING sessions without re-creating", async () => {
    db.session.findMany.mockResolvedValueOnce([{ id: "s1" }]);
    const result = await createPendingSessions(
      { id: "pay1", userId: "u1" },
      intent({
        kind: "SESSION_REQUEST",
        payload: { preferredDate: "2026-07-01", preferredTime: "10:00", sessionType: "ONE_ON_ONE", sessionCategory: "GENERAL" },
      })
    );
    expect(result).toEqual([{ id: "s1" }]);
    expect(createSessionRequest).not.toHaveBeenCalled();
  });

  it("creates a SESSION_REQUEST session as PAYMENT_PENDING", async () => {
    db.session.findMany.mockResolvedValueOnce([]); // none yet
    createSessionRequest.mockResolvedValueOnce({ id: "s2" });
    await createPendingSessions(
      { id: "pay1", userId: "u1" },
      intent({
        kind: "SESSION_REQUEST",
        payload: { preferredDate: "2026-07-01", preferredTime: "10:00", sessionType: "ONE_ON_ONE", sessionCategory: "GENERAL", slotId: "slot-1" },
      })
    );
    expect(createSessionRequest).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ initialStatus: "PAYMENT_PENDING", paymentId: "pay1", slotId: "slot-1" })
    );
  });

  it("creates TUTOR_BOOKING rows as PAYMENT_PENDING and does NOT create an enrollment", async () => {
    db.session.findMany.mockResolvedValueOnce([]);
    db.$transaction.mockResolvedValueOnce([{ id: "s3" }]);
    await createPendingSessions(
      { id: "pay1", userId: "u1" },
      intent({
        kind: "TUTOR_BOOKING",
        payload: {
          programmeId: "prog-1",
          tutorId: "t1",
          sessions: [{ date: "2026-07-01", startTime: "10:00", endTime: "11:00", hours: 1 }],
          bookingType: "ALL_AT_ONCE",
        },
      })
    );
    expect(db.session.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "PAYMENT_PENDING", preferredTutorId: "t1", programmeId: "prog-1" }),
      })
    );
    expect(getOrCreateEnrollment).not.toHaveBeenCalled();
  });
});

describe("confirmPaidSession", () => {
  it("no-ops when the payment is not APPROVED", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "pay1", status: "SUBMITTED" });
    await confirmPaidSession("pay1");
    expect(db.session.findMany).not.toHaveBeenCalled();
  });

  it("no-ops (idempotent) when no PAYMENT_PENDING sessions remain", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "pay1", status: "APPROVED" });
    db.session.findMany.mockResolvedValueOnce([]);
    await confirmPaidSession("pay1");
    expect(db.session.update).not.toHaveBeenCalled();
  });

  it("transitions a GENERAL session to PENDING and notifies admins (no enrollment)", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "pay1", status: "APPROVED", userId: "u1" });
    db.session.findMany.mockResolvedValueOnce([
      { id: "s1", sessionCategory: "GENERAL", sessionType: "ONE_ON_ONE", preferredTutorId: null, programmeId: null, hoursBooked: null, liveSessionEnrollmentId: null },
    ]);
    await confirmPaidSession("pay1");
    expect(db.session.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "s1" }, data: expect.objectContaining({ status: "PENDING" }) })
    );
    expect(createAdminNotifications).toHaveBeenCalled();
    expect(getOrCreateEnrollment).not.toHaveBeenCalled();
  });

  it("transitions a PROGRAM session to TUTOR_REVIEW, reserves enrollment hours, assigns the tutor, notifies the tutor", async () => {
    db.payment.findUnique.mockResolvedValueOnce({ id: "pay1", status: "APPROVED", userId: "u1" });
    db.session.findMany.mockResolvedValueOnce([
      { id: "s1", userId: "u1", sessionCategory: "PROGRAM", sessionType: "ONE_ON_ONE", preferredTutorId: "t1", programmeId: "prog-1", hoursBooked: 1, liveSessionEnrollmentId: null },
    ]);
    db.programme.findUnique.mockResolvedValueOnce({ liveSessionDurationHours: 2, sessionTimePeriod: null, deliveryPricing: {} });
    getOrCreateEnrollment.mockResolvedValueOnce({ id: "enr1" });
    addBookedHours.mockResolvedValueOnce({ id: "enr1" });

    await confirmPaidSession("pay1");

    expect(getOrCreateEnrollment).toHaveBeenCalledWith("u1", "prog-1", 2, "t1", "ONE_ON_ONE");
    expect(addBookedHours).toHaveBeenCalledWith("enr1", 1);
    expect(db.session.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "s1" },
        data: expect.objectContaining({ status: "TUTOR_REVIEW", tutorId: "t1", liveSessionEnrollmentId: "enr1" }),
      })
    );
    expect(createNotification).toHaveBeenCalledWith("t1", "SESSION_TUTOR_REVIEW", expect.any(String), expect.any(String), { sessionId: "s1" });
  });
});

describe("cancelPendingSessions", () => {
  it("soft-deletes the PAYMENT_PENDING session(s) for a payment", async () => {
    await cancelPendingSessions("pay1");
    expect(db.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ paymentId: "pay1", status: "PAYMENT_PENDING" }),
        data: expect.objectContaining({ status: "CANCELLED" }),
      })
    );
  });
});
