"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { slotKeys } from "@/hooks/api/use-session-slots";
import { LIVE_UPDATE_INTERVAL } from "@/lib/utils/live-update-interval";

export const sessionKeys = {
  all: ["sessions"] as const,
  list: (filters?: Record<string, string>) =>
    ["sessions", { ...filters }] as const,
  detail: (id: string) => ["sessions", id] as const,
  admin: (filters?: Record<string, string>) =>
    ["sessions", "admin", { ...filters }] as const,
  programme: (programmeId: string, filters?: Record<string, string>) =>
    ["sessions", "programme", programmeId, { ...filters }] as const,
};

export interface SessionData {
  id: string;
  userId: string;
  tutorId: string | null;
  slotId: string | null;
  paymentId: string | null;
  programmeId: string | null;
  sessionType: "ONE_ON_ONE" | "GROUP";
  sessionCategory: "PROGRAM" | "GENERAL";
  preferredDate: string;
  preferredTime: string;
  preferredTutorId: string | null;
  status: "PAYMENT_PENDING" | "PENDING" | "TUTOR_REVIEW" | "APPROVED" | "REJECTED" | "COMPLETED" | "CANCELLED";
  videoLink: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  notes: string | null;
  hoursBooked: number | null;
  createdAt: string;
  updatedAt: string;
  user?: { id: string; fullName: string; email: string };
  tutor?: { id: string; fullName: string; email: string } | null;
  preferredTutor?: { id: string; fullName: string; email: string } | null;
  slot?: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    sessionType: string;
  } | null;
  participantEmails?: string[];
  payment?: {
    id: string;
    status: string;
    proofUrl: string | null;
    amount?: number;
    currency?: string;
    programme?: { id: string; title: string; slug: string } | null;
  } | null;
  programme?: { id: string; title: string; slug: string } | null;
}

export interface SessionDetailData extends SessionData {
  learnerAssessment: { level: string; score: number } | null;
  learnerCompletedSessions: number;
}

export interface LearnerSessionsPagination {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function useSessions(
  filters?: { status?: string; tab?: "upcoming" | "past"; sortOrder?: "asc" | "desc" },
  page = 1,
  pageSize = 10
) {
  const queryParams = new URLSearchParams({ page: String(page), limit: String(pageSize) });
  if (filters?.status) queryParams.set("status", filters.status);
  if (filters?.tab) queryParams.set("tab", filters.tab);
  if (filters?.sortOrder) queryParams.set("sortOrder", filters.sortOrder);

  return useQuery({
    queryKey: [...sessionKeys.list(filters as Record<string, string>), page, pageSize],
    queryFn: async () => {
      const res = await fetch(`/api/v1/sessions?${queryParams}`);
      if (!res.ok) throw new Error("Failed to fetch sessions");
      const json = await res.json();
      return json.data as { sessions: SessionData[]; pagination: LearnerSessionsPagination };
    },
    refetchInterval: LIVE_UPDATE_INTERVAL,
  });
}

export function useSessionRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      preferredDate: string;
      preferredTime: string;
      sessionType: "ONE_ON_ONE" | "GROUP";
      sessionCategory?: "PROGRAM" | "GENERAL";
      notes?: string | null;
      slotId?: string | null;
      paymentId?: string | null;
      programmeId?: string | null;
      preferredTutorId?: string | null;
      hoursBooked?: number | null;
      participantEmails?: string[] | null;
    }) => {
      const res = await fetch("/api/v1/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        let message = "Failed to submit session request";
        try {
          const json = await res.json();
          message = json.error?.userMessage || message;
        } catch {
          // Non-JSON response (e.g., 502 proxy error)
        }
        throw new Error(message);
      }
      const json = await res.json();
      return json.data as SessionData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: slotKeys.all });
      toast.success("Session request submitted!", {
        description: "Your session request has been received. We'll review it and get back to you soon.",
      });
    },
    onError: (error: Error) => {
      toast.error("Something went wrong", { description: error.message });
    },
  });
}

export interface SessionsPagination {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function useAllSessions(filters?: { status?: string; adminOnly?: boolean; sortOrder?: 'asc' | 'desc'; search?: string }, page = 1, pageSize = 10) {
  const queryParams = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (filters?.status) queryParams.set("status", filters.status);
  if (filters?.adminOnly) queryParams.set("adminOnly", "true");
  if (filters?.sortOrder) queryParams.set("sortOrder", filters.sortOrder);
  if (filters?.search) queryParams.set("search", filters.search);

