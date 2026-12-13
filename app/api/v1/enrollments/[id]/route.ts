import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getEnrollmentById } from "@/services/enrollment.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context, user) => {
        const { id } = await (
          context as { params: Promise<{ id: string }> }
        ).params;

        if (!uuidSchema.safeParse(id).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid enrollment ID format",
            "Invalid enrollment ID.",
            400
          );
        }

        const enrollment = await getEnrollmentById(id);

        if (!enrollment) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "Enrollment not found",
            "The enrollment was not found.",
            404
          );
        }

        // Learners can only view their own enrollments
        if (user.role === "LEARNER" && enrollment.learnerId !== user.id) {
          return errorResponse(
            ErrorCode.FORBIDDEN,
            "Forbidden",
            "You can only view your own enrollments.",
            403
          );
        }

        return successResponse({ enrollment });
      },
      { permission: PERMISSIONS.ENROLLMENT_VIEW_OWN }
    )
  )
);
