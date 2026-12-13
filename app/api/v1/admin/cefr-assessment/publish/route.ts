import type { CefrAssessmentQuestionAdminDraft } from '@/types'
import { z } from 'zod'

import * as cefrDb from '@/services/cefr-assessment-db.service'

import { errorResponse, successResponse } from '@/lib/api/api-response'
import { ErrorCode } from '@/lib/api/error-codes'
import { withErrorHandler } from '@/lib/api/with-error-handler'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { withAuth } from '@/lib/middleware/auth'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { prisma } from '@/lib/prisma'

const ASSESSMENT_PROGRAMME_SLUG = 'languagecert-general-selt-languagecert-general'

const questionSchema = z.object({
  question: z.string().min(5),
  options: z.array(z.string()).length(4),
  correct_answer: z.string().min(1),
  cefr_level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
  weightage: z.number().int().min(1).max(10),
})

const schema = z.object({
  assessmentLabel: z.string().min(1).max(120),
  questions: z.array(questionSchema).length(20),
})

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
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

        const programme = await prisma.programme.findUnique({
          where: { slug: ASSESSMENT_PROGRAMME_SLUG },
          select: { id: true },
        })

        if (!programme) {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            'Programme not found',
            `Programme with slug "${ASSESSMENT_PROGRAMME_SLUG}" does not exist`,
            404,
          )
        }

        await cefrDb.publishAssessment({
          assessmentLabel: parsed.data.assessmentLabel,
          programmeId: programme.id,
          questions: parsed.data.questions as CefrAssessmentQuestionAdminDraft[],
        })

        return successResponse({ ok: true })
      },
      { permission: PERMISSIONS.ASSESSMENT_MANAGE },
    ),
  ),
)
