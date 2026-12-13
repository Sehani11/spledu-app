import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { updateUser, formatUserResponse } from "@/services/user.service";
import {
  uploadProfilePhoto,
  deleteProfilePhoto,
  validateImageFile,
} from "@/services/storage.service";

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(async (request, _context, user) => {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          "No file provided",
          "Please select a photo to upload.",
          400
        );
      }

      const validation = validateImageFile(file.type, file.size);
      if (!validation.valid) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          validation.error,
          validation.error,
          400
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const { url } = await uploadProfilePhoto(user.id, buffer, file.type);

      const updated = await updateUser(user.id, { profilePhotoUrl: url });

      return successResponse(formatUserResponse(updated));
    })
  )
);

export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(async (_request, _context, user) => {
      await deleteProfilePhoto(user.id);
      const updated = await updateUser(user.id, { profilePhotoUrl: null });

      return successResponse(formatUserResponse(updated));
    })
  )
);
