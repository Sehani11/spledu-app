import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import type { SessionType } from "@/lib/generated/prisma/client";

/**
 * Generate all dates from tomorrow up to (and including) repeatUntil
 * that fall on the given dayOfWeek (0=Sun … 6=Sat).
 */
function generateDates(dayOfWeek: number, repeatUntil: Date): Date[] {
  const dates: Date[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const cursor = new Date(today);
  cursor.setDate(cursor.getDate() + 1); // start from tomorrow

  const until = new Date(repeatUntil);
  until.setHours(23, 59, 59, 999);

  while (cursor <= until) {
    if (cursor.getDay() === dayOfWeek) {
      dates.push(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
}

export async function createRecurringTemplate(data: {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  repeatUntil: Date;
}) {
  const dates = generateDates(data.dayOfWeek, data.repeatUntil);

  return prisma.$transaction(async (tx) => {
    const template = await tx.recurringSlotTemplate.create({
      data: {
        dayOfWeek: data.dayOfWeek,
        startTime: data.startTime,
        endTime: data.endTime,
        sessionType: data.sessionType,
        repeatUntil: data.repeatUntil,
        isActive: true,
      },
    });

    if (dates.length > 0) {
      await tx.sessionSlot.createMany({
        data: dates.map((date) => ({
          date,
          startTime: data.startTime,
          endTime: data.endTime,
          sessionType: data.sessionType,
          isActive: true,
          recurringTemplateId: template.id,
        })),
      });
    }

    return { template, slotsCreated: dates.length };
  });
}

export async function getAllRecurringTemplates() {
  const templates = await prisma.recurringSlotTemplate.findMany({
    where: { ...notDeleted },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });

  // Count active (non-deleted, future) slots per template
  const counts = await prisma.sessionSlot.groupBy({
    by: ["recurringTemplateId"],
    where: {
      recurringTemplateId: { not: null },
      ...notDeleted,
      date: { gte: new Date() },
    },
    _count: { id: true },
  });

  const countMap = new Map(
    counts.map((c) => [c.recurringTemplateId, c._count.id])
  );

  return templates.map((t) => ({
    ...t,
    upcomingSlotsCount: countMap.get(t.id) ?? 0,
  }));
}

/**
 * Soft-delete the template and all its future unbooked slots.
 * Slots with PENDING or APPROVED sessions are left untouched.
 */
export async function deleteRecurringTemplate(templateId: string) {
  const now = new Date();

  // Find future slots from this template that have no active sessions
  const bookedSlotIds = await prisma.session
    .findMany({
      where: {
        slot: { recurringTemplateId: templateId },
        status: { in: ["PAYMENT_PENDING", "PENDING", "APPROVED"] },
        ...notDeleted,
      },
      select: { slotId: true },
    })
    .then((rows) => rows.map((r) => r.slotId as string));

  await prisma.$transaction([
    // Soft-delete future unbooked slots
    prisma.sessionSlot.updateMany({
      where: {
        recurringTemplateId: templateId,
        date: { gte: now },
        deletedAt: null,
        id: bookedSlotIds.length > 0 ? { notIn: bookedSlotIds } : undefined,
      },
      data: { deletedAt: now },
    }),
    // Soft-delete the template itself
    prisma.recurringSlotTemplate.update({
      where: { id: templateId },
      data: { deletedAt: now },
    }),
  ]);

  return { bookedSlotsPreserved: bookedSlotIds.length };
}

/**
 * Returns all PENDING / TUTOR_REVIEW / APPROVED future sessions that are
 * booked into any slot generated from the given recurring template.
 * Used to gate deletion — admin must cancel these sessions first.
 */
export async function getAffectedSessionsForTemplate(templateId: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return prisma.session.findMany({
    where: {
      slot: { recurringTemplateId: templateId },
      status: { in: ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"] },
      preferredDate: { gte: today },
      deletedAt: null,
    },
    select: {
      id: true,
      status: true,
      preferredDate: true,
      preferredTime: true,
      hoursBooked: true,
      user: { select: { id: true, fullName: true, email: true } },
      slot: { select: { date: true, startTime: true, endTime: true } },
    },
    orderBy: { preferredDate: "asc" },
  });
}

