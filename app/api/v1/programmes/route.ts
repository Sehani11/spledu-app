import { errorResponse, successResponse } from '@/lib/api/api-response'
import { ErrorCode } from '@/lib/api/error-codes'
import { withErrorHandler } from '@/lib/api/with-error-handler'
import { withAuth } from '@/lib/middleware/auth'
import { withRateLimit } from '@/lib/middleware/rate-limiter'
import { PERMISSIONS, roleHasPermission } from '@/lib/constants/permissions'
import * as programmeService from '@/services/programme.service'

export const GET = withErrorHandler(
  withRateLimit(async (request) => {
    const { searchParams } = new URL(request.url)

    const level = searchParams.get('level')
    const deliveryType = searchParams.get('deliveryType')
    const search = searchParams.get('search')
    const featured = searchParams.get('featured')
    const admin = searchParams.get('admin')

    if (featured === 'true') {
      const programmes = await programmeService.getFeatured()
      return successResponse(programmes)
    }

    if (admin === 'true') {
      try {
        const { createClient } = await import('@/lib/supabase/server')
        const supabase = await createClient()
        const { data: { user } } = await supabase.auth.getUser()

        const role = (user?.user_metadata?.role as string) ?? ''
        if (user && roleHasPermission(role, PERMISSIONS.PROGRAMME_LIST_ADMIN)) {
          const status = searchParams.get('status') as 'active' | 'inactive' | null
          const page = parseInt(searchParams.get('page') ?? '1', 10) || 1
          const pageSize = parseInt(searchParams.get('pageSize') ?? '10', 10) || 10
          const filters: programmeService.AdminProgrammeFilters = {}
          if (level) filters.level = level
          if (deliveryType) filters.deliveryType = deliveryType
          if (search) filters.search = search
          if (status) filters.status = status

          const result = await programmeService.getAllAdmin(
            Object.keys(filters).length > 0 ? filters : undefined,
            { page, pageSize },
          )
          return successResponse({ items: result.programmes, pagination: result.pagination })
        }
      } catch {
        // Fall through to public listing
      }
    }

    // ?all=true → return full unpaginated list (for internal dropdowns / session booking)
    if (searchParams.get('all') === 'true') {
      const filters: Record<string, string> = {}
      if (level) filters.level = level
      if (deliveryType) filters.deliveryType = deliveryType
      if (search) filters.search = search
      const programmes = await programmeService.getAll(
        Object.keys(filters).length > 0 ? filters : undefined,
      )
      return successResponse(programmes)
    }

    const page = parseInt(searchParams.get('page') ?? '1', 10) || 1
    const pageSize = parseInt(searchParams.get('pageSize') ?? '12', 10) || 12
    const categoryIdsParam = searchParams.get('categoryIds')
    const categoryIds = categoryIdsParam ? categoryIdsParam.split(',').filter(Boolean) : undefined

    const filters: Record<string, unknown> = {}
    if (level) filters.level = level
    if (deliveryType) filters.deliveryType = deliveryType
    if (search) filters.search = search
    if (categoryIds?.length) filters.categoryIds = categoryIds

    const result = await programmeService.getPublicPaginated(
      Object.keys(filters).length > 0 ? (filters as Parameters<typeof programmeService.getPublicPaginated>[0]) : undefined,
      { page, pageSize },
    )
    return successResponse({ items: result.programmes, pagination: result.pagination })
  }),
)

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request) => {
        const body = await request.json()
        const {
          title, description, level, categoryId,
          deliveryTypes, deliveryPricing,
          liveHourlyRate, liveSessionDurationHours, maxGroupParticipants,
          badge, imageUrl, featured, order,
        } = body

        if (!title || !description || !deliveryTypes || !Array.isArray(deliveryTypes) || deliveryTypes.length === 0 || !deliveryPricing) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            'Missing required fields',
            'Please fill in all required fields: title, description, delivery types, and pricing.',
            400,
          )
        }

        try {
          const programme = await programmeService.create({
            title, description,
            level: level ?? null,
            categoryId: categoryId ?? null,
            deliveryTypes, deliveryPricing,
            liveHourlyRate: liveHourlyRate ?? null,
            liveSessionDurationHours: liveSessionDurationHours ?? null,
            maxGroupParticipants: maxGroupParticipants ?? null,
            badge, imageUrl, featured,
            order: order ?? 0,
          })
          return successResponse(programme, 201)
        } catch (err) {
          if (err && typeof err === 'object' && 'code' in err && err.code === 'P2002') {
            return errorResponse(ErrorCode.CONFLICT, 'Slug conflict', 'A programme with a similar title already exists.', 409)
          }
          if (err instanceof Error) {
            return errorResponse(ErrorCode.VALIDATION_ERROR, err.message, err.message, 400)
          }
          throw err
        }
      },
      { permission: PERMISSIONS.PROGRAMME_CREATE },
    ),
  ),
)
