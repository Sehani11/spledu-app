import { prisma } from "@/lib/prisma";
import { scheduleDelayedEvent, cancelScheduledEvent } from "@/services/queue.service";
import { TEMP_HOLD_DURATION_MS } from "@/lib/constants/scheduling";

// ─── Types ────────────────────────────────────────────────────────────────────

type CreateAvailabilityData =
  | {
      type: "SPECIFIC_DATE";
      specificDate: string; // "YYYY-MM-DD"
      startTime: string;
      endTime: string;
    }
  | {
      type: "RECURRING";
      daysOfWeek: number[];
      startTime: string;
      endTime: string;
      repeatUntil?: string; // "YYYY-MM-DD"
      excludedDates?: string[]; // "YYYY-MM-DD"[]
    };

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export async function getTutorAvailabilities(tutorId: string) {
  return prisma.tutorAvailability.findMany({
    where: { tutorId },
    orderBy: [{ type: "asc" }, { createdAt: "asc" }],
  });
}

export async function getActiveTutorAvailabilities(tutorId: string) {
  return prisma.tutorAvailability.findMany({
    where: { tutorId, isActive: true },
    orderBy: [{ type: "asc" }, { createdAt: "asc" }],
  });
}

export async function createTutorAvailability(
  tutorId: string,
  data: CreateAvailabilityData
) {
  if (data.type === "SPECIFIC_DATE") {
    return prisma.tutorAvailability.create({
      data: {
        tutorId,
        type: "SPECIFIC_DATE",
        specificDate: data.specificDate,
        daysOfWeek: [],
        startTime: data.startTime,
        endTime: data.endTime,
      },
    });
  } else {
    return prisma.tutorAvailability.create({
      data: {
        tutorId,
        type: "RECURRING",
        daysOfWeek: data.daysOfWeek,
        startTime: data.startTime,
        endTime: data.endTime,
        repeatUntil: data.repeatUntil ?? null,
        excludedDates: data.excludedDates ?? [],
      },
    });
  }
}

export async function updateTutorAvailability(
  id: string,
  tutorId: string,
  data: {
    isActive?: boolean;
    specificDate?: string;
    daysOfWeek?: number[];
    repeatUntil?: string | null;
    excludedDates?: string[];
    startTime?: string;
    endTime?: string;
  }
) {
  const existing = await prisma.tutorAvailability.findUnique({ where: { id } });

  if (!existing) {
    throw Object.assign(new Error("Availability slot not found"), { code: "P2025" });
  }

  if (existing.tutorId !== tutorId) {
    throw new Error("You can only update your own availability slots");
  }

  return prisma.tutorAvailability.update({ where: { id }, data });
}

export async function deleteTutorAvailability(id: string, tutorId: string) {
  const existing = await prisma.tutorAvailability.findUnique({ where: { id } });

  if (!existing) {
    throw Object.assign(new Error("Availability slot not found"), { code: "P2025" });
  }

  if (existing.tutorId !== tutorId) {
    throw new Error("You can only delete your own availability slots");
  }

  return prisma.tutorAvailability.delete({ where: { id } });
}

// ─── Temporary holds (programme / tutor-availability path) ───────────────────

export async function createTutorAvailabilityHold(
  tutorId: string,
  userId: string,
  date: string,
  startTime: string,
  endTime: string
) {
  const expiresAt = new Date(Date.now() + TEMP_HOLD_DURATION_MS);
  const now = new Date();

  const hold = await prisma.$transaction(async (tx) => {
    // Clean up expired holds for this tutor/date/time first
    await tx.tutorAvailabilityHold.deleteMany({
      where: { tutorId, date, startTime, expiresAt: { lte: now } },
    });

    // Check if another user already holds this slot
    const existing = await tx.tutorAvailabilityHold.findFirst({
      where: { tutorId, date, startTime, expiresAt: { gt: now } },
    });
    if (existing) {
      throw Object.assign(
        new Error("This time slot is temporarily held by another learner. Please select another."),
        { code: "SLOT_TEMP_BOOKED" }
      );
    }

    // Check if a session is already booked for this tutor/date/time
    const bookedSession = await tx.session.findFirst({
      where: {
        tutorId,
        preferredDate: new Date(date + "T12:00:00Z"),
        status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
        deletedAt: null,
      },
    });
    if (bookedSession) {
      throw Object.assign(
        new Error("This time slot is no longer available. Please select another."),
        { code: "SLOT_TAKEN" }
      );
    }

    return tx.tutorAvailabilityHold.create({
      data: { tutorId, userId, date, startTime, endTime, expiresAt },
    });
  });

  // Schedule QStash to auto-delete at the hold's expiry (TEMP_HOLD_DURATION_MS)
  const notBefore = Math.floor(expiresAt.getTime() / 1000);
  scheduleDelayedEvent(
    "tutor-availability.hold.expired",
    { holdId: hold.id },
    notBefore
  )
    .then((messageId) =>
      prisma.tutorAvailabilityHold.update({
        where: { id: hold.id },
        data: { qstashMessageId: messageId },
      })
    )
    .catch((err) =>
      console.error("[tutor-avail-hold] Failed to schedule QStash expiry for", hold.id, err)
    );

  return hold;
}

