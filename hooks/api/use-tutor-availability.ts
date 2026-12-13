"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const tutorAvailabilityKeys = {
  all: ["tutor-availability"] as const,
  mine: () => ["tutor-availability", "mine"] as const,
  forTutor: (tutorId: string) => ["tutor-availability", tutorId] as const,
  bookedSlots: (tutorId: string, startDate?: string, endDate?: string) =>
    ["tutor-availability", "booked", tutorId, startDate, endDate] as const,
  activeHolds: (tutorId: string) => ["tutor-availability", "holds", tutorId] as const,
};

export interface TutorAvailabilityData {
  id: string;
  tutorId: string;
  /** "SPECIFIC_DATE" | "RECURRING" */
  type: string;
  specificDate: string | null;
  daysOfWeek: number[];
  repeatUntil: string | null;
  excludedDates: string[];
  startTime: string;
  endTime: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookedSlotData {
  id: string;
  preferredDate: string;
  preferredTime: string;
  hoursBooked: number | null;
  status: string;
  slot: { date: string; startTime: string; endTime: string } | null;
}

// ─── Get my availability (tutor) ────────────────────────────────────────────

export function useMyAvailability() {
  return useQuery({
    queryKey: tutorAvailabilityKeys.mine(),
    queryFn: async () => {
      const res = await fetch("/api/v1/tutor/availability");
      if (!res.ok) throw new Error("Failed to fetch availability");
      const json = await res.json();
      return json.data.availabilities as TutorAvailabilityData[];
    },
  });
}

// ─── Get a tutor's availability (public, for booking) ───────────────────────

export function useTutorAvailability(tutorId: string | null) {
  return useQuery({
    queryKey: tutorAvailabilityKeys.forTutor(tutorId ?? ""),
    queryFn: async () => {
      const res = await fetch(`/api/v1/tutors/${tutorId}/availability`);
      if (!res.ok) throw new Error("Failed to fetch tutor availability");
      const json = await res.json();
      return json.data.availabilities as TutorAvailabilityData[];
    },
    enabled: !!tutorId,
  });
}

// ─── Get tutor's booked slots ───────────────────────────────────────────────

export function useTutorBookedSlots(
  tutorId: string | null,
  startDate?: string,
  endDate?: string
) {
  return useQuery({
    queryKey: tutorAvailabilityKeys.bookedSlots(tutorId ?? "", startDate, endDate),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      const qs = params.toString();
      const res = await fetch(
        `/api/v1/tutors/${tutorId}/availability/booked-slots${qs ? `?${qs}` : ""}`
      );
      if (!res.ok) throw new Error("Failed to fetch booked slots");
      const json = await res.json();
      return json.data.bookedSlots as BookedSlotData[];
    },
    enabled: !!tutorId,
  });
}

// ─── Get active holds for a tutor (for calendar blocking) ───────────────────

export interface ActiveHoldData {
  date: string;
  startTime: string;
  endTime: string;
}

export function useTutorActiveHolds(tutorId: string | null) {
  return useQuery({
    queryKey: tutorAvailabilityKeys.activeHolds(tutorId ?? ""),
    queryFn: async () => {
      const res = await fetch(`/api/v1/tutors/${tutorId}/availability/hold`);
      if (!res.ok) throw new Error("Failed to fetch active holds");
      const json = await res.json();
      return json.data.holds as ActiveHoldData[];
    },
    enabled: !!tutorId,
    // Refresh every 30 seconds so newly-held slots disappear promptly
    refetchInterval: 30 * 1000,
  });
}

// ─── Create availability slot ───────────────────────────────────────────────

type CreateAvailabilityPayload =
  | {
      type: "SPECIFIC_DATE";
      specificDate: string;
      startTime: string;
      endTime: string;
    }
  | {
      type: "RECURRING";
      daysOfWeek: number[];
      startTime: string;
      endTime: string;
      repeatUntil?: string;
      excludedDates?: string[];
    };

export function useCreateAvailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateAvailabilityPayload) => {
      const res = await fetch("/api/v1/tutor/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to create availability slot");
      }
      const json = await res.json();
      return json.data.availability as TutorAvailabilityData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tutorAvailabilityKeys.all });
      toast.success("Availability added");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// ─── Update availability slot ───────────────────────────────────────────────

export function useUpdateAvailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      isActive?: boolean;
      specificDate?: string;
      daysOfWeek?: number[];
      repeatUntil?: string | null;
      excludedDates?: string[];
      startTime?: string;
      endTime?: string;
    }) => {
      const res = await fetch(`/api/v1/tutor/availability/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to update availability slot");
      }
      const json = await res.json();
      return json.data.availability as TutorAvailabilityData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tutorAvailabilityKeys.all });
      toast.success("Availability updated");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// ─── Affected sessions for an availability slot ─────────────────────────────

export interface AffectedSessionData {
  id: string;
  preferredDate: string;
  preferredTime: string;
  hoursBooked: number | null;
  status: string;
  user: { id: string; fullName: string; email: string };
}

export function useAvailabilityAffectedSessions(id: string | null) {
  return useQuery({
    queryKey: ["tutor-availability", "affected-sessions", id],
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/tutor/availability/${id}/affected-sessions`
      );
      if (!res.ok) throw new Error("Failed to fetch affected sessions");
      const json = await res.json();
      return json.data.sessions as AffectedSessionData[];
    },
    enabled: !!id,
  });
}

// ─── Delete availability slot ───────────────────────────────────────────────

export function useDeleteAvailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/tutor/availability/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to delete availability slot");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tutorAvailabilityKeys.all });
      toast.success("Availability removed");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}
