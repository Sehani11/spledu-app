import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import { getStripe } from "@/lib/stripe";
import type { RefundMethod, RefundStatus, SessionStatus } from "@/lib/generated/prisma/client";

const TERMINAL_STATUSES: SessionStatus[] = ["COMPLETED", "CANCELLED", "REJECTED"];

/**
 * Where-clause for cancelling sessions tied to a refunded payment:
 * sessions directly linked to the payment AND (for programme payments)
 * sessions for the same user+programme created without a paymentId
 * (e.g. follow-up sessions using remaining hours).
 */
function refundSessionCancelWhere(payment: {
  id: string;
  userId: string;
  programmeId: string | null;
}) {
  return {
    status: { notIn: TERMINAL_STATUSES },
    OR: [
      { paymentId: payment.id },
      ...(payment.programmeId
        ? [{ userId: payment.userId, programmeId: payment.programmeId, paymentId: null as null }]
        : []),
    ],
    ...notDeleted,
  };
}

export async function createRefund(data: {
  paymentId: string;
  amount: number;
  currency: string;
  reason: string;
  method: RefundMethod;
  cancelSessions: boolean;
  proofUrl?: string;
}) {
  const payment = await prisma.payment.findUnique({
    where: { id: data.paymentId, ...notDeleted },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      programme: true,
      sessions: {
        where: { status: { notIn: TERMINAL_STATUSES }, ...notDeleted },
      },
    },
  });

  if (!payment) {
    throw Object.assign(new Error("Payment not found"), { code: "P2025" });
  }

  if (payment.status !== "APPROVED") {
    throw new Error("Only approved payments can be refunded");
  }

  // Gateway refunds: only create the PENDING refund record here. The payment
  // stays APPROVED and sessions stay untouched until the Stripe refund
  // actually succeeds (see processGatewayRefund).
  if (data.method === "PAYMENT_GATEWAY") {
    const refund = await prisma.refund.create({
      data: {
        paymentId: data.paymentId,
        amount: data.amount,
        currency: data.currency,
        reason: data.reason,
        method: data.method,
        status: "PENDING",
        sessionsCancelled: false,
      },
    });
    return { refund, payment };
  }

  // Manual refunds: proof is uploaded upfront, so complete in one transaction.
  return prisma.$transaction(async (tx) => {
    const refund = await tx.refund.create({
      data: {
        paymentId: data.paymentId,
        amount: data.amount,
        currency: data.currency,
        reason: data.reason,
        method: data.method,
        status: data.proofUrl ? "COMPLETED" : "PENDING",
        proofUrl: data.proofUrl ?? null,
        processedAt: data.proofUrl ? new Date() : null,
        sessionsCancelled: data.cancelSessions,
      },
    });

    if (data.cancelSessions) {
      await tx.session.updateMany({
        where: refundSessionCancelWhere(payment),
        data: {
          status: "CANCELLED",
          cancellationReason: `Refund initiated: ${data.reason}`,
        },
      });
    }

    await tx.payment.update({
      where: { id: data.paymentId },
      data: { status: "REFUNDED" },
    });

    return { refund, payment };
  });
}

export async function completeManualRefund(refundId: string, proofUrl: string) {
  const refund = await prisma.refund.findUnique({ where: { id: refundId } });
  if (!refund) {
    throw Object.assign(new Error("Refund not found"), { code: "P2025" });
  }
  if (refund.status !== "PENDING") {
    throw new Error("Only pending refunds can be completed");
  }

  return prisma.refund.update({
    where: { id: refundId },
    data: {
      proofUrl,
      status: "COMPLETED",
      processedAt: new Date(),
    },
  });
}

/**
 * Executes a pending gateway refund through Stripe.
 *
 * Stripe is called FIRST; only after the refund succeeds does the DB get
 * updated (refund COMPLETED, payment REFUNDED, sessions cancelled if
 * requested). On Stripe failure the refund is marked FAILED and the payment
 * stays APPROVED — the caller must surface the error to the admin.
 */
