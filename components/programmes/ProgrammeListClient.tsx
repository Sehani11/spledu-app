'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { SlidersHorizontal } from 'lucide-react'

import type { ProgrammeFilters } from '@/types'
import type { CategoryTreeNode } from '@/services/category.service'

import { useInfinitePublicProgrammes } from '@/hooks/useProgrammes'
import { ProgrammeFiltersBar } from '@/components/programmes/ProgrammeFilters'
import { ProgrammeGrid } from '@/components/programmes/ProgrammeGrid'
import { CategorySidebar, collectCategoryIds } from '@/components/programmes/CategorySidebar'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

interface ProgrammeListClientProps {
  tree: CategoryTreeNode[]
  totalCount: number
}

function findNode(tree: CategoryTreeNode[], id: string): CategoryTreeNode | null {
  for (const node of tree) {
    if (node.id === id) return node
    const found = findNode(node.children, id)
    if (found) return found
  }
  return null
}

function findNodeByTitle(tree: CategoryTreeNode[], title: string): CategoryTreeNode | null {
  for (const node of tree) {
    if (node.title.toLowerCase() === title.toLowerCase()) return node
    const found = findNodeByTitle(node.children, title)
    if (found) return found
  }
  return null
}

export const ProgrammeListClient = ({ tree, totalCount }: ProgrammeListClientProps) => {
  const searchParams = useSearchParams()
  const [filters, setFilters] = useState<ProgrammeFilters>({})
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(() => {
    const category = searchParams.get('category')
    if (!category) return null
    return findNodeByTitle(tree, category)?.id ?? null
  })
  const sentinelRef = useRef<HTMLDivElement>(null)

  // Derive category IDs for the selected subtree
  const categoryIds = selectedCategoryId
    ? (() => {
        const node = findNode(tree, selectedCategoryId)
        return node ? collectCategoryIds(node) : undefined
      })()
    : undefined

  const queryFilters = {
    ...filters,
    ...(categoryIds ? { categoryIds } : {}),
  }

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useInfinitePublicProgrammes(
      Object.keys(queryFilters).length > 0 ? queryFilters : undefined,
    )

  const programmes = data?.pages.flatMap((p) => p.items) ?? []
  const total = data?.pages[0]?.pagination.total ?? 0

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  // Intersection Observer — triggers loadMore when sentinel scrolls into view
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasNextPage) return
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadMore() },
      { rootMargin: '200px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, loadMore])

  const selectedNode = selectedCategoryId ? findNode(tree, selectedCategoryId) : null

  const sidebar = (
    <CategorySidebar
      tree={tree}
      selectedId={selectedCategoryId}
      onSelect={setSelectedCategoryId}
      totalCount={totalCount}
    />
  )

  return (
    <div className="mt-8 flex gap-8">
      {/* Desktop sidebar */}
      <aside className="hidden w-56 shrink-0 lg:block xl:w-64">
        <div className="sticky top-24 rounded-xl border border-border bg-card p-4 shadow-sm">
          {sidebar}
        </div>
      </aside>

      {/* Main content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Mobile category sheet */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm" className="w-full shrink-0 sm:w-auto lg:hidden">
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                Categories
                {selectedCategoryId && (
                  <span className="ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                    1
                  </span>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 overflow-y-auto">
              <SheetHeader className="mb-4">
                <SheetTitle>Browse Categories</SheetTitle>
              </SheetHeader>
              {sidebar}
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1">
            <ProgrammeFiltersBar filters={filters} onFilterChange={setFilters} />
          </div>
        </div>

        {/* Selected category heading/description */}
        {selectedNode && (selectedNode.heading || selectedNode.description) && (
          <div className="mt-4">
            {selectedNode.heading && (
              <h2 className="text-lg font-semibold text-foreground">{selectedNode.heading}</h2>
            )}
            {selectedNode.description && (
              <p className="mt-1 text-sm text-muted-foreground">{selectedNode.description}</p>
            )}
          </div>
        )}

        {/* Result count */}
        {!isLoading && (
          <p className="mt-4 text-sm text-muted-foreground">
            {total} course{total !== 1 ? 's' : ''}
          </p>
        )}

        <div className="mt-4">
          <ProgrammeGrid programmes={programmes} />
        </div>

        {/* Infinite scroll sentinel / loading indicator */}
        {(hasNextPage || isFetchingNextPage) && (
          <div ref={sentinelRef} className="mt-8 flex justify-center">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary" />
              Loading more...
            </div>
          </div>
        )}

        {/* Initial load skeleton */}
        {isLoading && (
          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="h-56 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
