import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getAllRefunds } from "@/services/refund.service";
import type { RefundStatus } from "@/lib/generated/prisma/client";

const VALID_STATUSES: RefundStatus[] = ["PENDING", "COMPLETED", "FAILED"];

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");
        const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
        const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") ?? "10", 10)));

        const status =
          statusParam && VALID_STATUSES.includes(statusParam as RefundStatus)
            ? (statusParam as RefundStatus)
            : undefined;

        const sortOrderParam = searchParams.get("sortOrder");
        const sortOrder = sortOrderParam === "asc" ? "asc" : "desc";
        const search = searchParams.get("search") ?? undefined;

        const { refunds, pagination } = await getAllRefunds({ status, sortOrder, search }, { page, pageSize });

        return successResponse({ items: refunds, pagination });
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
