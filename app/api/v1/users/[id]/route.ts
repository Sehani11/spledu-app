import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS, UI_ROLES, DB_ROLES, DB_ROLE_TO_UI_ROLE } from "@/lib/constants/permissions";
import { ErrorCode } from "@/lib/api/error-codes";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateUserByAdmin, getUserById } from "@/services/user.service";
import type { UserRole } from "@/lib/generated/prisma/client";
import type { NextRequest } from "next/server";

const UI_ROLE_TO_DB_ROLE: Record<string, UserRole> = {
  [UI_ROLES.ADMIN]: DB_ROLES.ADMIN as UserRole,
  [UI_ROLES.TUTOR]: DB_ROLES.TUTOR as UserRole,
  [UI_ROLES.LEARNER]: DB_ROLES.LEARNER as UserRole,
};

export const GET = withErrorHandler(
  withAuth(
    async (_request: NextRequest, context) => {
      const { id } = await context.params;
      const user = await getUserById(id);
      if (!user) {
        return errorResponse(ErrorCode.NOT_FOUND, "User not found", "User not found.", 404);
      }
      return successResponse({
        id: user.id,
        name: user.fullName,
        email: user.email,
        phone: user.phone ?? null,
        countryCode: user.countryCode ?? null,
        profilePhotoUrl: user.profilePhotoUrl ?? null,
        role: DB_ROLE_TO_UI_ROLE[user.role],
        status: user.isActive ? "active" : "deactivated",
        joinedAt: user.createdAt.toISOString(),
      });
    },
    { permission: PERMISSIONS.USER_LIST }
  )
);

export const PATCH = withErrorHandler(
  withAuth(
    async (request: NextRequest, context) => {
      const { id } = await context.params;
      const body = await request.json();

      const updates: { fullName?: string; role?: UserRole } = {};
      if (body.name) updates.fullName = body.name;
      if (body.role) {
        const dbRole = UI_ROLE_TO_DB_ROLE[body.role];
        if (!dbRole) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid role",
            "Role must be admin, tutor, or learner.",
            400
          );
        }
        updates.role = dbRole;
      }

      if (Object.keys(updates).length === 0) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          "No valid fields to update",
          "Provide at least one of: name, role.",
          400
        );
      }

      const user = await updateUserByAdmin(id, updates);

      // Sync changed fields to Supabase Auth user_metadata
      if (user.authId && (updates.role || updates.fullName)) {
        const adminClient = createAdminClient();
        const metadataUpdate: Record<string, string> = {};
        if (updates.role) metadataUpdate.role = updates.role;
        if (updates.fullName) metadataUpdate.full_name = updates.fullName;
        adminClient.auth.admin.updateUserById(user.authId, {
          user_metadata: metadataUpdate,
        }).catch((err) =>
          console.error("[user-update] Supabase metadata sync failed:", err)
        );
      }

      return successResponse({
        id: user.id,
        name: user.fullName,
        email: user.email,
        role: DB_ROLE_TO_UI_ROLE[user.role],
        joinedAt: user.createdAt.toISOString(),
      });
    },
    { permission: PERMISSIONS.USER_UPDATE }
  )
);
