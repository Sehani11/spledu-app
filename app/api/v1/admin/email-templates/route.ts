import { withErrorHandler } from "@/lib/api/with-error-handler";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { withAuth } from "@/lib/middleware/auth";
import { successResponse } from "@/lib/api/api-response";
import { DB_ROLES } from "@/lib/constants/permissions";
import { listEmailTemplates } from "@/services/email-template.service";

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async () => {
        const templates = listEmailTemplates();
        return successResponse({ templates });
      },
      { roles: [DB_ROLES.ADMIN] }
    )
  )
);
