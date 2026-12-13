import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import { getStripe } from "@/lib/stripe";
import { DEFAULT_CURRENCY } from "@/lib/constants/payment";
import type { BankDetails, Payment, PaymentMethod, PaymentStatus } from "@/lib/generated/prisma/client";
import { summarizeSessionAttempt } from "@/lib/booking-intent-summary";

/** country=null → default (UK) bank details; country="LK" → Sri Lanka bank details */
export async function getActiveBankDetails(country?: string | null): Promise<BankDetails | null> {
  if (country) {
    const countryDetails = await prisma.bankDetails.findFirst({
      where: { isActive: true, country },
    });
    if (countryDetails) return countryDetails;
  }
  // Fall back to default (null country = UK)
  return prisma.bankDetails.findFirst({
    where: { isActive: true, country: null },
  });
}

export async function upsertBankDetails(data: {
  bankName: string;
  accountName: string;
  accountNumber: string;
  sortCode: string;
  instructions?: string | null;
  country?: string | null;
}): Promise<BankDetails> {
  const { country = null, ...rest } = data;
  return prisma.$transaction(async (tx) => {
    const existing = await tx.bankDetails.findFirst({
      where: { isActive: true, country },
    });

    if (existing) {
      return tx.bankDetails.update({
        where: { id: existing.id },
        data: { ...rest, country },
      });
    }

    return tx.bankDetails.create({
      data: {
        ...rest,
        country,
        isActive: true,
      },
    });
  });
}

export async function createPayment(data: {
  userId: string;
  programmeId?: string | null;
  amount: number;
  currency?: string;
  method?: PaymentMethod;
  // Gateway-specific fields (only for PAYMENT_GATEWAY method)
  gatewayProvider?: string;
  gatewayTransactionId?: string;
  gatewaySessionId?: string;
  gatewayPaymentIntentId?: string;
}) {
  const reusableStatuses: PaymentStatus[] = data.programmeId
    ? ["PENDING", "SUBMITTED"]
    : ["PENDING"];

  const method = data.method ?? "MANUAL";
  const currency = data.currency ?? DEFAULT_CURRENCY;

  // Prevent duplicate non-terminal payments for the same user/programme/amount combination.
  // Programme payments can reuse submitted proof because the payment funds enrollment.
  // Consultation payments must not reuse submitted proof across new session requests.
  // Method and currency must match so a manual record is never hijacked into a
  // gateway one (or a GBP record reused for an LKR purchase).
  const existingPayments = await prisma.payment.findMany({
    where: {
      userId: data.userId,
      programmeId: data.programmeId ?? null,
      amount: data.amount,
      method,
      currency,
      status: { in: reusableStatuses },
      ...notDeleted,
    },
    include: {
      user: true,
      programme: true,
    },
    orderBy: { createdAt: "desc" },
  });

  if (existingPayments.length > 0) {
    return deduplicatePayments(existingPayments);
  }

  // No existing payment found — create one.
  const created = await prisma.payment.create({
    data: {
      userId: data.userId,
      programmeId: data.programmeId ?? null,
      amount: data.amount,
      currency,
      // Free sessions (amount = 0) are auto-approved — no proof or admin review needed
      status: data.amount <= 0 ? "APPROVED" : "PENDING",
      paidAt: data.amount <= 0 ? new Date() : undefined,
      method,
      gatewayProvider: data.gatewayProvider,
      gatewayTransactionId: data.gatewayTransactionId,
      gatewaySessionId: data.gatewaySessionId,
      gatewayPaymentIntentId: data.gatewayPaymentIntentId,
    },
    include: {
      user: true,
      programme: true,
    },
  });

  // Post-creation race-condition check: if a concurrent request also created
  // a payment (React Strict Mode double-fire), clean up the duplicate.
  const allPayments = await prisma.payment.findMany({
    where: {
      userId: data.userId,
      programmeId: data.programmeId ?? null,
      amount: data.amount,
      method,
      currency,
      status: { in: reusableStatuses },
      ...notDeleted,
    },
    include: {
      user: true,
      programme: true,
    },
    orderBy: { createdAt: "asc" },
  });

  if (allPayments.length > 1) {
    return deduplicatePayments(allPayments);
  }

  return created;
}

/**
 * Given multiple payment records for the same user/programme/amount,
 * keeps the best one (preferring SUBMITTED) and soft-deletes the rest.
 */
