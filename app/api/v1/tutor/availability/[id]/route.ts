import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { updateTutorAvailabilitySchema } from "@/lib/validations/session";
import {
  updateTutorAvailability,
  deleteTutorAvailability,
} from "@/services/tutor-availability.service";

export const PUT = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context, user) => {
        const { id } = await (
          context as { params: Promise<{ id: string }> }
        ).params;

        const body = await request.json();
        const data = updateTutorAvailabilitySchema.parse(body);

        const availability = await updateTutorAvailability(id, user.id, data);
        return successResponse({ availability });
      },
      { permission: PERMISSIONS.TUTOR_AVAILABILITY_MANAGE }
    )
  )
);

export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context, user) => {
        const { id } = await (
          context as { params: Promise<{ id: string }> }
        ).params;

        await deleteTutorAvailability(id, user.id);
        return successResponse({ deleted: true });
      },
      { permission: PERMISSIONS.TUTOR_AVAILABILITY_MANAGE }
    )
  )
);
