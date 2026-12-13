import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { tutorAssignmentSchema } from "@/lib/validations/session";
import {
  assignTutorToProgramme,
  getAssignments,
} from "@/services/tutor-assignment.service";

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, user) => {
        const body = await request.json();
        const parsed = tutorAssignmentSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Please provide valid tutor and programme.",
            400
          );
        }

        const assignment = await assignTutorToProgramme(
          parsed.data.tutorId,
          parsed.data.programmeId,
          user.id
        );

        return successResponse({ assignment }, 201);
      },
      { permission: PERMISSIONS.TUTOR_ASSIGNMENT_MANAGE }
    )
  )
);

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const { searchParams } = new URL(request.url);
        const programmeId = searchParams.get("programmeId") ?? undefined;
        const tutorId = searchParams.get("tutorId") ?? undefined;
        const isActive = searchParams.has("isActive")
          ? searchParams.get("isActive") === "true"
          : undefined;
        const search = searchParams.get("search") ?? undefined;
        const sortOrderParam = searchParams.get("sortOrder");
        const sortOrder = sortOrderParam === "asc" ? "asc" : "desc";

        const assignments = await getAssignments({
          programmeId,
          tutorId,
          isActive,
          search,
          sortOrder,
        });

        return successResponse({ assignments }, 200);
      },
      { permission: PERMISSIONS.TUTOR_ASSIGNMENT_MANAGE }
    )
  )
);
