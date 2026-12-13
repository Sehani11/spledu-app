'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'

import { zodResolver } from '@hookform/resolvers/zod'
import { Check, ChevronsUpDown, Loader2, Plus } from 'lucide-react'
import { z } from 'zod'

import { SlotCalendar } from '@/components/sessions/SlotCalendar'
import {
  type AvailabilitySlot,
  TutorAvailabilityCalendar,
} from '@/components/sessions/TutorAvailabilityCalendar'
import { ProgrammeCombobox } from '@/components/shared/ProgrammeCombobox'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'

import { useAdminTutors } from '@/hooks/api/use-admin-tutors'
import { useProgrammes } from '@/hooks/api/use-programmes'
import { type SlotData } from '@/hooks/api/use-session-slots'
import { useAdminCreateSession } from '@/hooks/api/use-sessions'
import { useUsers } from '@/hooks/api/use-users'

import { cn } from '@/lib/utils'
import { formatSessionDateLong, formatSessionTime, getSystemTimezone } from '@/lib/utils/tz'

const systemTz = getSystemTimezone()

const formSchema = z.object({
  userId: z.string().uuid('Please select a user'),
  sessionType: z.enum(['ONE_ON_ONE', 'GROUP']),
  sessionCategory: z.enum(['PROGRAM', 'GENERAL']).default('GENERAL'),
  programmeId: z.string().uuid().optional().nullable(),
  slotId: z.string().uuid().optional().nullable(),
  tutorId: z.string().uuid().optional().nullable(),
  hoursBooked: z.number().positive().optional().nullable(),
  preferredDate: z.string().min(1, 'Please select a slot'),
  preferredTime: z.string().min(1, 'Please select a slot'),
  notes: z.string().max(1000).trim().optional().nullable(),
})

type FormData = z.infer<typeof formSchema>

interface Props {
  trigger?: React.ReactNode
}

interface BookingSelection {
  id: string | null
  date: string
  startTime: string
  endTime: string
  sessionType: 'ONE_ON_ONE' | 'GROUP'
  hoursBooked: number | null
}

