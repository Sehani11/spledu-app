import { withErrorHandler } from '@/lib/api/with-error-handler'
import { successResponse, errorResponse } from '@/lib/api/api-response'
import { ErrorCode } from '@/lib/api/error-codes'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { withAuth } from '@/lib/middleware/auth'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { validateImageFile, uploadProgrammeBanner } from '@/services/storage.service'

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const formData = await request.formData()
        const file = formData.get('file') as File | null

        if (!file) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, 'No file provided', 'Please select an image to upload.', 400)
        }

        const validation = validateImageFile(file.type, file.size)
        if (!validation.valid) {
          return errorResponse(ErrorCode.VALIDATION_ERROR, validation.error, validation.error, 400)
        }

        const buffer = Buffer.from(await file.arrayBuffer())
        const { url } = await uploadProgrammeBanner(buffer, file.type, file.name)

        return successResponse({ url })
      },
      { permission: PERMISSIONS.PROGRAMME_CREATE },
    ),
  ),
)
