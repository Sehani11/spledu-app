import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { cancelRefundSessions } from "@/services/refund.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { refundId } = await (
          context as { params: Promise<{ refundId: string }> }
        ).params;

        if (!uuidSchema.safeParse(refundId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid refund ID format",
            "We couldn't find this refund.",
            400
          );
        }

        try {
          const refund = await cancelRefundSessions(refundId);
          return successResponse({ refund });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Failed to cancel sessions";
          if (message.includes("already been cancelled")) {
            return errorResponse(ErrorCode.VALIDATION_ERROR, message, message, 400);
          }
          if ((err as { code?: string }).code === "P2025") {
            return errorResponse(ErrorCode.NOT_FOUND, "Refund not found", "Refund not found.", 404);
          }
          throw err;
        }
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
