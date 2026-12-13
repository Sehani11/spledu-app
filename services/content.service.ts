import type { ContentFilters, ContentItem } from '@/types'

import { mockContent } from './mock-data/content'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** TODO: Replace with real API call to GET /api/content */
export async function getAll(filters?: ContentFilters): Promise<ContentItem[]> {
  await delay(150)
  let result = [...mockContent]
  if (filters?.type) result = result.filter((c) => c.type === filters.type)
  if (filters?.category) result = result.filter((c) => c.category === filters.category)
  if (filters?.status) result = result.filter((c) => c.status === filters.status)
  if (filters?.search) {
    const q = filters.search.toLowerCase()
    result = result.filter((c) => c.title.toLowerCase().includes(q))
  }
  return result
}

/** TODO: Replace with real API call to PUT /api/content/:id */
export async function update(id: string, data: Partial<ContentItem>): Promise<ContentItem> {
  await delay(200)
  const idx = mockContent.findIndex((c) => c.id === id)
  if (idx === -1) throw new Error('Content not found')
  Object.assign(mockContent[idx], data)
  return mockContent[idx]
}

/** TODO: Replace with real API call to PATCH /api/content/:id/status */
export async function togglePublish(id: string): Promise<ContentItem> {
  await delay(200)
  const item = mockContent.find((c) => c.id === id)
  if (!item) throw new Error('Content not found')
  item.status = item.status === 'published' ? 'archived' : 'published'
  return item
}

/** TODO: Replace with real API call to GET /api/content/published */
export async function getPublished(filters?: {
  type?: string
  category?: string
}): Promise<ContentItem[]> {
  await delay(100)
  let result = mockContent.filter((c) => c.status === 'published')
  if (filters?.type) result = result.filter((c) => c.type === filters.type)
  if (filters?.category) result = result.filter((c) => c.category === filters.category)
  return result
}
