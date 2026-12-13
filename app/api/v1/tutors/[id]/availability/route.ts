import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getActiveTutorAvailabilities } from "@/services/tutor-availability.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { id } = await (
          context as { params: Promise<{ id: string }> }
        ).params;

        if (!uuidSchema.safeParse(id).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid tutor ID format",
            "Invalid tutor ID.",
            400
          );
        }

        const availabilities = await getActiveTutorAvailabilities(id);
        return successResponse({ availabilities });
      },
      { permission: PERMISSIONS.PROGRAMME_VIEW }
    )
  )
);
