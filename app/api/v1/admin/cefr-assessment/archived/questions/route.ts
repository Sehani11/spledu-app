import { NextRequest } from 'next/server'

import * as cefrDb from '@/services/cefr-assessment-db.service'

import { errorResponse, successResponse } from '@/lib/api/api-response'
import { ErrorCode } from '@/lib/api/error-codes'
import { withErrorHandler } from '@/lib/api/with-error-handler'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { withAuth } from '@/lib/middleware/auth'
import { withRateLimit } from '@/lib/middleware/rate-limiter'

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request: NextRequest) => {
        const label = request.nextUrl.searchParams.get('label')
        if (!label) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            'Missing label',
            'Query parameter "label" is required',
            400,
          )
        }

        const questions = await cefrDb.getArchivedAssessmentQuestions(label)
        return successResponse(questions)
      },
      { permission: PERMISSIONS.ASSESSMENT_MANAGE },
    ),
  ),
)
