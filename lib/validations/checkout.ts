import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Booking intent sent with the gateway checkout request. The checkout route uses it to
 * create the session(s) up front as PAYMENT_PENDING (reserving the slot before any charge);
 * the Stripe webhook then transitions them on payment success. It is NOT persisted — the
 * session row itself carries the booking from checkout onward.
 *
 * Discriminated by `kind`:
 *  - SESSION_REQUEST → single slot booking (/sessions/request flow)
 *  - TUTOR_BOOKING   → one or more tutor-availability sessions (/sessions/book flow)
 */
export const pendingBookingSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("SESSION_REQUEST"),
    payload: z.object({
      preferredDate: z.string().min(1),
      preferredTime: z.string().regex(timeRegex, "Invalid time format"),
      sessionType: z.enum(["ONE_ON_ONE", "GROUP"]),
      sessionCategory: z.enum(["PROGRAM", "GENERAL"]),
      slotId: z.string().uuid().nullable().optional(),
      programmeId: z.string().uuid().nullable().optional(),
      preferredTutorId: z.string().uuid().nullable().optional(),
      hoursBooked: z.number().positive().nullable().optional(),
      participantEmails: z.array(z.string().email()).optional().default([]),
    }),
  }),
  z.object({
    kind: z.literal("TUTOR_BOOKING"),
    payload: z.object({
      programmeId: z.string().uuid(),
      tutorId: z.string().uuid(),
      sessions: z
        .array(
          z.object({
            date: z.string().min(1),
            startTime: z.string().regex(timeRegex, "Invalid time format"),
            endTime: z.string().regex(timeRegex, "Invalid time format"),
            hours: z.number().positive(),
          })
        )
        .min(1, "At least one session is required"),
      bookingType: z.enum(["ALL_AT_ONCE", "SINGLE_SESSION"]),
      notes: z.string().max(1000).nullable().optional(),
    }),
  }),
]);

export type PendingBooking = z.infer<typeof pendingBookingSchema>;
export type PendingSessionRequest = Extract<PendingBooking, { kind: "SESSION_REQUEST" }>["payload"];
export type PendingTutorBooking = Extract<PendingBooking, { kind: "TUTOR_BOOKING" }>["payload"];
