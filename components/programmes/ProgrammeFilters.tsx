'use client'

import Link from 'next/link'
import type { ProgrammeFilters } from '@/types'
import { Search, Sparkles } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface ProgrammeFiltersBarProps {
  filters: ProgrammeFilters
  onFilterChange: (filters: ProgrammeFilters) => void
}

const levels = ['All', 'Beginner', 'Intermediate', 'Advanced']
const deliveryTypes = ['All', 'self-paced', 'live', 'download']

export const ProgrammeFiltersBar = ({ filters, onFilterChange }: ProgrammeFiltersBarProps) => {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search courses..."
          className="pl-9"
          value={filters.search || ''}
          onChange={(e) => onFilterChange({ ...filters, search: e.target.value || undefined })}
        />
      </div>
      <Button asChild variant="outline" className="w-full gap-2 border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary sm:w-auto">
        <Link href="/custom-programme">
          <Sparkles className="h-4 w-4" />
          Can&apos;t find yours?
        </Link>
      </Button>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Select
          value={filters.level || 'All'}
          onValueChange={(v) => onFilterChange({ ...filters, level: v === 'All' ? undefined : v })}
        >
          <SelectTrigger className="w-full sm:w-[130px]">
            <SelectValue placeholder="Level" />
          </SelectTrigger>
          <SelectContent>
            {levels.map((l) => (
              <SelectItem key={l} value={l}>{l}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.deliveryType || 'All'}
          onValueChange={(v) => onFilterChange({ ...filters, deliveryType: v === 'All' ? undefined : v })}
        >
          <SelectTrigger className="w-full sm:w-[130px]">
            <SelectValue placeholder="Delivery" />
          </SelectTrigger>
          <SelectContent>
            {deliveryTypes.map((d) => (
              <SelectItem key={d} value={d}>
                {d === 'self-paced' ? 'Self-Paced' : d === 'live' ? 'Live' : d === 'download' ? 'Download' : d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
