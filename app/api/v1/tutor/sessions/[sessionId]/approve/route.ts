import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  tutorApproveSession,
  scheduleSessionReminders,
} from "@/services/session.service";
import { publishEvent } from "@/services/queue.service";
import { createNotification } from "@/services/notification.service";
import { tutorApproveSessionSchema } from "@/lib/validations/session";
import { z } from "zod";

const uuidSchema = z.string().uuid();

/**
 * Tutor approves a session in TUTOR_REVIEW → APPROVED.
 * Schedules reminders and notifies the learner.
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
        const parsed = tutorApproveSessionSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Please provide a valid video conferencing link.",
            400
          );
        }

        const session = await tutorApproveSession(
          sessionId,
          user.id,
          parsed.data.videoLink
        );

        await publishEvent("session.approved", {
          sessionId,
          userId: session.user.id,
          tutorId: user.id,
          videoLink: parsed.data.videoLink,
        });

        // Schedule reminders now that the session is fully approved
        scheduleSessionReminders(
          sessionId,
          session.preferredDate,
          session.preferredTime
        ).catch((err) =>
          console.error("Failed to schedule session reminders:", err)
        );

        // Notify the learner
        createNotification(
          session.user.id,
          "SESSION_APPROVED",
          "Session Approved",
          "Your session request has been approved! Check your session details for the meeting link.",
          { sessionId, videoLink: parsed.data.videoLink }
        ).catch((err) =>
          console.error("Failed to create session approved notification:", err)
        );

        return successResponse({ session }, 200);
      },
      { permission: PERMISSIONS.SESSION_TUTOR_MANAGE }
    )
  )
);
