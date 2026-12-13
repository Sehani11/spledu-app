import { z } from 'zod'

import * as cefrDb from '@/services/cefr-assessment-db.service'
import {
  bandScoreForLevel,
  calculateWeightedScore,
  mapScoreToCefrLevel,
} from '@/services/cefr-assessment-scoring.service'
import { getBySlug } from '@/services/programme.service'

import { errorResponse, successResponse } from '@/lib/api/api-response'
import { ErrorCode } from '@/lib/api/error-codes'
import { withErrorHandler } from '@/lib/api/with-error-handler'
import { withRateLimit } from '@/lib/middleware/rate-limiter'

const submitSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0).max(3)),
  email: z.union([z.literal('Anonymous'), z.string().email()]),
})

export const POST = withErrorHandler(
  withRateLimit(async (request) => {
    const body = await request.json()
    const parsed = submitSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse(
        ErrorCode.VALIDATION_ERROR,
        'Validation failed',
        parsed.error.errors[0]?.message ?? 'Invalid input',
        400,
      )
    }

    const questions = await cefrDb.getActiveAssessmentQuestions()
    if (questions.length !== 20) {
      return errorResponse(
        ErrorCode.NOT_FOUND,
        'Assessment not available',
        'No assessment available right now. Please check back later.',
        404,
      )
    }

    const { correctCount, percentage } = calculateWeightedScore(questions, parsed.data.answers)
    const detectedLevel = mapScoreToCefrLevel(percentage)

    const levelToProgramme: Record<string, string> = {
      A1: 'general-english',
      A2: 'general-english',
      B1: 'business-english',
      B2: 'ielts-preparation',
      C1: 'academic-writing-eap',
      C2: 'corporate-communication',
    }

    const recommendedProgramme = await getBySlug(levelToProgramme[detectedLevel]).catch(() => null)

    // Save result to DB (fire-and-forget, don't block the response)
    const assessmentLabel = questions[0]?.assessment_label ?? 'unknown'
    const answersArray = Object.entries(parsed.data.answers).map(([questionId, answer]) => ({
      questionId,
      answer,
    }))

    cefrDb
      .saveAssessmentResult({
        email: parsed.data.email,
        cefrLevel: detectedLevel,
        score: percentage,
        assessmentLabel,
        answers: answersArray,
      })
      .catch(() => {
        // Silently ignore save failures — assessment result is still returned to the user
      })

    return successResponse({
      cefrLevel: detectedLevel,
      bandScore: bandScoreForLevel(detectedLevel),
      correctAnswers: correctCount,
      totalQuestions: questions.length,
      recommendedProgramme,
    })
  }),
)
