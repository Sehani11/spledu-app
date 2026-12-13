import type { Subscription } from '@/types'

import { mockSubscriptions } from './mock-data/subscriptions'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** TODO: Replace with real API call to GET /api/subscriptions */
export async function getAll(filters?: {
  status?: string
  plan?: string
  search?: string
  sortOrder?: 'asc' | 'desc'
}): Promise<Subscription[]> {
  await delay(150)
  let result = [...mockSubscriptions]
  if (filters?.status) result = result.filter((s) => s.status === filters.status)
  if (filters?.plan) result = result.filter((s) => s.plan === filters.plan)
  if (filters?.search) {
    const q = filters.search.toLowerCase()
    result = result.filter((s) => s.userName.toLowerCase().includes(q) || s.plan.toLowerCase().includes(q))
  }
  const sortOrder = filters?.sortOrder ?? 'desc'
  result.sort((a, b) => {
    const aTime = new Date(a.startDate).getTime()
    const bTime = new Date(b.startDate).getTime()
    return sortOrder === 'desc' ? bTime - aTime : aTime - bTime
  })
  return result
}

/** TODO: Replace with real API call to GET /api/subscriptions/:id */
export async function getById(id: string): Promise<Subscription | undefined> {
  await delay(100)
  return mockSubscriptions.find((s) => s.id === id)
}

/** TODO: Replace with real API call to PATCH /api/subscriptions/:id/cancel */
export async function cancel(id: string): Promise<Subscription> {
  await delay(200)
  const sub = mockSubscriptions.find((s) => s.id === id)
  if (!sub) throw new Error('Subscription not found')
  sub.status = 'cancelled'
  return sub
}
