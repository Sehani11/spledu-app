'use client'

import { Bell } from 'lucide-react'

import { cn } from '@/lib/utils'

interface NotificationEmptyStateProps {
  compact?: boolean
}

export function NotificationEmptyState({ compact = false }: NotificationEmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'py-6' : 'py-12')}>
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
        <Bell className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="mt-3 body-text-sm font-medium text-foreground">You&apos;re all caught up!</p>
      <p className="mt-1 body-text-xs text-muted-foreground">No notifications yet.</p>
    </div>
  )
}
