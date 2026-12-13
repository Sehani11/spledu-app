'use client'

import { useState } from 'react'

import {
  AlertTriangle,
  Ban,
  CalendarDays,
  CalendarOff,
  CheckCircle,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

import {
  type AffectedSessionData,
  type TutorAvailabilityData,
  useAvailabilityAffectedSessions,
  useCreateAvailability,
  useDeleteAvailability,
  useMyAvailability,
  useUpdateAvailability,
} from '@/hooks/api/use-tutor-availability'

// ─── Constants ────────────────────────────────────────────────────────────────

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] // Mon-first

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]
  return `${d} ${months[m - 1]} ${y}`
}

function timesOverlapClient(s1: string, e1: string, s2: string, e2: string): boolean {
  const toMin = (t: string) => {
    const [h, m] = t.split(':').map(Number)
    return h * 60 + m
  }
  return toMin(s1) < toMin(e2) && toMin(s2) < toMin(e1)
}

function expandDateRange(from: string, to: string): string[] {
  const dates: string[] = []
  const end = new Date(to + 'T12:00:00')
  let cur = new Date(from + 'T12:00:00')
  while (cur <= end) {
    dates.push(cur.toISOString().slice(0, 10))
    cur = new Date(cur.getTime() + 86_400_000)
  }
  return dates
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

// ─── Shared: Excluded Dates Editor ───────────────────────────────────────────
// Used inside both Add and Edit dialogs for RECURRING slots.

function ExcludedDatesEditor({
  excludedDates,
  onChange,
  isPending,
}: {
  excludedDates: string[]
  onChange: (dates: string[]) => void
  isPending?: boolean
}) {
  const [singleDate, setSingleDate] = useState('')
  const [rangeFrom, setRangeFrom] = useState('')
  const [rangeTo, setRangeTo] = useState('')

  function addSingle() {
    if (!singleDate) return
    if (excludedDates.includes(singleDate)) {
      toast.error('Date already excluded')
      return
    }
    onChange([...excludedDates, singleDate].sort())
    setSingleDate('')
  }

  function addRange() {
    if (!rangeFrom || !rangeTo) return
    if (rangeFrom > rangeTo) {
      toast.error("'From' must be before 'To'")
      return
    }
    const newDates = expandDateRange(rangeFrom, rangeTo).filter((d) => !excludedDates.includes(d))
    if (newDates.length === 0) {
      toast.info('All dates in this range are already excluded')
      return
    }
    onChange([...excludedDates, ...newDates].sort())
    setRangeFrom('')
    setRangeTo('')
  }

  function remove(date: string) {
    onChange(excludedDates.filter((d) => d !== date))
  }

  return (
    <div className="space-y-3">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Excluded Dates <span className="normal-case font-normal">(optional — days to skip)</span>
      </Label>

      {/* Current exclusions */}
      {excludedDates.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {excludedDates.map((d) => (
            <span
              key={d}
              className="flex items-center gap-1 rounded-md border bg-muted px-2 py-1 text-xs"
            >
              {formatDisplayDate(d)}
              <button
                type="button"
                onClick={() => remove(d)}
                disabled={isPending}
                className="text-muted-foreground hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Add single */}
      <div className="flex gap-2">
        <Input
          type="date"
          value={singleDate}
          min={todayStr()}
          onChange={(e) => setSingleDate(e.target.value)}
          className="flex-1 h-8 text-sm"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addSingle}
          disabled={!singleDate || isPending}
          className="h-8"
        >
          Exclude Date
        </Button>
      </div>

      {/* Add range */}
      <div className="flex gap-2 items-end">
        <div className="flex-1 space-y-1">
          <Label className="text-xs text-muted-foreground">From</Label>
          <Input
            type="date"
            value={rangeFrom}
            min={todayStr()}
            onChange={(e) => setRangeFrom(e.target.value)}
            className="h-8 text-sm"
          />
        </div>
        <div className="flex-1 space-y-1">
          <Label className="text-xs text-muted-foreground">To</Label>
          <Input
            type="date"
            value={rangeTo}
            min={rangeFrom || todayStr()}
            onChange={(e) => setRangeTo(e.target.value)}
            className="h-8 text-sm"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addRange}
          disabled={!rangeFrom || !rangeTo || isPending}
          className="h-8 shrink-0"
        >
          <CalendarOff className="mr-1 h-3.5 w-3.5" />
          Exclude Range
        </Button>
      </div>
    </div>
  )
}

// ─── Day selector (shared) ───────────────────────────────────────────────────

function DaySelector({
  selected,
  onChange,
  disabledDays = [],
}: {
  selected: number[]
  onChange: (days: number[]) => void
  disabledDays?: number[]
}) {
  function toggle(day: number) {
    if (disabledDays.includes(day)) return
    onChange(selected.includes(day) ? selected.filter((d) => d !== day) : [...selected, day])
  }

  return (
    <div className="flex gap-1.5 flex-wrap">
      {DAY_ORDER.map((day) => {
        const isDisabled = disabledDays.includes(day)
        const isSelected = selected.includes(day)
        return (
          <button
            key={day}
            type="button"
            onClick={() => toggle(day)}
            disabled={isDisabled}
            title={isDisabled ? 'Already have availability on this day' : undefined}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              isDisabled
                ? 'border-border bg-muted text-muted-foreground opacity-40 cursor-not-allowed'
                : isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:bg-muted'
            }`}
          >
            {DAY_LABELS[day]}
          </button>
        )
      })}
    </div>
  )
}

// ─── Edit availability dialog ─────────────────────────────────────────────────

function EditAvailabilityDialog({
  slot,
  open,
  onOpenChange,
}: {
  slot: TutorAvailabilityData
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const updateAvailability = useUpdateAvailability()

  const isRecurring = slot.type === 'RECURRING'

  const [specificDate, setSpecificDate] = useState(slot.specificDate ?? '')
  const [selectedDays, setSelectedDays] = useState<number[]>(slot.daysOfWeek ?? [])
  const [startTime, setStartTime] = useState(slot.startTime)
  const [endTime, setEndTime] = useState(slot.endTime)
  const [repeatUntil, setRepeatUntil] = useState(slot.repeatUntil ?? '')
  const [excludedDates, setExcludedDates] = useState<string[]>(slot.excludedDates ?? [])

  // Reset to slot values when dialog opens
  function resetToSlot() {
    setSpecificDate(slot.specificDate ?? '')
    setSelectedDays(slot.daysOfWeek ?? [])
    setStartTime(slot.startTime)
    setEndTime(slot.endTime)
    setRepeatUntil(slot.repeatUntil ?? '')
    setExcludedDates(slot.excludedDates ?? [])
  }

  function handleSave() {
    if (startTime >= endTime) {
      toast.error('End time must be after start time')
      return
    }
    if (isRecurring && selectedDays.length === 0) {
      toast.error('Select at least one day')
      return
    }

    const payload = isRecurring
      ? {
          id: slot.id,
          daysOfWeek: selectedDays,
          startTime,
          endTime,
          repeatUntil: repeatUntil || null,
          excludedDates,
        }
      : {
          id: slot.id,
          specificDate,
          startTime,
          endTime,
        }

    updateAvailability.mutate(payload, {
      onSuccess: () => onOpenChange(false),
    })
  }

  const daysLabel = slot.daysOfWeek
    .slice()
    .sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b))
    .map((d) => DAY_LABELS[d])
    .join(', ')

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) resetToSlot()
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Availability</DialogTitle>
          <DialogDescription>
            {isRecurring
              ? `Recurring · ${daysLabel}`
              : `Specific Date · ${slot.specificDate ? formatDisplayDate(slot.specificDate) : ''}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {isRecurring ? (
            <>
              <div className="space-y-2">
                <Label>Day(s)</Label>
                <DaySelector selected={selectedDays} onChange={setSelectedDays} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Time</Label>
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>
                  Repeat Until <span className="text-muted-foreground font-normal">(optional)</span>
                </Label>
                <Input
                  type="date"
                  value={repeatUntil}
                  min={todayStr()}
                  onChange={(e) => setRepeatUntil(e.target.value)}
                />
                {repeatUntil && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1"
                    onClick={() => setRepeatUntil('')}
                  >
                    <X className="h-3 w-3" /> Remove end date (repeat indefinitely)
                  </button>
                )}
              </div>

              <ExcludedDatesEditor
                excludedDates={excludedDates}
                onChange={setExcludedDates}
                isPending={updateAvailability.isPending}
              />
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={specificDate}
                  min={todayStr()}
                  onChange={(e) => setSpecificDate(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Time</Label>
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                </div>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={updateAvailability.isPending}>
            {updateAvailability.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Deactivate confirmation dialog ──────────────────────────────────────────

function DeactivateConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onConfirm: () => void
  isPending: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Info className="h-5 w-5 text-blue-500" />
            Deactivate Availability?
          </DialogTitle>
          <DialogDescription className="pt-1 leading-relaxed">
            Deactivating this slot will <strong>stop new bookings</strong> from being
            made during this time window.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40 px-4 py-3 text-sm text-blue-800 dark:text-blue-300">
          <p className="font-medium mb-1">Existing sessions not affected</p>
          <p className="text-blue-700 dark:text-blue-400">
            Sessions that are already scheduled (Pending, Under Review, or Approved)
            will <strong>not</strong> be cancelled. They will continue as planned.
          </p>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={isPending}>
            {isPending ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deactivating…</>
            ) : (
              'Yes, Deactivate'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Delete availability dialog ───────────────────────────────────────────────

function DeleteAvailabilityDialog({
  slot,
  open,
  onOpenChange,
  onConfirm,
  isDeleting,
}: {
  slot: TutorAvailabilityData | null
  open: boolean
  onOpenChange: (o: boolean) => void
  onConfirm: () => void
  isDeleting: boolean
}) {
  const { data: affectedSessions, isLoading: loadingSessions } =
    useAvailabilityAffectedSessions(open && slot ? slot.id : null)

  const hasBlockers =
    affectedSessions !== undefined && affectedSessions.length > 0

  function formatSessionDate(dateStr: string) {
    // dateStr may be an ISO string or "YYYY-MM-DD"
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  const statusLabel: Record<string, string> = {
    PENDING: 'Pending',
    TUTOR_REVIEW: 'Under Review',
    APPROVED: 'Approved',
  }

  const statusColor: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300',
    TUTOR_REVIEW: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    APPROVED: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Trash2 className="h-5 w-5" />
            Delete Availability Slot
          </DialogTitle>
          <DialogDescription>
            This will permanently remove this availability window.
          </DialogDescription>
        </DialogHeader>

        {loadingSessions ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="ml-2 text-sm text-muted-foreground">Checking sessions…</span>
          </div>
        ) : hasBlockers ? (
          <div className="space-y-4">
            {/* Warning banner */}
            <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 px-4 py-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-amber-800 dark:text-amber-300">
                  {affectedSessions.length} active session{affectedSessions.length !== 1 ? 's' : ''} will be affected
                </p>
                <p className="mt-1 text-amber-700 dark:text-amber-400">
                  You must <strong>cancel</strong> the following sessions from your Sessions
                  page before deleting this availability slot.
                </p>
              </div>
            </div>

            {/* Session list */}
            <div className="space-y-2">
              {affectedSessions.map((s: AffectedSessionData) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2.5"
                >
                  <div className="flex flex-col gap-0.5">
                    <p className="text-sm font-medium text-foreground">
                      {s.user.fullName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <Clock className="inline h-3 w-3 mr-1" />
                      {formatSessionDate(String(s.preferredDate))} · {s.preferredTime}
                      {s.hoursBooked ? ` (${s.hoursBooked}h)` : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      statusColor[s.status] ?? 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {statusLabel[s.status] ?? s.status}
                  </span>
                </div>
              ))}
            </div>

            <a
              href="/tutor/sessions"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Go to Sessions page to cancel them
            </a>
          </div>
        ) : (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <p className="font-medium">Are you sure?</p>
            <p className="mt-1 text-destructive/80">
              This availability slot has no upcoming scheduled sessions and can be safely deleted.
            </p>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isDeleting}>
            {hasBlockers ? 'Close' : 'Cancel'}
          </Button>
          {!hasBlockers && !loadingSessions && (
            <Button
              variant="destructive"
              onClick={onConfirm}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting…</>
              ) : (
                'Delete Slot'
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Slot card ────────────────────────────────────────────────────────────────

function AvailabilityCard({
  slot,
  onDeactivateRequest,
  onDeleteRequest,
  onActivate,
  isUpdating,
}: {
  slot: TutorAvailabilityData
  onDeactivateRequest: (slot: TutorAvailabilityData) => void
  onDeleteRequest: (slot: TutorAvailabilityData) => void
  onActivate: (id: string) => void
  isUpdating: boolean
}) {
  const [editOpen, setEditOpen] = useState(false)
  const isRecurring = slot.type === 'RECURRING'

  const daysLabel = isRecurring
    ? slot.daysOfWeek
        .slice()
        .sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b))
        .map((d) => DAY_FULL[d])
        .join(', ')
    : null

  return (
    <>
      <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={isRecurring ? 'default' : 'secondary'}>
              {isRecurring ? (
                <>
                  <RefreshCw className="mr-1 h-3 w-3" />
                  Recurring
                </>
              ) : (
                <>
                  <CalendarDays className="mr-1 h-3 w-3" />
                  Specific Date
                </>
              )}
            </Badge>
            <Badge variant={slot.isActive ? 'active' : 'destructive'} className="text-xs">
              {slot.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>

          {isRecurring ? (
            <p className="text-sm font-medium text-foreground">{daysLabel}</p>
          ) : (
            <p className="text-sm font-medium text-foreground">
              {slot.specificDate ? formatDisplayDate(slot.specificDate) : '—'}
            </p>
          )}

          <p className="text-sm text-muted-foreground">
            <Clock className="mr-1 inline h-3 w-3" />
            {slot.startTime} – {slot.endTime}
          </p>

          {isRecurring && (
            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
              {slot.repeatUntil && <span>Until {formatDisplayDate(slot.repeatUntil)}</span>}
              {slot.excludedDates.length > 0 && (
                <span className="flex items-center gap-1">
                  <CalendarOff className="h-3 w-3" />
                  {slot.excludedDates.length} exclusion
                  {slot.excludedDates.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 sm:shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
                <span className="sr-only">Open menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditOpen(true)}>
                <Pencil className="mr-2 h-3.5 w-3.5" />
                Edit
              </DropdownMenuItem>
              {slot.isActive ? (
                <DropdownMenuItem
                  onClick={() => onDeactivateRequest(slot)}
                  disabled={isUpdating}
                >
                  <Ban className="mr-2 h-3.5 w-3.5" />
                  Deactivate
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={() => onActivate(slot.id)}
                  disabled={isUpdating}
                >
                  <CheckCircle className="mr-2 h-3.5 w-3.5" />
                  Activate
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => onDeleteRequest(slot)}
                className="text-red-600 focus:text-red-600"
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <EditAvailabilityDialog key={slot.updatedAt} slot={slot} open={editOpen} onOpenChange={setEditOpen} />
    </>
  )
}

// ─── Add availability dialog ──────────────────────────────────────────────────

function AddAvailabilityDialog({
  open,
  onOpenChange,
  existingSlots = [],
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  existingSlots?: TutorAvailabilityData[]
}) {
  const createAvailability = useCreateAvailability()

  const [formType, setFormType] = useState<'SPECIFIC_DATE' | 'RECURRING'>('RECURRING')
  const [specificDate, setSpecificDate] = useState('')
  const [selectedDays, setSelectedDays] = useState<number[]>([])
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('17:00')
  const [repeatUntil, setRepeatUntil] = useState('')
  const [excludedDates, setExcludedDates] = useState<string[]>([])

  // Days already covered by any active recurring slot with overlapping time
  const takenDays = Array.from(
    new Set(
      existingSlots
        .filter(
          (s) =>
            s.type === 'RECURRING' &&
            s.isActive &&
            timesOverlapClient(startTime, endTime, s.startTime, s.endTime),
        )
        .flatMap((s) => s.daysOfWeek),
    ),
  )

  // Whether a given date is already covered (by a specific-date OR recurring slot with overlapping time)
  function isSpecificDateTaken(date: string) {
    if (!date) return false
    const dow = new Date(date + 'T12:00:00').getDay()
    return existingSlots.some((s) => {
      if (!s.isActive) return false
      if (!timesOverlapClient(startTime, endTime, s.startTime, s.endTime)) return false
      if (s.type === 'SPECIFIC_DATE') return s.specificDate === date
      if (s.type === 'RECURRING') return s.daysOfWeek.includes(dow)
      return false
    })
  }

  function resetForm() {
    setFormType('RECURRING')
    setSpecificDate('')
    setSelectedDays([])
    setStartTime('09:00')
    setEndTime('17:00')
    setRepeatUntil('')
    setExcludedDates([])
  }

  function handleSubmit() {
    if (startTime >= endTime) {
      toast.error('End time must be after start time')
      return
    }

    if (formType === 'SPECIFIC_DATE') {
      if (!specificDate) {
        toast.error('Please select a date')
        return
      }
      if (isSpecificDateTaken(specificDate)) {
        toast.error('You already have availability covering this date and time')
        return
      }
      createAvailability.mutate(
        { type: 'SPECIFIC_DATE', specificDate, startTime, endTime },
        {
          onSuccess: () => {
            onOpenChange(false)
            resetForm()
          },
        },
      )
    } else {
      if (selectedDays.length === 0) {
        toast.error('Select at least one day')
        return
      }
      createAvailability.mutate(
        {
          type: 'RECURRING',
          daysOfWeek: selectedDays,
          startTime,
          endTime,
          repeatUntil: repeatUntil || undefined,
          excludedDates: excludedDates.length > 0 ? excludedDates : undefined,
        },
        {
          onSuccess: () => {
            onOpenChange(false)
            resetForm()
          },
        },
      )
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) resetForm()
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Availability</DialogTitle>
          <DialogDescription>Set when you are available for learner sessions.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Type selector */}
          <div className="space-y-2">
            <Label>Type</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['RECURRING', 'SPECIFIC_DATE'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFormType(t)}
                  className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                    formType === t
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {t === 'RECURRING' ? (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Recurring
                    </>
                  ) : (
                    <>
                      <CalendarDays className="h-4 w-4" />
                      Specific Date
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>

          {formType === 'SPECIFIC_DATE' ? (
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={specificDate}
                min={todayStr()}
                onChange={(e) => setSpecificDate(e.target.value)}
              />
              {isSpecificDateTaken(specificDate) && (
                <p className="text-xs text-destructive">
                  You already have availability covering this date and time.
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label>Day(s)</Label>
                <DaySelector selected={selectedDays} onChange={setSelectedDays} disabledDays={takenDays} />
                {selectedDays.length === 0 && (
                  <p className="text-xs text-muted-foreground">Select one or more days</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  Repeat Until <span className="text-muted-foreground font-normal">(optional)</span>
                </Label>
                <Input
                  type="date"
                  value={repeatUntil}
                  min={todayStr()}
                  onChange={(e) => setRepeatUntil(e.target.value)}
                />
                {!repeatUntil && (
                  <p className="text-xs text-muted-foreground">
                    Leave blank to repeat indefinitely
                  </p>
                )}
              </div>
            </>
          )}

          {/* Start / End time */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Time</Label>
              <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>End Time</Label>
              <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>

          {/* Excluded dates — only for recurring */}
          {formType === 'RECURRING' && (
            <ExcludedDatesEditor
              excludedDates={excludedDates}
              onChange={setExcludedDates}
              isPending={createAvailability.isPending}
            />
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createAvailability.isPending}>
            {createAvailability.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Adding…
              </>
            ) : (
              'Add Availability'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function TutorAvailabilityManager() {
  const { data: availabilities, isLoading } = useMyAvailability()
  const updateAvailability = useUpdateAvailability()
  const deleteAvailability = useDeleteAvailability()

  const [addOpen, setAddOpen] = useState(false)

  // Deactivate flow
  const [deactivateTarget, setDeactivateTarget] = useState<TutorAvailabilityData | null>(null)

  // Delete flow
  const [deleteTarget, setDeleteTarget] = useState<TutorAvailabilityData | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  function handleActivate(id: string) {
    updateAvailability.mutate({ id, isActive: true })
  }

  function handleDeactivateRequest(slot: TutorAvailabilityData) {
    setDeactivateTarget(slot)
  }

  function handleDeactivateConfirm() {
    if (!deactivateTarget) return
    updateAvailability.mutate(
      { id: deactivateTarget.id, isActive: false },
      { onSettled: () => setDeactivateTarget(null) }
    )
  }

  function handleDeleteRequest(slot: TutorAvailabilityData) {
    setDeleteTarget(slot)
    setDeleteOpen(true)
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return
    deleteAvailability.mutate(deleteTarget.id, {
      onSettled: () => {
        setDeleteOpen(false)
        setDeleteTarget(null)
      },
    })
  }

  const recurring = (availabilities ?? []).filter((s) => s.type === 'RECURRING')
  const specific = (availabilities ?? []).filter((s) => s.type === 'SPECIFIC_DATE')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Availability</h2>
          <p className="text-sm text-muted-foreground">
            Set when learners can book sessions with you.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Availability
        </Button>
      </div>

      <AddAvailabilityDialog open={addOpen} onOpenChange={setAddOpen} existingSlots={availabilities ?? []} />

      {/* Deactivate confirmation dialog */}
      <DeactivateConfirmDialog
        open={!!deactivateTarget}
        onOpenChange={(o) => { if (!o) setDeactivateTarget(null) }}
        onConfirm={handleDeactivateConfirm}
        isPending={updateAvailability.isPending}
      />

      {/* Delete safety dialog */}
      <DeleteAvailabilityDialog
        slot={deleteTarget}
        open={deleteOpen}
        onOpenChange={(o) => {
          setDeleteOpen(o)
          if (!o) setDeleteTarget(null)
        }}
        onConfirm={handleDeleteConfirm}
        isDeleting={deleteAvailability.isPending}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !availabilities || availabilities.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CalendarDays className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-lg font-medium text-foreground">No availability set</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your availability so learners can book sessions with you.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {recurring.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-medium">
                  <RefreshCw className="h-4 w-4" />
                  Recurring
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {recurring.map((slot) => (
                  <AvailabilityCard
                    key={slot.id}
                    slot={slot}
                    onDeactivateRequest={handleDeactivateRequest}
                    onDeleteRequest={handleDeleteRequest}
                    onActivate={handleActivate}
                    isUpdating={updateAvailability.isPending}
                  />
                ))}
              </CardContent>
            </Card>
          )}

          {specific.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-medium">
                  <CalendarDays className="h-4 w-4" />
                  Specific Dates
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {specific
                  .slice()
                  .sort((a, b) => (a.specificDate ?? '').localeCompare(b.specificDate ?? ''))
                  .map((slot) => (
                    <AvailabilityCard
                      key={slot.id}
                      slot={slot}
                      onDeactivateRequest={handleDeactivateRequest}
                      onDeleteRequest={handleDeleteRequest}
                      onActivate={handleActivate}
                      isUpdating={updateAvailability.isPending}
                    />
                  ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
