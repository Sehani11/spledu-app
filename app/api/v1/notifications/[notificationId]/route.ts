import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { markAsRead } from "@/services/notification.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context, user) => {
        const { notificationId } = await (
          context as { params: Promise<{ notificationId: string }> }
        ).params;

        if (!uuidSchema.safeParse(notificationId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid notification ID format",
            "We couldn't find this notification.",
            400
          );
        }

        const notification = await markAsRead(notificationId, user.id);
        return successResponse({ notification });
      },
      { permission: PERMISSIONS.NOTIFICATION_VIEW }
    )
  )
);
