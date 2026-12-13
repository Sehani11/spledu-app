import { withErrorHandler } from '@/lib/api/with-error-handler'
import { successResponse } from '@/lib/api/api-response'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { withAuth } from '@/lib/middleware/auth'
import { PERMISSIONS } from '@/lib/constants/permissions'

import * as cefrDb from '@/services/cefr-assessment-db.service'

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(async () => {
      const active = await cefrDb.getActiveAssessmentQuestions()
      const label = active[0]?.assessment_label ?? null
      return successResponse({
        exists: active.length > 0,
        count: active.length,
        assessmentLabel: label,
      })
    }, { permission: PERMISSIONS.ASSESSMENT_MANAGE }),
  ),
)

