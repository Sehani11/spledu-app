"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const tutorAssignmentKeys = {
  all: ["tutor-assignments"] as const,
  list: (filters?: Record<string, string>) =>
    ["tutor-assignments", { ...filters }] as const,
  programmeTutors: (programmeId: string) =>
    ["programme-tutors", programmeId] as const,
};

export interface TutorAssignmentData {
  id: string;
  tutorId: string;
  programmeId: string;
  assignedBy: string;
  assignedAt: string;
  isActive: boolean;
  tutor: {
    id: string;
    fullName: string;
    email: string;
    profilePhotoUrl: string | null;
  };
  programme: {
    id: string;
    title: string;
    slug: string;
    category?: string;
  };
}

export interface ProgrammeTutor {
  id: string;
  fullName: string;
  email: string;
  profilePhotoUrl: string | null;
}

// ─── Admin: list all assignments ─────────────────────────────────────────────

export function useTutorAssignments(filters?: { programmeId?: string | null; search?: string; sortOrder?: 'asc' | 'desc' }) {
  return useQuery({
    queryKey: tutorAssignmentKeys.list(filters as Record<string, string>),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.programmeId) params.set("programmeId", filters.programmeId);
      if (filters?.search) params.set("search", filters.search);
      if (filters?.sortOrder) params.set("sortOrder", filters.sortOrder);
      const res = await fetch(
        `/api/v1/admin/tutor-assignments?${params.toString()}`
      );
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to load tutor assignments"
        );
      }
      const json = await res.json();
      return json.data.assignments as TutorAssignmentData[];
    },
  });
}

// ─── Assign tutor to programme ───────────────────────────────────────────────

export function useAssignTutor() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      tutorId,
      programmeId,
    }: {
      tutorId: string;
      programmeId: string;
    }) => {
      const res = await fetch("/api/v1/admin/tutor-assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tutorId, programmeId }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to assign tutor"
        );
      }
      const json = await res.json();
      return json.data.assignment as TutorAssignmentData;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: tutorAssignmentKeys.all });
      queryClient.invalidateQueries({ queryKey: tutorAssignmentKeys.programmeTutors(data.programmeId) });
      toast.success("Tutor assigned successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// ─── Toggle assignment status ────────────────────────────────────────────────

export function useToggleAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const res = await fetch(
        `/api/v1/admin/tutor-assignments/${assignmentId}`,
        { method: "PATCH" }
      );
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to update assignment"
        );
      }
      const json = await res.json();
      return json.data.assignment as TutorAssignmentData;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: tutorAssignmentKeys.all });
      queryClient.invalidateQueries({ queryKey: tutorAssignmentKeys.programmeTutors(data.programme.id) });
      toast.success(
        data.isActive ? "Assignment activated" : "Assignment deactivated"
      );
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// ─── Delete assignment ───────────────────────────────────────────────────────

export function useDeleteAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const res = await fetch(
        `/api/v1/admin/tutor-assignments/${assignmentId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to remove assignment"
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tutorAssignmentKeys.all });
      queryClient.invalidateQueries({ queryKey: ["programme-tutors"] });
      toast.success("Assignment removed");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// ─── Admin: get all tutors ───────────────────────────────────────────────────

export function useAllTutors() {
  return useQuery({
    queryKey: ["tutors", "all"] as const,
    queryFn: async () => {
      const res = await fetch("/api/v1/admin/tutors");
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to load tutors");
      }
      const json = await res.json();
      return json.data.tutors as ProgrammeTutor[];
    },
  });
}

// ─── Public: get active tutors for a programme (for tutor picker) ────────────

export function useProgrammeTutors(programmeId: string | null) {
  return useQuery({
    queryKey: tutorAssignmentKeys.programmeTutors(programmeId ?? ""),
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/programmes/${programmeId}/tutors`
      );
      if (!res.ok) {
        const json = await res.json();
        throw new Error(
          json.error?.userMessage || "Failed to load tutors"
        );
      }
      const json = await res.json();
      return json.data.tutors as ProgrammeTutor[];
    },
    enabled: !!programmeId,
  });
}
