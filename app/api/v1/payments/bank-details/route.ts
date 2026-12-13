import { withErrorHandler } from "@/lib/api/with-error-handler";
import { successResponse, errorResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { getActiveBankDetails, upsertBankDetails } from "@/services/payment.service";
import { bankDetailsSchema } from "@/lib/validations/payment";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(async (request) => {
      const { searchParams } = new URL(request.url);
      const country = searchParams.get("country") || undefined;
      const bankDetails = await getActiveBankDetails(country);
      return successResponse(bankDetails);
    })
  )
);

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(async (request) => {
      const body = await request.json();
      const parsed = bankDetailsSchema.safeParse(body);

      if (!parsed.success) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          parsed.error.message,
          "Please check your input and try again.",
          400
        );
      }

      const bankDetails = await upsertBankDetails(parsed.data);
      return successResponse(bankDetails, 201);
    }, { permission: PERMISSIONS.PAYMENT_MANAGE })
  )
);
