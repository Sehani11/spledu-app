import { z } from "zod";

export const sessionRequestSchema = z.object({
  preferredDate: z
    .string()
    .min(1, "Please select a preferred date")
    .refine(
      (val) => {
        const date = new Date(val);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return date.getTime() > today.getTime();
      },
      { message: "Please select a future date" }
    ),
  preferredTime: z
    .string()
    .min(1, "Please select a preferred time")
    .regex(
      /^([01]\d|2[0-3]):[0-5]\d$/,
      "Please enter a valid time (e.g., 14:30)"
    ),
  sessionType: z.enum(["ONE_ON_ONE", "GROUP"], {
    errorMap: () => ({ message: "Please choose a session type" }),
  }),
  notes: z
    .string()
    .max(1000, "Notes must not exceed 1000 characters")
    .trim()
    .optional()
    .nullable(),
  slotId: z.string().uuid().optional().nullable(),
  paymentId: z.string().uuid().optional().nullable(),
  programmeId: z.string().uuid().optional().nullable(),
  preferredTutorId: z.string().uuid().optional().nullable(),
  sessionCategory: z.enum(["PROGRAM", "GENERAL"]).default("GENERAL"),
  hoursBooked: z.number().positive("Hours must be positive").optional().nullable(),
  participantEmails: z
    .array(z.string().email("Invalid email address"))
    .optional()
    .nullable(),
});

export type SessionRequestFormData = z.infer<typeof sessionRequestSchema>;

export const createSlotSchema = z.object({
  date: z
    .string()
    .min(1, "Please provide a date")
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Please provide a valid date",
    }),
  startTime: z
    .string()
    .min(1, "Please provide a start time")
    .regex(
      /^([01]\d|2[0-3]):[0-5]\d$/,
      "Please enter a valid time (e.g., 09:00)"
    ),
  endTime: z
    .string()
    .min(1, "Please provide an end time")
    .regex(
      /^([01]\d|2[0-3]):[0-5]\d$/,
      "Please enter a valid time (e.g., 10:00)"
    ),
  sessionType: z.enum(["ONE_ON_ONE", "GROUP"], {
    errorMap: () => ({ message: "Please choose a session type" }),
  }),
});

export type CreateSlotFormData = z.infer<typeof createSlotSchema>;

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const createRecurringSlotSchema = z.object({
  dayOfWeek: z
    .number({ required_error: "Please select a day of the week" })
    .int()
    .min(0)
    .max(6),
  startTime: z
    .string()
    .min(1, "Please provide a start time")
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please enter a valid time (e.g., 09:00)"),
  endTime: z
    .string()
    .min(1, "Please provide an end time")
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please enter a valid time (e.g., 10:00)"),
  sessionType: z.enum(["ONE_ON_ONE", "GROUP"], {
    errorMap: () => ({ message: "Please choose a session type" }),
  }),
  repeatUntil: z
    .string()
    .min(1, "Please provide a repeat until date")
    .refine((val) => !isNaN(Date.parse(val)), { message: "Please provide a valid date" })
    .refine(
      (val) => new Date(val) > new Date(),
      { message: "Repeat until date must be in the future" }
    ),
});

export type CreateRecurringSlotFormData = z.infer<typeof createRecurringSlotSchema>;
export { DAY_NAMES };

export const approveSessionSchema = z.object({
  // videoLink is optional at admin-assign stage; tutor provides it on final approval
  videoLink: z.string().url("Please enter a valid URL").optional().nullable(),
  tutorId: z.string().uuid("Invalid tutor ID").optional().nullable(),
});

export const rejectSessionSchema = z.object({
  rejectionReason: z
    .string()
    .min(10, "Please provide a detailed reason (at least 10 characters)")
    .max(500, "Reason must not exceed 500 characters")
    .trim(),
});

export const rescheduleSessionSchema = z.object({
  preferredDate: z
    .string()
    .min(1, "Please provide a new date")
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Please provide a valid date",
    }),
  preferredTime: z
    .string()
    .min(1, "Please provide a new time")
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please enter a valid time (e.g., 14:30)"),
});

export const cancelSessionSchema = z.object({
  cancellationReason: z
    .string()
    .max(500, "Reason must not exceed 500 characters")
    .trim()
    .optional(),
});

export const tutorApproveSessionSchema = z.object({
  videoLink: z
    .string()
    .min(1, "Please provide a video conferencing link")
    .url("Please enter a valid URL"),
});

export const tutorRejectSessionSchema = z.object({
  rejectionReason: z
    .string()
    .min(10, "Please provide a detailed reason (at least 10 characters)")
    .max(500, "Reason must not exceed 500 characters")
    .trim(),
});

export const tutorAssignmentSchema = z.object({
  tutorId: z.string().uuid("Invalid tutor ID"),
  programmeId: z.string().uuid("Invalid programme ID"),
});

export type RescheduleSessionFormData = z.infer<typeof rescheduleSessionSchema>;
export type CancelSessionFormData = z.infer<typeof cancelSessionSchema>;

// ─── Tutor Availability Schemas ─────────────────────────────────────────────

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeField = (label: string) =>
  z.string().min(1, `Please provide a ${label}`).regex(timeRegex, `Enter a valid time (e.g., 09:00)`);

export const createTutorAvailabilitySchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("SPECIFIC_DATE"),
    specificDate: z
      .string()
      .min(1, "Please select a date")
      .regex(dateRegex, "Enter a valid date (YYYY-MM-DD)"),
    startTime: timeField("start time"),
    endTime: timeField("end time"),
  }),
  z.object({
    type: z.literal("RECURRING"),
    daysOfWeek: z
      .array(z.number().int().min(0).max(6))
      .min(1, "Select at least one day"),
    startTime: timeField("start time"),
    endTime: timeField("end time"),
    repeatUntil: z.string().regex(dateRegex, "Enter a valid date").optional(),
    excludedDates: z.array(z.string().regex(dateRegex)).optional(),
  }),
]);

export const updateTutorAvailabilitySchema = z.object({
  isActive: z.boolean().optional(),
  // SPECIFIC_DATE fields
  specificDate: z.string().regex(dateRegex).optional(),
  // RECURRING fields
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).optional(),
  repeatUntil: z.string().regex(dateRegex).nullable().optional(),
  excludedDates: z.array(z.string().regex(dateRegex)).optional(),
  // Shared
  startTime: z.string().regex(timeRegex).optional(),
  endTime: z.string().regex(timeRegex).optional(),
});

export type CreateTutorAvailabilityFormData = z.infer<typeof createTutorAvailabilitySchema>;
export type UpdateTutorAvailabilityFormData = z.infer<typeof updateTutorAvailabilitySchema>;

// ─── Booking Schema ─────────────────────────────────────────────────────────

export const createBookingSchema = z.object({
  programmeId: z.string().uuid("Invalid programme ID"),
  tutorId: z.string().uuid("Invalid tutor ID"),
  sessions: z.array(
    z.object({
      date: z.string().min(1, "Date is required"),
      startTime: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Invalid time format"),
      endTime: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Invalid time format"),
      hours: z.number().positive("Hours must be positive"),
    })
  ).min(1, "At least one session is required"),
  bookingType: z.enum(["ALL_AT_ONCE", "SINGLE_SESSION"]),
  paymentId: z.string().uuid("Invalid payment ID").optional().nullable(),
  notes: z
    .string()
    .max(1000, "Notes must not exceed 1000 characters")
    .trim()
    .optional()
    .nullable(),
});

export type CreateBookingFormData = z.infer<typeof createBookingSchema>;
