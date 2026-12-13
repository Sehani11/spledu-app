import * as cefrDb from '@/services/cefr-assessment-db.service'

import { successResponse } from '@/lib/api/api-response'
import { withErrorHandler } from '@/lib/api/with-error-handler'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { withAuth } from '@/lib/middleware/auth'
import { withRateLimit } from '@/lib/middleware/rate-limiter'

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const { searchParams } = new URL(request.url)
        const page = parseInt(searchParams.get('page') ?? '1', 10) || 1
        const pageSize = parseInt(searchParams.get('pageSize') ?? '10', 10) || 10

        const result = await cefrDb.getAssessmentResults(page, pageSize)
        return successResponse(result)
      },
      { permission: PERMISSIONS.ASSESSMENT_MANAGE },
    ),
  ),
)
