import { prisma } from "@/lib/prisma";
import { notDeleted } from "@/lib/soft-delete";
import type { PendingBooking } from "@/lib/validations/checkout";
import { createSessionRequest } from "@/services/session.service";
import { getOrCreateEnrollment, addBookedHours } from "@/services/enrollment.service";
import {
  createNotification,
  createAdminNotifications,
} from "@/services/notification.service";
import { publishEvent } from "@/services/queue.service";
import type { Payment, Session } from "@/lib/generated/prisma/client";

/**
 * Gateway booking lifecycle (server-side, independent of the learner's browser tab):
 *
 *   checkout  → createPendingSessions  — create the session(s) as PAYMENT_PENDING, holding
 *               the slot, BEFORE the learner pays. No enrollment yet.
 *   paid      → confirmPaidSession     — transition PAYMENT_PENDING → TUTOR_REVIEW (PROGRAM)
 *               | PENDING (GENERAL), create the programme enrollment + reserve its hours,
 *               and fire the same notifications/events the manual flow does.
 *   expired/  → cancelPendingSessions  — soft-delete the PAYMENT_PENDING session(s), freeing
 *    failed     the slot. No enrollment was created, so there's nothing to unwind.
 *
 * Because the session already holds the slot the moment payment starts, a rival is blocked
 * at *their* checkout (before any charge) — so there is no paid-but-unbookable race and no
 * auto-refund to issue.
 */

// ── Create the PAYMENT_PENDING session(s) at checkout ────────────────────────────────
/**
 * Creates the booking captured at checkout as PAYMENT_PENDING. Throws `{ code: "SLOT_TAKEN" }`
 * (from createSessionRequest) when the slot is already held — the route maps that to a 409 and
 * never opens Stripe, so the learner is never charged for an unavailable slot.
 */
export async function createPendingSessions(
  payment: Pick<Payment, "id" | "userId">,
  intent: PendingBooking
): Promise<Session[]> {
  // Idempotent: a retried checkout / React strict-mode double-fire reuses the same payment,
  // so return the already-created PAYMENT_PENDING session(s) instead of creating duplicates
  // (or, for slot-based ones, tripping the slot-conflict guard against ourselves).
  const existing = await prisma.session.findMany({
    where: { paymentId: payment.id, status: "PAYMENT_PENDING", ...notDeleted },
  });
  if (existing.length > 0) return existing;

  if (intent.kind === "SESSION_REQUEST") {
    const p = intent.payload;
    const session = await createSessionRequest(payment.userId, {
      sessionType: p.sessionType,
      preferredDate: new Date(p.preferredDate),
      preferredTime: p.preferredTime,
      slotId: p.slotId ?? null,
      paymentId: payment.id,
      programmeId: p.programmeId ?? null,
      preferredTutorId: p.preferredTutorId ?? null,
      sessionCategory: p.sessionCategory,
      hoursBooked: p.hoursBooked ?? null,
      participantEmails: p.participantEmails ?? [],
      initialStatus: "PAYMENT_PENDING",
    });
    return [session];
  }

  // TUTOR_BOOKING: one or more programme 1-on-1 sessions, tutor locked. Create bare
  // PAYMENT_PENDING rows (the tutor + hours live on the row; the enrollment is created on
  // payment success). The tutor's availability hold already guards the time pre-checkout.
  const p = intent.payload;
  return prisma.$transaction(
    p.sessions.map((s) =>
      prisma.session.create({
        data: {
          userId: payment.userId,
          preferredTutorId: p.tutorId,
          // Assign the tutor now so the PAYMENT_PENDING session holds the tutor's slot
          // (availability + booked-slots conflict checks key on tutorId; programme
          // bookings have no slotId). The tutor's session lists exclude PAYMENT_PENDING,
          // so this stays invisible to them until payment succeeds.
          tutorId: p.tutorId,
          programmeId: p.programmeId,
          sessionType: "ONE_ON_ONE",
          sessionCategory: "PROGRAM",
          preferredDate: new Date(s.date),
          preferredTime: s.startTime,
          hoursBooked: s.hours,
          status: "PAYMENT_PENDING",
          notes: p.notes ?? null,
          paymentId: payment.id,
        },
      })
    )
  );
}

