'use client'

import { useState } from 'react'

import { BookOpen } from 'lucide-react'

import { LibraryCard } from '@/components/library/LibraryCard'
import { LibraryFiltersBar } from '@/components/library/LibraryFilters'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { PageHeader } from '@/components/shared/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { usePublishedContent } from '@/hooks/useContent'

const LibraryPage = () => {
  const [filters, setFilters] = useState<{ type?: string; category?: string; search?: string }>({})
  const { data: items, isLoading, isError, refetch } = usePublishedContent(filters)

  const filtered = items?.filter((i) => {
    if (filters.search) {
      return i.title.toLowerCase().includes(filters.search.toLowerCase())
    }
    return true
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title="Digital Library"
        description="Browse our collection of learning materials, videos, workbooks, and courses."
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Library' }]}
      />
      <div className="mt-8">
        <LibraryFiltersBar filters={filters} onFilterChange={setFilters} />
      </div>
      <div className="mt-8">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-3">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-8 w-full" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <ErrorMessage onRetry={() => refetch()} />
        ) : filtered && filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <LibraryCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="No items found"
            description="Try adjusting your filters to find what you're looking for."
          />
        )}
      </div>
    </div>
  )
}

export default LibraryPage
