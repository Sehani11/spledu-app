import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getNotifications, markAllAsRead } from "@/services/notification.service";

export const dynamic = "force-dynamic";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, user) => {
        const { searchParams } = new URL(request.url);
        const rawPage = parseInt(searchParams.get("page") || "1", 10);
        const rawLimit = parseInt(searchParams.get("limit") || "20", 10);

        if (Number.isNaN(rawPage) || Number.isNaN(rawLimit)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid page or limit parameter",
            "Please provide valid page and limit values.",
            400
          );
        }

        const page = Math.max(rawPage, 1);
        const limit = Math.min(Math.max(rawLimit, 1), 100);

        const result = await getNotifications(user.id, page, limit);

        return successResponse({
          notifications: result.notifications,
          pagination: {
            total: result.total,
            page: result.page,
            limit: result.limit,
          },
        });
      },
      { permission: PERMISSIONS.NOTIFICATION_VIEW }
    )
  )
);

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, _context, user) => {
        const result = await markAllAsRead(user.id);
        return successResponse({ updatedCount: result.count });
      },
      { permission: PERMISSIONS.NOTIFICATION_VIEW }
    )
  )
);