  return useQuery({
    queryKey: [...sessionKeys.admin(filters as Record<string, string>), page, pageSize],
    queryFn: async () => {
      const res = await fetch(`/api/v1/admin/sessions?${queryParams}`);
      if (!res.ok) throw new Error("Failed to fetch sessions");
      const json = await res.json();
      return json.data as { items: SessionData[]; pagination: SessionsPagination };
    },
    refetchInterval: LIVE_UPDATE_INTERVAL,
  });
}

export function useApproveSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sessionId,
      videoLink,
      tutorId,
    }: {
      sessionId: string;
      videoLink?: string | null;
      tutorId?: string | null;
    }) => {
      const res = await fetch(`/api/v1/sessions/${sessionId}/approve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoLink, tutorId }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to approve session"
        );
      }
      const json = await res.json();
      return json.data as { session: SessionData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.admin() });
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ["tutor-sessions"] });
    },
  });
}

export function useRejectSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sessionId,
      rejectionReason,
    }: {
      sessionId: string;
      rejectionReason: string;
    }) => {
      const res = await fetch(`/api/v1/sessions/${sessionId}/reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rejectionReason }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to reject session"
        );
      }
      const json = await res.json();
      return json.data as { session: SessionData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.admin() });
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ["tutor-sessions"] });
    },
  });
}

export function useSessionDetail(sessionId: string | null) {
  return useQuery({
    queryKey: sessionKeys.detail(sessionId || ""),
    queryFn: async () => {
      const res = await fetch(`/api/v1/sessions/${sessionId}`);
      if (!res.ok) throw new Error("Failed to fetch session details");
      const json = await res.json();
      return json.data as SessionDetailData;
    },
    enabled: !!sessionId,
  });
}

export function useGenerateGoogleMeet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const res = await fetch(`/api/v1/sessions/${sessionId}/generate-meet`, {
        method: "POST",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to generate Google Meet link"
        );
      }
      const json = await res.json();
      return json.data as { meetLink: string; eventId: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.admin() });
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
    },
  });
}

export function useCancelSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sessionId,
      cancellationReason,
    }: {
      sessionId: string;
      cancellationReason?: string;
    }) => {
      const res = await fetch(`/api/v1/sessions/${sessionId}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cancellationReason }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to cancel session"
        );
      }
      const json = await res.json();
      return json.data as { session: SessionData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.admin() });
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
    },
  });
}

export function useAdminCreateSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      userId: string;
      preferredDate: string;
      preferredTime: string;
      sessionType: "ONE_ON_ONE" | "GROUP";
      sessionCategory?: "PROGRAM" | "GENERAL";
      programmeId?: string | null;
      slotId?: string | null;
      tutorId?: string | null;
      hoursBooked?: number | null;
      notes?: string | null;
    }) => {
      const res = await fetch("/api/v1/admin/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        let message = "Failed to create session";
        try {
          const json = await res.json();
          message = json.error?.userMessage || message;
        } catch {
          // non-JSON
        }
        throw new Error(message);
      }
      const json = await res.json();
      return json.data as SessionData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.admin() });
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      toast.success("Session created", { description: "The session has been created successfully." });
    },
    onError: (error: Error) => {
      toast.error("Failed to create session", { description: error.message });
    },
  });
}

export function useProgrammeSessions(
  programmeId: string | null,
  filters?: { status?: string }
) {
  const queryParams = new URLSearchParams();
  if (filters?.status) queryParams.set("status", filters.status);
  const qs = queryParams.toString();

  return useQuery({
    queryKey: sessionKeys.programme(programmeId || "", filters as Record<string, string>),
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/programmes/${programmeId}/sessions${qs ? `?${qs}` : ""}`
      );
      if (!res.ok) throw new Error("Failed to fetch programme sessions");
      const json = await res.json();
      return json.data as {
        sessions: SessionData[];
        programme: { id: string; title: string; slug: string };
        pagination: { total: number; page: number; limit: number };
      };
    },
    enabled: !!programmeId,
  });
}
