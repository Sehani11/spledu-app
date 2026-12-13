'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CategoryTreeNode } from '@/services/category.service'

export type { CategoryTreeNode }

export const categoryKeys = {
  all: ['programme-categories'] as const,
  adminTree: ['programme-categories', 'admin-tree'] as const,
  publicTree: ['programme-categories', 'public-tree'] as const,
}

export function useAdminCategoryTree() {
  return useQuery({
    queryKey: categoryKeys.adminTree,
    queryFn: async (): Promise<CategoryTreeNode[]> => {
      const res = await fetch('/api/v1/admin/programme-categories')
      if (!res.ok) throw new Error('Failed to fetch categories')
      const json = await res.json()
      return json.data
    },
  })
}

export function usePublicCategoryTree() {
  return useQuery({
    queryKey: categoryKeys.publicTree,
    queryFn: async (): Promise<CategoryTreeNode[]> => {
      const res = await fetch('/api/v1/programmes/tree')
      if (!res.ok) throw new Error('Failed to fetch category tree')
      const json = await res.json()
      return json.data
    },
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: { title: string; heading?: string | null; description?: string | null; parentId?: string | null; order?: number }) => {
      const res = await fetch('/api/v1/admin/programme-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error?.userMessage || 'Failed to create category')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}

export function useUpdateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { title?: string; heading?: string | null; description?: string | null; parentId?: string | null; order?: number; isActive?: boolean } }) => {
      const res = await fetch(`/api/v1/admin/programme-categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error?.userMessage || 'Failed to update category')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}

export function useDeleteCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/admin/programme-categories/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error?.userMessage || 'Failed to delete category')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}
