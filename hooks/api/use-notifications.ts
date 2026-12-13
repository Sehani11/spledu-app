"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LIVE_UPDATE_INTERVAL } from "@/lib/utils/live-update-interval";

export const notificationKeys = {
  all: ["notifications"] as const,
  lists: () => ["notifications", "list"] as const,
  list: (filters?: Record<string, string>) =>
    ["notifications", "list", { ...filters }] as const,
  detail: (id: string) => ["notifications", id] as const,
  unreadCount: () => ["notifications", "unread-count"] as const,
};

export interface NotificationData {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export function useNotifications(filters?: { page?: number; limit?: number }) {
  const stringFilters: Record<string, string> = {};
  if (filters?.page) stringFilters.page = String(filters.page);
  if (filters?.limit) stringFilters.limit = String(filters.limit);

  const queryParams = new URLSearchParams(stringFilters);
  const qs = queryParams.toString();

  return useQuery({
    queryKey: notificationKeys.list(stringFilters),
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/notifications${qs ? `?${qs}` : ""}`,
        { cache: "no-store", headers: { "Cache-Control": "no-cache" } }
      );
      if (!res.ok) throw new Error("Failed to fetch notifications");
      const json = await res.json();
      return json.data as {
        notifications: NotificationData[];
        pagination: { total: number; page: number; limit: number };
      };
    },
    refetchInterval: LIVE_UPDATE_INTERVAL,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: async () => {
      const res = await fetch("/api/v1/notifications/unread-count", {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
      });
      if (!res.ok) throw new Error("Failed to fetch unread count");
      const json = await res.json();
      return json.data as { count: number };
    },
    refetchInterval: LIVE_UPDATE_INTERVAL,
  });
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const res = await fetch(`/api/v1/notifications/${notificationId}`, {
        method: "PATCH",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to mark notification as read"
        );
      }
      const json = await res.json();
      return json.data as { notification: NotificationData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
    },
  });
}

export function useMarkAllAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/notifications", {
        method: "PATCH",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to mark all notifications as read"
        );
      }
      const json = await res.json();
      return json.data as { updatedCount: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
    },
  });
}
