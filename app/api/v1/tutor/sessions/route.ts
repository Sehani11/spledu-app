import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getSessionsForTutorReview } from "@/services/session.service";
import type { SessionStatus } from "@/lib/generated/prisma/client";

const VALID_STATUSES = ["PENDING", "TUTOR_REVIEW", "APPROVED", "REJECTED", "COMPLETED", "CANCELLED"];

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, user) => {
        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");

        const page = parseInt(searchParams.get("page") ?? "1", 10) || 1;
        const pageSize = parseInt(searchParams.get("pageSize") ?? "10", 10) || 10;

        const sortOrderParam = searchParams.get("sortOrder");
        const sortOrder = sortOrderParam === "asc" ? "asc" : "desc";
        const search = searchParams.get("search") ?? undefined;

        const filters: { status?: SessionStatus; sortOrder?: 'asc' | 'desc'; search?: string } = { sortOrder, search };
        if (statusParam && VALID_STATUSES.includes(statusParam)) {
          filters.status = statusParam as SessionStatus;
        }

        const { sessions, pagination } = await getSessionsForTutorReview(user.id, filters, { page, pageSize });

        return successResponse({ items: sessions, pagination }, 200);
      },
      { permission: PERMISSIONS.SESSION_TUTOR_MANAGE }
    )
  )
);
