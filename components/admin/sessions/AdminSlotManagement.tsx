'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertTriangle,
  Ban,
  CheckCircle,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  MoreHorizontal,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import {
  type AdminSlotData,
  type AdminSlotSession,
  type RecurringTemplateData,
  useAllSlots,
  useAdminSlotsPaginated,
  useCreateRecurringSlots,
  useCreateSlot,
  useDeleteRecurringTemplate,
  useDeleteSlot,
  useRecurringTemplates,
  useTemplateAffectedSessions,
  useUpdateSlot,
} from '@/hooks/api/use-session-slots'

import {
  type CreateRecurringSlotFormData,
  type CreateSlotFormData,
  DAY_NAMES,
  createRecurringSlotSchema,
  createSlotSchema,
} from '@/lib/validations/session'

import { TablePagination } from '@/components/shared/TablePagination'
import { TableSearchInput } from '@/components/shared/TableSearchInput'
import { TableRefreshButton } from '@/components/shared/TableRefreshButton'
import { SortableTableHead } from '@/components/shared/SortableTableHead'
import { TableLoadingSkeleton } from '@/components/shared/TableLoadingSkeleton'
import { useDebounce } from '@/hooks/useDebounce'
import { PAGE_SIZE } from '@/lib/constants/pagination'

function formatDate(dateStr: string) {
  return new Date(dateStr.split('T')[0] + 'T00:00:00').toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** Normalise HH:MM:SS → HH:MM so API values and input values compare correctly. */
function toHHMM(t: string): string {
  return t.slice(0, 5)
}

/** Returns true if [aStart, aEnd) overlaps [bStart, bEnd). All times are HH:MM. */
function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toHHMM(aStart) < toHHMM(bEnd) && toHHMM(aEnd) > toHHMM(bStart)
}

