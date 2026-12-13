import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";

import {
  sendWelcomeEmail,
  sendPaymentSubmittedAdminEmail,
  sendPaymentApprovedEmail,
  sendPaymentRejectedEmail,
  sendSessionRequestedAdminEmail,
  sendSessionApprovedEmail,
  sendGroupSessionInviteEmail,
  sendSessionRejectedEmail,
  sendSessionRescheduledEmail,
  sendSessionCancelledEmail,
  sendSessionReminder24hEmail,
  sendSessionReminder1hEmail,
} from "@/services/email.service";
import { getPaymentById } from "@/services/payment.service";
import { getSessionById } from "@/services/session.service";
import { prisma } from "@/lib/prisma";
import {
  formatSessionDateLong,
  formatSessionTime,
} from "@/lib/utils/tz";

interface QStashEventBody {
  eventType: string;
  payload: Record<string, string>;
}

async function handler(request: Request) {
  const { eventType, payload } = (await request.json()) as QStashEventBody;

  try {
    switch (eventType) {
      case "user.registered":
        // Verification email is sent by Supabase via custom SMTP (Option A).
        // This event is acknowledged for future extensibility (e.g., analytics).
        break;

      case "user.verified":
        await sendWelcomeEmail(payload.email, payload.fullName);
        break;

      case "payment.submitted": {
        const payment = await getPaymentById(payload.paymentId);
        if (payment) {
          await sendPaymentSubmittedAdminEmail(
            payment.user.fullName || payment.user.email,
            payment.programme?.title ?? "Consultation Session",
            payment.amount
          );
        }
        break;
      }

      case "payment.approved": {
        const approvedPayment = await getPaymentById(payload.paymentId);
        if (approvedPayment) {
          await sendPaymentApprovedEmail(
            approvedPayment.user.email,
            approvedPayment.user.fullName || approvedPayment.user.email,
            approvedPayment.programme?.title ?? "Consultation Session",
            approvedPayment.amount
          );
        }
        break;
      }

      case "payment.rejected": {
        const rejectedPayment = await getPaymentById(payload.paymentId);
        if (rejectedPayment) {
          await sendPaymentRejectedEmail(
            rejectedPayment.user.email,
            rejectedPayment.user.fullName || rejectedPayment.user.email,
            rejectedPayment.programme?.title ?? "Consultation Session",
            rejectedPayment.amount,
            rejectedPayment.rejectionReason || "No reason provided"
          );
        }
        break;
      }

      case "session.requested": {
        const session = await getSessionById(payload.sessionId);
        if (session) {
          await sendSessionRequestedAdminEmail(
            session.user.fullName || session.user.email,
            session.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group",
            formatSessionDateLong(session.preferredDate),
            formatSessionTime(session.preferredTime),
            session.notes
          );
        }
        break;
      }

      case "session.approved": {
        const approvedSession = await getSessionById(payload.sessionId);
        if (approvedSession) {
          if (!approvedSession.videoLink) {
            console.error(
              `Session ${payload.sessionId} approved but has no video link — skipping email`
            );
            break;
          }
          const sessionDate = formatSessionDateLong(approvedSession.preferredDate);
          const sessionTime = formatSessionTime(approvedSession.preferredTime);
          const sessionLabel = approvedSession.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group";

          await sendSessionApprovedEmail(
            approvedSession.user.email,
            approvedSession.user.fullName || approvedSession.user.email,
            sessionDate,
            sessionTime,
            sessionLabel,
            approvedSession.videoLink
          );

          // For GROUP sessions, also send invite emails to all participants
          if (
            approvedSession.sessionType === "GROUP" &&
            Array.isArray(approvedSession.participantEmails) &&
            approvedSession.participantEmails.length > 0
          ) {
            const programmeName = approvedSession.programme?.title ?? null;
            await Promise.allSettled(
              approvedSession.participantEmails.map((email: string) =>
                sendGroupSessionInviteEmail(
                  email,
                  sessionDate,
                  sessionTime,
                  approvedSession.videoLink!,
                  programmeName
                ).catch((err) =>
                  console.error(`[session.approved] Failed to send invite to ${email}:`, err)
                )
              )
            );
          }
        }
        break;
      }

      case "session.rejected": {
        const rejectedSession = await getSessionById(payload.sessionId);
        if (rejectedSession) {
          await sendSessionRejectedEmail(
            rejectedSession.user.email,
            rejectedSession.user.fullName || rejectedSession.user.email,
            formatSessionDateLong(rejectedSession.preferredDate),
            formatSessionTime(rejectedSession.preferredTime),
            rejectedSession.rejectionReason || "No reason provided"
          );
        }
        break;
      }

      case "session.rescheduled": {
        const rescheduledSession = await getSessionById(payload.sessionId);
        if (rescheduledSession) {
          if (!rescheduledSession.videoLink) break;
          await sendSessionRescheduledEmail(
            rescheduledSession.user.email,
            rescheduledSession.user.fullName || rescheduledSession.user.email,
            formatSessionDateLong(rescheduledSession.preferredDate),
            formatSessionTime(rescheduledSession.preferredTime),
            rescheduledSession.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group",
            rescheduledSession.videoLink
          );
        }
        break;
      }

      case "session.cancelled": {
        const cancelledSession = await getSessionById(payload.sessionId);
        if (cancelledSession) {
          await sendSessionCancelledEmail(
            cancelledSession.user.email,
            cancelledSession.user.fullName || cancelledSession.user.email,
            formatSessionDateLong(cancelledSession.preferredDate),
            formatSessionTime(cancelledSession.preferredTime),
            cancelledSession.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group",
            payload.cancellationReason || undefined
          );
        }
        break;
      }

      case "session.reminder": {
        const reminderSession = await getSessionById(payload.sessionId);

        if (!reminderSession) {
          console.log(
            `Skipping reminder for session ${payload.sessionId} — session not found`
          );
          return Response.json({ success: true, skipped: true });
        }

        if (reminderSession.status !== "APPROVED") {
          console.log(
            `Skipping reminder for session ${payload.sessionId} — status is ${reminderSession.status}`
          );
          return Response.json({ success: true, skipped: true });
        }

        if (!reminderSession.videoLink) {
          console.error(
            `Session ${payload.sessionId} has no video link — skipping reminder`
          );
          return Response.json({ success: true, skipped: true });
        }

        const reminderType = payload.reminderType;
        if (reminderType !== "24h" && reminderType !== "1h") {
          console.error(
            `Invalid reminderType "${reminderType}" for session ${payload.sessionId}`
          );
          return Response.json({ success: true, skipped: true });
        }

        const formattedDate = formatSessionDateLong(reminderSession.preferredDate);
        const formattedTime = formatSessionTime(reminderSession.preferredTime);
        const sessionTypeName =
          reminderSession.sessionType === "ONE_ON_ONE" ? "1-on-1" : "Group";
        const sendFn =
          reminderType === "24h"
            ? sendSessionReminder24hEmail
            : sendSessionReminder1hEmail;

        // Send learner reminder
        try {
          await sendFn(
            reminderSession.user.email,
            reminderSession.user.fullName || reminderSession.user.email,
            formattedDate,
            formattedTime,
            sessionTypeName,
            reminderSession.videoLink,
            true
          );
        } catch (err) {
          console.error(
            `Failed to send ${reminderType} learner reminder for session ${payload.sessionId}:`,
            err
          );
        }

        // Send tutor reminder (if tutor assigned)
        if (reminderSession.tutor) {
          try {
            await sendFn(
              reminderSession.tutor.email,
              reminderSession.tutor.fullName || reminderSession.tutor.email,
              formattedDate,
              formattedTime,
              sessionTypeName,
              reminderSession.videoLink,
              false,
              reminderSession.user.fullName || reminderSession.user.email,
              reminderSession.notes
            );
          } catch (err) {
            console.error(
              `Failed to send ${reminderType} tutor reminder for session ${payload.sessionId}:`,
              err
            );
          }
        }
        break;
      }

      case "slot.temporary-booking.expired": {
        const { temporaryBookingId } = payload;
        if (temporaryBookingId) {
          await prisma.slotTemporaryBooking
            .delete({ where: { id: temporaryBookingId } })
            .catch(() => {}); // already deleted (slot was booked or released) — safe to ignore
        }
        break;
      }

      case "tutor-availability.hold.expired": {
        const { holdId } = payload;
        if (holdId) {
          await prisma.tutorAvailabilityHold
            .delete({ where: { id: holdId } })
            .catch(() => {}); // already deleted (session was submitted or hold was released) — safe to ignore
        }
        break;
      }

      default:
        console.warn(`Unknown event type: ${eventType}`);
        return Response.json({ success: true, skipped: true });
    }
  } catch (error) {
    console.error(`Failed to handle event ${eventType}:`, error);
    return Response.json(
      {
        error: {
          code: "EVENT_HANDLER_FAILED",
          message: `Failed to process ${eventType}`,
          userMessage: "An internal error occurred while processing this event.",
          status: 500,
        },
      },
      { status: 500 }
    );
  }

  return Response.json({ success: true });
}

export const POST = verifySignatureAppRouter(handler);
