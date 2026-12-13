import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { approvePayment } from "@/services/payment.service";
import { publishEvent } from "@/services/queue.service";
import { createNotification } from "@/services/notification.service";
import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context, _user) => {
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

        const payment = await approvePayment(paymentId);

        await publishEvent("payment.approved", {
          paymentId,
          userId: payment.user.id,
          ...(payment.programme ? { programmeId: payment.programme.id } : {}),
        });

        createNotification(
          payment.user.id,
          "PAYMENT_APPROVED",
          "Payment Approved",
          payment.programme
            ? `Your payment of £${payment.amount} for ${payment.programme.title} has been approved.`
            : `Your session payment of £${payment.amount} has been approved.`,
          { paymentId, ...(payment.programme ? { programmeId: payment.programme.id } : {}) }
        ).catch((err) =>
          console.error("Failed to create payment approved notification:", err)
        );

        // Auto-promote PENDING sessions linked to this payment to TUTOR_REVIEW.
        // Sessions with a preferredTutorId are assigned directly to that tutor.
        // Sessions without one remain PENDING for admin to manually assign a tutor.
        const pendingSessions = await prisma.session.findMany({
          where: { paymentId, status: "PENDING", ...notDeleted },
          include: {
            user: { select: { id: true, fullName: true } },
            preferredTutor: { select: { id: true, fullName: true } },
          },
        });

        for (const session of pendingSessions) {
          if (!session.preferredTutorId) continue;

          await prisma.session.update({
            where: { id: session.id },
            data: { status: "TUTOR_REVIEW", tutorId: session.preferredTutorId },
          });

          createNotification(
            session.preferredTutorId,
            "SESSION_TUTOR_REVIEW",
            "Session Awaiting Your Review",
            `A session from ${session.user.fullName} is ready for your review.`,
            { sessionId: session.id, paymentId }
          ).catch((err) =>
            console.error("Failed to create tutor session notification:", err)
          );
        }

        return successResponse({ payment }, 200);
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
