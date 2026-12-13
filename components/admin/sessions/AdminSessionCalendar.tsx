'use client'

import { useCallback, useMemo, useState } from 'react'
import { Calendar, Views, momentLocalizer } from 'react-big-calendar'
import type { EventProps, ToolbarProps, View } from 'react-big-calendar'
import 'react-big-calendar/lib/css/react-big-calendar.css'

import { ChevronLeft, ChevronRight, Clock, User2, Video } from 'lucide-react'
import moment from 'moment-timezone'

import { formatSessionType, getSessionStatusColor } from '@/components/admin/sessions/session-utils'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'

import { type SessionData, useAllSessions } from '@/hooks/api/use-sessions'

import { getSessionDateTimeUTC } from '@/lib/utils/session-helpers'
import { formatSessionTime, getSystemTimezone } from '@/lib/utils/tz'

const tz = getSystemTimezone()
moment.tz.setDefault(tz)
const localizer = momentLocalizer(moment)

interface CalendarEvent {
  id: string
  title: string
  start: Date
  end: Date
  resource: SessionData
}

function getStatusStyle(status: string) {
  switch (status) {
    case 'APPROVED':
      return { bg: '#16a34a', border: '#15803d' }
    case 'PENDING':
      return { bg: '#d97706', border: '#b45309' }
    case 'COMPLETED':
      return { bg: '#2563eb', border: '#1d4ed8' }
    case 'CANCELLED':
      return { bg: '#6b7280', border: '#4b5563' }
    case 'REJECTED':
      return { bg: '#dc2626', border: '#b91c1c' }
    default:
      return { bg: '#6b7280', border: '#4b5563' }
  }
}

// ── Custom Toolbar ──────────────────────────────────────────────────────────

function CalendarToolbar({ view, label, onNavigate, onView }: ToolbarProps<CalendarEvent>) {
  const views: View[] = ['month', 'week', 'day', 'agenda']

  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => onNavigate('TODAY')}>
          Today
        </Button>
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => onNavigate('PREV')}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => onNavigate('NEXT')}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <span className="text-base font-semibold text-foreground">{label}</span>
      </div>

      <div className="flex items-center gap-1 rounded-lg border p-1">
        {views.map((v) => (
          <Button
            key={v}
            variant={view === v ? 'calender' : 'ghost'}
            size="sm"
            className="h-7 px-3 text-xs capitalize"
            onClick={() => onView(v)}
          >
            {v}
          </Button>
        ))}
      </div>
    </div>
  )
}

// ── Custom Event pill ───────────────────────────────────────────────────────

function EventPill({ event }: EventProps<CalendarEvent>) {
  return (
    <div className="flex items-center gap-1 truncate text-[11px] font-medium leading-tight text-white">
      <Video className="h-2.5 w-2.5 shrink-0 opacity-80" />
      <span className="truncate">{event.title}</span>
    </div>
  )
}

// ── Session detail sheet ────────────────────────────────────────────────────