export async function getActiveTutorAvailabilityHolds(tutorId: string) {
  const now = new Date();
  // Clean up expired holds first (belt-and-suspenders alongside QStash)
  await prisma.tutorAvailabilityHold.deleteMany({
    where: { tutorId, expiresAt: { lte: now } },
  });
  return prisma.tutorAvailabilityHold.findMany({
    where: { tutorId, expiresAt: { gt: now } },
    select: { date: true, startTime: true, endTime: true },
  });
}

export async function releaseTutorAvailabilityHold(
  tutorId: string,
  userId: string,
  date: string,
  startTime: string
) {
  const holds = await prisma.tutorAvailabilityHold.findMany({
    where: { tutorId, userId, date, startTime },
    select: { id: true, qstashMessageId: true },
  });

  for (const h of holds) {
    if (h.qstashMessageId) {
      cancelScheduledEvent(h.qstashMessageId).catch(() => {});
    }
  }

  await prisma.tutorAvailabilityHold.deleteMany({
    where: { tutorId, userId, date, startTime },
  });
}

// ─── Booked slots ─────────────────────────────────────────────────────────────

export async function getTutorBookedSlots(
  tutorId: string,
  startDate?: string,
  endDate?: string
) {
  const where: Record<string, unknown> = {
    tutorId,
    status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
    deletedAt: null,
  };

  if (startDate || endDate) {
    where.preferredDate = {};
    if (startDate) (where.preferredDate as Record<string, unknown>).gte = new Date(startDate);
    if (endDate) (where.preferredDate as Record<string, unknown>).lte = new Date(endDate);
  }

  return prisma.session.findMany({
    where,
    select: {
      id: true,
      preferredDate: true,
      preferredTime: true,
      hoursBooked: true,
      status: true,
      slot: {
        select: { date: true, startTime: true, endTime: true },
      },
    },
    orderBy: { preferredDate: "asc" },
  });
}

// ─── Availability check ───────────────────────────────────────────────────────

/**
 * Check whether a tutor is available for a session at the given date/time/duration.
 * Checks both SPECIFIC_DATE and RECURRING availability entries.
 */
