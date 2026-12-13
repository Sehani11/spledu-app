'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import * as subscriptionService from '@/services/subscription.service'

export const useSubscriptions = (filters?: { status?: string; plan?: string; search?: string; sortOrder?: 'asc' | 'desc' }) => {
  return useQuery({
    queryKey: ['subscriptions', filters],
    queryFn: () => subscriptionService.getAll(filters),
  })
}

export const useSubscription = (id: string) => {
  return useQuery({
    queryKey: ['subscriptions', id],
    queryFn: () => subscriptionService.getById(id),
    enabled: !!id,
  })
}

export const useCancelSubscription = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => subscriptionService.cancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
    },
  })
}
