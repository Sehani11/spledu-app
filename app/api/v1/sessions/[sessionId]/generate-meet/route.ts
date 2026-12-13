import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getSessionById } from "@/services/session.service";
import {
  createGoogleMeet,
  isGoogleMeetConfigured,
} from "@/services/google-meet.service";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { sessionId } = await (
          context as { params: Promise<{ sessionId: string }> }
        ).params;

        if (!uuidSchema.safeParse(sessionId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid session ID",
            "We couldn't find this session.",
            400
          );
        }

        if (!isGoogleMeetConfigured()) {
          return errorResponse(
            ErrorCode.INTERNAL_ERROR,
            "Google Meet not configured",
            "Google Meet integration is not set up. Please configure GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REFRESH_TOKEN.",
            503
          );
        }

        const session = await getSessionById(sessionId);
        if (!session) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "Session not found",
            "This session does not exist.",
            404
          );
        }

        // Compute start time from preferredDate + preferredTime
        const [hours, minutes] = session.preferredTime.split(":").map(Number);
        const startTime = new Date(session.preferredDate);
        startTime.setUTCHours(hours, minutes, 0, 0);

        const sessionTypeName =
          session.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group";
        const learnerName = session.user.fullName || session.user.email;
        const summary = `SPL Education — ${sessionTypeName} Session with ${learnerName}`;

        const { meetLink, eventId } = await createGoogleMeet({
          summary,
          startTime,
          durationMinutes: 60,
        });

        // Persist the generated link and calendar event ID on the session
        await prisma.session.update({
          where: { id: sessionId },
          data: { videoLink: meetLink, googleEventId: eventId },
        });

        return successResponse({ meetLink, eventId });
      },
      { permission: PERMISSIONS.SESSION_TUTOR_MANAGE }
    )
  )
);
