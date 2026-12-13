import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { createBookingSchema } from "@/lib/validations/session";
import { createProgrammeBooking, BookingError } from "@/services/booking.service";

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, user) => {
        const body = await request.json();
        const data = createBookingSchema.parse(body);

        try {
          const result = await createProgrammeBooking(user.id, {
            programmeId: data.programmeId,
            tutorId: data.tutorId,
            sessions: data.sessions,
            paymentId: data.paymentId ?? null,
            notes: data.notes ?? null,
          });
          return successResponse(result, 201);
        } catch (err) {
          if (err instanceof BookingError) {
            return errorResponse(
              err.httpStatus === 404 ? ErrorCode.NOT_FOUND : ErrorCode.VALIDATION_ERROR,
              err.message,
              err.userMessage,
              err.httpStatus
            );
          }
          throw err;
        }
      },
      { permission: PERMISSIONS.BOOKING_CREATE }
    )
  )
);
