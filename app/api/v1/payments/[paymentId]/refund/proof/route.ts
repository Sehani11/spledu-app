import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { validatePaymentProofFile, uploadRefundProof } from "@/services/storage.service";
import { completeManualRefund, getRefundsByPayment } from "@/services/refund.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

// POST /api/v1/payments/[paymentId]/refund/proof
// Uploads proof for the latest PENDING manual refund on this payment, marking it COMPLETED.
export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context) => {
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

        // Find the latest pending manual refund for this payment
        const refunds = await getRefundsByPayment(paymentId);
        const pendingRefund = refunds.find(
          (r) => r.status === "PENDING" && r.method === "MANUAL"
        );

        if (!pendingRefund) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "No pending manual refund found",
            "There is no pending manual refund for this payment.",
            404
          );
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "No file provided",
            "Please select a file to upload.",
            400
          );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const validation = validatePaymentProofFile(file.type, file.size, buffer);
        if (!validation.valid) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            validation.error,
            validation.error,
            400
          );
        }

        const { gcsPath } = await uploadRefundProof(pendingRefund.id, paymentId, buffer, file.type);
        const updatedRefund = await completeManualRefund(pendingRefund.id, gcsPath);

        return successResponse({ refund: updatedRefund }, 200);
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
