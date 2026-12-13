import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { generateProofSignedUrl } from "@/services/storage.service";
import { getRefundsByPayment } from "@/services/refund.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

// GET /api/v1/payments/[paymentId]/refund/proof-url
// Returns a short-lived signed URL to view the manual refund proof.
export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context) => {
        const { paymentId } = await (
          context as { params: Promise<{ paymentId: string }> }
        ).params;

        if (!uuidSchema.safeParse(paymentId).success) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, "Invalid payment ID", "Invalid payment ID.", 400);
        }

        const refunds = await getRefundsByPayment(paymentId);
        const completedRefund = refunds.find((r) => r.proofUrl);

        if (!completedRefund?.proofUrl) {
          return errorResponse(ErrorCode.NOT_FOUND, "No refund proof found", "No refund proof found.", 404);
        }

        if (completedRefund.proofUrl.startsWith("http://") || completedRefund.proofUrl.startsWith("https://")) {
          return successResponse({ signedUrl: completedRefund.proofUrl });
        }

        const signedUrl = await generateProofSignedUrl(completedRefund.proofUrl);
        return successResponse({ signedUrl });
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
