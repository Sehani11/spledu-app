import { withErrorHandler } from '@/lib/api/with-error-handler'
import { successResponse } from '@/lib/api/api-response'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { withAuth } from '@/lib/middleware/auth'
import { PERMISSIONS } from '@/lib/constants/permissions'

import * as cefrDb from '@/services/cefr-assessment-db.service'

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(async () => {
      await cefrDb.archiveCurrentAssessment()
      return successResponse({ ok: true })
    }, { permission: PERMISSIONS.ASSESSMENT_MANAGE }),
  ),
)

