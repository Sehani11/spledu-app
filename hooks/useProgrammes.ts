'use client'

import type { Programme, ProgrammeFilters } from '@/types'
import { useMutation, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'

async function fetchProgrammes(filters?: ProgrammeFilters): Promise<Programme[]> {
  const params = new URLSearchParams({ all: 'true' })
  if (filters?.level) params.set('level', filters.level)
  if (filters?.deliveryType) params.set('deliveryType', filters.deliveryType)
  if (filters?.search) params.set('search', filters.search)

  const res = await fetch(`/api/v1/programmes?${params}`)
  if (!res.ok) throw new Error('Failed to fetch programmes')
  const json = await res.json()
  return json.data
}

async function fetchProgramme(slug: string): Promise<Programme> {
  const res = await fetch(`/api/v1/programmes/${slug}`)
  if (!res.ok) throw new Error('Failed to fetch programme')
  const json = await res.json()
  return json.data
}

async function fetchFeaturedProgrammes(): Promise<Programme[]> {
  const res = await fetch('/api/v1/programmes?featured=true')
  if (!res.ok) throw new Error('Failed to fetch featured programmes')
  const json = await res.json()
  return json.data
}

interface AdminProgrammeFilters extends ProgrammeFilters {
  status?: 'active' | 'inactive'
}

export interface ProgrammesPagination {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

async function fetchAdminProgrammes(
  filters?: AdminProgrammeFilters,
  page = 1,
  pageSize = 10,
): Promise<{ items: Programme[]; pagination: ProgrammesPagination }> {
  const params = new URLSearchParams({ admin: 'true', page: String(page), pageSize: String(pageSize) })
  if (filters?.level) params.set('level', filters.level)
  if (filters?.deliveryType) params.set('deliveryType', filters.deliveryType)
  if (filters?.search) params.set('search', filters.search)
  if (filters?.status) params.set('status', filters.status)

  const res = await fetch(`/api/v1/programmes?${params}`)
  if (!res.ok) throw new Error('Failed to fetch programmes')
  const json = await res.json()
  return json.data
}

async function fetchProgrammeById(id: string): Promise<Programme> {
  const res = await fetch(`/api/v1/programmes/${id}`)
  if (!res.ok) throw new Error('Failed to fetch programme')
  const json = await res.json()
  return json.data
}

interface PublicProgrammeFilters extends ProgrammeFilters {
  categoryIds?: string[]
}

interface ProgrammePage {
  items: Programme[]
  pagination: { total: number; page: number; pageSize: number; pageCount: number }
}

async function fetchPublicProgrammesPage(
  filters?: PublicProgrammeFilters,
  page = 1,
  pageSize = 12,
): Promise<ProgrammePage> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  if (filters?.level) params.set('level', filters.level)
  if (filters?.deliveryType) params.set('deliveryType', filters.deliveryType)
  if (filters?.search) params.set('search', filters.search)
  if (filters?.categoryIds?.length) params.set('categoryIds', filters.categoryIds.join(','))

  const res = await fetch(`/api/v1/programmes?${params}`)
  if (!res.ok) throw new Error('Failed to fetch programmes')
  const json = await res.json()
  return json.data
}

export const useInfinitePublicProgrammes = (filters?: PublicProgrammeFilters, pageSize = 12) => {
  return useInfiniteQuery({
    queryKey: ['programmes', 'public-infinite', filters, pageSize],
    queryFn: ({ pageParam }) => fetchPublicProgrammesPage(filters, pageParam, pageSize),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const { page, pageCount } = lastPage.pagination
      return page < pageCount ? page + 1 : undefined
    },
  })
}

export const useProgrammes = (filters?: ProgrammeFilters) => {
  return useQuery({
    queryKey: ['programmes', filters],
    queryFn: () => fetchProgrammes(filters),
  })
}

export const useProgramme = (slug: string) => {
  return useQuery({
    queryKey: ['programmes', slug],
    queryFn: () => fetchProgramme(slug),
    enabled: !!slug,
  })
}

export const useFeaturedProgrammes = () => {
  return useQuery({
    queryKey: ['programmes', 'featured'],
    queryFn: () => fetchFeaturedProgrammes(),
  })
}

export const useAdminProgrammes = (
  filters?: AdminProgrammeFilters,
  page = 1,
  pageSize = 10,
) => {
  return useQuery({
    queryKey: ['programmes', 'admin', filters, page, pageSize],
    queryFn: () => fetchAdminProgrammes(filters, page, pageSize),
  })
}

export const useProgrammeById = (id: string) => {
  return useQuery({
    queryKey: ['programmes', 'byId', id],
    queryFn: () => fetchProgrammeById(id),
    enabled: !!id,
  })
}

export interface CreateProgrammeData {
  title: string
  description: string
  level?: string | null
  categoryId?: string | null
  deliveryTypes: string[]
  deliveryPricing: Record<string, number>
  liveHourlyRate?: number | null
  liveSessionDurationHours?: number | null
  badge?: string
  imageUrl?: string
  featured?: boolean
}

export const useCreateProgramme = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateProgrammeData) => {
      const res = await fetch('/api/v1/programmes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error?.userMessage || 'Failed to create programme')
      }
      const json = await res.json()
      return json.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['programmes'] })
      queryClient.invalidateQueries({ queryKey: ['programme-categories'] })
    },
  })
}

export const useUpdateProgramme = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await fetch(`/api/v1/programmes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error?.userMessage || 'Failed to update programme')
      }
      const json = await res.json()
      return json.data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['programmes'] })
      queryClient.invalidateQueries({ queryKey: ['programmes', 'byId', variables.id] })
      queryClient.invalidateQueries({ queryKey: ['programme-categories'] })
    },
  })
}
