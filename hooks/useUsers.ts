'use client'

import type { User } from '@/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export interface UsersPagination {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export const useUsers = (opts?: { search?: string; role?: string; page?: number; pageSize?: number; sortOrder?: 'asc' | 'desc' }) => {
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 10;
  const search = opts?.search ?? '';
  const role = opts?.role ?? 'all';
  const sortOrder = opts?.sortOrder ?? 'desc';

  return useQuery({
    queryKey: ['users', { search, role, page, pageSize, sortOrder }],
    queryFn: async (): Promise<{ items: User[]; pagination: UsersPagination }> => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sortOrder });
      if (search) params.set('search', search);
      if (role && role !== 'all') params.set('role', role);
      const res = await fetch(`/api/v1/users?${params}`)
      if (!res.ok) throw new Error('Failed to fetch users')
      const json = await res.json()
      return json.data
    },
  })
}

export interface UserDetail extends User {
  phone: string | null
  countryCode: string | null
  profilePhotoUrl: string | null
}

export const useUser = (id: string) => {
  return useQuery({
    queryKey: ['users', id],
    queryFn: async (): Promise<UserDetail> => {
      const res = await fetch(`/api/v1/users/${id}`)
      if (!res.ok) throw new Error('Failed to fetch user')
      const json = await res.json()
      return json.data
    },
    enabled: !!id,
  })
}

export const useUpdateUser = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<User> }) => {
      const res = await fetch(`/api/v1/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error('Failed to update user')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export const useToggleUserStatus = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/admin/users/${id}/status`, { method: 'PATCH' })
      if (!res.ok) throw new Error('Failed to update user status')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