async function deduplicatePayments(
  payments: Awaited<ReturnType<typeof prisma.payment.findMany>>
) {
  const submitted = payments.find((p) => p.status === "SUBMITTED");
  const best = submitted ?? payments[0];

  const duplicates = payments.filter((p) => p.id !== best.id);
  if (duplicates.length > 0) {
    await prisma.payment.updateMany({
      where: { id: { in: duplicates.map((p) => p.id) } },
      data: { deletedAt: new Date() },
    });
  }

  return best;
}

/**
 * Creates a Stripe Checkout Session for a payment and stores the session ID.
 * Returns the Stripe checkout URL for client-side redirect.
 */
/**
 * Opens a Stripe Checkout Session for an ALREADY-CREATED gateway payment, and returns its
 * URL. The caller (the checkout route) creates the payment AND the PAYMENT_PENDING session
 * first, so the slot is reserved before any charge. The session is set to expire (~30 min,
 * the Stripe minimum) so an abandoned checkout's `checkout.session.expired` webhook frees the
 * slot. Reuses an existing open session for the same payment (retry / strict-mode double-fire).
 */
export async function openStripeCheckout(
  payment: Pick<
    Payment,
    "id" | "userId" | "amount" | "currency" | "programmeId" | "gatewaySessionId"
  >,
  data: { userEmail: string; programmeTitle: string; successUrl?: string; cancelUrl?: string }
) {
  const stripe = getStripe();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  if (payment.gatewaySessionId) {
    try {
      const existingSession = await stripe.checkout.sessions.retrieve(payment.gatewaySessionId);
      if (existingSession.status === "open" && existingSession.url) {
        const full = await prisma.payment.findUnique({
          where: { id: payment.id },
          include: { user: true, programme: true },
        });
        return { payment: full!, checkoutUrl: existingSession.url };
      }
    } catch {
      // Session expired or invalid — create a new one below
    }
  }

  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: data.userEmail,
      line_items: [
        {
          price_data: {
            currency: payment.currency.toLowerCase(),
            product_data: { name: data.programmeTitle },
            unit_amount: Math.round(payment.amount * 100), // minor units (GBP & LKR both 2-decimal)
          },
          quantity: 1,
        },
      ],
      metadata: {
        paymentId: payment.id,
        userId: payment.userId,
        ...(payment.programmeId ? { programmeId: payment.programmeId } : {}),
      },
      payment_intent_data: {
        metadata: { paymentId: payment.id, userId: payment.userId },
      },
      // Expire the hold so an abandoned checkout frees its PAYMENT_PENDING session/slot
      // (Stripe requires at least 30 minutes from now).
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: data.successUrl ?? `${siteUrl}/payments/success?paymentId=${payment.id}`,
      cancel_url: data.cancelUrl ?? `${siteUrl}/payments?paymentId=${payment.id}&cancelled=true`,
    },
    { idempotencyKey: `checkout-${payment.id}-${payment.gatewaySessionId ?? "initial"}` }
  );

  const updatedPayment = await prisma.payment.update({
    where: { id: payment.id },
    data: { gatewaySessionId: session.id, status: "SUBMITTED" },
    include: { user: true, programme: true },
  });

  return { payment: updatedPayment, checkoutUrl: session.url! };
}

/**
 * Handles a successful Stripe payment (called from webhook).
 * Verifies the paid amount/currency against the payment record, then updates
 * the payment status to APPROVED and records the transaction details.
 *
 * Returns null when the Stripe amount/currency does not match the payment
 * record — the caller must NOT treat the payment as approved in that case.
 */
