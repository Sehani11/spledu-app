'use client'

import type { ContentFilters, ContentItem } from '@/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import * as contentService from '@/services/content.service'

export const useContent = (filters?: ContentFilters) => {
  return useQuery({
    queryKey: ['content', filters],
    queryFn: () => contentService.getAll(filters),
  })
}

export const usePublishedContent = (filters?: { type?: string; category?: string }) => {
  return useQuery({
    queryKey: ['content', 'published', filters],
    queryFn: () => contentService.getPublished(filters),
  })
}

export const useUpdateContent = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ContentItem> }) =>
      contentService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] })
    },
  })
}

export const useTogglePublish = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => contentService.togglePublish(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content'] })
    },
  })
}
