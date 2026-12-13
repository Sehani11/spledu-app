import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  restoreUser,
  restoreProgramme,
  hardDeleteUser,
  hardDeleteProgramme,
} from "@/lib/soft-delete";

const ALLOWED_RESOURCES = ["users", "programmes"] as const;
type Resource = (typeof ALLOWED_RESOURCES)[number];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidResource(value: string): value is Resource {
  return ALLOWED_RESOURCES.includes(value as Resource);
}

function assertNever(value: never): never {
  throw new Error(`Unhandled resource: ${value}`);
}

/**
 * PATCH /api/v1/admin/deleted/[resource]/[id]
 * Restore a soft-deleted record.
 * Restricted to ADMIN with SOFT_DELETE_RESTORE permission.
 */
export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, { params }) => {
        const { resource, id } = await params;

        if (!isValidResource(resource)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            `Invalid resource: ${resource}`,
            `Resource must be one of: ${ALLOWED_RESOURCES.join(", ")}`,
            400
          );
        }

        if (!UUID_REGEX.test(id)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid ID format",
            "Please provide a valid record ID.",
            400
          );
        }

        try {
          switch (resource) {
            case "users": {
              const record = await restoreUser(id);
              return successResponse(record);
            }
            case "programmes": {
              const record = await restoreProgramme(id);
              return successResponse(record);
            }
            default:
              return assertNever(resource);
          }
        } catch (err) {
          if (err && typeof err === "object" && "code" in err && err.code === "P2025") {
            return errorResponse(ErrorCode.NOT_FOUND, "Record not found", "The record could not be found.", 404);
          }
          throw err;
        }
      },
      { permission: PERMISSIONS.SOFT_DELETE_RESTORE }
    )
  )
);

/**
 * DELETE /api/v1/admin/deleted/[resource]/[id]
 * Permanently delete a soft-deleted record. This action is irreversible.
 * Only records that are already soft-deleted can be hard-deleted.
 * Restricted to ADMIN with SOFT_DELETE_HARD_DELETE permission.
 */
export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, { params }) => {
        const { resource, id } = await params;

        if (!isValidResource(resource)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            `Invalid resource: ${resource}`,
            `Resource must be one of: ${ALLOWED_RESOURCES.join(", ")}`,
            400
          );
        }

        if (!UUID_REGEX.test(id)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid ID format",
            "Please provide a valid record ID.",
            400
          );
        }

        try {
          switch (resource) {
            case "users": {
              await hardDeleteUser(id);
              return successResponse({ deleted: true });
            }
            case "programmes": {
              await hardDeleteProgramme(id);
              return successResponse({ deleted: true });
            }
            default:
              return assertNever(resource);
          }
        } catch (err) {
          if (err instanceof Error && err.message.startsWith("Cannot hard-delete")) {
            return errorResponse(ErrorCode.VALIDATION_ERROR, err.message, err.message, 400);
          }
          if (err && typeof err === "object" && "code" in err && err.code === "P2025") {
            return errorResponse(ErrorCode.NOT_FOUND, "Record not found", "The record could not be found.", 404);
          }
          throw err;
        }
      },
      { permission: PERMISSIONS.SOFT_DELETE_HARD_DELETE }
    )
  )
);
