import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  createSessionRequest,
  getSessionsByUserId,
  getSessionsByTutorId,
} from "@/services/session.service";
import { getPaymentById } from "@/services/payment.service";
import { getEnrollmentByLearnerAndProgramme } from "@/services/enrollment.service";
import { DB_ROLES } from "@/lib/constants/permissions";
import { publishEvent } from "@/services/queue.service";
import { createAdminNotifications } from "@/services/notification.service";
import { sessionRequestSchema } from "@/lib/validations/session";
import { prisma } from "@/lib/prisma";
import { getCountryFromHeaders } from "@/lib/geo";
import { resolveCheckoutPrice } from "@/services/checkout-pricing.service";
import type { SessionStatus } from "@/lib/generated/prisma/client";

const VALID_STATUSES = ["PENDING", "TUTOR_REVIEW", "APPROVED", "REJECTED", "COMPLETED"];

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, user) => {
        const body = await request.json();
        const parsed = sessionRequestSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Please check your input and try again.",
            400
          );
        }

        // Course (PROGRAM) sessions require the learner to choose a tutor at booking time.
        // Consultations (GENERAL) are assigned by an admin, so they may have no preferred tutor.
        if (parsed.data.sessionCategory === "PROGRAM" && !parsed.data.preferredTutorId) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "A tutor must be selected for course sessions",
            "Please select a tutor before booking a course session.",
            400
          );
        }

        // Allow paymentId to be null when the learner already has a paid programme enrollment
        // (one-time payment model: first booking pays upfront, subsequent ones use remaining hours).
        let isGatewayApproved = false;
        // True when a returning programme learner books with remaining hours — skip admin, go to tutor
        let isPaidEnrollment = false;

        if (parsed.data.sessionCategory === "PROGRAM" && parsed.data.programmeId) {
          // Block booking if the learner has ever been refunded for this course.
          const refundedPayment = await prisma.payment.findFirst({
            where: {
              userId: user.id,
              programmeId: parsed.data.programmeId,
              status: "REFUNDED",
            },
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

          const activeTutorAssignments = await prisma.tutorProgrammeAssignment.count({
            where: {
              programmeId: parsed.data.programmeId,
              isActive: true,
              tutor: { deletedAt: null },
            },
          });

          if (activeTutorAssignments === 0) {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "No tutors assigned to course",
              "This course does not have any assigned tutors yet, so learners cannot book sessions for it right now.",
              400
            );
          }

          if (parsed.data.preferredTutorId) {
            const preferredTutorAssignment = await prisma.tutorProgrammeAssignment.findUnique({
              where: {
                tutorId_programmeId: {
                  tutorId: parsed.data.preferredTutorId,
                  programmeId: parsed.data.programmeId,
                },
              },
            });

            if (!preferredTutorAssignment?.isActive) {
              return errorResponse(
                ErrorCode.VALIDATION_ERROR,
                "Tutor not assigned to course",
                "The selected tutor is not assigned to this course.",
                400
              );
            }
          }
        }

        if (!parsed.data.paymentId) {
          // Must be a programme session with an existing paid enrollment
          if (
            parsed.data.sessionCategory !== "PROGRAM" ||
            !parsed.data.programmeId
          ) {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "Payment proof required",
              "You must complete a payment and upload your proof before requesting a session.",
              400
            );
          }

          const enrollment = await getEnrollmentByLearnerAndProgramme(
            user.id,
            parsed.data.programmeId,
            parsed.data.sessionType
          );

          if (!enrollment || enrollment.totalHours <= 0) {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "No paid enrollment found",
              "You must complete a payment before requesting a session for this programme.",
              400
            );
          }
          if (enrollment.hoursRemaining <= 0) {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "No hours remaining",
              "You have used all your available hours for this programme. Please contact us to extend.",
              400
            );
          }

          // Guard: the enrollment may have been created when the learner first booked
          // but then cancelled before admin approved their payment. Verify that at least
          // one APPROVED payment exists for this user + programme before skipping admin.
          const approvedPayment = await prisma.payment.findFirst({
            where: {
              userId: user.id,
              programmeId: parsed.data.programmeId,
              status: "APPROVED",
            },
            select: { id: true },
          });

          if (!approvedPayment) {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "Payment not yet approved",
              "Your payment has not been approved yet. Please wait for admin approval before booking another session.",
              400
            );
          }

          // Enrollment confirmed — admin already approved payment, go straight to tutor
          isPaidEnrollment = true;
        } else {
          const payment = await getPaymentById(parsed.data.paymentId);
          if (!payment || payment.userId !== user.id) {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "Invalid payment",
              "The provided payment could not be found.",
              400
            );
          }
          if (payment.status !== "SUBMITTED" && payment.status !== "APPROVED") {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "Payment proof not yet submitted",
              "Please upload your payment proof before requesting a session.",
              400
            );
          }

          const existingSessionsForPayment =
            parsed.data.sessionCategory === "GENERAL"
              ? await prisma.session.count({
                  where: {
                    paymentId: payment.id,
                    deletedAt: null,
                  },
                })
              : 0;

          if (
            parsed.data.sessionCategory === "GENERAL" &&
            existingSessionsForPayment > 0
          ) {
            return errorResponse(
              ErrorCode.VALIDATION_ERROR,
              "Payment already used",
              "This consultation payment has already been used for another session. Please make a new payment.",
              400
            );
          }

          // For GENERAL (consultation) sessions, a zero-amount payment is only valid
          // when the session is genuinely FREE. Resolve the price the same way checkout
          // does — region-aware (LK uses the LKR rate, everyone else GBP; the other
          // currency is ignored) — and reject a £0 payment only if the effective rate
          // is actually > 0. This blocks bypasses where the client sends a £0 payment
          // for a paid consultation, while allowing a real free session through.
          if (parsed.data.sessionCategory === "GENERAL" && payment.amount <= 0) {
            const country = getCountryFromHeaders(request.headers);
            const resolved = await resolveCheckoutPrice({
              kind: "GENERAL",
              sessionType: parsed.data.sessionType,
              hours: parsed.data.hoursBooked ?? 1,
              country,
            });

            if (resolved.amount > 0) {
              return errorResponse(
                ErrorCode.VALIDATION_ERROR,
                "Payment amount mismatch",
                "The consultation session requires payment. Please complete the payment process.",
                400
              );
            }
          }

          // For gateway (online) payments that are already APPROVED,
          // skip admin approval → go directly to TUTOR_REVIEW
          isGatewayApproved =
            payment.method === "PAYMENT_GATEWAY" && payment.status === "APPROVED";
        }

        // GENERAL (consultation) sessions always land on PENDING — admin must assign a tutor first.
        // Only PROGRAMME sessions skip admin when gateway payment is confirmed or enrollment is paid.
        const skipAdminStep =
          parsed.data.sessionCategory !== "GENERAL" && (isGatewayApproved || isPaidEnrollment);

        let session;
        try {
          session = await createSessionRequest(user.id, {
            sessionType: parsed.data.sessionType,
            preferredDate: new Date(parsed.data.preferredDate),
            preferredTime: parsed.data.preferredTime,
            notes: parsed.data.notes,
            slotId: parsed.data.slotId ?? null,
            paymentId: parsed.data.paymentId ?? null,
            programmeId: parsed.data.programmeId ?? null,
            preferredTutorId: parsed.data.preferredTutorId ?? null,
            sessionCategory: parsed.data.sessionCategory,
            hoursBooked: parsed.data.hoursBooked ?? null,
            participantEmails: parsed.data.participantEmails ?? [],
            initialStatus: skipAdminStep ? "TUTOR_REVIEW" : "PENDING",
          });
        } catch (err: unknown) {
          if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "SLOT_TAKEN") {
            return errorResponse(
              ErrorCode.CONFLICT,
              "Slot no longer available",
              "This time slot is no longer available. Please select another.",
              409
            );
          }
          throw err;
        }

        if (skipAdminStep && session.tutorId) {
          // Notify the tutor directly — no admin step needed
          const { createNotification } = await import(
            "@/services/notification.service"
          );
          createNotification(
            session.tutorId,
            "SESSION_TUTOR_REVIEW",
            "New Session for Review",
            `A new session request needs your approval.`,
            { sessionId: session.id }
          ).catch((err) =>
            console.error("Failed to create tutor notification:", err)
          );
        } else {
          // Notify admins for manual payment sessions (first-time bookings / consultation sessions)
          createAdminNotifications(
            "NEW_SESSION_REQUEST",
            "New Session Request",
            `A new ${parsed.data.sessionType === "ONE_ON_ONE" ? "1-on-1" : "group"} session has been requested for ${parsed.data.preferredDate}.`,
            { sessionId: session.id, userId: user.id }
          ).catch((err) =>
            console.error("Failed to create admin session notification:", err)
          );
        }

        // Publish async event — never blocks response
        publishEvent("session.requested", {
          sessionId: session.id,
          userId: user.id,
        }).catch((err) =>
          console.error("Failed to publish session.requested event:", err)
        );

        return successResponse(session, 201);
      },
      { permission: PERMISSIONS.SESSION_REQUEST }
    )
  )
);

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, _context, user) => {
        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");
        const rawPage = parseInt(searchParams.get("page") || "1", 10);
        const rawLimit = parseInt(searchParams.get("limit") || "20", 10);

        if (Number.isNaN(rawPage) || Number.isNaN(rawLimit)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid page or limit parameter",
            "Please provide valid page and limit values.",
            400
          );
        }

        const page = Math.max(rawPage, 1);
        const limit = Math.min(Math.max(rawLimit, 1), 100);

        const tabParam = searchParams.get("tab");
        const sortOrderParam = searchParams.get("sortOrder") as "asc" | "desc" | null;

        // PAYMENT_PENDING shows in the LEARNER's upcoming list as "Awaiting payment".
        // It's invisible to tutors here because such sessions have no assigned tutorId
        // yet (getSessionsByTutorId filters on tutorId).
        const UPCOMING_STATUSES: SessionStatus[] = ["PAYMENT_PENDING", "PENDING", "TUTOR_REVIEW", "APPROVED"];
        const PAST_STATUSES: SessionStatus[] = ["COMPLETED", "REJECTED", "CANCELLED"];

        const filters: {
          status?: SessionStatus;
          statusIn?: SessionStatus[];
          page: number;
          limit: number;
          sortOrder?: "asc" | "desc";
        } = { page, limit };

        if (sortOrderParam === "asc" || sortOrderParam === "desc") {
          filters.sortOrder = sortOrderParam;
        }

        if (tabParam === "upcoming") {
          filters.statusIn = UPCOMING_STATUSES;
        } else if (tabParam === "past") {
          filters.statusIn = PAST_STATUSES;
        } else if (statusParam && VALID_STATUSES.includes(statusParam)) {
          filters.status = statusParam as SessionStatus;
        }

        // Role-based branching: TUTOR sees assigned sessions, LEARNER sees own sessions
        const result =
          user.role === DB_ROLES.TUTOR
            ? await getSessionsByTutorId(user.id, filters)
            : await getSessionsByUserId(user.id, filters);

        const pageCount = Math.max(1, Math.ceil(result.total / result.limit));
        return successResponse(
          {
            sessions: result.sessions,
            pagination: {
              total: result.total,
              page: result.page,
              pageSize: result.limit,
              pageCount,
            },
          },
          200
        );
      },
      { permission: PERMISSIONS.SESSION_VIEW_OWN }
    )
  )
);
