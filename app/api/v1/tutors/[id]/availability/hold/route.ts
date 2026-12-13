import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  createTutorAvailabilityHold,
  releaseTutorAvailabilityHold,
  getActiveTutorAvailabilityHolds,
} from "@/services/tutor-availability.service";
import { z } from "zod";

const bodySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
});

const deleteBodySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
});

const uuidSchema = z.string().uuid();

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { id: tutorId } = await (
          context as { params: Promise<{ id: string }> }
        ).params;

        if (!uuidSchema.safeParse(tutorId).success) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, "INVALID_ID", "Invalid tutor ID", 400);
        }

        const holds = await getActiveTutorAvailabilityHolds(tutorId);
        return successResponse({ holds }, 200);
      },
      { permission: PERMISSIONS.SESSION_REQUEST }
    )
  )
);

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context, user) => {
        const { id: tutorId } = await (
          context as { params: Promise<{ id: string }> }
        ).params;

        if (!uuidSchema.safeParse(tutorId).success) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, "INVALID_ID", "Invalid tutor ID", 400);
        }

        const body = await request.json();
        const parsed = bodySchema.safeParse(body);
        if (!parsed.success) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, "INVALID_BODY", "date, startTime, and endTime are required", 400);
        }

        const { date, startTime, endTime } = parsed.data;

        try {
          const hold = await createTutorAvailabilityHold(tutorId, user.id, date, startTime, endTime);
          return successResponse({ holdId: hold.id, expiresAt: hold.expiresAt }, 201);
        } catch (err: unknown) {
          if (err && typeof err === "object" && "code" in err) {
            const code = (err as { code: string }).code;
            if (code === "SLOT_TEMP_BOOKED" || code === "SLOT_TAKEN") {
              return errorResponse(
                ErrorCode.CONFLICT,
                code,
                (err as unknown as Error).message,
                409
              );
            }
          }
          throw err;
        }
      },
      { permission: PERMISSIONS.SESSION_REQUEST }
    )
  )
);

export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context, user) => {
        const { id: tutorId } = await (
          context as { params: Promise<{ id: string }> }
        ).params;

        if (!uuidSchema.safeParse(tutorId).success) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, "INVALID_ID", "Invalid tutor ID", 400);
        }

        const body = await request.json().catch(() => ({}));
        const parsed = deleteBodySchema.safeParse(body);
        if (!parsed.success) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, "INVALID_BODY", "date and startTime are required", 400);
        }

        const { date, startTime } = parsed.data;
        await releaseTutorAvailabilityHold(tutorId, user.id, date, startTime);
        return successResponse({ released: true }, 200);
      },
      { permission: PERMISSIONS.SESSION_REQUEST }
    )
  )
);
