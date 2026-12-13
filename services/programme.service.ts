import { cache } from 'react'

import type { ProgrammeFilters } from '@/types'

import type { Prisma } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { notDeleted } from '@/lib/soft-delete'

const VALID_DELIVERY_TYPES = ['self-paced', 'live', 'download', 'group-live'] as const

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface AdminProgrammeFilters extends ProgrammeFilters {
  status?: 'active' | 'inactive'
}

export interface CreateProgrammeInput {
  title: string
  description: string
  pageContent?: Record<string, string[]>
  level?: string | null
  categoryId?: string | null
  deliveryTypes: string[]
  deliveryPricing: Record<string, number>
  liveHourlyRate?: number | null
  liveSessionDurationHours?: number | null
  maxGroupParticipants?: number | null
  badge?: string
  imageUrl?: string
  featured?: boolean
  order?: number
}

export type UpdateProgrammeInput = Partial<CreateProgrammeInput> & {
  isActive?: boolean
}

function validateDeliveryTypes(deliveryTypes: string[], deliveryPricing: Record<string, number>) {
  if (!deliveryTypes || deliveryTypes.length === 0) {
    throw new Error('At least one delivery type is required')
  }
  for (const dt of deliveryTypes) {
    if (!VALID_DELIVERY_TYPES.includes(dt as (typeof VALID_DELIVERY_TYPES)[number])) {
      throw new Error(`Delivery type must be one of: ${VALID_DELIVERY_TYPES.join(', ')}`)
    }
    const typePrice = deliveryPricing[dt]
    if (typePrice === undefined || typePrice === null || typePrice < 0) {
      throw new Error(`Price for ${dt} must be zero or greater`)
    }
  }
}

async function generateSlug(title: string): Promise<string> {
  const baseSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  if (!baseSlug) throw new Error('Cannot generate slug from empty title')

  const existing = await prisma.programme.findMany({
    where: { slug: { startsWith: baseSlug }, ...notDeleted },
    select: { slug: true },
  })

  const existingSlugs = new Set(existing.map((p) => p.slug))
  if (!existingSlugs.has(baseSlug)) return baseSlug

  let suffix = 2
  while (existingSlugs.has(`${baseSlug}-${suffix}`)) suffix++
  return `${baseSlug}-${suffix}`
}

const programmeInclude = {
  category: { select: { id: true, title: true, slug: true, parentId: true } },
  _count: {
    select: {
      tutorAssignments: {
        where: {
          isActive: true,
          tutor: { ...notDeleted },
        },
      },
    },
  },
} satisfies Prisma.ProgrammeInclude

export async function getAll(filters?: ProgrammeFilters) {
  const where: Prisma.ProgrammeWhereInput = { isActive: true, ...notDeleted }

  if (filters?.level) where.level = filters.level
  if (filters?.deliveryType) where.deliveryTypes = { has: filters.deliveryType }
  if (filters?.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { description: { contains: filters.search, mode: 'insensitive' } },
    ]
  }

  return prisma.programme.findMany({
    where,
    include: programmeInclude,
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  })
}

export async function getPublicPaginated(
  filters?: ProgrammeFilters & { categoryIds?: string[] },
  opts?: { page?: number; pageSize?: number },
) {
  const page = Math.max(1, opts?.page ?? 1)
  const pageSize = Math.min(50, Math.max(1, opts?.pageSize ?? 12))
  const skip = (page - 1) * pageSize

  const where: Prisma.ProgrammeWhereInput = {
    isActive: true,
    price: { gt: 0 },
    ...notDeleted,
    tutorAssignments: { some: { isActive: true, tutor: { ...notDeleted } } },
  }

  if (filters?.categoryIds?.length) {
    where.categoryId = { in: filters.categoryIds }
  }

  if (filters?.level) where.level = filters.level
  if (filters?.deliveryType) where.deliveryTypes = { has: filters.deliveryType }
  if (filters?.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { description: { contains: filters.search, mode: 'insensitive' } },
    ]
  }

  const [programmes, total] = await Promise.all([
    prisma.programme.findMany({
      where,
      include: programmeInclude,
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      skip,
      take: pageSize,
    }),
    prisma.programme.count({ where }),
  ])

  return {
    programmes,
    pagination: { total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) },
  }
}

