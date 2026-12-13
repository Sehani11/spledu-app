import { z } from "zod";

import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getSessionsByProgrammeId } from "@/services/session.service";
import { getById } from "@/services/programme.service";
import type { SessionStatus } from "@/lib/generated/prisma/client";

const uuidSchema = z.string().uuid();
const VALID_STATUSES = ["PENDING", "APPROVED", "REJECTED", "COMPLETED", "CANCELLED"];

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context, _user) => {
        const { param: programmeId } = await (context as { params: Promise<{ param: string }> }).params;

        if (!uuidSchema.safeParse(programmeId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid programme ID",
            "Please provide a valid programme ID.",
            400
          );
        }

        const programme = await getById(programmeId);
        if (!programme) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "Programme not found",
            "The requested programme was not found.",
            404
          );
        }

        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");
        const rawPage = parseInt(searchParams.get("page") || "1", 10);
        const rawLimit = parseInt(searchParams.get("limit") || "20", 10);

        const page = Math.max(isNaN(rawPage) ? 1 : rawPage, 1);
        const limit = Math.min(Math.max(isNaN(rawLimit) ? 20 : rawLimit, 1), 100);

        const filters: { status?: SessionStatus; page: number; limit: number } = {
          page,
          limit,
        };
        if (statusParam && VALID_STATUSES.includes(statusParam)) {
          filters.status = statusParam as SessionStatus;
        }

        const result = await getSessionsByProgrammeId(programmeId, filters);

        return successResponse({
          sessions: result.sessions,
          programme: { id: programme.id, title: programme.title, slug: programme.slug },
          pagination: { total: result.total, page: result.page, limit: result.limit },
        });
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
