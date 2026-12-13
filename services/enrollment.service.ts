import { prisma } from "@/lib/prisma";

/**
 * Get or create a programme enrollment for a learner.
 * If an enrollment already exists, returns it. Otherwise creates a new one.
 */
export async function getOrCreateEnrollment(
  learnerId: string,
  programmeId: string,
  totalHours: number,
  bookedTutorId?: string | null,
  sessionType: "ONE_ON_ONE" | "GROUP" = "ONE_ON_ONE"
) {
  const existing = await prisma.liveSessionEnrollment.findUnique({
    where: {
      learnerId_programmeId_sessionType: { learnerId, programmeId, sessionType },
    },
    include: {
      programme: {
        select: { id: true, title: true, slug: true, price: true, sessionTimePeriod: true, liveHourlyRate: true },
      },
      bookedTutor: {
        select: { id: true, fullName: true, email: true, profilePhotoUrl: true },
      },
    },
  });

  if (existing) {
    // Self-heal: if totalHours was created as 0 (bug) but we now have the correct value, fix it
    const needsTotalHoursUpdate = existing.totalHours === 0 && totalHours > 0;
    const needsTutorUpdate = bookedTutorId && !existing.bookedTutorId;

    if (needsTotalHoursUpdate || needsTutorUpdate) {
      const updateData: Record<string, unknown> = {};
      if (needsTutorUpdate) updateData.bookedTutorId = bookedTutorId;
      if (needsTotalHoursUpdate) {
        updateData.totalHours = totalHours;
        // Recalculate hoursRemaining based on corrected totalHours
        updateData.hoursRemaining = Math.max(0, totalHours - existing.hoursBooked);
      }
      return prisma.liveSessionEnrollment.update({
        where: { id: existing.id },
        data: updateData,
        include: {
          programme: {
            select: { id: true, title: true, slug: true, price: true, sessionTimePeriod: true, liveHourlyRate: true },
          },
          bookedTutor: {
            select: { id: true, fullName: true, email: true, profilePhotoUrl: true },
          },
        },
      });
    }
    return existing;
  }

  return prisma.liveSessionEnrollment.create({
    data: {
      learnerId,
      programmeId,
      sessionType,
      bookedTutorId: bookedTutorId ?? null,
      totalHours,
      hoursBooked: 0,
      hoursRemaining: totalHours,
    },
    include: {
      programme: {
        select: { id: true, title: true, slug: true, price: true, sessionTimePeriod: true, liveHourlyRate: true },
      },
      bookedTutor: {
        select: { id: true, fullName: true, email: true, profilePhotoUrl: true },
      },
    },
  });
}

/**
 * Update enrollment hours after a booking is confirmed.
 */
export async function addBookedHours(enrollmentId: string, hours: number) {
  const enrollment = await prisma.liveSessionEnrollment.findUnique({
    where: { id: enrollmentId },
  });

  if (!enrollment) {
    throw Object.assign(new Error("Enrollment not found"), { code: "P2025" });
  }

  const newHoursBooked = enrollment.hoursBooked + hours;
  const newHoursRemaining = Math.max(0, enrollment.totalHours - newHoursBooked);

  return prisma.liveSessionEnrollment.update({
    where: { id: enrollmentId },
    data: {
      hoursBooked: newHoursBooked,
      hoursRemaining: newHoursRemaining,
    },
    include: {
      programme: {
        select: { id: true, title: true, slug: true, price: true, sessionTimePeriod: true, liveHourlyRate: true },
      },
      bookedTutor: {
        select: { id: true, fullName: true, email: true, profilePhotoUrl: true },
      },
    },
  });
}

/**
 * Refund hours back to an enrollment (on session cancellation or rejection).
 */
export async function refundBookedHours(enrollmentId: string, hours: number) {
  const enrollment = await prisma.liveSessionEnrollment.findUnique({
    where: { id: enrollmentId },
  });

  if (!enrollment) return; // enrollment may not exist (e.g. already deleted) — silently skip

  const newHoursBooked = Math.max(0, enrollment.hoursBooked - hours);
  const newHoursRemaining = Math.max(0, enrollment.totalHours - newHoursBooked);

  return prisma.liveSessionEnrollment.update({
    where: { id: enrollmentId },
    data: {
      hoursBooked: newHoursBooked,
      hoursRemaining: newHoursRemaining,
    },
  });
}

/**
 * Get a single enrollment by ID.
 */
export async function getEnrollmentById(enrollmentId: string) {
  return prisma.liveSessionEnrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      programme: {
        select: { id: true, title: true, slug: true, price: true, sessionTimePeriod: true, liveHourlyRate: true },
      },
      bookedTutor: {
        select: { id: true, fullName: true, email: true, profilePhotoUrl: true },
      },
      learner: {
        select: { id: true, fullName: true, email: true },
      },
      sessions: {
        select: {
          id: true,
          preferredDate: true,
          preferredTime: true,
          status: true,
          hoursBooked: true,
        },
        orderBy: { preferredDate: "asc" },
      },
    },
  });
}

/**
 * Get all enrollments for a learner.
 */
export async function getEnrollmentsForLearner(learnerId: string) {
  return prisma.liveSessionEnrollment.findMany({
    where: { learnerId },
    include: {
      programme: {
        select: { id: true, title: true, slug: true, price: true, sessionTimePeriod: true, liveSessionDurationHours: true, liveHourlyRate: true, imageUrl: true },
      },
      bookedTutor: {
        select: { id: true, fullName: true, email: true, profilePhotoUrl: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
}

/**
 * Get enrollment for a specific learner + programme combination.
 */
export async function getEnrollmentByLearnerAndProgramme(
  learnerId: string,
  programmeId: string,
  sessionType: "ONE_ON_ONE" | "GROUP" = "ONE_ON_ONE"
) {
  return prisma.liveSessionEnrollment.findUnique({
    where: {
      learnerId_programmeId_sessionType: { learnerId, programmeId, sessionType },
    },
    include: {
      programme: {
        select: { id: true, title: true, slug: true, price: true, sessionTimePeriod: true, liveHourlyRate: true },
      },
      bookedTutor: {
        select: { id: true, fullName: true, email: true, profilePhotoUrl: true },
      },
    },
  });
}
