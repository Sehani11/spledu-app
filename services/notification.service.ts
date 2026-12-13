import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import { DB_ROLES } from "@/lib/constants/permissions";
import type { NotificationType, Prisma } from "@/lib/generated/prisma/client";

export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  metadata?: Record<string, unknown>
) {
  return prisma.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      metadata: (metadata ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}

export async function createAdminNotifications(
  type: NotificationType,
  title: string,
  message: string,
  metadata?: Record<string, unknown>
) {
  const admins = await prisma.user.findMany({
    where: { role: DB_ROLES.ADMIN, ...notDeleted },
    select: { id: true },
  });

  if (admins.length === 0) return [];

  return prisma.notification.createMany({
    data: admins.map((admin) => ({
      userId: admin.id,
      type,
      title,
      message,
      metadata: (metadata ?? undefined) as Prisma.InputJsonValue | undefined,
    })),
  });
}

export async function getNotifications(
  userId: string,
  page: number = 1,
  limit: number = 20
) {
  const skip = (page - 1) * limit;

  const [notifications, total] = await Promise.all([
    prisma.notification.findMany({
      where: { userId, ...notDeleted },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.notification.count({
      where: { userId, ...notDeleted },
    }),
  ]);

  return {
    notifications,
    total,
    page,
    limit,
  };
}

export async function getUnreadCount(userId: string) {
  return prisma.notification.count({
    where: { userId, isRead: false, ...notDeleted },
  });
}

export async function markAllAsRead(userId: string) {
  return prisma.notification.updateMany({
    where: { userId, isRead: false, ...notDeleted },
    data: { isRead: true },
  });
}

export async function markAsRead(notificationId: string, userId: string) {
  const notification = await prisma.notification.findFirst({
    where: { id: notificationId, userId, ...notDeleted },
  });

  if (!notification) {
    throw Object.assign(new Error("Record not found"), { code: "P2025" });
  }

  // Idempotent — already read notifications return as-is
  if (notification.isRead) {
    return notification;
  }

  return prisma.notification.update({
    where: { id: notificationId, userId, ...notDeleted },
    data: { isRead: true },
  });
}
