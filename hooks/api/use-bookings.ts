"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { sessionKeys } from "@/hooks/api/use-sessions";
import { enrollmentKeys } from "@/hooks/api/use-enrollments";

export interface BookingSessionInput {
  date: string;
  startTime: string;
  endTime: string;
  hours: number;
}

export interface CreateBookingInput {
  programmeId: string;
  tutorId: string;
  sessions: BookingSessionInput[];
  bookingType: "ALL_AT_ONCE" | "SINGLE_SESSION";
  paymentId?: string | null;
  notes?: string | null;
}

export function useCreateBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateBookingInput) => {
      const res = await fetch("/api/v1/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        let message = "Failed to create booking";
        try {
          const json = await res.json();
          message = json.error?.userMessage || message;
        } catch {
          // Non-JSON response
        }
        throw new Error(message);
      }
      const json = await res.json();
      return json.data as {
        sessions: Array<{ id: string }>;
        enrollment: {
          id: string;
          hoursBooked: number;
          hoursRemaining: number;
        };
        totalHoursBooked: number;
      };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
      const sessionCount = data.sessions.length;
      toast.success(
        `${sessionCount} session${sessionCount > 1 ? "s" : ""} booked successfully!`,
        {
          description: `${data.totalHoursBooked} hour${data.totalHoursBooked > 1 ? "s" : ""} booked. ${data.enrollment.hoursRemaining} hours remaining.`,
        }
      );
    },
    onError: (error: Error) => {
      toast.error("Booking failed", { description: error.message });
    },
  });
}
