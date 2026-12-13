'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck } from 'lucide-react'

import { useSession } from '@/providers/AuthProvider'
import { useNotifications, useUnreadCount, useMarkAllAsRead } from '@/hooks/api/use-notifications'
import { useRealtimeNotifications } from '@/hooks/use-realtime-notifications'
import { NotificationItem } from './NotificationItem'
import { NotificationEmptyState } from './NotificationEmptyState'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const { session } = useSession()

  // Wire realtime updates
  useRealtimeNotifications(session?.user.id)

  const { data: unreadData } = useUnreadCount()
  const { data: notificationsData, isLoading } = useNotifications({ page: 1, limit: 5 })
  const markAllAsRead = useMarkAllAsRead()

  const unreadCount = unreadData?.count ?? 0
  const notifications = notificationsData?.notifications ?? []

  const handleMarkAllRead = () => {
    markAllAsRead.mutate()
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9"
          aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white"
              aria-hidden="true"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="body-text-sm font-semibold">Notifications</h3>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto px-2 py-1 body-text-xs"
              onClick={handleMarkAllRead}
              disabled={markAllAsRead.isPending}
            >
              <CheckCheck className="mr-1 h-3 w-3" />
              Mark all read
            </Button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-start gap-3">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-2 w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <NotificationEmptyState compact />
          ) : (
            <div className="flex flex-col gap-2 p-2">
              {notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  compact
                  onNavigate={() => setOpen(false)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="border-t px-4 py-2">
          <Link
            href="/notifications"
            className="block w-full text-center body-text-xs font-medium text-primary hover:underline"
            onClick={() => setOpen(false)}
          >
            View all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
