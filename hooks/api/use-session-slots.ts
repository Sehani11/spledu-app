"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const slotKeys = {
  all: ["session-slots"] as const,
  available: (filters?: Record<string, string>) =>
    ["session-slots", "available", { ...filters }] as const,
  admin: () => ["session-slots", "admin"] as const,
  adminPaged: (page: number, pageSize: number, search?: string, sortOrder?: string) =>
    ["session-slots", "admin", "paged", page, pageSize, search, sortOrder] as const,
  recurring: () => ["session-slots", "recurring"] as const,
};

export interface SlotsPagination {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface SlotData {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  sessionType: "ONE_ON_ONE" | "GROUP";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSlotSession {
  id: string;
  status: string;
  userId: string;
  preferredDate: string;
  preferredTime: string;
  hoursBooked: number | null;
  user: { id: string; fullName: string; email: string };
}

export interface AdminSlotData extends SlotData {
  sessions: AdminSlotSession[];
  recurringTemplateId?: string | null;
}


export interface RecurringTemplateData {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  sessionType: "ONE_ON_ONE" | "GROUP";
  repeatUntil: string;
  isActive: boolean;
  upcomingSlotsCount: number;
  createdAt: string;
}

export function useAvailableSlots(filters?: {
  sessionType?: "ONE_ON_ONE" | "GROUP";
  fromDate?: string;
}) {
  const queryParams = new URLSearchParams();
  if (filters?.sessionType) queryParams.set("sessionType", filters.sessionType);
  if (filters?.fromDate) queryParams.set("fromDate", filters.fromDate);
  const qs = queryParams.toString();

  return useQuery({
    queryKey: slotKeys.available(filters as Record<string, string>),
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/session-slots${qs ? `?${qs}` : ""}`
      );
      if (!res.ok) throw new Error("Failed to fetch available slots");
      const json = await res.json();
      return json.data as SlotData[];
    },
  });
}

/** Full slot list — used by the create-slot form for conflict detection. */
export function useAllSlots() {
  return useQuery({
    queryKey: slotKeys.admin(),
    queryFn: async () => {
      const res = await fetch("/api/v1/admin/session-slots");
      if (!res.ok) throw new Error("Failed to fetch slots");
      const json = await res.json();
      return json.data.items as AdminSlotData[];
    },
  });
}

/** Server-side paginated slot list for the admin table (like /admin/payments). */
export function useAdminSlotsPaginated(page = 1, pageSize = 10, search = "", sortOrder = "desc") {
  return useQuery({
    queryKey: slotKeys.adminPaged(page, pageSize, search, sortOrder),
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        search,
        sortOrder,
      });
      const res = await fetch(`/api/v1/admin/session-slots?${params}`);
      if (!res.ok) throw new Error("Failed to fetch slots");
      const json = await res.json();
      return json.data as { items: AdminSlotData[]; pagination: SlotsPagination };
    },
  });
}

export function useCreateSlot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      date: string;
      startTime: string;
      endTime: string;
      sessionType: "ONE_ON_ONE" | "GROUP";
    }) => {
      const res = await fetch("/api/v1/admin/session-slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to create slot");
      }
      const json = await res.json();
      return json.data as SlotData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: slotKeys.all });
      toast.success("Slot created successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useUpdateSlot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      slotId,
      data,
    }: {
      slotId: string;
      data: Partial<{
        date: string;
        startTime: string;
        endTime: string;
        sessionType: "ONE_ON_ONE" | "GROUP";
        isActive: boolean;
      }>;
    }) => {
      const res = await fetch(`/api/v1/admin/session-slots/${slotId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to update slot");
      }
      const json = await res.json();
      return json.data as SlotData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: slotKeys.all });
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useDeleteSlot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slotId: string) => {
      const res = await fetch(`/api/v1/admin/session-slots/${slotId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to delete slot");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: slotKeys.all });
      toast.success("Slot deleted");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useRecurringTemplates() {
  return useQuery({
    queryKey: slotKeys.recurring(),
    queryFn: async () => {
      const res = await fetch("/api/v1/admin/session-slots/recurring");
      if (!res.ok) throw new Error("Failed to fetch recurring templates");
      const json = await res.json();
      return json.data as RecurringTemplateData[];
    },
  });
}

export function useCreateRecurringSlots() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      sessionType: "ONE_ON_ONE" | "GROUP";
      repeatUntil: string;
    }) => {
      const res = await fetch("/api/v1/admin/session-slots/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to create recurring slots");
      }
      const json = await res.json();
      return json.data as { template: RecurringTemplateData; slotsCreated: number };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: slotKeys.all });
      queryClient.invalidateQueries({ queryKey: slotKeys.recurring() });
      toast.success(`Recurring slot created — ${data.slotsCreated} slot${data.slotsCreated !== 1 ? "s" : ""} generated`);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useDeleteRecurringTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (templateId: string) => {
      const res = await fetch(`/api/v1/admin/session-slots/recurring/${templateId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to delete recurring template");
      }
      const json = await res.json();
      return json.data as { bookedSlotsPreserved: number };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: slotKeys.all });
      queryClient.invalidateQueries({ queryKey: slotKeys.recurring() });
      const msg = data.bookedSlotsPreserved > 0
        ? `Template deleted. ${data.bookedSlotsPreserved} booked slot(s) were preserved.`
        : "Recurring template deleted";
      toast.success(msg);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useTemplateAffectedSessions(templateId?: string) {
  return useQuery({
    queryKey: [...slotKeys.recurring(), templateId, "affected-sessions"],
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/admin/session-slots/recurring/${templateId}/affected-sessions`
      );
      if (!res.ok) throw new Error("Failed to fetch affected sessions");
      const json = await res.json();
      return json.data.sessions as AdminSlotSession[];
    },
    enabled: !!templateId,
  });
}

export function useTemporaryBookSlot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slotId: string) => {
      const res = await fetch(`/api/v1/session-slots/${slotId}/temp-book`, {
        method: "POST",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to hold this slot. Please try again.");
      }
      const json = await res.json();
      return json.data as { tempBookingId: string; expiresAt: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: slotKeys.all });
    },
  });
}

export function useReleaseTemporaryBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slotId: string) => {
      await fetch(`/api/v1/session-slots/${slotId}/temp-book`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: slotKeys.all });
    },
  });
}

export function useHoldTutorAvailability() {
  return useMutation({
    mutationFn: async ({
      tutorId,
      date,
      startTime,
      endTime,
    }: {
      tutorId: string;
      date: string;
      startTime: string;
      endTime: string;
    }) => {
      const res = await fetch(`/api/v1/tutors/${tutorId}/availability/hold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, startTime, endTime }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to hold this time slot. Please try again.");
      }
      const json = await res.json();
      return json.data as { holdId: string; expiresAt: string };
    },
  });
}

export function useReleaseTutorAvailabilityHold() {
  return useMutation({
    mutationFn: async ({
      tutorId,
      date,
      startTime,
    }: {
      tutorId: string;
      date: string;
      startTime: string;
    }) => {
      await fetch(`/api/v1/tutors/${tutorId}/availability/hold`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, startTime }),
      });
    },
  });
}
