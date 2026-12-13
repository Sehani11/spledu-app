import { errorResponse, successResponse } from '@/lib/api/api-response'
import { ErrorCode } from '@/lib/api/error-codes'
import { withErrorHandler } from '@/lib/api/with-error-handler'
import { withAuth } from '@/lib/middleware/auth'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { softDeleteProgramme } from '@/lib/soft-delete'
import * as programmeService from '@/services/programme.service'

export const GET = withErrorHandler(
  withRateLimit(async (_request, { params }) => {
    const { param } = await params

    // UUID → getById (admin use), otherwise → getBySlug (public use)
    if (programmeService.isUUID(param)) {
      const programme = await programmeService.getById(param)
      if (!programme) {
        return errorResponse(ErrorCode.NOT_FOUND, 'Programme not found', 'The requested programme could not be found.', 404)
      }
      return successResponse(programme)
    }

    const programme = await programmeService.getBySlug(param)
    if (!programme) {
      return errorResponse(ErrorCode.NOT_FOUND, 'Programme not found', 'The requested programme could not be found.', 404)
    }
    return successResponse(programme)
  }),
)

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, { params }) => {
        const { param } = await params

        if (!programmeService.isUUID(param)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            'Invalid programme ID format',
            'Please provide a valid programme ID.',
            400,
          )
        }

        const body = await request.json()

        try {
          const programme = await programmeService.update(param, body)
          return successResponse(programme)
        } catch (err) {
          if (err && typeof err === 'object' && 'code' in err && err.code === 'P2025') {
            return errorResponse(ErrorCode.NOT_FOUND, 'Programme not found', 'The programme could not be found.', 404)
          }
          if (err instanceof Error) {
            return errorResponse(ErrorCode.VALIDATION_ERROR, err.message, err.message, 400)
          }
          throw err
        }
      },
      { permission: PERMISSIONS.PROGRAMME_UPDATE },
    ),
  ),
)

/** Soft-delete a programme (sets deleted_at, does NOT physically remove the record) */
export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request, { params }) => {
        const { param } = await params

        if (!programmeService.isUUID(param)) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            'Invalid programme ID format',
            'Please provide a valid programme ID.',
            400,
          )
        }

        try {
          const programme = await softDeleteProgramme(param)
          return successResponse(programme)
        } catch (err) {
          if (err && typeof err === 'object' && 'code' in err && err.code === 'P2025') {
            return errorResponse(ErrorCode.NOT_FOUND, 'Programme not found', 'The programme could not be found.', 404)
          }
          throw err
        }
      },
      { permission: PERMISSIONS.PROGRAMME_DELETE },
    ),
  ),
)
