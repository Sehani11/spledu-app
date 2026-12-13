import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  toggleAssignmentStatus,
  deleteAssignment,
} from "@/services/tutor-assignment.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { assignmentId } = await (
          context as { params: Promise<{ assignmentId: string }> }
        ).params;

        if (!uuidSchema.safeParse(assignmentId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid assignment ID format",
            "We couldn't find this assignment.",
            400
          );
        }

        const assignment = await toggleAssignmentStatus(assignmentId);

        return successResponse({ assignment }, 200);
      },
      { permission: PERMISSIONS.TUTOR_ASSIGNMENT_MANAGE }
    )
  )
);

export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { assignmentId } = await (
          context as { params: Promise<{ assignmentId: string }> }
        ).params;

        if (!uuidSchema.safeParse(assignmentId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid assignment ID format",
            "We couldn't find this assignment.",
            400
          );
        }

        await deleteAssignment(assignmentId);

        return successResponse({ message: "Assignment removed" }, 200);
      },
      { permission: PERMISSIONS.TUTOR_ASSIGNMENT_MANAGE }
    )
  )
);
