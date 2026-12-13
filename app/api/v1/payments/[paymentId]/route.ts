import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS, roleHasPermission } from "@/lib/constants/permissions";
import { getPaymentById } from "@/services/payment.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(async (_request, context, user) => {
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

      const payment = await getPaymentById(paymentId);

      if (!payment) {
        return errorResponse(
          ErrorCode.NOT_FOUND,
          "Payment not found",
          "We couldn't find this payment.",
          404
        );
      }

      // Ownership check: user must own payment or have PAYMENT_MANAGE permission
      const isOwner = payment.userId === user.id;
      const isAdmin = roleHasPermission(
        user.role,
        PERMISSIONS.PAYMENT_MANAGE
      );

      if (!isOwner && !isAdmin) {
        return errorResponse(
          ErrorCode.NOT_FOUND,
          "Payment not found",
          "We couldn't find this payment.",
          404
        );
      }

      return successResponse(payment);
    })
  )
);
