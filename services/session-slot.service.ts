import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import type { SessionType } from "@/lib/generated/prisma/client";
import { scheduleDelayedEvent, cancelScheduledEvent } from "@/services/queue.service";
import { TEMP_HOLD_DURATION_MS } from "@/lib/constants/scheduling";

export async function createSlot(data: {
  date: Date;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
}) {
  return prisma.sessionSlot.create({
    data: {
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      sessionType: data.sessionType,
      isActive: true,
    },
  });
}

export async function getAvailableSlots(filters?: {
  sessionType?: SessionType;
  fromDate?: Date;
}) {
  const fromDate = filters?.fromDate ?? new Date();
  const now = new Date();

  // Inline cleanup of expired temporary bookings (belt-and-suspenders alongside QStash)
  await prisma.slotTemporaryBooking.deleteMany({
    where: { expiresAt: { lte: now } },
  });

  const unavailableSlotIds = await prisma.session
    .findMany({
      where: {
        slotId: { not: null },
        status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
        ...notDeleted,
      },
      select: { slotId: true },
    })
    .then((rows) => rows.map((r) => r.slotId as string));

  const tempBookedSlotIds = await prisma.slotTemporaryBooking
    .findMany({
      where: { expiresAt: { gt: now } },
      select: { slotId: true },
    })
    .then((rows) => rows.map((r) => r.slotId));

  const excludedIds = [...new Set([...unavailableSlotIds, ...tempBookedSlotIds])];

  return prisma.sessionSlot.findMany({
    where: {
      ...notDeleted,
      isActive: true,
      date: { gte: fromDate },
      id: excludedIds.length > 0 ? { notIn: excludedIds } : undefined,
      ...(filters?.sessionType ? { sessionType: filters.sessionType } : {}),
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
}

export async function getAllSlots(filters?: {
  sessionType?: SessionType;
  fromDate?: Date;
  includeBooked?: boolean;
}) {
  return prisma.sessionSlot.findMany({
    where: {
      ...notDeleted,
      ...(filters?.sessionType ? { sessionType: filters.sessionType } : {}),
      ...(filters?.fromDate ? { date: { gte: filters.fromDate } } : {}),
    },
    include: {
      sessions: {
        where: {
          status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
          ...notDeleted,
        },
        select: {
          id: true,
          status: true,
          userId: true,
          preferredDate: true,
          preferredTime: true,
          hoursBooked: true,
          user: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
}

/**
 * Server-side paginated slot list for the admin table.
 * Mirrors getAllSlots' shape/ordering but returns one page + total count.
 */
export async function getPaginatedSlots(opts: {
  page: number;
  pageSize: number;
  search?: string;
  sortOrder?: "asc" | "desc";
}) {
  const page = Math.max(1, opts.page);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize));
  const skip = (page - 1) * pageSize;
  const sortOrder = opts.sortOrder || "desc";

  const where: any = { ...notDeleted };

  if (opts.search) {
    const search = opts.search;
    const searchLower = search.toLowerCase();

    const orConditions: any[] = [
      {
        sessions: {
          some: {
            OR: [
              { user: { fullName: { contains: search, mode: "insensitive" } } },
              { user: { email: { contains: search, mode: "insensitive" } } },
              { tutor: { fullName: { contains: search, mode: "insensitive" } } },
              { tutor: { email: { contains: search, mode: "insensitive" } } },
            ],
          },
        },
      },
    ];

    if (searchLower.includes("group")) {
      orConditions.push({ sessionType: "GROUP" });
    } else if (searchLower.includes("one") || searchLower.includes("1")) {
      orConditions.push({ sessionType: "ONE_ON_ONE" });
    }

    if (searchLower === "recurring") {
      orConditions.push({ recurringTemplateId: { not: null } });
    } else if (searchLower === "one-time" || searchLower === "one time") {
      orConditions.push({ recurringTemplateId: null });
    }

    where.OR = orConditions;
  }

  const [items, total] = await Promise.all([
    prisma.sessionSlot.findMany({
      where,
      include: {
        sessions: {
          where: {
            status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
            ...notDeleted,
          },
          select: {
            id: true,
            status: true,
            userId: true,
            preferredDate: true,
            preferredTime: true,
            hoursBooked: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
      orderBy: [
        { date: sortOrder },
        { startTime: sortOrder === "asc" ? "asc" : "desc" },
      ],
      skip,
      take: pageSize,
    }),
    prisma.sessionSlot.count({ where }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { items, pagination: { total, page, pageSize, pageCount } };
}

export async function getSlotById(slotId: string) {
  return prisma.sessionSlot.findUnique({
    where: { id: slotId, ...notDeleted },
    include: {
      sessions: {
        where: {
          status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
          ...notDeleted,
        },
        select: {
          id: true,
          status: true,
          userId: true,
          preferredDate: true,
          preferredTime: true,
          hoursBooked: true,
          user: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
  });
}

export async function updateSlot(
  slotId: string,
  data: Partial<{
    date: Date;
    startTime: string;
    endTime: string;
    sessionType: SessionType;
    isActive: boolean;
  }>
) {
  return prisma.sessionSlot.update({
    where: { id: slotId, ...notDeleted },
    data,
  });
}

export async function deleteSlot(slotId: string) {
  return prisma.sessionSlot.update({
    where: { id: slotId },
    data: { deletedAt: new Date() },
  });
}

export async function isSlotAvailable(slotId: string): Promise<boolean> {
  const bookedSession = await prisma.session.findFirst({
    where: {
      slotId,
      status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
      ...notDeleted,
    },
  });
  return bookedSession === null;
}

export async function createTemporaryBooking(slotId: string, userId: string) {
  const expiresAt = new Date(Date.now() + TEMP_HOLD_DURATION_MS);

  const booking = await prisma.$transaction(async (tx) => {
    // Clean up any expired bookings for this slot first
    await tx.slotTemporaryBooking.deleteMany({
      where: { slotId, expiresAt: { lte: new Date() } },
    });

    // Check for an active temporary booking by another user
    const existing = await tx.slotTemporaryBooking.findFirst({
      where: { slotId, expiresAt: { gt: new Date() } },
    });
    if (existing) {
      throw Object.assign(
        new Error("This slot is temporarily held by another user. Please select another."),
        { code: "SLOT_TEMP_BOOKED" }
      );
    }

    // Check for a confirmed session on this slot
    const bookedSession = await tx.session.findFirst({
      where: { slotId, status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] } },
    });
    if (bookedSession) {
      throw Object.assign(
        new Error("This slot is no longer available. Please select another."),
        { code: "SLOT_TAKEN" }
      );
    }

    return tx.slotTemporaryBooking.create({
      data: { slotId, userId, expiresAt },
    });
  });

  // Schedule QStash to auto-delete this booking at its expiry (TEMP_HOLD_DURATION_MS)
  const notBefore = Math.floor(expiresAt.getTime() / 1000);
  scheduleDelayedEvent(
    "slot.temporary-booking.expired",
    { temporaryBookingId: booking.id, slotId },
    notBefore
  )
    .then((messageId) =>
      prisma.slotTemporaryBooking.update({
        where: { id: booking.id },
        data: { qstashMessageId: messageId },
      })
    )
    .catch((err) =>
      console.error("[temp-booking] Failed to schedule QStash expiry for", booking.id, err)
    );

  return booking;
}

export async function releaseTemporaryBooking(slotId: string, userId: string) {
  const bookings = await prisma.slotTemporaryBooking.findMany({
    where: { slotId, userId },
    select: { id: true, qstashMessageId: true },
  });

  // Cancel QStash messages so they don't fire after the slot is released
  for (const b of bookings) {
    if (b.qstashMessageId) {
      cancelScheduledEvent(b.qstashMessageId).catch(() => {});
    }
  }

  await prisma.slotTemporaryBooking.deleteMany({
    where: { slotId, userId },
  });
}
