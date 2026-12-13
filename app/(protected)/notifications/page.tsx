'use client'

import { useState } from 'react'
import { CheckCheck } from 'lucide-react'

import { useRequireAuth } from '@/providers/AuthProvider'
import { useNotifications, useUnreadCount, useMarkAllAsRead } from '@/hooks/api/use-notifications'
import { NotificationItem } from '@/components/notifications/NotificationItem'
import { NotificationEmptyState } from '@/components/notifications/NotificationEmptyState'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const PAGE_LIMIT = 20

export default function NotificationsPage() {
  const { status } = useRequireAuth()
  const [page, setPage] = useState(1)

  const { data: unreadData } = useUnreadCount()
  const { data, isLoading } = useNotifications({ page, limit: PAGE_LIMIT })
  const markAllAsRead = useMarkAllAsRead()

  const unreadCount = unreadData?.count ?? 0
  const notifications = data?.notifications ?? []
  const pagination = data?.pagination
  const totalPages = pagination ? Math.ceil(pagination.total / pagination.limit) : 1

  if (status === 'loading') {
    return <NotificationsPageSkeleton />
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Notifications
            {unreadCount > 0 && (
              <span className="ml-2 body-text-sm font-normal text-muted-foreground">
                ({unreadCount} unread)
              </span>
            )}
          </h1>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllAsRead.mutate()}
            disabled={markAllAsRead.isPending}
          >
            <CheckCheck className="mr-1.5 h-4 w-4" />
            Mark all as read
          </Button>
        )}
      </div>

      {isLoading ? (
        <NotificationsListSkeleton />
      ) : notifications.length === 0 ? (
        <NotificationEmptyState />
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {notifications.map((notification) => (
              <NotificationItem key={notification.id} notification={notification} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <span className="body-text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function NotificationsPageSkeleton() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Skeleton className="mb-6 h-8 w-48" />
      <NotificationsListSkeleton />
    </div>
  )
}

function NotificationsListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-start gap-3 rounded-lg border p-4">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  )
}
