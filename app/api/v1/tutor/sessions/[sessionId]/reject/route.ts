import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { tutorRejectSession } from "@/services/session.service";
import { publishEvent } from "@/services/queue.service";
import { createNotification } from "@/services/notification.service";
import { tutorRejectSessionSchema } from "@/lib/validations/session";
import { z } from "zod";

const uuidSchema = z.string().uuid();

/**
 * Tutor rejects a session in TUTOR_REVIEW → REJECTED.
 * Notifies the learner with the rejection reason.
 */
export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context, user) => {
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

        const body = await request.json();
        const parsed = tutorRejectSessionSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Please provide a valid rejection reason.",
            400
          );
        }

        const session = await tutorRejectSession(
          sessionId,
          user.id,
          parsed.data.rejectionReason
        );

        await publishEvent("session.tutor_rejected", {
          sessionId,
          userId: session.user.id,
          tutorId: user.id,
          rejectionReason: parsed.data.rejectionReason,
        });

        // Notify the learner
        createNotification(
          session.user.id,
          "SESSION_TUTOR_REJECTED",
          "Session Declined by Tutor",
          `Your session request was declined by the tutor. Reason: ${parsed.data.rejectionReason}`,
          { sessionId, rejectionReason: parsed.data.rejectionReason }
        ).catch((err) =>
          console.error("Failed to create tutor rejection notification:", err)
        );

        return successResponse({ session }, 200);
      },
      { permission: PERMISSIONS.SESSION_TUTOR_MANAGE }
    )
  )
);
