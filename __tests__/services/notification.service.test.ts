import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    notification: {
      create: vi.fn(),
      createMany: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    user: { findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  createNotification,
  createAdminNotifications,
  getUnreadCount,
  markAllAsRead,
  markAsRead,
} from "@/services/notification.service";

const db = prisma as unknown as {
  notification: {
    create: ReturnType<typeof vi.fn>; createMany: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  user: { findMany: ReturnType<typeof vi.fn> };
};

beforeEach(() => vi.clearAllMocks());

describe("createNotification", () => {
  it("creates a notification with metadata", async () => {
    db.notification.create.mockImplementationOnce(async (args: any) => args.data);
    await createNotification("u1", "PAYMENT_APPROVED", "Title", "Body", { paymentId: "p1" });
    expect(db.notification.create.mock.calls[0][0].data).toMatchObject({
      userId: "u1", type: "PAYMENT_APPROVED", title: "Title", message: "Body",
      metadata: { paymentId: "p1" },
    });
  });
});

describe("createAdminNotifications", () => {
  it("fans out one notification per admin", async () => {
    db.user.findMany.mockResolvedValueOnce([{ id: "admin-1" }, { id: "admin-2" }]);
    db.notification.createMany.mockResolvedValueOnce({ count: 2 });
    await createAdminNotifications("NEW_PAYMENT_PROOF", "T", "M", { paymentId: "p1" });
    const rows = db.notification.createMany.mock.calls[0][0].data;
    expect(rows).toHaveLength(2);
    expect(rows.map((r: any) => r.userId)).toEqual(["admin-1", "admin-2"]);
  });

  it("no-ops (returns []) when there are no admins", async () => {
    db.user.findMany.mockResolvedValueOnce([]);
    const result = await createAdminNotifications("NEW_PAYMENT_PROOF", "T", "M");
    expect(result).toEqual([]);
    expect(db.notification.createMany).not.toHaveBeenCalled();
  });
});

describe("getUnreadCount / markAllAsRead", () => {
  it("counts only unread, non-deleted notifications for the user", async () => {
    db.notification.count.mockResolvedValueOnce(3);
    expect(await getUnreadCount("u1")).toBe(3);
    expect(db.notification.count.mock.calls[0][0].where).toMatchObject({
      userId: "u1", isRead: false, deletedAt: null,
    });
  });

  it("markAllAsRead flips unread → read for the user", async () => {
    db.notification.updateMany.mockResolvedValueOnce({ count: 3 });
    await markAllAsRead("u1");
    expect(db.notification.updateMany.mock.calls[0][0]).toMatchObject({
      where: { userId: "u1", isRead: false, deletedAt: null },
      data: { isRead: true },
    });
  });
});

describe("markAsRead", () => {
  it("marks an unread notification read", async () => {
    db.notification.findFirst.mockResolvedValueOnce({ id: "n1", isRead: false });
    db.notification.update.mockResolvedValueOnce({ id: "n1", isRead: true });
    await markAsRead("n1", "u1");
    expect(db.notification.update).toHaveBeenCalled();
  });

  it("is idempotent for an already-read notification (no update)", async () => {
    const already = { id: "n1", isRead: true };
    db.notification.findFirst.mockResolvedValueOnce(already);
    const result = await markAsRead("n1", "u1");
    expect(result).toBe(already);
    expect(db.notification.update).not.toHaveBeenCalled();
  });

  it("throws P2025 when the notification is not the user's / not found", async () => {
    db.notification.findFirst.mockResolvedValueOnce(null);
    await expect(markAsRead("n1", "u1")).rejects.toMatchObject({ code: "P2025" });
  });
});
