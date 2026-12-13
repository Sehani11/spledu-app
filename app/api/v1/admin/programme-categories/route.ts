import { withErrorHandler } from '@/lib/api/with-error-handler'
import { successResponse, errorResponse } from '@/lib/api/api-response'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { withAuth } from '@/lib/middleware/auth'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { ErrorCode } from '@/lib/api/error-codes'
import * as categoryService from '@/services/category.service'

export const GET = withErrorHandler(
  withRateLimit(
    withAuth(
      async () => {
        const tree = await categoryService.getAdminTree()
        return successResponse(tree)
      },
      { permission: PERMISSIONS.PROGRAMME_LIST_ADMIN },
    ),
  ),
)

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const body = await request.json()
        const { title, heading, description, parentId, order } = body

        if (!title || typeof title !== 'string' || title.trim().length < 2) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            'Title required',
            'Category title must be at least 2 characters.',
            400,
          )
        }

        const category = await categoryService.create({
          title: title.trim(),
          heading: heading ? String(heading).trim() : null,
          description: description ? String(description).trim() : null,
          parentId: parentId ?? null,
          order: order ?? 0,
        })
        return successResponse(category, 201)
      },
      { permission: PERMISSIONS.PROGRAMME_CREATE },
    ),
  ),
)
