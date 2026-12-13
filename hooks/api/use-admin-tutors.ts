"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

export interface AdminTutor {
  id: string;
  fullName: string;
  email: string;
  profilePhotoUrl: string | null;
  activeProgrammeIds: string[];
}

export const adminTutorKeys = {
  all: ["admin-tutors"] as const,
};

export function useAdminTutors() {
  return useQuery({
    queryKey: adminTutorKeys.all,
    queryFn: async () => {
      const res = await fetch("/api/v1/admin/tutors");
      if (!res.ok) throw new Error("Failed to fetch tutors");
      const json = await res.json();
      return json.data.tutors as AdminTutor[];
    },
  });
}

export interface TutorAvailabilityCheckResult {
  available: boolean;
  reason?: string;
}

/**
 * Checks whether a specific tutor is available for a session.
 * Only runs when all params are provided.
 */
export function useCheckTutorAvailability(params: {
  tutorId: string | null;
  date: string | null;       // "YYYY-MM-DD"
  startTime: string | null;  // "HH:mm"
  hours: number | null;
}) {
  const { tutorId, date, startTime, hours } = params;

  const queryKey = useMemo(
    () => ["tutor-availability-check", tutorId, date, startTime, hours],
    [tutorId, date, startTime, hours]
  );

  return useQuery({
    queryKey,
    queryFn: async () => {
      const qs = new URLSearchParams({
        date: date!,
        startTime: startTime!,
        hours: String(hours),
      });
      const res = await fetch(`/api/v1/admin/tutors/${tutorId}/availability-check?${qs}`);
      if (!res.ok) throw new Error("Failed to check availability");
      const json = await res.json();
      return json.data as TutorAvailabilityCheckResult;
    },
    enabled: !!(tutorId && date && startTime && hours && hours > 0),
  });
}
