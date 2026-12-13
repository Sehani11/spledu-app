import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getEnrollmentsForLearner } from "@/services/enrollment.service";
import { prisma } from "@/lib/prisma";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, _context, user) => {
        const enrollments = await getEnrollmentsForLearner(user.id);

        // Self-heal: fix totalHours = 0, and always recompute hoursRemaining from
        // totalHours - hoursBooked to correct any drift between the two stored values.
        const healed = await Promise.all(
          enrollments.map(async (enrollment) => {
            let { totalHours, hoursBooked, hoursRemaining } = enrollment;

            if (totalHours === 0) {
              const effectiveHours =
                enrollment.programme.liveSessionDurationHours ??
                enrollment.programme.sessionTimePeriod ??
                0;
              if (effectiveHours > 0) totalHours = effectiveHours;
            }

            const correctRemaining = Math.max(0, totalHours - hoursBooked);
            const hasDrift =
              totalHours !== enrollment.totalHours || correctRemaining !== hoursRemaining;

            if (!hasDrift) return enrollment;

            await prisma.liveSessionEnrollment.update({
              where: { id: enrollment.id },
              data: { totalHours, hoursRemaining: correctRemaining },
            });
            return { ...enrollment, totalHours, hoursRemaining: correctRemaining };
          })
        );

        // Hide course cards for any programme the learner has been refunded on —
        // they are blocked from booking that course again.
        const refundedPayments = await prisma.payment.findMany({
          where: {
            userId: user.id,
            status: "REFUNDED",
            programmeId: { not: null },
          },
          select: { programmeId: true },
        });
        const refundedIds = new Set(
          refundedPayments.map((p) => p.programmeId).filter(Boolean)
        );

        const active = healed.filter((e) => !refundedIds.has(e.programmeId));

        return successResponse({ enrollments: active });
      },
      { permission: PERMISSIONS.ENROLLMENT_VIEW_OWN }
    )
  )
);
