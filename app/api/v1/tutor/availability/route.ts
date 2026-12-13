import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { createTutorAvailabilitySchema } from "@/lib/validations/session";
import {
  getTutorAvailabilities,
  createTutorAvailability,
} from "@/services/tutor-availability.service";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, _context, user) => {
        const slots = await getTutorAvailabilities(user.id);
        return successResponse({ availabilities: slots });
      },
      { permission: PERMISSIONS.TUTOR_AVAILABILITY_MANAGE }
    )
  )
);

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, user) => {
        const body = await request.json();
        const data = createTutorAvailabilitySchema.parse(body);

        const availability = await createTutorAvailability(user.id, data);
        return successResponse({ availability }, 201);
      },
      { permission: PERMISSIONS.TUTOR_AVAILABILITY_MANAGE }
    )
  )
);