// ── Transition on payment success ────────────────────────────────────────────────────
/**
 * Called once the payment is APPROVED. Transitions the pre-created PAYMENT_PENDING session(s)
 * into the normal post-payment lifecycle and creates the programme enrollment. Idempotent:
 * if the sessions are already transitioned (no PAYMENT_PENDING rows remain), it's a no-op.
 */
export async function confirmPaidSession(paymentId: string): Promise<void> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId, ...notDeleted } });
  if (!payment || payment.status !== "APPROVED") return;

  const sessions = await prisma.session.findMany({
    where: { paymentId, status: "PAYMENT_PENDING", ...notDeleted },
  });

  for (const session of sessions) {
    // PROGRAM sessions skip the admin step and go straight to the tutor (tutor was picked
    // at booking); GENERAL (consultation) sessions wait for an admin to assign a tutor.
    const isProgram = session.sessionCategory !== "GENERAL";

    let enrollmentId = session.liveSessionEnrollmentId;
    if (isProgram && session.programmeId && session.hoursBooked) {
      enrollmentId = await reserveEnrollmentForSession(session);
    }

    await prisma.session.update({
      where: { id: session.id },
      data: {
        status: isProgram ? "TUTOR_REVIEW" : "PENDING",
        liveSessionEnrollmentId: enrollmentId,
        ...(isProgram && session.preferredTutorId ? { tutorId: session.preferredTutorId } : {}),
      },
    });

    if (isProgram && session.preferredTutorId) {
      createNotification(
        session.preferredTutorId,
        "SESSION_TUTOR_REVIEW",
        "New Session for Review",
        "A new session request needs your approval.",
        { sessionId: session.id }
      ).catch((err) => console.error("[fulfillment] tutor notification failed:", err));
    } else {
      createAdminNotifications(
        "NEW_SESSION_REQUEST",
        "New Session Request",
        `A new ${session.sessionType === "ONE_ON_ONE" ? "1-on-1" : "group"} session has been requested.`,
        { sessionId: session.id, userId: payment.userId }
      ).catch((err) => console.error("[fulfillment] admin notification failed:", err));
    }

    publishEvent("session.requested", { sessionId: session.id, userId: payment.userId }).catch(
      (err) => console.error("[fulfillment] session.requested publish failed:", err)
    );
  }
}

// ── Cancel on payment failure / expiry ────────────────────────────────────────────────
/** Soft-delete the PAYMENT_PENDING session(s) for a payment, freeing the slot. */
export async function cancelPendingSessions(paymentId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { paymentId, status: "PAYMENT_PENDING", ...notDeleted },
    data: {
      status: "CANCELLED",
      deletedAt: new Date(),
      cancellationReason: "Payment was not completed",
    },
  });
}

/** Resolve/create the programme enrollment for a confirmed session and reserve its hours. */
async function reserveEnrollmentForSession(session: Session): Promise<string> {
  const programme = await prisma.programme.findUnique({
    where: { id: session.programmeId! },
    select: { sessionTimePeriod: true, liveSessionDurationHours: true, deliveryPricing: true },
  });

  let totalHours: number;
  if (session.sessionType === "GROUP") {
    const pricing = (programme?.deliveryPricing ?? {}) as Record<string, number>;
    totalHours = pricing["group-live-hours"] ?? session.hoursBooked!;
  } else {
    totalHours = programme?.liveSessionDurationHours ?? programme?.sessionTimePeriod ?? 0;
  }

  const enrollment = await getOrCreateEnrollment(
    session.userId,
    session.programmeId!,
    totalHours,
    session.preferredTutorId ?? null,
    session.sessionType
  );
  const updated = await addBookedHours(enrollment.id, session.hoursBooked!);
  return updated.id;
}
