import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS, roleHasPermission } from "@/lib/constants/permissions";
import { getSessionDetailById } from "@/services/session.service";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context, user) => {
        const { sessionId } = await context.params;

        const session = await getSessionDetailById(sessionId);
        if (!session) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "Session not found",
            "The requested session was not found.",
            404
          );
        }

        // Access check: must be the learner, the tutor, or have SESSION_MANAGE permission
        const isLearner = session.userId === user.id;
        const isTutor = session.tutorId === user.id;
        const isAdmin = roleHasPermission(user.role, PERMISSIONS.SESSION_MANAGE);

        if (!isLearner && !isTutor && !isAdmin) {
          return errorResponse(
            ErrorCode.FORBIDDEN,
            "You do not have access to this session",
            "You do not have permission to view this session.",
            403
          );
        }

        // Learner gets basic session data only (no enriched learner profile)
        if (isLearner && !isTutor && !isAdmin) {
          const { learnerAssessment, learnerCompletedSessions, ...basicSession } = session;
          return successResponse(basicSession, 200);
        }

        // Tutor or Admin gets enriched data
        return successResponse(session, 200);
      },
      { permission: PERMISSIONS.SESSION_VIEW_OWN }
    )
  )
);
