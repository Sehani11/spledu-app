import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    programme: { findUnique: vi.fn() },
    tutorProgrammeAssignment: { count: vi.fn(), findUnique: vi.fn() },
    payment: { findFirst: vi.fn() },
    session: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const getOrCreateEnrollment = vi.fn();
const addBookedHours = vi.fn();
vi.mock("@/services/enrollment.service", () => ({
  getOrCreateEnrollment: (...a: unknown[]) => getOrCreateEnrollment(...a),
  addBookedHours: (...a: unknown[]) => addBookedHours(...a),
}));

import { prisma } from "@/lib/prisma";
import {
  createProgrammeBooking,
  BookingError,
} from "@/services/booking.service";

const db = prisma as unknown as {
  programme: { findUnique: ReturnType<typeof vi.fn> };
  tutorProgrammeAssignment: {
    count: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
  };
  payment: { findFirst: ReturnType<typeof vi.fn> };
  session: { create: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

const PROGRAMME_ID = "prog-1";
const TUTOR_ID = "tutor-1";

function happyPath() {
  db.programme.findUnique.mockResolvedValue({
    id: PROGRAMME_ID,
    title: "IELTS",
    price: 200,
    sessionTimePeriod: 1,
    liveSessionDurationHours: 2,
  });
  db.tutorProgrammeAssignment.count.mockResolvedValue(1);
  db.tutorProgrammeAssignment.findUnique.mockResolvedValue({
    tutorId: TUTOR_ID,
    programmeId: PROGRAMME_ID,
    isActive: true,
  });
  getOrCreateEnrollment.mockResolvedValue({
    id: "enr-1",
    bookedTutorId: null,
    hoursRemaining: 4,
  });
  // $transaction(callback) form: run the callback with a tx that creates sessions
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
    fn({
      session: {
        create: async (args: any) => ({ id: "sess-new", ...args.data }),
      },
    })
  );
  addBookedHours.mockResolvedValue({ id: "enr-1", hoursRemaining: 2 });
}

const input = {
  programmeId: PROGRAMME_ID,
  tutorId: TUTOR_ID,
  sessions: [{ date: "2026-07-01", startTime: "10:00", hours: 2 }],
  paymentId: "pay-1",
  notes: null,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createProgrammeBooking — happy path", () => {
  it("creates PROGRAM/ONE_ON_ONE sessions in TUTOR_REVIEW and books the hours", async () => {
    happyPath();
    const result = await createProgrammeBooking("u1", input);

    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0]).toMatchObject({
      sessionType: "ONE_ON_ONE",
      sessionCategory: "PROGRAM",
      status: "TUTOR_REVIEW",
      paymentId: "pay-1",
      programmeId: PROGRAMME_ID,
      tutorId: TUTOR_ID,
    });
    expect(addBookedHours).toHaveBeenCalledWith("enr-1", 2);
    expect(result.totalHoursBooked).toBe(2);
  });
});

describe("createProgrammeBooking — validation failures throw BookingError", () => {
  it("throws NOT_FOUND (404) when the programme is missing", async () => {
    db.programme.findUnique.mockResolvedValue(null);
    await expect(createProgrammeBooking("u1", input)).rejects.toMatchObject({
      code: "NOT_FOUND",
      httpStatus: 404,
    });
  });

  it("throws NO_TUTORS when no active tutor is assigned", async () => {
    happyPath();
    db.tutorProgrammeAssignment.count.mockResolvedValue(0);
    await expect(createProgrammeBooking("u1", input)).rejects.toBeInstanceOf(
      BookingError
    );
    await expect(
      createProgrammeBooking("u1", input)
    ).rejects.toMatchObject({ code: "NO_TUTORS" });
  });

  it("throws TUTOR_NOT_ASSIGNED when the tutor is not on the programme", async () => {
    happyPath();
    db.tutorProgrammeAssignment.findUnique.mockResolvedValue(null);
    await expect(
      createProgrammeBooking("u1", input)
    ).rejects.toMatchObject({ code: "TUTOR_NOT_ASSIGNED" });
  });

  it("throws TUTOR_MISMATCH when the learner is locked to a different tutor", async () => {
    happyPath();
    getOrCreateEnrollment.mockResolvedValue({
      id: "enr-1",
      bookedTutorId: "other-tutor",
      hoursRemaining: 4,
    });
    await expect(
      createProgrammeBooking("u1", input)
    ).rejects.toMatchObject({ code: "TUTOR_MISMATCH" });
  });

  it("throws EXCEEDS_HOURS when the booking exceeds remaining hours", async () => {
    happyPath();
    getOrCreateEnrollment.mockResolvedValue({
      id: "enr-1",
      bookedTutorId: null,
      hoursRemaining: 1,
    });
    await expect(
      createProgrammeBooking("u1", {
        ...input,
        sessions: [{ date: "2026-07-01", startTime: "10:00", hours: 2 }],
      })
    ).rejects.toMatchObject({ code: "EXCEEDS_HOURS" });
    expect(addBookedHours).not.toHaveBeenCalled();
  });

  it("throws PAYMENT_NOT_APPROVED for a remaining-hours booking (no paymentId) with no approved payment", async () => {
    happyPath();
    db.payment.findFirst.mockResolvedValue(null); // no approved payment yet
    await expect(
      createProgrammeBooking("u1", { ...input, paymentId: null })
    ).rejects.toMatchObject({ code: "PAYMENT_NOT_APPROVED" });
    expect(getOrCreateEnrollment).not.toHaveBeenCalled();
  });

  it("allows a remaining-hours booking (no paymentId) once an approved payment exists", async () => {
    happyPath();
    db.payment.findFirst.mockResolvedValue({ id: "pay-approved" });
    const result = await createProgrammeBooking("u1", { ...input, paymentId: null });
    expect(result.sessions).toHaveLength(1);
    expect(db.payment.findFirst).toHaveBeenCalled();
  });
});
