import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { deleteRecurringTemplate } from "@/services/recurring-slot.service";

export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context) => {
        const { templateId } = await (context as { params: Promise<{ templateId: string }> }).params;

        if (!templateId) {
          return errorResponse("NOT_FOUND", "Template not found", "Template not found", 404);
        }

        const result = await deleteRecurringTemplate(templateId);
        return successResponse(result, 200);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
