"use client";

import { useQuery } from "@tanstack/react-query";
import { LIVE_UPDATE_INTERVAL } from "@/lib/utils/live-update-interval";

export const enrollmentKeys = {
  all: ["enrollments"] as const,
  mine: () => ["enrollments", "mine"] as const,
  detail: (id: string) => ["enrollments", id] as const,
};

export interface EnrollmentData {
  id: string;
  learnerId: string;
  programmeId: string;
  sessionType: string;
  bookedTutorId: string | null;
  totalHours: number;
  hoursBooked: number;
  hoursRemaining: number;
  createdAt: string;
  updatedAt: string;
  programme: {
    id: string;
    title: string;
    slug: string;
    price: number;
    sessionTimePeriod: number | null;
    liveSessionDurationHours?: number | null;
    liveHourlyRate?: number | null;
    imageUrl?: string;
  };
  bookedTutor: {
    id: string;
    fullName: string;
    email: string;
    profilePhotoUrl: string | null;
  } | null;
  sessions?: Array<{
    id: string;
    preferredDate: string;
    preferredTime: string;
    status: string;
    hoursBooked: number | null;
  }>;
  learner?: {
    id: string;
    fullName: string;
    email: string;
  };
}

// ─── Get my enrollments ─────────────────────────────────────────────────────

export function useMyEnrollments() {
  return useQuery({
    queryKey: enrollmentKeys.mine(),
    queryFn: async () => {
      const res = await fetch("/api/v1/enrollments/me");
      if (!res.ok) throw new Error("Failed to fetch enrollments");
      const json = await res.json();
      return json.data.enrollments as EnrollmentData[];
    },
    refetchInterval: LIVE_UPDATE_INTERVAL,
  });
}

// ─── Get enrollment for a specific programme (for the learner) ──────────────

export function useMyLiveSessionEnrollment(programmeId: string | null) {
  const { data: enrollments, ...rest } = useMyEnrollments();
  const enrollment = enrollments?.find(
    (e) => e.programmeId === programmeId && e.sessionType === "ONE_ON_ONE"
  ) ?? null;
  return { data: enrollment, ...rest };
}

export function useMyGroupSessionEnrollment(programmeId: string | null) {
  const { data: enrollments, ...rest } = useMyEnrollments();
  const enrollment = enrollments?.find(
    (e) => e.programmeId === programmeId && e.sessionType === "GROUP"
  ) ?? null;
  return { data: enrollment, ...rest };
}

// ─── Get enrollment detail ──────────────────────────────────────────────────

export function useEnrollment(enrollmentId: string | null) {
  return useQuery({
    queryKey: enrollmentKeys.detail(enrollmentId ?? ""),
    queryFn: async () => {
      const res = await fetch(`/api/v1/enrollments/${enrollmentId}`);
      if (!res.ok) throw new Error("Failed to fetch enrollment");
      const json = await res.json();
      return json.data.enrollment as EnrollmentData;
    },
    enabled: !!enrollmentId,
  });
}
