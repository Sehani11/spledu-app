import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { rejectPayment } from "@/services/payment.service";
import { publishEvent } from "@/services/queue.service";
import { createNotification } from "@/services/notification.service";
import { rejectionReasonSchema } from "@/lib/validations/payment";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context, _user) => {
        const { paymentId } = await (
          context as { params: Promise<{ paymentId: string }> }
        ).params;

        if (!uuidSchema.safeParse(paymentId).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid payment ID format",
            "We couldn't find this payment.",
            400
          );
        }

        const body = await request.json();
        const parsed = rejectionReasonSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Please provide a detailed rejection reason.",
            400
          );
        }

        const payment = await rejectPayment(paymentId, parsed.data.rejectionReason);

        await publishEvent("payment.rejected", {
          paymentId,
          userId: payment.user.id,
          ...(payment.programme ? { programmeId: payment.programme.id } : {}),
          rejectionReason: parsed.data.rejectionReason,
        });

        createNotification(
          payment.user.id,
          "PAYMENT_REJECTED",
          "Payment Requires Attention",
          `Your payment of £${payment.amount} was not approved. Reason: ${parsed.data.rejectionReason}`,
          { paymentId, ...(payment.programme ? { programmeId: payment.programme.id } : {}), rejectionReason: parsed.data.rejectionReason }
        ).catch((err) =>
          console.error("Failed to create payment rejected notification:", err)
        );

        return successResponse({ payment }, 200);
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
