import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import {
  getPaymentsByUserId,
  createPayment,
} from "@/services/payment.service";
import { createAdminNotifications } from "@/services/notification.service";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import type { PaymentStatus } from "@/lib/generated/prisma/client";

const VALID_STATUSES = ["PENDING", "SUBMITTED", "APPROVED", "REJECTED", "REFUNDED"];

const createPaymentSchema = z.object({
  programmeId: z.string().uuid("Invalid programme ID").optional().nullable(),
  amount: z.number().nonnegative("Amount must be non-negative").default(0),
  currency: z.string().optional(),
});

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(async (request, _context, user) => {
      const { searchParams } = new URL(request.url);
      const statusParam = searchParams.get("status");
      const searchParam = searchParams.get("search") ?? undefined;
      const sortOrderParam = searchParams.get("sortOrder") as "asc" | "desc" | null;
      const page = parseInt(searchParams.get("page") ?? "1", 10) || 1;
      const pageSize = parseInt(searchParams.get("pageSize") ?? "10", 10) || 10;

      const filters: { status?: PaymentStatus; search?: string; sortOrder?: "asc" | "desc" } = {};
      if (statusParam && VALID_STATUSES.includes(statusParam)) {
        filters.status = statusParam as PaymentStatus;
      }
      if (searchParam) filters.search = searchParam;
      if (sortOrderParam === "asc" || sortOrderParam === "desc") filters.sortOrder = sortOrderParam;

      const { payments, pagination } = await getPaymentsByUserId(user.id, filters, { page, pageSize });
      return successResponse({ items: payments, pagination });
    })
  )
);

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(async (request, _context, user) => {
      const body = await request.json();
      const parsed = createPaymentSchema.safeParse(body);

      if (!parsed.success) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          parsed.error.message,
          "Please check your input and try again.",
          400
        );
      }

      let payment = await createPayment({
        userId: user.id,
        programmeId: parsed.data.programmeId ?? null,
        amount: parsed.data.amount,
        currency: parsed.data.currency,
      });

      // A zero-amount payment (a free session) carries no money to transfer, so there's
      // nothing to submit or review — auto-approve it so the booking can proceed. The
      // session route still verifies, region-aware, that the configured rate is actually
      // 0 before letting a £0 payment through, so this can't bypass a real fee.
      if (parsed.data.amount <= 0 && payment.status === "PENDING") {
        payment = await prisma.payment.update({
          where: { id: payment.id },
          data: { status: "APPROVED", paidAt: new Date() },
        });
      }

      createAdminNotifications(
        "NEW_PAYMENT_PROOF",
        "New Payment Submitted",
        `A new payment${parsed.data.amount ? ` of ${parsed.data.currency ?? "GBP"} ${parsed.data.amount}` : ""} has been submitted and is awaiting review.`,
        { paymentId: payment.id, userId: user.id }
      ).catch((err) =>
        console.error("Failed to create admin payment notification:", err)
      );

      return successResponse(payment, 201);
    })
  )
);
