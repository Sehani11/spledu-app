import { withErrorHandler } from '@/lib/api/with-error-handler'
import { successResponse } from '@/lib/api/api-response'
import { withRateLimit } from '@/lib/middleware/rate-limiter'

import * as cefrDb from '@/services/cefr-assessment-db.service'

export const GET = withErrorHandler(
  withRateLimit(async () => {
    const active = await cefrDb.getActiveAssessmentQuestions()
    const publicQuestions = active.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options,
    }))
    return successResponse(publicQuestions)
  }),
)

