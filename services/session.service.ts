import moment from "moment-timezone";

import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import type { SessionStatus, SessionType } from "@/lib/generated/prisma/client";
import {
  scheduleDelayedEvent,
  cancelScheduledEvent,
} from "@/services/queue.service";

// ---------------------------------------------------------------------------
// Timezone helpers
// ---------------------------------------------------------------------------

/**
 * Returns the session timezone configured via SYSTEM_TIMEZONE env var.
 * Defaults to "Europe/London" (UK — handles BST/GMT automatically).
 * Set SYSTEM_TIMEZONE to any IANA timezone string, e.g. "Asia/Colombo".
 */
function getSessionTimezone(): string {
  return process.env.SYSTEM_TIMEZONE ?? "Europe/London";
}

/**
 * Converts a session's stored date + time string into an absolute UTC Date
 * using the configured SYSTEM_TIMEZONE.
 *
 * The `preferredDate` is stored in the DB as a UTC DateTime (time component
 * is ignored here — only the YYYY-MM-DD portion is used). The `preferredTime`
 * ("HH:mm") is treated as local time in SYSTEM_TIMEZONE.
 */
export function getSessionDateTimeUTC(
  preferredDate: Date,
  preferredTime: string
): Date {
  const tz = getSessionTimezone();
  // Extract the calendar date in the configured timezone
  const dateStr = moment.tz(preferredDate, tz).format("YYYY-MM-DD");
  // Combine date + time and interpret in that timezone
  const sessionMoment = moment.tz(
    `${dateStr} ${preferredTime}`,
    "YYYY-MM-DD HH:mm",
    tz
  );

  if (!sessionMoment.isValid()) {
    throw new Error(
      `[session] Invalid date/time: "${dateStr} ${preferredTime}" in timezone "${tz}"`
    );
  }

  return sessionMoment.toDate();
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

export async function createSessionRequest(
  userId: string,
  data: {
    sessionType: SessionType;
    preferredDate: Date;
    preferredTime: string;
    notes?: string | null;
    slotId?: string | null;
    paymentId?: string | null;
    programmeId?: string | null;
    preferredTutorId?: string | null;
    sessionCategory?: "PROGRAM" | "GENERAL";
    // PAYMENT_PENDING: created at gateway checkout, before payment — holds the slot and
    // is transitioned (and its enrollment created) by the webhook on payment success.
    initialStatus?: "PENDING" | "TUTOR_REVIEW" | "PAYMENT_PENDING";
    hoursBooked?: number | null;
    participantEmails?: string[];
  }
) {
  // Prevent duplicate requests for same slot (if slot-based). PAYMENT_PENDING also
  // occupies the slot, so an in-flight payment blocks a rival before they're charged.
  if (data.slotId) {
    const existingForSlot = await prisma.session.findFirst({
      where: {
        slotId: data.slotId,
        status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
        ...notDeleted,
      },
    });
    if (existingForSlot) {
      throw Object.assign(
        new Error("This time slot is no longer available. Please select another."),
        { code: "SLOT_TAKEN" }
      );
    }
  } else {
    // Prevent duplicate PENDING requests for same date/time/type (free-form)
    const existing = await prisma.session.findFirst({
      where: {
        userId,
        sessionType: data.sessionType,
        preferredDate: data.preferredDate,
        preferredTime: data.preferredTime,
        status: "PENDING",
        ...notDeleted,
      },
    });
    if (existing) {
      return existing;
    }
  }

  const status = data.initialStatus ?? "PENDING";

  // Resolve or create LiveSessionEnrollment for PROGRAM sessions.
  // ONE_ON_ONE uses live session hours; GROUP uses group-live-hours — tracked separately.
  // PAYMENT_PENDING sessions DON'T create the enrollment yet: the enrollment (and its
  // bookable remaining hours) is created on payment success, so a learner can't book
  // remaining hours until they've paid.
  let liveSessionEnrollmentId: string | null = null;
  if (status !== "PAYMENT_PENDING" && data.sessionCategory === "PROGRAM" && data.programmeId && data.hoursBooked) {
    const { getOrCreateEnrollment, addBookedHours } = await import("@/services/enrollment.service");
    const programme = await prisma.programme.findUnique({
      where: { id: data.programmeId },
      select: { sessionTimePeriod: true, liveSessionDurationHours: true, deliveryPricing: true },
    });

    let totalHours: number;
    if (data.sessionType === "GROUP") {
      const pricing = (programme?.deliveryPricing ?? {}) as Record<string, number>;
      totalHours = pricing["group-live-hours"] ?? data.hoursBooked;
    } else {
      totalHours = programme?.liveSessionDurationHours ?? programme?.sessionTimePeriod ?? 0;
    }

    const enrollment = await getOrCreateEnrollment(
      userId,
      data.programmeId,
      totalHours,
      data.preferredTutorId ?? null,
      data.sessionType ?? "ONE_ON_ONE"
    );
    const updated = await addBookedHours(enrollment.id, data.hoursBooked);
    liveSessionEnrollmentId = updated.id;
  }

  const session = await prisma.session.create({
    data: {
      userId,
      sessionType: data.sessionType,
      preferredDate: data.preferredDate,
      preferredTime: data.preferredTime,
      notes: data.notes ?? null,
      slotId: data.slotId ?? null,
      paymentId: data.paymentId ?? null,
      preferredTutorId: data.preferredTutorId ?? null,
      programmeId: data.programmeId ?? null,
      sessionCategory: data.sessionCategory ?? "GENERAL",
      hoursBooked: data.hoursBooked ?? null,
      participantEmails: data.participantEmails ?? [],
      liveSessionEnrollmentId,
      status,
      // Assign the preferred tutor onto the session for:
      //  • TUTOR_REVIEW (gateway payment already confirmed), and
      //  • PAYMENT_PENDING *programme* bookings — so the tutor's slot is held while the
      //    payment is in flight. The availability + booked-slots conflict checks key on
      //    tutorId, and a programme booking has no slotId, so without this the pending
      //    session wouldn't hold the slot. Consultations stay tutor-less here (assigned
      //    by an admin later); their slot is held by slotId instead.
      ...((status === "TUTOR_REVIEW" ||
        (status === "PAYMENT_PENDING" && data.sessionCategory === "PROGRAM")) &&
      data.preferredTutorId
        ? { tutorId: data.preferredTutorId }
        : {}),
    },
  });

  // Cancel temporary bookings for this slot now that the session owns it
  if (data.slotId) {
    prisma.slotTemporaryBooking
      .findMany({ where: { slotId: data.slotId }, select: { id: true, qstashMessageId: true } })
      .then(async (bookings) => {
        const { cancelScheduledEvent } = await import("@/services/queue.service");
        for (const b of bookings) {
          if (b.qstashMessageId) cancelScheduledEvent(b.qstashMessageId).catch(() => {});
        }
        await prisma.slotTemporaryBooking.deleteMany({ where: { slotId: data.slotId! } });
      })
      .catch(() => {}); // non-critical
  }

  return session;
}

export async function getSessionsByProgrammeId(
  programmeId: string,
  filters?: { status?: SessionStatus; page?: number; limit?: number }
) {
  const page = filters?.page ?? 1;
  const limit = filters?.limit ?? 20;
  const skip = (page - 1) * limit;

  // Query session IDs linked to this programme via raw SQL (new column)
  const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
    `SELECT id FROM "sessions"
     WHERE programme_id = $1
       AND deleted_at IS NULL
     ${filters?.status ? `AND status = '${filters.status}'` : ""}
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    programmeId,
    limit,
    skip
  );
  const ids = rows.map((r) => r.id);

  const totalRows = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
    `SELECT COUNT(*) as count FROM "sessions"
     WHERE programme_id = $1
       AND deleted_at IS NULL
     ${filters?.status ? `AND status = '${filters.status}'` : ""}`,
    programmeId
  );
  const total = Number(totalRows[0]?.count ?? 0);

  if (ids.length === 0) return { sessions: [], total, page, limit };

  const sessions = await prisma.session.findMany({
    where: { id: { in: ids } },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      tutor: { select: { id: true, fullName: true, email: true } },
      slot: true,
      payment: {
        select: {
          id: true,
          status: true,
          proofUrl: true,
          amount: true,
          currency: true,
          programme: { select: { id: true, title: true, slug: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return { sessions, total, page, limit };
}

export async function getSessionsByUserId(
  userId: string,
  filters?: {
    status?: SessionStatus;
    statusIn?: SessionStatus[];
    page?: number;
    limit?: number;
    sortOrder?: "asc" | "desc";
  }
) {
  const page = filters?.page ?? 1;
  const limit = filters?.limit ?? 20;
  const skip = (page - 1) * limit;
  const sortOrder = filters?.sortOrder;

  const where = {
    userId,
    ...notDeleted,
    ...(filters?.statusIn
      ? { status: { in: filters.statusIn } }
      : filters?.status
      ? { status: filters.status }
      : {}),
  };

  // If explicit sortOrder provided, sort by createdAt; otherwise use natural date ordering
  const orderBy = sortOrder
    ? { createdAt: sortOrder }
    : filters?.statusIn
    ? { preferredDate: filters.statusIn.includes("COMPLETED") ? ("desc" as const) : ("asc" as const) }
    : { preferredDate: "desc" as const };

  const [sessions, total] = await Promise.all([
    prisma.session.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        tutor: { select: { id: true, fullName: true, email: true } },
        slot: true,
        programme: { select: { id: true, title: true, slug: true } },
        payment: {
          select: {
            id: true,
            status: true,
            proofUrl: true,
            programme: { select: { id: true, title: true, slug: true } },
          },
        },
      },
    }),
    prisma.session.count({ where }),
  ]);

  return { sessions, total, page, limit };
}

export async function getSessionsByTutorId(
  tutorId: string,
  filters?: { status?: SessionStatus; page?: number; limit?: number }
) {
  const page = filters?.page ?? 1;
  const limit = filters?.limit ?? 20;
  const skip = (page - 1) * limit;

  const statusFilter = filters?.status;

  // Include sessions where this tutor is assigned (tutorId), or where the
  // learner chose this tutor as preferredTutor and payment is still pending.
  const where = {
    ...notDeleted,
    OR: [
      // PAYMENT_PENDING programme sessions carry tutorId (to hold the slot) but must
      // stay invisible to the tutor until the learner has paid, so exclude them when
      // no explicit status filter is applied.
      {
        tutorId,
        ...(statusFilter
          ? { status: statusFilter }
          : { status: { not: "PAYMENT_PENDING" as const } }),
      },
      ...(!statusFilter || statusFilter === "PENDING"
        ? [{ preferredTutorId: tutorId, status: "PENDING" as const }]
        : []),
    ],
  };

  const [sessions, total] = await Promise.all([
    prisma.session.findMany({
      where,
      orderBy: { preferredDate: "desc" },
      skip,
      take: limit,
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
        tutor: {
          select: { id: true, fullName: true, email: true },
        },
      },
    }),
    prisma.session.count({ where }),
  ]);

  return { sessions, total, page, limit };
}

export async function getSessionById(id: string) {
  return prisma.session.findUnique({
    where: { id, ...notDeleted },
    include: {
      user: {
        select: { id: true, email: true, fullName: true },
      },
      tutor: {
        select: { id: true, email: true, fullName: true },
      },
      programme: {
        select: { id: true, title: true },
      },
    },
  });
}

export async function getAllSessions(
  filters?: { status?: SessionStatus; adminOnly?: boolean; sortOrder?: 'asc' | 'desc'; search?: string },
  opts?: { page?: number; pageSize?: number },
) {
  const page = Math.max(1, opts?.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts?.pageSize ?? 10));
  const skip = (page - 1) * pageSize;

  const where: any = {
    ...notDeleted,
    ...(filters?.status ? { status: filters.status } : {}),
  };

  if (filters?.adminOnly) {
    where.OR = [
      { sessionCategory: "GENERAL" },
      { sessionCategory: "PROGRAM", preferredTutorId: null }
    ];
  }

  if (filters?.search) {
    const searchConditions = [
      { user: { fullName: { contains: filters.search, mode: "insensitive" } } },
      { user: { email: { contains: filters.search, mode: "insensitive" } } },
      { programme: { title: { contains: filters.search, mode: "insensitive" } } },
    ];
    if (where.OR) {
      const existingOr = where.OR;
      delete where.OR;
      where.AND = [
        { OR: existingOr },
        { OR: searchConditions }
      ];
    } else {
      where.OR = searchConditions;
    }
  }

  const include = {
    user: { select: { id: true, email: true, fullName: true } },
    tutor: { select: { id: true, email: true, fullName: true } },
    preferredTutor: { select: { id: true, email: true, fullName: true } },
    slot: true,
    payment: {
      select: {
        id: true,
        status: true,
        proofUrl: true,
        amount: true,
        currency: true,
        programme: { select: { id: true, title: true, slug: true } },
      },
    },
    programme: { select: { id: true, title: true, slug: true } },
  };

  const sortOrder = filters?.sortOrder ?? 'desc';

  const [sessions, total] = await Promise.all([
    prisma.session.findMany({ where, include, orderBy: { createdAt: sortOrder }, skip, take: pageSize }),
    prisma.session.count({ where }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { sessions, pagination: { total, page, pageSize, pageCount } };
}

/**
 * Admin approves a PENDING session → transitions to TUTOR_REVIEW.
 * Assigns the tutor (preferredTutor or explicit tutorId) and stores the videoLink.
 * Reminders are NOT scheduled yet — they happen when the tutor gives final approval.
 */
export async function approveSession(
  sessionId: string,
  videoLink: string | null | undefined,
  assignedTutorId?: string | null
) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId, ...notDeleted },
    include: { payment: { select: { status: true } } },
  });

  if (!session) {
    throw Object.assign(new Error("Session not found"), { code: "P2025" });
  }

  if (session.status !== "PENDING") {
    throw new Error("Only pending sessions can be approved");
  }

  // Block assignment if the session has a payment that has not been confirmed
  if (session.payment && session.payment.status !== "APPROVED") {
    throw new Error("Payment must be approved before assigning a tutor to this session");
  }

  // Use explicit tutorId from admin, fall back to learner's preferred tutor
  const tutorId = assignedTutorId || session.preferredTutorId;

  if (!tutorId) {
    throw new Error("A tutor must be assigned before approving the session");
  }

  return prisma.session.update({
    where: { id: sessionId, status: "PENDING" },
    data: {
      status: "TUTOR_REVIEW",
      ...(videoLink ? { videoLink } : {}),
      tutorId,
    },
    include: {
      user: {
        select: { id: true, email: true, fullName: true },
      },
      tutor: {
        select: { id: true, email: true, fullName: true },
      },
    },
  });
}

/**
 * Tutor approves a session in TUTOR_REVIEW → transitions to APPROVED.
 * Optionally updates the videoLink if the tutor provides one.
 */
export async function tutorApproveSession(
  sessionId: string,
  tutorId: string,
  videoLink?: string
) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId, ...notDeleted },
  });

  if (!session) {
    throw Object.assign(new Error("Session not found"), { code: "P2025" });
  }

  if (session.status !== "TUTOR_REVIEW") {
    throw new Error("Only sessions in tutor review can be approved by tutor");
  }

  if (session.tutorId !== tutorId) {
    throw new Error("You are not assigned to this session");
  }

  return prisma.session.update({
    where: { id: sessionId, status: "TUTOR_REVIEW" },
    data: {
      status: "APPROVED",
      ...(videoLink ? { videoLink } : {}),
    },
    include: {
      user: {
        select: { id: true, email: true, fullName: true },
      },
      tutor: {
        select: { id: true, email: true, fullName: true },
      },
    },
  });
}

/**
 * Tutor rejects a session in TUTOR_REVIEW → transitions to REJECTED.
 */
export async function tutorRejectSession(
  sessionId: string,
  tutorId: string,
  rejectionReason: string
) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId, ...notDeleted },
    select: {
      status: true,
      tutorId: true,
      liveSessionEnrollmentId: true,
      hoursBooked: true,
    },
  });

  if (!session) {
    throw Object.assign(new Error("Session not found"), { code: "P2025" });
  }

  if (session.status !== "TUTOR_REVIEW") {
    throw new Error("Only sessions in tutor review can be rejected by tutor");
  }

  if (session.tutorId !== tutorId) {
    throw new Error("You are not assigned to this session");
  }

  const updated = await prisma.session.update({
    where: { id: sessionId, status: "TUTOR_REVIEW" },
    data: { status: "REJECTED", rejectionReason },
    include: {
      user: {
        select: { id: true, email: true, fullName: true },
      },
      tutor: {
        select: { id: true, email: true, fullName: true },
      },
    },
  });

  // Refund hours back to the enrollment so the learner can re-book
  if (session.liveSessionEnrollmentId && session.hoursBooked) {
    const { refundBookedHours } = await import("@/services/enrollment.service");
    refundBookedHours(session.liveSessionEnrollmentId, session.hoursBooked).catch((err) =>
      console.error("[tutorRejectSession] Failed to refund enrollment hours:", err)
    );
  }

  return updated;
}

/**
 * Get sessions for a tutor: includes assigned sessions + pending-payment
 * sessions where this tutor was the learner's preferred choice.
 */
export async function getSessionsForTutorReview(
  tutorId: string,
  filters?: { status?: SessionStatus; sortOrder?: 'asc' | 'desc'; search?: string },
  opts?: { page?: number; pageSize?: number }
) {
  const page = Math.max(1, opts?.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts?.pageSize ?? 10));
  const skip = (page - 1) * pageSize;
  const statusFilter = filters?.status;

  const where: any = {
    ...notDeleted,
    OR: [
      { tutorId, ...(statusFilter ? { status: statusFilter } : {}) },
      ...(!statusFilter || statusFilter === "PENDING"
        ? [{ preferredTutorId: tutorId, status: "PENDING" as const }]
        : []),
    ],
  };

  if (filters?.search) {
    const searchConditions = [
      { user: { fullName: { contains: filters.search, mode: "insensitive" } } },
      { user: { email: { contains: filters.search, mode: "insensitive" } } },
      { programme: { title: { contains: filters.search, mode: "insensitive" } } },
    ];
    const existingOr = where.OR;
    delete where.OR;
    where.AND = [
      { OR: existingOr },
      { OR: searchConditions }
    ];
  }

  const include = {
    user: { select: { id: true, fullName: true, email: true } },
    tutor: { select: { id: true, fullName: true, email: true } },
    slot: true,
    payment: {
      select: {
        id: true,
        status: true,
        proofUrl: true,
        amount: true,
        currency: true,
        programme: { select: { id: true, title: true, slug: true } },
      },
    },
    programme: { select: { id: true, title: true, slug: true } },
  };

  const sortOrder = filters?.sortOrder ?? 'desc';

  const [sessions, total] = await Promise.all([
    prisma.session.findMany({ where, include, orderBy: { createdAt: sortOrder }, skip, take: pageSize }),
    prisma.session.count({ where }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { sessions, pagination: { total, page, pageSize, pageCount } };
}

/**
 * Tutor marks an APPROVED session as COMPLETED.
 */
export async function completeSession(sessionId: string, tutorId: string) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId, ...notDeleted },
  });

  if (!session) {
    throw Object.assign(new Error("Session not found"), { code: "P2025" });
  }

  if (session.status !== "APPROVED") {
    throw new Error("Only approved sessions can be marked as completed");
  }

  if (session.tutorId !== tutorId) {
    throw new Error("You are not assigned to this session");
  }

  return prisma.session.update({
    where: { id: sessionId },
    data: { status: "COMPLETED" },
    include: {
      user: { select: { id: true, email: true, fullName: true } },
      tutor: { select: { id: true, email: true, fullName: true } },
    },
  });
}

export async function rejectSession(
  sessionId: string,
  rejectionReason: string
) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId, ...notDeleted },
    select: {
      status: true,
      liveSessionEnrollmentId: true,
      hoursBooked: true,
    },
  });

  if (!session) {
    throw Object.assign(new Error("Session not found"), { code: "P2025" });
  }

  if (session.status !== "PENDING") {
    throw new Error("Only pending sessions can be rejected");
  }

  const updated = await prisma.session.update({
    where: { id: sessionId, status: "PENDING" },
    data: { status: "REJECTED", rejectionReason },
    include: {
      user: {
        select: { id: true, email: true, fullName: true },
      },
    },
  });

  // Refund hours back to the enrollment so the learner can re-book
  if (session.liveSessionEnrollmentId && session.hoursBooked) {
    const { refundBookedHours } = await import("@/services/enrollment.service");
    refundBookedHours(session.liveSessionEnrollmentId, session.hoursBooked).catch((err) =>
      console.error("[rejectSession] Failed to refund enrollment hours:", err)
    );
  }

  return updated;
}

export async function getSessionDetailById(sessionId: string) {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, ...notDeleted },
    include: {
      user: {
        select: { id: true, fullName: true, email: true },
      },
      tutor: {
        select: { id: true, fullName: true, email: true },
      },
    },
  });

  if (!session) return null;

  // Enrichment: learner's completed session count.
  // Assessment model may not exist yet (Epic 3 backlog) — wrapped in try/catch.
  const assessmentModel = (
    prisma as unknown as Record<
      string,
      {
        findFirst: (args: {
          where: Record<string, unknown>;
          orderBy: Record<string, string>;
          select: Record<string, boolean>;
        }) => Promise<{ level: string; score: number } | null>;
      }
    >
  )["assessment"];

  const [completedCount, latestAssessment] = await Promise.all([
    prisma.session.count({
      where: { userId: session.userId, status: "COMPLETED", ...notDeleted },
    }),
    assessmentModel
      ? assessmentModel
          .findFirst({
            where: { userId: session.userId, ...notDeleted },
            orderBy: { createdAt: "desc" },
            select: { level: true, score: true },
          })
          .catch((): null => null)
      : Promise.resolve(null),
  ]);

  return {
    ...session,
    learnerAssessment: latestAssessment as { level: string; score: number } | null,
    learnerCompletedSessions: completedCount,
  };
}

// ---------------------------------------------------------------------------
// Reminder scheduling
// ---------------------------------------------------------------------------

/** Type for the QStash message IDs stored on a session. */
interface ReminderMessageIds {
  reminder24hId?: string;
  reminder1hId?: string;
}

/**
 * Schedules 24-hour and 1-hour QStash reminders for an approved session.
 * Uses SYSTEM_TIMEZONE to correctly interpret the session's local date/time.
 * Persists the QStash message IDs on the session record for future cancellation.
 */
export async function scheduleSessionReminders(
  sessionId: string,
  preferredDate: Date,
  preferredTime: string
): Promise<void> {
  const tz = getSessionTimezone();
  const sessionDT = getSessionDateTimeUTC(preferredDate, preferredTime);
  const sessionMoment = moment.tz(sessionDT, tz);

  const nowSeconds = Math.floor(Date.now() / 1000);
  const sessionSeconds = Math.floor(sessionDT.getTime() / 1000);

  const reminder24hAt = sessionSeconds - 86400; // 24 hours before
  const reminder1hAt = sessionSeconds - 3600;   // 1 hour before
  // ─────────────────────────────────────────────────────────────────────────

  const ids: ReminderMessageIds = {};

  if (reminder24hAt > nowSeconds) {
    try {
      ids.reminder24hId = (await scheduleDelayedEvent(
        "session.reminder",
        { sessionId, reminderType: "24h" },
        reminder24hAt
      )) ?? undefined;
    } catch (err) {
      console.error("[QStash] ✗ Failed to schedule 24h reminder:", err);
    }
  } else {
    console.log("[QStash] ⚠ 24h reminder skipped — session is less than 24h away");
  }

  if (reminder1hAt > nowSeconds) {
    try {
      ids.reminder1hId = (await scheduleDelayedEvent(
        "session.reminder",
        { sessionId, reminderType: "1h" },
        reminder1hAt
      )) ?? undefined;
    } catch (err) {
      console.error("[QStash] ✗ Failed to schedule 1h reminder:", err);
    }
  } else {
    console.log("[QStash] ⚠ 1h reminder skipped  — session is less than 1h away");
  }

  const scheduledCount = [ids.reminder24hId, ids.reminder1hId].filter(Boolean).length;

  // Persist message IDs for future cancellation (reschedule / cancel).
  // Isolated in its own try/catch so a DB failure never prevents QStash scheduling.
  if (ids.reminder24hId || ids.reminder1hId) {
    try {
      // Use (data as any) to remain compatible before `pnpm prisma generate`
      // is run after schema changes. Remove the cast once the client is regenerated.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (prisma.session.update as any)({
        where: { id: sessionId },
        data: { reminderMessageIds: ids as Record<string, string> },
      });
    } catch (err) {
      console.error("[QStash] ✗ Failed to persist reminder IDs (non-fatal):", err);
    }
  }
}

/**
 * Cancels any pending QStash reminder messages for a session using the
 * stored message IDs. Safe to call even if IDs are missing (no-op).
 */
export async function cancelSessionReminders(sessionId: string): Promise<void> {
  const session = await (prisma.session.findUnique as any)({
    where: { id: sessionId },
    select: { reminderMessageIds: true },
  }) as { reminderMessageIds: ReminderMessageIds | null } | null;

  if (!session?.reminderMessageIds) {
    return;
  }

  const ids = session.reminderMessageIds;
  const messageIds = [ids.reminder24hId, ids.reminder1hId].filter(
    (id): id is string => typeof id === "string" && id.length > 0
  );

  await Promise.allSettled(messageIds.map((id) => cancelScheduledEvent(id)));
  console.log(`[QStash] ✓ Cancellation requests sent for session ${sessionId}`);
}

// ---------------------------------------------------------------------------
// Cancel
// ---------------------------------------------------------------------------

/**
 * Cancels a PENDING or APPROVED session.
 * For APPROVED sessions, existing reminder schedulers are cancelled first.
 * Returns the updated session with user relation.
 */
export async function cancelSession(
  sessionId: string,
  cancellationReason?: string
) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId, ...notDeleted },
    select: {
      status: true,
      liveSessionEnrollmentId: true,
      hoursBooked: true,
      user: { select: { id: true, email: true, fullName: true } },
    },
  });

  if (!session) {
    throw Object.assign(new Error("Session not found"), { code: "P2025" });
  }

  if (!["PENDING", "TUTOR_REVIEW", "APPROVED"].includes(session.status as string)) {
    throw new Error("Only pending, tutor review, or approved sessions can be cancelled");
  }

  if (session.status === "APPROVED") {
    await cancelSessionReminders(sessionId);
  }

  const updated = await (prisma.session.update as any)({
    where: { id: sessionId },
    data: {
      status: "CANCELLED",
      cancellationReason: cancellationReason ?? null,
      reminderMessageIds: null,
    },
    include: {
      user: { select: { id: true, email: true, fullName: true } },
    },
  }) as Awaited<ReturnType<typeof prisma.session.update>> & {
    user: { id: string; email: string; fullName: string };
  };

  // Refund hours back to the enrollment so the learner can re-book
  if (session.liveSessionEnrollmentId && session.hoursBooked) {
    const { refundBookedHours } = await import("@/services/enrollment.service");
    refundBookedHours(session.liveSessionEnrollmentId, session.hoursBooked).catch((err) =>
      console.error("[cancelSession] Failed to refund enrollment hours:", err)
    );
  }

  return updated;
}