export async function handleStripePaymentSuccess(data: {
  paymentId: string;
  stripePaymentIntentId: string;
  stripeSessionId: string;
  /** session.amount_total from the webhook event, in minor units */
  amountTotal?: number | null;
  /** session.currency from the webhook event (lowercase ISO code) */
  currency?: string | null;
}) {
  const payment = await prisma.payment.findUnique({
    where: { id: data.paymentId, ...notDeleted },
  });

  if (!payment) {
    throw new Error(`Payment ${data.paymentId} not found`);
  }

  if (payment.status === "APPROVED") {
    return payment; // Already processed (idempotent)
  }

  // Defense in depth: the amount Stripe captured must match our record.
  // The server controls the checkout amount, so a mismatch means tampering or a bug.
  if (data.amountTotal != null) {
    const expectedMinorUnits = Math.round(payment.amount * 100);
    const currencyMatches =
      !data.currency ||
      data.currency.toLowerCase() === payment.currency.toLowerCase();

    if (data.amountTotal !== expectedMinorUnits || !currencyMatches) {
      console.error(
        `[stripe] Amount/currency mismatch for payment ${payment.id}: ` +
          `expected ${expectedMinorUnits} ${payment.currency}, ` +
          `got ${data.amountTotal} ${data.currency ?? "unknown"} — payment NOT approved`
      );
      // Record the gateway IDs for investigation, but keep the payment unapproved
      await prisma.payment.update({
        where: { id: data.paymentId },
        data: {
          gatewayTransactionId: data.stripePaymentIntentId,
          gatewayPaymentIntentId: data.stripePaymentIntentId,
          gatewaySessionId: data.stripeSessionId,
        },
      });
      return null;
    }
  }

  return prisma.payment.update({
    where: { id: data.paymentId },
    data: {
      status: "APPROVED",
      gatewayTransactionId: data.stripePaymentIntentId,
      gatewayPaymentIntentId: data.stripePaymentIntentId,
      gatewaySessionId: data.stripeSessionId,
      paidAt: new Date(),
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
        },
      },
      programme: true,
    },
  });
}

/**
 * Handles a failed/expired Stripe payment (called from webhook).
 */
export async function handleStripePaymentFailure(data: {
  paymentId: string;
  reason?: string;
}) {
  const payment = await prisma.payment.findUnique({
    where: { id: data.paymentId, ...notDeleted },
  });

  if (!payment) {
    throw new Error(`Payment ${data.paymentId} not found`);
  }

  // Don't revert if already approved
  if (payment.status === "APPROVED") {
    return payment;
  }

  return prisma.payment.update({
    where: { id: data.paymentId },
    data: {
      status: "REJECTED",
      rejectionReason: data.reason ?? "Payment failed or was cancelled",
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
        },
      },
      programme: true,
    },
  });
}

export async function getPaymentById(id: string) {
  const payment = await prisma.payment.findUnique({
    where: { id, ...notDeleted },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
        },
      },
      programme: true,
      // The latest linked session (including a soft-deleted one) tells us whether an
      // active booking exists and, if not, what the failed payment tried to book.
      sessions: {
        select: { id: true, deletedAt: true, preferredDate: true, preferredTime: true, hoursBooked: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!payment) return null;

  const { sessions, ...rest } = payment;
  const latest = sessions[0];
  const hasSession = !!latest && !latest.deletedAt;
  return {
    ...rest,
    hasSession,
    bookingAttempt: hasSession ? null : summarizeSessionAttempt(latest ?? null),
  };
}

export async function submitPaymentProof(paymentId: string, proofUrl: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId, ...notDeleted },
  });

  if (!payment) {
    throw Object.assign(new Error("Payment not found"), { code: "P2025" });
  }

  if (payment.status === "SUBMITTED") {
    throw new Error("Payment has already been submitted and is awaiting review");
  }

  if (payment.status === "APPROVED") {
    throw new Error("Payment has already been approved");
  }

  if (payment.status !== "PENDING" && payment.status !== "REJECTED") {
    throw new Error(`Cannot upload proof for payment with status: ${payment.status}`);
  }

  return prisma.payment.update({
    where: { id: paymentId },
    data: {
      proofUrl,
      status: "SUBMITTED",
    },
    include: {
      user: true,
      programme: true,
    },
  });
}

