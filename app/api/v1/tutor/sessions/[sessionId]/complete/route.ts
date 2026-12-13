import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { completeSession } from "@/services/session.service";
import { createNotification } from "@/services/notification.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

/**
 * Tutor marks an APPROVED session as COMPLETED.
 */
export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context, user) => {
        const { sessionId } = await (
          context as { params: Promise<{ sessionId: string }> }
        ).params;

        if (!uuidSchema.safeParse(sessionId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid session ID format",
            "We couldn't find this session.",
            400
          );
        }

        const session = await completeSession(sessionId, user.id);

        createNotification(
          session.user.id,
          "SESSION_COMPLETED",
          "Session Completed",
          "Your session has been marked as completed by your tutor.",
          { sessionId }
        ).catch((err) =>
          console.error("Failed to create session completed notification:", err)
        );

        return successResponse({ session }, 200);
      },
      { permission: PERMISSIONS.SESSION_TUTOR_MANAGE }
    )
  )
);