function SessionDetailSheet({
  session,
  onClose,
}: {
  session: SessionData | null
  onClose: () => void
}) {
  const statusColor = session ? getSessionStatusColor(session.status) : ''

  return (
    <Sheet open={!!session} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto p-6">
        <SheetHeader>
          <SheetTitle>Session Details</SheetTitle>
        </SheetHeader>

        {session && (
          <div className="mt-6 flex flex-col gap-5">
            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                <Video className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-foreground">
                  {formatSessionType(session.sessionType)} Session
                </p>
                <Badge className={`${statusColor} border text-[11px] mt-1`} variant="outline">
                  {session.status}
                </Badge>
              </div>
            </div>

            {/* Details */}
            <div className="flex flex-col gap-2.5 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4 shrink-0" />
                <span>{formatSessionTime(session.preferredTime, tz)}</span>
              </div>
              {session.user && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <User2 className="h-4 w-4 shrink-0" />
                  <span>
                    Learner:{' '}
                    <span className="font-medium text-foreground">{session.user.fullName}</span>
                  </span>
                </div>
              )}
              {session.tutor && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <User2 className="h-4 w-4 shrink-0" />
                  <span>
                    Tutor:{' '}
                    <span className="font-medium text-foreground">{session.tutor.fullName}</span>
                  </span>
                </div>
              )}
              {session.programme && (
                <div className="flex items-start gap-2 text-muted-foreground">
                  <span className="mt-0.5">Course:</span>
                  <span className="font-medium text-foreground">{session.programme.title}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-muted-foreground">
                <span>Type:</span>
                <span className="font-medium text-foreground capitalize">
                  {session.sessionCategory.toLowerCase()}
                </span>
              </div>
            </div>

            {/* Notes */}
            {session.notes && (
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="mb-1 font-medium text-foreground">Notes</p>
                <p className="text-muted-foreground">{session.notes}</p>
              </div>
            )}

            {/* Rejection reason */}
            {session.rejectionReason && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
                <p className="mb-1 font-medium text-red-800">Rejection Reason</p>
                <p className="text-red-700">{session.rejectionReason}</p>
              </div>
            )}

            {/* Join button */}
            {session.videoLink && session.status === 'APPROVED' && (
              <a
                href={session.videoLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-green-700 transition-colors"
              >
                <Video className="h-4 w-4" />
                Join Session
              </a>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

// ── Main component ──────────────────────────────────────────────────────────

export function AdminSessionCalendar() {
  const [view, setView] = useState<View>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? Views.DAY : Views.WEEK,
  )
  const [date, setDate] = useState(new Date())
  const [selectedSession, setSelectedSession] = useState<SessionData | null>(null)

  const { data: sessionsData, isLoading } = useAllSessions(undefined, 1, 200)
  const sessions = sessionsData?.items ?? []

  const events = useMemo<CalendarEvent[]>(() => {
    return sessions
      .filter((s) => s.status !== 'CANCELLED' && s.status !== 'REJECTED')
      .map((session) => {
        const start = getSessionDateTimeUTC(session.preferredDate, session.preferredTime)
        const end = new Date(start.getTime() + 60 * 60 * 1000)
        return {
          id: session.id,
          title: `${session.user?.fullName ?? 'Learner'} · ${formatSessionType(session.sessionType)}`,
          start,
          end,
          resource: session,
        }
      })
  }, [sessions])

  const eventStyleGetter = useCallback((event: CalendarEvent) => {
    const { bg, border } = getStatusStyle(event.resource.status)
    return {
      style: {
        backgroundColor: bg,
        borderLeftColor: border,
        color: '#fff',
        border: 'none',
        borderLeft: `3px solid ${border}`,
        borderRadius: '4px',
        fontSize: '11px',
        cursor: 'pointer',
      },
    }
  }, [])

  const handleSelectEvent = useCallback((event: CalendarEvent) => {
    setSelectedSession(event.resource)
  }, [])

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <>
      <div className="rbc-calendar-container rounded-lg border bg-card p-4 shadow-sm">
        {/* Context note */}
        <div className="mb-3 flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
          <span className="font-medium">Admin-created slots only.</span>
          <span className="text-blue-600/80 dark:text-blue-400/80">
            This calendar shows sessions booked through admin-managed time slots. Tutor-availability bookings appear in the session list.
          </span>
        </div>

        {/* Legend */}
        <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          {[
            { label: 'Approved', color: '#16a34a' },
            { label: 'Pending', color: '#d97706' },
            { label: 'Completed', color: '#2563eb' },
          ].map(({ label, color }) => (
            <span key={label} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
              {label}
            </span>
          ))}
        </div>

        <div className="overflow-x-auto">
          <Calendar<CalendarEvent>
            localizer={localizer}
            events={events}
            view={view}
            date={date}
            onView={setView}
            onNavigate={setDate}
            onSelectEvent={handleSelectEvent}
            eventPropGetter={eventStyleGetter}
            style={{ height: 680, minWidth: view === Views.WEEK ? 600 : undefined }}
            min={new Date(0, 0, 0, 7, 0)}
            max={new Date(0, 0, 0, 22, 0)}
            components={{
              toolbar: CalendarToolbar as React.ComponentType<ToolbarProps<CalendarEvent>>,
              event: EventPill,
            }}
            popup
          />
        </div>
      </div>

      <SessionDetailSheet session={selectedSession} onClose={() => setSelectedSession(null)} />
    </>
  )
}
