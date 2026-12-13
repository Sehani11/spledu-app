import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getAllPayments } from "@/services/payment.service";
import type { PaymentStatus } from "@/lib/generated/prisma/client";

const VALID_STATUSES = ["PENDING", "SUBMITTED", "APPROVED", "REJECTED"];

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, _user) => {
        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");
        const page = parseInt(searchParams.get("page") ?? "1", 10) || 1;
        const pageSize = parseInt(searchParams.get("pageSize") ?? "10", 10) || 10;

        const sortOrderParam = searchParams.get("sortOrder");
        const sortOrder = sortOrderParam === "asc" ? "asc" : "desc";
        const search = searchParams.get("search") ?? undefined;

        const filters: { status?: PaymentStatus; sortOrder?: 'asc' | 'desc'; search?: string } = { sortOrder, search };
        if (statusParam && VALID_STATUSES.includes(statusParam)) {
          filters.status = statusParam as PaymentStatus;
        }

        const { payments, pagination } = await getAllPayments(filters, { page, pageSize });
        return successResponse({ items: payments, pagination });
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
