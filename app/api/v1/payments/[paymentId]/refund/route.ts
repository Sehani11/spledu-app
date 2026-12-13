import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { validatePaymentProofFile, uploadRefundProof } from "@/services/storage.service";
import { createRefund, processGatewayRefund, getRefundsByPayment } from "@/services/refund.service";
import { createNotification } from "@/services/notification.service";
import { sendRefundEmail } from "@/services/email.service";
import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import { z } from "zod";

const uuidSchema = z.string().uuid();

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

        // Always parse as FormData — fields are appended as strings, file optional
        const formData = await request.formData();

        const rawAmount = formData.get("amount");
        const rawReason = formData.get("reason");
        const rawMethod = formData.get("method");
        const rawCancelSessions = formData.get("cancelSessions");
        const file = formData.get("file") as File | null;

        const amount = rawAmount ? parseFloat(String(rawAmount)) : NaN;
        const reason = rawReason ? String(rawReason).trim() : "";
        const method = rawMethod ? String(rawMethod) : "";
        const cancelSessions = rawCancelSessions === "true";

        if (isNaN(amount) || amount <= 0) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Amount must be positive",
            "Please enter a valid refund amount.",
            400
          );
        }
        if (reason.length < 10) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Reason must be at least 10 characters",
            "Please provide a reason of at least 10 characters.",
            400
          );
        }
        if (method !== "MANUAL" && method !== "PAYMENT_GATEWAY") {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid refund method",
            "Invalid refund method.",
            400
          );
        }

        // For manual refunds, file is required
        if (method === "MANUAL" && !file) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Proof of bank transfer is required for manual refunds",
            "Please upload proof of the bank transfer.",
            400
          );
        }

        const existingPayment = await prisma.payment.findUnique({
          where: { id: paymentId, ...notDeleted },
          include: {
            user: { select: { id: true, fullName: true, email: true } },
            programme: { select: { id: true, title: true } },
          },
        });

        if (!existingPayment) {
          return errorResponse(ErrorCode.NOT_FOUND, "Payment not found", "We couldn't find this payment.", 404);
        }

        if (existingPayment.status !== "APPROVED") {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Only approved payments can be refunded",
            "Only approved payments can be refunded.",
            400
          );
        }

        // For manual refunds: validate and upload proof before creating the refund record,
        // so the refund is created as COMPLETED in a single atomic operation.
        let proofUrl: string | undefined;
        if (method === "MANUAL" && file) {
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

          // We need a placeholder refund ID for the GCS path. Use a temporary UUID derived
          // from the payment ID + timestamp so the path is unique and stable.
          const tempRefundId = crypto.randomUUID();
          const { gcsPath } = await uploadRefundProof(tempRefundId, paymentId, buffer, file.type);
          proofUrl = gcsPath;
        }

        const { refund } = await createRefund({
          paymentId,
          amount,
          currency: existingPayment.currency,
          reason,
          method: method as "MANUAL" | "PAYMENT_GATEWAY",
          cancelSessions,
          proofUrl,
        });

        // For gateway refunds, execute the Stripe refund now. Stripe is called
        // before any payment-status change (see refund.service); if it fails,
        // the payment stays APPROVED and the admin gets an error — no
        // notifications are sent for money that never moved.
        let finalRefund = refund;
        if (method === "PAYMENT_GATEWAY") {
          try {
            finalRefund = await processGatewayRefund(refund.id, { cancelSessions });
          } catch (err) {
            console.error("[refund] Gateway refund failed:", err);
            const message =
              err instanceof Error ? err.message : "Stripe refund failed";
            return errorResponse(
              ErrorCode.INTERNAL_ERROR,
              `Stripe refund failed: ${message}`,
              "The refund could not be processed by Stripe. The payment has not been changed — please try again or refund manually.",
              502
            );
          }
        }

        // Notify the learner (in-app)
        createNotification(
          existingPayment.user.id,
          "REFUND_ISSUED",
          "Refund Processed",
          existingPayment.programme
            ? `A refund of ${existingPayment.currency} ${amount.toFixed(2)} has been issued for your ${existingPayment.programme.title} payment.`
            : `A refund of ${existingPayment.currency} ${amount.toFixed(2)} has been issued for your payment.`,
          { paymentId, refundId: finalRefund.id }
        ).catch((err) =>
          console.error("[refund] Failed to create refund notification:", err)
        );

        // Send refund email (best-effort)
        sendRefundEmail(
          existingPayment.user.email,
          existingPayment.user.fullName,
          existingPayment.programme?.title ?? null,
          amount,
          existingPayment.currency,
          reason,
          cancelSessions
        ).catch((err) =>
          console.error("[refund] Failed to send refund email:", err)
        );

        return successResponse({ refund: finalRefund }, 201);
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { paymentId } = await (
          context as { params: Promise<{ paymentId: string }> }
        ).params;

        if (!uuidSchema.safeParse(paymentId).success) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, "Invalid payment ID", "Invalid payment ID.", 400);
        }

        const refunds = await getRefundsByPayment(paymentId);
        return successResponse(refunds);
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
