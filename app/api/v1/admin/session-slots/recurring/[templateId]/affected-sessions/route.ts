import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getAffectedSessionsForTemplate } from "@/services/recurring-slot.service";

/**
 * GET /api/v1/admin/session-slots/recurring/[templateId]/affected-sessions
 *
 * Returns PENDING / TUTOR_REVIEW / APPROVED future sessions that are booked
 * into any slot generated from the given recurring template.
 * Used by the admin UI to block template deletion until sessions are cancelled.
 */
export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { templateId } = await (
          context as { params: Promise<{ templateId: string }> }
        ).params;

        const sessions = await getAffectedSessionsForTemplate(templateId);
        return successResponse({ sessions });
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
