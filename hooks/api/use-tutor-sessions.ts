"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { SessionData } from "@/hooks/api/use-sessions";
import { LIVE_UPDATE_INTERVAL } from "@/lib/utils/live-update-interval";

export const tutorSessionKeys = {
  all: ["tutor-sessions"] as const,
  list: (filters?: Record<string, string>) =>
    ["tutor-sessions", { ...filters }] as const,
};

// ─── Tutor: list sessions assigned to me ─────────────────────────────────────

export interface TutorSessionsPagination {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function useTutorSessions(
  filters?: { status?: string; sortOrder?: 'asc' | 'desc'; search?: string },
  page = 1,
  pageSize = 10
) {
  return useQuery({
    queryKey: [...tutorSessionKeys.list(filters as Record<string, string>), page, pageSize],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (filters?.status) params.set("status", filters.status);
      if (filters?.sortOrder) params.set("sortOrder", filters.sortOrder);
      if (filters?.search) params.set("search", filters.search);

      const res = await fetch(`/api/v1/tutor/sessions?${params.toString()}`);
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to load sessions");
      }
      const json = await res.json();
      return json.data as { items: SessionData[]; pagination: TutorSessionsPagination };
    },
    refetchInterval: LIVE_UPDATE_INTERVAL,
  });
}

// ─── Tutor approves a session ────────────────────────────────────────────────

export function useTutorApproveSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sessionId,
      videoLink,
    }: {
      sessionId: string;
      videoLink: string;
    }) => {
      const res = await fetch(
        `/api/v1/tutor/sessions/${sessionId}/approve`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoLink }),
        }
      );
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
      queryClient.invalidateQueries({ queryKey: tutorSessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Session approved successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// ─── Tutor completes a session ───────────────────────────────────────────────

export function useTutorCompleteSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const res = await fetch(
        `/api/v1/tutor/sessions/${sessionId}/complete`,
        { method: "PATCH" }
      );
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to mark session as completed"
        );
      }
      const json = await res.json();
      return json.data as { session: SessionData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tutorSessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Session marked as completed");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// ─── Tutor cancels a session ──────────────────────────────────────────────────

export function useTutorCancelSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sessionId,
      cancellationReason,
    }: {
      sessionId: string;
      cancellationReason?: string;
    }) => {
      const res = await fetch(
        `/api/v1/tutor/sessions/${sessionId}/cancel`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cancellationReason }),
        }
      );
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to cancel session");
      }
      const json = await res.json();
      return json.data as { session: SessionData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tutorSessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Session cancelled — learner will be notified");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// ─── Tutor rejects a session ─────────────────────────────────────────────────

export function useTutorRejectSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sessionId,
      rejectionReason,
    }: {
      sessionId: string;
      rejectionReason: string;
    }) => {
      const res = await fetch(
        `/api/v1/tutor/sessions/${sessionId}/reject`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rejectionReason }),
        }
      );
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
      queryClient.invalidateQueries({ queryKey: tutorSessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Session rejected");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}