export async function getAllAdmin(
  filters?: AdminProgrammeFilters,
  opts?: { page?: number; pageSize?: number },
) {
  const page = Math.max(1, opts?.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, opts?.pageSize ?? 10))
  const skip = (page - 1) * pageSize

  const where: Prisma.ProgrammeWhereInput = { ...notDeleted }

  if (filters?.status === 'active') where.isActive = true
  if (filters?.status === 'inactive') where.isActive = false
  if (filters?.level) where.level = filters.level
  if (filters?.deliveryType) where.deliveryTypes = { has: filters.deliveryType }
  if (filters?.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { description: { contains: filters.search, mode: 'insensitive' } },
    ]
  }

  const [programmes, total] = await Promise.all([
    prisma.programme.findMany({
      where,
      include: programmeInclude,
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: pageSize,
    }),
    prisma.programme.count({ where }),
  ])

  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  return { programmes, pagination: { total, page, pageSize, pageCount } }
}

export const getBySlug = cache(async (slug: string) => {
  return prisma.programme.findUnique({
    where: { slug, isActive: true, ...notDeleted },
    include: programmeInclude,
  })
})

export async function getById(id: string) {
  if (!UUID_REGEX.test(id)) throw new Error('Invalid programme ID format')
  return prisma.programme.findUnique({ where: { id, ...notDeleted }, include: programmeInclude })
}

export async function getFeatured() {
  return prisma.programme.findMany({
    where: { featured: true, isActive: true, ...notDeleted },
    include: programmeInclude,
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  })
}

export async function create(data: CreateProgrammeInput) {
  validateDeliveryTypes(data.deliveryTypes, data.deliveryPricing)
  const slug = await generateSlug(data.title)
  const price = Math.min(...data.deliveryTypes.map((dt) => data.deliveryPricing[dt] ?? 0))

  return prisma.programme.create({
    data: {
      title: data.title,
      slug,
      description: data.description,
      pageContent: data.pageContent ?? {},
      level: data.level ?? null,
      categoryId: data.categoryId ?? null,
      deliveryTypes: data.deliveryTypes,
      deliveryPricing: data.deliveryPricing,
      liveHourlyRate: data.liveHourlyRate ?? null,
      liveSessionDurationHours: data.liveSessionDurationHours ?? null,
      maxGroupParticipants: data.maxGroupParticipants ?? null,
      price,
      badge: data.badge ?? '',
      imageUrl: data.imageUrl ?? '',
      featured: data.featured ?? false,
      order: data.order ?? 0,
    },
    include: programmeInclude,
  })
}

export async function update(id: string, data: UpdateProgrammeInput) {
  if (!UUID_REGEX.test(id)) throw new Error('Invalid programme ID format')

  const { slug: _slug, id: _id, createdAt: _ca, updatedAt: _ua, deletedAt: _da, ...safeData } =
    data as Record<string, unknown>
  const updateData = safeData as UpdateProgrammeInput

  if (updateData.deliveryTypes && updateData.deliveryPricing) {
    for (const dt of updateData.deliveryTypes) {
      if (!VALID_DELIVERY_TYPES.includes(dt as (typeof VALID_DELIVERY_TYPES)[number])) {
        throw new Error(`Delivery type must be one of: ${VALID_DELIVERY_TYPES.join(', ')}`)
      }
    }
    const pricing = updateData.deliveryPricing as Record<string, number>
    const computed = Math.min(...updateData.deliveryTypes.map((dt) => pricing[dt] ?? 0))
    ;(updateData as Record<string, unknown>).price = computed
  }

  return prisma.programme.update({
    where: { id, ...notDeleted },
    data: updateData,
    include: programmeInclude,
  })
}

export function isUUID(value: string): boolean {
  return UUID_REGEX.test(value)
}
