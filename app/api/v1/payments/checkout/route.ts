import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { isPaymentGateway } from "@/lib/constants/payment";
import { getCountryFromHeaders } from "@/lib/geo";
import { createPayment, openStripeCheckout } from "@/services/payment.service";
import {
  createPendingSessions,
  confirmPaidSession,
  cancelPendingSessions,
} from "@/services/checkout-fulfillment.service";
import {
  resolveCheckoutPrice,
  CheckoutPricingError,
} from "@/services/checkout-pricing.service";
import { classifyStripeCheckoutError } from "@/lib/stripe-errors";
import { pendingBookingSchema } from "@/lib/validations/checkout";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const checkoutSchema = z.object({
  programmeId: z.string().uuid("Invalid programme ID").optional().nullable(),
  pricing: z.object({
    kind: z.enum(["PROGRAMME_FULL", "PROGRAMME_GROUP", "GENERAL"]),
    sessionType: z.enum(["ONE_ON_ONE", "GROUP"]).optional(),
    hours: z.number().positive().max(12).optional().nullable(),
  }),
  // The booking to create up front (as PAYMENT_PENDING) when checkout starts.
  booking: pendingBookingSchema.optional(),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
});

/**
 * POST /api/v1/payments/checkout
 *
 * Creates the booking session up front (PAYMENT_PENDING) so the slot is reserved before any
 * charge, then opens a Stripe Checkout Session (or, for a £0 booking, approves + confirms
 * inline). The amount/currency are resolved server-side from programme/consultation pricing
 * with LKR applied for Sri Lanka (server-detected country). Only available in gateway mode.
 */
export const POST = withErrorHandler(
  withRateLimit(
    withAuth(async (request, _context, user) => {
      if (!isPaymentGateway()) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          "Payment gateway is not enabled",
          "Online payments are not currently available. Please use bank transfer.",
          400
        );
      }

      const body = await request.json();
      const parsed = checkoutSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          parsed.error.message,
          "Please check your input and try again.",
          400
        );
      }

      const country = getCountryFromHeaders(request.headers);

      let price;
      try {
        price = await resolveCheckoutPrice({
          kind: parsed.data.pricing.kind,
          programmeId: parsed.data.programmeId ?? null,
          sessionType: parsed.data.pricing.sessionType,
          hours: parsed.data.pricing.hours,
          country,
        });
      } catch (err) {
        if (err instanceof CheckoutPricingError) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, err.message, err.userMessage, 400);
        }
        throw err;
      }

      // Block re-paying for a programme the learner was already refunded for.
      const booking = parsed.data.booking ?? null;
      const bookingProgrammeId =
        booking?.kind === "SESSION_REQUEST"
          ? booking.payload.programmeId
          : booking?.kind === "TUTOR_BOOKING"
            ? booking.payload.programmeId
            : null;

      if (bookingProgrammeId) {
        const refundedPayment = await prisma.payment.findFirst({
          where: { userId: user.id, programmeId: bookingProgrammeId, status: "REFUNDED" },
          select: { id: true },
        });
        if (refundedPayment) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Course refunded",
            "Your payment for this course has been refunded. You cannot book new sessions for this programme.",
            400
          );
        }
      }

      // 1. Create the gateway payment.
      const payment = await createPayment({
        userId: user.id,
        programmeId: parsed.data.programmeId ?? null,
        amount: price.amount,
        currency: price.currency,
        method: "PAYMENT_GATEWAY",
        gatewayProvider: "stripe",
      });

      // 2. Create the booking session(s) up front as PAYMENT_PENDING — this reserves the
      //    slot, so a taken slot fails HERE (before any charge) and a rival is blocked.
      if (booking) {
        try {
          await createPendingSessions(payment, booking);
        } catch (err) {
          if (err && typeof err === "object" && (err as { code?: string }).code === "SLOT_TAKEN") {
            await softDeletePayment(payment.id);
            return errorResponse(
              ErrorCode.CONFLICT,
              "Slot no longer available",
              "This time slot is no longer available. Please select another.",
              409
            );
          }
          await softDeletePayment(payment.id);
          throw err;
        }
      }

      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

      // 3a. Free (£0) booking: no Stripe — approve + transition the session inline.
      if (price.amount <= 0) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: { status: "APPROVED", paidAt: new Date() },
        });
        await confirmPaidSession(payment.id);
        return successResponse(
          { paymentId: payment.id, checkoutUrl: `${siteUrl}/payments/success?paymentId=${payment.id}` },
          201
        );
      }

      // 3b. Paid booking: open Stripe Checkout. On a Stripe rejection, roll back the
      //     PAYMENT_PENDING session + payment so the slot is freed and nothing lingers.
      let checkoutUrl: string;
      try {
        ({ checkoutUrl } = await openStripeCheckout(payment, {
          userEmail: user.email,
          programmeTitle: price.title,
          successUrl: parsed.data.successUrl,
          cancelUrl: parsed.data.cancelUrl,
        }));
      } catch (err) {
        await cancelPendingSessions(payment.id);
        await softDeletePayment(payment.id);
        const info = classifyStripeCheckoutError(err);
        if (!info) throw err;
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          info.code === "amount_too_small"
            ? `Checkout amount ${price.currency} ${price.amount} is below the payment gateway minimum`
            : info.message,
          info.code === "amount_too_small"
            ? "This price is below the minimum we can charge online. Please contact us to complete your booking."
            : "We couldn't start the payment for this booking. Please try again or contact us.",
          400
        );
      }

      return successResponse({ paymentId: payment.id, checkoutUrl }, 201);
    })
  )
);

/** Soft-delete an orphaned gateway payment (slot taken / Stripe rejected before checkout opened). */
async function softDeletePayment(paymentId: string): Promise<void> {
  await prisma.payment
    .update({ where: { id: paymentId }, data: { deletedAt: new Date(), status: "REJECTED" } })
    .catch(() => {});
}
