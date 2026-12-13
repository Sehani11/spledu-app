'use client'

import { useRouter } from 'next/navigation'
import { formatDistanceToNow } from 'date-fns'
import { Bell, Calendar, CreditCard } from 'lucide-react'

import { useMarkAsRead, type NotificationData } from '@/hooks/api/use-notifications'
import { cn } from '@/lib/utils'

const typeIconMap: Record<string, React.ElementType> = {
  PAYMENT_APPROVED: CreditCard,
  PAYMENT_REJECTED: CreditCard,
  NEW_PAYMENT_PROOF: CreditCard,
  SESSION_APPROVED: Calendar,
  SESSION_REJECTED: Calendar,
  SESSION_TUTOR_REVIEW: Calendar,
  SESSION_TUTOR_REJECTED: Calendar,
  SESSION_RESCHEDULED: Calendar,
  SESSION_CANCELLED: Calendar,
  NEW_SESSION_REQUEST: Calendar,
}

const TUTOR_SESSION_TYPES = new Set([
  'SESSION_TUTOR_REVIEW',
  'SESSION_TUTOR_REJECTED',
])

function getNotificationLink(notification: NotificationData): string | null {
  const metadata = notification.metadata
  if (!metadata) return null

  if (metadata.paymentId && notification.type === 'NEW_PAYMENT_PROOF') return '/admin/payments'
  if (metadata.paymentId) return '/payments'
  if (metadata.sessionId && notification.type === 'NEW_SESSION_REQUEST') return '/admin/sessions'
  if (metadata.sessionId && TUTOR_SESSION_TYPES.has(notification.type)) return '/tutor/sessions'
  if (metadata.sessionId) return '/my-sessions'
  return null
}

interface NotificationItemProps {
  notification: NotificationData
  compact?: boolean
  onNavigate?: () => void
}

export function NotificationItem({ notification, compact = false, onNavigate }: NotificationItemProps) {
  const router = useRouter()
  const markAsRead = useMarkAsRead()

  const Icon = typeIconMap[notification.type] || Bell

  const handleClick = () => {
    if (!notification.isRead) {
      markAsRead.mutate(notification.id)
    }

    const link = getNotificationLink(notification)
    if (link) {
      onNavigate?.()
      router.push(link)
    }
  }

  const timeAgo = formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        'flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-accent',
        !notification.isRead && 'border-l-2 border-primary bg-muted/50',
        notification.isRead && 'border-l-2 border-transparent',
      )}
      aria-label={`${notification.isRead ? '' : 'Unread: '}${notification.title}`}
    >
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn('body-text-sm', !notification.isRead ? 'font-semibold' : 'font-normal')}>
          {notification.title}
        </p>
        <p className={cn('body-text-xs text-muted-foreground', compact ? 'line-clamp-1' : 'line-clamp-2')}>
          {notification.message}
        </p>
        <p className="body-text-xs text-muted-foreground mt-0.5">{timeAgo}</p>
      </div>
      {!notification.isRead && (
        <div className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
      )}
    </button>
  )
}