export async function processGatewayRefund(
  refundId: string,
  opts?: { cancelSessions?: boolean }
) {
  const refund = await prisma.refund.findUnique({
    where: { id: refundId },
    include: { payment: true },
  });

  if (!refund) {
    throw Object.assign(new Error("Refund not found"), { code: "P2025" });
  }
  if (refund.status !== "PENDING") {
    throw new Error("Only pending refunds can be processed");
  }

  // Older payments stored the intent ID only in gatewayTransactionId
  const paymentIntentId =
    refund.payment.gatewayPaymentIntentId ?? refund.payment.gatewayTransactionId;
  if (!paymentIntentId) {
    await prisma.refund.update({
      where: { id: refundId },
      data: { status: "FAILED" },
    });
    throw new Error("No Stripe payment intent found for this payment");
  }

  const stripe = getStripe();

  let stripeRefund;
  try {
    stripeRefund = await stripe.refunds.create(
      {
        payment_intent: paymentIntentId,
        amount: Math.round(refund.amount * 100),
        reason: "requested_by_customer",
        metadata: {
          refundId: refund.id,
          paymentId: refund.paymentId,
        },
      },
      { idempotencyKey: `refund-${refund.id}` }
    );
  } catch (err) {
    await prisma.refund.update({
      where: { id: refundId },
      data: { status: "FAILED" },
    });
    throw err;
  }

  // Stripe refund succeeded — now sync the DB
  const cancelSessions = opts?.cancelSessions ?? false;
  const [updatedRefund] = await prisma.$transaction([
    prisma.refund.update({
      where: { id: refundId },
      data: {
        gatewayRefundId: stripeRefund.id,
        status: "COMPLETED",
        processedAt: new Date(),
        sessionsCancelled: cancelSessions,
      },
    }),
    prisma.payment.update({
      where: { id: refund.paymentId },
      data: { status: "REFUNDED" },
    }),
    ...(cancelSessions
      ? [
          prisma.session.updateMany({
            where: refundSessionCancelWhere({
              id: refund.payment.id,
              userId: refund.payment.userId,
              programmeId: refund.payment.programmeId,
            }),
            data: {
              status: "CANCELLED",
              cancellationReason: `Refund processed: ${refund.reason}`,
            },
          }),
        ]
      : []),
  ]);

  return updatedRefund;
}

/**
 * Syncs a refund that originated outside the app (e.g. issued from the Stripe
 * Dashboard). Called from the charge.refunded webhook. Idempotent: if a refund
 * row with this gatewayRefundId already exists, nothing happens.
 */
export async function syncExternalStripeRefund(data: {
  paymentIntentId: string;
  stripeRefundId: string;
  /** refunded amount in minor units */
  amountMinor: number;
  currency: string;
}) {
  const existing = await prisma.refund.findFirst({
    where: { gatewayRefundId: data.stripeRefundId },
  });
  if (existing) return existing; // Already synced (app-initiated or replayed event)

  const payment = await prisma.payment.findFirst({
    where: {
      OR: [
        { gatewayPaymentIntentId: data.paymentIntentId },
        { gatewayTransactionId: data.paymentIntentId },
      ],
      ...notDeleted,
    },
  });
  if (!payment) {
    console.warn(
      `[stripe] charge.refunded for unknown payment intent ${data.paymentIntentId} — skipping`
    );
    return null;
  }

  const [refund] = await prisma.$transaction([
    prisma.refund.create({
      data: {
        paymentId: payment.id,
        amount: data.amountMinor / 100,
        currency: data.currency.toUpperCase(),
        reason: "Refund issued via Stripe Dashboard",
        method: "PAYMENT_GATEWAY",
        status: "COMPLETED",
        gatewayRefundId: data.stripeRefundId,
        processedAt: new Date(),
        sessionsCancelled: false,
      },
    }),
    prisma.payment.update({
      where: { id: payment.id },
      data: { status: "REFUNDED" },
    }),
  ]);

  return refund;
}

