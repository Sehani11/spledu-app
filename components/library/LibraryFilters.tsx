'use client'

import { Search } from 'lucide-react'

import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface LibraryFiltersBarProps {
  filters: { type?: string; category?: string; search?: string }
  onFilterChange: (filters: { type?: string; category?: string; search?: string }) => void
}

const types = ['All', 'course', 'material', 'video', 'document']
const categories = [
  'All',
  'General',
  'Business',
  'Exam Prep',
  'Professional',
  'Academic',
  'Citizenship',
]

export const LibraryFiltersBar = ({ filters, onFilterChange }: LibraryFiltersBarProps) => {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search library..."
          className="pl-9"
          value={filters.search || ''}
          onChange={(e) => onFilterChange({ ...filters, search: e.target.value || undefined })}
        />
      </div>
      <div className="flex gap-2">
        <Select
          value={filters.type || 'All'}
          onValueChange={(v) => onFilterChange({ ...filters, type: v === 'All' ? undefined : v })}
        >
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            {types.map((t) => (
              <SelectItem key={t} value={t}>
                {t === 'All' ? 'All Types' : t.charAt(0).toUpperCase() + t.slice(1)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.category || 'All'}
          onValueChange={(v) =>
            onFilterChange({ ...filters, category: v === 'All' ? undefined : v })
          }
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
