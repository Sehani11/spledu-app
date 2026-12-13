import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  getSlotById,
  updateSlot,
  deleteSlot,
} from "@/services/session-slot.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { slotId } = await (
          context as { params: Promise<{ slotId: string }> }
        ).params;

        if (!uuidSchema.safeParse(slotId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid slot ID",
            "Slot not found.",
            400
          );
        }

        const slot = await getSlotById(slotId);
        if (!slot) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "Slot not found",
            "This slot does not exist.",
            404
          );
        }

        return successResponse(slot, 200);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context) => {
        const { slotId } = await (
          context as { params: Promise<{ slotId: string }> }
        ).params;

        if (!uuidSchema.safeParse(slotId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid slot ID",
            "Slot not found.",
            400
          );
        }

        const body = await request.json();

        const updated = await updateSlot(slotId, {
          ...(body.date !== undefined ? { date: new Date(body.date) } : {}),
          ...(body.startTime !== undefined ? { startTime: body.startTime } : {}),
          ...(body.endTime !== undefined ? { endTime: body.endTime } : {}),
          ...(body.sessionType !== undefined
            ? { sessionType: body.sessionType }
            : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        });

        return successResponse(updated, 200);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);

export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { slotId } = await (
          context as { params: Promise<{ slotId: string }> }
        ).params;

        if (!uuidSchema.safeParse(slotId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid slot ID",
            "Slot not found.",
            400
          );
        }

        await deleteSlot(slotId);
        return successResponse({ deleted: true }, 200);
      },
      { permission: PERMISSIONS.SESSION_MANAGE }
    )
  )
);
