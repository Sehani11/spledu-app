import * as cefrDb from '@/services/cefr-assessment-db.service'

import { successResponse } from '@/lib/api/api-response'
import { withErrorHandler } from '@/lib/api/with-error-handler'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { withAuth } from '@/lib/middleware/auth'
import { withRateLimit } from '@/lib/middleware/rate-limiter'

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async () => {
        const questions = await cefrDb.getActiveAssessmentQuestions()
        return successResponse(questions)
      },
      { permission: PERMISSIONS.ASSESSMENT_MANAGE },
    ),
  ),
)