/**
 * Marks a previously-completed gateway refund as FAILED after Stripe reports
 * an asynchronous failure (refund.failed webhook), and restores the payment
 * to APPROVED so it can be refunded again.
 */
export async function markGatewayRefundFailed(stripeRefundId: string) {
  const refund = await prisma.refund.findFirst({
    where: { gatewayRefundId: stripeRefundId },
    include: { payment: true },
  });
  if (!refund) {
    console.warn(
      `[stripe] refund.failed for unknown refund ${stripeRefundId} — skipping`
    );
    return null;
  }
  if (refund.status === "FAILED") return refund; // Idempotent

  const [updatedRefund] = await prisma.$transaction([
    prisma.refund.update({
      where: { id: refund.id },
      data: { status: "FAILED" },
    }),
    prisma.payment.update({
      where: { id: refund.paymentId },
      data: { status: "APPROVED" },
    }),
  ]);

  return updatedRefund;
}

export async function getRefundsByPayment(paymentId: string) {
  return prisma.refund.findMany({
    where: { paymentId },
    orderBy: { createdAt: "desc" },
  });
}

export async function cancelRefundSessions(refundId: string) {
  const refund = await prisma.refund.findUnique({
    where: { id: refundId },
    include: {
      payment: true,
    },
  });

  if (!refund) {
    throw Object.assign(new Error("Refund not found"), { code: "P2025" });
  }
  if (refund.sessionsCancelled) {
    throw new Error("Sessions have already been cancelled for this refund");
  }

  return prisma.$transaction(async (tx) => {
    // Cancel sessions directly linked to this payment
    // AND (for programme payments) sessions belonging to the same user+programme
    // that were created without a paymentId (e.g. follow-up sessions using remaining hours)
    const TERMINAL_STATUSES: SessionStatus[] = ["COMPLETED", "CANCELLED", "REJECTED"];
    const cancelWhere = {
      status: { notIn: TERMINAL_STATUSES },
      OR: [
        { paymentId: refund.paymentId },
        ...(refund.payment.programmeId
          ? [{ userId: refund.payment.userId, programmeId: refund.payment.programmeId, paymentId: null as null }]
          : []),
      ],
      ...notDeleted,
    };

    await tx.session.updateMany({
      where: cancelWhere,
      data: {
        status: "CANCELLED",
        cancellationReason: `Refund processed: ${refund.reason}`,
      },
    });

    return tx.refund.update({
      where: { id: refundId },
      data: { sessionsCancelled: true },
    });
  });
}

export async function getAllRefunds(
  filters?: { status?: RefundStatus; sortOrder?: 'asc' | 'desc'; search?: string },
  opts?: { page?: number; pageSize?: number }
) {
  const page = Math.max(1, opts?.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts?.pageSize ?? 10));
  const skip = (page - 1) * pageSize;

  const where: any = {
    ...(filters?.status ? { status: filters.status } : {}),
  };

  if (filters?.search) {
    where.OR = [
      { payment: { user: { fullName: { contains: filters.search, mode: "insensitive" } } } },
      { payment: { user: { email: { contains: filters.search, mode: "insensitive" } } } },
      { payment: { programme: { title: { contains: filters.search, mode: "insensitive" } } } },
    ];
  }

  const include = {
    payment: {
      include: {
        user: { select: { id: true, email: true, fullName: true, phone: true } },
        programme: { select: { id: true, title: true } },
      },
    },
  };

  const sortOrder = filters?.sortOrder ?? 'desc';

  const [refunds, total] = await Promise.all([
    prisma.refund.findMany({ where, include, orderBy: { createdAt: sortOrder }, skip, take: pageSize }),
    prisma.refund.count({ where }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { refunds, pagination: { total, page, pageSize, pageCount } };
}
