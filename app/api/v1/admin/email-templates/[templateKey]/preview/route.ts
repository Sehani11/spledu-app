import { withErrorHandler } from "@/lib/api/with-error-handler";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { errorResponse, successResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { DB_ROLES } from "@/lib/constants/permissions";
import { getTemplatePreviewHtml } from "@/services/email-template.service";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, context) => {
        const { templateKey } = await context.params;
        const html = getTemplatePreviewHtml(templateKey);

        if (!html) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            `Template "${templateKey}" not found`,
            "The requested email template was not found.",
            404
          );
        }

        return successResponse({ templateKey, html });
      },
      { roles: [DB_ROLES.ADMIN] }
    )
  )
);
