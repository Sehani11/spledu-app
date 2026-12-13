import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { createTemporaryBooking, releaseTemporaryBooking } from "@/services/session-slot.service";

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context, user) => {
        const { slotId } = await (context as { params: Promise<{ slotId: string }> }).params;
        try {
          const booking = await createTemporaryBooking(slotId, user.id);
          return successResponse(
            { tempBookingId: booking.id, expiresAt: booking.expiresAt },
            201
          );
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
      async (_request, context, user) => {
        const { slotId } = await (context as { params: Promise<{ slotId: string }> }).params;
        await releaseTemporaryBooking(slotId, user.id);
        return successResponse({ released: true }, 200);
      },
      { permission: PERMISSIONS.SESSION_REQUEST }
    )
  )
);
