import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { createRecurringTemplate, getAllRecurringTemplates } from "@/services/recurring-slot.service";
import { createRecurringSlotSchema } from "@/lib/validations/session";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async () => {
        const templates = await getAllRecurringTemplates();
        return successResponse(templates, 200);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const body = await request.json();
        const parsed = createRecurringSlotSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Please check your input and try again.",
            400
          );
        }

        const result = await createRecurringTemplate({
          dayOfWeek: parsed.data.dayOfWeek,
          startTime: parsed.data.startTime,
          endTime: parsed.data.endTime,
          sessionType: parsed.data.sessionType,
          repeatUntil: new Date(parsed.data.repeatUntil),
        });

        return successResponse(result, 201);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
