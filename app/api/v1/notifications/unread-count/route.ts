import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getUnreadCount } from "@/services/notification.service";

export const dynamic = "force-dynamic";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, _context, user) => {
        const count = await getUnreadCount(user.id);
        return successResponse({ count });
      },
      { permission: PERMISSIONS.NOTIFICATION_VIEW }
    )
  )
);
