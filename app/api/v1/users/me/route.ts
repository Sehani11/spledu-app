import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { getUserProfile, updateUser, formatUserResponse } from "@/services/user.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";

const updateProfileSchema = z
  .object({
    fullName: z.string().min(1).max(100).optional(),
    phone: z
      .string()
      .max(20)
      .regex(/^[+\d\s\-()]*$/, "Invalid phone number format")
      .optional()
      .nullable(),
  })
  .refine((data) => data.fullName !== undefined || data.phone !== undefined, {
    message: "At least one field must be provided",
  });

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(async (_request, _context, user) => {
      const profile = await getUserProfile(user.id);

      if (!profile) {
        return errorResponse(
          ErrorCode.NOT_FOUND,
          "User not found in database",
          "Your profile could not be found. Please contact support.",
          404
        );
      }

      return successResponse(profile);
    })
  )
);

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(async (request, _context, user) => {
      const body = await request.json();
      const parsed = updateProfileSchema.safeParse(body);

      if (!parsed.success) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          parsed.error.message,
          "Please check your input and try again.",
          400
        );
      }

      const updated = await updateUser(user.id, parsed.data);

      // Sync fullName to Supabase Auth user_metadata so the session reflects the change
      if (parsed.data.fullName && updated.authId) {
        const adminClient = createAdminClient();
        adminClient.auth.admin.updateUserById(updated.authId, {
          user_metadata: { full_name: parsed.data.fullName },
        }).catch((err) =>
          console.error("[profile-update] Supabase name sync failed:", err)
        );
      }

      return successResponse(formatUserResponse(updated));
    })
  )
);
