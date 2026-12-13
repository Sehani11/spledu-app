import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getAvailableSlots } from "@/services/session-slot.service";
import type { SessionType } from "@/lib/generated/prisma/client";

const VALID_SESSION_TYPES = ["ONE_ON_ONE", "GROUP"];

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const { searchParams } = new URL(request.url);
        const sessionTypeParam = searchParams.get("sessionType");
        const fromDateParam = searchParams.get("fromDate");

        const sessionType =
          sessionTypeParam && VALID_SESSION_TYPES.includes(sessionTypeParam)
            ? (sessionTypeParam as SessionType)
            : undefined;

        const fromDate = fromDateParam ? new Date(fromDateParam) : undefined;

        const slots = await getAvailableSlots({ sessionType, fromDate });

        return successResponse(slots, 200);
      },
      { permission: PERMISSIONS.SESSION_REQUEST }
    )
  )
);
