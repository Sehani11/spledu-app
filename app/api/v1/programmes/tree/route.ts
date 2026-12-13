import { withErrorHandler } from '@/lib/api/with-error-handler'
import { successResponse } from '@/lib/api/api-response'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { getPublicTree } from '@/services/category.service'

export const GET = withErrorHandler(
  withRateLimit(async () => {
    const tree = await getPublicTree()
    return successResponse(tree)
  }),
)
