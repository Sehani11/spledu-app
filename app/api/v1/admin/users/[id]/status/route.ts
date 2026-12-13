import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { ErrorCode } from "@/lib/api/error-codes";
import { prisma } from "@/lib/prisma";
import { getUserByIdIncludingDeleted } from "@/services/user.service";
import type { NextRequest } from "next/server";

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request: NextRequest, context) => {
        const { id } = await context.params;

        const user = await getUserByIdIncludingDeleted(id);
        if (!user) {
          return errorResponse(ErrorCode.NOT_FOUND, "User not found", "User not found.", 404);
        }

        const newIsActive = !user.isActive;
        await prisma.user.update({ where: { id }, data: { isActive: newIsActive } });

        return successResponse({ status: newIsActive ? "active" : "deactivated" });
      },
      { permission: PERMISSIONS.USER_UPDATE }
    )
  )
);
