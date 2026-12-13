import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withAuth } from "@/lib/middleware/auth";
import { getPaymentById } from "@/services/payment.service";
import { generateProofSignedUrl } from "@/services/storage.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

/**
 * GET /api/v1/payments/:paymentId/proof-url
 * Returns a 1-hour signed URL for viewing the payment proof image.
 * Only the payment owner or an admin may call this.
 */
export const GET = withErrorHandler(
  withAuth(async (request, context, user) => {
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

    if (
      !payment ||
      (payment.userId !== user.id && user.role !== "ADMIN")
    ) {
      return errorResponse(
        ErrorCode.NOT_FOUND,
        "Payment not found",
        "We couldn't find this payment.",
        404
      );
    }

    if (!payment.proofUrl) {
      return errorResponse(
        ErrorCode.NOT_FOUND,
        "No proof uploaded",
        "No payment proof has been uploaded for this payment.",
        404
      );
    }

    // If proofUrl is already a full HTTP URL (e.g. from an older upload path), return it directly
    if (payment.proofUrl.startsWith("http://") || payment.proofUrl.startsWith("https://")) {
      return successResponse({ signedUrl: payment.proofUrl });
    }

    const signedUrl = await generateProofSignedUrl(payment.proofUrl);

    return successResponse({ signedUrl });
  })
);
