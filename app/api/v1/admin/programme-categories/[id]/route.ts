import { withErrorHandler } from '@/lib/api/with-error-handler'
import { successResponse, errorResponse } from '@/lib/api/api-response'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { withAuth } from '@/lib/middleware/auth'
import { PERMISSIONS } from '@/lib/constants/permissions'
import { ErrorCode } from '@/lib/api/error-codes'
import * as categoryService from '@/services/category.service'
import type { NextRequest } from 'next/server'

export const PATCH = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request: NextRequest, context) => {
        const { id } = await context.params
        const body = await request.json()
        const { title, heading, description, parentId, order, isActive } = body

        const category = await categoryService.getById(id)
        if (!category) {
          return errorResponse(ErrorCode.NOT_FOUND, 'Category not found', 'Category not found.', 404)
        }

        const updated = await categoryService.update(id, {
          ...(title !== undefined ? { title: String(title).trim() } : {}),
          ...(heading !== undefined ? { heading: heading ? String(heading).trim() : null } : {}),
          ...(description !== undefined ? { description: description ? String(description).trim() : null } : {}),
          ...(parentId !== undefined ? { parentId: parentId ?? null } : {}),
          ...(order !== undefined ? { order: Number(order) } : {}),
          ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        })
        return successResponse(updated)
      },
      { permission: PERMISSIONS.PROGRAMME_UPDATE },
    ),
  ),
)

export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (_request: NextRequest, context) => {
        const { id } = await context.params

        const category = await categoryService.getById(id)
        if (!category) {
          return errorResponse(ErrorCode.NOT_FOUND, 'Category not found', 'Category not found.', 404)
        }

        try {
          await categoryService.remove(id)
          return successResponse({ deleted: true })
        } catch (err) {
          if (err instanceof Error) {
            return errorResponse(ErrorCode.VALIDATION_ERROR, err.message, err.message, 400)
          }
          throw err
        }
      },
      { permission: PERMISSIONS.PROGRAMME_DELETE },
    ),
  ),
)
