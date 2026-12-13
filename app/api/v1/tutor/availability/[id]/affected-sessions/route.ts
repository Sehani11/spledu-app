import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getAffectedSessionsForAvailability } from "@/services/tutor-availability.service";

/**
 * GET /api/v1/tutor/availability/[id]/affected-sessions
 *
 * Returns PENDING / TUTOR_REVIEW / APPROVED future sessions that fall within
 * the time-and-date window of the given availability slot.
 * Used by the UI to warn the tutor before they delete an availability slot.
 */
export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context, user) => {
        const { id } = await (
          context as { params: Promise<{ id: string }> }
        ).params;

        const sessions = await getAffectedSessionsForAvailability(id, user.id);
        return successResponse({ sessions });
      },
      { permission: PERMISSIONS.TUTOR_AVAILABILITY_MANAGE }
    )
  )
);
