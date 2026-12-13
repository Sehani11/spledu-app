import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import { getOrCreateEnrollment, addBookedHours } from "@/services/enrollment.service";

/**
 * Thrown by createProgrammeBooking when a booking cannot be created.
 * `code` lets the API route map it to an HTTP status; the webhook logs it.
 */
export class BookingError extends Error {
  code: string;
  userMessage: string;
  httpStatus: number;
  constructor(code: string, message: string, userMessage: string, httpStatus = 400) {
    super(message);
    this.name = "BookingError";
    this.code = code;
    this.userMessage = userMessage;
    this.httpStatus = httpStatus;
  }
}

export interface ProgrammeBookingInput {
  programmeId: string;
  tutorId: string;
  sessions: Array<{
    date: string;
    startTime: string;
    endTime?: string;
    hours: number;
  }>;
  paymentId?: string | null;
  notes?: string | null;
}

/**
 * Creates one or more PROGRAM (course) sessions for a learner against a paid
 * programme enrollment, drawing from the enrollment's remaining hours.
 *
 * Shared by the booking API route (manual flow) and the Stripe webhook
 * (gateway flow) so both paths validate and persist identically.
 *
 * Throws {@link BookingError} on any validation failure.
 */
export async function createProgrammeBooking(
  userId: string,
  data: ProgrammeBookingInput
) {
  // Verify the programme exists and get session time period
  const programme = await prisma.programme.findUnique({
    where: { id: data.programmeId, ...notDeleted },
    select: {
      id: true,
      title: true,
      price: true,
      sessionTimePeriod: true,
      liveSessionDurationHours: true,
    },
  });

  if (!programme) {
    throw new BookingError(
      "NOT_FOUND",
      "Programme not found",
      "The selected programme was not found.",
      404
    );
  }

  const activeTutorAssignments = await prisma.tutorProgrammeAssignment.count({
    where: {
      programmeId: data.programmeId,
      isActive: true,
      tutor: { deletedAt: null },
    },
  });

  if (activeTutorAssignments === 0) {
    throw new BookingError(
      "NO_TUTORS",
      "No tutors assigned to programme",
      "This programme does not have any assigned tutors yet, so learners cannot book sessions for it right now."
    );
  }

  // liveSessionDurationHours is the primary field admins set; sessionTimePeriod is a fallback
  const effectiveSessionHours =
    programme.liveSessionDurationHours ?? programme.sessionTimePeriod;

  if (!effectiveSessionHours) {
    throw new BookingError(
      "NO_SESSION_HOURS",
      "Programme has no session time period configured",
      "This programme does not have a session time period set up yet."
    );
  }

  // Verify the tutor exists and is assigned to the programme
  const tutorAssignment = await prisma.tutorProgrammeAssignment.findUnique({
    where: {
      tutorId_programmeId: {
        tutorId: data.tutorId,
        programmeId: data.programmeId,
      },
    },
  });

  if (!tutorAssignment || !tutorAssignment.isActive) {
    throw new BookingError(
      "TUTOR_NOT_ASSIGNED",
      "Tutor not assigned to programme",
      "The selected tutor is not available for this programme."
    );
  }

  // Remaining-hours bookings (no paymentId — the only way this endpoint is hit) draw
  // from a paid enrollment, so they require an already-APPROVED payment for the
  // programme. The first booking is always paid via checkout; until that payment
  // succeeds the learner has only a PAYMENT_PENDING session and no enrollment, so
  // they must not be able to book further sessions for free. Without this guard
  // getOrCreateEnrollment below would silently mint an enrollment.
  if (!data.paymentId) {
    const approvedPayment = await prisma.payment.findFirst({
      where: { userId, programmeId: data.programmeId, status: "APPROVED", ...notDeleted },
      select: { id: true },
    });
    if (!approvedPayment) {
      throw new BookingError(
        "PAYMENT_NOT_APPROVED",
        "No approved payment for this programme",
        "Your payment hasn't been approved yet. Please complete payment before booking more sessions."
      );
    }
  }

  // Calculate total hours being booked
  const totalHoursBooking = data.sessions.reduce((sum, s) => sum + s.hours, 0);

  // Get or create enrollment
  const enrollment = await getOrCreateEnrollment(
    userId,
    data.programmeId,
    effectiveSessionHours,
    data.tutorId
  );

  // Check if the learner is locked to a different tutor
  if (enrollment.bookedTutorId && enrollment.bookedTutorId !== data.tutorId) {
    throw new BookingError(
      "TUTOR_MISMATCH",
      "Tutor mismatch",
      "You are already assigned to a different tutor for this programme. Please continue with your assigned tutor."
    );
  }

  // Check if booking would exceed remaining hours
  if (totalHoursBooking > enrollment.hoursRemaining + 0.01) {
    throw new BookingError(
      "EXCEEDS_HOURS",
      "Exceeds remaining hours",
      `You can only book up to ${enrollment.hoursRemaining} more hours for this programme.`
    );
  }

  // Create all sessions in a transaction
  const createdSessions = await prisma.$transaction(async (tx) => {
    const sessions = [];

    for (const sessionData of data.sessions) {
      const session = await tx.session.create({
        data: {
          userId,
          tutorId: data.tutorId,
          preferredTutorId: data.tutorId,
          programmeId: data.programmeId,
          liveSessionEnrollmentId: enrollment.id,
          sessionType: "ONE_ON_ONE",
          sessionCategory: "PROGRAM",
          preferredDate: new Date(sessionData.date),
          preferredTime: sessionData.startTime,
          hoursBooked: sessionData.hours,
          status: "TUTOR_REVIEW",
          notes: data.notes ?? null,
          paymentId: data.paymentId ?? null,
        },
      });
      sessions.push(session);
    }

    return sessions;
  });

  // Update enrollment hours
  const updatedEnrollment = await addBookedHours(enrollment.id, totalHoursBooking);

  return {
    sessions: createdSessions,
    enrollment: updatedEnrollment,
    totalHoursBooked: totalHoursBooking,
  };
}
