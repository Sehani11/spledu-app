import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { approveSession } from "@/services/session.service";
import { publishEvent } from "@/services/queue.service";
import { createNotification } from "@/services/notification.service";
import { approveSessionSchema } from "@/lib/validations/session";
import { z } from "zod";

const uuidSchema = z.string().uuid();

/**
 * Admin approves a PENDING session → TUTOR_REVIEW.
 * Notifies the assigned tutor to review. Reminders are scheduled later
 * when the tutor gives final approval.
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
        const parsed = approveSessionSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Invalid approval data.",
            400
          );
        }

        const session = await approveSession(
          sessionId,
          parsed.data.videoLink ?? null,
          parsed.data.tutorId
        );

        // Notify the assigned tutor that they have a session to review
        if (session.tutor) {
          await createNotification(
            session.tutor.id,
            "SESSION_TUTOR_REVIEW",
            "Session Awaiting Your Review",
            `A session request from ${session.user.fullName} needs your approval.`,
            { sessionId, ...(parsed.data.videoLink ? { videoLink: parsed.data.videoLink } : {}) }
          );
        }

        // Publish async event — never blocks response
        publishEvent("session.admin_approved", {
          sessionId,
          userId: session.user.id,
          tutorId: session.tutor?.id,
          ...(parsed.data.videoLink ? { videoLink: parsed.data.videoLink } : {}),
        }).catch((err) =>
          console.error("Failed to publish session.admin_approved event:", err)
        );

        return successResponse({ session }, 200);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
