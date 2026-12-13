import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { checkTutorAvailabilityForSession } from "@/services/tutor-availability.service";

/**
 * GET /api/v1/admin/tutors/[tutorId]/availability-check
 * Query params: date (YYYY-MM-DD), startTime (HH:mm), hours (number)
 * Returns { available: boolean; reason?: string }
 */
export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context) => {
        const { tutorId } = await (
          context as { params: Promise<{ tutorId: string }> }
        ).params;

        const { searchParams } = new URL(request.url);
        const date = searchParams.get("date");
        const startTime = searchParams.get("startTime");
        const hoursRaw = searchParams.get("hours");

        if (!date || !startTime || !hoursRaw) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Missing required query params: date, startTime, hours",
            "Missing required parameters.",
            400
          );
        }

        const hours = parseFloat(hoursRaw);
        if (isNaN(hours) || hours <= 0) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "hours must be a positive number",
            "Invalid hours value.",
            400
          );
        }

        const result = await checkTutorAvailabilityForSession(tutorId, date, startTime, hours);
        return successResponse(result);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
