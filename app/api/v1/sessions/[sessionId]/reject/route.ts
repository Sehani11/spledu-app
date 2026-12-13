import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { rejectSession } from "@/services/session.service";
import { publishEvent } from "@/services/queue.service";
import { createNotification } from "@/services/notification.service";
import { rejectSessionSchema } from "@/lib/validations/session";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context, _user) => {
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
        const parsed = rejectSessionSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Please provide a detailed rejection reason.",
            400
          );
        }

        const session = await rejectSession(
          sessionId,
          parsed.data.rejectionReason
        );

        await publishEvent("session.rejected", {
          sessionId,
          userId: session.user.id,
          rejectionReason: parsed.data.rejectionReason,
        });

        createNotification(
          session.user.id,
          "SESSION_REJECTED",
          "Session Update",
          `Your session request was not approved. Reason: ${parsed.data.rejectionReason}`,
          { sessionId, rejectionReason: parsed.data.rejectionReason }
        ).catch((err) =>
          console.error("Failed to create session rejected notification:", err)
        );

        return successResponse({ session }, 200);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
