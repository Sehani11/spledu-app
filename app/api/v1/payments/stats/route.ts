import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/prisma";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async () => {
        const grouped = await prisma.payment.groupBy({
          by: ["currency"],
          where: { status: "APPROVED", deletedAt: null },
          _sum: { amount: true },
        });

        const totalCount = await prisma.payment.count({
          where: { status: "APPROVED", deletedAt: null },
        });

        const revenues = grouped.reduce((acc, curr) => {
          acc[curr.currency] = curr._sum.amount ?? 0;
          return acc;
        }, {} as Record<string, number>);

        if (!revenues["GBP"]) revenues["GBP"] = 0;

        return successResponse({
          totalRevenue: revenues["GBP"],
          revenues,
          approvedCount: totalCount,
        });
      },
      { permission: PERMISSIONS.PAYMENT_MANAGE }
    )
  )
);
