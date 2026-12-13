import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import {
  validatePaymentProofFile,
  uploadPaymentProof,
} from "@/services/storage.service";
import {
  getPaymentById,
  submitPaymentProof,
} from "@/services/payment.service";
import { createAdminNotifications } from "@/services/notification.service";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(async (request, context, user) => {
      const { paymentId } = await (
        context as { params: Promise<{ paymentId: string }> }
      ).params;

      if (!uuidSchema.safeParse(paymentId).success) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          "Invalid payment ID format",
          "We couldn't find this payment. Please check and try again.",
          400
        );
      }

      // Verify payment exists and belongs to user
      const payment = await getPaymentById(paymentId);
      if (!payment || payment.userId !== user.id) {
        return errorResponse(
          ErrorCode.NOT_FOUND,
          "Payment not found",
          "We couldn't find this payment. Please check and try again.",
          404
        );
      }

      // Verify payment status allows proof upload
      if (payment.status !== "PENDING" && payment.status !== "REJECTED") {
        const statusMessages: Record<string, string> = {
          SUBMITTED:
            "Your payment proof has already been submitted and is being reviewed.",
          APPROVED: "This payment has already been approved.",
        };
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          `Cannot upload proof for payment with status: ${payment.status}`,
          statusMessages[payment.status] ||
            "You cannot upload proof for this payment.",
          400
        );
      }

      // Parse and validate file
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

      // Read buffer first so we can validate magic bytes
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

      // Upload to GCS (private bucket — stores object path, not a URL)
      const { gcsPath } = await uploadPaymentProof(
        paymentId,
        user.id,
        buffer,
        file.type
      );

      // Update payment status to SUBMITTED (proofUrl stores the GCS object path)
      const updatedPayment = await submitPaymentProof(paymentId, gcsPath);

      // Notify admins directly (best-effort — don't fail the request)
      createAdminNotifications(
        "NEW_PAYMENT_PROOF",
        "New Payment Proof Submitted",
        `A payment proof has been submitted${payment.programme?.title ? ` for ${payment.programme.title}` : ""}.`,
        { paymentId, userId: user.id, programmeId: payment.programmeId }
      ).catch((err) =>
        console.error("[proof] Failed to create admin notification:", err)
      );

      return successResponse({ payment: updatedPayment }, 201);
    })
  )
);
