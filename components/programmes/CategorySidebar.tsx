'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronRight, FolderOpen, Folder, LayoutGrid, BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { CategoryTreeNode } from '@/services/category.service'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function countInSubtree(node: CategoryTreeNode): number {
  return node.programmes.length + node.children.reduce((sum, c) => sum + countInSubtree(c), 0)
}

export function collectProgrammeIds(node: CategoryTreeNode): Set<string> {
  const ids = new Set<string>()
  for (const p of node.programmes) ids.add(p.id)
  for (const child of node.children) {
    for (const id of collectProgrammeIds(child)) ids.add(id)
  }
  return ids
}

export function collectCategoryIds(node: CategoryTreeNode): string[] {
  return [node.id, ...node.children.flatMap(collectCategoryIds)]
}

// ─── Tree item ────────────────────────────────────────────────────────────────

function TreeItem({
  node,
  depth,
  selectedId,
  onSelect,
}: {
  node: CategoryTreeNode
  depth: number
  selectedId: string | null
  onSelect: (id: string | null) => void
}) {
  const [expanded, setExpanded] = useState(depth < 1)
  const count = countInSubtree(node)

  if (count === 0) return null

  const isSelected = selectedId === node.id
  const hasChildren = node.children.filter((c) => countInSubtree(c) > 0).length > 0
  const FolderIcon = expanded && hasChildren ? FolderOpen : Folder

  return (
    <div className="flex flex-col">
      <div
        className={cn(
          'group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm transition-all cursor-pointer select-none',
          isSelected
            ? 'bg-primary text-primary-foreground font-medium'
            : 'text-foreground/80 hover:bg-muted hover:text-foreground',
        )}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onClick={() => onSelect(isSelected ? null : node.id)}
      >
        {/* Expand / collapse chevron — also selects the category on expand */}
        <button
          type="button"
          className="shrink-0 opacity-60 hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation()
            const nextExpanded = !expanded
            setExpanded(nextExpanded)
            // Auto-select when expanding so direct programmes (not in subcategories)
            // appear in the main listing immediately
            if (nextExpanded && !isSelected) {
              onSelect(node.id)
            }
          }}
        >
          {hasChildren ? (
            expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )
          ) : (
            <span className="inline-block w-3.5" />
          )}
        </button>

        <FolderIcon
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            isSelected ? 'text-primary-foreground' : 'text-primary',
          )}
        />

        <span className="flex-1 truncate leading-snug">{node.title}</span>

        {count > 0 && (
          <span
            className={cn(
              'ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums',
              isSelected
                ? 'bg-primary-foreground/20 text-primary-foreground'
                : 'bg-muted text-muted-foreground group-hover:bg-background',
            )}
          >
            {count}
          </span>
        )}
      </div>

      {expanded && hasChildren && (
        <div className="flex flex-col">
          {/* Direct programmes listed before subcategories when the parent has both */}
          {node.programmes.map((prog) => (
            <Link
              key={prog.id}
              href={`/programmes/${prog.slug}`}
              style={{ paddingLeft: `${8 + (depth + 1) * 14}px` }}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-foreground/80 hover:bg-muted hover:text-foreground transition-all"
            >
              <span className="inline-block w-3.5 shrink-0" />
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate leading-snug">{prog.title}</span>
            </Link>
          ))}
          {node.children.filter((c) => countInSubtree(c) > 0).map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────

interface CategorySidebarProps {
  tree: CategoryTreeNode[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  totalCount: number
}

export function CategorySidebar({ tree, selectedId, onSelect, totalCount }: CategorySidebarProps) {
  return (
    <nav className="flex flex-col gap-1">
      {/* Section header */}
      <p className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Browse
      </p>

      {/* All courses */}
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={cn(
          'flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm transition-all',
          selectedId === null
            ? 'bg-primary text-primary-foreground font-medium'
            : 'text-foreground/80 hover:bg-muted hover:text-foreground',
        )}
      >
        <span className="inline-block w-3.5" />
        <LayoutGrid
          className={cn('h-3.5 w-3.5 shrink-0', selectedId === null ? 'text-primary-foreground' : 'text-primary')}
        />
        <span className="flex-1 text-left">All Courses</span>
        {totalCount > 0 && (
          <span
            className={cn(
              'ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums',
              selectedId === null
                ? 'bg-primary-foreground/20 text-primary-foreground'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {totalCount}
          </span>
        )}
      </button>

      {/* Divider */}
      <div className="my-1 h-px bg-border" />

      {/* Tree */}
      {tree.map((node) => (
        <TreeItem
          key={node.id}
          node={node}
          depth={0}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </nav>
  )
}
