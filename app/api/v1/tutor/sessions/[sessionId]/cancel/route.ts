import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { cancelSession } from "@/services/session.service";
import { publishEvent } from "@/services/queue.service";
import { createNotification } from "@/services/notification.service";
import { cancelSessionSchema } from "@/lib/validations/session";
import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import { z } from "zod";

const uuidSchema = z.string().uuid();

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
            "Invalid session ID",
            "We couldn't find this session.",
            400
          );
        }

        const existing = await prisma.session.findUnique({
          where: { id: sessionId, ...notDeleted },
          select: { tutorId: true },
        });

        if (!existing) {
          return errorResponse(ErrorCode.NOT_FOUND, "Session not found", "We couldn't find this session.", 404);
        }

        if (existing.tutorId !== user.id) {
          return errorResponse(ErrorCode.FORBIDDEN, "Access denied", "You are not assigned to this session.", 403);
        }

        const body = await request.json().catch(() => ({}));
        const parsed = cancelSessionSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Invalid request data.",
            400
          );
        }

        const session = await cancelSession(sessionId, parsed.data.cancellationReason);

        publishEvent("session.cancelled", {
          sessionId,
          userId: session.user.id,
          cancellationReason: parsed.data.cancellationReason ?? "",
        }).catch((err) => console.error("[tutor-cancel] Failed to publish event:", err));

        createNotification(
          session.user.id,
          "SESSION_CANCELLED",
          "Session Cancelled",
          parsed.data.cancellationReason
            ? `Your session has been cancelled. Reason: ${parsed.data.cancellationReason}`
            : "Your session has been cancelled. Please contact us to reschedule.",
          { sessionId }
        ).catch((err) => console.error("[tutor-cancel] Failed to create notification:", err));

        return successResponse({ session });
      },
      { permission: PERMISSIONS.SESSION_TUTOR_MANAGE }
    )
  )
);