export function AdminCreateSessionDialog({ trigger }: Props) {
  const [open, setOpen] = useState(false)
  const [userPopoverOpen, setUserPopoverOpen] = useState(false)
  const [tutorPopoverOpen, setTutorPopoverOpen] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<BookingSelection | null>(null)

  const { data: users, isLoading: loadingUsers } = useUsers()
  const { data: allProgrammes, isLoading: loadingProgrammes } = useProgrammes()
  const { data: tutors, isLoading: loadingTutors } = useAdminTutors()
  const { mutate: createSession, isPending } = useAdminCreateSession()

  const {
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sessionType: 'ONE_ON_ONE',
      sessionCategory: 'GENERAL',
      programmeId: null,
      slotId: null,
      tutorId: null,
      hoursBooked: null,
      notes: '',
    },
  })

  const userId = watch('userId')
  const sessionType = watch('sessionType')
  const sessionCategory = watch('sessionCategory')
  const programmeId = watch('programmeId')
  const tutorId = watch('tutorId')

  const programmes = allProgrammes?.filter((p) =>
    p.assignedTutorCount > 0 &&
    (sessionType === 'GROUP'
      ? (p.deliveryPricing?.['group-live'] ?? 0) > 0
      : !!p.liveHourlyRate)
  )

  const learners = users?.filter((u) => u.role === 'learner')
  const availableTutors =
    tutors?.filter((tutor) =>
      sessionCategory === 'GENERAL' || !programmeId
        ? true
        : tutor.activeProgrammeIds.includes(programmeId),
    ) ?? []
  const selectedUser = learners?.find((u) => u.id === userId)
  const selectedTutor = tutors?.find((t) => t.id === tutorId)
  const tutorAssignedToSelectedProgramme =
    !!selectedTutor && !!programmeId && selectedTutor.activeProgrammeIds.includes(programmeId)
  const canUseTutorAvailability = sessionCategory === 'GENERAL' || tutorAssignedToSelectedProgramme
  const usesTutorAvailability = !!tutorId && canUseTutorAvailability

  function clearSelectedSlot() {
    setSelectedSlot(null)
    setValue('slotId', null, { shouldValidate: true })
    setValue('preferredDate', '', { shouldValidate: true })
    setValue('preferredTime', '', { shouldValidate: true })
    setValue('hoursBooked', null, { shouldValidate: true })
  }

  useEffect(() => {
    if (!open) return
    clearSelectedSlot()
  }, [tutorId, sessionType, sessionCategory, programmeId, open])

  function handleTutorAvailabilitySelect(slot: AvailabilitySlot) {
    const nextSlot: BookingSelection = {
      id: null,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      sessionType,
      hoursBooked: slot.hoursBooked,
    }

    setSelectedSlot(nextSlot)
    setValue('slotId', null, { shouldValidate: true })
    setValue('preferredDate', slot.date, { shouldValidate: true })
    setValue('preferredTime', slot.startTime, { shouldValidate: true })
    setValue('hoursBooked', slot.hoursBooked, { shouldValidate: true })
  }

  function handleCategoryChange(value: 'GENERAL' | 'PROGRAM') {
    setValue('sessionCategory', value, { shouldValidate: true })
    if (value === 'GENERAL') {
      setValue('programmeId', null)
    }
  }

  function onSubmit(data: FormData) {
    if (isPending) return
    createSession(
      {
        userId: data.userId,
        preferredDate: data.preferredDate,
        preferredTime: data.preferredTime,
        sessionType: data.sessionType,
        sessionCategory: data.sessionCategory,
        programmeId: data.programmeId ?? null,
        slotId: data.slotId ?? null,
        tutorId: data.tutorId ?? null,
        hoursBooked: data.hoursBooked ?? null,
        notes: data.notes ?? null,
      },
      {
        onSuccess: () => {
          setOpen(false)
          reset()
          setSelectedSlot(null)
        },
      },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v)
        if (!v) {
          reset()
          setSelectedSlot(null)
        }
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Create Session
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create Session for Learner</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pt-2">
          {/* User selector */}
          <div className="space-y-2">
            <Label>Learner</Label>
            <Popover open={userPopoverOpen} onOpenChange={setUserPopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={userPopoverOpen}
                  className="w-full justify-between font-normal"
                  disabled={loadingUsers}
                >
                  {selectedUser
                    ? `${selectedUser.name} — ${selectedUser.email}`
                    : loadingUsers
                      ? 'Loading learners...'
                      : 'Select a learner...'}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search by name or email..." />
                  <CommandList>
                    <CommandEmpty>No learners found.</CommandEmpty>
                    <CommandGroup>
                      {learners?.map((u) => (
                        <CommandItem
                          key={u.id}
                          value={`${u.name} ${u.email}`}
                          onSelect={() => {
                            setValue('userId', u.id, { shouldValidate: true })
                            setUserPopoverOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              'mr-2 h-4 w-4',
                              userId === u.id ? 'opacity-100' : 'opacity-0',
                            )}
                          />
                          <span className="font-medium">{u.name}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{u.email}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            {errors.userId && <p className="text-sm text-destructive">{errors.userId.message}</p>}
          </div>

          {/* Session Category */}
          <div className="space-y-2">
            <Label>Session Category</Label>
            <RadioGroup
              value={sessionCategory}
              onValueChange={(v) => handleCategoryChange(v as 'GENERAL' | 'PROGRAM')}
              className="flex gap-4"
            >
              <label htmlFor="admin-cat-general" className="flex cursor-pointer items-center gap-2">
                <RadioGroupItem value="GENERAL" id="admin-cat-general" />
                <span className="text-sm font-medium">Consultation Session</span>
              </label>
              <label htmlFor="admin-cat-program" className="flex cursor-pointer items-center gap-2">
                <RadioGroupItem value="PROGRAM" id="admin-cat-program" />
                <span className="text-sm font-medium">Course Session</span>
              </label>
            </RadioGroup>

            {sessionCategory === 'PROGRAM' && (
              <div className="space-y-2 pt-1">
                <Label htmlFor="admin-programme-select">Course</Label>
                <ProgrammeCombobox
                  programmes={programmes}
                  value={programmeId}
                  onValueChange={(val) =>
                    setValue('programmeId', val || null, { shouldValidate: true })
                  }
                  disabled={loadingProgrammes}
                  placeholder={loadingProgrammes ? 'Loading...' : 'Select a course'}
                />
              </div>
            )}
          </div>

          {/* Meeting Format */}
          <div className="space-y-2">
            <Label>Meeting Format</Label>
            <RadioGroup
              value={sessionType}
              onValueChange={(v) =>
                setValue('sessionType', v as 'ONE_ON_ONE' | 'GROUP', {
                  shouldValidate: true,
                })
              }
              className="flex gap-4"
            >
              <label htmlFor="admin-type-one" className="flex cursor-pointer items-center gap-2">
                <RadioGroupItem value="ONE_ON_ONE" id="admin-type-one" />
                <span className="text-sm font-medium">1-on-1 Session</span>
              </label>
              <label htmlFor="admin-type-group" className="flex cursor-pointer items-center gap-2">
                <RadioGroupItem value="GROUP" id="admin-type-group" />
                <span className="text-sm font-medium">Group Session</span>
              </label>
            </RadioGroup>
          </div>

          {/* Tutor assignment */}
          <div className="space-y-2">
            <Label htmlFor="admin-tutor-select">
              Assign Tutor{' '}
              <span className="text-xs font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Popover open={tutorPopoverOpen} onOpenChange={setTutorPopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={tutorPopoverOpen}
                  className="w-full justify-between font-normal"
                  disabled={loadingTutors}
                >
                  {selectedTutor
                    ? `${selectedTutor.fullName} — ${selectedTutor.email}`
                    : loadingTutors
                      ? 'Loading tutors...'
                      : 'Select a tutor...'}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search by name or email..." />
                  <CommandList>
                    <CommandEmpty>No tutors found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="__none__"
                        onSelect={() => {
                          setValue('tutorId', null, { shouldValidate: true })
                          setTutorPopoverOpen(false)
                        }}
                      >
                        <Check
                          className={cn('mr-2 h-4 w-4', !tutorId ? 'opacity-100' : 'opacity-0')}
                        />
                        No tutor assigned
                      </CommandItem>
                      {availableTutors.map((t) => (
                        <CommandItem
                          key={t.id}
                          value={`${t.fullName} ${t.email}`}
                          onSelect={() => {
                            setValue('tutorId', t.id, { shouldValidate: true })
                            setTutorPopoverOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              'mr-2 h-4 w-4',
                              tutorId === t.id ? 'opacity-100' : 'opacity-0',
                            )}
                          />
                          <span className="font-medium">{t.fullName}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{t.email}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <p className="text-xs text-muted-foreground">
              {usesTutorAvailability
                ? `Scheduling will use ${selectedTutor?.fullName ?? 'the selected tutor'}'s availability.`
                : tutorId && sessionCategory === 'PROGRAM' && !programmeId
                  ? 'Select a course to use tutor availability for course sessions.'
                  : tutorId && sessionCategory === 'PROGRAM'
                    ? `${selectedTutor?.fullName ?? 'This tutor'} is not assigned to the selected course, so tutor availability cannot be used.`
                    : sessionCategory === 'PROGRAM' && programmeId && availableTutors.length === 0
                      ? 'No tutors are assigned to this course yet. Assign a tutor to the course first.'
                      : 'Select a tutor to schedule from tutor availability.'}
            </p>
          </div>

          {/* Slot Calendar */}
          <div className="space-y-2">
            <Label>Tutor Availability</Label>
            {usesTutorAvailability ? (
              <TutorAvailabilityCalendar
                tutorId={tutorId}
                selectedSlot={
                  selectedSlot
                    ? {
                        date: selectedSlot.date.split('T')[0],
                        startTime: selectedSlot.startTime,
                        endTime: selectedSlot.endTime,
                        hoursBooked: selectedSlot.hoursBooked ?? 1,
                      }
                    : null
                }
                onSelectSlot={handleTutorAvailabilitySelect}
              />
            ) : tutorId && sessionCategory === 'PROGRAM' ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                {programmeId
                  ? 'Choose a tutor assigned to this course to schedule from tutor availability.'
                  : 'Select a course first, then choose a tutor assigned to that course.'}
              </div>
            ) : (
              <div className="rounded-lg border bg-muted/50 p-4 text-sm text-muted-foreground">
                Select a tutor to view available time slots.
              </div>
            )}

            {selectedSlot && (
              <p className="text-sm text-muted-foreground">
                Selected:{' '}
                <span className="font-medium text-foreground">
                  {formatSessionDateLong(selectedSlot.date.split('T')[0] + 'T12:00:00Z', systemTz)}{' '}
                  · {formatSessionTime(selectedSlot.startTime, systemTz)}–{selectedSlot.endTime}
                  {selectedSlot.hoursBooked ? ` (${selectedSlot.hoursBooked}h)` : ''}
                </span>
              </p>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="admin-notes">Notes (Optional)</Label>
            <Textarea
              id="admin-notes"
              placeholder="Any specific topics or requirements for this session..."
              rows={3}
              onChange={(e) => setValue('notes', e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                isPending ||
                !selectedSlot ||
                !tutorId ||
                !userId ||
                (sessionCategory === 'PROGRAM' && !programmeId)
              }
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Session'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
