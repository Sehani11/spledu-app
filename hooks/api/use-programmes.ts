"use client";

import { useQuery } from "@tanstack/react-query";

export interface ProgrammeOption {
  id: string;
  title: string;
  slug: string;
  level: string;
  category: string;
  price: number;
  sessionTimePeriod: number | null;
  liveHourlyRate: number | null;
  liveSessionDurationHours: number | null;
  maxGroupParticipants: number | null;
  deliveryPricing: Record<string, number>;
  deliveryTypes: string[];
  isActive: boolean;
  assignedTutorCount: number;
}

export const programmeKeys = {
  all: ["programmes"] as const,
  active: () => ["programmes", "active"] as const,
};

export function useProgrammes() {
  return useQuery({
    queryKey: programmeKeys.active(),
    queryFn: async () => {
      const res = await fetch("/api/v1/programmes?all=true");
      if (!res.ok) throw new Error("Failed to fetch programmes");
      const json = await res.json();
      return (json.data as Array<ProgrammeOption & { _count?: { tutorAssignments?: number } }>).map((programme) => ({
        ...programme,
        assignedTutorCount: programme._count?.tutorAssignments ?? 0,
      }));
    },
  });
}
