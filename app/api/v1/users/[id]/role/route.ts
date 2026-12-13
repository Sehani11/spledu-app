import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS, DB_ROLE_TO_UI_ROLE } from "@/lib/constants/permissions";
import { ErrorCode } from "@/lib/api/error-codes";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateUserByAdmin, getUserById } from "@/services/user.service";
import type { UserRole } from "@/lib/generated/prisma/client";
import { z } from "zod";

const changeRoleSchema = z.object({
  role: z.enum(["LEARNER", "TUTOR", "ADMIN"], {
    errorMap: () => ({ message: "Role must be LEARNER, TUTOR, or ADMIN" }),
  }),
});

const uuidSchema = z.string().uuid();

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, context) => {
        const { id } = await (context as { params: Promise<{ id: string }> }).params;

        if (!uuidSchema.safeParse(id).success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "Invalid user ID",
            "User not found.",
            400
          );
        }

        const body = await request.json();
        const parsed = changeRoleSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.issues.map((i) => i.message).join(", "),
            "Role must be LEARNER, TUTOR, or ADMIN.",
            400
          );
        }

        const newRole = parsed.data.role as UserRole;

        // Verify user exists in DB
        const existing = await getUserById(id);
        if (!existing) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "User not found",
            "This user does not exist.",
            404
          );
        }

        // Update role in Prisma DB
        const user = await updateUserByAdmin(id, { role: newRole });

        // Sync role to Supabase Auth metadata so JWT stays in sync
        // Use authId (Supabase UUID) — NOT the DB primary key
        const adminClient = createAdminClient();
        const { error: supabaseError } = user.authId
          ? await adminClient.auth.admin.updateUserById(user.authId, {
              user_metadata: { role: newRole },
            })
          : { error: new Error("User has no authId — cannot sync to Supabase Auth") };

        if (supabaseError) {
          console.error(
            `[role-change] Supabase metadata sync failed for user ${id}:`,
            supabaseError.message
          );
        }

        return successResponse({
          id: user.id,
          email: user.email,
          role: newRole,
          uiRole: DB_ROLE_TO_UI_ROLE[newRole],
          supabaseSynced: !supabaseError,
          supabaseError: supabaseError?.message ?? null,
        });
      },
      { permission: PERMISSIONS.USER_UPDATE }
    )
  )
);
