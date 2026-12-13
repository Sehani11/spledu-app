import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { prisma } from "@/lib/prisma";

const ALLOWED_RESOURCES = ["users", "programmes"] as const;
type Resource = (typeof ALLOWED_RESOURCES)[number];

function isValidResource(value: string): value is Resource {
  return ALLOWED_RESOURCES.includes(value as Resource);
}

function assertNever(value: never): never {
  throw new Error(`Unhandled resource: ${value}`);
}

/**
 * GET /api/v1/admin/deleted/[resource]
 * List all soft-deleted records for a given resource.
 * Restricted to ADMIN with SOFT_DELETE_VIEW permission.
 */
export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, { params }) => {
        const { resource } = await params;

        if (!isValidResource(resource)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            `Invalid resource: ${resource}`,
            `Resource must be one of: ${ALLOWED_RESOURCES.join(", ")}`,
            400
          );
        }

        const deletedFilter = { deletedAt: { not: null } };

        switch (resource) {
          case "users": {
            const records = await prisma.user.findMany({
              where: deletedFilter,
              orderBy: { deletedAt: "desc" },
            });
            return successResponse(records);
          }
          case "programmes": {
            const records = await prisma.programme.findMany({
              where: deletedFilter,
              orderBy: { deletedAt: "desc" },
            });
            return successResponse(records);
          }
          default:
            return assertNever(resource);
        }
      },
      { permission: PERMISSIONS.SOFT_DELETE_VIEW }
    )
  )
);
