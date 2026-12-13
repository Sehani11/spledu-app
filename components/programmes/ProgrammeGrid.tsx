import type { Programme } from '@/types'
import { BookOpen } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'

import { ProgrammeCard } from './ProgrammeCard'

interface ProgrammeGridProps {
  programmes: Programme[]
}

export const ProgrammeGrid = ({ programmes }: ProgrammeGridProps) => {
  if (programmes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No courses found"
        description="Try adjusting your filters to find what you're looking for."
      />
    )
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {programmes.map((p) => (
        <ProgrammeCard key={p.id} programme={p} />
      ))}
    </div>
  )
}