export async function checkTutorAvailabilityForSession(
  tutorId: string,
  date: string,      // "YYYY-MM-DD"
  startTime: string, // "HH:mm"
  hours: number
): Promise<{ available: boolean; reason?: string }> {
  const endTime = addHoursToTime(startTime, hours);
  // Use noon to avoid UTC day boundary issues
  const dayOfWeek = new Date(date + "T12:00:00").getDay();

  const availabilities = await prisma.tutorAvailability.findMany({
    where: { tutorId, isActive: true },
  });

  const coversWindow = availabilities.some((slot) => {
    // Time window must be fully covered
    if (slot.startTime > startTime || slot.endTime < endTime) return false;

    if (slot.type === "SPECIFIC_DATE") {
      return slot.specificDate === date;
    } else {
      // RECURRING
      if (!slot.daysOfWeek.includes(dayOfWeek)) return false;
      if (slot.repeatUntil && date > slot.repeatUntil) return false;
      if (slot.excludedDates.includes(date)) return false;
      return true;
    }
  });

  if (!coversWindow) {
    return {
      available: false,
      reason: "Tutor has no availability window covering this session time.",
    };
  }

  // Conflict check against active temporary holds
  const now = new Date();
  const activeHolds = await prisma.tutorAvailabilityHold.findMany({
    where: { tutorId, date, expiresAt: { gt: now } },
    select: { startTime: true, endTime: true },
  });
  for (const h of activeHolds) {
    if (timesOverlap(startTime, endTime, h.startTime, h.endTime)) {
      return {
        available: false,
        reason: "This time slot is temporarily held by another learner.",
      };
    }
  }

  // Conflict check against already-booked sessions
  const bookedSessions = await prisma.session.findMany({
    where: {
      tutorId,
      status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
      deletedAt: null,
    },
    select: { preferredDate: true, preferredTime: true, hoursBooked: true },
  });

  for (const s of bookedSessions) {
    const sDate =
      s.preferredDate instanceof Date
        ? s.preferredDate.toISOString().slice(0, 10)
        : String(s.preferredDate).slice(0, 10);
    if (sDate !== date) continue;

    const sEnd = addHoursToTime(s.preferredTime, s.hoursBooked ?? 1);
    if (timesOverlap(startTime, endTime, s.preferredTime, sEnd)) {
      return {
        available: false,
        reason: `Tutor already has a booked session from ${s.preferredTime} to ${sEnd} on this date.`,
      };
    }
  }

  return { available: true };
}

// ─── Affected sessions ────────────────────────────────────────────────────────

/**
 * Returns PENDING / TUTOR_REVIEW / APPROVED sessions that fall within the
 * date-and-time window of the given availability slot.
 *
 * For SPECIFIC_DATE slots  → sessions on exactly that date whose time overlaps.
 * For RECURRING slots      → sessions on any matching day-of-week (within
 *                            repeatUntil if set, not in excludedDates) whose
 *                            time overlaps the slot window.
 */
export async function getAffectedSessionsForAvailability(
  availabilityId: string,
  tutorId: string
) {
  const slot = await prisma.tutorAvailability.findUnique({
    where: { id: availabilityId },
  });

  if (!slot || slot.tutorId !== tutorId) return [];

  // Fetch all upcoming/active sessions for this tutor
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sessions = await prisma.session.findMany({
    where: {
      OR: [{ tutorId }, { preferredTutorId: tutorId }],
      status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
      preferredDate: { gte: today },
      deletedAt: null,
    },
    select: {
      id: true,
      preferredDate: true,
      preferredTime: true,
      hoursBooked: true,
      status: true,
      user: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { preferredDate: "asc" },
  });

  // Filter sessions whose date+time falls within the availability window
  return sessions.filter((s) => {
    const dateStr =
      s.preferredDate instanceof Date
        ? s.preferredDate.toISOString().slice(0, 10)
        : String(s.preferredDate).slice(0, 10);

    const sessionEndTime = addHoursToTime(s.preferredTime, s.hoursBooked ?? 1);
    const timesOverlap = timesOverlapUtil(
      slot.startTime,
      slot.endTime,
      s.preferredTime,
      sessionEndTime
    );

    if (!timesOverlap) return false;

    if (slot.type === "SPECIFIC_DATE") {
      return slot.specificDate === dateStr;
    } else {
      // RECURRING
      const dayOfWeek = new Date(dateStr + "T12:00:00").getDay();
      if (!slot.daysOfWeek.includes(dayOfWeek)) return false;
      if (slot.repeatUntil && dateStr > slot.repeatUntil) return false;
      if (slot.excludedDates.includes(dateStr)) return false;
      return true;
    }
  });
}

function timesOverlapUtil(s1: string, e1: string, s2: string, e2: string): boolean {
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  return toMin(s1) < toMin(e2) && toMin(s2) < toMin(e1);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function addHoursToTime(time: string, hours: number): string {
  const [h, m] = time.split(":").map(Number);
  const totalMinutes = h * 60 + m + Math.round(hours * 60);
  const newH = Math.floor(totalMinutes / 60) % 24;
  const newM = totalMinutes % 60;
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}`;
}

function timesOverlap(start1: string, end1: string, start2: string, end2: string): boolean {
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  return toMin(start1) < toMin(end2) && toMin(start2) < toMin(end1);
}