export async function getPaymentsByUserId(
  userId: string,
  filters?: { status?: PaymentStatus; search?: string; sortOrder?: 'asc' | 'desc' },
  opts?: { page?: number; pageSize?: number },
) {
  const page = Math.max(1, opts?.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts?.pageSize ?? 10));
  const skip = (page - 1) * pageSize;
  const sortOrder = filters?.sortOrder ?? 'desc';

  const where: any = {
    userId,
    ...notDeleted,
    ...(filters?.status ? { status: filters.status } : {}),
  };

  if (filters?.search) {
    const q = filters.search;
    const searchConditions: any[] = [
      { programme: { title: { contains: q, mode: 'insensitive' } } },
    ];

    const VALID_PAYMENT_STATUSES = ['PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED', 'REFUNDED'];
    const upperQ = q.toUpperCase();
    if (VALID_PAYMENT_STATUSES.includes(upperQ)) {
      searchConditions.push({ status: { equals: upperQ as PaymentStatus } });
    }

    where.OR = searchConditions;
  }

  const [rawPayments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: {
        programme: true,
        sessions: {
          select: { id: true, deletedAt: true, preferredDate: true, preferredTime: true, hoursBooked: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: sortOrder },
      skip,
      take: pageSize,
    }),
    prisma.payment.count({ where }),
  ]);

  // Expose the booking summary only while no ACTIVE session exists (i.e. the attempt
  // failed/abandoned and its session was soft-deleted).
  const payments = rawPayments.map(({ sessions, ...p }) => {
    const latest = sessions[0];
    const hasSession = !!latest && !latest.deletedAt;
    return {
      ...p,
      hasSession,
      bookingAttempt: hasSession ? null : summarizeSessionAttempt(latest ?? null),
    };
  });

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { payments, pagination: { total, page, pageSize, pageCount } };
}

export async function getAllPayments(
  filters?: { status?: PaymentStatus; sortOrder?: 'asc' | 'desc'; search?: string },
  opts?: { page?: number; pageSize?: number },
) {
  const page = Math.max(1, opts?.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts?.pageSize ?? 10));
  const skip = (page - 1) * pageSize;

  const where: any = {
    ...notDeleted,
    ...(filters?.status ? { status: filters.status } : {}),
  };

  if (filters?.search) {
    where.OR = [
      { user: { fullName: { contains: filters.search, mode: "insensitive" } } },
      { user: { email: { contains: filters.search, mode: "insensitive" } } },
      { programme: { title: { contains: filters.search, mode: "insensitive" } } },
    ];
  }

  const include = {
    user: { select: { id: true, email: true, fullName: true } },
    programme: true,
    // Completed refunds drive the "how much was actually refunded" display.
    // A partial refund still flips the payment to REFUNDED, so the original
    // amount alone is misleading without this.
    refunds: {
      where: { status: "COMPLETED" as const },
      select: { amount: true },
    },
    // Latest linked session (incl. soft-deleted): its type lets consultation payments
    // show "Consultation (Individual/Group)", and it backs the failed-attempt summary.
    sessions: {
      select: {
        sessionType: true,
        deletedAt: true,
        preferredDate: true,
        preferredTime: true,
        hoursBooked: true,
      },
      orderBy: { createdAt: "desc" as const },
      take: 1,
    },
  };

  const [rawPayments, total] = await Promise.all([
    prisma.payment.findMany({ where, include, orderBy: { createdAt: filters?.sortOrder ?? 'desc' }, skip, take: pageSize }),
    prisma.payment.count({ where }),
  ]);

  // Surface the total refunded amount (partial vs full) and the linked session
  // type, then drop the raw relations from the payload.
  const payments = rawPayments.map(({ refunds, sessions, ...p }) => {
    const latest = sessions[0];
    const hasSession = !!latest && !latest.deletedAt;
    return {
      ...p,
      refundedAmount: refunds.reduce((sum, r) => sum + r.amount, 0),
      sessionType: latest?.sessionType ?? null,
      hasSession,
      bookingAttempt: hasSession ? null : summarizeSessionAttempt(latest ?? null),
    };
  });

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { payments, pagination: { total, page, pageSize, pageCount } };
}

export async function approvePayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId, ...notDeleted },
  });

  if (!payment) {
    throw Object.assign(new Error("Payment not found"), { code: "P2025" });
  }

  if (payment.status !== "SUBMITTED") {
    throw new Error("Only submitted payments can be approved");
  }

  return prisma.payment.update({
    where: { id: paymentId, status: "SUBMITTED" },
    data: { status: "APPROVED" },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
        },
      },
      programme: true,
    },
  });
}

export async function rejectPayment(paymentId: string, rejectionReason: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId, ...notDeleted },
  });

  if (!payment) {
    throw Object.assign(new Error("Payment not found"), { code: "P2025" });
  }

  if (payment.status !== "SUBMITTED") {
    throw new Error("Only submitted payments can be rejected");
  }

  return prisma.payment.update({
    where: { id: paymentId, status: "SUBMITTED" },
    data: { status: "REJECTED", rejectionReason },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
        },
      },
      programme: true,
    },
  });
}
