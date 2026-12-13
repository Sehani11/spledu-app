import { z } from 'zod'

import { withErrorHandler } from '@/lib/api/with-error-handler'
import { errorResponse, successResponse } from '@/lib/api/api-response'
import { ErrorCode } from '@/lib/api/error-codes'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { withAuth } from '@/lib/middleware/auth'
import { PERMISSIONS } from '@/lib/constants/permissions'

import type { CefrLevel } from '@/types'
import * as generator from '@/services/cefr-assessment-generator.service'

const schema = z.object({
  level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
  alreadyApproved: z.array(z.string()).optional(),
})

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(async (request) => {
      const body = await request.json()
      const parsed = schema.safeParse(body)
      if (!parsed.success) {
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          'Validation failed',
          parsed.error.errors[0]?.message ?? 'Invalid input',
          400,
        )
      }

      const question = await generator.generateReplacementForLevel(
        parsed.data.level as CefrLevel,
        parsed.data.alreadyApproved ?? [],
      )

      return successResponse(question)
    }, { permission: PERMISSIONS.ASSESSMENT_MANAGE }),
  ),
)