function isSlotExpiredAvailable(slot: AdminSlotData): boolean {
  if (!slot.isActive) return false
  const hasActiveSession = slot.sessions.some((s) =>
    ['PENDING', 'TUTOR_REVIEW', 'APPROVED'].includes(s.status)
  )
  if (hasActiveSession) return false
  const slotDate = new Date(slot.date.split('T')[0] + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return slotDate < today
}

function SlotStatusBadge({ slot }: { slot: AdminSlotData }) {
  const isBooked = slot.sessions.length > 0
  if (isBooked) {
    const hasPending = slot.sessions.some((s) => s.status === 'PENDING')
    const hasApproved = slot.sessions.some((s) => s.status === 'APPROVED')
    if (hasApproved)
      return <Badge className="bg-green-100 text-green-700 border-green-200">Booked</Badge>
    if (hasPending)
      return <Badge className="bg-amber-100 text-amber-700 border-amber-200">Pending</Badge>
  }
  if (isSlotExpiredAvailable(slot))
    return <Badge className="bg-red-100 text-red-700 border-red-200">Expired</Badge>
  return slot.isActive ? (
    <Badge className="bg-blue-100 text-blue-700 border-blue-200">Available</Badge>
  ) : (
    <Badge variant="secondary">Inactive</Badge>
  )
}

function SessionTypeBadge({ sessionType }: { sessionType: 'ONE_ON_ONE' | 'GROUP' }) {
  return <Badge variant="outline">{sessionType === 'ONE_ON_ONE' ? '1-on-1' : 'Group'}</Badge>
}

// ─── One-time slot form ───────────────────────────────────────────────────────

function OneTimeSlotForm({ onCreated }: { onCreated?: () => void }) {
  const createSlot = useCreateSlot()
  const { data: existingSlots } = useAllSlots()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateSlotFormData>({
    resolver: zodResolver(createSlotSchema),
    defaultValues: { sessionType: 'ONE_ON_ONE' },
  })

  const sessionType = watch('sessionType')
  const selectedDate = watch('date')
  const startTime = watch('startTime')
  const endTime = watch('endTime')

  // Slots on the selected date with the same session type
  const slotsOnDate = selectedDate
    ? (existingSlots ?? []).filter(
        (s) => s.date.split('T')[0] === selectedDate && s.sessionType === sessionType
      )
    : []

  // Conflict: any existing slot of the same type on the same date whose time range overlaps
  const conflictingSlot =
    !!selectedDate && !!startTime && !!endTime
      ? slotsOnDate.find((s) => timesOverlap(startTime, endTime, s.startTime, s.endTime))
      : undefined

  const onSubmit = (data: CreateSlotFormData) => {
    createSlot.mutate(data, {
      onSuccess: () => {
        reset()
        onCreated?.()
      },
    })
  }

  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const minDate = tomorrow.toISOString().split('T')[0]

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1">
        <Label>Session Type *</Label>
        <Select
          value={sessionType}
          onValueChange={(v) =>
            setValue('sessionType', v as 'ONE_ON_ONE' | 'GROUP', { shouldValidate: true })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Select session type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ONE_ON_ONE">1-on-1</SelectItem>
            <SelectItem value="GROUP">Group</SelectItem>
          </SelectContent>
        </Select>
        {errors.sessionType && (
          <p className="text-sm text-destructive">{errors.sessionType.message}</p>
        )}
      </div>

      <div className="space-y-1">
        <Label htmlFor="slot-date">Date *</Label>
        <Input id="slot-date" type="date" min={minDate} {...register('date')} />
        {errors.date && <p className="text-sm text-destructive">{errors.date.message}</p>}
        {slotsOnDate.length > 0 && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
            <p className="font-medium mb-1">Existing slots on this date:</p>
            <ul className="space-y-0.5">
              {slotsOnDate.map((s) => (
                <li key={s.id}>
                  {s.startTime}–{s.endTime} ({s.sessionType === 'ONE_ON_ONE' ? '1-on-1' : 'Group'})
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="slot-start">Start Time *</Label>
          <Input id="slot-start" type="time" {...register('startTime')} />
          {errors.startTime && (
            <p className="text-sm text-destructive">{errors.startTime.message}</p>
          )}
        </div>
        <div className="space-y-1">
          <Label htmlFor="slot-end">End Time *</Label>
          <Input id="slot-end" type="time" {...register('endTime')} />
          {errors.endTime && <p className="text-sm text-destructive">{errors.endTime.message}</p>}
        </div>
      </div>

      {conflictingSlot && (
        <p className="text-sm text-destructive">
          This time overlaps with an existing slot ({toHHMM(conflictingSlot.startTime)}–{toHHMM(conflictingSlot.endTime)}).
        </p>
      )}

      <Button type="submit" disabled={createSlot.isPending || !!conflictingSlot} className="w-full">
        {createSlot.isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Creating...
          </>
        ) : (
          'Create Slot'
        )}
      </Button>
    </form>
  )
}

// ─── Recurring slot form ──────────────────────────────────────────────────────

function RecurringSlotForm({ onCreated }: { onCreated?: () => void }) {
  const createRecurring = useCreateRecurringSlots()
  const { data: templates } = useRecurringTemplates()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateRecurringSlotFormData>({
    resolver: zodResolver(createRecurringSlotSchema),
    defaultValues: { sessionType: 'ONE_ON_ONE' },
  })

  const dayOfWeek = watch('dayOfWeek')
  const sessionType = watch('sessionType')
  const startTime = watch('startTime')
  const endTime = watch('endTime')

  // Templates for the selected day with the same session type
  const templatesOnDay =
    dayOfWeek !== undefined
      ? (templates ?? []).filter((t) => t.dayOfWeek === dayOfWeek && t.sessionType === sessionType)
      : []

  // Conflict: any existing template of the same type on the same day whose time range overlaps
  const conflictingTemplate =
    dayOfWeek !== undefined && !!startTime && !!endTime
      ? templatesOnDay.find((t) => timesOverlap(startTime, endTime, t.startTime, t.endTime))
      : undefined

  const onSubmit = (data: CreateRecurringSlotFormData) => {
    createRecurring.mutate(data, {
      onSuccess: () => {
        reset()
        onCreated?.()
      },
    })
  }

  // Minimum "repeat until" is next week
  const nextWeek = new Date()
  nextWeek.setDate(nextWeek.getDate() + 7)
  const minUntil = nextWeek.toISOString().split('T')[0]

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1">
        <Label>Session Type *</Label>
        <Select
          value={sessionType}
          onValueChange={(v) =>
            setValue('sessionType', v as 'ONE_ON_ONE' | 'GROUP', { shouldValidate: true })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Select session type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ONE_ON_ONE">1-on-1</SelectItem>
            <SelectItem value="GROUP">Group</SelectItem>
          </SelectContent>
        </Select>
        {errors.sessionType && (
          <p className="text-sm text-destructive">{errors.sessionType.message}</p>
        )}
      </div>

      <div className="space-y-1">
        <Label>Day of Week *</Label>
        <Select
          value={dayOfWeek !== undefined ? String(dayOfWeek) : ''}
          onValueChange={(v) => setValue('dayOfWeek', Number(v), { shouldValidate: true })}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select a day…" />
          </SelectTrigger>
          <SelectContent>
            {DAY_NAMES.map((name, i) => (
              <SelectItem key={i} value={String(i)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.dayOfWeek && <p className="text-sm text-destructive">{errors.dayOfWeek.message}</p>}
        {templatesOnDay.length > 0 && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
            <p className="font-medium mb-1">Existing recurring slots on this day:</p>
            <ul className="space-y-0.5">
              {templatesOnDay.map((t) => (
                <li key={t.id}>
                  {t.startTime}–{t.endTime} ({t.sessionType === 'ONE_ON_ONE' ? '1-on-1' : 'Group'})
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="rec-start">Start Time *</Label>
          <Input id="rec-start" type="time" {...register('startTime')} />
          {errors.startTime && (
            <p className="text-sm text-destructive">{errors.startTime.message}</p>
          )}
        </div>
        <div className="space-y-1">
          <Label htmlFor="rec-end">End Time *</Label>
          <Input id="rec-end" type="time" {...register('endTime')} />
          {errors.endTime && <p className="text-sm text-destructive">{errors.endTime.message}</p>}
        </div>
      </div>

      {conflictingTemplate && (
        <p className="text-sm text-destructive">
          This time overlaps with an existing recurring slot ({toHHMM(conflictingTemplate.startTime)}–{toHHMM(conflictingTemplate.endTime)}).
        </p>
      )}

      <div className="space-y-1">
        <Label htmlFor="rec-until">Repeat Until *</Label>
        <Input id="rec-until" type="date" min={minUntil} {...register('repeatUntil')} />
        {errors.repeatUntil && (
          <p className="text-sm text-destructive">{errors.repeatUntil.message}</p>
        )}
        <p className="text-xs text-muted-foreground">
          Slots will be generated for every matching weekday up to this date.
        </p>
      </div>

      <Button type="submit" disabled={createRecurring.isPending || !!conflictingTemplate} className="w-full">
        {createRecurring.isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Generating slots...
          </>
        ) : (
          'Create Recurring Slots'
        )}
      </Button>
    </form>
  )
}

// ─── Combined create dialog ───────────────────────────────────────────────────

function CreateSlotDialog({ onCreated }: { onCreated?: () => void }) {
  const [open, setOpen] = useState(false)

  const handleCreated = () => {
    setOpen(false)
    onCreated?.()
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Slot
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Available Slot</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="one-time">
          <TabsList className="w-full">
            <TabsTrigger value="one-time" className="flex-1">
              One-time
            </TabsTrigger>
            <TabsTrigger value="recurring" className="flex-1">
              <Repeat className="mr-1.5 h-3.5 w-3.5" />
              Recurring
            </TabsTrigger>
          </TabsList>
          <TabsContent value="one-time" className="mt-4">
            <OneTimeSlotForm onCreated={handleCreated} />
          </TabsContent>
          <TabsContent value="recurring" className="mt-4">
            <RecurringSlotForm onCreated={handleCreated} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

// ─── Deactivate slot dialog ───────────────────────────────────────────

function DeactivateSlotDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onConfirm: () => void
  isPending: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Info className="h-5 w-5 text-blue-500" />
            Deactivate Slot?
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          Deactivating this slot will <strong>hide it from new bookings</strong>. Learners
          will not be able to select it.
        </p>

        <div className="rounded-md border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40 px-4 py-3 text-sm">
          <p className="font-medium text-blue-800 dark:text-blue-300 mb-1">Existing sessions not affected</p>
          <p className="text-blue-700 dark:text-blue-400">
            Sessions already booked into this slot (Pending, Under Review, or Approved)
            will <strong>not</strong> be cancelled and will proceed as scheduled.
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={isPending}>
            {isPending
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deactivating…</>
              : 'Yes, Deactivate'
            }
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Delete slot dialog ───────────────────────────────────────────────

function DeleteSlotDialog({
  slot,
  open,
  onOpenChange,
}: {
  slot: AdminSlotData
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const deleteSlot = useDeleteSlot()
  const activeSessions = slot.sessions.filter((s) =>
    ['PENDING', 'TUTOR_REVIEW', 'APPROVED'].includes(s.status)
  )
  const hasBlockers = activeSessions.length > 0

  function handleDelete() {
    deleteSlot.mutate(slot.id, {
      onSuccess: () => onOpenChange(false),
    })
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

  function formatSessionDate(dateStr: string) {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Trash2 className="h-5 w-5" />
            Delete Slot
          </DialogTitle>
        </DialogHeader>

        {hasBlockers ? (
          <div className="space-y-4">
            {/* Warning banner */}
            <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 px-4 py-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-amber-800 dark:text-amber-300">
                  {activeSessions.length} active session{activeSessions.length !== 1 ? 's' : ''} booked into this slot
                </p>
                <p className="mt-1 text-amber-700 dark:text-amber-400">
                  You must <strong>cancel</strong> the sessions below from the Sessions page
                  before this slot can be deleted.
                </p>
              </div>
            </div>

            {/* Session list */}
            <div className="space-y-2">
              {activeSessions.map((s: AdminSlotSession) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2.5"
                >
                  <div className="flex flex-col gap-0.5">
                    <p className="text-sm font-medium text-foreground">{s.user.fullName}</p>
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
              href="/admin/sessions"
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
              This slot has no upcoming booked sessions and can be safely deleted. This
              action cannot be undone.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={deleteSlot.isPending}>
            {hasBlockers ? 'Close' : 'Cancel'}
          </Button>
          {!hasBlockers && (
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteSlot.isPending}
            >
              {deleteSlot.isPending
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting…</>
                : 'Delete Slot'
              }
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Delete template dialog ───────────────────────────────────────────

function DeleteTemplateDialog({
  template,
  open,
  onOpenChange,
}: {
  template: RecurringTemplateData
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const deleteTemplate = useDeleteRecurringTemplate()
  const { data: activeSessions = [], isLoading } = useTemplateAffectedSessions(template.id)

  const hasBlockers = activeSessions.length > 0

  function handleDelete() {
    deleteTemplate.mutate(template.id, {
      onSuccess: () => onOpenChange(false),
    })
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

  function formatSessionDate(dateStr: string) {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Trash2 className="h-5 w-5" />
            Delete Recurring Template
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex h-24 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : hasBlockers ? (
          <div className="space-y-4">
            {/* Warning banner */}
            <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 px-4 py-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-amber-800 dark:text-amber-300">
                  {activeSessions.length} active session{activeSessions.length !== 1 ? 's' : ''} on upcoming slots
                </p>
                <p className="mt-1 text-amber-700 dark:text-amber-400">
                  You must <strong>cancel</strong> the sessions below from the Sessions page
                  before this recurring template can be deleted.
                </p>
              </div>
            </div>

            {/* Session list */}
            <div className="space-y-2">
              {activeSessions.map((s: AdminSlotSession) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2.5"
                >
                  <div className="flex flex-col gap-0.5">
                    <p className="text-sm font-medium text-foreground">{s.user.fullName}</p>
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
              href="/admin/sessions"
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
              This will delete the <strong>{DAY_NAMES[template.dayOfWeek]}</strong> template
              and all its future unbooked slots. This action cannot be undone.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={deleteTemplate.isPending || isLoading}>
            {hasBlockers ? 'Close' : 'Cancel'}
          </Button>
          {!hasBlockers && !isLoading && (
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteTemplate.isPending}
            >
              {deleteTemplate.isPending
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting…</>
                : 'Delete Template'
              }
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Recurring templates table ────────────────────────────────────────────────

function RecurringTemplatesSection() {
  const { data: templates, isLoading } = useRecurringTemplates()
  const deleteTemplate = useDeleteRecurringTemplate()
  const [deleteTarget, setDeleteTarget] = useState<RecurringTemplateData | null>(null)
  const [page, setPage] = useState(1)

  const total = templates?.length ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pagedTemplates = (templates ?? []).slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (!templates || templates.length === 0) {
    return (
      <div className="rounded-lg border bg-muted/50 p-6 text-center">
        <p className="text-sm text-muted-foreground">
          No recurring slot templates yet. Use the <strong>Recurring</strong> tab when adding a
          slot.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Day</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Session Type</TableHead>
              <TableHead>Repeat Until</TableHead>
              <TableHead>Upcoming Slots</TableHead>
              <TableHead className="w-16 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagedTemplates.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{DAY_NAMES[t.dayOfWeek]}s</TableCell>
                <TableCell>
                  {t.startTime} – {t.endTime}
                </TableCell>
                <TableCell>
                  <SessionTypeBadge sessionType={t.sessionType} />
                </TableCell>
                <TableCell>{formatDate(t.repeatUntil)}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{t.upcomingSlotsCount}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget(t)}
                    className="text-destructive hover:text-destructive"
                    title="Delete template and future slots"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        page={currentPage}
        pageCount={pageCount}
        from={(currentPage - 1) * PAGE_SIZE + 1}
        to={Math.min(currentPage * PAGE_SIZE, total)}
        total={total}
        onPageChange={setPage}
      />

      {deleteTarget && (
        <DeleteTemplateDialog
          template={deleteTarget}
          open={!!deleteTarget}
          onOpenChange={(v) => !v && setDeleteTarget(null)}
        />
      )}
    </>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function AdminSlotManagement() {
  // Server-side pagination (like /admin/payments). The create form fetches the
  // full list separately via useAllSlots for conflict detection.
  const [slotPage, setSlotPage] = useState(1)
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebounce(search, 400)
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  const { data, isLoading, isError, refetch, isFetching } = useAdminSlotsPaginated(
    slotPage,
    PAGE_SIZE,
    debouncedSearch,
    sortOrder
  )
  const updateSlot = useUpdateSlot()

  const handleSearchChange = (val: string) => {
    setSearch(val)
    setSlotPage(1)
  }

  const handleSortToggle = () => {
    setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))
    setSlotPage(1)
  }

  // Deactivate flow
  const [deactivateTarget, setDeactivateTarget] = useState<AdminSlotData | null>(null)

  // Delete flow
  const [deleteTarget, setDeleteTarget] = useState<AdminSlotData | null>(null)

  const slots = data?.items ?? []
  const pagination = data?.pagination

  function handleDeactivateConfirm() {
    if (!deactivateTarget) return
    updateSlot.mutate(
      { slotId: deactivateTarget.id, data: { isActive: false } },
      {
        onSuccess: () => {
          toast.success('Slot deactivated')
          setDeactivateTarget(null)
        },
      }
    )
  }

  function handleActivate(slot: AdminSlotData) {
    updateSlot.mutate(
      { slotId: slot.id, data: { isActive: true } },
      { onSuccess: () => toast.success('Slot activated') }
    )
  }

  return (
    <div className="space-y-6">
      {/* Individual slots */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle>Available Consultation Time Slots</CardTitle>
              <CardDescription>
                Manage bookable consultation session slots for learners. Active slots appear in the learner
                scheduling calendar.
              </CardDescription>
            </div>
            <CreateSlotDialog />
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center mb-4">
            <TableSearchInput
              value={search}
              onChange={handleSearchChange}
              placeholder="Search slots..."
            />
            <TableRefreshButton
              onRefetch={refetch}
              isFetching={isFetching}
              title="Reload slots"
            />
          </div>

          {isLoading ? (
            <TableLoadingSkeleton />
          ) : isError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              Failed to load slots. Please refresh.
            </div>
          ) : !slots || slots.length === 0 ? (
            <div className="rounded-lg border bg-muted/50 p-8 text-center">
              <p className="text-muted-foreground">
                {search
                  ? "No slots found matching your search."
                  : "No slots created yet. Add your first slot to let learners book sessions."}
              </p>
            </div>
          ) : (
            <>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableTableHead
                      label="Date"
                      sortOrder={sortOrder}
                      onToggle={handleSortToggle}
                    />
                    <TableHead>Time</TableHead>
                    <TableHead>Session Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead className="w-24 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {slots.map((slot) => (
                      <TableRow key={slot.id}>
                        <TableCell className="font-medium">{formatDate(slot.date)}</TableCell>
                        <TableCell>
                          {slot.startTime} – {slot.endTime}
                        </TableCell>
                        <TableCell>
                          <SessionTypeBadge sessionType={slot.sessionType} />
                        </TableCell>
                        <TableCell>
                          <SlotStatusBadge slot={slot} />
                        </TableCell>
                        <TableCell>
                          {slot.recurringTemplateId ? (
                            <Badge variant="outline" className="gap-1 text-xs">
                              <Repeat className="h-3 w-3" />
                              Recurring
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">One-time</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                                <span className="sr-only">Open menu</span>
                              </Button>
                            </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {slot.isActive ? (
                                  <DropdownMenuItem
                                    onClick={() => setDeactivateTarget(slot)}
                                    disabled={updateSlot.isPending}
                                  >
                                    <Ban className="mr-2 h-3.5 w-3.5" />
                                    Deactivate
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    onClick={() => handleActivate(slot)}
                                    disabled={updateSlot.isPending}
                                  >
                                    <CheckCircle className="mr-2 h-3.5 w-3.5" />
                                    Activate
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={() => setDeleteTarget(slot)}
                                  className="text-red-600 focus:text-red-600"
                                >
                                  <Trash2 className="mr-2 h-3.5 w-3.5" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
            <TablePagination
              page={pagination?.page ?? 1}
              pageCount={pagination?.pageCount ?? 1}
              from={pagination ? (pagination.page - 1) * pagination.pageSize + 1 : 0}
              to={pagination ? Math.min(pagination.page * pagination.pageSize, pagination.total) : 0}
              total={pagination?.total ?? 0}
              onPageChange={setSlotPage}
            />
            </>
          )}
        </CardContent>

        {deleteTarget && (
          <DeleteSlotDialog
            slot={deleteTarget}
            open={!!deleteTarget}
            onOpenChange={(v) => !v && setDeleteTarget(null)}
          />
        )}

        {deactivateTarget && (
          <DeactivateSlotDialog
            open={!!deactivateTarget}
            onOpenChange={(v) => !v && setDeactivateTarget(null)}
            onConfirm={handleDeactivateConfirm}
            isPending={updateSlot.isPending}
          />
        )}
      </Card>

      {/* Recurring templates */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Repeat className="h-5 w-5" />
            Recurring Templates
          </CardTitle>
          <CardDescription>
            Weekly repeating schedules. Deleting a template removes all future unbooked slots
            generated from it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecurringTemplatesSection />
        </CardContent>
      </Card>
    </div>
  )
}
