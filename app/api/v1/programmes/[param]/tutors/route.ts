import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getActiveTutorsForProgramme } from "@/services/tutor-assignment.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { param } = await (
          context as { params: Promise<{ param: string }> }
        ).params;

        if (!uuidSchema.safeParse(param).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid programme ID format",
            "We couldn't find this programme.",
            400
          );
        }

        const tutors = await getActiveTutorsForProgramme(param);

        return successResponse({ tutors }, 200);
      },
      { permission: PERMISSIONS.PROGRAMME_VIEW }
    )
  )
);
